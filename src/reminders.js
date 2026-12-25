/**
 * Pure, testable schedulers for:
 * 1. Pomodoro focus / short break / long break timer
 * 2. Sedentary (stretch & water) reminder
 * 3. Mealtime smart animations & "What to eat?" picker
 */

import { pickAvailableAction } from './catalog.js';

export class PomodoroTimer {
  constructor(opts = {}) {
    this.focusMin = opts.focusMin ?? 25;
    this.shortBreakMin = opts.shortBreakMin ?? 5;
    this.longBreakMin = opts.longBreakMin ?? 15;
    this.longBreakEvery = opts.longBreakEvery ?? 4;

    this.phase = 'idle'; // 'idle' | 'focus' | 'short_break' | 'long_break'
    this.running = false;
    this.remainingSec = this.focusMin * 60;
    this.completedRounds = 0;
  }

  configure(opts = {}) {
    if (opts.focusMin != null) this.focusMin = opts.focusMin;
    if (opts.shortBreakMin != null) this.shortBreakMin = opts.shortBreakMin;
    if (opts.longBreakMin != null) this.longBreakMin = opts.longBreakMin;
    if (opts.longBreakEvery != null) this.longBreakEvery = opts.longBreakEvery;
    if (this.phase === 'idle') {
      this.remainingSec = this.focusMin * 60;
    }
  }

  startFocus() {
    this.phase = 'focus';
    this.remainingSec = this.focusMin * 60;
    this.running = true;
    return this.snapshot();
  }

  toggle() {
    if (this.phase === 'idle') {
      return this.startFocus();
    }
    this.running = !this.running;
    return this.snapshot();
  }

  reset() {
    this.phase = 'idle';
    this.running = false;
    this.remainingSec = this.focusMin * 60;
    return this.snapshot();
  }

  /**
   * Advances timer by `deltaSec` (typically 1 second).
   * Returns a transition event object when a phase completes, otherwise null.
   */
  tick(deltaSec = 1) {
    if (!this.running || this.phase === 'idle') return null;

    this.remainingSec = Math.max(0, this.remainingSec - deltaSec);
    if (this.remainingSec > 0) return null;

    const finishedPhase = this.phase;
    if (finishedPhase === 'focus') {
      this.completedRounds += 1;
      const isLong = this.completedRounds % this.longBreakEvery === 0;
      this.phase = isLong ? 'long_break' : 'short_break';
      this.remainingSec = (isLong ? this.longBreakMin : this.shortBreakMin) * 60;
      return {
        event: isLong ? 'long_break_start' : 'short_break_start',
        completedRounds: this.completedRounds,
        nextMinutes: isLong ? this.longBreakMin : this.shortBreakMin,
      };
    } else {
      // Break finished -> pause at focus start so user decides when to dive back in
      this.phase = 'focus';
      this.remainingSec = this.focusMin * 60;
      this.running = false;
      return {
        event: 'break_finished',
        completedRounds: this.completedRounds,
        nextMinutes: this.focusMin,
      };
    }
  }

  formatRemaining() {
    const m = Math.floor(this.remainingSec / 60);
    const s = Math.floor(this.remainingSec % 60);
    return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
  }

  snapshot() {
    return {
      phase: this.phase,
      running: this.running,
      remainingSec: this.remainingSec,
      formatted: this.formatRemaining(),
      completedRounds: this.completedRounds,
    };
  }
}

export class SedentaryTracker {
  constructor(opts = {}) {
    this.enabled = opts.enabled ?? true;
    this.intervalMin = opts.intervalMin ?? 45;
    this.elapsedSec = 0;
    this.reminded = false;
  }

  configure(opts = {}) {
    if (opts.enabled != null) this.enabled = opts.enabled;
    if (opts.intervalMin != null) this.intervalMin = opts.intervalMin;
  }

  acknowledgeRest() {
    this.elapsedSec = 0;
    this.reminded = false;
  }

  tick(deltaSec = 1, paused = false) {
    if (!this.enabled || paused) return null;
    this.elapsedSec += deltaSec;
    const thresholdSec = this.intervalMin * 60;
    if (!this.reminded && this.elapsedSec >= thresholdSec) {
      this.reminded = true;
      return {
        event: 'sedentary_alert',
        minutesSat: Math.round(this.elapsedSec / 60),
      };
    }
    return null;
  }
}

export const MEAL_SLOTS = [
  {
    key: 'breakfast',
    prefField: 'mealBreakfast',
    defaultTime: '08:00',
    title: '早餐时间',
    actions: ['eat_breakfast', 'act_brush_teeth'],
    fallback: 'eat_token',
    bubble: '早安！早餐时间到，记得吃顿热乎早饭再开启元气一天～ 🥐',
  },
  {
    key: 'lunch',
    prefField: 'mealLunch',
    defaultTime: '12:00',
    title: '午餐时间',
    actions: ['eat_lunch', 'eat_rice', 'eat_noodles', 'txt_what_eat'],
    fallback: 'eat_token',
    bubble: '午饭时间到啦！放下手头工作去干饭吧～ 🍱',
  },
  {
    key: 'tea',
    prefField: 'mealTea',
    defaultTime: '15:30',
    title: '下午茶时间',
    actions: ['eat_snack', 'eat_icecream', 'eat_watermelon', 'eat_tanghulu'],
    fallback: 'eat_token',
    bubble: '下午茶时间到～喝口水、吃点小零食充充电！🧋',
  },
  {
    key: 'dinner',
    prefField: 'mealDinner',
    defaultTime: '18:30',
    title: '晚餐时间',
    actions: ['eat_dinner', 'eat_hotpot', 'eat_crab', 'eat_noodles'],
    fallback: 'eat_token',
    bubble: '辛苦啦！晚饭时间到，吃顿好吃的犒劳自己吧～ 🍲',
  },
  {
    key: 'night',
    prefField: 'mealNight',
    defaultTime: '23:00',
    title: '深夜关怀',
    actions: ['act_nap', 'act_yawn', 'act_sneak_snack'],
    fallback: 'work_wait',
    bubble: '已经很晚啦🌙 别熬太久，早点休息明天会更有精神哦～',
  },
];

export const MEAL_MENU_SUGGESTIONS = [
  { action: 'eat_hotpot', dish: '热腾腾的火锅 🍲' },
  { action: 'eat_noodles', dish: '香喷喷的面条 / 拉面 🍜' },
  { action: 'eat_rice', dish: '盖浇饭 / 家常炒菜配米饭 🍚' },
  { action: 'eat_crab', dish: '大闸蟹 / 海鲜大餐 🦀' },
  { action: 'eat_dumpling', dish: '皮薄馅大的饺子 🥟' },
  { action: 'eat_tanghulu', dish: '酸甜冰糖葫芦 / 小吃 🍡' },
  { action: 'eat_snack', dish: '轻食沙拉 + 小零食 🥪' },
  { action: 'eat_watermelon', dish: '清爽水果捞 / 西瓜 🍉' },
  { action: 'eat_icecream', dish: '甜品 / 冰淇淋 🍦' },
  { action: 'eat_lunch', dish: '营养均衡的招牌便当 🍱' },
  { action: 'eat_token', dish: '高能量快乐餐（先补充能量！）✨' },
];

export function parseHHMM(str) {
  if (typeof str !== 'string') return null;
  const m = str.trim().match(/^(\d{1,2}):(\d{2})$/);
  if (!m) return null;
  const hh = Number(m[1]);
  const mm = Number(m[2]);
  if (hh < 0 || hh > 23 || mm < 0 || mm > 59) return null;
  return hh * 60 + mm;
}

export class MealtimeScheduler {
  constructor() {
    this.triggeredToday = new Set();
    this.lastDateKey = '';
  }

  dateKey(date) {
    return `${date.getFullYear()}-${date.getMonth() + 1}-${date.getDate()}`;
  }

  /**
   * Checks if current local time falls within [targetMin, targetMin + 15min]
   * and hasn't triggered yet today.
   */
  check(date, prefs, installedSet) {
    if (!prefs?.mealEnabled) return null;

    const dk = this.dateKey(date);
    if (dk !== this.lastDateKey) {
      this.triggeredToday.clear();
      this.lastDateKey = dk;
    }

    const nowMin = date.getHours() * 60 + date.getMinutes();

    for (const slot of MEAL_SLOTS) {
      if (this.triggeredToday.has(slot.key)) continue;
      const targetMin = parseHHMM(prefs[slot.prefField] || slot.defaultTime);
      if (targetMin == null) continue;

      const diff = nowMin - targetMin;
      if (diff >= 0 && diff <= 15) {
        this.triggeredToday.add(slot.key);
        const actionId = pickAvailableAction(slot.actions, installedSet, slot.fallback || 'eat_token');
        return {
          slotKey: slot.key,
          title: slot.title,
          actionId,
          bubble: slot.bubble,
        };
      }
    }
    return null;
  }

  decideWhatToEat(installedSet) {
    const pick = MEAL_MENU_SUGGESTIONS[Math.floor(Math.random() * MEAL_MENU_SUGGESTIONS.length)];
    const actionId = installedSet.has(pick.action)
      ? pick.action
      : pickAvailableAction(['eat_lunch', 'eat_dinner', 'eat_token', 'click_happy'], installedSet, 'idle');
    return {
      actionId,
      dish: pick.dish,
      bubble: `决定了！今天就吃：${pick.dish}`,
    };
  }
}
