// Draw the same event, branch and release throughout the film.
export function sequence(){
 const {canvas,c,grad,box,path,light,type,smooth,clip}=window.stage;
 const paper="#faf5e9",ink="#141618",hot="#ff804e",ok="#9dd6bd",muted="#a4a7a7";
 const label=(s,x,y,px,color=paper,w=600,mono=false)=>{
  c.save();c.textAlign="left";c.font=w+" "+px+"px "+(mono?"Consolas":"Manrope");
  c.letterSpacing=(mono?0:-.045*px)+"px";c.fillStyle=color;c.fillText(s,x,y);c.restore()
 };
 const code=(s,x,y,px,col=paper)=>label(s,x,y,px,col,500,true);
 const dot=(x,y,r,col)=>box(x-r,y-r,r*2,r*2,r,col);
 const rule=(x,y,X,Y,col,w=3)=>path([[x,y],[X,Y]],col,w);
 const bg=document.createElement("canvas");bg.width=canvas.width;bg.height=canvas.height;
 box(0,0,1920,1080,0,grad(0,0,1800,1000,"#1c1d1e","#111314","#08090b"));
 for(let i=40;i<1920;i+=40)for(let j=20;j<1080;j+=40)dot(i,j,1.25,"#ffffff20");
 for(let x=0;x<1920;x+=80)rule(x,965,x,965+(x%320?9:23),"#e5e6e433",2);
 bg.getContext("2d").drawImage(canvas,0,0);
 function receipt(x,y,a,n){
  c.save();c.translate(x,y);c.rotate(a);
  c.beginPath();c.moveTo(-230,-285);c.lineTo(230,-285);
  for(let i=0;i<=46;i++)c.lineTo(230-10*i,278+(i%2)*10);
  c.closePath();c.shadowColor="#000a";c.shadowBlur=43;c.shadowOffsetY=31;c.fillStyle=paper;c.fill();
  c.shadowColor="transparent";code("PAYMENT", -180,-193,36,ink);
  label("#4821",-185,-77,98,ink,800);rule(-180,-36,180,-36,ink);
  code("Email sent",-180,44,47,ink);
  code(n===1?"09:41:02":"09:41:05",-180,105,38,"#695f58");
  for(let k=0;k<52;k++)box(-180+7*k,157,(k*37%5)+1,60,0,ink);
  c.restore()
 }
 function heading(tag,text){
  code(tag,125,151,42,hot);
  label(text,117,301,text.length>25?95:111,paper,700);
 }
 function tick(x,y,col){dot(x,y,32,col);path([[x-13,y],[x-3,y+10],[x+15,y-12]],ink,7)}
 function ring(x,y,color,r=25){dot(x,y,r+8,"#151718");dot(x,y,r,color);dot(x,y,r-9,"#141619")}
 function route(pts,p,color,width=9){
  const count=Math.floor(clip(p)*(pts.length-1));
  if(count)path(pts.slice(0,count+1),color,width);
  return pts[count]
 }
 function cursor(x,y){light(x,y,116,"#ff661d6a");dot(x,y,18,hot);dot(x,y,8,paper)}
 function graph(t,cover=false){
  const u=cover?4.55:t;
  const last=1460;
  const branch=Array.from({length:301},(_,i)=>{
   const x=338+i/300*(last-338);
   return [x,490+238*(smooth((x-338)/325)-smooth((x-1130)/330))]
  });
  rule(-100,490,2050,490,"#535759",9);
  rule(-100,490,338,490,paper,9);
  if(!cover)heading("GIT   /   REVIEW","One receipt per payment");
  else {label("From commit to production",118,258,123,paper,750);code("GIT   /   PIPELINE   /   MONITORING",128,357,43,hot)}
  const p=smooth((u-.1)/4.64);
  const [x,y]=route(branch,p,hot);
  for(const n of [120,338])ring(n,490,paper);
  code("main",246,424,47);
  if(u>1.1){ring(683,728,hot);code("fix/duplicate-email",500,842,49,hot)}
  if(u>3.1){ring(1115,728,hot);if(!cover)code("retry test",953,598,46,paper)}
  if(u>4.74){
   const a=smooth((u-4.74)/1.26);
   rule(last,490,last+610*a,490,hot,9);ring(last,490,hot);
   code("a91c7e2",1337,417,49,hot);cursor(last+610*a,490)
  }else cursor(x,y)
 }
 window.draw=(t,poster)=>{
  c.drawImage(bg,0,0,1920,1080);
  if(poster){graph(0,true);return}
  const starts=[0,5,10,16,23,29,35],i=starts.filter(s=>s<=t).length-1,u=t-starts[i];
  const push=(s,x=960,y=540)=>{c.translate(x,y);c.scale(s,s);c.translate(-x,-y)};
  c.save();
  if(i===0||i===6){
   const end=i===6;
   push(1+.039*smooth(u/4));
   light(1460,500,800,end?"#70c29735":"#ff5b2644");
   const second=smooth((u-1.48)/.46);
   label("One payment.",111,461,134,paper,750);
   if(end||second>0){
    c.save();c.globalAlpha=end?1:second;
    label(end?"One receipt.":"Two receipts.",111,620+(end?0:26*(1-second)),134,end?ok:hot,750);c.restore()
   }
   if(!end&&u>2.9)code("delivery.log",120,772,52,muted);
   receipt(1430-(end?0:112*second),535-(end?0:43*second)+780*(1-smooth((u+.08)/.42)),end?.046:-.116,1);
   if(!end&&second>0)receipt(1572,597+870*(1-second),.116,2);
  }else if(i===1){
   push(1+.082*smooth(u/5),545,595);
   heading("LOGS   /   RECEIPTS","Same payment ID");
   for(let k=0;k<2;k++){
    const y=518+k*164,a=smooth((u-k*.86)/.48);
    c.save();c.globalAlpha=a;c.translate(55*(1-a),0);
    rule(130,y-87,1770,y-87,"#ffffff35",2);
    code(k?"09:41:05":"09:41:02",135,y,55,muted);
    box(504,y-65,463*smooth((u-1.27)/.42),88,5,"#ff7d4730");
    code("payment=4821",524,y,57,hot);code(k?"retry":"initial",1030,y,52);
    code("sent",1512,y,58,k?hot:paper);c.restore();
   }
   if(u>2.55){const w=smooth((u-2.55)/.5);rule(1510,706,1510+143*w,706,hot,6);code("2 deliveries",1250,826,49,hot)}
  }else if(i===2){
   c.translate(82-126*smooth(u/5),0);
   graph(u);
  }else if(i===3){
   heading("PIPELINE   /   a91c7e2","Verify the release");
   const xs=[262,724,1174,1640],times=[.85,2.4,4,5.65];
   const x=xs.reduce((v,n,j)=>v+(n-(xs[j-1]??-12))*smooth((u-(times[j-1]??0))/(times[j]-(times[j-1]??0))),-12);
   rule(0,491,1920,491,"#414445",9);rule(0,491,x,491,hot,9);
   xs.forEach((n,j)=>{
    const passed=u>times[j],active=!passed&&u>(times[j-1]??0);
    if(passed)tick(n,491,ok);else ring(n,491,active?hot:"#565c60");
    type(["Retry test","Build","Scan","Publish"][j],n,627,62,passed||active?paper:muted);
   });
   if(u<5.65)cursor(x,491);
   else {rule(1640,491,1640+360*smooth((u-6.1)/.9),491,ok,9);tick(1640,491,ok)}
   const msg=u<2.4?"2 requests   /   1 delivery":u<4?"Building receipts:a91c7e2":u<5.65?"Checking image packages":"Image ready for rollout";
   code(msg,135,817,57,u>5.65?ok:paper);
  }else if(i===4){
   heading("PRODUCTION   /   a91c7e2","Roll out the change");
   const rows=[["$ docker compose up -d receipts",.05],["  receipts   running",1.85],["$ curl -fsS localhost/health",2.56],["  200 OK",4.54]];
   for(const [j,[str,at]] of rows.entries()){
    const n=j%2===0?Math.floor(clip((u-at)/1.24)*str.length):u>at?str.length:0;
    if(!n)continue;
    const y=455+j*121;
    code(j===3?"  healthy":str.slice(0,n),135,y,67,j%2===0?paper:ok);
    if(n<str.length)box(140+36.85*n,y-58,6,68,1,hot)
   }
   if(u>4.5)rule(1200,804,1200+720*smooth((u-4.5)/1.48),804,hot,7);
  }else{
   heading("MONITORING   /   RECEIPTS","Check the retry");
   const marker=997;
   code("Error rate",131,461,47,muted);
   const curve=Array.from({length:360},(_,n)=>[131+n*4.6,550+8*Math.sin(n*.35)+4*Math.sin(n*.69)-29*Math.exp(-(((n-84)/6)**2))-23*Math.exp(-(((n-235)/7)**2))]);
   route(curve,.52+.48*clip(u/4.7),paper,5);
   rule(marker,373,marker,848,hot,4);code("deploy",marker+23,417,40,hot);
   code("payment=4821",132,697,55);
   code("initial   sent",132,804,52,muted);
   if(u>1.9){code("payment=4821",1065,697,55);code("retry",1065,804,52,muted)}
   if(u>3.94){code("skipped",1307,804,56,ok);tick(1620,787,ok)}
  }
  c.restore();
  if(i===1||i===3||i===4||i===5)light(1830,180,730,"#e6662110");
 };
}
