const {chromium}=require('playwright'),fs=require('node:fs'),assert=require('node:assert/strict'),{pathToFileURL}=require('node:url'),path=require('node:path');
(async()=>{
 let browser=await chromium.launch(process.env.CHROME?{executablePath:process.env.CHROME,args:['--disable-gpu','--single-process','--no-zygote','--disable-audio-output','--disable-software-rasterizer','--disable-features=AudioServiceOutOfProcess,UseChromeOSDirectVideoDecoder,NetworkServiceSandbox','--in-process-gpu']}:{});try{
 const p=await browser.newPage({viewport:{width:1400,height:940}});p.setDefaultTimeout(6000);
 let errors=[];p.on('pageerror',e=>{errors.push(e.message);console.error(e.message,e.stack?.slice(0,150))});p.on('console',e=>{if(e.type()==='warning'||e.type()==='error')console.log(e.text().slice(0,140))});
 p.on('request',r=>{if(/^https?:/.test(r.url()))errors.push('Remote request')});
 await p.goto(pathToFileURL(path.resolve('index.html')).href);
 let info=()=>p.evaluate(()=>[model.title,model.paths.length,model.r.stops.map(s=>s.kind),model.plate.labels.length]);
 for(let i=0;i<5;i++){
 await p.click('#examples');await p.click('#eg'+i);console.log(await info());if(!i)assert.deepEqual((await info())[2],['Start','Peak','Trough','Peak','End'])
 }
 await p.click('#import');await p.setInputFiles('#file','examples/Trajectory.png');await p.waitForSelector('#apply'); console.log(await p.innerText('#warning'));await p.click('#apply');assert.deepEqual((await info())[2],['Start','Peak','End']);
 await p.click('#import');await p.setInputFiles('#file','examples/Waves.pdf');await p.waitForSelector('#number');await p.fill('#number','2');await p.click('#go');await p.waitForFunction(()=>document.getElementById('number')?.value==='2');console.log(await p.innerText('#warning'));await p.click('#apply');console.log(await info());
 assert.deepEqual((await info())[2],['Start','Peak','Trough','Peak','End']);assert(await p.evaluate(()=>model.r.stops[1].p[1]<model.r.stops[3].p[1]));
 await p.click('#play');await p.waitForTimeout(450);assert(await p.evaluate(()=>progress>0&&playing));await p.keyboard.press('Space');assert(!await p.evaluate(()=>playing));
 await p.evaluate(()=>autovoice=false);await p.keyboard.press('2');assert(await p.evaluate(()=>progress>0&&showCursor));
 await p.keyboard.press('l');await p.click('#stop1');await p.waitForTimeout(120);await p.keyboard.press('t');await p.waitForSelector('#pad');
 const box=await p.locator('#pad').boundingBox(),pt=await p.evaluate(()=>model.r.stops[2].p);await p.mouse.move(box.x+box.width*pt[0]/160,box.y+box.height*pt[1]/100);await p.mouse.down();console.log(await p.innerText('#touchText'));assert.match(await p.innerText('#touchText'),/Point 3/);await p.mouse.up();await p.click('#align');let board=await p.locator('#board').boundingBox();
 await p.mouse.click(board.x+24,board.y+20);await p.mouse.click(board.x+664,board.y+420);
 await p.mouse.move(board.x+24+pt[0]*4,board.y+20+pt[1]*4);await p.mouse.down();assert.match(await p.innerText('#touchText'),/Point 3/);await p.mouse.up();await p.keyboard.press('Escape');
 for(let ext of ['txt','svg','stl','wav']){
  await p.click('#export');const done=p.waitForEvent('download');await p.click('#'+ext+'Out');let out=await done,b=fs.readFileSync(await out.path());console.log(out.suggestedFilename(),b.length);
  if(ext==='txt')assert(b.includes('Peak'));if(ext==='svg')assert(b.includes('data-role="braille"'));
  if(ext==='stl'){require('./mesh.cjs')(b);assert.equal(b.length,84+50*b.readUInt32LE(80));for(let k=84;k<b.length;k+=50)assert.ok(Number.isFinite(b.readFloatLE(k)))}
  if(ext==='wav'){assert.equal(b.toString('ascii',0,4),'RIFF');assert.equal(b.readUInt16LE(22),2);assert.equal(b.readUInt32LE(40),b.length-44)}
 }
 await p.click('#export');let done=p.waitForEvent('download');await p.click('#lessonOut');let lesson=await done;
 const tmp=fs.mkdtempSync(path.join(require('node:os').tmpdir(),'dotline-')),file=path.join(tmp,'lesson.html');
 await lesson.saveAs(file);let before=await info();await p.goto(pathToFileURL(file).href);assert.deepEqual(await info(),before);assert.equal(await p.innerText('#filename'),'Reviewed outline');fs.rmSync(tmp,{recursive:true});
 await p.setViewportSize({width:390,height:840});assert(await p.evaluate(()=>document.documentElement.scrollWidth<=innerWidth));assert.deepEqual(errors,[]);console.log('Checks passed')
 }finally{await browser.close()}
})().catch(e=>{console.error(String(e).slice(0,700));process.exitCode=1})
