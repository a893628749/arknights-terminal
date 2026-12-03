/* ==========================================================================
   RHODES ISLAND DAILY TERMINAL
   Vanilla JS. No build step required for the development version.
   ========================================================================== */
(function () {
  'use strict';

  var DATA = window.AK_DATA;
  var STORAGE_KEY = 'rhodes_daily_terminal_v1';
  var DAY_MS = 86400000;
  var WEEK_LABELS = ['星期日', '星期一', '星期二', '星期三', '星期四', '星期五', '星期六'];
  var MONTH_EN = ['JANUARY', 'FEBRUARY', 'MARCH', 'APRIL', 'MAY', 'JUNE', 'JULY', 'AUGUST', 'SEPTEMBER', 'OCTOBER', 'NOVEMBER', 'DECEMBER'];
  var MONTH_SHORT = ['JAN', 'FEB', 'MAR', 'APR', 'MAY', 'JUN', 'JUL', 'AUG', 'SEP', 'OCT', 'NOV', 'DEC'];
  var MAX_DAILY = DATA.dailyMax;
  var MAX_WEEKLY = DATA.weeklyMax;

  var $ = function (sel, root) { return (root || document).querySelector(sel); };
  var $$ = function (sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); };

  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function clamp(n, min, max) { return Math.max(min, Math.min(max, n)); }
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c];
    });
  }
  function formatInt(n) { return Math.round(Number(n) || 0).toLocaleString('en-US'); }
  function formatCompact(n) {
    n = Number(n) || 0;
    if (n >= 10000) {
      var v = n / 10000;
      return (Math.round(v * 10) / 10).toFixed(v % 1 === 0 ? 0 : 1) + '万';
    }
    return formatInt(n);
  }
  function formatQty(n) {
    n = Number(n) || 0;
    if (n >= 10000) return formatCompact(n);
    return formatInt(n);
  }
  function formatClock(sec) {
    sec = Math.max(0, Math.floor(sec));
    var h = Math.floor(sec / 3600);
    var m = Math.floor((sec % 3600) / 60);
    var s = sec % 60;
    return pad2(h) + ':' + pad2(m) + ':' + pad2(s);
  }
  function formatResetCountdown(sec, period) {
    sec = Math.max(0, Math.floor(sec));
    if (period === 'weekly' && sec >= 86400) {
      var days = Math.floor(sec / 86400);
      var h = Math.floor((sec % 86400) / 3600);
      var m = Math.floor((sec % 3600) / 60);
      return days + 'D ' + pad2(h) + ':' + pad2(m);
    }
    return formatClock(sec);
  }
  function formatTime(ts) {
    var d = new Date(ts);
    return pad2(d.getHours()) + ':' + pad2(d.getMinutes());
  }
  function formatDateLong(d) {
    return d.getFullYear() + '.' + pad2(d.getMonth() + 1) + '.' + pad2(d.getDate());
  }

  // ----- Game-day (04:00 reset) helpers ------------------------------------
  function gameDayStart(date) {
    var d = new Date(date || Date.now());
    var x = new Date(d.getFullYear(), d.getMonth(), d.getDate(), 4, 0, 0, 0);
    if (d.getTime() < x.getTime()) x.setDate(x.getDate() - 1);
    return x;
  }
  function dateKeyOf(d) {
    return d.getFullYear() + '-' + pad2(d.getMonth() + 1) + '-' + pad2(d.getDate());
  }
  function dayKey(date) { return dateKeyOf(gameDayStart(date)); }
  function weekKey(date) {
    var d = gameDayStart(date);
    var off = (d.getDay() + 6) % 7;
    d.setDate(d.getDate() - off);
    return dateKeyOf(d);
  }
  function nextDailyReset() {
    var now = new Date();
    var x = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 4, 0, 0, 0);
    if (now.getTime() >= x.getTime()) x.setDate(x.getDate() + 1);
    return x;
  }
  function nextWeeklyReset() {
    var d = gameDayStart();
    var wi = (d.getDay() + 6) % 7; // Monday = 0
    d.setDate(d.getDate() + (wi === 0 ? 7 : 7 - wi));
    d.setHours(4, 0, 0, 0);
    return d;
  }
  function keyToDate(key) {
    var p = key.split('-').map(Number);
    return new Date(p[0], p[1] - 1, p[2], 12, 0, 0, 0);
  }
  function addDays(key, n) {
    var d = keyToDate(key);
    d.setDate(d.getDate() + n);
    return dateKeyOf(d);
  }
  function daysBetween(a, b) {
    return Math.round((keyToDate(b).getTime() - keyToDate(a).getTime()) / DAY_MS);
  }
  function isWeekendKey(key) {
    var w = keyToDate(key).getDay();
    return w === 0 || w === 6;
  }

  function tasksFor(period) {
    return period === 'weekly' ? DATA.weeklyTasks : DATA.dailyTasks;
  }
  function maxFor(period) {
    return period === 'weekly' ? MAX_WEEKLY : MAX_DAILY;
  }
  function rewardsFor(period) {
    return DATA.rewards[period] || DATA.rewards.daily;
  }

  function defaultState() {
    return {
      version: 1,
      doctor: '博士',
      assistant: 'amiya',
      settings: { intro: 'full', sound: true, voice: true, bgm: true },
      daily: { key: dayKey(), done: {}, celebrated: false },
      weekly: { key: weekKey(), done: {}, annihilation: { key: weekKey(), jade: 0, runs: 0 } },
      assistantLog: [{ t: Date.now(), text: '阿米娅已连接终端，助理记录已就绪。' }],
      history: {},
      mastery: { operators: [], selected: null },
      prts: { ok: false, lastSync: 0, revid: null, dailyCount: DATA.meta.officialDaily, weeklyCount: DATA.meta.officialWeekly, error: '' }
    };
  }

  var state = defaultState();
  var ui = {
    view: 'terminal',
    period: 'daily',
    filter: 'all',
    calendarCursor: (function () { var d = gameDayStart(); return new Date(d.getFullYear(), d.getMonth(), 1, 12); })(),
    selectedKey: dayKey(),
    mastery: { skill: 0, level: 3, loading: false, migrating: false },
    crafts: {},
    bootActive: false,
    bootTimer: null,
    bootRaf: 0,
    bootStart: 0,
    bootDuration: 5400,
    bootLogIndex: 0,
    justDone: '',
    justClaimed: 0,
    lastQuote: '',
    audio: null,
    voiceAudio: null,
    clearAudio: null,
    bgmAudio: null,
    bgmTimer: null,
    audioPreload: {},
    lastFocus: null,
    toastCount: 0,
    storageWarned: false
  };

  // ----- Persistence --------------------------------------------------------
  function loadState() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var obj = JSON.parse(raw);
      if (!obj || typeof obj !== 'object') return;
      var base = defaultState();
      state = Object.assign(base, obj);
      state.settings = Object.assign(base.settings, obj.settings || {});
      state.daily = Object.assign({ key: dayKey(), done: {}, celebrated: false }, obj.daily || {});
      state.weekly = Object.assign({ key: weekKey(), done: {}, annihilation: { key: weekKey(), jade: 0, runs: 0 } }, obj.weekly || {});
      if (!state.weekly.annihilation || state.weekly.annihilation.key !== weekKey()) {
        state.weekly.annihilation = { key: weekKey(), jade: 0, runs: 0 };
      }
      state.assistantLog = Array.isArray(obj.assistantLog) ? obj.assistantLog.slice(0, 12) : [];
      state.history = obj.history && typeof obj.history === 'object' ? obj.history : {};
      state.mastery = Object.assign({ operators: [], selected: null }, obj.mastery || {});
      if (!Array.isArray(state.mastery.operators)) state.mastery.operators = [];
      if (state.mastery.operators.length && !state.mastery.selected) state.mastery.selected = state.mastery.operators[0].name;
      state.prts = Object.assign(base.prts, obj.prts || {});
      if (!state.doctor) state.doctor = '博士';
      if (state.assistant !== 'guard') state.assistant = 'amiya';
      if (['full', 'fast', 'off'].indexOf(state.settings.intro) < 0) state.settings.intro = 'full';
      if (typeof state.settings.sound !== 'boolean') state.settings.sound = true;
      if (typeof state.settings.voice !== 'boolean') state.settings.voice = true;
      if (typeof state.settings.bgm !== 'boolean') state.settings.bgm = true;
      if (!state.daily.done || typeof state.daily.done !== 'object') state.daily.done = {};
      if (!state.weekly.done || typeof state.weekly.done !== 'object') state.weekly.done = {};
    } catch (e) {
      // A damaged storage entry should not brick the terminal.
      state = defaultState();
    }
  }

  function saveState() {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch (e) {
      if (!ui.storageWarned) {
        ui.storageWarned = true;
        toast('无法写入本地存储，记录可能不会被保留。', null, 'LOCAL STORAGE ERROR');
      }
    }
  }

  function summaryFromDone(period, done) {
    var tasks = tasksFor(period);
    var stamps = 0;
    var count = 0;
    tasks.forEach(function (t) {
      if (done && done[t.id]) { stamps += t.stamp; count += 1; }
    });
    return {
      stamps: stamps,
      tasks: count,
      total: tasks.length,
      max: maxFor(period),
      complete: count === tasks.length
    };
  }

  function summary(period) {
    return summaryFromDone(period, state[period] && state[period].done);
  }

  function refreshDaySnapshot() {
    var key = dayKey();
    var s = summary('daily');
    var prev = state.history[key] || null;
    state.history[key] = {
      stamps: s.stamps,
      tasks: s.tasks,
      total: s.total,
      complete: s.complete,
      updatedAt: Date.now(),
      createdAt: prev && prev.createdAt ? prev.createdAt : Date.now()
    };
  }

  function ensurePeriods(silent) {
    var changed = false;
    var dk = dayKey();
    var wk = weekKey();

    if (state.daily.key !== dk) {
      if (state.daily.key) {
        var old = summaryFromDone('daily', state.daily.done);
        if (old.tasks > 0) {
          state.history[state.daily.key] = {
            stamps: old.stamps, tasks: old.tasks, total: old.total,
            complete: old.complete, updatedAt: Date.now(),
            createdAt: (state.history[state.daily.key] && state.history[state.daily.key].createdAt) || Date.now()
          };
        }
      }
      state.daily = { key: dk, done: {}, celebrated: false };
      changed = true;
    }
    if (state.weekly.key !== wk) {
      state.weekly = { key: wk, done: {}, annihilation: { key: wk, jade: 0, runs: 0 } };
      changed = true;
    }
    if (changed) {
      saveState();
      if (!silent) toast('罗德岛日常已刷新。新的一天，博士。', null, 'DAILY RESET / 04:00');
    }
    return changed;
  }

  // ----- Audio --------------------------------------------------------------
  function audioContext() {
    if (!state.settings.sound) return null;
    if (!ui.audio) {
      var AC = window.AudioContext || window.webkitAudioContext;
      if (!AC) return null;
      try { ui.audio = new AC(); } catch (e) { return null; }
    }
    if (ui.audio.state === 'suspended') {
      try { ui.audio.resume(); } catch (e) { /* ignore */ }
    }
    return ui.audio;
  }

  function tone(freq, duration, when, gainValue, type) {
    var ctx = audioContext();
    if (!ctx) return;
    var t = ctx.currentTime + (when || 0);
    var osc = ctx.createOscillator();
    var gain = ctx.createGain();
    osc.type = type || 'triangle';
    osc.frequency.setValueAtTime(freq, t);
    gain.gain.setValueAtTime(0.0001, t);
    gain.gain.exponentialRampToValueAtTime(gainValue || 0.035, t + 0.008);
    gain.gain.exponentialRampToValueAtTime(0.0001, t + duration);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + duration + 0.02);
  }

  function playCheck() { tone(660, 0.08, 0, 0.03); tone(990, 0.12, 0.055, 0.025); }
  function playUncheck() { tone(320, 0.09, 0, 0.025, 'sine'); }
  function playReward() { tone(523.25, 0.11, 0, 0.03); tone(659.25, 0.12, 0.09, 0.028); tone(783.99, 0.18, 0.18, 0.025); }
  var AUDIO_SRC = {
    title: 'assets/audio/title.mp3',
    victory: 'assets/audio/victory.mp3',
    amiya_greeting: 'assets/audio/amiya_greeting.mp3',
    amiya_clear: 'assets/audio/amiya_clear.mp3'
  };
  var TITLE_VOLUME = 0.2;
  var TITLE_FADE = 1400;
  var TITLE_FALLBACK_SECONDS = 6;
  // The title track is 47s long, so the boot bar maps onto a short window of it
  // instead of the whole file: greeting ends -> bar starts, +SPAN -> 100%.
  var BOOT_MUSIC_SPAN = 6.2;
  var BOOT_FADE_LEAD = 1.2;

  // Every audio element lives here so a <audio> is created exactly once and is
  // never fully buffered up front. victory / amiya_clear stay lazy until played.
  function audioEl(name) {
    if (!AUDIO_SRC[name]) return null;
    if (ui.audioPreload[name]) return ui.audioPreload[name];
    try {
      var audio = new Audio(AUDIO_SRC[name]);
      audio.preload = 'metadata';
      ui.audioPreload[name] = audio;
      return audio;
    } catch (e) {
      return null;
    }
  }

  function audioDuration(name) {
    var audio = audioEl(name);
    if (audio && isFinite(audio.duration) && audio.duration > 1) return audio.duration;
    return TITLE_FALLBACK_SECONDS;
  }

  // First paint only needs the two files the boot sequence actually uses.
  function preloadAudio() {
    ['title', 'amiya_greeting'].forEach(function (name) {
      var audio = audioEl(name);
      if (!audio) return;
      try {
        if (audio.readyState < 1) audio.load();
      } catch (e) { /* ignore */ }
    });
  }

  function stopBgm() {
    if (ui.bgmTimer) {
      clearTimeout(ui.bgmTimer);
      ui.bgmTimer = null;
    }
    if (ui.bgmAudio) {
      ui.bgmAudio.pause();
      ui.bgmAudio.currentTime = 0;
      ui.bgmAudio = null;
    }
  }

  function fadeBgm(audio, target, ms, stopAfter) {
    if (!audio) return;
    var from = audio.volume;
    var start = performance.now();
    function step(now) {
      if (ui.bgmAudio !== audio) return;
      var k = Math.min(1, (now - start) / ms);
      audio.volume = from + (target - from) * k;
      if (k < 1) requestAnimationFrame(step);
      else if (stopAfter) {
        audio.pause();
        if (ui.bgmAudio === audio) ui.bgmAudio = null;
      }
    }
    requestAnimationFrame(step);
  }

  // Title music is the clock for the whole boot sequence: it fades in while the
  // greeting plays, then its own currentTime drives the progress bar.
  function playTitleBgm(fadeInMs) {
    if (!state.settings.sound || !state.settings.bgm) return null;
    stopBgm();
    try {
      var audio = audioEl('title');
      if (!audio) return null;
      audio.currentTime = 0;
      ui.bgmAudio = audio;
      audio.volume = 0;
      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () {});
      fadeBgm(audio, TITLE_VOLUME, Math.max(400, fadeInMs || 2400), false);
      return audio;
    } catch (e) {
      return null;
    }
  }

  function playVictoryBgm() {
    if (!state.settings.sound || !state.settings.bgm) return;
    stopBgm();
    try {
      var audio = audioEl('victory');
      if (!audio) return;
      audio.currentTime = 0;
      ui.bgmAudio = audio;
      audio.volume = 0.18;
      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () {});
      ui.bgmTimer = window.setTimeout(function () {
        if (ui.bgmAudio === audio) fadeBgm(audio, 0, 1200, true);
      }, Math.max(900, (audioDuration('victory') - 1.4) * 1000));
    } catch (e) { /* keep the result screen silent */ }
  }

  function playClear() {
    if (!state.settings.sound || !state.settings.voice) return;
    try {
      if (ui.clearAudio) {
        ui.clearAudio.pause();
        ui.clearAudio.currentTime = 0;
      }
      var audio = audioEl('amiya_clear');
      if (!audio) return;
      audio.currentTime = 0;
      ui.clearAudio = audio;
      audio.volume = 0.9;
      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () {});
    } catch (e) { /* keep the result screen silent if audio is unavailable */ }
  }
  function playBoot() { tone(110, 0.5, 0, 0.02, 'sine'); tone(220, 0.4, 0.1, 0.015, 'sine'); }

  // ----- Toast --------------------------------------------------------------
  function toast(message, icon, sub) {
    var root = $('#toastRoot');
    if (!root) return;
    var el = document.createElement('div');
    el.className = 'toast';
    var iconHtml = icon ? '<img src="' + icon + '" alt="">' : '';
    el.innerHTML = iconHtml + '<div><div>' + esc(message) + '</div>' + (sub ? '<small>' + esc(sub) + '</small>' : '') + '</div>';
    root.appendChild(el);
    ui.toastCount += 1;
    while (root.children.length > 4) root.removeChild(root.firstElementChild);
    window.setTimeout(function () {
      el.classList.add('is-out');
      window.setTimeout(function () { if (el.parentNode) el.parentNode.removeChild(el); }, 320);
    }, 3200);
    return el;
  }

  // ----- Formatting helpers -------------------------------------------------
  function rewardItemsFor(reward, key) {
    if (reward.weekendItems && isWeekendKey(key)) return reward.weekendItems;
    return reward.items;
  }
  function itemName(id) { return (DATA.items[id] && DATA.items[id].name) || id; }
  function itemIcon(id) { return (DATA.items[id] && DATA.items[id].icon) || DATA.icons.stamp; }
  function rewardItemHtml(item) {
    return '<span class="reward-item" title="' + esc(itemName(item.id)) + ' ×' + item.qty + '">' +
      '<img src="' + itemIcon(item.id) + '" alt="">' +
      '<span><b>' + esc(itemName(item.id)) + '</b><small>×' + formatQty(item.qty) + '</small></span>' +
      '</span>';
  }
  function rewardLabel(reward) {
    return reward.items.map(function (it) { return itemName(it.id) + ' ×' + formatQty(it.qty); }).join(' / ');
  }
  function claimedRewards(period) {
    var stamps = summary(period).stamps;
    var key = dayKey();
    return rewardsFor(period).filter(function (r) { return stamps >= r.threshold; }).map(function (r) {
      return { threshold: r.threshold, items: rewardItemsFor(r, key) };
    });
  }
  function aggregateResources(period) {
    var out = { lmd: 0, orundum: 0 };
    claimedRewards(period).forEach(function (r) {
      r.items.forEach(function (it) {
        if (it.id === 'lmd') out.lmd += it.qty;
        if (it.id === 'orundum') out.orundum += it.qty;
      });
    });
    // Annihilation is the weekly source of orundum and must be reflected in
    // the top HUD immediately after each run is recorded.
    out.orundum += annihilationState().jade;
    return out;
  }

  // ----- Global rendering ---------------------------------------------------
  function renderAll() {
    ensurePeriods(true);
    refreshDaySnapshot();
    renderHud();
    renderDate();
    renderMission();
    renderSource();
    renderAssistant();
    if (ui.view === 'mastery') renderMastery();
    saveState();
  }

  function renderHud() {
    var s = summary(ui.period);
    var res = aggregateResources(ui.period);
    var stampEl = $('#hudStamp');
    var maxEl = $('#hudStampMax');
    if (stampEl) stampEl.textContent = s.stamps;
    if (maxEl) maxEl.textContent = s.max;
    if ($('#hudOrundum')) $('#hudOrundum').textContent = formatCompact(res.orundum);
    if ($('#hudLmd')) $('#hudLmd').textContent = formatCompact(res.lmd);
    var stampHost = stampEl && stampEl.closest('.res');
    if (stampHost) stampHost.title = (ui.period === 'weekly' ? '本周' : '今日') + '印章 / 上限';
    var orundumHost = $('#hudOrundum') && $('#hudOrundum').closest('.res');
    if (orundumHost) orundumHost.title = (ui.period === 'weekly' ? '本周' : '今日') + '奖励合计 · 合成玉';
    var lmdHost = $('#hudLmd') && $('#hudLmd').closest('.res');
    if (lmdHost) lmdHost.title = (ui.period === 'weekly' ? '本周' : '今日') + '奖励合计 · 龙门币';
  }

  function renderDate() {
    var d = gameDayStart();
    var en = 'GAME DAY · ' + MONTH_SHORT[d.getMonth()] + ' ' + pad2(d.getDate());
    var cn = (d.getMonth() + 1) + '月' + pad2(d.getDate()) + '日';
    if ($('#dateEn')) $('#dateEn').textContent = en;
    if ($('#dateCn')) $('#dateCn').textContent = cn;
    if ($('#weekdayCn')) $('#weekdayCn').textContent = WEEK_LABELS[d.getDay()];
    if ($('#archiveDoctor')) $('#archiveDoctor').textContent = state.doctor;
    if ($('#attendanceQuote')) $('#attendanceQuote').textContent = DATA.quotes.attendance[0];
  }

  function pickQuote(view) {
    var list = DATA.quotes[view] || DATA.quotes.terminal;
    if (view === 'terminal') {
      var s = summary('daily');
      if (s.complete) return DATA.quotes.complete;
      if (s.stamps > 0) return list[1] || list[0];
      return list[0];
    }
    var candidate = list[Math.floor(Math.random() * list.length)] || list[0];
    if (candidate === ui.lastQuote && list.length > 1) candidate = list[(list.indexOf(candidate) + 1) % list.length];
    ui.lastQuote = candidate;
    return candidate;
  }

  function assistantLog(text) {
    state.assistantLog = Array.isArray(state.assistantLog) ? state.assistantLog : [];
    state.assistantLog.unshift({ t: Date.now(), text: String(text || '').slice(0, 80) });
    state.assistantLog = state.assistantLog.slice(0, 8);
    saveState();
    renderAssistantLog();
  }

  function renderAssistantLog() {
    var host = $('#assistantLog');
    if (!host) return;
    var log = Array.isArray(state.assistantLog) ? state.assistantLog.slice(0, 4) : [];
    if (!log.length) {
      host.innerHTML = '<div class="assistant-log-item"><span>--:--</span><b>等待博士的指令。</b></div>';
      return;
    }
    host.innerHTML = log.map(function (item) {
      var d = new Date(item.t);
      var hh = String(d.getHours()).padStart(2, '0');
      var mm = String(d.getMinutes()).padStart(2, '0');
      return '<div class="assistant-log-item"><span>' + hh + ':' + mm + '</span><b>' + esc(item.text) + '</b></div>';
    }).join('');
  }

  function renderAssistant() {
    var img = $('#assistantImg');
    if (!img) return;
    // The assistant card uses the official operator avatar, never the opaque
    // full-art square. This keeps Amiya and future operators visually stable.
    var src = 'assets/amiya-icon.webp';
    if (img.getAttribute('src') !== src) img.src = src;
    var role = $('#assistantRole');
    if (role) role.textContent = state.assistant === 'guard' ? 'RHODES ISLAND / 近卫' : 'RHODES ISLAND / 领袖';
    if ($('#assistantProfileRole')) $('#assistantProfileRole').textContent = state.assistant === 'guard' ? '近卫 · 领袖' : '术师 · 领袖';
    var daily = summary('daily');
    var weekly = summary('weekly');
    var ann = annihilationState();
    if ($('#asDaily')) $('#asDaily').textContent = daily.tasks + ' / ' + daily.total;
    if ($('#asWeekly')) $('#asWeekly').textContent = weekly.tasks + ' / ' + weekly.total;
    if ($('#asAnn')) $('#asAnn').textContent = ann.jade + ' / 1800';
    if ($('#asTip')) {
      var tip;
      if (ann.jade >= 1800) tip = '本周剿灭已经满了。博士，剩下的时间可以休息一下。';
      else if (ann.jade > 0) tip = '本周剿灭已记录 ' + ann.jade + ' / 1800，还差 ' + (1800 - ann.jade) + '。';
      else tip = '博士，本周剿灭还没开始。我会替您记着。';
      if (!daily.complete && daily.tasks > 0) tip += ' 今日日常还差 ' + (daily.total - daily.tasks) + ' 项。';
      $('#asTip').textContent = tip;
    }
    var q = $('#quoteText');
    var text = pickQuote(ui.view);
    if (q && q.textContent !== text) {
      q.style.opacity = '0';
      window.setTimeout(function () {
        q.textContent = text;
        q.style.transition = 'opacity .3s ease';
        q.style.opacity = '1';
      }, 130);
    }
    renderAssistantLog();
  }

  // ----- Overview / weekly annihilation -----------------------------------
  function annihilationState() {
    var wk = weekKey();
    if (!state.weekly.annihilation || state.weekly.annihilation.key !== wk) {
      state.weekly.annihilation = { key: wk, jade: 0, runs: 0 };
    }
    return state.weekly.annihilation;
  }

  function renderOverview() {
    var a = annihilationState();
    var next = a.runs < 4 ? 370 : 320;
    if (a.jade >= 1800) next = 0;
    if ($('#ovJade')) $('#ovJade').textContent = formatInt(a.jade);
    if ($('#ovRuns')) $('#ovRuns').textContent = String(a.runs);
    if ($('#ovBadge')) $('#ovBadge').textContent = a.runs + ' / 5 把';
    if ($('#ovBar')) $('#ovBar').style.width = Math.min(100, a.jade / 1800 * 100) + '%';
    var btn = $('#recordAnnihilation');
    if (btn) {
      btn.disabled = a.jade >= 1800;
      btn.textContent = a.jade >= 1800 ? '本周已满' : '记录一把 +' + next;
    }
    if ($('#ovHint')) $('#ovHint').textContent = a.jade >= 1800 ? '1800 / 1800 · 本周已完成' : '下一把 +' + next + ' · 约 5 把刷满';
    var list = $('#ovRunList');
    if (list) {
      var html = '';
      for (var i = 1; i <= 5; i += 1) {
        var amount = i < 5 ? 370 : 320;
        var done = i <= a.runs;
        html += '<div class="ov-run' + (done ? ' is-done' : '') + '">' +
          '<span>' + String(i).padStart(2, '0') + '</span>' +
          '<b>' + (i === 5 ? '补满上限' : '剿灭作战') + '</b>' +
          '<em>' + (done ? '已记录' : '待记录') + '</em>' +
          '<strong>+' + amount + '</strong>' +
          '</div>';
      }
      list.innerHTML = html;
    }
    var w = summary('weekly');
    if ($('#ovWeeklyDone')) $('#ovWeeklyDone').textContent = String(w.tasks);
    if ($('#ovWeeklyBadge')) $('#ovWeeklyBadge').textContent = w.tasks + ' / ' + w.total;
    if ($('#ovWeeklyBar')) $('#ovWeeklyBar').style.width = (w.total ? w.tasks / w.total * 100 : 0) + '%';
  }

  function recordAnnihilation() {
    var a = annihilationState();
    if (a.jade >= 1800) return;
    var amount = a.runs < 4 ? 370 : 320;
    a.runs += 1;
    a.jade = Math.min(1800, a.jade + amount);
    saveState();
    renderOverview();
    renderHud();
    renderAssistant();
    assistantLog('记录本周剿灭 +' + amount + '，累计 ' + a.jade + ' / 1800。');
    playCheck();
    toast('剿灭已记录：+' + amount + ' 合成玉', DATA.icons.sanity || null, 'WEEKLY / ANNIHILATION');
  }

  // ----- Mission view -------------------------------------------------------
  function renderMission() {
    var s = summary(ui.period);
    var tasks = tasksFor(ui.period);
    var rewards = rewardsFor(ui.period);
    var period = ui.period;

    if ($('#stampNow')) $('#stampNow').textContent = s.stamps;
    if ($('#stampMax')) $('#stampMax').textContent = s.max;
    if ($('#taskDone')) $('#taskDone').textContent = s.tasks;
    if ($('#taskTotal')) $('#taskTotal').textContent = s.total;
    if ($('#deckMode')) $('#deckMode').textContent = period === 'weekly' ? 'WEEKLY' : 'DAILY';

    var quick = $('#quickCheck');
    if (quick) {
      quick.hidden = period !== 'daily';
      quick.classList.toggle('is-done', period === 'daily' && s.complete);
      var quickTitle = quick.querySelector('.qc-copy b');
      var quickSub = quick.querySelector('.qc-copy small');
      if (quickTitle) quickTitle.textContent = s.complete ? '已完成' : '今日打卡';
      if (quickSub) quickSub.textContent = s.complete ? 'ALL CLEAR' : '一键完成日常';
      quick.title = s.complete ? '查看今日完成画面' : '一键完成今日全部日常任务';
    }

    var segbar = $('#segbar');
    if (segbar) {
      var html = '';
      var thresholds = {};
      rewards.forEach(function (r) { thresholds[r.threshold] = true; });
      for (var i = 1; i <= s.max; i += 1) {
        html += '<span class="seg' + (i <= s.stamps ? ' is-on' : '') + (thresholds[i] ? ' is-milestone' : '') + '"></span>';
      }
      segbar.innerHTML = html;
      segbar.setAttribute('aria-valuemax', s.max);
      segbar.setAttribute('aria-valuenow', s.stamps);
    }

    var next = null;
    for (var j = 0; j < rewards.length; j += 1) {
      if (rewards[j].threshold > s.stamps) { next = rewards[j]; break; }
    }
    if ($('#nextGoal')) {
      $('#nextGoal').textContent = next
        ? ('再获得 ' + (next.threshold - s.stamps) + ' 枚印章 · 解锁 ' + rewardLabel(next))
        : ('全部 ' + s.max + ' 枚印章奖励已解锁');
    }

    $$('.period-btn').forEach(function (btn) {
      var on = btn.getAttribute('data-period') === period;
      btn.classList.toggle('is-active', on);
      btn.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.filter-btn').forEach(function (btn) {
      btn.classList.toggle('is-active', btn.getAttribute('data-filter') === ui.filter);
    });

    renderTaskList(period, tasks);
    renderRewardList(period, s, rewards);
    renderOverview();
    renderHud();
  }

  function renderTaskList(period, tasks) {
    var host = $('#taskList');
    if (!host) return;
    var oldScroll = host.scrollTop;
    var done = state[period].done || {};
    var list = tasks.slice();
    if (ui.filter === 'open') list = list.filter(function (t) { return !done[t.id]; });
    if (ui.filter === 'done') list = list.filter(function (t) { return !!done[t.id]; });

    if (!list.length) {
      host.innerHTML = '<div class="task-empty"><b>NO MISSION</b>' +
        (ui.filter === 'done' ? '还没有已完成的任务。' : '这一栏暂时没有任务。') + '</div>';
      return;
    }

    var html = '';
    list.forEach(function (t, idx) {
      var isDone = !!done[t.id];
      html += '<button class="task-row' + (isDone ? ' is-done' : '') + (ui.justDone === t.id ? ' is-just-done' : '') +
        '" type="button" data-task-id="' + esc(t.id) + '" data-period="' + period + '" aria-pressed="' + isDone + '">' +
        '<span class="task-idx">' + pad2(idx + 1) + '</span>' +
        '<span class="task-check"><svg aria-hidden="true"><use href="#i-check"></use></svg></span>' +
        '<span class="task-main"><b>' + esc(t.name) + '</b><small>' + esc(t.cat) + ' / ' + esc(t.en) + '</small></span>' +
        '<span class="task-stamp"><img src="' + DATA.icons.stamp + '" alt="">+' + t.stamp + '</span>' +
        '</button>';
    });
    host.innerHTML = html;
    host.scrollTop = oldScroll;
    if ($('#listTitle')) $('#listTitle').textContent = ui.filter === 'done' ? '已完成' : (ui.filter === 'open' ? '待执行' : '任务清单');
  }

  function renderRewardList(period, s, rewards) {
    var host = $('#rewardList');
    if (!host) return;
    var key = dayKey();
    var next = null;
    for (var i = 0; i < rewards.length; i += 1) {
      if (rewards[i].threshold > s.stamps) { next = rewards[i]; break; }
    }
    var html = '';
    rewards.forEach(function (r) {
      var claimed = s.stamps >= r.threshold;
      var isNext = next === r;
      var items = rewardItemsFor(r, key);
      var stateText = claimed ? '已获得' : (isNext ? '差 ' + (r.threshold - s.stamps) + ' 枚' : '未解锁');
      html += '<div class="reward-row' + (claimed ? ' is-claimed' : '') + (isNext ? ' is-next' : '') +
        (ui.justClaimed === r.threshold ? ' is-just-claimed' : '') + '" data-threshold="' + r.threshold + '">' +
        '<div class="reward-req"><img src="' + DATA.icons.stamp + '" alt="">' + r.threshold + '</div>' +
        '<div class="reward-items">' + items.map(rewardItemHtml).join('') + '</div>' +
        '<div class="reward-state">' + stateText + '</div>' +
        '</div>';
    });
    host.innerHTML = html;
  }

  function toggleTask(id) {
    var period = ui.period;
    var task = tasksFor(period).filter(function (t) { return t.id === id; })[0];
    if (!task) return;
    var before = summary(period);
    var beforeClaimed = claimedThresholds(period);
    var done = state[period].done;
    var wasDone = !!done[id];
    if (wasDone) delete done[id];
    else done[id] = Date.now();
    var after = summary(period);
    var afterClaimed = claimedThresholds(period);
    var newClaims = afterClaimed.filter(function (t) { return beforeClaimed.indexOf(t) < 0; });

    ui.justDone = wasDone ? '' : id;
    if (wasDone) playUncheck();
    else playCheck();

    if (newClaims.length) {
      ui.justClaimed = newClaims[newClaims.length - 1];
      playReward();
      var claimText = newClaims.map(function (threshold) {
        var r = rewardsFor(period).filter(function (x) { return x.threshold === threshold; })[0];
        return r ? rewardLabel(r) : '';
      }).filter(Boolean).join(' / ');
      toast('印章奖励已记录：' + (claimText || newClaims.length + ' 档'), DATA.icons.stamp, 'MILESTONE / ' + newClaims.join(' · '));
    }

    refreshDaySnapshot();
    saveState();
    renderAll();
    if (ui.justDone) {
      var row = $('#taskList .task-row[data-task-id="' + ui.justDone + '"]');
      if (row) row.focus({ preventScroll: true });
    }
    assistantLog('任务「' + task.name + '」' + (wasDone ? '取消完成' : '已记录') + '。');
    window.setTimeout(function () { ui.justDone = ''; }, 700);
    window.setTimeout(function () { ui.justClaimed = 0; }, 1100);

    if (period === 'daily' && after.complete && !state.daily.celebrated) {
      state.daily.celebrated = true;
      saveState();
      window.setTimeout(showComplete, 600);
    }
    if (after.complete && !wasDone) {
      // Keep the quote in sync with the completed state.
      renderAssistant();
    }
  }

  function claimedThresholds(period) {
    var s = summary(period);
    return rewardsFor(period).filter(function (r) { return s.stamps >= r.threshold; }).map(function (r) { return r.threshold; });
  }

  function quickComplete() {
    if (ui.period !== 'daily') return;
    var before = summary('daily');
    if (before.complete) {
      showComplete();
      return;
    }
    var beforeClaimed = claimedThresholds('daily');
    var stampNow = Date.now();
    DATA.dailyTasks.forEach(function (t) { state.daily.done[t.id] = stampNow; });
    state.daily.celebrated = true;
    var after = summary('daily');
    var afterClaimed = claimedThresholds('daily');
    var newClaims = afterClaimed.filter(function (t) { return beforeClaimed.indexOf(t) < 0; });
    refreshDaySnapshot();
    saveState();
    renderAll();
    if (newClaims.length) {
      var text = newClaims.map(function (threshold) {
        var r = rewardsFor('daily').filter(function (x) { return x.threshold === threshold; })[0];
        return r ? rewardLabel(r) : '';
      }).filter(Boolean).join(' / ');
      toast('今日日常已一键完成：' + after.tasks + ' 项 / ' + after.stamps + ' 枚印章。', DATA.icons.stamp, 'QUICK CHECK / ' + (text || 'ALL REWARDS'));
    }
    assistantLog('今日日常已一键完成：' + after.tasks + ' 项任务。');
    window.setTimeout(showComplete, 650);
  }

  // ----- Calendar / attendance ---------------------------------------------
  function historyEntry(key) {
    if (key === dayKey()) {
      var s = summary('daily');
      return { stamps: s.stamps, tasks: s.tasks, total: s.total, complete: s.complete };
    }
    return state.history[key] || null;
  }

  function renderCalendar() {
    var grid = $('#calendarGrid');
    if (!grid) return;
    var d = ui.calendarCursor;
    var y = d.getFullYear();
    var m = d.getMonth();
    var first = new Date(y, m, 1, 12);
    var offset = (first.getDay() + 6) % 7;
    var total = new Date(y, m + 1, 0).getDate();
    var today = dayKey();
    var html = '';
    for (var i = 0; i < offset; i += 1) html += '<div class="cal-day is-empty" aria-hidden="true"></div>';
    var monthStamps = 0;
    var monthComplete = 0;
    for (var day = 1; day <= total; day += 1) {
      var key = y + '-' + pad2(m + 1) + '-' + pad2(day);
      var rec = historyEntry(key);
      var stamps = rec ? rec.stamps : 0;
      var complete = rec && rec.complete;
      var isToday = key === today;
      var isFuture = key > today;
      if (stamps) monthStamps += stamps;
      if (complete) monthComplete += 1;
      var cls = 'cal-day';
      if (stamps > 0) cls += ' is-past is-partial';
      if (complete) cls += ' is-complete';
      if (isToday) cls += ' is-today';
      if (isFuture) cls += ' is-future';
      if (key === ui.selectedKey) cls += ' is-selected';
      var pct = clamp(stamps / MAX_DAILY * 100, 0, 100);
      html += '<button class="' + cls + '" type="button" data-date="' + key + '"' +
        (isFuture ? ' disabled' : '') +
        ' aria-label="' + key + '，' + (complete ? '已完整出勤' : stamps ? '获得 ' + stamps + ' 枚印章' : '暂无记录') + '">' +
        '<span class="d-num">' + pad2(day) + '</span>' +
        '<span class="d-meta">' + (stamps ? stamps + ' / 22' : '—') + '</span>' +
        '<span class="d-fill"><i style="width:' + pct + '%"></i></span>' +
        '</button>';
    }
    grid.innerHTML = html;
    if ($('#calendarYear')) $('#calendarYear').textContent = y;
    if ($('#calendarMonth')) $('#calendarMonth').textContent = pad2(m + 1);
    if ($('#calendarMonthEn')) $('#calendarMonthEn').textContent = MONTH_EN[m];
    if ($('#monthComplete')) $('#monthComplete').textContent = monthComplete;
    if ($('#monthStamps')) $('#monthStamps').textContent = monthStamps;
    var best = bestStreak();
    if ($('#bestStreak')) $('#bestStreak').textContent = best;
    var nextBtn = $('#nextMonth');
    if (nextBtn) {
      var now = gameDayStart();
      nextBtn.disabled = (y > now.getFullYear()) || (y === now.getFullYear() && m >= now.getMonth());
      nextBtn.style.opacity = nextBtn.disabled ? '.3' : '';
    }
    var prevBtn = $('#prevMonth');
    if (prevBtn) prevBtn.disabled = false;
    renderDayDetail(ui.selectedKey);
  }

  function renderDayDetail(key) {
    if (!key) key = ui.selectedKey;
    var rec = historyEntry(key);
    var d = keyToDate(key);
    var today = dayKey();
    var stamps = rec ? rec.stamps : 0;
    var complete = rec && rec.complete;
    if ($('#ddDate')) $('#ddDate').textContent = pad2(d.getMonth() + 1) + ' / ' + pad2(d.getDate());
    if ($('#ddWeek')) $('#ddWeek').textContent = WEEK_LABELS[d.getDay()] + ' · ' + d.getFullYear();
    if ($('#ddStamps')) $('#ddStamps').textContent = stamps;
    var ring = $('#ddRing');
    if (ring) {
      var c = 2 * Math.PI * 50;
      ring.style.strokeDasharray = c;
      ring.style.strokeDashoffset = c * (1 - clamp(stamps / MAX_DAILY, 0, 1));
    }
    var note = $('#ddNote');
    if (note) {
      if (key === today) {
        note.textContent = complete
          ? '今日日常已全部完成。博士，辛苦了。'
          : (stamps ? '今天的任务正在推进，还差 ' + (MAX_DAILY - stamps) + ' 枚印章即可完成全部奖励。' : '今天的任务还没有开始。博士，请安排今日行程。');
      } else if (key > today) {
        note.textContent = '尚未抵达的日期。罗德岛的时间仍在向前。';
      } else if (complete) {
        note.textContent = '完整出勤记录。当天的日常任务全部完成，印章奖励已全部解锁。';
      } else if (stamps > 0) {
        note.textContent = '部分完成，共记录 ' + stamps + ' 枚印章。点击任务页可以查看当前进度。';
      } else {
        note.textContent = '这一天没有留下任务记录。';
      }
    }
    if ($('#ddGo')) $('#ddGo').style.display = key === today ? '' : 'none';
    $$('.cal-day').forEach(function (b) { b.classList.toggle('is-selected', b.getAttribute('data-date') === key); });
  }

  function bestStreak() {
    var keys = Object.keys(state.history).filter(function (k) { return state.history[k] && state.history[k].complete; }).sort();
    if (!keys.length) return 0;
    var best = 1;
    var run = 1;
    for (var i = 1; i < keys.length; i += 1) {
      if (daysBetween(keys[i - 1], keys[i]) === 1) run += 1;
      else run = 1;
      if (run > best) best = run;
    }
    return best;
  }

  function currentStreak() {
    var key = dayKey();
    var rec = historyEntry(key);
    if (!rec || !rec.complete) key = addDays(key, -1);
    var run = 0;
    for (var i = 0; i < 3660; i += 1) {
      var r = historyEntry(key);
      if (!r || !r.complete) break;
      run += 1;
      key = addDays(key, -1);
    }
    return run;
  }

  function totalStats() {
    var keys = Object.keys(state.history);
    var days = 0;
    var tasks = 0;
    var stamps = 0;
    keys.forEach(function (k) {
      var r = historyEntry(k);
      if (!r) return;
      if (r.complete) days += 1;
      tasks += r.tasks || 0;
      stamps += r.stamps || 0;
    });
    return { days: days, tasks: tasks, stamps: stamps };
  }

  function renderStats() {
    var ts = totalStats();
    var streak = currentStreak();
    if ($('#statDays')) $('#statDays').textContent = ts.days;
    if ($('#statStreak')) $('#statStreak').textContent = streak;
    if ($('#statTasks')) $('#statTasks').textContent = formatInt(ts.tasks);
    if ($('#statStamps')) $('#statStamps').textContent = formatInt(ts.stamps);
    if ($('#streakNow')) $('#streakNow').textContent = streak;
    if ($('#totalDays')) $('#totalDays').textContent = ts.days;
    if ($('#totalTasks')) $('#totalTasks').textContent = formatInt(ts.tasks);
    if ($('#totalStamps')) $('#totalStamps').textContent = formatInt(ts.stamps);
    if ($('#statDaysBar')) $('#statDaysBar').style.width = clamp(ts.days / 30 * 100, 0, 100) + '%';
    if ($('#statStreakBar')) $('#statStreakBar').style.width = clamp(streak / 14 * 100, 0, 100) + '%';
    if ($('#statTasksBar')) $('#statTasksBar').style.width = clamp(ts.tasks / 300 * 100, 0, 100) + '%';
    if ($('#statStampsBar')) $('#statStampsBar').style.width = clamp(ts.stamps / 450 * 100, 0, 100) + '%';

    renderActivityChart();
    renderCategoryChart();
  }

  function renderActivityChart() {
    var host = $('#activityChart');
    if (!host) return;
    var today = dayKey();
    var html = '';
    for (var i = 29; i >= 0; i -= 1) {
      var key = addDays(today, -i);
      var rec = historyEntry(key);
      var stamps = rec ? rec.stamps : 0;
      var pct = clamp(stamps / MAX_DAILY * 100, 0, 100);
      var cls = 'act-col' + (rec && rec.complete ? ' is-complete' : '') + (i === 0 ? ' is-today' : '');
      html += '<div class="' + cls + '" title="' + key + ' · ' + stamps + '/22"><i style="height:' + Math.max(3, pct) + '%"></i>' +
        (i === 0 || i === 29 || i === 14 ? '<span>' + (i === 0 ? 'TODAY' : key.slice(5)) + '</span>' : '') + '</div>';
    }
    host.innerHTML = html;
    if ($('#activityAxis')) {
      $('#activityAxis').innerHTML = '<span>' + addDays(today, -29).slice(5) + '</span><span>' + addDays(today, -15).slice(5) + '</span><span>TODAY</span>';
    }
  }

  function renderCategoryChart() {
    var host = $('#categoryChart');
    if (!host) return;
    var cats = {};
    tasksFor('daily').forEach(function (t) {
      if (!cats[t.cat]) cats[t.cat] = { done: 0, total: 0 };
      cats[t.cat].total += 1;
      if (state.daily.done[t.id]) cats[t.cat].done += 1;
    });
    var html = '';
    Object.keys(cats).forEach(function (cat) {
      var c = cats[cat];
      var pct = c.total ? (c.done / c.total * 100) : 0;
      html += '<div class="cat-row"><span>' + esc(cat) + '</span><div class="track"><i style="width:' + pct + '%"></i></div><b>' + c.done + ' / ' + c.total + '</b></div>';
    });
    host.innerHTML = html;
  }

  function renderSource() {
    var p = state.prts || {};
    var status = $('#sourceStatus');
    var text = $('#prtsSyncText');
    if (status) {
      status.className = 'source-status' + (p.ok ? ' is-online' : (p.error ? ' is-error' : ''));
      status.innerHTML = '<i></i>' + (p.ok ? 'PRTS ONLINE' : 'LOCAL SNAPSHOT');
    }
    if (text) {
      text.textContent = p.ok
        ? '已同步 · ' + formatTime(p.lastSync) + (p.revid ? ' · rev.' + p.revid : '')
        : (p.error ? '连接失败 · 使用快照' : '未同步 · 使用快照');
    }
    if ($('#prtsSnapshot')) $('#prtsSnapshot').textContent = p.ok && p.revid ? 'rev. ' + p.revid : DATA.meta.snapshotLabel;
    if ($('#prtsCounts')) {
      $('#prtsCounts').textContent = '日常 ' + (p.dailyCount || DATA.meta.officialDaily) + ' / 周常 ' + (p.weeklyCount || DATA.meta.officialWeekly);
    }
  }

  // ----- Mastery planner ---------------------------------------------------
  function sectionBetween(text, start, end) {
    var i = text.indexOf(start);
    if (i < 0) return '';
    var rest = text.slice(i + start.length);
    if (!end) return rest;
    var j = rest.indexOf(end);
    return j < 0 ? rest : rest.slice(0, j);
  }

  function prtsField(text, key) {
    var m = text.match(new RegExp('\\|' + key.replace(/[.*+?^${}()|[\]\\]/g, '\\$&') + '=([^\\n}]*)'));
    return m ? m[1].trim() : '';
  }

  function parseQty(str) {
    var s = String(str).trim();
    if (/w$/i.test(s)) return Math.round(parseFloat(s) * 10000);
    if (/万$/.test(s)) return Math.round(parseFloat(s) * 10000);
    return Math.round(parseFloat(s)) || 0;
  }

  function parseOperatorText(wikitext, htmlText, fallbackName, pageName) {
    if (!wikitext || !/\{\{\s*(干员信息|CharinfoV2)/.test(wikitext)) throw new Error('not an operator page');
    var name = prtsField(wikitext, '干员名') || fallbackName;
    var en = prtsField(wikitext, '干员外文名');
    var charId = prtsField(wikitext, '干员id');
    var rarityRaw = parseInt(prtsField(wikitext, '稀有度'), 10);
    var rarity = isNaN(rarityRaw) ? 0 : (rarityRaw <= 5 ? rarityRaw + 1 : rarityRaw);
    var profession = prtsField(wikitext, '职业');
    var branch = prtsField(wikitext, '分支');
    var isAlter = /\{\{\s*异格干员\|/.test(wikitext) && !/\|非异格=1/.test(wikitext);

    var skillSection = sectionBetween(wikitext, '==技能==', '==后勤技能==');
    var skillNames = [];
    var skillRe = /\|技能名=([^\n|]+)/g;
    var sm;
    while ((sm = skillRe.exec(skillSection))) {
      var sn = sm[1].trim();
      if (sn && skillNames.indexOf(sn) < 0) skillNames.push(sn);
    }
    skillNames = skillNames.slice(0, 3);

    var matSection = sectionBetween(wikitext, '==技能升级材料==', '\n==');
    var materials = {};
    for (var i = 0; i < 3; i += 1) materials[String(i)] = { '1': [], '2': [], '3': [] };
    var re = /^\|\s*([一二三])?(\d+)\s*=\s*([^\n]+)$/gm;
    var line;
    while ((line = re.exec(matSection))) {
      var idx = line[1] ? '一二三'.indexOf(line[1]) : 0;
      var lv = parseInt(line[2], 10);
      if (idx < 0 || lv < 8 || lv > 10) continue;
      var items = [];
      var itemRe = /\{\{材料消耗\|([^|}]+)\|([^|}]+)\}\}/g;
      var im;
      while ((im = itemRe.exec(line[3]))) {
        items.push({ name: im[1].trim(), qty: parseQty(im[2]) });
      }
      materials[String(idx)][String(lv - 7)] = items;
    }
    if (!skillNames.length) {
      Object.keys(materials).forEach(function (k) {
        if (materials[k]['1'].length && skillNames.length <= Number(k)) skillNames.push('技能 ' + (Number(k) + 1));
      });
    }
    if (!skillNames.length) throw new Error('no skills found');

    var avatar = '';
    try {
      var doc = new DOMParser().parseFromString(htmlText || '', 'text/html');
      var img = doc.querySelector('#charicon') || doc.querySelector('.charinfo img') || doc.querySelector('.operator-avatar img');
      if (img) avatar = img.getAttribute('src') || '';
    } catch (e) { /* ignore */ }
    if (avatar.indexOf('//') === 0) avatar = 'https:' + avatar;
    if (avatar && avatar.indexOf('http') !== 0) avatar = 'https://prts.wiki' + avatar;

    return {
      name: name,
      pageName: pageName || fallbackName || name,
      charId: charId,
      isAlter: isAlter,
      formLabel: isAlter ? '异格' : '本体',
      en: en,
      rarity: rarity,
      profession: profession,
      branch: branch,
      avatar: avatar,
      skills: skillNames,
      materials: materials,
      fetchedAt: Date.now()
    };
  }

  async function fetchOperatorAvatar(pageName) {
    if (!pageName) return '';
    var fileTitle = 'File:头像 ' + pageName + '.png';
    var url = 'https://prts.wiki/api.php?action=query&titles=' + encodeURIComponent(fileTitle) +
      '&prop=imageinfo&iiprop=url&format=json&formatversion=2&origin=*';
    try {
      var res = await fetch(url);
      if (!res.ok) return '';
      var json = await res.json();
      var pages = (json.query && json.query.pages) || [];
      for (var i = 0; i < pages.length; i += 1) {
        var info = pages[i].imageinfo && pages[i].imageinfo[0];
        if (info && info.url) return info.url;
      }
      // Try the underscore form; some file titles use it instead of a space.
      var alt = 'File:头像_' + pageName + '.png';
      var url2 = 'https://prts.wiki/api.php?action=query&titles=' + encodeURIComponent(alt) +
        '&prop=imageinfo&iiprop=url&format=json&formatversion=2&origin=*';
      var res2 = await fetch(url2);
      var json2 = await res2.json();
      var pages2 = (json2.query && json2.query.pages) || [];
      for (var j = 0; j < pages2.length; j += 1) {
        var info2 = pages2[j].imageinfo && pages2[j].imageinfo[0];
        if (info2 && info2.url) return info2.url;
      }
    } catch (e) { /* fall back to the page's charicon */ }
    return '';
  }

  function localOperators() {
    return Array.isArray(window.OPERATORS) ? window.OPERATORS : [];
  }

  function ensureLocalOperators() {
    if (window.OPERATORS) return Promise.resolve();
    var script = document.getElementById('operatorsDataScript');
    if (!script) return Promise.resolve();
    return new Promise(function (resolve) {
      var done = false;
      function finish() {
        if (done) return;
        done = true;
        resolve();
      }
      script.addEventListener('load', finish);
      script.addEventListener('error', finish);
      setTimeout(finish, 8000);
    });
  }

  function localOperatorByName(name) {
    name = String(name || '').trim();
    if (!name) return null;
    var q = name.toLowerCase();
    return localOperators().filter(function (op) {
      return op.name === name || op.pageName === name || op.charId === name || String(op.en || '').toLowerCase() === q;
    })[0] || null;
  }

  function searchLocalOperators(name) {
    name = String(name || '').trim();
    if (!name) return [];
    var q = name.toLowerCase();
    var list = localOperators().filter(function (op) {
      return op.name.indexOf(name) >= 0 || (op.en && op.en.toLowerCase().indexOf(q) >= 0) || op.charId === name;
    });
    list.sort(function (a, b) {
      if (a.name === name && b.name !== name) return -1;
      if (b.name === name && a.name !== name) return 1;
      if (a.isAlter !== b.isAlter) return a.isAlter ? 1 : -1;
      return a.name.localeCompare(b.name, 'zh-CN');
    });
    return list.slice(0, 8);
  }

  async function searchOperatorPages(name) {
    var local = searchLocalOperators(name);
    if (local.length) return local;
    var searchUrl = 'https://prts.wiki/api.php?action=query&list=search&srsearch=' + encodeURIComponent(name) +
      '&srnamespace=0&srlimit=16&format=json&formatversion=2&origin=*';
    var searchJson;
    try {
      var sr = await fetch(searchUrl);
      searchJson = await sr.json();
    } catch (e) {
      searchJson = null;
    }
    var titles = ((searchJson && searchJson.query && searchJson.query.search) || [])
      .map(function (x) { return x.title; })
      .filter(function (t) {
        if (t.indexOf('/') >= 0) return false;
        return !/(信物|中坚|敌人|变格|寻访|语音|密录|模组|时装|皮肤|头像|道具|分类|模板|活动|关卡|剧情)/.test(t);
      });
    if (titles.indexOf(name) < 0) titles.unshift(name);
    titles = titles.slice(0, 6);

    var results = await Promise.all(titles.map(async function (title) {
      try {
        var u = 'https://prts.wiki/api.php?action=parse&page=' + encodeURIComponent(title) +
          '&prop=wikitext&format=json&formatversion=2&origin=*';
        var r = await fetch(u);
        if (!r.ok) return null;
        var j = await r.json();
        if (!j || !j.parse || !j.parse.wikitext) return null;
        var p = parseOperatorText(j.parse.wikitext, '', title, j.parse.title || title);
        if (!p.charId) return null;
        return p;
      } catch (e) { return null; }
    }));
    var seen = {};
    return results.filter(function (p) {
      if (!p || seen[p.pageName]) return false;
      seen[p.pageName] = true;
      return true;
    }).sort(function (a, b) {
      if (a.name === name && b.name !== name) return -1;
      if (b.name === name && a.name !== name) return 1;
      if (a.isAlter !== b.isAlter) return a.isAlter ? 1 : -1;
      return a.name.localeCompare(b.name, 'zh-CN');
    });
  }

  async function fetchOperator(name) {
    var url = 'https://prts.wiki/api.php?action=parse&page=' + encodeURIComponent(name) +
      '&prop=revid%7Cwikitext%7Ctext&format=json&formatversion=2&origin=*';
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (ctrl) ctrl.abort(); }, 18000);
    try {
      var res = await fetch(url, ctrl ? { signal: ctrl.signal } : {});
      if (!res.ok) throw new Error('HTTP ' + res.status);
      var json = await res.json();
      if (!json || !json.parse || !json.parse.wikitext) throw new Error('没有找到这个干员');
      var pageName = json.parse.title || name;
      var op = parseOperatorText(json.parse.wikitext, json.parse.text, name, pageName);
      // The first #charicon on some pages is the alter form. Resolve the
      // exact 头像_<pageName>.png file so 斯卡蒂 / 浊心斯卡蒂 stay distinct.
      var exactAvatar = await fetchOperatorAvatar(pageName);
      if (exactAvatar) op.avatar = exactAvatar;
      op.avatarResolved = true;
      return op;
    } finally {
      window.clearTimeout(timer);
    }
  }

  function avatarMarkup(op, extraClass) {
    var ch = (op.name || '?').slice(0, 1);
    if (op.avatar) {
      return '<img src="' + esc(op.avatar) + '" alt="" loading="lazy" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'">' +
        '<span class="avatar-fallback" style="display:none">' + esc(ch) + '</span>';
    }
    return '<span class="avatar-fallback">' + esc(ch) + '</span>';
  }

  function selectedOperator() {
    if (!state.mastery.selected) return null;
    return state.mastery.operators.filter(function (o) { return o.name === state.mastery.selected; })[0] || null;
  }

  function addSampleOperator(silent) {
    var sample = JSON.parse(JSON.stringify(window.MASTERY_DATA.sample));
    var existing = state.mastery.operators.filter(function (o) { return o.name === sample.name; })[0];
    if (!existing) {
      state.mastery.operators.push(sample);
      existing = sample;
    }
    state.mastery.selected = existing.name;
    saveState();
    ui.mastery.skill = 0;
    ui.mastery.level = 3;
    renderMastery();
    if (!silent) toast('已载入示例干员：银灰。', DATA.icons.stamp, 'MASTERY / SAMPLE');
  }

  function hideOperatorResults() {
    var host = $('#operatorResults');
    if (host) { host.hidden = true; host.innerHTML = ''; }
  }

  function renderOperatorResults(list) {
    var host = $('#operatorResults');
    if (!host) return;
    host.innerHTML = list.map(function (op) {
      var owned = state.mastery.operators.some(function (o) { return o.name === op.name; });
      return '<button class="operator-result' + (owned ? ' is-owned' : '') + '" type="button" data-page="' + esc(op.pageName) + '">' +
        '<span><b>' + esc(op.name) + '</b><small>' + op.rarity + '★ · ' + esc(op.profession || '未知') + (op.branch ? ' / ' + esc(op.branch) : '') + ' · ' + (op.isAlter ? '异格' : '本体') + '</small></span>' +
        '<em>' + (owned ? '已在名册' : '选择') + '</em>' +
        '</button>';
    }).join('');
    host.hidden = false;
  }

  async function searchAndSelectOperator(name) {
    name = String(name || '').trim();
    if (!name || ui.mastery.loading) return;
    var hint = $('#operatorHint');
    var btn = $('#operatorAddBtn');
    ui.mastery.loading = true;
    if (btn) btn.disabled = true;
    hideOperatorResults();
    if (hint) { hint.textContent = '正在搜索「' + name + '」……'; hint.classList.remove('is-error'); }
    try {
      await ensureLocalOperators();
      var list = await searchOperatorPages(name);
      if (!list.length) {
        ui.mastery.loading = false;
        await addOperatorByName(name);
        return;
      }
      if (list.length === 1) {
        ui.mastery.loading = false;
        await addOperatorByName(list[0].pageName);
        return;
      }
      renderOperatorResults(list);
      if (hint) {
        hint.textContent = '找到 ' + list.length + ' 位相关干员，请选择本体或异格。';
        hint.classList.remove('is-error');
      }
    } catch (err) {
      if (hint) { hint.textContent = '搜索失败，请稍后重试或直接输入完整干员名。'; hint.classList.add('is-error'); }
    } finally {
      ui.mastery.loading = false;
      if (btn) btn.disabled = false;
    }
  }

  async function migrateStoredOperators() {
    if (ui.mastery.migrating) return;
    var stale = state.mastery.operators.filter(function (o) { return !o.avatarResolved; });
    if (!stale.length) return;
    ui.mastery.migrating = true;
    for (var i = 0; i < stale.length; i += 1) {
      var local = localOperatorByName(stale[i].pageName || stale[i].name);
      if (local) {
        Object.assign(stale[i], JSON.parse(JSON.stringify(local)), { mastery: stale[i].mastery || {} });
        continue;
      }
      try {
        var fresh = await fetchOperator(stale[i].pageName || stale[i].name);
        Object.assign(stale[i], fresh);
        stale[i].avatarResolved = true;
      } catch (e) { /* keep old data and retry next launch */ }
    }
    saveState();
    if (ui.view === 'mastery') renderMastery();
    ui.mastery.migrating = false;
  }

  async function addOperatorByName(name) {
    name = String(name || '').trim();
    var hint = $('#operatorHint');
    if (!name) {
      if (hint) { hint.textContent = '请输入干员中文名。'; hint.classList.add('is-error'); }
      return;
    }
    if (ui.mastery.loading) return;
    await ensureLocalOperators();
    var existing = state.mastery.operators.filter(function (o) { return o.name === name; })[0];
    if (existing) {
      state.mastery.selected = existing.name;
      ui.mastery.skill = 0;
      ui.mastery.level = 3;
      renderMastery();
      if (hint) { hint.textContent = '名册中已有这位干员。'; hint.classList.remove('is-error'); }
      return;
    }
    var local = localOperatorByName(name);
    if (local) {
      var localOp = JSON.parse(JSON.stringify(local));
      state.mastery.operators.push(localOp);
      state.mastery.selected = localOp.name;
      ui.mastery.skill = 0;
      ui.mastery.level = 3;
      saveState();
      var localInput = $('#operatorInput');
      if (localInput) localInput.value = '';
      if (hint) { hint.textContent = '已添加 ' + localOp.name + '。技能与专精材料来自本地干员库。'; hint.classList.remove('is-error'); }
      renderMastery();
      assistantLog('已添加干员 ' + localOp.name + '，专精材料已整理。');
      playCheck();
      toast('已添加干员：' + localOp.name, DATA.icons.stamp, 'MASTERY / LOCAL');
      return;
    }
    var input = $('#operatorInput');
    var btn = $('#operatorAddBtn');
    ui.mastery.loading = true;
    if (btn) btn.disabled = true;
    if (hint) { hint.textContent = '正在从 PRTS 读取「' + name + '」……'; hint.classList.remove('is-error'); }
    try {
      var op = await fetchOperator(name);
      state.mastery.operators.push(op);
      state.mastery.selected = op.name;
      ui.mastery.skill = 0;
      ui.mastery.level = 3;
      saveState();
      if (input) input.value = '';
      if (hint) { hint.textContent = '已添加 ' + op.name + '。技能与专精材料来自 PRTS。'; hint.classList.remove('is-error'); }
      renderMastery();
      assistantLog('已添加干员 ' + op.name + '，专精材料已整理。');
      playCheck();
      toast('已添加干员：' + op.name, DATA.icons.stamp, 'MASTERY / PRTS');
    } catch (err) {
      if (name === '银灰' || name === 'SilverAsh') {
        addSampleOperator(true);
        if (hint) { hint.textContent = 'PRTS 暂时不可达，已载入内置示例「银灰」。'; hint.classList.add('is-error'); }
      } else if (hint) {
        hint.textContent = '没有找到「' + name + '」或网络不可用。请检查干员中文名。';
        hint.classList.add('is-error');
      }
    } finally {
      ui.mastery.loading = false;
      if (btn) btn.disabled = false;
    }
  }

  function renderMastery() {
    var ops = state.mastery.operators;
    if (!state.mastery.selected && ops.length) state.mastery.selected = ops[0].name;
    if (state.mastery.selected && !ops.some(function (o) { return o.name === state.mastery.selected; })) {
      state.mastery.selected = ops.length ? ops[0].name : null;
    }
    var count = $('#rosterCount');
    if (count) count.textContent = ops.length;
    var list = $('#rosterList');
    if (list) {
      if (!ops.length) {
        list.innerHTML = '<div class="roster-empty"><b>EMPTY</b>还没有干员。<br>输入中文名，或先载入下方示例。</div>';
      } else {
        list.innerHTML = ops.map(function (op) {
          return '<div class="roster-item' + (op.name === state.mastery.selected ? ' is-active' : '') + '" data-name="' + esc(op.name) + '" role="button" tabindex="0">' +
            '<span class="roster-avatar">' + avatarMarkup(op) + '</span>' +
            '<span class="roster-copy"><b>' + esc(op.name) + '</b><small>' + op.rarity + '★ / ' + esc(op.profession || '未知') + ' · ' + (op.isAlter ? '异格' : '本体') + '</small></span>' +
            '<button class="roster-remove" type="button" data-remove="' + esc(op.name) + '" title="移除">×</button>' +
            '</div>';
        }).join('');
      }
    }
    renderMasteryDetail();
  }

  function renderMasteryDetail() {
    var op = selectedOperator();
    var empty = $('#masteryEmpty');
    var content = $('#masteryContent');
    if (!op) {
      if (empty) empty.hidden = false;
      if (content) content.hidden = true;
      setArtSlot(null);
      return;
    }
    if (empty) empty.hidden = true;
    if (content) content.hidden = false;
    if ($('#masteryName')) $('#masteryName').textContent = op.name;
    if ($('#masteryMeta')) {
      $('#masteryMeta').textContent = (op.en || '—').toUpperCase() + ' / ' + (op.branch || op.profession || '') + (op.charId ? ' · ' + op.charId : '');
    }
    if ($('#masteryRarity')) $('#masteryRarity').textContent = op.rarity + '★ · ' + (op.profession || '未知') + (op.branch ? ' / ' + op.branch : '');
    var form = $('#masteryForm');
    if (form) {
      form.textContent = op.isAlter ? '异格' : '本体';
      form.classList.toggle('is-alter', !!op.isAlter);
    }
    setArtSlot(op);
    if ($('#masteryApiState')) $('#masteryApiState').textContent = op.fetchedAt ? 'PRTS 已读取' : '内置快照';
    var img = $('#masteryAvatar');
    var fallback = $('#masteryFallback');
    if (fallback) { fallback.textContent = (op.name || '?').slice(0, 1); fallback.style.display = op.avatar ? 'none' : 'grid'; }
    if (img) {
      if (op.avatar) {
        img.style.display = '';
        img.src = op.avatar;
        img.onerror = function () { img.style.display = 'none'; if (fallback) fallback.style.display = 'grid'; };
      } else {
        img.style.display = 'none';
      }
    }

    if (ui.mastery.skill >= op.skills.length) ui.mastery.skill = 0;
    var skillTabs = $('#skillTabs');
    if (skillTabs) {
      skillTabs.innerHTML = op.skills.map(function (s, i) {
        return '<button class="skill-tab' + (i === ui.mastery.skill ? ' is-active' : '') + '" type="button" data-skill="' + i + '" role="tab" aria-selected="' + (i === ui.mastery.skill) + '">' + esc(s) + '</button>';
      }).join('');
    }
    var current = Number((op.mastery && op.mastery[String(ui.mastery.skill)]) || 0);
    if (current < 0 || current > 3) current = 0;
    $$('.target-row[data-level]').forEach(function (b) {
      var on = Number(b.getAttribute('data-level')) === ui.mastery.level;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-selected', on ? 'true' : 'false');
    });
    $$('.check-row input[data-current]').forEach(function (b) {
      b.checked = Number(b.getAttribute('data-current')) <= current;
    });

    var skillName = op.skills[ui.mastery.skill] || '技能 ' + (ui.mastery.skill + 1);
    if ($('#summarySkill')) $('#summarySkill').textContent = skillName;
    if ($('#summaryCurrent')) $('#summaryCurrent').textContent = current ? '专' + ['一', '二', '三'][current - 1] : '未专精';
    if ($('#summaryLevel')) $('#summaryLevel').textContent = '专' + ['一', '二', '三'][ui.mastery.level - 1];

    var mats = combineMaterials(op, ui.mastery.skill, current, ui.mastery.level);
    var host = $('#materialList');
    var total = 0;
    var hasCraft = false;
    var unpriced = false;
    if (host) {
      if (current >= ui.mastery.level) {
        host.innerHTML = '<div class="banner-empty">当前已专精至「专' + ['一', '二', '三'][current - 1] + '」，已达到目标，不需要继续刷材料。</div>';
      } else if (!mats.length) {
        host.innerHTML = '<div class="banner-empty">这个技能区间没有可用材料数据。</div>';
      } else {
        host.innerHTML = mats.map(function (mat) {
          var f = window.FARMING_DATA && window.FARMING_DATA.materials ? window.FARMING_DATA.materials[mat.name] : null;
          var best = f && f.best;
          var recipe = window.RECIPES && window.RECIPES.recipes ? window.RECIPES.recipes[mat.name] : null;
          var tier = materialTier(mat.name);
          var stageText = '暂无';
          var stageName = '';
          var subText = '暂无稳定掉落';
          var stageClass = ' is-craft';
          var totalText = '—';
          var recipeHtml = '';
          var craftToggle = '';
          if (best) {
            stageText = best.code;
            stageName = best.name || '';
            subText = best.zone + ' · ≈' + best.sanity + '/个';
            stageClass = '';
            var cost = Math.ceil(best.sanity * mat.qty);
            total += cost;
            totalText = '≈ ' + formatInt(cost);
            if (!best.name) {
              ensureStageName(best.code).then(function (resolved) {
                if (resolved && ui.view === 'mastery') renderMasteryDetail();
              });
            }
          } else if (recipe) {
            hasCraft = true;
            stageText = '合成';
            var tree = buildRecipeTree(mat.name, mat.qty, 1, {});
            var open = ui.crafts[mat.name] !== false;
            subText = '加工站 · ' + tree.leafCount + ' 种下级材料';
            craftToggle = '<button class="craft-toggle" type="button" data-craft-toggle="' + esc(mat.name) + '" aria-expanded="' + open + '">' + (open ? '收起' : '展开') + ' ' + tree.rows.length + ' 行 <span>⌄</span></button>';
            var craftTotal = tree.total;
            recipeHtml = '<div class="recipe-block"' + (open ? '' : ' hidden') + '>' +
              '<div class="recipe-head cat-title"><span>合成需要 / RECIPE</span><small>' + tree.leafCount + ' 种下级材料 · ' + tree.rows.length + ' 行</small></div>' +
              tree.rows.map(function (row) {
                var lb = row.best;
                var lqty = Math.max(1, Math.ceil(row.qty));
                var ltier = materialTier(row.name);
                if (!lb && !row.intermediate) unpriced = true;
                var stage = row.intermediate
                  ? '<b>合成</b><span>' + row.childCount + ' 项下级</span>'
                  : (lb ? '<b>' + esc(lb.code) + '</b><span>' + esc(lb.name || lb.zone) + ' · ≈' + lb.sanity + '/个</span>' : '<b>活动 / 暂无</b><span>无稳定常驻图</span>');
                if (lb && !lb.name) ensureStageName(lb.code);
                return '<div class="recipe-row" style="padding-left:' + ((row.depth - 1) * 16) + 'px">' +
                  '<span class="recipe-branch">' + (row.intermediate ? '├─' : '└─') + '</span>' +
                  materialIconMarkup(row.name, ltier, 40) +
                  '<span class="recipe-name"><b>' + esc(row.name) + '</b><span class="qty-tag">×' + formatQty(lqty) + '</span></span>' +
                  '<span class="recipe-stage' + (row.intermediate ? ' is-craft' : '') + '">' + stage + '</span>' +
                  '<span class="recipe-total"><b>' + (row.total ? '≈ ' + formatInt(row.total) : '—') + '</b>' + (row.total ? SANITY_ICON_SM : '') + '</span>' +
                  '</div>';
              }).join('') + '</div>';
            if (craftTotal) {
              total += craftTotal;
              totalText = '≈ ' + formatInt(craftTotal);
            }
          } else if (f) {
            stageText = '活动';
            subText = '无稳定常驻掉落';
            hasCraft = true;
            unpriced = true;
          } else {
            hasCraft = true;
            unpriced = true;
          }
          return '<div class="material-row">' +
            materialIconMarkup(mat.name, tier) +
            '<span class="mat-name"><b>' + esc(mat.name) + '</b><span class="mat-meta"><span class="qty-tag">×' + formatInt(mat.qty) + '</span><small>剩余需求</small></span></span>' +
            '<span class="mat-stage' + stageClass + '" title="' + esc(best ? (best.name + ' / ' + best.zone + ' / 掉率 ' + (best.rate * 100).toFixed(1) + '% / 样本 ' + formatInt(best.times)) : '') + '">' +
            '<b>' + esc(stageText) + '</b>' +
            (stageName ? '<span class="stage-name">' + esc(stageName) + '</span>' : '') +
            '<span class="stage-meta">' + esc(subText) + '</span>' + craftToggle + '</span>' +
            '<span class="mat-total"><b>' + totalText + '</b>' + (best || craftTotal ? SANITY_ICON : '<span>—</span>') + '</span>' +
            '</div>' + recipeHtml;
        }).join('');
      }
    }
    if ($('#summarySanity')) {
      $('#summarySanity').textContent = total ? '≈ ' + formatInt(total) + (unpriced ? '+' : '') : (unpriced ? '—' : '0');
      $('#summarySanity').title = unpriced ? '部分材料没有常驻直刷数据，仅统计可展开的直刷材料。' : '合成链已展开到可直刷的下级材料，按企鹅物流常驻关卡掉率估算。';
    }
    if ($('#masterySource')) {
      $('#masterySource').textContent = 'PRTS · ' + op.name + (op.revid ? ' · rev.' + op.revid : '');
    }
  }

  var SANITY_ICON = '<img class="sanity-ico" src="assets/icons/sanity.webp" alt="理智">';
  var SANITY_ICON_SM = '<img class="sanity-ico sm" src="assets/icons/sanity.webp" alt="理智">';

  var CRAFT_ONLY_TIERS = {
    'D32钢': 5, '双极纳米片': 5, '聚合剂': 5, '晶体电子单元': 5, '烧结核凝晶': 5,
    '转质盐聚块': 4, '固化纤维板': 4, '环烃预制体': 4, '手性屈光体': 4, '聚能动力单元': 4
  };

  function materialIconMarkup(name, tier, size) {
    var m = window.MATERIAL_ICONS;
    var meta = m && m.map ? m.map[name] : null;
    var d = size || 46;
    if (!meta) return '<span class="mat-icon is-empty" style="width:' + d + 'px;height:' + d + 'px"><b>◆</b><em>T' + (tier || '?') + '</em></span>';
    var style = 'width:' + d + 'px;height:' + d + 'px;background-image:url(\'' + m.sprite + '\');background-size:' + (m.cols * d) + 'px ' + (m.rows * d) + 'px;background-position:-' + (meta.x * d) + 'px -' + (meta.y * d) + 'px';
    return '<span class="mat-icon" style="' + style + '"><em>T' + (tier || '?') + '</em></span>';
  }

  var stageNameCache = {};
  var stageNamePending = {};

  function applyStageName(code, name) {
    if (!name || !window.FARMING_DATA) return;
    Object.keys(window.FARMING_DATA.materials).forEach(function (key) {
      var rec = window.FARMING_DATA.materials[key];
      ['best', 'second'].forEach(function (slot) {
        if (rec[slot] && rec[slot].code === code) rec[slot].name = name;
      });
    });
  }

  function ensureStageName(code) {
    if (!code) return Promise.resolve('');
    if (stageNameCache[code]) return Promise.resolve(stageNameCache[code]);
    if (stageNamePending[code]) return stageNamePending[code];
    var u = 'https://prts.wiki/api.php?action=parse&page=' + encodeURIComponent(code) +
      '&prop=wikitext&format=json&formatversion=2&origin=*';
    stageNamePending[code] = fetch(u).then(function (r) { return r.json(); }).then(function (j) {
      var text = (j && j.parse && j.parse.wikitext) || '';
      var name = '';
      var redirect = text.match(/#redirect\s*\[\[([^\]]+)\]\]/i);
      if (redirect) {
        name = redirect[1].trim();
        if (name.indexOf(code) === 0) name = name.slice(code.length).trim();
      }
      if (!name) {
        var f = text.match(/\|关卡名=([^\n|}]+)/);
        if (f) name = f[1].trim();
      }
      stageNameCache[code] = name;
      applyStageName(code, name);
      return name;
    }).catch(function () {
      stageNameCache[code] = '';
      return '';
    }).then(function (name) {
      delete stageNamePending[code];
      return name;
    });
    return stageNamePending[code];
  }

  function hydrateStageNames(op) {
    if (!op || !op.materials || !window.FARMING_DATA) return;
    var codes = {};
    Object.keys(op.materials).forEach(function (skill) {
      ['1', '2', '3'].forEach(function (lv) {
        (op.materials[skill][lv] || []).forEach(function (mat) {
          var rec = window.FARMING_DATA.materials[mat.name];
          if (rec && rec.best && !rec.best.name) codes[rec.best.code] = true;
        });
      });
    });
    Object.keys(codes).forEach(function (code) {
      ensureStageName(code).then(function (name) {
        if (name && ui.view === 'mastery') renderMasteryDetail();
      });
    });
  }

  function combineMaterials(op, skill, current, target) {
    var map = {};
    for (var lv = current + 1; lv <= target; lv += 1) {
      ((op.materials[String(skill)] || {})[String(lv)] || []).forEach(function (mat) {
        map[mat.name] = (map[mat.name] || 0) + mat.qty;
      });
    }
    return Object.keys(map).map(function (name) { return { name: name, qty: map[name] }; });
  }

  function materialTier(name) {
    var f = window.FARMING_DATA && window.FARMING_DATA.materials ? window.FARMING_DATA.materials[name] : null;
    if (f) return name.indexOf('技巧概要') === 0 ? 3 : Math.min(6, (f.rarity || 0) + 1);
    return CRAFT_ONLY_TIERS[name] || 0;
  }

  function recipeLeaves(name, qty, visited) {
    visited = visited || {};
    var f = window.FARMING_DATA && window.FARMING_DATA.materials ? window.FARMING_DATA.materials[name] : null;
    if (f && f.best) return [{ name: name, qty: qty, best: f.best }];
    var recipe = window.RECIPES && window.RECIPES.recipes ? window.RECIPES.recipes[name] : null;
    if (recipe && !visited[name]) {
      var nextVisited = Object.assign({}, visited);
      nextVisited[name] = true;
      var leaves = [];
      recipe.costs.forEach(function (c) {
        leaves = leaves.concat(recipeLeaves(c.name, qty * c.count / recipe.out, nextVisited));
      });
      return leaves;
    }
    return [{ name: name, qty: qty, best: null }];
  }

  function mergeLeaves(leaves) {
    var map = {};
    leaves.forEach(function (leaf) {
      var key = leaf.name + '|' + (leaf.best ? leaf.best.stageId : 'none');
      if (!map[key]) map[key] = { name: leaf.name, qty: 0, best: leaf.best };
      map[key].qty += leaf.qty;
    });
    return Object.keys(map).map(function (k) { return map[k]; });
  }

  function buildRecipeTree(name, qty, depth, visited) {
    var recipe = window.RECIPES && window.RECIPES.recipes ? window.RECIPES.recipes[name] : null;
    if (!recipe || visited[name]) return { rows: [], total: 0, leafCount: 0 };
    var next = Object.assign({}, visited);
    next[name] = true;
    var rows = [];
    var total = 0;
    var leafCount = 0;
    recipe.costs.forEach(function (c) {
      var cq = qty * c.count / recipe.out;
      var cf = window.FARMING_DATA.materials[c.name];
      var childRecipe = window.RECIPES.recipes[c.name];
      if (!(cf && cf.best) && childRecipe && !next[c.name]) {
        var sub = buildRecipeTree(c.name, cq, depth + 1, next);
        rows.push({ name: c.name, qty: cq, depth: depth, intermediate: true, total: sub.total, childCount: sub.rows.length });
        rows = rows.concat(sub.rows);
        total += sub.total;
        leafCount += sub.leafCount;
      } else {
        var lb = cf && cf.best;
        var cost = lb ? Math.ceil(lb.sanity * cq) : 0;
        rows.push({ name: c.name, qty: cq, depth: depth, best: lb, total: cost, leaf: true });
        total += cost;
        leafCount += 1;
      }
    });
    return { rows: rows, total: total, leafCount: leafCount };
  }

  function setArtSlot(op) {
    var img = $('#artSlotImg');
    var fallback = $('#artSlotFallback');
    var label = $('#artSlotName');
    if (!op) {
      if (img) { img.removeAttribute('src'); img.style.display = 'none'; }
      if (fallback) { fallback.textContent = '—'; fallback.style.display = 'grid'; }
      if (label) label.textContent = '立绘预留区';
      return;
    }
    if (label) label.textContent = op.name + ' · 仅头像';
    if (fallback) { fallback.textContent = (op.name || '?').slice(0, 1); fallback.style.display = op.avatar ? 'none' : 'grid'; }
    if (img) {
      if (op.avatar) {
        img.style.display = '';
        img.src = op.avatar;
        img.onerror = function () { img.style.display = 'none'; if (fallback) fallback.style.display = 'grid'; };
      } else {
        img.style.display = 'none';
      }
    }
  }

  function removeOperator(name) {
    state.mastery.operators = state.mastery.operators.filter(function (o) { return o.name !== name; });
    if (state.mastery.selected === name) {
      state.mastery.selected = state.mastery.operators.length ? state.mastery.operators[0].name : null;
    }
    saveState();
    renderMastery();
  }

  // ----- View / background / assistant -------------------------------------
  var VIEWS = ['terminal', 'mastery', 'target', 'roster'];
  var BG_MAP = {
    terminal: 'assets/scene-night.webp',
    mastery: 'assets/scene-restart.webp',
    target: 'assets/scene-star.webp',
    roster: 'assets/scene-prologue.webp'
  };

  function setView(view, instant) {
    if (VIEWS.indexOf(view) < 0) view = 'terminal';
    ui.view = view;
    $$('.view').forEach(function (v) { v.classList.toggle('is-active', v.getAttribute('data-view') === view); });
    $$('.rail-item[data-view]').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-view') === view); });
    document.body.setAttribute('data-view', view);
    switchBackground(BG_MAP[view], instant);
    renderAssistant();
    if (view === 'mastery') renderMastery();
    if (view === 'roster') renderRoster();
    try {
      if (window.history && window.history.replaceState) {
        window.history.replaceState(null, '', '#' + view);
      }
    } catch (e) { /* file:// may prevent this in some browsers */ }
    if (window.innerWidth <= 940) window.scrollTo({ top: 0, behavior: instant ? 'auto' : 'smooth' });
  }

  function switchBackground(url, instant) {
    var a = $('#bgA');
    var b = $('#bgB');
    if (!a || !b) return;
    var current = a.classList.contains('is-active') ? a : b;
    var next = current === a ? b : a;
    if (current.style.backgroundImage.indexOf(url) >= 0) return;
    next.style.backgroundImage = 'url("' + url + '")';
    if (instant) {
      current.classList.remove('is-active');
      next.classList.add('is-active');
    } else {
      next.classList.add('is-active');
      current.classList.remove('is-active');
    }
  }

  // ----- Boot sequence ------------------------------------------------------
  function resetBootVisual() {
    var boot = $('#boot');
    if (!boot) return;
    boot.classList.remove('is-done', 'is-leaving');
    boot.style.display = '';
    var log = $('#bootLog');
    if (log) log.innerHTML = '';
    var bar = $('#bootBar');
    if (bar) bar.style.width = '0%';
    var pct = $('#bootPct');
    if (pct) pct.innerHTML = '00<small>%</small>';
    var status = $('#bootStatus');
    if (status) status.textContent = '正在建立神经连接';
    var enter = $('#skipBoot');
    if (enter) enter.classList.remove('is-ready');
    var gate = $('#bootGate');
    if (gate) gate.hidden = true;
    var voiceSub = $('#bootVoiceSub');
    if (voiceSub) voiceSub.hidden = true;
    // Restart CSS entrance animations.
    $$('.boot-logo, .boot-kicker, .boot-cn, .boot-progress').forEach(function (el) {
      el.style.animation = 'none';
      void el.offsetWidth;
      el.style.animation = '';
    });
  }

  function bootStatusFor(pct) {
    if (pct >= 100) return '连接已建立';
    if (pct >= 88) return '正在载入干员信息';
    if (pct >= 60) return '正在同步罗德岛航程';
    if (pct >= 34) return '正在校验任务档案';
    return '正在建立神经连接';
  }

  function addBootLog(index) {
    var log = $('#bootLog');
    if (!log) return;
    var line = DATA.bootLogs[index];
    if (!line) return;
    var el = document.createElement('div');
    el.className = 'boot-log-line' + (line.indexOf('OK') >= 0 || line.indexOf('100%') >= 0 ? ' ok' : '');
    el.textContent = line;
    log.appendChild(el);
    while (log.children.length > 6) log.removeChild(log.firstElementChild);
  }

  function startBoot(mode, force) {
    var boot = $('#boot');
    var app = $('#app');
    if (!boot || !app) return;
    var reduced = window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    var params = new URLSearchParams(window.location.search);
    var skip = params.get('nointro') === '1' || params.get('nointro') === 'true';
    if (reduced) skip = true;
    if (!force && state.settings.intro === 'off') skip = true;
    if (skip) {
      var skippedGate = $('#bootGate');
      if (skippedGate) skippedGate.hidden = true;
      boot.style.display = 'none';
      boot.classList.add('is-done');
      app.classList.add('is-live');
      app.setAttribute('aria-hidden', 'false');
      return;
    }
    if (mode !== 'fast') mode = 'full';
    if (mode === 'full' && (state.settings.voice || state.settings.bgm)) {
      showBootGate();
      return;
    }
    beginBoot(mode);
  }

  // Boot music state. The title track is the single source of truth for the
  // progress bar: 0% at the moment the greeting ends, 100% when the track ends.
  var bootMusic = { el: null, greetingEnd: 0, duration: TITLE_FALLBACK_SECONDS, logged: {}, fading: false };
  var bootTitleBound = false;

  function paintBootProgress(pctRaw) {
    var pct = Math.round(clamp(pctRaw, 0, 100));
    var bar = $('#bootBar');
    var pctEl = $('#bootPct');
    var status = $('#bootStatus');
    if (bar) bar.style.width = pct + '%';
    if (pctEl) pctEl.innerHTML = (pct < 10 ? '0' : '') + pct + '<small>%</small>';
    if (status) status.textContent = bootStatusFor(pct);
    [0, 16, 33, 50, 67, 83].forEach(function (t, i) {
      if (pct >= t && !bootMusic.logged[i]) {
        bootMusic.logged[i] = true;
        window.setTimeout(function () { addBootLog(i); }, i === 0 ? 0 : 120);
      }
    });
  }

  function unbindBootTitle() {
    var el = bootMusic.el;
    if (el && bootTitleBound) {
      el.removeEventListener('timeupdate', bootMusicTick);
      el.removeEventListener('playing', bootMusicTick);
      el.removeEventListener('ended', bootMusicTick);
    }
    bootTitleBound = false;
  }

  function bindBootTitle(el) {
    if (!el || bootTitleBound) return;
    bootTitleBound = true;
    el.addEventListener('timeupdate', bootMusicTick);
    el.addEventListener('playing', bootMusicTick);
    el.addEventListener('ended', bootMusicTick);
  }

  function bootMusicTick() {
    if (!ui.bootActive) return;
    var el = bootMusic.el;
    if (!el) return;
    var total = isFinite(el.duration) && el.duration > 0 ? el.duration : bootMusic.duration;
    var from = bootMusic.greetingEnd;
    var span = Math.min(BOOT_MUSIC_SPAN, Math.max(2.5, total - from - 0.6));
    var elapsed = el.currentTime - from;
    if (elapsed > 0) paintBootProgress((elapsed / span) * 100);
    if (!bootMusic.fading && elapsed >= span - BOOT_FADE_LEAD) {
      bootMusic.fading = true;
      fadeBgm(el, 0, TITLE_FADE, true);
    }
    if (el.ended || elapsed >= span) {
      paintBootProgress(100);
      finishBoot(false);
      return;
    }
    if (ui.bootRaf) cancelAnimationFrame(ui.bootRaf);
    ui.bootRaf = requestAnimationFrame(bootMusicTick);
  }

  // Silent / degraded path: no audio dependency whatsoever, progress is timer based.
  function startTimerBoot(ms) {
    var duration = Math.max(800, ms);
    var start = performance.now();
    var lead = ui.bootMode === 'fast' ? 130 : 320;
    if (ui.bootRaf) cancelAnimationFrame(ui.bootRaf);
    function step(now) {
      if (!ui.bootActive) return;
      var pct = clamp((now - start - lead) / (duration - lead), 0, 1);
      paintBootProgress((1 - Math.pow(1 - pct, 1.18)) * 100);
      if (now - start < duration) ui.bootRaf = requestAnimationFrame(step);
      else finishBoot(false);
    }
    ui.bootRaf = requestAnimationFrame(step);
    if (ui.bootTimer) window.clearTimeout(ui.bootTimer);
    ui.bootTimer = window.setTimeout(function () { finishBoot(false); }, duration + 300);
  }

  function onGreetingEnded() {
    var sub = $('#bootVoiceSub');
    if (sub) window.setTimeout(function () { sub.hidden = true; }, 400);
    var el = bootMusic.el;
    if (!el) { startTimerBoot(TITLE_FALLBACK_SECONDS * 1000); return; }
    bootMusic.greetingEnd = el.currentTime || 0;
    bootMusic.duration = audioDuration('title');
    fadeBgm(el, TITLE_VOLUME, 700, false);
    bindBootTitle(el);
    bootMusicTick();
  }

  function playGreetingThenProgress(greeting, greetLen) {
    ui.voiceAudio = greeting;
    var sub = $('#bootVoiceSub');
    if (sub) sub.hidden = false;
    var done = false;
    var finish = function () {
      if (done) return;
      done = true;
      onGreetingEnded();
    };
    try {
      greeting.currentTime = 0;
      greeting.volume = 0.9;
      greeting.addEventListener('ended', finish, { once: true });
      var playing = greeting.play();
      if (playing && playing.catch) playing.catch(function () { finish(); });
    } catch (e) {
      finish();
      return;
    }
    // If the clip stalls or never fires ended, never hold the boot hostage.
    window.setTimeout(function () { if (!done) finish(); }, Math.max(1500, greetLen * 1000 + 1200));
  }

  function startMusicBoot(title, greeting, greetLen) {
    bootMusic.el = title;
    bootMusic.duration = audioDuration('title');
    if (!greetLen) {
      bootMusic.greetingEnd = 0;
      bindBootTitle(title);
      bootMusicTick();
      return;
    }
    if (greeting && greeting.readyState >= 2) {
      playGreetingThenProgress(greeting, greetLen);
      return;
    }
    // Weak network: wait max 3s for the greeting, then skip straight to music.
    var settled = false;
    var settle = function (ok) {
      if (settled) return;
      settled = true;
      if (ok) playGreetingThenProgress(greeting, greetLen);
      else {
        bootMusic.greetingEnd = 0;
        bindBootTitle(title);
        bootMusicTick();
      }
    };
    if (greeting) greeting.addEventListener('canplay', function () { settle(true); }, { once: true });
    window.setTimeout(function () { settle(false); }, 3000);
  }

  function showBootGate() {
    var boot = $('#boot');
    var app = $('#app');
    var gate = $('#bootGate');
    if (!boot || !app || !gate) {
      beginBoot('full');
      return;
    }
    resetBootVisual();
    boot.style.display = '';
    gate.hidden = false;
    app.classList.remove('is-live');
    app.setAttribute('aria-hidden', 'true');
    ui.bootActive = false;
    var start = $('#gateStart');
    var mute = $('#gateMute');
    if (start) {
      start.onclick = function () {
        var go = function () {
          gate.hidden = true;
          start.textContent = '点击唤醒';
          beginBoot('full');
        };
        var titleAudio = audioEl('title');
        if (state.settings.sound && state.settings.bgm && titleAudio && titleAudio.readyState < 3) {
          start.textContent = '连接音频…';
          var fired = false;
          var once = function () {
            if (fired) return;
            fired = true;
            go();
          };
          titleAudio.addEventListener('canplay', once, { once: true });
          // 2s hard cap so a slow network never traps the user on the gate.
          window.setTimeout(once, 2000);
        } else {
          go();
        }
      };
    }
    if (mute) {
      mute.onclick = function () {
        gate.hidden = true;
        beginBoot('full');
      };
    }
  }

  function beginBoot(mode) {
    var boot = $('#boot');
    var app = $('#app');
    if (!boot || !app) return;
    var gate = $('#bootGate');
    if (gate) gate.hidden = true;
    resetBootVisual();
    app.classList.remove('is-live');
    app.setAttribute('aria-hidden', 'true');
    unbindBootTitle();
    bootMusic = { el: null, greetingEnd: 0, duration: TITLE_FALLBACK_SECONDS, logged: {}, fading: false };
    ui.bootActive = true;
    ui.bootMode = mode === 'fast' ? 'fast' : 'full';
    paintBootProgress(0);
    var enter = $('#skipBoot');
    window.setTimeout(function () {
      if (enter && ui.bootActive) enter.classList.add('is-ready');
    }, ui.bootMode === 'fast' ? 300 : 900);
    if (ui.bootMode === 'fast') {
      startTimerBoot(2400);
      return;
    }
    window.setTimeout(playBoot, 650);
    // Muted: never wait for audio, just walk the bar over the track length.
    if (!state.settings.sound || !state.settings.bgm) {
      startTimerBoot(BOOT_MUSIC_SPAN * 1000);
      return;
    }
    var greeting = state.settings.voice ? audioEl('amiya_greeting') : null;
    var greetLen = 0;
    if (greeting) greetLen = isFinite(greeting.duration) && greeting.duration > 1 ? greeting.duration : 2.4;
    var title = playTitleBgm(greetLen ? greetLen * 1000 : 2600);
    if (!title) {
      startTimerBoot(BOOT_MUSIC_SPAN * 1000);
      return;
    }
    startMusicBoot(title, greeting, greetLen);
  }

  function finishBoot(instant) {
    if (!ui.bootActive) return;
    ui.bootActive = false;
    if (ui.bootRaf) cancelAnimationFrame(ui.bootRaf);
    if (ui.bootTimer) window.clearTimeout(ui.bootTimer);
    var musicWasDriver = !!bootMusic.el;
    unbindBootTitle();
    bootMusic.el = null;
    var boot = $('#boot');
    var app = $('#app');
    if (!boot || !app) return;
    // Only cut audio when the track was not the thing driving the progress bar.
    if (!musicWasDriver) stopBgm();
    var gate = $('#bootGate');
    if (gate) gate.hidden = true;
    var voiceSub = $('#bootVoiceSub');
    if (voiceSub) voiceSub.hidden = true;
    var bar = $('#bootBar');
    if (bar) bar.style.width = '100%';
    var pct = $('#bootPct');
    if (pct) pct.innerHTML = '100<small>%</small>';
    var status = $('#bootStatus');
    if (status) status.textContent = '连接已建立';
    if (instant) {
      boot.classList.add('is-done');
      boot.style.display = 'none';
      app.classList.add('is-live');
      app.setAttribute('aria-hidden', 'false');
      return;
    }
    boot.classList.add('is-leaving');
    app.classList.add('is-live');
    app.setAttribute('aria-hidden', 'false');
    window.setTimeout(function () {
      boot.classList.add('is-done');
      boot.style.display = 'none';
    }, 900);
  }

  // ----- Roster wall --------------------------------------------------------
  function rosterSource(op) {
    var local = localOperatorByName(op.name);
    return local || op;
  }

  function rosterSkillCount(op) {
    var src = rosterSource(op);
    var skills = Array.isArray(src.skills) ? src.skills : [];
    return skills.length;
  }

  function isFullyMastered(op) {
    var total = rosterSkillCount(op);
    if (!total) return false;
    var m = op.mastery || {};
    for (var i = 0; i < total; i++) {
      if (Number(m[String(i)] || 0) < 3) return false;
    }
    return true;
  }

  function renderRoster() {
    var wall = $('#rosterWall');
    if (!wall) return;
    var ops = (state.mastery.operators || []).filter(isFullyMastered);
    var countEl = $('#rosterCount');
    if (countEl) countEl.textContent = ops.length;
    if (!ops.length) {
      wall.innerHTML = '<div class="panel-empty">档案里还没有全技能专三的干员。把某位干员的每个技能都练到专三后，这里会自动亮起来。</div>';
      return;
    }
    wall.innerHTML = ops.map(function (op) {
      var src = rosterSource(op);
      var initial = esc((op.name || '?').slice(0, 1));
      var avatar = op.avatar || src.avatar || '';
      return '<article class="roster-card">' +
        '<span class="rc-badge">MASTERED</span>' +
        '<div class="rc-avatar">' +
        '<img src="' + esc(avatar) + '" alt="" loading="lazy" decoding="async" onerror="this.style.display=\'none\';this.nextElementSibling.style.display=\'grid\'">' +
        '<span class="rc-fallback">' + initial + '</span>' +
        '</div>' +
        '<b class="rc-name">' + esc(op.name) + '</b>' +
        '<span class="rc-meta">' + (op.rarity || src.rarity || '—') + '★ · ' + esc(op.profession || src.profession || '未知') + '</span>' +
        '<span class="rc-skills">' + rosterSkillCount(op) + ' SKILLS / ALL M3</span>' +
        '</article>';
    }).join('');
  }

  function syncCheckin() {
    var key = dayKey();
    var c = state.checkin;
    if (!c) c = { last: null, days: 0 };
    if (c.last !== key) {
      var prev = dayKey(new Date(gameDayStart().getTime() - 30 * 3600000));
      c.days = c.last === prev ? (c.days || 0) + 1 : 1;
      c.last = key;
    }
    state.checkin = c;
    var el = $('#checkinDays');
    if (el) el.textContent = c.days || 1;
  }

  // ----- Settings / modals --------------------------------------------------
  function renderDataVersion() {
    var ops = Array.isArray(window.OPERATORS) ? window.OPERATORS : [];
    var countEl = $('#opLibCount');
    var alterEl = $('#opLibAlter');
    var dateEl = $('#opLibDate');
    var matEl = $('#matLibCount');
    if (countEl) countEl.textContent = ops.length ? String(ops.length) : '--';
    if (alterEl) {
      alterEl.textContent = ops.length
        ? String(ops.filter(function (o) { return o.isAlter; }).length)
        : '--';
    }
    if (dateEl) {
      var stamp = '';
      ops.forEach(function (o) {
        if (o.fetchedAt && o.fetchedAt > stamp) stamp = o.fetchedAt;
      });
      dateEl.textContent = stamp ? stamp.slice(0, 10).replace(/-/g, '.') : '--';
    }
    if (matEl) {
      var fam = window.FARMING_DATA && window.FARMING_DATA.materials;
      var total = fam ? Object.keys(fam).length : 0;
      matEl.textContent = total ? String(total) : '--';
    }
  }
  function openSettings() {
    var modal = $('#settingsModal');
    if (!modal) return;
    ui.lastFocus = document.activeElement;
    renderDataVersion();
    $('#doctorInput').value = state.doctor;
    $$('.assistant-option').forEach(function (b) {
      var on = b.getAttribute('data-assistant') === state.assistant;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    $$('#introOptions .opt').forEach(function (b) {
      var on = b.getAttribute('data-intro') === state.settings.intro;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    syncSoundUI();
    syncVoiceUI();
    syncBgmUI();
    modal.hidden = false;
    var drawer = $('.settings-drawer', modal);
    if (drawer) window.setTimeout(function () { drawer.focus(); }, 40);
  }
  function closeSettings() {
    var modal = $('#settingsModal');
    if (!modal) return;
    modal.hidden = true;
    if (ui.lastFocus && ui.lastFocus.focus) ui.lastFocus.focus();
  }
  function openHelp() {
    var modal = $('#helpModal');
    if (!modal) return;
    ui.lastFocus = document.activeElement;
    modal.hidden = false;
    var panel = $('.help-panel', modal);
    if (panel) window.setTimeout(function () { panel.focus(); }, 40);
  }
  function closeHelp() {
    var modal = $('#helpModal');
    if (!modal) return;
    modal.hidden = true;
  }
  function syncSoundUI() {
    var on = !!state.settings.sound;
    var hud = $('#soundBtn');
    var toggle = $('#soundToggle');
    if (hud) {
      hud.setAttribute('aria-pressed', on ? 'true' : 'false');
      var use = $('use', hud);
      if (use) use.setAttribute('href', on ? '#i-sound' : '#i-mute');
    }
    if (toggle) {
      toggle.classList.toggle('is-on', on);
      toggle.setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }
  function syncVoiceUI() {
    var on = !!state.settings.voice;
    var toggle = $('#voiceToggle');
    if (toggle) {
      toggle.classList.toggle('is-on', on);
      toggle.setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }

  function toggleVoice() {
    state.settings.voice = !state.settings.voice;
    saveState();
    syncVoiceUI();
    toast(state.settings.voice ? '启动语音已开启。' : '启动语音已关闭。', null, state.settings.voice ? 'VOICE / ON' : 'VOICE / OFF');
  }

  function syncBgmUI() {
    var on = !!state.settings.bgm;
    var toggle = $('#bgmToggle');
    if (toggle) {
      toggle.classList.toggle('is-on', on);
      toggle.setAttribute('aria-checked', on ? 'true' : 'false');
    }
  }

  function toggleBgm() {
    state.settings.bgm = !state.settings.bgm;
    saveState();
    syncBgmUI();
    if (!state.settings.bgm) stopBgm();
    toast(state.settings.bgm ? '背景音乐已开启。' : '背景音乐已关闭。', null, state.settings.bgm ? 'BGM / ON' : 'BGM / OFF');
  }

  function toggleSound() {
    state.settings.sound = !state.settings.sound;
    saveState();
    syncSoundUI();
    if (state.settings.sound) { playCheck(); toast('界面音效已开启。', null, 'AUDIO / ON'); }
    else toast('界面音效已关闭。', null, 'AUDIO / OFF');
  }

  function setDoctor(name) {
    var n = String(name || '').trim().slice(0, 16) || '博士';
    state.doctor = n;
    if ($('#doctorName')) $('#doctorName').textContent = n;
    if ($('#archiveDoctor')) $('#archiveDoctor').textContent = n;
    saveState();
  }

  function setAssistant(kind) {
    if (kind !== 'guard') kind = 'amiya';
    state.assistant = kind;
    saveState();
    $$('.assistant-option').forEach(function (b) {
      var on = b.getAttribute('data-assistant') === kind;
      b.classList.toggle('is-active', on);
      b.setAttribute('aria-checked', on ? 'true' : 'false');
    });
    renderAssistant();
    toast(kind === 'guard' ? '助理已更换为阿米娅（近卫）。' : '助理已更换为阿米娅。', null, 'ASSISTANT');
  }

  // ----- Complete overlay ---------------------------------------------------
  function showComplete() {
    var layer = $('#completeLayer');
    if (!layer) return;
    var toastRoot = $('#toastRoot');
    if (toastRoot) toastRoot.innerHTML = '';
    layer.hidden = false;
    playVictoryBgm();
    playClear();
    var btn = $('#completeClose');
    if (btn) window.setTimeout(function () { btn.focus(); }, 60);
    renderAssistant();
  }
  function closeComplete() {
    var layer = $('#completeLayer');
    if (layer) layer.hidden = true;
    if (ui.clearAudio) {
      ui.clearAudio.pause();
      ui.clearAudio.currentTime = 0;
    }
    stopBgm();
  }

  // ----- Export / import / reset -------------------------------------------
  function exportData() {
    try {
      var payload = {
        app: 'rhodes-island-daily-terminal',
        exportedAt: new Date().toISOString(),
        data: state
      };
      var blob = new Blob([JSON.stringify(payload, null, 2)], { type: 'application/json' });
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = '罗德岛日常终端-' + dayKey() + '.json';
      document.body.appendChild(a);
      a.click();
      a.remove();
      window.setTimeout(function () { URL.revokeObjectURL(url); }, 1500);
      toast('档案已导出为 JSON。', null, 'EXPORT / LOCAL DATA');
    } catch (e) {
      toast('导出失败，请检查浏览器下载权限。', null, 'EXPORT ERROR');
    }
  }

  function importData(file) {
    if (!file) return;
    var reader = new FileReader();
    reader.onload = function () {
      try {
        var obj = JSON.parse(String(reader.result));
        var incoming = obj && obj.data ? obj.data : obj;
        if (!incoming || typeof incoming !== 'object' || !incoming.daily || !incoming.weekly) throw new Error('bad shape');
        if (!window.confirm('导入将覆盖当前终端记录，确定继续吗？')) return;
        var base = defaultState();
        state = Object.assign(base, incoming);
        state.settings = Object.assign(base.settings, incoming.settings || {});
        state.daily = Object.assign({ key: dayKey(), done: {}, celebrated: false }, incoming.daily || {});
        state.weekly = Object.assign({ key: weekKey(), done: {} }, incoming.weekly || {});
        state.history = incoming.history && typeof incoming.history === 'object' ? incoming.history : {};
        state.prts = Object.assign(base.prts, incoming.prts || {});
        ensurePeriods(true);
        saveState();
        renderAll();
        setDoctor(state.doctor);
        syncSoundUI();
        syncVoiceUI();
        syncBgmUI();
        closeSettings();
        toast('档案已导入。', null, 'IMPORT / COMPLETE');
      } catch (e) {
        toast('无法读取这个档案，文件格式不正确。', null, 'IMPORT ERROR');
      }
    };
    reader.readAsText(file);
  }

  function resetAll() {
    if (!window.confirm('确定清空所有打卡记录、档案与设置吗？此操作不可撤销。')) return;
    try { localStorage.removeItem(STORAGE_KEY); } catch (e) { /* ignore */ }
    window.location.reload();
  }

  // ----- PRTS sync ----------------------------------------------------------
  function countTaskRows(section) {
    var lines = String(section).split('\n');
    var n = 0;
    lines.forEach(function (line) {
      var s = line.trim();
      if (!s || s.indexOf('|') !== 0) return;
      if (s.indexOf('|-') === 0 || s.indexOf('|}') === 0) return;
      var body = s.slice(1);
      if (body.indexOf('[[文件:') >= 0 || body.indexOf('文件:') >= 0) return;
      if (body.indexOf('|') >= 0) return;
      if (body.trim()) n += 1;
    });
    return n;
  }

  function syncPrts() {
    var btn = $('#syncPrts');
    if (!btn || btn.classList.contains('is-loading')) return;
    btn.classList.add('is-loading');
    btn.disabled = true;
    var label = $('span', btn);
    var oldLabel = label ? label.textContent : '';
    if (label) label.textContent = '正在连接 PRTS';
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = window.setTimeout(function () { if (ctrl) ctrl.abort(); }, 12000);
    var url = 'https://prts.wiki/api.php?action=parse&page=' + encodeURIComponent('任务列表') +
      '&prop=revid%7Cwikitext&format=json&formatversion=2&origin=*';

    fetch(url, ctrl ? { signal: ctrl.signal } : {})
      .then(function (res) {
        if (!res.ok) throw new Error('HTTP ' + res.status);
        return res.json();
      })
      .then(function (json) {
        if (!json || !json.parse || !json.parse.wikitext) throw new Error('unexpected response');
        var text = json.parse.wikitext;
        var dailyPart = text.split('==周常任务==')[0].split('==日常任务==')[1] || text;
        var weeklyPart = text.split('==周常任务==')[1] || '';
        var dailyCount = countTaskRows(dailyPart) || DATA.meta.officialDaily;
        var weeklyCount = countTaskRows(weeklyPart.split('==见习任务==')[0]) || DATA.meta.officialWeekly;
        state.prts = {
          ok: true,
          lastSync: Date.now(),
          revid: json.parse.revid || null,
          dailyCount: dailyCount,
          weeklyCount: weeklyCount,
          error: ''
        };
        saveState();
        renderSource();
        toast('PRTS 已连接：日常 ' + dailyCount + ' 项 / 周常 ' + weeklyCount + ' 项。', DATA.icons.stamp, 'PRTS / DATA LINK');
      })
      .catch(function (err) {
        state.prts.ok = false;
        state.prts.error = String(err && err.message ? err.message : err);
        saveState();
        renderSource();
        toast('无法连接 PRTS，继续使用内置快照。', null, 'OFFLINE / LOCAL SNAPSHOT');
      })
      .then(function () {
        window.clearTimeout(timer);
        btn.classList.remove('is-loading');
        btn.disabled = false;
        if (label) label.textContent = oldLabel || '连接 PRTS 数据源';
      });
  }

  // ----- Clock / live reset -------------------------------------------------
  function tick() {
    var now = new Date();
    if ($('#clockNow')) {
      $('#clockNow').textContent = pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds());
    }
    if ($('#dateLocal')) {
      $('#dateLocal').textContent = pad2(now.getHours()) + ':' + pad2(now.getMinutes()) + ':' + pad2(now.getSeconds());
    }
    var target = ui.period === 'weekly' ? nextWeeklyReset() : nextDailyReset();
    var left = (target.getTime() - now.getTime()) / 1000;
    if ($('#resetTimer')) $('#resetTimer').textContent = formatResetCountdown(left, ui.period);
    if ($('#resetLabel')) $('#resetLabel').textContent = ui.period === 'weekly' ? '距周常重置' : '距离重置';
    if (dayKey() !== state.daily.key || weekKey() !== state.weekly.key) {
      if (ensurePeriods(false)) {
        refreshDaySnapshot();
        renderAll();
      }
    }
  }

  // ----- Event wiring -------------------------------------------------------
  function playAssistantVoice() {
    try {
      if (ui.voiceAudio) {
        ui.voiceAudio.pause();
        ui.voiceAudio.currentTime = 0;
      }
      var audio = audioEl('amiya_greeting');
      if (!audio) return;
      audio.currentTime = 0;
      ui.voiceAudio = audio;
      audio.volume = 0.9;
      var playing = audio.play();
      if (playing && playing.catch) playing.catch(function () {});
      assistantLog('播放官方问候语音：欢迎回家，博士。');
    } catch (e) { /* keep the card usable without audio */ }
  }

  function setTaskDrawer(open) {
    var deck = $('.mission-deck');
    var drawer = $('#taskDrawer');
    if (drawer) drawer.hidden = !open;
    if (deck) deck.classList.toggle('is-list-open', open);
    var btn = $('#toggleTaskDrawer');
    if (btn) {
      var em = $('em', btn);
      if (em) em.textContent = open ? '收起 ⌃' : '展开 ⌄';
    }
  }

  function bindEvents() {
    $$('.rail-item[data-view]').forEach(function (btn) {
      btn.addEventListener('click', function () {
        if (ui.bootActive) return;
        playCheck();
        setView(btn.getAttribute('data-view'));
      });
    });
    $$('[data-open-settings]').forEach(function (btn) {
      btn.addEventListener('click', openSettings);
    });
    $$('[data-close-settings]').forEach(function (btn) {
      btn.addEventListener('click', closeSettings);
    });
    $$('[data-close-help]').forEach(function (btn) {
      btn.addEventListener('click', closeHelp);
    });
    $$('.period-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.period = btn.getAttribute('data-period') === 'weekly' ? 'weekly' : 'daily';
        ui.filter = 'all';
        renderMission();
        tick();
        playUncheck();
      });
    });
    $$('.filter-btn').forEach(function (btn) {
      btn.addEventListener('click', function () {
        ui.filter = btn.getAttribute('data-filter') || 'all';
        renderMission();
      });
    });
    var addForm = $('#addOperatorForm');
    if (addForm) addForm.addEventListener('submit', function (e) {
      e.preventDefault();
      var input = $('#operatorInput');
      searchAndSelectOperator(input ? input.value : '');
    });
    var operatorInput = $('#operatorInput');
    if (operatorInput) operatorInput.addEventListener('input', hideOperatorResults);
    var resultHost = $('#operatorResults');
    if (resultHost) resultHost.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-page]');
      if (!btn) return;
      var page = btn.getAttribute('data-page');
      hideOperatorResults();
      addOperatorByName(page);
    });
    var sampleBtn = $('#sampleOperator');
    if (sampleBtn) sampleBtn.addEventListener('click', function () { hideOperatorResults(); addSampleOperator(false); });
    var rosterList = $('#rosterList');
    if (rosterList) {
      rosterList.addEventListener('click', function (e) {
        var remove = e.target.closest('[data-remove]');
        if (remove) {
          e.stopPropagation();
          removeOperator(remove.getAttribute('data-remove'));
          return;
        }
        var item = e.target.closest('.roster-item');
        if (!item) return;
        state.mastery.selected = item.getAttribute('data-name');
        ui.mastery.skill = 0;
        ui.mastery.level = 3;
        saveState();
        renderMastery();
      });
      rosterList.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter' && e.key !== ' ') return;
        var item = e.target.closest('.roster-item');
        if (!item) return;
        e.preventDefault();
        state.mastery.selected = item.getAttribute('data-name');
        ui.mastery.skill = 0;
        ui.mastery.level = 3;
        saveState();
        renderMastery();
      });
    }
    var removeBtn = $('#removeOperator');
    if (removeBtn) removeBtn.addEventListener('click', function () {
      if (state.mastery.selected) removeOperator(state.mastery.selected);
    });
    var skillTabs = $('#skillTabs');
    if (skillTabs) skillTabs.addEventListener('click', function (e) {
      var btn = e.target.closest('[data-skill]');
      if (!btn) return;
      ui.mastery.skill = Number(btn.getAttribute('data-skill'));
      renderMasteryDetail();
    });
    var materialList = $('#materialList');
    if (materialList) materialList.addEventListener('click', function (e) {
      var toggle = e.target.closest('[data-craft-toggle]');
      if (!toggle) return;
      var name = toggle.getAttribute('data-craft-toggle');
      ui.crafts[name] = !(ui.crafts[name] !== false);
      renderMasteryDetail();
    });
    var progressGrid = $('.mastery-progress-grid');
    if (progressGrid) {
      progressGrid.addEventListener('change', function (e) {
        var cb = e.target.closest('input[data-current]');
        if (!cb) return;
        var op = selectedOperator();
        if (!op) return;
        var lv = Number(cb.getAttribute('data-current'));
        op.mastery = op.mastery || {};
        op.mastery[String(ui.mastery.skill)] = cb.checked ? Math.max(Number(op.mastery[String(ui.mastery.skill)] || 0), lv) : Math.max(0, lv - 1);
        saveState();
        renderMasteryDetail();
      });
      progressGrid.addEventListener('click', function (e) {
        var target = e.target.closest('[data-level]');
        if (!target) return;
        ui.mastery.level = Number(target.getAttribute('data-level'));
        renderMasteryDetail();
      });
    }

    var quickCheck = $('#quickCheck');
    if (quickCheck) quickCheck.addEventListener('click', quickComplete);
    var recordBtn = $('#recordAnnihilation');
    if (recordBtn) recordBtn.addEventListener('click', recordAnnihilation);
    var toggleDrawer = $('#toggleTaskDrawer');
    if (toggleDrawer) toggleDrawer.addEventListener('click', function () {
      var drawer = $('#taskDrawer');
      setTaskDrawer(!!(drawer && drawer.hidden));
    });
    var openDrawer = $('#openTaskDrawer');
    if (openDrawer) openDrawer.addEventListener('click', function () { setTaskDrawer(true); });
    var assistantVoice = $('#assistantVoice');
    if (assistantVoice) assistantVoice.addEventListener('click', playAssistantVoice);
    var taskList = $('#taskList');
    if (taskList) {
      taskList.addEventListener('click', function (e) {
        var row = e.target.closest('.task-row');
        if (!row) return;
        toggleTask(row.getAttribute('data-task-id'));
      });
    }
    var calGrid = $('#calendarGrid');
    if (calGrid) {
      calGrid.addEventListener('click', function (e) {
        var cell = e.target.closest('.cal-day[data-date]');
        if (!cell || cell.disabled) return;
        ui.selectedKey = cell.getAttribute('data-date');
        renderCalendar();
        playUncheck();
      });
    }
    var prev = $('#prevMonth');
    if (prev) prev.addEventListener('click', function () {
      ui.calendarCursor = new Date(ui.calendarCursor.getFullYear(), ui.calendarCursor.getMonth() - 1, 1, 12);
      renderCalendar();
    });
    var next = $('#nextMonth');
    if (next) next.addEventListener('click', function () {
      var now = gameDayStart();
      var cur = ui.calendarCursor;
      if (cur.getFullYear() > now.getFullYear() || (cur.getFullYear() === now.getFullYear() && cur.getMonth() >= now.getMonth())) return;
      ui.calendarCursor = new Date(cur.getFullYear(), cur.getMonth() + 1, 1, 12);
      renderCalendar();
    });
    var ddGo = $('#ddGo');
    if (ddGo) ddGo.addEventListener('click', function () { setView('terminal'); });

    var soundBtn = $('#soundBtn');
    if (soundBtn) soundBtn.addEventListener('click', toggleSound);
    var helpBtn = $('#helpBtn');
    if (helpBtn) helpBtn.addEventListener('click', openHelp);
    var soundToggle = $('#soundToggle');
    if (soundToggle) soundToggle.addEventListener('click', toggleSound);
    var voiceToggle = $('#voiceToggle');
    if (voiceToggle) voiceToggle.addEventListener('click', toggleVoice);
    var bgmToggle = $('#bgmToggle');
    if (bgmToggle) bgmToggle.addEventListener('click', toggleBgm);

    var doctorInput = $('#doctorInput');
    if (doctorInput) {
      doctorInput.addEventListener('input', function () { setDoctor(doctorInput.value); });
      doctorInput.addEventListener('blur', function () { doctorInput.value = state.doctor; });
      doctorInput.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') { doctorInput.blur(); }
      });
    }
    $$('.assistant-option').forEach(function (btn) {
      btn.addEventListener('click', function () { setAssistant(btn.getAttribute('data-assistant')); });
    });
    $$('#introOptions .opt').forEach(function (btn) {
      btn.addEventListener('click', function () {
        state.settings.intro = btn.getAttribute('data-intro');
        saveState();
        $$('#introOptions .opt').forEach(function (b) { b.classList.toggle('is-active', b === btn); });
        toast('启动动画：' + (state.settings.intro === 'full' ? '完整' : state.settings.intro === 'fast' ? '快速' : '关闭'), null, 'BOOT SEQUENCE');
      });
    });
    var replay = $('#replayIntro');
    if (replay) replay.addEventListener('click', function () {
      closeSettings();
      window.setTimeout(function () { startBoot('full', true); }, 220);
    });
    var exportBtn = $('#exportBtn');
    if (exportBtn) exportBtn.addEventListener('click', exportData);
    var exportBtn2 = $('#exportBtn2');
    if (exportBtn2) exportBtn2.addEventListener('click', exportData);
    var importBtn = $('#importBtn');
    var importBtn2 = $('#importBtn2');
    var importFile = $('#importFile');
    function pickFile() { if (importFile) importFile.click(); }
    if (importBtn) importBtn.addEventListener('click', pickFile);
    if (importBtn2) importBtn2.addEventListener('click', pickFile);
    if (importFile) importFile.addEventListener('change', function () {
      if (importFile.files && importFile.files[0]) importData(importFile.files[0]);
      importFile.value = '';
    });
    var resetBtn = $('#resetBtn');
    if (resetBtn) resetBtn.addEventListener('click', resetAll);
    var syncBtn = $('#syncPrts');
    if (syncBtn) syncBtn.addEventListener('click', syncPrts);

    var completeClose = $('#completeClose');
    if (completeClose) completeClose.addEventListener('click', closeComplete);

    var boot = $('#boot');
    if (boot) {
      boot.addEventListener('click', function (e) {
        if (!ui.bootActive) return;
        if (e.target.closest('a, button')) return;
        finishBoot(false);
      });
      var skip = $('#skipBoot');
      if (skip) skip.addEventListener('click', function (e) {
        e.stopPropagation();
        playBoot();
        finishBoot(false);
      });
    }

    document.addEventListener('keydown', function (e) {
      if (e.target && /^(INPUT|TEXTAREA|SELECT)$/.test(e.target.tagName)) return;
      var gate = $('#bootGate');
      if (gate && !gate.hidden) {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          var gateStart = $('#gateStart');
          if (gateStart) gateStart.click();
        } else if (e.key === 'Escape') {
          var gateMute = $('#gateMute');
          if (gateMute) gateMute.click();
        }
        return;
      }
      if (ui.bootActive) {
        if (e.key === 'Escape' || e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          finishBoot(false);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (!$('#settingsModal').hidden) { closeSettings(); return; }
        if (!$('#helpModal').hidden) { closeHelp(); return; }
        if (!$('#completeLayer').hidden) { closeComplete(); return; }
      }
      if (e.key === '1') setView('terminal');
      else if (e.key === '2') setView('mastery');
      else if (e.key === '3') setView('target');
      else if (e.key === '4') setView('roster');
      else if (e.key === 'd' || e.key === 'D') { ui.period = 'daily'; renderMission(); }
      else if (e.key === 'w' || e.key === 'W') { ui.period = 'weekly'; renderMission(); }
      else if (e.key === 'c' || e.key === 'C') quickComplete();
      else if (e.key === '?' || (e.shiftKey && e.key === '/')) openHelp();
      else if (e.key === 'Escape') { /* handled above */ }
    });

    document.addEventListener('visibilitychange', function () {
      if (!document.hidden) tick();
    });
  }

  // ----- Init ---------------------------------------------------------------
  function init() {
    loadState();
    ensurePeriods(true);
    syncCheckin();
    preloadAudio();
    if (!state.assistantLog || !state.assistantLog.length) {
      state.assistantLog = [{ t: Date.now(), text: '阿米娅已连接终端，助理记录已就绪。' }];
      saveState();
    }
    var hash = (window.location.hash || '').replace('#', '');
    var params = new URLSearchParams(window.location.search);
    var requested = params.get('view') || hash;
    if (VIEWS.indexOf(requested) < 0) requested = 'terminal';
    ui.view = requested;
    ui.selectedKey = dayKey();
    setDoctor(state.doctor);
    syncSoundUI();
    syncVoiceUI();
    syncBgmUI();
    bindEvents();
    renderAll();
    if (ui.view === 'mastery') renderMastery();
    switchBackground(BG_MAP[ui.view], true);
    $$('.view').forEach(function (v) { v.classList.toggle('is-active', v.getAttribute('data-view') === ui.view); });
    $$('.rail-item[data-view]').forEach(function (b) { b.classList.toggle('is-active', b.getAttribute('data-view') === ui.view); });
    document.body.setAttribute('data-view', ui.view);
    renderAssistant();
    startBoot(state.settings.intro, false);
    renderDataVersion();
    ensureLocalOperators().then(renderDataVersion, function () {});
    window.setTimeout(migrateStoredOperators, 1400);
    tick();
    window.setInterval(tick, 1000);
    // Make the view available for debugging / screenshots.
    window.AK_TERMINAL = {
      state: state,
      setView: setView,
      resetAll: resetAll,
      getSummary: function (p) { return summary(p || ui.period); },
      syncPrts: syncPrts,
      bootState: function () {
        return {
          active: ui.bootActive,
          mode: ui.bootMode,
          greetingEnd: bootMusic.greetingEnd,
          duration: bootMusic.el ? bootMusic.el.duration : bootMusic.duration,
          currentTime: bootMusic.el ? bootMusic.el.currentTime : 0,
          faded: bootMusic.fading,
          settings: { sound: state.settings.sound, bgm: state.settings.bgm, voice: state.settings.voice }
        };
      }
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
