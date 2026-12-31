// One fixed frame per shot. The tail pairs each master frame with the ungraded pass.
// The rack follows the teaching order. BladeNodes shows the archived graph separately.
type Cue = {
  key: string; cn: string; en: string; line: string; english: string;
  units: number; anchor?: string
};
const cue = (key:string, cn:string, en:string, line:string, english:string, units=1, anchor?:string):Cue =>
  ({key,cn,en,line,english,units,anchor});
const color = (steps:Cue[]) => ({key:"color",cn:"调色",en:"Color",steps});
const tail = (cn:string,en:string) => cue("run","原片到成片","In motion",cn,en,7.4);

function closeUp(portrait:boolean) {
  const id=portrait?"portrait":"gaze";
  const stage=(key:string) => portrait?key:"gaze-"+key;
  const plate={key:"plate",cn:"两次实拍",en:"Two takes",steps:[
    cue("a","底片 A","Plate A",
      portrait?"用浅发演员的正脸做底片，记住两只眼睛的位置。":"停在浅发演员抬眼的瞬间，接下来的动作都对着这双眼睛。",
      portrait?"Hold the first take. The pupils will be our fixed points.":"Freeze the first glance. Her pupils set the target for the second take.",1.55),
    cue("b","表演 B","Plate B",
      portrait?"第二次拍摄时，黑发演员站得偏左，视线也低了一点。":"同样是抬眼，第二张脸更靠右，眼线也更斜。",
      portrait?"In the second take she stands further left, with a lower eyeline.":"In the second take her eyes sit farther right, at a steeper angle.",1.55),
    cue("key","人物遮罩","Matte",
      portrait?"把散落在脸侧的发丝一起留下，窗帘只用底片里的那一层。":"沿着发丝和衣领取出黑发演员，背后的窗帘留在原地。",
      portrait?"Keep the wisps beside her face. The curtain comes from A.":"Lift the hair and collar away from the curtain so the room stays still.",1.55,id+"-matte")
  ]};
  const mix={key:"mix",cn:"对位与融合",en:"Registration and blend",steps:[
    cue("stack","看偏差","Offset",
      portrait?"以青色的瞳孔为准，橙色的眼位偏左、偏低。":"青色标出底片的瞳孔，橙色标出黑发演员的瞳孔。",
      portrait?"The amber pupils of B sit below and left of the cyan targets on A.":"Cyan marks the pupils on plate A. Amber follows the second take.",2.05,id+"-offset"),
    cue("move","眼位","Eye match",
      portrait?"把黑发层向右上移，稍微缩小，再转到两条眼线重合。":"向左移，再微调大小和角度，让两只眼睛同时对上。",
      portrait?"Move B up and right, then scale and rotate it to match both eyes.":"Slide B left and ease down its scale until both pupils meet.",3.15,id+"-eyes"),
    cue("rig",portrait?"看嘴角":"看鼻翼",portrait?"Lip corner":"Nose",
      portrait?"眼睛对上了，画面右侧的嘴角还高了一点。":"瞳孔已经重合，黑发演员的鼻翼却还偏左。",
      portrait?"The eyes meet, but the mouth corner on the right still sits high.":"The eyes meet, but the edge of the nose is still too far left.",1.75,id+"-detail"),
    cue("warp","局部变形","Local warp",
      portrait?"锁住两眼，只把嘴角往下带，下巴跟着微调。":"锁住两眼，把鼻翼往右推一点，让嘴角顺着脸形移动。",
      portrait?"Pin the eyes and ease the lip corner down, letting the chin follow.":"Pin the eyes and nudge the nose right, letting the lip follow.",3.1,stage("warp")),
    cue("align","对齐","Aligned",
      portrait?"扫过两次表演，检查瞳孔和嘴角有没有跳动。":"让分界线扫过两张脸，检查眼睛和鼻翼能否接上。",
      portrait?"Watch the pupils and lip corners as the wipe crosses both takes.":"Follow the wipe across both takes. The pupils and nose should stay put.",2.45,stage("align")),
    cue("fade","五官淡化","Blend",
      portrait?"让底片的眼神和唇形慢慢透出来，外沿保留黑发。":"只淡化五官，底片的目光从黑发演员的脸上透出来。",
      portrait?"Bring the original eyes and lips back through, keeping the dark hair.":"Fade the central features until the first gaze comes through.",3.1,stage("blend"))
  ]};
  const grades=color([
    cue("g1","合成","Composite",
      portrait?"目光合在一起，肩膀上却还看得见两道轮廓。":"两双眼睛已经重合，黑衣下还透出底片里的肩带。",
      portrait?"The eyes meet, but two outlines remain at the shoulder.":"The gaze is shared. A strap from the first take shows through the coat.",1.6,stage("grade")),
    cue("g2","曝光","Exposure","压低窗帘和灯管的亮度，留住眼睛里的光。","Pull back the curtains and lamp, preserving the catchlights."),
    cue("g3","白平衡","Balance","从皮肤和白布上一起减掉紫色。","Remove the violet cast from the skin and white fabric."),
    cue("g4","环境光","Room","把背景推向青绿，拉开人物和房间的距离。","Cool the room so the face stands out."),
    cue("g5","肤色","Skin","单独把暖色还给鼻梁、脸颊和嘴唇。","Restore warmth to the bridge of the nose, cheeks and lips.",1.25),
    cue("final","成片","Final",
      portrait?"回到成片，看窗边的光怎样勾出两层头发。":"回到成片，眼神亮起来，衣料仍能看出纹理。",
      portrait?"In the finished shot, window light traces both hairlines.":"In the finished shot, the eyes catch the light and the coat holds its texture.",1.9,id+"-final"),
    portrait?tail("留意她眨眼时，肩头浮出的第二道轮廓。","Watch for the second shoulder line as she blinks."):
      tail("她慢慢把头转正，两张脸共用一道视线。","Two faces share one gaze as she straightens her head.")
  ]);
  return {id,start:portrait?5377:2501,
    source:"a",x:portrait?52.9:40.7,y:portrait?34:30.5,groups:[plate,mix,grades]};
}

export const reel = [
  {
    id:"doorway", start:288, source:"g1", x:61, y:29, groups:[
      color([
        cue("g1","原片","Source","门开了，白墙比走进来的人更亮。","When the door opens, the white wall outshines the actor.",1.55),
        cue("g2","压暗","Exposure","压低墙面亮度，门边那道竖光留着。","Bring the wall down and keep the strip of light beside the door."),
        cue("g3","白平衡","Balance","从墙面抽掉紫色，先让白墙回到中性。","Take the violet cast out of the white wall."),
        cue("g4","环境光","Spill","门厅往青色走，左边留一点粉光。","Cool the hall, leaving a blush of pink on the left."),
        cue("g5","人物","Face","只提亮迎光的半张脸，皮衣仍然压在暗处。","Lift the lit side of his face without lifting the jacket."),
        cue("final","定调","Look","门框和皮衣都染上冷光，脸上保留一点暖色。","Cool reflections link the doorframe and the leather, with warmth left in the face.",1.25),
        tail("他一转头，门边的光就落在侧脸上。","As he turns, the light by the door falls across his cheek.")
      ])
    ]
  },
  {
    id:"red", start:1122, source:"g1", x:49.5, y:39, groups:[
      color([
        cue("g1","原片","Source","窗帘、外套和皮肤都带着一点紫红。","Violet spills across the curtains, coat and skin.",1.4),
        cue("g2","压暗","Exposure","把房间压暗，让肩头和窗边的亮处拉开距离。","Bring the room down to separate the shoulder from the window light."),
        cue("g3","去偏色","Balance","先去掉紫色，让红衣从窗帘里分出来。","Remove the violet cast to pull the coat away from the curtains."),
        cue("g4","冷背景","Curtains","沿着窗帘的褶皱提亮冷光，给红色留出背景。","Lift the cool folds behind the coat."),
        cue("g5","肤色","Skin","脸和肩膀单独回暖，窗帘保持冷色。","Bring warmth back to the face and shoulders only."),
        cue("final","定调","Look","收住外套的红，让视线停在脸上。","Restrain the red so the eye stays on her face.",1.25),
        tail("外套从肩头滑落，红色始终和肤色分开。","As the coat slips off her shoulders, its red stays distinct from her skin.")
      ])
    ]
  },
  closeUp(false), closeUp(true)
];
