import { initOpticalScene } from "./optical-scene.js";

const canvas = document.getElementById("optical-canvas");
const chapterReadout = document.getElementById("chapter-readout");
const motionToggle = document.getElementById("motion-toggle");
const progressIndicator = document.getElementById("progress-indicator");
const scrollCue = document.getElementById("scroll-cue");
const chapters = Array.from(document.querySelectorAll(".chapter"));
const revealBlocks = Array.from(document.querySelectorAll("[data-reveal]"));
const glassCards = Array.from(document.querySelectorAll(".glass-card"));

// 初始化 3D 光学场景，若 WebGL 不可用则优雅降级到 CSS 光学层
const sceneApi = canvas ? initOpticalScene(canvas) : null;
if (sceneApi) {
  requestAnimationFrame(() => {
    document.body.classList.add("scene-ready");
  });
} else {
  document.body.classList.add("no-webgl");
}

// 尊重系统减少动态效果偏好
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
  motionToggle.addEventListener("click", () => {
    applyStillMode(!isStillMode);
  });
}

reducedMotionQuery.addEventListener("change", (e) => {
  applyStillMode(e.matches);
});

// 鼠标缓慢阻尼视差（桌面端）
window.addEventListener(
  "pointermove",
  (e) => {
    if (e.pointerType === "touch") return;
    const nx = (e.clientX / window.innerWidth) * 2 - 1;
    const ny = (e.clientY / window.innerHeight) * 2 - 1;
    if (sceneApi) {
      sceneApi.setPointer(nx, ny);
    }
  },
  { passive: true }
);

window.addEventListener(
  "pointerleave",
  () => {
    if (sceneApi) {
      sceneApi.setPointer(0, 0);
    }
  },
  { passive: true }
);

// 移动端单指轻滑视差（不阻碍原生竖向滚动）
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
    if (sceneApi) {
      sceneApi.setPointer(0, 0);
    }
  },
  { passive: true }
);

// 暗玻璃卡片光标柔光扫掠（21st.dev 细节）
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
}

// 滚动进度计算与右侧极细指示器更新
function readScrollProgress() {
  const maxScroll = Math.max(1, document.documentElement.scrollHeight - window.innerHeight);
  return Math.max(0, Math.min(1, window.scrollY / maxScroll));
}

let smoothedUiScroll = readScrollProgress();

function updateChapterLabel(progress) {
  if (!chapterReadout || chapters.length === 0) return;
  const idx = Math.min(chapters.length - 1, Math.floor(progress * chapters.length + 0.12));
  const label = chapters[idx].dataset.label;
  if (label && chapterReadout.textContent !== label) {
    chapterReadout.textContent = label;
  }
}

function onScroll() {
  const progress = readScrollProgress();
  if (sceneApi) {
    sceneApi.setScroll(progress);
  }
  updateChapterLabel(progress);
  if (scrollCue) {
    scrollCue.classList.toggle("is-hidden", window.scrollY > 48);
  }
}

window.addEventListener("scroll", onScroll, { passive: true });
window.addEventListener("resize", onScroll, { passive: true });
onScroll();

// 右侧进度轨平滑追踪
function tickUi() {
  requestAnimationFrame(tickUi);
  const target = sceneApi ? sceneApi.getSmoothedScroll() : readScrollProgress();
  smoothedUiScroll += (target - smoothedUiScroll) * 0.14;

  if (progressIndicator && progressIndicator.parentElement) {
    const trackH = progressIndicator.parentElement.clientHeight;
    const indH = progressIndicator.clientHeight;
    const travel = Math.max(0, trackH - indH);
    progressIndicator.style.transform = "translate3d(0, " + (smoothedUiScroll * travel).toFixed(2) + "px, 0)";
  }
}
requestAnimationFrame(tickUi);

// 章节渐进显现
if ("IntersectionObserver" in window) {
  const io = new IntersectionObserver(
    (entries) => {
      for (const entry of entries) {
        if (entry.isIntersecting) {
          entry.target.classList.add("is-visible");
        }
      }
    },
    { threshold: 0.16, rootMargin: "0px 0px -6% 0px" }
  );

  for (const el of revealBlocks) {
    io.observe(el);
  }
} else {
  for (const el of revealBlocks) {
    el.classList.add("is-visible");
  }
}

// 首屏标题立即显现
const heroReveal = document.querySelector(".chapter-hero [data-reveal]");
if (heroReveal) {
  requestAnimationFrame(() => heroReveal.classList.add("is-visible"));
}
