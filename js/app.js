import * as THREE from "../vendor/three.module.min.js";
import { SITE_CONTENT } from "./content.js";
import { sound } from "./audio.js";
import { createRoomScene } from "./room.js";

const reducedMotionQuery = window.matchMedia("(prefers-reduced-motion: reduce)");
let reducedMotion = reducedMotionQuery.matches;
reducedMotionQuery.addEventListener?.("change", (e) => {
  reducedMotion = e.matches;
});

// ============================================================
// DOM 引用
// ============================================================
const canvas = document.getElementById("room-canvas");
const introCurtain = document.getElementById("intro-curtain");
const skipIntroBtn = document.getElementById("skip-intro-btn");
const hoverLabel = document.getElementById("hover-label");
const robotBubble = document.getElementById("robot-bubble");
const toastEl = document.getElementById("toast");
const bottomHint = document.getElementById("bottom-hint");
const panelOverlay = document.getElementById("panel-overlay");
const panelCard = document.getElementById("panel-card");
const panelTitle = document.getElementById("panel-title");
const panelBadge = document.getElementById("panel-badge");
const panelBody = document.getElementById("panel-body");
const panelBackBtn = document.getElementById("panel-back-btn");

const eggBtn = document.getElementById("egg-btn");
const soundBtn = document.getElementById("sound-btn");
const quickBtn = document.getElementById("quick-btn");
const quickBrowseEl = document.getElementById("quick-browse");

// ============================================================
// 状态管理（彩蛋、昼夜、快速浏览、单词卡、电脑窗口）
// ============================================================
const EGG_STORAGE_KEY = "midnight_ai_room_eggs_v1";
let foundEggs = new Set();
try {
  const saved = JSON.parse(localStorage.getItem(EGG_STORAGE_KEY) || "[]");
  if (Array.isArray(saved)) saved.forEach((id) => foundEggs.add(id));
} catch (_) {
  // 无痕或禁用存储时优雅降级为内存状态
}

let isDayMode = false;
let isQuickMode = false;
let activePanelId = null;
let robotDialogueIdx = 0;
let lampClickCount = 0;
let robotClickCount = 0;
let bubbleTimeout = null;
let toastTimeout = null;

// VOXIS 单词卡状态
let currentBook = "全部";
let currentCardIdx = 0;
let isCardFlipped = false;

// 电脑桌面窗口 z-index
let topWindowZ = 10;

// ============================================================
// 工具函数：Toast、机器人气泡、彩蛋更新
// ============================================================
function showToast(text, duration = 3200) {
  toastEl.textContent = text;
  toastEl.classList.add("visible");
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => {
    toastEl.classList.remove("visible");
  }, duration);
}

function showRobotBubble(text, duration = 4200) {
  robotBubble.textContent = text;
  robotBubble.classList.add("visible");
  clearTimeout(bubbleTimeout);
  bubbleTimeout = setTimeout(() => {
    robotBubble.classList.remove("visible");
  }, duration);
}

function updateEggHud() {
  eggBtn.textContent = `✨ 已发现 ${foundEggs.size}/3`;
}

function unlockEgg(id) {
  const cfg = SITE_CONTENT.easterEggs[id];
  if (!cfg) return;
  const isNew = !foundEggs.has(id);
  foundEggs.add(id);
  try {
    localStorage.setItem(EGG_STORAGE_KEY, JSON.stringify([...foundEggs]));
  } catch (_) {}
  updateEggHud();
  sound.playEasterEgg();
  showToast(isNew ? `🎉 ${cfg.message}` : `✨ ${cfg.title}`, 3800);
}

updateEggHud();

// ============================================================
// 昼夜切换
// ============================================================
function setDayMode(day, silent = false) {
  isDayMode = Boolean(day);
  document.body.classList.toggle("day-mode", isDayMode);
  if (room) {
    room.state.targetDay = isDayMode ? 1 : 0;
  }
  if (!silent) {
    sound.playDayNight(isDayMode);
    showToast(isDayMode ? "☀️ 已切换到白天模式" : "🌙 已切换到深夜模式", 2400);
  }
  // 如果当前打开的是窗户面板或快速浏览，同步刷新按钮文案
  const winToggle = document.getElementById("window-daynight-btn");
  if (winToggle) {
    winToggle.textContent = isDayMode ? "🌙 切换回深夜模式" : "☀️ 切换到白天模式";
  }
  const winTitle = document.getElementById("window-mode-title");
  const winDesc = document.getElementById("window-mode-desc");
  if (winTitle && winDesc) {
    winTitle.textContent = isDayMode ? SITE_CONTENT.windowPanel.dayTitle : SITE_CONTENT.windowPanel.nightTitle;
    winDesc.textContent = isDayMode ? SITE_CONTENT.windowPanel.dayDesc : SITE_CONTENT.windowPanel.nightDesc;
  }
  const qbDayBtn = document.getElementById("qb-day-btn");
  if (qbDayBtn) {
    qbDayBtn.textContent = isDayMode ? "🌙 切回深夜" : "☀️ 切换白天";
  }
}

// ============================================================
// 面板渲染：6 个物件 + 彩蛋提示面板
// ============================================================
function openPanel(id) {
  activePanelId = id;
  panelCard.classList.toggle("compact", id === "window" || id === "mailbox" || id === "eggs");
  panelBody.innerHTML = "";
  panelBadge.style.display = "none";

  if (id === "computer") {
    panelTitle.textContent = SITE_CONTENT.objects.computer.name;
    panelBadge.textContent = SITE_CONTENT.computer.osTitle;
    panelBadge.className = "badge";
    panelBadge.style.display = "inline-block";
    renderComputerOS(panelBody);
  } else if (id === "bookshelf") {
    panelTitle.textContent = SITE_CONTENT.objects.bookshelf.name;
    panelBadge.textContent = "23,384 词 · 纯离线";
    panelBadge.className = "badge";
    panelBadge.style.display = "inline-block";
    renderVoxisPanel(panelBody);
  } else if (id === "phone") {
    panelTitle.textContent = SITE_CONTENT.phone.title;
    panelBadge.textContent = SITE_CONTENT.phone.badge;
    panelBadge.className = "badge warm";
    panelBadge.style.display = "inline-block";
    renderPhonePanel(panelBody);
  } else if (id === "tv") {
    panelTitle.textContent = SITE_CONTENT.tv.title;
    panelBadge.textContent = SITE_CONTENT.tv.badge;
    panelBadge.className = "badge warm";
    panelBadge.style.display = "inline-block";
    renderTvPanel(panelBody);
  } else if (id === "window") {
    panelTitle.textContent = SITE_CONTENT.objects.window.name;
    panelBadge.textContent = "实时光影";
    panelBadge.className = "badge";
    panelBadge.style.display = "inline-block";
    renderWindowPanel(panelBody);
  } else if (id === "mailbox") {
    panelTitle.textContent = SITE_CONTENT.mailbox.title;
    renderMailboxPanel(panelBody);
  } else if (id === "eggs") {
    panelTitle.textContent = `屋里的隐藏彩蛋（已发现 ${foundEggs.size}/3）`;
    renderEggsPanel(panelBody);
  }

  panelOverlay.classList.add("open");
  bottomHint.classList.add("hidden");
  hoverLabel.classList.remove("visible");
}

function closePanel() {
  if (!activePanelId) return;
  activePanelId = null;
  panelOverlay.classList.remove("open");
  bottomHint.classList.remove("hidden");
  focusTargetId = null;
  sound.playWhoosh();
}

panelBackBtn.addEventListener("click", closePanel);
panelOverlay.addEventListener("click", (e) => {
  if (e.target === panelOverlay) closePanel();
});
window.addEventListener("keydown", (e) => {
  if (e.key === "Escape" && activePanelId) closePanel();
});

// 1. 电脑：可拖动窗口桌面系统
function renderComputerOS(container) {
  const desktop = document.createElement("div");
  desktop.className = "os-desktop";
  desktop.innerHTML = `
    <div class="os-topbar">
      <span>🖥️ ${SITE_CONTENT.computer.osTitle}</span>
      <span>${SITE_CONTENT.computer.hint}</span>
    </div>
    <div class="os-icons" id="os-icons"></div>
  `;
  container.appendChild(desktop);

  const iconsWrap = desktop.querySelector("#os-icons");
  const openWindows = new Map();

  function spawnWindow(proj, offsetIdx = 0) {
    if (openWindows.has(proj.id)) {
      const existing = openWindows.get(proj.id);
      existing.style.zIndex = String(++topWindowZ);
      return;
    }
    const win = document.createElement("div");
    win.className = "os-window";
    win.dataset.projectId = proj.id;
    win.style.zIndex = String(++topWindowZ);
    const isSmall = window.innerWidth <= 640;
    const initLeft = isSmall ? 12 : Math.min(148 + offsetIdx * 28, 320);
    const initTop = isSmall ? 116 + offsetIdx * 18 : 54 + offsetIdx * 26;
    win.style.left = `${initLeft}px`;
    win.style.top = `${initTop}px`;

    const highlightsHtml = proj.highlights.map((h) => `<li>${h}</li>`).join("");
    win.innerHTML = `
      <div class="os-win-bar">
        <span class="os-win-title">${proj.icon} ${proj.title} · ${proj.status}</span>
        <button class="os-win-close" type="button" aria-label="关闭窗口">×</button>
      </div>
      <div class="os-win-body">
        <strong>${proj.subtitle}</strong>
        <p style="margin:6px 0 8px;">${proj.summary}</p>
        <ul>${highlightsHtml}</ul>
        <div class="os-win-note">${proj.note}</div>
      </div>
    `;

    win.addEventListener("pointerdown", () => {
      win.style.zIndex = String(++topWindowZ);
    });

    win.querySelector(".os-win-close").addEventListener("click", () => {
      sound.playClick();
      win.remove();
      openWindows.delete(proj.id);
    });

    // 鼠标 & 触屏拖拽标题栏
    const bar = win.querySelector(".os-win-bar");
    let dragging = false;
    let startX = 0;
    let startY = 0;
    let origL = 0;
    let origT = 0;

    bar.addEventListener("pointerdown", (e) => {
      if (e.target.closest(".os-win-close")) return;
      dragging = true;
      startX = e.clientX;
      startY = e.clientY;
      origL = parseFloat(win.style.left) || 0;
      origT = parseFloat(win.style.top) || 0;
      bar.setPointerCapture(e.pointerId);
    });

    bar.addEventListener("pointermove", (e) => {
      if (!dragging) return;
      const dx = e.clientX - startX;
      const dy = e.clientY - startY;
      const maxL = Math.max(8, desktop.clientWidth - win.offsetWidth - 8);
      const maxT = Math.max(40, desktop.clientHeight - 48);
      win.style.left = `${Math.max(8, Math.min(maxL, origL + dx))}px`;
      win.style.top = `${Math.max(40, Math.min(maxT, origT + dy))}px`;
    });

    const endDrag = () => {
      dragging = false;
    };
    bar.addEventListener("pointerup", endDrag);
    bar.addEventListener("pointercancel", endDrag);

    desktop.appendChild(win);
    openWindows.set(proj.id, win);
  }

  SITE_CONTENT.computer.projects.forEach((proj, idx) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "os-icon-btn";
    btn.innerHTML = `<span class="os-icon-emoji">${proj.icon}</span><span>${proj.title}</span>`;
    btn.addEventListener("click", () => {
      sound.playClick();
      spawnWindow(proj, idx);
    });
    iconsWrap.appendChild(btn);
  });

  // 默认打开 VOXIS 窗口
  spawnWindow(SITE_CONTENT.computer.projects[0], 0);
}

// 2. 书架：VOXIS 可翻转单词卡（3D 面板 & 快速浏览共用）
function renderVoxisPanel(container) {
  const data = SITE_CONTENT.bookshelf;
  const statsHtml = data.stats
    .map(
      (s) => `
      <div class="stat-box">
        <div class="stat-label">${s.label}</div>
        <div class="stat-value">${s.value}</div>
      </div>`
    )
    .join("");

  container.innerHTML = `
    <div class="voxis-stats">${statsHtml}</div>
    <div class="book-tabs" data-role="book-tabs"></div>
    <div class="flashcard-stage">
      <div class="flashcard" data-role="flashcard" tabindex="0" role="button" aria-label="点击翻转单词卡">
        <div class="flashcard-face flashcard-front">
          <span class="badge" data-role="fc-book"></span>
          <div class="fc-word" data-role="fc-word"></div>
          <div class="fc-phonetic" data-role="fc-phonetic"></div>
          <div class="fc-hint">点击卡片翻转查看释义与例句</div>
        </div>
        <div class="flashcard-face flashcard-back">
          <span class="badge warm" data-role="fc-pos"></span>
          <div class="fc-meaning" data-role="fc-meaning"></div>
          <p class="fc-example" data-role="fc-example"></p>
          <div class="fc-hint" style="margin-top:10px;">再次点击翻回正面</div>
        </div>
      </div>
    </div>
    <div class="fc-controls">
      <button type="button" class="btn-secondary" data-role="fc-prev">← 上一个</button>
      <span data-role="fc-counter" style="font-size:0.86rem;color:var(--text-muted);"></span>
      <button type="button" class="btn-secondary" data-role="fc-next">下一个 →</button>
    </div>
    <div class="notice-bar">🚧 ${data.underConstructionNote}</div>
  `;

  const tabsWrap = container.querySelector('[data-role="book-tabs"]');
  const cardEl = container.querySelector('[data-role="flashcard"]');
  const bookEl = container.querySelector('[data-role="fc-book"]');
  const wordEl = container.querySelector('[data-role="fc-word"]');
  const phoneticEl = container.querySelector('[data-role="fc-phonetic"]');
  const posEl = container.querySelector('[data-role="fc-pos"]');
  const meaningEl = container.querySelector('[data-role="fc-meaning"]');
  const exampleEl = container.querySelector('[data-role="fc-example"]');
  const counterEl = container.querySelector('[data-role="fc-counter"]');

  function getFiltered() {
    if (currentBook === "全部") return data.flashcards;
    return data.flashcards.filter((c) => c.book === currentBook);
  }

  function refreshCard() {
    const list = getFiltered();
    if (currentCardIdx >= list.length) currentCardIdx = 0;
    const item = list[currentCardIdx];
    bookEl.textContent = item.book;
    wordEl.textContent = item.word;
    phoneticEl.textContent = item.phonetic;
    posEl.textContent = `${item.book} · ${item.pos}`;
    meaningEl.textContent = item.meaning;
    exampleEl.textContent = item.example;
    counterEl.textContent = `${currentCardIdx + 1} / ${list.length}`;
    cardEl.classList.toggle("flipped", isCardFlipped);
  }

  data.books.forEach((b) => {
    const btn = document.createElement("button");
    btn.type = "button";
    btn.className = "tab-btn" + (b === currentBook ? " active" : "");
    btn.textContent = b;
    btn.addEventListener("click", () => {
      sound.playClick();
      currentBook = b;
      currentCardIdx = 0;
      isCardFlipped = false;
      tabsWrap.querySelectorAll(".tab-btn").forEach((t) => t.classList.remove("active"));
      btn.classList.add("active");
      refreshCard();
    });
    tabsWrap.appendChild(btn);
  });

  const flipCard = () => {
    isCardFlipped = !isCardFlipped;
    sound.playFlip();
    cardEl.classList.toggle("flipped", isCardFlipped);
  };
  cardEl.addEventListener("click", flipCard);
  cardEl.addEventListener("keydown", (e) => {
    if (e.key === "Enter" || e.key === " ") {
      e.preventDefault();
      flipCard();
    }
  });

  container.querySelector('[data-role="fc-prev"]').addEventListener("click", () => {
    const list = getFiltered();
    currentCardIdx = (currentCardIdx - 1 + list.length) % list.length;
    isCardFlipped = false;
    sound.playClick();
    refreshCard();
  });

  container.querySelector('[data-role="fc-next"]').addEventListener("click", () => {
    const list = getFiltered();
    currentCardIdx = (currentCardIdx + 1) % list.length;
    isCardFlipped = false;
    sound.playClick();
    refreshCard();
  });

  refreshCard();
}

// 3. 手机：AI 操控安卓手机实验室
function renderPhonePanel(container) {
  const data = SITE_CONTENT.phone;
  const itemsHtml = data.cards
    .map(
      (c) => `
      <div class="info-item">
        <h4>${c.title}</h4>
        <p>${c.text}</p>
      </div>`
    )
    .join("");
  container.innerHTML = `
    <div class="phone-frame">
      <div class="phone-notch"></div>
      <p style="margin:0 0 10px;font-size:0.9rem;line-height:1.55;color:#e7e5ff;">${data.description}</p>
      <div class="info-stack">${itemsHtml}</div>
    </div>
  `;
}

// 4. 电视：视频作品
function renderTvPanel(container) {
  const data = SITE_CONTENT.tv;
  const chHtml = data.channels
    .map(
      (ch) => `
      <div class="tv-ch-card">
        <div class="tv-ch-num">${ch.ch} · ${ch.status}</div>
        <h4>${ch.title}</h4>
        <p>${ch.desc}</p>
      </div>`
    )
    .join("");
  container.innerHTML = `
    <div class="tv-screen">
      <div class="tv-channels">${chHtml}</div>
    </div>
  `;
}

// 5. 窗户：昼夜切换控制面板
function renderWindowPanel(container) {
  const wp = SITE_CONTENT.windowPanel;
  container.innerHTML = `
    <p id="window-mode-title" style="margin:0 0 6px;font-size:1.1rem;font-weight:700;">
      ${isDayMode ? wp.dayTitle : wp.nightTitle}
    </p>
    <p id="window-mode-desc" style="margin:0 0 16px;color:var(--text-muted);line-height:1.6;">
      ${isDayMode ? wp.dayDesc : wp.nightDesc}
    </p>
    <button type="button" id="window-daynight-btn" class="btn-primary">
      ${isDayMode ? "🌙 切换回深夜模式" : "☀️ 切换到白天模式"}
    </button>
  `;
  container.querySelector("#window-daynight-btn").addEventListener("click", () => {
    setDayMode(!isDayMode);
  });
}

// 6. 信箱：联系方式
function renderMailboxPanel(container) {
  const data = SITE_CONTENT.mailbox;
  const rows = data.links
    .map((item) => {
      if (item.url) {
        return `
          <a class="contact-row" href="${item.url}" target="_blank" rel="noopener noreferrer">
            <div>
              <strong>${item.label}</strong>
              <div style="font-size:0.84rem;color:var(--text-muted);margin-top:2px;">${item.value}</div>
            </div>
            <span class="badge">前往 ↗</span>
          </a>`;
      }
      return `
        <div class="contact-row">
          <div>
            <strong>${item.label}</strong>
            <div style="font-size:0.84rem;color:var(--text-muted);margin-top:2px;">${item.value}</div>
          </div>
          <span class="badge warm">${item.status}</span>
        </div>`;
    })
    .join("");
  container.innerHTML = `
    <p style="margin:0 0 14px;color:var(--text-muted);font-size:0.9rem;">${data.subtitle}</p>
    <div class="contact-list">${rows}</div>
  `;
}

// 彩蛋进度提示面板
function renderEggsPanel(container) {
  const list = Object.values(SITE_CONTENT.easterEggs)
    .map((egg) => {
      const unlocked = foundEggs.has(egg.id);
      return `
        <div class="contact-row" style="margin-bottom:8px;">
          <div>
            <strong>${unlocked ? "✅ " + egg.title : "🔒 未发现彩蛋"}</strong>
            <div style="font-size:0.84rem;color:var(--text-muted);margin-top:3px;">
              ${unlocked ? egg.message : "线索：" + egg.hint}
            </div>
          </div>
          <span class="badge ${unlocked ? "" : "warm"}">${unlocked ? "已解锁" : "待发现"}</span>
        </div>`;
    })
    .join("");
  container.innerHTML = list;
}

// ============================================================
// 快速浏览模式（普通列表页 + 自动降级）
// ============================================================
function renderQuickBrowse(fallbackReason = "") {
  const c = SITE_CONTENT;
  quickBrowseEl.innerHTML = `
    <div class="qb-inner">
      <div class="qb-hero">
        <h1>${c.siteTitle}</h1>
        <p>${c.siteSubtitle}</p>
        ${fallbackReason ? `<div class="notice-bar">💡 ${fallbackReason}</div>` : ""}
        <div style="display:flex;flex-wrap:wrap;gap:10px;margin-top:14px;">
          <button type="button" id="qb-day-btn" class="btn-secondary">${isDayMode ? "🌙 切回深夜" : "☀️ 切换白天"}</button>
          ${webglReady ? '<button type="button" id="qb-back-3d" class="btn-primary">🏠 返回 3D 小屋</button>' : ""}
        </div>
      </div>

      <section class="qb-section">
        <h2>🖥️ 项目列表（电脑）</h2>
        <div class="qb-grid">
          ${c.computer.projects
            .map(
              (p) => `
            <div class="qb-item">
              <h3>${p.icon} ${p.title} <span class="badge ${p.status === "装修中" ? "warm" : ""}">${p.status}</span></h3>
              <p>${p.summary}</p>
              <p style="margin-top:6px;color:var(--warm-lamp);">${p.note}</p>
            </div>`
            )
            .join("")}
        </div>
      </section>

      <section class="qb-section">
        <h2>📚 VOXIS 单词卡（书架）</h2>
        <div id="qb-voxis-slot"></div>
      </section>

      <section class="qb-section">
        <h2>📱 ${c.phone.title} <span class="badge warm">${c.phone.badge}</span></h2>
        <p style="margin:0 0 12px;color:var(--text-muted);">${c.phone.description}</p>
        <div class="qb-grid">
          ${c.phone.cards.map((card) => `<div class="qb-item"><h3>${card.title}</h3><p>${card.text}</p></div>`).join("")}
        </div>
      </section>

      <section class="qb-section">
        <h2>📺 ${c.tv.title} <span class="badge warm">${c.tv.badge}</span></h2>
        <div class="qb-grid">
          ${c.tv.channels.map((ch) => `<div class="qb-item"><h3>${ch.ch} · ${ch.title}</h3><p>${ch.desc}</p></div>`).join("")}
        </div>
      </section>

      <section class="qb-section">
        <h2>📮 ${c.mailbox.title}</h2>
        <div id="qb-mailbox-slot"></div>
      </section>
    </div>
  `;

  renderVoxisPanel(quickBrowseEl.querySelector("#qb-voxis-slot"));
  renderMailboxPanel(quickBrowseEl.querySelector("#qb-mailbox-slot"));

  quickBrowseEl.querySelector("#qb-day-btn").addEventListener("click", () => {
    setDayMode(!isDayMode);
  });
  const back3d = quickBrowseEl.querySelector("#qb-back-3d");
  if (back3d) {
    back3d.addEventListener("click", () => setQuickMode(false));
  }
}

function setQuickMode(on, fallbackReason = "") {
  isQuickMode = Boolean(on);
  document.body.classList.toggle("quick-mode", isQuickMode);
  quickBtn.textContent = isQuickMode ? "🏠 返回 3D" : "📋 快速浏览";
  quickBtn.classList.toggle("active", isQuickMode);
  if (isQuickMode) {
    closePanel();
    finishIntroImmediate();
    renderQuickBrowse(fallbackReason);
  }
}

// ============================================================
// HUD 按钮绑定
// ============================================================
soundBtn.addEventListener("click", () => {
  const on = sound.toggle();
  soundBtn.textContent = on ? "🔊 音效开" : "🔇 音效关";
  soundBtn.classList.toggle("active", on);
});

quickBtn.addEventListener("click", () => {
  sound.playClick();
  setQuickMode(!isQuickMode);
});

eggBtn.addEventListener("click", () => {
  sound.playClick();
  if (isQuickMode) setQuickMode(false);
  openPanel("eggs");
});

// ============================================================
// 3D WebGL 场景初始化、镜头动画与交互
// ============================================================
let renderer = null;
let camera = null;
let room = null;
let webglReady = false;

let introDone = false;
let introElapsed = 0;

let orbitYawOffset = 0;
let orbitPitchOffset = 0;
let focusTargetId = null;

const camCurrentPos = new THREE.Vector3(11, 9.5, 11);
const camCurrentLook = new THREE.Vector3(0, 1.05, -0.15);
const tmpVec = new THREE.Vector3();

function getBaseCameraVectors() {
  const aspect = window.innerWidth / Math.max(1, window.innerHeight);
  // 手机竖屏自动拉远，保证整个房间完整居中
  const baseDist = aspect < 1 ? (11.4 / Math.max(aspect, 0.38)) * 0.98 : 11.4;
  const yaw = Math.PI / 4 + orbitYawOffset;
  const pitch = 0.62 + orbitPitchOffset;
  const lookY = aspect < 1 ? 0.95 : 1.05;
  const pos = new THREE.Vector3(
    Math.cos(pitch) * Math.sin(yaw) * baseDist,
    Math.sin(pitch) * baseDist + 0.55,
    Math.cos(pitch) * Math.cos(yaw) * baseDist
  );
  const look = new THREE.Vector3(0, lookY, -0.15);
  return { pos, look };
}

function finishIntroImmediate() {
  if (introDone) return;
  introDone = true;
  introCurtain.classList.add("hidden");
  skipIntroBtn.classList.add("hidden");
  if (room) {
    room.state.lampOnProgress = 1;
    room.state.robotWaveTimer = reducedMotion ? 0 : 2.2;
  }
  const { pos, look } = getBaseCameraVectors();
  camCurrentPos.copy(pos);
  camCurrentLook.copy(look);
  if (camera) {
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);
  }
  if (!isQuickMode) {
    showRobotBubble(SITE_CONTENT.introGreeting, 4500);
  }
}

skipIntroBtn.addEventListener("click", () => {
  sound.playClick();
  finishIntroImmediate();
});

function init3D() {
  try {
    renderer = new THREE.WebGLRenderer({
      canvas,
      antialias: true,
      powerPreference: "high-performance"
    });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.08;

    camera = new THREE.PerspectiveCamera(
      34,
      window.innerWidth / Math.max(1, window.innerHeight),
      0.1,
      80
    );

    room = createRoomScene();
    webglReady = true;

    // 初始镜头位置（开场推进起点）
    const { pos, look } = getBaseCameraVectors();
    camCurrentPos.copy(pos).multiplyScalar(1.42);
    camCurrentPos.y += 1.6;
    camCurrentLook.copy(look);
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);

    if (reducedMotion) {
      finishIntroImmediate();
    }

    canvas.addEventListener("webglcontextlost", (e) => {
      e.preventDefault();
      webglReady = false;
      setQuickMode(true, "检测到图形上下文中断，已自动切换到快速浏览模式。");
    });

    bind3DInteractions();
    startLoop();
  } catch (err) {
    console.warn("WebGL unavailable, falling back to Quick Browse:", err);
    webglReady = false;
    setQuickMode(true, "当前设备不支持 WebGL，已自动进入快速浏览模式。");
  }
}

// ============================================================
// 射线检测与交互（桌面悬停/点击 + 手机单指轻转/点击）
// ============================================================
const raycaster = new THREE.Raycaster();
const pointerNdc = new THREE.Vector2();

function getInteractiveHit(clientX, clientY) {
  if (!room || !camera) return null;
  const rect = canvas.getBoundingClientRect();
  pointerNdc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  pointerNdc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(pointerNdc, camera);
  const targets = Object.values(room.interactives).map((entry) => entry.group);
  const hits = raycaster.intersectObjects(targets, true);
  for (const hit of hits) {
    let cur = hit.object;
    while (cur) {
      if (cur.userData && cur.userData.interactiveId) {
        return cur.userData.interactiveId;
      }
      cur = cur.parent;
    }
  }
  return null;
}

function getLabelText(id) {
  if (SITE_CONTENT.objects[id]) return SITE_CONTENT.objects[id].name;
  if (id === "robot") return "小机器人 · 点我聊天";
  if (id === "lamp") return "暖橙台灯";
  if (id === "coffee") return "热咖啡";
  return "";
}

function handleObjectClick(id) {
  if (!id || !room) return;

  if (id === "robot") {
    robotClickCount++;
    sound.playRobot();
    room.state.robotWaveTimer = 1.8;
    const line = SITE_CONTENT.robotDialogues[robotDialogueIdx % SITE_CONTENT.robotDialogues.length];
    robotDialogueIdx++;
    showRobotBubble(line, 4200);
    if (robotClickCount === 5) {
      room.state.robotDanceTimer = 3.6;
      unlockEgg("robot");
      robotClickCount = 0;
    }
    return;
  }

  if (id === "lamp") {
    lampClickCount++;
    sound.playLamp();
    if (lampClickCount >= 5) {
      room.state.partyMode = !room.state.partyMode;
      lampClickCount = 0;
      if (room.state.partyMode) {
        unlockEgg("lamp");
      } else {
        showToast("💡 派对灯已关闭，恢复暖橙台灯", 2400);
      }
    } else if (lampClickCount === 3 && !foundEggs.has("lamp")) {
      showToast("💡 台灯微微闪了一下…再多点几下试试？", 1800);
    }
    return;
  }

  if (id === "coffee") {
    room.state.coffeeBurstTimer = 3.2;
    unlockEgg("coffee");
    return;
  }

  // 6 个主要物件：飞镜头 + 打开内容
  if (room.interactives[id] && room.interactives[id].focusPos) {
    focusTargetId = id;
    sound.playWhoosh();
    if (id === "window") {
      setDayMode(!isDayMode);
    }
    openPanel(id);
  }
}

function bind3DInteractions() {
  let pointerDown = false;
  let downX = 0;
  let downY = 0;
  let lastX = 0;
  let lastY = 0;
  let movedDist = 0;

  canvas.addEventListener("pointerdown", (e) => {
    if (!introDone || activePanelId || isQuickMode) return;
    pointerDown = true;
    downX = lastX = e.clientX;
    downY = lastY = e.clientY;
    movedDist = 0;
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener("pointermove", (e) => {
    if (!room || isQuickMode) return;
    const rect = canvas.getBoundingClientRect();
    room.state.pointerNdc.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    room.state.pointerNdc.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

    if (pointerDown && !activePanelId) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      movedDist += Math.hypot(dx, dy);
      lastX = e.clientX;
      lastY = e.clientY;
      if (movedDist > 6) {
        orbitYawOffset = THREE.MathUtils.clamp(orbitYawOffset - dx * 0.0042, -0.38, 0.38);
        orbitPitchOffset = THREE.MathUtils.clamp(orbitPitchOffset + dy * 0.0028, -0.15, 0.16);
      }
      return;
    }

    // 桌面鼠标悬停发光与名称浮标
    if (e.pointerType === "mouse" && introDone && !activePanelId) {
      const hitId = getInteractiveHit(e.clientX, e.clientY);
      room.setHovered(hitId);
      if (hitId) {
        canvas.style.cursor = "pointer";
        hoverLabel.textContent = getLabelText(hitId);
        hoverLabel.style.left = `${e.clientX}px`;
        hoverLabel.style.top = `${e.clientY}px`;
        hoverLabel.classList.add("visible");
      } else {
        canvas.style.cursor = "grab";
        hoverLabel.classList.remove("visible");
      }
    }
  });

  canvas.addEventListener("pointerup", (e) => {
    if (!pointerDown) return;
    pointerDown = false;
    const totalMove = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (totalMove <= 10 && !activePanelId && introDone) {
      const hitId = getInteractiveHit(e.clientX, e.clientY);
      if (hitId) handleObjectClick(hitId);
    }
  });

  canvas.addEventListener("pointercancel", () => {
    pointerDown = false;
  });

  window.addEventListener("resize", () => {
    if (!renderer || !camera) return;
    camera.aspect = window.innerWidth / Math.max(1, window.innerHeight);
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
  });
}

// ============================================================
// 主渲染循环 + 低帧率自动降级保护
// ============================================================
function updateRobotBubblePosition() {
  if (!room || !camera || !robotBubble.classList.contains("visible")) return;
  tmpVec.copy(room.robotGroup.position);
  tmpVec.y += 1.45;
  tmpVec.project(camera);
  const x = (tmpVec.x * 0.5 + 0.5) * window.innerWidth;
  const y = (-tmpVec.y * 0.5 + 0.5) * window.innerHeight;
  const halfW = Math.min(145, (robotBubble.offsetWidth || 240) / 2 + 12);
  robotBubble.style.left = `${Math.max(halfW, Math.min(window.innerWidth - halfW, x))}px`;
  robotBubble.style.top = `${Math.max(84, Math.min(window.innerHeight - 60, y))}px`;
}

function startLoop() {
  let prev = performance.now();
  let elapsed = 0;
  let lowFpsSeconds = 0;
  let frameSamples = 0;
  let sampleTime = 0;

  function tick(now) {
    requestAnimationFrame(tick);
    if (!webglReady || isQuickMode) {
      prev = now;
      return;
    }

    const dt = Math.min(0.05, (now - prev) / 1000);
    prev = now;
    elapsed += dt;

    // 帧率监测：仅在开场完成后持续极度卡顿 (< 8 FPS 连续 5 秒) 时自动切快速浏览
    if (introDone) {
      frameSamples++;
      sampleTime += dt;
      if (sampleTime >= 1.0) {
        const fps = frameSamples / sampleTime;
        if (fps < 8) {
          lowFpsSeconds += sampleTime;
          if (lowFpsSeconds >= 5) {
            setQuickMode(true, "检测到画面帧率较低，已自动切换为流畅的快速浏览模式。");
            return;
          }
        } else {
          lowFpsSeconds = 0;
        }
        frameSamples = 0;
        sampleTime = 0;
      }
    }

    // 开场动画序列：黑屏 -> 台灯亮起 -> 镜头推进 -> 小机器人挥手欢迎
    if (!introDone) {
      introElapsed += dt;
      if (introElapsed > 0.35 && !introCurtain.classList.contains("fade-out")) {
        introCurtain.classList.add("fade-out");
      }
      if (introElapsed > 0.45) {
        room.state.lampOnProgress = Math.min(1, (introElapsed - 0.45) / 0.7);
      }
      if (introElapsed > 2.65) {
        finishIntroImmediate();
      }
    }

    // 镜头平滑目标
    let desiredPos;
    let desiredLook;
    if (focusTargetId && room.interactives[focusTargetId]?.focusPos) {
      desiredPos = room.interactives[focusTargetId].focusPos;
      desiredLook = room.interactives[focusTargetId].focusLookAt;
    } else {
      const base = getBaseCameraVectors();
      desiredPos = base.pos;
      desiredLook = base.look;
    }

    const lerpRate = reducedMotion ? 1 : Math.min(1, dt * (introDone ? 5.2 : 2.1));
    camCurrentPos.lerp(desiredPos, lerpRate);
    camCurrentLook.lerp(desiredLook, lerpRate);
    camera.position.copy(camCurrentPos);
    camera.lookAt(camCurrentLook);

    room.update(dt, elapsed, reducedMotion);
    renderer.render(room.scene, camera);
    updateRobotBubblePosition();
  }

  requestAnimationFrame(tick);
}

// 供自动化测试精准定位 3D 物件屏幕坐标（只读）
window.__roomGetScreenPos = (id) => {
  if (!room || !camera || !room.interactives[id]) return null;
  const box = new THREE.Box3().setFromObject(room.interactives[id].group);
  const center = new THREE.Vector3();
  box.getCenter(center);
  center.project(camera);
  return {
    x: (center.x * 0.5 + 0.5) * window.innerWidth,
    y: (-center.y * 0.5 + 0.5) * window.innerHeight
  };
};

init3D();
