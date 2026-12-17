import {sequence} from "./workflow.mjs";
// Run with node scripts/promo.mjs preview | web | master. Requires Chrome and FFmpeg.
import { chromium } from "playwright";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { readFileSync,writeFileSync,mkdirSync } from "node:fs";
const mode=process.argv[2]||"preview",master=mode==="master",fps=master?60:30;
mkdirSync("build/frames",{recursive:true});
const browser=await chromium.launch({channel:"chrome"});
try{
const page=await browser.newPage();
await page.route("http://localhost/film",route=>route.fulfill({contentType:"text/html",body:"<html></html>"}));
await page.goto("http://localhost/film");
const font=readFileSync("node_modules/@fontsource-variable/manrope/files/manrope-latin-wght-normal.woff2").toString("base64");
await page.evaluate(async ([size,font])=>{
 const face=new FontFace("Manrope","url(data:font/woff2;base64,"+font+")",{weight:"200 800"});
 document.fonts.add(await face.load());
 const canvas=document.createElement("canvas");canvas.width=1920*size;canvas.height=1080*size;
 const c=canvas.getContext("2d",{alpha:false});c.scale(size,size);
 const white="#faf5e9";
 const clip=v=>Math.max(0,Math.min(1,v)),smooth=v=>clip(v)**2*(3-2*clip(v));
 function grad(x,y,X,Y,...stops){const g=c.createLinearGradient(x,y,X,Y);stops.forEach((s,i)=>g.addColorStop(i/(stops.length-1),s));return g}
 function box(x,y,w,h,r,color,line=0){c.beginPath();c.roundRect(x,y,w,h,r);if(line){c.lineWidth=line;c.strokeStyle=color;c.stroke()}else{c.fillStyle=color;c.fill()}}
 function path(pts,color,w=2){c.beginPath();pts.forEach(([x,y])=>c.lineTo(x,y));c.lineJoin="round";c.lineCap="round";c.strokeStyle=color;c.lineWidth=w;c.stroke()}
 function light(x,y,r,color){const g=c.createRadialGradient(x,y,0,x,y,r);g.addColorStop(0,color);g.addColorStop(1,color.slice(0,7)+"00");box(x-r,y-r,r*2,r*2,0,g)}
 function type(s,x,y,px,color=white,weight=650,mono=false){c.font=weight+" "+px+"px "+(mono?"Consolas":"Manrope");c.textAlign="center";c.fillStyle=color;c.letterSpacing=(mono?1:-px*.036)+"px";c.fillText(s,x,y)}
 window.stage={canvas,c,grad,box,path,light,type,smooth,clip};
 window.render=(t,poster=false)=>{window.draw(t,poster);return modeFrame(t)};
 function modeFrame(t){
  if(window.encoder){
   const frame=new VideoFrame(canvas,{timestamp:Math.round(t*1000000)});
   window.encoder.encode(frame,{keyFrame:t%2===0});
   frame.close();
   return;
  }
  return canvas.toDataURL("image/jpeg",.95).split(",")[1]
 }
},[master?2:1,font]);
await page.evaluate(sequence);
const frame=async(t,poster=false)=>Buffer.from(await page.evaluate(args=>window.render(...args),[t,poster]),"base64");
if(mode==="preview"){
 for(const t of [3,8,14,17.9,21.9,27.8,31,34,36])writeFileSync("build/frames/"+t+".jpg",await frame(t));
 writeFileSync("build/frames/poster.jpg",await frame(0,true));
}else{
 await page.evaluate(async fps=>{
  window.chunks=[];
  window.encoder=new VideoEncoder({
   output(chunk){const data=new Uint8Array(chunk.byteLength);chunk.copyTo(data);window.chunks.push(data)},
   error(e){window.failure=String(e)}
  });
  window.encoder.configure({codec:fps===60?"avc1.640034":"avc1.640028",width:fps===60?3840:1920,height:fps===60?2160:1080,bitrate:fps===60?20000000:3200000,framerate:fps,avc:{format:"annexb"}});
 },fps);
 const ff=spawn(process.env.FFMPEG||"ffmpeg",["-loglevel","error","-y","-r",String(fps),"-f","h264","-i","pipe:0","-i","build/workflow.wav","-c:v","copy","-c:a","aac","-b:a","160k","-movflags","+faststart",master?"build/workflow-4k.mp4":"build/workflow.mp4"],{stdio:["pipe","inherit","inherit"]});
 const done=once(ff,"close");
 for(let s=0;s<38;s++){
  const bytes=await page.evaluate(async ([s,fps])=>{
   for(let i=0;i<fps;i++){
    window.render(s+i/fps);
    if(window.failure)throw Error(window.failure);
    while(window.encoder.encodeQueueSize>5)await new Promise(r=>setTimeout(r,5));
   }
   await window.encoder.flush();
   const blob=new Blob(window.chunks);window.chunks=[];
   return await new Promise(resolve=>{const r=new FileReader();r.onload=()=>resolve(r.result.split(",")[1]);r.readAsDataURL(blob)});
  },[s,fps]);
  if(!ff.stdin.write(Buffer.from(bytes,"base64")))await once(ff.stdin,"drain");
  if(s%5===0)console.log(mode,s);
 }
 ff.stdin.end();if((await done)[0])throw Error("Web encode failed");
}
}finally{await browser.close()}
