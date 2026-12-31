import {cap, ease, FilmPool, mix, write, type Match, type Point, type Roll} from "./bladeMedia";

type Context=CanvasRenderingContext2D;
type Cut={n:number;id:string;start:number;frames:number;x:number;y:number};
export type ViewCue={key:string;shot:Cut};
const W=2048,H=858;
const MINT="#8ff5dd",APRICOT="#ffb475",PAPER="#fff9e9";
const twopi=2*Math.PI;
const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],a[1]-b[1]);
const lerp=(a:Point,b:Point,t:number):Point=>[mix(a[0],b[0],t),mix(a[1],b[1],t)];
const closeShots=new Set(["stack","move","rig","warp","align","fade","g1"]);
const isPair=(k:string)=>["stack","move","rig","warp"].includes(k);
const guideStep=(k:string)=>k==="rig"||k==="warp";
const isEye=(k:string)=>k==="move"||k==="stack";
// The timebase for both layers is the edit at 24 fps. The first 11 ticks
// dissolve the held final into the very first ungraded frame. Once moving,
// the two plates advance together while the wipe can travel between frames.
export const runTicks=(frames:number)=>frames+14;
const frameAt=(p:number,frames:number)=>cap(p*runTicks(frames)-11,0,frames);
export const motionIndex=(p:number,frames:number)=>Math.round(frameAt(p,frames));
export const motionPart=(index:number,frames:number)=>(index+11)/runTicks(frames);
const grades:Record<string,string>={g2:"g1",g3:"g2",g4:"g3",g5:"g4",final:"g5"};
function motion(part:number,r:Roll){
  const f=frameAt(part,r.frames),i=Math.floor(f);
  const edge=mix(r.edges[i],r.edges[Math.min(i+1,r.frames)],f-i)/r.w;
  return {index:Math.round(f),edge,exposure:ease(0,9,part*runTicks(r.frames))};
}
// Both the plate and its guides share this transform. The centre moves first,
// leaving a beat for the scale and roll to settle on the two fixed pupils.
function pose(r:Match,t:number){
  const fine=ease(.26,1,t);
  return {center:lerp(r.cb,r.ca,ease(0,.86,t)),z:mix(1,r.scale,fine),a:r.theta*fine};
}
function position(r:Match,i:number,t:number):Point{
  const dx=r.b[i][0]-r.cb[0],dy=r.b[i][1]-r.cb[1];
  const {center,z,a}=pose(r,t),c=Math.cos(a),s=Math.sin(a);
  return [center[0]+z*(dx*c-dy*s),center[1]+z*(dx*s+dy*c)];
}
function transform(ctx:Context,r:Match,t:number){
  const {center,z,a}=pose(r,t);
  ctx.translate(...center);ctx.rotate(a);ctx.scale(z,z);ctx.translate(-r.cb[0],-r.cb[1]);
}
function line(ctx:Context,a:Point,b:Point,color:string,width:number,dash=0){
  ctx.beginPath();ctx.strokeStyle=color;ctx.lineWidth=width;
  if(dash)ctx.setLineDash([dash,1.25*dash]);
  ctx.moveTo(...a);ctx.lineTo(...b);ctx.stroke();
  if(dash)ctx.setLineDash([]);
}
function ring(ctx:Context,p:Point,rad:number,color:string,unit:number,filled=false){
  ctx.beginPath();ctx.arc(p[0],p[1],rad,0,twopi);
  if(filled){ctx.fillStyle=color;ctx.fill()}
  else{ctx.strokeStyle=color;ctx.lineWidth=1.4*unit;ctx.stroke()}
}
function aim(ctx:Context,[x,y]:Point,u:number,color:string){
  const r=7*u,s=4*u;
  ctx.beginPath();
  for(const i of [-1,1])for(const j of [-1,1]){
    ctx.moveTo(x+i*r,y+j*s);ctx.lineTo(x+i*r,y+j*r);ctx.lineTo(x+i*s,y+j*r);
  }
  ctx.strokeStyle=color;ctx.lineWidth=1.45*u;ctx.stroke();
}
function correction(ctx:Context,from:Point,to:Point,u:number){
  const len=dist(from,to),ux=(to[0]-from[0])/len,uy=(to[1]-from[1])/len;
  const at=(back:number,side=0):Point=>[to[0]-ux*back-uy*side,to[1]-uy*back+ux*side];
  const tip=at(5*u);
  if(len<21*u){line(ctx,from,to,"#fff3cbaa",1.25*u);return}
  line(ctx,at(len-6*u),tip,"#fff3cbd6",1.45*u);
  ctx.beginPath();ctx.moveTo(...tip);ctx.lineTo(...at(11*u,3.4*u));ctx.lineTo(...at(11*u,-3.4*u));
  ctx.closePath();ctx.fillStyle=PAPER;ctx.fill();
}
function lineOfSight(ctx:Context,p:Point[],u:number,t:number) {
  const [a,b]=p,first=t===0,c=first?MINT:APRICOT;
  line(ctx,lerp(a,b,.10),lerp(a,b,.90),c,1.15*u,first?0:2.8*u);
  for(const point of p){
    if(first)aim(ctx,point,u,c);
    else ring(ctx,point,4.3*u,c,u);
  }
}
function grid(ctx:Context,r:Match,t:number,u:number){
  const [x,y,cols,rows,offset]=r.grid;
  const node=(i:number,j:number):Point=>{
    const k=(j*cols+i)*2;
    return [x+34*i+offset[k]*t,y+34*j+offset[k+1]*t];
  };
  const cx=(r.a[0][0]+r.a[1][0])/2,cy=r.ca[1]+57;
  const wash=ctx.createRadialGradient(cx,cy,34,cx,cy,198);
  wash.addColorStop(0,"#c9e9e99c");wash.addColorStop(.65,"#b5eae883");wash.addColorStop(1,"#bed6d800");
  ctx.lineWidth=.92*u;ctx.strokeStyle=wash;
  ctx.beginPath();
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const p=node(i,j);
    if(i===0)ctx.moveTo(...p);else ctx.lineTo(...p);
  }
  for(let i=0;i<cols;i++)for(let j=0;j<rows;j++){
    const p=node(i,j);
    if(j===0)ctx.moveTo(...p);else ctx.lineTo(...p);
  }
  ctx.stroke();
  for(const p of r.a.slice(0,2)){ring(ctx,p,5.6*u,MINT,u);ring(ctx,p,1.55*u,MINT,u,true)}
  for(let i=2;i<7;i++){
    const p=lerp(r.placed[i],r.target[i],t);
    ring(ctx,p,2*u,APRICOT,u,true);
  }
}
function wipe(ctx:Context,x:number,unit:number){
  line(ctx,[x,0],[x,H],PAPER,1.5*unit);
  for(const y of [0,H-17*unit]){ctx.fillStyle=PAPER;ctx.fillRect(x-2*unit,y,4*unit,17*unit)}
}
function frame(ctx:Context,p:Point,hw:number,hh:number,u:number){
  const [x,y]=p,s=Math.min(14*u,hw*.32,hh*.36);
  ctx.beginPath();
  for(const i of [-1,1])for(const j of [-1,1]){
    ctx.moveTo(x+i*hw,y+j*(hh-s));ctx.lineTo(x+i*hw,y+j*hh);ctx.lineTo(x+i*(hw-s),y+j*hh);
  }
  ctx.strokeStyle="#fffae8df";ctx.lineWidth=1.3*u;ctx.stroke();
}
function dependencyKeys(k:string) {
  if(grades[k])return [k,grades[k]];
  switch(k){
    case "b":return ["b","a"];
    case "key":return ["b","fore"];
    case "stack":return ["a","fore"];
    case "move":return ["a","fore","rig"];
    case "rig":return ["rig","a"];
    case "warp":return ["rig","field","a","align"];
    case "align":return ["align","a"];
    case "fade":return ["align","fade"];
    default:return [k];
  }
}
export function planFilm(pool:FilmPool,c:ViewCue,p:number,nearby:ViewCue[],later:ViewCue[],direction:number){
  const files=pool.data.shots[c.shot.n],roll=pool.data.motions[c.shot.n];
  const needs=(cue:ViewCue)=>{
    const n=cue.shot.n,urls=pool.data.shots[n];
    if(cue.key==="run"){
      const data=pool.data.motions[n];
      return direction<0?[urls["roll"+Math.floor(data.frames/data.per)],urls.final]:[urls.final,urls.roll0];
    }
    return dependencyKeys(cue.key).map(key=>urls[key]);
  };
  const ahead=nearby.flatMap(needs);
  if(c.key!=="run"){
    pool.plan(needs(c),ahead,later.flatMap(needs));
    return;
  }
  const bin=Math.floor(motionIndex(p,roll.frames)/roll.per);
  const now=[files["roll"+bin]];
  if(!bin)now.push(files.final);
  const look=[files["roll"+(bin+direction)],files["roll"+(bin-direction)]];
  pool.plan(now,[...look,...ahead],[files["roll"+(bin+direction*2)],...later.flatMap(needs)]);
}
function setup(canvas:HTMLCanvasElement,ctx:Context,w:number,h:number,dpr:number){
  const width=Math.max(2,Math.round(w*dpr)),height=Math.max(2,Math.round(h*dpr));
  if(canvas.width!==width)canvas.width=width;
  if(canvas.height!==height)canvas.height=height;
  ctx.imageSmoothingEnabled=true;ctx.imageSmoothingQuality="low";
}
export function createViewer(host:HTMLElement,pool:FilmPool,invalidate:()=>void) {
  const $=<T extends HTMLElement=HTMLElement>(q:string)=>host.querySelector<T>(q)!;
  const poster=$<HTMLImageElement>(".br-poster"),canvas=$<HTMLCanvasElement>("[data-renderer]");
  const lens=$<HTMLCanvasElement>(".br-lens"),screen=$(".br-screen");
  const detail=$("[data-detail]"),readout=$("[data-readout]");
  // A CPU-backed 2D surface avoids uploading an entire multi-megapixel film
  // strip as a new GPU texture just to show one cropped frame.
  const opts:CanvasRenderingContext2DSettings={alpha:false,willReadFrequently:true};
  const main=canvas.getContext("2d",opts)!,loupe=lens.getContext("2d",opts)!;
  const crops=document.getElementById("br-detail-sheet") as HTMLImageElement;
  const cropKeys=["a","b","rig","align","fade"];
  if(!crops.complete)crops.addEventListener("load",invalidate,{once:true});
  const minis=new Map<number,HTMLImageElement>();
  document.querySelectorAll<HTMLImageElement>("[data-mini]").forEach(img=>{
    minis.set(Number(img.dataset.mini),img);
    if(!img.complete)img.addEventListener("load",invalidate,{once:true});
  });
  const mobile=matchMedia("(max-width:760px)");
  let ratio=1,lu=1,unit=1,lensOn=true,last="",previous="";
  const stamp=()=>{last=""};
  function size(){
    // Ignore the entrance transform when sizing the backing stores.
    const box=$(".br-negative");
    const rect={width:box.clientWidth,height:box.clientHeight};
    const small={width:lens.clientWidth,height:lens.clientHeight};
    const dpr=Math.min(Math.max(devicePixelRatio||1,rect.width<730?1.75:1),2,2048/Math.max(1,rect.width));
    setup(canvas,main,rect.width,rect.height,dpr);
    setup(lens,loupe,small.width,small.height,Math.min(devicePixelRatio||1,2));
    ratio=canvas.width/W;
    unit=W/Math.max(rect.width,1);lu=lens.width/Math.max(small.width,1);
    lensOn=small.height>1;stamp();
  }
  function preview(ctx:Context,n:number,key:string){
    const {w,h,cols}=pool.data.preview,ix=pool.data.tiles["s"+n+"-"+key];
    if((pool.preview===pool.strip&&!pool.strip.naturalWidth)||ix==null)return false;
    ctx.drawImage(pool.preview,ix%cols*w+.65,Math.floor(ix/cols)*h+.65,w-1.3,h-1.3,0,0,W,H);
    return true;
  }
  function view(c:ViewCue,part:number,reduced:boolean,force=false){
    const {key,shot}=c,{n,id,start}=shot;
    const en=document.documentElement.lang==="en",r=pool.data.sheets[n];
    if(!pool.ready.preview||(key==="run"&&!pool.ready.rolls))return;
    const moving=key==="run"?motion(part,pool.data.motions[n]):null;
    const count=moving?.index??0;
    const macro=!!r&&closeShots.has(key),pair=macro&&isPair(key);
    const stage=key==="move"?ease(.035,.795,part):key==="warp"?ease(.06,.84,part):
      key==="fade"?ease(.055,.805,part):key==="stack"?ease(.005,.64,part):key==="rig"?ease(0,.37,part):
      key==="key"||key==="b"?ease(.03,.68,part):
      key==="align"?ease(.015,.965,part):grades[key]?ease(0,key==="final"?.46:.66,part):1;
    const t=reduced?(key==="align" ? .5:1):stage;
    const signal=moving?Math.round(2048*moving.edge)+":"+Math.round(512*moving.exposure):key==="move"?Math.round(part*100):0;
    const signature=id+"/"+key+":"+count+":"+Math.round(t*1000)+":"+signal+":"+en;
    if(signature===last&&(!force||canvas.dataset.quality==="full"))return;
    last=signature;
    const label=id+"-"+key;
    if(label!==previous||force){
      screen.dataset.side=n===4?"left":"right";
      screen.classList.toggle("is-detail",macro);
      screen.classList.toggle("is-pair",pair);
      screen.dataset.mode=key;
      previous=label;
    }
    let low=false,useDetail=false;
    const paint=(ctx:Context,k:string)=>{
      const pic=pool.get(n,k);
      if(pic)ctx.drawImage(pic,0,0,W,H);
      else if(k===(n>2?"a":"g1")&&poster.naturalWidth){ctx.drawImage(poster,0,0,W,H);low ||= poster.naturalWidth<W}
      else if(ctx===loupe&&useDetail&&cropKeys.includes(k)){
        low=true;
        const [x,y]=k==="b"?r.cb:r.ca;
        const col=cropKeys.indexOf(k),row=n-3;
        ctx.drawImage(crops,col*320,row*224,320,224,Math.round(x-245),Math.round(y-99),490,343);
      }
      else{low=true;return preview(ctx,n,k)}
      return true;
    };
    if((pool.preview===pool.strip&&!pool.strip.naturalWidth)||
       (moving&&pool.rolls===pool.tracks&&!pool.tracks.naturalWidth&&!pool.get(n,"roll"+Math.floor(count/pool.data.motions[n].per)))){
      last="";return;
    }
    const layer=(ctx:Context,k:string,alpha:number)=>{
      if(alpha<=0)return;
      ctx.save();ctx.globalAlpha=alpha;paint(ctx,k);ctx.restore();
    };
    const plate=(ctx:Context,k:string,x:number)=>{
      if(x<=0)return;
      ctx.save();ctx.beginPath();ctx.rect(0,0,x,H);ctx.clip();paint(ctx,k);ctx.restore();
    };
    const mini=minis.get(n),fullSubject=pool.get(n,"fore");
    const fg=fullSubject||(mini?.naturalWidth?mini:undefined);
    const backing=(ctx:Context)=>{
      const gradient=ctx.createRadialGradient(961,340,40,961,340,1140);
      gradient.addColorStop(0,"#152023");gradient.addColorStop(1,"#070b0d");
      ctx.fillStyle=gradient;ctx.fillRect(0,0,W,H);
    };
    const subject=(ctx:Context,dx:number,alpha:number)=>{
      if(!fg)return false;
      low ||= !fullSubject;
      ctx.save();ctx.globalAlpha=alpha;transform(ctx,r,dx);
      ctx.drawImage(fg,...r.crop);ctx.restore();
      return true;
    };
    const warp=(ctx:Context)=>{
      const field=pool.get(n,"field");
      if(t===1&&pool.get(n,"align")){paint(ctx,"align");return}
      paint(ctx,"rig");
      if(!field){if(t>0)layer(ctx,"align",t);low=true;return}
      const [x,y,w,h]=r.patch;
      const draw=(i:number,opacity:number)=>{
        if(!i||!opacity)return;
        const j=i-1;
        ctx.globalAlpha=opacity;
        // Sample a one-pixel inset so atlas neighbours cannot bleed into the rim.
        ctx.drawImage(field,j%r.cols*w+1,Math.floor(j/r.cols)*h+1,w-2,h-2,x+1,y+1,w-2,h-2);
        ctx.globalAlpha=1;
      };
      const f=t*r.takes,i=Math.floor(f);
      draw(i,1);draw(i+1,f-i);
    };
    let seam=-1;
    function picture(ctx:Context){
      switch(key){
        case "b":
          if(t<1){paint(ctx,"a");plate(ctx,"b",t*W);seam=t*W}
          else paint(ctx,"b");
          break;
        case "key":{
          if(fg){
            backing(ctx);
            if(t<1)layer(ctx,"b",1-t);
            subject(ctx,0,1);
          }else{paint(ctx,"b");layer(ctx,"key",t)}
          break;
        }
        case "stack":case "move":{
          const shift=key==="move"?t:0;
          const lock=key==="move"?(reduced?1:ease(.78,.98,part)):0;
          if(lock>=1){paint(ctx,"rig");break}
          if(fg){
            if(key==="stack"&&t<.6){backing(ctx);layer(ctx,"a",ease(0,.6,t))}
            else paint(ctx,"a");
            subject(ctx,shift,key==="stack"?mix(1,.58,ease(.18,1,t)):.58);
          }else{
            paint(ctx,"stack");if(shift)layer(ctx,"move",shift);
          }
          if(lock>0)layer(ctx,"rig",lock);
          break;
        }
        case "warp":warp(ctx);break;
        case "align":{
          // Enter and leave on B, so the cut from the mesh never jumps to A.
          // The split slows over the features and holds at the nose bridge.
          const [cx]=r.ca;
          paint(ctx,"align");
          if(t>=.86){layer(ctx,"a",1-ease(.86,1,t));break}
          seam=t<.16?mix(0,cx-196,t/.16):t<.405?mix(cx-196,cx,(t-.16)/.245):
            t<.535?cx:t<.726?mix(cx,cx+196,(t-.535)/.191):mix(cx+196,W,(t-.726)/.134);
          plate(ctx,"a",seam);
          break;
        }
        case "fade":
          if(t<1)paint(ctx,"align");
          layer(ctx,"fade",t);
          break;
        case "run":{
          const {edge,exposure}=moving!;
          if(exposure<1)paint(ctx,"final");
          if(!exposure)break;
          const movie=pool.data.motions[n];
          const strip=pool.get(n,"roll"+Math.floor(count/movie.per));
          const frame=strip?count%movie.per:movie.offset+count;
          const {w,h,cols,pad}=strip?movie:pool.data.rollPreview;
          const x=frame%cols*(w+pad),y=Math.floor(frame/cols)*h;
          // Each tile carries the final on the left and the source on the
          // right, plus a shared margin. Draw a continuous, subframe split.
          const src=strip||pool.rolls;
          low ||= !strip;
          const inset=w/1056;
          const span=w-2*inset;
          const a=x+inset,b=y+inset;
          ctx.save();
          ctx.globalAlpha=exposure;
          if(edge<1)ctx.drawImage(src,a+pad+span*edge,b,span*(1-edge),h-2*inset,W*edge,0,W*(1-edge),H);
          if(edge>0)ctx.drawImage(src,a,b,span*edge,h-2*inset,0,0,W*edge,H);
          ctx.restore();
          if(edge>0&&edge<1)seam=W*edge;
          break;
        }
        default:
          if(t<1&&grades[key])paint(ctx,grades[key]);
          layer(ctx,key,t);
      }
    }
    main.setTransform(ratio,0,0,canvas.height/H,0,0);
    picture(main);
    const move=key==="move"?t:0;
    const shift=key==="warp"?t:0;
    const arrived=key==="align"||key==="fade";
    const eyes=isEye(key),fine=guideStep(key);
    const idx=r?.focus||0;
    const target=r?.a[idx];
    const active=fine?lerp(r.placed[idx],r.target[idx],shift):null;
    const eyeB=eyes?[position(r,0,move),position(r,1,move)]:[];
    const delta=eyes?Math.hypot(dist(eyeB[0],r.a[0]),dist(eyeB[1],r.a[1]))/Math.SQRT2:active?dist(target,active):0;
    const percent=key==="fade"?mix(100,r.opacity*100,t):0;
    const anchor:Point=macro?(eyes?lerp(r.ca,r.cb,.5):fine?(n===3?[824,339]:[1096,448]):key==="g1"?(n===3?[1025,643]:[836,664]):[r.ca[0],r.ca[1]+(n===3?68:79)]):[W*shot.x/100,H*shot.y/100];
    if(lensOn&&(macro||mobile.matches)){
      const cw=lens.width,ch=lens.height;
      // Short screens show A and B side by side so neither eye is cropped.
      const across=pair&&cw/ch>2.65;
      const rw=across?Math.floor(cw/2):cw,rh=pair&&!across?Math.floor(ch/2):ch;
      const windowWidth=pair?(fine?215:338):macro?(key==="g1"?305:340):Math.min(970,cw*unit/(2.22*lu));
      const minH=eyes?85:fine?54:arrived?242:0;
      const scale=Math.max(rw/W,rh/(H-4),Math.min(rw/windowWidth,minH?rh/minH:Infinity));
      const halfX=rw/(2*scale),halfY=rh/(2*scale);
      const loc:Point=[cap(anchor[0],halfX,W-halfX),cap(anchor[1],halfY,H-halfY)];
      useDetail=macro&&key!=="g1"&&crops.naturalWidth>0&&
        Math.abs(loc[0]-r.ca[0])+halfX<242&&loc[1]-halfY>r.ca[1]-96&&loc[1]+halfY<r.ca[1]+241;
      const u=lu/scale;
      const row=(j:number)=>{
        const top=across?0:j*rh,left=across?j*rw:0;
        loupe.save();loupe.beginPath();loupe.rect(left,top,rw+1,rh+1);loupe.clip();
        loupe.translate(left+rw/2,top+rh/2);loupe.scale(scale,scale);loupe.translate(-loc[0],-loc[1]);
        if(pair&&j===0)paint(loupe,"a");
        else if(eyes){
          paint(loupe,"a");
          if((useDetail&&!fullSubject)||!subject(loupe,move,1)){
            loupe.save();transform(loupe,r,move);paint(loupe,"b");loupe.restore();
          }
        }else picture(loupe);
        if(pair){
          const colour=j===0?MINT:APRICOT;
          const pins=eyes?[0,1]:n===3?[2,3]:[4,6];
          for(const i of pins){
            const a=r.a[i],b=eyes?eyeB[i]:lerp(r.placed[i],r.target[i],shift);
            const p=j?b:a;
            const start=loc[1]-halfY,end=loc[1]+halfY;
            const guide=j?"#a7ffdf89":"#a7ffdf94";
            if(across||fine&&n===4){
              const extent=across?halfX*.47:Math.min(halfX*.41,51*u);
              line(loupe,[a[0]-extent,a[1]],[a[0]+extent,a[1]],guide,1.05*u,4*u);
            }
            if(!across||n===3)line(loupe,[a[0],start],[a[0],end],guide,1.05*u,4*u);
            if(j&&dist(a,b)>4*u){
              correction(loupe,b,a,u);
              aim(loupe,a,.84*u,MINT);
            }
            const ringSize=(across?4:5.7)*u;
            ring(loupe,p,ringSize+.3*u,"#030b0d80",2*u);
            ring(loupe,p,ringSize,colour,u);
          }
        }else if(seam>0&&seam<W)wipe(loupe,seam,u);
        loupe.restore();
        if(pair){
          const bg=j?APRICOT:MINT;
          const side=(across?16:21)*lu,pad=(across?3:8)*lu;
          loupe.fillStyle="#091111de";loupe.fillRect(left+pad,top+pad,side,side);
          loupe.fillStyle=bg;loupe.font="600 "+12*lu+"px Consolas,monospace";loupe.textAlign="center";loupe.textBaseline="middle";
          loupe.fillText(j?"B":"A",left+pad+side/2,top+pad+side*.53);
          loupe.fillRect(left,top,2*lu,rh);
        }
      };
      loupe.setTransform(1,0,0,1,0,0);
      row(0);
      if(pair){
        row(1);loupe.fillStyle="#121b1cee";
        if(across)loupe.fillRect(rw-lu,0,lu,ch);
        else loupe.fillRect(0,rh-lu,cw,2*lu);
      }
      if(macro&&!pair&&key!=="align"){
        main.save();main.shadowBlur=2;main.shadowColor="#0009";
        frame(main,loc,halfX,halfY,unit);main.restore();
      }
      const desc=eyes?(en?"Eye offset":"眼位偏差"):
        fine?(n===3?(en?"Nose offset":"鼻翼偏差"):(en?"Lip offset":"嘴角偏差")):
        key==="align"?(en?"Registration":"对位检查"):key==="fade"?(en?"Face B opacity":"B 层五官不透明度"):
        macro?(en?"Shoulder":"肩部细节"):(en?"Detail":"局部");
      write(detail,desc);
      write(readout,pair?(delta<.5?(en?"MATCHED":"已重合"):Math.round(delta)+" px"):
        key==="fade"?percent.toFixed(1)+"%":key==="align"?"A  /  B":(scale*unit/lu).toFixed(1)+"×");
      if(pair){
        const matched=delta<.5?"yes":"no";
        if(readout.dataset.matched!==matched)readout.dataset.matched=matched;
      }
      else if(readout.hasAttribute("data-matched"))delete readout.dataset.matched;
    }
    if(eyes){
      main.save();
      if(key==="stack")main.globalAlpha=ease(.38,.89,t);
      main.shadowColor="#020403b0";main.shadowBlur=1.75;
      lineOfSight(main,r.a.slice(0,2),unit,0);lineOfSight(main,eyeB,unit,1);
      main.restore();
    }else if(fine&&active){
      main.save();
      if(key==="rig")main.globalAlpha=t;
      grid(main,r,shift,unit);
      main.shadowColor="#02040382";main.shadowBlur=1;
      aim(main,target,unit,MINT);ring(main,active,3.5*unit,APRICOT,unit);
      main.restore();
    }
    if(seam>0&&seam<W)wipe(main,seam,unit);
    if(canvas.hidden){canvas.hidden=false;poster.hidden=true}
    if(moving){
      canvas.dataset.motionIndex=String(count);
      canvas.dataset.split=moving.edge.toFixed(4);
      canvas.dataset.sourceMix=moving.exposure.toFixed(4);
    }else if(canvas.hasAttribute("data-motion-index")){
      delete canvas.dataset.motionIndex;delete canvas.dataset.split;delete canvas.dataset.sourceMix;
    }
    if(canvas.dataset.frame!==String(start+count))canvas.dataset.frame=String(start+count);
    if(canvas.dataset.shown!==label)canvas.dataset.shown=label;
    const quality=low?"preview":"full";
    if(canvas.dataset.quality!==quality)canvas.dataset.quality=quality;
  }
  canvas.addEventListener("contextrestored",()=>{stamp();invalidate()});
  lens.addEventListener("contextrestored",()=>{stamp();invalidate()});
  return {size,view,canvas,stamp};
}
