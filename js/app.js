import { createOpticalScene } from "./optical-scene.js";

/**
 * Continuous Damped Interaction Controller
 * - Frame-rate-independent exponential damping for pointer & scroll
 * - Desktop mouse-follow + mobile single-finger touch drag parallax
 * - Smooth continuous scroll-driven choreography for 3D scene & frosted glass cards
 * - Graceful CSS optical fallback if WebGL is unavailable
 */

const CHAPTERS = [
  { index: "01 / 04", label: "OPTICAL CORE" },
  { index: "02 / 04", label: "DISPERSION" },
  { index: "03 / 04", label: "SPATIAL DEPTH" },
  { index: "04 / 04", label: "STILLNESS" },
];

const canvas = document.getElementById("optical-canvas");
const fallbackEl = document.getElementById("css-fallback");
const cursorHalo = document.getElementById("cursor-halo");
const hudIndex = document.getElementById("hud-index");
const hudChapter = document.getElementById("hud-chapter");
const railFill = document.getElementById("rail-fill");
const railStops = Array.from(document.querySelectorAll(".rail-stop"));
const chapterPlanes = Array.from(document.querySelectorAll(".chapter-plane"));
const glassCards = Array.from(document.querySelectorAll(".glass-card"));
const motionToggle = document.getElementById("motion-toggle");
const motionLabel = document.getElementById("motion-label");
const backToTopBtn = document.getElementById("back-to-top");

const prefersReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
let calmMode = prefersReduced;

function syncMotionToggleUI() {
  motionToggle.setAttribute("aria-pressed", String(calmMode));
  motionLabel.textContent = calmMode ? "静谧模式" : "光学动态";
}
syncMotionToggleUI();

motionToggle.addEventListener("click", () => {
  calmMode = !calmMode;
  syncMotionToggleUI();
});

let opticalScene = null;
try {
  opticalScene = createOpticalScene(canvas);
} catch (err) {
  console.warn("WebGL unavailable, activating CSS optical fallback:", err);
  canvas.hidden = true;
  fallbackEl.hidden = false;
}

const state = {
  scrollTarget: 0,
  scrollCurrent: 0,
  pointerTargetX: 0,
  pointerTargetY: 0,
  pointerCurrentX: 0,
  pointerCurrentY: 0,
  cursorPxX: window.innerWidth * 0.5,
  cursorPxY: window.innerHeight * 0.5,
  cursorTargetPxX: window.innerWidth * 0.5,
  cursorTargetPxY: window.innerHeight * 0.5,
  hasPointer: false,
  activeChapter: 0,
};

function getScrollRatio() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.max(0, Math.min(1, window.scrollY / maxScroll));
}

state.scrollTarget = getScrollRatio();
state.scrollCurrent = state.scrollTarget;

window.addEventListener(
  "scroll",
  () => {
    state.scrollTarget = getScrollRatio();
  },
  { passive: true }
);

window.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType === "touch") return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    state.pointerTargetX = Math.max(-1, Math.min(1, nx));
    state.pointerTargetY = Math.max(-1, Math.min(1, ny));
    state.cursorTargetPxX = e.clientX;
    state.cursorTargetPxY = e.clientY;
    if (!state.hasPointer) {
      state.hasPointer = true;
      cursorHalo.classList.add("is-visible");
    }
    updateCardSheens(e.clientX, e.clientY);
  },
  { passive: true }
);

window.addEventListener("pointerleave", () => {
  state.pointerTargetX = 0;
  state.pointerTargetY = 0;
  cursorHalo.classList.remove("is-visible");
  state.hasPointer = false;
});

window.addEventListener(
  "touchstart",
  (e) => {
    if (!e.touches.length) return;
    const t = e.touches[0];
    state.pointerTargetX = Math.max(-1, Math.min(1, (t.clientX / window.innerWidth) * 2 - 1));
    state.pointerTargetY = Math.max(-1, Math.min(1, (t.clientY / window.innerHeight) * 2 - 1));
    updateCardSheens(t.clientX, t.clientY);
  },
  { passive: true }
);

window.addEventListener(
  "touchmove",
  (e) => {
    if (!e.touches.length) return;
    const t = e.touches[0];
    state.pointerTargetX = Math.max(-1, Math.min(1, (t.clientX / window.innerWidth) * 2 - 1));
    state.pointerTargetY = Math.max(-1, Math.min(1, (t.clientY / window.innerHeight) * 2 - 1));
    updateCardSheens(t.clientX, t.clientY);
  },
  { passive: true }
);

window.addEventListener(
  "touchend",
  () => {
    state.pointerTargetX *= 0.35;
    state.pointerTargetY *= 0.35;
  },
  { passive: true }
);

function updateCardSheens(clientX, clientY) {
  for (const card of glassCards) {
    const rect = card.getBoundingClientRect();
    if (rect.width === 0 || rect.height === 0) continue;
    const x = ((clientX - rect.left) / rect.width) * 100;
    const y = ((clientY - rect.top) / rect.height) * 100;
    card.style.setProperty("--mx", x.toFixed(1) + "%");
    card.style.setProperty("--my", y.toFixed(1) + "%");
  }
}

railStops.forEach((btn) => {
  btn.addEventListener("click", () => {
    const ratio = parseFloat(btn.dataset.scrollTarget || "0");
    const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
    window.scrollTo({
      top: ratio * maxScroll,
      behavior: calmMode ? "auto" : "smooth",
    });
  });
});

backToTopBtn.addEventListener("click", () => {
  window.scrollTo({
    top: 0,
    behavior: calmMode ? "auto" : "smooth",
  });
});

window.addEventListener("resize", () => {
  if (opticalScene) opticalScene.resize();
  state.scrollTarget = getScrollRatio();
});

function updateOverlay(scroll, px, py) {
  railFill.style.transform = "scaleY(" + Math.max(0.02, scroll).toFixed(4) + ")";

  let nearest = 0;
  let bestDist = Infinity;
  chapterPlanes.forEach((plane, idx) => {
    const center = parseFloat(plane.dataset.center || "0");
    const dist = Math.abs(scroll - center);
    if (dist < bestDist) {
      bestDist = dist;
      nearest = idx;
    }

    const span = parseFloat(plane.dataset.span || "0.28");
    const signed = (scroll - center) / span;
    const absNorm = Math.min(1, Math.abs(signed));

    const opacity = Math.pow(Math.cos(absNorm * Math.PI * 0.5), 1.65);
    const translateY = -signed * (calmMode ? 24 : 58);
    const scale = 1 - absNorm * (calmMode ? 0.015 : 0.04);

    if (opacity < 0.01) {
      plane.style.opacity = "0";
      plane.style.visibility = "hidden";
      plane.style.pointerEvents = "none";
    } else {
      plane.style.opacity = opacity.toFixed(4);
      plane.style.visibility = "visible";
      plane.style.transform =
        "translate3d(0, " + translateY.toFixed(2) + "px, 0) scale(" + scale.toFixed(4) + ")";
    }
  });

  if (nearest !== state.activeChapter) {
    state.activeChapter = nearest;
    hudIndex.textContent = CHAPTERS[nearest].index;
    hudChapter.textContent = CHAPTERS[nearest].label;
    railStops.forEach((s, i) => s.classList.toggle("is-active", i === nearest));
  }

  const tiltAmp = calmMode ? 1.5 : 5.2;
  const shiftAmp = calmMode ? 5 : 16;
  for (const card of glassCards) {
    const depth = parseFloat(card.dataset.depth || "1");
    const tx = -px * shiftAmp * depth;
    const ty = -py * (shiftAmp * 0.7) * depth;
    const rx = py * tiltAmp;
    const ry = -px * tiltAmp;
    card.style.transform =
      "translate3d(" +
      tx.toFixed(2) +
      "px, " +
      ty.toFixed(2) +
      "px, 0) rotateX(" +
      rx.toFixed(2) +
      "deg) rotateY(" +
      ry.toFixed(2) +
      "deg)";
  }

  if (!opticalScene && !fallbackEl.hidden) {
    const orbs = fallbackEl.querySelectorAll(".fallback-orb");
    orbs.forEach((orb, idx) => {
      const f = (idx + 1) * 14;
      orb.style.transform =
        "translate3d(" + (px * f).toFixed(1) + "px, " + (py * f - scroll * 40).toFixed(1) + "px, 0)";
    });
  }
}

let lastTime = performance.now();
const startTime = lastTime;

function tick(now) {
  const dt = Math.min(0.05, Math.max(0.001, (now - lastTime) / 1000));
  lastTime = now;
  const elapsed = (now - startTime) / 1000;

  const scrollSmooth = 1 - Math.exp(-(calmMode ? 8.0 : 5.4) * dt);
  const pointerSmooth = 1 - Math.exp(-(calmMode ? 6.0 : 3.6) * dt);
  const haloSmooth = 1 - Math.exp(-5.0 * dt);

  state.scrollCurrent += (state.scrollTarget - state.scrollCurrent) * scrollSmooth;
  state.pointerCurrentX += (state.pointerTargetX - state.pointerCurrentX) * pointerSmooth;
  state.pointerCurrentY += (state.pointerTargetY - state.pointerCurrentY) * pointerSmooth;
  state.cursorPxX += (state.cursorTargetPxX - state.cursorPxX) * haloSmooth;
  state.cursorPxY += (state.cursorTargetPxY - state.cursorPxY) * haloSmooth;

  if (state.hasPointer) {
    cursorHalo.style.transform =
      "translate3d(" + state.cursorPxX.toFixed(1) + "px, " + state.cursorPxY.toFixed(1) + "px, 0)";
  }

  updateOverlay(state.scrollCurrent, state.pointerCurrentX, state.pointerCurrentY);

  if (opticalScene) {
    opticalScene.render({
      time: elapsed,
      scroll: state.scrollCurrent,
      pointerX: state.pointerCurrentX,
      pointerY: state.pointerCurrentY,
      calm: calmMode,
    });
  }

  requestAnimationFrame(tick);
}

requestAnimationFrame(tick);
