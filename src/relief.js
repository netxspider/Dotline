// One coordinate space, in millimetres, drives all output including sonification.
const W=160,H=100, fmt=n=>+n.toFixed(2), panel=document.createElement('canvas');
function fitPaths(input,mode){
 let pts=input.flat(),xs=pts.map(v=>v[0]),ys=pts.map(v=>v[1]),l=Math.min(...xs),t=Math.min(...ys),w=Math.max(...xs)-l,h=Math.max(...ys)-t,s=Math.min(129/(w||1),56/(h||1));
 return input.map(p=>p.map(([x,y])=>[fmt(80+(x-l-w/2)*s),fmt(50+(y-t-h/2)*s)]))
}
function route(paths,mode,marked=false){
 const links=[],stops=[],all=[];let length=0;
 for(const [id,path] of paths.entries()){
  let section=[];
  for(let i=0;i<path.length;i++){
   let p=path[i],a=path[i-1];
   if(i&&dist(p,a)>0){let len=dist(a,p);links.push({a,b:p,id,len,start:length});length+=len}
   section.push({p,at:length,id})
  }all.push(section)
 }
 const name=(p)=> (p[1]<34?'upper ':p[1]>66?'lower ':'middle ')+(p[0]<57?'left':p[0]>103?'right':'centre');
 for(const part of all){
  let coarse=marked?part.map(q=>q.p):simplify(part.map(q=>q.p),3);
  for(const [j,v] of coarse.entries()){
   let a=coarse[j-1],b=coarse[j+1],kind='';
   if(!a)kind=mode!=='plot'&&dist(v,coarse.at(-1))<3?'Start of loop':'Start';else if(!b)kind='End';
   else if(mode!=='plot'){
    const cosine=((v[0]-a[0])*(b[0]-v[0])+(v[1]-a[1])*(b[1]-v[1]))/dist(v,a)/dist(v,b);
    if(cosine<.6)kind='Corner'
   }
   else if(v[1]<a[1]&&v[1]<b[1])kind='Peak';
   else if(v[1]>a[1]&&v[1]>b[1])kind='Trough';
   else if(((v[0]-a[0])*(b[0]-v[0])+(v[1]-a[1])*(b[1]-v[1]))/dist(v,a)/dist(v,b)<.6)kind='Corner';
   if(marked&&!kind)kind='Data point';
   if(kind&&(marked||!stops.some(s=>dist(s.p,v)<10))&&stops.length<9)stops.push({...part.find(q=>q.p===v),kind,where:name(v)})
  }
 }
 return {links,stops,length,name}
}
function pointAt(r,t){
 let d=clamp(t,0,1)*r.length,e=r.links.find(s=>s.start+s.len>=d)||r.links.at(-1),f=(d-e.start)/e.len;
 return {p:e.a.map((a,i)=>a+(e.b[i]-a)*f),id:e.id}
}
function closest(r,p){
 let best={d:Infinity};
 for(let e of r.links){let [x,y]=e.a,u=e.b[0]-x,v=e.b[1]-y,f=clamp(((p[0]-x)*u+(p[1]-y)*v)/e.len**2,0,1),q=[x+f*u,y+f*v],d=dist(p,q);if(d<best.d)best={p:q,d,t:(e.start+f*e.len)/r.length,id:e.id}}
 return best
}
function makePlate(model){
 const {r,paths,axes,braille,width,height,origin}=model,lines=[],dots=[],labels=[];
 function add(p,w,z,k=2){lines.push({p,w,z,k})}
 if(axes){
  let y=origin;
  add([[10,y],[151,y]],.92,.56,1);add([[12.5,10],[12.5,90]],.92,.56,1);
  add([[9.8,14],[12.5,10],[15.2,14]],1,.56,1);add([[147,y-2.5],[151,y],[147,y+2.5]],1,.56,1);
  for(let x=23.5;x<=145;x+=11)add([[x,y-1.4],[x,y+1.4]],.85,.55,1);
  for(let k=-6;k<=6;k++){let Y=y+k*9;if(k&&Y>15&&Y<90)add([[11,Y],[14,Y]],.85,.55,1)}
 }
 for(const [id,path] of paths.entries()){
  if(model.info?.type!=='multi'||!id){add(path,width,height,model.info?.type==='multi'?4:2);continue}
  // Use path distance, so the same physical pattern survives every vertex.
  const [period,on]=[[0,0],[6,2],[9,5],[4,1.3],[14,8]][id];
  if(id%2)add(path,width*.74,height*.62,4+id);
  let d=0;
  for(let j=1;j<path.length;j++){
   let a=path[j-1],b=path[j],len=dist(a,b),lerp=f=>[a[0]+(b[0]-a[0])*f/len,a[1]+(b[1]-a[1])*f/len];
   for(let z=Math.floor(d/period)*period;z<d+len;z+=period){
    let start=Math.max(0,z-d),end=Math.min(len,z+on-d);
    if(end>start+.01)add([lerp(start),lerp(end)],width,height,4+id)
   }
   d+=len
  }
 }
 // Numeric indicator (3456) and the Braille digit, never plain Unicode in the fabrication output.
 const patterns=[1,3,9,25,17,11,27,19,10];
 function cell(x,y,bits){for(let i=0;i<6;i++)if(bits&(1<<i))dots.push({x:x+2.5*(i>=3),y:y+(i%3)*2.5,r:.83,z:.76,k:3})}
 if(braille)for(let [i,s] of r.stops.entries()){
  let [x,y]=s.p;
  let pts=[[0,y<50?-9.7:9.7],[0,y<50?9.7:-9.7],[13,0],[-13,0],[10,-10],[-10,-10],[10,10],[-10,10]];
  if(axes&&y===origin)pts.shift();
  const pos=pts.map(([dx,dy])=>[clamp(x+dx,8,152),clamp(y+dy,6,94)]).find(([u,v])=>{
   if(axes&&(Math.abs(v-origin)<9||Math.abs(u-12.5)<10))return false;
   if(labels.some(a=>Math.abs(a[0]-u)<14&&Math.abs(a[1]-v)<11))return false;
   return [-4.35,0,4.35].every(a=>[-2.5,0,2.5].every(b=>closest(r,[u+a,v+b]).d>4.1+width/2))
  });
  s.labeled=!!pos;if(!pos)continue;
  labels.push(pos);let begin=dots.length;cell(pos[0]-4.35,pos[1]-2.5,60);cell(pos[0]+1.85,pos[1]-2.5,patterns[i]);
  dots.push({x,y,r:Math.max(1.85,width*.75),z:height+.42,k:2});for(let j=begin;j<dots.length;j++)dots[j].number=i+1
 }
 return {lines,dots,labels}
}
function tactileSvg(m,show=false){
 let p=m.plate,clr=k=>show&&k>=4&&m.info.colours?'rgb('+m.info.colours[k-4].join(',')+')':show?['','#756894','#6140d0','#372c5f','','#b04400','#067560','#273187','#8e2971'][k]:'#000';
 return '<svg xmlns="http://www.w3.org/2000/svg" width="160mm" height="100mm" viewBox="0 0 160 100" role="img" aria-label="Tactile diagram"><title>'+escapeHTML(m.title)+'</title><desc>'+escapeHTML(summary(m))+'</desc>'+p.lines.map((l,i)=>'<polyline id="stroke-'+(i+1)+'" data-role="'+(l.k===1?'axis':'trace')+'" data-raise-mm="'+l.z+'" points="'+l.p.map(v=>v.join(',')).join(' ')+'" stroke="'+clr(l.k)+'" stroke-linejoin="round" stroke-linecap="round" stroke-width="'+l.w+'" fill="none"/>').join('')+p.dots.map(d=>'<circle data-point="'+d.number+'" data-raise-mm="'+fmt(d.z)+'" data-role="'+(d.k===3?'braille':'landmark')+'" cx="'+fmt(d.x)+'" cy="'+fmt(d.y)+'" r="'+d.r+'" fill="'+clr(d.k)+'"/>').join('')+'</svg>'
}
function field(plate,S){
 let w=W*S+1,h=H*S+1,z=new Float32Array(w*h),type=new Uint8Array(w*h);
 function segment([x,y],[u,v],r,high,k){
  let dx=u-x,dy=v-y,inv=1/(dx*dx+dy*dy||1);
  let l=Math.max(0,Math.floor((Math.min(x,u)-r)*S)),t=Math.max(0,Math.floor((Math.min(y,v)-r)*S)),b=Math.min(h-1,Math.ceil((Math.max(y,v)+r)*S)),rt=Math.min(w-1,Math.ceil((Math.max(x,u)+r)*S));
  for(let j=t;j<=b;j++)for(let i=l;i<=rt;i++){
   const f=clamp(((i/S-x)*dx+(j/S-y)*dy)*inv,0,1),a=i/S-x-f*dx,c=j/S-y-f*dy,q=(a*a+c*c)/(r*r);
   if(q>=1)continue;
   let d=j*w+i,g=high*Math.sqrt(1-q);
   if(g>z[d]){z[d]=g;type[d]=k}
  }
 }
 for(let l of plate.lines)for(let n=1;n<l.p.length;n++)segment(l.p[n-1],l.p[n],l.w/2,l.z,l.k);
 for(let d of plate.dots)segment([d.x,d.y],[d.x,d.y],d.r,d.z,d.k);
 return {w,h,z,type,S}
}
// Water-tight rectangular plate with a sampled top, perimeter walls and a bottom fan.
function binarySTL(plate){
 let {w,h,z,S}=field(plate,4),count=2*(w-1)*(h-1)+6*(w+h-2),buf=new ArrayBuffer(84+50*count),dv=new DataView(buf),i=84;
 dv.setUint32(80,count,true);
 function tri(a,b,c){
  let x=b[0]-a[0],y=b[1]-a[1],z=b[2]-a[2],u=c[0]-a[0],v=c[1]-a[1],q=c[2]-a[2],A=y*q-z*v,B=z*u-x*q,C=x*v-y*u,L=Math.hypot(A,B,C);
  for(let t of [A/L,B/L,C/L,...a,...b,...c]){dv.setFloat32(i,t,true);i+=4}i+=2
 }
 const p=(x,y)=>[x/S,H-y/S,1.6+z[y*w+x]];
 function wall(a,b){const c=[a[0],a[1],0],d=[b[0],b[1],0];tri(b,a,c);tri(b,c,d);tri(d,c,[W/2,H/2,0])}
 for(let y=0;y<h-1;y++)for(let x=0;x<w-1;x++){
  let a=p(x,y),b=p(x+1,y),c=p(x+1,y+1),d=p(x,y+1);tri(a,d,c);tri(a,c,b);
  if(!y)wall(b,a);if(!x)wall(a,d);if(y===h-2)wall(d,c);if(x===w-2)wall(c,b)
 }
 if(i!==buf.byteLength)throw Error('Incomplete mesh');return buf
}
// CPU relief rendering. Orthographic projection, surface normals and height-dependent shadows.
let view={angle:-.22,tilt:.72,zoom:1,flat:false},surface,proj;
function paint(){
 const canvas=$('view'),box=canvas.getBoundingClientRect(),D=Math.min(devicePixelRatio*1.45,2.25),w=canvas.width=Math.round(box.width*D),h=canvas.height=Math.round(box.height*D),c=canvas.getContext('2d');
 if(!surface||!w||!h)return;
 let {S,z,type,w:n,h:m}=surface;
 let a=view.flat?0:view.angle,co=Math.cos(a),si=Math.sin(a),tilt=view.flat?1:view.tilt,up=Math.sqrt(1-tilt*tilt);
 let scale=Math.min(w*.84/(W*co+H*Math.abs(si)),h*(view.flat?.88:.83)/(H*co+W*Math.abs(si))/tilt)*view.zoom;
 let cx=w/2,cy=h*.48;
 proj={scale,D,cx,cy,co,si,tilt,up};
 let off=up*scale*1.65;
 function set(d){c.setTransform(scale*co,scale*si*tilt,-scale*si,scale*co*tilt,cx,cy+d);c.translate(-80,-50)}
 function block(color){c.fillStyle=color;c.beginPath();c.roundRect(0,0,W,H,view.flat?.4:1.1);c.fill()}
 set(off);c.shadowColor='rgba(35,22,81,0.26)';c.shadowBlur=scale*6;c.shadowOffsetY=scale*4;c.shadowOffsetX=scale*.6;block('#b2abc8');
 c.shadowBlur=scale*1.6;c.shadowOffsetY=scale*.9;block('#b2abc8');c.shadowColor='transparent';
 for(let k=Math.ceil(off);k>0;k--){set(k);let side=c.createLinearGradient(0,0,W,H*.12);side.addColorStop(0,'#9d98b6');side.addColorStop(.02,'#c3c0d7');side.addColorStop(.98,'#b5b0cb');side.addColorStop(1,'#9188af');block(side)}
 set(0);block('#fff');
 // Project the height map to the display, filling the sides by sweeping upper to lower rows.
 const img=c.createImageData(w,h),out=img.data;
 const palette=[[248,247,255],[125,119,152],[105,65,226],[77,53,151],[70,60,100],[203,86,19],[8,123,100],[46,62,134],[155,49,103]];
 if(model.info.colours)model.info.colours.forEach((rgb,i)=>palette[4+i]=rgb);
 let ex=Math.min(w/2,scale*(W*co+H*Math.abs(si))/2+3),ey=scale*(H*co+W*Math.abs(si))*tilt/2;
 let depth=new Float32Array(w);depth.fill(-1);
 const mul=Math.max(.75,1.3*scale/S);
 for(let y=Math.max(0,Math.floor(cy-ey));y<Math.min(h,cy+ey+1);y++){
  let dy=(y-cy)/scale/tilt;
  for(let x=Math.max(0,Math.floor(cx-ex));x<Math.min(w,cx+ex);x++){
   let dx=(x-cx)/scale,u=dx*co+dy*si+80,v=dy*co-dx*si+50;
   if(u<0||v<0||u>=W||v>=H||Math.hypot(Math.max(0,Math.abs(u-80)-78.9),Math.max(0,Math.abs(v-50)-48.9))>1.1)continue;
   let j=Math.round(u*S)+n*Math.round(v*S),ht=z[j],k=type[j],p=palette[k],shade=1,shine=0;
   if(!view.flat){
    if(k){
     let gx=(z[j+1]-z[j-1])*S*.5,gy=(z[j+n]-z[j-n])*S*.5,il=1/Math.sqrt(1+gx*gx+gy*gy);
     let light=(.47*gx+.69*gy+.6)*il;
     shade=.64+.48*light;shine=82*Math.pow(Math.max(0,(.26*gx+.37*gy+.89)*il),9)
    }else{
     const shadow=(z[j-n]||0)*.14+(z[j-2*n-1]||0)*.095+(z[j-4*n-2]||0)*.076+(z[j-8*n-3]||0)*.045+(z[j-12*n-5]||0)*.025;
     shade=1.019-.045*v/H-.015*u/W-Math.min(.26,shadow)+(Math.random()-.5)*.021;
    }
   }
   let y2=Math.round(y-ht*scale*up*1.25);
   if(y2<0)continue;
   let lo=depth[x];depth[x]=y2;
   let last=lo<0||lo>=y2?y2:lo+1;
   for(let r=last;r<=y2;r++){let t=(r*w+x)*4,g=r===y2?shade:shade*.89;out[t]=p[0]*g+shine;out[t+1]=p[1]*g+shine;out[t+2]=p[2]*g+shine;out[t+3]=255}
  }
 }
 panel.width=w;panel.height=h;panel.getContext('2d').putImageData(img,0,0);c.resetTransform();c.drawImage(panel,0,0);cursor()
}
function plane(x,y,z=0){
 let {scale,D,cx,cy,co,si,tilt,up}=proj;return [(cx+scale*((x-80)*co-(y-50)*si))/D,(cy+scale*((y-50)*co*tilt+(x-80)*si*tilt-up*z))/D]
}
function unproject(x,y){
 let {scale,D,cx,cy,co,si,tilt}=proj,dx=(x*D-cx)/scale,dy=(y*D-cy)/scale/tilt;
 return [dx*co+dy*si+80,dy*co-dx*si+50]
}
