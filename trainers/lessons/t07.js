/* Занятие 7. System Design и архитектура качества.
 * Тренажёры:
 *   t07-resilience — «Полигон устойчивости: 30 дней движка курсов» (флагман);
 *   t07-scenario   — «Конструктор сценария качества „Движок курсов“» (короткий).
 * Классический скрипт без сборки, сети, eval и внешних ресурсов.
 * Числа полигона — учебная модель (§6.1 отчёта «Занятие-07.md»). */
(function (root) {
  'use strict';

  var Q = root.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  /* ====================== Общие утилиты ====================== */

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function fmtInt(n) {
    var v = Math.round(Number(n));
    if (!isFinite(v)) return '0';
    var neg = v < 0;
    v = Math.abs(v);
    return (neg ? '−' : '') + String(v).replace(/\B(?=(\d{3})+(?!\d))/g, ' ');
  }

  function fmtDec(n, digits) {
    var v = Number(n);
    if (!isFinite(v)) v = 0;
    return v.toFixed(digits).replace('.', ',');
  }

  function fmtTrim(n, digits) {
    var s = fmtDec(n, digits);
    if (s.indexOf(',') !== -1) s = s.replace(/,?0+$/, '');
    return s;
  }

  function fmtSlo(n) {
    return fmtTrim(n, 4);
  }

  function fmtUsed(pct) {
    var v = Number(pct) || 0;
    if (v >= 100) return fmtInt(Math.floor(v + 1e-9)) + ' %';
    return fmtDec(v, 1) + ' %';
  }

  function lowerFirst(s) {
    s = String(s || '');
    return s ? s.charAt(0).toLowerCase() + s.slice(1) : s;
  }

  function labelOf(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i].label;
    return '';
  }

  /* ====================== Стили (префикс .t07-) ====================== */

  var T07_CSS = [
    '.t07{--t07-ink:#162033;--t07-mut:#48566b;--t07-line:#c7d1df;--t07-soft:#f3f6fa;--t07-acc:#1b4f9c;--t07-ok:#0b6b3a;--t07-ok-bg:#e9f7ef;--t07-bad:#9b1c1c;--t07-bad-bg:#fdeeee;--t07-warn:#684100;--t07-warn-bg:#fff5d9;display:grid;gap:16px;min-width:0;max-width:100%;color:var(--t07-ink);overflow-wrap:anywhere}',
    '.t07 *{box-sizing:border-box}',
    '.t07 [hidden]{display:none !important}',
    '.t07 fieldset{min-width:0;margin:0}',
    '.t07 .t07-fieldset,.t07 .t07-policy-block{border:0;padding:0;margin-left:0;margin-right:0}',
    '.t07 .t07-card{min-width:0;padding:16px;border:1px solid var(--t07-line);border-radius:14px;background:#fff}',
    '.t07 h2{font-size:1.15rem;line-height:1.3;margin:0 0 8px}',
    '.t07 h3{font-size:1rem;line-height:1.3;margin:14px 0 6px}',
    '.t07 p{margin:6px 0;line-height:1.5}',
    '.t07 ul,.t07 ol{margin:6px 0;padding-left:20px;line-height:1.5}',
    '.t07 li{margin:3px 0}',
    '.t07 code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.92em;white-space:normal;overflow-wrap:anywhere}',
    '.t07 .t07-lead{margin:0 0 8px}',
    '.t07 .t07-cols{display:grid;gap:16px;grid-template-columns:repeat(auto-fit,minmax(min(100%,330px),1fr));align-items:start}',
    '.t07 .t07-stack{display:grid;gap:14px;min-width:0;align-content:start}',
    '.t07 .t07-row{display:flex;flex-wrap:wrap;gap:10px;align-items:center}',
    '.t07 .t07-options{display:flex;flex-wrap:wrap;gap:8px;margin:6px 0 0;padding:0;border:0}',
    '.t07 .t07-opt{display:inline-flex;align-items:center;gap:8px;max-width:100%;min-height:44px;padding:8px 12px;border:1px solid #7b8da3;border-radius:10px;background:#fff;cursor:pointer;line-height:1.3}',
    '.t07 .t07-opt input{width:18px;height:18px;margin:0;accent-color:var(--t07-acc);flex:0 0 auto}',
    '.t07 .t07-opt:focus-within{outline:3px solid var(--t07-acc);outline-offset:2px}',
    '.t07 .t07-check{display:flex;align-items:flex-start;gap:10px;min-height:44px;padding:8px 10px;border:1px solid #7b8da3;border-radius:10px;background:#fff;cursor:pointer;line-height:1.4}',
    '.t07 .t07-check input{width:18px;height:18px;margin:2px 0 0;accent-color:var(--t07-acc);flex:0 0 auto}',
    '.t07 .t07-check:focus-within{outline:3px solid var(--t07-acc);outline-offset:2px}',
    '.t07 .t07-check-text{display:grid;gap:2px;min-width:0}',
    '.t07 .t07-checks{display:grid;gap:8px;margin-top:6px}',
    '.t07 .t07-legend{font-weight:700;padding:0;margin:0 0 4px;line-height:1.35}',
    '.t07 .t07-sub{font-weight:700;margin:12px 0 4px}',
    '.t07 .t07-hint{margin:4px 0 0;color:var(--t07-mut);font-size:.9rem;line-height:1.4}',
    '.t07 .t07-field{display:grid;gap:4px;margin:8px 0;min-width:0}',
    '.t07 .t07-field > label{font-weight:600;line-height:1.35}',
    '.t07 select,.t07 input[type="text"],.t07 input[type="number"],.t07 textarea{width:100%;max-width:100%;min-height:44px;padding:8px 10px;border:1px solid #7b8da3;border-radius:8px;background:#fff;color:var(--t07-ink);font:inherit;line-height:1.35}',
    '.t07 textarea{min-height:72px;resize:vertical}',
    '.t07 select:focus-visible,.t07 input:focus-visible,.t07 textarea:focus-visible,.t07 button:focus-visible,.t07 summary:focus-visible{outline:3px solid var(--t07-acc);outline-offset:2px}',
    '.t07 select:disabled{background:var(--t07-soft);color:var(--t07-mut)}',
    '.t07 .t07-policy-block{padding:8px 0;border-top:1px dashed var(--t07-line)}',
    '.t07 .t07-policy-block:first-of-type{border-top:0;padding-top:0}',
    '.t07 .t07-policy-title{display:block;font-weight:700;margin:0 0 2px;line-height:1.35}',
    '.t07 .t07-check .t07-policy-title{margin:0}',
    '.t07 .t07-budget-num{display:block;font-size:1.5rem;font-weight:800;line-height:1.2;margin:8px 0 2px}',
    '.t07 .t07-gauge{height:14px;border-radius:999px;background:#dfe6ef;overflow:hidden;margin:8px 0 4px;max-width:100%}',
    '.t07 .t07-gauge > span{display:block;height:100%;background:var(--t07-acc)}',
    '.t07 .t07-gauge.is-ok > span{background:#14804a}',
    '.t07 .t07-gauge.is-bad > span{background:#b42323}',
    '.t07 .t07-metrics{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(120px,1fr));margin:10px 0}',
    '.t07 .t07-metric{border:1px solid var(--t07-line);border-radius:10px;padding:8px 10px;background:var(--t07-soft);min-width:0}',
    '.t07 .t07-metric span{display:block;font-size:.8rem;color:var(--t07-mut);line-height:1.3}',
    '.t07 .t07-metric strong{display:block;font-size:1.08rem;line-height:1.3;margin-top:2px}',
    '.t07 .t07-box{margin:8px 0;padding:10px 12px;border-radius:10px}',
    '.t07 .t07-verdict-title{font-weight:800;margin:0 0 4px}',
    '.t07 .t07-gate{margin:2px 0}',
    '.t07 .t07-latency{color:var(--t07-warn);background:var(--t07-warn-bg);border-radius:8px;padding:4px 8px;margin-top:6px}',
    '.t07 .t07-feedback-title{font-weight:700;margin:0}',
    '.t07 .t07-feedback ul{margin:6px 0 0;padding-left:18px}',
    '.t07 .t07-table{width:100%;border-collapse:collapse;font-size:.9rem;min-width:440px}',
    '.t07 .t07-table th,.t07 .t07-table td{padding:6px 8px;border-bottom:1px solid var(--t07-line);text-align:left;vertical-align:middle}',
    '.t07 .t07-table th{font-weight:700}',
    '.t07 .t07-table td.t07-num,.t07 .t07-table th.t07-num{text-align:right;white-space:nowrap}',
    '.t07 .t07-table tfoot td{font-weight:800}',
    '.t07 .t07-table caption{text-align:left;padding:0 0 4px}',
    '.t07 .t07-bar{height:10px;min-width:70px;border-radius:999px;background:#dfe6ef;overflow:hidden}',
    '.t07 .t07-bar > span{display:block;height:100%;background:var(--t07-acc)}',
    '.t07 .t07-table-scroll{max-width:100%;overflow-x:auto}',
    '.t07 .t07-events{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(100%,220px),1fr));margin:8px 0 0}',
    '.t07 .t07-event{border:1px solid var(--t07-line);border-radius:10px;padding:8px 10px;background:var(--t07-soft);min-width:0}',
    '.t07 .t07-event strong{display:block;line-height:1.35}',
    '.t07 .t07-event .t07-event-meta{margin:2px 0 4px}',
    '.t07 .t07-details{border:1px solid var(--t07-line);border-radius:10px;padding:8px 12px;background:#fff;margin:10px 0 0;min-width:0}',
    '.t07 summary{cursor:pointer;font-weight:700;min-height:32px;line-height:1.4}',
    '.t07 .t07-formula{font-size:.9rem}',
    '.t07 .t07-formula li{margin:4px 0}',
    '.t07 .t07-slot{border:1px solid var(--t07-line);border-radius:12px;padding:10px 12px;margin:0 0 10px;background:#fff;min-width:0}',
    '.t07 .t07-slot.has-error{border-color:#b42323;background:#fffafa}',
    '.t07 .t07-slot.is-ok{border-color:#14804a;background:#f8fdf9}',
    '.t07 .t07-slot-msg{margin:6px 0 0;font-size:.9rem;line-height:1.4}',
    '.t07 .t07-slot-msg .t07-msg-bad{color:var(--t07-bad);font-weight:700}',
    '.t07 .t07-slot.is-ok .t07-slot-msg{color:var(--t07-ok);font-weight:700}',
    '.t07 .t07-msg-ok{color:var(--t07-ok);font-weight:700}',
    '.t07 .t07-inline-msg{font-size:.9rem;line-height:1.45;margin:6px 0 0}',
    '.t07 .t07-phrase{font-size:1.02rem;line-height:1.55;border-left:4px solid var(--t07-acc);padding:8px 12px;background:var(--t07-soft);border-radius:0 10px 10px 0;margin:6px 0 0}',
    '.t07 .t07-measure-grid{display:grid;gap:8px;grid-template-columns:repeat(auto-fit,minmax(min(100%,130px),1fr))}',
    '.t07 .t07-measure-grid .t07-field{margin:0}',
    '.t07 .t07-step{padding:10px 12px;border:1px solid var(--t07-line);border-radius:10px;background:#fff;min-width:0}',
    '.t07 .t07-step-title{font-weight:700;margin:0 0 4px;font-size:1rem;line-height:1.35}',
    '.t07 .t07-steps{display:grid;gap:10px}',
    '.t07 .t07-adv{background:#f7f9fd}',
    '.t07 .t07-tasks{list-style:none;padding:0;margin:6px 0}',
    '.t07 .t07-tasks li{padding:4px 0;border-bottom:1px dashed var(--t07-line);line-height:1.4}',
    '.t07 .t07-task-ok{color:var(--t07-ok);font-weight:700}',
    '.t07 .t07-task-wait{color:var(--t07-mut)}',
    '.t07 .t07-dirty{margin:6px 0 0;color:var(--t07-warn);background:var(--t07-warn-bg);border-radius:8px;padding:6px 8px;font-size:.9rem}',
    '.t07 .t07-cost{font-size:.9rem;margin:6px 0 0;line-height:1.45}',
    '.t07 .t07-hint-btn{margin-top:6px}',
    '.t07 .t07-example{border:1px dashed var(--t07-acc);background:#f5f8fe}',
    '.t07 .t07-pred{margin:6px 0 0;line-height:1.45}',
    '@media (prefers-reduced-motion: no-preference){.t07 .t07-gauge > span{transition:width .2s ease}}',
    '@media (max-width:480px){.t07 .t07-card{padding:12px}.t07 .t07-opt{width:100%}}'
  ].join('\n');

  /* ====================== 1. Полигон устойчивости ====================== */

  var RES_TOTAL = 4320000;
  var RES_SLOS = [99.5, 99.9, 99.95, 99.99];
  var RES_TIMEOUTS = [
    { value: 0.5, label: '0,5 с' },
    { value: 1.5, label: '1,5 с' },
    { value: 30, label: '30 с' }
  ];
  var RES_RETRIES = [
    { id: 'none', label: 'нет' },
    { id: 'immediate', label: '3 немедленных' },
    { id: 'backoff', label: 'backoff+jitter (паузы 200 и 600 мс, окно 2 с)' }
  ];
  var RES_REASONS = [
    { id: 'budget', label: 'Бюджет исчерпан: инциденты, ретраи или перегрузка дают больше плохих ответов, чем допускает SLO' },
    { id: 'timeout', label: 'Слишком короткий тайм-аут: ложные отказы на нормальном потоке съедают бюджет' },
    { id: 'duplicates', label: 'Бюджет в норме, но дубли публикаций провалили гейт корректности' },
    { id: 'within', label: 'Политика укладывается в бюджет и не создаёт дублей' }
  ];
  var RES_COST_ANSWERS = [
    { id: 'cache', label: 'Кеш: +5 у.е./мес — без него пик ×5 добавляет минимум 3 000 плохих' },
    { id: 'zone', label: 'Вторая зона: +20 у.е./мес — минимальная стоимость допуска' },
    { id: 'zero', label: '0 у.е.: достаточно настроить тайм-аут и ретраи без кеша' },
    { id: 'timeout', label: 'Достаточно тайм-аута 0,5 с: он дешевле кеша' }
  ];
  var RES_PREDICTIONS = [
    { id: 'e1', label: 'E1. Медленное хранилище (день 8)' },
    { id: 'e2', label: 'E2. Неоднозначный ответ (день 19)' },
    { id: 'e3', label: 'E3. Пик ×5 (день 24)' },
    { id: 'e4', label: 'E4. Отравленная зависимость (день 29)' }
  ];

  function defaultResPolicy() {
    return { timeout: 30, retry: 'immediate', idempotency: false, breaker: false, bulkhead: false, cache: false, shedding: false };
  }

  function sanitizeResPolicy(raw) {
    var p = defaultResPolicy();
    if (!raw || typeof raw !== 'object') return p;
    if (raw.timeout === 0.5 || raw.timeout === 1.5 || raw.timeout === 30) p.timeout = raw.timeout;
    if (raw.retry === 'none' || raw.retry === 'immediate' || raw.retry === 'backoff') p.retry = raw.retry;
    p.idempotency = !!raw.idempotency;
    p.breaker = !!raw.breaker;
    p.bulkhead = !!raw.bulkhead;
    p.cache = !!raw.cache;
    p.shedding = !!raw.shedding;
    return p;
  }

  function defaultResState() {
    return {
      level: 'basic',
      slo: 99.9,
      base: '30',
      policy: defaultResPolicy(),
      prediction: '',
      last: null,
      flags: { acceptedBasic: false, proved9999: false },
      fields: { reason: '', reasonText: '', price: '', risk: '' },
      costAnswer: '',
      runs: 0
    };
  }

  function sanitizeResState(raw) {
    var d = defaultResState();
    if (!raw || typeof raw !== 'object') return d;
    d.level = raw.level === 'advanced' ? 'advanced' : 'basic';
    d.slo = RES_SLOS.indexOf(Number(raw.slo)) !== -1 ? Number(raw.slo) : d.slo;
    d.base = raw.base === 'avg' ? 'avg' : '30';
    d.policy = sanitizeResPolicy(raw.policy);
    if (raw.prediction === 'e1' || raw.prediction === 'e2' || raw.prediction === 'e3' || raw.prediction === 'e4') d.prediction = raw.prediction;
    if (raw.last && typeof raw.last === 'object' && raw.last.policy) {
      var lslo = RES_SLOS.indexOf(Number(raw.last.slo)) !== -1 ? Number(raw.last.slo) : 99.9;
      d.last = {
        policy: sanitizeResPolicy(raw.last.policy),
        slo: lslo,
        prediction: (raw.last.prediction === 'e1' || raw.last.prediction === 'e2' || raw.last.prediction === 'e3' || raw.last.prediction === 'e4') ? raw.last.prediction : ''
      };
    }
    if (raw.flags && typeof raw.flags === 'object') {
      d.flags.acceptedBasic = !!raw.flags.acceptedBasic;
      d.flags.proved9999 = !!raw.flags.proved9999;
    }
    if (raw.fields && typeof raw.fields === 'object') {
      ['reason', 'reasonText', 'price', 'risk'].forEach(function (k) {
        d.fields[k] = typeof raw.fields[k] === 'string' ? raw.fields[k].slice(0, 700) : '';
      });
      if (!RES_REASONS.some(function (r) { return r.id === d.fields.reason; })) d.fields.reason = '';
    }
    if (raw.costAnswer === 'cache' || raw.costAnswer === 'zone' || raw.costAnswer === 'zero' || raw.costAnswer === 'timeout') d.costAnswer = raw.costAnswer;
    d.runs = Number.isInteger(raw.runs) && raw.runs >= 0 ? raw.runs : 0;
    return d;
  }

  /* Чистая детерминированная функция учебной модели (§6.1). */
  function simulateResilience(policy, sloPct) {
    var total = RES_TOTAL;
    var budget = Math.round(total * (100 - sloPct) / 100);

    var base = policy.timeout === 0.5 ? 1296 : (policy.timeout === 1.5 ? 86 : 0);
    var mRetry = policy.retry === 'none' ? 1 : (policy.retry === 'immediate' ? 2 : 1.1);
    var m30 = (policy.timeout === 30 && !policy.bulkhead) ? 2 : 1;
    var e1 = Math.round(3000 * mRetry * m30);

    var e2Bad, duplicates;
    if (policy.retry !== 'none') {
      e2Bad = 0;
      duplicates = policy.idempotency ? 0 : 60;
    } else if (policy.idempotency) {
      e2Bad = 60;
      duplicates = 0;
    } else {
      e2Bad = 30;
      duplicates = 30;
    }

    var e3 = policy.cache ? 0 : (policy.shedding ? 3000 : 12000);
    var e4 = policy.breaker ? 200 : Math.round(600 * mRetry);

    var bad = base + e1 + e2Bad + e3 + e4;
    return {
      total: total,
      budget: budget,
      base: base,
      e1: e1,
      e2Bad: e2Bad,
      e3: e3,
      e4: e4,
      bad: bad,
      duplicates: duplicates,
      sliPct: (1 - bad / total) * 100,
      budgetUsedPct: bad / budget * 100,
      sloGate: bad <= budget,
      correctnessGate: duplicates === 0,
      latencyWarning: policy.timeout === 30,
      mRetry: mRetry,
      m30: m30
    };
  }

  function acceptableReasons(res, policy) {
    if (res.sloGate && res.correctnessGate) return ['within'];
    if (res.sloGate && !res.correctnessGate) return ['duplicates'];
    if (policy.timeout === 0.5) return ['timeout', 'budget'];
    return ['budget'];
  }

  function reasonWhyText(res, policy) {
    if (res.sloGate && res.correctnessGate) return 'оба гейта пройдены';
    if (res.sloGate && !res.correctnessGate) {
      return 'бюджет в норме (' + fmtUsed(res.budgetUsedPct) + '), но дублей ' + fmtInt(res.duplicates) + ' — провален гейт корректности';
    }
    if (policy.timeout === 0.5) {
      return 'бюджет превышен (' + fmtUsed(res.budgetUsedPct) + '); тайм-аут 0,5 с даёт ' + fmtInt(res.base) + ' ложных отказов';
    }
    return 'бюджет превышен (' + fmtUsed(res.budgetUsedPct) + '); гейт SLO не пройден';
  }

  function mountResilience(root, api) {
    var h = api.h;
    var st = sanitizeResState(api.loadState(null));
    var ctrl = {};
    var basicHintEls = [];

    root.appendChild(h('style', { text: T07_CSS }));
    var wrap = h('div', { class: 't07 t07-res' });
    root.appendChild(wrap);

    function saveRes() {
      api.saveState(JSON.parse(JSON.stringify(st)));
    }

    function radioOpt(name, value, labelText, checked, onPick) {
      var input = h('input', { type: 'radio', name: name, value: String(value), checked: !!checked });
      input.addEventListener('change', function () { if (input.checked) onPick(value); });
      return { input: input, label: h('label', { class: 't07-opt' }, input, h('span', null, labelText)) };
    }

    function checkboxOpt(id, titleText, hintText, checked, onChange) {
      var input = h('input', { type: 'checkbox', id: id, checked: !!checked });
      var text = h('span', { class: 't07-check-text' },
        h('strong', { class: 't07-policy-title' }, titleText),
        hintText ? h('span', { class: 't07-hint t07-basic-hint' }, hintText) : null
      );
      if (hintText) basicHintEls.push(text.querySelector('.t07-basic-hint'));
      input.addEventListener('change', function () { onChange(input.checked); });
      return { input: input, label: h('label', { class: 't07-check', for: id }, input, text) };
    }

    /* ---------- Вводная карточка и уровень ---------- */
    var levelDesc = h('p', { class: 't07-lead' });
    var intro = h('section', { class: 'panel t07-card' },
      h('h2', null, 'Полигон устойчивости: 30 дней движка курсов'),
      h('p', { class: 't07-lead' },
        'Сквозной продукт — «движок курсов» (konspekt-app): ',
        h('code', null, 'GET/PUT /api/draft'), ', ', h('code', null, 'POST /api/preview'), ', ',
        h('code', null, 'POST /api/build'), ' и учебный маршрут ', h('code', null, 'POST /api/publish'),
        '. Лимит запроса — 5 МБ. Хранилище в модели — учебное.'),
      h('p', { class: 'small muted' },
        'Учебная модель: 4 инцидента за 30 дней, 4 320 000 запросов, 7 переключателей политики. Числа иллюстративные и не являются замером продакшена; одинаковые переключатели и SLO всегда дают один результат.'),
      h('fieldset', { class: 't07-fieldset' },
        h('legend', { class: 't07-legend' }, 'Уровень сложности'),
        h('div', { class: 't07-options' },
          radioOpt('t07r-level', 'basic', 'Базовый: SLO 99,9 %, подсказки включены', st.level === 'basic', function () { setResLevel('basic'); }).label,
          radioOpt('t07r-level', 'advanced', 'Усложнённый: SLO 99,99 %, стоимость и «аварийный комитет»', st.level === 'advanced', function () { setResLevel('advanced'); }).label
        )
      ),
      levelDesc
    );

    /* ---------- Сценарий месяца (контекст) ---------- */
    var events = [
      { code: 'E1', title: 'Медленное хранилище', meta: 'День 8, 20:00–20:30 · 30 мин', text: 'storage отвечает 8 с на вызов; 60 % маршрутов зависят от него. Под ударом 30 × 100 = 3 000 запросов.' },
      { code: 'E2', title: 'Неоднозначный ответ', meta: 'День 19, 03:00–03:30 · 30 мин', text: '300 публикаций; у 20 % (60) коммит прошёл, но клиент получил 502 или тайм-аут. Повтор без ключа создаёт вторую запись.' },
      { code: 'E3', title: 'Пик ×5', meta: 'День 24, 12:00–12:30 · 30 мин', text: '500 запросов/мин при ёмкости origin 400 запросов/мин. 3 000 сверх ёмкости или 12 000 при коллапсе на 60 мин.' },
      { code: 'E4', title: 'Отравленная зависимость', meta: 'День 29, 09:00–09:20 · 20 мин', text: 'storage отвечает ошибкой на 50 % вызовов: 20 × 100 × 0,6 = 1 200 под ударом, 600 плохих без защиты.' }
    ];
    var eventsPanel = h('section', { class: 'panel t07-card' },
      h('h2', null, 'Сценарий месяца: 4 события (учебный скрипт)'),
      h('div', { class: 't07-events' }, events.map(function (ev) {
        return h('div', { class: 't07-event' },
          h('strong', null, ev.code + '. ' + ev.title),
          h('p', { class: 'small muted t07-event-meta' }, ev.meta),
          h('p', { class: 'small', style: { margin: '0' } }, ev.text)
        );
      }))
    );

    /* ---------- Левая колонка: SLO, политика, прогон ---------- */
    var sloSelect = h('select', { id: 't07r-slo' });
    RES_SLOS.forEach(function (s) {
      sloSelect.appendChild(h('option', { value: String(s) }, fmtSlo(s) + ' %'));
    });
    sloSelect.value = String(st.slo);
    sloSelect.addEventListener('change', function () {
      st.slo = Number(sloSelect.value);
      onResEdited();
    });
    ctrl.slo = sloSelect;

    var budgetNum = h('strong', { class: 't07-budget-num' });
    var budgetSlo = h('p', { class: 'small' });
    var budgetEq = h('p', { class: 'small' });
    var budgetPanel = h('section', { class: 'panel t07-card' },
      h('h2', null, '1. SLO и бюджет ошибок'),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07r-slo' }, 'SLO за скользящие 30 дней'),
        sloSelect
      ),
      h('fieldset', { class: 't07-fieldset', style: { marginTop: '6px' } },
        h('legend', { class: 't07-legend' }, 'База для эквивалента в минутах'),
        h('div', { class: 't07-options' },
          radioOpt('t07r-base', '30', '30 дней (43 200 мин)', st.base === '30', function (v) { st.base = v; updateBudgetCard(); saveRes(); }).label,
          radioOpt('t07r-base', 'avg', 'средний месяц 30,44 дня (43 830 мин)', st.base === 'avg', function (v) { st.base = v; updateBudgetCard(); saveRes(); }).label
        )
      ),
      budgetNum,
      budgetSlo,
      budgetEq,
      h('p', { class: 'small muted' },
        'Бюджет = 4 320 000 × (100 − SLO) / 100. «Хорошее событие» — корректный ответ 2xx не дольше 1,5 с (для /api/build — валидный HTML); дубли в SLI не входят.')
    );

    var timeoutRadios = {};
    var retryRadios = {};
    function onPolicyEdited() {
      st.submitted = false;
      updateSubmitBtn();
      updatePriceHints();
      updateDirtyNote();
      saveRes();
    }

    var timeoutOptions = h('div', { class: 't07-options' }, RES_TIMEOUTS.map(function (t) {
      var r = radioOpt('t07r-timeout', t.value, t.label, st.policy.timeout === t.value, function (v) {
        st.policy.timeout = Number(v);
        onPolicyEdited();
      });
      timeoutRadios[String(t.value)] = r.input;
      return r.label;
    }));
    var retryOptions = h('div', { class: 't07-options' }, RES_RETRIES.map(function (r) {
      var o = radioOpt('t07r-retry', r.id, r.label, st.policy.retry === r.id, function (v) {
        st.policy.retry = v;
        onPolicyEdited();
      });
      retryRadios[r.id] = o.input;
      return o.label;
    }));
    ctrl.timeoutRadios = timeoutRadios;
    ctrl.retryRadios = retryRadios;

    var idemOpt = checkboxOpt('t07r-idem', 'Идемпотентность (ключ операции)',
      'Без ключа операции повтор после неоднозначного ответа создаёт вторую публикацию — дубль.',
      st.policy.idempotency, function (v) { st.policy.idempotency = v; onPolicyEdited(); });
    var breakerOpt = checkboxOpt('t07r-breaker', 'Circuit breaker',
      'После 5 ошибок за 10 с размыкает цепь на 30 с, затем 1 пробный вызов (half-open).',
      st.policy.breaker, function (v) { st.policy.breaker = v; onPolicyEdited(); });
    var bulkheadOpt = checkboxOpt('t07r-bulkhead', 'Bulkhead',
      'Не более 12 одновременных вызовов storage; остальные быстро получают 503.',
      st.policy.bulkhead, function (v) { st.policy.bulkhead = v; onPolicyEdited(); });
    var cacheOpt = checkboxOpt('t07r-cache', 'Кеш каталога и чтения (TTL 60 с, stale-while-revalidate)',
      'Снимает пик чтения, но статус публикации может отставать до 60 с.',
      st.policy.cache, function (v) { st.policy.cache = v; onPolicyEdited(); });
    var sheddingOpt = checkboxOpt('t07r-shedding', 'Load shedding / очередь записи при перегрузе',
      'При перегрузе сразу 503 с Retry-After или асинхронная постановка вместо коллапса.',
      st.policy.shedding, function (v) { st.policy.shedding = v; onPolicyEdited(); });
    ctrl.idem = idemOpt.input;
    ctrl.breaker = breakerOpt.input;
    ctrl.bulkhead = bulkheadOpt.input;
    ctrl.cache = cacheOpt.input;
    ctrl.shedding = sheddingOpt.input;

    var priceHints = h('ul', { style: { margin: '4px 0 0' } });
    var costLine = h('p', { class: 't07-cost' });
    var timeoutHint = h('p', { class: 't07-hint t07-basic-hint' }, 'Короткий тайм-аут быстрее освобождает поток, но режет корректные медленные сборки; длинный — держит соединения и усиливает деградацию.');
    var retryHint = h('p', { class: 't07-hint t07-basic-hint' }, 'Немедленные ретраи умножают нагрузку на хранилище; backoff+jitter разносит повторы во времени.');
    basicHintEls.push(timeoutHint, retryHint);

    var resetPolicyBtn = h('button', { type: 'button', class: 'btn small-btn' }, 'Вернуть наивную политику');
    resetPolicyBtn.addEventListener('click', function () {
      st.policy = defaultResPolicy();
      applyResPolicyToControls();
      st.submitted = false;
      updateSubmitBtn();
      updatePriceHints();
      updateDirtyNote();
      saveRes();
      api.setResult('Политика сброшена к наивной (30 с; 3 немедленных ретрая; остальное выключено).', 'info');
    });

    var policyPanel = h('section', { class: 'panel t07-card' },
      h('h2', null, '2. Политика устойчивости'),
      h('p', { class: 'small muted' },
        'Стартовая политика — наивная: тайм-аут 30 с, 3 немедленных ретрая, идемпотентность, breaker, bulkhead, кеш и load shedding выключены.'),
      h('fieldset', { class: 't07-policy-block' },
        h('legend', { class: 't07-legend' }, 'Тайм-аут к storage'),
        timeoutOptions,
        timeoutHint
      ),
      h('fieldset', { class: 't07-policy-block' },
        h('legend', { class: 't07-legend' }, 'Ретраи'),
        retryOptions,
        retryHint
      ),
      h('div', { class: 't07-policy-block' }, idemOpt.label),
      h('div', { class: 't07-policy-block' }, breakerOpt.label),
      h('div', { class: 't07-policy-block' }, bulkheadOpt.label),
      h('div', { class: 't07-policy-block' }, cacheOpt.label),
      h('div', { class: 't07-policy-block' }, sheddingOpt.label),
      h('h3', { class: 't07-sub' }, 'Цена выбранных мер'),
      priceHints,
      costLine,
      h('div', { class: 't07-row', style: { marginTop: '8px' } }, resetPolicyBtn)
    );

    var predictSelect = h('select', { id: 't07r-predict' });
    predictSelect.appendChild(h('option', { value: '' }, '— не выбирать (прогноз не оценивается) —'));
    RES_PREDICTIONS.forEach(function (p) { predictSelect.appendChild(h('option', { value: p.id }, p.label)); });
    predictSelect.value = st.prediction;
    predictSelect.addEventListener('change', function () {
      st.prediction = predictSelect.value;
      saveRes();
    });

    var runBtn = h('button', { type: 'button', class: 'btn primary' }, 'Прогнать месяц');
    runBtn.addEventListener('click', runRes);
    var dirtyNote = h('p', { class: 't07-dirty', hidden: true });

    var howDetails = h('details', { class: 't07-details' },
      h('summary', null, 'Как считается (формулы учебной модели)'),
      h('ul', { class: 't07-formula' },
        h('li', null, 'Окно — 30 дней (43 200 мин). Средний поток 100 запросов/мин, пик ×5 (500 запросов/мин) в течение 30 мин уже учтён в среднем. Всего 4 320 000 запросов.'),
        h('li', null, 'Бюджет = 4 320 000 × (100 − SLO) / 100. Эквивалент в минутах при 100 запросах/мин: 30 дней → 43,2 мин для 99,9 %; средний месяц (30,44 дня) → 43,8 мин.'),
        h('li', null, 'Базовая цена тайм-аута (ложные отказы на нормальном потоке): 0,5 с → 1 296; 1,5 с → 86; 30 с → 0.'),
        h('li', null, 'E1 = round(3000 × M_ретраев × M_30с). M_ретраев: нет — 1; немедленные — 2; backoff — 1,1. M_30с = 2, если тайм-аут 30 с и bulkhead выключен, иначе 1.'),
        h('li', null, 'E2 (неоднозначный ответ): ретраи + идемпотентность → 0 плохих, 0 дублей; ретраи без идемпотентности → 0 плохих, 60 дублей; без ретраев + идемпотентность → 60 плохих, 0 дублей; без ретраев и без идемпотентности → 30 плохих, 30 дублей.'),
        h('li', null, 'E3 (пик ×5): кеш включён → 0 плохих (origin получает 200 ≤ 400 запросов/мин); кеш выключен и load shedding включён → 3 000 плохих (быстрые 503); кеш и shedding выключены → 12 000 плохих (коллапс на 60 мин).'),
        h('li', null, 'E4 (отравленная зависимость): breaker включён → 200 плохих (деградация: чтение из кеша, публикация «повторите позже»); breaker выключен → round(600 × M_ретраев).'),
        h('li', null, 'Итого плохих = база тайм-аута + E1 + E2_плохие + E3 + E4. SLI = 1 − итого / 4 320 000. Использовано бюджета = итого / бюджет SLO.'),
        h('li', null, 'Гейты: SLO выполнен, если плохих ≤ бюджета; корректность — если дублей = 0. Тайм-аут 30 с даёт предупреждение о задержке. Дубли не входят в SLI: повторная публикация — тоже 2xx, её ловит только отдельный гейт корректности.')
      )
    );

    var runPanel = h('section', { class: 'panel t07-card' },
      h('h2', null, '3. Прогон месяца'),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07r-predict' }, 'Прогноз до прогона: какой инцидент съест больше бюджета?'),
        predictSelect,
        h('span', { class: 'small muted' }, 'Ответ не оценивается — после прогона модель покажет, совпал ли прогноз с крупнейшим вкладом.')
      ),
      h('div', { class: 't07-row', style: { marginTop: '8px' } }, runBtn),
      dirtyNote,
      howDetails
    );

    /* ---------- Правая колонка: результат, усложнение, вывод ---------- */
    var resultBox = h('div', { class: 't07-result', 'aria-live': 'polite', 'aria-atomic': 'false' });
    var resultPanel = h('section', { class: 'panel t07-card', 'aria-labelledby': 't07r-result-title' },
      h('h2', { id: 't07r-result-title' }, 'Результат прогона'),
      resultBox
    );

    var task1 = h('li');
    var task2 = h('li');
    var task3 = h('li');
    var costSelect = h('select', { id: 't07r-cost' });
    costSelect.appendChild(h('option', { value: '' }, '— выберите ответ —'));
    RES_COST_ANSWERS.forEach(function (a) { costSelect.appendChild(h('option', { value: a.id }, a.label)); });
    costSelect.value = st.costAnswer;
    costSelect.addEventListener('change', function () {
      st.costAnswer = costSelect.value;
      st.submitted = false;
      updateSubmitBtn();
      updateAdvTasks();
      saveRes();
    });
    ctrl.costSelect = costSelect;

    var advPanel = h('section', { class: 'panel t07-card t07-adv' },
      h('h2', null, 'Усложнённый уровень: стоимость и предел настроек'),
      h('p', { class: 'small' },
        '1) Добейтесь допуска при SLO 99,9 % (не более 4 320 плохих и 0 дублей). 2) Прогоните политику, проходящую 99,9 %, при SLO 99,99 % — бюджет 432, и убедитесь, что семью переключателями он не достигается. 3) Ответьте на вопрос о минимальной стоимости допуска.'),
      h('ul', { class: 't07-tasks' }, task1, task2, task3),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07r-cost' }, 'Какая минимальная стоимость политики даёт допуск при 99,9 %?'),
        costSelect,
        h('span', { class: 'small muted' }, 'Бюджет стоимости: кеш +5 у.е./мес, вторая зона +20 у.е./мес; ретраи, breaker, bulkhead и backoff — 0 у.е.')
      )
    );

    var reasonSelect = h('select', { id: 't07r-reason' });
    reasonSelect.appendChild(h('option', { value: '' }, '— выберите причину —'));
    RES_REASONS.forEach(function (r) { reasonSelect.appendChild(h('option', { value: r.id }, r.label)); });
    reasonSelect.value = st.fields.reason;

    var reasonText = h('textarea', { id: 't07r-reason-text', rows: '2', maxlength: '600', placeholder: 'Например: E1 дал 3 300 плохих, потому что backoff всё ещё повторяет 10 % вызовов; без bulkhead было бы хуже.' });
    reasonText.value = st.fields.reasonText;
    var priceText = h('textarea', { id: 't07r-price', rows: '2', maxlength: '600', placeholder: 'Например: кеш отдаёт статус с задержкой до 60 с; bulkhead отвечает 503 части запросов.' });
    priceText.value = st.fields.price;
    var riskText = h('textarea', { id: 't07r-risk', rows: '2', maxlength: '600', placeholder: 'Например: при SLO 99,99 % или отказе двух зон политики недостаточно — нужен второй контур.' });
    riskText.value = st.fields.risk;

    function onFieldInput() {
      st.fields.reason = reasonSelect.value;
      st.fields.reasonText = reasonText.value;
      st.fields.price = priceText.value;
      st.fields.risk = riskText.value;
      st.submitted = false;
      updateSubmitBtn();
      saveRes();
    }
    reasonSelect.addEventListener('change', onFieldInput);
    [reasonText, priceText, riskText].forEach(function (el) { el.addEventListener('input', onFieldInput); });

    var submitBtn = h('button', { type: 'button', class: 'btn primary' }, 'Зафиксировать вывод');
    submitBtn.addEventListener('click', trySubmitRes);
    var resFeedback = h('div', { class: 't07-box t07-feedback', role: 'status', 'aria-live': 'polite', hidden: true });

    var conclusionPanel = h('section', { class: 'panel t07-card' },
      h('h2', null, 'Вывод для досье'),
      h('p', { class: 'small muted' },
        'Заполните после прогона, который хотите зафиксировать. Свободный текст не оценивается по ключевым словам: он попадёт в досье как черновик для проверки преподавателем.'),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07r-reason' }, 'Почему такой вердикт?'),
        reasonSelect
      ),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07r-reason-text' }, 'Краткое обоснование (минимум 10 символов): назовите инцидент и механизм'),
        reasonText
      ),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07r-price' }, 'Цена решения (минимум 8 символов): побочный эффект выбранной меры'),
        priceText
      ),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07r-risk' }, 'Остаточный риск (минимум 8 символов): сценарий, в котором решение не работает'),
        riskText
      ),
      h('div', { class: 't07-row', style: { marginTop: '8px' } }, submitBtn),
      h('p', { class: 'small muted', style: { marginTop: '6px' } },
        'После фиксации откроется блок «Результат принят»: проверьте ограничение вывода и решение и нажмите «Записать в досье».'),
      resFeedback
    );

    var leftCol = h('div', { class: 't07-stack' }, budgetPanel, policyPanel, runPanel);
    var rightCol = h('div', { class: 't07-stack' }, resultPanel, advPanel, conclusionPanel);
    wrap.appendChild(intro);
    wrap.appendChild(eventsPanel);
    wrap.appendChild(h('div', { class: 't07-cols' }, leftCol, rightCol));

    /* ---------- Обновление интерфейса ---------- */

    function applyResPolicyToControls() {
      Object.keys(timeoutRadios).forEach(function (k) { timeoutRadios[k].checked = Number(k) === st.policy.timeout; });
      Object.keys(retryRadios).forEach(function (k) { retryRadios[k].checked = k === st.policy.retry; });
      ctrl.idem.checked = !!st.policy.idempotency;
      ctrl.breaker.checked = !!st.policy.breaker;
      ctrl.bulkhead.checked = !!st.policy.bulkhead;
      ctrl.cache.checked = !!st.policy.cache;
      ctrl.shedding.checked = !!st.policy.shedding;
    }

    function updateBudgetCard() {
      var budget = Math.round(RES_TOTAL * (100 - st.slo) / 100);
      var days = st.base === 'avg' ? 30.44 : 30;
      var eqMin = (100 - st.slo) / 100 * days * 1440;
      var eqText = eqMin >= 60 ? fmtTrim(eqMin / 60, 2) + ' ч' : fmtTrim(eqMin, 2) + ' мин';
      budgetNum.textContent = fmtInt(budget) + ' плохих запросов';
      budgetSlo.textContent = 'SLO ' + fmtSlo(st.slo) + ' % → допустимая доля плохих ' + fmtTrim(100 - st.slo, 4) + ' % из 4 320 000 запросов.';
      budgetEq.textContent = 'Эквивалент при 100 запросах/мин: ' + eqText + ' · база: ' + (st.base === 'avg' ? 'средний месяц 30,44 дня' : '30 дней (43 200 мин)') + '.';
    }

    function updatePriceHints() {
      clearNode(priceHints);
      var p = st.policy;
      var items = [];
      if (p.timeout === 30) items.push('Тайм-аут 30 с: пользователь может ждать ответ до 30 с, а поток остаётся занят.');
      if (p.timeout === 0.5) items.push('Тайм-аут 0,5 с: часть корректных сборок дольше 0,5 с получит ложный отказ.');
      if (p.retry === 'immediate') items.push('3 немедленных ретрая: при инциденте нагрузка на storage умножается (×2 в модели).');
      if (p.retry === 'backoff') items.push('Backoff+jitter: при инциденте ответы медленнее из-за пауз 200 и 600 мс и окна 2 с.');
      if (p.idempotency) items.push('Идемпотентность: нужен ключ операции и его хранение; повтор не создаёт вторую запись.');
      if (p.breaker) items.push('Breaker: при отравленной зависимости чтение деградирует до кеша, публикация отвечает «повторите позже».');
      if (p.bulkhead) items.push('Bulkhead (12 вызовов): лишние вызовы storage быстро получают 503.');
      if (p.cache) items.push('Кеш (TTL 60 с): статус публикации может отставать до 60 с; чтение после записи не гарантирует свежесть.');
      if (p.shedding) items.push('Load shedding: при перегрузе часть запросов сразу получает 503 с Retry-After или уходит в асинхронную очередь.');
      if (!items.length) items.push('Побочных эффектов нет, но и защиты от инцидентов тоже.');
      items.forEach(function (text) { priceHints.appendChild(h('li', { class: 'small' }, text)); });
      if (st.level === 'advanced') {
        costLine.hidden = false;
        costLine.textContent = 'Стоимость политики: ' + (p.cache ? 5 : 0) + ' у.е./мес (кеш +5; остальные меры — 0; вторая зона +20 у.е. в семи переключателях не переключается).';
      } else {
        costLine.hidden = true;
        costLine.textContent = '';
      }
    }

    function isDirty() {
      if (!st.last) return false;
      if (st.last.slo !== st.slo) return true;
      var a = st.last.policy, b = st.policy;
      return a.timeout !== b.timeout || a.retry !== b.retry || a.idempotency !== b.idempotency ||
        a.breaker !== b.breaker || a.bulkhead !== b.bulkhead || a.cache !== b.cache || a.shedding !== b.shedding;
    }

    function updateDirtyNote() {
      if (isDirty()) {
        dirtyNote.hidden = false;
        dirtyNote.textContent = 'Политика или SLO изменены — нажмите «Прогнать месяц», чтобы обновить результат (ниже показан последний прогон).';
      } else {
        dirtyNote.hidden = true;
        dirtyNote.textContent = '';
      }
    }

    function metric(label, value) {
      return h('div', { class: 't07-metric' }, h('span', null, label), h('strong', null, value));
    }

    function breakdownRow(label, value, budget, isTotal) {
      var share = budget > 0 ? value / budget * 100 : 0;
      var shareText = isTotal ? fmtUsed(share) : (value > 0 ? fmtTrim(share, 0) + ' %' : '0 %');
      var width = Math.max(0, Math.min(100, share));
      return h('tr', null,
        h('td', null, label),
        h('td', { class: 't07-num' }, fmtInt(value)),
        h('td', { class: 't07-num' }, shareText),
        h('td', null, h('div', { class: 't07-bar', 'aria-hidden': 'true' }, h('span', { style: { width: width + '%' } })))
      );
    }

    function renderResResult() {
      clearNode(resultBox);
      if (!st.last) {
        resultBox.appendChild(h('p', { class: 'muted' },
          'Результат появится после нажатия «Прогнать месяц». Стартовая политика уже собрана — можно сразу запускать, затем менять по одному переключателю.'));
        return;
      }
      var last = st.last;
      var res = simulateResilience(last.policy, last.slo);
      var passed = res.sloGate && res.correctnessGate;
      var over = res.budgetUsedPct / 100;
      var verdict = h('div', { class: 't07-box t07-verdict ' + (passed ? 'ok-box' : 'error-box') });
      var title;
      if (passed) title = '✓ Допуск: SLO выполнен, дублей нет';
      else if (res.sloGate) title = '✗ Отказ: гейт корректности провален (дубли публикаций)';
      else title = '✗ Отказ: бюджет SLO превышен' + (over >= 1.05 ? ' в ' + fmtTrim(over, 1) + ' раза' : '') + (res.correctnessGate ? '' : ' + есть дубли');
      verdict.appendChild(h('p', { class: 't07-verdict-title' }, title));
      verdict.appendChild(h('p', null,
        'Плохих запросов: ' + fmtInt(res.bad) + ' из ' + fmtInt(RES_TOTAL) + ' (SLI ' + fmtDec(res.sliPct, 3) + ' %). Бюджет SLO ' + fmtSlo(last.slo) + ' % — ' + fmtInt(res.budget) + ' запросов; использовано ' + fmtUsed(res.budgetUsedPct) +
        (res.bad <= res.budget ? ', остаток ' + fmtInt(res.budget - res.bad) + '.' : '.')));
      verdict.appendChild(h('p', { class: 't07-gate' },
        'Гейт SLO: ' + (res.sloGate ? '✓ выполнен' : '✗ не выполнен') + ' — ' + fmtInt(res.bad) + (res.sloGate ? ' ≤ ' : ' > ') + fmtInt(res.budget) + '.'));
      verdict.appendChild(h('p', { class: 't07-gate' },
        'Гейт корректности: ' + (res.correctnessGate ? '✓ выполнен' : '✗ не выполнен') + ' — дублей публикаций ' + fmtInt(res.duplicates) + '.'));
      if (res.latencyWarning) {
        verdict.appendChild(h('p', { class: 't07-latency' }, '! Предупреждение о задержке: тайм-аут 30 с — пользователь может ждать ответ до 30 с.'));
      }
      resultBox.appendChild(verdict);

      var fill = Math.max(0, Math.min(100, res.budgetUsedPct));
      resultBox.appendChild(h('div', { class: 't07-gauge ' + (res.sloGate ? 'is-ok' : 'is-bad'), 'aria-hidden': 'true' },
        h('span', { style: { width: fill + '%' } })));
      resultBox.appendChild(h('p', { class: 'small muted' },
        'Полоса бюджета: использовано ' + fmtUsed(res.budgetUsedPct) + ' бюджета SLO ' + fmtSlo(last.slo) + ' %' + (res.budgetUsedPct > 100 ? ' (переполнение)' : '') + '. Учебная модель.'));

      resultBox.appendChild(h('div', { class: 't07-metrics' },
        metric('Плохие запросы', fmtInt(res.bad)),
        metric('SLI', fmtDec(res.sliPct, 3) + ' %'),
        metric('Бюджет SLO использован', fmtUsed(res.budgetUsedPct)),
        metric('Дубли публикаций', fmtInt(res.duplicates))
      ));

      var inc = [
        { id: 'e1', label: 'E1', val: res.e1 },
        { id: 'e2', label: 'E2', val: res.e2Bad },
        { id: 'e3', label: 'E3', val: res.e3 },
        { id: 'e4', label: 'E4', val: res.e4 }
      ];
      var maxVal = Math.max(res.e1, res.e2Bad, res.e3, res.e4);
      var tops = inc.filter(function (x) { return x.val === maxVal; });
      var topNames = tops.map(function (x) { return x.label + ' (' + fmtInt(x.val) + ')'; }).join(', ');
      var predText;
      if (last.prediction) {
        var matched = tops.some(function (x) { return x.id === last.prediction; });
        predText = 'Прогноз до прогона: ' + last.prediction.toUpperCase() + '. Крупнейший вклад среди инцидентов: ' + topNames + ' — ' + (matched ? 'совпало.' : 'не совпало.');
      } else {
        predText = 'Прогноз до прогона не выбран. Крупнейший вклад среди инцидентов: ' + topNames + '.';
      }
      resultBox.appendChild(h('p', { class: 't07-pred' }, predText));

      resultBox.appendChild(h('div', { class: 'table-scroll t07-table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Разбивка плохих запросов по источникам' },
        h('table', { class: 'dossier-table t07-table' },
          h('caption', { class: 'small muted' }, 'Разбивка плохих запросов, учебная модель'),
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, 'Источник'),
            h('th', { scope: 'col', class: 't07-num' }, 'Плохие'),
            h('th', { scope: 'col', class: 't07-num' }, 'Доля бюджета'),
            h('th', { scope: 'col' }, 'Вклад')
          )),
          h('tbody', null,
            breakdownRow('Базовая цена тайм-аута (ложные отказы)', res.base, res.budget, false),
            breakdownRow('E1. Медленное хранилище (день 8, 30 мин)', res.e1, res.budget, false),
            breakdownRow('E2. Неоднозначный ответ (день 19, 30 мин) — плохие', res.e2Bad, res.budget, false),
            breakdownRow('E3. Пик ×5 (день 24, 30 мин)', res.e3, res.budget, false),
            breakdownRow('E4. Отравленная зависимость (день 29, 20 мин)', res.e4, res.budget, false)
          ),
          h('tfoot', null,
            breakdownRow('Итого плохих (дубли вне SLI: ' + fmtInt(res.duplicates) + ')', res.bad, res.budget, true)
          )
        )
      ));

      if (res.duplicates > 0) {
        resultBox.appendChild(h('div', { class: 'warn-box t07-box' },
          h('p', { class: 't07-feedback-title' }, 'Почему бюджет ошибок не ловит дубли'),
          h('p', { style: { margin: '4px 0 0' } },
            'Повторная публикация после потерянного ответа — тоже успешный 2xx: она не считается плохим событием и не уменьшает SLI. Без идемпотентного ключа повтор создаёт вторую запись, поэтому бюджет может быть в норме, а гейт корректности — провален. Дубли ловит отдельная проверка корректности.')
        ));
      } else {
        resultBox.appendChild(h('p', { class: 'small muted' },
          'Дубли публикаций: 0 — гейт корректности пройден отдельно от SLI.'));
      }
    }

    function updateAdvTasks() {
      var t1 = !!st.flags.acceptedBasic;
      var t2 = !!st.flags.proved9999;
      var t3 = st.costAnswer === 'cache';
      task1.textContent = (t1 ? '✓ ' : '— ') + 'Допуск при SLO 99,9 % (бюджет 4 320, дублей 0): ' + (t1 ? 'выполнено' : 'не выполнено');
      task1.className = t1 ? 't07-task-ok' : 't07-task-wait';
      task2.textContent = (t2 ? '✓ ' : '— ') + 'Прогон политики, проходящей 99,9 %, при SLO 99,99 % (бюджет 432): ' + (t2 ? 'выполнено — настройки не спасают' : 'не выполнено');
      task2.className = t2 ? 't07-task-ok' : 't07-task-wait';
      task3.textContent = (t3 ? '✓ ' : '— ') + 'Ответ о минимальной стоимости допуска: ' + (t3 ? 'выполнено (кеш +5 у.е.)' : 'не выполнено');
      task3.className = t3 ? 't07-task-ok' : 't07-task-wait';
    }

    function applyResLevelUI() {
      var basic = st.level !== 'advanced';
      basicHintEls.forEach(function (el) { el.hidden = !basic; });
      advPanel.hidden = basic;
      levelDesc.textContent = basic
        ? 'Базовый уровень: цель — допуск при SLO 99,9 % (не более 4 320 плохих запросов из 4 320 000 и 0 дублей). Подсказки к переключателям включены.'
        : 'Усложнённый уровень: подсказки к переключателям скрыты, действует бюджет стоимости, а SLO 99,99 % нужно проверить как предел семи переключателей.';
    }

    function setResLevel(level) {
      st.level = level === 'advanced' ? 'advanced' : 'basic';
      st.slo = st.level === 'advanced' ? 99.99 : 99.9;
      sloSelect.value = String(st.slo);
      st.submitted = false;
      applyResLevelUI();
      updateBudgetCard();
      updatePriceHints();
      updateDirtyNote();
      updateAdvTasks();
      updateSubmitBtn();
      saveRes();
      api.setResult('Уровень: ' + (st.level === 'advanced' ? 'усложнённый (SLO 99,99 %, стоимость и предел настроек).' : 'базовый (SLO 99,9 %, подсказки включены).'), 'info');
    }

    function setSubmitBtn() {
      submitBtn.disabled = !!st.submitted;
    }
    /* Псевдоним для единообразия вызовов */
    function updateSubmitBtn() { setSubmitBtn(); }

    function setResFeedback(kind, title, lines) {
      clearNode(resFeedback);
      resFeedback.hidden = false;
      resFeedback.className = 't07-box t07-feedback ' + (kind === 'ok' ? 'ok-box' : (kind === 'warn' ? 'warn-box' : 'error-box'));
      resFeedback.appendChild(h('p', { class: 't07-feedback-title' }, title));
      if (lines && lines.length) {
        resFeedback.appendChild(h('ul', null, lines.map(function (line) { return h('li', null, line); })));
      }
    }

    function onResEdited() {
      st.submitted = false;
      updateBudgetCard();
      updatePriceHints();
      updateDirtyNote();
      updateSubmitBtn();
      saveRes();
    }

    function runRes() {
      var policy = clone(st.policy);
      var slo = st.slo;
      var res = simulateResilience(policy, slo);
      var resAtBasic = simulateResilience(policy, 99.9);
      st.last = { policy: policy, slo: slo, prediction: st.prediction };
      st.runs = (st.runs || 0) + 1;
      if (slo === 99.9 && res.sloGate && res.correctnessGate) st.flags.acceptedBasic = true;
      if (slo === 99.99 && resAtBasic.sloGate && resAtBasic.correctnessGate) st.flags.proved9999 = true;
      st.submitted = false;
      clearNode(resFeedback);
      resFeedback.hidden = true;
      renderResResult();
      updateAdvTasks();
      updateDirtyNote();
      updateSubmitBtn();
      saveRes();
      var passed = res.sloGate && res.correctnessGate;
      api.setResult('Прогон ' + st.runs + ' при SLO ' + fmtSlo(slo) + ' %: ' + (passed ? 'допуск' : 'отказ') +
        ' — плохих ' + fmtInt(res.bad) + ' из ' + fmtInt(RES_TOTAL) + ', дублей ' + fmtInt(res.duplicates) + '.', passed ? 'ok' : 'info');
    }

    function trySubmitRes() {
      function fail(message) {
        setResFeedback('error', 'Проверка не пройдена', [message]);
        api.setResult(message, 'error');
      }
      if (!st.last) {
        fail('Сначала нажмите «Прогнать месяц»: без прогона вывод фиксировать нечего.');
        return;
      }
      var policy = st.last.policy;
      var slo = st.last.slo;
      var res = simulateResilience(policy, slo);
      if (slo !== 99.9) {
        fail('Для фиксации нужен прогон при SLO 99,9 % (бюджет 4 320). Сейчас последний прогон сделан при SLO ' + fmtSlo(slo) + ' %: переключите SLO, соберите политику и прогоните месяц снова.');
        return;
      }
      if (!(res.sloGate && res.correctnessGate)) {
        fail('Допуск не достигнут: ' + reasonWhyText(res, policy) + '. Исправьте политику и прогоните месяц снова.');
        return;
      }
      if (!st.flags.acceptedBasic) {
        fail('Нужен зафиксированный допуск при SLO 99,9 %: прогоните политику с бюджетом не больше 4 320 и нулём дублей.');
        return;
      }
      if (st.level === 'advanced') {
        if (!st.flags.proved9999) {
          fail('Усложнённый уровень: сначала прогоните политику, проходящую 99,9 %, при SLO 99,99 % (бюджет 432) и убедитесь, что настройками он не достигается.');
          return;
        }
        if (st.costAnswer !== 'cache') {
          fail('Усложнённый уровень: ответьте на вопрос о минимальной стоимости политики, дающей допуск при 99,9 % (блок «Усложнённый уровень»).');
          return;
        }
      }
      var allowedReasons = acceptableReasons(res, policy);
      if (!st.fields.reason) {
        fail('Выберите причину вердикта в поле «Почему такой вердикт?».');
        return;
      }
      if (allowedReasons.indexOf(st.fields.reason) === -1) {
        fail('Причина вердикта не соответствует последнему прогону: ' + reasonWhyText(res, policy) + '. Выберите подходящий вариант.');
        return;
      }
      if (st.fields.reasonText.trim().length < 10) {
        fail('Обоснование слишком короткое: назовите конкретный инцидент и механизм (минимум 10 символов).');
        return;
      }
      if (st.fields.price.trim().length < 8) {
        fail('Опишите цену решения: хотя бы один побочный эффект выбранной меры (минимум 8 символов).');
        return;
      }
      if (st.fields.risk.trim().length < 8) {
        fail('Опишите остаточный риск: сценарий, в котором решение не работает (минимум 8 символов).');
        return;
      }

      var reasonTextValue = st.fields.reasonText.trim();
      var priceValue = st.fields.price.trim();
      var riskValue = st.fields.risk.trim();
      var observed = 'Плохих ' + fmtInt(res.bad) + ' из ' + fmtInt(RES_TOTAL) +
        ' (SLI ' + fmtDec(res.sliPct, 3) + ' %), бюджет 99,9 % использован на ' + fmtUsed(res.budgetUsedPct) +
        ' (остаток ' + fmtInt(res.budget - res.bad) + '), дублей ' + fmtInt(res.duplicates) +
        '. Вклад: база ' + fmtInt(res.base) + ', E1 ' + fmtInt(res.e1) + ', E2 ' + fmtInt(res.e2Bad) +
        ', E3 ' + fmtInt(res.e3) + ', E4 ' + fmtInt(res.e4) + '. Обоснование: ' + reasonTextValue +
        '. Цена: ' + priceValue + '. Остаточный риск: ' + riskValue + '.';

      var entry = {
        type: 'architecture',
        method: 'resilience-model',
        requirementOrRisk: {
          text: 'SLO 99,9 % за скользящие 30 дней (не более 4 320 плохих из 4 320 000 запросов) и 0 дублей публикаций при инцидентах E1–E4 «движка курсов»',
          refs: ['Занятие-07.md §6.1', 'SLO 99,9 %, окно 30 дней']
        },
        expected: 'Плохие запросы ≤ 4 320 (SLI ≥ 99,9 %) и 0 дублей публикаций; объяснены причина, цена и остаточный риск',
        observed: observed,
        conditions: { version: 'konspekt-app, учебная модель политики', env: 'offline' },
        status: 'passed',
        decision: 'limited',
        limitation: 'Остаточный риск: ' + riskValue + '. Учебная модель: замер продакшена не проводился.',
        provenance: 'own',
        links: ['Занятие-07.md §6.1']
      };
      api.complete({
        summary: 'Допуск при SLO 99,9 %: ' + fmtInt(res.bad) + ' плохих запросов, дублей ' + fmtInt(res.duplicates),
        detail: 'Учебная модель политики устойчивости за 30 дней: бюджет 4 320, использовано ' + fmtUsed(res.budgetUsedPct) +
          '. Обоснование, цена и остаточный риск сохранены как черновик для проверки преподавателем; ограничение можно уточнить ниже.',
        entry: entry,
        autoChecks: {
          level: st.level,
          slo: 99.9,
          badRequests: res.bad,
          sliPct: Math.round(res.sliPct * 1000) / 1000,
          budget: res.budget,
          budgetUsedPct: Math.round(res.budgetUsedPct * 100) / 100,
          duplicates: res.duplicates,
          sloGate: true,
          correctnessGate: true,
          reason: st.fields.reason,
          reasonText: reasonTextValue,
          price: priceValue,
          residualRisk: riskValue,
          proved9999: !!st.flags.proved9999,
          costAnswer: st.costAnswer,
          runs: st.runs,
          policy: clone(policy)
        }
      });
      st.submitted = true;
      updateSubmitBtn();
      saveRes();
      setResFeedback('ok', '✓ Вывод зафиксирован', [
        'Запись сформирована: SLO 99,9 %, плохих ' + fmtInt(res.bad) + ', дублей ' + fmtInt(res.duplicates) + ', бюджет использован на ' + fmtUsed(res.budgetUsedPct) + '.',
        'В блоке «Результат принят» ниже проверьте ограничение вывода и решение и нажмите «Записать в досье».'
      ]);
      api.setResult('Вывод зафиксирован: ' + fmtInt(res.bad) + ' плохих, дублей ' + fmtInt(res.duplicates) + '. Заполните ограничение и решение в блоке «Результат принят».', 'ok');
    }

    /* ---------- Начальный рендер ---------- */
    applyResPolicyToControls();
    applyResLevelUI();
    updateBudgetCard();
    updatePriceHints();
    updateDirtyNote();
    updateAdvTasks();
    renderResResult();
    updateSubmitBtn();
  }

  /* ====================== 2. Конструктор сценария качества ====================== */

  var SCN_SOURCES = [
    { id: 'author', label: 'автор курса' },
    { id: 'build', label: 'сервис сборки' },
    { id: 'load', label: 'внешняя нагрузка' },
    { id: 'storage', label: 'хранилище (инфраструктура)' },
    { id: 'llm', label: 'LLM-провайдер' }
  ];
  var SCN_STIMULI = [
    { id: 'click', label: 'пользователь нажимает «Собрать презентацию»', short: 'нажатие «Собрать презентацию»' },
    { id: 'peak', label: 'пик ×5 (500 запросов/мин)', short: 'пик ×5 (500 запросов/мин)' },
    { id: 'slow', label: 'задержка хранилища 8 с', short: 'задержка хранилища 8 с' },
    { id: 'zone', label: 'отказ одной из трёх зон', short: 'отказ одной из трёх зон' },
    { id: 'storage_error', label: 'хранилище отвечает ошибкой на 50 % вызовов', short: 'ошибка хранилища на 50 % вызовов' },
    { id: 'llm429', label: 'LLM вернул 429', short: 'LLM вернул 429' },
    { id: 'bad_md', label: 'конспект с незакрытым блоком кода', short: 'конспект с незакрытым блоком кода' }
  ];
  var SCN_OBJECTS = [
    { id: 'build', label: 'POST /api/build' },
    { id: 'preview', label: 'POST /api/preview' },
    { id: 'draft', label: 'PUT /api/draft' },
    { id: 'storage', label: 'хранилище черновика' },
    { id: 'llm', label: 'LLM-генератор квизов' },
    { id: 'engine', label: '«движок курсов целиком»' }
  ];
  var SCN_ENVS = [
    { id: 'normal', label: 'обычная работа' },
    { id: 'peak', label: 'пик 500 запросов/мин' },
    { id: 'storage_degraded', label: 'деградация хранилища' },
    { id: 'zone_down', label: 'отказ одной зоны' },
    { id: 'llm_degraded', label: 'деградация LLM' },
    { id: 'bad_input', label: 'некорректный ввод' }
  ];
  var SCN_REACTIONS = [
    { id: 'html', label: 'возвращает готовый HTML' },
    { id: 'syntax_error', label: 'возвращает ошибку с номером строки' },
    { id: 'queue', label: 'отдаёт статус «в очереди» и завершает сборку ≤ 30 с' },
    { id: 'cached', label: 'продолжает отдавать ранее собранные презентации' },
    { id: 'llm_retry', label: 'повторяет запрос к LLM один раз (при 429 сообщает об ошибке)' },
    { id: 'degraded', label: 'деградирует: отвечает ошибкой или упрощённо, но не падает' },
    { id: 'draft_saved', label: 'сохраняет черновик' }
  ];
  var SCN_MEASURES = [
    { id: 'p95', label: 'p95 задержки', unit: 'мс', min: 50, max: 5000, def: 1000 },
    { id: 'p99', label: 'p99 задержки', unit: 'мс', min: 50, max: 5000, def: 1500 },
    { id: 'success', label: 'доля успешных ответов', unit: '%', min: 90, max: 99.999, def: 99.9 },
    { id: 'rto', label: 'RTO (время восстановления)', unit: 'мин', min: 1, max: 1440, def: 5 },
    { id: 'rpo', label: 'RPO (допустимая потеря данных)', unit: 'мин', min: 1, max: 1440, def: 1 },
    { id: 'duplicates', label: 'число дублей публикации', unit: 'шт.', min: 0, max: 1000, def: 0 },
    { id: 'diagnostics', label: 'доля корректных диагностик', unit: '%', min: 90, max: 100, def: 100 }
  ];
  var SCN_UNITS = ['мс', 'с', '%', 'мин', 'шт.'];
  var SCN_METHODS = [
    { id: 'storage_test', label: 'тест с подменённым хранилищем (медленным или с ошибками)' },
    { id: 'load_test', label: 'нагрузочный тест 500 RPS' },
    { id: 'zone_chaos', label: 'chaos-эксперимент «отключить зону»' },
    { id: 'dup_test', label: 'тест на дубли (повторный PUT с тем же ключом)' },
    { id: 'parser_test', label: 'юнит/контрактный тест на некорректный Markdown' },
    { id: 'p95_ci', label: 'замер p95 в CI' },
    { id: 'llm_test', label: 'тест с подменённым LLM, возвращающим 429' }
  ];

  /* Правила согласования: стимул → источник, окружения, объекты и пары «реакция → объекты/меры». */
  var SCN_RULES = {
    click: {
      source: 'author', envs: ['normal', 'peak'], objects: ['build'],
      pairs: { html: { objects: ['build'], measures: ['p95', 'p99', 'success'] } }
    },
    peak: {
      source: 'load', envs: ['peak'], objects: ['build', 'preview'],
      pairs: {
        html: { objects: ['build', 'preview'], measures: ['p95', 'p99', 'success'] },
        queue: { objects: ['build', 'preview'], measures: ['success', 'p95', 'p99'] }
      }
    },
    slow: {
      source: 'storage', envs: ['storage_degraded'], objects: ['build', 'preview', 'storage'],
      pairs: {
        queue: { objects: ['build', 'preview'], measures: ['success', 'p95', 'p99'] },
        degraded: { objects: ['build', 'preview', 'storage'], measures: ['success', 'p95', 'p99'] }
      }
    },
    zone: {
      source: 'storage', envs: ['zone_down'], objects: ['build', 'preview', 'storage'],
      pairs: { cached: { objects: ['build', 'preview', 'storage'], measures: ['success', 'rto'] } }
    },
    storage_error: {
      source: 'storage', envs: ['storage_degraded'], objects: ['build', 'preview', 'storage', 'draft'],
      pairs: {
        degraded: { objects: ['build', 'preview', 'storage', 'draft'], measures: ['success', 'p95', 'p99'] },
        queue: { objects: ['build', 'preview'], measures: ['success', 'p95', 'p99'] }
      }
    },
    llm429: {
      source: 'llm', envs: ['llm_degraded'], objects: ['llm'],
      pairs: { llm_retry: { objects: ['llm'], measures: ['success', 'duplicates'] } }
    },
    bad_md: {
      source: 'author', envs: ['bad_input'], objects: ['build'],
      pairs: { syntax_error: { objects: ['build'], measures: ['diagnostics'] } }
    }
  };

  var SCN_BASIC = {
    sources: ['author', 'load', 'storage'],
    stimuli: ['click'],
    objects: ['build', 'preview', 'engine'],
    envs: ['normal', 'peak', 'storage_degraded'],
    reactions: ['html', 'syntax_error', 'queue'],
    measures: ['p95', 'p99', 'success', 'diagnostics'],
    methods: ['p95_ci', 'load_test', 'parser_test', 'zone_chaos', 'storage_test']
  };

  function scnLabel(list, id) { return labelOf(list, id) || ('[' + (id || 'не выбрано') + ']'); }
  function measureById(id) {
    for (var i = 0; i < SCN_MEASURES.length; i++) if (SCN_MEASURES[i].id === id) return SCN_MEASURES[i];
    return null;
  }
  function methodById(id) {
    for (var i = 0; i < SCN_METHODS.length; i++) if (SCN_METHODS[i].id === id) return SCN_METHODS[i];
    return null;
  }
  function itemsByIds(all, ids) {
    return all.filter(function (item) { return ids.indexOf(item.id) !== -1; });
  }
  function measureLabels(ids) {
    return ids.map(function (id) {
      var m = measureById(id);
      return m ? m.label.toLowerCase() + ' (' + m.unit + ')' : id;
    }).join(' или ');
  }
  function measureRange(m) {
    if (m.id === 'p95' || m.id === 'p99' || m.id === 'rto' || m.id === 'rpo' || m.id === 'duplicates' || m.id === 'diagnostics') {
      return fmtTrim(m.min, 4) + '…' + fmtTrim(m.max, 4);
    }
    return fmtTrim(m.min, 4) + '…' + fmtTrim(m.max, 4);
  }

  function validateScenario(sel) {
    var errors = { source: [], stimulus: [], object: [], env: [], reaction: [], measure: [] };
    var rule = sel.stimulus ? SCN_RULES[sel.stimulus] : null;

    if (!sel.source) errors.source.push('Выберите источник стимула.');
    else if (!rule) errors.source.push('Сначала выберите стимул, чтобы проверить источник.');
    else if (sel.source !== rule.source) {
      errors.source.push('Стимул исходит не от выбранного источника: для «' + scnLabel(SCN_STIMULI, sel.stimulus) + '» источник — ' + scnLabel(SCN_SOURCES, rule.source) + '.');
    }

    if (!sel.stimulus) errors.stimulus.push('Выберите стимул.');
    else if (!rule) errors.stimulus.push('Неизвестный стимул.');

    if (!sel.object) errors.object.push('Выберите объект воздействия.');
    else if (sel.object === 'engine') {
      errors.object.push('«Движок курсов целиком» — слишком общий объект: укажите компонент, иначе требование нельзя проверить.');
    } else if (!rule) errors.object.push('Сначала выберите стимул, чтобы проверить объект.');
    else if (rule.objects.indexOf(sel.object) === -1) {
      errors.object.push('Объект не соответствует стимулу: выберите компонент, который испытывает именно это воздействие.');
    }

    if (!sel.env) errors.env.push('Выберите окружение.');
    else if (!rule) errors.env.push('Сначала выберите стимул, чтобы проверить окружение.');
    else if (rule.envs.indexOf(sel.env) === -1) {
      errors.env.push('Окружение не соответствует стимулу: сценарий должен проверять систему именно в тех условиях, где проявляется стимул. Подходит: ' +
        rule.envs.map(function (id) { return scnLabel(SCN_ENVS, id); }).join(' или ') + '.');
    }

    if (!sel.reaction) errors.reaction.push('Выберите реакцию системы.');
    else if (!rule) errors.reaction.push('Сначала выберите стимул, чтобы проверить реакцию.');
    else if (sel.stimulus === 'zone' && sel.reaction === 'html') {
      errors.reaction.push('Реакция не описывает поведение при отказе; что именно делает система? При отказе зоны она не может собрать новый HTML — она продолжает отдавать ранее собранные презентации.');
    } else if (!rule.pairs[sel.reaction]) {
      errors.reaction.push('Реакция не соответствует паре «стимул–объект»: опишите, что именно система делает при этом стимуле.');
    } else if (sel.object && sel.object !== 'engine' && rule.pairs[sel.reaction].objects.indexOf(sel.object) === -1) {
      errors.reaction.push('Реакция не соответствует выбранному объекту «' + scnLabel(SCN_OBJECTS, sel.object) + '»: при этом стимуле она не описывает его поведение.');
    }

    if (!sel.measureType) {
      errors.measure.push('Выберите тип меры.');
    } else {
      var m = measureById(sel.measureType);
      var pair = (rule && sel.reaction) ? rule.pairs[sel.reaction] : null;
      if (!m) errors.measure.push('Неизвестный тип меры.');
      else {
        if (!pair) errors.measure.push('Сначала согласуйте стимул и реакцию, чтобы проверить меру.');
        else if (pair.measures.indexOf(sel.measureType) === -1) {
          errors.measure.push('Мера не подходит к реакции «' + scnLabel(SCN_REACTIONS, sel.reaction) + '»: используйте ' + measureLabels(pair.measures) + '.');
        }
        if (!sel.measureUnit) {
          errors.measure.push('Выберите единицу измерения.');
        } else if (sel.measureUnit !== m.unit) {
          if (m.id === 'p95' || m.id === 'p99') {
            errors.measure.push('Проверьте единицы: p95/p99 указывают в миллисекундах (мс); 300 с — это 300 000 мс, для сборки разумно 300–1000 мс.');
          } else if (m.id === 'rto' || m.id === 'rpo') {
            errors.measure.push('Проверьте единицы: ' + (m.id === 'rto' ? 'RTO' : 'RPO') + ' указывают в минутах (мин).');
          } else if (m.id === 'duplicates') {
            errors.measure.push('Проверьте единицы: число дублей указывают в штуках (шт.).');
          } else {
            errors.measure.push('Проверьте единицы: «' + m.label + '» указывают в ' + m.unit + '.');
          }
        }
        var rawVal = String(sel.measureValue === undefined || sel.measureValue === null ? '' : sel.measureValue).replace(',', '.').trim();
        if (rawVal === '') {
          errors.measure.push('Укажите числовое значение меры.');
        } else {
          var val = Number(rawVal);
          if (!isFinite(val)) {
            errors.measure.push('Значение меры должно быть числом.');
          } else if (val < m.min || val > m.max) {
            if ((m.id === 'p95' || m.id === 'p99') && (sel.measureUnit === 'с' || val > m.max)) {
              errors.measure.push('Проверьте единицы и порядок: 300 с — это 300 000 мс; для сборки разумно 300–1000 мс (допустимо ' + measureRange(m) + ' мс).');
            } else {
              errors.measure.push('Значение вне диапазона: для «' + m.label + '» допустимо ' + measureRange(m) + ' ' + m.unit + '.');
            }
          }
        }
      }
    }

    var flat = [];
    ['source', 'stimulus', 'object', 'env', 'reaction', 'measure'].forEach(function (slot) {
      errors[slot].forEach(function (text) { flat.push({ slot: slot, text: text }); });
    });
    return { ok: flat.length === 0, errors: errors, flat: flat };
  }

  function buildPhrase(sel) {
    var stim = sel.stimulus ? scnLabel(SCN_STIMULI, sel.stimulus) : '[стимул не выбран]';
    var env = sel.env ? scnLabel(SCN_ENVS, sel.env) : '[окружение не выбрано]';
    var obj = sel.object ? scnLabel(SCN_OBJECTS, sel.object) : '[объект не выбран]';
    var rct = sel.reaction ? scnLabel(SCN_REACTIONS, sel.reaction) : '[реакция не выбрана]';
    var meas = '[мера не задана]';
    if (sel.measureType) {
      var m = measureById(sel.measureType);
      var rawVal = String(sel.measureValue === undefined || sel.measureValue === null ? '' : sel.measureValue).trim().replace('.', ',');
      meas = (m ? m.label.toLowerCase() : sel.measureType) + ' — ' + (rawVal !== '' ? rawVal : '[значение]') + ' ' + (sel.measureUnit || '[ед.]');
    }
    return 'Когда ' + lowerFirst(stim) + ', в условиях «' + env + '» ' + obj + ' ' + rct + ' так, чтобы ' + meas + '.';
  }

  function requiredMethods(sel) {
    var m = sel.measureType;
    var latency = (m === 'p95' || m === 'p99');
    var primary, allowed;
    if (sel.stimulus === 'click') {
      if (sel.env === 'peak') {
        primary = 'load_test';
        allowed = latency ? ['load_test', 'p95_ci'] : ['load_test'];
      } else if (latency) {
        primary = 'p95_ci';
        allowed = ['p95_ci'];
      } else {
        primary = 'load_test';
        allowed = ['load_test'];
      }
    } else if (sel.stimulus === 'peak') {
      primary = 'load_test';
      allowed = latency ? ['load_test', 'p95_ci'] : ['load_test'];
    } else if (sel.stimulus === 'slow' || sel.stimulus === 'storage_error') {
      primary = 'storage_test';
      allowed = latency ? ['storage_test', 'p95_ci'] : ['storage_test'];
    } else if (sel.stimulus === 'zone') {
      primary = 'zone_chaos';
      allowed = ['zone_chaos'];
    } else if (sel.stimulus === 'llm429') {
      primary = 'llm_test';
      allowed = m === 'duplicates' ? ['llm_test', 'dup_test'] : ['llm_test'];
    } else if (sel.stimulus === 'bad_md') {
      primary = 'parser_test';
      allowed = ['parser_test'];
    } else {
      return null;
    }
    return { primary: primary, allowed: allowed };
  }

  function validateMethods(sel, selected) {
    var errors = [];
    var req = requiredMethods(sel);
    var list = Array.isArray(selected) ? selected : [];
    if (!req) {
      errors.push('Сначала соберите валидный сценарий.');
      return { ok: false, errors: errors, required: null };
    }
    if (list.length === 0) errors.push('Выберите хотя бы один способ проверки.');
    if (list.length > 2) errors.push('Выберите не больше двух способов проверки.');
    var extras = list.filter(function (id) { return req.allowed.indexOf(id) === -1; });
    if (extras.length) {
      errors.push('Не подходит для этого сценария: ' + extras.map(function (id) { return scnLabel(SCN_METHODS, id); }).join('; ') +
        '. Подходящие способы: ' + req.allowed.map(function (id) { return scnLabel(SCN_METHODS, id); }).join('; ') + '.');
    }
    if (list.indexOf(req.primary) === -1) {
      errors.push('Не хватает главного способа проверки: ' + scnLabel(SCN_METHODS, req.primary) + '.');
    }
    return { ok: errors.length === 0, errors: errors, required: req };
  }

  function defaultScnSel() {
    return { source: '', stimulus: 'click', object: '', env: '', reaction: '', measureType: '', measureValue: '', measureUnit: '' };
  }

  function defaultScnState() {
    return {
      level: 'basic',
      sel: defaultScnSel(),
      methods: [],
      scenarioValid: false,
      methodsValid: false,
      attempts: 0,
      failCount: 0,
      hintOpen: {},
      hintsUsed: 0,
      submitted: false
    };
  }

  function sanitizeScnState(raw) {
    var d = defaultScnState();
    if (!raw || typeof raw !== 'object') return d;
    d.level = raw.level === 'advanced' ? 'advanced' : 'basic';
    if (raw.sel && typeof raw.sel === 'object') {
      ['source', 'stimulus', 'object', 'env', 'reaction', 'measureType', 'measureUnit'].forEach(function (k) {
        if (typeof raw.sel[k] === 'string') d.sel[k] = raw.sel[k].slice(0, 60);
      });
      if (raw.sel.measureValue !== undefined && raw.sel.measureValue !== null) d.sel.measureValue = String(raw.sel.measureValue).slice(0, 30);
    }
    if (!d.sel.stimulus) d.sel.stimulus = d.level === 'basic' ? 'click' : '';
    if (d.level === 'basic') {
      d.sel.stimulus = 'click';
      function keep(key, allowed) { if (allowed.indexOf(d.sel[key]) === -1) d.sel[key] = ''; }
      keep('source', SCN_BASIC.sources);
      keep('object', SCN_BASIC.objects);
      keep('env', SCN_BASIC.envs);
      keep('reaction', SCN_BASIC.reactions);
      keep('measureType', SCN_BASIC.measures);
      if (!d.sel.measureType) { d.sel.measureValue = ''; d.sel.measureUnit = ''; }
    }
    if (Array.isArray(raw.methods)) {
      d.methods = raw.methods.filter(function (id, idx, arr) {
        var known = SCN_METHODS.some(function (m) { return m.id === id; });
        var allowed = d.level !== 'basic' || SCN_BASIC.methods.indexOf(id) !== -1;
        return known && allowed && arr.indexOf(id) === idx;
      }).slice(0, 2);
    }
    d.attempts = Number.isInteger(raw.attempts) && raw.attempts >= 0 ? raw.attempts : 0;
    d.failCount = Number.isInteger(raw.failCount) && raw.failCount >= 0 ? raw.failCount : 0;
    d.hintsUsed = Number.isInteger(raw.hintsUsed) && raw.hintsUsed >= 0 ? raw.hintsUsed : 0;
    if (raw.hintOpen && typeof raw.hintOpen === 'object') {
      ['source', 'stimulus', 'object', 'env', 'reaction', 'measure'].forEach(function (k) {
        if (raw.hintOpen[k]) d.hintOpen[k] = true;
      });
      if (d.level === 'basic') d.hintOpen = {};
    }
    var check = validateScenario(d.sel);
    d.scenarioValid = !!raw.scenarioValid && check.ok;
    d.methodsValid = d.scenarioValid && !!raw.methodsValid && validateMethods(d.sel, d.methods).ok;
    return d;
  }

  function mountScenario(root, api) {
    var h = api.h;
    var st = sanitizeScnState(api.loadState(null));
    var slotEls = {};
    var methodInputs = {};
    var controls = {};

    root.appendChild(h('style', { text: T07_CSS }));
    var wrap = h('div', { class: 't07 t07-scn' });
    root.appendChild(wrap);

    function saveScn() {
      api.saveState(JSON.parse(JSON.stringify(st)));
    }

    function radioOpt(name, value, labelText, checked, onPick) {
      var input = h('input', { type: 'radio', name: name, value: String(value), checked: !!checked });
      input.addEventListener('change', function () { if (input.checked) onPick(value); });
      return h('label', { class: 't07-opt' }, input, h('span', null, labelText));
    }

    /* ---------- Вводная карточка и уровень ---------- */
    var levelDesc = h('p', { class: 't07-lead' });
    var intro = h('section', { class: 'panel t07-card' },
      h('h2', null, 'Конструктор сценария качества «Движок курсов»'),
      h('p', { class: 't07-lead' },
        'Сценарий качества — контракт между бизнесом и архитектурой. Соберите его из 6 компонентов для «движка курсов» (POST /api/build, PUT /api/draft, POST /api/preview, внешнее хранилище или LLM), проверьте каждый слот и подберите способ проверки.'),
      h('p', { class: 'small muted' },
        'Учебная модель: все варианты берутся из контролируемых списков, проверка идёт по id и диапазонам, свободный текст не оценивается.'),
      h('fieldset', { class: 't07-fieldset' },
        h('legend', { class: 't07-legend' }, 'Уровень сложности'),
        h('div', { class: 't07-options' },
          radioOpt('t07s-level', 'basic', 'Базовый: стимул «нажатие „Собрать“», сокращённые списки, подсказки и диапазоны', st.level === 'basic', function () { setScnLevel('basic'); }),
          radioOpt('t07s-level', 'advanced', 'Усложнённый: все стимулы и ловушки, подсказки скрыты, нужен сценарий отказа', st.level === 'advanced', function () { setScnLevel('advanced'); })
        )
      ),
      levelDesc
    );

    var phraseEl = h('p', { class: 't07-phrase', id: 't07s-phrase' });
    var phrasePanel = h('section', { class: 'panel t07-card', tabindex: '0', role: 'region', 'aria-label': 'Собранный сценарий качества' },
      h('h2', null, 'Собранный сценарий'),
      phraseEl
    );

    /* ---------- Слоты ---------- */
    var SLOT_ORDER = ['source', 'stimulus', 'object', 'env', 'reaction', 'measure'];
    var SLOT_SHORT = { source: 'Источник', stimulus: 'Стимул', object: 'Объект', env: 'Окружение', reaction: 'Реакция', measure: 'Мера' };
    var SLOT_HINTS = {
      source: 'Кто инициирует стимул: автор курса, сервис сборки, внешняя нагрузка, хранилище (инфраструктура) или LLM-провайдер. Источник должен соответствовать стимулу.',
      stimulus: 'Что происходит с системой: обычный клик, пик ×5 (500 запросов/мин), задержка или ошибка хранилища, отказ одной из трёх зон, 429 от LLM или некорректный Markdown.',
      object: 'Конкретный компонент, который получает стимул. «Движок курсов целиком» — ловушка: требование нельзя проверить, пока объект не назван точнее.',
      env: 'Условия, в которых проявляется стимул: обычная работа, пик 500 запросов/мин, деградация хранилища, отказ одной зоны, деградация LLM, некорректный ввод.',
      reaction: 'Что система должна сделать в ответ на стимул. Реакция описывает поведение именно при этом стимуле и выбранном объекте.',
      measure: 'Как измерить реакцию: p95/p99 (мс), доля успешных (%), RTO/RPO (мин), дубли (шт.), доля корректных диагностик (%).'
    };

    function makeSlot(key, legendText, controlNode, controlIds) {
      var msg = h('p', { class: 't07-slot-msg', id: 't07s-' + key + '-msg' });
      var hint = h('p', { class: 't07-hint t07-slot-hint', id: 't07s-' + key + '-hint' }, SLOT_HINTS[key]);
      var hintBtn = h('button', { type: 'button', class: 'btn small-btn t07-hint-btn' }, 'Подсказка');
      hintBtn.setAttribute('aria-controls', 't07s-' + key + '-hint');
      hintBtn.addEventListener('click', function () { toggleHint(key); });
      var fs = h('fieldset', { class: 't07-slot', id: 't07s-slot-' + key },
        h('legend', { class: 't07-legend' }, legendText),
        controlNode,
        hint,
        hintBtn,
        msg
      );
      slotEls[key] = { fieldset: fs, msg: msg, hint: hint, hintBtn: hintBtn };
      return fs;
    }

    /* --- 1. Источник --- */
    var sourceSel = h('select', { id: 't07s-source', 'aria-label': 'Источник стимула', 'aria-describedby': 't07s-source-hint t07s-source-msg' });
    sourceSel.addEventListener('change', function () { syncScnSelFromControls(); onScnEdited(); });
    controls.source = sourceSel;
    var sourceSlot = makeSlot('source', '1. Источник', sourceSel);

    /* --- 2. Стимул --- */
    var stimulusSel = h('select', { id: 't07s-stimulus', 'aria-label': 'Стимул', 'aria-describedby': 't07s-stimulus-hint t07s-stimulus-msg' });
    stimulusSel.addEventListener('change', function () { syncScnSelFromControls(); onScnEdited(); });
    controls.stimulus = stimulusSel;
    var stimulusSlot = makeSlot('stimulus', '2. Стимул', stimulusSel);

    /* --- 3. Объект --- */
    var objectSel = h('select', { id: 't07s-object', 'aria-label': 'Объект воздействия', 'aria-describedby': 't07s-object-hint t07s-object-msg' });
    objectSel.addEventListener('change', function () { syncScnSelFromControls(); onScnEdited(); });
    controls.object = objectSel;
    var objectSlot = makeSlot('object', '3. Объект', objectSel);
    var stimNote = h('p', { class: 't07-hint', style: { marginTop: '4px' } }, 'В базовом уровне стимул задан: пользователь нажимает «Собрать презентацию».');
    stimulusSlot.insertBefore(stimNote, slotEls.stimulus.hint);

    /* --- 4. Окружение --- */
    var envSel = h('select', { id: 't07s-env', 'aria-label': 'Окружение', 'aria-describedby': 't07s-env-hint t07s-env-msg' });
    envSel.addEventListener('change', function () { syncScnSelFromControls(); onScnEdited(); });
    controls.env = envSel;
    var envSlot = makeSlot('env', '4. Окружение', envSel);

    /* --- 5. Реакция --- */
    var reactionSel = h('select', { id: 't07s-reaction', 'aria-label': 'Реакция системы', 'aria-describedby': 't07s-reaction-hint t07s-reaction-msg' });
    reactionSel.addEventListener('change', function () { syncScnSelFromControls(); onScnEdited(); });
    controls.reaction = reactionSel;
    var reactionSlot = makeSlot('reaction', '5. Реакция', reactionSel);

    /* --- 6. Мера --- */
    var measureTypeSel = h('select', { id: 't07s-measure-type', 'aria-describedby': 't07s-measure-hint t07s-measure-msg' });
    var measureValueInput = h('input', {
      id: 't07s-measure-value', type: 'number', step: 'any', inputmode: 'decimal', placeholder: 'например, 1000',
      'aria-describedby': 't07s-measure-hint t07s-measure-msg'
    });
    var measureUnitSel = h('select', { id: 't07s-measure-unit', 'aria-describedby': 't07s-measure-hint t07s-measure-msg' });
    controls.measureType = measureTypeSel;
    controls.measureValue = measureValueInput;
    controls.measureUnit = measureUnitSel;

    measureTypeSel.addEventListener('change', function () {
      st.sel.measureType = measureTypeSel.value;
      if (st.level === 'basic') {
        var m = measureById(st.sel.measureType);
        if (m) {
          measureValueInput.value = String(m.def);
          measureUnitSel.value = m.unit;
          st.sel.measureValue = measureValueInput.value;
          st.sel.measureUnit = measureUnitSel.value;
        } else {
          measureValueInput.value = '';
          measureUnitSel.value = '';
          st.sel.measureValue = '';
          st.sel.measureUnit = '';
        }
      }
      updateMeasureHint();
      syncScnSelFromControls();
      onScnEdited();
    });
    measureValueInput.addEventListener('input', function () {
      syncScnSelFromControls();
      onScnEdited();
    });
    measureUnitSel.addEventListener('change', function () {
      syncScnSelFromControls();
      onScnEdited();
    });

    var measureGrid = h('div', { class: 't07-measure-grid' },
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07s-measure-type' }, 'Тип меры'),
        measureTypeSel
      ),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07s-measure-value' }, 'Значение'),
        measureValueInput
      ),
      h('div', { class: 'field t07-field' },
        h('label', { for: 't07s-measure-unit' }, 'Единица'),
        measureUnitSel
      )
    );
    var measureSlot = makeSlot('measure', '6. Мера', measureGrid);

    var checkBtn = h('button', { type: 'button', class: 'btn primary' }, 'Проверить сценарий');
    checkBtn.addEventListener('click', checkScenarioNow);

    var constructorPanel = h('section', { class: 'panel t07-card' },
      h('h2', null, 'Шаг 1. Шесть компонентов сценария'),
      sourceSlot, stimulusSlot, objectSlot, envSlot, reactionSlot, measureSlot,
      h('div', { class: 't07-row' }, checkBtn)
    );

    /* ---------- Правая колонка ---------- */
    var scnFeedback = h('div', { class: 't07-box t07-feedback', role: 'status', 'aria-live': 'polite', hidden: true });
    var scnFeedbackPanel = h('div', null, scnFeedback);

    var step2Title = h('h3', { class: 't07-step-title', id: 't07s-step2-title', tabindex: '-1' }, 'Шаг 2. Способ проверки');
    var methodList = h('div', { class: 't07-checks', role: 'group', 'aria-labelledby': 't07s-step2-title' });
    var checkMethodsBtn = h('button', { type: 'button', class: 'btn' }, 'Проверить способ');
    checkMethodsBtn.addEventListener('click', checkMethodsNow);
    var methodMsg = h('p', { class: 't07-inline-msg', id: 't07s-method-msg' });
    var step2 = h('section', { class: 't07-step', id: 't07s-step2', 'aria-labelledby': 't07s-step2-title', hidden: true },
      step2Title,
      h('p', { class: 'small muted', style: { marginTop: '0' } }, 'Выберите один или два способа, которые действительно проверяют собранный сценарий.'),
      methodList,
      h('div', { class: 't07-row', style: { marginTop: '8px' } }, checkMethodsBtn),
      methodMsg
    );

    var submitBtn = h('button', { type: 'button', class: 'btn primary' }, 'Зафиксировать сценарий в досье');
    submitBtn.addEventListener('click', trySubmitScenario);
    var submitNote = h('p', { class: 'small muted', style: { marginTop: '6px' } });
    var step3 = h('section', { class: 't07-step', id: 't07s-step3' },
      h('h3', { class: 't07-step-title' }, 'Шаг 3. Фиксация в досье'),
      submitBtn,
      submitNote
    );

    var exampleText = h('p', { class: 'small', style: { margin: '4px 0 8px' } });
    var exampleBtn = h('button', { type: 'button', class: 'btn small-btn' }, 'Подставить пример');
    exampleBtn.addEventListener('click', applyExample);
    var exampleBox = h('section', { class: 't07-step t07-example', hidden: true },
      h('h3', { class: 't07-step-title' }, 'Пример корректного сценария'),
      exampleText,
      exampleBtn
    );

    var scnStats = h('p', { class: 'small muted', style: { margin: '0' } });

    var rulesDetails = h('details', { class: 't07-details' },
      h('summary', null, 'Правила проверки (7 правил)'),
      h('ol', { class: 't07-formula' },
        h('li', null, 'Полнота: заполнены все 6 слотов; для меры выбраны тип, число и единица.'),
        h('li', null, 'Стимул → окружение: клик — обычная работа или пик 500 запросов/мин; пик ×5 — пик 500; задержка или ошибка хранилища — деградация хранилища; отказ зоны — отказ одной зоны; 429 LLM — деградация LLM; незакрытый блок кода — некорректный ввод.'),
        h('li', null, 'Источник: клик и некорректный код — автор курса; пик — внешняя нагрузка; задержка, ошибка и отказ зоны — хранилище (инфраструктура); 429 — LLM-провайдер.'),
        h('li', null, 'Объект: «движок курсов целиком» отклоняется как слишком общий; клик и некорректный код — POST /api/build; 429 — LLM-генератор; сохранение — PUT /api/draft или хранилище; задержка, ошибка и отказ зоны — POST /api/build, POST /api/preview или хранилище.'),
        h('li', null, 'Реакция должна соответствовать паре «стимул–объект»: при отказе зоны система не собирает новый HTML, а продолжает отдавать ранее собранные презентации.'),
        h('li', null, 'Мера подходит к реакции: HTML или статус — p95/p99 или доля успешных; ошибка с номером строки — доля корректных диагностик; ранее собранные презентации — доля успешных или RTO; повтор LLM — доля успешных или число дублей. Диапазоны: p95/p99 — 50…5000 мс; доля — 90…99,999 %; RTO/RPO — 1…1440 мин; дубли — 0…1000 шт.; диагностики — 90…100 %.'),
        h('li', null, 'Способ проверки: медленное или ошибочное хранилище — тест с подменённым хранилищем; пик — нагрузочный тест 500 RPS (+ замер p95 в CI для задержки); отказ зоны — chaos-эксперимент; 429 LLM — тест с подменённым LLM; незакрытый Markdown — тест парсера; дубли — тест на дубли.')
      )
    );

    var rightCol = h('div', { class: 't07-stack' },
      scnFeedbackPanel,
      h('section', { class: 'panel t07-card' },
        h('h2', null, 'Проверка и фиксация'),
        h('div', { class: 't07-steps' }, step2, step3),
        exampleBox,
        scnStats,
        rulesDetails
      )
    );

    wrap.appendChild(intro);
    wrap.appendChild(phrasePanel);
    wrap.appendChild(h('div', { class: 't07-cols' },
      h('div', { class: 't07-stack' }, constructorPanel),
      rightCol
    ));

    /* ---------- Опции и синхронизация ---------- */

    function fillSelect(select, items, current, placeholder) {
      clearNode(select);
      if (placeholder) select.appendChild(h('option', { value: '' }, placeholder));
      items.forEach(function (item) { select.appendChild(h('option', { value: item.id }, item.label)); });
      var exists = false;
      for (var i = 0; i < select.options.length; i++) if (select.options[i].value === current) exists = true;
      select.value = exists ? current : '';
      return select.value;
    }

    function levelLists() {
      var basic = st.level === 'basic';
      return {
        sources: basic ? itemsByIds(SCN_SOURCES, SCN_BASIC.sources) : SCN_SOURCES,
        stimuli: basic ? itemsByIds(SCN_STIMULI, SCN_BASIC.stimuli) : SCN_STIMULI,
        objects: basic ? itemsByIds(SCN_OBJECTS, SCN_BASIC.objects) : SCN_OBJECTS,
        envs: basic ? itemsByIds(SCN_ENVS, SCN_BASIC.envs) : SCN_ENVS,
        reactions: basic ? itemsByIds(SCN_REACTIONS, SCN_BASIC.reactions) : SCN_REACTIONS,
        measures: basic ? itemsByIds(SCN_MEASURES, SCN_BASIC.measures) : SCN_MEASURES,
        methods: basic ? itemsByIds(SCN_METHODS, SCN_BASIC.methods) : SCN_METHODS,
        units: SCN_UNITS.map(function (u) { return { id: u, label: u }; })
      };
    }

    function fillMethodList() {
      var lists = levelLists();
      clearNode(methodList);
      methodInputs = {};
      lists.methods.forEach(function (m) {
        var input = h('input', { type: 'checkbox', id: 't07s-method-' + m.id, checked: st.methods.indexOf(m.id) !== -1 });
        input.addEventListener('change', function () { onMethodToggle(m.id, input); });
        methodInputs[m.id] = input;
        methodList.appendChild(h('label', { class: 't07-check', for: 't07s-method-' + m.id },
          input, h('span', { class: 't07-check-text' }, m.label)));
      });
    }

    function rebuildScnOptions() {
      var lists = levelLists();
      st.sel.source = fillSelect(controls.source, lists.sources, st.sel.source, '— выберите источник —');
      st.sel.stimulus = fillSelect(controls.stimulus, lists.stimuli, st.sel.stimulus, st.level === 'basic' ? null : '— выберите стимул —');
      st.sel.object = fillSelect(controls.object, lists.objects, st.sel.object, '— выберите объект —');
      st.sel.env = fillSelect(controls.env, lists.envs, st.sel.env, '— выберите окружение —');
      st.sel.reaction = fillSelect(controls.reaction, lists.reactions, st.sel.reaction, '— выберите реакцию —');
      st.sel.measureType = fillSelect(controls.measureType, lists.measures, st.sel.measureType, '— выберите тип —');
      st.sel.measureUnit = fillSelect(controls.measureUnit, lists.units, st.sel.measureUnit, '— ед. —');
      if (controls.measureValue.value !== st.sel.measureValue) controls.measureValue.value = st.sel.measureValue || '';
      st.methods = st.methods.filter(function (id) {
        return lists.methods.some(function (m) { return m.id === id; });
      }).slice(0, 2);
      fillMethodList();
      updateMeasureHint();
    }

    function writeScnControls() {
      controls.source.value = st.sel.source;
      controls.stimulus.value = st.sel.stimulus;
      controls.object.value = st.sel.object;
      controls.env.value = st.sel.env;
      controls.reaction.value = st.sel.reaction;
      controls.measureType.value = st.sel.measureType;
      controls.measureValue.value = st.sel.measureValue || '';
      controls.measureUnit.value = st.sel.measureUnit;
      Object.keys(methodInputs).forEach(function (id) { methodInputs[id].checked = st.methods.indexOf(id) !== -1; });
    }

    function syncScnSelFromControls() {
      st.sel.source = controls.source.value;
      st.sel.stimulus = controls.stimulus.value;
      st.sel.object = controls.object.value;
      st.sel.env = controls.env.value;
      st.sel.reaction = controls.reaction.value;
      st.sel.measureType = controls.measureType.value;
      st.sel.measureValue = controls.measureValue.value;
      st.sel.measureUnit = controls.measureUnit.value;
    }

    function syncMethodsFromControls() {
      st.methods = [];
      Object.keys(methodInputs).forEach(function (id) {
        if (methodInputs[id].checked) st.methods.push(id);
      });
    }

    /* ---------- Подсказки, пример, уровень ---------- */

    function measureHintText() {
      var m = measureById(st.sel.measureType);
      if (!m) {
        return 'p95/p99: 50…5000 мс; доля успешных: 90…99,999 %; RTO/RPO: 1…1440 мин; дубли: 0…1000 шт.; диагностики: 90…100 %.';
      }
      if (m.id === 'p95' || m.id === 'p99') return 'Диапазон: 50…5000 мс; для сборки разумно 300–1000 мс. Указывайте в миллисекундах (мс), не в секундах: 300 с — это 300 000 мс.';
      if (m.id === 'success') return 'Диапазон: 90…99,999 %. Для SLO 99,9 % разумно ≥ 99,9 %. Единица — %.';
      if (m.id === 'diagnostics') return 'Диапазон: 90…100 %. Для ошибки с номером строки цель — 100 % корректных диагностик. Единица — %.';
      if (m.id === 'rto' || m.id === 'rpo') return 'Диапазон: 1…1440 мин. RTO — время восстановления, RPO — допустимая потеря данных. Единица — мин.';
      return 'Диапазон: 0…1000 шт. Для гейта корректности цель — 0 дублей. Единица — шт.';
    }

    function updateMeasureHint() {
      slotEls.measure.hint.textContent = measureHintText();
    }

    function updateScnHintVisibility() {
      var basic = st.level === 'basic';
      SLOT_ORDER.forEach(function (key) {
        var el = slotEls[key];
        if (basic) {
          el.hint.hidden = false;
          el.hintBtn.hidden = true;
          el.hintBtn.setAttribute('aria-expanded', 'true');
        } else {
          el.hintBtn.hidden = false;
          el.hint.hidden = !st.hintOpen[key];
          el.hintBtn.textContent = st.hintOpen[key] ? 'Скрыть подсказку' : 'Подсказка';
          el.hintBtn.setAttribute('aria-expanded', st.hintOpen[key] ? 'true' : 'false');
        }
      });
    }

    function toggleHint(key) {
      if (st.level !== 'advanced') return;
      st.hintOpen[key] = !st.hintOpen[key];
      if (st.hintOpen[key]) st.hintsUsed = (st.hintsUsed || 0) + 1;
      updateScnHintVisibility();
      updateScnStats();
      saveScn();
    }

    function updateExampleBox() {
      var show = st.failCount >= 2;
      exampleBox.hidden = !show;
      if (!show) return;
      exampleText.textContent = st.level === 'basic'
        ? 'Источник — автор курса; стимул — пользователь нажимает «Собрать презентацию»; объект — POST /api/build; окружение — пик 500 запросов/мин; реакция — возвращает готовый HTML; мера — p95 задержки 1000 мс; способ — нагрузочный тест 500 RPS и замер p95 в CI.'
        : 'Источник — хранилище (инфраструктура); стимул — задержка хранилища 8 с; объект — POST /api/build; окружение — деградация хранилища; реакция — отдаёт статус «в очереди» и завершает сборку ≤ 30 с; мера — доля успешных ответов 99,9 %; способ — тест с подменённым хранилищем (медленным или с ошибками).';
    }

    function applyExample() {
      if (st.level === 'basic') {
        st.sel = { source: 'author', stimulus: 'click', object: 'build', env: 'peak', reaction: 'html', measureType: 'p95', measureValue: '1000', measureUnit: 'мс' };
        st.methods = ['load_test', 'p95_ci'];
      } else {
        st.sel = { source: 'storage', stimulus: 'slow', object: 'build', env: 'storage_degraded', reaction: 'queue', measureType: 'success', measureValue: '99.9', measureUnit: '%' };
        st.methods = ['storage_test'];
      }
      st.hintsUsed = (st.hintsUsed || 0) + 1;
      st.scenarioValid = false;
      st.methodsValid = false;
      st.submitted = false;
      writeScnControls();
      updateMeasureHint();
      renderSlotMessages(null);
      clearNode(methodMsg);
      methodMsg.className = 't07-inline-msg';
      updateStepVisibility();
      updatePhrase();
      updateScnStats();
      setScnFeedback('warn', 'Пример подставлен', ['Проверьте, что все 6 компонентов согласованы, затем нажмите «Проверить сценарий» и «Проверить способ».']);
      api.setResult('Пример подставлен — нажмите «Проверить сценарий».', 'info');
      saveScn();
      try { checkBtn.focus(); } catch (err) { /* без фокуса */ }
    }

    function updateScnLevelUI() {
      var basic = st.level === 'basic';
      levelDesc.textContent = basic
        ? 'Базовый уровень: стимул задан — пользователь нажимает «Собрать презентацию». Списки сокращены, подсказки и диапазоны мер видны, единицы и типичные значения подставляются автоматически.'
        : 'Усложнённый уровень: доступны все стимулы, объекты и меры, есть ловушки; подсказки скрыты до нажатия «Подсказка», единицы и значения не подставляются. Для зачёта нужен сценарий отказа (стимул ≠ нажатие «Собрать презентацию»).';
      stimNote.hidden = !basic;
      updateScnHintVisibility();
      updateMeasureHint();
      updateExampleBox();
    }

    function setScnLevel(level) {
      level = level === 'advanced' ? 'advanced' : 'basic';
      if (level === st.level) return;
      st.level = level;
      if (level === 'basic') {
        st.sel.stimulus = 'click';
        if (SCN_BASIC.sources.indexOf(st.sel.source) === -1) st.sel.source = '';
        if (SCN_BASIC.objects.indexOf(st.sel.object) === -1) st.sel.object = '';
        if (SCN_BASIC.envs.indexOf(st.sel.env) === -1) st.sel.env = '';
        if (SCN_BASIC.reactions.indexOf(st.sel.reaction) === -1) st.sel.reaction = '';
        if (SCN_BASIC.measures.indexOf(st.sel.measureType) === -1) {
          st.sel.measureType = '';
          st.sel.measureValue = '';
          st.sel.measureUnit = '';
        }
        st.hintOpen = {};
      }
      /* при смене уровня способы проверки выбираются заново под новый сценарий */
      st.methods = [];
      st.scenarioValid = false;
      st.methodsValid = false;
      st.submitted = false;
      st.failCount = 0;
      rebuildScnOptions();
      writeScnControls();
      renderSlotMessages(null);
      clearNode(methodMsg);
      methodMsg.className = 't07-inline-msg';
      hideScnFeedback();
      updateStepVisibility();
      updateScnLevelUI();
      updatePhrase();
      updateScnStats();
      saveScn();
      api.setResult('Уровень: ' + (level === 'advanced' ? 'усложнённый (все стимулы, подсказки скрыты).' : 'базовый (стимул задан, подсказки включены).'), 'info');
    }

    /* ---------- Обратная связь и шаги ---------- */

    function setScnFeedback(kind, title, lines) {
      clearNode(scnFeedback);
      scnFeedback.hidden = false;
      scnFeedback.className = 't07-box t07-feedback ' + (kind === 'ok' ? 'ok-box' : (kind === 'warn' ? 'warn-box' : 'error-box'));
      scnFeedback.appendChild(h('p', { class: 't07-feedback-title' }, title));
      if (lines && lines.length) {
        scnFeedback.appendChild(h('ul', null, lines.map(function (line) { return h('li', null, line); })));
      }
    }

    function hideScnFeedback() {
      clearNode(scnFeedback);
      scnFeedback.hidden = true;
      scnFeedback.className = 't07-box t07-feedback';
    }

    function renderSlotMessages(v) {
      SLOT_ORDER.forEach(function (key) {
        var el = slotEls[key];
        clearNode(el.msg);
        var errs = v ? v.errors[key] : [];
        el.fieldset.classList.toggle('has-error', !!errs.length);
        el.fieldset.classList.toggle('is-ok', !!v && errs.length === 0);
        if (!v) return;
        if (errs.length) {
          el.msg.appendChild(h('span', { class: 't07-msg-bad' }, '✗ '));
          el.msg.appendChild(document.createTextNode(errs.join(' ')));
        } else {
          el.msg.textContent = '✓ Согласовано';
        }
      });
    }

    function updatePhrase() {
      phraseEl.textContent = buildPhrase(st.sel);
    }

    function updateScnStats() {
      scnStats.textContent = 'Проверок сценария: ' + st.attempts + ' · неудачных: ' + st.failCount + ' · подсказок и примеров использовано: ' + st.hintsUsed + '.';
    }

    function updateStepVisibility() {
      step2.hidden = !st.scenarioValid;
      submitBtn.disabled = !!st.submitted;
      if (st.submitted) {
        submitNote.textContent = 'Сценарий зафиксирован. Заполните ограничение и решение в блоке «Результат принят» ниже и нажмите «Записать в досье».';
      } else if (st.scenarioValid && st.methodsValid) {
        if (st.level === 'advanced' && st.sel.stimulus === 'click') {
          submitNote.textContent = 'Усложнённый уровень: для фиксации нужен сценарий отказа (стимул ≠ нажатие «Собрать презентацию»).';
        } else {
          submitNote.textContent = 'Всё готово: нажмите «Зафиксировать сценарий в досье».';
        }
      } else if (st.scenarioValid) {
        submitNote.textContent = 'Шаг 1 пройден. Осталось подобрать и проверить способ проверки (шаг 2).';
      } else {
        submitNote.textContent = 'Доступно после проверки сценария (шаг 1) и способа проверки (шаг 2).';
      }
    }

    function onScnEdited() {
      st.scenarioValid = false;
      st.methodsValid = false;
      st.submitted = false;
      st.methods = [];
      Object.keys(methodInputs).forEach(function (id) { methodInputs[id].checked = false; });
      renderSlotMessages(null);
      clearNode(methodMsg);
      methodMsg.className = 't07-inline-msg';
      hideScnFeedback();
      updateStepVisibility();
      updatePhrase();
      updateScnStats();
      saveScn();
      api.setResult('', 'info');
    }

    function checkScenarioNow() {
      syncScnSelFromControls();
      var v = validateScenario(st.sel);
      st.attempts += 1;
      st.methodsValid = false;
      st.submitted = false;
      clearNode(methodMsg);
      methodMsg.className = 't07-inline-msg';
      if (v.ok) {
        st.scenarioValid = true;
        renderSlotMessages(v);
        updatePhrase();
        var wasHidden = step2.hidden;
        updateStepVisibility();
        updateScnStats();
        setScnFeedback('ok', '✓ Сценарий проверяем: все 6 компонентов согласованы', [
          'Шаг 1 пройден. Теперь подберите способ проверки на шаге 2: достаточно одного или двух способов.'
        ]);
        api.setResult('Сценарий проверяем: все 6 компонентов согласованы. Подберите способ проверки.', 'ok');
        saveScn();
        if (wasHidden) {
          try { step2Title.focus(); } catch (err) { /* без фокуса */ }
        }
      } else {
        st.scenarioValid = false;
        st.failCount += 1;
        renderSlotMessages(v);
        updateStepVisibility();
        updateExampleBox();
        updateScnStats();
        var lines = v.flat.map(function (item) { return SLOT_SHORT[item.slot] + ': ' + item.text; });
        setScnFeedback('error', '✗ Сценарий не прошёл проверку: ошибок ' + v.flat.length, lines);
        api.setResult('Сценарий не прошёл проверку: ошибок ' + v.flat.length + '. Исправьте слоты с пометкой ✗.', 'error');
        saveScn();
      }
    }

    function onMethodToggle(id, input) {
      if (input.checked) {
        var count = 0;
        Object.keys(methodInputs).forEach(function (k) { if (methodInputs[k].checked) count += 1; });
        if (count > 2) {
          input.checked = false;
          setScnFeedback('error', 'Не больше двух способов', ['Для одного сценария выберите один или два способа проверки — лишний способ снят.']);
          api.setResult('Можно выбрать не больше двух способов проверки.', 'error');
          return;
        }
      }
      syncMethodsFromControls();
      st.methodsValid = false;
      st.submitted = false;
      clearNode(methodMsg);
      methodMsg.className = 't07-inline-msg';
      hideScnFeedback();
      updateStepVisibility();
      saveScn();
    }

    function checkMethodsNow() {
      syncScnSelFromControls();
      if (!st.scenarioValid) {
        setScnFeedback('error', '✗ Сначала шаг 1', ['Сценарий ещё не проверен или изменён после проверки: нажмите «Проверить сценарий».']);
        api.setResult('Сначала проверьте сценарий на шаге 1.', 'error');
        return;
      }
      syncMethodsFromControls();
      var mv = validateMethods(st.sel, st.methods);
      st.submitted = false;
      if (mv.ok) {
        st.methodsValid = true;
        methodMsg.className = 't07-inline-msg t07-msg-ok';
        methodMsg.textContent = '✓ Способ проверки подтверждён: ' + st.methods.map(function (id) { return scnLabel(SCN_METHODS, id); }).join('; ') + '.';
        var lines = [];
        if (st.level === 'advanced' && st.sel.stimulus === 'click') {
          lines.push('Для усложнённого уровня этого недостаточно: соберите сценарий отказа (стимул ≠ нажатие «Собрать презентацию») и проверьте сценарий и способ заново.');
        }
        setScnFeedback('ok', '✓ Способ проверки выбран верно', lines);
        api.setResult('Способ проверки выбран верно.' + (lines.length ? ' Для усложнённого уровня нужен сценарий отказа.' : ' Можно фиксировать сценарий в досье.'), 'ok');
      } else {
        st.methodsValid = false;
        methodMsg.className = 't07-inline-msg t07-msg-bad';
        methodMsg.textContent = '✗ ' + mv.errors.join(' ');
        setScnFeedback('error', '✗ Способ проверки не подходит', mv.errors);
        api.setResult('Способ проверки не подходит: ' + mv.errors[0], 'error');
      }
      updateStepVisibility();
      saveScn();
    }

    function trySubmitScenario() {
      function fail(message) {
        setScnFeedback('error', '✗ Проверка не пройдена', [message]);
        api.setResult(message, 'error');
      }
      syncScnSelFromControls();
      syncMethodsFromControls();
      var v = validateScenario(st.sel);
      if (!v.ok) {
        fail('Сначала добейтесь валидного сценария: нажмите «Проверить сценарий» и исправьте ошибки в слотах.');
        return;
      }
      if (!st.scenarioValid) {
        fail('Сценарий изменён после проверки: нажмите «Проверить сценарий» заново.');
        return;
      }
      var mv = validateMethods(st.sel, st.methods);
      if (!mv.ok || !st.methodsValid) {
        fail('Шаг 2 не пройден: подберите способ проверки (один или два) и нажмите «Проверить способ».');
        return;
      }
      if (st.level === 'advanced' && st.sel.stimulus === 'click') {
        fail('Для усложнённого уровня нужен сценарий отказа: выберите стимул, отличный от нажатия «Собрать презентацию», затем проверьте сценарий и способ заново.');
        return;
      }

      var phrase = buildPhrase(st.sel).replace(/\.$/, '');
      var methodsText = st.methods.map(function (id) { return scnLabel(SCN_METHODS, id); }).join('; ');
      var observed = phrase + '. Способ проверки: ' + methodsText + '.';
      var entry = {
        type: 'architecture',
        method: 'quality-scenario',
        requirementOrRisk: {
          text: 'Проверяемость требования к «движку курсов» через сценарий качества: ' + phrase,
          refs: ['Занятие-07.md §6.2', 'сценарий качества (6 компонентов)']
        },
        expected: 'Сценарий качества из 6 согласованных компонентов с измеримой мерой в допустимом диапазоне и подходящим способом проверки',
        observed: observed,
        conditions: { version: 'konspekt-app, учебная модель сценария качества', env: 'offline' },
        status: 'passed',
        decision: 'no_decision',
        limitation: 'Учебная модель и контролируемые списки: сценарий не заменяет измерение на реальной нагрузке и в продакшене.',
        provenance: 'own',
        links: ['Занятие-07.md §6.2']
      };
      st.submitted = true;
      updateStepVisibility();
      saveScn();
      setScnFeedback('ok', '✓ Сценарий зафиксирован', [
        'Запись сформирована: 6 компонентов согласованы, мера в диапазоне, способ проверки подтверждён.',
        'В блоке «Результат принят» ниже проверьте ограничение вывода и решение и нажмите «Записать в досье».'
      ]);
      api.setResult('Сценарий проверяем и зафиксирован: ' + phrase + '.', 'ok');
      api.complete({
        summary: 'Сценарий качества принят: ' + phrase,
        detail: '6 компонентов согласованы, мера в диапазоне, способ проверки: ' + methodsText + '. Ограничение можно уточнить ниже.',
        entry: entry,
        autoChecks: {
          level: st.level,
          valid: true,
          stimulus: st.sel.stimulus,
          object: st.sel.object,
          environment: st.sel.env,
          reaction: st.sel.reaction,
          measure: { type: st.sel.measureType, value: st.sel.measureValue, unit: st.sel.measureUnit },
          verification: st.methods.slice(),
          hintsUsed: st.hintsUsed,
          attempts: st.attempts,
          failures: st.failCount,
          advancedFailureScenario: st.level === 'advanced' && st.sel.stimulus !== 'click'
        }
      });
    }

    /* ---------- Начальный рендер ---------- */
    rebuildScnOptions();
    writeScnControls();
    updateScnLevelUI();
    updatePhrase();
    renderSlotMessages(st.scenarioValid ? validateScenario(st.sel) : null);
    updateStepVisibility();
    updateScnStats();
  }

  /* ====================== Регистрация занятия ====================== */

  Q.registerLesson({
    id: 't07',
    number: 7,
    slug: 'system-design-quality-architecture',
    title: 'System Design и архитектура качества',
    summary: 'Сценарии качества, тактики устойчивости, бюджет ошибок и корректность: полигон 30 дней и конструктор сценария для «движка курсов».',
    minutes: 80,
    source: 'Занятие-07.md §6.1–6.2; сверка 31.12.2026',
    trainers: [
      {
        id: 't07-resilience',
        kind: 'flagship',
        minutes: 13,
        title: 'Полигон устойчивости: 30 дней движка курсов',
        goal: 'Собрать политику устойчивости для 30 дней «движка курсов», уложиться в бюджет SLO 99,9 % и не создать дублей публикаций; объяснить вердикт, цену и остаточный риск.',
        keywords: 'устойчивость, SLO, бюджет ошибок, тайм-аут, ретраи, backoff, идемпотентность, circuit breaker, bulkhead, кеш, load shedding, дубли',
        context: [
          '«Движок курсов» (konspekt-app) собирает HTML-презентацию из Markdown: GET/PUT /api/draft, POST /api/preview, POST /api/build; лимит запроса 5 МБ. В тренажёре добавлен учебный маршрут POST /api/publish и учебное хранилище.',
          'SLI — доля хороших событий за скользящие 30 дней. Хорошее событие — корректный ответ 2xx не дольше 1,5 с (для /api/build — валидный HTML). SLO 99,9 % → бюджет 0,1 % = 4 320 плохих запросов из 4 320 000; 43,2 мин — эквивалент для 30-дневного окна, 43,8 мин — для среднего месяца (30,44 дня).',
          'Дубли публикаций не входят в SLI: повторная публикация — тоже успешный 2xx. Их ловит отдельный гейт корректности (идемпотентный ключ операции).',
          'Инциденты месяца: E1 — медленное хранилище 8 с (день 8), E2 — неоднозначный ответ на 60 публикациях (день 19), E3 — пик ×5 при ёмкости origin 400 запросов/мин (день 24), E4 — хранилище отвечает ошибкой на 50 % вызовов (день 29).'
        ],
        theory: [
          { title: 'Бюджет ошибок', text: 'Бюджет = 100 % − SLO. Для 99,9 % и 4 320 000 запросов это 4 320 плохих; для 99,99 % — 432; для 99,5 % — 21 600. Бюджет — событийная модель, совместимая с занятием 15–16; минуты — только эквивалент при 100 запросах/мин.' },
          { title: 'Тайм-аут, ретраи, backoff', text: 'Тайм-аут должен быть меньше бюджета запроса: 0,5 с режет корректные медленные сборки (1 296 ложных отказов), 30 с держит соединения и усиливает деградацию. Немедленные ретраи умножают нагрузку (3 ретрая = ×4 вызова); backoff+jitter разносит повторы во времени (в модели M = 1,1 против 2).' },
          { title: 'Идемпотентность и «неизвестно»', text: 'Неоднозначный ответ (502 или тайм-аут после успешного коммита) — статус «неизвестно». Повтор без ключа операции создаёт вторую запись (60 дублей), повтор с Idempotency-Key дубля не создаёт. Корректность проверяется отдельно от доступности.' },
          { title: 'Circuit breaker, bulkhead, load shedding, кеш', text: 'Breaker: 5 ошибок за 10 с → open 30 с → half-open 1 проба; при отравленной зависимости чтение деградирует до кеша, публикация получает «повторите позже». Bulkhead: не более 12 одновременных вызовов storage, остальные быстро получают 503. Load shedding: 503 с Retry-After или асинхронная очередь. Кеш: TTL 60 с, stale-while-revalidate; статус может отставать до 60 с.' },
          { title: 'Цена и остаточный риск', text: 'У каждой тактики есть цена: кеш — свежесть до 60 с, bulkhead — 503 для части запросов, backoff — задержка, идемпотентность — хранение ключей. SLO 99,99 % (бюджет 432) семью переключателями не достигается: экспертная политика даёт 3 586 (830 % бюджета), нужен второй контур или асинхронная деградация.' }
        ],
        hints: [
          'L1: посмотрите, какой инцидент дал наибольший вклад в таблице разбивки и что умножило его в 4 раза (ретраи и отсутствие bulkhead / кеша).',
          'L2: немедленные ретраи умножают нагрузку на storage; короткий тайм-аут режет корректные медленные сборки (0,5 с → 1 296 ложных отказов); дубли не видны в SLI.',
          'L3: сравните политики: наивная (30 с; 3 немедленных; всё выкл.) → 25 200 и 60 дублей; промежуточная (1,5 с; 3 немедленных; idem+, breaker+, bulkhead+, кеш+, shedding+) → 6 286; экспертная (1,5 с; backoff+jitter; idem+ и остальные меры) → 3 586 и 0 дублей.'
        ],
        source: 'Занятие-07.md §6.1; сверка 31.12.2026',
        modelNote: 'Учебная модель политики устойчивости: 4 инцидента за 30 дней, 4 320 000 запросов, 7 переключателей; числа иллюстративные и не являются замером продакшена.',
        mount: mountResilience
      },
      {
        id: 't07-scenario',
        kind: 'short',
        minutes: 6,
        title: 'Конструктор сценария качества „Движок курсов“',
        goal: 'Собрать проверяемый сценарий качества из 6 компонентов для «движка курсов», согласовать меру с реакцией и условиями и подобрать способ проверки.',
        keywords: 'сценарий качества, System Design, атрибуты качества, стимул, окружение, реакция, мера, p95, RTO, chaos, движок курсов',
        context: [
          'Сценарий качества — контракт между бизнесом и архитектурой из 6 частей: источник, стимул, объект, окружение, реакция, мера. Он делает NFR проверяемым и вставляется в ADR и досье.',
          '«Движок курсов»: POST /api/build собирает HTML из Markdown (на ошибке — сообщение с номером строки), PUT /api/draft сохраняет черновик, POST /api/preview показывает предпросмотр; есть внешнее хранилище и LLM-генератор квизов.',
          'В базовом уровне стимул задан (нажатие «Собрать презентацию»), списки сокращены, подсказки и диапазоны мер видны, единицы и типичные значения подставляются автоматически. В усложнённом — все стимулы и ловушки, подсказки скрыты, для зачёта нужен сценарий отказа.'
        ],
        theory: [
          { title: 'Шесть компонентов', text: 'Источник → стимул → объект → окружение → реакция → мера. Если хотя бы один компонент не согласован со стимулом, сценарий нельзя проверить.' },
          { title: 'Согласование', text: 'Окружение — условие проявления стимула (пик, деградация, отказ зоны, некорректный ввод). Источник — тот, кто инициирует стимул. Объект — конкретный компонент, а не «движок целиком». Реакция описывает поведение при этом стимуле. Мера подходит к реакции.' },
          { title: 'Мера и диапазоны', text: 'p95/p99 — 50…5000 мс (для сборки разумно 300–1000 мс); доля успешных — 90…99,999 %; RTO/RPO — 1…1440 мин; дубли — 0…1000 шт.; доля корректных диагностик — 90…100 %. Следите за единицами: 300 с — это 300 000 мс.' },
          { title: 'Способы проверки', text: 'Медленное или ошибочное хранилище — тест с подменённым хранилищем; пик — нагрузочный тест 500 RPS (+ замер p95 в CI для задержки); отказ зоны — chaos-эксперимент «отключить зону»; 429 LLM — тест с подменённым LLM; незакрытый Markdown — юнит/контрактный тест парсера; дубли — тест на дубли.' }
        ],
        hints: [
          'L1: проверьте, какие слоты не согласованы: стимул ↔ окружение, источник ↔ стимул, объект ↔ стимул, реакция ↔ пара «стимул–объект», мера ↔ реакция.',
          'L2: для отказа зоны реакция — «продолжает отдавать ранее собранные презентации», мера — доля успешных или RTO; для незакрытого блока кода — ошибка с номером строки и доля корректных диагностик; для 429 LLM — повтор запроса и доля успешных или дубли.',
          'L3: «движок курсов целиком» — ловушка; для задержки хранилища подойдут статус «в очереди» и доля успешных, способ — тест с подменённым хранилищем. После двух неудачных проверок появится кнопка «Подставить пример».'
        ],
        source: 'Занятие-07.md §6.2; сверка 31.12.2026',
        modelNote: 'Учебная модель сценария качества: контролируемые списки и детерминированные правила проверки по id и диапазонам; свободный текст не оценивается.',
        mount: mountScenario
      }
    ]
  });
})(typeof window !== 'undefined' ? window : globalThis);
