"use strict";

const byId = (id) => document.getElementById(id);
const cover = byId("cover");
const open = byId("open");
const letter = byId("letter");
const album = byId("album");
const final = byId("final");
const spread = byId("spread");
const previous = byId("previous");
const next = byId("next");
const viewer = byId("viewer");
const fullPhoto = byId("full-photo");
const motion = matchMedia("(prefers-reduced-motion: reduce)");
const photos = window.giftPhotos || [];
const spreads = [];
for (let index = 0; index < photos.length; index += 2) {
  spreads.push(photos.slice(index, index + 2));
}
const warmed = new Set();
let page = 0;
let transitionTimer;
let turning = false;
let photoTrigger;
let gesture;
let suppressClickUntil = 0;

function loadArt(container) {
  for (const image of container.querySelectorAll("img[data-src]")) {
    image.src = image.dataset.src;
    delete image.dataset.src;
  }
}

function show(panel, focusTarget) {
  for (const section of [cover, letter, album, final, byId("trail"), byId("together")]) section.hidden = section !== panel;
  loadArt(panel);
  byId(focusTarget).focus({preventScroll: true});
  window.scrollTo(0, 0);
}

function showLetter() {
  byId("album-open").hidden = !photos.length;
  byId("no-photos").hidden = !!photos.length;
  show(letter, "letter-title");
}

const decode = (image) => image.decode().catch(() => {});
function preload(src) {
  const image = new Image();
  image.src = src;
  return decode(image).then(() => image.naturalWidth > 0);
}
open.addEventListener("click", showLetter);

function warm(index) {
  for (const photo of spreads[index] || []) {
    if (warmed.has(photo.thumb)) continue;
    warmed.add(photo.thumb);
    preload(photo.thumb);
  }
}

function ornament(src, className) {
  const image = new Image();
  image.src = src;
  image.alt = "";
  image.className = className;
  return image;
}

function viewPhoto(photo, button, alt) {
  photoTrigger = button;
  fullPhoto.alt = alt;
  fullPhoto.src = photo.full;
  const caption = byId("caption");
  caption.textContent = photo.caption || "";
  caption.hidden = !photo.caption;
  viewer.showModal();
  document.body.style.overflow = "hidden";
}

function renderSpread() {
  const layout = document.createElement("div");
  layout.className = "layout turn-in";
  if (spreads[page].length === 1) layout.classList.add("single");

  for (const layer of ["vellum", "ribbon"]) {
    const decoration = document.createElement("div");
    decoration.className = layer;
    decoration.setAttribute("aria-hidden", "true");
    layout.append(decoration);
  }
  spreads[page].forEach((photo, position) => {
    const print = document.createElement("figure");
    print.className = position ? "print secondary" : "print";
    const button = document.createElement("button");
    const alt = photo.alt || `Совместное фото ${page * 2 + position + 1}`;
    button.setAttribute("aria-label", `Открыть целиком: ${alt}`);
    const image = ornament(photo.thumb, "");
    image.alt = alt;
    image.decoding = "async";
    button.append(image);
    button.addEventListener("click", () => {
      if (performance.now() > suppressClickUntil && !turning) viewPhoto(photo, button, alt);
    });
    print.append(button);
    if (photo.caption) {
      const caption = document.createElement("figcaption");
      caption.textContent = photo.caption;
      print.append(caption);
    }
    layout.append(print);
  });

  if (page === 0) layout.append(ornament("assets/dachshund.webp", "album-dog"));
  if (page === Math.max(0, spreads.length - 2)) {
    const pawprints = document.createElement("div");
    pawprints.className = "paws";
    pawprints.append(ornament("assets/paw.webp", ""), ornament("assets/paw.webp", ""));
    layout.append(pawprints, ornament("assets/wag.webp", "tail"));
  }

  spread.replaceChildren(layout);
  previous.disabled = page === 0;
  next.textContent = page === spreads.length - 1 ? "К последней странице →" : "Дальше →";
  byId("count").textContent = `${page + 1} / ${spreads.length}`;
  warm(page + 1);
  warm(page - 1);
}

function showFinal() {
  byId("final-back").hidden = !spreads.length;
  show(final, "final-title");
}

function turn(direction) {
  const target = page + direction;
  if (turning || target < 0 || target > spreads.length || viewer.open) return;
  turning = true;
  spread.style.setProperty("--turn", direction);
  spread.classList.add("flip-out");
  transitionTimer = setTimeout(() => {
    turning = false;
    spread.classList.remove("flip-out");
    if (target === spreads.length) {
      showFinal();
    } else {
      page = target;
      const goingPastFirst = page === 0 && document.activeElement === previous;
      renderSpread();
      if (goingPastFirst) next.focus({preventScroll: true});
    }
  }, motion.matches ? 0 : 245);
}

byId("album-open").addEventListener("click", () => {
  if (turning || !spreads.length) return;
  turning = true;
  letter.classList.add("put-aside");
  warm(0);
  transitionTimer = setTimeout(() => {
    turning = false;
    letter.classList.remove("put-aside");
    page = 0;
    renderSpread();
    show(album, "album-title");
  }, motion.matches ? 0 : 350);
});
byId("no-photos").addEventListener("click", showFinal);
previous.addEventListener("click", () => turn(-1));
next.addEventListener("click", () => turn(1));
byId("back-letter").addEventListener("click", () => {
  clearTimeout(transitionTimer);
  turning = false;
  spread.classList.remove("flip-out");
  showLetter();
});
byId("final-back").addEventListener("click", () => {
  renderSpread();
  show(album, "album-title");
});
byId("restart").addEventListener("click", () => {
  spread.replaceChildren();
  final.classList.remove("reacting");
  show(cover, "cover-title");
});

document.addEventListener("keydown", (event) => {
  if (album.hidden || viewer.open || event.altKey || event.ctrlKey || event.metaKey) return;
  if (event.key === "ArrowLeft" || event.key === "ArrowRight") {
    event.preventDefault();
    turn(event.key === "ArrowLeft" ? -1 : 1);
  }
});
spread.addEventListener("pointerdown", (event) => {
  if (event.pointerType === "touch" && event.isPrimary) {
    gesture = {x: event.clientX, y: event.clientY, id: event.pointerId};
  }
});
spread.addEventListener("pointercancel", () => { gesture = null; });
spread.addEventListener("pointerup", (event) => {
  if (!gesture || gesture.id !== event.pointerId) return;
  const dx = event.clientX - gesture.x;
  const dy = event.clientY - gesture.y;
  gesture = null;
  if (Math.abs(dx) > 42 && Math.abs(dx) > 1.4 * Math.abs(dy)) {
    suppressClickUntil = performance.now() + 380;
    turn(dx < 0 ? 1 : -1);
  }
});
byId("close-photo").addEventListener("click", () => viewer.close());
viewer.addEventListener("click", (event) => {
  if (event.target === viewer) viewer.close();
});
viewer.addEventListener("close", () => {
  document.body.style.overflow = "";
  fullPhoto.removeAttribute("src");
  photoTrigger?.focus({preventScroll: true});
});

let reactionTimer;
byId("heart").addEventListener("click", () => {
  clearTimeout(reactionTimer);
  final.classList.remove("reacting");
  void final.offsetWidth;
  final.classList.add("reacting");
  reactionTimer = setTimeout(() => final.classList.remove("reacting"), 1000);
});

// A three-round memory game. Leaving the page or replaying cancels its cue timers.
const trail = byId("trail");
const tracks = [...trail.querySelectorAll(".track")];
const flowers = [...trail.querySelectorAll(".bouquet i")];
const trailAction = byId("trail-action");
const trailHint = byId("trail-hint");
const trailMessage = byId("trail-message");
let route = [];
let step = 0;
let blooms = 0;
let phase = "ready";
let cueTimer;
let inkTimer;

function clearInk() {
  clearTimeout(inkTimer);
  tracks.forEach(track => track.classList.remove("marked","lit"));
}

function setTrailPhase(value) {
  phase = value;
  tracks.forEach(track => track.setAttribute("aria-disabled", String(value !== "repeat")));
  trailHint.hidden = value !== "repeat";
}

function newRoute() {
  route = [];
  for (let i = 0; i < blooms + 3; i++) {
    const choices = tracks.map((_, n) => n).filter(n => n !== route.at(-1));
    route.push(choices[Math.floor(Math.random() * choices.length)]);
  }
  byId("trail-round").textContent = `Дорожка ${blooms + 1} из 3`;
}

function resetTrail() {
  clearTimeout(cueTimer);
  clearInk();
  blooms = 0;
  flowers.forEach(flower => flower.classList.remove("picked"));
  trail.classList.remove("won");
  trail.querySelector(".bouquet").setAttribute("aria-label","Букет пока пуст");
  byId("trail-title").textContent = "Следом за лапками";
  byId("trail-board").hidden = false;
  byId("together-open").hidden = true;
  trailAction.textContent = "Показать дорожку";
  trailAction.disabled = false;
  trailMessage.textContent = "Запомни, где появятся следы, и коснись их в том же порядке. За каждую дорожку распустится пион.";
  newRoute();
  setTrailPhase("ready");
}

function playTrail() {
  clearTimeout(cueTimer);
  clearInk();
  step = 0;
  setTrailPhase("watch");
  trailAction.disabled = true;
  trailMessage.textContent = "Смотри, куда ступает такса…";
  function cue(index) {
    if (index === route.length) {
      setTrailPhase("repeat");
      trailMessage.textContent = "Теперь твоя очередь. Повтори дорожку.";
      trailAction.disabled = false;
      trailAction.textContent = "Показать ещё раз";
      return;
    }
    const pad = tracks[route[index]];
    pad.classList.add("lit");
    trailMessage.textContent = `Шаг ${index + 1} · След ${route[index] + 1}`;
    cueTimer = setTimeout(() => {
      pad.classList.remove("lit");
      cueTimer = setTimeout(() => cue(index + 1), 230);
    }, 750);
  }
  cue(0);
}

tracks.forEach((pad, index) => pad.addEventListener("click", () => {
  if (phase !== "repeat") return;
  clearInk();
  if (index !== route[step]) {
    step = 0;
    trailMessage.textContent = "Попробуй с первого следа. Дорожку можно подсмотреть.";
    return;
  }
  pad.classList.add("marked");
  inkTimer = setTimeout(clearInk, 250);
  step++;
  if (step < route.length) {
    trailMessage.textContent = `Верно · ${step} из ${route.length}`;
    return;
  }
  flowers[blooms++].classList.add("picked");
  trail.querySelector(".bouquet").setAttribute("aria-label",`В букете пионов: ${blooms}`);
  if (blooms === flowers.length) {
    setTrailPhase("won");
    trail.classList.add("won");
    byId("trail-board").hidden = true;
    byId("together-open").hidden = false;
    byId("trail-round").textContent = "06.12 · Два года вместе";
    byId("trail-title").textContent = "Пионы для тебя";
    trailMessage.textContent = "Я тебя очень сильно люблю!";
    trailAction.textContent = "Сыграть ещё раз";
    byId("trail-title").focus();
  } else {
    setTrailPhase("next");
    trailMessage.textContent = blooms === 1 ? "Первый пион раскрылся!" : "В букете уже два пиона.";
    trailAction.textContent = "Следующая дорожка";
    trailAction.focus({preventScroll:true});
  }
}));
trailAction.addEventListener("click", () => {
  if (phase === "won") resetTrail();
  if (phase === "next") newRoute();
  playTrail();
});
trailHint.addEventListener("click", () => {
  trailMessage.textContent = "Нажимай по порядку: " + route.slice(step).map(n => n+1).join(" → ");
});
byId("trail-open").addEventListener("click", () => {
  resetTrail();
  show(trail,"trail-title");
});
byId("trail-exit").addEventListener("click", () => {
  clearTimeout(cueTimer);
  clearInk();
  setTrailPhase("ready");
  show(final,"trail-open");
});

const together = byId("together");
const togetherAction = byId("together-action");
const togetherMessage = byId("together-message");
const togetherMusic = byId("together-music");
const togetherMusicPlayer = byId("together-music-player");
const togetherMusicVideo = byId("together-music-video");

function closeTogetherMusic() {
  togetherMusicVideo.replaceChildren();
  togetherMusicPlayer.hidden = true;
  togetherMusic.setAttribute("aria-expanded", "false");
  togetherMusic.textContent = "♫ Включить Careless Whisper";
}

function resetTogether() {
  closeTogetherMusic();
  togetherMusic.hidden = true;
  together.dataset.scene = "apart";
  togetherMessage.textContent = "Позови её, чтобы встретиться посреди открытки.";
  togetherAction.textContent = "Позвать друг друга";
}

byId("together-open").addEventListener("click", () => {
  resetTogether();
  show(together,"together-title");
});

togetherAction.addEventListener("click", () => {
  switch (together.dataset.scene) {
    case "apart":
      together.dataset.scene = "near";
      togetherMessage.textContent = "Вы встретились. Сделай последний маленький шаг.";
      togetherAction.textContent = "Поцеловаться";
      break;
    case "near":
      together.dataset.scene = "kiss";
      togetherMessage.textContent = "Я тебя очень сильно люблю!";
      togetherAction.textContent = "Ещё раз";
      togetherMusic.hidden = false;
      break;
    default:
      resetTogether();
  }
});

togetherMusic.addEventListener("click", () => {
  if (!togetherMusicPlayer.hidden) {
    closeTogetherMusic();
    return;
  }
  const video = document.createElement("iframe");
  video.title = "George Michael — Careless Whisper, вступление";
  video.allow = "autoplay; encrypted-media; picture-in-picture; fullscreen";
  video.referrerPolicy = "strict-origin-when-cross-origin";
  video.src = "https://www.youtube-nocookie.com/embed/izGwDsrQ1eQ?autoplay=1&start=1&end=23&playsinline=1";
  togetherMusicVideo.append(video);
  togetherMusicPlayer.hidden = false;
  togetherMusic.setAttribute("aria-expanded", "true");
  togetherMusic.textContent = "Остановить музыку";
});

byId("together-back").addEventListener("click", () => {
  resetTogether();
  show(trail,"together-open");
});
