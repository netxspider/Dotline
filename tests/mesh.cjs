// Verify the actual binary export, including shared edges and face winding.
const assert = require('node:assert/strict');
module.exports = function checkMesh(data) {
 const vertices = new Map(), edges = new Map();
 const min=[Infinity,Infinity,Infinity],max=[-Infinity,-Infinity,-Infinity];
 function point(pos) {
   const key=data.toString('hex',pos,pos+12);
   if(!vertices.has(key)){
     vertices.set(key,vertices.size+1);
     for(let axis=0;axis<3;axis++){
       const x=data.readFloatLE(pos+axis*4);
       assert(Number.isFinite(x));min[axis]=Math.min(x,min[axis]);max[axis]=Math.max(x,max[axis]);
     }
   }
   return vertices.get(key);
 }
 function edge(a,b){
   assert.notEqual(a,b);
   let key=Math.min(a,b)*10000000+Math.max(a,b),sign=a<b?1:-1;
   if(edges.has(key)){assert.equal(edges.get(key),-sign);edges.set(key,0)}
   else edges.set(key,sign);
 }
 for(let pos=84;pos<data.length;pos+=50){
  let a=point(pos+12),b=point(pos+24),c=point(pos+36);
  edge(a,b);edge(b,c);edge(c,a)
 }
 for(let v of edges.values())assert.equal(v,0);
 assert.deepEqual(min,[0,0,0]);assert.deepEqual(max.slice(0,2),[160,100]);assert(max[2]>2.8);
 console.log('Closed mesh, paired edges',edges.size,'dimensions',max);
};
