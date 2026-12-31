/* Занятие 10 (план А; бывшее занятие 11). Автотесты: уровни, изоляция, мутанты.
 * Классический скрипт без сборки, сети и eval: работает по HTTP и file://.
 * t10-mutants: эталон renderB и 6 учебных мутантов исполняются фиксированным кодом
 *   в Blob Worker через api.runWorker; при недоступности Worker — синхронный fallback.
 * t10-flaky-lab: детерминированная учебная модель 20 прогонов × 3 теста (seed 11). */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  var SOURCE = 'Занятие-11.md §6.1–6.2 (перенесено в занятие 10 по плану А); сверка 31.12.2026';

  /* ---------- Общие помощники ---------- */

  function safeJson(value) {
    try {
      var out = JSON.stringify(value);
      return out === undefined ? 'undefined' : out;
    } catch (err) {
      return String(value);
    }
  }

  function shorten(text, max) {
    var s = String(text);
    return s.length > max ? s.slice(0, max - 1) + '…' : s;
  }

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function fillFeedback(container, kind, children) {
    clearNode(container);
    container.appendChild(hBox(container, kind, children));
  }

  function hBox(container, kind, children) {
    var doc = container.ownerDocument || document;
    var box = doc.createElement('div');
    box.className = kind + '-box';
    var list = Array.isArray(children) ? children : [children];
    for (var i = 0; i < list.length; i++) {
      var child = list[i];
      if (child === null || child === undefined) continue;
      if (typeof child === 'string') box.appendChild(doc.createTextNode(child));
      else box.appendChild(child);
    }
    return box;
  }

  /* Собственный декодер \n, \r\n, \r и \\ — без eval и без интерпретатора JS. */
  function decodeEscapes(raw) {
    var s = typeof raw === 'string' ? raw : '';
    var out = '';
    for (var i = 0; i < s.length; i++) {
      var ch = s.charAt(i);
      if (ch === '\\' && i + 1 < s.length) {
        var next = s.charAt(i + 1);
        if (next === 'n') { out += '\n'; i += 1; continue; }
        if (next === 'r') {
          if (s.charAt(i + 2) === '\\' && s.charAt(i + 3) === 'n') { out += '\r\n'; i += 3; continue; }
          out += '\r'; i += 1; continue;
        }
        if (next === '\\') { out += '\\'; i += 1; continue; }
      }
      out += ch;
    }
    return out;
  }

  function levelRank(level) {
    if (level === 'advanced') return 2;
    if (level === 'basic') return 1;
    return 0;
  }

  function jsTypeRu(value) {
    if (value === null) return 'null';
    if (Array.isArray(value)) return 'массив';
    var t = typeof value;
    if (t === 'number') return 'число';
    if (t === 'boolean') return 'логическое';
    if (t === 'object') return 'объект';
    return t;
  }

  /* ---------- Стили (один <style> в root, все классы с префиксом .t10-) ---------- */

  var T10_CSS = [
    '.t10-root { display: flex; flex-direction: column; gap: 14px; min-width: 0; }',
    '.t10-root > .panel { padding: 16px; }',
    '.t10-root .t10-section { display: flex; flex-direction: column; gap: 10px; min-width: 0; }',
    '.t10-root .t10-section > * { margin-top: 0; margin-bottom: 0; }',
    '.t10-root h2 { margin: 0; font-size: 1.2rem; line-height: 1.3; }',
    '.t10-root h3 { margin: 0; font-size: 1.02rem; line-height: 1.35; }',
    '.t10-root p { margin: 0; }',
    '.t10-headline { display: flex; flex-wrap: wrap; align-items: baseline; justify-content: space-between; gap: 6px 12px; min-width: 0; }',
    '.t10-headline h2 { margin: 0; }',
    '.t10-headline p { margin: 0; }',
    '.t10-rules { list-style: none; margin: 0; padding: 0; display: grid; gap: 6px; }',
    '.trainer-workspace .t10-rules { margin: 0; padding-left: 0; }',
    '.t10-rules li { margin: 0; padding: 7px 10px; border-left: 3px solid var(--accent-border); border-radius: 6px; background: var(--panel-alt); font-size: 0.9rem; line-height: 1.45; overflow-wrap: anywhere; }',
    '.t10-rules strong { font-family: var(--mono); }',
    '.t10-code { font-family: var(--mono); font-size: 0.85em; overflow-wrap: anywhere; word-break: break-word; }',
    '.t10-preview { margin: 0; padding: 8px 10px; border: 1px dashed var(--border-strong); border-radius: 8px; background: var(--panel-alt); font-size: 0.88rem; overflow-wrap: anywhere; }',
    '.t10-preview.t10-over { border-color: var(--warn-border); background: var(--warn-bg); color: var(--warn); font-weight: 600; }',
    '.t10-choice-row { display: flex; flex-wrap: wrap; align-items: center; gap: 0 14px; }',
    '.t10-choice-row .check-label { min-height: 40px; }',
    '.t10-label { display: block; font-size: 0.92rem; font-weight: 600; }',
    '.t10-builder { display: flex; flex-direction: column; gap: 12px; min-width: 0; }',
    '.t10-builder .grid-2 { align-items: start; }',
    '.t10-feedback:empty { display: none; }',
    '.t10-feedback > * { margin: 0; }',
    '.t10-feedback p { margin: 0 0 6px; }',
    '.t10-feedback p:last-child { margin-bottom: 0; }',
    '.t10-feedback ul { margin: 4px 0 0; padding-left: 20px; }',
    '.t10-feedback li { margin-bottom: 4px; }',
    '.t10-fieldset { margin: 0; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); min-width: 0; }',
    '.t10-fieldset legend { padding: 0 6px; font-size: 0.92rem; font-weight: 700; }',
    '.t10-toggle { display: flex; align-items: flex-start; gap: 8px; min-height: 44px; padding: 4px 2px; cursor: pointer; font-size: 0.93rem; line-height: 1.4; }',
    '.t10-toggle input { margin-top: 3px; flex: 0 0 auto; }',
    '.t10-toggles { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 0 16px; }',
    '.t10-order { display: flex; flex-wrap: wrap; gap: 0 16px; }',
    '.t10-stats { display: grid; grid-template-columns: repeat(auto-fit, minmax(130px, 1fr)); gap: 8px; }',
    '.t10-stat { display: flex; flex-direction: column; gap: 2px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); min-width: 0; }',
    '.t10-stat strong { font-size: 1.3rem; line-height: 1.2; }',
    '.t10-stat span { font-size: 0.82rem; line-height: 1.3; color: var(--muted); }',
    '.t10-stat-ok strong { color: var(--ok); }',
    '.t10-stat-bad strong { color: var(--err); }',
    '.t10-table { min-width: 720px; }',
    '.t10-table-set { min-width: 720px; }',
    '.t10-table-results { min-width: 900px; }',
    '.t10-table-mutants { min-width: 780px; }',
    '.t10-table td, .t10-table th { vertical-align: top; }',
    '.t10-row-bad { background: #fff7f5; }',
    '.t10-cell-bad { color: var(--err); font-weight: 600; }',
    '.t10-note-warn { color: var(--warn); font-weight: 600; }',
    '.t10-actions { display: flex; flex-wrap: wrap; align-items: center; gap: 10px; }',
    '.t10-empty { margin: 0; }',
    '.t10-headcards { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }',
    '.t10-headcard { display: flex; flex-direction: column; gap: 4px; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); min-width: 0; }',
    '.t10-headcard-top { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; }',
    '.t10-headcard p { margin: 0; overflow-wrap: anywhere; }',
    '.t10-pill { display: inline-flex; align-items: center; gap: 4px; padding: 2px 8px; border: 1px solid transparent; border-radius: 999px; font-size: 0.78rem; font-weight: 700; line-height: 1.4; }',
    '.t10-pill-ok { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok); }',
    '.t10-pill-fail { background: var(--err-bg); border-color: var(--err-border); color: var(--err); }',
    '.t10-testgrid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }',
    '.t10-testdef { padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); min-width: 0; }',
    '.t10-testdef h3 { margin: 0 0 4px; font-size: 0.95rem; }',
    '.t10-testdef p { margin: 0; }',
    '.t10-heat-table { min-width: 1040px; }',
    '.t10-heat-table th, .t10-heat-table td { padding: 5px 4px; text-align: center; vertical-align: middle; }',
    '.t10-heat-table tbody th { text-align: left; white-space: nowrap; }',
    '.t10-heat-table thead th { white-space: nowrap; font-size: 0.74rem; }',
    '.t10-cell { display: inline-flex; flex-direction: column; align-items: center; justify-content: center; width: 44px; min-height: 42px; padding: 2px 0; border: 1px solid transparent; border-radius: 6px; font-size: 0.95rem; font-weight: 700; line-height: 1.05; }',
    '.trainer-workspace button.t10-cell { width: 44px; min-height: 42px; padding: 2px 0; border-radius: 6px; font-size: 0.95rem; }',
    '.t10-cell-pass { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok); }',
    '.t10-cell-fail { background: var(--err-bg); border-color: var(--err-border); color: var(--err); }',
    '.trainer-workspace button.t10-cell-fail { background: var(--err-bg); border-color: var(--err-border); color: var(--err); }',
    '.trainer-workspace button.t10-cell-fail:hover { background: #fbdcd8; border-color: var(--err); }',
    '.t10-cell-flaky { border-style: dashed; }',
    '.t10-flaky-tag { display: flex; flex-direction: column; align-items: center; margin-top: 1px; font-size: 0.52rem; font-weight: 700; line-height: 1.05; letter-spacing: 0; white-space: nowrap; }',
    'button.t10-cell-fail[aria-pressed="true"] { outline: 3px solid var(--focus); outline-offset: 1px; }',
    '.t10-heat-legend { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 14px; font-size: 0.85rem; color: var(--text-soft); }',
    '.t10-legend-item { display: inline-flex; align-items: center; gap: 6px; }',
    '.t10-legend-cell { display: inline-flex; align-items: center; justify-content: center; width: 24px; height: 24px; border: 1px solid transparent; border-radius: 5px; font-size: 0.8rem; font-weight: 700; flex: 0 0 auto; }',
    '.t10-legend-pass { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok); }',
    '.t10-legend-fail { background: var(--err-bg); border-color: var(--err-border); color: var(--err); }',
    '.t10-legend-flaky { background: var(--err-bg); border: 1px dashed var(--err-border); color: var(--err); }',
    '.t10-record { padding: 12px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); min-width: 0; }',
    '.t10-record h3 { margin: 0 0 6px; }',
    '.t10-record-hint { margin: 0; }',
    '.t10-dl { display: grid; grid-template-columns: minmax(96px, 170px) minmax(0, 1fr); gap: 6px 12px; margin: 8px 0 0; }',
    '.t10-dl dt { font-weight: 700; }',
    '.t10-dl dd { margin: 0; overflow-wrap: anywhere; }',
    '.t10-diag-grid { display: grid; grid-template-columns: repeat(3, minmax(0, 1fr)); gap: 10px; }',
    '.t10-diag-card { display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); min-width: 0; }',
    '.t10-diag-card .field { gap: 4px; }',
    '.t10-diag-card .t10-toggle { min-height: 40px; padding-top: 6px; border-top: 1px dashed var(--border); }',
    '.t10-quarantine { display: flex; flex-direction: column; gap: 10px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); min-width: 0; }',
    '.t10-quarantine .grid-2 { gap: 10px; }',
    '.t10-span-2 { grid-column: 1 / -1; }',
    '.t10-date { width: 100%; max-width: 100%; min-height: 44px; padding: 9px 12px; border: 1px solid var(--border-strong); border-radius: 10px; background: #ffffff; color: var(--text); font: inherit; line-height: 1.4; }',
    '.t10-check-list { display: flex; flex-direction: column; gap: 0; }',
    '.t10-model-banner { margin: 0; }',
    '@media (max-width: 900px) { .t10-diag-grid, .t10-headcards, .t10-testgrid { grid-template-columns: minmax(0, 1fr); } }',
    '@media (max-width: 760px) { .t10-root > .panel { padding: 12px; } .t10-toggles { grid-template-columns: minmax(0, 1fr); } }',
    '@media (max-width: 560px) { .t10-dl { grid-template-columns: minmax(0, 1fr); gap: 2px; } .t10-dl dd { margin-bottom: 8px; } }'
  ].join('\n');

  /* =====================================================================
   * Общая исполняемая модель renderB: эталон и 6 учебных мутантов (§6.1).
   * computeModel самодостаточна: её исходник целиком помещается в Blob Worker,
   * а при недоступности Worker она же вызывается синхронно на главной странице.
   * ===================================================================== */

  function computeModel(message) {
    'use strict';

    function describeType(value) {
      if (value === null) return 'null';
      if (Array.isArray(value)) return 'array';
      return typeof value;
    }

    function typeError(value) {
      return new TypeError('renderB: вход должен быть строкой, получено: ' + describeType(value));
    }

    function escapeFull(s) {
      return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    }

    function escapeAmp(s) {
      return s.replace(/&/g, '&amp;');
    }

    // Эталон: копия konspekt-app/lib/renderB.js (R1–R6).
    function refRender(text) {
      if (typeof text !== 'string') throw typeError(text);
      if (text === '') return '';
      var lines = text.split(/\r\n|\n/);
      var out = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line.startsWith('# ')) out.push('<h1>' + escapeFull(line.slice(2)) + '</h1>');
        else out.push('<p>' + escapeFull(line) + '</p>');
      }
      return out.join('\n');
    }

    // M1: предикат startsWith('# ') заменён на startsWith('#'); slice(2) не изменён.
    function m1Render(text) {
      if (typeof text !== 'string') throw typeError(text);
      if (text === '') return '';
      var lines = text.split(/\r\n|\n/);
      var out = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line.startsWith('#')) out.push('<h1>' + escapeFull(line.slice(2)) + '</h1>');
        else out.push('<p>' + escapeFull(line) + '</p>');
      }
      return out.join('\n');
    }

    // M2: split(/\r\n|\n/) заменён на split('\n').
    function m2Render(text) {
      if (typeof text !== 'string') throw typeError(text);
      if (text === '') return '';
      var lines = text.split('\n');
      var out = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line.startsWith('# ')) out.push('<h1>' + escapeFull(line.slice(2)) + '</h1>');
        else out.push('<p>' + escapeFull(line) + '</p>');
      }
      return out.join('\n');
    }

    // M3: из escapeHtml убраны замены '<' и '>'; '&' экранируется по-прежнему.
    function m3Render(text) {
      if (typeof text !== 'string') throw typeError(text);
      if (text === '') return '';
      var lines = text.split(/\r\n|\n/);
      var out = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line.startsWith('# ')) out.push('<h1>' + escapeAmp(line.slice(2)) + '</h1>');
        else out.push('<p>' + escapeAmp(line) + '</p>');
      }
      return out.join('\n');
    }

    // M4: в абзаце escapeHtml(line.trim()) вместо escapeHtml(line).
    function m4Render(text) {
      if (typeof text !== 'string') throw typeError(text);
      if (text === '') return '';
      var lines = text.split(/\r\n|\n/);
      var out = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line.startsWith('# ')) out.push('<h1>' + escapeFull(line.slice(2)) + '</h1>');
        else out.push('<p>' + escapeFull(line.trim()) + '</p>');
      }
      return out.join('\n');
    }

    // M5: для text === '' возвращается '<p></p>' вместо ''.
    function m5Render(text) {
      if (typeof text !== 'string') throw typeError(text);
      if (text === '') return '<p></p>';
      var lines = text.split(/\r\n|\n/);
      var out = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line.startsWith('# ')) out.push('<h1>' + escapeFull(line.slice(2)) + '</h1>');
        else out.push('<p>' + escapeFull(line) + '</p>');
      }
      return out.join('\n');
    }

    // M6: нестроковый вход приводится String(text) вместо TypeError.
    function m6Render(text) {
      var s = typeof text === 'string' ? text : String(text);
      if (s === '') return '';
      var lines = s.split(/\r\n|\n/);
      var out = [];
      for (var i = 0; i < lines.length; i++) {
        var line = lines[i];
        if (line.startsWith('# ')) out.push('<h1>' + escapeFull(line.slice(2)) + '</h1>');
        else out.push('<p>' + escapeFull(line) + '</p>');
      }
      return out.join('\n');
    }

    function capture(fn, input) {
      try {
        return { threw: false, value: String(fn(input)), errorName: '', errorMessage: '' };
      } catch (err) {
        return {
          threw: true,
          value: null,
          errorName: (err && err.name) ? String(err.name) : 'Error',
          errorMessage: (err && err.message) ? String(err.message) : String(err)
        };
      }
    }

    var variants = [
      { id: 'M1', fn: m1Render },
      { id: 'M2', fn: m2Render },
      { id: 'M3', fn: m3Render },
      { id: 'M4', fn: m4Render },
      { id: 'M5', fn: m5Render },
      { id: 'M6', fn: m6Render }
    ];

    var checks = (message && Array.isArray(message.checks)) ? message.checks : [];
    var results = [];

    for (var c = 0; c < checks.length; c++) {
      var check = checks[c] || {};
      var type = check.type === 'throws' ? 'throws' : 'equal';
      var expectedError = 'TypeError';
      var expected = type === 'equal' ? String(check.expected === undefined || check.expected === null ? '' : check.expected) : null;
      var input = check.input;
      var refBeh = capture(refRender, input);
      var refPass;
      if (type === 'throws') refPass = refBeh.threw && refBeh.errorName === expectedError;
      else refPass = !refBeh.threw && refBeh.value === expected;

      var explanation = '';
      if (!refPass) {
        if (type === 'throws') {
          explanation = refBeh.threw
            ? 'Эталон бросил ' + refBeh.errorName + ' вместо ' + expectedError + '.'
            : 'Эталон не бросил исключение, а вернул ' + JSON.stringify(refBeh.value) + ' — ожидался ' + expectedError + '.';
        } else if (refBeh.threw) {
          explanation = 'Эталон бросил ' + refBeh.errorName + ': ' + refBeh.errorMessage;
        } else {
          explanation = 'Эталон вернул ' + JSON.stringify(refBeh.value) + ', а ожидалось ' + JSON.stringify(expected) + '.';
        }
      }

      var mutants = [];
      for (var m = 0; m < variants.length; m++) {
        var beh = capture(variants[m].fn, input);
        var differs;
        if (type === 'throws') differs = !(beh.threw && beh.errorName === expectedError);
        else differs = beh.threw || beh.value !== refBeh.value;
        mutants.push({
          id: variants[m].id,
          killed: refPass && differs,
          differs: differs,
          threw: beh.threw,
          errorName: beh.errorName,
          errorMessage: beh.errorMessage,
          value: beh.value
        });
      }

      results.push({
        id: String(check.id || ('T' + (c + 1))),
        type: type,
        input: input,
        expected: expected,
        errorName: type === 'throws' ? expectedError : null,
        refPass: refPass,
        ref: refBeh,
        explanation: explanation,
        mutants: mutants
      });
    }

    return { results: results };
  }

  // Эталон и мутанты фиксированы в исходнике воркера; сообщение — только данные проверок.
  var WORKER_SOURCE = "'use strict';\nvar computeModel = " + computeModel.toString() +
    ";\nself.onmessage = function (event) {\n  self.postMessage(computeModel(event.data));\n};\n";

  /* =====================================================================
   * t10-mutants: справочники и чистые помощники
   * ===================================================================== */

  var RULES = {
    R1: 'заголовок: только строка с точным началом «# » (решётка и пробел) даёт <h1>; удаляется только префикс.',
    R2: 'абзац: остальные строки дают <p>; порядок строк, пробелы и символы сохраняются.',
    R3: 'переводы строк: поддерживаются LF и CRLF; пустой документ даёт "", пустая строка внутри — <p></p>.',
    R4: 'экранирование: &, < и > остаются текстом (&amp;, &lt;, &gt;), а не разметкой.',
    R5: 'чистая функция: одинаковый вход даёт одинаковый результат, побочных эффектов нет.',
    R6: 'нестроковый вход вызывает TypeError без неявного приведения.'
  };
  var RULE_OPTIONS = {
    R1: 'R1 — заголовок «# »',
    R2: 'R2 — абзац, пробелы и символы',
    R3: 'R3 — LF/CRLF, пустой вход',
    R4: 'R4 — экранирование &, <, >',
    R5: 'R5 — чистая функция',
    R6: 'R6 — нестроковый вход → TypeError'
  };
  var MUTANT_IDS = ['M1', 'M2', 'M3', 'M4', 'M5', 'M6'];
  var MUTANTS = [
    { id: 'M1', change: "line.startsWith('# ') → line.startsWith('#'); срез slice(2) не изменён", hint: 'строка, которая начинается с #, но не с «# »' },
    { id: 'M2', change: "text.split(/\\r\\n|\\n/) → text.split('\\n')", hint: 'вход с переводом строки CRLF' },
    { id: 'M3', change: 'в escapeHtml убраны замены < и > (& экранируется по-прежнему)', hint: 'вход с символами < или >' },
    { id: 'M4', change: 'в абзаце escapeHtml(line.trim()) вместо escapeHtml(line)', hint: 'вход с пробелами по краям строки-абзаца' },
    { id: 'M5', change: "при text === '' возвращается <p></p> вместо \"\"", hint: 'пустой вход' },
    { id: 'M6', change: 'нестроковый вход приводится String(text) вместо TypeError', hint: 'нестроковый вход (например, число)' }
  ];

  var BANK_INPUTS = [
    { id: 'p-plan', value: '# План', rules: ['R1'] },
    { id: 'h-empty', value: '# ', rules: ['R1'] },
    { id: 'p-nospace', value: '#План', rules: ['R1', 'R2'] },
    { id: 'h-x', value: '#x', rules: ['R1', 'R2'] },
    { id: 'hh', value: '##', rules: ['R1', 'R2'] },
    { id: 'h-only', value: '#', rules: ['R1', 'R2'] },
    { id: 'lead-space', value: ' #x', rules: ['R1', 'R2'] },
    { id: 'lead-space-plan', value: ' # План', rules: ['R1', 'R2'] },
    { id: 'hh-plan', value: '## План', rules: ['R1', 'R2'] },
    { id: 'spaces', value: '  текст  ', rules: ['R2'] },
    { id: 'empty', value: '', rules: ['R3'] },
    { id: 'lf', value: 'A\nB', rules: ['R2', 'R3'] },
    { id: 'crlf', value: 'A\r\nB', rules: ['R2', 'R3'] },
    { id: 'blank-line', value: 'A\n\nB', rules: ['R2', 'R3'] },
    { id: 'angle', value: '<b>', rules: ['R2', 'R4'] },
    { id: 'amp-lt', value: '&lt;', rules: ['R2', 'R4'] },
    { id: 'amp', value: '&', rules: ['R2', 'R4'] },
    { id: 'num', value: 42, rules: ['R6'] },
    { id: 'null', value: null, rules: ['R6'] }
  ];
  var BANK_BY_ID = {};
  BANK_INPUTS.forEach(function (def) { BANK_BY_ID[def.id] = def; });

  // Варианты ожиданий, привязанные к правилу. В списках есть и «ловушки» —
  // правдоподобные ответы мутантов, которые эталон не проходит.
  var EXPECTATIONS = {
    R1: [
      { label: '<h1>План</h1>', value: '<h1>План</h1>' },
      { label: '<h1></h1> (пустой заголовок)', value: '<h1></h1>' },
      { label: '<h1>лан</h1>', value: '<h1>лан</h1>' }
    ],
    R2: [
      { label: '<p>  текст  </p>', value: '<p>  текст  </p>' },
      { label: '<p>#План</p>', value: '<p>#План</p>' },
      { label: '<p>#x</p>', value: '<p>#x</p>' },
      { label: '<p>##</p>', value: '<p>##</p>' },
      { label: '<p>#</p>', value: '<p>#</p>' },
      { label: '<p> #x</p>', value: '<p> #x</p>' },
      { label: '<p>## План</p>', value: '<p>## План</p>' },
      { label: '<p> # План</p>', value: '<p> # План</p>' },
      { label: '<p>A</p>\\n<p>B</p>', value: '<p>A</p>\n<p>B</p>' },
      { label: '<p>текст</p>', value: '<p>текст</p>' },
      { label: '<p><b></p>', value: '<p><b></p>' }
    ],
    R3: [
      { label: '"" (пустая строка)', value: '' },
      { label: '<p>A</p>\\n<p>B</p>', value: '<p>A</p>\n<p>B</p>' },
      { label: '<p>A</p>\\n<p></p>\\n<p>B</p>', value: '<p>A</p>\n<p></p>\n<p>B</p>' },
      { label: '<p></p>', value: '<p></p>' }
    ],
    R4: [
      { label: '<p>&lt;b&gt;</p>', value: '<p>&lt;b&gt;</p>' },
      { label: '<p>&amp;lt;</p>', value: '<p>&amp;lt;</p>' },
      { label: '<p>&amp;</p>', value: '<p>&amp;</p>' },
      { label: '<p><b></p>', value: '<p><b></p>' }
    ],
    R5: [],
    R6: []
  };

  function customRulesFor(input) {
    if (typeof input !== 'string') return ['R6'];
    if (input === '') return ['R3'];
    var rules = [];
    var lines = input.split(/\r\n|\n/);
    var hasHash = false;
    var hasParagraph = false;
    for (var i = 0; i < lines.length; i++) {
      // R1 — и позитивный «# », и граница: «#План», «##», «#», « #x» (пробел перед #).
      if (lines[i].charAt(0) === '#' || lines[i].trim().charAt(0) === '#') hasHash = true;
      if (lines[i].slice(0, 2) !== '# ') hasParagraph = true;
    }
    if (hasHash) rules.push('R1');
    if (hasParagraph) rules.push('R2');
    if (input.indexOf('\n') !== -1 || input.indexOf('\r') !== -1) rules.push('R3');
    if (/[&<>]/.test(input)) rules.push('R4');
    return rules;
  }

  function allowedRulesFor(check) {
    if (check && (check.origin === 'bank' || check.origin === 'start') && check.bankId && BANK_BY_ID[check.bankId]) {
      return BANK_BY_ID[check.bankId].rules;
    }
    return customRulesFor(check ? check.input : '');
  }

  function makeStartChecks() {
    return [
      { id: 'T0-1', origin: 'start', bankId: 'p-plan', type: 'equal', input: '# План', expected: '<h1>План</h1>', rule: 'R1' },
      { id: 'T0-2', origin: 'start', bankId: 'spaces', type: 'equal', input: '  текст  ', expected: '<p>  текст  </p>', rule: 'R2' }
    ];
  }

  function defaultMutantState() {
    return {
      v: 1,
      checks: makeStartChecks(),
      nextId: 1,
      lastRun: null,
      recordedLevel: 'none',
      runs: 0
    };
  }

  function checksFingerprint(checks) {
    return JSON.stringify(checks);
  }

  function checksPayload(checks) {
    return {
      checks: checks.map(function (c) {
        return { id: c.id, type: c.type, input: c.input, expected: c.expected };
      })
    };
  }

  function isModelResult(res, payloadChecks) {
    if (!res || !Array.isArray(res.results) || res.results.length !== payloadChecks.length) return false;
    for (var i = 0; i < res.results.length; i++) {
      var r = res.results[i];
      if (!r || typeof r.refPass !== 'boolean' || !Array.isArray(r.mutants) || r.mutants.length !== 6) return false;
      if (String(r.id) !== String(payloadChecks[i].id)) return false;
    }
    return true;
  }

  function normalizeCheck(raw) {
    if (!raw || typeof raw !== 'object') return null;
    if (typeof raw.id !== 'string' || !/^T(?:0-[12]|[1-9]\d*)$/.test(raw.id)) return null;
    if (typeof raw.rule !== 'string' || !RULES[raw.rule]) return null;
    var input = raw.input;
    var okInput = typeof input === 'string' ||
      (typeof input === 'number' && isFinite(input)) ||
      typeof input === 'boolean' || input === null;
    if (!okInput) return null;
    if (typeof input === 'string' && input.length > 2000) return null;
    var origin = (raw.origin === 'start' || raw.origin === 'bank') ? raw.origin : 'custom';
    var bankId = (origin !== 'custom' && typeof raw.bankId === 'string' && BANK_BY_ID[raw.bankId]) ? raw.bankId : null;
    if (origin !== 'custom' && !bankId) origin = 'custom';
    var type, expected;
    if (typeof input !== 'string') {
      type = 'throws';
      expected = null;
    } else if (raw.type === 'throws') {
      type = 'throws';
      expected = null;
    } else {
      type = 'equal';
      expected = typeof raw.expected === 'string' ? raw.expected : '';
      if (expected.length > 12000) return null;
    }
    return { id: raw.id, origin: origin, bankId: bankId, type: type, input: input, expected: expected, rule: raw.rule };
  }

  function isValidLastRun(run, checks) {
    if (!run || !Array.isArray(run.results) || run.results.length !== checks.length) return false;
    for (var i = 0; i < run.results.length; i++) {
      var r = run.results[i];
      var c = checks[i];
      if (!r || r.id !== c.id || typeof r.refPass !== 'boolean') return false;
      if (r.type !== c.type) return false;
      if (r.type === 'equal' && typeof r.expected !== 'string') return false;
      if (!Array.isArray(r.mutants) || r.mutants.length !== 6) return false;
      for (var j = 0; j < r.mutants.length; j++) {
        var m = r.mutants[j];
        if (!m || typeof m.id !== 'string' || typeof m.killed !== 'boolean') return false;
      }
    }
    return true;
  }

  function normalizeMutantState(raw) {
    var base = defaultMutantState();
    if (!raw || typeof raw !== 'object' || raw.v !== 1 || !Array.isArray(raw.checks)) return base;
    var checks = [];
    var seen = {};
    for (var i = 0; i < raw.checks.length && checks.length < 20; i++) {
      var c = normalizeCheck(raw.checks[i]);
      if (!c || seen[c.id]) continue;
      seen[c.id] = true;
      checks.push(c);
    }
    if (raw.checks.length > 0 && checks.length === 0) return base;
    var maxN = 0;
    checks.forEach(function (c) {
      var m = /^T([1-9]\d*)$/.exec(c.id);
      if (m) maxN = Math.max(maxN, Number(m[1]));
    });
    var nextId = (Number.isInteger(raw.nextId) && raw.nextId > 0) ? raw.nextId : 1;
    if (nextId <= maxN) nextId = maxN + 1;
    var state = {
      v: 1,
      checks: checks,
      nextId: nextId,
      lastRun: null,
      recordedLevel: (raw.recordedLevel === 'basic' || raw.recordedLevel === 'advanced') ? raw.recordedLevel : 'none',
      runs: (Number.isInteger(raw.runs) && raw.runs >= 0) ? raw.runs : 0
    };
    var fp = checksFingerprint(checks);
    if (raw.lastRun && raw.lastRun.fingerprint === fp && isValidLastRun(raw.lastRun, checks)) {
      state.lastRun = {
        fingerprint: fp,
        via: raw.lastRun.via === 'fallback' ? 'fallback' : 'worker',
        reason: typeof raw.lastRun.reason === 'string' ? raw.lastRun.reason : '',
        results: raw.lastRun.results
      };
    }
    return state;
  }

  function summarizeMutants(state) {
    var run = state.lastRun;
    var out = {
      hasRun: !!run,
      killed: [],
      survived: MUTANT_IDS.slice(),
      falsePositives: 0,
      checks: 0,
      killers: {},
      ruleMismatches: [],
      results: []
    };
    MUTANT_IDS.forEach(function (id) { out.killers[id] = []; });
    if (!run) return out;
    var killedSet = {};
    run.results.forEach(function (r, index) {
      var check = state.checks[index];
      if (!r.refPass) out.falsePositives += 1;
      var kills = [];
      r.mutants.forEach(function (m) {
        if (m.killed) {
          killedSet[m.id] = true;
          kills.push(m.id);
          out.killers[m.id].push(r.id);
        }
      });
      var allowed = check ? allowedRulesFor(check) : [];
      var ruleOk = !!(check && allowed.indexOf(check.rule) !== -1);
      if (check && !ruleOk) out.ruleMismatches.push({ id: r.id, rule: check.rule, allowed: allowed });
      out.results.push({ result: r, check: check, kills: kills, ruleOk: ruleOk, allowed: allowed });
    });
    out.checks = run.results.length;
    out.killed = MUTANT_IDS.filter(function (id) { return !!killedSet[id]; });
    out.survived = MUTANT_IDS.filter(function (id) { return !killedSet[id]; });
    return out;
  }

  function buildMutantResult(state, sum, level) {
    var via = (state.lastRun && state.lastRun.via === 'fallback') ? 'синхронный fallback' : 'Blob Worker';
    var usedRules = [];
    state.checks.forEach(function (c) { if (usedRules.indexOf(c.rule) === -1) usedRules.push(c.rule); });
    var observed = 'killed ' + sum.killed.length + '/6, checks ' + sum.checks + ', falsePositives ' + sum.falsePositives +
      ' · убиты: ' + (sum.killed.join(', ') || 'нет') + ' · правила: ' + (usedRules.join(', ') || '—') + ' · запуск: ' + via;
    var advanced = level === 'advanced';
    var expected = '6/6 мутантов убиты, 0 ложных срабатываний на эталоне' +
      (advanced ? '; не более 3 проверок (усложнённый уровень)' : '');
    var entry = {
      type: 'test_run',
      method: 'mutation-testing',
      requirementOrRisk: {
        text: 'Набор проверок убивает 6 мутантов renderB и не падает на эталоне',
        refs: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6']
      },
      expected: expected,
      observed: observed,
      conditions: { version: 'konspekt-app renderB (эталон) + 6 учебных мутантов', env: 'Blob Worker/fallback, offline' },
      status: 'passed',
      decision: 'no_decision',
      limitation: 'Мутанты учебные (6 намеренных дефектов renderB); проверялись только выбранные входы, полный Markdown, сервер и браузер не проверялись.',
      provenance: 'own'
    };
    return {
      summary: advanced
        ? 'renderB: 6/6 мутантов убиты, 0 ложных, усложнённый уровень (проверок: ' + sum.checks + ')'
        : 'renderB: убито 6/6 мутантов, 0 ложных срабатываний (проверок: ' + sum.checks + ')',
      detail: 'Набор из ' + sum.checks + ' проверок проходит эталон и различает все 6 учебных мутантов. Учебная модель, не прогон сервиса.',
      entry: entry,
      autoChecks: {
        killed: sum.killed.slice(),
        survived: sum.survived.slice(),
        falsePositives: sum.falsePositives,
        checks: sum.checks,
        level: level,
        via: via,
        ruleMismatches: sum.ruleMismatches,
        killers: sum.killers
      }
    };
  }

  /* =====================================================================
   * t10-mutants: mount
   * ===================================================================== */

  function mountMutants(root, api) {
    var h = api.h;
    var state = normalizeMutantState(api.loadState(null));
    var destroyed = false;
    var running = false;
    var runSeq = 0;
    var inputMode = 'bank';
    var lastIsString = null;

    root.appendChild(h('style', null, T10_CSS));
    var wrap = h('div', { class: 't10-root t10-mutants' });
    root.appendChild(wrap);

    function persist() { api.saveState(state); }

    /* --- Панель 1: задача и правила --- */
    wrap.appendChild(h('section', { class: 'panel t10-section', 'aria-labelledby': 't10m-rules-title' },
      h('h2', { id: 't10m-rules-title' }, 'Задача и правила R1–R6'),
      h('p', null, 'Соберите набор проверок с ожиданиями из R1–R6. Цель — убить все 6 мутантов renderB и не упасть на эталоне; усложнение — уложиться в 3 проверки. Проверка идёт в зачёт, только если эталон её проходит.'),
      h('ul', { class: 't10-rules' }, ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'].map(function (key) {
        return h('li', null, h('strong', null, key + '. '), RULES[key]);
      })),
      h('p', { class: 'small muted' }, 'renderB — чистая функция из konspekt-app/lib/renderB.js: текст → HTML-фрагмент. Здесь работает учебная копия; сервер, Markdown и браузер не запускаются.')
    ));

    /* --- Панель 2: набор проверок --- */
    var setLive = h('p', { class: 't10-feedback small muted', role: 'status', 'aria-live': 'polite' });
    var setCount = h('span', { class: 'badge badge-note' });
    var setTableWrap = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Таблица набора проверок' });
    var resetBtn = h('button', { type: 'button', class: 'btn small-btn' }, 'Вернуть стартовый набор');
    wrap.appendChild(h('section', { class: 'panel t10-section', 'aria-labelledby': 't10m-set-title' },
      h('div', { class: 't10-headline' }, h('h2', { id: 't10m-set-title', tabindex: '-1' }, 'Набор проверок'), setCount),
      setTableWrap,
      h('div', { class: 't10-actions' }, resetBtn),
      setLive
    ));

    /* --- Панель 3: конструктор --- */
    var srcBank = h('input', { type: 'radio', name: 't10m-src', id: 't10m-src-bank', value: 'bank', checked: true });
    var srcCustom = h('input', { type: 'radio', name: 't10m-src', id: 't10m-src-custom', value: 'custom' });
    var bankSel = h('select', { id: 't10m-bank' });
    BANK_INPUTS.forEach(function (def) {
      var label = typeof def.value === 'string' ? safeJson(def.value) : String(def.value) + ' — не строка';
      bankSel.appendChild(h('option', { value: def.id }, label));
    });
    var customInput = h('input', {
      type: 'text', id: 't10m-custom-input', autocomplete: 'off', spellcheck: 'false',
      placeholder: 'Например: #План\\r\\n<b>  текст  ', 'aria-describedby': 't10m-custom-hint'
    });
    var customHint = h('small', { id: 't10m-custom-hint' },
      'Строка до 2000 символов. Записи \\n, \\r\\n, \\r и \\\\ декодируются; пустая строка — допустимый вход. Без eval.');
    var inputPreview = h('p', { class: 't10-preview', id: 't10m-input-preview' });
    var ruleSel = h('select', { id: 't10m-rule' });
    ruleSel.appendChild(h('option', { value: '' }, '— выберите правило —'));
    ['R1', 'R2', 'R3', 'R4', 'R5', 'R6'].forEach(function (r) {
      ruleSel.appendChild(h('option', { value: r }, RULE_OPTIONS[r]));
    });
    var expSel = h('select', { id: 't10m-exp' });
    var customExp = h('input', {
      type: 'text', id: 't10m-custom-exp', autocomplete: 'off', spellcheck: 'false',
      'aria-label': 'Свой вариант ожидания', placeholder: 'Например: <p>#План</p>'
    });
    customExp.hidden = true;
    var expHint = h('small', { id: 't10m-exp-hint' });
    var formFeedback = h('div', { class: 't10-feedback', role: 'status', 'aria-live': 'polite' });
    var bankField = h('div', { class: 'field' },
      h('label', { for: 't10m-bank' }, 'Вход из банка'), bankSel);
    var customField = h('div', { class: 'field', hidden: true },
      h('label', { for: 't10m-custom-input' }, 'Свой строковый вход'), customInput, customHint);
    var addBtn = h('button', { type: 'submit', class: 'btn primary', id: 't10m-add' }, 'Добавить в набор');
    var builderForm = h('form', { class: 't10-builder', novalidate: true },
      h('div', { class: 'field' },
        h('span', { class: 't10-label', id: 't10m-src-label' }, 'Вход проверки'),
        h('div', { class: 't10-choice-row', role: 'radiogroup', 'aria-labelledby': 't10m-src-label' },
          h('label', { class: 'check-label', for: 't10m-src-bank' }, srcBank, ' Из банка'),
          h('label', { class: 'check-label', for: 't10m-src-custom' }, srcCustom, ' Свой ввод')
        )
      ),
      h('div', { class: 'grid-2' }, bankField, customField),
      inputPreview,
      h('div', { class: 'grid-2' },
        h('div', { class: 'field' }, h('label', { for: 't10m-rule' }, 'Правило R1–R6'), ruleSel),
        h('div', { class: 'field' }, h('label', { for: 't10m-exp' }, 'Ожидание'), expSel, customExp, expHint)
      ),
      h('div', { class: 't10-actions' }, addBtn),
      formFeedback
    );
    wrap.appendChild(h('section', { class: 'panel t10-section', 'aria-labelledby': 't10m-builder-title' },
      h('h2', { id: 't10m-builder-title' }, 'Конструктор проверки'),
      h('p', { class: 'small muted' }, 'Базовый уровень: вход из банка, правило и ожидание из вариантов этого правила. Сложный: свой строковый вход и своё ожидание (последовательности \\n и \\r\\n декодируются). Нестроковый вход из банка всегда проверяется как «ожидается TypeError».'),
      builderForm
    ));

    /* --- Панель 4: запуск и результат --- */
    var runBtn = h('button', { type: 'button', class: 'btn primary', id: 't10m-run' }, 'Запустить');
    var resultsSummary = h('div', { class: 't10-feedback t10-summary', id: 't10m-summary', role: 'status', 'aria-live': 'polite' });
    var resultsTableWrap = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Таблица результатов проверок' });
    wrap.appendChild(h('section', { class: 'panel t10-section', 'aria-labelledby': 't10m-results-title' },
      h('div', { class: 't10-headline' }, h('h2', { id: 't10m-results-title' }, 'Запуск и результат'), runBtn),
      h('p', { class: 'small muted' }, '«Запустить» прогоняет набор в Blob Worker (таймаут 1500 мс; эталон и 6 мутантов зафиксированы в коде воркера, сообщение — только данные проверок). Если Worker недоступен, сработает тот же синхронный расчёт.'),
      resultsSummary,
      resultsTableWrap
    ));

    /* --- Панель 5: карта мутантов --- */
    var mutantsWrap = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Карта мутантов renderB' });
    wrap.appendChild(h('section', { class: 'panel t10-section', 'aria-labelledby': 't10m-mutants-title' },
      h('h2', { id: 't10m-mutants-title' }, 'Карта мутантов'),
      h('p', { class: 'small muted' }, 'Шесть намеренных дефектов учебной копии renderB. До первого запуска статус — «не проверялся»; после запуска видно, кто убит и какая проверка это сделала. Для выжившего подсказан класс входа, а не готовый ответ.'),
      mutantsWrap
    ));

    /* --- Функции набора --- */
    function invalidateRun() {
      state.lastRun = null;
      runSeq += 1;
      if (running) {
        running = false;
        runBtn.textContent = 'Запустить';
      }
    }

    function isStartSet(checks) {
      return checksFingerprint(checks) === checksFingerprint(makeStartChecks());
    }

    function clearFormFeedback() { clearNode(formFeedback); }
    function showFormFeedback(kind, text) {
      fillFeedback(formFeedback, kind, h('p', null, text));
    }

    function renderSet() {
      clearNode(setTableWrap);
      setCount.textContent = 'Проверок: ' + state.checks.length + ' из 20';
      resetBtn.disabled = isStartSet(state.checks);
      if (!state.checks.length) {
        setTableWrap.appendChild(h('div', { class: 'empty-state' },
          h('p', null, 'Набор пуст. Добавьте проверку в конструкторе или нажмите «Вернуть стартовый набор».')));
        return;
      }
      var tbody = h('tbody');
      state.checks.forEach(function (c, index) {
        var del = h('button', {
          type: 'button', class: 'btn tiny danger t10-del', 'aria-label': 'Удалить проверку ' + c.id
        }, 'Удалить');
        del.addEventListener('click', function () {
          state.checks.splice(index, 1);
          invalidateRun();
          persist();
          clearFormFeedback();
          renderSet();
          renderResults();
          renderMutants();
          var left = setTableWrap.querySelectorAll('button.t10-del');
          if (left.length) {
            var target = left[Math.min(index, left.length - 1)];
            try { target.focus(); } catch (err) { /* нет фокуса */ }
          } else {
            try { document.getElementById('t10m-set-title').focus(); } catch (err2) { /* нет фокуса */ }
          }
          setLive.textContent = 'Проверка ' + c.id + ' удалена. В наборе ' + state.checks.length + ' из 20.';
        });
        tbody.appendChild(h('tr', null,
          h('th', { scope: 'row' }, c.id),
          h('td', null, h('code', { class: 't10-code' }, safeJson(c.input))),
          h('td', null, c.type === 'throws'
            ? h('span', null, 'TypeError (исключение)')
            : h('code', { class: 't10-code' }, safeJson(c.expected))),
          h('td', null, c.rule),
          h('td', null, del)
        ));
      });
      setTableWrap.appendChild(h('table', { class: 'dossier-table t10-table t10-table-set' },
        h('caption', null, 'Набор проверок: ' + state.checks.length + ' из 20'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'ID'),
          h('th', { scope: 'col' }, 'Вход'),
          h('th', { scope: 'col' }, 'Ожидание'),
          h('th', { scope: 'col' }, 'Правило'),
          h('th', { scope: 'col' }, 'Действие')
        )),
        tbody
      ));
    }

    resetBtn.addEventListener('click', function () {
      if (!isStartSet(state.checks)) {
        var ok = true;
        try {
          ok = window.confirm('Заменить текущий набор стартовым (T0-1, T0-2)?');
        } catch (err) { ok = true; }
        if (!ok) return;
      }
      state.checks = makeStartChecks();
      state.nextId = 1;
      invalidateRun();
      persist();
      clearFormFeedback();
      renderSet();
      renderResults();
      renderMutants();
      setLive.textContent = 'Возвращён стартовый набор: T0-1 и T0-2.';
      try { addBtn.focus(); } catch (err) { /* нет фокуса */ }
    });

    /* --- Функции конструктора --- */
    function currentInput() {
      if (inputMode === 'custom') {
        var decoded = decodeEscapes(customInput.value);
        return { kind: 'custom', bankId: null, value: decoded, isString: true, length: decoded.length };
      }
      var def = BANK_BY_ID[bankSel.value] || BANK_INPUTS[0];
      return {
        kind: 'bank',
        bankId: def.id,
        value: def.value,
        isString: typeof def.value === 'string',
        length: typeof def.value === 'string' ? def.value.length : null
      };
    }

    function updatePreview(inp) {
      var text;
      if (inp.isString) {
        text = 'Вход: ' + safeJson(inp.value) + ' · строка · ' + inp.length + ' симв.' +
          (inp.kind === 'custom' ? ' (декодировано)' : '');
        if (inp.length > 2000) text += ' · превышен лимит 2000 символов';
      } else {
        text = 'Вход: ' + safeJson(inp.value) + ' · не строка (' + jsTypeRu(inp.value) +
          ') · тип проверки: ожидается TypeError';
      }
      inputPreview.textContent = text;
      inputPreview.classList.toggle('t10-over', inp.isString && inp.length > 2000);
    }

    function refreshExpectations() {
      var inp = currentInput();
      var rule = ruleSel.value;
      clearNode(expSel);
      customExp.hidden = true;
      if (!inp.isString) {
        expSel.disabled = true;
        expSel.appendChild(h('option', { value: 'throws' }, 'Ожидается TypeError (исключение)'));
        expHint.textContent = 'Нестроковый вход: тип проверки фиксирован — ожидается TypeError (R6).';
        return;
      }
      if (!rule) {
        expSel.disabled = true;
        expSel.appendChild(h('option', { value: '' }, '— сначала выберите правило —'));
        expHint.textContent = 'Ожидание выбирается из вариантов, привязанных к правилу.';
        return;
      }
      if (rule === 'R5') {
        expSel.disabled = true;
        expSel.appendChild(h('option', { value: '' }, 'R5 не задаёт ожидание'));
        expHint.textContent = 'R5 — чистота функции: одной пары «вход → ожидание» недостаточно, нужен повторный вызов. Выберите R1–R4 или R6.';
        return;
      }
      var list = EXPECTATIONS[rule] || [];
      expSel.disabled = false;
      expSel.appendChild(h('option', { value: '' }, '— выберите ожидание —'));
      for (var i = 0; i < list.length; i++) {
        expSel.appendChild(h('option', { value: 'e' + i }, list[i].label));
      }
      expSel.appendChild(h('option', { value: '__custom__' }, 'Свой вариант…'));
      expSel.value = '';
      expHint.textContent = 'Варианты ожиданий для правила ' + rule + '. «Свой вариант…» декодирует \\n и \\r\\n; пустая строка — допустимое ожидание.';
    }

    function refreshForm(force) {
      var inp = currentInput();
      updatePreview(inp);
      if (force || inp.isString !== lastIsString) {
        lastIsString = inp.isString;
        refreshExpectations();
      }
    }

    function onModeChange() {
      inputMode = srcCustom.checked ? 'custom' : 'bank';
      bankField.hidden = inputMode !== 'bank';
      customField.hidden = inputMode !== 'custom';
      clearFormFeedback();
      refreshForm(false);
    }
    srcBank.addEventListener('change', onModeChange);
    srcCustom.addEventListener('change', onModeChange);
    bankSel.addEventListener('change', function () { clearFormFeedback(); refreshForm(false); });
    customInput.addEventListener('input', function () { clearFormFeedback(); refreshForm(false); });
    ruleSel.addEventListener('change', function () { clearFormFeedback(); refreshExpectations(); });
    expSel.addEventListener('change', function () {
      clearFormFeedback();
      customExp.hidden = !(expSel.value === '__custom__' && !expSel.disabled);
    });
    customExp.addEventListener('input', clearFormFeedback);

    function onAdd(event) {
      event.preventDefault();
      clearFormFeedback();
      var inp = currentInput();
      var rule = ruleSel.value;

      function fail(msg, target) {
        showFormFeedback('error', 'Проверка не добавлена: ' + msg);
        api.setResult('Проверка не добавлена: ' + msg, 'error');
        if (target && target.focus) {
          try { target.focus(); } catch (err) { /* нет фокуса */ }
        }
      }

      if (state.checks.length >= 20) {
        fail('в наборе уже 20 проверок — это максимум. Удалите лишние, чтобы добавить новую.', addBtn);
        return;
      }
      if (inp.isString && inp.length > 2000) {
        fail('вход длиннее 2000 символов (' + inp.length + '). Сократите вход.', customInput);
        return;
      }
      if (!rule) {
        fail('выберите правило R1–R6.', ruleSel);
        return;
      }
      var type, expected;
      if (!inp.isString) {
        type = 'throws';
        expected = null;
      } else {
        if (rule === 'R5') {
          fail('R5 — чистота функции: одной проверкой «вход → ожидание» её не проверить. Выберите R1–R4 или R6.', ruleSel);
          return;
        }
        if (expSel.value === '') {
          fail('выберите ожидание из списка или «Свой вариант…».', expSel);
          return;
        }
        if (expSel.value === '__custom__') {
          expected = decodeEscapes(customExp.value);
          if (expected.length > 12000) {
            fail('ожидание длиннее 12000 символов (' + expected.length + ').', customExp);
            return;
          }
        } else {
          var list = EXPECTATIONS[rule] || [];
          var idx = Number(expSel.value.slice(1));
          if (!(idx >= 0 && idx < list.length)) {
            fail('выберите ожидание из списка.', expSel);
            return;
          }
          expected = list[idx].value;
        }
        type = 'equal';
      }

      var check = {
        id: 'T' + state.nextId,
        origin: inp.kind === 'bank' ? 'bank' : 'custom',
        bankId: inp.kind === 'bank' ? inp.bankId : null,
        type: type,
        input: inp.value,
        expected: expected,
        rule: rule
      };
      for (var i = 0; i < state.checks.length; i++) {
        var ex = state.checks[i];
        if (ex.type === check.type && ex.rule === check.rule &&
            safeJson(ex.input) === safeJson(check.input) &&
            safeJson(ex.expected) === safeJson(check.expected)) {
          fail('такая проверка уже есть в наборе (' + ex.id + '): тот же вход, ожидание и правило.', ruleSel);
          return;
        }
      }

      state.nextId += 1;
      state.checks.push(check);
      invalidateRun();
      persist();
      renderSet();
      renderResults();
      renderMutants();
      ruleSel.value = '';
      customExp.value = '';
      customExp.hidden = true;
      refreshExpectations();

      var allowed = allowedRulesFor(check);
      var shown = 'renderB(' + shorten(safeJson(check.input), 48) + ') → ' +
        (check.type === 'throws' ? 'TypeError' : shorten(safeJson(check.expected), 56));
      var msg = 'Проверка ' + check.id + ' добавлена: ' + shown + ' (' + check.rule + '). Нажмите «Запустить», чтобы проверить её на эталоне и мутантах.';
      if (allowed.indexOf(check.rule) === -1) {
        showFormFeedback('warn', msg + ' Замечание: правило ' + check.rule + ' не подходит ко входу — ему соответствуют ' + allowed.join(', ') + '.');
      } else {
        showFormFeedback('ok', msg);
      }
      api.setResult('Проверка ' + check.id + ' добавлена в набор.', 'info');
      try { addBtn.focus(); } catch (err) { /* нет фокуса */ }
    }
    builderForm.addEventListener('submit', onAdd);

    /* --- Запуск --- */
    function handleCompletion(sum) {
      var achieved = sum.killed.length === 6 && sum.falsePositives === 0;
      if (!achieved) return;
      var level = sum.checks <= 3 ? 'advanced' : 'basic';
      if (levelRank(level) > levelRank(state.recordedLevel)) {
        state.recordedLevel = level;
        persist();
        var built = buildMutantResult(state, sum, level);
        api.complete({
          summary: built.summary,
          detail: built.detail,
          entry: built.entry,
          autoChecks: built.autoChecks
        });
      }
    }

    function runSet() {
      if (running || destroyed) return;
      if (!state.checks.length) {
        api.setResult('Набор пуст: добавьте проверку или верните стартовый набор.', 'error');
        resultsSummary.textContent = 'Набор пуст — запускать нечего.';
        return;
      }
      running = true;
      var seq = ++runSeq;
      var fp = checksFingerprint(state.checks);
      var payload = checksPayload(state.checks);
      runBtn.textContent = 'Запуск…';
      resultsSummary.textContent = 'Прогон на эталоне и шести мутантах…';

      var promise;
      try {
        if (typeof api.runWorker !== 'function') throw new Error('api.runWorker недоступен.');
        promise = api.runWorker(WORKER_SOURCE, payload, 1500);
      } catch (err) {
        promise = Promise.reject(err);
      }

      Promise.resolve(promise).then(function (res) {
        if (!isModelResult(res, payload.checks)) throw new Error('Фоновый расчёт вернул неожиданный ответ.');
        return { res: res, via: 'worker', reason: '' };
      }).then(null, function (err) {
        var reason = (err && err.message) ? err.message : String(err);
        var fallbackRes = computeModel(payload);
        if (!isModelResult(fallbackRes, payload.checks)) throw new Error('Синхронный расчёт вернул неожиданный ответ.');
        return { res: fallbackRes, via: 'fallback', reason: reason };
      }).then(function (out) {
        if (destroyed || seq !== runSeq) return;
        running = false;
        runBtn.textContent = 'Запустить';
        state.runs += 1;
        state.lastRun = {
          fingerprint: fp,
          via: out.via,
          reason: out.reason,
          results: out.res.results
        };
        persist();
        renderResults();
        renderMutants();
        var sum = summarizeMutants(state);
        var msg = 'Убито ' + sum.killed.length + '/6, ложных срабатываний ' + sum.falsePositives + ', проверок ' + sum.checks + '.';
        if (sum.falsePositives > 0) {
          api.setResult(msg + ' Есть проверки, которые не проходит эталон.', 'error');
        } else if (sum.killed.length < 6) {
          api.setResult(msg + ' Выжили: ' + sum.survived.join(', ') + '.', 'error');
        } else {
          api.setResult(msg + (sum.checks <= 3
            ? ' Цель достигнута, усложнённый уровень: не больше 3 проверок.'
            : ' Цель достигнута.'), 'ok');
        }
        handleCompletion(sum);
      }).catch(function (err) {
        if (destroyed || seq !== runSeq) return;
        running = false;
        runBtn.textContent = 'Запустить';
        api.setResult('Не удалось выполнить прогон: ' + ((err && err.message) ? err.message : String(err)), 'error');
      });
    }
    runBtn.addEventListener('click', runSet);

    /* --- Результаты --- */
    function renderResults() {
      clearNode(resultsSummary);
      clearNode(resultsTableWrap);
      var sum = summarizeMutants(state);
      if (!sum.hasRun) {
        resultsSummary.appendChild(h('p', { class: 'muted' },
          'Прогон ещё не выполнялся. Нажмите «Запустить» — эталон и 6 мутантов проверятся в Blob Worker (или синхронном fallback).'));
        return;
      }
      var run = state.lastRun;
      resultsSummary.appendChild(h('div', { class: 't10-stats' },
        h('div', { class: 't10-stat' + (sum.killed.length === 6 ? ' t10-stat-ok' : '') },
          h('strong', null, 'Убито ' + sum.killed.length + '/6'),
          h('span', null, 'мутантов · killed')),
        h('div', { class: 't10-stat' + (sum.falsePositives === 0 ? ' t10-stat-ok' : ' t10-stat-bad') },
          h('strong', null, 'Ложных: ' + sum.falsePositives),
          h('span', null, 'проверок не прошли эталон · falsePositives')),
        h('div', { class: 't10-stat' },
          h('strong', null, 'Проверок: ' + sum.checks),
          h('span', null, (sum.checks <= 3 ? 'не больше 3 — усложнение' : 'лимит 20') + ' · checks'))
      ));

      if (sum.falsePositives > 0) {
        var fpItems = sum.results.filter(function (x) { return !x.result.refPass; }).map(function (x) {
          return h('li', null, x.result.id + ': ' + (x.result.explanation || 'эталон не проходит проверку'));
        });
        resultsSummary.appendChild(h('div', { class: 'error-box' },
          h('p', null, h('strong', null, 'Есть ложные срабатывания: ' + sum.falsePositives + '. '),
            'Эталон не проходит эти проверки — ожидание не из R1–R6. Такие проверки не идут в зачёт: исправьте ожидание или удалите их.'),
          h('ul', null, fpItems)
        ));
      }

      var goal = sum.killed.length === 6 && sum.falsePositives === 0;
      if (goal) {
        resultsSummary.appendChild(h('div', { class: 'ok-box' },
          h('p', null, h('strong', null, 'Цель достигнута: '),
            '6/6 мутантов убиты, 0 ложных срабатываний, проверок ' + sum.checks + '.'),
          h('p', null, sum.checks <= 3
            ? 'Усложнённый уровень выполнен: все 6 мутантов убиты не более чем 3 проверками.'
            : 'Усложнение: попробуйте убить все 6 мутантов не более чем 3 проверками — сейчас ' + sum.checks + '.')
        ));
      } else if (sum.falsePositives === 0) {
        resultsSummary.appendChild(h('div', { class: 'warn-box' },
          h('p', null, h('strong', null, 'Цель пока не достигнута: '),
            'убито ' + sum.killed.length + ' из 6, выжили ' + sum.survived.join(', ') +
            '. Найдите входы, которые различают поведение этих мутантов (класс входа — в карте мутантов).')
        ));
      }

      if (sum.ruleMismatches.length) {
        resultsSummary.appendChild(h('div', { class: 'warn-box' },
          h('p', null, h('strong', null, 'Замечания по правилам: '), 'правило выбрано не для того входа.'),
          h('ul', null, sum.ruleMismatches.map(function (m) {
            return h('li', null, m.id + ': выбрано ' + m.rule + ', а вход относится к ' + m.allowed.join(' / ') + '.');
          }))
        ));
      }

      if (run.via === 'fallback') {
        resultsSummary.appendChild(h('div', { class: 'info-box' },
          h('p', null, h('strong', null, 'Синхронный fallback: '),
            'Blob Worker недоступен (' + (run.reason || 'причина не передана') + '). Тот же фиксированный расчёт выполнен на главной странице.')
        ));
      } else {
        resultsSummary.appendChild(h('p', { class: 'small muted' }, 'Расчёт: Blob Worker, таймаут 1500 мс, сообщение — только данные проверок.'));
      }

      var rows = sum.results.map(function (item) {
        var r = item.result;
        var check = item.check;
        var isThrows = r.type === 'throws';
        var ruleCell = h('td', null, check ? check.rule : '—');
        if (check && !item.ruleOk) {
          ruleCell.appendChild(h('div', { class: 'small t10-note-warn' },
            '⚠ не подходит: вход относится к ' + item.allowed.join(' / ')));
        }
        var refCell = r.refPass
          ? h('td', null, '✓ проходит')
          : h('td', { class: 't10-cell-bad' },
              h('div', null, '✗ не проходит'),
              h('div', { class: 'small' }, r.explanation || ''));
        var killsText = !r.refPass ? '— (не в зачёте)' : (item.kills.length ? item.kills.join(', ') : '— (никого)');
        var cex = [];
        if (r.refPass) {
          r.mutants.forEach(function (m) {
            if (!m.killed) return;
            if (isThrows) cex.push(m.id + ' → не бросил ' + (r.errorName || 'TypeError') + ', вернул ' + safeJson(m.value));
            else cex.push(m.id + ' → ' + safeJson(m.value));
          });
        }
        var cexCell = cex.length
          ? h('td', null, cex.map(function (line) { return h('div', { class: 't10-code' }, line); }))
          : h('td', null, '—');
        return h('tr', { class: r.refPass ? '' : 't10-row-bad' },
          h('th', { scope: 'row' }, r.id),
          h('td', null, h('code', { class: 't10-code' }, safeJson(r.input))),
          h('td', null, isThrows ? 'TypeError (исключение)' : h('code', { class: 't10-code' }, safeJson(r.expected))),
          ruleCell,
          refCell,
          h('td', null, killsText),
          cexCell
        );
      });
      resultsTableWrap.appendChild(h('table', { class: 'dossier-table t10-table t10-table-results' },
        h('caption', null, 'Проверки набора: эталон, убитые мутанты и контрпримеры'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Проверка'),
          h('th', { scope: 'col' }, 'Вход'),
          h('th', { scope: 'col' }, 'Ожидание'),
          h('th', { scope: 'col' }, 'Правило'),
          h('th', { scope: 'col' }, 'Эталон'),
          h('th', { scope: 'col' }, 'Убитые мутанты'),
          h('th', { scope: 'col' }, 'Контрпример (ответ мутанта)')
        )),
        h('tbody', null, rows)
      ));
    }

    /* --- Карта мутантов --- */
    function renderMutants() {
      clearNode(mutantsWrap);
      var sum = summarizeMutants(state);
      var rows = MUTANTS.map(function (m) {
        var killed = sum.hasRun && sum.killed.indexOf(m.id) !== -1;
        var killerList = sum.hasRun ? (sum.killers[m.id] || []) : [];
        var statusCell;
        if (!sum.hasRun) {
          statusCell = h('td', null, '— не проверялся');
        } else if (killed) {
          statusCell = h('td', null, '✓ убит');
        } else {
          statusCell = h('td', null,
            h('div', null, '✗ выжил'),
            h('div', { class: 'small muted' }, 'Нужен класс входа: ' + m.hint));
        }
        var killerText = !sum.hasRun ? '—' : (killed ? killerList.join(', ') : '—');
        return h('tr', null,
          h('th', { scope: 'row' }, m.id),
          h('td', null, h('code', { class: 't10-code' }, m.change)),
          statusCell,
          h('td', null, h('code', { class: 't10-code' }, killerText))
        );
      });
      mutantsWrap.appendChild(h('table', { class: 'dossier-table t10-table t10-table-mutants' },
        h('caption', null, 'Учебные мутанты renderB: изменение, статус, кто убил'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'ID'),
          h('th', { scope: 'col' }, 'Изменение в копии renderB'),
          h('th', { scope: 'col' }, 'Статус'),
          h('th', { scope: 'col' }, 'Кто убил')
        )),
        h('tbody', null, rows)
      ));
    }

    /* --- Начальная отрисовка --- */
    renderSet();
    refreshForm(true);
    renderResults();
    renderMutants();

    return function () {
      destroyed = true;
      runSeq += 1;
    };
  }

  /* =====================================================================
   * t10-flaky-lab: детерминированная учебная модель 20 прогонов × 3 теста
   * ===================================================================== */

  // Серии падений (номера прогонов 1..20).
  // T2 и T3 — точно по таблице §6.2. Для T1 «parallel» — таблица §6.2 (условие
  // «тесты идут параллельно»); серии ab и ba — фиксированные учебные серии,
  // явно подписанные в интерфейсе (в отчёте отдельной таблицы для порядка нет).
  var FLAKY_BASE = {
    T1: {
      parallel: [3, 4, 7, 8, 11, 12, 15, 16, 19, 20],
      ab: [4, 8, 12, 16, 20],
      ba: [2, 3, 5, 6, 9, 10, 13, 14, 17, 18]
    },
    T2: [2, 4, 5, 8, 10, 11, 14, 16, 17, 20],
    T3: [7, 15]
  };

  function flakyModel(settings) {
    var s = settings || {};
    var order = (s.order === 'ab' || s.order === 'ba') ? s.order : 'parallel';
    function row(fails) {
      var set = {};
      for (var i = 0; i < fails.length; i++) set[fails[i]] = true;
      var cells = [];
      var firstCount = 0;
      var finalFails = 0;
      for (var run = 1; run <= 20; run++) {
        var firstFail = !!set[run];
        var retryUsed = firstFail && !!s.retry;
        var finalPass = firstFail ? !!s.retry : true;
        if (firstFail) firstCount += 1;
        if (!finalPass) finalFails += 1;
        cells.push({ run: run, firstFail: firstFail, retryUsed: retryUsed, finalPass: finalPass });
      }
      return { firstFails: fails.slice(), firstCount: firstCount, finalFails: finalFails, cells: cells };
    }
    return {
      T1: row(s.isolated ? [] : FLAKY_BASE.T1[order]),
      T2: row((!s.waitStatus && s.slowNetwork) ? FLAKY_BASE.T2 : []),
      T3: row(FLAKY_BASE.T3)
    };
  }

  var FLAKY_CAUSES = [
    { value: 'shared-data', label: 'общие данные' },
    { value: 'timing', label: 'тайминг и ожидание' },
    { value: 'product-defect', label: 'дефект продукта' },
    { value: 'fragile-locator', label: 'хрупкий локатор' }
  ];
  var FLAKY_ACTIONS = [
    { value: 'isolate-data', label: 'изолировать данные' },
    { value: 'wait-state', label: 'заменить паузу на ожидание состояния' },
    { value: 'file-defect', label: 'завести дефект и сохранить первый сбой' },
    { value: 'quarantine', label: 'временный карантин с владельцем и сроком' }
  ];
  var FLAKY_CAUSE_VALUES = FLAKY_CAUSES.map(function (c) { return c.value; });
  var FLAKY_ACTION_VALUES = FLAKY_ACTIONS.map(function (a) { return a.value; });
  var ORDER_LABELS = { parallel: 'параллельно', ab: 'A→B', ba: 'B→A' };
  var FLAKY_TEST_NAMES = { T1: 'свой черновик', T2: 'статус сохранения', T3: 'чужой черновик' };
  var QUARANTINE_CHECKS = [
    'Карантин временный: указаны владелец, срок и issue.',
    'Первый сбой T3 (прогоны 7 и 15) сохранён в отчёте; retry не выдаётся за исправление.',
    'У карантина есть измеримое условие выхода, а не бессрочный test.skip.',
    'Дефект продукта заведён отдельной задачей и остаётся на контроле.'
  ];

  function parseIsoDate(str) {
    if (typeof str !== 'string') return null;
    var m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(str);
    if (!m) return null;
    var y = Number(m[1]);
    var mo = Number(m[2]);
    var d = Number(m[3]);
    var dt = new Date(y, mo - 1, d);
    if (dt.getFullYear() !== y || dt.getMonth() !== mo - 1 || dt.getDate() !== d) return null;
    return dt;
  }

  function quarantineCheck(q) {
    var src = q || {};
    var errors = [];
    var owner = typeof src.owner === 'string' ? src.owner.trim() : '';
    var issue = typeof src.issue === 'string' ? src.issue.trim() : '';
    var exitText = typeof src.exit === 'string' ? src.exit.trim() : '';
    if (owner.length < 2) errors.push('Укажите владельца карантина (не короче 2 символов).');
    if (issue.length < 2) errors.push('Укажите issue/задачу дефекта.');
    var due = parseIsoDate(src.due);
    var now = new Date();
    var today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    if (!src.due) errors.push('Укажите срок карантина (дата).');
    else if (!due) errors.push('Срок карантина должен быть корректной датой.');
    else if (due.getTime() < today.getTime()) errors.push('Срок карантина уже истёк: карантин не может быть бессрочным или просроченным.');
    if (exitText.length < 8) errors.push('Опишите условие выхода из карантина (не короче 8 символов).');
    var checks = Array.isArray(src.checks) ? src.checks : [];
    for (var i = 0; i < QUARANTINE_CHECKS.length; i++) {
      if (!checks[i]) errors.push('Чек-лист: отметьте «' + QUARANTINE_CHECKS[i] + '».');
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function defaultFlakyState() {
    return {
      v: 1,
      settings: { isolated: false, waitStatus: false, slowNetwork: false, order: 'parallel', retry: false },
      hasRun: false,
      runs: 0,
      selected: null,
      diag: {
        T1: { cause: '', action: '' },
        T2: { cause: '', action: '' },
        T3: { cause: '', action: '' }
      },
      t3Fixed: false,
      quarantine: { owner: '', issue: '', due: '', exit: '', checks: [false, false, false, false] },
      recordedLevel: 'none'
    };
  }

  function normalizeFlakyState(raw) {
    var base = defaultFlakyState();
    if (!raw || typeof raw !== 'object' || raw.v !== 1) return base;
    var s = (raw.settings && typeof raw.settings === 'object') ? raw.settings : {};
    base.settings = {
      isolated: !!s.isolated,
      waitStatus: !!s.waitStatus,
      slowNetwork: !!s.slowNetwork,
      retry: !!s.retry,
      order: (s.order === 'ab' || s.order === 'ba') ? s.order : 'parallel'
    };
    base.hasRun = !!raw.hasRun;
    base.runs = (Number.isInteger(raw.runs) && raw.runs >= 0) ? raw.runs : 0;
    var d = (raw.diag && typeof raw.diag === 'object') ? raw.diag : {};
    ['T1', 'T2', 'T3'].forEach(function (t) {
      var src = (d[t] && typeof d[t] === 'object') ? d[t] : {};
      base.diag[t] = {
        cause: FLAKY_CAUSE_VALUES.indexOf(src.cause) !== -1 ? src.cause : '',
        action: FLAKY_ACTION_VALUES.indexOf(src.action) !== -1 ? src.action : ''
      };
    });
    base.t3Fixed = !!raw.t3Fixed;
    var q = (raw.quarantine && typeof raw.quarantine === 'object') ? raw.quarantine : {};
    var qChecks = Array.isArray(q.checks) ? q.checks : [];
    base.quarantine = {
      owner: typeof q.owner === 'string' ? q.owner.slice(0, 120) : '',
      issue: typeof q.issue === 'string' ? q.issue.slice(0, 160) : '',
      due: (typeof q.due === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(q.due)) ? q.due : '',
      exit: typeof q.exit === 'string' ? q.exit.slice(0, 600) : '',
      checks: [0, 1, 2, 3].map(function (i) { return !!qChecks[i]; })
    };
    var sel = raw.selected;
    if (base.hasRun && sel && (sel.test === 'T1' || sel.test === 'T2' || sel.test === 'T3') &&
        typeof sel.run === 'number' && sel.run >= 1 && sel.run <= 20 && sel.run === Math.floor(sel.run)) {
      base.selected = { test: sel.test, run: sel.run };
    }
    base.recordedLevel = (raw.recordedLevel === 'basic' || raw.recordedLevel === 'advanced') ? raw.recordedLevel : 'none';
    return base;
  }

  // Запись о первом сбое для ячейки тепловой карты: шаг, ожидание, наблюдение, сообщение.
  function flakyRecord(test, run, settings) {
    var s = settings || {};
    var base = { test: test, run: run, retryUsed: !!s.retry };
    if (test === 'T1') {
      var orderDetail;
      if (s.order === 'ab') {
        orderDetail = 'Порядок A→B (сначала T1, затем T2): на этом прогоне отложенная запись T2 успела перезаписать общий черновик до публикации T1. Это учебная серия для порядка A→B.';
      } else if (s.order === 'ba') {
        orderDetail = 'Порядок B→A (сначала T2, затем T1): на этом прогоне отложенная запись T2 («# План Б») пришла после сохранения T1 и перезаписала общий черновик. Это учебная серия для порядка B→A.';
      } else {
        orderDetail = 'Тесты идут параллельно: на этом прогоне запись T2 («# План Б») попала между сохранением T1 и публикацией.';
      }
      return {
        test: test, run: run, retryUsed: base.retryUsed,
        step: 'T1: сохранить «# План А» → опубликовать → открыть опубликованное',
        expected: 'Открыт заголовок «План А» — собственный черновик T1',
        observed: 'Открыт заголовок «План Б»: общий черновик перезаписан тестом T2',
        message: 'Ожидался заголовок «План А», получен «План Б»',
        detail: orderDetail
      };
    }
    if (test === 'T2') {
      return {
        test: test, run: run, retryUsed: base.retryUsed,
        step: 'T2: сохранить черновик → подождать 1000 мс → проверить статус «Черновик сохранён»',
        expected: 'Статус «Черновик сохранён» виден через 1000 мс (фиксированная пауза)',
        observed: 'Через 1000 мс статус ещё «Сохранение…»: ответ сервера приходит через 1200 мс (медленная сеть ×1,5)',
        message: 'Timeout 1000ms exceeded: ожидался статус «Черновик сохранён», наблюдается «Сохранение…»',
        detail: 'Фиксированная пауза 1000 мс короче ответа сервера (1200 мс при медленной сети ×1,5): тест проверяет статус раньше, чем приходит ответ. Ожидание по времени не гарантирует наблюдаемое состояние.'
      };
    }
    return {
      test: 'T3', run: run, retryUsed: base.retryUsed,
      step: 'T3: войти другим пользователем → открыть чужой черновик',
      expected: 'Отказ в доступе (403/404), чужой черновик не открывается',
      observed: 'Чужой черновик открылся: гонка при загрузке прав (200 вместо отказа)',
      message: 'Ожидался отказ в доступе, получен 200 и чужой черновик «План А»',
      detail: 'Падения T3 не зависят от изоляции, порядка, ожиданий и сети: это редкая гонка при загрузке чужого черновика в продукте. Дефект продукта не устраняется настройками теста.'
    };
  }

  function gradeFlaky(st) {
    var errors = [];
    var d = st.diag;
    var missing = 0;
    ['T1', 'T2', 'T3'].forEach(function (t) {
      if (!d[t].cause) { errors.push(t + ': не выбрана причина.'); missing += 1; }
      if (!d[t].action) { errors.push(t + ': не выбрано действие.'); missing += 1; }
    });
    if (missing > 0) return { ok: false, errors: errors, q: null };

    if (st.t3Fixed) {
      errors.push(st.settings.retry
        ? 'T3 нельзя считать исправленным: Retry = 2 не устранил причину. Первые сбои T3 (7 и 15) сохранены в журнале, а зелёный итог в шапке лишь маскирует дефект доступа. Заведите дефект и сохраните первый сбой.'
        : 'T3 нельзя считать исправленным: дефект продукта не исчез, падения T3 (7 и 15) на месте, Retry не включён. Заведите дефект и сохраните первый сбой.');
    }
    if (d.T1.cause !== 'shared-data') errors.push('T1: причина указана неверно. Сравните прогоны с «Изолированные данные» и без них.');
    if (d.T1.action !== 'isolate-data') errors.push('T1: действие указано неверно. Что устраняет влияние общего черновика?');
    if (d.T2.cause !== 'timing') errors.push('T2: причина указана неверно. Посмотрите на сообщение о 1000 мс и на медленную сеть.');
    if (d.T2.action !== 'wait-state') errors.push('T2: действие указано неверно. Чем заменить фиксированную паузу?');
    if (d.T3.cause !== 'product-defect') errors.push('T3: причина указана неверно. Падения T3 не зависят от настроек теста — ищите дефект в продукте.');

    var q = quarantineCheck(st.quarantine);
    if (d.T3.action === 'file-defect') {
      /* основной правильный вариант */
    } else if (d.T3.action === 'quarantine') {
      if (!q.ok) errors.push('T3: временный карантин допустим только с заполненной карточкой — ' + q.errors.join(' '));
    } else {
      errors.push('T3: действие указано неверно. Нужно завести дефект и сохранить первый сбой (или оформить временный карантин с владельцем, сроком, issue и условием выхода).');
    }
    if (errors.length) return { ok: false, errors: errors, q: q };
    return { ok: true, errors: [], q: q, level: q.ok ? 'advanced' : 'basic' };
  }

  function buildFlakyResult(st, grade, model) {
    var s = st.settings;
    var d = st.diag;
    var qOk = quarantineCheck(st.quarantine).ok;
    var level = grade.level;
    var t3Text = d.T3.action === 'quarantine'
      ? 'временный карантин (карточка заполнена)'
      : 'завести дефект и сохранить первый сбой';
    var settingsText = 'данные: ' + (s.isolated ? 'изолированные' : 'общие') +
      '; порядок: ' + ORDER_LABELS[s.order] +
      '; медленная сеть: ' + (s.slowNetwork ? 'вкл' : 'выкл') +
      '; ожидание статуса: ' + (s.waitStatus ? 'вкл' : 'выкл') +
      '; retry: ' + (s.retry ? 'вкл (2 повтора)' : 'выкл');
    var counts = 'T1 ' + model.T1.firstCount + '/20, T2 ' + model.T2.firstCount + '/20, T3 ' + model.T3.firstCount + '/20 первых сбоев';
    var observed = '6/6 выборов верны: T1 — общие данные → изолировать данные; T2 — тайминг и ожидание → ждать статус; T3 — дефект продукта → ' +
      t3Text + '. В модели: ' + counts + ' (' + settingsText + '). Первые сбои T3 (7 и 15) сохранены, retry их не отменяет.';
    var expected = 'T1 — общие данные → изолировать данные; T2 — тайминг и ожидание → заменить паузу на ожидание состояния; T3 — дефект продукта → завести дефект и сохранить первый сбой (карантин допустим только временно, с владельцем, сроком, issue и условием выхода)';
    var entry = {
      type: 'test_run',
      method: 'flaky-diagnostics',
      requirementOrRisk: {
        text: 'Различить причины нестабильности T1–T3 и выбрать корректное действие; retry не лечит причину',
        refs: ['Занятие-11 §6.2', 'слайд 21']
      },
      expected: expected,
      observed: observed,
      conditions: { version: 'учебная модель, seed 11', env: 'offline' },
      status: 'passed',
      decision: 'fix',
      limitation: 'Учебная модель (20 прогонов, seed 11), не реальный прогон сервиса; другие причины нестабильности (сеть, анимации, окружение, часы) не проверялись.',
      provenance: 'own'
    };
    return {
      summary: 'Нестабильность T1–T3: 6/6 выборов верны' + (level === 'advanced' ? ' · карантин T3 оформлен' : ''),
      detail: 'Учебная модель 20 прогонов × 3 теста (seed 11), не реальный прогон сервиса. T1 — общие данные, T2 — тайминг и ожидание, T3 — дефект продукта; retry не устраняет причину.',
      entry: entry,
      autoChecks: {
        correct: 6,
        total: 6,
        level: level,
        t3Fixed: false,
        quarantineValid: qOk,
        choices: {
          T1: { cause: d.T1.cause, action: d.T1.action },
          T2: { cause: d.T2.cause, action: d.T2.action },
          T3: { cause: d.T3.cause, action: d.T3.action }
        },
        settings: { isolated: s.isolated, waitStatus: s.waitStatus, slowNetwork: s.slowNetwork, order: s.order, retry: s.retry },
        firstFails: { T1: model.T1.firstFails.slice(), T2: model.T2.firstFails.slice(), T3: model.T3.firstFails.slice() }
      }
    };
  }

  /* =====================================================================
   * t10-flaky-lab: mount
   * ===================================================================== */

  function mountFlaky(root, api) {
    var h = api.h;
    var state = normalizeFlakyState(api.loadState(null));
    var destroyed = false;
    var cellButtons = [];

    if (state.selected && state.hasRun) {
      var selModel = flakyModel(state.settings);
      var selCell = selModel[state.selected.test] ? selModel[state.selected.test].cells[state.selected.run - 1] : null;
      if (!selCell || !selCell.firstFail) state.selected = null;
    }

    root.appendChild(h('style', null, T10_CSS));
    var wrap = h('div', { class: 't10-root t10-flaky' });
    root.appendChild(wrap);

    function persist() { api.saveState(state); }

    /* --- Панель 1: подпись модели и тесты --- */
    function testDef(id, name, text) {
      return h('div', { class: 't10-testdef' },
        h('h3', null, id + ' · ' + name),
        h('p', { class: 'small' }, text)
      );
    }
    wrap.appendChild(h('section', { class: 'panel t10-section' },
      h('div', { class: 'warn-box t10-model-banner' },
        h('p', null, h('strong', null, 'Это модель, не реальный прогон сервиса. '),
          '20 прогонов × 3 теста, seed 11: падения заданы фиксированными сериями. T2 и T3 — таблицы из §6.2; серии для порядка A→B и B→A — учебные (в отчёте их нет), при изоляции данных порядок не влияет.'),
        h('p', { class: 'small' }, 'Сервис «сохранение → публикация» и три теста учебные: ни один прогон не запускает настоящий браузер, сеть или сервер.')
      ),
      h('div', { class: 't10-testgrid' },
        testDef('T1', 'Свой черновик', 'Сохранить «# План А», опубликовать, открыть. Общий пользователь и общий черновик; тесты идут параллельно.'),
        testDef('T2', 'Статус сохранения', 'Сохранить черновик и проверить статус «Черновик сохранён» после фиксированной паузы 1000 мс; при медленной сети ответ приходит через 1200 мс.'),
        testDef('T3', 'Чужой черновик', 'Другой пользователь открывает чужой черновик; ожидается отказ в доступе.')
      )
    ));

    /* --- Панель 2: панель эксперимента --- */
    var cbIso = h('input', { type: 'checkbox', id: 't10f-iso', checked: state.settings.isolated });
    var cbWait = h('input', { type: 'checkbox', id: 't10f-wait', checked: state.settings.waitStatus });
    var cbSlow = h('input', { type: 'checkbox', id: 't10f-slow', checked: state.settings.slowNetwork });
    var cbRetry = h('input', { type: 'checkbox', id: 't10f-retry', checked: state.settings.retry });
    var orderRadios = {};
    ['parallel', 'ab', 'ba'].forEach(function (key) {
      orderRadios[key] = h('input', {
        type: 'radio', name: 't10f-order', id: 't10f-order-' + key, value: key,
        checked: state.settings.order === key
      });
    });
    var modelStatus = h('p', { class: 'small muted', id: 't10f-status', role: 'status', 'aria-live': 'polite' });
    modelStatus.textContent = state.hasRun
      ? 'Журнал рассчитан для текущих настроек. Запусков модели: ' + state.runs + '.'
      : 'Модель готова. Нажмите «Запустить 20 раз» — журнал появится ниже.';
    var runBtn = h('button', { type: 'button', class: 'btn primary', id: 't10f-run' }, 'Запустить 20 раз');
    wrap.appendChild(h('section', { class: 'panel t10-section', 'aria-labelledby': 't10f-exp-title' },
      h('h2', { id: 't10f-exp-title' }, 'Панель эксперимента'),
      h('fieldset', { class: 't10-fieldset' },
        h('legend', null, 'Настройки тестов'),
        h('div', { class: 't10-toggles' },
          h('label', { class: 't10-toggle', for: 't10f-iso' }, cbIso,
            h('span', null, 'Изолированные данные (отдельный пользователь и черновик на тест)')),
          h('label', { class: 't10-toggle', for: 't10f-wait' }, cbWait,
            h('span', null, 'Ждать статус (web-first) вместо фиксированной паузы')),
          h('label', { class: 't10-toggle', for: 't10f-slow' }, cbSlow,
            h('span', null, 'Медленная сеть ×1,5 (ответ 1200 мс вместо 800 мс)')),
          h('label', { class: 't10-toggle', for: 't10f-retry' }, cbRetry,
            h('span', null, 'Retry = 2 (повторять упавший прогон до двух раз)'))
        )
      ),
      h('fieldset', { class: 't10-fieldset' },
        h('legend', null, 'Порядок выполнения тестов'),
        h('div', { class: 't10-order' },
          h('label', { class: 't10-toggle', for: 't10f-order-parallel' }, orderRadios.parallel,
            h('span', null, 'Параллельно (как в §6.2)')),
          h('label', { class: 't10-toggle', for: 't10f-order-ab' }, orderRadios.ab,
            h('span', null, 'A→B: сначала T1, затем T2')),
          h('label', { class: 't10-toggle', for: 't10f-order-ba' }, orderRadios.ba,
            h('span', null, 'B→A: сначала T2, затем T1'))
        ),
        h('p', { class: 'small muted' },
          'При общих данных порядок меняет набор падений T1: параллельно — 3, 4, 7, 8, 11, 12, 15, 16, 19, 20 (таблица §6.2); A→B — 4, 8, 12, 16, 20; B→A — 2, 3, 5, 6, 9, 10, 13, 14, 17, 18 (фиксированные учебные серии). При «Изолированные данные» порядок не влияет: T1 проходит все 20.')
      ),
      h('div', { class: 't10-actions' }, runBtn),
      modelStatus
    ));

    /* --- Панель 3: журнал и тепловая карта --- */
    var headCards = h('div', { class: 't10-headcards', id: 't10f-headcards' });
    var heatWrap = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Тепловая карта: 20 прогонов, 3 теста' });
    var legend = h('div', { class: 't10-heat-legend' },
      h('span', { class: 't10-legend-item' }, h('span', { class: 't10-legend-cell t10-legend-pass', 'aria-hidden': 'true' }, '✓'), 'успех'),
      h('span', { class: 't10-legend-item' }, h('span', { class: 't10-legend-cell t10-legend-fail', 'aria-hidden': 'true' }, '✗'), 'первое падение'),
      h('span', { class: 't10-legend-item' }, h('span', { class: 't10-legend-cell t10-legend-flaky', 'aria-hidden': 'true' }, '✗'), 'первое падение при retry: ✗ остаётся в журнале как flaky (retry 1)')
    );
    var recordBox = h('div', { class: 't10-feedback', id: 't10f-record', 'aria-live': 'polite' });
    recordBox.hidden = true;
    var runsNote = h('p', { class: 'small muted' });
    wrap.appendChild(h('section', { class: 'panel t10-section', 'aria-labelledby': 't10f-journal-title' },
      h('div', { class: 't10-headline' }, h('h2', { id: 't10f-journal-title' }, 'Журнал прогонов: 20 × 3'), runsNote),
      h('p', { class: 'small muted' }, 'Строки — тесты, столбцы — прогоны 1–20. ✗ — первый сбой; он остаётся в журнале даже при retry. Нажмите на ✗ (кнопка доступна с клавиатуры), чтобы открыть запись о падении.'),
      headCards,
      legend,
      heatWrap,
      recordBox
    ));

    /* --- Панель 4: диагностика и карточка карантина --- */
    function makeSelect(id, options, value, onChange) {
      var sel = h('select', { id: id });
      sel.appendChild(h('option', { value: '' }, '— выберите —'));
      options.forEach(function (opt) {
        sel.appendChild(h('option', { value: opt.value }, opt.label));
      });
      sel.value = value || '';
      sel.addEventListener('change', function () { onChange(sel.value); });
      return sel;
    }

    var diagCards = [];
    var diagDescs = {
      T1: 'Сохранить «# План А», опубликовать, открыть (общий черновик).',
      T2: 'Сохранить черновик и дождаться статуса «Черновик сохранён».',
      T3: 'Другой пользователь открывает чужой черновик; ожидается отказ.'
    };

    function onDiagChange() {
      persist();
      clearNode(diagFeedback);
    }

    ['T1', 'T2', 'T3'].forEach(function (t) {
      var causeSel = makeSelect('t10f-cause-' + t, FLAKY_CAUSES, state.diag[t].cause, function (val) {
        state.diag[t].cause = val;
        onDiagChange();
      });
      var actionSel = makeSelect('t10f-action-' + t, FLAKY_ACTIONS, state.diag[t].action, function (val) {
        state.diag[t].action = val;
        onDiagChange();
      });
      var cardChildren = [
        h('h3', null, t + ' · ' + FLAKY_TEST_NAMES[t]),
        h('p', { class: 'small' }, diagDescs[t]),
        h('div', { class: 'field' }, h('label', { for: 't10f-cause-' + t }, 'Причина ' + t), causeSel),
        h('div', { class: 'field' }, h('label', { for: 't10f-action-' + t }, 'Действие ' + t), actionSel)
      ];
      if (t === 'T3') {
        var fixedCb = h('input', { type: 'checkbox', id: 't10f-t3fixed', checked: state.t3Fixed });
        fixedCb.addEventListener('change', function () {
          state.t3Fixed = fixedCb.checked;
          onDiagChange();
        });
        cardChildren.push(h('label', { class: 't10-toggle', for: 't10f-t3fixed' }, fixedCb,
          h('span', null, 'T3 исправлен: retry убрал проблему (в шапке зелёный итог)')));
      }
      diagCards.push(h('div', { class: 't10-diag-card' }, cardChildren));
    });

    var qOwner = h('input', {
      type: 'text', id: 't10f-q-owner', autocomplete: 'off', value: state.quarantine.owner,
      placeholder: 'Роль или ник ответственного'
    });
    var qIssue = h('input', {
      type: 'text', id: 't10f-q-issue', autocomplete: 'off', value: state.quarantine.issue,
      placeholder: 'Например, BUG-412'
    });
    var qDue = h('input', {
      type: 'date', id: 't10f-q-due', class: 't10-date', value: state.quarantine.due,
      'aria-describedby': 't10f-q-due-hint'
    });
    var qExit = h('textarea', {
      id: 't10f-q-exit', rows: '2', maxlength: '600',
      placeholder: 'Например: дефект закрыт, 20 прогонов подряд зелёные'
    }, state.quarantine.exit);
    qOwner.addEventListener('input', function () { state.quarantine.owner = qOwner.value; onDiagChange(); });
    qIssue.addEventListener('input', function () { state.quarantine.issue = qIssue.value; onDiagChange(); });
    qDue.addEventListener('change', function () { state.quarantine.due = qDue.value; onDiagChange(); });
    qDue.addEventListener('input', function () { state.quarantine.due = qDue.value; onDiagChange(); });
    qExit.addEventListener('input', function () { state.quarantine.exit = qExit.value; onDiagChange(); });
    var qChecks = QUARANTINE_CHECKS.map(function (text, i) {
      var cb = h('input', { type: 'checkbox', id: 't10f-q-check-' + i, checked: !!state.quarantine.checks[i] });
      cb.addEventListener('change', function () {
        state.quarantine.checks[i] = cb.checked;
        onDiagChange();
      });
      return h('label', { class: 't10-toggle', for: 't10f-q-check-' + i }, cb, h('span', null, text));
    });

    var diagFeedback = h('div', { class: 't10-feedback', id: 't10f-feedback', role: 'status', 'aria-live': 'polite' });
    var checkBtn = h('button', { type: 'button', class: 'btn primary', id: 't10f-check' }, 'Проверить диагноз');
    wrap.appendChild(h('section', { class: 'panel t10-section', 'aria-labelledby': 't10f-diag-title' },
      h('h2', { id: 't10f-diag-title' }, 'Диагностика'),
      h('p', { class: 'small muted' }, 'Для каждого теста выберите причину и действие — всего 6 выборов; проверка идёт по ключу. Если включён Retry, помните: первый сбой остаётся в журнале.'),
      h('div', { class: 't10-diag-grid' }, diagCards),
      h('div', { class: 't10-quarantine' },
        h('h3', null, 'Усложнение: карточка карантина для T3'),
        h('p', { class: 'small' }, 'Карантин допустим только как временная мера. Заполните владельца, срок, issue и условие выхода и отметьте чек-лист — тогда действие «временный карантин» будет принято для T3, а карточка засчитает усложнённый уровень.'),
        h('div', { class: 'grid-2' },
          h('div', { class: 'field' }, h('label', { for: 't10f-q-owner' }, 'Владелец карантина'), qOwner),
          h('div', { class: 'field' }, h('label', { for: 't10f-q-issue' }, 'Issue / задача дефекта'), qIssue),
          h('div', { class: 'field' }, h('label', { for: 't10f-q-due' }, 'Срок карантина (не раньше сегодняшнего дня)'), qDue,
            h('small', { id: 't10f-q-due-hint' }, 'Бессрочный карантин недопустим: укажите дату окончания.')),
          h('div', { class: 'field t10-span-2' }, h('label', { for: 't10f-q-exit' }, 'Условие выхода из карантина'), qExit)
        ),
        h('div', { class: 't10-check-list' }, qChecks)
      ),
      h('div', { class: 't10-actions' }, checkBtn),
      diagFeedback
    ));

    /* --- Логика журнала --- */
    function setLive(text) { modelStatus.textContent = text; }

    function readSettings() {
      state.settings = {
        isolated: cbIso.checked,
        waitStatus: cbWait.checked,
        slowNetwork: cbSlow.checked,
        retry: cbRetry.checked,
        order: orderRadios.ba.checked ? 'ba' : (orderRadios.ab.checked ? 'ab' : 'parallel')
      };
    }

    function syncCellButtons() {
      cellButtons.forEach(function (item) {
        var isSel = !!(state.selected && state.selected.test === item.test && state.selected.run === item.run);
        item.el.setAttribute('aria-pressed', isSel ? 'true' : 'false');
      });
    }

    function buildHeadCard(test, row) {
      var pill;
      if (row.firstCount === 0) {
        pill = h('span', { class: 't10-pill t10-pill-ok' }, '✓ 20/20 зелёных, падений нет');
      } else if (state.settings.retry) {
        pill = h('span', { class: 't10-pill t10-pill-ok' }, '✓ 20/20 зелёных с retry 2');
      } else {
        pill = h('span', { class: 't10-pill t10-pill-fail' }, '✗ ' + row.finalFails + '/20 падений');
      }
      var sub = 'Первых сбоев: ' + row.firstCount + '/20';
      if (row.firstCount) sub += ' — прогоны ' + row.firstFails.join(', ');
      var extra = '';
      if (row.firstCount && state.settings.retry) {
        extra = 'В журнале эти прогоны остаются с ✗ и пометкой «flaky (retry 1)»: retry меняет только итог в шапке.';
      }
      return h('div', { class: 't10-headcard' },
        h('div', { class: 't10-headcard-top' },
          h('strong', null, test + ' · ' + FLAKY_TEST_NAMES[test]),
          pill),
        h('p', { class: 'small' }, sub),
        extra ? h('p', { class: 'small muted' }, extra) : null
      );
    }

    function buildHeatTable(model) {
      var headCells = [h('th', { scope: 'col' }, 'Тест')];
      for (var r = 1; r <= 20; r++) headCells.push(h('th', { scope: 'col' }, String(r)));
      var bodyRows = ['T1', 'T2', 'T3'].map(function (test) {
        var row = model[test];
        var tds = row.cells.map(function (cell) {
          if (!cell.firstFail) {
            return h('td', { class: 't10-heat-td' },
              h('span', { class: 't10-cell t10-cell-pass', role: 'img', 'aria-label': 'успех' }, '✓'));
          }
          var label = test + ', прогон ' + cell.run + ': первое падение' +
            (cell.retryUsed ? '; повтор 1 успешен — flaky (retry 1)' : '') + '. Открыть запись.';
          var btn = h('button', {
            type: 'button',
            class: 't10-cell t10-cell-fail' + (cell.retryUsed ? ' t10-cell-flaky' : ''),
            'aria-label': label,
            'aria-pressed': 'false'
          },
            h('span', { 'aria-hidden': 'true' }, '✗'),
            cell.retryUsed ? h('span', { class: 't10-flaky-tag', 'aria-hidden': 'true' },
              h('span', null, 'flaky'), h('span', null, '(retry 1)')) : null
          );
          btn.addEventListener('click', function () { selectCell(test, cell.run); });
          cellButtons.push({ el: btn, test: test, run: cell.run });
          return h('td', { class: 't10-heat-td' }, btn);
        });
        return h('tr', null, h('th', { scope: 'row' }, test), tds);
      });
      return h('table', { class: 'dossier-table t10-heat-table' },
        h('caption', null, 'Тепловая карта: 20 прогонов × 3 теста (учебная модель, seed 11)'),
        h('thead', null, h('tr', null, headCells)),
        h('tbody', null, bodyRows)
      );
    }

    function renderJournal() {
      clearNode(headCards);
      clearNode(heatWrap);
      cellButtons = [];
      runsNote.textContent = state.hasRun
        ? 'Запусков модели: ' + state.runs + ' · показан расчёт для текущих настроек.'
        : 'Прогон ещё не запускался.';
      if (!state.hasRun) {
        heatWrap.appendChild(h('div', { class: 'empty-state' },
          h('p', null, 'Журнал пуст. Нажмите «Запустить 20 раз» в панели эксперимента — появится тепловая карта 20 × 3.')));
        return;
      }
      var model = flakyModel(state.settings);
      ['T1', 'T2', 'T3'].forEach(function (test) {
        headCards.appendChild(buildHeadCard(test, model[test]));
      });
      heatWrap.appendChild(buildHeatTable(model));
      syncCellButtons();
    }

    function selectCell(test, run) {
      state.selected = { test: test, run: run };
      persist();
      syncCellButtons();
      renderRecord();
      var title = document.getElementById('t10f-rec-title');
      if (title) {
        try { title.focus({ preventScroll: true }); } catch (err) { try { title.focus(); } catch (e2) { /* нет фокуса */ } }
        try { title.scrollIntoView({ block: 'nearest' }); } catch (e3) { /* старый браузер */ }
      }
    }

    function renderRecord() {
      clearNode(recordBox);
      if (!state.hasRun) {
        recordBox.hidden = true;
        return;
      }
      recordBox.hidden = false;
      if (!state.selected) {
        recordBox.appendChild(h('p', { class: 'small muted t10-record-hint' },
          'Нажмите на ✗ в тепловой карте (кнопки доступны с клавиатуры), чтобы открыть запись: шаг, ожидание, наблюдение и сообщение.'));
        return;
      }
      var rec = flakyRecord(state.selected.test, state.selected.run, state.settings);
      var retryText;
      if (rec.retryUsed) {
        retryText = 'Первый сбой сохранён; повтор 1 прошёл успешно → ячейка помечена «✗ flaky (retry 1)», в шапке итог зелёный.';
        if (rec.test === 'T3') retryText += ' Причина (дефект продукта) не устранена: retry лишь маскирует её.';
      } else {
        retryText = 'Повторов не было: прогон засчитан как падение.';
      }
      recordBox.appendChild(h('div', { class: 't10-record' },
        h('h3', { id: 't10f-rec-title', tabindex: '-1' }, 'Запись: ' + rec.test + ', прогон ' + rec.run),
        h('dl', { class: 't10-dl' },
          h('dt', null, 'Шаг'), h('dd', null, rec.step),
          h('dt', null, 'Ожидание'), h('dd', null, rec.expected),
          h('dt', null, 'Наблюдение'), h('dd', null, rec.observed),
          h('dt', null, 'Сообщение'), h('dd', null, h('code', { class: 't10-code' }, rec.message)),
          h('dt', null, 'Первый сбой и retry'), h('dd', null, retryText)
        ),
        h('p', { class: 'small muted', style: { marginTop: '8px' } }, rec.detail)
      ));
    }

    function onSettingsChange() {
      readSettings();
      state.selected = null;
      clearNode(diagFeedback);
      persist();
      if (state.hasRun) {
        renderJournal();
        renderRecord();
        var m = flakyModel(state.settings);
        setLive('Настройки изменены — модель пересчитана: T1 — ' + m.T1.firstCount + '/20, T2 — ' + m.T2.firstCount +
          '/20, T3 — ' + m.T3.firstCount + '/20 первых сбоев. Это модель, не реальный прогон сервиса.');
      } else {
        setLive('Настройки изменены. Нажмите «Запустить 20 раз».');
      }
    }

    [cbIso, cbWait, cbSlow, cbRetry].forEach(function (cb) { cb.addEventListener('change', onSettingsChange); });
    ['parallel', 'ab', 'ba'].forEach(function (key) { orderRadios[key].addEventListener('change', onSettingsChange); });

    runBtn.addEventListener('click', function () {
      readSettings();
      state.hasRun = true;
      state.runs += 1;
      state.selected = null;
      clearNode(diagFeedback);
      persist();
      renderJournal();
      renderRecord();
      var m = flakyModel(state.settings);
      var summary = 'Запуск №' + state.runs + ': 20 прогонов × 3 теста. Первых сбоев: T1 — ' + m.T1.firstCount +
        '/20, T2 — ' + m.T2.firstCount + '/20, T3 — ' + m.T3.firstCount + '/20. Это модель, не реальный прогон сервиса.';
      setLive(summary);
      api.setResult(summary, 'info');
    });

    /* --- Логика диагностики --- */
    function checkDiagnosis() {
      clearNode(diagFeedback);
      if (!state.hasRun) {
        fillFeedback(diagFeedback, 'error', h('p', null,
          h('strong', null, 'Сначала запустите модель: '),
          'нажмите «Запустить 20 раз» — диагноз нужно подтверждать журналом, а не угадывать.'));
        api.setResult('Диагноз не принят: журнал прогонов ещё пуст. Нажмите «Запустить 20 раз».', 'error');
        return;
      }
      var grade = gradeFlaky(state);
      if (!grade.ok) {
        fillFeedback(diagFeedback, 'error', [
          h('p', null, h('strong', null, 'Диагноз не принят. '), 'Исправьте замечания и проверьте снова:'),
          h('ul', null, grade.errors.map(function (e) { return h('li', null, e); }))
        ]);
        api.setResult('Диагноз не принят: ' + (grade.errors.length === 1
          ? grade.errors[0]
          : 'замечаний — ' + grade.errors.length + ', первое: ' + grade.errors[0]), 'error');
        return;
      }
      var model = flakyModel(state.settings);
      var t3Quarantine = state.diag.T3.action === 'quarantine';
      var t3Text = t3Quarantine
        ? 'дефект продукта → временный карантин (карточка заполнена)'
        : 'дефект продукта → завести дефект и сохранить первый сбой';
      fillFeedback(diagFeedback, 'ok', [
        h('p', null, h('strong', null, 'Диагноз верен: 6/6 выборов. '),
          'T1 — общие данные → изолировать данные; T2 — тайминг и ожидание → заменить паузу на ожидание состояния; T3 — ' + t3Text + '.'),
        h('p', { class: 'small' }, grade.level === 'advanced'
          ? 'Усложнение выполнено: карточка карантина T3 заполнена (владелец, срок, issue, условие выхода и чек-лист).'
          : 'Усложнение (необязательно): заполните карточку карантина T3 — владельца, срок, issue, условие выхода и чек-лист.')
      ]);
      api.setResult('Диагноз верен: 6/6 выборов.' + (grade.level === 'advanced' ? ' Усложнение: карточка карантина заполнена.' : ''), 'ok');
      if (levelRank(grade.level) > levelRank(state.recordedLevel)) {
        state.recordedLevel = grade.level;
        persist();
        var built = buildFlakyResult(state, grade, model);
        api.complete({
          summary: built.summary,
          detail: built.detail,
          entry: built.entry,
          autoChecks: built.autoChecks
        });
      }
    }
    checkBtn.addEventListener('click', checkDiagnosis);

    /* --- Начальная отрисовка --- */
    renderJournal();
    renderRecord();

    return function () {
      destroyed = true;
    };
  }

  /* =====================================================================
   * Регистрация занятия 10
   * ===================================================================== */

  Q.registerLesson({
    id: 't10',
    number: 10,
    slug: 'autotests',
    title: 'Автотесты: уровни, изоляция, мутанты',
    summary: 'Соберите набор проверок, который убивает 6 учебных мутантов renderB и не падает на эталоне, и разберите 20 прогонов трёх нестабильных тестов: причины, retry, карантин.',
    minutes: 80,
    source: SOURCE,
    trainers: [
      {
        id: 't10-mutants',
        kind: 'flagship',
        minutes: 13,
        title: 'Выживание мутанта: собери набор для renderB',
        goal: 'Соберите проверки с ожиданиями из R1–R6, убейте все 6 учебных мутантов renderB при 0 ложных срабатываний на эталоне и объясните, какой вход различает поведение; усложнение — уложиться в 3 проверки.',
        keywords: 'мутационное тестирование, мутанты, renderB, R1–R6, оракул, контрпример, Blob Worker, набор проверок',
        context: [
          'renderB — чистая функция из konspekt-app: превращает обычный текст в HTML-фрагмент. Правила R1–R6 полностью на экране, знать прошлое занятие не нужно.',
          'Мутант — намеренно испорченная копия функции. Проверка убивает мутанта, если на эталоне она проходит, а на мутанте даёт другой результат (или другое исключение).',
          'В стартовом наборе уже есть T0-1 («# План» → «<h1>План</h1>») и T0-2 («  текст  » → «<p>  текст  </p>»). T0-1 зелёный на эталоне, но не убивает ни одного мутанта; T0-2 убивает M4.'
        ],
        theory: [
          { title: 'R1–R6 — оракул', text: 'Ожидание берётся из требования, а не из текущего вывода функции. R1 задаёт заголовок только для точного «# », R2 — абзац с сохранением пробелов и символов, R3 — LF/CRLF и пустой вход, R4 — экранирование &, <, >, R5 — чистоту, R6 — TypeError на нестроковый вход.' },
          { title: 'Как считается убийство', text: 'refPass = эталон дал ожидаемое. killed = refPass и поведение мутанта отличается (значением или фактом/типом исключения). Проверка с неверным ожиданием эталона даёт ложное срабатывание (refPass=false) и в зачёт не идёт.' },
          { title: 'Почему зелёный тест не равен обнаружению', text: 'Тест «# План» проходит на эталоне и на M1, потому что M1 меняет только условие начала строки. Нужен вход, который начинается с #, но не с «# ». « #x» не различает M1: первый символ — пробел.' },
          { title: 'Учебная модель', text: 'Эталон — копия konspekt-app/lib/renderB.js; 6 мутантов — учебные. Сервер, полный Markdown и браузер не запускаются; мутация — не отчёт покрытия.' }
        ],
        hints: [
          'Мутант убит, если проверка проходит на эталоне и даёт другой результат на мутанте. Зелёный тест сам по себе ничего не доказывает: T0-1 проходит на эталоне, но не убивает ни одного мутанта. Сначала нажмите «Запустить» на стартовом наборе и посмотрите карту мутантов.',
          'M1: нужен вход, который начинается с «#», но не с «# » (например, «#План» или «##»). M2: нужен вход с переводом строки CRLF. M3: нужны символы < или >. M5: нужен пустой вход. M6: нужен нестроковый вход. M4 уже убит стартовым T0-2.',
          'Образец усложнения (3 проверки): удалите T0-1 и T0-2 и добавьте: вход «#План\\r\\n<b>  текст  » с ожиданием «<p>#План</p>\\n<p>&lt;b&gt;  текст  </p>» (убивает M1–M4); вход «» с ожиданием «» (M5); вход 42 с типом «ожидается TypeError» (M6).'
        ],
        source: SOURCE,
        modelNote: 'Учебная модель: эталон renderB и 6 намеренных мутантов зафиксированы в коде страницы и в исходнике Blob Worker; сервер, Markdown и браузер не запускаются. Расчёт — Blob Worker (таймаут 1500 мс) или синхронный fallback.',
        mount: mountMutants
      },
      {
        id: 't10-flaky-lab',
        kind: 'short',
        minutes: 6,
        title: 'Нестабильность под микроскопом: 20 прогонов',
        goal: 'По журналу 20 прогонов трёх тестов различите общие данные, тайминг и ожидание и дефект продукта, выберите корректные действия и не попадитесь на retry; усложнение — оформите временный карантин T3.',
        keywords: 'flaky, нестабильность, retry, карантин, изоляция данных, web-first, тайминг, дефект продукта',
        context: [
          'Три теста учебного сервиса «сохранение → публикация»: T1 сохраняет и открывает свой черновик, T2 ждёт статус сохранения, T3 проверяет отказ в доступе к чужому черновику.',
          'Это модель, а не реальный прогон сервиса: 20 прогонов заданы фиксированными сериями (seed 11). T2 и T3 взяты из таблицы §6.2; серии порядка A→B и B→A — учебные.',
          '✓ — успех, ✗ — первый сбой. Retry перезапускает упавший прогон, но первый сбой остаётся в журнале с пометкой flaky (retry 1).'
        ],
        theory: [
          { title: 'Причины нестабильности', text: 'Общие данные (тесты перезаписывают черновик друг друга), тайминг и ожидание (фиксированная пауза короче ответа), дефект продукта (редкая гонка), хрупкий локатор. Разные причины требуют разных действий.' },
          { title: 'Retry — диагностика, а не лечение', text: 'Повтор может сделать итог зелёным, но причина не исчезает. Первый сбой нужно сохранить и разобрать: для дефекта продукта — завести дефект, а не «исправлять» тест.' },
          { title: 'Карантин', text: 'Временная мера: владелец, срок, issue и измеримое условие выхода. Бессрочный test.skip маскирует дефект; карантин не заменяет исправление.' },
          { title: 'Порядок и изоляция', text: 'При общих данных порядок меняет, какие прогоны T1 падают (параллельно — таблица §6.2; A→B и B→A — фиксированные учебные серии). Изоляция данных убирает падения T1 при любом порядке; ожидание статуса убирает падения T2 даже при медленной сети; T3 падает при любых настройках.' }
        ],
        hints: [
          'Сравните, что меняется при переключении: «Изолированные данные» убирает падения T1, «Ждать статус» — падения T2, а T3 падает при любых настройках. Не забудьте снова нажать «Запустить 20 раз» после первого запуска, если журнал ещё пуст.',
          'Посмотрите на сообщение и шаг упавшего прогона: T1 получает чужой заголовок «План Б», T2 не дожидается статуса за 1000 мс, T3 открывает чужой черновик вместо отказа.',
          'Ключ: T1 — общие данные → изолировать данные; T2 — тайминг и ожидание → заменить паузу на ожидание состояния; T3 — дефект продукта → завести дефект и сохранить первый сбой (карантин допустим только временно, с владельцем, сроком, issue, условием выхода и чек-листом). Retry не лечит причину.'
        ],
        source: SOURCE,
        modelNote: 'Учебная модель, seed 11: это не реальный прогон сервиса. Падения T2 и T3 — по таблице §6.2; серии для порядка A→B и B→A — фиксированные учебные серии; порядок не влияет при изоляции данных.',
        mount: mountFlaky
      }
    ]
  });
})();
