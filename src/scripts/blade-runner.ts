// Only archived plates are loaded. Alignment is a two-point illustration,
// not an export of Resolve's keyframes. Coordinates refer to 4096 × 1716.
const root = document.querySelector<HTMLElement>(".br-study");
if (root) {
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const head = document.querySelector<HTMLElement>("[data-site-header]");
  const clamp = (v:number) => Math.min(1,Math.max(0,v));
  const ease = (v:number) => {const t=clamp(v);return t*t*(3-2*t)};
  const scenes=Array.from(root.querySelectorAll<HTMLElement>(".br-sequence"),sequence=>{
    const stack=sequence.querySelector<HTMLElement>(".br-stack")!;
    const sections=Array.from(stack.querySelectorAll<HTMLElement>("[data-shot]"));
    let travel=0,top=0,total=0,unit=1;
    const chapters=sections.map(section=>{
      const pin = section.querySelector<HTMLElement>(".br-pin")!;
      const screen = section.querySelector<HTMLElement>(".br-window")!;
      const layers = Array.from(section.querySelectorAll<HTMLElement>(".br-layer"));
      const buttons = Array.from(section.querySelectorAll<HTMLButtonElement>("[data-step]"));
      const notes = section.querySelectorAll<HTMLElement>(".br-copy p[aria-hidden]");
      const shot=section.dataset.shot;
      const split = section.querySelector<HTMLElement>(".br-divider");
      const last = buttons.length-1;
      let active=-1,ratio=1,value=-1;
      const anchor=document.createElement("span");
      anchor.className="br-anchor";
      const offset=total;
      total+=last+1;
      function paint(pos:number) {
        if (Math.abs(pos-value)<.0001) return;
        value=pos;
        const index=Math.round(pos);
        if (index!==active) {
          active=index;
          for (const [i,button] of buttons.entries()) {
            button.setAttribute("aria-pressed",String(index===i));
            notes[i]?.setAttribute("aria-hidden",String(index!==i));
          }
          if(shot==="align") section.setAttribute("data-demo","");
        }
        buttons.forEach((b,i)=>{
          const end = i===last ? .5*ease(pos-last+1) : 0;
          b.style.setProperty("--fill",String(clamp(pos-i+.5+end)));
        });
        const step=(n:number)=>ease((pos-n-.15)/.7);
        const opacity=(n:number,a:number)=>layers[n].style.opacity=String(a);
        if (section.dataset.shot==="warp") {
          const expand=ease(pos/.34);
          screen.style.setProperty("--zoom",String(1.12+.38*expand));
          opacity(1,step(0));
          opacity(2,step(1));
        } else if (shot==="align" || shot==="blend") {
          const overlay=shot==="align"?step(0):1, match=shot==="align"?step(1):1;
          const blend=shot==="blend"?ease(pos):0, finish=shot==="blend"?step(1):0;
          if (shot==="blend") section.toggleAttribute("data-demo",finish<1);
          // Base eye centres (1836,569), (2130,557). Moving pair
          // (1842,674), (2211,659). Shift both to the final plate together.
          const scale=1+(294/369-1)*match;
          const dx=73*finish, dy=13*finish;
          const move=(x:number,y:number)=>'translate('+(100*x/4096)+'%,'+(100*y/1716)+'%)';
          screen.style.setProperty("--zoom",String(shot==="blend"?1.53-.49*finish:1.10+.19*match));
          layers[0].style.transform=move(dx,dy);
          layers[1].style.transform=move(1842*(1-scale)-6*match+dx,674*(1-scale)-105*match+dy)+' scale('+scale+')';
          // Illustrative feathered blend, not recovered project settings.
          layers[1].style.setProperty("--face-alpha",String(1-.92*blend));
          opacity(1,(.53+.16*blend)*overlay);
          if (shot==="blend") opacity(2,finish);
        } else if (split) {
          let edge=0;
          for(let i=1;i<layers.length;i++) {
            const t=step(i-1);
            opacity(i,t===0?0:1);
            // Keep the sweep in viewport space even inside a portrait crop.
            const cut=.5+(t-.5)*ratio;
            layers[i].style.clipPath=t===1?'none':'inset(0 '+((1-cut)*100)+'% 0 0)';
            if(t>0 && t<1)edge=t;
          }
          split.style.left=(edge*100)+'%';
          split.style.opacity=String(Math.min(1,edge*14,(1-edge)*14));
        }
      }
      function select(i:number){
        if(travel){
          const y=scrollY+sequence.getBoundingClientRect().top-top+(offset+i+.5)*unit;
          window.scrollTo({top:y,behavior:"instant"});
        }
        paint(i);
      }
      buttons.forEach((button,i)=>{
        button.addEventListener("click",()=>select(i));
        button.addEventListener("keydown",e=>{
          const next=({ArrowLeft:Math.max(0,i-1),ArrowRight:Math.min(last,i+1),Home:0,End:last} as Record<string,number>)[e.key];
          if(next===undefined)return;
          e.preventDefault();
          buttons[next].focus({preventScroll:true});
          select(next);
        });
      });
      return {pin,section,offset,last,anchor,paint,resize(){
        ratio=screen.clientWidth/layers[0].offsetWidth;
        const prev=value;
        value=-1;
        paint(Math.max(0,prev));
      }};
    });
    function tick(){
      if(!travel)return;
      const t=clamp((top-sequence.getBoundingClientRect().top)/travel)*(total-.00001);
      for(const c of chapters){
        const hide=t<c.offset || t>=c.offset+c.last+1;
        if(c.section.inert!==hide)c.section.inert=hide;
        c.paint(Math.min(c.last,Math.max(0,t-c.offset-.5)));
      }
    }
    function measure(){
      const bar=head?.offsetHeight||72;
      const room=innerHeight-bar-Math.max(...chapters.map(c=>c.pin.offsetHeight));
      top=Math.round(bar+Math.max(10,room/2));
      unit=Math.round(Math.max(165,Math.min(390,innerHeight*.39)));
      travel=!reduced.matches && room>=12 && CSS.supports("position","sticky")?total*unit:0;
      sequence.toggleAttribute("data-hold",!!travel);
      sequence.style.setProperty("--pin",top+"px");
      sequence.style.setProperty("--travel",travel+"px");
      for(const c of chapters){
        if(travel){
          if(!c.anchor.isConnected){
            c.anchor.id=c.section.id;
            c.section.removeAttribute("id");
            sequence.prepend(c.anchor);
          }
          c.anchor.style.top=((c.offset+.2)*unit)+"px";
        }else{
          c.section.inert=false;
          if(c.anchor.isConnected){c.anchor.remove();c.section.id=c.anchor.id;}
        }
        c.resize();
      }
      tick();
    }
    return {chapters,tick,measure};
  });
  let pending=false;
  function update(){
    if(pending)return;
    pending=true;
    requestAnimationFrame(()=>{pending=false;scenes.forEach(s=>s.tick())});
  }
  function measure(){scenes.forEach(s=>s.measure());update()}
  const observer=new ResizeObserver(measure);
  scenes.forEach(s=>s.chapters.forEach(c=>observer.observe(c.pin)));
  if(head)observer.observe(head);
  window.addEventListener('scroll',update,{passive:true});
  window.addEventListener('resize',measure);
  window.addEventListener('pageshow',measure);
  window.addEventListener('zq-language-change',measure);
  reduced.addEventListener('change',measure);
  measure();
  document.fonts.ready.then(measure);
}
