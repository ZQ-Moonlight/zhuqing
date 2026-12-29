const stage = document.querySelector<HTMLElement>(".dcp .walkthrough");
if (stage) {
    const monitor = stage.querySelector<HTMLElement>(".monitor")!;
    const desk = stage.querySelector<HTMLElement>(".console")!;
    const notes = Array.from(stage.querySelectorAll<HTMLElement>(".cue-note"));
    const nav = Array.from(stage.querySelectorAll<HTMLAnchorElement>(".step-index a"));
    const listings = Array.from(stage.querySelectorAll<HTMLPreElement>(".listing pre"));
    const lines = Array.from(monitor.querySelectorAll<HTMLElement>(".film-frame > .caption-line"));
    const stills = Array.from(monitor.querySelectorAll<HTMLImageElement>(".cue-still"));
    const video = monitor.querySelector("video")!;
    const error = monitor.querySelector<HTMLElement>(".media-error")!;
    const launch = document.querySelector<HTMLAnchorElement>(".dcp .launch-cue")!;
    const switcher = stage.querySelector<HTMLElement>(".side-switch")!;
    const positions = Array.from(switcher.querySelectorAll<HTMLButtonElement>("button"));
    const play = stage.querySelector<HTMLButtonElement>(".cue-play")!;
    const mute = stage.querySelector<HTMLButtonElement>(".cue-mute")!;
    const range = stage.querySelector<HTMLInputElement>(".cue-track input")!;
    const display = stage.querySelector<HTMLOutputElement>(".timebar output")!;
    const motion = matchMedia("(prefers-reduced-motion: reduce)");
    const stacked = matchMedia("(max-width: 900px)");
    const short = matchMedia("(max-height: 520px)");
    const fps = Number(stage.dataset.fps), lastFrame = Number(range.max);
    const cues = lines.map(line => ({start: Number(line.dataset.start), end: Number(line.dataset.end)}));
    const frames = stills.map(image => Number(image.dataset.frame));
    const pad = (n: number) => String(n).padStart(2, "0");
    let active = -1, updateId = 0, clock = 0, videoClock = 0, last = -1;
    let mode: "still" | "scrub" | "play" = "still";

    function showFrame(frame: number) {
        if (last === frame) return;
        last = frame;
        range.value = String(frame);
        display.value = ["00", "00", pad(Math.floor(frame / fps)), pad(frame % fps)].join(":");
        range.setAttribute("aria-valuetext", display.value);
        const cue = cues.findIndex(({start, end}) => frame >= start && frame < end);
        lines.forEach((line, i) => { line.hidden = i !== cue; });
        // Keep the preceding cue in the inspector across each empty interval.
        const ref = Math.max(0, cues.filter(c => frame >= c.start).length - 1);
        listings.forEach((pre, i) => { pre.hidden = i !== ref; });
    }
    function showStill(index: number) {
        stills.forEach((image, i) => { image.hidden = i !== index; });
        monitor.classList.remove("has-video");
        video.setAttribute("aria-hidden", "true");
    }
    function stopClock() {
        if (clock) cancelAnimationFrame(clock);
        if (videoClock) video.cancelVideoFrameCallback(videoClock);
        clock = videoClock = 0;
    }
    function pause() {
        stopClock();
        video.pause();
        play.setAttribute("aria-pressed", "false");
        monitor.removeAttribute("aria-busy");
    }
    function freeze() {
        pause();
        mode = "still";
        monitor.classList.add("still");
        showStill(active);
        showFrame(frames[active]);
    }
    // Use the displayed frame's media timestamp, independent of the refresh rate.
    function sync(timestamp: number) {
        showFrame(Math.min(lastFrame, Math.floor(timestamp * fps + .001)));
    }
    function runClock() {
        if (video.paused || mode !== "play") return;
        if (typeof video.requestVideoFrameCallback === "function") {
            videoClock = video.requestVideoFrameCallback((_, frame) => {
                sync(frame.mediaTime);
                runClock();
            });
        } else {
            clock = requestAnimationFrame(() => {
                sync(video.currentTime);
                runClock();
            });
        }
    }
    function failed() {
        freeze();
        error.hidden = false;
    }
    function start(fromBeginning = false) {
        const frame = fromBeginning || last >= lastFrame ? 0
            : mode === "still" ? (active === 0 ? 0 : cues[1].start) : last;
        // Scrolling and the initial scrub use WebP only. Attach the MP4 on play.
        if (!video.hasAttribute("src") || video.error) video.src = video.dataset.src!;
        error.hidden = true;
        monitor.classList.remove("still");
        monitor.setAttribute("aria-busy", "true");
        play.setAttribute("aria-pressed", "true");
        mode = "play";
        video.currentTime = frame / fps;
        video.play().catch(reason => {
            if (reason.name !== "AbortError" && mode === "play") failed();
        });
    }
    video.addEventListener("playing", () => {
        if (mode !== "play" || video.paused) return;
        monitor.classList.add("has-video");
        video.removeAttribute("aria-hidden");
        monitor.removeAttribute("aria-busy");
        play.setAttribute("aria-pressed", "true");
        sync(video.currentTime);
        stopClock();
        runClock();
    });
    video.addEventListener("pause", () => {
        if (!video.paused) return;
        stopClock();
        play.setAttribute("aria-pressed", "false");
        monitor.removeAttribute("aria-busy");
    });
    video.addEventListener("ended", freeze);
    video.addEventListener("error", failed);
    play.addEventListener("click", () => video.paused ? start() : pause());
    mute.addEventListener("click", () => {
        video.muted = !video.muted;
        mute.setAttribute("aria-pressed", String(video.muted));
    });
    range.addEventListener("input", () => {
        pause();
        mode = "scrub";
        monitor.classList.remove("still");
        const frame = range.valueAsNumber;
        showFrame(frame);
        if (video.readyState >= 1 && !video.error) {
            video.currentTime = frame / fps;
            monitor.classList.add("has-video");
            video.removeAttribute("aria-hidden");
        } else {
            let index = 0;
            frames.forEach((f, i) => {
                if (Math.abs(frame - f) < Math.abs(frame - frames[index])) index = i;
            });
            showStill(index);
        }
    });
    document.addEventListener("visibilitychange", () => { if (document.hidden) pause(); });
    new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting && !video.paused) pause();
    }).observe(monitor);
    function setSide(side: string) {
        monitor.dataset.side = side;
        for (const btn of positions) btn.setAttribute("aria-pressed", String(btn.dataset.side === side));
        for (const pre of listings) {
            const rtLine = pre.querySelector("code:last-child span")!;
            rtLine.textContent = rtLine.textContent!.replace(/Position="[^"]+"/, 'Position="' + side + '"');
        }
    }
    for (const btn of positions) btn.addEventListener("click", () => {
        if (lines.every(line => line.hidden)) freeze();
        setSide(btn.dataset.side!);
    });
    function select(i: number) {
        if (i === active) return;
        active = i;
        stage!.dataset.step = String(i);
        nav.forEach((link, j) => {
            if (i === j) link.setAttribute("aria-current", "step");
            else link.removeAttribute("aria-current");
            notes[j].classList.toggle("current", i === j);
            for (const pre of listings) pre.children[j].classList.toggle("active", i === j);
        });
        freeze();
        switcher.hidden = i !== 3;
        if (i !== 3) setSide("after");
    }
    launch.addEventListener("click", event => {
        if (event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
        event.preventDefault();
        select(0);
        const top = desk.parentElement!.getBoundingClientRect().top + scrollY - headerBottom() - 15;
        window.scrollTo({top, behavior: "instant"});
        play.focus({preventScroll: true});
        history.replaceState(null, "", launch.hash);
        start(true);
    });
    function headerBottom(){
        return Math.max(0,document.querySelector("[data-site-header]")?.getBoundingClientRect().bottom || 0);
    }
    function noteTop(){
        return headerBottom() + (stacked.matches && !short.matches ? desk.offsetHeight + 22 : 15);
    }
    function update() {
        updateId=0;
        const top=noteTop();
        const marker=top+Math.max(25,(innerHeight-top)*(stacked.matches ? .36 : .48));
        let i=0;
        for(let n=1;n<notes.length;n++){
            if(notes[n].getBoundingClientRect().top<=marker) i=n;
        }
        select(i);
    }
    function requestUpdate(){if(!updateId) updateId=requestAnimationFrame(update)}
    nav.forEach((link,i)=>link.addEventListener("click",(event)=>{
        if(event.ctrlKey||event.metaKey||event.shiftKey||event.altKey) return;
        event.preventDefault();
        const target=notes[i].getBoundingClientRect().top+scrollY-noteTop();
        // On small screens a sticky control can be pulled back into the
        // preceding chapter by focus while a long scroll is still running.
        window.scrollTo({top:target,behavior:motion.matches||stacked.matches?"instant":"smooth"});
        history.replaceState(null,"",link.hash);
    }));
    addEventListener("resize",requestUpdate);
    addEventListener("scroll",requestUpdate,{passive:true});
    addEventListener("zq-language-change",requestUpdate);
    new ResizeObserver(requestUpdate).observe(stage);
    update();
    const initial = nav.findIndex(link=>link.hash===location.hash);
    if(initial>=0) addEventListener("load",()=>{
        window.scrollTo({top:notes[initial].getBoundingClientRect().top+scrollY-noteTop(),behavior:"instant"});
    },{once:true});
}
