/* Занятие 09 (план А; перенесено из занятия 10 «Выбор тестов»).
 * Тренажёры:
 *   t09-test-sandbox      — «Песочница выбора тестов: 20 минут до демо» (флагман, 12 мин)
 *   t09-publication-graph — «Граф публикации: найди потерянное обновление» (короткий, 6 мин)
 * Классический скрипт без сборки, сети, динамического исполнения кода и внешних ресурсов.
 * Источник: Исследование актуальности курса/занятия/Занятие-10.md, §6.1–6.2; сверка 31.12.2026. */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  /* ======================================================================
   *  Общие помощники и стили (все селекторы с префиксом .t09-)
   * ====================================================================== */

  function O(v, l) { return { v: v, l: l }; }

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function addStyle(root, css) {
    var style = document.createElement('style');
    style.textContent = css;
    root.appendChild(style);
    return style;
  }

  function focusAny(root, ids) {
    var list = typeof ids === 'string' ? [ids] : (ids || []);
    var i;
    var el;
    for (i = 0; i < list.length; i++) {
      el = root.querySelector('#' + list[i]);
      if (!el || el.disabled) continue;
      try { el.focus(); } catch (err) { /* старый браузер */ }
      if (document.activeElement === el) return;
    }
    var anchor = root.querySelector('.t09-focus-anchor');
    if (anchor) {
      try { anchor.focus(); } catch (err2) { /* старый браузер */ }
    }
  }

  function confirmDialog(message) {
    if (typeof window.confirm === 'function') return window.confirm(message);
    return true;
  }

  function trimText(value) {
    return String(value === undefined || value === null ? '' : value).replace(/^\s+|\s+$/g, '');
  }

  function plural(n, one, few, many) {
    var n10 = n % 10;
    var n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }

  var CSS_COMMON = [
    '.t09-app { display: flex; flex-direction: column; gap: 14px; min-width: 0; }',
    '.t09-app * { box-sizing: border-box; }',
    '.t09-app h2, .t09-app h3, .t09-app h4 { margin: 0; line-height: 1.3; }',
    '.t09-app h2 { font-size: 1.25rem; }',
    '.t09-app h3 { font-size: 1.05rem; }',
    '.t09-app h4 { font-size: 0.95rem; }',
    '.t09-app p { margin: 0; }',
    '.t09-app ul, .t09-app ol { margin: 0; padding-left: 20px; }',
    '.t09-app li { margin: 0 0 4px; }',
    '.t09-stack { display: flex; flex-direction: column; gap: 12px; min-width: 0; }',
    '.t09-box { display: flex; flex-direction: column; gap: 8px; min-width: 0; padding: 12px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); }',
    '.t09-box > * { margin-top: 0; margin-bottom: 0; }',
    '.t09-row { display: flex; flex-wrap: wrap; align-items: center; gap: 8px; min-width: 0; }',
    '.t09-between { justify-content: space-between; }',
    '.t09-badges { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }',
    '.t09-pill { display: inline-flex; align-items: center; max-width: 100%; padding: 2px 8px; border: 1px solid var(--border); border-radius: 999px; background: var(--panel-alt); color: var(--text-soft); font-size: 0.78rem; font-weight: 700; line-height: 1.45; white-space: normal; overflow-wrap: anywhere; }',
    '.t09-pill-ok { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok); }',
    '.t09-pill-warn { background: var(--warn-bg); border-color: var(--warn-border); color: var(--warn); }',
    '.t09-pill-err { background: var(--err-bg); border-color: var(--err-border); color: var(--err); }',
    '.t09-pill-info { background: var(--info-bg); border-color: var(--info-border); color: var(--info); }',
    '.t09-pill-model { background: #f1ecff; border-color: #a892dc; color: #35246b; }',
    '.t09-id { font-family: var(--mono); font-weight: 800; font-size: 0.95rem; }',
    '.t09-code { display: block; max-width: 100%; padding: 4px 7px; border: 1px solid var(--border); border-radius: 6px; background: #eef2f7; color: var(--text); font: 0.84rem/1.45 var(--mono); white-space: pre-wrap; overflow-wrap: anywhere; }',
    '.t09-app .grid-2 { align-items: start; }',
    '.t09-app .panel { gap: 10px; }',
    '.t09-app .badge.t09-badge-ok { background: var(--ok-bg); border-color: var(--ok-border); color: var(--ok); }',
    '.t09-err-text { color: var(--err); font-weight: 600; }',
    '.t09-cols { display: grid; grid-template-columns: minmax(0, 1.1fr) minmax(0, 1fr); gap: 14px; align-items: start; min-width: 0; }',
    '@media (max-width: 1000px) { .t09-cols { grid-template-columns: minmax(0, 1fr); } }',
    '.t09-cards { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 235px), 1fr)); gap: 10px; min-width: 0; }',
    '.t09-card { display: flex; flex-direction: column; gap: 6px; min-width: 0; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; background: #ffffff; }',
    '.t09-card.is-in { border-color: var(--accent); background: var(--accent-soft); }',
    '.t09-card-top { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; min-width: 0; }',
    '.t09-grow { flex: 1 1 120px; min-width: 0; overflow-wrap: anywhere; }',
    '.t09-btn-sm { min-height: 38px; padding: 6px 10px; font-size: 0.88rem; }',
    '.t09-fieldset { min-width: 0; margin: 0; padding: 10px 12px 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); display: flex; flex-direction: column; gap: 8px; }',
    '.t09-fieldset > legend { padding: 0 6px; font-size: 0.9rem; font-weight: 700; }',
    '.t09-radio { display: flex; align-items: flex-start; gap: 8px; min-width: 0; min-height: 44px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 10px; background: #ffffff; cursor: pointer; font-weight: 400; line-height: 1.45; }',
    '.t09-radio.is-checked { border-color: var(--accent); background: var(--accent-soft); }',
    '.t09-radio input { margin-top: 4px; flex: 0 0 auto; }',
    '.t09-radio span { min-width: 0; overflow-wrap: anywhere; }',
    '.t09-checks { display: flex; flex-direction: column; gap: 4px; min-width: 0; }',
    '.t09-check { display: flex; align-items: flex-start; gap: 8px; min-height: 40px; padding: 6px 0; font-weight: 400; line-height: 1.45; cursor: pointer; }',
    '.t09-check input { margin-top: 4px; flex: 0 0 auto; }',
    '.t09-check span { min-width: 0; overflow-wrap: anywhere; }',
    '.t09-scroll { width: 100%; max-width: 100%; overflow-x: auto; }',
    '.t09-app table.t09-table { display: table; width: 100%; margin: 0; border-collapse: collapse; font-size: 0.86rem; }',
    '.t09-app table.t09-table th, .t09-app table.t09-table td { padding: 6px 8px; border: 1px solid var(--border); text-align: left; vertical-align: top; }',
    '.t09-app table.t09-table thead th { background: #eef2f7; color: #1a2533; white-space: nowrap; }',
    '.t09-app table.t09-table caption { caption-side: top; padding: 8px 10px; border-bottom: 1px solid var(--border); background: var(--panel-alt); color: var(--text); font-size: 0.86rem; font-weight: 700; text-align: left; }',
    '.t09-app table.t09-matrix-12 { min-width: 700px; }',
    '.t09-app table.t09-matrix-15 { min-width: 880px; }',
    '.t09-app table.t09-trace-table { min-width: 560px; }',
    '.t09-hit { background: var(--ok-bg); color: var(--ok); font-weight: 700; white-space: nowrap; }',
    '.t09-miss { color: var(--muted); white-space: nowrap; }',
    '.t09-q { background: #f1ecff; color: #35246b; font-weight: 700; white-space: nowrap; }',
    '.t09-diverge { background: var(--err-bg); color: var(--err); font-weight: 700; }',
    '.t09-th-sub { font-weight: 400; font-size: 0.72rem; color: var(--muted); }',
    '.t09-crit { list-style: none; padding-left: 0 !important; display: flex; flex-direction: column; gap: 4px; margin: 0; }',
    '.t09-crit li { display: flex; flex-wrap: wrap; align-items: baseline; gap: 6px; margin: 0; }',
    '.t09-tag-list { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; padding: 0 !important; list-style: none; }',
    '.t09-tag-list li { margin: 0; }',
    '.t09-unknown { border-style: dashed !important; border-color: var(--border-strong) !important; background: #e9edf3 !important; color: #33404f !important; }',
    '.t09-focus-anchor:focus { outline: none; }',
    '.t09-list { display: flex; flex-direction: column; gap: 5px; }',
    '.t09-set { list-style: none !important; padding-left: 0 !important; margin: 0; display: flex; flex-direction: column; gap: 10px; }',
    '.t09-set > li { margin: 0; }',
    '.t09-risk { display: flex; flex-direction: column; gap: 3px; min-width: 0; padding: 8px 10px; border: 1px solid var(--border); border-left: 4px solid var(--warn-border); border-radius: 8px; background: #ffffff; }',
    '.t09-app details.t09-details { margin: 0; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--panel-alt); }',
    '.t09-app details.t09-details > summary { min-height: 32px; padding: 4px 0; font-size: 0.88rem; font-weight: 700; cursor: pointer; }'
  ].join('\n');

  var CSS_SANDBOX = CSS_COMMON + '\n' + [
    '.t09-budget-over { border-color: var(--err-border); background: var(--err-bg); }',
    '.t09-feedback { margin: 0; font-size: 0.86rem; line-height: 1.45; overflow-wrap: anywhere; }',
    '.t09-feedback.is-ok { color: var(--ok); font-weight: 600; }',
    '.t09-feedback.is-bad { color: var(--err); font-weight: 600; }',
    '.t09-legend { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }',
    '.t09-rules { display: flex; flex-direction: column; gap: 4px; }'
  ].join('\n');

  var CSS_GRAPH = CSS_COMMON + '\n' + [
    '.t09-nodes { display: grid; grid-template-columns: repeat(auto-fill, minmax(min(100%, 128px), 1fr)); gap: 8px; min-width: 0; }',
    '.t09-node { display: flex; flex-direction: column; gap: 3px; min-width: 0; padding: 8px 9px; border: 1px solid var(--border); border-radius: 10px; background: #ffffff; }',
    '.t09-node.is-visited { border-color: var(--accent-border); background: var(--accent-soft); }',
    '.t09-node.is-current { border: 2px solid var(--accent); background: #e8efff; }',
    '.t09-node-top { display: flex; flex-wrap: wrap; align-items: center; gap: 4px; }',
    '.t09-node-pair { display: block; padding: 0; border: 0; background: transparent; font: 0.82rem/1.4 var(--mono); overflow-wrap: anywhere; }',
    '.t09-node-note { font-size: 0.76rem; line-height: 1.35; color: var(--muted); overflow-wrap: anywhere; }',
    '.t09-chips { display: flex; flex-wrap: wrap; gap: 6px; }',
    '.t09-chip { display: inline-flex; flex-wrap: wrap; gap: 4px; align-items: baseline; max-width: 100%; padding: 4px 9px; border: 1px solid var(--border); border-radius: 8px; background: #ffffff; font-size: 0.86rem; overflow-wrap: anywhere; }',
    '.t09-chip b { font-family: var(--mono); font-size: 0.95rem; }',
    '.t09-path { list-style: none !important; padding-left: 0 !important; margin: 0; display: flex; flex-direction: column; gap: 4px; }',
    '.t09-path li { margin: 0; padding: 5px 8px; border: 1px solid var(--border); border-radius: 7px; background: #ffffff; font-size: 0.86rem; overflow-wrap: anywhere; }',
    '.t09-ev-grid { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.t09-ev-grid .btn { min-height: 42px; }',
    '.t09-group-label { font-size: 0.86rem; font-weight: 700; color: var(--text-soft); }',
    '.t09-radio-block { display: flex; flex-direction: column; gap: 6px; min-width: 0; }'
  ].join('\n');

  /* ======================================================================
   *  ТРЕНАЖЁР 1. Песочница выбора тестов (данные и чистые функции)
   * ====================================================================== */

  var SB_LEVELS = {
    basic: {
      key: 'basic', name: 'Базовый', budget: 16, reserve: 4, total: 20, minCaught: 6,
      summary: 'бюджет 16 мин на выполнение + 4 мин резерв; 12 мутантов (M1–M12); порог — 6 из 12 и хотя бы одна сервисная проверка.'
    },
    advanced: {
      key: 'advanced', name: 'Усложнение', budget: 14, reserve: 6, total: 20, minCaught: null,
      summary: 'бюджет 14 мин на выполнение + 6 мин резерв; 15 мутантов (M13–M15); все критичные риски M5, M8, M11 при бюджете.'
    }
  };

  var SB_CHECKS = [
    {
      id: 'F1', kind: 'f', title: 'Базовый заголовок', input: '"# План"', cost: 3, rules: ['R1'], tags: ['heading.valid'], oracle: 'H1',
      desc: 'Проверить, что строка с «# » становится заголовком и пробел после решётки не остаётся в тексте.',
      options: [O('H1_SP', '<h1> План</h1>'), O('H1', '<h1>План</h1>'), O('P', '<p># План</p>')],
      catches: ['M12'],
      oracleNote: 'R1: заголовок начинается с «# », удаляются ровно два символа «# » — остаётся «План».',
      wrongHint: 'R1: заголовок начинается с «# », и пробел после решётки в текст заголовка не входит.'
    },
    {
      id: 'F2', kind: 'f', title: 'Решётка без пробела', input: '"#План"', cost: 3, rules: ['R1'], tags: ['heading.no-space'], oracle: 'P_RAW',
      desc: 'Недействительный класс: «#» без пробела после решётки — это не заголовок.',
      options: [O('H1', '<h1>План</h1>'), O('P_RAW', '<p>#План</p>'), O('P_TXT', '<p>План</p>')],
      catches: ['M2'],
      oracleNote: 'R1/R2: после «#» нет пробела, значит строка не заголовок, а абзац; текст сохраняется как есть.',
      wrongHint: 'R1: заголовку нужен пробел после решётки; без него строка остаётся абзацем вместе с «#».'
    },
    {
      id: 'F3', kind: 'f', title: 'Две решётки', input: '"## План"', cost: 3, rules: ['R1'], tags: ['heading.double-hash'], oracle: 'P_DD',
      desc: 'Недействительный класс: «## » не является заголовком по R1.',
      options: [O('P_DD', '<p>## План</p>'), O('H1', '<h1>План</h1>'), O('H2', '<h2>План</h2>')],
      catches: ['M3'],
      oracleNote: 'R1: заголовок начинается ровно с «# »; «## План» — обычный абзац.',
      wrongHint: 'R1: заголовок только один «# » в начале; две решётки — это абзац, а не h1 и не h2.'
    },
    {
      id: 'F4', kind: 'f', title: 'Пробел перед решёткой', input: '" # План"', cost: 3, rules: ['R1', 'R2'], tags: ['heading.leading-space'], oracle: 'P_SP',
      desc: 'Недействительный класс: строка начинается с пробела, а не с «# ».',
      options: [O('H1', '<h1>План</h1>'), O('P_TRIM', '<p># План</p>'), O('P_SP', '<p> # План</p>')],
      catches: ['M4'],
      oracleNote: 'R1/R2: заголовок должен начинаться с «# » с первого символа; ведущий пробел делает строку абзацем и сохраняется.',
      wrongHint: 'R1: «# » должно стоять в самом начале строки; пробел перед решёткой не обрезается.'
    },
    {
      id: 'F5', kind: 'f', title: 'Внешние и внутренние пробелы', input: '"  План  курса "', cost: 2, rules: ['R2'], tags: ['spaces.outer-inner'], oracle: 'P_KEEP',
      desc: 'Проверить сохранение пробелов: два в начале, два внутри и один в конце (учебная запись 2+2+1).',
      options: [O('P_KEEP', '<p>  План  курса </p>'), O('P_TRIM', '<p>План  курса</p>'), O('P_COLLAPSE', '<p>План курса</p>')],
      catches: ['M1'],
      oracleNote: 'R2: порядок и пробелы сохраняются — ведущие, двойные и хвостовой остаются как во входе.',
      wrongHint: 'R2: пробелы не обрезаются и не схлопываются — все три группы остаются в абзаце.'
    },
    {
      id: 'F6', kind: 'f', title: 'Пустой документ при старом черновике', input: '""', cost: 4, rules: ['R3', 'R5'], tags: ['empty.doc-with-draft'], oracle: 'EMPTY',
      desc: 'В хранилище лежит «Старый текст». Передать в функцию пустую строку "" и проверить результат и неизменность черновика.',
      options: [O('P_EMPTY', '<p></p>'), O('EMPTY', 'пустая строка ""; черновик «Старый текст» не изменён'), O('DRAFT', '<p>Старый текст</p>')],
      catches: ['M5', 'M13'],
      oracleNote: 'R3: пустой документ даёт пустой результат; R5: хранилище не читается и не меняется.',
      wrongHint: 'R3: пустой документ — это пустой результат ""; R5: старый черновик не должен влиять на преобразование.'
    },
    {
      id: 'F7', kind: 'f', title: 'Один символ «А»', input: '"А"', cost: 2, rules: ['R2'], tags: ['single-char'], oracle: 'P_A',
      desc: 'Минимальный непустой вход; в базовом раунде почти не даёт мутантов — учит ценности проверки.',
      options: [O('P_A', '<p>А</p>'), O('EMPTY', 'пустая строка ""'), O('P_EMPTY', '<p></p>')],
      catches: ['M15'],
      oracleNote: 'R2: непустой текст из одного символа — обычный абзац.',
      wrongHint: 'R2: один символ — такой же текст, как любой другой; он не исчезает.'
    },
    {
      id: 'F8', kind: 'f', title: 'Только один пробел', input: '" " (один пробел)', cost: 2, rules: ['R2', 'R3'], tags: ['whitespace.only'], oracle: 'P_SPACE',
      desc: 'Пробел — не пустой документ: проверить, что получается абзац из пробела.',
      options: [O('EMPTY', 'пустая строка ""'), O('P_SPACE', '<p> </p> (внутри один пробел)'), O('P_EMPTY', '<p></p>')],
      catches: ['M1'],
      oracleNote: 'R3/R2: пустой документ — только ""; строка из пробела даёт абзац с этим пробелом.',
      wrongHint: 'R3: пробел — это непустой текст; R2: пробел сохраняется внутри абзаца.'
    },
    {
      id: 'F9', kind: 'f', title: 'Спецсимволы и разметка', input: '"<b>Важно</b> &"', cost: 4, rules: ['R4'], tags: ['special-chars'], oracle: 'ESC',
      desc: 'Проверить и HTML-строку, и вид страницы: текст с тегами не должен становиться разметкой.',
      options: [O('RAW', '<p><b>Важно</b> &</p>'), O('ESC', '<p>&lt;b&gt;Важно&lt;/b&gt; &amp;</p>'), O('HALF', '<p>&lt;b&gt;Важно&lt;/b&gt; &</p>')],
      catches: ['M8'],
      oracleNote: 'R4: &, < и > остаются текстом и экранируются в HTML-строке.',
      wrongHint: 'R4: экранируются все три символа &, < и >; иначе браузер сделает из текста жирный тег.'
    },
    {
      id: 'F10', kind: 'f', title: 'Пустая строка внутри (LF)', input: '"А\\n\\nБ"', cost: 3, rules: ['R3'], tags: ['blank-line.inside'], oracle: 'NL',
      desc: 'Два переноса LF подряд: между абзацами должен остаться пустой абзац. Значок ↵ в вариантах — перенос строки в результате.',
      options: [O('NL_SKIP', '<p>А</p>↵<p>Б</p>'), O('NL', '<p>А</p>↵<p></p>↵<p>Б</p>'), O('NL_ONE', '<p>А↵↵Б</p>')],
      catches: ['M6'],
      oracleNote: 'R3: пустая строка внутри документа даёт пустой абзац <p></p>.',
      wrongHint: 'R3: пустая строка внутри — это пустой абзац, а не пропуск и не часть соседнего абзаца.'
    },
    {
      id: 'F11', kind: 'f', title: 'Переносы CRLF', input: '"А\\r\\n\\r\\nБ"', cost: 3, rules: ['R3'], tags: ['crlf', 'blank-line.inside'], oracle: 'NL',
      desc: 'Тот же документ, что F10, но с переносами CRLF: результат должен совпасть, без символов \\r. ↵ — перенос строки в результате.',
      options: [O('CR', '<p>А\\r</p>↵<p></p>↵<p>Б\\r</p>'), O('NL', '<p>А</p>↵<p></p>↵<p>Б</p>'), O('NL_SKIP', '<p>А</p>↵<p>Б</p>')],
      catches: ['M6', 'M7'],
      oracleNote: 'R3: CRLF — такой же перенос, как LF; \\r не остаётся, пустая строка даёт пустой абзац.',
      wrongHint: 'R3: CRLF поддерживается наравне с LF; в конце абзацев не должно быть \\r, а пустая строка даёт пустой абзац.'
    },
    {
      id: 'F12', kind: 'f', title: 'Число 42 без кавычек', input: '42 (число, не строка)', cost: 3, rules: ['R6'], tags: ['non-string'], oracle: 'TYPEERROR',
      desc: 'Не-строка: проверить, что функция не приводит число к строке, а выбрасывает TypeError.',
      options: [O('P42', '<p>42</p>'), O('TYPEERROR', 'выброшено исключение TypeError'), O('EMPTY', 'пустая строка ""')],
      catches: ['M9'],
      oracleNote: 'R6: функция принимает только строку; число 42 — не строка, ожидается TypeError.',
      wrongHint: 'R6: неявного приведения нет; число — не строка, функция должна выбросить TypeError.'
    },
    {
      id: 'F13', kind: 'f', title: 'Строка "42"', input: '"42" (строка)', cost: 2, rules: ['R2', 'R6'], tags: ['digits-as-string'], oracle: 'P42',
      desc: 'Ловушка «42 — это число»: в кавычках это обычная строка, допустимый текст.',
      options: [O('TYPEERROR', 'выброшено исключение TypeError'), O('P42', '<p>42</p>'), O('P_EMPTY', '<p></p>')],
      catches: [],
      oracleNote: 'R6/R2: "42" в кавычках — строка, она допустима и выводится абзацем.',
      wrongHint: 'R6: TypeError бывает только для не-строки; "42" — строка, значит обычный абзац.'
    },
    {
      id: 'F14', kind: 'f', title: 'null (дубль класса F12)', input: 'null', cost: 2, rules: ['R6'], tags: ['non-string'], oracle: 'TYPEERROR',
      desc: 'Тот же класс «не-строка», что и F12: отдельная проверка дублирует класс и не ловит новых мутантов.',
      options: [O('TYPEERROR', 'выброшено исключение TypeError'), O('PNULL', '<p>null</p>'), O('EMPTY', 'пустая строка ""')],
      catches: ['M9'],
      oracleNote: 'R6: null — не строка, неявного приведения нет, ожидается TypeError.',
      wrongHint: 'R6: null не приводится к строке; функция должна выбросить TypeError.'
    },
    {
      id: 'F15', kind: 'f', title: 'Только амперсанд (дубль класса F9)', input: '"&"', cost: 2, rules: ['R4'], tags: ['special-chars'], oracle: 'AMP',
      desc: 'Тот же класс символов, что и F9, но дешевле: ловит только потерю экранирования &.',
      options: [O('RAW', '<p>&</p>'), O('AMP', '<p>&amp;</p>'), O('DOUBLE', '<p>&amp;amp;</p>')],
      catches: ['M8'],
      oracleNote: 'R4: амперсанд & экранируется в &amp;.',
      wrongHint: 'R4: & остаётся текстом и в HTML-строке записывается как &amp; (однократно).'
    },
    {
      id: 'S1', kind: 's', title: 'Источник публикации', input: '', cost: 4, rules: ['S2'], tags: ['publish.saved-not-editor'], oracle: 'PAGE_A',
      desc: 'Сохранён черновик A; в редакторе заменить текст на B, не сохранять → «Опубликовать» → открыть /p/<id>.',
      options: [O('PAGE_B', 'страница B'), O('PAGE_A', 'страница A'), O('UNKNOWN', 'нужно уточнить: правило не задано')],
      catches: ['M10'],
      oracleNote: 'S2: страница собирается из сохранённого черновика A; несохранённая правка B в редакторе на неё не попадает.',
      wrongHint: 'S2: публикация берёт сохранённый черновик, а не буфер редактора; несохранённое B не попадает на страницу.'
    },
    {
      id: 'S2', kind: 's', title: 'Повторная публикация', input: '', cost: 6, rules: ['S2', 'S3'], tags: ['republish'], oracle: 'PAGE_B',
      desc: 'Сохранён и опубликован A → заменить на B → сохранить → опубликовать снова → открыть публикацию.',
      options: [O('PAGE_A', 'страница A'), O('PAGE_B', 'страница B'), O('UNKNOWN', 'нужно уточнить: правило не задано')],
      catches: ['M11'],
      oracleNote: 'S2/S3: после сохранения B повторная публикация обновляет страницу до B; способ наблюдения версии правилами не задан — это вопрос к требованиям.',
      wrongHint: 'S3: повторная публикация обновляет страницу до сохранённого B, а не оставляет старую A.'
    },
    {
      id: 'S3', kind: 's', title: 'Публикация без черновика', input: '', cost: 2, rules: ['S1–S4'], tags: ['no-draft-question'], oracle: 'UNKNOWN',
      desc: 'Нет сохранённого черновика → нажать «Опубликовать». Реакция в S1–S4 не описана.',
      options: [O('UNKNOWN', 'нужно уточнить: правило не задано'), O('ERROR', 'ошибка «Сначала сохраните черновик»'), O('EMPTY_PAGE', 'публикуется пустая страница')],
      catches: [],
      oracleNote: 'S1–S4 не задают реакцию на публикацию без черновика: корректное ожидание — «нужно уточнить», а не выдуманная ошибка.',
      wrongHint: 'S1–S4 молчат о публикации без черновика: нельзя ожидать ни ошибку, ни пустую страницу — только «нужно уточнить».'
    },
    {
      id: 'S4', kind: 's', title: 'Снятие с публикации', input: '', cost: 2, rules: ['S1–S4'], tags: ['unpublish-question'], oracle: 'UNKNOWN',
      desc: 'Сохранён и опубликован A → нажать «Снять с публикации». Действие в S1–S4 не описано.',
      options: [O('ERROR', 'ошибка (действие отклонено)'), O('REMOVED', 'страница снимается с публикации, черновик удаляется'), O('UNKNOWN', 'нужно уточнить: правило не задано')],
      catches: [],
      oracleNote: 'S1–S4 не описывают снятие с публикации: корректное ожидание — «нужно уточнить у автора требований».',
      wrongHint: 'Действия «снять с публикации» в S1–S4 нет: нельзя выдумывать ни ошибку, ни удаление — это вопрос к требованиям.'
    }
  ];

  var SB_BY_ID = {};
  SB_CHECKS.forEach(function (c) { SB_BY_ID[c.id] = c; });

  var SB_MUTANTS = [
    { id: 'M1', rule: 'R2', levels: ['basic', 'advanced'], critical: false, title: 'trim() всего входа и строк', manifest: '"  План  курса " → <p>План  курса</p>; " " → ""', risk: 'пропадают внешние и повторные пробелы: автор теряет форматирование, текст на странице искажается.' },
    { id: 'M2', rule: 'R1', levels: ['basic', 'advanced'], critical: false, title: '«#» без пробела считается заголовком', manifest: '"#План" → <h1>План</h1>', risk: 'строка без пробела после решётки превращается в заголовок и меняет структуру документа.' },
    { id: 'M3', rule: 'R1', levels: ['basic', 'advanced'], critical: false, title: '«## » считается заголовком', manifest: '"## План" → <h1>План</h1>', risk: 'абзац с двумя решётками исчезает и становится заголовком первого уровня.' },
    { id: 'M4', rule: 'R1/R2', levels: ['basic', 'advanced'], critical: false, title: 'Пробелы перед «#» обрезаются до проверки', manifest: '" # План" → <h1>План</h1>', risk: 'абзац с отступом превращается в заголовок, ведущий пробел теряется.' },
    { id: 'M5', rule: 'R3', levels: ['basic', 'advanced'], critical: true, title: 'Пустой документ даёт <p></p>', manifest: '"" → <p></p>', risk: 'на месте пустого документа появляется лишний пустой абзац.' },
    { id: 'M6', rule: 'R3', levels: ['basic', 'advanced'], critical: false, title: 'Пустые строки пропускаются', manifest: '"А\\n\\nБ" → два абзаца без пустого', risk: 'пропадают пустые абзацы-разделители, структура текста сливается.' },
    { id: 'M7', rule: 'R3', levels: ['basic', 'advanced'], critical: false, title: 'split только по \\n', manifest: '"А\\r\\n\\r\\nБ" → \\r в конце абзацев', risk: 'в конце строк остаётся невидимый \\r, CRLF-файлы выводятся с мусором.' },
    { id: 'M8', rule: 'R4', levels: ['basic', 'advanced'], critical: true, title: 'Нет экранирования < и &', manifest: '"<b>Важно</b> &" → сырой <b>', risk: 'текст пользователя становится разметкой: ломается страница и возможен XSS.' },
    { id: 'M9', rule: 'R6', levels: ['basic', 'advanced'], critical: false, title: 'Не-строка приводится к строке', manifest: '42 → <p>42</p> вместо TypeError', risk: 'ошибка типа входа скрыта: число или null молча превращаются в текст.' },
    { id: 'M10', rule: 'S2', levels: ['basic', 'advanced'], critical: false, model: true, title: 'Публикация берёт текст из редактора, а не из черновика', manifest: 'S1: несохранённое B попадает на страницу вместо A', risk: 'на странице оказывается несохранённая правка; черновик и публикация расходятся.' },
    { id: 'M11', rule: 'S3', levels: ['basic', 'advanced'], critical: true, model: true, title: 'Повторная публикация не обновляет страницу', manifest: 'S2: после сохранения B публикация остаётся A', risk: 'пользователь видит старую работу после сохранения и повторной публикации.' },
    { id: 'M12', rule: 'R1', levels: ['basic', 'advanced'], critical: false, title: 'У заголовка не удаляется пробел после #', manifest: '"# План" → <h1> План</h1>', risk: 'в начале заголовка остаётся лишний пробел.' },
    { id: 'M13', rule: 'R5', levels: ['advanced'], critical: false, title: 'Пустой вход читает старый черновик', manifest: '"" при черновике «Старый текст» → <p>Старый текст</p>', risk: 'результат зависит от скрытого состояния хранилища, а не от входа.' },
    { id: 'M14', rule: 'вне требований', levels: ['advanced'], critical: false, question: true, title: 'Публикация без черновика возвращает выдуманную ошибку', manifest: 'S3: «Сначала сохраните черновик» вместо вопроса', risk: 'реакция не задана в S1–S4: это не дефект, а вопрос к требованиям; объявлять ошибку нельзя.' },
    { id: 'M15', rule: 'R2/R3', levels: ['advanced'], critical: false, title: 'Односимвольный текст возвращает пустую строку', manifest: '"А" → ""', risk: 'короткий текст «А» бесследно исчезает.' }
  ];

  var SB_MUT_BY_ID = {};
  SB_MUTANTS.forEach(function (m) { SB_MUT_BY_ID[m.id] = m; });

  var SB_TAGS = [
    { id: 'heading.valid', label: 'R1 · валидный заголовок «# План»' },
    { id: 'heading.no-space', label: 'R1 · «#План» без пробела' },
    { id: 'heading.double-hash', label: 'R1 · «## План»' },
    { id: 'heading.leading-space', label: 'R1/R2 · пробел перед «#»' },
    { id: 'spaces.outer-inner', label: 'R2 · внешние и внутренние пробелы' },
    { id: 'empty.doc-with-draft', label: 'R3/R5 · пустой документ при старом черновике' },
    { id: 'whitespace.only', label: 'R3 · вход из одного пробела' },
    { id: 'blank-line.inside', label: 'R3 · пустая строка внутри' },
    { id: 'crlf', label: 'R3 · переносы CRLF' },
    { id: 'special-chars', label: 'R4 · символы &, <, >' },
    { id: 'non-string', label: 'R6 · не-строка (42, null)' },
    { id: 'publish.saved-not-editor', label: 'S2 · публикация из сохранённого черновика' },
    { id: 'republish', label: 'S3 · повторная публикация' },
    { id: 'single-char', label: 'R2 · один символ' },
    { id: 'digits-as-string', label: 'R6 · строка «42»' },
    { id: 'no-draft-question', label: 'S1–S4 · вопрос о публикации без черновика' },
    { id: 'unpublish-question', label: 'S1–S4 · вопрос о снятии с публикации' }
  ];

  var SB_SAMPLE_BASIC = 'F11 + F15 + F14 + F8 + F2 + S3 = 3 + 2 + 2 + 2 + 3 + 2 = 14 мин (≤ 16). Ловит M6, M7 (F11), M8 (F15), M9 (F14), M1 (F8), M2 (F2) — 6 из 12 — и содержит сервисную проверку S3 с ожиданием «нужно уточнить». Это не единственный верный набор.';
  var SB_SAMPLE_ADVANCED = 'F6 + F9 + S2 = 4 + 4 + 6 = 14 мин: ловит M5 и M13 (F6), M8 (F9), M11 (S2) — все три критичных риска закрыты. Остальные мутанты остаются принятым риском. Это не единственный верный ответ: например, F6 + F15 + S2 + S3 = 4 + 2 + 6 + 2 = 14 мин тоже закрывает M5, M8, M11 и фиксирует вопрос M14.';

  function defaultSbState(level) {
    return {
      v: 1,
      level: level === 'advanced' ? 'advanced' : 'basic',
      selected: [],
      choices: {},
      versionFlag: false,
      locked: false,
      attempts: 0,
      lastRun: null,
      triedLock: false,
      sampleShown: false,
      reflection: { explain: '', deferred: '', comment: '', c1: false, c2: false, c3: false },
      completedAt: null
    };
  }

  function sbSanitize(s) {
    var seen = {};
    s.selected = s.selected.filter(function (id) {
      if (!SB_BY_ID[id] || seen[id]) return false;
      seen[id] = true;
      return true;
    });
    Object.keys(s.choices).forEach(function (id) {
      var c = SB_BY_ID[id];
      var ok = false;
      if (c) {
        for (var i = 0; i < c.options.length; i++) {
          if (c.options[i].v === s.choices[id]) { ok = true; break; }
        }
      }
      if (!ok) delete s.choices[id];
    });
    if (s.locked) {
      var allOk = s.selected.length > 0 && s.selected.every(function (id) { return s.choices[id] === SB_BY_ID[id].oracle; });
      if (!allOk) { s.locked = false; s.lastRun = null; }
    }
    if (!s.locked) {
      s.lastRun = null;
    } else if (s.lastRun) {
      var validRun = s.lastRun && s.lastRun.level === s.level && Array.isArray(s.lastRun.ids) &&
        s.lastRun.ids.join(',') === s.selected.join(',');
      if (!validRun) s.lastRun = null;
    }
    if (s.completedAt && !(s.locked && s.lastRun)) s.completedAt = null;
    return s;
  }

  function normalizeSb(saved) {
    var s = defaultSbState('basic');
    if (!saved || typeof saved !== 'object') return s;
    s.level = saved.level === 'advanced' ? 'advanced' : 'basic';
    if (Array.isArray(saved.selected)) s.selected = saved.selected.filter(function (id) { return typeof id === 'string'; });
    if (saved.choices && typeof saved.choices === 'object') {
      Object.keys(saved.choices).forEach(function (id) {
        if (typeof saved.choices[id] === 'string') s.choices[id] = saved.choices[id];
      });
    }
    s.versionFlag = Boolean(saved.versionFlag);
    s.locked = Boolean(saved.locked);
    s.triedLock = Boolean(saved.triedLock);
    s.sampleShown = Boolean(saved.sampleShown);
    s.attempts = Number.isInteger(saved.attempts) && saved.attempts >= 0 ? saved.attempts : 0;
    if (saved.lastRun && typeof saved.lastRun === 'object' && saved.lastRun.level === s.level && Array.isArray(saved.lastRun.ids)) {
      s.lastRun = {
        attempt: Number.isInteger(saved.lastRun.attempt) ? saved.lastRun.attempt : s.attempts,
        level: saved.lastRun.level,
        ids: saved.lastRun.ids.filter(function (id) { return typeof id === 'string'; })
      };
    }
    if (saved.reflection && typeof saved.reflection === 'object') {
      var r = saved.reflection;
      s.reflection = {
        explain: typeof r.explain === 'string' ? r.explain.slice(0, 700) : '',
        deferred: typeof r.deferred === 'string' ? r.deferred : '',
        comment: typeof r.comment === 'string' ? r.comment.slice(0, 500) : '',
        c1: Boolean(r.c1), c2: Boolean(r.c2), c3: Boolean(r.c3)
      };
    }
    s.completedAt = typeof saved.completedAt === 'string' ? saved.completedAt : null;
    return sbSanitize(s);
  }

  function sbCost(state) {
    var sum = 0;
    state.selected.forEach(function (id) { sum += SB_BY_ID[id].cost; });
    return sum;
  }

  function sbChoiceLabel(checkId, value) {
    var c = SB_BY_ID[checkId];
    if (!c || !value) return '—';
    for (var i = 0; i < c.options.length; i++) {
      if (c.options[i].v === value) return c.options[i].l;
    }
    return value;
  }

  function sbComputeRun(run) {
    var checks = run.ids.map(function (id) { return SB_BY_ID[id]; }).filter(Boolean);
    var muts = SB_MUTANTS.filter(function (m) { return m.levels.indexOf(run.level) !== -1; });
    var cells = {};
    var results = muts.map(function (m) {
      cells[m.id] = {};
      var hits = [];
      var question = false;
      checks.forEach(function (c) {
        if (m.id === 'M14' && c.id === 'S3') {
          cells[m.id][c.id] = 'question';
          question = true;
        } else if (c.catches.indexOf(m.id) !== -1) {
          cells[m.id][c.id] = 'hit';
          hits.push(c.id);
        } else {
          cells[m.id][c.id] = 'miss';
        }
      });
      var status = hits.length ? 'hit' : (question ? 'question' : 'missed');
      return { mutant: m, hits: hits, question: question, status: status };
    });
    var caught = results.filter(function (r) { return r.status === 'hit'; });
    var missed = results.filter(function (r) { return r.status === 'missed'; });
    var qAddressed = results.filter(function (r) { return r.status === 'question'; });
    var critical = results.filter(function (r) { return r.mutant.critical; });
    var criticalCaught = critical.filter(function (r) { return r.status === 'hit'; });
    var criticalMissed = critical.filter(function (r) { return r.status !== 'hit'; });
    return {
      level: run.level,
      checks: checks,
      mutants: muts,
      results: results,
      cells: cells,
      total: muts.length,
      caughtCount: caught.length,
      missedCount: missed.length,
      uncaught: missed,
      deferredIds: missed.filter(function (r) { return r.mutant.id !== 'M14'; }).map(function (r) { return r.mutant.id; }),
      qAddressed: qAddressed,
      criticalTotal: critical.length,
      criticalCaught: criticalCaught.length,
      criticalMissed: criticalMissed
    };
  }

  function sbCriteria(state, res) {
    var L = SB_LEVELS[state.level];
    var sum = sbCost(state);
    var n = state.selected.length;
    var hasS = state.selected.some(function (id) { return SB_BY_ID[id].kind === 's'; });
    var locked = Boolean(state.locked && state.lastRun);
    var items = [
      { id: 'count', ok: n >= 3, label: 'Число проверок', text: n + ' (нужно не меньше 3)' },
      { id: 'budget', ok: sum <= L.budget, label: 'Бюджет выполнения', text: sum + ' из ' + L.budget + ' мин; резерв ' + L.reserve + ' мин из 20' },
      { id: 'service', ok: hasS, label: 'Сервисная проверка (S1–S4)', text: hasS ? 'есть' : 'нет — нужна хотя бы одна' },
      { id: 'oracle', ok: locked, label: 'Оракул до запуска', text: locked ? 'ожидания зафиксированы и верны' : 'ожидания не зафиксированы' }
    ];
    if (L.key === 'basic') {
      items.push({
        id: 'goal', ok: Boolean(res && res.caughtCount >= L.minCaught), label: 'Пойманные мутанты',
        text: res ? (res.caughtCount + ' из ' + res.total + ' (порог ' + L.minCaught + ')') : 'нужен прогон'
      });
    } else {
      items.push({
        id: 'goal', ok: Boolean(res && res.criticalCaught === res.criticalTotal), label: 'Критичные риски M5, M8, M11',
        text: res ? (res.criticalCaught + ' из ' + res.criticalTotal + (res.criticalMissed.length ? '; не закрыт ' + res.criticalMissed.map(function (r) { return r.mutant.id; }).join(', ') : '')) : 'нужен прогон'
      });
    }
    return { items: items, levelOk: items.every(function (i) { return i.ok; }) };
  }

  function sbReadiness(state) {
    var res = (state.locked && state.lastRun) ? sbComputeRun(state.lastRun) : null;
    var crit = sbCriteria(state, res);
    var items = crit.items.slice();
    var r = state.reflection;
    var defIds = res ? res.deferredIds : [];
    var explainOk = trimText(r.explain).length >= 10;
    var deferredOk = defIds.indexOf(r.deferred) !== -1;
    var selfOk = Boolean(r.c1 && r.c2 && r.c3);
    items.push({ id: 'explain', ok: explainOk, label: 'Объяснение очереди', text: explainOk ? 'заполнено (свободный текст проверяет преподаватель)' : 'заполните поле «Почему эти проверки первыми?» (не короче 10 символов)' });
    items.push({ id: 'deferred', ok: deferredOk, label: 'Отложенный риск', text: deferredOk ? ('выбран ' + r.deferred) : 'выберите риск из списка непойманных мутантов' });
    items.push({ id: 'self-check', ok: selfOk, label: 'Самопроверка', text: selfOk ? '3 из 3' : 'отметьте все три пункта самопроверки' });
    var problems = items.filter(function (i) { return !i.ok; }).map(function (i) { return i.label + ': ' + i.text; });
    return { ok: problems.length === 0, problems: problems, items: items, crit: crit, res: res };
  }

  function sbBuildResult(state) {
    var L = SB_LEVELS[state.level];
    var res = sbComputeRun(state.lastRun);
    var rd = sbReadiness(state);
    var ids = state.selected.slice();
    var sum = sbCost(state);
    var passed = rd.items.filter(function (i) { return i.ok; }).length;
    var expected = 'Набор из не менее 3 проверок стоимостью не больше ' + L.budget + ' мин (' + L.name.toLowerCase() + '): ожидания выведены из R1–R6 и проектных S-правил до запуска, ' +
      (L.key === 'basic' ? 'поймано не меньше 6 из 12 мутантов и есть сервисная проверка.' : 'закрыты все критичные риски M5, M8, M11 при резерве 6 мин на запись и перепроверку.');
    var observed = 'Учебная симуляция, прогон №' + state.lastRun.attempt + ' (' + L.name.toLowerCase() + ', ' + res.total + ' мутантов): набор ' + ids.join(', ') + ' — ' + sum + ' мин; ожидания зафиксированы до запуска; поймано ' +
      res.caughtCount + ' из ' + res.total + ' (критичные риски ' + res.criticalCaught + ' из ' + res.criticalTotal + ')' +
      (res.qAddressed.length ? '; M14 закрыт вопросом (не дефект)' : '') +
      '; отложенный риск: ' + state.reflection.deferred + '.';
    var summary = 'План проверок под бюджет демо (' + L.name.toLowerCase() + '): ' + ids.length + ' проверок, ' + sum + ' из ' + L.budget + ' мин, поймано ' + res.caughtCount + ' из ' + res.total;
    return {
      summary: summary,
      detail: 'Ожидания зафиксированы до запуска. Учебная симуляция на эталоне и ' + res.total + ' мутантах; S-правила — проектная модель, не реализованная в konspekt-app. Статус проверок — «запланировано».',
      autoChecks: {
        passed: passed,
        total: rd.items.length,
        checks: rd.items.map(function (i) { return (i.ok ? '+' : '-') + i.id; }),
        level: state.level,
        caught: res.caughtCount,
        mutants: res.total,
        criticalCaught: res.criticalCaught,
        criticalTotal: res.criticalTotal,
        budgetMin: sum,
        budgetLimit: L.budget,
        attempts: state.attempts
      },
      entry: {
        type: 'test_idea',
        method: 'risk-based-test-selection',
        requirementOrRisk: { text: 'План проверок под бюджет демо', refs: ['R1–R6', 'S1–S5 (проектная модель)'] },
        expected: expected,
        observed: observed,
        conditions: { version: 'konspekt-app + учебная модель S', env: 'offline' },
        status: 'planned',
        decision: 'no_decision',
        limitation: 'Учебная симуляция на предзаписанной модели и мутантах: реальный konspekt-app не запускался, S-правила — проектная модель, статус проверок остаётся «запланировано».',
        provenance: 'own'
      }
    };
  }

  /* ======================================================================
   *  ТРЕНАЖЁР 1. Mount: песочница выбора тестов
   * ====================================================================== */

  function mountSandbox(root, api) {
    var h = api.h;
    addStyle(root, CSS_SANDBOX);
    var app = h('div', { class: 't09-app t09-sandbox' });
    root.appendChild(app);

    var state = normalizeSb(api.loadState(null));
    var ui = { rulesOpen: false };

    function save() { api.saveState(state); }
    function lvl() { return SB_LEVELS[state.level]; }
    function isDone() { return Boolean(state.completedAt); }

    function render(focusIds) {
      clearNode(app);
      app.appendChild(build());
      if (focusIds) focusAny(root, focusIds);
    }

    function resetAll(level) {
      api.clearState();
      state = defaultSbState(level || state.level);
      ui.rulesOpen = false;
      render('t09-sb-title');
      api.setResult('Тренажёр очищен: можно собрать новый план проверок.', 'info');
    }

    /* ---------- Действия ---------- */

    function addCheck(id) {
      if (isDone()) return;
      if (state.locked) {
        api.setResult('Ожидания зафиксированы: сначала нажмите «Изменить набор и ожидания».', 'error');
        return;
      }
      if (state.selected.indexOf(id) !== -1) return;
      state.selected.push(id);
      state.triedLock = false;
      save();
      render('t09-choice-' + id);
      api.setResult(id + ' добавлена в набор (' + SB_BY_ID[id].cost + ' мин). Назначьте ожидаемый результат до запуска.', 'info');
    }

    function removeCheck(id) {
      if (state.locked || isDone()) return;
      state.selected = state.selected.filter(function (x) { return x !== id; });
      state.triedLock = false;
      save();
      render('t09-add-' + id);
      api.setResult(id + ' убрана из набора. Сумма: ' + sbCost(state) + ' из ' + lvl().budget + ' мин.', 'info');
    }

    function lockExpectations() {
      if (state.locked || isDone()) return;
      if (!state.selected.length) {
        state.triedLock = true;
        save();
        render('t09-lock');
        api.setResult('Ожидания не зафиксированы: сначала добавьте в набор хотя бы одну проверку.', 'error');
        return;
      }
      var missing = [];
      var wrong = [];
      state.selected.forEach(function (id) {
        var c = SB_BY_ID[id];
        var ch = state.choices[id];
        if (!ch) missing.push(id);
        else if (ch !== c.oracle) wrong.push(id);
      });
      state.triedLock = true;
      if (missing.length || wrong.length) {
        save();
        var parts = [];
        if (missing.length) parts.push('не выбрано ожидание для ' + missing.join(', '));
        if (wrong.length) parts.push('ожидание противоречит правилам для ' + wrong.join(', '));
        render('t09-choice-' + (wrong[0] || missing[0]));
        api.setResult('Ожидания не зафиксированы: ' + parts.join('; ') + '. Исправьте выбор — до фиксации запуск недоступен.', 'error');
        return;
      }
      state.locked = true;
      state.triedLock = false;
      save();
      render('t09-run');
      api.setResult('Ожидания зафиксированы до запуска: ' + state.selected.length + ' из ' + state.selected.length + ' верны. Теперь их нельзя изменить — нажмите «Запустить план».', 'ok');
    }

    function unlockPlan() {
      if (!state.locked || isDone()) return;
      state.locked = false;
      state.lastRun = null;
      save();
      render('t09-lock');
      api.setResult('Набор разблокирован: можно менять проверки и ожидания. После изменений снова зафиксируйте ожидания и запустите прогон — это будет новая попытка.', 'info');
    }

    function launchRun() {
      if (!state.locked || isDone()) return;
      var L = lvl();
      var n = state.selected.length;
      var sum = sbCost(state);
      if (n < 3) {
        api.setResult('Запуск заблокирован: в наборе ' + n + ' ' + plural(n, 'проверка', 'проверки', 'проверок') + ', нужно не меньше 3. Нажмите «Изменить набор и ожидания».', 'error');
        return;
      }
      if (sum > L.budget) {
        api.setResult('Запуск заблокирован: ' + sum + ' из ' + L.budget + ' мин. На запись и перепроверку нужно оставить ' + L.reserve + ' мин — уберите проверки на ' + (sum - L.budget) + ' мин.', 'error');
        return;
      }
      state.attempts += 1;
      state.lastRun = { attempt: state.attempts, level: state.level, ids: state.selected.slice() };
      var res = sbComputeRun(state.lastRun);
      if (res.deferredIds.indexOf(state.reflection.deferred) === -1) state.reflection.deferred = '';
      state.sampleShown = false;
      save();
      render('t09-results-title');
      var ev = sbCriteria(state, res);
      if (ev.levelOk) {
        api.setResult('Прогон №' + state.attempts + ': цель уровня достигнута — поймано ' + res.caughtCount + ' из ' + res.total + ', критичные риски ' + res.criticalCaught + ' из ' + res.criticalTotal + '. Заполните обоснование и завершите работу.', 'info');
      } else {
        var first = null;
        ev.items.forEach(function (it) { if (!it.ok && !first) first = it; });
        api.setResult('Прогон №' + state.attempts + ': цель уровня пока не достигнута — ' + (first ? first.label + ': ' + first.text : 'проверьте условия') + '. Посмотрите матрицу и оставшиеся риски.', 'error');
      }
    }

    function finish() {
      var rd = sbReadiness(state);
      if (!rd.ok) {
        save();
        render('t09-finish');
        api.setResult('Работа ещё не завершена: ' + rd.problems.join('; ') + '.', 'error');
        return;
      }
      var result = sbBuildResult(state);
      state.completedAt = new Date().toISOString();
      save();
      render('t09-done-title');
      api.setResult('Тренажёр пройден: ' + result.summary + '. Заполните ограничение и решение в панели записи в досье.', 'ok');
      api.complete(result);
    }

    /* ---------- Построение интерфейса ---------- */

    function build() {
      var frag = h('div', { class: 't09-stack' });
      if (isDone()) frag.appendChild(buildDone());
      frag.appendChild(buildIntro());
      frag.appendChild(buildRulesPanel());
      var res = (state.locked && state.lastRun) ? sbComputeRun(state.lastRun) : null;
      frag.appendChild(h('div', { class: 't09-cols' },
        h('section', { class: 'panel', 'aria-labelledby': 't09-pal-title' },
          h('h3', { id: 't09-pal-title' }, 'Палитра кандидатов: 19 проверок'),
          h('p', { class: 'small muted' }, 'Стоимость — учебная оценка в минутах, не измерение. Ожидаемый результат на карточке скрыт: выберите его в «Моём наборе» до запуска. F1–F15 проверяют функцию renderB (F6 — ещё и хранилище), S1–S4 — проектную модель сервиса публикации.'),
          buildPalette()
        ),
        buildSet(res)
      ));
      if (res) frag.appendChild(buildResults(res));
      if (res && sbCriteria(state, res).levelOk) frag.appendChild(buildReflection(res));
      return frag;
    }

    function buildDone() {
      var btn = h('button', { type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-restart' }, 'Пройти заново');
      btn.addEventListener('click', function () {
        if (!confirmDialog('Очистить результат этого тренажёра и пройти его заново? Записи, уже сохранённые в досье, останутся.')) return;
        resetAll(state.level);
      });
      return h('div', { class: 'ok-box t09-stack' },
        h('h3', { id: 't09-done-title', class: 't09-focus-anchor', tabindex: '-1' }, 'Результат передан в досье'),
        h('p', { class: 'small' }, 'Учебный план проверок записан со статусом «запланировано». В панели записи ниже проверьте ограничение вывода и решение, затем нажмите «Записать в досье».'),
        h('div', { class: 't09-row' }, btn)
      );
    }

    function buildLevelOption(key) {
      var L = SB_LEVELS[key];
      var id = 't09-sb-level-' + key;
      var input = h('input', { type: 'radio', id: id, name: 't09-sb-level', value: key, checked: state.level === key });
      input.addEventListener('change', function () {
        if (!input.checked || state.level === key) return;
        var hasProgress = state.selected.length > 0 || state.attempts > 0 || isDone();
        if (hasProgress && !confirmDialog('Сменить уровень? Набор, ожидания и результаты прогонов будут сброшены.')) {
          render(id);
          return;
        }
        state = defaultSbState(key);
        save();
        render('t09-sb-level-' + key);
        api.setResult('Выбран уровень «' + L.name + '»: ' + L.summary, 'info');
      });
      return h('label', { class: 't09-radio' + (state.level === key ? ' is-checked' : ''), for: id },
        input,
        h('span', null, h('strong', null, L.name + '. '), L.summary)
      );
    }

    function buildIntro() {
      var L = lvl();
      var sum = sbCost(state);
      var n = state.selected.length;
      var over = sum > L.budget;
      var rulesBtn = h('button', {
        type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-rules-toggle',
        'aria-expanded': ui.rulesOpen ? 'true' : 'false', 'aria-controls': 't09-rules-panel'
      }, ui.rulesOpen ? 'Скрыть правила R1–R6 и S1–S4' : 'Показать правила R1–R6 и S1–S4');
      rulesBtn.addEventListener('click', function () {
        ui.rulesOpen = !ui.rulesOpen;
        render('t09-rules-toggle');
      });
      var budgetNote;
      if (over) {
        budgetNote = h('p', { class: 'small t09-err-text' }, 'Перебор бюджета: запуск будет заблокирован, пока сумма не станет ≤ ' + L.budget + ' мин. На запись и перепроверку нужно оставить ' + L.reserve + ' мин.');
      } else if (n < 3) {
        budgetNote = h('p', { class: 'small muted' }, 'Добавьте ещё ' + (3 - n) + ' ' + plural(3 - n, 'проверку', 'проверки', 'проверок') + ', чтобы можно было запускать план.');
      } else {
        budgetNote = h('p', { class: 'small muted' }, 'Бюджет соблюдён. Зафиксируйте ожидания до запуска, затем запустите план.');
      }
      return h('div', { class: 't09-stack' },
        h('div', { class: 't09-row t09-between' },
          h('h2', { id: 't09-sb-title', class: 't09-focus-anchor', tabindex: '-1' }, 'Песочница выбора тестов: 20 минут до демо'),
          h('div', { class: 't09-badges' },
            h('span', { class: 'badge badge-note' }, 'Уровень: ' + L.name),
            h('span', { class: 'badge badge-note' }, 'Прогонов: ' + state.attempts)
          )
        ),
        h('div', { class: 't09-box' },
          h('p', { class: 'small' }, 'До демо 20 минут. На запись и перепроверку нужно оставить резерв — остальное идёт на выполнение проверок. Перед показом меняли загрузку текста (R1–R6) и публикацию (проектные S-правила). Соберите набор, назначьте ожидания до запуска и посмотрите, какие гипотезы-дефекты (мутанты) набор ловит, а какие риски остаются.'),
          h('p', { class: 'small muted' }, 'S1–S4 — учебная модель сервиса публикации; в konspekt-app её нет (там один черновик, без публикации по адресу и версий). Прогон — детерминированная учебная симуляция по предзаписанной таблице: реальный код не запускается, сеть не используется, статус проверок остаётся «запланировано».')
        ),
        h('fieldset', { class: 't09-fieldset' },
          h('legend', null, 'Уровень сложности'),
          h('div', { class: 'grid-2' }, buildLevelOption('basic'), buildLevelOption('advanced'))
        ),
        h('div', { class: 't09-box' + (over ? ' t09-budget-over' : '') },
          h('div', { class: 't09-row' },
            h('strong', null, 'Бюджет выполнения: ' + sum + ' из ' + L.budget + ' мин'),
            h('span', { class: 't09-pill ' + (over ? 't09-pill-err' : 't09-pill-ok') }, over ? 'перебор ' + (sum - L.budget) + ' мин' : 'уложились'),
            h('span', { class: 't09-pill' }, 'Резерв ' + L.reserve + ' мин · всего 20 мин'),
            h('span', { class: 't09-pill' }, 'Проверок: ' + n + ' (минимум 3)')
          ),
          budgetNote
        ),
        h('div', { class: 't09-row' }, rulesBtn)
      );
    }

    function buildRulesPanel() {
      var rulesList = [
        ['R1 · заголовок', 'строка с точным началом «# » — заголовок; после решётки нужен пробел, в текст заголовка он не входит.'],
        ['R2 · текст', 'остальные строки — абзацы; порядок и пробелы сохраняются.'],
        ['R3 · строки', 'поддержаны переносы LF и CRLF; пустой документ даёт пустой результат; пустая строка внутри — пустой абзац.'],
        ['R4 · символы', '&, < и > остаются текстом и не становятся разметкой (в HTML-строке экранируются).'],
        ['R5 · независимость', 'преобразование текста не читает и не меняет хранилище; одинаковый текст даёт одинаковый результат.'],
        ['R6 · тип входа', 'функция принимает строку; другой тип вызывает TypeError.'],
        ['S1 · доступ', 'черновик и публикация доступны только владельцу.'],
        ['S2 · публикация', 'страница собирается из сохранённого черновика и доступна по адресу /p/<id>.'],
        ['S3 · обновление', 'повторная публикация обновляет версию документа.'],
        ['S4 · черновик', 'на пользователя хранится один черновик; ограничение размера не задано.']
      ];
      return h('div', { class: 't09-box', id: 't09-rules-panel', hidden: !ui.rulesOpen },
        h('h3', null, 'Правила: R1–R6 (функция renderB) и S1–S4 (проектная модель сервиса)'),
        h('ul', { class: 'small t09-list' }, rulesList.map(function (r) {
          return h('li', null, h('strong', null, r[0] + '. '), r[1]);
        })),
        h('p', { class: 'small muted' }, 'S-правила — проектная модель из лекции; в konspekt-app публикации, версий и каталога документов нет. Если правило не описывает ситуацию (публикация без черновика, снятие с публикации), корректное ожидание — «нужно уточнить у автора требований», а не выдуманная реакция.')
      );
    }

    function buildPalette() {
      return h('div', { class: 't09-cards' }, SB_CHECKS.map(function (c) {
        var inSet = state.selected.indexOf(c.id) !== -1;
        var blocked = state.locked || isDone();
        var disabled = inSet || blocked;
        var label = inSet ? 'В наборе ✓' : (blocked ? 'Набор зафиксирован' : 'Добавить в набор');
        var btn = h('button', { type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-add-' + c.id, disabled: disabled }, label);
        btn.addEventListener('click', function () { addCheck(c.id); });
        return h('article', { class: 't09-card' + (inSet ? ' is-in' : '') },
          h('div', { class: 't09-card-top' },
            h('span', { class: 't09-id' }, c.id),
            h('span', { class: 't09-pill' }, c.kind === 's' ? 'сервис' : (c.id === 'F6' ? 'функция + хранилище' : 'функция')),
            h('span', { class: 't09-pill t09-pill-info' }, c.cost + ' мин')
          ),
          h('strong', { class: 'small' }, c.title),
          c.input ? h('code', { class: 't09-code' }, c.input) : null,
          h('p', { class: 'small muted' }, c.desc),
          h('div', { class: 't09-badges' },
            c.rules.map(function (r) { return h('span', { class: 't09-pill' }, r); }),
            c.kind === 's' ? h('span', { class: 't09-pill t09-pill-model' }, 'проектная модель S · нет в konspekt-app') : null
          ),
          h('div', { class: 't09-row' }, btn)
        );
      }));
    }

    function buildSetItem(c) {
      var choice = state.choices[c.id] || '';
      var locked = state.locked || isDone();
      var sel = h('select', { id: 't09-choice-' + c.id, disabled: locked });
      sel.appendChild(h('option', { value: '' }, '— выберите ожидаемый результат —'));
      c.options.forEach(function (o) {
        sel.appendChild(h('option', { value: o.v, selected: o.v === choice }, o.l));
      });
      sel.addEventListener('change', function () {
        if (sel.value) state.choices[c.id] = sel.value;
        else delete state.choices[c.id];
        state.triedLock = false;
        save();
        render('t09-choice-' + c.id);
        api.setResult('Ожидание для ' + c.id + (sel.value ? ' выбрано, но ещё не сверено с правилами. Нажмите «Зафиксировать ожидания».' : ' сброшено.'), 'info');
      });
      var fb = null;
      if (state.locked) {
        fb = h('p', { id: 't09-fb-' + c.id, class: 't09-feedback is-ok' }, '✓ Ожидание верно: ' + c.oracleNote);
      } else if (state.triedLock) {
        if (!choice) fb = h('p', { id: 't09-fb-' + c.id, class: 't09-feedback is-bad' }, '✗ Ожидание не выбрано: укажите результат, который требуют правила.');
        else if (choice !== c.oracle) fb = h('p', { id: 't09-fb-' + c.id, class: 't09-feedback is-bad' }, '✗ Противоречит правилу: ' + c.wrongHint);
        else fb = h('p', { id: 't09-fb-' + c.id, class: 't09-feedback is-ok' }, '✓ Ожидание верно: ' + c.oracleNote);
      }
      var removeBtn = h('button', {
        type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-remove-' + c.id,
        disabled: locked, 'aria-label': 'Убрать ' + c.id + ' из набора'
      }, 'Убрать');
      removeBtn.addEventListener('click', function () { removeCheck(c.id); });

      var versionBox = null;
      if (c.id === 'S2') {
        var vf = h('input', { type: 'checkbox', id: 't09-version-flag', checked: Boolean(state.versionFlag), disabled: locked });
        vf.addEventListener('change', function () {
          state.versionFlag = vf.checked;
          save();
          render('t09-version-flag');
        });
        versionBox = h('label', { class: 't09-check', for: 't09-version-flag' }, vf,
          h('span', { class: 'small' }, 'Дополнительно ожидаю обновление версии — учебное допущение; способ наблюдения версии в правилах не задан, на зачёт не влияет.'));
      }

      return h('li', { class: 't09-card' },
        h('div', { class: 't09-card-top' },
          h('span', { class: 't09-id' }, c.id),
          h('span', { class: 't09-grow small' }, h('strong', null, c.title)),
          h('span', { class: 't09-pill t09-pill-info' }, c.cost + ' мин'),
          removeBtn
        ),
        c.input && c.kind === 'f' ? h('code', { class: 't09-code' }, c.input) : null,
        (c.kind === 's' || c.id === 'F6') ? h('p', { class: 'small muted' }, c.desc) : null,
        h('div', { class: 'field' },
          h('label', { for: 't09-choice-' + c.id }, 'Ожидаемый результат (оракул) для ' + c.id + ': ' + c.title.toLowerCase()),
          sel
        ),
        versionBox,
        fb
      );
    }

    function buildSet(res) {
      var L = lvl();
      var sum = sbCost(state);
      var checks = state.selected.map(function (id) { return SB_BY_ID[id]; });
      var body = checks.length === 0
        ? h('p', { class: 'small muted' }, 'Набор пуст. Добавьте не меньше трёх проверок из палитры — разных классов и переходов, а не дублей.')
        : h('ol', { class: 't09-set' }, checks.map(buildSetItem));
      var actions = [];
      if (!state.locked) {
        var lockBtn = h('button', { type: 'button', class: 'btn primary', id: 't09-lock', disabled: isDone() }, 'Зафиксировать ожидания');
        lockBtn.addEventListener('click', lockExpectations);
        actions.push(lockBtn);
        actions.push(h('span', { class: 'small muted' }, 'Проверка оракула до запуска: пока ожидание неверно, прогон недоступен.'));
      } else {
        var runBtn = h('button', { type: 'button', class: 'btn primary', id: 't09-run', disabled: isDone() }, 'Запустить план (прогон №' + (state.attempts + 1) + ')');
        runBtn.addEventListener('click', launchRun);
        actions.push(runBtn);
        if (!isDone()) {
          var editBtn = h('button', { type: 'button', class: 'btn', id: 't09-edit' }, 'Изменить набор и ожидания');
          editBtn.addEventListener('click', unlockPlan);
          actions.push(editBtn);
        }
      }
      return h('section', { class: 'panel', 'aria-labelledby': 't09-set-title' },
        h('div', { class: 't09-row t09-between' },
          h('h3', { id: 't09-set-title' }, 'Мой набор: ' + checks.length + ' · ' + sum + ' из ' + L.budget + ' мин'),
          state.locked ? h('span', { class: 't09-pill t09-pill-ok' }, 'Ожидания зафиксированы ✓') : h('span', { class: 't09-pill t09-pill-warn' }, 'Ожидания не зафиксированы')
        ),
        body,
        h('div', { class: 't09-row' }, actions)
      );
    }

    function buildCriteriaList(items) {
      return h('ul', { class: 't09-crit' }, items.map(function (it) {
        return h('li', null,
          h('span', { class: 't09-pill ' + (it.ok ? 't09-pill-ok' : 't09-pill-err') }, it.ok ? '✓ выполнено' : '✗ не выполнено'),
          h('strong', null, it.label + ':'),
          h('span', { class: 'small' }, it.text)
        );
      }));
    }

    function buildMatrix(res) {
      var headCells = [h('th', { scope: 'col' }, 'Проверка')];
      res.mutants.forEach(function (m) {
        headCells.push(h('th', { scope: 'col', title: m.title + ' · правило ' + m.rule },
          h('span', null, m.id), h('br'), h('span', { class: 't09-th-sub' }, m.rule + (m.model ? ' · проект' : ''))));
      });
      var rows = res.checks.map(function (c) {
        var cells = [h('th', { scope: 'row' }, c.id + ' · ' + c.cost + ' мин')];
        res.mutants.forEach(function (m) {
          var v = res.cells[m.id][c.id];
          if (v === 'hit') cells.push(h('td', { class: 't09-hit' }, 'пойман'));
          else if (v === 'question') cells.push(h('td', { class: 't09-q' }, 'вопрос'));
          else cells.push(h('td', { class: 't09-miss' }, '—'));
        });
        return h('tr', null, cells);
      });
      var scroll = h('div', { class: 'table-scroll t09-scroll', tabindex: '0', role: 'region', 'aria-label': 'Матрица прогона: проверки и мутанты' },
        h('table', { class: 't09-table ' + (res.mutants.length > 12 ? 't09-matrix-15' : 't09-matrix-12') },
          h('caption', null, 'Матрица прогона: строки — выбранные проверки, столбцы — мутанты M1–M' + res.mutants.length + ' (расшифровка столбцов — ниже)'),
          h('thead', null, h('tr', null, headCells)),
          h('tbody', null, rows)
        )
      );
      var decode = h('details', { class: 't09-details' },
        h('summary', null, 'Расшифровка столбцов: ' + res.mutants.length + ' мутантов'),
        h('ul', { class: 'small t09-list' }, res.mutants.map(function (m) {
          return h('li', null, h('strong', null, m.id + ' · ' + m.rule + (m.model ? ' · проектная модель S' : '') + ': '), m.title + ' — ' + m.manifest + '.');
        }))
      );
      return h('div', { class: 't09-stack' }, scroll, decode);
    }

    function buildResults(res) {
      var L = lvl();
      var sum = sbCost(state);
      var ev = sbCriteria(state, res);
      var out = h('section', { class: 't09-stack', 'aria-labelledby': 't09-results-title' });
      out.appendChild(h('h3', { id: 't09-results-title', class: 't09-focus-anchor', tabindex: '-1' },
        'Результат прогона №' + state.lastRun.attempt + ' (' + L.name.toLowerCase() + ')'));
      out.appendChild(h('div', { class: (ev.levelOk ? 'ok-box' : 'warn-box') + ' t09-stack', 'aria-live': 'polite' },
        h('p', null, h('strong', null, ev.levelOk ? 'Цель уровня достигнута. ' : 'Цель уровня пока не достигнута. '),
          'Поймано ' + res.caughtCount + ' из ' + res.total + ' мутантов; критичные риски M5, M8, M11 — ' + res.criticalCaught + ' из ' + res.criticalTotal + '.' +
          (L.key === 'basic' ? ' В базовом уровне критичные риски не обязательны — нужны 6 из 12 и сервисная проверка.' : '') +
          (res.qAddressed.length ? ' M14 закрыт вопросом (не засчитывается как пойманный дефект).' : '') +
          ' Бюджет: ' + sum + ' из ' + L.budget + ' мин.'),
        (state.versionFlag && state.selected.indexOf('S2') !== -1)
          ? h('p', { class: 'small' }, 'Отмечено учебное допущение «версия обновлена»: способ наблюдения версии правилами не задан, на результат прогона флажок не влияет.')
          : null
      ));
      out.appendChild(buildCriteriaList(ev.items));

      out.appendChild(h('div', { class: 't09-box' },
        h('h4', null, 'Матрица прогона: проверка → мутант'),
        h('div', { class: 't09-legend' },
          h('span', { class: 't09-pill t09-pill-ok' }, 'пойман — результат мутанта отличается от эталона'),
          h('span', { class: 't09-pill' }, '— не пойман'),
          h('span', { class: 't09-pill t09-pill-model' }, 'вопрос — реакция не задана, это не дефект')
        ),
        buildMatrix(res)
      ));

      var riskChildren = [h('h4', null, 'Оставшиеся риски: не поймано ' + res.uncaught.length + ' из ' + res.total)];
      if (!res.uncaught.length) {
        riskChildren.push(h('p', { class: 'small' }, 'Все мутанты этого уровня пойманы — принятых рисков не осталось.'));
      } else {
        riskChildren.push(h('p', { class: 'small muted' }, 'Эти гипотезы-дефекты ваш набор не отличает от эталона. Пока они не покрыты, это принятые риски — их нужно назвать в обосновании.'));
        riskChildren.push(h('ul', { class: 't09-set' }, res.uncaught.map(function (r) {
          var m = r.mutant;
          return h('li', { class: 't09-risk' },
            h('div', { class: 't09-badges' },
              h('strong', null, m.id),
              h('span', { class: 't09-pill t09-pill-warn' }, 'правило ' + m.rule),
              m.critical ? h('span', { class: 't09-pill t09-pill-err' }, 'критичный риск') : null,
              m.model || m.id === 'M10' || m.id === 'M11' ? h('span', { class: 't09-pill t09-pill-model' }, 'проектная модель S') : null,
              m.id === 'M14' ? h('span', { class: 't09-pill t09-pill-model' }, 'не дефект: вопрос к требованиям') : null
            ),
            h('span', { class: 'small' }, h('strong', null, m.title + '. '), m.manifest + '.'),
            h('span', { class: 'small muted' }, 'Риск: ' + m.risk)
          );
        })));
      }
      if (res.qAddressed.length) {
        riskChildren.push(h('p', { class: 'small' }, 'Закрыто вопросом: M14 — S3 с ожиданием «нужно уточнить» фиксирует вопрос к требованиям; это не пойманный дефект и в «поймано» не засчитывается.'));
      }
      out.appendChild(h('div', { class: 't09-box' }, riskChildren));

      var selTags = {};
      res.checks.forEach(function (c) { c.tags.forEach(function (t) { selTags[t] = true; }); });
      var coveredCount = SB_TAGS.filter(function (t) { return selTags[t.id]; }).length;
      out.appendChild(h('div', { class: 't09-box' },
        h('h4', null, 'Покрытие классов и рисков: ' + coveredCount + ' из ' + SB_TAGS.length + ' учебных меток'),
        h('p', { class: 'small muted' }, 'Метка горит, если в наборе есть хотя бы одна проверка этого класса. Это тренировочные метки, а не процент полноты.'),
        h('ul', { class: 't09-tag-list' }, SB_TAGS.map(function (t) {
          var on = Boolean(selTags[t.id]);
          return h('li', null, h('span', { class: 't09-pill' + (on ? ' t09-pill-ok' : '') }, (on ? '✓ ' : '— ') + t.label));
        }))
      ));

      if (!ev.levelOk) {
        var hintAt = L.key === 'basic' ? 1 : 2;
        var sampleAt = L.key === 'basic' ? 2 : 3;
        if (state.attempts >= hintAt) {
          out.appendChild(h('div', { class: 'info-box' },
            h('p', null, h('strong', null, 'Подсказка после ' + state.attempts + '-й попытки. '),
              L.key === 'basic'
                ? 'Посмотрите, какие классы и переходы ещё не покрыты, и сколько мутантов ловит каждая проверка за свои минуты. Дешёвые дубли (F14 после F12, F15 после F9) новых мутантов не добавляют; не забудьте сервисную проверку.'
                : 'Смотрите на критичные риски: M5 ловит только F6 (пустой документ при старом черновике), M8 — F9 или F15, M11 — только S2 (повторная публикация). Сложите их стоимость и проверьте, что остаётся в бюджете 14 мин.')
          ));
        }
        if (state.attempts >= sampleAt) {
          if (!state.sampleShown) {
            var sbtn = h('button', { type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-sample-btn' }, 'Показать один вариант очереди');
            sbtn.addEventListener('click', function () {
              state.sampleShown = true;
              save();
              render('t09-results-title');
            });
            out.appendChild(h('div', { class: 't09-row' }, sbtn));
          } else {
            out.appendChild(h('div', { class: 'warn-box' },
              h('p', null, h('strong', null, 'Один из вариантов (не единственно верный). '), L.key === 'basic' ? SB_SAMPLE_BASIC : SB_SAMPLE_ADVANCED)
            ));
          }
        }
      }
      return out;
    }

    function buildReflection(res) {
      var r = state.reflection;
      var locked = isDone();
      var sel = h('select', { id: 't09-deferred', disabled: locked });
      sel.appendChild(h('option', { value: '' }, '— выберите риск из непойманных —'));
      res.uncaught.filter(function (x) { return x.mutant.id !== 'M14'; }).forEach(function (x) {
        var m = x.mutant;
        sel.appendChild(h('option', { value: m.id, selected: r.deferred === m.id }, m.id + ' · ' + m.rule + ' · ' + m.title));
      });
      sel.addEventListener('change', function () {
        r.deferred = sel.value;
        save();
        render('t09-deferred');
      });

      var explain = h('textarea', {
        id: 't09-explain', rows: '4', maxlength: '600', disabled: locked,
        placeholder: 'Шаблон: изменённая часть → возможный ущерб → проверка. Например: «Перед демо меняли публикацию; повторная публикация может оставить старую страницу — поэтому S2 первой».'
      }, r.explain);
      explain.addEventListener('input', function () { r.explain = explain.value; save(); });

      var comment = h('textarea', {
        id: 't09-comment', rows: '2', maxlength: '400', disabled: locked,
        placeholder: 'Почему с отложенным риском можно выйти на демо (необязательно)'
      }, r.comment);
      comment.addEventListener('input', function () { r.comment = comment.value; save(); });

      function selfCheck(key, text) {
        var cb = h('input', { type: 'checkbox', id: 't09-self-' + key, checked: Boolean(r[key]), disabled: locked });
        cb.addEventListener('change', function () {
          r[key] = cb.checked;
          save();
          render('t09-self-' + key);
        });
        return h('label', { class: 't09-check', for: 't09-self-' + key }, cb, h('span', { class: 'small' }, text));
      }

      var finishBtn = h('button', { type: 'button', class: 'btn primary', id: 't09-finish', disabled: locked }, locked ? 'Результат уже передан в досье' : 'Завершить и записать результат');
      finishBtn.addEventListener('click', finish);

      return h('section', { class: 'panel', 'aria-labelledby': 't09-reflect-title' },
        h('h3', { id: 't09-reflect-title', class: 't09-focus-anchor', tabindex: '-1' }, 'Обоснование выбора и самопроверка'),
        h('p', { class: 'small muted' }, 'Свободный текст не оценивается по ключевым словам: он сохранится для преподавателя. Зачёт дают верный оракул, бюджет, покрытие рисков, выбор отложенного риска и чек-лист.'),
        h('div', { class: 'field' },
          h('label', { for: 't09-explain' }, 'Почему эти проверки первыми? (обязательно)'),
          explain
        ),
        h('div', { class: 'field' },
          h('label', { for: 't09-deferred' }, 'Какой риск сознательно отложили? (обязательно, из непойманных)'),
          sel
        ),
        h('div', { class: 'field' },
          h('label', { for: 't09-comment' }, 'Комментарий к отложенному риску (необязательно)'),
          comment
        ),
        h('fieldset', { class: 't09-fieldset' },
          h('legend', null, 'Самопроверка (отметьте все три пункта)'),
          h('div', { class: 't09-checks' },
            selfCheck('c1', 'Связь названа: изменённая часть → возможный ущерб → выбранная проверка.'),
            selfCheck('c2', 'Отложенный риск назван конкретно (выбран из непойманных), а не «всё остальное».'),
            selfCheck('c3', 'Я не называю результат выполненным: это учебная симуляция, статус проверок — «запланировано».')
          )
        ),
        h('div', { class: 't09-row' }, finishBtn),
        locked ? null : h('p', { class: 'small muted' }, 'Если что-то не готово, кнопка покажет список незакрытых условий.')
      );
    }

    render(null);
  }

  /* ======================================================================
   *  ТРЕНАЖЁР 2. Граф публикации (данные и чистые функции)
   * ====================================================================== */

  var GR_LEVELS = {
    basic: {
      key: 'basic', name: 'Базовый', start: 'S3', maxSteps: 4,
      requiredKills: ['X2'], requiredRules: ['X2'], requireNoDraft: false, hintAfter: 1,
      summary: 'старт S3 = (A, A), буфер A; лимит 4 события; цель — убить X2 «Повторная публикация не обновляет», указать нарушенное правило X2 и ответить на вопрос о снятии с публикации.'
    },
    advanced: {
      key: 'advanced', name: 'Усложнение', start: 'S0', maxSteps: 8,
      requiredKills: ['X1', 'X2', 'X3'], requiredRules: ['X1', 'X2', 'X3'], requireNoDraft: true, hintAfter: 3,
      summary: 'старт S0 = (—, —), буфер пуст; лимит 8 событий; убить X1, X2 и X3; включить публикацию без черновика (ожидание «нужно уточнить»); указать правила X1–X3 и собрать не меньше двух вопросов к требованиям.'
    }
  };

  var GR_HYP = [
    { id: 'X1', title: 'Черновик из редактора', rule: 'S2', text: '«Опубликовать» берёт текст из буфера редактора, даже если он не сохранён.' },
    { id: 'X2', title: 'Повторная публикация не обновляет', rule: 'S3', text: 'Если публикация уже есть, «Опубликовать» ничего не меняет.' },
    { id: 'X3', title: 'Сохранение теряется', rule: 'S4', text: '«Сохранить B» не меняет уже сохранённый черновик A (первое сохранение черновик создаёт).' }
  ];
  var GR_HYP_BY_ID = {};
  GR_HYP.forEach(function (x) { GR_HYP_BY_ID[x.id] = x; });

  var GR_EVENTS = {
    saveA: { label: 'Сохранить A', id: 't09-ev-saveA' },
    saveB: { label: 'Сохранить B', id: 't09-ev-saveB' },
    publish: { label: 'Опубликовать', id: 't09-ev-publish' },
    editA: { label: 'Изменить на A (не сохраняя)', id: 't09-ev-editA' },
    editB: { label: 'Изменить на B (не сохраняя)', id: 't09-ev-editB' }
  };
  var GR_EVENT_ORDER = ['saveA', 'saveB', 'publish', 'editA', 'editB'];

  var GR_RULES = [
    { v: 'S1', l: 'S1 — доступ только владельцу' },
    { v: 'S2', l: 'S2 — страница собирается из сохранённого черновика' },
    { v: 'S3', l: 'S3 — повторная публикация обновляет версию документа' },
    { v: 'S4', l: 'S4 — у пользователя один черновик; сохранение его обновляет' }
  ];

  var GR_NODES = [
    { id: 'S0', d: '—', p: '—', note: 'ничего не сохранено' },
    { id: 'S1', d: 'A', p: '—', note: 'черновик A, публикации нет' },
    { id: 'S2', d: 'B', p: '—', note: 'черновик B, публикации нет' },
    { id: 'S3', d: 'A', p: 'A', note: 'черновик A, опубликовано A' },
    { id: 'S4', d: 'B', p: 'A', note: 'черновик B, опубликована старая A' },
    { id: 'S5', d: 'A', p: 'B', note: 'черновик A, опубликовано B' },
    { id: 'S6', d: 'B', p: 'B', note: 'черновик B, опубликовано B' },
    { id: 'Q', d: '—', p: '?', note: '? — реакция не задана, нужно уточнить' }
  ];

  var GR_END_OPTIONS = [
    { v: 'A|A', l: '(A, A) — черновик A, опубликовано A (S3)' },
    { v: 'B|A', l: '(B, A) — черновик B, опубликована старая A (S4)' },
    { v: 'A|B', l: '(A, B) — черновик A, опубликовано B (S5)' },
    { v: 'B|B', l: '(B, B) — черновик B, опубликовано B (S6)' },
    { v: 'A|—', l: '(A, —) — черновик A, публикации нет (S1)' },
    { v: 'B|—', l: '(B, —) — черновик B, публикации нет (S2)' },
    { v: '—|—', l: '(—, —) — ничего не сохранено и не опубликовано (S0)' },
    { v: '?', l: '? — ожидание не определено, нужно уточнить у автора требований' }
  ];

  function defaultGrState(level) {
    return {
      v: 1,
      level: level === 'advanced' ? 'advanced' : 'basic',
      path: [],
      expectedEnd: '',
      rules: { X1: '', X2: '', X3: '' },
      unpublishAnswer: '',
      noDraftAnswer: '',
      unpublishAsked: false,
      ownQuestions: [],
      ownQuestionDraft: '',
      showVersion: false,
      finding: { text: '', c1: false, c2: false, c3: false },
      attempts: 0,
      failures: 0,
      passed: false,
      passedAt: null,
      lastCheck: null,
      completedAt: null
    };
  }

  function normalizeGr(saved) {
    var s = defaultGrState('basic');
    if (!saved || typeof saved !== 'object') return s;
    s.level = saved.level === 'advanced' ? 'advanced' : 'basic';
    if (Array.isArray(saved.path)) {
      s.path = saved.path.filter(function (e) { return typeof e === 'string' && Object.prototype.hasOwnProperty.call(GR_EVENTS, e); });
    }
    s.expectedEnd = typeof saved.expectedEnd === 'string' ? saved.expectedEnd : '';
    if (saved.rules && typeof saved.rules === 'object') {
      ['X1', 'X2', 'X3'].forEach(function (id) {
        s.rules[id] = typeof saved.rules[id] === 'string' ? saved.rules[id] : '';
      });
    }
    if (saved.unpublishAnswer === 'ASK' || saved.unpublishAnswer === 'DEFECT' || saved.unpublishAnswer === 'GUESS') s.unpublishAnswer = saved.unpublishAnswer;
    if (saved.noDraftAnswer === 'ASK' || saved.noDraftAnswer === 'ERR' || saved.noDraftAnswer === 'EMPTY' || saved.noDraftAnswer === 'WAIT') s.noDraftAnswer = saved.noDraftAnswer;
    s.unpublishAsked = Boolean(saved.unpublishAsked);
    if (Array.isArray(saved.ownQuestions)) {
      s.ownQuestions = saved.ownQuestions.filter(function (q) { return typeof q === 'string' && trimText(q).length > 0; })
        .slice(0, 6).map(function (q) { return q.slice(0, 300); });
    }
    s.ownQuestionDraft = typeof saved.ownQuestionDraft === 'string' ? saved.ownQuestionDraft.slice(0, 300) : '';
    s.showVersion = Boolean(saved.showVersion);
    if (saved.finding && typeof saved.finding === 'object') {
      s.finding = {
        text: typeof saved.finding.text === 'string' ? saved.finding.text.slice(0, 800) : '',
        c1: Boolean(saved.finding.c1), c2: Boolean(saved.finding.c2), c3: Boolean(saved.finding.c3)
      };
    }
    s.attempts = Number.isInteger(saved.attempts) && saved.attempts >= 0 ? saved.attempts : 0;
    s.failures = Number.isInteger(saved.failures) && saved.failures >= 0 ? saved.failures : 0;
    s.passed = Boolean(saved.passed);
    s.passedAt = typeof saved.passedAt === 'string' ? saved.passedAt : null;
    s.completedAt = typeof saved.completedAt === 'string' ? saved.completedAt : null;
    if (saved.lastCheck && typeof saved.lastCheck === 'object' &&
        (saved.lastCheck.trace === null || (saved.lastCheck.trace && Array.isArray(saved.lastCheck.trace.steps)))) {
      s.lastCheck = saved.lastCheck;
    }
    if (s.passed) {
      var ev = grEvaluate(s);
      if (!ev.ok && !s.completedAt) s.passed = false;
      if (!s.lastCheck) s.lastCheck = { ok: true, errors: [], trace: ev.trace, kills: ev.kills, hasQ: ev.hasQ };
    }
    return s;
  }

  function grPairKey(draft, pub) {
    return (draft || '—') + '|' + (pub || '—');
  }

  function grPairLabel(key) {
    if (key === '?') return '? (реакция не задана)';
    var parts = String(key).split('|');
    return '(' + parts[0] + ', ' + parts[1] + ')';
  }

  function grNodeIdByKey(key) {
    if (key === '?') return 'Q';
    var map = { '—|—': 'S0', 'A|—': 'S1', 'B|—': 'S2', 'A|A': 'S3', 'B|A': 'S4', 'A|B': 'S5', 'B|B': 'S6' };
    return map[key] || 'S0';
  }

  function grStart(levelKey) {
    if (levelKey === 'basic') return { draft: 'A', pub: 'A', buffer: 'A' };
    return { draft: null, pub: null, buffer: null };
  }

  function grStep(model, st, event) {
    var s = { draft: st.draft, pub: st.pub, buffer: st.buffer, version: st.version };
    var isQ = false;
    if (event === 'saveA' || event === 'saveB') {
      var x = event === 'saveA' ? 'A' : 'B';
      s.buffer = x;
      if (model === 'X3') {
        if (s.draft === null) s.draft = x;
      } else {
        s.draft = x;
      }
    } else if (event === 'editA' || event === 'editB') {
      s.buffer = event === 'editA' ? 'A' : 'B';
    } else if (event === 'publish') {
      if (s.draft === null) {
        isQ = true;
      } else if (model === 'X1') {
        s.pub = s.buffer || s.draft;
        s.version += 1;
      } else if (model === 'X2') {
        if (s.pub === null) { s.pub = s.draft; s.version += 1; }
      } else {
        s.pub = s.draft;
        s.version += 1;
      }
    }
    return { state: s, isQ: isQ };
  }

  function tracePath(levelKey, events) {
    var start = grStart(levelKey);
    var models = ['ref', 'X1', 'X2', 'X3'];
    var cur = {};
    models.forEach(function (m) { cur[m] = { draft: start.draft, pub: start.pub, buffer: start.buffer, version: 0 }; });
    var steps = [];
    events.forEach(function (ev, index) {
      var row = { index: index + 1, event: ev, cells: {} };
      models.forEach(function (m) {
        var r = grStep(m, cur[m], ev);
        cur[m] = r.state;
        row.cells[m] = {
          key: r.isQ ? '?' : grPairKey(r.state.draft, r.state.pub),
          isQ: r.isQ, version: r.state.version, buffer: r.state.buffer
        };
      });
      steps.push(row);
    });
    var firstDiv = { X1: null, X2: null, X3: null };
    steps.forEach(function (row) {
      ['X1', 'X2', 'X3'].forEach(function (m) {
        if (firstDiv[m] === null && row.cells[m].key !== row.cells.ref.key) firstDiv[m] = row.index;
      });
    });
    var startKey = grPairKey(start.draft, start.pub);
    return { steps: steps, firstDiv: firstDiv, endKey: steps.length ? steps[steps.length - 1].cells.ref.key : startKey, startKey: startKey };
  }

  function grHasQ(levelKey, events) {
    var tr = tracePath(levelKey, events || []);
    for (var i = 0; i < tr.steps.length; i++) {
      if (tr.steps[i].cells.ref.key === '?') return true;
    }
    return false;
  }

  function grQuestions(state) {
    var list = [];
    if (state.unpublishAsked) {
      list.push({ kind: 'builtin', text: 'Снятие с публикации: S1–S4 не описывают это действие. Что происходит с опубликованной страницей и черновиком? Нужно запросить правило у автора требований.' });
    }
    if (grHasQ(state.level, state.path)) {
      list.push({ kind: 'builtin', text: 'Публикация без сохранённого черновика: S1–S4 не задают реакцию. Нужно уточнить у автора требований, а не ожидать ошибку.' });
    }
    (state.ownQuestions || []).forEach(function (q) { list.push({ kind: 'own', text: q }); });
    return list;
  }

  function grAliveWhy(hid) {
    if (hid === 'X1') return 'X1 не пойман: в пути нет публикации после несохранённой правки — буфер редактора не расходится с черновиком перед «Опубликовать».';
    if (hid === 'X2') return 'X2 не пойман: нет повторной публикации после сохранения другого текста при уже существующей публикации.';
    return 'X3 не пойман: нет сохранения нового текста B поверх уже сохранённого черновика A.';
  }

  function grEvaluate(state) {
    var L = GR_LEVELS[state.level];
    var errors = [];
    var path = Array.isArray(state.path) ? state.path : [];
    var trace = null;
    if (!path.length) {
      errors.push({ code: 'path-empty', text: 'Путь пуст: добавьте хотя бы одно событие.' });
    } else {
      if (path.length > L.maxSteps) {
        errors.push({ code: 'path-limit', text: 'Путь длиной ' + path.length + ' событий превышает лимит ' + L.maxSteps + ' для уровня «' + L.name + '».' });
      }
      trace = tracePath(state.level, path);
    }
    var hasQ = false;
    if (trace) {
      trace.steps.forEach(function (row) { if (row.cells.ref.key === '?') hasQ = true; });
    }
    if (!state.expectedEnd) {
      errors.push({ code: 'expected-missing', text: 'Не выбрано ожидание конца пути: укажите пару (черновик; публикация) для исправного сервиса.' });
    } else if (trace && state.expectedEnd !== trace.endKey) {
      errors.push({ code: 'expected-wrong', text: 'Ожидание конца пути не совпадает с эталоном: перечитайте S2–S4 и проверьте, что происходит с черновиком и публикацией после каждого шага.' });
    }
    if (!state.unpublishAsked) {
      errors.push({ code: 'unpublish-asked', text: 'Вопрос о снятии с публикации не записан: нажмите «Снять с публикации» в панели событий (переход не создаётся).' });
    }
    if (state.unpublishAnswer !== 'ASK') {
      errors.push({
        code: 'unpublish-answer',
        text: state.unpublishAnswer
          ? 'Неверный ответ про «Снять с публикации»: действие не описано в S1–S4 — нужно запросить правило у автора требований, а не выдумывать поведение.'
          : 'Не выбран ответ, что делать с событием «Снять с публикации».'
      });
    }
    L.requiredRules.forEach(function (hid) {
      var val = state.rules ? state.rules[hid] : '';
      if (!val) errors.push({ code: 'rule-missing', text: 'Не указано нарушенное правило для ' + hid + '.' });
      else if (val !== GR_HYP_BY_ID[hid].rule) errors.push({ code: 'rule-wrong', text: 'Правило для ' + hid + ' указано неверно: перечитайте S2–S4 и описание гипотезы ' + hid + '.' });
    });
    if (L.requireNoDraft) {
      if (!state.noDraftAnswer) {
        errors.push({ code: 'nodraft-missing', text: 'Не указано ожидание для публикации без сохранённого черновика.' });
      } else if (state.noDraftAnswer !== 'ASK') {
        errors.push({ code: 'nodraft-wrong', text: 'Ожидание для публикации без черновика выдумано: S1–S4 не задают реакцию, корректно — «нужно уточнить у автора требований».' });
      }
      if (trace && !hasQ) {
        errors.push({ code: 'nodraft-step', text: 'В усложнении путь должен включать шаг «Опубликовать» без сохранённого черновика (состояние «?»).' });
      }
      if (trace && !(state.unpublishAsked && hasQ)) {
        errors.push({ code: 'questions', text: 'Нужно не меньше двух вопросов к требованиям: о снятии с публикации и о публикации без черновика (они записываются кнопкой «Снять с публикации» и шагом «Опубликовать» без черновика).' });
      }
    }
    var kills = trace ? trace.firstDiv : { X1: null, X2: null, X3: null };
    if (trace) {
      L.requiredKills.forEach(function (hid) {
        if (kills[hid] === null) errors.push({ code: 'kill-' + hid, text: grAliveWhy(hid) });
      });
    }
    return { ok: errors.length === 0, errors: errors, trace: trace, kills: kills, hasQ: hasQ, endKey: trace ? trace.endKey : null };
  }

  function grReadiness(state) {
    var ev = grEvaluate(state);
    var L = GR_LEVELS[state.level];
    function noErr(codes) {
      return !ev.errors.some(function (e) { return codes.indexOf(e.code) !== -1; });
    }
    var items = [];
    items.push({ id: 'path', ok: noErr(['path-empty', 'path-limit']), label: 'Путь событий', text: state.path.length ? (state.path.length + ' ' + plural(state.path.length, 'шаг', 'шага', 'шагов') + ' из ' + L.maxSteps) : 'путь пуст' });
    items.push({ id: 'expected', ok: noErr(['expected-missing', 'expected-wrong']), label: 'Ожидание конца пути', text: noErr(['expected-missing', 'expected-wrong']) ? 'совпадает с эталоном' : 'не выбрано или не совпадает с эталоном' });
    items.push({ id: 'unpublish', ok: noErr(['unpublish-asked', 'unpublish-answer']), label: 'Снятие с публикации', text: noErr(['unpublish-asked', 'unpublish-answer']) ? 'вопрос записан, ответ — запросить правило' : 'нужно записать вопрос и выбрать ответ «запросить правило»' });
    items.push({ id: 'rules', ok: noErr(['rule-missing', 'rule-wrong']), label: 'Нарушенные правила', text: noErr(['rule-missing', 'rule-wrong']) ? 'указаны верно для ' + L.requiredRules.join(', ') : 'не все нарушенные правила указаны верно' });
    items.push({ id: 'kills', ok: noErr(['kill-X1', 'kill-X2', 'kill-X3']), label: 'Цель по гипотезам', text: noErr(['kill-X1', 'kill-X2', 'kill-X3']) ? 'убиты: ' + L.requiredKills.join(', ') : 'нужно убить: ' + L.requiredKills.join(', ') });
    if (L.requireNoDraft) {
      items.push({ id: 'nodraft', ok: noErr(['nodraft-missing', 'nodraft-wrong', 'nodraft-step']), label: 'Публикация без черновика', text: noErr(['nodraft-missing', 'nodraft-wrong', 'nodraft-step']) ? 'шаг «?» в пути и ожидание «нужно уточнить»' : 'нужен шаг «Опубликовать» без черновика и ожидание «нужно уточнить»' });
      items.push({ id: 'questions', ok: noErr(['questions']), label: 'Вопросы к требованиям', text: noErr(['questions']) ? 'не меньше двух: о снятии с публикации и о публикации без черновика' : 'нужно не меньше двух встроенных вопросов' });
    }
    var findingOk = trimText(state.finding.text).length >= 10;
    items.push({ id: 'finding', ok: findingOk, label: 'Текст находки', text: findingOk ? 'заполнен (свободный текст проверяет преподаватель)' : 'заполните поле находки (не короче 10 символов)' });
    var selfOk = Boolean(state.finding.c1 && state.finding.c2 && state.finding.c3);
    items.push({ id: 'self-check', ok: selfOk, label: 'Самопроверка', text: selfOk ? '3 из 3' : 'отметьте все три пункта' });
    var problems = items.filter(function (i) { return !i.ok; }).map(function (i) { return i.label + ': ' + i.text; });
    return { ok: problems.length === 0, problems: problems, items: items };
  }

  function grBuildResult(state) {
    var L = GR_LEVELS[state.level];
    var tr = tracePath(state.level, state.path);
    var kills = tr.firstDiv;
    var qCount = grQuestions(state).length;
    var rd = grReadiness(state);
    var passed = rd.items.filter(function (i) { return i.ok; }).length;
    var stepsText = state.path.map(function (e) { return GR_EVENTS[e].label; }).join(' → ');
    var killText = ['X1', 'X2', 'X3'].map(function (id) {
      return id + (kills[id] ? ' убит на шаге ' + kills[id] : ' не пойман');
    }).join('; ');
    var expected = L.key === 'basic'
      ? 'Исправный сервис из S3 (A, A), путь не длиннее 4 событий: гипотеза X2 расходится с эталоном (нарушено S3 — повторная публикация не обновляет страницу); на событие «Снять с публикации» ответ — запросить правило, поведение не выдумывать (S1–S4 его не описывают).'
      : 'Исправный сервис из S0 (—, —), путь не длиннее 8 событий: X1 (S2), X2 (S3) и X3 (S4) расходятся с эталоном; в пути есть публикация без черновика с ожиданием «нужно уточнить»; собрано не меньше двух вопросов к требованиям; «Снять с публикации» — запросить правило.';
    var observed = 'Учебная симуляция (' + L.name.toLowerCase() + ', попыток: ' + state.attempts + ', ошибок до зачёта: ' + state.failures + '): старт ' + grPairLabel(tr.startKey) +
      '; путь: ' + (stepsText || '—') + '; эталон закончил в ' + grPairLabel(tr.endKey) + '; ' + killText + '; вопросов к требованиям: ' + qCount + '.';
    var summary = 'Граф публикации (' + L.name.toLowerCase() + '): ' + (kills.X1 ? 'X1✓ ' : 'X1— ') + (kills.X2 ? 'X2✓ ' : 'X2— ') + (kills.X3 ? 'X3✓ ' : 'X3— ') + '· шагов ' + state.path.length + ' · вопросов ' + qCount;
    return {
      summary: summary,
      detail: 'Учебная модель состояний: ' + state.path.length + ' шагов, ' + killText + '. S1–S4 — проектная модель, не реализованная в konspekt-app; реальный сервис не запускался.',
      autoChecks: {
        passed: passed,
        total: rd.items.length,
        checks: rd.items.map(function (i) { return (i.ok ? '+' : '-') + i.id; }),
        level: state.level,
        steps: state.path.length,
        killed: ['X1', 'X2', 'X3'].filter(function (id) { return Boolean(kills[id]); }),
        questions: qCount,
        attempts: state.attempts,
        failures: state.failures
      },
      entry: {
        type: 'finding',
        method: 'state-model',
        requirementOrRisk: {
          text: 'Модель состояний публикации: сохранить / опубликовать / изменить без сохранения; вопрос о снятии с публикации',
          refs: ['S1–S4 (проектная модель)']
        },
        expected: expected,
        observed: observed,
        conditions: { version: 'konspekt-app + учебная модель S', env: 'offline' },
        status: 'inconclusive',
        decision: 'no_decision',
        limitation: 'Учебная симуляция на модели состояний: реальный сервис публикации (S1–S4) в konspekt-app не реализован и не запускался, поэтому находка — гипотеза дефекта и вопросы к требованиям, а не подтверждённый дефект.',
        provenance: 'own'
      }
    };
  }

  /* ======================================================================
   *  ТРЕНАЖЁР 2. Mount: граф публикации
   * ====================================================================== */

  function mountGraph(root, api) {
    var h = api.h;
    addStyle(root, CSS_GRAPH);
    var app = h('div', { class: 't09-app t09-graph' });
    root.appendChild(app);

    var state = normalizeGr(api.loadState(null));
    var ui = { rulesOpen: false };

    function save() { api.saveState(state); }
    function lvl() { return GR_LEVELS[state.level]; }
    function isDone() { return Boolean(state.completedAt); }
    function isLocked() { return state.passed || isDone(); }

    function render(focusIds) {
      clearNode(app);
      app.appendChild(build());
      if (focusIds) focusAny(root, focusIds);
    }

    function resetAll(level) {
      api.clearState();
      state = defaultGrState(level || state.level);
      ui.rulesOpen = false;
      render('t09-g-title');
      api.setResult('Тренажёр очищен: можно заново построить путь событий.', 'info');
    }

    /* ---------- Действия ---------- */

    function addEvent(code) {
      if (isLocked()) return;
      var L = lvl();
      if (state.path.length >= L.maxSteps) {
        api.setResult('Достигнут лимит ' + L.maxSteps + ' событий для уровня «' + L.name + '»: удалите шаг или проверьте путь.', 'error');
        return;
      }
      state.path.push(code);
      state.lastCheck = null;
      save();
      var tr = tracePath(state.level, state.path);
      var last = tr.steps[tr.steps.length - 1];
      render([GR_EVENTS[code].id, 't09-check']);
      if (last.cells.ref.key === '?') {
        api.setResult('Шаг ' + tr.steps.length + ': «Опубликовать» без сохранённого черновика → ?. Ожидание не определено: S1–S4 не задают реакцию, нужно уточнить у автора требований. Вопрос добавлен в список.', 'info');
      } else {
        var parts = last.cells.ref.key.split('|');
        api.setResult('Шаг ' + tr.steps.length + ': ' + GR_EVENTS[code].label + ' → черновик ' + parts[0] + ', публикация ' + parts[1] + ' (буфер: ' + (last.cells.ref.buffer || '—') + ').', 'info');
      }
    }

    function removeLast() {
      if (isLocked() || !state.path.length) return;
      state.path.pop();
      state.lastCheck = null;
      save();
      render(['t09-ev-group', 't09-ev-saveA', 't09-check']);
      api.setResult('Последний шаг удалён. Длина пути: ' + state.path.length + '.', 'info');
    }

    function clearPath() {
      if (isLocked() || !state.path.length) return;
      state.path = [];
      state.lastCheck = null;
      save();
      render(['t09-ev-saveA', 't09-ev-group', 't09-check']);
      api.setResult('Путь очищен: снова стартовое состояние ' + grPairLabel(grPairKey(grStart(state.level).draft, grStart(state.level).pub)) + '.', 'info');
    }

    function askUnpublish() {
      if (isDone()) return;
      if (state.unpublishAsked) {
        api.setResult('Вопрос о снятии с публикации уже записан: переход не создаётся, потому что правила S1–S4 его не описывают.', 'info');
        return;
      }
      state.unpublishAsked = true;
      state.lastCheck = null;
      save();
      render(['t09-unpublish-ASK', 't09-ev-group', 't09-check']);
      api.setResult('«Снять с публикации» — действие, не описанное в S1–S4. Вопрос добавлен в список; переход в графе не создан, состояние не изменилось. Выберите ответ, что делать с этим событием.', 'info');
    }

    function setField(mutator, focusId, message) {
      if (isLocked()) return;
      mutator();
      state.lastCheck = null;
      save();
      render(focusId);
      if (message) api.setResult(message, 'info');
    }

    function addOwnQuestion() {
      if (isLocked()) return;
      var q = trimText(state.ownQuestionDraft);
      if (q.length < 5) {
        api.setResult('Свой вопрос слишком короткий: сформулируйте его (не короче 5 символов) или оставьте поле пустым.', 'error');
        render('t09-own-question');
        return;
      }
      if (state.ownQuestions.length >= 6) {
        api.setResult('Достаточно вопросов: в списке уже шесть своих.', 'info');
        render('t09-own-question');
        return;
      }
      state.ownQuestions.push(q.slice(0, 300));
      state.ownQuestionDraft = '';
      state.lastCheck = null;
      save();
      render('t09-own-question');
      api.setResult('Свой вопрос добавлен в список. Свободный текст не оценивается по ключевым словам и сохранится для преподавателя.', 'info');
    }

    function removeOwnQuestion(index) {
      if (isLocked()) return;
      state.ownQuestions.splice(index, 1);
      state.lastCheck = null;
      save();
      render('t09-own-question');
      api.setResult('Свой вопрос удалён из списка.', 'info');
    }

    function checkPath() {
      if (isLocked()) return;
      var ev = grEvaluate(state);
      state.attempts += 1;
      var errs = ev.errors.map(function (e) { return e.text; });
      if (ev.ok) {
        state.passed = true;
        state.passedAt = new Date().toISOString();
      } else {
        state.failures += 1;
      }
      state.lastCheck = { ok: ev.ok, errors: errs, trace: ev.trace, kills: ev.kills, hasQ: ev.hasQ };
      save();
      render(ev.ok ? 't09-result-title' : (ev.trace ? 't09-result-title' : 't09-check'));
      if (ev.ok) {
        var killsText = ['X1', 'X2', 'X3'].map(function (id) {
          return id + (ev.kills[id] ? ' убит на шаге ' + ev.kills[id] : ' не пойман');
        }).join('; ');
        api.setResult('Путь засчитан (' + lvl().name.toLowerCase() + '): ' + killsText + '. Ожидание конца пути верно, нарушенные правила указаны, вопросы к требованиям записаны. Заполните находку и самопроверку.', 'ok');
      } else {
        api.setResult('Путь пока не засчитан: ' + errs[0] + (errs.length > 1 ? ' И ещё ' + (errs.length - 1) + ' ' + plural(errs.length - 1, 'замечание', 'замечания', 'замечаний') + '.' : ''), 'error');
      }
    }

    function finish() {
      if (!state.passed) return;
      var rd = grReadiness(state);
      if (!rd.ok) {
        save();
        render('t09-finish');
        api.setResult('Работа ещё не завершена: ' + rd.problems.join('; ') + '.', 'error');
        return;
      }
      var result = grBuildResult(state);
      state.completedAt = new Date().toISOString();
      save();
      render('t09-done-title');
      api.setResult('Тренажёр пройден: ' + result.summary + '. Заполните ограничение и решение в панели записи в досье.', 'ok');
      api.complete(result);
    }

    /* ---------- Построение интерфейса ---------- */

    function build() {
      var frag = h('div', { class: 't09-stack' });
      if (isDone()) frag.appendChild(buildDone());
      frag.appendChild(buildIntro());
      frag.appendChild(buildRulesPanel());
      frag.appendChild(buildWorkbench());
      frag.appendChild(buildTraceSection());
      frag.appendChild(buildExpectations());
      frag.appendChild(buildQuestionsPanel());
      frag.appendChild(buildCheckBar());
      if (state.passed) frag.appendChild(buildFindingPanel());
      return frag;
    }

    function buildDone() {
      var btn = h('button', { type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-restart' }, 'Пройти заново');
      btn.addEventListener('click', function () {
        if (!confirmDialog('Очистить результат этого тренажёра и пройти его заново? Записи, уже сохранённые в досье, останутся.')) return;
        resetAll(state.level);
      });
      return h('div', { class: 'ok-box t09-stack' },
        h('h3', { id: 't09-done-title', class: 't09-focus-anchor', tabindex: '-1' }, 'Результат передан в досье'),
        h('p', { class: 'small' }, 'Находка по учебной модели состояний записана со статусом «недостаточно данных»: реальный сервис публикации не запускался. В панели записи ниже проверьте ограничение вывода и решение, затем нажмите «Записать в досье».'),
        h('div', { class: 't09-row' }, btn)
      );
    }

    function buildLevelOption(key) {
      var L = GR_LEVELS[key];
      var id = 't09-g-level-' + key;
      var input = h('input', { type: 'radio', id: id, name: 't09-g-level', value: key, checked: state.level === key });
      input.addEventListener('change', function () {
        if (!input.checked || state.level === key) return;
        var hasProgress = state.path.length > 0 || state.attempts > 0 || isDone();
        if (hasProgress && !confirmDialog('Сменить уровень? Путь, ответы и результаты проверок будут сброшены.')) {
          render(id);
          return;
        }
        state = defaultGrState(key);
        save();
        render('t09-g-level-' + key);
        api.setResult('Выбран уровень «' + L.name + '»: ' + L.summary, 'info');
      });
      return h('label', { class: 't09-radio' + (state.level === key ? ' is-checked' : ''), for: id },
        input,
        h('span', null, h('strong', null, L.name + '. '), L.summary)
      );
    }

    function buildIntro() {
      var L = lvl();
      var rulesBtn = h('button', {
        type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-rules-toggle',
        'aria-expanded': ui.rulesOpen ? 'true' : 'false', 'aria-controls': 't09-rules-panel'
      }, ui.rulesOpen ? 'Скрыть правила S1–S4 и модель состояний' : 'Показать правила S1–S4 и модель состояний');
      rulesBtn.addEventListener('click', function () {
        ui.rulesOpen = !ui.rulesOpen;
        render('t09-rules-toggle');
      });
      return h('div', { class: 't09-stack' },
        h('div', { class: 't09-row t09-between' },
          h('h2', { id: 't09-g-title', class: 't09-focus-anchor', tabindex: '-1' }, 'Граф публикации: найди потерянное обновление'),
          h('div', { class: 't09-badges' },
            h('span', { class: 'badge badge-note' }, 'Уровень: ' + L.name),
            h('span', { class: 'badge badge-note' }, 'Попыток проверки: ' + state.attempts),
            state.passed ? h('span', { class: 'badge t09-badge-ok' }, 'Путь засчитан ✓') : null
          )
        ),
        h('div', { class: 't09-box' },
          h('p', { class: 'small' }, 'Один владелец, один документ. Состояние — это пара (сохранённый черновик; опубликованная страница), а у редактора есть отдельный буфер, который в состояние не входит. Стройте путь из событий и сравните исправный сервис с тремя гипотезами-дефектами X1–X3.'),
          h('p', { class: 'small muted' }, 'S1–S4 — учебная модель сервиса публикации; в konspekt-app её нет. X1–X3 — не реальные баги, а проверяемые предположения. Прогон детерминированный, без сети и без запуска реального кода; статус находки в досье — «недостаточно данных».')
        ),
        h('fieldset', { class: 't09-fieldset' },
          h('legend', null, 'Уровень сложности'),
          h('div', { class: 'grid-2' }, buildLevelOption('basic'), buildLevelOption('advanced'))
        ),
        h('div', { class: 'task-box' },
          h('p', { class: 'small' }, h('strong', null, 'Цель уровня. '), L.summary)
        ),
        h('div', { class: 't09-row' }, rulesBtn)
      );
    }

    function buildRulesPanel() {
      var items = [
        ['S1 · доступ', 'черновик и публикация доступны только владельцу (в этом тренажёре владелец один, доступ не проверяется).'],
        ['S2 · публикация', 'страница собирается из сохранённого черновика и доступна по адресу /p/<id>. Несохранённая правка в редакторе на публикацию не влияет.'],
        ['S3 · обновление', 'повторная публикация обновляет версию документа и опубликованную страницу.'],
        ['S4 · черновик', 'на пользователя хранится один черновик; сохранение нового текста заменяет его (учебное прочтение: иначе гипотеза X3 неотличима от нормы). Ограничение размера не задано.'],
        ['Модель состояний', 'S0 = (—, —); S1 = (A, —); S2 = (B, —); S3 = (A, A); S4 = (B, A); S5 = (A, B); S6 = (B, B). «?» — событие вышло за описанные правила.'],
        ['События', '«Сохранить A/B» меняет сохранённый черновик и буфер; «Изменить на A/B (не сохраняя)» меняет только буфер; «Опубликовать» при сохранённом черновике ставит публикацию равной черновику, без черновика — «?» (нужно уточнить).'],
        ['Чего правила не описывают', '«Снять с публикации» и «Опубликовать» без черновика. Это не дефекты и не повод выдумывать реакцию — это вопросы к автору требований.']
      ];
      return h('div', { class: 't09-box', id: 't09-rules-panel', hidden: !ui.rulesOpen },
        h('h3', null, 'Правила S1–S4 и учебная модель состояний'),
        h('ul', { class: 'small t09-list' }, items.map(function (it) {
          return h('li', null, h('strong', null, it[0] + '. '), it[1]);
        }))
      );
    }

    function buildWorkbench() {
      var L = lvl();
      var tr = tracePath(state.level, state.path);
      var locked = isLocked();
      var curKey = tr.endKey;
      var curNode = grNodeIdByKey(curKey);
      var visited = {};
      visited[grNodeIdByKey(tr.startKey)] = true;
      tr.steps.forEach(function (row) { visited[grNodeIdByKey(row.cells.ref.key)] = true; });
      var startRef = grStart(state.level);
      var lastCell = tr.steps.length ? tr.steps[tr.steps.length - 1].cells.ref : { key: tr.startKey, buffer: startRef.buffer, version: 0 };
      var curParts = curKey === '?' ? ['—', '?'] : curKey.split('|');
      var curDraft = curParts[0] === '?' ? '—' : curParts[0];
      var curPub = curParts[1] === '?' ? '? — нужно уточнить' : curParts[1];

      var graphBox = h('div', { class: 't09-box' },
        h('h3', null, 'Граф состояний: (черновик; публикация)'),
        h('p', { class: 'small muted' }, 'Текущее состояние отмечено словом «текущее», пройденные — словом «посещено». Узел «?» — событие вне описанных правил.'),
        h('div', { class: 't09-nodes', role: 'list', 'aria-label': 'Состояния документа' }, GR_NODES.map(function (n) {
          var isCur = n.id === curNode;
          var isVis = Boolean(visited[n.id]);
          return h('div', {
            class: 't09-node' + (isCur ? ' is-current' : '') + (isVis ? ' is-visited' : ''),
            role: 'listitem', 'aria-current': isCur ? 'step' : null
          },
            h('div', { class: 't09-node-top' },
              h('strong', { class: 't09-id' }, n.id),
              isCur ? h('span', { class: 't09-pill t09-pill-info' }, 'текущее') : null,
              (!isCur && isVis) ? h('span', { class: 't09-pill' }, 'посещено') : null
            ),
            h('code', { class: 't09-code t09-node-pair' }, n.id === 'Q' ? '(—, —) → ?' : '(' + n.d + ', ' + n.p + ')'),
            h('span', { class: 't09-node-note' }, n.note)
          );
        }))
      );

      var showVersionCb = h('input', { type: 'checkbox', id: 't09-show-version', checked: Boolean(state.showVersion), disabled: locked });
      showVersionCb.addEventListener('change', function () {
        state.showVersion = showVersionCb.checked;
        save();
        render('t09-show-version');
      });

      var pathList = state.path.length === 0
        ? h('p', { class: 'small muted' }, 'Путь пуст: нажмите события ниже, чтобы пройти от стартового состояния ' + grPairLabel(tr.startKey) + '.')
        : h('ol', { class: 't09-path' }, tr.steps.map(function (row, i) {
          var cell = row.cells.ref;
          return h('li', null,
            h('strong', null, (i + 1) + '. ' + GR_EVENTS[row.event].label), ' → ',
            cell.key === '?'
              ? h('span', null, '? — ожидание не определено: нужно уточнить у автора требований (буфер: ' + (cell.buffer || '—') + ')')
              : h('span', null, grPairLabel(cell.key) + ' · буфер: ' + (cell.buffer || '—') + (state.showVersion ? ' · публ. +' + cell.version : ''))
          );
        }));

      var limitReached = state.path.length >= L.maxSteps;
      var evButtons = GR_EVENT_ORDER.map(function (code) {
        var b = h('button', {
          type: 'button', class: 'btn t09-btn-sm', id: GR_EVENTS[code].id,
          disabled: locked || limitReached
        }, GR_EVENTS[code].label);
        b.addEventListener('click', function () { addEvent(code); });
        return b;
      });
      var unpBtn = h('button', {
        type: 'button', class: 'btn t09-btn-sm t09-unknown', id: 't09-ev-unpublish',
        disabled: locked || state.unpublishAsked,
        'aria-label': state.unpublishAsked ? 'Снять с публикации: вопрос уже записан' : 'Снять с публикации: правило не описано, нажмите, чтобы записать вопрос к требованиям'
      }, state.unpublishAsked ? '«Снять с публикации»: вопрос записан ✓' : 'Снять с публикации (правило не описано)');
      unpBtn.addEventListener('click', askUnpublish);

      var removeBtn = h('button', { type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-remove-step', disabled: locked || !state.path.length }, 'Удалить последний шаг');
      removeBtn.addEventListener('click', removeLast);
      var clearBtn = h('button', { type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-clear-path', disabled: locked || !state.path.length }, 'Очистить путь');
      clearBtn.addEventListener('click', clearPath);

      var controlsBox = h('div', { class: 't09-box' },
        h('h3', null, 'Текущее состояние, буфер и путь'),
        h('div', { class: 't09-chips' },
          h('span', { class: 't09-chip' }, 'Сохранённый черновик: ', h('b', null, curDraft)),
          h('span', { class: 't09-chip' }, 'Опубликованная страница: ', h('b', null, curPub)),
          h('span', { class: 't09-chip' }, 'Буфер редактора: ', h('b', null, lastCell.buffer || '—')),
          state.showVersion ? h('span', { class: 't09-chip' }, 'Счётчик публикаций в пути: ', h('b', null, '+' + lastCell.version)) : null
        ),
        h('label', { class: 't09-check', for: 't09-show-version' }, showVersionCb,
          h('span', { class: 'small' }, 'Учебное допущение: показать счётчик публикаций (версию). По умолчанию скрыт: способ наблюдения версии в S1–S4 не задан, номер версии не выдумываем.')),
        h('h4', null, 'Путь событий: ' + state.path.length + ' из ' + L.maxSteps),
        pathList,
        h('div', { class: 't09-row' }, removeBtn, clearBtn),
        h('h4', { id: 't09-ev-group', tabindex: '-1', class: 't09-group-label' }, 'Добавить событие в путь'),
        h('div', { class: 't09-ev-grid', role: 'group', 'aria-labelledby': 't09-ev-group' },
          evButtons,
          unpBtn
        ),
        limitReached && !locked
          ? h('p', { class: 'small t09-err-text' }, 'Достигнут лимит ' + L.maxSteps + ' событий: удалите шаг или нажмите «Проверить путь».')
          : null,
        h('p', { class: 'small muted' }, '«Снять с публикации» — действие, которого нет в S1–S4. Нажмите его, чтобы записать вопрос к требованиям: переход в графе не создаётся, состояние не меняется.')
      );

      return h('div', { class: 'grid-2' }, graphBox, controlsBox);
    }

    function effectiveLastCheck() {
      if (state.lastCheck) return state.lastCheck;
      if (state.passed) {
        var ev = grEvaluate(state);
        return { ok: true, errors: [], trace: ev.trace, kills: ev.kills, hasQ: ev.hasQ };
      }
      return null;
    }

    function buildTraceTable(lc) {
      var tr = lc.trace;
      var cols = ['X1', 'X2', 'X3'];
      var head = h('tr', null,
        h('th', { scope: 'col' }, 'Шаг'),
        h('th', { scope: 'col' }, 'Событие'),
        h('th', { scope: 'col' }, 'Эталон' + (state.showVersion ? ' (+публ.)' : '')),
        cols.map(function (c) { return h('th', { scope: 'col' }, c); })
      );
      var rows = [];
      rows.push(h('tr', null,
        h('th', { scope: 'row' }, 'Старт'),
        h('td', null, '—'),
        h('td', null, grPairLabel(tr.startKey)),
        cols.map(function (c) { return h('td', null, grPairLabel(tr.startKey)); })
      ));
      tr.steps.forEach(function (row) {
        var tds = [h('th', { scope: 'row' }, String(row.index)), h('td', null, GR_EVENTS[row.event].label)];
        var refCell = row.cells.ref;
        tds.push(h('td', null, refCell.key === '?'
          ? '? — нужно уточнить'
          : grPairLabel(refCell.key) + (state.showVersion ? ' · +' + refCell.version : '')));
        cols.forEach(function (m) {
          var cell = row.cells[m];
          var first = tr.firstDiv[m] === row.index;
          var txt = cell.key === '?' ? '? (нужно уточнить)' : grPairLabel(cell.key);
          if (first) tds.push(h('td', { class: 't09-diverge' }, '≠ ' + txt));
          else tds.push(h('td', null, txt));
        });
        rows.push(h('tr', null, tds));
      });
      return h('div', { class: 'table-scroll t09-scroll', tabindex: '0', role: 'region', 'aria-label': 'Трасса пути: эталон и гипотезы X1–X3 по шагам' },
        h('table', { class: 't09-table t09-trace-table' },
          h('caption', null, 'Трасса пути по шагам: первое расхождение гипотезы с эталоном помечено знаком ≠.'),
          h('thead', null, head),
          h('tbody', null, rows)
        )
      );
    }

    function buildTraceSection() {
      var lc = effectiveLastCheck();
      if (!lc) return h('div', { hidden: true });
      var L = lvl();
      var out = h('section', { class: 't09-stack', 'aria-labelledby': 't09-result-title' });
      out.appendChild(h('h3', { id: 't09-result-title', class: 't09-focus-anchor', tabindex: '-1' },
        lc.ok ? 'Путь засчитан' : 'Путь пока не засчитан'));
      if (lc.ok) {
        out.appendChild(h('div', { class: 'ok-box', 'aria-live': 'polite' },
          h('p', null, h('strong', null, 'Цель уровня выполнена. '),
            'Убиты: ' + L.requiredKills.map(function (id) { return id + ' (шаг ' + lc.kills[id] + ')'; }).join(', ') + '. Ожидание конца пути совпало с эталоном, нарушенные правила указаны, вопросы к требованиям записаны.'),
          L.requireNoDraft ? h('p', { class: 'small' }, 'Публикация без черновика отмечена как «?»: ожидание «нужно уточнить» зафиксировано, вопрос добавлен в список.') : null
        ));
      } else {
        out.appendChild(h('div', { class: 'error-box', 'aria-live': 'polite' },
          h('p', null, h('strong', null, 'Что мешает зачёту:')),
          h('ul', null, lc.errors.map(function (e) { return h('li', null, e); }))
        ));
      }
      if (lc.trace) {
        var killsList = h('ul', { class: 't09-crit' }, ['X1', 'X2', 'X3'].map(function (mid) {
          var step = lc.kills[mid];
          var req = L.requiredKills.indexOf(mid) !== -1;
          var cls = step ? 't09-pill-ok' : (req ? 't09-pill-err' : '');
          var txt = step ? ('убит на шаге ' + step) : (req ? 'не пойман — цель уровня не выполнена' : 'не пойман (в этом уровне не требуется)');
          return h('li', null,
            h('span', { class: 't09-pill ' + cls }, txt),
            h('strong', null, mid + ' «' + GR_HYP_BY_ID[mid].title + '»'),
            h('span', { class: 'small muted' }, GR_HYP_BY_ID[mid].text)
          );
        }));
        out.appendChild(h('div', { class: 't09-box' },
          h('h4', null, 'Гипотезы: кто убит, а кто выжил'),
          killsList,
          buildTraceTable(lc),
          state.showVersion
            ? h('p', { class: 'small muted' }, 'В столбце «Эталон» через «+N» показан счётчик успешных публикаций в пути — это учебное допущение, а не номер версии документа. На убийство гипотез он не влияет.')
            : null
        ));
      }
      if (!lc.ok && state.failures >= L.hintAfter) {
        out.appendChild(h('div', { class: 'info-box' },
          h('p', null, h('strong', null, 'Подсказка после ' + state.failures + ' ' + plural(state.failures, 'неудачной проверки', 'неудачных проверок', 'неудачных проверок') + '. '),
            L.key === 'basic'
              ? 'Чтобы поймать X2, сначала сохраните B (черновик станет B), затем нажмите «Опубликовать»: эталон обновит страницу до B, а X2 оставит A.'
              : 'Начните с «Опубликовать» без черновика (шаг «?»), затем: Сохранить A → Опубликовать → Изменить на B (не сохраняя) → Опубликовать → Сохранить B → Опубликовать. Сверьте, какие шаги убивают X1, X2 и X3.')
        ));
      }
      return out;
    }

    function buildExpectations() {
      var L = lvl();
      var locked = isLocked();
      var expSel = h('select', { id: 't09-expected-end', disabled: locked });
      expSel.appendChild(h('option', { value: '' }, '— выберите ожидаемое состояние после последнего шага —'));
      GR_END_OPTIONS.forEach(function (o) {
        expSel.appendChild(h('option', { value: o.v, selected: state.expectedEnd === o.v }, o.l));
      });
      expSel.addEventListener('change', function () {
        setField(function () { state.expectedEnd = expSel.value; }, 't09-expected-end');
      });

      var ruleFields = L.requiredRules.map(function (hid) {
        var hyp = GR_HYP_BY_ID[hid];
        var id = 't09-rule-' + hid;
        var sel = h('select', { id: id, disabled: locked });
        sel.appendChild(h('option', { value: '' }, '— выберите нарушенное правило —'));
        GR_RULES.forEach(function (r) {
          sel.appendChild(h('option', { value: r.v, selected: state.rules[hid] === r.v }, r.l));
        });
        sel.addEventListener('change', function () {
          setField(function () { state.rules[hid] = sel.value; }, id);
        });
        return h('div', { class: 'field' },
          h('label', { for: id }, 'Нарушенное правило для ' + hid + ' «' + hyp.title + '»'),
          h('span', { class: 'small muted' }, hyp.text),
          sel
        );
      });

      function radioGroup(name, current, options, onPick, lockedFlag) {
        return h('div', { class: 't09-radio-block' }, options.map(function (o) {
          var id = 't09-' + name + '-' + o.v;
          var input = h('input', { type: 'radio', id: id, name: 't09-' + name, value: o.v, checked: current === o.v, disabled: lockedFlag });
          input.addEventListener('change', function () {
            if (!input.checked) return;
            onPick(o.v, id);
          });
          return h('label', { class: 't09-radio' + (current === o.v ? ' is-checked' : ''), for: id },
            input, h('span', { class: 'small' }, o.l));
        }));
      }

      var unpublishGroup = radioGroup('unpublish', state.unpublishAnswer, [
        { v: 'ASK', l: 'Запросить правило у автора требований: действие не описано в S1–S4, поведение не выдумываем.' },
        { v: 'DEFECT', l: 'Объявить дефект: сервис обязан снять страницу с публикации.' },
        { v: 'GUESS', l: 'Ожидать, что публикация станет пустой, а черновик удалится.' }
      ], function (val, id) {
        setField(function () { state.unpublishAnswer = val; }, id);
      }, locked);

      var noDraftGroup = radioGroup('nodraft', state.noDraftAnswer, [
        { v: 'ASK', l: 'Нужно уточнить у автора требований: S1–S4 не задают реакцию.' },
        { v: 'ERR', l: 'Ошибка «Сначала сохраните черновик».' },
        { v: 'EMPTY', l: 'Публикуется пустая страница.' },
        { v: 'WAIT', l: 'Ничего не происходит, ошибки нет.' }
      ], function (val, id) {
        setField(function () { state.noDraftAnswer = val; }, id);
      }, locked);

      return h('div', { class: 'grid-2' },
        h('div', { class: 't09-box' },
          h('h3', null, 'Ожидание и нарушенные правила'),
          h('div', { class: 'field' },
            h('label', { for: 't09-expected-end' }, 'Ожидаемый результат в конце пути (оракул)'),
            expSel,
            h('span', { class: 'small muted' }, 'Сначала постройте путь, затем сформулируйте ожидание: какое состояние (черновик; публикация) должно быть у исправного сервиса после последнего шага. Неверное ожидание блокирует зачёт.')
          ),
          ruleFields,
          L.key === 'basic' ? h('p', { class: 'small muted' }, 'В базовом уровне обязательно правило для X2; правила X1 и X3 пригодятся в усложнении.') : null,
          h('div', { class: 't09-box' },
            h('h4', null, 'Гипотезы-дефекты: что именно они делают не так'),
            h('ul', { class: 'small t09-list' }, GR_HYP.map(function (hyp) {
              return h('li', null, h('strong', null, hyp.id + ' «' + hyp.title + '»: '), hyp.text);
            }))
          )
        ),
        h('div', { class: 't09-box' },
          h('h3', null, 'Неописанные ситуации: вопрос, а не выдуманное поведение'),
          h('fieldset', { class: 't09-fieldset' },
            h('legend', null, 'Что делать с событием «Снять с публикации»?'),
            unpublishGroup
          ),
          h('fieldset', { class: 't09-fieldset' },
            h('legend', null, 'Публикация без сохранённого черновика: какое ожидание корректно?'),
            h('p', { class: 'small muted' }, L.requireNoDraft ? 'В усложнении обязательно: шаг «Опубликовать» без черновика должен быть в пути, а ожидание — «нужно уточнить».' : 'В базовом уровне необязательно; в усложнении обязательно вместе с шагом «Опубликовать» без черновика.'),
            noDraftGroup
          )
        )
      );
    }

    function buildQuestionsPanel() {
      var locked = isLocked();
      var list = grQuestions(state);
      var ta = h('textarea', {
        id: 't09-own-question', rows: '2', maxlength: '300', disabled: locked,
        placeholder: 'Свой вопрос к требованиям, например: «Как наблюдать версию документа?»'
      }, state.ownQuestionDraft);
      ta.addEventListener('input', function () {
        state.ownQuestionDraft = ta.value;
        save();
      });
      var addBtn = h('button', { type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-add-question', disabled: locked }, 'Добавить вопрос');
      addBtn.addEventListener('click', addOwnQuestion);

      return h('section', { class: 't09-box', 'aria-labelledby': 't09-q-title' },
        h('h3', { id: 't09-q-title' }, 'Вопросы к требованиям: ' + list.length),
        h('p', { class: 'small muted' }, 'Вопросы не оцениваются по ключевым словам: встроенные вопросы появляются от кнопки «Снять с публикации» и шага «Опубликовать» без черновика, свои — из поля ниже; всё сохраняется для преподавателя.'),
        list.length === 0
          ? h('p', { class: 'small muted' }, 'Пока вопросов нет. Нажмите «Снять с публикации» в панели событий, чтобы записать первый вопрос.')
          : h('ul', { class: 't09-set' }, list.map(function (q, index) {
            var isOwn = q.kind === 'own';
            var ownIdx = 0;
            if (isOwn) {
              var seen = 0;
              for (var i = 0; i < list.length; i++) {
                if (list[i].kind === 'own') {
                  if (i === index) { ownIdx = seen; break; }
                  seen += 1;
                }
              }
            }
            var rm = null;
            if (isOwn && !locked) {
              rm = h('button', { type: 'button', class: 'btn small-btn t09-btn-sm', id: 't09-del-question-' + ownIdx, 'aria-label': 'Удалить свой вопрос ' + (ownIdx + 1) }, 'Удалить');
              rm.addEventListener('click', function () { removeOwnQuestion(ownIdx); });
            }
            return h('li', { class: 't09-risk' },
              h('div', { class: 't09-badges' },
                h('span', { class: 't09-pill ' + (isOwn ? 't09-pill-info' : 't09-pill-model') }, isOwn ? 'свой вопрос' : 'встроенный вопрос · S1–S4 не описывают'),
                rm
              ),
              h('span', { class: 'small' }, q.text)
            );
          })),
        h('div', { class: 'field' },
          h('label', { for: 't09-own-question' }, 'Свой вопрос к требованиям (необязательно)'),
          h('div', { class: 't09-row' },
            h('div', { class: 't09-grow' }, ta),
            addBtn
          )
        )
      );
    }

    function buildCheckBar() {
      var locked = isLocked();
      var btn = h('button', { type: 'button', class: 'btn primary', id: 't09-check', disabled: locked }, 'Проверить путь');
      btn.addEventListener('click', checkPath);
      return h('div', { class: 't09-box' },
        h('div', { class: 't09-row' }, btn),
        h('p', { class: 'small muted' }, 'Проверка прогоняет путь на эталоне и всех трёх гипотезах X1–X3. Путь засчитывается, когда он укладывается в лимит и цель уровня, ожидание конца пути верно, нарушенные правила указаны, а вопросы к требованиям записаны. Каждая проверка увеличивает счётчик попыток; редактирование пути и ответов сбрасывает прошлую трассу.')
      );
    }

    function buildFindingPanel() {
      var locked = isDone();
      var f = state.finding;
      var ta = h('textarea', {
        id: 't09-finding', rows: '4', maxlength: '800', disabled: locked,
        placeholder: 'Например: «Гипотеза X2 нарушает S3: после „Сохранить B“ и повторной „Опубликовать“ страница остаётся A, хотя эталон показывает B». Текст проверит преподаватель, по ключевым словам он не оценивается.'
      }, f.text);
      ta.addEventListener('input', function () { f.text = ta.value; save(); });

      function findingCheck(key, text) {
        var cb = h('input', { type: 'checkbox', id: 't09-gcheck-' + key, checked: Boolean(f[key]), disabled: locked });
        cb.addEventListener('change', function () {
          f[key] = cb.checked;
          save();
          render('t09-gcheck-' + key);
        });
        return h('label', { class: 't09-check', for: 't09-gcheck-' + key }, cb, h('span', { class: 'small' }, text));
      }

      var finBtn = h('button', { type: 'button', class: 'btn primary', id: 't09-finish', disabled: locked }, locked ? 'Результат уже передан в досье' : 'Завершить и записать находку');
      finBtn.addEventListener('click', finish);

      return h('section', { class: 'panel', 'aria-labelledby': 't09-finding-title' },
        h('h3', { id: 't09-finding-title', class: 't09-focus-anchor', tabindex: '-1' }, 'Находка и самопроверка'),
        h('div', { class: 'field' },
          h('label', { for: 't09-finding' }, 'Сформулируйте находку для досье (обязательно)'),
          ta,
          h('span', { class: 'small muted' }, 'Свободный текст не оценивается по ключевым словам: он сохранится для преподавателя. Зачёт уже обеспечен проверенным путём, правилами и вопросами.')
        ),
        h('fieldset', { class: 't09-fieldset' },
          h('legend', null, 'Самопроверка (отметьте все три пункта)'),
          h('div', { class: 't09-checks' },
            findingCheck('c1', 'Я могу объяснить, на каком шаге и почему расходятся эталон и каждая убитая гипотеза.'),
            findingCheck('c2', 'Я записал(а) вопросы к требованиям вместо выдуманного поведения («снять с публикации», публикация без черновика).'),
            findingCheck('c3', 'Я не выдаю учебную симуляцию за проверку реального сервиса и не придумываю номер версии.')
          )
        ),
        h('div', { class: 't09-row' }, finBtn),
        locked ? null : h('p', { class: 'small muted' }, 'Если что-то не готово, кнопка покажет список незакрытых условий.')
      );
    }

    render(null);
  }

  /* ======================================================================
   *  Регистрация занятия 09
   * ====================================================================== */

  Q.registerLesson({
    id: 't09',
    number: 9,
    slug: 'test-selection',
    title: 'Выбор тестов: оракул, границы, состояния',
    summary: 'Оракул до запуска, выбор проверок под бюджет демо с прогоном на мутантах и модель состояний публикации: от риска к набору проверок и вопросу к требованиям.',
    minutes: 80,
    source: 'Занятие-10.md §6.1–6.2 (перенесено в занятие 9 по плану А); сверка 31.12.2026',
    planNote: 'План А: перенесено из занятия 10',
    trainers: [
      {
        id: 't09-test-sandbox',
        kind: 'flagship',
        minutes: 12,
        title: 'Песочница выбора тестов: 20 минут до демо',
        goal: 'Собрать набор проверок под бюджет демо, вывести ожидания (оракул) из R1–R6 и проектных S-правил до запуска и объяснить, какие риски остались.',
        keywords: 'выбор тестов, оракул, тестовый оракул, классы эквивалентности, границы, бюджет, мутанты, покрытие рисков, R1–R6, S1–S4, план проверок, запланировано, renderB, публикация',
        context: [
          'Ситуация: до демо 20 минут. Перед показом меняли загрузку текста (функция renderB по правилам R1–R6) и публикацию (проектные S-правила). На запись и перепроверку нужно оставить резерв: 6 минут в усложнении (на выполнение — не больше 14) или 4 минуты в базовом уровне (до 16 минут на выполнение).',
          'Проверка — это условие → действие → ожидаемый результат → основание (правило R… или S…). Ожидание (оракул) выводится из правил до запуска; текущее поведение кода оракулом не является.',
          'Кандидаты F1–F15 проверяют функцию renderB (F6 — ещё и хранилище), S1–S4 — проектную модель сервиса публикации. В konspekt-app S-правил нет: там один черновик и сборка HTML, без адреса /p/<id> и версий.',
          'Мутант — гипотетический дефект: предзаписанная версия функции или сервиса с одним сломанным правилом. Проверка «ловит» мутанта, если на её входе результат мутанта отличается от эталона. В базовом уровне 12 мутантов (M1–M12), в усложнении 15 (добавлены M13–M15).'
        ],
        theory: [
          { title: 'R1–R6 · функция renderB', text: 'R1: строка с точного начала «# » — заголовок (пробел после решётки обязателен и в текст не входит). R2: остальные строки — абзацы, порядок и пробелы сохраняются. R3: LF и CRLF поддерживаются; пустой документ даёт пустой результат; пустая строка внутри — пустой абзац. R4: &, <, > остаются текстом и экранируются. R5: преобразование не читает и не меняет хранилище. R6: не-строка → TypeError.' },
          { title: 'S1–S4 · проектная модель сервиса (в konspekt-app не реализована)', text: 'S1: доступ только владельцу. S2: страница собирается из сохранённого черновика и доступна по /p/<id>. S3: повторная публикация обновляет версию документа. S4: у пользователя один черновик; сохранение заменяет его, ограничение размера не задано. Если S1–S4 не описывают ситуацию (публикация без черновика, снятие с публикации) — это вопрос к требованиям, а не дефект.' },
          { title: 'Тестовый оракул', text: 'Оракул — источник ожидаемого результата: требование, эталонная модель, независимый расчёт. Ожидание нельзя брать из текущего поведения кода: «так работает сейчас» не доказывает правильность. В тренажёре ожидание выбирается до запуска и фиксируется; после фиксации изменить его нельзя.' },
          { title: 'Классы, границы и дубли', text: 'Проверки выбирают по классам (валидный заголовок, недействительные «#План», «## План», « # План», пробелы, пустой вход, CRLF, спецсимволы, не-строка) и по переходам публикации. Дубли одного класса (F14 после F12, F15 после F9) новых мутантов не ловят. Стоимость в минутах — учебная оценка, а не замер.' },
          { title: 'Мутанты и бюджет', text: 'M1–M12 — базовые гипотезы-дефекты, M13–M15 — дополнительный раунд усложнения. M14 («ошибка при публикации без черновика») не дефект: требования не задают реакцию, поэтому он «закрывается вопросом» через S3 с ожиданием «нужно уточнить». Бюджет: 20 минут = выполнение + резерв на запись и перепроверку (14 + 6 в усложнении; 16 + 4 в базовом).' }
        ],
        hints: [
          'Смотрите на классы, а не на количество: недействительные входы («#План», «## План», « # План», число, null), пробелы, CRLF, экранирование и переходы публикации. Один представитель класса ловит мутанта; дубли (F14 после F12, F15 после F9) денег не добавляют.',
          'Критичные риски усложнения — M5 (пустой документ), M8 (экранирование) и M11 (повторная публикация). Найдите, какие проверки ловят каждый, и сложите стоимость: 4 + (4 или 2) + 6 = 14 или 12 минут.',
          'S3 и S4 не ловят дефектов: S1–S4 не задают реакцию, и правильное ожидание для них — «нужно уточнить». Для базового уровня нужны не меньше 6 из 12 мутантов и хотя бы одна сервисная проверка.'
        ],
        source: 'Занятие-10.md §6.1; сверка 31.12.2026',
        modelNote: 'Учебная симуляция: выходы renderB и таблица «проверка → мутант» предзаписаны в коде страницы; S-правила — проектная модель, не реализованная в konspekt-app. Реальный код не запускается, сеть не используется.',
        mount: mountSandbox
      },
      {
        id: 't09-publication-graph',
        kind: 'short',
        minutes: 6,
        title: 'Граф публикации: найди потерянное обновление',
        goal: 'Построить путь из событий «сохранить / опубликовать / изменить без сохранения», отличить исправный сервис от гипотез X1–X3, назвать нарушенное правило и не выдумывать поведение для действия «снять с публикации».',
        keywords: 'состояния, переходы состояний, граф, публикация, черновик, потерянное обновление, S2, S3, S4, оракул, вопрос к требованиям, снятие с публикации, модель',
        context: [
          'Один владелец, один документ. Состояние — это пара (сохранённый черновик; опубликованная страница). У редактора есть отдельный буфер, который в состояние не входит.',
          'События: «Сохранить A/B» меняет сохранённый черновик и буфер; «Опубликовать» собирает страницу из сохранённого черновика по S2, а при повторной публикации обновляет её по S3; «Изменить на A/B (не сохраняя)» меняет только буфер редактора.',
          'Событие «Снять с публикации» в S1–S4 не описано: его нельзя придумывать — нужно записать вопрос к требованиям. Публикация без сохранённого черновика тоже не описана: корректное ожидание — «нужно уточнить», а не ошибка.',
          'S-правила — учебная модель: в konspekt-app сервиса публикации нет. Гипотезы X1–X3 — не реальные баги, а проверяемые предположения о том, как сервис мог бы нарушать S2–S4.'
        ],
        theory: [
          { title: 'Состояния и события', text: 'S0 = (—, —), S1 = (A, —), S2 = (B, —), S3 = (A, A), S4 = (B, A), S5 = (A, B), S6 = (B, B). «?» — событие вышло за описанные правила (публикация без черновика): ожидание не определено, нужно уточнить у автора требований.' },
          { title: 'Правила публикации', text: 'S2: страница собирается из сохранённого черновика (несохранённая правка в редакторе на публикацию не влияет). S3: повторная публикация обновляет страницу и версию документа. S4: у пользователя один черновик; сохранение нового текста заменяет его. S1 — доступ только владельцу (в тренажёре владелец один, доступ не проверяется).' },
          { title: 'Версия — учебное допущение', text: 'Способ наблюдать версию в требованиях не задан, номер версии не выдумываем. Переключатель «показать версию» показывает только счётчик успешных публикаций в пути; на зачёт он не влияет.' },
          { title: 'Покрытие переходов', text: 'Путь из событий — это последовательность переходов (0-switch). Гипотеза «убита», если на каком-то шаге её наблюдаемая пара (черновик; публикация) разошлась с эталоном. Проверять надо не «доступна ли кнопка», а что изменилось после действия.' },
          { title: 'Неописанное действие — вопрос, а не дефект', text: '«Снять с публикации» и «Опубликовать без черновика» не описаны в S1–S4. Правильное поведение тестировщика — записать вопрос к автору требований; ожидать конкретную ошибку или пустую страницу нельзя.' }
        ],
        hints: [
          'Сравнивайте не кнопку, а состояние: что лежит в сохранённом черновике и что на опубликованной странице после каждого шага. Буфер редактора — третий, отдельный элемент.',
          'Чтобы поймать X2, публикация уже должна существовать; затем сохраните другой текст и опубликуйте снова. Чтобы поймать X1, измените текст в редакторе и НЕ сохраняйте его перед публикацией.',
          'Чтобы поймать X3, сохраните B поверх уже сохранённого черновика A. «Снять с публикации» правила не описывают: нажмите кнопку, чтобы записать вопрос, — переход в графе не создаётся.'
        ],
        source: 'Занятие-10.md §6.2; сверка 31.12.2026',
        modelNote: 'Учебная модель состояний (7 состояний и «?») и три гипотезы-дефекта X1–X3; S1–S4 — проектное расширение, не реализованное в konspekt-app. Симуляция детерминированная, без сети и без запуска реального кода.',
        mount: mountGraph
      }
    ]
  });
})();
