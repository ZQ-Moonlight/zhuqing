import track from "../data/visage-phone-track.json";

const clamp = (n: number) => Math.max(0, Math.min(n, 1));
function ease(value: number, start: number, end: number) {
    const t = clamp((value - start) / (end - start));
    return t*t*(3-2*t);
}

// Homography from the element's box to the four recorded Fusion corners.
// Its only animated use is showing how Corner Pin seats the original 16:9 clip.
function project(quad: number[][], width: number, height: number, progress: number) {
    const rectangle = [[96,166.5],[1104,166.5],[1104,733.5],[96,733.5]];
    const [[x0,y0],[x1,y1],[x2,y2],[x3,y3]] = quad.map((p,i) =>
        p.map((u,j) => (rectangle[i][j]*(1-progress)+u*progress)*(j ? height/900 : width/1200)));
    const a=x1-x2, b=x3-x2, c=x0-x1+x2-x3;
    const d=y1-y2, e=y3-y2, f=y0-y1+y2-y3;
    const g=(c*e-b*f)/(a*e-b*d), h=(a*f-c*d)/(a*e-b*d);
    return "matrix3d("+[
        (x1-x0+g*x1)/width, (y1-y0+g*y1)/width, 0, g/width,
        (x3-x0+h*x3)/height, (y3-y0+h*y3)/height, 0, h/height,
        0,0,1,0, x0,y0,0,1
    ].join(",")+")";
}

function setupPhone(story: HTMLElement) {
    const header=document.querySelector<HTMLElement>("[data-site-header]");
    const reduced=matchMedia("(prefers-reduced-motion: reduce)");
    const pin=story.querySelector<HTMLElement>(".phone-pin")!;
    const screen=story.querySelector<HTMLElement>(".phone-frame")!;
    const camera=story.querySelector<HTMLElement>(".phone-camera")!;
    const edge=story.querySelector<HTMLElement>(".phone-edge")!;
    const solve=story.querySelector<SVGSVGElement>(".phone-solve")!;
    const outline=solve.querySelector("polygon")!;
    const handles=solve.querySelectorAll("rect");
    const crosses=solve.querySelectorAll("g");
    const text=Array.from(story.querySelectorAll<HTMLElement>("[data-beat]"));
    const buttons=Array.from(story.querySelectorAll<HTMLButtonElement>("[data-phase]"));
    const back=story.querySelector<HTMLButtonElement>("[data-back]")!;
    const next=story.querySelector<HTMLButtonElement>("[data-next]")!;
    const layers: Record<string,HTMLElement>={};
    for(const el of story.querySelectorAll<HTMLElement>("[data-layer]")) layers[el.dataset.layer!]=el;
    // Slightly longer holds for the macro and the moving shot.
    const lengths=[1.22,1.12,1,1.15,1,1.25,1.42,1.56,1.28,1.65];
    const offsets=[0];
    lengths.forEach(n=>offsets.push(offsets[offsets.length-1]+n));
    const last=buttons.length-1;
    const landings=[.52,.86,.8,.84,.8,.86,.92,.51,.78,.92];
    const anchors=buttons.map(button=>{
        const marker=document.createElement("span");
        marker.id="phone-"+button.dataset.phase;
        marker.setAttribute("aria-hidden","true");
        marker.className="phone-landmark";
        story.prepend(marker);
        return marker;
    });
    let top=0,unit=0,width=1,height=1,frame=-1,selected=-1,lastPos=-1;
    let scheduled=0;
    const set=(el:HTMLElement|SVGSVGElement,value:number) => {
        el.style.opacity=String(value);
        el.style.visibility=value>0?"visible":"hidden";
    };
    function tile(name:string,index:number,rows:number){
        const el=layers[name];
        el.style.setProperty("--tile-x",String(-(index%3)*100/3)+"%");
        el.style.setProperty("--tile-y",String(-Math.floor(index/3)*100/rows)+"%");
    }
    function tracking(i:number) {
        if(i===frame)return;
        frame=i;
        tile("track",i,2);
        const q=track[i];
        outline.setAttribute("points",q.corners.join(" "));
        q.corners.forEach((p,k)=>handles[k].setAttribute("transform","translate("+p.join(" ")+")"));
        q.marks.forEach((p,k)=>crosses[k].setAttribute("transform","translate("+p.join(" ")+")"));
    }
    function caption(i:number){
        if(selected===i)return;
        selected=i;
        buttons.forEach((btn,j)=>{
            btn.setAttribute("aria-pressed",String(j===i));
            text[j].setAttribute("aria-hidden",String(j!==i));
        });
        back.setAttribute("aria-disabled",String(i===0));
        next.setAttribute("aria-disabled",String(i===last));
        story.dataset.current=buttons[i].dataset.phase;
    }
    // Compose at most a few layers per beat. Visibility is independent of load
    // and all images are ordinary lazy-loaded stills, including in the offline copy.
    // The unenhanced HTML starts on the original plate. Also hide that
    // fallback when the first render lands directly on a later step.
    let shown=new Set<string>(["track"]);
    function draw(i:number,t:number){
        const pos=i+t;
        if(lastPos===pos)return;
        lastPos=pos;
        caption(i);
        buttons.forEach((b,k)=>b.style.setProperty("--level",String(k<i?1:k>i?0:.16+t*.84)));
        const now=new Set<string>();
        function layer(name:string,alpha=1,cut=1){
            if(alpha<=0||cut<=0)return;
            now.add(name);
            const el=layers[name];
            set(el,alpha);
            el.style.clipPath=cut===1?"none":"inset(0 "+(100-cut*100)+"% 0 0)";
        }
        let line=0, marks=0,zoom=1,x=0,y=0;
        const tween=(a:number,b:number)=>ease(t,a,b);
        function wipe(before:string,after:string,value:number) {
            if(value<1)layer(before);
            layer(after,1,value);
            line=value;
        }
        function push(amount:number,scale:number,left:number,upper:number) {
            zoom=1+(scale-1)*amount;
            x=-left*(zoom-1);
            y=-upper*(zoom-1);
        }
        function detail(amount:number) {
            // Exact origin of the 864 × 648 crop in the 3840 × 2880 master.
            zoom=1+(3840/864-1)*amount;
            x=-(1300/864)*amount;
            y=-(1190/648)*amount;
        }
        switch(i){
        case 0:
            tracking(Math.round(clamp((t-.12)/.74)*(track.length-1)));
            layer("track");
            marks=tween(.01,.18);
            break;
        case 1:
            tracking(track.length-1);
            marks=1-tween(0,.13);
            wipe("track","key-dots",tween(.05,.43));
            layer("key",tween(.56,.75));
            break;
        case 2:
            push(tween(.02,.36)*(1-tween(.75,1)),1.42,.12,.48);
            layer("key");
            layer("despill",tween(.29,.68));
            break;
        case 3: {
            const ratio=tween(.22,.63);
            const alpha=tween(.01,.17)*(1-tween(.66,.77));
            layer("despill");
            layer("pin",tween(.62,.67));
            layer("insert",alpha);
            if(alpha>0)layers.insert.style.transform=project(track[track.length-1].corners,width,height,ratio);
            break;
        }
        case 4:
            wipe("pin","dim",tween(.08,.68));
            break;
        case 5: {
            const amount=tween(.015,.36),focus=tween(.48,.81);
            detail(amount);
            layer("dim");
            layer("focus",focus);
            layer("detail-sharp",tween(.31,.37));
            layer("detail-soft",focus);
            break;
        }
        case 6: {
            const amount=1-tween(.56,.86);
            detail(amount);
            layer("master");
            const alpha=1-tween(.56,.61);
            line=tween(.045,.38);
            layer("detail-soft",alpha);
            layer("detail-grain",alpha,line);
            break;
        }
        case 7: {
            // Native 672 × 504 crop of the upper-right rim, before and after the shutter pass.
            const amount=tween(.025,.32)*(1-tween(.765,.985));
            zoom=1+(3840/672-1)*amount;
            x=-(2184/672)*amount;
            y=-(536/504)*amount;
            const macro=tween(.294,.33)*(1-tween(.757,.79));
            line=tween(.375,.64);
            layer(t<.5?"master":"edge");
            layer("rim-before",macro);
            layer("rim-after",macro,line);
            break;
        }
        case 8:
            push(tween(.01,.245)*(1-tween(.785,.99)),1.52,.81,.27);
            layer("edge");
            layer("glow",tween(.37,.68));
            layer("glare-pass",.82*tween(.04,.21)*(1-tween(.39,.66)));
            break;
        case 9: {
            const j=Math.round(clamp((t-.055)/.86)*12);
            if(j===0)layer("glow");
            else { tile("motion",j-1,4); layer("motion") }
            break;
        }
        }
        for(const name of shown)if(!now.has(name))set(layers[name],0);
        shown=now;
        camera.style.transform=zoom===1?"none":"translate("+100*x+"%,"+100*y+"%) scale("+zoom+")";
        set(solve,marks);
        edge.style.left=(line*100)+"%";
        set(edge,Math.min(1,line*14,(1-line)*14));
    }
    function position(i:number) { return (offsets[i]+lengths[i]*landings[i])*unit }
    function select(i:number) {
        if(i<0||i>last)return;
        if(unit){
            const y=window.scrollY+story.getBoundingClientRect().top-top+position(i);
            window.scrollTo({top:y,behavior:"instant"});
        }
        draw(i,landings[i]);
    }
    back.addEventListener("click",()=>select(selected-1));
    next.addEventListener("click",()=>select(selected+1));
    buttons.forEach((btn,i)=>{
        btn.addEventListener("click",()=>select(i));
        btn.addEventListener("keydown",event=>{
            const n=({ArrowLeft:Math.max(0,i-1),ArrowRight:Math.min(last,i+1),Home:0,End:last} as Record<string,number>)[event.key];
            if(n===undefined)return;
            event.preventDefault();
            buttons[n].focus({preventScroll:true});
            select(n);
        });
    });
    function tick(){
        scheduled=0;
        if(!unit)return;
        const dist=(top-story.getBoundingClientRect().top)/unit;
        let i=0;
        while(i<last&&dist>=offsets[i+1])i++;
        draw(i,clamp((dist-offsets[i])/lengths[i])*.999999);
    }
    function update(){ if(unit&&!scheduled)scheduled=requestAnimationFrame(tick) }
    function measure(){
        const bar=header?.offsetHeight||72;
        const room=innerHeight-bar-pin.offsetHeight;
        top=Math.round(bar+Math.max(9,room/2));
        width=screen.clientWidth||1;height=screen.clientHeight||1;
        unit=!reduced.matches&&room>=14&&CSS.supports("position","sticky") ? Math.round(Math.max(245,Math.min(472,innerHeight*.46))) : 0;
        story.toggleAttribute("data-sticky",unit>0);
        story.style.setProperty("--pin-top",top+"px");
        story.style.setProperty("--phone-travel",unit*offsets[last+1]+"px");
        anchors.forEach((anchor,i)=>anchor.style.top=position(i)+"px");
        lastPos=-1;
        if(unit)tick();
        else draw(Math.max(0,selected),landings[Math.max(0,selected)]);
    }
    function directLink(){
        const hash=location.hash==="#phone-glass"?"#phone-glare":location.hash==="#phone-light"?"#phone-motion":location.hash;
        const step=anchors.findIndex(a=>hash==="#"+a.id);
        if(step>=0){
            if(unit)select(step);
            else { story.scrollIntoView({block:"start",behavior:"instant"}); select(step) }
        }else if(location.hash==="#phone"&&!unit)select(0);
    }
    caption(0);
    story.setAttribute("data-ready","");
    measure();
    const observer=new ResizeObserver(measure);
    observer.observe(pin);
    if(header)observer.observe(header);
    window.addEventListener("scroll",update,{passive:true});
    window.addEventListener("resize",measure);
    window.addEventListener("pageshow",event=>{
        // A reload can restore yesterday's scroll offset after fonts.ready.
        // An explicit step link wins once the browser has restored layout.
        if(event.persisted || !location.hash.startsWith("#phone-")){update();return}
        requestAnimationFrame(()=>{ measure(); directLink() });
    });
    window.addEventListener("hashchange",directLink);
    window.addEventListener("zq-language-change",()=>requestAnimationFrame(measure));
    reduced.addEventListener("change",measure);
    document.fonts.ready.then(()=>{measure();directLink()});
}
const phone=document.querySelector<HTMLElement>(".visage .phone-story");
if(phone)setupPhone(phone);
