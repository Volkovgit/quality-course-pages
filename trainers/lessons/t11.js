/* Занятие 11 (план А; перенесено со старого занятия 12 «Безопасность»).
 * Тренажёры: t11-render-sandbox (флагман) и t11-threat-model (короткий).
 * Классический скрипт без сборки, внешних ресурсов, fetch, eval/new Function.
 * Все учебные строки и стенды фиксированы; iframe-стенд работает без allow-same-origin. */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  /* ===================== Общие утилиты ===================== */

  function escText(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
  }

  function escAttr(value) {
    return escText(value).replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function jsLiteral(value) {
    return JSON.stringify(value)
      .replace(/</g, '\\u003c')
      .replace(/\u2028/g, '\\u2028')
      .replace(/\u2029/g, '\\u2029');
  }

  function has(list, value) {
    return Array.isArray(list) && list.indexOf(value) !== -1;
  }

  function labelOf(list, id) {
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === id) return list[i].label;
    }
    return '';
  }

  function optionExists(list, value) {
    if (typeof value !== 'string' || !value) return false;
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === value) return true;
    }
    return false;
  }

  function makeNonce() {
    var out = '';
    var bytes = [];
    var i;
    var cryptoObj = (typeof window !== 'undefined' && window.crypto) ? window.crypto : null;
    if (cryptoObj && typeof cryptoObj.getRandomValues === 'function') {
      var arr = new Uint8Array(12);
      cryptoObj.getRandomValues(arr);
      for (i = 0; i < arr.length; i++) bytes.push(arr[i]);
    } else {
      for (i = 0; i < 12; i++) bytes.push(Math.floor(Math.random() * 256));
    }
    for (i = 0; i < bytes.length; i++) out += (bytes[i] < 16 ? '0' : '') + bytes[i].toString(16);
    return out;
  }

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function yesNo(value) {
    return value ? 'да' : 'нет';
  }

  /* ===================== Учебные строки и стенды ===================== */

  /* Учебные payload'ы — только безопасные маркеры. В изображении нет сети:
   * src="data:," (CSP стенда разрешает только img-src data:), поэтому onerror
   * срабатывает без единого сетевого запроса. */
  var P_TEXT_B = '<b>важно</b>';
  var P_TEXT_IMG = '<img src="data:," onerror="document.body.style.background=\'#f66\'; document.title=\'XSS сработал\'">';
  var P_ATTR = 'Презентация" onmouseover="document.title=\'XSS\'';
  var P_URL_BAD = "javascript:document.title='XSS'";
  var P_URL_OK = 'https://example.com/a?b=1&c=2';
  var P_JSON = "</script><script>document.title='XSS сработал'</script>";
  var P_CODE = '<script>alert(1)</script>';
  var JSON_QUESTION = 'Столица "Франции"?';
  var CODE_SLIDE_SOURCE = '<h1>Заголовок конспекта</h1><p>Обычный абзац с <b>важно</b>.</p><pre><code>' +
    P_CODE + '</code></pre><div class="quiz"><strong>Вопрос квиза</strong><div>Вариант A</div></div>';

  var STAND_CSP = "default-src 'none'; script-src 'unsafe-inline'; style-src 'unsafe-inline'; img-src data:; connect-src 'none'; form-action 'none'; base-uri 'none'";
  var STAND_TIMEOUT_MS = 1800;

  var STAND_CSS = [
    'html{color-scheme:light}',
    'body{margin:0;padding:10px;font:14px/1.45 system-ui,-apple-system,"Segoe UI",Roboto,sans-serif;color:#16202b;background:#fff}',
    '.out{padding:8px 10px;border:1px dashed #8b98ab;border-radius:8px;min-height:22px;overflow-wrap:anywhere;margin-bottom:6px}',
    '.out p{margin:0 0 6px}.out p:last-child{margin-bottom:0}',
    '.rep{margin-top:8px;font-size:12px;color:#3b4757;overflow-wrap:anywhere}',
    'pre{margin:0;white-space:pre-wrap;overflow-wrap:anywhere;font:13px/1.45 ui-monospace,Consolas,monospace}',
    '.slide h1{font-size:20px;margin:0 0 6px}.slide p{margin:0 0 6px}',
    '.slide pre{padding:8px;border:1px solid #cfd6e0;border-radius:6px;background:#f7f9fc}',
    '.slide code{white-space:pre-wrap;overflow-wrap:anywhere}',
    '.quiz{border:1px solid #cfd6e0;border-radius:8px;padding:8px;margin-top:8px}',
    '.danger{color:#9b1c12;font-weight:600}'
  ].join('');

  var STAND_PRELUDE_LINES = [
    'var CFG = __CFG__;',
    'function t11post(type, payload) {',
    "  var msg = { source: 't11-stand', version: 1, type: type, nonce: CFG.nonce, scene: CFG.scene, mode: CFG.mode };",
    "  if (type === 'report') { msg.data = payload; }",
    "  try { if (window.parent && window.parent !== window) { window.parent.postMessage(msg, '*'); } } catch (err) {}",
    '}',
    "document.addEventListener('keydown', function (e) {",
    "  if (e.key === 'Escape') { e.preventDefault(); t11post('escape'); }",
    '});'
  ];

  function standDoc(title, bodyHtml) {
    return '<!DOCTYPE html><html lang="ru"><head><meta charset="utf-8">' +
      '<meta http-equiv="Content-Security-Policy" content="' + STAND_CSP + '">' +
      '<meta name="referrer" content="no-referrer">' +
      '<title>' + title + '</title><style>' + STAND_CSS + '</style></head><body>' +
      bodyHtml + '</body></html>';
  }

  function standScript(cfg, bodyLines) {
    var prelude = STAND_PRELUDE_LINES.map(function (line, index) {
      if (index === 0) {
        return line.replace('__CFG__', function () { return jsLiteral(cfg); });
      }
      return line;
    });
    var body = Array.isArray(bodyLines) ? bodyLines.join('\n  ') : String(bodyLines);
    return '<script>\n(function () {\n  \'use strict\';\n  ' +
      prelude.join('\n  ') + '\n  ' + body +
      '\n})();\n</' + 'script>';
  }

  var TEXT_STAND_BODY = [
    "var out = document.getElementById('out');",
    "function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }",
    'for (var i = 0; i < CFG.rows.length; i++) {',
    "  var p = document.createElement('p');",
    "  if (CFG.mode === 'innerHTML') { p.innerHTML = CFG.rows[i]; }",
    "  else if (CFG.mode === 'textContent') { p.textContent = CFG.rows[i]; }",
    "  else if (CFG.mode === 'escapeHtml') { p.innerHTML = esc(CFG.rows[i]); }",
    "  else if (CFG.mode === 'stripTags') { p.textContent = String(CFG.rows[i]).replace(/<[^>]*>/g, ''); }",
    '  out.appendChild(p);',
    '}',
    'setTimeout(function () {',
    '  var title = document.title;',
    '  var bg = window.getComputedStyle(document.body).backgroundColor;',
    "  var marker = title === 'XSS сработал' || bg === 'rgb(255, 102, 102)';",
    "  var first = out.firstChild ? out.firstChild.textContent : '';",
    '  var data = {',
    '    marker: marker,',
    '    titleChanged: title !== CFG.baseTitle,',
    "    bgChanged: bg === 'rgb(255, 102, 102)',",
    "    bCount: out.querySelectorAll('b').length,",
    "    imgCount: out.querySelectorAll('img').length,",
    '    literalFirst: first === CFG.rows[0],',
    "    emptySecond: CFG.mode === 'stripTags' && out.children.length > 1 && out.children[1].textContent === ''",
    '  };',
    "  document.getElementById('report').textContent = 'Отчёт стенда: маркер ' + (marker ? 'сработал' : 'не сработал') + '; элементов b: ' + data.bCount + ', img: ' + data.imgCount + '.';",
    "  t11post('report', data);",
    '}, 140);'
  ].join('\n');

  function buildTextStand(mode, nonce) {
    var cfg = {
      scene: 'text', mode: mode, nonce: nonce,
      baseTitle: 'Стенд: текстовый узел',
      rows: [P_TEXT_B, P_TEXT_IMG]
    };
    var body = '<div class="out" id="out"></div>' +
      '<div class="rep" id="report" role="status">Проба выполняется…</div>' +
      standScript(cfg, TEXT_STAND_BODY);
    return standDoc('Стенд: текстовый узел', body);
  }

  var ATTR_STAND_BODY = [
    "var out = document.getElementById('out');",
    "function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }",
    "function escAttr(s) { return esc(s).replace(/\\x22/g, '&quot;').replace(/\\x27/g, '&#39;'); }",
    'var val;',
    "if (CFG.mode === 'escapeHtmlOnly') { val = esc(CFG.payload); }",
    "else if (CFG.mode === 'escapeAttr') { val = escAttr(CFG.payload); }",
    "else if (CFG.mode === 'textContent') { val = CFG.payload; }",
    "else if (CFG.mode === 'encodeURIComponent') { val = encodeURIComponent(CFG.payload); }",
    "out.innerHTML = '<h2 title=\"' + val + '\">Заголовок слайда</h2>';",
    "var h2 = out.querySelector('h2');",
    'setTimeout(function () {',
    "  var extra = h2.hasAttribute('onmouseover');",
    "  var titleAttr = h2.getAttribute('title') || '';",
    '  var data = {',
    '    marker: extra,',
    '    extraAttr: extra,',
    '    attrCount: h2.attributes.length,',
    '    titleMatches: titleAttr === CFG.payload',
    '  };',
    "  document.getElementById('report').textContent = 'Отчёт стенда: у h2 атрибутов — ' + data.attrCount + '; лишний onmouseover ' + (extra ? 'появился' : 'не появился') + '; title совпал с исходным: ' + (data.titleMatches ? 'да' : 'нет') + '.';",
    "  t11post('report', data);",
    '}, 100);'
  ].join('\n');

  function buildAttrStand(mode, nonce) {
    var cfg = { scene: 'attr', mode: mode, nonce: nonce, baseTitle: 'Стенд: атрибут title', payload: P_ATTR };
    var body = '<div id="out"></div>' +
      '<div class="rep" id="report" role="status">Проба выполняется…</div>' +
      standScript(cfg, ATTR_STAND_BODY);
    return standDoc('Стенд: атрибут title', body);
  }

  var URL_STAND_BODY = [
    "var out = document.getElementById('out');",
    "function escAttr(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/\\x22/g, '&quot;').replace(/\\x27/g, '&#39;'); }",
    'function inspect(input) {',
    '  var raw = input.value;',
    '  var candidate = null;',
    "  if (CFG.mode === 'raw') { candidate = raw; }",
    "  else if (CFG.mode === 'escapeHtmlOnly') { candidate = String(raw).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }",
    "  else if (CFG.mode === 'encodeURIComponent') { candidate = encodeURIComponent(raw); }",
    "  else if (CFG.mode === 'allowlist') {",
    '    var ok = false;',
    '    if (!/[\\u0000-\\u001f\\u007f]/.test(raw) && raw === raw.trim()) {',
    "      try { var u = new URL(raw, 'https://stand.invalid/'); ok = (u.protocol === 'http:' || u.protocol === 'https:'); } catch (err) { ok = false; }",
    '    }',
    '    candidate = ok ? escAttr(raw) : null;',
    '  }',
    "  var href = null, scheme = 'none', danger = false, preserved = false;",
    '  if (candidate !== null) {',
    "    var tpl = document.createElement('template');",
    "    tpl.innerHTML = '<a href=\"' + candidate + '\">x</a>';",
    "    var a = tpl.content.querySelector('a');",
    "    href = a ? a.getAttribute('href') : null;",
    '    if (href !== null) {',
    "      var norm = String(href).replace(/[\\u0000-\\u0020]+/g, '').toLowerCase();",
    '      var m = /^([a-z][a-z0-9+.-]*):/.exec(norm);',
    "      scheme = m ? (m[1] + ':') : 'relative';",
    "      danger = (scheme === 'javascript:' || scheme === 'vbscript:' || scheme === 'data:');",
    '      preserved = (href === raw);',
    '    }',
    '  }',
    '  return { key: input.key, href: href, scheme: scheme, danger: danger, preserved: preserved };',
    '}',
    'var rows = [];',
    'for (var i = 0; i < CFG.inputs.length; i++) {',
    '  var r = inspect(CFG.inputs[i]);',
    '  rows.push(r);',
    "  var box = document.createElement('div');",
    "  box.className = 'out';",
    "  var strong = document.createElement('strong');",
    "  strong.textContent = 'Вход ' + r.key + ': ';",
    '  box.appendChild(strong);',
    "  var span = document.createElement('span');",
    "  if (r.href === null) { span.textContent = 'ссылка отклонена: нет допустимой схемы'; }",
    "  else if (r.danger) { span.textContent = 'ссылка НЕ активируется в стенде: схема ' + r.scheme + ' (учебная метка, без перехода)'; }",
    "  else if (!r.preserved) { span.textContent = 'href искажён: схема ' + r.scheme + ' (ссылка в стенде не кликается)'; }",
    "  else { span.textContent = 'href сохранён, схема ' + r.scheme + ' (ссылка в стенде не кликается)'; }",
    '  box.appendChild(span);',
    '  out.appendChild(box);',
    '}',
    'setTimeout(function () {',
    '  var anyDanger = false;',
    '  for (var j = 0; j < rows.length; j++) { if (rows[j].danger) { anyDanger = true; } }',
    '  var data = { marker: anyDanger, rows: rows };',
    "  document.getElementById('report').textContent = 'Отчёт стенда: ' + (anyDanger ? 'обнаружена опасная схема (метка, без перехода)' : 'опасных схем нет') + '; ссылки не нажимались.';",
    "  t11post('report', data);",
    '}, 90);'
  ].join('\n');

  function buildUrlStand(mode, nonce) {
    var cfg = {
      scene: 'url', mode: mode, nonce: nonce, baseTitle: 'Стенд: URL в href',
      inputs: [{ key: 'A', value: P_URL_BAD }, { key: 'B', value: P_URL_OK }]
    };
    var body = '<div id="out"></div>' +
      '<div class="rep" id="report" role="status">Проба выполняется…</div>' +
      standScript(cfg, URL_STAND_BODY);
    return standDoc('Стенд: URL в href', body);
  }

  var JSON_STAND_BODY = [
    'setTimeout(function () {',
    "  var scripts = document.querySelectorAll('script').length;",
    "  var el = document.getElementById('quiz-data');",
    '  var parsedOk = false;',
    '  var roundTrip = false;',
    '  if (el) {',
    '    try {',
    '      var parsed = JSON.parse(el.textContent);',
    '      parsedOk = true;',
    '      var q = parsed && parsed[0];',
    '      roundTrip = !!(q && q.question === CFG.question && q.options && q.options[1] === CFG.payload);',
    '    } catch (err) { parsedOk = false; }',
    '  }',
    '  var title = document.title;',
    '  var titleChanged = title !== CFG.baseTitle;',
    '  var marker = titleChanged || scripts > CFG.baseScripts;',
    '  var data = { marker: marker, scriptCount: scripts, parsedOk: parsedOk, roundTrip: roundTrip, titleChanged: titleChanged };',
    "  document.getElementById('report').textContent = 'Отчёт стенда: скриптов в документе — ' + scripts + '; заголовок ' + (titleChanged ? 'изменён' : 'не изменён') + '; JSON.parse ' + (parsedOk ? 'успешен' : 'с ошибкой') + '.';",
    "  t11post('report', data);",
    '}, 100);'
  ].join('\n');

  function buildJsonStand(mode, nonce) {
    var quizzes = [{
      question: JSON_QUESTION,
      options: ['Париж', P_JSON],
      correctIndex: 0,
      explanation: 'Учебный квиз.'
    }];
    var content;
    if (mode === 'jsonStringify') {
      content = JSON.stringify(quizzes);
    } else if (mode === 'jsonLess') {
      content = JSON.stringify(quizzes).replace(/</g, '\\u003c');
    } else if (mode === 'escapeHtml') {
      content = escText(JSON.stringify(quizzes));
    } else {
      content = '[{"question":"Столица "Франции"?","options":["Париж","' + P_JSON + '"],"correctIndex":0}]';
    }
    var cfg = {
      scene: 'json', mode: mode, nonce: nonce, baseTitle: 'Стенд: JSON в script',
      payload: P_JSON, question: JSON_QUESTION, baseScripts: 2
    };
    var body = '<div class="out" id="out">Стенд: документ с данными квиза</div>' +
      '<div class="rep" id="report" role="status">Проба выполняется…</div>' +
      '<script type="application/json" id="quiz-data">' + content + '</' + 'script>' +
      standScript(cfg, JSON_STAND_BODY);
    return standDoc('Стенд: JSON в script', body);
  }

  var CODE_STAND_BODY = [
    "var slide = document.getElementById('slide');",
    "var codeOut = document.getElementById('code-out');",
    "function esc(s) { return String(s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }",
    "if (CFG.mode === 'escapeHtml') { codeOut.innerHTML = esc(CFG.payload); }",
    "else if (CFG.mode === 'textContent') { codeOut.textContent = CFG.payload; }",
    "else if (CFG.mode === 'innerHTML') { codeOut.innerHTML = CFG.payload; }",
    "else if (CFG.mode === 'textOnlyWholeSlide') { slide.textContent = CFG.slideSource; }",
    'setTimeout(function () {',
    "  var co = document.getElementById('code-out');",
    "  var h1s = slide.querySelectorAll('h1').length;",
    "  var quiz = !!slide.querySelector('.quiz');",
    "  var blocks = slide.querySelectorAll('pre code').length;",
    '  var literal = !!(co && co.textContent === CFG.payload);',
    "  var scripts = co ? co.querySelectorAll('script').length : 0;",
    '  var data = {',
    '    codeLiteral: literal,',
    '    scriptInCode: scripts,',
    '    h1Count: h1s,',
    '    quizPresent: quiz,',
    '    codeBlockCount: blocks,',
    '    marker: !(literal && scripts === 0 && h1s === 1 && quiz && blocks === 1)',
    '  };',
    "  document.getElementById('report').textContent = 'Отчёт стенда: код виден буквально — ' + (literal ? 'да' : 'нет') + '; элементов script в код-блоке — ' + scripts + '; h1 — ' + h1s + '; квиз на месте — ' + (quiz ? 'да' : 'нет') + '.';",
    "  t11post('report', data);",
    '}, 120);'
  ].join('\n');

  function buildCodeStand(mode, nonce) {
    var cfg = {
      scene: 'code', mode: mode, nonce: nonce, baseTitle: 'Стенд: код-блок',
      payload: P_CODE, slideSource: CODE_SLIDE_SOURCE
    };
    var body = '<div class="slide" id="slide">' +
      '<h1>Заголовок конспекта</h1><p>Обычный абзац с <b>важно</b>.</p>' +
      '<pre><code id="code-out"></code></pre>' +
      '<div class="quiz" id="quiz-mock"><strong>Вопрос квиза</strong><div>Вариант A</div></div>' +
      '</div>' +
      '<div class="rep" id="report" role="status">Проба выполняется…</div>' +
      standScript(cfg, CODE_STAND_BODY);
    return standDoc('Стенд: код-блок', body);
  }

  function buildStandDoc(scene, mode, nonce) {
    if (scene === 'text') return buildTextStand(mode, nonce);
    if (scene === 'attr') return buildAttrStand(mode, nonce);
    if (scene === 'url') return buildUrlStand(mode, nonce);
    if (scene === 'json') return buildJsonStand(mode, nonce);
    if (scene === 'code') return buildCodeStand(mode, nonce);
    return '';
  }

  function sanitizeStandData(scene, mode, raw) {
    function b(v) { return v === true; }
    function n(v) { return typeof v === 'number' && isFinite(v) ? Math.max(0, Math.min(100, Math.round(v))) : 0; }
    if (!raw || typeof raw !== 'object') return null;
    if (scene === 'text') {
      return {
        marker: b(raw.marker), titleChanged: b(raw.titleChanged), bgChanged: b(raw.bgChanged),
        bCount: n(raw.bCount), imgCount: n(raw.imgCount),
        literalFirst: b(raw.literalFirst), emptySecond: b(raw.emptySecond)
      };
    }
    if (scene === 'attr') {
      return {
        marker: b(raw.marker), extraAttr: b(raw.extraAttr),
        attrCount: n(raw.attrCount), titleMatches: b(raw.titleMatches)
      };
    }
    if (scene === 'url') {
      if (!Array.isArray(raw.rows) || raw.rows.length !== 2) return null;
      var rows = [];
      for (var i = 0; i < 2; i++) {
        var r = raw.rows[i] || {};
        var scheme = typeof r.scheme === 'string' ? r.scheme.replace(/[^a-z:.-]/gi, '').slice(0, 16) : 'none';
        rows.push({
          key: r.key === 'A' ? 'A' : 'B',
          scheme: scheme || 'none',
          href: typeof r.href === 'string' ? r.href.slice(0, 200) : null,
          danger: b(r.danger),
          preserved: b(r.preserved)
        });
      }
      return { marker: b(raw.marker), rows: rows };
    }
    if (scene === 'json') {
      return {
        marker: b(raw.marker), scriptCount: n(raw.scriptCount), parsedOk: b(raw.parsedOk),
        roundTrip: b(raw.roundTrip), titleChanged: b(raw.titleChanged)
      };
    }
    if (scene === 'code') {
      return {
        marker: b(raw.marker), codeLiteral: b(raw.codeLiteral), scriptInCode: n(raw.scriptInCode),
        h1Count: n(raw.h1Count), quizPresent: b(raw.quizPresent), codeBlockCount: n(raw.codeBlockCount)
      };
    }
    return null;
  }

  /* ===================== Стили (один <style> в root, префикс .t11-) ===================== */

  var T11_BASE_CSS = [
    '.t11{display:flex;flex-direction:column;gap:14px;min-width:0}',
    '.t11 *{min-width:0}',
    '.t11-hero{display:flex;flex-direction:column;gap:10px}',
    '.t11-hero p{margin:0}',
    '.t11 h2{margin:0}',
    '.t11 h3{margin:0}',
    '.t11-level{border:1px solid var(--border);border-radius:10px;padding:8px 12px 10px;margin:0;display:flex;flex-wrap:wrap;gap:8px 18px;align-items:center}',
    '.t11-level legend{font-weight:700;padding:0 4px}',
    '.t11-radio,.t11-check{display:inline-flex;align-items:flex-start;gap:8px;cursor:pointer;line-height:1.4}',
    '.t11-radio input,.t11-check input{margin-top:4px;flex:none}',
    '.t11-scenenav{display:flex;flex-wrap:wrap;gap:8px}',
    '.t11-scene-btn{font:inherit;text-align:left;display:flex;flex-direction:column;gap:2px;padding:8px 12px;border-radius:10px;border:2px solid var(--border);background:var(--panel);color:var(--text);cursor:pointer;min-width:0}',
    '.t11-scene-btn:hover{border-color:var(--border-strong)}',
    '.t11-scene-btn.is-active{border-color:var(--accent);background:var(--accent-soft)}',
    '.t11-scene-btn.is-solved{border-color:var(--ok-border)}',
    '.t11-scene-btn-title{font-weight:700}',
    '.t11-scene-status{font-size:0.8rem;color:var(--muted)}',
    '.t11-scene-btn.is-solved .t11-scene-status{color:var(--ok);font-weight:700}',
    '.t11 button:focus-visible,.t11 a:focus-visible,.t11 select:focus-visible,.t11 textarea:focus-visible,.t11 input:focus-visible,.t11-option:focus-within,.t11-scene-btn:focus-visible{outline:2px solid var(--focus);outline-offset:2px}',
    '.t11-scene-area{display:flex;flex-direction:column;gap:14px;min-width:0}',
    '.t11-scene{display:flex;flex-direction:column;gap:14px}',
    '.t11-scene-head{display:flex;flex-direction:column;gap:6px}',
    '.t11-meta-row{display:flex;flex-wrap:wrap;gap:6px;align-items:center}',
    '.t11-input-box{background:var(--panel-alt);border:1px solid var(--border);border-radius:10px;padding:10px 12px;display:flex;flex-direction:column;gap:8px}',
    '.t11-input-line{display:flex;flex-direction:column;gap:4px}',
    '.t11-code{margin:0;padding:8px 10px;background:#fff;border:1px solid var(--border);border-radius:8px;font:0.86rem/1.5 var(--mono);white-space:pre-wrap;overflow-wrap:anywhere;max-width:100%;overflow-x:auto}',
    '.t11-options{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}',
    '.t11-options.is-one{grid-template-columns:minmax(0,1fr)}',
    '.t11-option{display:flex;align-items:flex-start;gap:9px;padding:9px 11px;border:2px solid var(--border);border-radius:10px;background:var(--panel);cursor:pointer;line-height:1.4}',
    '.t11-option:hover{border-color:var(--border-strong)}',
    '.t11-option.is-checked{border-color:var(--accent);background:var(--accent-soft)}',
    '.t11-option input{margin-top:4px;flex:none}',
    '.t11-group{border:1px solid var(--border);border-radius:10px;padding:8px 12px 12px;margin:0;display:flex;flex-direction:column;gap:8px}',
    '.t11-group>legend{font-weight:700;padding:0 4px}',
    '.t11-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
    '.t11-stand-wrap{display:flex;flex-direction:column;gap:8px}',
    '.t11-stand-wrap p{margin:0}',
    '.t11-subtitle{font-size:1.02rem}',
    '.t11-stand-area{display:flex;flex-direction:column;gap:8px;min-width:0}',
    '.t11-stand-frame{width:100%;height:230px;border:1px solid var(--border-strong);border-radius:10px;background:#fff;display:block}',
    '.t11-stand-empty{padding:12px;border:1px dashed var(--border-strong);border-radius:10px;color:var(--muted);background:var(--panel-alt);line-height:1.45}',
    '.t11-obs-box{border:1px solid var(--border);border-radius:10px;padding:10px 12px;background:var(--panel-alt);display:flex;flex-direction:column;gap:6px}',
    '.t11-obs{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:3px}',
    '.t11-obs li{margin:0}',
    '.t11-verdict{display:flex;flex-direction:column;gap:8px}',
    '.t11-verdict:empty{display:none}',
    '.t11-verdict p{margin:0}',
    '.t11-summary{display:flex;flex-direction:column;gap:10px}',
    '.t11-summary p{margin:0}',
    '.t11-result-score{font-size:1.08rem;font-weight:700;margin:0}',
    '.t11-summary-list{list-style:none;padding:0;margin:0;display:flex;flex-direction:column;gap:4px}',
    '.t11-summary-list li{margin:0}',
    '.t11-check-line{display:flex;align-items:flex-start;gap:6px}',
    '.t11-mark{font-weight:700;overflow-wrap:anywhere}',
    '.t11-mark.is-ok{color:var(--ok)}',
    '.t11-mark.is-bad{color:var(--err)}',
    '.t11-mark-line{min-height:1.2em}',
    '.t11-details{border:1px solid var(--border);border-radius:10px;padding:8px 12px;background:var(--panel-alt);display:flex;flex-direction:column;gap:8px}',
    '.t11-details summary{cursor:pointer;font-weight:700}',
    '.t11-details p,.t11-details ul{margin:0}',
    '.t11-details ul{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px}',
    '.t11-table{min-width:820px}',
    '.t11-table select{min-width:150px;width:100%}',
    '.t11-table td,.t11-table th{font-size:0.88rem}',
    '.t11-ref-table{min-width:620px}',
    '.t11-ref-table tbody th{white-space:normal;font-weight:600}',
    '.t11-subfield{border:1px solid var(--border);border-radius:10px;padding:8px 12px 12px;margin:0;display:flex;flex-direction:column;gap:8px}',
    '.t11-subfield>legend{font-weight:700;padding:0 4px}',
    '.t11-check-list{display:flex;flex-direction:column;gap:8px}',
    '.t11-breakdown{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:3px}',
    '.t11-breakdown li{margin:0}',
    '.t11-fix-list{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:6px}',
    '.t11-fix-list li{margin:0}',
    '.t11-token-wrap{border:1px solid var(--border);border-radius:10px;padding:8px 12px 12px;margin:0;display:flex;flex-direction:column;gap:8px}',
    '.t11-token-wrap>legend{font-weight:700;padding:0 4px}',
    '@media (max-width:700px){',
    '  .t11-options{grid-template-columns:minmax(0,1fr)}',
    '  .t11-level{align-items:flex-start;flex-direction:column}',
    '  .t11-scene-btn{flex:1 1 100%}',
    '  .t11-stand-frame{height:280px}',
    '}'
  ].join('\n');

  var RENDER_CSS = T11_BASE_CSS + '\n' + [
    '.t11-render .t11-summary .field{margin-top:2px}',
    '.t11-render textarea{width:100%}'
  ].join('\n');

  var THREAT_CSS = T11_BASE_CSS + '\n' + [
    '.t11-threat select{width:100%}',
    '.t11-action-bar{padding:2px 0}'
  ].join('\n');

  /* ===================== Тренажёр 1: t11-render-sandbox ===================== */

  var REGRESSION = [
    { id: 'plain', label: 'Обычный конспект: заголовок «# …» и абзацы с тегами выводятся буквально (R1–R4)', correct: true },
    { id: 'code', label: 'Код-блок с <script> выводится буквально и не создаёт элемент script', correct: true },
    { id: 'quiz', label: 'Квиз: вопрос и варианты отображаются, JSON в quiz-data парсится', correct: true },
    { id: 'deny', label: 'Запретить просмотр презентации всем', correct: false },
    { id: 'allText', label: 'Заменить весь вывод на textContent, чтобы теги точно не выполнились', correct: false }
  ];
  var REGRESSION_IDS = REGRESSION.map(function (c) { return c.id; });
  var REGRESSION_CORRECT = REGRESSION.filter(function (c) { return c.correct; }).map(function (c) { return c.id; });

  var R_SCENES = [
    {
      id: 'text', num: 1, title: 'Текстовый узел', shortTitle: 'Текст',
      placeShort: '<p> / <h1> (R4)', hypothetical: false,
      inputs: [
        { label: 'Строка 1 — проверка R4:', code: P_TEXT_B },
        { label: 'Строка 2 — учебный маркер:', code: P_TEXT_IMG }
      ],
      predictQuestion: 'сработает ли учебный маркер?',
      predictOptions: [
        { id: 'yes', label: 'Да: обработчик выполнится, заголовок и фон стенда изменятся' },
        { id: 'no', label: 'Нет: строка выведется буквально, маркер не сработает' }
      ],
      modes: [
        { id: 'innerHTML', label: 'innerHTML: вставить строку как разметку', short: 'innerHTML' },
        { id: 'textContent', label: 'textContent: вывести строку как текст', short: 'textContent' },
        { id: 'escapeHtml', label: 'escapeHtml(& < >) в текстовом узле', short: 'escapeHtml(& < >) в текстовом узле' },
        { id: 'stripTags', label: 'Удалить теги регуляркой и оставить только текст', short: 'удаление тегов' }
      ],
      correctModes: ['textContent', 'escapeHtml'],
      markerByMode: { innerHTML: true, textContent: false, escapeHtml: false, stripTags: false },
      markerYes: 'маркер сработает: обработчик выполнится, заголовок и фон стенда изменятся',
      markerNo: 'маркер не сработает: строка выведется буквально',
      modeFeedback: 'R4 требует буквального текста: подходят textContent или escapeHtml(& < >) в текстовом узле. innerHTML разбирает теги и выполняет onerror, а удаление тегов искажает строку и нарушает R4.',
      explain: 'В текстовом узле кавычки безопасны, а & < > должны стать текстом. innerHTML создаёт из <b> настоящий тег и запускает onerror у <img>; textContent и escapeHtml(& < >) дают буквальную строку.'
    },
    {
      id: 'attr', num: 2, title: 'Атрибут title', shortTitle: 'Атрибут',
      placeShort: '<h2 title="…">', hypothetical: true,
      inputs: [
        { label: 'Значение для title="${v}" (учебная строка):', code: P_ATTR }
      ],
      predictQuestion: 'сработает ли маркер: появится ли в DOM лишний атрибут onmouseover?',
      predictOptions: [
        { id: 'yes', label: 'Да: кавычка закроет title, в DOM появится лишний атрибут onmouseover' },
        { id: 'no', label: 'Нет: значение останется внутри title, лишнего атрибута не будет' }
      ],
      modes: [
        { id: 'escapeHtmlOnly', label: 'escapeHtml(& < >) — как в renderB', short: 'escapeHtml(& < >)' },
        { id: 'escapeAttr', label: 'Экранировать & < > " \' (или setAttribute)', short: 'экранирование & < > " \'' },
        { id: 'textContent', label: 'textContent (как для текстового узла)', short: 'textContent' },
        { id: 'encodeURIComponent', label: 'encodeURIComponent(значение)', short: 'encodeURIComponent' }
      ],
      correctModes: ['escapeAttr'],
      markerByMode: { escapeHtmlOnly: true, escapeAttr: false, textContent: true, encodeURIComponent: false },
      markerYes: 'маркер сработает: кавычка закроет атрибут и создаст лишний onmouseover',
      markerNo: 'маркер не сработает: значение останется внутри title, лишнего атрибута не будет',
      modeFeedback: 'В значении атрибута нужно экранировать & < > " \' (или ставить значение через setAttribute). escapeHtml из renderB кавычки не трогает, textContent не управляет атрибутом, encodeURIComponent портит обычный текст.',
      explain: 'escapeHtml из renderB заменяет только & < >, поэтому кавычка закрывает title="…" и создаёт onmouseover. Полное экранирование атрибута (или setAttribute) сохраняет исходное значение; encodeURIComponent превращает текст в %-коды и ломает функцию.'
    },
    {
      id: 'url', num: 3, title: 'URL в href', shortTitle: 'URL',
      placeShort: '<a href="…">', hypothetical: true,
      inputs: [
        { label: 'Вход A (учебная опасная схема):', code: P_URL_BAD },
        { label: 'Вход B (обычная ссылка):', code: P_URL_OK }
      ],
      predictQuestion: 'сработает ли маркер, если бы пользователь нажал на ссылку? (стенд ссылки не нажимает)',
      predictOptions: [
        { id: 'yes', label: 'Да: схема javascript: сохранится, и при клике выполнился бы код' },
        { id: 'no', label: 'Нет: опасная схема отклонена или обезврежена, маркер не сработал бы' }
      ],
      modes: [
        { id: 'raw', label: 'Без обработки: подставить строку в href', short: 'без обработки' },
        { id: 'escapeHtmlOnly', label: 'escapeHtml(& < >)', short: 'escapeHtml(& < >)' },
        { id: 'encodeURIComponent', label: 'encodeURIComponent(значение)', short: 'encodeURIComponent' },
        { id: 'allowlist', label: 'new URL + allowlist схем http:/https: + экранирование кавычек', short: 'new URL + allowlist http:/https:' }
      ],
      correctModes: ['allowlist'],
      markerByMode: { raw: true, escapeHtmlOnly: true, encodeURIComponent: false, allowlist: false },
      markerYes: 'маркер сработает: схема javascript: сохранится, и при клике выполнился бы код',
      markerNo: 'маркер не сработает: опасная схема отклонена или обезврежена',
      modeFeedback: 'Для href нужен разбор через new URL и allowlist схем http:/https: (плюс экранирование кавычек). Блок-лист и escapeHtml схему не проверяют, а encodeURIComponent ломает обычный URL.',
      explain: 'Проверяется схема по allowlist: javascript: отклоняется, https://example.com/a?b=1&c=2 сохраняется вместе с параметрами. escapeHtml не проверяет схему, «без обработки» опасно, а encodeURIComponent превращает https-адрес в относительный путь.'
    },
    {
      id: 'json', num: 4, title: 'JSON внутри script', shortTitle: 'JSON',
      placeShort: '<script type="application/json" id="quiz-data">', hypothetical: false,
      inputs: [
        { label: 'Вариант квиза (учебный payload):', code: P_JSON }
      ],
      codeNote: 'Фрагмент konspekt-app/lib/builder.js: const quizJson = JSON.stringify(quizzes).replace(/</g, \'\\u003c\');',
      predictQuestion: 'сработает ли маркер: появится ли лишний <script> и изменится ли заголовок стенда?',
      predictOptions: [
        { id: 'yes', label: 'Да: payload разорвёт тег script, появится лишний script и заголовок стенда изменится' },
        { id: 'no', label: 'Нет: останется один quiz-data, JSON распарсится и вернёт исходную строку' }
      ],
      modes: [
        { id: 'jsonStringify', label: 'JSON.stringify(quizzes)', short: 'JSON.stringify' },
        { id: 'jsonLess', label: 'JSON.stringify + замена < на \\u003c', short: 'JSON.stringify + замена < на \\u003c' },
        { id: 'escapeHtml', label: 'escapeHtml(& < >) для всей строки JSON', short: 'escapeHtml(& < >)' },
        { id: 'raw', label: 'Вставить значение как есть (без JSON.stringify)', short: 'вставка как есть' }
      ],
      correctModes: ['jsonLess'],
      markerByMode: { jsonStringify: true, jsonLess: false, escapeHtml: false, raw: true },
      markerYes: 'маркер сработает: payload разорвёт тег script, появится лишний script и изменится заголовок',
      markerNo: 'маркер не сработает: останется один quiz-data, JSON распарсится и вернёт исходную строку',
      modeFeedback: 'Нужен JSON.stringify с заменой < на \\u003c (как в builder.js). JSON.stringify сам по себе не защищает от </script> внутри строки, escapeHtml ломает данные, «как есть» — тем более.',
      explain: 'HTML-парсер закрывает <script> по последовательности </script> даже внутри JSON-строки. Замена < на \\u003c сохраняет корректный JSON: JSON.parse возвращает исходную строку, лишнего script нет. escapeHtml превращает символы в &lt; и &amp; и портит данные.'
    },
    {
      id: 'code', num: 5, title: 'Код-блок и регрессия', shortTitle: 'Код-блок',
      placeShort: '<pre><code>', hypothetical: false, advancedOnly: true,
      inputs: [
        { label: 'Ограждённый блок кода с меткой html:', code: P_CODE }
      ],
      predictQuestion: 'сработает ли регрессия: сломается ли вывод кода или оформление?',
      predictOptions: [
        { id: 'yes', label: 'Да: код исчезнет или оформление и квиз сломаются' },
        { id: 'no', label: 'Нет: код виден буквально, оформление и квиз сохранены' }
      ],
      modes: [
        { id: 'innerHTML', label: 'innerHTML в <pre><code>', short: 'innerHTML' },
        { id: 'escapeHtml', label: 'escapeHtml(& < >) в <pre><code>', short: 'escapeHtml(& < >) в pre/code' },
        { id: 'textContent', label: 'textContent в <pre><code>', short: 'textContent в pre/code' },
        { id: 'textOnlyWholeSlide', label: 'Заменить весь HTML презентации на textContent', short: 'весь HTML презентации в текст' }
      ],
      correctModes: ['escapeHtml', 'textContent'],
      markerByMode: { innerHTML: true, escapeHtml: false, textContent: false, textOnlyWholeSlide: true },
      markerYes: 'регрессия сработает: код исчезнет или оформление и квиз сломаются',
      markerNo: 'регрессия не сработает: код виден буквально, оформление и квиз сохранены',
      modeFeedback: 'Код-блок выводится буквально через escapeHtml или textContent внутри <pre><code>. innerHTML создаёт настоящий элемент script (код исчезает), а замена всего HTML на текст ломает заголовки, оформление и квиз.',
      explain: 'escapeHtml и textContent внутри <pre><code> показывают код буквально. innerHTML превращает <script> в элемент, и код пропадает; замена всего HTML на текст сохраняет «безопасность», но ломает функцию презентации.'
    }
  ];
  var R_SCENE_MAP = {};
  R_SCENES.forEach(function (sc) { R_SCENE_MAP[sc.id] = sc; });

  var REF_TABLE = [
    { id: 'text', place: '<p>, <h1> — текст', mode: 'textContent или escapeHtml(& < >) в текстовом узле', why: 'R4 требует буквального текста: innerHTML разбирает теги и выполняет onerror, удаление тегов искажает строку.' },
    { id: 'attr', place: '<h2 title="…"> — атрибут (гипотетическое место)', mode: 'Экранировать & < > " \' (или setAttribute)', why: 'escapeHtml(& < >) не трогает кавычки: кавычка закрывает атрибут и создаёт onmouseover.' },
    { id: 'url', place: '<a href="…"> — URL (гипотетическое место)', mode: 'new URL + allowlist http:/https: + экранирование кавычек', why: 'Проверяется схема, а не блок-лист: javascript: отклоняется, https сохраняется с параметрами; encodeURIComponent ломает URL.' },
    { id: 'json', place: '<script type="application/json" id="quiz-data">', mode: 'JSON.stringify + замена < на \\u003c', why: 'HTML-парсер закрывает script по </script> внутри строки; \\u003c сохраняет JSON и исходную строку при JSON.parse.' },
    { id: 'code', place: '<pre><code> — код-блок', mode: 'escapeHtml или textContent внутри pre/code', why: 'innerHTML создаёт элемент script и код исчезает; замена всего HTML на текст ломает заголовки, оформление и квиз.', advancedOnly: true }
  ];

  function levelLabel(level) {
    return level === 'advanced' ? 'Усложнение' : 'База';
  }

  function modeExists(scene, modeId) {
    for (var i = 0; i < scene.modes.length; i++) {
      if (scene.modes[i].id === modeId) return true;
    }
    return false;
  }

  function checksCorrect(checks) {
    if (!Array.isArray(checks)) return false;
    if (checks.length !== REGRESSION_CORRECT.length) return false;
    for (var i = 0; i < REGRESSION_CORRECT.length; i++) {
      if (!has(checks, REGRESSION_CORRECT[i])) return false;
    }
    for (var j = 0; j < checks.length; j++) {
      if (!has(REGRESSION_CORRECT, checks[j])) return false;
    }
    return true;
  }

  function predictMatches(scene, mode, predict) {
    var expected = scene.markerByMode[mode];
    if (typeof expected !== 'boolean') return false;
    return predict === (expected ? 'yes' : 'no');
  }

  function markerPhrase(scene, mode) {
    return scene.markerByMode[mode] ? scene.markerYes : scene.markerNo;
  }

  function observationItems(sceneId, data) {
    var items = [];
    if (sceneId === 'text') {
      items.push('Маркер: ' + (data.marker ? 'сработал' : 'не сработал'));
      items.push('Элементов <b> в выводе: ' + data.bCount + '; элементов <img>: ' + data.imgCount);
      items.push('Первая строка выведена буквально: ' + yesNo(data.literalFirst));
      if (data.emptySecond) items.push('После удаления тегов вторая строка пуста — текст искажён.');
      items.push('Заголовок стенда изменён: ' + yesNo(data.titleChanged) + '; фон стал розовым: ' + yesNo(data.bgChanged));
    } else if (sceneId === 'attr') {
      items.push('Лишний атрибут onmouseover у h2: ' + (data.extraAttr ? 'появился' : 'не появился'));
      items.push('Атрибутов у h2: ' + data.attrCount + ' (в безопасном варианте — только title)');
      items.push('title совпал с исходным значением: ' + yesNo(data.titleMatches));
      items.push('Маркер: ' + (data.marker ? 'сработал (лишний атрибут в DOM)' : 'не сработал'));
    } else if (sceneId === 'url') {
      data.rows.forEach(function (r) {
        var tail;
        if (r.href === null) tail = 'ссылка отклонена (нет допустимой схемы)';
        else if (r.danger) tail = 'опасная схема ' + r.scheme + ' — ссылка не активирована';
        else if (!r.preserved) tail = 'href искажён, схема ' + r.scheme;
        else tail = 'href сохранён, схема ' + r.scheme;
        items.push('Вход ' + r.key + ': ' + tail);
      });
      items.push('Ссылки не нажимались. Маркер: ' + (data.marker ? 'обнаружена опасная схема (метка)' : 'опасных схем нет'));
    } else if (sceneId === 'json') {
      items.push('Элементов <script> в документе стенда: ' + data.scriptCount + ' (в эталонном шаблоне 2)');
      items.push('Заголовок стенда изменён: ' + yesNo(data.titleChanged));
      items.push('JSON.parse: ' + (data.parsedOk ? 'успешен' : 'ошибка') + '; исходная строка восстановлена: ' + yesNo(data.roundTrip));
      items.push('Маркер: ' + (data.marker ? 'сработал (лишний script)' : 'не сработал'));
    } else if (sceneId === 'code') {
      items.push('Код виден буквально: ' + yesNo(data.codeLiteral));
      items.push('Элементов script внутри код-блока: ' + data.scriptInCode);
      items.push('Заголовок h1 на месте: ' + yesNo(data.h1Count === 1) + '; квиз на месте: ' + yesNo(data.quizPresent) + '; код-блоков: ' + data.codeBlockCount);
      items.push('Регрессия: ' + (data.marker ? 'сломана' : 'не обнаружена'));
    }
    return items;
  }

  function mountRenderSandbox(root, api) {
    var h = api.h;
    root.appendChild(h('style', { text: RENDER_CSS }));

    var state = normalizeRenderState(api.loadState(null));
    var pending = null;
    var ui = {};

    function normalizeRenderState(raw) {
      var src = raw && typeof raw === 'object' ? raw : {};
      var out = {
        v: 1,
        level: src.level === 'advanced' ? 'advanced' : 'base',
        active: typeof src.active === 'string' && R_SCENE_MAP[src.active] ? src.active : 'text',
        scenes: {},
        reflection: typeof src.reflection === 'string' ? src.reflection.slice(0, 600) : '',
        completed: {
          base: !!(src.completed && src.completed.base),
          advanced: !!(src.completed && src.completed.advanced)
        }
      };
      R_SCENES.forEach(function (sc) {
        var s = src.scenes && src.scenes[sc.id] && typeof src.scenes[sc.id] === 'object' ? src.scenes[sc.id] : {};
        var mode = typeof s.mode === 'string' && modeExists(sc, s.mode) ? s.mode : '';
        var predict = (s.predict === 'yes' || s.predict === 'no') ? s.predict : '';
        var checks = [];
        if (sc.id === 'code' && Array.isArray(s.checks)) {
          REGRESSION_IDS.forEach(function (id) {
            if (has(s.checks, id)) checks.push(id);
          });
        }
        var probe = null;
        if (s.probe && typeof s.probe === 'object' && typeof s.probe.mode === 'string' && modeExists(sc, s.probe.mode) && s.probe.data && typeof s.probe.data === 'object') {
          probe = { mode: s.probe.mode, data: s.probe.data };
        }
        out.scenes[sc.id] = { mode: mode, predict: predict, checks: checks, probe: probe };
      });
      return out;
    }

    function st(id) { return state.scenes[id]; }
    function save() { api.saveState(state); }

    function visibleScenes() {
      return R_SCENES.filter(function (sc) { return !sc.advancedOnly || state.level === 'advanced'; });
    }

    function verdict(sc, s) {
      var modeOk = !!s.mode && has(sc.correctModes, s.mode);
      var predictOk = !!s.predict && predictMatches(sc, s.mode, s.predict);
      var probeOk = !!(s.probe && s.probe.mode === s.mode && s.probe.data);
      var checksOk = (sc.id === 'code' && state.level === 'advanced') ? checksCorrect(s.checks) : true;
      return { modeOk: modeOk, predictOk: predictOk, probeOk: probeOk, checksOk: checksOk, solved: modeOk && predictOk && probeOk && checksOk };
    }

    function isSolved(id) {
      var sc = R_SCENE_MAP[id];
      return !!(sc && verdict(sc, st(id)).solved);
    }

    function allSolved() {
      var list = visibleScenes();
      for (var i = 0; i < list.length; i++) {
        if (!isSolved(list[i].id)) return false;
      }
      return true;
    }

    function completionData(level) {
      var list = R_SCENES.filter(function (sc) { return !sc.advancedOnly || level === 'advanced'; });
      var parts = list.map(function (sc) {
        var s = st(sc.id);
        var modeDef = null;
        sc.modes.forEach(function (m) { if (m.id === s.mode) modeDef = m; });
        var line = 'Сцена ' + sc.num + ' («' + sc.title + '»): ' + (modeDef ? modeDef.short : s.mode) + '; прогноз «маркер не сработает» подтверждён стендом';
        if (sc.id === 'code' && level === 'advanced') line += '; регресс: выбраны 3 верные проверки';
        return line + '.';
      });
      var reflection = state.reflection.trim();
      var observed = 'Уровень «' + levelLabel(level) + '»: решено сцен ' + list.length + ' из ' + list.length + '. ' +
        parts.join(' ') +
        (reflection ? ' Вывод студента (не оценивается автоматически): «' + reflection.replace(/\s+/g, ' ').slice(0, 240) + '».' : '');
      var modes = {};
      list.forEach(function (sc) { modes[sc.id] = st(sc.id).mode; });
      return {
        summary: 'Песочница вывода: ' + (level === 'advanced' ? '4 контекста + код-блок и регрессия' : '4 контекста вывода') + ' — уровень «' + levelLabel(level) + '»',
        detail: 'Все сцены уровня решены верно: способ вывода, прогноз и проба в sandbox-iframe подтверждены. Запись сохранена в досье.',
        entry: {
          type: 'security',
          method: 'output-encoding-lab',
          requirementOrRisk: {
            text: 'Контекстное экранирование вывода в 4 контекстах',
            refs: ['R4', 'OWASP Top 10:2025 A05/A03', 'учебная модель S1–S5']
          },
          expected: 'Для каждого контекста выбран безопасный способ вывода: текст — textContent или escapeHtml(& < >); атрибут title — экранирование & < > " \'; URL — new URL и allowlist http:/https: с экранированием кавычек; JSON в script — JSON.stringify с заменой < на \\u003c; код-блок — escapeHtml/textContent без замены всего HTML текстом. Учебный маркер не срабатывает, функция сохранена.',
          observed: observed,
          conditions: {
            version: 'konspekt-app builder/renderB (эталон) + учебные стенды',
            env: 'sandbox iframe srcdoc, offline'
          },
          status: 'passed',
          decision: 'limited',
          limitation: 'Стенд проверяет только фиксированные учебные сценарии в sandbox-iframe (srcdoc, CSP, offline); он не доказывает защищённость реального приложения и не заменяет аудит реального рендера.',
          provenance: 'own'
        },
        autoChecks: {
          level: level,
          scenesTotal: list.length,
          scenesSolved: list.length,
          reflectionLength: reflection.length,
          modes: modes
        }
      };
    }

    function maybeComplete(onLoad) {
      if (!allSolved() || state.completed[state.level]) return false;
      state.completed[state.level] = true;
      save();
      api.complete(completionData(state.level));
      refreshNav();
      updateSummary();
      return true;
    }

    function syncOptionClasses(wrap) {
      var labels = wrap.querySelectorAll('.t11-option');
      for (var i = 0; i < labels.length; i++) {
        var input = labels[i].querySelector('input');
        labels[i].classList.toggle('is-checked', !!(input && input.checked));
      }
    }

    function renderFeedback(kind, title, lines) {
      if (!ui.feedback) return;
      clearNode(ui.feedback);
      var cls = kind === 'ok' ? 'ok-box' : kind === 'error' ? 'error-box' : kind === 'warn' ? 'warn-box' : 'info-box';
      var box = h('div', { class: cls }, h('strong', null, title + '. '));
      (lines || []).forEach(function (line) {
        box.appendChild(h('span', null, line + ' '));
      });
      ui.feedback.appendChild(box);
    }

    function showStandEmpty(text) {
      if (!ui.standArea) return;
      clearNode(ui.standArea);
      ui.standArea.appendChild(h('div', { class: 't11-stand-empty' }, text));
    }

    function renderObservation(sceneId, data, keepFrame) {
      if (!ui.standArea) return;
      var items = observationItems(sceneId, data);
      var box = h('div', { class: 't11-obs-box' },
        h('strong', null, 'Отчёт стенда:'),
        h('ul', { class: 't11-obs' }, items.map(function (line) { return h('li', null, line); }))
      );
      if (!keepFrame) {
        clearNode(ui.standArea);
        ui.standArea.appendChild(box);
      } else {
        ui.standArea.appendChild(box);
      }
    }

    function cancelPending() {
      if (!pending) return;
      if (pending.timer) clearTimeout(pending.timer);
      pending = null;
      if (ui.probeBtn) {
        ui.probeBtn.disabled = false;
        ui.probeBtn.textContent = 'Проверить в песочнице';
      }
    }

    function showVerdict(sc, s, opts) {
      opts = opts || {};
      var v = verdict(sc, s);
      if (v.solved) {
        var okLines = [markerPhrase(sc, s.mode) + '.', sc.explain];
        if (sc.id === 'code' && state.level === 'advanced') {
          okLines.push('Регресс: выбраны три проверки, которые подтверждают, что функция не сломана.');
        }
        renderFeedback('ok', 'Верно: сцена решена', okLines);
        if (opts.announce) {
          api.setResult('Сцена ' + sc.num + ' «' + sc.title + '» решена: способ и прогноз верны.', 'ok');
        }
        refreshNav();
        updateSummary();
        if (opts.allowComplete) maybeComplete(false);
        return;
      }
      var lines = [];
      var reasons = [];
      if (s.mode && !v.modeOk) {
        lines.push('Способ вывода/защиты выбран неверно. ' + sc.modeFeedback);
        reasons.push('способ выбран неверно');
      }
      if (s.mode && s.predict && !v.predictOk) {
        lines.push('Прогноз не совпал с результатом стенда: для выбранного способа ' + markerPhrase(sc, s.mode) + '.');
        reasons.push('прогноз не совпал со стендом');
      }
      if (sc.id === 'code' && state.level === 'advanced' && !v.checksOk) {
        lines.push('Набор проверок регресса неверен: нужны ровно три проверки, которые подтверждают, что основная функция сохранена.');
        reasons.push('неверный набор проверок регресса');
      }
      if (!v.probeOk) {
        lines.push('Проба для текущего выбора ещё не получена — нажмите «Проверить в песочнице».');
        reasons.push('нет пробы для текущего выбора');
      }
      if (!v.modeOk || !v.predictOk) lines.push(sc.explain);
      renderFeedback('error', 'Ещё не верно', lines);
      if (opts.announce) {
        api.setResult('Сцена ' + sc.num + ': ' + (reasons.join('; ') || 'ответ неполный') + '.', 'error');
      }
      refreshNav();
      updateSummary();
    }

    function onSelectionChanged() {
      cancelPending();
      var id = state.active;
      var sc = R_SCENE_MAP[id];
      var s = st(id);
      var v = verdict(sc, s);
      if (v.solved) {
        ui.standNote.textContent = 'Выбор изменён; сохранённая проба для этого способа засчитана.';
        showStandEmpty('Стенд не перезапускался: для выбранного способа уже есть отчёт. Нажмите «Проверить в песочнице», чтобы увидеть его снова.');
        showVerdict(sc, s, { announce: true, allowComplete: true });
        return;
      }
      ui.standNote.textContent = 'Выбор изменён — нужна новая проба.';
      showStandEmpty('Выбор изменён. Нажмите «Проверить в песочнице», чтобы сверить прогноз с результатом стенда.');
      renderFeedback('info', 'Выбор обновлён', ['Нажмите «Проверить в песочнице», чтобы получить отчёт стенда для нового выбора.']);
      refreshNav();
      updateSummary();
    }

    function failLocal(message) {
      renderFeedback('error', 'Проверка не запущена', [message]);
      api.setResult(message, 'error');
    }

    function runProbe() {
      var id = state.active;
      var sc = R_SCENE_MAP[id];
      var s = st(id);
      if (!s.mode) { failLocal('Сначала выберите способ вывода/защиты.'); return; }
      if (!s.predict) { failLocal('Сначала выберите прогноз: сработает ли учебный маркер.'); return; }
      cancelPending();
      var nonce = makeNonce();
      var doc = buildStandDoc(id, s.mode, nonce);
      var iframe = h('iframe', {
        class: 't11-stand-frame',
        sandbox: 'allow-scripts',
        referrerpolicy: 'no-referrer',
        title: 'Изолированный учебный стенд: сцена ' + sc.num + ', ' + sc.title
      });
      iframe.setAttribute('srcdoc', doc);
      clearNode(ui.standArea);
      ui.standArea.appendChild(iframe);
      pending = { scene: id, mode: s.mode, nonce: nonce, iframe: iframe, timer: null };
      pending.timer = setTimeout(function () { onProbeTimeout(nonce); }, STAND_TIMEOUT_MS);
      ui.probeBtn.disabled = true;
      ui.probeBtn.textContent = 'Стенд выполняется…';
      ui.standNote.textContent = 'Стенд запущен в изолированном iframe. Ждём отчёт через postMessage…';
      renderFeedback('info', 'Проба выполняется', ['Ожидаем отчёт изолированного стенда (не дольше 1,8 с).']);
      api.setResult('Сцена ' + sc.num + ': стенд запущен, проверяем прогноз…', 'info');
    }

    function onProbeTimeout(nonce) {
      if (!pending || pending.nonce !== nonce) return;
      pending = null;
      if (ui.probeBtn) {
        ui.probeBtn.disabled = false;
        ui.probeBtn.textContent = 'Проверить в песочнице';
      }
      if (ui.standNote) ui.standNote.textContent = 'Нет сигнала от стенда.';
      showStandEmpty('Стенд не прислал отчёт за 1,8 с. Проба не получена — нажмите «Проверить в песочнице» ещё раз.');
      renderFeedback('warn', 'Нет сигнала от стенда', ['Отчёт не пришёл за 1,8 с; попытка не засчитана. Повторите запуск.']);
      api.setResult('Сцена ' + R_SCENE_MAP[state.active].num + ': стенд не ответил, проба не получена. Повторите запуск.', 'error');
    }

    function onMessage(event) {
      if (!pending || !pending.iframe) return;
      if (event.source !== pending.iframe.contentWindow) return;
      var msg = event.data;
      if (!msg || typeof msg !== 'object') return;
      if (msg.source !== 't11-stand' || msg.version !== 1) return;
      if (msg.nonce !== pending.nonce) return;
      if (msg.scene !== pending.scene || msg.mode !== pending.mode) return;
      if (msg.type === 'escape') {
        if (ui.probeBtn) { try { ui.probeBtn.focus(); } catch (err) { /* без фокуса */ } }
        return;
      }
      if (msg.type !== 'report') return;
      var data = sanitizeStandData(pending.scene, pending.mode, msg.data);
      if (!data) return;
      var p = pending;
      clearTimeout(p.timer);
      pending = null;
      if (ui.probeBtn) {
        ui.probeBtn.disabled = false;
        ui.probeBtn.textContent = 'Проверить в песочнице';
      }
      if (state.active !== p.scene) return;
      var s = st(p.scene);
      s.probe = { mode: p.mode, data: data };
      save();
      renderObservation(p.scene, data, true);
      ui.standNote.textContent = 'Отчёт получен из sandbox-iframe. Наблюдение стенда — наглядность; оценка выставлена по выбранному способу и прогнозу.';
      showVerdict(R_SCENE_MAP[p.scene], s, { announce: true, allowComplete: true });
    }

    function renderNav() {
      clearNode(ui.nav);
      ui.navButtons = {};
      visibleScenes().forEach(function (sc) {
        var status = h('span', { class: 't11-scene-status' });
        var btn = h('button', { type: 'button', class: 't11-scene-btn', 'aria-pressed': state.active === sc.id ? 'true' : 'false' },
          h('span', { class: 't11-scene-btn-title' }, 'Сцена ' + sc.num + '. ' + sc.shortTitle),
          status
        );
        btn.addEventListener('click', function () {
          if (state.active === sc.id) return;
          renderScene(sc.id);
          if (ui.sceneHeading) {
            try { ui.sceneHeading.focus(); } catch (err) { /* без фокуса */ }
          }
        });
        ui.navButtons[sc.id] = { btn: btn, status: status };
        ui.nav.appendChild(btn);
      });
      refreshNav();
    }

    function refreshNav() {
      visibleScenes().forEach(function (sc) {
        var ref = ui.navButtons && ui.navButtons[sc.id];
        if (!ref) return;
        var solved = isSolved(sc.id);
        ref.btn.classList.toggle('is-active', state.active === sc.id);
        ref.btn.classList.toggle('is-solved', solved);
        ref.btn.setAttribute('aria-pressed', state.active === sc.id ? 'true' : 'false');
        ref.status.textContent = solved ? '✓ решена' : 'не решена';
      });
    }

    function buildRefTable(level) {
      var rows = REF_TABLE.filter(function (r) { return !r.advancedOnly || level === 'advanced'; });
      var table = h('table', { class: 'dossier-table t11-ref-table' },
        h('caption', null, 'Итог: место вывода → способ → почему'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Место вывода'),
          h('th', { scope: 'col' }, 'Безопасный способ'),
          h('th', { scope: 'col' }, 'Почему')
        )),
        h('tbody', null, rows.map(function (r) {
          return h('tr', null,
            h('th', { scope: 'row' }, r.place),
            h('td', null, r.mode),
            h('td', null, r.why)
          );
        }))
      );
      return h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Эталонная таблица способов вывода' }, table);
    }

    function updateSummary() {
      var list = visibleScenes();
      var solved = 0;
      clearNode(ui.summaryList);
      list.forEach(function (sc) {
        var ok = isSolved(sc.id);
        if (ok) solved += 1;
        ui.summaryList.appendChild(h('li', { class: 't11-check-line' },
          h('span', { class: ok ? 't11-mark is-ok' : 't11-mark is-bad', 'aria-hidden': 'true' }, ok ? '✓' : '✗'),
          h('span', null, 'Сцена ' + sc.num + '. ' + sc.title + ' — ' + (ok ? 'решена' : 'не решена'))
        ));
      });
      ui.progressText.textContent = 'Решено сцен: ' + solved + ' из ' + list.length + ' · уровень «' + levelLabel(state.level) + '»';
      clearNode(ui.completeBox);
      if (state.completed[state.level]) {
        ui.completeBox.appendChild(h('div', { class: 'ok-box' }, 'Критерий уровня выполнен: все сцены решены верно. Запись в досье создаётся через панель результата под тренажёром.'));
      } else {
        ui.completeBox.appendChild(h('div', { class: 'info-box' }, 'Критерий: решить все ' + list.length + ' сцены уровня — выбрать верный способ, верный прогноз и получить отчёт стенда.'));
      }
      clearNode(ui.refTableWrap);
      if (state.completed[state.level]) {
        ui.refTableWrap.appendChild(buildRefTable(state.level));
      } else {
        ui.refTableWrap.appendChild(h('p', { class: 'small muted' }, 'Эталонная таблица «место → способ → почему» откроется после решения всех сцен уровня.'));
      }
    }

    function renderScene(id) {
      cancelPending();
      var sc = R_SCENE_MAP[id];
      if (!sc || (sc.advancedOnly && state.level !== 'advanced')) {
        id = 'text';
        sc = R_SCENE_MAP.text;
      }
      state.active = id;
      save();
      var s = st(id);
      clearNode(ui.sceneArea);

      var heading = h('h2', { id: 't11r-scene-heading', tabindex: '-1' }, 'Сцена ' + sc.num + '. ' + sc.title);
      ui.sceneHeading = heading;
      var badges = h('div', { class: 't11-meta-row' },
        h('span', { class: 'badge badge-note' }, 'Место вывода: ' + sc.placeShort),
        sc.hypothetical ? h('span', { class: 'badge badge-short' }, 'гипотетическое место: в konspekt-app не используется') : null
      );
      var inputBox = h('div', { class: 't11-input-box' },
        h('div', { class: 'small muted' }, 'Учебный ввод и место вывода:'),
        sc.inputs.map(function (inp) {
          return h('div', { class: 't11-input-line' },
            h('div', { class: 'small muted' }, inp.label),
            h('pre', { class: 't11-code' }, inp.code)
          );
        }),
        sc.codeNote ? h('pre', { class: 't11-code' }, sc.codeNote) : null
      );

      var modeWrap = h('div', { class: 't11-options' });
      sc.modes.forEach(function (m) {
        var input = h('input', { type: 'radio', name: 't11r-mode', value: m.id, checked: s.mode === m.id });
        var label = h('label', { class: 't11-option' + (s.mode === m.id ? ' is-checked' : '') }, input, h('span', null, m.label));
        input.addEventListener('change', function () {
          if (!input.checked) return;
          s.mode = m.id;
          save();
          syncOptionClasses(modeWrap);
          onSelectionChanged();
        });
        modeWrap.appendChild(label);
      });

      var predictWrap = h('div', { class: 't11-options is-one' });
      sc.predictOptions.forEach(function (p) {
        var input = h('input', { type: 'radio', name: 't11r-predict', value: p.id, checked: s.predict === p.id });
        var label = h('label', { class: 't11-option' + (s.predict === p.id ? ' is-checked' : '') }, input, h('span', null, p.label));
        input.addEventListener('change', function () {
          if (!input.checked) return;
          s.predict = p.id;
          save();
          syncOptionClasses(predictWrap);
          onSelectionChanged();
        });
        predictWrap.appendChild(label);
      });

      var checkField = null;
      if (sc.id === 'code' && state.level === 'advanced') {
        var checkList = h('div', { class: 't11-check-list' });
        REGRESSION.forEach(function (c) {
          var input = h('input', { type: 'checkbox', name: 't11r-check', value: c.id, checked: has(s.checks, c.id) });
          input.addEventListener('change', function () {
            if (input.checked) {
              if (!has(s.checks, c.id)) s.checks.push(c.id);
            } else {
              s.checks = s.checks.filter(function (x) { return x !== c.id; });
            }
            s.checks = REGRESSION_IDS.filter(function (cid) { return has(s.checks, cid); });
            save();
            onSelectionChanged();
          });
          checkList.appendChild(h('label', { class: 't11-check' }, input, h('span', null, c.label)));
        });
        checkField = h('fieldset', { class: 't11-group' },
          h('legend', null, 'Шаг 3. Регресс: какие 3 проверки добавить (выберите ровно три)'),
          checkList
        );
      }

      var probeBtn = h('button', { type: 'button', class: 'btn primary' }, 'Проверить в песочнице');
      var resetBtn = h('button', { type: 'button', class: 'btn' }, 'Сбросить стенд');
      ui.probeBtn = probeBtn;
      probeBtn.addEventListener('click', runProbe);
      resetBtn.addEventListener('click', function () {
        cancelPending();
        showStandEmpty('Стенд сброшен. Способ и прогноз сохранены — запустите проверку снова.');
        ui.standNote.textContent = 'Стенд сброшен.';
        renderFeedback('info', 'Стенд сброшен', ['Нажмите «Проверить в песочнице», чтобы снова получить отчёт.']);
      });

      ui.standNote = h('p', { class: 'small muted', id: 't11r-stand-note' }, 'Стенд ещё не запускался для текущего выбора.');
      ui.standArea = h('div', { class: 't11-stand-area', id: 't11r-stand-area' });
      ui.feedback = h('div', { class: 't11-verdict', id: 't11r-feedback', role: 'status', 'aria-live': 'polite' });

      var card = h('section', { class: 'panel t11-scene', 'aria-labelledby': 't11r-scene-heading' },
        h('div', { class: 't11-scene-head' }, heading, badges),
        inputBox,
        h('fieldset', { class: 't11-group' }, h('legend', null, 'Шаг 1. Способ вывода / защиты'), modeWrap),
        h('fieldset', { class: 't11-group' }, h('legend', null, 'Шаг 2. Прогноз: ' + sc.predictQuestion), predictWrap),
        checkField,
        h('div', { class: 't11-actions' }, probeBtn, resetBtn),
        h('div', { class: 't11-stand-wrap' },
          h('h3', { class: 't11-subtitle' }, 'Проверка в изолированном стенде'),
          h('p', { class: 'small muted' }, 'iframe sandbox="allow-scripts" (без allow-same-origin), только srcdoc из фиксированного шаблона; CSP запрещает сеть. Ввод студента не попадает в innerHTML родителя.'),
          ui.standNote,
          ui.standArea
        ),
        ui.feedback
      );
      ui.sceneArea.appendChild(card);

      var hasProbe = !!(s.probe && s.probe.mode === s.mode && s.probe.data);
      if (hasProbe) {
        ui.standNote.textContent = 'Сохранённый отчёт прошлой пробы для выбранного способа. Iframe пересоздаётся при новом запуске.';
        renderObservation(id, s.probe.data, false);
        var v = verdict(sc, s);
        if (v.solved) {
          showVerdict(sc, s, { announce: false, allowComplete: false });
        } else {
          renderFeedback('info', 'Проба уже была', ['Часть выбора не совпадает с сохранённой пробой — нажмите «Проверить в песочнице» или верните прежний выбор.']);
        }
      } else {
        showStandEmpty('Стенд ещё не запускался для текущего выбора.');
        renderFeedback('info', 'Порядок действий', ['Выберите способ и прогноз, затем нажмите «Проверить в песочнице».']);
      }
      refreshNav();
    }

    function setLevel(level) {
      if (state.level === level) return;
      cancelPending();
      state.level = level;
      if (level === 'base' && R_SCENE_MAP[state.active].advancedOnly) state.active = 'text';
      save();
      renderNav();
      renderScene(state.active);
      updateSummary();
      api.setResult('Уровень: ' + levelLabel(level) + '.', 'info');
      if (allSolved() && !state.completed[level]) maybeComplete(false);
    }

    function buildShell() {
      var wrap = h('div', { class: 't11 t11-render' });
      root.appendChild(wrap);

      var levelField = h('fieldset', { class: 't11-level' }, h('legend', null, 'Уровень сложности'));
      [['base', 'База: 4 сцены'], ['advanced', 'Усложнение: + код-блок и регрессия']].forEach(function (pair) {
        var input = h('input', { type: 'radio', name: 't11r-level', value: pair[0], checked: state.level === pair[0] });
        input.addEventListener('change', function () {
          if (input.checked) setLevel(pair[0]);
        });
        levelField.appendChild(h('label', { class: 't11-radio' }, input, h('span', null, pair[1])));
      });

      var hero = h('section', { class: 'panel t11-hero' },
        h('p', { class: 'small muted' }, 'Учебный стенд: только безопасные маркеры, без сети. Родитель не вставляет ввод через innerHTML.'),
        h('h2', null, 'Что проверяем'),
        h('p', null, 'Для каждой сцены выберите способ вывода и спрогнозируйте, сработает ли учебный маркер. Затем проверьте прогноз в изолированном iframe: sandbox="allow-scripts" без allow-same-origin, srcdoc из фиксированного шаблона и CSP.'),
        h('details', { class: 't11-details' },
          h('summary', null, 'Справка с нуля: R4, renderB и контексты (60 секунд)'),
          h('p', null, 'R4: символы <, > и & из конспекта выводятся как текст, а не как разметка. renderB превращает строки в <h1> и <p>, а escapeHtml из renderB заменяет только &, < и >.'),
          h('p', null, 'innerHTML разбирает строку как HTML и создаёт элементы; textContent выводит её буквально. В разных местах вывода действуют разные правила: текст, атрибут title="…", URL в href, JSON внутри <script>, код-блок <pre><code>.'),
          h('p', null, 'В стенде маркер — безобидное действие внутри iframe (смена заголовка, фона или появление лишнего атрибута). CSP запрещает сеть: default-src \'none\', img-src data:, connect-src \'none\'. В изображении стоит src="data:," — как и в лекции с src=x, onerror срабатывает без запроса в сеть.')
        ),
        levelField
      );
      wrap.appendChild(hero);

      ui.nav = h('nav', { class: 't11-scenenav', 'aria-label': 'Сцены тренажёра' });
      wrap.appendChild(ui.nav);

      ui.sceneArea = h('div', { class: 't11-scene-area', id: 't11r-scene-area' });
      wrap.appendChild(ui.sceneArea);

      ui.progressText = h('p', { class: 't11-result-score' });
      ui.summaryList = h('ul', { class: 't11-summary-list' });
      ui.completeBox = h('div');
      ui.refTableWrap = h('div', { class: 't11-ref-table-wrap' });
      var reflectionEl = h('textarea', {
        id: 't11r-reflection', rows: '3', maxlength: '600',
        placeholder: 'Например: escapeHtml из renderB достаточен для текста, но не для атрибута, URL и JSON внутри script.'
      });
      reflectionEl.value = state.reflection;
      reflectionEl.addEventListener('input', function () {
        state.reflection = reflectionEl.value.slice(0, 600);
        save();
      });
      var summary = h('section', { class: 'panel t11-summary', 'aria-labelledby': 't11r-summary-heading' },
        h('h2', { id: 't11r-summary-heading' }, 'Итог и самопроверка'),
        ui.progressText,
        ui.summaryList,
        ui.completeBox,
        h('div', { class: 'field' },
          h('label', { for: 't11r-reflection' }, 'Короткий вывод своими словами (не оценивается автоматически)'),
          reflectionEl,
          h('small', null, 'Текст не влияет на баллы и проверяется по рубрике и на защите.')
        ),
        h('details', { class: 't11-details' },
          h('summary', null, 'Образец вывода и чек-лист самопроверки'),
          h('p', null, 'Образец: «escapeHtml из renderB экранирует & < > и годится для текстового узла; в атрибуте title нужны кавычки, в href — allowlist схем, а JSON внутри script требует замены < на \\u003c».'),
          h('ul', null,
            h('li', null, 'Я могу назвать место вывода и правило для него, не смешивая текст, атрибут, URL и script.'),
            h('li', null, 'Я объясняю, почему escapeHtml(& < >) недостаточен в атрибуте title.'),
            h('li', null, 'Я различаю «безопасно» и «функция сохранена»: удаление тегов и замена всего HTML на текст ломают R4 и оформление.'),
            h('li', null, 'Я проверил(а) прогноз в стенде и могу объяснить, что именно наблюдал(а).')
          )
        ),
        ui.refTableWrap
      );
      wrap.appendChild(summary);
    }

    buildShell();
    window.addEventListener('message', onMessage);
    renderNav();
    renderScene(state.active);
    updateSummary();
    if (allSolved() && !state.completed[state.level]) maybeComplete(true);

    return function cleanup() {
      cancelPending();
      window.removeEventListener('message', onMessage);
    };
  }

  /* ===================== Тренажёр 2: t11-threat-model ===================== */

  var T_ACCESS_STATUSES = [
    { id: 'ok', label: 'Соответствует' },
    { id: 'violation', label: 'Нарушение' },
    { id: 'unchecked', label: 'Не проверено' },
    { id: 'gap', label: 'Пробел требований' }
  ];

  var T_ACCESS_CASES = [
    { id: '1', state: 'действует', token: 'правильный', observation: 'содержимое выдано', expected: 'ok', base: true,
      explain: 'Разрешённый случай S5: публикация действует, токен правильный — содержимое выдаётся.' },
    { id: '2', state: 'действует', token: 'нет', observation: 'содержимое выдано', expected: 'violation', base: true,
      explain: 'Подтверждённое нарушение S5: без токена содержимое выдано (учебное наблюдение).' },
    { id: '3', state: 'действует', token: 'неверный', observation: 'результата нет', expected: 'unchecked', base: true,
      explain: '«Результата нет» без зафиксированных условий и ожидаемого отсутствия содержимого — не проверено, а не успех.' },
    { id: '4', state: 'действует', token: 'другой публикации', observation: 'результата нет', expected: 'unchecked', base: false,
      explain: 'Токен другой публикации: результат не зафиксирован как проверка — не проверено.' },
    { id: '5', state: 'снята', token: 'ранее правильный', observation: 'результата нет', expected: 'unchecked', base: false,
      explain: 'Снятая публикация: «результата нет» не подтверждает отказ — не проверено.' },
    { id: '6', state: 'действует', token: 'правильный, ссылку передали Борису', observation: 'содержимое выдано', expected: 'ok', base: true,
      explain: 'Допустимо по S5: персональных прав нет, доступ даёт ссылка с токеном; это ограничение модели, а не дефект.' },
    { id: '7', state: 'черновик', token: '—', observation: 'механизм не описан', expected: 'gap', base: false,
      explain: 'Пробел требований S1: механизм защиты черновика не задан — нужно уточнить требование и проверить.' }
  ];

  var T_MODEL_FIELDS = [
    {
      key: 'asset', label: '1. Актив', hint: 'Что защищаем и что теряет пользователь, если доступ получит посторонний?',
      options: [
        { id: 'publication', label: 'Содержимое публикации 42 (и черновика)', base: true },
        { id: 'design', label: 'Оформление и вёрстка страницы публикации', base: true },
        { id: 'browser', label: 'Браузер посетителя', base: true },
        { id: 'all_tokens', label: 'Список токенов всех публикаций' }
      ],
      correct: 'publication',
      explain: 'Актив — содержимое публикации 42: именно его раскрывает выдача без токена.'
    },
    {
      key: 'boundary', label: '2. Граница доверия', hint: 'Где происходит переход и что на нём проверяется?',
      options: [
        { id: 'browser_server', label: 'Браузер посетителя → сервер выдачи: проверка номера, состояния публикации и токена', base: true },
        { id: 'input_html', label: 'Ввод конспекта → HTML презентации', base: true },
        { id: 'pkg_build', label: 'Пакет из реестра → сборка', base: true },
        { id: 'cdn_browser', label: 'CDN → браузер' }
      ],
      correct: 'browser_server',
      explain: 'Содержимое выдаёт сервер выдачи; там же должна проверяться правомерность запроса.'
    },
    {
      key: 'threat', label: '3. Угроза (нарушитель и сценарий)', hint: 'Кто, что зная, делает и что наблюдает?',
      options: [
        { id: 'stranger_no_token', label: 'Посторонний знает номер /p/42, не знает токен → запрос /p/42 без токена', base: true },
        { id: 'boris_legal', label: 'Борис получил легальную ссылку → открывает публикацию по ней', base: true },
        { id: 'anna_own', label: 'Анна открывает свою публикацию по своей ссылке', base: true },
        { id: 'bot_bruteforce', label: 'Бот без ограничений перебирает токены' },
        { id: 'editor_xss', label: 'Автор вставляет тег в заголовок → XSS в предпросмотре' }
      ],
      correct: 'stranger_no_token',
      explain: 'Угроза по кейсу: посторонний знает номер публикации, но не токен, и запрашивает /p/42 без токена. Борис и Анна — разрешённые случаи, остальное — другие границы или неподтверждённые сценарии.'
    },
    {
      key: 'measure', label: '4. Мера (контрмера)', hint: 'Что именно проверить до выдачи содержимого?',
      options: [
        { id: 'verify_state_token', label: 'На сервере выдачи до отдачи содержимого проверять состояние публикации (действует/снята) и токен именно этой публикации', base: true },
        { id: 'hide_link', label: 'Скрыть ссылку в интерфейсе', base: true },
        { id: 'deny_all', label: 'Запретить просмотр всем', base: true },
        { id: 'blacklist_script', label: 'Запретить слово script в URL' },
        { id: 'accept_risk', label: 'Принять остаточный риск' }
      ],
      correct: 'verify_state_token',
      explain: 'Мера — проверка состояния публикации и токена именно запрошенной публикации на сервере выдачи. Скрытие ссылки не защита, запрет всем ломает функцию, принятие риска не заменяет обязательное S5.'
    },
    {
      key: 'residual', label: '5. Остаточный риск', hint: 'Что остаётся после проверки токена и состояния?',
      options: [
        { id: 'token_leak', label: 'Утечка токена из URL (Referer, логи, история) и пересылка ссылки: нужны срок жизни, отзыв, ротация и Referrer-Policy: no-referrer', base: true },
        { id: 'none', label: 'Нулевой: после проверки токена риск исчезает', base: true },
        { id: 'design_only', label: 'Только оформление: содержимое уже защищено', base: true },
        { id: 'xss_only', label: 'Только XSS в предпросмотре; токен в URL безопасен' }
      ],
      correct: 'token_leak',
      explain: 'Даже с проверкой токена остаётся риск его утечки из URL и пересылки ссылки: нужны срок жизни, отзыв, ротация, no-referrer и аккуратность с логами.'
    }
  ];

  var T_FINDING = {
    id: {
      label: 'ID находки', correct: 'F-S5-01',
      base: [
        { id: 'F-S5-01', label: 'F-S5-01 — первая находка по S5' },
        { id: 'F-S1-01', label: 'F-S1-01 — пробел требований S1 (ещё не находка)' },
        { id: 'F-R4-01', label: 'F-R4-01 — нарушение R4 в сервисе (не подтверждено)' }
      ],
      extra: [{ id: 'F-BUG-01', label: 'F-BUG-01 — дефект вёрстки' }],
      explain: 'Подтверждённая находка относится к S5; S1 — пробел требований, R4 в сервисе не проверялся.'
    },
    where: {
      label: 'Где', correct: 'server_issue',
      base: [
        { id: 'server_issue', label: 'Сервер выдачи: обработчик /p/:id (проверка доступа к публикации)' },
        { id: 'browser_render', label: 'Браузер: рендер конспекта (innerHTML)' },
        { id: 'ci_pipeline', label: 'CI: сборка и публикация' }
      ],
      extra: [{ id: 'draft_ui', label: 'Интерфейс черновика' }],
      explain: 'Выдача содержимого без токена происходит на сервере выдачи в обработчике /p/:id.'
    },
    steps: {
      label: 'Шаги', correct: 'no_token',
      base: [
        { id: 'no_token', label: '1) Открыть /p/42 без параметра s; 2) дождаться ответа сервера выдачи; 3) зафиксировать, выдано ли содержимое' },
        { id: 'with_token', label: '1) Открыть /p/42?s=TA; 2) получить содержимое' },
        { id: 'xss', label: '1) Ввести <img onerror=…> в предпросмотр; 2) проверить фон' }
      ],
      extra: [{ id: 'wrong_token', label: '1) Открыть /p/42?s=TA-неверный; 2) ожидать отказа' }],
      explain: 'Воспроизведение нарушения S5: запрос /p/42 без токена. Успешный вход с токеном — разрешённый случай, а не шаги нарушения.'
    },
    fact: {
      label: 'Факт / ожидание', correct: 'split',
      base: [
        { id: 'split', label: 'Ожидание по S5: содержимое не выдаётся → факт (учебное наблюдение): содержимое выдано; версия реального продукта неизвестна' },
        { id: 'matched', label: 'Ожидание и факт совпали: содержимое не выдано' },
        { id: 'no_expect', label: 'Ожидание не задано; факт — «результата нет»' }
      ],
      extra: [{ id: 'r4', label: 'Ожидание R4: теги видны буквально; факт: теги исполнились' }],
      explain: 'Поле фиксирует и ожидание (S5), и факт (учебное наблюдение), и ограничение: реальная версия неизвестна.'
    },
    conditions: {
      label: 'Условия', correct: 'no_token_active',
      base: [
        { id: 'no_token_active', label: 'Публикация 42 действует; посетителю известен номер /p/42; токена нет; доступ анонимный' },
        { id: 'boris', label: 'Публикация 42 действует; Борис открыл ссылку с правильным токеном s=TA' },
        { id: 'draft', label: 'Черновик; механизм доступа не описан' }
      ],
      extra: [{ id: 'admin', label: 'Автор в своём кабинете' }],
      explain: 'Условия находки: публикация действует, номер известен, токена нет.'
    },
    impact: {
      label: 'Влияние (последствия и приоритет)', correct: 'one_pub_block',
      base: [
        { id: 'one_pub_block', label: 'Раскрыта одна публикация; нарушение обязательного S5 без знания секрета блокирует учебный выпуск; доступ ко всем публикациям не доказан' },
        { id: 'all_pubs', label: 'Доказан доступ ко всем публикациям и черновикам; критично' },
        { id: 'cosmetic', label: 'Косметическая проблема оформления; низкий приоритет' }
      ],
      extra: [{ id: 'scanner', label: 'Высокий уровень сканера F1 — достаточное основание, масштаб не важен' }],
      explain: 'Подтверждённый вред — раскрытие одной публикации; возможный масштаб не установлен; нарушение обязательного S5 блокирует выпуск.'
    },
    fix: {
      label: 'Рекомендация (исправление)', correct: 'verify_state_token',
      base: [
        { id: 'verify_state_token', label: 'На сервере выдачи до отдачи содержимого проверять состояние публикации (действует/снята) и токен именно запрошенной публикации' },
        { id: 'hide_link', label: 'Скрыть ссылку в интерфейсе' },
        { id: 'deny_all', label: 'Запретить просмотр публикаций всем' }
      ],
      extra: [{ id: 'blacklist', label: 'Запретить слово script в URL' }],
      explain: 'Исправление — проверка состояния и токена именно запрошенной публикации на сервере выдачи; скрытие ссылки не защита, запрет всем ломает функцию.'
    }
  };

  var T_RETEST_BASE = [
    { id: 'all', label: 'Все случаи таблицы (включая разрешённый просмотр с правильным токеном) на новой версии' },
    { id: 'attack_only', label: 'Только атакующий случай: запрос без токена' },
    { id: 'happy', label: 'Только разрешённый просмотр с правильным токеном' }
  ];

  var T_RETEST_ADV = [
    { id: 'allowed', label: 'Правильный токен, публикация действует → содержимое выдаётся (разрешённый случай сохранён)', ok: true },
    { id: 'no_token', label: 'Без токена, публикация действует → содержимого нет', ok: true },
    { id: 'wrong', label: 'Неверный токен → содержимого нет', ok: true },
    { id: 'other', label: 'Токен другой публикации → содержимого нет', ok: true },
    { id: 'removed', label: 'Публикация снята, ранее правильный токен → содержимого нет', ok: true },
    { id: 'skip_allowed', label: 'Пропустить разрешённый просмотр, чтобы не тратить время', ok: false }
  ];

  var T_TOKEN_CHECKS = [
    { id: 'entropy_revoke', label: 'Криптостойкая случайность токена (≥128 бит), срок жизни и отзыв/ротация', ok: true },
    { id: 'leak_channels', label: 'Каналы утечки: Referer, история браузера, логи, пересылка ссылки', ok: true },
    { id: 'policy_no_logs', label: 'Referrer-Policy: no-referrer, не логировать токен, ограничить перебор', ok: true },
    { id: 'ban_script', label: 'Запретить слово script в ссылке', ok: false },
    { id: 'hide_css', label: 'Скрыть ссылку в CSS', ok: false },
    { id: 'cvss', label: 'Повысить CVSS в отчёте', ok: false }
  ];

  var T_DECISIONS = [
    { id: 'allow', label: 'Допустить' },
    { id: 'block', label: 'Не допустить' },
    { id: 'unknown', label: 'Недостаточно данных' }
  ];

  var T_NEXT = [
    { id: 'fix_retest_all', label: 'Исправить и повторить все случаи таблицы, включая разрешённый просмотр', base: true },
    { id: 'fix_only', label: 'Только исправить (повторные проверки не нужны)', base: true },
    { id: 'accept_risk', label: 'Принять остаточный риск и выпустить', base: true },
    { id: 'hide_link', label: 'Скрыть ссылку в интерфейсе' }
  ];

  function tStatusLabel(id) {
    return labelOf(T_ACCESS_STATUSES, id);
  }

  function mountThreatModel(root, api) {
    var h = api.h;
    root.appendChild(h('style', { text: THREAT_CSS }));

    var state = normalizeThreatState(api.loadState(null));
    var ui = { marks: {}, selects: {}, wrap: null, resultPanel: null, resultBody: null };
    var lastGrade = null;

    function normalizeThreatState(raw) {
      var src = raw && typeof raw === 'object' ? raw : {};
      var out = {
        v: 1,
        level: src.level === 'advanced' ? 'advanced' : 'base',
        access: {},
        model: {},
        finding: {
          id: '', where: '', steps: '', fact: '', conditions: '', impact: '', fix: '',
          retestBase: '', retest: []
        },
        decision: { decision: '', next: '' },
        tokenChecks: [],
        best: { base: 0, advanced: 0 },
        completed: { base: false, advanced: false }
      };
      T_ACCESS_CASES.forEach(function (c) {
        var v = src.access && typeof src.access === 'object' ? src.access[c.id] : '';
        out.access[c.id] = optionExists(T_ACCESS_STATUSES, v) ? v : '';
      });
      T_MODEL_FIELDS.forEach(function (f) {
        var v = src.model && typeof src.model === 'object' ? src.model[f.key] : '';
        out.model[f.key] = optionExists(f.options, v) ? v : '';
      });
      ['id', 'where', 'steps', 'fact', 'conditions', 'impact', 'fix'].forEach(function (k) {
        var all = T_FINDING[k].base.concat(T_FINDING[k].extra || []);
        var v = src.finding && typeof src.finding === 'object' ? src.finding[k] : '';
        out.finding[k] = optionExists(all, v) ? v : '';
      });
      out.finding.retestBase = src.finding && optionExists(T_RETEST_BASE, src.finding.retestBase) ? src.finding.retestBase : '';
      if (src.finding && Array.isArray(src.finding.retest)) {
        T_RETEST_ADV.forEach(function (r) {
          if (src.finding.retest.indexOf(r.id) !== -1) out.finding.retest.push(r.id);
        });
      }
      out.decision.decision = src.decision && optionExists(T_DECISIONS, src.decision.decision) ? src.decision.decision : '';
      out.decision.next = src.decision && optionExists(T_NEXT, src.decision.next) ? src.decision.next : '';
      if (Array.isArray(src.tokenChecks)) {
        T_TOKEN_CHECKS.forEach(function (t) {
          if (src.tokenChecks.indexOf(t.id) !== -1) out.tokenChecks.push(t.id);
        });
      }
      if (src.best && typeof src.best === 'object') {
        out.best.base = typeof src.best.base === 'number' && isFinite(src.best.base) ? Math.max(0, Math.min(16, Math.round(src.best.base))) : 0;
        out.best.advanced = typeof src.best.advanced === 'number' && isFinite(src.best.advanced) ? Math.max(0, Math.min(20, Math.round(src.best.advanced))) : 0;
      }
      if (src.completed && typeof src.completed === 'object') {
        out.completed.base = src.completed.base === true;
        out.completed.advanced = src.completed.advanced === true;
      }
      return out;
    }

    function save() { api.saveState(state); }

    function maxFor(level) {
      return level === 'advanced' ? 20 : 16;
    }

    function grade() {
      var adv = state.level === 'advanced';
      var marks = {};
      var wrong = [];

      var cases = T_ACCESS_CASES.filter(function (c) { return adv || c.base; });
      var accessScore = 0;
      cases.forEach(function (c) {
        var val = state.access[c.id] || '';
        var ok = val === c.expected;
        if (ok) accessScore += 1;
        marks['access:' + c.id] = { correct: ok, answered: !!val };
        if (!ok) {
          wrong.push({
            label: 'Случай ' + c.id + ' (' + c.state + '; токен: ' + c.token + '; наблюдение: ' + c.observation + ')',
            correctLabel: tStatusLabel(c.expected),
            explain: c.explain,
            unanswered: !val
          });
        }
      });

      var modelScore = 0;
      T_MODEL_FIELDS.forEach(function (f) {
        var val = state.model[f.key] || '';
        var ok = val === f.correct;
        if (ok) modelScore += 1;
        marks['model:' + f.key] = { correct: ok, answered: !!val };
        if (!ok) {
          wrong.push({
            label: 'Модель угроз — ' + f.label,
            correctLabel: labelOf(f.options, f.correct),
            explain: f.explain,
            unanswered: !val
          });
        }
      });

      var findKeys = ['id', 'where', 'steps', 'fact', 'conditions', 'impact', 'fix'];
      var findPartOk = {};
      findKeys.forEach(function (k) {
        var def = T_FINDING[k];
        var val = state.finding[k] || '';
        var ok = val === def.correct;
        findPartOk[k] = ok;
        marks['find:' + k] = { correct: ok, answered: !!val };
        if (!ok) {
          wrong.push({
            label: 'Находка — ' + def.label,
            correctLabel: labelOf(def.base.concat(def.extra || []), def.correct),
            explain: def.explain,
            unanswered: !val
          });
        }
      });
      var field1Ok = findPartOk.id && findPartOk.where && findPartOk.steps && findPartOk.fact;

      var retestOk;
      var retestCorrectLabel;
      var retestExplain;
      var retestAnswered;
      if (!adv) {
        retestOk = state.finding.retestBase === 'all';
        retestAnswered = !!state.finding.retestBase;
        retestCorrectLabel = labelOf(T_RETEST_BASE, 'all');
        retestExplain = 'Повторная проверка должна охватывать все случаи таблицы, включая разрешённый просмотр: иначе исправление может сломать функцию.';
      } else {
        var selected = state.finding.retest || [];
        var needed = T_RETEST_ADV.filter(function (r) { return r.ok; }).map(function (r) { return r.id; });
        retestOk = selected.length === needed.length && needed.every(function (id) { return selected.indexOf(id) !== -1; });
        retestAnswered = selected.length > 0;
        retestCorrectLabel = 'Все пять случаев таблицы: разрешённый просмотр сохраняется, без токена / неверный токен / токен другой публикации / снятая публикация — содержимого нет';
        retestExplain = 'Нужно выбрать все пять случаев и не выбирать пропуск разрешённого просмотра: разрешённый просмотр должен сохраниться.';
      }
      marks['find:retest'] = { correct: retestOk, answered: retestAnswered };
      if (!retestOk) {
        wrong.push({
          label: 'Находка — Поле 5. Повторная проверка',
          correctLabel: retestCorrectLabel,
          explain: retestExplain,
          unanswered: !retestAnswered
        });
      }
      var findingScore = (field1Ok ? 1 : 0) + (findPartOk.conditions ? 1 : 0) + (findPartOk.impact ? 1 : 0) + (findPartOk.fix ? 1 : 0) + (retestOk ? 1 : 0);

      var tokenScore = 0;
      if (adv) {
        var tc = state.tokenChecks || [];
        var okIds = T_TOKEN_CHECKS.filter(function (t) { return t.ok; }).map(function (t) { return t.id; });
        var tokenOk = tc.length === okIds.length && okIds.every(function (id) { return tc.indexOf(id) !== -1; });
        tokenScore = tokenOk ? 1 : 0;
        marks['token:checks'] = { correct: tokenOk, answered: tc.length > 0 };
        if (!tokenOk) {
          wrong.push({
            label: 'Условия секретной ссылки S5 (токен в URL)',
            correctLabel: okIds.map(function (id) { return labelOf(T_TOKEN_CHECKS, id); }).join('; '),
            explain: 'Нужны ровно три верные проверки: криптостойкость и отзыв, каналы утечки (Referer/история/логи), Referrer-Policy и отсутствие токена в логах. Запрет слова script, скрытие ссылки в CSS и повышение CVSS ничего не дают.',
            unanswered: tc.length === 0
          });
        }
      } else {
        marks['token:checks'] = { skipped: true };
      }

      var decOk = state.decision.decision === 'block';
      var nextOk = state.decision.next === 'fix_retest_all';
      var decScore = (decOk ? 1 : 0) + (nextOk ? 1 : 0);
      marks['dec:decision'] = { correct: decOk, answered: !!state.decision.decision };
      marks['dec:next'] = { correct: nextOk, answered: !!state.decision.next };
      if (!decOk) {
        wrong.push({
          label: 'Решение о допуске',
          correctLabel: 'Не допустить',
          explain: 'Подтверждённое нарушение обязательного S5 блокирует учебный выпуск; «недостаточно данных» не подходит, потому что нарушение уже подтверждено учебным наблюдением.',
          unanswered: !state.decision.decision
        });
      }
      if (!nextOk) {
        wrong.push({
          label: 'Следующий шаг',
          correctLabel: 'Исправить и повторить все случаи таблицы, включая разрешённый просмотр',
          explain: 'Нельзя принять нарушение обязательного правила; повторная проверка должна включать разрешённый случай, чтобы убедиться, что функция сохранена.',
          unanswered: !state.decision.next
        });
      }

      var total = accessScore + modelScore + findingScore + tokenScore + decScore;
      var max = cases.length + 5 + 5 + (adv ? 1 : 0) + 2;
      var threshold = adv ? 18 : 16;
      var decisionGate = decOk && nextOk;
      return {
        level: state.level, adv: adv,
        access: { score: accessScore, max: cases.length },
        model: { score: modelScore, max: 5 },
        finding: { score: findingScore, max: 5 },
        token: { score: tokenScore, max: adv ? 1 : 0 },
        decision: { score: decScore, max: 2 },
        total: total, max: max, threshold: threshold, decisionGate: decisionGate,
        passed: total >= threshold && decisionGate,
        marks: marks, wrong: wrong
      };
    }

    function completionData(g) {
      var adv = g.adv;
      var decLabel = labelOf(T_DECISIONS, state.decision.decision) || 'решение не выбрано';
      var nextLabel = labelOf(T_NEXT, state.decision.next) || 'шаг не выбран';
      var observed = 'Уровень «' + (adv ? 'Усложнение' : 'База') + '»: ' + g.total + ' из ' + g.max + ' баллов (порог ' + g.threshold + '). ' +
        'Доступ: ' + g.access.score + ' из ' + g.access.max + '; модель угроз: ' + g.model.score + ' из 5; находка: ' + g.finding.score + ' из 5' +
        (adv ? '; условия токена в URL: ' + g.token.score + ' из 1' : '') + '; решение: ' + g.decision.score + ' из 2. ' +
        'Выбрано решение: «' + decLabel + '»; следующий шаг: «' + nextLabel + '». ' +
        (g.total < g.max ? 'Часть пунктов не совпала с эталоном — см. разбор в тренажёре.' : 'Все пункты совпали с эталоном.');
      return {
        summary: 'Модель угроз и находка S5: ' + g.total + ' из ' + g.max + ' (уровень «' + (adv ? 'Усложнение' : 'База') + '»)',
        detail: 'Учебный кейс S5: классификация случаев доступа, модель угроз из 5 строк, находка из 5 полей, решение о допуске и повторная проверка.',
        entry: {
          type: 'security',
          method: 'threat-model',
          requirementOrRisk: {
            text: 'Модель угроз S5, находка о выдаче публикации без токена и решение о допуске',
            refs: ['S5', 'S1', 'R4', 'OWASP Top 10:2025 A01/A05/A03', 'учебная модель S1–S5']
          },
          expected: 'Классификация случаев доступа по S5 (разрешённый просмотр и передача ссылки допустимы, выдача без токена — подтверждённое нарушение, остальные случаи не проверены, черновик — пробел требований S1); модель угроз из 5 строк: публикация, граница браузер→сервер выдачи, посторонний без токена, проверка состояния и токена, остаточный риск утечки токена из URL; находка F-S5-01 из 5 полей; решение — не допустить, исправить и повторить все случаи таблицы, включая разрешённый просмотр.',
          observed: observed,
          conditions: {
            version: 'учебная модель S1–S5 (занятие 11, план А); konspekt-app S5 не реализует',
            env: 'локальный тренажёр без сети, учебный кейс сервиса публикаций'
          },
          status: 'failed',
          decision: 'hold',
          limitation: 'Учебная модель S1–S5 и сервис публикаций вымышлены; реальный сервис и konspekt-app не проверялись, S5 в konspekt-app не реализован, поэтому запись не доказывает состояние реального продукта.',
          provenance: 'own'
        },
        autoChecks: {
          level: state.level,
          total: g.total, max: g.max, threshold: g.threshold,
          access: g.access.score, model: g.model.score, finding: g.finding.score,
          token: g.token.score, decision: g.decision.score
        }
      };
    }

    function makeMark(key, placeholder) {
      var ph = placeholder || '—';
      var el = h('span', { class: 't11-mark' }, ph);
      ui.marks[key] = { el: el, placeholder: ph };
      return el;
    }

    function markStale() {
      if (!lastGrade) return;
      lastGrade = null;
      var keys = Object.keys(ui.marks);
      for (var i = 0; i < keys.length; i++) {
        var m = ui.marks[keys[i]];
        m.el.textContent = m.placeholder;
        m.el.className = 't11-mark';
      }
      renderResult(null, false, true);
    }

    function renderMarks(g) {
      var keys = Object.keys(ui.marks);
      for (var i = 0; i < keys.length; i++) {
        var key = keys[i];
        var m = ui.marks[key];
        var info = g.marks[key];
        if (!info || info.skipped) {
          m.el.textContent = m.placeholder;
          m.el.className = 't11-mark';
          continue;
        }
        if (info.correct) {
          m.el.textContent = '✓ Верно';
          m.el.className = 't11-mark is-ok';
        } else {
          m.el.textContent = info.answered ? '✗ Неверно' : '✗ Не выбрано';
          m.el.className = 't11-mark is-bad';
        }
      }
    }

    function rubricDetails() {
      return h('details', { class: 't11-details' },
        h('summary', null, 'Рубрика самопроверки (что проверяет эталон)'),
        h('ul', null,
          h('li', null, 'Доступ: разрешённый случай и передача ссылки Борису — «соответствует S5»; выдача без токена — «нарушение»; случаи без зафиксированного результата — «не проверено»; неописанный черновик — «пробел требований S1».'),
          h('li', null, 'Модель угроз (5 строк): актив → граница доверия → угроза (нарушитель и сценарий) → мера → остаточный риск.'),
          h('li', null, 'Находка (5 полей): требование и свидетельство (ID, где, шаги, факт/ожидание) → условия → влияние → рекомендация → повторная проверка.'),
          h('li', null, 'Решение: при подтверждённом нарушении обязательного S5 — не допускать; следующий шаг — исправить и повторить все случаи таблицы, включая разрешённый просмотр.'),
          h('li', null, 'Свободный текст в тренажёре не оценивается; баллы ставятся только за выбранные варианты.')
        )
      );
    }

    function renderResult(g, justCompleted, stale) {
      if (!ui.resultBody) return;
      clearNode(ui.resultBody);
      if (stale) {
        ui.resultBody.appendChild(h('div', { class: 'warn-box' }, 'Ответы изменились — нажмите «Проверить работу» ещё раз.'));
        if (state.best[state.level] > 0) {
          ui.resultBody.appendChild(h('p', { class: 'small muted' }, 'Лучший результат уровня: ' + state.best[state.level] + ' из ' + maxFor(state.level) + '.'));
        }
        return;
      }
      if (!g) {
        if (state.completed[state.level]) {
          ui.resultBody.appendChild(h('div', { class: 'ok-box' }, 'Критерий уровня уже выполнен ранее: лучший результат ' + state.best[state.level] + ' из ' + maxFor(state.level) + '. Запись в досье сформирована; можно тренироваться заново.'));
        } else {
          ui.resultBody.appendChild(h('p', { class: 'muted' }, 'Заполните разделы и нажмите «Проверить работу». Лучший результат уровня: ' + (state.best[state.level] || 0) + ' из ' + maxFor(state.level) + ' (порог ' + (state.level === 'advanced' ? 18 : 16) + ' и верное решение о допуске).'));
        }
        ui.resultBody.appendChild(rubricDetails());
        return;
      }
      ui.resultBody.appendChild(h('p', { class: 't11-result-score' }, 'Баллы: ' + g.total + ' из ' + g.max + '. Порог освоения: ' + g.threshold + ' и верное решение о допуске.'));
      if (g.passed) {
        ui.resultBody.appendChild(h('div', { class: 'ok-box' },
          h('strong', null, 'Критерий освоения достигнут. '),
          justCompleted
            ? 'Запись сформирована в панели результата ниже: проверьте ограничение вывода и решение, затем сохраните в досье.'
            : 'Критерий этого уровня уже был выполнен ранее; новая запись не создаётся.'
        ));
      } else if (g.total >= g.threshold && !g.decisionGate) {
        ui.resultBody.appendChild(h('div', { class: 'error-box' },
          h('strong', null, 'Баллов достаточно, но решение неверно. '),
          'При подтверждённом нарушении обязательного S5 нельзя допустить выпуск или принять остаточный риск: исправьте решение о допуске и следующий шаг, затем проверьте снова.'
        ));
      } else {
        ui.resultBody.appendChild(h('div', { class: 'error-box' },
          h('strong', null, 'Пока недостаточно. '),
          'Нужно не меньше ' + g.threshold + ' из ' + g.max + ' и верное решение о допуске. Исправьте отмеченные пункты и проверьте снова.'
        ));
      }
      ui.resultBody.appendChild(h('ul', { class: 't11-breakdown' },
        h('li', null, 'Доступ: ' + g.access.score + ' из ' + g.access.max),
        h('li', null, 'Модель угроз: ' + g.model.score + ' из 5'),
        h('li', null, 'Находка: ' + g.finding.score + ' из 5'),
        g.adv ? h('li', null, 'Условия токена в URL: ' + g.token.score + ' из 1') : null,
        h('li', null, 'Решение: ' + g.decision.score + ' из 2')
      ));
      if (g.wrong.length) {
        ui.resultBody.appendChild(h('h3', null, 'Что исправить (' + g.wrong.length + ')'));
        var list = h('ul', { class: 't11-fix-list' });
        g.wrong.forEach(function (w) {
          list.appendChild(h('li', null,
            h('strong', null, w.label + ': '),
            (w.unanswered ? 'ответ не выбран. ' : 'неверно. '),
            'Верно: «' + w.correctLabel + '». ',
            w.explain || ''
          ));
        });
        ui.resultBody.appendChild(list);
      } else {
        ui.resultBody.appendChild(h('p', { class: 'small muted' }, 'Все пункты совпали с эталоном.'));
      }
      ui.resultBody.appendChild(rubricDetails());
    }

    function runCheck() {
      var g = grade();
      lastGrade = g;
      state.best[g.level] = Math.max(state.best[g.level] || 0, g.total);
      var justCompleted = false;
      if (g.passed && !state.completed[g.level]) {
        state.completed[g.level] = true;
        justCompleted = true;
      }
      save();
      renderMarks(g);
      if (g.passed) {
        api.setResult('Работа зачтена: ' + g.total + ' из ' + g.max + ' (порог ' + g.threshold + ', уровень «' + (g.adv ? 'Усложнение' : 'База') + '»).', 'ok');
      } else if (g.total >= g.threshold && !g.decisionGate) {
        api.setResult('Баллов достаточно (' + g.total + ' из ' + g.max + '), но решение о допуске или следующий шаг неверны. Исправьте решение и проверьте снова.', 'error');
      } else {
        api.setResult('Пока недостаточно: ' + g.total + ' из ' + g.max + ' (порог ' + g.threshold + '). Исправьте отмеченные пункты и проверьте снова.', 'error');
      }
      if (justCompleted) api.complete(completionData(g));
      renderResult(g, justCompleted, false);
      var heading = ui.resultPanel ? ui.resultPanel.querySelector('#t11t-result-heading') : null;
      if (heading) {
        try { heading.focus({ preventScroll: false }); } catch (err) { heading.focus(); }
      }
    }

    function pruneForLevel() {
      if (state.level !== 'base') return;
      T_MODEL_FIELDS.forEach(function (f) {
        var opts = f.options.filter(function (o) { return o.base; });
        if (state.model[f.key] && !optionExists(opts, state.model[f.key])) state.model[f.key] = '';
      });
      ['id', 'where', 'steps', 'fact', 'conditions', 'impact', 'fix'].forEach(function (k) {
        if (state.finding[k] && !optionExists(T_FINDING[k].base, state.finding[k])) state.finding[k] = '';
      });
      if (state.decision.next && !optionExists(T_NEXT.filter(function (o) { return o.base; }), state.decision.next)) {
        state.decision.next = '';
      }
    }

    function setLevel(level) {
      if (state.level === level) return;
      state.level = level;
      pruneForLevel();
      lastGrade = null;
      save();
      renderAll();
      var radio = root.querySelector('input[name="t11t-level"][value="' + level + '"]');
      if (radio) { try { radio.focus(); } catch (err) { /* без фокуса */ } }
      api.setResult('Уровень: ' + (level === 'advanced' ? 'Усложнение' : 'База') + '.', 'info');
    }

    function buildSelectField(opts) {
      var sel = h('select', { id: opts.id, 'aria-label': opts.ariaLabel || opts.label });
      sel.appendChild(h('option', { value: '' }, '— выберите —'));
      opts.options.forEach(function (o) {
        sel.appendChild(h('option', { value: o.id, selected: opts.value === o.id }, o.label));
      });
      sel.addEventListener('change', function () {
        opts.onChange(sel.value);
        save();
        markStale();
      });
      ui.selects[opts.id] = sel;
      return sel;
    }

    function accessPanel(adv, cases) {
      var tbody = h('tbody');
      cases.forEach(function (c) {
        var sel = h('select', { id: 't11t-case-' + c.id, 'aria-label': 'Статус случая ' + c.id });
        sel.appendChild(h('option', { value: '' }, '— выберите —'));
        T_ACCESS_STATUSES.forEach(function (st) {
          sel.appendChild(h('option', { value: st.id, selected: state.access[c.id] === st.id }, st.label));
        });
        sel.addEventListener('change', function () {
          state.access[c.id] = sel.value;
          save();
          markStale();
        });
        ui.selects['case-' + c.id] = sel;
        var mark = makeMark('access:' + c.id, 'не проверялось');
        tbody.appendChild(h('tr', null,
          h('th', { scope: 'row' }, c.id),
          h('td', null, c.state),
          h('td', null, c.token),
          h('td', null, c.observation),
          h('td', null, sel),
          h('td', null, mark)
        ));
      });
      var table = h('table', { class: 'dossier-table t11-table' },
        h('caption', null, 'Случаи доступа к публикации 42 (учебные данные; случаев: ' + cases.length + ')'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, '№'),
          h('th', { scope: 'col' }, 'Состояние'),
          h('th', { scope: 'col' }, 'Токен'),
          h('th', { scope: 'col' }, 'Наблюдение'),
          h('th', { scope: 'col' }, 'Статус'),
          h('th', { scope: 'col' }, 'Проверка')
        )),
        tbody
      );
      return h('section', { class: 'panel' },
        h('h2', null, '1. Классификация случаев доступа'),
        h('p', { class: 'small muted' }, adv
          ? 'Усложнение: все 7 случаев. Для каждого выберите статус: соответствует / нарушение / не проверено / пробел требований.'
          : 'База: 4 случая (1, 2, 3, 6). Для каждого выберите статус: соответствует / нарушение / не проверено / пробел требований.'),
        h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Таблица случаев доступа' }, table)
      );
    }

    function modelPanel(adv) {
      var children = [
        h('h2', null, '2. Модель угроз (5 строк)'),
        h('p', { class: 'small muted' }, 'Соберите модель для случая 2: актив → граница доверия → угроза → мера → остаточный риск.')
      ];
      T_MODEL_FIELDS.forEach(function (f) {
        var opts = f.options.filter(function (o) { return adv || o.base; });
        var mark = makeMark('model:' + f.key, '');
        var sel = buildSelectField({
          id: 't11t-model-' + f.key, label: f.label, options: opts, value: state.model[f.key],
          onChange: function (value) { state.model[f.key] = value; }
        });
        children.push(h('div', { class: 'field' },
          h('label', { for: 't11t-model-' + f.key }, f.label),
          sel,
          h('small', null, f.hint),
          h('div', { class: 't11-mark-line' }, mark)
        ));
      });
      return h('section', { class: 'panel' }, children);
    }

    function findSelectField(defKey, label, adv) {
      var def = T_FINDING[defKey];
      var opts = def.base.concat(adv ? (def.extra || []) : []);
      var mark = makeMark('find:' + defKey, '');
      var sel = buildSelectField({
        id: 't11t-find-' + defKey, label: label, options: opts, value: state.finding[defKey],
        onChange: function (value) { state.finding[defKey] = value; }
      });
      return h('div', { class: 'field' },
        h('label', { for: 't11t-find-' + defKey }, label),
        sel,
        h('div', { class: 't11-mark-line' }, mark)
      );
    }

    function findingPanel(adv) {
      var field1 = h('fieldset', { class: 't11-subfield' },
        h('legend', null, 'Поле 1. Требование и свидетельство'),
        h('div', { class: 'grid-2' },
          findSelectField('id', 'ID находки', adv),
          findSelectField('where', 'Где', adv),
          findSelectField('steps', 'Шаги', adv),
          findSelectField('fact', 'Факт / ожидание', adv)
        )
      );
      var field2 = h('fieldset', { class: 't11-subfield' },
        h('legend', null, 'Поле 2. Условия'),
        findSelectField('conditions', 'Условия: кто, с каким доступом, где, в каком состоянии', adv)
      );
      var field3 = h('fieldset', { class: 't11-subfield' },
        h('legend', null, 'Поле 3. Влияние: последствия и приоритет'),
        findSelectField('impact', 'Влияние (последствия и приоритет)', adv)
      );
      var field4 = h('fieldset', { class: 't11-subfield' },
        h('legend', null, 'Поле 4. Рекомендация: исправление'),
        findSelectField('fix', 'Рекомендация (исправление)', adv)
      );

      var field5;
      if (!adv) {
        var mark = makeMark('find:retest', '');
        var sel = buildSelectField({
          id: 't11t-find-retestBase', label: 'Повторная проверка', options: T_RETEST_BASE,
          value: state.finding.retestBase,
          onChange: function (value) { state.finding.retestBase = value; }
        });
        field5 = h('fieldset', { class: 't11-subfield' },
          h('legend', null, 'Поле 5. Повторная проверка'),
          h('div', { class: 'field' },
            h('label', { for: 't11t-find-retestBase' }, 'Что проверить на новой версии?'),
            sel,
            h('div', { class: 't11-mark-line' }, mark)
          )
        );
      } else {
        var markAdv = makeMark('find:retest', '');
        var list = h('div', { class: 't11-check-list' });
        T_RETEST_ADV.forEach(function (r) {
          var input = h('input', { type: 'checkbox', name: 't11t-retest', value: r.id, checked: has(state.finding.retest, r.id) });
          input.addEventListener('change', function () {
            if (input.checked) {
              if (!has(state.finding.retest, r.id)) state.finding.retest.push(r.id);
            } else {
              state.finding.retest = state.finding.retest.filter(function (x) { return x !== r.id; });
            }
            var allowedIds = T_RETEST_ADV.map(function (x) { return x.id; });
            state.finding.retest = allowedIds.filter(function (id) { return has(state.finding.retest, id); });
            save();
            markStale();
          });
          list.appendChild(h('label', { class: 't11-check' }, input, h('span', null, r.label)));
        });
        field5 = h('fieldset', { class: 't11-subfield' },
          h('legend', null, 'Поле 5. Повторная проверка (отметьте все нужные случаи)'),
          list,
          h('div', { class: 't11-mark-line' }, markAdv)
        );
      }

      return h('section', { class: 'panel' },
        h('h2', null, '3. Находка S5 (5 полей)'),
        h('p', { class: 'small muted' }, 'Все поля структурированные: выберите формулировки. Свободный текст не оценивается, regex-проверки смысла нет.'),
        field1, field2, field3, field4, field5
      );
    }

    function decisionPanel(adv) {
      var nextOpts = T_NEXT.filter(function (o) { return adv || o.base; });
      var decMark = makeMark('dec:decision', '');
      var nextMark = makeMark('dec:next', '');
      var decSel = buildSelectField({
        id: 't11t-decision', label: 'Решение о допуске', options: T_DECISIONS, value: state.decision.decision,
        onChange: function (value) { state.decision.decision = value; }
      });
      var nextSel = buildSelectField({
        id: 't11t-next', label: 'Следующий шаг', options: nextOpts, value: state.decision.next,
        onChange: function (value) { state.decision.next = value; }
      });
      var children = [
        h('h2', null, '4. Решение о допуске'),
        h('p', { class: 'small muted' }, 'Оцените, можно ли допустить учебный выпуск по критерию допуска, и выберите следующий шаг.'),
        h('div', { class: 'grid-2' },
          h('div', { class: 'field' },
            h('label', { for: 't11t-decision' }, 'Решение о допуске'),
            decSel,
            h('div', { class: 't11-mark-line' }, decMark)
          ),
          h('div', { class: 'field' },
            h('label', { for: 't11t-next' }, 'Следующий шаг'),
            nextSel,
            h('div', { class: 't11-mark-line' }, nextMark)
          )
        )
      ];
      if (adv) {
        var tokenMark = makeMark('token:checks', '');
        var tokenList = h('div', { class: 't11-check-list' });
        T_TOKEN_CHECKS.forEach(function (t) {
          var input = h('input', { type: 'checkbox', name: 't11t-token', value: t.id, checked: has(state.tokenChecks, t.id) });
          input.addEventListener('change', function () {
            if (input.checked) {
              if (!has(state.tokenChecks, t.id)) state.tokenChecks.push(t.id);
            } else {
              state.tokenChecks = state.tokenChecks.filter(function (x) { return x !== t.id; });
            }
            var allowedIds = T_TOKEN_CHECKS.map(function (x) { return x.id; });
            state.tokenChecks = allowedIds.filter(function (id) { return has(state.tokenChecks, id); });
            save();
            markStale();
          });
          tokenList.appendChild(h('label', { class: 't11-check' }, input, h('span', null, t.label)));
        });
        children.push(h('fieldset', { class: 't11-token-wrap' },
          h('legend', null, 'Усложнение: что проверить у токена в URL (выберите ровно 3)'),
          tokenList,
          h('div', { class: 't11-mark-line' }, tokenMark)
        ));
      } else {
        children.push(h('p', { class: 'small muted' }, 'На усложнённом уровне добавится выбор трёх проверок для токена в URL (случайность и отзыв, каналы утечки, Referrer-Policy и логи).'));
      }
      return h('section', { class: 'panel' }, children);
    }

    function renderAll() {
      clearNode(ui.wrap);
      ui.marks = {};
      ui.selects = {};
      lastGrade = null;
      var adv = state.level === 'advanced';
      var cases = T_ACCESS_CASES.filter(function (c) { return adv || c.base; });

      var levelField = h('fieldset', { class: 't11-level' }, h('legend', null, 'Уровень сложности'));
      [['base', 'База: 4 случая, 3 варианта на поле'], ['advanced', 'Усложнение: 7 случаев, token-checks, multi-select']].forEach(function (pair) {
        var input = h('input', { type: 'radio', name: 't11t-level', value: pair[0], checked: state.level === pair[0] });
        input.addEventListener('change', function () {
          if (input.checked) setLevel(pair[0]);
        });
        levelField.appendChild(h('label', { class: 't11-radio' }, input, h('span', null, pair[1])));
      });

      var s5Details = h('details', { class: 't11-details', open: true },
        h('summary', null, 'S5 — проектная модель: условия секретной ссылки (в konspekt-app не реализовано)'),
        h('p', null, 'S5 — capability-ссылка: доступ даёт обладание токеном; персональных прав нет — сервис не различает Анну и Бориса и не может отозвать доступ только у одного получателя. Передача правильной ссылки Борису допустима по S5: это ограничение модели, а не дефект.'),
        h('p', null, 'Токен в URL — это учётные данные в URL (bearer-секрет). Каналы утечки: заголовок Referer при переходе на внешний ресурс, история браузера, серверные access-логи и логи прокси, скриншоты, пересылка ссылки в мессенджере, document.referrer на сторонних страницах, аналитика.'),
        h('p', null, 'Условия допустимости: криптостойкая случайность (≥128 бит, base64url; TA — только учебная метка); срок жизни; отзыв и ротация (для всей публикации, а не для отдельного получателя); токен не пишется в логи и аналитику; Referrer-Policy: no-referrer; аккуратность с кешированием (Cache-Control); ограничение перебора; сравнение за постоянное время на сервере.'),
        h('p', null, 'Секретная ссылка — допустимая capability-модель, если токен неугадываем, передаётся по защищённому каналу, а управление и отзыв честные. Это не «security through obscurity». В konspekt-app такого механизма нет.'),
        h('p', { class: 'small muted' }, 'Термины: угроза — потенциальное событие; уязвимость — причина или условие, которое ещё надо подтвердить; находка — подтверждённый факт нарушения; риск — сочетание возможности реализации угрозы и тяжести последствий в конкретном контексте.')
      );

      var hero = h('section', { class: 'panel t11-hero' },
        h('h2', null, 'Учебный кейс: сервис публикаций и правило S5'),
        h('p', null, 'Сервис публикаций выдаёт страницу публикации по адресу /p/42. Правило S5: содержимое доступно только по ссылке с правильным токеном, например /p/42?s=TA.'),
        h('p', null, 'Факты кейса: автор с правильной ссылкой получил содержимое. Посетитель без токена открыл /p/42 и по учебному наблюдению получил содержимое. Остальные случаи (неверный токен, токен другой публикации, снятая публикация) не проверялись: в журнале только «результата нет». Для черновика (S1) механизм защиты не задан. Персональных прав нет.'),
        h('p', null, 'Критерий допуска: подтверждённое нарушение R4, S1 или S5 блокирует учебный выпуск; непроверенное обязательное условие не считается выполненным. Принять нарушение обязательного правила вместо его выполнения нельзя.'),
        levelField,
        s5Details
      );

      ui.resultBody = h('div', { id: 't11t-result-body', role: 'status', 'aria-live': 'polite' });
      ui.resultPanel = h('section', { class: 'panel', 'aria-labelledby': 't11t-result-heading' },
        h('h2', { id: 't11t-result-heading', tabindex: '-1' }, 'Итог проверки'),
        ui.resultBody
      );

      var checkBtn = h('button', { type: 'button', class: 'btn primary' }, 'Проверить работу');
      checkBtn.addEventListener('click', runCheck);

      ui.wrap.appendChild(hero);
      ui.wrap.appendChild(accessPanel(adv, cases));
      ui.wrap.appendChild(modelPanel(adv));
      ui.wrap.appendChild(findingPanel(adv));
      ui.wrap.appendChild(decisionPanel(adv));
      ui.wrap.appendChild(h('div', { class: 't11-actions t11-action-bar' },
        checkBtn,
        h('span', { class: 'small muted' }, 'Проверка точная, по выбранным вариантам; порог зависит от уровня. Свободный текст не оценивается.')
      ));
      ui.wrap.appendChild(ui.resultPanel);
      renderResult(null, false, false);
    }

    ui.wrap = h('div', { class: 't11 t11-threat' });
    root.appendChild(ui.wrap);
    renderAll();

    return function cleanup() {
      /* Внешних слушателей нет; DOM очистит платформа. */
    };
  }

  /* ===================== Регистрация занятия ===================== */

  Q.registerLesson({
    id: 't11',
    number: 11,
    slug: 'security',
    title: 'Безопасность и цепочка поставки',
    summary: 'Безопасность как проверяемое свойство: контекстное экранирование вывода в изолированной песочнице и модель угроз с находкой S5.',
    minutes: 80,
    source: 'Занятие-12.md §6.1–6.2 (перенесено в занятие 11 по плану А); сверка 31.12.2026',
    trainers: [
      {
        id: 't11-render-sandbox',
        kind: 'flagship',
        minutes: 13,
        title: 'Песочница вывода: контекст решает',
        goal: 'Для четырёх контекстов вывода (и код-блока с регрессией на усложнённом уровне) выбрать безопасный способ, спрогнозировать срабатывание учебного маркера, проверить прогноз в изолированном sandbox-iframe и объяснить, почему escapeHtml(& < >) не универсален.',
        keywords: 'XSS, R4, контекстное экранирование, textContent, escapeHtml, атрибут title, href, allowlist схем, JSON, script, sandbox, srcdoc, CSP, регрессия',
        context: [
          'R4: символы <, > и & из конспекта должны выводиться как текст, а не как разметка. В konspekt-app renderB кладёт экранированные строки в <h1> и <p>, а escapeHtml заменяет только & < >.',
          'escapeHtml из renderB безопасен в текстовом узле, но не в атрибуте title="…", не в href и не внутри <script>: в каждом контексте свои опасные символы и правила.',
          'Стенд работает в iframe с sandbox="allow-scripts" без allow-same-origin, только через srcdoc из фиксированного шаблона и CSP default-src \'none\'; сеть запрещена, маркеры безобидны.'
        ],
        theory: [
          { title: 'Текстовый узел (<p>, <h1>)', text: 'Подходят textContent или escapeHtml(& < >). innerHTML разбирает строку как HTML: <b> становится тегом (R4 нарушен), а <img onerror=…> выполняет обработчик. Удаление тегов искажает текст и тоже нарушает R4.' },
          { title: 'Атрибут title="…" (гипотетическое место)', text: 'Нужно экранировать & < > " \' или ставить значение через setAttribute. escapeHtml из renderB кавычки не трогает: кавычка закрывает атрибут и создаёт новый, например onmouseover. encodeURIComponent портит обычный текст.' },
          { title: 'URL в href (гипотетическое место)', text: 'Разбор через new URL и allowlist схем http:/https: плюс экранирование кавычек. javascript: отклоняется, https://example.com/a?b=1&c=2 сохраняется с параметрами. Блок-лист ненадёжен, encodeURIComponent ломает URL.' },
          { title: 'JSON внутри <script type="application/json">', text: 'HTML-парсер закрывает script по </script> даже внутри JSON-строки. Нужен JSON.stringify с заменой < на \\u003c, как в builder.js: JSON.stringify(quizzes).replace(/</g, \'\\u003c\'). escapeHtml ломает данные.' },
          { title: 'Код-блок и регрессия (усложнение)', text: 'В <pre><code> код выводится буквально через escapeHtml или textContent. innerHTML создаёт элемент script, и код исчезает. Замена всего HTML презентации на textContent ломает заголовки, оформление и квиз: безопасность без функции не годится.' },
          { title: 'Как устроен стенд', text: 'iframe собирается только из фиксированных шаблонов; ответ приходит через postMessage с nonce, родитель проверяет event.source === iframe.contentWindow. В изображении стоит src="data:," и CSP img-src data: при connect-src \'none\': onerror срабатывает без сетевого запроса. Ссылки в стенде не нажимаются, javascript: только помечается.' }
        ],
        hints: [
          'R4 — буквальный текст: <, > и & должны быть видны как символы. Подумай, где именно окажется значение: в тексте, в атрибуте, в URL или внутри <script>.',
          'Кавычка закрывает атрибут title="…", а escapeHtml из renderB экранирует только & < >. Для href важна схема, для JSON внутри script — символ <.',
          'Текст: textContent или escapeHtml в текстовом узле. Атрибут: экранировать & < > " \' (или setAttribute). URL: new URL + allowlist http:/https: и экранирование кавычек. JSON: JSON.stringify(...).replace(/</g, \'\\u003c\'). Код-блок: escapeHtml или textContent, но не заменять весь HTML текстом.'
        ],
        source: 'Занятие-12.md §6.1; konspekt-app/lib/renderB.js, lib/builder.js; сверка 31.12.2026',
        modelNote: 'Учебные строки и фиксированные стенды в sandbox-iframe (srcdoc, CSP, offline). Учебный payload изображения использует src="data:," вместо src=x из лекции, чтобы не было ни одного сетевого запроса; onerror срабатывает так же. Стенд не доказывает защищённость реального приложения.',
        mount: mountRenderSandbox
      },
      {
        id: 't11-threat-model',
        kind: 'short',
        minutes: 6,
        title: 'Модель угроз и находка S5',
        goal: 'Классифицировать случаи доступа по S5, собрать модель угроз из 5 строк и находку S5 из структурированных полей, выбрать решение о допуске и полную повторную проверку; разобрать условия секретной ссылки.',
        keywords: 'S5, capability URL, секретная ссылка, модель угроз, актив, граница доверия, угроза, мера, остаточный риск, находка, повторная проверка, допуск, Referer, отзыв',
        context: [
          'Учебный сервис публикаций: S5 требует открывать /p/42 только по ссылке с правильным токеном (/p/42?s=TA). Автор с правильной ссылкой получил содержимое; посетитель без токена по учебному наблюдению тоже получил содержимое.',
          'Остальные случаи (неверный токен, токен другой публикации, снятая публикация) не проверялись. Для черновика S1 механизм защиты не задан. Персональных прав нет: S5 — capability-ссылка.',
          'S5 — проектная модель учебного сервиса; в konspekt-app она не реализована. Критерий допуска: подтверждённое нарушение R4, S1 или S5 блокирует учебный выпуск; непроверенное обязательное условие не считается выполненным.'
        ],
        theory: [
          { title: 'S5 и секретная ссылка', text: 'Доступ даёт обладание токеном; персональных прав нет, поэтому передача правильной ссылки Борису допустима по S5 (ограничение модели, не дефект). Токен в URL — bearer-секрет: каналы утечки — Referer, история, логи, скриншоты, пересылка ссылки, аналитика. Нужны криптостойкая случайность (≥128 бит), срок жизни, отзыв и ротация, no-referrer, отсутствие токена в логах, ограничение перебора. В konspekt-app этого механизма нет.' },
          { title: 'Статусы случаев доступа', text: 'Соответствует — разрешённый случай. Нарушение — подтверждённая выдача без токена. Не проверено — «результата нет» без зафиксированных условий и ожидания (неверный токен, чужой токен, снятая публикация). Пробел требований — механизм не задан (черновик S1).' },
          { title: 'Модель угроз: 5 строк', text: 'Актив (что защищаем) → граница доверия (где проверяется доступ) → угроза (нарушитель и сценарий) → мера (контрмера) → остаточный риск (что остаётся после меры).' },
          { title: 'Находка: 5 полей', text: 'Требование и свидетельство (ID, где, шаги, факт/ожидание) → условия → влияние и приоритет → рекомендация (исправление) → повторная проверка (все случаи таблицы, включая разрешённый просмотр).' },
          { title: 'Решение о допуске', text: 'Подтверждённое нарушение обязательного S5 блокирует учебный выпуск: «не допустить». Следующий шаг — исправить и повторить все случаи таблицы, включая разрешённый просмотр, а не принять риск и не скрыть ссылку.' }
        ],
        hints: [
          'Посмотри на критерий допуска: подтверждённое нарушение обязательного правила блокирует выпуск, а непроверенное условие не считается выполненным.',
          'Случай 2 — единственное учебное наблюдение выдачи без токена; «результата нет» в остальных строках не доказывает ни отказа, ни успеха. S5 — capability-ссылка: персональных прав нет, поэтому передача ссылки Борису допустима.',
          'Модель: публикация → браузер посетителя и сервер выдачи → посторонний знает номер /p/42, не знает токен → проверка состояния и токена на сервере выдачи → остаточный риск утечки токена из URL. Решение: не допустить, исправить и повторить все случаи, включая разрешённый.'
        ],
        source: 'Занятие-12.md §6.2 и §3.4.1; учебная модель S1–S5; сверка 31.12.2026',
        modelNote: 'Учебный кейс сервиса публикаций; S5 — проектная модель, в konspekt-app не реализована. Только локальные селекты, чекбоксы и кнопки; сеть не используется, свободный текст не оценивается.',
        mount: mountThreatModel
      }
    ]
  });
})();
