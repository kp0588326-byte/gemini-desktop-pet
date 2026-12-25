import test from 'node:test';
import assert from 'node:assert/strict';

import {
  ACTION_CATALOG,
  ACTION_BY_ID,
  CATEGORIES,
  detectFestival,
  pickAvailableAction,
} from '../src/catalog.js';
import {
  MealtimeScheduler,
  PomodoroTimer,
  SedentaryTracker,
  parseHHMM,
} from '../src/reminders.js';

test('catalog contains all 106 unique actions across 10 categories', () => {
  assert.equal(ACTION_CATALOG.length, 106);
  assert.equal(Object.keys(ACTION_BY_ID).length, 106);
  assert.equal(CATEGORIES.length, 10);

  const catIds = new Set(CATEGORIES.map((c) => c.id));
  for (const act of ACTION_CATALOG) {
    assert.ok(catIds.has(act.cat), `Unknown category ${act.cat} on ${act.id}`);
    assert.match(act.id, /^[a-z0-9_-]+$/);
  }
});

test('PomodoroTimer transitions focus -> short_break -> focus -> long_break', () => {
  const pomo = new PomodoroTimer({
    focusMin: 1,
    shortBreakMin: 1,
    longBreakMin: 2,
    longBreakEvery: 2,
  });

  pomo.startFocus();
  assert.equal(pomo.phase, 'focus');
  assert.equal(pomo.formatRemaining(), '01:00');

  // Tick 59s: no transition yet
  assert.equal(pomo.tick(59), null);
  assert.equal(pomo.formatRemaining(), '00:01');

  // Tick final second: enters short break
  const evt1 = pomo.tick(1);
  assert.equal(evt1.event, 'short_break_start');
  assert.equal(evt1.completedRounds, 1);
  assert.equal(pomo.phase, 'short_break');

  // Complete short break -> pauses at focus
  const evt2 = pomo.tick(60);
  assert.equal(evt2.event, 'break_finished');
  assert.equal(pomo.phase, 'focus');
  assert.equal(pomo.running, false);

  // Resume second round -> enters long break
  pomo.toggle();
  assert.equal(pomo.running, true);
  const evt3 = pomo.tick(60);
  assert.equal(evt3.event, 'long_break_start');
  assert.equal(evt3.nextMinutes, 2);
  assert.equal(pomo.phase, 'long_break');
});

test('SedentaryTracker fires once at interval and resets on acknowledgeRest', () => {
  const tracker = new SedentaryTracker({ enabled: true, intervalMin: 30 });
  assert.equal(tracker.tick(1799, false), null);

  // Paused tick does not advance
  assert.equal(tracker.tick(10, true), null);

  const alert = tracker.tick(1, false);
  assert.equal(alert.event, 'sedentary_alert');
  assert.equal(alert.minutesSat, 30);

  // Does not spam again before acknowledgment
  assert.equal(tracker.tick(60, false), null);

  tracker.acknowledgeRest();
  assert.equal(tracker.tick(60, false), null);
});

test('MealtimeScheduler triggers once per slot per day and falls back gracefully', () => {
  const sched = new MealtimeScheduler();
  const prefs = {
    mealEnabled: true,
    mealBreakfast: '08:00',
    mealLunch: '12:00',
    mealTea: '15:30',
    mealDinner: '18:30',
    mealNight: '23:00',
  };

  // Only core 18 pack installed (has eat_token, not eat_lunch)
  const coreOnly = new Set(['idle', 'eat_token', 'click_happy']);
  const lunchTime = new Date(2026, 5, 10, 12, 5, 0);
  const hit1 = sched.check(lunchTime, prefs, coreOnly);
  assert.equal(hit1.slotKey, 'lunch');
  assert.equal(hit1.actionId, 'eat_token');

  // Same slot won't trigger twice on same day
  assert.equal(sched.check(new Date(2026, 5, 10, 12, 10, 0), prefs, coreOnly), null);

  // With full pack installed, next day picks dedicated lunch animation
  const fullPack = new Set(['idle', 'eat_lunch', 'eat_token']);
  const nextDayLunch = new Date(2026, 5, 11, 12, 2, 0);
  const hit2 = sched.check(nextDayLunch, prefs, fullPack);
  assert.equal(hit2.slotKey, 'lunch');
  assert.equal(hit2.actionId, 'eat_lunch');
});

test('parseHHMM and festival detection work reliably', () => {
  assert.equal(parseHHMM('08:30'), 510);
  assert.equal(parseHHMM('23:59'), 1439);
  assert.equal(parseHHMM('25:00'), null);
  assert.equal(parseHHMM('bad'), null);

  const xmas = detectFestival(new Date(2026, 11, 25, 14, 0, 0), 'auto');
  assert.equal(xmas?.id, 'christmas');

  const override = detectFestival(new Date(2026, 4, 10, 14, 0, 0), 'spring');
  assert.equal(override?.id, 'spring');

  assert.equal(detectFestival(new Date(2026, 11, 25, 14, 0, 0), 'none'), null);

  assert.equal(pickAvailableAction(['missing_a', 'eat_token'], new Set(['eat_token']), 'idle'), 'eat_token');
  assert.equal(pickAvailableAction(['missing_a'], new Set(['idle']), 'idle'), 'idle');
});
