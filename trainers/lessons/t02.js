/* Тренажёры занятия 2 «Жизненный цикл, обратная связь, Scrum и Kanban».
 * Классический скрипт: без сети, без eval, без внешних зависимостей.
 * Числа моделей — учебные экспертные оценки из отчёта, не статистика. */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  /* =====================================================================
   *  МОДЕЛЬ «Контур обратной связи» (t02-loop)
   * ===================================================================== */
  /* MODEL-START t02-loop */
  var LOOP_BUDGET = 22;
  var LOOP_CADENCES = [1, 2, 4, 8];
  var LOOP_DEFECTS = [
    { code: 'D1', name: '«Результаты квиза»: преподаватель ждёт последнюю попытку, студент — лучшую', where: 'Требования', prices: { T: 0.5, I: 1, R: 3, P: 8 }, critical: true },
    { code: 'D2', name: 'Не определено поведение при двух вкладках и переполнении localStorage — черновик теряется', where: 'Требования', prices: { T: 0.5, I: 1, R: 2, P: 4 }, critical: false },
    { code: 'D3', name: 'correctIndex и правильный ответ видны в исходнике страницы до ответа', where: 'Дизайн/код', prices: { T: 0.5, I: 1, R: 2, P: 3 }, critical: false },
    { code: 'D4', name: 'Парсер делит --- внутри fenced-блока кода → в презентации лишний слайд', where: 'Код', prices: { T: 0.5, I: 0.5, R: 2, P: 6 }, critical: false },
    { code: 'D5', name: 'Офлайн-режим file:// ломается: внешний шрифт/скрипт или абсолютный путь', where: 'Код/сборка', prices: { T: 1, I: 1, R: 2, P: 5 }, critical: true },
    { code: 'D6', name: 'XSS при публикации пользовательского Markdown/HTML', where: 'Интеграция', prices: { T: 1, I: 1, R: 4, P: 20 }, critical: true },
    { code: 'D7', name: 'AI-генератор квизов выдаёт вопрос без ответа в конспекте или неверный correctIndex', where: 'AI-функция', prices: { T: 1, I: 1, R: 3, P: 6 }, critical: false },
    { code: 'D8', name: '300 студентов одновременно: публикация/открытие падает или таймаутит', where: 'Нагрузка', prices: { T: 1, I: 2, R: 3, P: 10 }, critical: true }
  ];
  var LOOP_CONTROLS = [
    { code: 'K1', name: 'Ранняя проверка требований и AC до кода', cost: 1.0, catches: { D1: 'T', D2: 'T' }, catchesText: 'D1 (T), D2 (T)' },
    { code: 'K2', name: 'DoD с доказательствами + unit-тесты и линтер в CI на каждый коммит', cost: 1.5, catches: { D2: 'I', D4: 'I' }, catchesText: 'D4 (I), D2 (I)' },
    { code: 'K3', name: 'E2E-прогон «собрать → открыть без сети → пройти квиз» + релизный чек-лист', cost: 1.5, catches: { D5: 'R' }, catchesText: 'D5 (R)' },
    { code: 'K4', name: 'Security-ревью + XSS-тест публикации', cost: 1.0, catches: { D3: 'I', D6: 'I' }, catchesText: 'D6 (I), D3 (I)' },
    { code: 'K5', name: 'Валидатор квиза + ручная выборка 20 квизов + evals', cost: 1.5, catches: { D7: 'R' }, catchesText: 'D7 (R)' },
    { code: 'K6', name: 'Нагрузочный smoke на 300 одновременных пользователей', cost: 1.0, catches: { D8: 'R' }, catchesText: 'D8 (R)' },
    { code: 'K7', name: 'Пилот на 2 преподавателях + canary 10% + быстрый откат', cost: 0.5, catches: {}, catchesText: 'D1, D7, D8 — если иначе ушли бы в прод (стадия R + 1 ч.-д.)' }
  ];
  var LOOP_PRESETS = [
    { code: 'A', title: '8 нед.; K2, K3, K6 — unit/CI, e2e и нагрузка в конце', cadence: 8, controls: ['K2', 'K3', 'K6'] },
    { code: 'B', title: '2 нед.; K1, K2, K3, K4, K6 — без проверки AI и без пилота', cadence: 2, controls: ['K1', 'K2', 'K3', 'K4', 'K6'] },
    { code: 'C', title: '2 нед.; K1–K7 — полный контур', cadence: 2, controls: ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7'] },
    { code: 'C2', title: '2 нед.; K1–K5, K7 — без нагрузочного теста, но с пилотом/canary', cadence: 2, controls: ['K1', 'K2', 'K3', 'K4', 'K5', 'K7'] },
    { code: 'D', title: '1 нед.; только K1, K2 — требования и unit/CI', cadence: 1, controls: ['K1', 'K2'] },
    { code: 'E', title: '2 нед.; всё, кроме K1 — нет ранней проверки требований', cadence: 2, controls: ['K2', 'K3', 'K4', 'K5', 'K6', 'K7'] },
    { code: 'F', title: '8 нед.; K1–K7 — водопад с полным набором практик', cadence: 8, controls: ['K1', 'K2', 'K3', 'K4', 'K5', 'K6', 'K7'] }
  ];
  var LOOP_STAGE_LABELS = { T: 'Требования (T)', I: 'Итерация (I)', R: 'Перед релизом (R)', P: 'Прод (P)', PILOT: 'Пилот/canary' };

  function loopRound(n) { return Math.round(n * 100) / 100; }
  function loopFmt(n) { return String(n).replace('.', ','); }
  function loopControlByCode(code) {
    for (var i = 0; i < LOOP_CONTROLS.length; i++) if (LOOP_CONTROLS[i].code === code) return LOOP_CONTROLS[i];
    return null;
  }
  function loopDefectByCode(code) {
    for (var i = 0; i < LOOP_DEFECTS.length; i++) if (LOOP_DEFECTS[i].code === code) return LOOP_DEFECTS[i];
    return null;
  }

  function loopEvaluate(cadence, selected, scopeAI) {
    var aiIn = scopeAI !== false;
    var sel = [];
    LOOP_CONTROLS.forEach(function (k) { if (selected.indexOf(k.code) !== -1) sel.push(k); });
    var hasK7 = sel.some(function (k) { return k.code === 'K7'; });
    var controlCost = 0;
    sel.forEach(function (k) { controlCost += k.cost; });
    controlCost = loopRound(controlCost);
    var order = { T: 0, I: 1, R: 2 };
    var rows = [];
    LOOP_DEFECTS.forEach(function (d) {
      if (!aiIn && d.code === 'D7') return;
      var best = null, bestBy = [], downgraded = false;
      sel.forEach(function (k) {
        var s = k.catches[d.code];
        if (!s) return;
        if (cadence === 8 && s === 'I') { s = 'R'; downgraded = true; }
        if (best === null || order[s] < order[best]) { best = s; bestBy = [k.code]; }
        else if (s === best) bestBy.push(k.code);
      });
      var stage, cost, caughtBy = bestBy.slice(), escaped = false, reason;
      if (best !== null) {
        stage = best;
        cost = d.prices[best];
        if (stage === 'T') reason = 'ловится до кода на требованиях: ' + caughtBy.join(', ');
        else if (stage === 'I') reason = 'ловится в итерации: ' + caughtBy.join(', ');
        else reason = 'ловится перед релизом: ' + caughtBy.join(', ') + (downgraded ? ' (стадия I при ритме 8 недель переходит в R)' : '');
      } else if (hasK7 && (d.code === 'D1' || d.code === 'D7' || d.code === 'D8')) {
        stage = 'PILOT';
        cost = d.prices.R + 1;
        caughtBy = ['K7'];
        reason = 'до релиза не пойман; K7 ловит на пилоте/canary: цена R ' + loopFmt(d.prices.R) + ' + 1 = ' + loopFmt(cost) + ' ч.-д.';
      } else {
        stage = 'P';
        cost = d.prices.P;
        caughtBy = [];
        escaped = true;
        reason = 'до релиза не пойман → уходит в прод по цене P';
      }
      rows.push({ code: d.code, name: d.name, where: d.where, critical: d.critical, stage: stage, cost: loopRound(cost), caughtBy: caughtBy, escaped: escaped, reason: reason, prices: d.prices });
    });
    var rework = 0;
    rows.forEach(function (r) { rework += r.cost; });
    rework = loopRound(rework);
    var total = loopRound(controlCost + rework);
    var escaped = [], escapedCritical = [], escapedNonCritical = [], pilot = [];
    rows.forEach(function (r) {
      if (r.stage === 'PILOT') pilot.push(r.code);
      if (r.escaped) {
        escaped.push(r.code);
        if (r.critical) escapedCritical.push(r.code); else escapedNonCritical.push(r.code);
      }
    });
    var unused = [];
    sel.forEach(function (k) {
      if (k.code === 'K7') { if (!pilot.length) unused.push(k.code); return; }
      var used = rows.some(function (r) { return r.caughtBy.indexOf(k.code) !== -1; });
      if (!used) unused.push(k.code);
    });
    var aiEscaped = escaped.indexOf('D7') !== -1;
    var checks = {
      budget: {
        ok: total <= LOOP_BUDGET + 1e-9,
        label: 'Итог ≤ 22 ч.-д.',
        fact: 'контроль ' + loopFmt(controlCost) + ' + переделки ' + loopFmt(rework) + ' = ' + loopFmt(total) + ' ч.-д.' + (total > LOOP_BUDGET ? ' (перерасход ' + loopFmt(loopRound(total - LOOP_BUDGET)) + ')' : '')
      },
      critical: {
        ok: escapedCritical.length === 0,
        label: 'Ни один критический дефект (D1, D5, D6, D8) не ушёл в прод',
        fact: escapedCritical.length ? 'в проде: ' + escapedCritical.join(', ') : 'критические дефекты пойманы до релиза'
      },
      ai: aiIn ? {
        ok: !aiEscaped,
        label: 'D7 (AI-генератор) не ушёл в прод',
        fact: aiEscaped ? 'D7 в проде' : 'D7 пойман до релиза'
      } : null,
      tte: {
        ok: cadence <= 2,
        label: 'TTE ≤ 2 недель',
        fact: 'TTE = ' + cadence + ' нед.' + (cadence > 2 ? ' — первое доказательство позже 2-й недели' : '')
      }
    };
    var pass = checks.budget.ok && checks.critical.ok && checks.tte.ok && (!checks.ai || checks.ai.ok);
    return {
      cadence: cadence, controls: selected.slice(), scopeAI: aiIn, controlCost: controlCost, rework: rework,
      total: total, tte: cadence, rows: rows, escaped: escaped, escapedCritical: escapedCritical,
      escapedNonCritical: escapedNonCritical, pilot: pilot, unused: unused, budget: LOOP_BUDGET, checks: checks, pass: pass
    };
  }

  function loopAdvice(res) {
    var out = [];
    if (!res.checks.tte.ok) out.push('TTE = ' + res.tte + ' нед. больше порога 2 нед.: первое доказательство приходит слишком поздно. Сократите длительность итерации до 1 или 2 недель.');
    if (res.escapedCritical.length) out.push('В прод ушли критические дефекты: ' + res.escapedCritical.join(', ') + '. Найдите практики, которые ловят их до релиза' + (res.cadence === 8 ? '; при ритме 8 недель стадии «в итерации» нет — всё, что ловится в I, переносится в R.' : '.'));
    if (res.checks.ai && !res.checks.ai.ok) out.push('D7 (AI-генератор квизов) ушёл в прод: его ловит валидатор квиза с ручной выборкой и evals на релизной стадии или пилот/canary с доплатой 1 ч.-д. к релизной цене.');
    if (res.escapedNonCritical.length) out.push('Некритические дефекты ' + res.escapedNonCritical.join(', ') + ' тоже ушли в прод и оплачены по цене P: они не нарушают формальные ограничения сами по себе, но входят в переделки.');
    if (!res.checks.budget.ok) out.push('Бюджет превышен на ' + loopFmt(loopRound(res.total - res.budget)) + ' ч.-д.: проверьте, какие выбранные практики дублируют друг друга по стадии.');
    if (res.unused.length) out.push('При текущем наборе не дают вклада (не ловят ни одного дефекта первыми): ' + res.unused.join(', ') + '.');
    if (res.pilot.length) out.push('На пилоте/canary пойманы: ' + res.pilot.join(', ') + ' — эти дефекты дошли до реальных преподавателей; каждый стоил +1 ч.-д. к релизной цене (остаточный риск).');
    if (res.pass) out.push('Конфигурация допустима. Проверьте, какие доказательства и на какой неделе получены и чем вы платите за выбранный запас.');
    return out;
  }

  function loopValidConfigs(scopeAI) {
    var aiIn = scopeAI !== false;
    var codes = LOOP_CONTROLS.map(function (k) { return k.code; });
    var out = [];
    LOOP_CADENCES.forEach(function (cad) {
      for (var mask = 0; mask < (1 << codes.length); mask++) {
        var sel = [];
        for (var i = 0; i < codes.length; i++) if (mask & (1 << i)) sel.push(codes[i]);
        var r = loopEvaluate(cad, sel, aiIn);
        if (r.pass) out.push({ cadence: cad, controls: sel, total: r.total });
      }
    });
    return out;
  }

  function loopFamilies(scopeAI) {
    var valid = loopValidConfigs(scopeAI);
    var seen = {}, list = [];
    valid.forEach(function (v) {
      var key = v.controls.join(',');
      if (!seen[key]) { seen[key] = { controls: v.controls, min: v.total, cadences: [v.cadence] }; list.push(seen[key]); }
      else { if (v.total < seen[key].min) seen[key].min = v.total; if (seen[key].cadences.indexOf(v.cadence) === -1) seen[key].cadences.push(v.cadence); }
    });
    return list;
  }
  /* MODEL-END t02-loop */

  /* =====================================================================
   *  МОДЕЛЬ «Очередь качества» (t02-queue)
   * ===================================================================== */
  /* MODEL-START t02-queue */
  var QUEUE_TICK = 0.25;
  var QUEUE_TICKS = 40;
  var QUEUE_DEVS = 2;
  var QUEUE_TASKS = [
    { id: 'T1', name: 'Парсер quiz-блока (JSON + fenced)', dev: 2.0, test: 0.5, fragile: false },
    { id: 'T2', name: 'Экспорт презентации в PDF', dev: 3.0, test: 1.0, fragile: false },
    { id: 'T3', name: 'Черновик в localStorage (две вкладки, переполнение)', dev: 1.0, test: 1.0, fragile: true },
    { id: 'T4', name: 'Тёмная тема', dev: 1.0, test: 0.5, fragile: false },
    { id: 'T5', name: 'Страница «О проекте»', dev: 0.5, test: 0.25, fragile: false },
    { id: 'T6', name: 'Исправление XSS в рендере Markdown', dev: 2.0, test: 1.5, fragile: true }
  ];
  var QUEUE_LIMITS = [
    { key: '2', limit: 2, label: '2' },
    { key: '3', limit: 3, label: '3' },
    { key: '4', limit: 4, label: '4' },
    { key: 'inf', limit: null, label: 'без лимита (∞)' }
  ];
  var QUEUE_LIMIT_COMMENTS = {
    '2': 'Тестировщик не перегружен, цикл короткий; разработчики иногда ждут.',
    '3': 'Допустимый компромисс.',
    '4': 'Очередь к тестировщику выросла: хрупкая T3 пострадала.',
    'inf': 'Throughput тот же, цикл длиннее, дефект в релизе.'
  };
  var QUEUE_PREDICTIONS = [
    { key: 'a', text: '6 из 6 задач, дефекта в релизе не будет' },
    { key: 'b', text: '6 из 6 задач, хотя бы один дефект уйдёт в релиз' },
    { key: 'c', text: 'Меньше 6 задач: команда не успеет' }
  ];
  var QUEUE_DOD_ITEMS = [
    'Код прошёл независимое ревью (approve не от автора).',
    'Тесты (unit/линтер) зелёные в CI; для статической страницы допустимо письменно зафиксированное исключение.',
    'Критерии приёмки подтверждены отчётом (по каждому пункту — результат).',
    'Для изменений, влияющих на показ/сборку, проверен офлайн-режим file://.',
    'Документация/README обновлены, если изменилось поведение.'
  ];
  var QUEUE_GATES = {
    T1: {
      canon: 'done', basic: true,
      evidence: [
        'Ревью: approve от второго разработчика (не автора).',
        'CI: 8 unit-тестов зелёные, линтер без замечаний.',
        'AC 4/4 подтверждены отчётом: по каждому пункту — результат.',
        'Собрано и открыто без сети (file://), квиз проходится.',
        'README обновлён: описано правило --- внутри fenced-кода.'
      ],
      why: 'Все пять пунктов DoD подтверждены доказательствами: независимое ревью, зелёный CI, AC 4/4, офлайн-режим, README.'
    },
    T3: {
      canon: 'return', basic: true,
      evidence: [
        'Ревью: approve от второго разработчика.',
        'CI: 5 unit-тестов зелёные.',
        'AC 3/3 отмечены, но проверялось только в Chrome с одной вкладкой; сценарий двух вкладок и переполнения localStorage не проверялся.',
        'Офлайн-проверка не приложена (изменение влияет на показ/сборку).',
        'README обновлён.'
      ],
      why: 'Не подтверждены проверка в целевом режиме и на границах (две вкладки, переполнение localStorage, офлайн). Это тот же класс, что D2: зелёные unit-тесты не заменяют проверку сценария из AC и целевого окружения.'
    },
    T4: {
      canon: 'done', basic: true,
      evidence: [
        'Ревью: approve другого разработчика (не автора).',
        'CI: 6 тестов зелёные, линтер прошёл.',
        'AC 2/2 подтверждены, приложены скриншоты светлой и тёмной темы.',
        'Офлайн-режим file:// проверен.',
        'README обновлён: как включить тему.'
      ],
      why: 'Все пять пунктов DoD подтверждены доказательствами.'
    },
    T6: {
      canon: 'return', basic: true,
      evidence: [
        'Ревью: self-approve — автор сам нажал approve.',
        'CI: зелёный (3 теста).',
        'AC: в карточке задачи не сформулированы.',
        'Негативный/XSS-тест не приложен.',
        'README не обновлён.'
      ],
      why: 'Ревью не независимое (автор не может approve сам), нет AC и проверки негативного/XSS-сценария, README не обновлён.'
    },
    T5: {
      canon: 'return', basic: false,
      evidence: [
        'Ревью: approve от другого разработчика.',
        'CI: unit-тестов нет — страница статическая, линтер прошёл; исключение для статических страниц обсуждалось на дейли, но письменно не зафиксировано.',
        'AC 1/1 подтверждён.',
        'Офлайн-режим file:// проверен.',
        'README не менялся — поведение не менялось.'
      ],
      why: 'DoD допускает исключение для статической страницы (п. 2), но только письменно зафиксированное. Устной договорённости недостаточно: вернуть и зафиксировать исключение — после этого задача соответствует DoD.'
    },
    T2: {
      canon: 'return', basic: false,
      evidence: [
        'Ревью: approve от другого разработчика.',
        'CI: 3 unit-теста зелёные.',
        'AC 3/4: пункт «кириллица в имени файла» не проверен, заведён дефект.',
        'Офлайн-режим проверен.',
        'README не обновлён, хотя поведение экспорта изменилось.'
      ],
      why: 'AC подтверждены не полностью (3 из 4) и README не обновлён — вернуть. Альтернатива: явное решение PO о переносе пункта AC с записью в досье даёт «готово с остаточным риском», но по умолчанию — вернуть.'
    }
  };
  var QUEUE_GATE_ORDER = ['T1', 'T3', 'T4', 'T6', 'T5', 'T2'];
  var QUEUE_Q1 = {
    text: 'Почему WIP-лимит 2 не уменьшил число сделанных задач (6 из 6), но считается полезнее «без лимита»?',
    options: [
      { key: 'a', text: 'Лимит 2 ускоряет разработчиков, поэтому они делают больше задач.' },
      { key: 'b', text: 'Throughput ограничен пропускной способностью тестировщика и запасом 10 дней: лимит сократил очередь, средний cycle time (2,21 против 2,83 дн.) и предотвратил дефект хрупкой T3.' },
      { key: 'c', text: 'Лимит 2 запрещает тестировщику брать задачи, пока разработчики не закончат все задачи.' }
    ],
    correct: 'b',
    why: {
      a: 'Throughput тот же — 6 из 6 при любом лимите: разработчики не делают больше задач от одного ограничения WIP.',
      c: 'Правило другое: тестировщик берёт первую задачу из очереди, как только освобождается; лимит ограничивает число начатых, но не завершённых задач.'
    },
    correctWhy: 'Throughput ограничен пропускной способностью тестировщика и запасом 10 дней; лимит сократил очередь, cycle time и предотвратил дефект T3.'
  };
  var QUEUE_Q2 = {
    text: 'Какой пункт DoD не подтверждён у T3?',
    options: [
      { key: 'a', text: 'Независимое ревью (approve не от автора).' },
      { key: 'b', text: 'Тесты и линтер в CI зелёные.' },
      { key: 'c', text: 'Проверка в целевом режиме и на границах: две вкладки, переполнение localStorage, офлайн.' },
      { key: 'd', text: 'README обновлён при изменении поведения.' }
    ],
    correct: 'c',
    why: {
      a: 'Ревью у T3 есть: approve от второго разработчика.',
      b: 'CI у T3 зелёный: 5 unit-тестов.',
      d: 'README у T3 обновлён.'
    },
    correctWhy: 'У T3 не подтверждены проверка в целевом режиме и на границах (две вкладки, переполнение localStorage, офлайн).'
  };
  var QUEUE_SELF_CHECKS = [
    'Правка измерима и проверяема: понятно, какое доказательство её подтверждает.',
    'Правка не дублирует AC конкретной задачи, а меняет общую планку или поток.',
    'Указано, какое доказательство или метрика появятся после правки.'
  ];

  function qRound(n) { return Math.round(n * 100) / 100; }
  /* Округление среднего до сотых «к чётному» (как round(x, 2) в Python из отчёта):
   * 15,75 / 6 = 2,625 → 2,62, чтобы совпадать с эталонной таблицей. */
  function qRoundAvg(n) {
    var scaled = n * 100;
    var floor = Math.floor(scaled);
    if (Math.abs(scaled - floor - 0.5) < 1e-9) return (floor % 2 === 0 ? floor : floor + 1) / 100;
    return Math.round(scaled) / 100;
  }
  function qRound4(n) { return Math.round(n * 10000) / 10000; }
  function qFmt(n) { return String(n).replace('.', ','); }
  function queueLimitByKey(key) {
    for (var i = 0; i < QUEUE_LIMITS.length; i++) if (QUEUE_LIMITS[i].key === key) return QUEUE_LIMITS[i];
    return null;
  }
  function queueSimByKey(key) {
    var l = queueLimitByKey(key);
    if (!l) return null;
    return queueSimulate(l.limit);
  }
  function queueTaskById(id) {
    for (var i = 0; i < QUEUE_TASKS.length; i++) if (QUEUE_TASKS[i].id === id) return QUEUE_TASKS[i];
    return null;
  }

  /* Детерминированная симуляция: шаг 0,25 дня, 40 шагов, 2 разработчика, 1 тестировщик.
   * Порядок внутри шага: тестировщик берёт задачу → разработчики берут задачи → шаг работы. */
  function queueSimulate(limit) {
    var tasks = {}, order = [];
    QUEUE_TASKS.forEach(function (t) {
      tasks[t.id] = { id: t.id, name: t.name, dev: t.dev, test: t.test, fragile: t.fragile, state: 'backlog', devLeft: t.dev, testLeft: t.test, start: null, done: null };
      order.push(t.id);
    });
    var escaped = [], busyDevs = [], testerTask = null, log = [];
    for (var tick = 1; tick <= QUEUE_TICKS; tick++) {
      var day = qRound((tick - 1) * QUEUE_TICK + QUEUE_TICK);
      if (testerTask === null) {
        var waiting = [];
        for (var w = 0; w < order.length; w++) if (tasks[order[w]].state === 'test_wait') waiting.push(order[w]);
        if (waiting.length) {
          var k = waiting[0], qlen = waiting.length;
          tasks[k].state = 'test';
          testerTask = k;
          var takeEvent = { tick: tick, day: day, type: 'qa_take', task: k, queue: qlen, escape: false };
          log.push(takeEvent);
          if (tasks[k].fragile && qlen > 2) {
            escaped.push({ task: k, day: day, queue: qlen });
            takeEvent.escape = true;
          }
        }
      }
      var started = 0;
      for (var s = 0; s < order.length; s++) {
        var st = tasks[order[s]].state;
        if (st === 'dev' || st === 'test_wait' || st === 'test') started += 1;
      }
      while (busyDevs.length < QUEUE_DEVS) {
        var nxt = null;
        for (var i = 0; i < order.length; i++) if (tasks[order[i]].state === 'backlog') { nxt = order[i]; break; }
        if (nxt === null) break;
        if (limit !== null && started >= limit) break;
        tasks[nxt].state = 'dev';
        if (tasks[nxt].start === null) tasks[nxt].start = tick;
        busyDevs.push(nxt);
        started += 1;
        log.push({ tick: tick, day: day, type: 'dev_start', task: nxt, wip: started });
      }
      var devBusy = busyDevs.slice();
      for (var b = 0; b < devBusy.length; b++) {
        var dk = devBusy[b];
        tasks[dk].devLeft = qRound4(tasks[dk].devLeft - QUEUE_TICK);
        if (tasks[dk].devLeft <= 1e-9) {
          tasks[dk].state = 'test_wait';
          busyDevs.splice(busyDevs.indexOf(dk), 1);
          log.push({ tick: tick, day: day, type: 'dev_done', task: dk });
        }
      }
      if (testerTask !== null) {
        var tk = testerTask;
        tasks[tk].testLeft = qRound4(tasks[tk].testLeft - QUEUE_TICK);
        if (tasks[tk].testLeft <= 1e-9) {
          tasks[tk].state = 'done';
          tasks[tk].done = tick;
          testerTask = null;
          log.push({ tick: tick, day: day, type: 'qa_done', task: tk });
        }
      }
    }
    var cycle = {}, doneList = [], unfinished = [], taskRows = [];
    order.forEach(function (id) {
      var t = tasks[id];
      if (t.state === 'done') {
        doneList.push(id);
        cycle[id] = qRound((t.done - t.start) * QUEUE_TICK);
      } else {
        unfinished.push({ id: id, state: t.state });
      }
      taskRows.push({
        id: t.id, name: t.name, dev: t.dev, test: t.test, fragile: t.fragile, state: t.state,
        startDay: t.start === null ? null : qRound(t.start * QUEUE_TICK),
        doneDay: t.done === null ? null : qRound(t.done * QUEUE_TICK),
        cycle: cycle[id] === undefined ? null : cycle[id]
      });
    });
    var totalCycle = 0;
    doneList.forEach(function (id) { totalCycle += cycle[id]; });
    var avgCycle = doneList.length ? qRoundAvg(totalCycle / doneList.length) : null;
    return {
      limit: limit, done: doneList.length, doneList: doneList, throughput: doneList.length,
      avgCycle: avgCycle, cycle: cycle, escaped: escaped, unfinished: unfinished,
      tasks: taskRows, log: log, ticks: QUEUE_TICKS
    };
  }
  /* MODEL-END t02-queue */

  /* =====================================================================
   *  t02-loop — тренажёр «Контур обратной связи»
   * ===================================================================== */
  function mountLoop(root, api) {
    var h = api.h;
    var CSS = [
      '.t02-loop{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0;max-width:100%;overflow-wrap:anywhere}',
      '.t02-loop *{box-sizing:border-box}',
      '.t02-loop h2,.t02-loop h3,.t02-loop h4{margin:0;line-height:1.25}',
      '.t02-loop p{margin:.35em 0}',
      '.t02-loop .t02-loop-panel{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;padding:14px}',
      '.t02-loop .t02-loop-results{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0}',
      '.t02-loop details,.t02-loop summary{min-width:0;max-width:100%;overflow-wrap:anywhere}',
      '.t02-loop details[open] > *{min-width:0;max-width:100%}',
      '.t02-loop .t02-loop-badge{display:inline-block;padding:2px 8px;border:1px solid rgba(120,135,160,.45);border-radius:999px;font-size:.8em;font-weight:600;line-height:1.35;white-space:normal}',
      '.t02-loop .t02-loop-badge.ok{border-color:rgba(46,125,50,.6);background:rgba(46,125,50,.12)}',
      '.t02-loop .t02-loop-badge.warn{border-color:rgba(176,120,0,.6);background:rgba(200,140,0,.14)}',
      '.t02-loop .t02-loop-badge.gap{border-color:rgba(198,40,40,.55);background:rgba(198,40,40,.12)}',
      '.t02-loop .t02-loop-levelbar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center}',
      '.t02-loop .t02-loop-levelopt{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(120,135,160,.35);border-radius:8px;cursor:pointer;flex:1 1 220px;min-width:0}',
      '.t02-loop .t02-loop-levelopt input{margin-top:.25em;flex:0 0 auto}',
      '.t02-loop .t02-loop-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:8px}',
      '.t02-loop .t02-loop-opts1{grid-template-columns:1fr}',
      '.t02-loop .t02-loop-opt{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(120,135,160,.32);border-radius:8px;cursor:pointer;min-width:0}',
      '.t02-loop .t02-loop-opt input{margin-top:.25em;flex:0 0 auto}',
      '.t02-loop fieldset{border:0;margin:0;padding:0;min-width:0}',
      '.t02-loop legend{font-weight:700;padding:0;margin:0 0 6px}',
      '.t02-loop .t02-loop-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.t02-loop .t02-loop-list{margin:.2em 0;padding-left:1.2em}',
      '.t02-loop .t02-loop-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px}',
      '.t02-loop .t02-loop-metric{display:grid;gap:2px;padding:8px 10px;border:1px solid rgba(120,135,160,.32);border-radius:8px;min-width:0}',
      '.t02-loop .t02-loop-metric strong{font-size:1.25em;line-height:1.2}',
      '.t02-loop .t02-loop-metric.ok{border-color:rgba(46,125,50,.55)}',
      '.t02-loop .t02-loop-metric.gap{border-color:rgba(198,40,40,.55)}',
      '.t02-loop .t02-loop-weeks{display:grid;grid-template-columns:repeat(auto-fit,minmax(84px,1fr));gap:6px}',
      '.t02-loop .t02-loop-week{display:grid;gap:2px;padding:6px 8px;border:1px solid rgba(120,135,160,.3);border-radius:8px;font-size:.85em;min-width:0}',
      '.t02-loop .t02-loop-week.ok{border-color:rgba(46,125,50,.6);background:rgba(46,125,50,.1)}',
      '.t02-loop .t02-loop-week.gap{border-color:rgba(198,40,40,.55);background:rgba(198,40,40,.1)}',
      '.t02-loop .t02-loop-scroll{width:100%;min-width:0;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}',
      '.t02-loop table.t02-loop-table{width:100%;border-collapse:collapse;font-size:.92em}',
      '.t02-loop table.t02-loop-table th,.t02-loop table.t02-loop-table td{padding:6px 8px;border-bottom:1px solid rgba(120,135,160,.28);text-align:left;vertical-align:top}',
      '.t02-loop tr.t02-loop-esc td,.t02-loop tr.t02-loop-esc th{background:rgba(198,40,40,.08)}',
      '.t02-loop .t02-loop-card{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0;padding:12px;border:1px solid rgba(120,135,160,.4);border-radius:10px}',
      '.t02-loop .t02-loop-formmsg{min-height:0}',
      '.t02-loop .t02-loop-formmsg:not(:empty){padding:8px 10px;border:1px solid rgba(198,40,40,.55);background:rgba(198,40,40,.1);border-radius:8px}',
      '.t02-loop .t02-loop-formmsg:focus{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t02-loop textarea{width:100%;max-width:100%}',
      '.t02-loop .t02-loop-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
      '.t02-loop h3:focus,.t02-loop h2:focus{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t02-loop input:focus-visible,.t02-loop button:focus-visible,.t02-loop textarea:focus-visible,.t02-loop summary:focus-visible{outline:2px solid #1f6feb;outline-offset:2px}',
      '@media (max-width:520px){.t02-loop .t02-loop-panel,.t02-loop .t02-loop-card{padding:10px}}',
      '@media (prefers-reduced-motion:reduce){.t02-loop *{transition:none!important;animation:none!important}}'
    ].join('\n');

    var styleEl = h('style', null, CSS);
    var wrap = h('div', { class: 't02-loop' });
    var live = h('div', { class: 't02-loop-sr', role: 'status', 'aria-live': 'polite' });
    root.appendChild(styleEl);
    root.appendChild(wrap);
    root.appendChild(live);

    function say(text) { live.textContent = text || ''; }
    function isAdv() { return state.level === 'advanced'; }
    function L() { return state.levels[state.level]; }
    function save() { api.saveState(state); }
    function focusEl(id) {
      var el = wrap.querySelector('#' + id);
      if (el) { try { el.focus({ preventScroll: false }); } catch (e) { try { el.focus(); } catch (e2) { /* без фокуса */ } } }
    }

    function blankLoopLevel() {
      return { cadence: 8, controls: [], scopeAI: true, result: null, runs: 0, firstRun: null, conclusion: '', selfCheck: [false, false, false, false], completed: false };
    }
    function blankState() { return { v: 1, level: 'basic', levels: { basic: blankLoopLevel(), advanced: blankLoopLevel() } }; }

    function normalize(raw) {
      var base = blankState();
      if (!raw || typeof raw !== 'object' || raw.v !== 1 || !raw.levels) return base;
      base.level = raw.level === 'advanced' ? 'advanced' : 'basic';
      ['basic', 'advanced'].forEach(function (lv) {
        var src = raw.levels[lv];
        if (!src || typeof src !== 'object') return;
        var dst = base.levels[lv];
        if (LOOP_CADENCES.indexOf(Number(src.cadence)) !== -1) dst.cadence = Number(src.cadence);
        if (Array.isArray(src.controls)) {
          dst.controls = [];
          src.controls.forEach(function (c) { if (loopControlByCode(c) && dst.controls.indexOf(c) === -1) dst.controls.push(c); });
          dst.controls.sort();
        }
        dst.scopeAI = src.scopeAI !== false;
        dst.runs = Math.max(0, Number(src.runs) || 0);
        dst.firstRun = (src.firstRun && typeof src.firstRun === 'object' && Array.isArray(src.firstRun.controls)) ? src.firstRun : null;
        dst.result = (src.result && typeof src.result === 'object' && src.result.checks && Array.isArray(src.result.rows) && Array.isArray(src.result.controls) && typeof src.result.total === 'number') ? src.result : null;
        if (typeof src.conclusion === 'string') dst.conclusion = src.conclusion.slice(0, 1200);
        if (Array.isArray(src.selfCheck)) dst.selfCheck = [!!src.selfCheck[0], !!src.selfCheck[1], !!src.selfCheck[2], !!src.selfCheck[3]];
        dst.completed = !!src.completed && !!dst.result && !!dst.result.pass;
      });
      if (base.level === 'basic') base.levels.basic.scopeAI = true;
      return base;
    }

    var state = normalize(api.loadState(blankState()));
    var resultHost = null, spentEl = null, scopeNoteEl = null;

    var LOOP_SELF_CHECKS = [
      'Названы 2–3 конкретных риска или дефекта из таблицы (D1–D8), а не лозунг «Agile лучше».',
      'Указано, какие практики что ловят и на какой стадии (T / I / R / P / пилот).',
      'Признана цена выбора и остаточный риск (что ушло на пилот или чего не проверяем).',
      'Нет ложных утверждений («водопад всегда плох», «Scrum гарантирует качество»).'
    ];

    function spentText() {
      var lvl = L(), sum = 0;
      lvl.controls.forEach(function (c) { var k = loopControlByCode(c); if (k) sum += k.cost; });
      return 'Занято на контроль: ' + loopFmt(loopRound(sum)) + ' ч.-д. из 22 (переделки добавятся после прогона).';
    }
    function scopeText() {
      return isAdv()
        ? (L().scopeAI ? 'Сейчас: AI-генератор в MVP, D7 в модели.' : 'Сейчас: AI-генератор вне MVP, D7 исключён из модели.')
        : 'Базовый уровень: AI-генератор в MVP, D7 в модели.';
    }
    function updateSpent() { if (spentEl) spentEl.textContent = spentText(); }
    function resultMatches(lvl) {
      var r = lvl.result;
      if (!r) return false;
      var scope = isAdv() ? lvl.scopeAI : true;
      if (r.cadence !== lvl.cadence || !!r.scopeAI !== scope) return false;
      return r.controls.slice().sort().join(',') === lvl.controls.slice().sort().join(',');
    }
    function validCount(size) { return loopValidConfigs(size).length; }

    function levelBar() {
      var lv = state.level;
      function option(value, title, note) {
        var id = 't02-loop-lv-' + value;
        return h('label', { class: 't02-loop-levelopt', for: id },
          h('input', {
            type: 'radio', id: id, name: 't02-loop-level', value: value, checked: lv === value,
            onchange: function () {
              if (state.level === value) return;
              state.level = value;
              save();
              api.setResult('', 'info');
              say(value === 'advanced' ? 'Уровень: усложнённый.' : 'Уровень: базовый.');
              render({ focusId: 't02-loop-lv-' + value });
            }
          }),
          h('span', null, h('strong', null, title), h('br'), h('span', { class: 'small muted' }, note)));
      }
      return h('div', { class: 'panel t02-loop-panel t02-loop-levelbar', role: 'group', 'aria-label': 'Уровень сложности' },
        h('span', null, h('strong', null, 'Уровень:')),
        option('basic', 'Базовый', 'AI-генератор в MVP; обоснование — 2 предложения'),
        option('advanced', 'Усложнённый', 'можно вывести AI-генератор за скоуп MVP — «правильный» контур меняется'));
    }

    function briefPanel() {
      var defRows = LOOP_DEFECTS.map(function (d) {
        return h('tr', null,
          h('th', { scope: 'row' }, d.code + (d.critical ? ' · критический' : '')),
          h('td', null, d.where),
          h('td', null, d.name),
          h('td', null, loopFmt(d.prices.T)), h('td', null, loopFmt(d.prices.I)), h('td', null, loopFmt(d.prices.R)), h('td', null, loopFmt(d.prices.P)),
          h('td', null, d.critical ? h('span', { class: 't02-loop-badge gap' }, 'да') : 'нет'));
      });
      var ctlRows = LOOP_CONTROLS.map(function (k) {
        return h('tr', null,
          h('th', { scope: 'row' }, k.code),
          h('td', null, k.name),
          h('td', null, loopFmt(k.cost)),
          h('td', null, k.catchesText));
      });
      return h('section', { class: 'panel t02-loop-panel' },
        h('h2', { id: 't02-loop-title', tabindex: '-1' }, 'Контур обратной связи'),
        h('p', null, h('strong', null, 'Продукт: '), 'konspekt-app — редактор «Конспект → HTML-презентация»: черновик data/draft.json, результат output/presentation.html, лимит HTTP-запроса 5 МБ, один черновик в localStorage (на GitHub Pages), квизы в JSON (question, options, correctIndex, explanation), автотесты unit/API/E2E/smoke/visual; собранная презентация открывается по file:// без сети.'),
        h('p', null, h('strong', null, 'Проект «Режим класса»: '), 'преподаватель публикует курс по ссылке, студенты проходят квизы, преподаватель видит сводку результатов; AI-генератор квизов из конспекта входит в MVP. Команда: 2 разработчика + 1 тестировщик, дизайнер 30%, срок — 8 недель до семестра. Бюджет переделок — 22 ч.-д.'),
        h('p', { class: 'small muted' }, 'Числа в модели — учебные экспертные оценки, а не статистика. Модель детерминирована: одинаковый выбор всегда даёт одинаковый итог.'),
        h('details', { class: 't02-loop-card' },
          h('summary', null, 'Правила и цены: 8 дефектов, 7 практик, 4 стадии'),
          h('p', { class: 'small' }, h('strong', null, 'Цена дефекта, ч.-д., по стадиям: T — требования, I — итерация, R — перед релизом, P — после релиза (прод).')),
          h('div', { class: 'table-scroll t02-loop-scroll', tabindex: '0', role: 'region', 'aria-label': 'Дефекты и цены по стадиям' },
            h('table', { class: 'dossier-table t02-loop-table' },
              h('caption', null, '8 дефектов проекта «Режим класса»'),
              h('thead', null, h('tr', null,
                h('th', { scope: 'col' }, 'Код'), h('th', { scope: 'col' }, 'Где возникает'), h('th', { scope: 'col' }, 'Дефект'),
                h('th', { scope: 'col' }, 'T'), h('th', { scope: 'col' }, 'I'), h('th', { scope: 'col' }, 'R'), h('th', { scope: 'col' }, 'P'), h('th', { scope: 'col' }, 'Критический'))),
              h('tbody', null, defRows))),
          h('div', { class: 'table-scroll t02-loop-scroll', tabindex: '0', role: 'region', 'aria-label': 'Практики, цены и что ловят' },
            h('table', { class: 'dossier-table t02-loop-table' },
              h('caption', null, '7 практик: цена на весь проект и что ловят'),
              h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Код'), h('th', { scope: 'col' }, 'Практика'), h('th', { scope: 'col' }, 'Цена, ч.-д.'), h('th', { scope: 'col' }, 'Что ловит'))),
              h('tbody', null, ctlRows))),
          h('ul', { class: 't02-loop-list small' },
            h('li', null, 'Стадии идут T → I → R → P. При ритме 8 недель стадии I нет: всё, что ловится «в итерации», ловится только перед релизом по цене R.'),
            h('li', null, 'Для каждого дефекта берётся самая ранняя стадия, на которой его ловит хотя бы одна включённая практика.'),
            h('li', null, 'Если дефект не пойман до релиза, включён K7 и это D1, D7 или D8 — он ловится на пилоте/canary по цене R + 1 ч.-д.; иначе дефект уходит в прод по цене P.'),
            h('li', null, 'TTE (время до первого доказательства) = длина выбранной итерации: при 8 неделях первое доказательство приходит на 8-й неделе.'),
            h('li', null, 'Итог = стоимость практик + сумма цен исправления. D7 участвует в модели, только если AI-генератор входит в MVP.')
          )
        )
      );
    }

    function constraintsPanel() {
      return h('section', { class: 'panel t02-loop-panel', 'aria-labelledby': 't02-loop-cons-title' },
        h('h3', { id: 't02-loop-cons-title' }, 'Ограничения выбора (все четыре обязательны)'),
        h('ul', { class: 't02-loop-list' },
          h('li', null, h('strong', null, 'Бюджет: '), 'итог (контроль + переделки) ≤ 22 ч.-д.'),
          h('li', null, h('strong', null, 'Критические дефекты: '), 'ни один из D1, D5, D6, D8 не уходит в прод.'),
          h('li', null, h('strong', null, 'AI-функция: '), 'D7 не уходит в прод (если AI-генератор входит в MVP).'),
          h('li', null, h('strong', null, 'Скорость обратной связи: '), 'TTE ≤ 2 недель — первое доказательство не позже 2-й недели.'))
      );
    }

    function onCadence(n) {
      var lvl = L();
      if (lvl.cadence === n) return;
      lvl.cadence = n; lvl.result = null; save();
      clearResultHost();
      api.setResult('', 'info');
    }
    function onControl(code, checked) {
      var lvl = L();
      lvl.controls = lvl.controls.filter(function (c) { return c !== code; });
      if (checked) lvl.controls.push(code);
      lvl.controls.sort();
      lvl.result = null; save();
      updateSpent();
      clearResultHost();
      api.setResult('', 'info');
    }
    function onScope(checked) {
      var lvl = L();
      lvl.scopeAI = !checked; lvl.result = null; save();
      if (scopeNoteEl) scopeNoteEl.textContent = scopeText();
      updateSpent();
      clearResultHost();
      api.setResult('', 'info');
    }

    function formPanel() {
      var lvl = L(), adv = isAdv();
      var cadOpts = LOOP_CADENCES.map(function (n) {
        var id = 't02-loop-cad-' + n;
        return h('label', { class: 't02-loop-opt', for: id },
          h('input', { type: 'radio', id: id, name: 't02-loop-cadence', value: String(n), checked: lvl.cadence === n, onchange: function () { onCadence(n); } }),
          h('span', null, h('strong', null, n + ' нед. '), h('span', { class: 'small muted' },
            n === 1 ? 'TTE 1 нед.; частые церемонии в цене не учтены' :
            n === 2 ? 'TTE 2 нед. — в пределах порога' :
            n === 4 ? 'TTE 4 нед. — позже порога' : 'один проход, стадии I нет')));
      });
      var ctlOpts = LOOP_CONTROLS.map(function (k) {
        var id = 't02-loop-ctl-' + k.code;
        return h('label', { class: 't02-loop-opt', for: id },
          h('input', { type: 'checkbox', id: id, name: 't02-loop-ctl', value: k.code, checked: lvl.controls.indexOf(k.code) !== -1, onchange: function (event) { onControl(k.code, event.target.checked); } }),
          h('span', null,
            h('strong', null, k.code + '. ' + k.name), ' ',
            h('span', { class: 't02-loop-badge' }, loopFmt(k.cost) + ' ч.-д.'),
            h('span', { class: 'small muted', style: { display: 'block' } }, 'Ловит: ' + k.catchesText)));
      });
      spentEl = h('p', { class: 'small', id: 't02-loop-spent', role: 'status', 'aria-live': 'polite' }, spentText());
      scopeNoteEl = h('span', { class: 'small muted', id: 't02-loop-scopenote' }, scopeText());
      var scopeNode = adv ? h('div', { class: 't02-loop-actions' },
        h('label', { class: 't02-loop-opt', for: 't02-loop-scope', style: { flex: '1 1 320px' } },
          h('input', { type: 'checkbox', id: 't02-loop-scope', checked: !lvl.scopeAI, onchange: function (event) { onScope(event.target.checked); } }),
          h('span', null, h('strong', null, 'AI-генератор квизов вне MVP'), ' — D7 исключён из модели; остальные условия и бюджет 22 ч.-д. те же.')),
        scopeNoteEl) : null;
      return h('section', { class: 'panel t02-loop-panel' },
        h('h3', null, 'Пульт: ритм и практики'),
        h('fieldset', null, h('legend', null, '1. Ритм: длина итерации (TTE = ритм)'), h('div', { class: 't02-loop-opts' }, cadOpts)),
        h('fieldset', null, h('legend', null, '2. Практики (стоимость — на весь проект)'), h('div', { class: 't02-loop-opts t02-loop-opts1' }, ctlOpts)),
        scopeNode,
        spentEl,
        h('div', { class: 't02-loop-actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: runLoop }, 'Запустить 8 недель'),
          h('span', { class: 'small muted' }, 'Бюджет 22 ч.-д. считается по итогу: контроль + переделки.')),
        h('div', { id: 't02-loop-runmsg', class: 't02-loop-formmsg', role: 'alert' })
      );
    }

    function runLoop() {
      var lvl = L();
      var scopeAI = isAdv() ? lvl.scopeAI : true;
      var res = loopEvaluate(lvl.cadence, lvl.controls.slice(), scopeAI);
      lvl.runs += 1;
      if (!lvl.firstRun) {
        lvl.firstRun = { cadence: res.cadence, controls: res.controls.slice(), scopeAI: res.scopeAI, total: res.total, tte: res.tte, escaped: res.escaped.slice(), pass: res.pass };
      }
      lvl.result = res;
      save();
      renderResult();
      var fails = 0;
      ['budget', 'critical', 'ai', 'tte'].forEach(function (k) { if (res.checks[k] && !res.checks[k].ok) fails += 1; });
      if (res.pass) {
        api.setResult('Конфигурация допустима: все ограничения выполнены. Итог ' + loopFmt(res.total) + ' ч.-д., TTE ' + res.tte + ' нед.', 'ok');
        say('Конфигурация допустима.');
      } else {
        api.setResult('Конфигурация недопустима: нарушено ограничений — ' + fails + '. Итог ' + loopFmt(res.total) + ' ч.-д., в прод ушли: ' + (res.escaped.length ? res.escaped.join(', ') : 'никто') + '.', 'error');
        say('Конфигурация недопустима, смотрите разбор.');
      }
      focusEl('t02-loop-result-title');
    }

    function clearResultHost() {
      if (!resultHost) return;
      clearNode(resultHost);
      resultHost.appendChild(h('p', { class: 'small muted' }, 'Выбор изменён — нажмите «Запустить 8 недель», чтобы пересчитать последствия.'));
      var msg = wrap.querySelector('#t02-loop-runmsg');
      if (msg) msg.textContent = '';
    }

    function metric(label, value, tone) {
      return h('div', { class: 't02-loop-metric' + (tone ? ' ' + tone : '') },
        h('span', { class: 'small muted' }, label),
        h('strong', null, value));
    }

    function renderResult() {
      if (!resultHost) return;
      clearNode(resultHost);
      var lvl = L();
      var res = lvl.result;
      if (!res) {
        resultHost.appendChild(h('p', { class: 'small muted' }, 'Результат появится здесь после запуска: срок до первого доказательства, переделки, дефекты в проде и проверка ограничений.'));
        return;
      }
      var fails = 0;
      ['budget', 'critical', 'ai', 'tte'].forEach(function (k) { if (res.checks[k] && !res.checks[k].ok) fails += 1; });
      var verdict = res.pass
        ? h('div', { class: 'ok-box', role: 'status', 'aria-live': 'polite' },
            h('p', null, h('strong', null, 'Конфигурация допустима. '), 'Все ограничения выполнены: итог ' + loopFmt(res.total) + ' ≤ 22 ч.-д., ' + (res.scopeAI ? 'критические дефекты и D7 пойманы' : 'критические дефекты пойманы (D7 вне скоупа)') + ' до релиза, TTE ' + res.tte + ' нед. ≤ 2.'))
        : h('div', { class: 'error-box', role: 'status', 'aria-live': 'polite' },
            h('p', null, h('strong', null, 'Конфигурация недопустима. '), 'Нарушено ограничений: ' + fails + '. Смотрите таблицу ограничений и разбор дефектов ниже.'));

      var metrics = h('div', { class: 't02-loop-metrics' },
        metric('TTE, до первого доказательства', res.tte + ' нед.', res.checks.tte.ok ? 'ok' : 'gap'),
        metric('Контроль', loopFmt(res.controlCost) + ' ч.-д.', ''),
        metric('Переделки', loopFmt(res.rework) + ' ч.-д.', ''),
        metric('Итог из 22 ч.-д.', loopFmt(res.total) + ' ч.-д.', res.checks.budget.ok ? 'ok' : 'gap'));

      var consRows = [];
      ['budget', 'critical', 'ai', 'tte'].forEach(function (k) {
        var c = res.checks[k];
        if (!c) return;
        consRows.push(h('tr', null,
          h('th', { scope: 'row' }, c.label),
          h('td', null, h('span', { class: 't02-loop-badge ' + (c.ok ? 'ok' : 'gap') }, c.ok ? '✓ выполнено' : '✗ нарушено')),
          h('td', null, c.fact)));
      });
      var consTable = h('div', { class: 'table-scroll t02-loop-scroll', tabindex: '0', role: 'region', 'aria-label': 'Проверка ограничений' },
        h('table', { class: 'dossier-table t02-loop-table' },
          h('caption', null, 'Ограничения выбора: факт по текущей конфигурации'),
          h('thead', null, h('tr', null, h('th', { scope: 'col' }, 'Ограничение'), h('th', { scope: 'col' }, 'Статус'), h('th', { scope: 'col' }, 'Факт'))),
          h('tbody', null, consRows)));

      var weeks = [];
      for (var w = 1; w <= 8; w++) {
        var isTte = w === res.tte;
        weeks.push(h('div', { class: 't02-loop-week' + (isTte ? (res.checks.tte.ok ? ' ok' : ' gap') : '') },
          h('strong', null, 'Нед. ' + w),
          isTte ? h('span', { class: 'small' }, res.checks.tte.ok ? 'первое доказательство' : 'первое доказательство (поздно)') : null));
      }

      var defRows = res.rows.map(function (r) {
        var badgeClass = r.escaped ? 'gap' : (r.stage === 'PILOT' ? 'warn' : 'ok');
        var badgeText = r.escaped ? 'Прод (P) — ушёл в прод' : (r.stage === 'PILOT' ? 'Пилот/canary — остаточный риск' : LOOP_STAGE_LABELS[r.stage]);
        return h('tr', { class: r.escaped ? 't02-loop-esc' : '' },
          h('th', { scope: 'row' }, r.code + (r.critical ? ' · критический' : '')),
          h('td', null, r.name, h('div', { class: 'small muted' }, r.where)),
          h('td', null, h('span', { class: 't02-loop-badge ' + badgeClass }, badgeText)),
          h('td', null, loopFmt(r.cost)),
          h('td', { class: 'small' }, r.reason));
      });
      var defTable = h('div', { class: 'table-scroll t02-loop-scroll', tabindex: '0', role: 'region', 'aria-label': 'Разбор дефектов: где пойман и почему' },
        h('table', { class: 'dossier-table t02-loop-table' },
          h('caption', null, 'Каждый дефект: стадия, цена и почему так'),
          h('thead', null, h('tr', null,
            h('th', { scope: 'col' }, 'Дефект'), h('th', { scope: 'col' }, 'Название'), h('th', { scope: 'col' }, 'Где пойман'),
            h('th', { scope: 'col' }, 'Цена, ч.-д.'), h('th', { scope: 'col' }, 'Почему так'))),
          h('tbody', null, defRows)));

      var advice = loopAdvice(res);
      var adviceBox = h('div', { class: res.pass ? 'ok-box' : 'warn-box' },
        h('p', null, h('strong', null, res.pass ? 'Что проверить в допустимой конфигурации' : 'Что можно улучшить (подсказки, не готовый ответ)')),
        h('ul', null, advice.map(function (a) { return h('li', null, a); })));

      resultHost.appendChild(h('section', { class: 'panel t02-loop-panel' },
        h('h3', { id: 't02-loop-result-title', tabindex: '-1' }, 'Результат прогона: ритм ' + res.cadence + ' нед. · ' + (res.controls.length ? res.controls.join(', ') : 'практик не выбрано') + (res.scopeAI ? '' : ' · AI-генератор вне MVP')),
        verdict,
        metrics,
        consTable,
        h('div', { class: 't02-loop-weeks', role: 'group', 'aria-label': 'Таймлайн 8 недель: когда появляется первое доказательство' }, weeks)
      ));
      resultHost.appendChild(h('section', { class: 'panel t02-loop-panel' },
        h('h3', null, 'Разбор по дефектам'),
        defTable,
        adviceBox
      ));

      if (res.pass && resultMatches(lvl)) resultHost.appendChild(justifyPanel(res));

      if (!res.pass) {
        resultHost.appendChild(h('div', { class: 't02-loop-actions' },
          h('span', { class: 'small muted' }, 'Измените ритм или практики в пульте выше и запустите снова — число попыток не ограничено.')));
      }
    }

    function justifyPanel(res) {
      var lvl = L();
      var checks = LOOP_SELF_CHECKS.map(function (label, i) {
        var id = 't02-loop-check-' + i;
        return h('label', { class: 't02-loop-opt', for: id },
          h('input', { type: 'checkbox', id: id, checked: lvl.selfCheck[i], onchange: function (event) { var l2 = L(); l2.selfCheck[i] = event.target.checked; save(); } }),
          h('span', null, label));
      });
      return h('section', { class: 'panel t02-loop-panel' },
        h('h3', { id: 't02-loop-justify-title', tabindex: '-1' }, 'Обоснование выбора и запись в досье'),
        h('p', { class: 'small muted' }, 'Опишите 2–3 предложениями: какие риски закрыты, чем вы платите и какой остаточный риск остался. Свободный текст не оценивается по ключевым словам — проверьте себя по чек-листу, преподаватель оценит по рубрике.'),
        h('form', { class: 't02-loop-card', onsubmit: function (event) { event.preventDefault(); completeLoop(); } },
          h('label', { for: 't02-loop-justification' }, h('strong', null, 'Обоснование (2–3 предложения, не менее 60 символов)')),
          h('textarea', {
            id: 't02-loop-justification', rows: '3', maxlength: '1000',
            placeholder: 'Мы закрыли…, потому что…; платим…; остаточный риск…',
            oninput: function (event) { var l2 = L(); l2.conclusion = event.target.value; save(); }
          }, lvl.conclusion),
          h('fieldset', null, h('legend', null, 'Самопроверка обоснования'), h('div', { class: 't02-loop-opts t02-loop-opts1' }, checks)),
          h('div', { id: 't02-loop-justify-error', class: 't02-loop-formmsg', role: 'alert', tabindex: '-1' }),
          h('div', { class: 't02-loop-actions' },
            h('button', { type: 'submit', class: 'btn primary' }, 'Записать результат в досье'),
            h('span', { class: 'small muted' }, 'После проверки ядро покажет форму ограничения и решения.'))
        ));
    }

    function completeLoop() {
      var lvl = L();
      var res = lvl.result;
      var errEl = wrap.querySelector('#t02-loop-justify-error');
      function fail(msg, sel) {
        if (errEl) errEl.textContent = msg;
        api.setResult(msg, 'error');
        say(msg);
        focusEl(sel || 't02-loop-justify-error');
      }
      if (!res || !res.pass || !resultMatches(lvl)) { fail('Сначала получите допустимую конфигурацию: запустите прогон и добейтесь выполнения всех четырёх ограничений.'); return; }
      if (lvl.conclusion.trim().length < 60) { fail('Обоснование слишком короткое: напишите 2–3 предложения (не менее 60 символов): какие риски закрыты, чем платим, что осталось.', 't02-loop-justification'); return; }
      if (!(lvl.selfCheck[0] && lvl.selfCheck[1] && lvl.selfCheck[2] && lvl.selfCheck[3])) { fail('Отметьте все четыре пункта самопроверки обоснования.', 't02-loop-check-0'); return; }
      var conclusion = lvl.conclusion.trim().slice(0, 1000);
      var scopeAI = isAdv() ? lvl.scopeAI : true;
      var observed = 'Ритм ' + res.cadence + ' нед.; практики: ' + (res.controls.length ? res.controls.join(', ') : 'нет') + '; контроль ' + loopFmt(res.controlCost) + ' + переделки ' + loopFmt(res.rework) + ' = ' + loopFmt(res.total) + ' ч.-д. (бюджет 22); TTE ' + res.tte + ' нед.; в прод не ушло: ' + (res.escaped.length ? 'нет, ушли ' + res.escaped.join(', ') : 'ничего') + '; на пилоте: ' + (res.pilot.length ? res.pilot.join(', ') : 'никого') + '; скоуп: ' + (scopeAI ? 'AI-генератор в MVP (D7 в модели)' : 'AI-генератор вне MVP (D7 исключён)') + '; попыток прогона: ' + lvl.runs + '. Обоснование: «' + conclusion + '»';
      lvl.completed = true;
      save();
      api.complete({
        summary: 'Контур обратной связи: допустимая конфигурация собрана и обоснована',
        detail: 'Ритм ' + res.cadence + ' нед. · ' + (res.controls.length ? res.controls.join(', ') : 'без практик') + ' · итог ' + loopFmt(res.total) + ' ч.-д. · TTE ' + res.tte + ' нед. · попыток: ' + lvl.runs + '.',
        entry: {
          type: 'process',
          method: 'process-design',
          requirementOrRisk: {
            text: 'Контур обратной связи под профиль риска konspekt-app / «Режим класса»: ритм, практики, доказательства и остаточный риск',
            refs: ['Занятие-02.md §6.1 (учебная модель «Контур обратной связи»)', 'DORA: скорость и стабильность не разменная монета']
          },
          expected: 'Контур укладывается в 22 ч.-д., ловит все критические дефекты (D1, D5, D6, D8) и D7 до релиза и даёт первое доказательство не позже 2-й недели.',
          observed: observed,
          conditions: { version: 'konspekt-app commit d0c0212', env: 'offline trainer; учебная модель 8 недель, 8 дефектов, 7 практик; цены — экспертные допущения, не статистика' },
          status: 'passed',
          decision: 'no_decision',
          limitation: 'Учебная модель: цены дефектов и практик — экспертные допущения, а не статистика; накладные расходы частых церемоний при ритме 1 неделя и вариативность не учтены. Допустимая конфигурация не гарантирует отсутствие дефектов вне списка D1–D8.',
          links: ['Занятие-02.md §6.1', 'konspekt-app/README.md'],
          justification: conclusion
        },
        autoChecks: {
          level: state.level, cadence: res.cadence, controls: res.controls.slice(), scopeAI: scopeAI,
          controlCost: res.controlCost, rework: res.rework, total: res.total, tte: res.tte,
          escaped: res.escaped.slice(), pilot: res.pilot.slice(), pass: res.pass, runs: lvl.runs,
          firstRun: lvl.firstRun, selfCheck: lvl.selfCheck.slice(), justificationLength: conclusion.length,
          validBaseCount: validCount(true), validNoAICount: validCount(false)
        }
      });
      api.setResult('Тренажёр пройден: запись досье сформирована. Проверьте ограничение и решение в панели ниже и нажмите «Записать в досье».', 'ok');
      say('Тренажёр пройден.');
      render({ focusId: 't02-loop-done-title' });
    }

    function debriefPanel() {
      var rows = LOOP_PRESETS.map(function (p) {
        var r = loopEvaluate(p.cadence, p.controls, true);
        return h('tr', null,
          h('th', { scope: 'row' }, p.code + '. ' + p.title),
          h('td', null, p.cadence + ' нед.'),
          h('td', null, r.controls.join(', ')),
          h('td', null, loopFmt(r.controlCost)),
          h('td', null, loopFmt(r.rework)),
          h('td', null, h('strong', null, loopFmt(r.total))),
          h('td', null, r.escaped.length ? r.escaped.join(', ') : '—'),
          h('td', null, h('span', { class: 't02-loop-badge ' + (r.pass ? 'ok' : 'gap') }, r.pass ? 'проходит' : 'не проходит')));
      });
      var famBase = loopFamilies(true);
      var famNoAI = loopFamilies(false);
      var validBase = loopValidConfigs(true);
      var cheapest = null;
      validBase.forEach(function (v) { if (!cheapest || v.total < cheapest.total) cheapest = v; });
      return h('details', { class: 'panel t02-loop-panel' },
        h('summary', null, 'Эталонные конфигурации и дебрифинг (откройте после первой попытки)'),
        h('div', { class: 'table-scroll t02-loop-scroll', tabindex: '0', role: 'region', 'aria-label': 'Эталонные конфигурации' },
          h('table', { class: 'dossier-table t02-loop-table' },
            h('caption', null, 'Эталонные исходы модели (AI-генератор в MVP)'),
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'Конфигурация'), h('th', { scope: 'col' }, 'Ритм'), h('th', { scope: 'col' }, 'Практики'),
              h('th', { scope: 'col' }, 'Контроль'), h('th', { scope: 'col' }, 'Переделки'), h('th', { scope: 'col' }, 'Итого'),
              h('th', { scope: 'col' }, 'Ушло в прод'), h('th', { scope: 'col' }, 'Ограничения'))),
            h('tbody', null, rows))),
        h('p', { class: 'small' }, 'Допустимых конфигураций в базовой модели: ' + validBase.length + ' (' + famBase.length + ' наборов практик × ритм 1 или 2 нед.). Самый дешёвый проходной вариант: ' + (cheapest ? cheapest.controls.join(', ') + ' — ' + loopFmt(cheapest.total) + ' ч.-д. при ритме ' + cheapest.cadence + ' нед.' : '—') + '.'),
        h('p', { class: 'small' }, 'Если AI-генератор вне MVP (D7 исключён): допустимых конфигураций ' + validCount(false) + ' (' + famNoAI.length + ' наборов практик), минимальная достаточная конфигурация — K1, K2, K3, K4, K6 за 14,5 ч.-д. при ритме 1 или 2 нед.: валидатор квизов K5 больше не нужен, а пилот K7 может заменить нагрузочный smoke.'),
        h('p', { class: 'small muted' }, 'Водопад с полным набором практик (F) ловит всё, но стоит 25 ч.-д. и даёт первое доказательство на 8-й неделе; 1-недельные итерации без инженерных практик (D) дают 48 ч.-д. и 5 дефектов в проде. Название модели — вывод, а не отправная точка.')
      );
    }

    function donePanel() {
      var lvl = L(), res = lvl.result;
      return h('section', { class: 'panel t02-loop-panel' },
        h('h2', { id: 't02-loop-done-title', tabindex: '-1' }, 'Уровень пройден: запись сформирована'),
        h('div', { class: 'ok-box', role: 'status' },
          h('p', null, h('strong', null, 'Допустимая конфигурация: '), 'ритм ' + res.cadence + ' нед.; ' + (res.controls.length ? res.controls.join(', ') : 'без практик') + '; контроль ' + loopFmt(res.controlCost) + ' + переделки ' + loopFmt(res.rework) + ' = ' + loopFmt(res.total) + ' ч.-д.; TTE ' + res.tte + ' нед.; в прод не ушло ничего' + (res.pilot.length ? '; на пилоте пойманы ' + res.pilot.join(', ') : '') + '.'),
          h('p', { class: 'small' }, 'Уровень: ' + (isAdv() ? 'усложнённый' : 'базовый') + ' · скоуп: ' + (res.scopeAI ? 'AI-генератор в MVP' : 'AI-генератор вне MVP') + ' · попыток прогона: ' + lvl.runs + ' · первая конфигурация: ' + (lvl.firstRun ? 'ритм ' + lvl.firstRun.cadence + ' нед., ' + (lvl.firstRun.controls.length ? lvl.firstRun.controls.join(', ') : 'без практик') + ', итог ' + loopFmt(lvl.firstRun.total) + ' ч.-д.' : '—') + '.')),
        h('div', { class: 'warn-box' }, h('p', null, 'Запись уже передана ядру. В панели «Результат принят» ниже проверьте ограничение и решение и нажмите «Записать в досье». Кнопка «Сбросить тренажёр» вверху очистит состояние, но не удалит уже сохранённые записи.')),
        h('div', { class: 't02-loop-actions' },
          h('button', { type: 'button', class: 'btn', onclick: resetLevel }, 'Начать уровень заново'),
          !isAdv() ? h('button', {
            type: 'button', class: 'btn',
            onclick: function () { state.level = 'advanced'; save(); api.setResult('', 'info'); say('Уровень: усложнённый.'); render({ focusId: 't02-loop-lv-advanced' }); }
          }, 'Перейти на усложнённый уровень') : null)
      );
    }

    function resetLevel() {
      state.levels[state.level] = blankLoopLevel();
      if (state.level === 'basic') state.levels.basic.scopeAI = true;
      save();
      api.setResult('', 'info');
      say('Уровень начат заново.');
      render({ focusId: 't02-loop-title' });
    }

    function render(opts) {
      opts = opts || {};
      clearNode(wrap);
      wrap.appendChild(levelBar());
      var lvl = L();
      if (lvl.completed) {
        wrap.appendChild(donePanel());
        if (opts.focusId) focusEl(opts.focusId);
        return;
      }
      wrap.appendChild(briefPanel());
      wrap.appendChild(constraintsPanel());
      wrap.appendChild(formPanel());
      resultHost = h('div', { class: 't02-loop-results' });
      wrap.appendChild(resultHost);
      renderResult();
      wrap.appendChild(debriefPanel());
      if (opts.focusId) focusEl(opts.focusId);
    }

    render();
  }

  /* =====================================================================
   *  t02-queue — тренажёр «Очередь качества»
   * ===================================================================== */
  function mountQueue(root, api) {
    var h = api.h;
    var CSS = [
      '.t02-queue{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;min-width:0;max-width:100%;overflow-wrap:anywhere}',
      '.t02-queue *{box-sizing:border-box}',
      '.t02-queue h2,.t02-queue h3,.t02-queue h4{margin:0;line-height:1.25}',
      '.t02-queue p{margin:.35em 0}',
      '.t02-queue .t02-queue-panel{display:grid;grid-template-columns:minmax(0,1fr);gap:10px;min-width:0;padding:14px}',
      '.t02-queue details,.t02-queue summary{min-width:0;max-width:100%;overflow-wrap:anywhere}',
      '.t02-queue details[open] > *{min-width:0;max-width:100%}',
      '.t02-queue .t02-queue-badge{display:inline-block;padding:2px 8px;border:1px solid rgba(120,135,160,.45);border-radius:999px;font-size:.8em;font-weight:600;line-height:1.35;white-space:normal}',
      '.t02-queue .t02-queue-badge.ok{border-color:rgba(46,125,50,.6);background:rgba(46,125,50,.12)}',
      '.t02-queue .t02-queue-badge.warn{border-color:rgba(176,120,0,.6);background:rgba(200,140,0,.14)}',
      '.t02-queue .t02-queue-badge.gap{border-color:rgba(198,40,40,.55);background:rgba(198,40,40,.12)}',
      '.t02-queue .t02-queue-levelbar{display:flex;flex-wrap:wrap;gap:10px 14px;align-items:center}',
      '.t02-queue .t02-queue-levelopt{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(120,135,160,.35);border-radius:8px;cursor:pointer;flex:1 1 220px;min-width:0}',
      '.t02-queue .t02-queue-levelopt input{margin-top:.25em;flex:0 0 auto}',
      '.t02-queue .t02-queue-opts{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,230px),1fr));gap:8px}',
      '.t02-queue .t02-queue-opts1{grid-template-columns:1fr}',
      '.t02-queue .t02-queue-opt{display:flex;gap:8px;align-items:flex-start;padding:8px 10px;border:1px solid rgba(120,135,160,.32);border-radius:8px;cursor:pointer;min-width:0}',
      '.t02-queue .t02-queue-opt input{margin-top:.25em;flex:0 0 auto}',
      '.t02-queue .t02-queue-opt.t02-queue-disabled{opacity:.6;cursor:default}',
      '.t02-queue fieldset{border:0;margin:0;padding:0;min-width:0}',
      '.t02-queue legend{font-weight:700;padding:0;margin:0 0 6px}',
      '.t02-queue .t02-queue-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center}',
      '.t02-queue .t02-queue-metrics{display:grid;grid-template-columns:repeat(auto-fit,minmax(min(100%,150px),1fr));gap:8px}',
      '.t02-queue .t02-queue-metric{display:grid;gap:2px;padding:8px 10px;border:1px solid rgba(120,135,160,.32);border-radius:8px;min-width:0}',
      '.t02-queue .t02-queue-metric strong{font-size:1.25em;line-height:1.2}',
      '.t02-queue .t02-queue-metric.ok{border-color:rgba(46,125,50,.55)}',
      '.t02-queue .t02-queue-metric.gap{border-color:rgba(198,40,40,.55)}',
      '.t02-queue .t02-queue-scroll{width:100%;min-width:0;max-width:100%;overflow-x:auto;-webkit-overflow-scrolling:touch}',
      '.t02-queue table.t02-queue-table{width:100%;border-collapse:collapse;font-size:.92em}',
      '.t02-queue table.t02-queue-table th,.t02-queue table.t02-queue-table td{padding:6px 8px;border-bottom:1px solid rgba(120,135,160,.28);text-align:left;vertical-align:top}',
      '.t02-queue tr.t02-queue-current td,.t02-queue tr.t02-queue-current th{background:rgba(46,125,50,.1)}',
      '.t02-queue tr.t02-queue-esc td,.t02-queue tr.t02-queue-esc th{background:rgba(198,40,40,.08)}',
      '.t02-queue .t02-queue-card{display:grid;grid-template-columns:minmax(0,1fr);gap:8px;min-width:0;padding:12px;border:1px solid rgba(120,135,160,.4);border-radius:10px}',
      '.t02-queue .t02-queue-evidence{margin:.2em 0;padding-left:1.2em}',
      '.t02-queue .t02-queue-fb{margin:0;min-width:0}',
      '.t02-queue .t02-queue-fb:focus,.t02-queue h2:focus,.t02-queue h3:focus{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t02-queue .t02-queue-formmsg{min-height:0}',
      '.t02-queue .t02-queue-formmsg:not(:empty){padding:8px 10px;border:1px solid rgba(198,40,40,.55);background:rgba(198,40,40,.1);border-radius:8px}',
      '.t02-queue .t02-queue-formmsg:focus{outline:2px solid #1f6feb;outline-offset:2px}',
      '.t02-queue textarea{width:100%;max-width:100%}',
      '.t02-queue .t02-queue-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}',
      '.t02-queue input:focus-visible,.t02-queue button:focus-visible,.t02-queue textarea:focus-visible,.t02-queue summary:focus-visible{outline:2px solid #1f6feb;outline-offset:2px}',
      '@media (max-width:520px){.t02-queue .t02-queue-panel,.t02-queue .t02-queue-card{padding:10px}}',
      '@media (prefers-reduced-motion:reduce){.t02-queue *{transition:none!important;animation:none!important}}'
    ].join('\n');

    var styleEl = h('style', null, CSS);
    var wrap = h('div', { class: 't02-queue' });
    var live = h('div', { class: 't02-queue-sr', role: 'status', 'aria-live': 'polite' });
    root.appendChild(styleEl);
    root.appendChild(wrap);
    root.appendChild(live);

    function say(text) { live.textContent = text || ''; }
    function isAdv() { return state.level === 'advanced'; }
    function L() { return state.levels[state.level]; }
    function save() { api.saveState(state); }
    function focusEl(id) {
      var el = wrap.querySelector('#' + id);
      if (el) { try { el.focus({ preventScroll: false }); } catch (e) { try { el.focus(); } catch (e2) { /* без фокуса */ } } }
    }

    function blankQueueLevel() {
      return { prediction: '', limit: '', resultLimit: null, runs: [], gates: {}, q1: '', q2: '', qPassed: false, qFirstTry: null, qTries: 0, dodEdit: '', checks: [false, false, false], completed: false };
    }
    function blankState() { return { v: 1, level: 'basic', levels: { basic: blankQueueLevel(), advanced: blankQueueLevel() } }; }

    function normalize(raw) {
      var base = blankState();
      if (!raw || typeof raw !== 'object' || raw.v !== 1 || !raw.levels) return base;
      base.level = raw.level === 'advanced' ? 'advanced' : 'basic';
      ['basic', 'advanced'].forEach(function (lv) {
        var src = raw.levels[lv];
        if (!src || typeof src !== 'object') return;
        var dst = base.levels[lv];
        if (typeof src.prediction === 'string' && ['a', 'b', 'c'].indexOf(src.prediction) !== -1) dst.prediction = src.prediction;
        if (typeof src.limit === 'string' && queueLimitByKey(src.limit)) dst.limit = src.limit;
        if (typeof src.resultLimit === 'string' && queueLimitByKey(src.resultLimit)) dst.resultLimit = src.resultLimit;
        if (Array.isArray(src.runs)) {
          dst.runs = [];
          src.runs.forEach(function (k) { if (queueLimitByKey(k) && dst.runs.indexOf(k) === -1) dst.runs.push(k); });
        }
        if (src.gates && typeof src.gates === 'object') {
          Object.keys(QUEUE_GATES).forEach(function (id) {
            var g = src.gates[id];
            if (!g || typeof g !== 'object') return;
            dst.gates[id] = {
              first: (g.first === 'done' || g.first === 'return') ? g.first : null,
              firstOk: typeof g.firstOk === 'boolean' ? g.firstOk : null,
              attempts: Math.max(0, Number(g.attempts) || 0),
              resolved: !!g.resolved
            };
          });
        }
        if (['a', 'b', 'c', 'd'].indexOf(src.q1) !== -1) dst.q1 = src.q1;
        if (['a', 'b', 'c', 'd'].indexOf(src.q2) !== -1) dst.q2 = src.q2;
        dst.qPassed = !!src.qPassed;
        dst.qFirstTry = typeof src.qFirstTry === 'boolean' ? src.qFirstTry : null;
        dst.qTries = Math.max(0, Number(src.qTries) || 0);
        if (typeof src.dodEdit === 'string') dst.dodEdit = src.dodEdit.slice(0, 800);
        if (Array.isArray(src.checks)) dst.checks = [!!src.checks[0], !!src.checks[1], !!src.checks[2]];
        dst.completed = !!src.completed && !!dst.resultLimit;
      });
      return base;
    }

    var state = normalize(api.loadState(blankState()));

    function activeGateIds() {
      var list = [];
      QUEUE_GATE_ORDER.forEach(function (id) { if (isAdv() || QUEUE_GATES[id].basic) list.push(id); });
      return list;
    }
    function getGate(lvl, id) {
      if (!lvl.gates[id]) lvl.gates[id] = { first: null, firstOk: null, attempts: 0, resolved: false };
      return lvl.gates[id];
    }
    function gateStats() {
      var lvl = L();
      var ids = activeGateIds();
      var score = 0, resolved = 0, falseReady = 0, falseReturn = 0;
      ids.forEach(function (id) {
        var r = getGate(lvl, id);
        if (r.firstOk === true) score += 1;
        if (r.resolved) resolved += 1;
        if (r.first && r.firstOk === false) {
          if (r.first === 'done') falseReady += 1; else falseReturn += 1;
        }
      });
      return { ids: ids, score: score, max: ids.length, threshold: Math.ceil(ids.length * 0.75), resolved: resolved, all: resolved === ids.length, falseReady: falseReady, falseReturn: falseReturn };
    }
    function simOfLimitKey(key) {
      var sim = queueSimByKey(key);
      if (!sim) return null;
      return sim;
    }
    function runGate() {
      var lvl = L();
      var good = false, bad = false;
      lvl.runs.forEach(function (k) {
        var sim = simOfLimitKey(k);
        if (!sim) return;
        if (sim.escaped.length === 0 && (k === '2' || k === '3')) good = true;
        if (sim.escaped.length > 0) bad = true;
      });
      var current = lvl.resultLimit ? simOfLimitKey(lvl.resultLimit) : null;
      var currentGood = !!(current && current.escaped.length === 0 && (lvl.resultLimit === '2' || lvl.resultLimit === '3'));
      return { good: good, bad: bad, currentGood: currentGood, ok: good && bad && currentGood, current: current };
    }
    function gateHint(rg) {
      if (!rg.good && !rg.bad) return 'Чтобы открыть ворота DoD, сделайте два прогона: с дефектом (лимит 4 или без лимита) и без дефекта (лимит 2 или 3); последний прогон должен быть без дефектов.';
      if (!rg.good) return 'Нужен прогон без дефектов: выберите WIP-лимит 2 или 3 и запустите 10 дней.';
      if (!rg.bad) return 'Сравните с лимитом 4 или «без лимита»: там хрупкая T3 уходит в релиз с дефектом.';
      return 'Хороший и проблемный прогоны уже есть; теперь запустите снова лимит 2 или 3 — текущим результатом должен быть прогон без дефектов.';
    }
    function limitLabel(key) {
      var l = queueLimitByKey(key);
      return l ? l.label : String(key);
    }
    function taskName(id) {
      var t = queueTaskById(id);
      return t ? t.name : id;
    }
    function simTask(sim, id) {
      for (var i = 0; i < sim.tasks.length; i++) if (sim.tasks[i].id === id) return sim.tasks[i];
      return null;
    }

    function levelBar() {
      var lv = state.level;
      function option(value, title, note) {
        var id = 't02-queue-lv-' + value;
        return h('label', { class: 't02-queue-levelopt', for: id },
          h('input', {
            type: 'radio', id: id, name: 't02-queue-level', value: value, checked: lv === value,
            onchange: function () {
              if (state.level === value) return;
              state.level = value;
              save();
              api.setResult('', 'info');
              say(value === 'advanced' ? 'Уровень: усложнённый.' : 'Уровень: базовый.');
              render({ focusId: 't02-queue-lv-' + value });
            }
          }),
          h('span', null, h('strong', null, title), h('br'), h('span', { class: 'small muted' }, note)));
      }
      return h('div', { class: 'panel t02-queue-panel t02-queue-levelbar', role: 'group', 'aria-label': 'Уровень сложности' },
        h('span', null, h('strong', null, 'Уровень:')),
        option('basic', 'Базовый', 'ворота DoD: 4 задачи (T1, T3, T4, T6)'),
        option('advanced', 'Усложнённый', 'ворота DoD: все 6 задач; ложные возвраты штрафуются +1 днём цикла'));
    }

    function boardPanel() {
      var lvl = L();
      var taskRows = QUEUE_TASKS.map(function (t) {
        return h('tr', null,
          h('th', { scope: 'row' }, t.id),
          h('td', null, t.name),
          h('td', null, qFmt(t.dev)),
          h('td', null, qFmt(t.test)),
          h('td', null, t.fragile ? h('span', { class: 't02-queue-badge warn' }, 'да') : 'нет'));
      });
      var predOpts = QUEUE_PREDICTIONS.map(function (o) {
        var id = 't02-queue-pred-' + o.key;
        return h('label', { class: 't02-queue-opt', for: id },
          h('input', {
            type: 'radio', id: id, name: 't02-queue-pred', value: o.key, checked: lvl.prediction === o.key,
            onchange: function (event) { var l2 = L(); l2.prediction = event.target.value; save(); }
          }),
          h('span', null, o.text));
      });
      var limOpts = QUEUE_LIMITS.map(function (l) {
        var id = 't02-queue-lim-' + l.key;
        return h('label', { class: 't02-queue-opt', for: id },
          h('input', {
            type: 'radio', id: id, name: 't02-queue-limit', value: l.key, checked: lvl.limit === l.key,
            onchange: function (event) {
              var l2 = L(); l2.limit = event.target.value; save();
              var m = wrap.querySelector('#t02-queue-runmsg'); if (m) m.textContent = '';
            }
          }),
          h('span', null, h('strong', null, 'WIP-лимит ' + l.label)));
      });
      return h('section', { class: 'panel t02-queue-panel' },
        h('h2', { id: 't02-queue-title', tabindex: '-1' }, 'Очередь качества: доска → ворота DoD'),
        h('p', null, 'konspekt-app, 10 рабочих дней, 6 задач бэклога, 2 разработчика и 1 тестировщик. WIP — начатые, но не завершённые задачи (в разработке + ждёт тест + тестируется). Throughput — сколько задач сделано за 10 дней. Cycle time — время от старта задачи до готовности.'),
        h('p', { class: 'small muted' }, 'Модель детерминирована: шаг 0,25 дня, 40 шагов, никакой случайности. 6 задач, длительности и 10 дней — учебный набор из отчёта, а не прогноз реальной команды.'),
        h('div', { class: 'table-scroll t02-queue-scroll', tabindex: '0', role: 'region', 'aria-label': 'Задачи бэклога' },
          h('table', { class: 'dossier-table t02-queue-table' },
            h('caption', null, 'Бэклог фиксированного порядка T1…T6'),
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'Задача'), h('th', { scope: 'col' }, 'Что это'),
              h('th', { scope: 'col' }, 'Разработка, дн.'), h('th', { scope: 'col' }, 'Тест, дн.'), h('th', { scope: 'col' }, 'Хрупкая?'))),
            h('tbody', null, taskRows))),
        h('p', { class: 'small muted' }, '«Хрупкая» задача при спешке QA получает дефект в релиз: спешка случается, если в момент, когда тестировщик берёт задачу, в очереди на тест (включая взятую) больше 2 задач. Очередь FIFO, шаг 0,25 дня.'),
        h('fieldset', null, h('legend', null, 'Прогноз до прогона (не оценивается)'), h('div', { class: 't02-queue-opts t02-queue-opts1' }, predOpts)),
        h('fieldset', null, h('legend', null, 'Выберите WIP-лимит и запустите 10 дней'), h('div', { class: 't02-queue-opts' }, limOpts)),
        h('div', { class: 't02-queue-actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: runQueue }, 'Запустить 10 дней'),
          h('span', { class: 'small muted' }, 'Для ворот DoD нужны два прогона: с дефектом (4 или без лимита) и без дефекта (2 или 3); последний прогон — без дефектов.')),
        h('div', { id: 't02-queue-runmsg', class: 't02-queue-formmsg', role: 'alert' })
      );
    }

    function runQueue() {
      var lvl = L();
      if (!lvl.limit) {
        var msg = 'Сначала выберите WIP-лимит: 2, 3, 4 или «без лимита».';
        var m = wrap.querySelector('#t02-queue-runmsg');
        if (m) m.textContent = msg;
        api.setResult(msg, 'error'); say(msg);
        return;
      }
      var key = lvl.limit;
      if (lvl.runs.indexOf(key) === -1) lvl.runs.push(key);
      lvl.resultLimit = key;
      save();
      var sim = simOfLimitKey(key);
      render({ focusId: 't02-queue-result-title' });
      api.setResult('Прогон 10 дней, WIP-лимит ' + limitLabel(key) + ': сделано ' + sim.throughput + ' из 6, средний cycle time ' + qFmt(sim.avgCycle) + ' дн., дефектов в релизе: ' + sim.escaped.length + '.', 'info');
      say('Прогон завершён.');
    }

    function logLine(e) {
      var d = qFmt(e.day);
      if (e.type === 'dev_start') return 'день ' + d + ': разработчик берёт ' + e.task + ' (WIP=' + e.wip + ')';
      if (e.type === 'dev_done') return 'день ' + d + ': ' + e.task + ' готова к тесту';
      if (e.type === 'qa_take') return 'день ' + d + ': тестировщик берёт ' + e.task + ' (очередь на тест: ' + e.queue + ')' + (e.escape ? ' → дефект в релизе: задача хрупкая, тест в спешке' : '');
      return 'день ' + d + ': ' + e.task + ' готова';
    }

    function resultPanel() {
      var lvl = L();
      var sim = simOfLimitKey(lvl.resultLimit);
      if (!sim) return h('div');
      var limLabel = limitLabel(lvl.resultLimit);
      var infSim = queueSimByKey('inf');

      var fragileItems = [];
      QUEUE_TASKS.forEach(function (t) {
        if (!t.fragile) return;
        var row = simTask(sim, t.id);
        var esc = null;
        sim.escaped.forEach(function (e) { if (e.task === t.id) esc = e; });
        var txt, cls;
        if (!row || row.state !== 'done') { txt = 'не завершена к 10-му дню'; cls = 'warn'; }
        else if (esc) { txt = 'дефект ушёл в релиз: день ' + qFmt(esc.day) + ', очередь на тест ' + esc.queue + ' (тест в спешке)'; cls = 'gap'; }
        else { txt = 'прошла тест без дефекта'; cls = 'ok'; }
        fragileItems.push(h('li', null, h('strong', null, t.id + ' (' + t.name + '): '), h('span', { class: 't02-queue-badge ' + cls }, txt)));
      });

      var taskRows = sim.tasks.map(function (r) {
        return h('tr', { class: r.state === 'done' ? '' : 't02-queue-esc' },
          h('th', { scope: 'row' }, r.id),
          h('td', null, qFmt(r.dev)),
          h('td', null, qFmt(r.test)),
          h('td', null, r.fragile ? 'да' : 'нет'),
          h('td', null, r.startDay === null ? '—' : qFmt(r.startDay)),
          h('td', null, r.doneDay === null ? '—' : qFmt(r.doneDay)),
          h('td', null, r.cycle === null ? '—' : qFmt(r.cycle)),
          h('td', null, r.state === 'done' ? h('span', { class: 't02-queue-badge ok' }, 'готова') : h('span', { class: 't02-queue-badge warn' }, 'не завершена')));
      });

      var compRows = QUEUE_LIMITS.map(function (l) {
        var s = queueSimByKey(l.key);
        var escText = s.escaped.length ? s.escaped.map(function (e) { return e.task + ' (день ' + qFmt(e.day) + ', очередь ' + e.queue + ')'; }).join('; ') : '0';
        return h('tr', { class: l.key === lvl.resultLimit ? 't02-queue-current' : '' },
          h('th', { scope: 'row' }, l.label + (l.key === lvl.resultLimit ? ' · текущий' : '')),
          h('td', null, s.throughput + ' из 6'),
          h('td', null, qFmt(s.avgCycle)),
          h('td', null, escText),
          h('td', { class: 'small' }, QUEUE_LIMIT_COMMENTS[l.key]));
      });

      var little = 'Проверка через Литтла: throughput 6 / 10 = 0,6 задачи/день; средний WIP ≈ 0,6 × ' + qFmt(sim.avgCycle) + ' = ' + qFmt(qRound(0.6 * sim.avgCycle)) + ' задачи (лимит ' + limLabel + '); без лимита 0,6 × ' + qFmt(infSim.avgCycle) + ' = ' + qFmt(qRound(0.6 * infSim.avgCycle)) + '. Средний WIP ниже лимита, потому что задачи часть времени ждут.';

      var escapedBadge = sim.escaped.length
        ? h('span', { class: 't02-queue-badge gap' }, 'дефектов: ' + sim.escaped.length + ' (' + sim.escaped.map(function (e) { return e.task; }).join(', ') + ')')
        : h('span', { class: 't02-queue-badge ok' }, 'дефектов: 0');

      return h('section', { class: 'panel t02-queue-panel' },
        h('h3', { id: 't02-queue-result-title', tabindex: '-1' }, 'Результат прогона: WIP-лимит ' + limLabel + ' · 10 дней'),
        h('div', { class: 't02-queue-metrics' },
          h('div', { class: 't02-queue-metric ok' }, h('span', { class: 'small muted' }, 'Throughput за 10 дней'), h('strong', null, sim.throughput + ' из 6')),
          h('div', { class: 't02-queue-metric' }, h('span', { class: 'small muted' }, 'Средний cycle time'), h('strong', null, qFmt(sim.avgCycle) + ' дн.')),
          h('div', { class: 't02-queue-metric' + (sim.escaped.length ? ' gap' : ' ok') }, h('span', { class: 'small muted' }, 'Дефекты в релизе'), h('strong', null, String(sim.escaped.length))),
          h('div', { class: 't02-queue-metric' }, h('span', { class: 'small muted' }, 'WIP-лимит'), h('strong', null, limLabel))),
        h('p', { class: 'small' }, h('strong', null, 'Судьба хрупких задач: ')),
        h('ul', { class: 'small', style: { margin: '0', paddingLeft: '1.2em' } }, fragileItems),
        h('div', { class: 'table-scroll t02-queue-scroll', tabindex: '0', role: 'region', 'aria-label': 'Cycle time по задачам' },
          h('table', { class: 'dossier-table t02-queue-table' },
            h('caption', null, 'Задачи в прогоне: старт, финиш и cycle time (дни)'),
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'Задача'), h('th', { scope: 'col' }, 'Разработка'), h('th', { scope: 'col' }, 'Тест'),
              h('th', { scope: 'col' }, 'Хрупкая'), h('th', { scope: 'col' }, 'Старт, дн.'), h('th', { scope: 'col' }, 'Финиш, дн.'),
              h('th', { scope: 'col' }, 'Cycle time, дн.'), h('th', { scope: 'col' }, 'Статус'))),
            h('tbody', null, taskRows))),
        h('div', { class: 'table-scroll t02-queue-scroll', tabindex: '0', role: 'region', 'aria-label': 'Сравнение WIP-лимитов' },
          h('table', { class: 'dossier-table t02-queue-table' },
            h('caption', null, 'Что было бы при другом WIP-лимите (та же модель)'),
            h('thead', null, h('tr', null,
              h('th', { scope: 'col' }, 'WIP-лимит'), h('th', { scope: 'col' }, 'Сделано за 10 дней'),
              h('th', { scope: 'col' }, 'Средний cycle time, дн.'), h('th', { scope: 'col' }, 'Дефекты в релиз'), h('th', { scope: 'col' }, 'Комментарий'))),
            h('tbody', null, compRows))),
        h('p', { class: 'small' }, little),
        h('details', { class: 't02-queue-card' },
          h('summary', null, 'Журнал событий прогона (лимит ' + limLabel + ')'),
          h('ul', { class: 'small', style: { margin: '0', paddingLeft: '1.2em' } }, sim.log.map(function (e) { return h('li', null, logLine(e)); })))
      );
    }

    function gateChoose(taskId, choice) {
      var lvl = L();
      var rec = getGate(lvl, taskId);
      if (rec.resolved) return;
      var g = QUEUE_GATES[taskId];
      if (rec.attempts === 0) {
        rec.first = choice;
        rec.firstOk = choice === g.canon;
      }
      rec.attempts += 1;
      var ok = choice === g.canon;
      if (ok) rec.resolved = true;
      save();
      render({ focusId: 't02-queue-gatefb-' + taskId });
      if (ok) {
        api.setResult('Ворота DoD, ' + taskId + ': верно — «' + (g.canon === 'done' ? 'Готово' : 'Вернуть в работу') + '».', 'ok');
        say('Верно.');
      } else {
        api.setResult('Ворота DoD, ' + taskId + ': неверно. ' + g.why, 'error');
        say('Неверно, смотрите разбор.');
      }
    }

    function resetGates() {
      var lvl = L();
      lvl.gates = {};
      lvl.q1 = ''; lvl.q2 = ''; lvl.qPassed = false; lvl.qFirstTry = null; lvl.qTries = 0;
      save();
      api.setResult('', 'info');
      say('Ворота DoD и вопросы сброшены.');
      render({ focusId: 't02-queue-gates-title' });
    }

    function gatesPanel() {
      var lvl = L();
      var gs = gateStats();
      var cards = gs.ids.map(function (id) {
        var g = QUEUE_GATES[id];
        var rec = getGate(lvl, id);
        var fb = null;
        if (rec.attempts > 0) {
          if (rec.resolved) {
            fb = h('div', { class: 'ok-box t02-queue-fb', id: 't02-queue-gatefb-' + id, tabindex: '-1', role: 'status', 'aria-live': 'polite' },
              h('p', null, h('strong', null, 'Верно: «' + (g.canon === 'done' ? 'Готово' : 'Вернуть в работу') + '». '), g.why),
              rec.firstOk ? null : h('p', { class: 'small' }, 'С первой попытки был выбран другой ответ. Верных с первой попытки: ' + gs.score + ' из ' + gs.max + ' (порог ' + gs.threshold + ').'));
          } else {
            fb = h('div', { class: 'error-box t02-queue-fb', id: 't02-queue-gatefb-' + id, tabindex: '-1', role: 'status', 'aria-live': 'polite' },
              h('p', null, h('strong', null, 'Неверно. '), g.why));
          }
        }
        return h('div', { class: 't02-queue-card', id: 't02-queue-gatecard-' + id },
          h('h4', null, id + ' · ' + taskName(id)),
          h('ul', { class: 't02-queue-evidence' }, g.evidence.map(function (e) { return h('li', null, e); })),
          fb,
          h('div', { class: 't02-queue-actions' },
            h('button', { type: 'button', class: 'btn', disabled: rec.resolved, onclick: function () { gateChoose(id, 'done'); } }, 'Готово'),
            h('button', { type: 'button', class: 'btn', disabled: rec.resolved, onclick: function () { gateChoose(id, 'return'); } }, 'Вернуть в работу'),
            rec.resolved ? h('span', { class: 'small muted' }, 'Решение зафиксировано') : null));
      });

      var children = [
        h('h3', { id: 't02-queue-gates-title', tabindex: '-1' }, 'Ворота DoD: по доказательствам, а не по слову «сделано»'),
        h('div', { class: 't02-queue-card' },
          h('p', { class: 'small', style: { margin: '0' } }, h('strong', null, 'Definition of Done (общая планка для всех задач):')),
          h('ol', { class: 'small', style: { margin: '0', paddingLeft: '1.2em' } }, QUEUE_DOD_ITEMS.map(function (d) { return h('li', null, d); })),
          h('p', { class: 'small muted' }, 'AC (критерии приёмки) — условия конкретной задачи; DoD — общая планка для всех. Ворота проверяют доказательства по каждому пункту DoD; «код написан, тесты проходят» — плохой DoD, если доказательства не подтверждают пункты.')),
        h('p', { class: 'small' }, 'Разобрано ' + gs.resolved + ' из ' + gs.max + ' · верно с первой попытки: ' + gs.score + ' (порог ≥ ' + gs.threshold + ').')
      ];
      cards.forEach(function (c) { children.push(c); });
      if (gs.all && gs.score < gs.threshold) {
        children.push(h('div', { class: 'error-box', role: 'alert' },
          h('p', null, h('strong', null, 'Порог ворот не набран. '), 'Верных с первой попытки: ' + gs.score + ' из ' + gs.max + ' при пороге ' + gs.threshold + '. Пройдите ворота заново.')));
        children.push(h('div', { class: 't02-queue-actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: resetGates }, 'Пройти ворота заново')));
      }
      return h('section', { class: 'panel t02-queue-panel' }, children);
    }

    function questionBlock(q, name, value, disabled, onPick) {
      var opts = q.options.map(function (o) {
        var id = 't02-queue-' + name + '-' + o.key;
        return h('label', { class: 't02-queue-opt' + (disabled ? ' t02-queue-disabled' : ''), for: id },
          h('input', {
            type: 'radio', id: id, name: 't02-queue-' + name, value: o.key, checked: value === o.key, disabled: disabled,
            onchange: function (event) { onPick(event.target.value); }
          }),
          h('span', null, h('strong', null, o.key.toUpperCase() + '. '), o.text));
      });
      return h('fieldset', null, h('legend', null, q.text), h('div', { class: 't02-queue-opts t02-queue-opts1' }, opts));
    }

    function questionsPanel() {
      var lvl = L();
      var children = [h('h3', { id: 't02-queue-q-title', tabindex: '-1' }, 'Понимание потока и DoD')];
      children.push(questionBlock(QUEUE_Q1, 'q1', lvl.q1, lvl.qPassed, function (v) { var l2 = L(); l2.q1 = v; save(); }));
      children.push(questionBlock(QUEUE_Q2, 'q2', lvl.q2, lvl.qPassed, function (v) { var l2 = L(); l2.q2 = v; save(); }));
      if (lvl.qTries > 0 && !lvl.qPassed) {
        var lines = [];
        if (lvl.q1) lines.push(lvl.q1 === QUEUE_Q1.correct ? 'Вопрос 1: верно.' : 'Вопрос 1: ' + QUEUE_Q1.why[lvl.q1]);
        if (lvl.q2) lines.push(lvl.q2 === QUEUE_Q2.correct ? 'Вопрос 2: верно.' : 'Вопрос 2: ' + QUEUE_Q2.why[lvl.q2]);
        if (lvl.qTries >= 2) lines.push('Верные ответы: вопрос 1 — ' + QUEUE_Q1.correct.toUpperCase() + '; вопрос 2 — ' + QUEUE_Q2.correct.toUpperCase() + '.');
        children.push(h('div', { class: 'error-box t02-queue-fb', id: 't02-queue-q-feedback', tabindex: '-1', role: 'status', 'aria-live': 'polite' },
          lines.map(function (l) { return h('p', null, l); })));
      }
      children.push(h('div', { id: 't02-queue-qmsg', class: 't02-queue-formmsg', role: 'alert' }));
      if (!lvl.qPassed) {
        children.push(h('div', { class: 't02-queue-actions' },
          h('button', { type: 'button', class: 'btn primary', onclick: checkQuestions }, 'Проверить ответы')));
      }
      return h('section', { class: 'panel t02-queue-panel' }, children);
    }

    function checkQuestions() {
      var lvl = L();
      var msgEl = wrap.querySelector('#t02-queue-qmsg');
      if (!lvl.q1 || !lvl.q2) {
        var m = 'Выберите ответ на оба вопроса.';
        if (msgEl) msgEl.textContent = m;
        api.setResult(m, 'error'); say(m);
        return;
      }
      var ok1 = lvl.q1 === QUEUE_Q1.correct;
      var ok2 = lvl.q2 === QUEUE_Q2.correct;
      lvl.qTries += 1;
      if (lvl.qFirstTry === null) lvl.qFirstTry = ok1 && ok2;
      if (ok1 && ok2) {
        lvl.qPassed = true;
        save();
        api.setResult('Ответы на вопросы о потоке и DoD верные.', 'ok');
        say('Верно.');
        render({ focusId: 't02-queue-final-title' });
      } else {
        save();
        api.setResult('Ответы не приняты: ' + (!ok1 && !ok2 ? 'оба ответа неверны.' : (!ok1 ? 'неверен ответ о WIP-лимите.' : 'неверен ответ о DoD.')) + ' Смотрите разбор.', 'error');
        say('Ответы не приняты, смотрите разбор.');
        render({ focusId: 't02-queue-q-feedback' });
      }
    }

    function badRunInfo(lvl) {
      var key = null;
      for (var i = lvl.runs.length - 1; i >= 0; i--) {
        if (lvl.runs[i] === 'inf' || lvl.runs[i] === '4') { key = lvl.runs[i]; break; }
      }
      if (!key) return null;
      return { key: key, label: limitLabel(key), sim: simOfLimitKey(key) };
    }
    function escapedText(sim) {
      return sim.escaped.length ? sim.escaped.map(function (e) { return e.task + ' (день ' + qFmt(e.day) + ', очередь ' + e.queue + ')'; }).join('; ') : 'нет';
    }

    function finalFormPanel() {
      var lvl = L();
      var rg = runGate();
      var gs = gateStats();
      var sim = rg.current;
      var bad = badRunInfo(lvl);
      var adjusted = isAdv() ? qRound(sim.avgCycle + gs.falseReturn) : null;
      var countEl = h('span', { id: 't02-queue-textcount', class: 'small muted' }, 'Символов: ' + lvl.dodEdit.trim().length + ' (нужно ≥ 30)');
      var checkCountEl = h('span', { id: 't02-queue-checkcount', class: 'small muted' }, 'Отмечено: ' + lvl.checks.filter(Boolean).length + ' из 3');
      var checks = QUEUE_SELF_CHECKS.map(function (label, i) {
        var id = 't02-queue-check-' + i;
        return h('label', { class: 't02-queue-opt', for: id },
          h('input', {
            type: 'checkbox', id: id, checked: lvl.checks[i],
            onchange: function (event) {
              var l2 = L(); l2.checks[i] = event.target.checked; save();
              if (checkCountEl) checkCountEl.textContent = 'Отмечено: ' + l2.checks.filter(Boolean).length + ' из 3';
            }
          }),
          h('span', null, label));
      });
      return h('section', { class: 'panel t02-queue-panel' },
        h('h3', { id: 't02-queue-final-title', tabindex: '-1' }, 'Итог и запись в досье'),
        h('div', { class: 'ok-box', role: 'status', 'aria-live': 'polite' },
          h('p', null, h('strong', null, 'Прогон, ворота и вопросы — выполнены. '), 'Итоговый прогон: WIP-лимит ' + limitLabel(lvl.resultLimit) + ' — ' + sim.throughput + ' из 6 задач, средний cycle time ' + qFmt(sim.avgCycle) + ' дн., дефектов 0; ворота DoD — ' + gs.score + ' из ' + gs.max + ' верно с первой попытки (порог ' + gs.threshold + '); вопросы — верно.'),
          h('p', { class: 'small' }, 'Ложных «готово»: ' + gs.falseReady + ' · ложных возвратов: ' + gs.falseReturn + (isAdv() ? ' · штраф за ложные возвраты: +' + gs.falseReturn + ' дн. к циклу команды → скорректированный cycle time ' + qFmt(adjusted) + ' дн. (учебное правило усложнённого уровня)' : '') + '.'),
          bad ? h('p', { class: 'small' }, 'Для сравнения: ' + bad.label + ' — ' + bad.sim.throughput + ' из 6, средний cycle time ' + qFmt(bad.sim.avgCycle) + ' дн., дефект: ' + escapedText(bad.sim) + '.') : null),
        h('form', { class: 't02-queue-card', onsubmit: function (event) { event.preventDefault(); completeQueue(); } },
          h('label', { for: 't02-queue-dod-edit' }, h('strong', null, 'Что бы вы изменили в DoD или процессе? Одна измеримая правка')),
          h('textarea', {
            id: 't02-queue-dod-edit', rows: '3', maxlength: '600',
            placeholder: 'Например: добавить в DoD пункт «для задач с localStorage приложен прогон с двумя вкладками и переполнением»…',
            oninput: function (event) {
              var l2 = L(); l2.dodEdit = event.target.value; save();
              if (countEl) countEl.textContent = 'Символов: ' + l2.dodEdit.trim().length + ' (нужно ≥ 30)';
            }
          }, lvl.dodEdit),
          countEl,
          h('p', { class: 'small muted' }, 'Свободный текст не оценивается по ключевым словам: правка сохраняется для преподавателя и проверяется по чек-листу.'),
          h('fieldset', null, h('legend', null, 'Самопроверка правки'), h('div', { class: 't02-queue-opts t02-queue-opts1' }, checks), checkCountEl),
          h('div', { id: 't02-queue-final-error', class: 't02-queue-formmsg', role: 'alert', tabindex: '-1' }),
          h('div', { class: 't02-queue-actions' },
            h('button', { type: 'submit', class: 'btn primary' }, 'Записать результат в досье'),
            h('span', { class: 'small muted' }, 'После проверки ядро покажет форму ограничения и решения.'))
        )
      );
    }

    function completeQueue() {
      var lvl = L();
      var rg = runGate();
      var gs = gateStats();
      var errEl = wrap.querySelector('#t02-queue-final-error');
      function fail(msg, sel) {
        if (errEl) errEl.textContent = msg;
        api.setResult(msg, 'error');
        say(msg);
        focusEl(sel || 't02-queue-final-error');
      }
      if (!rg.ok) { fail('Нужен допустимый прогон: сделайте прогон с дефектом (4 или без лимита) и итоговый прогон без дефектов (2 или 3).', 't02-queue-result-title'); return; }
      if (!(gs.all && gs.score >= gs.threshold)) { fail('Ворота DoD не пройдены: верных с первой попытки ' + gs.score + ' из ' + gs.max + ' при пороге ' + gs.threshold + '.', 't02-queue-gates-title'); return; }
      if (!lvl.qPassed) { fail('Ответьте верно на оба вопроса о потоке и DoD.', 't02-queue-q-title'); return; }
      if (lvl.dodEdit.trim().length < 30) { fail('Правка DoD слишком короткая: сформулируйте одно измеримое изменение (не менее 30 символов).', 't02-queue-dod-edit'); return; }
      if (!(lvl.checks[0] && lvl.checks[1] && lvl.checks[2])) { fail('Отметьте все три пункта самопроверки правки DoD.', 't02-queue-check-0'); return; }

      var sim = rg.current;
      var bad = badRunInfo(lvl);
      var dodEdit = lvl.dodEdit.trim().slice(0, 600);
      var adjusted = isAdv() ? qRound(sim.avgCycle + gs.falseReturn) : null;
      var observed = 'Итоговый прогон: WIP-лимит ' + limitLabel(lvl.resultLimit) + '; ' + sim.throughput + ' из 6 задач за 10 дней; средний cycle time ' + qFmt(sim.avgCycle) + ' дн.; дефектов в релизе ' + sim.escaped.length + '; ' + (sim.escaped.length ? 'хрупкие задачи: ' + escapedText(sim) : 'хрупкие T3 и T6 прошли тест без дефекта') + '.';
      if (bad) observed += ' Для сравнения: ' + bad.label + ' — ' + bad.sim.throughput + ' из 6, средний cycle time ' + qFmt(bad.sim.avgCycle) + ' дн., дефект: ' + escapedText(bad.sim) + '.';
      observed += ' Ворота DoD: ' + gs.score + ' из ' + gs.max + ' верно с первой попытки (порог ' + gs.threshold + '); ложных «готово»: ' + gs.falseReady + '; ложных возвратов: ' + gs.falseReturn + (isAdv() ? ' (штраф +' + gs.falseReturn + ' дн. к циклу команды, скорректированный cycle time ' + qFmt(adjusted) + ' дн.)' : '') + '. Правка DoD: «' + dodEdit + '»';

      var gatesAuto = {};
      gs.ids.forEach(function (id) {
        var r = getGate(lvl, id);
        gatesAuto[id] = { first: r.first, firstOk: r.firstOk === true, attempts: r.attempts, resolved: r.resolved, canon: QUEUE_GATES[id].canon };
      });
      lvl.completed = true;
      save();
      api.complete({
        summary: 'Очередь качества: WIP-лимит и ворота DoD по доказательствам',
        detail: 'Итоговый лимит ' + limitLabel(lvl.resultLimit) + ' · 6 из 6 задач, cycle time ' + qFmt(sim.avgCycle) + ' дн., дефектов 0 · ворота ' + gs.score + ' из ' + gs.max + ' с первой попытки · ложных «готово»: ' + gs.falseReady + '.',
        entry: {
          type: 'process',
          method: 'kanban-dod-review',
          requirementOrRisk: {
            text: 'Поток задач и Definition of Done: WIP-лимит, cycle time и ворота готовности по доказательствам (konspekt-app)',
            refs: ['The Kanban Guide (May 2025)', 'Scrum Guide 2020 (Definition of Done)']
          },
          expected: 'WIP-лимит 2 или 3 удерживает очередь к тестировщику ≤ 2: 6 из 6 задач за 10 дней, средний cycle time меньше, чем без лимита (2,21–2,62 против 2,83 дн.), дефектов в релизе 0. «Готово» подтверждается доказательствами по каждому пункту DoD, а не словом «сделано».',
          observed: observed,
          conditions: { version: 'konspekt-app commit d0c0212', env: 'offline trainer; детерминированная симуляция 10 дней, шаг 0,25 дня; данные из отчёта 31.12.2026' },
          status: 'passed',
          decision: 'no_decision',
          limitation: 'Симуляция детерминирована и не моделирует переделки, вариативность и рост объёма: 6 задач, 2 разработчика, 1 тестировщик и 10 дней — учебный набор, а не прогноз реальной команды. Штраф за ложные возвраты (+1 день цикла) — учебное правило усложнённого уровня.',
          links: ['Занятие-02.md §6.2', 'The Kanban Guide (May 2025)', 'Scrum Guide 2020'],
          dodEdit: dodEdit
        },
        autoChecks: {
          level: state.level, runs: lvl.runs.slice(), finalLimit: lvl.resultLimit, throughput: sim.throughput,
          avgCycle: sim.avgCycle, escaped: 0, comparison: bad ? { limit: bad.key, avgCycle: bad.sim.avgCycle, escaped: bad.sim.escaped.length } : null,
          gates: gatesAuto, gateScore: gs.score, gateMax: gs.max, gateThreshold: gs.threshold,
          falseReady: gs.falseReady, falseReturn: gs.falseReturn, adjustedCycle: adjusted,
          questions: { q1: true, q2: true, firstTry: lvl.qFirstTry === true, tries: lvl.qTries },
          dodEditLength: dodEdit.length, selfChecks: lvl.checks.slice()
        }
      });
      api.setResult('Тренажёр пройден: запись досье сформирована. Проверьте ограничение и решение в панели ниже и нажмите «Записать в досье».', 'ok');
      say('Тренажёр пройден.');
      render({ focusId: 't02-queue-done-title' });
    }

    function donePanel() {
      var lvl = L();
      var gs = gateStats();
      var sim = simOfLimitKey(lvl.resultLimit);
      var adjusted = isAdv() ? qRound(sim.avgCycle + gs.falseReturn) : null;
      return h('section', { class: 'panel t02-queue-panel' },
        h('h2', { id: 't02-queue-done-title', tabindex: '-1' }, 'Уровень пройден: запись сформирована'),
        h('div', { class: 'ok-box', role: 'status' },
          h('p', null, h('strong', null, 'Итог: '), 'WIP-лимит ' + limitLabel(lvl.resultLimit) + ' — ' + sim.throughput + ' из 6 задач за 10 дней, средний cycle time ' + qFmt(sim.avgCycle) + ' дн., дефектов в релизе 0; ворота DoD — ' + gs.score + ' из ' + gs.max + ' верно с первой попытки; вопросы — верно.'),
          h('p', { class: 'small' }, 'Уровень: ' + (isAdv() ? 'усложнённый' : 'базовый') + ' · прогоны: ' + lvl.runs.map(limitLabel).join(', ') + ' · ложных «готово»: ' + gs.falseReady + ' · ложных возвратов: ' + gs.falseReturn + (isAdv() ? ' · скорректированный cycle time: ' + qFmt(adjusted) + ' дн.' : '') + '.')),
        h('div', { class: 'warn-box' }, h('p', null, 'Запись уже передана ядру. В панели «Результат принят» ниже проверьте ограничение и решение и нажмите «Записать в досье». Кнопка «Сбросить тренажёр» вверху очистит состояние, но не удалит уже сохранённые записи.')),
        h('div', { class: 't02-queue-actions' },
          h('button', { type: 'button', class: 'btn', onclick: resetLevel }, 'Начать уровень заново'),
          !isAdv() ? h('button', {
            type: 'button', class: 'btn',
            onclick: function () { state.level = 'advanced'; save(); api.setResult('', 'info'); say('Уровень: усложнённый.'); render({ focusId: 't02-queue-lv-advanced' }); }
          }, 'Перейти на усложнённый уровень') : null)
      );
    }

    function resetLevel() {
      state.levels[state.level] = blankQueueLevel();
      save();
      api.setResult('', 'info');
      say('Уровень начат заново.');
      render({ focusId: 't02-queue-title' });
    }

    function render(opts) {
      opts = opts || {};
      clearNode(wrap);
      wrap.appendChild(levelBar());
      var lvl = L();
      if (lvl.completed) {
        wrap.appendChild(donePanel());
        if (opts.focusId) focusEl(opts.focusId);
        return;
      }
      wrap.appendChild(boardPanel());
      if (lvl.resultLimit) wrap.appendChild(resultPanel());
      var rg = runGate();
      if (lvl.resultLimit && !rg.ok) {
        wrap.appendChild(h('p', { class: 'small muted', id: 't02-queue-gatehint' }, gateHint(rg)));
      }
      if (rg.ok) {
        wrap.appendChild(gatesPanel());
        var gs = gateStats();
        if (gs.all && gs.score >= gs.threshold) {
          wrap.appendChild(questionsPanel());
          if (lvl.qPassed) wrap.appendChild(finalFormPanel());
        }
      }
      if (opts.focusId) focusEl(opts.focusId);
    }

    render();
  }

  /* =====================================================================
   *  Регистрация занятия 2
   * ===================================================================== */
  Q.registerLesson({
    id: 't02',
    number: 2,
    slug: 'lifecycle',
    title: 'Жизненный цикл, обратная связь, Scrum и Kanban',
    summary: 'Процесс как контур обратной связи: ритм и практики под профиль риска, WIP-лимиты и метрики потока (throughput, cycle time), Definition of Done по доказательствам, Scrum 2020 и Kanban без ярлыков.',
    minutes: 80,
    source: 'Занятие-02.md §6.1–6.2; сверка 31.12.2026',
    trainers: [
      {
        id: 't02-loop',
        kind: 'flagship',
        minutes: 12,
        title: 'Контур обратной связи',
        goal: 'Собрать цикл разработки под профиль риска konspekt-app («Режим класса»): выбрать ритм и практики в пределах бюджета 22 ч.-д., получить детерминированные последствия (TTE, переделки, дефекты в проде), добиться допустимой конфигурации и обосновать остаточный риск.',
        keywords: 'жизненный цикл, контур обратной связи, TTE, цена дефекта, Scrum, Kanban, практики, инженерные практики, пилот, canary, бюджет, остаточный риск, konspekt-app',
        context: [
          'Вопрос не «Waterfall или Agile», а «где и как быстро мы узнаём, что ошиблись, и сколько стоит исправление». Название методологии — вывод, а не отправная точка.',
          'konspekt-app — редактор «Конспект → HTML-презентация»: черновик data/draft.json, результат output/presentation.html, лимит запроса 5 МБ, один черновик в localStorage, квизы в JSON, автотесты unit/API/E2E/smoke/visual.',
          'Учебный проект «Режим класса»: публикация курса по ссылке, прохождение квизов студентами, сводка результатов для преподавателя и AI-генератор квизов из конспекта. Команда 2 разработчика + 1 тестировщик, 8 недель, бюджет переделок 22 ч.-д.',
          'Короткие итерации без инженерных практик не дают качества: 1-недельный ритм с одними unit-тестами оставляет критические дефекты (D5, D6, D8) в проде. Водопад с полным набором практик ловит всё, но стоит 25 ч.-д. и даёт первое доказательство на 8-й неделе.'
        ],
        theory: [
          { title: 'TTE — время до первого доказательства', text: 'В модели TTE равно длине итерации. Риты 1 и 2 недели дают TTE ≤ 2 нед. и проходят ограничение; 4 и 8 недель — нет.' },
          { title: 'Правила модели', text: 'Стадии T → I → R → P; при ритме 8 недель стадии I нет (ловля в I переходит в R). Берётся самая ранняя стадия среди включённых практик. K7 (пилот/canary) ловит D1, D7, D8, иначе ушедшие бы в прод, по цене R + 1 ч.-д.' },
          { title: 'Ограничения', text: 'Итог ≤ 22 ч.-д.; ни один критический дефект (D1, D5, D6, D8) не в проде; D7 не в проде (если AI-генератор в MVP); TTE ≤ 2 недель.' },
          { title: 'Цена выбора', text: 'Допустимых конфигураций много (14 в базовой модели: 7 наборов практик × ритм 1 или 2 нед.), и они неравноценны: K2, K3, K4, K7 укладывается в 22 ч.-д., но D1, D7 и D8 ловятся только на реальных преподавателях.' },
          { title: 'Скоуп меняет контур', text: 'Если AI-генератор вне MVP, D7 исчезает: валидатор квизов K5 больше не нужен, минимальная достаточная конфигурация — K1, K2, K3, K4, K6 за 14,5 ч.-д. (усложнённый уровень).' }
        ],
        hints: [
          'Посмотрите, какие дефекты ушли в прод, и найдите практики, которые ловят именно их — и на какой стадии.',
          'D6 стоит 20 ч.-д. в проде и 1 ч.-д. в итерации; D8 — 10 в проде и 3 перед релизом; D1 — 8 в проде и 0,5 на требованиях.',
          'TTE равно длине итерации: если итог не влезает в 22 ч.-д., сократите ритм до 1–2 недель и уберите практики, которые не ловят ни одного дефекта первыми.'
        ],
        source: 'Занятие-02.md §6.1; §3.4–3.5; сверка 31.12.2026',
        modelNote: 'Учебная модель; цены дефектов и практик — экспертные допущения из отчёта 31.12.2026, а не статистика. Проверено перебором 512 конфигураций: 14 допустимых в базовой модели (7 наборов × ритм 1 или 2 нед.).',
        mount: mountLoop
      },
      {
        id: 't02-queue',
        kind: 'short',
        minutes: 6,
        title: 'Очередь качества',
        goal: 'На мини-доске konspekt-app выбрать WIP-лимит, прогнать 10 детерминированных дней и увидеть throughput, cycle time и судьбу хрупких задач, а затем пройти ворота DoD по доказательствам (AC vs DoD) и сформулировать одну измеримую правку.',
        keywords: 'Kanban, WIP-лимит, throughput, cycle time, поток, очередь, Definition of Done, DoD, AC, критерии приёмки, ворота качества, хрупкие задачи, konspekt-app',
        context: [
          'WIP — начатые, но не завершённые задачи (в разработке + ждёт тест + тестируется). Throughput — сколько задач сделано за период. Cycle time — время от старта задачи до готовности. Формула Литтла: WIP ≈ throughput × cycle time.',
          'Доска: 6 задач бэклога konspekt-app фиксированного порядка, 2 разработчика и 1 тестировщик, 10 рабочих дней, шаг 0,25 дня. Очередь к тестировщику FIFO. Хрупкие задачи T3 и T6 при очереди на тест больше 2 (включая взятую) получают дефект в релиз.',
          'Эталонные исходы: лимит 2 — 6/6, средний cycle time 2,21 дн., дефектов 0; лимит 3 — 6/6, 2,62, дефектов 0; лимит 4 — 6/6, 2,79, дефект T3 (день 4,25, очередь 3); без лимита — 6/6, 2,83, дефект T3.',
          'AC (критерии приёмки) — условия конкретной задачи; DoD (Definition of Done) — общая планка для всех элементов бэклога. «Done» подтверждается доказательствами по каждому пункту, а не словом «сделано». DoD можно уточнять, но исключение должно быть явным и письменно зафиксированным.'
        ],
        theory: [
          { title: 'WIP-лимит и поток', text: 'В этом наборе лимит 2 не уменьшил throughput (все 6 задач успевали и так), но сократил очередь к тестировщику, средний cycle time и предотвратил дефект хрупкой T3. Меньше WIP — короче цикл и меньше спешки.' },
          { title: 'Хрупкие задачи', text: 'T3 (черновик в localStorage: две вкладки, переполнение) и T6 (XSS в рендере Markdown) — задачи, где спешка QA при очереди > 2 приводит к дефекту в релизе.' },
          { title: 'DoD по доказательствам', text: 'Пять пунктов: независимое ревью; зелёные тесты/линтер в CI (или письменно зафиксированное исключение для статической страницы); AC подтверждены отчётом; офлайн-режим file:// для изменений показа/сборки; README обновлён при изменении поведения.' },
          { title: 'Ложные «готово» и ложные возвраты', text: 'Пропустить задачу без доказательств — ложное «готово»; вернуть задачу, у которой все пункты DoD подтверждены, — ложный возврат. В усложнённом уровне каждый ложный возврат добавляет +1 день к циклу команды.' }
        ],
        hints: [
          'Посмотрите на очередь на тест на 4-й день: при каком лимите она достигает 3 задач?',
          'Какой пункт DoD требует проверки в целевом режиме и на границах, а не только зелёных unit-тестов?',
          'T1 — все пять пунктов подтверждены; T3 — нет проверки двух вкладок/переполнения; T4 — подтверждено всё; T6 — саморевью вместо независимого ревью и нет AC/XSS-теста.'
        ],
        source: 'Занятие-02.md §6.2; §3.5; сверка 31.12.2026',
        modelNote: 'Учебная модель; симуляция детерминирована (40 шагов по 0,25 дня, без случайности) и воспроизводит эталонные значения отчёта 31.12.2026: 2,21 / 2,62 / 2,79 / 2,83 дн., дефект T3 на 4,25-й день при лимите 4 и без лимита.',
        mount: mountQueue
      }
    ]
  });
})();
