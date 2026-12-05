/* ==========================================================================
   THE RISE 2026 — /rise
   Follows rise/DESIGN.md. Loaded as a module after /assets/js/main.js,
   which owns the shared header, mobile menu, Lenis and the js-ready stamp.

   What this file does:
   THE HERO (initHero)
     1. The letters hold the cover image at rest. The first scroll starts
        the whole film from 0:00, silent, and fades the cover out. It plays
        once and rests whenever the hero is out of view.
     2. Lays out the cover: RISE knocked out of Ballroom black, the arc,
        THE, and the measurements the CSS needs.
     3. Load: the letters stand from first paint; the arc draws, then the
        words appear.
     4. Scroll: scales the letters open from the centre of the I.
     5. One button. "Watch with sound" starts the film with sound and
        scrolls to the open letters; while the film plays it turns the
        sound on and off.
   SECTIONS 2 TO 8 (initSections, lower in this file)
     6. Draws the speakers, the awards, the gallery slots and every photo
        slot from rise-data.js.
     7. Adds the movement: prologue lines, counters, the evening's sideways
        travel, card tilt, award cards, the gallery ring and its full-size
        view, the rising arc at the Close.

   Without this file the hero, the Prologue, the numbers, the four
   movements and the Close are complete and readable. The speakers, the
   awards and the gallery are drawn here, so they need it. Only transform
   and opacity are animated. GSAP supplies timing and ScrollTrigger the
   scroll position; no other library is used.
   ========================================================================== */

import {
  FILM,
  PHOTOS,
  PHOTO_FOLDERS,
  SPEAKERS,
  AWARDS,
  GALLERY,
  GALLERY_SIZE,
  PLACEHOLDER_LABELS,
  CONTROL_NAMES,
} from "/rise/rise-data.js";

const html = document.documentElement;

/* If anything below throws, show everything instead of leaving it hidden. */
function failsafe() {
  html.classList.add("rise-failsafe");
}

try {
  initHero();
} catch (err) {
  failsafe();
  console.error("[rise] hero failed to start", err);
}

function initHero() {
  const hero = document.querySelector("[data-rise-hero]");
  if (!hero) return;

  const stage = hero.querySelector("[data-rise-stage]");
  const video = hero.querySelector("[data-rise-video]");
  const cover = hero.querySelector("[data-rise-cover]");
  const zoomGroups = [...cover.querySelectorAll("[data-rise-zoom]")];
  const arcGroup = cover.querySelector("[data-rise-arc]");
  const arcZoom = arcGroup.parentNode; // the zoom group that holds the arc
  const theGroup = cover.querySelector("[data-rise-the]");
  const copyEls = [...hero.querySelectorAll("[data-rise-copy]")];
  const actions = hero.querySelector("[data-rise-actions]");
  const cueText = hero.querySelector(".rise-hero__cue span");
  const soundBtn = hero.querySelector("[data-rise-sound]");
  const soundLabel = soundBtn.querySelector("span");
  const header = document.querySelector(".site-header");
  const prologue = document.querySelector("[data-rise-prologue]");

  /* ------------------------------------------------------------------------
     Modes
     lite:   reduced motion or Save-Data. No pin, no scale, and the film
             never starts by itself: the cover stays until the button
             is pressed.
     static: no pin and no scale. Lite, a very short viewport, or GSAP
             failed to load.
     ------------------------------------------------------------------------ */
  const connection =
    navigator.connection || navigator.mozConnection || navigator.webkitConnection;
  const saveData = !!(connection && connection.saveData);
  const reducedMotion = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const lite = reducedMotion || saveData;
  const hasMotion = !!(window.gsap && window.ScrollTrigger);
  const desktopQuery = window.matchMedia(
    "(min-width: 1100px) and (min-aspect-ratio: 6/5)"
  );
  const SHORT_VIEWPORT = 540; // below this height the hero cannot pin

  html.classList.toggle("rise-lite", lite);

  const isStatic = () => lite || !hasMotion || window.innerHeight < SHORT_VIEWPORT;

  /* DESIGN.md section 5 */
  const EASE_OUT = cubicBezier(0.23, 1, 0.32, 1);
  const EASE_IN_OUT = cubicBezier(0.77, 0, 0.175, 1);
  const ZOOM_END = 0.85;      // the zoom uses the first 85% of the pin
  const OPEN_AT = 0.9;        // where "Watch with sound" scrolls to: the letters fully open
  const LANDING = 0.05;       // scrolling back up, the first 5% of the pin is the landing state
  const COVER_FADE = 600;     // ms, the cover's fade in rise.css
  const COPY_FADE_END = 0.12; // the words are gone after the first 12%
  const GLOW_FADE_END = 0.3;  // the arc and its glow are gone after 30%

  const layoutState = { ox: 0, oy: 0, maxScale: 1, progress: 0 };
  const state = {
    loading: false,  // the film has been asked for
    rolling: false,  // the film is meant to be playing (scroll or the button)
    started: false,  // it has begun to play at least once
    revealed: false, // the cover has given way to the film
    ended: false,    // it has played through
    landed: false,   // the page is back at its landing state: cover, film held
  };
  /* The film is in front of the visitor: the button is the sound toggle */
  const isLive = () => state.started && !state.ended && !state.landed;
  let choice = null; // the FILM entry in use
  let scrollTrigger = null;
  let coverTrigger = null;
  let travel = null; // the scroll to the open letters, while it runs

  /* The film rests whenever nobody can see it: the stage has left the
     screen, or the Prologue has slid over all of it. It picks up from the
     same moment when the hero is back. */
  const away = { offscreen: false, covered: false };
  const isAway = () => away.offscreen || away.covered;
  function syncAway() {
    if (isAway()) {
      if (!video.paused) video.pause();
    } else {
      tryStart();
    }
  }

  /* ------------------------------------------------------------------------
     1. The film. At rest the letters hold the cover image and nothing of
     the film has been fetched. The first scroll starts the whole film from
     0:00, silent, underneath; once its picture is up the cover fades out
     over 600 ms. If the film is not ready yet the cover stays until it is.
     Whenever the visitor scrolls back up to the landing state the cover
     fades back in (600 ms) and the film is held where it was; scrolling
     down again picks it up from there. The film plays once. When it ends
     (its last frames are black) the letters take the cover back.
     ------------------------------------------------------------------------ */
  function pickFilm() {
    if (saveData) return FILM.find((f) => f.id === "mobile") || FILM[0];
    const width = window.innerWidth;
    return FILM.find((f) => f.maxWidth == null || width <= f.maxWidth) || FILM[FILM.length - 1];
  }

  function play() {
    const attempt = video.play();
    if (!attempt || !attempt.catch) return;
    attempt.catch((err) => {
      if (err && err.name === "AbortError") return; // it was told to rest meanwhile
      // Sound needs a press the browser recognises: carry on silently and
      // leave the button offering "Sound on"
      if (!video.muted) {
        video.muted = true;
        play();
      }
      // Refused even silent: the cover stays and the button still starts it
    });
  }

  function startLoading() {
    if (state.loading) return;
    state.loading = true;
    video.preload = "auto";
    video.src = choice.src;
    video.load();
  }

  /* The cover gives way, but only once the film's picture is on screen
     (it opens on a moment of black), so the letters never show a blank. */
  function reveal() {
    if (state.revealed) return;
    state.revealed = true;
    html.classList.add("rise-rolling");
    window.setTimeout(() => {
      if (state.revealed) html.classList.add("rise-rolled");
    }, COVER_FADE + 100);
  }

  function conceal() {
    state.revealed = false;
    html.classList.remove("rise-rolling", "rise-rolled");
  }

  let watching = false; // waiting for the film's picture
  function revealWhenPictureShows() {
    if (state.revealed || watching) return;
    watching = true;
    const opensAt = choice.opensAt || 0;
    const check = (time) => {
      if (state.revealed || state.ended || state.landed || !state.rolling) {
        watching = false;
        return true;
      }
      if (time < opensAt) return false;
      watching = false;
      reveal();
      return true;
    };
    if (video.requestVideoFrameCallback) {
      const onFrame = (now, frame) => {
        if (!check(frame.mediaTime)) video.requestVideoFrameCallback(onFrame);
      };
      video.requestVideoFrameCallback(onFrame);
    } else {
      const onTime = () => {
        if (check(video.currentTime)) video.removeEventListener("timeupdate", onTime);
      };
      video.addEventListener("timeupdate", onTime);
    }
  }

  /* Play the film if it is meant to be playing and somebody can see it.
     Called whenever either may have become true. */
  function tryStart() {
    if (!state.rolling || state.ended || state.landed) return;
    if (isAway()) return;             // it starts, or picks up, on their return
    startLoading();
    if (video.readyState < 3) return; // not enough has arrived: "canplay" calls again
    if (video.paused) play();
    revealWhenPictureShows();
  }

  /* Back at the landing state (the letters closed, or all but): it looks
     as it did on arrival. The cover fades back in over the film, and when
     the fade is over the film is held where it is. */
  let landTimer = 0;
  function land() {
    if (state.landed || !state.rolling) return;
    state.landed = true;
    conceal();
    html.classList.remove("rise-watch");
    syncButton();
    landTimer = window.setTimeout(() => {
      if (state.landed && !video.paused) video.pause();
    }, COVER_FADE);
  }

  /* The visitor scrolls down: the film starts, or picks up where it was
     held, and the cover fades out again. */
  function leaveLanding() {
    window.clearTimeout(landTimer);
    state.landed = false;
    state.rolling = true;
    syncButton();
    tryStart();
  }

  let lastY = window.scrollY;
  function onPageScroll() {
    const y = window.scrollY;
    const down = y > lastY;
    const up = y < lastY;
    lastY = y;
    if (down && y > 0) {
      if (!state.rolling || state.landed) leaveLanding();
    } else if (up && y <= landingLimit()) {
      land();
    }
  }

  /* How far down the page still counts as the landing state: the first
     few percent of the pin, where the letters are all but closed. */
  function landingLimit() {
    if (!scrollTrigger) return 2;
    return scrollTrigger.start + LANDING * (scrollTrigger.end - scrollTrigger.start);
  }

  /* The one button. Before the film has started (and again after it has
     ended) it starts the film from 0:00 with sound and opens the letters.
     While the film plays it turns the sound on and off where it is. */
  function onSoundButton() {
    if (isLive()) {
      video.muted = !video.muted;
      return;
    }
    window.clearTimeout(landTimer);
    state.landed = false;
    state.rolling = true;
    state.ended = false;
    startLoading();
    video.muted = false;
    if (video.currentTime > 0) video.currentTime = 0;
    play(); // inside the press itself, so the browser allows sound
    revealWhenPictureShows();
    openUp();
  }

  /* What the button says: its three wordings are in index.html. */
  function syncButton() {
    const mode = !isLive() ? "idle" : video.muted ? "muted" : "on";
    if (soundBtn.dataset.sound === mode) return;
    soundBtn.dataset.sound = mode;
    soundLabel.textContent = soundBtn.getAttribute(`data-label-${mode}`);
    relayout(); // the scroll cue keeps clear of the button
  }

  function stopTravel() {
    if (travel) travel.kill();
    travel = null;
  }

  /* Bring the film to full view: scroll to where the letters have opened
     past the screen edges. Where the hero does not pin (reduced motion,
     Save-Data, a very short screen) the cover and the words fade away
     instead and the film is seen whole in its frame. */
  function openUp() {
    if (isStatic() || !scrollTrigger) {
      html.classList.add("rise-watch");
      return;
    }
    const y = scrollTrigger.start + OPEN_AT * (scrollTrigger.end - scrollTrigger.start);
    const at = { y: window.scrollY };
    if (at.y >= y - 1) return; // already open
    stopTravel();
    travel = window.gsap.to(at, {
      y,
      duration: 1.4,
      ease: EASE_IN_OUT,
      onUpdate: () => window.scrollTo({ top: at.y, behavior: "instant" }),
      onComplete: () => {
        travel = null;
      },
    });
  }

  function setUpFilm() {
    choice = pickFilm();
    video.loop = false;

    video.addEventListener("canplay", tryStart);
    video.addEventListener("playing", () => {
      state.started = true;
      syncButton();
    });
    video.addEventListener("volumechange", syncButton);
    video.addEventListener("ended", () => {
      // Played through. The film holds its last frame, which is black, so
      // the letters take the cover back; the button starts it again.
      state.ended = true;
      conceal();
      html.classList.remove("rise-watch");
      syncButton();
    });
    // The film could not be fetched: the cover stays, the button tries again
    video.addEventListener("error", () => {
      state.loading = false;
      state.rolling = false;
      state.started = false;
      conceal();
      html.classList.remove("rise-watch");
      syncButton();
    });
    soundBtn.addEventListener("click", onSoundButton);

    if (!lite) {
      // Nothing of the film is fetched until the visitor engages: the
      // first touch or wheel asks for it, the first scroll starts it
      const engage = () => {
        if (!isAway()) startLoading();
      };
      ["touchstart", "wheel"].forEach((type) =>
        window.addEventListener(type, engage, { once: true, passive: true })
      );
      window.addEventListener("scroll", onPageScroll, { passive: true });
    }

    // The visitor takes the page back from the scroll to the open letters
    ["wheel", "touchstart", "keydown"].forEach((type) =>
      window.addEventListener(type, stopTravel, { passive: true })
    );

    if ("IntersectionObserver" in window) {
      new IntersectionObserver(
        ([entry]) => {
          away.offscreen = !entry.isIntersecting;
          syncAway();
        },
        { threshold: 0.02 }
      ).observe(stage);
    }
  }

  /* ------------------------------------------------------------------------
     2. Layout. Works in CSS pixels; the SVG has no viewBox.
     ------------------------------------------------------------------------ */
  const px = (n) => `${Math.round(n * 100) / 100}px`;
  const num = (n) => Math.round(n * 1000) / 1000;

  function layout() {
    const staticMode = isStatic();
    html.classList.toggle("rise-static", staticMode);

    // Measure with the words at rest
    copyEls.forEach((el) => {
      el.style.transform = "";
      el.style.transformOrigin = "";
    });

    // The letters, THE, the arc and the CSS measurements are placed by the
    // short script in index.html, which also runs once before first paint
    const { desktop, vw, vh, left, height, stem, ox, oy } = window.__riseLayout();

    // The scroll cue centres under the I unless the buttons reach that far
    let cueShift = 0;
    if (desktop && cueText) {
      const buttons = soundBtn.offsetWidth;
      const cueLeft = ox - cueText.getBoundingClientRect().width / 2;
      cueShift = Math.max(0, left + buttons + 24 - cueLeft);
    }
    stage.style.setProperty("--rise-cue-shift", px(cueShift));

    // How far the letters must grow before the I alone covers the stage
    const halfW = stem / 2;
    const halfH = height / 2;
    layoutState.ox = ox;
    layoutState.oy = oy;
    layoutState.maxScale =
      1.05 * Math.max(ox / halfW, (vw - ox) / halfW, oy / halfH, (vh - oy) / halfH);

    // The words scale away from the same point as the letters
    const stageBox = stage.getBoundingClientRect();
    copyEls.forEach((el) => {
      const box = el.getBoundingClientRect();
      el.style.transformOrigin = `${px(ox - (box.left - stageBox.left))} ${px(
        oy - (box.top - stageBox.top)
      )}`;
    });

    applyZoom(staticMode ? 0 : layoutState.progress);
  }

  /* ------------------------------------------------------------------------
     4. Scroll: scale the letters open from the centre of the I.
     The scale grows exponentially with scroll (maxScale ^ progress), so the
     approach feels steady instead of rushing at first and then crawling.
     ------------------------------------------------------------------------ */
  function applyZoom(progress) {
    layoutState.progress = progress;
    const { ox, oy, maxScale } = layoutState;
    const zoom = Math.min(1, Math.max(0, progress / ZOOM_END));
    const scale = Math.pow(maxScale, zoom);
    const atRest = progress <= 0;

    const transform = atRest
      ? null
      : `translate(${num(ox)} ${num(oy)}) scale(${num(scale)}) translate(${num(-ox)} ${num(-oy)})`;
    zoomGroups.forEach((group) => {
      if (transform) group.setAttribute("transform", transform);
      else group.removeAttribute("transform");
    });

    // The arc and its glow fade as they grow, so the cover is plain
    // Ballroom black again by the time the letters are large
    const glowFade = 1 - Math.min(1, Math.max(0, progress / GLOW_FADE_END));
    if (atRest) arcZoom.removeAttribute("opacity");
    else arcZoom.setAttribute("opacity", num(glowFade));

    // The words (and THE) fade out early and travel with the cover
    const fade = 1 - Math.min(1, Math.max(0, progress / COPY_FADE_END));
    if (atRest) theGroup.removeAttribute("opacity");
    else theGroup.setAttribute("opacity", num(fade));
    copyEls.forEach((el) => {
      if (atRest) {
        el.style.transform = "";
        el.style.opacity = "";
        el.style.visibility = "";
      } else {
        el.style.transform = `scale(${num(scale)})`;
        el.style.opacity = String(num(fade));
        el.style.visibility = fade <= 0 ? "hidden" : "";
      }
    });

    html.classList.toggle("rise-open", zoom >= 1);
  }

  function setUpScroll() {
    const wantStatic = isStatic();
    if (wantStatic && scrollTrigger) {
      scrollTrigger.kill();
      scrollTrigger = null;
      if (coverTrigger) coverTrigger.kill();
      coverTrigger = null;
      away.covered = false;
      actions.removeAttribute("inert");
      syncAway();
      applyZoom(0);
    }
    if (!wantStatic && !scrollTrigger) {
      window.gsap.registerPlugin(window.ScrollTrigger);
      // The hero is one screen, then the pin, then one more screen during
      // which the Prologue slides up over the held stage. The zoom uses
      // the pin only.
      scrollTrigger = window.ScrollTrigger.create({
        trigger: hero,
        start: "top top",
        end: () => `+=${Math.max(1, hero.offsetHeight - 2 * stage.offsetHeight)}`,
        onUpdate: (self) => applyZoom(self.progress),
        onRefresh: (self) => applyZoom(self.progress),
      });
      if (prologue) {
        const covered = (self) => {
          // Read from the scroll position: during a refresh isActive can
          // still hold the state from before the page was measured
          const on = self.scroll() >= self.start;
          away.covered = on;
          // Nothing under the Prologue can be reached by keyboard
          actions.toggleAttribute("inert", on);
          syncAway();
        };
        coverTrigger = window.ScrollTrigger.create({
          trigger: prologue,
          start: "top top",
          end: "max",
          onToggle: covered,
          onRefresh: covered,
        });
      }
    }
  }

  /* ------------------------------------------------------------------------
     3. Load. The letters stand over the cover image from the first paint
     (index.html places them before this file arrives). Here the arc draws
     and then the words appear.
     ------------------------------------------------------------------------ */
  function setArc(amount) {
    const apex = arcGroup.dataset.apex || "0";
    if (amount >= 1) {
      arcGroup.removeAttribute("transform");
      arcGroup.removeAttribute("opacity");
      return;
    }
    arcGroup.setAttribute(
      "transform",
      `translate(${apex} 0) scale(${num(0.2 + 0.8 * amount)} 1) translate(-${apex} 0)`
    );
    arcGroup.setAttribute("opacity", num(amount));
  }

  function finishIntro() {
    html.classList.add("rise-in");
    // Opacity transitions come off afterwards so scroll can drive opacity 1:1
    window.setTimeout(() => html.classList.add("rise-settled"), 450);
  }

  function intro() {
    const skip = isStatic() || window.scrollY > 4;
    if (skip) {
      html.classList.add("rise-live", "rise-in", "rise-settled");
      html.classList.remove("rise-arc-wait");
      window.clearTimeout(window.__riseFailsafe);
      return;
    }

    const gsap = window.gsap;
    setArc(0);
    html.classList.add("rise-live");
    html.classList.remove("rise-arc-wait"); // the arc is drawn from here
    window.clearTimeout(window.__riseFailsafe); // the intro is running

    const arc = { amount: 0 };
    gsap.to(arc, {
      amount: 1,
      duration: 0.9,
      ease: EASE_OUT,
      onUpdate: () => setArc(arc.amount),
    });

    // The words appear once the arc is most of the way across
    gsap.delayedCall(0.45, finishIntro);
  }

  /* ------------------------------------------------------------------------
     Start
     ------------------------------------------------------------------------ */
  let frameRequest = 0;
  function relayout() {
    window.cancelAnimationFrame(frameRequest);
    frameRequest = window.requestAnimationFrame(() => {
      layout();
      setUpScroll();
    });
  }

  setUpFilm();
  layout();
  intro();
  layout(); // again, now that the cover is on show
  setUpScroll();

  window.addEventListener("resize", relayout);
  if (desktopQuery.addEventListener) desktopQuery.addEventListener("change", relayout);
  // Web fonts change the width of the words, and so their transform origins
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(relayout);
}

/* A cubic-bezier easing as a function, so GSAP can use the exact curves in
   DESIGN.md without another plugin. */
function cubicBezier(x1, y1, x2, y2) {
  const cx = 3 * x1;
  const bx = 3 * (x2 - x1) - cx;
  const ax = 1 - cx - bx;
  const cy = 3 * y1;
  const by = 3 * (y2 - y1) - cy;
  const ay = 1 - cy - by;
  const sampleX = (t) => ((ax * t + bx) * t + cx) * t;
  const sampleY = (t) => ((ay * t + by) * t + cy) * t;
  const slopeX = (t) => (3 * ax * t + 2 * bx) * t + cx;

  return (x) => {
    if (x <= 0) return 0;
    if (x >= 1) return 1;
    let t = x;
    for (let i = 0; i < 8; i += 1) {
      const error = sampleX(t) - x;
      const slope = slopeX(t);
      if (Math.abs(error) < 1e-5 || Math.abs(slope) < 1e-6) break;
      t -= error / slope;
    }
    return sampleY(Math.min(1, Math.max(0, t)));
  };
}

/* ==========================================================================
   SECTIONS 2 TO 8
   Each step below is independent: if one fails, the others still run and
   the section it belongs to stays as plain, readable HTML.
   ========================================================================== */

const REDUCED = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
const HAS_GSAP = !!(window.gsap && window.ScrollTrigger);
const FINE_POINTER = window.matchMedia("(hover: hover) and (pointer: fine)");
const EASE_OUT_CSS = "cubic-bezier(0.23, 1, 0.32, 1)";
const EASE_OUT_FN = cubicBezier(0.23, 1, 0.32, 1);
const EASE_IN_OUT_FN = cubicBezier(0.77, 0, 0.175, 1);

const clamp = (n, min = 0, max = 1) => Math.min(max, Math.max(min, n));
const mod = (a, n) => ((a % n) + n) % n;
const round3 = (n) => Math.round(n * 1000) / 1000;
const pad2 = (n) => String(n).padStart(2, "0");

/* "Dr S. S. Acharya" becomes dr-s-s-acharya: the photo's file name */
const slug = (text) =>
  text
    .toLowerCase()
    .replace(/['’.]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");

/* "Tarun Yadav" becomes TY: first and last names only */
const initialsOf = (name) => {
  const words = name.trim().split(/\s+/);
  const letters = words.length > 1 ? [words[0], words[words.length - 1]] : words;
  return letters.map((word) => word.charAt(0).toUpperCase()).join("");
};

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

/* The marked placeholder (DESIGN.md section 6), labelled with what goes
   in the slot. */
function placeholder(label) {
  const mark = el("span", "rise-ph");
  mark.append(el("span", "rise-ph__label", label));
  return mark;
}

/* A photograph. Its width and height are written on the element, so the
   browser knows its shape before the file arrives, and it is fetched only
   as it nears the screen unless `lazy` is false. */
function photo({ src, w, h, alt = "", className = "rise-photo", lazy = true }) {
  const img = new Image(w, h);
  img.className = className;
  img.alt = alt;
  img.decoding = "async";
  img.draggable = false;
  if (lazy) img.loading = "lazy";
  if (src) img.src = src;
  return img;
}

/* Fill a photo slot from PHOTOS in rise-data.js. A slot with no photograph
   listed, or whose file turns out to be missing, shows the marked
   placeholder. The slot's shape is set in CSS, so nothing moves either way. */
function fillSlot(slot, { kind, key, label, alt = "" }) {
  slot.textContent = "";
  const size = PHOTOS[kind] && PHOTOS[kind][key];
  if (!size) {
    slot.append(placeholder(label));
    return null;
  }
  const img = photo({ src: `${PHOTO_FOLDERS[kind]}${key}.webp`, w: size.w, h: size.h, alt });
  if (size.focus) img.style.objectPosition = size.focus;
  if (size.tall) slot.classList.add("rise-photo-slot--tall");
  img.onerror = () => {
    img.remove();
    slot.append(placeholder(label));
  };
  slot.append(img);
  return img;
}

/* The page's icons: 24 box, 1.5 stroke, round joins (rise.css draws them) */
const ICONS = {
  trophy:
    "M8 4h8v5a4 4 0 0 1-8 0zM8 5.5H5.2a2.8 2.8 0 0 0 3 3.6M16 5.5h2.8a2.8 2.8 0 0 1-3 3.6M12 13v3.5M9 20h6M10 16.5h4V20h-4z",
  turn: "M19.5 12a7.5 7.5 0 1 1-2.2-5.3M19.5 4v3.5H16",
};

function icon(name, className) {
  const svg = document.createElementNS("http://www.w3.org/2000/svg", "svg");
  svg.setAttribute("viewBox", "0 0 24 24");
  svg.setAttribute("aria-hidden", "true");
  svg.setAttribute("focusable", "false");
  if (className) svg.setAttribute("class", className);
  const path = document.createElementNS("http://www.w3.org/2000/svg", "path");
  path.setAttribute("d", ICONS[name]);
  svg.append(path);
  return svg;
}

/* --------------------------------------------------------------------------
   6. Drawing: speakers, awards, movement photos
   -------------------------------------------------------------------------- */
function renderSpeakers() {
  const list = document.querySelector("[data-rise-speakers]");
  if (!list) return;

  SPEAKERS.forEach((speaker) => {
    const subject = speaker.name || speaker.role;
    const item = el("li", `rise-speaker${speaker.wide ? " rise-speaker--wide" : ""}`);
    const card = el("div", "rise-speaker__card");
    card.setAttribute("data-rise-tilt", "");

    const photo = el("div", "rise-speaker__photo");
    fillSlot(photo, {
      kind: "speakers",
      key: slug(subject),
      label: `${PLACEHOLDER_LABELS.speakers}: ${subject}`,
      alt: subject,
    });

    const glare = el("span", "rise-speaker__glare");
    glare.setAttribute("aria-hidden", "true");

    const words = el("div", "rise-speaker__words");
    words.append(el("p", "rise-speaker__role", speaker.role));
    if (speaker.name) words.append(el("h3", "rise-speaker__name", speaker.name));
    if (speaker.title) words.append(el("p", "rise-speaker__title", speaker.title));
    (speaker.names || []).forEach((name) => words.append(el("p", "rise-speaker__title", name)));

    card.append(photo, glare, words);
    item.append(card);
    list.append(item);
  });
}

function renderAwards() {
  const grid = document.querySelector("[data-rise-awards]");
  if (!grid) return;

  // `show: false` keeps a winner in the data without drawing the card
  const shown = AWARDS.filter((award) => award.show !== false);
  // The top card takes four places. Five columns only when that fills the
  // last row exactly (17 cards do, 13 do not); otherwise four, which 13 fill.
  grid.classList.toggle("rise-awards__grid--five", (shown.length + 3) % 5 === 0);
  shown.forEach((award) => {
    const key = slug(award.winner);
    const size = !award.initials && PHOTOS.awards[key];
    const item = el("li", `rise-award${award.featured ? " rise-award--top" : ""}`);
    const button = el("button", "rise-award__btn");
    button.type = "button";
    button.setAttribute("aria-pressed", "false");

    // The card leans toward the cursor (setUpTilt); inside it, it turns over
    const lean = el("span", "rise-award__lean");
    lean.setAttribute("data-rise-tilt", "lift");
    const inner = el("span", "rise-award__inner");

    /* The front. Behind the title, the winner's own photograph, blurred
       and darkened until it is only a shape and warm light; an ember glow
       rising from the foot; the band of light that crosses the grid once. */
    const front = el("span", "rise-award__face rise-award__front");
    const scene = el("span", "rise-award__scene");
    scene.setAttribute("aria-hidden", "true");
    if (size) {
      const blur = photo({
        src: `${PHOTO_FOLDERS.awards}${key}.webp`,
        w: size.w,
        h: size.h,
        className: "rise-award__blur",
      });
      blur.onerror = () => blur.remove();
      scene.append(blur, el("span", "rise-award__shade"));
    }
    scene.append(el("span", "rise-award__ember"), el("span", "rise-award__sweep"));
    if (award.featured) {
      // The thin Amber line that draws itself round the top award, once
      ["top", "right", "bottom", "left"].forEach((side) =>
        scene.append(el("span", `rise-award__line rise-award__line--${side}`))
      );
    }
    const cue = el("span", "rise-award__cue");
    cue.append(el("span", "rise-award__cue-word", CONTROL_NAMES.reveal), icon("turn"));
    front.append(scene, icon("trophy", "rise-award__mark"), el("span", "rise-award__category", award.category), cue);

    const back = el("span", "rise-award__face rise-award__back");
    const picture = el("span", "rise-award__photo");
    picture.setAttribute("aria-hidden", "true"); // the winner is named just below
    if (award.initials) {
      // No photograph will come: the winner's initials stand in a ring
      picture.append(el("span", "rise-award__ring", initialsOf(award.winner)));
    } else {
      fillSlot(picture, {
        kind: "awards",
        key,
        label: `${PLACEHOLDER_LABELS.awards}: ${award.winner}`,
      });
    }
    const words = el("span", "rise-award__words");
    // The award is named again beside its winner, so a turned card says
    // both. Assistive technology has already read it from the front.
    const again = el("span", "rise-award__again", award.category);
    again.setAttribute("aria-hidden", "true");
    words.append(again, el("span", "rise-award__winner", award.winner));
    // With no company on record the winner's name stands alone
    if (award.company && award.company !== award.winner) {
      words.append(el("span", "rise-award__company", award.company));
    }
    back.append(picture, words);

    inner.append(front, back);
    lean.append(inner);
    button.append(lean);
    // A press turns the card over and keeps it over; another turns it back
    button.addEventListener("click", () => {
      const pressed = button.getAttribute("aria-pressed") === "true";
      button.setAttribute("aria-pressed", String(!pressed));
      button.classList.remove("is-peek");
    });

    // A cursor that rests on a card turns it over too, after a moment in
    // which the front leans, lifts and offers "Reveal". Moving off turns
    // it back, unless it was pressed.
    let dwell = 0;
    button.addEventListener("pointerenter", (event) => {
      if (event.pointerType !== "mouse" || !FINE_POINTER.matches) return;
      window.clearTimeout(dwell);
      dwell = window.setTimeout(() => button.classList.add("is-peek"), PEEK_AFTER);
    });
    button.addEventListener("pointerleave", () => {
      window.clearTimeout(dwell);
      button.classList.remove("is-peek");
    });

    item.append(button);
    grid.append(item);
  });
}

const PEEK_AFTER = 700; // ms a cursor rests on an award card before it turns

/* The one attention moment for the awards: the first time the grid comes
   into view, a soft diagonal band of light crosses every card, left to
   right, in 1.4 s, and the Amber line draws itself round the top award.
   Once only; under reduced motion neither moves (the line is simply
   there). Each card carries its own piece of the band, as wide as the
   whole grid and set where the grid's left edge is, so the pieces cross
   together: a column of cards lights at the same moment. */
function setUpAwardLight() {
  const grid = document.querySelector("[data-rise-awards]");
  if (!grid) return;
  if (REDUCED || !("IntersectionObserver" in window)) {
    grid.classList.add("is-lit");
    return;
  }

  const place = () => {
    const box = grid.getBoundingClientRect();
    const cards = [...grid.querySelectorAll(".rise-award")].map((card) => ({
      at: card.getBoundingClientRect(),
      sweep: card.querySelector(".rise-award__sweep"),
    }));
    // The band leans 15 degrees. To start and end clear of the grid it
    // stands off by half the grid's width, its slant over the tallest
    // card, and half its own width (9% of the gradient's length).
    const tallest = Math.max(...cards.map(({ at }) => at.height));
    const length = 0.966 * box.width + 0.259 * tallest;
    const clear = box.width / 2 + 0.134 * tallest + 0.094 * length;
    grid.style.setProperty("--rise-sweep", `${Math.ceil(clear)}px`);
    cards.forEach(({ at, sweep }) => {
      if (!sweep) return;
      sweep.style.left = `${round3(box.left - at.left)}px`;
      sweep.style.width = `${round3(box.width)}px`;
    });
  };

  const observer = new IntersectionObserver(
    ([entry]) => {
      if (!entry.isIntersecting) return;
      observer.disconnect();
      place();
      grid.classList.add("is-lit");
    },
    { threshold: 0.25 }
  );
  observer.observe(grid);
}

function renderMovementPhotos() {
  document.querySelectorAll("[data-rise-movement]").forEach((movement) => {
    const slot = movement.querySelector("[data-rise-movement-photo]");
    const title = movement.querySelector(".rise-movement__title");
    const numeral = movement.querySelector(".rise-movement__numeral");
    if (!slot || !title) return;
    const name = title.textContent.trim();
    if (!PHOTOS.movements[slug(name)] && numeral) {
      // No photograph for this movement: its numeral fills the slot
      // instead (DESIGN.md 3.4). On phones the slot is simply left out.
      movement.classList.add("rise-movement--plain");
      slot.setAttribute("aria-hidden", "true");
      slot.textContent = "";
      slot.append(el("span", "rise-movement__big", numeral.textContent.trim()));
      return;
    }
    fillSlot(slot, {
      kind: "movements",
      key: slug(name),
      label: `${PLACEHOLDER_LABELS.movements}: ${name}`,
      alt: name,
    });
  });
}

/* --------------------------------------------------------------------------
   7a. Prologue: each line lifts from 32% to full opacity as it reaches the
   middle of the screen (P1), and the photograph slides 6% of its height
   inside its frame as it crosses the screen, so it moves very slightly
   slower than the page (P2). Both tracked to scroll, no easing; neither under reduced
   motion.
   -------------------------------------------------------------------------- */
function setUpPrologue() {
  if (REDUCED || !HAS_GSAP) return;

  [...document.querySelectorAll("[data-rise-line]")].forEach((line) => {
    const set = (self) => {
      line.style.opacity = String(round3(0.32 + 0.68 * self.progress));
    };
    set(
      window.ScrollTrigger.create({
        trigger: line,
        start: "top 82%",
        end: "top 50%",
        onUpdate: set,
        onRefresh: set,
      })
    );
  });

  const frame = document.querySelector("[data-rise-drift]");
  const picture = frame && frame.querySelector("img");
  if (picture) {
    // The picture is 6% taller than its frame (rise.css): it slides that
    // far, from entering at the bottom of the screen to leaving at the top
    const DRIFT = 5.66; // % of the picture's own height
    frame.classList.add("is-drifting");
    const set = (self) => {
      picture.style.transform = `translateY(${round3(-DRIFT * (1 - self.progress))}%)`;
    };
    set(
      window.ScrollTrigger.create({
        trigger: frame,
        start: "top bottom",
        end: "bottom top",
        onUpdate: set,
        onRefresh: set,
      })
    );
  }
}

/* --------------------------------------------------------------------------
   7b. The night in numbers: "500+" and "17" count up once as their rows
   enter view. "₹1 Lakh Cr+" and "2 AM" do not count (N4): they are in the
   HTML as they are. Screen readers are given the final figure.
   -------------------------------------------------------------------------- */
function setUpNumbers() {
  const rows = [...document.querySelectorAll("[data-rise-number]")];
  if (!rows.length || REDUCED || !HAS_GSAP || !("IntersectionObserver" in window)) return;

  const items = new Map();
  rows.forEach((row) => {
    const value = row.querySelector(".rise-number__value");
    const count = row.querySelector("[data-rise-count]");
    if (!value || !count) return;
    const plus = row.querySelector("[data-rise-plus]");

    value.before(el("span", "rise-sr", value.textContent.replace(/\s+/g, " ").trim()));
    value.setAttribute("aria-hidden", "true");
    count.textContent = "0";
    if (plus) plus.style.opacity = "0";

    items.set(row, {
      count,
      plus,
      to: Number(count.dataset.to),
      seconds: (Number(count.dataset.ms) || 900) / 1000,
    });
  });

  function run({ count, plus, to, seconds }) {
    const clock = { t: 0 };
    window.gsap.to(clock, {
      t: 1,
      duration: seconds,
      ease: "none", // the ease-out curve is applied to the figure below
      onUpdate: () => {
        const text = String(Math.floor(EASE_OUT_FN(clock.t) * to));
        if (count.textContent !== text) count.textContent = text;
      },
      onComplete: () => {
        count.textContent = String(to);
        if (plus) {
          plus.style.transition = "opacity 150ms ease";
          plus.style.opacity = "1";
        }
      },
    });
  }

  const observer = new IntersectionObserver(
    (entries) => {
      entries.forEach((entry) => {
        if (!entry.isIntersecting) return;
        observer.unobserve(entry.target);
        run(items.get(entry.target));
      });
    },
    { threshold: 0.6 }
  );
  items.forEach((item, row) => observer.observe(row));
}

/* --------------------------------------------------------------------------
   7c. The evening. On a wide, tall enough screen the stage is pinned (CSS
   sticky under html.rise-coverflow) and scroll moves the four movements
   sideways in depth (E1). The movements are tied straight to the scroll
   position: no easing of their own, and no stretch of scroll in which
   nothing moves. 54% of the screen's height carries one movement to the
   next. While the stage is pinned the site's smooth scrolling is tightened
   (LERP below), so the page, and the movements with it, keep up with the
   wheel instead of gliding after it.
   When scrolling comes to rest between two movements, one of them is
   squared up in 160 ms (E2): the one the visitor was heading for, or the
   one they left if they had gone less than 15% of the way. The page is
   then put right unseen. A numeral in the index travels to its movement
   (E3). Everywhere else, and under reduced motion, the movements are a
   plain vertical sequence and none of this runs.
   -------------------------------------------------------------------------- */
function setUpEvening() {
  const section = document.querySelector("[data-rise-evening]");
  if (!section) return;
  const movements = [...section.querySelectorAll("[data-rise-movement]")];
  const marks = [...section.querySelectorAll("[data-rise-mark]")];

  // Each numeral is named after its movement
  marks.forEach((mark, i) => {
    const title = movements[i] && movements[i].querySelector(".rise-movement__title");
    if (title) mark.setAttribute("aria-label", title.textContent.trim());
  });

  if (REDUCED || !HAS_GSAP || movements.length < 2) return;

  const { gsap, ScrollTrigger } = window;
  const wide = window.matchMedia("(min-width: 1100px) and (min-height: 680px)");
  const SPACING = 830;  // px between neighbouring movements
  const DEPTH = 260;    // px a neighbour stands back
  const TURN = 34;      // degrees a neighbour is turned away
  const SETTLE = 0.16;  // s: squaring up the nearest movement (E2)
  const COMMIT = 0.15;  // share of the way to the next movement after which a stop carries on to it
  const NEAR = 0.004;   // share of a stretch: closer than this, a movement is at centre
  const STILL = 90;     // ms without real movement before scrolling counts as stopped
  const LERP = 0.28;    // the smooth scroll's catch-up while the stage is pinned (0.1 elsewhere)
  const last = movements.length - 1;
  let trigger = null;
  let nearby = null;     // a second watch on the section, for `tighten`
  let travel = null;     // E3: the page being scrolled to a movement
  let travelWait = null; // E3: waiting for the smooth scroll to let go
  let current = -1;
  let shown = 0;         // the place on the track that is drawn now
  let squaring = null;   // E2: set while a movement is being squared up
  let squaredAt = 0;     // E2: when the page was last put right
  let drift = null;      // an interrupted E2 easing back to where scroll says
  const offset = { by: 0 };
  let touching = false;
  let stillTimer = 0;
  let anchorY = 0;
  let lastY = window.scrollY;
  let heading = 1;       // the way the visitor last scrolled: 1 down, -1 up
  let looseLerp = null;  // the smooth scroll's own setting, while ours is in place

  /* Where scroll is on the track, in stretches: 0 is the first movement at
     centre, `last` the final one. Straight from the scroll position. */
  function measure() {
    const stretch = Math.max(1, (trigger.end - trigger.start) / last);
    const along = clamp((window.scrollY - trigger.start) / stretch, 0, last);
    return { stretch, along };
  }

  const positionNow = () => measure().along;

  /* The site's smooth scrolling (Lenis, made in main.js, which shares it
     as window.gapsLenis) glides after the wheel. While the stage is pinned
     it is made to keep up: about 150 ms behind instead of half a second. */
  function tighten(on) {
    const lenis = window.gapsLenis;
    if (!lenis || !lenis.options) return;
    if (on && looseLerp === null) {
      looseLerp = lenis.options.lerp;
      lenis.options.lerp = LERP;
    } else if (!on && looseLerp !== null) {
      lenis.options.lerp = looseLerp;
      looseLerp = null;
    }
  }

  function place(position) {
    shown = position;
    movements.forEach((movement, i) => {
      const d = i - position;
      const near = clamp(Math.abs(d));
      const far = clamp(Math.abs(d) - 1);
      movement.style.transform =
        `translate3d(${round3(d * SPACING)}px, 0, ${round3(-near * DEPTH)}px) ` +
        `rotateY(${round3(clamp(d, -1, 1) * TURN)}deg)`;
      movement.style.opacity = String(round3(1 - 0.6 * near - 0.25 * far));
    });
    const now = clamp(Math.round(position), 0, last);
    if (now !== current) {
      current = now;
      marks.forEach((mark, i) => {
        if (i === now) mark.setAttribute("aria-current", "true");
        else mark.removeAttribute("aria-current");
      });
    }
  }

  const draw = () => place(positionNow() + offset.by);

  /* The site's smooth scrolling (Lenis, in main.js) keeps hold of the page
     until its own glide has finished, and marks that with a class on
     <html>. Anything that scrolls the page waits for it, for up to a
     second and a half, and then for two frames more: in the frame its
     glide ends, Lenis takes no notice of a scroll it did not make. */
  function whenPageIsFree(then) {
    const wait = { frame: 0, over: false };
    const deadline = performance.now() + 1500;
    let spare = 0;
    const check = () => {
      wait.frame = 0;
      if (wait.over) return;
      if (html.classList.contains("lenis-smooth") && performance.now() < deadline) {
        spare = 2;
        wait.frame = window.requestAnimationFrame(check);
        return;
      }
      if (spare > 0) {
        spare -= 1;
        wait.frame = window.requestAnimationFrame(check);
        return;
      }
      wait.over = true;
      if (trigger) then();
    };
    check();
    return wait;
  }

  function cancelWait(wait) {
    if (!wait) return;
    wait.over = true;
    window.cancelAnimationFrame(wait.frame);
  }

  function stopTravel() {
    if (travel) travel.kill();
    travel = null;
    cancelWait(travelWait);
    travelWait = null;
  }

  function stopSquaring() {
    if (!squaring) return;
    squaring.tween.kill();
    cancelWait(squaring.wait);
    squaring = null;
  }

  function stopDrift() {
    if (drift) drift.kill();
    drift = null;
    offset.by = 0;
  }

  /* E3: scroll the page so that a movement is at centre. */
  function travelTo(index, seconds) {
    if (!trigger) return;
    stopTravel();
    travelWait = whenPageIsFree(() => {
      const y = trigger.start + (index / last) * (trigger.end - trigger.start);
      const at = { y: window.scrollY };
      if (Math.abs(at.y - y) < 1) return;
      travel = gsap.to(at, {
        y,
        duration: seconds,
        ease: EASE_IN_OUT_FN,
        onUpdate: () => window.scrollTo({ top: at.y, behavior: "instant" }),
        onComplete: () => {
          travel = null;
        },
      });
    });
  }

  /* E2: scrolling has stopped. If that left two movements half-turned, one
     is squared up straight away (160 ms): the one the visitor was heading
     for, unless they had gone less than COMMIT of the way, in which case
     the one they left. Nothing on the pinned stage moves with the page, so
     the page itself is put right unseen, as soon as the smooth scroll lets
     go of it. */
  function square() {
    stillTimer = 0;
    if (!trigger || travel || squaring || touching) return;
    if (travelWait && !travelWait.over) return;
    const { stretch, along } = measure();
    const from = Math.min(Math.floor(along), last - 1);
    const part = along - from; // 0 to 1 between two movements
    if (part < NEAR || part > 1 - NEAR) return; // a movement is already standing at centre
    const onward = heading > 0 ? part >= COMMIT : part > 1 - COMMIT;
    const to = from + (onward ? 1 : 0);
    const y = trigger.start + to * stretch;
    const forward = y > window.scrollY;
    const mine = {
      from: window.scrollY,
      to: y,
      moved: false,   // the page is being put right
      arrived: false, // the page has been put right
      drawn: false,   // the movement is squared up
    };
    // From here scroll and the drawing agree again
    const finish = () => {
      if (squaring !== mine || !mine.arrived || !mine.drawn) return;
      squaring = null;
      squaredAt = performance.now();
      draw();
    };

    stopDrift();
    squaring = mine;
    const at = { position: shown };
    mine.tween = gsap.to(at, {
      position: to,
      duration: SETTLE,
      ease: EASE_OUT_FN,
      onUpdate: () => place(at.position),
      onComplete: () => {
        mine.drawn = true;
        finish();
      },
    });
    mine.wait = whenPageIsFree(() => {
      if (squaring !== mine) return;
      // In two steps, a frame apart, so the smooth scroll is sure to see it
      mine.moved = true;
      window.scrollTo({ top: mine.to + (forward ? -1 : 1), behavior: "instant" });
      mine.wait = { over: false };
      mine.wait.frame = window.requestAnimationFrame(() => {
        if (squaring !== mine) return;
        window.scrollTo({ top: mine.to, behavior: "instant" });
        lastY = mine.to; // not the visitor's doing: `heading` stays as it was
        mine.arrived = true;
        finish();
      });
    });
  }

  /* The visitor's own scrolling always wins. A movement that was being
     squared up eases back to wherever the scroll position says, so nothing
     jumps. */
  function yieldToScroll() {
    stopSquaring();
    stopDrift();
    offset.by = shown - positionNow();
    drift = gsap.to(offset, {
      by: 0,
      duration: 0.15,
      ease: EASE_OUT_FN,
      onUpdate: draw,
      onComplete: () => {
        drift = null;
      },
    });
  }

  function onScroll() {
    if (!trigger) return;
    const y = window.scrollY;
    if (!squaring && Math.abs(y - lastY) >= 1) heading = y > lastY ? 1 : -1;
    lastY = y;
    if (squaring) {
      // The page is somewhere neither this code nor the last glide put it
      const expected = squaring.moved ? squaring.to : squaring.from;
      if (Math.abs(window.scrollY - expected) > 12) yieldToScroll();
    } else if (
      performance.now() - squaredAt < 500 &&
      Math.abs(positionNow() + offset.by - shown) > 0.1
    ) {
      // A scroll that began in the very frame the page was put right can
      // start from where the page was before: ease to it instead of jumping
      yieldToScroll();
    }
    if (!squaring) draw();
    if (!travel) watchForStop();
  }

  function watchForStop() {
    // Only real movement counts: the smooth scroll creeps for its last few pixels
    if (stillTimer && Math.abs(window.scrollY - anchorY) < 3) return;
    anchorY = window.scrollY;
    window.clearTimeout(stillTimer);
    stillTimer = window.setTimeout(square, STILL);
  }

  function sync() {
    const want = wide.matches;
    if (want === !!trigger) return;
    if (want) {
      html.classList.add("rise-coverflow");
      trigger = ScrollTrigger.create({
        trigger: section,
        start: "top top",
        end: "bottom bottom",
        onUpdate: onScroll,
        onRefresh: (self) => {
          // The measurements have changed: start again from the scroll position
          if (!trigger) trigger = self;
          stopTravel();
          stopSquaring();
          stopDrift();
          draw();
        },
      });
      // Tightened from a little before the stage pins to a little after
      // it lets go, so the first turn of the wheel is already quick
      nearby = ScrollTrigger.create({
        trigger: section,
        start: "top center",
        end: "bottom center",
        onToggle: (self) => tighten(self.isActive),
      });
      tighten(nearby.isActive);
      draw();
    } else {
      stopTravel();
      stopSquaring();
      stopDrift();
      window.clearTimeout(stillTimer);
      stillTimer = 0;
      tighten(false);
      nearby.kill();
      nearby = null;
      trigger.kill();
      trigger = null;
      current = -1;
      html.classList.remove("rise-coverflow");
      movements.forEach((movement) => {
        movement.style.transform = "";
        movement.style.opacity = "";
      });
      marks.forEach((mark) => mark.removeAttribute("aria-current"));
    }
    ScrollTrigger.refresh(); // the section's height has just changed
  }

  // The visitor's own scrolling always wins over a numeral's travel
  ["wheel", "touchstart", "pointerdown", "keydown"].forEach((type) =>
    window.addEventListener(type, stopTravel, { passive: true })
  );
  // A finger resting on the screen is not a stop
  window.addEventListener(
    "touchstart",
    () => {
      touching = true;
    },
    { passive: true }
  );
  ["touchend", "touchcancel"].forEach((type) =>
    window.addEventListener(
      type,
      (event) => {
        touching = event.touches.length > 0;
        if (!touching && trigger) watchForStop();
      },
      { passive: true }
    )
  );

  // E3: a numeral travels to its movement
  marks.forEach((mark, i) => mark.addEventListener("click", () => travelTo(i, 0.6)));

  sync();
  if (wide.addEventListener) wide.addEventListener("change", sync);
}

/* --------------------------------------------------------------------------
   7d. On stage: a card tilts up to 6 degrees toward the cursor (S1) and a
   soft glare follows it (S2). Mouse and trackpad only, from 700px, and not
   under reduced motion. The tilt is a spring that settles in half a second
   with no bounce, so it never snaps to the cursor.
   -------------------------------------------------------------------------- */
function setUpTilt() {
  if (REDUCED) return;
  const cards = [...document.querySelectorAll("[data-rise-tilt]")];
  if (!cards.length) return;

  const roomy = window.matchMedia("(min-width: 700px)");
  const MAX = 6;
  const OMEGA = (2 * Math.PI) / 0.5;
  const STIFFNESS = OMEGA * OMEGA;
  const DAMPING = 2 * OMEGA; // critically damped: no bounce

  cards.forEach((card) => {
    const glare = card.querySelector(".rise-speaker__glare");
    const LIFT = card.getAttribute("data-rise-tilt") === "lift" ? 20 : 0; // px toward the visitor
    const s = { x: 0, y: 0, vx: 0, vy: 0, tx: 0, ty: 0, z: 0, vz: 0, tz: 0, frame: 0, last: 0 };

    function step(now) {
      const dt = Math.min(0.032, (now - s.last) / 1000);
      s.last = now;
      s.vx += (-STIFFNESS * (s.x - s.tx) - DAMPING * s.vx) * dt;
      s.vy += (-STIFFNESS * (s.y - s.ty) - DAMPING * s.vy) * dt;
      s.vz += (-STIFFNESS * (s.z - s.tz) - DAMPING * s.vz) * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.z += s.vz * dt;

      const settled =
        Math.abs(s.x - s.tx) < 0.01 &&
        Math.abs(s.y - s.ty) < 0.01 &&
        Math.abs(s.z - s.tz) < 0.02 &&
        Math.abs(s.vx) < 0.05 &&
        Math.abs(s.vy) < 0.05 &&
        Math.abs(s.vz) < 0.1;
      if (settled) {
        s.x = s.tx;
        s.y = s.ty;
        s.z = s.tz;
        s.vx = 0;
        s.vy = 0;
        s.vz = 0;
      }
      card.style.transform =
        s.x === 0 && s.y === 0 && s.z === 0
          ? ""
          : `${LIFT ? `translateZ(${round3(s.z)}px) ` : ""}rotateX(${round3(s.x)}deg) rotateY(${round3(s.y)}deg)`;
      s.frame = settled ? 0 : window.requestAnimationFrame(step);
    }

    function wake() {
      if (s.frame) return;
      s.last = performance.now();
      s.frame = window.requestAnimationFrame(step);
    }

    card.addEventListener("pointermove", (event) => {
      if (event.pointerType === "touch" || !FINE_POINTER.matches || !roomy.matches) return;
      const box = card.getBoundingClientRect();
      const px = event.clientX - box.left;
      const py = event.clientY - box.top;
      s.ty = MAX * (clamp(px / box.width) * 2 - 1);
      s.tx = -MAX * (clamp(py / box.height) * 2 - 1);
      s.tz = LIFT;
      if (glare) {
        glare.style.transform = `translate(${round3(px)}px, ${round3(py)}px)`;
        glare.style.opacity = "1";
      }
      wake();
    });

    card.addEventListener("pointerleave", () => {
      s.tx = 0;
      s.ty = 0;
      s.tz = 0;
      if (glare) glare.style.opacity = "";
      wake();
    });
  });
}

/* --------------------------------------------------------------------------
   7e. The gallery: a ring of photographs seen from inside, and its
   full-size view.

   The ring. The visitor stands inside it, a little behind its centre; the
   photo straight ahead is the furthest and is drawn at its true size.
     - Drag or swipe sideways: the ring follows exactly (G2). On release it
       carries on at the speed it was let go, slows and settles on the
       nearest photo: a spring, 0.8 s with a bounce of 0.1 (G3).
     - Left alone it turns slowly. It holds still under the cursor, during
       a drag, while keyboard focus is inside it, while the full-size view
       is open, off screen, in a hidden tab, and under reduced motion.
     - Photos dim as they move away from straight ahead.
     - Previous and next, or the arrow keys, turn it by one photo (G4).
   The full-size view (G5). A tap on a photo opens it (an empty slot does
   not open): it grows from where it sits in the ring. Previous, next, the arrow keys or a swipe change
   the photo; close, Esc or a tap on the ground puts it back.
   -------------------------------------------------------------------------- */
function setUpGallery() {
  const section = document.querySelector("[data-rise-gallery]");
  const ring = section && section.querySelector("[data-rise-ring]");
  const spin = ring && ring.querySelector("[data-rise-ring-spin]");
  if (!spin) return;

  const prevBtn = section.querySelector("[data-rise-ring-prev]");
  const nextBtn = section.querySelector("[data-rise-ring-next]");
  const dialog = document.querySelector("[data-rise-lightbox]");
  const view = dialog && dialog.querySelector("[data-rise-lightbox-frame]");
  const ground = dialog && dialog.querySelector("[data-rise-lightbox-ground]");
  const viewBar = dialog && dialog.querySelector(".rise-bar");
  const viewPrev = dialog && dialog.querySelector("[data-rise-lightbox-prev]");
  const viewNext = dialog && dialog.querySelector("[data-rise-lightbox-next]");
  const viewClose = dialog && dialog.querySelector("[data-rise-lightbox-close]");
  const canOpen = !!(dialog && view && typeof dialog.showModal === "function");

  [
    [prevBtn, CONTROL_NAMES.previous],
    [nextBtn, CONTROL_NAMES.next],
    [viewPrev, CONTROL_NAMES.previous],
    [viewNext, CONTROL_NAMES.next],
    [viewClose, CONTROL_NAMES.close],
  ].forEach(([button, name]) => button && button.setAttribute("aria-label", name));

  const count = GALLERY.length;
  if (!count) return;
  const STEP = (2 * Math.PI) / count; // one photo, in radians
  const GAP = 16;                     // px between photos, at the far point
  const CAMERA = 0.9;                 // the visitor stands 0.9 radii behind the centre
  const IDLE = (3.75 * Math.PI) / 180; // idle turn, radians a second
  const REST = 2600;                  // ms of stillness after the visitor lets go
  const TAP = 8;                      // px: less movement than this is a tap
  const OMEGA = (2 * Math.PI) / 0.8;  // the thrown spring: 0.8 s...
  const STIFFNESS = OMEGA * OMEGA;
  const DAMPING = 2 * 0.9 * OMEGA;    // ...with a bounce of 0.1

  const label = (i) => `${PLACEHOLDER_LABELS.gallery} ${pad2(i + 1)}`;
  const thumbOf = (i) => `${PHOTO_FOLDERS.galleryThumbs}${GALLERY[i].file}.webp`;

  // The slots. Each holds the small file; none is fetched until the
  // gallery nears the screen (below), then all at once, so no photo turns
  // into view still empty.
  const slots = [];
  const thumbs = [];
  GALLERY.forEach((item, i) => {
    const slot = el("button", "rise-ring__slot");
    slot.type = "button";
    slot.tabIndex = -1;
    slot.setAttribute("aria-label", item.alt);
    const img = photo({ w: GALLERY_SIZE.thumbW, h: GALLERY_SIZE.thumbH, lazy: false });
    img.onerror = () => {
      img.remove();
      slot.append(placeholder(label(i)));
      slot.setAttribute("aria-disabled", "true"); // a button that is not available
    };
    thumbs.push(img);
    slot.append(img);
    slot.addEventListener("click", () => {
      if (holdsPhoto(i)) openView(i);
    });
    slots.push(slot);
    spin.append(slot);
  });

  const fetchThumbs = () => thumbs.forEach((img, i) => (img.src = thumbOf(i)));
  if ("IntersectionObserver" in window) {
    const near = new IntersectionObserver(
      ([entry]) => {
        if (!entry.isIntersecting) return;
        near.disconnect();
        fetchThumbs();
      },
      { rootMargin: "900px 0px" }
    );
    near.observe(section);
  } else {
    fetchThumbs();
  }

  /* An empty slot turns with the ring but does not open (DESIGN.md 3.7).
     Asked at the moment of the press, so a photograph that failed to load
     counts as empty too. */
  function holdsPhoto(index) {
    return !!slots[index].querySelector(".rise-photo");
  }

  /* ---- the ring's state ---- */
  let radius = 1;
  let angle = 0;     // radians. Photo i is straight ahead when angle = i * STEP
  let target = 0;
  let velocity = 0;  // radians a second
  let mode = "rest"; // rest | idle | drag | spring | tween
  let tween = null;  // { from, start, ms }
  let front = -1;
  let frame = 0;
  let lastTime = 0;
  let restUntil = 0;
  let restTimer = 0;
  let draggedAt = -1e9;
  let pointer = null;
  const hold = { hover: false, focus: false, offscreen: true, view: false };

  function measure() {
    radius = (count * (slots[0].offsetWidth + GAP)) / (2 * Math.PI);
    ring.style.perspective = `${Math.round((1 + CAMERA) * radius)}px`;
    slots.forEach((slot, i) => {
      slot.style.transform = `rotateY(${round3((-i * 360) / count)}deg) translateZ(${-round3(radius)}px)`;
    });
    draw();
  }

  function draw() {
    spin.style.transform = `translateZ(${round3(radius)}px) rotateY(${angle.toFixed(5)}rad)`;
    slots.forEach((slot, i) => {
      const off = i * STEP - angle;
      const away = Math.abs(Math.atan2(Math.sin(off), Math.cos(off))); // 0 = straight ahead
      // Past about 100 degrees a photo is beside or behind the visitor
      slot.style.visibility = away < 1.75 ? "" : "hidden";
      slot.style.opacity = String(round3(1 - 0.62 * clamp((away - STEP / 2) / 1.1)));
    });
    const now = mod(Math.round(angle / STEP), count);
    if (now !== front) {
      front = now;
      // One tab stop: the photo straight ahead
      slots.forEach((slot, i) => {
        slot.tabIndex = i === now ? 0 : -1;
      });
    }
  }

  function request() {
    if (frame) return;
    lastTime = performance.now();
    frame = window.requestAnimationFrame(tick);
  }

  function tick(now) {
    frame = 0;
    const dt = Math.min(0.05, Math.max(0, (now - lastTime) / 1000));
    lastTime = now;

    if (mode === "spring") {
      let left = dt;
      while (left > 0) {
        const h = Math.min(left, 1 / 120);
        velocity += (-STIFFNESS * (angle - target) - DAMPING * velocity) * h;
        angle += velocity * h;
        left -= h;
      }
      if (Math.abs(angle - target) < 0.0004 && Math.abs(velocity) < 0.004) comeToRest();
    } else if (mode === "tween") {
      const t = clamp((now - tween.start) / tween.ms);
      angle = tween.from + (target - tween.from) * EASE_IN_OUT_FN(t);
      if (t >= 1) comeToRest();
    } else if (mode === "idle") {
      angle += IDLE * dt;
    }

    draw();
    if (mode === "spring" || mode === "tween" || mode === "idle") request();
  }

  function comeToRest() {
    angle = target;
    velocity = 0;
    mode = "rest";
    restUntil = performance.now() + REST;
    window.clearTimeout(restTimer);
    restTimer = window.setTimeout(wake, REST + 20);
  }

  /* Start or stop the idle turn, depending on who is watching */
  function wake() {
    const still =
      REDUCED ||
      hold.hover ||
      hold.focus ||
      hold.offscreen ||
      hold.view ||
      document.hidden ||
      performance.now() < restUntil;
    if (mode === "idle" && still) mode = "rest";
    else if (mode === "rest" && !still) {
      mode = "idle";
      request();
    }
  }

  function tweenTo(next, ms) {
    target = next;
    if (REDUCED && ms > 200) ms = 0;
    if (ms <= 0) {
      comeToRest();
      draw();
      return;
    }
    tween = { from: angle, start: performance.now(), ms };
    mode = "tween";
    request();
  }

  /* G4: one photo on, or back */
  function stepBy(direction) {
    const base = mode === "tween" || mode === "spring" ? target : Math.round(angle / STEP) * STEP;
    tweenTo(base + direction * STEP, REDUCED ? 0 : 250);
    return mod(Math.round(target / STEP), count);
  }

  /* Bring a photo straight ahead without travel (behind the full-size view) */
  function jumpTo(index) {
    const here = Math.round(angle / STEP);
    let delta = mod(index - here, count);
    if (delta > count / 2) delta -= count;
    target = (here + delta) * STEP;
    comeToRest();
    draw();
  }

  /* G3: let go */
  function release(speed) {
    if (REDUCED) {
      tweenTo(Math.round(angle / STEP) * STEP, 200); // nearest photo, no carry
      return;
    }
    velocity = speed;
    target = Math.round((angle + speed * 0.3) / STEP) * STEP;
    mode = "spring";
    request();
  }

  /* ---- drag and swipe ---- */
  function speedOf(samples, now) {
    const recent = samples.filter((sample) => now - sample.t <= 100);
    if (recent.length < 2) return 0;
    const first = recent[0];
    const latest = recent[recent.length - 1];
    const dt = (latest.t - first.t) / 1000;
    return dt > 0 ? (latest.x - first.x) / dt : 0; // px a second
  }

  ring.addEventListener("pointerdown", (event) => {
    if (pointer || (event.pointerType === "mouse" && event.button !== 0)) return; // one finger only
    pointer = {
      id: event.pointerId,
      x: event.clientX,
      from: angle,
      dragging: false,
      samples: [{ t: event.timeStamp, x: event.clientX }],
    };
    // Catch the ring wherever it is
    if (mode !== "rest") {
      mode = "rest";
      velocity = 0;
    }
  });

  ring.addEventListener("pointermove", (event) => {
    if (!pointer || event.pointerId !== pointer.id) return;
    if (!pointer.dragging) {
      if (Math.abs(event.clientX - pointer.x) < TAP) return;
      pointer.dragging = true;
      pointer.x = event.clientX; // track from here, so the ring does not jump
      pointer.from = angle;
      mode = "drag";
      ring.classList.add("is-dragging");
      try {
        ring.setPointerCapture(event.pointerId);
      } catch (err) {
        /* the pointer has already gone */
      }
    }
    angle = pointer.from - (event.clientX - pointer.x) / radius; // 1:1 at the far point
    pointer.samples.push({ t: event.timeStamp, x: event.clientX });
    if (pointer.samples.length > 8) pointer.samples.shift();
    draw();
  });

  function pointerEnd(event) {
    if (!pointer || event.pointerId !== pointer.id) return;
    const { dragging, samples } = pointer;
    pointer = null;
    ring.classList.remove("is-dragging");
    if (dragging) {
      draggedAt = performance.now();
      const speed = event.type === "pointerup" ? speedOf(samples, event.timeStamp) : 0;
      release(-speed / radius);
    } else {
      release(0); // a tap: square up on the nearest photo
    }
  }
  ring.addEventListener("pointerup", pointerEnd);
  ring.addEventListener("pointercancel", pointerEnd);

  // The click that ends a drag is not a tap on a photo
  ring.addEventListener(
    "click",
    (event) => {
      if (performance.now() - draggedAt < 350) {
        event.preventDefault();
        event.stopPropagation();
      }
    },
    true
  );
  ring.addEventListener("dragstart", (event) => event.preventDefault());

  /* ---- controls and keyboard ---- */
  if (prevBtn) prevBtn.addEventListener("click", () => stepBy(-1));
  if (nextBtn) nextBtn.addEventListener("click", () => stepBy(1));

  ring.addEventListener("keydown", (event) => {
    if (event.key !== "ArrowLeft" && event.key !== "ArrowRight") return;
    event.preventDefault();
    const next = stepBy(event.key === "ArrowRight" ? 1 : -1);
    slots[next].focus({ preventScroll: true });
  });

  /* ---- when the ring holds still ---- */
  ring.addEventListener("pointerenter", (event) => {
    if (event.pointerType !== "mouse") return;
    hold.hover = true;
    wake();
  });
  ring.addEventListener("pointerleave", () => {
    hold.hover = false;
    wake();
  });
  section.addEventListener("focusin", (event) => {
    hold.focus = event.target.matches(":focus-visible");
    wake();
  });
  section.addEventListener("focusout", () => {
    hold.focus = false;
    wake();
  });
  document.addEventListener("visibilitychange", wake);
  if ("IntersectionObserver" in window) {
    new IntersectionObserver(([entry]) => {
      hold.offscreen = !entry.isIntersecting;
      wake();
    }).observe(ring);
  } else {
    hold.offscreen = false;
  }

  measure();
  let measureFrame = 0;
  window.addEventListener("resize", () => {
    window.cancelAnimationFrame(measureFrame);
    measureFrame = window.requestAnimationFrame(measure);
  });
  wake();

  /* ---- the full-size view ---- */
  let showing = 0;
  let closing = false;
  let playing = [];

  function animate(node, keyframes, ms) {
    if (!node || !node.animate) return Promise.resolve();
    const animation = node.animate(keyframes, { duration: ms, easing: EASE_OUT_CSS, fill: "both" });
    playing.push(animation);
    return animation.finished.catch(() => {});
  }

  function clearAnimations() {
    playing.forEach((animation) => animation.cancel());
    playing = [];
  }

  /* The transform that puts the view where a photo sits in the ring */
  function fromSlot(index) {
    const a = slots[index].getBoundingClientRect();
    const b = view.getBoundingClientRect();
    if (!a.width || !b.width) return "none";
    const dx = a.left + a.width / 2 - (b.left + b.width / 2);
    const dy = a.top + a.height / 2 - (b.top + b.height / 2);
    return `translate(${round3(dx)}px, ${round3(dy)}px) scale(${round3(a.width / b.width)}, ${round3(a.height / b.height)})`;
  }

  /* The full-size file is fetched only now. Until it arrives the small
     one, already here, stands in behind it. */
  function show(index) {
    showing = mod(index, count);
    const item = GALLERY[showing];
    view.textContent = "";
    view.style.backgroundImage = `url("${thumbOf(showing)}")`;
    const img = photo({
      src: `${PHOTO_FOLDERS.gallery}${item.file}.webp`,
      w: GALLERY_SIZE.w,
      h: GALLERY_SIZE.h,
      alt: item.alt,
      lazy: false,
    });
    img.onerror = () => {
      img.remove();
      view.style.backgroundImage = "";
      view.append(placeholder(label(showing)));
    };
    view.append(img);
  }

  function openView(index) {
    if (!canOpen || dialog.open) return;
    closing = false;
    show(index);
    html.classList.add("rise-lock");
    hold.view = true;
    wake();
    dialog.showModal();
    if (viewClose) viewClose.focus({ preventScroll: true });

    clearAnimations();
    const settle = () => {
      clearAnimations();
      jumpTo(showing); // out of sight, the ring turns to face this photo
    };
    if (REDUCED) {
      animate(dialog, [{ opacity: 0 }, { opacity: 1 }], 150).then(settle);
    } else {
      animate(ground, [{ opacity: 0 }, { opacity: 1 }], 350);
      animate(viewBar, [{ opacity: 0 }, { opacity: 1 }], 350);
      animate(view, [{ transform: fromSlot(showing) }, { transform: "none" }], 350).then(settle);
    }
  }

  function closeView() {
    if (!canOpen || !dialog.open || closing) return;
    closing = true;
    clearAnimations();
    view.style.transform = "";
    jumpTo(showing);
    const done = () => dialog.open && dialog.close();
    if (REDUCED) {
      animate(dialog, [{ opacity: 1 }, { opacity: 0 }], 150).then(done);
    } else {
      animate(ground, [{ opacity: 1 }, { opacity: 0 }], 250);
      animate(viewBar, [{ opacity: 1 }, { opacity: 0 }], 250);
      animate(view, [{ transform: "none" }, { transform: fromSlot(showing) }], 250).then(done);
    }
  }

  /* Change the photo. `travel` is the direction a swipe was already moving. */
  function change(direction, travel) {
    if (closing) return;
    // The next slot that holds a photograph; empty ones are passed over
    let next = showing;
    do next = mod(next + direction, count);
    while (next !== showing && !holdsPhoto(next));
    if (next === showing) return;
    const swap = () => {
      show(next);
      jumpTo(showing);
    };
    clearAnimations();
    if (!travel || REDUCED) {
      view.style.transform = "";
      swap();
      if (REDUCED) animate(view, [{ opacity: 0 }, { opacity: 1 }], 150).then(clearAnimations);
      return;
    }
    const from = view.style.transform || "translateX(0px)";
    view.style.transform = "";
    const off = -direction * window.innerWidth * 0.6;
    animate(view, [{ transform: from, opacity: 1 }, { transform: `translateX(${off}px)`, opacity: 0 }], 180)
      .then(() => {
        clearAnimations();
        swap();
        return animate(
          view,
          [{ transform: `translateX(${direction * 80}px)`, opacity: 0 }, { transform: "none", opacity: 1 }],
          250
        );
      })
      .then(clearAnimations);
  }

  if (canOpen) {
    if (viewPrev) viewPrev.addEventListener("click", () => change(-1));
    if (viewNext) viewNext.addEventListener("click", () => change(1));
    if (viewClose) viewClose.addEventListener("click", closeView);
    if (ground) ground.addEventListener("click", closeView);

    dialog.addEventListener("keydown", (event) => {
      if (event.key === "ArrowLeft") change(-1);
      else if (event.key === "ArrowRight") change(1);
    });
    dialog.addEventListener("cancel", (event) => {
      event.preventDefault(); // Esc: close the same way as the button
      closeView();
    });
    dialog.addEventListener("close", () => {
      clearAnimations();
      closing = false;
      view.style.transform = "";
      view.textContent = "";
      html.classList.remove("rise-lock");
      hold.view = false;
      restUntil = performance.now() + REST;
      window.clearTimeout(restTimer);
      restTimer = window.setTimeout(wake, REST + 20);
      slots[showing].focus({ preventScroll: true });
      wake();
    });

    // Swipe: the photo follows the finger, then leaves or comes back
    let swipe = null;
    view.addEventListener("pointerdown", (event) => {
      if (swipe || closing || (event.pointerType === "mouse" && event.button !== 0)) return;
      clearAnimations();
      swipe = { id: event.pointerId, x: event.clientX, samples: [{ t: event.timeStamp, x: event.clientX }] };
      try {
        view.setPointerCapture(event.pointerId);
      } catch (err) {
        /* the pointer has already gone */
      }
    });
    view.addEventListener("pointermove", (event) => {
      if (!swipe || event.pointerId !== swipe.id) return;
      view.style.transform = `translateX(${round3(event.clientX - swipe.x)}px)`;
      swipe.samples.push({ t: event.timeStamp, x: event.clientX });
      if (swipe.samples.length > 8) swipe.samples.shift();
    });
    const swipeEnd = (event) => {
      if (!swipe || event.pointerId !== swipe.id) return;
      const dx = event.clientX - swipe.x;
      const speed = event.type === "pointerup" ? speedOf(swipe.samples, event.timeStamp) : 0;
      swipe = null;
      const far = Math.abs(dx) > 60;
      const flick = Math.abs(speed) > 500 && Math.abs(dx) > 12 && Math.sign(speed) === Math.sign(dx);
      if (event.type === "pointerup" && (far || flick)) {
        change(dx < 0 ? 1 : -1, true);
        return;
      }
      const from = view.style.transform || "none";
      view.style.transform = "";
      animate(view, [{ transform: from }, { transform: "none" }], 200).then(clearAnimations);
    };
    view.addEventListener("pointerup", swipeEnd);
    view.addEventListener("pointercancel", swipeEnd);
  }
}

/* --------------------------------------------------------------------------
   7f. Close: the arc rises from below to its place above the heading and
   the Glow brightens, as the section scrolls in (C1). Tracked, no easing.
   -------------------------------------------------------------------------- */
function setUpClose() {
  const section = document.querySelector("[data-rise-closing]");
  const arc = section && section.querySelector("[data-rise-close-arc]");
  const glow = section && section.querySelector("[data-rise-close-glow]");
  if (!arc || REDUCED || !HAS_GSAP) return;

  const set = (self) => {
    const left = 1 - self.progress; // 1 = not yet risen
    arc.style.transform =
      left > 0 ? `translate3d(0, ${Math.round(left * 0.45 * window.innerHeight)}px, 0)` : "";
    if (glow) glow.style.opacity = left > 0 ? String(round3(1 - 0.8 * left)) : "";
  };
  set(
    window.ScrollTrigger.create({
      trigger: section,
      start: "top bottom",
      end: "top 35%",
      onUpdate: set,
      onRefresh: set,
    })
  );
}

/* --------------------------------------------------------------------------
   Start sections 2 to 8
   -------------------------------------------------------------------------- */
function initSections() {
  html.classList.toggle("rise-reduced", REDUCED);
  if (HAS_GSAP) window.gsap.registerPlugin(window.ScrollTrigger);

  [
    renderSpeakers,
    renderAwards,
    setUpAwardLight,
    renderMovementPhotos,
    setUpEvening, // first of the movement: it changes the page's height
    setUpPrologue,
    setUpNumbers,
    setUpTilt,
    setUpGallery,
    setUpClose,
  ].forEach((step) => {
    try {
      step();
    } catch (err) {
      console.error(`[rise] ${step.name} failed to start`, err);
    }
  });

  // Everything is drawn: measure every scroll position again, and once
  // more when the web fonts have changed the height of the text
  if (HAS_GSAP) {
    const refresh = () => window.ScrollTrigger.refresh();
    refresh();
    if (document.fonts && document.fonts.ready) document.fonts.ready.then(refresh);
  }
}

initSections();
