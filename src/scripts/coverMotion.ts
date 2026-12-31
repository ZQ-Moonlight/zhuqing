// One short cue per focus or pointer entry. Touch previews play once when a cover comes into view.
const covers = document.querySelectorAll<HTMLElement>(".portfolio-layout [data-cover]");
const still = window.matchMedia("(prefers-reduced-motion: reduce)");
const touch = window.matchMedia("(hover: none), (pointer: coarse)");
const active = new Map<HTMLElement, number>();

function finish(card: HTMLElement) {
    window.clearTimeout(active.get(card));
    active.delete(card);
    card.removeAttribute("data-peek");
}

function play(card: HTMLElement) {
    if (still.matches || document.hidden || active.has(card) || card.querySelector(".is-playing")) return;
    card.setAttribute("data-peek", "");
    active.set(card, window.setTimeout(() => finish(card), 1800));
}

const watch = "IntersectionObserver" in window ? new IntersectionObserver((entries, observer) => {
    for (const entry of entries) {
        if (entry.intersectionRatio < .5 || document.hidden) continue;
        const card = entry.target.closest<HTMLElement>("[data-cover]");
        if (card && touch.matches && !still.matches) {
            play(card);
            observer.unobserve(entry.target);
        }
    }
}, {threshold: .5}) : null;

function updateMotion() {
    watch?.disconnect();
    active.forEach((_, card) => finish(card));
    if (still.matches || !touch.matches || document.hidden) return;
    for (const card of covers) {
        watch?.observe(card.querySelector(".card-image, .br-still, .still, .tool-preview, .reel-card__player") ?? card);
    }
}

covers.forEach((card) => {
    card.addEventListener("pointerenter", (event) => {
        if (event.pointerType === "mouse" || event.pointerType === "pen") play(card);
    });
    card.addEventListener("focusin", (event) => {
        if (event.target instanceof Element && event.target.matches(":focus-visible")) play(card);
    });
});
still.addEventListener("change", updateMotion);
touch.addEventListener("change", updateMotion);
document.addEventListener("visibilitychange", updateMotion);
updateMotion();
