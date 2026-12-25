import {
  ACTION_BY_ID,
  ACTION_CATALOG,
  detectFestival,
  pickAvailableAction,
} from './catalog.js';
import {
  MealtimeScheduler,
  PomodoroTimer,
  SedentaryTracker,
} from './reminders.js';

const { invoke } = window.__TAURI__.core;
const { listen } = window.__TAURI__.event;

// DOM refs
const petBox = document.getElementById('pet-box');
const fallbackPoster = document.getElementById('fallback-poster');
const videoA = document.getElementById('video-a');
const videoB = document.getElementById('video-b');
const festivalAura = document.getElementById('festival-aura');
const bubbleEl = document.getElementById('bubble');
const bubbleTextEl = document.getElementById('bubble-text');
const bubbleActionsEl = document.getElementById('bubble-actions');
const bubbleAckBtn = document.getElementById('bubble-ack-btn');
const particlesEl = document.getElementById('particles');
const quickMenu = document.getElementById('quick-menu');
const qmAffection = document.getElementById('qm-affection');
const qmPomo = document.getElementById('qm-pomo');
const qmPatrol = document.getElementById('qm-patrol');
const qmBubble = document.getElementById('qm-bubble');
const qmMute = document.getElementById('qm-mute');
const qmDnd = document.getElementById('qm-dnd');
const qmEdge = document.getElementById('qm-edge');
const pomoPill = document.getElementById('pomo-pill');
const pomoIcon = document.getElementById('pomo-icon');
const pomoTime = document.getElementById('pomo-time');

// Runtime state
let assetBaseUrl = 'http://petasset.localhost';
let prefs = {};
let installedWebm = new Set();
let lowRamWebm = new Set();
let installedSounds = new Set();
let workArea = { x: 0, y: 0, width: 1920, height: 1040, scaleFactor: 1, windowWidth: 280, windowHeight: 340 };
let winPos = { x: 1600, y: 700 };

// Video A/B double-buffering state
let activeSlot = 'A';
let currentActionId = 'idle';
let playToken = 0;
const recentRandomQueue = [];
const audioCache = new Map();

// Interaction & physics state
let isHovering = false;
let isDragging = false;
let menuOpen = false;
let physicsRaf = 0;
let patrolRaf = 0;
let patrolState = {
  walking: false,
  targetX: 0,
  dir: 1,
  nextMoveAt: 0,
  lastFrameAt: 0,
};
let bubbleHideTimer = 0;
let randomActionTimer = 0;
let savePosDebounce = 0;
let pendingAckType = null; // 'sedentary' | 'pomodoro' | null

// Extra Feature schedulers
const pomodoro = new PomodoroTimer();
const sedentary = new SedentaryTracker();
const mealtime = new MealtimeScheduler();

const PATROL_SPEED_PX = {
  chill: 30,
  normal: 54,
  lively: 88,
};

function assetUrl(category, filename) {
  return `${assetBaseUrl}/${category}/${filename}`;
}

function playSound(soundName) {
  if (prefs.muted || !soundName || !installedSounds.has(soundName)) return;
  try {
    let audio = audioCache.get(soundName);
    if (!audio) {
      audio = new Audio(assetUrl('sounds', `${soundName}.wav`));
      audioCache.set(soundName, audio);
    }
    audio.volume = Math.max(0, Math.min(1, prefs.volume ?? 0.7));
    audio.currentTime = 0;
    audio.play().catch(() => {});
  } catch {
    // Ignore autoplay restrictions before first interaction
  }
}

function spawnParticle(emoji = '♥') {
  const el = document.createElement('span');
  el.className = 'particle';
  el.textContent = emoji;
  const rect = petBox.getBoundingClientRect();
  const jitterX = (Math.random() - 0.5) * rect.width * 0.6;
  el.style.left = `${rect.left + rect.width / 2 + jitterX}px`;
  el.style.top = `${rect.top + rect.height * 0.25}px`;
  particlesEl.appendChild(el);
  setTimeout(() => el.remove(), 950);
}

/**
 * Releases an inactive `<video>` element's decoder buffer immediately to keep WebView2 RAM low.
 */
function releaseVideoElement(videoEl) {
  videoEl.onended = null;
  videoEl.onerror = null;
  videoEl.pause();
  videoEl.classList.remove('visible');
  if (videoEl.getAttribute('src')) {
    videoEl.removeAttribute('src');
    videoEl.load();
  }
}

/**
 * Zero-flicker A/B double-buffered VP9-Alpha WebM playback.
 */
function playAction(actionId, opts = {}) {
  const { forceLoop = null, bubbleText = null, ackType = null, silent = false } = opts;

  // Fallback gracefully if requested action is not installed
  let resolvedId = actionId;
  if (!installedWebm.has(resolvedId)) {
    if (installedWebm.has('idle')) {
      resolvedId = 'idle';
    } else {
      // No .webm downloaded yet: show idle.png with gentle breathing
      fallbackPoster.classList.add('visible', 'breathing');
      if (bubbleText) showBubble(bubbleText, { ackType });
      return;
    }
  }

  const meta = ACTION_BY_ID[resolvedId] || { id: resolvedId, loop: false };
  const shouldLoop = forceLoop !== null ? forceLoop : Boolean(meta.loop);
  currentActionId = resolvedId;

  const myToken = ++playToken;
  const incoming = activeSlot === 'A' ? videoB : videoA;
  const outgoing = activeSlot === 'A' ? videoA : videoB;

  const folder = prefs.lowRamMode && lowRamWebm.has(resolvedId) ? 'webm_320p' : 'webm';
  const src = assetUrl(folder, `${resolvedId}.webm`);

  incoming.onended = null;
  incoming.onerror = null;
  incoming.loop = shouldLoop;
  incoming.muted = true;
  incoming.src = src;

  let swapped = false;
  const finishSwap = () => {
    if (swapped || myToken !== playToken) {
      if (myToken !== playToken) releaseVideoElement(incoming);
      return;
    }
    swapped = true;
    activeSlot = activeSlot === 'A' ? 'B' : 'A';
    incoming.classList.add('visible');
    fallbackPoster.classList.remove('visible', 'breathing');

    // Release previous decoder buffer after crossfade completes (~120ms)
    setTimeout(() => {
      if (myToken === playToken) {
        releaseVideoElement(outgoing);
      }
    }, 130);
  };

  incoming.addEventListener('playing', finishSwap, { once: true });
  setTimeout(finishSwap, 450);

  incoming.onerror = () => {
    if (myToken === playToken && resolvedId !== 'idle') {
      playAction('idle');
    }
  };

  if (!shouldLoop) {
    incoming.onended = () => {
      if (myToken !== playToken) return;
      if (patrolState.walking) {
        playAction(pickMoveAction(), { forceLoop: true, silent: true });
      } else {
        playAction('idle', { silent: true });
      }
    };
  }

  incoming.play().catch(() => {
    finishSwap();
  });

  if (!silent && meta.sound) {
    playSound(meta.sound);
  }
  const textToShow = bubbleText ?? (!silent ? meta.bubble : null);
  if (textToShow) {
    showBubble(textToShow, { ackType });
  }
}

function showBubble(text, opts = {}) {
  const { durationMs = 5200, ackType = null, force = false } = opts;
  if (prefs.zeroBubble && !force && !ackType) return;

  clearTimeout(bubbleHideTimer);
  bubbleTextEl.textContent = text;
  pendingAckType = ackType;

  if (ackType === 'sedentary') {
    bubbleAckBtn.textContent = '已活动 / 喝水啦 ✨';
    bubbleActionsEl.classList.remove('hidden');
  } else if (ackType === 'pomodoro') {
    bubbleAckBtn.textContent = '收到！继续加油 💪';
    bubbleActionsEl.classList.remove('hidden');
  } else {
    bubbleActionsEl.classList.add('hidden');
  }

  // Position bubble right above the pet box dynamically
  bubbleEl.style.bottom = `${(prefs.size || 132) + 12}px`;
  bubbleEl.classList.remove('hidden');
  syncHitboxes();

  const effectiveMs = ackType ? 25000 : durationMs;
  bubbleHideTimer = setTimeout(hideBubble, effectiveMs);
}

function hideBubble() {
  clearTimeout(bubbleHideTimer);
  pendingAckType = null;
  bubbleEl.classList.add('hidden');
  bubbleActionsEl.classList.add('hidden');
  syncHitboxes();
}

function applySize(size) {
  const clamped = Math.max(72, Math.min(200, Math.round(size)));
  prefs.size = clamped;
  petBox.style.width = `${clamped}px`;
  petBox.style.height = `${clamped}px`;
  if (!bubbleEl.classList.contains('hidden')) {
    bubbleEl.style.bottom = `${clamped + 12}px`;
  }
  updateQuickMenuState();
  syncHitboxes();
}

function applyFestivalAura() {
  const fest = detectFestival(new Date(), prefs.festivalOverride || 'auto');
  festivalAura.className = 'festival-aura';
  if (fest) {
    festivalAura.classList.add(fest.id);
  } else {
    festivalAura.classList.add('hidden');
  }
}

/**
 * Reports exact interactive element bounding boxes to Rust for Windows click-through.
 */
function syncHitboxes() {
  const rects = [];
  const pushRect = (el, pad = 2) => {
    if (!el || el.classList.contains('hidden')) return;
    const r = el.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      rects.push({
        x: Math.max(0, r.left - pad),
        y: Math.max(0, r.top - pad),
        width: r.width + pad * 2,
        height: r.height + pad * 2,
      });
    }
  };

  pushRect(petBox, 4);
  pushRect(bubbleEl, 4);
  pushRect(pomoPill, 4);
  pushRect(quickMenu, 4);

  invoke('update_hitboxes', {
    rects,
    forceInteractive: isDragging || menuOpen,
  }).catch(() => {});
}

async function persistPrefs() {
  try {
    prefs = await invoke('save_prefs', { prefs });
  } catch (err) {
    console.warn('save_prefs failed:', err);
  }
}

function scheduleSavePosition() {
  clearTimeout(savePosDebounce);
  savePosDebounce = setTimeout(() => {
    prefs.posX = Math.round(winPos.x);
    prefs.posY = Math.round(winPos.y);
    persistPrefs();
  }, 500);
}

async function refreshWorkArea() {
  try {
    workArea = await invoke('get_work_area');
  } catch {
    // Keep previous estimate
  }
}

function taskbarFloorY() {
  return workArea.y + workArea.height - workArea.windowHeight;
}

function clampPosition(x, y) {
  const minX = workArea.x - 40;
  const maxX = workArea.x + workArea.width - workArea.windowWidth + 40;
  const minY = workArea.y - 40;
  const maxY = taskbarFloorY();
  return {
    x: Math.max(minX, Math.min(maxX, x)),
    y: Math.max(minY, Math.min(maxY, y)),
  };
}

async function moveWindowTo(x, y) {
  winPos.x = x;
  winPos.y = y;
  await invoke('set_pet_position', { x: Math.round(x), y: Math.round(y) }).catch(() => {});
}

// ---------- Physics (Drag & Throw with Taskbar Bounce) ----------

function stopPhysics() {
  if (physicsRaf) {
    cancelAnimationFrame(physicsRaf);
    physicsRaf = 0;
  }
}

function startThrowPhysics(vx0, vy0) {
  stopPhysics();
  stopPatrolWalk();

  let vx = Math.max(-1400, Math.min(1400, vx0));
  let vy = Math.max(-1200, Math.min(1200, vy0));
  const gravity = 1900;
  const bounce = 0.42;
  const friction = 0.86;
  const floorY = taskbarFloorY();
  const minX = workArea.x;
  const maxX = workArea.x + workArea.width - workArea.windowWidth;
  let lastT = performance.now();
  let landedOnce = false;

  const step = (now) => {
    const dt = Math.min(0.04, (now - lastT) / 1000);
    lastT = now;

    vy += gravity * dt;
    let nx = winPos.x + vx * dt;
    let ny = winPos.y + vy * dt;

    if (nx < minX) {
      nx = minX;
      vx = -vx * bounce;
    } else if (nx > maxX) {
      nx = maxX;
      vx = -vx * bounce;
    }

    if (ny >= floorY) {
      ny = floorY;
      if (!landedOnce && Math.abs(vy) > 180) {
        playSound('land');
        landedOnce = true;
      }
      if (Math.abs(vy) > 130) {
        vy = -vy * bounce;
      } else {
        vy = 0;
      }
      vx *= friction;
    }

    moveWindowTo(nx, ny);

    if (ny >= floorY - 0.5 && Math.abs(vx) < 18 && Math.abs(vy) < 18) {
      physicsRaf = 0;
      moveWindowTo(nx, floorY);
      playAction('idle', { silent: true });
      scheduleSavePosition();
      scheduleNextPatrol();
      return;
    }

    physicsRaf = requestAnimationFrame(step);
  };

  physicsRaf = requestAnimationFrame(step);
}

// ---------- Extra Feature 1: Taskbar Auto-Patrol ----------

function pickMoveAction() {
  return pickAvailableAction(['move_crab', 'move_step', 'move_run'], installedWebm, 'idle');
}

function stopPatrolWalk(returnIdle = false) {
  if (patrolRaf) {
    cancelAnimationFrame(patrolRaf);
    patrolRaf = 0;
  }
  patrolState.walking = false;
  if (returnIdle && !isDragging && !physicsRaf) {
    playAction('idle', { silent: true });
  }
}

function scheduleNextPatrol(minSec = 10, maxSec = 24) {
  const delayMs = (minSec + Math.random() * (maxSec - minSec)) * 1000;
  patrolState.nextMoveAt = Date.now() + delayMs;
}

function canPatrolNow() {
  return (
    prefs.patrolEnabled &&
    !prefs.dnd &&
    !prefs.edgeHidden &&
    !isDragging &&
    !isHovering &&
    !menuOpen &&
    !physicsRaf &&
    pomodoro.phase !== 'focus'
  );
}

async function beginPatrolLeg() {
  if (!canPatrolNow()) return;
  await refreshWorkArea();

  const floorY = taskbarFloorY();
  const minX = workArea.x + 12;
  const maxX = Math.max(minX + 40, workArea.x + workArea.width - workArea.windowWidth - 12);

  // Pick a target at least 140px away along the taskbar
  let targetX = minX + Math.random() * (maxX - minX);
  if (Math.abs(targetX - winPos.x) < 140) {
    targetX = winPos.x > (minX + maxX) / 2 ? minX + 40 : maxX - 40;
  }

  patrolState.walking = true;
  patrolState.targetX = targetX;
  patrolState.dir = targetX >= winPos.x ? 1 : -1;
  patrolState.lastFrameAt = performance.now();

  // Gently align vertically onto taskbar top edge
  if (Math.abs(winPos.y - floorY) > 2) {
    await moveWindowTo(winPos.x, floorY);
  }

  petBox.classList.toggle('facing-left', patrolState.dir < 0);
  playAction(pickMoveAction(), { forceLoop: true, silent: true });

  const speed = PATROL_SPEED_PX[prefs.patrolSpeed] || PATROL_SPEED_PX.normal;

  const tickWalk = (now) => {
    if (!patrolState.walking || !canPatrolNow()) {
      stopPatrolWalk(true);
      scheduleNextPatrol(6, 12);
      return;
    }

    // Throttle IPC moves to ~30fps to keep CPU/RAM ultra-low
    const elapsedMs = now - patrolState.lastFrameAt;
    if (elapsedMs < 32) {
      patrolRaf = requestAnimationFrame(tickWalk);
      return;
    }
    patrolState.lastFrameAt = now;

    const dt = Math.min(0.06, elapsedMs / 1000);
    const stepPx = speed * dt * patrolState.dir;
    const nextX = winPos.x + stepPx;

    const reached =
      (patrolState.dir > 0 && nextX >= patrolState.targetX) ||
      (patrolState.dir < 0 && nextX <= patrolState.targetX);

    if (reached) {
      moveWindowTo(patrolState.targetX, floorY);
      stopPatrolWalk(false);
      scheduleSavePosition();

      // Pause and look around (`turn`) or perform a cozy idle action
      if (installedWebm.has('turn') && Math.random() < 0.55) {
        playAction('turn', { silent: true });
      } else {
        playAction('idle', { silent: true });
      }
      scheduleNextPatrol(12, 26);
      return;
    }

    moveWindowTo(nextX, floorY);
    patrolRaf = requestAnimationFrame(tickWalk);
  };

  patrolRaf = requestAnimationFrame(tickWalk);
}

// ---------- Random Idle Action Pool ----------

function playRandomIdleAction() {
  if (prefs.dnd || !prefs.randomPool || isDragging || patrolState.walking || menuOpen) return;

  // During Pomodoro focus, keep reactions calm and study/work-themed
  if (pomodoro.phase === 'focus' && pomodoro.running) {
    const focusPool = ['work_think', 'work_tool', 'act_code', 'act_note', 'txt_deep_think'];
    const id = pickAvailableAction(focusPool, installedWebm, 'idle');
    if (id !== 'idle') playAction(id, { silent: true });
    return;
  }

  // Festival actions get boosted probability
  const fest = detectFestival(new Date(), prefs.festivalOverride || 'auto');
  if (fest && Math.random() < 0.35) {
    const festId = pickAvailableAction(fest.actions, installedWebm, '');
    if (festId && festId !== 'idle') {
      playAction(festId);
      return;
    }
  }

  // All installed non-core/non-move/non-click actions
  const pool = [...installedWebm].filter((id) => {
    const m = ACTION_BY_ID[id];
    if (!m) return true; // Custom user .webm automatically enters random pool!
    return !['core', 'moves', 'clicks'].includes(m.cat);
  });

  if (pool.length === 0) return;

  const fresh = pool.filter((id) => !recentRandomQueue.includes(id));
  const source = fresh.length > 0 ? fresh : pool;
  const chosen = source[Math.floor(Math.random() * source.length)];

  recentRandomQueue.push(chosen);
  if (recentRandomQueue.length > Math.min(12, Math.floor(pool.length / 2))) {
    recentRandomQueue.shift();
  }

  playAction(chosen);
}

function scheduleRandomIdleTimer() {
  clearTimeout(randomActionTimer);
  const delayMs = (24 + Math.random() * 28) * 1000;
  randomActionTimer = setTimeout(() => {
    playRandomIdleAction();
    scheduleRandomIdleTimer();
  }, delayMs);
}

// ---------- Extra Features 2 & 3: Pomodoro, Sedentary, Mealtime ----------

function renderPomoPill() {
  const snap = pomodoro.snapshot();
  if (snap.phase === 'idle' || !prefs.pomoShowPill) {
    pomoPill.classList.add('hidden');
  } else {
    pomoPill.classList.remove('hidden');
    pomoPill.classList.toggle('paused', !snap.running);
    pomoPill.classList.toggle('break', snap.phase !== 'focus');
    pomoIcon.textContent = snap.phase === 'focus' ? (snap.running ? '🍅' : '⏸️') : '☕';
    pomoTime.textContent = snap.formatted;
  }
  updateQuickMenuState();
  syncHitboxes();
}

function maybeNotify(title, body) {
  if (!prefs.nativeNotify) return;
  invoke('send_native_notification', { title, body }).catch(() => {});
}

function handlePomodoroTransition(evt) {
  playSound('alert');
  if (evt.event === 'short_break_start' || evt.event === 'long_break_start') {
    const isLong = evt.event === 'long_break_start';
    const msg = isLong
      ? `已完成 ${evt.completedRounds} 个番茄！进入 ${evt.nextMinutes} 分钟长休息，起来放松一下吧～🎉`
      : `番茄专注完成（第 ${evt.completedRounds} 轮）！休息 ${evt.nextMinutes} 分钟，活动下肩颈吧～☕`;
    const act = pickAvailableAction(['work_success', 'act_stretch', 'click_happy'], installedWebm, 'idle');
    playAction(act, { bubbleText: msg, ackType: 'pomodoro' });
    maybeNotify('🍅 番茄钟完成！', msg);
    sedentary.acknowledgeRest();
  } else if (evt.event === 'break_finished') {
    const msg = '休息结束啦～点击底部番茄胶囊即可开启新一轮专注！✨';
    const act = pickAvailableAction(['act_doze_wake', 'click_wave', 'work_think'], installedWebm, 'idle');
    playAction(act, { bubbleText: msg, ackType: 'pomodoro' });
    maybeNotify('⏰ 休息结束', msg);
  }
  renderPomoPill();
}

function togglePomodoro() {
  const snap = pomodoro.toggle();
  if (snap.phase === 'focus' && snap.running) {
    stopPatrolWalk(false);
    const act = pickAvailableAction(['work_think', 'act_code', 'work_tool'], installedWebm, 'idle');
    playAction(act, {
      bubbleText: `开始 ${prefs.pomoFocusMin} 分钟专注！我会乖乖陪着你～ 🍅`,
      silent: false,
    });
  } else if (!snap.running) {
    showBubble('番茄钟已暂停 ⏸️');
  }
  renderPomoPill();
}

function triggerMealDecider() {
  stopPatrolWalk(false);
  const res = mealtime.decideWhatToEat(installedWebm);
  playAction(res.actionId, { bubbleText: res.bubble });
  playSound('nom');
  spawnParticle('🍜');
}

function startSecondTicker() {
  setInterval(() => {
    const now = new Date();

    // 1. Pomodoro tick
    const pomoEvt = pomodoro.tick(1);
    if (pomodoro.phase !== 'idle') {
      pomoTime.textContent = pomodoro.formatRemaining();
    }
    if (pomoEvt) {
      handlePomodoroTransition(pomoEvt);
    }

    // 2. Sedentary tick (paused while on a Pomodoro break or DND)
    const sedPaused = prefs.dnd || pomodoro.phase === 'short_break' || pomodoro.phase === 'long_break';
    const sedEvt = sedentary.tick(1, sedPaused);
    if (sedEvt) {
      stopPatrolWalk(false);
      const act = pickAvailableAction(['act_stretch', 'act_knock', 'act_yawn', 'work_wait'], installedWebm, 'idle');
      const msg = `已经连续坐了 ${sedEvt.minutesSat} 分钟啦！起来伸个懒腰、喝口水看看远处吧～💧`;
      playSound('alert');
      playAction(act, { bubbleText: msg, ackType: 'sedentary', silent: true });
      maybeNotify('💧 久坐提醒', msg);
    }

    // 3. Mealtime smart animations (checked every 30s)
    if (now.getSeconds() % 30 === 0 && !prefs.dnd) {
      const mealEvt = mealtime.check(now, prefs, installedWebm);
      if (mealEvt) {
        stopPatrolWalk(false);
        playSound('nom');
        playAction(mealEvt.actionId, { bubbleText: mealEvt.bubble, silent: true });
        maybeNotify(`🍜 ${mealEvt.title}`, mealEvt.bubble);
      }
    }

    // 4. Taskbar patrol trigger
    if (!patrolState.walking && Date.now() >= patrolState.nextMoveAt && canPatrolNow()) {
      beginPatrolLeg();
    }
  }, 1000);
}

// ---------- Pointer & Menu Interactions ----------

function openQuickMenu() {
  menuOpen = true;
  updateQuickMenuState();
  quickMenu.classList.remove('hidden');
  stopPatrolWalk(false);
  syncHitboxes();
}

function closeQuickMenu() {
  if (!menuOpen) return;
  menuOpen = false;
  quickMenu.classList.add('hidden');
  syncHitboxes();
}

function updateQuickMenuState() {
  qmAffection.textContent = `♥ ${prefs.affection || 0}`;
  const snap = pomodoro.snapshot();
  if (snap.phase === 'idle') {
    qmPomo.textContent = `🍅 开始番茄钟 (${prefs.pomoFocusMin || 25}m)`;
  } else {
    qmPomo.textContent = snap.running
      ? `⏸️ 暂停番茄钟 (${snap.formatted})`
      : `▶️ 继续番茄钟 (${snap.formatted})`;
  }
  qmPatrol.textContent = `🐾 任务栏巡逻：${prefs.patrolEnabled ? '开' : '关'}`;

  qmBubble.classList.toggle('active', !prefs.zeroBubble);
  qmMute.classList.toggle('active', !prefs.muted);
  qmDnd.classList.toggle('active', Boolean(prefs.dnd));
  qmEdge.classList.toggle('active', Boolean(prefs.edgeHidden));

  quickMenu.querySelectorAll('[data-size]').forEach((btn) => {
    const s = Number(btn.dataset.size);
    btn.classList.toggle('active', Math.abs((prefs.size || 132) - s) <= 8);
  });
}

function handlePetClick() {
  if (prefs.edgeHidden) {
    prefs.edgeHidden = false;
    petBox.classList.remove('edge-peeking');
    persistPrefs();
    showBubble('我回来啦～✨');
    return;
  }

  prefs.affection = (prefs.affection || 0) + 1;
  qmAffection.textContent = `♥ ${prefs.affection}`;
  persistPrefs();

  const clickPool = ['click_happy', 'click_shy', 'click_tsundere', 'click_tickle', 'click_wave'];
  const id = pickAvailableAction(clickPool, installedWebm, 'idle');
  playAction(id);
  spawnParticle(['♥', '✨', '⭐', '🌸'][Math.floor(Math.random() * 4)]);
}

function setupInputEvents() {
  petBox.addEventListener('pointerenter', () => {
    isHovering = true;
    if (patrolState.walking) stopPatrolWalk(true);
  });
  petBox.addEventListener('pointerleave', () => {
    isHovering = false;
  });

  // Drag + Throw + Click detection
  petBox.addEventListener('pointerdown', async (e) => {
    if (e.button !== 0) return;
    closeQuickMenu();
    stopPhysics();
    stopPatrolWalk(false);

    isDragging = true;
    petBox.classList.add('dragging');
    syncHitboxes();

    await refreshWorkArea();
    const startCursor = await invoke('get_global_cursor').catch(() => ({ x: e.screenX, y: e.screenY }));
    const startWin = await invoke('get_pet_position').catch(() => ({ ...winPos }));
    winPos = { ...startWin };

    let moved = false;
    let vx = 0;
    let vy = 0;
    let lastCursor = { ...startCursor };
    let lastTime = performance.now();

    const onMove = async () => {
      if (!isDragging) return;
      const cur = await invoke('get_global_cursor').catch(() => null);
      if (!cur) return;

      const dxTotal = cur.x - startCursor.x;
      const dyTotal = cur.y - startCursor.y;

      if (!moved && Math.hypot(dxTotal, dyTotal) > 6) {
        moved = true;
        playAction('drag', { forceLoop: true, silent: true });
      }

      if (moved) {
        const now = performance.now();
        const dt = Math.max(0.008, (now - lastTime) / 1000);
        vx = vx * 0.55 + ((cur.x - lastCursor.x) / dt) * 0.45;
        vy = vy * 0.55 + ((cur.y - lastCursor.y) / dt) * 0.45;
        lastCursor = cur;
        lastTime = now;

        const clamped = clampPosition(startWin.x + dxTotal, startWin.y + dyTotal);
        await moveWindowTo(clamped.x, clamped.y);
      }
    };

    const dragPoll = setInterval(onMove, 16);

    const onUp = () => {
      clearInterval(dragPoll);
      window.removeEventListener('pointerup', onUp);
      window.removeEventListener('blur', onUp);
      isDragging = false;
      petBox.classList.remove('dragging');
      syncHitboxes();

      if (!moved) {
        handlePetClick();
      } else {
        const floorY = taskbarFloorY();
        if (Math.hypot(vx, vy) > 150 || winPos.y < floorY - 12) {
          startThrowPhysics(vx, vy);
        } else {
          playAction('idle', { silent: true });
          scheduleSavePosition();
          scheduleNextPatrol(8, 16);
        }
      }
    };

    window.addEventListener('pointerup', onUp);
    window.addEventListener('blur', onUp);
  });

  // Right-click menu
  petBox.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (menuOpen) closeQuickMenu();
    else openQuickMenu();
  });

  // Ctrl + Wheel smooth resize (72–200px)
  petBox.addEventListener(
    'wheel',
    (e) => {
      if (!e.ctrlKey) return;
      e.preventDefault();
      const delta = e.deltaY < 0 ? 8 : -8;
      applySize((prefs.size || 132) + delta);
      persistPrefs();
    },
    { passive: false }
  );

  // Close quick menu when clicking outside
  window.addEventListener('pointerdown', (e) => {
    if (menuOpen && !quickMenu.contains(e.target) && !petBox.contains(e.target)) {
      closeQuickMenu();
    }
  });

  // Quick menu buttons
  quickMenu.addEventListener('click', (e) => {
    const sizeBtn = e.target.closest('[data-size]');
    if (sizeBtn) {
      applySize(Number(sizeBtn.dataset.size));
      persistPrefs();
      return;
    }
    const cmdBtn = e.target.closest('[data-cmd]');
    if (!cmdBtn) return;
    const cmd = cmdBtn.dataset.cmd;
    closeQuickMenu();
    handleCommand(cmd);
  });

  // Bubble quick acknowledge button
  bubbleAckBtn.addEventListener('click', () => {
    if (pendingAckType === 'sedentary') {
      sedentary.acknowledgeRest();
      playAction(pickAvailableAction(['click_happy', 'click_wave'], installedWebm, 'idle'), {
        bubbleText: '棒棒哒！保持健康好状态～✨',
      });
    } else if (pendingAckType === 'pomodoro') {
      hideBubble();
    }
  });

  // Pomodoro mini pill interactions
  pomoPill.addEventListener('click', () => togglePomodoro());
  pomoPill.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    pomodoro.reset();
    renderPomoPill();
    showBubble('番茄钟已重置 🔄');
  });
}

// ---------- Unified Command Dispatcher (Tray, Quick Menu, Panel Window) ----------

async function handleCommand(action, payload = null) {
  switch (action) {
    case 'poke':
      handlePetClick();
      break;
    case 'open_panel':
      invoke('open_control_panel').catch(() => {});
      break;
    case 'play_action':
      if (payload?.id) {
        stopPatrolWalk(false);
        playAction(payload.id, { bubbleText: payload.bubble || null });
      }
      break;
    case 'random_action':
      playRandomIdleAction();
      break;
    case 'toggle_patrol':
      prefs.patrolEnabled = !prefs.patrolEnabled;
      if (!prefs.patrolEnabled) stopPatrolWalk(true);
      else scheduleNextPatrol(2, 5);
      await persistPrefs();
      showBubble(prefs.patrolEnabled ? '任务栏自动巡逻已开启 🐾' : '任务栏巡逻已暂停');
      updateQuickMenuState();
      break;
    case 'toggle_pomodoro':
      togglePomodoro();
      break;
    case 'reset_pomodoro':
      pomodoro.reset();
      renderPomoPill();
      showBubble('番茄钟已重置 🔄');
      break;
    case 'ack_sedentary':
      sedentary.acknowledgeRest();
      showBubble('久坐计时已重置，继续元气满满～ 💧');
      break;
    case 'decide_meal':
      triggerMealDecider();
      break;
    case 'test_meal':
      if (payload?.slotKey) {
        const slot = payload.slotKey;
        const map = {
          breakfast: { actions: ['eat_breakfast', 'eat_token'], msg: '早餐提醒测试：早安，记得吃早饭哦～ 🥐' },
          lunch: { actions: ['eat_lunch', 'eat_rice', 'eat_token'], msg: '午餐提醒测试：干饭时间到啦！🍱' },
          tea: { actions: ['eat_snack', 'eat_icecream', 'eat_token'], msg: '下午茶测试：歇一歇喝口奶茶吧～ 🧋' },
          dinner: { actions: ['eat_dinner', 'eat_hotpot', 'eat_token'], msg: '晚餐提醒测试：辛苦啦，去吃顿好吃的吧！🍲' },
          night: { actions: ['act_nap', 'act_yawn', 'work_wait'], msg: '深夜关怀测试：夜深了早点休息哦～ 🌙' },
        }[slot];
        if (map) {
          playAction(pickAvailableAction(map.actions, installedWebm, 'idle'), { bubbleText: map.msg });
        }
      }
      break;
    case 'toggle_bubble':
      prefs.zeroBubble = !prefs.zeroBubble;
      if (prefs.zeroBubble) hideBubble();
      else showBubble('文字气泡已开启 💬', { force: true });
      await persistPrefs();
      updateQuickMenuState();
      break;
    case 'toggle_mute':
      prefs.muted = !prefs.muted;
      await persistPrefs();
      showBubble(prefs.muted ? '已静音 🔇' : '音效已开启 🔊');
      updateQuickMenuState();
      break;
    case 'toggle_dnd':
      prefs.dnd = !prefs.dnd;
      if (prefs.dnd) stopPatrolWalk(true);
      await persistPrefs();
      showBubble(prefs.dnd ? '勿扰模式已开启，安静陪伴 🌙' : '勿扰模式已关闭 ✨', { force: true });
      updateQuickMenuState();
      break;
    case 'toggle_edge':
      prefs.edgeHidden = !prefs.edgeHidden;
      petBox.classList.toggle('edge-peeking', prefs.edgeHidden);
      if (prefs.edgeHidden) stopPatrolWalk(true);
      await persistPrefs();
      updateQuickMenuState();
      syncHitboxes();
      break;
    case 'reset_position':
      stopPhysics();
      stopPatrolWalk(false);
      await refreshWorkArea();
      const rx = workArea.x + workArea.width - workArea.windowWidth - 24;
      const ry = taskbarFloorY();
      await moveWindowTo(rx, ry);
      scheduleSavePosition();
      playAction('click_wave', { bubbleText: '回到任务栏右下角报道！📌' });
      break;
    case 'rescan_assets':
      await scanAllAssets(true);
      break;
    case 'reload_prefs':
      await loadAndApplyPrefs();
      break;
    case 'quit':
      invoke('quit_app').catch(() => {});
      break;
  }
}

async function scanAllAssets(notifyUser = false) {
  const res = await invoke('scan_assets');
  installedWebm = new Set(res.webmIds || []);
  lowRamWebm = new Set(res.lowRamIds || []);
  installedSounds = new Set(res.sounds || []);

  if (res.hasIdlePng) {
    fallbackPoster.src = assetUrl('sprites', 'idle.png');
  }

  if (notifyUser) {
    const lowNote = lowRamWebm.size > 0 ? `（含 ${lowRamWebm.size} 个 320p 低内存版）` : '';
    showBubble(`已扫描到 ${installedWebm.size} / ${ACTION_CATALOG.length} 个动作素材${lowNote} 🔄`, { force: true });
  }
  return res;
}

async function loadAndApplyPrefs() {
  prefs = await invoke('load_prefs');
  applySize(prefs.size || 132);
  petBox.classList.toggle('edge-peeking', Boolean(prefs.edgeHidden));
  invoke('set_always_on_top', { alwaysOnTop: Boolean(prefs.alwaysOnTop) }).catch(() => {});

  pomodoro.configure({
    focusMin: prefs.pomoFocusMin,
    shortBreakMin: prefs.pomoShortBreakMin,
    longBreakMin: prefs.pomoLongBreakMin,
    longBreakEvery: prefs.pomoLongBreakEvery,
  });
  sedentary.configure({
    enabled: prefs.sedentaryEnabled,
    intervalMin: prefs.sedentaryIntervalMin,
  });

  applyFestivalAura();
  renderPomoPill();
  updateQuickMenuState();
  if (!prefs.patrolEnabled) stopPatrolWalk(true);
}

// ---------- Boot ----------

async function init() {
  assetBaseUrl = await invoke('get_asset_base_url').catch(() => 'http://petasset.localhost');
  await refreshWorkArea();
  winPos = await invoke('get_pet_position').catch(() => ({
    x: workArea.x + workArea.width - workArea.windowWidth - 24,
    y: taskbarFloorY(),
  }));

  await loadAndApplyPrefs();
  const scan = await scanAllAssets(false);

  setupInputEvents();

  await listen('pet-command', (event) => {
    const { action, payload } = event.payload || {};
    if (action) handleCommand(action, payload);
  });

  // Start idle animation (or helpful onboarding hint if user hasn't downloaded .webm pack yet)
  if (scan.webmIds.length === 0) {
    fallbackPoster.classList.add('visible', 'breathing');
    showBubble('你好呀！右键我可打开设置，或运行下载脚本解锁 106 款动画～ ✨', {
      durationMs: 9000,
      force: true,
    });
  } else {
    playAction('idle', { silent: true });
    const greet = pickAvailableAction(['click_wave', 'click_happy'], installedWebm, 'idle');
    setTimeout(() => {
      if (!isDragging) {
        playAction(greet, {
          bubbleText: `Gemini 娘上线啦！（已加载 ${scan.webmIds.length} 款动画）`,
        });
      }
    }, 600);
  }

  scheduleNextPatrol(8, 16);
  scheduleRandomIdleTimer();
  startSecondTicker();
  syncHitboxes();
}

init();
