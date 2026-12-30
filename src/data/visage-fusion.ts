type Tool={id:string;thumb:string;stage:number;title:string[];text:string[]};
export const tools:Tool[] = [
    {id:"MediaIn1",thumb:"plate",stage:0,
     title:["找到手机的平面","Find the screen plane"],
     text:["手腕一转，屏幕就会变形。先看蓝屏上的五个十字，它们能帮我判断手机这一帧的角度和位置。","The five crosses move with the phone. They give me a reference for the angle and position of the display in each frame."],},
    {id:"CleanPlate1",thumb:"blue",stage:0,
     title:["取一块干净的蓝","Sample the blue"],
     text:["十字是跟踪的参照，抠像时却会留下杂点。我从蓝屏里取样，给抠像器一块没有十字的底色参考。","The crosses help with tracking but leave holes in the key. A clean sample of the display gives the keyer a blue reference without the crosses."],},
    {id:"DeltaKeyer1",thumb:"key",stage:0,
     title:["留下拇指和听筒","Keep the thumb and notch"],
     text:["抠空屏幕后，拇指挡住的那一角要留下。再压低指尖和手机壳上的蓝色，避免换屏后还看得出蓝幕。","I kept the thumb and speaker notch in the foreground, removed the crosses, then reduced the blue spill around the fingers and case."],},
    {id:"MediaIn3",thumb:"feed",stage:0,
     title:["接入直播画面","Bring in the livestream"],
     text:["我把直播视频作为第二路素材接入跟踪器，用手机实拍的抠像结果限定它的显示范围。","The two sources serve different purposes. The keyed plate defines the opening. The livestream supplies the picture."],},
    {id:"PlanarTracker1",thumb:"pin",stage:0,
     title:["让画面贴住屏幕","Pin the image in place"],
     text:["我用平面跟踪得到每一帧的四个角，再把直播画面钉上去。看左侧，画面要从拇指后面穿过去。","I used the tracked corners to project the livestream into the phone. On the left, the picture slips behind the thumb as the wrist turns."],},
    {id:"MatchGrade",thumb:"out",stage:1,
     title:["把两个镜头调到一起","Match the two shots"],
     text:["窗户太亮，发丝太锐，浅色墙面又太干净。我先压暗屏幕，再匹配焦点，最后用细颗粒把画面接起来。","The window was too bright, the hair too sharp and the wall too smooth. Lowering the exposure, matching focus and restoring grain brought the insert into the shot."],},
    {id:"EdgeBlur",thumb:"rim",stage:2,
     title:["只柔化过硬的边","Soften just the rim"],
     text:["手机壳有拖影，屏幕上沿却像刀切的一样。我沿四角的运动轨迹，在半帧内多次采样，只柔化抠像边缘，保留人脸的细节。","The moving case was soft, yet the top edge stayed sharp. I sampled the tracked motion over half a frame along the matte boundary, leaving the face untouched."],},
    {id:"LensGlow",thumb:"halo",stage:2,
     title:["从窗边提取亮光","Isolate the bright window"],
     text:["右上角的窗户是画面里最亮的地方。我提取屏幕内的高光，分几层向外扩散。","The window in the upper right drives the glow. I isolated the bright parts of the screen and diffused them at several scales."],},
    {id:"Merge1",thumb:"merged",stage:2,
     title:["让光越过黑框","Let the light cross the rim"],
     text:["把眩光按实际强度合回修过边缘的画面。窗边的亮光刚好漫过黑框，书架和人脸仍然清楚。","I combined the glare at its intended strength with the softened edge. The light reaches just beyond the rim without washing out the shelves or face."],},
    {id:"MediaOut1",thumb:"final",stage:3,
     title:["从蓝幕到成片","From blue screen to final"],
     text:["看拇指怎样挡住屏幕，再看右上角的窗光。前者靠原来的抠像和跟踪，后者来自这次补做的边缘运动模糊与眩光。","Watch where the thumb overlaps the screen and the window meets the rim. The original key and track handle the overlap. The later work softens the moving edge and adds lens glare."],}
];

// Centres on a 1400 × 532 canvas. Nodes measure 160 × 116.
export const positions=[[100,310],[300,166],[300,310],[100,78],[500,310],[700,310],[900,310],[900,454],[1100,310],[1300,310]];
export const wires:[number,number,string][]=[
 [0,1,"M180 310H200V166H220"],[0,2,"M180 310H220"],[1,2,"M300 224V252"],
 [3,4,"M180 78H500V252"],[2,4,"M380 310H420"],[4,5,"M580 310H620"],
 [5,6,"M780 310H820"],[5,7,"M780 310H800V454H820"],
 [6,8,"M980 310H1020"],[7,8,"M980 454H1100V368"],[8,9,"M1180 310H1220"]
];
