import {cap,ease,FilmPool,write} from "./bladeMedia";
import {createViewer,motionIndex,motionPart,planFilm,runTicks} from "./bladeViewer";

const reel=document.querySelector<HTMLElement>(".br-reel");
if(reel)mount(reel);

function mount(root:HTMLElement){
  const $=<T extends HTMLElement=HTMLElement>(q:string,el:ParentNode=root)=>el.querySelector<T>(q)!;
  const all=<T extends HTMLElement=HTMLElement>(q:string,el:ParentNode=root)=>Array.from(el.querySelectorAll<T>(q));
  const header=document.querySelector<HTMLElement>("[data-site-header]"),index=$(".br-index");
  const reduce=matchMedia("(prefers-reduced-motion:reduce)");
  const en=()=>document.documentElement.lang==="en";
  const tabs=all<HTMLAnchorElement>(".br-cuts a");
  const pool=new FilmPool(refresh);
  // Independent pinned stages retain their end frames during the hand-off.
  // Only the stage closest to the reading position controls the shared cache.
  const shots=all(".br-shot").map((el,i)=>({
    el,n:i+1,id:el.dataset.shot!,start:Number(el.dataset.start),frames:pool.data.motions[i+1].frames,
    x:Number(el.dataset.x),y:Number(el.dataset.y),viewer:createViewer(el,pool,refresh),
    pin:$(".br-pin",el),screen:$(".br-screen",el),title:$("[data-heading]",el),copy:$("[data-copy]",el),
    rack:$(".br-rack",el),nodes:all<HTMLButtonElement>("[data-node]",el),jog:$<HTMLInputElement>("[data-jog]",el),
    play:$<HTMLButtonElement>("[data-play]",el),prev:$<HTMLButtonElement>('[data-skip="-1"]',el),next:$<HTMLButtonElement>('[data-skip="1"]',el),
    first:0,end:0,current:-1,part:0,travel:0,origin:0,position:0,onstage:false,
    paused:-1,pauseAt:0,entered:-1,caption:$(".br-copy",el),rows:1,spacing:0,nodeWidth:0,rackWidth:0
  }));
  const cues=shots.flatMap(shot=>shot.nodes.map((node,local)=>{
    const key=node.dataset.node!;
    const anchor=local===0?shot.id:key==="run"?shot.id+"-motion":node.dataset.anchor;
    return {shot,node,local,key,anchor,weight:Number(node.dataset.hold),from:0,to:0};
  }));
  type Shot=typeof shots[number];
  const anchors=new Map<string,number>();
  cues.forEach((c,i)=>{
    if(c.anchor)anchors.set("#"+c.anchor,i);
    if(!c.local)c.shot.first=i;
    c.shot.end=i;
  });
  const lengths:Record<string,number>={b:810,key:810,stack:890,move:1400,rig:790,warp:1350,align:1760,fade:1250};
  const still=(i:number)=>cues[i].key==="align"?.5:.965;
  const rest=(i:number)=>cues[i].key==="run"?motionPart(0,cues[i].shot.frames):cues[i].local===0?.08:still(i);
  const coord=(i:number,p:number)=>cues[i].from+(cues[i].to-cues[i].from)*p;
  const safe=(i:number,p:number)=>cap(coord(i,p),cues[i].from+.7,cues[i].to-.7);
  function locate(s:Shot,x:number){
    let i=s.first;
    while(i<s.end&&cues[i].to<=x)i++;
    const c=cues[i];
    return {i,p:cap((x-c.from)/(c.to-c.from))};
  }
  let current:Shot=shots[0],sticky=false,near=false,unit=0,bar=0;
  let redraw=0,resizing=0,scrolling=0,lastTick=0,lastChange=-Infinity;
  let playing=0,playOrigin=0,sequence=false,direction=1,planKey="";
  let veil:HTMLCanvasElement|undefined,opening:Animation|undefined;
  function openFrame(s:Shot){
    if(reduce.matches)return;
    opening?.cancel();
    opening=s.screen.animate([
      {opacity:.42,transform:"translateY(10px) scale(.98)",clipPath:"inset(9% 0)"},
      {opacity:1,transform:"none",clipPath:"inset(0)"}
    ],{duration:620,easing:"cubic-bezier(.22,.76,.2,1)"});
  }
  function namePlay(s:Shot,active:boolean){
    const name=active?(en()?"Pause":"暂停"):(en()?"Play shot":"连播本镜");
    write($("span",s.play),name);
    s.play.setAttribute("aria-label",name);s.play.setAttribute("aria-pressed",String(active));
  }
  function select(s:Shot){
    if(current===s)return;
    tabs[current.n-1].removeAttribute("aria-current");
    current=s;tabs[s.n-1].setAttribute("aria-current","step");
    $(".br-cuts").style.setProperty("--slot",String(s.n-1));
  }
  function caption(s:Shot){
    const c=cues[s.current],data=c.node.dataset;
    write(s.title,(en()?data.en:data.label)!);write(s.copy,(en()?data.english:data.line)!);
    const alt=(en()?"Shot ":"镜头 ")+s.n+" · "+s.title.textContent;
    s.viewer.canvas.setAttribute("aria-label",alt);
    s.jog.setAttribute("aria-valuetext",alt);
  }
  function refresh(){
    if(redraw||document.hidden)return;
    redraw=requestAnimationFrame(()=>{
      redraw=0;
      for(const s of shots)if(s.current>=0&&s.onstage)s.viewer.view(cues[s.current],s.part,reduce.matches,true);
    });
  }
  function prioritize(s:Shot,force=false){
    if(s!==current||!near||document.hidden||s.current<0)return;
    const i=s.current,c=cues[i],roll=pool.data.motions[s.n];
    const bin=c.key==="run"?Math.floor(motionIndex(s.part,s.frames)/roll.per):0;
    const id=i+"-"+bin+"-"+direction;
    if(!force&&planKey===id)return;
    planKey=id;
    const order=(offsets:number[])=>offsets.map(k=>cues[i+k*direction]).filter(Boolean);
    const now=performance.now(),fast=now-lastChange<320;
    planFilm(pool,c,s.part,order(fast?[1,2,-1,3,4]:[1,2,-1]),fast?order([5,6,7]):[],direction);
    lastChange=now;
  }
  function reveal(s:Shot,animate:boolean){
    const x=s.rows>1?Math.floor(cues[s.current].local/s.rows)*s.spacing:6+
      cues[s.current].local*s.spacing+(s.nodeWidth-s.rackWidth)/2;
    s.rack.scrollTo({left:Math.max(0,x),behavior:animate&&!reduce.matches?"smooth":"instant"});
  }
  function display(s:Shot,i:number,p:number,force=false){
    const c=cues[i],changed=s.current!==i,was=s.current;
    if(!changed&&s.part===p&&!force){prioritize(s);return}
    if(changed){
      if(was>=0)cues[was].node.setAttribute("aria-pressed","false");
      else s.nodes[0].setAttribute("aria-pressed","false");
      c.node.setAttribute("aria-pressed","true");
      s.current=i;s.pin.dataset.cue=c.key;
      s.prev.disabled=i===s.first;s.next.disabled=i===s.end;
      caption(s);
      const adjacent=Math.abs(was-i)===1&&was>=0&&s===current;
      reveal(s,adjacent);
      if(adjacent&&!reduce.matches){
        s.caption.getAnimations().forEach(a=>a.cancel());
        s.caption.animate([{opacity:.55,transform:"translateY(4px)"},{opacity:1,transform:"none"}],{duration:210,easing:"ease-out"});
      }
    }
    s.position=coord(i,p);s.part=p;
    const f=cap(s.position/s.travel);
    const value=f<.001?0:f>.999?10000:Math.round(f*10000);
    if(s.jog.valueAsNumber!==value)s.jog.valueAsNumber=value;
    s.jog.style.setProperty("--played",value/100+"%");
    prioritize(s);
    if(s.onstage)s.viewer.view(c,p,reduce.matches,force);
  }
  function stop(sync=false){
    if(playing){
      cancelAnimationFrame(playing);playing=0;
      if(sync&&sticky)window.scrollTo({top:current.origin+safe(current.current,current.part),behavior:"instant"});
    }
    if(sequence){sequence=false;namePlay(current,false)}
  }
  // Small wheel notches have a short, reversible ease. Sections themselves
  // follow native scrolling, so a quick jump never animates through other shots.
  function sample(now:number,force=false){
    scrolling=0;
    if(playing||!unit)return;
    const y=scrollY,dt=lastTick?cap(now-lastTick,4,32):16;
    lastTick=now;
    const end=shots[shots.length-1];
    const close=y>=shots[0].origin-innerHeight-240&&y<=end.origin+end.travel+innerHeight+240;
    if(!close&&near){pool.release();planKey=""}
    near=close;
    const active=shots.reduce((winner,s,i)=>{
      if(!i)return s;
      const prev=shots[i-1];
      return y>=(prev.origin+(sticky?prev.travel:0)+s.origin)/2?s:winner;
    });
    const switched=active!==current;
    if(switched){direction=active.n<current.n?-1:1;select(active)}
    for(const s of shots){
      const offset=y-s.origin,travel=sticky?s.travel:0;
      const visible=offset>=-innerHeight-140&&offset<=travel+innerHeight+140;
      const entered=!s.onstage&&visible;
      s.onstage=visible;
      if(!visible&&!force)continue;
      const open=!sticky?1:ease(-innerHeight*.65,-innerHeight*.04,offset);
      const step=Math.round(300*open);
      if(s.entered!==step){
        s.entered=step;
        s.screen.style.opacity=step===300?"":String(.5+.5*open);
        s.screen.style.transform=step===300?"":"translateY("+((1-open)*16)+"px) scale("+(.965+open*.035)+")";
      }
      if(!sticky){
        display(s,s.current<0?s.first:s.current,s.part,force||entered||switched);
        continue;
      }
      const target=cap(offset,0,travel),gap=target-s.position;
      const follow=!force&&!entered&&!switched&&s===current&&s.current>=0&&
        Math.abs(gap)<unit*3.4&&Math.abs(gap)>.8&&offset>-60&&offset<travel+60;
      const pos=follow?target-gap*Math.exp(-dt/57):target;
      if(s===current&&Math.abs(gap)>1)direction=gap>0?1:-1;
      const loc=locate(s,pos);
      display(s,loc.i,loc.p,force||entered||switched);
      if(follow)scrolling=requestAnimationFrame(t=>sample(t));
    }
  }
  function onScroll(){
    if(playing){
      if(Math.abs(scrollY-playOrigin)<3)return;
      stop();
    }
    if(!scrolling)scrolling=requestAnimationFrame(t=>sample(t));
  }
  // Retain a single outgoing frame only for a deliberate, discontinuous seek.
  // Normal scrolling and every shot's tail are rendered directly from the plates.
  function capture(){
    if(reduce.matches||!current.onstage||current.viewer.canvas.hidden)return;
    const rect=current.screen.getBoundingClientRect();
    if(rect.top>innerHeight*.42||rect.bottom<bar+50)return;
    const src=current.viewer.canvas,ghost=document.createElement("canvas");
    ghost.width=src.width;ghost.height=src.height;
    ghost.getContext("2d",{alpha:false})?.drawImage(src,0,0);
    ghost.className="br-outgoing";ghost.setAttribute("aria-hidden","true");
    return ghost;
  }
  function transition(s:Shot,ghost?:HTMLCanvasElement){
    veil?.remove();veil=ghost;
    if(!ghost)return;
    $(".br-negative",s.el).append(ghost);
    const a=ghost.animate([{opacity:1},{opacity:0}],{duration:330,easing:"cubic-bezier(.34,0,.24,1)"});
    a.onfinish=a.oncancel=()=>{ghost.remove();if(veil===ghost)veil=undefined};
  }
  function seek(i:number,p=rest(i),soft=false){
    const s=cues[i].shot;
    opening?.cancel();
    const ghost=soft?capture():undefined;
    stop();lastTick=0;
    if(scrolling){cancelAnimationFrame(scrolling);scrolling=0}
    direction=current.n>s.n||current===s&&s.current>i?-1:1;
    select(s);
    const top=s.origin+(sticky?safe(i,p):0);
    if(sticky||Math.abs(scrollY-top)>24)window.scrollTo({top,behavior:"instant"});
    near=s.onstage=true;
    if(s.entered!==300){s.entered=300;s.screen.style.opacity="";s.screen.style.transform=""}
    display(s,i,p,true);transition(s,ghost);
    if(soft&&!ghost&&i===s.first)openFrame(s);
  }
  function duration(i:number,whole:boolean){
    const c=cues[i],k=c.key;
    if(k==="run")return runTicks(c.shot.frames)*1000/24;
    if(lengths[k])return lengths[k]+(whole?550:0);
    if(!whole)return /^g[2-5]$|^final$/.test(k)?610:0;
    if(k==="final"||k==="g1"||k==="a")return c.shot.n<3?980:1350;
    return c.shot.n<3?640:750;
  }
  function playCue(first:number,whole=false,resume=false,lead=0){
    const shot=cues[first].shot,end=whole?shot.end:first;
    let i=first,ms=duration(i,whole);
    const initial=resume?shot.part:0;
    const from=shot.current;
    // Start an adjacent cue exactly on the outgoing last frame. Cut across
    // non-adjacent selections using a short dissolve instead of a flash.
    const sameOpening=from===shot.first&&first===from&&current===shot;
    seek(i,initial,!resume&&!sameOpening&&(current!==shot||from+1!==first||shot.part<.7));
    direction=1;
    sequence=whole;namePlay(shot,whole);playOrigin=scrollY;
    let last=performance.now(),since=last-ms*initial+lead;
    const animate=(now:number)=>{
      // Give the first deep-linked frame a moment to settle. If the browser
      // misses a refresh while decoding, never skip a photographed frame.
      if(!pool.ready.preview||cues[i].key==="run"&&!pool.ready.rolls)since=now+lead;
      else if(cues[i].key==="run"&&now-last>1000/24)since+=now-last-1000/24;
      last=now;
      if(now-since>=ms){
        if(i===end){display(shot,i,1);stop(true);return}
        i++;since=now;ms=duration(i,whole);
      }
      display(shot,i,cap((now-since)/ms));
      playing=requestAnimationFrame(animate);
    };
    playing=requestAnimationFrame(animate);
  }
  function activate(i:number,animate=true){
    if(!cues[i])return;
    if(animate&&duration(i,false)>0&&!reduce.matches)playCue(i);
    else seek(i,reduce.matches?still(i):rest(i),true);
  }
  function skip(s:Shot,by:number){
    const i=s.current+by;
    if(i<s.first||i>s.end)return;
    activate(i,by>0);
  }
  function measure(preserve=false){
    const before=current,idx=before.current,fraction=before.part;
    const pinned=sticky&&scrollY>=before.origin-2&&scrollY<=before.origin+before.travel+2;
    const h=Math.ceil(header?.getBoundingClientRect().height||72);
    root.style.setProperty("--flag",h+"px");
    bar=h+index.offsetHeight;
    const room=innerHeight-bar;
    const height=Math.max(...shots.map(s=>s.pin.offsetHeight));
    sticky=!reduce.matches&&CSS.supports("position","sticky")&&room>=height-1;
    unit=cap(innerHeight*.173,106,192);
    const pinTop=bar+Math.max(0,Math.round((room-height)/2));
    root.toggleAttribute("data-stick",sticky);
    root.style.setProperty("--pin",pinTop+"px");
    for(const s of shots){
      let travel=0;
      for(let i=s.first;i<=s.end;i++){
        const c=cues[i];
        c.from=travel;
        const factor=c.key==="run"?(s.frames>36?1.32:1):s.n<3?1.04:.9;
        travel+=Math.round(unit*c.weight*factor);
        c.to=travel;
        if(c.anchor){
          const a=document.getElementById(c.anchor);
          // The browser can align a fragment again after the module starts.
          // A motion link must land on the exact start of playback, not the
          // manual jog position after the dissolve.
          if(a)a.style.top=(sticky?safe(i,c.key==="run"?0:rest(i)):0)+"px";
        }
      }
      s.travel=travel;
      s.el.style.setProperty("--travel",(sticky?travel:0)+"px");
    }
    for(const s of shots){
      s.origin=scrollY+s.el.getBoundingClientRect().top-pinTop;
      s.viewer.size();
      const a=s.nodes[0].getBoundingClientRect(),b=s.nodes[1].getBoundingClientRect();
      s.rows=Math.abs(b.left-a.left)<1?3:1;
      s.spacing=s.nodes[s.rows].getBoundingClientRect().left-a.left;
      s.nodeWidth=a.width;s.rackWidth=s.rack.clientWidth;
      if(s.current>=0)reveal(s,false);
    }
    if(playing){display(before,idx,fraction,true);return}
    if(preserve&&pinned&&idx>=0){
      window.scrollTo({top:before.origin+(sticky?safe(idx,fraction):0),behavior:"instant"});
    }
    if(scrolling)cancelAnimationFrame(scrolling);
    sample(performance.now(),true);
  }
  function resize(){
    if(!resizing)resizing=requestAnimationFrame(()=>{resizing=0;measure(true)});
  }
  function fromHash(){
    const i=anchors.get(location.hash);
    if(i!==undefined){
      if(cues[i].key==="run"&&!reduce.matches)playCue(i,false,false,360);
      else{
        seek(i,reduce.matches?still(i):rest(i));
        if(!cues[i].local)openFrame(cues[i].shot);
      }
    }
  }
  for(const s of shots){
    namePlay(s,false);
    s.play.addEventListener("click",()=>{
      if(current===s&&sequence){
        s.paused=s.current;s.pauseAt=s.part;stop(true);return;
      }
      const resume=s.current===s.paused&&Math.abs(s.pauseAt-s.part)<.015;
      s.paused=-1;
      if(!reduce.matches)playCue(resume?s.current:s.first,true,resume);
    });
    s.prev.addEventListener("click",()=>skip(s,-1));
    s.next.addEventListener("click",()=>skip(s,1));
    s.jog.addEventListener("input",()=>{
      const step=locate(s,s.travel*cap(s.jog.valueAsNumber/10000));
      seek(step.i,step.p);
    });
    s.jog.addEventListener("keydown",ev=>{
      if(!["ArrowLeft","ArrowRight","ArrowUp","ArrowDown","Home","End"].includes(ev.key))return;
      ev.preventDefault();
      if(ev.key==="Home"){seek(s.first,0);return}
      if(ev.key==="End"){seek(s.end,1);return}
      const dir=ev.key==="ArrowRight"||ev.key==="ArrowUp"?1:-1;
      if(s.current!==s.end){seek(cap(s.current+dir,s.first,s.end));return}
      const x=motionIndex(s.part,s.frames)+dir;
      if(x<0)seek(s.end-1);
      else seek(s.end,x>=s.frames?1:motionPart(x,s.frames));
    });
    s.pin.addEventListener("keydown",ev=>{
      if(ev.target===s.jog||ev.metaKey||ev.altKey||ev.ctrlKey)return;
      if(ev.key==="ArrowLeft"||ev.key==="ArrowRight"){ev.preventDefault();skip(s,ev.key==="ArrowLeft"?-1:1)}
      if(ev.key==="Home"||ev.key==="End"){ev.preventDefault();seek(ev.key==="Home"?s.first:s.end,ev.key==="End"?1:0)}
    });
  }
  for(const [i,c]of cues.entries())c.node.addEventListener("click",()=>activate(i));
  all<HTMLAnchorElement>('a[href^="#"]',root.closest("main")!).forEach(a=>{
    const i=anchors.get(a.hash);
    if(i===undefined)return;
    a.addEventListener("click",ev=>{
      if(ev.ctrlKey||ev.metaKey||ev.shiftKey||ev.altKey||ev.button!==0)return;
      ev.preventDefault();
      if(location.hash!==a.hash)history.pushState(null,"",a.hash);
      activate(i);
    });
  });
  window.addEventListener("keydown",ev=>{if(ev.key==="Escape")stop(true)});
  window.addEventListener("wheel",()=>{
    if(!playing)return;
    const moved=scrollY-playOrigin;
    stop();
    if(sticky)window.scrollTo({top:current.origin+safe(current.current,current.part)+moved,behavior:"instant"});
  },{passive:true});
  window.addEventListener("touchstart",ev=>{
    if(playing&&!(ev.target instanceof Element&&ev.target.closest("[data-play]")))stop(true);
  },{passive:true});
  window.addEventListener("scroll",onScroll,{passive:true});
  window.addEventListener("resize",resize);
  window.addEventListener("hashchange",fromHash);
  window.addEventListener("zq-language-change",()=>requestAnimationFrame(()=>{
    for(const s of shots){caption(s);namePlay(s,sequence&&s===current)}
    resize();
  }));
  document.addEventListener("visibilitychange",()=>{
    if(document.hidden){stop(true);pool.release();planKey=""}
    else if(near){prioritize(current,true);refresh()}
  });
  reduce.addEventListener("change",()=>{stop();measure(true)});
  if(header)new ResizeObserver(resize).observe(header);
  measure();fromHash();
  document.fonts.ready.then(()=>measure(true));
  window.addEventListener("pageshow",event=>{if(event.persisted){measure();prioritize(current,true)}});
}

function wireDiagrams(scope:HTMLDetailsElement) {
  const choices=Array.from(scope.querySelectorAll<HTMLButtonElement>("[data-board]"));
  const boards=Array.from(scope.querySelectorAll<HTMLElement>("[data-diagram]"));
  function focusCell(board:HTMLElement,key:string,center=false) {
    const selected=board.querySelector<HTMLButtonElement>('[data-cell="'+key+'"]')!;
    board.querySelectorAll<HTMLElement>("[data-cell]").forEach(n=>n.setAttribute("aria-pressed",String(n===selected)));
    board.querySelectorAll<HTMLElement>("[data-hint]").forEach(n=>n.hidden=n.dataset.hint!==key);
    board.querySelectorAll<SVGGElement>("[data-line-from]").forEach(n=>{
      n.classList.toggle("is-linked",n.dataset.lineFrom===key||n.dataset.lineTo===key);
    });
    const port=board.querySelector<HTMLElement>(".br-map-port")!;
    if(center&&port.scrollWidth>port.clientWidth){
      const a=selected.getBoundingClientRect(),b=port.getBoundingClientRect();
      port.scrollLeft+=a.left-b.left+(a.width-b.width)/2;
    }
  }
  function orient(){
    const board=boards.find(b=>!b.hidden)!;
    const cell=board.querySelector<HTMLElement>('[data-cell][aria-pressed="true"]')!;
    focusCell(board,cell.dataset.cell!,true);
  }
  choices.forEach(control=>control.addEventListener("click",()=>{
    choices.forEach(n=>n.setAttribute("aria-pressed",String(n===control)));
    boards.forEach(b=>b.hidden=b.dataset.diagram!==control.dataset.board);
    orient();
  }));
  for(const board of boards){
    const cells=Array.from(board.querySelectorAll<HTMLButtonElement>("[data-cell]"));
    cells.forEach(el=>el.addEventListener("click",()=>focusCell(board,el.dataset.cell!,true)));
  }
  scope.addEventListener("toggle",()=>{if(scope.open)orient();});
  function visit(){
    if(location.hash!=="#nodes")return;
    scope.open=true;
    requestAnimationFrame(()=>scope.scrollIntoView({block:"start",behavior:"instant"}));
  }
  visit();
  window.addEventListener("hashchange",visit);
}
document.querySelectorAll<HTMLDetailsElement>(".br-graphs").forEach(wireDiagrams);
