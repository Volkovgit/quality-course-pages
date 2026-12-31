/* Занятие 04. Требования: источники, User Story, AC и NFR.
 * Классический скрипт без сборки, сети и eval. Данные и оракулы — из
 * «Занятие-04.md» §6.1–6.2 (учебные карточки, фикстуры konspekt-app 1.0.0). */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  var LESSON_SOURCE = 'Занятие-04.md §6.1–6.2; сверка 31.12.2026';

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }
  function str(value) {
    return value === undefined || value === null ? '' : String(value);
  }
  function sameSet(a, b) {
    var x = (a || []).slice().sort();
    var y = (b || []).slice().sort();
    if (x.length !== y.length) return false;
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }
  function focusEl(el) {
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (err) { try { el.focus(); } catch (ignore) { /* нет фокуса */ } }
  }

  /* ======================================================================
   * Тренажёр 1: t04-requirements — «Полигон требований»
   * ====================================================================== */

  var STYLE_REQ = [
    '.t04-root{--t04-line:rgba(127,127,127,.4);--t04-soft:rgba(127,127,127,.09);--t04-accent:#2563eb;display:grid;gap:12px;width:100%;max-width:100%;min-width:0;line-height:1.45;overflow-wrap:anywhere}',
    '.t04-root *{box-sizing:border-box;min-width:0}',
    '.t04-root h2,.t04-root h3{line-height:1.25;margin:0 0 8px}',
    '.t04-root p{margin:0 0 8px}',
    '.t04-root p:last-child{margin-bottom:0}',
    '.t04-root blockquote{margin:6px 0 0;padding:2px 0 2px 10px;border-left:3px solid var(--t04-line)}',
    '.t04-root .panel{border:1px solid var(--t04-line);border-radius:12px;padding:12px 14px}',
    '.t04-root .t04-topbar{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-end;justify-content:space-between}',
    '.t04-root .t04-topbar label{display:block;font-size:.85rem;font-weight:600;margin-bottom:2px}',
    '.t04-root select,.t04-root input[type="text"],.t04-root input[type="number"],.t04-root textarea{width:100%;max-width:100%;min-height:40px;padding:6px 8px;font:inherit;color:inherit;background:var(--t04-soft);border:1px solid var(--t04-line);border-radius:8px}',
    '.t04-root textarea{min-height:80px;resize:vertical}',
    '.t04-root input[type="checkbox"],.t04-root input[type="radio"]{width:auto;min-height:0;margin:.25em 0 0;flex:0 0 auto;accent-color:var(--t04-accent)}',
    '.t04-root .t04-topbar select{width:auto;min-width:min(100%,270px)}',
    '.t04-root .btn{min-height:40px}',
    '.t04-root button{cursor:pointer}',
    '.t04-root button:disabled,.t04-root select:disabled,.t04-root input:disabled{opacity:.62;cursor:not-allowed}',
    '.t04-root :focus-visible{outline:3px solid var(--t04-accent);outline-offset:2px}',
    '.t04-root .t04-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
    '.t04-root .badge{display:inline-block;border:1px solid var(--t04-line);border-radius:999px;padding:1px 8px;font-size:.8rem;line-height:1.5;white-space:normal}',
    '.t04-root .ok-box,.t04-root .error-box,.t04-root .warn-box{padding:10px 12px;border:1px solid var(--t04-line);border-left-width:4px;border-radius:8px}',
    '.t04-root .muted{opacity:.8}',
    '.t04-root .small{font-size:.86rem}',
    '.t04-root .t04-steps{list-style:none;display:flex;flex-wrap:wrap;gap:6px;padding:0;margin:0}',
    '.t04-root .t04-step{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--t04-line);border-radius:999px;padding:4px 10px;font-size:.85rem}',
    '.t04-root .t04-step.is-current{border-width:2px;font-weight:700}',
    '.t04-root .t04-step.is-done .t04-step-num{text-decoration:line-through}',
    '.t04-root .t04-grid{display:grid;gap:10px 12px;grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.t04-root .t04-grid-3{grid-template-columns:repeat(3,minmax(0,1fr))}',
    '.t04-root .field{display:grid;gap:4px;align-content:start}',
    '.t04-root .field>label{font-size:.88rem;font-weight:600}',
    '.t04-root .t04-card{border:1px solid var(--t04-line);border-radius:10px;padding:10px 12px;background:var(--t04-soft)}',
    '.t04-root .t04-card-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:4px}',
    '.t04-root .t04-sub{border:1px solid var(--t04-line);border-radius:12px;padding:12px 14px;display:grid;gap:8px}',
    '.t04-root .t04-sub>.badge{align-self:start}',
    '.t04-root .t04-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}',
    '.t04-root .t04-budget{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;padding:8px 10px;border:1px solid var(--t04-line);border-radius:10px;background:var(--t04-soft)}',
    '.t04-root .t04-qlist{display:grid;gap:8px;grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.t04-root .t04-qbtn{width:100%;text-align:left;white-space:normal;display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:flex-start}',
    '.t04-root .t04-journal{display:grid;gap:8px}',
    '.t04-root .t04-trap{border-left-width:4px}',
    '.t04-root .t04-pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--t04-soft);border:1px solid var(--t04-line);border-radius:8px;padding:8px 10px;margin:6px 0 0;font-size:.86rem;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;max-width:100%}',
    '.t04-root code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.92em;overflow-wrap:anywhere}',
    '.t04-root .t04-evlist,.t04-root .t04-aclist{display:grid;gap:10px}',
    '.t04-root .t04-stmt{border:1px solid var(--t04-line);border-radius:10px;padding:10px 12px;margin:0;display:grid;gap:6px}',
    '.t04-root .t04-stmt legend{font-weight:600;padding:0 4px}',
    '.t04-root .t04-fb{font-size:.9rem}',
    '.t04-root .t04-fb.is-ok,.t04-root .t04-ac-result.is-ok{border-left:4px solid currentColor}',
    '.t04-root .t04-fb.is-bad,.t04-root .t04-ac-result.is-bad{border-left:4px solid currentColor}',
    '.t04-root .t04-ac-result{border:1px solid var(--t04-line);border-radius:8px;padding:8px 10px;font-size:.9rem;display:grid;gap:4px}',
    '.t04-root .t04-ac-result:empty{padding:0;border:0}',
    '.t04-root .t04-check{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border:1px solid var(--t04-line);border-radius:8px;min-height:40px}',
    '.t04-root .t04-checks{display:grid;gap:6px;grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.t04-root .t04-details{border:1px dashed var(--t04-line);border-radius:10px;padding:8px 10px}',
    '.t04-root .t04-details>summary{cursor:pointer;font-weight:600}',
    '.t04-root .t04-table-scroll,.t04-root .table-scroll{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}',
    '.t04-root .dossier-table{display:table;width:100%;border-collapse:collapse;font-size:.86rem}',
    '.t04-root .dossier-table th,.t04-root .dossier-table td{padding:5px 7px;border-bottom:1px solid var(--t04-line);text-align:left;vertical-align:top}',
    '@media (max-width:760px){.t04-root .t04-grid,.t04-root .t04-grid-3,.t04-root .t04-qlist,.t04-root .t04-checks{grid-template-columns:minmax(0,1fr)}}',
    '@media (max-width:600px){.t04-root .btn{min-height:44px}.t04-root .t04-actions .btn{flex:1 1 100%}.t04-root .t04-topbar select{min-width:0;width:100%}}',
    '@media (prefers-reduced-motion:reduce){.t04-root *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}'
  ].join('\n');

  var REQ_FACTS = {
    F1: { id: 'F1', type: 'боль / процесс', text: 'Сейчас я собираю презентацию вручную: копирую текст в HTML-заготовку и правлю стили. На 40 слайдов уходит два вечера.' },
    F2: { id: 'F2', type: 'масштаб', text: 'Курс ведут 3 автора; каждый пересобирает презентацию 2–3 раза за семестр.' },
    F3: { id: 'F3', type: 'вход / процесс', text: 'Конспекты уже в Markdown: заголовки `# `, разделители `---`, блоки кода в тройных кавычках и квизы.' },
    F4: { id: 'F4', type: 'ограничение', text: 'В аудитории нестабильный интернет; презентация должна открываться двойным кликом с диска, без сервера.' },
    F5: { id: 'F5', type: 'ограничение безопасности', text: 'В конспектах встречаются примеры с `<script>`; они должны показываться как текст, а не выполняться.' },
    F6: { id: 'F6', type: 'метрика / готовность', text: '30 слайдов должны собираться не дольше 1 секунды (p95) на ноутбуке кафедры.' },
    F7: { id: 'F7', type: 'не-цель', text: 'Визуальный редактор и обратный парсинг HTML в Markdown — не сейчас, это бэклог.' },
    F8: { id: 'F8', type: 'гипотеза, не факт', hypothesis: true, text: 'Студенты часто открывают материалы с телефона, но точной статистики у нас нет.' },
    F9: { id: 'F9', type: 'критерий приёмки', text: 'Сдаём, если автор без инструкции собирает HTML для своих 40 слайдов с первого раза.' },
    F10: { id: 'F10', type: 'регуляторное ограничение', text: 'Прогресс студентов в первом релизе не храним; если начнём — это персональные данные (152-ФЗ).' }
  };

  var REQ_FACT_SHORT = {
    F1: 'F1 · ручная сборка 40 слайдов — два вечера',
    F2: 'F2 · 3 автора, 2–3 пересборки за семестр',
    F3: 'F3 · конспекты в Markdown: # , ---, код, квиз',
    F4: 'F4 · офлайн с диска, без сервера',
    F5: 'F5 · <script> показывать текстом, не выполнять',
    F6: 'F6 · 30 слайдов ≤ 1 с (p95) на ноутбуке кафедры',
    F7: 'F7 · WYSIWYG и HTML→Markdown — бэклог',
    F9: 'F9 · автор без инструкции собирает 40 слайдов с первого раза',
    F10: 'F10 · прогресс не храним (152-ФЗ)'
  };

  var REQ_QUESTION_DEFS = {
    q_f1: { id: 'q_f1', text: 'Как вы решаете это сейчас?', cat: 'процесс', open: ['F1'] },
    q_f2: { id: 'q_f2', text: 'Кто ещё пользуется результатом и сколько их?', cat: 'масштаб', open: ['F2'] },
    q_f3: { id: 'q_f3', text: 'Что уже есть на входе?', cat: 'вход', open: ['F3'] },
    q_f4: { id: 'q_f4', text: 'В каких условиях должен работать результат?', cat: 'условия', open: ['F4'] },
    q_rules: { id: 'q_rules', text: 'Какие правила и ограничения обязательны?', cat: 'правила', open: ['F5', 'F10'] },
    q_f6: { id: 'q_f6', text: 'По каким числам поймём, что готово?', cat: 'метрики', open: ['F6'] },
    q_f7: { id: 'q_f7', text: 'Что точно не входит в первый релиз?', cat: 'границы релиза', open: ['F7'] },
    q_f8: { id: 'q_f8', text: 'Кто пользователи и что известно про телефоны?', cat: 'пользователи', open: ['F8'] },
    q_f9: { id: 'q_f9', text: 'Что считается приёмкой для автора?', cat: 'приёмка', open: ['F9'] },
    t1: { id: 't1', text: 'Нужна ли кнопка «Опубликовать» в правом верхнем углу?', cat: 'интерфейс', trap: { reply: 'Не знаю… вы же аналитик.', analysis: 'Вопрос про решение интерфейса, а не про боль. Решение принимает аналитик вместе с командой, опираясь на факты.' } },
    t2: { id: 't2', text: 'Сделаем визуальный редактор, да?', cat: 'редактор', trap: { reply: 'Звучит красиво, но боль не в этом.', analysis: 'Вы предлагаете фичу, которой нет в боли F1. К тому же визуальный редактор — бэклог (F7).' } },
    t3: { id: 't3', text: 'На каком фреймворке писать?', cat: 'технология', trap: { reply: 'Это ваше решение.', analysis: 'Технология реализации — не требование заказчика; сначала нужны боль, ограничения и критерии готовности.' } },
    t4: { id: 't4', text: 'Сколько процентов студентов открывают с телефона?', cat: 'пользователи', trap: { reply: 'Точной цифры нет; это гипотеза, её надо измерить.', analysis: 'Не выдумываем число: гипотезу H1 фиксируем как вопрос для измерения.' } },
    t5: { id: 't5', text: 'Добавить ИИ-генерацию слайдов?', cat: 'идея', trap: { reply: 'Какую боль это лечит?', analysis: 'Фича без боли. В интервью таких фактов нет; сначала источник потребности.' } }
  };

  var REQ_BANKS = {
    basic: ['q_f1', 'q_f3', 'q_f4', 'q_f6', 'q_f9', 'q_f7', 't1', 't4'],
    advanced: ['q_f1', 'q_f2', 'q_f3', 'q_f4', 'q_rules', 'q_f6', 'q_f7', 'q_f8', 'q_f9', 't1', 't2', 't3', 't4', 't5']
  };

  var FACT_CLAIMS = {
    F1: 'Сейчас презентацию собирают вручную: копируют текст в HTML-заготовку и правят стили; на 40 слайдов уходит два вечера.',
    F2: 'Курс ведут 3 автора; каждый пересобирает презентацию 2–3 раза за семестр.',
    F3: 'Конспекты уже в Markdown: заголовки `# `, разделители `---`, блоки кода в тройных кавычках и квизы.',
    F4: 'В аудитории нестабильный интернет; презентация должна открываться двойным кликом с диска, без сервера.',
    F5: 'Примеры с `<script>` в конспектах должны показываться как текст, а не выполняться.',
    F6: '30 слайдов должны собираться не дольше 1 секунды (p95) на ноутбуке кафедры.',
    F7: 'Визуальный редактор и обратный парсинг HTML в Markdown — не сейчас, это бэклог.',
    F9: 'Сдаём, если автор без инструкции собирает HTML для своих 40 слайдов с первого раза.',
    F10: 'Прогресс студентов в первом релизе не храним; если начнём — это персональные данные (152-ФЗ).'
  };

  var FIXTURES = [
    { id: 'FX1', title: '«Привет / мир» — без разделителя', note: 'Нет строки `---` — весь документ один слайд.', input: 'Привет\nмир', actual: '1 слайд; HTML: <p>Привет</p><p>мир</p>', oracle: { slides: 1 }, sources: ['F3', 'F9'], tags: [] },
    { id: 'FX2', title: '«А / --- / Б / --- / В» — два разделителя', note: 'Каждый разделитель создаёт следующий слайд.', input: 'А\n---\nБ\n---\nВ', actual: '3 слайда', oracle: { slides: 3 }, sources: ['F3', 'F9'], tags: [] },
    { id: 'FX3', title: '«А / --- / --- / Б» — пустой сегмент', note: 'Граница: два разделителя подряд не создают пустой слайд.', input: 'А\n---\n---\nБ', actual: '2 слайда; пустого слайда нет', oracle: { slides: 2, noEmpty: true }, sources: ['F3', 'F9'], tags: ['boundary'] },
    { id: 'FX4', title: '«А / “ --- ” / Б» — пробелы вокруг разделителя', note: 'Граница: строка с пробелами не является разделителем.', input: 'А\n --- \nБ', actual: '1 слайд; строка « --- » остаётся абзацем', oracle: { slides: 1, boundaryKept: true }, sources: ['F3'], tags: ['boundary'] },
    { id: 'FX5', title: 'Код-блок с `---` внутри и разделитель после него', note: 'Граница: `---` внутри fenced-кода не делит слайд.', input: '# H\n\n```\n---\n```\n\n---\n# End', actual: '2 слайда; `---` внутри блока кода не делит слайд', oracle: { slides: 2, codeNotSplit: true }, sources: ['F3', 'F5'], tags: ['boundary'] },
    { id: 'FX6', title: '`<script>` внутри блока кода', note: 'Безопасность: символы `<` и `>` экранируются.', input: '```\n<script>alert(1)</script>\n```', actual: '1 слайд; в HTML: &lt;script&gt;alert(1)&lt;/script&gt;', oracle: { slides: 1, escaped: true }, sources: ['F5'], tags: [] },
    { id: 'FX7', title: 'Незакрытый блок кода с меткой js', note: 'Негативный случай: блок открыт на строке 2 и не закрыт.', input: 'текст\n```js\nconst x = 1;', actual: 'ошибка: «Строка 2: незакрытый блок кода — нет закрывающей строки из трёх обратных кавычек»; слайдов нет', oracle: { slides: 0, line: 2, error: 'Строка 2: незакрытый блок кода — нет закрывающей строки из трёх обратных кавычек' }, sources: ['F3'], tags: ['negative'] },
    { id: 'FX8', title: 'Пустой документ', note: 'Негативный случай: пустая строка на входе.', input: '', actual: 'ошибка: «Нет слайдов»; слайдов нет', oracle: { slides: 0, error: 'Нет слайдов' }, sources: ['F3', 'F9'], tags: ['negative'] },
    { id: 'FX9', title: 'Только разделители `---` и `---`', note: 'Негативный случай: пустые сегменты не считаются слайдами.', input: '---\n---', actual: 'ошибка: «Нет слайдов»; слайдов нет', oracle: { slides: 0, error: 'Нет слайдов' }, sources: ['F3', 'F9'], tags: ['negative'] },
    { id: 'FX10', title: '`#x`, `## y`, `# z` — пробел после решётки', note: 'Граница: заголовок — только строка, начинающаяся ровно с `# `.', input: '#x\n## y\n# z', actual: '1 слайд; `#x` и `## y` — абзацы, `# z` → <h1>z</h1>', oracle: { slides: 1, headings: true }, sources: ['F3'], tags: ['boundary'] },
    { id: 'FX11', title: 'quiz с `correctIndex: 2` при двух вариантах', note: 'Негативный случай: индекс правильного ответа вне диапазона.', input: '```quiz\n{"question":"2+2?","options":["3","4"],"correctIndex":2,"explanation":"демо"}\n```', actual: 'ошибка: «Квиз (строка 1): поле correctIndex должно быть целым числом от 0 до 1.»; слайдов нет', oracle: { slides: 0, line: 1, error: 'Квиз (строка 1): поле correctIndex должно быть целым числом от 0 до 1.' }, sources: ['F3'], tags: ['negative'] }
  ];

  var BOUNDARY_FX = ['FX3', 'FX4', 'FX5', 'FX10'];
  var NEGATIVE_FX = ['FX7', 'FX8', 'FX9', 'FX11'];

  var THEN_CHIPS = [
    { id: 'slides1', label: 'Получается 1 слайд', check: function (o) { return o.slides === 1; } },
    { id: 'slides2', label: 'Получается 2 слайда', check: function (o) { return o.slides === 2; } },
    { id: 'slides3', label: 'Получается 3 слайда', check: function (o) { return o.slides === 3; } },
    { id: 'noEmpty', label: 'Пустой слайд не создаётся', check: function (o) { return o.noEmpty === true; } },
    { id: 'boundaryKept', label: 'Строка « --- » с пробелами не делит слайд', check: function (o) { return o.boundaryKept === true; } },
    { id: 'codeNotSplit', label: '`---` внутри блока кода не делит слайд', check: function (o) { return o.codeNotSplit === true; } },
    { id: 'escaped', label: 'Символы `<` и `>` в коде экранированы', check: function (o) { return o.escaped === true; } },
    { id: 'errNoSlides', label: 'Сборка завершается ошибкой «Нет слайдов»', check: function (o) { return o.error === 'Нет слайдов'; } },
    { id: 'errLine2', label: 'Сборка завершается ошибкой с текстом «Строка 2…» и номером строки', check: function (o) { return o.line === 2 && str(o.error).indexOf('незакрытый блок кода') !== -1; } },
    { id: 'headings', label: '`#x` и `## y` остаются абзацами, а `# z` становится <h1>z</h1>', check: function (o) { return o.headings === true; } },
    { id: 'quizError', label: 'Сборка завершается ошибкой «Квиз (строка 1): correctIndex…»', check: function (o) { return o.line === 1 && str(o.error).indexOf('correctIndex') !== -1; } },
    { id: 'trapImpl', trap: true, label: 'Парсер трижды вызывает split', trapNote: '«Парсер вызывает split» — деталь реализации, а не наблюдаемый результат. Такой Then нельзя проверить по поведению.' },
    { id: 'trapBeauty', trap: true, label: 'Слайды выглядят красиво', trapNote: '«Красиво» — неизмеримо: нет критерия, по которому это можно принять или отклонить.' },
    { id: 'trapFast', trap: true, label: 'Работает быстро', trapNote: '«Быстро» — неизмеримо: нет числа, условий и процентиля.' }
  ];

  var WHEN_OPTIONS = [
    { value: 'build', label: 'движок собирает презентацию' },
    { value: 'split', label: 'парсер вызывает split' },
    { value: 'beauty', label: 'слайды выглядят красиво' }
  ];

  var STORY_OPTIONS = {
    role: [
      { value: 'author', label: 'Автор курса' },
      { value: 'student', label: 'Студент' },
      { value: 'methodist', label: 'Методист кафедры' },
      { value: 'server', label: 'Сервер' }
    ],
    action: [
      { value: 'build-html', label: 'собирать автономный HTML из Markdown' },
      { value: 'wysiwyg', label: 'редактировать слайды в визуальном редакторе' },
      { value: 'publish-url', label: 'публиковать курс по URL' },
      { value: 'store-progress', label: 'хранить прогресс студентов' }
    ],
    value: [
      { value: 'save-time', label: 'не тратить два вечера на ручную вёрстку 40 слайдов' },
      { value: 'phone-share', label: 'видеть долю открытий с телефона' },
      { value: 'sla', label: 'получить SLA доступности 99,9%' },
      { value: 'ai-slides', label: 'автоматически генерировать слайды ИИ' }
    ]
  };
  var STORY_KEY = { role: 'author', action: 'build-html', value: 'save-time' };
  var STORY_EXEMPLAR = 'Как автор курса, я хочу собирать автономный HTML из Markdown, чтобы не тратить два вечера на ручную вёрстку 40 слайдов.';

  function getFixture(id) {
    for (var i = 0; i < FIXTURES.length; i++) if (FIXTURES[i].id === id) return FIXTURES[i];
    return null;
  }
  function getThen(id) {
    for (var i = 0; i < THEN_CHIPS.length; i++) if (THEN_CHIPS[i].id === id) return THEN_CHIPS[i];
    return null;
  }
  function runMicroEngine(fxId) {
    var fx = getFixture(fxId);
    if (!fx) return null;
    return JSON.parse(JSON.stringify(fx.oracle));
  }
  function reqBudget(level) { return level === 'advanced' ? 8 : 6; }
  function reqAcCount(level) { return level === 'advanced' ? 3 : 2; }
  function levelLabel(level) { return level === 'advanced' ? 'продвинутый' : 'базовый'; }
  function optionLabel(list, value) {
    for (var i = 0; i < list.length; i++) if (list[i].value === value) return list[i].label;
    return '';
  }
  function factIsReal(id) { return Boolean(REQ_FACTS[id]) && !REQ_FACTS[id].hypothesis; }

  function freshReq(level) {
    var lvl = level === 'advanced' ? 'advanced' : 'basic';
    var acs = [];
    for (var i = 0; i < 3; i++) acs.push({ given: '', when: lvl === 'basic' ? 'build' : '', then: '', fact: '' });
    return {
      v: 1, level: lvl, step: 'interview',
      asked: [], openedFacts: [], traps: [],
      interviewDone: false,
      evidenceAnswers: {}, evidenceChecked: false, evidenceAttempts: 0,
      story: { role: '', action: '', value: '' }, storyChecked: false,
      acs: acs, acResults: [null, null, null], acAttempts: 0,
      completed: false, completion: null
    };
  }

  function normalizeReq(raw) {
    if (!raw || typeof raw !== 'object') return freshReq('basic');
    var lvl = raw.level === 'advanced' ? 'advanced' : 'basic';
    var s = freshReq(lvl);
    s.step = (raw.step === 'evidence' || raw.step === 'ac') ? raw.step : 'interview';
    s.asked = Array.isArray(raw.asked) ? raw.asked.filter(function (id) { return Boolean(REQ_QUESTION_DEFS[id]); }) : [];
    s.openedFacts = Array.isArray(raw.openedFacts) ? raw.openedFacts.filter(function (id) { return Boolean(REQ_FACTS[id]); }) : [];
    s.traps = Array.isArray(raw.traps) ? raw.traps.filter(function (t) { return t && typeof t === 'object' && t.id; }).map(function (t) {
      var def = REQ_QUESTION_DEFS[t.id];
      return { id: t.id, text: str(t.text || (def ? def.text : '')), reply: str(t.reply || (def && def.trap ? def.trap.reply : '')), analysis: str(t.analysis || (def && def.trap ? def.trap.analysis : '')) };
    }) : [];
    s.interviewDone = Boolean(raw.interviewDone);
    s.evidenceAnswers = raw.evidenceAnswers && typeof raw.evidenceAnswers === 'object' ? raw.evidenceAnswers : {};
    s.evidenceChecked = Boolean(raw.evidenceChecked);
    s.evidenceAttempts = Number(raw.evidenceAttempts) || 0;
    s.story = {
      role: str(raw.story && raw.story.role), action: str(raw.story && raw.story.action), value: str(raw.story && raw.story.value)
    };
    s.storyChecked = Boolean(raw.storyChecked);
    if (Array.isArray(raw.acs)) {
      for (var i = 0; i < 3; i++) {
        var a = raw.acs[i];
        if (a && typeof a === 'object') {
          s.acs[i] = { given: str(a.given), when: lvl === 'basic' ? 'build' : str(a.when), then: str(a.then), fact: str(a.fact) };
        }
      }
    }
    if (Array.isArray(raw.acResults)) {
      for (var j = 0; j < 3; j++) {
        var r = raw.acResults[j];
        if (r && typeof r === 'object') s.acResults[j] = JSON.parse(JSON.stringify(r));
      }
    }
    s.acAttempts = Number(raw.acAttempts) || 0;
    s.completed = Boolean(raw.completed) && raw.completion && typeof raw.completion === 'object';
    s.completion = s.completed ? JSON.parse(JSON.stringify(raw.completion)) : null;
    if ((s.step === 'evidence' || s.step === 'ac') && !s.interviewDone) s.step = 'interview';
    return s;
  }

  function reqFactsOpened(state) {
    return state.openedFacts.filter(factIsReal);
  }
  function reqGate(state) {
    var facts = reqFactsOpened(state);
    var min = state.level === 'advanced' ? 6 : 5;
    var missing = [];
    if (facts.length < min) missing.push('нужно не менее ' + min + ' фактов (открыто ' + facts.length + ')');
    if (facts.indexOf('F1') === -1) missing.push('нужен F1 — боль, из которой рождается история');
    if (facts.indexOf('F3') === -1) missing.push('нужен F3 — формат Markdown, к которому привязываются AC');
    return { ok: missing.length === 0, facts: facts, min: min, missing: missing };
  }

  function buildEvidenceItems(state) {
    var priority = ['F3', 'F4', 'F6', 'F9', 'F1', 'F5', 'F7', 'F2', 'F10'];
    var items = [];
    priority.forEach(function (id) {
      if (items.length < 6 && factIsReal(id) && state.openedFacts.indexOf(id) !== -1) {
        items.push({
          id: 'ef_' + id, kind: 'fact', text: FACT_CLAIMS[id], key: 'fact:' + id,
          expl: 'Прозвучало в интервью: карточка ' + id + ' (' + REQ_FACTS[id].type + ').'
        });
      }
    });
    items.push({ id: 'eh1', kind: 'hyp', text: 'Студенты часто открывают материалы с телефона; долю таких открытий надо измерить.', key: 'hypothesis', expl: 'Это гипотеза H1 (связана с F8): точной статистики нет, число надо измерить, а не выдумывать.' });
    items.push({ id: 'ed1', kind: 'fiction', text: 'Нужна авторизация студентов, чтобы хранить их прогресс.', key: 'fiction', expl: 'Не звучало: в первом релизе прогресс не хранят (F10), авторизации в требованиях нет.' });
    items.push({ id: 'ed2', kind: 'fiction', text: 'Доступность сервиса — 99,9% SLA.', key: 'fiction', expl: 'Не звучало: числа и SLA в интервью не было; такую доступность нельзя выдумывать за заказчика.' });
    items.push({ id: 'ed3', kind: 'fiction', text: 'Главная боль пользователей — неправильный цвет кнопок.', key: 'fiction', expl: 'Не звучало: боль F1 — ручная сборка презентации, а не цвет кнопок.' });
    items.push({ id: 'ed5', kind: 'fiction', text: 'Нужна публикация курса по ссылке /p/<id>, чтобы делиться с коллегами.', key: 'fiction', expl: 'Не звучало: публикации по URL в фактах нет; это учебная гипотеза для занятий 11–14, а не требование первого релиза.' });
    if (state.level === 'advanced') {
      if (state.openedFacts.indexOf('F4') !== -1) {
        items.push({ id: 'ed4', kind: 'fiction', text: 'В аудитории стабильный интернет; сервер нужен только для первой сборки.', key: 'fiction', expl: 'Искажение F4: в аудитории интернет нестабильный, а презентация должна открываться с диска без сервера.' });
      } else {
        items.push({ id: 'ed4', kind: 'fiction', text: 'Слайды делятся по строке из трёх или более дефисов.', key: 'fiction', expl: 'Искажение F3: в конспекте разделители `---`; расширять формат без источника нельзя.' });
      }
    }
    return items;
  }
  function evidenceKeyLabel(key) {
    if (key.indexOf('fact:') === 0) return 'Факт ' + key.slice(5);
    if (key === 'hypothesis') return 'Предположение — проверить';
    return 'Не звучало (выдумка или искажение)';
  }
  function evaluateEvidence(state, items) {
    var correct = 0;
    var rows = items.map(function (item) {
      var value = str(state.evidenceAnswers[item.id]);
      var ok = value === item.key;
      if (ok) correct += 1;
      return { item: item, value: value, correct: ok };
    });
    return { rows: rows, correct: correct, total: items.length, all: correct === items.length };
  }

  function storyValuesCorrect(state) {
    return state.story.role === STORY_KEY.role && state.story.action === STORY_KEY.action && state.story.value === STORY_KEY.value;
  }
  function storyPassed(state) {
    return Boolean(state.storyChecked) && storyValuesCorrect(state);
  }
  function storyMessages(story) {
    var msgs = [];
    if (story.role !== 'author') msgs.push('Роль: боль F1 — у автора курса, который вручную собирает презентацию. Сервер — не пользователь, а методист — заказчик, а не тот, кто тратит два вечера.');
    if (story.action !== 'build-html') msgs.push('Действие: из F1, F4 и F9 следует собирать автономный HTML из Markdown; визуальный редактор — бэклог (F7), публикации по URL и хранения прогресса в фактах нет (F10).');
    if (story.value !== 'save-time') msgs.push('Ценность: F1 прямо называет боль — два вечера на ручную сборку 40 слайдов; доля телефонов (H1), SLA и ИИ-генерация не звучали.');
    return msgs;
  }

  function reqAccepted(state) {
    var n = reqAcCount(state.level);
    var out = [];
    for (var i = 0; i < n; i++) {
      var r = state.acResults[i];
      var a = state.acs[i];
      if (r && r.passed && r.given === a.given && r.then === a.then && r.fact === a.fact && (state.level === 'basic' || r.when === a.when)) {
        out.push({ slot: i + 1, res: r });
      }
    }
    return out;
  }
  function reqCriteria(state) {
    var need = reqAcCount(state.level);
    var accepted = reqAccepted(state);
    var boundary = accepted.filter(function (a) { return BOUNDARY_FX.indexOf(a.res.given) !== -1; });
    var negative = accepted.filter(function (a) { return NEGATIVE_FX.indexOf(a.res.given) !== -1; });
    var story = storyPassed(state);
    var countOk = accepted.length >= need;
    var boundaryOk = state.level === 'basic' || boundary.length >= 1;
    var negativeOk = state.level === 'basic' || negative.length >= 1;
    return {
      ok: countOk && boundaryOk && negativeOk && story, need: need, accepted: accepted, boundary: boundary, negative: negative,
      story: story, countOk: countOk, boundaryOk: boundaryOk, negativeOk: negativeOk
    };
  }

  function buildReqCompletion(state, hintsUsed) {
    var info = reqCriteria(state);
    var items = buildEvidenceItems(state);
    var ev = evaluateEvidence(state, items);
    var facts = reqFactsOpened(state);
    var acs = info.accepted;
    var refs = ['F1'];
    facts.forEach(function (f) { if (refs.indexOf(f) === -1) refs.push(f); });
    acs.forEach(function (a) {
      if (refs.indexOf(a.res.given) === -1) refs.push(a.res.given);
      if (refs.indexOf(a.res.fact) === -1) refs.push(a.res.fact);
    });
    var acText = acs.map(function (a) {
      var chip = getThen(a.res.then);
      return 'AC' + a.slot + ': Given ' + a.res.given + ', When движок собирает презентацию, Then ' + (chip ? chip.label : a.res.then) + ' (источник ' + a.res.fact + ')';
    }).join('; ');
    var reqText = 'Автор курса собирает автономный HTML из Markdown, чтобы не тратить два вечера на 40 слайдов (F1). Проверяемые AC: ' + acText + '.';
    var advanced = state.level === 'advanced';
    var summary = 'Полигон требований: ' + acs.length + ' зелёных AC, доказательная база ' + ev.correct + '/' + ev.total + '.';
    var detail = 'Уровень: ' + levelLabel(state.level) + '. История проверена; все AC прошли детерминированный оракул konspekt-app; интервью: ' + facts.length + ' фактов, ловушек ' + state.traps.length + '.';
    var entry = {
      type: 'requirement',
      method: 'requirements-elicitation',
      requirementOrRisk: { text: reqText, refs: refs },
      expected: 'История привязана к F1; ' + info.need + ' зелёных AC на разных фикстурах' +
        (advanced ? '; минимум один граничный (FX3–FX5, FX10) и один негативный (FX7–FX9, FX11)' : '') +
        '; каждый AC связан с открытым фактом-источником.',
      observed: 'История проверена; принято AC: ' + acs.length + ' из ' + info.need + ' (' + acs.map(function (a) { return a.res.given; }).join(', ') + '); доказательная база: ' + ev.correct + ' из ' + ev.total + '; интервью: ' + facts.length + ' фактов, ловушек ' + state.traps.length + '.',
      conditions: {
        version: 'konspekt-app 1.0.0; оракул фикстур §6.1; тренажёр t04-requirements v1',
        env: 'браузер, офлайн; учебные карточки F1–F10 и фикстуры FX1–FX11; сверка 31.12.2026'
      },
      status: 'passed',
      decision: 'no_decision',
      limitation: 'Проверены только 11 фикстур оракула и учебные карточки; смысл свободной истории и AC автоматически не оценивался, реальный редактор и полный набор требований не проверялись.',
      provenance: 'own'
    };
    var autoChecks = {
      level: state.level,
      interview: { budget: reqBudget(state.level), asked: state.asked.slice(), facts: facts.slice(), factCount: facts.length, traps: state.traps.map(function (t) { return t.id; }), opened: state.openedFacts.slice() },
      evidence: { correct: ev.correct, total: ev.total, attempts: state.evidenceAttempts },
      story: { role: state.story.role, action: state.story.action, value: state.story.value, passed: info.story },
      acs: acs.map(function (a) {
        return { slot: a.slot, given: a.res.given, then: a.res.then, fact: a.res.fact, actual: a.res.actual, passed: a.res.passed, checks: a.res.checks || null };
      }),
      counts: { accepted: acs.length, boundary: info.boundary.length, negative: info.negative.length, need: info.need },
      attempts: { evidence: state.evidenceAttempts, ac: state.acAttempts },
      hintsUsed: Number(hintsUsed) || 0
    };
    return { summary: summary, detail: detail, entry: entry, autoChecks: autoChecks };
  }

  function makeReqTrainer() {
    function mount(root, api) {
      var state = normalizeReq(api.loadState(null));
      var stageNotice = '';
      var stageNoticeKind = '';
      var interviewError = '';

      root.appendChild(api.h('style', { text: STYLE_REQ }));
      var wrap = api.h('div', { class: 't04-root t04-req' });
      var topBar = api.h('div', { class: 't04-topbar' });
      var stepsEl = api.h('ol', { class: 't04-steps', 'aria-label': 'Шаги тренажёра' });
      var liveEl = api.h('div', { class: 't04-sr', role: 'status', 'aria-live': 'polite' });
      var stageEl = api.h('div', { class: 't04-stage' });
      wrap.appendChild(topBar);
      wrap.appendChild(stepsEl);
      wrap.appendChild(liveEl);
      wrap.appendChild(stageEl);
      root.appendChild(wrap);

      function save() { api.saveState(state); }
      function announce(message) { if (liveEl) liveEl.textContent = message; }
      function focusStage() {
        var hd = stageEl.querySelector('h2');
        if (hd) focusEl(hd);
      }
      function focusIn(selector) {
        var target = stageEl.querySelector(selector);
        if (target) focusEl(target);
        return target;
      }
      function setNotice(message, kind) { stageNotice = str(message); stageNoticeKind = kind || 'error'; }
      function clearNotice() { stageNotice = ''; stageNoticeKind = ''; }

      function maybeCompleteReq() {
        if (state.completed) return false;
        if (!reqCriteria(state).ok) return false;
        doCompleteReq();
        return true;
      }

      function doCompleteReq() {
        if (state.completed) return;
        var payload;
        try {
          payload = buildReqCompletion(state, typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0);
          api.complete(payload);
        } catch (err) {
          api.setResult('Не удалось записать результат: ' + (err && err.message ? err.message : 'ошибка'), 'error');
          return;
        }
        state.completed = true;
        state.step = 'ac';
        state.completion = { summary: payload.summary, detail: payload.detail, autoChecks: payload.autoChecks };
        save();
        clearNotice();
        api.setResult('Критерий достигнут: ' + payload.summary + ' Запись подготовлена для досье.', 'ok');
        announce('Тренажёр пройден. ' + payload.summary);
        renderAll();
      }

      function renderTop() {
        clearNode(topBar);
        var lvlLabel = api.h('label', { for: 't04-req-level' }, 'Уровень сложности');
        var sel = api.h('select', { id: 't04-req-level', disabled: state.completed },
          api.h('option', { value: 'basic', selected: state.level === 'basic' }, 'Базовый: 6 вопросов, 2 AC'),
          api.h('option', { value: 'advanced', selected: state.level === 'advanced' }, 'Продвинутый: 8 вопросов, 3 AC (граница + негатив)')
        );
        sel.value = state.level;
        sel.addEventListener('change', function () {
          var next = sel.value === 'advanced' ? 'advanced' : 'basic';
          if (next === state.level) return;
          var hasWork = state.completed || state.asked.length > 0 || state.evidenceChecked || state.storyChecked || state.acAttempts > 0;
          if (hasWork && !window.confirm('Сменить уровень? Текущий прогресс этого тренажёра будет сброшен.')) {
            sel.value = state.level;
            return;
          }
          state = freshReq(next);
          clearNotice();
          interviewError = '';
          save();
          api.setResult('Выбран ' + levelLabel(next) + ' уровень. Прогресс сброшен.', 'info');
          renderAll('stage');
        });
        var labelBox = api.h('div', null, lvlLabel, sel);
        var note = api.h('div', { class: 'small muted' },
          api.h('span', { class: 'badge' }, 'Учебные карточки F1–F10'),
          ' ',
          api.h('span', { class: 'badge' }, 'Данные не отправляются в сеть'),
          state.completed ? api.h('div', { class: 'small muted' }, 'Для новой попытки нажмите «Сбросить тренажёр» вверху.') : null
        );
        topBar.appendChild(labelBox);
        topBar.appendChild(note);
      }

      function renderSteps() {
        clearNode(stepsEl);
        var steps = ['Интервью', 'Доказательная база', 'История и AC'];
        var cur = state.completed ? 3 : (state.step === 'interview' ? 0 : (state.step === 'evidence' ? 1 : 2));
        steps.forEach(function (name, i) {
          var cls = 't04-step' + (i === cur ? ' is-current' : '') + (i < cur || state.completed ? ' is-done' : '');
          var status = state.completed || i < cur ? '✓ пройдено' : (i === cur ? 'сейчас' : 'впереди');
          var li = api.h('li', { class: cls, 'aria-current': i === cur && !state.completed ? 'step' : null },
            api.h('span', { class: 't04-step-num' }, String(i + 1)),
            api.h('span', null, name),
            api.h('span', { class: 'badge' }, status)
          );
          stepsEl.appendChild(li);
        });
      }

      function renderAll(focusMode) {
        clearNode(stageEl);
        renderTop();
        renderSteps();
        if (state.completed) renderFinal();
        else if (state.step === 'evidence') renderEvidence();
        else if (state.step === 'ac') renderAc();
        else renderInterview();
        if (focusMode === 'stage') focusStage();
        else if (focusMode === 'summary') focusIn('.t04-ev-summary, .t04-notice, .t04-story-fb, .t04-ac-summary');
        else if (focusMode === 'feedback') focusIn('.t04-error-focus');
        else if (focusMode === 'story') focusIn('.t04-story-fb');
      }

      /* ---------- Шаг 1: интервью ---------- */

      function askQuestion(q) {
        var budget = reqBudget(state.level);
        if (state.asked.length >= budget || state.asked.indexOf(q.id) !== -1) return;
        state.asked.push(q.id);
        interviewError = '';
        clearNotice();
        if (q.trap) {
          state.traps.push({ id: q.id, text: q.text, reply: q.trap.reply, analysis: q.trap.analysis });
          save();
          renderAll('stage');
          announce('Вопрос-ловушка. ' + q.trap.reply + ' ' + q.trap.analysis + ' Осталось вопросов: ' + (budget - state.asked.length) + '.');
          api.setResult('Вопрос-ловушка: бюджет потрачен, факт не открыт. ' + q.trap.reply, 'error');
          return;
        }
        var opened = [];
        q.open.forEach(function (id) {
          if (state.openedFacts.indexOf(id) === -1) { state.openedFacts.push(id); opened.push(id); }
        });
        save();
        renderAll('stage');
        var msg = 'Открыто: ' + (opened.length ? opened.join(', ') : 'карточка уже была открыта') + '. Осталось вопросов: ' + (budget - state.asked.length) + '.';
        if (q.id === 'q_f8') msg += ' F8 — гипотеза, а не факт; H1: долю открытий с телефона надо измерить.';
        announce(msg);
        api.setResult(q.id === 'q_f8' ? 'F8 — гипотеза, а не факт. Бюджет расходуется, как за вопрос.' : 'Получена карточка: ' + q.open.join(', ') + '.', q.id === 'q_f8' ? 'info' : 'ok');
      }

      function renderInterview() {
        var budget = reqBudget(state.level);
        var remaining = budget - state.asked.length;
        var gate = reqGate(state);
        var wrapEl = api.h('div', { class: 't04-stage-inner' });
        wrapEl.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 1. Интервью с заказчиком'));
        wrapEl.appendChild(api.h('p', { class: 'muted' },
          'Заказчик — вымышленная Марина, методист кафедры. Карточки F1–F10 учебные. Вопросы про боль, вход, ограничения и приёмку открывают факты; вопросы про готовые решения, технологии и выдуманные числа тратят бюджет впустую.'));
        wrapEl.appendChild(api.h('p', { class: 'small muted', html: 'Мини-словарь: <strong>факт</strong> — прозвучало со слов заказчика; <strong>гипотеза</strong> — предположение, которое надо проверить; <strong>фича</strong> — решение, а не потребность. Формат AC: <code>' + api.esc('Given / When / Then') + '</code>.' }));

        var example = api.h('details', { class: 't04-details' },
          api.h('summary', null, 'С нуля за 60 секунд: пример «боль F1 → история → AC»'),
          api.h('p', { class: 'small' }, 'Боль F1: автор тратит два вечера на ручную сборку 40 слайдов. История: «Как автор курса, я хочу собирать автономный HTML из Markdown, чтобы не тратить два вечера». Пример AC: Given три блока «А / --- / Б / --- / В», When движок собирает презентацию, Then получается 3 слайда; источник — F3 (конспекты уже в Markdown с разделителями ---).'),
          api.h('p', { class: 'small muted' }, 'Ничего из прошлых занятий знать не нужно: все термины определены в интерфейсе.')
        );
        wrapEl.appendChild(example);

        wrapEl.appendChild(api.h('div', { class: 't04-budget' },
          api.h('strong', null, 'Осталось вопросов: ' + remaining + ' из ' + budget),
          api.h('span', { class: 'small' }, 'Открыто фактов: ' + gate.facts.length + ' (нужно минимум ' + gate.min + ', среди них F1 и F3) · ловушек: ' + state.traps.length)
        ));

        if (interviewError) {
          wrapEl.appendChild(api.h('div', { class: 'error-box t04-error-focus', tabindex: '-1', role: 'alert' }, interviewError));
        }
        if (stageNotice) {
          wrapEl.appendChild(api.h('div', { class: (stageNoticeKind === 'error' ? 'error-box' : 'warn-box') + ' t04-notice', tabindex: '-1' }, stageNotice));
        }

        var bank = REQ_BANKS[state.level].map(function (id) { return REQ_QUESTION_DEFS[id]; });
        var qList = api.h('div', { class: 't04-qlist' });
        bank.forEach(function (q) {
          var asked = state.asked.indexOf(q.id) !== -1;
          var disabled = asked || remaining <= 0;
          var btn = api.h('button', { type: 'button', class: 'btn t04-qbtn', disabled: disabled, 'aria-label': (asked ? 'Вопрос уже задан: ' : 'Задать вопрос: ') + q.text + (state.level === 'basic' ? ' (категория: ' + q.cat + ')' : '') },
            state.level === 'basic' ? api.h('span', { class: 'badge' }, q.cat) : null,
            api.h('span', null, q.text),
            asked ? api.h('span', { class: 'badge' }, q.trap ? 'ловушка · бюджет потрачен' : 'задан') : null
          );
          btn.addEventListener('click', function () { askQuestion(q); });
          qList.appendChild(btn);
        });
        wrapEl.appendChild(api.h('h3', null, 'Банк вопросов' + (state.level === 'advanced' ? ' (без категорий)' : ' (категории видны)')));
        wrapEl.appendChild(qList);
        wrapEl.appendChild(api.h('div', { class: 't04-actions' },
          api.h('button', { type: 'button', class: 'btn primary', onclick: finishInterview }, 'Завершить интервью'),
          state.asked.length > 0 ? api.h('button', { type: 'button', class: 'btn', onclick: restartInterview }, 'Начать интервью заново') : null
        ));

        if (state.traps.length) {
          wrapEl.appendChild(api.h('h3', null, 'Журнал ловушек: бюджет потрачен, факт не открыт'));
          var trapBox = api.h('div', { class: 't04-journal' });
          state.traps.forEach(function (t) {
            trapBox.appendChild(api.h('div', { class: 'warn-box t04-trap' },
              api.h('p', null, api.h('strong', null, 'Вопрос: '), '«' + t.text + '»'),
              api.h('p', null, api.h('strong', null, 'Ответ заказчика: '), '«' + t.reply + '»'),
              api.h('p', { class: 'small' }, api.h('strong', null, 'Разбор: '), t.analysis)
            ));
          });
          wrapEl.appendChild(trapBox);
        }

        wrapEl.appendChild(api.h('h3', null, 'Журнал фактов'));
        if (!state.openedFacts.length) {
          wrapEl.appendChild(api.h('p', { class: 'muted' }, 'Журнал пуст. Задайте вопросы из банка — карточки с ID и типом появятся здесь.'));
        } else {
          var journal = api.h('div', { class: 't04-journal' });
          state.openedFacts.forEach(function (id) {
            var f = REQ_FACTS[id];
            if (!f) return;
            journal.appendChild(api.h('article', { class: 't04-card' },
              api.h('div', { class: 't04-card-head' },
                api.h('span', { class: 'badge' }, id),
                api.h('span', { class: 'badge' }, f.type)
              ),
              api.h('blockquote', null, '«' + f.text + '»')
            ));
            if (id === 'F8') {
              journal.appendChild(api.h('div', { class: 'warn-box small' },
                api.h('strong', null, 'H1 (гипотеза, не факт): '), 'долю открытий с телефона надо измерить. Точной статистики нет — число не выдумываем.'
              ));
            }
          });
          wrapEl.appendChild(journal);
        }
        stageEl.appendChild(wrapEl);
      }

      function finishInterview() {
        var gate = reqGate(state);
        if (!gate.ok) {
          interviewError = 'Интервью пока нельзя завершить: ' + gate.missing.join('; ') + '. Открыто фактов: ' + gate.facts.length + ' из ' + gate.min + ' минимум.';
          clearNotice();
          api.setResult('Интервью не завершено: ' + gate.missing.join('; ') + '.', 'error');
          renderAll('feedback');
          return;
        }
        interviewError = '';
        clearNotice();
        state.interviewDone = true;
        state.step = 'evidence';
        state.evidenceChecked = false;
        save();
        api.setResult('Интервью завершено: открыто фактов ' + gate.facts.length + '. Переходим к доказательной базе.', 'ok');
        announce('Интервью завершено. Шаг 2: доказательная база.');
        renderAll('stage');
      }

      function restartInterview() {
        state.asked = [];
        state.openedFacts = [];
        state.traps = [];
        state.interviewDone = false;
        interviewError = '';
        clearNotice();
        save();
        api.setResult('Интервью начато заново: бюджет вопросов восстановлен.', 'info');
        renderAll('stage');
      }

      /* ---------- Шаг 2: доказательная база ---------- */

      function renderEvidence() {
        var items = buildEvidenceItems(state);
        var res = evaluateEvidence(state, items);
        var wrapEl = api.h('div', { class: 't04-stage-inner' });
        wrapEl.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 2. Доказательная база'));
        wrapEl.appendChild(api.h('p', { class: 'muted' },
          'Разметьте каждое утверждение: факт из интервью (с ID карточки), предположение — проверить или то, чего не звучало (выдумка или искажение). Опора — журнал интервью, а не догадки.'));

        var summaryBox = api.h('div', { class: 't04-ev-summary', tabindex: '-1', 'aria-live': 'polite' });
        if (state.evidenceChecked) {
          if (res.all) {
            summaryBox.className = 'ok-box t04-ev-summary';
            summaryBox.appendChild(api.h('p', null, api.h('strong', null, '✓ База проверена: '), 'верно ' + res.correct + ' из ' + res.total + '. Можно переходить к истории и AC.'));
          } else {
            summaryBox.className = 'error-box t04-ev-summary';
            summaryBox.appendChild(api.h('p', null, api.h('strong', null, '✗ Верно ' + res.correct + ' из ' + res.total + '. '), 'Исправьте неверные карточки (✗) и проверьте снова.'));
          }
        } else if (stageNotice) {
          summaryBox.className = 'error-box t04-ev-summary';
          summaryBox.textContent = stageNotice;
        }
        wrapEl.appendChild(summaryBox);

        var list = api.h('div', { class: 't04-evlist' });
        var fbNodes = [];
        var openedReal = state.openedFacts.filter(factIsReal);
        items.forEach(function (item, idx) {
          var selId = 't04-ev-' + item.id;
          var sel = api.h('select', { id: selId });
          sel.appendChild(api.h('option', { value: '' }, '— выберите тип утверждения —'));
          var group = api.h('optgroup', { label: 'Факт из интервью (ID карточки)' });
          openedReal.forEach(function (f) { group.appendChild(api.h('option', { value: 'fact:' + f }, 'Факт ' + f)); });
          sel.appendChild(group);
          sel.appendChild(api.h('option', { value: 'hypothesis' }, 'Предположение — проверить'));
          sel.appendChild(api.h('option', { value: 'fiction' }, 'Не звучало (выдумка или искажение)'));
          sel.value = str(state.evidenceAnswers[item.id]);

          var fb = api.h('div', { class: 't04-fb', 'aria-live': 'polite' });
          fbNodes.push({ node: fb, item: item });
          function paintFb(entry, checked) {
            clearNode(entry.node);
            entry.node.className = 't04-fb';
            if (!checked) return;
            var value = str(state.evidenceAnswers[entry.item.id]);
            var ok = value === entry.item.key;
            entry.node.className = 't04-fb ' + (ok ? 'is-ok' : 'is-bad');
            entry.node.appendChild(api.h('p', null,
              api.h('strong', null, ok ? '✓ Верно. ' : '✗ Неверно. '),
              entry.item.expl
            ));
            if (!ok) entry.node.appendChild(api.h('p', { class: 'small muted' }, 'Правильная разметка: ' + evidenceKeyLabel(entry.item.key) + '.'));
            return ok;
          }
          if (state.evidenceChecked) paintFb(fbNodes[idx], true);

          sel.addEventListener('change', function () {
            state.evidenceAnswers[item.id] = sel.value;
            state.evidenceChecked = false;
            clearNotice();
            save();
            fbNodes.forEach(function (entry) { paintFb(entry, false); });
            clearNode(summaryBox);
            summaryBox.className = 't04-ev-summary';
            nextBtn.disabled = true;
          });

          var fs = api.h('fieldset', { class: 't04-stmt' },
            api.h('legend', null, 'Утверждение ' + (idx + 1) + ' из ' + items.length),
            api.h('p', null, '"' + item.text + '"'),
            api.h('div', { class: 'field' },
              api.h('label', { for: selId }, 'Тип утверждения'),
              sel
            ),
            fb
          );
          list.appendChild(fs);
        });
        wrapEl.appendChild(list);

        var nextBtn = api.h('button', { type: 'button', class: 'btn primary', disabled: !(state.evidenceChecked && res.all), onclick: goToAc }, 'Дальше: история и AC →');
        var checkBtn = api.h('button', { type: 'button', class: 'btn', onclick: checkEvidence }, 'Проверить доказательную базу');
        wrapEl.appendChild(api.h('div', { class: 't04-actions' }, checkBtn, nextBtn));
        wrapEl.appendChild(api.h('p', { class: 'small muted' }, 'Все утверждения проверяются детерминированно; после ошибки разбор показывается сразу, попытки не ограничены.'));

        function checkEvidence() {
          var current = evaluateEvidence(state, items);
          var unanswered = current.rows.filter(function (r) { return !r.value; }).length;
          if (unanswered) {
            state.evidenceChecked = false;
            setNotice('Ответьте на все утверждения: без ответа осталось ' + unanswered + '.', 'error');
            save();
            api.setResult('Доказательная база не проверена: без ответа осталось ' + unanswered + ' утверждений.', 'error');
            renderAll('summary');
            return;
          }
          state.evidenceAttempts += 1;
          state.evidenceChecked = true;
          clearNotice();
          save();
          if (current.all) {
            api.setResult('Доказательная база: верно ' + current.correct + ' из ' + current.total + '. Можно переходить к AC.', 'ok');
            announce('Доказательная база проверена: все ' + current.total + ' утверждений размечены верно.');
          } else {
            api.setResult('Доказательная база: верно ' + current.correct + ' из ' + current.total + '. Исправьте неверные карточки.', 'error');
            announce('Доказательная база: верно ' + current.correct + ' из ' + current.total + '. Есть ошибки.');
          }
          renderAll('summary');
        }
        function goToAc() {
          if (!evaluateEvidence(state, items).all || !state.evidenceChecked) return;
          state.step = 'ac';
          clearNotice();
          save();
          api.setResult('Доказательная база принята. Шаг 3: история и конструктор AC.', 'ok');
          renderAll('stage');
        }
        stageEl.appendChild(wrapEl);
      }

      /* ---------- Шаг 3: история и AC ---------- */

      function storyFbContent(box) {
        clearNode(box);
        box.className = 't04-fb t04-story-fb';
        if (!state.storyChecked) return;
        var msgs = storyValuesCorrect(state) ? [] : storyMessages(state.story);
        if (!msgs.length) {
          box.className = 'ok-box t04-fb t04-story-fb';
          box.appendChild(api.h('p', null, api.h('strong', null, '✓ История принята. '), '«' + STORY_EXEMPLAR + '»'));
          box.appendChild(api.h('p', { class: 'small muted' }, 'Источник: F1 (открыт в интервью). Смысл истории дополнительно сверяется по рубрике на защите; автомат проверяет выбранные роли и связь с фактами.'));
        } else {
          box.className = 'error-box t04-fb t04-story-fb';
          box.appendChild(api.h('p', null, api.h('strong', null, '✗ История не принята:')));
          var ul = api.h('ul', null);
          msgs.forEach(function (m) { ul.appendChild(api.h('li', null, m)); });
          box.appendChild(ul);
        }
      }

      function fixturePreviewText(fx) {
        if (!fx) return 'Выберите фикстуру — здесь появится вход (Given) и что он проверяет.';
        return 'Вход (Given):\n' + (fx.input === '' ? '(пустой документ)' : fx.input) + '\n\nЧто проверяет: ' + fx.note;
      }

      function acMessage(res) {
        if (res.empty) return res.message;
        if (res.passed) {
          var chip = getThen(res.then);
          return '✓ AC принят: ' + (chip ? chip.label : res.then) + '. Движок: ' + res.actual + '. Источник ' + res.fact + ' обосновывает поведение.';
        }
        return '✗ AC не принят: ' + str(res.message).replace(/^AC \d+ не принят:\s*/, '');
      }

      function paintAcResult(box, res, index) {
        clearNode(box);
        box.className = 't04-ac-result';
        if (!res) return;
        box.className = 't04-ac-result ' + (res.passed ? 'is-ok' : 'is-bad');
        box.appendChild(api.h('p', null, api.h('strong', null, acMessage(res))));
        if (!res.empty) {
          box.appendChild(api.h('p', { class: 'small muted' }, 'Фактический результат оракула (' + res.given + '): ' + res.actual));
          if (!res.passed) {
            box.appendChild(api.h('p', { class: 'small muted' }, 'Проверьте связь с фактом-источником и границы: это должна быть отдельная фикстура, а Then — наблюдаемый результат.'));
          }
        }
        box.setAttribute('data-ac', String(index + 1));
      }

      function renderAc() {
        var info = reqCriteria(state);
        var n = reqAcCount(state.level);
        var wrapEl = api.h('div', { class: 't04-stage-inner' });
        wrapEl.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 3. История и проверяемые AC'));
        wrapEl.appendChild(api.h('p', { class: 'muted' },
          'Сначала соберите историю по F1, затем — ' + n + ' AC в формате Given / When / Then. Каждый AC привязывается к факту-источнику и проверяется на детерминированном микродвижке: оракул — зафиксированные результаты konspekt-app 1.0.0 из §6.1.'));

        if (stageNotice) {
          wrapEl.appendChild(api.h('div', { class: (stageNoticeKind === 'error' ? 'error-box' : 'warn-box') + ' t04-notice', tabindex: '-1' }, stageNotice));
        }

        // История
        var storyBox = api.h('section', { class: 't04-sub panel', 'aria-labelledby': 't04-story-title' },
          api.h('h3', { id: 't04-story-title' }, 'История пользователя (Card)'),
          api.h('p', { class: 'small muted' }, 'Источник: F1 — боль автора курса. Выберите роль, действие и ценность; свободный текст не оценивается по ключевым словам.'),
          api.h('div', { class: 't04-grid t04-grid-3' })
        );
        var storyGrid = storyBox.querySelector('.t04-grid');
        var storyFb = api.h('div', { class: 't04-fb t04-story-fb', tabindex: '-1', 'aria-live': 'polite' });
        var storyFields = [
          { key: 'role', label: 'Роль (кто получает ценность)' },
          { key: 'action', label: 'Действие (что хочет сделать)' },
          { key: 'value', label: 'Ценность (зачем)' }
        ];
        storyFields.forEach(function (f) {
          var selId = 't04-story-' + f.key;
          var sel = api.h('select', { id: selId });
          sel.appendChild(api.h('option', { value: '' }, '— выберите —'));
          STORY_OPTIONS[f.key].forEach(function (o) { sel.appendChild(api.h('option', { value: o.value }, o.label)); });
          sel.value = state.story[f.key];
          sel.addEventListener('change', function () {
            state.story[f.key] = sel.value;
            state.storyChecked = false;
            clearNotice();
            save();
            storyFbContent(storyFb);
            updateAcSummary();
          });
          storyGrid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: selId }, f.label), sel));
        });
        storyFbContent(storyFb);
        storyBox.appendChild(api.h('div', { class: 't04-actions' },
          api.h('button', { type: 'button', class: 'btn', onclick: checkStory }, 'Проверить историю')
        ));
        storyBox.appendChild(storyFb);
        wrapEl.appendChild(storyBox);

        function checkStory() {
          clearNotice();
          if (!state.story.role || !state.story.action || !state.story.value) {
            state.storyChecked = false;
            save();
            storyFbContent(storyFb);
            clearNode(storyFb);
            storyFb.className = 'error-box t04-fb t04-story-fb';
            storyFb.appendChild(api.h('p', null, 'Заполните все три части истории: роль, действие и ценность.'));
            api.setResult('История не проверена: заполните роль, действие и ценность.', 'error');
            focusEl(storyFb);
            updateAcSummary();
            return;
          }
          state.storyChecked = true;
          save();
          storyFbContent(storyFb);
          var good = storyValuesCorrect(state);
          if (good) {
            api.setResult('История принята: роль, действие и ценность связаны с F1.', 'ok');
            announce('История принята.');
          } else {
            api.setResult('История не принята: ' + storyMessages(state.story)[0], 'error');
            announce('История не принята. Исправьте выбор и проверьте снова.');
          }
          focusEl(storyFb);
          updateAcSummary();
          if (good) maybeCompleteReq();
        }

        // AC-карточки
        wrapEl.appendChild(api.h('h3', null, 'Конструктор AC: ' + n + ' слота'));
        var acList = api.h('div', { class: 't04-aclist' });
        var acRefs = [];
        for (var i = 0; i < n; i++) acRefs.push(buildAcCard(i));
        acRefs.forEach(function (ref) { acList.appendChild(ref.card); });
        wrapEl.appendChild(acList);

        // Сводка критериев
        var summaryEl = api.h('section', { class: 't04-sub t04-ac-summary', tabindex: '-1', 'aria-live': 'polite', 'aria-label': 'Критерии завершения' });
        wrapEl.appendChild(summaryEl);
        wrapEl.appendChild(api.h('p', { class: 'small muted' }, 'Структура и поведение проверяются детерминированно; смысл формулировок истории и AC дополнительно защищается по рубрике. После ошибки можно исправить поля и проверить снова.'));
        stageEl.appendChild(wrapEl);
        updateAcSummary();
        acRefs.forEach(function (ref) { paintAcResult(ref.box, state.acResults[ref.index], ref.index); });

        function updateAcSummary() {
          var cur = reqCriteria(state);
          clearNode(summaryEl);
          summaryEl.appendChild(api.h('h3', null, 'Критерии завершения'));
          summaryEl.appendChild(api.h('p', null,
            api.h('strong', null, 'История: '), cur.story ? '✓ проверена и связана с F1' : '✗ ещё не проверена (нужны верные роль, действие, ценность)'));
          summaryEl.appendChild(api.h('p', null,
            api.h('strong', null, 'Принято AC: '), (cur.countOk ? '✓ ' : '✗ ') + cur.accepted.length + ' из ' + cur.need + ' (разные фикстуры, у каждого — источник)'));
          if (state.level === 'advanced') {
            summaryEl.appendChild(api.h('p', null, api.h('strong', null, 'Граничный сценарий: '), (cur.boundaryOk ? '✓ есть' : '✗ пока нет') + ' (нужен FX3, FX4, FX5 или FX10)'));
            summaryEl.appendChild(api.h('p', null, api.h('strong', null, 'Негативный сценарий: '), (cur.negativeOk ? '✓ есть' : '✗ пока нет') + ' (нужен FX7, FX8, FX9 или FX11)'));
          } else {
            summaryEl.appendChild(api.h('p', { class: 'small muted' }, 'Базовый уровень: достаточно 2 принятых AC на разных фикстурах; граница и негатив не обязательны.'));
          }
          if (cur.accepted.length) {
            var ul = api.h('ul', { class: 'small' });
            cur.accepted.forEach(function (a) {
              var chip = getThen(a.res.then);
              ul.appendChild(api.h('li', null, 'AC' + a.slot + ': ' + a.res.given + ' → ' + (chip ? chip.label : a.res.then) + ' · источник ' + a.res.fact + ' · ' + (BOUNDARY_FX.indexOf(a.res.given) !== -1 ? 'граница' : (NEGATIVE_FX.indexOf(a.res.given) !== -1 ? 'негатив' : 'основной сценарий'))));
            });
            summaryEl.appendChild(ul);
          }
          summaryEl.appendChild(api.h('p', { class: 'small muted' }, cur.ok ? 'Критерий выполнен — результат фиксируется в досье.' : 'Результат фиксируется автоматически, когда выполнены все условия выше.'));
        }

        function buildAcCard(index) {
          var a = state.acs[index];
          var res = state.acResults[index];
          var card = api.h('fieldset', { class: 't04-stmt' });
          card.appendChild(api.h('legend', null, 'AC ' + (index + 1)));
          var meta = api.h('p', { class: 'small muted' }, 'Один When — один наблюдаемый Then; выберите отдельную фикстуру и факт-источник.');
          card.appendChild(meta);

          var grid = api.h('div', { class: 't04-grid grid-2' });
          // Given
          var givenId = 't04-ac-' + index + '-given';
          var givenSel = api.h('select', { id: givenId });
          givenSel.appendChild(api.h('option', { value: '' }, '— выберите фикстуру —'));
          FIXTURES.forEach(function (fx) {
            var tag = fx.tags.indexOf('boundary') !== -1 ? ' · граница' : (fx.tags.indexOf('negative') !== -1 ? ' · негатив' : '');
            givenSel.appendChild(api.h('option', { value: fx.id }, fx.id + ' · ' + fx.title + tag));
          });
          givenSel.value = a.given;
          var preview = api.h('pre', { class: 't04-pre', id: 't04-ac-' + index + '-preview' });
          preview.textContent = fixturePreviewText(getFixture(a.given));
          grid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: givenId }, 'Given — входная фикстура'), givenSel, preview));

          // When
          var whenId = 't04-ac-' + index + '-when';
          var whenSel = null;
          if (state.level === 'basic') {
            a.when = 'build';
            grid.appendChild(api.h('div', { class: 'field' },
              api.h('span', { class: 'small', style: { fontWeight: '600' } }, 'When — действие'),
              api.h('p', { class: 't04-pre' }, 'движок собирает презентацию'),
              api.h('span', { class: 'small muted' }, 'В базовом уровне When предзаполнен.')
            ));
          } else {
            whenSel = api.h('select', { id: whenId });
            whenSel.appendChild(api.h('option', { value: '' }, '— выберите действие —'));
            WHEN_OPTIONS.forEach(function (o) { whenSel.appendChild(api.h('option', { value: o.value }, o.label)); });
            whenSel.value = a.when;
            grid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: whenId }, 'When — действие'), whenSel));
          }

          // Then
          var thenId = 't04-ac-' + index + '-then';
          var thenSel = api.h('select', { id: thenId });
          thenSel.appendChild(api.h('option', { value: '' }, '— выберите наблюдаемый исход —'));
          THEN_CHIPS.forEach(function (c) { thenSel.appendChild(api.h('option', { value: c.id }, c.label)); });
          thenSel.value = a.then;
          grid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: thenId }, 'Then — наблюдаемый исход'), thenSel));

          // Источник
          var factId = 't04-ac-' + index + '-fact';
          var factSel = api.h('select', { id: factId });
          factSel.appendChild(api.h('option', { value: '' }, '— выберите факт из интервью —'));
          var opened = state.openedFacts.filter(factIsReal);
          opened.forEach(function (f) { factSel.appendChild(api.h('option', { value: f }, REQ_FACT_SHORT[f] || f)); });
          factSel.value = a.fact;
          grid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: factId }, 'Источник — ID факта, который обосновывает AC'), factSel));

          card.appendChild(grid);

          var resultBox = api.h('div', { class: 't04-ac-result', role: 'status', 'aria-live': 'polite', tabindex: '-1', id: 't04-ac-' + index + '-result' });
          var verifyBtn = api.h('button', { type: 'button', class: 'btn primary' }, 'Проверить AC ' + (index + 1) + ' на движке');
          card.appendChild(api.h('div', { class: 't04-actions' }, verifyBtn));
          card.appendChild(resultBox);

          function invalidate() {
            state.acResults[index] = null;
            clearNotice();
            save();
            paintAcResult(resultBox, null, index);
            updateAcSummary();
          }
          givenSel.addEventListener('change', function () {
            a.given = givenSel.value;
            preview.textContent = fixturePreviewText(getFixture(a.given));
            invalidate();
          });
          if (whenSel) whenSel.addEventListener('change', function () { a.when = whenSel.value; invalidate(); });
          thenSel.addEventListener('change', function () { a.then = thenSel.value; invalidate(); });
          factSel.addEventListener('change', function () { a.fact = factSel.value; invalidate(); });

          verifyBtn.addEventListener('click', function () { verifyAc(index, resultBox); });
          return { index: index, card: card, box: resultBox };
        }

        function verifyAc(index, resultBox) {
          var a = state.acs[index];
          var when = state.level === 'basic' ? 'build' : a.when;
          var missing = [];
          if (!a.given) missing.push('Given');
          if (!when) missing.push('When');
          if (!a.then) missing.push('Then');
          if (!a.fact) missing.push('источник');
          if (missing.length) {
            state.acResults[index] = null;
            save();
            var msg = 'AC ' + (index + 1) + ' не проверен: заполните поля — ' + missing.join(', ') + '.';
            paintAcResult(resultBox, { passed: false, empty: true, message: msg, given: '', actual: '' }, index);
            api.setResult(msg, 'error');
            focusEl(resultBox);
            updateAcSummary();
            return;
          }
          state.acAttempts += 1;
          var fx = getFixture(a.given);
          var oracle = runMicroEngine(a.given);
          if (!fx || !oracle) {
            api.setResult('Неизвестная фикстура: выберите FX1–FX11.', 'error');
            return;
          }
          var whenOk = when === 'build';
          var chip = getThen(a.then);
          var thenTrap = !chip || Boolean(chip.trap);
          var thenMatches = !thenTrap && Boolean(chip.check(oracle));
          var sourceOk = fx.sources.indexOf(a.fact) !== -1 && factIsReal(a.fact) && state.openedFacts.indexOf(a.fact) !== -1;
          var dupWith = -1;
          var n = reqAcCount(state.level);
          for (var j = 0; j < n; j++) {
            var other = state.acResults[j];
            if (j !== index && other && other.passed && other.given === a.given) {
              if (other.then === state.acs[j].then && other.fact === state.acs[j].fact && (state.level === 'basic' || other.when === state.acs[j].when)) dupWith = j;
            }
          }
          var duplicate = dupWith !== -1;
          var passed = whenOk && !thenTrap && thenMatches && sourceOk && !duplicate;
          var reasons = [];
          if (!whenOk) {
            if (when === 'split') reasons.push('When «парсер вызывает split» описывает реализацию, а не наблюдаемое действие движка.');
            else if (when === 'beauty') reasons.push('When «слайды выглядят красиво» неизмерим и не является действием движка.');
            else reasons.push('When должен быть «движок собирает презентацию».');
          }
          if (thenTrap && chip) reasons.push(chip.trapNote);
          else if (!thenMatches) reasons.push('Then не совпал с фактическим результатом движка: ' + fx.actual + '. Сформулируйте Then по наблюдаемому результату.');
          if (!sourceOk) {
            var possibleSources = fx.sources.filter(function (f) { return factIsReal(f) && state.openedFacts.indexOf(f) !== -1; });
            if (!possibleSources.length) reasons.push('Для фикстуры ' + a.given + ' нужен факт ' + fx.sources.join(' или ') + ', но в интервью он не открыт. Выберите другую фикстуру или начните тренажёр заново.');
            else reasons.push('Источник ' + a.fact + ' не обосновывает поведение фикстуры ' + a.given + '. Сверьтесь с карточкой факта: какой факт требует именно это поведение?');
          }
          if (duplicate) reasons.push('Фикстура ' + a.given + ' уже используется в принятом AC ' + (dupWith + 1) + '. Возьмите другую фикстуру или границу.');
          var snapshot = {
            passed: passed, given: a.given, when: when, then: a.then, fact: a.fact, actual: fx.actual,
            checks: { whenOk: whenOk, thenObservable: !thenTrap, thenMatches: thenMatches, sourceOk: sourceOk, duplicate: duplicate },
            message: passed ? 'AC ' + (index + 1) + ' принят.' : 'AC ' + (index + 1) + ' не принят: ' + reasons.join(' ')
          };
          state.acResults[index] = snapshot;
          save();
          paintAcResult(resultBox, snapshot, index);
          updateAcSummary();
          if (passed) {
            api.setResult('AC ' + (index + 1) + ' принят: ' + (chip ? chip.label : a.then) + '.', 'ok');
            announce('AC ' + (index + 1) + ' принят.');
            focusEl(resultBox);
            maybeCompleteReq();
          } else {
            api.setResult('AC ' + (index + 1) + ' не принят: ' + reasons[0], 'error');
            announce('AC ' + (index + 1) + ' не принят. ' + reasons.join(' '));
            focusEl(resultBox);
          }
        }
      }

      /* ---------- Итоговый экран ---------- */

      function renderFinal() {
        var comp = state.completion || {};
        var checks = comp.autoChecks || {};
        var wrapEl = api.h('div', { class: 't04-stage-inner' });
        wrapEl.appendChild(api.h('h2', { tabindex: '-1' }, 'Итог: из боли — в проверяемое AC'));
        wrapEl.appendChild(api.h('div', { class: 'ok-box' },
          api.h('p', null, api.h('strong', null, '✓ ' + (comp.summary || 'Тренажёр пройден.'))),
          comp.detail ? api.h('p', { class: 'small' }, comp.detail) : null
        ));

        var interview = checks.interview || {};
        var evidence = checks.evidence || {};
        var acs = Array.isArray(checks.acs) ? checks.acs : [];
        var matrix = api.h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Матрица навыков' },
          api.h('table', { class: 'dossier-table' },
            api.h('caption', null, 'Матрица навыков по попытке'),
            api.h('thead', null, api.h('tr', null, api.h('th', { scope: 'col' }, 'Блок'), api.h('th', { scope: 'col' }, 'Результат'))),
            api.h('tbody', null,
              api.h('tr', null, api.h('th', { scope: 'row' }, 'Интервью'), api.h('td', null, 'Открыто фактов: ' + (interview.factCount || 0) + ' (' + (interview.facts || []).join(', ') + '); ловушек: ' + ((interview.traps || []).length) + '; бюджет: ' + (interview.asked || []).length + ' из ' + (interview.budget || 0))),
              api.h('tr', null, api.h('th', { scope: 'row' }, 'Доказательная база'), api.h('td', null, 'Верно ' + (evidence.correct || 0) + ' из ' + (evidence.total || 0) + '; попыток: ' + (evidence.attempts || 0) + (evidence.correct === evidence.total ? ' ✓' : ''))),
              api.h('tr', null, api.h('th', { scope: 'row' }, 'История'), api.h('td', null, '✓ проверена; роль/действие/ценность связаны с F1')),
              api.h('tr', null, api.h('th', { scope: 'row' }, 'AC'), api.h('td', null, 'Принято ' + acs.length + ' из ' + (checks.counts ? checks.counts.need : acs.length) + '; граничных: ' + (checks.counts ? checks.counts.boundary : 0) + '; негативных: ' + (checks.counts ? checks.counts.negative : 0)))
            )
          )
        );
        wrapEl.appendChild(matrix);

        if (acs.length) {
          var acTable = api.h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Принятые AC и фактический результат движка' },
            api.h('table', { class: 'dossier-table' },
              api.h('caption', null, 'Принятые AC: проверка на микродвижке'),
              api.h('thead', null, api.h('tr', null,
                api.h('th', { scope: 'col' }, 'AC'), api.h('th', { scope: 'col' }, 'Given'), api.h('th', { scope: 'col' }, 'Then'), api.h('th', { scope: 'col' }, 'Источник'), api.h('th', { scope: 'col' }, 'Фактический результат оракула')
              )),
              api.h('tbody', null, acs.map(function (a) {
                var chip = getThen(a.then);
                return api.h('tr', null,
                  api.h('th', { scope: 'row' }, 'AC' + a.slot),
                  api.h('td', null, a.given),
                  api.h('td', null, chip ? chip.label : a.then),
                  api.h('td', null, a.fact),
                  api.h('td', null, a.actual)
                );
              }))
            )
          );
          wrapEl.appendChild(acTable);
        }

        var open = (state.openedFacts || []).filter(function (id) { return id === 'F8'; });
        var exemplar = api.h('details', { class: 't04-details' },
          api.h('summary', null, 'Эталон: история и три AC (для самопроверки)'),
          api.h('p', { class: 'small' }, 'История: ' + STORY_EXEMPLAR + ' (источник F1).'),
          api.h('ul', { class: 'small' },
            api.h('li', null, 'AC1: Given FX3 «А / --- / --- / Б», When движок собирает презентацию, Then получается 2 слайда и пустой слайд не создаётся; источник F3/F9.'),
            api.h('li', null, 'AC2: Given FX4 «А / “ --- ” / Б», When движок собирает презентацию, Then строка « --- » с пробелами не делит слайд (1 слайд); источник F3.'),
            api.h('li', null, 'AC3: Given FX8 «пустой документ», When движок собирает презентацию, Then сборка завершается ошибкой «Нет слайдов»; источник F3/F9.')
          ),
          api.h('p', { class: 'small muted' }, 'В продвинутом уровне нужны три принятых AC, среди них хотя бы один граничный (FX3–FX5, FX10) и хотя бы один негативный (FX7–FX9, FX11).')
        );
        wrapEl.appendChild(exemplar);
        wrapEl.appendChild(api.h('p', { class: 'small muted' },
          'Открытые вопросы: ' + (open.length ? 'F8 / H1 — измерить долю открытий с телефона, прежде чем закладывать мобильный сценарий.' : 'F8 / H1 в этой попытке не открывался; при необходимости вернитесь к гипотезе о телефонах.') +
          ' Запись подготовлена для досье; проверьте ограничение вывода и решение в блоке ниже. Блок сохранения показывается сразу после завершения; после перезагрузки страницы для новой записи нажмите «Сбросить тренажёр».'));
        stageEl.appendChild(wrapEl);
      }

      if (state.completed) renderAll('stage');
      else if (state.step === 'ac' && reqCriteria(state).ok) doCompleteReq();
      else renderAll('stage');
    }
    return mount;
  }

  /* ======================================================================
   * Тренажёр 2: t04-nfr — «NFR-калибратор»
   * ====================================================================== */

  var STYLE_NFR = [
    '.t04-root{--t04-line:rgba(127,127,127,.4);--t04-soft:rgba(127,127,127,.09);--t04-accent:#2563eb;display:grid;gap:12px;width:100%;max-width:100%;min-width:0;line-height:1.45;overflow-wrap:anywhere}',
    '.t04-root *{box-sizing:border-box;min-width:0}',
    '.t04-root h2,.t04-root h3{line-height:1.25;margin:0 0 8px}',
    '.t04-root p{margin:0 0 8px}',
    '.t04-root p:last-child{margin-bottom:0}',
    '.t04-root .panel{border:1px solid var(--t04-line);border-radius:12px;padding:12px 14px}',
    '.t04-root .panel{border:1px solid var(--t04-line);border-radius:12px;padding:12px 14px}',
    '.t04-root .t04-topbar{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-end;justify-content:space-between}',
    '.t04-root .t04-topbar label{display:block;font-size:.85rem;font-weight:600;margin-bottom:2px}',
    '.t04-root select,.t04-root input[type="text"],.t04-root input[type="number"],.t04-root textarea{width:100%;max-width:100%;min-height:40px;padding:6px 8px;font:inherit;color:inherit;background:var(--t04-soft);border:1px solid var(--t04-line);border-radius:8px}',
    '.t04-root input[type="checkbox"],.t04-root input[type="radio"]{width:auto;min-height:0;margin:.25em 0 0;flex:0 0 auto;accent-color:var(--t04-accent)}',
    '.t04-root .t04-topbar select{width:auto;min-width:min(100%,270px)}',
    '.t04-root .btn{min-height:40px}',
    '.t04-root button{cursor:pointer}',
    '.t04-root button:disabled,.t04-root select:disabled,.t04-root input:disabled{opacity:.62;cursor:not-allowed}',
    '.t04-root :focus-visible{outline:3px solid var(--t04-accent);outline-offset:2px}',
    '.t04-root .badge{display:inline-block;border:1px solid var(--t04-line);border-radius:999px;padding:1px 8px;font-size:.8rem;line-height:1.5;white-space:normal}',
    '.t04-root .ok-box,.t04-root .error-box,.t04-root .warn-box{padding:10px 12px;border:1px solid var(--t04-line);border-left-width:4px;border-radius:8px}',
    '.t04-root .muted{opacity:.8}',
    '.t04-root .small{font-size:.86rem}',
    '.t04-root .t04-grid{display:grid;gap:10px 12px;grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.t04-root .t04-grid-3{grid-template-columns:repeat(3,minmax(0,1fr))}',
    '.t04-root .field{display:grid;gap:4px;align-content:start}',
    '.t04-root .field>label,.t04-root .field>.t04-label{font-size:.88rem;font-weight:600}',
    '.t04-root .t04-sub{border:1px solid var(--t04-line);border-radius:12px;padding:12px 14px;display:grid;gap:8px;margin:0 0 12px}',
    '.t04-root .t04-sub>.badge{align-self:start}',
    '.t04-root .t04-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:4px}',
    '.t04-root .t04-check{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border:1px solid var(--t04-line);border-radius:8px;min-height:40px}',
    '.t04-root .t04-checks{display:grid;gap:6px;grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.t04-root .t04-preview{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--t04-soft);border:1px dashed var(--t04-line);border-radius:8px;padding:8px 10px;font-size:.9rem}',
    '.t04-root .t04-brief{white-space:pre-wrap;border-left:4px solid var(--t04-line);padding:2px 0 2px 10px;margin:0}',
    '.t04-root .t04-details{border:1px dashed var(--t04-line);border-radius:10px;padding:8px 10px}',
    '.t04-root .t04-details>summary{cursor:pointer;font-weight:600}',
    '.t04-root .t04-mini{display:grid;gap:4px;grid-template-columns:repeat(3,minmax(0,1fr));padding:0;margin:6px 0 0;list-style:none;font-size:.86rem}',
    '.t04-root .t04-mini li{border:1px solid var(--t04-line);border-radius:8px;padding:6px 8px}',
    '.t04-root code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.92em;overflow-wrap:anywhere}',
    '.t04-root .t04-fb{border:1px solid var(--t04-line);border-radius:8px;padding:8px 10px;font-size:.9rem}',
    '.t04-root .t04-fb:empty{padding:0;border:0}',
    '.t04-root .t04-fb.is-ok{border-left:4px solid currentColor}',
    '.t04-root .t04-fb.is-bad{border-left:4px solid currentColor}',
    '.t04-root .t04-fb ul{margin:4px 0 0;padding-left:20px}',
    '@media (max-width:760px){.t04-root .t04-grid,.t04-root .t04-grid-3,.t04-root .t04-checks,.t04-root .t04-mini{grid-template-columns:minmax(0,1fr)}.t04-root .t04-topbar select{min-width:0;width:100%}}',
    '@media (max-width:600px){.t04-root .btn{min-height:44px}.t04-root .t04-actions .btn{flex:1 1 100%}}',
    '@media (prefers-reduced-motion:reduce){.t04-root *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}'
  ].join('\n');

  var NFR_ISO = [
    { value: 'functional', label: 'Функциональная пригодность (functional suitability)' },
    { value: 'performance', label: 'Производительность (performance efficiency)' },
    { value: 'compatibility', label: 'Совместимость (compatibility)' },
    { value: 'interaction', label: 'Interaction capability (взаимодействие)' },
    { value: 'reliability', label: 'Надёжность (reliability)' },
    { value: 'security', label: 'Security (защищённость)' },
    { value: 'maintainability', label: 'Сопровождаемость (maintainability)' },
    { value: 'flexibility', label: 'Гибкость (flexibility)' },
    { value: 'safety', label: 'Safety (безопасность / недопустимый риск)' },
    { value: 'practicality', label: 'Практичность (practicality)' },
    { value: 'portability', label: 'Портативность (portability)' }
  ];
  var NFR_METHODS = [
    { value: 'test', label: 'test — контролируемый прогон с замером' },
    { value: 'demonstration', label: 'demonstration — демонстрация поведения' },
    { value: 'inspection', label: 'inspection — экспертиза документа или кода' },
    { value: 'analysis', label: 'analysis — анализ или моделирование' },
    { value: 'llm', label: 'попросить LLM проверить' }
  ];
  var NFR_PERCENTILES = [
    { value: 'p50', label: 'p50 (медиана)' },
    { value: 'p95', label: 'p95 (95-й процентиль)' },
    { value: 'p99', label: 'p99 (99-й процентиль)' },
    { value: 'none', label: 'не нужен (счёт по выборке)' }
  ];
  var NFR_SOURCES = [
    { value: 'brief', label: 'Карточка брифа (учебная)' },
    { value: 'llm', label: 'LLM-черновик' },
    { value: 'none', label: 'Нет источника — согласовать с заказчиком' }
  ];
  var NFR_BRIEFS = {
    B1: {
      id: 'B1', title: 'B1 · Скорость сборки (из карточки F6)',
      text: '«30 слайдов собираются ≤ 1 с (p95) на ноутбуке кафедры (4 ядра, 8 ГБ, Chromium), конспект ≤ 1 МБ, 20 повторений».',
      characteristic: 'performance', metric: 'build_time',
      metrics: [
        { value: 'build_time', label: 'Время сборки презентации из конспекта' },
        { value: 'html_size', label: 'Размер итогового HTML-файла' },
        { value: 'slide_count', label: 'Количество слайдов в конспекте' },
        { value: 'authors', label: 'Число авторов курса' }
      ],
      operator: '≤', value: 1, unit: 's',
      units: [{ value: 's', label: 'с (секунда)' }, { value: 'ms', label: 'мс' }, { value: 'slides', label: 'слайдов' }, { value: 'mb', label: 'МБ' }],
      percentile: 'p95',
      conditions: [
        { id: 'data', label: '30 слайдов, конспект ≤ 1 МБ' },
        { id: 'env', label: 'ноутбук кафедры: 4 ядра, 8 ГБ, Chromium' },
        { id: 'runs', label: '20 повторений' },
        { id: 'mobile', label: 'открытие с телефона' },
        { id: 'inet', label: 'нестабильный интернет в аудитории' }
      ],
      correctConditions: ['data', 'env', 'runs'],
      method: 'test', source: 'brief',
      charError: 'B1 — производительность (performance efficiency): время сборки.',
      pctError: 'Для B1 нужен p95: «не дольше 1 секунды» без процентиля не описывает хвост распределения.',
      exemplar: 'Производительность (performance efficiency): время сборки презентации ≤ 1 с (p95) при условиях: 30 слайдов, конспект ≤ 1 МБ; ноутбук кафедры (4 ядра, 8 ГБ, Chromium); 20 повторений. Метод: test. Источник: карточка брифа B1 (учебная).'
    },
    B2: {
      id: 'B2', title: 'B2 · Автор с первого раза (из F9)',
      text: '«Автор без инструкции собирает и скачивает HTML для своих 40 слайдов с первого раза; проверка на 5 авторах, ≥ 4 из 5 справляются за 15 минут».',
      characteristic: 'interaction', metric: 'author_success',
      metrics: [
        { value: 'author_success', label: 'Доля авторов, самостоятельно собравших и скачавших HTML для своих 40 слайдов с первого раза' },
        { value: 'build_time', label: 'Время сборки HTML' },
        { value: 'support', label: 'Число обращений в поддержку' },
        { value: 'slide_count', label: 'Количество слайдов в конспекте' }
      ],
      operator: '≥', value: 4, unit: 'authors5',
      units: [{ value: 'authors5', label: 'авторов из 5' }, { value: 'percent', label: '%' }, { value: 'minutes', label: 'минут' }, { value: 'slides', label: 'слайдов' }],
      percentile: 'none',
      conditions: [
        { id: 'sample', label: '5 авторов без инструкции' },
        { id: 'task', label: '40 слайдов: собрать и скачать HTML с первого раза' },
        { id: 'limit', label: 'лимит 15 минут на автора' },
        { id: 'phone', label: 'открытие с телефона' },
        { id: 'sla', label: 'доступность 99,9% SLA' }
      ],
      correctConditions: ['sample', 'task', 'limit'],
      method: 'test', source: 'brief',
      charError: 'B2 — interaction capability (взаимодействие), а не «практичность»/usability из редакции 2011.',
      pctError: 'Здесь считается доля авторов (4 из 5), а не процентиль времени: выберите «не нужен».',
      exemplar: 'Interaction capability: доля авторов, самостоятельно собравших и скачавших HTML для 40 слайдов с первого раза, ≥ 4 авторов из 5 (процентиль не нужен) при условиях: 5 авторов без инструкции; 40 слайдов, сборка и скачивание HTML; лимит 15 минут на автора. Метод: test (контролируемое задание). Источник: карточка брифа B2 (учебная).'
    },
    B3: {
      id: 'B3', title: 'B3 · Некорректные конспекты (fault tolerance)',
      text: '«20 заведомо некорректных конспектов (незакрытый блок, битый quiz, пустой файл) не роняют движок; на каждом — сообщение с номером строки за ≤ 200 мс, 20/20».',
      characteristic: 'reliability', metric: 'bad_docs',
      metrics: [
        { value: 'bad_docs', label: 'Доля некорректных конспектов, обработанных без падения и с сообщением с номером строки' },
        { value: 'build_time', label: 'Среднее время сборки корректного конспекта' },
        { value: 'authors', label: 'Доля авторов, довольных интерфейсом' },
        { value: 'slides', label: 'Число слайдов в корректном конспекте' }
      ],
      operator: '=', value: 20, unit: 'of20',
      units: [{ value: 'of20', label: 'из 20 конспектов' }, { value: 'percent', label: '%' }, { value: 'ms', label: 'мс' }, { value: 'slides', label: 'слайдов' }],
      percentile: 'none',
      conditions: [
        { id: 'set', label: '20 заведомо некорректных конспектов (незакрытый блок, битый quiz, пустой файл)' },
        { id: 'time', label: 'сообщение с номером строки за ≤ 200 мс на каждый' },
        { id: 'nofail', label: 'движок не падает и не создаёт частичный HTML' },
        { id: 'authors', label: '5 авторов без инструкции' },
        { id: 'inet', label: 'нестабильный интернет в аудитории' }
      ],
      correctConditions: ['set', 'time', 'nofail'],
      method: 'test', source: 'brief',
      charError: 'B3 — надёжность (reliability), fault tolerance: движок не падает на некорректных входах.',
      pctError: 'Здесь счёт 20 из 20, а не процентиль: выберите «не нужен».',
      exemplar: 'Надёжность (reliability): доля некорректных конспектов, обработанных без падения и с сообщением с номером строки, = 20 из 20 (100%; процентиль не нужен) при условиях: 20 заведомо некорректных конспектов; сообщение с номером строки за ≤ 200 мс на каждый; движок не падает и не создаёт частичный HTML. Метод: test. Источник: карточка брифа B3 (учебная).'
    },
    B4: {
      id: 'B4', title: 'B4 · XSS-строки в конспекте',
      text: '«12 XSS-строк в конспекте (например, <script>alert(1)</script>, <img onerror=…>) не исполняются в собранной презентации; все 12 выводятся текстом».',
      characteristic: 'security', metric: 'xss',
      metrics: [
        { value: 'xss', label: 'Доля XSS-строк, выведенных текстом и не исполненных в собранной презентации' },
        { value: 'build_time', label: 'Время сборки HTML' },
        { value: 'slides', label: 'Число слайдов' },
        { value: 'warnings', label: 'Число показанных предупреждений' }
      ],
      operator: '=', value: 12, unit: 'of12',
      units: [{ value: 'of12', label: 'из 12 строк' }, { value: 'percent', label: '%' }, { value: 'ms', label: 'мс' }, { value: 'slides', label: 'слайдов' }],
      percentile: 'none',
      conditions: [
        { id: 'set', label: '12 XSS-строк, включая <script> и <img onerror>' },
        { id: 'browser', label: 'собранная презентация открывается в браузере' },
        { id: 'check', label: 'все 12 строк выводятся текстом и не исполняются' },
        { id: 'authors', label: '5 авторов без инструкции' },
        { id: 'inet', label: 'нестабильный интернет в аудитории' }
      ],
      correctConditions: ['set', 'browser', 'check'],
      method: 'test', source: 'brief',
      charError: 'B4 — security (защищённость): XSS-строки не исполняются.',
      pctError: 'Здесь счёт 12 из 12, а не процентиль: выберите «не нужен».',
      exemplar: 'Security (защищённость): доля XSS-строк, выведенных текстом и не исполненных в собранной презентации, = 12 из 12 (процентиль не нужен) при условиях: 12 XSS-строк, включая <script> и <img onerror>; собранная презентация открывается в браузере; все 12 строк выводятся текстом и не исполняются. Метод: test. Источник: карточка брифа B4 (учебная).'
    },
    B5: {
      id: 'B5', title: 'B5 · Ловушка: «доступность 99,9% SLA»',
      text: '«Доступность 99,9% (SLA)» — черновик от LLM; в брифе и реестре источников этого обязательства нет.',
      trap: true
    }
  };

  function nfrRequired(level) { return level === 'advanced' ? ['B2', 'B3', 'B4', 'B5'] : ['B1']; }
  function nfrOption(list, value) { return optionLabel(list, value); }
  function nfrCondLabels(brief, ids) {
    var labels = [];
    (ids || []).forEach(function (id) {
      for (var i = 0; i < brief.conditions.length; i++) if (brief.conditions[i].id === id) labels.push(brief.conditions[i].label);
    });
    return labels;
  }
  function nfrBoundText(brief, form) {
    var op = form.operator || '…';
    var val = str(form.value) === '' ? '…' : str(form.value);
    var unit = nfrOption(brief.units, form.unit) || '…';
    var pct = form.percentile ? (nfrOption(NFR_PERCENTILES, form.percentile) || '…') : '…';
    return op + ' ' + val + ' ' + unit + ', ' + pct;
  }
  function nfrPreview(id, form) {
    var b = NFR_BRIEFS[id];
    if (b.trap) {
      var src = nfrOption(NFR_SOURCES, form.source) || '…';
      var dec = form.decision === 'include' ? 'включить как обязательство' : (form.decision === 'clarify' ? 'согласовать с заказчиком, пока не включать' : (form.decision === 'delete' ? 'удалить как ненужное' : '…'));
      return 'Черновик: «Доступность 99,9% (SLA)». Источник: ' + src + '. Решение: ' + dec + '.';
    }
    var ch = nfrOption(NFR_ISO, form.characteristic) || '…';
    var met = nfrOption(b.metrics, form.metric) || '…';
    var conds = nfrCondLabels(b, form.conditions);
    var condText = conds.length ? conds.join('; ') : '…';
    var method = nfrOption(NFR_METHODS, form.method) || '…';
    var source = nfrOption(NFR_SOURCES, form.source) || '…';
    return ch + ': ' + met + ' — ' + nfrBoundText(b, form) + '. Условия: ' + condText + '. Метод: ' + method + '. Источник: ' + source + '.';
  }
  function freshNfrForm(id, level) {
    var f = { characteristic: '', metric: '', operator: '', value: '', unit: '', percentile: '', conditions: [], method: '', source: '', decision: '' };
    if (id === 'B5') { f.source = ''; f.decision = ''; return f; }
    if (level !== 'advanced' && id === 'B1') {
      f.characteristic = NFR_BRIEFS.B1.characteristic;
      f.metric = NFR_BRIEFS.B1.metric;
    }
    return f;
  }
  function freshNfr(level) {
    var lvl = level === 'advanced' ? 'advanced' : 'basic';
    var forms = {};
    ['B1', 'B2', 'B3', 'B4', 'B5'].forEach(function (id) { forms[id] = freshNfrForm(id, lvl); });
    return { v: 1, level: lvl, forms: forms, results: {}, attempts: {}, completed: false, completion: null };
  }
  function normalizeNfr(raw) {
    if (!raw || typeof raw !== 'object') return freshNfr('basic');
    var lvl = raw.level === 'advanced' ? 'advanced' : 'basic';
    var s = freshNfr(lvl);
    ['B1', 'B2', 'B3', 'B4', 'B5'].forEach(function (id) {
      var src = raw.forms && raw.forms[id] && typeof raw.forms[id] === 'object' ? raw.forms[id] : null;
      if (!src) return;
      var f = s.forms[id];
      f.characteristic = str(src.characteristic);
      f.metric = str(src.metric);
      f.operator = str(src.operator);
      f.value = str(src.value);
      f.unit = str(src.unit);
      f.percentile = str(src.percentile);
      f.conditions = Array.isArray(src.conditions) ? src.conditions.filter(function (x) { return typeof x === 'string'; }) : [];
      f.method = str(src.method);
      f.source = str(src.source);
      f.decision = str(src.decision);
    });
    s.results = raw.results && typeof raw.results === 'object' ? raw.results : {};
    s.attempts = raw.attempts && typeof raw.attempts === 'object' ? raw.attempts : {};
    s.completed = Boolean(raw.completed) && raw.completion && typeof raw.completion === 'object';
    s.completion = s.completed ? JSON.parse(JSON.stringify(raw.completion)) : null;
    return s;
  }

  function checkNfrBrief(id, form) {
    var b = NFR_BRIEFS[id];
    var errors = [];
    if (b.trap) {
      if (form.source !== 'none') errors.push('У «99,9% SLA» нет источника: это черновик LLM, а не карточка брифа. Не выдавайте его за обязательство.');
      if (form.decision !== 'clarify') {
        if (form.decision === 'include') errors.push('Нельзя включать 99,9% SLA как обязательство без источника: порог и условия никто не согласовал.');
        else if (form.decision === 'delete') errors.push('Удалять тоже рано: сначала согласуйте с заказчиком, нужна ли такая доступность.');
        else errors.push('Выберите решение: согласовать с заказчиком, пока не включать.');
      }
      return { pass: errors.length === 0, errors: errors };
    }
    if (!form.characteristic) errors.push('Не выбрана характеристика ISO/IEC 25010:2023.');
    else if (form.characteristic !== b.characteristic) {
      var extra = (form.characteristic === 'practicality' || form.characteristic === 'portability') ? ' В ISO/IEC 25010:2023 таких характеристик нет: это редакция 2011 года. ' : ' ';
      errors.push('Характеристика: ' + extra + b.charError);
    }
    if (!form.metric) errors.push('Не выбрана метрика.');
    else if (form.metric !== b.metric) errors.push('Метрика: выбранная метрика не измеряет свойство из брифа ' + id + '.');
    if (!form.operator || !str(form.value) || !form.unit) errors.push('Порог: заполните оператор, число и единицу.');
    else {
      var numOk = !isNaN(Number(form.value)) && Number(form.value) === b.value;
      if (form.operator !== b.operator || !numOk || form.unit !== b.unit) {
        errors.push('Порог/единица: не совпадает с брифом. Ожидается ' + b.operator + ' ' + b.value + ' (' + nfrOption(b.units, b.unit) + ').');
      }
    }
    if (!form.percentile) errors.push('Не выбран процентиль (или «не нужен»).');
    else if (form.percentile !== b.percentile) errors.push('Процентиль: ' + b.pctError);
    var chosen = Array.isArray(form.conditions) ? form.conditions : [];
    var missing = b.correctConditions.filter(function (c) { return chosen.indexOf(c) === -1; });
    var extraConds = chosen.filter(function (c) { return b.correctConditions.indexOf(c) === -1; });
    if (missing.length) errors.push('Не выбраны обязательные условия: ' + nfrCondLabels(b, missing).join('; ') + '.');
    if (extraConds.length) errors.push('Лишние условия (их нет в брифе): ' + nfrCondLabels(b, extraConds).join('; ') + '.');
    if (!form.method) errors.push('Не выбран метод проверки.');
    else if (form.method !== b.method) {
      if (form.method === 'llm') errors.push('Метод: LLM-проверка — не измерение и не независимый оракул; нужен контролируемый test.');
      else errors.push('Метод: «' + (nfrOption(NFR_METHODS, form.method) || form.method) + '» не даёт замера метрики. Нужен test — контролируемый прогон с замером.');
    }
    if (!form.source) errors.push('Не выбран источник.');
    else if (form.source !== b.source) errors.push('Источник: числа и порог взяты из карточки брифа ' + id + ' (учебной); LLM-черновик или «нет источника» не подходят.');
    return { pass: errors.length === 0, errors: errors };
  }

  function buildNfrCompletion(state, hintsUsed) {
    var required = nfrRequired(state.level);
    var nfrRequiredIds = required.filter(function (id) { return id !== 'B5'; });
    var accepted = nfrRequiredIds.filter(function (id) { return state.results[id] && state.results[id].pass; });
    var statements = [];
    var refs = [];
    var briefReport = {};
    required.forEach(function (id) {
      var f = state.forms[id];
      var text = nfrPreview(id, f);
      if (id === 'B5') {
        statements.push('B5: «99,9% SLA» — нет источника, согласовать с заказчиком и не включать как обязательство.');
        refs.push('B5');
      } else {
        statements.push(id + ': ' + text);
        refs.push(id);
      }
      briefReport[id] = { pass: true, form: JSON.parse(JSON.stringify(f)) };
    });
    if (state.level === 'basic') refs.push('F6');
    else refs.push('F9');
    var nfrCount = state.level === 'advanced' ? 3 : 1;
    var summary = 'NFR-калибратор: ' + (nfrCount === 1 ? 'собрано 1 измеримое NFR.' : 'собрано 3 измеримых NFR, ловушка B5 отклонена и отправлена на согласование.');
    var detail = 'Уровень: ' + levelLabel(state.level) + '. Проверены характеристика ISO/IEC 25010:2023, метрика, порог, процентиль, условия, метод и источник.';
    var entry = {
      type: 'requirement',
      method: 'nfr-calibration',
      requirementOrRisk: { text: statements.join(' '), refs: refs },
      expected: state.level === 'advanced'
        ? 'B2 — interaction capability (≥ 4 из 5 авторов, 40 слайдов, лимит 15 минут, test, карточка брифа); B3 — reliability (20 из 20 некорректных конспектов, сообщение ≤ 200 мс, test); B4 — security (12 из 12 XSS-строк, test); B5 — нет источника → согласовать, не включать.'
        : 'B1 — performance efficiency: время сборки ≤ 1 с (p95), 30 слайдов, конспект ≤ 1 МБ, ноутбук кафедры (4 ядра, 8 ГБ, Chromium), 20 повторений, test, источник — карточка брифа.',
      observed: 'Принято обязательных NFR: ' + accepted.length + ' из ' + nfrRequiredIds.length + (state.level === 'advanced' ? '; B5: источник «нет», решение «согласовать, не включать».' : '; B1: все поля совпали с эталоном брифа.'),
      conditions: {
        version: 'ISO/IEC 25010:2023; тренажёр t04-nfr v1',
        env: 'браузер, офлайн; учебные брифы B1–B5, сверка 31.12.2026'
      },
      status: 'passed',
      decision: 'no_decision',
      limitation: 'Проверены только структура NFR и соответствие учебным брифам; реальные замеры p95, XSS-прогоны и доступность не выполнялись, числа взяты из карточек, а не подтверждены полевыми испытаниями.',
      provenance: 'own'
    };
    var autoChecks = {
      level: state.level,
      briefs: briefReport,
      counts: { accepted: accepted.length, required: nfrRequiredIds.length, nfr: nfrCount },
      trapB5: state.level === 'advanced' ? { source: state.forms.B5.source, decision: state.forms.B5.decision, passed: Boolean(state.results.B5 && state.results.B5.pass) } : null,
      attempts: JSON.parse(JSON.stringify(state.attempts || {})),
      rubricSelf: 'не автоматизируется: смысл и обоснованность порога проверяются по рубрике/преподавателем',
      hintsUsed: Number(hintsUsed) || 0
    };
    return { summary: summary, detail: detail, entry: entry, autoChecks: autoChecks };
  }

  function makeNfrTrainer() {
    function mount(root, api) {
      var state = normalizeNfr(api.loadState(null));
      var wrapEl;
      var topBar;
      var bodyEl;

      root.appendChild(api.h('style', { text: STYLE_NFR }));
      wrapEl = api.h('div', { class: 't04-root t04-nfr' });
      topBar = api.h('div', { class: 't04-topbar' });
      bodyEl = api.h('div', { class: 't04-stage' });
      wrapEl.appendChild(topBar);
      wrapEl.appendChild(bodyEl);
      root.appendChild(wrapEl);

      function save() { api.saveState(state); }
      function focusHeading() {
        var hd = bodyEl.querySelector('h2');
        if (hd) focusEl(hd);
      }

      function doCompleteNfr() {
        if (state.completed) return;
        var payload;
        try {
          payload = buildNfrCompletion(state, typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0);
          api.complete(payload);
        } catch (err) {
          api.setResult('Не удалось записать результат: ' + (err && err.message ? err.message : 'ошибка'), 'error');
          return;
        }
        state.completed = true;
        state.completion = { summary: payload.summary, detail: payload.detail, autoChecks: payload.autoChecks };
        save();
        api.setResult('Критерий достигнут: ' + payload.summary + ' Запись подготовлена для досье.', 'ok');
        renderAll();
      }

      function nfrAllPassed() {
        var required = nfrRequired(state.level);
        return required.every(function (id) { return state.results[id] && state.results[id].pass; });
      }

      function renderTop() {
        clearNode(topBar);
        var sel = api.h('select', { id: 't04-nfr-level', disabled: state.completed },
          api.h('option', { value: 'basic', selected: state.level === 'basic' }, 'Базовый: 1 карточка B1, часть полей предзаполнена'),
          api.h('option', { value: 'advanced', selected: state.level === 'advanced' }, 'Продвинутый: B2, B3, B4 + ловушка B5')
        );
        sel.value = state.level;
        sel.addEventListener('change', function () {
          var next = sel.value === 'advanced' ? 'advanced' : 'basic';
          if (next === state.level) return;
          var hasWork = state.completed || Object.keys(state.results || {}).length > 0 || Object.keys(state.attempts || {}).length > 0 ||
            nfrRequired(state.level).some(function (id) {
              var f = state.forms[id] || {};
              return Boolean(f.operator || f.value || f.unit || f.percentile || (f.conditions && f.conditions.length) || f.method || f.source || f.decision);
            });
          if (hasWork && !window.confirm('Сменить уровень? Текущий прогресс этого тренажёра будет сброшен.')) {
            sel.value = state.level;
            return;
          }
          state = freshNfr(next);
          save();
          api.setResult('Выбран ' + levelLabel(next) + ' уровень. Прогресс сброшен.', 'info');
          renderAll();
          focusHeading();
        });
        topBar.appendChild(api.h('div', null, api.h('label', { for: 't04-nfr-level' }, 'Уровень сложности'), sel));
        topBar.appendChild(api.h('div', { class: 'small muted' },
          api.h('span', { class: 'badge' }, 'Учебные брифы B1–B5'),
          ' ',
          api.h('span', { class: 'badge' }, 'Числа не придумываются — они в брифе'),
          state.completed ? api.h('div', { class: 'small muted' }, 'Для новой попытки нажмите «Сбросить тренажёр» вверху.') : null
        ));
      }

      function renderAll() {
        clearNode(bodyEl);
        renderTop();
        if (state.completed) renderNfrFinal();
        else renderNfrWorkspace();
      }

      function renderNfrFinal() {
        var comp = state.completion || {};
        var checks = comp.autoChecks || {};
        var box = api.h('div', { class: 't04-stage-inner' });
        box.appendChild(api.h('h2', { tabindex: '-1' }, 'Итог: измеримые NFR собраны'));
        box.appendChild(api.h('div', { class: 'ok-box' },
          api.h('p', null, api.h('strong', null, '✓ ' + (comp.summary || 'Тренажёр пройден.'))),
          comp.detail ? api.h('p', { class: 'small' }, comp.detail) : null
        ));
        var briefs = checks.briefs || {};
        Object.keys(briefs).forEach(function (id) {
          var b = NFR_BRIEFS[id];
          var f = briefs[id].form;
          box.appendChild(api.h('div', { class: 't04-sub panel' },
            api.h('h3', null, b.title),
            api.h('p', { class: 't04-preview' }, nfrPreview(id, f)),
            id === 'B5'
              ? api.h('p', { class: 'small' }, api.h('strong', null, 'Открытый вопрос: '), 'нужна ли заказчику доступность 99,9% SLA? Пока обязательство не включается: у него нет источника.')
              : api.h('p', { class: 'small muted' }, 'Эталон: ' + b.exemplar)
          ));
        });
        if (state.level === 'basic') {
          box.appendChild(api.h('p', { class: 'small' }, api.h('strong', null, 'Открытый вопрос: '), 'подтвердить у заказчика, что ноутбук кафедры (4 ядра, 8 ГБ, Chromium) и конспект ≤ 1 МБ — реальные условия приёмки.'));
        }
        box.appendChild(api.h('p', { class: 'small muted' }, 'Запись подготовлена для досье; проверьте ограничение вывода и решение в блоке ниже. Блок сохранения показывается сразу после завершения; после перезагрузки страницы для новой записи нажмите «Сбросить тренажёр».'));
        bodyEl.appendChild(box);
      }

      function renderNfrWorkspace() {
        var box = api.h('div', { class: 't04-stage-inner' });
        box.appendChild(api.h('h2', { tabindex: '-1' }, 'NFR-калибратор: соберите измеримое требование'));
        box.appendChild(api.h('p', { class: 'muted' },
          'NFR = характеристика ISO/IEC 25010:2023 + метрика + порог с процентилем + условия измерения + метод проверки + источник. Числа берутся из брифа заказчика, а не придумываются аналитиком.'));
        box.appendChild(api.h('p', { class: 'small muted', html: 'Обязательные элементы: <code>' + api.esc('характеристика + метрика + порог + процентиль + условия + метод + источник') + '</code>. Пустые поля и значения не из брифа не принимаются.' }));

        var legend = api.h('details', { class: 't04-details' },
          api.h('summary', null, 'Шпаргалка: 9 характеристик ISO/IEC 25010:2023 (и два дистрактора из редакции 2011)'),
          api.h('ul', { class: 't04-mini' },
            api.h('li', null, api.h('strong', null, 'Functional suitability'), ' — что система делает.'),
            api.h('li', null, api.h('strong', null, 'Performance efficiency'), ' — скорость и ресурсы.'),
            api.h('li', null, api.h('strong', null, 'Compatibility'), ' — сосуществование и обмен.'),
            api.h('li', null, api.h('strong', null, 'Interaction capability'), ' — удобство взаимодействия (в 2011 — usability).'),
            api.h('li', null, api.h('strong', null, 'Reliability'), ' — работа без отказов, fault tolerance.'),
            api.h('li', null, api.h('strong', null, 'Security'), ' — защищённость данных и функций.'),
            api.h('li', null, api.h('strong', null, 'Maintainability'), ' — стоимость изменений.'),
            api.h('li', null, api.h('strong', null, 'Flexibility'), ' — адаптация (в 2011 — portability).'),
            api.h('li', null, api.h('strong', null, 'Safety'), ' — отсутствие недопустимого риска.')
          ),
          api.h('p', { class: 'small muted' }, '«Практичность» и «портативность» — названия из редакции 2011 года; в 2023 их заменили interaction capability и flexibility. В 2023 году характеристик девять.')
        );
        box.appendChild(legend);

        var required = nfrRequired(state.level);
        if (state.level === 'basic') {
          box.appendChild(api.h('div', { class: 'warn-box small' },
            api.h('strong', null, 'Базовый уровень: '), 'карточка B1. Характеристика и метрика предзаполнены — проверьте их и соберите остальные поля. Подсказка: порог и процентиль — из брифа.'
          ));
        } else {
          box.appendChild(api.h('div', { class: 'warn-box small' },
            api.h('strong', null, 'Продвинутый уровень: '), 'B2, B3, B4 — соберите все поля с нуля; B5 — ловушка про «99,9% SLA» от LLM. Для завершения нужны все три NFR и верное решение по B5.'
          ));
        }
        var progress = api.h('p', { class: 'small', 'aria-live': 'polite', id: 't04-nfr-progress' });
        box.appendChild(progress);

        required.forEach(function (id) {
          box.appendChild(renderBriefCard(id));
        });
        bodyEl.appendChild(box);
        updateNfrProgress();

        function updateNfrProgress() {
          var el = bodyEl.querySelector('#t04-nfr-progress');
          if (!el) return;
          var req = nfrRequired(state.level);
          var done = req.filter(function (id) { return state.results[id] && state.results[id].pass; });
          el.textContent = 'Проверено и принято: ' + done.length + ' из ' + req.length + ' (' + (done.join(', ') || 'пока ничего') + ').';
        }

        function renderBriefCard(id) {
          var b = NFR_BRIEFS[id];
          var f = state.forms[id];
          var section = api.h('section', { class: 't04-sub panel', 'aria-labelledby': 't04-nfr-title-' + id });
          section.appendChild(api.h('h3', { id: 't04-nfr-title-' + id }, b.title));
          section.appendChild(api.h('p', { class: 't04-brief' }, b.text));

          var preview = api.h('p', { class: 't04-preview', 'aria-live': 'polite' });
          preview.textContent = 'Предпросмотр формулировки: ' + nfrPreview(id, f);
          var fb = api.h('div', { class: 't04-fb', role: 'status', 'aria-live': 'polite', tabindex: '-1' });
          var okStamp = api.h('span', { class: 'badge' }, state.results[id] && state.results[id].pass ? '✓ принято' : 'не проверено');
          section.insertBefore(okStamp, section.children[1] || null);

          function refreshPreview() {
            preview.textContent = 'Предпросмотр формулировки: ' + nfrPreview(id, f);
          }
          function invalidate() {
            if (state.results[id]) delete state.results[id];
            okStamp.textContent = 'не проверено';
            clearNode(fb);
            fb.className = 't04-fb';
            save();
            refreshPreview();
            updateNfrProgress();
          }
          function paintResult(res) {
            clearNode(fb);
            if (!res) { fb.className = 't04-fb'; return; }
            if (res.pass) {
              fb.className = 't04-fb is-ok ok-box';
              if (b.trap) {
                fb.appendChild(api.h('p', null, api.h('strong', null, '✓ Ловушка распознана. '), 'У «99,9% SLA» нет источника: это черновик LLM, а не требование. Решение верное — согласовать с заказчиком и пока не включать как обязательство.'));
              } else {
                fb.appendChild(api.h('p', null, api.h('strong', null, '✓ NFR принят. '), 'Все поля совпали с эталоном брифа ' + id + ' (характеристика, метрика, порог, процентиль, условия, метод, источник).'));
                fb.appendChild(api.h('p', { class: 'small' }, api.h('strong', null, 'Эталон: '), b.exemplar));
              }
            } else {
              fb.className = 't04-fb is-bad error-box';
              fb.appendChild(api.h('p', null, api.h('strong', null, '✗ NFR не принят:')));
              var ul = api.h('ul', null);
              res.errors.forEach(function (e) { ul.appendChild(api.h('li', null, e)); });
              fb.appendChild(ul);
            }
          }

          if (b.trap) {
            // Особая карточка-ловушка B5
            var grid = api.h('div', { class: 't04-grid grid-2' });
            var srcId = 't04-nfr-B5-source';
            var srcSel = api.h('select', { id: srcId });
            srcSel.appendChild(api.h('option', { value: '' }, '— выберите источник —'));
            NFR_SOURCES.forEach(function (o) { srcSel.appendChild(api.h('option', { value: o.value }, o.label)); });
            srcSel.value = f.source || '';
            var decId = 't04-nfr-B5-decision';
            var decSel = api.h('select', { id: decId });
            decSel.appendChild(api.h('option', { value: '' }, '— выберите решение —'));
            decSel.appendChild(api.h('option', { value: 'include' }, 'Включить как обязательное требование'));
            decSel.appendChild(api.h('option', { value: 'clarify' }, 'Согласовать с заказчиком, пока не включать как обязательство'));
            decSel.appendChild(api.h('option', { value: 'delete' }, 'Удалить как ненужное'));
            decSel.value = f.decision || '';
            grid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: srcId }, 'Источник'), srcSel));
            grid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: decId }, 'Решение по черновику'), decSel));
            section.appendChild(grid);
            srcSel.addEventListener('change', function () { f.source = srcSel.value; invalidate(); });
            decSel.addEventListener('change', function () { f.decision = decSel.value; invalidate(); });
          } else {
            var g1 = api.h('div', { class: 't04-grid grid-2' });
            var chId = 't04-nfr-' + id + '-char';
            var chSel = api.h('select', { id: chId });
            chSel.appendChild(api.h('option', { value: '' }, '— выберите характеристику —'));
            NFR_ISO.forEach(function (o) { chSel.appendChild(api.h('option', { value: o.value }, o.label)); });
            chSel.value = f.characteristic || '';
            g1.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: chId }, 'Характеристика ISO/IEC 25010:2023'), chSel));

            var metId = 't04-nfr-' + id + '-metric';
            var metSel = api.h('select', { id: metId });
            metSel.appendChild(api.h('option', { value: '' }, '— выберите метрику —'));
            b.metrics.forEach(function (o) { metSel.appendChild(api.h('option', { value: o.value }, o.label)); });
            metSel.value = f.metric || '';
            g1.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: metId }, 'Метрика'), metSel));
            section.appendChild(g1);

            var g2 = api.h('div', { class: 't04-grid t04-grid-3' });
            var opId = 't04-nfr-' + id + '-op';
            var opSel = api.h('select', { id: opId });
            opSel.appendChild(api.h('option', { value: '' }, '— оператор —'));
            ['≤', '≥', '='].forEach(function (op) { opSel.appendChild(api.h('option', { value: op }, op)); });
            opSel.value = f.operator || '';
            g2.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: opId }, 'Оператор'), opSel));

            var valId = 't04-nfr-' + id + '-value';
            var valInput = api.h('input', { type: 'number', id: valId, min: '0', step: 'any', inputmode: 'decimal', value: str(f.value), placeholder: 'из брифа' });
            g2.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: valId }, 'Значение (число)'), valInput));

            var unitId = 't04-nfr-' + id + '-unit';
            var unitSel = api.h('select', { id: unitId });
            unitSel.appendChild(api.h('option', { value: '' }, '— единица —'));
            b.units.forEach(function (o) { unitSel.appendChild(api.h('option', { value: o.value }, o.label)); });
            unitSel.value = f.unit || '';
            g2.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: unitId }, 'Единица измерения'), unitSel));
            section.appendChild(g2);

            var g3 = api.h('div', { class: 't04-grid grid-2' });
            var pctId = 't04-nfr-' + id + '-pct';
            var pctSel = api.h('select', { id: pctId });
            pctSel.appendChild(api.h('option', { value: '' }, '— выберите —'));
            NFR_PERCENTILES.forEach(function (o) { pctSel.appendChild(api.h('option', { value: o.value }, o.label)); });
            pctSel.value = f.percentile || '';
            g3.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: pctId }, 'Процентиль'), pctSel));

            var methId = 't04-nfr-' + id + '-method';
            var methSel = api.h('select', { id: methId });
            methSel.appendChild(api.h('option', { value: '' }, '— выберите метод —'));
            NFR_METHODS.forEach(function (o) { methSel.appendChild(api.h('option', { value: o.value }, o.label)); });
            methSel.value = f.method || '';
            g3.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: methId }, 'Метод проверки'), methSel));
            section.appendChild(g3);

            var sourceId = 't04-nfr-' + id + '-source';
            var sourceSel = api.h('select', { id: sourceId });
            sourceSel.appendChild(api.h('option', { value: '' }, '— выберите источник —'));
            NFR_SOURCES.forEach(function (o) { sourceSel.appendChild(api.h('option', { value: o.value }, o.label)); });
            sourceSel.value = f.source || '';
            section.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: sourceId }, 'Источник требования'), sourceSel));

            var condSet = api.h('fieldset', { class: 't04-stmt', style: { border: '0', padding: '0', margin: '0' } },
              api.h('legend', { class: 't04-label', style: { fontWeight: '600', fontSize: '.88rem', padding: '0' } }, 'Обязательные условия измерения (отметьте только те, что есть в брифе)')
            );
            var checksWrap = api.h('div', { class: 't04-checks' });
            b.conditions.forEach(function (c) {
              var cbId = 't04-nfr-' + id + '-cond-' + c.id;
              var cb = api.h('input', { type: 'checkbox', id: cbId, value: c.id, checked: (f.conditions || []).indexOf(c.id) !== -1 });
              cb.addEventListener('change', function () {
                var next = [];
                b.conditions.forEach(function (cc) {
                  var el = section.querySelector('#t04-nfr-' + id + '-cond-' + cc.id);
                  if (el && el.checked) next.push(cc.id);
                });
                f.conditions = next;
                invalidate();
              });
              checksWrap.appendChild(api.h('label', { class: 't04-check', for: cbId }, cb, api.h('span', null, c.label)));
            });
            condSet.appendChild(checksWrap);
            section.appendChild(condSet);

            chSel.addEventListener('change', function () { f.characteristic = chSel.value; invalidate(); });
            metSel.addEventListener('change', function () { f.metric = metSel.value; invalidate(); });
            opSel.addEventListener('change', function () { f.operator = opSel.value; invalidate(); });
            valInput.addEventListener('input', function () { f.value = valInput.value; invalidate(); });
            unitSel.addEventListener('change', function () { f.unit = unitSel.value; invalidate(); });
            pctSel.addEventListener('change', function () { f.percentile = pctSel.value; invalidate(); });
            methSel.addEventListener('change', function () { f.method = methSel.value; invalidate(); });
            sourceSel.addEventListener('change', function () { f.source = sourceSel.value; invalidate(); });
          }

          if (state.results[id]) paintResult(state.results[id]);
          section.appendChild(api.h('div', { class: 't04-actions' },
            api.h('button', { type: 'button', class: 'btn primary', onclick: checkThis }, 'Проверить ' + id)
          ));
          section.appendChild(preview);
          section.appendChild(fb);

          function checkThis() {
            var res = checkNfrBrief(id, f);
            state.attempts[id] = (Number(state.attempts[id]) || 0) + 1;
            if (res.pass) {
              state.results[id] = { pass: true, at: new Date().toISOString() };
              okStamp.textContent = '✓ принято';
              save();
              paintResult(res);
              updateNfrProgress();
              api.setResult(id === 'B5' ? 'B5: ловушка распознана — согласовать с заказчиком, не включать как обязательство.' : id + ' принят: все поля совпали с эталоном брифа.', 'ok');
              focusEl(fb);
              if (nfrAllPassed()) doCompleteNfr();
            } else {
              delete state.results[id];
              okStamp.textContent = 'не принято';
              save();
              paintResult(res);
              updateNfrProgress();
              api.setResult(id + ' не принят: ' + res.errors[0], 'error');
              focusEl(fb);
            }
            return false;
          }
          return section;
        }
      }

      if (!state.completed && nfrAllPassed()) doCompleteNfr();
      else renderAll();
    }
    return mount;
  }

  /* ======================================================================
   * Регистрация занятия
   * ====================================================================== */

  Q.registerLesson({
    id: 't04',
    number: 4,
    slug: 't04',
    title: 'Требования: источники, User Story, AC и NFR',
    summary: 'Собрать проверяемые требования из боли заказчика: интервью по карточкам фактов, доказательная база, User Story и AC на детерминированном микродвижке, затем измеримые NFR по ISO/IEC 25010:2023.',
    minutes: 80,
    source: LESSON_SOURCE,
    trainers: [
      {
        id: 't04-requirements',
        kind: 'flagship',
        minutes: 12,
        title: 'Полигон требований: из боли — в проверяемое AC',
        goal: 'Провести интервью в бюджете вопросов, отличить факт от гипотезы и выдумки, собрать историю и 2–3 AC в Given/When/Then, привязать их к фактам-источникам и проверить на детерминированном микродвижке.',
        keywords: 'требования, интервью, факт, гипотеза, выдумка, доказательная база, user story, Given When Then, AC, критерий приёмки, фикстуры, оракул, трассировка, F1–F10',
        context: [
          'Учебный кейс: Марина, методист кафедры, просит навести порядок в подготовке HTML-презентаций из Markdown-конспектов. Карточки F1–F10 и фикстуры FX1–FX11 — учебные; результаты движка взяты из konspekt-app 1.0.0 (сверка 31.12.2026).',
          'AC (acceptance criteria) — условие или пример того, что считается сделанным. Given/When/Then — удобный формат примера поведения, а не тест-кейс и не Gherkin-сценарий; один When — один наблюдаемый Then — эвристика, а не стандарт.',
          'Факт — то, что прозвучало от заказчика или есть в источнике; гипотеза — предположение, которое надо проверить; фича — решение, а не потребность.'
        ],
        theory: [
          { title: 'Интервью', text: 'Спрашивайте про боль, как решают сейчас, кто пользователи, входные данные, ограничения, метрики и приёмку. Вопросы «сделаем ли фичу X?», «на каком фреймворке?» и «сколько процентов?» не открывают факты: решение — ваше, а числа без источника выдумывать нельзя.' },
          { title: 'Доказательная база', text: 'Факт привязывается к ID карточки (F#). Гипотеза (H1 про телефоны) требует измерения. Утверждения про авторизацию, SLA 99,9% и цвет кнопок не звучали — это выдумка или искажение факта.' },
          { title: 'Given / When / Then', text: 'Given задаёт вход или состояние, When — наблюдаемое действие («движок собирает презентацию»), Then — наблюдаемый результат: число слайдов, отсутствие пустого слайда, ошибка с номером строки, экранирование. «Парсер вызывает split», «красиво», «быстро» — не Then.' },
          { title: 'Оракул', text: 'Then проверяется по фактическому результату движка, а не по совпадению слов. Каждый AC привязывается к факту-источнику: без источника AC нельзя обосновать.' }
        ],
        hints: [
          'Вопрос про боль и текущий процесс открывает факт; вопрос про готовую фичу, фреймворк или процент из головы тратит бюджет впустую.',
          'В доказательной базе сверяйте утверждение с журналом интервью: если факт не открывался или формулировка искажена — это не «факт».',
          'Then должен быть наблюдаемым на конкретной фикстуре. Сначала посмотрите, что реально делает движок, затем выбирайте исход; источник — факт, который требует именно этого поведения.'
        ],
        source: 'Занятие-04.md §6.1; сверка 31.12.2026',
        modelNote: 'Микродвижок — детерминированный оракул: сравнение с предвычисленной таблицей результатов konspekt-app 1.0.0. Код студентов не исполняется, данные не отправляются в сеть.',
        mount: makeReqTrainer()
      },
      {
        id: 't04-nfr',
        kind: 'short',
        minutes: 6,
        title: 'NFR-калибратор',
        goal: 'Собрать измеримое NFR из брифа заказчика: характеристика ISO/IEC 25010:2023, метрика, порог и процентиль, условия измерения, метод проверки и источник; распознать NFR без источника («99,9% SLA от LLM»).',
        keywords: 'NFR, нефункциональные требования, ISO/IEC 25010:2023, performance efficiency, interaction capability, reliability, security, метрика, p95, процентиль, условия измерения, SLA, LLM',
        context: [
          'NFR (non-functional requirement) — требование к характеристике качества, а не к функции. В редакции ISO/IEC 25010:2023 девять характеристик; «практичность» и «портативность» — из редакции 2011 года.',
          'Числа в брифах B1–B4 — учебные, заданы заказчиком. B5 «Доступность 99,9% (SLA)» — черновик LLM без источника.'
        ],
        theory: [
          { title: 'Формула NFR', text: 'Характеристика + метрика + порог (оператор, число, единица) + процентиль + условия (данные, окружение, выборка/нагрузка) + метод проверки + источник.' },
          { title: 'ISO/IEC 25010:2023', text: 'Functional suitability, performance efficiency, compatibility, interaction capability, reliability, security, maintainability, flexibility, safety. В 2023 году interaction capability заменила usability, flexibility — portability.' },
          { title: 'Проверка и источник', text: 'Для числовых порогов нужен контролируемый замер (test), а не «попросить LLM проверить». Если у числа нет источника, это не обязательство: согласуйте с заказчиком и не включайте до согласования.' }
        ],
        hints: [
          'Сначала определите, какое свойство из брифа измеряется: скорость, самостоятельность автора, устойчивость к ошибкам или защита от XSS.',
          'Порог, единица и процентиль берутся из брифа дословно; для счёта «4 из 5» или «20 из 20» процентиль не нужен.',
          'Условия — это не пожелания, а рамка замера: объём данных, окружение и число повторов/выборка. Лишние условия из другого брифа не добавляйте.'
        ],
        source: 'Занятие-04.md §6.2; сверка 31.12.2026',
        modelNote: 'Учебные брифы B1–B5; проверка структурная, по эталонной таблице из §6.2. Реальные замеры p95 и SLA в тренажёре не выполняются.',
        mount: makeNfrTrainer()
      }
    ]
  });
})();
