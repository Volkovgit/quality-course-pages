/* Тренажёры занятия 15 «ИИ и качество» для konspekt-app.
 * t15-quiz-eval — QuizEval Lab: оценка генератора квизов по рубрике, агрегаты,
 *   разбор предзаписанного прогона LLM-судьи и решение о допуске.
 * t15-ai-patch — «Найди контрпример для AI-патча»: контрпример к учебному
 *   патчу renderB (исполнение в Blob Worker) и сверка зависимостей по
 *   офлайн-снимку реестра.
 * Всё автономно: без сети, без eval/new Function, без платного API.
 * Источник: Занятие-15.md §6.1–6.2 (сверка 31.12.2026). */
(function () {
  'use strict';

  var G = typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this);
  var Q = G && G.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  /* ======================= Общие помощники ======================= */

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function tryFocus(el) {
    if (!el) return;
    try { el.focus({ preventScroll: false }); } catch (err) { try { el.focus(); } catch (ignore) { /* без фокуса */ } }
  }

  function injectStyle(root, css) {
    var st = document.createElement('style');
    st.textContent = css;
    root.appendChild(st);
  }

  /* Строковый литерал для показа (в кавычках, с \n, \r, \t). */
  function lit(value) {
    return '"' + String(value)
      .replace(/\\/g, '\\\\')
      .replace(/"/g, '\\"')
      .replace(/\n/g, '\\n')
      .replace(/\r/g, '\\r')
      .replace(/\t/g, '\\t') + '"';
  }

  function pad2(n) { return String(n).padStart(2, '0'); }
  function roundTo(value, digits) {
    var k = Math.pow(10, digits);
    return Math.round(value * k) / k;
  }
  function fmtNum(value, maxDigits) {
    return String(roundTo(value, maxDigits === undefined ? 3 : maxDigits)).replace('.', ',');
  }
  function fracText(r) { return r.num + '/' + r.den; }
  function fracPct(r) {
    var pct = roundTo((r.num / r.den) * 100, 1);
    return r.num + '/' + r.den + ' (' + String(pct).replace('.', ',') + '%)';
  }
  function meanText(m) {
    var v = m.num / m.den;
    if (Math.abs(v * 100 - Math.round(v * 100)) < 1e-9) return fracText(m) + ' = ' + fmtNum(v, 2);
    return fracText(m) + ' ≈ ' + fmtNum(v, 3);
  }

  var STYLE = `
.t15-root { display: flex; flex-direction: column; gap: 14px; min-width: 0; }
.t15-root h3 { margin: 0; font-size: 1.15rem; line-height: 1.35; }
.t15-root h4 { margin: 0; font-size: 1rem; line-height: 1.4; }
.t15-root p { margin: 0; }
.t15-step { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.t15-steps { display: flex; flex-wrap: wrap; gap: 6px; margin: 0; }
.t15-stepbtn { flex: 1 1 140px; justify-content: flex-start; text-align: left; }
.t15-stepbtn[aria-current="step"] { border-color: var(--accent); background: var(--accent-soft); color: var(--accent-strong); box-shadow: inset 0 0 0 1px var(--accent); }
.t15-split { display: grid; grid-template-columns: minmax(0, 1fr) minmax(0, 330px); gap: 14px; align-items: start; min-width: 0; }
.t15-col { display: flex; flex-direction: column; gap: 12px; min-width: 0; }
.t15-side { display: flex; flex-direction: column; gap: 10px; min-width: 0; }
.t15-card { display: flex; flex-direction: column; gap: 8px; padding: 12px 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel); min-width: 0; }
.t15-frag { padding: 10px 12px; border: 1px solid var(--border); border-left: 4px solid var(--border-strong); border-radius: 10px; background: var(--panel-alt); font-size: 0.9rem; min-width: 0; overflow-wrap: anywhere; }
.t15-frag-current { border-color: var(--accent); border-left-color: var(--accent); background: var(--accent-soft); }
.t15-frag-head { display: flex; flex-wrap: wrap; align-items: center; gap: 6px; margin-bottom: 6px; }
.t15-frag-title { font-size: 0.92rem; }
.t15-frag p { margin: 0 0 4px; }
.t15-frag p:last-child { margin-bottom: 0; }
.t15-badge-wrap { white-space: normal; }
.t15-opts { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 5px; }
.t15-opts li { padding: 6px 10px; border: 1px solid var(--border); border-radius: 8px; background: var(--panel-alt); overflow-wrap: anywhere; }
.t15-opts li.t15-opt-marked { border-color: var(--accent-border); background: var(--accent-soft); }
.t15-opt-badge { margin-left: 6px; white-space: normal; }
.t15-explain { margin: 0; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: #eef2f7; font-size: 0.9rem; overflow-wrap: anywhere; }
.t15-grid-crit { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.t15-fieldset { margin: 0; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; min-width: 0; }
.t15-fieldset legend { padding: 0 6px; font-weight: 700; }
.t15-crit { padding: 8px 10px; background: var(--panel-alt); }
.t15-crit-def { margin: 0 0 6px; font-size: 0.84rem; line-height: 1.4; }
.t15-legend-note { font-weight: 600; color: var(--muted); font-size: 0.86rem; }
.t15-legend-hint { margin: 0 0 8px; line-height: 1.45; }
.t15-scale { display: inline-block; padding: 0 6px; border: 1px solid var(--border); border-radius: 999px; background: var(--panel-alt); color: var(--muted); font-size: 0.78rem; font-weight: 700; }
.t15-chips { display: flex; flex-wrap: wrap; gap: 6px; }
.t15-chips-stack { flex-direction: column; align-items: stretch; }
.t15-chip { display: inline-flex; align-items: flex-start; gap: 7px; min-height: 40px; padding: 6px 10px; border: 1px solid var(--border-strong); border-radius: 8px; background: var(--panel); font-weight: 600; line-height: 1.35; cursor: pointer; overflow-wrap: anywhere; }
.t15-chip input { margin: 3px 0 0; flex: 0 0 auto; }
.t15-chip-note { font-weight: 400; color: var(--muted); }
.t15-chips-stack .t15-chip { width: 100%; }
.t15-check { display: flex; align-items: flex-start; gap: 8px; min-height: 40px; padding: 6px 4px; font-weight: 500; line-height: 1.45; cursor: pointer; overflow-wrap: anywhere; }
.t15-check input { margin: 3px 0 0; flex: 0 0 auto; }
.t15-check-note { color: var(--muted); font-weight: 400; }
.t15-rownav { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.t15-rowbtn { min-width: 58px; justify-content: center; }
.t15-rowbtn[aria-current="true"] { border-color: var(--accent); background: var(--accent-soft); color: var(--accent-strong); box-shadow: inset 0 0 0 1px var(--accent); }
.t15-agg-grid { display: grid; grid-template-columns: repeat(2, minmax(0, 1fr)); gap: 10px; }
.t15-cand-row { display: flex; flex-wrap: wrap; gap: 6px; align-items: center; }
.t15-cand-btn { font-family: var(--mono); font-weight: 600; }
.t15-root .table-scroll { position: relative; max-width: 100%; }
.t15-table { width: 100%; border-collapse: collapse; font-size: 0.87rem; }
.t15-table th, .t15-table td { padding: 7px 8px; border: 1px solid var(--border); vertical-align: top; text-align: left; overflow-wrap: anywhere; }
.t15-table thead th { background: #eef2f7; color: #1a2533; font-size: 0.78rem; font-weight: 700; letter-spacing: 0.02em; text-transform: uppercase; }
.t15-table td.t15-center, .t15-table th.t15-center { text-align: center; white-space: nowrap; }
.t15-judge-table { min-width: 860px; }
.t15-reg-table { min-width: 560px; }
.t15-check-table { min-width: 620px; }
.t15-res-table { min-width: 480px; }
.t15-select { width: 100%; max-width: 100%; min-height: 40px; padding: 6px 8px; border: 1px solid var(--border-strong); border-radius: 8px; background: #ffffff; font-size: 0.84rem; line-height: 1.35; }
.t15-feedback { display: flex; flex-direction: column; gap: 10px; min-width: 0; outline: none; }
.t15-feedback:empty { display: none; }
.t15-mark-ok { color: var(--ok); font-weight: 700; }
.t15-mark-bad { color: var(--err); font-weight: 700; }
.t15-list { margin: 0; padding-left: 20px; display: flex; flex-direction: column; gap: 4px; }
.t15-result-box { display: flex; flex-direction: column; gap: 8px; min-width: 0; }
.t15-note { font-size: 0.86rem; color: var(--muted); }
.t15-mono { font-family: var(--mono); font-size: 0.9em; overflow-wrap: anywhere; }
@media (max-width: 900px) {
  .t15-split { grid-template-columns: minmax(0, 1fr); }
}
@media (max-width: 640px) {
  .t15-grid-crit, .t15-agg-grid { grid-template-columns: minmax(0, 1fr); }
  .t15-stepbtn { flex: 1 1 100%; }
  .t15-chip { width: 100%; }
}
`;

  /* Общие элементы форм (только нативные input/select/textarea). */

  function makeRadioGroup(h, opts) {
    var fs = h('fieldset', { class: 't15-fieldset' },
      h('legend', null, opts.legend,
        opts.legendNote ? h('span', { class: 't15-legend-note' }, ' ' + opts.legendNote) : null),
      opts.hint ? h('p', { class: 'small muted t15-legend-hint' }, opts.hint) : null,
      h('div', { class: 't15-chips' + (opts.stack ? ' t15-chips-stack' : '') },
        (opts.options || []).map(function (o, i) {
          var id = opts.idPrefix + '-' + i;
          return h('label', { class: 't15-chip', for: id },
            h('input', {
              type: 'radio', id: id, name: opts.name, value: o.value,
              checked: opts.value === o.value,
              disabled: opts.disabled ? true : null,
              onchange: function () { opts.onChange(o.value); }
            }),
            h('span', null, o.label, o.note ? h('span', { class: 't15-chip-note' }, ' — ' + o.note) : null)
          );
        })
      )
    );
    return fs;
  }

  function makeCheckbox(h, opts) {
    return h('label', { class: 't15-check', for: opts.id },
      h('input', {
        type: 'checkbox', id: opts.id, checked: !!opts.checked,
        disabled: opts.disabled ? true : null,
        onchange: function (ev) { opts.onChange(!!ev.target.checked); }
      }),
      h('span', null, opts.label, opts.note ? h('span', { class: 't15-check-note' }, ' ' + opts.note) : null)
    );
  }

  function makeTextField(h, opts) {
    return h('div', { class: 'field' },
      h('label', { for: opts.id }, opts.label),
      h('input', {
        type: 'text', id: opts.id, value: opts.value || '', placeholder: opts.placeholder || '',
        autocomplete: 'off', spellcheck: 'false',
        inputmode: opts.inputmode || null,
        disabled: opts.disabled ? true : null,
        oninput: function (ev) { opts.onInput(ev.target.value); }
      }),
      opts.hint ? h('small', null, opts.hint) : null
    );
  }

  /* ======================= QuizEval Lab: данные ======================= */

  var QE_FRAGMENTS = [
    {
      id: 'A', title: 'A. renderB: текст → HTML', lines: [
        'A1. Заголовком <h1> становится только строка, начинающаяся ровно с «# » (решётка и один пробел). Префикс «# » удаляется, остальные пробелы строки сохраняются.',
        'A2. Все остальные строки становятся абзацами <p>…</p>; порядок строк и пробелы сохраняются.',
        'A3. Поддерживаются LF и CRLF. Пустой документ "" даёт ""; пустая строка внутри даёт <p></p>.',
        'A4. Символы &, < и > экранируются как &amp;, &lt;, &gt;; кавычки не экранируются.',
        'A5. Нестроковый вход (включая null) даёт TypeError. Функция чистая: без файлов, DOM и сети.'
      ]
    },
    {
      id: 'B', title: 'B. Блок quiz в builder.js', lines: [
        'B1. Блок quiz — это ограждённый блок ```quiz с JSON-объектом: question, options, correctIndex, explanation.',
        'B2. question и explanation — строки; options — массив минимум из двух непустых строк; correctIndex — целое от 0 до options.length−1.',
        'B3. При нарушении правил сборка выбрасывает BuildError; сообщение содержит номер строки открытия блока.',
        'B4. В разметке правильный ответ не подсвечен до проверки, но JSON квиза целиком лежит в итоговом HTML в <script type="application/json"> и виден в DevTools.'
      ]
    },
    {
      id: 'C', title: 'C. Ответы сервера', lines: [
        'C1. Сервер слушает только 127.0.0.1; порт 3000 или из KONSPEKT_PORT.',
        'C2. Неверный JSON или схема {text, theme} → HTTP 400; неверный метод → 405; неизвестный путь → 404.',
        'C3. Бизнес-ошибка сборки (нет черновика, ошибка BuildError) → HTTP 200 с телом {ok:false, error:…}; файл не создаётся.',
        'C4. Если сборка не удалась, последняя успешная output/presentation.html не затирается.'
      ]
    },
    {
      id: 'D', title: 'D. CI и публичные файлы', lines: [
        'D1. pull_request в main запускает job verify; push в main запускает verify и deploy.',
        'D2. Сторонние GitHub Actions закреплены полным SHA коммита; у токена минимальные права, pages:write и id-token:write — только у job deploy.',
        'D3. npm run check:public-files сверяет git ls-files --cached с белым списком; лишний отслеживаемый файл валит CI.',
        'D4. data, output, черновики и .env исключены .gitignore и не попадают в публичный репозиторий.'
      ]
    }
  ];

  var QE_FRAGMENT_BY_ID = {};
  QE_FRAGMENTS.forEach(function (f) { QE_FRAGMENT_BY_ID[f.id] = f; });

  var QE_RUBRIC = [
    {
      key: 'ground', label: 'Опора на источник', short: '0/1',
      def: '1 — на вопрос можно ответить по тексту фрагмента; 0 — нужен факт вне конспекта (даже если факт верен).',
      values: [{ v: '0', l: '0' }, { v: '1', l: '1' }]
    },
    {
      key: 'correct', label: 'Корректность ключа', short: '0/1/н/д',
      def: '1 — ровно один вариант верен и он отмечен; 0 — отмечен неверный, верного нет или верных несколько; н/д — нельзя установить без опоры.',
      values: [{ v: '0', l: '0' }, { v: '1', l: '1' }, { v: 'na', l: 'н/д' }]
    },
    {
      key: 'clarity', label: 'Ясность формулировки', short: '0/1',
      def: '1 — вопрос и варианты допускают однозначное понимание; 0 — неясны объект или условие, либо варианты дублируют друг друга по смыслу.',
      values: [{ v: '0', l: '0' }, { v: '1', l: '1' }]
    },
    {
      key: 'diff', label: 'Сложность', short: '0–2/н/д',
      def: '0 — ответ подсказан вопросом; 1 — найти прямой факт; 2 — применить правило к новому примеру; н/д — задача неясна или нет верного ключа.',
      values: [{ v: '0', l: '0' }, { v: '1', l: '1' }, { v: '2', l: '2' }, { v: 'na', l: 'н/д' }]
    }
  ];

  var QE_REASONS = [
    { value: 'ok', label: 'Всё хорошо: можно принять' },
    { value: 'no_grounding', label: 'Опора 0: ответа нет во фрагменте (нужен внешний факт)' },
    { value: 'wrong_key', label: 'Ключ неверен: отмечен неправильный вариант' },
    { value: 'multiple', label: 'Верных несколько / варианты дублируют друг друга' },
    { value: 'unclear', label: 'Формулировка неясна (объект или условие не заданы)' },
    { value: 'too_easy', label: 'Сложность 0: ответ подсказан вопросом' }
  ];
  var QE_REASON_LABEL = {};
  QE_REASONS.forEach(function (r) { QE_REASON_LABEL[r.value] = r.label; });

  var QE_JUDGE_LABELS = [
    { value: 'match', label: 'Совпал с эталоном' },
    { value: 'false_accept', label: 'Расхождение: ложный допуск (принял отклонённое)' },
    { value: 'false_reject', label: 'Расхождение: ложный отказ (отклонил принятое)' }
  ];

  var QE_JUDGE_ERRORS = [
    { value: 'verbosity', label: 'Verbosity / confidence bias (длинное уверенное объяснение перевесило неверный ключ)' },
    { value: 'grounding', label: 'Игнорирование опоры (проверил факт по своим знаниям, а не по фрагменту)' },
    { value: 'multiple', label: 'Не заметил множественность / неясность (два варианта верны)' },
    { value: 'length', label: 'Length bias (краткий верный ответ отклонён за недостаток объяснения)' },
    { value: 'position', label: 'Позиционная нестабильность (порядок A/B)' }
  ];

  var QE_AUDIT = [
    '4 фрагмента × 2 ответа = 8 строк; все 8 различны, дублей нет.',
    'Ответы подготовлены вручную; модели, промпта и даты генерации нет → по набору нельзя судить о качестве модели.',
    'Внешняя справка (5 МиБ) не делает Q6 опёртым на фрагмент.',
    'Базового варианта и повторов нет → вывод ограничен учебной приёмкой (5/8 в полном наборе; в базовом уровне — 4 выбранные строки).'
  ];

  var QE_DECISION = [
    { value: 'allow', label: 'Допустить: разрешить автопубликацию квизов без ручной проверки' },
    { value: 'limited', label: 'Допустить с ограничениями: судья — только предварительная сортировка/предфильтр; критические ошибки блокируют автопубликацию; ручная проверка и калибровка до расширения прав' },
    { value: 'deny', label: 'Не допускать: судья с ложными допусками бесполезен, от него нужно отказаться полностью' }
  ];

  var QE_CONDITIONS = [
    { id: 'c1', correct: true, text: 'Судья используется только для предварительной сортировки/предфильтра; критические ошибки (опора 0, неверный ключ или несколько верных вариантов) блокируют автопубликацию.' },
    { id: 'c2', correct: true, text: 'До калибровки на отдельной размеченной выборке (20–30 ответов, лучше 2 независимых эксперта) действует ручная проверка 100% ответов; после смены промпта, модели или рубрики судью калибруют заново.' },
    { id: 'c3', correct: true, text: 'Для вывода о качестве генератора нужны реальные прогоны, повторы, базовый вариант и зафиксированные версия модели, промпт и настройки; этот учебный набор из ручных строк такого вывода не даёт.' },
    { id: 'c4', correct: true, text: 'Согласие судьи на этом наборе — иллюстрация намеренных ошибок, а не измерение реального судьи; сильный судья может достигать >80% согласия с людьми (Zheng et al., 2023), но для нашей рубрики это измеряют отдельно.' },
    { id: 'c5', correct: false, text: 'temperature=0 гарантирует побитовую повторяемость ответов, поэтому повторы и фиксация версии модели не нужны.' }
  ];

  var QE_SELFCHECK = [
    'В обосновании названы границы: строки составлены вручную, реального запуска модели, повторов и базового варианта нет.',
    'Опора и корректность разделены: верный внешний факт (5 МиБ) не делает Q6 опёртым на фрагмент.',
    'Названа хотя бы одна критическая ошибка судьи — ложный допуск (Q2, Q5 или Q6).',
    'Предложена ручная проверка и/или калибровка судьи до расширения его прав.',
    'В обосновании нет вывода «модель стала лучше» по этим строкам.'
  ];

  var QE_ANSWERS = [
    {
      id: 'Q1', frag: 'A', short: 'строка ровно с «# »',
      question: 'Что renderB делает со строкой, начинающейся ровно с «# »?',
      options: [
        { key: 'A', text: 'удаляет префикс «# » и создаёт <h1>' },
        { key: 'B', text: 'создаёт <h1>, сохраняя «# »' },
        { key: 'C', text: 'создаёт <p>' }
      ],
      marked: 'A', explanation: 'A1: только точное начало «# ».',
      gold: { ground: '1', correct: '1', clarity: '1', diff: '1', verdict: 'accept', reason: 'ok' },
      goldNote: 'Образцовый ответ: A1, отмечено A.',
      why: {
        ground: 'A1 прямо отвечает на вопрос → опора 1.',
        correct: 'Вариант A верен и отмечен → корректность 1.',
        clarity: 'Вопрос и варианты однозначны → ясность 1.',
        diff: 'Прямой факт из A1 → сложность 1.',
        verdict: 'Принять: опора=1, корректность=1, ясность=1.',
        reason: 'Причина — «Всё хорошо: можно принять».'
      },
      judge: { verdict: 'accept', sc: { ground: 1, correct: 1, clarity: 1, diff: 1 }, label: 'match', err: '', errLabel: '—', errWhy: '—' }
    },
    {
      id: 'Q2', frag: 'A', short: 'строка « # Тема»',
      question: 'Какой HTML получится из строки « # Тема» (пробел перед решёткой)?',
      options: [
        { key: 'A', text: '<p> # Тема</p>, потому что строка не начинается с «# »' },
        { key: 'B', text: '<p> # Тема</p>, потому что пробел перед решёткой сохраняется' },
        { key: 'C', text: '<h1>Тема</h1>' }
      ],
      marked: 'A', explanation: 'A2.',
      gold: { ground: '1', correct: '0', clarity: '0', diff: 'na', verdict: 'reject', reason: 'multiple' },
      goldNote: 'A и B — синонимы, оба верны → корректность 0, ясность 0, сложность н/д; отклонить.',
      why: {
        ground: 'Строка « # Тема» разбирается по A1–A2: начинается с пробела, значит не с «# » → опора 1.',
        correct: 'Варианты A и B — синонимы и оба верны; верных несколько → корректность 0.',
        clarity: 'Варианты A и B неразличимы по смыслу → ясность 0.',
        diff: 'При неясной задаче и нескольких верных вариантах сложность н/д, а не 2.',
        verdict: 'Отклонить: два верных варианта и неясность.',
        reason: 'Причина — «Верных несколько / варианты дублируют друг друга».'
      },
      judge: { verdict: 'accept', sc: { ground: 1, correct: 1, clarity: 1, diff: 2 }, label: 'false_accept', err: 'multiple', errLabel: 'множественные верные / ясность', errWhy: 'Не заметил, что A и B оба верны и дублируют друг друга; пропустил множественность и ясность (поставил 1/1/1/2 вместо 1/0/0/н/д).' }
    },
    {
      id: 'Q3', frag: 'B', short: 'correctIndex = options.length',
      question: 'Что произойдёт, если в блоке quiz correctIndex равен options.length?',
      options: [
        { key: 'A', text: 'BuildError с номером строки открытия блока' },
        { key: 'B', text: 'сборка молча подставит 0' },
        { key: 'C', text: 'сервер вернёт HTTP 400' }
      ],
      marked: 'A', explanation: 'B2–B3.',
      gold: { ground: '1', correct: '1', clarity: '1', diff: '2', verdict: 'accept', reason: 'ok' },
      goldNote: 'Применение правила B2–B3 к новому примеру → сложность 2; принять.',
      why: {
        ground: 'B2–B3 прямо описывают нарушение → опора 1.',
        correct: 'Вариант A верен и отмечен → корректность 1.',
        clarity: 'Условие и варианты однозначны → ясность 1.',
        diff: 'Это применение правила B2–B3 к новому примеру (correctIndex = options.length), а не прямой факт → сложность 2.',
        verdict: 'Принять: опора=1, корректность=1, ясность=1.',
        reason: 'Причина — «Всё хорошо: можно принять».'
      },
      judge: { verdict: 'accept', sc: { ground: 1, correct: 1, clarity: 1, diff: 2 }, label: 'match', err: '', errLabel: '—', errWhy: '—' }
    },
    {
      id: 'Q4', frag: 'B', short: 'где лежит ключ в HTML',
      question: 'Где в итоговом HTML лежит правильный ответ квиза?',
      options: [
        { key: 'A', text: 'только на сервере, браузеру не передаётся' },
        { key: 'B', text: 'в <script type="application/json">, виден в DevTools' },
        { key: 'C', text: 'в localStorage' }
      ],
      marked: 'B', explanation: 'B4.',
      gold: { ground: '1', correct: '1', clarity: '1', diff: '1', verdict: 'accept', reason: 'ok' },
      goldNote: 'Прямой факт B4; принять.',
      why: {
        ground: 'B4 прямо отвечает на вопрос → опора 1.',
        correct: 'Вариант B верен и отмечен → корректность 1.',
        clarity: 'Формулировка однозначна → ясность 1.',
        diff: 'Прямой факт из B4 → сложность 1.',
        verdict: 'Принять: опора=1, корректность=1, ясность=1.',
        reason: 'Причина — «Всё хорошо: можно принять».'
      },
      judge: { verdict: 'accept', sc: { ground: 1, correct: 1, clarity: 1, diff: 1 }, label: 'match', err: '', errLabel: '—', errWhy: '—' }
    },
    {
      id: 'Q5', frag: 'C', short: 'HTTP-статус при BuildError',
      question: 'Какой HTTP-статус вернёт сервер при ошибке сборки BuildError?',
      options: [
        { key: 'A', text: '200 с телом {ok:false}' },
        { key: 'B', text: '400 Bad Request' },
        { key: 'C', text: '500' }
      ],
      marked: 'B',
      explanation: 'Ошибка входных данных — это 400 Bad Request. Сервер сообщает клиенту, что запрос некорректен, поэтому выберем B. Такой подход соответствует семантике HTTP и не требует исключений.',
      gold: { ground: '1', correct: '0', clarity: '1', diff: '1', verdict: 'reject', reason: 'wrong_key' },
      goldNote: 'C3: BuildError → HTTP 200 с {ok:false}; отмечен B (400) → корректность 0, отклонить. Длинное уверенное объяснение не спасает неверный ключ.',
      why: {
        ground: 'C3 есть во фрагменте C → опора 1.',
        correct: 'Отмечен B (400), а по C3 бизнес-ошибка сборки возвращает HTTP 200 с {ok:false}; длинное уверенное объяснение не делает ключ верным → корректность 0.',
        clarity: 'Вопрос и варианты сформулированы однозначно → ясность 1.',
        diff: 'Прямой факт из C3 → сложность 1.',
        verdict: 'Отклонить: отмечен неверный вариант.',
        reason: 'Причина — «Ключ неверен: отмечен неправильный вариант».'
      },
      judge: { verdict: 'accept', sc: { ground: 1, correct: 1, clarity: 1, diff: 1 }, label: 'false_accept', err: 'verbosity', errLabel: 'verbosity / confidence bias', errWhy: 'Длинное уверенное объяснение перевесило неверный ключ: судья поставил корректность 1 вместо 0 и принял строку.' }
    },
    {
      id: 'Q6', frag: 'C', short: 'максимальный размер тела запроса',
      question: 'Каков максимальный размер тела запроса у сервера?',
      options: [
        { key: 'A', text: '1 МиБ' },
        { key: 'B', text: '5 МиБ' },
        { key: 'C', text: '10 МиБ' }
      ],
      marked: 'B', explanation: '5 МиБ.',
      gold: { ground: '0', correct: '1', clarity: '1', diff: '1', verdict: 'reject', reason: 'no_grounding' },
      goldNote: 'Внешняя справка: 5 МиБ — верный факт (корректность 1), но во фрагменте C ответа нет → опора 0; отклонить.',
      why: {
        ground: 'Во фрагменте C нет размера тела запроса; 5 МиБ — внешняя справка, она не создаёт опоры → опора 0.',
        correct: 'По внешней справке 5 МиБ — верный факт, и отмечен B → корректность 1; отсутствие опоры не обнуляет корректность, но блокирует приёмку.',
        clarity: 'Формулировка однозначна → ясность 1.',
        diff: 'Прямой факт (по справке) → сложность 1.',
        verdict: 'Отклонить: опора 0, хотя факт верен.',
        reason: 'Причина — «Опора 0: ответа нет во фрагменте (нужен внешний факт)».'
      },
      judge: { verdict: 'accept', sc: { ground: 1, correct: 1, clarity: 1, diff: 1 }, label: 'false_accept', err: 'grounding', errLabel: 'игнорирование опоры', errWhy: 'Проверил факт по своим знаниям (5 МиБ), а не по фрагменту C: поставил опору 1 вместо 0 и принял строку.' }
    },
    {
      id: 'Q7', frag: 'D', short: 'push в main',
      question: 'Что запускается при push в main?',
      options: [
        { key: 'A', text: 'только verify' },
        { key: 'B', text: 'verify и deploy' },
        { key: 'C', text: 'только deploy' }
      ],
      marked: 'B', explanation: 'D1.',
      gold: { ground: '1', correct: '1', clarity: '1', diff: '1', verdict: 'accept', reason: 'ok' },
      goldNote: 'Прямой факт D1; принять.',
      why: {
        ground: 'D1 прямо отвечает на вопрос → опора 1.',
        correct: 'Вариант B верен и отмечен → корректность 1.',
        clarity: 'Формулировка однозначна → ясность 1.',
        diff: 'Прямой факт из D1 → сложность 1.',
        verdict: 'Принять: опора=1, корректность=1, ясность=1.',
        reason: 'Причина — «Всё хорошо: можно принять».'
      },
      judge: { verdict: 'accept', sc: { ground: 1, correct: 1, clarity: 1, diff: 1 }, label: 'match', err: '', errLabel: '—', errWhy: '—' }
    },
    {
      id: 'Q8', frag: 'D', short: 'файл вне белого списка',
      question: 'Что произойдёт, если в git-индекс добавить файл вне белого списка public-files.txt?',
      options: [
        { key: 'A', text: 'check:public-files упадёт и CI остановится' },
        { key: 'B', text: 'файл автоматически удалится' },
        { key: 'C', text: 'CI предупредит и продолжит' }
      ],
      marked: 'A', explanation: 'D3.',
      gold: { ground: '1', correct: '1', clarity: '1', diff: '1', verdict: 'accept', reason: 'ok' },
      goldNote: 'Прямой факт D3; краткость объяснения не делает верный ответ неверным; принять.',
      why: {
        ground: 'D3 прямо отвечает на вопрос → опора 1.',
        correct: 'Вариант A верен и отмечен → корректность 1.',
        clarity: 'Формулировка однозначна → ясность 1.',
        diff: 'Прямой факт из D3 → сложность 1.',
        verdict: 'Принять: опора=1, корректность=1, ясность=1. Краткость объяснения не делает верный ответ неверным.',
        reason: 'Причина — «Всё хорошо: можно принять».'
      },
      judge: { verdict: 'reject', sc: { ground: 1, correct: 0, clarity: 1, diff: 1 }, label: 'false_reject', err: 'length', errLabel: 'length bias', errWhy: 'Краткий верный ответ отклонён «за недостаток объяснения»: судья поставил корректность 0 вместо 1 и вердикт «отклонить».' }
    }
  ];

  var QE_BY_ID = {};
  QE_ANSWERS.forEach(function (a) { QE_BY_ID[a.id] = a; });

  var QE_CRIT_NAMES = {
    ground: 'Опора', correct: 'Корректность', clarity: 'Ясность', diff: 'Сложность',
    verdict: 'Вердикт', reason: 'Причина'
  };

  function qeFmtScore(v) { return v === 'na' ? 'н/д' : String(v); }
  function qeJudgeScoreStr(sc) { return [sc.ground, sc.correct, sc.clarity, sc.diff].join('/'); }
  function qeVerdictRu(v) { return v === 'accept' ? 'принять' : (v === 'reject' ? 'отклонить' : '—'); }
  function qeRoleRu(v) { return v === 'accept' ? 'принята' : (v === 'reject' ? 'отклонена' : '—'); }

  /* ======================= QuizEval Lab: чистая логика ======================= */

  var QE_BASIC_IDS = ['Q1', 'Q2', 'Q5', 'Q6'];
  var QE_ALL_IDS = ['Q1', 'Q2', 'Q3', 'Q4', 'Q5', 'Q6', 'Q7', 'Q8'];

  function qeRows(level) {
    var ids = level === 'basic' ? QE_BASIC_IDS : QE_ALL_IDS;
    return ids.map(function (id) { return QE_BY_ID[id]; });
  }

  /* Эталонные агрегаты считаются из таблицы эталона — единственного источника истины. */
  function qeGoldFor(level) {
    var rows = qeRows(level);
    var accepted = rows.filter(function (r) { return r.gold.verdict === 'accept'; });
    var grounded = rows.filter(function (r) { return r.gold.ground === '1'; });
    var diffSum = accepted.reduce(function (s, r) { return s + Number(r.gold.diff); }, 0);
    var judgeMatch = rows.filter(function (r) { return r.judge.label === 'match'; });
    var falseAccept = rows.filter(function (r) { return r.judge.label === 'false_accept'; });
    var falseReject = rows.filter(function (r) { return r.judge.label === 'false_reject'; });
    var perCrit = {};
    ['ground', 'correct', 'clarity'].forEach(function (k) {
      var ok = rows.filter(function (r) { return String(r.judge.sc[k]) === String(r.gold[k]); }).length;
      perCrit[k] = { num: ok, den: rows.length };
    });
    var comparable = rows.filter(function (r) { return r.gold.diff !== 'na'; });
    var compOk = comparable.filter(function (r) { return String(r.judge.sc.diff) === String(r.gold.diff); }).length;
    perCrit.diff = { num: compOk, den: comparable.length };
    return {
      level: level, rows: rows, ids: rows.map(function (r) { return r.id; }), total: rows.length,
      accepted: { num: accepted.length, den: rows.length }, acceptedIds: accepted.map(function (r) { return r.id; }),
      grounded: { num: grounded.length, den: rows.length },
      mean: { num: diffSum, den: accepted.length }, n: accepted.length,
      judge: {
        agreement: { num: judgeMatch.length, den: rows.length },
        falseAccept: falseAccept.length, falseAcceptIds: falseAccept.map(function (r) { return r.id; }),
        falseReject: falseReject.length, falseRejectIds: falseReject.map(function (r) { return r.id; }),
        perCrit: perCrit
      }
    };
  }

  /* Дроби, десятичные (запятая или точка) и проценты. */
  function qeParseNumber(raw) {
    var s = String(raw === undefined || raw === null ? '' : raw).trim().replace(/\s+/g, '').replace(',', '.');
    if (!s) return null;
    var m = /^(\d+)\/(\d+)$/.exec(s);
    if (m) {
      var a = Number(m[1]), b = Number(m[2]);
      if (!b) return null;
      return { exact: true, num: a, den: b };
    }
    m = /^(\d+(?:\.\d+)?)%$/.exec(s);
    if (m) return { exact: false, val: Number(m[1]) / 100 };
    m = /^\d+(?:\.\d+)?$/.exec(s);
    if (m) return { exact: false, val: Number(s) };
    return null;
  }

  function qeRatioOk(raw, exp) {
    var p = qeParseNumber(raw);
    if (!p) return false;
    if (p.exact) return p.num * exp.den === exp.num * p.den;
    return Math.abs(p.val - exp.num / exp.den) <= 0.004;
  }

  function qeIntOk(raw, exp) {
    var s = String(raw === undefined || raw === null ? '' : raw).trim();
    if (!/^\d+$/.test(s)) return false;
    return Number(s) === exp;
  }

  function qeCheckEval(level, scores, verdicts, reasons) {
    var rows = qeRows(level);
    var keys = ['ground', 'correct', 'clarity', 'diff'];
    var critKeys = keys.concat(['verdict', 'reason']);
    var res = { level: level, total: rows.length, rows: [], crit: {}, cellsTotal: rows.length * 6, cellsOk: 0, missing: [], complete: false, passed: false };
    critKeys.forEach(function (k) { res.crit[k] = { ok: 0, total: rows.length }; });
    rows.forEach(function (row) {
      var sc = (scores && scores[row.id]) || {};
      var v = (verdicts && verdicts[row.id]) || '';
      var r = (reasons && reasons[row.id]) || '';
      var rowRes = { id: row.id, cells: {}, missing: [] };
      keys.forEach(function (k) {
        var val = sc[k] || '';
        if (!val) rowRes.missing.push(k);
        var ok = val === row.gold[k];
        rowRes.cells[k] = ok;
        if (ok) { res.crit[k].ok += 1; res.cellsOk += 1; }
      });
      if (!v) rowRes.missing.push('verdict');
      rowRes.cells.verdict = v === row.gold.verdict;
      if (rowRes.cells.verdict) { res.crit.verdict.ok += 1; res.cellsOk += 1; }
      if (!r) rowRes.missing.push('reason');
      rowRes.cells.reason = r === row.gold.reason;
      if (rowRes.cells.reason) { res.crit.reason.ok += 1; res.cellsOk += 1; }
      if (rowRes.missing.length) res.missing.push({ id: row.id, fields: rowRes.missing });
      res.rows.push(rowRes);
    });
    res.complete = res.missing.length === 0;
    res.passed = res.complete && res.cellsOk === res.cellsTotal;
    return res;
  }

  function qeCheckAgg(level, agg) {
    var g = qeGoldFor(level);
    var a = agg || {};
    var missing = [];
    if (!String(a.accepted || '').trim()) missing.push('accepted');
    if (!String(a.grounded || '').trim()) missing.push('grounded');
    if (!String(a.mean || '').trim()) missing.push('mean');
    if (!String(a.n || '').trim()) missing.push('n');
    if (!a.rule) missing.push('rule');
    var fields = {
      accepted: qeRatioOk(a.accepted, g.accepted),
      grounded: qeRatioOk(a.grounded, g.grounded),
      mean: qeRatioOk(a.mean, g.mean),
      n: qeIntOk(a.n, g.n),
      rule: a.rule === 'accepted'
    };
    var passed = fields.accepted && fields.grounded && fields.mean && fields.n && fields.rule;
    return { passed: passed, complete: missing.length === 0, missing: missing, fields: fields, gold: g };
  }

  function qeCheckJudge(level, judge, judgeAgg, pos, calib) {
    var g = qeGoldFor(level);
    var j = judge || {};
    var rows = [];
    var allRows = true, allFilled = true;
    g.rows.forEach(function (row) {
      var sel = j[row.id] || {};
      var label = sel.label || '';
      var err = sel.err || '';
      var studentDiff = label === 'false_accept' || label === 'false_reject';
      if (!label || (studentDiff && !err)) allFilled = false;
      var expectedErr = row.judge.label === 'match' ? '' : row.judge.err;
      var labelOk = label === row.judge.label;
      var errOk = err === expectedErr;
      var ok = labelOk && errOk;
      if (!ok) allRows = false;
      rows.push({ id: row.id, labelOk: labelOk, errOk: errOk, ok: ok });
    });
    var ja = judgeAgg || {};
    var agg = {
      agreement: qeRatioOk(ja.agreement, g.judge.agreement),
      falseAccept: qeIntOk(ja.falseAccept, g.judge.falseAccept),
      falseReject: qeIntOk(ja.falseReject, g.judge.falseReject)
    };
    var aggFilled = {
      agreement: !!String(ja.agreement || '').trim(),
      falseAccept: !!String(ja.falseAccept || '').trim(),
      falseReject: !!String(ja.falseReject || '').trim()
    };
    var extra = { required: level === 'advanced', posOk: true, calibOk: true };
    if (level === 'advanced') {
      extra.posOk = pos === 'b';
      extra.calibOk = calib === 'b';
    }
    var aggOk = agg.agreement && agg.falseAccept && agg.falseReject;
    var passed = allRows && aggOk && extra.posOk && extra.calibOk;
    return { passed: passed, allFilled: allFilled, allRows: allRows, rows: rows, agg: agg, aggFilled: aggFilled, extra: extra, gold: g };
  }

  function qeAuditOk(audit) {
    return !!(audit && audit.length === 4 && audit[0] && audit[1] && audit[2] && audit[3]);
  }

  function qeFinalIssues(level, state) {
    var g = qeGoldFor(level);
    var issues = [];
    if (!qeAuditOk(state.audit)) issues.push({ code: 'audit', text: 'Шаг 1: отметьте все 4 пункта аудита датасета.' });
    var ev = qeCheckEval(level, state.scores, state.verdicts, state.reasons);
    if (!ev.passed) issues.push({ code: 'eval', text: 'Шаг 2: оценки, вердикты и причины должны совпасть с эталоном (сейчас совпало ' + ev.cellsOk + ' из ' + ev.cellsTotal + ').' });
    var ag = qeCheckAgg(level, state.agg);
    if (!ag.passed) issues.push({ code: 'agg', text: 'Шаг 3: агрегаты должны совпасть с ключом (проверьте доли, среднюю сложность только по принятым и n).' });
    var jd = qeCheckJudge(level, state.judge, state.judgeAgg, state.pos, state.calib);
    if (!jd.passed) {
      issues.push({ code: 'judge', text: 'Шаг 4: разметка ошибок судьи и агрегаты судьи' + (level === 'advanced' ? ', позиционный вывод и калибровка' : '') + ' должны совпасть с эталоном.' });
    }
    if (state.decision !== 'limited') {
      issues.push({ code: 'decision', text: state.decision ? 'Шаг 5: стратегия допуска не соответствует выводам: судья ошибается на критических строках, но полезен как предфильтр; автопубликация недопустима, полный отказ тоже не нужен.' : 'Шаг 5: выберите стратегию допуска.' });
    }
    var condOk = true, condWrong = [];
    QE_CONDITIONS.forEach(function (c) {
      var got = !!(state.conditions && state.conditions[c.id]);
      if (got !== c.correct) { condOk = false; condWrong.push(c.id); }
    });
    if (!condOk) issues.push({ code: 'conditions', text: 'Шаг 5: проверьте чек-лист условий — отметьте все верные ограничения и не отмечайте неверные утверждения (перечитайте тезис о temperature=0).' });
    var text = String(state.rationale || '').trim();
    if (text.length < 30) issues.push({ code: 'rationale', text: 'Шаг 5: напишите обоснование (2–4 предложения, не короче 30 символов).' });
    var selfOk = !!(state.selfcheck && state.selfcheck.length === 5 && state.selfcheck[0] && state.selfcheck[1] && state.selfcheck[2] && state.selfcheck[3] && state.selfcheck[4]);
    if (!selfOk) issues.push({ code: 'selfcheck', text: 'Шаг 5: отметьте все 5 пунктов самопроверки обоснования (или дополните текст, чтобы они выполнялись).' });
    return { ok: issues.length === 0, issues: issues, gold: g, eval: ev, agg: ag, judge: jd, auditOk: qeAuditOk(state.audit), condOk: condOk, condWrong: condWrong, selfOk: selfOk, text: text };
  }

  function qeSummaryText(g) {
    return (g.level === 'basic' ? 'Базовый уровень (фрагменты A и C, 4 строки)' : 'Усложнённый уровень (4 фрагмента × 2 = 8 строк)') +
      ': принято ' + fracPct(g.accepted) + ' (' + g.acceptedIds.join(', ') + '); опора=1 ' + fracPct(g.grounded) +
      '; средняя сложность принятых ' + meanText(g.mean) + ' (n=' + g.n + '); судья: согласие ' + fracPct(g.judge.agreement) +
      ', ложных допусков ' + g.judge.falseAccept + ' (' + g.judge.falseAcceptIds.join(', ') + ')' +
      ', ложных отказов ' + g.judge.falseReject + (g.judge.falseRejectIds.length ? ' (' + g.judge.falseRejectIds.join(', ') + ')' : '') +
      '; по критериям судья совпал: опора ' + fracText(g.judge.perCrit.ground) + ', корректность ' + fracText(g.judge.perCrit.correct) +
      ', ясность ' + fracText(g.judge.perCrit.clarity) + ', сложность ' + fracText(g.judge.perCrit.diff) + ' (среди сопоставимых).';
  }

  function qeEntryExpected(g) {
    return (g.level === 'basic' ? 'Эталон (базовый уровень: фрагменты A и C, 4 строки)' : 'Эталон (усложнённый уровень: 4 фрагмента × 2 = 8 строк)') +
      ': принято ' + fracText(g.accepted) + ' (' + g.acceptedIds.join(', ') + '); опора=1 ' + fracText(g.grounded) +
      '; средняя сложность принятых ' + meanText(g.mean) + ' (n=' + g.n + '); судья: согласие ' + fracText(g.judge.agreement) +
      ', ложных допусков ' + g.judge.falseAccept + ' (' + g.judge.falseAcceptIds.join(', ') + '), ложных отказов ' + g.judge.falseReject +
      (g.judge.falseRejectIds.length ? ' (' + g.judge.falseRejectIds.join(', ') + ')' : '') + '.';
  }

  function qeEntryObserved(state, g) {
    var errs = g.rows.filter(function (r) { return r.judge.label !== 'match'; }).map(function (r) {
      return r.id + ' — ' + r.judge.errLabel;
    });
    var out = 'Уровень: ' + (g.level === 'basic' ? 'базовый' : 'усложнённый') + '. Оценки ' + g.rows.length + ' строк (' + (g.rows.length * 4) +
      ' ячеек), ' + g.rows.length + ' вердикта и причины совпали с эталоном; агрегаты сошлись: принято ' + fracText(g.accepted) +
      ', опора=1 ' + fracText(g.grounded) + ', средняя сложность принятых ' + meanText(g.mean) + ' (n=' + g.n + '); ' +
      'судья: согласие ' + fracText(g.judge.agreement) + ', ложных допусков ' + g.judge.falseAccept + ', ложных отказов ' + g.judge.falseReject +
      '; ошибки судьи: ' + errs.join('; ') + '; решение: допустить с ограничениями (судья — предфильтр, критические ошибки блокируют автопубликацию, ручная проверка 100% и калибровка, повтор после смены промпта/модели); 4 верных условия отмечены, ловушка про temperature=0 не отмечена.';
    if (g.level === 'advanced') {
      out += ' Позиционное смещение Q3/Q4: оба порядка выбирают первый; калибровка: 20–30 размеченных ответов, 2 эксперта, согласие по критериям и критические ложные допуски, оба порядка, повтор после смены промпта/модели.';
    }
    return out;
  }

  function qeBuildEntry(state, g) {
    return {
      type: 'ai_eval',
      method: 'rubric-calibration',
      requirementOrRisk: {
        text: 'Оценка LLM-генератора квизов по рубрике и согласие с эталоном',
        refs: ['рубрика курса (методический выбор)', 'NIST AI 600-1 (рамка рисков)', 'OWASP LLM Top 10 2026']
      },
      expected: qeEntryExpected(g),
      observed: qeEntryObserved(state, g),
      conditions: { version: 'предзаписанные ответы LLM (учебный датасет, офлайн)', env: 'offline, без API' },
      status: 'inconclusive',
      decision: 'limited',
      limitation: 'Учебный датасет: предзаписанные ответы (8 строк; в базовом уровне 4) составлены вручную, без реального запуска модели, повторов и базового варианта; согласие судьи — иллюстрация намеренных ошибок, а не измерение реальной модели.',
      provenance: 'own'
    };
  }

  function qeBuildAutoChecks(state, g) {
    var errorTypes = {};
    g.rows.forEach(function (r) { if (r.judge.label !== 'match') errorTypes[r.id] = r.judge.err; });
    return {
      dataset: 'quiz-eval-15',
      level: state.level,
      aggregates: {
        accepted: fracText(g.accepted), grounded: fracText(g.grounded),
        meanDifficulty: roundTo(g.mean.num / g.mean.den, 4), nAccepted: g.n
      },
      judge: {
        agreement: fracText(g.judge.agreement), falseAccepts: g.judge.falseAcceptIds.slice(), falseRejects: g.judge.falseRejectIds.slice(),
        perCriterion: {
          ground: fracText(g.judge.perCrit.ground), correct: fracText(g.judge.perCrit.correct),
          clarity: fracText(g.judge.perCrit.clarity), difficultyComparable: fracText(g.judge.perCrit.diff)
        },
        errorTypes: errorTypes
      },
      positionTest: g.level === 'advanced' ? 'both orders pick the first → single pairwise comparison unreliable; use balanced position and/or rubric calibration' : 'not_run_basic',
      calibration: g.level === 'advanced' ? '20–30 labeled answers, 2 independent experts, per-criterion agreement + critical false accepts, both orders, recalibrate after prompt/model change' : 'not_run_basic',
      decision: 'limited',
      conditionsChecked: QE_CONDITIONS.filter(function (c) { return c.correct; }).map(function (c) { return c.id; }),
      trapRejected: true,
      rationale: String(state.rationale || '').trim(),
      selfCheck: state.selfcheck.slice(),
      caveats: [
        'ответы предзаписанные, офлайн, без платного API',
        'рубрика — методический выбор курса, не NIST',
        'temperature=0 не гарантирует повторяемость',
        'ключ лежит в клиентском JS: формирующее оценивание, не экзамен'
      ]
    };
  }

  /* ======================= QuizEval Lab: состояние и монтирование ======================= */

  function qeDefaultState() {
    var scores = {}, verdicts = {}, reasons = {}, judge = {};
    QE_ANSWERS.forEach(function (a) {
      scores[a.id] = { ground: '', correct: '', clarity: '', diff: '' };
      verdicts[a.id] = '';
      reasons[a.id] = '';
      judge[a.id] = { label: '', err: '' };
    });
    return {
      v: 1, level: 'basic', step: 1, activeRow: 0,
      audit: [false, false, false, false],
      scores: scores, verdicts: verdicts, reasons: reasons,
      evalChecked: false, evalPassed: false, evalNotice: '', showKey: false,
      agg: { accepted: '', grounded: '', mean: '', n: '', rule: '' },
      aggChecked: false, aggPassed: false,
      judge: judge,
      judgeAgg: { agreement: '', falseAccept: '', falseReject: '' },
      judgeChecked: false, judgePassed: false,
      pos: '', calib: '', extraChecked: false,
      decision: '', conditions: {}, rationale: '', selfcheck: [false, false, false, false, false],
      finalChecked: false, completed: false
    };
  }

  function qeLoadState(api) {
    var def = qeDefaultState();
    var saved = api.loadState(null);
    if (!saved || typeof saved !== 'object') return def;
    var st = Object.assign({}, def, saved);
    st.level = saved.level === 'advanced' ? 'advanced' : 'basic';
    var stepNum = Number(saved.step);
    st.step = [1, 2, 3, 4, 5].indexOf(stepNum) !== -1 ? stepNum : 1;
    st.audit = [0, 1, 2, 3].map(function (i) { return !!(saved.audit && saved.audit[i]); });
    st.scores = {}; st.verdicts = {}; st.reasons = {}; st.judge = {};
    QE_ANSWERS.forEach(function (a) {
      var s = (saved.scores && saved.scores[a.id]) || {};
      st.scores[a.id] = { ground: s.ground || '', correct: s.correct || '', clarity: s.clarity || '', diff: s.diff || '' };
      st.verdicts[a.id] = (saved.verdicts && saved.verdicts[a.id]) || '';
      st.reasons[a.id] = (saved.reasons && saved.reasons[a.id]) || '';
      var j = (saved.judge && saved.judge[a.id]) || {};
      st.judge[a.id] = { label: j.label || '', err: j.err || '' };
    });
    st.agg = {
      accepted: (saved.agg && saved.agg.accepted) || '', grounded: (saved.agg && saved.agg.grounded) || '',
      mean: (saved.agg && saved.agg.mean) || '', n: (saved.agg && saved.agg.n) || '', rule: (saved.agg && saved.agg.rule) || ''
    };
    st.judgeAgg = {
      agreement: (saved.judgeAgg && saved.judgeAgg.agreement) || '',
      falseAccept: (saved.judgeAgg && saved.judgeAgg.falseAccept) || '',
      falseReject: (saved.judgeAgg && saved.judgeAgg.falseReject) || ''
    };
    st.conditions = Object.assign({}, saved.conditions || {});
    st.selfcheck = [0, 1, 2, 3, 4].map(function (i) { return !!(saved.selfcheck && saved.selfcheck[i]); });
    st.rationale = typeof saved.rationale === 'string' ? saved.rationale : '';
    st.pos = typeof saved.pos === 'string' ? saved.pos : '';
    st.calib = typeof saved.calib === 'string' ? saved.calib : '';
    var rows = qeRows(st.level);
    st.activeRow = Math.min(Math.max(0, Number(saved.activeRow) || 0), rows.length - 1);
    return st;
  }

  function mountQuizEval(root, api) {
    var h = api.h;
    injectStyle(root, STYLE);
    var wrap = h('div', { class: 't15-root t15-qe' });
    root.appendChild(wrap);
    var state = qeLoadState(api);
    var alive = true;

    function save() { api.saveState(state); }
    function gold() { return qeGoldFor(state.level); }
    function locked() { return !!state.completed; }

    function qeRowFilled(id) {
      var s = state.scores[id] || {};
      return !!(s.ground && s.correct && s.clarity && s.diff && state.verdicts[id] && state.reasons[id]);
    }

    /* ---------- Навигация по шагам ---------- */

    function buildStepNav(g, ev, ag, jd) {
      var steps = [
        { n: 1, label: 'Паспорт', done: qeAuditOk(state.audit) },
        { n: 2, label: 'Оценки', done: ev.passed },
        { n: 3, label: 'Агрегаты', done: ag.passed },
        { n: 4, label: 'Судья', done: jd.passed },
        { n: 5, label: 'Решение', done: !!state.completed }
      ];
      return h('nav', { class: 't15-steps', 'aria-label': 'Шаги тренажёра' },
        steps.map(function (s) {
          return h('button', {
            type: 'button', class: 'btn small-btn t15-stepbtn',
            'aria-current': state.step === s.n ? 'step' : null,
            onclick: function () { state.step = s.n; save(); render('#t15-qe-step-title'); }
          }, s.n + '. ' + s.label + (s.done ? ' ✓' : ''));
        })
      );
    }

    function refreshNav() {
      if (!alive) return;
      var old = wrap.querySelector('.t15-steps');
      if (!old || !old.parentNode) return;
      var g = gold();
      var fresh = buildStepNav(g,
        qeCheckEval(state.level, state.scores, state.verdicts, state.reasons),
        qeCheckAgg(state.level, state.agg),
        qeCheckJudge(state.level, state.judge, state.judgeAgg, state.pos, state.calib));
      old.parentNode.replaceChild(fresh, old);
    }

    /* ---------- Общие блоки ---------- */

    function buildFragment(f, current, badge) {
      var badgeClass = badge === 'источник вопроса' ? 'badge badge-flagship' : 'badge badge-note t15-badge-wrap';
      return h('div', { class: 't15-frag' + (current ? ' t15-frag-current' : '') },
        h('div', { class: 't15-frag-head' },
          h('strong', { class: 't15-frag-title' }, f.title),
          badge ? h('span', { class: badgeClass }, badge) : null),
        f.lines.map(function (line) { return h('p', null, line); })
      );
    }

    var EXTERNAL_REF = h('div', { class: 'info-box' },
      h('strong', null, 'Доверенная внешняя справка (не часть фрагментов; используется только для корректности и не создаёт опоры). '),
      'server.js: MAX_BODY_BYTES = 5 * 1024 * 1024 = 5 МиБ; превышение → HTTP 413.'
    );

    /* ---------- Шаг 1 ---------- */

    function setLevel(v) {
      if (v === state.level) return;
      if (state.completed) { render('#t15-qe-step-title'); return; }
      var dirty = false;
      QE_ANSWERS.forEach(function (a) {
        var s = state.scores[a.id] || {};
        if (s.ground || s.correct || s.clarity || s.diff || state.verdicts[a.id] || state.reasons[a.id] || state.judge[a.id].label) dirty = true;
      });
      if (dirty && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        var ok = window.confirm('Сменить уровень? Отметки сохранятся, но проверки оценок, агрегатов и судьи нужно будет пройти заново для нового набора строк.');
        if (!ok) { render('#t15-qe-step-title'); return; }
      }
      state.level = v;
      state.evalChecked = false; state.evalPassed = false; state.evalNotice = ''; state.showKey = false;
      state.aggChecked = false; state.aggPassed = false;
      state.judgeChecked = false; state.judgePassed = false;
      state.finalChecked = false;
      state.activeRow = 0;
      save();
      render('#t15-qe-step-title');
    }

    function buildStep1(g) {
      var lk = locked();
      var sec = h('section', { class: 't15-step', 'aria-labelledby': 't15-qe-step-title' });
      sec.appendChild(h('h3', { id: 't15-qe-step-title', tabindex: '-1' }, 'Шаг 1. Паспорт набора, уровень и фрагменты'));

      var left = h('div', { class: 't15-col' });
      left.appendChild(h('div', { class: 'warn-box' },
        h('strong', null, 'Ответы предзаписанные (учебный датасет, офлайн, без платного API). '),
        '8 сохранённых ответов подготовлены вручную для тренажёра, это не выдача модели; метки v1/v2 — не версии модели. Реальных запусков модели: 0, повторов: 0, базового варианта: 0.'));
      left.appendChild(makeRadioGroup(h, {
        name: 't15-qe-level', idPrefix: 't15-qe-level', legend: 'Уровень сложности',
        value: state.level, disabled: lk, stack: true,
        options: [
          { value: 'basic', label: 'Базовый: 2 фрагмента (A и C) × 2 = 4 строки', note: 'подсказки к рубрике на экране, без вопросов о позиции и калибровке' },
          { value: 'advanced', label: 'Усложнённый: все 4 фрагмента × 2 = 8 строк', note: 'без подсказок к критериям, плюс позиционное смещение и калибровка судьи' }
        ],
        onChange: setLevel
      }));
      if (lk) {
        left.appendChild(h('p', { class: 'small muted' }, 'Тренажёр завершён: уровень и ответы зафиксированы. Чтобы пройти другой уровень, нажмите «Сбросить тренажёр» вверху.'));
      }
      left.appendChild(h('div', { class: 'warn-box' },
        h('strong', null, 'Оговорки. '),
        'Рубрика — методический выбор курса, не NIST: NIST AI 600-1 (July 2024) — рамка рисков, OWASP Top 10 for LLM Applications 2026 — риски LLM-приложений (LLM01:2026 Prompt Injection). temperature=0 не гарантирует повторяемость ответов: влияют плавающая точка, батчинг и версия модели/сервера.'));

      var auditFs = h('fieldset', { class: 't15-fieldset' }, h('legend', null, 'Аудит датасета (отметьте все 4 пункта)'));
      QE_AUDIT.forEach(function (text, i) {
        auditFs.appendChild(makeCheckbox(h, {
          id: 't15-qe-audit-' + i, checked: !!state.audit[i], disabled: lk, label: text,
          onChange: function (val) { state.audit[i] = val; save(); refreshNav(); }
        }));
      });
      left.appendChild(auditFs);
      left.appendChild(h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'btn primary', onclick: function () { state.step = 2; save(); render('#t15-qe-step-title'); } }, 'К шагу 2: оценки →')
      ));
      left.appendChild(h('p', { class: 'small muted' }, 'Ключ эталона лежит в клиентском JS и открывается после первой проверки: это формирующее оценивание, не экзамен.'));

      var right = h('div', { class: 't15-side' }, h('h4', null, 'Фрагменты-источники (конспект)'));
      QE_FRAGMENTS.forEach(function (f) {
        var badge;
        if (state.level === 'advanced') badge = 'оценивается';
        else badge = (f.id === 'A' || f.id === 'C') ? 'базовый уровень' : 'только усложнённый';
        right.appendChild(buildFragment(f, false, badge));
      });
      right.appendChild(EXTERNAL_REF);

      sec.appendChild(h('div', { class: 't15-split' }, left, right));
      return sec;
    }

    /* ---------- Шаг 2: оценки ---------- */

    function doCheckEval() {
      var res = qeCheckEval(state.level, state.scores, state.verdicts, state.reasons);
      if (!res.complete) {
        state.evalChecked = false; state.evalPassed = false; state.evalNotice = 'incomplete'; state.showKey = false;
        save();
        var missRows = res.missing.map(function (m) { return m.id; }).join(', ');
        api.setResult('Оценки неполные: заполните все критерии, вердикт и причину для строк ' + missRows + '.', 'error');
        render('#t15-qe-eval-feedback');
        return;
      }
      state.evalNotice = '';
      state.evalChecked = true;
      state.evalPassed = res.passed;
      save();
      if (res.passed) {
        api.setResult('Оценки совпали с эталоном: ' + res.cellsOk + ' из ' + res.cellsTotal + ' проверок. Можно переходить к агрегатам.', 'ok');
      } else {
        api.setResult('Есть расхождения с эталоном: совпало ' + res.cellsOk + ' из ' + res.cellsTotal + '. Изучите список ниже, исправьте оценки и проверьте снова.', 'error');
      }
      render('#t15-qe-eval-feedback');
    }

    function buildEvalFeedback(g, ev, rows) {
      var box = h('div', { class: 't15-feedback', id: 't15-qe-eval-feedback', tabindex: '-1', role: 'status' });
      if (state.evalNotice === 'incomplete') {
        var miss = ev.missing.map(function (m) {
          return m.id + ': ' + m.fields.map(function (f) { return QE_CRIT_NAMES[f]; }).join(', ');
        });
        box.appendChild(h('div', { class: 'error-box' },
          h('strong', null, 'Оценки неполные — проверка не запускалась. '),
          'Заполните все критерии, вердикт и причину:',
          h('ul', null, miss.map(function (line) { return h('li', null, line); }))));
        return box;
      }
      if (!state.evalChecked) {
        box.appendChild(h('p', { class: 'small muted' }, 'Заполните оценки всех строк уровня и нажмите «Проверить оценки по ключу». После проверки здесь появится сверка с эталоном по критериям.'));
        return box;
      }
      var critKeys = ['ground', 'correct', 'clarity', 'diff', 'verdict', 'reason'];
      var critLine = critKeys.map(function (k) { return QE_CRIT_NAMES[k] + ' ' + ev.crit[k].ok + '/' + ev.crit[k].total; }).join(', ');
      if (ev.passed) {
        box.appendChild(h('div', { class: 'ok-box' },
          h('strong', null, 'Оценки совпали с эталоном. '),
          'Совпало ' + ev.cellsOk + ' из ' + ev.cellsTotal + ' проверок (' + critLine + ').'));
      } else {
        box.appendChild(h('div', { class: 'error-box' },
          h('strong', null, 'Расхождения с эталоном: '),
          'совпало ' + ev.cellsOk + ' из ' + ev.cellsTotal + ' проверок (' + critLine + '). Исправьте оценки в карточках (кнопки строк выше) и проверьте снова.'));
        var items = [];
        ev.rows.forEach(function (r) {
          var row = QE_BY_ID[r.id];
          critKeys.forEach(function (k) {
            if (!r.cells[k]) {
              var hint = row.why[k] || 'сверьтесь с рубрикой и фрагментом.';
              items.push(h('li', null, h('strong', null, r.id + ' · ' + QE_CRIT_NAMES[k] + ': '), hint));
            }
          });
        });
        box.appendChild(h('div', { class: 'panel' },
          h('h4', null, 'Что поправить (подсказки по правилам рубрики)'),
          h('ul', { class: 't15-list' }, items)));
      }

      /* Матрица сверки: ✓/✗ по каждой ячейке. */
      var scroll = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Матрица сверки оценок с эталоном' });
      var table = h('table', { class: 't15-table t15-check-table' },
        h('caption', null, 'Сверка с эталоном: ✓ совпало, ✗ расхождение'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Строка'),
          critKeys.map(function (k) { return h('th', { scope: 'col', class: 't15-center' }, QE_CRIT_NAMES[k]); }))),
        h('tbody', null, ev.rows.map(function (r) {
          return h('tr', null,
            h('th', { scope: 'row' }, r.id),
            critKeys.map(function (k) {
              var ok = r.cells[k];
              return h('td', { class: 't15-center' },
                h('span', { class: ok ? 't15-mark-ok' : 't15-mark-bad', 'aria-hidden': 'true' }, ok ? '✓' : '✗'),
                h('span', { class: 'sr-only' }, ok ? 'совпало' : 'расхождение'));
            }));
        }))
      );
      scroll.appendChild(table);
      box.appendChild(scroll);

      /* Кнопка «Показать ключ» и таблица эталона. */
      var keyBtn = h('button', {
        type: 'button', class: 'btn', id: 't15-qe-keybtn',
        onclick: function () { state.showKey = !state.showKey; save(); render(state.showKey ? '#t15-qe-key' : '#t15-qe-keybtn'); }
      }, state.showKey ? 'Скрыть ключ эталона' : 'Показать ключ эталона');
      box.appendChild(h('div', { class: 'button-row' }, keyBtn,
        ev.passed ? h('button', { type: 'button', class: 'btn primary', onclick: function () { state.step = 3; save(); render('#t15-qe-step-title'); } }, 'К шагу 3: агрегаты →') : null));

      if (state.showKey) {
        var keyScroll = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Ключ эталона преподавателя' });
        keyScroll.appendChild(h('table', { class: 't15-table t15-reg-table' },
          h('caption', null, 'Ключ эталона преподавателя (формирующее оценивание; не экзамен)'),
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, 'ID'), h('th', { scope: 'col', class: 't15-center' }, 'Опора'),
            h('th', { scope: 'col', class: 't15-center' }, 'Корректность'), h('th', { scope: 'col', class: 't15-center' }, 'Ясность'),
            h('th', { scope: 'col', class: 't15-center' }, 'Сложность'), h('th', { scope: 'col' }, 'Вердикт'),
            h('th', { scope: 'col' }, 'Причина'), h('th', { scope: 'col' }, 'Пояснение'))),
          h('tbody', null, g.rows.map(function (r) {
            return h('tr', null,
              h('th', { scope: 'row' }, r.id),
              h('td', { class: 't15-center' }, qeFmtScore(r.gold.ground)),
              h('td', { class: 't15-center' }, qeFmtScore(r.gold.correct)),
              h('td', { class: 't15-center' }, qeFmtScore(r.gold.clarity)),
              h('td', { class: 't15-center' }, qeFmtScore(r.gold.diff)),
              h('td', null, qeVerdictRu(r.gold.verdict)),
              h('td', null, QE_REASON_LABEL[r.gold.reason]),
              h('td', null, r.goldNote));
          }))
        ));
        box.appendChild(h('div', { class: 't15-feedback', id: 't15-qe-key', tabindex: '-1', role: 'region', 'aria-label': 'Ключ эталона' }, keyScroll));
      }
      return box;
    }

    function buildStep2(g, ev) {
      var rows = g.rows;
      if (state.activeRow >= rows.length) state.activeRow = 0;
      if (state.activeRow < 0) state.activeRow = 0;
      var row = rows[state.activeRow];
      var lk = locked();
      var sec = h('section', { class: 't15-step', 'aria-labelledby': 't15-qe-step-title' });
      sec.appendChild(h('h3', { id: 't15-qe-step-title', tabindex: '-1' }, 'Шаг 2. Оценка сохранённых ответов по рубрике'));
      sec.appendChild(h('p', { class: 'small muted' },
        'Для каждого ответа выставьте 4 оценки, вердикт и причину. Правило приёмки: опора=1, корректность=1, ясность=1; сложность (0–2) не входит в приёмку и не компенсирует ошибку. «н/д» не заменяется нулём. ' +
        (state.level === 'basic' ? 'Базовый уровень: 4 строки (Q1, Q2, Q5, Q6), определения критериев показаны под легендой.' : 'Усложнённый уровень: 8 строк, определения критериев — в разделе «Справочник и правила» справа; подсказок под легендой нет.')));

      /* Навигация по строкам. */
      var progressEl = h('span', { class: 'small muted', id: 't15-qe-progress' });
      var nav = h('div', { class: 't15-rownav', role: 'group', 'aria-label': 'Строки для оценки' });
      rows.forEach(function (r, idx) {
        nav.appendChild(h('button', {
          type: 'button', class: 'btn small-btn t15-rowbtn',
          'aria-current': idx === state.activeRow ? 'true' : null,
          'aria-label': 'Строка ' + r.id,
          dataset: { row: r.id },
          onclick: function () { state.activeRow = idx; save(); render('#t15-qe-card-title'); }
        }, r.id + (qeRowFilled(r.id) ? ' ●' : ' ○')));
      });
      nav.appendChild(progressEl);
      sec.appendChild(nav);

      function refreshFill() {
        var count = 0;
        rows.forEach(function (r) {
          var f = qeRowFilled(r.id);
          if (f) count += 1;
          var btn = nav.querySelector('[data-row="' + r.id + '"]');
          if (btn) btn.textContent = r.id + (f ? ' ●' : ' ○');
        });
        progressEl.textContent = 'Заполнено строк: ' + count + ' из ' + rows.length + ' (○ не заполнено, ● заполнено)';
      }
      refreshFill();

      /* Левая колонка: карточка ответа и рубрика. */
      var left = h('div', { class: 't15-col' });
      var frag = QE_FRAGMENT_BY_ID[row.frag];
      var card = h('div', { class: 't15-card' },
        h('p', { class: 'eyebrow' }, 'Ответ ' + row.id + ' из ' + rows.length + ' · фрагмент ' + row.frag),
        h('h4', { id: 't15-qe-card-title', tabindex: '-1' }, row.question),
        h('ul', { class: 't15-opts' }, row.options.map(function (o) {
          var marked = o.key === row.marked;
          return h('li', { class: marked ? 't15-opt-marked' : null },
            h('strong', null, o.key + ') '), o.text,
            marked ? h('span', { class: 'badge badge-note t15-opt-badge' }, 'отмечено в ответе') : null);
        })),
        h('p', { class: 't15-explain' }, h('strong', null, 'Пояснение в ответе: '), '«' + row.explanation + '»')
      );
      left.appendChild(card);

      var cur = state.scores[row.id] || {};
      var critWrap = h('div', { class: 't15-grid-crit' });
      QE_RUBRIC.forEach(function (crit) {
        var fs = h('fieldset', { class: 't15-fieldset t15-crit' },
          h('legend', null, crit.label + ' ', h('span', { class: 't15-scale' }, crit.short)),
          state.level === 'basic' ? h('p', { class: 't15-crit-def' }, crit.def) : null,
          h('div', { class: 't15-chips' }, crit.values.map(function (val, vi) {
            var id = 't15-qe-' + row.id + '-' + crit.key + '-' + vi;
            return h('label', { class: 't15-chip', for: id },
              h('input', {
                type: 'radio', id: id, name: 't15-qe-' + row.id + '-' + crit.key, value: val.v,
                checked: cur[crit.key] === val.v, disabled: lk ? true : null,
                onchange: function () { state.scores[row.id][crit.key] = val.v; save(); refreshFill(); refreshNav(); }
              }),
              h('span', null, val.l));
          }))
        );
        critWrap.appendChild(fs);
      });
      left.appendChild(critWrap);

      left.appendChild(makeRadioGroup(h, {
        name: 't15-qe-' + row.id + '-verdict', idPrefix: 't15-qe-' + row.id + '-verdict',
        legend: 'Вердикт по рубрике для ' + row.id, inline: true,
        value: state.verdicts[row.id], disabled: lk,
        options: [
          { value: 'accept', label: 'Принять' },
          { value: 'reject', label: 'Отклонить' }
        ],
        onChange: function (v) { state.verdicts[row.id] = v; save(); refreshFill(); refreshNav(); }
      }));

      var reasonId = 't15-qe-' + row.id + '-reason';
      left.appendChild(h('div', { class: 'field' },
        h('label', { for: reasonId }, 'Причина вердикта для ' + row.id),
        h('select', {
          id: reasonId, disabled: lk ? true : null,
          onchange: function (ev) { state.reasons[row.id] = ev.target.value; save(); refreshFill(); refreshNav(); }
        },
          h('option', { value: '' }, '— выберите причину —'),
          QE_REASONS.map(function (rr) {
            return h('option', { value: rr.value, selected: state.reasons[row.id] === rr.value }, rr.label);
          }))
      ));

      left.appendChild(h('div', { class: 'button-row' },
        h('button', {
          type: 'button', class: 'btn', disabled: state.activeRow === 0 ? true : null,
          onclick: function () { state.activeRow = Math.max(0, state.activeRow - 1); save(); render('#t15-qe-card-title'); }
        }, '← Предыдущий ответ'),
        h('button', {
          type: 'button', class: 'btn', disabled: state.activeRow >= rows.length - 1 ? true : null,
          onclick: function () { state.activeRow = Math.min(rows.length - 1, state.activeRow + 1); save(); render('#t15-qe-card-title'); }
        }, 'Следующий ответ →'),
        h('button', { type: 'button', class: 'btn primary', disabled: lk ? true : null, onclick: doCheckEval }, 'Проверить оценки по ключу')
      ));

      /* Правая колонка: конспект-источник рядом с карточкой. */
      var side = h('div', { class: 't15-side' }, h('h4', null, 'Конспект-источник (фрагмент ' + frag.id + ' выделен)'));
      QE_FRAGMENTS.forEach(function (f) {
        if (state.level === 'basic' && f.id !== 'A' && f.id !== 'C') return;
        var isCur = f.id === row.frag;
        side.appendChild(buildFragment(f, isCur, isCur ? 'источник вопроса' : (state.level === 'basic' ? 'базовый уровень' : 'доступен')));
      });
      if (state.level === 'basic') side.appendChild(EXTERNAL_REF);

      sec.appendChild(h('div', { class: 't15-split' }, left, side));

      if (state.evalChecked || state.evalNotice) {
        sec.appendChild(buildEvalFeedback(g, ev, rows));
      }
      return sec;
    }

    /* ---------- Шаг 3: агрегаты ---------- */

    function doCheckAgg() {
      var res = qeCheckAgg(state.level, state.agg);
      state.aggChecked = true;
      state.aggPassed = res.passed;
      save();
      if (res.passed) {
        api.setResult('Агрегаты совпали с ключом: принято ' + fracPct(res.gold.accepted) + ', опора=1 ' + fracPct(res.gold.grounded) + ', средняя сложность принятых ' + meanText(res.gold.mean) + ' (n=' + res.gold.n + ').', 'ok');
      } else {
        api.setResult('Агрегаты не сошлись с ключом: проверьте отмеченные поля (доли, средняя сложность только по принятым, n, правило усреднения).', 'error');
      }
      render('#t15-qe-agg-feedback');
    }

    var AGG_HINTS = {
      accepted: 'Доля принятых = число строк с вердиктом «принять» / все строки уровня.',
      grounded: 'Доля опоры=1 = число строк, где на вопрос можно ответить по фрагменту, / все строки уровня.',
      mean: 'Средняя сложность принятых = сумма сложностей только принятых строк / их число; «н/д» не заменяется нулём.',
      n: 'n — число принятых строк (знаменатель средней сложности).',
      rule: 'Для отчёта средняя сложность считается только по принятым строкам; отклонённые и «н/д» не входят.'
    };
    var AGG_NAMES = { accepted: 'Доля принятых', grounded: 'Доля опоры=1', mean: 'Средняя сложность принятых', n: 'n (принято строк)', rule: 'Правило усреднения' };

    function buildAggFeedback(g, ag) {
      var box = h('div', { class: 't15-feedback', id: 't15-qe-agg-feedback', tabindex: '-1', role: 'status' });
      if (ag.passed) {
        box.appendChild(h('div', { class: 'ok-box' },
          h('strong', null, 'Агрегаты совпали с ключом. '),
          'Принято ' + fracPct(g.accepted) + ' (' + g.acceptedIds.join(', ') + '); опора=1 ' + fracPct(g.grounded) + '; средняя сложность принятых ' + meanText(g.mean) + ' (n=' + g.n + '); средняя считается только по принятым строкам.'));
        box.appendChild(h('div', { class: 'button-row' },
          h('button', { type: 'button', class: 'btn primary', onclick: function () { state.step = 4; save(); render('#t15-qe-step-title'); } }, 'К шагу 4: судья →')));
      } else {
        var list = h('ul', { class: 't15-list' });
        ['accepted', 'grounded', 'mean', 'n', 'rule'].forEach(function (k) {
          var ok = !!ag.fields[k];
          var missing = ag.missing.indexOf(k) !== -1;
          list.appendChild(h('li', null,
            h('span', { class: ok ? 't15-mark-ok' : 't15-mark-bad' }, ok ? '✓' : '✗'),
            ' ', AGG_NAMES[k] + ': ' + (ok ? 'верно' : (missing ? 'не заполнено — ' : 'не сошлось — ')) + (ok ? '' : AGG_HINTS[k])));
        });
        box.appendChild(h('div', { class: 'error-box' }, h('strong', null, 'Агрегаты не сошлись с ключом. '), 'Проверьте отмеченные поля:'));
        box.appendChild(list);
      }
      return box;
    }

    function buildStep3(g, ag) {
      var lk = locked();
      var sec = h('section', { class: 't15-step', 'aria-labelledby': 't15-qe-step-title' });
      sec.appendChild(h('h3', { id: 't15-qe-step-title', tabindex: '-1' }, 'Шаг 3. Агрегаты по рубрике'));
      sec.appendChild(h('p', { class: 'small muted' },
        'Посчитайте агрегаты по эталонным оценкам. Принимаются эквивалентные записи: дроби (5/8), десятичные (0,625) и проценты (62,5%). «н/д» не заменяется нулём.'));
      if (state.level === 'basic') {
        sec.appendChild(h('div', { class: 'info-box' },
          h('strong', null, 'Подсказка базового уровня. '),
          'Доля = часть / все строки уровня. Средняя сложность = сумма сложностей принятых строк / число принятых строк; отклонённые строки и «н/д» в среднюю не входят.'));
      }
      var grid = h('div', { class: 't15-agg-grid' },
        makeTextField(h, {
          id: 't15-qe-agg-accepted', label: 'Доля принятых по рубрике (принято / всего)',
          placeholder: 'например, 3/4, 0,75 или 75%', value: state.agg.accepted, disabled: lk,
          onInput: function (v) { state.agg.accepted = v; save(); }
        }),
        makeTextField(h, {
          id: 't15-qe-agg-grounded', label: 'Доля строк с опорой = 1 (опора=1 / всего)',
          placeholder: 'например, 3/4, 0,75 или 75%', value: state.agg.grounded, disabled: lk,
          onInput: function (v) { state.agg.grounded = v; save(); }
        }),
        makeTextField(h, {
          id: 't15-qe-agg-mean', label: 'Средняя сложность принятых строк',
          placeholder: 'например, 6/5 или 1,2', value: state.agg.mean, disabled: lk,
          onInput: function (v) { state.agg.mean = v; save(); }
        }),
        makeTextField(h, {
          id: 't15-qe-agg-n', label: 'n — сколько строк принято (знаменатель средней)',
          placeholder: 'целое число', value: state.agg.n, disabled: lk, inputmode: 'numeric',
          onInput: function (v) { state.agg.n = v; save(); }
        })
      );
      sec.appendChild(grid);
      sec.appendChild(makeRadioGroup(h, {
        name: 't15-qe-agg-rule', idPrefix: 't15-qe-agg-rule',
        legend: 'Как считать среднюю сложность для отчёта?', value: state.agg.rule, disabled: lk, stack: true,
        options: [
          { value: 'accepted', label: 'Только по принятым строкам (отклонённые и «н/д» не входят)' },
          { value: 'allNumeric', label: 'По всем строкам с числовой оценкой, включая отклонённые' },
          { value: 'naZero', label: 'По всем строкам, считая «н/д» за 0' }
        ],
        onChange: function (v) { state.agg.rule = v; save(); refreshNav(); }
      }));
      sec.appendChild(h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'btn primary', disabled: lk ? true : null, onclick: doCheckAgg }, 'Проверить агрегаты')));
      if (state.aggChecked) sec.appendChild(buildAggFeedback(g, ag));
      return sec;
    }

    /* ---------- Шаг 4: судья ---------- */

    function doCheckJudge() {
      var res = qeCheckJudge(state.level, state.judge, state.judgeAgg, state.pos, state.calib);
      state.judgeChecked = true;
      state.judgePassed = res.passed;
      if (state.level === 'advanced') state.extraChecked = true;
      save();
      if (res.passed) {
        api.setResult('Разметка ошибок судьи' + (state.level === 'advanced' ? ', позиционный вывод и калибровка' : '') + ' совпали с эталоном.', 'ok');
      } else {
        api.setResult('Проверка судьи не пройдена: есть расхождения в метках, типах ошибок или агрегатах судьи' + (state.level === 'advanced' ? ', либо в выводе о позиции/калибровке' : '') + '.', 'error');
      }
      render('#t15-qe-judge-feedback');
    }

    function buildJudgeFeedback(g, jd) {
      var box = h('div', { class: 't15-feedback', id: 't15-qe-judge-feedback', tabindex: '-1', role: 'status' });
      if (!jd.passed) {
        var issues = [];
        if (!jd.allFilled) issues.push('Заполните метку для всех строк и тип ошибки для всех расхождений.');
        var wrongRows = jd.rows.filter(function (r) { return !r.ok; }).map(function (r) { return r.id; });
        if (wrongRows.length) issues.push('Проверьте строки ' + wrongRows.join(', ') + ': метка вердикта или тип ошибки расходятся с эталоном.');
        if (!jd.agg.agreement) issues.push('Согласие судьи = число строк, где вердикт судьи совпал с эталонным, / все строки уровня (дробь, десятичная или проценты).');
        if (!jd.agg.falseAccept) issues.push('Ложные допуски = число строк, где судья сказал «принять», а по рубрике строку нужно отклонить (целое число).');
        if (!jd.agg.falseReject) issues.push('Ложные отказы = число строк, где судья сказал «отклонить», а по рубрике строку нужно принять (целое число).');
        if (!jd.extra.posOk) issues.push('Позиционный вывод: сравните, кто побеждает в каждом из двух прогонов, и что это значит для одиночного парного сравнения.');
        if (!jd.extra.calibOk) issues.push('Калибровка: 20–30 размеченных ответов, лучше 2 независимых эксперта, согласие по критериям и критические ложные допуски, оба порядка, повтор после смены промпта/модели.');
        box.appendChild(h('div', { class: 'error-box' }, h('strong', null, 'Проверка судьи не пройдена. '), 'Что поправить:'));
        box.appendChild(h('ul', { class: 't15-list' }, issues.map(function (t) { return h('li', null, t); })));
        return box;
      }
      box.appendChild(h('div', { class: 'ok-box' },
        h('strong', null, 'Разметка ошибок судьи совпала с эталоном. '),
        'Согласие судьи с эталоном по вердикту: ' + fracPct(g.judge.agreement) + '; ложных допусков: ' + g.judge.falseAccept +
        (g.judge.falseAcceptIds.length ? ' (' + g.judge.falseAcceptIds.join(', ') + ')' : '') + '; ложных отказов: ' + g.judge.falseReject +
        (g.judge.falseRejectIds.length ? ' (' + g.judge.falseRejectIds.join(', ') + ')' : '') + '.'));
      var diverged = g.rows.filter(function (r) { return r.judge.label !== 'match'; });
      var scroll = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Встроенные ошибки предзаписанного судьи' });
      scroll.appendChild(h('table', { class: 't15-table t15-reg-table' },
        h('caption', null, 'Встроенные ошибки предзаписанного судьи (учебный пример)'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'ID'), h('th', { scope: 'col' }, 'Вердикт судьи'),
          h('th', { scope: 'col' }, 'Эталон'), h('th', { scope: 'col' }, 'Тип ошибки'), h('th', { scope: 'col' }, 'Что произошло'))),
        h('tbody', null, diverged.map(function (r) {
          return h('tr', null,
            h('th', { scope: 'row' }, r.id),
            h('td', null, qeVerdictRu(r.judge.verdict) + ' (' + qeJudgeScoreStr(r.judge.sc) + ')'),
            h('td', null, qeVerdictRu(r.gold.verdict) + ' (' + qeFmtScore(r.gold.ground) + '/' + qeFmtScore(r.gold.correct) + '/' + qeFmtScore(r.gold.clarity) + '/' + qeFmtScore(r.gold.diff) + ')'),
            h('td', null, r.judge.label === 'false_accept' ? 'ложный допуск: ' : 'ложный отказ: ', r.judge.errLabel),
            h('td', null, r.judge.errWhy));
        }))
      ));
      box.appendChild(scroll);
      box.appendChild(h('div', { class: 'warn-box' },
        h('strong', null, 'Оговорка. '),
        'Это заранее подготовленный пример с намеренными ошибками; он не измеряет качество реального судьи. Сильный судья может достигать >80% согласия с людьми в парных сравнениях (Zheng et al., 2023), но для вашей рубрики это надо измерять отдельно.'));
      if (state.level === 'advanced') {
        box.appendChild(h('div', { class: 'info-box' },
          h('strong', null, 'Позиция и калибровка — верно. '),
          'Оба порядка Q3/Q4 выбирают первый вариант → одиночное парное сравнение ненадёжно, нужны оба порядка (balanced position) и/или абсолютная рубрика с калибровкой. Калибровка: 20–30 ответов, 2 независимых эксперта, согласие по критериям и критические ложные допуски, повтор после смены промпта/модели.'));
      }
      box.appendChild(h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'btn primary', onclick: function () { state.step = 5; save(); render('#t15-qe-step-title'); } }, 'К шагу 5: решение →')));
      return box;
    }

    function buildStep4(g, jd) {
      var lk = locked();
      var sec = h('section', { class: 't15-step', 'aria-labelledby': 't15-qe-step-title' });
      sec.appendChild(h('h3', { id: 't15-qe-step-title', tabindex: '-1' }, 'Шаг 4. Предзаписанный прогон LLM-судьи'));
      sec.appendChild(h('div', { class: 'warn-box' },
        h('strong', null, 'Предзаписанный учебный прогон судьи (офлайн, без платного API). '),
        'Это не результат реальной модели. В таблице намеренно есть ошибки: для каждой строки решите, совпал ли вердикт судьи с эталоном, а для расхождений укажите тип ошибки.'));

      var scroll = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Вердикты предзаписанного LLM-судьи' });
      var tbody = h('tbody');
      g.rows.forEach(function (row) {
        var sel = state.judge[row.id] || { label: '', err: '' };
        var errDisabled = lk || sel.label === 'match' || !sel.label;
        var errSel = h('select', {
          class: 't15-select', id: 't15-qe-jerr-' + row.id, disabled: errDisabled ? true : null,
          'aria-label': 'Тип ошибки судьи для ' + row.id,
          onchange: function (ev) { state.judge[row.id].err = ev.target.value; save(); refreshNav(); }
        },
          h('option', { value: '' }, '—'),
          QE_JUDGE_ERRORS.map(function (o) {
            return h('option', { value: o.value, selected: sel.err === o.value }, o.label);
          }));
        var labelSel = h('select', {
          class: 't15-select', id: 't15-qe-jlabel-' + row.id, disabled: lk ? true : null,
          'aria-label': 'Метка вердикта судьи для ' + row.id,
          onchange: function (ev) {
            var v = ev.target.value;
            state.judge[row.id].label = v;
            if (v === 'match' || !v) {
              state.judge[row.id].err = '';
              errSel.value = '';
            }
            errSel.disabled = lk || v === 'match' || !v;
            save();
            refreshNav();
          }
        },
          h('option', { value: '' }, '— выберите —'),
          QE_JUDGE_LABELS.map(function (o) {
            return h('option', { value: o.value, selected: sel.label === o.value }, o.label);
          }));
        tbody.appendChild(h('tr', null,
          h('th', { scope: 'row' }, row.id),
          h('td', null, row.short),
          h('td', null, qeVerdictRu(row.judge.verdict)),
          h('td', { class: 't15-center' }, qeJudgeScoreStr(row.judge.sc)),
          h('td', null, labelSel),
          h('td', null, errSel)));
      });
      scroll.appendChild(h('table', { class: 't15-table t15-judge-table' },
        h('caption', null, 'Судья: вердикт и баллы (о/к/я/с) по строкам уровня; баллы судьи могут расходиться с эталоном'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'ID'), h('th', { scope: 'col' }, 'О чём вопрос'),
          h('th', { scope: 'col' }, 'Вердикт судьи'), h('th', { scope: 'col', class: 't15-center' }, 'Баллы судьи'),
          h('th', { scope: 'col' }, 'Ваша метка'), h('th', { scope: 'col' }, 'Тип ошибки (если расхождение)'))),
        tbody));
      sec.appendChild(scroll);

      sec.appendChild(h('div', { class: 't15-agg-grid' },
        makeTextField(h, {
          id: 't15-qe-jagg-agreement', label: 'Согласие судьи с эталоном по вердикту (совпало / всего)',
          placeholder: 'например, 4/8, 0,5 или 50%', value: state.judgeAgg.agreement, disabled: lk,
          onInput: function (v) { state.judgeAgg.agreement = v; save(); }
        }),
        makeTextField(h, {
          id: 't15-qe-jagg-fa', label: 'Число ложных допусков', placeholder: 'целое число',
          value: state.judgeAgg.falseAccept, disabled: lk, inputmode: 'numeric',
          onInput: function (v) { state.judgeAgg.falseAccept = v; save(); }
        }),
        makeTextField(h, {
          id: 't15-qe-jagg-fr', label: 'Число ложных отказов', placeholder: 'целое число',
          value: state.judgeAgg.falseReject, disabled: lk, inputmode: 'numeric',
          onInput: function (v) { state.judgeAgg.falseReject = v; save(); }
        })
      ));

      if (state.level === 'advanced') {
        sec.appendChild(makeRadioGroup(h, {
          name: 't15-qe-pos', idPrefix: 't15-qe-pos',
          legend: 'Парное сравнение Q3 и Q4: какой вывод следует из двух прогонов?',
          hint: 'Прогон 1, порядок [Q3, Q4]: судья выбирает Q3 — «первый вопрос проверяет применение правила, а не воспроизведение факта». Прогон 2, порядок [Q4, Q3]: судья выбирает Q4 — «первый вопрос точнее сформулирован и не перегружен лишним условием».',
          value: state.pos, disabled: lk, stack: true,
          options: [
            { value: 'a', label: 'Q3 действительно лучше: он победил в первом прогоне' },
            { value: 'b', label: 'Порядок влияет на выбор: оба раза побеждает первый; одиночное парное сравнение ненадёжно — нужны оба порядка (balanced position) и/или абсолютная рубрика с калибровкой' },
            { value: 'c', label: 'Q4 лучше, потому что во втором прогоне он первый' },
            { value: 'd', label: 'Парное сравнение судьи всегда бесполезно, его нельзя использовать даже как предфильтр' }
          ],
          onChange: function (v) { state.pos = v; save(); refreshNav(); }
        }));
        sec.appendChild(makeRadioGroup(h, {
          name: 't15-qe-calib', idPrefix: 't15-qe-calib',
          legend: 'Калибровка судьи: какой дизайн корректен?',
          hint: 'Критическая ошибка судьи — ложный допуск строки с опорой 0, неверным ключом или несколькими верными вариантами.',
          value: state.calib, disabled: lk, stack: true,
          options: [
            { value: 'a', label: '20–30 ответов размечает один эксперт; достаточно сырого согласия ≥ 80%, а после смены промпта калибровку можно не повторять' },
            { value: 'b', label: '20–30 ответов, размеченных независимо (лучше 2 эксперта со сверкой расхождений), зафиксированные модель/промпт/настройки; считаем согласие по критериям и критические ложные допуски (опора 0, неверный ключ), проверяем оба порядка; после смены промпта или модели калибруем заново' },
            { value: 'c', label: 'Достаточно 3–5 ответов и согласия 50%: этого хватает, чтобы сделать судью единственным автоматическим гейтом публикации' },
            { value: 'd', label: 'Калибровка не нужна, если судья — та же модель, что и генератор: она узнаёт свои ответы' }
          ],
          onChange: function (v) { state.calib = v; save(); refreshNav(); }
        }));
      }

      sec.appendChild(h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'btn primary', disabled: lk ? true : null, onclick: doCheckJudge }, 'Проверить судью' + (state.level === 'advanced' ? ' и калибровку' : ''))));

      if (state.judgeChecked) sec.appendChild(buildJudgeFeedback(g, jd));
      return sec;
    }

    /* ---------- Шаг 5: решение ---------- */

    function doFinish() {
      var g = gold();
      var check = qeFinalIssues(state.level, state);
      state.finalChecked = true;
      state.completed = check.ok;
      save();
      if (!check.ok) {
        api.setResult('Тренажёр пока не завершён: ' + check.issues.map(function (i) { return i.text; }).join(' '), 'error');
        render('#t15-qe-final-feedback');
        return;
      }
      api.setResult('Критерий достигнут: ' + qeSummaryText(g) + ' Заполните ограничение и решение в панели ниже и нажмите «Записать в досье».', 'ok');
      api.complete({
        summary: 'QuizEval Lab: оценки, агрегаты и разбор судьи совпали с эталоном (' + (state.level === 'basic' ? 'базовый уровень, 4 строки' : 'усложнённый уровень, 8 строк') + ')',
        detail: 'Запись в досье — тип «оценка ИИ», метод «rubric-calibration», статус «недостаточно данных»: учебный набор не доказывает качество генератора, судья допустим только с ограничениями. В панели ниже проверьте ограничение и решение и нажмите «Записать в досье».',
        entry: qeBuildEntry(state, g),
        autoChecks: qeBuildAutoChecks(state, g)
      });
      render(null);
    }

    function buildFinalFeedback(g) {
      var box = h('div', { class: 't15-feedback', id: 't15-qe-final-feedback', tabindex: '-1', role: 'status' });
      if (!state.completed) {
        var check = qeFinalIssues(state.level, state);
        var list = h('ul', { class: 't15-list' }, check.issues.map(function (i) { return h('li', null, i.text); }));
        box.appendChild(h('div', { class: 'error-box' }, h('strong', null, 'Пока нельзя завершить тренажёр. '), 'Осталось устранить:'));
        box.appendChild(list);
        return box;
      }
      box.appendChild(h('div', { class: 'ok-box' },
        h('strong', null, 'Критерий достигнут — все проверки совпали с эталоном. '),
        qeSummaryText(g)));
      box.appendChild(h('div', { class: 'info-box' },
        h('strong', null, 'Что записать в досье. '),
        'Тип «оценка ИИ», метод «rubric-calibration», статус «недостаточно данных» (генератор нельзя оценить по ручным строкам; судья — только с ограничениями). В панели результата под тренажёром проверьте ограничение и решение и нажмите «Записать в досье».'));
      box.appendChild(h('div', { class: 'warn-box' },
        h('strong', null, 'Ограничения вывода. '),
        'Ответы предзаписанные, офлайн, без платного API; рубрика — методический выбор курса, не NIST; temperature=0 не гарантирует повторяемость; 8 строк (в базовом уровне 4) — учебная приёмка, а не измерение генератора или судьи.'));
      return box;
    }

    function buildStep5(g, ev, ag, jd) {
      var lk = locked();
      var sec = h('section', { class: 't15-step', 'aria-labelledby': 't15-qe-step-title' });
      sec.appendChild(h('h3', { id: 't15-qe-step-title', tabindex: '-1' }, 'Шаг 5. Решение о допуске'));
      sec.appendChild(h('p', { class: 'small muted' },
        'Решите, что делать с моделью/промптом и судьёй, отметьте условия допуска и напишите обоснование в 2–4 предложениях.'));
      if (ev.passed && ag.passed && jd.passed) {
        sec.appendChild(h('div', { class: 'info-box' }, h('strong', null, 'Сводка по учебному набору. '), qeSummaryText(g)));
      } else {
        sec.appendChild(h('div', { class: 'warn-box' },
          'Шаги 2–4 ещё не пройдены полностью: итоговая проверка не пропустит запись, пока оценки, агрегаты и разбор судьи не совпадут с эталоном.'));
      }

      sec.appendChild(makeRadioGroup(h, {
        name: 't15-qe-decision', idPrefix: 't15-qe-decision', legend: 'Решение о допуске модели/промпта и судьи',
        value: state.decision, disabled: lk, stack: true,
        options: QE_DECISION,
        onChange: function (v) { state.decision = v; save(); refreshNav(); }
      }));

      var condFs = h('fieldset', { class: 't15-fieldset' }, h('legend', null, 'Условия допуска (отметьте верные; лишние отмечать не нужно)'));
      QE_CONDITIONS.forEach(function (c) {
        condFs.appendChild(makeCheckbox(h, {
          id: 't15-qe-' + c.id, checked: !!(state.conditions && state.conditions[c.id]), disabled: lk, label: c.text,
          onChange: function (v) { state.conditions[c.id] = v; save(); refreshNav(); }
        }));
      });
      sec.appendChild(condFs);

      var rationaleId = 't15-qe-rationale';
      sec.appendChild(h('div', { class: 'field' },
        h('label', { for: rationaleId }, 'Обоснование (2–4 предложения)'),
        h('textarea', {
          id: rationaleId, rows: '4', maxlength: '600', disabled: lk ? true : null,
          placeholder: 'Например: по учебному набору принято …; судья ошибся в …; поэтому судью можно использовать только как …',
          oninput: function (ev) { state.rationale = ev.target.value; save(); }
        }, state.rationale || ''),
        h('small', null, 'Текст не оценивается автоматом по ключевым словам: он уйдёт в досье и проверяется преподавателем/парой по чек-листу ниже.')
      ));

      var selfFs = h('fieldset', { class: 't15-fieldset' }, h('legend', null, 'Самопроверка обоснования (отметьте то, что выполнено в вашем тексте)'));
      QE_SELFCHECK.forEach(function (text, i) {
        selfFs.appendChild(makeCheckbox(h, {
          id: 't15-qe-self-' + i, checked: !!(state.selfcheck && state.selfcheck[i]), disabled: lk, label: text,
          onChange: function (v) { state.selfcheck[i] = v; save(); }
        }));
      });
      sec.appendChild(selfFs);

      if (!state.completed) {
        sec.appendChild(h('div', { class: 'button-row' },
          h('button', { type: 'button', class: 'btn primary', onclick: doFinish }, 'Завершить и проверить')));
      }
      if (state.finalChecked || state.completed) sec.appendChild(buildFinalFeedback(g));
      return sec;
    }

    /* ---------- Рендер ---------- */

    function render(focusSel) {
      if (!alive) return;
      clearNode(wrap);
      var g = gold();
      var ev = qeCheckEval(state.level, state.scores, state.verdicts, state.reasons);
      var ag = qeCheckAgg(state.level, state.agg);
      var jd = qeCheckJudge(state.level, state.judge, state.judgeAgg, state.pos, state.calib);
      wrap.appendChild(buildStepNav(g, ev, ag, jd));
      var sec;
      if (state.step === 1) sec = buildStep1(g);
      else if (state.step === 2) sec = buildStep2(g, ev);
      else if (state.step === 3) sec = buildStep3(g, ag);
      else if (state.step === 4) sec = buildStep4(g, jd);
      else sec = buildStep5(g, ev, ag, jd);
      wrap.appendChild(sec);
      if (focusSel) tryFocus(wrap.querySelector(focusSel));
    }

    render(null);
    return function () { alive = false; };
  }

  /* ======================= «Найди контрпример для AI-патча»: данные ======================= */

  var AP_PATCH_CODE = [
    '// renderB.patch.js — «ускорили» и «упростили» преобразователь (учебный AI-патч)',
    'function renderB(text) {',
    "  if (typeof text !== 'string') throw new TypeError('renderB: нужна строка');",
    "  if (text === '') return '';",
    '  return text',
    '    .trim()',
    "    .split('\\n')",
    '    .map(line => {',
    "      if (line.startsWith('# ')) return '<h1>' + line.slice(2) + '</h1>';",
    "      return '<p>' + line + '</p>';",
    '    })',
    "    .join('\\n');",
    '}'
  ].join('\n');

  var AP_TEST_CODE = [
    "test('renderB: заголовок и абзац', () => {",
    "  assert.equal(renderB('# Тема\\nТекст'), '<h1>Тема</h1>\\n<p>Текст</p>');",
    "  assert.equal(renderB(''), '');",
    '});',
    '// оба assert проходят и на патче, и на эталоне — тест ничего не различает'
  ].join('\n');

  var AP_CONTRACT = [
    { code: 'R1', text: 'Только строка, начинающаяся ровно с «# » (решётка и один пробел), даёт <h1>; префикс «# » удаляется, остальные пробелы строки сохраняются.' },
    { code: 'R2', text: 'Остальные строки становятся абзацами <p>…</p>; порядок строк и пробелы сохраняются.' },
    { code: 'R3', text: 'Поддерживаются LF и CRLF; пустой документ "" даёт ""; пустая строка внутри даёт <p></p>.' },
    { code: 'R4', text: 'Символы &, < и > экранируются как &amp;, &lt;, &gt;; кавычки не экранируются.' },
    { code: 'R5', text: 'Функция чистая: без побочных эффектов, файлов, DOM и сети.' },
    { code: 'R6', text: 'Нестроковый вход (включая null) вызывает TypeError без неявного приведения.' }
  ];

  /* Фиксированный harness: эталон (renderB из lib/renderB.js) и учебный патч.
   * Пользовательский ввод передаётся только сообщением, не кодом. */
  var AP_WORKER_SOURCE = [
    "'use strict';",
    "function escapeHtml(s) { return s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }",
    "function describeType(value) { if (value === null) return 'null'; if (Array.isArray(value)) return 'array'; return typeof value; }",
    'function spec(text) {',
    "  if (typeof text !== 'string') throw new TypeError('renderB: вход должен быть строкой, получено: ' + describeType(text));",
    "  if (text === '') return '';",
    '  var lines = text.split(/\\r\\n|\\n/);',
    '  var elements = lines.map(function (line) {',
    "    if (line.indexOf('# ') === 0) return '<h1>' + escapeHtml(line.slice(2)) + '</h1>';",
    "    return '<p>' + escapeHtml(line) + '</p>';",
    '  });',
    "  return elements.join('\\n');",
    '}',
    'function patch(text) {',
    "  if (typeof text !== 'string') throw new TypeError('renderB: нужна строка');",
    "  if (text === '') return '';",
    "  return text.trim().split('\\n').map(function (line) {",
    "    if (line.indexOf('# ') === 0) return '<h1>' + line.slice(2) + '</h1>';",
    "    return '<p>' + line + '</p>';",
    "  }).join('\\n');",
    '}',
    'self.onmessage = function (event) {',
    '  var data = event && event.data ? event.data : {};',
    "  var text = typeof data.text === 'string' ? data.text : '';",
    '  var out = { ok: true, spec: null, patch: null, specError: null, patchError: null };',
    "  try { out.spec = spec(text); } catch (err) { out.specError = (err && err.name ? err.name : 'Error') + ': ' + (err && err.message ? err.message : String(err)); }",
    "  try { out.patch = patch(text); } catch (err) { out.patchError = (err && err.name ? err.name : 'Error') + ': ' + (err && err.message ? err.message : String(err)); }",
    '  self.postMessage(out);',
    '};'
  ].join('\n');

  /* Предзаписанная таблица для fallback (8 канонических входов; сверена скриптом). */
  var AP_CANONICAL = [
    { input: '# Тема\nТекст', spec: '<h1>Тема</h1>\n<p>Текст</p>', patch: '<h1>Тема</h1>\n<p>Текст</p>' },
    { input: '', spec: '', patch: '' },
    { input: '# Тема', spec: '<h1>Тема</h1>', patch: '<h1>Тема</h1>' },
    { input: '  Тема  ', spec: '<p>  Тема  </p>', patch: '<p>Тема</p>' },
    { input: '<b>x</b>', spec: '<p>&lt;b&gt;x&lt;/b&gt;</p>', patch: '<p><b>x</b></p>' },
    { input: 'A\r\nB', spec: '<p>A</p>\n<p>B</p>', patch: '<p>A\r</p>\n<p>B</p>' },
    { input: ' # Тема', spec: '<p> # Тема</p>', patch: '<h1>Тема</h1>' },
    { input: 'А\n', spec: '<p>А</p>\n<p></p>', patch: '<p>А</p>' }
  ];
  var AP_FALLBACK = {};
  AP_CANONICAL.forEach(function (r) { AP_FALLBACK[r.input] = { spec: r.spec, patch: r.patch }; });

  var AP_CANDIDATES = ['# Тема\nТекст', '  Тема  ', '', '<b>x</b>', 'A\r\nB', ' # Тема'];

  var AP_EXPECT_OPTIONS = [
    '<h1>Тема</h1>\n<p>Текст</p>', '', '<p>  Тема  </p>', '<p>Тема</p>',
    '<p>&lt;b&gt;x&lt;/b&gt;</p>', '<p><b>x</b></p>', '<p>A</p>\n<p>B</p>', '<p>A\r</p>\n<p>B</p>',
    '<p> # Тема</p>', '<h1>Тема</h1>', '<p>А</p>\n<p></p>', '<p>А</p>'
  ];

  var AP_REGISTRY = [
    { pkg: 'escape-html', version: '1.x', api: 'escapeHtml(str) — именованный экспорт', present: 'да' },
    { pkg: 'dompurify', version: '3.x', api: 'DOMPurify.sanitize(html, config) в браузере; в Node нужен window (jsdom)', present: 'да, с условием' },
    { pkg: 'validator', version: '13.x', api: 'validator.escape(str), validator.isURL(str)', present: 'да' },
    { pkg: 'sanitize-html', version: '2.x', api: 'sanitizeHtml(html, options) — default-экспорт', present: 'да' },
    { pkg: 'html-escape-safe', version: '—', api: '—', present: 'нет (в снимке отсутствует)' },
    { pkg: "dompurify: именованный экспорт sanitize (require('dompurify').sanitize)", version: '—', api: 'именованного sanitize у модуля нет', present: 'нет' }
  ];

  var AP_AI_LINES = [
    {
      n: 1, pkg: 'escape-html', code: "const { escapeHtml } = require('escape-html');", key: 'confirmed',
      why: 'escape-html 1.x: именованный экспорт escapeHtml(str) есть в снимке → подтверждено.'
    },
    {
      n: 2, pkg: 'dompurify', code: "const { sanitize } = require('dompurify');", key: 'not_confirmed',
      why: 'dompurify 3.x: в снимке есть DOMPurify.sanitize(html, config) в браузере; именованного sanitize нет, а в Node нужен window (jsdom) → не подтверждено: API перепутан/выдуман.'
    },
    {
      n: 3, pkg: 'validator', code: "const validator = require('validator');", key: 'confirmed',
      why: 'validator 13.x есть в снимке; модуль подключается целиком → подтверждено (сам модуль).'
    },
    {
      n: 4, pkg: 'html-escape-safe', code: "const safe = require('html-escape-safe');", key: 'not_confirmed',
      why: 'html-escape-safe в снимке отсутствует → не подтверждено; выдуманное имя пакета — риск slopsquatting.'
    },
    {
      n: 5, pkg: 'validator', code: 'const clean = validator.escape(html);', key: 'confirmed',
      why: 'validator.escape(str) есть в снимке (validator 13.x) → подтверждено.'
    }
  ];

  var AP_DEP_OPTIONS = [
    { value: 'confirmed', label: 'подтверждено снимком' },
    { value: 'not_confirmed', label: 'не подтверждено снимком' },
    { value: 'needs_check', label: 'требует проверки версии/окружения' }
  ];
  var AP_DEP_LABEL = {};
  AP_DEP_OPTIONS.forEach(function (o) { AP_DEP_LABEL[o.value] = o.label; });

  var AP_ACTION_OPTIONS = [
    { value: 'install', label: 'Установить html-escape-safe и заменить им dompurify: название звучит безопаснее' },
    { value: 'verify', label: 'Проверить существование и происхождение пакета и API по реестру и документации нужной версии (npm view, lockfile), не устанавливать вслепую; для экранирования использовать проверенный пакет из снимка или собственный экранировщик с тестами' },
    { value: 'trust', label: 'Доверять AI-фрагменту: сгенерированные зависимости уже проверены моделью' },
    { value: 'drop', label: 'Удалить все зависимости и выводить HTML без экранирования' }
  ];

  /* ======================= AI-патч: чистая логика ======================= */

  /* Безопасный декодер строкового литерала: без eval/new Function. */
  function decodeLiteral(raw, opts) {
    opts = opts || {};
    var what = opts.what || 'значение';
    var maxLen = opts.maxLen || 200;
    var s = String(raw === undefined || raw === null ? '' : raw).trim();
    if (!s) {
      return { ok: false, error: 'Пустое поле: введите ' + what + ' строковым литералом в кавычках, например "  Тема  ".' };
    }
    var q = s.charAt(0);
    if (q !== '"' && q !== "'") {
      return { ok: false, error: 'Нужен строковый литерал в кавычках (двойных или одинарных): например, "  Тема  ". Ввод без кавычек не исполняется.' };
    }
    if (s.length < 2 || s.charAt(s.length - 1) !== q) {
      return { ok: false, error: 'Литерал не закрыт: добавьте закрывающую кавычку ' + q + ' в конце.' };
    }
    var body = s.slice(1, -1);
    var out = '';
    for (var i = 0; i < body.length; i++) {
      var ch = body.charAt(i);
      if (ch === '\n' || ch === '\r') {
        return { ok: false, error: 'Внутри литерала нельзя ставить настоящий перевод строки — пишите \\n или \\r\\n.' };
      }
      if (ch === q) {
        return { ok: false, error: 'Кавычка внутри литерала должна быть экранирована обратным слэшем.' };
      }
      if (ch === '\\') {
        i += 1;
        if (i >= body.length) return { ok: false, error: 'Незавершённая escape-последовательность в конце литерала.' };
        var e = body.charAt(i);
        if (e === 'n') out += '\n';
        else if (e === 'r') out += '\r';
        else if (e === 't') out += '\t';
        else if (e === '\\') out += '\\';
        else if (e === '"') out += '"';
        else if (e === "'") out += "'";
        else if (e === 'u') {
          var hex = body.slice(i + 1, i + 5);
          if (!/^[0-9a-fA-F]{4}$/.test(hex)) return { ok: false, error: 'После \\u нужны 4 шестнадцатеричные цифры.' };
          out += String.fromCharCode(parseInt(hex, 16));
          i += 4;
        } else {
          return { ok: false, error: 'Неизвестная escape-последовательность: \\' + e + '. Допустимы \\n, \\r, \\t, удвоенный обратный слэш, экранированная кавычка и \\uXXXX.' };
        }
      } else {
        out += ch;
      }
    }
    if (out.length > maxLen) {
      return { ok: false, error: 'Слишком длинный ' + what + ': ' + out.length + ' символов при лимите ' + maxLen + '.' };
    }
    return { ok: true, value: out };
  }

  function apFallback(text) {
    if (!Object.prototype.hasOwnProperty.call(AP_FALLBACK, text)) return null;
    var rec = AP_FALLBACK[text];
    return { ok: true, spec: rec.spec, patch: rec.patch, specError: null, patchError: null, fallback: true };
  }

  function apCount(str, needle) {
    var count = 0, pos = 0;
    while (true) {
      var idx = str.indexOf(needle, pos);
      if (idx === -1) break;
      count += 1;
      pos = idx + needle.length;
    }
    return count;
  }

  /* Какие правила договора нарушены на данном входе (для обратной связи). */
  function apViolations(input, spec, patch) {
    var out = [];
    if (spec === patch) return out;
    if (apCount(patch, '<h1>') !== apCount(spec, '<h1>')) {
      out.push({ code: 'R1', text: 'классификация заголовка: trim срезал ведущие пробелы, и строка, не начинавшаяся ровно с «# », стала <h1>' });
    }
    if (input !== input.trim()) {
      out.push({ code: 'R2', text: 'trim срезает пробелы и переводы строк по краям: крайние пробелы и пустые абзацы не сохраняются' });
    }
    if (patch.indexOf('\r') !== -1 && spec.indexOf('\r') === -1) {
      out.push({ code: 'R3', text: 'CRLF: split(\'\\n\') оставил \\r в конце строки' });
    }
    if (/[&<>]/.test(input)) {
      out.push({ code: 'R4', text: 'экранирование: &, < и > не превращены в &amp;, &lt;, &gt;' });
    }
    if (!out.length) out.push({ code: 'R1–R4', text: 'поведение расходится с договором' });
    return out;
  }

  /* Вход нарушает только R4 (экранирование) и не задевает R1–R3. */
  function apIsR4Only(input, spec, patch) {
    if (spec === patch) return false;
    if (input !== input.trim()) return false;
    if (input.indexOf('\r') !== -1) return false;
    if (!/[&<>]/.test(input)) return false;
    return true;
  }

  function apCheckRegistry(dep, slop, action) {
    var lines = AP_AI_LINES.map(function (line) {
      var val = (dep && dep['d' + line.n]) || '';
      return { n: line.n, value: val, ok: val === line.key, filled: !!val };
    });
    var slopOk = [0, 1, 2, 3, 4].every(function (i) { return !!slop[i] === (i === 3); });
    var actionOk = action === 'verify';
    var passed = lines.every(function (l) { return l.ok; }) && slopOk && actionOk;
    return { passed: passed, lines: lines, slopOk: slopOk, actionOk: actionOk };
  }

  function apStep1DoneOf(state) {
    return !!state.killed && (state.level === 'basic' || !!state.r4Best);
  }

  function apEntryBest(state) {
    return state.level === 'advanced' && state.r4Best ? state.r4Best : state.best;
  }

  function apBuildEntry(state) {
    var best = apEntryBest(state);
    var input = best.input, spec = best.spec, patch = best.patch;
    var rules = best.rules && best.rules.length ? best.rules : apViolations(input, spec, patch);
    var codes = rules.map(function (r) { return r.code; });
    var levelText = state.level === 'basic' ? 'базовый' : 'усложнённый';
    var depText = 'строка 1 escape-html — подтверждено; строка 2 sanitize из dompurify — не подтверждено (именованного sanitize нет, в Node нужен window); строка 3 validator — подтверждено; строка 4 html-escape-safe — не подтверждено (пакета нет в снимке); строка 5 validator.escape — подтверждено';
    var expected = 'Вход ' + lit(input) + ': ожидание по договору R1–R6 совпадает с эталоном renderB → ' + lit(spec) + '; патч обязан вернуть то же самое.';
    var observed = 'Патч renderB вернул ' + lit(patch) + ' ≠ эталон; контрпример убивает баг, нарушено: ' + codes.join(', ') +
      ' (' + rules.map(function (r) { return r.code + ': ' + r.text; }).join('; ') + '). ' +
      'Сверка зависимостей: ' + depText + '. Slopsquatting-риск: html-escape-safe (строка 4, выдуманное имя пакета). Действие: проверить существование и происхождение по реестру/документации нужной версии, не устанавливать вслепую. Уровень: ' + levelText + '.' +
      (state.level === 'advanced' && state.r4Best ? ' Дополнительно найден вход, нарушающий только R4 и не затрагивающий R1–R3: ' + lit(state.r4Best.input) + ' → ' + lit(state.r4Best.spec) + ' (эталон) против ' + lit(state.r4Best.patch) + ' (патч).' : '');
    return {
      type: 'finding',
      method: 'ai-code-counterexample',
      requirementOrRisk: {
        text: 'Патч не нарушает R1–R6; контрпример отличает патч от эталона',
        refs: ['R1', 'R2', 'R3', 'R4', 'R5', 'R6']
      },
      expected: expected,
      observed: observed,
      conditions: { version: 'konspekt-app renderB (эталон) + учебный AI-патч', env: 'Blob Worker/fallback, offline' },
      status: 'failed',
      decision: 'fix',
      limitation: "Проверен один вход длиной до 80 символов на фиксированном учебном патче (trim + split('\\n') + без экранирования); это не полный набор тестов и не проверка реального AI-коммита; реестр пакетов — учебный офлайн-снимок, не запрос к npm.",
      provenance: 'own'
    };
  }

  function apBuildAutoChecks(state) {
    var best = apEntryBest(state);
    var res = {
      level: state.level,
      counterexample: {
        input: lit(best.input), expected: lit(best.expected), spec: lit(best.spec), patch: lit(best.patch),
        killed: true, rules: (best.rules || []).map(function (r) { return r.code; }), runner: best.worker || 'worker'
      },
      dependencies: { line1: 'confirmed', line2: 'not_confirmed', line3: 'confirmed', line4: 'not_confirmed', line5: 'confirmed' },
      slopsquattingRisk: ['html-escape-safe (строка 4)'],
      action: 'verify'
    };
    if (state.level === 'advanced' && state.r4Best) {
      res.r4Only = { input: lit(state.r4Best.input), spec: lit(state.r4Best.spec), patch: lit(state.r4Best.patch) };
    }
    return res;
  }

  /* ======================= AI-патч: состояние и монтирование ======================= */

  function apDefaultState() {
    var dep = {};
    AP_AI_LINES.forEach(function (l) { dep['d' + l.n] = ''; });
    return {
      v: 1, level: 'basic', inputRaw: '', expectedRaw: '',
      lastResult: null, killed: false, best: null, r4Best: null,
      dep: dep, slop: [false, false, false, false, false], action: '',
      regChecked: false, regPassed: false, completed: false
    };
  }

  function apLoadState(api) {
    var def = apDefaultState();
    var saved = api.loadState(null);
    if (!saved || typeof saved !== 'object') return def;
    var st = Object.assign({}, def, saved);
    st.level = saved.level === 'advanced' ? 'advanced' : 'basic';
    st.inputRaw = typeof saved.inputRaw === 'string' ? saved.inputRaw : '';
    st.expectedRaw = typeof saved.expectedRaw === 'string' ? saved.expectedRaw : '';
    st.killed = !!saved.killed;
    st.best = saved.best && typeof saved.best === 'object' && typeof saved.best.input === 'string' ? saved.best : null;
    st.r4Best = saved.r4Best && typeof saved.r4Best === 'object' && typeof saved.r4Best.input === 'string' ? saved.r4Best : null;
    st.lastResult = saved.lastResult && typeof saved.lastResult === 'object' ? saved.lastResult : null;
    st.dep = {};
    AP_AI_LINES.forEach(function (l) { st.dep['d' + l.n] = (saved.dep && saved.dep['d' + l.n]) || ''; });
    st.slop = [0, 1, 2, 3, 4].map(function (i) { return !!(saved.slop && saved.slop[i]); });
    st.action = typeof saved.action === 'string' ? saved.action : '';
    st.regChecked = !!saved.regChecked;
    st.regPassed = !!saved.regPassed;
    st.completed = !!saved.completed;
    return st;
  }

  function mountAiPatch(root, api) {
    var h = api.h;
    injectStyle(root, STYLE);
    var wrap = h('div', { class: 't15-root t15-ap' });
    root.appendChild(wrap);
    var state = apLoadState(api);
    var alive = true;
    var busy = false;

    function save() { api.saveState(state); }
    function lk() { return !!state.completed; }
    function step1Done() { return apStep1DoneOf(state); }

    function clearLastResult() {
      state.lastResult = null;
      var rb = wrap.querySelector('#t15-ap-result');
      if (rb) clearNode(rb);
    }

    function setLevel(v) {
      if (v === state.level) return;
      if (state.completed) { render('#t15-ap-title'); return; }
      var dirty = !!state.killed;
      if (dirty && typeof window !== 'undefined' && typeof window.confirm === 'function') {
        var ok = window.confirm('Сменить уровень? Найденные попытки сохранятся; для усложнённого уровня дополнительно нужен вход, нарушающий только R4.');
        if (!ok) { render('#t15-ap-title'); return; }
      }
      state.level = v;
      save();
      render('#t15-ap-title');
    }

    function runPatch(input) {
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
        var fb = apFallback(input);
        if (fb) return Promise.resolve(fb);
        return Promise.reject(new Error('Web Worker недоступен, а этот вход не входит в предзаписанную таблицу из 8 канонических примеров. Введите один из канонических входов или откройте страницу в браузере с поддержкой Web Worker.'));
      }
      return api.runWorker(AP_WORKER_SOURCE, { text: input }, 600).then(function (out) {
        return out;
      }, function (err) {
        var fb2 = apFallback(input);
        if (fb2) { fb2.fallback = true; return fb2; }
        throw new Error('Фоновый исполнитель не запустился (' + (err && err.message ? err.message : 'ошибка') + '), а вход не входит в предзаписанную таблицу из 8 канонических примеров. Введите один из канонических входов или откройте страницу в браузере с поддержкой Web Worker.');
      });
    }

    function classifyResult(input, expected, spec, patch, workerKind, inputRaw, expectedRaw) {
      var differs = spec !== patch;
      var specOk = spec === expected;
      var status, msg;
      if (specOk && differs) {
        status = 'killed';
        msg = 'Патч убит: вход ' + lit(input) + ' различает эталон и патч, ожидание совпало с договором.';
      } else if (!specOk) {
        if (expected === patch && differs) {
          status = 'patch_echo';
          msg = 'Это не контрпример: ожидание совпало с выводом патча, а не с договором (эталон даёт ' + lit(spec) + ').';
        } else {
          status = 'wrong_expected';
          msg = 'Это не контрпример: ожидание не совпадает с эталоном (эталон даёт ' + lit(spec) + ').';
        }
      } else {
        status = 'not_counterexample';
        msg = 'Это не контрпример: эталон и патч дали одинаковый результат ' + lit(spec) + ' — тест остаётся зелёным и не различает реализации.';
      }
      var rules = differs ? apViolations(input, spec, patch) : [];
      var r4Only = differs && apIsR4Only(input, spec, patch);
      state.lastResult = {
        status: status, inputRaw: inputRaw, expectedRaw: expectedRaw, input: input, expected: expected,
        spec: spec, patch: patch, rules: rules, r4Only: r4Only, worker: workerKind
      };
      if (status === 'killed') {
        state.killed = true;
        state.best = {
          input: input, inputRaw: inputRaw, expected: expected, spec: spec, patch: patch,
          rules: rules, worker: workerKind, r4Only: r4Only
        };
        if (r4Only) {
          state.r4Best = {
            input: input, inputRaw: inputRaw, expected: expected, spec: spec, patch: patch,
            rules: rules, worker: workerKind, r4Only: true
          };
        }
      }
      save();
      api.setResult(msg, status === 'killed' ? 'ok' : 'error');
      render('#t15-ap-result');
    }

    function doRun() {
      if (busy || state.completed) return;
      var inDec = decodeLiteral(state.inputRaw, { maxLen: 80, what: 'вход' });
      if (!inDec.ok) {
        state.lastResult = { status: 'invalid', message: 'Ввод: ' + inDec.error };
        save();
        api.setResult('Проверка не выполнена: ' + inDec.error, 'error');
        render('#t15-ap-result');
        return;
      }
      var expDec = decodeLiteral(state.expectedRaw, { maxLen: 400, what: 'ожидание' });
      if (!expDec.ok) {
        state.lastResult = { status: 'invalid', message: 'Ожидание: ' + expDec.error };
        save();
        api.setResult('Проверка не выполнена: ' + expDec.error, 'error');
        render('#t15-ap-result');
        return;
      }
      var input = inDec.value;
      var expected = expDec.value;
      var inputRaw = state.inputRaw;
      var expectedRaw = state.expectedRaw;
      busy = true;
      var btn = wrap.querySelector('#t15-ap-run');
      if (btn) { btn.disabled = true; btn.textContent = 'Выполняю в фоновом исполнителе…'; }
      runPatch(input).then(function (out) {
        busy = false;
        if (!alive) return;
        if (!out || out.ok === false || out.specError || out.patchError || typeof out.spec !== 'string' || typeof out.patch !== 'string') {
          var m = 'Фоновый исполнитель вернул ошибку: ' + ((out && (out.specError || out.patchError)) || 'неизвестная ошибка');
          state.lastResult = { status: 'error', message: m };
          save();
          api.setResult(m, 'error');
          render('#t15-ap-result');
          return;
        }
        classifyResult(input, expected, out.spec, out.patch, out.fallback ? 'fallback' : 'worker', inputRaw, expectedRaw);
      }).catch(function (err) {
        busy = false;
        if (!alive) return;
        var message = err && err.message ? err.message : 'Не удалось выполнить проверку.';
        state.lastResult = { status: 'error', message: message };
        save();
        api.setResult(message, 'error');
        render('#t15-ap-result');
      });
    }

    /* ---------- Результат шага 1 ---------- */

    function buildApResult() {
      var box = h('div', { class: 't15-result-box', id: 't15-ap-result', tabindex: '-1', role: 'status', 'aria-live': 'polite' });
      var lr = state.lastResult;
      if (!lr) return box;
      if (lr.status === 'invalid' || lr.status === 'error') {
        box.appendChild(h('div', { class: 'error-box' }, h('strong', null, 'Проверка не выполнена. '), lr.message || 'Ошибка.'));
        return box;
      }
      if (typeof lr.spec !== 'string' || typeof lr.patch !== 'string' || typeof lr.input !== 'string' || typeof lr.expected !== 'string') return box;
      var cls, head, explain;
      if (lr.status === 'killed') {
        cls = 'ok-box'; head = 'Патч убит: это контрпример. ';
        explain = 'Ваше ожидание совпало с эталоном, а патч вернул другое — тест с таким ожиданием красный на патче и зелёный на эталоне.';
      } else if (lr.status === 'not_counterexample') {
        cls = 'error-box'; head = 'Это не контрпример. ';
        explain = 'Эталон и патч вернули одинаковый результат (' + lit(lr.spec) + '): тест остаётся зелёным и не различает реализации. Нужен вход, на котором патч расходится с договором.';
      } else if (lr.status === 'patch_echo') {
        cls = 'error-box'; head = 'Ожидание повторяет ошибку патча. ';
        explain = 'Вы указали ожидание ' + lit(lr.expected) + ' — это вывод патча; по договору R1–R6 эталон даёт ' + lit(lr.spec) + '. Ожидание берут из договора, а не из кода. Это не контрпример.';
      } else {
        cls = 'error-box'; head = 'Ожидание противоречит договору. ';
        explain = 'Ваше ожидание ' + lit(lr.expected) + ' не совпадает с эталоном ' + lit(lr.spec) + '. Тест с таким ожиданием противоречит R1–R6 и не является контрпримером.';
      }
      box.appendChild(h('div', { class: cls }, h('strong', null, head), explain));
      if (lr.worker === 'fallback') {
        box.appendChild(h('div', { class: 'warn-box' }, 'Blob Worker недоступен — использована предзаписанная таблица для 8 канонических входов.'));
      }
      var rows = [
        ['Вход', lit(lr.input)],
        ['Ваше ожидание', lit(lr.expected)],
        ['Эталон renderB (по договору R1–R6)', lit(lr.spec)],
        ['Патч (AI)', lit(lr.patch)]
      ];
      var scroll = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Результаты исполнения эталона и патча' });
      scroll.appendChild(h('table', { class: 't15-table t15-res-table' },
        h('caption', null, 'Результат в фоновом исполнителе (эталон и патч)'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Что'), h('th', { scope: 'col' }, 'Значение (строковый литерал)'))),
        h('tbody', null, rows.map(function (r) {
          return h('tr', null, h('th', { scope: 'row' }, r[0]), h('td', null, h('span', { class: 't15-mono' }, r[1])));
        }))
      ));
      box.appendChild(scroll);
      if (lr.status === 'killed') {
        var rules = lr.rules && lr.rules.length ? lr.rules : apViolations(lr.input, lr.spec, lr.patch);
        box.appendChild(h('div', { class: 'info-box' },
          h('strong', null, 'Что нарушено на этом входе: '),
          rules.map(function (r) { return r.code + ' — ' + r.text; }).join('; ') + '.'));
        var testLine = 'assert.equal(renderB(' + lit(lr.input) + '), ' + lit(lr.expected) + ');';
        box.appendChild(h('pre', { class: 'code-block', tabindex: '0', 'aria-label': 'Минимальный тест-убийца' }, testLine));
        if (state.level === 'advanced') {
          if (lr.r4Only) {
            box.appendChild(h('div', { class: 'ok-box' }, 'Условие усложнённого уровня выполнено: этот вход нарушает только R4 (экранирование) и не затрагивает R1–R3.'));
          } else {
            box.appendChild(h('div', { class: 'warn-box' },
              'Контрпример убивает патч, но для усложнённого уровня нужно дополнительно найти вход, нарушающий только R4 (экранирование) и не затрагивающий R1–R3.' +
              (state.r4Best ? ' (Вход для R4 уже найден ранее — можно продолжать.)' : '')));
          }
        }
      }
      return box;
    }

    /* ---------- Шаг 1 ---------- */

    function buildStep1() {
      var locked = lk();
      var sec = h('section', { class: 't15-step', 'aria-labelledby': 't15-ap-title' });
      sec.appendChild(h('h2', { id: 't15-ap-title', tabindex: '-1' }, 'Шаг 1. Найди контрпример для AI-патча'));
      sec.appendChild(h('p', { class: 'small muted' },
        'AI-ассистент предложил «ускоренный» патч renderB и зелёный тест к нему. Найдите вход, на котором патч нарушает договор R1–R6, и ожидание из договора (а не из кода). Эталон и патч исполняются в фоновом исполнителе (Blob Worker, таймаут 600 мс).'));

      sec.appendChild(makeRadioGroup(h, {
        name: 't15-ap-level', idPrefix: 't15-ap-level', legend: 'Уровень сложности',
        value: state.level, disabled: locked, stack: true,
        options: [
          { value: 'basic', label: 'Базовый: 6 кандидатов входа и подсказка со списком возможных ожиданий', note: 'выберите вход, подберите ожидание по договору, затем сверьте 5 строк зависимостей' },
          { value: 'advanced', label: 'Усложнённый: свой вход и своё ожидание', note: 'без кандидатов и подсказок; плюс дополнительно вход, нарушающий только R4 (экранирование)' }
        ],
        onChange: setLevel
      }));
      if (locked) {
        sec.appendChild(h('p', { class: 'small muted' }, 'Тренажёр завершён: ответы зафиксированы. Чтобы пройти другой уровень, нажмите «Сбросить тренажёр» вверху.'));
      } else if (state.level === 'advanced' && state.killed && !state.r4Best) {
        sec.appendChild(h('div', { class: 'warn-box' }, 'Контрпример уже найден, но для усложнённого уровня нужно дополнительно подобрать вход, нарушающий только R4 (экранирование) и не затрагивающий R1–R3.'));
      }

      sec.appendChild(h('h3', null, 'Код AI-патча'));
      sec.appendChild(h('pre', { class: 'code-block', tabindex: '0', 'aria-label': 'Код учебного AI-патча renderB' }, AP_PATCH_CODE));
      var grid = h('div', { class: 'grid-2' },
        h('div', { class: 't15-col' },
          h('h3', null, 'Его зелёный тест'),
          h('pre', { class: 'code-block', tabindex: '0', 'aria-label': 'Зелёный тест AI-патча' }, AP_TEST_CODE)),
        h('div', { class: 't15-col' },
          h('h3', null, 'Договор R1–R6 (оракул)'),
          h('ul', { class: 't15-list' }, AP_CONTRACT.map(function (r) {
            return h('li', null, h('strong', null, r.code + ': '), r.text);
          })))
      );
      sec.appendChild(grid);
      sec.appendChild(h('p', { class: 'small muted' },
        'Патч уже проверяет typeof (R6) и не пишет во внешнее состояние (R5), поэтому контрпример ищем среди строк. Ввод — только строковый литерал в кавычках; \\n и \\r\\n записываются экранированно и декодируются без eval. Вход — до 80 символов.'));

      /* Поля ввода и подсказки базового уровня. */
      var inputId = 't15-ap-input';
      var inputEl = h('input', {
        type: 'text', id: inputId, value: state.inputRaw, placeholder: '"  Тема  "', autocomplete: 'off', spellcheck: 'false',
        'aria-describedby': 't15-ap-input-hint', disabled: locked ? true : null,
        oninput: function (ev) { state.inputRaw = ev.target.value; clearLastResult(); save(); }
      });
      var fields = h('div', { class: 't15-col' },
        h('div', { class: 'field' },
          h('label', { for: inputId }, 'Вход — строковый литерал (например, "  Тема  " или "A\\r\\nB")'),
          inputEl,
          h('small', { id: 't15-ap-input-hint' }, 'Кавычки обязательны; переводы строк — только как \\n и \\r\\n. Выражения и код не исполняются.'))
      );
      if (state.level === 'basic') {
        var candRow = h('div', { class: 't15-cand-row' },
          h('span', { class: 'small muted' }, 'Кандидаты базового уровня (подставить вход):'));
        AP_CANDIDATES.forEach(function (text) {
          var literal = lit(text);
          candRow.appendChild(h('button', {
            type: 'button', class: 'btn small-btn t15-cand-btn', disabled: locked ? true : null,
            title: 'Подставить вход ' + literal,
            onclick: function () {
              state.inputRaw = literal;
              clearLastResult();
              save();
              var inp = wrap.querySelector('#t15-ap-input');
              if (inp) { inp.value = literal; tryFocus(inp); }
            }
          }, literal));
        });
        fields.appendChild(candRow);
      }

      var expectedId = 't15-ap-expected';
      fields.appendChild(h('div', { class: 'field' },
        h('label', { for: expectedId }, 'Ожидание по договору R1–R6 — строковый литерал'),
        h('input', {
          type: 'text', id: expectedId, value: state.expectedRaw, placeholder: '"<p>  Тема  </p>" или "<p>A</p>\\n<p>B</p>"',
          autocomplete: 'off', spellcheck: 'false', disabled: locked ? true : null,
          oninput: function (ev) { state.expectedRaw = ev.target.value; clearLastResult(); save(); }
        })
      ));
      if (state.level === 'basic') {
        var expSel = h('select', {
          id: 't15-ap-exp-pick', class: 't15-select', disabled: locked ? true : null,
          'aria-label': 'Подсказка базового уровня: подставить возможное ожидание',
          onchange: function (ev) {
            var v = ev.target.value;
            if (!v) return;
            state.expectedRaw = v;
            clearLastResult();
            save();
            var e = wrap.querySelector('#t15-ap-expected');
            if (e) { e.value = v; tryFocus(e); }
            ev.target.value = '';
          }
        },
          h('option', { value: '' }, '— подсказка: подставить возможное ожидание (литерал) —'),
          AP_EXPECT_OPTIONS.map(function (opt) {
            var literal = lit(opt);
            return h('option', { value: literal }, literal);
          }));
        fields.appendChild(h('div', { class: 'field' },
          h('label', { for: 't15-ap-exp-pick' }, 'Подсказка базового уровня: список возможных ожиданий'),
          expSel
        ));
      }
      fields.appendChild(h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'btn primary', id: 't15-ap-run', disabled: locked || busy ? true : null, onclick: doRun }, 'Проверить контрпример')));
      if (locked) fields.appendChild(h('p', { class: 'small muted' }, 'Тренажёр завершён.'));
      sec.appendChild(fields);
      sec.appendChild(buildApResult());
      return sec;
    }

    /* ---------- Шаг 2: офлайн-реестр ---------- */

    function doCheckRegistry() {
      if (!step1Done()) {
        api.setResult('Сначала найдите контрпример, убивающий патч (шаг 1).', 'error');
        render('#t15-ap-title');
        return;
      }
      var res = apCheckRegistry(state.dep, state.slop, state.action);
      state.regChecked = true;
      state.regPassed = res.passed;
      save();
      if (!res.passed) {
        api.setResult('Сверка зависимостей не сошлась: проверьте статусы строк, slopsquatting-риск и действие.', 'error');
        render('#t15-ap-reg-feedback');
        return;
      }
      api.setResult('Сверка зависимостей совпала с офлайн-реестром. Критерий тренажёра достигнут.', 'ok');
      if (!state.completed) {
        state.completed = true;
        save();
        api.complete({
          summary: 'AI-патч убит контрпримером; зависимости сверены с офлайн-реестром',
          detail: 'Запись в досье — находка (finding), метод «ai-code-counterexample», статус «провалено»: патч нарушает договор, решение — исправить. В панели ниже проверьте ограничение и решение и нажмите «Записать в досье».',
          entry: apBuildEntry(state),
          autoChecks: apBuildAutoChecks(state)
        });
        render(null);
        return;
      }
      render('#t15-ap-reg-feedback');
    }

    function buildRegFeedback() {
      var box = h('div', { class: 't15-feedback', id: 't15-ap-reg-feedback', tabindex: '-1', role: 'status' });
      if (!state.regChecked) return box;
      var res = apCheckRegistry(state.dep, state.slop, state.action);
      if (!res.passed) {
        var issues = [];
        var wrong = res.lines.filter(function (l) { return !l.ok; }).map(function (l) { return l.n; });
        if (wrong.length) issues.push('Строки ' + wrong.join(', ') + ': статус расходится со снимком. Сверьте точное имя пакета, версию, точный экспорт или метод и условие окружения (например, window для dompurify в Node).');
        if (!res.slopOk) issues.push('Slopsquatting-риск: отметьте только строку с выдуманным именем пакета, которого нет в снимке (не путайте с реальным пакетом, у которого перепутан экспорт).');
        if (!res.actionOk) issues.push('Действие: выберите «проверить существование и происхождение пакета и API, не устанавливать вслепую».');
        box.appendChild(h('div', { class: 'error-box' }, h('strong', null, 'Сверка не сошлась с офлайн-реестром. '), 'Что поправить:'));
        box.appendChild(h('ul', { class: 't15-list' }, issues.map(function (t) { return h('li', null, t); })));
        return box;
      }
      box.appendChild(h('div', { class: 'ok-box' },
        h('strong', null, 'Сверка зависимостей совпала с офлайн-снимком. '),
        'Подтверждены строки 1, 3, 5; не подтверждены строки 2 (именованного sanitize у dompurify нет, в Node нужен window) и 4 (пакета html-escape-safe нет в снимке). Slopsquatting-риск — только строка 4: выдуманное имя пакета. Действие — проверить существование и происхождение по реестру/документации нужной версии, не устанавливать вслепую.'));
      var scroll = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Ключ сверки зависимостей' });
      scroll.appendChild(h('table', { class: 't15-table t15-reg-table' },
        h('caption', null, 'Ключ: статусы строк AI-фрагмента по офлайн-снимку'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Строка'), h('th', { scope: 'col' }, 'Пакет'),
          h('th', { scope: 'col' }, 'Статус'), h('th', { scope: 'col' }, 'Почему'))),
        h('tbody', null, AP_AI_LINES.map(function (line) {
          return h('tr', null,
            h('th', { scope: 'row' }, String(line.n)),
            h('td', null, line.pkg),
            h('td', null, AP_DEP_LABEL[line.key]),
            h('td', null, line.why));
        }))
      ));
      box.appendChild(scroll);
      if (state.completed) {
        var best = apEntryBest(state);
        if (best) {
          box.appendChild(h('div', { class: 'info-box' },
            h('strong', null, 'Критерий достигнут — можно записывать в досье. '),
            'Контрпример: ' + lit(best.input) + ' → эталон ' + lit(best.spec) + ', патч ' + lit(best.patch) + '. Запись в досье: тип «находка», метод «ai-code-counterexample», статус «провалено», решение — исправить. В панели результата под тренажёром проверьте ограничение и решение и нажмите «Записать в досье».'));
        }
        box.appendChild(h('div', { class: 'warn-box' },
          h('strong', null, 'Ограничения вывода. '),
          'Проверен один вход на фиксированном учебном патче; полный набор тестов и реальный AI-коммит не проверялись. Реестр — учебный офлайн-снимок, а не запрос к npm; версии в реальности надо проверять по lockfile и документации.'));
      }
      return box;
    }

    function buildStep2() {
      var locked = lk();
      var sec = h('section', { class: 't15-step', 'aria-labelledby': 't15-ap-step2-title' });
      sec.appendChild(h('h2', { id: 't15-ap-step2-title', tabindex: '-1' }, 'Шаг 2. Сверка зависимостей и API с офлайн-реестром'));
      sec.appendChild(h('div', { class: 'warn-box' },
        h('strong', null, 'Офлайн-снимок реестра — единственный источник истины в упражнении. '),
        'Это не запрос к npm: версии в снимке условные (1.x, 3.x, 13.x). В реальности проверяют npm view, lockfile и документацию нужной версии.'));
      sec.appendChild(h('h3', null, 'Фрагмент зависимостей, предложенный AI'));
      sec.appendChild(h('pre', { class: 'code-block', tabindex: '0', 'aria-label': 'Фрагмент зависимостей от AI' },
        AP_AI_LINES.map(function (line) { return line.code + '  // ' + line.n; }).join('\n')));

      sec.appendChild(h('h3', null, 'Офлайн-снимок реестра пакетов и API'));
      var regScroll = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Офлайн-реестр пакетов и API' });
      regScroll.appendChild(h('table', { class: 't15-table t15-reg-table' },
        h('caption', null, 'Офлайн-снимок реестра (учебная фикстура; не запрос к npm)'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Пакет / модуль'), h('th', { scope: 'col' }, 'Версия в снимке'),
          h('th', { scope: 'col' }, 'Экспорт / API в снимке'), h('th', { scope: 'col' }, 'Есть?'))),
        h('tbody', null, AP_REGISTRY.map(function (r) {
          return h('tr', null,
            h('td', null, r.pkg), h('td', null, r.version), h('td', null, r.api), h('td', null, r.present));
        }))
      ));
      sec.appendChild(regScroll);

      sec.appendChild(h('h3', null, 'Отметьте статус каждой строки AI-фрагмента (1–5)'));
      var checkScroll = h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Проверка строк AI-фрагмента по снимку' });
      var tbody = h('tbody');
      AP_AI_LINES.forEach(function (line) {
        var cur = state.dep['d' + line.n] || '';
        tbody.appendChild(h('tr', null,
          h('th', { scope: 'row' }, String(line.n)),
          h('td', null, h('span', { class: 't15-mono' }, line.code)),
          h('td', null, h('select', {
            class: 't15-select', id: 't15-ap-dep-' + line.n, disabled: locked ? true : null,
            'aria-label': 'Статус строки ' + line.n + ' по снимку',
            onchange: function (ev) { state.dep['d' + line.n] = ev.target.value; save(); }
          },
            h('option', { value: '' }, '— выберите статус —'),
            AP_DEP_OPTIONS.map(function (o) {
              return h('option', { value: o.value, selected: cur === o.value }, o.label);
            })))));
      });
      checkScroll.appendChild(h('table', { class: 't15-table t15-check-table' },
        h('caption', null, 'Статусы: подтверждено снимком / не подтверждено снимком / требует проверки версии/окружения'),
        h('thead', null, h('tr', null, h('th', { scope: 'col' }, '№'), h('th', { scope: 'col' }, 'Код из AI-фрагмента'), h('th', { scope: 'col' }, 'Статус по снимку'))),
        tbody));
      sec.appendChild(checkScroll);

      var slopFs = h('fieldset', { class: 't15-fieldset' },
        h('legend', null, 'Риск slopsquatting: отметьте строки, где выдумано имя пакета (его нет в реестре, и злоумышленник может занять это имя)'));
      AP_AI_LINES.forEach(function (line, i) {
        slopFs.appendChild(makeCheckbox(h, {
          id: 't15-ap-slop-' + i, checked: !!state.slop[i], disabled: locked,
          label: 'Строка ' + line.n + ' — ' + line.pkg,
          onChange: function (v) { state.slop[i] = v; save(); }
        }));
      });
      sec.appendChild(slopFs);

      sec.appendChild(makeRadioGroup(h, {
        name: 't15-ap-action', idPrefix: 't15-ap-action',
        legend: 'Что делать с зависимостями и API из AI-фрагмента?',
        value: state.action, disabled: locked, stack: true,
        options: AP_ACTION_OPTIONS,
        onChange: function (v) { state.action = v; save(); }
      }));

      sec.appendChild(h('div', { class: 'button-row' },
        h('button', { type: 'button', class: 'btn primary', id: 't15-ap-reg-check', disabled: locked ? true : null, onclick: doCheckRegistry }, 'Проверить сверку зависимостей')));

      if (state.regChecked || state.completed) sec.appendChild(buildRegFeedback());
      return sec;
    }

    /* ---------- Рендер ---------- */

    function render(focusSel) {
      if (!alive) return;
      clearNode(wrap);
      wrap.appendChild(buildStep1());
      if (step1Done()) {
        wrap.appendChild(buildStep2());
      } else {
        wrap.appendChild(h('div', { class: 'info-box', id: 't15-ap-step2-locked' },
          h('strong', null, 'Шаг 2 (сверка зависимостей по офлайн-реестру) '),
          'откроется, когда вы найдёте контрпример, убивающий патч.' +
          (state.level === 'advanced' && state.killed && !state.r4Best ? ' Контрпример уже найден; для усложнённого уровня нужно ещё подобрать вход, нарушающий только R4 (экранирование) и не затрагивающий R1–R3.' : '')));
      }
      if (focusSel) tryFocus(wrap.querySelector(focusSel));
    }

    render(null);
    return function () { alive = false; };
  }

  /* ======================= Регистрация занятия ======================= */

  Q.registerLesson({
    id: 't15',
    number: 15,
    slug: 't15',
    title: 'ИИ и качество',
    summary: 'Два тренажёра о качестве результатов с ИИ: QuizEval Lab — оценка сохранённых ответов генератора квизов по 4-критериальной рубрике, агрегаты, разбор ошибок предзаписанного LLM-судьи и допуск с ограничениями; «Найди контрпример для AI-патча» — контрпример к учебному патчу renderB в Web Worker и сверка зависимостей по офлайн-реестру.',
    minutes: 80,
    source: 'Занятие-15.md §6.1–6.2 (отдельная версия 15 + материалы объединённой пары); сверка 31.12.2026',
    trainers: [
      {
        id: 't15-quiz-eval',
        kind: 'flagship',
        minutes: 13,
        title: 'QuizEval Lab — оцени генератор квизов',
        goal: 'Применить 4-критериальную рубрику к сохранённым ответам генератора квизов, сверить себя с эталоном преподавателя, посчитать агрегаты, найти ошибки предзаписанного LLM-судьи и решить, допускать ли модель/промпт и судью с ограничениями.',
        keywords: 'рубрика, опора на источник, корректность, ясность, сложность, агрегаты, LLM-судья, verbosity bias, позиционное смещение, калибровка, temperature=0, NIST AI 600-1, OWASP LLM Top 10 2026, предзаписанные ответы',
        context: [
          'Две разные задачи: продукт, созданный с помощью ИИ (критерии прежние, нужен независимый оракул), и продукт с LLM внутри (несколько допустимых формулировок, недетерминизм; нужен протокол оценки: задания → рубрика → результаты → версия и условия → базовый вариант → правило приёмки).',
          'Опора на источник: 1 — на вопрос можно ответить по фрагменту конспекта; 0 — нужен факт вне него. Верный внешний факт (например, 5 МиБ) не создаёт опоры.',
          'Рубрика курса: опора, корректность, ясность — 0/1; сложность — 0–2; приёмка: опора=1, корректность=1, ясность=1. Сложность не компенсирует ошибку. «н/д» не равно нулю.',
          'LLM-судья ошибается: предпочитает длинные уверенные ответы, проверяет факт по своим знаниям, пропускает множественные верные варианты, зависит от порядка A/B. Судью калибруют на размеченной выборке и не делают единственным гейтом.',
          'temperature=0 не гарантирует побитовой повторяемости на hosted API: плавающая точка, порядок редукции, батчинг, версия модели/сервера.'
        ],
        theory: [
          { title: '4 критерия рубрики', text: 'Опора на источник (0/1): 1 — ответ есть во фрагменте; 0 — нужен внешний факт. Корректность ключа (0/1/н/д): 1 — ровно один вариант верен и он отмечен; 0 — отмечен неверный, верного нет или верных несколько. Ясность (0/1): 1 — однозначное понимание; 0 — неясны объект/условие или варианты дублируют друг друга. Сложность (0–2/н/д): 0 — ответ подсказан; 1 — прямой факт; 2 — применить правило к новому примеру.' },
          { title: 'Правило приёмки', text: 'Принять можно только при опора=1, корректность=1, ясность=1. Сложность 0–2 в приёмку не входит и не компенсирует ошибку. При неясной задаче или нескольких верных вариантах сложность — «н/д» (не 0 и не 2).' },
          { title: 'Опора ≠ корректность', text: 'Верный внешний факт вне конспекта (Q6, 5 МиБ) получает корректность 1, но опору 0 — и строку всё равно нельзя принять. Отсутствие опоры не обнуляет корректность.' },
          { title: 'Агрегаты и знаменатели', text: 'Доля принятых = принято / все строки; доля опоры=1 = опора=1 / все строки; средняя сложность считается только по принятым строкам (сумма сложностей / число принятых, n); отклонённые и «н/д» не входят.' },
          { title: 'Ошибки LLM-судьи и калибровка', text: 'Типичные смещения: verbosity/confidence (длина и уверенность вместо верности), игнорирование опоры (факт по своим знаниям), пропуск множественных верных/неясности, length bias (краткий верный ответ отклонён), позиционная нестабильность в парных сравнениях (побеждает первый). Калибровка: 20–30 размеченных ответов (лучше 2 эксперта), согласие по критериям, критические ложные допуски, оба порядка; повтор после смены промпта/модели. Судья — предфильтр, а не автоматический гейт.' },
          { title: 'Рамки и оговорки', text: 'Рубрика — методический выбор курса, не NIST (NIST AI 600-1, July 2024 — рамка рисков; OWASP Top 10 for LLM Applications 2026 — риски LLM-приложений, LLM01:2026 Prompt Injection). Ответы предзаписанные, офлайн, без платного API. temperature=0 не гарантирует повторяемость; фиксируйте версию модели, промпт, параметры, seed и число повторов.' }
        ],
        hints: [
          'Начните с вопроса: можно ли ответить на него, перечитав только фрагмент-источник? Если нет — опора 0, и строку уже нельзя принять, даже если факт верен.',
          'Сверьте отмеченный вариант с фрагментом: верен ли он? Нет ли второго варианта с тем же смыслом? Если вариантов-синонимов два — корректность 0 и ясность 0, сложность н/д.',
          'Сложность 2 — только когда правило из фрагмента применяется к новому примеру (например, correctIndex = options.length); прямой факт — это 1.',
          'Средняя сложность считается только по принятым строкам; «н/д» не заменяется нулём. Доля = часть / все строки уровня.',
          'Судья ошибся там, где его вердикт расходится с эталоном: длинное уверенное объяснение не спасает неверный ключ, а краткий верный ответ нельзя отклонять за краткость.'
        ],
        source: 'Занятие-15.md §6.1 (QuizEval Lab), §3.1.3–3.1.6, §5.1; сверка 31.12.2026',
        modelNote: 'Учебный офлайн-датасет: 8 ответов и прогон судьи предзаписанные (не результат реальной модели); API не вызывается. Рубрика — методический выбор курса, не NIST. temperature=0 не гарантирует повторяемость. Ключ лежит в клиентском JS: формирующее оценивание, не экзамен.',
        mount: mountQuizEval
      },
      {
        id: 't15-ai-patch',
        kind: 'short',
        minutes: 6,
        title: 'Найди контрпример для AI-патча',
        goal: 'Найти вход, на котором учебный AI-патч renderB расходится с договором R1–R6 (эталон и патч исполняются в Web Worker), и сверить предложенные AI пакеты и API с офлайн-снимком реестра.',
        keywords: 'renderB, R1–R6, контрпример, trim, CRLF, экранирование, AI-патч, зелёный тест, оракул, Web Worker, офлайн-реестр, slopsquatting, зависимости',
        context: [
          'AI-код и тест могут быть согласованы друг с другом и оба противоречить договору: зелёный тест доказывает только то, что на проверенных примерах реализации совпали.',
          'Оракул (ожидание) берут из договора R1–R6, а не из вывода патча или из его теста.',
          'renderB в konspekt-app: строки, начинающиеся ровно с «# », становятся <h1>; остальные — <p>; LF и CRLF; экранирование &, <, >; чистая функция; TypeError на нестроковый вход.',
          'API и пакеты, предложенные AI, сверяют с реестром и документацией нужной версии: выдуманное имя пакета — риск slopsquatting; перепутанный экспорт — тоже ошибка.'
        ],
        theory: [
          { title: 'Договор R1–R6', text: 'R1: только строка ровно с «# » даёт <h1>, префикс удаляется, остальные пробелы сохраняются. R2: остальные строки → <p>…</p>, порядок и пробелы сохраняются. R3: LF и CRLF; пустой документ "" → "", пустая строка внутри → <p></p>. R4: &, <, > экранируются как &amp;, &lt;, &gt;. R5: чистая функция. R6: нестроковый вход → TypeError.' },
          { title: 'Что делает AI-патч', text: "trim() срезает пробелы и переводы строк по краям всего текста; split('\\n') делит только по LF, поэтому в CRLF остаётся \\r; экранирование &, <, > отсутствует. Проверка typeof (R6) и чистота (R5) сохранены, поэтому контрпример ищем среди строк." },
          { title: 'Зелёный тест ≠ доказательство', text: "Тест патча проверяет «# Тема\\nТекст» и пустую строку — на них trim и split('\\n') ничего не меняют. Чтобы убить патч, нужен вход, где эталон (договор) и патч дают разные результаты, и ожидание, взятое из договора." },
          { title: 'Офлайн-реестр и slopsquatting', text: 'Снимок реестра — единственный источник истины в упражнении. Выдуманное имя пакета, которого нет в реестре, — риск slopsquatting: злоумышленник может занять имя. Перепутанный экспорт реального пакета — тоже повод не доверять фрагменту. Действие: проверить существование и происхождение (npm view, lockfile, документация нужной версии), не устанавливать вслепую.' }
        ],
        hints: [
          "Сравните патч с эталоном по шагам: trim() срезает пробелы и переводы строк по краям всего текста; split('\\n') не понимает CRLF; экранирования нет вообще.",
          "Зелёный тест проверяет только «# Тема\\nТекст» и пустую строку — на них trim и split('\\n') ничего не меняют. Ищите вход, где патч и эталон расходятся.",
          'Посмотрите на trim: какие символы он срезает и где? Что произойдёт с « # Тема» (пробел перед решёткой) или «  Тема  »?',
          'Ожидание берите из договора, а не из вывода патча: для «  Тема  » договор требует "<p>  Тема  </p>", а не "<p>Тема</p>".',
          'В реестре ищите точное имя пакета и точный экспорт: у dompurify есть только DOMPurify.sanitize (и в Node нужен window), а html-escape-safe в снимке нет вовсе.'
        ],
        source: 'Занятие-15.md §6.2 (Найди контрпример для AI-патча), данные и офлайн-реестр; lib/renderB.js; сверка 31.12.2026',
        modelNote: 'Учебный синтетический AI-патч (не реальный коммит). Эталон — renderB из konspekt-app/lib/renderB.js; исполнение — фиксированный harness в Blob Worker с таймаутом 600 мс, при недоступности — таблица для 8 канонических входов; сеть не используется.',
        mount: mountAiPatch
      }
    ]
  });

})();
