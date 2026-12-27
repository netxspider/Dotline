// Deterministic extra-trees ensemble. Only synthetic drawings, no uploaded data.
const {createCanvas}=require('@napi-rs/canvas'),{features,probability}=require('../src/vision.js'),fs=require('node:fs');
let seed=93573;
function rnd(){seed=(Math.imul(1664525,seed)+1013904223)>>>0;return seed/4294967296}
const between=(a,b)=>a+(b-a)*rnd(),pick=a=>a[Math.floor(rnd()*a.length)];
function sample(label){
 const w=256,h=176,c=createCanvas(w,h).getContext('2d');
 c.strokeStyle=c.fillStyle='black';c.lineWidth=between(1,4);c.lineCap='round';
 let L=rnd()<.25?between(8,40):between(16,231),A=rnd()<.30?between(6,40):between(9,144);
 if(label){
 c.beginPath();
 switch(pick([0,1,2,3,4,5])){
 case 0:for(let i=0;i<=L;i++)c.lineTo(7+i,85+A/2*Math.sin(i/L*8));break;
 case 1:c.ellipse(128,88,L/2,A/2,0,0,2*Math.PI);break;
 case 2:c.rect(5,7,L,A);break;
 case 3:c.moveTo(10,9);c.lineTo(10+L,9+A);break;
 case 4:c.moveTo(6,8);c.lineTo(6,8+A);c.lineTo(6+L,8+A);c.closePath();break;
 case 5:c.moveTo(8,82);for(let i=0;i<10;i++)c.lineTo(8+i*L/10,82+(i%2?A/3:-A/3));break
 }c.stroke()
 }else{
 if(rnd()<.80){
 c.font=pick(['','bold ','italic '])+Math.floor(between(7,43))+'px '+pick(['Arial','Times','sans-serif','serif']);
 c.save();c.translate(32,48);c.rotate(between(-.3,.3));c.fillText(rnd()<.15?pick(['10','max','+2','t(s)','0.5','33','x²','cm']):pick('aXWZTV2+3457890126fEuybH?*#%()/<>'),0,0);c.restore()
 }else if(rnd()<.6)c.fillRect(8,15,between(2,16),between(1,4));
 else{c.beginPath();c.arc(10,10,between(1,6),0,2*Math.PI);c.fill()}
 }
 let rgba=c.getImageData(0,0,w,h).data,pts=[],sat=new Uint8Array(w*h),ink=rnd()<.33?Math.floor(between(45,199)):0;
 for(let j=0;j<w*h;j++)if(rgba[j*4+3]>100){pts.push(j);sat[j]=ink}
 if(!pts.length)return sample(label);return [features(pts,w,h,sat),label]
}
function grow(rows,depth=0){
 let avg=rows.reduce((a,b)=>a+b[1],0)/rows.length;
 if(avg===0||avg===1||depth>=8||rows.length<12)return +avg.toFixed(4);
 let best=-1,chosen;
 for(let k=0;k<22;k++){
 const f=(rnd()*10)|0,t=+pick(rows)[0][f].toFixed(6),lo=[],hi=[];let n=0,m=0;
 for(let a of rows)if(a[0][f]<=t){lo.push(a);n+=a[1]}else{hi.push(a);m+=a[1]}
 if(!lo.length||!hi.length)continue;
 const score=n*n/lo.length+m*m/hi.length;
 if(score>best){best=score;chosen=[f,t,lo,hi]}
 }
 return !chosen?avg:[chosen[0],chosen[1],grow(chosen[2],depth+1),grow(chosen[3],depth+1)]
}
let data=Array.from({length:2400},(_,i)=>sample(i%2));
let forest=Array.from({length:23},()=>grow(data.map(()=>pick(data))));
let valid=Array.from({length:600},(_,i)=>sample(i%2));
console.log('Synthetic component holdout, correct / 600:',valid.filter(([v,y])=>+(probability(v,forest)>.43)===y).length);
fs.writeFileSync('src/forest.json',JSON.stringify(forest))
