const rail = document.querySelector<HTMLElement>(".chapter-nav");
if (rail) {
    const links = Array.from(rail.querySelectorAll<HTMLAnchorElement>('a[href^="#"]'));
    const sections = links.map(link => document.getElementById(link.hash.slice(1))!);
    const quiet = matchMedia("(prefers-reduced-motion:reduce)");
    let active = -1, pending = 0;

    function update(force = false) {
        pending = 0;
        const bounds = rail!.getBoundingClientRect();
        const line = bounds.bottom + Math.min(140, Math.max(30, (innerHeight - bounds.bottom) * .2));
        let next = 0;
        for (const [i, section] of sections.entries()) {
            if (section.getBoundingClientRect().top <= line) next = i;
        }
        if (scrollY + innerHeight >= document.documentElement.scrollHeight - 2) next = links.length - 1;
        if (!force && active === next) return;
        links[active]?.removeAttribute("aria-current");
        active = next;
        const current = links[active];
        current.setAttribute("aria-current","location");
        const box = current.getBoundingClientRect();
        if (box.left < bounds.left + 18 || box.right > bounds.right - 18) {
            // Scroll the chapter strip only. scrollIntoView would also move the article.
            rail!.scrollTo({ left:rail!.scrollLeft + box.left - bounds.left - (bounds.width - box.width) / 2,
                behavior:force || quiet.matches ? "instant" : "smooth" });
        }
    }
    const queue = () => { if (!pending) pending = requestAnimationFrame(() => update()); };
    const align = () => requestAnimationFrame(() => update(true));
    window.addEventListener("scroll", queue, {passive:true});
    window.addEventListener("resize", align);
    window.addEventListener("pageshow", align);
    window.addEventListener("hashchange", align);
    window.addEventListener("zq-language-change", align);
    if ("ResizeObserver" in window) new ResizeObserver(align).observe(document.querySelector(".case-content")!);
    document.fonts.ready.then(align);
    update(true);
}
export {};
