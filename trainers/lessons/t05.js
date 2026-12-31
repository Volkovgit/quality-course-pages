/* Занятие 05. Качество требований: верификация и валидация.
 * Классический скрипт без сборки, сети и eval. Данные и золотые ключи —
 * из «Занятие-05.md» §6.1–6.2; формулировки верификации/валидации исправлены
 * по ISO/IEC/IEEE 29148:2018 (верификация — well-formed; валидация — right system). */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  var LESSON_SOURCE = 'Занятие-05.md §6.1–6.2; сверка 31.12.2026';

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
  function has(arr, value) { return (arr || []).indexOf(value) !== -1; }
  function toggle(arr, value) {
    var next = (arr || []).slice();
    var i = next.indexOf(value);
    if (i === -1) next.push(value); else next.splice(i, 1);
    return next;
  }
  function labelOf(list, value) {
    for (var i = 0; i < list.length; i++) if (list[i].value === value) return list[i].label;
    return '';
  }
  function focusEl(el) {
    if (!el) return;
    try { el.focus({ preventScroll: true }); } catch (err) { try { el.focus(); } catch (ignore) { /* нет фокуса */ } }
  }

  var STYLE_REVIEW = [
    '.t05-root{--t05-line:rgba(127,127,127,.4);--t05-soft:rgba(127,127,127,.09);--t05-accent:#2563eb;display:grid;gap:12px;width:100%;max-width:100%;min-width:0;line-height:1.45;overflow-wrap:anywhere}',
    '.t05-root *{box-sizing:border-box;min-width:0}',
    '.t05-root h2,.t05-root h3{line-height:1.25;margin:0 0 8px}',
    '.t05-root p{margin:0 0 8px}',
    '.t05-root p:last-child{margin-bottom:0}',
    '.t05-root blockquote{margin:6px 0 0;padding:2px 0 2px 10px;border-left:3px solid var(--t05-line)}',
    '.t05-root .panel{border:1px solid var(--t05-line);border-radius:12px;padding:12px 14px}',
    '.t05-root .t05-topbar{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-end;justify-content:space-between}',
    '.t05-root .t05-topbar label{display:block;font-size:.85rem;font-weight:600;margin-bottom:2px}',
    '.t05-root select,.t05-root input[type="text"],.t05-root input[type="number"],.t05-root textarea{width:100%;max-width:100%;min-height:40px;padding:6px 8px;font:inherit;color:inherit;background:var(--t05-soft);border:1px solid var(--t05-line);border-radius:8px}',
    '.t05-root textarea{min-height:72px;resize:vertical}',
    '.t05-root input[type="checkbox"],.t05-root input[type="radio"]{width:auto;min-height:0;margin:.25em 0 0;flex:0 0 auto;accent-color:var(--t05-accent)}',
    '.t05-root .t05-topbar select{width:auto;min-width:min(100%,280px)}',
    '.t05-root .btn{min-height:40px}',
    '.t05-root button{cursor:pointer}',
    '.t05-root button:disabled,.t05-root select:disabled,.t05-root input:disabled{opacity:.62;cursor:not-allowed}',
    '.t05-root :focus-visible{outline:3px solid var(--t05-accent);outline-offset:2px}',
    '.t05-root .t05-sr{position:absolute;width:1px;height:1px;margin:-1px;padding:0;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap;border:0}',
    '.t05-root .badge{display:inline-block;border:1px solid var(--t05-line);border-radius:999px;padding:1px 8px;font-size:.8rem;line-height:1.5;white-space:normal}',
    '.t05-root .ok-box,.t05-root .error-box,.t05-root .warn-box{padding:10px 12px;border:1px solid var(--t05-line);border-left-width:4px;border-radius:8px}',
    '.t05-root .muted{opacity:.8}',
    '.t05-root .small{font-size:.86rem}',
    '.t05-root .t05-steps{list-style:none;display:flex;flex-wrap:wrap;gap:6px;padding:0;margin:0}',
    '.t05-root .t05-step{display:inline-flex;align-items:center;gap:6px;border:1px solid var(--t05-line);border-radius:999px;padding:4px 9px;font-size:.82rem}',
    '.t05-root .t05-step.is-current{border-width:2px;font-weight:700}',
    '.t05-root .t05-step.is-done .t05-step-num{text-decoration:line-through}',
    '.t05-root .t05-grid{display:grid;gap:10px 12px;grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.t05-root .t05-grid-3{grid-template-columns:repeat(3,minmax(0,1fr))}',
    '.t05-root .field{display:grid;gap:4px;align-content:start}',
    '.t05-root .field>label,.t05-root .field>.t05-label{font-size:.88rem;font-weight:600}',
    '.t05-root .t05-sub{border:1px solid var(--t05-line);border-radius:12px;padding:12px 14px;display:grid;gap:8px;margin:0 0 12px}',
    '.t05-root .t05-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:8px}',
    '.t05-root .t05-card{border:1px solid var(--t05-line);border-radius:10px;padding:10px 12px;background:var(--t05-soft)}',
    '.t05-root .t05-card-head{display:flex;flex-wrap:wrap;gap:6px;align-items:center;margin-bottom:6px}',
    '.t05-root .t05-card p:last-child{margin-bottom:0}',
    '.t05-root .t05-fb{border:1px solid var(--t05-line);border-radius:8px;padding:8px 10px;font-size:.9rem}',
    '.t05-root .t05-fb:empty{padding:0;border:0}',
    '.t05-root .t05-fb.is-ok{border-left:4px solid currentColor}',
    '.t05-root .t05-fb.is-bad{border-left:4px solid currentColor}',
    '.t05-root .t05-fb ul{margin:4px 0 0;padding-left:20px}',
    '.t05-root .t05-checks{display:grid;gap:6px;grid-template-columns:repeat(2,minmax(0,1fr))}',
    '.t05-root .t05-check{display:flex;gap:8px;align-items:flex-start;padding:6px 8px;border:1px solid var(--t05-line);border-radius:8px;min-height:40px}',
    '.t05-root .t05-details{border:1px dashed var(--t05-line);border-radius:10px;padding:8px 10px}',
    '.t05-root .t05-details>summary{cursor:pointer;font-weight:600}',
    '.t05-root .t05-pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--t05-soft);border:1px solid var(--t05-line);border-radius:8px;padding:8px 10px;font-size:.86rem;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;max-width:100%}',
    '.t05-root .t05-preview{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--t05-soft);border:1px dashed var(--t05-line);border-radius:8px;padding:8px 10px;font-size:.9rem}',
    '.t05-root .t05-brief{white-space:pre-wrap;border-left:4px solid var(--t05-line);padding:2px 0 2px 10px;margin:0}',
    '.t05-root .t05-table-scroll,.t05-root .table-scroll{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}',
    '.t05-root .dossier-table{display:table;width:100%;border-collapse:collapse;font-size:.86rem}',
    '.t05-root .dossier-table th,.t05-root .dossier-table td{padding:5px 7px;border-bottom:1px solid var(--t05-line);text-align:left;vertical-align:top}',
    '.t05-root code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.92em;overflow-wrap:anywhere}',
    '.t05-root .t05-vv-row{padding:10px 12px;border:1px solid var(--t05-line);border-radius:10px;background:var(--t05-soft)}',
    '.t05-root .t05-vv-row p{margin-bottom:6px}',
    '.t05-root .t05-radio{display:inline-flex;gap:6px;align-items:flex-start;margin:0 12px 4px 0;min-height:36px}',
    '@media (max-width:760px){.t05-root .t05-grid,.t05-root .t05-grid-3,.t05-root .t05-checks{grid-template-columns:minmax(0,1fr)}.t05-root .t05-topbar select{min-width:0;width:100%}}',
    '@media (max-width:600px){.t05-root .btn{min-height:44px}.t05-root .t05-actions .btn{flex:1 1 100%}.t05-root .t05-choices .btn{flex:1 1 100%}}',
    '@media (prefers-reduced-motion:reduce){.t05-root *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}'
  ].join('\n');

  /* ======================================================================
   * Данные t05-reviewer
   * ====================================================================== */

  var PRODUCT_FACTS = [
    'Формат: строка, начинающаяся ровно с `# `, — заголовок; остальные строки — абзацы; `---` (ровно три дефиса) — разделитель слайдов; блоки кода в тройных обратных кавычках; блок с меткой `quiz` — квиз JSON: question — непустая строка, options — ≥ 2 непустых, correctIndex — целое 0…len−1, explanation — строка.',
    'Режимы: локальный сервер (`data/draft.json`, `output/presentation.html`, `node server.js`, адрес http://127.0.0.1:3000) и GitHub Pages (`localStorage`, без сервера).',
    'Ограничения: один черновик, без истории версий и разграничения доступа; запрос > 5 МБ → HTTP 413; повреждённый draft.json распознаётся и не перезаписывается; сборка без черновика отказывает и не создаёт файлов; собранный HTML автономен (без внешних ссылок); 15 параллельных PUT не перемешиваются.',
    'Реальный продукт сохраняет черновик только по явной команде «Сохранить черновик»; автосохранения каждые 5 секунд нет.',
    'Журнал изменений: CR-04 (2025) отменил EPUB; в v1.0 PDF-экспорт удалён.'
  ];
  var REV_SOURCES = [
    { id: 'SRC-1', text: 'Цель релиза 1.0: автор без инструкции собирает HTML для своих 40 слайдов' },
    { id: 'SRC-2', text: 'Интервью с автором курса от 12.10.2026 (3 цитаты)' },
    { id: 'SRC-3', text: 'README.md — формат, режимы, ограничения' },
    { id: 'SRC-4', text: 'TESTS.md — проверяемое поведение и тесты' },
    { id: 'SRC-5', text: 'Ограничение размера запроса 5 МБ (HTTP 413)' },
    { id: 'SRC-6', text: 'CR-04 (2025) — отмена EPUB' }
  ];

  var LEVEL_OPTIONS = [
    { value: 'formulation', label: 'Дефект формулировки' },
    { value: 'set', label: 'Дефект набора' },
    { value: 'both', label: 'Формулировка + набор' },
    { value: 'ok', label: 'Годно (дефекта нет)' }
  ];
  var ROOT_OPTIONS = [
    { value: 'incomplete', label: 'Неполнота (нет измеримых критериев/правил)' },
    { value: 'ambiguous', label: 'Неоднозначность' },
    { value: 'unverifiable', label: 'Непроверяемость' },
    { value: 'atomicity', label: 'Атомарность (несколько свойств в одном)' },
    { value: 'implementation', label: 'Смешение уровней / диктует реализацию' },
    { value: 'obsolete', label: 'Устаревшее («зомби»)' },
    { value: 'conflict', label: 'Конфликт' },
    { value: 'duplication', label: 'Дублирование' },
    { value: 'dup_conflict', label: 'Дублирование + конфликт' },
    { value: 'impl_incomplete', label: 'Смешение уровней + неполнота' },
    { value: 'ok', label: 'Годно, корневого дефекта нет' }
  ];
  var SYMPTOM_OPTIONS = [
    { value: 'ambiguous', label: 'Неоднозначность («быстро», «удобно», «ничего не терялось»)' },
    { value: 'unverifiable', label: 'Непроверяемость' },
    { value: 'atomicity', label: 'Несколько свойств в одном (атомарность)' },
    { value: 'incomplete', label: 'Неполнота (не хватает условия/роли)' },
    { value: 'necessity', label: 'Необходимость под вопросом' },
    { value: 'conflict', label: 'Конфликт с другим требованием или режимом' }
  ];
  var ATTR_OPTIONS = [
    { value: 'priority', label: 'Приоритет' },
    { value: 'source', label: 'Источник' },
    { value: 'version', label: 'Версия' },
    { value: 'method', label: 'Метод проверки' }
  ];

  var REVIEW_CARDS = [
    {
      key: 'R-01', basic: true, text: ['Если тело запроса `PUT /api/draft` превышает 5 МБ, сервер возвращает HTTP 413 и не изменяет ранее сохранённый черновик.'],
      level: 'ok', root: 'ok', acceptable: [], symptoms: [], attrs: ['priority', 'source', 'method'],
      action: 'Можно в разработку: дописать приоритет, источник и метод проверки.',
      why: 'Условие точное (тело запроса PUT /api/draft превышает 5 МБ), ответ наблюдаем (HTTP 413), прежний черновик не меняется. Критерии формулировки соблюдены. Приоритет, источник и метод проверки отсутствуют — это атрибуты, а не дефект формулировки.'
    },
    {
      key: 'R-02', basic: true, text: ['Система должна быстро и удобно показывать предпросмотр.'],
      level: 'formulation', root: 'incomplete', acceptable: [], symptoms: ['ambiguous', 'unverifiable', 'atomicity'], attrs: ['priority', 'source', 'version'],
      action: 'Вернуть; разбить на два требования: время обновления предпросмотра (p95 + условия) и удобство (проверить прототипом).',
      why: 'Нет измеримых критериев: «быстро» и «удобно» нельзя проверить без метрики, условий и процентиля. Корень — неполнота; неоднозначность, непроверяемость и два свойства в одном — симптомы. Приоритет, источник и версия — недостающие атрибуты.'
    },
    {
      key: 'R-03', basic: true, text: ['Администратор может просматривать и восстанавливать черновики других пользователей за последние 30 дней.'],
      level: 'set', root: 'conflict', acceptable: [], symptoms: ['incomplete', 'necessity'], attrs: ['source', 'priority'],
      action: 'Вернуть; либо исключить, либо менять ограничения релиза решением заказчика (сначала валидация необходимости).',
      why: 'Требование конфликтует с ограничениями релиза: один черновик, без истории версий и разграничения доступа. Неполнота роли/входа и вопрос необходимости — симптомы; источник и приоритет — атрибуты.'
    },
    {
      key: 'R-04/05', basic: true, text: ['R-04: «Черновик сохраняется автоматически каждые 5 секунд после последнего изменения.»', 'R-05: «Черновик сохраняется только по явной команде „Сохранить черновик“; автосохранение отсутствует.»'],
      level: 'set', root: 'conflict', acceptable: [], symptoms: [], attrs: ['priority', 'source'],
      action: 'Вернуть оба; выбор способа сохранения — за продуктом; в реальном продукте — явное сохранение (R-05).',
      why: 'R-04 (автосохранение каждые 5 секунд) и R-05 (сохранение только по явной команде, автосохранения нет) взаимоисключающи. По отдельности каждое проверяемо; дефект возникает на уровне набора. В реальном продукте — явное сохранение (R-05).'
    },
    {
      key: 'R-06', basic: true, text: ['§ 2: «Слайд отделяется строкой `---`».', '§ 5: «Документ делится на слайды по строке `---`».', '§ 7: «Слайд отделяется тремя или более дефисами (`---`, `----`)».'],
      level: 'set', root: 'dup_conflict', acceptable: ['conflict', 'duplication'], symptoms: [], attrs: ['source'],
      action: 'Оставить одну формулировку, убрать две копии, исправить «три или более» на «ровно три».',
      why: 'Правило о `---` повторено трижды (§ 2, § 5, § 7), а третья копия ещё и противоречит формату: разделитель — ровно три дефиса, а не «три или более». Корневой дефект — дублирование + конфликт; у третьей копии нет источника.'
    },
    {
      key: 'R-07', basic: false, text: ['Экспорт презентации в EPUB 2.0.1 одним файлом. (Есть в § 9; в журнале — CR-04 об отмене EPUB в 2025, требование не удалено.)'],
      level: 'set', root: 'obsolete', acceptable: [], symptoms: [], attrs: [],
      action: 'Удалить по CR-04, а не «улучшать».',
      why: 'EPUB отменён в журнале изменений CR-04 (2025), но требование осталось в § 9. Это «зомби»: устаревшее требование; его удаляют, а не переписывают. Вопрос необходимости — следствие устаревания.'
    },
    {
      key: 'R-08', basic: false, text: ['Система хранит черновик в `localStorage`, чтобы ничего не терялось.'],
      level: 'both', root: 'impl_incomplete', acceptable: ['implementation'], symptoms: ['ambiguous', 'conflict'], attrs: ['priority', 'source'],
      action: 'Переписать как потребность: в режиме GitHub Pages черновик сохраняется в браузере и восстанавливается после перезагрузки; на сервере — в data/draft.json; описать поведение при повреждении.',
      why: 'Требование диктует реализацию (localStorage) и неполно: не указан режим — на сервере черновик в data/draft.json; не описано поведение при повреждённых данных; «ничего не терялось» неоднозначно; есть конфликт с серверным режимом. Корень — смешение уровней + неполнота.'
    },
    {
      key: 'R-09', basic: true, text: ['Система должна поддерживать квизы.'],
      level: 'formulation', root: 'incomplete', acceptable: [], symptoms: ['unverifiable'], attrs: ['priority', 'source'],
      action: 'Вернуть; дописать поля и правила из карточки продукта: question, options ≥ 2, correctIndex, explanation, ошибка с номером строки, ответ не раскрыт в разметке до проверки.',
      why: 'Нет полей, правил валидации и поведения при ошибке: неизвестно, какие блоки считаются квизом, что проверять и что происходит при нарушении. Корень — неполнота; непроверяемость — симптом. Приоритет и источник — атрибуты.'
    },
    {
      key: 'R-10', basic: false, text: ['Повреждённый `data/draft.json` распознаётся при чтении; сервер не перезаписывает файл и не собирает презентацию до явного сохранения черновика.'],
      level: 'ok', root: 'ok', acceptable: [], symptoms: [], attrs: ['priority', 'source', 'method'],
      action: 'Можно в разработку: дописать приоритет, источник и метод проверки.',
      why: 'Поведение при повреждённом data/draft.json описано проверяемо: файл распознаётся, не перезаписывается, сборка не идёт до явного сохранения. Критерии формулировки соблюдены; приоритет, источник и метод — недостающие атрибуты.'
    }
  ];

  var WARMUP_ITEMS = [
    { id: 'w1', text: 'Приоритет требования (MoSCoW)', key: 'attr', why: 'Приоритет — атрибут требования (ISO/IEC/IEEE 29148:2018, 5.2.8), а не характеристика качества формулировки.' },
    { id: 'w2', text: 'Непротиворечивость', key: 'set', why: 'Consistent — характеристика набора требований (29148:2018, 5.2.6), а не отдельной формулировки.' },
    { id: 'w3', text: 'Однозначность', key: 'formulation', why: 'Unambiguous — характеристика отдельного требования (5.2.5).' },
    { id: 'w4', text: 'Пропуск требования', key: 'set', why: 'Полнота набора (Complete) — дефект набора: требование отсутствует или не связано с другими.' },
    { id: 'w5', text: 'Источник требования', key: 'attr', why: 'Источник — атрибут требования (прослеживаемость), а не критерий качества текста.' }
  ];
  var WARMUP_OPTIONS = [
    { value: 'formulation', label: 'Формулировка' },
    { value: 'set', label: 'Набор' },
    { value: 'attr', label: 'Атрибут' }
  ];

  var CONFLICT_QUESTIONS = [
    {
      id: 'c1', weight: 2, text: 'Какая пара требований конфликтует и почему?',
      options: [
        { value: 'r02_r09', label: 'R-02 и R-09 — оба про формат конспекта' },
        { value: 'r04_r05', label: 'R-04 и R-05 — автосохранение каждые 5 секунд против сохранения только по команде' },
        { value: 'r01_r03', label: 'R-01 и R-03 — оба про сервер и черновики' },
        { value: 'r07_r10', label: 'R-07 и R-10 — оба про файлы' }
      ],
      key: 'r04_r05',
      why: 'R-04 требует автосохранения каждые 5 секунд, R-05 — сохранения только по явной команде и прямо запрещает автосохранение. Это взаимоисключающие требования.'
    },
    {
      id: 'c2', weight: 2, text: 'Что не так с правилом о разделителе в R-06, § 7 («три или более дефисов»)?',
      options: [
        { value: 'all_ok', label: 'Всё верно: три или более дефисов допустимы' },
        { value: 'dup_only', label: 'Только дублирование, конфликта нет' },
        { value: 'dup_conflict', label: 'Дублирование + конфликт с «ровно ---»' },
        { value: 'conflict_only', label: 'Только конфликт, дублирования нет' }
      ],
      key: 'dup_conflict',
      why: 'В § 7 не только дублируется правило § 2 и § 5, но и появляется «три или более дефиса» — это конфликт с «ровно ---». Верно: дублирование + конфликт.'
    },
    {
      id: 'c3', weight: 1, text: 'Что сделать с R-07 («Экспорт в EPUB 2.0.1»), если в журнале есть CR-04 об отмене EPUB?',
      options: [
        { value: 'rewrite', label: 'Переписать в EPUB 3 и оставить' },
        { value: 'delete', label: 'Удалить по CR-04 как устаревшее' },
        { value: 'leave', label: 'Оставить как есть: пусть будет' },
        { value: 'move', label: 'Перенести в R-02' }
      ],
      key: 'delete',
      why: 'CR-04 (2025) отменил EPUB; «зомби»-требование удаляют по журналу изменений, а не улучшают.'
    }
  ];

  var PRIORITY_OPTIONS = ['Must', 'Should', 'Could', "Won't"];
  var BOUND_UNITS = [
    { value: 'ms', label: 'мс' }, { value: 's', label: 'с' }, { value: 'percent', label: '%' }, { value: 'pcs', label: 'шт.' }
  ];
  var BOUND_CONDS = [
    { value: 'p95', label: 'p95 (95-й процентиль)' },
    { value: 'p99', label: 'p99 (99-й процентиль)' },
    { value: 'each', label: 'каждое событие (100%)' },
    { value: 'per_build', label: 'на каждую сборку' }
  ];
  var PASSPORT_METHODS = [
    { value: 'inspection', label: 'inspection — инспекция/ревью' },
    { value: 'analysis', label: 'analysis — анализ/моделирование' },
    { value: 'demonstration', label: 'demonstration — демонстрация/прототип' },
    { value: 'test', label: 'test — контролируемый прогон с замером' }
  ];
  var RUBRIC_ITEMS = [
    'Атомарность и ясность: одно требование, без «и» между разными свойствами.',
    'Измеримость: число + единица + условие/процентиль; порог не выдуман, а следует из источника или согласован.',
    'Ветка ошибки описывает наблюдаемое поведение, а не «обработать ошибку».',
    'Источник и вопрос на валидацию действительно проверяют нужность заказчику.'
  ];
  var PASSPORT_STOP = /(быстр|удобн|заранее|некотор|по возможности|и т\.?\s*д|оптимальн|интуитивн|над[её]жн|ничего не терял)/i;
  var PASSPORT_TEXT_LIMIT = 20;
  var PASSPORT_INFO = {
    basic: {
      req: 'R-02', title: 'Паспорт требования для R-02',
      instruction: 'Перепишите R-02 «Система должна быстро и удобно показывать предпросмотр» в проверяемое требование. ID и триггер предзаполнены.',
      exemplar: 'При каждом изменении текста в конспекте предпросмотр обновляется не дольше чем за 300 мс (p95) для конспекта ≤ 1 МБ на ноутбуке кафедры (4 ядра, 8 ГБ, Chromium); при ошибке сборки показывается сообщение с номером строки, прошлый предпросмотр сохраняется. Пример чисел — после согласования с заказчиком. Источник: SRC-2/SRC-3. Метод: test (прототип + замер). Вопрос заказчику: «Какой порог времени обновления предпросмотра приемлем для автора и на каком объёме конспекта его измерять?»',
      recommended: ['SRC-2', 'SRC-3'],
      acceptedMethods: ['test', 'demonstration']
    },
    advanced: {
      req: 'R-09', title: 'Паспорт требования для R-09',
      instruction: 'Перепишите R-09 «Система должна поддерживать квизы» в проверяемое требование. Все поля пустые.',
      exemplar: 'При сборке презентации каждый блок ```quiz валидируется: question — непустая строка, options — ≥ 2 непустых варианта, correctIndex — целое от 0 до len−1, explanation — строка; при нарушении сборка завершается ошибкой с номером строки открытия блока и не создаёт частичный HTML; правильный ответ не раскрыт в разметке до проверки. Покрытие: 100% некорректных quiz-блоков из набора проверок. Источник: SRC-3, SRC-4. Метод: test. Вопрос заказчику: «Должен ли explanation быть обязательным и можно ли перемешивать варианты ответов?»',
      recommended: ['SRC-3', 'SRC-4'],
      acceptedMethods: ['test']
    }
  };

  var VV_ROWS = [
    { id: 'a1', text: 'Проверить по чек-листу, что R-02 однозначно, полно и проверяемо.', key: 'verification', why: 'Верификация требований — подтверждение, что требования хорошо оформлены (well-formed), по отдельности и как набор. Код для этого не нужен.' },
    { id: 'a2', text: 'Спросить заказчика, действительно ли нужна админ-панель из R-03.', key: 'validation', why: 'Валидация — подтверждение, что требования определяют нужную систему, как задумано стейкхолдерами. Это вопрос о нужности, а не о форме записи.' },
    { id: 'a3', text: 'Найти конфликт R-04 и R-05 в наборе требований.', key: 'verification', why: 'Непротиворечивость — характеристика набора; поиск конфликта — верификация набора (well-formed as a set).' },
    { id: 'a4', text: 'Показать автору прототип предпросмотра и проверить, решает ли он боль F1.', key: 'validation', why: 'Прототип и обсуждение с заказчиком — валидация требований; она не требует выполнения кода и идёт не «после» верификации, а параллельно.' }
  ];
  var VV_OPTIONS = [
    { value: 'verification', label: 'Верификация (хорошо ли оформлено)' },
    { value: 'validation', label: 'Валидация (нужно ли заказчику)' }
  ];
  var METHOD_ROWS = [
    { id: 'b1', text: 'R-02 «быстро и удобно показывать предпросмотр»', key: 'demo_test', why: '«Быстро/удобно» проверяют прототипом и замером: демонстрация/прототип + test.' },
    { id: 'b2', text: 'R-06: конфликт и дублирование правила о `---` в наборе', key: 'inspection', why: 'Конфликт в наборе ловит инспекция/ревью по чек-листу, а не тест одной функции.' },
    { id: 'b3', text: 'R-03: нужна ли админ-панель для чужих черновиков', key: 'customer', why: 'Вопрос о нужности и конфликте с ограничениями релиза — валидация с заказчиком, а не тест.' },
    { id: 'b4', text: 'R-08: «Система хранит черновик в localStorage»', key: 'analysis', why: 'Диктат реализации и конфликт с серверным режимом анализируют через ограничения и архитектуру (analysis).' }
  ];
  var METHOD_OPTIONS = [
    { value: 'inspection', label: 'Инспекция / ревью по чек-листу' },
    { value: 'analysis', label: 'Анализ ограничений и архитектуры' },
    { value: 'demo_test', label: 'Демонстрация/прототип + замер (test/demonstration)' },
    { value: 'customer', label: 'Вопрос заказчику / валидация (интервью)' }
  ];

  function reviewCardsFor(level) {
    return REVIEW_CARDS.filter(function (c) { return level === 'advanced' || c.basic; });
  }
  function freshPassport(level) {
    var basic = level !== 'advanced';
    return {
      id: basic ? 'REQ-002' : '', priority: '', source: '',
      trigger: basic ? 'После каждого изменения текста в конспекте' : '',
      statement: '', boundValue: '', boundUnit: '', boundCond: '', errorBranch: '', method: '', question: '',
      rubric: ['', '', '', '']
    };
  }
  function freshReview(level) {
    var lvl = level === 'advanced' ? 'advanced' : 'basic';
    var cards = {};
    REVIEW_CARDS.forEach(function (c) { cards[c.key] = { level: '', root: '', symptoms: [], attrs: [] }; });
    return {
      v: 1, level: lvl, step: 'warmup',
      warmup: { w1: '', w2: '', w3: '', w4: '', w5: '' }, warmupChecked: false,
      cards: cards, cardsChecked: false,
      conflicts: { c1: '', c2: '', c3: '' }, conflictsChecked: false,
      passport: freshPassport(lvl), passportChecked: false,
      methods: { vv: ['', '', '', ''], match: ['', '', '', ''] }, methodsChecked: false,
      verdict: { accepted: [], r07: '' }, verdictChecked: false,
      completed: false, completion: null
    };
  }
  function normalizeReview(raw) {
    if (!raw || typeof raw !== 'object') return freshReview('basic');
    var lvl = raw.level === 'advanced' ? 'advanced' : 'basic';
    var s = freshReview(lvl);
    var steps = ['warmup', 'cards', 'conflicts', 'passport', 'methods', 'verdict'];
    s.step = steps.indexOf(raw.step) !== -1 ? raw.step : 'warmup';
    WARMUP_ITEMS.forEach(function (it) { s.warmup[it.id] = str(raw.warmup && raw.warmup[it.id]); });
    s.warmupChecked = Boolean(raw.warmupChecked);
    REVIEW_CARDS.forEach(function (c) {
      var a = raw.cards && raw.cards[c.key];
      if (!a || typeof a !== 'object') return;
      s.cards[c.key] = {
        level: str(a.level), root: str(a.root),
        symptoms: Array.isArray(a.symptoms) ? a.symptoms.filter(function (x) { return typeof x === 'string'; }) : [],
        attrs: Array.isArray(a.attrs) ? a.attrs.filter(function (x) { return typeof x === 'string'; }) : []
      };
    });
    s.cardsChecked = Boolean(raw.cardsChecked);
    ['c1', 'c2', 'c3'].forEach(function (id) { s.conflicts[id] = str(raw.conflicts && raw.conflicts[id]); });
    s.conflictsChecked = Boolean(raw.conflictsChecked);
    var p = raw.passport && typeof raw.passport === 'object' ? raw.passport : {};
    ['id', 'priority', 'source', 'trigger', 'statement', 'boundValue', 'boundUnit', 'boundCond', 'errorBranch', 'method', 'question'].forEach(function (k) { s.passport[k] = str(p[k]); });
    s.passport.rubric = ['', '', '', ''];
    if (Array.isArray(p.rubric)) for (var i = 0; i < 4; i++) s.passport.rubric[i] = str(p.rubric[i]);
    s.passportChecked = Boolean(raw.passportChecked);
    if (raw.methods && typeof raw.methods === 'object') {
      for (var v = 0; v < 4; v++) s.methods.vv[v] = str(raw.methods.vv && raw.methods.vv[v]);
      for (var m = 0; m < 4; m++) s.methods.match[m] = str(raw.methods.match && raw.methods.match[m]);
    }
    s.methodsChecked = Boolean(raw.methodsChecked);
    s.verdict.accepted = Array.isArray(raw.verdict && raw.verdict.accepted) ? raw.verdict.accepted.filter(function (x) { return typeof x === 'string' && reviewCardsFor(lvl).some(function (c) { return c.key === x; }); }) : [];
    s.verdict.r07 = str(raw.verdict && raw.verdict.r07);
    s.verdictChecked = Boolean(raw.verdictChecked);
    s.completed = Boolean(raw.completed) && raw.completion && typeof raw.completion === 'object';
    s.completion = s.completed ? JSON.parse(JSON.stringify(raw.completion)) : null;
    return s;
  }

  function warmupCorrect(state) {
    var n = 0;
    WARMUP_ITEMS.forEach(function (it) { if (state.warmup[it.id] === it.key) n += 1; });
    return n;
  }
  function conflictsCorrect(state) {
    var n = 0;
    CONFLICT_QUESTIONS.forEach(function (q) { if (state.conflicts[q.id] === q.key) n += 1; });
    return n;
  }
  function conflictsScore(state) {
    var sc = 0;
    CONFLICT_QUESTIONS.forEach(function (q) { if (state.conflicts[q.id] === q.key) sc += q.weight; });
    return sc;
  }
  function methodsEval(state) {
    var vv = 0, mt = 0;
    VV_ROWS.forEach(function (row, i) { if (state.methods.vv[i] === row.key) vv += 1; });
    METHOD_ROWS.forEach(function (row, i) { if (state.methods.match[i] === row.key) mt += 1; });
    return { vvCorrect: vv, matchCorrect: mt, total: 8, all: vv === 4 && mt === 4 };
  }
  function verdictEval(state) {
    var expected = state.level === 'advanced' ? ['R-01', 'R-10'] : ['R-01'];
    var accOk = sameSet(state.verdict.accepted, expected);
    var r07Ok = state.verdict.r07 === 'delete';
    return { acceptedOk: accOk, r07Ok: r07Ok, ok: accOk && r07Ok, expected: expected };
  }

  function checkPassport(p, level) {
    var fields = {};
    var errors = [];
    function fail(field, msg) { fields[field] = false; errors.push({ field: field, msg: msg }); }
    function pass(field) { fields[field] = true; }
    var info = PASSPORT_INFO[level === 'advanced' ? 'advanced' : 'basic'];

    if (/^REQ-\d{3}$/.test(str(p.id).trim())) pass('id');
    else fail('id', 'ID: нужен формат REQ-XXX, например REQ-009.');

    if (PRIORITY_OPTIONS.indexOf(str(p.priority)) !== -1) pass('priority');
    else fail('priority', 'Приоритет: выберите значение MoSCoW из списка (Must / Should / Could / Won\'t).');

    if (REV_SOURCES.some(function (s) { return s.id === p.source; })) pass('source');
    else fail('source', 'Источник: выберите запись из реестра SRC-1…SRC-6 (рекомендуются ' + info.recommended.join(', ') + ').');

    if (str(p.trigger).trim().length >= 5) pass('trigger');
    else fail('trigger', 'Триггер/условие: опишите, когда срабатывает требование (не короче 5 символов).');

    var statement = str(p.statement).trim();
    if (statement.length < PASSPORT_TEXT_LIMIT) fail('statement', 'Требование: заполните текст не короче ' + PASSPORT_TEXT_LIMIT + ' символов.');
    else if (PASSPORT_STOP.test(statement)) fail('statement', 'Требование: лексический фильтр нашёл оценочное слово («быстро», «удобно», «надёжно», «ничего не терялось» и т. п.). Это проверка формы, а не смысла.');
    else pass('statement');

    var boundNum = Number(p.boundValue);
    if (str(p.boundValue).trim() !== '' && !isNaN(boundNum) && isFinite(boundNum) && boundNum >= 0) pass('boundValue');
    else fail('boundValue', 'Порог: укажите число (не меньше 0).');

    if (BOUND_UNITS.some(function (u) { return u.value === p.boundUnit; })) pass('boundUnit');
    else fail('boundUnit', 'Порог: выберите единицу измерения (мс, с, %, шт.).');

    if (BOUND_CONDS.some(function (c) { return c.value === p.boundCond; })) pass('boundCond');
    else fail('boundCond', 'Порог: выберите условие/процентиль (p95, p99, каждое событие, на каждую сборку).');

    if (str(p.errorBranch).trim().length >= 10) pass('errorBranch');
    else fail('errorBranch', 'Ветка ошибки: опишите наблюдаемое поведение при ошибке (не короче 10 символов).');

    var allowedMethods = info.acceptedMethods;
    if (allowedMethods.indexOf(str(p.method)) !== -1) pass('method');
    else if (!p.method) fail('method', 'Метод: выберите метод проверки (для ' + info.req + ' — ' + allowedMethods.join(' или ') + ').');
    else fail('method', 'Метод: для паспорта ' + info.req + ' допустим ' + allowedMethods.join(' или ') + '; выбранный метод не даёт нужного замера/демонстрации.');

    var question = str(p.question).trim();
    if (question.length >= 10 && question.charAt(question.length - 1) === '?') pass('question');
    else if (question.length < 10) fail('question', 'Вопрос на валидацию: сформулируйте вопрос заказчику (не короче 10 символов, со знаком «?»).');
    else fail('question', 'Вопрос на валидацию: оформите его как вопрос — строка должна заканчиваться на «?».');

    var passedFields = 0;
    var fieldNames = ['id', 'priority', 'source', 'trigger', 'statement', 'boundValue', 'boundUnit', 'boundCond', 'errorBranch', 'method', 'question'];
    fieldNames.forEach(function (f) { if (fields[f]) passedFields += 1; });
    var rubricOk = true;
    var rubricTotal = 0;
    for (var i = 0; i < 4; i++) {
      var r = str(p.rubric && p.rubric[i]);
      if (r !== '0' && r !== '1' && r !== '2') rubricOk = false;
      else rubricTotal += Number(r);
    }
    if (!rubricOk) errors.push({ field: 'rubric', msg: 'Рубрика: оцените все 4 пункта по шкале 0–2. Самооценка не входит в автоматический балл.' });
    var deterministicOk = passedFields === fieldNames.length;
    return { ok: deterministicOk && rubricOk, deterministicOk: deterministicOk, rubricOk: rubricOk, rubricTotal: rubricTotal, passedFields: passedFields, maxFields: fieldNames.length, fields: fields, errors: errors };
  }

  function scoreReviewCard(card, ans, mode) {
    ans = ans || {};
    var sym = Array.isArray(ans.symptoms) ? ans.symptoms.filter(function (x) { return labelOf(SYMPTOM_OPTIONS, x) !== ''; }) : [];
    var attrs = Array.isArray(ans.attrs) ? ans.attrs.filter(function (x) { return labelOf(ATTR_OPTIONS, x) !== ''; }) : [];
    var r = {
      key: card.key, levelVal: str(ans.level), rootVal: str(ans.root),
      levelOk: ans.level === card.level, rootExact: ans.root === card.root, acceptable: false, rootScore: 0,
      symptomHits: [], falseSymptoms: [], attrsVal: attrs, attrsExact: false,
      cleanGood: false, falseAlarm: false, score: 0, criteriaOk: false
    };
    r.acceptable = !r.rootExact && card.acceptable.indexOf(ans.root) !== -1;
    r.rootScore = r.rootExact ? 2 : (r.acceptable ? 1 : 0);
    if (card.root === 'ok') {
      var noSym = mode === 'basic' ? true : sym.length === 0;
      r.cleanGood = r.levelOk && r.rootExact && noSym;
      r.falseAlarm = !r.cleanGood;
      r.falseSymptoms = mode === 'advanced' ? sym.filter(function (x) { return card.symptoms.indexOf(x) === -1; }) : [];
      r.attrsExact = mode === 'advanced' && sameSet(attrs, card.attrs);
      r.score = r.cleanGood ? (mode === 'advanced' ? 4 + (r.attrsExact ? 1 : 0) : 4) : 0;
      r.criteriaOk = mode === 'advanced' ? (r.cleanGood && r.attrsExact) : r.cleanGood;
    } else {
      r.symptomHits = mode === 'advanced' ? sym.filter(function (x) { return card.symptoms.indexOf(x) !== -1; }) : [];
      r.falseSymptoms = mode === 'advanced' ? sym.filter(function (x) { return card.symptoms.indexOf(x) === -1; }) : [];
      r.attrsExact = mode === 'advanced' && sameSet(attrs, card.attrs);
      var s = (r.levelOk ? 1 : 0) + r.rootScore;
      if (mode === 'advanced') {
        s += Math.min(2, r.symptomHits.length) - Math.min(1, r.falseSymptoms.length * 0.5);
        if (r.attrsExact) s += 1;
      }
      r.score = Math.max(0, s);
      r.criteriaOk = r.levelOk && r.rootExact && (mode === 'basic' || (r.falseSymptoms.length === 0 && r.attrsExact));
    }
    return r;
  }
  function cardMaxScore(card, mode) {
    if (mode !== 'advanced') return card.root === 'ok' ? 4 : 3;
    if (card.root === 'ok') return 5; // 4 за чистую карточку + 1 за точные атрибуты
    return 4 + Math.min(2, card.symptoms.length); // 1 уровень + 2 корень + симптомы (до 2) + 1 атрибуты
  }

  function reviewStats(state) {
    var mode = state.level;
    var cards = reviewCardsFor(mode).map(function (card) {
      return { card: card, res: scoreReviewCard(card, state.cards[card.key], mode), max: cardMaxScore(card, mode) };
    });
    var cardScore = 0, cardMax = 0, falseAlarms = [], missedDefects = [], allCardsOk = true;
    cards.forEach(function (entry) {
      cardScore += entry.res.score; cardMax += entry.max;
      if (!entry.res.criteriaOk) allCardsOk = false;
      if (entry.card.root === 'ok' && entry.res.falseAlarm) falseAlarms.push(entry.card.key);
      if (entry.card.root !== 'ok' && (!entry.res.levelOk || entry.res.rootScore === 0)) missedDefects.push(entry.card.key);
    });
    var wc = warmupCorrect(state);
    var cc = conflictsCorrect(state);
    var cscore = conflictsScore(state);
    var passport = checkPassport(state.passport, mode);
    var methods = methodsEval(state);
    var verdict = verdictEval(state);
    var totalDeter = wc + cardScore + cscore + passport.passedFields + methods.vvCorrect + methods.matchCorrect + (verdict.acceptedOk ? 3 : 0) + (verdict.r07Ok ? 1 : 0);
    var maxDeter = 5 + cardMax + 5 + passport.maxFields + 8 + 4;
    return {
      level: mode, cards: cards, cardScore: cardScore, cardMax: cardMax, allCardsOk: allCardsOk,
      falseAlarms: falseAlarms, missedDefects: missedDefects,
      warmupCorrect: wc, conflictsCorrect: cc, conflictsScore: cscore, passport: passport, methods: methods, verdict: verdict,
      totalDeter: totalDeter, maxDeter: maxDeter, percent: maxDeter ? Math.round(totalDeter / maxDeter * 100) : 0,
      allOk: wc === 5 && allCardsOk && cc === 3 && passport.ok && methods.all && verdict.ok
    };
  }

  function buildReviewCompletion(state, hintsUsed) {
    var st = reviewStats(state);
    var adv = state.level === 'advanced';
    var cardLine = st.cards.map(function (en) { return en.card.key + ': ' + (en.res.criteriaOk ? 'верно' : 'есть расхождения') + ' (' + en.res.score + '/' + en.max + ')'; }).join(', ');
    var passportId = str(state.passport.id).trim() || 'без ID';
    var summary = 'Ревизор спецификации: ' + st.cards.length + ' карточек, детерминированный балл ' + st.totalDeter + ' из ' + st.maxDeter + ' (' + st.percent + '%).';
    var detail = 'Уровень: ' + (adv ? 'продвинутый' : 'базовый') + '. Блокирующий набор: ' + (adv ? 'R-01 и R-10' : 'R-01') + '; паспорт ' + passportId + ' прошёл детерминированные проверки; рубрика самооценки — ' + st.passport.rubricTotal + ' из 8 (отдельно, не в автооценке).';
    var reviewedKeys = st.cards.map(function (en) { return en.card.key; });
    var revText = adv
      ? 'Ревизия спецификации движка курсов v0.9 (9 карточек): в разработку без правок можно передавать R-01 и R-10 (дописав атрибуты). R-02, R-03, R-04/R-05, R-06, R-07, R-08, R-09 требуют действий: вернуть, исправить, удалить или решить с заказчиком; R-07 удаляется по CR-04.'
      : 'Ревизия фрагмента спецификации движка курсов v0.9 (базовый уровень, 6 карточек): в разработку без правок можно передавать R-01 (дописав атрибуты). R-02, R-03, R-04/R-05, R-06, R-09 требуют действий: вернуть или исправить; R-06 — убрать две копии и исправить «три или более» на «ровно три»; R-07 (вопрос этапа «Конфликты и зомби») удаляется по CR-04.';
    var entry = {
      type: 'requirement',
      method: 'requirements-review',
      requirementOrRisk: {
        text: revText,
        refs: reviewedKeys.concat(['SRC-1', 'SRC-2', 'SRC-3', 'SRC-4', 'SRC-5', 'SRC-6'])
      },
      expected: 'Разминка 5/5; классификация ' + (adv ? '9' : '6') +
        ' карточек (уровень и корневой дефект, в продвинутом — симптомы и точные недостающие атрибуты); 3/3 вопроса «Конфликты и зомби»; паспорт ' +
        (adv ? 'R-09' : 'R-02') + ' без стоп-слов и с полным набором полей; 8/8 в методах верификации/валидации; блокирующий набор ' +
        (adv ? '{R-01, R-10}' : '{R-01}') + ' и удаление R-07 по CR-04.',
      observed: 'Разминка ' + st.warmupCorrect + '/5; карточки: ' + cardLine + '; ложные тревоги: ' + (st.falseAlarms.join(', ') || 'нет') +
        '; конфликты и зомби ' + st.conflictsCorrect + '/3; паспорт: ' + st.passport.passedFields + '/' + st.passport.maxFields + ' детерминированных проверок, рубрика ' + st.passport.rubricTotal + '/8; методы: верификация/валидация ' + st.methods.vvCorrect + '/4, сопоставление ' + st.methods.matchCorrect + '/4; заключение: ' + (st.verdict.ok ? 'верно' : 'есть ошибки') + '.',
      conditions: {
        version: 'движок курсов v0.9; konspekt-app 1.0.0; тренажёр t05-reviewer v1',
        env: 'браузер, офлайн; учебная спецификация, реестр SRC-1…SRC-6; сверка 31.12.2026'
      },
      status: 'passed',
      decision: 'fix',
      limitation: 'Смысл переписанного требования и вопроса заказчику автоматически не оценивался: проверены форма, стоп-слова, структура и рубрика самооценки. Выводы относятся к учебной спецификации v0.9, а не к полному ТЗ продукта.',
      provenance: 'own'
    };
    var autoChecks = {
      level: state.level,
      warmup: { correct: st.warmupCorrect, total: 5 },
      cards: st.cards.map(function (en) {
        return { id: en.card.key, level: en.res.levelVal, levelOk: en.res.levelOk, root: en.res.rootVal, rootExact: en.res.rootExact, acceptableRoot: en.res.acceptable, rootScore: en.res.rootScore, symptomHits: en.res.symptomHits, falseSymptoms: en.res.falseSymptoms, attrs: en.res.attrsVal, attrsExact: en.res.attrsExact, criteriaOk: en.res.criteriaOk, falseAlarm: en.res.falseAlarm, score: en.res.score, max: en.max };
      }),
      falseAlarms: st.falseAlarms, missedDefects: st.missedDefects, cardScore: st.cardScore, cardMax: st.cardMax,
      conflicts: { correct: st.conflictsCorrect, score: st.conflictsScore, max: 5 },
      passport: {
        id: str(state.passport.id).trim(), priority: state.passport.priority, source: state.passport.source, method: state.passport.method,
        deterministicOk: st.passport.deterministicOk, passedFields: st.passport.passedFields, maxFields: st.passport.maxFields,
        rubricOk: st.passport.rubricOk, rubricSelf: state.passport.rubric.slice(), rubricTotal: st.passport.rubricTotal, fields: st.passport.fields,
        statement: state.passport.statement, question: state.passport.question
      },
      methods: { vvCorrect: st.methods.vvCorrect, matchCorrect: st.methods.matchCorrect, allCorrect: st.methods.all },
      verdict: { accepted: state.verdict.accepted.slice(), acceptedOk: st.verdict.acceptedOk, r07: state.verdict.r07, r07Ok: st.verdict.r07Ok },
      totalDeter: st.totalDeter, maxDeter: st.maxDeter, percent: st.percent,
      hintsUsed: Number(hintsUsed) || 0
    };
    return { summary: summary, detail: detail, entry: entry, autoChecks: autoChecks };
  }

  function makeReviewTrainer() {
    function mount(root, api) {
      var state = normalizeReview(api.loadState(null));
      var stepNotice = '';
      var stepNoticeKind = 'error';

      root.appendChild(api.h('style', { text: STYLE_REVIEW }));
      var wrap = api.h('div', { class: 't05-root t05-rev' });
      var topBar = api.h('div', { class: 't05-topbar' });
      var stepsEl = api.h('ol', { class: 't05-steps', 'aria-label': 'Шаги ревизии' });
      var liveEl = api.h('div', { class: 't05-sr', role: 'status', 'aria-live': 'polite' });
      var stageEl = api.h('div', { class: 't05-stage' });
      wrap.appendChild(topBar);
      wrap.appendChild(stepsEl);
      wrap.appendChild(liveEl);
      wrap.appendChild(stageEl);
      root.appendChild(wrap);

      var STEP_DEFS = [
        { id: 'warmup', name: 'Разминка' },
        { id: 'cards', name: 'Спецификация' },
        { id: 'conflicts', name: 'Конфликты и зомби' },
        { id: 'passport', name: 'Паспорт' },
        { id: 'methods', name: 'Методы и V&V' },
        { id: 'verdict', name: 'Заключение' }
      ];

      function save() { api.saveState(state); }
      function announce(message) { if (liveEl) liveEl.textContent = message; }
      function setNotice(message, kind) { stepNotice = str(message); stepNoticeKind = kind || 'error'; }
      function clearNotice() { stepNotice = ''; stepNoticeKind = 'error'; }
      function focusStage() { focusEl(stageEl.querySelector('h2')); }
      function focusSummary() { focusEl(stageEl.querySelector('.t05-step-notice') || stageEl.querySelector('.t05-step-summary')); }
      function focusStageFb() { focusEl(stageEl.querySelector('.t05-fb')); }

      function doCompleteReview() {
        if (state.completed) return;
        var payload;
        try {
          payload = buildReviewCompletion(state, typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0);
          api.complete(payload);
        } catch (err) {
          api.setResult('Не удалось записать результат: ' + (err && err.message ? err.message : 'ошибка'), 'error');
          return;
        }
        state.completed = true;
        state.step = 'verdict';
        state.completion = { summary: payload.summary, detail: payload.detail, autoChecks: payload.autoChecks };
        clearNotice();
        save();
        api.setResult('Критерий достигнут: ' + payload.summary + ' Запись подготовлена для досье.', 'ok');
        announce('Тренажёр пройден. ' + payload.summary);
        renderAll();
      }

      function renderTop() {
        clearNode(topBar);
        var sel = api.h('select', { id: 't05-rev-level', disabled: state.completed },
          api.h('option', { value: 'basic', selected: state.level === 'basic' }, 'Базовый: 6 карточек, паспорт R-02'),
          api.h('option', { value: 'advanced', selected: state.level === 'advanced' }, 'Продвинутый: 9 карточек, симптомы/атрибуты, паспорт R-09')
        );
        sel.value = state.level;
        sel.addEventListener('change', function () {
          var next = sel.value === 'advanced' ? 'advanced' : 'basic';
          if (next === state.level) return;
          var hasWork = state.completed || state.step !== 'warmup' || state.warmupChecked || warmupCorrect(state) > 0 || state.cardsChecked || state.passportChecked || state.methodsChecked || state.verdictChecked;
          if (hasWork && !window.confirm('Сменить уровень? Текущий прогресс этого тренажёра будет сброшен.')) {
            sel.value = state.level;
            return;
          }
          state = freshReview(next);
          clearNotice();
          save();
          api.setResult('Выбран ' + (next === 'advanced' ? 'продвинутый' : 'базовый') + ' уровень. Прогресс сброшен.', 'info');
          renderAll('stage');
        });
        topBar.appendChild(api.h('div', null, api.h('label', { for: 't05-rev-level' }, 'Уровень сложности'), sel));
        topBar.appendChild(api.h('div', { class: 'small muted' },
          api.h('span', { class: 'badge' }, 'Спецификация v0.9 — учебная'),
          ' ',
          api.h('span', { class: 'badge' }, 'Ключи открыты в исходнике: это формирующая самопроверка'),
          state.completed ? api.h('div', { class: 'small muted' }, 'Для новой попытки нажмите «Сбросить тренажёр» вверху.') : null
        ));
      }

      function renderSteps() {
        clearNode(stepsEl);
        var curIdx = state.completed ? STEP_DEFS.length : STEP_DEFS.map(function (s) { return s.id; }).indexOf(state.step);
        STEP_DEFS.forEach(function (s, i) {
          var cls = 't05-step' + (i === curIdx ? ' is-current' : '') + (i < curIdx || state.completed ? ' is-done' : '');
          var status = state.completed || i < curIdx ? '✓' : (i === curIdx ? 'сейчас' : String(i + 1));
          stepsEl.appendChild(api.h('li', { class: cls, 'aria-current': i === curIdx && !state.completed ? 'step' : null },
            api.h('span', { class: 't05-step-num' }, status),
            api.h('span', null, s.name)
          ));
        });
      }

      function renderAll(focusMode) {
        clearNode(stageEl);
        renderTop();
        renderSteps();
        if (state.completed) renderFinal();
        else if (state.step === 'cards') renderCards();
        else if (state.step === 'conflicts') renderConflicts();
        else if (state.step === 'passport') renderPassport();
        else if (state.step === 'methods') renderMethods();
        else if (state.step === 'verdict') renderVerdict();
        else renderWarmup();
        if (focusMode === 'stage') focusStage();
        else if (focusMode === 'summary') focusSummary();
        else if (focusMode === 'fb') focusStageFb();
      }

      function noticeNode(cls) {
        if (!stepNotice) return null;
        return api.h('div', { class: (stepNoticeKind === 'error' ? 'error-box' : 'warn-box') + ' ' + (cls || ''), tabindex: '-1', role: 'status' }, stepNotice);
      }

      /* ---------- Шаг 1: брифинг и разминка ---------- */

      function renderWarmup() {
        var el = api.h('div', { class: 't05-stage-inner' });
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 1. Брифинг и разминка'));
        el.appendChild(api.h('p', { class: 'muted' },
          'Вы — внешний ревьюер спецификации «Редактор конспектов → HTML, релиз 1.0» перед передачей в разработку. Спецификация v0.9 — учебный документ на основе фактов konspekt-app 1.0.0. Сначала разложите 5 карточек по трём корзинам: формулировка, набор, атрибут.'));

        var brief = api.h('details', { class: 't05-details', open: true },
          api.h('summary', null, 'Карточка продукта «движок курсов» v1.0 (факты для ревизии)'),
          api.h('ul', { class: 'small' }, PRODUCT_FACTS.map(function (f) { return api.h('li', null, f); }))
        );
        el.appendChild(brief);
        var sources = api.h('details', { class: 't05-details' },
          api.h('summary', null, 'Реестр источников SRC-1…SRC-6'),
          api.h('ul', { class: 'small' }, REV_SOURCES.map(function (s) { return api.h('li', null, api.h('strong', null, s.id + ': '), s.text); }))
        );
        el.appendChild(sources);
        el.appendChild(api.h('p', { class: 'small muted', html: 'Верификация требований (ISO/IEC/IEEE 29148:2018) — подтверждение, что требования <strong>хорошо оформлены</strong> (well-formed) по отдельности и как набор. Валидация — подтверждение, что они определяют <strong>нужную систему</strong>, как задумано стейкхолдерами. Обе идут на уровне требований, часто параллельно; валидация не требует выполнения кода. <code>' + api.esc('well-formed / right system') + '</code>' }));

        var rows = api.h('div', { class: 't05-sub panel' });
        var fbs = [];
        var summary = api.h('div', { class: 't05-step-summary', tabindex: '-1', 'aria-live': 'polite' });
        WARMUP_ITEMS.forEach(function (it, idx) {
          var id = 't05-warm-' + it.id;
          var sel = api.h('select', { id: id });
          sel.appendChild(api.h('option', { value: '' }, '— выберите корзину —'));
          WARMUP_OPTIONS.forEach(function (o) { sel.appendChild(api.h('option', { value: o.value }, o.label)); });
          sel.value = state.warmup[it.id] || '';
          var fb = api.h('div', { class: 't05-fb', 'aria-live': 'polite' });
          fbs.push({ node: fb, item: it, select: sel });
          if (state.warmupChecked) paintWarmFb(fbs[fbs.length - 1], true);
          sel.addEventListener('change', function () {
            state.warmup[it.id] = sel.value;
            state.warmupChecked = false;
            clearNotice();
            save();
            fbs.forEach(function (entry) { paintWarmFb(entry, false); });
            clearNode(summary);
            summary.className = 't05-step-summary';
            nextBtn.disabled = true;
          });
          rows.appendChild(api.h('div', { class: 't05-vv-row' },
            api.h('div', { class: 'field' },
              api.h('label', { for: id }, (idx + 1) + '. ' + it.text),
              sel
            ),
            fb
          ));
        });
        function paintWarmFb(entry, visible) {
          clearNode(entry.node);
          entry.node.className = 't05-fb';
          if (!visible) return;
          var ok = entry.select.value === entry.item.key;
          entry.node.className = 't05-fb ' + (ok ? 'is-ok' : 'is-bad');
          entry.node.appendChild(api.h('p', null, api.h('strong', null, ok ? '✓ Верно. ' : '✗ Неверно. '),
            ok ? entry.item.why : ('Верно: «' + labelOf(WARMUP_OPTIONS, entry.item.key) + '». ' + entry.item.why)));
        }
        el.appendChild(rows);
        el.appendChild(api.h('div', { class: 't05-actions' },
          api.h('button', { type: 'button', class: 'btn', onclick: checkWarmup }, 'Проверить разминку')
        ));
        var nextBtn = api.h('button', { type: 'button', class: 'btn primary', disabled: !(state.warmupChecked && warmupCorrect(state) === 5), onclick: goCards }, 'Дальше: спецификация →');
        el.appendChild(api.h('div', { class: 't05-actions' }, nextBtn));
        var notice = noticeNode('t05-step-notice');
        if (notice) el.appendChild(notice);
        el.appendChild(summary);
        if (state.warmupChecked) {
          var wc = warmupCorrect(state);
          summary.className = 't05-step-summary ' + (wc === 5 ? 'ok-box' : 'error-box');
          summary.appendChild(api.h('p', null,
            wc === 5 ? api.h('strong', null, '✓ Разминка пройдена: 5 из 5. ') : api.h('strong', null, '✗ Верно ' + wc + ' из 5. '),
            wc === 5 ? 'Можно переходить к спецификации.' : 'Исправьте неверные строки и проверьте снова.'));
        }
        stageEl.appendChild(el);

        function checkWarmup() {
          var unanswered = WARMUP_ITEMS.filter(function (it) { return !state.warmup[it.id]; }).length;
          if (unanswered) {
            state.warmupChecked = false;
            setNotice('Разминка не проверена: выберите корзину для всех 5 карточек (без ответа — ' + unanswered + ').', 'error');
            save();
            api.setResult('Разминка не проверена: осталось ' + unanswered + ' карточек без ответа.', 'error');
            renderAll('summary');
            return;
          }
          state.warmupChecked = true;
          clearNotice();
          save();
          var wc = warmupCorrect(state);
          api.setResult('Разминка: верно ' + wc + ' из 5.', wc === 5 ? 'ok' : 'error');
          renderAll('summary');
        }
        function goCards() {
          if (!(state.warmupChecked && warmupCorrect(state) === 5)) return;
          state.step = 'cards';
          clearNotice();
          save();
          api.setResult('Разминка пройдена. Шаг 2: ревизия спецификации v0.9.', 'ok');
          renderAll('stage');
        }
      }

      /* ---------- Шаг 2: ревизия спецификации ---------- */

      function paintCardFeedback(node, card, res, mode, visible) {
        clearNode(node);
        node.className = 't05-fb';
        if (!visible) return;
        node.className = 't05-fb ' + (res.criteriaOk ? 'ok-box' : 'error-box');
        var lvlOk = res.levelOk;
        node.appendChild(api.h('p', null,
          api.h('strong', null, 'Уровень: ' + (lvlOk ? '✓ ' : '✗ ')),
          lvlOk ? (labelOf(LEVEL_OPTIONS, res.levelVal) || '—') : ('ваш — «' + (labelOf(LEVEL_OPTIONS, res.levelVal) || 'не выбран') + '», в ключе — «' + labelOf(LEVEL_OPTIONS, card.level) + '».')
        ));
        if (res.rootExact) {
          node.appendChild(api.h('p', null, api.h('strong', null, 'Корень: ✓ '), labelOf(ROOT_OPTIONS, card.root) + '.'));
        } else if (res.acceptable) {
          node.appendChild(api.h('p', null, api.h('strong', null, 'Корень: ~ частично (1 из 2 баллов). '),
            'Ваш ответ «' + labelOf(ROOT_OPTIONS, res.rootVal) + '» входит в допустимые, но точнее корень: «' + labelOf(ROOT_OPTIONS, card.root) + '».'));
        } else {
          node.appendChild(api.h('p', null, api.h('strong', null, 'Корень: ✗ '),
            'ваш — «' + (labelOf(ROOT_OPTIONS, res.rootVal) || 'не выбран') + '», в ключе — «' + labelOf(ROOT_OPTIONS, card.root) + '».'));
        }
        if (mode === 'advanced') {
          if (card.root === 'ok') {
            node.appendChild(api.h('p', null, api.h('strong', null, 'Симптомы: ' + (res.falseSymptoms.length ? '✗ ' : '✓ ')),
              res.falseSymptoms.length ? ('ложные: ' + res.falseSymptoms.map(function (s) { return labelOf(SYMPTOM_OPTIONS, s); }).join('; ') + '. У годного требования симптомов нет.') : 'не отмечено лишних.'));
          } else {
            var symText;
            if (res.falseSymptoms.length) {
              symText = '✗ ложные: ' + res.falseSymptoms.map(function (s) { return labelOf(SYMPTOM_OPTIONS, s); }).join('; ') +
                (res.symptomHits.length ? '; верно указаны: ' + res.symptomHits.map(function (s) { return labelOf(SYMPTOM_OPTIONS, s); }).join('; ') : '') + '.';
            } else if (res.symptomHits.length) {
              symText = '✓ ' + res.symptomHits.map(function (s) { return labelOf(SYMPTOM_OPTIONS, s); }).join('; ') + '.';
            } else {
              symText = 'не выбраны (симптомы необязательны; в ключе: ' + (card.symptoms.length ? card.symptoms.map(function (s) { return labelOf(SYMPTOM_OPTIONS, s); }).join('; ') : 'симптомов нет') + ').';
            }
            node.appendChild(api.h('p', null, api.h('strong', null, 'Симптомы: '), symText));
          }
          var attrsYour = res.attrsVal.length ? res.attrsVal.map(function (a) { return labelOf(ATTR_OPTIONS, a); }).join(', ') : 'ничего не отмечено';
          var attrsKey = card.attrs.length ? card.attrs.map(function (a) { return labelOf(ATTR_OPTIONS, a); }).join(', ') : 'недостающих нет';
          node.appendChild(api.h('p', null, api.h('strong', null, 'Недостающие атрибуты: ' + (res.attrsExact ? '✓ ' : '✗ ')),
            res.attrsExact ? attrsKey + '.' : ('ваш набор — «' + attrsYour + '», в ключе — «' + attrsKey + '». Точное множество без лишних и пропущенных.')));
        }
        if (res.falseAlarm) {
          node.appendChild(api.h('p', { class: 'small' }, api.h('strong', null, 'Ложная тревога: '), 'годное требование нельзя возвращать из-за отсутствующих атрибутов: они не делают формулировку дефектной.'));
        }
        node.appendChild(api.h('p', { class: 'small' }, api.h('strong', null, 'Балл за карточку: '), res.score + ' из ' + cardMaxScore(card, mode) + '.'));
        node.appendChild(api.h('p', { class: 'small' }, api.h('strong', null, 'Золотой ключ: '),
          'уровень — ' + labelOf(LEVEL_OPTIONS, card.level) + '; корень — ' + labelOf(ROOT_OPTIONS, card.root) +
          (mode === 'advanced' ? '; симптомы — ' + (card.symptoms.length ? card.symptoms.map(function (s) { return labelOf(SYMPTOM_OPTIONS, s); }).join('; ') : 'нет') +
            '; недостающие атрибуты — ' + (card.attrs.length ? card.attrs.map(function (a) { return labelOf(ATTR_OPTIONS, a); }).join(', ') : 'нет') : '') +
          '; действие — ' + card.action));
        node.appendChild(api.h('p', { class: 'small muted' }, api.h('strong', null, 'Почему: '), card.why));
      }

      function renderCards() {
        var mode = state.level;
        var cards = reviewCardsFor(mode);
        var el = api.h('div', { class: 't05-stage-inner' });
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 2. Ревизия спецификации v0.9'));
        el.appendChild(api.h('p', { class: 'muted' },
          mode === 'basic'
            ? 'Для каждой из 6 карточек определите уровень дефекта и корневой дефект. R-01 — ловушка на перефлагивание: отсутствие приоритета, источника и метода не делает формулировку дефектной.'
            : 'Для каждой из 9 карточек определите уровень, корневой дефект, симптомы (необязательно, но без ложных) и точное множество недостающих атрибутов. R-01 и R-10 — ловушки на перефлагивание.'));
        var legend = api.h('details', { class: 't05-details' },
          api.h('summary', null, 'Шпаргалка: уровни, корни и атрибуты'),
          api.h('p', { class: 'small' }, 'Уровень: формулировка (одно требование), набор (связи между требованиями), формулировка + набор (смешанный случай), годно.'),
          api.h('p', { class: 'small' }, 'Корень — причина, по которой требование нельзя принимать; «нетестируемо», «неоднозначно» часто лишь симптомы. Атрибуты (приоритет, источник, версия, метод проверки) — не критерии качества формулировки, но в продвинутом уровне их отсутствие нужно отметить точно.'),
          api.h('p', { class: 'small muted' }, 'Версия спецификации: v0.9; продукт: konspekt-app 1.0.0; источники: SRC-1…SRC-6 (вкладка «Разминка»).')
        );
        el.appendChild(legend);
        var notice = noticeNode('t05-step-notice');
        if (notice) el.appendChild(notice);

        var cardsWrap = api.h('div', { class: 't05-stage-inner' });
        var cardFbs = [];
        cards.forEach(function (card, idx) {
          var slug = card.key.replace(/[^A-Za-z0-9]+/g, '');
          var ans = state.cards[card.key];
          var sec = api.h('section', { class: 't05-card', 'aria-labelledby': 't05-ct-' + slug });
          sec.appendChild(api.h('div', { class: 't05-card-head' },
            api.h('h3', { id: 't05-ct-' + slug, style: { margin: '0' } }, 'Карточка ' + (idx + 1) + ' · ' + card.key),
            api.h('span', { class: 'badge' }, 'уровень и корень')
          ));
          card.text.forEach(function (par) { sec.appendChild(api.h('blockquote', null, par)); });

          var grid = api.h('div', { class: 't05-grid grid-2' });
          var lvlId = 't05-c-' + slug + '-level';
          var lvlSel = api.h('select', { id: lvlId });
          lvlSel.appendChild(api.h('option', { value: '' }, '— выберите уровень —'));
          LEVEL_OPTIONS.forEach(function (o) { lvlSel.appendChild(api.h('option', { value: o.value }, o.label)); });
          lvlSel.value = ans.level || '';
          grid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: lvlId }, 'Уровень дефекта'), lvlSel));

          var rootId = 't05-c-' + slug + '-root';
          var rootSel = api.h('select', { id: rootId });
          rootSel.appendChild(api.h('option', { value: '' }, '— выберите корневой дефект —'));
          ROOT_OPTIONS.forEach(function (o) { rootSel.appendChild(api.h('option', { value: o.value }, o.label)); });
          rootSel.value = ans.root || '';
          grid.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: rootId }, 'Корневой дефект (не симптом)'), rootSel));
          sec.appendChild(grid);

          if (mode === 'advanced') {
            var symField = api.h('fieldset', { style: { border: '0', padding: '0', margin: '8px 0 0' } },
              api.h('legend', { style: { fontWeight: '600', fontSize: '.88rem', padding: '0' } }, 'Симптомы (необязательно; отмечайте только верные)')
            );
            var symWrap = api.h('div', { class: 't05-checks' });
            SYMPTOM_OPTIONS.forEach(function (o) {
              var cid = 't05-c-' + slug + '-sym-' + o.value;
              var cb = api.h('input', { type: 'checkbox', id: cid, value: o.value, checked: has(ans.symptoms, o.value) });
              cb.addEventListener('change', function () {
                ans.symptoms = toggle(ans.symptoms, o.value);
                clearAllCardFb();
              });
              symWrap.appendChild(api.h('label', { class: 't05-check', for: cid }, cb, api.h('span', null, o.label)));
            });
            symField.appendChild(symWrap);
            sec.appendChild(symField);

            var attrField = api.h('fieldset', { style: { border: '0', padding: '0', margin: '8px 0 0' } },
              api.h('legend', { style: { fontWeight: '600', fontSize: '.88rem', padding: '0' } }, 'Недостающие атрибуты (точное множество)')
            );
            var attrWrap = api.h('div', { class: 't05-checks' });
            ATTR_OPTIONS.forEach(function (o) {
              var aid = 't05-c-' + slug + '-attr-' + o.value;
              var cb = api.h('input', { type: 'checkbox', id: aid, value: o.value, checked: has(ans.attrs, o.value) });
              cb.addEventListener('change', function () {
                ans.attrs = toggle(ans.attrs, o.value);
                clearAllCardFb();
              });
              attrWrap.appendChild(api.h('label', { class: 't05-check', for: aid }, cb, api.h('span', null, o.label)));
            });
            attrField.appendChild(attrWrap);
            sec.appendChild(attrField);
          }

          var fb = api.h('div', { class: 't05-fb', tabindex: '-1', 'aria-live': 'polite' });
          if (state.cardsChecked) paintCardFeedback(fb, card, scoreReviewCard(card, ans, mode), mode, true);
          cardFbs.push({ card: card, node: fb });
          sec.appendChild(fb);
          cardsWrap.appendChild(sec);

          lvlSel.addEventListener('change', function () { ans.level = lvlSel.value; clearAllCardFb(); });
          rootSel.addEventListener('change', function () { ans.root = rootSel.value; clearAllCardFb(); });
        });
        el.appendChild(cardsWrap);

        var summary = api.h('div', { class: 't05-step-summary', tabindex: '-1', 'aria-live': 'polite' });
        var nextBtn = api.h('button', { type: 'button', class: 'btn primary', onclick: goConflicts }, 'Дальше: конфликты и зомби →');

        function paintSummary() {
          var st = reviewStats(state);
          clearNode(summary);
          if (state.cardsChecked) {
            summary.className = 't05-step-summary ' + (st.allCardsOk ? 'ok-box' : 'error-box');
            summary.appendChild(api.h('p', null, api.h('strong', null, (st.allCardsOk ? '✓ ' : '✗ ') + 'Ревизия карточек: '),
              'критерий выполнен для ' + st.cards.filter(function (en) { return en.res.criteriaOk; }).length + ' из ' + st.cards.length + ' карточек; балл ' + st.cardScore + ' из ' + st.cardMax + '.'));
            summary.appendChild(api.h('p', { class: 'small' }, 'Ложные тревоги: ' + (st.falseAlarms.join(', ') || 'нет') + '. Пропущенные дефекты: ' + (st.missedDefects.join(', ') || 'нет') + '.'));
            if (!st.allCardsOk) summary.appendChild(api.h('p', { class: 'small' }, 'Исправьте отмеченные карточки (✗) и проверьте снова: нужны точный уровень, точный корень' + (mode === 'advanced' ? ', отсутствие ложных симптомов и точное множество атрибутов' : '') + '.'));
          } else {
            summary.className = 't05-step-summary';
          }
          nextBtn.disabled = !(state.cardsChecked && st.allCardsOk);
        }
        function clearAllCardFb() {
          state.cardsChecked = false;
          clearNotice();
          save();
          cardFbs.forEach(function (entry) {
            clearNode(entry.node);
            entry.node.className = 't05-fb';
          });
          paintSummary();
        }
        var checkBtn = api.h('button', { type: 'button', class: 'btn', onclick: checkCards }, 'Проверить ревизию');
        el.appendChild(api.h('div', { class: 't05-actions' }, checkBtn, nextBtn));
        el.appendChild(summary);
        paintSummary();
        stageEl.appendChild(el);

        function checkCards() {
          var missing = cards.filter(function (c) { return !state.cards[c.key].level || !state.cards[c.key].root; });
          if (missing.length) {
            state.cardsChecked = false;
            setNotice('Ревизия не проверена: выберите уровень и корневой дефект для всех карточек. Не заполнено: ' + missing.map(function (c) { return c.key; }).join(', ') + '.', 'error');
            save();
            api.setResult('Ревизия не проверена: заполните уровень и корень у карточек ' + missing.map(function (c) { return c.key; }).join(', ') + '.', 'error');
            renderAll('summary');
            return;
          }
          state.cardsChecked = true;
          clearNotice();
          save();
          var st = reviewStats(state);
          api.setResult('Ревизия: критерий выполнен для ' + st.cards.filter(function (en) { return en.res.criteriaOk; }).length + ' из ' + st.cards.length + ' карточек; ложных тревог — ' + st.falseAlarms.length + '.', st.allCardsOk ? 'ok' : 'error');
          renderAll('summary');
        }
        function goConflicts() {
          var st = reviewStats(state);
          if (!(state.cardsChecked && st.allCardsOk)) return;
          state.step = 'conflicts';
          clearNotice();
          save();
          api.setResult('Ревизия карточек принята. Шаг 3: конфликты и «зомби».', 'ok');
          renderAll('stage');
        }
      }

      /* ---------- Шаг 3: конфликты и зомби ---------- */

      function renderConflicts() {
        var el = api.h('div', { class: 't05-stage-inner' });
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 3. Конфликты и «зомби»'));
        el.appendChild(api.h('p', { class: 'muted' }, 'Три вопроса с выбором одного ответа. Здесь проверяются дефекты набора, которые не видны в одной формулировке.'));
        var notice = noticeNode('t05-step-notice');
        if (notice) el.appendChild(notice);
        var fbs = [];
        var summary = api.h('div', { class: 't05-step-summary', tabindex: '-1', 'aria-live': 'polite' });
        var nextBtn = api.h('button', { type: 'button', class: 'btn primary', onclick: goPassport }, 'Дальше: паспорт требования →');

        CONFLICT_QUESTIONS.forEach(function (q) {
          var id = 't05-conf-' + q.id;
          var sel = api.h('select', { id: id });
          sel.appendChild(api.h('option', { value: '' }, '— выберите ответ —'));
          q.options.forEach(function (o) { sel.appendChild(api.h('option', { value: o.value }, o.label)); });
          sel.value = state.conflicts[q.id] || '';
          var fb = api.h('div', { class: 't05-fb', 'aria-live': 'polite' });
          var entry = { node: fb, q: q, select: sel };
          fbs.push(entry);
          function paint(visible) {
            clearNode(fb);
            fb.className = 't05-fb';
            if (!visible) return;
            var ok = sel.value === q.key;
            fb.className = 't05-fb ' + (ok ? 'is-ok' : 'is-bad');
            fb.appendChild(api.h('p', null, api.h('strong', null, ok ? '✓ Верно. ' : '✗ Неверно. '),
              (ok ? '' : 'Правильный ответ: «' + labelOf(q.options, q.key) + '». ') + q.why));
          }
          entry.paint = paint;
          if (state.conflictsChecked) paint(true);
          sel.addEventListener('change', function () {
            state.conflicts[q.id] = sel.value;
            state.conflictsChecked = false;
            clearNotice();
            save();
            fbs.forEach(function (en) { en.paint(false); });
            clearNode(summary);
            summary.className = 't05-step-summary';
            nextBtn.disabled = true;
          });
          el.appendChild(api.h('div', { class: 't05-sub panel' },
            api.h('div', { class: 'field' }, api.h('label', { for: id }, q.text), sel),
            fb
          ));
        });

        function paintSummary() {
          var cc = conflictsCorrect(state);
          clearNode(summary);
          if (state.conflictsChecked) {
            summary.className = 't05-step-summary ' + (cc === 3 ? 'ok-box' : 'error-box');
            summary.appendChild(api.h('p', null,
              cc === 3 ? api.h('strong', null, '✓ Все три ответа верны (3 из 3). ') : api.h('strong', null, '✗ Верно ' + cc + ' из 3. '),
              cc === 3 ? ('Балл: ' + conflictsScore(state) + ' из 5.') : 'Исправьте ответы и проверьте снова.'));
          } else {
            summary.className = 't05-step-summary';
          }
          nextBtn.disabled = !(state.conflictsChecked && conflictsCorrect(state) === 3);
        }
        el.appendChild(api.h('div', { class: 't05-actions' },
          api.h('button', { type: 'button', class: 'btn', onclick: function () {
            var unanswered = CONFLICT_QUESTIONS.filter(function (q) { return !state.conflicts[q.id]; }).length;
            if (unanswered) {
              state.conflictsChecked = false;
              setNotice('Ответьте на все три вопроса: без ответа — ' + unanswered + '.', 'error');
              save();
              api.setResult('Конфликты и зомби: осталось ' + unanswered + ' вопросов без ответа.', 'error');
              renderAll('summary');
              return;
            }
            state.conflictsChecked = true;
            clearNotice();
            save();
            var cc = conflictsCorrect(state);
            api.setResult('Конфликты и зомби: верно ' + cc + ' из 3.', cc === 3 ? 'ok' : 'error');
            renderAll('summary');
          } }, 'Проверить ответы'),
          nextBtn
        ));
        el.appendChild(summary);
        paintSummary();
        stageEl.appendChild(el);

        function goPassport() {
          if (!(state.conflictsChecked && conflictsCorrect(state) === 3)) return;
          state.step = 'passport';
          clearNotice();
          save();
          api.setResult('Конфликты и «зомби» разобраны. Шаг 4: паспорт требования.', 'ok');
          renderAll('stage');
        }
      }

      /* ---------- Шаг 4: паспорт требования ---------- */

      function renderPassport() {
        var adv = state.level === 'advanced';
        var info = PASSPORT_INFO[adv ? 'advanced' : 'basic'];
        var p = state.passport;
        var el = api.h('div', { class: 't05-stage-inner' });
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 4. ' + info.title));
        el.appendChild(api.h('p', { class: 'muted' }, info.instruction));
        el.appendChild(api.h('p', { class: 't05-brief' }, adv ? 'R-09: «Система должна поддерживать квизы».' : 'R-02: «Система должна быстро и удобно показывать предпросмотр».'));
        el.appendChild(api.h('p', { class: 'small muted' },
          'Автомат проверяет только форму и обязательные элементы: ID, приоритет, источник из реестра, триггер, число + единицу + условие, ветку ошибки, метод, отсутствие стоп-слов и вопрос со знаком «?». Смысл текста проверяет человек по рубрике; лексический фильтр — не оценка смысла.'));

        var notice = noticeNode('t05-step-notice');
        if (notice) el.appendChild(notice);

        var form = api.h('div', { class: 't05-sub panel' });
        var fieldNodes = {};
        function mkField(field, label, control, hint) {
          var wrap = api.h('div', { class: 'field' }, api.h('label', { for: control.id }, label), control);
          if (hint) wrap.appendChild(api.h('span', { class: 'small muted' }, hint));
          fieldNodes[field] = wrap;
          return wrap;
        }
        var grid1 = api.h('div', { class: 't05-grid grid-2' });
        var idInput = api.h('input', { type: 'text', id: 't05-p-id', value: p.id, maxlength: '12', placeholder: 'REQ-00X', autocomplete: 'off' });
        var prSel = api.h('select', { id: 't05-p-priority' });
        prSel.appendChild(api.h('option', { value: '' }, '— выберите приоритет —'));
        PRIORITY_OPTIONS.forEach(function (v) { prSel.appendChild(api.h('option', { value: v }, v)); });
        prSel.value = p.priority || '';
        grid1.appendChild(mkField('id', 'ID требования (REQ-XXX)', idInput));
        grid1.appendChild(mkField('priority', 'Приоритет (MoSCoW)', prSel));
        form.appendChild(grid1);

        var grid2 = api.h('div', { class: 't05-grid grid-2' });
        var srcSel = api.h('select', { id: 't05-p-source' });
        srcSel.appendChild(api.h('option', { value: '' }, '— выберите источник из реестра —'));
        REV_SOURCES.forEach(function (s) { srcSel.appendChild(api.h('option', { value: s.id }, s.id + ' — ' + s.text)); });
        srcSel.value = p.source || '';
        grid2.appendChild(mkField('source', 'Источник (SRC-1…SRC-6)', srcSel, 'Рекомендуются: ' + info.recommended.join(', ') + '. Выдуманный источник вроде «SLA-2026» не выбрать: поле — только из реестра.'));
        var trigInput = api.h('input', { type: 'text', id: 't05-p-trigger', value: p.trigger, maxlength: '200', autocomplete: 'off', placeholder: adv ? 'Когда срабатывает требование' : '' });
        grid2.appendChild(mkField('trigger', 'Триггер / условие', trigInput));
        form.appendChild(grid2);

        var stmtInput = api.h('textarea', { id: 't05-p-statement', rows: '3', maxlength: '700', placeholder: adv ? 'При сборке презентации каждый блок ```quiz…' : 'При каждом изменении текста в конспекте предпросмотр…' });
        stmtInput.value = p.statement || '';
        form.appendChild(mkField('statement', 'Переписанное требование: «Система должна…»', stmtInput, 'Стоп-слова: быстро, удобно, заранее, некоторые, по возможности, и т.д., оптимально, интуитивно, надёжно, ничего не терялось. Пустое поле или стоп-слово не пройдут проверку формы.'));

        var grid3 = api.h('div', { class: 't05-grid t05-grid-3' });
        var bvInput = api.h('input', { type: 'number', id: 't05-p-bvalue', min: '0', step: 'any', inputmode: 'decimal', value: str(p.boundValue), placeholder: adv ? 'например, 100' : 'например, 300' });
        grid3.appendChild(mkField('boundValue', 'Измеримое ограничение: число', bvInput));
        var buSel = api.h('select', { id: 't05-p-bunit' });
        buSel.appendChild(api.h('option', { value: '' }, '— единица —'));
        BOUND_UNITS.forEach(function (u) { buSel.appendChild(api.h('option', { value: u.value }, u.label)); });
        buSel.value = p.boundUnit || '';
        grid3.appendChild(mkField('boundUnit', 'Единица', buSel));
        var bcSel = api.h('select', { id: 't05-p-bcond' });
        bcSel.appendChild(api.h('option', { value: '' }, '— условие/процентиль —'));
        BOUND_CONDS.forEach(function (c) { bcSel.appendChild(api.h('option', { value: c.value }, c.label)); });
        bcSel.value = p.boundCond || '';
        grid3.appendChild(mkField('boundCond', 'Условие / процентиль', bcSel));
        form.appendChild(grid3);

        var errInput = api.h('textarea', { id: 't05-p-error', rows: '2', maxlength: '500', placeholder: adv ? 'При нарушении сборка завершается ошибкой с номером строки…' : 'При ошибке сборки показывается сообщение с номером строки…' });
        errInput.value = p.errorBranch || '';
        form.appendChild(mkField('errorBranch', 'Поведение при ошибке', errInput));

        var grid4 = api.h('div', { class: 't05-grid grid-2' });
        var methSel = api.h('select', { id: 't05-p-method' });
        methSel.appendChild(api.h('option', { value: '' }, '— выберите метод —'));
        PASSPORT_METHODS.forEach(function (m) { methSel.appendChild(api.h('option', { value: m.value }, m.label)); });
        methSel.value = p.method || '';
        grid4.appendChild(mkField('method', 'Метод проверки (29148: inspection / analysis / demonstration / test)', methSel, 'Для ' + info.req + ' допустим: ' + info.acceptedMethods.join(' или ') + '.'));
        var qInput = api.h('textarea', { id: 't05-p-question', rows: '2', maxlength: '400', placeholder: 'Вопрос заказчику о нужности и границах требования — со знаком «?»' });
        qInput.value = p.question || '';
        grid4.appendChild(mkField('question', 'Вопрос на валидацию (заказчику)', qInput, 'Автомат проверяет только заполненность и знак «?». Смысл вопроса — по рубрике и на защите.'));
        form.appendChild(grid4);
        el.appendChild(form);

        // Рубрика самооценки
        var rub = api.h('div', { class: 't05-sub panel' });
        rub.appendChild(api.h('h3', null, 'Рубрика самооценки переписанного текста (0–2 по каждому пункту)'));
        rub.appendChild(api.h('p', { class: 'small muted' }, 'Это самооценка или оценка преподавателя. Она не входит в автоматический балл и не проверяется ключевыми словами; выставьте свою оценку честно.'));
        var rubSelects = [];
        RUBRIC_ITEMS.forEach(function (text, idx) {
          var rid = 't05-rub-' + idx;
          var rs = api.h('select', { id: rid, style: { maxWidth: '260px' } });
          rs.appendChild(api.h('option', { value: '' }, '— выберите 0–2 —'));
          rs.appendChild(api.h('option', { value: '0' }, '0 — не выполнено'));
          rs.appendChild(api.h('option', { value: '1' }, '1 — частично'));
          rs.appendChild(api.h('option', { value: '2' }, '2 — выполнено'));
          rs.value = str(p.rubric[idx]);
          rubSelects.push(rs);
          rub.appendChild(api.h('div', { class: 'field' }, api.h('label', { for: rid }, (idx + 1) + '. ' + text), rs));
        });
        el.appendChild(rub);

        var summary = api.h('div', { class: 't05-step-summary', tabindex: '-1', 'aria-live': 'polite' });
        var nextBtn = api.h('button', { type: 'button', class: 'btn primary', onclick: goMethods }, 'Дальше: методы и V&V →');
        var exemplarBox = api.h('div');

        function paintPassportSummary() {
          clearNode(summary);
          clearNode(exemplarBox);
          var res = checkPassport(p, state.level);
          if (state.passportChecked) {
            summary.className = 't05-step-summary ' + (res.ok ? 'ok-box' : 'error-box');
            summary.appendChild(api.h('p', null, api.h('strong', null, (res.ok ? '✓ ' : '✗ ') + 'Паспорт ' + (str(p.id).trim() || '—') + ': '),
              res.ok ? 'детерминированные проверки и рубрика заполнены. Можно переходить к методам.' :
                ('детерминированных проверок ' + res.passedFields + ' из ' + res.maxFields + (res.rubricOk ? '' : '; рубрика заполнена не полностью') + '.')));
            if (res.errors.length) {
              var ul = api.h('ul', { class: 'small' });
              res.errors.forEach(function (e) { ul.appendChild(api.h('li', null, e.msg)); });
              summary.appendChild(ul);
            }
            var ex = api.h('details', { class: 't05-details', open: !res.ok },
              api.h('summary', null, res.ok ? 'Эталон для сверки (открывается после проверки)' : 'Эталон и вопрос заказчику — после первой проверки'),
              api.h('p', { class: 'small' }, info.exemplar),
              api.h('p', { class: 'small muted' }, 'Числа и сроки в эталоне — пример уточнения после согласования с заказчиком, а не выдуманный факт. Рубрика самооценки: ' + res.rubricTotal + ' из 8; в автоматический балл она не входит.')
            );
            exemplarBox.appendChild(ex);
          } else {
            summary.className = 't05-step-summary';
          }
          nextBtn.disabled = !(state.passportChecked && res.ok);
        }
        function onPassportChange() {
          state.passportChecked = false;
          clearNotice();
          save();
          paintPassportSummary();
        }
        idInput.addEventListener('input', function () { p.id = idInput.value; onPassportChange(); });
        prSel.addEventListener('change', function () { p.priority = prSel.value; onPassportChange(); });
        srcSel.addEventListener('change', function () { p.source = srcSel.value; onPassportChange(); });
        trigInput.addEventListener('input', function () { p.trigger = trigInput.value; onPassportChange(); });
        stmtInput.addEventListener('input', function () { p.statement = stmtInput.value; onPassportChange(); });
        bvInput.addEventListener('input', function () { p.boundValue = bvInput.value; onPassportChange(); });
        buSel.addEventListener('change', function () { p.boundUnit = buSel.value; onPassportChange(); });
        bcSel.addEventListener('change', function () { p.boundCond = bcSel.value; onPassportChange(); });
        errInput.addEventListener('input', function () { p.errorBranch = errInput.value; onPassportChange(); });
        methSel.addEventListener('change', function () { p.method = methSel.value; onPassportChange(); });
        qInput.addEventListener('input', function () { p.question = qInput.value; onPassportChange(); });
        rubSelects.forEach(function (rs, idx) {
          rs.addEventListener('change', function () { p.rubric[idx] = rs.value; onPassportChange(); });
        });

        el.appendChild(api.h('div', { class: 't05-actions' }, api.h('button', { type: 'button', class: 'btn', onclick: checkPassportClick }, 'Проверить паспорт'), nextBtn));
        el.appendChild(summary);
        el.appendChild(exemplarBox);
        paintPassportSummary();
        stageEl.appendChild(el);

        function checkPassportClick() {
          state.passportChecked = true;
          clearNotice();
          save();
          var res = checkPassport(p, state.level);
          api.setResult('Паспорт ' + (str(p.id).trim() || '—') + ': ' + (res.ok ? 'принят — детерминированные проверки и рубрика заполнены.' : 'не принят — проверок ' + res.passedFields + ' из ' + res.maxFields + (res.rubricOk ? '' : ', рубрика не заполнена') + '.'), res.ok ? 'ok' : 'error');
          renderAll('summary');
        }
        function goMethods() {
          var res = checkPassport(p, state.level);
          if (!(state.passportChecked && res.ok)) return;
          state.step = 'methods';
          clearNotice();
          save();
          api.setResult('Паспорт принят. Шаг 5: верификация, валидация и методы.', 'ok');
          renderAll('stage');
        }
      }

      /* ---------- Шаг 5: верификация, валидация, методы ---------- */

      function renderMethods() {
        var el = api.h('div', { class: 't05-stage-inner' });
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 5. Верификация, валидация и методы'));
        el.appendChild(api.h('div', { class: 't05-sub panel' },
          api.h('p', { class: 'small', style: { margin: '0' } },
            api.h('strong', null, 'Уровень требований (ISO/IEC/IEEE 29148:2018). '),
            'Верификация — подтверждение, что требования по отдельности и как набор хорошо оформлены (well-formed): однозначны, полны, непротиворечивы, проверяемы. Валидация — подтверждение, что они определяют нужную систему, как задумано стейкхолдерами. Валидация требований не требует выполнения кода; верификация и валидация идут на каждом уровне, а не строго друг за другом.'),
          api.h('p', { class: 'small muted', style: { margin: '0' } },
            'Не путайте с уровнем продукта: там validation — «построена нужная система», verification — «система построена правильно». Здесь мы проверяем сами требования.')
        ));
        var notice = noticeNode('t05-step-notice');
        if (notice) el.appendChild(notice);

        var fbs = [];
        var summary = api.h('div', { class: 't05-step-summary', tabindex: '-1', 'aria-live': 'polite' });
        var nextBtn = api.h('button', { type: 'button', class: 'btn primary', onclick: goVerdict }, 'Дальше: заключение →');

        // Часть A: верификация или валидация
        el.appendChild(api.h('h3', null, 'A. Что это: верификация или валидация требования?'));
        var partA = api.h('div', { class: 't05-sub panel' });
        VV_ROWS.forEach(function (row, idx) {
          var fs = api.h('fieldset', { class: 't05-vv-row', style: { border: '1px solid var(--t05-line)' } },
            api.h('legend', { style: { fontWeight: '600', fontSize: '.9rem', padding: '0 4px' } }, 'A' + (idx + 1) + '. ' + row.text)
          );
          var radios = [];
          VV_OPTIONS.forEach(function (o) {
            var rid = 't05-vv-' + row.id + '-' + o.value;
            var rb = api.h('input', { type: 'radio', name: 't05-vv-' + row.id, id: rid, value: o.value, checked: state.methods.vv[idx] === o.value });
            radios.push(rb);
            rb.addEventListener('change', function () {
              if (!rb.checked) return;
              state.methods.vv[idx] = o.value;
              clearMethodsFb();
            });
            fs.appendChild(api.h('label', { class: 't05-radio', for: rid }, rb, api.h('span', null, o.label)));
          });
          var fb = api.h('div', { class: 't05-fb', 'aria-live': 'polite' });
          var entry = { kind: 'vv', idx: idx, row: row, node: fb, radios: radios };
          entry.paint = function (visible) {
            clearNode(fb); fb.className = 't05-fb';
            if (!visible) return;
            var ok = state.methods.vv[idx] === row.key;
            fb.className = 't05-fb ' + (ok ? 'is-ok' : 'is-bad');
            fb.appendChild(api.h('p', null, api.h('strong', null, ok ? '✓ Верно. ' : '✗ Неверно. '),
              (ok ? '' : 'Верно: ' + labelOf(VV_OPTIONS, row.key) + '. ') + row.why));
          };
          fbs.push(entry);
          if (state.methodsChecked) entry.paint(true);
          fs.appendChild(fb);
          partA.appendChild(fs);
        });
        el.appendChild(partA);

        // Часть B: дефект → метод
        el.appendChild(api.h('h3', null, 'B. Каким методом проверять дефект?'));
        var partB = api.h('div', { class: 't05-sub panel' });
        METHOD_ROWS.forEach(function (row, idx) {
          var sid = 't05-mm-' + row.id;
          var sel = api.h('select', { id: sid });
          sel.appendChild(api.h('option', { value: '' }, '— выберите метод —'));
          METHOD_OPTIONS.forEach(function (o) { sel.appendChild(api.h('option', { value: o.value }, o.label)); });
          sel.value = state.methods.match[idx] || '';
          var fb = api.h('div', { class: 't05-fb', 'aria-live': 'polite' });
          var entry = { kind: 'match', idx: idx, row: row, node: fb, select: sel };
          entry.paint = function (visible) {
            clearNode(fb); fb.className = 't05-fb';
            if (!visible) return;
            var ok = sel.value === row.key;
            fb.className = 't05-fb ' + (ok ? 'is-ok' : 'is-bad');
            fb.appendChild(api.h('p', null, api.h('strong', null, ok ? '✓ Верно. ' : '✗ Неверно. '),
              (ok ? '' : 'Верно: «' + labelOf(METHOD_OPTIONS, row.key) + '». ') + row.why));
          };
          fbs.push(entry);
          if (state.methodsChecked) entry.paint(true);
          sel.addEventListener('change', function () {
            state.methods.match[idx] = sel.value;
            clearMethodsFb();
          });
          partB.appendChild(api.h('div', { class: 't05-vv-row' },
            api.h('div', { class: 'field' }, api.h('label', { for: sid }, 'B' + (idx + 1) + '. ' + row.text), sel),
            fb
          ));
        });
        el.appendChild(partB);

        function clearMethodsFb() {
          state.methodsChecked = false;
          clearNotice();
          save();
          fbs.forEach(function (en) { en.paint(false); });
          paintSummary();
        }
        function paintSummary() {
          clearNode(summary);
          var ev = methodsEval(state);
          if (state.methodsChecked) {
            summary.className = 't05-step-summary ' + (ev.all ? 'ok-box' : 'error-box');
            summary.appendChild(api.h('p', null, (ev.all ? api.h('strong', null, '✓ Всё верно: ') : api.h('strong', null, '✗ Есть ошибки: ')),
              'верификация/валидация — ' + ev.vvCorrect + ' из 4; методы — ' + ev.matchCorrect + ' из 4.'));
            if (!ev.all) summary.appendChild(api.h('p', { class: 'small' }, 'Исправьте неверные ответы (✗) и проверьте снова.'));
          } else {
            summary.className = 't05-step-summary';
          }
          nextBtn.disabled = !(state.methodsChecked && ev.all);
        }
        el.appendChild(api.h('div', { class: 't05-actions' },
          api.h('button', { type: 'button', class: 'btn', onclick: function () {
            var miss = 0;
            for (var i = 0; i < 4; i++) { if (!state.methods.vv[i]) miss += 1; if (!state.methods.match[i]) miss += 1; }
            if (miss) {
              state.methodsChecked = false;
              setNotice('Заполните все ответы: без ответа осталось ' + miss + ' из 8.', 'error');
              save();
              api.setResult('Методы и V&V: осталось ' + miss + ' ответов без выбора.', 'error');
              renderAll('summary');
              return;
            }
            state.methodsChecked = true;
            clearNotice();
            save();
            var ev = methodsEval(state);
            api.setResult('Методы и V&V: верификация/валидация ' + ev.vvCorrect + ' из 4, методы ' + ev.matchCorrect + ' из 4.', ev.all ? 'ok' : 'error');
            renderAll('summary');
          } }, 'Проверить ответы'),
          nextBtn
        ));
        el.appendChild(summary);
        paintSummary();
        stageEl.appendChild(el);

        function goVerdict() {
          if (!(state.methodsChecked && methodsEval(state).all)) return;
          state.step = 'verdict';
          clearNotice();
          save();
          api.setResult('Методы и V&V приняты. Шаг 6: заключение ревьюера.', 'ok');
          renderAll('stage');
        }
      }

      /* ---------- Шаг 6: заключение ---------- */

      function renderVerdict() {
        var adv = state.level === 'advanced';
        var cards = reviewCardsFor(state.level);
        var el = api.h('div', { class: 't05-stage-inner' });
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Шаг 6. Заключение ревьюера'));
        el.appendChild(api.h('p', { class: 'muted' }, adv
          ? 'Отметьте все требования, которые можно передавать в разработку без правок (атрибуты можно дописать). Их ровно два; лишние отметки — ложные тревоги.'
          : 'Отметьте все рассмотренные требования, которые можно передавать в разработку без правок (атрибуты можно дописать).'));
        var notice = noticeNode('t05-step-notice');
        if (notice) el.appendChild(notice);

        var part = api.h('div', { class: 't05-sub panel' });
        part.appendChild(api.h('h3', null, 'Блокирующий набор: что можно передавать в разработку?'));
        var checksWrap = api.h('div', { class: 't05-checks' });
        cards.forEach(function (card) {
          var cid = 't05-v-acc-' + card.key.replace(/[^A-Za-z0-9]+/g, '');
          var cb = api.h('input', { type: 'checkbox', id: cid, value: card.key, checked: has(state.verdict.accepted, card.key) });
          cb.addEventListener('change', function () {
            state.verdict.accepted = toggle(state.verdict.accepted, card.key);
            state.verdictChecked = false;
            clearNotice();
            save();
            paintVerdictSummary();
          });
          checksWrap.appendChild(api.h('label', { class: 't05-check', for: cid }, cb, api.h('span', null, card.key + ' — ' + card.text[0].slice(0, 78) + (card.text[0].length > 78 ? '…' : ''))));
        });
        part.appendChild(checksWrap);
        var r07Id = 't05-v-r07';
        var r07Sel = api.h('select', { id: r07Id });
        r07Sel.appendChild(api.h('option', { value: '' }, '— выберите действие по R-07 —'));
        r07Sel.appendChild(api.h('option', { value: 'rewrite' }, 'Переписать в EPUB 3 и оставить'));
        r07Sel.appendChild(api.h('option', { value: 'delete' }, 'Удалить по CR-04 как устаревшее'));
        r07Sel.appendChild(api.h('option', { value: 'leave' }, 'Оставить как есть'));
        r07Sel.value = state.verdict.r07 || '';
        r07Sel.addEventListener('change', function () {
          state.verdict.r07 = r07Sel.value;
          state.verdictChecked = false;
          clearNotice();
          save();
          paintVerdictSummary();
        });
        part.appendChild(api.h('div', { class: 'field', style: { marginTop: '10px' } }, api.h('label', { for: r07Id }, 'R-07 «Экспорт в EPUB 2.0.1»: решение по журналу изменений'), r07Sel));
        el.appendChild(part);

        var summary = api.h('div', { class: 't05-step-summary', tabindex: '-1', 'aria-live': 'polite' });
        function paintVerdictSummary() {
          clearNode(summary);
          if (state.verdictChecked) {
            var ve = verdictEval(state);
            summary.className = 't05-step-summary ' + (ve.ok ? 'ok-box' : 'error-box');
            if (ve.ok) {
              summary.appendChild(api.h('p', null, api.h('strong', null, '✓ Заключение верное. '),
                'В разработку без правок: ' + ve.expected.join(', ') + ' (дописать атрибуты); R-07 удалить по CR-04. Остальные требования вернуть, исправить, удалить или решить с заказчиком.'));
            } else {
              summary.appendChild(api.h('p', null, api.h('strong', null, '✗ Заключение не принято. ')));
              if (!ve.acceptedOk) summary.appendChild(api.h('p', { class: 'small' }, 'Блокирующий набор неточен: отметьте ровно те требования, которые можно передавать в разработку (в ' + (state.level === 'advanced' ? 'продвинутом уровне их два' : 'базовом — одно') + '), без лишних и пропущенных.'));
              if (!ve.r07Ok) summary.appendChild(api.h('p', { class: 'small' }, 'R-07: устаревшее требование удаляют по CR-04, а не переписывают и не оставляют.'));
            }
          } else {
            summary.className = 't05-step-summary';
          }
        }
        el.appendChild(api.h('div', { class: 't05-actions' },
          api.h('button', { type: 'button', class: 'btn primary', onclick: checkVerdict }, 'Завершить ревизию')
        ));
        el.appendChild(summary);
        paintVerdictSummary();
        stageEl.appendChild(el);

        function checkVerdict() {
          if (!state.verdict.accepted.length) {
            state.verdictChecked = false;
            setNotice('Отметьте хотя бы одно требование, которое можно передавать в разработку, или убедитесь, что таких нет.', 'error');
            save();
            api.setResult('Заключение не проверено: не отмечен блокирующий набор.', 'error');
            renderAll('summary');
            return;
          }
          if (!state.verdict.r07) {
            state.verdictChecked = false;
            setNotice('Выберите решение по R-07: удалить, переписать или оставить.', 'error');
            save();
            api.setResult('Заключение не проверено: не выбрано решение по R-07.', 'error');
            renderAll('summary');
            return;
          }
          var ve = verdictEval(state);
          if (ve.ok) {
            state.verdictChecked = true;
            clearNotice();
            save();
            doCompleteReview();
            return;
          }
          state.verdictChecked = true;
          clearNotice();
          save();
          api.setResult('Заключение не принято: проверьте блокирующий набор и решение по R-07.', 'error');
          renderAll('summary');
        }
      }

      /* ---------- Итоговый экран ---------- */

      function renderFinal() {
        var comp = state.completion || {};
        var checks = comp.autoChecks || {};
        var el = api.h('div', { class: 't05-stage-inner' });
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Итог: ревизия спецификации завершена'));
        el.appendChild(api.h('div', { class: 'ok-box' },
          api.h('p', null, api.h('strong', null, '✓ ' + (comp.summary || 'Ревизия завершена.'))),
          comp.detail ? api.h('p', { class: 'small' }, comp.detail) : null
        ));
        el.appendChild(api.h('p', { class: 'small' },
          api.h('strong', null, 'Профиль: '), 'детерминированный балл ' + (checks.totalDeter || 0) + ' из ' + (checks.maxDeter || 0) + ' (' + (checks.percent || 0) + '%). Ложные тревоги: ' + ((checks.falseAlarms || []).join(', ') || 'нет') + '. Пропущенные дефекты: ' + ((checks.missedDefects || []).join(', ') || 'нет') + '. Подсказок: ' + (checks.hintsUsed || 0) + '.'
        ));

        var rows = (checks.cards || []).map(function (c) {
          return api.h('tr', null,
            api.h('th', { scope: 'row' }, c.id),
            api.h('td', null, (c.criteriaOk ? '✓ ' : '✗ ') + (c.levelOk ? 'уровень верно' : 'уровень неверно')),
            api.h('td', null, (c.rootExact ? '✓ ' : (c.acceptableRoot ? '~ ' : '✗ ')) + (c.root || '—')),
            api.h('td', null, c.falseAlarm ? 'ложная тревога' : (c.criteriaOk ? 'принято' : 'есть расхождения')),
            api.h('td', null, c.score + ' / ' + c.max)
          );
        });
        el.appendChild(api.h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Результаты по карточкам требований' },
          api.h('table', { class: 'dossier-table' },
            api.h('caption', null, 'Ревизия карточек: ' + (checks.cards || []).length),
            api.h('thead', null, api.h('tr', null,
              api.h('th', { scope: 'col' }, 'ID'), api.h('th', { scope: 'col' }, 'Уровень'), api.h('th', { scope: 'col' }, 'Корень'), api.h('th', { scope: 'col' }, 'Статус'), api.h('th', { scope: 'col' }, 'Балл')
            )),
            api.h('tbody', null, rows)
          )
        ));

        var pp = checks.passport || {};
        el.appendChild(api.h('div', { class: 't05-sub panel' },
          api.h('h3', null, 'Паспорт и рубрика'),
          api.h('p', { class: 'small' }, 'Паспорт ' + (pp.id || '—') + ': ' + (pp.passedFields || 0) + ' из ' + (pp.maxFields || 11) + ' детерминированных проверок; приоритет — ' + (pp.priority || '—') + '; источник — ' + (pp.source || '—') + '; метод — ' + (pp.method || '—') + '.'),
          api.h('p', { class: 'small' }, 'Рубрика самооценки (не входит в автоматический балл): ' + (pp.rubricTotal || 0) + ' из 8. Смысл переписанного текста и вопроса проверяет человек по рубрике; автомат оценивал только форму, стоп-слова и обязательные элементы.'),
          api.h('p', { class: 'small muted' }, 'Открытый вопрос заказчику из паспорта: «' + (pp.question || '—') + '»')
        ));

        el.appendChild(api.h('div', { class: 't05-sub panel' },
          api.h('h3', null, 'Верификация и валидация: главное'),
          api.h('p', { class: 'small' }, 'Верификация требований — «хорошо ли оформлено» (well-formed, по отдельности и как набор). Валидация — «нужно ли заказчику» (right system as intended by stakeholders). Валидация требований не требует выполнения кода; обе проверки идут на уровне требований, а не строго друг за другом.'),
          api.h('p', { class: 'small muted' }, 'Методы по ISO/IEC/IEEE 29148:2018: inspection, analysis, demonstration, test; для валидации — прототипы, сценарии, обсуждение с заказчиком. Ключи и золотые ответы открыты в исходнике: это формирующая самопроверка, не прокторинг.')
        ));
        el.appendChild(api.h('p', { class: 'small muted' }, 'Запись подготовлена для досье; проверьте ограничение вывода и решение в блоке ниже. Блок сохранения показывается сразу после завершения; после перезагрузки страницы для новой записи нажмите «Сбросить тренажёр».'));
        stageEl.appendChild(el);
      }

      renderAll('stage');
    }
    return mount;
  }

  /* ======================================================================
   * Тренажёр 2: t05-traffic-light — «Светофор ревьюера: 8 карточек»
   * ====================================================================== */

  var STYLE_TL = [
    '.t05-root{--t05-line:rgba(127,127,127,.4);--t05-soft:rgba(127,127,127,.09);--t05-accent:#2563eb;display:grid;gap:12px;width:100%;max-width:100%;min-width:0;line-height:1.45;overflow-wrap:anywhere}',
    '.t05-root *{box-sizing:border-box;min-width:0}',
    '.t05-root h2,.t05-root h3{line-height:1.25;margin:0 0 8px}',
    '.t05-root p{margin:0 0 8px}',
    '.t05-root p:last-child{margin-bottom:0}',
    '.t05-root blockquote{margin:8px 0 0;padding:6px 0 6px 12px;border-left:4px solid var(--t05-line);font-size:1rem}',
    '.t05-root .panel{border:1px solid var(--t05-line);border-radius:12px;padding:12px 14px}',
    '.t05-root .t05-topbar{display:flex;flex-wrap:wrap;gap:10px 16px;align-items:flex-end;justify-content:space-between}',
    '.t05-root .t05-topbar label{display:block;font-size:.85rem;font-weight:600;margin-bottom:2px}',
    '.t05-root select,.t05-root input[type="text"],.t05-root input[type="number"],.t05-root textarea{width:100%;max-width:100%;min-height:40px;padding:6px 8px;font:inherit;color:inherit;background:var(--t05-soft);border:1px solid var(--t05-line);border-radius:8px}',
    '.t05-root .t05-topbar select{width:auto;min-width:min(100%,280px)}',
    '.t05-root .btn{min-height:44px}',
    '.t05-root button{cursor:pointer}',
    '.t05-root button:disabled,.t05-root select:disabled{opacity:.62;cursor:not-allowed}',
    '.t05-root :focus-visible{outline:3px solid var(--t05-accent);outline-offset:2px}',
    '.t05-root .badge{display:inline-block;border:1px solid var(--t05-line);border-radius:999px;padding:1px 8px;font-size:.8rem;line-height:1.5;white-space:normal}',
    '.t05-root .ok-box,.t05-root .error-box,.t05-root .warn-box{padding:10px 12px;border:1px solid var(--t05-line);border-left-width:4px;border-radius:8px}',
    '.t05-root .muted{opacity:.8}',
    '.t05-root .small{font-size:.86rem}',
    '.t05-root .field{display:grid;gap:4px}',
    '.t05-root .field>label{font-size:.88rem;font-weight:600}',
    '.t05-root .t05-sub{border:1px solid var(--t05-line);border-radius:12px;padding:12px 14px;display:grid;gap:8px;margin:0 0 12px}',
    '.t05-root .t05-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin-top:10px}',
    '.t05-root .t05-choices{display:grid;gap:10px;grid-template-columns:repeat(2,minmax(0,1fr));margin-top:12px}',
    '.t05-root .t05-choices .btn{width:100%;min-height:54px;white-space:normal;font-weight:600}',
    '.t05-root .t05-fb{border:1px solid var(--t05-line);border-radius:8px;padding:10px 12px;font-size:.92rem}',
    '.t05-root .t05-fb:empty{padding:0;border:0}',
    '.t05-root .t05-fb.is-ok{border-left:4px solid currentColor}',
    '.t05-root .t05-fb.is-bad{border-left:4px solid currentColor}',
    '.t05-root .t05-fb ul{margin:4px 0 0;padding-left:20px}',
    '.t05-root .t05-details{border:1px dashed var(--t05-line);border-radius:10px;padding:8px 10px}',
    '.t05-root .t05-details>summary{cursor:pointer;font-weight:600}',
    '.t05-root .t05-details ul{margin:6px 0 0;padding-left:20px}',
    '.t05-root .t05-pre{white-space:pre-wrap;overflow-wrap:anywhere;background:var(--t05-soft);border:1px solid var(--t05-line);border-radius:8px;padding:8px 10px;font-size:.86rem;font-family:ui-monospace,SFMono-Regular,Consolas,monospace;max-width:100%}',
    '.t05-root .t05-table-scroll,.t05-root .table-scroll{overflow-x:auto;max-width:100%;-webkit-overflow-scrolling:touch}',
    '.t05-root .dossier-table{display:table;width:100%;border-collapse:collapse;font-size:.86rem}',
    '.t05-root .dossier-table th,.t05-root .dossier-table td{padding:5px 7px;border-bottom:1px solid var(--t05-line);text-align:left;vertical-align:top}',
    '.t05-root code{font-family:ui-monospace,SFMono-Regular,Consolas,monospace;font-size:.92em;overflow-wrap:anywhere}',
    '.t05-root .t05-progress{display:flex;flex-wrap:wrap;gap:6px;align-items:center;justify-content:space-between;margin-bottom:8px}',
    '@media (max-width:600px){.t05-root .t05-choices{grid-template-columns:minmax(0,1fr)}.t05-root .t05-actions .btn{flex:1 1 100%}.t05-root .t05-topbar select{min-width:0;width:100%}}',
    '@media (prefers-reduced-motion:reduce){.t05-root *{animation:none!important;transition:none!important;scroll-behavior:auto!important}}'
  ].join('\n');

  var TL_ROOT_OPTIONS = [
    { value: 'ambiguous', label: 'Неоднозначность / непроверяемость' },
    { value: 'incomplete', label: 'Неполнота (нет метрики/условий)' },
    { value: 'conflict_obsolete', label: 'Конфликт / устаревшее («зомби»)' },
    { value: 'implementation', label: 'Смешение уровней (диктует реализацию)' },
    { value: 'duplication', label: 'Дублирование' }
  ];
  var TL_CARDS = [
    {
      id: 'T-01', text: 'Строка, начинающаяся ровно с `# `, превращается в заголовок первого уровня; строка с пробелом перед `#` заголовком не считается.',
      decision: 'pass', roots: [],
      why: 'Это R1 и явная граница: строка ровно с `# ` → заголовок; пробел перед `#` не считается. Одно правило, проверяемо; два предложения не делают требование дефектным. Ловушка на перефлагивание.',
      ref: ''
    },
    {
      id: 'T-02', text: 'Документ делится на слайды по строке `---`; допускаются `---` и `----`.',
      decision: 'return', roots: ['conflict_obsolete'],
      why: 'Вторая часть противоречит формату: разделитель — ровно `---`, а `----` слайдом не является. Это конфликт, а не просто уточнение.',
      ref: 'Документ делится на слайды по строке ровно `---`; строка `----` разделителем не является.'
    },
    {
      id: 'T-03', text: 'Если `correctIndex` в блоке `quiz` вне диапазона `options`, сборка завершается ошибкой с номером строки открытия блока; частичный HTML не создаётся.',
      decision: 'pass', roots: [],
      why: 'Есть условие (correctIndex вне диапазона), поведение при ошибке (ошибка с номером строки открытия блока) и граница (частичный HTML не создаётся); соответствует TESTS. Годное требование.',
      ref: ''
    },
    {
      id: 'T-04', text: 'Сборщик должен работать быстро.',
      decision: 'return', roots: ['incomplete', 'ambiguous'],
      why: 'Нет метрики, условий (объём данных, окружение) и процентиля: «быстро» нельзя проверить замером. Корень — неполнота (допустимо также назвать неоднозначностью/непроверяемостью).',
      ref: 'При сборке конспекта из 30 слайдов (≤ 1 МБ) на ноутбуке кафедры (4 ядра, 8 ГБ, Chromium) p95 времени сборки — не более 1 с; 20 повторений. (Числа — пример после согласования с заказчиком.)'
    },
    {
      id: 'T-05', text: 'Приложение запускается командой `node server.js` и открывается на `http://127.0.0.1:3000`; после запуска работает без интернета.',
      decision: 'pass', roots: [],
      why: 'Проверяемо, соответствует README: запуск `node server.js`, локальный адрес http://127.0.0.1:3000, работа без интернета. Привязка к архитектуре здесь — согласованное ограничение продукта, а не дефект формулировки.',
      ref: ''
    },
    {
      id: 'T-06', text: 'Уведомление о приёме приходит пациенту заранее.',
      decision: 'return', roots: ['ambiguous', 'incomplete'],
      why: '«Заранее» не задаёт срок; не указаны канал и момент уведомления — требование нельзя проверить. Корень — неоднозначность (допустимо также назвать неполнотой).',
      ref: 'За 24 часа до приёма пациенту отправляется уведомление в личном кабинете и SMS; если до приёма менее 24 часов — уведомление отправляется сразу после записи. (Срок — пример после согласования с заказчиком.)'
    },
    {
      id: 'T-07', text: 'Экспорт в формате PDF доступен из меню «Файл». (В журнале изменений PDF-экспорт удалён в v1.0, требование осталось.)',
      decision: 'return', roots: ['conflict_obsolete'],
      why: '«Зомби»: PDF-экспорт удалён из журнала изменений в v1.0; требование устарело. Его удаляют, а не переписывают.',
      ref: 'Удалить требование по журналу изменений v1.0.'
    },
    {
      id: 'T-08', text: '`GET /api/draft` при отсутствии файла возвращает статус `missing`, при повреждённом файле — `corrupted`, при ошибке чтения — `error`.',
      decision: 'pass', roots: [],
      why: 'Три состояния одного контракта `GET /api/draft` (missing / corrupted / error); проверяемо, соответствует README/TESTS. Годное требование.',
      ref: ''
    }
  ];
  var TL_BASE_ORDER = [0, 3, 5, 1, 6, 2, 7, 4];

  function tlQueue(attempt) {
    var rot = ((Number(attempt) || 0) % 8 + 8) % 8;
    return TL_BASE_ORDER.slice(rot).concat(TL_BASE_ORDER.slice(0, rot));
  }
  function freshTl(level) {
    var lvl = level === 'advanced' ? 'advanced' : 'basic';
    return {
      v: 1, level: lvl, attempts: 0, queue: tlQueue(0), pos: 0, answers: [], feedback: null,
      stage: 'cards', passed: false, completed: false, completion: null
    };
  }
  function normalizeTl(raw) {
    if (!raw || typeof raw !== 'object') return freshTl('basic');
    var lvl = raw.level === 'advanced' ? 'advanced' : 'basic';
    var s = freshTl(lvl);
    s.attempts = Math.max(0, Number(raw.attempts) || 0);
    var qOk = Array.isArray(raw.queue) && raw.queue.length === 8;
    if (qOk) {
      var seen = {};
      for (var i = 0; i < 8; i++) {
        var v = raw.queue[i];
        if (!Number.isInteger(v) || v < 0 || v > 7 || seen[v]) { qOk = false; break; }
        seen[v] = true;
      }
    }
    s.queue = qOk ? raw.queue.slice() : tlQueue(s.attempts);
    s.pos = Math.min(8, Math.max(0, Number(raw.pos) || 0));
    s.answers = [];
    if (Array.isArray(raw.answers)) {
      raw.answers.slice(0, 8).forEach(function (a) {
        if (!a || typeof a !== 'object') return;
        s.answers.push({ card: Number(a.card), decision: a.decision === 'return' ? 'return' : (a.decision === 'pass' ? 'pass' : ''), root: str(a.root) });
      });
    }
    s.answers = s.answers.filter(function (a, idx) { return Number.isInteger(a.card) && a.card >= 0 && a.card < 8 && a.decision && a.card === s.queue[idx]; });
    var fb = raw.feedback && typeof raw.feedback === 'object' ? raw.feedback : null;
    var lastAns = s.answers.length ? s.answers[s.answers.length - 1] : null;
    var fbPending = Boolean(fb && lastAns && Number(raw.pos) === s.answers.length - 1 && Number(fb.card) === lastAns.card);
    if (fbPending) {
      var fbCard = TL_CARDS[lastAns.card];
      s.pos = s.answers.length - 1;
      s.feedback = {
        card: lastAns.card, decision: lastAns.decision, root: lastAns.root,
        correct: lastAns.decision === fbCard.decision,
        rootCorrect: fbCard.decision === 'return' && lastAns.decision === 'return' && fbCard.roots.indexOf(lastAns.root) !== -1
      };
    } else {
      s.feedback = null;
      s.pos = s.answers.length;
    }
    s.stage = raw.stage === 'summary' ? 'summary' : 'cards';
    if (s.pos >= 8 && !s.feedback) s.stage = 'summary';
    if (s.stage === 'cards' && s.answers.length >= 8 && !s.feedback) s.stage = 'summary';
    s.passed = Boolean(raw.passed);
    s.completed = Boolean(raw.completed) && raw.completion && typeof raw.completion === 'object';
    s.completion = s.completed ? JSON.parse(JSON.stringify(raw.completion)) : null;
    return s;
  }
  function tlStats(state) {
    var answers = state.answers || [];
    var correct = 0, falseAlarms = 0, missed = 0, rootCorrectOnDefects = 0, defectiveTotal = 0;
    var rows = [];
    answers.forEach(function (a) {
      var card = TL_CARDS[a.card];
      if (!card) return;
      var ok = a.decision === card.decision;
      if (ok) correct += 1;
      if (a.decision === 'return' && card.decision === 'pass') falseAlarms += 1;
      if (a.decision === 'pass' && card.decision === 'return') missed += 1;
      var rootOk = null;
      if (card.decision === 'return') {
        rootOk = a.decision === 'return' && card.roots.indexOf(a.root) !== -1;
      }
      rows.push({ card: card, decision: a.decision, root: a.root, correct: ok, rootOk: rootOk });
    });
    TL_CARDS.forEach(function (card, idx) {
      if (card.decision !== 'return') return;
      defectiveTotal += 1;
      var a = null;
      for (var i = 0; i < answers.length; i++) if (answers[i].card === idx) { a = answers[i]; break; }
      if (a && a.decision === 'return' && card.roots.indexOf(a.root) !== -1) rootCorrectOnDefects += 1;
    });
    var advanced = state.level === 'advanced';
    var thresholdOk = correct >= 7 && (!advanced || rootCorrectOnDefects >= 3);
    return {
      total: 8, answered: answers.length, correct: correct, falseAlarms: falseAlarms, missed: missed,
      rootCorrectOnDefects: rootCorrectOnDefects, defectiveTotal: defectiveTotal, advanced: advanced,
      thresholdOk: thresholdOk, rows: rows
    };
  }
  function buildTlCompletion(state, stats, hintsUsed) {
    var adv = state.level === 'advanced';
    var summary = 'Светофор ревьюера: верно ' + stats.correct + ' из 8, ложных тревог ' + stats.falseAlarms + ', пропущено дефектов ' + stats.missed + (adv ? ', корней верно ' + stats.rootCorrectOnDefects + ' из 4.' : '.');
    var detail = 'Уровень: ' + (adv ? 'продвинутый' : 'базовый') + '. Порог пройден: не менее 7/8 верных бинарных решений' + (adv ? ' и корень верно назван минимум у 3 из 4 возвращённых (дефектных) карточек.' : ' (в базовом уровне корни не спрашиваются).');
    var entry = {
      type: 'finding',
      method: 'review-triage',
      requirementOrRisk: {
        text: 'Триаж 8 требований движка курсов: верных бинарных решений ' + stats.correct + ' из 8; ложных тревог ' + stats.falseAlarms + ' (годные требования возвращены), пропущено дефектов ' + stats.missed + (adv ? '; корней верно ' + stats.rootCorrectOnDefects + ' из 4.' : '; корни в базовом уровне не выбирались.') + ' Дефектные карточки: T-02 (конфликт формата), T-04 (неполнота), T-06 (неоднозначность), T-07 («зомби»).',
        refs: ['T-01', 'T-02', 'T-03', 'T-04', 'T-05', 'T-06', 'T-07', 'T-08']
      },
      expected: 'Не менее 7 верных из 8 бинарных решений «пропустить / вернуть»' + (adv ? '; корень верно назван минимум у 3 из 4 возвращённых (дефектных) карточек.' : ' (базовый уровень: без корней).'),
      observed: 'Верно ' + stats.correct + ' из 8; ложных тревог ' + stats.falseAlarms + '; пропущенных дефектов ' + stats.missed + (adv ? '; корней верно ' + stats.rootCorrectOnDefects + ' из 4.' : '.'),
      conditions: {
        version: 'konspekt-app 1.0.0; тренажёр t05-traffic-light v1',
        env: 'браузер, офлайн; 8 учебных карточек; сверка 31.12.2026'
      },
      status: 'passed',
      decision: 'fix',
      limitation: 'Проверены только 8 учебных карточек и выбранные корни; это формирующая самопроверка с открытым ключом в исходнике, а не оценивание полного навыка ревью и не проверка реального ТЗ.',
      provenance: 'own'
    };
    var autoChecks = {
      level: state.level, attempt: state.attempts + 1, total: 8, correct: stats.correct,
      falseAlarms: stats.falseAlarms, missed: stats.missed,
      rootCorrectOnDefects: adv ? stats.rootCorrectOnDefects : null, rootThreshold: adv ? 3 : null,
      thresholdOk: stats.thresholdOk,
      answers: stats.rows.map(function (r) {
        return { id: r.card.id, decision: r.decision, root: adv ? r.root : null, correct: r.correct, rootCorrect: adv ? r.rootOk : null };
      }),
      hintsUsed: Number(hintsUsed) || 0
    };
    return { summary: summary, detail: detail, entry: entry, autoChecks: autoChecks };
  }

  function makeTrafficLightTrainer() {
    function mount(root, api) {
      var state = normalizeTl(api.loadState(null));
      var returnOpen = false;
      var rootChoice = '';
      var returnError = '';

      root.appendChild(api.h('style', { text: STYLE_TL }));
      var wrap = api.h('div', { class: 't05-root t05-tl' });
      var topBar = api.h('div', { class: 't05-topbar' });
      var stageEl = api.h('div', { class: 't05-stage' });
      wrap.appendChild(topBar);
      wrap.appendChild(stageEl);
      root.appendChild(wrap);

      function save() { api.saveState(state); }
      function adv() { return state.level === 'advanced'; }
      function focusStage() { focusEl(stageEl.querySelector('h2')); }
      function focusSel(sel) { focusEl(stageEl.querySelector(sel)); }

      function doCompleteTl(stats) {
        if (state.completed) return;
        var payload;
        try {
          payload = buildTlCompletion(state, stats, typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0);
          api.complete(payload);
        } catch (err) {
          api.setResult('Не удалось записать результат: ' + (err && err.message ? err.message : 'ошибка'), 'error');
          return;
        }
        state.completed = true;
        state.passed = true;
        state.completion = { summary: payload.summary, detail: payload.detail, autoChecks: payload.autoChecks };
        save();
        api.setResult('Критерий достигнут: ' + payload.summary + ' Запись подготовлена для досье.', 'ok');
        return true;
      }

      function renderTop() {
        clearNode(topBar);
        var sel = api.h('select', { id: 't05-tl-level', disabled: state.completed },
          api.h('option', { value: 'basic', selected: state.level === 'basic' }, 'Базовый: 8 карточек, только «пропустить / вернуть»'),
          api.h('option', { value: 'advanced', selected: state.level === 'advanced' }, 'Продвинутый: 8 карточек + корень минимум у 3 из 4 возвращённых')
        );
        sel.value = state.level;
        sel.addEventListener('change', function () {
          var next = sel.value === 'advanced' ? 'advanced' : 'basic';
          if (next === state.level) return;
          var hasWork = state.completed || state.answers.length > 0 || state.stage === 'summary' || state.attempts > 0 || (state.level === 'advanced' && state.pos > 0);
          if (hasWork && !window.confirm('Сменить уровень? Текущий прогресс этого тренажёра будет сброшен.')) {
            sel.value = state.level;
            return;
          }
          state = freshTl(next);
          returnOpen = false; rootChoice = ''; returnError = '';
          save();
          api.setResult('Выбран ' + (next === 'advanced' ? 'продвинутый' : 'базовый') + ' уровень. Прогресс сброшен.', 'info');
          renderAll('stage');
        });
        topBar.appendChild(api.h('div', null, api.h('label', { for: 't05-tl-level' }, 'Уровень сложности'), sel));
        var right = api.h('div', { class: 'small muted' },
          api.h('span', { class: 'badge' }, state.stage === 'summary' ? 'Итог попытки' : 'Карточка ' + Math.min(8, state.pos + 1) + ' из 8'),
          ' ',
          api.h('span', { class: 'badge' }, 'Порог: ≥ 7/8' + (adv() ? ' + корни ≥ 3/4' : '')),
          state.completed ? api.h('div', { class: 'small muted' }, 'Для новой попытки нажмите «Сбросить тренажёр» вверху.') : null
        );
        topBar.appendChild(right);
      }

      function renderAll(focusMode) {
        clearNode(stageEl);
        renderTop();
        if (state.stage === 'summary') renderSummary();
        else renderCard();
        if (focusMode === 'stage') focusStage();
        else if (focusMode === 'feedback') focusSel('.t05-fb');
        else if (focusMode === 'return') focusSel('#t05-tl-root');
      }

      function finalizeAttempt() {
        var stats = tlStats(state);
        state.passed = stats.thresholdOk;
        if (stats.thresholdOk) {
          returnOpen = false; rootChoice = ''; returnError = '';
          save();
          if (!state.completed) doCompleteTl(stats);
          return;
        }
        save();
        var why = 'Порог не достигнут: верных решений ' + stats.correct + ' из 8 (нужно ≥ 7)' +
          (adv() ? '; корней верно ' + stats.rootCorrectOnDefects + ' из 4 возвращённых дефектных карточек (нужно ≥ 3)' : '') + '.';
        api.setResult(why + ' Нажмите «Пройти ещё раз»: карточки перемешаются.', 'error');
      }

      function answerCard(decision, root) {
        var idx = state.queue[state.pos];
        var card = TL_CARDS[idx];
        if (!card) return;
        var rootVal = decision === 'return' && adv() ? str(root) : '';
        var correct = decision === card.decision;
        var rootCorrect = card.decision === 'return' && decision === 'return' && card.roots.indexOf(rootVal) !== -1;
        state.answers.push({ card: idx, decision: decision, root: rootVal });
        state.feedback = { card: idx, decision: decision, root: rootVal, correct: correct, rootCorrect: rootCorrect };
        save();
        returnOpen = false; returnError = '';
        if (correct) {
          api.setResult('Карточка ' + (state.pos + 1) + ': верно — ' + (decision === 'pass' ? 'пропустить' : 'вернуть с замечанием') + '.', 'ok');
        } else {
          api.setResult('Карточка ' + (state.pos + 1) + ': неверное решение — ' + (decision === 'pass' ? 'пропущен дефект.' : 'ложная тревога: годное требование возвращено.'), 'error');
        }
        renderAll('feedback');
      }

      function nextCard() {
        if (!state.feedback) return;
        state.feedback = null;
        state.pos += 1;
        returnOpen = false; rootChoice = ''; returnError = '';
        if (state.pos >= 8) {
          state.pos = 8;
          state.stage = 'summary';
          finalizeAttempt();
          renderAll();
          if (!state.completed) focusStage();
          return;
        }
        save();
        api.setResult('Карточка ' + (state.pos + 1) + ' из 8.', 'info');
        renderAll('stage');
      }

      function newAttempt() {
        state.attempts += 1;
        state.queue = tlQueue(state.attempts);
        state.pos = 0; state.answers = []; state.feedback = null;
        state.stage = 'cards'; state.passed = false; state.completed = false; state.completion = null;
        returnOpen = false; rootChoice = ''; returnError = '';
        save();
        api.setResult('Новая попытка: карточки перемешаны, порог тот же.', 'info');
        renderAll('stage');
      }

      function renderCard() {
        var el = api.h('div', { class: 't05-stage-inner' });
        var idx = state.queue[state.pos];
        var card = TL_CARDS[idx];
        if (!card) { renderSummary(); return; }

        var fb = state.feedback;
        var doneCount = state.answers.length;
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Светофор ревьюера: карточка ' + (state.pos + 1) + ' из 8'));
        el.appendChild(api.h('p', { class: 'small muted' }, 'Решается сразу: «Пропустить» — требование готово к разработке; «Вернуть с замечанием» — есть дефект, который нельзя игнорировать. Среди 8 карточек есть годные — не перефлагируйте. Правильных решений пока: ' + (doneCount ? tlStats(state).correct : 0) + ' из ' + doneCount + '.'));

        var cardBox = api.h('section', { class: 't05-sub panel', 'aria-labelledby': 't05-tl-card-title' });
        cardBox.appendChild(api.h('div', { class: 't05-card-head' },
          api.h('h3', { id: 't05-tl-card-title', style: { margin: '0' } }, 'Требование ' + card.id),
          api.h('span', { class: 'badge' }, 'решение ' + (state.pos + 1) + ' из 8')
        ));
        cardBox.appendChild(api.h('blockquote', null, card.text));

        if (!fb) {
          if (adv() && returnOpen) {
            var rid = 't05-tl-root';
            var rsel = api.h('select', { id: rid });
            rsel.appendChild(api.h('option', { value: '' }, '— выберите корневой дефект —'));
            TL_ROOT_OPTIONS.forEach(function (o) { rsel.appendChild(api.h('option', { value: o.value }, o.label)); });
            rsel.value = rootChoice || '';
            rsel.addEventListener('change', function () { rootChoice = rsel.value; returnError = ''; });
            var errBox = api.h('div', { class: 'error-box', role: 'alert' }, returnError || '');
            errBox.hidden = !returnError;
            cardBox.appendChild(api.h('div', { class: 'field', style: { marginTop: '12px' } },
              api.h('label', { for: rid }, 'Корневой дефект (почему возвращаем)'), rsel,
              api.h('span', { class: 'small muted' }, 'Корень — причина дефекта, а не симптом. После подтверждения решение изменить нельзя.')
            ));
            cardBox.appendChild(errBox);
            var confirmBtn = api.h('button', { type: 'button', class: 'btn primary', onclick: function () {
              if (!rootChoice) {
                returnError = 'Выберите корневой дефект: без него возврат не засчитывается.';
                errBox.textContent = returnError;
                errBox.hidden = false;
                api.setResult('Возврат не подтверждён: выберите корневой дефект.', 'error');
                focusEl(rsel);
                return;
              }
              answerCard('return', rootChoice);
            } }, 'Подтвердить возврат');
            var cancelBtn = api.h('button', { type: 'button', class: 'btn', onclick: function () { returnOpen = false; returnError = ''; rootChoice = ''; renderAll('stage'); } }, 'Отмена');
            cardBox.appendChild(api.h('div', { class: 't05-choices' }, confirmBtn, cancelBtn));
          } else {
            var passBtn = api.h('button', { type: 'button', class: 'btn primary', onclick: function () { answerCard('pass', ''); } }, 'Пропустить');
            var retBtn = api.h('button', { type: 'button', class: 'btn', onclick: function () {
              if (adv()) {
                returnOpen = true; returnError = ''; rootChoice = '';
                renderAll('return');
              } else {
                answerCard('return', '');
              }
            } }, 'Вернуть с замечанием');
            cardBox.appendChild(api.h('div', { class: 't05-choices' }, passBtn, retBtn));
          }
        } else {
          // Обратная связь по текущей карточке
          var correctDecisionLabel = card.decision === 'pass' ? 'Пропустить' : 'Вернуть с замечанием';
          var fbBox = api.h('div', { class: 't05-fb ' + (fb.correct ? 'is-ok ok-box' : 'is-bad error-box'), tabindex: '-1', role: 'status', 'aria-live': 'polite', style: { marginTop: '12px' } });
          if (fb.correct) {
            fbBox.appendChild(api.h('p', null, api.h('strong', null, '✓ Решение верное: ' + (card.decision === 'pass' ? 'Пропустить.' : 'Вернуть с замечанием.'))));
          } else {
            fbBox.appendChild(api.h('p', null, api.h('strong', null, '✗ Решение неверное. '),
              'Правильно: «' + correctDecisionLabel + '». ' + (fb.decision === 'return' ? 'Это ложная тревога: годное требование нельзя возвращать.' : 'Это пропущенный дефект: требование нельзя пропускать в разработку.')));
          }
          if (adv() && card.decision === 'return') {
            if (fb.decision === 'return') {
              fbBox.appendChild(api.h('p', null, api.h('strong', null, 'Корень: ' + (fb.rootCorrect ? '✓ ' : '✗ ')),
                'ваш — «' + (labelOf(TL_ROOT_OPTIONS, fb.root) || 'не выбран') + '»' + (fb.rootCorrect ? '.' : '; верно: ' + card.roots.map(function (r) { return labelOf(TL_ROOT_OPTIONS, r); }).join(' или ') + '.')));
            } else {
              fbBox.appendChild(api.h('p', null, api.h('strong', null, 'Корень: '), 'не указан, потому что дефект был пропущен. Верно: ' + card.roots.map(function (r) { return labelOf(TL_ROOT_OPTIONS, r); }).join(' или ') + '.'));
            }
          }
          fbBox.appendChild(api.h('p', { class: 'small' }, api.h('strong', null, 'Почему: '), card.why));
          if (card.ref) fbBox.appendChild(api.h('p', { class: 'small' }, api.h('strong', null, 'Эталонная формулировка / действие: '), card.ref));
          cardBox.appendChild(fbBox);
          var isLast = state.pos >= 7;
          cardBox.appendChild(api.h('div', { class: 't05-actions' },
            api.h('button', { type: 'button', class: 'btn primary', onclick: nextCard }, isLast ? 'Показать итог →' : 'Следующая карточка →')
          ));
        }
        el.appendChild(cardBox);

        var hint = api.h('details', { class: 't05-details' },
          api.h('summary', null, '5 стоп-сигналов (подсказка; открытие не штрафуется)'),
          api.h('ul', { class: 'small' },
            api.h('li', null, 'Нет числа или границы — «быстро», «заранее», «удобно».'),
            api.h('li', null, '«И» соединяет разные свойства — требование не атомарно.'),
            api.h('li', null, 'Противоречит другой части спецификации или формату.'),
            api.h('li', null, 'Описывает реализацию, а не потребность.'),
            api.h('li', null, 'Отменено журналом изменений, но осталось в документе («зомби»).')
          ),
          api.h('p', { class: 'small muted', html: 'Стоп-сигнал — повод проверить, а не автоматическое «вернуть»: годное требование может содержать два предложения или архитектурную привязку, если она согласована. Решение: <code>' + api.esc('Пропустить / Вернуть с замечанием') + '</code>.' })
        );
        el.appendChild(hint);
        el.appendChild(api.h('p', { class: 'small muted' }, adv()
          ? 'Продвинутый уровень: после «Вернуть» нужно выбрать корень. Для зачёта: точность ≥ 7/8 и верный корень минимум у 3 из 4 возвращённых (дефектных) карточек.'
          : 'Базовый уровень: только бинарное решение. Для зачёта: точность ≥ 7/8 (корни в базовом уровне не спрашиваются).'));
        stageEl.appendChild(el);
      }

      function renderSummary() {
        var el = api.h('div', { class: 't05-stage-inner' });
        var stats = tlStats(state);
        var advMode = adv();
        el.appendChild(api.h('h2', { tabindex: '-1' }, 'Итог: светофор ревьюера'));
        var passedNow = stats.thresholdOk && state.completed;
        if (passedNow) {
          el.appendChild(api.h('div', { class: 'ok-box' },
            api.h('p', null, api.h('strong', null, '✓ ' + ((state.completion && state.completion.summary) || 'Порог пройден.'))),
            api.h('p', { class: 'small' }, (state.completion && state.completion.detail) || '')
          ));
        } else {
          el.appendChild(api.h('div', { class: 'error-box' },
            api.h('p', null, api.h('strong', null, '✗ Порог не достигнут. '),
              'Верных бинарных решений: ' + stats.correct + ' из 8 (нужно ≥ 7)' + (advMode ? '; корней верно: ' + stats.rootCorrectOnDefects + ' из 4 возвращённых дефектных карточек (нужно ≥ 3).' : '. В базовом уровне корни не спрашиваются.'))
          ));
        }
        var grid = api.h('div', { class: 't05-grid grid-2' },
          api.h('div', { class: 't05-sub panel', style: { margin: '0' } },
            api.h('h3', null, 'Точность'),
            api.h('p', null, 'Верно: ' + stats.correct + ' из 8' + (stats.correct === 8 ? ' — идеально.' : (stats.correct >= 7 ? ' — порог пройден.' : ' — ниже порога 7/8.'))),
            api.h('p', { class: 'small' }, 'Ложные тревоги (годные возвращены): ' + stats.falseAlarms + '. Пропущенные дефекты: ' + stats.missed + '.')
          ),
          api.h('div', { class: 't05-sub panel', style: { margin: '0' } },
            api.h('h3', null, 'Корни дефектов'),
            api.h('p', null, advMode ? 'Верно у ' + stats.rootCorrectOnDefects + ' из ' + stats.defectiveTotal + ' возвращённых (дефектных) карточек (нужно ≥ 3).' : 'В базовом уровне корни не выбираются.'),
            api.h('p', { class: 'small muted' }, advMode ? 'Корень засчитывается, только если карточка возвращена и выбран один из допустимых корней.' : 'Продвинутый уровень добавляет выбор корня после «Вернуть».')
          )
        );
        el.appendChild(grid);

        var rows = stats.rows.map(function (r) {
          var verdict = r.correct ? '✓ верно' : '✗ ошибка';
          var rootText = '—';
          if (advMode) {
            if (r.card.decision === 'return') {
              if (r.decision !== 'return') rootText = 'пропущен';
              else rootText = (r.rootOk ? '✓ ' : '✗ ') + (labelOf(TL_ROOT_OPTIONS, r.root) || 'не выбран');
            } else if (r.decision === 'return') {
              rootText = 'не требовался (ложная тревога)';
            }
          }
          return api.h('tr', null,
            api.h('th', { scope: 'row' }, r.card.id),
            api.h('td', null, r.decision === 'pass' ? 'Пропустить' : 'Вернуть'),
            api.h('td', null, r.card.decision === 'pass' ? 'Пропустить' : 'Вернуть'),
            api.h('td', null, verdict),
            advMode ? api.h('td', null, rootText) : null
          );
        });
        el.appendChild(api.h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Разбор решений по карточкам' },
          api.h('table', { class: 'dossier-table' },
            api.h('caption', null, 'Разбор попытки: карточка → ваше решение → ключ'),
            api.h('thead', null, api.h('tr', null,
              api.h('th', { scope: 'col' }, 'Карточка'), api.h('th', { scope: 'col' }, 'Ваше решение'), api.h('th', { scope: 'col' }, 'Верно'), api.h('th', { scope: 'col' }, 'Итог'),
              advMode ? api.h('th', { scope: 'col' }, 'Корень') : null
            )),
            api.h('tbody', null, rows)
          )
        ));
        var wrong = stats.rows.filter(function (r) { return !r.correct; });
        if (wrong.length) {
          var list = api.h('ul', { class: 'small' });
          wrong.forEach(function (r) {
            list.appendChild(api.h('li', null, r.card.id + ': ' + (r.decision === 'pass' ? 'пропущен дефект' : 'ложная тревога') + ' — ' + r.card.why));
          });
          el.appendChild(api.h('div', { class: 't05-sub panel' }, api.h('h3', null, 'Где ошиблись'), list));
        }
        if (!state.completed) {
          el.appendChild(api.h('div', { class: 't05-actions' },
            api.h('button', { type: 'button', class: 'btn primary', onclick: newAttempt }, 'Пройти ещё раз')
          ));
          el.appendChild(api.h('p', { class: 'small muted' }, 'Новая попытка: тот же набор из 8 карточек, другой порядок; попытка №' + (state.attempts + 1) + ' будет записана в итог.'));
        } else {
          el.appendChild(api.h('p', { class: 'small muted' }, 'Запись подготовлена для досье; проверьте ограничение вывода и решение в блоке ниже. Блок сохранения показывается сразу после завершения; после перезагрузки страницы для новой записи нажмите «Сбросить тренажёр».'));
        }
        stageEl.appendChild(el);
      }

      if (state.stage === 'summary') {
        if (!state.completed && tlStats(state).thresholdOk && state.answers.length === 8) finalizeAttempt();
        renderAll();
        if (!state.completed) focusStage();
      } else {
        renderAll('stage');
      }
    }
    return mount;
  }

  /* ======================================================================
   * Регистрация занятия
   * ====================================================================== */

  Q.registerLesson({
    id: 't05',
    number: 5,
    slug: 't05',
    title: 'Качество требований: верификация и валидация',
    summary: 'Провести ревизию учебной спецификации движка курсов v0.9: отличить дефекты формулировки, набора и атрибутов, найти корневые дефекты, собрать паспорт требования и выбрать методы верификации и валидации по ISO/IEC/IEEE 29148:2018.',
    minutes: 80,
    source: LESSON_SOURCE,
    trainers: [
      {
        id: 't05-reviewer',
        kind: 'flagship',
        minutes: 12,
        title: 'Ревизор спецификации: движок курсов',
        goal: 'Отличить дефект формулировки от дефекта набора и недостающего атрибута, назвать корневой дефект, собрать паспорт требования с числом, веткой ошибки и источником из реестра, выбрать методы верификации и валидации по ISO/IEC/IEEE 29148:2018 и не перефлагировать годные требования.',
        keywords: 'качество требований, ревизия, спецификация, верификация, валидация, ISO/IEC/IEEE 29148:2018, корневой дефект, симптом, атрибуты, паспорт требования, конфликт, зомби-требование, дублирование, методы проверки, движок курсов',
        context: [
          'Сквозной продукт — «движок курсов» konspekt-app 1.0.0: Markdown-конспект превращается в автономную HTML-презентацию; есть локальный сервер и режим GitHub Pages. Спецификация v0.9 — учебный документ из 9 карточек (R-01…R-10, где R-04/R-05 — конфликтная пара).',
          'На уровне требований по ISO/IEC/IEEE 29148:2018: верификация — подтверждение, что требования (по отдельности и как набор) хорошо оформлены (well-formed); валидация — подтверждение, что они определяют нужную систему, как задумано стейкхолдерами. Валидация требований не требует выполнения кода; обе проверки идут на каждом уровне.',
          'Ключи и золотые ответы открыты в исходнике: это формирующая самопроверка, а не прокторинг. Смысл свободного текста проверяется по рубрике и на защите, не по ключевым словам.'
        ],
        theory: [
          { title: 'Индивидуальное требование (29148:2018, 5.2.5)', text: 'Necessary, Appropriate, Unambiguous, Complete, Singular, Feasible, Verifiable, Correct, Conforming. Приоритет (Stakeholder Priority, 5.2.8) — атрибут, а не критерий качества.' },
          { title: 'Набор требований (5.2.6)', text: 'Complete, Consistent, Feasible, Comprehensible, Able to be validated. Непротиворечивость, пропуски, конфликты, дублирование и «зомби» — дефекты набора.' },
          { title: 'Корень vs симптом', text: '«Нетестируемо» и «неоднозначно» часто симптомы. Корень R-02 — неполнота (нет измеримых критериев); R-06 — дублирование + конфликт; R-07 — устаревшее («зомби»); R-08 — смешение уровней + неполнота.' },
          { title: 'Методы', text: 'Верификация и валидация требований: ревью, инспекция, чек-листы, прототипы, сценарии, обсуждение с заказчиком, анализ. Методы проверки по 29148: inspection, analysis, demonstration, test.' }
        ],
        hints: [
          'Спросите себя: дефект внутри одной формулировки, между требованиями в наборе или чего-то не хватает как атрибута (приоритет, источник, версия, метод)?',
          'Корень — причина, по которой требование нельзя принимать. «Нетестируемо» часто симптом; для R-06 и R-08 в ключе есть составные корни.',
          'R-01 и R-10 — годные требования: отсутствие приоритета, источника и метода не делает формулировку дефектной. R-07 — «зомби», его удаляют по CR-04.'
        ],
        source: 'Занятие-05.md §6.1; сверка 31.12.2026',
        modelNote: 'Учебная спецификация v0.9 и реестр SRC-1…SRC-6; ключи встроены в страницу. Свободный текст паспорта проверяется только по форме и стоп-словам; смысл — по рубрике самооценки/преподавателем.',
        mount: makeReviewTrainer()
      },
      {
        id: 't05-traffic-light',
        kind: 'short',
        minutes: 6,
        title: 'Светофор ревьюера: 8 карточек',
        goal: 'Быстро принимать бинарное решение «пропустить / вернуть с замечанием» на 8 требованиях (4 годных, 4 с дефектами), не перефлагировать хорошие требования и в продвинутом уровне называть корень минимум у 3 из 4 возвращённых (дефектных) карточек.',
        keywords: 'ревью, триаж, пропустить, вернуть, ложные тревоги, пропущенные дефекты, корень дефекта, зомби-требование, неоднозначность, неполнота, конфликт, светофор',
        context: [
          'Вы — ревьюер чек-листа релиза 1.0 движка курсов. 8 требований взяты из разных разделов учебной спецификации; 4 из них годные, 4 — с дефектами.',
          'Факты для карточек: R1 (заголовок — строка ровно с `# `), формат quiz (correctIndex — целое в диапазоне options; ошибка с номером строки), запуск `node server.js` на 127.0.0.1:3000 и работа без интернета, статусы `GET /api/draft` (missing / corrupted / error), отмена EPUB (CR-04) и удаление PDF-экспорта в v1.0.'
        ],
        theory: [
          { title: 'Правило', text: '«Пропустить» — требование готово к разработке; «Вернуть с замечанием» — есть дефект, который нельзя игнорировать. Среди карточек есть годные: ложная тревога так же плоха, как пропущенный дефект.' },
          { title: '5 стоп-сигналов', text: 'Нет числа/границы; «и» между разными свойствами; противоречит другой части; описывает реализацию; отменено, но не удалено. Стоп-сигнал — повод проверить, а не автоматический возврат.' },
          { title: 'Корни (продвинутый)', text: 'Неоднозначность/непроверяемость; неполнота; конфликт/устаревшее; смешение уровней; дублирование. Для T-04 допустимы неполнота или неоднозначность, для T-06 — неоднозначность или неполнота.' }
        ],
        hints: [
          'Сначала проверьте, есть ли в требовании наблюдаемое условие, число/граница и поведение при ошибке.',
          'Годное требование может состоять из двух предложений (T-01) или содержать согласованную архитектурную привязку (T-05).',
          'В продвинутом уровне корень засчитывается только у возвращённой дефектной карточки; для T-04 и T-06 допустимы два корня из пяти.'
        ],
        source: 'Занятие-05.md §6.2; сверка 31.12.2026',
        modelNote: 'Учебные карточки, ключи встроены в страницу; проверка детерминированная. Это формирующая самопроверка: ключи видны в исходнике.',
        mount: makeTrafficLightTrainer()
      }
    ]
  });
})();
