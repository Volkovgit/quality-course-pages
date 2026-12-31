/* Тренажёры занятия 1 «Качество ПО и ISO/IEC 25010:2023».
 * Классический скрипт: без сети, без eval, без внешних зависимостей.
 * Подключается после core.js и dossier-core.js. */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }
  function fmtNum(n) {
    return String(n).replace('.', ',');
  }

  /* =====================================================================
   *  t01-evidence — данные
   * ===================================================================== */
  /* DATA-START t01-evidence */
  var EV_CHARS = [
    { key: 'functional', short: 'Функциональная пригодность', en: 'functional suitability', subs: 'functional completeness, functional correctness, functional appropriateness', def: 'Полнота и корректность выполнения нужных функций.' },
    { key: 'performance', short: 'Производительность', en: 'performance efficiency', subs: 'time behaviour, resource utilization, capacity', def: 'Время отклика, использование ресурсов, пропускная способность.' },
    { key: 'compatibility', short: 'Совместимость', en: 'compatibility', subs: 'co-existence, interoperability', def: 'Сосуществование с другими продуктами и обмен данными с ними.' },
    { key: 'interaction', short: 'Взаимодействие с пользователем', en: 'interaction capability', subs: 'appropriateness recognisability, learnability, operability, user error protection, user engagement, inclusivity, user assistance, self-descriptiveness', def: 'Насколько человек может эффективно и безопасно взаимодействовать с продуктом.' },
    { key: 'reliability', short: 'Надёжность', en: 'reliability', subs: 'faultlessness, fault tolerance, availability, recoverability', def: 'Работа без отказов, устойчивость к сбоям, доступность, восстановление.' },
    { key: 'security', short: 'Защищённость', en: 'security', subs: 'confidentiality, integrity, non-repudiation, accountability, authenticity, resistance', def: 'Защита информации и системы от угроз и несанкционированного доступа.' },
    { key: 'maintainability', short: 'Сопровождаемость', en: 'maintainability', subs: 'modularity, reusability, analysability, modifiability, testability', def: 'Насколько продукт можно анализировать, изменять и тестировать.' },
    { key: 'flexibility', short: 'Гибкость', en: 'flexibility', subs: 'adaptability, scalability, installability, replaceability', def: 'Адаптация, масштабирование, установка и замена.' },
    { key: 'safety', short: 'Безопасность (safety)', en: 'safety', subs: 'operational constraint, risk identification, fail safe, hazard warning, safe integration', def: 'Отсутствие недопустимого вреда людям, имуществу и среде; не то же самое, что security.' }
  ];
  var EV_BUCKETS = EV_CHARS.concat([
    { key: 'insufficient', short: 'Недостаточно данных', en: 'no evidence', subs: 'мнение, метрика-прокси, пробел', def: 'Улики нет, она неполная или не подтверждает характеристику продукта.' }
  ]);
  var EV_TYPES_BASIC = [
    { key: 'run', label: 'Прогон/измерение' },
    { key: 'test', label: 'Автотест (код теста)' },
    { key: 'claim', label: 'Документ/заявление/код' },
    { key: 'other', label: 'Мнение / прокси / пробел' }
  ];
  var EV_TYPES_ADV = [
    { key: 'run', label: 'Прогон/измерение' },
    { key: 'test', label: 'Автотест (код теста)' },
    { key: 'claim', label: 'Документ/заявление/код' },
    { key: 'opinion', label: 'Мнение' },
    { key: 'proxy', label: 'Метрика-прокси' },
    { key: 'gap', label: 'Пробел (данных нет)' }
  ];
  var EV_TYPE_LABELS = {
    run: 'Прогон/измерение', test: 'Автотест (код теста)', claim: 'Документ/заявление/код',
    opinion: 'Мнение', proxy: 'Метрика-прокси', gap: 'Пробел (данных нет)', other: 'Мнение / прокси / пробел'
  };
  var EV_CARDS = [
    { id: 'C1', text: '«Собранный presentation.html открывается двойным кликом по файлу (file://) и работает без сервера и интернета»', source: 'README.md, раздел «Формат конспекта»', char: 'flexibility', type: 'claim', basicType: 'claim',
      why: 'Заявление README про установку и работу без сервера — это гибкость (installability). В репозитории есть e2e-тест tests/e2e/flow.test.js:121, но в этой сессии он не запускался — уверенность средняя.',
      hint: 'Работа без сервера и интернета — это про установку/замену окружения или про обмен с другими системами?',
      dossier: 'заявление README; e2e-тест есть, но не запускался' },
    { id: 'C2', text: 'Прогон 31.12.2026: node --test tests/unit/*.test.js → 74 pass, 0 fail, 116 ms', source: 'фактический вывод команды, 31.12.2026', char: 'functional', type: 'run', basicType: 'run',
      why: 'Факт прогона подтверждает функциональную корректность только на уровне unit-тестов (functional correctness) и не доказывает работу всего продукта.',
      hint: 'Это эталонные сценарии всего продукта или проверка отдельных модулей?',
      dossier: 'прогон: 74 unit-теста, 31.12.2026' },
    { id: 'C3', text: '«На узком экране нет горизонтального переполнения, навигация доступна»; «длинное содержимое доступно прокруткой, текст не обрезан»', source: 'tests/visual/presentation.visual.test.js:268, 255', char: 'interaction', type: 'test', basicType: 'test',
      why: 'Тест про доступность и инклюзивность (inclusivity/operability) внутри interaction capability, а не про гибкость. Прогон Playwright в сессии не подтверждён — это код теста.',
      hint: 'Речь о том, как человек пользуется интерфейсом, или о переносе на другую платформу?',
      dossier: 'код visual-теста; прогон не подтверждён' },
    { id: 'C4', text: '«Скрытые слайды не попадают в обход по Tab; фокус на кнопке виден»', source: 'tests/visual/presentation.visual.test.js:168, 189', char: 'interaction', type: 'test', basicType: 'test',
      why: 'Клавиатурная доступность — это operability внутри interaction capability; к надёжности она отношения не имеет. Прогон в сессии не подтверждён.',
      hint: 'Клавиатурная навигация — свойство взаимодействия с пользователем.',
      dossier: 'код visual-теста; прогон не подтверждён' },
    { id: 'C5', text: '«В приложении один черновик, без каталога документов, истории версий, резервного копирования и разграничения доступа (по спецификации)»; черновик — в localStorage одного профиля', source: 'README.md, «Ограничения»', char: 'security', type: 'claim', basicType: 'claim',
      why: 'Это ограничение по спецификации, а не «баг»: нет разграничения доступа и подотчётности (confidentiality/accountability). Важно для сценария «общий класс и чужие черновики».',
      hint: 'Чего не хватает: устойчивости к сбоям или контроля доступа к данным?',
      dossier: 'ограничение по спецификации' },
    { id: 'C6', text: '«HTML и JS из конспекта не исполняются: <script> и <img onerror> превращаются в экранированный текст»', source: 'tests/unit/builder.test.js:273 (в составе 74 unit-тестов)', char: 'security', type: 'test', basicType: 'test',
      why: 'Проверено unit-тестом в составе зелёного прогона: это защита от инъекции контента (integrity/resistance), то есть защищённость, а не надёжность.',
      hint: 'Это про сохранность данных при сбое или про защиту от вредоносного ввода?',
      dossier: 'unit-тест в составе 74' },
    { id: 'C7', text: '«Повреждённый draft.json → статус corrupted, файл не перезаписывается; атомарная запись не оставляет .tmp; явное сохранение восстанавливает работу»', source: 'tests/unit/storage.test.js (в составе 74 unit-тестов)', char: 'reliability', type: 'test', basicType: 'test',
      why: 'Восстановление после повреждения и атомарная запись — это надёжность (fault tolerance/recoverability), а не security.',
      hint: 'Поведение при сбое и восстановление — какая характеристика?',
      dossier: 'unit-тест в составе 74' },
    { id: 'C8', text: '«lib/renderB.js — 44 строки, чистая функция без файлов, DOM и сети; тесты на детерминизм и TypeError»', source: 'lib/renderB.js, tests/unit/renderB.test.js', char: 'maintainability', type: 'claim', basicType: 'claim',
      why: 'Мало строк и чистая функция с тестами — сигнал анализируемости и тестируемости (analysability/testability), но не полная оценка сопровождаемости.',
      hint: 'Чистая функция и тесты на детерминизм — это про изменение и анализ кода.',
      dossier: 'код и unit-тесты; сигнал, не полная оценка' },
    { id: 'C9', text: '«В репозитории нет замеров времени предпросмотра, памяти и пропускной способности»', source: 'отсутствие артефактов', char: 'insufficient', type: 'gap', basicType: 'other',
      why: 'Это пробел по performance efficiency, а не измерение: отсутствие улики — не «0» и не «5», нужен замер (p95 времени, память, пропускная способность).',
      hint: 'Улика говорит о свойстве продукта или об отсутствии данных?',
      dossier: 'пробел: замеров производительности нет' },
    { id: 'C10', text: 'Один отзыв в чате: «У меня всё летало, удобно» (без даты, устройства, задачи)', source: 'цитата из чата', char: 'insufficient', type: 'opinion', basicType: 'other',
      why: 'Единичный отзыв — мнение и сигнал для юзабилити-теста, а не измерение interaction capability.',
      hint: 'Это измерение или чьё-то впечатление без условий?',
      dossier: 'мнение: один отзыв' },
    { id: 'C11', text: '«server.js — 245 строк, lib/builder.js — 416, lib/storage.js — 118»', source: 'wc -l / факт', char: 'insufficient', type: 'proxy', basicType: 'other',
      why: 'LOC — метрика-прокси: объём кода не измеряет сопровождаемость, по нему нельзя ставить оценку.',
      hint: 'Число строк кода измеряет сопровождаемость или только объём?',
      dossier: 'прокси: LOC не измеряет сопровождаемость' },
    { id: 'C12', text: '«В README нет анализа вреда; продукт — редактор учебных презентаций, не управляет оборудованием»', source: 'README.md', char: 'insufficient', type: 'gap', basicType: 'other',
      why: 'Safety — новая характеристика 2023 года. Для учебного редактора вред низкий, но применимость нужно обосновать, а не молча пропустить; улики по safety нет, поэтому корзина «Недостаточно данных».',
      hint: 'Улика подтверждает safety или показывает, что её применимость не обоснована?',
      dossier: 'пробел: применимость safety не обоснована' }
  ];
  var EV_MAP_STATUS = {
    functional: { status: 'есть прогон (только unit-уровень)', tone: 'ok' },
    performance: { status: 'недостаточно данных: замеров нет', tone: 'gap' },
    compatibility: { status: 'нет улик — пробел', tone: 'gap' },
    interaction: { status: 'только код тестов, прогон не подтверждён', tone: 'warn' },
    reliability: { status: 'автотест в составе unit-прогона', tone: 'ok' },
    security: { status: 'автотест + ограничение по спецификации', tone: 'warn' },
    maintainability: { status: 'только описание/код, без замеров', tone: 'warn' },
    flexibility: { status: 'только заявление README', tone: 'warn' },
    safety: { status: 'нет улик — применимость нужно обосновать', tone: 'gap' }
  };
  var EV_VERDICT_OPTIONS = [
    { key: 'A', text: 'Да: 74 unit-теста зелёные — этого достаточно, чтобы объявить konspekt-app обязательным для всех студентов и всех браузеров.' },
    { key: 'B', text: 'Нет, объявлять обязательным сейчас нельзя; можно запустить пилот после закрытия трёх блокирующих пробелов.' },
    { key: 'C', text: 'Нет, продукт некачественный: раз нет доказательств по всем девяти характеристикам, использовать его нельзя.' }
  ];
  var EV_GAP_OPTIONS = [
    { key: 'compat', correct: true, short: 'совместимость с браузерами и ОС', text: 'Совместимость: нет улик о работе в целевых браузерах, ОС и обмене с другими системами' },
    { key: 'perf', correct: true, short: 'производительность на длинных конспектах', text: 'Производительность: нет замеров времени предпросмотра и сборки, памяти и пропускной способности на длинных конспектах (p95)' },
    { key: 'access', correct: true, short: 'разграничение доступа и защита черновиков', text: 'Разграничение доступа и защита черновиков в общей аудитории: один черновик в localStorage без разграничения доступа' },
    { key: 'safety', correct: false, short: 'анализ вреда (safety)', text: 'Безопасность (safety): в README нет анализа вреда и обоснования применимости' },
    { key: 'history', correct: false, short: 'история версий и резервное копирование', text: 'История версий и резервное копирование черновика' },
    { key: 'l10n', correct: false, short: 'локализация интерфейса', text: 'Локализация интерфейса и справки' }
  ];
  var EV_SELF_CHECKS = [
    'Названа хотя бы одна характеристика ISO/IEC 25010:2023',
    'Указан источник или конкретная улика',
    'Указано ограничение вывода или пробел'
  ];
  /* DATA-END t01-evidence */

  /* =====================================================================
   *  t01-incident — данные
   * ===================================================================== */
  /* DATA-START t01-incident */
  var INC_ROLES = [
    { key: 'trigger', label: 'Триггер', def: 'что случилось последним — непосредственное событие' },
    { key: 'root', label: 'Корневая причина', def: 'почему это стало возможно' },
    { key: 'amplifier', label: 'Усилитель', def: 'что увеличило масштаб или затруднило восстановление' },
    { key: 'consequence', label: 'Последствие', def: 'что получилось: масштаб, ущерб, длительность' }
  ];
  var INC_CASES = [
    {
      id: 'A', title: 'CrowdStrike, 19 июля 2024', system: 'Falcon Sensor на Windows, Rapid Response Content, Channel File 291',
      source: 'CrowdStrike RCA Executive Summary (06.08.2024); Microsoft Blog (20.07.2024); оценка ущерба Parametrix/BBC',
      chips: [
        { id: 'A1', short: 'шаблон объявил 21 входное поле, а сенсор ожидал 20', text: '«Выпущено Rapid Response Content-обновление Channel File 291: шаблон объявил 21 входное поле, а сенсор ожидал 20»', role: 'trigger',
          why: 'Непосредственное событие: из-за несоответствия 21 ≠ 20 возникло чтение за границей буфера (out-of-bounds read).', hint: 'Что произошло последним и запустило сбой?' },
        { id: 'A2', short: 'валидатор не поймал несоответствие; не было колец развёртывания и клиентского контроля', text: '«Валидатор/интерпретатор контента не поймали несоответствие; у Rapid Response Content не было колец развёртывания и клиентского контроля отложенной установки»', role: 'root',
          why: 'Пробелы контроля качества и процесса выпуска: почему несоответствие вообще стало возможно и дошло до всех клиентов.', hint: 'Это механизм сбоя или то, почему он стал возможен?' },
        { id: 'A3', short: 'работа в ядре Windows, обновление на всю базу, ручное восстановление упавших машин', text: '«Falcon работает на уровне ядра Windows; обновление ушло сразу на всю клиентскую базу; откат контента не лечил уже упавшие машины — нужно было вручную загружаться в безопасный режим и удалять файл»', role: 'amplifier',
          why: 'Усилители: радиус поражения (ядро ОС, вся база сразу) и тяжёлое ручное восстановление; 78 минут — время отката контента, а не восстановления парка.', hint: 'Это увеличило масштаб или затруднило восстановление?' },
        { id: 'A4', short: '~8,5 млн устройств; оценка ущерба $5,4 млрд; отмены рейсов и остановки клиник', text: '«~8,5 млн Windows-устройств; оценка ущерба Fortune 500 (без Microsoft) — $5,4 млрд (Parametrix/BBC); тысячи отменённых рейсов и остановок клиник»', role: 'consequence',
          why: 'Последствие: масштаб и ущерб. $5,4 млрд — оценка Parametrix для компаний Fortune 500, а не убыток CrowdStrike.', hint: 'Это то, что получилось в итоге, или механизм, который к этому привёл?' }
      ],
      conclusions: [
        { key: 'A-1', text: 'Виноват один разработчик: он ошибся в шаблоне контента. Достаточно переписать файл и усилить дисциплину.', why: 'Сводит всё к одному виновнику и не объясняет, почему ошибка дошла до всей базы.' },
        { key: 'A-2', correct: true, text: 'Триггер — несоответствие шаблона (21 поле) ожиданиям сенсора (20); корневая причина — пробелы валидатора и процесса выпуска без колец развёртывания и клиентского контроля; усилители — работа в ядре и отсутствие автоматического восстановления; последствие — ~8,5 млн устройств и ручное восстановление парка.', why: 'Называет триггер, системную причину, усилители и последствие, не подменяя оценку ущерба убытком компании.' },
        { key: 'A-3', text: 'Триггер — работа в ядре Windows; корневая причина — откат контента занял 78 минут; последствие — $5,4 млрд убытка CrowdStrike.', why: 'Путает роли: работа в ядре — усилитель, 78 минут — время отката контента, а $5,4 млрд — оценка ущерба Fortune 500, не убыток CrowdStrike.' }
      ]
    },
    {
      id: 'B', title: 'Microsoft 365 / Exchange Online, 12–14 ноября 2026', system: 'Сетевые шлюзы Exchange Online, Outlook/Teams/Microsoft 365',
      source: 'PIR MO1550821 / EX1550543 (центр администрирования M365); публичная сводка — Wikipedia/Neowin/Guardian; первичный PIR публично не опубликован',
      chips: [
        { id: 'B1', short: 'изменение распределения трафика повысило нагрузку на шлюзы', text: '«Изменение распределения трафика в сети повысило нагрузку на серверы сетевых шлюзов»', role: 'trigger',
          why: 'Непосредственное событие: изменение трафика запустило проявление латентного дефекта.', hint: 'Что изменилось непосредственно перед сбоем?' },
        { id: 'B2', short: 'латентный дефект ПО шлюзов, внесённый в июле 2026; автоматический откат не мог его отменить', text: '«Латентный дефект ПО сетевых шлюзов, внесённый в июле 2026 и не проявлявшийся под нагрузкой до ноября; автоматический откат не мог отменить изменение семимесячной давности»', role: 'root',
          why: 'Корневая причина: дефект существовал месяцами, и процесс не выявил его до продового воздействия; откат не мог убрать давнее изменение.', hint: 'Почему ноябрьское изменение трафика вообще смогло сломать работу?' },
        { id: 'B3', short: 'обслуживание снизило ёмкость на 14%; изоляция и failover не сработали; шторм запросов', text: '«Плановое обслуживание снизило ёмкость парка шлюзов на 14%; изоляция по “capacity units” не сработала; Exchange Online не смог перейти на резервный пул; возврат серверов вызвал шторм запросов»', role: 'amplifier',
          why: 'Усилители: снижение ёмкости, отказ изоляции и failover, каскад при возврате серверов.', hint: 'Это увеличило масштаб и затянуло восстановление?' },
        { id: 'B4', short: 'простой Outlook/Exchange/Teams 12–14 ноября; >80% шлюзов недоступны', text: '«Глобальный простой Outlook/Exchange/Teams/Microsoft 365 12–14 ноября 2026; >80% шлюзов недоступны; крупнейший инцидент 2026 по числу жалоб Downdetector (по данным Wikipedia)»', role: 'consequence',
          why: 'Последствие: масштаб и длительность. Публичная сводка вторична, официальный PIR доступен в админ-центре M365.', hint: 'Это итог для пользователей или причина?' }
      ],
      conclusions: [
        { key: 'B-1', text: 'Виноват ноябрьский Patch Tuesday: обновление Windows сломало Exchange Online; достаточно откатить обновление.', why: 'Сводит к «ноябрьскому обновлению»: дефект внесён в июле 2026, а триггером стало изменение распределения трафика.' },
        { key: 'B-2', correct: true, text: 'Триггер — изменение распределения трафика; корневая причина — латентный дефект ПО шлюзов, внесённый в июле 2026; усилители — снижение ёмкости на 14% при обслуживании, отказ изоляции по capacity units и failover, каскад при возврате серверов; последствие — >80% шлюзов недоступны, простой 12–14 ноября.', why: 'Разделяет триггер, латентную причину, усилители и последствие.' },
        { key: 'B-3', text: 'Корневая причина — плановое обслуживание 12 ноября: оно снизило ёмкость на 14%, поэтому достаточно отменить обслуживание.', why: 'Обслуживание — усилитель, а не корневая причина: без латентного дефекта снижение ёмкости не привело бы к отказу.' }
      ]
    },
    {
      id: 'C', title: 'AWS us-east-1, 19–20 октября 2025', system: 'DynamoDB DNS, автоматическое управление DNS, зависимые сервисы us-east-1',
      source: 'Официальная сводка AWS (aws.amazon.com/message/101925/), проверено по архивной копии',
      advanced: true,
      chips: [
        { id: 'C1', short: 'гонка в автоматическом управлении DNS создала пустую DNS-запись', text: '«Гонка (race condition) в автоматическом управлении DNS DynamoDB создала пустую DNS-запись регионального эндпоинта»', role: 'trigger',
          why: 'Непосредственное событие: латентная гонка в DNS-менеджменте создала пустую запись.', hint: 'Что произошло последним?' },
        { id: 'C2', short: 'латентный дефект автоматики; она не смогла исправить запись; ручное отключение failover', text: '«Латентный дефект автоматики; автоматика не смогла исправить некорректную запись; восстановление потребовало отключить автоматический failover и действовать вручную»', role: 'root',
          why: 'Корневая причина: латентный дефект автоматики и её неспособность исправить запись; восстановление потребовало ручных действий.', hint: 'Почему пустая запись не исправилась сама?' },
        { id: 'C3', short: 'от DNS и DynamoDB зависят EC2, NLB, Lambda, ECS, EKS, STS, Redshift; каскад в us-east-1', text: '«От DNS и DynamoDB зависят EC2, NLB, Lambda, ECS, EKS, STS, Redshift; сбой health-check NLB и каскад в одном регионе us-east-1»', role: 'amplifier',
          why: 'Усилитель: связность зависимостей и каскад в одном регионе.', hint: 'Это увеличило масштаб сбоя?' },
        { id: 'C4', short: 'сбой 19–20 октября 2025 длился ~14,5 ч', text: '«Сбой 19–20 октября 2025 длился ~14,5 ч (23:48 PDT 19.10 — 14:20 PDT 20.10)»', role: 'consequence',
          why: 'Последствие: длительность и масштаб.', hint: 'Это длительность сбоя или его причина?' }
      ],
      conclusions: [
        { key: 'C-1', text: 'Причина — физический сбой дата-центра в us-east-1; автоматика восстановления сработала штатно, поэтому это не про качество ПО.', why: 'Противоречит отчёту: причина — латентная гонка в автоматике управления DNS, а автоматическое восстановление не сработало.' },
        { key: 'C-2', correct: true, text: 'Триггер — гонка в автоматическом управлении DNS DynamoDB создала пустую DNS-запись; корневая причина — латентный дефект автоматики и её неспособность исправить запись; усилитель — зависимости EC2, NLB, Lambda, ECS, EKS, STS, Redshift и каскад в одном регионе; последствие — сбой ~14,5 ч (19–20 октября 2025).', why: 'Называет все четыре роли и не сводит сбой к инфраструктуре.' },
        { key: 'C-3', text: 'Триггер — массовое удаление DNS-записей оператором; корневая причина — ошибка ручного конфигурирования; последствие — 14,5 часа простоя.', why: 'В отчёте речь о гонке в автоматическом управлении DNS, а не о ручном удалении записей оператором.' }
      ]
    }
  ];
  var INC_GATE_CORRECT = ['A2', 'A3', 'B2', 'B3', 'C2', 'C3'];
  var INC_SELF_CHECKS = [
    'Источник указан (первичный отчёт или явно помеченная вторичная сводка)',
    'Отделены факты от оценок (например, $5,4 млрд — оценка ущерба, а не убыток CrowdStrike)',
    'Названы корневая причина и хотя бы один усилитель',
    'Названо ограничение или неизвестное (чего отчёт не доказывает)'
  ];
  /* DATA-END t01-incident */

  /* =====================================================================
   *  t01-evidence — тренажёр
   * ===================================================================== */
  function mountEvidence(root, api) {
    var h = api.h;
    var CSS = [
      '.t01-ev{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0;max-width:100%;overflow-wrap:anywhere}',
      '.t01-ev *{box-sizing:border-box}',
      '.t01-ev h2,.t01-ev h3{margin:0;line-height:1.25}',
      '.t01-ev p{margin:.35em 0}',
      '.t01-ev .t01-ev-panel{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;padding:14px}',
      '.t01-ev details,.t01-ev summary{min-width:0;max-width:100%;overflow-wrap:anywhere}',
      '.t01-ev details[open] > *{min-width:0;max-width:100%}',
      '.t01-ev .t01-ev-badge{display:inline-block;padding:2px 8px;border:1px solid rgba(120,135,160,.45);border-radius:999px;font-size:.8em;font-weight:600;line-height:1.35}',
      '.t01-ev .t01-ev-badge.ok{border-color:rgba(46,125,50,.6);background:rgba(46,125,50,.12)}',
      '.t01-ev .t01-ev-badge.warn{border-color:rgba(176,120,0,.6);background:rgba(200,140,0,.14)}',
      '.t01-ev .t01-ev-badge.gap{border-color:rgba(198,40,40,.55);background:rgba(198,40,40,.12)}',
      '.t01-ev .t01-ev-levelbar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center}',
      '.t01-ev .t01-ev-levelcap{flex:0 0 auto}',
      '.t01-ev .t01-ev-levelopt{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(120,135,160,.35);border-radius:8px;cursor:pointer;flex:1 1 220px;min-width:0}',
      '.t01-ev .t01-ev-levelopt input{margin-top:.25em;flex:0 0 auto}',
      '.t01-ev .t01-ev-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:8px}',
      '.t01-ev .t01-ev-opts1{grid-template-columns:1fr}',
      '.t01-ev .t01-ev-opt{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(120,135,160,.32);border-radius:8px;cursor:pointer;min-width:0}',
      '.t01-ev .t01-ev-opt input{margin-top:.25em;flex:0 0 auto}',
      '.t01-ev .t01-ev-opt.t01-ev-disabled{opacity:.6;cursor:default}',
      '.t01-ev fieldset{border:0;margin:0;padding:0;min-width:0}',
      '.t01-ev legend{font-weight:700;padding:0;margin:0 0 6px}',
      '.t01-ev .t01-ev-card{display:grid;grid-template-columns:minmax(0,1fr);gap:12px;min-width:0;padding:14px;border:1px solid rgba(120,135,160,.45);border-radius:10px}',
      '.t01-ev .t01-ev-evtext{font-size:1.05em;line-height:1.5;margin:0}',
      '.t01-ev .t01-ev-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.t01-ev .t01-ev-fb{margin:0;min-width:0}',
      '.t01-ev .t01-ev-fb:focus,.t01-ev h2:focus{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t01-ev .t01-ev-scroll{width:100%;min-width:0;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}',
      '.t01-ev table.t01-ev-table{width:100%;border-collapse:collapse;font-size:.92em}',
      '.t01-ev table.t01-ev-table th,.t01-ev table.t01-ev-table td{padding:6px 8px;border-bottom:1px solid rgba(120,135,160,.28);text-align:left;vertical-align:top}',
      '.t01-ev table.t01-ev-table th{font-weight:700}',
      '.t01-ev .t01-ev-refrow{padding:4px 0;border-bottom:1px solid rgba(120,135,160,.2)}',
      '.t01-ev .t01-ev-formmsg{min-height:0}',
      '.t01-ev .t01-ev-formmsg:not(:empty){padding:8px 10px;border:1px solid rgba(198,40,40,.55);background:rgba(198,40,40,.1);border-radius:8px}',
      '.t01-ev .t01-ev-formmsg:focus{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t01-ev textarea{width:100%;max-width:100%}',
      '.t01-ev .t01-ev-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
      '.t01-ev input:focus-visible,.t01-ev button:focus-visible,.t01-ev select:focus-visible,.t01-ev textarea:focus-visible,.t01-ev summary:focus-visible{outline:2px solid #1f6feb;outline-offset:2px}',
      '@media (max-width:520px){.t01-ev .t01-ev-panel,.t01-ev .t01-ev-card{padding:10px}}',
      '@media (prefers-reduced-motion:reduce){.t01-ev *{transition:none!important;animation:none!important}}'
    ].join('\n');

    var styleEl = h('style', null, CSS);
    var wrap = h('div', { class: 't01-ev' });
    var live = h('div', { class: 't01-ev-sr', role: 'status', 'aria-live': 'polite' });
    root.appendChild(styleEl);
    root.appendChild(wrap);
    root.appendChild(live);

    function say(text) { live.textContent = text || ''; }
    function isAdv() { return state.level === 'advanced'; }
    function L() { return state.levels[state.level]; }
    function save() { api.saveState(state); }
    function findCard(id) { for (var i = 0; i < EV_CARDS.length; i++) if (EV_CARDS[i].id === id) return EV_CARDS[i]; return null; }
    function charLabel(key) { for (var i = 0; i < EV_BUCKETS.length; i++) if (EV_BUCKETS[i].key === key) return EV_BUCKETS[i].short; return key; }
    function gapLabel(key) { for (var i = 0; i < EV_GAP_OPTIONS.length; i++) if (EV_GAP_OPTIONS[i].key === key) return EV_GAP_OPTIONS[i].short; return key; }
    function activeTypes() { return isAdv() ? EV_TYPES_ADV : EV_TYPES_BASIC; }
    function canonType(card) { return isAdv() ? card.type : card.basicType; }
    function typeLabel(key) { return EV_TYPE_LABELS[key] || key; }

    function blankCard() {
      return { attempts: 0, resolved: false, revealed: false, firstBucket: null, firstType: null, draftBucket: '', draftType: '', okBucket: false, okType: false, hintUsed: false };
    }
    function blankLevel() {
      var cards = {};
      EV_CARDS.forEach(function (c) { cards[c.id] = blankCard(); });
      return { index: 0, cards: cards, conclusion: '', selfChecks: [false, false, false], verdictChoice: '', gaps: [], verdictTries: 0, gapsTries: 0, verdictPassed: false, verdictFirstTry: null, gapsFirstTry: null, verdictFeedback: [], completed: false, hintsUsed: 0 };
    }
    function blankState() { return { v: 1, level: 'basic', levels: { basic: blankLevel(), advanced: blankLevel() } }; }

    function normalize(raw) {
      var base = blankState();
      if (!raw || typeof raw !== 'object' || raw.v !== 1 || !raw.levels) return base;
      base.level = raw.level === 'advanced' ? 'advanced' : 'basic';
      ['basic', 'advanced'].forEach(function (lv) {
        var src = raw.levels[lv];
        if (!src || typeof src !== 'object') return;
        var dst = base.levels[lv];
        dst.index = Math.max(0, Math.min(EV_CARDS.length, Number(src.index) || 0));
        if (typeof src.conclusion === 'string') dst.conclusion = src.conclusion.slice(0, 1000);
        if (Array.isArray(src.selfChecks)) dst.selfChecks = [!!src.selfChecks[0], !!src.selfChecks[1], !!src.selfChecks[2]];
        if (typeof src.verdictChoice === 'string') dst.verdictChoice = src.verdictChoice;
        if (Array.isArray(src.gaps)) dst.gaps = src.gaps.filter(function (g) { return typeof g === 'string' && !!(gapLabel(g) !== g || g === 'safety' || g === 'history' || g === 'l10n'); }).slice(0, 3);
        dst.verdictTries = Number(src.verdictTries) || 0;
        dst.verdictPassed = !!src.verdictPassed;
        dst.verdictFirstTry = typeof src.verdictFirstTry === 'boolean' ? src.verdictFirstTry : null;
        dst.gapsFirstTry = typeof src.gapsFirstTry === 'boolean' ? src.gapsFirstTry : null;
        dst.verdictFeedback = Array.isArray(src.verdictFeedback) ? src.verdictFeedback.filter(function (x) { return typeof x === 'string'; }) : [];
        dst.completed = !!src.completed;
        dst.hintsUsed = Number(src.hintsUsed) || 0;
        EV_CARDS.forEach(function (c) {
          var s = src.cards && src.cards[c.id];
          if (!s || typeof s !== 'object') return;
          var d = dst.cards[c.id];
          d.attempts = Math.max(0, Number(s.attempts) || 0);
          d.resolved = !!s.resolved;
          d.revealed = !!s.revealed;
          d.firstBucket = typeof s.firstBucket === 'boolean' ? s.firstBucket : null;
          d.firstType = typeof s.firstType === 'boolean' ? s.firstType : null;
          d.draftBucket = typeof s.draftBucket === 'string' ? s.draftBucket : '';
          d.draftType = typeof s.draftType === 'string' ? s.draftType : '';
          d.okBucket = !!s.okBucket;
          d.okType = !!s.okType;
          d.hintUsed = !!s.hintUsed;
        });
      });
      return base;
    }

    var state = normalize(api.loadState(blankState()));

    function cardPoints(card) {
      var s = L().cards[card.id];
      return (s.firstBucket === true ? 0.5 : 0) + (s.firstType === true ? 0.5 : 0);
    }
    function cardsScore() {
      var sum = 0;
      EV_CARDS.forEach(function (c) { sum += cardPoints(c); });
      return sum;
    }
    function gapsExact() {
      var need = ['compat', 'perf', 'access'];
      var g = L().gaps;
      if (g.length !== 3) return false;
      for (var i = 0; i < need.length; i++) if (g.indexOf(need[i]) === -1) return false;
      return true;
    }
    function totalScore() {
      var cards = cardsScore();
      var passed = L().verdictPassed && gapsExact();
      return { cards: cards, verdict: passed ? 1 : 0, gaps: passed ? 3 : 0, total: cards + (passed ? 4 : 0), max: 16 };
    }
    function fullFirstCount() {
      var n = 0;
      EV_CARDS.forEach(function (c) { var s = L().cards[c.id]; if (s.firstBucket === true && s.firstType === true) n += 1; });
      return n;
    }

    function levelBar() {
      var lv = state.level;
      function option(value, title, note) {
        var id = 't01-ev-lv-' + value;
        return h('label', { class: 't01-ev-levelopt', for: id },
          h('input', {
            type: 'radio', id: id, name: 't01-ev-level', value: value, checked: lv === value,
            onchange: function () {
              if (state.level === value) return;
              state.level = value;
              save();
              api.setResult('', 'info');
              say(value === 'advanced' ? 'Уровень: усложнённый.' : 'Уровень: базовый.');
              render({ focusId: 't01-ev-lv-' + value });
            }
          }),
          h('span', null, h('strong', null, title), h('br'), h('span', { class: 'small muted' }, note))
        );
      }
      return h('div', { class: 'panel t01-ev-panel t01-ev-levelbar', role: 'group', 'aria-label': 'Уровень сложности' },
        h('span', { class: 't01-ev-levelcap' }, h('strong', null, 'Уровень:')),
        option('basic', 'Базовый', 'подсказки по характеристикам, 4 типа улик'),
        option('advanced', 'Усложнённый', 'без подсказок, 6 типов улик, справка свёрнута')
      );
    }

    function cardFeedback(card, st) {
      if (st.resolved) {
        var cLabel = charLabel(card.char);
        var tLabel = typeLabel(canonType(card));
        if (st.revealed) {
          return h('div', { class: 'error-box t01-ev-fb', id: 't01-ev-feedback', tabindex: '-1', role: 'status', 'aria-live': 'polite' },
            h('p', null, h('strong', null, 'Разбор после двух неверных попыток. '), 'Правильный ответ: ', h('strong', null, cLabel), ' · ', tLabel, '. ', card.why),
            h('p', { class: 'small' }, 'Источник улики: ', card.source, '. Улика не засчитана как верная с первой попытки.')
          );
        }
        return h('div', { class: 'ok-box t01-ev-fb', id: 't01-ev-feedback', tabindex: '-1', role: 'status', 'aria-live': 'polite' },
          h('p', null, h('strong', null, 'Верно: ' + cLabel + ' · ' + tLabel + '. '), card.why),
          h('p', { class: 'small' }, 'Источник улики: ', card.source, '.')
        );
      }
      if (st.attempts > 0) {
        var parts = [st.okBucket ? 'характеристика выбрана верно' : 'характеристика выбрана неверно', st.okType ? 'тип улики верно' : 'тип улики неверно'];
        return h('div', { class: 'error-box t01-ev-fb', id: 't01-ev-feedback', tabindex: '-1', role: 'status', 'aria-live': 'polite' },
          h('p', null, h('strong', null, 'Неверно: '), parts.join(', ') + '. Попробуйте ещё раз.'),
          isAdv()
            ? h('p', { class: 'small' }, 'На усложнённом уровне подсказка не показывается: перечитайте текст улики и подумайте, чем именно она подтверждена.')
            : h('p', { class: 'small' }, 'Подсказка: ', card.hint)
        );
      }
      return null;
    }

    function renderCards() {
      var lvl = L();
      var adv = isAdv();
      var card = EV_CARDS[lvl.index];
      var st = lvl.cards[card.id];
      var total = EV_CARDS.length;

      wrap.appendChild(h('section', { class: 'panel t01-ev-panel' },
        h('h2', { id: 't01-ev-card-title', tabindex: '-1' }, 'Досье качества: 12 улик konspekt-app'),
        h('p', { class: 'small muted' }, 'Вы — внешний аудитор. Завтра руководству курса нужно решить, объявлять ли konspekt-app обязательным для всех студентов и всех браузеров. Разложите улики по 9 характеристикам ISO/IEC 25010:2023 или в корзину «Недостаточно данных» и отметьте, чем подтверждена каждая улика.'),
        h('div', { class: 't01-ev-actions' },
          h('span', { class: 't01-ev-badge' }, 'Улика ' + (lvl.index + 1) + ' из ' + total),
          h('span', { class: 't01-ev-badge' }, adv ? 'Усложнённый: 6 типов улик' : 'Базовый: 4 типа улик'),
          h('span', { class: 'small muted' }, 'После двух неверных попыток открывается разбор.')
        ),
        h('progress', { max: String(total), value: String(lvl.index), 'aria-label': 'Пройдено улик: ' + lvl.index + ' из ' + total, style: { width: '100%', height: '10px' } })
      ));

      var refRows = EV_CHARS.map(function (ch) {
        return h('div', { class: 't01-ev-refrow' },
          h('strong', null, ch.short + ' (' + ch.en + ')'), ' — ',
          h('span', { class: 'small' }, ch.def), ' ',
          h('span', { class: 'small muted' }, ch.subs));
      });
      refRows.push(h('div', { class: 't01-ev-refrow' },
        h('strong', null, 'Недостаточно данных'), ' — ',
        h('span', { class: 'small muted' }, 'улики нет, она неполная или не подтверждает характеристику продукта (мнение, прокси, пробел).')));
      wrap.appendChild(h('details', { class: 'panel t01-ev-panel', open: !adv },
        h('summary', null, 'Справка: 9 характеристик ISO/IEC 25010:2023 и корзина «Недостаточно данных»'),
        refRows,
        h('p', { class: 'small muted' }, 'В редакции 2023 года: usability → interaction capability, portability → flexibility, добавлена safety, maturity → faultlessness. Качество при использовании вынесено в ISO/IEC 25019:2023 (3 характеристики: beneficialness, freedom from risk, acceptability). ГОСТ Р ИСО/МЭК 25010-2015 соответствует редакции 2011 года (8 характеристик).')
      ));

      var charOpts = EV_BUCKETS.map(function (ch) {
        var id = 't01-ev-ch-' + ch.key;
        return h('label', { class: 't01-ev-opt' + (st.resolved ? ' t01-ev-disabled' : ''), for: id },
          h('input', {
            type: 'radio', id: id, name: 't01-ev-char', value: ch.key, checked: st.draftBucket === ch.key, disabled: st.resolved,
            onchange: function (event) { st.draftBucket = event.target.value; save(); }
          }),
          h('span', null,
            h('strong', null, ch.short), ' ', h('span', { class: 'small muted' }, '(' + ch.en + ')'),
            (!adv && ch.subs) ? h('span', { class: 'small muted', style: { display: 'block' } }, ch.subs) : null,
            (!adv && ch.def) ? h('span', { class: 'small', style: { display: 'block' } }, ch.def) : null
          )
        );
      });
      var typeOpts = activeTypes().map(function (t) {
        var id = 't01-ev-ty-' + t.key;
        return h('label', { class: 't01-ev-opt' + (st.resolved ? ' t01-ev-disabled' : ''), for: id },
          h('input', {
            type: 'radio', id: id, name: 't01-ev-type', value: t.key, checked: st.draftType === t.key, disabled: st.resolved,
            onchange: function (event) { st.draftType = event.target.value; save(); }
          }),
          h('span', null, t.label)
        );
      });

      var hintNode = null;
      if (!adv) {
        if (st.hintUsed) {
          hintNode = h('div', { class: 'warn-box t01-ev-fb', id: 't01-ev-hint', tabindex: '-1' },
            h('strong', null, 'Подсказка к улике ' + card.id + ': '), card.hint);
        } else {
          hintNode = h('div', null, h('button', {
            type: 'button', class: 'btn',
            onclick: function () { st.hintUsed = true; lvl.hintsUsed += 1; save(); say('Подсказка открыта.'); render({ focusId: 't01-ev-hint' }); }
          }, 'Показать подсказку к улике'));
        }
      }

      var actions;
      if (st.resolved) {
        var last = lvl.index === EV_CARDS.length - 1;
        actions = h('div', { class: 't01-ev-actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: nextCard }, last ? 'К карте доказательств и вердикту' : 'Следующая улика'));
      } else {
        actions = h('div', { class: 't01-ev-actions' },
          h('button', { type: 'submit', class: 'btn primary' }, st.attempts > 0 ? 'Проверить ещё раз' : 'Проверить улику'),
          h('span', { class: 'small muted' }, 'Сначала выберите характеристику и тип улики.'));
      }

      wrap.appendChild(h('form', { class: 't01-ev-card', onsubmit: function (event) { event.preventDefault(); submitCard(); } },
        h('div', { class: 't01-ev-actions' },
          h('span', { class: 't01-ev-badge' }, 'Улика ' + card.id),
          h('span', { class: 'small muted' }, 'Источник: ' + card.source)),
        h('p', { class: 't01-ev-evtext' }, card.text),
        hintNode,
        h('fieldset', null,
          h('legend', null, '1. К какой характеристике относится улика?'),
          h('div', { class: 't01-ev-opts' }, charOpts)),
        h('fieldset', null,
          h('legend', null, '2. Чем подтверждена улика?'),
          h('div', { class: 't01-ev-opts' }, typeOpts)),
        cardFeedback(card, st),
        h('div', { id: 't01-ev-form-msg', class: 't01-ev-formmsg', role: 'alert' }),
        actions
      ));
    }

    function submitCard() {
      var lvl = L();
      var card = EV_CARDS[lvl.index];
      var st = lvl.cards[card.id];
      if (st.resolved) return;
      if (!st.draftBucket || !st.draftType) {
        var msg = 'Выберите характеристику и тип улики, прежде чем проверять.';
        var msgEl = wrap.querySelector('#t01-ev-form-msg');
        if (msgEl) msgEl.textContent = msg;
        api.setResult(msg, 'error');
        say(msg);
        return;
      }
      var okB = st.draftBucket === card.char;
      var okT = st.draftType === canonType(card);
      st.attempts += 1;
      if (st.attempts === 1) { st.firstBucket = okB; st.firstType = okT; }
      st.okBucket = okB;
      st.okType = okT;
      if (okB && okT) {
        st.resolved = true;
        st.revealed = false;
        save();
        api.setResult('Улика ' + card.id + ': верно — ' + charLabel(card.char) + ' · ' + typeLabel(canonType(card)) + '.', 'ok');
        say('Верно.');
        render({ focusId: 't01-ev-feedback' });
      } else if (st.attempts === 1) {
        save();
        api.setResult('Улика ' + card.id + ': неверно (' + (!okB && !okT ? 'характеристика и тип улики' : (!okB ? 'характеристика' : 'тип улики')) + '). Попробуйте ещё раз.', 'error');
        say('Неверно, попробуйте ещё раз.');
        render({ focusId: 't01-ev-feedback' });
      } else {
        st.resolved = true;
        st.revealed = true;
        save();
        api.setResult('Улика ' + card.id + ': вторая попытка неверна — показан разбор. Правильный ответ: ' + charLabel(card.char) + ' · ' + typeLabel(canonType(card)) + '.', 'error');
        say('Показан разбор.');
        render({ focusId: 't01-ev-feedback' });
      }
    }

    function nextCard() {
      var lvl = L();
      if (lvl.index < EV_CARDS.length) lvl.index += 1;
      save();
      api.setResult('', 'info');
      say(lvl.index < EV_CARDS.length ? 'Улика ' + (lvl.index + 1) + ' из ' + EV_CARDS.length + '.' : 'Все улики разложены. Карта доказательств и вердикт.');
      render({ focusId: lvl.index < EV_CARDS.length ? 't01-ev-card-title' : 't01-ev-map-title' });
    }

    function verdictWrongText(choice) {
      if (choice === 'A') return 'A — ложное «зелёное»: 74 unit-теста не покрывают совместимость, производительность, разграничение доступа и e2e-прогон. Зелёный unit-прогон не равен готовности продукта.';
      return 'C — ложное «красное»: отсутствие улик по характеристике не доказывает, что продукт плохой. Верный вывод — не объявлять обязательным сейчас, закрыть три пробела и запустить пилот.';
    }
    function gapsWrongText() {
      var lvl = L();
      var hit = 0;
      var extra = [];
      lvl.gaps.forEach(function (g) {
        var correct = false;
        EV_GAP_OPTIONS.forEach(function (o) { if (o.key === g && o.correct) correct = true; });
        if (correct) hit += 1; else extra.push(g);
      });
      var text = 'Пробелы: верно выбрано ' + hit + ' из 3. ';
      if (lvl.verdictTries >= 2) {
        if (extra.length) text += 'Не блокируют пилот: ' + extra.map(gapLabel).join('; ') + '. ';
        if (hit < 3) text += 'Не хватает блокирующих пробелов: ' + (3 - hit) + '. ';
      } else if (extra.length) {
        text += 'Среди выбранных есть пункты, которые не блокируют пилот для учебного редактора.';
      }
      if (lvl.verdictTries >= 3) text += 'Верный набор: ' + EV_GAP_OPTIONS.filter(function (o) { return o.correct; }).map(function (o) { return o.short; }).join('; ') + '.';
      return text;
    }

    function onGapToggle(cb) {
      var lvl = L();
      var v = cb.value;
      if (cb.checked) {
        if (lvl.gaps.indexOf(v) === -1) lvl.gaps.push(v);
      } else {
        lvl.gaps = lvl.gaps.filter(function (k) { return k !== v; });
      }
      if (lvl.gaps.length > 3) {
        lvl.gaps = lvl.gaps.slice(0, 3);
        cb.checked = false;
      }
      save();
      var boxes = wrap.querySelectorAll('input[name="t01-ev-gap"]');
      for (var i = 0; i < boxes.length; i++) {
        var b = boxes[i];
        var on = lvl.gaps.indexOf(b.value) !== -1;
        b.disabled = !on && lvl.gaps.length >= 3;
        var lab = b.parentNode;
        if (lab && lab.classList) lab.classList.toggle('t01-ev-disabled', b.disabled);
      }
      var cnt = wrap.querySelector('#t01-ev-gapcount');
      if (cnt) cnt.textContent = 'Выбрано: ' + lvl.gaps.length + ' из 3';
      var msg = wrap.querySelector('#t01-ev-verdict-msg');
      if (msg) msg.textContent = '';
    }

    function checkVerdict() {
      var lvl = L();
      var msgEl = wrap.querySelector('#t01-ev-verdict-msg');
      if (!lvl.verdictChoice) {
        var m1 = 'Выберите один из трёх вердиктов.';
        if (msgEl) msgEl.textContent = m1;
        api.setResult(m1, 'error'); say(m1);
        return;
      }
      if (lvl.gaps.length !== 3) {
        var m2 = 'Нужно выбрать ровно три блокирующих пробела (сейчас ' + lvl.gaps.length + ').';
        if (msgEl) msgEl.textContent = m2;
        api.setResult(m2, 'error'); say(m2);
        return;
      }
      var okV = lvl.verdictChoice === 'B';
      var okG = gapsExact();
      lvl.verdictTries += 1;
      if (lvl.verdictFirstTry === null) lvl.verdictFirstTry = okV;
      if (lvl.gapsFirstTry === null) lvl.gapsFirstTry = okG;
      if (okV && okG) {
        lvl.verdictPassed = true;
        lvl.verdictFeedback = [];
        save();
        api.setResult('Вердикт и три блокирующих пробела выбраны верно: пилот после закрытия пробелов.', 'ok');
        say('Вердикт принят.');
        render({ focusId: 't01-ev-concl-title' });
        return;
      }
      var lines = [];
      if (!okV) lines.push(verdictWrongText(lvl.verdictChoice));
      if (!okG) lines.push(gapsWrongText());
      lvl.verdictFeedback = lines;
      save();
      api.setResult('Вердикт не принят: ' + (!okV && !okG ? 'неверный вердикт и неверный набор пробелов.' : (!okV ? 'неверный вердикт.' : 'набор пробелов неверен.')), 'error');
      say('Вердикт не принят, смотрите разбор.');
      render({ focusId: 't01-ev-verdict-feedback' });
    }

    function renderVerdict() {
      var lvl = L();
      var rows = EV_CHARS.map(function (ch) {
        var cards = EV_CARDS.filter(function (c) { return c.char === ch.key; });
        var ms = EV_MAP_STATUS[ch.key];
        return h('tr', null,
          h('th', { scope: 'row' }, ch.short + ' ', h('span', { class: 'small muted' }, '(' + ch.en + ')')),
          h('td', null, cards.map(function (c) { return c.id; }).join(', ') || '—'),
          h('td', null, cards.map(function (c) { return typeLabel(c.type); }).join('; ') || '—'),
          h('td', null, h('span', { class: 't01-ev-badge ' + ms.tone }, ms.status))
        );
      });
      wrap.appendChild(h('section', { class: 'panel t01-ev-panel' },
        h('h2', { id: 't01-ev-map-title', tabindex: '-1' }, 'Карта доказательств и вердикт'),
        h('p', { class: 'small muted' }, '12 улик разложены. Пустая характеристика — это пробел, а не оценка «0» или «5».'),
        h('div', { class: 'table-scroll t01-ev-scroll', tabindex: '0', role: 'region', 'aria-label': 'Карта доказательств по 9 характеристикам' },
          h('table', { class: 'dossier-table t01-ev-table' },
            h('caption', null, 'Какие улики подтверждают каждую характеристику ISO/IEC 25010:2023'),
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'Характеристика'), h('th', { scope: 'col' }, 'Улики'),
              h('th', { scope: 'col' }, 'Тип улик'), h('th', { scope: 'col' }, 'Статус доказательств'))),
            h('tbody', null, rows))),
        h('p', { class: 'small' }, 'В корзине «Недостаточно данных»: C9 — пробел по производительности, C10 — мнение, C11 — метрика-прокси (LOC), C12 — применимость safety не обоснована.')
      ));

      var verdictOpts = EV_VERDICT_OPTIONS.map(function (o) {
        var id = 't01-ev-verdict-' + o.key;
        return h('label', { class: 't01-ev-opt', for: id },
          h('input', {
            type: 'radio', id: id, name: 't01-ev-verdict', value: o.key, checked: lvl.verdictChoice === o.key,
            onchange: function (event) { lvl.verdictChoice = event.target.value; save(); }
          }),
          h('span', null, h('strong', null, o.key + '. '), o.text));
      });
      var gapOpts = EV_GAP_OPTIONS.map(function (o) {
        var id = 't01-ev-gap-' + o.key;
        var checked = lvl.gaps.indexOf(o.key) !== -1;
        var disabled = !checked && lvl.gaps.length >= 3;
        return h('label', { class: 't01-ev-opt' + (disabled ? ' t01-ev-disabled' : ''), for: id },
          h('input', {
            type: 'checkbox', id: id, name: 't01-ev-gap', value: o.key, checked: checked, disabled: disabled,
            onchange: function (event) { onGapToggle(event.target); }
          }),
          h('span', null, o.text));
      });

      wrap.appendChild(h('form', { class: 't01-ev-card', onsubmit: function (event) { event.preventDefault(); checkVerdict(); } },
        h('fieldset', null,
          h('legend', null, 'Вопрос: можно ли завтра объявить движок обязательным для всех студентов и всех браузеров?'),
          h('div', { class: 't01-ev-opts t01-ev-opts1' }, verdictOpts)),
        h('fieldset', null,
          h('legend', null, 'Какие 3 пробела блокируют решение? (ровно три)'),
          h('div', { class: 't01-ev-opts t01-ev-opts1' }, gapOpts),
          h('p', { class: 'small muted', id: 't01-ev-gapcount' }, 'Выбрано: ' + lvl.gaps.length + ' из 3')),
        (lvl.verdictFeedback && lvl.verdictFeedback.length)
          ? h('div', { class: 'error-box t01-ev-fb', id: 't01-ev-verdict-feedback', tabindex: '-1', role: 'status', 'aria-live': 'polite' },
              lvl.verdictFeedback.map(function (line) { return h('p', null, line); }))
          : null,
        h('div', { id: 't01-ev-verdict-msg', class: 't01-ev-formmsg', role: 'alert' }),
        h('div', { class: 't01-ev-actions' },
          h('button', { type: 'submit', class: 'btn primary' }, 'Проверить вердикт и пробелы'))
      ));
    }

    function dossierDetails() {
      var rows = EV_CARDS.map(function (c) {
        return h('tr', null,
          h('th', { scope: 'row' }, c.id),
          h('td', null, charLabel(c.char)),
          h('td', null, c.text),
          h('td', null, c.source),
          h('td', null, typeLabel(c.type)),
          h('td', null, c.dossier));
      });
      return h('details', { class: 'panel t01-ev-panel' },
        h('summary', null, 'Предпросмотр записи в досье: характеристика → утверждение → улика → тип → статус'),
        h('div', { class: 'table-scroll t01-ev-scroll', tabindex: '0', role: 'region', 'aria-label': 'Предпросмотр записи в досье' },
          h('table', { class: 'dossier-table t01-ev-table' },
            h('caption', null, '12 улик konspekt-app в формате досье'),
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'Улика'), h('th', { scope: 'col' }, 'Характеристика'),
              h('th', { scope: 'col' }, 'Утверждение'), h('th', { scope: 'col' }, 'Источник'),
              h('th', { scope: 'col' }, 'Тип'), h('th', { scope: 'col' }, 'Статус'))),
            h('tbody', null, rows))));
    }

    function resetLevel() {
      state.levels[state.level] = blankLevel();
      save();
      api.setResult('', 'info');
      say('Уровень начат заново.');
      render({ focusId: 't01-ev-card-title' });
    }

    function completeEvidence() {
      var lvl = L();
      var sc = totalScore();
      var errEl = wrap.querySelector('#t01-ev-concl-error');
      function fail(msg, focusSel) {
        if (errEl) errEl.textContent = msg;
        api.setResult(msg, 'error');
        say(msg);
        var f = wrap.querySelector(focusSel || '#t01-ev-concl-error');
        if (f) { try { f.focus(); } catch (err) { /* без фокуса */ } }
      }
      if (sc.total < 12 || !lvl.verdictPassed) {
        fail('Порог не набран: ' + fmtNum(sc.total) + ' из 16 при пороге 12. Начните уровень заново.');
        return;
      }
      if (lvl.conclusion.trim().length < 40) {
        fail('Вывод слишком короткий: допишите 2–3 предложения (не менее 40 символов) по шаблону «Мы знаем…; мы не знаем…; поэтому…».', '#t01-ev-conclusion');
        return;
      }
      if (!(lvl.selfChecks[0] && lvl.selfChecks[1] && lvl.selfChecks[2])) {
        fail('Отметьте все три пункта самопроверки вывода: без них запись не принимается.', '#t01-ev-selfcheck-0');
        return;
      }
      var conclusion = lvl.conclusion.trim().slice(0, 600);
      var cardsAuto = {};
      EV_CARDS.forEach(function (c) {
        var s = lvl.cards[c.id];
        cardsAuto[c.id] = { firstTryBucket: s.firstBucket === true, firstTryType: s.firstType === true, attempts: s.attempts, revealed: !!s.revealed, points: cardPoints(c) };
      });
      var observed = 'Карточек: 12/12; с первой попытки полностью верно: ' + fullFirstCount() + ' из 12; балл за карточки ' + fmtNum(sc.cards) + ' из 12. Вердикт B; пробелы: совместимость, производительность, разграничение доступа и защита черновиков. Вывод: «' + conclusion + '»';
      lvl.completed = true;
      save();
      api.complete({
        summary: 'Досье качества: 12 улик разложены, вердикт — пилот после трёх пробелов',
        detail: 'Балл ' + fmtNum(sc.total) + ' из 16 · карточки ' + fmtNum(sc.cards) + ' из 12 · вердикт B · подсказок к уликам: ' + lvl.hintsUsed + '.',
        entry: {
          type: 'quality_assessment',
          method: 'evidence-review',
          requirementOrRisk: { text: 'Оценка качества konspekt-app по ISO/IEC 25010:2023', refs: ['ISO/IEC 25010:2023', 'ISO/IEC 25019:2023'] },
          expected: '12 улик разложены по 9 характеристикам ISO/IEC 25010:2023 или в корзину «Недостаточно данных», определён тип каждой улики; вердикт — не объявлять обязательным сейчас, а закрыть три блокирующих пробела и запустить пилот.',
          observed: observed,
          conditions: { version: 'konspekt-app commit d0c0212', env: 'offline trainer; улики из отчёта 31.12.2026' },
          status: 'passed',
          decision: 'no_decision',
          limitation: 'Решение об обязательном внедрении не принято: 74 unit-теста не покрывают совместимость, производительность на длинных конспектах и разграничение доступа. Вывод не проверяет e2e/Playwright, API и визуальные тесты — они в этой сессии не запускались; допустим только пилот после закрытия трёх пробелов.',
          links: ['Занятие-01.md §6.1', 'konspekt-app/README.md', 'konspekt-app/tests/unit/*.test.js'],
          conclusion: conclusion
        },
        autoChecks: {
          level: state.level, cards: cardsAuto, cardsScore: sc.cards, verdict: 'B',
          verdictFirstTry: lvl.verdictFirstTry, gaps: ['compat', 'perf', 'access'], gapsFirstTry: lvl.gapsFirstTry,
          total: sc.total, max: 16, threshold: 12, hintsUsed: lvl.hintsUsed, selfChecks: lvl.selfChecks.slice()
        }
      });
      api.setResult('Тренажёр пройден: запись досье сформирована. Проверьте ограничение и решение в панели ниже и нажмите «Записать в досье».', 'ok');
      say('Тренажёр пройден.');
      render({ focusId: 't01-ev-done-title' });
    }

    function renderConclusion() {
      var lvl = L();
      var adv = isAdv();
      var sc = totalScore();
      var passedCards = sc.total >= 12;
      var children = [
        h('h2', { id: 't01-ev-concl-title', tabindex: '-1' }, 'Вывод и запись в досье'),
        h('div', { class: 't01-ev-actions' },
          h('span', { class: 't01-ev-badge' + (passedCards ? ' ok' : ' gap') }, passedCards ? 'Порог 12 набран' : 'Порог 12 не набран'),
          h('span', { class: 't01-ev-badge' }, 'Итого: ' + fmtNum(sc.total) + ' из 16'),
          h('span', { class: 'small muted' }, 'Карточки ' + fmtNum(sc.cards) + ' из 12 · вердикт 1 · пробелы 3. Зачёт: ≥ 12 из 16, верный вердикт и все три пробела.'))
      ];
      if (!passedCards) {
        children.push(h('div', { class: 'error-box', role: 'alert' },
          h('p', null, h('strong', null, 'Порог не набран. '), 'Баллы за карточки: ' + fmtNum(sc.cards) + ' из 12; итого ' + fmtNum(sc.total) + ' из 16 при пороге 12. Карточки уже разобраны — чтобы поднять балл, начните уровень заново и отвечайте внимательнее.')));
        children.push(h('div', { class: 't01-ev-actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: resetLevel }, 'Начать уровень заново')));
        children.push(dossierDetails());
        wrap.appendChild(h('section', { class: 'panel t01-ev-panel' }, children));
        return;
      }
      children.push(dossierDetails());
      var checks = EV_SELF_CHECKS.map(function (label, i) {
        var id = 't01-ev-selfcheck-' + i;
        return h('label', { class: 't01-ev-opt', for: id },
          h('input', {
            type: 'checkbox', id: id, checked: lvl.selfChecks[i],
            onchange: function (event) { lvl.selfChecks[i] = event.target.checked; save(); }
          }),
          h('span', null, label));
      });
      children.push(h('form', { class: 't01-ev-card', onsubmit: function (event) { event.preventDefault(); completeEvidence(); } },
        h('label', { for: 't01-ev-conclusion' }, h('strong', null, 'Вывод для досье (2–3 предложения по шаблону «Мы знаем…; мы не знаем…; поэтому…»)')),
        h('textarea', {
          id: 't01-ev-conclusion', rows: '4', maxlength: '600',
          placeholder: 'Мы знаем…; мы не знаем…; поэтому…',
          oninput: function (event) { lvl.conclusion = event.target.value; save(); }
        }, lvl.conclusion),
        h('p', { class: 'small muted' }, 'Свободный текст не оценивается по ключевым словам: он сохраняется для преподавателя. Проверьте себя по чек-листу.'),
        h('fieldset', null,
          h('legend', null, 'Самопроверка вывода'),
          h('div', { class: 't01-ev-opts t01-ev-opts1' }, checks)),
        h('div', { id: 't01-ev-concl-error', class: 't01-ev-formmsg', role: 'alert', tabindex: '-1' }),
        h('div', { class: 't01-ev-actions' },
          h('button', { type: 'submit', class: 'btn primary' }, 'Записать результат в досье'),
          h('span', { class: 'small muted' }, 'После проверки ядро покажет форму ограничения и решения.'))
      ));
      wrap.appendChild(h('section', { class: 'panel t01-ev-panel' }, children));
    }

    function renderDone() {
      var lvl = L();
      var sc = totalScore();
      wrap.appendChild(h('section', { class: 'panel t01-ev-panel' },
        h('h2', { id: 't01-ev-done-title', tabindex: '-1' }, 'Уровень пройден: запись сформирована'),
        h('div', { class: 'ok-box', role: 'status' },
          h('p', null, h('strong', null, 'Зачёт: '), fmtNum(sc.total) + ' из 16 баллов (порог 12), вердикт B, три пробела выбраны.'),
          h('p', { class: 'small' }, 'Уровень: ' + (isAdv() ? 'усложнённый' : 'базовый') + ' · полностью верно с первой попытки: ' + fullFirstCount() + ' из 12 карточек · подсказок к уликам: ' + lvl.hintsUsed + '.')),
        h('div', { class: 'warn-box' },
          h('p', null, 'Запись уже передана ядру. В панели «Результат принят» ниже проверьте ограничение и решение и нажмите «Записать в досье». Кнопка «Сбросить тренажёр» вверху очистит состояние, но не удалит уже сохранённые записи.')),
        h('div', { class: 't01-ev-actions' },
          h('button', { type: 'button', class: 'btn', onclick: resetLevel }, 'Начать уровень заново'),
          !isAdv() ? h('button', {
            type: 'button', class: 'btn',
            onclick: function () { state.level = 'advanced'; save(); api.setResult('', 'info'); say('Уровень: усложнённый.'); render({ focusId: 't01-ev-lv-advanced' }); }
          }, 'Перейти на усложнённый уровень') : null)
      ));
    }

    function render(opts) {
      opts = opts || {};
      clearNode(wrap);
      var lvl = L();
      wrap.appendChild(levelBar());
      var phase = lvl.completed ? 'done' : (lvl.index < EV_CARDS.length ? 'cards' : (!lvl.verdictPassed ? 'verdict' : 'conclusion'));
      if (phase === 'cards') renderCards();
      else if (phase === 'verdict') renderVerdict();
      else if (phase === 'conclusion') renderConclusion();
      else renderDone();
      if (opts.focusId) {
        var el = wrap.querySelector('#' + opts.focusId);
        if (el) { try { el.focus({ preventScroll: false }); } catch (err) { try { el.focus(); } catch (e2) { /* без фокуса */ } } }
      }
    }

    render();
  }

  /* =====================================================================
   *  t01-incident — тренажёр
   * ===================================================================== */
  function mountIncident(root, api) {
    var h = api.h;
    var CSS = [
      '.t01-inc{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0;max-width:100%;overflow-wrap:anywhere}',
      '.t01-inc *{box-sizing:border-box}',
      '.t01-inc h2,.t01-inc h3{margin:0;line-height:1.25}',
      '.t01-inc p{margin:.35em 0}',
      '.t01-inc .t01-inc-panel{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;padding:14px}',
      '.t01-inc details,.t01-inc summary{min-width:0;max-width:100%;overflow-wrap:anywhere}',
      '.t01-inc details[open] > *{min-width:0;max-width:100%}',
      '.t01-inc .t01-inc-badge{display:inline-block;padding:2px 8px;border:1px solid rgba(120,135,160,.45);border-radius:999px;font-size:.8em;font-weight:600;line-height:1.35}',
      '.t01-inc .t01-inc-badge.ok{border-color:rgba(46,125,50,.6);background:rgba(46,125,50,.12)}',
      '.t01-inc .t01-inc-badge.gap{border-color:rgba(198,40,40,.55);background:rgba(198,40,40,.12)}',
      '.t01-inc .t01-inc-levelbar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center}',
      '.t01-inc .t01-inc-levelopt{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(120,135,160,.35);border-radius:8px;cursor:pointer;flex:1 1 220px;min-width:0}',
      '.t01-inc .t01-inc-levelopt input{margin-top:.25em;flex:0 0 auto}',
      '.t01-inc .t01-inc-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,240px),1fr));gap:8px}',
      '.t01-inc .t01-inc-opts1{grid-template-columns:1fr}',
      '.t01-inc .t01-inc-opt{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(120,135,160,.32);border-radius:8px;cursor:pointer;min-width:0}',
      '.t01-inc .t01-inc-opt input{margin-top:.25em;flex:0 0 auto}',
      '.t01-inc .t01-inc-opt.t01-inc-disabled{opacity:.6;cursor:default}',
      '.t01-inc fieldset{border:0;margin:0;padding:0;min-width:0}',
      '.t01-inc legend{font-weight:700;padding:0;margin:0 0 6px}',
      '.t01-inc .t01-inc-card{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;padding:14px;border:1px solid rgba(120,135,160,.45);border-radius:10px}',
      '.t01-inc .t01-inc-chip{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0;padding:10px;border:1px solid rgba(120,135,160,.3);border-radius:8px}',
      '.t01-inc .t01-inc-chiptext{margin:0;line-height:1.45}',
      '.t01-inc .t01-inc-controls{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:8px;align-items:end}',
      '.t01-inc .t01-inc-selectwrap{display:grid;gap:4px;min-width:0}',
      '.t01-inc .t01-inc-selectwrap select{width:100%;max-width:100%;min-width:0}',
      '.t01-inc .t01-inc-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.t01-inc .t01-inc-fb{margin:0;min-width:0}',
      '.t01-inc .t01-inc-fb:focus,.t01-inc h2:focus,.t01-inc h3:focus{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t01-inc .t01-inc-scroll{width:100%;min-width:0;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}',
      '.t01-inc table.t01-inc-table{width:100%;border-collapse:collapse;font-size:.92em}',
      '.t01-inc table.t01-inc-table th,.t01-inc table.t01-inc-table td{padding:6px 8px;border-bottom:1px solid rgba(120,135,160,.28);text-align:left;vertical-align:top}',
      '.t01-inc .t01-inc-formmsg{min-height:0}',
      '.t01-inc .t01-inc-formmsg:not(:empty){padding:8px 10px;border:1px solid rgba(198,40,40,.55);background:rgba(198,40,40,.1);border-radius:8px}',
      '.t01-inc .t01-inc-formmsg:focus{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t01-inc select,.t01-inc textarea{max-width:100%}',
      '.t01-inc textarea{width:100%}',
      '.t01-inc .t01-inc-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
      '.t01-inc input:focus-visible,.t01-inc button:focus-visible,.t01-inc select:focus-visible,.t01-inc textarea:focus-visible,.t01-inc summary:focus-visible{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t01-inc .t01-inc-maprow{padding:4px 0;border-bottom:1px solid rgba(120,135,160,.2)}',
      '@media (max-width:520px){.t01-inc .t01-inc-panel,.t01-inc .t01-inc-card{padding:10px}.t01-inc .t01-inc-controls{grid-template-columns:1fr}}',
      '@media (prefers-reduced-motion:reduce){.t01-inc *{transition:none!important;animation:none!important}}'
    ].join('\n');

    var styleEl = h('style', null, CSS);
    var wrap = h('div', { class: 't01-inc' });
    var live = h('div', { class: 't01-inc-sr', role: 'status', 'aria-live': 'polite' });
    root.appendChild(styleEl);
    root.appendChild(wrap);
    root.appendChild(live);

    function say(text) { live.textContent = text || ''; }
    function isAdv() { return state.level === 'advanced'; }
    function L() { return state.levels[state.level]; }
    function save() { api.saveState(state); }
    function activeCases() { return INC_CASES.filter(function (c) { return !c.advanced || isAdv(); }); }
    function roleLabel(key) { for (var i = 0; i < INC_ROLES.length; i++) if (INC_ROLES[i].key === key) return INC_ROLES[i].label; return key; }
    function findChip(id) {
      for (var i = 0; i < INC_CASES.length; i++) {
        for (var j = 0; j < INC_CASES[i].chips.length; j++) if (INC_CASES[i].chips[j].id === id) return INC_CASES[i].chips[j];
      }
      return null;
    }
    function findCase(id) { for (var i = 0; i < INC_CASES.length; i++) if (INC_CASES[i].id === id) return INC_CASES[i]; return null; }

    function blankChip() { return { draft: '', attempts: 0, resolved: false, revealed: false, first: null, ok: false }; }
    function blankConcl() { return { draft: '', attempts: 0, resolved: false, revealed: false, first: null }; }
    function blankLevel() {
      var chips = {}, concl = {};
      INC_CASES.forEach(function (c) {
        c.chips.forEach(function (ch) { chips[ch.id] = blankChip(); });
        concl[c.id] = blankConcl();
      });
      return { chips: chips, conclusions: concl, gate: { draft: [], attempts: 0, resolved: false, revealed: false, first: null }, lesson: '', checks: [false, false, false, false], completed: false };
    }
    function blankState() { return { v: 1, level: 'basic', levels: { basic: blankLevel(), advanced: blankLevel() } }; }

    function normalize(raw) {
      var base = blankState();
      if (!raw || typeof raw !== 'object' || raw.v !== 1 || !raw.levels) return base;
      base.level = raw.level === 'advanced' ? 'advanced' : 'basic';
      ['basic', 'advanced'].forEach(function (lv) {
        var src = raw.levels[lv];
        if (!src || typeof src !== 'object') return;
        var dst = base.levels[lv];
        INC_CASES.forEach(function (c) {
          c.chips.forEach(function (ch) {
            var s = src.chips && src.chips[ch.id];
            if (!s || typeof s !== 'object') return;
            var d = dst.chips[ch.id];
            d.draft = typeof s.draft === 'string' ? s.draft : '';
            d.attempts = Math.max(0, Number(s.attempts) || 0);
            d.resolved = !!s.resolved; d.revealed = !!s.revealed;
            d.first = typeof s.first === 'boolean' ? s.first : null;
            d.ok = !!s.ok;
          });
          var sc = src.conclusions && src.conclusions[c.id];
          if (sc && typeof sc === 'object') {
            var dc = dst.conclusions[c.id];
            dc.draft = typeof sc.draft === 'string' ? sc.draft : '';
            dc.attempts = Math.max(0, Number(sc.attempts) || 0);
            dc.resolved = !!sc.resolved; dc.revealed = !!sc.revealed;
            dc.first = typeof sc.first === 'boolean' ? sc.first : null;
          }
        });
        if (src.gate && typeof src.gate === 'object') {
          dst.gate.draft = Array.isArray(src.gate.draft) ? src.gate.draft.filter(function (x) { return typeof x === 'string'; }) : [];
          dst.gate.attempts = Math.max(0, Number(src.gate.attempts) || 0);
          dst.gate.resolved = !!src.gate.resolved; dst.gate.revealed = !!src.gate.revealed;
          dst.gate.first = typeof src.gate.first === 'boolean' ? src.gate.first : null;
        }
        if (typeof src.lesson === 'string') dst.lesson = src.lesson.slice(0, 800);
        if (Array.isArray(src.checks)) dst.checks = [!!src.checks[0], !!src.checks[1], !!src.checks[2], !!src.checks[3]];
        dst.completed = !!src.completed;
      });
      return base;
    }

    var state = normalize(api.loadState(blankState()));

    function chipScore() {
      var n = 0, max = 0;
      activeCases().forEach(function (c) { c.chips.forEach(function (ch) { max += 1; if (L().chips[ch.id].first === true) n += 1; }); });
      return { score: n, max: max, threshold: Math.ceil(max * 0.75) };
    }
    function allChipsResolved() {
      return activeCases().every(function (c) { return c.chips.every(function (ch) { return L().chips[ch.id].resolved; }); });
    }
    function allConclusionsResolved() {
      return activeCases().every(function (c) { return L().conclusions[c.id].resolved; });
    }
    function gateStatements() {
      var list = [];
      INC_CASES.forEach(function (c) { c.chips.forEach(function (ch) { list.push({ id: ch.id, short: ch.short, text: ch.text }); }); });
      return list;
    }
    function gateDraftCorrect(draft) {
      if (draft.length !== INC_GATE_CORRECT.length) return false;
      for (var i = 0; i < INC_GATE_CORRECT.length; i++) if (draft.indexOf(INC_GATE_CORRECT[i]) === -1) return false;
      return true;
    }

    function levelBar() {
      var lv = state.level;
      function option(value, title, note) {
        var id = 't01-inc-lv-' + value;
        return h('label', { class: 't01-inc-levelopt', for: id },
          h('input', {
            type: 'radio', id: id, name: 't01-inc-level', value: value, checked: lv === value,
            onchange: function () {
              if (state.level === value) return;
              state.level = value; save(); api.setResult('', 'info');
              say(value === 'advanced' ? 'Уровень: усложнённый.' : 'Уровень: базовый.');
              render({ focusId: 't01-inc-lv-' + value });
            }
          }),
          h('span', null, h('strong', null, title), h('br'), h('span', { class: 'small muted' }, note)));
      }
      return h('div', { class: 'panel t01-inc-panel t01-inc-levelbar', role: 'group', 'aria-label': 'Уровень сложности' },
        h('span', null, h('strong', null, 'Уровень:')),
        option('basic', 'Базовый', '2 кейса: CrowdStrike и Microsoft 365, 8 утверждений'),
        option('advanced', 'Усложнённый', '3 кейса (+ AWS 2025), 12 утверждений и вопрос «не один баг»')
      );
    }

    function rolesHelp() {
      return h('div', { class: 't01-inc-card' },
        h('p', { class: 'small', style: { margin: '0' } }, h('strong', null, 'Правило четырёх ролей. '),
          INC_ROLES.map(function (r) { return r.label + ' — ' + r.def; }).join('; ') + '.'));
    }

    function chipRow(chip) {
      var st = L().chips[chip.id];
      var adv = isAdv();
      var children = [
        h('p', { class: 't01-inc-chiptext' }, h('span', { class: 't01-inc-badge' }, chip.id), ' ', chip.text)
      ];
      if (st.resolved) {
        var isWrong = st.revealed;
        children.push(h('div', { class: isWrong ? 'error-box t01-inc-fb' : 'ok-box t01-inc-fb', id: 't01-inc-fb-' + chip.id, tabindex: '-1', role: 'status', 'aria-live': 'polite' },
          h('p', null, h('strong', null, 'Роль: ' + roleLabel(chip.role) + '. '), chip.why),
          isWrong ? h('p', { class: 'small' }, 'Утверждение не засчитано как верное с первой попытки.') : null));
      } else {
        var selId = 't01-inc-sel-' + chip.id;
        var options = [h('option', { value: '', selected: st.draft === '' }, 'Выберите роль…')];
        INC_ROLES.forEach(function (r) { options.push(h('option', { value: r.key, selected: st.draft === r.key }, r.label)); });
        var sel = h('select', {
          id: selId, 'aria-label': 'Роль утверждения ' + chip.id,
          onchange: function (event) { st.draft = event.target.value; var m = wrap.querySelector('#t01-inc-chipmsg-' + chip.id); if (m) m.textContent = ''; save(); }
        }, options);
        sel.value = st.draft;
        children.push(h('div', { class: 't01-inc-controls' },
          h('div', { class: 't01-inc-selectwrap' },
            h('label', { for: selId, class: 'small' }, 'Роль утверждения ' + chip.id),
            sel),
          h('button', { type: 'button', class: 'btn', onclick: function () { checkChip(chip.id); } }, st.attempts > 0 ? 'Проверить ещё раз' : 'Проверить')));
        children.push(h('div', { id: 't01-inc-chipmsg-' + chip.id, class: 't01-inc-formmsg', role: 'alert' }));
        if (st.attempts > 0) {
          children.push(h('div', { class: 'error-box t01-inc-fb', id: 't01-inc-fb-' + chip.id, tabindex: '-1', role: 'status', 'aria-live': 'polite' },
            h('p', null, h('strong', null, 'Неверно. '), 'Выбранная роль не подходит. ' + (adv ? 'Перечитайте утверждение: это механизм, причина или результат?' : chip.hint))));
        }
      }
      return h('div', { class: 't01-inc-chip', id: 't01-inc-chip-' + chip.id }, children);
    }

    function checkChip(chipId) {
      var lvl = L();
      var chip = findChip(chipId);
      var st = lvl.chips[chipId];
      if (st.resolved) return;
      var msgEl = wrap.querySelector('#t01-inc-chipmsg-' + chipId);
      if (!st.draft) {
        var m = 'Сначала выберите роль для утверждения ' + chipId + '.';
        if (msgEl) msgEl.textContent = m;
        api.setResult('Утверждение ' + chipId + ': ' + m, 'error'); say(m);
        return;
      }
      var ok = st.draft === chip.role;
      st.attempts += 1;
      if (st.attempts === 1) st.first = ok;
      st.ok = ok;
      if (ok) {
        st.resolved = true; st.revealed = false; save();
        api.setResult('Утверждение ' + chipId + ': верно — ' + roleLabel(chip.role) + '.', 'ok'); say('Верно.');
        render({ focusId: 't01-inc-fb-' + chipId });
      } else if (st.attempts === 1) {
        save();
        api.setResult('Утверждение ' + chipId + ': неверно. ' + (isAdv() ? 'Подумайте, что это: механизм, причина или результат.' : chip.hint), 'error');
        say('Неверно, попробуйте ещё раз.');
        render({ focusId: 't01-inc-fb-' + chipId });
      } else {
        st.resolved = true; st.revealed = true; save();
        api.setResult('Утверждение ' + chipId + ': вторая попытка неверна — показан разбор: ' + roleLabel(chip.role) + '.', 'error');
        say('Показан разбор.');
        render({ focusId: 't01-inc-fb-' + chipId });
      }
    }

    function checkConclusion(caseId) {
      var lvl = L();
      var c = findCase(caseId);
      var rec = lvl.conclusions[caseId];
      if (rec.resolved) return;
      var msgEl = wrap.querySelector('#t01-inc-conclmsg-' + caseId);
      if (!rec.draft) {
        var m = 'Выберите один из трёх выводов.';
        if (msgEl) msgEl.textContent = m;
        api.setResult('Кейс ' + caseId + ': ' + m, 'error'); say(m);
        return;
      }
      var opt = null;
      c.conclusions.forEach(function (o) { if (o.key === rec.draft) opt = o; });
      if (!opt) return;
      var ok = !!opt.correct;
      rec.attempts += 1;
      if (rec.attempts === 1) rec.first = ok;
      if (ok) {
        rec.resolved = true; rec.revealed = false; save();
        api.setResult('Кейс ' + caseId + ': вывод верный.', 'ok'); say('Вывод принят.');
        render({ focusId: 't01-inc-conclfb-' + caseId });
      } else if (rec.attempts === 1) {
        save();
        api.setResult('Кейс ' + caseId + ': вывод не принят. ' + opt.why, 'error'); say('Вывод не принят.');
        render({ focusId: 't01-inc-conclfb-' + caseId });
      } else {
        rec.resolved = true; rec.revealed = true; save();
        api.setResult('Кейс ' + caseId + ': вторая попытка неверна — показан верный вывод.', 'error'); say('Показан разбор вывода.');
        render({ focusId: 't01-inc-conclfb-' + caseId });
      }
    }

    function casePanel(c) {
      var lvl = L();
      var stCase = lvl.conclusions[c.id];
      var resolvedCount = c.chips.filter(function (ch) { return lvl.chips[ch.id].resolved; }).length;
      return h('section', { class: 't01-inc-card' },
        h('h3', null, 'Кейс ' + c.id + '. ' + c.title),
        h('p', { class: 'small muted' }, 'Система: ' + c.system + '. Источник: ' + c.source + '.'),
        h('div', { class: 't01-inc-actions' },
          h('span', { class: 't01-inc-badge' }, 'Разобрано ' + resolvedCount + ' из ' + c.chips.length)),
        c.chips.map(function (ch) { return chipRow(ch); })
      );
    }

    function conclusionPanels() {
      return activeCases().map(function (c) {
        var rec = L().conclusions[c.id];
        var opts = c.conclusions.map(function (o) {
          var id = 't01-inc-concl-' + c.id + '-' + o.key;
          return h('label', { class: 't01-inc-opt' + (rec.resolved ? ' t01-inc-disabled' : ''), for: id },
            h('input', {
              type: 'radio', id: id, name: 't01-inc-concl-' + c.id, value: o.key, checked: rec.draft === o.key, disabled: rec.resolved,
              onchange: function (event) { rec.draft = event.target.value; var m = wrap.querySelector('#t01-inc-conclmsg-' + c.id); if (m) m.textContent = ''; save(); }
            }),
            h('span', null, o.text));
        });
        var correctOpt = null;
        c.conclusions.forEach(function (o) { if (o.correct) correctOpt = o; });
        var fb = null;
        if (rec.resolved) {
          fb = h('div', { class: rec.revealed ? 'error-box t01-inc-fb' : 'ok-box t01-inc-fb', id: 't01-inc-conclfb-' + c.id, tabindex: '-1', role: 'status', 'aria-live': 'polite' },
            h('p', null, h('strong', null, rec.revealed ? 'Разбор: верный вывод — ' : 'Вывод принят: '), correctOpt.text),
            h('p', { class: 'small' }, correctOpt.why),
            rec.revealed ? h('p', { class: 'small' }, 'Вывод не засчитан как верный с первой попытки.') : null);
        } else if (rec.attempts > 0 && rec.draft) {
          var wrong = null;
          c.conclusions.forEach(function (o) { if (o.key === rec.draft) wrong = o; });
          fb = h('div', { class: 'error-box t01-inc-fb', id: 't01-inc-conclfb-' + c.id, tabindex: '-1', role: 'status', 'aria-live': 'polite' },
            h('p', null, h('strong', null, 'Вывод не принят. '), wrong ? wrong.why : 'Выберите другой вариант.'));
        }
        return h('div', { class: 't01-inc-card' },
          h('h3', null, 'Вывод для руководства: кейс ' + c.id),
          h('fieldset', null, h('legend', null, 'Выберите вывод, который не сводит инцидент к одному виновнику'), h('div', { class: 't01-inc-opts t01-inc-opts1' }, opts)),
          fb,
          h('div', { id: 't01-inc-conclmsg-' + c.id, class: 't01-inc-formmsg', role: 'alert' }),
          rec.resolved ? null : h('div', { class: 't01-inc-actions' },
            h('button', { type: 'button', class: 'btn primary', onclick: function () { checkConclusion(c.id); } }, 'Проверить вывод по кейсу ' + c.id)));
      });
    }

    function gatePanel() {
      var gate = L().gate;
      var opts = gateStatements().map(function (s) {
        var id = 't01-inc-gate-' + s.id;
        var checked = gate.draft.indexOf(s.id) !== -1;
        return h('label', { class: 't01-inc-opt' + (gate.resolved ? ' t01-inc-disabled' : ''), for: id },
          h('input', {
            type: 'checkbox', id: id, value: s.id, checked: checked, disabled: gate.resolved,
            onchange: function (event) {
              var v = event.target.value;
              if (event.target.checked) { if (gate.draft.indexOf(v) === -1) gate.draft.push(v); }
              else gate.draft = gate.draft.filter(function (k) { return k !== v; });
              save();
              var m = wrap.querySelector('#t01-inc-gatemsg'); if (m) m.textContent = '';
            }
          }),
          h('span', null, h('strong', null, s.id + ': '), s.short));
      });
      var fbText = '';
      if (gate.attempts > 0) {
        var hit = gate.draft.filter(function (id) { return INC_GATE_CORRECT.indexOf(id) !== -1; }).length;
        if (gate.resolved) {
          fbText = gate.revealed
            ? 'Показан верный набор: ' + INC_GATE_CORRECT.join(', ') + '. Это утверждения о процессе, ядре ОС, связности и восстановлении, а не о самом факте выпуска обновления.'
            : 'Верно: отмечены ровно утверждения A2, A3, B2, B3, C2, C3 — они показывают, что дело не в одном баге, а в процессе выпуска, радиусе поражения и отказе автоматического восстановления.';
        } else {
          fbText = 'Верно отмечено ' + hit + ' из 6. Утверждения A1, B1, C1 — триггеры (что случилось последним), A4/B4/C4 — последствия. Остались только системные причины и усилители.';
        }
      }
      return h('section', { class: 't01-inc-card' },
        h('h3', { id: 't01-inc-gate-title', tabindex: '-1' }, 'Вопрос усложнённого уровня: что показывает «это не один баг»?'),
        h('p', { class: 'small muted' }, 'Отметьте все утверждения, которые говорят о системных причинах и усилителях, а не о триггере или последствии.'),
        h('fieldset', null, h('legend', null, 'Утверждения трёх кейсов'), h('div', { class: 't01-inc-opts t01-inc-opts1' }, opts)),
        fbText ? h('div', { class: gate.resolved && !gate.revealed ? 'ok-box t01-inc-fb' : 'error-box t01-inc-fb', id: 't01-inc-gatefb', tabindex: '-1', role: 'status', 'aria-live': 'polite' }, h('p', null, fbText)) : null,
        h('div', { id: 't01-inc-gatemsg', class: 't01-inc-formmsg', role: 'alert' }),
        gate.resolved ? null : h('div', { class: 't01-inc-actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: checkGate }, gate.attempts > 0 ? 'Проверить ещё раз' : 'Проверить ответ'))
      );
    }

    function checkGate() {
      var gate = L().gate;
      if (gate.resolved) return;
      var msgEl = wrap.querySelector('#t01-inc-gatemsg');
      if (!gate.draft.length) {
        var m = 'Отметьте хотя бы одно утверждение.';
        if (msgEl) msgEl.textContent = m;
        api.setResult('Вопрос «не один баг»: ' + m, 'error'); say(m);
        return;
      }
      var ok = gateDraftCorrect(gate.draft);
      gate.attempts += 1;
      if (gate.attempts === 1) gate.first = ok;
      if (ok) {
        gate.resolved = true; gate.revealed = false; save();
        api.setResult('Вопрос «не один баг»: верно.', 'ok'); say('Верно.');
      } else if (gate.attempts === 1) {
        save();
        api.setResult('Вопрос «не один баг»: набор неверен. Триггеры и последствия не относятся к системным причинам и усилителям.', 'error');
        say('Набор неверен.');
      } else {
        gate.resolved = true; gate.revealed = true; save();
        api.setResult('Вопрос «не один баг»: вторая попытка неверна — показан верный набор.', 'error');
        say('Показан разбор.');
      }
      render({ focusId: 't01-inc-gatefb' });
    }

    function lessonForm() {
      var lvl = L();
      var checks = INC_SELF_CHECKS.map(function (label, i) {
        var id = 't01-inc-check-' + i;
        return h('label', { class: 't01-inc-opt', for: id },
          h('input', {
            type: 'checkbox', id: id, checked: lvl.checks[i],
            onchange: function (event) { lvl.checks[i] = event.target.checked; save(); }
          }),
          h('span', null, label));
      });
      var mapRows = [];
      activeCases().forEach(function (c) {
        INC_ROLES.forEach(function (r) {
          var ids = c.chips.filter(function (ch) { return ch.role === r.key; }).map(function (ch) { return ch.id; });
          var txt = c.chips.filter(function (ch) { return ch.role === r.key; }).map(function (ch) { return ch.text; }).join(' ');
          mapRows.push(h('div', { class: 't01-inc-maprow' },
            h('strong', null, 'Кейс ' + c.id + ' · ' + r.label + ' (' + ids.join(', ') + '): '), h('span', { class: 'small' }, txt)));
        });
      });
      return h('section', { class: 't01-inc-card' },
        h('h3', { id: 't01-inc-lesson-title', tabindex: '-1' }, 'Заготовка для домашнего задания'),
        h('p', { class: 'small muted' }, 'Карта причин собрана по канону отчётов. Допишите один урок для команды и отметьте самопроверку — это и есть шаблон разбора для ДЗ.'),
        h('details', { class: 't01-inc-card' },
          h('summary', null, 'Карта причин по активным кейсам'),
          mapRows),
        h('form', { class: 't01-inc-card', onsubmit: function (event) { event.preventDefault(); completeIncident(); } },
          h('label', { for: 't01-inc-lesson' }, h('strong', null, 'Урок одним предложением: что изменить в процессе, чтобы инцидент не повторился')),
          h('textarea', {
            id: 't01-inc-lesson', rows: '3', maxlength: '800',
            placeholder: 'Например: контент обновлений должен проходить валидатор и кольца развёртывания, а не уходить сразу на всю базу…',
            oninput: function (event) { lvl.lesson = event.target.value; save(); }
          }, lvl.lesson),
          h('p', { class: 'small muted' }, 'Свободный текст не оценивается по ключевым словам: он сохраняется для преподавателя и проверяется по чек-листу.'),
          h('fieldset', null, h('legend', null, 'Самопроверка разбора'), h('div', { class: 't01-inc-opts t01-inc-opts1' }, checks)),
          h('div', { id: 't01-inc-lesson-error', class: 't01-inc-formmsg', role: 'alert', tabindex: '-1' }),
          h('div', { class: 't01-inc-actions' },
            h('button', { type: 'submit', class: 'btn primary' }, 'Записать результат в досье'),
            h('span', { class: 'small muted' }, 'После проверки ядро покажет форму ограничения и решения.'))
        )
      );
    }

    function completeIncident() {
      var lvl = L();
      var sc = chipScore();
      var errEl = wrap.querySelector('#t01-inc-lesson-error');
      function fail(msg, focusSel) {
        if (errEl) errEl.textContent = msg;
        api.setResult(msg, 'error'); say(msg);
        var f = wrap.querySelector(focusSel || '#t01-inc-lesson-error');
        if (f) { try { f.focus(); } catch (e) { /* без фокуса */ } }
      }
      if (!allChipsResolved() || !allConclusionsResolved()) { fail('Сначала разберите все утверждения и выводы по активным кейсам.'); return; }
      if (isAdv() && !lvl.gate.resolved) { fail('Сначала ответьте на вопрос «не один баг».', '#t01-inc-gate-title'); return; }
      if (sc.score < sc.threshold) { fail('Порог не набран: ' + sc.score + ' из ' + sc.max + ' при пороге ' + sc.threshold + '. Начните уровень заново.', null); return; }
      if (lvl.lesson.trim().length < 20) { fail('Урок слишком короткий: напишите одно предложение (не менее 20 символов) о том, что изменить в процессе.', '#t01-inc-lesson'); return; }
      if (!(lvl.checks[0] && lvl.checks[1] && lvl.checks[2] && lvl.checks[3])) { fail('Отметьте все четыре пункта самопроверки: без них запись не принимается.', '#t01-inc-check-0'); return; }
      var lesson = lvl.lesson.trim().slice(0, 800);
      var chipsAuto = {}, conclusionsAuto = {};
      activeCases().forEach(function (c) {
        c.chips.forEach(function (ch) { var s = lvl.chips[ch.id]; chipsAuto[ch.id] = { role: ch.role, firstTry: s.first === true, attempts: s.attempts, revealed: !!s.revealed }; });
        var cs = lvl.conclusions[c.id];
        conclusionsAuto[c.id] = { firstTry: cs.first === true, attempts: cs.attempts, revealed: !!cs.revealed };
      });
      var perCase = activeCases().map(function (c) {
        var ok = c.chips.filter(function (ch) { return lvl.chips[ch.id].first === true; }).length;
        return c.id + ': ' + ok + '/' + c.chips.length;
      }).join(', ');
      var observed = 'Утверждений верно с первой попытки: ' + sc.score + ' из ' + sc.max + ' (порог ' + sc.threshold + '; ' + perCase + '). Выводы по кейсам приняты' +
        (isAdv() ? '; вопрос «не один баг»: ' + (lvl.gate.first === true ? 'верно с первой попытки' : (lvl.gate.revealed ? 'разобран после двух попыток' : 'верно со второй попытки')) : '') +
        '. Урок: «' + lesson + '»';
      lvl.completed = true;
      save();
      api.complete({
        summary: 'Инцидент-детектив: триггер отделён от корневой причины и усилителей',
        detail: 'Кейсы: ' + activeCases().map(function (c) { return c.id; }).join(', ') + ' · утверждений с первой попытки: ' + sc.score + ' из ' + sc.max + ' (порог ' + sc.threshold + ').',
        entry: {
          type: 'incident',
          method: 'postmortem-analysis',
          requirementOrRisk: {
            text: 'Разбор инцидентов: отделить триггер от корневой причины и усилителей (CrowdStrike 2024, Microsoft 365 2026' + (isAdv() ? ', AWS 2025' : '') + ')',
            refs: ['CrowdStrike RCA, 06.08.2024', 'Microsoft 365 PIR MO1550821 / EX1550543', 'AWS us-east-1, 19–20.10.2025']
          },
          expected: 'Утверждения разложены по ролям «триггер / корневая причина / усилитель / последствие»; вывод называет и триггер, и системную причину, и усилитель; источник указан, факты отделены от оценок.',
          observed: observed,
          conditions: { version: 'konspekt-app commit d0c0212', env: 'offline trainer; кейсы по отчётам 2024–2026, сверка 31.12.2026' },
          status: 'passed',
          decision: 'no_decision',
          limitation: 'Учебный разбор по публичным отчётам и вторичным сводкам: первичный PIR Microsoft 365 публично не опубликован, оценка ущерба $5,4 млрд (Parametrix/BBC) — не убыток CrowdStrike; разбор не заменяет официальное расследование и не проверяет другие инциденты.',
          links: ['Занятие-01.md §6.2', 'CrowdStrike RCA Executive Summary (06.08.2024)', 'PIR MO1550821 / EX1550543', 'aws.amazon.com/message/101925/'],
          lesson: lesson
        },
        autoChecks: {
          level: state.level, chips: chipsAuto, score: sc.score, max: sc.max, threshold: sc.threshold,
          conclusions: conclusionsAuto, gate: isAdv() ? { firstTry: lvl.gate.first, revealed: !!lvl.gate.revealed, attempts: lvl.gate.attempts } : null,
          lessonLength: lesson.length, selfChecks: lvl.checks.slice()
        }
      });
      api.setResult('Тренажёр пройден: запись досье сформирована. Проверьте ограничение и решение в панели ниже и нажмите «Записать в досье».', 'ok');
      say('Тренажёр пройден.');
      render({ focusId: 't01-inc-done-title' });
    }

    function resetLevel() {
      state.levels[state.level] = blankLevel();
      save();
      api.setResult('', 'info');
      say('Уровень начат заново.');
      render({ focusId: 't01-inc-main-title' });
    }

    function render(opts) {
      opts = opts || {};
      var lvl = L();
      clearNode(wrap);
      wrap.appendChild(levelBar());
      var adv = isAdv();
      var sc = chipScore();
      var chipsDone = allChipsResolved();
      var conclDone = allConclusionsResolved();
      var gateDone = !adv || lvl.gate.resolved;
      var readyForLesson = chipsDone && conclDone && gateDone && sc.score >= sc.threshold;

      wrap.appendChild(h('section', { class: 'panel t01-inc-panel' },
        h('h2', { id: 't01-inc-main-title', tabindex: '-1' }, 'Инцидент-детектив: триггер ≠ корневая причина'),
        h('p', { class: 'small muted' }, 'Вы — аналитик, который готовит для команды карту причин инцидента. Разложите утверждения по четырём ролям: триггер — что случилось последним; корневая причина — почему это стало возможно; усилитель — что увеличило масштаб или затруднило восстановление; последствие — что получилось.'),
        h('div', { class: 't01-inc-actions' },
          h('span', { class: 't01-inc-badge' }, 'Уровень: ' + (adv ? 'усложнённый' : 'базовый')),
          h('span', { class: 't01-inc-badge' + (chipsDone && sc.score >= sc.threshold ? ' ok' : '') }, 'С первой попытки верно: ' + sc.score + ' из ' + sc.max + ' (порог ' + sc.threshold + ')'),
          h('span', { class: 'small muted' }, 'После двух неверных попыток открывается разбор.'))
      ));
      wrap.appendChild(rolesHelp());

      activeCases().forEach(function (c) { wrap.appendChild(casePanel(c)); });

      if (!chipsDone) {
        wrap.appendChild(h('p', { class: 'small muted' }, 'Выводы по кейсам откроются, когда все утверждения активных кейсов будут разобраны.'));
        return;
      }
      wrap.appendChild(h('section', { class: 'panel t01-inc-panel' },
        h('h2', { id: 't01-inc-concl-title', tabindex: '-1' }, 'Выберите вывод для руководства'),
        h('p', { class: 'small muted' }, 'Правильный вывод называет и триггер, и системную причину или усилитель, и не подменяет оценку ущерба убытком компании.')
      ));
      conclusionPanels().forEach(function (node) { wrap.appendChild(node); });

      if (!conclDone) return;

      if (sc.score < sc.threshold) {
        wrap.appendChild(h('section', { class: 'panel t01-inc-panel' },
          h('div', { class: 'error-box', role: 'alert' },
            h('p', null, h('strong', null, 'Порог не набран. '), 'Верно с первой попытки: ' + sc.score + ' из ' + sc.max + ' при пороге ' + sc.threshold + ' (75%). Утверждения уже разобраны — начните уровень заново, чтобы поднять балл.')),
          h('div', { class: 't01-inc-actions' },
            h('button', { type: 'button', class: 'btn primary', onclick: resetLevel }, 'Начать уровень заново'))
        ));
        return;
      }

      if (adv && !lvl.gate.resolved) {
        wrap.appendChild(gatePanel());
        return;
      }

      if (!lvl.completed) wrap.appendChild(lessonForm());
      else {
        wrap.appendChild(h('section', { class: 'panel t01-inc-panel' },
          h('h2', { id: 't01-inc-done-title', tabindex: '-1' }, 'Уровень пройден: запись сформирована'),
          h('div', { class: 'ok-box', role: 'status' },
            h('p', null, h('strong', null, 'Зачёт: '), sc.score + ' из ' + sc.max + ' утверждений верно с первой попытки (порог ' + sc.threshold + '), выводы по кейсам приняты' + (adv ? ', вопрос «не один баг» разобран' : '') + '.'),
            h('p', { class: 'small' }, 'Уровень: ' + (adv ? 'усложнённый' : 'базовый') + '.')),
          h('div', { class: 'warn-box' }, h('p', null, 'Запись уже передана ядру. В панели «Результат принят» ниже проверьте ограничение и решение и нажмите «Записать в досье».')),
          h('div', { class: 't01-inc-actions' },
            h('button', { type: 'button', class: 'btn', onclick: resetLevel }, 'Начать уровень заново'),
            !adv ? h('button', {
              type: 'button', class: 'btn',
              onclick: function () { state.level = 'advanced'; save(); api.setResult('', 'info'); say('Уровень: усложнённый.'); render({ focusId: 't01-inc-lv-advanced' }); }
            }, 'Перейти на усложнённый уровень') : null)
        ));
      }
      if (opts.focusId) {
        var el = wrap.querySelector('#' + opts.focusId);
        if (el) { try { el.focus({ preventScroll: false }); } catch (err) { try { el.focus(); } catch (e2) { /* без фокуса */ } } }
      }
    }

    render();
  }

  /* =====================================================================
   *  Регистрация занятия 1
   * ===================================================================== */
  Q.registerLesson({
    id: 't01',
    number: 1,
    slug: 'quality',
    title: 'Качество ПО и ISO/IEC 25010:2023',
    summary: 'Качество как многомерное свойство: 9 характеристик ISO/IEC 25010:2023 и 3 характеристики качества при использовании (ISO/IEC 25019:2023), работа с уликами и разбор инцидентов без мифов.',
    minutes: 80,
    source: 'Занятие-01.md §6.1–6.2; сверка 31.12.2026',
    trainers: [
      {
        id: 't01-evidence',
        kind: 'flagship',
        minutes: 12,
        title: 'Досье качества: 12 улик для ISO/IEC 25010:2023',
        goal: 'Разложить 12 реальных улик konspekt-app по 9 характеристикам ISO/IEC 25010:2023 и корзине «Недостаточно данных», определить тип улики и обосновать вердикт о готовности к обязательному внедрению.',
        keywords: 'ISO/IEC 25010:2023, 9 характеристик, safety, security, гибкость, совместимость, взаимодействие с пользователем, улики, досье качества, недостаточно данных, вердикт, konspekt-app',
        context: [
          'konspekt-app — редактор «Конспект → HTML-презентация»: черновик data/draft.json (или localStorage на GitHub Pages), результат output/presentation.html, юнит-, API-, e2e- и визуальные тесты. Версия в досье: commit d0c0212.',
          'ISO/IEC 25010:2023 содержит 9 характеристик качества продукта: functional suitability, performance efficiency, compatibility, interaction capability (бывшая usability), reliability, security, maintainability, flexibility (бывшая portability), safety (новая).',
          'Качество при использовании вынесено в ISO/IEC 25019:2023: beneficialness, freedom from risk, acceptability. ГОСТ Р ИСО/МЭК 25010-2015 соответствует старой редакции 2011 года (8 характеристик).',
          'Улика — это наблюдаемый факт с источником. «Нет улик» — не оценка «0» и не «5», а пробел; мнение, метрика-прокси (например, LOC) и заявление README не равны измерению.'
        ],
        theory: [
          { title: '9 характеристик 25010:2023', text: 'Функциональная пригодность, производительность, совместимость, взаимодействие с пользователем, надёжность, защищённость, сопровождаемость, гибкость, безопасность (safety).' },
          { title: 'Что изменилось с 2011 года', text: 'usability → interaction capability (добавлены self-descriptiveness, inclusivity, user assistance, user engagement), portability → flexibility (добавлена scalability), maturity → faultlessness, добавлена safety, в security добавлена resistance.' },
          { title: 'Security ≠ safety', text: 'Защищённость (security) — защита от угроз и несанкционированного доступа; безопасность (safety) — отсутствие недопустимого вреда людям, имуществу и среде.' },
          { title: 'Типы улик', text: 'Прогон/измерение, автотест (код теста — ещё не факт прогона), документ/заявление/код, мнение, метрика-прокси, пробел. Тип фиксируется вместе с характеристикой.' },
          { title: 'Вердикт', text: 'Вывод — не средний балл: он опирается на доказательства, называет пробелы и ограничение. «Зелёные» unit-тесты не доказывают совместимость, производительность и разграничение доступа.' }
        ],
        hints: [
          'Спросите про каждую улику: что именно наблюдалось — свойство продукта, процесс или чьё-то мнение?',
          'Проверьте тип подтверждения: прогон это или только код теста / заявление README / один отзыв?',
          'Пустые характеристики — совместимость, производительность и safety — не додумывайте: это пробелы, и они влияют на вердикт.'
        ],
        source: 'Занятие-01.md §6.1; §3.2.1, §3.2.7; сверка 31.12.2026',
        modelNote: 'Учебная модель; улики — реальные артефакты konspekt-app (commit d0c0212) из отчёта 31.12.2026. Прогон 74 unit-тестов зафиксирован 31.12.2026; e2e/Playwright, API и визуальные тесты в этой сессии не запускались.',
        mount: mountEvidence
      },
      {
        id: 't01-incident',
        kind: 'short',
        minutes: 6,
        title: 'Инцидент-детектив: триггер ≠ корневая причина',
        goal: 'Разложить утверждения из реальных postmortem по ролям «триггер / корневая причина / усилитель / последствие», выбрать вывод, который не сводит инцидент к одному виновнику, и получить заготовку разбора для домашнего задания.',
        keywords: 'инцидент, postmortem, триггер, корневая причина, усилитель, последствие, CrowdStrike, Microsoft 365, AWS us-east-1, RCA, разбор инцидента',
        context: [
          'Триггер — непосредственное событие, что случилось последним. Корневая причина — почему это стало возможно. Усилитель — что увеличило масштаб или затруднило восстановление. Последствие — что получилось: масштаб, ущерб, длительность.',
          'CrowdStrike, 19 июля 2024: обновление Rapid Response Content Channel File 291 (21 входное поле против 20 ожидаемых) привело к out-of-bounds read; пострадали ~8,5 млн Windows-устройств. Откат контента занял 78 минут, но не лечил уже упавшие машины.',
          'Microsoft 365 / Exchange Online, 12–14 ноября 2026: латентный дефект ПО сетевых шлюзов (внесён в июле 2026) проявился после изменения распределения трафика; обслуживание снизило ёмкость на 14%, изоляция и failover не сработали. Первичный PIR публично не опубликован, публичная сводка вторична.',
          'AWS us-east-1, 19–20 октября 2025 (усложнённый уровень): гонка в автоматическом управлении DNS DynamoDB создала пустую DNS-запись; автоматика не смогла её исправить; каскад затронул зависимые сервисы, сбой длился ~14,5 ч.'
        ],
        theory: [
          { title: 'Четыре роли', text: 'Триггер (последнее событие) → корневая причина (почему стало возможно) → усилитель (радиус поражения, задержка восстановления) → последствие (масштаб, ущерб, длительность).' },
          { title: 'CrowdStrike 2024', text: 'Триггер — несоответствие шаблона и сенсора; корневая причина — пробелы валидатора и выпуска без колец развёртывания; усилители — работа в ядре, доставка на всю базу, ручное восстановление. $5,4 млрд — оценка ущерба Fortune 500 (Parametrix/BBC), не убыток CrowdStrike.' },
          { title: 'Microsoft 365 2026', text: 'Триггер — изменение распределения трафика; причина — латентный дефект июля 2026; усилители — снижение ёмкости на 14%, отказ изоляции и failover, шторм запросов при возврате серверов; последствие — >80% шлюзов недоступны 12–14 ноября.' },
          { title: 'AWS 2025', text: 'Триггер — гонка в автоматическом управлении DNS DynamoDB; причина — латентный дефект автоматики и неспособность исправить запись; усилитель — зависимость EC2, NLB, Lambda, ECS, EKS, STS, Redshift и каскад в us-east-1; последствие — ~14,5 ч сбоя.' },
          { title: 'Knight Capital 2012 — без мифа «забыли конфиг»', text: 'Новый код развернули на 7 из 8 серверов; на восьмом остался старый код Power Peg, активированный переиспользованным флагом релиза. 4 млн исполнений за ~45 минут, убыток $440 млн до налогов. Урок: ручное развёртывание без сверки версий, мёртвый код с переиспользованными флагами, отсутствие ограничителей.' },
          { title: 'Факт vs оценка', text: 'Отделяйте измеренное и документально подтверждённое от оценок: «$5,4 млрд» — оценка Parametrix для Fortune 500; «78 минут» — время отката контента, а не восстановления парка; «12–14 ноября 2026» для Microsoft 365 — по вторичной сводке.' }
        ],
        hints: [
          'Спросите про утверждение: это последствие (что получилось) или механизм (что к этому привело)?',
          'Триггер — что случилось последним; корневая причина — почему это стало возможно; усилитель — что увеличило масштаб или затруднило восстановление.',
          'Вывод должен называть и триггер, и системную причину или усилитель, и не подменять оценку ущерба убытком компании.'
        ],
        source: 'Занятие-01.md §6.2; §3.2.4; сверка 31.12.2026',
        modelNote: 'Учебная модель; формулировки кейсов — по официальным RCA/сводкам и отчёту 31.12.2026. Первичный PIR Microsoft 365 публично не опубликован (публичная сводка вторична); $5,4 млрд — оценка Parametrix для Fortune 500, а не убыток CrowdStrike.',
        mount: mountIncident
      }
    ]
  });
})();
