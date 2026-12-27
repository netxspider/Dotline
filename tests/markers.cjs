// A set of independent synthetic charts. No imported user files are required.
const {createCanvas}=require('@napi-rs/canvas'),assert=require('node:assert/strict');
const {extract}=require('../src/vision.js'),forest=require('../src/forest.json');
function check(ys,{radius=9,gap=3,colour='#174392',skip=-1}={}){
 const c=createCanvas(760,460),ctx=c.getContext('2d');
 ctx.fillStyle='white';ctx.fillRect(0,0,760,460);
 const points=ys.map((y,i)=>[46+i*668/(ys.length-1),y]);
 ctx.lineWidth=5;ctx.strokeStyle=colour;
 for(let i=1;i<points.length;i++)if(i!==skip){
  ctx.beginPath();ctx.moveTo(...points[i-1]);ctx.lineTo(...points[i]);ctx.stroke()
 }
 for(const p of points)for(let r of [radius+gap,radius]){
  ctx.fillStyle=r===radius?colour:'white';ctx.beginPath();ctx.arc(...p,r,0,Math.PI*2);ctx.fill()
 }
 let result=extract(ctx.getImageData(0,0,760,460),'plot',50,forest);
 if(skip>0){assert(!result.marked);assert(result.paths.length>1);return}
 assert(result.marked);assert.equal(result.paths.length,1);assert.equal(result.paths[0].length,ys.length);
 result.paths[0].forEach(([x,y],i)=>assert(Math.hypot(x-points[i][0],y-ys[i])<=1.6))
}
check([390,270,150,54,190,340,95]);
check([60,180,300,116,180],{colour:'#198655',radius:11,gap:0});
check([130,210,320,45,360,124],{colour:'#b11734',radius:8,gap:4});
check([380,240,100,50,320,120],{skip:3});
console.log('Marker order, centres, collinear points and true gaps passed')
