async function inflate(code,type='text/javascript'){
 const zip=new Blob([Uint8Array.from(atob(code),ch=>ch.charCodeAt(0))]);
 return URL.createObjectURL(new Blob([await new Response(zip.stream().pipeThrough(new DecompressionStream('gzip'))).arrayBuffer()],{type}))
}
let pdfApi;
async function pdfRead(file){
 if(!pdfApi){pdfApi=await import(await inflate(pdfData));pdfApi.GlobalWorkerOptions.workerSrc=await inflate(workerData)}
 return pdfApi.getDocument({data:await file.arrayBuffer(),isEvalSupported:false,useSystemFonts:true,disableFontFace:false,enableXfa:false}).promise
}
function errorPage(s){
 modal('Import diagram','<p>'+escapeHTML(s)+'</p><button id="again" class="btn">Try another file</button>');$('again').onclick=importPage
}
function importPage(){
 modal('Import diagram','<button class="drop" id="choose">'+icon('upload')+'Choose a file or drop it here<span>PDF, PNG, JPEG or WebP · up to 25 MB</span></button><p>Choose a graph, chart, geometry figure or circuit. Include axis labels for automatic readings. You can crop a textbook page and check the strokes before creating the relief.</p><button id="samples" class="btn">Open an example</button>');
 $('choose').onclick=()=>$('file').click();$('samples').onclick=examples
}
$('camera').onclick=cameraWindow;
$('file').onchange=e=>{let f=e.target.files[0];if(f)loadFile(f);e.target.value=''};
$('import').onclick=$('change').onclick=importPage;
document.addEventListener('dragover',e=>e.preventDefault());
document.addEventListener('drop',e=>{e.preventDefault();let f=e.dataTransfer.files[0];if(f)loadFile(f)});
function blank(w,h){
 let c=document.createElement('canvas');c.width=Math.max(1,Math.round(w));c.height=Math.max(1,Math.round(h));let a=c.getContext('2d',{willReadFrequently:true});a.fillStyle='white';a.fillRect(0,0,c.width,c.height);return c
}
async function loadFile(f){
 if(learning)return learnerFile(f);
 if(f.size>25*1024*1024)return errorPage('Choose a file under 25 MB.');
 let id=++session;
 modal('Import diagram','<p>Reading your file on this device…</p>');
 try{
 if(f.type==='application/pdf'||/\.pdf$/i.test(f.name)){
  let pdf=await pdfRead(f);
  async function draw(n){
   if(id!==session)return;
   $('inside').textContent='Rendering page '+n+'…';
   let page=await pdf.getPage(n),v=page.getViewport({scale:1}),viewport=page.getViewport({scale:2100/Math.max(v.width,v.height)});
   let c=blank(viewport.width,viewport.height);
   await page.render({canvasContext:c.getContext('2d'),viewport}).promise;
   if(id===session)review(c,f.name,{n,max:pdf.numPages,draw})
  }
  await draw(1)
 }else{
  if(!/image\/(png|jpeg|webp)/.test(f.type))return errorPage('Choose a PNG, JPEG, WebP or PDF file.');
  let image=await createImageBitmap(f),s=Math.min(1,2200/Math.max(image.width,image.height)),c=blank(s*image.width,s*image.height);
  c.getContext('2d').drawImage(image,0,0,c.width,c.height);image.close();if(id===session)review(c,f.name)
 }
 }catch(err){console.warn(err);if(id===session)errorPage('Could not open this file. Try an unlocked PDF or a clear image of the diagram.')}
}
$('edit').onclick=$('sourceBtn').onclick=()=>review(source,model.file,null,true);
function review(c,file,pdf=null,editing=false){
 modal('Review diagram','<div class="row"><label>Diagram type<select id="kind"><option value="auto">Automatic</option><option value="plot">Line graph</option><option value="multi">Multi-line graph</option><option value="bar">Bar chart</option><option value="pie">Pie chart</option><option value="geometry">Geometry</option><option value="circuit">Circuit</option><option value="lines">Line drawing</option><option value="raw">Keep all strokes</option></select></label>'+(pdf&&pdf.max>1?'<label>Page <input id="number" style="width:74px" type="number" min="1" max="'+pdf.max+'" value="'+pdf.n+'"> of '+pdf.max+'<button class="btn" id="go">Go</button></label>':'')+'</div><p>Drag a box to crop one figure. Check the purple strokes against the source. Small text and grid lines may be lost or mistaken for paths.</p><div id="cropBox"><canvas id="crop" tabindex="0" aria-label="Drag to crop. Arrow keys trim five percent from the matching edge. Press Home to reset."></canvas></div><div class="row"><button class="btn" id="undoCrop">Full image</button><label><input type="checkbox" id="overlay" checked>Show trace</label><label>Sensitivity <input id="threshold" style="width:98px" min="12" max="85" step="1" value="50" type="range"></label></div><div id="warning" role="status"></div><div class="row"><button class="btn" id="back">Choose file</button><button id="apply" class="btn primary">Create relief</button></div>',true);
 if($('go'))$('go').onclick=()=>pdf.draw(clamp(Math.round(+$('number').value),1,pdf.max)).catch(()=>errorPage('Could not render this page.'));
 let crop=$('crop'),a=crop.getContext('2d'),region=[0,0,c.width,c.height],image,result,start,layout,refreshTimer;
 if(editing)$('kind').value=model.info.type;
 function update(){
  let [x,y,w,h]=region,s=Math.min(2.2,780/Math.max(w,h));
  image=blank(w*s,h*s);let k=image.getContext('2d');k.drawImage(c,x,y,w,h,0,0,image.width,image.height);
  crop.width=image.width;crop.height=image.height;
  let size=Math.min(1,innerHeight*.40/image.height,(Math.min(innerWidth*.94,740)-50)/image.width);
  crop.style.width=Math.round(size*image.width)+'px';crop.style.height='auto';
  result=null;
  try{
   result=analyse(k.getImageData(0,0,image.width,image.height),$('kind').value,+$('threshold').value);
   $('warning').textContent=kinds[result.type]+' · '+result.basis+'. '+(result.marked&&result.type!=='multi'?'One continuous line with '+result.paths[0].length+' data points, left to right. '+(result.paths[0].length>9?'Only the first 9 points get shortcuts. ':'')+'Check the markers. Braille numbers show point order, not axis values.':result.paths.length+' path'+(result.paths.length===1?'':'s')+' found. '+(result.dropped?result.dropped+' small or text-like components removed. ':'')+(result.closeCalls||result.paths.length>9?'Check for extra or missing lines. ':'')+'Review the shape before printing.')
  }catch(e){$('warning').textContent=e.message}
  $('apply').disabled=!result;draw()
 }
 function draw(){a.drawImage(image,0,0);if(result&&$('overlay').checked){
  a.fillStyle='rgba(255,255,255,.6)';a.fillRect(0,0,crop.width,crop.height);a.strokeStyle='#7025db';a.lineWidth=Math.max(2,crop.width/220);a.lineJoin='round';
  for(let [i,p] of result.paths.entries()){a.strokeStyle=result.type==='multi'?['#6340dc','#c24d03','#0a8174','#303d88','#853350'][i]:'#7025db';a.lineWidth=Math.max(2,crop.width/220);a.beginPath();for(let pt of p)a.lineTo(...pt);a.stroke();
   if(result.marked)for(let [x,y] of p){a.beginPath();a.arc(x,y,Math.max(4,crop.width/115),0,Math.PI*2);a.fillStyle='#7025db';a.fill();a.strokeStyle='white';a.lineWidth=1.8;a.stroke()}
  }
 }}
 function coord(e){let b=crop.getBoundingClientRect();return [clamp((e.clientX-b.x)/b.width,0,1),clamp((e.clientY-b.y)/b.height,0,1)]}
 crop.onkeydown=e=>{
  if(e.key==='Home'){region=[0,0,c.width,c.height];update();return}
  let [x,y,w,h]=region,u=w*.05,v=h*.05,edges={ArrowLeft:[x+u,y,w-u,h],ArrowRight:[x,y,w-u,h],ArrowUp:[x,y+v,w,h-v],ArrowDown:[x,y,w,h-v]};
  if(edges[e.key]){e.preventDefault();if(Math.min(w,h)<24)return;region=edges[e.key];update()}
 };
 crop.onpointerdown=e=>{start=coord(e);crop.setPointerCapture(e.pointerId)};
 crop.onpointermove=e=>{if(!start)return;draw();let [u,v]=coord(e);a.strokeStyle='#f26813';a.lineWidth=3;a.strokeRect(start[0]*crop.width,start[1]*crop.height,(u-start[0])*crop.width,(v-start[1])*crop.height)};
 crop.onpointercancel=()=>{start=null;draw()};
 crop.onpointerup=e=>{if(!start)return;let [u,v]=coord(e),[x,y,w,h]=region,[l,t]=start;start=null;
  if(Math.abs(u-l)*w>18&&Math.abs(v-t)*h>18)region=[x+Math.min(l,u)*w,y+Math.min(t,v)*h,Math.abs(u-l)*w,Math.abs(v-t)*h];update()};
 $('overlay').onchange=draw;$('kind').onchange=update;$('threshold').oninput=e=>{let el=e.target;el.style.setProperty('--pct',(el.value-12)/.73+'%');clearTimeout(refreshTimer);refreshTimer=setTimeout(()=>{if(el.isConnected)update()},90)};
 $('threshold').style.setProperty('--pct','52%');$('undoCrop').onclick=()=>{region=[0,0,c.width,c.height];update()};
 $('back').onclick=importPage;$('apply').onclick=()=>{
  clearTimeout(refreshTimer);update();if(!result)return;
  let title=editing?model.title:file.replace(/\.[^.]+$/,'').replace(/[-_]/g,' ').slice(0,52)+(pdf?' · page '+pdf.n:'');
  let axis=editing&&model.axes&&region[2]===c.width&&region[3]===c.height?model.origin:null;
  loadPage(image,title||'New diagram',file,result.mode,result.paths,axis,!!result.marked,result);
  if(isChart(model.info)&&result.type!=='pie')runOCR(model,image);
  closeDlg();notice('Relief created from '+result.paths.length+' path'+(result.paths.length===1?'':'s'))
 };
 update()
}
function download(blob,name){
 const url=URL.createObjectURL(blob),a=document.createElement('a');a.href=url;a.download=name;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(url),45000)
}
function waveFile(m){
 const rate=24000,n=duration()*rate,buf=new ArrayBuffer(44+4*n),v=new DataView(buf);
 function text(i,s){for(let k=0;k<s.length;k++)v.setUint8(i+k,s.charCodeAt(k))}
 function w(i,x){v.setUint32(i,x,true)}function b(i,x){v.setUint16(i,x,true)}
 text(0,'RIFF');w(4,n*4+36);text(8,'WAVEfmt ');w(16,16);b(20,1);b(22,2);w(24,rate);w(28,rate*4);b(32,4);b(34,16);text(36,'data');w(40,n*4);
 let phase=0,j=0;
 for(let i=0;i<n;i++){
  let d=i/n*m.r.length;
  while(j<m.r.links.length-1&&m.r.links[j].start+m.r.links[j].len<d)j++;
  let e=m.r.links[j],f=(d-e.start)/e.len,x=e.a[0]+(e.b[0]-e.a[0])*f,y=e.a[1]+(e.b[1]-e.a[1])*f;
  phase+=2*Math.PI*185*2**((90-y)/35)/rate;let gain=Math.min(1,i/600,(n-i)/600);
  if(m.r.links[j-1]?.id!==e.id)gain*=Math.min(1,(d-e.start)/1.2);
  if(m.r.links[j+1]?.id!==e.id)gain*=Math.min(1,(e.start+e.len-d)/1.2);
  for(let k=0;k<2;k++)v.setInt16(44+4*i+k*2,Math.round(8600*(m.info.type==='multi'&&e.id?(.7*Math.sin(phase)+.3*Math.sin(phase*(e.id+1))):Math.sin(phase))*gain*Math.sqrt(clamp(k?x/W:1-x/W,0,1))),true)
 }
 return buf
}
$('export').onclick=()=>{
 const m=model,base=m.title.trim().replace(/[^a-z0-9_-]+/gi,'-').slice(0,64)||'diagram';
 modal('Export diagram','<button class="btn" id="inspectNow">'+icon('printer')+'Print check · '+preflight(m).fail+' alerts</button><p>160 × 100 mm at actual size. Review the trace and Braille spacing with a tactile graphics specialist before classroom use.</p>'+option('lessonOut','file-text','Student copy','Interactive HTML with the reviewed shape and audio')+option('svgOut','file-image','Tactile SVG','Black vector strokes and raised-dot positions')+option('stlOut','box','3D print STL','Solid base and raised paths · millimetres')+option('wavOut','audio-lines','Stereo WAV','Pitch and position trace without speech')+option('txtOut','file-text','Landmark key','Plain text for screen readers and braille displays')+(m.braille&&m.plate.labels.length<m.r.stops.length?'<p>Some labels would overlap. Those points are audio only.</p>':''));
 $('inspectNow').onclick=checkWindow;
 if(m.info.pending){
  const btn=$('lessonOut');btn.disabled=true;btn.querySelector('small').textContent='Waiting for OCR to finish…';
  const wait=setInterval(()=>{if(!btn.isConnected||!$('dlg').open||!m.info.pending){
   clearInterval(wait);btn.disabled=false;btn.querySelector('small').textContent='Interactive HTML with the reviewed shape and audio'
  }},200)
 }
 function save(data,type,suffix){download(new Blob([data],{type}),base+'.'+suffix);closeDlg();notice('Export prepared · '+suffix.toUpperCase())}
 $('lessonOut').onclick=()=>{
  const payload=JSON.stringify({info:{...m.info,pending:false},language:lang(),title:m.title,paths:m.paths,marked:m.marked,mode:m.mode,origin:m.origin,...settings()}).replaceAll('<','\\u003c');
  const html=cleanPage.replace(/(<script type="application\/json" id="lesson">)[^<]*/,(_,open)=>open+payload);
  save(html,'text/html','html')
 };
 $('svgOut').onclick=()=>save(tactileSvg(m),'image/svg+xml','svg');
 $('stlOut').onclick=()=>save(binarySTL(m.plate),'model/stl','stl');
 $('wavOut').onclick=()=>save(waveFile(m),'audio/wav','wav');
 $('txtOut').onclick=()=>save(summary(m)+'\n\n'+m.r.stops.map((s,i)=>(i+1)+'. '+s.kind+' at '+s.where+'. '+(m.braille&&s.labeled?'Braille number '+(i+1)+'.':'Audio only.')+' '+fmt(s.p[0])+' mm from left, '+fmt(s.p[1])+' mm from top.').join('\n'),'text/plain','txt')
};
const saved=JSON.parse($('lesson').textContent);
if(saved){
 const c=blank(960,600),a=c.getContext('2d');a.strokeStyle='#5e41d2';a.lineWidth=6;a.lineCap=a.lineJoin='round';
 for(const line of saved.paths){a.beginPath();for(const [x,y] of line)a.lineTo(6*x,6*y);a.stroke()}
 $('language').value=saved.language||'en-US';$('width').value=saved.width;$('height').value=saved.height;$('braille').checked=saved.braille;
 loadPage(c,saved.title,'Reviewed outline',saved.mode,saved.paths,saved.origin,saved.marked,{info:saved.info});
 model.paths=saved.paths;model.r=route(saved.paths,saved.mode,saved.marked);landmarkRows(model);$('axes').checked=saved.axes;refresh();sync()
}else demo(0);
new ResizeObserver(()=>{queuePaint();wave()}).observe($('stage'));
initClassroom();
document.addEventListener('visibilitychange',()=>{if(document.hidden)stopSound()});
