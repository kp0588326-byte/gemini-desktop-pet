import { ACTION_CATALOG, CATEGORIES, FESTIVALS } from './catalog.js';

const { invoke } = window.__TAURI__.core;

let prefs = {};
let installedSet = new Set();
let lowRamSet = new Set();
let activeCat = 'all';

const assetSummary = document.getElementById('asset-summary');
const catPills = document.getElementById('cat-pills');
const actionGrid = document.getElementById('action-grid');
const actionSearch = document.getElementById('action-search');
const sizeVal = document.getElementById('size-val');
const volVal = document.getElementById('vol-val');
const affectionStat = document.getElementById('affection-stat');

async function relay(action, payload = null) {
  await invoke('dispatch_pet_command', { action, payload });
}

async function saveAndSync() {
  prefs = await invoke('save_prefs', { prefs });
  await relay('reload_prefs');
}

function renderCategories() {
  const allBtn = `<button class="chip ${activeCat === 'all' ? 'active' : ''}" data-cat="all">全部 (${ACTION_CATALOG.length})</button>`;
  const catBtns = CATEGORIES.map((c) => {
    const count = ACTION_CATALOG.filter((a) => a.cat === c.id).length;
    return `<button class="chip ${activeCat === c.id ? 'active' : ''}" data-cat="${c.id}">${c.icon} ${c.label} (${count})</button>`;
  }).join('');
  catPills.innerHTML = allBtn + catBtns;
}

function renderActions() {
  const q = (actionSearch.value || '').trim().toLowerCase();

  // Include any custom .webm files not in the built-in 106 catalog
  const knownIds = new Set(ACTION_CATALOG.map((a) => a.id));
  const customActions = [...installedSet]
    .filter((id) => !knownIds.has(id))
    .map((id) => ({ id, name: `自定义：${id}`, cat: 'daily', custom: true }));

  const list = [...ACTION_CATALOG, ...customActions].filter((a) => {
    if (activeCat !== 'all' && a.cat !== activeCat) return false;
    if (q && !a.name.toLowerCase().includes(q) && !a.id.toLowerCase().includes(q)) return false;
    return true;
  });

  actionGrid.innerHTML = list
    .map((a) => {
      const ok = installedSet.has(a.id);
      const lowBadge = lowRamSet.has(a.id) ? ' · 320p' : '';
      return `
        <button class="act-card ${ok ? '' : 'missing'}" data-play="${a.id}" ${ok ? '' : 'disabled'}>
          <span class="act-name">${a.name}</span>
          <span class="act-meta">${a.id}${ok ? lowBadge : ' · 需 106 扩展包'}</span>
        </button>
      `;
    })
    .join('');
}

async function refreshAssets() {
  const res = await invoke('scan_assets');
  installedSet = new Set(res.webmIds || []);
  lowRamSet = new Set(res.lowRamIds || []);
  const lowNote = lowRamSet.size > 0 ? ` · 320p 低内存版 ${lowRamSet.size} 个` : '';
  assetSummary.textContent = `已加载 ${installedSet.size} / ${ACTION_CATALOG.length} 款动画 · ${res.sounds.length} 组音效${lowNote}`;
  renderCategories();
  renderActions();
}

function bindNumberField(id, key) {
  const el = document.getElementById(id);
  el.value = prefs[key];
  el.addEventListener('change', async () => {
    prefs[key] = Number(el.value);
    await saveAndSync();
  });
}

function bindCheckbox(id, key) {
  const el = document.getElementById(id);
  el.checked = Boolean(prefs[key]);
  el.addEventListener('change', async () => {
    prefs[key] = el.checked;
    await saveAndSync();
  });
}

function bindValueField(id, key) {
  const el = document.getElementById(id);
  el.value = prefs[key] || '';
  el.addEventListener('change', async () => {
    prefs[key] = el.value;
    await saveAndSync();
  });
}

async function bindForm() {
  // Festival dropdown options
  const festSel = document.getElementById('festivalOverride');
  festSel.innerHTML = FESTIVALS.map((f) => `<option value="${f.id}">${f.label}</option>`).join('');

  bindNumberField('pomoFocusMin', 'pomoFocusMin');
  bindNumberField('pomoShortBreakMin', 'pomoShortBreakMin');
  bindNumberField('pomoLongBreakMin', 'pomoLongBreakMin');
  bindNumberField('pomoLongBreakEvery', 'pomoLongBreakEvery');
  bindCheckbox('pomoShowPill', 'pomoShowPill');

  bindCheckbox('sedentaryEnabled', 'sedentaryEnabled');
  bindNumberField('sedentaryIntervalMin', 'sedentaryIntervalMin');

  bindCheckbox('patrolEnabled', 'patrolEnabled');
  bindValueField('patrolSpeed', 'patrolSpeed');

  bindCheckbox('mealEnabled', 'mealEnabled');
  bindValueField('mealBreakfast', 'mealBreakfast');
  bindValueField('mealLunch', 'mealLunch');
  bindValueField('mealTea', 'mealTea');
  bindValueField('mealDinner', 'mealDinner');
  bindValueField('mealNight', 'mealNight');

  bindCheckbox('lowRamMode', 'lowRamMode');
  bindCheckbox('muted', 'muted');
  bindCheckbox('zeroBubble', 'zeroBubble');
  bindCheckbox('randomPool', 'randomPool');
  bindCheckbox('dnd', 'dnd');
  bindCheckbox('alwaysOnTop', 'alwaysOnTop');
  bindCheckbox('nativeNotify', 'nativeNotify');
  bindValueField('festivalOverride', 'festivalOverride');

  const sizeEl = document.getElementById('size');
  sizeEl.value = prefs.size || 132;
  sizeVal.textContent = `${sizeEl.value}px`;
  sizeEl.addEventListener('input', () => {
    sizeVal.textContent = `${sizeEl.value}px`;
  });
  sizeEl.addEventListener('change', async () => {
    prefs.size = Number(sizeEl.value);
    await saveAndSync();
  });

  const volEl = document.getElementById('volume');
  volEl.value = prefs.volume ?? 0.7;
  volVal.textContent = `${Math.round(Number(volEl.value) * 100)}%`;
  volEl.addEventListener('input', () => {
    volVal.textContent = `${Math.round(Number(volEl.value) * 100)}%`;
  });
  volEl.addEventListener('change', async () => {
    prefs.volume = Number(volEl.value);
    await saveAndSync();
  });

  const autoEl = document.getElementById('autostart');
  autoEl.checked = await invoke('get_autostart_enabled').catch(() => false);
  autoEl.addEventListener('change', async () => {
    try {
      autoEl.checked = await invoke('set_autostart_enabled', { enabled: autoEl.checked });
    } catch {
      autoEl.checked = !autoEl.checked;
    }
  });

  affectionStat.textContent = `当前累计好感度：♥ ${prefs.affection || 0} · 关闭本控制窗口后，面板 WebView 将彻底释放以保持最低内存占用。`;
}

function setupEvents() {
  // Tabs
  document.querySelectorAll('.tab').forEach((btn) => {
    btn.addEventListener('click', () => {
      document.querySelectorAll('.tab').forEach((b) => b.classList.remove('active'));
      document.querySelectorAll('.tab-pane').forEach((p) => p.classList.remove('active'));
      btn.classList.add('active');
      document.getElementById(`tab-${btn.dataset.tab}`).classList.add('active');
    });
  });

  // Categories & Search
  catPills.addEventListener('click', (e) => {
    const chip = e.target.closest('[data-cat]');
    if (!chip) return;
    activeCat = chip.dataset.cat;
    renderCategories();
    renderActions();
  });
  actionSearch.addEventListener('input', renderActions);

  // Play action click
  actionGrid.addEventListener('click', (e) => {
    const card = e.target.closest('[data-play]');
    if (!card || card.disabled) return;
    relay('play_action', { id: card.dataset.play });
  });

  // Topbar & quick buttons
  document.getElementById('btn-rescan').addEventListener('click', async () => {
    await refreshAssets();
    await relay('rescan_assets');
  });
  document.getElementById('btn-open-dir').addEventListener('click', () => {
    invoke('open_assets_folder').catch(() => {});
  });
  document.getElementById('btn-random-act').addEventListener('click', () => relay('random_action'));
  document.getElementById('btn-meal-decide').addEventListener('click', () => relay('decide_meal'));
  document.getElementById('btn-pomo-toggle').addEventListener('click', () => relay('toggle_pomodoro'));
  document.getElementById('btn-pomo-reset').addEventListener('click', () => relay('reset_pomodoro'));
  document.getElementById('btn-sedentary-reset').addEventListener('click', () => relay('ack_sedentary'));
  document.getElementById('btn-reset-pos').addEventListener('click', () => relay('reset_position'));

  // Pomodoro presets
  document.querySelectorAll('[data-preset]').forEach((btn) => {
    btn.addEventListener('click', async () => {
      const [f, s, l] = btn.dataset.preset.split(',').map(Number);
      prefs.pomoFocusMin = f;
      prefs.pomoShortBreakMin = s;
      prefs.pomoLongBreakMin = l;
      document.getElementById('pomoFocusMin').value = f;
      document.getElementById('pomoShortBreakMin').value = s;
      document.getElementById('pomoLongBreakMin').value = l;
      await saveAndSync();
    });
  });

  // Mealtime test buttons
  document.querySelectorAll('[data-test-meal]').forEach((btn) => {
    btn.addEventListener('click', () => relay('test_meal', { slotKey: btn.dataset.testMeal }));
  });
}

async function init() {
  prefs = await invoke('load_prefs');
  await bindForm();
  await refreshAssets();
  setupEvents();
}

init();
