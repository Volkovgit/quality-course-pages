/* Тренажёры занятия 13 «Доступность и пользовательское качество» (план А 2027).
 * Классический скрипт: без сети, без eval/new Function, без внешних зависимостей.
 * Подключается после core.js и dossier-core.js. */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function addStyle(root, id, css) {
    var style = document.createElement('style');
    style.id = id;
    style.textContent = css;
    root.appendChild(style);
    return style;
  }

  function makeEyeIcon() {
    var NS = 'http://www.w3.org/2000/svg';
    var svg = document.createElementNS(NS, 'svg');
    svg.setAttribute('aria-hidden', 'true');
    svg.setAttribute('focusable', 'false');
    svg.setAttribute('viewBox', '0 0 24 24');
    svg.setAttribute('width', '22');
    svg.setAttribute('height', '22');
    var path = document.createElementNS(NS, 'path');
    path.setAttribute('d', 'M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12z');
    path.setAttribute('fill', 'none');
    path.setAttribute('stroke', 'currentColor');
    path.setAttribute('stroke-width', '2');
    path.setAttribute('stroke-linejoin', 'round');
    svg.appendChild(path);
    var circle = document.createElementNS(NS, 'circle');
    circle.setAttribute('cx', '12');
    circle.setAttribute('cy', '12');
    circle.setAttribute('r', '2.5');
    circle.setAttribute('fill', 'currentColor');
    svg.appendChild(circle);
    return svg;
  }

  /* =====================================================================
   *  Общие данные занятия
   * ===================================================================== */

  var LEVEL_LABEL = { base: 'базовый', adv: 'усложнённый' };

  /* =====================================================================
   *  t13-keyboard-probe — учебный стенд «Редактор конспекта»
   * ===================================================================== */

  var DEFAULT_BLOCKS = ['Введение', 'Пример', 'Вывод'];
  var BLOCK_TYPES = ['Введение', 'Пример', 'Вывод', 'Цитата', 'Вопрос'];

  var CRIT_LIST = [
    ['2.1.1', '2.1.1 Keyboard — A'],
    ['2.1.2', '2.1.2 No Keyboard Trap — A'],
    ['2.1.4', '2.1.4 Character Key Shortcuts — A'],
    ['2.4.3', '2.4.3 Focus Order — A'],
    ['2.4.7', '2.4.7 Focus Visible — AA'],
    ['2.4.11', '2.4.11 Focus Not Obscured (Minimum) — AA'],
    ['2.5.5', '2.5.5 Target Size (Enhanced) — AAA (не AA)'],
    ['2.5.8', '2.5.8 Target Size (Minimum) — AA'],
    ['4.1.2', '4.1.2 Name, Role, Value — A']
  ];
  var CRIT_MAP = {};
  CRIT_LIST.forEach(function (item) { CRIT_MAP[item[0]] = item[1]; });

  /* Кандидаты в находки. real: true — настоящий заложенный дефект стенда;
   * accepted — принимаемые коды WCAG (основной + совместимый); false — дистрактор. */
  var ROWS = [
    {
      key: 'focus', levels: ['base', 'adv'], real: true, accepted: ['2.4.7'],
      text: 'Ссылка «Справка»: при фокусе с клавиатуры не появляется видимой рамки, тени или другого индикатора фокуса.'
    },
    {
      key: 'target', levels: ['base', 'adv'], real: true, accepted: ['2.5.8'],
      text: 'Кнопки ↑ и ↓ в «Порядке блоков»: каждая 20×20 CSS px, зазор между соседними кнопками 2 px.'
    },
    {
      key: 'name', levels: ['base', 'adv'], real: true, accepted: ['4.1.2'],
      text: 'Кнопка «Предпросмотр» содержит только SVG-иконку глаза: текста, aria-label и title нет.'
    },
    {
      key: 'clickdiv', levels: ['base', 'adv'], real: true, accepted: ['2.1.1', '4.1.2'],
      text: 'Плитка «＋ Добавить блок „Пример“» сделана как div с обработчиком click: в неё нельзя попасть Tab и активировать с клавиатуры (мышью работает).'
    },
    {
      key: 'order', levels: ['adv'], real: true, accepted: ['2.4.3'],
      text: 'Порядок фокуса: после поля «Конспект» Tab переводит на ссылку «Справка» (она ниже), и только затем — на поле «Тема» (оно выше).'
    },
    {
      key: 'shortcut', levels: ['adv'], real: true, accepted: ['2.1.4'],
      text: 'Клавиша «o» (и «щ») открывает обзор стенда, когда фокус на любой кнопке или ссылке внутри стенда; отключить или переназначить шорткат нельзя.'
    },
    {
      key: 'obscured', levels: ['adv'], real: true, accepted: ['2.4.11'],
      text: 'Кнопка «Скачать HTML» внизу окна стенда: при фокусе с клавиатуры её перекрывает нижняя панель «Черновик сохранён» (перекрытие больше 50%).'
    },
    {
      key: 'size44', levels: ['base', 'adv'], real: false,
      text: 'Кнопки «Опубликовать» и «Скачать HTML» имеют высоту 42 px — это меньше 44 px, значит нарушение AA по размеру цели.'
    },
    {
      key: 'arrowsname', levels: ['base', 'adv'], real: false,
      text: 'У кнопок ↑ и ↓ нет видимой текстовой подписи, только стрелки, — значит у них нет доступного имени.'
    },
    {
      key: 'previewsize', levels: ['adv'], real: false,
      text: 'Кнопка «Предпросмотр» с иконкой глаза меньше 24×24 px — типичное нарушение размера цели.'
    },
    {
      key: 'trapped', levels: ['adv'], real: false,
      text: 'Из стенда нельзя выйти: Tab и Esc запирают фокус внутри — это ловушка 2.1.2 No Keyboard Trap.'
    }
  ];

  var DEBRIEF = {
    focus: {
      short: 'Ссылка «Справка» — невидимый фокус',
      element: 'Ссылка «Справка»',
      criterion: '2.4.7 Focus Visible',
      level: 'AA (не новый в 2.2)',
      evidence: 'В фокусе вычисленные outline-style: none, box-shadow: none, фон не меняется.',
      fix: 'Вернуть видимый индикатор :focus-visible (рамка 3 px, контраст ≥ 3:1 к фону).'
    },
    target: {
      short: 'Кнопки ↑/↓ 20×20 — малая цель',
      element: 'Кнопки ↑ и ↓ в «Порядке блоков»',
      criterion: '2.5.8 Target Size (Minimum)',
      level: 'AA (новый в 2.2)',
      evidence: 'getBoundingClientRect: 20×20 CSS px, зазор 2 px; 24-px окружности, центрированные на целях, пересекаются (исключение Spacing не выполнено).',
      fix: 'Увеличить цели до 24×24 CSS px или разнести так, чтобы 24-px окружности не пересекались.'
    },
    name: {
      short: 'Кнопка «Предпросмотр» — пустое имя',
      element: 'Кнопка-иконка «Предпросмотр»',
      criterion: '4.1.2 Name, Role, Value',
      level: 'A',
      evidence: 'Внутри только SVG с aria-hidden="true"; текста, aria-label и title нет — доступное имя пустое.',
      fix: 'Добавить aria-label="Предпросмотр" (или видимую текстовую подпись).'
    },
    clickdiv: {
      short: 'Плитка «Добавить блок» — кликабельный div',
      element: 'Плитка «＋ Добавить блок „Пример“»',
      criterion: '2.1.1 Keyboard',
      level: 'A',
      evidence: 'div без tabindex, role и обработчика клавиатуры: Tab пропускает, Enter/Space не работают; click мышью срабатывает. Дополнительно применим 4.1.2 (нет роли и состояния) — оба кода принимаются.',
      fix: 'Заменить на <button type="button">: появится и роль, и клавиатурная активация.'
    },
    order: {
      short: 'Порядок фокуса: Справка раньше Темы',
      element: 'Порядок «Конспект → Справка → Тема»',
      criterion: '2.4.3 Focus Order',
      level: 'A',
      evidence: 'CSS order: визуально «Тема» выше «Справки», а DOM и Tab — «Справка» раньше «Темы» (y-координаты в инструменте «Порядок фокуса»).',
      fix: 'Убрать перестановку CSS order: DOM-порядок «Конспект → Тема → Справка» совпадёт с визуальным.'
    },
    shortcut: {
      short: 'Клавиша «o»/«щ» без отключения',
      element: 'Однобуквенный шорткат «o»/«щ»',
      criterion: '2.1.4 Character Key Shortcuts',
      level: 'A',
      evidence: 'keydown на стенде открывает обзор с любой кнопки или ссылки внутри стенда; отключения и переназначения нет, на своём компоненте шорткат не ограничен.',
      fix: 'Ограничить шорткат фокусом на кнопке «Обзор» или добавить отключение/переназначение.'
    },
    obscured: {
      short: '«Скачать HTML» перекрыта панелью',
      element: 'Кнопка «Скачать HTML» и нижняя панель',
      criterion: '2.4.11 Focus Not Obscured (Minimum)',
      level: 'AA (новый в 2.2)',
      evidence: 'При фокусе кнопка прокручивается к низу окна стенда и перекрывается панелью высотой 72 px (перекрытие 100% площади кнопки; инструмент «Перекрытие фокуса»).',
      fix: 'Убрать перекрытие: scroll-padding-bottom и отступ снизу под панель либо панель в потоке, а не поверх содержимого.'
    },
    size44: {
      why: 'не дефект для AA: 2.5.8 требует минимум 24×24 CSS px, а 44×44 — уровень AAA (2.5.5 Target Size (Enhanced)). Кнопки высотой 42 px проходят 2.5.8 с запасом.'
    },
    arrowsname: {
      why: 'не дефект: у кнопок ↑/↓ задан aria-label («Переместить блок … вверх/вниз»), доступное имя есть — это показывает инструмент «Доступные имена».'
    },
    previewsize: {
      why: 'не дефект: кнопка «Предпросмотр» — 44×44 px (видно в «Измерить цели»). У неё другой дефект — пустое доступное имя (4.1.2), а не размер.'
    },
    trapped: {
      why: 'не дефект: ловушки нет. Tab свободно выходит из стенда в панель наблюдения, Esc и «Сбросить фокус» возвращают фокус на панель управления. 2.1.2 в этом стенде не проверяется.'
    }
  };

  var BOUND_OPTIONS = [
    { key: 'trap', correct: true, text: '2.1.2 No Keyboard Trap: в стенде нет ловушки, поэтому критерий не проверяется.' },
    { key: 'contrast', correct: true, text: '1.4.3 Contrast (Minimum) и 1.4.11 Non-text Contrast по порогам.' },
    { key: 'sr', correct: true, text: 'Реальные объявления скринридера, мобильные жесты и масштабирование 200%.' },
    { key: 'keyboard', correct: false, text: 'Достижимость кнопки «Опубликовать» и ссылки «Справка» с клавиатуры.' },
    { key: 'target', correct: false, text: 'Размер целей по 2.5.8 (кнопки ↑/↓).' }
  ];

  /* Порядок показа кандидатов: настоящие дефекты перемешаны с дистракторами,
   * чтобы «первые N строк — реальные» не читалось как подсказка. */
  var ROWS_BY_KEY = {};
  ROWS.forEach(function (row) { ROWS_BY_KEY[row.key] = row; });
  var ROW_ORDER = {
    base: ['focus', 'size44', 'target', 'name', 'arrowsname', 'clickdiv'],
    adv: ['focus', 'order', 'size44', 'name', 'shortcut', 'arrowsname', 'target', 'trapped', 'clickdiv', 'previewsize', 'obscured']
  };

  function rowsFor(level) {
    return ROW_ORDER[level].map(function (key) { return ROWS_BY_KEY[key]; });
  }

  function defaultAnswers(level) {
    var out = {};
    rowsFor(level).forEach(function (row) { out[row.key] = { checked: false, crit: '' }; });
    return out;
  }

  function defaultStand() {
    return { conspect: '', topic: '', blocks: DEFAULT_BLOCKS.slice(), preview: false, helpOpen: false };
  }

  function defaultProbeState() {
    return {
      v: 1,
      level: 'base',
      answers: { base: defaultAnswers('base'), adv: defaultAnswers('adv') },
      bounds: { base: {}, adv: {} },
      visited: { base: [], adv: [] },
      passed: { base: false, adv: false },
      recorded: { base: false, adv: false },
      attempts: { base: 0, adv: 0 },
      stand: { base: defaultStand(), adv: defaultStand() }
    };
  }

  function normProbeState(raw) {
    var s = defaultProbeState();
    if (!raw || typeof raw !== 'object') return s;
    if (raw.level === 'base' || raw.level === 'adv') s.level = raw.level;
    ['base', 'adv'].forEach(function (lv) {
      var ra = raw.answers && raw.answers[lv] && typeof raw.answers[lv] === 'object' ? raw.answers[lv] : {};
      rowsFor(lv).forEach(function (row) {
        var r = ra[row.key];
        if (r && typeof r === 'object') {
          s.answers[lv][row.key] = {
            checked: Boolean(r.checked),
            crit: typeof r.crit === 'string' && CRIT_MAP[r.crit] ? r.crit : ''
          };
        }
      });
      var rb = raw.bounds && raw.bounds[lv] && typeof raw.bounds[lv] === 'object' ? raw.bounds[lv] : {};
      BOUND_OPTIONS.forEach(function (opt) { s.bounds[lv][opt.key] = Boolean(rb[opt.key]); });
      var rv = raw.visited && Array.isArray(raw.visited[lv]) ? raw.visited[lv] : [];
      s.visited[lv] = rv.filter(function (x) { return typeof x === 'string'; }).slice(0, 40);
      s.passed[lv] = Boolean(raw.passed && raw.passed[lv]);
      s.recorded[lv] = Boolean(raw.recorded && raw.recorded[lv]);
      s.attempts[lv] = raw.attempts && typeof raw.attempts[lv] === 'number' && raw.attempts[lv] >= 0 ? Math.floor(raw.attempts[lv]) : 0;
      var rs = raw.stand && raw.stand[lv] && typeof raw.stand[lv] === 'object' ? raw.stand[lv] : null;
      if (rs) {
        var blocks = Array.isArray(rs.blocks) ? rs.blocks.filter(function (b) { return BLOCK_TYPES.indexOf(b) !== -1; }).slice(0, 6) : [];
        s.stand[lv] = {
          conspect: typeof rs.conspect === 'string' ? rs.conspect.slice(0, 1200) : '',
          topic: typeof rs.topic === 'string' ? rs.topic.slice(0, 120) : '',
          blocks: blocks.length ? blocks : DEFAULT_BLOCKS.slice(),
          preview: Boolean(rs.preview),
          helpOpen: Boolean(rs.helpOpen)
        };
      }
    });
    return s;
  }

  var PROBE_CSS = [
    '.t13-wrap { display: flex; flex-direction: column; gap: 14px; min-width: 0; }',
    '.t13-wrap > * { min-width: 0; }',
    '.t13-wrap h2, .t13-wrap h3, .t13-wrap h4 { margin: 0; }',
    '.t13-wrap p { margin: 0; }',
    '.t13-wrap .t13-title { margin: 0; font-size: 1.12rem; line-height: 1.3; }',
    '.t13-wrap .t13-sub { margin: 0; color: var(--text-soft); }',
    '.t13-levels { display: flex; flex-wrap: wrap; gap: 2px 18px; margin: 0; padding: 8px 12px 6px; border: 1px solid var(--border); border-radius: 10px; min-width: 0; }',
    '.t13-levels legend { padding: 0 6px; font-weight: 700; font-size: 0.92rem; }',
    '.t13-level-opt { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; cursor: pointer; }',
    '.t13-level-opt input { margin: 0; }',
    '.t13-toolbar { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; }',
    '.t13-toolbar .t13-title { flex: 1 1 220px; }',
    '.t13-toolbar-actions { display: flex; flex-wrap: wrap; gap: 8px; }',
    '.t13-stand { display: flex; flex-direction: column; gap: 8px; min-width: 0; }',
    '.t13-stand-viewport { position: relative; border: 1px solid var(--border-strong); border-radius: 10px; background: #ffffff; overflow: hidden; }',
    '.t13-stand-scroll { max-height: 380px; overflow-y: auto; overflow-x: hidden; padding: 14px 14px 0; }',
    '.t13-stand--base .t13-stand-scroll { padding-bottom: 104px; scroll-padding-bottom: 104px; }',
    '.t13-stand--adv .t13-stand-scroll { padding-bottom: 0; scroll-padding-bottom: 0; }',
    '.t13-stand-sink { position: absolute; left: 0; right: 0; bottom: 0; height: 72px; z-index: 3; display: flex; align-items: center; justify-content: center; padding: 8px 12px; background: #1c2a3d; color: #ffffff; font-weight: 700; font-size: 0.95rem; line-height: 1.3; text-align: center; pointer-events: none; }',
    '.t13-stand-top { display: flex; flex-direction: column; gap: 10px; }',
    '.t13-stand-top > .t13-f-conspect { order: 1; }',
    '.t13-stand-top > .t13-f-help { order: 2; }',
    '.t13-stand-top > .t13-f-topic { order: 3; }',
    '.t13-stand--adv .t13-stand-top > .t13-f-conspect { order: 1; }',
    '.t13-stand--adv .t13-stand-top > .t13-f-topic { order: 2; }',
    '.t13-stand--adv .t13-stand-top > .t13-f-help { order: 3; }',
    '.t13-stand :focus-visible { outline: 3px solid #0b3bb3; outline-offset: 2px; }',
    '.t13-stand a.t13-nofocus:focus, .t13-stand a.t13-nofocus:focus-visible { outline: none; box-shadow: none; background: transparent; }',
    '.t13-help-row { display: flex; flex-wrap: wrap; align-items: baseline; gap: 4px 14px; }',
    '.t13-wrap .t13-help-text { flex: 1 1 220px; margin: 0; }',
    '.t13-stand textarea { min-height: 86px; resize: vertical; }',
    '.t13-blocks { margin-top: 14px; }',
    '.t13-blocks-head { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 6px; margin-bottom: 6px; }',
    '.t13-block-list { list-style: none; margin: 0; padding: 0; display: flex; flex-direction: column; gap: 2px; }',
    '.t13-block-row { display: flex; align-items: center; justify-content: space-between; gap: 8px; min-height: 20px; margin: 0; padding: 0; }',
    '.t13-block-title { font-size: 0.92rem; font-weight: 600; line-height: 20px; }',
    '.t13-block-title::before { content: "≡ "; color: #5a6b80; font-weight: 700; }',
    '.t13-move-group { display: inline-flex; gap: 2px; flex: 0 0 auto; }',
    '.t13-stand .t13-icon-btn { width: 20px; height: 20px; min-height: 20px; padding: 0; display: inline-flex; align-items: center; justify-content: center; border: 1px solid #6f7f94; border-radius: 6px; background: #ffffff; color: #16202b; font-size: 12px; line-height: 1; font-weight: 700; }',
    '.t13-stand .t13-icon-btn:hover { background: #eef2f8; }',
    '.t13-add-row { display: flex; flex-wrap: wrap; align-items: center; justify-content: space-between; gap: 8px; margin-top: 10px; }',
    '.t13-click-defect { display: inline-flex; align-items: center; min-height: 40px; padding: 8px 12px; border: 1px dashed #6f7f94; border-radius: 8px; background: #f1f4f9; color: #16202b; font-size: 0.9rem; font-weight: 600; cursor: pointer; -webkit-user-select: none; user-select: none; }',
    '.t13-click-defect:hover { background: #e3e9f2; }',
    '.t13-stand .t13-preview-btn { width: 44px; height: 44px; min-height: 44px; padding: 0; display: inline-flex; align-items: center; justify-content: center; flex: 0 0 auto; }',
    '.t13-preview-box { margin-top: 10px; padding: 8px 10px; border: 1px solid var(--border); border-radius: 8px; background: #f7f9fc; font-size: 0.88rem; color: #2b3644; overflow-wrap: anywhere; }',
    '.t13-stand-actions { display: flex; flex-wrap: nowrap; gap: 10px; margin-top: 12px; }',
    '.t13-stand-actions .t13-action-btn { flex: 0 1 auto; }',
    '.t13-stand-status { margin: 0; min-height: 22px; font-size: 0.9rem; color: #2b3644; overflow-wrap: anywhere; }',
    '.t13-stand-status:empty { display: none; }',
    '.t13-overview { padding: 10px 12px; border: 1px solid var(--accent-border); border-radius: 10px; background: var(--accent-soft); }',
    '.t13-overview h4 { margin: 0 0 4px; font-size: 1rem; }',
    '.t13-overview h4:focus { outline: none; }',
    '.t13-overview p { margin: 0 0 8px; }',
    '.t13-wrap .t13-shortcut-hint, .t13-wrap .t13-probe-msg { margin: 0; }',
    '.t13-stand--measure .t13-icon-btn, .t13-stand--measure .t13-preview-btn, .t13-stand--measure .t13-action-btn { position: relative; overflow: visible; }',
    '.t13-stand--measure [data-size-tag]::after { content: attr(data-size-tag); position: absolute; left: 50%; top: calc(100% + 3px); transform: translateX(-50%); z-index: 8; padding: 1px 4px; border-radius: 4px; background: #7a2e00; color: #ffffff; font-size: 10px; font-weight: 700; line-height: 1.3; letter-spacing: 0; white-space: nowrap; pointer-events: none; }',
    '.t13-stand--measure .t13-icon-btn[data-size-tag]::after { left: auto; right: calc(100% + 5px); top: 50%; transform: translateY(-50%); }',
    '.t13-stand--measure .t13-action-btn[data-size-tag]::after { top: auto; bottom: calc(100% + 3px); }',
    '.t13-tools .button-row { gap: 8px; }',
    '.t13-wrap .t13-tool-output { margin: 0; overflow-wrap: anywhere; }',
    '.t13-wrap .t13-journal { margin: 6px 0 0; overflow-wrap: anywhere; }',
    '.t13-cands { display: flex; flex-direction: column; gap: 10px; margin-top: 10px; }',
    '.t13-cand { display: flex; flex-direction: column; gap: 8px; padding: 12px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); }',
    '.t13-cand--ok { border-color: var(--ok-border); background: var(--ok-bg); }',
    '.t13-cand--bad { border-color: var(--err-border); background: #fff7f5; }',
    '.t13-cand-check { display: flex; align-items: flex-start; gap: 10px; cursor: pointer; font-weight: 500; line-height: 1.45; }',
    '.t13-cand-check input[type="checkbox"] { margin-top: 3px; }',
    '.t13-cand-field select { width: 100%; max-width: 440px; }',
    '.t13-wrap .t13-row-status { margin: 0; font-size: 0.9rem; font-weight: 700; }',
    '.t13-row-status:empty { display: none; }',
    '.t13-bounds { margin: 12px 0 0; padding: 10px 12px; border: 1px solid var(--border); border-radius: 10px; min-width: 0; }',
    '.t13-bounds legend { padding: 0 6px; font-weight: 700; font-size: 0.95rem; }',
    '.t13-bound-opt { display: flex; align-items: flex-start; gap: 10px; padding: 6px 0; cursor: pointer; line-height: 1.45; }',
    '.t13-bound-opt input[type="checkbox"] { margin-top: 3px; }',
    '.t13-actions-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }',
    '.t13-feedback { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }',
    '.t13-feedback:empty { display: none; }',
    '.t13-feedback > * { margin: 0; }',
    '.t13-debrief { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }',
    '.t13-debrief:empty { display: none; }',
    '.t13-debrief h4 { margin: 0; }',
    '.t13-wrap .t13-debrief-table { min-width: 760px; }',
    '.t13-debrief-list { margin: 0; padding-left: 20px; }',
    '@media (max-width: 560px) {',
    '  .t13-toolbar { align-items: flex-start; }',
    '  .t13-stand-actions { gap: 8px; }',
    '  .t13-stand-actions .t13-action-btn { flex: 1 1 0; padding-left: 8px; padding-right: 8px; }',
    '}'
  ].join('\n');

  function mountProbe(root, api) {
    var h = api.h;
    addStyle(root, 't13-style-probe', PROBE_CSS);
    var wrap = h('div', { class: 't13-wrap' });
    root.appendChild(wrap);

    var state = normProbeState(api.loadState(null));
    function save() { api.saveState(state); }

    var els = null;
    var overviewOrigin = null;
    var rulerOn = false;
    var rowEls = {};
    var levelInputs = {};
    var TOOL_DEFAULT = 'Инструменты читают реальный DOM текущего стенда. Нажмите кнопку, чтобы получить измерения: это наблюдения, а не готовые диагнозы.';

    /* ---------- Вступление и уровень ---------- */
    function levelOption(val, labelText) {
      var input = h('input', { type: 'radio', name: 't13-probe-level', value: val, checked: state.level === val });
      input.addEventListener('change', function () {
        if (!input.checked || state.level === val) return;
        state.level = val;
        save();
        api.setResult('');
        rebuildStand();
        renderCandidates();
        renderBounds();
        clearNode(feedbackEl);
        clearNode(debriefEl);
        if (state.passed[state.level]) {
          renderDebrief();
        }
        setToolText('Уровень изменён: инструменты измеряют новый стенд.');
      });
      levelInputs[val] = input;
      return h('label', { class: 't13-level-opt' }, input, h('span', null, labelText));
    }

    var levelsBox = h('fieldset', { class: 't13-levels' },
      h('legend', null, 'Уровень сложности'),
      levelOption('base', 'Базовый — 4 дефекта'),
      levelOption('adv', 'Усложнённый — 7 дефектов')
    );

    var intro = h('section', { class: 'panel' },
      h('p', { class: 'eyebrow' }, 'Флагман · клавиатурная проба · ≈ 13 мин'),
      h('h2', { class: 't13-title' }, 'Редактор «Конспекта»: найдите дефекты доступности'),
      h('p', { class: 't13-sub' }, 'Пройдите стенд только клавиатурой (Tab, Shift+Tab, Enter, Space, Esc), затем отметьте реальные дефекты и сопоставьте каждый с критерием WCAG 2.2 AA.'),
      h('div', { class: 'warn-box' },
        h('p', null, h('strong', null, 'Это учебный стенд с намеренными дефектами. '),
          'В интерфейсе специально заложены нарушения доступности — в том числе кликабельный div вне Tab-порядка и кнопка без доступного имени. Настоящих ловушек фокуса нет: Tab всегда выходит из стенда, Esc и кнопка «Сбросить фокус» возвращают фокус на панель управления, «Сбросить тренажёр» перемонтирует занятие. Мышь в стенде работает, но цель пробы — клавиатура.')
      ),
      levelsBox,
      h('details', null,
        h('summary', null, 'Как проходить (30 секунд)'),
        h('ol', null,
          h('li', null, 'Пройдите стенд по Tab и Shift+Tab: поля, ссылка «Справка», кнопки ↑/↓, иконка предпросмотра, «Опубликовать», «Скачать HTML».'),
          h('li', null, 'Пробуйте действия: Enter/Space на кнопках, ввод темы и конспекта; на усложнённом уровне — клавиша «o».'),
          h('li', null, 'Пользуйтесь инструментами наблюдения: размеры целей, порядок фокуса, доступные имена, перекрытие фокуса.'),
          h('li', null, 'Отметьте только реальные дефекты, выберите каждому критерий WCAG 2.2 AA, ответьте на вопрос о границах и нажмите «Проверить находки».'),
          h('li', null, 'Ложные срабатывания (несуществующие дефекты) штрауются и блокируют зачёт.')
        )
      )
    );

    /* ---------- Панель стенда ---------- */
    var resetFocusBtn = h('button', { type: 'button', class: 'btn small-btn', id: 't13-reset-focus' }, 'Сбросить фокус (Esc)');
    var resetStandBtn = h('button', { type: 'button', class: 'btn small-btn', id: 't13-reset-stand' }, 'Сбросить стенд');
    var probeMsg = h('p', { class: 'small muted t13-probe-msg', id: 't13-probe-msg', role: 'status', 'aria-live': 'polite' },
      'Esc в любой момент возвращает фокус на «Сбросить фокус».');
    var standHost = h('div', { class: 't13-stand-host' });
    var standPanel = h('section', { class: 'panel', 'aria-labelledby': 't13-stand-title' },
      h('div', { class: 't13-toolbar' },
        h('h3', { class: 't13-title', id: 't13-stand-title', tabindex: '-1' }, 'Стенд «Редактор конспекта · черновик»'),
        h('div', { class: 't13-toolbar-actions' }, resetFocusBtn, resetStandBtn)
      ),
      probeMsg,
      standHost
    );

    /* ---------- Наблюдение и измерения ---------- */
    var toolOutput = h('div', { class: 'info-box t13-tool-output', id: 't13-tool-output', role: 'status', 'aria-live': 'polite' }, TOOL_DEFAULT);
    var journalEl = h('p', { class: 't13-journal small', id: 't13-journal' }, 'Пока пусто. Пройдите стенд клавишей Tab.');
    var rulerBtn = h('button', { type: 'button', class: 'btn small-btn', id: 't13-tool-ruler' }, 'Измерить цели (px)');
    var orderBtn = h('button', { type: 'button', class: 'btn small-btn', id: 't13-tool-order' }, 'Порядок фокуса');
    var namesBtn = h('button', { type: 'button', class: 'btn small-btn', id: 't13-tool-names' }, 'Доступные имена');
    var overlapBtn = h('button', { type: 'button', class: 'btn small-btn', id: 't13-tool-overlap' }, 'Перекрытие фокуса');
    var toolsPanel = h('section', { class: 'panel t13-tools' },
      h('h3', { class: 't13-title' }, 'Наблюдение и измерения'),
      h('p', { class: 'small muted' }, 'Инструменты читают реальный DOM стенда: размеры целей, порядок фокуса, доступные имена, перекрытие. Это измерения, а не готовые диагнозы.'),
      h('div', { class: 'button-row' }, rulerBtn, orderBtn, namesBtn, overlapBtn),
      toolOutput,
      h('details', null,
        h('summary', null, 'Журнал фокуса (что вы посетили)'),
        journalEl
      )
    );

    /* ---------- Разметка находок ---------- */
    var candBox = h('div', { class: 't13-cands', id: 't13-cands' });
    var boundsBox = h('fieldset', { class: 't13-bounds', id: 't13-bounds' });
    var checkBtn = h('button', { type: 'button', class: 'btn primary', id: 't13-check' }, 'Проверить находки');
    var clearBtn = h('button', { type: 'button', class: 'btn', id: 't13-clear-answers' }, 'Очистить отметки');
    var feedbackEl = h('div', { class: 't13-feedback', id: 't13-feedback', role: 'status', 'aria-live': 'polite' });
    var debriefEl = h('div', { class: 't13-debrief', id: 't13-debrief' });
    var inspector = h('section', { class: 'panel t13-inspector' },
      h('h3', { class: 't13-title' }, 'Разметка находок'),
      h('p', { class: 'small muted' }, 'Отметьте только реальные дефекты текущего уровня и выберите каждому критерий WCAG 2.2 AA. Строки без отметки считаются наблюдениями без дефекта.'),
      candBox,
      boundsBox,
      h('div', { class: 't13-actions-row' }, checkBtn, clearBtn),
      feedbackEl,
      debriefEl
    );

    wrap.appendChild(intro);
    wrap.appendChild(standPanel);
    wrap.appendChild(toolsPanel);
    wrap.appendChild(inspector);

    function setToolText(text) {
      toolOutput.textContent = text;
    }

    function updateJournal() {
      var vis = state.visited[state.level];
      journalEl.textContent = vis.length ? vis.join(' → ') : 'Пока пусто. Пройдите стенд клавишей Tab.';
    }

    function setProbeMsg(text) {
      probeMsg.textContent = text;
    }

    function setResult(kind, title, items) {
      clearNode(feedbackEl);
      var box = h('div', { class: kind === 'ok' ? 'ok-box' : 'error-box' },
        h('p', null, h('strong', null, title)),
        items && items.length ? h('ul', null, items.map(function (t) { return h('li', null, t); })) : null
      );
      feedbackEl.appendChild(box);
    }

    /* ---------- Сборка стенда ---------- */
    function rebuildStand() {
      rulerOn = false;
      overviewOrigin = null;
      clearNode(standHost);
      els = buildStand();
      standHost.appendChild(els.root);
      updateJournal();
      setToolText(TOOL_DEFAULT);
      Object.keys(levelInputs).forEach(function (k) { levelInputs[k].checked = state.level === k; });
    }

    function buildStand() {
      var level = state.level;
      var adv = level === 'adv';
      var st = state.stand[level];

      var standEl = h('section', {
        class: 't13-stand t13-stand--' + level,
        id: 't13-stand',
        'aria-label': 'Учебный стенд «Редактор конспекта», ' + LEVEL_LABEL[level] + ' уровень',
        'data-t13-level': level
      });

      var overview = null;
      var overviewTitle = null;
      var ovClose = null;
      if (adv) {
        overviewTitle = h('h4', { id: 't13-overview-title', tabindex: '-1' }, 'Обзор стенда');
        ovClose = h('button', { type: 'button', class: 'btn small-btn', id: 't13-overview-close', 'data-t13-name': 'Закрыть обзор' }, 'Закрыть обзор');
        ovClose.addEventListener('click', function () { closeOverview(true); });
        overview = h('div', { class: 't13-overview', id: 't13-overview', hidden: true, 'data-t13-defect': 'shortcut' },
          overviewTitle,
          h('p', { class: 'small' }, 'Разделы: Конспект · Тема · Справка · Порядок блоков · Предпросмотр · Опубликовать · Скачать HTML. Обзор открыт клавишей «o»; Esc или «Закрыть обзор» вернут фокус.'),
          ovClose
        );
        standEl.appendChild(overview);
        standEl.appendChild(h('p', { class: 'small muted t13-shortcut-hint', id: 't13-shortcut-hint' },
          'Подсказка: клавиша «o» (или «щ») открывает обзор, когда фокус находится в стенде. Отключить её нельзя.'));
      }

      /* Верхняя форма: DOM-порядок Конспект → Справка → Тема.
       * В усложнённом уровне CSS order меняет визуальный порядок на Конспект → Тема → Справка. */
      var conspectInput = h('textarea', {
        id: 't13-conspect', rows: '3', maxlength: '1200', 'data-t13-name': 'Конспект',
        placeholder: '# Тема\nТекст слайда\n---\n# Второй слайд'
      }, st.conspect);
      var conspectField = h('div', { class: 'field t13-f-conspect' },
        h('label', { for: 't13-conspect' }, 'Конспект (Markdown)'),
        conspectInput
      );

      var helpLink = h('a', {
        id: 't13-help-link', href: '#t13-help-text', class: 't13-nofocus',
        'data-t13-defect': 'focus', 'data-t13-name': 'Справка',
        'aria-controls': 't13-help-text', 'aria-expanded': st.helpOpen ? 'true' : 'false'
      }, 'Справка');
      var helpText = h('p', { id: 't13-help-text', class: 'small muted t13-help-text', hidden: !st.helpOpen },
        'Справка: введите конспект в формате «# Тема», разделяйте слайды строкой ---. Черновик сохраняется автоматически (учебный стенд).');
      helpLink.addEventListener('click', function (event) {
        event.preventDefault();
        st.helpOpen = !st.helpOpen;
        helpText.hidden = !st.helpOpen;
        helpLink.setAttribute('aria-expanded', st.helpOpen ? 'true' : 'false');
        save();
      });
      var helpRow = h('div', { class: 't13-f-help t13-help-row' }, helpLink, helpText);

      var topicInput = h('input', {
        id: 't13-topic', type: 'text', maxlength: '120', autocomplete: 'off',
        'data-t13-name': 'Тема', value: st.topic
      });
      var topicField = h('div', { class: 'field t13-f-topic' },
        h('label', { for: 't13-topic' }, 'Тема'),
        topicInput
      );
      var top = h('div', { class: 't13-stand-top' }, conspectField, helpRow, topicField);
      if (adv) {
        helpRow.setAttribute('data-t13-defect', 'order');
        topicField.setAttribute('data-t13-defect', 'order');
      }

      /* Блоки и кнопки ↑/↓ (20×20, зазор 2 px) */
      var blockListEl = h('ul', { class: 't13-block-list', id: 't13-block-list' });
      var blocksSection = h('div', { class: 't13-blocks' },
        h('div', { class: 't13-blocks-head' }, h('strong', null, 'Порядок блоков')),
        blockListEl
      );

      var previewBox = h('div', { class: 't13-preview-box', id: 't13-preview-box', hidden: !st.preview });

      var previewBtn = h('button', {
        type: 'button', class: 't13-preview-btn', id: 't13-preview-btn',
        'data-t13-defect': 'name', 'data-t13-name': 'Предпросмотр', 'data-measure': 'target'
      });
      previewBtn.appendChild(makeEyeIcon());

      /* Кликабельный div — намеренный дефект 2.1.1 внутри стенда; вне Tab-порядка. */
      var addTile = h('div', {
        class: 't13-click-defect', id: 't13-add-example',
        'data-t13-defect': 'click-div'
      }, '＋ Добавить блок «Пример»');
      addTile.addEventListener('click', addExample);

      var addRow = h('div', { class: 't13-add-row' }, addTile, previewBtn);
      blocksSection.appendChild(addRow);

      var publishBtn = h('button', {
        type: 'button', class: 't13-action-btn', id: 't13-publish',
        'data-t13-name': 'Опубликовать', 'data-measure': 'target'
      }, 'Опубликовать');
      var downloadBtn = h('button', {
        type: 'button', class: 't13-action-btn', id: 't13-download',
        'data-t13-name': 'Скачать HTML', 'data-measure': 'target'
      }, 'Скачать HTML');
      if (adv) downloadBtn.setAttribute('data-t13-defect', 'obscured');
      var actionsRow = h('div', { class: 't13-stand-actions' }, publishBtn, downloadBtn);

      var scroll = h('div', { class: 't13-stand-scroll', id: 't13-stand-scroll' }, top, blocksSection, previewBox, actionsRow);
      var sink = h('div', { class: 't13-stand-sink', id: 't13-stand-sink', 'aria-hidden': 'true' }, 'Черновик сохранён · сборка занимает ~1 с');
      var viewport = h('div', { class: 't13-stand-viewport' }, scroll, sink);
      var standStatus = h('p', { class: 't13-stand-status', id: 't13-stand-status', role: 'status', 'aria-live': 'polite' });
      standEl.appendChild(viewport);
      standEl.appendChild(standStatus);

      function setStatus(text) { standStatus.textContent = text; }

      function updatePreview() {
        var tp = (st.topic || '').trim();
        previewBox.textContent = 'Предпросмотр: тема «' + (tp || 'не указана') + '» · блоков: ' + st.blocks.length +
          ' · символов в конспекте: ' + (st.conspect || '').length + '.';
      }

      function paintBlocks(focusId) {
        clearNode(blockListEl);
        st.blocks.forEach(function (title, idx) {
          var upBtn = h('button', {
            type: 'button', class: 't13-icon-btn', id: 't13-up-' + idx,
            'aria-label': 'Переместить блок «' + title + '» вверх',
            'data-t13-name': '↑ «' + title + '»', 'data-t13-defect': 'target', 'data-measure': 'arrow'
          }, '↑');
          var downBtn = h('button', {
            type: 'button', class: 't13-icon-btn', id: 't13-down-' + idx,
            'aria-label': 'Переместить блок «' + title + '» вниз',
            'data-t13-name': '↓ «' + title + '»', 'data-t13-defect': 'target', 'data-measure': 'arrow'
          }, '↓');
          upBtn.addEventListener('click', function () { moveBlock(idx, -1); });
          downBtn.addEventListener('click', function () { moveBlock(idx, 1); });
          var row = h('li', { class: 't13-block-row' },
            h('span', { class: 't13-block-title' }, title),
            h('span', { class: 't13-move-group' }, upBtn, downBtn)
          );
          blockListEl.appendChild(row);
        });
        if (focusId) {
          var target = blockListEl.querySelector('#' + focusId);
          if (target) {
            try { target.focus(); } catch (err) { /* без фокуса */ }
          }
        }
      }

      function moveBlock(idx, delta) {
        var next = idx + delta;
        if (next < 0 || next >= st.blocks.length) {
          setStatus(delta < 0 ? 'Блок уже первый.' : 'Блок уже последний.');
          return;
        }
        var moved = st.blocks[idx];
        st.blocks[idx] = st.blocks[next];
        st.blocks[next] = moved;
        save();
        paintBlocks('t13-' + (delta < 0 ? 'up' : 'down') + '-' + next);
        updatePreview();
        setStatus('Блок «' + moved + '» перемещён ' + (delta < 0 ? 'выше' : 'ниже') + ' (позиция ' + (next + 1) + ' из ' + st.blocks.length + ').');
      }

      function addExample() {
        if (st.blocks.length >= 6) {
          setStatus('Достигнут предел блоков (6) — учебное ограничение.');
          return;
        }
        st.blocks.push('Пример');
        save();
        paintBlocks();
        updatePreview();
        setStatus('Блок «Пример» добавлен (всего блоков: ' + st.blocks.length + ').');
      }

      function onPublish() {
        var topic = (st.topic || '').trim();
        var conspect = (st.conspect || '').trim();
        if (!topic) {
          topicInput.setAttribute('aria-invalid', 'true');
          setStatus('Не указана тема: заполните поле «Тема» и повторите.');
          topicInput.focus();
          return;
        }
        topicInput.removeAttribute('aria-invalid');
        if (!conspect) {
          setStatus('Конспект пуст: введите хотя бы одну строку.');
          conspectInput.focus();
          return;
        }
        var slides = conspect.split(/\r?\n/).filter(function (line) { return line.trim() === '---'; }).length + 1;
        setStatus('Опубликовано (учебно): тема «' + topic + '», блоков: ' + st.blocks.length + ', слайдов по разделителям: ' + slides + '.');
      }

      function onDownload() {
        setStatus('Файл presentation.html сформирован (учебно, без скачивания). Блоков: ' + st.blocks.length + '.');
      }

      publishBtn.addEventListener('click', onPublish);
      downloadBtn.addEventListener('click', onDownload);
      previewBtn.addEventListener('click', function () {
        st.preview = !st.preview;
        save();
        previewBox.hidden = !st.preview;
        updatePreview();
        setStatus(st.preview ? 'Предпросмотр включён (текст в блоке под кнопками).' : 'Предпросмотр выключен.');
      });
      conspectInput.addEventListener('input', function () {
        st.conspect = conspectInput.value;
        save();
        updatePreview();
      });
      topicInput.addEventListener('input', function () {
        st.topic = topicInput.value;
        save();
        updatePreview();
      });

      if (adv) {
        standEl.addEventListener('keydown', function (event) {
          if (event.ctrlKey || event.altKey || event.metaKey) return;
          var t = event.target;
          var tag = t && t.tagName ? t.tagName : '';
          if (tag === 'TEXTAREA' || tag === 'INPUT' || tag === 'SELECT' || (t && t.isContentEditable)) return;
          var k = event.key;
          if (k !== 'o' && k !== 'O' && k !== 'щ' && k !== 'Щ') return;
          if (!overview || !overview.hidden) return;
          event.preventDefault();
          openOverview(t);
        });
      }

      paintBlocks();
      updatePreview();

      return {
        root: standEl, scroll: scroll, sink: sink, helpLink: helpLink, below: null,
        topicInput: topicInput, conspectInput: conspectInput, blockListEl: blockListEl,
        previewBtn: previewBtn, previewBox: previewBox, publishBtn: publishBtn, downloadBtn: downloadBtn,
        overview: overview, overviewTitle: overviewTitle, ovClose: ovClose, setStatus: setStatus
      };
    }

    /* ---------- Обзор и безопасный выход ---------- */
    function openOverview(origin) {
      if (!els || !els.overview || !els.overview.hidden) return;
      overviewOrigin = origin || document.activeElement;
      els.overview.hidden = false;
      try { els.overviewTitle.focus(); } catch (err) { /* без фокуса */ }
      setProbeMsg('Обзор открыт клавишей «o». Esc или «Закрыть обзор» вернут фокус; Tab идёт дальше по стенду.');
    }

    function closeOverview(restoreFocus) {
      if (!els || !els.overview || els.overview.hidden) return;
      els.overview.hidden = true;
      var origin = overviewOrigin;
      overviewOrigin = null;
      if (restoreFocus) {
        if (origin && origin !== document.body && document.contains(origin) && typeof origin.focus === 'function') {
          try { origin.focus(); } catch (err) { /* без фокуса */ }
        } else {
          try { resetFocusBtn.focus(); } catch (err2) { /* без фокуса */ }
        }
      }
    }

    resetFocusBtn.addEventListener('click', function () {
      closeOverview(false);
      try { resetFocusBtn.focus(); } catch (err) { /* без фокуса */ }
      setProbeMsg('Фокус на панели управления стендом. Tab — к стенду, Shift+Tab — назад.');
    });

    resetStandBtn.addEventListener('click', function () {
      state.stand[state.level] = defaultStand();
      state.visited[state.level] = [];
      save();
      rebuildStand();
      setProbeMsg('Стенд сброшен: поля пусты, блоки в исходном порядке, журнал фокуса очищен. Отметки находок сохранены.');
    });

    wrap.addEventListener('keydown', function (event) {
      if (event.key !== 'Escape' && event.key !== 'Esc') return;
      if (els && els.overview && !els.overview.hidden) {
        event.preventDefault();
        closeOverview(true);
        setProbeMsg('Обзор закрыт по Esc, фокус возвращён на исходный элемент стенда.');
        return;
      }
      if (els && els.root.contains(document.activeElement)) {
        event.preventDefault();
        try { resetFocusBtn.focus(); } catch (err) { /* без фокуса */ }
        setProbeMsg('Esc: фокус сброшен на панель управления стендом. Tab продолжит путь по странице.');
      }
    });

    wrap.addEventListener('focusin', function (event) {
      if (!els || !els.root.contains(event.target)) return;
      var t = event.target;
      var name = t.getAttribute && t.getAttribute('data-t13-name');
      if (!name && t.closest) {
        var host = t.closest('[data-t13-name]');
        if (host) name = host.getAttribute('data-t13-name');
      }
      if (!name) return;
      var vis = state.visited[state.level];
      if (vis.indexOf(name) === -1) {
        vis.push(name);
        if (vis.length > 40) vis.shift();
        save();
        updateJournal();
      }
    });

    /* ---------- Инструменты наблюдения ---------- */
    function accessibleName(el) {
      var labelledby = el.getAttribute('aria-labelledby');
      if (labelledby) {
        var parts = labelledby.split(/\s+/).map(function (id) {
          var n = document.getElementById(id);
          return n ? (n.textContent || '').trim() : '';
        }).filter(Boolean);
        if (parts.length) return parts.join(' ');
      }
      var label = el.getAttribute('aria-label');
      if (label && label.trim()) return label.trim();
      if (el.id) {
        var lbl = wrap.querySelector('label[for="' + el.id + '"]');
        if (lbl) {
          var lt = (lbl.textContent || '').replace(/\s+/g, ' ').trim();
          if (lt) return lt;
        }
      }
      var txt = (el.textContent || '').replace(/\s+/g, ' ').trim();
      if (txt) return txt;
      var title = el.getAttribute('title');
      if (title && title.trim()) return title.trim();
      return '';
    }

    function measureTargets() {
      if (!els) return;
      var items = Array.prototype.slice.call(els.root.querySelectorAll('[data-measure]'));
      var parts = [];
      var arrowTag = '';
      var arrowIdx = 0;
      items.forEach(function (el) {
        var r = el.getBoundingClientRect();
        var tag = Math.round(r.width) + '×' + Math.round(r.height);
        if (el.getAttribute('data-measure') === 'arrow') {
          /* Подпись ставим только на кнопку «вверх» каждой пары, чтобы метки не накладывались. */
          if (arrowIdx % 2 === 0) el.setAttribute('data-size-tag', tag);
          else el.removeAttribute('data-size-tag');
          arrowIdx += 1;
          if (!arrowTag) arrowTag = tag;
        } else {
          el.setAttribute('data-size-tag', tag);
          parts.push('«' + (el.getAttribute('data-t13-name') || '') + '» — ' + tag);
        }
      });
      var arrows = els.root.querySelectorAll('[data-measure="arrow"]');
      var gapText = '';
      if (arrows.length >= 2) {
        var a = arrows[0].getBoundingClientRect();
        var b = arrows[1].getBoundingClientRect();
        var gx = Math.round(b.left - a.right);
        var gy = Math.round(b.top - a.bottom);
        var g = gy > 0 ? gy : gx;
        gapText = ', зазор ' + g + ' px';
      }
      rulerOn = !rulerOn;
      if (rulerOn) els.root.classList.add('t13-stand--measure');
      else els.root.classList.remove('t13-stand--measure');
      var text = 'Цели, CSS px: ↑/↓ — ' + (arrowTag || '?') + gapText + ' (кнопок: ' + arrows.length + '); ' + parts.join('; ') + '.';
      text += rulerOn ? ' Подписи размеров показаны на стенде.' : ' Подписи размеров скрыты.';
      setToolText(text);
    }

    function measureOrder() {
      if (!els) return;
      var sc = els.scroll;
      var nodes = Array.prototype.slice.call(sc.querySelectorAll('a[href], button, input, select, textarea')).filter(function (n) {
        if (n.disabled) return false;
        if (n.getAttribute('tabindex') === '-1') return false;
        if (n.hidden) return false;
        return true;
      });
      var base = sc.getBoundingClientRect();
      var list = nodes.map(function (n, i) {
        var r = n.getBoundingClientRect();
        return {
          name: n.getAttribute('data-t13-name') || ('элемент ' + (i + 1)),
          y: Math.round(r.top - base.top + sc.scrollTop)
        };
      });
      var inv = [];
      for (var i = 1; i < list.length; i++) {
        if (list[i].y < list[i - 1].y - 4) inv.push(i);
      }
      var seq = list.map(function (it, idx) { return (idx + 1) + ') ' + it.name + ' — y=' + it.y; }).join('; ');
      var text = 'Порядок DOM/Tab и координата y (px от верха содержимого): ' + seq + '. ';
      if (inv.length) {
        text += 'Визуальный порядок не совпадает с DOM: ' + inv.map(function (idx) {
          return '«' + list[idx].name + '» (y=' + list[idx].y + ') идёт в Tab после «' + list[idx - 1].name + '» (y=' + list[idx - 1].y + ')';
        }).join('; ') + '.';
      } else {
        text += 'Визуальный порядок совпадает с порядком DOM/Tab.';
      }
      setToolText(text);
    }

    function measureNames() {
      if (!els) return;
      var nodes = Array.prototype.slice.call(els.root.querySelectorAll('button, a[href], input, select, textarea'));
      var lines = nodes.map(function (n) {
        var nm = accessibleName(n);
        var label = n.getAttribute('data-t13-name') || n.id || n.tagName.toLowerCase();
        return label + ': ' + (nm ? '«' + nm + '»' : '— ПУСТО —');
      });
      setToolText('Доступные имена (упрощённо: aria-labelledby → aria-label → label → текст → title): ' + lines.join('; ') + '.');
    }

    function measureOverlap() {
      if (!els) return;
      els.downloadBtn.focus();
      var b = els.downloadBtn.getBoundingClientRect();
      var s = els.sink.getBoundingClientRect();
      var ix = Math.max(0, Math.min(b.right, s.right) - Math.max(b.left, s.left));
      var iy = Math.max(0, Math.min(b.bottom, s.bottom) - Math.max(b.top, s.top));
      var area = b.width * b.height;
      var pct = area > 0 ? Math.round((ix * iy) / area * 100) : 0;
      setToolText('Перекрытие кнопки «Скачать HTML» нижней панелью: ' + pct + '% её площади (кнопка ' +
        Math.round(b.width) + '×' + Math.round(b.height) + ' px, панель высотой ' + Math.round(s.height) +
        ' px). Фокус переведён на кнопку, чтобы измерить её положение после прокрутки; Esc вернёт фокус на панель управления.');
    }

    rulerBtn.addEventListener('click', measureTargets);
    orderBtn.addEventListener('click', measureOrder);
    namesBtn.addEventListener('click', measureNames);
    overlapBtn.addEventListener('click', measureOverlap);

    /* ---------- Разметка находок ---------- */
    function clearRowMarks() {
      Object.keys(rowEls).forEach(function (key) {
        rowEls[key].el.classList.remove('t13-cand--ok', 't13-cand--bad');
        rowEls[key].status.textContent = '';
      });
    }

    function setRowMark(key, kind, text) {
      var item = rowEls[key];
      if (!item) return;
      item.el.classList.add(kind === 'ok' ? 't13-cand--ok' : 't13-cand--bad');
      item.status.textContent = (kind === 'ok' ? '✓ ' : '✗ ') + text;
    }

    function renderCandidates() {
      clearNode(candBox);
      rowEls = {};
      var lv = state.level;
      rowsFor(lv).forEach(function (row, rowIdx) {
        var ans = state.answers[lv][row.key];
        var cbId = 't13-cand-' + row.key;
        var selId = 't13-crit-' + row.key;
        var cb = h('input', { type: 'checkbox', id: cbId, checked: ans.checked });
        var sel = h('select', { id: selId },
          h('option', { value: '' }, '— критерий не выбран —'),
          CRIT_LIST.map(function (c) { return h('option', { value: c[0] }, c[1]); })
        );
        sel.value = ans.crit || '';
        var status = h('p', { class: 't13-row-status', id: 't13-status-' + row.key });
        cb.addEventListener('change', function () {
          ans.checked = cb.checked;
          save();
          clearRowMarks();
          clearNode(feedbackEl);
        });
        sel.addEventListener('change', function () {
          ans.crit = sel.value;
          save();
          clearRowMarks();
          clearNode(feedbackEl);
        });
        var item = h('div', { class: 't13-cand', 'data-row': row.key },
          h('label', { class: 't13-cand-check', for: cbId }, cb, h('span', null, row.text)),
          h('div', { class: 'field t13-cand-field' },
            h('label', { for: selId }, 'Критерий WCAG 2.2 AA для строки ' + (rowIdx + 1)),
            sel
          ),
          status
        );
        rowEls[row.key] = { el: item, cb: cb, sel: sel, status: status };
        candBox.appendChild(item);
      });
    }

    function renderBounds() {
      clearNode(boundsBox);
      boundsBox.appendChild(h('legend', null, 'Границы пробы: что эта клавиатурная проба НЕ проверяет?'));
      var lv = state.level;
      BOUND_OPTIONS.forEach(function (opt) {
        var id = 't13-bound-' + opt.key;
        var cb = h('input', { type: 'checkbox', id: id, checked: Boolean(state.bounds[lv][opt.key]) });
        cb.addEventListener('change', function () {
          state.bounds[lv][opt.key] = cb.checked;
          save();
          clearRowMarks();
          clearNode(feedbackEl);
        });
        boundsBox.appendChild(h('label', { class: 't13-bound-opt', for: id }, cb, h('span', null, opt.text)));
      });
    }

    function buildProbeEntry(lv, stats) {
      var pairs = stats.realRows.map(function (row) {
        var chosen = stats.ans[row.key] && stats.ans[row.key].crit ? stats.ans[row.key].crit : '—';
        return DEBRIEF[row.key].short + ' → ' + chosen;
      }).join('; ');
      return {
        type: 'accessibility',
        method: 'keyboard-probe',
        requirementOrRisk: {
          text: 'Клавиатурная доступность и соответствие WCAG 2.2 AA',
          refs: ['WCAG 2.2: 2.1.1, 2.1.2, 2.1.4, 2.4.3, 2.4.7, 2.5.8, 4.1.2']
        },
        expected: 'Все дефекты уровня найдены и сопоставлены с критериями WCAG 2.2 AA; ложных срабатываний нет; границы клавиатурной пробы названы верно.',
        observed: 'Учебный стенд «Редактор конспекта», уровень ' + LEVEL_LABEL[lv] + ': найдено ' + stats.correct + ' из ' + stats.total +
          ', ложных срабатываний ' + stats.falsePos + ', границы пробы ' + stats.bCorrect + '/' + stats.bTotal +
          ', балл ' + stats.score + ', попыток: ' + stats.attempts + '. Пары: ' + pairs + '.',
        conditions: {
          version: 'учебный стенд «Редактор конспекта»; konspekt-app как референс',
          env: 'offline, только клавиатура'
        },
        status: 'passed',
        decision: 'fix',
        limitation: 'Клавиатурная проба проверяет только фокус, клавиатуру, размеры целей и перекрытие в учебном стенде; не проверялись скринридеры, контраст 1.4.3, масштабирование 200% и полное соответствие WCAG 2.2 AA.',
        provenance: 'own'
      };
    }

    function renderDebrief() {
      var lv = state.level;
      clearNode(debriefEl);
      if (!state.passed[lv]) return;
      var rows = rowsFor(lv);
      var realRows = rows.filter(function (r) { return r.real; });
      var distr = rows.filter(function (r) { return !r.real; });
      var body = realRows.map(function (row) {
        var d = DEBRIEF[row.key];
        return h('tr', null,
          h('td', null, d.element),
          h('td', null, h('strong', null, d.criterion), ' — ' + d.level),
          h('td', null, d.evidence),
          h('td', null, d.fix)
        );
      });
      var block = h('div', { class: 't13-debrief-block' },
        h('h4', null, 'Разбор: уровень «' + LEVEL_LABEL[lv] + '», ' + realRows.length + ' дефектов'),
        h('div', { class: 'table-scroll' },
          h('table', { class: 'dossier-table t13-debrief-table' },
            h('caption', null, 'Дефект → критерий WCAG 2.2 → как проверено в DOM → как исправить'),
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'Дефект в стенде'),
              h('th', { scope: 'col' }, 'Критерий WCAG 2.2'),
              h('th', { scope: 'col' }, 'Как проверено в DOM'),
              h('th', { scope: 'col' }, 'Как исправить')
            )),
            h('tbody', null, body)
          )
        ),
        distr.length ? h('div', null,
          h('p', null, h('strong', null, 'Почему это не дефекты:')),
          h('ul', { class: 't13-debrief-list' }, distr.map(function (row) {
            return h('li', null, '«' + row.text + '» — ' + DEBRIEF[row.key].why);
          }))
        ) : null,
        h('p', { class: 'small' }, h('strong', null, 'Границы вывода: '),
          'проба проверила достижимость с клавиатуры, порядок и видимость фокуса, перекрытие фокуса, размеры целей и доступные имена в учебном стенде. Она не проверяла 2.1.2 No Keyboard Trap (ловушки в стенде нет), 1.4.3 Contrast, работу скринридеров, масштабирование 200% и мобильные жесты. «Проба пройдена» не равно «соответствует WCAG 2.2 AA».')
      );
      debriefEl.appendChild(block);
    }

    function runCheck() {
      var lv = state.level;
      var rows = rowsFor(lv);
      var ans = state.answers[lv];
      var realRows = rows.filter(function (r) { return r.real; });
      var total = realRows.length;
      var correct = 0;
      var missing = 0;
      var missingCrit = 0;
      var wrongCrit = 0;
      var falsePos = 0;
      clearRowMarks();
      rows.forEach(function (row) {
        var a = ans[row.key] || { checked: false, crit: '' };
        if (row.real) {
          if (!a.checked) {
            /* Не отмечаем непроверенные строки: иначе первая неудачная попытка
             * просто показала бы, какие именно кандидаты являются дефектами. */
            missing += 1;
          } else if (!a.crit) {
            missingCrit += 1;
            setRowMark(row.key, 'bad', 'дефект отмечен, критерий не выбран');
          } else if (row.accepted.indexOf(a.crit) !== -1) {
            correct += 1;
            setRowMark(row.key, 'ok', 'верно');
          } else {
            wrongCrit += 1;
            setRowMark(row.key, 'bad', 'критерий не подходит');
          }
        } else if (a.checked) {
          falsePos += 1;
          setRowMark(row.key, 'bad', 'это не дефект');
        }
      });

      var bCorrect = 0;
      var bWrong = 0;
      var bTotal = 0;
      BOUND_OPTIONS.forEach(function (opt) {
        var on = Boolean(state.bounds[lv][opt.key]);
        if (opt.correct) {
          bTotal += 1;
          if (on) bCorrect += 1;
        } else if (on) {
          bWrong += 1;
        }
      });
      var boundsOk = bCorrect === bTotal && bWrong === 0;
      var score = Math.max(0, correct - falsePos);
      var passed = correct === total && falsePos === 0 && missing === 0 && missingCrit === 0 && wrongCrit === 0 && boundsOk;

      state.attempts[lv] = (state.attempts[lv] || 0) + 1;
      if (passed) state.passed[lv] = true;
      save();

      var details = [];
      if (missing) details.push('Не отмечено реальных дефектов: ' + missing + ' (какие именно — не подсказываем: вернитесь к стенду и журналу фокуса).');
      if (missingCrit) details.push('Отмечено дефектов без критерия: ' + missingCrit + '.');
      if (wrongCrit) details.push('Неверный критерий у отмеченных строк: ' + wrongCrit + '. Проверьте уровень и код: 2.5.8 — AA и 24×24, 2.5.5 — AAA и 44×44, 2.4.11 — перекрытие фокуса, 2.4.7 — видимость фокуса.');
      if (falsePos) details.push('Ложных срабатываний: ' + falsePos + ' (штраф −' + falsePos + '). Итоговый балл: ' + score + '.');
      details.push('Границы пробы: верно отмечено ' + bCorrect + ' из ' + bTotal + (bWrong ? ', лишних отметок: ' + bWrong : '') + '.');

      if (passed) {
        setResult('ok',
          'Зачтено! Уровень «' + LEVEL_LABEL[lv] + '»: ' + correct + ' из ' + total + ' дефектов, ложных срабатываний 0, границы пробы ' + bCorrect + '/' + bTotal + '. Балл: ' + score + '.',
          details);
        api.setResult('Клавиатурная проба зачтена: ' + correct + ' из ' + total + ' дефектов, ложных срабатываний 0.', 'ok');
        renderDebrief();
        if (!state.recorded[lv] && (lv === 'adv' || !state.passed.adv)) {
          state.recorded[lv] = true;
          save();
          api.complete({
            summary: 'Клавиатурная проба зачтена: ' + LEVEL_LABEL[lv] + ' уровень, ' + correct + ' из ' + total + ' дефектов, 0 ложных срабатываний.',
            detail: 'Дефекты учебного стенда найдены и сопоставлены с WCAG 2.2 AA; границы пробы названы. Запись в досье: status passed, decision fix.',
            entry: buildProbeEntry(lv, {
              correct: correct, total: total, falsePos: falsePos, bCorrect: bCorrect, bTotal: bTotal,
              score: score, ans: ans, realRows: realRows, attempts: state.attempts[lv]
            }),
            autoChecks: {
              trainer: 't13-keyboard-probe', level: lv, correct: correct, total: total,
              falsePositives: falsePos, wrongCriteria: wrongCrit, missing: missing, missingCriteria: missingCrit,
              boundsCorrect: bCorrect, boundsWrong: bWrong, score: score,
              attempts: state.attempts[lv], visited: state.visited[lv].slice()
            }
          });
        }
      } else {
        details.push('Исправьте отметки и критерии по строкам с пометкой «ошибка» и проверьте снова. Подсказки — в боковой панели.');
        setResult('error',
          'Пока не зачтено: верно ' + correct + ' из ' + total + ' дефектов' +
          (falsePos ? ', ложных срабатываний ' + falsePos + ' (штраф −' + falsePos + ', балл ' + score + ')' : '') + '.',
          details);
        clearNode(debriefEl);
        api.setResult('Проверка не зачтена: верно ' + correct + ' из ' + total + ', ложных срабатываний ' + falsePos + '.', 'error');
      }
    }

    checkBtn.addEventListener('click', runCheck);

    clearBtn.addEventListener('click', function () {
      var lv = state.level;
      state.answers[lv] = defaultAnswers(lv);
      state.bounds[lv] = {};
      save();
      renderCandidates();
      renderBounds();
      clearNode(feedbackEl);
      if (!state.passed[lv]) clearNode(debriefEl);
      api.setResult('');
      setToolText('Отметки и выбранные критерии очищены. Стенд и журнал фокуса сохранены.');
    });

    /* ---------- Старт ---------- */
    renderCandidates();
    renderBounds();
    rebuildStand();
    if (state.passed[state.level]) {
      renderDebrief();
    }
  }

  /* =====================================================================
   *  t13-wcag-triage — 10 карточек-ситуаций
   * ===================================================================== */

  var V_LIST = [
    ['conforms', 'Соответствует AA'],
    ['violates', 'Нарушение AA'],
    ['not-aa', 'Не относится к AA'],
    ['clarify', 'Нужно уточнить']
  ];
  var V_MAP = {};
  var V_LABEL = {};
  V_LIST.forEach(function (v) { V_MAP[v[0]] = v[1]; V_LABEL[v[0]] = v[1]; });

  var M_LABELS = {
    '2.5.8': '2.5.8 Target Size (Minimum) — AA',
    '2.5.5': '2.5.5 Target Size (Enhanced) — AAA',
    '2.4.7': '2.4.7 Focus Visible — AA',
    '2.4.11': '2.4.11 Focus Not Obscured (Minimum) — AA',
    '2.1.4': '2.1.4 Character Key Shortcuts — A',
    '2.4.3': '2.4.3 Focus Order — A',
    '2.5.7': '2.5.7 Dragging Movements — AA',
    '1.4.1': '1.4.1 Use of Color — A',
    '3.3.1': '3.3.1 Error Identification — A',
    '4.1.2': '4.1.2 Name, Role, Value — A',
    'lcp-good': 'LCP ≤ 2,5 с — хорошо',
    'lcp-bad': 'LCP > 2,5 с — плохо',
    'inp-good': 'INP ≤ 200 мс — хорошо',
    'inp-bad': 'INP > 200 мс — плохо',
    'cls-good': 'CLS ≤ 0,1 — хорошо',
    'cls-bad': 'CLS > 0,1 — плохо',
    'wcag3': 'WCAG 3.0 — рабочий черновик, не критерий оценки соответствия'
  };

  var T_CARDS = [
    {
      id: 'target20', levels: ['base', 'adv'], title: 'Две иконки 20×20',
      text: 'В панели инструментов рядом стоят две кнопки-иконки 20×20 CSS px с зазором 2 px; других целей рядом нет.',
      metricLabel: 'Критерий WCAG 2.2 AA',
      opts: ['2.5.8', '2.5.5', '2.4.7', '2.4.11'],
      answer: { v: 'violates', m: ['2.5.8'] },
      why: '20×20 меньше минимума 24×24 CSS px по 2.5.8 (AA). 24-px окружности, центрированные на целях, пересекаются (зазор 2 px меньше 4 px), поэтому исключение Spacing не выполнено. 2.5.5 (44×44) — уровень AAA, для AA он не требуется.'
    },
    {
      id: 'target44', levels: ['base', 'adv'], title: 'Кнопка 44×44',
      text: 'Кнопка «Опубликовать» имеет размер 44×44 CSS px; соседние цели расположены отдельно, с зазором 16 px.',
      metricLabel: 'Критерий WCAG 2.2 AA',
      opts: ['2.5.8', '2.5.5', '2.4.7', '2.4.11'],
      answer: { v: 'conforms', m: ['2.5.8'] },
      why: 'Для AA достаточно 24×24 CSS px по 2.5.8 — 44×44 проходит с запасом. 44×44 — это уровень AAA (2.5.5 Target Size (Enhanced)); как критерий AA он не нужен.'
    },
    {
      id: 'focus', levels: ['base', 'adv'], title: 'outline: none без замены',
      text: 'У кнопки в CSS задано outline: none; при фокусе с клавиатуры не появляется ни рамки, ни тени, ни изменения фона.',
      metricLabel: 'Критерий WCAG 2.2 AA',
      opts: ['2.4.7', '2.4.11', '2.5.8', '2.1.4'],
      answer: { v: 'violates', m: ['2.4.7'] },
      why: '2.4.7 Focus Visible (AA, не новый в 2.2): индикатор фокуса обязан быть видимым. 2.4.11 — про перекрытие уже видимого фокуса, а не про его отсутствие.'
    },
    {
      id: 'shortcut', levels: ['base', 'adv'], title: 'Однобуквенный шорткат «o»',
      text: 'На странице клавиша «o» (и «щ» в русской раскладке) открывает обзор. Шорткат работает, когда фокус на любом элементе вне полей ввода; отключить или переназначить его нельзя.',
      metricLabel: 'Критерий WCAG 2.2 AA',
      opts: ['2.1.4', '2.4.3', '2.1.1', '2.4.7'],
      answer: { v: 'violates', m: ['2.1.4'] },
      why: '2.1.4 Character Key Shortcuts (A, входит в AA): для шортката из одного символа нужно хотя бы одно из трёх — отключение, переназначение или активность только при фокусе на своём компоненте. Здесь нет ни одного. Тот же дефект был в Student.html курса.'
    },
    {
      id: 'drag', levels: ['adv'], title: 'Drag-and-drop без альтернативы',
      text: 'Порядок блоков в редакторе меняется только перетаскиванием мышью или пальцем; кнопок «выше/ниже» и других способов с клавиатуры нет.',
      metricLabel: 'Критерий WCAG 2.2 AA',
      opts: ['2.5.7', '2.5.8', '2.1.4', '2.5.5'],
      answer: { v: 'violates', m: ['2.5.7'] },
      why: '2.5.7 Dragging Movements (AA, новый в 2.2): если действие выполняется перетаскиванием, должна быть альтернатива без перетаскивания (например, кнопки «выше/ниже»), работающая с клавиатуры и касанием.'
    },
    {
      id: 'color', levels: ['base', 'adv'], title: 'Ошибка только цветом',
      text: 'При ошибке в поле «Тема» форма подсвечивает только красную рамку и красный заголовок; текста ошибки, значка и aria-live нет.',
      metricLabel: 'Критерий WCAG 2.2 AA (принимается любой из пары)',
      opts: ['1.4.1', '3.3.1', '4.1.2', '2.4.7'],
      answer: { v: 'violates', m: ['1.4.1', '3.3.1'] },
      why: 'Цвет — единственный носитель смысла (1.4.1 Use of Color, A), и ошибка не описана пользователю текстом (3.3.1 Error Identification, A). Засчитывается любой из двух кодов; исправлять лучше оба: текст ошибки + aria-invalid + aria-live.'
    },
    {
      id: 'lcp', levels: ['base', 'adv'], title: 'LCP 2,8 с',
      text: 'Полевые данные, 75-й перцентиль: LCP = 2,8 с. Оцените метрику и её отношение к WCAG 2.2 AA.',
      metricLabel: 'Оценка метрики',
      opts: ['lcp-good', 'lcp-bad', 'inp-bad', 'cls-bad'],
      answer: { v: 'not-aa', m: ['lcp-bad'] },
      why: 'Core Web Vitals — метрики пользовательского опыта, а не критерии WCAG 2.2 AA, поэтому вердикт «не относится к AA». Порог «хорошо» для LCP — не больше 2,5 с по 75-му перцентилю; 2,8 с его превышает: это плохо (по трёхзонной шкале Web Vitals — зона «требует улучшения» между 2,5 и 4,0 с), метрику нужно улучшать.'
    },
    {
      id: 'inp', levels: ['base', 'adv'], title: 'INP 180 мс',
      text: 'Полевые данные, 75-й перцентиль: INP = 180 мс. Оцените метрику и её отношение к WCAG 2.2 AA.',
      metricLabel: 'Оценка метрики',
      opts: ['lcp-bad', 'inp-good', 'inp-bad', 'cls-good'],
      answer: { v: 'not-aa', m: ['inp-good'] },
      why: 'INP заменил FID в 2024 году; «хорошо» — не больше 200 мс по 75-му перцентилю. 180 мс укладывается в порог. Как и остальные Core Web Vitals, это не критерий WCAG 2.2 AA.'
    },
    {
      id: 'cls', levels: ['base', 'adv'], title: 'CLS 0,12',
      text: 'Полевые данные, 75-й перцентиль: CLS = 0,12. Оцените метрику и её отношение к WCAG 2.2 AA.',
      metricLabel: 'Оценка метрики',
      opts: ['cls-good', 'cls-bad', 'lcp-bad', 'inp-good'],
      answer: { v: 'not-aa', m: ['cls-bad'] },
      why: '«Хорошо» для CLS — не больше 0,1 по 75-му перцентилю; 0,12 — плохо, порог превышен (по трёхзонной шкале Web Vitals — «требует улучшения», между 0,1 и 0,25): нужно резервировать место под изображения и вставки. К WCAG 2.2 AA метрика не относится.'
    },
    {
      id: 'wcag3', levels: ['adv'], title: 'WCAG 3.0 в отчёте',
      text: 'Подрядчик пишет: «Сайт не проходит WCAG 3.0, значит это нарушение WCAG 2.2 AA».',
      metricLabel: 'Критерий / основание',
      opts: ['wcag3', '2.5.8', '2.4.7', '3.3.1'],
      answer: { v: 'not-aa', m: ['wcag3'] },
      why: 'WCAG 3.0 — рабочий черновик (версия 10.09.2026), он не используется для оценки соответствия. Действующая планка — WCAG 2.2 AA (ISO/IEC 40500:2025); провал черновика сам по себе не доказывает нарушение AA.'
    }
  ];

  /* Порядок показа карточек: вердикты перемешаны, базовый уровень — 8 из 10. */
  var T_BY_ID = {};
  T_CARDS.forEach(function (card) { T_BY_ID[card.id] = card; });
  var T_ORDER = {
    base: ['target20', 'lcp', 'focus', 'target44', 'inp', 'shortcut', 'cls', 'color'],
    adv: ['target20', 'lcp', 'focus', 'target44', 'drag', 'inp', 'shortcut', 'cls', 'wcag3', 'color']
  };

  function cardsFor(level) {
    return T_ORDER[level].map(function (id) { return T_BY_ID[id]; });
  }

  function defaultTriageState() {
    return {
      v: 1,
      level: 'base',
      answers: { base: {}, adv: {} },
      passed: { base: false, adv: false },
      recorded: { base: false, adv: false },
      attempts: { base: 0, adv: 0 }
    };
  }

  function normTriageState(raw) {
    var s = defaultTriageState();
    var src = raw && typeof raw === 'object' ? raw : {};
    if (src.level === 'base' || src.level === 'adv') s.level = src.level;
    ['base', 'adv'].forEach(function (lv) {
      var ra = src.answers && src.answers[lv] && typeof src.answers[lv] === 'object' ? src.answers[lv] : {};
      cardsFor(lv).forEach(function (card) {
        var a = ra[card.id] || {};
        s.answers[lv][card.id] = {
          v: typeof a.v === 'string' && V_MAP[a.v] ? a.v : '',
          m: typeof a.m === 'string' && card.opts.indexOf(a.m) !== -1 ? a.m : ''
        };
      });
      s.passed[lv] = Boolean(src.passed && src.passed[lv]);
      s.recorded[lv] = Boolean(src.recorded && src.recorded[lv]);
      s.attempts[lv] = src.attempts && typeof src.attempts[lv] === 'number' && src.attempts[lv] >= 0 ? Math.floor(src.attempts[lv]) : 0;
    });
    return s;
  }

  var TRIAGE_CSS = [
    '.t13-wrap { display: flex; flex-direction: column; gap: 14px; min-width: 0; }',
    '.t13-wrap > * { min-width: 0; }',
    '.t13-wrap h2, .t13-wrap h3, .t13-wrap h4 { margin: 0; }',
    '.t13-wrap p { margin: 0; }',
    '.t13-wrap .t13-title { margin: 0; font-size: 1.12rem; line-height: 1.3; }',
    '.t13-levels { display: flex; flex-wrap: wrap; gap: 2px 18px; margin: 0; padding: 8px 12px 6px; border: 1px solid var(--border); border-radius: 10px; min-width: 0; }',
    '.t13-levels legend { padding: 0 6px; font-weight: 700; font-size: 0.92rem; }',
    '.t13-level-opt { display: inline-flex; align-items: center; gap: 8px; min-height: 44px; cursor: pointer; }',
    '.t13-level-opt input { margin: 0; }',
    '.t13-cards { display: flex; flex-direction: column; gap: 12px; }',
    '.t13-card { display: flex; flex-direction: column; gap: 10px; padding: 14px; border: 1px solid var(--border); border-radius: 10px; background: var(--panel-alt); min-width: 0; }',
    '.t13-card--ok { border-color: var(--ok-border); background: var(--ok-bg); }',
    '.t13-card--bad { border-color: var(--err-border); background: #fff7f5; }',
    '.t13-card-title { display: flex; flex-wrap: wrap; align-items: center; gap: 6px 8px; margin: 0; font-size: 1rem; line-height: 1.35; }',
    '.t13-card-text { color: var(--text-soft); }',
    '.t13-card .grid-2 { gap: 10px; }',
    '.t13-card select { width: 100%; }',
    '.t13-wrap .t13-card-status { margin: 0; font-size: 0.9rem; font-weight: 700; }',
    '.t13-card-status:empty { display: none; }',
    '.t13-actions-row { display: flex; flex-wrap: wrap; gap: 10px; margin-top: 12px; }',
    '.t13-feedback { display: flex; flex-direction: column; gap: 8px; margin-top: 12px; }',
    '.t13-feedback:empty { display: none; }',
    '.t13-feedback > * { margin: 0; }',
    '.t13-debrief { margin-top: 12px; display: flex; flex-direction: column; gap: 8px; }',
    '.t13-debrief:empty { display: none; }',
    '.t13-wrap .t13-debrief-table { min-width: 760px; }',
    '.t13-card-meta { color: var(--muted); font-size: 0.86rem; }'
  ].join('\n');

  function mountTriage(root, api) {
    var h = api.h;
    addStyle(root, 't13-style-triage', TRIAGE_CSS);
    var wrap = h('div', { class: 't13-wrap' });
    root.appendChild(wrap);

    var state = normTriageState(api.loadState(null));
    function save() { api.saveState(state); }

    var cardEls = {};
    var levelInputs = {};

    function levelOption(val, labelText) {
      var input = h('input', { type: 'radio', name: 't13-triage-level', value: val, checked: state.level === val });
      input.addEventListener('change', function () {
        if (!input.checked || state.level === val) return;
        state.level = val;
        save();
        api.setResult('');
        renderLevel();
      });
      levelInputs[val] = input;
      return h('label', { class: 't13-level-opt' }, input, h('span', null, labelText));
    }

    var intro = h('section', { class: 'panel' },
      h('p', { class: 'eyebrow' }, 'Короткий тренажёр · WCAG-триаж · ≈ 6 мин'),
      h('h2', { class: 't13-title' }, 'WCAG-триаж: 24×24, фокус и Core Web Vitals'),
      h('p', null, 'Для каждой ситуации выберите вердикт по WCAG 2.2 AA и критерий или метрику. Проверка идёт по ключу: после зачёта откроется разбор каждой карточки.'),
      h('div', { class: 'warn-box' },
        h('p', null, 'Опора — WCAG 2.2 AA (уровни A + AA) и пороги Core Web Vitals по 75-му перцентилю. Точные пороги и коды критериев — в «Справочнике и правилах» в боковой панели. WCAG 3.0 — черновик и для оценки соответствия не используется.')
      ),
      h('fieldset', { class: 't13-levels' },
        h('legend', null, 'Уровень сложности'),
        levelOption('base', 'Базовый — 8 карточек'),
        levelOption('adv', 'Усложнённый — 10 карточек (+ 2.5.7 и WCAG 3.0)')
      )
    );

    var cardsBox = h('div', { class: 't13-cards', id: 't13-triage-cards' });
    var checkBtn = h('button', { type: 'button', class: 'btn primary', id: 't13-triage-check' }, 'Проверить ответы');
    var clearBtn = h('button', { type: 'button', class: 'btn', id: 't13-triage-clear' }, 'Очистить ответы');
    var feedbackEl = h('div', { class: 't13-feedback', id: 't13-triage-feedback', role: 'status', 'aria-live': 'polite' });
    var debriefEl = h('div', { class: 't13-debrief', id: 't13-triage-debrief' });

    var main = h('section', { class: 'panel' },
      h('h3', { class: 't13-title', id: 't13-triage-cards-title' }, 'Карточки-ситуации'),
      cardsBox,
      h('div', { class: 't13-actions-row' }, checkBtn, clearBtn),
      feedbackEl,
      debriefEl
    );

    wrap.appendChild(intro);
    wrap.appendChild(main);

    function setFeedback(kind, title, items) {
      clearNode(feedbackEl);
      var box = h('div', { class: kind === 'ok' ? 'ok-box' : 'error-box' },
        h('p', null, h('strong', null, title)),
        items && items.length ? h('ul', null, items.map(function (t) { return h('li', null, t); })) : null
      );
      feedbackEl.appendChild(box);
    }

    function clearMarks() {
      Object.keys(cardEls).forEach(function (id) {
        cardEls[id].el.classList.remove('t13-card--ok', 't13-card--bad');
        cardEls[id].status.textContent = '';
      });
    }

    function onEdit() {
      save();
      clearMarks();
      clearNode(feedbackEl);
    }

    function buildCard(card, index) {
      var lv = state.level;
      var ans = state.answers[lv][card.id];
      var vSel = h('select', { id: 't13-v-' + card.id },
        h('option', { value: '' }, '— выберите вердикт —'),
        V_LIST.map(function (v) { return h('option', { value: v[0], selected: ans.v === v[0] }, v[1]); })
      );
      vSel.value = ans.v || '';
      var mSel = h('select', { id: 't13-m-' + card.id },
        h('option', { value: '' }, '— критерий / метрика —'),
        card.opts.map(function (code) { return h('option', { value: code, selected: ans.m === code }, M_LABELS[code]); })
      );
      mSel.value = ans.m || '';
      vSel.addEventListener('change', function () { ans.v = vSel.value; onEdit(); });
      mSel.addEventListener('change', function () { ans.m = mSel.value; onEdit(); });
      var status = h('p', { class: 't13-card-status', id: 't13-st-' + card.id });
      var el = h('article', { class: 't13-card', id: 't13-card-' + card.id, 'aria-labelledby': 't13-ct-' + card.id },
        h('h4', { class: 't13-card-title', id: 't13-ct-' + card.id },
          h('span', { class: 'badge badge-short' }, 'Ситуация ' + (index + 1)),
          h('span', null, card.title)
        ),
        h('p', { class: 't13-card-text' }, card.text),
        h('div', { class: 'grid-2' },
          h('div', { class: 'field' },
            h('label', { for: 't13-v-' + card.id }, 'Вердикт по WCAG 2.2 AA'),
            vSel
          ),
          h('div', { class: 'field' },
            h('label', { for: 't13-m-' + card.id }, card.metricLabel),
            mSel
          )
        ),
        status
      );
      cardEls[card.id] = { el: el, status: status, v: vSel, m: mSel };
      return el;
    }

    function renderLevel() {
      clearNode(cardsBox);
      cardEls = {};
      var cards = cardsFor(state.level);
      cards.forEach(function (card, idx) { cardsBox.appendChild(buildCard(card, idx)); });
      clearNode(feedbackEl);
      clearNode(debriefEl);
      Object.keys(levelInputs).forEach(function (k) { levelInputs[k].checked = state.level === k; });
      if (state.passed[state.level]) {
        setFeedback('ok', 'Этот уровень уже зачтён ранее. Разбор ниже; можно проверить ответы снова или перейти на другой уровень.', []);
        renderDebrief();
        cards.forEach(function (card) {
          cardEls[card.id].el.classList.add('t13-card--ok');
          cardEls[card.id].status.textContent = '✓ Верно (зачтено ранее)';
        });
      }
    }

    function renderDebrief() {
      var lv = state.level;
      clearNode(debriefEl);
      if (!state.passed[lv]) return;
      var cards = cardsFor(lv);
      var rows = cards.map(function (card, idx) {
        var ans = state.answers[lv][card.id] || { v: '', m: '' };
        var chosen = card.answer.m.indexOf(ans.m) !== -1 ? ans.m : card.answer.m[0];
        var question = card.text.length > 110 ? card.text.slice(0, 107) + '…' : card.text;
        return h('tr', null,
          h('td', null, String(idx + 1)),
          h('td', null, question),
          h('td', null, V_LABEL[card.answer.v]),
          h('td', null, M_LABELS[chosen]),
          h('td', null, card.why)
        );
      });
      debriefEl.appendChild(h('h4', null, 'Разбор: уровень «' + LEVEL_LABEL[lv] + '», ' + cards.length + ' карточек'));
      debriefEl.appendChild(h('div', { class: 'table-scroll' },
        h('table', { class: 'dossier-table t13-debrief-table' },
          h('caption', null, 'Ситуация → вердикт по WCAG 2.2 AA → критерий / метрика → почему'),
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, '№'),
            h('th', { scope: 'col' }, 'Ситуация'),
            h('th', { scope: 'col' }, 'Вердикт'),
            h('th', { scope: 'col' }, 'Критерий / метрика'),
            h('th', { scope: 'col' }, 'Разбор')
          )),
          h('tbody', null, rows)
        )
      ));
    }

    function buildTriageEntry(lv, stats) {
      return {
        type: 'accessibility',
        method: 'wcag-triage',
        requirementOrRisk: {
          text: 'Квалификация наблюдений по WCAG 2.2 AA и Core Web Vitals',
          refs: [
            'WCAG 2.2: 1.4.1, 2.1.4, 2.4.7, 2.5.7, 2.5.8, 3.3.1',
            'Core Web Vitals (75-й перцентиль): LCP ≤ 2,5 с, INP ≤ 200 мс, CLS ≤ 0,1'
          ]
        },
        expected: 'Для каждой карточки уровня выбран верный вердикт по WCAG 2.2 AA и верный критерий или метрика (WCAG 3.0 — черновик, CWV — не критерий AA).',
        observed: 'Уровень «' + LEVEL_LABEL[lv] + '» (' + stats.total + ' карточек): верно ' + stats.correct + ' из ' + stats.total +
          ', ошибок 0, попыток: ' + stats.attempts + '. Проверены: 2.5.8 (20×20 — нарушение; 44×44 — соответствует AA, 44×44 это AAA 2.5.5), 2.4.7, 2.1.4, 1.4.1/3.3.1, LCP 2,8 с — плохо, INP 180 мс — хорошо, CLS 0,12 — плохо' +
          (lv === 'adv' ? ', 2.5.7 drag-and-drop, WCAG 3.0 — черновик' : '') + '.',
        conditions: {
          version: 'учебный триаж-набор: 10 карточек (базовый — 8); konspekt-app и Student.html как референс',
          env: 'offline, без внешних ресурсов'
        },
        status: 'passed',
        decision: 'no_decision',
        limitation: 'Триаж проверяет классификацию типовых ситуаций по ключу; это не аудит конкретного продукта и не полная оценка соответствия WCAG 2.2 AA или Core Web Vitals.',
        provenance: 'own'
      };
    }

    function runCheck() {
      var lv = state.level;
      var cards = cardsFor(lv);
      var ans = state.answers[lv];
      clearMarks();
      var missing = cards.filter(function (c) {
        var a = ans[c.id] || {};
        return !a.v || !a.m;
      });
      if (missing.length) {
        missing.forEach(function (c) {
          cardEls[c.id].el.classList.add('t13-card--bad');
          cardEls[c.id].status.textContent = 'Не заполнено: выберите вердикт и критерий/метрику.';
        });
        var missMsg = 'Ответьте на все карточки: не заполнено ' + missing.length + ' из ' + cards.length + '.';
        setFeedback('error', missMsg, []);
        api.setResult(missMsg, 'error');
        return;
      }

      state.attempts[lv] = (state.attempts[lv] || 0) + 1;
      var correct = 0;
      var wrong = 0;
      cards.forEach(function (card) {
        var a = ans[card.id];
        var ok = a.v === card.answer.v && card.answer.m.indexOf(a.m) !== -1;
        var ce = cardEls[card.id];
        if (ok) {
          correct += 1;
          ce.el.classList.add('t13-card--ok');
          ce.status.textContent = '✓ Верно';
        } else {
          wrong += 1;
          ce.el.classList.add('t13-card--bad');
          ce.status.textContent = '✗ Ошибка: перепроверьте вердикт или критерий/метрику';
        }
      });
      var total = cards.length;

      if (correct === total) {
        state.passed[lv] = true;
        save();
        setFeedback('ok', 'Зачтено: ' + correct + ' из ' + total + ' карточек, ошибок 0. Уровень «' + LEVEL_LABEL[lv] + '».', []);
        renderDebrief();
        api.setResult('WCAG-триаж зачтён: ' + correct + ' из ' + total + ' карточек.', 'ok');
        if (!state.recorded[lv] && (lv === 'adv' || !state.passed.adv)) {
          state.recorded[lv] = true;
          save();
          api.complete({
            summary: 'WCAG-триаж зачтён: ' + LEVEL_LABEL[lv] + ' уровень, ' + correct + ' из ' + total + ' карточек.',
            detail: 'Вердикты по WCAG 2.2 AA и критерии/метрики определены без ошибок; разбор открыт. Запись в досье: status passed, decision no_decision.',
            entry: buildTriageEntry(lv, { correct: correct, total: total, attempts: state.attempts[lv] }),
            autoChecks: {
              trainer: 't13-wcag-triage', level: lv, correct: correct, total: total,
              wrong: wrong, attempts: state.attempts[lv], passed: true
            }
          });
        }
      } else {
        save();
        clearNode(debriefEl);
        setFeedback('error',
          'Пока не зачтено: верно ' + correct + ' из ' + total + ', ошибок ' + wrong + '.',
          ['Исправьте карточки с пометкой «Ошибка» и проверьте снова. Правильные ответы и разбор откроются после зачёта.']);
        api.setResult('WCAG-триаж не зачтён: верно ' + correct + ' из ' + total + '.', 'error');
      }
    }

    checkBtn.addEventListener('click', runCheck);

    clearBtn.addEventListener('click', function () {
      var lv = state.level;
      var fresh = {};
      cardsFor(lv).forEach(function (c) { fresh[c.id] = { v: '', m: '' }; });
      state.answers[lv] = fresh;
      save();
      clearMarks();
      clearNode(feedbackEl);
      if (!state.passed[lv]) clearNode(debriefEl);
      Object.keys(cardEls).forEach(function (id) {
        cardEls[id].v.value = '';
        cardEls[id].m.value = '';
      });
      api.setResult('');
    });

    renderLevel();
  }

  /* =====================================================================
   *  Регистрация занятия 13
   * ===================================================================== */

  Q.registerLesson({
    id: 't13',
    number: 13,
    slug: 'accessibility-user-quality',
    title: 'Доступность и пользовательское качество',
    summary: 'Доступность как проверяемое свойство: WCAG 2.2 AA, EAA и EN 301 549, клавиатурная проба учебного редактора «Конспекта» с разметкой дефектов по критериям, WCAG-триаж ситуаций 24×24, фокуса и Core Web Vitals по 75-му перцентилю.',
    minutes: 80,
    source: 'План А 2027: WCAG 2.2 AA, EAA, EN 301 549, Core Web Vitals; клавиатурная проба из отчёта Занятие-16.md §6.2; сверка 31.12.2026',
    trainers: [
      {
        id: 't13-keyboard-probe',
        kind: 'flagship',
        minutes: 13,
        title: 'Клавиатурная проба: редактор „Конспекта“',
        goal: 'Пройти учебный мини-редактор только клавиатурой, найти 4 (базовый) или 7 (усложнённый) заложенных дефектов доступности, сопоставить каждый с критерием WCAG 2.2 AA, отсеять ложные находки и назвать границы пробы.',
        keywords: 'WCAG 2.2 AA, клавиатурная доступность, фокус, 2.4.7 Focus Visible, 2.4.11 Focus Not Obscured, 2.4.3 Focus Order, 2.1.1 Keyboard, 2.1.4 Character Key Shortcuts, 2.5.8 Target Size Minimum, 4.1.2 Name Role Value, 24×24, не 44×44, 2.1.2 No Keyboard Trap, учебный стенд',
        context: [
          'Европейский акт о доступности (EAA) применяется с 28.06.2025. EN 301 549 v4.1.1 опубликован 02.09.2026 и опирается на WCAG 2.2, но юридическая ссылка в Official Journal пока ведёт на v3.2.1 (WCAG 2.1). Инженерная планка курса — WCAG 2.2 AA (ISO/IEC 40500:2025).',
          'WCAG 2.2 AA — это уровни A + AA. Размер цели для AA: минимум 24×24 CSS px (2.5.8 Target Size (Minimum), новое в 2.2, с исключениями); 44×44 — это AAA (2.5.5 Target Size (Enhanced)). 2.4.7 Focus Visible — AA и не новый критерий; новые в 2.2: 2.4.11 Focus Not Obscured (Minimum) (AA), 2.5.7 Dragging Movements (AA), 2.5.8 (AA).',
          'В Student.html курса клавиша O/щ без возможности отключения открывала обзор — живой пример нарушения 2.1.4 Character Key Shortcuts (A). В этом стенде похожий шорткат есть только на усложнённом уровне и работает лишь при фокусе в зоне стенда.',
          'Клавиатурная проба — не полный аудит WCAG: она проверяет достижимость и порядок фокуса, видимость и перекрытие индикатора, размеры целей и доступные имена, но не контраст 1.4.3, не работу скринридеров, не масштабирование 200% и не мобильные жесты. Ловушки фокуса 2.1.2 в стенде намеренно нет.'
        ],
        theory: [
          { title: 'Критерии этой пробы (WCAG 2.2)', text: '2.1.1 Keyboard (A) — всё функциональное доступно с клавиатуры. 2.1.2 No Keyboard Trap (A) — фокус можно увести; в стенде ловушки нет, критерий не проверяется. 2.1.4 Character Key Shortcuts (A) — однобуквенный шорткат отключаем, переназначаем или активен только на своём компоненте. 2.4.3 Focus Order (A) — порядок фокуса сохраняет смысл и визуальный порядок. 2.4.7 Focus Visible (AA) — индикатор фокуса виден. 2.4.11 Focus Not Obscured (Minimum) (AA) — фокус не скрыт перекрывающими элементами. 2.5.8 Target Size (Minimum) (AA) — цель не меньше 24×24 CSS px или 24-px окружности не пересекаются с соседними. 4.1.2 Name, Role, Value (A) — у элемента есть доступное имя, роль и состояние.' },
          { title: '24×24, а не 44×44', text: 'Для AA минимум по 2.5.8 — 24×24 CSS px с исключениями (Spacing, Equivalent, Inline, User Agent Control, Essential). 44×44 — это 2.5.5 Target Size (Enhanced), уровень AAA; для AA он не требуется. Кнопки высотой 42 px проходят AA.' },
          { title: 'Три разных критерия про фокус', text: '2.4.7 — есть ли видимый индикатор фокуса. 2.4.11 — не перекрыт ли сфокусированный элемент (например, липкой панелью). 2.4.3 — совпадает ли последовательность фокуса со смыслом и визуальным порядком. Не путайте их между собой.' },
          { title: 'Границы пробы', text: 'Стенд не проверяет 2.1.2 (ловушки намеренно нет), 1.4.3 Contrast, 1.4.4 Resize Text / 1.4.10 Reflow, реальные объявления скринридера, альтернативные тексты и мобильные жесты. Вывод «проба пройдена» не означает «соответствует WCAG 2.2 AA».' },
          { title: 'Безопасность учебного стенда', text: 'Мышь в стенде работает, но проба идёт с клавиатуры. Tab всегда выходит из стенда; Esc, кнопка «Сбросить фокус» и «Сбросить тренажёр» доступны всегда. Кликабельный div и кнопка без имени — намеренные дефекты внутри стенда, а не ошибки страницы.' }
        ],
        hints: [
          'Пройдите стенд по Tab до конца и обратно по Shift+Tab, затем нажмите Esc. Смотрите на индикатор фокуса, размеры целей и нижнюю часть окна стенда.',
          'Ссылка «Справка»: видно ли, что она в фокусе? Кнопки ↑/↓: нажмите «Измерить цели (px)». Сравните порядок Tab с визуальным порядком и имена кнопок.',
          'Коды: 2.1.1 — клавиатура; 2.1.4 — однобуквенные шорткаты; 2.4.3 — порядок фокуса; 2.4.7 — видимость фокуса; 2.4.11 — фокус перекрыт; 2.5.8 — размер цели (AA, 24×24); 4.1.2 — имя, роль, значение. Помните: 2.5.5 (44×44) — AAA, а 2.1.2 в стенде не проверяется.',
          'В базовом уровне 4 дефекта, в усложнённом — 7. Ложные срабатывания (например, «кнопки 42 px меньше 44 px») штрауются и блокируют зачёт. Полный разбор откроется после верной проверки.'
        ],
        source: 'Занятие-16.md §6.2 (клавиатурная проба), §3.4–3.5; План А 2027; сверка 31.12.2026',
        modelNote: 'Учебный стенд с намеренными дефектами доступности; все измерения (размеры, порядок, имена, перекрытие) выполняются по реальному DOM в браузере. Без сети и внешних ресурсов; ловушки фокуса нет.',
        mount: mountProbe
      },
      {
        id: 't13-wcag-triage',
        kind: 'short',
        minutes: 6,
        title: 'WCAG-триаж: 24×24, фокус и Core Web Vitals',
        goal: 'Классифицировать 8 (базовый) или 10 (усложнённый) ситуаций: выбрать вердикт по WCAG 2.2 AA (соответствует / нарушение / не относится / нужно уточнить) и правильный критерий или метрику, не путая 24×24 с 44×44, WCAG 2.2 с WCAG 3.0 и Core Web Vitals с критериями WCAG.',
        keywords: 'WCAG 2.2 AA, 2.5.8 24×24, 2.5.5 44×44 AAA, 2.4.7 Focus Visible, 2.1.4 Character Key Shortcuts, 2.5.7 Dragging Movements, 1.4.1 Use of Color, 3.3.1 Error Identification, Core Web Vitals, LCP 2,5 с, INP 200 мс, CLS 0,1, 75-й перцентиль, WCAG 3.0 черновик, EAA, EN 301 549',
        context: [
          'Core Web Vitals оцениваются по 75-му перцентилю полевых загрузок: LCP — не больше 2,5 с, INP — не больше 200 мс (заменил FID в 2024 году), CLS — не больше 0,1. Это метрики пользовательского опыта, а не критерии соответствия WCAG 2.2 AA.',
          'WCAG 2.2 AA — действующая планка (ISO/IEC 40500:2025). WCAG 3.0 остаётся рабочим черновиком (версия 10.09.2026) и для оценки соответствия не используется. EAA применяется с 28.06.2025; EN 301 549 v4.1.1 (02.09.2026) опирается на WCAG 2.2.',
          'Размер цели: 2.5.8 Target Size (Minimum) — 24×24 CSS px (AA, новое в 2.2, есть исключения); 44×44 — 2.5.5 Target Size (Enhanced), AAA. 2.4.7 Focus Visible — AA и не новый критерий; 2.5.7 Dragging Movements — AA, новое в 2.2.'
        ],
        theory: [
          { title: 'Пороги Core Web Vitals', text: '75-й перцентиль: LCP ≤ 2,5 с — хорошо, больше — плохо; INP ≤ 200 мс — хорошо, больше — плохо; CLS ≤ 0,1 — хорошо, больше — плохо. CWV не входят в WCAG 2.2 AA: вердикт по AA для них — «не относится к AA».' },
          { title: 'Шпаргалка по кодам', text: '2.5.8 Target Size (Minimum) — AA (24×24). 2.5.5 Target Size (Enhanced) — AAA (44×44). 2.4.7 Focus Visible — AA (видимый фокус). 2.4.11 Focus Not Obscured (Minimum) — AA (фокус не перекрыт). 2.1.4 Character Key Shortcuts — A (отключение / переназначение / только на своём компоненте). 2.5.7 Dragging Movements — AA (альтернатива перетаскиванию). 1.4.1 Use of Color — A. 3.3.1 Error Identification — A (ошибка описана текстом). 4.1.2 Name, Role, Value — A.' },
          { title: 'Вердикты', text: '«Соответствует AA» — требование AA выполнено (например, цель 44×44 проходит 2.5.8). «Нарушение AA» — есть провал критерия A или AA. «Не относится к AA» — ситуация про метрику пользовательского опыта (CWV) или про черновик WCAG 3.0. «Нужно уточнить» — данных недостаточно для вывода.' },
          { title: 'Осторожно с ловушками', text: '44×44 — не требование AA. outline: none без замены — это 2.4.7, а не 2.4.11. Ошибка только цветом нарушает и 1.4.1, и 3.3.1. Провал черновика WCAG 3.0 ничего не говорит о соответствии WCAG 2.2 AA.' }
        ],
        hints: [
          'Сначала отделите критерии WCAG 2.2 AA (включая уровень A) от метрик Core Web Vitals и черновика WCAG 3.0.',
          'Помните: для AA минимум цели — 24×24 CSS px (2.5.8), а 44×44 — это AAA (2.5.5). Для LCP порог 2,5 с, для INP — 200 мс, для CLS — 0,1 по 75-му перцентилю.',
          'Если ошибка показана только цветом, подходят и 1.4.1, и 3.3.1 — принимается любой из двух кодов. Для CWV вердикт по AA — «не относится к AA».',
          'После зачёта откроется разбор каждой карточки; неверные карточки помечаются текстом «Ошибка», а не только цветом.'
        ],
        source: 'План А 2027; 00_Главный_отчёт (раздел «Доступность, закон и скорость интерфейса»); сверка 31.12.2026',
        modelNote: 'Детерминированный триаж по ключу; пороги и формулировки сверены с WCAG 2.2 и Core Web Vitals (75-й перцентиль) на 31.12.2026. Без сети и внешних ресурсов.',
        mount: mountTriage
      }
    ]
  });
})();
