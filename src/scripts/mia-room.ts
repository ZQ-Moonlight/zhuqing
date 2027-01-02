// The entire stream, including the simulated audience, lives in this dialog.
// No messages, follows or gifts are sent to the site's comment service.
function setupRoom(room: HTMLDialogElement) {
  const find = <T extends HTMLElement = HTMLElement>(s: string) => room.querySelector<T>(s)!;
  const root = document.documentElement;
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");
  const language = (cn: string, en: string) => root.lang.startsWith("en") ? en : cn;
  const status = find("[data-mia-status]");
  const main = find<HTMLVideoElement>(".mia-main");
  const response = find<HTMLVideoElement>(".mia-response");
  const frame = find<HTMLImageElement>(".mia-frame");
  const play = find("[data-play-room]");
  const clean = find("[data-clean]");
  const follow = find(".mia-follow");
  const screen = find(".mia-screen");
  const feed = find(".mia-feed");
  const flights = find(".mia-flights");
  const fx = find(".mia-fx");
  const drawer = find(".mia-drawer");
  const input = find<HTMLInputElement>(".mia-compose input");
  const switches = Array.from(room.querySelectorAll<HTMLButtonElement>("[data-panel]"));
  const gifts = Array.from(room.querySelectorAll<HTMLButtonElement>("[data-gift]"));
  const auto = find(".mia-auto");
  const mine = find<HTMLButtonElement>(".mia-mine");
  const likes = find("[data-mia-likes]");
  const viewers = find("[data-viewers]");
  let trigger: HTMLElement | null = null;
  let running = false, reacting = false, composing = false;
  let combo = 0, likeCount = 538000, tick = 0, lane = 0;
  let lastGift: HTMLButtonElement | null = null;
  let interval = 0, receiptTimer = 0, responseTimer = 0, prepareTimer = 0, flightTimer = 0;
  let generation = 0;
  let panel = "";

  // Leave the moving base shot on screen until the second clip has decoded.
  // The outgoing pose matches the chin-on-hands shot 200 frames into the loop.
  function endReaction() {
    clearTimeout(responseTimer);
    clearTimeout(prepareTimer);
    response.pause();
    reacting = false;
    room.removeAttribute("data-reacting");
    if (running && !document.hidden && room.open && main.paused) start(main);
  }
  function start(video: HTMLVideoElement) {
    const session = generation;
    video.muted = true;
    if (!video.hasAttribute("src") || video.error) video.src = video.dataset.file!;
    video.play().catch(() => {
      if (generation !== session || !room.open || !running || document.hidden) return;
      if (video === response) endReaction();
      else if (!room.hasAttribute("data-reacting")) setRunning(false);
    });
  }
  function setRunning(value: boolean) {
    running = value;
    generation++;
    room.toggleAttribute("data-paused", !value);
    if (!value || document.hidden || !room.open) {
      main.pause();
      response.pause();
      clearTimeout(responseTimer);
      if (!room.hasAttribute("data-reacting")) reacting = false;
    } else {
      start(reacting ? response : main);
    }
  }
  function react() {
    if (!running || document.hidden || reacting) return;
    reacting = true;
    if (response.readyState) response.currentTime = 0;
    start(response);
    responseTimer = window.setTimeout(endReaction, 4500);
  }
  response.addEventListener("playing", () => {
    if (!room.open || !reacting || !running || document.hidden) {
      response.pause();
      return;
    }
    clearTimeout(responseTimer);
    if (room.hasAttribute("data-reacting")) return;
    room.setAttribute("data-reacting", "");
    main.pause();
    prepareTimer = window.setTimeout(() => {
      // On hosts without byte ranges, seeking would return to frame zero.
      const target = 200 / 24;
      for (let i = 0; i < main.seekable.length; i++) {
        if (main.seekable.start(i) <= target && main.seekable.end(i) >= target) {
          main.currentTime = target;
          break;
        }
      }
    }, 200);
  });
  response.addEventListener("waiting", () => {
    if (running && room.hasAttribute("data-reacting")) {
      clearTimeout(responseTimer);
      responseTimer = window.setTimeout(endReaction, 1600);
    }
  });
  response.addEventListener("ended", endReaction);
  response.addEventListener("error", () => { if (reacting) endReaction() });
  main.addEventListener("error", () => {
    if (room.open && !reacting) setRunning(false);
  });
  play.addEventListener("click", () => setRunning(!running));
  clean.addEventListener("click", () => {
    showPanel("");
    clean.setAttribute("aria-pressed", String(room.toggleAttribute("data-cleaned")));
  });
  document.addEventListener("visibilitychange", () => {
    if (room.open) setRunning(running);
  });
  reduced.addEventListener("change", () => {
    if (room.open && reduced.matches) setRunning(false);
  });

  const audience = [
    ["草莓奶盖", "Strawberry", "生日快乐呀 Mia！", "Happy birthday, Mia!", "#ffe995"],
    ["月亮邮差", "Moon Mail", "新的一岁天天开心", "A year full of joy!", "#afdeff"],
    ["桃桃乌龙", "Peach Tea", "这头粉色也太好看了", "Love the pink hair!", "#ffb9d6"],
    ["小熊软糖", "Gummy Bear", "点亮粉丝灯牌 ✦", "Light up the room ✦", "#eed0ff"],
    ["银河漫游", "Orbit", "生日快乐！！！", "Happy birthday!!!", "#ffdd8f"],
    ["奶油泡芙", "Cream Puff", "许个愿吧", "Make a wish!", "#9de8ff"],
    ["星河入梦", "Starry", "主播好漂亮啊", "So pretty!", "#98ffcf"],
    ["Mia的猫", "Mia’s Cat", "来啦来啦 ♡", "I’m here ♡", "#ebc8ff"],
    ["一颗青梅", "Plum", "今天吃什么蛋糕？", "What’s the cake?", "#c7f39b"],
    ["晚风", "Breeze", "赶上啦！", "Made it!", "#ffbfaa"],
    ["柠檬汽水", "Lemon", "Mia 笑得好甜", "That smile!", "#ffe995"],
    ["芝士小狗", "Puppy", "陪你过生日啦～", "Here to celebrate!", "#ffcfed"]
  ];
  const messages = [
    ["Mia 生日快乐～", "Happy birthday, Mia!"], ["生日快乐！", "Happy birthday!"],
    ["好喜欢今天的妆", "Love the makeup!"], ["要一直开心呀", "Keep smiling!"],
    ["愿望都实现 ✦", "Wish you the best ✦"], ["蛋糕来啦！", "Cake time!"],
    ["(≧▽≦)", "(≧▽≦)"], ["来了来了", "Just in time!"],
  ];
  function chat(text: string, person?: string[]) {
    const line = document.createElement("div");
    line.className = person ? "mia-line" : "mia-line own";
    line.setAttribute("role", "listitem");
    const name = document.createElement("b");
    name.textContent = person ? language(person[0], person[1]) : language("我", "Me");
    name.style.setProperty("--speaker", person ? person[4] : "#ffe89e");
    line.append(name, document.createTextNode(text));
    const full = feed.childElementCount >= 7;
    feed.append(line);
    while (feed.childElementCount > 7) feed.firstElementChild?.remove();
    if (full && !reduced.matches && typeof line.animate === "function") {
      for (const row of feed.children) {
        row.animate([{transform:"translateY(2.3em)", opacity:row === line ? 0 : 1},
          {transform:"none", opacity:1}], {duration:245, easing:"ease-out"});
      }
    }
  }
  function crowd(index: number) {
    const person = audience[index % audience.length];
    const msg = index < audience.length || Math.random() < .43
      ? person.slice(2) : messages[Math.floor(Math.random() * messages.length)];
    chat(language(msg[0], msg[1]), person);
  }
  function giftNotice(index: number) {
    const person = audience[(index + 3) % audience.length];
    const gift = gifts[(index + 2) % gifts.length];
    const name = document.createElement("b");
    name.textContent = language(person[0], person[1]);
    auto.querySelector("use")!.setAttribute("href", "#mia-" + gift.dataset.gift);
    auto.querySelector("span")!.replaceChildren(name, language("送出 ", "Sent ") + gift.textContent!.trim() + " ×" + (index % 5 + 1));
  }

  // Bound both long-lived messages and transient effects, even on rapid taps.
  function temporary(layer: HTMLElement, el: HTMLElement, max: number) {
    layer.append(el);
    while (layer.childElementCount > max) layer.firstElementChild?.remove();
    el.addEventListener("animationend", ev => { if (ev.target === el) el.remove() });
  }
  function icon(id: string) {
    const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
    const use = document.createElementNS(svg.namespaceURI, "use");
    use.setAttribute("href", "#mia-" + id);
    svg.append(use);
    return svg;
  }
  function heart(user = false) {
    if (reduced.matches) return;
    const el = document.createElement("i");
    el.className = user ? "mia-bubble big" : "mia-bubble";
    el.style.setProperty("--drift", (Math.random() * 8 - 8) + "cqw");
    el.style.setProperty("--angle", (Math.random() * 46 - 23) + "deg");
    el.append(icon("heart"));
    if (user) el.append("+1");
    temporary(fx, el, 14);
  }
  function like() {
    likes.textContent = (++likeCount).toLocaleString("en-US");
    status.textContent = language("点赞 ", "Liked ") + likes.textContent;
    heart(true);
  }
  find(".mia-love").addEventListener("click", like);
  screen.addEventListener("click", e => {
    if (!panel && !room.hasAttribute("data-cleaned") && !(e.target as Element).closest("button")) like();
  });
  follow.addEventListener("click", () => {
    const on = follow.getAttribute("aria-pressed") !== "true";
    follow.setAttribute("aria-pressed", String(on));
    if (on) heart(true);
    status.textContent = on ? language("已模拟关注 MiaMia", "Following MiaMia in this simulation") :
      language("已取消模拟关注", "Unfollowed MiaMia");
  });

  function showPanel(id: string, focus = false) {
    panel = id;
    drawer.hidden = !id;
    for (const control of switches) {
      const open = id === control.dataset.panel;
      control.setAttribute("aria-expanded", String(open));
      const picks = find("#" + control.getAttribute("aria-controls"));
      picks.hidden = !open;
      if (open && focus) picks.querySelector("button")?.focus({preventScroll:true});
    }
  }
  switches.forEach(btn => btn.addEventListener("click", ev => {
    showPanel(panel === btn.dataset.panel ? "" : btn.dataset.panel!, !ev.detail);
  }));
  room.addEventListener("click", e => {
    if (panel && !(e.target as Element).closest("[data-panel],.mia-drawer")) showPanel("");
  });
  input.addEventListener("focus", () => showPanel(""));
  function send(value: string) {
    const text = value.trim().slice(0, 48);
    showPanel("");
    if (!text) {
      input.focus({preventScroll:true});
      return;
    }
    chat(text);
    status.textContent = language("已发送弹幕 ", "Comment sent ") + text;
    const flight = document.createElement("div");
    flight.className = "mia-flight";
    flight.textContent = text;
    flight.style.setProperty("--lane", ["23%", "58%", "13%"][lane++ % 3]);
    flight.style.setProperty("--time", (5.3 + text.length * .083) + "s");
    temporary(flights, flight, reduced.matches ? 1 : 3);
    if (reduced.matches) {
      clearTimeout(flightTimer);
      flightTimer = window.setTimeout(() => flight.remove(), 3400);
    }
  }
  input.addEventListener("compositionstart", () => composing = true);
  input.addEventListener("compositionend", () => composing = false);
  find(".mia-compose").addEventListener("submit", e => {
    e.preventDefault();
    if (composing) return;
    send(input.value);
    input.value = "";
  });
  room.querySelectorAll<HTMLButtonElement>("[data-wish]").forEach(btn =>
    btn.addEventListener("click", () => send(btn.textContent!)));
  room.querySelectorAll<HTMLButtonElement>("[data-emote]").forEach(btn =>
    btn.addEventListener("click", () => {
      const from = input.selectionStart ?? input.value.length;
      const to = input.selectionEnd ?? from;
      const mark = btn.textContent!;
      if (input.value.length - (to - from) + mark.length <= input.maxLength)
        input.setRangeText(mark, from, to, "end");
      showPanel("");
      input.focus({preventScroll:true});
    }));

  function giftBurst(gift: HTMLButtonElement) {
    if (reduced.matches) return;
    fx.querySelector(".mia-present")?.remove();
    const el = document.createElement("div");
    el.className = "mia-present";
    el.append(icon(gift.dataset.gift!));
    for (let n = 0; n < 8; n++) {
      const star = document.createElement("i");
      star.style.setProperty("--ray", n * 45 + "deg");
      el.append(star);
    }
    temporary(fx, el, 14);
  }
  function give(gift: HTMLButtonElement) {
    showPanel("");
    combo = lastGift === gift ? combo + 1 : 1;
    lastGift = gift;
    const name = gift.textContent!.trim();
    const label = language("我送出", "I sent");
    const who = document.createElement("b");
    who.textContent = label;
    mine.hidden = false;
    mine.querySelector("use")!.setAttribute("href", "#mia-" + gift.dataset.gift);
    find(".mia-receipt").replaceChildren(who, name);
    find(".mia-mine strong").textContent = "×" + combo;
    status.textContent = label + " " + name + " ×" + combo;
    clearTimeout(receiptTimer);
    receiptTimer = window.setTimeout(() => {
      mine.hidden = true;
      lastGift = null;
    }, 6650);
    giftBurst(gift);
    heart();
    react();
  }
  gifts.forEach(btn => btn.addEventListener("click", () => give(btn)));
  mine.addEventListener("click", () => { if (lastGift) give(lastGift) });

  function animateAudience() {
    if (document.hidden || !running || reduced.matches || room.hasAttribute("data-cleaned")) return;
    if (++tick % 3 === 0) {
      crowd(tick / 3 + 6);
      viewers.textContent = (2143 + Math.floor(Math.random() * 12)).toLocaleString("en-US");
    }
    if (tick % 8 === 0) giftNotice(tick / 8);
    heart();
  }
  function fitViewport() {
    if (!room.open) return;
    const viewport = window.visualViewport;
    const height = viewport?.height ?? window.innerHeight;
    room.style.setProperty("--room-h", Math.round(height) + "px");
    room.style.top = (viewport?.offsetTop || 0) + "px";
    room.toggleAttribute("data-short", height < 510);
    room.toggleAttribute("data-wide", height < 545 && window.innerWidth >= Math.max(500, height * 1.55));
    room.toggleAttribute("data-split", height < 278 && window.innerWidth >= 550);
  }
  function openRoom() {
    if (room.open) return;
    root.setAttribute("data-mia-open", "");
    if (typeof room.showModal === "function") room.showModal();
    else room.setAttribute("open", "");
    fitViewport();
    window.visualViewport?.addEventListener("resize", fitViewport);
    window.visualViewport?.addEventListener("scroll", fitViewport);
    window.addEventListener("resize", fitViewport);
    if (!frame.hasAttribute("src")) frame.src = frame.dataset.file!;
    if (!main.poster) main.poster = main.dataset.still!;
    if (main.readyState) main.currentTime = 0;
    likeCount = 538000;
    likes.textContent = "538,000";
    viewers.textContent = "2,143";
    tick = lane = 0;
    for (let i = 0; i < 7; i++) crowd(i);
    giftNotice(0);
    interval = window.setInterval(animateAudience, 730);
    const save = (navigator as Navigator & {connection?: {saveData?:boolean}}).connection?.saveData;
    setRunning(!reduced.matches && !save);
  }
  function dismiss() {
    if (!room.open) return;
    setRunning(false);
    endReaction();
    window.visualViewport?.removeEventListener("resize", fitViewport);
    window.visualViewport?.removeEventListener("scroll", fitViewport);
    window.removeEventListener("resize", fitViewport);
    clearInterval(interval);
    clearTimeout(receiptTimer);
    clearTimeout(flightTimer);
    showPanel("");
    if (typeof room.close === "function") room.close();
    else room.removeAttribute("open");
    root.removeAttribute("data-mia-open");
    room.removeAttribute("data-cleaned");
    clean.setAttribute("aria-pressed", "false");
    follow.setAttribute("aria-pressed", "false");
    input.value = "";
    composing = false;
    mine.hidden = true;
    lastGift = null;
    status.textContent = "";
    feed.replaceChildren();
    flights.replaceChildren();
    fx.replaceChildren();
    const focus = trigger ?? document.querySelector<HTMLElement>(".mia-entry");
    // Fragment navigation can reset focus after the popstate event.
    requestAnimationFrame(() => {
      if (!room.open && document.hasFocus()) focus?.focus({preventScroll:true});
    });
  }

  // An in-page visit owns one history entry. A shared link must also have
  // a local exit, even when there is no preceding portfolio history entry.
  const hash = "#" + room.id;
  let ownsEntry = false;
  document.querySelectorAll<HTMLElement>("[data-enter-mia]").forEach(link => {
    link.addEventListener("click", event => {
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey || event.altKey) return;
      event.preventDefault();
      trigger = link;
      ownsEntry = true;
      history.pushState({mia:true}, "", hash);
      openRoom();
    });
  });
  function leave() {
    if (ownsEntry && history.state?.mia && location.hash === hash) {
      history.back();
    } else {
      history.replaceState(history.state, "", location.pathname + location.search);
      dismiss();
    }
  }
  find("[data-close]").addEventListener("click", leave);
  room.addEventListener("cancel", e => {
    e.preventDefault();
    if (!panel) leave();
    else {
      const button = switches.find(b => b.dataset.panel === panel);
      showPanel("");
      button?.focus({preventScroll:true});
    }
  });
  function navigate() {
    if (location.hash === hash) openRoom();
    else dismiss();
  }
  window.addEventListener("popstate", navigate);
  window.addEventListener("hashchange", navigate);
  window.addEventListener("pagehide", dismiss);
  window.addEventListener("pageshow", navigate);
  navigate();
}

const stream = document.querySelector<HTMLDialogElement>("[data-mia-room]");
if (stream) setupRoom(stream);
export {};
