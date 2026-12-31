// The entire strip is available with the HTML. Large textures are optional
// upgrades and never own the playhead, even if responses arrive out of order.
type Picture=ImageBitmap|HTMLImageElement;
export type Point=[number,number];
export type Match={
  a:Point[]; b:Point[]; ca:Point; cb:Point; placed:Point[]; target:Point[];
  theta:number; scale:number; opacity:number; focus:number;
  patch:[number,number,number,number]; crop:[number,number,number,number];
  grid:[number,number,number,number,number[]]; cols:number; takes:number;
};
type Sheet={cols:number;w:number;h:number};
type RollSheet=Sheet&{pad:number};
export type Roll=RollSheet&{frames:number;per:number;offset:number;edges:number[]};
export type FilmAssets={
  preview:Sheet&{rows:number}; rollPreview:RollSheet; motions:Record<number,Roll>;
  shots:Record<number,Record<string,string>>; sheets:Record<number,Match>;
  tiles:Record<string,number>;
};
type Photo={url:string; pixels:number; image?:Picture; blob?:Blob; busy?:boolean; attempts:number; retryAt:number};
export const cap=(x:number,lo=0,hi=1)=>Math.max(lo,Math.min(hi,x));
export const mix=(a:number,b:number,t:number)=>a+(b-a)*t;
export function ease(lo:number,hi:number,x:number){
  const t=cap((x-lo)/(hi-lo));
  return t*t*(3-2*t);
}
export function write(el:HTMLElement,value:string) {
  if(el.textContent!==value)el.textContent=value;
}
function size(pic:Picture){
  return pic instanceof HTMLImageElement?pic.naturalWidth*pic.naturalHeight:pic.width*pic.height;
}
async function decode(blob:Blob):Promise<Picture>{
  if(typeof createImageBitmap==="function"){
    try{return await createImageBitmap(blob)}catch{/* Try the native image decoder below. */}
  }
  const img=new Image(),url=URL.createObjectURL(blob);
  try{
    img.decoding="async";img.src=url;await img.decode();
    if(!img.naturalWidth)throw Error("Invalid film plate");
    return img;
  }finally{URL.revokeObjectURL(url)}
}
export class FilmPool {
  readonly data:FilmAssets=JSON.parse(document.getElementById("br-assets")!.textContent!);
  readonly strip=document.getElementById("br-sheet") as HTMLImageElement;
  preview:Picture=this.strip;
  readonly tracks=document.getElementById("br-rolls") as HTMLImageElement;
  rolls:Picture=this.tracks;
  readonly posters=new Map<string,HTMLImageElement>();
  readonly ready={preview:false,rolls:false};
  readonly light=(navigator as Navigator & {connection?:{saveData?:boolean}}).connection?.saveData===true;
  readonly limit=matchMedia("(max-width:760px)").matches||this.light?15_000_000:23_000_000;
  private readonly photos=new Map<string,Photo>();
  private readonly expected=new Map<string,number>();
  private queue:Photo[]=[];
  private ahead:Photo[]=[];
  private demand=new Set<Photo>();
  private busy=0;
  private total=0;
  private wake=0;
  private activated=false;
  constructor(private changed:()=>void){
    for(const [id,urls] of Object.entries(this.data.shots)){
      const sheet=this.data.sheets[+id],movie=this.data.motions[+id];
      const poster=document.querySelector<HTMLImageElement>('.br-shot:nth-of-type('+id+') .br-poster');
      if(poster)this.posters.set(urls.a||urls.g1,poster);
      const {frames,per,cols,w,h,pad}=movie;
      for(let start=0;start<=frames;start+=per){
        const cells=Math.min(per,frames+1-start);
        this.expected.set(urls["roll"+start/per],Math.ceil(cells/cols)*cols*(w+pad)*h);
      }
      if(sheet){
        this.expected.set(urls.field,sheet.takes*sheet.patch[2]*sheet.patch[3]);
        this.expected.set(urls.fore,sheet.crop[2]*sheet.crop[3]);
      }
    }
    const css=document.createElement("style");
    const {cols,rows}=this.data.preview;
    css.textContent='.br-tile{background-size:'+cols*100+'% '+rows*100+'%;background-image:url("'+this.strip.src+'")}';
    document.head.append(css);
    // Avoid forcing synchronous canvas decodes in the initial layout pass.
    void this.prepareStrip(this.strip,"preview");
    void this.prepareStrip(this.tracks,"rolls");
    window.addEventListener("online",()=>{
      for(const p of this.photos.values()){p.attempts=0;p.retryAt=0}
      if(this.activated)this.pump();
    });
  }
  private async prepareStrip(strip:HTMLImageElement,target:"preview"|"rolls"){
    // Decoding an <img> for CSS does not necessarily prepare a readable copy
    // for the 2D canvas. Unpack the inline WebP once before the first scrub.
    if(typeof createImageBitmap==="function"){
      try{
        const response=await fetch(strip.src);
        this[target]=await createImageBitmap(await response.blob());
        this.ready[target]=true;this.changed();
        return;
      }catch{/* Keep the in-document image as the native fallback. */}
    }
    try{await strip.decode()}catch{/* A full plate can also satisfy the cue. */}
    this.ready[target]=true;this.changed();
  }
  private photo(url:string){
    let p=this.photos.get(url);
    if(!p){
      p={url,attempts:0,retryAt:0,pixels:this.expected.get(url)??2048*858};this.photos.set(url,p);
    }
    return p;
  }
  get(n:number,key:string){
    const url=this.data.shots[n][key];
    return url?this.photos.get(url)?.image:undefined;
  }
  plan(required:string[],ahead:string[],later:string[]){
    this.activated=true;
    this.demand=new Set(required.filter(Boolean).map(url=>this.photo(url)));
    const now=performance.now();
    for(const p of this.demand)if(p.attempts>=3&&p.retryAt<=now)p.attempts=0;
    const ordered=new Set(this.demand);
    // Reserve room for the next cue *before* it becomes current. Otherwise a full
    // cache permanently blocks lookahead and every step has to decode on demand.
    let budget=this.limit;
    for(const p of ordered)budget-=p.pixels;
    if(!this.light)for(const url of ahead){
      if(!url)continue;
      const candidate=this.photo(url);
      if(ordered.has(candidate)||candidate.pixels>budget)continue;
      ordered.add(candidate);budget-=candidate.pixels;
    }
    // Most recently needed textures move to the back of the eviction order.
    for(const p of ordered){this.photos.delete(p.url);this.photos.set(p.url,p)}
    this.queue=Array.from(ordered);
    // During a fast pass fetch small compressed files beyond the decode
    // budget. Do not retain any extra pixel buffers for those files.
    this.ahead=this.light?[]:Array.from(new Set([...ahead,...later].filter(Boolean)))
      .map(url=>this.photo(url)).filter(p=>!ordered.has(p)&&!p.blob);
    this.trim();
    this.pump();
  }
  private trim(){
    const reserved=this.queue.reduce((sum,p)=>sum+(p.image?0:p.pixels),0);
    for(const p of this.photos.values()){
      if(this.total+reserved<=this.limit)break;
      if(!p.image||this.queue.includes(p))continue;
      if("close" in p.image)p.image.close();
      p.image=undefined;this.total-=p.pixels;
    }
  }
  private pump(){
    clearTimeout(this.wake);
    let delay=Infinity;
    for(const p of [...this.queue,...this.ahead]){
      if(this.busy>=(this.light?2:this.ahead.length?5:4))break;
      if(p.busy||p.image||p.attempts>=3)continue;
      // A decoded poster can satisfy demand without fetching a blob. Never
      // put it back in the speculative fetch loop just because it has no blob.
      if(!this.queue.includes(p)&&(p.blob||p.attempts||(this.posters.get(p.url)?.naturalWidth||0)>=2048))continue;
      const wait=p.retryAt-performance.now();
      if(wait>0){delay=Math.min(delay,wait);continue}
      p.busy=true;this.busy++;void this.load(p);
    }
    if(isFinite(delay))this.wake=window.setTimeout(()=>this.pump(),Math.ceil(delay)+2);
  }
  private async load(p:Photo){
    const controller=new AbortController();
    const timer=window.setTimeout(()=>controller.abort(),9000);
    try{
      let img:Picture|undefined;
      const poster=this.posters.get(p.url);
      if(poster?.complete&&poster.naturalWidth>=2048&&this.queue.includes(p)){
        try{await poster.decode();img=poster}catch{/* Fall back to the regular loader. */}
      }
      if(!img&&!p.blob){
        const r=await fetch(p.url,{signal:controller.signal,cache:p.attempts?"reload":"default"});
        if(!r.ok)throw Error("Film texture unavailable");
        p.blob=await r.blob();
      }
      if(!this.activated||!this.queue.includes(p))return;
      img??=await decode(p.blob!);
      if(!this.activated||!this.queue.includes(p)){if("close" in img)img.close();return}
      p.image=img;p.pixels=size(img);p.attempts=0;
      this.total+=p.pixels;this.trim();
      if(this.demand.has(p))this.changed();
    }catch{
      // A missing or corrupt plate still has a matching image in the contact sheet.
      p.blob=undefined;p.retryAt=performance.now()+[320,1400,5000][p.attempts++];
    }finally{
      clearTimeout(timer);p.busy=false;this.busy--;this.pump();
    }
  }
  release(){
    this.activated=false;this.queue=[];this.ahead=[];this.demand.clear();clearTimeout(this.wake);
    for(const p of this.photos.values()){
      if(p.image&&"close" in p.image)p.image.close();
      p.image=undefined;
      if(p.attempts>=3){p.attempts=0;p.retryAt=0}
    }
    this.total=0;
  }
}
