// Input is a single diagram crop. All segmentation and inference run locally.
const clamp=(n,a,b)=>Math.max(a,Math.min(b,n)), dist=(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
function features(pts,w,h,col){
 let x0=w,x1=0,y0=h,y1=0,s=0,rows=new Map,cols=new Map;
 for(let i of pts){let x=i%w,y=i/w|0;x0=Math.min(x0,x);x1=Math.max(x1,x);y0=Math.min(y0,y);y1=Math.max(y1,y);s+=col[i];rows.set(y,(rows.get(y)||0)+1);cols.set(x,(cols.get(x)||0)+1)}
 let a=x1-x0+1,b=y1-y0+1,n=pts.length;
 return [a/w,b/h,Math.max(a,b)/Math.max(w,h),Math.min(a,b)/Math.max(a,b),n/(a*b),n/(a+b),n/(w*h),Math.max(...rows.values())/a,Math.max(...cols.values())/b,s/n]
}
function probability(v,trees){
 let sum=0;
 for(let t of trees){while(Array.isArray(t))t=t[v[t[0]]<=t[1]?2:3];sum+=t}
 return sum/trees.length
}
function simplify(p,eps){
 if(p.length<=2)return p;
 const keep=new Set([0,p.length-1]),jobs=[[0,p.length-1]];
 while(jobs.length){
  const [a,b]=jobs.pop(),[x,y]=p[a],dx=p[b][0]-x,dy=p[b][1]-y;
  let max=eps,mid=-1;
  for(let k=a+1;k<b;k++){let [u,v]=p[k],t=clamp(((u-x)*dx+(v-y)*dy)/(dx*dx+dy*dy||1),0,1),d=Math.hypot(u-x-t*dx,v-y-t*dy);if(d>max){max=d;mid=k}}
  if(mid>0){keep.add(mid);jobs.push([a,mid],[mid,b])}
 }
 return [...keep].sort((a,b)=>a-b).map(i=>p[i])
}
function thin(mask,w){
 const dirs=[-w,1-w,1,w+1,w,w-1,-1,-w-1],p=new Uint8Array(8);
 for(let k=0;k<65;k++){
  let changed=0;
  for(let side=0;side<2;side++){
   let del=[];
   for(let i=w+1;i<mask.length-w-1;i++)if(mask[i]){
    let b=0,c=0;
    for(let j=0;j<8;j++)b+=p[j]=mask[i+dirs[j]];
    if(b<2||b>6)continue;
    for(let j=0;j<8;j++)if(!p[j]&&p[(j+1)%8])c++;
    if(c!==1)continue;
    if(side?(p[0]*p[2]*p[6]||p[0]*p[4]*p[6]):(p[0]*p[2]*p[4]||p[2]*p[4]*p[6]))continue;
    del.push(i)
   }
   for(let i of del)mask[i]=0;changed+=del.length
  }
  if(!changed)break
 }
 const neighbors=i=>dirs.filter((d,j)=>mask[i+d]&&(!(j%2)||!(mask[i+dirs[(j+7)%8]]||mask[i+dirs[(j+1)%8]]))).map(d=>i+d);
 let paths=[],edges=new Map;
 mask.forEach((v,i)=>{if(v)edges.set(i,new Set(neighbors(i)))});
 const ends=[...edges.keys()].sort((a,b)=>edges.get(a).size-edges.get(b).size);
 for(let start of ends)while(edges.get(start).size){
   let i=start,prev=-1,arr=[];
   while(true){
    arr.push([i%w,i/w|0]);
    let ns=edges.get(i);if(!ns.size||i===start&&prev!==-1)break;
    let j=ns.values().next().value;
    if(ns.size>1&&prev!==-1){
     const score=k=>((i%w-prev%w)*(k%w-i%w)+((i/w|0)-(prev/w|0))*((k/w|0)-(i/w|0)))/Math.hypot(k%w-i%w,(k/w|0)-(i/w|0));
     for(let n of ns)if(score(n)>score(j))j=n
    }
    ns.delete(j);edges.get(j).delete(i);prev=i;i=j
   }
   if(arr.length>=5)paths.push(arr)
 }
 return paths
}
// Look for round point markers before text filtering and thinning can erase
// isolated dots. Only accept a series when every edge has actual ink support.
function markedSeries(ink,w,h){
 const d=Float32Array.from(ink,v=>v?10000:0),diagonal=Math.SQRT2;
 for(let y=1;y<h-1;y++)for(let i=y*w+1;i<(y+1)*w-1;i++){
  if(d[i])d[i]=Math.min(d[i-1]+1,d[i-w]+1,d[i-w-1]+diagonal,d[i-w+1]+diagonal)
 }
 for(let y=h-2;y>0;y--)for(let i=(y+1)*w-2;i>y*w;i--){
  if(d[i])d[i]=Math.min(d[i],d[i+1]+1,d[i+w]+1,d[i+w+1]+diagonal,d[i+w-1]+diagonal)
 }
 const rings=Array.from({length:32},(_,i)=>[Math.cos(i*Math.PI/16),Math.sin(i*Math.PI/16)]);
 const peaks=[];
 for(let i=w;i<d.length-w;i++){
  let r=d[i];if(r<3||r>Math.min(w,h)*.065||r<d[i-1]||r<d[i+1]||r<d[i-w]||r<d[i+w])continue;
  const x=i%w,y=Math.floor(i/w);
  if(Math.min(x,y,w-x,h-y)<r*.8)continue;
  let outside=0,inside=0;
  for(let [a,b] of rings){
   const read=k=>ink[Math.round(y+b*r*k)*w+Math.round(x+a*r*k)]||0;
   outside+=read(1.32);inside+=read(.78);
  }
  if(outside<=11&&inside>=28)peaks.push({x,y,r});
  if(peaks.length>2000)return null
 }
 const dots=[];
 for(let peak of peaks.sort((a,b)=>b.r-a.r)){
  if(dots.some(v=>Math.hypot(v.x-peak.x,v.y-peak.y)<v.r*2.25))continue;
  dots.push(peak);if(dots.length>100)return null
 }
 if(dots.length<3)return null;
 const radius=dots[2].r;
 const candidates=dots.filter(p=>p.r>=.7*radius&&p.r<=1.35*radius).sort((a,b)=>a.x-b.x);
 if(candidates.length<3||candidates.at(-1).x-candidates[0].x<w*.43)return null;
 // Refine each centre from near-maximal pixels on the distance map.
 const points=candidates.map(({x,y,r})=>{
  let X=0,Y=0,n=0;
  for(let j=-2;j<=2;j++)for(let k=-2;k<=2;k++){
   if(d[(y+j)*w+x+k]>=r-.8){X+=x+k;Y+=y+j;n++}
  }
  return [X/n,Y/n]
 });
 for(let i=1;i<points.length;i++){
  let [x,y]=points[i-1],dx=points[i][0]-x,dy=points[i][1]-y,L=Math.hypot(dx,dy);
  if(dx<2*radius||L<4*radius)return null;
  let misses=0,total=0,gap=0,thick=0;
  for(let j=1.48*radius;j<L-1.48*radius;j++){
   let strength=0;
   for(let k=-2;k<=2;k++){
    let u=Math.round(x+(dx*j-dy*k)/L),v=Math.round(y+(dy*j+dx*k)/L);
    strength=Math.max(strength,d[v*w+u]||0)
   }
   if(strength>0)gap=0;
   else{misses++;if(++gap>Math.max(3,L*.055))return null}
   thick+=strength;total++
  }
  if(!total||misses>total*.13||thick/total>radius*.8)return null
 }
 // A second curve or a longer unmarked tail should not disappear silently.
 let count=0,explained=0;
 for(let i=0;i<ink.length;i++)if(ink[i]){
  count++;let x=i%w,y=Math.floor(i/w);
  for(let j=1;j<points.length;j++){
   let [a,b]=points[j-1],dx=points[j][0]-a,dy=points[j][1]-b;
   if(x<a-2*radius||x>a+dx+2*radius)continue;
   let t=clamp(((x-a)*dx+(y-b)*dy)/(dx*dx+dy*dy),0,1);
   if(Math.hypot(x-a-t*dx,y-b-t*dy)<1.55*radius){explained++;break}
  }
 }
 return explained>=count*.87?points:null
}
function extract(image,mode,threshold,trees){
 const {width:w,height:h,data}=image,N=w*h,ink=new Uint8Array(N),color=new Uint8Array(N),gray=new Float32Array(N);
 let saturated=0;
 for(let i=0;i<N;i++){
  let r=data[4*i],g=data[4*i+1],b=data[4*i+2],mx=Math.max(r,g,b),mn=Math.min(r,g,b);
  color[i]=mx-mn;gray[i]=.3*r+.59*g+.11*b;
  if(color[i]>54&&gray[i]<224)saturated++
 }
 const colored=mode==='plot'&&saturated>N*.002;
 const integral=new Float64Array(N);
 for(let y=0;y<h;y++){let line=0;for(let x=0;x<w;x++){let i=y*w+x;line+=gray[i];integral[i]=line+(y?integral[i-w]:0)}}
 for(let y=1;y<h-1;y++)for(let x=1;x<w-1;x++){
   let i=y*w+x,l=Math.max(x-19,0),r=Math.min(w-1,x+19),t=Math.max(y-19,0),b=Math.min(h-1,y+19);
   const mean=(integral[b*w+r]-integral[t*w+r]-integral[b*w+l]+integral[t*w+l])/((b-t)*(r-l));
   ink[i]=colored?color[i]>Math.max(22,100-threshold)&&gray[i]<235:(gray[i]<mean-(78-threshold*.85)||gray[i]<threshold*.96)
 }
 if(!colored&&mode==='plot'){
  const rows=new Uint16Array(h),cols=new Uint16Array(w);
  ink.forEach((v,i)=>{if(v){rows[i/w|0]++;cols[i%w]++}});
  ink.forEach((v,i)=>{if(v&&(rows[i/w|0]>w*.57||cols[i%w]>h*.58))ink[i]=0})
 }
 if(mode==='plot'){
  let markers=markedSeries(ink,w,h);
  if(markers)return {paths:[markers],marked:true,groups:1,dropped:0,closeCalls:0,colored}
 }
 const mask=new Uint8Array(N),dirs=[1,-1,w,-w,w-1,w+1,-w+1,-w-1];
 let groups=0,dropped=0,closeCalls=0;
 for(let i=0;i<N;i++)if(ink[i]){
  let q=[i];ink[i]=0;
  for(let k=0;k<q.length;k++)for(let d of dirs){let j=q[k]+d;if(ink[j]){q.push(j);ink[j]=0}}
  if(q.length<6)continue;
  if(q.length>N*.35)continue;
  const v=features(q,w,h,color),p=probability(v,trees);
  if(p>.26&&p<.73)closeCalls++;
  if(mode!=='raw'&&p<(mode==='plot'?.43:.34)){dropped++;continue}
  for(let j of q)mask[j]=1;groups++
 }
 if(groups>700)throw Error('Too much detail. Crop closer to one diagram or lower the sensitivity.');
 let paths=thin(mask,w).filter(p=>p.length>Math.max(w,h)*.011).map(p=>simplify(p,1.2));
 if(mode==='plot'){
  for(let a of paths)if(a[0][0]>a.at(-1)[0])a.reverse();
  paths.sort((a,b)=>a[0][0]-b[0][0]);
  for(let i=0;i<paths.length-1;){let p=paths[i],r=paths[i+1];if(dist(p.at(-1),r[0])<Math.min(12,w*.025)&&p.at(-1)[0]<=r[0][0]+2){p.push(...r);paths.splice(i+1,1)}else i++}
 }
 const len=p=>p.reduce((z,b,i)=>z+(i?dist(p[i-1],b):0),0);
 if(mode!=='plot')paths.sort((a,b)=>len(b)-len(a));
 if(!paths.length||Math.max(...paths.map(len))<Math.min(w,h)*.05)throw Error('No clear path. Try a tighter crop, higher sensitivity or another mode.');
 if(paths.length>80||paths.flat().length>2000)throw Error('Too many paths to emboss. Crop one figure or reduce the sensitivity.');
 return {paths,groups,dropped,closeCalls,colored}
}
if(typeof module!=='undefined')module.exports={extract,features,probability,simplify,dist}
