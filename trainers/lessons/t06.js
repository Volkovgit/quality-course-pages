/* Занятие 6 (t06). Управление требованиями, трассировка и изменения.
 * Данные и кейсы — из отчёта «Занятие-08.md» §6.1–6.2 (перенесено в занятие 6 по плану А).
 * Классический автономный скрипт: встроенные данные и DOM, без сетевых запросов и динамического исполнения кода. */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  /* t06:pure:start */
  var T06_SOURCE = 'Занятие-08.md §6.1–6.2 (перенесено в занятие 6 по плану А); сверка 31.12.2026';

  var T06_BUILDS = { prev: '2.2.1', candidate: '2.3.0', baseline: '2.3' };

  var T06_REQS = [
    { id: 'R1', ver: 'v1', title: 'Заголовок первого уровня', criterion: 'Строка, начинающаяся ровно с «# » (с пробелом), превращается в <h1>…</h1> без удаления остальных пробелов; «#x» и «##» — не заголовок.' },
    { id: 'R3', ver: 'v2', title: 'Переносы строк и пустой документ', criterion: 'LF и CRLF дают одинаковый результат; пустой документ «» даёт «»; пустая строка внутри даёт <p></p>.' },
    { id: 'R4', ver: 'v1', title: 'Экранирование', criterion: 'Символы &, <, > выводятся как текст, а не как разметка.' },
    { id: 'P1', ver: 'v1', title: 'Ошибка сборки не разрушает результат', criterion: 'При ошибке сборки API отвечает HTTP 200 с {ok:false,error}; последняя успешная сборка output/presentation.html не затирается.' },
    { id: 'P2', ver: 'v1', title: 'Черновик сохраняется надёжно', criterion: 'Сохранение атомарное; чтение различает missing/ok/corrupted/error; повреждённый черновик не перезаписывается молча; API для missing/corrupted отвечает HTTP 200 {ok:false}.' },
    { id: 'S3', ver: 'v1', title: 'Повторная публикация', criterion: 'Повторная публикация того же документа обновляет версию; опубликованный HTML собирается из сохранённого черновика.' }
  ];

  var T06_TESTS = [
    { id: 'T-01', annotation: "test('R1: # с пробелом → h1; #x и ## — нет')", checks: 'R1: «# » с пробелом даёт h1; «#x» и «##» — не заголовок', prev: 'pass', cand: 'pass', runNote: '' },
    { id: 'T-02', annotation: "test('R3: CRLF и LF дают одинаковый HTML')", checks: 'R3: CRLF и LF дают одинаковый HTML', prev: 'fail', cand: 'pass', runNote: 'На 2.2.1 — fail (DEF-01); на 2.3.0 — pass после фикса.' },
    { id: 'T-03', annotation: "test('R3: пустой документ → \"\"; пустая строка → <p></p>')", checks: 'R3: пустой документ → «»; пустая строка → <p></p>', prev: 'pass', cand: 'pass', runNote: '' },
    { id: 'T-04', annotation: "test('R4: & < > экранируются')", checks: 'R4: &, <, > экранируются как текст', prev: 'none', cand: 'pass', runNote: 'На 2.2.1 прогона не было.' },
    { id: 'T-05', annotation: '', checks: 'API: ошибка сборки → HTTP 200, ok:false (без проверки сохранности прошлой сборки)', prev: 'pass', cand: 'none', runNote: 'Тест есть в коде, но в отчёт CI 2.3.0 не попал.' },
    { id: 'T-06', annotation: '', checks: 'API: при ошибке сборки прошлый output/presentation.html не затирается', prev: 'pass', cand: 'fail', runNote: 'На 2.3.0 — fail (DEF-02).' },
    { id: 'T-07', annotation: '', checks: 'API: missing/corrupted черновик → HTTP 200 ok:false, файл черновика не перезаписывается', prev: 'pass', cand: 'pass', runNote: '' },
    { id: 'T-08', annotation: '', checks: 'e2e: повторная публикация обновляет версию', prev: 'none', cand: 'none', runNote: 'Написан, в набор 2.3.0 не включён.' },
    { id: 'T-09', annotation: '', checks: 'e2e: иконка в шапке редактора отображается', prev: 'pass', cand: 'pass', runNote: 'Требование в RTM не указано.' }
  ];

  var T06_DEFECTS = [
    { id: 'DEF-01', status: 'Закрыт (исправлен в 2.3.0)', desc: 'CRLF ломал разделение слайдов; после фикса T-02 проходит на 2.3.0.', link: 'R3 / T-02', req: 'R3', test: 'T-02', open: false, blocker: false },
    { id: 'DEF-02', status: 'Открыт, блокер', desc: 'В 2.3.0 при ошибке сборки предпросмотр теряет последнюю успешную сборку (регрессия).', link: 'P1 / T-06', req: 'P1', test: 'T-06', open: true, blocker: true },
    { id: 'DEF-03', status: 'Открыт, minor', desc: 'Не отображается иконка в шапке редактора.', link: 'T-09; требования нет → вне области', req: '', test: 'T-09', open: true, blocker: false }
  ];

  var T06_REF_LINKS = { R1: ['T-01'], R3: ['T-02', 'T-03'], R4: ['T-04'], P1: ['T-05', 'T-06'], P2: ['T-07'], S3: ['T-08'] };
  var T06_BASIC_LINKS = { R1: ['T-01'], R3: ['T-02', 'T-03'], R4: ['T-04'], P1: ['T-05', 'T-06'], P2: ['T-07'], S3: [] };
  var T06_REF_ORPHAN = ['T-09'];

  var T06_RES_LABELS = { pass: 'pass', fail: 'fail', none: 'нет прогона' };

  var T06_STATUS_OPTIONS = [
    { id: 'confirmed', label: 'Подтверждено на нужной сборке' },
    { id: 'not_tested', label: 'Не проверено на версии (нет прогона на 2.3.0)' },
    { id: 'failed', label: 'Провал / блокер' },
    { id: 'out_of_scope', label: 'Вне области / уточнить' }
  ];

  var T06_STATUS_ROWS = [
    { id: 'R1', kind: 'req', title: 'Заголовок первого уровня', ref: 'confirmed' },
    { id: 'R3', kind: 'req', title: 'Переносы строк и пустой документ', ref: 'confirmed' },
    { id: 'R4', kind: 'req', title: 'Экранирование', ref: 'confirmed' },
    { id: 'P1', kind: 'req', title: 'Ошибка сборки не разрушает результат', ref: 'failed' },
    { id: 'P2', kind: 'req', title: 'Черновик сохраняется надёжно', ref: 'confirmed' },
    { id: 'S3', kind: 'req', title: 'Повторная публикация', ref: 'not_tested' },
    { id: 'T-09', kind: 'orphan-test', title: 'e2e: иконка в шапке редактора (сирота, без требования)', ref: 'out_of_scope' },
    { id: 'DEF-03', kind: 'orphan-defect', title: 'иконка не отображается (сирота, без требования)', ref: 'out_of_scope' }
  ];

  var T06_VERDICTS = [
    { id: 'hold', label: 'Не выпускать' },
    { id: 'conditional', label: 'Выпустить при условиях' },
    { id: 'release', label: 'Выпускать' }
  ];

  var T06_CONDITION_OPTIONS = [
    { id: 'def02', label: 'Закрыть DEF-02 и перепроверить T-06 на 2.3.0', correct: true },
    { id: 't05', label: 'Прогнать T-05 на 2.3.0 (подтвердить выполнение P1)', correct: true },
    { id: 't08', label: 'Прогнать T-08 на 2.3.0 (подтвердить выполнение S3)', correct: true },
    { id: 'bind09', label: 'Привязать T-09 к S3, чтобы «закрыть» требование', correct: false },
    { id: 'def03', label: 'Закрыть DEF-03 (minor, вне области)', correct: false },
    { id: 'rerun11', label: 'Перепрогнать T-01 на 2.2.1', correct: false }
  ];

  var T06_IMPACT_REQS = ['P1', 'P2'];

  var T06_TEST_ACTIONS = [
    { id: 'keep', label: 'Не трогать' },
    { id: 'update', label: 'Обновить ожидания (200 → 422)' },
    { id: 'recheck', label: 'Перепроверить после фикса' }
  ];

  var T06_REF_TEST_ACTIONS = {
    'T-01': 'keep', 'T-02': 'keep', 'T-03': 'keep', 'T-04': 'keep',
    'T-05': 'update', 'T-06': 'recheck', 'T-07': 'update', 'T-08': 'keep', 'T-09': 'keep'
  };

  var T06_NEW_TEST_OPTIONS = [
    { id: 'line422', label: '422 + номер строки (line) при незакрытом fence', correct: true },
    { id: 'missing422', label: '422 для отсутствующего или повреждённого черновика', correct: true },
    { id: 'e2e422', label: 'e2e: ошибка показана пользователю, предпросмотр не открывается', correct: true },
    { id: 'nested', label: 'Поддержка вложенных списков в парсере', correct: false },
    { id: 'icon', label: 'Отображение иконки в шапке редактора', correct: false },
    { id: 'republish', label: 'Повторная публикация документа (S3)', correct: false }
  ];

  var T06_ARTIFACT_OPTIONS = [
    { id: 'srv_build', label: 'Серверный обработчик POST /api/build (server.js)', correct: true },
    { id: 'srv_preview', label: 'Серверный обработчик POST /api/preview (server.js)', correct: true },
    { id: 'client', label: 'Клиентские обработчики fetch и экран предпросмотра', correct: true },
    { id: 'readme', label: 'README / раздел API-контракта', correct: true },
    { id: 'parser', label: 'Парсер Markdown и экранирование (renderB)', correct: false },
    { id: 'publish', label: 'Обработчик публикации /api/publish и иконка в шапке', correct: false }
  ];

  var T06_DEFECT_DEP_OPTIONS = [
    { id: 'DEF-02', label: 'DEF-02 — сначала исправить блокер; CR делать после или вместе с фиксом', correct: true },
    { id: 'DEF-03', label: 'DEF-03 — включить minor-дефект иконки в объём CR', correct: false },
    { id: 'DEF-01', label: 'DEF-01 — вернуть CRLF-регрессию', correct: false },
    { id: 'none', label: 'Зависимостей от дефектов нет', correct: false }
  ];

  var T06_COMPAT_PLAN_OPTIONS = [
    { id: 'together', label: 'Обновить UI и API одновременно (один репозиторий), отметить breaking change в release notes' },
    { id: 'versioned', label: 'Дать версию/переходный период для внешних клиентов и предупредить о breaking change' },
    { id: 'none', label: 'Ничего не делать: 422 обратно совместим с 200' }
  ];

  var T06_ESTIMATE_OPTIONS = [
    { id: 'S', label: 'S — до половины дня' },
    { id: 'M', label: 'M — 1–2 дня с ревью и регрессией' },
    { id: 'L', label: 'L — больше недели' }
  ];

  var T06_CR_DECISION_OPTIONS = [
    { id: 'accept_after_fix', label: 'Принять и делать после/вместе с исправлением DEF-02' },
    { id: 'defer_after_fix', label: 'Отложить до исправления DEF-02' },
    { id: 'accept_now', label: 'Принять сразу, не дожидаясь фикса DEF-02' },
    { id: 'reject', label: 'Отклонить: изменение слишком рискованное' }
  ];

  var T06_APPROVER_OPTIONS = [
    { id: 'po_only', label: 'Только владелец продукта (PO)' },
    { id: 'po_lead', label: 'PO + тимлид (мини-CCB)' },
    { id: 'architect', label: 'Только архитектор' },
    { id: 'sponsor', label: 'Спонсор' }
  ];

  var T06_BASIC_IMPACT_ITEMS = [
    { id: 'b1', short: 'P1 — поднять версию v1→v2', text: 'Требование P1 — поднять версию v1→v2: меняется контракт ошибки сборки (200 → 422).', correct: true },
    { id: 'b2', short: 'P2 — поднять версию v1→v2', text: 'Требование P2 — поднять версию v1→v2: общий контракт «HTTP 200 при ошибке» меняется на 422 для missing/corrupted черновика.', correct: true },
    { id: 'b3', short: 'R1, R3, R4 — тоже поднять версии', text: 'Требования R1, R3, R4 — тоже поднять версии: CR-08 затрагивает парсер и экранирование.', correct: false },
    { id: 'b4', short: 'T-05 и T-07 — обновить ожидания на 422', text: 'Тесты T-05 и T-07 — обновить ожидания с 200 на 422 (иначе они закрепят старый контракт или упадут).', correct: true },
    { id: 'b5', short: 'T-06 — перепроверить после фикса DEF-02', text: 'Тест T-06 — перепроверить сохранность прошлой сборки после исправления DEF-02.', correct: true },
    { id: 'b6', short: 'T-09 и DEF-03 — включить в impact set', text: 'Тест T-09 и дефект DEF-03 — включить в impact set: иконка в шапке тоже относится к ошибкам.', correct: false },
    { id: 'b7', short: 'Код и документация: /api/build, /api/preview, клиент, README/API', text: 'Код и документация: серверные обработчики /api/build и /api/preview, клиентский fetch и экран предпросмотра, README / раздел API-контракта.', correct: true },
    { id: 'b8', short: 'DEF-02 — сначала исправить блокер', text: 'Дефект DEF-02 — сначала исправить блокер; CR-08 делать после или вместе с фиксом.', correct: true },
    { id: 'b9', short: 'Совместимость: контракт меняется, обновить UI+API', text: 'Совместимость: CR меняет контракт для существующих клиентов; обновить UI и API одновременно (или дать версию/предупреждение внешним клиентам).', correct: true },
    { id: 'b10', short: 'Новые тесты: 422+line, 422 missing/corrupted, e2e UI', text: 'Новые тесты: 422 + line при незакрытом fence; 422 при missing/corrupted; e2e «ошибка показана, предпросмотр не открывается».', correct: true }
  ];

  var T06_RUBRIC_COURT = [
    'Назван вердикт и причина: блокер P1 (DEF-02, T-06 fail) и непроверенное S3 (T-08).',
    'Указано, что старый pass на 2.2.1 не считается доказательством для 2.3.0.',
    'Указано, что открытый DEF-02 блокирует выпуск до фикса и перепрогона.',
    'Для CR-08 названы обратная совместимость (200 → 422) и обновление тестов T-05, T-07 (T-06 — перепроверить).',
    'Назван хотя бы один риск: клиент не обрабатывает 422, утечка текста ошибки, конфликт с DEF-02.'
  ];

  var T06_DETECTOR_STATUS_OPTIONS = [
    { id: 'confirmed', label: 'Подтверждено на нужной сборке' },
    { id: 'not_tested', label: 'Не проверено на версии (тест написан, но не прогонялся на 2.3.0)' },
    { id: 'failed', label: 'Провал / блокер' },
    { id: 'false_link', label: 'Фантомная связь или неверный оракул' }
  ];

  var T06_DETECTOR_REASON_OPTIONS = [
    { id: 'fresh_pass', label: 'Нужный тест релевантен и прошёл на кандидатной сборке 2.3.0' },
    { id: 'stale', label: 'На 2.3.0 прогона нет: есть только старый результат на 2.2.1 или тест не запускался' },
    { id: 'red', label: 'На 2.3.0 тест красный и/или открыт блокирующий дефект' },
    { id: 'wrong_oracle', label: 'Тест проверяет другое свойство, а не заявленное в требовании' },
    { id: 'phantom', label: 'Артефакт (тест) с таким ID не существует в репозитории и CI' }
  ];

  var T06_DETECTOR_ACTION_OPTIONS = [
    { id: 'release', label: 'В релиз (по этой строке)' },
    { id: 'fix', label: 'Доработать: получить недостающее доказательство' },
    { id: 'clarify', label: 'Уточнить связь в RTM' }
  ];

  var T06_DETECTOR_MISSING_OPTIONS = [
    { id: 'run', label: 'Прогон на кандидатной сборке 2.3.0' },
    { id: 'property', label: 'Тест на нужное свойство (оракул)' },
    { id: 'exists', label: 'Существование артефакта (теста) в репозитории и CI' },
    { id: 'fixdef', label: 'Исправление дефекта и перепрогон' },
    { id: 'enough', label: 'Доказательств достаточно' }
  ];

  var T06_DETECTOR_FIELD_LABELS = {
    status: 'Статус', reason: 'Обоснование', action: 'Действие', missing: 'Не хватает доказательства'
  };

  var T06_DETECTOR_CARDS = [
    {
      id: 1, row: 'R1 ← T-01', rtm: 'в RTM: «покрыто»',
      evidence: 'T-01: pass на 2.3.0 (кандидат). Тест проверяет «# » с пробелом против «#x» и «##».',
      status: 'confirmed', reason: 'fresh_pass', action: 'release', missing: 'enough',
      why: 'Тест T-01 релевантен R1 и прошёл на кандидатной сборке 2.3.0. Для подтверждения R1 доказательств достаточно.'
    },
    {
      id: 2, row: 'P1 ← T-05', rtm: 'в RTM: «покрыто»',
      evidence: 'T-05: pass на 2.2.1; на 2.3.0 прогона нет (в отчёт CI не попал). Тест проверяет HTTP 200 и ok:false при ошибке сборки.',
      status: 'not_tested', reason: 'stale', action: 'fix', missing: 'run',
      why: 'Pass T-05 получен на старой сборке 2.2.1, а на кандидатной 2.3.0 прогона нет. Старый результат не доказывает новую сборку — статус «покрыто» в RTM ложный.'
    },
    {
      id: 3, row: 'R3 ← T-02', rtm: 'в RTM: «покрыто»',
      evidence: 'T-02: fail на 2.2.1, pass на 2.3.0. DEF-01 (CRLF ломал разделение слайдов) закрыт после фикса на 2.3.0.',
      status: 'confirmed', reason: 'fresh_pass', action: 'release', missing: 'enough',
      why: 'Fail на 2.2.1 был связан с DEF-01; после фикса на 2.3.0 тест зелёный, дефект закрыт с проверкой. Красный на старой сборке не блокер.'
    },
    {
      id: 4, row: 'P1 ← T-06', rtm: 'в RTM: «покрыто»',
      evidence: 'T-06: fail на 2.3.0. DEF-02 открыт, блокер: при ошибке сборки предпросмотр теряет последнюю успешную сборку.',
      status: 'failed', reason: 'red', action: 'fix', missing: 'fixdef',
      why: 'На кандидатной 2.3.0 тест красный, а DEF-02 открыт и помечен как блокер. Нужно исправить дефект и перепрогнать тест до выпуска.'
    },
    {
      id: 5, row: 'S3 ← T-08', rtm: 'в RTM: «покрыто»',
      evidence: 'T-08 (e2e повторной публикации) есть в коде, но в набор CI 2.3.0 не включён и не запускался.',
      status: 'not_tested', reason: 'stale', action: 'fix', missing: 'run',
      why: 'T-08 написан, но на 2.3.0 не запускался. Наличие теста в коде — не доказательство; нужен прогон на кандидатной сборке.'
    },
    {
      id: 6, row: 'R4 ← T-09', rtm: 'в RTM: «покрыто T-09»',
      evidence: 'T-09 — e2e «иконка в шапке редактора отображается», pass на 2.2.1 и 2.3.0. Проверки экранирования &, <, > в T-09 нет.',
      status: 'false_link', reason: 'wrong_oracle', action: 'clarify', missing: 'property',
      why: 'T-09 проверяет иконку в шапке, а не экранирование R4. Связь в RTM не подтверждается оракулом теста: T-09 — сирота, R4 остаётся без теста.'
    },
    {
      id: 7, row: 'P2 ← T-10', rtm: 'в RTM: «покрыто T-10»',
      evidence: 'Теста T-10 нет ни в репозитории, ни в отчёте CI 2.3.0: поиск по коду и CI не находит ни одного прогона T-10.',
      status: 'false_link', reason: 'phantom', action: 'clarify', missing: 'exists',
      why: 'Теста T-10 нет ни в репозитории, ни в CI: связь нарисована в RTM, но артефакт не существует. Это фантомная трассировка; P2 остаётся непроверенным.'
    },
    {
      id: 8, row: 'P2 ← T-11', rtm: 'в RTM: «покрыто T-11»',
      evidence: 'T-11 «страница открывается без ошибок»: pass на 2.3.0. Привязан к P2 как доказательство атомарного сохранения черновика.',
      status: 'false_link', reason: 'wrong_oracle', action: 'fix', missing: 'property',
      why: 'T-11 зелёный, но проверяет лишь открытие страницы, а не атомарное сохранение и защиту повреждённого черновика из P2. Неверный оракул создаёт ложное покрытие.'
    }
  ];

  var T06_DETECTOR_BASIC_IDS = [1, 2, 3, 4, 6];
  var T06_DETECTOR_ALL_IDS = [1, 2, 3, 4, 5, 6, 7, 8];

  function t06Unique(arr) {
    var out = [];
    (arr || []).forEach(function (v) {
      var s = String(v);
      if (out.indexOf(s) === -1) out.push(s);
    });
    out.sort();
    return out;
  }

  function t06ById(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function t06OptionLabel(options, id) {
    for (var i = 0; i < options.length; i++) if (options[i].id === id) return options[i].label;
    return id === undefined || id === null || id === '' ? '— не выбрано —' : String(id);
  }

  function t06ReqById(id) { return t06ById(T06_REQS, id); }
  function t06TestById(id) { return t06ById(T06_TESTS, id); }

  function t06EmptyImpact() {
    return {
      basicChecklist: [], reqs: [], testActions: {}, newTests: [], artifacts: [],
      defectDep: '', compatMarked: false, compatPlan: '', compatComment: '',
      estimate: '', decision: '', approver: ''
    };
  }

  function t06RefLinksFor(level) {
    var out = {};
    T06_REQS.forEach(function (r) {
      var src = level === 'basic' ? T06_BASIC_LINKS : null;
      out[r.id] = src && src[r.id] ? src[r.id].slice() : [];
    });
    return out;
  }

  /* ---- Проверка связей RTM ---- */

  function t06EvaluateLinks(links, orphan) {
    links = links || {};
    orphan = orphan || [];
    var errors = [];
    var rowErrors = {};
    function add(row, msg) {
      if (!rowErrors[row]) rowErrors[row] = [];
      if (rowErrors[row].indexOf(msg) === -1) rowErrors[row].push(msg);
      errors.push({ row: row, message: msg });
    }
    var placement = {};
    function place(testId, where) {
      if (!placement[testId]) placement[testId] = [];
      placement[testId].push(where);
    }
    T06_REQS.forEach(function (r) {
      t06Unique(links[r.id] || []).forEach(function (t) { place(t, r.id); });
    });
    t06Unique(orphan).forEach(function (t) { place(t, 'orphan'); });
    Object.keys(placement).forEach(function (t) {
      if (placement[t].length > 1) {
        var whereText = placement[t].map(function (w) { return w === 'orphan' ? 'вне области' : w; }).join(', ');
        add('test:' + t, t + ': выбран сразу в нескольких местах (' + whereText + '). Один тест — одна строка RTM или «вне области».');
      }
    });
    T06_REQS.forEach(function (r) {
      var got = t06Unique(links[r.id] || []);
      var ref = T06_REF_LINKS[r.id];
      var missing = ref.filter(function (t) { return got.indexOf(t) === -1; });
      var extra = got.filter(function (t) { return ref.indexOf(t) === -1; });
      if (!got.length) {
        add(r.id, r.id + ': связей нет. Найдите тест или тесты, которые проверяют именно это требование.');
      } else {
        if (missing.length) add(r.id, r.id + ': не хватает связей (' + missing.length + '). Проверьте, все ли тесты, относящиеся к этому требованию, отмечены.');
        if (extra.length) add(r.id, r.id + ': лишняя связь — ' + extra.join(', ') + '. Проверьте, что этот тест проверяет именно ' + r.id + '.');
      }
    });
    var orph = t06Unique(orphan);
    var wrongOrph = orph.filter(function (t) { return T06_REF_ORPHAN.indexOf(t) === -1; });
    var missingOrph = T06_REF_ORPHAN.filter(function (t) { return orph.indexOf(t) === -1; });
    wrongOrph.forEach(function (t) {
      add('orphan', 'Вне области: ' + t + ' — не сирота: этот тест проверяет требование, найдите его.');
    });
    if (missingOrph.length) {
      add('orphan', 'Вне области: отметьте тест, который не привязан ни к одному требованию (сироту), или оставьте строку пустой, если сирот нет.');
    }
    return { ok: errors.length === 0, errors: errors, rows: rowErrors };
  }

  function t06RowErrorMap(res) {
    var map = {};
    res.errors.forEach(function (e) {
      var row = e.row;
      if (row.indexOf('test:') === 0) {
        // ошибка дубля относится к тесту: подсветим все строки, где он выбран, через текст сообщения
        return;
      }
      map[row] = (map[row] || 0) + 1;
    });
    return map;
  }

  /* ---- Доказательства для шага статусов ---- */

  function t06StatusEvidence(links) {
    links = links || {};
    var out = {};
    T06_REQS.forEach(function (r) {
      var testIds = t06Unique(links[r.id] || []);
      var parts = testIds.map(function (tid) {
        var t = t06TestById(tid);
        if (!t) return tid;
        return tid + ': 2.2.1 — ' + (T06_RES_LABELS[t.prev] || t.prev) + ', 2.3.0 — ' + (T06_RES_LABELS[t.cand] || t.cand);
      });
      var defs = T06_DEFECTS.filter(function (d) { return d.req === r.id; }).map(function (d) {
        return d.id + ' — ' + d.status.toLowerCase();
      });
      out[r.id] = (parts.length ? parts.join('; ') : 'связанных тестов нет') +
        (defs.length ? '; дефекты: ' + defs.join('; ') : '; дефектов по требованию нет');
    });
    out['T-09'] = 'Тест T-09: e2e «иконка в шапке редактора отображается»; 2.3.0 — pass; требование не указано.';
    out['DEF-03'] = 'Дефект DEF-03: открыт, minor; требование не указано.';
    return out;
  }

  /* ---- Проверка статусов и вердикта ---- */

  function t06StatusHint(rowId, val) {
    if (!val) return 'Статус для ' + rowId + ' не выбран.';
    if (rowId === 'P1') return 'P1: проверьте, был ли T-05 прогнан на 2.3.0 и что показал T-06 на 2.3.0; учтите открытый DEF-02.';
    if (rowId === 'S3') return 'S3: тест T-08 есть в коде, но есть ли его прогон в отчёте CI 2.3.0?';
    if (rowId === 'R3') return 'R3: T-02 был fail на 2.2.1, но что он показал на 2.3.0 и закрыт ли DEF-01?';
    if (rowId === 'R1' || rowId === 'R4' || rowId === 'P2') return rowId + ': есть ли pass нужного теста именно на 2.3.0?';
    if (rowId === 'T-09') return 'T-09: есть ли у этого теста связанное требование в RTM?';
    if (rowId === 'DEF-03') return 'DEF-03: есть ли у этого дефекта связанное требование?';
    return 'Проверьте доказательство для ' + rowId + '.';
  }

  function t06EvaluateStatuses(input, level) {
    input = input || {};
    var statuses = input.statuses || {};
    var errors = [];
    var wrongRows = [];
    T06_STATUS_ROWS.forEach(function (row) {
      var got = statuses[row.id];
      if (got !== row.ref) {
        wrongRows.push(row.id);
        errors.push({ row: row.id, message: row.id + ': «' + (got ? t06OptionLabel(T06_STATUS_OPTIONS, got) : 'статус не выбран') + '». ' + t06StatusHint(row.id, got) });
      }
    });
    var verdict = input.verdict || '';
    if (verdict === 'release') {
      errors.push({ row: 'verdict', message: 'Вердикт «Выпускать» неверен: P1 — блокер (DEF-02 открыт, T-06 fail), S3 не проверено на 2.3.0.' });
    } else if (verdict !== 'hold' && verdict !== 'conditional') {
      errors.push({ row: 'verdict', message: 'Вердикт о выпуске не выбран.' });
    }
    if (verdict === 'conditional') {
      var chosen = t06Unique(input.conditions || []);
      var correct = T06_CONDITION_OPTIONS.filter(function (o) { return o.correct; }).map(function (o) { return o.id; });
      var extra = chosen.filter(function (id) { return correct.indexOf(id) === -1; });
      var missing = correct.filter(function (id) { return chosen.indexOf(id) === -1; });
      if (extra.length) errors.push({ row: 'conditions', message: 'Условия выпуска: лишние пункты (' + extra.length + '). Условия должны быть минимальными и закрывать только блокер P1 и непроверенное S3.' });
      if (missing.length) errors.push({ row: 'conditions', message: 'Условия выпуска: не хватает обязательных пунктов (' + missing.length + '): что сделать с DEF-02/T-06, T-05 и T-08.' });
    }
    var reasoning = String(input.reasoning || '').trim();
    if (reasoning.length < 10) {
      errors.push({ row: 'reasoning', message: 'Обоснование вердикта: напишите 1–2 предложения (не менее 10 символов). Текст не оценивается по ключевым словам, но нужен для досье.' });
    }
    if (level === 'advanced' && verdict === 'conditional') {
      var condText = String(input.conditionsText || '').trim();
      if (condText.length < 10) errors.push({ row: 'conditionsText', message: 'Условия выпуска (текст): сформулируйте условия для журнала CR (не менее 10 символов).' });
    }
    return { ok: errors.length === 0, errors: errors, wrongRows: wrongRows };
  }

  /* ---- Проверка impact set для CR-08 ---- */

  function t06EvaluateImpact(impact, level) {
    impact = impact || {};
    var errors = [];
    var missed = [];
    var extra = [];
    var groups = [];
    function add(msg) { errors.push(msg); }
    function group(id, label, ok) { groups.push({ id: id, label: label, ok: !!ok }); }

    var estOk = impact.estimate === 'S' || impact.estimate === 'M';
    if (!estOk) add('Оценка: CR-08 — небольшое изменение (S или M, 1–2 дня с ревью и регрессией); вариант L завышен.');
    var decOk = impact.decision === 'accept_after_fix' || impact.decision === 'defer_after_fix';
    if (!decOk) add('Решение по CR-08: принять после/вместе с исправлением DEF-02 или отложить до его фикса; принимать сразу при открытом блокере или отклонять не нужно.');
    var appOk = impact.approver === 'po_lead';
    if (!appOk) add('Согласующий: класс B/C — PO + тимлид (мини-CCB), а не PO единолично, не архитектор и не спонсор.');

    if (level === 'basic') {
      var sel = t06Unique(impact.basicChecklist || []);
      T06_BASIC_IMPACT_ITEMS.forEach(function (item) {
        var on = sel.indexOf(item.id) !== -1;
        if (on && !item.correct) {
          extra.push(item.text);
          add('Лишний пункт impact set: «' + item.short + '».');
        }
        if (!on && item.correct) {
          missed.push(item.text);
          add('Пропущен обязательный пункт impact set: «' + item.short + '».');
        }
      });
      var has = function (id) { return sel.indexOf(id) !== -1; };
      group('reqs', 'Требования', has('b1') && has('b2') && !has('b3'));
      group('tests', 'Тесты T-05/T-07 и T-06', has('b4') && has('b5'));
      group('orphans', 'Сироты T-09/DEF-03', !has('b6'));
      group('artifacts', 'Код и документация', has('b7'));
      group('defect', 'Зависимость DEF-02', has('b8'));
      group('compat', 'Совместимость', has('b9'));
      group('newtests', 'Новые тесты', has('b10'));
    } else {
      var reqs = t06Unique(impact.reqs || []);
      var reqMissing = T06_IMPACT_REQS.filter(function (id) { return reqs.indexOf(id) === -1; });
      var reqExtra = reqs.filter(function (id) { return T06_IMPACT_REQS.indexOf(id) === -1; });
      reqMissing.forEach(function (id) {
        missed.push('Требование ' + id);
        add('Не отмечено затронутое требование ' + id + ': CR-08 меняет общий контракт «HTTP 200 при ошибке» — это затрагивает и P1, и P2.');
      });
      reqExtra.forEach(function (id) {
        extra.push('Требование ' + id);
        add('Лишнее требование ' + id + ': R1/R3/R4 — чистые функции парсера и экранирования, S3 — успешный путь публикации; CR-08 их не меняет.');
      });
      group('reqs', 'Требования', reqMissing.length === 0 && reqExtra.length === 0);

      var ta = impact.testActions || {};
      var testOk = true;
      T06_TESTS.forEach(function (t) {
        var ref = T06_REF_TEST_ACTIONS[t.id];
        var got = ta[t.id] || '';
        if (got !== ref) {
          testOk = false;
          if (t.id === 'T-05') add('T-05: ожидает HTTP 200 при ошибке сборки — ожидания нужно обновить на 422.');
          else if (t.id === 'T-07') add('T-07: ожидает HTTP 200 для missing/corrupted — ожидания нужно обновить на 422.');
          else if (t.id === 'T-06') add('T-06: падает из-за DEF-02; после фикса его нужно перепроверить, а не менять ожидания под 422.');
          else add(t.id + ': этот тест не проверяет контракт ошибок — в рамках CR-08 его трогать не нужно.');
          if (ref === 'update' || ref === 'recheck') {
            missed.push(t.id + ' — ' + (ref === 'update' ? 'обновить ожидания (200 → 422)' : 'перепроверить после фикса DEF-02'));
          }
          if (got === 'update' || got === 'recheck') {
            extra.push(t.id + ' — лишнее действие «' + t06OptionLabel(T06_TEST_ACTIONS, got) + '»');
          }
        }
      });
      group('testActions', 'Действия с тестами', testOk);

      var nt = t06Unique(impact.newTests || []);
      var ntCorrect = T06_NEW_TEST_OPTIONS.filter(function (o) { return o.correct; }).map(function (o) { return o.id; });
      var ntMissing = ntCorrect.filter(function (id) { return nt.indexOf(id) === -1; });
      var ntExtra = nt.filter(function (id) { return ntCorrect.indexOf(id) === -1; });
      ntMissing.forEach(function (id) {
        missed.push('Новый тест: ' + t06OptionLabel(T06_NEW_TEST_OPTIONS, id));
        add('Не хватает нового теста: ' + t06OptionLabel(T06_NEW_TEST_OPTIONS, id) + '.');
      });
      ntExtra.forEach(function (id) {
        extra.push('Лишний новый тест: ' + t06OptionLabel(T06_NEW_TEST_OPTIONS, id));
        add('Лишний новый тест: ' + t06OptionLabel(T06_NEW_TEST_OPTIONS, id) + ' — к контракту 422 не относится.');
      });
      group('newTests', 'Новые тесты', ntMissing.length === 0 && ntExtra.length === 0);

      var art = t06Unique(impact.artifacts || []);
      var artCorrect = T06_ARTIFACT_OPTIONS.filter(function (o) { return o.correct; }).map(function (o) { return o.id; });
      var artMissing = artCorrect.filter(function (id) { return art.indexOf(id) === -1; });
      var artExtra = art.filter(function (id) { return artCorrect.indexOf(id) === -1; });
      artMissing.forEach(function (id) {
        missed.push('Артефакт: ' + t06OptionLabel(T06_ARTIFACT_OPTIONS, id));
        add('Не отмечен обязательный артефакт: ' + t06OptionLabel(T06_ARTIFACT_OPTIONS, id) + '.');
      });
      artExtra.forEach(function (id) {
        extra.push('Лишний артефакт: ' + t06OptionLabel(T06_ARTIFACT_OPTIONS, id));
        add('Лишний артефакт: ' + t06OptionLabel(T06_ARTIFACT_OPTIONS, id) + ' — CR-08 его не затрагивает.');
      });
      group('artifacts', 'Код и документация', artMissing.length === 0 && artExtra.length === 0);

      var depOk = impact.defectDep === 'DEF-02';
      if (!depOk) {
        if (impact.defectDep === 'DEF-03') add('DEF-03 (minor, вне области) не зависимость CR-08: его не нужно включать в объём.');
        else if (impact.defectDep === 'DEF-01') add('DEF-01 уже закрыт исправлением в 2.3.0; возвращать CRLF-регрессию не нужно.');
        else add('DEF-02 — открытый блокер: CR-08 на контракт ошибок нельзя делать раньше исправления или отдельно от него.');
      }
      group('defect', 'Зависимость DEF-02', depOk);

      var planOk = impact.compatPlan === 'together' || impact.compatPlan === 'versioned';
      var comment = String(impact.compatComment || '').trim();
      if (impact.compatMarked !== true) add('Совместимость: отметьте, что CR-08 меняет контракт для существующих клиентов (200 + ok:false → 422).');
      if (!planOk) add('План совместимости: одновременно обновить UI и API (один репозиторий) или дать версию/переходный период внешним клиентам; 422 не обратно совместим с 200.');
      if (comment.length < 10) add('План совместимости и отката: опишите его текстом (не менее 10 символов) — проверит преподаватель по рубрике.');
      group('compat', 'Совместимость', impact.compatMarked === true && planOk && comment.length >= 10);
    }

    group('estimate', 'Оценка S–M', estOk);
    group('decision', 'Решение по CR', decOk);
    group('approver', 'Согласующий', appOk);
    return { ok: errors.length === 0, errors: errors, missed: missed, extra: extra, groups: groups };
  }

  /* ---- Детектор: ключи и подсчёт ---- */

  function t06DetectorCard(id) {
    for (var i = 0; i < T06_DETECTOR_CARDS.length; i++) if (T06_DETECTOR_CARDS[i].id === id) return T06_DETECTOR_CARDS[i];
    return null;
  }

  function t06DetectorDeck(level) {
    var ids = level === 'advanced' ? T06_DETECTOR_ALL_IDS : T06_DETECTOR_BASIC_IDS;
    return ids.map(function (id) { return t06DetectorCard(id); });
  }

  function t06DetectorFields(level) {
    return level === 'advanced' ? ['status', 'reason', 'action', 'missing'] : ['status', 'reason'];
  }

  function t06DetectorAnswerLabel(field, value) {
    var list = field === 'status' ? T06_DETECTOR_STATUS_OPTIONS
      : field === 'reason' ? T06_DETECTOR_REASON_OPTIONS
      : field === 'action' ? T06_DETECTOR_ACTION_OPTIONS
      : T06_DETECTOR_MISSING_OPTIONS;
    return t06OptionLabel(list, value || '');
  }

  function t06EvalDetectorAnswer(card, ans, level) {
    var fields = t06DetectorFields(level);
    var wrong = [];
    fields.forEach(function (f) {
      var got = ans && ans[f] ? ans[f] : '';
      if (got !== card[f]) wrong.push({ field: f, got: got, expected: card[f] });
    });
    return { fields: fields, wrong: wrong, ok: wrong.length === 0 };
  }

  function t06DetectorScore(answers, level) {
    answers = answers || {};
    var ids = (level === 'advanced' ? T06_DETECTOR_ALL_IDS : T06_DETECTOR_BASIC_IDS).slice();
    var fields = t06DetectorFields(level);
    var out = {
      level: level, total: ids.length * fields.length, correct: 0, checked: 0, cards: ids.length,
      byField: {}, wrongCards: [], mandatory: level === 'advanced' ? [2, 5, 7] : [2, 6],
      mandatoryOk: true, pass: false
    };
    fields.forEach(function (f) { out.byField[f] = { correct: 0, total: ids.length }; });
    ids.forEach(function (id) {
      var card = t06DetectorCard(id);
      var ans = answers[id] || answers[String(id)] || null;
      var isMandatory = out.mandatory.indexOf(id) !== -1;
      if (!ans || !ans.checked) {
        if (isMandatory) out.mandatoryOk = false;
        return;
      }
      out.checked += 1;
      var ev = t06EvalDetectorAnswer(card, ans, level);
      var wrongFields = ev.wrong.map(function (w) { return w.field; });
      fields.forEach(function (f) {
        if (wrongFields.indexOf(f) === -1) out.byField[f].correct += 1;
      });
      out.correct += fields.length - wrongFields.length;
      if (wrongFields.length) out.wrongCards.push({ id: id, fields: wrongFields });
      if (isMandatory) {
        // «Решение» по обязательной карточке — статус и действие (в базовом уровне — статус и обоснование).
        var decisive = level === 'advanced' ? ['status', 'action'] : fields;
        if (wrongFields.some(function (f) { return decisive.indexOf(f) !== -1; })) out.mandatoryOk = false;
      }
    });
    if (level === 'advanced') {
      var core = out.byField.status.correct + out.byField.action.correct;
      var evidence = out.byField.reason.correct + out.byField.missing.correct;
      out.core = { correct: core, total: 16 };
      out.evidence = { correct: evidence, total: 16 };
      out.pass = out.checked === ids.length && core >= 12 && out.mandatoryOk && evidence >= 10;
    } else {
      out.pass = out.checked === ids.length && out.correct >= 8 && out.mandatoryOk;
    }
    return out;
  }

  /* ---- Сборка результатов для досье ---- */

  function t06CourtResult(state) {
    var levelLabel = state.level === 'advanced' ? 'усложнённый' : 'базовый';
    var fail = state.fail || {};
    var mistakes = (fail.links || 0) + (fail.statuses || 0) + (fail.impact || 0);
    var verdict = state.verdict === 'conditional' ? 'conditional' : 'hold';
    var verdictShort = verdict === 'hold' ? 'не выпускать' : 'выпустить при условиях';
    var impactRes = t06EvaluateImpact(state.impact, state.level);
    var groupsOk = impactRes.groups.filter(function (g) { return g.ok; }).length;
    var impactText;
    if (state.level === 'basic') {
      var sel = t06Unique((state.impact && state.impact.basicChecklist) || []);
      var picked = T06_BASIC_IMPACT_ITEMS.filter(function (i) { return sel.indexOf(i.id) !== -1; }).map(function (i) { return i.short; });
      impactText = 'чек-лист: ' + (picked.join('; ') || 'ничего не отмечено');
    } else {
      var imp = state.impact || {};
      var reqs = t06Unique(imp.reqs || []);
      var acts = T06_TESTS.filter(function (t) { return imp.testActions && imp.testActions[t.id] && imp.testActions[t.id] !== 'keep'; }).map(function (t) { return t.id + ' — ' + t06OptionLabel(T06_TEST_ACTIONS, imp.testActions[t.id]); });
      impactText = 'требования [' + reqs.join(', ') + ']; тесты [' + (acts.join('; ') || 'без изменений') + ']; решение — ' + t06OptionLabel(T06_CR_DECISION_OPTIONS, imp.decision) + '; согласующий — ' + t06OptionLabel(T06_APPROVER_OPTIONS, imp.approver);
    }
    var observed = 'Уровень: ' + levelLabel + '. RTM build 2.3.0: связи проверены, статусы 8/8, вердикт — ' + verdictShort +
      '. Impact CR-08: ' + impactText + '. Ошибок в проверках: ' + mistakes + '.';
    var expected = 'На build 2.3.0 подтверждены R1, R3, R4, P2; P1 — провал/блокер (T-05 без прогона на 2.3.0, T-06 fail, DEF-02 открыт); S3 — не проверено на версии (T-08 без прогона); T-09 и DEF-03 — вне области. Вердикт: не выпускать или выпустить при условиях (закрыть DEF-02 и перепроверить T-06, прогнать T-05 и T-08 на 2.3.0). CR-08: impact set {P1, P2}; T-05 и T-07 обновить, T-06 перепроверить; код/доки — /api/build, /api/preview, клиент, README/API; DEF-02 сначала исправить; совместимость отмечена; оценка S–M; согласующий PO + тимлид (мини-CCB).';
    var entry = {
      type: 'finding',
      method: 'rtm-impact-analysis',
      requirementOrRisk: {
        text: 'Кандидат build 2.3.0 (baseline 2.3): P1 — провал/блокер (T-05 без прогона на 2.3.0, T-06 fail, DEF-02 открыт); S3 — не проверено на версии (T-08 без прогона); CR-08 меняет контракт ошибок 200→422 и затрагивает P1 и P2.',
        refs: ['CR-08', 'P1', 'P2', 'S3', 'DEF-02', 'T-05', 'T-06', 'T-07', 'T-08', 'T-09', 'DEF-03']
      },
      expected: expected,
      observed: observed,
      conditions: { version: 'konspekt-app, сборка 2.3.0 (кандидат; предыдущая 2.2.1; baseline 2.3); учебная модель', env: 'offline' },
      status: 'failed',
      decision: verdict === 'hold' ? 'hold' : 'limited',
      limitation: 'Учебная модель движка курсов: прогоны, дефекты и CR-08 учебные; вывод ограничен сборкой 2.3.0 и не является аудитом реального репозитория или CI.',
      provenance: 'own',
      evidenceRefs: [{ kind: 'rtm-run', ref: 'build 2.3.0, baseline 2.3; CR-08' }],
      links: ['CR-08']
    };
    return {
      summary: 'Релизный суд build 2.3.0: вердикт «' + verdictShort + '»; CR-08 impact set — ' + groupsOk + '/' + impactRes.groups.length + ' групп.',
      detail: 'Уровень: ' + levelLabel + '. Статусы и вердикт сверены с эталоном; impact set CR-08 проверен; ошибок в проверках: ' + mistakes + '.',
      entry: entry,
      autoChecks: {
        links: true, statuses: true, impact: true, level: state.level, verdict: verdict,
        impactGroups: groupsOk + '/' + impactRes.groups.length, mistakes: mistakes
      }
    };
  }

  function t06DetectorResult(state) {
    var levelLabel = state.level === 'advanced' ? 'усложнённый' : 'базовый';
    var score = t06DetectorScore(state.answers, state.level);
    var wrongList = score.wrongCards.map(function (w) {
      return 'карточка ' + w.id + ' (' + w.fields.map(function (f) { return T06_DETECTOR_FIELD_LABELS[f]; }).join(', ') + ')';
    });
    var extraScore = state.level === 'advanced'
      ? ' (статус+действие ' + score.core.correct + '/16, обоснование+доказательство ' + score.evidence.correct + '/16)'
      : '';
    var observed = 'Уровень: ' + levelLabel + '. Проверено карточек: ' + score.checked + '/' + score.cards + '. Верных полей: ' + score.correct + '/' + score.total + extraScore +
      '. Обязательные карточки (' + score.mandatory.join(', ') + '): ' + (score.mandatoryOk ? 'верно' : 'есть ошибки') +
      '. Ошибки: ' + (wrongList.join('; ') || 'нет') + '.';
    var expected = 'Статусы: 1 — подтверждено; 2 — не проверено на версии; 3 — подтверждено; 4 — провал/блокер; 5 — не проверено на версии; 6 — ложная связь (неверный оракул); 7 — фантомная связь; 8 — неверный оракул. Для подтверждённых строк доказательств достаточно; для остальных нужно: прогон на 2.3.0, исправление дефекта, тест на нужное свойство или существующий артефакт.';
    var entry = {
      type: 'finding',
      method: 'rtm-triage',
      requirementOrRisk: {
        text: 'RTM-диагностика строк движка курсов (build 2.3.0 / 2.2.1): зелёный статус в RTM не доказывает покрытие — нужны релевантный тест, существующий артефакт и прогон на кандидатной сборке 2.3.0.',
        refs: ['R1', 'R3', 'R4', 'P1', 'P2', 'S3', 'T-01', 'T-05', 'T-06', 'T-08', 'T-09', 'T-10', 'T-11', 'DEF-01', 'DEF-02']
      },
      expected: expected,
      observed: observed,
      conditions: { version: 'konspekt-app, сборки 2.3.0 (кандидат) и 2.2.1; учебная модель', env: 'offline' },
      status: 'failed',
      decision: 'hold',
      limitation: 'Учебная модель RTM-строк: вывод ограничен 8 карточками и не является аудитом реального CI или матрицы трассируемости проекта.',
      provenance: 'own',
      evidenceRefs: [{ kind: 'rtm-triage', ref: '8 карточек RTM; build 2.3.0 / 2.2.1' }]
    };
    return {
      summary: 'RTM-детектор (' + levelLabel + '): ' + score.correct + '/' + score.total + ' полей, обязательные карточки ' + score.mandatory.join(', ') + ' — ' + (score.mandatoryOk ? 'верно' : 'есть ошибки') + '.',
      detail: 'Проверено карточек: ' + score.checked + '/' + score.cards + '; зачёт: ' + (score.pass ? 'да' : 'нет') + '.',
      entry: entry,
      autoChecks: {
        level: state.level, score: score.correct, total: score.total,
        statusCorrect: score.byField.status.correct, reasonCorrect: score.byField.reason.correct,
        actionCorrect: score.byField.action ? score.byField.action.correct : null,
        missingCorrect: score.byField.missing ? score.byField.missing.correct : null,
        mandatory: score.mandatory, mandatoryOk: score.mandatoryOk, pass: score.pass
      }
    };
  }
  /* t06:pure:end */

  /* ---------- Стили (один <style> в root, все селекторы с префиксом .t06-) ---------- */

  var T06_CSS = [
    '.t06-root{--t06-line:var(--border,#d5dbe3);--t06-ink:var(--text,#1c2430);--t06-muted:var(--muted,#5a6473);--t06-bg:var(--panel-alt,#f5f7fa);--t06-accent:#1f5f8b;display:block;min-width:0;}',
    '.t06-root *{box-sizing:border-box;}',
    '.t06-shell{display:flex;flex-direction:column;gap:12px;min-width:0;}',
    '.t06-topline{display:flex;flex-wrap:wrap;gap:6px;align-items:center;}',
    '.t06-steps{list-style:none;margin:0;padding:0;display:flex;flex-wrap:wrap;gap:6px;}',
    '.t06-steps li{margin:0;min-width:0;}',
    '.t06-stepbtn{display:inline-flex;align-items:center;gap:6px;min-height:42px;padding:6px 10px;border:1px solid var(--t06-line);background:var(--panel,#fff);color:var(--t06-ink);border-radius:10px;font:inherit;font-size:.88rem;line-height:1.2;text-align:left;}',
    '.t06-stepbtn[aria-current="step"]{border-color:var(--t06-accent);box-shadow:0 0 0 2px rgba(31,95,139,.22);font-weight:700;}',
    '.t06-stepnum{display:inline-flex;width:24px;height:24px;align-items:center;justify-content:center;border-radius:50%;background:#e7eef6;font-weight:700;font-size:.8rem;flex:0 0 auto;}',
    '.t06-stepmark{font-size:.8rem;color:var(--t06-muted);}',
    '.t06-stepbtn[aria-current="step"] .t06-stepmark{color:var(--t06-accent);}',
    '.t06-refcard{border:1px solid var(--t06-line);border-radius:10px;padding:8px 12px;background:var(--t06-bg);}',
    '.t06-refcard > summary{font-weight:700;cursor:pointer;min-height:32px;padding:4px 0;}',
    '.t06-refcard h3{font-size:.98rem;margin:12px 0 6px;}',
    '.t06-card{border:1px solid var(--t06-line);border-radius:10px;padding:12px 14px;background:var(--panel,#fff);margin:0 0 12px;min-width:0;}',
    '.t06-card > h3,.t06-card > h4{margin-top:0;line-height:1.3;}',
    '.t06-card > :last-child{margin-bottom:0;}',
    '.t06-rule{border-left:4px solid var(--t06-accent);background:#edf4fa;color:#16283a;padding:10px 12px;border-radius:8px;margin:0 0 12px;}',
    '.t06-rule p:last-child{margin-bottom:0;}',
    '.t06-facts{display:grid;grid-template-columns:repeat(auto-fit,minmax(160px,1fr));gap:8px;margin:0 0 12px;}',
    '.t06-fact{border:1px solid var(--t06-line);border-radius:8px;padding:8px 10px;background:var(--t06-bg);min-width:0;}',
    '.t06-fact strong{display:block;font-size:.78rem;color:var(--t06-muted);font-weight:600;text-transform:uppercase;letter-spacing:.02em;}',
    '.t06-fact span,.t06-fact .t06-factval{display:block;font-size:.98rem;font-weight:700;line-height:1.3;overflow-wrap:anywhere;}',
    '.t06-summary-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(140px,1fr));gap:8px;margin:0 0 12px;}',
    '.t06-table{width:100%;min-width:0;border-collapse:collapse;font-size:.9rem;margin:0;}',
    '.t06-table caption{caption-side:top;text-align:left;padding:0 0 6px;color:var(--t06-muted);font-size:.84rem;}',
    '.t06-table th,.t06-table td{border:1px solid var(--t06-line);padding:7px 9px;text-align:left;vertical-align:top;overflow-wrap:anywhere;}',
    '.t06-table thead th{background:#eef2f7;color:#16283a;font-size:.82rem;font-weight:700;}',
    '.t06-table tbody th{background:var(--t06-bg);font-weight:700;white-space:normal;}',
    '.t06-table select{width:100%;min-width:150px;min-height:40px;padding:6px 8px;border:1px solid #aeb8c6;border-radius:8px;background:#fff;color:var(--t06-ink);font:inherit;font-size:.9rem;}',
    '.t06-matrix{min-width:720px;}',
    '.t06-ref{min-width:640px;}',
    '.t06-ref-tests{min-width:730px;}',
    '.t06-ref-defects{min-width:560px;}',
    '.t06-table-status{min-width:660px;}',
    '.t06-table-ta{min-width:620px;}',
    '.t06-table-ref{min-width:700px;}',
    '.t06-ref tbody th,.t06-ref thead th,.t06-ref-req td:nth-child(2),.t06-table-ta thead th,.t06-table-ta tbody th,.t06-table-status thead th,.t06-table-ref thead th{white-space:nowrap;}',
    '.t06-root .dossier-table.t06-table{min-width:700px;}',
    '.t06-scroll{max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch;}',
    '.t06-scroll:focus-visible{outline:3px solid var(--t06-accent);outline-offset:2px;}',
    '.t06-center{text-align:center !important;}',
    '.t06-matrix th[scope="row"]{min-width:180px;}',
    '.t06-matrix td{text-align:center;padding:4px;}',
    '.t06-matrix td label{display:flex;flex-direction:column;align-items:center;justify-content:center;gap:2px;min-height:44px;min-width:44px;cursor:pointer;font-size:.78rem;color:var(--t06-muted);}',
    '.t06-matrix td input{width:20px;height:20px;margin:0;accent-color:var(--t06-accent);}',
    '.t06-matrix tr.t06-orphan-row th,.t06-matrix tr.t06-orphan-row td{background:#fff8e6;}',
    '.t06-reqid{font-weight:700;font-variant-numeric:tabular-nums;}',
    '.t06-chip{display:inline-block;padding:1px 8px;border-radius:999px;border:1px solid var(--t06-line);font-size:.8rem;white-space:nowrap;background:#fff;color:var(--t06-ink);}',
    '.t06-res-pass{color:#0f5d36;border-color:#8fc7a8;background:#edf8f2;}',
    '.t06-res-fail{color:#8f1d1d;border-color:#e0a3a3;background:#fdf0f0;}',
    '.t06-res-none{color:#6b5200;border-color:#e0c98a;background:#fff8e0;}',
    '.t06-badge-ok{background:#edf8f2;color:#0f5d36;border:1px solid #8fc7a8;}',
    '.t06-badge-warn{background:#fff4d6;color:#6b4e00;border:1px solid #e0c98a;}',
    '.t06-badge-bad{background:#fdf0f0;color:#8f1d1d;border:1px solid #e0a3a3;}',
    '.t06-field{margin:0 0 12px;}',
    '.t06-field select,.t06-field textarea,.t06-field input[type="text"]{width:100%;max-width:100%;min-height:44px;padding:8px 10px;border:1px solid #aeb8c6;border-radius:8px;background:#fff;color:var(--t06-ink);font:inherit;}',
    '.t06-field textarea{min-height:88px;resize:vertical;}',
    '.t06-field > label{display:block;font-weight:600;margin:0 0 4px;}',
    '.t06-grid2{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:12px;}',
    '.t06-grid2 > *{min-width:0;}',
    '.t06-options{border:0;margin:0 0 12px;padding:0;min-width:0;display:flex;flex-direction:column;gap:6px;}',
    '.t06-options > legend{font-weight:700;padding:0;margin:0 0 4px;}',
    '.t06-opt{display:flex;gap:10px;align-items:flex-start;border:1px solid var(--t06-line);border-radius:8px;padding:8px 10px;background:#fff;cursor:pointer;min-height:44px;margin:0;font-weight:400;}',
    '.t06-opt input[type="radio"],.t06-opt input[type="checkbox"]{margin:3px 0 0;width:18px;height:18px;flex:0 0 auto;accent-color:var(--t06-accent);}',
    '.t06-opt > span{flex:1 1 auto;min-width:0;overflow-wrap:anywhere;}',
    '.t06-opt.t06-opt-disabled{opacity:.62;cursor:not-allowed;}',
    '.t06-evidence{font-size:.86rem;color:var(--t06-muted);}',
    '.t06-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;margin:10px 0 0;}',
    '.t06-actions .btn,.t06-nav .btn{min-height:44px;}',
    '.t06-nav{display:flex;flex-wrap:wrap;gap:8px;justify-content:space-between;align-items:center;}',
    '.t06-nav:empty{display:none;}',
    '.t06-feedback{border-radius:10px;outline:none;}',
    '.t06-feedback:empty{display:none;}',
    '.t06-feedback .t06-fb-title{margin:0 0 4px;}',
    '.t06-feedback ul{margin:6px 0 0;padding-left:20px;}',
    '.t06-feedback li{margin:0 0 3px;}',
    '.t06-cardfb{border-radius:10px;margin:10px 0 0;outline:none;}',
    '.t06-cardfb ul{margin:6px 0;padding-left:20px;}',
    '.t06-errors{margin:6px 0 0;padding-left:20px;}',
    '.t06-grouplist{list-style:none;padding:0;margin:0 0 8px;display:grid;grid-template-columns:repeat(auto-fit,minmax(210px,1fr));gap:4px 12px;}',
    '.t06-grouplist li{margin:0;}',
    '.t06-good{color:#0f5d36;font-weight:700;}',
    '.t06-bad{color:#8f1d1d;font-weight:700;}',
    '.t06-review{list-style:none;padding:0;margin:0;}',
    '.t06-review > li{border:1px solid var(--t06-line);border-radius:10px;margin:0 0 8px;background:#fff;}',
    '.t06-review details{padding:8px 12px;}',
    '.t06-review summary{cursor:pointer;font-weight:700;min-height:32px;}',
    '.t06-review ul{margin:6px 0;padding-left:20px;}',
    '.t06-review li{margin:0 0 3px;}',
    '.t06-cardlist{list-style:none;padding:0;margin:0 0 8px;}',
    '.t06-cardlist li{border:1px solid var(--t06-line);border-radius:8px;padding:8px 10px;margin:0 0 8px;background:#fff;}',
    '.t06-hr{border:0;border-top:1px solid var(--t06-line);margin:12px 0;}',
    '.t06-progress{display:flex;flex-wrap:wrap;gap:8px;align-items:center;justify-content:space-between;margin:0 0 8px;}',
    '.t06-hidden{display:none !important;}',
    '@media (max-width:640px){',
    '.t06-grid2{grid-template-columns:minmax(0,1fr);}',
    '.t06-steps li{width:100%;}',
    '.t06-stepbtn{width:100%;}',
    '.t06-card{padding:10px;}',
    '.t06-cardfb,.t06-feedback{padding:10px;}',
    '.t06-actions .btn,.t06-nav .btn{width:100%;}',
    '.t06-matrix th[scope="row"]{min-width:150px;}',
    '.t06-table select{min-width:130px;}',
    '}',
    '@media (prefers-reduced-motion:reduce){.t06-root *{transition:none !important;animation:none !important;scroll-behavior:auto !important;}}'
  ].join('\n');

  /* ---------- Общие DOM-помощники ---------- */

  function t06Clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function t06ErrorList(h, items, max) {
    var limit = max || 40;
    var list = h('ul', { class: 't06-errors' });
    items.slice(0, limit).forEach(function (msg) { list.appendChild(h('li', null, msg)); });
    if (items.length > limit) list.appendChild(h('li', null, '…и ещё ' + (items.length - limit) + ': исправьте отмеченное и проверьте снова.'));
    return list;
  }

  function t06ResBadge(h, code) {
    var cls = code === 'pass' ? 't06-res-pass' : code === 'fail' ? 't06-res-fail' : 't06-res-none';
    return h('span', { class: 't06-chip ' + cls }, T06_RES_LABELS[code] || code);
  }

  function t06HideCompletion() {
    var box = document.getElementById('trainer-completion');
    if (box) { box.hidden = true; t06Clear(box); }
  }

  function t06ShowCompletion() {
    var box = document.getElementById('trainer-completion');
    if (box) box.hidden = false;
  }

  function t06SelectField(h, id, label, options, value, placeholder, onChange, hint) {
    var sel = h('select', { id: id });
    sel.appendChild(h('option', { value: '' }, placeholder || '— выберите —'));
    options.forEach(function (o) { sel.appendChild(h('option', { value: o.id }, o.label)); });
    sel.value = value || '';
    sel.addEventListener('change', function () { onChange(sel.value); });
    var wrap = h('div', { class: 'field t06-field' },
      h('label', { for: id }, label),
      sel
    );
    if (hint) wrap.appendChild(h('p', { class: 'small muted' }, hint));
    return wrap;
  }

  function t06TopLine(h) {
    return h('div', { class: 't06-topline' },
      h('span', { class: 'badge t06-badge-warn' }, 'Учебная модель'),
      h('span', { class: 'badge' }, 'Кандидат: build ' + T06_BUILDS.candidate),
      h('span', { class: 'badge' }, 'Предыдущая: build ' + T06_BUILDS.prev),
      h('span', { class: 'badge' }, 'Baseline ' + T06_BUILDS.baseline)
    );
  }

  function t06RefDetails(h) {
    var reqBody = h('tbody');
    T06_REQS.forEach(function (r) {
      reqBody.appendChild(h('tr', null,
        h('th', { scope: 'row' }, r.id),
        h('td', null, r.ver),
        h('td', null, h('strong', null, r.title)),
        h('td', null, r.criterion)
      ));
    });
    var testBody = h('tbody');
    T06_TESTS.forEach(function (t) {
      var what = [h('div', null, t.checks)];
      if (t.annotation) what.push(h('div', { class: 'small muted' }, h('code', null, t.annotation)));
      testBody.appendChild(h('tr', null,
        h('th', { scope: 'row' }, t.id),
        h('td', null, what),
        h('td', { class: 't06-center' }, t06ResBadge(h, t.prev)),
        h('td', { class: 't06-center' }, t06ResBadge(h, t.cand)),
        h('td', { class: 'small' }, t.runNote || '—')
      ));
    });
    var defBody = h('tbody');
    T06_DEFECTS.forEach(function (d) {
      defBody.appendChild(h('tr', null,
        h('th', { scope: 'row' }, d.id),
        h('td', null, d.status),
        h('td', null, d.desc),
        h('td', { class: 'small' }, d.link)
      ));
    });
    function scrollTable(label, table) {
      return h('div', { class: 'table-scroll t06-scroll', tabIndex: '0', role: 'region', 'aria-label': label }, table);
    }
    return h('details', { class: 't06-refcard', open: true },
      h('summary', null, 'Справочник данных релиза: требования (6), тесты и прогоны (9), дефекты (3)'),
      h('h3', null, 'Требования'),
      scrollTable('Таблица требований', h('table', { class: 't06-table t06-ref t06-ref-req' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'ID'), h('th', { scope: 'col' }, 'Версия'),
          h('th', { scope: 'col' }, 'Требование'), h('th', { scope: 'col' }, 'Критерий приёмки')
        )),
        reqBody
      )),
      h('h3', null, 'Тесты и прогоны на сборках 2.2.1 (предыдущая) и 2.3.0 (кандидат)'),
      scrollTable('Таблица тестов и прогонов', h('table', { class: 't06-table t06-ref t06-ref-tests' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Тест'), h('th', { scope: 'col' }, 'Что проверяет / аннотация в коде'),
          h('th', { scope: 'col' }, '2.2.1'), h('th', { scope: 'col' }, '2.3.0'), h('th', { scope: 'col' }, 'Примечание')
        )),
        testBody
      )),
      h('h3', null, 'Дефекты'),
      scrollTable('Таблица дефектов', h('table', { class: 't06-table t06-ref t06-ref-defects' },
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'ID'), h('th', { scope: 'col' }, 'Статус'),
          h('th', { scope: 'col' }, 'Описание'), h('th', { scope: 'col' }, 'Связь по журналу')
        )),
        defBody
      ))
    );
  }

  /* ================================================================
   *  ФЛАГМАН: t06-rtm-court
   * ================================================================ */

  function mountCourt(root, api) {
    var h = api.h;

    function initial() {
      return {
        v: 1, level: 'basic', started: false, step: 1,
        links: {}, orphan: [], linksPassed: false,
        statuses: {}, verdict: '', conditions: [], conditionsText: '', reasoning: '', statusesPassed: false,
        impact: t06EmptyImpact(), impactPassed: false,
        fail: { links: 0, statuses: 0, impact: 0 },
        lastStatusWrong: [], lastLinkRows: [],
        completed: false, rubric: [false, false, false, false, false]
      };
    }

    function normalize(raw) {
      var s = initial();
      if (!raw || raw.v !== 1) return s;
      Object.keys(s).forEach(function (k) {
        if (raw[k] !== undefined && raw[k] !== null) s[k] = raw[k];
      });
      s.impact = Object.assign(t06EmptyImpact(), s.impact && typeof s.impact === 'object' ? s.impact : {});
      s.fail = Object.assign({ links: 0, statuses: 0, impact: 0 }, s.fail && typeof s.fail === 'object' ? s.fail : {});
      if (s.level !== 'advanced') s.level = 'basic';
      if ([1, 2, 3, 4, 5].indexOf(s.step) === -1) s.step = 1;
      if (!Array.isArray(s.orphan)) s.orphan = [];
      if (!Array.isArray(s.conditions)) s.conditions = [];
      if (!Array.isArray(s.lastStatusWrong)) s.lastStatusWrong = [];
      if (!Array.isArray(s.lastLinkRows)) s.lastLinkRows = [];
      if (!Array.isArray(s.rubric) || s.rubric.length !== 5) s.rubric = [false, false, false, false, false];
      if (!s.links || typeof s.links !== 'object') s.links = {};
      if (!s.statuses || typeof s.statuses !== 'object') s.statuses = {};
      T06_REQS.forEach(function (r) { if (!Array.isArray(s.links[r.id])) s.links[r.id] = []; });
      if (!Array.isArray(s.impact.basicChecklist)) s.impact.basicChecklist = [];
      if (!Array.isArray(s.impact.reqs)) s.impact.reqs = [];
      if (!s.impact.testActions || typeof s.impact.testActions !== 'object') s.impact.testActions = {};
      if (!Array.isArray(s.impact.newTests)) s.impact.newTests = [];
      if (!Array.isArray(s.impact.artifacts)) s.impact.artifacts = [];
      return s;
    }

    var state = normalize(api.loadState(null));
    var completedThisMount = false;
    var pendingFocus = null;

    function save() { api.saveState(state); }

    function unlocked(n) {
      if (n <= 1) return true;
      if (!state.started) return false;
      if (n === 2) return true;
      if (n === 3) return state.linksPassed === true;
      if (n === 4) return state.linksPassed === true && state.statusesPassed === true;
      if (n === 5) return state.linksPassed === true && state.statusesPassed === true && state.impactPassed === true;
      return false;
    }
    while (state.step > 1 && !unlocked(state.step)) state.step -= 1;

    root.classList.add('t06-root');
    root.appendChild(h('style', null, T06_CSS));

    var shell = h('div', { class: 't06-shell' });
    var navHost = h('div');
    var panelHost = h('div');
    var feedback = h('div', { class: 't06-feedback', role: 'status', 'aria-live': 'polite', tabIndex: '-1' });
    var footer = h('div', { class: 't06-nav' });
    shell.appendChild(t06TopLine(h));
    shell.appendChild(navHost);
    shell.appendChild(panelHost);
    shell.appendChild(feedback);
    shell.appendChild(footer);
    shell.appendChild(t06RefDetails(h));
    root.appendChild(shell);

    function clearFeedback() { t06Clear(feedback); }

    function setFeedback(kind, title, nodes) {
      t06Clear(feedback);
      var cls = kind === 'ok' ? 'ok-box' : kind === 'error' ? 'error-box' : 'warn-box';
      var box = h('div', { class: cls },
        h('p', { class: 't06-fb-title' }, h('strong', null, title)),
        nodes || []
      );
      feedback.appendChild(box);
      try { feedback.focus({ preventScroll: false }); } catch (e) { try { feedback.focus(); } catch (e2) { /* без фокуса */ } }
    }

    function focusHeading() {
      var hd = panelHost.querySelector('h2');
      if (!hd) return;
      hd.setAttribute('tabindex', '-1');
      try { hd.focus({ preventScroll: false }); } catch (e) { try { hd.focus(); } catch (e2) { /* без фокуса */ } }
    }

    function stepTitles() { return ['Паспорт', 'Связи RTM', 'Статусы и вердикт', 'CR-08 и impact', 'Разбор']; }

    function isStepPassed(n) {
      if (n === 2) return state.linksPassed === true;
      if (n === 3) return state.statusesPassed === true;
      if (n === 4) return state.impactPassed === true;
      if (n === 5) return unlocked(5);
      return false;
    }

    function buildNav() {
      var titles = stepTitles();
      var ol = h('ol', { class: 't06-steps', 'aria-label': 'Шаги тренажёра' });
      for (var i = 1; i <= 5; i++) {
        (function (n) {
          var can = unlocked(n);
          var passed = isStepPassed(n);
          var stateText = passed ? 'пройден' : (can ? 'доступен' : 'закрыт');
          var label = 'Шаг ' + n + '. ' + titles[n - 1] + ' — ' + stateText;
          var btn = h('button', {
            type: 'button', class: 't06-stepbtn', disabled: !can,
            'aria-current': state.step === n ? 'step' : null, 'aria-label': label,
            onclick: function () { goStep(n); }
          },
            h('span', { class: 't06-stepnum', 'aria-hidden': 'true' }, String(n)),
            h('span', null, titles[n - 1]),
            h('span', { class: 't06-stepmark', 'aria-hidden': 'true' }, passed ? '✓' : (can ? '›' : '—'))
          );
          ol.appendChild(h('li', null, btn));
        }(i));
      }
      return ol;
    }

    function buildFooter() {
      if (state.step === 1) {
        if (!state.started) {
          footer.appendChild(h('button', { type: 'button', class: 'btn primary', onclick: startCourt }, 'Начать'));
        } else {
          footer.appendChild(h('button', { type: 'button', class: 'btn primary', onclick: continueCourt }, 'Продолжить →'));
        }
        return;
      }
      if (state.step >= 2 && state.step <= 4) {
        footer.appendChild(h('button', { type: 'button', class: 'btn', onclick: function () { goStep(state.step - 1); } }, '← Назад'));
        var canNext = isStepPassed(state.step) && unlocked(state.step + 1);
        var nextLabel = state.step === 4 ? 'К разбору →' : 'Далее →';
        footer.appendChild(h('button', {
          type: 'button', class: 'btn primary', disabled: !canNext,
          onclick: function () { if (canNext) goStep(state.step + 1); }
        }, nextLabel));
        return;
      }
      if (state.step === 5) {
        footer.appendChild(h('button', { type: 'button', class: 'btn', onclick: restartCourt }, 'Пройти ещё раз'));
      }
    }

    function refreshChrome() {
      t06Clear(navHost);
      navHost.appendChild(buildNav());
      t06Clear(footer);
      buildFooter();
    }

    function render(focusMode) {
      t06Clear(navHost);
      navHost.appendChild(buildNav());
      t06Clear(panelHost);
      panelHost.appendChild(buildPanel());
      t06Clear(footer);
      buildFooter();
      if (focusMode === 'heading') focusHeading();
      else if (focusMode === 'feedback') {
        try { feedback.focus({ preventScroll: false }); } catch (e) { /* без фокуса */ }
      }
    }

    function completeCourt() {
      t06ShowCompletion();
      api.complete(t06CourtResult(state));
    }

    function goStep(n) {
      if (!unlocked(n)) return;
      state.step = n;
      if (n === 5) {
        if (!state.completed) {
          state.completed = true;
          completedThisMount = true;
          save();
          completeCourt();
        }
      } else {
        save();
      }
      clearFeedback();
      render('heading');
    }

    function startCourt() {
      var level = state.level === 'advanced' ? 'advanced' : 'basic';
      state.links = t06RefLinksFor(level);
      state.orphan = [];
      state.linksPassed = false;
      state.statuses = {};
      state.verdict = '';
      state.conditions = [];
      state.conditionsText = '';
      state.reasoning = '';
      state.statusesPassed = false;
      state.impact = t06EmptyImpact();
      state.impactPassed = false;
      state.fail = { links: 0, statuses: 0, impact: 0 };
      state.lastStatusWrong = [];
      state.lastLinkRows = [];
      state.rubric = [false, false, false, false, false];
      state.completed = false;
      completedThisMount = false;
      state.started = true;
      state.step = 2;
      save();
      clearFeedback();
      render('heading');
    }

    function continueCourt() {
      var target = 2;
      if (!state.linksPassed) target = 2;
      else if (!state.statusesPassed) target = 3;
      else if (!state.impactPassed) target = 4;
      else target = 5;
      goStep(target);
    }

    function changeLevel() {
      if (!window.confirm('Сменить уровень? Текущие ответы будут сброшены.')) return;
      var keep = state.level === 'advanced' ? 'advanced' : 'basic';
      state = initial();
      state.level = keep;
      completedThisMount = false;
      t06HideCompletion();
      save();
      clearFeedback();
      render('heading');
    }

    function restartCourt() {
      var keep = state.level === 'advanced' ? 'advanced' : 'basic';
      state = initial();
      state.level = keep;
      completedThisMount = false;
      t06HideCompletion();
      save();
      clearFeedback();
      render('heading');
    }

    function showManualCompleteButton(container) {
      var btn = h('button', { type: 'button', class: 'btn' }, 'Показать панель «Результат принят» для записи в досье');
      btn.addEventListener('click', function () {
        if (completedThisMount) return;
        completedThisMount = true;
        btn.disabled = true;
        btn.textContent = 'Панель открыта ниже';
        completeCourt();
      });
      container.appendChild(btn);
    }

    /* ----- Шаг 1 ----- */

    function buildStep1() {
      var wrap = h('section', { class: 'panel t06-step', 'aria-labelledby': 't06c-s1-title' });
      wrap.appendChild(h('h2', { id: 't06c-s1-title', tabIndex: '-1' }, 'Шаг 1. Паспорт релиза и правила доказательства'));
      wrap.appendChild(h('div', { class: 't06-facts' },
        h('div', { class: 't06-fact' }, h('strong', null, 'Кандидат к выпуску'), h('span', null, 'build ' + T06_BUILDS.candidate)),
        h('div', { class: 't06-fact' }, h('strong', null, 'Предыдущая сборка'), h('span', null, 'build ' + T06_BUILDS.prev)),
        h('div', { class: 't06-fact' }, h('strong', null, 'Baseline'), h('span', null, T06_BUILDS.baseline + ' (зафиксирован в начале итерации)')),
        h('div', { class: 't06-fact' }, h('strong', null, 'Продукт'), h('span', null, 'движок курсов konspekt-app'))
      ));
      wrap.appendChild(h('div', { class: 't06-rule' },
        h('p', null, h('strong', null, 'Главное правило: '), 'покрыто = тест проверяет нужное свойство, существует в коде и выполнен на нужной сборке (2.3.0) с нужным результатом; открытый блокирующий дефект исключает статус «подтверждено». Наличие тест-кейса или pass на старой сборке 2.2.1 доказательством не является.'),
        h('p', null, h('strong', null, 'Вердикт о выпуске: '), '«Не выпускать» или «Выпустить при условиях» (закрыть DEF-02 и перепроверить T-06, прогнать T-05 и T-08 на 2.3.0). «Выпускать» при открытом блокере — неверно.')
      ));
      wrap.appendChild(h('div', { class: 't06-card' },
        h('h3', null, 'Разобранный мини-пример'),
        h('ul', null,
          h('li', null, h('strong', null, 'T-02 (R3): '), 'fail на 2.2.1 → pass на 2.3.0, DEF-01 закрыт после фикса. На кандидатной сборке тест зелёный, дефект закрыт → R3 подтверждено. Красный на старой сборке не блокер.'),
          h('li', null, h('strong', null, 'T-05 (P1): '), 'pass на 2.2.1, на 2.3.0 прогона нет. Старый результат не доказывает новую сборку → «не проверено на версии», даже если в RTM стоит «покрыто».')
        )
      ));
      var levelField = h('fieldset', { class: 't06-options' }, h('legend', null, 'Уровень сложности'));
      [
        { id: 'basic', title: 'Базовый (≈10–12 мин)', desc: 'Связи R1, R3, R4, P1, P2 уже проставлены: добавьте S3 и определите сироту T-09. Impact set — выбор из готового чек-листа из 10 пунктов.' },
        { id: 'advanced', title: 'Усложнённый (≈14–15 мин)', desc: 'Пустая матрица связей (все 9 тестов в пуле). Impact set без чек-листа: самостоятельный выбор требований, действий с тестами, новых тестов и артефактов; обязательны текст условий выпуска и план совместимости.' }
      ].forEach(function (lv) {
        var id = 't06c-level-' + lv.id;
        var rb = h('input', { type: 'radio', name: 't06c-level', id: id, value: lv.id, checked: state.level === lv.id, disabled: state.started === true });
        rb.addEventListener('change', function () { if (rb.checked) { state.level = lv.id; save(); } });
        levelField.appendChild(h('label', { class: 't06-opt' + (state.started ? ' t06-opt-disabled' : ''), for: id },
          rb,
          h('span', null, h('strong', null, lv.title), h('br'), h('span', { class: 'small muted' }, lv.desc))
        ));
      });
      wrap.appendChild(levelField);
      if (state.started) {
        wrap.appendChild(h('p', { class: 'small muted' }, 'Прохождение уже начато (шаг ' + state.step + ' из 5). Уровень зафиксирован; чтобы сменить его, сбросьте ответы.'));
        wrap.appendChild(h('div', { class: 't06-actions' },
          h('button', { type: 'button', class: 'btn', onclick: changeLevel }, 'Сменить уровень и сбросить ответы')
        ));
      } else {
        wrap.appendChild(h('p', { class: 'small muted' }, 'Что понадобится: связи RTM (6 требований + сирота), статусы 8 строк и вердикт, impact set для CR-08. Справочник данных (требования, тесты и прогоны, дефекты) — ниже на этой странице; всё работает офлайн.'));
      }
      return wrap;
    }

    /* ----- Шаг 2 ----- */

    function buildStep2() {
      var wrap = h('section', { class: 'panel t06-step', 'aria-labelledby': 't06c-s2-title' });
      wrap.appendChild(h('h2', { id: 't06c-s2-title', tabIndex: '-1' }, 'Шаг 2. RTM: связи требований и тестов'));
      wrap.appendChild(h('div', { class: 't06-rule' },
        h('strong', null, 'Задание: '), 'отметьте для каждого требования тесты, которые проверяют именно его. Тест без требования отметьте в строке «Вне области (сироты)». Один тест может стоять только в одной строке. Кнопка «Проверить связи» проверяет полноту и непротиворечивость, но не раскрывает статусы.'
      ));
      var badge = h('p', null, h('span', { class: 'badge ' + (state.linksPassed ? 't06-badge-ok' : '') }, state.linksPassed ? 'Связи проверены ✓' : 'Связи ещё не проверены'));
      wrap.appendChild(badge);

      var table = h('table', { class: 't06-table t06-matrix' });
      table.appendChild(h('caption', null, 'Матрица связей: строки — требования и «вне области», столбцы — тесты T-01…T-09. Что проверяет каждый тест — в справочнике данных релиза ниже.'));
      var headRow = h('tr', null, h('th', { scope: 'col' }, 'Требование / строка RTM'));
      T06_TESTS.forEach(function (t) {
        headRow.appendChild(h('th', { scope: 'col', class: 't06-center', title: t.id + ': ' + t.checks }, t.id));
      });
      table.appendChild(h('thead', null, headRow));
      var body = h('tbody');
      var errMap = {};
      (state.lastLinkRows || []).forEach(function (r) { errMap[r] = true; });

      function updateBadge() {
        badge.firstChild.textContent = state.linksPassed ? 'Связи проверены ✓' : 'Связи ещё не проверены';
        badge.firstChild.className = 'badge ' + (state.linksPassed ? 't06-badge-ok' : '');
      }
      function linksChanged() {
        state.linksPassed = false;
        state.lastLinkRows = [];
        save();
        clearFeedback();
        refreshChrome();
        updateBadge();
      }

      T06_REQS.forEach(function (r) {
        var tr = h('tr', null);
        var rowTitle = h('th', { scope: 'row' },
          h('span', { class: 't06-reqid' }, r.id), ' ', r.title, r.ver !== 'v1' ? ' (' + r.ver + ')' : '',
          errMap[r.id] ? [' ', h('span', { class: 'badge t06-badge-warn' }, 'проверить')] : null
        );
        tr.appendChild(rowTitle);
        T06_TESTS.forEach(function (t) {
          var cb = h('input', { type: 'checkbox', 'aria-label': r.id + ' — ' + t.id + ': ' + t.checks });
          cb.checked = (state.links[r.id] || []).indexOf(t.id) !== -1;
          cb.addEventListener('change', function () {
            var arr = state.links[r.id] || (state.links[r.id] = []);
            if (cb.checked) { if (arr.indexOf(t.id) === -1) arr.push(t.id); }
            else { state.links[r.id] = arr.filter(function (x) { return x !== t.id; }); }
            linksChanged();
          });
          tr.appendChild(h('td', null, h('label', null, cb, h('span', { 'aria-hidden': 'true' }, t.id))));
        });
        body.appendChild(tr);
      });
      var orphTr = h('tr', { class: 't06-orphan-row' });
      orphTr.appendChild(h('th', { scope: 'row' }, 'Вне области (сироты — тесты без требования)',
        errMap.orphan ? [' ', h('span', { class: 'badge t06-badge-warn' }, 'проверить')] : null
      ));
      T06_TESTS.forEach(function (t) {
        var cb = h('input', { type: 'checkbox', 'aria-label': 'Вне области — ' + t.id + ': ' + t.checks });
        cb.checked = state.orphan.indexOf(t.id) !== -1;
        cb.addEventListener('change', function () {
          if (cb.checked) { if (state.orphan.indexOf(t.id) === -1) state.orphan.push(t.id); }
          else { state.orphan = state.orphan.filter(function (x) { return x !== t.id; }); }
          linksChanged();
        });
        orphTr.appendChild(h('td', null, h('label', null, cb, h('span', { 'aria-hidden': 'true' }, t.id))));
      });
      body.appendChild(orphTr);
      table.appendChild(body);
      wrap.appendChild(h('div', { class: 'table-scroll t06-scroll', tabIndex: '0', role: 'region', 'aria-label': 'Матрица связей требований и тестов' }, table));
      wrap.appendChild(h('div', { class: 't06-actions' },
        h('button', { type: 'button', class: 'btn primary', onclick: checkLinks }, 'Проверить связи')
      ));
      return wrap;
    }

    function checkLinks() {
      var res = t06EvaluateLinks(state.links, state.orphan);
      state.linksPassed = res.ok;
      if (!res.ok) {
        state.fail.links += 1;
        var map = t06RowErrorMap(res);
        state.lastLinkRows = Object.keys(map);
      } else {
        state.lastLinkRows = [];
      }
      save();
      render();
      if (res.ok) {
        api.setResult('Связи RTM полны и непротиворечивы: переходите к статусам и вердикту.', 'ok');
        setFeedback('ok', 'Связи проверены', [
          h('p', null, 'Все 6 требований связаны с нужными тестами, T-09 отмечен как сирота (вне области), дублей нет.')
        ]);
      } else {
        api.setResult('Связи RTM содержат ошибки: исправьте отмеченные строки и проверьте снова.', 'error');
        setFeedback('error', 'Связи пока неполные или противоречивые', [
          h('p', null, 'Найдено проблем: ' + res.errors.length + '. Строки с замечаниями помечены в таблице.'),
          t06ErrorList(h, res.errors.map(function (e) { return e.message; }))
        ]);
      }
    }

    /* ----- Шаг 3 ----- */

    function buildStatusReference() {
      var body = h('tbody');
      T06_STATUS_ROWS.forEach(function (row) {
        body.appendChild(h('tr', null,
          h('th', { scope: 'row' }, row.id),
          h('td', null, t06OptionLabel(T06_STATUS_OPTIONS, row.ref))
        ));
      });
      return h('details', { class: 't06-card' },
        h('summary', null, 'Показать эталон статусов и правило вердикта'),
        h('div', { class: 'table-scroll t06-scroll', tabIndex: '0', role: 'region', 'aria-label': 'Эталон статусов' },
          h('table', { class: 't06-table' },
            h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Строка'), h('th', { scope: 'col' }, 'Эталонный статус'))),
            body
          )
        ),
        h('p', { class: 'small', style: { marginTop: '8px' } }, 'Вердикт: «Не выпускать» или «Выпустить при условиях» с условиями: закрыть DEF-02 и перепроверить T-06; прогнать T-05 и T-08 на 2.3.0. «Выпускать» неверно: P1 — блокер, S3 не проверено.')
      );
    }

    function buildStep3() {
      var evidence = t06StatusEvidence(state.links);
      var wrap = h('section', { class: 'panel t06-step', 'aria-labelledby': 't06c-s3-title' });
      wrap.appendChild(h('h2', { id: 't06c-s3-title', tabIndex: '-1' }, 'Шаг 3. Статусы доказательств и вердикт о выпуске'));
      wrap.appendChild(h('div', { class: 't06-rule' },
        h('strong', null, 'Правило: '), '«Подтверждено» — нужный тест прошёл на кандидатной сборке 2.3.0, и по требованию нет открытого блокирующего дефекта. Pass на 2.2.1 и наличие тест-кейса — не доказательство.'
      ));
      var badge = h('p', null, h('span', { class: 'badge ' + (state.statusesPassed ? 't06-badge-ok' : '') }, state.statusesPassed ? 'Статусы и вердикт проверены ✓' : 'Статусы и вердикт ещё не проверены'));
      wrap.appendChild(badge);

      // таблица доказательств и статусов
      var rows = h('tbody');
      T06_STATUS_ROWS.forEach(function (row) {
        var selId = 't06c-st-' + row.id;
        var sel = h('select', { id: selId, 'aria-label': 'Статус: ' + row.id + ' — ' + row.title });
        sel.appendChild(h('option', { value: '' }, '— выберите статус —'));
        T06_STATUS_OPTIONS.forEach(function (o) { sel.appendChild(h('option', { value: o.id }, o.label)); });
        sel.value = state.statuses[row.id] || '';
        sel.addEventListener('change', function () {
          state.statuses[row.id] = sel.value;
          onStatusInput();
        });
        var wrong = state.lastStatusWrong.indexOf(row.id) !== -1;
        rows.appendChild(h('tr', null,
          h('th', { scope: 'row' },
            h('span', { class: 't06-reqid' }, row.id), ' ', row.title,
            wrong ? [' ', h('span', { class: 'badge t06-badge-warn' }, 'требует проверки')] : null
          ),
          h('td', { class: 't06-evidence' }, evidence[row.id] || '—'),
          h('td', null, sel)
        ));
      });
      var table = h('table', { class: 't06-table t06-table-status' },
        h('caption', null, 'Доказательства на 2.3.0 собраны из ваших связей RTM и журнала дефектов (связи уже проверены)'),
        h('thead', null, h('tr', null,
          h('th', { scope: 'col' }, 'Строка RTM'),
          h('th', { scope: 'col' }, 'Доказательство на 2.3.0'),
          h('th', { scope: 'col' }, 'Статус')
        )),
        rows
      );
      wrap.appendChild(h('div', { class: 'table-scroll t06-scroll', tabIndex: '0', role: 'region', 'aria-label': 'Таблица статусов' }, table));

      // вердикт
      var vField = h('fieldset', { class: 't06-options' }, h('legend', null, 'Вердикт о выпуске build 2.3.0 (выберите один)'));
      T06_VERDICTS.forEach(function (v) {
        var rid = 't06c-verdict-' + v.id;
        var rb = h('input', { type: 'radio', name: 't06c-verdict', id: rid, value: v.id, checked: state.verdict === v.id });
        rb.addEventListener('change', function () {
          if (!rb.checked) return;
          state.verdict = v.id;
          onStatusInput();
          syncConditional();
        });
        vField.appendChild(h('label', { class: 't06-opt', for: rid }, rb, h('span', null, v.label)));
      });
      wrap.appendChild(vField);

      // условия (только для вердикта «Выпустить при условиях»)
      var condWrap = h('div', { class: 't06-card' });
      condWrap.hidden = state.verdict !== 'conditional';
      condWrap.appendChild(h('h3', null, 'Условия условного выпуска (отметьте минимально необходимые)'));
      var cField = h('fieldset', { class: 't06-options' }, h('legend', null, 'Что должно быть выполнено до выпуска'));
      T06_CONDITION_OPTIONS.forEach(function (o) {
        var cid = 't06c-cond-' + o.id;
        var cb = h('input', { type: 'checkbox', id: cid });
        cb.checked = state.conditions.indexOf(o.id) !== -1;
        cb.addEventListener('change', function () {
          var arr = state.conditions || (state.conditions = []);
          if (cb.checked) { if (arr.indexOf(o.id) === -1) arr.push(o.id); }
          else { state.conditions = arr.filter(function (x) { return x !== o.id; }); }
          onStatusInput();
        });
        cField.appendChild(h('label', { class: 't06-opt', for: cid }, cb, h('span', null, o.label)));
      });
      condWrap.appendChild(cField);
      if (state.level === 'advanced') {
        var condTa = h('textarea', { id: 't06c-condtext', rows: '2', maxlength: '400', placeholder: 'Например: выпуск после закрытия DEF-02 и прогона T-05, T-06, T-08 на 2.3.0.' });
        condTa.value = state.conditionsText || '';
        condTa.addEventListener('input', function () { state.conditionsText = condTa.value; onStatusInput(); });
        condWrap.appendChild(h('div', { class: 'field t06-field' },
          h('label', { for: 't06c-condtext' }, 'Условия выпуска (текст для журнала CR, обязательно в усложнённом уровне)'),
          condTa
        ));
      }
      wrap.appendChild(condWrap);

      var reasonTa = h('textarea', { id: 't06c-reasoning', rows: '3', maxlength: '600', placeholder: '1–2 предложения: какой вердикт и почему (назовите блокер и непроверенное требование).' });
      reasonTa.value = state.reasoning || '';
      reasonTa.addEventListener('input', function () { state.reasoning = reasonTa.value; onStatusInput(); });
      wrap.appendChild(h('div', { class: 'field t06-field' },
        h('label', { for: 't06c-reasoning' }, 'Обоснование вердикта (1–2 предложения)'),
        reasonTa,
        h('p', { class: 'small muted' }, 'Свободный текст не оценивается по ключевым словам: он сохраняется в досье и проверяется по чек-листу на шаге 5.')
      ));

      wrap.appendChild(h('div', { class: 't06-actions' },
        h('button', { type: 'button', class: 'btn primary', onclick: checkStatuses }, 'Проверить статусы и вердикт')
      ));

      function syncConditional() { condWrap.hidden = state.verdict !== 'conditional'; }
      function onStatusInput() {
        state.statusesPassed = false;
        state.lastStatusWrong = [];
        badge.firstChild.textContent = 'Статусы и вердикт ещё не проверены';
        badge.firstChild.className = 'badge';
        save();
        clearFeedback();
        refreshChrome();
      }
      return wrap;
    }

    function checkStatuses() {
      var res = t06EvaluateStatuses({
        statuses: state.statuses, verdict: state.verdict, conditions: state.conditions,
        conditionsText: state.conditionsText, reasoning: state.reasoning
      }, state.level);
      state.statusesPassed = res.ok;
      if (!res.ok) {
        state.fail.statuses += 1;
        state.lastStatusWrong = res.wrongRows.slice();
      } else {
        state.lastStatusWrong = [];
      }
      save();
      render();
      if (res.ok) {
        api.setResult('Статусы и вердикт верны: переходите к CR-08 и impact analysis.', 'ok');
        setFeedback('ok', 'Статусы и вердикт верны', [
          h('p', null, 'Все 8 строк размечены по доказательствам на 2.3.0; выбранный вердикт не допускает выпуск с открытым блокером DEF-02 и непроверенным S3.')
        ]);
      } else {
        api.setResult('Статусы или вердикт пока неверны: прочитайте подсказки и исправьте.', 'error');
        var nodes = [
          h('p', null, 'Что проверить (замечаний: ' + res.errors.length + '). Строки с неверным статусом помечены в таблице:'),
          t06ErrorList(h, res.errors.map(function (e) { return e.message; }))
        ];
        if (state.fail.statuses >= 2) nodes.push(buildStatusReference());
        else nodes.push(h('p', { class: 'small muted' }, 'После второй неудачной попытки здесь появится эталон статусов и правило вердикта.'));
        setFeedback('error', 'Проверьте статусы и вердикт', nodes);
      }
    }

    /* ----- Шаг 4 ----- */

    function buildStep4() {
      var imp = state.impact;
      var wrap = h('section', { class: 'panel t06-step', 'aria-labelledby': 't06c-s4-title' });
      wrap.appendChild(h('h2', { id: 't06c-s4-title', tabIndex: '-1' }, 'Шаг 4. CR-08 и impact analysis'));
      wrap.appendChild(h('div', { class: 't06-card' },
        h('h3', null, 'CR-08: ошибка сборки становится явной'),
        h('p', null, '«Сделать ошибку сборки явной для пользователя. POST /api/build и POST /api/preview при ошибке сборки возвращают HTTP 422 с JSON {ok:false, error, line}; при отсутствующем или повреждённом черновике — также 422 с понятным кодом; интерфейс показывает сообщение с номером строки и не переходит к предпросмотру».'),
        h('p', { class: 'small muted' }, 'Сейчас по P1 и P2 API при ошибке отвечает HTTP 200 с {ok:false}. CR-08 меняет этот общий контракт на 422.')
      ));
      var badge = h('p', null, h('span', { class: 'badge ' + (state.impactPassed ? 't06-badge-ok' : '') }, state.impactPassed ? 'Impact set проверен ✓' : 'Impact set ещё не проверен'));
      wrap.appendChild(badge);

      function changed() {
        state.impactPassed = false;
        badge.firstChild.textContent = 'Impact set ещё не проверен';
        badge.firstChild.className = 'badge';
        save();
        clearFeedback();
        refreshChrome();
      }

      if (state.level === 'basic') {
        var bCard = h('div', { class: 't06-card' },
          h('h3', null, '1. Готовый чек-лист impact set (10 пунктов)'),
          h('p', { class: 'small muted' }, 'Отметьте все обязательные пункты и не отмечайте лишние: impact set должен быть полным и минимальным.')
        );
        var fs = h('fieldset', { class: 't06-options' }, h('legend', null, 'Что входит в impact set CR-08'));
        T06_BASIC_IMPACT_ITEMS.forEach(function (item) {
          var id = 't06c-imp-' + item.id;
          var cb = h('input', { type: 'checkbox', id: id });
          cb.checked = (imp.basicChecklist || []).indexOf(item.id) !== -1;
          cb.addEventListener('change', function () {
            var arr = imp.basicChecklist || (imp.basicChecklist = []);
            if (cb.checked) { if (arr.indexOf(item.id) === -1) arr.push(item.id); }
            else { imp.basicChecklist = arr.filter(function (x) { return x !== item.id; }); }
            changed();
          });
          fs.appendChild(h('label', { class: 't06-opt', for: id }, cb, h('span', null, item.text)));
        });
        bCard.appendChild(fs);
        wrap.appendChild(bCard);
      } else {
        // 1. требования
        var reqCard = h('div', { class: 't06-card' }, h('h3', null, '1. Затронутые требования (отметьте все)'));
        var reqField = h('fieldset', { class: 't06-options' }, h('legend', null, 'Какие требования меняют версию из-за CR-08'));
        T06_REQS.forEach(function (r) {
          var id = 't06c-req-' + r.id;
          var cb = h('input', { type: 'checkbox', id: id });
          cb.checked = (imp.reqs || []).indexOf(r.id) !== -1;
          cb.addEventListener('change', function () {
            var arr = imp.reqs || (imp.reqs = []);
            if (cb.checked) { if (arr.indexOf(r.id) === -1) arr.push(r.id); }
            else { imp.reqs = arr.filter(function (x) { return x !== r.id; }); }
            changed();
          });
          reqField.appendChild(h('label', { class: 't06-opt', for: id }, cb,
            h('span', null, h('strong', null, r.id), ' — ', r.title, ' (', r.ver, ')')));
        });
        reqCard.appendChild(reqField);
        wrap.appendChild(reqCard);

        // 2. действия с тестами
        var taCard = h('div', { class: 't06-card' }, h('h3', null, '2. Что делать с существующими тестами'));
        var taTable = h('table', { class: 't06-table t06-table-ta' },
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, 'Тест'), h('th', { scope: 'col' }, 'Что проверяет'), h('th', { scope: 'col' }, 'Действие')
          ))
        );
        var taBody = h('tbody');
        T06_TESTS.forEach(function (t) {
          var sel = h('select', { 'aria-label': 'Действие с ' + t.id + ': ' + t.checks });
          sel.appendChild(h('option', { value: '' }, '— выберите —'));
          T06_TEST_ACTIONS.forEach(function (o) { sel.appendChild(h('option', { value: o.id }, o.label)); });
          sel.value = (imp.testActions && imp.testActions[t.id]) || '';
          sel.addEventListener('change', function () {
            if (!imp.testActions) imp.testActions = {};
            imp.testActions[t.id] = sel.value;
            changed();
          });
          taBody.appendChild(h('tr', null,
            h('th', { scope: 'row' }, t.id),
            h('td', null, t.checks),
            h('td', null, sel)
          ));
        });
        taTable.appendChild(taBody);
        taCard.appendChild(h('div', { class: 'table-scroll t06-scroll', tabIndex: '0', role: 'region', 'aria-label': 'Таблица действий по тестам' }, taTable));
        wrap.appendChild(taCard);

        // 3. новые тесты
        var ntCard = h('div', { class: 't06-card' }, h('h3', null, '3. Новые тесты (отметьте необходимые)'));
        var ntField = h('fieldset', { class: 't06-options' }, h('legend', null, 'Какие новые тесты нужны для контракта 422'));
        T06_NEW_TEST_OPTIONS.forEach(function (o) {
          var id = 't06c-nt-' + o.id;
          var cb = h('input', { type: 'checkbox', id: id });
          cb.checked = (imp.newTests || []).indexOf(o.id) !== -1;
          cb.addEventListener('change', function () {
            var arr = imp.newTests || (imp.newTests = []);
            if (cb.checked) { if (arr.indexOf(o.id) === -1) arr.push(o.id); }
            else { imp.newTests = arr.filter(function (x) { return x !== o.id; }); }
            changed();
          });
          ntField.appendChild(h('label', { class: 't06-opt', for: id }, cb, h('span', null, o.label)));
        });
        ntCard.appendChild(ntField);
        wrap.appendChild(ntCard);

        // 4. артефакты
        var artCard = h('div', { class: 't06-card' }, h('h3', null, '4. Код и документация (отметьте затронутые артефакты)'));
        var artField = h('fieldset', { class: 't06-options' }, h('legend', null, 'Какие артефакты кода и документации менять'));
        T06_ARTIFACT_OPTIONS.forEach(function (o) {
          var id = 't06c-art-' + o.id;
          var cb = h('input', { type: 'checkbox', id: id });
          cb.checked = (imp.artifacts || []).indexOf(o.id) !== -1;
          cb.addEventListener('change', function () {
            var arr = imp.artifacts || (imp.artifacts = []);
            if (cb.checked) { if (arr.indexOf(o.id) === -1) arr.push(o.id); }
            else { imp.artifacts = arr.filter(function (x) { return x !== o.id; }); }
            changed();
          });
          artField.appendChild(h('label', { class: 't06-opt', for: id }, cb, h('span', null, o.label)));
        });
        artCard.appendChild(artField);
        wrap.appendChild(artCard);

        // 5. зависимость от дефектов
        var depCard = h('div', { class: 't06-card' }, h('h3', null, '5. Зависимость от дефектов'));
        depCard.appendChild(t06SelectField(h, 't06c-defdep', 'Какой дефект связан с CR-08', T06_DEFECT_DEP_OPTIONS, imp.defectDep, '— выберите —', function (v) { imp.defectDep = v; changed(); }));
        wrap.appendChild(depCard);

        // 6. совместимость
        var compCard = h('div', { class: 't06-card' }, h('h3', null, '6. Обратная совместимость и план'));
        var compCb = h('input', { type: 'checkbox', id: 't06c-compat-marked' });
        compCb.checked = imp.compatMarked === true;
        compCb.addEventListener('change', function () { imp.compatMarked = compCb.checked; changed(); });
        compCard.appendChild(h('fieldset', { class: 't06-options' }, h('legend', null, 'Влияние на существующих клиентов'),
          h('label', { class: 't06-opt', for: 't06c-compat-marked' }, compCb,
            h('span', null, 'CR меняет контракт для существующих клиентов: было HTTP 200 с {ok:false}, станет HTTP 422.'))
        ));
        compCard.appendChild(t06SelectField(h, 't06c-compat-plan', 'План совместимости', T06_COMPAT_PLAN_OPTIONS, imp.compatPlan, '— выберите план —', function (v) { imp.compatPlan = v; changed(); }));
        var compTa = h('textarea', { id: 't06c-compat-comment', rows: '2', maxlength: '400', placeholder: 'Например: обновить UI и API одновременно; для внешних клиентов — версия API и предупреждение; откат — вернуть 200 по флагу.' });
        compTa.value = imp.compatComment || '';
        compTa.addEventListener('input', function () { imp.compatComment = compTa.value; changed(); });
        compCard.appendChild(h('div', { class: 'field t06-field' },
          h('label', { for: 't06c-compat-comment' }, 'План совместимости и отката (обязательно в усложнённом уровне)'),
          compTa
        ));
        wrap.appendChild(compCard);
      }

      // общие поля: оценка, решение, согласующий
      var common = h('div', { class: 't06-card' },
        h('h3', null, 'Оценка, решение и согласование'),
        h('div', { class: 'grid-2 t06-grid2' },
          t06SelectField(h, 't06c-estimate', 'Оценка трудоёмкости', T06_ESTIMATE_OPTIONS, imp.estimate, '— выберите —', function (v) { imp.estimate = v; changed(); }),
          t06SelectField(h, 't06c-decision', 'Решение по CR-08', T06_CR_DECISION_OPTIONS, imp.decision, '— выберите —', function (v) { imp.decision = v; changed(); }),
          t06SelectField(h, 't06c-approver', 'Кто согласует (класс B/C)', T06_APPROVER_OPTIONS, imp.approver, '— выберите —', function (v) { imp.approver = v; changed(); })
        )
      );
      wrap.appendChild(common);

      wrap.appendChild(h('div', { class: 't06-actions' },
        h('button', { type: 'button', class: 'btn primary', onclick: checkImpact }, 'Проверить impact set')
      ));
      return wrap;
    }

    function checkImpact() {
      var res = t06EvaluateImpact(state.impact, state.level);
      state.impactPassed = res.ok;
      if (!res.ok) state.fail.impact += 1;
      save();
      render();
      if (res.ok) {
        api.setResult('Impact set CR-08 полон и минимален: переходите к разбору.', 'ok');
        var okGroups = res.groups.filter(function (g) { return g.ok; }).length;
        setFeedback('ok', 'Impact set принят', [
          h('p', null, 'Групп impact set верно: ' + okGroups + ' из ' + res.groups.length + '. Пропусков и лишних пунктов нет.')
        ]);
      } else {
        api.setResult('Impact set содержит пропуски или лишние пункты: прочитайте разбор.', 'error');
        setFeedback('error', 'Impact set пока неверен', [
          h('p', null, 'Замечаний: ' + res.errors.length + '. Проверьте пропуски и лишние пункты:'),
          t06ErrorList(h, res.errors)
        ]);
      }
    }

    /* ----- Шаг 5 ----- */

    function buildStep5() {
      var res = t06CourtResult(state);
      var impactRes = t06EvaluateImpact(state.impact, state.level);
      var wrap = h('section', { class: 'panel t06-step', 'aria-labelledby': 't06c-s5-title' });
      wrap.appendChild(h('h2', { id: 't06c-s5-title', tabIndex: '-1' }, 'Шаг 5. Разбор, чек-лист и запись в досье'));
      var note = h('div', { class: 'ok-box' },
        h('p', null, h('strong', null, 'Все три проверки пройдены. '), 'Результат принят. Заполните ограничение вывода и решение в панели «Результат принят» ниже и нажмите «Записать в досье».')
      );
      wrap.appendChild(note);
      if (!completedThisMount) {
        var manualWrap = h('div', { class: 't06-actions' });
        showManualCompleteButton(manualWrap);
        wrap.appendChild(h('p', { class: 'small muted' }, 'Панель записи в досье не показывается автоматически после перезагрузки. Откройте её кнопкой:'));
        wrap.appendChild(manualWrap);
      }

      var groupsOk = impactRes.groups.filter(function (g) { return g.ok; }).length;
      var mistakes = (state.fail.links || 0) + (state.fail.statuses || 0) + (state.fail.impact || 0);
      function fact(label, value) {
        return h('div', { class: 't06-fact' }, h('strong', null, label), h('span', null, value));
      }
      wrap.appendChild(h('div', { class: 't06-summary-grid' },
        fact('Уровень', state.level === 'basic' ? 'Базовый' : 'Усложнённый'),
        fact('Связи RTM', '7 / 7 строк'),
        fact('Статусы и вердикт', '8 / 8, ' + (state.verdict === 'hold' ? 'не выпускать' : 'выпустить при условиях')),
        fact('Impact set', groupsOk + ' / ' + impactRes.groups.length + ' групп'),
        fact('Ошибок в проверках', String(mistakes)),
        fact('Записей в досье', state.completed ? 'результат принят' : '—')
      ));

      // impact diff / эталон
      var diffCard = h('div', { class: 't06-card' },
        h('h3', null, 'Impact set CR-08: ваш результат и эталон'),
        h('ul', { class: 't06-grouplist' }, impactRes.groups.map(function (g) {
          return h('li', null, h('span', { class: g.ok ? 't06-good' : 't06-bad' }, (g.ok ? '✓ ' : '✗ ') + g.label + (g.ok ? ' — верно' : ' — неверно')));
        }))
      );
      if (impactRes.missed.length) {
        diffCard.appendChild(h('h4', null, 'Пропущено (эталон есть, у вас нет)'));
        diffCard.appendChild(h('ul', null, impactRes.missed.map(function (x) { return h('li', null, x); })));
      }
      if (impactRes.extra.length) {
        diffCard.appendChild(h('h4', null, 'Лишнее (у вас есть, в эталон не входит)'));
        diffCard.appendChild(h('ul', null, impactRes.extra.map(function (x) { return h('li', null, x); })));
      }
      diffCard.appendChild(h('h4', null, 'Эталон impact set CR-08'));
      diffCard.appendChild(h('ul', null,
        h('li', null, h('strong', null, 'Требования: '), 'P1 (v1→v2), P2 (v1→v2). R1/R3/R4/S3 не затрагиваются.'),
        h('li', null, h('strong', null, 'Тесты: '), 'T-05 и T-07 — обновить ожидания 200 → 422; T-06 — перепроверить после фикса DEF-02; новые тесты: 422 + line при незакрытом fence, 422 при missing/corrupted, e2e «ошибка показана, предпросмотр не открывается».'),
        h('li', null, h('strong', null, 'Код и документация: '), 'серверные обработчики /api/build и /api/preview, клиентские обработчики fetch и экран предпросмотра, README / раздел API-контракта.'),
        h('li', null, h('strong', null, 'Дефекты: '), 'DEF-02 — сначала исправить блокер, CR делать после или вместе с фиксом; DEF-03 не затрагивается.'),
        h('li', null, h('strong', null, 'Совместимость: '), 'отмечена (контракт 200 → 422 меняется для существующих клиентов); одновременно обновить UI и API или дать версию/предупреждение внешним клиентам.'),
        h('li', null, h('strong', null, 'Оценка и согласование: '), 'S–M (1–2 дня); принять после/вместе с фиксом DEF-02 или отложить до фикса; согласует PO + тимлид (мини-CCB).')
      ));
      wrap.appendChild(diffCard);

      // эталонная RTM
      var refBody = h('tbody');
      var refEvidence = {
        R1: 'T-01: pass на 2.3.0', R3: 'T-02, T-03: pass на 2.3.0 (fail T-02 на 2.2.1 устаревший)',
        R4: 'T-04: pass на 2.3.0', P1: 'T-05 — нет прогона на 2.3.0 (старый pass на 2.2.1 не считается); T-06 — fail; DEF-02 открыт',
        P2: 'T-07: pass на 2.3.0', S3: 'T-08: прогонов нет', 'T-09': 'сирота: не привязан ни к одному требованию', 'DEF-03': 'сирота: требования нет'
      };
      T06_STATUS_ROWS.forEach(function (row) {
        var testsTxt = row.kind === 'req' ? (T06_REF_LINKS[row.id] || []).join(', ') : '—';
        refBody.appendChild(h('tr', null,
          h('th', { scope: 'row' }, row.id + ' · ' + row.title),
          h('td', null, testsTxt),
          h('td', null, refEvidence[row.id] || '—'),
          h('td', null, h('span', { class: 'badge ' + (row.ref === 'confirmed' ? 't06-badge-ok' : row.ref === 'failed' ? 't06-badge-bad' : 't06-badge-warn') }, t06OptionLabel(T06_STATUS_OPTIONS, row.ref)))
        ));
      });
      wrap.appendChild(h('div', { class: 't06-card' },
        h('h3', null, 'Эталонная RTM на build 2.3.0'),
        h('div', { class: 'table-scroll t06-scroll', tabIndex: '0', role: 'region', 'aria-label': 'Эталонная матрица трассировки' },
          h('table', { class: 'dossier-table t06-table t06-table-ref' },
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'Строка'), h('th', { scope: 'col' }, 'Связанные тесты'),
              h('th', { scope: 'col' }, 'Доказательство на 2.3.0'), h('th', { scope: 'col' }, 'Статус')
            )),
            refBody
          )
        )
      ));

      // чек-лист обоснования
      var rubCard = h('div', { class: 't06-card' },
        h('h3', null, 'Чек-лист обоснования (для самопроверки и защиты, не влияет на автозачёт)')
      );
      var rubField = h('fieldset', { class: 't06-options' }, h('legend', null, 'Отметьте пункты, которые есть в вашем обосновании'));
      T06_RUBRIC_COURT.forEach(function (text, i) {
        var id = 't06c-rub-' + i;
        var cb = h('input', { type: 'checkbox', id: id });
        cb.checked = state.rubric[i] === true;
        cb.addEventListener('change', function () { state.rubric[i] = cb.checked; save(); });
        rubField.appendChild(h('label', { class: 't06-opt', for: id }, cb, h('span', null, text)));
      });
      rubCard.appendChild(rubField);
      rubCard.appendChild(h('p', { class: 'small muted' }, 'Ваше обоснование вердикта: ' + (state.reasoning.trim() || '—')));
      wrap.appendChild(rubCard);

      // экспорт
      wrap.appendChild(h('div', { class: 't06-actions' },
        h('button', { type: 'button', class: 'btn', onclick: function () { exportCourt('json'); } }, 'Скачать JSON'),
        h('button', { type: 'button', class: 'btn', onclick: function () { exportCourt('md'); } }, 'Скачать Markdown')
      ));
      return wrap;
    }

    function courtMarkdown() {
      var res = t06CourtResult(state);
      var impactRes = t06EvaluateImpact(state.impact, state.level);
      var lines = [];
      lines.push('# Релизный суд движка курсов: RTM + impact analysis');
      lines.push('');
      lines.push('- Дата: ' + new Date().toISOString());
      lines.push('- Уровень: ' + (state.level === 'basic' ? 'базовый' : 'усложнённый'));
      lines.push('- Кандидат: build 2.3.0 (baseline 2.3); предыдущая: build 2.2.1');
      lines.push('- Связи RTM: ' + T06_REQS.map(function (r) { return r.id + ' → ' + ((state.links[r.id] || []).join(', ') || '—'); }).join('; ') + '; вне области: ' + (state.orphan.join(', ') || '—'));
      lines.push('');
      lines.push('## Статусы на build 2.3.0');
      lines.push('');
      lines.push('| Строка | Статус | Доказательство |');
      lines.push('|---|---|---|');
      var ev = t06StatusEvidence(state.links);
      T06_STATUS_ROWS.forEach(function (row) {
        lines.push('| ' + row.id + ' | ' + (state.statuses[row.id] ? t06OptionLabel(T06_STATUS_OPTIONS, state.statuses[row.id]) : '—') + ' | ' + String(ev[row.id] || '—').replace(/\|/g, '\\|') + ' |');
      });
      lines.push('');
      lines.push('- Вердикт: ' + t06OptionLabel(T06_VERDICTS, state.verdict));
      if (state.verdict === 'conditional') {
        lines.push('- Условия: ' + T06_CONDITION_OPTIONS.filter(function (o) { return state.conditions.indexOf(o.id) !== -1; }).map(function (o) { return o.label; }).join('; '));
        if (state.conditionsText) lines.push('- Условия (текст): ' + state.conditionsText);
      }
      lines.push('- Обоснование: ' + (state.reasoning.trim() || '—'));
      lines.push('');
      lines.push('## Impact set CR-08');
      lines.push('');
      impactRes.groups.forEach(function (g) { lines.push('- ' + (g.ok ? '✓' : '✗') + ' ' + g.label); });
      if (state.level === 'advanced') {
        var imp = state.impact;
        lines.push('- Требования: ' + ((imp.reqs || []).slice().sort().join(', ') || '—'));
        lines.push('- Тесты: ' + T06_TESTS.map(function (t) { return t.id + ' — ' + t06OptionLabel(T06_TEST_ACTIONS, imp.testActions[t.id] || ''); }).join('; '));
        lines.push('- Новые тесты: ' + T06_NEW_TEST_OPTIONS.filter(function (o) { return (imp.newTests || []).indexOf(o.id) !== -1; }).map(function (o) { return o.label; }).join('; '));
        lines.push('- Артефакты: ' + T06_ARTIFACT_OPTIONS.filter(function (o) { return (imp.artifacts || []).indexOf(o.id) !== -1; }).map(function (o) { return o.label; }).join('; '));
        lines.push('- Зависимость от дефекта: ' + t06OptionLabel(T06_DEFECT_DEP_OPTIONS, imp.defectDep));
        lines.push('- Совместимость: ' + (imp.compatMarked ? 'да' : 'нет') + '; план: ' + t06OptionLabel(T06_COMPAT_PLAN_OPTIONS, imp.compatPlan) + (imp.compatComment ? '; комментарий: ' + imp.compatComment : ''));
      } else {
        var sel = state.impact.basicChecklist || [];
        T06_BASIC_IMPACT_ITEMS.filter(function (i) { return sel.indexOf(i.id) !== -1; }).forEach(function (i) { lines.push('- Выбрано: ' + i.text); });
      }
      lines.push('- Оценка: ' + t06OptionLabel(T06_ESTIMATE_OPTIONS, state.impact.estimate));
      lines.push('- Решение: ' + t06OptionLabel(T06_CR_DECISION_OPTIONS, state.impact.decision));
      lines.push('- Согласующий: ' + t06OptionLabel(T06_APPROVER_OPTIONS, state.impact.approver));
      lines.push('');
      lines.push('## Запись для досье (черновик)');
      lines.push('');
      lines.push('- Тип: ' + res.entry.type + '; метод: ' + res.entry.method);
      lines.push('- Требование / риск: ' + res.entry.requirementOrRisk.text + ' [' + res.entry.requirementOrRisk.refs.join(', ') + ']');
      lines.push('- Ожидание: ' + res.entry.expected);
      lines.push('- Наблюдение: ' + res.entry.observed);
      lines.push('- Условия: ' + res.entry.conditions.version + '; ' + res.entry.conditions.env);
      lines.push('- Статус: ' + res.entry.status + '; решение: ' + res.entry.decision);
      lines.push('- Ограничение вывода: ' + res.entry.limitation);
      lines.push('');
      lines.push('Чек-лист обоснования: ' + T06_RUBRIC_COURT.map(function (t, i) { return (state.rubric[i] ? '[x] ' : '[ ] ') + t; }).join(' '));
      return lines.join('\n') + '\n';
    }

    function exportCourt(format) {
      if (format === 'md') {
        api.download('t06-rtm-court-' + state.level + '.md', courtMarkdown(), 'text/markdown');
        return;
      }
      var res = t06CourtResult(state);
      var impactRes = t06EvaluateImpact(state.impact, state.level);
      var data = {
        trainer: 't06-rtm-court', date: new Date().toISOString(), level: state.level,
        build: '2.3.0', previousBuild: '2.2.1', baseline: '2.3',
        links: state.links, orphan: state.orphan, statuses: state.statuses, verdict: state.verdict,
        conditions: state.conditions, conditionsText: state.conditionsText, reasoning: state.reasoning,
        impact: state.impact, mistakes: state.fail, rubric: state.rubric,
        impactGroups: impactRes.groups, entry: res.entry
      };
      api.download('t06-rtm-court-' + state.level + '.json', JSON.stringify(data, null, 2) + '\n', 'application/json');
    }

    function buildPanel() {
      if (state.step === 1) return buildStep1();
      if (state.step === 2) return buildStep2();
      if (state.step === 3) return buildStep3();
      if (state.step === 4) return buildStep4();
      return buildStep5();
    }

    render();
    return function cleanup() { /* слушатели живут на удалённых узлах root */ };
  }

  /* ================================================================
   *  КОРОТКИЙ: t06-rtm-detector
   * ================================================================ */

  function mountDetector(root, api) {
    var h = api.h;

    function initial() {
      return { v: 1, level: 'basic', started: false, phase: 'intro', cardIndex: 0, answers: {}, completed: false };
    }

    function normalize(raw) {
      var s = initial();
      if (!raw || raw.v !== 1) return s;
      Object.keys(s).forEach(function (k) {
        if (raw[k] !== undefined && raw[k] !== null) s[k] = raw[k];
      });
      if (s.level !== 'advanced') s.level = 'basic';
      if (!s.answers || typeof s.answers !== 'object') s.answers = {};
      if (['intro', 'cards', 'result'].indexOf(s.phase) === -1) s.phase = 'intro';
      if (!s.started) s.phase = 'intro';
      var deckLen = t06DetectorDeck(s.level).length;
      s.cardIndex = Number(s.cardIndex) || 0;
      if (s.cardIndex < 0) s.cardIndex = 0;
      if (s.cardIndex >= deckLen) {
        if (s.phase === 'cards') s.phase = 'result';
        s.cardIndex = Math.max(0, deckLen - 1);
      }
      return s;
    }

    var state = normalize(api.loadState(null));
    var completedThisMount = false;

    function save() { api.saveState(state); }

    root.classList.add('t06-root');
    root.appendChild(h('style', null, T06_CSS));

    var shell = h('div', { class: 't06-shell' });
    var panelHost = h('div');
    var feedback = h('div', { class: 't06-feedback', role: 'status', 'aria-live': 'polite', tabIndex: '-1' });
    shell.appendChild(t06TopLine(h));
    shell.appendChild(panelHost);
    shell.appendChild(feedback);
    root.appendChild(shell);

    function focusHeading() {
      var hd = panelHost.querySelector('h2');
      if (!hd) return;
      hd.setAttribute('tabindex', '-1');
      try { hd.focus({ preventScroll: false }); } catch (e) { try { hd.focus(); } catch (e2) { /* без фокуса */ } }
    }

    function clearFeedback() { t06Clear(feedback); }

    function setFeedback(kind, title, nodes) {
      t06Clear(feedback);
      var cls = kind === 'ok' ? 'ok-box' : kind === 'error' ? 'error-box' : 'warn-box';
      feedback.appendChild(h('div', { class: cls },
        h('p', { class: 't06-fb-title' }, h('strong', null, title)),
        nodes || []
      ));
      try { feedback.focus({ preventScroll: false }); } catch (e) { try { feedback.focus(); } catch (e2) { /* без фокуса */ } }
    }

    function render(focusMode) {
      t06Clear(panelHost);
      panelHost.appendChild(buildPanel());
      if (focusMode === 'heading') focusHeading();
      else if (focusMode === 'feedback') {
        try { feedback.focus({ preventScroll: false }); } catch (e) { /* без фокуса */ }
      } else if (focusMode === 'cardfb') {
        var box = panelHost.querySelector('.t06-cardfb');
        if (box) {
          try { box.focus({ preventScroll: false }); } catch (e) { try { box.focus(); } catch (e2) { /* без фокуса */ } }
        }
      }
    }

    function deck() { return t06DetectorDeck(state.level); }

    function answerOf(id) {
      var key = String(id);
      if (!state.answers[key]) state.answers[key] = { status: '', reason: '', action: '', missing: '', checked: false };
      return state.answers[key];
    }

    function buildIntro() {
      var wrap = h('section', { class: 'panel t06-step', 'aria-labelledby': 't06d-s1-title' });
      wrap.appendChild(h('h2', { id: 't06d-s1-title', tabIndex: '-1' }, 'RTM-детектор: где зелёный врёт?'));
      wrap.appendChild(h('p', null, 'Кандидат к выпуску — build 2.3.0, предыдущая сборка — 2.2.1. На каждой карточке строка RTM и доказательство: определите статус строки и объясните почему. В усложнённом уровне добавьте действие и недостающее доказательство.'));
      wrap.appendChild(h('div', { class: 't06-card' },
        h('h3', null, 'Четыре состояния строки RTM'),
        h('ul', null,
          h('li', null, h('strong', null, 'Подтверждено на нужной сборке: '), 'релевантный тест существует и прошёл на кандидатной сборке 2.3.0, открытого блокера нет.'),
          h('li', null, h('strong', null, 'Не проверено на версии: '), 'тест написан, но на 2.3.0 не прогонялся (есть только старый результат или тест вне набора CI).'),
          h('li', null, h('strong', null, 'Провал / блокер: '), 'на 2.3.0 тест красный и/или открыт блокирующий дефект.'),
          h('li', null, h('strong', null, 'Фантомная связь или неверный оракул: '), 'тест проверяет другое свойство или артефакта с таким ID нет в коде и CI.')
        )
      ));
      wrap.appendChild(h('div', { class: 't06-card' },
        h('h3', null, 'Разобранные примеры'),
        h('ul', null,
          h('li', null, h('strong', null, 'T-02 (R3): '), 'fail на 2.2.1 → pass на 2.3.0, DEF-01 закрыт после фикса → подтверждено на нужной сборке.'),
          h('li', null, h('strong', null, 'T-05 (P1): '), 'pass на 2.2.1, на 2.3.0 прогона нет → не проверено на версии, хотя в RTM стоит «покрыто».')
        )
      ));
      var levelField = h('fieldset', { class: 't06-options' }, h('legend', null, 'Уровень сложности'));
      [
        { id: 'basic', title: 'Базовый (≈3–4 мин)', desc: '5 карточек (1, 2, 3, 4, 6): статус + обоснование из контролируемых вариантов. Зачёт: не менее 8 из 10 полей и в обязательных карточках 2 и 6 верны и статус, и обоснование.' },
        { id: 'advanced', title: 'Усложнённый (≈5–6 мин)', desc: '8 карточек: статус + обоснование + действие + какого доказательства не хватает. Зачёт: статус+действие ≥ 12/16, обоснование+доказательство ≥ 10/16, в карточках 2, 5 и 7 верны статус и действие.' }
      ].forEach(function (lv) {
        var id = 't06d-level-' + lv.id;
        var rb = h('input', { type: 'radio', name: 't06d-level', id: id, value: lv.id, checked: state.level === lv.id, disabled: state.started === true });
        rb.addEventListener('change', function () { if (rb.checked) { state.level = lv.id; save(); } });
        levelField.appendChild(h('label', { class: 't06-opt' + (state.started ? ' t06-opt-disabled' : ''), for: id },
          rb, h('span', null, h('strong', null, lv.title), h('br'), h('span', { class: 'small muted' }, lv.desc))
        ));
      });
      wrap.appendChild(levelField);
      if (state.started) {
        wrap.appendChild(h('p', { class: 'small muted' }, 'Прохождение уже начато. Чтобы сменить уровень, сбросьте ответы.'));
      }
      wrap.appendChild(h('div', { class: 't06-actions' },
        h('button', { type: 'button', class: 'btn primary', onclick: startDetector }, 'Начать'),
        state.started ? h('button', { type: 'button', class: 'btn', onclick: changeDetectorLevel }, 'Сменить уровень и сбросить ответы') : null
      ));
      return wrap;
    }

    function startDetector() {
      state.answers = {};
      state.cardIndex = 0;
      state.started = true;
      state.phase = 'cards';
      state.completed = false;
      completedThisMount = false;
      save();
      clearFeedback();
      render('heading');
    }

    function changeDetectorLevel() {
      if (!window.confirm('Сменить уровень? Текущие ответы будут сброшены.')) return;
      var keep = state.level === 'advanced' ? 'advanced' : 'basic';
      state = initial();
      state.level = keep;
      completedThisMount = false;
      t06HideCompletion();
      save();
      clearFeedback();
      render('heading');
    }

    function completeDetector() {
      t06ShowCompletion();
      api.complete(t06DetectorResult(state));
    }

    function buildCard() {
      var cards = deck();
      if (state.cardIndex >= cards.length) {
        state.phase = 'result';
        save();
        return buildResult();
      }
      var card = cards[state.cardIndex];
      var ans = answerOf(card.id);
      var checked = ans.checked === true;
      var ev = checked ? t06EvalDetectorAnswer(card, ans, state.level) : null;
      var checkedCount = cards.filter(function (c) { return answerOf(c.id).checked === true; }).length;

      var wrap = h('section', { class: 'panel t06-step', 'aria-labelledby': 't06d-card-title' });
      wrap.appendChild(h('div', { class: 't06-progress' },
        h('h2', { id: 't06d-card-title', tabIndex: '-1' }, 'Карточка ' + (state.cardIndex + 1) + ' из ' + cards.length + ' · карточка №' + card.id),
        h('span', { class: 'badge' }, 'Проверено: ' + checkedCount + ' из ' + cards.length)
      ));
      wrap.appendChild(h('div', { class: 't06-card' },
        h('h3', null, card.row + ' · ' + card.rtm),
        h('p', null, card.evidence),
        h('p', { class: 'small muted' }, 'Кандидат: build 2.3.0; предыдущая: build 2.2.1. Оценка по ключу: ' + (ans.checked ? 'ответ зафиксирован и учтён' : 'первый ответ будет учтён в счёте') + '.')
      ));

      // статус
      var stField = h('fieldset', { class: 't06-options' }, h('legend', null, '1. Статус строки RTM'));
      T06_DETECTOR_STATUS_OPTIONS.forEach(function (o) {
        var rid = 't06d-st-' + o.id;
        var rb = h('input', { type: 'radio', name: 't06d-status', id: rid, value: o.id, disabled: checked, checked: ans.status === o.id });
        rb.addEventListener('change', function () { if (rb.checked) { ans.status = o.id; save(); } });
        stField.appendChild(h('label', { class: 't06-opt' + (checked ? ' t06-opt-disabled' : ''), for: rid }, rb, h('span', null, o.label)));
      });
      wrap.appendChild(stField);

      // обоснование (контролируемое поле)
      var reasonSel = h('select', { id: 't06d-reason', disabled: checked });
      reasonSel.appendChild(h('option', { value: '' }, '— выберите обоснование —'));
      T06_DETECTOR_REASON_OPTIONS.forEach(function (o) { reasonSel.appendChild(h('option', { value: o.id }, o.label)); });
      reasonSel.value = ans.reason || '';
      reasonSel.addEventListener('change', function () { ans.reason = reasonSel.value; save(); });
      wrap.appendChild(h('div', { class: 'field t06-field' },
        h('label', { for: 't06d-reason' }, '2. Почему? (обоснование из контролируемых вариантов)'),
        reasonSel
      ));

      if (state.level === 'advanced') {
        var actSel = h('select', { id: 't06d-action', disabled: checked });
        actSel.appendChild(h('option', { value: '' }, '— выберите действие —'));
        T06_DETECTOR_ACTION_OPTIONS.forEach(function (o) { actSel.appendChild(h('option', { value: o.id }, o.label)); });
        actSel.value = ans.action || '';
        actSel.addEventListener('change', function () { ans.action = actSel.value; save(); });
        var misSel = h('select', { id: 't06d-missing', disabled: checked });
        misSel.appendChild(h('option', { value: '' }, '— выберите —'));
        T06_DETECTOR_MISSING_OPTIONS.forEach(function (o) { misSel.appendChild(h('option', { value: o.id }, o.label)); });
        misSel.value = ans.missing || '';
        misSel.addEventListener('change', function () { ans.missing = misSel.value; save(); });
        wrap.appendChild(h('div', { class: 'grid-2 t06-grid2' },
          h('div', { class: 'field t06-field' }, h('label', { for: 't06d-action' }, '3. Действие по строке'), actSel),
          h('div', { class: 'field t06-field' }, h('label', { for: 't06d-missing' }, '4. Какого доказательства не хватает?'), misSel)
        ));
      }

      if (checked) {
        var fbCls = ev.ok ? 'ok-box' : 'error-box';
        var fb = h('div', { class: 't06-cardfb ' + fbCls, tabIndex: '-1', role: 'status', 'aria-live': 'polite' },
          h('p', null, h('strong', null, ev.ok ? 'Верно: все поля карточки совпали с ключом.' : 'Есть ошибки: ответ зафиксирован и учтён в счёте.'))
        );
        var ul = h('ul');
        ev.fields.forEach(function (f) {
          var isWrong = ev.wrong.some(function (w) { return w.field === f; });
          ul.appendChild(h('li', null,
            h('strong', null, T06_DETECTOR_FIELD_LABELS[f] + ': '),
            isWrong
              ? ['неверно — ваш ответ «', t06DetectorAnswerLabel(f, ans[f]), '»; ключ: «', t06DetectorAnswerLabel(f, card[f]), '».']
              : ['верно — «', t06DetectorAnswerLabel(f, ans[f]), '».']
          ));
        });
        fb.appendChild(ul);
        fb.appendChild(h('p', null, h('strong', null, 'Разбор: '), card.why));
        wrap.appendChild(fb);
      }

      var last = state.cardIndex === cards.length - 1;
      var btn;
      if (!checked) {
        btn = h('button', { type: 'button', class: 'btn primary', onclick: function () { answerCard(card, ans); } }, 'Ответить');
      } else {
        btn = h('button', { type: 'button', class: 'btn primary', onclick: nextCard }, last ? 'К результату →' : 'Следующая карточка →');
      }
      wrap.appendChild(h('div', { class: 't06-actions' }, btn));
      return wrap;
    }

    function answerCard(card, ans) {
      var fields = t06DetectorFields(state.level);
      var missing = fields.filter(function (f) { return !ans[f]; });
      if (missing.length) {
        api.setResult('Ответ по карточке неполный: выберите значения во всех полях.', 'error');
        setFeedback('warn', 'Ответ неполный', [
          h('p', null, 'Не заполнено: ' + missing.map(function (f) { return T06_DETECTOR_FIELD_LABELS[f]; }).join(', ') + '. Заполните и нажмите «Ответить» ещё раз — попытка не засчитана.')
        ]);
        return;
      }
      ans.checked = true;
      save();
      clearFeedback();
      var ev = t06EvalDetectorAnswer(card, ans, state.level);
      render('cardfb');
      if (ev.ok) api.setResult('Карточка ' + card.id + ' (' + card.row + '): верно.', 'ok');
      else api.setResult('Карточка ' + card.id + ' (' + card.row + '): есть ошибки — прочитайте разбор.', 'error');
    }

    function nextCard() {
      var cards = deck();
      if (state.cardIndex < cards.length - 1) {
        state.cardIndex += 1;
        save();
        clearFeedback();
        render('heading');
        return;
      }
      state.phase = 'result';
      save();
      clearFeedback();
      var score = t06DetectorScore(state.answers, state.level);
      if (score.pass && !state.completed) {
        state.completed = true;
        completedThisMount = true;
        save();
        completeDetector();
      }
      render('heading');
      if (score.pass) api.setResult('Зачёт: RTM-диагностика пройдена.', 'ok');
      else api.setResult('Пока не зачёт: посмотрите разбор и пройдите ещё раз.', 'error');
    }

    function retryDetector() {
      state.answers = {};
      state.cardIndex = 0;
      state.phase = 'cards';
      state.started = true;
      state.completed = false;
      completedThisMount = false;
      t06HideCompletion();
      save();
      clearFeedback();
      render('heading');
    }

    function buildResult() {
      var score = t06DetectorScore(state.answers, state.level);
      var cards = deck();
      var wrap = h('section', { class: 'panel t06-step', 'aria-labelledby': 't06d-res-title' });
      wrap.appendChild(h('h2', { id: 't06d-res-title', tabIndex: '-1' }, 'Результат RTM-диагностики · ' + (state.level === 'basic' ? 'базовый уровень' : 'усложнённый уровень')));

      if (score.pass) {
        wrap.appendChild(h('div', { class: 'ok-box' },
          h('p', null, h('strong', null, 'Зачёт. '), 'Порог пройден, в обязательных карточках (' + score.mandatory.join(', ') + ') верны ' + (state.level === 'basic' ? 'статус и обоснование' : 'статус и действие') + '. Результат принят: заполните ограничение вывода и решение в панели «Результат принят» ниже и нажмите «Записать в досье».')
        ));
      } else {
        var why = [];
        if (score.checked < cards.length) why.push('отвечены не все карточки (' + score.checked + ' из ' + cards.length + ')');
        if (!score.mandatoryOk) why.push('есть ошибки в обязательных карточках ' + score.mandatory.join(', '));
        if (state.level === 'basic' && score.correct < 8) why.push('верных полей ' + score.correct + ' из ' + score.total + ' (нужно не менее 8)');
        if (state.level === 'advanced') {
          if (score.core.correct < 12) why.push('статус+действие ' + score.core.correct + ' из 16 (нужно не менее 12)');
          if (score.evidence.correct < 10) why.push('обоснование+доказательство ' + score.evidence.correct + ' из 16 (нужно не менее 10)');
        }
        wrap.appendChild(h('div', { class: 'error-box' },
          h('p', null, h('strong', null, 'Пока не зачёт. '), 'Причина: ' + why.join('; ') + '. Посмотрите разбор ошибок и пройдите ещё раз — карточки и ключи те же.'),
          h('p', { class: 'small' }, 'Порог: ' + (state.level === 'basic' ? '≥ 8/10 полей и в карточках 2, 6 верны статус и обоснование.' : 'статус+действие ≥ 12/16, обоснование+доказательство ≥ 10/16, в карточках 2, 5, 7 верны статус и действие.'))
        ));
      }

      if (score.pass && !completedThisMount) {
        var manual = h('button', { type: 'button', class: 'btn' }, 'Показать панель «Результат принят» для записи в досье');
        manual.addEventListener('click', function () {
          if (completedThisMount) return;
          completedThisMount = true;
          manual.disabled = true;
          manual.textContent = 'Панель открыта ниже';
          completeDetector();
        });
        wrap.appendChild(h('div', { class: 't06-actions' }, manual));
      }

      function fact(label, value) {
        return h('div', { class: 't06-fact' }, h('strong', null, label), h('span', null, value));
      }
      var facts = [
        fact('Проверено карточек', score.checked + ' / ' + score.cards),
        fact('Статус', score.byField.status.correct + ' / ' + score.byField.status.total),
        fact('Обоснование', score.byField.reason.correct + ' / ' + score.byField.reason.total)
      ];
      if (state.level === 'advanced') {
        facts.push(fact('Действие', score.byField.action.correct + ' / ' + score.byField.action.total));
        facts.push(fact('Не хватает доказательства', score.byField.missing.correct + ' / ' + score.byField.missing.total));
        facts.push(fact('Статус+действие', score.core.correct + ' / 16 (порог 12)'));
        facts.push(fact('Обоснование+доказательство', score.evidence.correct + ' / 16 (порог 10)'));
        facts.push(fact('Всего верных полей', score.correct + ' / ' + score.total));
      } else {
        facts.push(fact('Всего верных полей', score.correct + ' / ' + score.total + ' (порог 8)'));
      }
      facts.push(fact('Обязательные карточки ' + score.mandatory.join(', '), score.mandatoryOk ? 'верно ✓' : 'есть ошибки ✗'));
      wrap.appendChild(h('div', { class: 't06-summary-grid' }, facts));

      // разбор всех карточек
      var reviewCard = h('div', { class: 't06-card' }, h('h3', null, 'Разбор карточек: ваш ответ ↔ ключ'));
      var list = h('ul', { class: 't06-review' });
      cards.forEach(function (card, idx) {
        var ans = answerOf(card.id);
        var ev = t06EvalDetectorAnswer(card, ans, state.level);
        var hasErrors = ev.wrong.length > 0;
        var title = 'Карточка ' + (idx + 1) + ' (№' + card.id + ') · ' + card.row + ' — ' + (hasErrors ? 'ошибок: ' + ev.wrong.length : 'всё верно ✓');
        var det = h('details', { open: hasErrors || !score.pass },
          h('summary', null, title)
        );
        var ul = h('ul');
        ev.fields.forEach(function (f) {
          var isWrong = ev.wrong.some(function (w) { return w.field === f; });
          ul.appendChild(h('li', null,
            h('strong', null, T06_DETECTOR_FIELD_LABELS[f] + ': '),
            isWrong
              ? ['ваш ответ «', t06DetectorAnswerLabel(f, ans[f]), '» — ', h('span', { class: 't06-bad' }, 'неверно'), '; ключ: «', t06DetectorAnswerLabel(f, card[f]), '».']
              : ['«', t06DetectorAnswerLabel(f, ans[f]), '» — ', h('span', { class: 't06-good' }, 'верно'), '.']
          ));
        });
        det.appendChild(ul);
        det.appendChild(h('p', { class: 'small' }, h('strong', null, 'Почему: '), card.why));
        var li = h('li', null, det);
        list.appendChild(li);
      });
      reviewCard.appendChild(list);
      wrap.appendChild(reviewCard);

      // экспорт
      wrap.appendChild(h('div', { class: 't06-actions' },
        h('button', { type: 'button', class: 'btn primary', onclick: retryDetector }, 'Пройти ещё раз'),
        h('button', { type: 'button', class: 'btn', onclick: function () { exportDetector('json'); } }, 'Скачать JSON'),
        h('button', { type: 'button', class: 'btn', onclick: function () { exportDetector('md'); } }, 'Скачать Markdown'),
        h('button', { type: 'button', class: 'btn', onclick: resetDetectorToIntro }, 'Сменить уровень')
      ));
      return wrap;
    }

    function resetDetectorToIntro() {
      if (!window.confirm('Вернуться к выбору уровня? Текущие ответы будут сброшены.')) return;
      var keep = state.level === 'advanced' ? 'advanced' : 'basic';
      state = initial();
      state.level = keep;
      completedThisMount = false;
      t06HideCompletion();
      save();
      clearFeedback();
      render('heading');
    }

    function detectorMarkdown() {
      var score = t06DetectorScore(state.answers, state.level);
      var res = t06DetectorResult(state);
      var lines = [];
      lines.push('# RTM-детектор: где зелёный врёт?');
      lines.push('');
      lines.push('- Дата: ' + new Date().toISOString());
      lines.push('- Уровень: ' + (state.level === 'basic' ? 'базовый' : 'усложнённый'));
      lines.push('- Счёт: ' + score.correct + ' / ' + score.total + '; обязательные карточки ' + score.mandatory.join(', ') + ': ' + (score.mandatoryOk ? 'верно' : 'есть ошибки') + '; зачёт: ' + (score.pass ? 'да' : 'нет'));
      lines.push('');
      lines.push('| Карточка | Строка RTM | Поле | Ваш ответ | Ключ | Итог |');
      lines.push('|---|---|---|---|---|---|');
      deck().forEach(function (card) {
        var ans = answerOf(card.id);
        var ev = t06EvalDetectorAnswer(card, ans, state.level);
        ev.fields.forEach(function (f) {
          var isWrong = ev.wrong.some(function (w) { return w.field === f; });
          lines.push('| ' + card.id + ' | ' + card.row + ' | ' + T06_DETECTOR_FIELD_LABELS[f] + ' | ' + t06DetectorAnswerLabel(f, ans[f]).replace(/\|/g, '\\|') + ' | ' + t06DetectorAnswerLabel(f, card[f]).replace(/\|/g, '\\|') + ' | ' + (isWrong ? 'неверно' : 'верно') + ' |');
        });
      });
      lines.push('');
      lines.push('## Запись для досье (черновик)');
      lines.push('');
      lines.push('- Тип: ' + res.entry.type + '; метод: ' + res.entry.method);
      lines.push('- Требование / риск: ' + res.entry.requirementOrRisk.text + ' [' + res.entry.requirementOrRisk.refs.join(', ') + ']');
      lines.push('- Наблюдение: ' + res.entry.observed);
      lines.push('- Статус: ' + res.entry.status + '; решение: ' + res.entry.decision);
      lines.push('- Ограничение вывода: ' + res.entry.limitation);
      return lines.join('\n') + '\n';
    }

    function exportDetector(format) {
      if (format === 'md') {
        api.download('t06-rtm-detector-' + state.level + '.md', detectorMarkdown(), 'text/markdown');
        return;
      }
      var res = t06DetectorResult(state);
      var data = {
        trainer: 't06-rtm-detector', date: new Date().toISOString(), level: state.level,
        build: '2.3.0', previousBuild: '2.2.1', answers: state.answers,
        score: t06DetectorScore(state.answers, state.level), entry: res.entry
      };
      api.download('t06-rtm-detector-' + state.level + '.json', JSON.stringify(data, null, 2) + '\n', 'application/json');
    }

    function buildPanel() {
      if (state.phase === 'intro') return buildIntro();
      if (state.phase === 'cards') return buildCard();
      return buildResult();
    }

    render();
    return function cleanup() { /* слушатели живут на удалённых узлах root */ };
  }

  /* ---------- Регистрация занятия ---------- */

  Q.registerLesson({
    id: 't06',
    number: 6,
    slug: 't06',
    title: 'Управление требованиями, трассировка и изменения',
    summary: 'RTM как доказательство на сборке: связи требований и тестов, статусы прогонов, вердикт о выпуске и impact analysis для CR-08 на учебном кейсе движка курсов.',
    minutes: 80,
    source: T06_SOURCE,
    trainers: [
      {
        id: 't06-rtm-court',
        kind: 'flagship',
        minutes: 13,
        title: 'Релизный суд движка курсов: RTM + impact analysis',
        goal: 'Связать 6 требований с 9 тестами и прогонами на сборках 2.2.1/2.3.0, выставить статусы доказательств и вердикт о выпуске, собрать минимальный impact set для CR-08 (200 → 422) и записать находку в досье.',
        keywords: 'RTM, матрица трассировки, трассируемость, impact analysis, CR-08, вердикт о выпуске, покрытие, сборка 2.3.0, DEF-02, 422, сирота, фантомная связь',
        context: [
          'Кандидат к выпуску — build 2.3.0 (baseline 2.3), предыдущая сборка — 2.2.1. Движок курсов собирает презентацию из Markdown-черновика; требования R1, R3, R4, P1, P2, S3 и тесты T-01…T-09 — учебная модель на основе фактов konspekt-app.',
          'Если вы пропустили прошлую пару: RTM (матрица прослеживаемости) связывает требование с тестами и результатами их прогонов на конкретной сборке. Тест-кейс без прогона на нужной сборке ничего не доказывает.',
          'Все данные (требования, тесты, прогоны, дефекты, CR-08) даны на экране в справочнике; знать предыдущие занятия не требуется. Работайте в паре или индивидуально, всё сохраняется в браузере.'
        ],
        theory: [
          { title: 'Покрытие — это доказательство, а не строка в таблице', text: '«Подтверждено на нужной сборке» = нужный тест проверяет именно это свойство, существует в коде и прошёл на кандидатной сборке 2.3.0; открытый блокирующий дефект исключает подтверждение. Pass на старой сборке 2.2.1 и наличие тест-кейса доказательством не являются.' },
          { title: 'Четыре состояния строки RTM', text: 'Подтверждено на нужной сборке; не проверено на версии (тест написан, но нет прогона на 2.3.0); провал/блокер (красный тест или открытый блокер); фантомная связь или неверный оракул (артефакта нет или тест проверяет другое свойство).' },
          { title: 'Сироты и разрывы', text: 'Тест без требования (T-09) и дефект без требования (DEF-03) — вне области: их нельзя привязывать к требованию ради «зелёной» матрицы. Требование без теста (S3 без прогона T-08) — разрыв, который нужно закрыть.' },
          { title: 'Impact analysis для CR-08', text: 'CR меняет общий контракт ошибок: HTTP 200 с {ok:false} → HTTP 422 с {ok:false, error, line}. Смотрите не только на прямое требование P1, но и на P2 (тот же контракт 200 для missing/corrupted), на тесты с ожиданием 200 (T-05, T-07), на перепроверку T-06 после фикса DEF-02, код/доки и обратную совместимость.' },
          { title: 'Минимальность impact set', text: 'В impact set входит только то, что действительно меняется из-за CR. R1, R3, R4 и S3 не затрагиваются; DEF-03 (minor, вне области) в объём не входит. Лишние пункты — такая же ошибка, как пропуски.' }
        ],
        hints: [
          'По каждой строке RTM спросите: какой тест проверяет именно это свойство и что он показал на кандидатной сборке 2.3.0? Pass на 2.2.1 и наличие теста в коде не считаются.',
          'В CR-08 ищите общий контракт ошибок: и P1, и P2 обещают HTTP 200 с ok:false при ошибке; значит, затронуты оба требования, T-05 и T-07 обновляются, а T-06 перепроверяется после фикса DEF-02.',
          'Эталон: R1, R3, R4, P2 подтверждены; P1 — провал/блокер (DEF-02, T-06 fail, T-05 без прогона на 2.3.0); S3 — не проверено на версии; T-09 и DEF-03 вне области. Impact set: {P1, P2}; T-05 и T-07 обновить, T-06 перепроверить; код/доки — /api/build, /api/preview, клиент, README/API; DEF-02 сначала исправить; согласующий PO + тимлид (мини-CCB).'
        ],
        source: T06_SOURCE,
        modelNote: 'Учебная модель: требования, прогоны, дефекты и CR-08 построены на фактах konspekt-app (R1–R6, HTTP 200 с ok:false, атомарное сохранение, CRLF, повторная публикация); прогоны и дефекты учебные, не утверждения о реальном репозитории или CI.',
        mount: mountCourt
      },
      {
        id: 't06-rtm-detector',
        kind: 'short',
        minutes: 6,
        title: 'RTM-детектор: где зелёный врёт?',
        goal: 'За 6 минут различить 4 состояния строки RTM (подтверждено на нужной сборке; не проверено на версии; провал/блокер; фантомная связь или неверный оракул) на 8 карточках и выбрать действие по строке.',
        keywords: 'RTM, зелёный тест, ложное покрытие, фантомная трассировка, неверный оракул, старая сборка, DEF-02, T-05, T-08, T-10, диагностика',
        context: [
          'Кандидат к выпуску — build 2.3.0, предыдущая сборка — 2.2.1. Каждая карточка — строка RTM и доказательство из кода/CI/журнала дефектов (учебная модель движка курсов konspekt-app).',
          'Если вы не знаете прошлую тему: RTM связывает требование с тестами; «зелёный» статус в RTM может врать, если тест не проверяет нужное свойство, артефакта нет или прогон был на старой сборке. Все определения — на первом экране.'
        ],
        theory: [
          { title: 'Подтверждено на нужной сборке', text: 'Релевантный тест существует, проверяет заявленное свойство и прошёл на кандидатной сборке 2.3.0; открытого блокирующего дефекта нет. Пример: R1 ← T-01 (pass на 2.3.0).' },
          { title: 'Не проверено на версии', text: 'Тест написан, но на 2.3.0 не прогонялся: есть только pass на 2.2.1 (T-05) или тест не включён в набор CI (T-08). Наличие теста в коде — не доказательство.' },
          { title: 'Провал / блокер', text: 'На 2.3.0 тест красный и/или открыт блокирующий дефект. Пример: P1 ← T-06 (fail на 2.3.0, DEF-02 открыт и помечен блокером).' },
          { title: 'Фантомная связь или неверный оракул', text: 'Связь в RTM не подтверждается: тест проверяет другое свойство (T-09 для R4, T-11 для P2) или теста с таким ID нет в репозитории и CI (T-10). Это ложное покрытие.' }
        ],
        hints: [
          'Проверьте три вопроса: тест проверяет то самое свойство? артефакт существует? есть ли прогон именно на 2.3.0?',
          'Красный на 2.2.1 после фикса и зелёного на 2.3.0 — не блокер; pass на 2.2.1 без прогона на 2.3.0 — не доказательство.',
          'Ключ: 1 — подтверждено; 2 — не проверено на версии; 3 — подтверждено; 4 — провал/блокер; 5 — не проверено на версии; 6 — ложная связь (неверный оракул); 7 — фантомная связь; 8 — неверный оракул.'
        ],
        source: T06_SOURCE,
        modelNote: 'Учебная модель RTM-строк движка курсов: 8 карточек построены на данных §6.2 отчёта «Занятие-08.md»; прогоны, дефекты и CI-отчёт учебные.',
        mount: mountDetector
      }
    ]
  });
})();
