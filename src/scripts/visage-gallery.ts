import corners from "../data/visage-corners.json";

const reels = Array.from(document.querySelectorAll<HTMLElement>(".visage .sequence"));
const reduced = matchMedia("(prefers-reduced-motion: reduce)");
const clamp = (value: number) => Math.min(1, Math.max(0, value));
function ease(t: number, from: number, to: number) {
    const u = clamp((t - from) / (to - from));
    return u * u * (3 - 2 * u);
}

// Each 3 × 3 contact sheet is a single static WebP. Both phone sheets share a frame.
function sequence(section: HTMLElement) {
    const pin = section.querySelector<HTMLElement>(".pin")!;
    const scene = section.querySelector<HTMLElement>(".scene")!;
    const notes = Array.from(section.querySelectorAll(".notes p"));
    const places = Array.from(scene.querySelectorAll<HTMLImageElement>(".type-scene img"));
    const plane = scene.querySelector("polygon");
    const marks = Array.from(scene.querySelectorAll(".tracker g"));
    let previous = -1, lastFrame = -1, lastNote = -1;
    let start = 0, travel = 1;

    function selectFrame(index: number) {
        if (index === lastFrame) return;
        lastFrame = index;
        section.style.setProperty("--x", -(index % 3) * 100 / 3 + "%");
        section.style.setProperty("--y", -Math.floor(index / 3) * 100 / 3 + "%");
        if (plane) {
            // Matched Fusion Corner Pin positions, in the 1200 × 900 reference space.
            const xy = corners[index];
            plane.setAttribute("points", xy.join(" "));
            marks.forEach((mark, i) => {
                mark.setAttribute("transform", `translate(${xy[i * 2]} ${xy[i * 2 + 1]})`);
            });
        }
    }

    function draw(t: number) {
        if (t === previous) return;
        previous = t;
        let active = 0;
        scene.style.setProperty("--scale", String(.96 + .04 * ease(t, 0, .55)));
        if (section.id === "livestream") {
            // Keep the two sources on the same frame until the wipe clears the right edge.
            const cut = ease(t, .01, .41);
            scene.style.setProperty("--cut", cut * 100 + "%");
            scene.style.setProperty("--line", String(Math.sin(cut * Math.PI)));
            selectFrame(Math.round(clamp((t - .42) / .53) * 8));
            active = t < .44 ? 0 : 1;
        } else if (section.id === "floating") {
            // Settle on a single still even when scrolling stops right at the cut.
            active = t < .305 ? 0 : t < .685 ? 1 : 2;
        } else {
            selectFrame(Math.round(clamp((t - .1) / .8) * 8));
            scene.style.setProperty("--outline", String(ease(t, 0, .18) * (1 - ease(t, .74, .94))));
            active = t < .3 ? 0 : 1;
        }
        if (lastNote !== active) {
            notes.forEach((note, i) => note.classList.toggle("current", i === active));
            places.forEach((place, i) => place.classList.toggle("revealed", i <= active));
            lastNote = active;
        }
    }

    function measure(header: number) {
        const height = pin.offsetHeight;
        const room = window.innerHeight - header;
        const fits = height + 20 <= room;
        const top = header + Math.max(12, (room - height) / 2);
        section.toggleAttribute("data-flow", !fits);
        section.style.setProperty("--hold", top + "px");
        // In landscape or with large text, leave the content in the normal flow.
        start = fits ? top : header + room * .62;
        travel = fits ? section.offsetHeight - height : Math.max(height * .65, room * .72);
    }

    return {
        pin, measure, draw,
        progress: () => clamp((start - section.getBoundingClientRect().top) / Math.max(travel, 1))
    };
}

const scenes = reels.map(sequence);
let tick = 0;
function render() {
    tick = 0;
    if (reduced.matches) return;
    const positions = scenes.map(scene => scene.progress());
    scenes.forEach((scene, i) => scene.draw(positions[i]));
}
function queue() {
    if (!tick && !reduced.matches) tick = requestAnimationFrame(render);
}
function layout() {
    reels.forEach(section => section.toggleAttribute("data-scrub", !reduced.matches));
    if (reduced.matches) {
        reels.forEach(section => {
            section.style.removeProperty("--hold");
            section.removeAttribute("data-flow");
        });
        return;
    }
    const header = parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-height"));
    scenes.forEach(scene => scene.measure(header));
    queue();
}
if (reels.length) {
    layout();
    const resize = new ResizeObserver(layout);
    scenes.forEach(({pin}) => resize.observe(pin));
    reduced.addEventListener("change", layout);
    window.addEventListener("resize", layout);
    window.addEventListener("pageshow", queue);
    window.addEventListener("scroll", queue, { passive:true });
}
