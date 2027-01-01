import { initOpticalScene } from "./optical-scene.js";

const canvas = document.getElementById("optical-canvas");
const fallbackCanvas = document.getElementById("fallback-canvas");
const chapterReadout = document.getElementById("chapter-readout");
const motionToggle = document.getElementById("motion-toggle");
const progressIndicator = document.getElementById("progress-indicator");
const scrollCue = document.getElementById("scroll-cue");
const returnTopBtn = document.getElementById("return-top-btn");
const reticle = document.getElementById("reticle");
const apertureVignette = document.getElementById("aperture-vignette");

const chapters = Array.from(document.querySelectorAll(".chapter"));
const focusBlocks = Array.from(document.querySelectorAll("[data-focus]"));
const glassCards = Array.from(document.querySelectorAll(".glass-card"));
const modeButtons = Array.from(document.querySelectorAll(".mode-btn"));
const railNodes = Array.from(document.querySelectorAll(".rail-node"));

const teleAlt = document.getElementById("tele-alt");
const teleFlux = document.getElementById("tele-flux");
const teleFocal = document.getElementById("tele-focal");
const teleDisp = document.getElementById("tele-disp");
const teleTilt = document.getElementById("tele-tilt");

// 初始化 3D 光学与行星场景；若 WebGL 不可用则启用 Canvas 2D 回退
const sceneApi = canvas ? initOpticalScene(canvas) : null;
if (sceneApi) {
  requestAnimationFrame(() => {
    document.body.classList.add("scene-ready");
  });
} else {
  document.body.classList.add("no-webgl");
  initFallback2D(fallbackCanvas);
}

// 静谧模式与系统偏好
const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let isStillMode = reducedMotionQuery.matches;

function applyStillMode(next) {
  isStillMode = Boolean(next);
  document.body.classList.toggle("still-mode", isStillMode);
  if (motionToggle) {
    motionToggle.setAttribute("aria-pressed", String(isStillMode));
    motionToggle.textContent = isStillMode ? "动态" : "静谧";
  }
  if (sceneApi) {
    sceneApi.setStillMode(isStillMode);
  }
}

applyStillMode(isStillMode);

if (motionToggle) {
  motionToggle.addEventListener("click", () => applyStillMode(!isStillMode));
}
reducedMotionQuery.addEventListener("change", (e) => applyStillMode(e.matches));

// 光学氛围模式切换（沉光 / 夜城 / 流涌 / 深空）
for (const btn of modeButtons) {
  btn.addEventListener("click", () => {
    const mode = btn.dataset.mode;
    for (const other of modeButtons) {
      const active = other === btn;
      other.classList.toggle("is-active", active);
      other.setAttribute("aria-pressed", String(active));
    }
    if (sceneApi && mode) {
      sceneApi.setMode(mode);
    }
  });
}

// 归零返回首章
if (returnTopBtn) {
  returnTopBtn.addEventListener("click", () => {
    window.scrollTo({ top: 0, behavior: isStillMode ? "auto" : "smooth" });
  });
}

// 鼠标缓慢阻尼视差 + 桌面端极细准星
let reticleX = window.innerWidth * 0.5;
let reticleY = window.innerHeight * 0.5;
let targetReticleX = reticleX;
let targetReticleY = reticleY;
let hasPointer = false;

window.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType === "touch") return;
    hasPointer = true;
    targetReticleX = e.clientX;
    targetReticleY = e.clientY;
    if (reticle) reticle.classList.add("is-active");

    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    if (sceneApi) sceneApi.setPointer(nx, ny);
  },
  { passive: true }
);

window.addEventListener(
  "pointerleave",
  () => {
    if (reticle) reticle.classList.remove("is-active");
    if (sceneApi) sceneApi.setPointer(0, 0);
  },
  { passive: true }
);

// 交互元素悬停放大准星
const hoverables = document.querySelectorAll("a, button, .glass-card");
for (const el of hoverables) {
  el.addEventListener("pointerenter", () => {
    if (reticle) reticle.classList.add("is-hover");
  });
  el.addEventListener("pointerleave", () => {
    if (reticle) reticle.classList.remove("is-hover");
  });
}

// 卡片 1px 径向高光细边追踪 + 联动 3D 场景焦点
for (const card of glassCards) {
  card.addEventListener(
    "pointermove",
    (e) => {
      const rect = card.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;
      card.style.setProperty("--mx", x.toFixed(1) + "%");
      card.style.setProperty("--my", y.toFixed(1) + "%");
    },
    { passive: true }
  );

  const nodeName = card.dataset.focusNode;
  if (nodeName) {
    card.addEventListener("pointerenter", () => {
      if (sceneApi) sceneApi.setFocusNode(nodeName);
    });
    card.addEventListener("pointerleave", () => {
      if (sceneApi) sceneApi.setFocusNode(null);
    });
  }
}

// 移动端单指轻滑视差
let touchActive = false;
window.addEventListener(
  "touchstart",
  (e) => {
    if (e.touches.length !== 1) return;
    touchActive = true;
    const t = e.touches[0];
    if (sceneApi) {
      sceneApi.setPointer((t.clientX / window.innerWidth) * 2 - 1, (t.clientY / window.innerHeight) * 2 - 1);
    }
  },
  { passive: true }
);
window.addEventListener(
  "touchmove",
  (e) => {
    if (!touchActive || e.touches.length !== 1) return;
    const t = e.touches[0];
    if (sceneApi) {
      sceneApi.setPointer((t.clientX / window.innerWidth) * 2 - 1, (t.clientY / window.innerHeight) * 2 - 1);
    }
  },
  { passive: true }
);
window.addEventListener(
  "touchend",
  () => {
    touchActive = false;
    if (sceneApi) sceneApi.setPointer(0, 0);
  },
  { passive: true }
);

function readScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.max(0, Math.min(1, window.scrollY / maxScroll));
}

function updateActiveChapter(progress) {
  if (chapters.length === 0) return;
  const idx = Math.min(chapters.length - 1, Math.floor(progress * chapters.length + 0.14));
  const label = chapters[idx].dataset.label;
  if (chapterReadout && label && chapterReadout.textContent !== label) {
    chapterReadout.textContent = label;
  }
  railNodes.forEach((node, i) => {
    node.classList.toggle("is-active", i === idx);
  });
}

function onScroll() {
  const progress = readScrollProgress();
  if (sceneApi) sceneApi.setScroll(progress);
  updateActiveChapter(progress);
  if (scrollCue) {
    scrollCue.classList.toggle("is-hidden", window.scrollY > 56);
  }
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll, { passive: true });
onScroll();

// 主 UI 动画循环：连续景深对焦、实时遥测、速度光圈呼吸、进度轨与准星
let smoothedUiScroll = readScrollProgress();
let frameCount = 0;

function tickUi() {
  requestAnimationFrame(tickUi);
  frameCount++;

  const metrics = sceneApi
    ? sceneApi.getMetrics()
    : { scroll: readScrollProgress(), velocity: 0, dispersion: 0.42, fluxBoost: 1.0, mode: "sunk" };

  smoothedUiScroll += (metrics.scroll - smoothedUiScroll) * 0.16;

  // CSS 速度变量（驱动标题轻微色散与光圈呼吸）
  const velClamped = Math.min(1, metrics.velocity * 0.85);
  document.documentElement.style.setProperty("--vel", velClamped.toFixed(3));

  if (apertureVignette) {
    apertureVignette.style.opacity = (0.86 + velClamped * 0.14).toFixed(3);
  }

  // 右侧进度轨
  if (progressIndicator && progressIndicator.parentElement) {
    const trackH = progressIndicator.parentElement.clientHeight;
    const indH = progressIndicator.clientHeight;
    const travel = Math.max(0, trackH - indH);
    progressIndicator.style.transform =
      "translate3d(0, " + (smoothedUiScroll * travel).toFixed(2) + "px, 0)";
  }

  // 桌面端阻尼准星
  if (hasPointer && reticle) {
    reticleX += (targetReticleX - reticleX) * 0.18;
    reticleY += (targetReticleY - reticleY) * 0.18;
    reticle.style.transform =
      "translate3d(" + reticleX.toFixed(1) + "px, " + reticleY.toFixed(1) + "px, 0)";
  }

  // 章节连续光学景深对焦（Rack-Focus）
  if (!isStillMode) {
    const vh = window.innerHeight;
    const center = vh * 0.5;
    for (let i = 0; i < focusBlocks.length; i++) {
      const el = focusBlocks[i];
      const rect = el.getBoundingClientRect();
      const elCenter = rect.top + rect.height * 0.5;
      const normDist = (elCenter - center) / (vh * 0.88);
      const absD = Math.min(1.3, Math.abs(normDist));

      // 首章在顶部时保持完全清晰
      const isHeroTop = i === 0 && window.scrollY < vh * 0.18;
      const eff = isHeroTop ? 0 : Math.max(0, absD - 0.18);

      const blurPx = Math.min(7.5, eff * 6.8);
      const scale = 1 - Math.min(0.065, eff * 0.055);
      const opacity = Math.max(0.18, 1 - eff * 0.85);
      const yOffset = normDist * -18;

      el.style.filter = blurPx > 0.15 ? "blur(" + blurPx.toFixed(2) + "px)" : "none";
      el.style.opacity = opacity.toFixed(3);
      el.style.transform =
        "translate3d(0, " + yOffset.toFixed(1) + "px, 0) scale(" + scale.toFixed(4) + ")";
    }
  }

  // 实时遥测读数（每 4 帧刷新一次，平滑且省开销）
  if (frameCount % 4 === 0) {
    const s = metrics.scroll;
    const alt = 486 - Math.sin(s * Math.PI) * 192 - metrics.velocity * 24;
    const flux = (9.4 + metrics.fluxBoost * 6.2 + metrics.velocity * 18.4);
    const focal = 85 - Math.sin(s * Math.PI) * 38 + metrics.velocity * 14;
    const tilt = 23.4 + (s - 0.5) * 6.8;

    if (teleAlt) teleAlt.textContent = alt.toFixed(1) + " km";
    if (teleFlux) teleFlux.textContent = flux.toFixed(1) + " T/s";
    if (teleFocal) teleFocal.textContent = Math.round(focal) + " mm";
    if (teleDisp) teleDisp.textContent = metrics.dispersion.toFixed(2);
    if (teleTilt) teleTilt.textContent = tilt.toFixed(1) + "°";
  }
}

requestAnimationFrame(tickUi);

// WebGL 不可用时的 Canvas 2D 轨道地球与光弧回退渲染
function initFallback2D(cvs) {
  if (!cvs) return;
  const ctx = cvs.getContext("2d");
  if (!ctx) return;

  const draw = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const w = window.innerWidth;
    const h = window.innerHeight;
    cvs.width = w * dpr;
    cvs.height = h * dpr;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);

    const cx = w * 0.5;
    const cy = h * 0.5;
    const r = Math.min(w, h) * 0.24;

    const bg = ctx.createRadialGradient(cx, cy, r * 0.1, cx, cy, Math.max(w, h) * 0.7);
    bg.addColorStop(0, "#0e1d36");
    bg.addColorStop(0.5, "#050912");
    bg.addColorStop(1, "#020306");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, w, h);

    // 大气光环
    const halo = ctx.createRadialGradient(cx, cy, r * 0.88, cx, cy, r * 1.28);
    halo.addColorStop(0, "rgba(120, 190, 255, 0.42)");
    halo.addColorStop(0.5, "rgba(80, 150, 235, 0.12)");
    halo.addColorStop(1, "rgba(0, 0, 0, 0)");
    ctx.fillStyle = halo;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.28, 0, Math.PI * 2);
    ctx.fill();

    // 暗球与同轴镜环
    const globe = ctx.createRadialGradient(cx - r * 0.35, cy - r * 0.25, r * 0.1, cx, cy, r);
    globe.addColorStop(0, "#1c3f6e");
    globe.addColorStop(0.65, "#0a1526");
    globe.addColorStop(1, "#04070e");
    ctx.fillStyle = globe;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();

    ctx.strokeStyle = "rgba(229, 202, 160, 0.36)";
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(cx, cy, r * 1.38, 0, Math.PI * 2);
    ctx.stroke();
  };

  draw();
  window.addEventListener("resize", draw);
}
