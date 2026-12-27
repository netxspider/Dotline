// Snapshot the uninitialised page so a teacher can save just the reviewed geometry.
const cleanPage='<!doctype html>'+document.documentElement.outerHTML;
const $=s=>document.getElementById(s), icon=n=>icons[n],escapeHTML=s=>String(s).replace(/[&<>"']/g,x=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[x]));
document.querySelectorAll('i[data-i]').forEach(i=>i.outerHTML=icon(i.dataset.i));
$('logo').innerHTML=[2,4,5,3].map(n=>'<b>'+'<em></em>'.repeat(n)+'</b>').join('');
let model,toastTimer,redraw,adjust,autovoice=true,source,session=0;
function notice(msg){$('status').textContent=msg;$('toast').textContent=msg;$('toast').hidden=false;clearTimeout(toastTimer);toastTimer=setTimeout(()=>$('toast').hidden=true,3100)}
function modal(title,html,wide=false){
 stopSound();if($('cameraVideo'))stopCamera();$('dlg').className=wide?'wide':'';$('dtitle').textContent=title;$('inside').innerHTML=html;
 if(!$('dlg').open)$('dlg').showModal();$('dlg').scrollTop=0;$('close').focus()
}
const closeDlg=()=>$('dlg').close();
$('close').onclick=closeDlg;
$('dlg').onclose=()=>{if($('dlg').open)return;stopCamera();stopSound();session++};
$('dlg').onclick=e=>{if(e.target===$('dlg')){let b=$('dlg').getBoundingClientRect();if(e.clientX<b.x||e.clientX>b.right||e.clientY<b.y||e.clientY>b.bottom)closeDlg()}};
function option(id,ico,title,body){return '<button class="opt" id="'+id+'">'+icon(ico)+'<div>'+title+'<small>'+body+'</small></div></button>'}
const presets=[
 ['Sine wave','Line graph','plot','y = sin(x)'],
 ['Parabola','Line graph','plot','y = x²'],
 ['Right triangle','Geometry','lines',''],
 ['Series circuit','Circuit outline','lines',''],
 ['Damped wave','Compare the two peaks','plot','']
];
function sample(i){
 const c=document.createElement('canvas');c.width=780;c.height=420;const a=c.getContext('2d');a.fillStyle='white';a.fillRect(0,0,780,420);
 a.strokeStyle='#dfe1eb';a.lineWidth=1.6;
 function path(pts){a.beginPath();for(let p of pts)a.lineTo(...p);a.stroke()}
 function txt(t,x,y,size=25){a.font='italic '+size+'px Georgia,serif';a.fillStyle='#39364b';a.textAlign='center';a.fillText(t,x,y)}
 a.lineJoin='round';a.lineCap='round';
 if(i>=5)return extraSample(i);
 if(i===4){
 a.lineWidth=3;a.strokeStyle='#454353';path([[53,35],[53,375]]);path([[53,210],[746,210]]);txt('t',747,243);
 a.strokeStyle='#005e78';a.lineWidth=7;path(Array.from({length:680},(_,j)=>[58+j,210-169*Math.sin(j*Math.PI*3/679)*Math.exp(-j/736)]))
 }else if(i<2){
 const zero=i?346:210,amp=137;
 for(let x=66;x<745;x+=54)path([[x,42],[x,362]]);
 for(let y=74;y<=358;y+=34)path([[64,y],[730,y]]);
 a.lineWidth=3;a.strokeStyle='#454353';
 path([[66,374],[66,33]]);path([[55,47],[66,30],[77,47]]);path([[45,zero],[742,zero]]);path([[728,zero-10],[743,zero],[728,zero+10]]);
 txt('x',751,zero+27,31);txt('y',48,34,31);txt('0',45,zero+30);
 for(let k=1;k<4;k++){path([[66+216*k,zero-7],[66+216*k,zero+7]]);txt(i?String(k-1.5):['π','2π','3π'][k-1],66+216*k,zero+36)}
 if(!i){txt('1',42,82);txt('−1',36,355)}
 a.strokeStyle='#6650dc';a.lineWidth=7;
 path(Array.from({length:649},(_,k)=>[66+k,i?346-272*((k-324)/324)**2:210-amp*Math.sin(k*Math.PI/216)]))
 }else if(i===2){
 a.lineWidth=7;a.strokeStyle='#46358e';path([[122,56],[122,360],[655,360],[122,56]]);txt('A',97,56,30);txt('B',96,377,30);txt('C',685,379,30)
 }else{
 a.lineWidth=6;a.strokeStyle='#232136';path([[369,336],[98,336],[98,85],[280,85],[304,52],[334,117],[364,52],[394,117],[424,52],[454,117],[478,85],[682,85],[682,336],[406,336]]);
 path([[369,290],[369,382]]);path([[406,309],[406,363]]);txt('R',381,35);txt('V',391,402)
 }
 return c
}
const settings=()=>({width:+$('width').value,height:+$('height').value,axes:$('axes').checked,braille:$('braille').checked});
function resetView(){view={angle:model.marked||['bar','multi','pie'].includes(model.info.type)?0:-.21,tilt:model.marked||['bar','multi','pie'].includes(model.info.type)?.94:.73,zoom:1,flat:false};modeUI()}
function modeUI(){
 $('flat').setAttribute('aria-pressed',view.flat);$('raised').setAttribute('aria-pressed',!view.flat);$('scale').textContent=Math.round(view.zoom*100)+'%';$('gesture').textContent=view.flat?'Drag to listen':'Drag to rotate';queuePaint()
}
function queuePaint(){cancelAnimationFrame(redraw);redraw=requestAnimationFrame(paint)}
function refresh(){
 Object.assign(model,settings());
 for(let id of ['width','height']){let v=$(id);v.style.setProperty('--pct',((+v.value-v.min)/(v.max-v.min))*100+'%');$(id+'Val').textContent=(+v.value).toFixed(1)+' mm';v.setAttribute('aria-valuetext',$(id+'Val').textContent)}
 model.plate=makePlate(model);updateTools();surface=field(model.plate,9);$('npoints').textContent=model.r.stops.length+' landmarks';$('details').textContent=summary(model);$('view').setAttribute('aria-label',model.title+'. Interactive preview. Use the audio explorer for keyboard navigation.');queuePaint()
}
function loadPage(input,title,file,mode,paths,origin=50,marked=false,result=null){
 stopSound();source=input;
 model={title,file,mode,origin,marked,paths:fitPaths(paths,mode)};model.r=route(model.paths,mode,marked);model.info=result?.info||makeInfo(result,paths,mode,marked);model.solo=-1;landmarkRows(model);
 $('axes').checked=mode==='plot'&&origin!==null;
 if(origin===null)model.origin=84;
 $('name').textContent=title;$('filename').textContent=file;$('filename').title=file;
 let c=$('source');c.width=input.width;c.height=input.height;c.getContext('2d').drawImage(input,0,0);c.setAttribute('aria-label','Original image for '+title);
 progress=0;showCursor=false;refresh();resetView();sync();wave();$('status').textContent=summary(model)
}
function demo(i){
 if(i>=5)return extraDemo(i);
 let c=sample(i),[name,desc,mode]=presets[i],found=extract(c.getContext('2d').getImageData(0,0,c.width,c.height),mode,50,forest);
 loadPage(c,name,name.toLowerCase().replaceAll(' ','-')+'.png',mode,found.paths,i===0?50:i===1?78:null,false,{type:i===2?'geometry':i===3?'circuit':'plot'});model.example=i;knownSample(i);
}
function examples(){
 modal('Example diagrams',presets.map(([name,kind],i)=>'<button class="opt" id="eg'+i+'"><canvas aria-hidden="true"></canvas><div>'+name+'<small>'+kind+'</small></div></button>').join(''));
 presets.forEach((_,i)=>{let c=sample(i),b=$('eg'+i);b.firstChild.replaceWith(c);b.onclick=()=>{closeDlg();demo(i);$('play').focus()}})
}
$('examples').onclick=examples;
$('rename').onclick=()=>{
 modal('Rename diagram','<label for="newname">Diagram name</label><input id="newname" maxlength="64"><button id="saveName" class="btn primary">Save name</button>');
 let n=$('newname');n.value=model.title;n.select();$('saveName').onclick=()=>{if(!n.value.trim())return n.focus();$('name').textContent=model.title=n.value.trim();refresh();closeDlg()};n.onkeydown=e=>{if(e.key==='Enter')$('saveName').click()}
};
for(let k of ['axes','braille','width','height'])$(k).oninput=()=>{cancelAnimationFrame(adjust);adjust=requestAnimationFrame(refresh)};
$('defaults').onclick=()=>{$('width').value=2.2;$('height').value=1.2;$('axes').checked=model.mode==='plot'&&model.example!=null;$('braille').checked=true;refresh();notice('Tactile settings reset')};
$('minus').onclick=()=>{view.zoom=clamp(view.zoom-.1,.6,2);modeUI()};
$('plus').onclick=()=>{view.zoom=clamp(view.zoom+.1,.6,2);modeUI()};
$('scale').onclick=()=>{let flat=view.flat;resetView();view.flat=flat;modeUI()};
$('flat').onclick=()=>{view.flat=true;modeUI()};$('raised').onclick=()=>{view.flat=false;modeUI()};
$('full').onclick=()=>{const full=document.body.classList.toggle('full');$('full').innerHTML=icon(full?'minimize':'maximize');$('full').setAttribute('aria-label',full?'Exit expanded view':'Expand preview');$('full').title=$('full').getAttribute('aria-label');document.querySelectorAll('header,aside,.titlebar,.player,.bottom').forEach(n=>n.inert=full)};
let spin;
$('view').onpointerdown=e=>{if(view.flat){listenAt(e);return}spin=[e.clientX,e.clientY,view.angle,view.tilt];e.target.setPointerCapture(e.pointerId)};
$('view').onpointermove=e=>{
 if(view.flat&&touching){listenAt(e);return}if(!spin)return;
 view.angle=clamp(spin[2]+(e.clientX-spin[0])*.004,-.65,.65);view.tilt=clamp(spin[3]+(e.clientY-spin[1])*.004,.38,.99);queuePaint()
};
$('view').onlostpointercapture=$('view').onpointerup=$('view').onpointercancel=()=>{spin=null;endTouch()};
function summary(m){
 let r=m.r,st=r.stops,n=m.paths.length,start=st[0],points=st.map((s,i)=>(i+1)+', '+s.kind.toLowerCase()+' at the '+s.where+(sayRow(s.row,m.info)?', '+sayRow(s.row,m.info):'')).join('. ');
 return m.title+'. '+(n===1?'One continuous path.':n+' separate paths. ')+(m.marked?' '+m.paths[0].length+' data points, left to right. ':'')+(m.axes?' The horizontal and vertical lines are reference axes. ':' ')+points+'. '+(m.braille?m.plate.labels.length+' raised number labels. ':'')+'Pitch follows height. Stereo follows left and right.'
}
let ac,osc,gain,pan,playing=false,progress=0,speed=1,muted=false,clock,frame,showCursor=false,touching=false,lastHit=-1,voice=null;
const duration=()=>Math.max(8,Math.min(40,Math.round(model.r.length/33)));
function tone(p,vol=.115,id=pointAt(model.r,progress).id){
 if(muted)return;
 if(!ac){ac=new AudioContext();osc=ac.createOscillator();gain=ac.createGain();gain.gain.value=0;pan=ac.createStereoPanner();osc.connect(gain).connect(pan).connect(ac.destination);osc.start()}
 if(ac.state==='suspended')ac.resume().catch(()=>{});
 osc.type=model.info.type==='multi'?['sine','triangle','sawtooth','square','sine'][id%5]:'sine';const t=ac.currentTime;osc.frequency.setTargetAtTime(185*2**((90-p[1])/35),t,.012);pan.pan.setTargetAtTime(clamp((p[0]-80)/70,-1,1),t,.012);gain.gain.setTargetAtTime(vol,t,.009)
}
function quiet(){if(gain)gain.gain.setTargetAtTime(0,ac.currentTime,.013)}
function cursor(){
 $('marker').hidden=!showCursor;if(!proj||!showCursor)return;
 let [x,y]=plane(...pointAt(model.r,progress).p,model.height);$('marker').style.left=x+'px';$('marker').style.top=y+'px'
}
function wave(){
 let c=$('wave'),w=c.width=Math.round(c.clientWidth*2),h=c.height=82,a=c.getContext('2d');
 for(let x=4;x<w;x+=9){
  let f=x/w,[u,v]=pointAt(model.r,f).p,amp=clamp((94-v)/90,.12,1);
  let ht=(.21+amp*.79)*h*(.68+.31*Math.abs(Math.cos(x*31.5)));
  a.fillStyle=f<=progress?'#653edc':document.body.classList.contains('contrast')?'#dfdaff':'#b9a8ef';a.beginPath();a.roundRect(x,h/2-ht/2,5,ht,2.5);a.fill()
 }
}
const timeLabel=t=>'0:'+String(Math.floor(t)).padStart(2,'0');
function sync(){
 if(learning)updateTrace();
 $('elapsed').textContent=timeLabel(progress*duration());$('duration').textContent=timeLabel(duration());$('seek').value=progress*1000;
 let pt=pointAt(model.r,progress);$('seek').setAttribute('aria-valuetext',Math.round(progress*100)+' percent, '+model.r.name(pt.p)+', path '+(pt.id+1));cursor();wave()
}
function pause(){playing=false;if(learning)updateTrace();cancelAnimationFrame(frame);quiet();$('play').innerHTML=icon('play');$('play').setAttribute('aria-label','Play audio trace')}
function cancelSpeech(){if(voice){window.speechSynthesis?.cancel();voice=null}$('narrate').innerHTML=icon('speech')+'Read description'}
let release;
function stopSound(){pause();clearTimeout(release);touching=false;cancelSpeech()}
function speak(text,locale=lang()){
 cancelSpeech();$('status').textContent=text;
 if(!window.speechSynthesis){notice('Speech is unavailable. Open Landmarks for the text.');return}
 let v=voice=new SpeechSynthesisUtterance(text);v.lang=locale;v.rate=.96;
 v.onend=v.onerror=e=>{if(v!==voice)return;voice=null;$('narrate').innerHTML=icon('speech')+'Read description';if(e.error)notice('No speech voice available. Use the landmarks list.')};let local=speechSynthesis.getVoices().find(a=>a.localService&&a.lang.startsWith(locale.split('-')[0]));if(local)v.voice=local;
 const choices=speechSynthesis.getVoices();
 if(choices.length&&!choices.some(a=>a.lang.split('-')[0]===locale.split('-')[0])){
  voice=null;notice('No '+locale+' voice installed. Open the transcript beside Read description.');return
 }
 speechSynthesis.speak(v)
}
$('transcript').onclick=()=>modal('Narration transcript','<p lang="'+safe(lang())+'">'+safe(narration())+'</p>');
 $('narrate').onclick=()=>{if(voice)return cancelSpeech();pause();speak(narration());if(voice)$('narrate').innerHTML=icon('square')+'Stop reading'};
function toggle(){
 if(playing)return pause();
 stopSound();let [from,to]=seriesRange();if(progress>=to-.00001||progress<from)progress=from;playing=true;showCursor=true;clock=performance.now();$('play').innerHTML=icon('pause');$('play').setAttribute('aria-label','Pause audio trace');
 let previous=-1,rest=0;
 function tick(now){
  if(!playing)return;
  const dt=now-clock;clock=now;
  if(rest>0){rest-=dt;frame=requestAnimationFrame(tick);return}
  progress=Math.min(to,progress+Math.max(dt,0)/1000*speed/duration());let pt=pointAt(model.r,progress);
  if(previous!==-1&&previous!==pt.id){quiet();rest=250}else tone(pt.p);
  previous=pt.id;sync();if(progress>=to){pause();return}frame=requestAnimationFrame(tick)
 }
 tick(clock)
}
$('play').onclick=toggle;
function seek(v){progress=clamp(v,0,1);showCursor=true;sync();clearTimeout(release);tone(pointAt(model.r,progress).p);if(!playing)release=setTimeout(quiet,220)}
$('seek').oninput=e=>seek(+e.target.value/1000);
$('speed').onclick=()=>{const rates=[.5,.75,1,1.25,1.5,2];speed=rates[(rates.indexOf(speed)+1)%rates.length];$('speed').textContent=speed+'×';$('status').textContent='Playback speed '+speed};
$('sound').onclick=()=>{muted=!muted;quiet();$('sound').innerHTML=icon(muted?'volume-x':'volume-2');$('sound').title=muted?'Unmute tones':'Mute tones';$('sound').setAttribute('aria-label',$('sound').title)};
function focusStop(i,read=true){
 let s=model.r.stops[i];if(!s)return;stopSound();let at=s.at;if(s.id>0&&s.p===model.paths[s.id][0])at+=.00001;seek(at/model.r.length);
 let text=pointText(i,s.row,s.where,s.kind);$('status').textContent=text;
 if($('touchText'))$('touchText').textContent=text;if(autovoice&&read)speak(text)
}
function landmarkList(){
 modal('Landmarks','<p>'+escapeHTML(summary(model).split('Pitch follows')[0])+'</p>'+model.r.stops.map((s,i)=>option('stop'+i,'map-pin',(i+1)+'. '+s.kind,safe(s.where+(sayRow(s.row)?' · '+sayRow(s.row):''))+(model.braille&&s.labeled?' · Raised number '+(i+1):' · Audio only'))).join(''));
 model.r.stops.forEach((s,i)=>$('stop'+i).onclick=()=>{closeDlg();setTimeout(()=>focusStop(i),50)})
}
$('key').onclick=landmarkList;
function listenAt(e,pad=false){
 e.preventDefault();let el=e.currentTarget,b=el.getBoundingClientRect(),x=e.clientX-b.left,y=e.clientY-b.top;
 if(!touching){stopSound();touching=true;lastHit=-1;el.setPointerCapture(e.pointerId)}
 let p=pad?[W*x/b.width,H*y/b.height]:unproject(x,y);
 let q=closest(model.solo>=0?{...model.r,links:model.r.links.filter(e=>e.id===model.solo)}:model.r,p);
 if(pad&&model.braille){
  let dot=model.plate.dots.find(d=>d.k===3&&dist(p,[d.x,d.y])<2.1);
  if(dot&&(model.solo<0||model.r.stops[dot.number-1].id===model.solo)){let s=model.r.stops[dot.number-1];q={d:0,p:s.p,t:s.at/model.r.length}}
 }
 if(pad&&$('finger')){let finger=$('finger');finger.hidden=false;finger.style.left=x+'px';finger.style.top=y+'px'}
 if(q.d>(pad?6:9)){quiet();lastHit=-1;if(pad)$('touchText').textContent='Off the line. Move slowly to find it.';return}
 progress=q.t;showCursor=true;sync();tone(q.p,.115,q.id);
 let hits=model.r.stops.findIndex(s=>(model.solo<0||s.id===model.solo)&&dist(s.p,q.p)<4),msg=model.r.name(q.p);
 if(hits>=0){let s=model.r.stops[hits];msg=pointText(hits,s.row,s.where,s.kind);if(hits!==lastHit){navigator.vibrate?.(24);if(autovoice)speak(msg)}}
 lastHit=hits;if(pad&&$('touchText'))$('touchText').textContent=msg
}
function endTouch(){if(touching){touching=false;quiet();if($('finger'))$('finger').hidden=true}}
$('explore').onclick=()=>{
 modal('Touch mode','<p>Trace the line with a finger or mouse. A higher position sounds higher. Silence means you are off the line. Use number keys to jump to landmarks.</p><div id="pad" tabindex="0" aria-label="Explore diagram. Use left and right arrows to trace.">'+tactileSvg(model,true)+'<span id="finger" hidden></span></div><div class="row"><span id="touchText" role="status">Touch a line or a Braille number.</span><button id="step" class="btn">First point</button><button id="align" class="btn">Align paper</button></div>',true);
 $('pad').onpointerdown=e=>listenAt(e,true);$('pad').onpointermove=e=>{if(touching)listenAt(e,true)};
 $('pad').onpointerup=$('pad').onpointercancel=$('pad').onlostpointercapture=endTouch;
 $('align').onclick=alignPaper;$('step').onclick=()=>focusStop(0);$('pad').focus()
};
function alignPaper(){
  modal('Align paper','<p id="guidePaper">Experimental tablet mode. Trim a thin tactile sheet to the 160 × 100 mm SVG frame. Lay it straight inside the dashed area. Tap its top left corner, then its bottom right. The screen must sense touch through the sheet.</p><div id="board" tabindex="0" aria-label="Sheet alignment area"><div id="pad" hidden>'+tactileSvg(model,true)+'<span id="finger" hidden></span></div></div><div class="row"><span role="status" id="touchText">Tap the top left corner.</span><button id="realign" class="btn">Start again</button></div>',true);
  const board=$('board'),pad=$('pad'),msg=$('touchText');let a;
  board.onpointerdown=e=>{
   if(!pad.hidden)return;
   const b=board.getBoundingClientRect(),x=e.clientX-b.x,y=e.clientY-b.y;
   if(!a){a=[x,y];msg.textContent='Tap the bottom right corner.';return}
   let w=x-a[0],h=y-a[1];
   if(w<150||h<95||Math.abs(w/h-1.6)>.16){msg.textContent='Check the sheet orientation and tap the top left again.';a=null;return}
   Object.assign(pad.style,{left:a[0]+'px',top:a[1]+'px',width:w+'px',height:h+'px'});
   pad.querySelector('svg').setAttribute('preserveAspectRatio','none');
   pad.hidden=false;msg.textContent='Aligned. Trace the sheet to hear it.'
  };
  $('realign').onclick=alignPaper;pad.onpointerdown=e=>listenAt(e,true);
  pad.onpointermove=e=>{if(touching)listenAt(e,true)};
  pad.onpointerup=pad.onlostpointercapture=pad.onpointercancel=endTouch;
  board.focus()
}
$('access').onclick=()=>{
 modal('Accessibility','<div class="toggles"><label>High contrast<input role="switch" type="checkbox" id="contrast"></label><label>Speak landmark names<input role="switch" type="checkbox" id="speakPins"></label></div><p>Use the audio timeline with arrow keys, or explore landmarks in screen reader order. Choose English, Hindi or Spanish narration from the studio. Speech depends on voices available in your browser.</p><button class="btn" id="accessKeys">Keyboard shortcuts</button>');
 $('contrast').checked=document.body.classList.contains('contrast');$('contrast').onchange=e=>{document.body.classList.toggle('contrast',e.target.checked);wave()};
 $('speakPins').checked=autovoice;$('speakPins').onchange=e=>{autovoice=e.target.checked;$('readerOnly').checked=!autovoice};$('accessKeys').onclick=learning?()=>{closeDlg();$('dlg').addEventListener('close',orient,{once:true})}:keys
};
function keys(){modal('Keyboard shortcuts',[['O / S','Open diagram / share PNG'],['W / P','Download audio / print template'],['Space','Play or pause the trace'],['Left / Right','Move along the path'],['1 – 9','Hear a numbered landmark'],['D','Read or stop the description'],['T','Open touch mode'],['L','List landmarks'],['Esc','Stop or close']].map(([a,b])=>'<div class="row"><kbd>'+a+'</kbd>'+b+'</div>').join(''))}
$('shortcuts').onclick=keys;
document.addEventListener('keydown',e=>{
 if((learning&&(!$('dlg').open||!$('pad')||!$('letters').checked&&e.key.length===1))||e.altKey||e.metaKey||e.ctrlKey)return;
 if(e.key==='Escape'){stopSound();if(document.body.classList.contains('full'))$('full').click();return}
 if($('dlg').open&&!$('pad'))return;
 if(e.target.matches('input,select,textarea')&&e.target.id!=='seek')return;
 let k=e.key.toLowerCase();
 if(k===' '&&(!e.target.closest('button')||e.target.closest('#play')))toggle();
 else if(k==='arrowleft'||k==='arrowright'){pause();seek(progress+(k==='arrowleft'?-1:1)*.01)}
 else if(/^[1-9]$/.test(k))focusStop(+k-1);
 else if(k==='d')$('narrate').click();else if(k==='t')$('explore').click();else if(k==='l')landmarkList();else return;
 e.preventDefault()
});
$('guide').onclick=()=>modal('Quick guide','<h3>1. Bring one diagram</h3><p>Import an image or PDF and crop closely around a graph, bar chart, coloured pie, circuit or line drawing. Use a straight, well-lit photo. Compare the coloured trace against the source before continuing.</p><h3>2. Follow the shape</h3><p>Play the trace or drag across 2D view. Pitch follows page height, and stereo position follows left and right. The sound describes the shape, not exact measurements. Axes are reference guides.</p><h3>3. Review the readings</h3><p>Open Data table to verify OCR estimates, edit labels or adjust the shape. Ask Dotline calculates comparisons and trends from these readings. Check print alerts before exporting.</p><h3>4. Make a tactile copy</h3><p>Braille numbers match the audio landmarks. Export the SVG for tactile production or slice the STL in millimetres. Review all labels, scale and line gaps before classroom use. A regular screen cannot produce raised lines.</p><button id="guideKeys" class="btn">Keyboard shortcuts</button>')||($('guideKeys').onclick=keys);
