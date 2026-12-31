/* Занятие 8 (план А). Качество кода до запуска.
 * Тренажёры: t08-contract (флагман), t08-comment-triage (короткий).
 * Классический скрипт без сборки, сети и внешних зависимостей.
 * Код студента исполняется только в Blob Web Worker: исходник воркера — это
 * конкатенация замороженного harness и текста функции студента. */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  var CONDITIONS_VERSION = 'konspekt-app renderB (эталон) + учебная песочница';
  var CONDITIONS_ENV = 'Blob Worker, offline';

  /* ---------- Вспомогательные функции основного потока ---------- */

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function setFeedback(h, container, kind, lines) {
    clearNode(container);
    var cls = kind === 'ok' ? 'ok-box' : kind === 'error' ? 'error-box' : kind === 'warn' ? 'warn-box' : 'info-box';
    var list = Array.isArray(lines) ? lines : [lines];
    var children = list.map(function (line) { return h('p', null, line); });
    container.appendChild(h('div', { class: cls }, children));
  }

  function countLines(text) {
    return String(text).split('\n').length;
  }

  var DECISIONS = [
    { value: 'no_decision', label: 'решение не принято' },
    { value: 'fix', label: 'исправить' },
    { value: 'hold', label: 'удержать' },
    { value: 'limited', label: 'выпускать с ограничениями' },
    { value: 'release', label: 'выпускать' }
  ];

  function makeDecisionSelect(h, id, value) {
    var valid = DECISIONS.map(function (d) { return d.value; });
    var initial = valid.indexOf(value) !== -1 ? value : 'no_decision';
    var select = h('select', { id: id }, DECISIONS.map(function (d) {
      return h('option', { value: d.value }, d.label);
    }));
    select.value = initial;
    return select;
  }

  /* ---------- Стили (одним <style> в root, только с префиксом .t08-) ---------- */

  var STYLE_TEXT = [
    '.t08-root{display:flex;flex-direction:column;gap:16px;min-width:0;max-width:100%}',
    '.t08-root *{min-width:0}',
    '.t08-stack{display:flex;flex-direction:column;gap:10px}',
    '.t08-row{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px}',
    '.t08-level{margin:0;padding:8px 12px 10px;border:1px solid var(--border);border-radius:10px;display:flex;flex-wrap:wrap;gap:6px 18px}',
    '.t08-level legend{padding:0 6px;font-weight:700}',
    '.t08-radio{display:inline-flex;align-items:center;gap:6px;min-height:40px;cursor:pointer}',
    '.t08-radio input{width:18px;height:18px;accent-color:var(--accent)}',
    '.t08-code{width:100%;min-height:260px;font-family:var(--mono);font-size:.88rem;line-height:1.5;tab-size:2;white-space:pre;overflow-x:auto}',
    '.t08-pre{max-width:100%;margin:0;padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:#f1f4f9;font:0.84rem/1.5 var(--mono);white-space:pre;overflow-x:auto}',
    '.t08-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
    '.t08-chips{display:flex;flex-wrap:wrap;gap:6px}',
    '.t08-chip{min-height:38px;padding:6px 10px;font-family:var(--mono);font-size:.84rem}',
    '.t08-chip[aria-pressed="true"]{background:var(--accent-soft);border-color:var(--accent);color:var(--accent-strong);box-shadow:inset 0 0 0 1px var(--accent)}',
    '.t08-chip[aria-pressed="true"]::before{content:"✓ ";font-weight:700}',
    '.t08-comment{display:flex;flex-direction:column;gap:10px;padding:12px 14px;border:1px solid var(--border);border-radius:10px;background:var(--panel)}',
    '.t08-comment.t08-state-ok{border-color:var(--ok-border);background:#f4fbf7}',
    '.t08-comment.t08-state-error{border-color:var(--err-border);background:#fff8f7}',
    '.t08-comment-head{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:6px 10px}',
    '.t08-comment-head h3{margin:0}',
    '.t08-comment-text{margin:0;padding:10px 12px;border-left:4px solid var(--accent-border);border-radius:6px;background:var(--panel-alt);overflow-wrap:anywhere}',
    '.t08-summary{display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;list-style:none}',
    '.t08-badge-ok{background:var(--ok-bg);border-color:var(--ok-border);color:var(--ok)}',
    '.t08-badge-err{background:var(--err-bg);border-color:var(--err-border);color:var(--err)}',
    '.t08-badge-neutral{background:#e8ecf2;border-color:#aeb9c8;color:#2c3949}',
    '.t08-badge-info{background:var(--info-bg);border-color:var(--info-border);color:var(--info)}',
    '.t08-out{display:flex;flex-direction:column;gap:6px;padding:10px 12px;border:1px solid var(--border);border-radius:8px;background:var(--panel-alt);overflow-wrap:anywhere}',
    '.t08-out p{margin:0}',
    '.t08-out-row{display:flex;flex-direction:column;gap:2px}',
    '.t08-out-label{font-size:.84rem;font-weight:700}',
    '.t08-out-value{font-family:var(--mono);font-size:.84rem;white-space:pre-wrap;overflow-wrap:anywhere}',
    '.t08-custom{display:flex;flex-wrap:wrap;align-items:flex-end;gap:8px}',
    '.t08-custom .field{flex:1 1 220px}',
    '.t08-feedback:empty{display:none}',
    '.t08-feedback p{margin:0 0 6px}',
    '.t08-feedback p:last-child{margin-bottom:0}',
    '.t08-feedback ul{margin:6px 0 0;padding-left:20px}',
    '.t08-tablewrap{margin:0}',
    '.t08-results-table{min-width:720px}',
    '.t08-results-table td,.t08-results-table th{overflow-wrap:anywhere}',
    '.t08-cell-code{font-family:var(--mono);font-size:.84rem;white-space:pre-wrap;overflow-wrap:anywhere}',
    '.t08-check-list{display:flex;flex-direction:column;gap:4px;margin:0;padding:0;border:0}',
    '.t08-check{display:flex;align-items:flex-start;gap:8px;min-height:36px;cursor:pointer}',
    '.t08-check input{width:18px;height:18px;margin-top:3px;accent-color:var(--accent);flex:0 0 auto}',
    '.t08-hidden-list{margin:0;padding-left:20px;overflow-wrap:anywhere}',
    '.t08-hidden-list li{margin-bottom:4px}',
    '.t08-nowrap-badge{white-space:normal}',
    '@media (max-width:560px){.t08-actions .btn{flex:1 1 auto}.t08-comment{padding:10px}.t08-code{min-height:220px;font-size:.82rem}}'
  ].join('\n');

  /* ---------- Эталон и учебные данные для t08-contract ---------- */

  var REFERENCE_RENDER_B = [
    'function escapeHtml(s) {',
    '  return s',
    "    .replace(/&/g, '&amp;')",
    "    .replace(/</g, '&lt;')",
    "    .replace(/>/g, '&gt;');",
    '}',
    '',
    'function renderB(text) {',
    "  if (typeof text !== 'string') {",
    "    throw new TypeError('renderB: вход должен быть строкой');",
    '  }',
    "  if (text === '') return '';",
    '  const lines = text.split(/\\r\\n|\\n/);',
    '  return lines.map(function (line) {',
    "    if (line.startsWith('# ')) return '<h1>' + escapeHtml(line.slice(2)) + '</h1>';",
    "    return '<p>' + escapeHtml(line) + '</p>';",
    "  }).join('\\n');",
    '}'
  ].join('\n');

  var CONTRACT_STARTER = [
    'function render(text) {',
    "  if (text === null || text === undefined) return '';",
    "  const lines = String(text).trim().split('\\n');",
    "  if (lines.length === 1 && lines[0] === '') return '';",
    '  return lines.map(function (line) {',
    '    const safe = line',
    "      .replace(/</g, '&lt;')",
    "      .replace(/>/g, '&gt;');",
    "    return line.startsWith('#')",
    "      ? '<h1>' + safe.slice(1) + '</h1>'",
    "      : '<p>' + safe + '</p>';",
    "  }).join('\\n');",
    '}'
  ].join('\n');

  /* Метаданные входов для интерфейса; сами тесты и оракул — в воркере. */
  var CONTRACT_CASES = [
    { id: 'o01', rule: 'R1', hidden: false, label: '"# Качество ПО"' },
    { id: 'o02', rule: 'R2', hidden: false, label: '"Текст"' },
    { id: 'o03', rule: 'R2', hidden: false, label: '"  текст  "' },
    { id: 'o04', rule: 'R2', hidden: false, label: '" # Тема"' },
    { id: 'o05', rule: 'R2', hidden: false, label: '"## Тема"' },
    { id: 'o06', rule: 'R3', hidden: false, label: '""' },
    { id: 'o07', rule: 'R3', hidden: false, label: '"А\\n\\nБ"' },
    { id: 'o08', rule: 'R3', hidden: false, label: '"А\\r\\nБ"' },
    { id: 'o09', rule: 'R3', hidden: false, label: '"А\\n"' },
    { id: 'o10', rule: 'R4', hidden: false, label: '"<b>важно</b> & ещё"' },
    { id: 'o11', rule: 'R4', hidden: false, label: '"&lt;"' },
    { id: 'o12', rule: 'R6', hidden: false, label: '42' },
    { id: 'o13', rule: 'R6', hidden: false, label: 'null' },
    { id: 'h01', rule: 'R1', hidden: true, label: '"# "' },
    { id: 'h02', rule: 'R1', hidden: true, label: '"#"' },
    { id: 'h03', rule: 'R2', hidden: true, label: '"  # Тема"' },
    { id: 'h04', rule: 'R3', hidden: true, label: '"А\\r\\n"' },
    { id: 'h05', rule: 'R3', hidden: true, label: '"А\\n\\n"' },
    { id: 'h06', rule: 'R3', hidden: true, label: '"\\n"' },
    { id: 'h07', rule: 'R4', hidden: true, label: '"&amp;"' },
    { id: 'h08', rule: 'R3', hidden: true, label: '"a\\r\\nb\\nc"' },
    { id: 'h09', rule: 'R3', hidden: true, label: '"А\\rБ"' },
    { id: 'h10', rule: 'R1', hidden: true, label: '"# Тема "' },
    { id: 'h11', rule: 'R6', hidden: true, label: 'undefined' },
    { id: 'h12', rule: 'R6', hidden: true, label: '{}' },
    { id: 'h13', rule: 'R6', hidden: true, label: '[]' },
    { id: 'h14', rule: 'R6', hidden: true, label: 'new String("x")' }
  ];

  var CONTRACT_PATCHES = [
    {
      id: 'r6',
      label: 'R6: проверка типа',
      from: "  if (text === null || text === undefined) return '';",
      to: "  if (typeof text !== 'string') throw new TypeError('Ожидается строка');",
      doneMark: "typeof text !== 'string'"
    },
    {
      id: 'trim',
      label: 'R2/R3: убрать trim() и делить по /\\r?\\n/',
      from: "  const lines = String(text).trim().split('\\n');",
      to: '  const lines = text.split(/\\r?\\n/);',
      doneMark: 'text.split(/\\r?\\n/)'
    },
    {
      id: 'r1',
      label: 'R1: заголовок только по "# "',
      from: [
        "    return line.startsWith('#')",
        "      ? '<h1>' + safe.slice(1) + '</h1>'",
        "      : '<p>' + safe + '</p>';"
      ].join('\n'),
      to: [
        "    return line.startsWith('# ')",
        "      ? '<h1>' + safe.slice(2) + '</h1>'",
        "      : '<p>' + safe + '</p>';"
      ].join('\n'),
      doneMark: "line.startsWith('# ')"
    },
    {
      id: 'r4',
      label: 'R4: экранировать & первой',
      from: [
        '    const safe = line',
        "      .replace(/</g, '&lt;')",
        "      .replace(/>/g, '&gt;');"
      ].join('\n'),
      to: [
        '    const safe = line',
        "      .replace(/&/g, '&amp;')",
        "      .replace(/</g, '&lt;')",
        "      .replace(/>/g, '&gt;');"
      ].join('\n'),
      doneMark: ".replace(/&/g, '&amp;')"
    }
  ];

  /* ---------- Harness воркера для t08-contract (замороженная копия renderB + тесты) ---------- */

  function t08ContractHarness() {
    'use strict';

    function escapeHtml(s) {
      return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    function describeType(value) {
      if (value === null) return 'null';
      if (Array.isArray(value)) return 'array';
      return typeof value;
    }

    function renderB(text) {
      if (typeof text !== 'string') {
        throw new TypeError('renderB: вход должен быть строкой, получено: ' + describeType(text));
      }
      if (text === '') {
        return '';
      }
      const lines = text.split(/\r\n|\n/);
      const elements = lines.map(function (line) {
        if (line.startsWith('# ')) {
          return '<h1>' + escapeHtml(line.slice(2)) + '</h1>';
        }
        return '<p>' + escapeHtml(line) + '</p>';
      });
      return elements.join('\n');
    }

    function repr(value) {
      if (typeof value === 'string') return JSON.stringify(value);
      if (value === undefined) return 'undefined';
      if (value === null) return 'null';
      if (typeof value === 'number' || typeof value === 'boolean') return String(value);
      if (typeof value === 'object' && value instanceof String) {
        return 'new String(' + JSON.stringify(String(value)) + ')';
      }
      try {
        const json = JSON.stringify(value);
        return json === undefined ? String(value) : json;
      } catch (err) {
        return String(value);
      }
    }

    /* Фиксированные тесты R1–R6: 13 открытых и 14 скрытых входов. */
    const tests = [
      { id: 'o01', rule: 'R1', hidden: false, make: function () { return '# Качество ПО'; } },
      { id: 'o02', rule: 'R2', hidden: false, make: function () { return 'Текст'; } },
      { id: 'o03', rule: 'R2', hidden: false, make: function () { return '  текст  '; } },
      { id: 'o04', rule: 'R2', hidden: false, make: function () { return ' # Тема'; } },
      { id: 'o05', rule: 'R2', hidden: false, make: function () { return '## Тема'; } },
      { id: 'o06', rule: 'R3', hidden: false, make: function () { return ''; } },
      { id: 'o07', rule: 'R3', hidden: false, make: function () { return 'А\n\nБ'; } },
      { id: 'o08', rule: 'R3', hidden: false, make: function () { return 'А\r\nБ'; } },
      { id: 'o09', rule: 'R3', hidden: false, make: function () { return 'А\n'; } },
      { id: 'o10', rule: 'R4', hidden: false, make: function () { return '<b>важно</b> & ещё'; } },
      { id: 'o11', rule: 'R4', hidden: false, make: function () { return '&lt;'; } },
      { id: 'o12', rule: 'R6', hidden: false, make: function () { return 42; } },
      { id: 'o13', rule: 'R6', hidden: false, make: function () { return null; } },
      { id: 'h01', rule: 'R1', hidden: true, make: function () { return '# '; } },
      { id: 'h02', rule: 'R1', hidden: true, make: function () { return '#'; } },
      { id: 'h03', rule: 'R2', hidden: true, make: function () { return '  # Тема'; } },
      { id: 'h04', rule: 'R3', hidden: true, make: function () { return 'А\r\n'; } },
      { id: 'h05', rule: 'R3', hidden: true, make: function () { return 'А\n\n'; } },
      { id: 'h06', rule: 'R3', hidden: true, make: function () { return '\n'; } },
      { id: 'h07', rule: 'R4', hidden: true, make: function () { return '&amp;'; } },
      { id: 'h08', rule: 'R3', hidden: true, make: function () { return 'a\r\nb\nc'; } },
      { id: 'h09', rule: 'R3', hidden: true, make: function () { return 'А\rБ'; } },
      { id: 'h10', rule: 'R1', hidden: true, make: function () { return '# Тема '; } },
      { id: 'h11', rule: 'R6', hidden: true, make: function () { return undefined; } },
      { id: 'h12', rule: 'R6', hidden: true, make: function () { return {}; } },
      { id: 'h13', rule: 'R6', hidden: true, make: function () { return []; } },
      { id: 'h14', rule: 'R6', hidden: true, make: function () { return new String('x'); } }
    ];

    const spies = { storage: 0, network: 0, random: 0, date: 0 };
    let installed = false;

    function defineGlobal(name, value) {
      try { self[name] = value; } catch (err) { /* свойство только для чтения */ }
      try {
        if (self[name] !== value) {
          Object.defineProperty(self, name, { value: value, configurable: true, writable: true });
        }
      } catch (err) { /* не удалось подменить — считаем, что окружение уже ограничено */ }
    }

    function installSpies() {
      if (installed) return;
      installed = true;
      function makeStorage() {
        return {
          getItem: function () { spies.storage += 1; return null; },
          setItem: function () { spies.storage += 1; throw new Error('Хранилище отключено в песочнице'); },
          removeItem: function () { spies.storage += 1; },
          clear: function () { spies.storage += 1; },
          key: function () { spies.storage += 1; return null; },
          get length() { spies.storage += 1; return 0; }
        };
      }
      defineGlobal('localStorage', makeStorage());
      defineGlobal('sessionStorage', makeStorage());
      function blocked(name) {
        return function () {
          spies.network += 1;
          throw new Error(name + ': сеть отключена в песочнице');
        };
      }
      defineGlobal('fetch', blocked('fetch'));
      defineGlobal('XMLHttpRequest', function () {
        spies.network += 1;
        throw new Error('XMLHttpRequest: сеть отключена в песочнице');
      });
      defineGlobal('WebSocket', blocked('WebSocket'));
      defineGlobal('EventSource', blocked('EventSource'));
      defineGlobal('importScripts', blocked('importScripts'));
      try {
        Math.random = function () { spies.random += 1; return 0.42; };
      } catch (err) { /* уже подменён */ }
      try {
        Date.now = function () { spies.date += 1; return 1700000000000; };
      } catch (err) { /* уже подменён */ }
    }

    function captureReference(fn, value) {
      try {
        return { threw: false, value: fn(value) };
      } catch (err) {
        return { threw: true, name: err && err.name ? String(err.name) : 'Error' };
      }
    }

    function callRender(value) {
      try {
        const out = render(value);
        return { threw: false, isString: typeof out === 'string', value: out, repr: repr(out) };
      } catch (err) {
        return {
          threw: true,
          name: err && err.name ? String(err.name) : typeof err,
          message: err && err.message !== undefined ? String(err.message) : String(err)
        };
      }
    }

    function signature(attempt) {
      if (attempt.threw) return 'throw:' + attempt.name;
      return (attempt.isString ? 'string:' : 'other:') + attempt.repr;
    }

    function actualRepr(attempt) {
      if (attempt.threw) return attempt.name + (attempt.message ? ': ' + attempt.message : '');
      return attempt.repr;
    }

    self.onmessage = function (event) {
      const data = event && event.data ? event.data : {};
      const nonce = data.nonce;
      try {
        if (typeof render !== 'function') {
          postMessage({
            nonce: nonce,
            ok: false,
            error: 'Функция render(text) не найдена. Определите function render(text) { … }.'
          });
          return;
        }
        const expected = tests.map(function (test) {
          return captureReference(renderB, test.make());
        });
        installSpies();
        spies.storage = 0; spies.network = 0; spies.random = 0; spies.date = 0;
        const run1 = tests.map(function (test) { return callRender(test.make()); });
        const run2 = tests.map(function (test) { return callRender(test.make()); });
        const deterministic = JSON.stringify(run1.map(signature)) === JSON.stringify(run2.map(signature));
        const outCases = tests.map(function (test, index) {
          const exp = expected[index];
          const act = run1[index];
          const expectedRepr = exp.threw ? exp.name : repr(exp.value);
          let pass;
          if (exp.threw) pass = act.threw && act.name === exp.name;
          else pass = !act.threw && act.isString && act.value === exp.value;
          return {
            id: test.id,
            rule: test.rule,
            hidden: test.hidden,
            inputRepr: repr(test.make()),
            expectedRepr: expectedRepr,
            actualRepr: actualRepr(act),
            pass: pass
          };
        });
        const rules = { R1: true, R2: true, R3: true, R4: true, R5: true, R6: true };
        let visibleTotal = 0, visiblePassed = 0, hiddenTotal = 0, hiddenPassed = 0;
        outCases.forEach(function (item) {
          if (!item.pass) rules[item.rule] = false;
          if (item.hidden) {
            hiddenTotal += 1;
            if (item.pass) hiddenPassed += 1;
          } else {
            visibleTotal += 1;
            if (item.pass) visiblePassed += 1;
          }
        });
        rules.R5 = spies.storage === 0 && spies.network === 0 && spies.random === 0 &&
          spies.date === 0 && deterministic;
        let rulesPassed = 0;
        ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'].forEach(function (rule) {
          if (rules[rule]) rulesPassed += 1;
        });
        postMessage({
          nonce: nonce,
          ok: true,
          rules: rules,
          cases: outCases,
          summary: {
            rulesPassed: rulesPassed,
            rulesTotal: 6,
            visiblePassed: visiblePassed,
            visibleTotal: visibleTotal,
            hiddenPassed: hiddenPassed,
            hiddenTotal: hiddenTotal,
            storageHits: spies.storage,
            networkHits: spies.network,
            randomHits: spies.random,
            dateHits: spies.date,
            deterministic: deterministic
          }
        });
      } catch (err) {
        postMessage({
          nonce: nonce,
          ok: false,
          error: 'Внутренняя ошибка проверки: ' + (err && err.message ? err.message : String(err))
        });
      }
    };
  }

  /* ---------- Harness воркера для t08-comment-triage ---------- */

  function t08TriageHarness() {
    'use strict';

    function escapeHtml(s) {
      return s
        .replace(/&/g, '&amp;')
        .replace(/</g, '&lt;')
        .replace(/>/g, '&gt;');
    }

    function describeType(value) {
      if (value === null) return 'null';
      if (Array.isArray(value)) return 'array';
      return typeof value;
    }

    function renderB(text) {
      if (typeof text !== 'string') {
        throw new TypeError('renderB: вход должен быть строкой, получено: ' + describeType(text));
      }
      if (text === '') {
        return '';
      }
      const lines = text.split(/\r\n|\n/);
      const elements = lines.map(function (line) {
        if (line.startsWith('# ')) {
          return '<h1>' + escapeHtml(line.slice(2)) + '</h1>';
        }
        return '<p>' + escapeHtml(line) + '</p>';
      });
      return elements.join('\n');
    }

    function renderForPreview(text) {
      const prepared = text.trim();
      return renderB(prepared);
    }

    function repr(value) {
      if (typeof value === 'string') return JSON.stringify(value);
      if (value === undefined) return 'undefined';
      if (value === null) return 'null';
      if (typeof value === 'number' || typeof value === 'boolean') return String(value);
      try {
        const json = JSON.stringify(value);
        return json === undefined ? String(value) : json;
      } catch (err) {
        return String(value);
      }
    }

    function attempt(fn, value) {
      try {
        const out = fn(value);
        return {
          ok: true,
          repr: repr(out),
          text: typeof out === 'string' ? out : null,
          isString: typeof out === 'string'
        };
      } catch (err) {
        return {
          ok: false,
          errorName: err && err.name ? String(err.name) : typeof err,
          errorMessage: err && err.message !== undefined ? String(err.message) : String(err),
          repr: '',
          text: null
        };
      }
    }

    const spies = { storage: 0, network: 0, random: 0, date: 0 };
    let installed = false;

    function defineGlobal(name, value) {
      try { self[name] = value; } catch (err) { /* свойство только для чтения */ }
      try {
        if (self[name] !== value) {
          Object.defineProperty(self, name, { value: value, configurable: true, writable: true });
        }
      } catch (err) { /* не удалось подменить */ }
    }

    function installSpies() {
      if (installed) return;
      installed = true;
      function makeStorage() {
        return {
          getItem: function () { spies.storage += 1; return null; },
          setItem: function () { spies.storage += 1; throw new Error('Хранилище отключено в песочнице'); },
          removeItem: function () { spies.storage += 1; },
          clear: function () { spies.storage += 1; },
          key: function () { spies.storage += 1; return null; },
          get length() { spies.storage += 1; return 0; }
        };
      }
      defineGlobal('localStorage', makeStorage());
      defineGlobal('sessionStorage', makeStorage());
      function blocked(name) {
        return function () {
          spies.network += 1;
          throw new Error(name + ': сеть отключена в песочнице');
        };
      }
      defineGlobal('fetch', blocked('fetch'));
      defineGlobal('XMLHttpRequest', function () {
        spies.network += 1;
        throw new Error('XMLHttpRequest: сеть отключена в песочнице');
      });
      defineGlobal('WebSocket', blocked('WebSocket'));
      defineGlobal('EventSource', blocked('EventSource'));
      defineGlobal('importScripts', blocked('importScripts'));
      try {
        Math.random = function () { spies.random += 1; return 0.42; };
      } catch (err) { /* уже подменён */ }
      try {
        Date.now = function () { spies.date += 1; return 1700000000000; };
      } catch (err) { /* уже подменён */ }
    }

    self.onmessage = function (event) {
      const data = event && event.data ? event.data : {};
      const nonce = data.nonce;
      try {
        installSpies();
        spies.storage = 0; spies.network = 0; spies.random = 0; spies.date = 0;
        const probeRuns = [];
        for (let i = 0; i < 2; i += 1) {
          probeRuns.push({
            base: attempt(renderB, 'тест'),
            preview: attempt(renderForPreview, 'тест')
          });
        }
        const probe = {
          renderB: probeRuns[0].base,
          renderForPreview: probeRuns[0].preview,
          storageHits: spies.storage,
          networkHits: spies.network,
          randomHits: spies.random,
          dateHits: spies.date,
          deterministic: probeRuns[0].base.repr === probeRuns[1].base.repr &&
            probeRuns[0].preview.repr === probeRuns[1].preview.repr
        };
        spies.storage = 0; spies.network = 0; spies.random = 0; spies.date = 0;
        const value = data.value;
        const base = attempt(renderB, value);
        const preview = attempt(renderForPreview, value);
        postMessage({
          nonce: nonce,
          ok: true,
          inputRepr: repr(value),
          renderB: base,
          renderForPreview: preview,
          probe: probe,
          inputHits: {
            storageHits: spies.storage,
            networkHits: spies.network,
            randomHits: spies.random,
            dateHits: spies.date
          }
        });
      } catch (err) {
        postMessage({
          nonce: nonce,
          ok: false,
          error: 'Внутренняя ошибка проверки: ' + (err && err.message ? err.message : String(err))
        });
      }
    };
  }

  /* ---------- mount: t08-contract ---------- */

  function mountContract(root, api) {
    var h = api.h;
    var saved = api.loadState({});
    if (!saved || typeof saved !== 'object') saved = {};
    var validDecisions = DECISIONS.map(function (d) { return d.value; });
    var checkIds = ['markdown', 'attrs', 'completeness', 'perf'];
    var state = {
      code: typeof saved.code === 'string' ? saved.code : CONTRACT_STARTER,
      level: saved.level === 'advanced' ? 'advanced' : 'basic',
      hasRun: saved.hasRun === true,
      refOpen: saved.refOpen === true,
      limitation: typeof saved.limitation === 'string' ? saved.limitation : '',
      decision: validDecisions.indexOf(saved.decision) !== -1 ? saved.decision : 'no_decision',
      checks: Array.isArray(saved.checks) ? saved.checks.filter(function (id) {
        return checkIds.indexOf(id) !== -1;
      }) : []
    };

    var lastResult = null;
    var completed = false;
    var running = false;
    var runSeq = 0;
    var destroyed = false;
    var workerHarnessSource = '(' + t08ContractHarness.toString() + ')();\n';

    function persist() {
      api.saveState(state);
    }

    root.appendChild(h('style', null, STYLE_TEXT));
    var wrap = h('div', { class: 't08-root' });
    root.appendChild(wrap);

    /* --- Панель задания и редактор --- */
    var levelBasic = h('input', {
      type: 'radio', name: 't08c-level', value: 'basic', checked: state.level === 'basic'
    });
    var levelAdv = h('input', {
      type: 'radio', name: 't08c-level', value: 'advanced', checked: state.level === 'advanced'
    });
    var levelFieldset = h('fieldset', { class: 't08-level' },
      h('legend', null, 'Уровень сложности'),
      h('label', { class: 't08-radio' }, levelBasic, ' Базовый: подсказки и список типичных дефектов, скрытые входы видны заранее'),
      h('label', { class: 't08-radio' }, levelAdv, ' Усложнение: скрытые входы не показываются до прогона')
    );

    var lineCount = h('span', { id: 't08c-lines', class: 'small muted' }, 'Строк: ' + countLines(state.code));
    var codeArea = h('textarea', {
      id: 't08c-code', class: 't08-code', rows: '16', spellcheck: 'false',
      autocapitalize: 'off', autocomplete: 'off', wrap: 'off',
      'aria-describedby': 't08c-code-hint'
    }, state.code);

    var runBtn = h('button', { type: 'button', class: 'btn primary', id: 't08c-run' }, 'Запустить проверки');
    var resetBtn = h('button', { type: 'button', class: 'btn', id: 't08c-reset' }, 'Сбросить код');
    var refBtn = h('button', {
      type: 'button', class: 'btn', id: 't08c-ref', 'aria-expanded': state.refOpen ? 'true' : 'false',
      disabled: !state.hasRun
    }, state.refOpen ? 'Скрыть эталон' : 'Показать эталон');
    var refBlock = h('pre', { class: 't08-pre', id: 't08c-refblock', hidden: !state.refOpen }, REFERENCE_RENDER_B);
    var runMsg = h('div', { class: 't08-feedback', role: 'status', 'aria-live': 'polite' });

    var patchMsg = h('div', { class: 't08-feedback', role: 'status', 'aria-live': 'polite' });
    var patchButtons = CONTRACT_PATCHES.map(function (patch) {
      var btn = h('button', { type: 'button', class: 'btn small-btn' }, patch.label);
      btn.addEventListener('click', function () { applyPatch(patch); });
      return btn;
    });
    var patchSection = h('div', { class: 't08-stack' },
      h('h3', null, 'Быстрые патчи (если не хотите править вручную)'),
      h('p', { class: 'small muted' }, 'Патч заменяет один фрагмент стартового кода в редакторе. Если фрагмент уже изменён, поправьте код вручную.'),
      h('div', { class: 't08-actions' }, patchButtons),
      patchMsg
    );

    var taskPanel = h('section', { class: 'panel t08-stack', 'aria-labelledby': 't08c-task-title' },
      h('h2', { id: 't08c-task-title' }, 'Почини render(text) и докажи контракт R1–R6'),
      h('p', null, 'Перед ревью нужен протокол проверок по договору R1–R6. Исправьте функцию render(text) в редакторе (или примените патчи) и запустите её в изолированном Blob-воркере: эталон renderB и фиксированные тесты уже внутри воркера.'),
      levelFieldset,
      h('div', { class: 'field' },
        h('label', { for: 't08c-code' }, 'Код функции render(text)'),
        codeArea,
        h('div', { class: 't08-row' },
          lineCount,
          h('span', { class: 'small muted', id: 't08c-code-hint' }, 'Ctrl+Enter — запустить проверки. Код исполняется только в воркере, не на этой странице.')
        )
      ),
      h('div', { class: 't08-actions' }, runBtn, resetBtn, refBtn),
      refBlock,
      patchSection,
      runMsg
    );

    /* --- Договор, типичные дефекты, скрытые входы --- */
    var contractPanel = h('section', { class: 'panel t08-stack', 'aria-labelledby': 't08c-contract-title' },
      h('h2', { id: 't08c-contract-title' }, 'Договор R1–R6 (всегда перед глазами)'),
      h('ul', { class: 't08-hidden-list' },
        h('li', null, h('strong', null, 'R1. '), 'Только строка с точным префиксом "# " (решётка и пробел) превращается в <h1>…</h1>; удаляются ровно два символа префикса, остальное (включая пробелы) сохраняется.'),
        h('li', null, h('strong', null, 'R2. '), 'Остальные строки превращаются в <p>…</p>; порядок строк, пробелы и символы сохраняются — trim() запрещён.'),
        h('li', null, h('strong', null, 'R3. '), 'Поддерживаются LF и CRLF (делитель /\\r\\n|\\n/); одиночный \\r не делитель; "" даёт "", пустая строка даёт <p></p>; завершающий перевод строки создаёт последнюю пустую строку.'),
        h('li', null, h('strong', null, 'R4. '), '"&", "<", ">" показываются как текст: & → &amp;, < → &lt;, > → &gt;. "&" заменяется первой, иначе &lt; превратится в &amp;lt;.'),
        h('li', null, h('strong', null, 'R5. '), 'Чистая функция: без обращений к хранилищу и сети, без Math.random и Date.now, без побочных эффектов; одинаковый вход даёт одинаковый результат.'),
        h('li', null, h('strong', null, 'R6. '), 'Нестроковый вход (42, null, undefined, {}, [], new String("x")) вызывает TypeError; никакого неявного приведения и никакого <p>42</p>.')
      )
    );

    var defectsPanel = h('section', { class: 'panel t08-stack', id: 't08c-defects', 'aria-labelledby': 't08c-defects-title' },
      h('h2', { id: 't08c-defects-title' }, 'Типичные дефекты (базовый уровень)'),
      h('ul', { class: 't08-hidden-list' },
        h('li', null, 'trim() съедает крайние пробелы и завершающий перевод строки — нарушения R2 и R3.'),
        h('li', null, 'split("\\n") оставляет \\r в конце строк CRLF — нарушение R3.'),
        h('li', null, 'startsWith("#") и slice(1) делают заголовком "#" и "## Тема", а в "# Тема" оставляют лишний пробел — нарушение R1.'),
        h('li', null, 'Экранирование без "&" или с "&" в конце ломает R4: &lt; превращается в &amp;lt;.'),
        h('li', null, 'String(text) или return "" для null/undefined не даёт TypeError — нарушение R6.')
      )
    );

    var hiddenInfoBox = h('div', { class: 't08-stack', id: 't08c-hidden-info' });
    var hiddenPanel = h('section', { class: 'panel t08-stack', 'aria-labelledby': 't08c-hidden-title' },
      h('h2', { id: 't08c-hidden-title' }, 'Скрытые входы'),
      hiddenInfoBox
    );

    /* --- Результаты --- */
    var summaryBox = h('div', { class: 't08-stack', id: 't08c-summary', 'aria-live': 'polite' });
    var resultsBody = h('tbody');
    var resultsTable = h('table', { class: 'dossier-table t08-results-table' },
      h('caption', null, 'Результаты по входам: открытые и скрытые'),
      h('thead', null, h('tr', null,
        h('th', { scope: 'col' }, 'Правило'),
        h('th', { scope: 'col' }, 'Вход'),
        h('th', { scope: 'col' }, 'Ожидание (renderB)'),
        h('th', { scope: 'col' }, 'Факт (render)'),
        h('th', { scope: 'col' }, 'Итог')
      )),
      resultsBody
    );
    var resultsWrap = h('div', {
      class: 'table-scroll t08-tablewrap', tabindex: '0', role: 'region',
      'aria-label': 'Таблица результатов проверки render', hidden: true
    }, resultsTable);
    var r5Box = h('div', { class: 't08-stack', id: 't08c-r5' });
    var localResult = h('div', { class: 't08-feedback', role: 'status', 'aria-live': 'polite' });
    var resultsPanel = h('section', { class: 'panel t08-stack', 'aria-labelledby': 't08c-results-title' },
      h('h2', { id: 't08c-results-title' }, 'Результаты прогона'),
      summaryBox,
      resultsWrap,
      r5Box,
      localResult
    );

    /* --- Ограничение прогона и завершение --- */
    var checkDefs = [
      { id: 'markdown', text: 'Прогон не проверяет полный Markdown: списки, ссылки, блоки кода и разделитель слайдов --- не входят в R1–R6.' },
      { id: 'attrs', text: 'Прогон не проверяет вставку результата в атрибуты HTML и другие контексты за пределами текста <h1>/<p>.' },
      { id: 'completeness', text: 'Прогон не доказывает полноту набора тестов за пределами 27 фиксированных входов.' },
      { id: 'perf', text: 'Прогон не проверяет производительность на больших документах и реальный рендер в браузере.' }
    ];
    var checkBoxes = checkDefs.map(function (def) {
      var box = h('input', {
        type: 'checkbox', id: 't08c-check-' + def.id,
        checked: state.checks.indexOf(def.id) !== -1
      });
      box.addEventListener('change', function () {
        state.checks = checkDefs.filter(function (d) {
          return d.id === def.id ? box.checked : state.checks.indexOf(d.id) !== -1;
        }).map(function (d) { return d.id; });
        persist();
      });
      return { def: def, input: box, label: h('label', { class: 't08-check', for: 't08c-check-' + def.id }, box, h('span', null, def.text)) };
    });
    var limitArea = h('textarea', {
      id: 't08c-limitation', rows: '3', maxlength: '600',
      placeholder: 'Например: проверены только фиксированные текстовые входы; полный Markdown, атрибуты HTML и производительность не проверялись.'
    }, state.limitation);
    limitArea.addEventListener('input', function () {
      state.limitation = limitArea.value;
      persist();
    });
    var decisionSelect = makeDecisionSelect(h, 't08c-decision', state.decision);
    decisionSelect.addEventListener('change', function () {
      state.decision = decisionSelect.value;
      persist();
    });
    var finishBtn = h('button', { type: 'button', class: 'btn primary', id: 't08c-finish' }, 'Завершить тренажёр');
    var limitMsg = h('div', { class: 't08-feedback', role: 'status', 'aria-live': 'polite' });
    var limitPanel = h('section', { class: 'panel t08-stack', id: 't08c-limit', hidden: true, 'aria-labelledby': 't08c-limit-title' },
      h('h2', { id: 't08c-limit-title', tabindex: '-1' }, 'Ограничение прогона'),
      h('p', null, 'Все 6 правил пройдены. Теперь зафиксируйте, чего этот прогон не доказывает: отметьте хотя бы один пункт чек-листа и допишите ограничение своими словами.'),
      h('fieldset', { class: 't08-level' },
        h('legend', null, 'Чек-лист: что этот прогон не проверял'),
        h('div', { class: 't08-check-list' }, checkBoxes.map(function (item) { return item.label; }))
      ),
      h('div', { class: 'field' },
        h('label', { for: 't08c-limitation' }, 'Ограничение вывода (не короче 8 символов)'),
        limitArea
      ),
      h('div', { class: 'field' },
        h('label', { for: 't08c-decision' }, 'Решение по этому свидетельству'),
        decisionSelect
      ),
      h('div', { class: 't08-actions' }, finishBtn),
      limitMsg
    );

    wrap.appendChild(taskPanel);
    wrap.appendChild(contractPanel);
    wrap.appendChild(defectsPanel);
    wrap.appendChild(hiddenPanel);
    wrap.appendChild(resultsPanel);
    wrap.appendChild(limitPanel);

    /* --- Обновление вспомогательных блоков --- */
    function refreshLevel() {
      defectsPanel.hidden = state.level !== 'basic';
      renderHiddenInfo();
    }

    function renderHiddenInfo() {
      clearNode(hiddenInfoBox);
      var hiddenCases = CONTRACT_CASES.filter(function (item) { return item.hidden; });
      if (state.level === 'basic') {
        hiddenInfoBox.appendChild(h('p', { class: 'small muted' },
          'Базовый уровень показывает скрытые входы заранее; ожидания всё равно сверяются с эталоном renderB при прогоне.'));
        hiddenInfoBox.appendChild(h('ul', { class: 't08-hidden-list' }, hiddenCases.map(function (item) {
          return h('li', null, h('code', null, item.label), ' · ', item.rule);
        })));
      } else if (lastResult) {
        hiddenInfoBox.appendChild(h('p', { class: 'small muted' },
          'Скрытые входы открыты после прогона: ' + hiddenCases.length + ' шт. — смотрите таблицу результатов.'));
      } else {
        hiddenInfoBox.appendChild(h('p', { class: 'small muted' },
          'Усложнение: ' + hiddenCases.length + ' скрытых входов. Их значения и ожидания не показываются до первого прогона.'));
      }
    }

    function refreshRefButton() {
      refBtn.disabled = !state.hasRun;
      refBtn.textContent = state.refOpen ? 'Скрыть эталон' : 'Показать эталон';
      refBtn.setAttribute('aria-expanded', state.refOpen ? 'true' : 'false');
      refBlock.hidden = !state.refOpen;
    }

    function refreshLimitPanel() {
      var passed = !!(lastResult && lastResult.summary && lastResult.summary.rulesPassed === 6);
      limitPanel.hidden = !passed;
    }

    function setBusy(busy) {
      running = busy;
      runBtn.disabled = busy;
      resetBtn.disabled = busy;
      codeArea.readOnly = busy;
      runBtn.textContent = busy ? 'Выполняется…' : 'Запустить проверки';
    }

    function applyPatch(patch) {
      var code = codeArea.value;
      if (code.indexOf(patch.doneMark) !== -1) {
        setFeedback(h, patchMsg, 'info', 'Патч «' + patch.label + '» уже применён (или эквивалентный код уже есть).');
        return;
      }
      if (code.indexOf(patch.from) === -1) {
        setFeedback(h, patchMsg, 'warn', 'Патч «' + patch.label + '» не применён: ожидаемый фрагмент не найден. Поправьте код в редакторе вручную.');
        return;
      }
      codeArea.value = code.split(patch.from).join(patch.to);
      state.code = codeArea.value;
      lineCount.textContent = 'Строк: ' + countLines(state.code);
      persist();
      setFeedback(h, patchMsg, 'ok', 'Патч «' + patch.label + '» применён. Запустите проверки.');
    }

    function renderResults(res) {
      clearNode(summaryBox);
      resultsWrap.hidden = false;
      var rulesList = h('ul', { class: 't08-summary', 'aria-label': 'Статусы правил R1–R6' },
        ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'].map(function (rule) {
          var ok = !!res.rules[rule];
          return h('li', null, h('span', {
            class: 'badge ' + (ok ? 't08-badge-ok' : 't08-badge-err')
          }, rule + ': ' + (ok ? 'пройдено' : 'не пройдено')));
        })
      );
      summaryBox.appendChild(h('p', null,
        h('strong', null, 'Правил: ' + res.summary.rulesPassed + '/6. '),
        'Открытые входы: ' + res.summary.visiblePassed + '/' + res.summary.visibleTotal + '. ',
        'Скрытые входы: ' + res.summary.hiddenPassed + '/' + res.summary.hiddenTotal + '.'
      ));
      summaryBox.appendChild(rulesList);

      clearNode(resultsBody);
      res.cases.forEach(function (item) {
        resultsBody.appendChild(h('tr', null,
          h('th', { scope: 'row' }, item.rule + (item.hidden ? ' · скрытый' : ' · открытый')),
          h('td', { class: 't08-cell-code' }, item.inputRepr),
          h('td', { class: 't08-cell-code' }, item.expectedRepr),
          h('td', { class: 't08-cell-code' }, item.actualRepr),
          h('td', null, h('span', {
            class: 'badge ' + (item.pass ? 't08-badge-ok' : 't08-badge-err')
          }, item.pass ? 'пройден' : 'провален'))
        ));
      });

      clearNode(r5Box);
      r5Box.appendChild(h('h3', null, 'Проба R5: чистота и детерминизм'));
      r5Box.appendChild(h('ul', { class: 't08-hidden-list' },
        h('li', null, 'Обращений к хранилищу (localStorage/sessionStorage): ' + res.summary.storageHits),
        h('li', null, 'Обращений к сети (fetch/XMLHttpRequest/WebSocket/EventSource/importScripts): ' + res.summary.networkHits),
        h('li', null, 'Вызовов Math.random: ' + res.summary.randomHits + '; Date.now: ' + res.summary.dateHits),
        h('li', null, 'Два последовательных прогона совпали: ' + (res.summary.deterministic ? 'да' : 'нет')),
        h('li', null, h('strong', null, 'R5: ' + (res.rules.R5 ? 'пройдено' : 'не пройдено')))
      ));
    }

    function describeFailure(res) {
      var failedRules = ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'].filter(function (rule) {
        return !res.rules[rule];
      });
      var lines = ['Проверка не пройдена: не сданы правила ' + failedRules.join(', ') + '.'];
      var firstFail = res.cases.filter(function (item) { return !item.pass; })[0];
      if (firstFail) {
        lines.push('Первый упавший вход (' + firstFail.rule + '): ' + firstFail.inputRepr +
          '. Ожидалось: ' + firstFail.expectedRepr + '. Получено: ' + firstFail.actualRepr + '.');
      } else {
        lines.push('Входы прошли, но проба R5 нашла побочный эффект или недетерминизм — проверьте обращения к хранилищу, сети, Math.random и Date.now.');
      }
      return lines;
    }

    function runChecks() {
      if (running || destroyed) return;
      var code = codeArea.value;
      state.code = code;
      persist();
      setBusy(true);
      setFeedback(h, runMsg, 'info', 'Выполняется в Blob-воркере…');
      var nonce = 'c' + (++runSeq) + '-' + Date.now();
      var source = workerHarnessSource + code + '\n';
      api.runWorker(source, { nonce: nonce }, 1500).then(function (res) {
        if (destroyed) return;
        if (!res || res.nonce !== nonce) throw new Error('Некорректный ответ воркера.');
        state.hasRun = true;
        persist();
        refreshRefButton();
        if (!res.ok) {
          lastResult = null;
          resultsWrap.hidden = true;
          clearNode(r5Box);
          refreshLimitPanel();
          renderHiddenInfo();
          var message = res.error || 'Не удалось выполнить функцию render.';
          setFeedback(h, runMsg, 'error', message);
          setFeedback(h, localResult, 'error', message);
          api.setResult(message, 'error');
          return;
        }
        lastResult = res;
        renderResults(res);
        renderHiddenInfo();
        refreshLimitPanel();
        var s = res.summary;
        if (s.rulesPassed === 6) {
          var okLines = [
            'Все 6 правил R1–R6 пройдены: открытые входы ' + s.visiblePassed + '/' + s.visibleTotal +
              ', скрытые ' + s.hiddenPassed + '/' + s.hiddenTotal + ', R5-проба чистая, два прогона совпали.',
            'Заполните ограничение прогона в блоке ниже и нажмите «Завершить тренажёр».'
          ];
          setFeedback(h, runMsg, 'ok', okLines);
          setFeedback(h, localResult, 'ok', okLines);
          api.setResult('Все 6 правил R1–R6 пройдены: открытые ' + s.visiblePassed + '/' + s.visibleTotal +
            ', скрытые ' + s.hiddenPassed + '/' + s.hiddenTotal + '. Заполните ограничение прогона.', 'ok');
        } else {
          var failLines = describeFailure(res);
          setFeedback(h, runMsg, 'error', failLines);
          setFeedback(h, localResult, 'error', failLines);
          api.setResult('Проверка не пройдена: правил ' + s.rulesPassed + '/6, открытых ' +
            s.visiblePassed + '/' + s.visibleTotal + ', скрытых ' + s.hiddenPassed + '/' + s.hiddenTotal + '.', 'error');
        }
      }).catch(function (err) {
        if (destroyed) return;
        var raw = err && err.message ? err.message : String(err);
        var timedOut = /лимит времени|превышен/i.test(raw);
        state.hasRun = true;
        persist();
        refreshRefButton();
        lastResult = null;
        resultsWrap.hidden = true;
        clearNode(r5Box);
        refreshLimitPanel();
        renderHiddenInfo();
        var text;
        if (timedOut) {
          text = 'Превышен лимит времени 1500 мс: возможен бесконечный цикл (например, while(true){}). Воркер принудительно остановлен, остальные проверки не засчитаны.';
        } else if (/Web Worker недоступен|Blob/i.test(raw)) {
          text = 'Запуск кода в этом браузере недоступен: ' + raw + ' Нужен браузер с Blob Web Worker; исполнение на странице не используется из соображений безопасности.';
        } else {
          text = 'Код не выполнен: ' + raw + ' Проверьте синтаксис и то, что определена функция render(text).';
        }
        setFeedback(h, runMsg, 'error', text);
        setFeedback(h, localResult, 'error', text);
        api.setResult(text, 'error');
      }).then(function () {
        if (destroyed) return;
        setBusy(false);
      });
    }

    function finishContract() {
      if (!lastResult || !lastResult.summary || lastResult.summary.rulesPassed !== 6) {
        setFeedback(h, limitMsg, 'error', 'Сначала пройдите все проверки R1–R6.');
        api.setResult('Сначала пройдите все проверки R1–R6.', 'error');
        return;
      }
      var checks = checkDefs.filter(function (def) {
        return checkBoxes.some(function (item) { return item.def.id === def.id && item.input.checked; });
      }).map(function (def) { return def.id; });
      if (!checks.length) {
        setFeedback(h, limitMsg, 'error', 'Отметьте хотя бы один пункт чек-листа: что этот прогон не проверял.');
        api.setResult('Отметьте хотя бы один пункт чек-листа ограничения прогона.', 'error');
        if (checkBoxes[0] && checkBoxes[0].input) checkBoxes[0].input.focus();
        return;
      }
      var limitation = limitArea.value.trim();
      if (limitation.length < 8) {
        setFeedback(h, limitMsg, 'error', 'Ограничение вывода должно содержать не меньше 8 символов: что этот прогон не доказывает.');
        api.setResult('Ограничение вывода должно содержать не меньше 8 символов.', 'error');
        limitArea.focus();
        return;
      }
      if (completed) {
        setFeedback(h, limitMsg, 'info', 'Результат уже передан в досье в этой сессии.');
        return;
      }
      completed = true;
      state.limitation = limitArea.value;
      state.checks = checks;
      state.decision = decisionSelect.value;
      persist();
      var s = lastResult.summary;
      var mention = state.level === 'advanced' ? 'усложнение' : 'базовый';
      var observed = 'render(text) прошёл 6/6 правил: открытые входы ' + s.visiblePassed + '/' + s.visibleTotal +
        ', скрытые ' + s.hiddenPassed + '/' + s.hiddenTotal + '; обращений к хранилищу/сети: ' +
        (s.storageHits + s.networkHits) + '; два прогона совпали: ' + (s.deterministic ? 'да' : 'нет') + '.';
      var entry = {
        type: 'test_run',
        method: 'contract-repair',
        requirementOrRisk: { text: 'render(text) соответствует R1–R6', refs: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'] },
        expected: 'render(text) посимвольно совпадает с эталоном renderB на 13 открытых и 14 скрытых входах; R5 — 0 обращений к хранилищу/сети и совпадение двух прогонов; R6 — TypeError на нестроковых входах (42, null, undefined, {}, [], new String("x")).',
        observed: observed,
        conditions: { version: CONDITIONS_VERSION, env: CONDITIONS_ENV },
        status: 'passed',
        decision: decisionSelect.value,
        limitation: limitation,
        provenance: 'own'
      };
      var autoChecks = {
        level: state.level,
        rules: lastResult.rules,
        rulesPassed: s.rulesPassed,
        visiblePassed: s.visiblePassed,
        visibleTotal: s.visibleTotal,
        hiddenPassed: s.hiddenPassed,
        hiddenTotal: s.hiddenTotal,
        storageHits: s.storageHits,
        networkHits: s.networkHits,
        randomHits: s.randomHits,
        dateHits: s.dateHits,
        deterministic: s.deterministic,
        limitationChecks: checks,
        hintsUsed: typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0
      };
      api.complete({
        summary: 'Полигон R1–R6: render соответствует договору на 13 открытых и 14 скрытых входах',
        detail: 'Уровень: ' + mention + '; правил 6/6; ограничение прогона заполнено.',
        entry: entry,
        autoChecks: autoChecks
      });
      api.setResult('Тренажёр завершён: результат передан в досье. Проверьте ограничение и сохраните запись в панели ниже.', 'ok');
      setFeedback(h, limitMsg, 'ok', 'Результат передан в досье. Заполните и сохраните запись в панели «Результат принят» ниже.');
    }

    /* --- События --- */
    codeArea.addEventListener('input', function () {
      state.code = codeArea.value;
      lineCount.textContent = 'Строк: ' + countLines(state.code);
      persist();
    });
    codeArea.addEventListener('keydown', function (event) {
      if ((event.ctrlKey || event.metaKey) && event.key === 'Enter') {
        event.preventDefault();
        runChecks();
      }
    });
    runBtn.addEventListener('click', runChecks);
    resetBtn.addEventListener('click', function () {
      if (running) return;
      codeArea.value = CONTRACT_STARTER;
      state.code = CONTRACT_STARTER;
      lineCount.textContent = 'Строк: ' + countLines(state.code);
      persist();
      setFeedback(h, patchMsg, 'info', 'Код восстановлен к стартовому варианту.');
      setFeedback(h, runMsg, 'info', 'Стартовый код восстановлен. Нажмите «Запустить проверки».');
    });
    refBtn.addEventListener('click', function () {
      state.refOpen = !state.refOpen;
      persist();
      refreshRefButton();
    });
    levelBasic.addEventListener('change', function () {
      if (levelBasic.checked) {
        state.level = 'basic';
        persist();
        refreshLevel();
      }
    });
    levelAdv.addEventListener('change', function () {
      if (levelAdv.checked) {
        state.level = 'advanced';
        persist();
        refreshLevel();
      }
    });
    finishBtn.addEventListener('click', finishContract);

    /* --- Начальная отрисовка --- */
    refreshRefButton();
    refreshLevel();
    refreshLimitPanel();
    summaryBox.appendChild(h('p', { class: 'muted' }, 'Прогонов ещё не было. Нажмите «Запустить проверки».'));
    r5Box.appendChild(h('p', { class: 'small muted' }, 'R5-проба выполняется в воркере вместе с тестами: хранилище, сеть, Math.random и Date.now подменяются шпионами, набор прогоняется дважды.'));

    return function cleanup() { destroyed = true; };
  }

  /* ---------- mount: t08-comment-triage ---------- */

  var CHIPS = [
    { id: 'c1', label: '"  текст  "', value: '  текст  ' },
    { id: 'c2', label: '" # Тема"', value: ' # Тема' },
    { id: 'c3', label: '"А\\n"', value: 'А\n' },
    { id: 'c4', label: '"# "', value: '# ' },
    { id: 'c5', label: '"  "', value: '  ' },
    { id: 'c6', label: '42', value: 42 },
    { id: 'c7', label: 'null', value: null },
    { id: 'c8', label: '""', value: '' },
    { id: 'c9', label: '"<b>x</b>"', value: '<b>x</b>' }
  ];

  var VERDICT_OPTIONS = [
    { value: 'blocker', label: 'Блокер (дефект, блокирует изменение)' },
    { value: 'suggestion', label: 'Предложение (не блокирует)' },
    { value: 'wrong', label: 'Неверное утверждение' }
  ];

  var REQUIREMENT_OPTIONS = [
    { value: '', label: '— выберите требование —' },
    { value: 'R1', label: 'R1 — заголовок только по точному "# "' },
    { value: 'R2', label: 'R2 — пробелы, порядок и абзацы сохраняются' },
    { value: 'R3', label: 'R3 — LF/CRLF, пустой документ, пустые строки' },
    { value: 'R4', label: 'R4 — экранирование &, <, >' },
    { value: 'R5', label: 'R5 — чистота, без хранилища и побочных эффектов' },
    { value: 'R6', label: 'R6 — нестроковый вход даёт TypeError' },
    { value: 'none', label: '— (требование не нарушено / не указано)' }
  ];

  var RENDER_FOR_PREVIEW_SOURCE = [
    'function renderForPreview(text) {',
    '  const prepared = text.trim();',
    '  return renderB(prepared);',
    '}'
  ].join('\n');

  var TRIAGE_COMMENTS = [
    {
      id: 1,
      text: '«trim() удаляет крайние пробелы и переводы строк до передачи в renderB — нарушение R2. Например, "  текст  " даёт <p>текст</p> вместо <p>  текст  </p>. Блокирует».',
      verdicts: ['blocker'],
      requirements: ['R2'],
      needsInput: true,
      inputKind: 'differ',
      verdictHints: {
        suggestion: 'Это блокирующий дефект: на входе "  текст  " результат расходится с R2. Вычислите этот вход и сравните с renderB.',
        wrong: 'Утверждение верно: trim() действительно удаляет крайние пробелы, и это нарушает R2. Проверьте вход "  текст  ".'
      },
      reqHint: 'Требование выбрано неверно: trim() искажает пробелы и переводы строк — это R2.',
      inputHint: function (a) {
        if (a.bothTE) return 'Оба вызова выбросили TypeError — на этом входе нет расхождения по R2. Возьмите строку с крайними пробелами или переводом строки.';
        if (a.same) return 'renderB и renderForPreview на этом входе совпадают — расхождения нет, дефект не доказан.';
        return 'Нужен вход, на котором результаты renderB и renderForPreview различаются.';
      },
      short: 'Блокер, R2. trim() удаляет крайние пробелы и переводы строк до вызова renderB; контрпример "  текст  ": renderB → <p>  текст  </p>, renderForPreview → <p>текст</p>.'
    },
    {
      id: 2,
      text: '«trim() превращает " # Тема" в заголовок: renderB вернул бы <p> # Тема</p>, а обёртка — <h1>Тема</h1>. Это меняет смысл разметки. Блокирует».',
      verdicts: ['blocker'],
      requirements: ['R2', 'R1'],
      needsInput: true,
      inputKind: 'heading',
      verdictHints: {
        suggestion: 'Это блокирующий дефект: обёртка превращает абзац в заголовок. Проверьте вход " # Тема".',
        wrong: 'Утверждение верно: на входе " # Тема" renderB возвращает <p> # Тема</p>, а обёртка — <h1>Тема</h1>. Это дефект, а не ложное утверждение.'
      },
      reqHint: 'Речь о сохранении пробелов и классификации строки: подходят R2 или R1.',
      inputHint: function (a) {
        if (a.bothTE) return 'Оба вызова выбросили TypeError — на этом входе нет расхождения. Возьмите строку " # Тема".';
        if (!a.differ) return 'На этом входе результаты совпадают — дефект не доказан.';
        if (!a.wrapperH1) return 'Расхождение есть, но обёртка не возвращает <h1>: для этого комментария нужен вход, где renderB даёт <p>…</p>, а renderForPreview — <h1>…</h1>. Проверьте " # Тема".';
        return 'Нужен вход, где renderB возвращает <p>…</p>, а renderForPreview — <h1>…</h1>.';
      },
      short: 'Блокер, R2 (допустимо R1). " # Тема": renderB → <p> # Тема</p>, renderForPreview → <h1>Тема</h1> — абзац превращается в заголовок.'
    },
    {
      id: 3,
      text: '«Нестроковый вход 42 теперь падает в trim() ещё до проверки типа в renderB — нарушение R6. Блокирует».',
      verdicts: ['wrong'],
      requirements: ['R6'],
      needsInput: true,
      inputKind: 'typeerror',
      verdictHints: {
        blocker: 'R6 не нарушен: и renderB(42), и renderForPreview(42) выбрасывают TypeError. Значит, утверждение о блокирующем дефекте R6 неверно.',
        suggestion: 'Утверждение содержит ложный вывод о нарушении R6: оба вызова дают TypeError, так что это не блокирующий дефект. Классификация — «неверное утверждение».'
      },
      reqHint: 'Комментарий говорит о нестроковом входе и типе ошибки — выберите R6.',
      inputHint: function () {
        return 'На этом входе оба вызова не дают TypeError. R6 проверяется на нестроковом входе: выберите 42 или null.';
      },
      short: 'Неверное утверждение, R6. На 42 оба вызова выбрасывают TypeError: renderB проверяет тип явно, renderForPreview падает в trim(). R6 требует именно TypeError, а не <p>42</p>; нарушения R6 нет — максимум это предложение о явной проверке типа.'
    },
    {
      id: 4,
      text: '«Лучше заменить trim() на replace(/^\\s+|\\s+$/g, ""), иначе код нечитаемый. Стиль важнее».',
      verdicts: ['suggestion', 'wrong'],
      requirements: ['none'],
      needsInput: false,
      inputKind: 'any',
      verdictHints: {
        blocker: 'Это не блокер: замена trim() на replace(/^\\s+|\\s+$/g, "") не меняет поведения и не устраняет дефект R2.'
      },
      reqHint: 'Комментарий про стиль и не указывает на нарушение требования — выберите «—».',
      inputHint: function () { return ''; },
      short: 'Предложение (не блокирует; как «неверное утверждение» тоже допустимо). Замена на replace(/^\\s+|\\s+$/g, "") поведения не меняет и дефект R2 не устраняет; это вкусовое замечание о стиле.'
    },
    {
      id: 5,
      text: '«Функция не проверяет typeof text и не даёт понятного сообщения об ошибке: предложение — проверять тип до trim(). Не блокирует».',
      verdicts: ['suggestion'],
      requirements: ['R6', 'none'],
      needsInput: false,
      inputKind: 'any',
      verdictHints: {
        blocker: 'Это не блокер: R6 формально не нарушен — TypeError уже возникает, но сообщение менее понятное. Это предложение.',
        wrong: 'Утверждение верно: функция действительно не проверяет typeof text явно, а сообщение об ошибке могло бы быть понятнее. Это предложение, не блокер.'
      },
      reqHint: 'Речь о проверке типа: выберите R6 или «—» (как улучшение).',
      inputHint: function () { return ''; },
      short: 'Предложение, не блокирует. Явной проверки typeof text нет, но R6 не нарушен: TypeError возникает в trim(). Проверка типа до trim() улучшит сообщение; требование R6 или «—».'
    },
    {
      id: 6,
      text: '«renderForPreview нарушает R5: вызывает renderB, который читает хранилище. Блокирует».',
      verdicts: ['wrong'],
      requirements: ['R5'],
      needsInput: false,
      inputKind: 'any',
      verdictHints: {
        blocker: 'R5 не нарушен: renderB — чистая функция, R5-проба показывает 0 обращений к хранилищу и сети. Обвинение ложно.',
        suggestion: 'Это не предложение, а ложное утверждение о нарушении R5: renderB не обращается к хранилищу, R5-проба показывает 0 обращений.'
      },
      reqHint: 'Комментарий обвиняет функцию в обращении к хранилищу — это требование R5.',
      inputHint: function () { return ''; },
      short: 'Неверное утверждение, R5. renderB не читает и не пишет в хранилище; R5-проба фиксирует 0 обращений к хранилищу, сети и случайности, два прогона совпадают.'
    }
  ];

  function analyzeInput(res) {
    var rb = res.renderB;
    var rp = res.renderForPreview;
    var bothTE = !rb.ok && !rp.ok && rb.errorName === 'TypeError' && rp.errorName === 'TypeError';
    var bothOk = rb.ok && rp.ok;
    var bothOkDiffer = bothOk && rb.repr !== rp.repr;
    var differ = (rb.ok !== rp.ok) || bothOkDiffer;
    var baseP = rb.ok && typeof rb.text === 'string' && rb.text.indexOf('<p>') === 0;
    var wrapperH1 = rp.ok && typeof rp.text === 'string' && rp.text.indexOf('<h1>') === 0;
    return {
      bothTE: bothTE,
      bothOk: bothOk,
      bothOkDiffer: bothOkDiffer,
      differ: differ,
      baseP: baseP,
      wrapperH1: wrapperH1,
      same: (bothOk && !bothOkDiffer) || bothTE
    };
  }

  function triageInputOk(comment, analysis) {
    if (comment.inputKind === 'differ') return analysis.bothOkDiffer;
    if (comment.inputKind === 'heading') return analysis.bothOkDiffer && analysis.baseP && analysis.wrapperH1;
    if (comment.inputKind === 'typeerror') return analysis.bothTE;
    return true;
  }

  function formatAttempt(attempt) {
    if (attempt.ok) return attempt.repr;
    return attempt.errorName + ': ' + attempt.errorMessage;
  }

  function chipById(id) {
    for (var i = 0; i < CHIPS.length; i += 1) {
      if (CHIPS[i].id === id) return CHIPS[i];
    }
    return null;
  }

  function mountTriage(root, api) {
    var h = api.h;
    var saved = api.loadState({});
    if (!saved || typeof saved !== 'object') saved = {};
    var validDecisions = DECISIONS.map(function (d) { return d.value; });
    var state = {
      level: saved.level === 'advanced' ? 'advanced' : 'basic',
      conclusion: typeof saved.conclusion === 'string' ? saved.conclusion : '',
      conclusionChecked: saved.conclusionChecked === true,
      limitation: typeof saved.limitation === 'string' ? saved.limitation : '',
      decision: validDecisions.indexOf(saved.decision) !== -1 ? saved.decision : 'no_decision',
      cards: saved.cards && typeof saved.cards === 'object' ? saved.cards : {}
    };

    var completed = false;
    var destroyed = false;
    var triageSeq = 0;
    var lastProbe = null;
    var workerHarnessSource = '(' + t08TriageHarness.toString() + ')();\n';

    function normalizeSelection(raw) {
      if (!raw || typeof raw !== 'object') return null;
      if (raw.kind === 'chip' && typeof raw.chipId === 'string' && chipById(raw.chipId)) {
        return { kind: 'chip', chipId: raw.chipId };
      }
      if (raw.kind === 'custom' && typeof raw.text === 'string' && raw.text.length <= 200) {
        if (state.level === 'basic') return null;
        return { kind: 'custom', text: raw.text };
      }
      return null;
    }

    function normalizeCardState(id) {
      var raw = state.cards[id] && typeof state.cards[id] === 'object' ? state.cards[id] : {};
      var verdict = '';
      VERDICT_OPTIONS.forEach(function (opt) { if (opt.value === raw.verdict) verdict = opt.value; });
      var requirement = '';
      REQUIREMENT_OPTIONS.forEach(function (opt) { if (opt.value === raw.requirement) requirement = opt.value; });
      return {
        verdict: verdict,
        requirement: requirement,
        selection: normalizeSelection(raw.selection),
        solved: raw.solved === true,
        acceptedInput: typeof raw.acceptedInput === 'string' ? raw.acceptedInput : null
      };
    }

    root.appendChild(h('style', null, STYLE_TEXT));
    var wrap = h('div', { class: 't08-root' });
    root.appendChild(wrap);

    /* --- Верхняя панель: код, уровень, договор --- */
    var levelBasic = h('input', {
      type: 'radio', name: 't08t-level', value: 'basic', checked: state.level === 'basic'
    });
    var levelAdv = h('input', {
      type: 'radio', name: 't08t-level', value: 'advanced', checked: state.level === 'advanced'
    });
    var levelFieldset = h('fieldset', { class: 't08-level' },
      h('legend', null, 'Уровень сложности'),
      h('label', { class: 't08-radio' }, levelBasic, ' Базовый: чипы входов и краткие пояснения после верного ответа'),
      h('label', { class: 't08-radio' }, levelAdv, ' Усложнение: свой вход, письменный вывод и пояснения только после всех 6 комментариев')
    );

    var codeBlock = h('div', { class: 'grid-2' },
      h('div', { class: 't08-stack' },
        h('h3', null, 'Эталон renderB (только чтение)'),
        h('pre', { class: 't08-pre' }, REFERENCE_RENDER_B)
      ),
      h('div', { class: 't08-stack' },
        h('h3', null, 'Изменение в ветке: renderForPreview'),
        h('pre', { class: 't08-pre' }, RENDER_FOR_PREVIEW_SOURCE)
      )
    );

    var topPanel = h('section', { class: 'panel t08-stack', 'aria-labelledby': 't08t-title' },
      h('h2', { id: 't08t-title' }, 'Триаж комментариев к renderForPreview'),
      h('p', null, 'Изменение добавляет обёртку renderForPreview(text) = renderB(text.trim()) поверх чистого эталона renderB. Шесть комментариев ревью (как будто от коллег и AI-ревьюера) нужно классифицировать: блокер (дефект, есть вход-нарушение), предложение (не блокирует) или неверное утверждение. Для дефекта предъявите исполняемый вход: тренажёр сам вызовет обе функции в Blob-воркере и покажет расхождение.'),
      levelFieldset,
      codeBlock,
      h('div', { class: 'panel t08-stack' },
        h('h3', null, 'Договор R1–R6'),
        h('ul', { class: 't08-hidden-list' },
          h('li', null, h('strong', null, 'R1. '), 'Только строка с точным префиксом "# " превращается в <h1>…</h1>; удаляются ровно два символа префикса.'),
          h('li', null, h('strong', null, 'R2. '), 'Остальные строки превращаются в <p>…</p>; порядок, пробелы и символы сохраняются.'),
          h('li', null, h('strong', null, 'R3. '), 'Поддерживаются LF и CRLF; "" → ""; пустая строка → <p></p>; завершающий перевод строки создаёт последнюю пустую строку.'),
          h('li', null, h('strong', null, 'R4. '), '"&", "<", ">" экранируются и показываются как текст.'),
          h('li', null, h('strong', null, 'R5. '), 'Чистая функция: без хранилища, сети, случайности и побочных эффектов; одинаковый вход → одинаковый результат.'),
          h('li', null, h('strong', null, 'R6. '), 'Нестроковый вход вызывает TypeError; никакого неявного приведения, и renderB(42) не должен возвращать <p>42</p>.')
        )
      )
    );

    /* --- Прогресс и карточки комментариев --- */
    var progressHeading = h('h2', { id: 't08t-progress-title' }, 'Комментарии: разобрано верно 0 из 6');
    var progressBox = h('section', { class: 'panel t08-stack', 'aria-labelledby': 't08t-progress-title' },
      progressHeading,
      h('p', { class: 'small muted' }, 'Сначала решите, что это за комментарий, затем выберите требование. Для блокирующего дефекта нужен вход, на котором renderB и renderForPreview ведут себя по-разному; для неверного утверждения о R6 — вход 42 (оба вызова дают TypeError).')
    );
    wrap.appendChild(topPanel);
    wrap.appendChild(progressBox);

    var cards = [];
    var customWrap = null;

    function currentAllSolved() {
      if (cards.length !== TRIAGE_COMMENTS.length) return false;
      return cards.every(function (card) { return card.answer.solved; });
    }

    function persist() {
      var out = {};
      cards.forEach(function (card) {
        out[card.comment.id] = {
          verdict: card.answer.verdict,
          requirement: card.answer.requirement,
          selection: card.answer.selection,
          solved: card.answer.solved,
          acceptedInput: card.answer.acceptedInput
        };
      });
      state.cards = out;
      api.saveState(state);
    }

    function selectionValue(selection) {
      if (!selection) return '';
      if (selection.kind === 'chip') {
        var chip = chipById(selection.chipId);
        return chip ? chip.value : '';
      }
      return selection.text;
    }

    function selectionLabel(selection) {
      if (!selection) return 'Вход не выбран.';
      if (selection.kind === 'chip') {
        var chip = chipById(selection.chipId);
        return 'Выбран вход: ' + (chip ? chip.label : selection.chipId) + '.';
      }
      return 'Выбран свой вход: ' + JSON.stringify(selection.text) + '.';
    }

    function renderExec(card, res) {
      var box = card.outBox;
      clearNode(box);
      var analysis = analyzeInput(res);
      box.appendChild(h('p', { class: 'small muted' }, 'Вход: ' + res.inputRepr));
      box.appendChild(h('div', { class: 't08-out-row' },
        h('span', { class: 't08-out-label' }, 'renderB(вход)'),
        h('span', { class: 't08-out-value' }, formatAttempt(res.renderB))
      ));
      box.appendChild(h('div', { class: 't08-out-row' },
        h('span', { class: 't08-out-label' }, 'renderForPreview(вход)'),
        h('span', { class: 't08-out-value' }, formatAttempt(res.renderForPreview))
      ));
      var cmp;
      if (analysis.bothTE) {
        cmp = 'Оба вызова выбросили TypeError — для R6 расхождения по типу ошибки нет: R6 требует TypeError, а не <p>42</p> для нестрокового входа.';
      } else if (analysis.differ) {
        cmp = 'Результаты различаются: renderB и renderForPreview ведут себя по-разному.';
      } else {
        cmp = 'Результаты совпадают.';
      }
      box.appendChild(h('p', null, h('strong', null, 'Сравнение: '), cmp));
      var probe = res.probe;
      var clean = probe.storageHits === 0 && probe.networkHits === 0 &&
        probe.randomHits === 0 && probe.dateHits === 0 && probe.deterministic;
      card.probeLine.textContent = 'R5-проба (renderB и renderForPreview на "тест"): обращений к хранилищу ' +
        probe.storageHits + ', к сети ' + probe.networkHits + ', к Math.random/Date.now ' +
        (probe.randomHits + probe.dateHits) + '; два прогона совпали: ' +
        (probe.deterministic ? 'да' : 'нет') + ' → ' + (clean ? 'R5 пройдено.' : 'R5 не пройдено.');
    }

    function computeFor(card, value) {
      var nonce = 't' + (++triageSeq) + '-' + Date.now();
      return api.runWorker(workerHarnessSource, { nonce: nonce, value: value }, 1000).then(function (res) {
        if (!res || res.nonce !== nonce) throw new Error('Некорректный ответ воркера.');
        if (!res.ok) throw new Error(res.error || 'Ошибка вычисления в воркере.');
        lastProbe = res.probe;
        card.answer.lastRes = res;
        renderExec(card, res);
        return res;
      });
    }

    function refreshChipStates(card) {
      card.chipButtons.forEach(function (item) {
        var pressed = !!card.answer.selection && card.answer.selection.kind === 'chip' &&
          card.answer.selection.chipId === item.chip.id;
        item.btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
      });
      card.selectedText.textContent = selectionLabel(card.answer.selection);
    }

    function setCardVisual(card, status) {
      card.commentBox.classList.remove('t08-state-ok', 't08-state-error');
      if (status === 'ok') {
        card.commentBox.classList.add('t08-state-ok');
        card.badge.className = 'badge t08-badge-ok';
        card.badge.textContent = 'решён верно';
      } else if (status === 'error') {
        card.commentBox.classList.add('t08-state-error');
        card.badge.className = 'badge t08-badge-err';
        card.badge.textContent = 'ответ не принят';
      } else {
        card.badge.className = 'badge t08-badge-neutral';
        card.badge.textContent = 'не проверен';
      }
    }

    function refreshCardExplanation(card) {
      var allSolved = currentAllSolved();
      var unlocked = state.level === 'basic' || allSolved;
      if (card.answer.solved && unlocked) {
        card.explainBox.hidden = false;
        clearNode(card.explainBox);
        card.explainBox.appendChild(h('div', { class: 'ok-box' }, card.comment.short));
      } else {
        card.explainBox.hidden = true;
        clearNode(card.explainBox);
      }
    }

    function refreshAllExplanations() {
      cards.forEach(function (card) {
        refreshCardExplanation(card);
        if (card.customBlock) card.customBlock.hidden = state.level !== 'advanced';
      });
      modelPanel.hidden = !currentAllSolved();
      limitPanel.hidden = !currentAllSolved();
      conformCheckWrap.hidden = state.level !== 'advanced';
      updateProgress();
    }

    function updateProgress() {
      var solvedCount = cards.filter(function (card) { return card.answer.solved; }).length;
      progressHeading.textContent = 'Комментарии: разобрано верно ' + solvedCount + ' из ' + cards.length;
    }

    function evaluateComment(comment, verdict, requirement, res) {
      var errors = [];
      if (!verdict) {
        errors.push('Выберите классификацию: блокер, предложение или неверное утверждение.');
      } else if (comment.verdicts.indexOf(verdict) === -1) {
        errors.push(comment.verdictHints[verdict] || 'Классификация выбрана неверно.');
      }
      if (!requirement) {
        errors.push('Выберите ID требования (R1–R6 или «—»).');
      } else if (comment.requirements.indexOf(requirement) === -1) {
        errors.push(comment.reqHint);
      }
      if (comment.needsInput) {
        if (!res) {
          errors.push('Предъявите вход: выберите чип или введите свой вход и вычислите его.');
        } else if (!triageInputOk(comment, analyzeInput(res))) {
          errors.push(comment.inputHint(analyzeInput(res)));
        }
      }
      return errors;
    }

    function markWrong(card, errors) {
      card.answer.solved = false;
      card.answer.acceptedInput = null;
      setCardVisual(card, 'error');
      setFeedback(h, card.feedbackBox, 'error', errors);
      refreshAllExplanations();
      persist();
      api.setResult('Комментарий ' + card.comment.id + ': ответ не принят — ' + errors[0], 'error');
    }

    function markSolved(card, res) {
      card.answer.solved = true;
      card.answer.acceptedInput = res ? res.inputRepr : null;
      setCardVisual(card, 'ok');
      clearNode(card.feedbackBox);
      card.feedbackBox.appendChild(h('div', { class: 'ok-box' }, 'Верно.'));
      refreshAllExplanations();
      persist();
      if (currentAllSolved()) {
        api.setResult('Все 6 комментариев разобраны верно. Заполните ограничение вывода и завершите тренажёр.', 'ok');
      } else {
        api.setResult('Комментарий ' + card.comment.id + ' разобран верно.', 'ok');
      }
    }

    function invalidateCard(card) {
      if (!card.answer.solved) return;
      card.answer.solved = false;
      card.answer.acceptedInput = null;
      setCardVisual(card, 'neutral');
      clearNode(card.feedbackBox);
      refreshAllExplanations();
    }

    function checkCard(card) {
      if (card.busy) return;
      var comment = card.comment;
      var answer = card.answer;
      var early = [];
      if (!answer.verdict) early.push('Выберите классификацию: блокер, предложение или неверное утверждение.');
      if (!answer.requirement) early.push('Выберите ID требования (R1–R6 или «—»).');
      if (comment.needsInput && !answer.selection) {
        early.push('Предъявите вход: выберите чип или введите свой вход и вычислите его.');
      }
      if (early.length) {
        markWrong(card, early);
        return;
      }
      card.busy = true;
      card.checkBtn.disabled = true;
      var value = answer.selection ? selectionValue(answer.selection) : '';
      computeFor(card, value).then(function (res) {
        if (destroyed) return;
        var errors = evaluateComment(comment, answer.verdict, answer.requirement, res);
        if (errors.length) markWrong(card, errors);
        else markSolved(card, res);
      }).catch(function (err) {
        if (destroyed) return;
        var msg = err && err.message ? err.message : String(err);
        var text = /лимит времени|превышен/i.test(msg)
          ? 'Превышен лимит времени воркера: вычисление остановлено.'
          : 'Не удалось выполнить проверку в воркере: ' + msg;
        markWrong(card, [text]);
      }).then(function () {
        card.busy = false;
        card.checkBtn.disabled = false;
      });
    }

    function buildCard(comment) {
      var answer = normalizeCardState(comment.id);
      var card = {
        comment: comment,
        answer: answer,
        busy: false,
        chipButtons: [],
        lastRes: null
      };

      var verdictRadios = VERDICT_OPTIONS.map(function (opt) {
        var radio = h('input', {
          type: 'radio', name: 't08t-verdict-' + comment.id, value: opt.value,
          checked: answer.verdict === opt.value
        });
        radio.addEventListener('change', function () {
          if (!radio.checked) return;
          answer.verdict = opt.value;
          invalidateCard(card);
          persist();
        });
        return h('label', { class: 't08-radio' }, radio, ' ' + opt.label);
      });

      var reqSelect = h('select', { id: 't08t-req-' + comment.id }, REQUIREMENT_OPTIONS.map(function (opt) {
        return h('option', { value: opt.value }, opt.label);
      }));
      reqSelect.value = answer.requirement;
      reqSelect.addEventListener('change', function () {
        answer.requirement = reqSelect.value;
        invalidateCard(card);
        persist();
      });

      var selectedText = h('p', { class: 'small muted t08-selected' }, selectionLabel(answer.selection));
      card.selectedText = selectedText;

      var chipWrap = h('div', { class: 't08-chips', role: 'group', 'aria-label': 'Готовые входы для комментария ' + comment.id });
      CHIPS.forEach(function (chip) {
        var btn = h('button', {
          type: 'button', class: 'btn small-btn t08-chip', 'aria-pressed': 'false', title: 'Вычислить на входе ' + chip.label
        }, chip.label);
        btn.addEventListener('click', function () {
          if (card.busy) return;
          answer.selection = { kind: 'chip', chipId: chip.id };
          refreshChipStates(card);
          if (customWrap) customWrap.hidden = state.level !== 'advanced';
          persist();
          runSelection(card);
        });
        card.chipButtons.push({ chip: chip, btn: btn });
        chipWrap.appendChild(btn);
      });

      var outBox = h('div', { class: 't08-out', 'aria-live': 'polite' },
        h('p', { class: 'small muted' }, 'Выберите вход и нажмите «Вычислить» (или сразу «Проверить комментарий»).')
      );
      card.outBox = outBox;
      var probeLine = h('p', { class: 'small muted' }, 'R5-проба выполняется в воркере при каждом вычислении.');
      card.probeLine = probeLine;

      var customInput = h('input', {
        type: 'text', id: 't08t-custom-' + comment.id, maxlength: '200',
        placeholder: 'Например: А\\n или "  текст  "', autocomplete: 'off'
      });
      if (answer.selection && answer.selection.kind === 'custom') customInput.value = answer.selection.text;
      var customBtn = h('button', { type: 'button', class: 'btn small-btn' }, 'Вычислить своё');
      var applyCustom = function () {
        if (card.busy) return;
        var text = customInput.value;
        if (text.length > 200) {
          setFeedback(h, card.feedbackBox, 'error', 'Свой вход должен быть не длиннее 200 символов.');
          api.setResult('Свой вход должен быть не длиннее 200 символов.', 'error');
          return;
        }
        answer.selection = { kind: 'custom', text: text };
        refreshChipStates(card);
        persist();
        runSelection(card);
      };
      customBtn.addEventListener('click', applyCustom);
      customInput.addEventListener('keydown', function (event) {
        if (event.key === 'Enter') {
          event.preventDefault();
          applyCustom();
        }
      });
      var customBlock = h('div', { class: 't08-custom', hidden: state.level !== 'advanced' },
        h('div', { class: 'field' },
          h('label', { for: 't08t-custom-' + comment.id }, 'Свой вход (обычная строка, символы как есть; без кавычек и без исполнения кода)'),
          customInput
        ),
        customBtn
      );
      card.customInput = customInput;
      card.customBlock = customBlock;

      var checkBtn = h('button', { type: 'button', class: 'btn primary' }, 'Проверить комментарий');
      card.checkBtn = checkBtn;
      checkBtn.addEventListener('click', function () { checkCard(card); });

      var feedbackBox = h('div', { class: 't08-feedback', role: 'status', 'aria-live': 'polite' });
      var explainBox = h('div', { class: 't08-feedback', hidden: true });
      card.feedbackBox = feedbackBox;
      card.explainBox = explainBox;

      var badge = h('span', { class: 'badge t08-badge-neutral' }, 'не проверен');
      card.badge = badge;

      var inputHintText = comment.needsInput
        ? 'Вход-контрпример (обязателен для этого комментария)'
        : 'Вход для проверки (необязателен; R5-проба выполнится в любом случае)';

      var inputBlock = h('div', { class: 't08-stack' },
        h('p', { class: 't08-out-label' }, inputHintText),
        chipWrap,
        customBlock,
        selectedText,
        outBox,
        probeLine
      );

      var commentBox = h('article', {
        class: 't08-comment', id: 't08t-comment-' + comment.id,
        'aria-labelledby': 't08t-head-' + comment.id
      },
        h('div', { class: 't08-comment-head' },
          h('h3', { id: 't08t-head-' + comment.id }, 'Комментарий ' + comment.id + ' из 6'),
          badge
        ),
        h('p', { class: 't08-comment-text' }, comment.text),
        h('fieldset', { class: 't08-level' },
          h('legend', null, 'Классификация комментария'),
          verdictRadios
        ),
        h('div', { class: 'field' },
          h('label', { for: 't08t-req-' + comment.id }, 'ID требования'),
          reqSelect
        ),
        inputBlock,
        h('div', { class: 't08-actions' }, checkBtn),
        feedbackBox,
        explainBox
      );
      card.commentBox = commentBox;

      if (answer.solved) {
        setCardVisual(card, 'ok');
        clearNode(feedbackBox);
        feedbackBox.appendChild(h('div', { class: 'ok-box' }, 'Верно (ответ сохранён).'));
      } else {
        setCardVisual(card, 'neutral');
      }
      refreshChipStates(card);
      return card;
    }

    function runSelection(card) {
      if (card.busy) return;
      card.busy = true;
      card.checkBtn.disabled = true;
      var value = selectionValue(card.answer.selection);
      computeFor(card, value).then(function () {
        if (destroyed) return;
        if (card.answer.solved) {
          /* Ответ уже был принят; новое вычисление лишь показывает результат на новом входе. */
          api.setResult('Вход вычислен. Если меняете доказательство — нажмите «Проверить комментарий» ещё раз.', 'info');
        }
      }).catch(function (err) {
        if (destroyed) return;
        var msg = err && err.message ? err.message : String(err);
        setFeedback(h, card.feedbackBox, 'error', 'Не удалось выполнить вычисление в воркере: ' + msg);
        api.setResult('Не удалось выполнить вычисление в воркере: ' + msg, 'error');
      }).then(function () {
        card.busy = false;
        card.checkBtn.disabled = false;
      });
    }

    /* --- Сборка карточек --- */
    var commentListPanel = h('section', { class: 'panel t08-stack', 'aria-label': 'Комментарии ревью' });
    TRIAGE_COMMENTS.forEach(function (comment) {
      var card = buildCard(comment);
      cards.push(card);
      commentListPanel.appendChild(card.commentBox);
    });
    wrap.appendChild(commentListPanel);

    /* --- Модельный ответ (после решения всех 6) --- */
    var modelRows = [
      ['1', 'Блокер', 'R2', 'любой вход, где renderB(x) ≠ renderForPreview(x); например "  текст  "', 'trim() удаляет крайние пробелы и переводы строк.'],
      ['2', 'Блокер', 'R2 (или R1)', '" # Тема": renderB → <p> # Тема</p>, обёртка → <h1>Тема</h1>', 'Абзац превращается в заголовок — меняется смысл разметки.'],
      ['3', 'Неверное утверждение', 'R6', '42 (или null): оба вызова дают TypeError; renderB(42) не должен возвращать <p>42</p>', 'R6 требует именно TypeError; сообщение и место проверки не меняют факт TypeError.'],
      ['4', 'Предложение (не блокирует)', '—', 'не требуется', 'replace(/^\\s+|\\s+$/g, "") не меняет поведения и не устраняет дефект R2; вкусовое замечание.'],
      ['5', 'Предложение', 'R6 или —', 'не требуется (по желанию 42: оба TypeError)', 'Явная проверка typeof улучшит сообщение, но R6 формально не нарушен.'],
      ['6', 'Неверное утверждение', 'R5', 'не требуется; R5-проба: 0 обращений к хранилищу и сети', 'renderB — чистая функция, обвинение в нарушении R5 ложно.']
    ];
    var modelPanel = h('section', { class: 'panel t08-stack', hidden: true, 'aria-labelledby': 't08t-model-title' },
      h('h2', { id: 't08t-model-title' }, 'Модельный ответ'),
      h('div', { class: 'table-scroll t08-tablewrap', tabindex: '0', role: 'region', 'aria-label': 'Таблица модельного ответа по комментариям' },
        h('table', { class: 'dossier-table t08-results-table' },
          h('caption', null, 'Триаж шести комментариев к renderForPreview'),
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, '№'),
            h('th', { scope: 'col' }, 'Вердикт'),
            h('th', { scope: 'col' }, 'Требование'),
            h('th', { scope: 'col' }, 'Контрпример / проверка'),
            h('th', { scope: 'col' }, 'Почему')
          )),
          h('tbody', null, modelRows.map(function (row) {
            return h('tr', null,
              h('th', { scope: 'row' }, row[0]),
              h('td', null, row[1]),
              h('td', null, row[2]),
              h('td', null, row[3]),
              h('td', null, row[4])
            );
          }))
        )
      ),
      h('p', null, h('strong', null, 'Вывод: '), 'блокирует только потеря пробелов и превращение абзаца в заголовок (R2, при указании R1); R6 на 42 не нарушен — оба вызова дают TypeError; обвинение в нарушении R5 ложно; замечания 4 и 5 — предложения, не блокеры.')
    );
    wrap.appendChild(modelPanel);

    /* --- Ограничение вывода и завершение --- */
    var conclusionArea = h('textarea', {
      id: 't08t-conclusion', rows: '3', maxlength: '600',
      placeholder: 'Например: комментарий 1 — проблема: trim() удаляет пробелы; риск: искажается текст документа; действие: убрать trim() и добавить тест на "  текст  ".'
    }, state.conclusion);
    var conclusionCheck = h('input', {
      type: 'checkbox', id: 't08t-conclusion-check', checked: state.conclusionChecked
    });
    var conformCheckWrap = h('div', { class: 't08-stack', hidden: state.level !== 'advanced' },
      h('div', { class: 'field' },
        h('label', { for: 't08t-conclusion' }, 'Письменный вывод по одному из дефектов (проблема → риск → действие, не короче 20 символов)'),
        conclusionArea
      ),
      h('label', { class: 't08-check', for: 't08t-conclusion-check' }, conclusionCheck,
        h('span', null, 'Самопроверка: в выводе названы проблема, риск и действие (смысл текста проверяет преподаватель или пара, а не регулярное выражение).'))
    );
    conclusionArea.addEventListener('input', function () {
      state.conclusion = conclusionArea.value;
      persist();
    });
    conclusionCheck.addEventListener('change', function () {
      state.conclusionChecked = conclusionCheck.checked;
      persist();
    });

    var limitationArea = h('textarea', {
      id: 't08t-limitation', rows: '3', maxlength: '600',
      placeholder: 'Например: проверены только текстовые входы renderForPreview; вставка в атрибуты HTML, полный Markdown и производительность не проверялись.'
    }, state.limitation);
    limitationArea.addEventListener('input', function () {
      state.limitation = limitationArea.value;
      persist();
    });
    var decisionSelect = makeDecisionSelect(h, 't08t-decision', state.decision);
    decisionSelect.addEventListener('change', function () {
      state.decision = decisionSelect.value;
      persist();
    });
    var finishBtn = h('button', { type: 'button', class: 'btn primary', id: 't08t-finish' }, 'Завершить тренажёр');
    var limitMsg = h('div', { class: 't08-feedback', role: 'status', 'aria-live': 'polite' });
    var limitPanel = h('section', { class: 'panel t08-stack', id: 't08t-limit', hidden: true, 'aria-labelledby': 't08t-limit-title' },
      h('h2', { id: 't08t-limit-title', tabindex: '-1' }, 'Ограничение вывода и завершение'),
      h('p', null, 'Все 6 комментариев разобраны верно. Зафиксируйте ограничение вывода: что этот триаж и прогон не доказывают.'),
      conformCheckWrap,
      h('div', { class: 'field' },
        h('label', { for: 't08t-limitation' }, 'Ограничение вывода (не короче 8 символов)'),
        limitationArea
      ),
      h('div', { class: 'field' },
        h('label', { for: 't08t-decision' }, 'Решение по этому свидетельству'),
        decisionSelect
      ),
      h('div', { class: 't08-actions' }, finishBtn),
      limitMsg
    );
    wrap.appendChild(limitPanel);

    /* --- Уровень, завершение --- */
    function onLevelChange(next) {
      if (state.level === next) return;
      state.level = next;
      if (next === 'basic') {
        cards.forEach(function (card) {
          if (card.answer.selection && card.answer.selection.kind === 'custom') {
            card.answer.selection = null;
            refreshChipStates(card);
          }
        });
      }
      persist();
      refreshAllExplanations();
    }
    levelBasic.addEventListener('change', function () { if (levelBasic.checked) onLevelChange('basic'); });
    levelAdv.addEventListener('change', function () { if (levelAdv.checked) onLevelChange('advanced'); });

    function finishTriage() {
      if (!currentAllSolved()) {
        setFeedback(h, limitMsg, 'error', 'Сначала разберите все 6 комментариев.');
        api.setResult('Сначала разберите все 6 комментариев.', 'error');
        return;
      }
      if (state.level === 'advanced') {
        var conclusion = conclusionArea.value.trim();
        if (conclusion.length < 20) {
          setFeedback(h, limitMsg, 'error', 'Письменный вывод по дефекту должен быть не короче 20 символов: проблема → риск → действие.');
          api.setResult('Письменный вывод по дефекту должен быть не короче 20 символов.', 'error');
          conclusionArea.focus();
          return;
        }
        if (!conclusionCheck.checked) {
          setFeedback(h, limitMsg, 'error', 'Отметьте пункт самопроверки письменного вывода.');
          api.setResult('Отметьте пункт самопроверки письменного вывода.', 'error');
          conclusionCheck.focus();
          return;
        }
      }
      var limitation = limitationArea.value.trim();
      if (limitation.length < 8) {
        setFeedback(h, limitMsg, 'error', 'Ограничение вывода должно содержать не меньше 8 символов: что этот триаж не доказывает.');
        api.setResult('Ограничение вывода должно содержать не меньше 8 символов.', 'error');
        limitationArea.focus();
        return;
      }
      if (completed) {
        setFeedback(h, limitMsg, 'info', 'Результат уже передан в досье в этой сессии.');
        return;
      }
      completed = true;
      state.limitation = limitationArea.value;
      state.conclusion = conclusionArea.value;
      state.conclusionChecked = conclusionCheck.checked;
      state.decision = decisionSelect.value;
      persist();
      var details = cards.map(function (card) {
        return {
          id: card.comment.id,
          verdict: card.answer.verdict,
          requirement: card.answer.requirement,
          input: card.answer.acceptedInput
        };
      });
      var entry = {
        type: 'finding',
        method: 'code-review',
        requirementOrRisk: {
          text: 'Замечания к renderForPreview(text) = renderB(text.trim()) классифицированы по R1–R6 и подтверждены исполняемым контрпримером',
          refs: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6']
        },
        expected: '6 комментариев ревью классифицированы как блокер, предложение или неверное утверждение; для блокеров указано требование и вход, на котором renderB и renderForPreview расходятся; R6 на 42 — оба вызова дают TypeError; R5-проба renderB — 0 обращений.',
        observed: 'Разобрано 6/6 комментариев: блокеров — 2 (потеря пробелов и превращение абзаца в заголовок), предложений — 2, неверных утверждений — 2; контрпримеры подтверждены запуском renderB и renderForPreview в воркере; на 42 оба вызова дают TypeError; R5-проба — 0 обращений.',
        conditions: { version: CONDITIONS_VERSION, env: CONDITIONS_ENV },
        status: 'passed',
        decision: decisionSelect.value,
        limitation: limitation,
        provenance: 'own'
      };
      var autoChecks = {
        level: state.level,
        solved: 6,
        total: 6,
        comments: details,
        writtenConclusion: state.level === 'advanced' ? conclusionArea.value.trim() : null,
        r5Probe: lastProbe,
        hintsUsed: typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0
      };
      api.complete({
        summary: 'Докажи замечание: 6/6 комментариев к renderForPreview разобраны верно',
        detail: 'Уровень: ' + (state.level === 'advanced' ? 'усложнение' : 'базовый') + '; контрпримеры проверены исполнением в Blob-воркере.',
        entry: entry,
        autoChecks: autoChecks
      });
      api.setResult('Тренажёр завершён: результат передан в досье. Проверьте ограничение и сохраните запись в панели ниже.', 'ok');
      setFeedback(h, limitMsg, 'ok', 'Результат передан в досье. Заполните и сохраните запись в панели «Результат принят» ниже.');
    }
    finishBtn.addEventListener('click', finishTriage);

    /* --- Начальная отрисовка --- */
    refreshAllExplanations();
    cards.forEach(function (card) {
      refreshCardExplanation(card);
    });

    return function cleanup() { destroyed = true; };
  }

  /* ---------- Тестовые хуки (только при явном флаге; в продакшене не создаются) ---------- */

  if (typeof window !== 'undefined' && window.__T08_ENABLE_TEST_HOOKS__) {
    window.__t08TestHooks = {
      contractHarness: t08ContractHarness,
      triageHarness: t08TriageHarness,
      contractStarter: CONTRACT_STARTER,
      contractPatches: CONTRACT_PATCHES,
      referenceRenderB: REFERENCE_RENDER_B,
      chips: CHIPS,
      comments: TRIAGE_COMMENTS,
      analyzeInput: analyzeInput,
      triageInputOk: triageInputOk
    };
  }

  /* ---------- Регистрация занятия ---------- */

  Q.registerLesson({
    id: 't08',
    number: 8,
    slug: 'code-quality-before-launch',
    title: 'Качество кода до запуска',
    summary: 'Договор R1–R6 для render(text): починка функции под исполняемые тесты в изолированном воркере и триаж комментариев ревью к renderForPreview с исполняемыми контрпримерами.',
    minutes: 80,
    source: 'Занятие-09.md §6.1–6.2 (перенесено в занятие 8 по плану А); сверка 31.12.2026',
    trainers: [
      {
        id: 't08-contract',
        kind: 'flagship',
        minutes: 13,
        title: 'Полигон контракта R1–R6: почини render и докажи',
        goal: 'Починить render(text) так, чтобы она посимвольно совпадала с эталоном renderB на открытых и скрытых входах R1–R6, выдержала проверку чистоты R5 и объяснила ограничение прогона.',
        keywords: 'render, renderB, R1–R6, контракт, Blob Worker, TypeError, экранирование, CRLF, чистота, тесты, песочница',
        context: [
          'Ты — автор изменения в движке курсов «Конспект → HTML-презентация». В ветке — функция render(text), которую предложил AI-ассистент: на демонстрации «# Качество ПО» превращается в заголовок, но перед ревью нужен протокол проверок по договору R1–R6.',
          'renderB — чистое преобразование обычного текста в HTML-фрагмент по правилам R1–R6; в реальном konspekt-app она лежит в lib/renderB.js и используется сборщиком для текстовых сегментов (разделители слайдов, код и квизы добавляет builder.js).',
          'Если вы пропустили прошлое занятие: договор R1–R6 всегда перед глазами, в стартовом коде уже есть рабочий каркас на JavaScript — читайте требования и правьте по одному правилу.'
        ],
        theory: [
          { title: 'R1 — заголовок', text: 'Только строка с точным началом "# " (решётка и пробел) превращается в <h1>…</h1>; удаляются ровно два символа префикса, остальное (включая пробелы) сохраняется.' },
          { title: 'R2 — абзацы', text: 'Все остальные строки превращаются в <p>…</p>; порядок строк, пробелы и символы сохраняются, trim() запрещён.' },
          { title: 'R3 — переводы строк и пустой документ', text: 'Поддерживаются LF и CRLF (делитель /\\r\\n|\\n/); одиночный \\r не делитель; "" даёт ""; пустая строка даёт <p></p>; завершающий перевод строки создаёт последнюю пустую строку; "\\n" даёт два <p></p>.' },
          { title: 'R4 — экранирование', text: '"&", "<", ">" показываются как текст: & → &amp;, < → &lt;, > → &gt;. "&" заменяется первой, иначе &lt; превратится в &amp;lt;.' },
          { title: 'R5 — чистота', text: 'Никаких обращений к хранилищу, сети, Math.random, Date.now и побочных эффектов; одинаковый вход даёт одинаковый результат.' },
          { title: 'R6 — тип входа', text: 'Нестроковый вход (42, null, undefined, {}, [], new String("x")) вызывает TypeError; никакого неявного приведения и никакого <p>42</p>.' },
          { title: 'Шпаргалка JS', text: 'typeof x === "string"; text.split(/\\r?\\n/); lines.map(function (line) { ... }); line.startsWith("# "); line.slice(2); .replace(/&/g, "&amp;"); .join("\\n").' },
          { title: 'Как читать отчёт', text: 'Таблица показывает вход, ожидание renderB и факт render. Правило R1–R6 сдано, только если прошли все его входы, а R5-проба чистая и два прогона совпали.' }
        ],
        hints: [
          'Сверьте каждое правило R1–R6 с кодом: где проверяется тип входа, где режутся строки и в каком порядке экранируются &, <, >?',
          'R1: заголовок — только строка с точным началом "# " (решётка и пробел). Проверяйте префикс до slice и удаляйте ровно два символа.',
          'R2/R3: trim() и split("\\n") меняют вход. Пробелы и завершающий перевод строки — часть документа; CRLF делится как один разделитель.',
          'R4: & экранируется первым, иначе собственные &lt; и &gt; превратятся в &amp;lt;. R5: код должен быть чистым — без хранилища, сети, Math.random и Date.now.'
        ],
        source: 'Занятие-09.md §6.1; konspekt-app/lib/renderB.js; сверка 31.12.2026',
        modelNote: 'Учебная модель: в воркере заморожена копия эталона konspekt-app/lib/renderB.js и фиксированный набор из 27 входов; исполнение локальное, сеть и хранилище в воркере отключены. Это не живой замер сервера.',
        mount: mountContract
      },
      {
        id: 't08-comment-triage',
        kind: 'short',
        minutes: 6,
        title: 'Докажи замечание: триаж комментариев к renderForPreview',
        goal: 'Классифицировать 6 комментариев ревью к renderForPreview = renderB(text.trim()) как блокер, предложение или неверное утверждение, выбрать ID требования и подтвердить вывод исполняемым входом.',
        keywords: 'ревью, код-ревью, renderForPreview, renderB, R1–R6, контрпример, триаж, R6, R5, TypeError, Blob Worker',
        context: [
          'В ветке появилась обёртка renderForPreview(text) = renderB(text.trim()) поверх чистого эталона renderB. На слайде занятия голосование «Блокирует / Не блокирует» не давало правильного ответа и обоснования — здесь каждый вердикт проверяется запуском обеих функций.',
          'Комментарии ревью — гипотезы, а не оракул: среди них есть настоящие дефекты, стилевые предложения и ложные утверждения (в том числе про R6 на 42 и про R5).',
          'Договор R1–R6 всегда на экране. Если вы не знаете, с чего начать: дефект = есть вход, на котором результат расходится с требованием; если такого входа нет — это не дефект, а предложение или неверное утверждение.'
        ],
        theory: [
          { title: 'R1–R4 кратко', text: 'R1 — только точный префикс "# " даёт <h1>; R2 — остальные строки <p>, пробелы и порядок сохраняются; R3 — LF/CRLF, "" → "", пустая строка → <p></p>; R4 — &, <, > экранируются.' },
          { title: 'R5 — чистота', text: 'renderB не читает и не пишет в хранилище, не обращается к сети и случайности. R5-проба в воркере считает такие обращения и повторяет прогон дважды.' },
          { title: 'R6 — нестроковый вход', text: 'По R6 нестроковый вход обязан вызвать TypeError. renderB(42), renderB(null) и renderForPreview(42) выбрасывают TypeError; renderB(42) не должен возвращать <p>42</p>.' },
          { title: 'Три вердикта', text: 'Блокер — есть вход, на котором поведение расходится с договором. Предложение — улучшение, которое не блокирует изменение (например, явная проверка типа ради понятного сообщения). Неверное утверждение — фактическая ошибка в описании поведения или требования.' },
          { title: 'renderForPreview', text: 'function renderForPreview(text) { const prepared = text.trim(); return renderB(prepared); } — trim() до вызова renderB меняет пробелы, переводы строк и классификацию строк, но TypeError для 42 возникает и там, и там.' }
        ],
        hints: [
          'Дефект — это поведение, которое расходится с договором R1–R6 на конкретном входе. Если расхождения нет или оба вызова дают TypeError — это не блокирующий дефект.',
          'R6 требует именно TypeError для нестрокового входа; сообщение об ошибке может отличаться. Проверьте 42 и null.',
          'renderB — чистая функция: она не читает и не пишет в хранилище. R5-проба показывает 0 обращений.',
          'Для комментария 2 нужен вход, на котором renderB возвращает <p>…</p>, а renderForPreview — <h1>…</h1>.'
        ],
        source: 'Занятие-09.md §6.2; konspekt-app/lib/renderB.js; сверка 31.12.2026',
        modelNote: 'Учебная модель: renderB и renderForPreview заморожены в harness воркера и исполняются локально; сеть и хранилище в воркере отключены. Это не живой замер сервера.',
        mount: mountTriage
      }
    ]
  });
})();
