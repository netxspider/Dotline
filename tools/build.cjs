const fs=require('node:fs'),zlib=require('node:zlib'),path=require('node:path');
const read=p=>fs.readFileSync(p,'utf8'),base=p=>fs.readFileSync(p).toString('base64');
let css=[400,500,600,700,800].map(w=>"@font-face{font-family:DM;font-weight:"+w+";src:url(data:font/woff2;base64,"+base('assets/dm-sans-latin-'+w+'-normal.woff2')+")}").join('')+read('src/style.css')+read('src/classroom.css');
let page=read('src/page.html').replace('<!--LEARN-->',read('src/classroom.html'));
const dir=path.join(process.env.NODE_PATH||'node_modules','lucide/dist/esm/icons');
const icons={};
for(let n of 'mic headphones share-2 folder-open arrow-left arrow-right circle-question-mark accessibility pencil upload download chevron-down expand file-image rotate-ccw grip-vertical axis-3d box scan maximize minimize rotate-3d ruler minus plus audio-lines hand play pause volume-2 volume-x speech square map-pin chevron-right shield-check keyboard x file-text camera table-2 messages-square printer languages chart-line'.split(' ')){
 let file=read(path.join(dir,n+'.js')),data=require('node:vm').runInNewContext(file.substring(file.indexOf('= [')+2,file.lastIndexOf('];')+1));
 icons[n]='<svg viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">'+data.map(([tag,attr])=>'<'+tag+' '+Object.entries(attr).map(([k,v])=>k+'="'+v+'"').join(' ')+'/>').join('')+'</svg>'
}
const code=['vision','relief','recognize','studio','ocr','data','inspect','tutor','examples','transfer','learner','scanner','files'].map(x=>read('src/'+x+'.js')).join('\n');
const compress=name=>zlib.gzipSync(fs.readFileSync(path.join(process.env.NODE_PATH||'node_modules','pdfjs-dist/build/'+name+'.min.mjs'))).toString('base64');
const pack=f=>zlib.gzipSync(fs.readFileSync('assets/ocr/'+f)).toString('base64');
const ocr={api:pack('tesseract.esm.min.js'),worker:pack('worker.min.js'),core:pack('core.js'),lang:base('assets/ocr/eng.gz')};
const script="'use strict';\nconst shapeForest="+read('src/shapes.json')+",ocrCode="+JSON.stringify(ocr)+",icons="+JSON.stringify(icons)+",forest="+read('src/forest.json')+",pdfData='"+compress('pdf')+"',workerData='"+compress('pdf.worker')+"';\n"+code;
const notices=fs.readdirSync('licenses').map(n=>n+'\n'+read('licenses/'+n)).join('\n');
fs.writeFileSync('index.html',page.replace('/*STYLE*/',()=>css).replace('/*CODE*/',()=>script).replace('<script type="application/json"',()=>'<template id="third-party-notices">'+notices.replaceAll('&','&amp;').replaceAll('<','&lt;')+'</template><script type="application/json"'));
