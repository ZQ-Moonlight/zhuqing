// Source-frame numbers from the 24 fps, 4096 × 1716 recreation. Cut from
// the director credit to the last title card, keeping the original timecode.
const byline = [5604,5607,5610,5613,5616,5619,5623,5634,5648,5662,5676,5684,5688,5691,5694,5697];
const letters = [7081,7084,7087,7090,7093,7097,7101,7105,7115,7126,7130,7132,7133,7134,7135,7137,7138,7139,7140,7142,7143,7145,7146,7148,7150,7152,7154,7156,7158,7163,7170,7184];
const centers = [-952,-778,-606,-432,-258,-92,72,250,428,608,782,956];
const segments = [0,94,143,175,197];
const stills = [44,114,171,185];
const cap=(x:number,min=0,max=1)=>Math.max(min,Math.min(max,x));
const source=(f:number)=> f<94 ? 5604+f : 7081+f-94;
function indexAt(frames:number[],f:number){
  let i=frames.length-1;
  while(i>0&&frames[i]>f)i--;
  return i;
}
function tc(n:number){
  return [0, Math.floor(n/1440),Math.floor(n/24)%60,n%24].map(x=>String(x).padStart(2,"0")).join(":");
}
function clock(frame:number){
  const i=Math.min(indexAt(segments,frame),3);
  return (i+cap((frame-segments[i])/(segments[i+1]-segments[i])))/4;
}
function at(p:number){
  const i=Math.min(3,Math.floor(p*4));
  return Math.round(segments[i]+(p*4-i)*(segments[i+1]-segments[i]));
}

const section=document.getElementById("end-titles");
if(section) mount(section);

function mount(root:HTMLElement){
  const q=<T extends HTMLElement=HTMLElement>(s:string)=>root.querySelector<T>(s)!;
  const pin=q(".ending-pin"), plate=q(".ending-frame"), bar=q(".ending-transport");
  const range=q<HTMLInputElement>("input"), play=q<HTMLButtonElement>(".ending-play");
  const fallback=q(".ending-fallback"), counter=q("[data-tc]"), canvas=q<HTMLCanvasElement>("canvas");
  const prose=Array.from(root.querySelectorAll<HTMLElement>(".ending-caption p"));
  const labels=Array.from(root.querySelectorAll<HTMLElement>(".ending-fallback>span"));
  const beats=Array.from(root.querySelectorAll<HTMLButtonElement>(".ending-beats button"));
  const reduce=matchMedia("(prefers-reduced-motion:reduce)");
  const ctx=canvas.getContext("2d",{alpha:false});
  const images=new Map<string,HTMLImageElement>();
  const header=document.querySelector<HTMLElement>("[data-site-header]")!;
  let near=false,loaded=false,frame=stills[0],part=-1,playing=false,started=0,paused=0;
  let request=0,tick=0,resize=0,pinned=false,top=0,travel=0,pixel=1;
  let engaged=false,realign=0;
  let previousY=scrollY,anchorY=scrollY;
  const motion=()=>!reduce.matches && !document.hidden;

  // Never put media URLs in src attributes on initial load. The letters
  // are individual 72 × 64 crops, not full-frame bitmaps or a video seek.
  function load(){
    if(loaded||!ctx)return;
    loaded=true;
    for(const name of ["byline","letters","cut"]){
      const image=new Image();
      image.decoding="async";
      image.onload=()=>{images.set(name,image);if(near)render(frame,true)};
      image.src=root.dataset.sheets+name+".webp";
    }
  }
  function size(){
    pixel=Math.min(2,window.devicePixelRatio||1,2000/Math.max(1,plate.clientWidth));
    const w=Math.round(plate.clientWidth*pixel),h=Math.round(plate.clientHeight*pixel);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h}
  }
  function draw(n:number){
    const name=n>=7192?"cut":n>=7081?"letters":"byline";
    const image=images.get(name);
    if(!ctx||!image)return false;
    const w=canvas.width,h=canvas.height;
    ctx.globalCompositeOperation="source-over";ctx.globalAlpha=1;
    ctx.fillStyle="black";ctx.fillRect(0,0,w,h);
    if(name==="cut"){
      const dh=Math.max(h,w*202/480), dw=dh*480/202;
      ctx.drawImage(image,0,(n-7192)*202,480,202,(w-dw)/2,(h-dh)/2,dw,dh);
      return true;
    }
    const title=name==="letters";
    const frames=title?letters:byline;
    const a=indexAt(frames,n), b=Math.min(a+1,frames.length-1);
    const fade=b===a?0:(n-frames[a])/(frames[b]-frames[a]);
    // Match the original centers on desktop. On narrow phones enlarge the
    // glyphs within the same columns so a thin stroke isn't lost.
    const unit=w/(w/pixel<610?2130:2330);
    const scale=Math.min(h/174,Math.max(unit*1.34,Math.min(.98*pixel,unit*3.16),.42*pixel));
    const guide=playing?0:cap((n-7115)/15)*cap((7168-n)/10);
    const row=h*.5+guide*Math.min(h*.14,32*pixel);
    ctx.globalCompositeOperation="lighter";
    const paint=(k:number,weight:number)=>{
      if(!weight)return;
      if(!title){
        const sw=Math.min(620*pixel,w*.7,h*3.5)*(1+(n-frames[k])*.00062);
        ctx.globalAlpha=weight;
        ctx.drawImage(image,k%4*560,Math.floor(k/4)*112,560,112,(w-sw)/2,(h-sw/5)/2,sw,sw/5);
        return;
      }
      const sx=k%4*864,sy=Math.floor(k/4)*64;
      const alpha=weight*cap((7191-n)/7);
      for(let j=0;j<12;j++){
        ctx.globalAlpha=alpha;
        const x=w/2+centers[j]*unit;
        ctx.drawImage(image,sx+j*72,sy,72,64,x-scale*36,row-scale*32,72*scale,64*scale);
      }
    };
    paint(a,1-fade);paint(b,fade);
    // During inspection, hold the original E / space / R / U just above
    // the matching positions. Playback presents the lettering on its own.
    if(title&&guide>0){
      const offset=Math.min(h*.32,90*pixel);
      for(let j=0;j<12;j++){
        const x=w/2+centers[j]*unit;
        const y=row-offset, mark=Math.min(20*pixel,unit*56);
        const middle=j>=4&&j<8;
        ctx.globalAlpha=(middle ? .94 : .33)*guide;
        if(j!==5)ctx.drawImage(image,2*864+j*72,64,72,64,x-28*scale,y-25*scale,56*scale,50*scale);
        else{
          ctx.beginPath();ctx.strokeStyle="#f4c4a3";ctx.lineWidth=pixel;
          ctx.moveTo(x-mark*.48,y);ctx.lineTo(x-mark*.48,y+4*pixel);
          ctx.lineTo(x+mark*.48,y+4*pixel);ctx.lineTo(x+mark*.48,y);ctx.stroke();
        }
        if(!middle)continue;
        ctx.globalAlpha=.48*guide;ctx.fillStyle="#eaac83";
        ctx.fillRect(Math.round(x-pixel/2),y+offset*.31,Math.max(pixel,1),offset*.29);
      }
    }
    return true;
  }
  function render(f:number,force=false){
    if(!force && f===frame && part>=0)return;
    if(f!==frame)plate.removeAttribute("data-ended");
    frame=f;
    const n=source(f), p=clock(f), next=Math.min(3,Math.floor(p*4));
    if(next!==part){
      part=next;
      beats.forEach((el,i)=>{
        el.setAttribute("aria-pressed",String(i===part));
        prose[i].setAttribute("aria-hidden",String(i!==part));labels[i].hidden=i!==part;
      });
    }
    const time=tc(n);
    counter.textContent=time;
    range.value=String(Math.round(p*4000));
    range.setAttribute("aria-valuetext",beats[part].textContent+" · "+time);
    bar.style.setProperty("--pos",p*100+"%");
    const show=near&&draw(n);
    canvas.hidden=!show;fallback.hidden=show;
  }
  function syncPosition(f:number){
    if(!near)return;
    engaged=true;
    if(!pinned)return;
    const pos=scrollY+root.getBoundingClientRect().top-top+travel*clock(f);
    previousY=anchorY=Math.round(pos);
    window.scrollTo({top:pos,behavior:"instant"});
  }
  function pause(sync=false){
    if(!playing)return;
    playing=false;cancelAnimationFrame(tick);
    play.setAttribute("aria-pressed","false");
    paused=frame>=197?0:frame;
    if(sync)syncPosition(Math.min(frame,197));
    render(Math.min(frame,197),true);
  }
  function run(now:number){
    if(!playing)return;
    const f=Math.max(paused,Math.floor((now-started)*24/1000));
    if(f>207){pause(true);plate.setAttribute("data-ended","");return}
    render(f);tick=requestAnimationFrame(run);
  }
  function toggle(){
    if(playing){pause(true);return}
    if(!motion())return;
    load();
    if(pinned && Math.abs(pin.getBoundingClientRect().top-top)>2)syncPosition(frame);
    playing=true;play.setAttribute("aria-pressed","true");anchorY=scrollY;
    started=performance.now()-paused*1000/24;
    render(paused,true);tick=requestAnimationFrame(run);
  }
  function seek(f:number){
    pause();paused=0;
    load();syncPosition(f);render(f,true);
  }
  function read(){
    request=0;
    if(!near||realign||playing)return;
    if(!pinned){
      const rect=pin.getBoundingClientRect();
      engaged=rect.top<innerHeight*.45 && rect.bottom>innerHeight*.5;
      return;
    }
    // Compute the origin from the live document. The four shots above
    // expand independently on rotation, font changes and history restores.
    const origin=scrollY+root.getBoundingClientRect().top-top;
    engaged=scrollY>=origin-2 && scrollY<=origin+travel+2;
    const progress=cap((scrollY-origin)/travel);
    const f=at(progress);
    if(f!==frame)paused=0;
    render(f);
  }
  function onScroll(){
    if(!near || realign || Math.abs(scrollY-previousY)<.7)return;
    previousY=scrollY;
    if(playing && Math.abs(scrollY-anchorY)>3)pause(Math.abs(scrollY-anchorY)<innerHeight*.5);
    if(!playing && !request)request=requestAnimationFrame(read);
  }
  function measure(){
    resize=0;
    const h=pin.offsetHeight,flag=header.offsetHeight;
    pinned=!reduce.matches && CSS.supports("position","sticky") && innerHeight>=flag+h+8;
    top=flag+Math.max(4,Math.round((innerHeight-h-flag)/2));
    travel=cap(innerHeight*2.8,1250,3040);
    root.style.setProperty("--pin-top",top+"px");
    // Land on the fully resolved credit from the chapter link. A normal
    // scroll or a manual seek can still reach every preceding frame.
    root.style.setProperty("--entry-top",(top-travel*clock(stills[0]))+"px");
    root.style.setProperty("--section-gap",(top-flag+24)+"px");
    root.style.setProperty("--pin-height",h+"px");
    root.style.setProperty("--run",travel+"px");
    root.toggleAttribute("data-pinned",pinned);
    play.hidden=reduce.matches;
    if(near){size();read();render(frame,true)}
  }
  function refresh(){if(!resize)resize=requestAnimationFrame(measure)}
  // The reel above recalculates four independent scroll lengths on rAF.
  // Keep the selected timecode across that layout pass, but only if the
  // reader was actually looking at this section before the resize.
  function reflow(){
    refresh();
    if(!engaged||realign)return;
    realign=requestAnimationFrame(()=>{
      realign=requestAnimationFrame(()=>{
        realign=0;
        if(pinned)syncPosition(frame);
        else root.scrollIntoView({block:"start",behavior:"instant"});
        previousY=anchorY=scrollY;
      });
    });
  }
  function approach(visible:boolean){
    if(realign)return;
    near=visible;
    if(near){previousY=scrollY;load();measure()}
    else{engaged=false;pause();canvas.width=canvas.height=1;canvas.hidden=true;fallback.hidden=false}
  }
  bar.hidden=false;measure();
  if("IntersectionObserver" in window){
    new IntersectionObserver(entries=>approach(entries[entries.length-1].isIntersecting),
      {rootMargin:"700px 0px"}).observe(root);
  }else approach(true);
  play.addEventListener("click",toggle);
  beats.forEach((button,i)=>button.addEventListener("click",()=>seek(stills[i])));
  range.addEventListener("input",()=>seek(at(+range.value/4000)));
  range.addEventListener("keydown",e=>{
    const delta={ArrowRight:1,ArrowUp:1,ArrowLeft:-1,ArrowDown:-1,PageUp:24,PageDown:-24};
    const target=e.key==="Home"?0:e.key==="End"?197:frame+delta[e.key as keyof typeof delta];
    if(!Number.isFinite(target))return;
    e.preventDefault();seek(cap(target,0,197));
  });
  window.addEventListener("scroll",onScroll,{passive:true});
  window.addEventListener("resize",reflow);
  window.addEventListener("pageshow",refresh);
  window.addEventListener("zq-language-change",reflow);
  window.addEventListener("keydown",e=>{if(e.key==="Escape")pause(true)});
  document.addEventListener("visibilitychange",()=>{if(document.hidden)pause()});
  reduce.addEventListener("change",()=>{pause();reflow()});
  if("ResizeObserver" in window)new ResizeObserver(refresh).observe(pin);
}
export {};
