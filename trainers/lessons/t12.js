/* Занятие 12 (по плану А; бывшее занятие 13). «Производительность и устойчивость».
 * Тренажёры:
 *   t12-load-polygon  — флагман: карточки отчётов A–F, локальная дискретная модель
 *                       очереди, паспорт испытания из 7 полей и заключение;
 *   t12-three-numbers — короткий: среднее и p95, правило 3/N, RPS по закону Литтла.
 * Классический скрипт без сборки, сети и внешних ресурсов.
 * Источник: «Занятие-13.md §6.1–6.2 (перенесено в занятие 12 по плану А); сверка 31.12.2026». */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  /* =====================================================================
   * Общие помощники
   * ===================================================================== */

  function fmtNum(x, digits) {
    if (x === null || x === undefined || !isFinite(x)) return '—';
    return Number(x).toFixed(digits === undefined ? 2 : digits).replace('.', ',');
  }
  function fmtInt(x) {
    if (x === null || x === undefined || !isFinite(x)) return '—';
    return String(Math.round(x)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0');
  }
  function fmtPct(x, digits) {
    if (x === null || x === undefined || !isFinite(x)) return '—';
    return fmtNum(x, digits === undefined ? 2 : digits) + '\u00A0%';
  }
  function fmtMs(ms) {
    if (ms === null || ms === undefined || !isFinite(ms)) return '—';
    if (Math.abs(ms) >= 100) return fmtInt(ms) + '\u00A0мс';
    return fmtNum(ms, 1) + '\u00A0мс';
  }
  function fmtSecFromMs(ms) {
    if (ms === null || ms === undefined || !isFinite(ms)) return '—';
    return fmtNum(ms / 1000, 2) + '\u00A0с';
  }
  function round2(x) {
    return Math.round(Number(x) * 100) / 100;
  }
  function parseNumeric(raw) {
    var s = String(raw === null || raw === undefined ? '' : raw).trim()
      .replace(/\u00A0/g, '').replace(/\s+/g, '').replace(',', '.');
    if (!/^[+-]?(\d+(\.\d+)?|\.\d+)$/.test(s)) return null;
    var v = Number(s);
    return isFinite(v) ? v : null;
  }
  function cloneJson(value) {
    return JSON.parse(JSON.stringify(value));
  }
  function hashStr(str) {
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619);
    }
    return h >>> 0;
  }
  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  /* =====================================================================
   * Локальная дискретная модель очереди (без сети, seed фиксирован)
   * ===================================================================== */

  var SIM_WARMUP = 60;
  var SIM_WINDOW = 600;
  var SIM_BOUNDARY = SIM_WARMUP + SIM_WINDOW;
  var SIM_EPS = 1e-9;

  function SimHeap() { this.a = []; this.seq = 0; }
  SimHeap.prototype.push = function (t, type, data) {
    var ev = { t: t, type: type, data: data === undefined ? null : data, seq: this.seq++ };
    var a = this.a;
    a.push(ev);
    var i = a.length - 1;
    while (i > 0) {
      var p = (i - 1) >> 1;
      if (simLess(a[p], a[i])) break;
      var tmp = a[p]; a[p] = a[i]; a[i] = tmp; i = p;
    }
    return ev;
  };
  SimHeap.prototype.pop = function () {
    var a = this.a;
    if (!a.length) return null;
    var top = a[0];
    var last = a.pop();
    if (a.length) {
      a[0] = last;
      var i = 0;
      for (;;) {
        var l = 2 * i + 1, r = l + 1, m = i;
        if (l < a.length && simLess(a[l], a[m])) m = l;
        if (r < a.length && simLess(a[r], a[m])) m = r;
        if (m === i) break;
        var tmp = a[m]; a[m] = a[i]; a[i] = tmp; i = m;
      }
    }
    return top;
  };
  function simLess(x, y) { return x.t < y.t || (x.t === y.t && x.seq < y.seq); }

  function percentileOf(sorted, p, method) {
    var n = sorted.length;
    if (!n) return null;
    if (method === 'nearest') {
      var rank = Math.ceil(p * n);
      if (rank < 1) rank = 1;
      if (rank > n) rank = n;
      return sorted[rank - 1];
    }
    var pos = p * (n - 1);
    var lo = Math.floor(pos), hi = Math.ceil(pos);
    return sorted[lo] + (sorted[hi] - sorted[lo]) * (pos - lo);
  }

  /* Модель: один CPU (parse + assemble), слот пула на сборку, ожидание темы
   * не занимает CPU, клиентский тайм-аут на весь запрос, ретрай только после
   * ошибки. Возвращает {metrics, eval}; все числа детерминированы парой
   * (конфигурация, seed). Это НЕ измерение реального сервиса. */
  function simulateLoad(cfg) {
    var rng = mulberry32(cfg.seed >>> 0);
    var heap = new SimHeap();
    var reqSeq = 0;
    var requests = [];
    var recorded = [];
    var activeBuilds = 0;
    var slotQueue = [], slotHead = 0;
    var cpuQueue = [], cpuHead = 0;
    var cpuJob = null;
    var maxSlotQueue = 0, maxCpuQueue = 0;
    var cpuSegments = [];
    var boundaryReached = false, stopped = false;
    var interrupted = 0;
    var parseDur = cfg.slides === 60 ? 0.04 : 0.02;
    var assembleDur = cfg.slides === 60 ? 0.02 : 0.01;
    var depS = cfg.depMs / 1000;
    var timeoutS = cfg.timeoutMs / 1000;
    var eventsProcessed = 0;

    function canStart(t) { return t < SIM_BOUNDARY - SIM_EPS; }
    function schedule(t, type, data) { return heap.push(t, type, data); }
    function samplePause() {
      if (cfg.pause === 'fixed1') return 1;
      if (cfg.pause === 'fixed3') return 3;
      return 1 + 2 * rng();
    }
    function expInterval(rate) { return -Math.log(1 - rng()) / rate; }

    function pumpCpu(t) {
      if (cpuJob) return;
      while (cpuHead < cpuQueue.length) {
        var job = cpuQueue[cpuHead++];
        var req = job.req;
        if (req.finished || req.cancelled) continue;
        var dur = job.phase === 'parse' ? parseDur : assembleDur;
        req.phase = job.phase === 'parse' ? 'parsing' : 'assembling';
        job.start = t;
        job.end = t + dur;
        cpuJob = job;
        cpuSegments.push([t, t + dur]);
        schedule(t + dur, 'cpu_done', job);
        return;
      }
    }

    function enqueueCpu(req, phase, t) {
      if (req.finished || req.cancelled) return;
      req.phase = phase === 'parse' ? 'parse_queued' : 'assemble_queued';
      cpuQueue.push({ req: req, phase: phase });
      var len = cpuQueue.length - cpuHead;
      if (len > maxCpuQueue) maxCpuQueue = len;
      pumpCpu(t);
    }

    function admit(req, t) {
      activeBuilds++;
      req.slotHeld = true;
      if (req.fallback) {
        req.fallbackUsed = true;
        enqueueCpu(req, 'assemble', t);
      } else {
        enqueueCpu(req, 'parse', t);
      }
    }

    function admitFromQueue(t) {
      while (slotHead < slotQueue.length && (cfg.pool === 0 || activeBuilds < cfg.pool)) {
        var req = slotQueue[slotHead++];
        if (req.finished || req.cancelled) continue;
        admit(req, t);
      }
    }

    function startAttempt(vuId, attemptNo, t) {
      var req = {
        id: ++reqSeq, vuId: vuId, attemptNo: attemptNo, t0: t,
        phase: 'new', slotHeld: false, fallback: false, fallbackUsed: false,
        timedOut: false, finished: false, cancelled: false, q1Bad: false
      };
      requests.push(req);
      schedule(t + timeoutS, 'timeout', req);
      if (cfg.pool === 0 || activeBuilds < cfg.pool) {
        admit(req, t);
      } else {
        req.phase = 'waiting_slot';
        slotQueue.push(req);
        var len = slotQueue.length - slotHead;
        if (len > maxSlotQueue) maxSlotQueue = len;
      }
    }

    function finish(req, t, httpOk) {
      if (req.finished) return;
      req.finished = true;
      if (!httpOk) req.cancelled = true;
      if (req.slotHeld) { req.slotHeld = false; activeBuilds--; }
      var inWindow = false;
      if (t >= SIM_WARMUP - SIM_EPS && t <= SIM_BOUNDARY + 1e-6) inWindow = true;
      else if (!cfg.hardBoundary && req.t0 < SIM_BOUNDARY - SIM_EPS && t > SIM_BOUNDARY) inWindow = true;
      if (inWindow) {
        recorded.push({
          latMs: (t - req.t0) * 1000, httpOk: httpOk, q1Bad: !!req.q1Bad,
          fallback: !!(req.fallbackUsed && httpOk), attemptNo: req.attemptNo,
          tEnd: t, timedOut: req.timedOut
        });
      }
      admitFromQueue(t);
      if (!httpOk && req.attemptNo < cfg.retries && canStart(t)) {
        startAttempt(req.vuId, req.attemptNo + 1, t);
      } else if (cfg.model === 'closed') {
        if (!boundaryReached && canStart(t)) {
          var nextT = t + samplePause();
          if (nextT < SIM_BOUNDARY - SIM_EPS) schedule(nextT, 'vu_start', req.vuId);
        }
      }
    }

    schedule(SIM_BOUNDARY + 1e-7, 'boundary', null);
    if (cfg.model === 'closed') {
      for (var i = 0; i < cfg.vus; i++) schedule(0, 'vu_start', i);
    } else {
      schedule(expInterval(cfg.lambda), 'open_arrive', null);
    }

    while (!stopped) {
      var ev = heap.pop();
      if (!ev) break;
      eventsProcessed++;
      var t = ev.t;
      if (ev.type === 'boundary') {
        boundaryReached = true;
        if (cfg.hardBoundary) {
          for (var k = 0; k < requests.length; k++) {
            var rr = requests[k];
            if (!rr.finished && rr.t0 >= SIM_WARMUP - SIM_EPS && rr.t0 < SIM_BOUNDARY - SIM_EPS) interrupted++;
          }
          stopped = true;
        }
      } else if (ev.type === 'vu_start') {
        if (!boundaryReached && canStart(t)) startAttempt(ev.data, 0, t);
      } else if (ev.type === 'open_arrive') {
        if (!boundaryReached && canStart(t)) {
          startAttempt(null, 0, t);
          schedule(t + expInterval(cfg.lambda), 'open_arrive', null);
        }
      } else if (ev.type === 'timeout') {
        var treq = ev.data;
        if (treq.finished || treq.cancelled) continue;
        if (cfg.behavior === 'error') {
          treq.timedOut = true;
          finish(treq, t, false);
        } else {
          treq.timedOut = true;
          treq.fallback = true;
          if (treq.phase === 'dep') {
            treq.fallbackUsed = true;
            enqueueCpu(treq, 'assemble', t);
          }
        }
      } else if (ev.type === 'dep_done') {
        var dreq = ev.data;
        if (dreq.finished || dreq.cancelled || dreq.phase !== 'dep') continue;
        enqueueCpu(dreq, 'assemble', t);
      } else if (ev.type === 'cpu_done') {
        var job = ev.data;
        cpuJob = null;
        var creq = job.req;
        if (creq.finished || creq.cancelled) { pumpCpu(t); continue; }
        if (job.phase === 'parse') {
          if (creq.fallback) {
            creq.fallbackUsed = true;
            enqueueCpu(creq, 'assemble', t);
          } else {
            creq.phase = 'dep';
            schedule(t + depS, 'dep_done', creq);
          }
          pumpCpu(t);
        } else {
          creq.q1Bad = !!(creq.fallbackUsed && cfg.behavior === 'fallback-defect');
          finish(creq, t, true);
          pumpCpu(t);
        }
      }
    }

    /* --- Метрики отчёта --- */
    var n = recorded.length;
    var lat = recorded.map(function (a) { return a.latMs; }).sort(function (a, b) { return a - b; });
    var sumLat = 0;
    for (var s = 0; s < n; s++) sumLat += lat[s];
    var meanMs = n ? sumLat / n : 0;
    var httpErrors = 0, httpSuccess = 0, businessSuccess = 0, q1BadResponses = 0, retries = 0, fallbacks = 0, timeoutsEnded = 0;
    for (var j = 0; j < n; j++) {
      var a = recorded[j];
      if (a.httpOk) httpSuccess++; else httpErrors++;
      if (a.httpOk && !a.q1Bad) businessSuccess++;
      if (a.httpOk && a.q1Bad) q1BadResponses++;
      if (a.attemptNo > 0) retries++;
      if (a.fallback) fallbacks++;
      if (a.timedOut) timeoutsEnded++;
    }
    var p50 = percentileOf(lat, 0.50, cfg.p95Method);
    var p95 = percentileOf(lat, 0.95, cfg.p95Method);
    var p99 = percentileOf(lat, 0.99, cfg.p95Method);
    var p95Nearest = percentileOf(lat, 0.95, 'nearest');
    var p95Linear = percentileOf(lat, 0.95, 'linear');
    var maxMs = n ? lat[n - 1] : 0;
    var errorRatePct = n ? httpErrors / n * 100 : 0;
    var businessPct = n ? businessSuccess / n * 100 : 0;
    var httpPct = n ? httpSuccess / n * 100 : 0;
    var rps = n / SIM_WINDOW;
    var meanRS = meanMs / 1000;
    var inflightAvg = rps * meanRS;

    /* --- Q1: что реально проверено --- */
    var successes = [];
    for (var q = 0; q < recorded.length; q++) if (recorded[q].httpOk) successes.push(recorded[q]);
    var q1 = { scope: cfg.q1, totalSuccess: successes.length, checked: 0, badFound: 0, verdict: 'inconclusive' };
    if (cfg.q1 === 'all') {
      q1.checked = successes.length;
      for (var qa = 0; qa < successes.length; qa++) if (successes[qa].q1Bad) q1.badFound++;
    } else if (cfg.q1 === 'sample5') {
      var kSize = Math.min(successes.length, Math.max(1, Math.ceil(successes.length * 0.05)));
      q1.checked = successes.length ? kSize : 0;
      for (var qs = 0; qs < q1.checked; qs++) if (successes[qs].q1Bad) q1.badFound++;
    }
    if (q1.checked === 0) q1.verdict = 'inconclusive';
    else if (q1.badFound > 0) q1.verdict = 'fail';
    else if (cfg.q1 === 'all') q1.verdict = 'pass';
    else q1.verdict = 'inconclusive';

    /* --- Загрузка CPU по секундным корзинам окна [60; 660] --- */
    var buckets = [];
    for (var bi0 = 0; bi0 < SIM_WINDOW; bi0++) buckets.push(0);
    for (var c = 0; c < cpuSegments.length; c++) {
      var seg = cpuSegments[c];
      var s0 = Math.max(seg[0], SIM_WARMUP), e0 = Math.min(seg[1], SIM_BOUNDARY);
      if (e0 <= s0) continue;
      var b0 = Math.floor(s0 - SIM_WARMUP), b1 = Math.floor(e0 - SIM_WARMUP - 1e-12);
      for (var b = b0; b <= b1 && b < SIM_WINDOW; b++) {
        if (b < 0) continue;
        var bs = SIM_WARMUP + b, be = bs + 1;
        var ov = Math.min(e0, be) - Math.max(s0, bs);
        if (ov > 0) buckets[b] += ov;
      }
    }
    var busy = 0, peak = 0;
    for (var bi = 0; bi < SIM_WINDOW; bi++) { busy += buckets[bi]; if (buckets[bi] > peak) peak = buckets[bi]; }
    var cpuAvgPct = busy / SIM_WINDOW * 100;
    var cpuPeakPct = peak * 100;

    /* --- Закон Литтла --- */
    var pauseMean = cfg.pause === 'uniform' ? 2 : (cfg.pause === 'fixed1' ? 1 : 3);
    var little = { model: cfg.model, meanRS: meanRS, pauseMean: pauseMean };
    if (cfg.model === 'closed') {
      little.N = cfg.vus;
      little.xExpected = cfg.vus / (meanRS + pauseMean);
      little.xT = little.xExpected * SIM_WINDOW;
      little.deviationPct = little.xT > 0 ? (n - little.xT) / little.xT * 100 : 0;
    } else {
      little.lambda = cfg.lambda;
      little.lOpen = cfg.lambda * meanRS;
      little.arrivalsExpected = cfg.lambda * SIM_WINDOW;
    }

    /* --- Статусы по правилам (проверяются и в conclude) --- */
    var p1 = n === 0 ? 'inconclusive' : (p95 <= 1000 + 1e-6 ? 'pass' : 'fail');
    var p2;
    if (n === 0) p2 = 'inconclusive';
    else if (httpErrors * 200 > n) p2 = 'fail';
    else if (cfg.hardBoundary && interrupted > 0) p2 = 'inconclusive';
    else p2 = 'pass';
    var q1v = q1.verdict;
    var overall = (p1 === 'fail' || p2 === 'fail' || q1v === 'fail') ? 'failed'
      : ((p1 === 'inconclusive' || p2 === 'inconclusive' || q1v === 'inconclusive') ? 'inconclusive' : 'passed');
    var decision = overall === 'failed' ? 'fix' : (overall === 'inconclusive' ? 'limited' : 'release');

    return {
      metrics: {
        eventsProcessed: eventsProcessed,
        attempts: n, httpErrors: httpErrors, httpSuccess: httpSuccess, httpSuccessPct: httpPct,
        errorRatePct: errorRatePct, businessSuccess: businessSuccess, businessSuccessPct: businessPct,
        q1BadResponses: q1BadResponses, lostSlides: q1BadResponses * 2, retries: retries,
        fallbacks: fallbacks, timeoutsEnded: timeoutsEnded, interrupted: interrupted,
        meanMs: meanMs, p50Ms: p50, p95Ms: p95, p99Ms: p99, maxMs: maxMs,
        p95NearestMs: p95Nearest, p95LinearMs: p95Linear,
        rps: rps, inflightAvg: inflightAvg, cpuAvgPct: cpuAvgPct, cpuPeakPct: cpuPeakPct,
        queueMaxPool: maxSlotQueue, queueMaxCpu: maxCpuQueue, q1: q1, little: little
      },
      eval: { p1: p1, p2: p2, q1: q1v, overall: overall, decision: decision }
    };
  }

  /* =====================================================================
   * Конфигурации модели, подписи и отчёт
   * ===================================================================== */

  var BEHAVIOR_LABELS = {
    'error': 'ошибка запроса (тайм-аут)',
    'fallback-full': 'запасной режим: полный документ + предупреждение',
    'fallback-defect': 'запасной режим с дефектом: HTTP 200 без слайдов 29–30'
  };
  var Q1_LABELS = {
    none: 'не проводилась',
    all: 'все успешные ответы',
    sample5: 'выборка 5% (первые 5% успешных)'
  };
  var STATUS_OPTS = [
    { value: 'pass', label: 'соответствует' },
    { value: 'fail', label: 'не соответствует' },
    { value: 'inconclusive', label: 'недостаточно данных' }
  ];
  var STATUS_SHORT = { pass: 'соответствует', fail: 'не соответствует', inconclusive: 'недостаточно данных' };
  var OVERALL_SHORT = { passed: 'пройдено', failed: 'провалено', inconclusive: 'недостаточно данных' };
  var DECISION_OPTS = [
    { value: 'release', label: 'выпускать' },
    { value: 'limited', label: 'выпускать с ограничениями' },
    { value: 'hold', label: 'удержать' },
    { value: 'fix', label: 'исправить' },
    { value: 'no_decision', label: 'решение не принято' }
  ];
  var DECISION_SHORT = {
    release: 'выпускать', limited: 'выпускать с ограничениями', hold: 'удержать',
    fix: 'исправить', no_decision: 'решение не принято'
  };

  function baseConfig() {
    return {
      model: 'closed', vus: 20, pause: 'uniform', lambda: 8, slides: 30, depMs: 50,
      pool: 0, timeoutMs: 5000, retries: 0, behavior: 'error', q1: 'none',
      hardBoundary: false, p95Method: 'linear'
    };
  }

  var BASIC_PRESETS = [
    {
      id: 'base', title: 'Базовый профиль лекции',
      note: 'Закрытая модель, 20 VU, пауза 1–3 с, 30 слайдов, тема 50 мс, пул без ограничения, тайм-аут 5 с, ретраи 0, при тайм-ауте — ошибка, Q1 не проводилась.',
      config: baseConfig()
    },
    {
      id: 'q1defect', title: 'Q1-дефект под зелёным P1/P2',
      note: 'Закрытая модель, 20 VU, 30 слайдов, тема 3 000 мс, пул 4, тайм-аут 0,5 с, запасной режим с дефектом (HTTP 200, но без слайдов 29–30), Q1 — все успешные ответы.',
      config: {
        model: 'closed', vus: 20, pause: 'uniform', lambda: 8, slides: 30, depMs: 3000,
        pool: 4, timeoutMs: 500, retries: 0, behavior: 'fallback-defect', q1: 'all',
        hardBoundary: false, p95Method: 'linear'
      }
    },
    {
      id: 'timeout', title: 'Медленная тема и тайм-аут 2 с',
      note: 'Закрытая модель, 20 VU, 30 слайдов, тема 3 000 мс, пул 4, тайм-аут 2 с, при тайм-ауте — ошибка запроса, Q1 не проводилась.',
      config: {
        model: 'closed', vus: 20, pause: 'uniform', lambda: 8, slides: 30, depMs: 3000,
        pool: 4, timeoutMs: 2000, retries: 0, behavior: 'error', q1: 'none',
        hardBoundary: false, p95Method: 'linear'
      }
    }
  ];

  /* «Чужой профиль» продвинутого уровня: Q1-дефект + неверные настройки
   * (60 слайдов, пул 4, тайм-аут 2 с, ретрай 1, жёсткая граница окна).
   * Итог: P1 — не соответствует, P2 — недостаточно данных (K > 0 при доле
   * HTTP-ошибок 0%), Q1 — не соответствует; решение — исправить. */
  var ADV_TARGET = {
    model: 'closed', vus: 20, pause: 'uniform', lambda: 8, slides: 60, depMs: 3000,
    pool: 4, timeoutMs: 2000, retries: 1, behavior: 'fallback-defect', q1: 'all',
    hardBoundary: true, p95Method: 'linear'
  };

  function normalizeConfig(raw) {
    var d = baseConfig();
    if (!raw || typeof raw !== 'object') return d;
    d.model = raw.model === 'open' ? 'open' : 'closed';
    d.vus = [10, 20, 40].indexOf(Number(raw.vus)) !== -1 ? Number(raw.vus) : 20;
    d.pause = ['uniform', 'fixed1', 'fixed3'].indexOf(raw.pause) !== -1 ? raw.pause : 'uniform';
    d.lambda = [4, 8, 12].indexOf(Number(raw.lambda)) !== -1 ? Number(raw.lambda) : 8;
    d.slides = Number(raw.slides) === 60 ? 60 : 30;
    d.depMs = Number(raw.depMs) === 3000 ? 3000 : 50;
    d.pool = [0, 4, 1].indexOf(Number(raw.pool)) !== -1 ? Number(raw.pool) : 0;
    d.timeoutMs = [5000, 2000, 500].indexOf(Number(raw.timeoutMs)) !== -1 ? Number(raw.timeoutMs) : 5000;
    d.retries = Number(raw.retries) === 1 ? 1 : 0;
    d.behavior = ['error', 'fallback-full', 'fallback-defect'].indexOf(raw.behavior) !== -1 ? raw.behavior : 'error';
    d.q1 = ['none', 'all', 'sample5'].indexOf(raw.q1) !== -1 ? raw.q1 : 'none';
    d.hardBoundary = raw.hardBoundary === true;
    d.p95Method = raw.p95Method === 'nearest' ? 'nearest' : 'linear';
    return d;
  }
  function configKey(c) {
    return [c.model, c.vus, c.pause, c.lambda, c.slides, c.depMs, c.pool, c.timeoutMs,
      c.retries, c.behavior, c.q1, c.hardBoundary ? 'hard' : 'drain'].join('|');
  }
  function seedForConfig(c, offset) {
    return (hashStr(configKey(c)) + (offset || 0) * 2654435761) >>> 0;
  }
  function runModelSim(cfg, offset) {
    var c = normalizeConfig(cfg);
    var seed = seedForConfig(c, offset);
    var simCfg = cloneJson(c);
    simCfg.seed = seed;
    var res = simulateLoad(simCfg);
    return {
      runId: configKey(c) + '#' + seed,
      config: c,
      seed: seed,
      metrics: res.metrics,
      eval: res.eval
    };
  }
  function presetConfig(id) {
    for (var i = 0; i < BASIC_PRESETS.length; i++) if (BASIC_PRESETS[i].id === id) return normalizeConfig(BASIC_PRESETS[i].config);
    return normalizeConfig(BASIC_PRESETS[0].config);
  }
  function describeConfig(c) {
    var parts = [];
    if (c.model === 'closed') {
      parts.push('закрытая модель: ' + c.vus + ' VU, пауза ' +
        (c.pause === 'uniform' ? 'U(1;3) с' : (c.pause === 'fixed1' ? 'ровно 1 с' : 'ровно 3 с')));
    } else {
      parts.push('открытая модель: λ = ' + c.lambda + ' запр./с');
    }
    parts.push(c.slides + ' слайдов');
    parts.push('тема ' + (c.depMs === 3000 ? '3\u00A0000 мс' : '50 мс'));
    parts.push('пул ' + (c.pool === 0 ? 'без ограничения' : String(c.pool)));
    parts.push('тайм-аут ' + fmtNum(c.timeoutMs / 1000, 1) + ' с');
    parts.push('ретраи ' + c.retries);
    parts.push('при тайм-ауте: ' + BEHAVIOR_LABELS[c.behavior]);
    parts.push('Q1: ' + Q1_LABELS[c.q1]);
    parts.push('окно 600 с: ' + (c.hardBoundary ? 'жёсткая граница' : 'дренаж'));
    return parts.join(' · ');
  }

  function q1ReportLine(run) {
    var q = run.metrics.q1;
    if (q.scope === 'none') return 'не проводилась (0 ответов проверено)';
    if (q.totalSuccess === 0) return 'успешных ответов нет — проверять нечего';
    if (q.scope === 'all') {
      return 'проверены все успешные ответы: ' + fmtInt(q.checked) + ' из ' + fmtInt(q.totalSuccess) +
        '; дефектных (HTTP 200 без слайдов 29–30): ' + fmtInt(q.badFound);
    }
    return 'выборка 5% (первые 5% успешных): проверено ' + fmtInt(q.checked) + ' из ' +
      fmtInt(q.totalSuccess) + '; дефектных: ' + fmtInt(q.badFound);
  }
  function businessLines(run) {
    var q = run.metrics.q1;
    if (q.scope === 'all') {
      if (q.totalSuccess === 0) return { business: 'нет успешных ответов', lost: 'нет данных' };
      return {
        business: fmtInt(run.metrics.businessSuccess) + ' из ' + fmtInt(run.metrics.attempts) +
          ' (' + fmtPct(run.metrics.businessSuccessPct) + ')',
        lost: fmtInt(run.metrics.q1BadResponses) + '\u00A0ответов (слайдов: ' + fmtInt(run.metrics.lostSlides) + ')'
      };
    }
    if (q.scope === 'sample5') {
      if (q.checked === 0) return { business: 'выборка пуста', lost: 'не проверялось' };
      var good = q.checked - q.badFound;
      return {
        business: 'по выборке: ' + fmtInt(good) + ' из ' + fmtInt(q.checked) +
          ' (' + fmtPct(good / q.checked * 100) + '); по всем ответам не измерялось',
        lost: 'в выборке: ' + fmtInt(q.badFound) + '\u00A0ответов (слайдов: ' + fmtInt(q.badFound * 2) + ')'
      };
    }
    return { business: 'не измерялось: Q1 не проводилась', lost: 'не проверялось: Q1 не проводилась' };
  }
  function littleLines(run) {
    var c = run.config, m = run.metrics, L = m.little;
    var lines = [];
    if (c.model === 'closed') {
      lines.push('N = ' + L.N + ' VU; Z̄ = ' + fmtNum(L.pauseMean, 2) + ' с; R̄ = ' + fmtNum(L.meanRS, 3) +
        ' с → X = N / (R̄ + Z̄) = ' + fmtNum(L.xExpected, 2) + ' RPS; X · 600 = ' + fmtInt(L.xT) +
        ' попыток против ' + fmtInt(m.attempts) + ' в отчёте (отклонение ' +
        (L.deviationPct >= 0 ? '+' : '') + fmtNum(L.deviationPct, 1) + '%).');
      lines.push('В полёте: RPS × R̄ = ' + fmtNum(m.rps, 2) + ' × ' + fmtNum(L.meanRS, 3) + ' = ' +
        fmtNum(m.inflightAvg, 2) + ' запроса. Закрытая модель: следующий запрос VU — только после ответа и паузы.');
      if (m.httpErrors > 0) {
        lines.push('Внимание: R̄ включает тайм-ауты (' + fmtInt(m.timeoutsEnded) + '), а ретраи добавляют попытки — сравнение с законом Литтла показывает и влияние ошибок.');
      }
    } else {
      lines.push('λ = ' + L.lambda + ' запр./с; R̄ = ' + fmtNum(L.meanRS, 3) + ' с → L = λ · R̄ = ' +
        fmtNum(L.lOpen, 2) + ' запросов в системе (в полёте RPS × R̄ = ' + fmtNum(m.inflightAvg, 2) + ').');
      lines.push('Прибытий за 600 с ≈ λ · 600 = ' + fmtInt(L.arrivalsExpected) + '; попыток в отчёте ' +
        fmtInt(m.attempts) + ' (ретраи добавляют попытки). Открытая модель: темп задан извне и не снижается при замедлении сервиса.');
    }
    return lines;
  }

  /* =====================================================================
   * Карточки отчётов A–F (ключи — из §6 отчёта)
   * ===================================================================== */

  var REPORT_CARDS = [
    {
      id: 'A',
      title: 'A · Закрытая модель, 20 VU, 30 слайдов',
      facts: [
        ['p95 задержки', '1,90 с (среднее 0,42 с, p99 2,80 с)'],
        ['HTTP-ошибки', '11 из 5\u00A0500 = 0,20%'],
        ['Q1 (содержимое)', 'не проверяли'],
        ['Профиль', '20 VU, пауза 1–3 с, 30 слайдов, 1 vCPU / 512 МБ, 600 с после прогрева 60 с']
      ],
      key: { P1: 'fail', P2: 'pass', Q1: 'inconclusive' },
      statements: [
        { t: 'p95 = 1,90 с > 1,00 с, поэтому P1 — «не соответствует».', ok: true },
        { t: '11 / 5\u00A0500 = 0,20% ≤ 0,5%, поэтому P2 — «соответствует».', ok: true },
        { t: 'Q1 не проверяли, поэтому Q1 — «недостаточно данных», а не «соответствует».', ok: true },
        { t: 'Если нарушен P1, то и P2 автоматически «не соответствует».', ok: false },
        { t: 'Среднее 0,42 с мало́, поэтому P1 можно считать соответствующим.', ok: false }
      ]
    },
    {
      id: 'B',
      title: 'B · Закрытая модель, 20 VU, 30 слайдов',
      facts: [
        ['p95 задержки', '0,94 с (среднее 0,61 с, p99 1,30 с)'],
        ['HTTP-ошибки', '0 из 5\u00A0180 = 0%'],
        ['Q1 (содержимое)', 'не проверяли'],
        ['Профиль', '20 VU, пауза 1–3 с, 30 слайдов, 1 vCPU / 512 МБ, 600 с после прогрева 60 с']
      ],
      key: { P1: 'pass', P2: 'pass', Q1: 'inconclusive' },
      statements: [
        { t: '0,94 с ≤ 1,00 с, поэтому P1 — «соответствует».', ok: true },
        { t: '0 / 5\u00A0180 = 0% ≤ 0,5%, поэтому P2 — «соответствует».', ok: true },
        { t: 'Q1 не проверяли, поэтому Q1 — «недостаточно данных».', ok: true },
        { t: 'Ноль HTTP-ошибок доказывает, что все 30 слайдов на месте.', ok: false },
        { t: 'Раз Q1 не проверяли — это нарушение Q1 («не соответствует»).', ok: false }
      ]
    },
    {
      id: 'C',
      title: 'C · Закрытая модель, 20 VU, 30 слайдов',
      facts: [
        ['p95 задержки', '0,70 с'],
        ['HTTP-ошибки', '0 из 5\u00A0000 = 0%'],
        ['Q1 (содержимое)', 'проверяли: 1 ответ с HTTP 200 без слайдов 29–30; сколько ещё проверено — не указано'],
        ['Профиль', '20 VU, пауза 1–3 с, 30 слайдов, 600 с после прогрева 60 с']
      ],
      key: { P1: 'pass', P2: 'pass', Q1: 'fail' },
      statements: [
        { t: '0,70 с ≤ 1,00 с, поэтому P1 — «соответствует».', ok: true },
        { t: 'HTTP-ошибки: 0 / 5\u00A0000 = 0%, поэтому P2 — «соответствует» (P2 считает только не-HTTP-200 и сетевые ошибки).', ok: true },
        { t: 'Ответ с HTTP 200 без слайдов 29–30 — нарушение Q1 («не соответствует»).', ok: true },
        { t: 'Ответ с HTTP 200 не может быть дефектом содержимого, поэтому Q1 — «соответствует».', ok: false },
        { t: 'Дефект содержимого — это HTTP-ошибка, поэтому P2 — «не соответствует».', ok: false }
      ]
    },
    {
      id: 'D',
      title: 'D · Неполный отчёт',
      facts: [
        ['p95 задержки', 'не выдан (есть только среднее 0,3 с)'],
        ['HTTP-ошибки', '«ошибок нет» — число попыток не указано'],
        ['Q1 (содержимое)', 'не проверяли'],
        ['Профиль', 'не указаны профиль, окно, версия и исходные данные']
      ],
      key: { P1: 'inconclusive', P2: 'inconclusive', Q1: 'inconclusive' },
      statements: [
        { t: 'Без p95 нельзя установить соответствие P1 — «недостаточно данных».', ok: true },
        { t: '«Ошибок нет» без числа попыток не задаёт долю ошибок — P2 «недостаточно данных».', ok: true },
        { t: 'Q1 не проверяли — «недостаточно данных».', ok: true },
        { t: '«Ошибок нет» — то же самое, что 0% ошибок при полном учёте.', ok: false },
        { t: 'Раз ошибок нет, положительное заключение по всем трём критериям обосновано.', ok: false }
      ]
    },
    {
      id: 'E',
      title: 'E · Граница: p95 = 1,00 с и 25 / 5\u00A0000',
      facts: [
        ['p95 задержки', '1,00 с (ровно на границе)'],
        ['HTTP-ошибки', '25 из 5\u00A0000 = 0,50% (ровно на границе)'],
        ['Q1 (содержимое)', 'не проверяли'],
        ['Пороги', 'P1: p95 ≤ 1,00 с; P2: доля ошибок ≤ 0,5%; значения округлены до сотых']
      ],
      key: { P1: 'pass', P2: 'pass', Q1: 'inconclusive' },
      statements: [
        { t: 'p95 = 1,00 с при пороге «≤ 1,00 с» — граница включена, P1 «соответствует».', ok: true },
        { t: '25 / 5\u00A0000 = 0,50% при пороге «≤ 0,5%» — граница включена, P2 «соответствует».', ok: true },
        { t: 'Q1 не проверяли, поэтому Q1 — «недостаточно данных».', ok: true },
        { t: 'p95 ровно 1,00 с — это уже нарушение P1.', ok: false },
        { t: '0,50% ровно на границе — это уже нарушение P2.', ok: false },
        { t: 'Округлённые до сотых значения сверять с исходными не нужно.', ok: false }
      ]
    },
    {
      id: 'F',
      title: 'F · HTTP 200 с {ok:false}: 40 ответов без документа',
      note: 'P2 для F выбирайте по текущему определению P2 из лекции (только не-HTTP-200 и сетевые ошибки); условную альтернативу «ok:false — ошибка P2» отметьте в чек-листе.',
      facts: [
        ['p95 задержки', '0,55 с'],
        ['HTTP-ошибки', '0 из 5\u00A0000 = 0%'],
        ['Ответы с {ok:false}', '40 из 5\u00A0000 = 0,8%: HTTP 200, но документ не собран'],
        ['Q1 (содержимое)', 'проверяли: 40 ответов без документа']
      ],
      key: { P1: 'pass', P2: 'pass', Q1: 'fail' },
      statements: [
        { t: 'По текущему определению P2 (только не-HTTP-200 и сетевая ошибка) 0 / 5\u00A0000 = 0%, поэтому P2 формально «соответствует».', ok: true },
        { t: 'Если команда считает ok:false ошибкой P2, то 40 / 5\u00A0000 = 0,8% > 0,5%, и P2 становится «не соответствует».', ok: true },
        { t: '40 ответов с HTTP 200 и {ok:false} без документа — это Q1 «не соответствует».', ok: true },
        { t: 'HTTP 200 означает, что документ собран успешно.', ok: false },
        { t: 'p95 = 0,55 с > 1,00 с, поэтому P1 — «не соответствует».', ok: false },
        { t: 'Наивный k6-сценарий, проверяющий только status == 200, посчитает эти 40 ответов успешными.', ok: true }
      ]
    }
  ];

  var STATUS_KEYS = ['P1', 'P2', 'Q1'];
  var CRITERIA_HINTS = {
    P1: 'P1 — сравнение p95 с порогом 1,00 с по правилу «≤». Если p95 не выдан, данных для P1 нет.',
    P2: 'P2 — доля HTTP-ошибок (не-HTTP-200, сетевой сбой, тайм-аут) к числу попыток, порог ≤ 0,5%. HTTP 200 с {ok:false} и потеря слайдов сюда не входят. Без знаменателя долю не посчитать.',
    Q1: 'Q1 — проверка содержимого: все слайды, текст и порядок. Не проверяли — «недостаточно данных»; найден дефектный ответ — «не соответствует».'
  };

  /* =====================================================================
   * Стили (один <style> в root, префикс .t12-)
   * ===================================================================== */

  var STYLE = [
    '.t12-root{display:flex;flex-direction:column;gap:14px;min-width:0}',
    '.t12-root *{min-width:0}',
    '.t12-root h2{margin:0 0 6px}',
    '.t12-root h3{margin:0 0 6px;font-size:1.02rem}',
    '.t12-root p{margin:0 0 8px}',
    '.t12-root p:last-child{margin-bottom:0}',
    '.t12-level-row{display:flex;flex-direction:column;gap:8px}',
    '.t12-levels{border:1px solid var(--border);border-radius:10px;padding:8px 12px;margin:0;display:flex;flex-wrap:wrap;gap:4px 16px;align-items:center}',
    '.t12-levels legend{font-weight:700;padding:0 4px}',
    '.t12-radio-card{display:flex;gap:10px;align-items:flex-start;padding:9px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt);cursor:pointer;min-height:44px}',
    '.t12-radio-card input{margin-top:4px;flex:none}',
    '.t12-radio-card strong{display:block}',
    '.t12-radio-card span{display:block}',
    '.t12-preset-list{display:flex;flex-direction:column;gap:8px;margin-top:6px}',
    '.t12-steps{display:flex;flex-wrap:wrap;gap:8px}',
    '.t12-step[aria-current="step"]{background:var(--accent-soft);border-color:var(--accent);color:var(--accent-strong)}',
    '.t12-stage{display:flex;flex-direction:column;gap:10px}',
    '.t12-stage[hidden]{display:none}',
    '.t12-card{border:1px solid var(--border);border-radius:12px;padding:14px;background:var(--panel-alt);display:flex;flex-direction:column;gap:10px}',
    '.t12-card-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between}',
    '.t12-card-head h3{margin:0}',
    '.t12-badge{white-space:normal;background:#e8ecf2;border-color:#aeb9c8;color:#2c3949}',
    '.t12-badge-ok{background:var(--ok-bg);border-color:var(--ok-border);color:var(--ok)}',
    '.t12-badge-err{background:var(--err-bg);border-color:var(--err-border);color:var(--err)}',
    '.t12-facts{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:6px 12px;margin:0}',
    '.t12-fact{background:var(--panel);border:1px solid var(--border);border-radius:8px;padding:6px 10px}',
    '.t12-fact dt{font-size:.76rem;text-transform:uppercase;letter-spacing:.03em;color:var(--muted);font-weight:700}',
    '.t12-fact dd{margin:2px 0 0;font-weight:600;overflow-wrap:anywhere}',
    '.t12-fieldset{border:1px solid var(--border);border-radius:10px;padding:8px 12px 10px;margin:0}',
    '.t12-fieldset>legend{font-weight:700;padding:0 4px}',
    '.t12-check-list{display:flex;flex-direction:column;gap:2px}',
    '.t12-check-list .check-label{align-items:flex-start;font-weight:500;min-height:44px}',
    '.t12-check-list input{margin-top:5px;flex:none}',
    '.t12-option-list{display:flex;flex-direction:column;gap:2px}',
    '.t12-option-list .check-label{align-items:flex-start;font-weight:500;min-height:44px}',
    '.t12-option-list input{margin-top:5px;flex:none}',
    '.t12-feedback{display:flex;flex-direction:column;gap:8px}',
    '.t12-feedback:empty{display:none}',
    '.t12-feedback-note{font-size:.9rem;color:var(--muted)}',
    '.t12-inline-hint{background:var(--info-bg);border-left:4px solid var(--info-border);color:var(--info);padding:8px 12px;border-radius:8px}',
    '.t12-brief{border:1px dashed var(--border-strong);border-radius:10px;padding:10px 12px;background:var(--panel-alt);overflow-wrap:anywhere}',
    '.t12-run-box{display:flex;flex-direction:column;gap:10px}',
    '.t12-report-head{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
    '.t12-table{min-width:620px}',
    '.t12-table tbody th[scope="row"]{white-space:normal;font-weight:600;width:32%}',
    '.t12-adv-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px}',
    '.t12-num-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px}',
    '.t12-progress-list{list-style:none;padding-left:0;margin:0;display:flex;flex-direction:column;gap:4px}',
    '.t12-progress-list li{padding-left:0}',
    '.t12-done:empty{display:none}',
    '.t12-rule-list{margin:6px 0 0;padding-left:20px}',
    '.t12-formula{background:var(--panel-alt);border:1px solid var(--border);border-radius:8px;padding:8px 12px;margin:0}',
    '.t12-formula p{margin:0 0 6px}',
    '.t12-formula p:last-child{margin-bottom:0}',
    '.t12-summary-box{display:flex;flex-direction:column;gap:8px}',
    '.t12-lat-list{font-family:var(--mono);font-size:.9rem;background:var(--panel-alt);border:1px solid var(--border);border-radius:8px;padding:8px 10px;overflow-wrap:anywhere}',
    '.t12-mark-ok{color:var(--ok);font-weight:700}',
    '.t12-mark-err{color:var(--err);font-weight:700}',
    '.t12-item-list{list-style:none;padding-left:0;margin:4px 0 0;display:flex;flex-direction:column;gap:3px}',
    '.t12-item-list li{padding-left:0}',
    '@media (max-width:760px){.t12-facts,.t12-adv-grid,.t12-num-grid{grid-template-columns:minmax(0,1fr)}}',
    '@media (max-width:560px){.t12-steps .btn{flex:1 1 100%}.t12-card{padding:12px}.t12-levels{flex-direction:column;align-items:flex-start}}'
  ].join('\n');

  /* =====================================================================
   * Паспорт: варианты полей и проверка по ключам
   * ===================================================================== */

  var GOAL_OPTIONS = [
    { value: 'assess', text: 'Оценить задержку и долю ошибок сборки при заданном профиле и проверить сохранность содержимого (Q1)' },
    { value: 'any', text: 'Доказать, что сервис выдержит любую нагрузку' },
    { value: 'typing', text: 'Измерить скорость набора текста пользователем' },
    { value: 'cause', text: 'Приписать причину замедления одной настройкой без повторного прогона' }
  ];
  var OBS_OPTIONS = [
    { id: 'p95', text: 'p95 и p99 задержки', ok: true },
    { id: 'mean', text: 'среднее и максимум задержки', ok: true },
    { id: 'http', text: 'доля HTTP-ошибок (не-HTTP-200, тайм-аут)', ok: true },
    { id: 'retry', text: 'число ретраев', ok: true },
    { id: 'rps', text: 'RPS и среднее число запросов «в полёте»', ok: true },
    { id: 'version', text: 'точная версия сборки v1.4.0 (20261206)', ok: false },
    { id: 'cause', text: 'доказанная причина задержки', ok: false }
  ];
  var THRESHOLD_OPTIONS = [
    { value: 'a', text: 'P1: p95 ≤ 1,00 с; P2: доля HTTP-ошибок ≤ 0,5%; Q1: все слайды, текст и порядок' },
    { value: 'b', text: 'P1: p95 < 1,00 с; P2: доля ошибок < 0,5%; Q1: все слайды' },
    { value: 'c', text: 'P1: среднее ≤ 1,00 с; P2: доля любых дефектов ≤ 0,5%; Q1 проверять не обязательно' },
    { value: 'd', text: 'P1: p95 ≤ 1,00 с; P2: доля HTTP-ошибок ≤ 5%; Q1: все слайды' }
  ];
  var OBJECT_OPTIONS = [
    { value: 'a', text: 'Учебный сервис сборки презентаций; версия v1.4, точный идентификатор сборки не выдан; Node 20; 1 vCPU / 512 МБ' },
    { value: 'b', text: 'Учебный сервис сборки презентаций; версия v1.4.0 (сборка 20261206); Node 20; 1 vCPU / 512 МБ' },
    { value: 'c', text: 'Реальный konspekt-app, commit d0c0212; 1 vCPU / 512 МБ' },
    { value: 'd', text: 'Учебный сервис сборки презентаций; версия и среда не важны' }
  ];
  function reproOptions(slides) {
    return [
      { id: 'doc', text: 'фиксированный конспект (' + slides + ' слайдов) и эталон для Q1', ok: true },
      { id: 'scenario', text: 'сценарий нагрузки: профиль, seed и параметры модели', ok: true },
      { id: 'report', text: 'исходный отчёт с метриками этого запуска', ok: true },
      { id: 'table', text: 'одна итоговая таблица: по ней прогон воспроизводится без конспекта, эталона и сценария', ok: false },
      { id: 'promise', text: 'обещание разработчика, что после исправления будет быстрее', ok: false }
    ];
  }

  function shuffleDeterministic(list, salt) {
    var arr = list.slice();
    var seed = hashStr(salt);
    for (var k = arr.length - 1; k > 0; k--) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      var r = seed % (k + 1);
      var tmp = arr[k]; arr[k] = arr[r]; arr[r] = tmp;
    }
    return arr;
  }

  function profileOptions(cfg) {
    var correctText = describeConfig(cfg);
    var list = [{ value: 'correct', text: correctText }];
    function addMut(mut, value) {
      var t = describeConfig(mut);
      if (t === correctText) return;
      for (var i = 0; i < list.length; i++) if (list[i].text === t) return;
      list.push({ value: value, text: t });
    }
    var m1 = cloneJson(cfg);
    if (m1.model === 'closed') {
      m1.pause = m1.pause === 'uniform' ? 'fixed1' : (m1.pause === 'fixed1' ? 'fixed3' : 'uniform');
    } else {
      m1.lambda = m1.lambda === 8 ? 4 : 8;
    }
    addMut(m1, 'm1');
    var m2 = cloneJson(cfg);
    m2.pool = m2.pool === 0 ? 4 : (m2.pool === 4 ? 1 : 0);
    addMut(m2, 'm2');
    var m3 = cloneJson(cfg);
    m3.timeoutMs = m3.timeoutMs === 5000 ? 2000 : (m3.timeoutMs === 2000 ? 500 : 5000);
    addMut(m3, 'm3');
    var lectureText = describeConfig(BASIC_PRESETS[0].config);
    if (lectureText !== correctText) {
      var exists = false;
      for (var j = 0; j < list.length; j++) if (list[j].text === lectureText) exists = true;
      if (!exists) list.push({ value: 'lecture', text: lectureText + ' (профиль лекции)' });
    }
    return shuffleDeterministic(list, correctText + '|profile-order');
  }

  function lectureValueFor(cfg) {
    if (describeConfig(cfg) === describeConfig(BASIC_PRESETS[0].config)) return 'correct';
    var opts = profileOptions(cfg);
    var lectureText = describeConfig(BASIC_PRESETS[0].config);
    for (var i = 0; i < opts.length; i++) if (opts[i].text.indexOf(lectureText) === 0) return opts[i].value;
    return 'correct';
  }

  function durationOptions(run) {
    return [
      { value: 'drain', text: '60 с прогрева (вне отчёта) + 600 с измерения; незавершённые к границе попытки дождались завершения и учтены (дренаж, K = 0)' },
      { value: 'hard', text: '60 с прогрева (вне отчёта) + 600 с измерения; жёсткая граница окна: незавершённые к границе попытки не учтены (K = ' + run.metrics.interrupted + ')' },
      { value: 'all660', text: '660 с вместе: прогрев входит в отчёт' },
      { value: 'wrong540', text: '600 с вместе с прогревом: в отчёт входит 540 с измерения' },
      { value: 'none', text: 'Прогрев и окно не заданы' }
    ];
  }

  function validatePassport(run, pp) {
    var c = run.config, m = run.metrics, wrong = [];
    if (pp.goal !== 'assess') {
      wrong.push({ label: 'Цель', hint: 'Цель нагрузочного испытания — оценить задержку и долю ошибок при заданном профиле и проверить сохранность содержимого (Q1), а не доказать «любую нагрузку» и не приписать причину без повторного прогона.' });
    }
    if (pp.profile !== 'correct') {
      wrong.push({ label: 'Профиль и среда', hint: 'Выбранное описание не совпадает с фактическим запуском: сверьте модель нагрузки, N или λ, паузу, число слайдов, тему, пул, тайм-аут, ретраи, поведение при тайм-ауте, Q1 и границу окна.' });
    }
    var durKey = c.hardBoundary ? 'hard' : 'drain';
    if (pp.duration !== durKey) {
      wrong.push({ label: 'Длительность', hint: 'Прогрев 60 с идёт вне отчёта, измерение — 600 с. ' + (c.hardBoundary ? 'При жёсткой границе незавершённые к 600 с попытки не учтены (K = ' + m.interrupted + ').' : 'При дренаже незавершённые попытки дожидаются завершения и учитываются (K = 0).') });
    }
    var obsOk = pp.observations.length === OBS_OPTIONS.filter(function (o) { return o.ok; }).length &&
      OBS_OPTIONS.every(function (o) { return (pp.observations.indexOf(o.id) !== -1) === !!o.ok; });
    if (!obsOk) {
      wrong.push({ label: 'Наблюдения', hint: 'В отчёте модели есть p95/p99, среднее и максимум, доля HTTP-ошибок, число ретраев, RPS и запросы «в полёте». Точной версии сборки и доказанной причины задержки в отчёте нет.' });
    }
    if (pp.thresholds !== 'a') {
      wrong.push({ label: 'Пороги', hint: 'Пороги: P1 — p95 ≤ 1,00 с, P2 — доля HTTP-ошибок ≤ 0,5% (граница включена), Q1 — все слайды, текст и порядок.' });
    }
    if (pp.object !== 'a') {
      wrong.push({ label: 'Объект', hint: 'Это учебный сервис сборки; версия v1.4 без выданного точного идентификатора сборки, Node 20, 1 vCPU / 512 МБ. Сборка 20261206 не выдавалась, и это не измерение реального konspekt-app.' });
    }
    var repOpts = reproOptions(c.slides);
    var repOk = pp.repro.length === repOpts.filter(function (o) { return o.ok; }).length &&
      repOpts.every(function (o) { return (pp.repro.indexOf(o.id) !== -1) === !!o.ok; });
    if (!repOk) {
      wrong.push({ label: 'Материалы повторения', hint: 'Для повторения нужны фиксированный конспект и эталон, сценарий (профиль, seed, параметры) и исходный отчёт. Одна итоговая таблица прогон не воспроизводит.' });
    }
    return wrong;
  }

  function observedForEntry(run) {
    var c = run.config, m = run.metrics, q = m.q1;
    var biz;
    if (q.scope === 'none') biz = 'по бизнес-результату не измерялось (Q1 не проводилась)';
    else if (q.scope === 'all') biz = 'успешных по бизнес-результату ' + fmtInt(m.businessSuccess) + ' из ' + fmtInt(m.attempts) + ' (' + fmtPct(m.businessSuccessPct) + ')';
    else biz = 'по выборке 5%: дефектных ' + fmtInt(q.badFound) + ' из ' + fmtInt(q.checked) + ' (полная доля не измерялась)';
    var mode = c.model === 'closed'
      ? 'закрытая, ' + c.vus + ' VU, пауза ' + (c.pause === 'uniform' ? 'U(1;3)' : (c.pause === 'fixed1' ? '1' : '3')) + ' с'
      : 'открытая, λ=' + c.lambda + '/с';
    var losses = q.scope === 'none' ? 'не проверялось' : (q.scope === 'all' ? fmtInt(m.q1BadResponses) + ' ответов (' + fmtInt(m.lostSlides) + ' слайдов)' : 'в выборке ' + fmtInt(q.badFound) + ' ответов');
    return 'Модель (seed ' + run.seed + '; ' + mode + '; ' + c.slides + ' слайдов; пул ' + (c.pool === 0 ? 'без ограничения' : c.pool) +
      '; тайм-аут ' + fmtNum(c.timeoutMs / 1000, 1) + ' с; ретраи ' + c.retries + '): попыток ' + fmtInt(m.attempts) +
      '; HTTP-ошибок ' + fmtInt(m.httpErrors) + ' (' + fmtPct(m.errorRatePct) + '); HTTP 200 ' + fmtInt(m.httpSuccess) + ' (' + fmtPct(m.httpSuccessPct) + '); ' + biz +
      '; p95 ' + fmtSecFromMs(m.p95Ms) + ' (' + (c.p95Method === 'nearest' ? 'ближайший ранг' : 'линейная интерполяция') + '), p99 ' + fmtSecFromMs(m.p99Ms) +
      '; ретраев ' + fmtInt(m.retries) + '; потерь слайдов 29–30: ' + losses + '; Q1 — ' + STATUS_SHORT[run.eval.q1] + '; прервано K=' + m.interrupted + '.';
  }

  function buildLoadEntry(run, conclusion) {
    return {
      type: 'performance',
      method: 'load-test-passport',
      requirementOrRisk: { text: 'Оценка производительности по паспорту испытания', refs: ['P1', 'P2', 'Q1', 'SLO'] },
      expected: 'P1: p95 ≤ 1,00 с; P2: доля HTTP-ошибок (не-HTTP-200 или тайм-аут) ≤ 0,5%; Q1: все ' + run.config.slides + ' слайдов, текст и порядок.',
      observed: observedForEntry(run),
      conditions: {
        version: 'учебная модель нагрузки (seed фиксирован); реальный контракт /api/build — 200 с ok:false',
        env: 'offline'
      },
      status: run.eval.overall,
      decision: conclusion.decision,
      limitation: String(conclusion.limitation || '').trim(),
      provenance: 'own'
    };
  }

  /* =====================================================================
   * Состояние флагмана
   * ===================================================================== */

  function defaultLoadState() {
    var cards = {};
    REPORT_CARDS.forEach(function (c) {
      cards[c.id] = {
        statuses: { P1: '', P2: '', Q1: '' },
        checks: c.statements.map(function () { return false; }),
        solved: false
      };
    });
    return {
      v: 1,
      level: 'basic',
      stage: 'cards',
      preset: 'base',
      advConfig: cloneJson(ADV_TARGET),
      seedOffset: 0,
      cards: cards,
      run: null,
      passport: {
        goal: '', profile: '', duration: '', observations: [], thresholds: '',
        object: '', repro: [], forRun: null, valid: false
      },
      conclusion: { p1: '', p2: '', q1: '', limitation: '', decision: '', forRun: null, valid: false },
      completed: false
    };
  }

  function hydrateLoadState(raw) {
    var st = defaultLoadState();
    if (!raw || typeof raw !== 'object') return st;
    st.level = raw.level === 'advanced' ? 'advanced' : 'basic';
    st.stage = ['cards', 'model', 'passport', 'conclusion'].indexOf(raw.stage) !== -1 ? raw.stage : 'cards';
    st.completed = raw.completed === true;
    st.seedOffset = (typeof raw.seedOffset === 'number' && isFinite(raw.seedOffset) && raw.seedOffset >= 0) ? Math.floor(raw.seedOffset) : 0;
    if (raw.preset === 'base' || raw.preset === 'q1defect' || raw.preset === 'timeout') st.preset = raw.preset;
    if (raw.advConfig) st.advConfig = normalizeConfig(raw.advConfig);
    if (raw.cards && typeof raw.cards === 'object') {
      REPORT_CARDS.forEach(function (c) {
        var rc = raw.cards[c.id];
        if (!rc || typeof rc !== 'object') return;
        var dst = st.cards[c.id];
        STATUS_KEYS.forEach(function (k) {
          var v = rc.statuses && rc.statuses[k];
          dst.statuses[k] = (v === 'pass' || v === 'fail' || v === 'inconclusive') ? v : '';
        });
        dst.checks = c.statements.map(function (_, i) { return !!(rc.checks && rc.checks[i]); });
        dst.solved = rc.solved === true;
      });
    }
    if (raw.run && typeof raw.run === 'object' && raw.run.config && raw.run.metrics && raw.run.eval) {
      var rc0 = normalizeConfig(raw.run.config);
      var ev = raw.run.eval, mt = raw.run.metrics;
      var evalOk = ev && ['pass', 'fail', 'inconclusive'].indexOf(ev.p1) !== -1 &&
        ['pass', 'fail', 'inconclusive'].indexOf(ev.p2) !== -1 &&
        ['pass', 'fail', 'inconclusive'].indexOf(ev.q1) !== -1 &&
        ['passed', 'failed', 'inconclusive'].indexOf(ev.overall) !== -1 &&
        ['release', 'limited', 'fix'].indexOf(ev.decision) !== -1;
      var metricsOk = mt && typeof mt.attempts === 'number' && mt.q1 && mt.little && typeof mt.eval !== 'function';
      if (evalOk && metricsOk && configKey(rc0) === configKey(raw.run.config) && typeof raw.run.seed === 'number') {
        st.run = raw.run;
      }
    }
    var rp = raw.passport && typeof raw.passport === 'object' ? raw.passport : {};
    st.passport = {
      goal: typeof rp.goal === 'string' ? rp.goal : '',
      profile: typeof rp.profile === 'string' ? rp.profile : '',
      duration: typeof rp.duration === 'string' ? rp.duration : '',
      observations: Array.isArray(rp.observations) ? rp.observations.filter(function (x) { return typeof x === 'string'; }) : [],
      thresholds: typeof rp.thresholds === 'string' ? rp.thresholds : '',
      object: typeof rp.object === 'string' ? rp.object : '',
      repro: Array.isArray(rp.repro) ? rp.repro.filter(function (x) { return typeof x === 'string'; }) : [],
      forRun: typeof rp.forRun === 'string' ? rp.forRun : null,
      valid: rp.valid === true
    };
    var rcn = raw.conclusion && typeof raw.conclusion === 'object' ? raw.conclusion : {};
    st.conclusion = {
      p1: (rcn.p1 === 'pass' || rcn.p1 === 'fail' || rcn.p1 === 'inconclusive') ? rcn.p1 : '',
      p2: (rcn.p2 === 'pass' || rcn.p2 === 'fail' || rcn.p2 === 'inconclusive') ? rcn.p2 : '',
      q1: (rcn.q1 === 'pass' || rcn.q1 === 'fail' || rcn.q1 === 'inconclusive') ? rcn.q1 : '',
      limitation: typeof rcn.limitation === 'string' ? rcn.limitation.slice(0, 600) : '',
      decision: typeof rcn.decision === 'string' ? rcn.decision : '',
      forRun: typeof rcn.forRun === 'string' ? rcn.forRun : null,
      valid: rcn.valid === true
    };
    return st;
  }

  /* =====================================================================
   * Тренажёр 1 (флагман): t12-load-polygon
   * ===================================================================== */

  function mountLoadPolygon(root, api) {
    var h = api.h;
    var state = hydrateLoadState(api.loadState(null));
    function save() { api.saveState(state); }
    function clearNode(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }

    root.appendChild(h('style', { text: STYLE }));
    var wrap = h('div', { class: 't12-root t12-polygon' });
    root.appendChild(wrap);

    /* --- Уровень --- */
    var levelDesc = h('p', { class: 'small muted' });
    var levelBox = h('fieldset', { class: 't12-levels' }, h('legend', null, 'Уровень сложности'));
    [['basic', 'Базовый: готовые параметры модели и подсказки'], ['advanced', 'Продвинутый: свободные настройки, Q1-дефект и неверные настройки']].forEach(function (o) {
      var input = h('input', {
        type: 'radio', name: 't12-level', value: o[0], checked: state.level === o[0],
        onchange: function () {
          if (!input.checked) return;
          state.level = o[0]; save();
          updateLevelUI();
          api.setResult('Уровень: ' + (o[0] === 'basic' ? 'базовый' : 'продвинутый') + '. ' + (o[0] === 'basic' ? 'Доступны готовые профили и подсказки.' : 'Доступны все настройки; для зачёта нужен запуск «чужого профиля» с Q1-дефектом и жёсткой границей.'), 'info');
        }
      });
      levelBox.appendChild(h('label', { class: 'check-label' }, input, ' ', h('span', null, o[1])));
    });
    wrap.appendChild(h('section', { class: 'panel t12-level-row', 'aria-label': 'Выбор уровня' }, levelBox, levelDesc));

    /* --- Плашка честности --- */
    wrap.appendChild(h('div', { class: 'warn-box' },
      h('p', null, h('strong', null, 'Что здесь настоящее, а что — модель. '),
        'Карточки A–F — готовые учебные отчёты из разбора занятия. Полигон нагрузки — локальная дискретная модель очереди в браузере: она не отправляет сетевых запросов, не нагружает реальный сервис и не измеряет konspekt-app. Все числа модели воспроизводимы по seed.')));

    /* --- Навигация по этапам --- */
    var navDefs = [
      { key: 'cards', num: '1', label: 'Карточки A–F' },
      { key: 'model', num: '2', label: 'Полигон нагрузки' },
      { key: 'passport', num: '3', label: 'Паспорт' },
      { key: 'conclusion', num: '4', label: 'Заключение' }
    ];
    var navButtons = {};
    var nav = h('nav', { class: 't12-steps', 'aria-label': 'Этапы тренажёра' });
    navDefs.forEach(function (d) {
      var btn = h('button', { type: 'button', class: 'btn t12-step', 'aria-controls': 't12-stage-' + d.key }, d.num + '. ' + d.label);
      btn.addEventListener('click', function () { showStage(d.key, true); });
      navButtons[d.key] = btn;
      nav.appendChild(btn);
    });
    wrap.appendChild(nav);

    var stages = {
      cards: h('section', { class: 't12-stage', id: 't12-stage-cards', 'aria-labelledby': 't12-h-cards' }),
      model: h('section', { class: 't12-stage', id: 't12-stage-model', 'aria-labelledby': 't12-h-model' }),
      passport: h('section', { class: 't12-stage', id: 't12-stage-passport', 'aria-labelledby': 't12-h-passport' }),
      conclusion: h('section', { class: 't12-stage', id: 't12-stage-conclusion', 'aria-labelledby': 't12-h-conclusion' })
    };
    wrap.appendChild(stages.cards);
    wrap.appendChild(stages.model);
    wrap.appendChild(stages.passport);
    wrap.appendChild(stages.conclusion);

    function showStage(key, focus) {
      if (!stages[key]) key = 'cards';
      state.stage = key; save();
      Object.keys(stages).forEach(function (k) { stages[k].hidden = k !== key; });
      Object.keys(navButtons).forEach(function (k) {
        if (k === key) navButtons[k].setAttribute('aria-current', 'step');
        else navButtons[k].removeAttribute('aria-current');
      });
      if (focus) {
        var head = stages[key].querySelector('h2');
        if (head) {
          head.setAttribute('tabindex', '-1');
          try { head.focus({ preventScroll: false }); } catch (err) { head.focus(); }
        }
      }
    }

    /* --- Сводка критериев и итог --- */
    var criteriaList = h('ul', { class: 't12-progress-list' });
    var criteriaPanel = h('section', { class: 'panel t12-summary-box', 'aria-labelledby': 't12-criteria-title' },
      h('h2', { id: 't12-criteria-title' }, 'Критерии зачёта'),
      criteriaList);
    var doneHost = h('div', { class: 't12-done', role: 'status', 'aria-live': 'polite' });
    wrap.appendChild(criteriaPanel);
    wrap.appendChild(doneHost);

    /* ================= Шаг 1. Карточки A–F ================= */

    function solvedCardsCount() {
      return REPORT_CARDS.filter(function (c) { return state.cards[c.id].solved; }).length;
    }
    function hasAnyCardAnswer(st) {
      return !!(st.statuses.P1 || st.statuses.P2 || st.statuses.Q1) || st.checks.some(Boolean);
    }
    function setCardBadge(badge, id, st) {
      if (st.solved) {
        badge.textContent = 'Карточка ' + id + ': проверено ✓';
        badge.className = 'badge t12-badge t12-badge-ok';
      } else if (hasAnyCardAnswer(st)) {
        badge.textContent = 'Карточка ' + id + ': есть ответы, не проверено';
        badge.className = 'badge t12-badge';
      } else {
        badge.textContent = 'Карточка ' + id + ': не проверено';
        badge.className = 'badge t12-badge';
      }
    }

    function checkCard(card, st, badge, feedback) {
      var wrongStatus = STATUS_KEYS.filter(function (k) { return st.statuses[k] !== card.key[k]; });
      var wrongChecks = [];
      card.statements.forEach(function (s, i) { if (!!st.checks[i] !== !!s.ok) wrongChecks.push(i); });
      clearNode(feedback);
      feedback.className = 't12-feedback';
      if (wrongStatus.length || wrongChecks.length) {
        st.solved = false; save(); setCardBadge(badge, card.id, st);
        var hints = [];
        wrongStatus.forEach(function (k) {
          var hline = CRITERIA_HINTS[k];
          if (card.id === 'F' && k === 'P2') hline = 'Для F выберите статус P2 по текущему определению P2 из лекции (только не-HTTP-200 и сетевые ошибки); условную альтернативу «ok:false — ошибка P2» отметьте в чек-листе.';
          if (hints.indexOf(hline) === -1) hints.push(hline);
        });
        if (wrongChecks.length) hints.push('В обосновании отмечайте только верные утверждения (их может быть несколько) и не отмечайте ложные: перечитайте числа в карточке и правило.');
        var parts = [];
        if (wrongStatus.length) parts.push('статусы: ' + wrongStatus.join(', '));
        if (wrongChecks.length) parts.push('обоснование: расхождений ' + wrongChecks.length);
        feedback.appendChild(h('div', { class: 'error-box' },
          h('p', null, h('strong', null, 'Карточка ' + card.id + ' — неверно. '), parts.join('; ') + '.'),
          h('ul', null, hints.map(function (x) { return h('li', null, x); }))));
        api.setResult('Карточка ' + card.id + ': неверно. ' +
          (wrongStatus.length ? 'Проверьте статусы: ' + wrongStatus.join(', ') + '. ' : '') +
          (wrongChecks.length ? 'Пересмотрите обоснование.' : ''), 'error');
        return;
      }
      st.solved = true; save(); setCardBadge(badge, card.id, st);
      feedback.appendChild(h('div', { class: 'ok-box' },
        h('p', null, h('strong', null, 'Карточка ' + card.id + ' — верно. '),
          'P1 — ' + STATUS_SHORT[card.key.P1] + '; P2 — ' + STATUS_SHORT[card.key.P2] + '; Q1 — ' + STATUS_SHORT[card.key.Q1] + '.' +
          (card.id === 'F' ? ' По текущему определению P2 формально соответствует; если команда считает ok:false ошибкой P2, то 0,8% > 0,5% → P2 не соответствует.' : ''))));
      afterCheckSuccess('Карточка ' + card.id + ' проверена верно (' + solvedCardsCount() + ' из ' + REPORT_CARDS.length + ').');
    }

    function buildCard(card) {
      var st = state.cards[card.id];
      var badge = h('span', { class: 'badge t12-badge' });
      var feedback = h('div', { class: 't12-feedback', role: 'status', 'aria-live': 'polite' });
      setCardBadge(badge, card.id, st);
      var facts = h('dl', { class: 't12-facts' }, card.facts.map(function (f) {
        return h('div', { class: 't12-fact' }, h('dt', null, f[0]), h('dd', null, f[1]));
      }));
      function onEdit() {
        st.solved = false; save(); setCardBadge(badge, card.id, st);
        clearNode(feedback);
        if (hasAnyCardAnswer(st)) {
          feedback.className = 't12-feedback t12-feedback-note';
          feedback.appendChild(h('p', null, 'Изменено — нажмите «Проверить карточку ' + card.id + '».'));
        } else {
          feedback.className = 't12-feedback';
        }
      }
      var statusFields = STATUS_KEYS.map(function (k) {
        var id = 't12-card-' + card.id + '-' + k.toLowerCase();
        var sel = h('select', { id: id, onchange: function () { st.statuses[k] = sel.value; onEdit(); } });
        sel.appendChild(h('option', { value: '' }, '— выберите статус —'));
        STATUS_OPTS.forEach(function (o) { sel.appendChild(h('option', { value: o.value }, o.label)); });
        sel.value = st.statuses[k] || '';
        var label = k + ' — ' + (k === 'P1' ? 'p95 ≤ 1,00 с' : (k === 'P2' ? 'доля HTTP-ошибок ≤ 0,5%' : 'все слайды, текст, порядок'));
        return h('div', { class: 'field' }, h('label', { for: id }, label), sel);
      });
      var checks = h('fieldset', { class: 't12-fieldset' },
        h('legend', null, 'Обоснование: отметьте все верные утверждения'),
        h('div', { class: 't12-check-list' }, card.statements.map(function (s, idx) {
          var cbId = 't12-card-' + card.id + '-s' + idx;
          var cb = h('input', {
            type: 'checkbox', id: cbId, checked: !!st.checks[idx],
            onchange: function () { st.checks[idx] = cb.checked; onEdit(); }
          });
          return h('label', { class: 'check-label', for: cbId }, cb, h('span', null, s.t));
        }))
      );
      var checkBtn = h('button', { type: 'button', class: 'btn' }, 'Проверить карточку ' + card.id);
      checkBtn.addEventListener('click', function () { checkCard(card, st, badge, feedback); });
      return h('section', { class: 't12-card', 'aria-labelledby': 't12-card-' + card.id + '-title' },
        h('div', { class: 't12-card-head' },
          h('h3', { id: 't12-card-' + card.id + '-title' }, card.title),
          badge),
        facts,
        card.note ? h('p', { class: 'small muted' }, card.note) : null,
        h('div', { class: 'grid-2' }, statusFields),
        checks,
        h('div', { class: 'button-row' }, checkBtn),
        feedback
      );
    }

    function buildCardsStage(container) {
      container.appendChild(h('h2', { id: 't12-h-cards', tabindex: '-1' }, 'Шаг 1. Карточки отчётов A–F: статусы и обоснование'));
      container.appendChild(h('p', null, 'Для каждого отчёта выставьте три статуса — P1, P2 и Q1 — и отметьте в чек-листе все верные утверждения. Карточка засчитывается, когда и статусы, и обоснование совпадают с ключом.'));
      container.appendChild(h('details', { class: 't12-rules', open: false },
        h('summary', null, 'Правила P1 / P2 / Q1 и решения (открыть)'),
        h('ul', { class: 't12-rule-list' },
          h('li', null, h('strong', null, 'P1 (задержка): '), 'p95 ≤ 1,00 с — «соответствует», иначе «не соответствует». Граница включена. p95 не выдан — «недостаточно данных».'),
          h('li', null, h('strong', null, 'P2 (HTTP-ошибки): '), 'доля не-HTTP-200 и сетевых ошибок/тайм-аутов ≤ 0,5% — «соответствует», иначе «не соответствует». Граница включена. HTTP 200 с {ok:false} или без слайдов — не HTTP-ошибка, это Q1. Без числа попыток долю не посчитать — «недостаточно данных».'),
          h('li', null, h('strong', null, 'Q1 (содержимое): '), 'все слайды, текст и порядок. Не проверяли или нет данных — «недостаточно данных»; найден дефектный ответ (например, HTTP 200 без слайдов 29–30) — «не соответствует».'),
          h('li', null, h('strong', null, 'Решение: '), 'есть «не соответствует» → «исправить»; иначе есть «недостаточно данных» → «выпускать с ограничениями»; все три «соответствует» → «выпускать».')
        )
      ));
      container.appendChild(h('p', { class: 'small t12-inline-hint t12-basic-only' }, 'Подсказка базового уровня: сначала сравните числа с порогами (граница ≤ включена), затем проверьте, какие данные вообще есть. Не путайте «не проверяли» (недостаточно данных) с «нарушено» (не соответствует).'));
      REPORT_CARDS.forEach(function (card) { container.appendChild(buildCard(card)); });
    }

    /* ================= Шаг 2. Полигон нагрузки ================= */

    var modelRunBox = h('div', { class: 't12-run-box', role: 'region', 'aria-label': 'Отчёт локальной модели' });
    var modelSummaryEl = h('p', { class: 'small muted t12-model-summary' });
    var seedInfoEl = h('span', { class: 'small muted' });
    var seedBtn = h('button', { type: 'button', class: 'btn' }, 'Другой сид (+1)');
    var runBtn = h('button', { type: 'button', class: 'btn primary', id: 't12-run' }, 'Запустить модель');
    var basicFormHost = h('div', { class: 't12-model-basic', id: 't12-model-basic' });
    var advFormHost = h('div', { class: 't12-model-adv', id: 't12-model-adv' });
    var advTargetNote = h('p', { class: 'small t12-inline-hint' });
    var advControls = null;

    function currentFormConfig() {
      return state.level === 'advanced' ? normalizeConfig(state.advConfig) : presetConfig(state.preset);
    }

    function collectAdvConfig() {
      var c = baseConfig();
      if (!advControls) return normalizeConfig(state.advConfig);
      c.model = advControls.model.value;
      c.vus = Number(advControls.vus.value);
      c.pause = advControls.pause.value;
      c.lambda = Number(advControls.lambda.value);
      c.slides = Number(advControls.slides.value);
      c.depMs = Number(advControls.depMs.value);
      c.pool = Number(advControls.pool.value);
      c.timeoutMs = Number(advControls.timeoutMs.value);
      c.retries = Number(advControls.retries.value);
      c.behavior = advControls.behavior.value;
      c.q1 = advControls.q1.value;
      c.hardBoundary = !!advControls.hardBoundary.checked;
      c.p95Method = advControls.p95Method.value;
      return normalizeConfig(c);
    }

    function syncAdvDisabled() {
      if (!advControls || !advControls.model) return;
      var open = advControls.model.value === 'open';
      advControls.vus.disabled = open;
      advControls.pause.disabled = open;
      advControls.lambda.disabled = !open;
    }

    function onAdvChange() {
      if (state.level !== 'advanced') return;
      state.advConfig = collectAdvConfig(); save();
      syncAdvDisabled();
      updateModelSummary();
    }

    function renderBasicForm() {
      clearNode(basicFormHost);
      basicFormHost.appendChild(h('h3', null, 'Готовый профиль (базовый уровень)'));
      basicFormHost.appendChild(h('p', { class: 'small muted' }, 'Параметры уже заданы. Выберите один из готовых профилей и запустите модель — отчёт появится ниже.'));
      var list = h('div', { class: 't12-preset-list' });
      BASIC_PRESETS.forEach(function (p) {
        var input = h('input', {
          type: 'radio', name: 't12-preset', value: p.id, checked: state.preset === p.id,
          onchange: function () { if (input.checked) { state.preset = p.id; save(); updateModelSummary(); } }
        });
        list.appendChild(h('label', { class: 't12-radio-card' }, input,
          h('span', null, h('strong', null, p.title), h('span', { class: 'small muted' }, p.note))));
      });
      basicFormHost.appendChild(list);
      basicFormHost.appendChild(h('p', { class: 'small t12-inline-hint' }, 'Подсказка базового уровня: после запуска смотрите на p95, долю HTTP-ошибок, число попыток, строку Q1 и K (прервано). Если Q1 не проводилась — это «недостаточно данных», а не «соответствует».'));
    }

    function renderAdvForm() {
      clearNode(advFormHost);
      advControls = {};
      var c = normalizeConfig(state.advConfig);
      advFormHost.appendChild(h('h3', null, 'Настройки профиля (продвинутый уровень)'));
      var grid = h('div', { class: 't12-adv-grid' });
      function addSelect(prop, label, options, hint) {
        var id = 't12-adv-' + prop;
        var sel = h('select', { id: id, onchange: function () { onAdvChange(); } });
        options.forEach(function (o) { sel.appendChild(h('option', { value: String(o[0]) }, o[1])); });
        sel.value = String(c[prop]);
        advControls[prop] = sel;
        grid.appendChild(h('div', { class: 'field' },
          h('label', { for: id }, label), sel, hint ? h('small', null, hint) : null));
      }
      addSelect('model', 'Модель нагрузки', [['closed', 'Закрытая: N VU ждут ответ и спят паузу'], ['open', 'Открытая: λ запросов/с по Пуассону']]);
      addSelect('vus', 'Виртуальных пользователей N (закрытая)', [[10, '10 VU'], [20, '20 VU (как в лекции)'], [40, '40 VU']]);
      addSelect('pause', 'Пауза между запросами (закрытая)', [['uniform', 'U(1;3) с — среднее 2,0 с'], ['fixed1', 'ровно 1 с'], ['fixed3', 'ровно 3 с']]);
      addSelect('lambda', 'Интенсивность λ (открытая), запр./с', [[4, '4'], [8, '8 (как в §6)'], [12, '12']]);
      addSelect('slides', 'Документ', [[30, '30 слайдов (CPU 0,03 с)'], [60, '60 слайдов (CPU 0,06 с)']]);
      addSelect('depMs', 'Зависимость «тема»', [[50, '50 мс — быстрая'], [3000, '3 000 мс — медленная']]);
      addSelect('pool', 'Пул сборки / зависимости (слоты)', [[0, 'без ограничения'], [4, '4 слота'], [1, '1 слот']], 'Одновременные сборки; лишние ждут в очереди FIFO.');
      addSelect('timeoutMs', 'Тайм-аут запроса', [[5000, '5 с'], [2000, '2 с'], [500, '0,5 с']], 'Клиентский предел на весь запрос (очередь + CPU + тема).');
      addSelect('retries', 'Ретраи после ошибки', [[0, '0'], [1, '1']], 'Повтор только после ошибки; HTTP 200 ретрай не запускает.');
      addSelect('behavior', 'Поведение при тайм-ауте', [['error', 'ошибка запроса (тайм-аут)'], ['fallback-full', 'запасной режим: полный документ + предупреждение'], ['fallback-defect', 'запасной режим с дефектом: HTTP 200 без слайдов 29–30']]);
      addSelect('q1', 'Проверка Q1 (содержимое)', [['none', 'не проводилась'], ['all', 'все успешные ответы'], ['sample5', 'выборка 5% (первые 5% успешных)']]);
      addSelect('p95Method', 'Метод p95', [['linear', 'линейная интерполяция p·(n−1) (как k6)'], ['nearest', 'ближайший ранг ⌈0,95·n⌉']]);
      advFormHost.appendChild(grid);
      var hb = h('input', { type: 'checkbox', id: 't12-adv-hard', checked: !!c.hardBoundary, onchange: function () { onAdvChange(); } });
      advControls.hardBoundary = hb;
      advFormHost.appendChild(h('label', { class: 'check-label', for: 't12-adv-hard' }, hb,
        h('span', null, 'Жёсткая граница окна: незавершённые к 600 с попытки не учитываются (K > 0) — в отличие от дренажа')));
      var row = h('div', { class: 'button-row' });
      var loadBtn = h('button', { type: 'button', class: 'btn' }, 'Загрузить чужой профиль');
      loadBtn.addEventListener('click', function () {
        state.advConfig = cloneJson(ADV_TARGET); state.seedOffset = 0; save();
        renderAdvForm(); updateModelSummary();
        api.setResult('Загружен «чужой профиль» advanced-сценария: 60 слайдов, тема 3 000 мс, пул 4, тайм-аут 2 с, ретраи 1, запасной режим с дефектом, Q1 — все ответы, жёсткая граница окна. Нажмите «Запустить модель».', 'info');
        try { runBtn.focus(); } catch (err) { /* фокус не критичен */ }
      });
      var baseBtn = h('button', { type: 'button', class: 'btn' }, 'Параметры лекции (базовые)');
      baseBtn.addEventListener('click', function () {
        state.advConfig = baseConfig(); state.seedOffset = 0; save();
        renderAdvForm(); updateModelSummary();
        api.setResult('Загружены базовые параметры профиля лекции. Нажмите «Запустить модель».', 'info');
      });
      row.appendChild(loadBtn);
      row.appendChild(baseBtn);
      advFormHost.appendChild(row);
      syncAdvDisabled();
    }

    function updateModelSummary() {
      var adv = state.level === 'advanced';
      var cfg = currentFormConfig();
      var seed = seedForConfig(cfg, adv ? (state.seedOffset || 0) : 0);
      modelSummaryEl.textContent = 'Профиль к запуску: ' + describeConfig(cfg) + '. Seed: ' + seed + '.';
      seedBtn.hidden = !adv;
      seedInfoEl.textContent = adv ? 'Смещение seed: +' + (state.seedOffset || 0) : '';
      var mismatch = adv && configKey(cfg) !== configKey(ADV_TARGET);
      advTargetNote.hidden = !mismatch;
      advTargetNote.textContent = 'Настройки формы отличаются от «чужого профиля» advanced-сценария (Q1-дефект + жёсткая граница). Для зачёта продвинутого уровня нужен запуск именно его — нажмите «Загрузить чужой профиль».';
    }

    function renderRunBox() {
      clearNode(modelRunBox);
      var run = state.run;
      if (!run) {
        modelRunBox.appendChild(h('div', { class: 'info-box' }, h('p', null, 'Запуск ещё не выполнялся. Выберите профиль и нажмите «Запустить модель» — отчёт появится здесь.')));
        return;
      }
      var c = run.config, m = run.metrics;
      modelRunBox.appendChild(h('div', { class: 'warn-box' },
        h('p', null, h('strong', null, 'Результат локальной модели, а не измерение реального сервиса. '), 'Seed ' + run.seed + '. ' + describeConfig(c) + '.')));
      var biz = businessLines(run);
      var rows = [
        ['Попыток в отчёте (окно 600 с)', fmtInt(m.attempts), 'Завершились в окне; 60 с прогрева вне отчёта.'],
        ['HTTP-ошибки (не-HTTP-200, тайм-аут)', fmtInt(m.httpErrors) + ' (' + fmtPct(m.errorRatePct) + ')', 'Порог P2: ≤ 0,5% (граница включена). Из них тайм-аутов: ' + fmtInt(m.timeoutsEnded) + '.'],
        ['Успешные ответы HTTP 200 (наивный k6)', fmtInt(m.httpSuccess) + ' (' + fmtPct(m.httpSuccessPct) + ')', 'Проверка «status == 200» не видит {ok:false} и потерю слайдов.'],
        ['Успешные по бизнес-результату (HTTP 200 + полный документ)', biz.business, 'Успех операции, а не только HTTP-статус.'],
        ['Потерянные слайды 29–30', biz.lost, 'Ответов с дефектом содержимого; запасных ответов: ' + fmtInt(m.fallbacks) + '.'],
        ['Ретраи', fmtInt(m.retries) + ' (настроено: ' + c.retries + ')', 'Повтор только после ошибки; при HTTP 200 ретрай не срабатывает.'],
        ['Задержка: среднее / p50 / p95 / p99 / максимум', fmtSecFromMs(m.meanMs) + ' / ' + fmtSecFromMs(m.p50Ms) + ' / ' + fmtSecFromMs(m.p95Ms) + ' / ' + fmtSecFromMs(m.p99Ms) + ' / ' + fmtSecFromMs(m.maxMs), 'p95 — ' + (c.p95Method === 'nearest' ? 'ближайший ранг' : 'линейная интерполяция') + '; другим методом: ' + fmtSecFromMs(c.p95Method === 'nearest' ? m.p95LinearMs : m.p95NearestMs) + '. Порог P1: p95 ≤ 1,00 с.'],
        ['RPS (попытки / 600 с)', fmtNum(m.rps, 2), 'Пропускная способность завершённых попыток.'],
        ['Запросов «в полёте» (RPS × R̄)', fmtNum(m.inflightAvg, 2), 'Среднее число запросов в системе.'],
        ['CPU (1 vCPU): средняя / пиковая', fmtNum(m.cpuAvgPct, 1) + '% / ' + fmtNum(m.cpuPeakPct, 1) + '%', 'Доля занятости CPU за окно и пик по секундным корзинам.'],
        ['Очереди: макс. к пулу / к CPU', fmtInt(m.queueMaxPool) + ' / ' + fmtInt(m.queueMaxCpu), 'Ожидание слота пула и ожидание CPU.'],
        ['Прервано на границе окна (K)', fmtInt(m.interrupted), c.hardBoundary ? 'Жёсткая граница: не завершившиеся к 600 с попытки не учтены в знаменателе.' : 'Дренаж: незавершённые попытки дождались завершения и учтены (K = 0).'],
        ['Q1 (содержимое)', q1ReportLine(run), 'Проверка Q1: ' + Q1_LABELS[c.q1] + '.']
      ];
      var table = h('table', { class: 'dossier-table t12-table' },
        h('caption', null, 'Отчёт модели · seed ' + run.seed),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Показатель'),
          h('th', { scope: 'col' }, 'Значение'),
          h('th', { scope: 'col' }, 'Как читать / порог'))),
        h('tbody', null, rows.map(function (r) {
          return h('tr', null, h('th', { scope: 'row' }, r[0]), h('td', null, r[1]), h('td', null, r[2]));
        }))
      );
      modelRunBox.appendChild(h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Таблица метрик отчёта модели' }, table));
      modelRunBox.appendChild(h('div', { class: 'info-box' },
        h('p', null, h('strong', null, 'Проверка по закону Литтла. '), littleLines(run).join(' '))));
      if (m.q1.scope === 'all' && m.q1.badFound > 0) {
        modelRunBox.appendChild(h('div', { class: 'warn-box' },
          h('p', null, 'HTTP 200 ≠ успех: в этом запуске HTTP 200 получили ' + fmtInt(m.httpSuccess) + ' ответов, из них ' + fmtInt(m.q1BadResponses) + ' — с потерей слайдов 29–30. Наивный k6 по status == 200 посчитал бы их успешными.')));
      } else if (m.q1.scope === 'sample5' && m.q1.badFound > 0) {
        modelRunBox.appendChild(h('div', { class: 'warn-box' },
          h('p', null, 'HTTP 200 ≠ успех: в выборке 5% найдено дефектных ответов ' + fmtInt(m.q1.badFound) + ' из ' + fmtInt(m.q1.checked) + ' — они пришли с HTTP 200, но без слайдов 29–30.')));
      }
    }

    function runModelClick() {
      var adv = state.level === 'advanced';
      var cfg = adv ? normalizeConfig(state.advConfig) : presetConfig(state.preset);
      if (adv) state.advConfig = cfg;
      var run = runModelSim(cfg, adv ? (state.seedOffset || 0) : 0);
      state.run = run;
      state.passport.valid = false; state.passport.forRun = null;
      state.conclusion.valid = false; state.conclusion.forRun = null;
      state.passport.profile = adv ? lectureValueFor(run.config) : 'correct';
      state.passport.duration = '';
      save();
      renderRunBox();
      renderPassportStage();
      renderConclusionStage();
      updateProgressUI();
      api.setResult('Модель рассчитана: seed ' + run.seed + ', попыток ' + fmtInt(run.metrics.attempts) + ', p95 ' + fmtSecFromMs(run.metrics.p95Ms) + ', HTTP-ошибок ' + fmtPct(run.metrics.errorRatePct) + '. Это результат модели, а не измерение сервиса. Заполните паспорт (шаг 3) и заключение (шаг 4).', 'info');
    }

    function buildModelStage(container) {
      container.appendChild(h('h2', { id: 't12-h-model', tabindex: '-1' }, 'Шаг 2. Полигон нагрузки: локальная модель очереди'));
      container.appendChild(h('div', { class: 'warn-box' },
        h('p', null, h('strong', null, 'Это модель, не живой нагрузочный прогон. '),
          'Она не отправляет сетевых запросов и не измеряет реальный сервис: числа — результат дискретной модели очереди с воспроизводимым seed. Реальный контракт: POST /api/build при ошибке сборки отвечает HTTP 200 с {ok:false} — наивный k6-сценарий, проверяющий только status == 200, видит «успех» и не замечает потерю слайдов.')));
      container.appendChild(basicFormHost);
      container.appendChild(advFormHost);
      container.appendChild(h('div', { class: 'button-row' }, runBtn, seedBtn, seedInfoEl));
      container.appendChild(modelSummaryEl);
      container.appendChild(advTargetNote);
      container.appendChild(h('p', { class: 'small muted' }, 'Модель детерминирована: одинаковые параметры и seed дают одинаковый отчёт; расчёт занимает миллисекунды.'));
      container.appendChild(modelRunBox);
      runBtn.addEventListener('click', runModelClick);
      seedBtn.addEventListener('click', function () {
        state.seedOffset = (state.seedOffset || 0) + 1; save(); updateModelSummary();
        api.setResult('Seed следующего запуска изменён на ' + seedForConfig(currentFormConfig(), state.seedOffset) + '. Нажмите «Запустить модель».', 'info');
      });
    }

    /* ================= Шаг 3. Паспорт ================= */

    function runBrief(run) {
      var m = run.metrics, c = run.config;
      return h('div', { class: 't12-brief small' },
        h('p', null, h('strong', null, 'Текущий запуск (seed ' + run.seed + '). '), describeConfig(c) + '.'),
        h('p', null, 'Попыток: ' + fmtInt(m.attempts) + '; HTTP-ошибки: ' + fmtInt(m.httpErrors) + ' (' + fmtPct(m.errorRatePct) +
          '); HTTP 200: ' + fmtInt(m.httpSuccess) + ' (' + fmtPct(m.httpSuccessPct) + '); задержка p95: ' + fmtSecFromMs(m.p95Ms) +
          ', p99: ' + fmtSecFromMs(m.p99Ms) + '; прервано K = ' + fmtInt(m.interrupted) + '; Q1: ' + q1ReportLine(run) + '.'));
    }

    function renderPassportStage() {
      var box = stages.passport;
      clearNode(box);
      box.appendChild(h('h2', { id: 't12-h-passport', tabindex: '-1' }, 'Шаг 3. Паспорт испытания: 7 полей'));
      box.appendChild(h('p', null, 'Заполните паспорт по текущему запуску модели. Каждое поле — выбор из ограниченного набора или отметка фактов; свободный текст здесь не оценивается.'));
      var run = state.run;
      if (!run) {
        box.appendChild(h('div', { class: 'info-box' }, h('p', null, 'Сначала выполните запуск модели на шаге 2 — паспорт заполняется по его отчёту.')));
        var go = h('button', { type: 'button', class: 'btn' }, 'К шагу 2: Полигон нагрузки');
        go.addEventListener('click', function () { showStage('model', true); });
        box.appendChild(go);
        return;
      }
      box.appendChild(runBrief(run));
      if (state.level === 'basic') {
        box.appendChild(h('p', { class: 'small t12-inline-hint t12-basic-only' }, 'Подсказка базового уровня: поле «Профиль и среда» уже подставлено из запуска — проверьте его. В длительности отметьте, входил ли прогрев в отчёт и что случилось с незавершёнными попытками (K). Точная версия сборки не выдавалась; повторение требует конспект и эталон, сценарий и исходный отчёт.'));
      }
      var pp = state.passport;
      var badge = h('span', { class: 'badge t12-badge' });
      var feedback = h('div', { class: 't12-feedback', role: 'status', 'aria-live': 'polite' });
      function setPassportBadge(ok) {
        if (ok) { badge.textContent = 'Паспорт: проверен ✓'; badge.className = 'badge t12-badge t12-badge-ok'; }
        else { badge.textContent = 'Паспорт: не проверен'; badge.className = 'badge t12-badge'; }
      }
      setPassportBadge(pp.valid && pp.forRun === run.runId);
      box.appendChild(h('div', { class: 't12-report-head' }, h('h3', null, 'Паспорт текущего запуска'), badge));
      function invalidate() {
        pp.valid = false; pp.forRun = null; save(); setPassportBadge(false);
        clearNode(feedback); feedback.className = 't12-feedback t12-feedback-note';
        feedback.appendChild(h('p', null, 'Изменено — нажмите «Проверить паспорт».'));
        updateProgressUI();
      }
      function makeSelectField(id, label, options, value, onPick, hint) {
        var sel = h('select', { id: id, onchange: function () { onPick(sel.value); } });
        sel.appendChild(h('option', { value: '' }, '— выберите —'));
        options.forEach(function (o) {
          sel.appendChild(h('option', { value: o.value, title: o.text }, o.text));
        });
        sel.value = value || '';
        return h('div', { class: 'field' }, h('label', { for: id }, label), sel, hint ? h('small', null, hint) : null);
      }
      function makeCheckGroup(prefix, legend, options, getSelected, onToggle) {
        return h('fieldset', { class: 't12-fieldset' },
          h('legend', null, legend),
          h('div', { class: 't12-check-list' }, options.map(function (o) {
            var id = 't12-pp-' + prefix + '-' + o.id;
            var cb = h('input', {
              type: 'checkbox', id: id, checked: getSelected().indexOf(o.id) !== -1,
              onchange: function () {
                var arr = getSelected().slice();
                var pos = arr.indexOf(o.id);
                if (cb.checked && pos === -1) arr.push(o.id);
                if (!cb.checked && pos !== -1) arr.splice(pos, 1);
                onToggle(arr);
              }
            });
            return h('label', { class: 'check-label', for: id }, cb, h('span', null, o.text));
          }))
        );
      }
      var form = h('div', { class: 't12-summary-box' });
      form.appendChild(h('h3', null, '1. Цель испытания'));
      form.appendChild(makeSelectField('t12-pp-goal', 'Цель', GOAL_OPTIONS, pp.goal, function (v) { pp.goal = v; invalidate(); }));
      form.appendChild(h('h3', null, '2. Профиль и среда'));
      form.appendChild(makeSelectField('t12-pp-profile', 'Профиль и среда', profileOptions(run.config), pp.profile,
        function (v) { pp.profile = v; invalidate(); },
        'Одно из описаний в списке — фактический запуск; остальные отличаются одним-двумя параметрами.'));
      form.appendChild(h('h3', null, '3. Длительность и окно'));
      form.appendChild(makeSelectField('t12-pp-duration', 'Длительность', durationOptions(run), pp.duration,
        function (v) { pp.duration = v; invalidate(); }));
      form.appendChild(h('h3', null, '4. Наблюдения'));
      form.appendChild(makeCheckGroup('obs', 'Какие метрики есть в отчёте этого запуска? Отметьте все верные варианты',
        OBS_OPTIONS, function () { return pp.observations; }, function (arr) { pp.observations = arr; invalidate(); }));
      form.appendChild(h('h3', null, '5. Пороги'));
      form.appendChild(makeSelectField('t12-pp-thresholds', 'Пороги P1 / P2 / Q1', THRESHOLD_OPTIONS, pp.thresholds,
        function (v) { pp.thresholds = v; invalidate(); }));
      form.appendChild(h('h3', null, '6. Объект испытания'));
      form.appendChild(makeSelectField('t12-pp-object', 'Объект и версия', OBJECT_OPTIONS, pp.object,
        function (v) { pp.object = v; invalidate(); }));
      form.appendChild(h('h3', null, '7. Материалы повторения'));
      form.appendChild(makeCheckGroup('repro', 'Что нужно, чтобы повторить прогон? Отметьте все верные варианты',
        reproOptions(run.config.slides).map(function (o) { return { id: o.id, text: o.text }; }),
        function () { return pp.repro; }, function (arr) { pp.repro = arr; invalidate(); }));
      box.appendChild(form);
      var checkBtn = h('button', { type: 'button', class: 'btn primary' }, 'Проверить паспорт');
      checkBtn.addEventListener('click', function () {
        var wrong = validatePassport(run, pp);
        clearNode(feedback); feedback.className = 't12-feedback';
        if (wrong.length) {
          pp.valid = false; pp.forRun = null; save(); setPassportBadge(false);
          feedback.appendChild(h('div', { class: 'error-box' },
            h('p', null, h('strong', null, 'Паспорт не принят: '), 'проверьте поля (' + wrong.length + ' из 7).'),
            h('ul', null, wrong.map(function (w) { return h('li', null, h('strong', null, w.label + ': '), w.hint); }))));
          updateProgressUI();
          api.setResult('Паспорт не принят: ошибки в полях — ' + wrong.map(function (w) { return w.label; }).join(', ') + '.', 'error');
          return;
        }
        pp.valid = true; pp.forRun = run.runId; save(); setPassportBadge(true);
        feedback.appendChild(h('div', { class: 'ok-box' },
          h('p', null, h('strong', null, 'Паспорт принят: '), 'все 7 полей соответствуют запуску. Версия честно указана как невыданная, а повторение опирается на конспект и эталон, сценарий и исходный отчёт.')));
        afterCheckSuccess('Паспорт принят: 7 из 7 полей.');
      });
      box.appendChild(h('div', { class: 'button-row' }, checkBtn));
      box.appendChild(feedback);
    }

    /* ================= Шаг 4. Заключение ================= */

    function renderConclusionStage() {
      var box = stages.conclusion;
      clearNode(box);
      box.appendChild(h('h2', { id: 't12-h-conclusion', tabindex: '-1' }, 'Шаг 4. Заключение: статусы P1/P2/Q1, ограничение вывода, решение'));
      box.appendChild(h('p', null, 'Вынесите статусы по текущему запуску модели, сформулируйте ограничение вывода (что этот прогон не доказывает) и выберите решение по правилу согласования. Статусы и решение проверяются по ключу; свободный текст оценивается только по длине (смысл — на защите).'));
      var run = state.run;
      if (!run) {
        box.appendChild(h('div', { class: 'info-box' }, h('p', null, 'Заключение строится по отчёту модели. Сначала выполните запуск на шаге 2.')));
        var go = h('button', { type: 'button', class: 'btn' }, 'К шагу 2: Полигон нагрузки');
        go.addEventListener('click', function () { showStage('model', true); });
        box.appendChild(go);
        return;
      }
      box.appendChild(runBrief(run));
      if (state.level === 'basic') {
        box.appendChild(h('p', { class: 'small t12-inline-hint t12-basic-only' }, 'Подсказка базового уровня: P1 — p95 против 1,00 с; P2 — только HTTP-ошибки (не-HTTP-200 и тайм-ауты) против 0,5%; если граница окна жёсткая и K > 0 при доле ошибок ≤ 0,5% — P2 «недостаточно данных». Q1: не проводилась → «недостаточно данных»; найдены дефектные ответы → «не соответствует». Решение: нарушение → «исправить»; иначе нехватка данных → «выпускать с ограничениями»; всё соответствует → «выпускать».'));
      }
      box.appendChild(h('details', { class: 't12-rules' },
        h('summary', null, 'Правило согласования и что писать в ограничении (открыть)'),
        h('ul', { class: 't12-rule-list' },
          h('li', null, 'Есть хотя бы один статус «не соответствует» → решение «исправить».'),
          h('li', null, 'Нарушений нет, но есть «недостаточно данных» → «выпускать с ограничениями».'),
          h('li', null, 'Все три статуса «соответствует» → «выпускать».'),
          h('li', null, 'Ограничение вывода (не короче 8 символов): что именно этот прогон не доказывает — например, проверен один профиль и учебная модель, реальный сервис не измерялся, Q1 не проверялась.')
        )
      ));
      var cc = state.conclusion;
      var badge = h('span', { class: 'badge t12-badge' });
      var feedback = h('div', { class: 't12-feedback', role: 'status', 'aria-live': 'polite' });
      function setConcBadge(ok) {
        if (ok) { badge.textContent = 'Заключение: проверено ✓'; badge.className = 'badge t12-badge t12-badge-ok'; }
        else { badge.textContent = 'Заключение: не проверено'; badge.className = 'badge t12-badge'; }
      }
      setConcBadge(cc.valid && cc.forRun === run.runId);
      box.appendChild(h('div', { class: 't12-report-head' }, h('h3', null, 'Заключение по текущему запуску'), badge));

      var form = h('div', { class: 't12-summary-box' });
      function invalidate(silent) {
        cc.valid = false; cc.forRun = null; save(); setConcBadge(false);
        clearNode(feedback); feedback.className = 't12-feedback';
        if (!silent) {
          feedback.className = 't12-feedback t12-feedback-note';
          feedback.appendChild(h('p', null, 'Изменено — нажмите «Проверить заключение».'));
        }
        updateProgressUI();
      }
      function statusField(id, label, key) {
        var sel = h('select', { id: id, onchange: function () { cc[key] = sel.value; invalidate(false); } });
        sel.appendChild(h('option', { value: '' }, '— выберите статус —'));
        STATUS_OPTS.forEach(function (o) { sel.appendChild(h('option', { value: o.value }, o.label)); });
        sel.value = cc[key] || '';
        return h('div', { class: 'field' }, h('label', { for: id }, label), sel);
      }
      form.appendChild(h('div', { class: 'grid-3' },
        statusField('t12-c-p1', 'P1 — задержка (p95 ≤ 1,00 с)', 'p1'),
        statusField('t12-c-p2', 'P2 — HTTP-ошибки (≤ 0,5%)', 'p2'),
        statusField('t12-c-q1', 'Q1 — содержимое (слайды, текст, порядок)', 'q1')));
      var ta = h('textarea', {
        id: 't12-c-limitation', rows: '3', maxlength: '600',
        placeholder: 'Что этот прогон не доказывает (минимум 8 символов)',
        oninput: function () { cc.limitation = ta.value; invalidate(true); }
      });
      ta.value = cc.limitation || '';
      form.appendChild(h('div', { class: 'field' },
        h('label', { for: 't12-c-limitation' }, 'Ограничение вывода (свободный текст, минимум 8 символов)'),
        ta,
        h('small', null, 'Проверяется только длина; смысл не оценивается по ключевым словам. Опишите границу вывода: что именно этот прогон не доказывает.')));
      var dec = h('select', { id: 't12-c-decision', onchange: function () { cc.decision = dec.value; invalidate(false); } });
      dec.appendChild(h('option', { value: '' }, '— выберите решение —'));
      DECISION_OPTS.forEach(function (o) { dec.appendChild(h('option', { value: o.value }, o.label)); });
      dec.value = cc.decision || '';
      form.appendChild(h('div', { class: 'field' }, h('label', { for: 't12-c-decision' }, 'Решение по этому свидетельству'), dec));
      box.appendChild(form);
      var checkBtn = h('button', { type: 'button', class: 'btn primary' }, 'Проверить заключение');
      checkBtn.addEventListener('click', function () { checkConclusion(run, cc, badge, feedback); });
      box.appendChild(h('div', { class: 'button-row' }, checkBtn));
      box.appendChild(feedback);
    }

    function checkConclusion(run, cc, badge, feedback) {
      var ev = run.eval, m = run.metrics;
      var wrong = [], hints = [];
      if (cc.p1 !== ev.p1) {
        wrong.push('P1');
        hints.push('P1: сравните p95 = ' + fmtSecFromMs(m.p95Ms) + ' с порогом 1,00 с; граница включена (≤).');
      }
      if (cc.p2 !== ev.p2) {
        wrong.push('P2');
        hints.push('P2: доля HTTP-ошибок = ' + fmtPct(m.errorRatePct) + ' при пороге ≤ 0,5%; проверьте, полон ли учёт (прервано K = ' + fmtInt(m.interrupted) + ') и что P2 считает только не-HTTP-200 и тайм-ауты (дефекты содержимого — это Q1).');
      }
      if (cc.q1 !== ev.q1) {
        wrong.push('Q1');
        hints.push('Q1: смотрите строку проверки содержимого (область проверки, число проверенных и дефектных). «Не проводилась» или выборка без дефектов — это не доказанное «соответствует».');
      }
      if (cc.decision !== ev.decision) {
        wrong.push('Решение');
        hints.push('Решение не соответствует правилу согласования: есть «не соответствует» → «исправить»; иначе есть «недостаточно данных» → «выпускать с ограничениями»; все три «соответствует» → «выпускать».');
      }
      var lim = String(cc.limitation || '').trim();
      if (lim.length < 8) {
        wrong.push('Ограничение вывода');
        hints.push('Ограничение вывода: нужно не короче 8 символов; опишите, что именно этот прогон не доказывает.');
      }
      clearNode(feedback); feedback.className = 't12-feedback';
      if (wrong.length) {
        cc.valid = false; cc.forRun = null; save();
        badge.textContent = 'Заключение: не проверено'; badge.className = 'badge t12-badge';
        feedback.appendChild(h('div', { class: 'error-box' },
          h('p', null, h('strong', null, 'Заключение не принято: '), 'проверьте — ' + wrong.join(', ') + '.'),
          h('ul', null, hints.map(function (x) { return h('li', null, x); }))));
        updateProgressUI();
        api.setResult('Заключение не принято: проверьте — ' + wrong.join(', ') + '.', 'error');
        return;
      }
      cc.valid = true; cc.forRun = run.runId; save();
      badge.textContent = 'Заключение: проверено ✓'; badge.className = 'badge t12-badge t12-badge-ok';
      feedback.appendChild(h('div', { class: 'ok-box' },
        h('p', null, h('strong', null, 'Заключение принято. '),
          'P1 — ' + STATUS_SHORT[ev.p1] + '; P2 — ' + STATUS_SHORT[ev.p2] + '; Q1 — ' + STATUS_SHORT[ev.q1] +
          '; вывод — ' + OVERALL_SHORT[ev.overall] + '; решение — «' + DECISION_SHORT[ev.decision] + '». Ограничение вывода записано (' + lim.length + ' символов).')));
      afterCheckSuccess('Заключение принято.');
    }

    /* ================= Критерии, прогресс, завершение ================= */

    function cardsDone() {
      return REPORT_CARDS.every(function (c) { return state.cards[c.id].solved; });
    }
    function passportDone() {
      return !!(state.run && state.passport.valid && state.passport.forRun === state.run.runId);
    }
    function conclusionDone() {
      return !!(state.run && state.conclusion.valid && state.conclusion.forRun === state.run.runId);
    }
    function allCriteriaMet() {
      if (!cardsDone() || !state.run || !passportDone() || !conclusionDone()) return false;
      if (state.level === 'advanced') return configKey(state.run.config) === configKey(ADV_TARGET);
      return true;
    }
    function remainingList() {
      var list = [];
      var solved = solvedCardsCount();
      if (solved < REPORT_CARDS.length) list.push('разобрать карточки A–F (осталось ' + (REPORT_CARDS.length - solved) + ')');
      if (!state.run) {
        list.push('выполнить запуск модели на шаге 2');
        return list;
      }
      if (state.level === 'advanced' && configKey(state.run.config) !== configKey(ADV_TARGET)) {
        list.push('запустить «чужой профиль» advanced-сценария (Q1-дефект + жёсткая граница)');
      }
      if (!passportDone()) list.push('проверить паспорт для текущего запуска');
      if (!conclusionDone()) list.push('проверить заключение для текущего запуска');
      return list;
    }

    function updateProgressUI() {
      var run = state.run;
      var pOk = passportDone(), cOk = conclusionDone(), cds = cardsDone();
      navButtons.cards.textContent = '1. Карточки A–F' + (cds ? ' ✓' : ' (' + solvedCardsCount() + '/6)');
      navButtons.model.textContent = '2. Полигон нагрузки' + (run ? (state.level === 'advanced' && configKey(run.config) !== configKey(ADV_TARGET) ? ' •' : ' ✓') : '');
      navButtons.passport.textContent = '3. Паспорт' + (pOk ? ' ✓' : '');
      navButtons.conclusion.textContent = '4. Заключение' + (cOk ? ' ✓' : '');
      var items = [];
      items.push({ ok: cds, text: 'Карточки A–F: статусы и обоснование верны (' + solvedCardsCount() + ' из ' + REPORT_CARDS.length + ').' });
      if (state.level === 'basic') {
        items.push({ ok: !!run, text: 'Модель: запуск выполнен' + (run ? ' (seed ' + run.seed + ')' : '') + '.' });
      } else {
        var tOk = !!(run && configKey(run.config) === configKey(ADV_TARGET));
        items.push({ ok: tOk, text: 'Модель (продвинутый уровень): запущен «чужой профиль» — Q1-дефект, жёсткая граница и неверные настройки; нужно увидеть провал/нехватку данных, а не подогнать под зелёный.' });
      }
      items.push({ ok: pOk, text: 'Паспорт: 7 полей проверены для текущего запуска.' });
      items.push({ ok: cOk, text: 'Заключение: статусы P1/P2/Q1, ограничение вывода и решение проверены для текущего запуска.' });
      clearNode(criteriaList);
      items.forEach(function (it) {
        criteriaList.appendChild(h('li', null,
          h('span', { class: it.ok ? 't12-mark-ok' : 'muted' }, it.ok ? '✓ ' : '• '), it.text));
      });
      clearNode(doneHost);
      if (state.completed) {
        doneHost.appendChild(h('div', { class: 'ok-box' },
          h('p', null, h('strong', null, 'Тренажёр завершён. '),
            'Критерии выполнены; форма записи в досье открывается в панели «Результат принят» под рабочей областью. Если панели нет (например, после перезагрузки страницы) или нужна новая запись — нажмите «Сбросить тренажёр» и пройдите заново.')));
      }
    }

    function finishTrainer() {
      var run = state.run;
      state.completed = true; save();
      var entry = buildLoadEntry(run, state.conclusion);
      var summary = 'Полигон нагрузки: паспорт и заключение приняты (' + (state.level === 'basic' ? 'базовый уровень' : 'продвинутый уровень') + ')';
      var detail = 'Модель (seed ' + run.seed + '): P1 — ' + STATUS_SHORT[run.eval.p1] + ', P2 — ' + STATUS_SHORT[run.eval.p2] +
        ', Q1 — ' + STATUS_SHORT[run.eval.q1] + '; вывод — ' + OVERALL_SHORT[run.eval.overall] +
        ', решение — «' + DECISION_SHORT[state.conclusion.decision] + '». В досье: запись performance / load-test-passport.';
      api.complete({
        summary: summary,
        detail: detail,
        entry: entry,
        autoChecks: {
          level: state.level,
          cardsSolved: solvedCardsCount() + '/' + REPORT_CARDS.length,
          cards: REPORT_CARDS.map(function (c) { return c.id + ':' + (state.cards[c.id].solved ? 'ok' : 'no'); }).join(','),
          model: {
            seed: run.seed,
            config: configKey(run.config),
            target: state.level === 'advanced' ? configKey(run.config) === configKey(ADV_TARGET) : true,
            attempts: run.metrics.attempts,
            httpErrors: run.metrics.httpErrors,
            p95Ms: round2(run.metrics.p95Ms),
            businessSuccess: run.metrics.businessSuccess,
            interrupted: run.metrics.interrupted,
            q1: run.metrics.q1
          },
          passport: '7/7',
          conclusion: {
            p1: run.eval.p1, p2: run.eval.p2, q1: run.eval.q1,
            overall: run.eval.overall, decision: state.conclusion.decision
          }
        }
      });
      updateProgressUI();
    }

    function afterCheckSuccess(prefix) {
      updateProgressUI();
      if (state.completed) {
        api.setResult(prefix + ' Тренажёр уже завершён ранее; запись в досье создаётся один раз (для новой записи сбросьте тренажёр).', 'ok');
        return;
      }
      if (allCriteriaMet()) {
        finishTrainer();
        api.setResult(prefix + ' Все критерии выполнены — тренажёр завершён, запись сформирована в панели «Результат принят» ниже.', 'ok');
      } else {
        api.setResult(prefix + ' Для зачёта осталось: ' + remainingList().join('; ') + '.', 'ok');
      }
    }

    function updateLevelUI() {
      var adv = state.level === 'advanced';
      levelDesc.textContent = adv
        ? 'Продвинутый уровень: открыты все настройки модели (открытая нагрузка, пул, тайм-аут, ретраи, Q1, жёсткая граница, метод p95), подсказки внутри шагов скрыты, поле «Профиль и среда» в паспорте предзаполнено профилем лекции — его нужно сверить с фактическим запуском. Для зачёта нужен запуск «чужого профиля»: Q1-дефект и жёсткая граница.'
        : 'Базовый уровень: готовые профили нагрузки и подсказки; паспорт и заключение заполняются по последнему запуску. Для зачёта достаточно верно разобрать карточки A–F и подтвердить паспорт и заключение для любого выполненного запуска.';
      basicFormHost.hidden = adv;
      advFormHost.hidden = !adv;
      if (adv) renderAdvForm(); else renderBasicForm();
      Array.prototype.forEach.call(wrap.querySelectorAll('.t12-basic-only'), function (el) { el.hidden = adv; });
      updateModelSummary();
      renderPassportStage();
      renderConclusionStage();
      updateProgressUI();
    }

    /* ================= Сборка ================= */

    buildCardsStage(stages.cards);
    buildModelStage(stages.model);
    updateLevelUI();
    renderRunBox();
    showStage(state.stage || 'cards', false);
  }

  /* =====================================================================
   * Тренажёр 2 (короткий): t12-three-numbers
   * ===================================================================== */

  var TN_LATENCIES = [0.20, 0.22, 0.25, 0.26, 0.28, 0.30, 0.31, 0.33, 0.35, 0.40, 0.48, 1.90];
  var TN_KEYS = {
    mean: { value: 0.44, tol: 0.01 },
    p95: { value: 1.90, tol: 0.01 },
    pctA: { value: 0.20, tol: 0.01 },
    ub3: { value: 0.06, tol: 0.01 },
    nmin: { value: 600, tol: 0.5 },
    rpsX: { value: 8.26, tol: 0.10 },
    attX: { value: 4959, tol: 20 },
    rpsA: { value: 9.17, tol: 0.05 },
    devA: { value: 10.9, tol: 0.5 },
    xB: { value: 7.66, tol: 0.10 },
    rpsB: { value: 8.63, tol: 0.05 },
    devB: { value: 12.7, tol: 0.5 },
    rpsC: { value: 8.33, tol: 0.05 },
    rC: { value: 0.40, tol: 0.05 }
  };
  var TN_ANS_KEYS = ['mean', 'p95', 'p1', 'pctA', 'ub3', 'nmin', 'choice2', 'rpsX', 'attX', 'rpsA', 'devA',
    'clarify', 'xB', 'rpsB', 'devB', 'rpsC', 'rC', 'q1c'];
  var TN_TASK_MAX = { t1: 3, t2: 4, t3: 5, t3b: 3, t3c: 2, t4: 1 };

  function numMatches(raw, def) {
    var v = parseNumeric(raw);
    return v !== null && Math.abs(v - def.value) <= def.tol + 1e-9;
  }

  function defaultTNState() {
    return {
      v: 1,
      level: 'basic',
      ans: {
        mean: '', p95: '', p1: '', pctA: '', ub3: '', nmin: '', choice2: '',
        rpsX: '', attX: '', rpsA: '', devA: '', clarify: [],
        xB: '', rpsB: '', devB: '', rpsC: '', rC: '', q1c: ''
      },
      res: { t1: null, t2: null, t3: null, t3b: null, t3c: null, t4: null },
      completed: false
    };
  }

  function hydrateTNState(raw) {
    var st = defaultTNState();
    if (!raw || typeof raw !== 'object') return st;
    st.level = raw.level === 'advanced' ? 'advanced' : 'basic';
    st.completed = raw.completed === true;
    var ans = raw.ans && typeof raw.ans === 'object' ? raw.ans : {};
    TN_ANS_KEYS.forEach(function (k) {
      if (k === 'clarify') {
        st.ans.clarify = Array.isArray(ans.clarify) ? ans.clarify.filter(function (x) {
          return ['pause', 'warmup', 'mean', 'nothing'].indexOf(x) !== -1;
        }) : [];
      } else {
        st.ans[k] = typeof ans[k] === 'string' ? ans[k].slice(0, 40) : '';
      }
    });
    var res = raw.res && typeof raw.res === 'object' ? raw.res : {};
    Object.keys(TN_TASK_MAX).forEach(function (id) {
      var r = res[id];
      if (r && typeof r === 'object' && typeof r.correct === 'number' && typeof r.total === 'number' && r.items && typeof r.items === 'object') {
        st.res[id] = {
          correct: r.correct, total: r.total, items: r.items,
          choice2ok: r.choice2ok === true, q1ok: r.q1ok === true
        };
      }
    });
    return st;
  }

  function tnSummary(state) {
    var adv = state.level === 'advanced';
    var ids = adv ? ['t1', 't2', 't3', 't3b', 't3c', 't4'] : ['t1', 't2', 't3'];
    var total = 0, correct = 0, allChecked = true, choice2ok = false, q1ok = !adv;
    ids.forEach(function (id) {
      total += TN_TASK_MAX[id];
      var r = state.res[id];
      if (!r) { allChecked = false; return; }
      correct += r.correct;
      if (id === 't2') choice2ok = !!r.choice2ok;
      if (id === 't4') q1ok = !!r.q1ok;
    });
    var required = adv ? 15 : 10;
    var passed = allChecked && correct >= required && choice2ok && q1ok;
    return { adv: adv, total: total, correct: correct, allChecked: allChecked, choice2ok: choice2ok, q1ok: q1ok, required: required, passed: passed };
  }

  function buildTNEntry(state, sum) {
    function clean(v) {
      var s = String(v === null || v === undefined ? '' : v).trim().slice(0, 24);
      return s || '—';
    }
    var a = state.ans;
    var observed = 'Проверка расчётов: ' + sum.correct + ' из ' + sum.total + ' пунктов' +
      (sum.adv ? ' (продвинутый уровень: + отчёты B и C, вопрос о Q1)' : ' (базовый уровень)') +
      '; зачёт получен. Ответы: среднее ' + clean(a.mean) + ' с; p95 ' + clean(a.p95) + ' с; 11/5 500 = ' + clean(a.pctA) +
      '%; 3/5 000 ≈ ' + clean(a.ub3) + '%; N = ' + clean(a.nmin) + '; RPS A: ожидаемо ' + clean(a.rpsX) + ', по отчёту ' +
      clean(a.rpsA) + ', расхождение ' + clean(a.devA) + '%' +
      (sum.adv ? '; B: RPS ' + clean(a.xB) + ' / ' + clean(a.rpsB) + ' (' + clean(a.devB) + '%); C: RPS ' + clean(a.rpsC) +
        ', R̄ = ' + clean(a.rC) + ' с' : '') + '.';
    return {
      type: 'performance',
      method: 'metrics-calculation',
      requirementOrRisk: { text: 'Расчёт метрик отчёта: среднее и p95, верхняя граница 3/N, RPS по закону Литтла', refs: ['P1', 'P2', 'SLO'] },
      expected: 'Среднее 0,44 с; p95 (ближайший ранг, n = 12) 1,90 с → P1 не соответствует; 11/5 500 = 0,20%; 3/5 000 ≈ 0,06% (правило трёх), N ≥ 600; RPS A: 20/(0,42 + 2,00) = 8,26 ожидаемо против 9,17 в отчёте (+10,9%) — числа отчёта требуют уточнения.',
      observed: observed,
      conditions: {
        version: 'учебные данные занятия 12 (Занятие-13.md §6.2, §3.2; сверка 31.12.2026); расчёт в браузере',
        env: 'offline'
      },
      status: 'passed',
      decision: 'no_decision',
      limitation: 'Учебные расчёты на данных примерах (12 задержек, отчёты A/B/C); реальные задержки сервиса не измерялись; на малых выборках вердикт зависит от метода расчёта p95.',
      provenance: 'own'
    };
  }

  function mountThreeNumbers(root, api) {
    var h = api.h;
    var state = hydrateTNState(api.loadState(null));
    function save() { api.saveState(state); }
    function clearNode(node) { while (node && node.firstChild) node.removeChild(node.firstChild); }

    root.appendChild(h('style', { text: STYLE }));
    var wrap = h('div', { class: 't12-root t12-tn' });
    root.appendChild(wrap);

    /* --- Уровень --- */
    var levelDesc = h('p', { class: 'small muted' });
    var levelBox = h('fieldset', { class: 't12-levels' }, h('legend', null, 'Уровень сложности'));
    [['basic', 'Базовый: 3 задания, 12 пунктов, формулы-подсказки'], ['advanced', 'Продвинутый: без формул, + отчёты B и C, вопрос о Q1 (18 пунктов)']].forEach(function (o) {
      var input = h('input', {
        type: 'radio', name: 'tn-level', value: o[0], checked: state.level === o[0],
        onchange: function () {
          if (!input.checked) return;
          state.level = o[0]; save();
          updateLevelUI();
          api.setResult('Уровень: ' + (o[0] === 'basic' ? 'базовый' : 'продвинутый') + '. ' + (o[0] === 'basic'
            ? 'Зачёт: не меньше 10 из 12 пунктов и верный выбор (б) в задании 2.'
            : 'Зачёт: не меньше 15 из 18 пунктов, верный выбор (б) в задании 2 и верный ответ о Q1.'), 'info');
        }
      });
      levelBox.appendChild(h('label', { class: 'check-label' }, input, ' ', h('span', null, o[1])));
    });
    wrap.appendChild(h('section', { class: 'panel t12-level-row', 'aria-label': 'Выбор уровня' }, levelBox, levelDesc));

    /* --- Напоминание с нуля --- */
    wrap.appendChild(h('div', { class: 'info-box' },
      h('p', null, h('strong', null, 'С нуля — три строки напоминания. '),
        'Среднее = сумма / n. p95 по правилу ближайшего ранга — значение с номером ⌈0,95·N⌉ в упорядоченном ряду (нумерация с 1). Доля ошибок = часть / целое; при 0 ошибках из N верхняя 95% граница ≈ 3/N. Закон Литтла для закрытой модели: X ≈ N / (R̄ + Z̄).'),
      h('p', { class: 'small muted' }, 'Все числа — учебные данные из разбора занятия (D4 и отчёты A/B/C). Расчёты выполняются в браузере, без сети. Ввод принимает запятую и точку; пустое поле не считается нулём.')));

    var tasksHost = h('div', { class: 't12-root' });
    wrap.appendChild(tasksHost);

    var summaryText = h('p');
    var summaryInner = h('div', { class: 'info-box' }, summaryText);
    var summaryWrap = h('div', null, summaryInner);
    var tnDoneHost = h('div', { class: 't12-done', role: 'status', 'aria-live': 'polite' });
    wrap.appendChild(h('section', { class: 'panel t12-summary-box', 'aria-labelledby': 'tn-summary-title' },
      h('h2', { id: 'tn-summary-title' }, 'Итог разминки'),
      summaryWrap,
      tnDoneHost));

    var taskUi = {};

    function onTaskEdited(taskId) {
      if (state.res[taskId]) state.res[taskId] = null;
      save();
      var ui = taskUi[taskId];
      if (ui && ui.feedback) {
        ui.feedback.className = 't12-feedback t12-feedback-note';
        ui.feedback.textContent = 'Изменено — нажмите «Проверить» снова.';
      }
      updateSummaryUI();
    }

    function numField(taskId, key, label, hint) {
      var id = 'tn-' + key;
      var input = h('input', {
        type: 'text', id: id, inputmode: 'decimal', autocomplete: 'off', spellcheck: 'false',
        value: state.ans[key] || '',
        'aria-describedby': hint ? id + '-hint' : null,
        oninput: function () { state.ans[key] = input.value; onTaskEdited(taskId); }
      });
      return h('div', { class: 'field' },
        h('label', { for: id }, label),
        input,
        hint ? h('small', { id: id + '-hint' }, hint) : null);
    }

    function radioGroup(taskId, key, name, legend, options) {
      var fs = h('fieldset', { class: 't12-fieldset' }, h('legend', null, legend));
      var list = h('div', { class: 't12-option-list' });
      options.forEach(function (o) {
        var id = 'tn-' + key + '-' + o.value;
        var input = h('input', {
          type: 'radio', id: id, name: name, value: o.value, checked: state.ans[key] === o.value,
          onchange: function () {
            if (input.checked) { state.ans[key] = o.value; onTaskEdited(taskId); }
          }
        });
        list.appendChild(h('label', { class: 'check-label', for: id }, input, h('span', null, o.text)));
      });
      fs.appendChild(list);
      return fs;
    }

    function formulaDetails(lines) {
      return h('details', { class: 't12-formula' },
        h('summary', null, 'Показать формулу'),
        lines.map(function (l) { return h('p', null, l); }));
    }

    function taskShell(taskId, title, children, explanationNodes, checkLabel) {
      var feedback = h('div', { class: 't12-feedback', role: 'status', 'aria-live': 'polite' });
      var expl = h('div', { class: 't12-formula' }, explanationNodes);
      expl.hidden = !state.res[taskId];
      var checkBtn = h('button', { type: 'button', class: 'btn primary' }, checkLabel || 'Проверить задание');
      taskUi[taskId] = { feedback: feedback, explanation: expl, checkBtn: checkBtn };
      var nodes = [h('h3', null, title)];
      children.forEach(function (n) { nodes.push(n); });
      nodes.push(h('div', { class: 'button-row' }, checkBtn));
      nodes.push(feedback);
      nodes.push(expl);
      return h('section', { class: 'panel t12-task', 'aria-label': title }, nodes);
    }

    function updateSummaryUI(sum) {
      sum = sum || tnSummary(state);
      var lines = [];
      lines.push('Проверено пунктов: ' + sum.correct + ' из ' + sum.total + ' (для зачёта нужно не меньше ' + sum.required + ').');
      lines.push('Выбор (б) в задании 2: ' + (state.res.t2 ? (sum.choice2ok ? 'верно' : 'неверно') : 'ещё не проверено') + '.');
      if (sum.adv) lines.push('Вопрос о Q1: ' + (state.res.t4 ? (sum.q1ok ? 'верно' : 'неверно') : 'ещё не проверено') + '.');
      if (sum.passed) lines.push('Зачёт получен' + (state.completed ? ' (запись в досье уже создавалась).' : '.'));
      else if (sum.allChecked) lines.push('Зачёт не получен: ' + tnRemaining(sum) + '. Исправьте ответы и проверьте задания снова.');
      else lines.push('Проверьте оставшиеся задания.');
      summaryInner.className = sum.passed ? 'ok-box' : (sum.allChecked ? 'warn-box' : 'info-box');
      summaryText.textContent = lines.join(' ');
      clearNode(tnDoneHost);
      if (state.completed) {
        tnDoneHost.appendChild(h('p', { class: 'small muted' }, 'Тренажёр завершён ранее: запись в досье создаётся один раз. Для новой записи нажмите «Сбросить тренажёр» и пройдите заново.'));
      }
    }

    function tnRemaining(sum) {
      var parts = [];
      if (sum.correct < sum.required) parts.push('нужно ещё ' + (sum.required - sum.correct) + ' верных пунктов');
      if (state.res.t2 && !sum.choice2ok) parts.push('выбор (б) в задании 2 неверен');
      if (sum.adv && state.res.t4 && !sum.q1ok) parts.push('ответ о Q1 неверен');
      return parts.join('; ') || 'проверьте неверные пункты';
    }

    function finishTN(sum) {
      state.completed = true; save();
      var entry = buildTNEntry(state, sum);
      api.complete({
        summary: 'Разминка: три честных числа отчёта — зачёт (' + sum.correct + ' из ' + sum.total + ')',
        detail: 'D4: среднее 0,44 с, p95 1,90 с (ближайший ранг) → P1 не соответствует; 11/5 500 = 0,20%; 3/5 000 ≈ 0,06% (N ≥ 600); RPS A: 8,26 ожидаемо против 9,17 в отчёте (+10,9%). В досье: запись performance / metrics-calculation.',
        entry: entry,
        autoChecks: {
          level: state.level, correct: sum.correct, total: sum.total, required: sum.required,
          choice2ok: sum.choice2ok, q1ok: sum.q1ok, results: state.res
        }
      });
      updateSummaryUI(tnSummary(state));
    }

    function finishTask(taskId, title, items, defs) {
      var correct = 0;
      defs.forEach(function (d) { if (items[d.key]) correct++; });
      var res = { correct: correct, total: defs.length, items: items };
      if (taskId === 't2') res.choice2ok = !!items.choice2;
      if (taskId === 't4') res.q1ok = !!items.q1c;
      state.res[taskId] = res;
      save();
      var ui = taskUi[taskId];
      if (ui) {
        ui.explanation.hidden = false;
        clearNode(ui.feedback);
        ui.feedback.className = 't12-feedback';
        var lines = defs.map(function (d) {
          var ok = !!items[d.key];
          return h('li', null,
            h('span', { class: ok ? 't12-mark-ok' : 't12-mark-err' }, ok ? 'верно' : 'неверно'),
            ' — ' + d.label + (ok ? '' : ': ' + d.hint) + '.');
        });
        ui.feedback.appendChild(h('div', { class: correct === defs.length ? 'ok-box' : 'error-box' },
          h('p', null, h('strong', null, title + ': '), 'верно ' + correct + ' из ' + defs.length + '.'),
          h('ul', { class: 't12-item-list' }, lines)));
      }
      var sum = tnSummary(state);
      updateSummaryUI(sum);
      var allOk = correct === defs.length;
      var head = title + ': верно ' + correct + ' из ' + defs.length + '.';
      if (sum.passed) {
        if (!state.completed) {
          finishTN(sum);
          api.setResult(head + ' Зачёт получен: ' + sum.correct + ' из ' + sum.total + '. Запись сформирована в панели «Результат принят» ниже.', 'ok');
        } else {
          api.setResult(head + ' Критерии зачёта выполнены (запись в досье уже создавалась ранее).', 'ok');
        }
      } else if (sum.allChecked) {
        api.setResult(head + ' Все задания проверены, но зачёта пока нет: ' + tnRemaining(sum) + '. Исправьте неверные пункты и проверьте снова.', 'error');
      } else {
        api.setResult(head + (allOk ? '' : ' Есть ошибки — разбор под заданием.') + ' Сейчас ' + sum.correct + ' из ' + sum.total + ' пунктов; для зачёта нужно не меньше ' + sum.required + '.', allOk ? 'ok' : 'error');
      }
    }

    function renderTasks() {
      clearNode(tasksHost);
      taskUi = {};
      var basic = state.level !== 'advanced';

      /* --- Задание 1 --- */
      var t1Children = [
        h('p', null, 'Даны задержки 12 запросов (с):'),
        h('p', { class: 't12-lat-list' }, '0,20; 0,22; 0,25; 0,26; 0,28; 0,30; 0,31; 0,33; 0,35; 0,40; 0,48; 1,90'),
        h('p', null, 'p95 считается методом ближайшего ранга: элемент с номером ⌈0,95·N⌉ в упорядоченном ряду (нумерация с 1). Порог P1: p95 ≤ 1,00 с.')
      ];
      if (basic) t1Children.push(formulaDetails(['Среднее = (сумма 12 значений) / 12.', 'Ближайший ранг: номер = ⌈0,95 · 12⌉.']));
      t1Children.push(h('div', { class: 't12-num-grid' },
        numField('t1', 'mean', 'Среднее задержки, с', 'Допуск ±0,01'),
        numField('t1', 'p95', 'p95 (ближайший ранг), с', 'Допуск ±0,01')));
      var p1Sel = h('select', { id: 'tn-p1', onchange: function () { state.ans.p1 = p1Sel.value; onTaskEdited('t1'); } });
      p1Sel.appendChild(h('option', { value: '' }, '— выберите статус P1 —'));
      STATUS_OPTS.forEach(function (o) { p1Sel.appendChild(h('option', { value: o.value }, o.label)); });
      p1Sel.value = state.ans.p1 || '';
      t1Children.push(h('div', { class: 'field' }, h('label', { for: 'tn-p1' }, 'Статус P1 при пороге p95 ≤ 1,00 с'), p1Sel));
      var t1 = taskShell('t1', 'Задание 1. «Среднее и хвост»', t1Children, [
        h('p', null, h('strong', null, 'Разбор задания 1. '), 'Среднее = (0,20 + 0,22 + … + 1,90) / 12 = 5,28 / 12 = 0,44 с.'),
        h('p', null, 'p95, ближайший ранг: ⌈0,95·12⌉ = ⌈11,4⌉ = 12 → 12-е значение упорядоченного ряда = 1,90 с.'),
        h('p', null, 'P1: 1,90 с > 1,00 с → не соответствует. При этом 11 из 12 значений (91,7%) ≤ 1 с: среднее 0,44 с «прячет» хвост.'),
        h('p', null, 'Для сравнения: линейная интерполяция (R-7, как в k6) дала бы 0,48 + 0,45·(1,90 − 0,48) = 1,119 с — вывод тот же. На 20 значениях у границы метод может перевернуть вердикт: D2 — 0,990 с (ближайший ранг) против 1,0055 с (R-7).')
      ], 'Проверить задание 1');
      taskUi.t1.checkBtn.addEventListener('click', function () {
        finishTask('t1', 'Задание 1', {
          mean: numMatches(state.ans.mean, TN_KEYS.mean),
          p95: numMatches(state.ans.p95, TN_KEYS.p95),
          p1: state.ans.p1 === 'fail'
        }, [
          { key: 'mean', label: 'Среднее', hint: 'сумма 12 значений, делённая на 12 (допуск ±0,01)' },
          { key: 'p95', label: 'p95 (ближайший ранг)', hint: 'номер ⌈0,95·12⌉ = 12 (допуск ±0,01)' },
          { key: 'p1', label: 'Статус P1', hint: 'сравните p95 с порогом 1,00 с; граница включена' }
        ]);
      });
      tasksHost.appendChild(t1);

      /* --- Задание 2 --- */
      var t2Children = [
        h('p', null, 'В отчёте A — 11 HTTP-ошибок из 5 500 попыток; в отчёте с дефектом C — 0 HTTP-ошибок из 5 000 попыток. Порог P2: доля ошибок ≤ 0,5%.')
      ];
      if (basic) t2Children.push(formulaDetails(['Доля в процентах = часть / целое · 100%.', 'Правило трёх: при 0 ошибок из N верхняя 95% граница ≈ 3/N; порог 0,5% = 0,005.']));
      t2Children.push(h('div', { class: 't12-num-grid' },
        numField('t2', 'pctA', '11 / 5 500, %', 'В процентах; допуск ±0,01'),
        numField('t2', 'ub3', 'Верхняя 95% граница при 0 из 5 000 (3/N), %', 'В процентах; допуск ±0,01'),
        numField('t2', 'nmin', 'Минимальное N, при котором 0 ошибок даёт 3/N ≤ 0,5%', 'Целое число попыток')));
      t2Children.push(radioGroup('t2', 'choice2', 'tn-choice2', 'Выберите верное утверждение о «0 ошибок из 5 000»', [
        { value: 'a', text: '(а) 0 ошибок — значит, ошибок не будет и в будущем.' },
        { value: 'b', text: '(б) Верхняя граница ≈ 0,06% < 0,5%: P2 в выборке пройден с запасом; это не гарантия на будущее и не проверка содержимого.' },
        { value: 'c', text: '(в) 5 000 попыток мало, нужен миллион.' }
      ]));
      var t2 = taskShell('t2', 'Задание 2. «0 ошибок из 5 000» и правило 3/N', t2Children, [
        h('p', null, h('strong', null, 'Разбор задания 2. '), '11 / 5 500 = 0,002 = 0,20%.'),
        h('p', null, 'Правило трёх: при 0 ошибок из N верхняя 95% граница ≈ 3/N. Для N = 5 000: 3 / 5 000 = 0,0006 = 0,06% (точная граница Клоппера–Пирсона 0,0599%).'),
        h('p', null, 'Чтобы 3/N ≤ 0,5%, нужно N ≥ 3 / 0,005 = 600: при N = 600 получается ровно 0,5%, а граница «≤» допустима. 5 000 — более чем восьмикратный запас.'),
        h('p', null, 'Верное утверждение — (б): 0,06% < 0,5% означает запас по P2 в выборке, но не гарантию на будущее и не проверку содержимого. Допущения правила трёх: независимость попыток и полный учёт.'),
        h('p', null, 'Связь с C: HTTP-ошибки 0 из 5 000 → P2 соответствует, но один ответ 200 без слайдов 29–30 — дефект Q1. Если он входил в эти 5 000, доля неполных ≥ 1/5 000 = 0,02%, однако сколько ответов проверили по Q1 (M) — не указано.')
      ], 'Проверить задание 2');
      taskUi.t2.checkBtn.addEventListener('click', function () {
        finishTask('t2', 'Задание 2', {
          pctA: numMatches(state.ans.pctA, TN_KEYS.pctA),
          ub3: numMatches(state.ans.ub3, TN_KEYS.ub3),
          nmin: numMatches(state.ans.nmin, TN_KEYS.nmin),
          choice2: state.ans.choice2 === 'b'
        }, [
          { key: 'pctA', label: '11 / 5 500, %', hint: 'часть / целое · 100% (допуск ±0,01)' },
          { key: 'ub3', label: 'Верхняя граница 3/N, %', hint: '3 / 5 000 · 100% (допуск ±0,01)' },
          { key: 'nmin', label: 'Минимальное N', hint: '3 / N ≤ 0,005; граница 0,5% допустима' },
          { key: 'choice2', label: 'Утверждение о «0 из 5 000»', hint: 'верхняя граница 0,06% < 0,5% — запас по P2, но не гарантия и не проверка Q1' }
        ]);
      });
      tasksHost.appendChild(t2);

      /* --- Задание 3 --- */
      var t3Children = [
        h('p', null, 'Закрытая модель: N = 20 виртуальных пользователей; каждый ждёт ответ (среднее R̄ = 0,42 с) и спит паузу 1–3 с (принять равномерной, среднее Z̄ = 2,0 с). Отчёт A: 5 500 попыток за 600 с.')
      ];
      if (basic) t3Children.push(formulaDetails([
        'X ≈ N / (R̄ + Z̄); попытки за T ≈ X · T.',
        'Фактический RPS = попытки / 600; расхождение = (факт − ожидание) / ожидание · 100%.'
      ]));
      t3Children.push(h('div', { class: 't12-num-grid' },
        numField('t3', 'rpsX', 'Ожидаемый RPS по закону Литтла', 'Допуск ±0,1'),
        numField('t3', 'attX', 'Ожидаемое число попыток за 600 с', 'Допуск ±20'),
        numField('t3', 'rpsA', 'Фактический RPS отчёта A', 'Допуск ±0,05'),
        numField('t3', 'devA', 'Расхождение отчёта A с ожиданием, %', 'Со знаком; допуск ±0,5 п.п.')));
      var clarifyOpts = [
        { id: 'pause', text: 'Распределение паузы: действительно ли это равномерные 1–3 с со средним 2,0 с?' },
        { id: 'warmup', text: 'Входит ли прогрев или другой интервал в счётчик попыток?' },
        { id: 'mean', text: 'Что именно считалось средним: все попытки, включая ошибки, или только успешные?' },
        { id: 'nothing', text: 'Ничего уточнять не нужно: 9,17 и 8,26 — одно и то же в пределах округления.' }
      ];
      var clarifyFs = h('fieldset', { class: 't12-fieldset' },
        h('legend', null, 'Что уточнить у автора отчёта A? Отметьте все верные варианты'));
      var clarifyList = h('div', { class: 't12-check-list' });
      clarifyOpts.forEach(function (o) {
        var cid = 'tn-clarify-' + o.id;
        var cb = h('input', {
          type: 'checkbox', id: cid, checked: state.ans.clarify.indexOf(o.id) !== -1,
          onchange: function () {
            var arr = state.ans.clarify.slice();
            var pos = arr.indexOf(o.id);
            if (cb.checked && pos === -1) arr.push(o.id);
            if (!cb.checked && pos !== -1) arr.splice(pos, 1);
            state.ans.clarify = arr; onTaskEdited('t3');
          }
        });
        clarifyList.appendChild(h('label', { class: 'check-label', for: cid }, cb, h('span', null, o.text)));
      });
      clarifyFs.appendChild(clarifyList);
      t3Children.push(clarifyFs);
      var t3 = taskShell('t3', 'Задание 3. «Сходится ли RPS с профилем?»', t3Children, [
        h('p', null, h('strong', null, 'Разбор задания 3. '), 'Закрытая модель: X ≈ N / (R̄ + Z̄) = 20 / (0,42 + 2,00) = 8,264 ≈ 8,26 RPS.'),
        h('p', null, 'Попыток за 600 с: 8,264 × 600 = 4 958,7 ≈ 4 959 (±20). Фактический RPS отчёта A: 5 500 / 600 = 9,167 ≈ 9,17.'),
        h('p', null, 'Расхождение: (9,167 − 8,264) / 8,264 · 100% ≈ +10,9%.'),
        h('p', null, 'Уточнить нужно: распределение паузы (равномерные ли 1–3 с со средним 2,0 с), входит ли прогрев или другой интервал в счётчик, что считалось средним. Если Z̄ = 2,0 с, из отчёта следует R̄ ≈ 0,18 с, а не 0,42 с; если R̄ = 0,42 с, то Z̄ ≈ 1,76 с. Числа отчёта внутренне возможны, но требуют уточнения.')
      ], 'Проверить задание 3');
      taskUi.t3.checkBtn.addEventListener('click', function () {
        var c = state.ans.clarify.slice().sort().join(',');
        finishTask('t3', 'Задание 3', {
          rpsX: numMatches(state.ans.rpsX, TN_KEYS.rpsX),
          attX: numMatches(state.ans.attX, TN_KEYS.attX),
          rpsA: numMatches(state.ans.rpsA, TN_KEYS.rpsA),
          devA: numMatches(state.ans.devA, TN_KEYS.devA),
          clarify: c === 'mean,pause,warmup'
        }, [
          { key: 'rpsX', label: 'Ожидаемый RPS', hint: 'N / (R̄ + Z̄) = 20 / 2,42 (допуск ±0,1)' },
          { key: 'attX', label: 'Ожидаемые попытки за 600 с', hint: 'X · 600 (допуск ±20)' },
          { key: 'rpsA', label: 'Фактический RPS отчёта A', hint: '5 500 / 600 (допуск ±0,05)' },
          { key: 'devA', label: 'Расхождение, %', hint: '(факт − ожидание) / ожидание · 100% (допуск ±0,5 п.п.)' },
          { key: 'clarify', label: 'Что уточнить у автора', hint: 'нужны распределение паузы, вхождение прогрева/интервала в счётчик и что считалось средним; «ничего уточнять» — неверно' }
        ]);
      });
      tasksHost.appendChild(t3);

      if (!basic) {
        /* --- Задание 3б: отчёт B --- */
        var t3b = taskShell('t3b', 'Задание 3б. Отчёт B: сходится ли RPS?', [
          h('p', null, 'Отчёт B: та же закрытая модель (N = 20 VU, пауза 1–3 с, Z̄ = 2,0 с), среднее R̄ = 0,61 с; в отчёте 5 180 попыток за 600 с.'),
          h('div', { class: 't12-num-grid' },
            numField('t3b', 'xB', 'Ожидаемый RPS для B', 'Допуск ±0,1'),
            numField('t3b', 'rpsB', 'Фактический RPS отчёта B', 'Допуск ±0,05'),
            numField('t3b', 'devB', 'Расхождение B с ожиданием, %', 'Со знаком; допуск ±0,5 п.п.'))
        ], [
          h('p', null, h('strong', null, 'Разбор B. '), 'X = 20 / (0,61 + 2,00) = 7,663 ≈ 7,66 RPS; ожидаемо 7,66 × 600 = 4 598 попыток; факт 5 180 / 600 = 8,633 ≈ 8,63 RPS; расхождение (8,633 − 7,663) / 7,663 · 100% ≈ +12,7%.'),
          h('p', null, 'Для B среднее число запросов в полёте (4,7–5,3) больше пула сборки 4 — это согласуется с очередью к пулу как гипотезой, но не доказывает причину.')
        ], 'Проверить отчёт B');
        taskUi.t3b.checkBtn.addEventListener('click', function () {
          finishTask('t3b', 'Задание 3б (отчёт B)', {
            xB: numMatches(state.ans.xB, TN_KEYS.xB),
            rpsB: numMatches(state.ans.rpsB, TN_KEYS.rpsB),
            devB: numMatches(state.ans.devB, TN_KEYS.devB)
          }, [
            { key: 'xB', label: 'Ожидаемый RPS B', hint: '20 / (0,61 + 2,00) (допуск ±0,1)' },
            { key: 'rpsB', label: 'Фактический RPS B', hint: '5 180 / 600 (допуск ±0,05)' },
            { key: 'devB', label: 'Расхождение B, %', hint: '(8,633 − 7,663) / 7,663 · 100% (допуск ±0,5 п.п.)' }
          ]);
        });
        tasksHost.appendChild(t3b);

        /* --- Задание 3в: отчёт C --- */
        var t3c = taskShell('t3c', 'Задание 3в. Отчёт C: обратный вывод', [
          h('p', null, 'Отчёт C: та же закрытая модель (N = 20 VU, пауза 1–3 с, Z̄ = 2,0 с), среднее R̄ не выдано; в отчёте 5 000 попыток за 600 с, p95 = 0,70 с.'),
          h('div', { class: 't12-num-grid' },
            numField('t3c', 'rpsC', 'Фактический RPS отчёта C', 'Допуск ±0,05'),
            numField('t3c', 'rC', 'Обратный вывод: среднее R̄ для C, с', 'Из X = N/(R̄ + Z̄); допуск ±0,05'))
        ], [
          h('p', null, h('strong', null, 'Разбор C. '), '5 000 / 600 = 8,333 ≈ 8,33 RPS; обратный вывод: R̄ = 20 / 8,333 − 2,00 = 2,40 − 2,00 = 0,40 с — совместимо с p95 = 0,70 с.'),
          h('p', null, 'Обратите внимание: 0 HTTP-ошибок из 5 000 не отменяет нарушения Q1 (один ответ 200 без слайдов 29–30) — это отдельный критерий.')
        ], 'Проверить отчёт C');
        taskUi.t3c.checkBtn.addEventListener('click', function () {
          finishTask('t3c', 'Задание 3в (отчёт C)', {
            rpsC: numMatches(state.ans.rpsC, TN_KEYS.rpsC),
            rC: numMatches(state.ans.rC, TN_KEYS.rC)
          }, [
            { key: 'rpsC', label: 'Фактический RPS C', hint: '5 000 / 600 (допуск ±0,05)' },
            { key: 'rC', label: 'Среднее R̄ для C, с', hint: 'R̄ = 20 / RPS − 2,00 (допуск ±0,05)' }
          ]);
        });
        tasksHost.appendChild(t3c);

        /* --- Задание 4: вопрос о Q1 --- */
        var t4 = taskShell('t4', 'Задание 4. Почему «0 ошибок из 5 000» в отчёте C не отменяет нарушения Q1?', [
          h('p', null, 'В отчёте C: HTTP-ошибки 0 из 5 000, но один ответ с HTTP 200 пришёл без слайдов 29–30; сколько всего ответов проверили по Q1 — не указано.'),
          radioGroup('t4', 'q1c', 'tn-q1c', 'Выберите верное объяснение', [
            { value: 'a', text: '(а) Потому что 0 ошибок — это ошибка округления.' },
            { value: 'b', text: '(б) P2 считает только не-HTTP-200 и сетевые ошибки; HTTP 200 без слайдов 29–30 — дефект содержимого (Q1), а сколько ответов проверили по Q1 — не указано.' },
            { value: 'c', text: '(в) Потому что 5 000 попыток недостаточно для P2.' }
          ])
        ], [
          h('p', null, h('strong', null, 'Разбор вопроса. '), 'HTTP-ошибки C: 0 из 5 000 → P2 соответствует по определению P2 (только не-HTTP-200 и сетевые ошибки).'),
          h('p', null, 'Но ответ с HTTP 200 без слайдов 29–30 — дефект содержимого, это Q1. Сколько ответов проверили по Q1, не сказано, поэтому доля неполных неизвестна (≥ 1/5 000 = 0,02%). Ноль HTTP-ошибок не отменяет нарушения Q1. Верный ответ — (б).')
        ], 'Проверить вопрос о Q1');
        taskUi.t4.checkBtn.addEventListener('click', function () {
          finishTask('t4', 'Задание 4', { q1c: state.ans.q1c === 'b' }, [
            { key: 'q1c', label: 'Объяснение о Q1', hint: 'P2 — только HTTP-ошибки; дефект содержимого относится к Q1 и не отменяется нулём HTTP-ошибок' }
          ]);
        });
        tasksHost.appendChild(t4);
      }
    }

    function updateLevelUI() {
      var adv = state.level === 'advanced';
      levelDesc.textContent = adv
        ? 'Продвинутый уровень: 18 пунктов (задания 1–3, отчёты B и C, вопрос о Q1); формулы-подсказки скрыты; для зачёта нужно не меньше 15 из 18, верный выбор (б) в задании 2 и верный ответ о Q1.'
        : 'Базовый уровень: 12 пунктов (задания 1–3); доступны формулы-подсказки; для зачёта нужно не меньше 10 из 12 и верный выбор (б) в задании 2.';
      renderTasks();
      updateSummaryUI(tnSummary(state));
    }

    updateLevelUI();
  }

  /* =====================================================================
   * Регистрация занятия 12 (бывшее занятие 13, план А)
   * ===================================================================== */

  Q.registerLesson({
    id: 't12',
    number: 12,
    slug: 'performance',
    title: 'Производительность и устойчивость',
    minutes: 80,
    source: 'Занятие-13.md §6.1–6.2 (перенесено в занятие 12 по плану А); сверка 31.12.2026',
    summary: 'Производительность и устойчивость: p95/p99 и доля ошибок, границы P1/P2/Q1, паспорт нагрузочного испытания и локальная дискретная модель очереди. Студент считает метрики, разбирает отчёты A–F, запускает модель нагрузки, заполняет паспорт из 7 полей и защищает вывод; HTTP 200 с ok:false — не успех.',
    trainers: [
      {
        id: 't12-load-polygon',
        kind: 'flagship',
        minutes: 13,
        title: 'Полигон нагрузки: собери опыт и защити вывод',
        goal: 'Разобрать отчёты A–F по критериям P1/P2/Q1, собрать профиль в локальной модели очереди, заполнить паспорт из 7 полей и вынести заключение с ограничением и решением — без подгонки под «зелёный».',
        keywords: 'нагрузочное тестирование, производительность, p95, p99, P1, P2, Q1, SLO, паспорт испытания, закон Литтла, закрытая модель, открытая модель, пул, тайм-аут, ретраи, HTTP 200 ok:false, k6',
        context: [
          'Сквозной сервис — учебный аналог konspekt-app: получает Markdown-конспект (разделитель слайдов ---) и возвращает HTML-презентацию. Реальный /api/build при ошибке сборки отвечает HTTP 200 с {ok:false}: наивный k6-сценарий видит 200 и не замечает ошибку или потерю слайдов.',
          'Критерии: P1 — p95 задержки ≤ 1,00 с; P2 — доля HTTP-ошибок (не-HTTP-200, сетевая ошибка, тайм-аут) ≤ 0,5%; Q1 — все слайды, текст и порядок. Везде граница включена (≤). Положительное заключение требует всех трёх критериев.',
          'Всё работает офлайн: отчёты A–F — готовые учебные данные, модель нагрузки — локальный расчёт в браузере с воспроизводимым seed, без сетевых запросов.'
        ],
        theory: [
          { title: 'Три статуса и граница ≤', text: 'P1: p95 ≤ 1,00 с → соответствует, иначе не соответствует. P2: доля HTTP-ошибок (не-HTTP-200 или сетевая ошибка/тайм-аут) ≤ 0,5% → соответствует. Q1: все слайды, текст и порядок; не проверяли или нет данных → недостаточно данных; найден дефектный ответ → не соответствует. Значения ровно на границе (1,00 с; 0,50%) допустимы, но округлённые числа нужно сверять с исходными.' },
          { title: 'P2 — это не Q1', text: 'HTTP 200 с {ok:false} или ответ без слайдов 29–30 — не HTTP-ошибка. По текущему определению P2 такие ответы не нарушают P2, но нарушают Q1. Ноль HTTP-ошибок не доказывает сохранность содержимого.' },
          { title: 'Паспорт из 7 полей', text: 'Цель; профиль и среда; длительность (60 с прогрева вне отчёта + 600 с измерения); наблюдения; пороги; объект (какая версия выдана); материалы повторения (конспект и эталон, сценарий, исходный отчёт). Версия не выдана — так и пишут; выдуманная точная сборка хуже честного «не выдана».' },
          { title: 'Закон Литтла и модели нагрузки', text: 'Закрытая модель: N виртуальных пользователей, каждый ждёт ответ и спит паузу Z; X ≈ N / (R̄ + Z̄), в полёте RPS × R̄. Открытая модель: темп λ задан извне (Пуассон) и не снижается при замедлении сервера; L = λ · R̄.' },
          { title: 'Что упрощает модель', text: 'Один CPU (1 vCPU): parse + assemble; ожидание темы не занимает CPU, но занимает слот пула; пул 0/4/1 — FIFO; тайм-аут — клиентский предел на весь запрос; ретрай только после ошибки; Q1 — не проводилась / все успешные / первые 5% успешных; жёсткая граница окна исключает незавершённые попытки (K > 0). Модель не измеряет реальный сервис.' },
          { title: 'Правило решения и ограничение вывода', text: 'Есть «не соответствует» → «исправить»; нарушений нет, но есть «недостаточно данных» → «выпускать с ограничениями»; все три «соответствует» → «выпускать». Ограничение вывода — что именно этот прогон не доказывает (свободный текст, минимум 8 символов).' }
        ],
        hints: [
          'Статусы: P1 — p95 против 1,00 с; P2 — доля HTTP-ошибок против 0,5%; Q1 — содержимое. Граница ≤ включена: 1,00 с и 0,50% — соответствие. Не проверяли Q1 или нет p95/числа попыток — «недостаточно данных».',
          'В карточках не путайте P2 и Q1: HTTP 200 без слайдов и {ok:false} — дефект Q1, а не HTTP-ошибка. В обосновании отмечайте только верные утверждения (их может быть несколько).',
          'В модели смотрите на строку Q1 (проверялась ли), на K (прервано при жёсткой границе) и на разницу «HTTP 200» и «успешные по бизнес-результату». При K > 0 и доле HTTP-ошибок ≤ 0,5% статус P2 — «недостаточно данных».',
          'Паспорт: профиль сверяйте с фактическим запуском (в продвинутом уровне поле подставлено профилем лекции — проверьте), длительность — 60 с прогрева вне отчёта + 600 с измерения, версия — «v1.4, точный идентификатор не выдан», повторение — конспект и эталон + сценарий + исходный отчёт. Решение: нарушение → «исправить»; нехватка данных → «выпускать с ограничениями»; всё соответствует → «выпускать».'
        ],
        source: 'Занятие-13.md §6.1; §3.2, §5.1–5.2; сверка 31.12.2026',
        modelNote: 'Карточки A–F — учебные отчёты из §6.1. Полигон нагрузки — локальная дискретная модель очереди (mulberry32, seed из конфигурации): не отправляет запросов и не измеряет реальный сервис. Реальный контракт /api/build: HTTP 200 с {ok:false} при ошибке сборки — наивный k6 видит 200.',
        mount: mountLoadPolygon
      },
      {
        id: 't12-three-numbers',
        kind: 'short',
        minutes: 6,
        title: 'Разминка: три честных числа отчёта',
        goal: 'За три микрозадания посчитать среднее и p95 на 12 задержках, верхнюю границу 3/N для «0 из 5 000» и RPS по закону Литтла — с формулой и разбором после проверки.',
        keywords: 'среднее, p95, ближайший ранг, правило трёх, 3/N, доля ошибок, RPS, закон Литтла, закрытая модель, производительность',
        context: [
          'Три числа честного отчёта: среднее и p95 на 12 задержках, верхняя граница для «0 ошибок из 5 000» по правилу трёх (3/N) и RPS по закону Литтла для закрытой модели.',
          'p95 в задании 1 считается методом ближайшего ранга: элемент с номером ⌈0,95·N⌉ в упорядоченном ряду (нумерация с 1). В отчёте метод нужно называть: на малой выборке он меняет вердикт.',
          'Ввод принимает запятую и точку; пустое поле не считается нулём. После проверки показываются формула и разбор.'
        ],
        theory: [
          { title: 'Среднее и p95', text: 'Среднее = сумма / n. Ближайший ранг: p95 — значение с номером ⌈0,95·n⌉ (1-based). Линейная интерполяция (R-7, как в k6): позиция p·(n−1). На 12 значениях: среднее 0,44 с, p95 (ближайший ранг) 1,90 с; 11 из 12 ≤ 1 с, но P1 нарушен.' },
          { title: 'Правило трёх и доля ошибок', text: 'При 0 ошибок из N верхняя 95% граница доли ≈ 3/N. Для N = 5 000 это 0,06% (точно 0,0599%). Чтобы 3/N ≤ 0,5%, нужно N ≥ 600 (3/600 = 0,5% — граница допустима). Ноль ошибок в выборке не гарантирует нуля в будущем и ничего не говорит о содержимом (Q1).' },
          { title: 'Закон Литтла', text: 'Закрытая модель: X ≈ N / (R̄ + Z̄) запросов в секунду; попыток за T ≈ X·T. Отчёт A: N = 20, R̄ = 0,42 с, Z̄ = 2,0 с → 8,26 RPS и ≈ 4 959 попыток за 600 с, а в отчёте 5 500 попыток (9,17 RPS, +10,9%). Расхождение требует уточнить паузу, окно и что считалось средним.' },
          { title: 'Связь с P1/P2/Q1', text: 'P1: p95 ≤ 1,00 с. P2: доля HTTP-ошибок ≤ 0,5% (граница включена). Q1: все слайды, текст и порядок; ноль HTTP-ошибок не отменяет дефекта содержимого.' }
        ],
        hints: [
          'Задание 1: сложите 12 значений и разделите на 12; для p95 по ближайшему рангу возьмите номер ⌈0,95·12⌉ = 12. Сравните p95 с 1,00 с.',
          'Задание 2: доля в процентах = часть / целое × 100; правило трёх — 3/N; граница P2 ≤ 0,5% включается (3/600 = 0,5%).',
          'Задание 3: X = N/(R̄+Z̄); ожидаемые попытки = X·600; фактический RPS = попытки/600; расхождение = (факт − ожидание)/ожидание × 100%. Для B и C — те же формулы.'
        ],
        source: 'Занятие-13.md §6.2; §3.2.2–3.2.4; сверка 31.12.2026',
        modelNote: 'Числа задач — учебные данные из §6.2/§3.2 (D4, отчёты A/B/C); расчёты детерминированы, сеть не используется.',
        mount: mountThreeNumbers
      }
    ]
  });

})();
