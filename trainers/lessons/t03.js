/* Занятие 3. Процессы, поток, WIP и метрики DORA.
 * Классический скрипт без сборки и внешних зависимостей.
 * Тренажёры: t03-release-console (flagship), t03-metric-trap (short).
 * Источник данных и правил: Занятие-03.md §6.1–6.2; сверка 31.12.2026. */
(function () {
  'use strict';

  var scope = typeof window !== 'undefined' ? window : globalThis;
  var Q = scope.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  var SOURCE = 'Занятие-03.md §6.1–6.2; сверка 31.12.2026';

  /* =====================================================================
   * Стили (один <style> в root; все селекторы с префиксом .t03-)
   * ===================================================================== */

  var T03_CSS = [
    '.t03-root { --t03-ink: #16202b; --t03-soft: #2b3644; --t03-muted: #4a5666; --t03-line: #cfd6e0; --t03-line-strong: #8b98ab; --t03-accent: #1a4fc4; --t03-ok: #17603a; --t03-ok-bg: #e6f5ec; --t03-ok-border: #2f7f52; --t03-err: #9b1c12; --t03-err-bg: #fdecea; --t03-err-border: #bd3a2d; --t03-warn: #6b4a00; --t03-warn-bg: #fff5d9; --t03-warn-border: #a97700; color: var(--t03-ink); min-width: 0; max-width: 100%; overflow-wrap: anywhere; }',
    '.t03-root *, .t03-root *::before, .t03-root *::after { box-sizing: border-box; }',
    '.t03-root :focus-visible { outline: 3px solid #0b3bb3; outline-offset: 2px; }',
    '.t03-root .btn { min-height: 44px; }',
    '.t03-root .btn.t03-tab { justify-content: flex-start; text-align: left; background: #f7f9fc; border-color: var(--t03-line); color: var(--t03-ink); }',
    '.t03-root .btn.t03-tab:hover { background: #eef2f8; }',
    '.t03-root .btn.t03-tab[aria-current="step"] { background: #e8efff; border-color: var(--t03-accent); color: #113c99; box-shadow: inset 4px 0 0 var(--t03-accent); }',
    '.t03-root .t03-level { margin: 0 0 12px; padding: 12px 14px; border: 1px solid var(--t03-line); border-radius: 12px; background: #f7f9fc; min-width: 0; }',
    '.t03-root .t03-level-opts { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }',
    '.t03-root .t03-level-opt { display: flex; align-items: flex-start; gap: 8px; padding: 10px; border: 1px solid var(--t03-line); border-radius: 10px; background: #ffffff; cursor: pointer; }',
    '.t03-root .t03-level-opt:has(input:checked) { border-color: var(--t03-accent); background: #f2f6ff; }',
    '.t03-root .t03-level-opt input { width: 18px; height: 18px; margin: 2px 0 0; accent-color: var(--t03-accent); flex: 0 0 auto; }',
    '.t03-root .t03-level-opt strong { display: block; }',
    '.t03-root .t03-tabs { display: flex; flex-wrap: wrap; gap: 8px; margin: 0 0 14px; padding: 0; }',
    '.t03-root .t03-tabs .btn { flex: 1 1 220px; }',
    '.t03-root .t03-step { display: flex; flex-direction: column; gap: 14px; min-width: 0; }',
    '.t03-root .t03-card { min-width: 0; padding: 14px; border: 1px solid var(--t03-line); border-radius: 12px; background: #ffffff; }',
    '.t03-root .t03-card > :first-child { margin-top: 0; }',
    '.t03-root .t03-card > :last-child { margin-bottom: 0; }',
    '.t03-root .t03-card h3 { margin: 0 0 8px; font-size: 1.05rem; line-height: 1.35; }',
    '.t03-root .t03-card p { margin: 0 0 8px; }',
    '.t03-root .t03-step > h2 { margin: 0; font-size: 1.22rem; line-height: 1.3; }',
    '.t03-root .t03-step h4 { margin: 12px 0 6px; font-size: 0.98rem; }',
    '.t03-root .t03-flow-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(180px, 1fr)); gap: 12px; align-items: end; min-width: 0; }',
    '.t03-root .t03-range-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px 12px; }',
    '.t03-root .t03-range-row input[type="range"] { flex: 1 1 200px; min-width: 140px; max-width: 360px; min-height: 32px; accent-color: var(--t03-accent); }',
    '.t03-root .t03-range-val { font-weight: 700; font-variant-numeric: tabular-nums; }',
    '.t03-root .t03-formula { margin: 10px 0 0; padding: 10px 12px; border-left: 4px solid #b4c8f5; border-radius: 8px; background: #f4f7ff; color: var(--t03-soft); font-size: 0.9rem; line-height: 1.45; }',
    '.t03-root .t03-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; margin-top: 10px; }',
    '.t03-root .t03-feedback { display: flex; flex-direction: column; gap: 10px; min-width: 0; }',
    '.t03-root .t03-feedback:empty { display: none; }',
    '.t03-root .t03-feedback .table-scroll { margin-top: 4px; }',
    '.t03-root .t03-live { margin: 8px 0 0; padding: 8px 10px; border-radius: 8px; background: #f1f5fb; color: var(--t03-soft); font-size: 0.9rem; }',
    '.t03-root .t03-live:empty { display: none; }',
    '.t03-root .t03-status { display: inline-flex; align-items: center; gap: 4px; min-height: 24px; font-size: 0.84rem; font-weight: 700; }',
    '.t03-root .t03-status:empty { display: none; }',
    '.t03-root .t03-status-ok { color: var(--t03-ok); }',
    '.t03-root .t03-status-err { color: var(--t03-err); }',
    '.t03-root .t03-status-idle { color: var(--t03-muted); font-weight: 500; }',
    '.t03-root .t03-metric-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 10px; min-width: 0; }',
    '.t03-root .t03-metric-card { min-width: 0; padding: 10px 12px; border: 1px solid var(--t03-line); border-radius: 10px; background: #f7f9fc; }',
    '.t03-root .t03-metric-card span { display: block; color: var(--t03-muted); font-size: 0.82rem; line-height: 1.35; }',
    '.t03-root .t03-metric-card strong { display: block; margin-top: 2px; font-size: 1.18rem; font-variant-numeric: tabular-nums; }',
    '.t03-root .t03-metric-item { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 10px; border: 1px solid var(--t03-line); border-radius: 10px; background: #ffffff; }',
    '.t03-root .t03-check { display: flex; align-items: flex-start; gap: 8px; min-height: 32px; padding: 4px 0; line-height: 1.4; cursor: pointer; }',
    '.t03-root .t03-check input { width: 18px; height: 18px; margin: 2px 0 0; flex: 0 0 auto; accent-color: var(--t03-accent); }',
    '.t03-root .t03-radio-list { display: flex; flex-direction: column; gap: 2px; }',
    '.t03-root .t03-radio-list .t03-check { padding: 6px 0; }',
    '.t03-root .t03-question { margin: 0 0 12px; }',
    '.t03-root .t03-question:last-child { margin-bottom: 0; }',
    '.t03-root .t03-criteria { margin: 0; padding: 0; list-style: none; display: flex; flex-direction: column; gap: 6px; }',
    '.t03-root .t03-criteria li { display: flex; align-items: flex-start; gap: 8px; line-height: 1.4; }',
    '.t03-root .t03-mark { display: inline-block; flex: 0 0 auto; min-width: 22px; font-weight: 700; text-align: center; }',
    '.t03-root .t03-mark-ok { color: var(--t03-ok); }',
    '.t03-root .t03-mark-no { color: var(--t03-err); }',
    '.t03-root .t03-detail { display: block; margin-top: 2px; color: var(--t03-muted); font-size: 0.86rem; }',
    '.t03-root .t03-small-note { color: var(--t03-muted); font-size: 0.86rem; line-height: 1.45; }',
    '.t03-root .t03-nowrap { white-space: nowrap; font-variant-numeric: tabular-nums; }',
    '.t03-root .t03-kpi-grid { display: grid; grid-template-columns: repeat(auto-fit, minmax(200px, 1fr)); gap: 10px; margin: 0 0 12px; }',
    '.t03-root .t03-kpi { min-width: 0; padding: 12px; border: 1px solid #9bc7ab; border-radius: 12px; background: var(--t03-ok-bg); color: #123d27; }',
    '.t03-root .t03-kpi-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }',
    '.t03-root .t03-kpi-label { font-size: 0.86rem; font-weight: 700; line-height: 1.3; }',
    '.t03-root .t03-badge-green { display: inline-block; padding: 2px 8px; border: 1px solid var(--t03-ok-border); border-radius: 999px; background: #ffffff; color: var(--t03-ok); font-size: 0.76rem; font-weight: 700; white-space: nowrap; }',
    '.t03-root .t03-kpi-main { display: flex; flex-wrap: wrap; align-items: baseline; gap: 8px; margin-top: 8px; }',
    '.t03-root .t03-kpi-main strong { font-size: 1.35rem; font-variant-numeric: tabular-nums; }',
    '.t03-root .t03-kpi-delta { font-size: 0.9rem; font-weight: 700; color: #0d4a2b; }',
    '.t03-root .t03-kpi-seq { margin-top: 6px; color: #234a35; font-size: 0.8rem; line-height: 1.4; font-variant-numeric: tabular-nums; }',
    '.t03-root .dossier-table.t03-table-compact { min-width: 520px; }',
    '.t03-root .dossier-table.t03-table-deploy { min-width: 760px; }',
    '.t03-root .dossier-table.t03-table-flow { min-width: 980px; }',
    '.t03-root .dossier-table.t03-table-primary { min-width: 680px; }',
    '.t03-root .dossier-table.t03-table-policy { min-width: 820px; }',
    '.t03-root .t03-step .table-scroll { margin: 8px 0; }',
    '.t03-root .t03-step .table-scroll .dossier-table { margin: 0; border: 0; border-radius: 0; }',
    '.t03-root .t03-check-line { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; }',
    '.t03-root .t03-char { color: var(--t03-muted); font-size: 0.84rem; }',
    '@media (max-width: 760px) { .t03-root .t03-level-opts { grid-template-columns: minmax(0, 1fr); } }',
    '@media (max-width: 560px) { .t03-root .t03-tabs .btn { flex-basis: 100%; } .t03-root .t03-card { padding: 12px; } .t03-root .t03-kpi-grid, .t03-root .t03-metric-grid, .t03-root .t03-flow-grid { grid-template-columns: minmax(0, 1fr); } }',
    '@media (prefers-reduced-motion: reduce) { .t03-root * { scroll-behavior: auto !important; transition: none !important; animation: none !important; } }'
  ].join('\n');

  /* =====================================================================
   * Общие вспомогательные функции
   * ===================================================================== */

  function makeStyle() {
    var style = document.createElement('style');
    style.textContent = T03_CSS;
    return style;
  }

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function parseNumber(value) {
    if (typeof value === 'number') return isFinite(value) ? value : NaN;
    var s = String(value === undefined || value === null ? '' : value).trim().replace(/\s+/g, '').replace(',', '.');
    if (!s) return NaN;
    if (!/^[-+]?(?:\d+\.?\d*|\.\d+)$/.test(s)) return NaN;
    var n = Number(s);
    return isFinite(n) ? n : NaN;
  }

  function fmt(value, digits) {
    if (!isFinite(value)) return '—';
    return Number(value).toFixed(digits).replace('.', ',').replace('-', '−');
  }

  function closeTo(actual, expected, tol) {
    return isFinite(actual) && Math.abs(actual - expected) <= tol + 1e-9;
  }

  function approx(a, b) {
    return Math.abs(Number(a) - Number(b)) < 1e-9;
  }

  function clampInt(value, min, max, fallback) {
    var n = Number(value);
    if (!isFinite(n)) return fallback;
    n = Math.round(n);
    if (n < min) return min;
    if (n > max) return max;
    return n;
  }

  function sameSet(selected, expected) {
    var sel = Array.isArray(selected) ? selected.slice().sort() : [];
    var exp = expected.slice().sort();
    if (sel.length !== exp.length) return false;
    for (var i = 0; i < exp.length; i++) if (sel[i] !== exp[i]) return false;
    return true;
  }

  function chooseList(value, allowed, fallback) {
    if (Array.isArray(value)) {
      var out = [];
      value.forEach(function (item) {
        if (allowed.indexOf(item) !== -1 && out.indexOf(item) === -1) out.push(item);
      });
      return out;
    }
    return fallback;
  }

  /* =====================================================================
   * Общие данные и ключи: журнал деплоев и пять метрик DORA (§6.1)
   * ===================================================================== */

  var DORA_DEPLOYS = [
    { id: 'C01', week: 1, kind: 'planned', kindLabel: 'плановый', lead: 26, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C02', week: 1, kind: 'planned', kindLabel: 'плановый', lead: 30, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C03', week: 1, kind: 'planned', kindLabel: 'плановый', lead: 18, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C04', week: 1, kind: 'planned', kindLabel: 'плановый', lead: 48, result: 'провал (rollback)', outcome: 'failed', recovery: 3.0, note: '' },
    { id: 'C05', week: 2, kind: 'unplanned', kindLabel: 'внеплановый', lead: 1, result: 'hotfix', outcome: 'rework', recovery: 3.0, note: 'rework к C04' },
    { id: 'C06', week: 2, kind: 'planned', kindLabel: 'плановый', lead: 22, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C07', week: 2, kind: 'planned', kindLabel: 'плановый', lead: 52, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C08', week: 2, kind: 'planned', kindLabel: 'плановый', lead: 20, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C09', week: 3, kind: 'planned', kindLabel: 'плановый', lead: 28, result: 'провал (hotfix)', outcome: 'failed', recovery: 6.5, note: '' },
    { id: 'C10', week: 3, kind: 'unplanned', kindLabel: 'внеплановый', lead: 1, result: 'hotfix', outcome: 'rework', recovery: 6.5, note: 'rework к C09' },
    { id: 'C11', week: 3, kind: 'planned', kindLabel: 'плановый', lead: 72, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C12', week: 3, kind: 'planned', kindLabel: 'плановый', lead: 24, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C13', week: 4, kind: 'planned', kindLabel: 'плановый', lead: 36, result: 'провал (rollback)', outcome: 'failed', recovery: 1.5, note: '' },
    { id: 'C14', week: 4, kind: 'unplanned', kindLabel: 'внеплановый', lead: 1, result: 'hotfix', outcome: 'rework', recovery: 1.5, note: 'rework к C13' },
    { id: 'C15', week: 4, kind: 'planned', kindLabel: 'плановый', lead: 16, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C16', week: 4, kind: 'planned', kindLabel: 'плановый', lead: 44, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C17', week: 5, kind: 'planned', kindLabel: 'плановый', lead: 26, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C18', week: 5, kind: 'unplanned', kindLabel: 'внеплановый', lead: 2, result: 'hotfix', outcome: 'rework', recovery: null, note: 'rework: дефект найден пользователями, не из failed deploy' },
    { id: 'C19', week: 5, kind: 'planned', kindLabel: 'плановый', lead: 30, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C20', week: 5, kind: 'planned', kindLabel: 'плановый', lead: 20, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C21', week: 6, kind: 'planned', kindLabel: 'плановый', lead: 50, result: 'провал (hotfix)', outcome: 'failed', recovery: 12.0, note: '' },
    { id: 'C22', week: 6, kind: 'unplanned', kindLabel: 'внеплановый', lead: 1, result: 'hotfix', outcome: 'rework', recovery: 12.0, note: 'rework к C21' },
    { id: 'C23', week: 6, kind: 'planned', kindLabel: 'плановый', lead: 28, result: 'успех', outcome: 'success', recovery: null, note: '' },
    { id: 'C24', week: 6, kind: 'planned', kindLabel: 'плановый', lead: 24, result: 'успех', outcome: 'success', recovery: null, note: '' }
  ];

  /* Эталон (ключ отчёта §6.1). Проверяется отдельным скриптом. */
  var DORA_FIELDS = [
    { key: 'df', label: 'Deployment frequency', unit: 'деплоев в неделю', expected: 4.0, tol: 0.05, digits: 2,
      hint: 'Частота: число деплоев / недели периода. Знаменатель — 6 недель. Допуск ±0,05.' },
    { key: 'clt', label: 'Change lead time', unit: 'ч', expected: 25.0, tol: 0.2, digits: 2,
      hint: 'Медиана по всем 24 деплоям (включая hotfix), часы. Допуск ±0,2 ч.' },
    { key: 'cfr', label: 'Change fail rate', unit: '%', expected: 16.7, tol: 0.2, digits: 1,
      hint: 'Доля: провалы деплоя / все 24 деплоя × 100. Знаменатель — все деплои. Допуск ±0,2 п.п.' },
    { key: 'fdrt', label: 'Failed deployment recovery time', unit: 'ч', expected: 4.75, tol: 0.1, digits: 2,
      hint: 'Медиана по failed-деплоям (только провалы), часы. Допуск ±0,1 ч.' },
    { key: 'drr', label: 'Deployment rework rate', unit: '%', expected: 20.8, tol: 0.2, digits: 1,
      hint: 'Доля: внеплановые rework-деплои / все 24 деплоя × 100. Знаменатель — все деплои. Допуск ±0,2 п.п.' }
  ];

  var DORA_DISTRACTORS = [
    'CFR = 4/19 = 21,1% — если в знаменателе только плановые деплои. Это допустимо лишь при явно названной конвенции; по умолчанию DORA считает долю от всех деплоев.',
    'CLT = 28,0 ч — медиана только плановых деплоев; тоже допустимая конвенция, но её нужно назвать.',
    'FDRT = 5,75 ч — среднее вместо медианы. Не ошибка, если подписано «среднее»; ошибка — смешать среднее и медиану без подписи.',
    'DRR = 4/24 = 16,7% — забыт C18: hotfix по дефекту, найденному пользователями, тоже rework.',
    'FDRT с C18 — у C18 не было failed deployment, поэтому recovery для FDRT не определено; C18 входит в DRR, а не в FDRT.'
  ];

  /* =====================================================================
   * Прозрачная детерминированная модель потока (§6.1)
   * ===================================================================== */

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function percentile(sorted, q) {
    if (!sorted.length) return 0;
    var idx = (sorted.length - 1) * q;
    var lo = Math.floor(idx);
    var hi = Math.ceil(idx);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (idx - lo);
  }

  function runFlow(opts) {
    var wip = clampInt(opts.wip, 1, 8, 3);
    var reviewOn = opts.reviewOn !== false;
    var reviewCap = reviewOn ? clampInt(opts.reviewCap, 1, 600, 300) : 0;
    var switchCost = isFinite(Number(opts.switchCost)) ? Number(opts.switchCost) : 0.15;
    var defectSlope = isFinite(Number(opts.defectSlope)) ? Number(opts.defectSlope) : 0.06;
    var seed = clampInt(opts.seed, 1, 1000000, 7);
    var days = 30;
    var dayLen = 420;
    var devCount = 4;
    var rng = mulberry32(seed);
    var base = [];
    var i;
    for (i = 0; i < 96; i++) base.push({ size: 'S', dev: 120, rev: 30 });
    for (i = 0; i < 96; i++) base.push({ size: 'M', dev: 240, rev: 45 });
    for (i = 0; i < 48; i++) base.push({ size: 'L', dev: 420, rev: 60 });
    for (i = base.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = base[i];
      base[i] = base[j];
      base[j] = tmp;
    }
    var pDef = Math.min(0.6, 0.12 + defectSlope * (wip - 1));
    var tasks = base.map(function (t, idx) {
      var defect = rng() < pDef;
      return {
        id: idx, size: t.size, dev: t.dev, rev: t.rev, rem: t.dev, revRem: 0,
        stage: 'backlog', devId: -1, defect: defect, catchRoll: defect ? rng() : 1,
        attempts: 0, startAbs: -1, doneAbs: -1, reviews: 0, qlen: 0
      };
    });
    var devs = [];
    for (i = 0; i < devCount; i++) devs.push({ active: [], waiting: [] });
    var queue = [];
    var inReview = null;
    var nextTask = 0;
    var done = [];
    var escaped = 0;
    var caught = 0;
    var queueSum = 0;
    var queueN = 0;
    var day, minute, k, d;
    for (day = 1; day <= days; day++) {
      var dayBase = (day - 1) * dayLen;
      for (d = 0; d < devCount; d++) {
        var dv = devs[d];
        while (dv.active.length + dv.waiting.length < wip) {
          while (nextTask < tasks.length && tasks[nextTask].stage !== 'backlog') nextTask++;
          if (nextTask >= tasks.length) break;
          var t = tasks[nextTask++];
          t.stage = 'active';
          t.devId = d;
          t.startAbs = dayBase;
          dv.active.push(t);
        }
      }
      for (minute = 1; minute <= dayLen; minute++) {
        for (d = 0; d < devCount; d++) {
          var dev = devs[d];
          var n = dev.active.length;
          if (!n) continue;
          var rate = 1 / (1 + switchCost * (n - 1));
          var share = rate / n;
          var finished = [];
          for (k = 0; k < n; k++) {
            var task = dev.active[k];
            task.rem -= share;
            if (task.rem <= 1e-9) {
              task.rem = 0;
              finished.push(task);
            }
          }
          for (k = 0; k < finished.length; k++) {
            var ft = finished[k];
            dev.active.splice(dev.active.indexOf(ft), 1);
            if (reviewOn) {
              ft.stage = 'waiting';
              ft.revRem = ft.rev;
              dev.waiting.push(ft);
              queue.push(ft);
            } else {
              ft.stage = 'done';
              ft.doneAbs = dayBase + minute;
              done.push(ft);
              if (ft.defect) escaped++;
            }
          }
        }
        if (reviewOn && minute <= Math.min(reviewCap, dayLen)) {
          if (inReview === null && queue.length) {
            inReview = queue.shift();
            inReview.qlen = queue.length + 1;
          }
          if (inReview !== null) {
            inReview.revRem -= 1;
            if (inReview.revRem <= 1e-9) {
              var rt = inReview;
              inReview = null;
              rt.reviews++;
              var rd = devs[rt.devId];
              rd.waiting.splice(rd.waiting.indexOf(rt), 1);
              var catchProb = rt.qlen < 4 ? 0.75 : 0.55;
              var caughtNow = rt.defect && rt.attempts === 0 && rt.catchRoll < catchProb;
              if (caughtNow) {
                rt.attempts = 1;
                rt.rem += 120;
                rt.stage = 'active';
                rd.active.push(rt);
                caught++;
              } else {
                rt.stage = 'done';
                rt.doneAbs = dayBase + minute;
                done.push(rt);
                if (rt.defect && rt.attempts === 0) escaped++;
              }
            }
          }
        }
      }
      queueSum += queue.length + (inReview !== null ? 1 : 0);
      queueN++;
    }
    var cts = done.map(function (t) { return (t.doneAbs - t.startAbs) / dayLen; }).sort(function (a, b) { return a - b; });
    return {
      wip: wip, reviewOn: reviewOn, reviewCap: reviewCap, switchCost: switchCost, defectSlope: defectSlope, seed: seed,
      done: done.length, throughput: done.length / days,
      p50: percentile(cts, 0.5), p85: percentile(cts, 0.85),
      escaped: escaped, caught: caught, queueAvg: queueN ? queueSum / queueN : 0,
      backlogLeft: tasks.length - done.length
    };
  }

  function flowRunKey(r) {
    return [
      r.reviewOn ? 'on' : 'off',
      r.reviewOn ? Number(r.reviewCap) : 0,
      Number(r.wip),
      Math.round(Number(r.switchCost) * 100),
      Math.round(Number(r.defectSlope) * 1000),
      Number(r.seed)
    ].join('|');
  }

  function isRunObject(r) {
    return r && typeof r === 'object' &&
      isFinite(Number(r.wip)) && isFinite(Number(r.reviewCap)) &&
      typeof r.reviewOn === 'boolean' && isFinite(Number(r.switchCost)) &&
      isFinite(Number(r.defectSlope)) && isFinite(Number(r.seed)) &&
      isFinite(Number(r.throughput)) && isFinite(Number(r.p85)) &&
      isFinite(Number(r.escaped)) && isFinite(Number(r.caught));
  }

  function normalizeRun(r) {
    var out = {
      wip: clampInt(r.wip, 1, 8, 3), reviewOn: r.reviewOn === true,
      reviewCap: r.reviewOn === true ? clampInt(r.reviewCap, 1, 600, 300) : 0,
      switchCost: isFinite(Number(r.switchCost)) ? Number(r.switchCost) : 0.15,
      defectSlope: isFinite(Number(r.defectSlope)) ? Number(r.defectSlope) : 0.06,
      seed: clampInt(r.seed, 1, 1000000, 7),
      done: isFinite(Number(r.done)) ? Number(r.done) : 0,
      throughput: Number(r.throughput), p50: isFinite(Number(r.p50)) ? Number(r.p50) : 0,
      p85: Number(r.p85), escaped: Number(r.escaped), caught: Number(r.caught),
      queueAvg: isFinite(Number(r.queueAvg)) ? Number(r.queueAvg) : 0,
      backlogLeft: isFinite(Number(r.backlogLeft)) ? Number(r.backlogLeft) : 0
    };
    out.key = flowRunKey(out);
    return out;
  }

  function reviewLabel(run) {
    return run.reviewOn ? fmt(run.reviewCap, 0) + ' мин/день' : 'без ревью';
  }

  function summarizeRun(r) {
    return 'WIP ' + r.wip + ', ревью ' + reviewLabel(r) + ', переключение ' + fmt(r.switchCost * 100, 0) +
      '%, дефектность ' + fmt(r.defectSlope * 100, 0) + ' п.п., seed ' + r.seed + ': выполнено ' + r.done +
      ' задач, ' + fmt(r.throughput, 2) + ' задач/день, p50 ' + fmt(r.p50, 1) + ' дн, p85 ' + fmt(r.p85, 1) +
      ' дн, пропущено дефектов ' + r.escaped + ', поймано на ревью ' + r.caught + ', очередь ' + fmt(r.queueAvg, 1) + '.';
  }

  function makeLevelFieldset(h, prefix, current, onChange) {
    function radio(level, title, desc) {
      var id = prefix + '-level-' + level;
      return h('label', { class: 't03-level-opt', for: id },
        h('input', {
          type: 'radio', id: id, name: prefix + '-level', value: level, checked: current === level,
          onchange: function (event) { if (event.target.checked) onChange(level); }
        }),
        h('span', null, h('strong', null, title), h('span', { class: 't03-small-note small muted' }, desc))
      );
    }
    return h('fieldset', { class: 't03-level', id: prefix + '-level-box' },
      h('legend', null, 'Уровень сложности'),
      h('div', { class: 't03-level-opts' },
        radio('basic', 'Базовый', '5 метрик DORA; в модели фиксированы ревью 300 мин/день, переключение 15%, дефектность 6 п.п., seed 7; 2 вопроса.'),
        radio('advanced', 'Усложнённый', '5 метрик DORA; в модели доступны ревью 150/300/600 или без ревью, стоимость переключения, наклон дефектности и seed; 3 вопроса.')
      )
    );
  }

  /* =====================================================================
   * ФЛАГМАН: t03-release-console
   * ===================================================================== */

  var FLAG_METRICS = [
    { id: 'throughput', label: 'Задач в день (throughput)', group: 'flow', groupLabel: 'Поток', runKey: 'throughput', tol: 0.05, digits: 2, unit: 'задач/день' },
    { id: 'p50', label: 'Время цикла p50', group: 'flow', groupLabel: 'Поток', runKey: 'p50', tol: 0.1, digits: 1, unit: 'дн' },
    { id: 'p85', label: 'Время цикла p85', group: 'flow', groupLabel: 'Поток', runKey: 'p85', tol: 0.1, digits: 1, unit: 'дн' },
    { id: 'escaped', label: 'Пропущено дефектов (escaped)', group: 'risk', groupLabel: 'Цена/риск', runKey: 'escaped', tol: 0, digits: 0, unit: 'дефектов' },
    { id: 'caught', label: 'Поймано на ревью', group: 'risk', groupLabel: 'Цена/риск', runKey: 'caught', tol: 0, digits: 0, unit: 'дефектов' },
    { id: 'queue', label: 'Средняя очередь на ревью', group: 'risk', groupLabel: 'Цена/риск', runKey: 'queueAvg', tol: 0.15, digits: 1, unit: 'задач' }
  ];

  var FLAG_LIMIT_OPTIONS = [
    { id: 'model', truth: true, text: 'Модель учебная: числа — не замер реальной команды и зависят от допущений.' },
    { id: 'seed', truth: true, text: 'Результат зависит от seed и правил модели; на другом бэклоге он может отличаться.' },
    { id: 'causal', truth: true, text: 'Один прогон 30 дней не доказывает причинность для любой команды.' },
    { id: 'universal', truth: false, text: 'WIP 3 — универсальный здоровый лимит для всех команд.' },
    { id: 'autoq', truth: false, text: 'Если throughput вырос, качество автоматически выросло.' }
  ];
  var FLAG_LIMIT_TRUE = ['model', 'seed', 'causal'];

  var FLAG_QUESTIONS = [
    {
      id: 'q1', text: 'Почему при WIP 1 пропускная способность ниже, чем при WIP 3 в базовом режиме?',
      options: [
        { id: 'a', ok: true, text: 'Разработчик ждёт ревью: единственная задача занимает лимит, и он не берёт новую.' },
        { id: 'b', ok: false, text: 'При WIP 1 сильнее всего переключение контекста.' },
        { id: 'c', ok: false, text: 'Ревьюер слишком быстро обрабатывает очередь.' },
        { id: 'd', ok: false, text: 'Это ошибка модели: WIP 1 всегда должен давать максимум.' }
      ],
      explain: 'При WIP 1 задача после разработки остаётся в лимите, пока ревьюер её не проверит; разработчик простаивает. Поэтому p85 минимален, а throughput уступает WIP 3.'
    },
    {
      id: 'q2', text: 'При ёмкости ревью 150 мин/день вы поднимаете WIP со 2 до 5. Что показывает модель?',
      options: [
        { id: 'a', ok: true, text: 'Throughput почти не растёт, а p85 и очередь на ревью заметно растут.' },
        { id: 'b', ok: false, text: 'Throughput удваивается, время цикла падает.' },
        { id: 'c', ok: false, text: 'Пропущенные дефекты исчезают, потому что задач больше.' },
        { id: 'd', ok: false, text: 'Ничего не меняется: ёмкость ревью не влияет на поток.' }
      ],
      explain: 'Ревьюер — узкое место: поток упирается в его ёмкость. Лишний WIP только копит очередь и удлиняет цикл; рычаг — ёмкость ревью, а не рост WIP.'
    },
    {
      id: 'q3', advanced: true, text: 'Вы отключили ревью при WIP 2. Что происходит с потоком и качеством?',
      options: [
        { id: 'a', ok: true, text: 'Throughput растёт, но пропущенные дефекты резко увеличиваются.' },
        { id: 'b', ok: false, text: 'Throughput падает, дефектов становится меньше.' },
        { id: 'c', ok: false, text: 'Throughput растёт, а пропущенные дефекты не меняются.' },
        { id: 'd', ok: false, text: 'И поток, и качество не меняются.' }
      ],
      explain: 'Без ревью задачи быстрее доходят до прода, но все дефекты становятся пропущенными: скорость куплена качеством.'
    }
  ];

  function defaultFlagshipState() {
    return {
      v: 1, level: 'basic', step: 1,
      dora: { values: { df: '', clt: '', cfr: '', fdrt: '', drr: '' }, passed: false, filter: 'all' },
      flow: { wip: 3, reviewMode: '300', switchCost: 0.15, defectSlope: 0.06, seed: 7, lastRun: null, runs: [] },
      policy: {
        wip: 3, reviewCap: 300, metrics: [], values: {},
        limitationChoices: [], limitationText: '', answers: { q1: '', q2: '', q3: '' },
        memo: '', rubric: [false, false, false, false]
      },
      completed: false
    };
  }

  function normalizeFlagship(raw) {
    var d = defaultFlagshipState();
    if (!raw || typeof raw !== 'object') return d;
    if (raw.level === 'advanced' || raw.level === 'basic') d.level = raw.level;
    if (isFinite(Number(raw.step))) d.step = clampInt(raw.step, 1, 3, 1);
    if (raw.dora && typeof raw.dora === 'object') {
      if (raw.dora.values && typeof raw.dora.values === 'object') {
        DORA_FIELDS.forEach(function (f) {
          var v = raw.dora.values[f.key];
          if (typeof v === 'string' || typeof v === 'number') d.dora.values[f.key] = String(v);
        });
      }
      d.dora.passed = raw.dora.passed === true;
      if (['all', 'planned', 'unplanned'].indexOf(raw.dora.filter) !== -1) d.dora.filter = raw.dora.filter;
    }
    if (raw.flow && typeof raw.flow === 'object') {
      d.flow.wip = clampInt(raw.flow.wip, 1, 8, 3);
      if (['300', '150', '600', '0'].indexOf(String(raw.flow.reviewMode)) !== -1) d.flow.reviewMode = String(raw.flow.reviewMode);
      if ([0, 0.1, 0.15, 0.25].some(function (x) { return approx(x, raw.flow.switchCost); })) d.flow.switchCost = Number(raw.flow.switchCost);
      if ([0.06, 0.09, 0.12].some(function (x) { return approx(x, raw.flow.defectSlope); })) d.flow.defectSlope = Number(raw.flow.defectSlope);
      if ([7, 13, 29].some(function (x) { return Number(x) === Number(raw.flow.seed); })) d.flow.seed = Number(raw.flow.seed);
      if (Array.isArray(raw.flow.runs)) {
        var seen = {};
        raw.flow.runs.forEach(function (r) {
          if (!isRunObject(r)) return;
          var nr = normalizeRun(r);
          if (seen[nr.key]) return;
          seen[nr.key] = true;
          d.flow.runs.push(nr);
        });
      }
      if (isRunObject(raw.flow.lastRun)) d.flow.lastRun = normalizeRun(raw.flow.lastRun);
    }
    if (raw.policy && typeof raw.policy === 'object') {
      d.policy.wip = clampInt(raw.policy.wip, 1, 8, 3);
      d.policy.reviewCap = [150, 300, 600].indexOf(Number(raw.policy.reviewCap)) !== -1 ? Number(raw.policy.reviewCap) : 300;
      d.policy.metrics = chooseList(raw.policy.metrics, FLAG_METRICS.map(function (m) { return m.id; }), []);
      if (raw.policy.values && typeof raw.policy.values === 'object') {
        FLAG_METRICS.forEach(function (m) {
          var v = raw.policy.values[m.id];
          if (typeof v === 'string' || typeof v === 'number') d.policy.values[m.id] = String(v);
        });
      }
      d.policy.limitationChoices = chooseList(raw.policy.limitationChoices, FLAG_LIMIT_OPTIONS.map(function (o) { return o.id; }), []);
      if (typeof raw.policy.limitationText === 'string') d.policy.limitationText = raw.policy.limitationText;
      if (raw.policy.answers && typeof raw.policy.answers === 'object') {
        ['q1', 'q2', 'q3'].forEach(function (q) {
          if (typeof raw.policy.answers[q] === 'string') d.policy.answers[q] = raw.policy.answers[q];
        });
      }
      if (typeof raw.policy.memo === 'string') d.policy.memo = raw.policy.memo;
      if (Array.isArray(raw.policy.rubric)) {
        d.policy.rubric = [0, 1, 2, 3].map(function (i) { return raw.policy.rubric[i] === true; });
      }
    }
    if (d.level === 'basic') d.policy.reviewCap = 300;
    d.completed = raw.completed === true;
    return d;
  }

  function flagshipFlowParams(st) {
    if (st.level !== 'advanced') {
      return { wip: clampInt(st.flow.wip, 1, 8, 3), reviewOn: true, reviewCap: 300, switchCost: 0.15, defectSlope: 0.06, seed: 7 };
    }
    var mode = String(st.flow.reviewMode);
    var on = mode !== '0';
    return {
      wip: clampInt(st.flow.wip, 1, 8, 3), reviewOn: on, reviewCap: on ? Number(mode) : 0,
      switchCost: Number(st.flow.switchCost), defectSlope: Number(st.flow.defectSlope), seed: Number(st.flow.seed)
    };
  }

  function flagshipRunByKey(st, params) {
    var key = flowRunKey(params);
    for (var i = 0; i < st.flow.runs.length; i++) if (st.flow.runs[i].key === key) return st.flow.runs[i];
    return null;
  }

  function flagshipReqItems(st) {
    var baseParams = function (wip) { return { wip: wip, reviewOn: true, reviewCap: 300, switchCost: 0.15, defectSlope: 0.06, seed: 7 }; };
    var items = [
      { ok: !!flagshipRunByKey(st, baseParams(1)), label: 'WIP 1 при ревью 300 (переключение 15%, дефектность 6 п.п., seed 7)' },
      { ok: !!flagshipRunByKey(st, baseParams(3)), label: 'WIP 3 при ревью 300 (базовые параметры)' },
      { ok: !!flagshipRunByKey(st, baseParams(5)), label: 'WIP 5 при ревью 300 (базовые параметры)' }
    ];
    if (st.level === 'advanced') {
      var cap150 = false, off = false;
      st.flow.runs.forEach(function (r) {
        if (approx(r.switchCost, 0.15) && approx(r.defectSlope, 0.06) && r.seed === 7) {
          if (r.reviewOn && r.reviewCap === 150) cap150 = true;
          if (!r.reviewOn) off = true;
        }
      });
      items.push({ ok: cap150, label: 'Любой WIP при ревью 150 (переключение 15%, дефектность 6 п.п., seed 7)' });
      items.push({ ok: off, label: 'Любой WIP без ревью (переключение 15%, дефектность 6 п.п., seed 7)' });
    }
    return items;
  }

  function flagshipPolicyRun(st) {
    if (st.level !== 'advanced') {
      return flagshipRunByKey(st, { wip: st.policy.wip, reviewOn: true, reviewCap: 300, switchCost: 0.15, defectSlope: 0.06, seed: 7 });
    }
    var found = null;
    st.flow.runs.forEach(function (r) {
      if (!found && r.reviewOn === true && r.reviewCap === Number(st.policy.reviewCap) && r.wip === Number(st.policy.wip)) found = r;
    });
    return found;
  }

  function evalFlagMetrics(st, run) {
    var selected = st.policy.metrics.slice();
    var hasFlow = false, hasRisk = false;
    var details = [];
    var map = {};
    FLAG_METRICS.forEach(function (m) { map[m.id] = m; });
    var allValues = true;
    selected.forEach(function (id) {
      var m = map[id];
      if (!m) return;
      if (m.group === 'flow') hasFlow = true;
      if (m.group === 'risk') hasRisk = true;
      var v = parseNumber(st.policy.values[id]);
      var exp = run ? Number(run[m.runKey]) : NaN;
      var ok = isFinite(v) && isFinite(exp) && closeTo(v, exp, m.tol);
      if (!ok) allValues = false;
      details.push({ id: id, value: v, expected: exp, ok: ok, metric: m });
    });
    return {
      count: selected.length, balanced: hasFlow && hasRisk, allValues: allValues,
      ok: selected.length === 2 && hasFlow && hasRisk && allValues && !!run, details: details
    };
  }

  function flagQuestionsForLevel(level) {
    return FLAG_QUESTIONS.filter(function (q) { return level === 'advanced' || !q.advanced; });
  }

  function evalFlagship(st) {
    var adv = st.level === 'advanced';
    var items = [];
    items.push({ id: 'dora', ok: st.dora.passed === true, label: 'Паспорт DORA: все пять метрик посчитаны верно' });

    var reqs = flagshipReqItems(st);
    var missing = reqs.filter(function (r) { return !r.ok; }).map(function (r) { return r.label; });
    items.push({ id: 'runs', ok: missing.length === 0, label: adv ? 'Журнал: WIP 1/3/5 при ревью 300, прогон при ревью 150 и прогон без ревью' : 'Журнал: прогоны WIP 1, 3 и 5 при ревью 300', detail: missing.length ? 'Не хватает: ' + missing.join('; ') + '.' : '' });

    var run = flagshipPolicyRun(st);
    items.push({ id: 'policyRun', ok: !!run, label: 'Политика (WIP + ёмкость ревью) подтверждена прогоном из журнала', detail: run ? '' : 'В журнале нет прогона с такими параметрами. Запустите его на шаге 2.' });

    var mv = evalFlagMetrics(st, run);
    var mvDetail = '';
    if (mv.count !== 2) mvDetail = 'Отмечено метрик: ' + mv.count + ', нужно ровно 2.';
    else if (!mv.balanced) mvDetail = 'Нужна пара «поток + цена/риск»: одна метрика из throughput / p50 / p85 и одна из escaped / caught / queue.';
    else if (!mv.allValues) mvDetail = 'Значения не совпадают с подтверждающим прогоном (или не введены). Допуски: throughput ±0,05; p50/p85 ±0,1; escaped/caught точно; очередь ±0,15.';
    items.push({ id: 'metrics', ok: mv.ok, label: 'Выбраны ровно две метрики (поток + цена/риск), их значения совпадают с прогоном', detail: mvDetail });

    var limChoices = st.policy.limitationChoices;
    var limOk = sameSet(limChoices, FLAG_LIMIT_TRUE);
    items.push({ id: 'limChoices', ok: limOk, label: 'В ограничении вывода отмечены только верные утверждения', detail: limOk ? '' : 'Отметьте три верных ограничения и не отмечайте универсальный WIP и автоматический рост качества.' });

    var limText = st.policy.limitationText.trim();
    items.push({ id: 'limText', ok: limText.length >= 20, label: 'Ограничение вывода сформулировано своими словами (не короче 20 символов)', detail: limText.length >= 20 ? '' : 'Сейчас символов: ' + limText.length + '.' });

    var qList = flagQuestionsForLevel(st.level);
    var qWrong = [];
    qList.forEach(function (q) {
      var ans = st.policy.answers[q.id];
      var correct = false;
      q.options.forEach(function (o) { if (o.id === ans && o.ok) correct = true; });
      if (!correct) qWrong.push(q.id);
    });
    items.push({ id: 'questions', ok: qWrong.length === 0, label: adv ? 'Три вопроса на понимание отвечены верно' : 'Два вопроса на понимание отвечены верно', detail: qWrong.length ? 'Проверьте вопросы: ' + qWrong.join(', ').toUpperCase() + '.' : '' });

    var rubricOk = st.policy.rubric.length === 4 && st.policy.rubric.every(function (v) { return v === true; });
    var memoLen = st.policy.memo.trim().length;
    var memoOk = memoLen >= 30 && rubricOk;
    items.push({ id: 'memo', ok: memoOk, label: 'Защита лимита написана (не короче 30 символов) и чек-лист самопроверки отмечен', detail: memoOk ? '' : (memoLen < 30 ? 'Сейчас символов в защите: ' + memoLen + '.' : 'Отметьте все пункты чек-листа самопроверки.') });

    var ok = items.every(function (i) { return i.ok; });
    return { ok: ok, items: items, run: run, metrics: mv, missingRuns: missing, qWrong: qWrong };
  }

  function flagshipQuestionsExplain(st) {
    var wrong = [];
    flagQuestionsForLevel(st.level).forEach(function (q) {
      var ans = st.policy.answers[q.id];
      var correct = false;
      q.options.forEach(function (o) { if (o.id === ans && o.ok) correct = true; });
      if (!correct) wrong.push(q);
    });
    return wrong;
  }

  function buildFlagshipResult(st) {
    var ev = evalFlagship(st);
    var run = ev.run || { wip: st.policy.wip, reviewCap: st.policy.reviewCap, switchCost: 0.15, defectSlope: 0.06, seed: 7, reviewOn: true, throughput: 0, p85: 0, p50: 0, escaped: 0, caught: 0, queueAvg: 0 };
    var metricParts = [];
    FLAG_METRICS.forEach(function (m) {
      if (st.policy.metrics.indexOf(m.id) === -1) return;
      metricParts.push(m.label + ': ' + (st.policy.values[m.id] || '—') + ' (журнал: ' + fmt(Number(run[m.runKey]), m.digits) + ' ' + m.unit + ')');
    });
    var lim = st.policy.limitationText.trim();
    var memo = st.policy.memo.trim();
    var entry = {
      type: 'process',
      method: 'flow-model',
      requirementOrRisk: {
        text: 'Процессы и поток: WIP-лимит и ёмкость ревью должны улучшать пропускную способность и время цикла, не увеличивая пропущенные дефекты; пять метрик DORA (deployment frequency, change lead time, change fail rate, failed deployment recovery time, deployment rework rate) считаются по явным определениям и знаменателям.',
        refs: ['Занятие-03.md §6.1', 'DORA: software delivery performance metrics (5 metrics, 2024–2026)', 'Занятие-03.md §3.2 п.7–8']
      },
      expected: 'Паспорт DORA: DF = 4,0 деплоя/нед (24/6); CLT = 25,0 ч (медиана всех 24 деплоев); CFR = 16,7% (4/24); FDRT = 4,75 ч (медиана 1,5; 3,0; 6,5; 12,0); DRR = 20,8% (5/24). Модель потока: WIP 1 даёт минимальные p85 и escaped, но не максимум throughput; в базовом режиме максимум throughput около WIP 3 ценой роста p85 и escaped; при ревью 150 рост WIP не поднимает throughput, а растит p85 и очередь; без ревью throughput выше, но escaped резко растёт.',
      observed: 'Уровень: ' + (st.level === 'advanced' ? 'усложнённый' : 'базовый') + '. Паспорт DORA: 5/5 метрик верно. Журнал экспериментов: ' + st.flow.runs.length + ' прогонов. Политика: WIP ' + st.policy.wip + ', ревью ' + fmt(run.reviewCap, 0) + ' мин/день, seed ' + run.seed + ', переключение ' + fmt(run.switchCost * 100, 0) + '%, дефектность ' + fmt(run.defectSlope * 100, 0) + ' п.п.; подтверждающий прогон: throughput ' + fmt(run.throughput, 2) + '/день, p50 ' + fmt(run.p50, 1) + ' дн, p85 ' + fmt(run.p85, 1) + ' дн, escaped ' + run.escaped + ', caught ' + run.caught + ', очередь ' + fmt(run.queueAvg, 1) + '. Метрики защиты: ' + metricParts.join('; ') + '. Вопросы на понимание: верно. Защита лимита: ' + memo + ' Ограничение: ' + lim,
      conditions: {
        version: 'konspekt-app, commit d0c0212 (ветка al.volkov/opah); учебная модель потока §6.1, 30 дней, 240 задач, 4 разработчика, seed ' + run.seed,
        env: 'браузер, офлайн-тренажёр (без сети); параметры прогона: WIP ' + st.policy.wip + ', ревью ' + fmt(run.reviewCap, 0) + ' мин/день, переключение ' + fmt(run.switchCost * 100, 0) + '%, дефектность ' + fmt(run.defectSlope * 100, 0) + ' п.п.'
      },
      status: 'passed',
      decision: 'limited',
      limitation: lim,
      provenance: 'own'
    };
    return {
      summary: 'Пройден «Пульт релиза» (' + (st.level === 'advanced' ? 'усложнённый' : 'базовый') + '): 5 метрик DORA верны; политика WIP ' + st.policy.wip + ', ревью ' + fmt(run.reviewCap, 0) + ' мин/день защищена двумя метриками.',
      detail: 'Запись содержит паспорт DORA, журнал прогонов модели потока, выбранную политику, две метрики с числами и ограничение вывода.',
      entry: entry,
      autoChecks: {
        dora: { df: 4.0, clt: 25.0, cfr: 16.7, fdrt: 4.75, drr: 20.8, tolerance: 'df ±0,05; clt ±0,2; cfr ±0,2; fdrt ±0,1; drr ±0,2' },
        level: st.level, runs: st.flow.runs.length,
        policy: { wip: st.policy.wip, reviewCap: run.reviewCap, seed: run.seed, metrics: st.policy.metrics.slice() },
        questions: flagQuestionsForLevel(st.level).map(function (q) { return q.id; })
      }
    };
  }

  function mountReleaseConsole(root, api) {
    var h = api.h;
    root.appendChild(makeStyle());

    var state = normalizeFlagship(api.loadState(null));
    var finishedThisMount = false;
    function save() { api.saveState(state); }
    function adv() { return state.level === 'advanced'; }

    var shell = h('div', { class: 't03-root t03-release-console' });
    root.appendChild(shell);

    var levelHost = h('div', null);
    var tabsHost = h('div', { class: 't03-tabs', role: 'navigation', 'aria-label': 'Шаги тренажёра «Пульт релиза»' });
    var stepHost = h('div');
    shell.appendChild(levelHost);
    shell.appendChild(tabsHost);
    shell.appendChild(stepHost);

    var tabButtons = [];
    var steps = [
      { n: 1, label: '1. Паспорт DORA' },
      { n: 2, label: '2. Пульт потока' },
      { n: 3, label: '3. Решение и защита' }
    ];

    function buildLevel() {
      clearNode(levelHost);
      levelHost.appendChild(makeLevelFieldset(h, 't03f', state.level, function (level) {
        state.level = level;
        if (level !== 'advanced') {
          state.flow.reviewMode = '300';
          state.flow.switchCost = 0.15;
          state.flow.defectSlope = 0.06;
          state.flow.seed = 7;
          state.policy.reviewCap = 300;
        }
        save();
        renderStep(false);
      }));
    }

    function buildTabs() {
      clearNode(tabsHost);
      tabButtons = [];
      steps.forEach(function (s) {
        var btn = h('button', {
          type: 'button', class: 'btn t03-tab',
          onclick: function () {
            state.step = s.n;
            save();
            renderStep(true);
          }
        }, s.label);
        tabButtons.push({ n: s.n, btn: btn });
        tabsHost.appendChild(btn);
      });
    }

    function refreshTop() {
      var step1ok = state.dora.passed === true;
      var step2ok = flagshipReqItems(state).every(function (r) { return r.ok; });
      var step3ok = evalFlagship(state).ok;
      tabButtons.forEach(function (t) {
        var base = t.n === 1 ? '1. Паспорт DORA' : (t.n === 2 ? '2. Пульт потока' : '3. Решение и защита');
        var done = t.n === 1 ? step1ok : (t.n === 2 ? step2ok : step3ok);
        t.btn.textContent = base + (done ? ' ✓' : '');
        if (state.step === t.n) t.btn.setAttribute('aria-current', 'step');
        else t.btn.removeAttribute('aria-current');
      });
    }

    function renderStep(focusHeading) {
      clearNode(stepHost);
      refreshTop();
      var heading;
      if (state.step === 1) heading = renderDoraStep(stepHost);
      else if (state.step === 2) heading = renderFlowStep(stepHost);
      else heading = renderPolicyStep(stepHost);
      refreshTop();
      if (focusHeading && heading) {
        try { heading.focus({ preventScroll: false }); } catch (err) { try { heading.focus(); } catch (ignore) { /* без фокуса */ } }
      }
    }

    /* ---------- Шаг 1: паспорт DORA ---------- */

    function renderDoraStep(host) {
      var section = h('section', { class: 't03-step', 'aria-labelledby': 't03f-dora-title' });
      host.appendChild(section);
      var heading = h('h2', { id: 't03f-dora-title', tabindex: '-1' }, 'Шаг 1. Паспорт DORA: пять метрик по журналу 24 деплоев');
      section.appendChild(heading);
      section.appendChild(h('div', { class: 'panel t03-card' },
        h('p', null, 'Команда «Движок курсов» (4 разработчика и техлид-ревьюер на полставки) сделала 24 деплоя за 6 недель. Посчитайте пять актуальных метрик DORA. Вводите числа: частоту — в деплоях в неделю, lead time и recovery — в часах, доли — в процентах без знака %. У каждого поля указан знаменатель и допуск.'),
        h('p', { class: 't03-small-note small muted' }, 'Разбор одного деплоя: C04 — плановый, lead 48 ч, провал (rollback), recovery 3,0 ч. C05 — внеплановый hotfix через 1 ч, это rework к C04; recovery 3,0 ч в журнале относится к тому же инциденту и не делает C05 отдельным failed deploy.'),
        h('div', { class: 't03-grid t03-flow-grid' },
          h('div', { class: 'field' },
            h('label', { for: 't03f-filter' }, 'Фильтр журнала для просмотра'),
            h('select', {
              id: 't03f-filter', value: state.dora.filter,
              onchange: function (event) { state.dora.filter = event.target.value; save(); applyFilter(); }
            },
              h('option', { value: 'all', selected: state.dora.filter === 'all' }, 'Все 24 деплоя'),
              h('option', { value: 'planned', selected: state.dora.filter === 'planned' }, 'Только плановые (19)'),
              h('option', { value: 'unplanned', selected: state.dora.filter === 'unplanned' }, 'Только внеплановые (5)')
            )
          )
        )
      ));

      var rows = [];
      var tbody = h('tbody');
      DORA_DEPLOYS.forEach(function (d) {
        var tr = h('tr', null,
          h('th', { scope: 'row' }, d.id),
          h('td', { class: 't03-nowrap' }, String(d.week)),
          h('td', null, d.kindLabel),
          h('td', { class: 't03-nowrap' }, String(d.lead)),
          h('td', null, d.result),
          h('td', { class: 't03-nowrap' }, d.recovery === null ? '—' : fmt(d.recovery, 1)),
          h('td', null, d.note || '—')
        );
        rows.push({ tr: tr, kind: d.kind });
        tbody.appendChild(tr);
      });
      var tableWrap = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Журнал 24 деплоев; таблица прокручивается по горизонтали' },
        h('table', { class: 'dossier-table t03-table t03-table-deploy' },
          h('caption', null, 'Журнал релизов: 24 деплоя за 6 недель (учебные данные, §6.1)'),
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, 'ID'),
            h('th', { scope: 'col' }, 'Нед.'),
            h('th', { scope: 'col' }, 'Тип'),
            h('th', { scope: 'col' }, 'Lead, ч'),
            h('th', { scope: 'col' }, 'Итог'),
            h('th', { scope: 'col' }, 'Recovery, ч'),
            h('th', { scope: 'col' }, 'Примечание')
          )),
          tbody
        )
      );
      function applyFilter() {
        rows.forEach(function (r) { r.tr.hidden = state.dora.filter !== 'all' && r.kind !== state.dora.filter; });
      }
      applyFilter();
      section.appendChild(tableWrap);

      var fieldsCard = h('div', { class: 't03-card' });
      fieldsCard.appendChild(h('h3', null, 'Пять метрик: поля с допуском'));
      fieldsCard.appendChild(h('p', { class: 't03-small-note small muted' }, 'Подсказка у каждого поля называет тип величины и знаменатель. После проверки появится разбор; при ошибке — подсказка, что перепроверить.'));
      var grid = h('div', { class: 'grid-2' });
      fieldsCard.appendChild(grid);
      var fieldRefs = {};
      DORA_FIELDS.forEach(function (f) {
        var inputId = 't03f-dora-' + f.key;
        var hintId = inputId + '-hint';
        var statusId = inputId + '-status';
        var input = h('input', {
          id: inputId, type: 'number', step: 'any', min: '0', inputmode: 'decimal',
          value: state.dora.values[f.key] || '', 'aria-describedby': hintId
        });
        var status = h('span', { id: statusId, class: 't03-status' });
        var wrap = h('div', { class: 'field' },
          h('label', { for: inputId }, f.label + ', ' + f.unit),
          input,
          h('small', { id: hintId }, f.hint),
          status
        );
        input.addEventListener('input', function () {
          var wasPassed = state.dora.passed;
          state.dora.values[f.key] = input.value;
          if (wasPassed) state.dora.passed = false;
          save();
          if (wasPassed) refreshTop();
          clearFeedback();
          feedback.appendChild(h('p', { class: 't03-small-note small muted' }, 'Значения изменены — нажмите «Проверить пять метрик» ещё раз.'));
          resetFieldStatus();
        });
        fieldRefs[f.key] = { input: input, status: status };
        grid.appendChild(wrap);
      });

      var checkBtn = h('button', { type: 'button', class: 'btn primary' }, 'Проверить пять метрик');
      var feedback = h('div', { class: 't03-feedback', role: 'status', 'aria-live': 'polite' });
      function clearFeedback() { clearNode(feedback); }
      function resetFieldStatus() {
        DORA_FIELDS.forEach(function (f) {
          var st = fieldRefs[f.key].status;
          st.textContent = '';
          st.className = 't03-status';
        });
      }
      checkBtn.addEventListener('click', function () {
        var parsed = {};
        var correct = 0;
        var wrong = [];
        DORA_FIELDS.forEach(function (f) {
          var v = parseNumber(fieldRefs[f.key].input.value);
          parsed[f.key] = v;
          var st = fieldRefs[f.key].status;
          if (!isFinite(v)) {
            st.textContent = 'введите число';
            st.className = 't03-status t03-status-err';
            wrong.push(f);
            return;
          }
          if (closeTo(v, f.expected, f.tol)) {
            correct++;
            st.textContent = 'верно';
            st.className = 't03-status t03-status-ok';
          } else {
            st.textContent = 'неверно';
            st.className = 't03-status t03-status-err';
            wrong.push(f);
          }
        });
        clearFeedback();
        if (wrong.length === 0) {
          state.dora.passed = true;
          save();
          refreshTop();
          renderDoraSuccess(feedback);
          api.setResult('Паспорт DORA принят: 5 из 5 метрик верны.', 'ok');
        } else {
          state.dora.passed = false;
          save();
          refreshTop();
          renderDoraFailure(feedback, wrong, correct);
          api.setResult('Паспорт DORA: верно ' + correct + ' из 5. Проверьте знаменатели и тип величины (частота, медиана или доля).', 'error');
        }
      });
      fieldsCard.appendChild(h('div', { class: 't03-actions' }, checkBtn));
      fieldsCard.appendChild(feedback);
      section.appendChild(fieldsCard);
      return heading;
    }

    function renderDoraFailure(feedback, wrong, correct) {
      var box = h('div', { class: 'error-box' },
        h('strong', null, 'Пока не всё верно: ' + correct + ' из 5.'),
        h('p', null, 'Проверьте поля:'),
        h('ul', null, wrong.map(function (f) {
          return h('li', null, h('strong', null, f.label + ': '), doraHintFor(f.key));
        }))
      );
      feedback.appendChild(box);
      feedback.appendChild(h('details', null,
        h('summary', null, 'Где чаще всего ошибаются (подсказки, не ответы)'),
        h('ul', null,
          h('li', null, 'В знаменателе CFR — не только плановые: hotfix-деплои тоже входят в 24.'),
          h('li', null, 'C18 — внеплановый hotfix по дефекту от пользователей: он входит в DRR, но у него не было failed deployment, поэтому он не входит в FDRT.'),
          h('li', null, 'FDRT — медиана по четырём провалам, а не среднее; CLT — медиана по всем 24 значениям.'),
          h('li', null, 'DF — частота за период: разделите 24 деплоя на 6 недель.')
        )
      ));
    }

    function doraHintFor(key) {
      if (key === 'df') return 'частота = число деплоев / число недель; в журнале 24 деплоя за 6 недель.';
      if (key === 'clt') return 'медиана всех 24 значений lead time: отсортируйте, возьмите среднее 12-го и 13-го; hotfix тоже входят.';
      if (key === 'cfr') return 'CFR = число провалов (rollback или hotfix-провал) / все 24 деплоя; внеплановые hotfix-деплои — не отдельные провалы.';
      if (key === 'fdrt') return 'FDRT — медиана recovery только по failed-деплоям (C04, C09, C13, C21).';
      if (key === 'drr') return 'DRR = внеплановые rework-деплои / все 24 деплоя; учтите C18.';
      return 'проверьте определение и знаменатель.';
    }

    function renderDoraSuccess(feedback) {
      var rows = [
        ['Deployment frequency', '24 деплоя / 6 недель', '4,00 деплоя/нед (0,8/раб. день)'],
        ['Change lead time', '24 значения; 12-е и 13-е: 24 и 26 ч → (24 + 26) / 2', '25,0 ч'],
        ['Change fail rate', '4 failed-деплоя / 24 деплоя × 100', '16,7%'],
        ['Failed deployment recovery time', 'медиана 1,5; 3,0; 6,5; 12,0 → (3,0 + 6,5) / 2', '4,75 ч'],
        ['Deployment rework rate', '5 внеплановых hotfix / 24 деплоя × 100', '20,8%']
      ];
      var table = h('table', { class: 'dossier-table t03-table t03-table-compact' },
        h('caption', null, 'Эталонный расчёт по шагам'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Метрика'), h('th', { scope: 'col' }, 'Расчёт'), h('th', { scope: 'col' }, 'Эталон'))),
        h('tbody', null, rows.map(function (r) {
          return h('tr', null, h('th', { scope: 'row' }, r[0]), h('td', null, r[1]), h('td', { class: 't03-nowrap' }, h('strong', null, r[2])));
        }))
      );
      feedback.appendChild(h('div', { class: 'ok-box' },
        h('strong', null, 'Все пять метрик верны.'),
        h('p', null, 'Метрики посчитаны по определениям DORA; знаменатели зафиксированы.'),
        h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Эталонный расчёт по шагам' }, table)
      ));
      feedback.appendChild(h('details', null,
        h('summary', null, 'Разбор типичных ошибок и дистракторов'),
        h('ul', null, DORA_DISTRACTORS.map(function (t) { return h('li', null, t); }))
      ));
    }

    /* ---------- Шаг 2: пульт потока ---------- */

    function buildJournalTable(runs, compact) {
      if (!runs.length) return h('p', { class: 't03-small-note small muted' }, 'Журнал пуст. Настройте параметры и нажмите «Запустить 30 дней» — прогон добавится сюда автоматически.');
      var columns = compact
        ? ['WIP', 'Ревью', 'Перекл.', 'Seed', 'Задач/день', 'p85, дн', 'Пропущено', 'Поймано', 'Очередь']
        : ['WIP', 'Ревью', 'Перекл.', 'Дефектность', 'Seed', 'Задач/день', 'p50, дн', 'p85, дн', 'Пропущено', 'Поймано', 'Очередь'];
      var thead = h('thead', null, h('tr', null, columns.map(function (c, i) {
        return h('th', { scope: 'col' }, c);
      })));
      var tbody = h('tbody', null, runs.map(function (r) {
        var cells = compact
          ? [String(r.wip), reviewLabel(r), fmt(r.switchCost * 100, 0) + '%', String(r.seed), fmt(r.throughput, 2), fmt(r.p85, 1), String(r.escaped), String(r.caught), fmt(r.queueAvg, 1)]
          : [String(r.wip), reviewLabel(r), fmt(r.switchCost * 100, 0) + '%', fmt(r.defectSlope * 100, 0) + ' п.п.', String(r.seed), fmt(r.throughput, 2), fmt(r.p50, 1), fmt(r.p85, 1), String(r.escaped), String(r.caught), fmt(r.queueAvg, 1)];
        return h('tr', null, cells.map(function (c, idx) {
          if (idx === 0) return h('th', { scope: 'row' }, c);
          return h('td', { class: 't03-nowrap' }, c);
        }));
      }));
      return h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Журнал экспериментов; таблица прокручивается по горизонтали' },
        h('table', { class: 'dossier-table t03-table ' + (compact ? 't03-table-policy' : 't03-table-flow') },
          h('caption', null, compact ? 'Журнал прогонов (для выбора политики)' : 'Журнал экспериментов: каждый запуск модели'),
          thead, tbody
        )
      );
    }

    function renderFlowReqList(container) {
      clearNode(container);
      var items = flagshipReqItems(state);
      container.appendChild(h('ul', { class: 't03-criteria' }, items.map(function (it) {
        return h('li', null,
          h('span', { class: 't03-mark ' + (it.ok ? 't03-mark-ok' : 't03-mark-no'), 'aria-hidden': 'true' }, it.ok ? '✓' : '—'),
          h('span', null, (it.ok ? 'выполнено: ' : 'нужно: ') + it.label)
        );
      })));
    }

    function renderFlowStep(host) {
      var advLevel = adv();
      var section = h('section', { class: 't03-step', 'aria-labelledby': 't03f-flow-title' });
      host.appendChild(section);
      var heading = h('h2', { id: 't03f-flow-title', tabindex: '-1' }, 'Шаг 2. Пульт потока: WIP-лимит, очередь ревью и цена ускорения');
      section.appendChild(heading);
      section.appendChild(h('div', { class: 't03-card' },
        h('p', null, 'Модель детерминированная: одинаковые параметры и seed дают одинаковый результат. Один прогон — 30 рабочих дней, 4 разработчика, 240 задач. Настройте параметры, запустите и сравните несколько прогонов; каждый запуск автоматически попадает в журнал.'),
        h('p', { class: 't03-formula' }, 'Правила: 420 продуктивных минут/день; задачи 96 малых (120 мин + 30 ревью), 96 средних (240 + 45), 48 крупных (420 + 60). WIP W на разработчика включает задачи в работе и в ревью. Темп при n активных задачах: 420 / (1 + c·(n−1)) в день. Риск дефекта: min(60%, 12% + 6 п.п.·(W−1)). Ревьюер доступен в первые минуты дня: 300 из 420 базово (150 — короче, 600 — весь день). Ревью ловит 75% при очереди < 4 и 55% при очереди ≥ 4. Пойманный дефект: +120 мин разработки и повторное ревью; пропущенный: +120 мин внеплановой работы в проде и счётчик escaped.')
      ));

      var current = state.flow.lastRun;
      var live = h('p', { class: 't03-live', role: 'status', 'aria-live': 'polite' }, current ? 'Последний прогон в журнале. ' + summarizeRun(current) : '');
      var currentHost = h('div', { id: 't03f-flow-current' });
      var reqHost = h('div', { id: 't03f-flow-req' });
      var journalHost = h('div', { id: 't03f-flow-journal' });

      var wipOut = h('output', { class: 't03-range-val', for: 't03f-wip' }, String(state.flow.wip));
      var wipRange = h('input', {
        id: 't03f-wip', type: 'range', min: '1', max: '8', step: '1', value: String(state.flow.wip),
        'aria-valuetext': 'WIP ' + state.flow.wip + ' задач на разработчика',
        oninput: function (event) {
          state.flow.wip = clampInt(event.target.value, 1, 8, 3);
          wipOut.textContent = String(state.flow.wip);
          event.target.setAttribute('aria-valuetext', 'WIP ' + state.flow.wip + ' задач на разработчика');
          save();
        }
      });
      var controls = h('div', { class: 't03-card' });
      controls.appendChild(h('h3', null, 'Параметры эксперимента'));
      var controlGrid = h('div', { class: 't03-flow-grid' });

      controlGrid.appendChild(h('div', { class: 'field' },
        h('label', { for: 't03f-wip' }, 'WIP-лимит на разработчика (W)'),
        h('div', { class: 't03-range-row' }, wipRange, wipOut),
        h('small', null, '1–8 задач, включая ждущие ревью.')
      ));

      if (!advLevel) {
        controlGrid.appendChild(h('div', { class: 'field' },
          h('span', { class: 't03-small-note small muted', style: { fontWeight: '600' } }, 'Ёмкость ревью'),
          h('p', { style: { margin: '0' } }, h('span', { class: 'badge badge-note' }, '300 мин/день · фиксировано')),
          h('small', null, 'В базовом уровне ревьюер работает 300 мин/день, переключение 15%, дефектность 6 п.п., seed 7.')
        ));
      } else {
        var reviewSel = h('select', {
          id: 't03f-review', value: state.flow.reviewMode,
          onchange: function (event) { state.flow.reviewMode = event.target.value; save(); }
        },
          h('option', { value: '300', selected: state.flow.reviewMode === '300' }, '300 мин/день — базовый'),
          h('option', { value: '150', selected: state.flow.reviewMode === '150' }, '150 мин/день — узкое место'),
          h('option', { value: '600', selected: state.flow.reviewMode === '600' }, '600 мин/день — с запасом'),
          h('option', { value: '0', selected: state.flow.reviewMode === '0' }, 'без ревью')
        );
        controlGrid.appendChild(h('div', { class: 'field' },
          h('label', { for: 't03f-review' }, 'Ёмкость ревью, мин/день'),
          reviewSel,
          h('small', null, '600 ≥ 420 мин рабочего дня: ревью успевает всё за день.')
        ));
        var switchSel = h('select', {
          id: 't03f-switch', value: String(state.flow.switchCost),
          onchange: function (event) { state.flow.switchCost = Number(event.target.value); save(); }
        },
          h('option', { value: '0', selected: approx(state.flow.switchCost, 0) }, '0% — переключение бесплатно'),
          h('option', { value: '0.1', selected: approx(state.flow.switchCost, 0.1) }, '10%'),
          h('option', { value: '0.15', selected: approx(state.flow.switchCost, 0.15) }, '15% — базовый'),
          h('option', { value: '0.25', selected: approx(state.flow.switchCost, 0.25) }, '25%')
        );
        controlGrid.appendChild(h('div', { class: 'field' },
          h('label', { for: 't03f-switch' }, 'Стоимость переключения c'),
          switchSel,
          h('small', null, 'Множитель 1 + c·(n−1); на зачётные прогоны влияет только базовое 15%.')
        ));
        var slopeSel = h('select', {
          id: 't03f-slope', value: String(state.flow.defectSlope),
          onchange: function (event) { state.flow.defectSlope = Number(event.target.value); save(); }
        },
          h('option', { value: '0.06', selected: approx(state.flow.defectSlope, 0.06) }, '6 п.п. — базовый'),
          h('option', { value: '0.09', selected: approx(state.flow.defectSlope, 0.09) }, '9 п.п.'),
          h('option', { value: '0.12', selected: approx(state.flow.defectSlope, 0.12) }, '12 п.п.')
        );
        controlGrid.appendChild(h('div', { class: 'field' },
          h('label', { for: 't03f-slope' }, 'Рост риска дефекта за шаг WIP'),
          slopeSel,
          h('small', null, 'Риск = min(60%, 12% + наклон·(W−1)).')
        ));
        var seedSel = h('select', {
          id: 't03f-seed', value: String(state.flow.seed),
          onchange: function (event) { state.flow.seed = Number(event.target.value); save(); }
        },
          h('option', { value: '7', selected: Number(state.flow.seed) === 7 }, 'seed 7 — базовый'),
          h('option', { value: '13', selected: Number(state.flow.seed) === 13 }, 'seed 13 — проверка устойчивости'),
          h('option', { value: '29', selected: Number(state.flow.seed) === 29 }, 'seed 29 — проверка устойчивости')
        );
        controlGrid.appendChild(h('div', { class: 'field' },
          h('label', { for: 't03f-seed' }, 'Seed генератора'),
          seedSel,
          h('small', null, 'Другой seed проверяет устойчивость вывода; зачётные прогоны — на seed 7.')
        ));
      }
      controls.appendChild(controlGrid);

      var runBtn = h('button', { type: 'button', class: 'btn primary' }, 'Запустить 30 дней');
      controls.appendChild(h('div', { class: 't03-actions' }, runBtn));
      controls.appendChild(live);
      controls.appendChild(currentHost);
      section.appendChild(controls);

      var reqCard = h('div', { class: 't03-card' },
        h('h3', null, 'Что нужно прогнать для зачёта'),
        h('p', { class: 't03-small-note small muted' }, advLevel ? 'Зачётные прогоны используют базовые параметры: seed 7, переключение 15%, дефектность 6 п.п. Дополнительные эксперименты с другими параметрами можно добавлять свободно.' : 'В базовом уровне параметры модели фиксированы: ревью 300 мин/день, переключение 15%, дефектность 6 п.п., seed 7.'),
        reqHost
      );
      section.appendChild(reqCard);

      var journalCard = h('div', { class: 't03-card' },
        h('h3', null, 'Журнал экспериментов'),
        journalHost
      );
      section.appendChild(journalCard);

      section.appendChild(h('details', null,
        h('summary', null, 'Полные правила и границы модели'),
        h('ul', null,
          h('li', null, '4 разработчика, 420 продуктивных минут в день, 30 рабочих дней, бэклог 240 задач: 96 малых (120 мин разработки + 30 ревью), 96 средних (240 + 45), 48 крупных (420 + 60). Порядок задач перемешивается детерминированным PRNG (mulberry32) по seed.'),
          h('li', null, 'WIP-лимит W на разработчика включает задачи в работе, в очереди ревью и на повторном ревью. Новые задачи берутся из бэклога в начале дня, пока занято меньше W.'),
          h('li', null, 'n — число задач, которые разработчик активно ведёт (ожидание ревью в n не входит, но занимает WIP). Темп: 420 / (1 + c·(n−1)) минут в день, поровну между активными задачами; c = 15% базово.'),
          h('li', null, 'Риск дефекта в задаче: min(60%, 12% + 6 п.п.·(W−1)). Ревьюер один, очередь FIFO; он доступен в первые минуты дня в пределах ёмкости: 300 из 420 минут базово, 150 — первые 150 минут, 600 — весь день (420). Задачи, не успевшие на ревью, ждут следующего дня и занимают WIP. Ревью ловит 75% дефектов при очереди < 4 в начале проверки и 55% при очереди ≥ 4.'),
          h('li', null, 'Пойманный дефект возвращает задачу разработчику: +120 мин разработки и повторное ревью (дефект считается исправленным). Пропущенный дефект завершает задачу и увеличивает escaped на 1; +120 мин внеплановой работы в проде учитываются в риске, но не отнимают ёмкость разработчика.'),
          h('li', null, 'Время цикла — от начала работы над задачей до завершения ревью, в рабочих днях по 420 мин; p50 и p85 — линейная интерполяция по завершённым задачам. Средняя очередь на ревью — среднее число задач в очереди (включая проверяемую) на конец каждого из 30 дней. Это учебная модель, а не живой замер.')
        )
      ));

      function paintCurrent(r) {
        clearNode(currentHost);
        if (!r) {
          currentHost.appendChild(h('p', { class: 't03-small-note small muted' }, 'Результатов пока нет: запустите первый прогон.'));
          return;
        }
        currentHost.appendChild(h('h4', null, 'Последний прогон: WIP ' + r.wip + ', ревью ' + reviewLabel(r) + ', seed ' + r.seed));
        var cards = [
          ['Сделано задач', String(r.done), 'из 240 за 30 дней'],
          ['Throughput', fmt(r.throughput, 2), 'задач/день'],
          ['Время цикла p50', fmt(r.p50, 1), 'дн'],
          ['Время цикла p85', fmt(r.p85, 1), 'дн'],
          ['Пропущено дефектов', String(r.escaped), 'escaped'],
          ['Поймано на ревью', String(r.caught), 'дефектов'],
          ['Очередь на ревью', fmt(r.queueAvg, 1), 'задач в среднем']
        ];
        currentHost.appendChild(h('div', { class: 't03-metric-grid' }, cards.map(function (c) {
          return h('div', { class: 't03-metric-card' }, h('span', null, c[0]), h('strong', null, c[1]), h('span', null, c[2]));
        })));
      }

      function paintJournal() { clearNode(journalHost); journalHost.appendChild(buildJournalTable(state.flow.runs, false)); }

      runBtn.addEventListener('click', function () {
        var params = flagshipFlowParams(state);
        var res = runFlow(params);
        res.key = flowRunKey(res);
        var idx = -1;
        for (var i = 0; i < state.flow.runs.length; i++) {
          if (state.flow.runs[i].key === res.key) { idx = i; break; }
        }
        var replaced = idx !== -1;
        if (replaced) state.flow.runs[idx] = res; else state.flow.runs.push(res);
        state.flow.lastRun = res;
        save();
        paintCurrent(res);
        paintJournal();
        renderFlowReqList(reqHost);
        refreshTop();
        live.textContent = (replaced ? 'Прогон обновлён в журнале. ' : 'Прогон добавлен в журнал. ') + summarizeRun(res);
      });

      paintCurrent(current);
      renderFlowReqList(reqHost);
      paintJournal();
      return heading;
    }

    /* ---------- Шаг 3: политика и защита ---------- */

    function renderPolicyStep(host) {
      var advLevel = adv();
      var section = h('section', { class: 't03-step', 'aria-labelledby': 't03f-policy-title' });
      host.appendChild(section);
      var heading = h('h2', { id: 't03f-policy-title', tabindex: '-1' }, 'Шаг 3. Решение: выберите политику и защитите лимит');
      section.appendChild(heading);
      section.appendChild(h('div', { class: 't03-card' },
        h('p', null, 'Выберите WIP-лимит и ёмкость ревью, подтвердите их прогоном из журнала, приведите две метрики с числами из этого прогона и сформулируйте ограничение вывода. Затем проверьте защиту: при выполнении всех критериев запись будет сформирована для досье.')
      ));

      var policyRunHost = h('div', { id: 't03f-policy-run' });
      var policyWipOut = h('output', { class: 't03-range-val', for: 't03f-policy-wip' }, String(state.policy.wip));
      var policyWip = h('input', {
        id: 't03f-policy-wip', type: 'range', min: '1', max: '8', step: '1', value: String(state.policy.wip),
        'aria-valuetext': 'WIP политики ' + state.policy.wip + ' задач на разработчика',
        oninput: function (event) {
          state.policy.wip = clampInt(event.target.value, 1, 8, 3);
          policyWipOut.textContent = String(state.policy.wip);
          event.target.setAttribute('aria-valuetext', 'WIP политики ' + state.policy.wip + ' задач на разработчика');
          save();
          paintPolicyRun();
          refreshPolicyCriteria();
        }
      });
      var controlGrid = h('div', { class: 't03-flow-grid' },
        h('div', { class: 'field' },
          h('label', { for: 't03f-policy-wip' }, 'WIP-лимит политики (на разработчика)'),
          h('div', { class: 't03-range-row' }, policyWip, policyWipOut),
          h('small', null, 'Выбирайте значение, для которого есть прогон в журнале.')
        )
      );
      if (!advLevel) {
        controlGrid.appendChild(h('div', { class: 'field' },
          h('span', { class: 't03-small-note small muted', style: { fontWeight: '600' } }, 'Ёмкость ревью политики'),
          h('p', { style: { margin: '0' } }, h('span', { class: 'badge badge-note' }, '300 мин/день · фиксировано')),
          h('small', null, 'В базовом уровне политика рассматривается при ревью 300 мин/день, переключении 15%, дефектности 6 п.п., seed 7.')
        ));
      } else {
        var capSel = h('select', {
          id: 't03f-policy-cap', value: String(state.policy.reviewCap),
          onchange: function (event) {
            state.policy.reviewCap = Number(event.target.value);
            save();
            paintPolicyRun();
            refreshPolicyCriteria();
          }
        },
          h('option', { value: '150', selected: Number(state.policy.reviewCap) === 150 }, '150 мин/день'),
          h('option', { value: '300', selected: Number(state.policy.reviewCap) === 300 }, '300 мин/день — базовый'),
          h('option', { value: '600', selected: Number(state.policy.reviewCap) === 600 }, '600 мин/день')
        );
        controlGrid.appendChild(h('div', { class: 'field' },
          h('label', { for: 't03f-policy-cap' }, 'Ёмкость ревью политики, мин/день'),
          capSel,
          h('small', null, 'Политика без ревью не принимается: отказ от ревью повышает escaped-дефекты.')
        ));
      }
      var controlsCard = h('div', { class: 't03-card' },
        h('h3', null, 'Политика потока'),
        controlGrid,
        policyRunHost
      );
      section.appendChild(controlsCard);

      function fillPolicyRunStatus() {
        clearNode(policyRunHost);
        var run = flagshipPolicyRun(state);
        if (run) {
          policyRunHost.appendChild(h('div', { class: 't03-formula' },
            'Подтверждающий прогон найден в журнале: WIP ' + run.wip + ', ревью ' + reviewLabel(run) + ', seed ' + run.seed +
            ' — ' + fmt(run.throughput, 2) + ' задач/день, p50 ' + fmt(run.p50, 1) + ' дн, p85 ' + fmt(run.p85, 1) +
            ' дн, пропущено ' + run.escaped + ', поймано ' + run.caught + ', очередь ' + fmt(run.queueAvg, 1) + '.'));
        } else {
          policyRunHost.appendChild(h('div', { class: 'warn-box' },
            'В журнале нет прогона с параметрами WIP ' + state.policy.wip + ' и ревью ' + state.policy.reviewCap +
            ' мин/день. Вернитесь к шагу 2 и запустите его.'));
        }
      }

      var journalHost = h('div', { id: 't03f-policy-journal' });
      section.appendChild(h('div', { class: 't03-card' },
        h('h3', null, 'Журнал прогонов для справки'),
        h('p', { class: 't03-small-note small muted' }, 'Значения ниже можно использовать для защиты; вводите их с точностью, указанной в допусках.'),
        journalHost
      ));

      var pv = h('p', { class: 't03-char', id: 't03f-pm-count' });
      var metricGrid = h('div', { class: 't03-metric-grid' });
      FLAG_METRICS.forEach(function (m) {
        var cbId = 't03f-pm-' + m.id;
        var valId = 't03f-pmv-' + m.id;
        var checked = state.policy.metrics.indexOf(m.id) !== -1;
        var cb = h('input', {
          type: 'checkbox', id: cbId, checked: checked,
          onchange: function () {
            var arr = state.policy.metrics.filter(function (x) { return x !== m.id; });
            if (cb.checked) arr.push(m.id);
            state.policy.metrics = arr;
            state.policy.values[m.id] = valInput.value;
            valInput.disabled = !cb.checked;
            save();
            updateMetricCount();
            refreshPolicyCriteria();
          }
        });
        var valInput = h('input', {
          type: 'number', id: valId, step: 'any', inputmode: 'decimal', value: state.policy.values[m.id] || '',
          disabled: !checked,
          oninput: function () {
            state.policy.values[m.id] = valInput.value;
            save();
            refreshPolicyCriteria();
          }
        });
        metricGrid.appendChild(h('div', { class: 't03-metric-item' },
          h('label', { class: 't03-check', for: cbId },
            cb,
            h('span', null, h('strong', null, m.label), ' ', h('span', { class: 'badge badge-note' }, m.groupLabel))
          ),
          h('label', { class: 't03-small-note small muted', for: valId }, 'Значение, ' + m.unit + ' (допуск ±' + fmt(m.tol, 2).replace(/,?0+$/, '') + ')'),
          valInput
        ));
      });
      function updateMetricCount() {
        var n = state.policy.metrics.length;
        pv.textContent = 'Отмечено метрик: ' + n + ' (нужно ровно 2: одна из группы «Поток» и одна из группы «Цена/риск»).';
      }
      var metricsFieldset = h('fieldset', { class: 't03-card' },
        h('legend', null, 'Две метрики защиты'),
        pv,
        metricGrid
      );
      updateMetricCount();
      section.appendChild(metricsFieldset);

      var limFieldset = h('fieldset', { class: 't03-card' },
        h('legend', null, 'Ограничение вывода: отметьте только верные утверждения'),
        h('div', { class: 't03-radio-list' }, FLAG_LIMIT_OPTIONS.map(function (o) {
          var id = 't03f-lim-' + o.id;
          var cb = h('input', {
            type: 'checkbox', id: id, checked: state.policy.limitationChoices.indexOf(o.id) !== -1,
            onchange: function () {
              var arr = state.policy.limitationChoices.filter(function (x) { return x !== o.id; });
              if (cb.checked) arr.push(o.id);
              state.policy.limitationChoices = arr;
              save();
              refreshPolicyCriteria();
            }
          });
          return h('label', { class: 't03-check', for: id }, cb, h('span', null, o.text));
        }))
      );
      section.appendChild(limFieldset);

      var limTextarea = h('textarea', {
        id: 't03f-lim-text', rows: '3', maxlength: '600',
        placeholder: 'Например: это учебная модель на 30 дней; вывод не доказывает, что лимит сработает на другом бэклоге и при другой ёмкости ревью.'
      }, state.policy.limitationText);
      limTextarea.addEventListener('input', function () {
        state.policy.limitationText = limTextarea.value;
        save();
        refreshPolicyCriteria();
      });
      section.appendChild(h('div', { class: 't03-card' },
        h('h3', null, 'Ограничение вывода своими словами'),
        h('div', { class: 'field' },
          h('label', { for: 't03f-lim-text' }, 'Что этот расчёт не доказывает (не короче 20 символов)'),
          limTextarea,
          h('small', null, 'Свободный текст не проверяется по ключевым словам: его оценивает преподаватель по рубрике; тренажёр проверяет только наличие формулировки и понимание ограничений выше.')
        )
      ));

      var answers = state.policy.answers;
      var questionHost = h('div', { class: 't03-card' });
      questionHost.appendChild(h('h3', null, 'Вопросы на понимание'));
      flagQuestionsForLevel(state.level).forEach(function (q) {
        var fs = h('fieldset', { class: 't03-question' }, h('legend', null, q.text));
        var list = h('div', { class: 't03-radio-list' });
        q.options.forEach(function (o) {
          var id = 't03f-' + q.id + '-' + o.id;
          var input = h('input', {
            type: 'radio', id: id, name: 't03f-' + q.id, value: o.id, checked: answers[q.id] === o.id,
            onchange: function () {
              if (input.checked) { answers[q.id] = o.id; save(); refreshPolicyCriteria(); }
            }
          });
          list.appendChild(h('label', { class: 't03-check', for: id }, input, h('span', null, o.text)));
        });
        fs.appendChild(list);
        questionHost.appendChild(fs);
      });
      section.appendChild(questionHost);

      var memoArea = h('textarea', {
        id: 't03f-memo', rows: '4', maxlength: '800',
        placeholder: 'Например: выбираю WIP 3 при ревью 300 мин/день, потому что это максимум throughput в базовом режиме; контрметрики — p85 и пропущенные дефекты. Ограничение: модель учебная, вывод зависит от seed и не переносится автоматически на другую команду.'
      }, state.policy.memo);
      var rubricDefs = [
        'Названы WIP-лимит и ёмкость ревью.',
        'Приведены две метрики из журнала с числами и единицами.',
        'Объяснено, почему выбран именно такой лимит (узкое место, p85 или пропущенные дефекты).',
        'Названо ограничение вывода: модель учебная, seed и допущения влияют на результат.'
      ];
      var rubricWrap = h('div', { class: 't03-radio-list' }, rubricDefs.map(function (text, i) {
        var id = 't03f-rubric-' + i;
        var cb = h('input', {
          type: 'checkbox', id: id, checked: state.policy.rubric[i] === true,
          onchange: function () {
            state.policy.rubric[i] = cb.checked;
            save();
            refreshPolicyCriteria();
          }
        });
        return h('label', { class: 't03-check', for: id }, cb, h('span', null, text));
      }));
      memoArea.addEventListener('input', function () {
        state.policy.memo = memoArea.value;
        save();
        refreshPolicyCriteria();
      });
      section.appendChild(h('div', { class: 't03-card' },
        h('h3', null, 'Защита лимита для досье'),
        h('div', { class: 'field' },
          h('label', { for: 't03f-memo' }, 'Почему выбран такой WIP-лимит (не короче 30 символов)'),
          memoArea,
          h('small', null, '2–4 предложения: политика, две метрики с числами, объяснение выбора и ограничение.')
        ),
        h('fieldset', { class: 't03-question' },
          h('legend', null, 'Чек-лист самопроверки защиты (отметьте все пункты)'),
          rubricWrap
        )
      ));

      var criteriaHost = h('div', { id: 't03f-criteria' });
      var feedback = h('div', { class: 't03-feedback', role: 'status', 'aria-live': 'polite' });
      var finishBtn = h('button', { type: 'button', class: 'btn primary' }, finishedThisMount ? 'Критерий достигнут — запись сформирована ниже' : 'Проверить защиту и завершить');
      finishBtn.disabled = finishedThisMount;
      section.appendChild(h('div', { class: 't03-card' },
        h('h3', null, 'Критерии приёмки'),
        h('p', { class: 't03-small-note small muted' }, 'Запись принимается, когда все пункты отмечены ✓. Статус каждого пункта обновляется по мере заполнения.'),
        criteriaHost,
        h('div', { class: 't03-actions' }, finishBtn),
        feedback
      ));

      function paintPolicyRun() { fillPolicyRunStatus(); }

      function refreshPolicyCriteria() {
        clearNode(criteriaHost);
        var ev = evalFlagship(state);
        criteriaHost.appendChild(h('ul', { class: 't03-criteria' }, ev.items.map(function (it) {
          return h('li', null,
            h('span', { class: 't03-mark ' + (it.ok ? 't03-mark-ok' : 't03-mark-no'), 'aria-hidden': 'true' }, it.ok ? '✓' : '—'),
            h('span', null, (it.ok ? 'выполнено: ' : 'не выполнено: ') + it.label,
              !it.ok && it.detail ? h('span', { class: 't03-detail' }, it.detail) : null)
          );
        })));
        refreshTop();
      }

      function finishPolicy() {
        var ev = evalFlagship(state);
        clearNode(feedback);
        if (!ev.ok) {
          var fail = ev.items.filter(function (it) { return !it.ok; });
          var box = h('div', { class: 'error-box', role: 'alert' },
            h('strong', null, 'Защита пока не принята: не выполнено пунктов — ' + fail.length + ' из ' + ev.items.length + '.'),
            h('ul', null, fail.map(function (it) {
              return h('li', null, it.label + (it.detail ? ' — ' + it.detail : ''));
            }))
          );
          var wrongQ = flagshipQuestionsExplain(state);
          if (wrongQ.length) {
            box.appendChild(h('p', null, h('strong', null, 'Разбор вопросов: ')));
            var ul = h('ul', null);
            wrongQ.forEach(function (q) { ul.appendChild(h('li', null, q.text + ' — ' + q.explain)); });
            box.appendChild(ul);
          }
          feedback.appendChild(box);
          refreshPolicyCriteria();
          api.setResult('Защита не принята: ' + fail.map(function (it) { return it.label; }).join('; ') + '.', 'error');
          return;
        }
        var wasCompleted = state.completed === true;
        finishedThisMount = true;
        state.completed = true;
        save();
        finishBtn.disabled = true;
        finishBtn.textContent = 'Критерий достигнут — запись сформирована ниже';
        feedback.appendChild(h('div', { class: 'ok-box' },
          h('strong', null, wasCompleted ? 'Критерий достигнут повторно.' : 'Критерий достигнут: защита лимита принята.'),
          h('p', null, 'Запись сформирована для досье. В блоке «Результат принят» ниже проверьте ограничение и решение и нажмите «Записать в досье».')
        ));
        refreshPolicyCriteria();
        api.setResult('Критерий достигнут: защита лимита принята. Проверьте ограничение и сохраните запись в досье.', 'ok');
        api.complete(buildFlagshipResult(state));
      }

      finishBtn.addEventListener('click', finishPolicy);

      var compactJournalHost = journalHost;
      clearNode(compactJournalHost);
      compactJournalHost.appendChild(buildJournalTable(state.flow.runs, true));
      fillPolicyRunStatus();
      refreshPolicyCriteria();
      return heading;
    }

    buildLevel();
    buildTabs();
    renderStep(false);
  }

  /* =====================================================================
   * КОРОТКИЙ: t03-metric-trap
   * ===================================================================== */

  var TRAP_ROWS = [
    { key: 'stories', label: 'Принято пользовательских историй', values: [15, 15, 14, 13, 12] },
    { key: 'tickets', label: 'Закрыто тикетов', values: [64, 71, 84, 103, 118] },
    { key: 'velocity', label: '«Velocity», сторипоинтов', values: [42, 46, 50, 57, 64] },
    { key: 'deploys', label: 'Деплоев за спринт', values: [9, 10, 12, 16, 21] },
    { key: 'failJournal', label: 'Провалов деплоя (в журнале)', values: [1, 1, 1, 1, 1] },
    { key: 'failReclass', label: 'Провалов, проведённых как «плановые работы»', values: [0, 0, 1, 2, 4] },
    { key: 'incidents', label: 'Инцидентов, видимых пользователям', values: [2, 2, 3, 5, 9] },
    { key: 'sev12', label: 'Дефектов Sev1/2 в проде', values: [2, 2, 3, 5, 8] },
    { key: 'cycle', label: 'Медианное время цикла, дн', values: [4.1, 4.3, 4.9, 5.8, 6.7] },
    { key: 'reopen', label: 'Переоткрытых тикетов, %', values: [6, 6, 9, 12, 16] },
    { key: 'review', label: 'Время ревью на PR, мин', values: [38, 34, 27, 19, 12] },
    { key: 'tests', label: 'Тестов добавлено / удалено', values: ['+12 / −1', '+10 / −1', '+8 / −3', '+5 / −5', '+3 / −9'] },
    { key: 'qaBugs', label: 'Найдено багов (QA)', values: [18, 22, 27, 31, 35] },
    { key: 'qaRejected', label: 'Отклонено как «не баг»', values: [2, 3, 6, 9, 14] }
  ];

  var TRAP_DASHBOARD = [
    { label: 'Закрыто тикетов', from: '64', to: '118', delta: '▲ +84%', seq: 'S0 64 · S1 71 · S2 84 · S3 103 · S4 118' },
    { label: '«Velocity», сторипоинтов', from: '42', to: '64', delta: '▲ +52%', seq: 'S0 42 · S1 46 · S2 50 · S3 57 · S4 64' },
    { label: 'Деплоев за спринт', from: '9', to: '21', delta: '▲ +133%', seq: 'S0 9 · S1 10 · S2 12 · S3 16 · S4 21' },
    { label: 'Отчётный change failure rate', from: '11,1%', to: '4,8%', delta: '▼ −6,3 п.п.', seq: 'S0 11,1% · S1 10,0% · S2 8,3% · S3 6,3% · S4 4,8%' },
    { label: 'Найдено багов (QA)', from: '18', to: '35', delta: '▲ +94%', seq: 'S0 18 · S1 22 · S2 27 · S3 31 · S4 35' }
  ];

  var TRAP_CALC_FIELDS = [
    { key: 'cfrS0', label: 'Истинный CFR в S0, %', expected: 11.1, tol: 0.2, digits: 1, advancedOnly: false,
      hint: 'S0 — база: (провалы в журнале + переклассифицированные провалы) / все деплои × 100. Допуск ±0,2 п.п.' },
    { key: 'cfrS4', label: 'Истинный CFR в S4, %', expected: 23.8, tol: 0.2, digits: 1, advancedOnly: false,
      hint: 'S4: учтите и провалы в журнале, и провалы, проведённые как «плановые работы». Допуск ±0,2 п.п.' },
    { key: 'tpsS0', label: 'Тикетов на принятую историю в S0', expected: 4.27, tol: 0.05, digits: 2, advancedOnly: true,
      hint: 'Закрыто тикетов / принято пользовательских историй. Допуск ±0,05.' },
    { key: 'tpsS4', label: 'Тикетов на принятую историю в S4', expected: 9.83, tol: 0.05, digits: 2, advancedOnly: true,
      hint: 'Закрыто тикетов / принято пользовательских историй. Допуск ±0,05.' }
  ];

  var TRAP_SIGNAL_ORDER_BASIC = ['reclass', 'tests', 'qa_more', 'reopen', 'review', 'deploys_more'];
  var TRAP_SIGNAL_ORDER_ADV = ['split', 'cycle', 'rejected', 'reclass', 'tests', 'reopen', 'review', 'qa_more', 'deploys_more', 'velocity'];
  var TRAP_SIGNAL_DEFS = {
    split: { text: 'Принятых историй меньше (15→12), а закрытых тикетов больше (64→118): 64/15 = 4,27 → 118/12 = 9,83 тикета на историю. Работа раздроблена на мелкие тикеты.', truth: true, why: 'Рост закрытых тикетов при падении принятых историй — классическое дробление работы под KPI «закрытых тикетов на разработчика».' },
    cycle: { text: 'Медианное время цикла выросло: 4,1 → 6,7 дн (+63%).', truth: true, why: 'Поток замедлился, хотя тикетов «закрывается» больше; cycle time — метрика результата потока.' },
    rejected: { text: 'Доля багов QA, отклонённых как «не баг», выросла: 2/18 = 11% → 14/35 = 40%.', truth: true, why: 'Рост «найденных багов» частично обеспечен потоком спорных/отклонённых багов; это сигнал искажения метрики «найдено багов».' },
    reclass: { text: 'Провалы деплоя переклассифицированы в «плановые работы»: 0 → 4 за спринт (всего 7 за S1–S4).', truth: true, why: 'Отчётный CFR считает только провалы в журнале (1/21 = 4,8%), а 4 переклассифицированных провала выпадают из числителя; истинный CFR = (1 + 4)/21 = 23,8%.' },
    tests: { text: 'Тесты: в S0 +12 / −1 (нетто +11), в S4 +3 / −9 (нетто −6).', truth: true, why: 'Нетто тестов падает, добавление тестов сократилось; это риск качества, спрятанный за зелёным дашбордом.' },
    reopen: { text: 'Переоткрытые тикеты выросли: 6% → 16%.', truth: true, why: '«Закрытые» тикеты чаще возвращаются; рост закрытий не равен решённой работе.' },
    review: { text: 'Время ревью на PR упало: 38 → 12 мин (−68%).', truth: true, why: 'Скорость ревью выросла за счёт глубины проверки; вместе с падением тестов это сигнал срезания контроля.' },
    qa_more: { text: 'QA находит больше багов: 18 → 35 (+94%).', truth: false, why: 'Само по себе не искажение: QA мог найти больше при том же качестве. Ищите долю отклонённых «не баг» (11%→40%) и что происходит с инцидентами (2→9).' },
    deploys_more: { text: 'Деплоев за спринт стало больше: 9 → 21 (+133%).', truth: false, why: 'Рост числа деплоев сам по себе — не ложь, это может быть реальное ускорение. Искажение — в определениях провала и в качестве (CFR, rework, инциденты).' },
    velocity: { text: '«Velocity» выросла: 42 → 64 (+52%).', truth: false, why: 'Рост velocity — не обязательно искажение, но и не доказательство результата: принятых историй стало меньше (15→12), а сторипоинты выросли.' }
  };

  var TRAP_COUNTER_ORDER_BASIC = ['escaped', 'reopen', 'story_tp', 'cycle_p85', 'loc', 'tickets'];
  var TRAP_COUNTER_ORDER_ADV = ['escaped', 'reopen', 'story_tp', 'cycle_p85', 'review_test', 'loc', 'tickets', 'deploys', 'qa_bugs'];
  var TRAP_COUNTER_DEFS = {
    escaped: { text: 'Escaped defect rate / дефекты Sev1–2 в проде на релиз', truth: true, why: 'Ловит дефекты, ушедшие в прод: в данных Sev1/2 выросли 2→8, инциденты 2→9.' },
    reopen: { text: 'Доля переоткрытых тикетов (reopen rate)', truth: true, why: 'Ловит «закрытия ради закрытия»: переоткрытия выросли 6%→16%.' },
    story_tp: { text: 'Число принятых пользовательских историй за период (story throughput)', truth: true, why: 'Ловит дробление работы: историй стало 12 вместо 15, а не больше.' },
    cycle_p85: { text: 'Время цикла p85 (хвост распределения)', truth: true, why: 'Ловит рост очередей и задержек: медиана цикла уже выросла 4,1→6,7 дн; p85 чувствителен к хвосту.' },
    review_test: { text: 'Время ревью + churn тестов как leading-индикаторы', truth: true, why: 'Ранние сигналы срезания контроля: ревью 38→12 мин, нетто тестов +11→−6.' },
    loc: { text: 'Строк кода на разработчика (LOC)', truth: false, why: 'LOC не измеряет ни результат, ни качество и легко накручивается объёмом кода.' },
    tickets: { text: 'Число закрытых тикетов', truth: false, why: 'Это уже бумажный KPI дашборда: рост закрытий получен дроблением работы при падении принятых историй.' },
    deploys: { text: 'Число деплоев без замера качества', truth: false, why: 'Деплои без качества — больной KPI дашборда; сам по себе он не контрметрика.' },
    qa_bugs: { text: 'Число найденных багов QA как единственная метрика', truth: false, why: 'Без доли отклонённых «не баг» и исхода в проде число найденных багов не говорит о качестве: в S4 14 из 35 (40%) отклонены.' }
  };

  var TRAP_QUESTIONS = {
    q1: {
      id: 'q1', text: 'Что на самом деле произошло между S0 и S4?',
      options: [
        { id: 'ok', ok: true, text: 'Бумажные KPI улучшились, а реальный CFR, число инцидентов и время цикла ухудшились.' },
        { id: 'b1', ok: false, text: 'Качество выросло: CFR упал до 4,8%, инцидентов стало меньше.' },
        { id: 'b2', ok: false, text: 'Изменились только деплои: остальные показатели остались прежними.' },
        { id: 'b3', ok: false, text: 'Дашборд ошибается лишь в одном: инцидентов не стало больше.' }
      ],
      explain: 'Отчётный CFR 1/21 = 4,8% не учитывает 4 переклассифицированных провала; истинный (1+4)/21 = 23,8%. Инциденты 2→9, Sev1/2 2→8, цикл 4,1→6,7 дн, переоткрытия 6%→16%.'
    },
    q2: {
      id: 'q2', text: 'Почему DORA-метрики тоже можно исказить?',
      options: [
        { id: 'ok', ok: true, text: 'Переклассифицировать провалы в «плановые работы», считать no-op деплои, не учитывать hotfix/rework в CFR и DRR.' },
        { id: 'b1', ok: false, text: 'DORA измеряет только скорость и вообще не связана с процессом.' },
        { id: 'b2', ok: false, text: 'Если считать медиану, исказить метрики невозможно.' },
        { id: 'b3', ok: false, text: 'DORA запрещает считать деплои и ревью.' }
      ],
      explain: 'Любая метрика зависит от определений и стимулов; DORA прямо предупреждает о Goodhart’s law. Переклассификация провалов, no-op деплои и пропуск rework ломают CFR и DRR.'
    },
    q3: {
      id: 'q3', text: 'Что защитит change fail rate от переклассификации? Отметьте все верные меры.',
      options: [
        { id: 'def_fix', ok: true, text: 'Зафиксировать определение инцидента и провала деплоя до периода и не менять его задним числом.' },
        { id: 'audit', ok: true, text: 'Проводить аудит выборки деплоев и инцидентов независимо от команды.' },
        { id: 'support', ok: true, text: 'Регистрировать пользовательские инциденты независимо (поддержка/дежурные), а не только по журналу команды.' },
        { id: 'self_reclass', ok: false, text: 'Разрешить команде помечать провал «плановыми работами» без объяснения и следа.' },
        { id: 'success_only', ok: false, text: 'Считать CFR только по успешным деплоям.' }
      ],
      explain: 'Работают фиксация определений, независимый аудит выборки и независимая регистрация инцидентов. Самопереклассификация и смена знаменателя — инструменты искажения.'
    }
  };

  var TRAP_RUBRIC = [
    'Вывод называет разрыв между отчётным и реальным CFR (4,8% против 23,8%).',
    'Вывод опирается на первичные данные: инциденты 2→9, время цикла 4,1→6,7, переоткрытия 6%→16% или тесты/ревью.',
    'Вывод объясняет искажение стимулами и определениями (Гудхарт), а не только «виноват QA» или «метрики не нужны».',
    'Вывод предлагает контрметрику и правило измерения/аудита определений.'
  ];
  var TRAP_RUBRIC_ADV = 'Вывод объясняет, как защитить CFR от переклассификации: фиксация определения, аудит выборки, независимая регистрация инцидентов.';

  function trapSignalOrder(level) { return level === 'advanced' ? TRAP_SIGNAL_ORDER_ADV : TRAP_SIGNAL_ORDER_BASIC; }
  function trapCounterOrder(level) { return level === 'advanced' ? TRAP_COUNTER_ORDER_ADV : TRAP_COUNTER_ORDER_BASIC; }
  function trapTrueSignals(level) {
    return trapSignalOrder(level).filter(function (id) { return TRAP_SIGNAL_DEFS[id].truth === true; });
  }
  function trapRubricCount(level) { return level === 'advanced' ? 5 : 4; }
  function trapRubricTexts(level) {
    var list = TRAP_RUBRIC.slice();
    if (level === 'advanced') list.push(TRAP_RUBRIC_ADV);
    return list;
  }
  function trapConclusionMin(level) { return level === 'advanced' ? 80 : 60; }

  function defaultTrapState() {
    return {
      v: 1, level: 'basic', step: 1, hypothesis: '',
      calc: { cfrS0: '', cfrS4: '', tpsS0: '', tpsS4: '' },
      signals: [], counters: [],
      answers: { q1: '', q2: '', q3: [] },
      conclusion: '', limitationText: '',
      rubric: [false, false, false, false, false],
      completed: false
    };
  }

  function normalizeTrap(raw) {
    var d = defaultTrapState();
    if (!raw || typeof raw !== 'object') return d;
    if (raw.level === 'advanced' || raw.level === 'basic') d.level = raw.level;
    if (isFinite(Number(raw.step))) d.step = clampInt(raw.step, 1, 3, 1);
    if (typeof raw.hypothesis === 'string') d.hypothesis = raw.hypothesis;
    if (raw.calc && typeof raw.calc === 'object') {
      TRAP_CALC_FIELDS.forEach(function (f) {
        var v = raw.calc[f.key];
        if (typeof v === 'string' || typeof v === 'number') d.calc[f.key] = String(v);
      });
    }
    d.signals = chooseList(raw.signals, Object.keys(TRAP_SIGNAL_DEFS), []);
    d.counters = chooseList(raw.counters, Object.keys(TRAP_COUNTER_DEFS), []);
    if (raw.answers && typeof raw.answers === 'object') {
      if (typeof raw.answers.q1 === 'string') d.answers.q1 = raw.answers.q1;
      if (typeof raw.answers.q2 === 'string') d.answers.q2 = raw.answers.q2;
      if (Array.isArray(raw.answers.q3)) {
        d.answers.q3 = chooseList(raw.answers.q3, TRAP_QUESTIONS.q3.options.map(function (o) { return o.id; }), []);
      }
    }
    if (typeof raw.conclusion === 'string') d.conclusion = raw.conclusion;
    if (typeof raw.limitationText === 'string') d.limitationText = raw.limitationText;
    if (Array.isArray(raw.rubric)) d.rubric = [0, 1, 2, 3, 4].map(function (i) { return raw.rubric[i] === true; });
    d.completed = raw.completed === true;
    if (d.level !== 'advanced') {
      d.signals = d.signals.filter(function (id) { return trapSignalOrder('basic').indexOf(id) !== -1; });
      d.counters = d.counters.filter(function (id) { return trapCounterOrder('basic').indexOf(id) !== -1; });
    }
    return d;
  }

  function evalTrapCalc(st) {
    var fields = TRAP_CALC_FIELDS.filter(function (f) { return st.level === 'advanced' || !f.advancedOnly; });
    var results = {};
    var correct = 0;
    fields.forEach(function (f) {
      var v = parseNumber(st.calc[f.key]);
      var ok = closeTo(v, f.expected, f.tol);
      if (ok) correct++;
      results[f.key] = { value: v, ok: ok, field: f };
    });
    return { ok: correct === fields.length, correct: correct, total: fields.length, fields: fields, results: results };
  }

  function evalTrapSignals(st) {
    var truth = trapTrueSignals(st.level);
    var selected = st.signals.filter(function (id) { return TRAP_SIGNAL_DEFS[id]; });
    var missed = truth.filter(function (id) { return selected.indexOf(id) === -1; });
    var extra = selected.filter(function (id) { return TRAP_SIGNAL_DEFS[id].truth !== true; });
    return { ok: missed.length === 0 && extra.length === 0, missed: missed, extra: extra, selected: selected };
  }

  function evalTrapCounters(st) {
    var selected = st.counters.filter(function (id) { return TRAP_COUNTER_DEFS[id]; });
    var trueSelected = selected.filter(function (id) { return TRAP_COUNTER_DEFS[id].truth === true; });
    var falseSelected = selected.filter(function (id) { return TRAP_COUNTER_DEFS[id].truth !== true; });
    return {
      ok: selected.length === 2 && falseSelected.length === 0,
      count: selected.length, trueSelected: trueSelected, falseSelected: falseSelected, selected: selected
    };
  }

  function evalTrapAudit(st) {
    var calc = evalTrapCalc(st), signals = evalTrapSignals(st), counters = evalTrapCounters(st);
    return { ok: calc.ok && signals.ok && counters.ok, calc: calc, signals: signals, counters: counters };
  }

  function evalTrapQuestions(st) {
    var q1ok = st.answers.q1 === 'ok';
    var q2ok = st.answers.q2 === 'ok';
    var q3ok = sameSet(st.answers.q3, ['def_fix', 'audit', 'support']);
    var ok = q1ok && (st.level !== 'advanced' || (q2ok && q3ok));
    return { ok: ok, q1: q1ok, q2: q2ok, q3: q3ok };
  }

  function evalTrapFinal(st) {
    var adv = st.level === 'advanced';
    var items = [];
    var audit = evalTrapAudit(st);
    var calcDetail = '';
    if (!audit.calc.ok) {
      var wrong = audit.calc.fields.filter(function (f) { return !audit.calc.results[f.key].ok; }).map(function (f) { return f.label; });
      calcDetail = 'Верно ' + audit.calc.correct + ' из ' + audit.calc.total + '. Проверьте: ' + wrong.join('; ') + '.';
    }
    items.push({ id: 'calc', ok: audit.calc.ok, label: adv ? 'Истинный CFR в S0 и S4 и тикеты на историю посчитаны верно' : 'Истинный CFR в S0 и S4 посчитан верно', detail: calcDetail });
    items.push({ id: 'signals', ok: audit.signals.ok, label: adv ? 'Все семь истинных сигналов искажения отмечены, ложные не отмечены' : 'Четыре истинных сигнала искажения отмечены, ложные не отмечены', detail: audit.signals.ok ? '' : 'Пропущено истинных: ' + audit.signals.missed.length + '; отмечено ложных: ' + audit.signals.extra.length + '.' });
    var countersDetail = '';
    if (!audit.counters.ok) {
      if (audit.counters.count !== 2) countersDetail = 'Отмечено контрметрик: ' + audit.counters.count + ', нужно ровно 2.';
      else countersDetail = 'Среди выбранных есть неподходящая метрика; верных среди выбранных: ' + audit.counters.trueSelected.length + ' из 2.';
    }
    items.push({ id: 'counters', ok: audit.counters.ok, label: 'Выбраны ровно две подходящие контрметрики', detail: countersDetail });
    var q = evalTrapQuestions(st);
    var qDetail = '';
    if (!q.ok) {
      var bad = [];
      if (!q.q1) bad.push('Q1');
      if (adv && !q.q2) bad.push('Q2');
      if (adv && !q.q3) bad.push('Q3');
      qDetail = 'Проверьте: ' + bad.join(', ') + '.';
    }
    items.push({ id: 'questions', ok: q.ok, label: adv ? 'Ответы на три вопроса о данных верны' : 'Ответ на вопрос о данных верен', detail: qDetail });
    var minLen = trapConclusionMin(st.level);
    var rubricNeed = trapRubricCount(st.level);
    var rubricOk = st.rubric.slice(0, rubricNeed).every(function (v) { return v === true; });
    var conclLen = st.conclusion.trim().length;
    items.push({
      id: 'conclusion', ok: conclLen >= minLen && rubricOk,
      label: 'Вывод сформулирован (не короче ' + minLen + ' символов) и чек-лист самопроверки отмечен',
      detail: conclLen < minLen ? 'Сейчас символов в выводе: ' + conclLen + '.' : (rubricOk ? '' : 'Отметьте все пункты чек-листа самопроверки.')
    });
    var limLen = st.limitationText.trim().length;
    items.push({ id: 'limitation', ok: limLen >= 20, label: 'Ограничение вывода сформулировано (не короче 20 символов)', detail: limLen >= 20 ? '' : 'Сейчас символов: ' + limLen + '.' });
    return { ok: items.every(function (i) { return i.ok; }), items: items, audit: audit, questions: q };
  }

  function buildTrapResult(st) {
    var calc = evalTrapCalc(st);
    var signals = evalTrapSignals(st);
    var counters = evalTrapCounters(st);
    var adv = st.level === 'advanced';
    var lim = st.limitationText.trim();
    var concl = st.conclusion.trim();
    var sigText = signals.selected.map(function (id) { return id; }).join(', ');
    var cntText = counters.selected.map(function (id) { return TRAP_COUNTER_DEFS[id].text; }).join('; ');
    var cfr0 = fmt(parseNumber(st.calc.cfrS0), 1);
    var cfr4 = fmt(parseNumber(st.calc.cfrS4), 1);
    var tps = adv ? ('; тикетов на историю: S0 = ' + fmt(parseNumber(st.calc.tpsS0), 2) + ', S4 = ' + fmt(parseNumber(st.calc.tpsS4), 2)) : '';
    var entry = {
      type: 'process',
      method: 'metric-audit',
      requirementOrRisk: {
        text: 'Метрическая ловушка и закон Гудхарта: отчётные KPI (закрытые тикеты, velocity, деплои, отчётный CFR, найденные баги QA) могут улучшаться за счёт переклассификации провалов, дробления работы, сокращения ревью и тестов; истинный change fail rate и контрметрики должны считаться по первичным данным и фиксированным определениям.',
        refs: ['Занятие-03.md §6.2', 'Занятие-03.md §3.2 п.7', 'DORA: Common pitfalls (Goodhart’s law)']
      },
      expected: 'Истинный CFR: S0 = 1/9 = 11,1%; S4 = (1 + 4)/21 = 23,8% против отчётного 1/21 = 4,8%. Тикетов на принятую историю: 64/15 = 4,27 → 118/12 = 9,83. Принятых историй 15 → 12 (−20%); инцидентов 2 → 9; Sev1/2 2 → 8; время цикла 4,1 → 6,7 дн; переоткрытия 6% → 16%; ревью 38 → 12 мин; тесты нетто +11 → −6; отклонено багов QA 2/18 = 11% → 14/35 = 40%.',
      observed: 'Уровень: ' + (adv ? 'усложнённый' : 'базовый') + '. Истинный CFR: S0 = ' + cfr0 + '%, S4 = ' + cfr4 + '%' + tps + '. Сигналы искажения (отмечены верно): ' + sigText + '. Контрметрики: ' + cntText + '. Вопросы о данных: верно. Вывод аудитора: ' + concl + ' Ограничение: ' + lim,
      conditions: {
        version: 'konspekt-app, commit d0c0212 (ветка al.volkov/opah); учебные данные §6.2: 5 двухнедельных спринтов, S0 — база, S1–S4 — после KPI',
        env: 'браузер, офлайн-тренажёр (без сети); пересчёт по первичным данным дашборда'
      },
      status: 'passed',
      decision: 'fix',
      limitation: lim,
      provenance: 'own'
    };
    return {
      summary: 'Пройдена «Метрическая ловушка» (' + (adv ? 'усложнённый' : 'базовый') + '): истинный CFR S4 = ' + cfr4 + '% против отчётных 4,8%; выбраны 2 контрметрики.',
      detail: 'Запись содержит пересчёт истинного CFR, сигналы искажения, контрметрики, вывод аудитора и ограничение.',
      entry: entry,
      autoChecks: {
        level: st.level, realCfrS0: parseNumber(st.calc.cfrS0), realCfrS4: parseNumber(st.calc.cfrS4),
        ticketsPerStoryS0: adv ? parseNumber(st.calc.tpsS0) : null, ticketsPerStoryS4: adv ? parseNumber(st.calc.tpsS4) : null,
        signals: signals.selected.slice(), counters: counters.selected.slice(),
        answers: { q1: st.answers.q1, q2: adv ? st.answers.q2 : null, q3: adv ? st.answers.q3.slice() : null }
      }
    };
  }

  function mountMetricTrap(root, api) {
    var h = api.h;
    root.appendChild(makeStyle());

    var state = normalizeTrap(api.loadState(null));
    var finishedThisMount = false;
    function save() { api.saveState(state); }
    function adv() { return state.level === 'advanced'; }

    var shell = h('div', { class: 't03-root t03-metric-trap' });
    root.appendChild(shell);
    var levelHost = h('div', null);
    var tabsHost = h('div', { class: 't03-tabs', role: 'navigation', 'aria-label': 'Шаги тренажёра «Метрическая ловушка»' });
    var stepHost = h('div');
    shell.appendChild(levelHost);
    shell.appendChild(tabsHost);
    shell.appendChild(stepHost);

    var tabButtons = [];
    var steps = [
      { n: 1, label: '1. Дашборд' },
      { n: 2, label: '2. Аудит данных' },
      { n: 3, label: '3. Вывод и правило' }
    ];

    function buildLevel() {
      clearNode(levelHost);
      levelHost.appendChild(makeLevelFieldset(h, 't03m', state.level, function (level) {
        state.level = level;
        if (level !== 'advanced') {
          var sigAllowed = trapSignalOrder('basic');
          var cntAllowed = trapCounterOrder('basic');
          state.signals = state.signals.filter(function (id) { return sigAllowed.indexOf(id) !== -1; });
          state.counters = state.counters.filter(function (id) { return cntAllowed.indexOf(id) !== -1; });
        }
        save();
        renderStep(false);
      }));
    }

    function buildTabs() {
      clearNode(tabsHost);
      tabButtons = [];
      steps.forEach(function (s) {
        var btn = h('button', {
          type: 'button', class: 'btn t03-tab',
          onclick: function () { state.step = s.n; save(); renderStep(true); }
        }, s.label);
        tabButtons.push({ n: s.n, btn: btn });
        tabsHost.appendChild(btn);
      });
    }

    function refreshTop() {
      var auditOk = evalTrapAudit(state).ok;
      var finalOk = evalTrapFinal(state).ok;
      tabButtons.forEach(function (t) {
        var base = t.n === 1 ? '1. Дашборд' : (t.n === 2 ? '2. Аудит данных' : '3. Вывод и правило');
        var done = t.n === 1 ? false : (t.n === 2 ? auditOk : finalOk);
        t.btn.textContent = base + (done ? ' ✓' : '');
        if (state.step === t.n) t.btn.setAttribute('aria-current', 'step');
        else t.btn.removeAttribute('aria-current');
      });
    }

    function renderStep(focusHeading) {
      clearNode(stepHost);
      refreshTop();
      var heading;
      if (state.step === 1) heading = renderDashboardStep(stepHost);
      else if (state.step === 2) heading = renderAuditStep(stepHost);
      else heading = renderConclusionStep(stepHost);
      refreshTop();
      if (focusHeading && heading) {
        try { heading.focus({ preventScroll: false }); } catch (err) { try { heading.focus(); } catch (ignore) { /* без фокуса */ } }
      }
    }

    /* ---------- Шаг 1: дашборд ---------- */

    function renderDashboardStep(host) {
      var section = h('section', { class: 't03-step', 'aria-labelledby': 't03m-dash-title' });
      host.appendChild(section);
      var heading = h('h2', { id: 't03m-dash-title', tabindex: '-1' }, 'Шаг 1. Дашборд: всё зелёное?');
      section.appendChild(heading);
      section.appendChild(h('div', { class: 'panel t03-card' },
        h('p', null, 'Компания ввела для команды «Движок курсов» KPI: «закрытых тикетов на разработчика», «найденных багов на QA», «деплоев в неделю», «velocity +10% за спринт» и «change failure rate ≤ 5%». Через четыре спринта после внедрения дашборд зелёный.'),
        h('p', null, 'Вы — независимый аудитор качества. Перед вами отчёт для руководства: пять двухнедельных спринтов, S0 — база до KPI, S1–S4 — после. Посмотрите на цифры и запишите первое подозрение, затем откройте первичные данные.')
      ));
      var grid = h('div', { class: 't03-kpi-grid' }, TRAP_DASHBOARD.map(function (k) {
        return h('div', { class: 't03-kpi' },
          h('div', { class: 't03-kpi-head' },
            h('span', { class: 't03-kpi-label' }, k.label),
            h('span', { class: 't03-badge-green' }, 'зелёный отчёт')
          ),
          h('div', { class: 't03-kpi-main' },
            h('strong', null, k.from + ' → ' + k.to),
            h('span', { class: 't03-kpi-delta' }, k.delta)
          ),
          h('div', { class: 't03-kpi-seq' }, k.seq)
        );
      }));
      section.appendChild(h('div', { class: 't03-card' },
        h('h3', null, 'Дашборд для руководства: пять спринтов'),
        grid,
        h('p', { class: 't03-small-note small muted' }, 'Каждый показатель на дашборде улучшился: тикеты +84%, velocity +52%, деплои +133%, отчётный CFR 11,1% → 4,8%, найденные баги +94%. Данные учебные (§6.2), но согласованы арифметически.')
      ));

      var hyp = h('textarea', {
        id: 't03m-hyp', rows: '3', maxlength: '500',
        placeholder: 'Например: какие показатели могли вырасти не потому, что стало лучше?'
      }, state.hypothesis);
      hyp.addEventListener('input', function () { state.hypothesis = hyp.value; save(); });
      section.appendChild(h('div', { class: 't03-card' },
        h('h3', null, 'Ваша первая гипотеза'),
        h('div', { class: 'field' },
          h('label', { for: 't03m-hyp' }, 'Что могло быть не так? (необязательно, не оценивается)'),
          hyp,
          h('small', null, 'Это заметка для себя: она сохраняется, но не входит в проверку. Смысл вывода вы сверите по рубрике на шаге 3.')
        ),
        h('div', { class: 't03-actions' },
          h('button', {
            type: 'button', class: 'btn primary',
            onclick: function () { state.step = 2; save(); renderStep(true); }
          }, 'Показать первичные данные →')
        )
      ));
      return heading;
    }

    /* ---------- Шаг 2: аудит ---------- */

    function markAuditDirty() {
      var fb = document.getElementById('t03m-audit-feedback');
      if (fb) clearNode(fb);
      TRAP_CALC_FIELDS.forEach(function (f) {
        var el = document.getElementById('t03m-calc-' + f.key + '-status');
        if (el) { el.textContent = ''; el.className = 't03-status'; }
      });
      var cnt = document.getElementById('t03m-cnt-count');
      if (cnt) cnt.textContent = 'Отмечено контрметрик: ' + state.counters.length + ' (нужно ровно 2).';
      refreshTop();
    }

    function renderAuditStep(host) {
      var advLevel = adv();
      var section = h('section', { class: 't03-step', 'aria-labelledby': 't03m-audit-title' });
      host.appendChild(section);
      var heading = h('h2', { id: 't03m-audit-title', tabindex: '-1' }, 'Шаг 2. Аудит: первичные данные и пересчёт');
      section.appendChild(heading);

      var tableCard = h('div', { class: 't03-card' },
        h('h3', null, 'Первичные данные по спринтам'),
        h('p', { class: 't03-small-note small muted' }, 'S0 — база до внедрения KPI; S1–S4 — после. Спринты двухнедельные. Сравнивайте S0 и S4, но смотрите и на промежуточные значения.'),
        h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Первичные показатели по спринтам; таблица прокручивается по горизонтали' },
          h('table', { class: 'dossier-table t03-table t03-table-primary' },
            h('caption', null, 'Показатели команды «Движок курсов» по спринтам (учебные данные, §6.2)'),
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'Показатель'),
              h('th', { scope: 'col' }, 'S0 (база)'),
              h('th', { scope: 'col' }, 'S1'),
              h('th', { scope: 'col' }, 'S2'),
              h('th', { scope: 'col' }, 'S3'),
              h('th', { scope: 'col' }, 'S4')
            )),
            h('tbody', null, TRAP_ROWS.map(function (row) {
              return h('tr', null,
                h('th', { scope: 'row' }, row.label),
                row.values.map(function (v) { return h('td', { class: 't03-nowrap' }, String(v)); })
              );
            }))
          )
        )
      );
      section.appendChild(tableCard);

      var calcGrid = h('div', { class: 'grid-2' });
      var calcRefs = {};
      TRAP_CALC_FIELDS.forEach(function (f) {
        if (f.advancedOnly && !advLevel) return;
        var id = 't03m-calc-' + f.key;
        var hintId = id + '-hint';
        var input = h('input', {
          id: id, type: 'number', step: 'any', min: '0', inputmode: 'decimal',
          value: state.calc[f.key] || '', 'aria-describedby': hintId
        });
        var status = h('span', { id: id + '-status', class: 't03-status' });
        input.addEventListener('input', function () {
          state.calc[f.key] = input.value;
          save();
          markAuditDirty();
        });
        calcRefs[f.key] = { input: input, status: status };
        calcGrid.appendChild(h('div', { class: 'field' },
          h('label', { for: id }, f.label),
          input,
          h('small', { id: hintId }, f.hint),
          status
        ));
      });
      var calcCard = h('div', { class: 't03-card' },
        h('h3', null, '1. Пересчитайте истинный change fail rate' + (advLevel ? ' и плотность работы' : '')),
        h('p', { class: 't03-small-note small muted' }, 'Отчётный CFR считает только провалы из журнала. Истинный CFR включает все провалы: и журнальные, и переклассифицированные в «плановые работы».'),
        calcGrid
      );
      if (advLevel) {
        calcCard.appendChild(h('p', { class: 't03-small-note small muted' }, 'Тикеты на историю = закрытые тикеты / принятые пользовательские истории. Сравните S0 и S4.'));
      }
      section.appendChild(calcCard);

      var signalsField = h('fieldset', { class: 't03-card' },
        h('legend', null, '2. Сигналы искажения: отметьте истинные'),
        h('p', { class: 't03-small-note small muted' }, 'Отметьте признаки того, что метрики искажены, а не просто выросли. Не всё, что увеличилось, — ложь.'),
        h('div', { class: 'grid-2' }, trapSignalOrder(state.level).map(function (id) {
          var def = TRAP_SIGNAL_DEFS[id];
          var cbId = 't03m-sig-' + id;
          var cb = h('input', {
            type: 'checkbox', id: cbId, checked: state.signals.indexOf(id) !== -1,
            onchange: function () {
              var arr = state.signals.filter(function (x) { return x !== id; });
              if (cb.checked) arr.push(id);
              state.signals = arr;
              save();
              markAuditDirty();
            }
          });
          return h('label', { class: 't03-check', for: cbId }, cb, h('span', null, def.text));
        }))
      );
      section.appendChild(signalsField);

      var counterCount = h('p', { class: 't03-char', id: 't03m-cnt-count' }, 'Отмечено контрметрик: ' + state.counters.length + ' (нужно ровно 2).');
      var countersField = h('fieldset', { class: 't03-card' },
        h('legend', null, '3. Контрметрики: выберите ровно две'),
        h('p', { class: 't03-small-note small muted' }, 'Контрметрика (guardrail) ловит побочный эффект основной метрики и не даёт «выиграть» её ценой качества. Выберите две из списка.'),
        counterCount,
        h('div', { class: 'grid-2' }, trapCounterOrder(state.level).map(function (id) {
          var def = TRAP_COUNTER_DEFS[id];
          var cbId = 't03m-cnt-' + id;
          var cb = h('input', {
            type: 'checkbox', id: cbId, checked: state.counters.indexOf(id) !== -1,
            onchange: function () {
              var arr = state.counters.filter(function (x) { return x !== id; });
              if (cb.checked) arr.push(id);
              state.counters = arr;
              save();
              markAuditDirty();
            }
          });
          return h('label', { class: 't03-check', for: cbId }, cb, h('span', null, def.text));
        }))
      );
      section.appendChild(countersField);

      var feedback = h('div', { class: 't03-feedback', id: 't03m-audit-feedback', role: 'status', 'aria-live': 'polite' });
      var checkBtn = h('button', { type: 'button', class: 'btn primary' }, 'Проверить аудит');
      var nextBtn = h('button', {
        type: 'button', class: 'btn',
        onclick: function () { state.step = 3; save(); renderStep(true); }
      }, 'К выводу →');

      checkBtn.addEventListener('click', function () {
        var calc = evalTrapCalc(state);
        var signals = evalTrapSignals(state);
        var counters = evalTrapCounters(state);
        clearNode(feedback);
        TRAP_CALC_FIELDS.forEach(function (f) {
          var ref = calcRefs[f.key];
          if (!ref) return;
          var res = calc.results[f.key];
          if (res.ok) { ref.status.textContent = 'верно'; ref.status.className = 't03-status t03-status-ok'; }
          else { ref.status.textContent = isFinite(res.value) ? 'неверно' : 'введите число'; ref.status.className = 't03-status t03-status-err'; }
        });

        /* Расчёт */
        if (calc.ok) {
          var calcText = 'Истинный CFR: S0 = 1/9 = 11,1%, S4 = (1 + 4)/21 = 23,8% (отчётный — 1/21 = 4,8%).';
          if (advLevel) calcText += ' Тикетов на принятую историю: S0 = 64/15 = 4,27; S4 = 118/12 = 9,83 — рост при падении числа историй 15→12.';
          feedback.appendChild(h('div', { class: 'ok-box' }, h('strong', null, 'Расчёт верный. '), calcText));
        } else {
          var ulCalc = h('ul', null);
          calc.fields.forEach(function (f) {
            var res = calc.results[f.key];
            if (res.ok) return;
            ulCalc.appendChild(h('li', null,
              h('strong', null, f.label + ': '),
              isFinite(res.value) ? 'значение не сходится с допуском. ' : 'введите число. ',
              f.key === 'cfrS0' || f.key === 'cfrS4'
                ? 'Числитель — все провалы (журнал + переклассифицированные), знаменатель — все деплои спринта.'
                : 'Разделите закрытые тикеты на число принятых историй.'
            ));
          });
          feedback.appendChild(h('div', { class: 'error-box' },
            h('strong', null, 'Расчёт: верно ' + calc.correct + ' из ' + calc.total + '.'),
            ulCalc
          ));
        }

        /* Сигналы */
        if (signals.ok) {
          feedback.appendChild(h('div', { class: 'ok-box' },
            h('strong', null, 'Сигналы искажения отмечены верно. '),
            'Вы отметили ' + signals.selected.length + ' истинных сигналов и не выбрали ложные.'
          ));
        } else {
          var sigBox = h('div', { class: 'error-box' },
            h('strong', null, 'Сигналы: ' + (signals.missed.length === 0 && signals.extra.length === 0 ? 'верно' : 'не всё верно') + '.')
          );
          if (signals.missed.length) {
            sigBox.appendChild(h('p', null, h('strong', null, 'Пропущены истинные сигналы:')));
            sigBox.appendChild(h('ul', null, signals.missed.map(function (id) {
              return h('li', null, h('strong', null, TRAP_SIGNAL_DEFS[id].text + ' '), TRAP_SIGNAL_DEFS[id].why);
            })));
          }
          if (signals.extra.length) {
            sigBox.appendChild(h('p', null, h('strong', null, 'Отмечены ложные сигналы (сами по себе не искажение):')));
            sigBox.appendChild(h('ul', null, signals.extra.map(function (id) {
              return h('li', null, h('strong', null, TRAP_SIGNAL_DEFS[id].text + ' '), TRAP_SIGNAL_DEFS[id].why);
            })));
          }
          feedback.appendChild(sigBox);
        }

        /* Контрметрики */
        if (counters.ok) {
          feedback.appendChild(h('div', { class: 'ok-box' },
            h('strong', null, 'Контрметрики выбраны верно.'),
            h('ul', null, counters.selected.map(function (id) {
              return h('li', null, h('strong', null, TRAP_COUNTER_DEFS[id].text + ' — '), TRAP_COUNTER_DEFS[id].why);
            }))
          ));
        } else {
          var cntBox = h('div', { class: 'error-box' },
            h('strong', null, 'Контрметрики: пока не принято. '),
            'Отмечено ' + counters.count + ' из 2; верных среди выбранных — ' + counters.trueSelected.length + '.'
          );
          if (counters.falseSelected.length) {
            cntBox.appendChild(h('p', null, h('strong', null, 'Почему не подходят выбранные:')));
            cntBox.appendChild(h('ul', null, counters.falseSelected.map(function (id) {
              return h('li', null, h('strong', null, TRAP_COUNTER_DEFS[id].text + ' — '), TRAP_COUNTER_DEFS[id].why);
            })));
          }
          cntBox.appendChild(h('p', null, 'Нужны ровно две метрики, привязанные к результату или риску (дефекты в проде, переоткрытия, принятые истории, хвост времени цикла, ранние индикаторы ревью/тестов), а не к активности.'));
          feedback.appendChild(cntBox);
        }

        var passedCount = (calc.ok ? 1 : 0) + (signals.ok ? 1 : 0) + (counters.ok ? 1 : 0);
        if (passedCount === 3) {
          api.setResult('Аудит принят: расчёт, сигналы и контрметрики верны. Переходите к выводу.', 'ok');
        } else {
          var parts = [];
          if (!calc.ok) parts.push('расчёт (' + calc.correct + ' из ' + calc.total + ')');
          if (!signals.ok) parts.push('сигналы (пропущено ' + signals.missed.length + ', лишних ' + signals.extra.length + ')');
          if (!counters.ok) parts.push('контрметрики (' + counters.count + ' из 2, верных ' + counters.trueSelected.length + ')');
          api.setResult('Аудит: пока не принято — ' + parts.join('; ') + '.', 'error');
        }
        refreshTop();
      });

      section.appendChild(h('div', { class: 't03-actions' }, checkBtn, nextBtn));
      section.appendChild(feedback);
      return heading;
    }

    /* ---------- Шаг 3: вывод ---------- */

    function renderQuestion(q, isMulti, onChanged) {
      var fs = h('fieldset', { class: 't03-question' }, h('legend', null, q.text));
      var list = h('div', { class: 't03-radio-list' });
      if (isMulti) {
        var cur = Array.isArray(state.answers.q3) ? state.answers.q3 : [];
        q.options.forEach(function (o) {
          var id = 't03m-q3-' + o.id;
          var cb = h('input', {
            type: 'checkbox', id: id, checked: cur.indexOf(o.id) !== -1,
            onchange: function () {
              var arr = state.answers.q3.filter(function (x) { return x !== o.id; });
              if (cb.checked) arr.push(o.id);
              state.answers.q3 = arr;
              save();
              if (onChanged) onChanged();
            }
          });
          list.appendChild(h('label', { class: 't03-check', for: id }, cb, h('span', null, o.text)));
        });
      } else {
        q.options.forEach(function (o) {
          var id = 't03m-' + q.id + '-' + o.id;
          var input = h('input', {
            type: 'radio', id: id, name: 't03m-' + q.id, value: o.id, checked: state.answers[q.id] === o.id,
            onchange: function () {
              if (input.checked) { state.answers[q.id] = o.id; save(); if (onChanged) onChanged(); }
            }
          });
          list.appendChild(h('label', { class: 't03-check', for: id }, input, h('span', null, o.text)));
        });
      }
      fs.appendChild(list);
      fs.appendChild(h('span', { class: 't03-status', id: 't03m-qfb-' + q.id }));
      return fs;
    }

    function renderConclusionStep(host) {
      var advLevel = adv();
      var section = h('section', { class: 't03-step', 'aria-labelledby': 't03m-concl-title' });
      host.appendChild(section);
      var heading = h('h2', { id: 't03m-concl-title', tabindex: '-1' }, 'Шаг 3. Вывод аудитора и правило измерения');
      section.appendChild(heading);
      section.appendChild(h('div', { class: 't03-card' },
        h('p', null, 'Сформулируйте вывод по первичным данным и выберите ответы на вопросы. Свободный текст не оценивается по ключевым словам: тренажёр проверяет структуру (длину, чек-лист самопроверки), а смысл — по рубрике.')
      ));

      var qCard = h('div', { class: 't03-card' },
        h('h3', null, 'Вопросы о данных'),
        renderQuestion(TRAP_QUESTIONS.q1, false, function () { refreshCriteria(); })
      );
      if (advLevel) {
        qCard.appendChild(renderQuestion(TRAP_QUESTIONS.q2, false, function () { refreshCriteria(); }));
        qCard.appendChild(renderQuestion(TRAP_QUESTIONS.q3, true, function () { refreshCriteria(); }));
      }
      section.appendChild(qCard);

      var minConcl = trapConclusionMin(state.level);
      var charCount = h('span', { class: 't03-char', id: 't03m-concl-count' });
      function paintCounts() {
        var n = state.conclusion.trim().length;
        charCount.textContent = 'Символов в выводе: ' + n + ' (нужно не меньше ' + trapConclusionMin(state.level) + ').';
        var l = state.limitationText.trim().length;
        limCount.textContent = 'Символов в ограничении: ' + l + ' (нужно не меньше 20).';
      }
      var conclArea = h('textarea', {
        id: 't03m-conclusion', rows: '6', maxlength: '1400',
        placeholder: 'Например: на дашборде все KPI выросли, но реальный CFR вырос с 11,1% до 23,8%, потому что 4 провала переклассифицировали в «плановые работы». Инциденты выросли с 2 до 9, цикл — с 4,1 до 6,7 дн, тесты нетто ушли с +11 до −6. Это эффект Гудхарта: ...'
      }, state.conclusion);
      var limArea = h('textarea', {
        id: 't03m-limitation', rows: '3', maxlength: '600',
        placeholder: 'Например: пять спринтов одного продукта не доказывают причинность; аудит не заменяет проверку реального журнала деплоев и инцидентов.'
      }, state.limitationText);
      var limCount = h('span', { class: 't03-char', id: 't03m-lim-count' });
      var rubricDefs = trapRubricTexts(state.level);
      var rubricWrap = h('div', { class: 't03-radio-list' }, rubricDefs.map(function (text, i) {
        var id = 't03m-rubric-' + i;
        var cb = h('input', {
          type: 'checkbox', id: id, checked: state.rubric[i] === true,
          onchange: function () {
            state.rubric[i] = cb.checked;
            save();
            refreshCriteria();
          }
        });
        return h('label', { class: 't03-check', for: id }, cb, h('span', null, text));
      }));

      var textCard = h('div', { class: 't03-card' },
        h('h3', null, 'Вывод аудитора'),
        h('div', { class: 'field' },
          h('label', { for: 't03m-conclusion' }, 'Что показали первичные данные и что делать с измерением (не короче ' + minConcl + ' символов)'),
          conclArea,
          charCount,
          h('small', null, '3–5 предложений: разрыв между отчётным и реальным CFR, 2–3 числа из первичных данных, объяснение через стимулы/определения и правило измерения или контрметрика.')
        )
      );
      section.appendChild(textCard);

      var critHost = h('div', { id: 't03m-criteria' });
      var feedback = h('div', { class: 't03-feedback', role: 'status', 'aria-live': 'polite' });
      var finishBtn = h('button', { type: 'button', class: 'btn primary' }, finishedThisMount ? 'Критерий достигнут — запись сформирована ниже' : 'Проверить и завершить');
      finishBtn.disabled = finishedThisMount;

      conclArea.addEventListener('input', function () {
        state.conclusion = conclArea.value;
        save();
        paintCounts();
        refreshCriteria();
      });
      limArea.addEventListener('input', function () {
        state.limitationText = limArea.value;
        save();
        paintCounts();
        refreshCriteria();
      });

      section.appendChild(h('div', { class: 't03-card' },
        h('fieldset', { class: 't03-question' },
          h('legend', null, 'Чек-лист самопроверки вывода (отметьте выполненные пункты)'),
          h('p', { class: 't03-small-note small muted' }, 'Это рубрика для самопроверки и преподавателя, а не проверка по ключевым словам. Отмечайте только то, что действительно есть в вашем тексте.'),
          rubricWrap
        ),
        h('div', { class: 'field', style: { marginTop: '12px' } },
          h('label', { for: 't03m-limitation' }, 'Ограничение вывода: что этот аудит не доказывает (не короче 20 символов)'),
          limArea,
          limCount,
          h('small', null, 'Например: учебные данные и пять спринтов не доказывают причинность; вывод не переносится автоматически на другие команды.')
        )
      ));

      section.appendChild(h('div', { class: 't03-card' },
        h('h3', null, 'Критерии приёмки'),
        h('p', { class: 't03-small-note small muted' }, 'Запись принимается, когда все пункты отмечены ✓.'),
        critHost,
        h('div', { class: 't03-actions' }, finishBtn),
        feedback
      ));

      function refreshCriteria() {
        clearNode(critHost);
        var ev = evalTrapFinal(state);
        critHost.appendChild(h('ul', { class: 't03-criteria' }, ev.items.map(function (it) {
          return h('li', null,
            h('span', { class: 't03-mark ' + (it.ok ? 't03-mark-ok' : 't03-mark-no'), 'aria-hidden': 'true' }, it.ok ? '✓' : '—'),
            h('span', null, (it.ok ? 'выполнено: ' : 'не выполнено: ') + it.label,
              !it.ok && it.detail ? h('span', { class: 't03-detail' }, it.detail) : null)
          );
        })));
        refreshTop();
      }

      function clearQFeedback() {
        ['q1', 'q2', 'q3'].forEach(function (qid) {
          var el = document.getElementById('t03m-qfb-' + qid);
          if (el) { el.textContent = ''; el.className = 't03-status'; }
        });
      }

      function finishTrap() {
        var ev = evalTrapFinal(state);
        clearNode(feedback);
        clearQFeedback();
        var q = ev.questions;
        var q1el = document.getElementById('t03m-qfb-q1');
        if (q1el) { q1el.textContent = q.q1 ? 'верно' : 'неверно'; q1el.className = 't03-status ' + (q.q1 ? 't03-status-ok' : 't03-status-err'); }
        if (advLevel) {
          var q2el = document.getElementById('t03m-qfb-q2');
          if (q2el) { q2el.textContent = q.q2 ? 'верно' : 'неверно'; q2el.className = 't03-status ' + (q.q2 ? 't03-status-ok' : 't03-status-err'); }
          var q3el = document.getElementById('t03m-qfb-q3');
          if (q3el) { q3el.textContent = q.q3 ? 'верно' : 'неверно'; q3el.className = 't03-status ' + (q.q3 ? 't03-status-ok' : 't03-status-err'); }
        }
        if (!ev.ok) {
          var fail = ev.items.filter(function (it) { return !it.ok; });
          var box = h('div', { class: 'error-box', role: 'alert' },
            h('strong', null, 'Вывод пока не принят: не выполнено пунктов — ' + fail.length + ' из ' + ev.items.length + '.'),
            h('ul', null, fail.map(function (it) {
              return h('li', null, it.label + (it.detail ? ' — ' + it.detail : ''));
            }))
          );
          if (!q.q1) box.appendChild(h('p', null, h('strong', null, 'Разбор Q1: '), TRAP_QUESTIONS.q1.explain));
          if (advLevel && !q.q2) box.appendChild(h('p', null, h('strong', null, 'Разбор Q2: '), TRAP_QUESTIONS.q2.explain));
          if (advLevel && !q.q3) box.appendChild(h('p', null, h('strong', null, 'Разбор Q3: '), TRAP_QUESTIONS.q3.explain));
          if (!ev.audit.ok) {
            box.appendChild(h('p', null, 'Вернитесь к шагу 2 и проверьте расчёт, сигналы и контрметрики: сейчас ' +
              (!ev.audit.calc.ok ? 'есть ошибка в расчёте; ' : '') +
              (!ev.audit.signals.ok ? 'набор сигналов не совпадает с истинным; ' : '') +
              (!ev.audit.counters.ok ? 'контрметрики выбраны неверно; ' : '')));
          }
          feedback.appendChild(box);
          refreshCriteria();
          api.setResult('Вывод не принят: ' + fail.map(function (it) { return it.label; }).join('; ') + '.', 'error');
          return;
        }
        var wasCompleted = state.completed === true;
        finishedThisMount = true;
        state.completed = true;
        save();
        finishBtn.disabled = true;
        finishBtn.textContent = 'Критерий достигнут — запись сформирована ниже';
        feedback.appendChild(h('div', { class: 'ok-box' },
          h('strong', null, wasCompleted ? 'Критерий достигнут повторно.' : 'Критерий достигнут: аудит и вывод приняты.'),
          h('p', null, 'Запись сформирована для досье. В блоке «Результат принят» ниже проверьте ограничение и решение и нажмите «Записать в досье».')
        ));
        refreshCriteria();
        api.setResult('Критерий достигнут: аудит и вывод приняты. Проверьте ограничение и сохраните запись в досье.', 'ok');
        api.complete(buildTrapResult(state));
      }

      finishBtn.addEventListener('click', finishTrap);
      paintCounts();
      refreshCriteria();
      return heading;
    }

    buildLevel();
    buildTabs();
    renderStep(false);
  }

  /* =====================================================================
   * Регистрация занятия
   * ===================================================================== */

  Q.registerLesson({
    id: 't03',
    number: 3,
    slug: 'process-flow-dora',
    title: 'Процессы, поток, WIP и метрики DORA',
    summary: 'Считаем пять метрик DORA по журналу 24 деплоев и на прозрачной модели потока проверяем, как WIP-лимит и ёмкость ревью влияют на пропускную способность, время цикла и пропущенные дефекты; затем защищаем политику двумя метриками и ограничением вывода. Короткий тренажёр ловит метрическую ловушку на зелёном дашборде.',
    minutes: 80,
    source: SOURCE,
    trainers: [
      {
        id: 't03-release-console',
        kind: 'flagship',
        minutes: 12,
        title: 'Пульт релиза: WIP, очередь и пять метрик DORA',
        goal: 'Посчитать пять метрик DORA по журналу 24 деплоев с явными знаменателями, исследовать на прозрачной модели поток при разных WIP и ёмкости ревью и защитить выбранный WIP-лимит двумя метриками и ограничением вывода.',
        keywords: 'DORA, deployment frequency, change lead time, change fail rate, failed deployment recovery time, deployment rework rate, WIP, throughput, cycle time, p85, escaped defects, ревью, Гудхарт, поток',
        context: [
          'Команда «Движок курсов» (4 разработчика и техлид-ревьюер на полставки) делает konspekt-app: парсер Markdown, разбиение на слайды, quiz-блоки, предпросмотр, сохранение черновика и экспорт. За последние 6 недель — 24 деплоя.',
          'Техлид предлагает поднять WIP до 5, чтобы «не простаивать», разрешить разработчикам деплоить без ревью и перестать считать «мелкие» инциденты. Вы — новый тимлид: сначала считаете пять метрик DORA по журналу, затем проверяете последствия решений на модели потока.',
          'Журнал деплоев и модель потока — учебные, но их числа и правила взяты из отчёта по занятию 3 (§6.1). Всё считается локально в браузере, без сети.',
          'Если пропустили прошлое занятие: WIP — число задач в работе у разработчика, включая ждущие ревью; throughput — сколько задач завершается в день; cycle time — время от старта задачи до готовности; escaped defect — дефект, который ревью пропустило и который всплыл в проде.'
        ],
        theory: [
          { title: 'Пять метрик DORA (2024–2026)', text: 'Deployment frequency — число деплоев в прод за период (знаменатель — недели). Change lead time — медиана времени от коммита до успешного деплоя в прод по всем деплоям. Change fail rate — доля деплоев, потребовавших немедленного вмешательства (rollback/hotfix), среди всех деплоев. Failed deployment recovery time — медиана времени восстановления после неуспешного деплоя (только failed deploy). Deployment rework rate — доля внеплановых деплоев, вызванных инцидентами в проде, среди всех деплоев. Reliability — не метрика доставки; first-pass yield в набор DORA не входит.' },
          { title: 'Ревьюер и день', text: 'В модели ревьюер доступен в первые минуты рабочего дня: ёмкость 300 из 420 минут (базовый уровень), 150 — первые 150 минут, 600 — весь день. Очередь ревью FIFO; задача, не успевшая на ревью, остаётся в WIP и блокирует разработчика до следующего дня. Поэтому отказ от ревью ускоряет поток, а ёмкость 150 упирает его в ревьюера.' },
          { title: 'Знаменатели и ловушки', text: 'Для CFR и DRR знаменатель по умолчанию — все деплои, включая hotfix. C18 — внеплановый hotfix из-за дефекта, найденного пользователями: он входит в DRR, но не в FDRT, потому что failed deploy для него не было. Среднее вместо медианы — не ошибка, если подписано; смешивать без подписи нельзя.' },
          { title: 'Модель потока §6.1', text: '4 разработчика × 420 продуктивных минут/день, 30 дней, 240 задач: 96 малых (120 мин + 30 ревью), 96 средних (240 + 45), 48 крупных (420 + 60). WIP W на разработчика включает задачи в работе и в ревью; новые задачи берутся в начале дня. При n активных задачах темп = 420 / (1 + c·(n−1)), где c — цена переключения (15% базово). Риск дефекта = min(60%, 12% + 6 п.п.·(W−1)); ревьюер доступен в первые 300 минут дня (150 — короче, 600 — весь день), ревью ловит 75% при очереди < 4 и 55% при очереди ≥ 4. Пойманный дефект: +120 мин разработки и повторное ревью; пропущенный: +120 мин внеплановой работы в проде и счётчик escaped. Средняя очередь на ревью считается на конец каждого дня.' },
          { title: 'Почему WIP 1 не всегда максимум', text: 'WIP 1 даёт минимальное время цикла и меньше пропущенных дефектов, но разработчик простаивает, пока его единственная задача ждёт ревью. В базовом режиме максимум throughput — около WIP 3, но цена — рост p85 и escaped. Если ревьюер — узкое место (150 мин/день), рост WIP не поднимает throughput, а удлиняет очередь. Отказ от ревью ускоряет поток, но резко увеличивает escaped.' },
          { title: 'Гудхарт и границы вывода', text: 'DORA-метрики тоже можно исказить: переклассифицировать провалы, считать no-op деплои, не считать hotfix/rework. Один прогон учебной модели не доказывает причинность; указывайте seed, допущения и ограничение вывода.' }
        ],
        hints: [
          'В знаменателе CFR и DRR — все 24 деплоя, включая внеплановые hotfix. C18 — внеплановый hotfix по дефекту от пользователей, но это не failed deploy, поэтому C18 не входит в FDRT.',
          'Медиана 24 значений — среднее 12-го и 13-го после сортировки; медиана четырёх провалов — среднее 3,0 и 6,5. Не перепутайте среднее с медианой.',
          'На шаге 2 запустите WIP 1, 3 и 5 при ревью 300. WIP 1 даёт минимальный p85 и мало escaped, но throughput ниже — разработчик ждёт ревью. Смотрите не только на throughput.',
          'В усложнённом уровне запустите любой WIP при ревью 150 и любой WIP без ревью: при 150 ревьюер доступен только первые 150 минут дня и поток упирается в него, без ревью throughput растёт ценой резкого роста escaped.',
          'В защите лимита используйте одну метрику потока (throughput, p50 или p85) и одну метрику цены/риска (escaped, caught или очередь), значения — из подтверждающего прогона. Ограничение: модель учебная, результат зависит от seed и допущений.'
        ],
        source: 'Занятие-03.md §6.1; сверка 31.12.2026',
        modelNote: 'Учебная модель потока и журнал релизов из §6.1; расчёт детерминированный, выполняется локально в браузере. Это не живой замер сервера и не данные реальной команды.',
        mount: mountReleaseConsole
      },
      {
        id: 't03-metric-trap',
        kind: 'short',
        minutes: 6,
        title: 'Метрическая ловушка: отчёт, который врёт красиво',
        goal: 'Обнаружить искажение KPI по Гудхарту на конкретных числах: пересчитать истинный change fail rate по первичным данным, отличить сигналы искажения от шума, выбрать контрметрики и сформулировать вывод с ограничением.',
        keywords: 'Гудхарт, метрическая ловушка, change fail rate, CFR, контрметрики, переклассификация провалов, инциденты, velocity, reopen rate, аудит метрик',
        context: [
          'Компания ввела для команды «Движок курсов» KPI: «закрытых тикетов на разработчика», «найденных багов на QA», «деплоев в неделю», «velocity +10% за спринт» и «change failure rate ≤ 5%».',
          'Через четыре спринта после внедрения дашборд зелёный: тикеты +84%, velocity +52%, деплои +133%, отчётный CFR 11,1% → 4,8%, найденные баги +94%. Вы — независимый аудитор качества.',
          'У вас есть дашборд и первичные данные по пяти двухнедельным спринтам: S0 — база до KPI, S1–S4 — после. Посмотрите, что произошло с реальным CFR, инцидентами, временем цикла, тестами и ревью.',
          'Все данные — учебная иллюстрация из §6.2 отчёта по занятию 3; числа согласованы между собой и проверяются арифметикой. Свободный текст не оценивается по ключевым словам: используется чек-лист самопроверки.'
        ],
        theory: [
          { title: 'Закон Гудхарта', text: 'Когда мера становится целью, она перестаёт быть хорошей мерой (Гудхарт, 1975; популярная формулировка — Мэрилин Стрэтерн, 1997). Метрики не бесполезны: нужны сбалансированный набор, фиксированные определения и контрметрики.' },
          { title: 'Что такое контрметрика', text: 'Контрметрика (guardrail) ловит побочный эффект основной метрики: например, к числу деплоев — escaped defect rate или reopen rate; к velocity — принятые пользовательские истории и p85 времени цикла. Она не заменяет основную метрику, а не даёт «выиграть» её ценой качества.' },
          { title: 'Как считается CFR', text: 'Отчётный CFR = провалы в журнале / все деплои. Истинный CFR = (провалы в журнале + провалы, переклассифицированные в «плановые работы» или иные причины) / все деплои. В S0: 1/9 = 11,1%. В S4 отчётный: 1/21 = 4,8%, истинный: (1 + 4)/21 = 23,8%.' },
          { title: 'Типичные искажения', text: 'Дробление работы на мелкие тикеты; переклассификация провалов и инцидентов; no-op деплои; отказ от ревью и тестов; рост доли багов, отклонённых как «не баг». DORA-метрики тоже уязвимы: переклассификация провалов, no-op деплои, игнорирование hotfix/rework.' },
          { title: 'Границы вывода', text: 'Пять спринтов и один продукт не доказывают причинность и не позволяют судить о конкретном человеке. Аудит метрик — повод разобрать систему стимулов и определения, а не наказать QA.' }
        ],
        hints: [
          'Отчётный CFR в S4 = 1/21 = 4,8%. Но в S4 ещё 4 провала провели как «плановые работы» — они тоже провалы и увеличивают числитель.',
          'Тикетов на историю: разделите закрытые тикеты на принятые истории в S0 и S4. Рост числа тикетов при падении числа историй — сигнал дробления.',
          'Не всё, что выросло, — искажение: больше деплоев или больше найденных QA багов само по себе не ложь. Смотрите на переклассификацию, тесты, ревью, цикл, переоткрытия и отклонённые баги.',
          'Хорошая контрметрика привязана к результату или риску: escaped defects / Sev1–2, reopen rate, принятые истории, p85 цикла, время ревью + churn тестов. LOC и число тикетов — плохие контрметрики.',
          'В выводе назовите числа (4,8% против 23,8%, инциденты 2→9), объясните искажение стимулами и предложите правило: фиксация определений, аудит выборки, независимая регистрация инцидентов.'
        ],
        source: 'Занятие-03.md §6.2; сверка 31.12.2026',
        modelNote: 'Учебные данные дашборда и первичных показателей из §6.2; числа согласованы арифметически, свободный текст не оценивается по ключевым словам — используется чек-лист самопроверки.',
        mount: mountMetricTrap
      }
    ]
  });

})();
