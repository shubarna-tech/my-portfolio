// Rebuild with a local Chrome and FFMPEG set to a binary with libx264.
import {chromium} from "playwright";
import {readFileSync,writeFileSync,mkdtempSync,unlinkSync,rmdirSync} from "node:fs";
import {join} from "node:path";
import {tmpdir} from "node:os";
import {spawn} from "node:child_process";
import {once} from "node:events";

const fps=24, duration=36, rate=44100;
const tmp=mkdtempSync(join(tmpdir(),"release-film-"));
const soundtrack=join(tmp,"score.pcm");
const samples=new Float32Array(duration*rate);
function chime(time,midi,volume,length){
  const f=440*2**((midi-69)/12);
  for(let i=0;i<length*rate;i++){
    const j=Math.round(time*rate)+i;
    if(j>=samples.length) break;
    const t=i/rate, phase=t*2*Math.PI*f;
    const envelope=Math.min(1,t*60)*Math.exp(-5*t/length)*Math.min(1,(length-t)*20);
    samples[j]+=volume*envelope*(Math.sin(phase)+.23*Math.sin(phase*2.001)+.06*Math.sin(phase*3));
  }
}
const chords=[[50,57,61,64,66],[45,52,59,61,64],[47,54,57,62,66],[43,50,57,59,62]];
for(let bar=0;bar<18;bar++){
  const notes=chords[bar===17?0:bar%4];
  chime(bar*2,notes[0]-12,.095,2.6);
  for(const [i,k] of [1,3,2,4].entries())chime(bar*2+i*.5,notes[k],.073,2);
  if(bar%2===0)chime(bar*2+.75,notes[3]+12,.055,1.6);
}
for(const t of [5,12,13.5,15,16.5,19,26,30,34])chime(t,81,.05,.6);
for(let i=0;i<samples.length;i++)samples[i]*=Math.min(1,(samples.length-i)/rate);
writeFileSync(soundtrack,Buffer.from(samples.buffer));
const browser=await chromium.launch({channel:"chrome"});
const page=await browser.newPage();
const asset=name=>"data:image/webp;base64,"+readFileSync("public/"+name+".webp").toString("base64");
await page.evaluate(async sources=>{
 const [bridge,server]=await Promise.all(sources.map(async src=>{const image=new Image();image.src=src;await image.decode();return image}));
 const canvas=document.createElement("canvas");canvas.width=1440;canvas.height=720;
 const c=canvas.getContext("2d",{alpha:false});
 const paper="#f5f7fa",ink="#131e33",blue="#1258d0",mint="#84efce";
 const clamp=t=>Math.min(1,Math.max(t,0));
 const ease=t=>1-(1-clamp(t))**3;
 function text(str,x,y,size,color=ink,weight=600,align="left",mono=false){
  c.font=weight+" "+size+"px "+(mono?"Consolas, monospace":"Arial, sans-serif");
  c.textAlign=align;c.fillStyle=color;c.fillText(str,x,y);
 }
 function box(x,y,w,h,r,color){c.beginPath();c.roundRect(x,y,w,h,r);c.fillStyle=color;c.fill()}
 function dot(x,y,r,color){c.beginPath();c.arc(x,y,r,0,Math.PI*2);c.fillStyle=color;c.fill()}
 function heading(title,sub){text(title,720,107,58,ink,700,"center");text(sub,720,165,32,"#44526b",400,"center")}
 function terminal(x,y,w,h,lines,t){
  box(x,y,w,h,28,ink);
  ["#ff816b","#ffc669",mint].forEach((color,i)=>dot(x+44+i*28,y+38,8,color));
  lines.forEach(([s,start,cmd],i)=>{
    if(t<start)return;
    const n=cmd?Math.floor((t-start)*21):s.length;
    text(s.slice(0,n)+(n<s.length?"▌":""),x+40,y+110+56*i,32,cmd?"white":mint,500,"left",true);
  });
 }
 function check(x,y,p){
   dot(x,y,32,"#d8f4e7");c.strokeStyle="#03774e";c.lineWidth=7;c.lineCap="round";
   c.beginPath();c.moveTo(x-14,y);c.lineTo(x-4,y+10);c.lineTo(x+15,y-12);
   c.setLineDash([50,52]);c.lineDashOffset=50*(1-p);c.stroke();c.setLineDash([]);c.lineDashOffset=0;
 }
 window.render=(t)=>{
  box(0,0,1440,720,0,paper);
  if(t<5||t>=33){
    c.drawImage(bridge,0,240,1440,480);
    box(0,0,1440,242,0,"#f2f9fd");
    heading(t<5?"From code to production":"The next change starts here.",t<5?"DevOps connects a developer’s change to the servers that run it.":"What we learn in production goes back to the developers.");
    const p=clamp((t<5?t-.6:t-33)/(t<5?3.8:2.6));
    dot(720,231,6,"#a9c4e4");
    box(335,229,770,4,2,"#c4d6e9");box(t<5?335:1105-770*p,229,770*p,4,2,blue);
    dot(t<5?335+770*p:1105-770*p,231,10,blue);
  }else if(t<12){
    heading("Merge a reviewed change","The command line brings the approved fix into the main branch.");
    terminal(175,218,1090,366,[["$ git switch main",0,true],["Switched to branch 'main'",1.15],["$ git merge fix/receipt",2,true],["Fast-forward   •   1 file changed",3.45],["$ git push origin main",4.25,true]],t-5);
  }else if(t<19){
    heading("The pipeline takes over","Each check must pass before the next stage can start.");
    ["Test","Scan","Publish","Deploy"].forEach((name,i)=>{
      const x=222+332*i,p=clamp((t-12-i*1.45)/1.15);
      if(i<3){box(x+100,342,132,6,3,"#c5d0df");box(x+100,342,132*ease((p-.7)/.3),6,3,blue)}
      box(x-127,265,254,186,26,p>0?ink:"#dce3ee");
      if(p>=.8)check(x,322,ease((p-.8)*5));else {dot(x,322,24,"#adbbce");if(p>0)dot(x,322,24*p,mint)}
      text(name,x,411,34,p>0?"white":ink,600,"center");
    });
    text(["Run automated tests","Check images and secrets","Publish the container image","Start the updated service"][Math.min(3,Math.floor((t-12)/1.45))],720,555,36,blue,600,"center");
  }else if(t<26){
    heading("Check the server","A successful deploy is only the start. Is the service healthy?");
    c.drawImage(server,907,236,432,346);
    terminal(87,223,812,374,[["$ docker compose ps",0,true],["receipts   running (healthy)",1.25],["$ docker compose logs --tail 5",2.05,true],["GET /health    200 OK",3.85],["$ df -h /",4.4,true],["Disk space     64% available",5.25]],t-19);
  }else{
    heading("Connect local and cloud systems","In a hybrid setup, private servers can work alongside a public cloud.");
    const p=clamp((t-26.5)/5.6);
    box(366,361,692,7,4,"#bac9de");box(366,361,692*clamp(p*2),7,4,blue);
    dot(366+692*(1-Math.abs(2*p-1)),365,15,blue);
    text("Private connection",712,319,30,ink,500,"center");
    for(let i=0;i<3;i++){box(120,242+i*73,280,65,17,ink);dot(360,275+i*73,10,mint);box(147,268+i*73,125,13,6,"#687d9d")}
    dot(1179,317,95,blue);dot(1087,382,77,blue);dot(1260,382,77,blue);box(1085,333,180,126,1,blue);
    text("Local servers",260,537,36,ink,600,"center");text("Public cloud",1174,537,36,ink,600,"center");
    text(p<.5?"Request":"Response",712,449,32,blue,600,"center");
  }
  if(t>=5&&t<33)text("ILLUSTRATIVE WORKFLOW",720,665,21,"#536079",500,"center",true);
  const fade=Math.max(...[5,12,19,26,33].map(stop=>clamp(1-Math.abs(t-stop)/.2)));
  if(fade>0){c.globalAlpha=fade;box(0,0,1440,720,0,paper);c.globalAlpha=1}
  return canvas.toDataURL("image/jpeg",.94).split(",")[1];
 };
},[asset("bridge"),asset("devops-hero")]);
const ff=spawn(process.env.FFMPEG||'ffmpeg',["-loglevel","error","-y","-f","image2pipe","-vcodec","mjpeg","-framerate",String(fps),"-i","pipe:0","-f","f32le","-ar",String(rate),"-ac","1","-i",soundtrack,"-c:v","libx264","-threads","3","-preset","veryfast","-crf","18","-pix_fmt","yuv420p","-movflags","+faststart","-c:a","aac","-b:a","96k","public/release.mp4"],{stdio:["pipe","inherit","inherit"]});
const done=once(ff,'close');
try{
 for(let i=0;i<duration*fps;i+=8){
  const frames=await page.evaluate(([start,rate])=>Array.from({length:8},(_,k)=>window.render((start+k)/rate)),[i,fps]);
  for(const frame of frames)if(!ff.stdin.write(Buffer.from(frame,"base64")))await once(ff.stdin,'drain');
 }
 ff.stdin.end();
 const [code]=await done;if(code)throw Error("Encoding failed");
} finally {await browser.close();unlinkSync(soundtrack);rmdirSync(tmp)}
