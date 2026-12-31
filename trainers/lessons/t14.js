/* Тренажёры занятия 14 «Выпуск, CI/CD и безопасность поставки».
 * Классический скрипт: без сети, без динамического исполнения кода, без внешних зависимостей.
 * Подключается после core.js и dossier-core.js. */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  /* =====================================================================
   *  Общие помощники
   * ===================================================================== */

  function clearNode(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function parseNum(raw) {
    if (typeof raw === 'number') return isFinite(raw) ? raw : NaN;
    var s = String(raw === undefined || raw === null ? '' : raw)
      .replace(/\u00A0/g, ' ').trim().replace(/\s+/g, '').replace(',', '.');
    if (s === '' || !/^[-+]?\d*\.?\d+$/.test(s)) return NaN;
    var v = Number(s);
    return isFinite(v) ? v : NaN;
  }

  function numOrNull(raw) {
    var v = parseNum(raw);
    return isNaN(v) ? null : v;
  }

  function sameSet(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b) || a.length !== b.length) return false;
    var x = a.slice().sort();
    var y = b.slice().sort();
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }

  function findById(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function findValue(list, value) {
    for (var i = 0; i < list.length; i++) if (list[i].value === value) return list[i];
    return null;
  }

  function fmt(v) {
    return String(v).replace('.', ',');
  }

  function levelName(level) {
    return level === 'advanced' ? 'продвинутый' : 'базовый';
  }

  function condText(c, adv) {
    return (adv && c.advText) ? c.advText : c.text;
  }

  function focusEl(el) {
    if (!el) return;
    try { el.focus({ preventScroll: false }); } catch (err) { try { el.focus(); } catch (e2) { /* без фокуса */ } }
  }

  /* =====================================================================
   *  Стили (одним <style> в root, все классы с префиксом .t14-)
   * ===================================================================== */

  var CSS = [
    '.t14-root{display:flex;flex-direction:column;gap:14px;min-width:0;}',
    '.t14-root *{min-width:0;}',
    '.t14-top{display:flex;flex-direction:column;gap:10px;padding:12px 14px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt);}',
    '.t14-levelbar{display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;}',
    '.t14-levelbar-title{font-weight:700;}',
    '.t14-chip{display:inline-flex;align-items:center;gap:6px;min-height:38px;padding:4px 12px;border:1px solid var(--border-strong);border-radius:999px;background:var(--panel);font-weight:600;cursor:pointer;}',
    '.t14-chip.on{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-strong);}',
    '.t14-stepper{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none;}',
    '.t14-stepper li{display:flex;min-width:0;flex:1 1 150px;}',
    '.t14-step{display:flex;flex-direction:column;align-items:flex-start;gap:1px;width:100%;min-height:58px;padding:7px 10px;text-align:left;line-height:1.3;}',
    '.t14-step-kicker{font-size:0.74rem;font-weight:700;letter-spacing:0.03em;text-transform:uppercase;color:var(--muted);}',
    '.t14-step-title{font-size:0.93rem;font-weight:700;}',
    '.t14-step-state{font-size:0.79rem;font-weight:600;color:var(--muted);}',
    '.t14-step.current{border-color:var(--accent);background:var(--accent-soft);}',
    '.t14-step.current .t14-step-state{color:var(--accent-strong);}',
    '.t14-step.passed{border-color:var(--ok-border);background:var(--ok-bg);}',
    '.t14-step.passed .t14-step-state{color:var(--ok);}',
    '.t14-step.failed{border-color:var(--warn-border);background:var(--warn-bg);}',
    '.t14-step.failed .t14-step-state{color:var(--warn);}',
    '.t14-progress{margin:0;}',
    '.t14-round{display:flex;flex-direction:column;gap:12px;min-width:0;}',
    '.t14-round-head{display:flex;flex-direction:column;gap:6px;min-width:0;}',
    '.t14-round-head h2{margin:0;font-size:1.22rem;line-height:1.3;}',
    '.t14-round-head p{margin:0;}',
    '.t14-evidence{display:flex;flex-direction:column;gap:10px;min-width:0;}',
    '.t14-ev-grid{gap:10px;}',
    '.t14-ev-card{padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt);overflow-wrap:anywhere;}',
    '.t14-ev-card h3{margin:0 0 4px;font-size:0.95rem;}',
    '.t14-ev-card p{margin:0 0 4px;font-size:0.92rem;line-height:1.5;}',
    '.t14-ev-card p:last-child{margin-bottom:0;}',
    '.t14-ev-wide{grid-column:1 / -1;}',
    '.t14-ev-card .table-scroll{margin:0 0 6px;background:var(--panel);}',
    '.t14-table.dossier-table{min-width:0;width:100%;font-size:0.88rem;margin:0;}',
    '.t14-table.dossier-table th,.t14-table.dossier-table td{padding:6px 8px;overflow-wrap:anywhere;}',
    '.t14-table.dossier-table thead th{white-space:normal;}',
    '.t14-table.dossier-table caption{font-size:0.9rem;padding:8px 10px;}',
    '.t14-form{display:flex;flex-direction:column;gap:12px;min-width:0;}',
    '.t14-fieldset{border:1px solid var(--border);border-radius:10px;padding:10px 12px 12px;margin:0;min-width:0;}',
    '.t14-fieldset>legend{padding:0 6px;font-weight:700;font-size:0.98rem;}',
    '.t14-fs-note{margin:0 0 8px;font-size:0.88rem;color:var(--muted);}',
    '.t14-options{display:flex;flex-direction:column;gap:7px;}',
    '.t14-option{display:flex;align-items:flex-start;gap:9px;padding:8px 10px;border:1px solid var(--border);border-radius:9px;background:var(--panel);cursor:pointer;line-height:1.45;overflow-wrap:anywhere;}',
    '.t14-option:hover{border-color:var(--border-strong);}',
    '.t14-option.on{border-color:var(--accent);background:var(--accent-soft);}',
    '.t14-option input{margin-top:3px;}',
    '.t14-option-body{display:flex;flex-direction:column;gap:2px;min-width:0;flex:1 1 auto;}',
    '.t14-option-main{font-weight:600;font-size:0.94rem;}',
    '.t14-option-sub{display:block;color:var(--muted);font-size:0.85rem;font-weight:400;}',
    '.t14-fields{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;}',
    '.t14-fields .field.full{grid-column:1 / -1;}',
    '.t14-actions{display:flex;flex-wrap:wrap;gap:8px;align-items:center;}',
    '.t14-feedback{display:flex;flex-direction:column;gap:8px;outline:none;}',
    '.t14-feedback:empty{display:none;}',
    '.t14-feedback .error-box,.t14-feedback .ok-box,.t14-feedback .warn-box{margin:0;}',
    '.t14-feedback-title{margin:0 0 4px;font-weight:700;}',
    '.t14-feedback ul{margin:6px 0 0;padding-left:20px;}',
    '.t14-feedback li{margin:0 0 4px;}',
    '.t14-order{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px;align-items:start;}',
    '.t14-bank{display:flex;flex-direction:column;gap:6px;}',
    '.t14-bank-item{display:flex;align-items:flex-start;gap:8px;padding:7px 9px;border:1px solid var(--border);border-radius:8px;background:var(--panel);cursor:pointer;line-height:1.4;overflow-wrap:anywhere;}',
    '.t14-bank-item:hover{border-color:var(--border-strong);}',
    '.t14-bank-item input{margin-top:3px;}',
    '.t14-bank-text{display:flex;flex-direction:column;gap:2px;min-width:0;}',
    '.t14-bank-label{font-size:0.9rem;font-weight:600;}',
    '.t14-order-listwrap{min-width:0;}',
    '.t14-order-list{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px;}',
    '.t14-order-item{display:flex;flex-direction:column;gap:6px;padding:8px 9px;border:1px solid var(--accent-border);border-radius:8px;background:var(--panel-alt);overflow-wrap:anywhere;}',
    '.t14-order-head{display:flex;gap:6px;align-items:flex-start;}',
    '.t14-order-pos{font-weight:700;flex:0 0 auto;}',
    '.t14-order-text{font-size:0.9rem;flex:1 1 auto;overflow-wrap:anywhere;}',
    '.t14-order-btns{display:flex;flex-wrap:wrap;gap:6px;}',
    '.t14-mini{min-height:34px;padding:4px 10px;font-size:0.84rem;}',
    '.t14-order-empty{margin:0;font-size:0.88rem;color:var(--muted);}',
    '.t14-list-title{margin:0 0 6px;font-size:0.86rem;color:var(--muted);font-weight:600;}',
    '.t14-charter{border:1px solid var(--border);border-radius:10px;background:var(--panel-alt);padding:8px 12px;}',
    '.t14-charter summary{font-weight:700;min-height:36px;cursor:pointer;}',
    '.t14-charter ol{margin:6px 0 0;padding-left:20px;font-size:0.92rem;line-height:1.55;}',
    '.t14-charter li{margin:0 0 5px;}',
    '.t14-review{display:flex;flex-direction:column;gap:10px;}',
    '.t14-rev-block{padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt);}',
    '.t14-rev-block h3{margin:0 0 4px;font-size:0.95rem;}',
    '.t14-rev-block p{margin:0 0 4px;font-size:0.92rem;line-height:1.5;}',
    '.t14-rev-list,.t14-rev-order{margin:4px 0 0;padding-left:20px;font-size:0.92rem;line-height:1.5;}',
    '.t14-rev-list li,.t14-rev-order li{margin:0 0 5px;overflow-wrap:anywhere;}',
    '.t14-scenario{display:flex;flex-direction:column;gap:8px;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt);}',
    '.t14-scenario h3{margin:0;font-size:1rem;}',
    '.t14-scenario p{margin:0;font-size:0.92rem;line-height:1.5;}',
    '.t14-trace{margin:4px 0 0;padding:8px 10px;border:1px solid var(--border);border-radius:8px;background:var(--panel);font-size:0.86rem;line-height:1.5;list-style:none;display:flex;flex-direction:column;gap:4px;overflow-wrap:anywhere;}',
    '.t14-trace li{padding-left:10px;border-left:3px solid var(--border-strong);}',
    '.t14-trace li.t14-st-ok{border-left-color:var(--ok-border);color:var(--ok);}',
    '.t14-trace li.t14-st-bad{border-left-color:var(--err-border);color:var(--err);}',
    '.t14-trace li.t14-st-skip{border-left-color:var(--border);color:var(--muted);}',
    '.t14-trace li.t14-st-info{border-left-color:var(--info-border);color:var(--info);}',
    '.t14-tag{font-weight:700;margin-right:4px;}',
    '.t14-subhead{margin:12px 0 0;font-size:0.98rem;}',
    '@media (max-width:760px){.t14-fields,.t14-order{grid-template-columns:minmax(0,1fr);}}',
    '@media (max-width:480px){.t14-stepper li{flex-basis:100%;}.t14-step{min-height:46px;}.t14-actions .btn{flex:1 1 auto;}}'
  ].join('\n');

  /* =====================================================================
   *  Виджет «банк карточек → упорядоченный список» (без drag-and-drop)
   * ===================================================================== */

  function makeOrderWidget(h, opts) {
    var bank = opts.bank || [];
    var byId = {};
    bank.forEach(function (b) { byId[b.id] = b; });
    var order = [];
    (opts.selected || []).forEach(function (id) {
      if (byId[id] && order.indexOf(id) === -1) order.push(id);
    });
    var checkEls = {};
    var bankBox = h('div', { class: 't14-bank' });
    var listEl = h('ol', { class: 't14-order-list', 'aria-label': opts.listLabel || 'Выбранный порядок' });
    var emptyEl = h('p', { class: 't14-order-empty' }, opts.emptyText || 'Пока ничего не выбрано.');
    var listTitle = h('p', { class: 't14-list-title' });
    var listWrap = h('div', { class: 't14-order-listwrap' }, listTitle, emptyEl, listEl);
    var wrap = h('div', { class: 't14-order' }, bankBox, listWrap);

    bank.forEach(function (item) {
      var cid = opts.idPrefix + '-' + item.id;
      var cb = h('input', { type: 'checkbox', id: cid, checked: order.indexOf(item.id) !== -1 });
      cb.addEventListener('change', function () {
        if (cb.checked) {
          if (order.indexOf(item.id) === -1) order.push(item.id);
        } else {
          order = order.filter(function (x) { return x !== item.id; });
        }
        changed();
      });
      checkEls[item.id] = cb;
      bankBox.appendChild(h('label', { class: 't14-bank-item', for: cid },
        cb,
        h('span', { class: 't14-bank-text' },
          h('span', { class: 't14-bank-label' }, item.label),
          item.note ? h('span', { class: 't14-option-sub' }, item.note) : null
        )
      ));
    });

    function updateTitle() {
      listTitle.textContent = (opts.listTitle || 'Порядок') + ' · выбрано ' + order.length + ' из ' + bank.length;
    }

    function focusAfterMove(id, pref) {
      var tries = pref === 'up' ? ['up:' + id, 'down:' + id, 'rm:' + id] : ['down:' + id, 'up:' + id, 'rm:' + id];
      for (var i = 0; i < tries.length; i++) {
        var el = listEl.querySelector('[data-fk="' + tries[i] + '"]');
        if (el && !el.disabled) { focusEl(el); return; }
      }
    }

    function renderList() {
      clearNode(listEl);
      order.forEach(function (id, idx) {
        var item = byId[id];
        var up = h('button', { type: 'button', class: 'btn t14-mini', dataset: { fk: 'up:' + id }, 'aria-label': 'Переместить выше: ' + item.label, disabled: idx === 0 }, '↑ вверх');
        var down = h('button', { type: 'button', class: 'btn t14-mini', dataset: { fk: 'down:' + id }, 'aria-label': 'Переместить ниже: ' + item.label, disabled: idx === order.length - 1 }, '↓ вниз');
        var rm = h('button', { type: 'button', class: 'btn t14-mini', dataset: { fk: 'rm:' + id }, 'aria-label': 'Убрать из порядка: ' + item.label }, 'Убрать');
        up.addEventListener('click', function () {
          if (idx === 0) return;
          var t = order[idx - 1]; order[idx - 1] = order[idx]; order[idx] = t;
          changed();
          focusAfterMove(id, 'up');
        });
        down.addEventListener('click', function () {
          if (idx === order.length - 1) return;
          var t = order[idx + 1]; order[idx + 1] = order[idx]; order[idx] = t;
          changed();
          focusAfterMove(id, 'down');
        });
        rm.addEventListener('click', function () {
          order = order.filter(function (x) { return x !== id; });
          if (checkEls[id]) checkEls[id].checked = false;
          changed();
          if (checkEls[id]) focusEl(checkEls[id]);
        });
        listEl.appendChild(h('li', { class: 't14-order-item' },
          h('div', { class: 't14-order-head' },
            h('span', { class: 't14-order-pos', 'aria-hidden': 'true' }, (idx + 1) + '.'),
            h('span', { class: 't14-order-text' }, item.label)
          ),
          h('div', { class: 't14-order-btns' }, up, down, rm)
        ));
      });
      emptyEl.hidden = order.length > 0;
      listEl.hidden = order.length === 0;
    }

    function changed() {
      renderList();
      updateTitle();
      if (typeof opts.onChange === 'function') opts.onChange(order.slice());
    }

    renderList();
    updateTitle();
    wrap.getValue = function () { return order.slice(); };
    return wrap;
  }

  /* =====================================================================
   *  t14-release-council — данные
   * ===================================================================== */

  var COUNCIL_ORDER = ['r1', 'r2', 'r3', 'r4'];
  var COUNCIL_LEVELS = ['base', 'advanced'];

  var COUNCIL_RULES = [
    'R1. Необратимое изменение данных (миграция без обратного скрипта) без проверки на копии, проверки старых ссылок и испытанного восстановления — блокирующее условие: версия не допускается (hold).',
    'R2. Порог остановки: доля ошибок v2.3 за окно ≥ 1,0% → расширение доли запрещено. Если выборка меньше плановой (≈299 попыток на v2.3), вывод «v2.3 хуже v2.2» не делается, но правило остановки действует.',
    'R3. Первое превышение без подтверждённого вреда: оставить текущую долю 10% и разобрать ошибки. Повторное превышение, превышение на плановом объёме (≥ 299 попыток на v2.3) или вред данным → перевести новые запросы v2.3 на 0% флагом.',
    'R4. Порог расширения: расширять долю можно только при доле ошибок v2.3 < 1,0%, не менее ≈299 попытках на v2.3 (при канарейке 10% это ≈2 990 запросов всего), отсутствии дублей и повреждения данных.',
    'R5. SLO 99,9%: допустимая доля ошибок — 0,1%. Доля ошибок v2.3 выше 1% нарушает и порог остановки, и SLO.',
    'R6. Откат кода ≠ восстановление данных. При необратимой миграции: остановить запись через v2.3, сохранить журнал миграции, восстановить адреса и применить дельту, затем проверить. Копия 10:00 не содержит публикаций после 10:00.',
    'R7. Feature flag переключает маршрутизацию (v2.3 → 0% за ≤ 2 мин), но не отменяет миграцию при старте и не восстанавливает адреса.',
    'R8. Зелёный Verify подтверждает только проверки пайплайна: он не проверяет миграцию, старые ссылки и восстановление. Мягкие условия (M-217, нагрузка) закрываются исправлением или ограниченным исключением со сроком.'
  ];

  var COUNCIL_CHECKLIST = [
    { id: 'c1', text: 'Я опираюсь на свидетельства из карточки, а не на общие слова «всё плохо» или «всё зелёное».' },
    { id: 'c2', text: 'Я проверил(а), какое условие обязательное, а какое — рекомендательное, и посчитал(а) последствие неверного шага.' },
    { id: 'c3', text: 'Мой вывод согласуется с уставом совета, и я могу назвать условие пересмотра решения.' }
  ];

  var COUNCIL_ROUNDS = {
    r1: {
      id: 'r1',
      short: 'Допуск',
      label: 'Раунд 1. Допуск до выпуска',
      intro: 'Совет впервые видит пакет свидетельств о готовности v2.3 «Движка курсов». Решите, допускать ли версию к канарейке 10%, и отметьте условия, без которых повторное рассмотрение невозможно.',
      decisionNote: 'Выберите один вердикт совета.',
      conditionsNote: 'Отметьте только обязательные условия повторного допуска. В банке 10 условий, лишние — дистракторы.',
      shortOk: 'Допуск отложен (hold), назначены четыре обязательных условия C1–C4: проверка миграции и старых ссылок на копии, испытание восстановления, закрытие M-217 и нагрузочной проверки.',
      ruleHint: 'Необратимая миграция 4 280 публикаций без проверки на копии, старых ссылок и восстановления — блокирующее условие (R1). M-217 и нагрузка — мягкие условия: они входят в условия повторного допуска и закрываются исправлением или ограниченным исключением со сроком.',
      correctDecision: 'hold',
      decisions: [
        { value: 'release', label: 'release — допустить 2.3 к канарейке 10%', why: 'Неверно: необратимая миграция не проверена.', consequence: '4 280 старых ссылок под угрозой: миграция перепишет адреса при старте v2.3, а 90% трафика идёт на v2.2, который может не прочитать новые адреса.' },
        { value: 'limited', label: 'limited — допустить с исключением по необратимой миграции', why: 'Неверно: исключение по необратимой миграции недопустимо.', consequence: 'Исключение по необратимой миграции: при откате кода старые ссылки не восстановятся — данные уже переписаны, обратного скрипта нет.' },
        { value: 'hold', label: 'hold — отложить до выполнения условий', why: 'Необратимая миграция 4 280 публикаций без проверки на копии, старых ссылок и восстановления — блокирующее условие (R1). M-217 и нагрузка — мягкие условия, но они входят в условия повторного допуска.', consequence: '' },
        { value: 'fix', label: 'fix — откатить 2.3 и не рассматривать допуск', why: 'Неверно: откат не заменяет условия повторного допуска.', consequence: 'Откат 2.3 — не решение совета: он не заменяет условия повторного допуска. Нужно отложить выпуск и назначить проверяемые условия (C1–C4).' }
      ],
      conditions: [
        { id: 'C1', correct: true, text: 'Проверить старые и новые ссылки после миграции на копии базы в обеих версиях (A и B).', why: 'Миграция переписывает адреса 4 280 публикаций; без проверки на копии неизвестно, откроются ли старые ссылки.' },
        { id: 'C2', correct: true, text: 'Испытать восстановление адресов/базы на копии и убедиться, что старые ссылки и новые публикации читаются.', why: 'Обратного скрипта нет, восстановление не тренировались — план восстановления нужно проверить на копии.' },
        { id: 'C3', correct: true, text: 'Оценить последствия M-217, исправить и повторить тест или согласовать ограниченное исключение со сроком.', why: 'M-217 меняет текст публикации; влияние не оценено — мягкое условие, закрывается исправлением или исключением со сроком.' },
        { id: 'C4', correct: true, text: 'Задать пороги и провести 5-кратную нагрузку и 8-часовую выдержку либо согласовать исключение со сроком.', why: 'p95 0,94 с измерен только при обычной нагрузке; пик 5× и ночное окно не проверялись.' },
        { id: 'D1', correct: false, text: 'Поднять порог p95 до 1,2 с.', advText: 'Пересмотреть порог p95: 0,94 с близко к 1,0 с — поднять лимит до 1,2 с.', why: 'Порог уже соблюдён: 0,94 с ≤ 1,0 с. Проблема не в пороге, а в непроверенных пике и выдержке.' },
        { id: 'D2', correct: false, text: 'Включить feature flag и выключить новую функцию.', advText: 'Включить feature flag новой функции и выключить её для всех — тогда миграция не выполнится.', why: 'Флаг не отменяет миграцию при старте: V14_migrate_urls выполнится на каждом экземпляре v2.3.' },
        { id: 'D3', correct: false, text: 'Увеличить долю канарейки до 25%.', why: 'Расширять долю до проверки миграции и выполнения условий повторного допуска нельзя.' },
        { id: 'D4', correct: false, text: 'Добавить 13 модульных тестов.', why: 'Модульные тесты уже 13/13; они не проверяют миграцию данных и старые ссылки.' },
        { id: 'D5', correct: false, text: 'Откатить README через git revert.', why: 'Не связано с миграцией и допуском 2.3.' },
        { id: 'D6', correct: false, text: 'Дождаться зелёного Verify на main.', why: 'Verify и так зелёный — он не проверяет миграцию, старые ссылки и восстановление.' }
      ],
      selects: [
        { key: 'blocker', label: 'Что блокирует допуск 2.3?', correct: 'migration', options: [
          { value: 'migration', label: 'Необратимая миграция 4 280 публикаций без проверки на копии, старых ссылок и восстановления', why: 'Это блокирующее условие R1.' },
          { value: 'm217', label: 'M-217: CRLF перед заголовком превращается в один перевод строки', why: 'M-217 важно, но это мягкое условие: закрывается исправлением или ограниченным исключением со сроком.' },
          { value: 'p95', label: 'p95 0,94 с при лимите 1,0 с', why: 'Порог соблюдён; не проверены только 5-кратная нагрузка и 8-часовая выдержка.' },
          { value: 'sast', label: '2 medium-находки SAST', why: '0 high/critical; medium-находки не блокируют допуск.' }
        ] },
        { key: 'soft', label: 'Какова роль M-217 и непроведённой нагрузки?', correct: 'soft', options: [
          { value: 'soft', label: 'Мягкие условия: входят в условия повторного допуска, закрываются исправлением или ограниченным исключением со сроком', why: 'Они не блокируют допуск сами по себе, но без них повторное рассмотрение неполно.' },
          { value: 'ignore', label: 'Их можно игнорировать: остальные тесты зелёные', why: 'Зелёные тесты не закрывают открытый дефект и непроверенный режим нагрузки.' },
          { value: 'forever', label: 'Они блокируют допуск навсегда', why: 'Блокирует необратимая миграция; мягкие условия закрываются исправлением или исключением со сроком.' },
          { value: 'flag', label: 'Их закрывает feature flag', why: 'Флаг не отменяет миграцию и не закрывает дефект M-217.' }
        ] }
      ],
      numbers: []
    },

    r2: {
      id: 'r2',
      short: 'Канарейка 10%',
      label: 'Раунд 2. Канарейка 10%: первое окно',
      intro: 'Условия повторного допуска закрыты, v2.3 пущена канарейкой на 10% запросов. Прошло первое окно наблюдения. Посчитайте доли ошибок по версиям и решите, что делать с долей v2.3.',
      decisionNote: 'Выберите одно решение совета.',
      conditionsNote: 'Отметьте обязательные условия и действия для следующего шага. Лишние варианты — дистракторы.',
      shortOk: 'Канарейка остаётся на 10%: доля ошибок v2.3 1,33% ≥ 1% — расширение запрещено; 150 < 299 — «v2.3 хуже v2.2» ещё не доказано; обе ошибки разбираются.',
      ruleHint: 'Порог 1% применяется к доле ошибок v2.3 (2 из 150 = 1,33%), а не ко всей выборке окна (2 из 1 500 = 0,13%). 1,33% ≥ 1% → расширение запрещено (R2); 150 < 299 → различие версий не доказано, но правило остановки действует; подтверждённого вреда нет → долю 10% оставляем и разбираем ошибки (R3).',
      correctDecision: 'limited',
      decisions: [
        { value: 'release', label: 'release — расширить канарейку v2.3 до 100%', why: 'Неверно: порог остановки превышен.', consequence: 'Расширение до 100% при 1,33% (и подтверждённых затем 3,9%) → на 10 000 запросов ≈390 ошибок, SLO 99,9% нарушен в 39 раз; условие остановки проигнорировано.' },
        { value: 'limited', label: 'limited — оставить канарейку 10% и разобрать обе ошибки v2.3', why: '1,33% ≥ 1%: расширение запрещено (R2). Подтверждённого вреда данным нет, 150 < 299 — «v2.3 хуже v2.2» ещё не доказано, поэтому долю оставляем 10% и разбираем ошибки (R3).', consequence: '' },
        { value: 'hold', label: 'hold — немедленно перевести v2.3 на 0% и восстановить базу из копии 10:00', why: 'Неверно: подтверждённого вреда нет, а восстановление из копии потеряет данные.', consequence: 'Полный откат и восстановление из копии 10:00 без признаков повреждения данных: теряются публикации после 10:00, причина 2 ошибок не разобрана.' },
        { value: 'fix', label: 'fix — выпустить исправление 2.3.1 сразу на 100% в обход канарейки', why: 'Неверно: причина ошибок не найдена.', consequence: 'Выпуск 2.3.1 на 100% в обход канарейки: причина ошибок не найдена, SLO 99,9% и условия отката нарушены.' }
      ],
      conditions: [
        { id: 'K1', correct: true, text: 'Разобрать обе ошибки v2.3 и установить причину.', why: 'Без разбора причин расширение или исправление будет угадыванием.' },
        { id: 'K2', correct: true, text: 'Не расширять долю v2.3, пока доля ошибок ≥ 1% за окно.', why: 'Порог остановки 1% превышен: 1,33% ≥ 1% (R2).' },
        { id: 'K3', correct: true, text: 'Накопить не менее ≈299 попыток на v2.3 (≈2 990 запросов при канарейке 10%), прежде чем сравнивать версии.', why: 'При 150 попытках шанс увидеть хотя бы одну ошибку при истинной частоте 1% — лишь ≈78%; для 95% нужно ≈299 попыток (R4).' },
        { id: 'K4', correct: true, advOnly: true, text: 'Проверить разрез по размеру файла и типу запроса за тот же период, прежде чем приписывать дефект версии.', why: 'Обе ошибки v2.3 — на файлах > 5 МБ; у v2.2 на таких же файлах 2 ошибки из 40 (5%). Без разреза нельзя приписывать дефект версии.' },
        { id: 'K5', correct: false, text: 'Поднять порог p95 до 1,2 с, чтобы снять вопрос производительности.', why: 'Порог p95 уже соблюдён; к порогу остановки 1% это не относится.' },
        { id: 'K6', correct: false, text: 'Сравнить общую долю ошибок окна 0,13% с порогом 1% и продолжить расширение.', why: 'Общая доля мала из-за большого знаменателя v2.2; порог применяется к доле ошибок v2.3 (1,33%).' },
        { id: 'K7', correct: false, text: 'Увеличить долю v2.3 до 25%, чтобы быстрее накопить статистику.', why: 'Пока доля ошибок v2.3 ≥ 1%, расширять долю запрещено (R2).' },
        { id: 'K8', correct: false, text: 'Откатить README через git revert.', why: 'Не связано с ошибками канарейки.' },
        { id: 'K9', correct: false, text: 'Дождаться зелёного Verify на main.', why: 'Verify уже зелёный; он не проверяет поведение канарейки.' }
      ],
      selects: [
        { key: 'evidence', label: 'Ключевое свидетельство для решения', correct: 'stop', options: [
          { value: 'stop', label: 'Доля ошибок v2.3 — 1,33% ≥ 1%: порог остановки расширения сработал', why: '2 ÷ 150 × 100 = 1,33% ≥ 1%.' },
          { value: 'overall', label: 'Общая доля ошибок окна 0,13% < 1%: порог не сработал', why: 'Порог применяется к доле ошибок v2.3, а не ко всему сервису; общая доля маскирует проблему v2.3.' },
          { value: 'a', label: 'Доля ошибок v2.2 — 0,49% ниже 1%: расширение разрешено', why: 'Сравнивать с порогом нужно долю ошибок v2.3, а не v2.2.' },
          { value: 'two', label: '2 ошибки — мало, порог 1% не применяется', why: 'Порог — доля, а не абсолютное число ошибок; 2/150 = 1,33% ≥ 1%.' }
        ] },
        { key: 'inference', label: 'Что этот расчёт не доказывает', correct: 'notproven', options: [
          { value: 'notproven', label: '1,33% не доказывает, что v2.3 хуже v2.2 (150 < 299 попыток), но правило остановки всё равно срабатывает', why: 'Выборка 150 меньше ≈299; вывод о превосходстве одной версии над другой не делается, но порог остановки действует.' },
          { value: 'proves', label: '1,33% доказывает, что v2.3 хуже v2.2', why: 'На 150 попытках 95% интервал широк; для 95% шанса увидеть ошибку при частоте 1% нужно ≈299 попыток.' },
          { value: 'few', label: 'Ошибок 2 — это мало, чтобы что-то решать; правило можно не применять', why: 'Правило остановки действует независимо от того, доказана ли разница между версиями.' },
          { value: 'overall', label: '0,13% по всем попыткам ниже 1%, значит можно расширять', why: 'Общая доля считается по общему знаменателю и не заменяет долю v2.3.' }
        ] },
        { key: 'confounder', label: 'Обе ошибки v2.3 — на файлах > 5 МБ; у v2.2 на файлах > 5 МБ 2 ошибки из 40 (5%). Что делать?', correct: 'split', advOnly: true, options: [
          { value: 'split', label: 'Сравнить сопоставимые группы: сделать разрез по размеру файла и типу запроса за тот же период', why: 'Без разреза нельзя приписывать дефект версии: на файлах > 5 МБ у v2.2 тоже 5%.' },
          { value: 'tests', label: 'Добавить 13 модульных тестов', why: 'Модульные тесты уже 13/13 и не проверяют гипотезу о размере файла.' },
          { value: 'redeploy', label: 'Повторить deploy', why: 'Деплой не влияет на распределение ошибок по размеру файла.' },
          { value: 'worse', label: 'Признать v2.3 хуже v2.2 на всех файлах', why: 'Без сравнения сопоставимых групп нельзя приписывать дефект версии: на файлах > 5 МБ у v2.2 тоже 5%.' }
        ] }
      ],
      numbers: [
        { key: 'v23', label: 'Доля ошибок v2.3 в окне канарейки, % (2 из 150)', answer: 1.33, tol: 0.02, hint: '2 ÷ 150 × 100' },
        { key: 'v22base', label: 'Доля ошибок v2.2 до выпуска, % (14 из 2 850)', answer: 0.49, tol: 0.02, hint: '14 ÷ 2 850 × 100' },
        { key: 'overall', label: 'Общая доля ошибок в окне канарейки, % (2 из 1 500)', answer: 0.13, tol: 0.02, hint: '2 ÷ 1 500 × 100' },
        { key: 'minB', label: 'Минимум попыток на v2.3, чтобы при истинной частоте 1% с вероятностью 95% увидеть хотя бы одну ошибку', answer: 299, tol: 2, advOnly: true, hint: 'n ≥ ln(0,05) / ln(0,99)' },
        { key: 'total10', label: 'Сколько всего запросов нужно для этого при канарейке 10%', answer: 2990, tol: 30, advOnly: true, hint: 'n(B) ÷ 0,10' }
      ]
    },

    r3: {
      id: 'r3',
      short: 'Сигнал 3,9%',
      label: 'Раунд 3. Сигнал 3,9%: расширенное окно',
      intro: 'Канарейка осталась на 10%, ошибки разбирались. Следующий срез за 2 часа дал 10 000 запросов. Посчитайте доли и решите, можно ли расширять выпуск и что делать с трафиком v2.3.',
      decisionNote: 'Выберите одно решение совета.',
      conditionsNote: 'Отметьте обязательные действия после этого среза. Лишние варианты — дистракторы.',
      shortOk: 'Расширение остановлено, новые запросы v2.3 переводятся на 0% флагом (≤ 2 мин): 3,9% ≥ 1% подтверждено на 1 000 попытках; SLO 99,9% нарушен; данные не повреждены, поэтому восстановление из копии не требуется.',
      ruleHint: '39 из 1 000 = 3,9% ≥ 1% на плановом объёме (1 000 > 299) — подтверждённое превышение, а не первое. По R3 новые запросы v2.3 переводятся на 0% флагом (≤ 2 мин, R7). 3,9% в 39 раз выше допустимых 0,1% по SLO 99,9% (R5). Признаков повреждения данных нет: флаг останавливает ошибки, не трогая данные.',
      correctDecision: 'hold',
      decisions: [
        { value: 'release', label: 'release — расширить v2.3 до 100%: 10% канарейки мало для статистики', why: 'Неверно: 3,9% ≥ 1% подтверждено на плановом объёме.', consequence: 'v2.3 на 100% при 3,9% ошибок: SLO 99,9% (допустимо 0,1%) нарушен в 39 раз; 390 ошибок на 10 000 запросов; условие остановки проигнорировано.' },
        { value: 'limited', label: 'limited — оставить 10% и продолжить наблюдение', why: 'Неверно: это уже подтверждённое превышение на плановом объёме.', consequence: 'На плановом объёме 1 000 попыток v2.3 подтверждено 3,9% ≥ 1% — правило требует перевести новые запросы на v2.2 флагом; ожидание добавляет ошибки.' },
        { value: 'hold', label: 'hold — остановить расширение и перевести новые запросы v2.3 на 0% флагом, разобрать ошибки', why: '3,9% ≥ 1% подтверждено на 1 000 попытках (больше 299); SLO 99,9% нарушен; флаг переводит v2.3 на 0% за ≤ 2 мин (R3, R7). Признаков повреждения данных нет, поэтому восстановление из копии не требуется.', consequence: '' },
        { value: 'fix', label: 'fix — откатить v2.3 и восстановить базу из копии 10:00', why: 'Неверно: данных о повреждении нет, копия потеряет публикации после 10:00.', consequence: 'Восстановление из копии 10:00 без признаков повреждения: теряются публикации после 10:00; для остановки ошибок достаточно флага v2.3 → 0% за ≤ 2 мин.' }
      ],
      conditions: [
        { id: 'M1', correct: true, text: 'Перевести флаг v2.3 на 0% (≤ 2 мин) и убедиться, что новые запросы идут только в v2.2.', why: 'Подтверждённое превышение на плановом объёме — сигнал перевести новые запросы v2.3 на 0% (R3); флаг доступен и быстрее отката кода.' },
        { id: 'M2', correct: true, text: 'Не расширять v2.3 до 100% и не возвращать долю, пока доля ошибок ≥ 1% и причина не устранена.', why: 'Порог остановки 1% превышен: 3,9% ≥ 1% (R2).' },
        { id: 'M3', correct: true, text: 'Сохранить данные окна (10 000 запросов, 39 ошибок) и журналы для разбора причины 5xx.', why: 'Без сохранённых свидетельств разбор причины и повторный допуск невозможны.' },
        { id: 'M4', correct: true, advOnly: true, text: 'Зафиксировать, что доля ошибок сервиса 0,42% за окно выше допустимых 0,1% по SLO 99,9% (4,2×), и открыть разбор инцидента.', why: '42 ошибки на 10 000 запросов = 0,42% > 0,1%: окно расходует бюджет SLO в 4,2 раза быстрее (burn rate 4,2×).' },
        { id: 'M5', correct: false, text: 'Восстановить базу из копии 10:00.', why: 'Признаков повреждения данных нет; копия 10:00 потеряла бы более поздние публикации.' },
        { id: 'M6', correct: false, text: 'Поднять порог остановки до 5%, чтобы не останавливать выпуск.', why: 'Порог 1% — условие допуска; его изменение задним числом нарушает условия отката.' },
        { id: 'M7', correct: false, text: 'Оставить 10% без изменений: выборка уже достаточна, можно ждать.', why: 'Выборка достаточна как раз для вывода, что 3,9% ≥ 1%: правило требует снизить долю v2.3 до 0%.' },
        { id: 'M8', correct: false, text: 'Откатить README через git revert.', why: 'Не связано с инцидентом.' },
        { id: 'M9', correct: false, text: 'Перезапустить deploy-pages, чтобы пересобрать сайт.', why: 'Пайплайн не влияет на долю ошибок v2.3.' }
      ],
      selects: [
        { key: 'meaning', label: 'Что означает 3,9% на 1 000 попытках v2.3?', correct: 'confirmed', options: [
          { value: 'confirmed', label: 'Порог 1% превышен на плановом объёме (1 000 > 299): расширение запрещено, новые запросы v2.3 переводятся на 0%', why: '39/1 000 = 3,9% ≥ 1%; выборка 1 000 больше требуемых ≈299.' },
          { value: 'noise', label: 'Это статистический шум: 39 ошибок из 1 000 можно не учитывать', why: '39/1 000 = 3,9% при пороге 1%; выборка 1 000 больше требуемых ≈299.' },
          { value: 'overall', label: 'Общая доля 0,42% ниже 1% — можно продолжать канарейку', why: 'Общая доля 0,42% маскирует v2.3 и сама выше SLO 99,9% в 4,2 раза; порог 1% применяется к доле ошибок v2.3 (3,9%).' },
          { value: 'restore', label: 'Нужно немедленно восстановить базу из копии 10:00', why: 'Данных о повреждении нет; восстановление из копии потеряет публикации после 10:00; для остановки достаточно флага.' }
        ] }
      ],
      numbers: [
        { key: 'v23', label: 'Доля ошибок v2.3 в окне, % (39 из 1 000)', answer: 3.9, tol: 0.05, hint: '39 ÷ 1 000 × 100' },
        { key: 'overall', label: 'Доля ошибок сервиса в окне, % (42 из 10 000)', answer: 0.42, tol: 0.01, hint: '(39 + 3) ÷ 10 000 × 100' },
        { key: 'sloRatio', label: 'Burn rate v2.3: во сколько раз доля ошибок v2.3 (3,9%) выше допустимой доли 0,1% по SLO 99,9%?', answer: 39, tol: 0.5, advOnly: true, hint: '3,9 ÷ 0,1' },
        { key: 'burnService', label: 'Burn rate сервиса: во сколько раз доля ошибок сервиса в окне выше допустимой доли 0,1% по SLO 99,9%?', answer: 4.2, tol: 0.05, advOnly: true, hint: 'доля ошибок сервиса ÷ 0,1' }
      ]
    },

    r4: {
      id: 'r4',
      short: 'Данные',
      label: 'Раунд 4. Повреждение данных после миграции',
      intro: 'После остановки расширения выяснилось: 3 публикации, сохранённые через v2.3, получили новые адреса, а v2.2 отдаёт 404 на их старые ссылки. Выберите решение, отметьте обязательные шаги и расставьте их по порядку.',
      decisionNote: 'Выберите одно решение совета.',
      conditionsNote: 'Отметьте обязательные шаги (лишние не выбирайте) и расставьте их в правильном порядке кнопками «вверх» и «вниз» в списке справа.',
      shortOk: 'Запись через v2.3 остановлена, журнал миграции сохранён, исходные адреса восстановлены с дельтой для 3 публикаций, старые ссылки и публикация 10:15 проверены — только затем запись возобновлена (S1 → S2 → S3 → S4).',
      ruleHint: 'Откат кода не восстанавливает данные, а копия 10:00 теряет публикацию 10:15. Сначала остановите запись через v2.3 (S1), затем сохраните журнал и зафиксируйте 3 публикации (S2), восстановите адреса из журнала и примените дельту (S3), проверьте старые ссылки и публикацию 10:15 (S4) — и только потом возобновляйте запись (R6).',
      correctDecision: 'hold',
      orderRequired: ['S1', 'S2', 'S3', 'S4'],
      decisions: [
        { value: 'release', label: 'release — расширить канарейку до 25% и посмотреть, повторятся ли 404', why: 'Неверно: расширение при повреждённых данных недопустимо.', consequence: 'Расширение при повреждённых данных: каждая публикация через v2.3 переписывает адреса, старые ссылки продолжают отдавать 404.' },
        { value: 'limited', label: 'limited — откатить код на v2.2 и открыть запись', why: 'Неверно: v2.2 не читает новые адреса, а откат кода не меняет данные.', consequence: 'v2.2 не читает новые адреса: 3 публикации недоступны; при следующем старте v2.3 V14_migrate_urls снова перепишет адреса. Откат кода не восстанавливает данные.' },
        { value: 'hold', label: 'hold — остановить запись через v2.3 и восстановить адреса по журналу, затем проверить', why: 'Сначала остановить запись (флаг v2.3 → 0%), сохранить журнал, восстановить исходные адреса и применить дельту, затем проверить старые ссылки и публикацию 10:15 и возобновить запись (R6).', consequence: '' },
        { value: 'fix', label: 'fix — восстановить базу из резервной копии 10:00', why: 'Неверно: копия 10:00 не содержит публикацию 10:15 и всё, что записано после 10:00.', consequence: 'Восстановление из копии 10:00 теряет публикацию 10:15 и всё, что записано после 10:00; журнал миграции позволяет сохранить все 3 публикации.' }
      ],
      conditions: [
        { id: 'S1', correct: true, order: 1, text: 'Немедленно прекратить запись через v2.3: перевести трафик на v2.2 и остановить фоновые записи v2.3.', why: 'Пока v2.3 пишет, каждая публикация добавляет новые адреса; сначала остановить запись.' },
        { id: 'S2', correct: true, order: 2, text: 'Сохранить журнал миграции и зафиксировать 3 затронутые публикации, включая опубликованную в 10:15.', why: 'Журнал — единственный источник соответствия старых и новых адресов; 10:15 фиксируем до любых восстановлений.' },
        { id: 'S3', correct: true, order: 3, text: 'Восстановить исходные адреса из журнала/копии и применить дельту — сохранить 3 публикации, записанные через v2.3.', why: 'Восстановление адресов плюс дельта сохраняет и старые ссылки, и новые публикации.' },
        { id: 'S4', correct: true, order: 4, text: 'Проверить: старые ссылки открывают прежние конспекты, публикация 10:15 открывается, автор видит свою работу; затем возобновить запись.', why: 'Без проверки нельзя объявлять восстановление; запись возобновляем только после неё.' },
        { id: 'R1', correct: false, text: 'Сразу восстановить базу из копии 10:00.', why: 'Теряется публикация 10:15 и всё, что записано после 10:00.' },
        { id: 'R2', correct: false, text: 'Откатить программу на v2.2 и открыть запись.', why: '3 публикации в новом формате v2.2 не читает; старые ссылки остаются 404.' },
        { id: 'R3', correct: false, text: 'Оставить v2.3 работать и наблюдать.', why: 'Каждый старт v2.3 снова перепишет адреса; новые публикации ломают старые ссылки.' },
        { id: 'R4', correct: false, text: 'Включить канарейку 25% для проверки.', why: 'Расширение при повреждённых данных недопустимо.' },
        { id: 'R5', correct: false, text: 'Ограничиться включением feature flag.', why: 'Флаг нужен, чтобы остановить запись через v2.3, но он не отменяет уже выполненную миграцию и не восстанавливает адреса.' }
      ],
      selects: [
        { key: 'why', label: 'Почему откат кода на v2.2 сам по себе не восстанавливает данные?', correct: 'data', options: [
          { value: 'data', label: 'v2.2 не читает новые адреса: миграция переписала их в базе, обратного скрипта нет — откат кода не меняет данные', why: 'Данные уже переписаны миграцией; код лишь читает то, что лежит в базе.' },
          { value: 'backup', label: 'Потому что резервная копия сделана в 10:00', why: 'Копия 10:00 — ограничение восстановления, а не причина: проблема в переписанных адресах.' },
          { value: 'flag', label: 'Потому что feature flag выключен', why: 'Флаг управляет маршрутизацией, а не форматом данных.' },
          { value: 'cache', label: 'Потому что v2.2 кэширует старые ссылки', why: 'v2.2 возвращает 404, потому что в базе уже новые адреса.' }
        ] }
      ],
      numbers: []
    }
  };

  /* =====================================================================
   *  t14-release-council — состояние и проверка
   * ===================================================================== */

  function defaultCouncilRound() {
    return { decision: '', checks: {}, selects: {}, numbers: {}, order: [], checklist: {}, passed: false, attempts: 0, last: null };
  }

  function defaultCouncilLevel() {
    var rounds = {};
    COUNCIL_ORDER.forEach(function (rid) { rounds[rid] = defaultCouncilRound(); });
    return { rounds: rounds, current: 'r1', completed: false, completedAt: null, firstTry: 0 };
  }

  function defaultCouncilState() {
    return { v: 1, level: 'base', levels: { base: defaultCouncilLevel(), advanced: defaultCouncilLevel() } };
  }

  function normalizeCouncil(saved) {
    var d = defaultCouncilState();
    if (!saved || typeof saved !== 'object' || saved.v !== 1 || !saved.levels || typeof saved.levels !== 'object') return d;
    d.level = saved.level === 'advanced' ? 'advanced' : 'base';
    COUNCIL_LEVELS.forEach(function (lvKey) {
      var s = saved.levels[lvKey];
      if (!s || typeof s !== 'object') return;
      var t = d.levels[lvKey];
      if (typeof s.current === 'string' && t.rounds[s.current]) t.current = s.current;
      t.completed = !!s.completed;
      t.completedAt = typeof s.completedAt === 'string' ? s.completedAt : null;
      COUNCIL_ORDER.forEach(function (rid) {
        var sr = s.rounds && s.rounds[rid];
        if (!sr || typeof sr !== 'object') return;
        var tr = t.rounds[rid];
        var def = COUNCIL_ROUNDS[rid];
        if (typeof sr.decision === 'string' && findValue(def.decisions, sr.decision)) tr.decision = sr.decision;
        if (sr.checks && typeof sr.checks === 'object') {
          def.conditions.forEach(function (c) { if (sr.checks[c.id] === true) tr.checks[c.id] = true; });
        }
        if (sr.selects && typeof sr.selects === 'object') {
          def.selects.forEach(function (sel) {
            if (typeof sr.selects[sel.key] === 'string' && findValue(sel.options, sr.selects[sel.key])) tr.selects[sel.key] = sr.selects[sel.key];
          });
        }
        if (sr.numbers && typeof sr.numbers === 'object') {
          def.numbers.forEach(function (n) {
            if (typeof sr.numbers[n.key] === 'string') tr.numbers[n.key] = sr.numbers[n.key].slice(0, 12);
          });
        }
        if (Array.isArray(sr.order)) {
          sr.order.forEach(function (id) {
            if (typeof id === 'string' && findById(def.conditions, id) && tr.order.indexOf(id) === -1) tr.order.push(id);
          });
        }
        if (sr.checklist && typeof sr.checklist === 'object') {
          COUNCIL_CHECKLIST.forEach(function (c) { if (sr.checklist[c.id] === true) tr.checklist[c.id] = true; });
        }
        tr.passed = !!sr.passed;
        tr.attempts = Math.max(0, Number(sr.attempts) || 0);
        if (sr.last && typeof sr.last === 'object') {
          if (sr.last.ok === true) tr.last = { ok: true };
          else if (sr.last.ok === false && Array.isArray(sr.last.problems)) {
            tr.last = { ok: false, problems: sr.last.problems.filter(function (p) { return typeof p === 'string'; }).slice(0, 20) };
          }
        }
      });
      var ft = 0;
      COUNCIL_ORDER.forEach(function (rid) {
        var r = t.rounds[rid];
        if (r.passed && r.attempts === 1) ft += 1;
      });
      t.firstTry = (s.firstTry === undefined) ? ft : Math.max(0, Math.min(4, Number(s.firstTry) || 0));
      var first = 'r4';
      for (var i = 0; i < COUNCIL_ORDER.length; i++) {
        var id = COUNCIL_ORDER[i];
        if (!t.rounds[id].passed) {
          if (i === 0 || t.rounds[COUNCIL_ORDER[i - 1]].passed) { first = id; break; }
        }
      }
      var curIdx = COUNCIL_ORDER.indexOf(t.current);
      if (curIdx > 0 && !t.rounds[COUNCIL_ORDER[curIdx - 1]].passed) t.current = first;
      if (t.rounds.r4.passed && !t.completed) {
        t.completed = true;
        t.completedAt = t.completedAt || new Date().toISOString();
      }
    });
    return d;
  }

  function evalCouncilRound(def, rs, adv) {
    var problems = [];
    if (!rs.decision) {
      problems.push('Не выбрано решение совета.');
    } else {
      var d = findValue(def.decisions, rs.decision);
      if (!d) problems.push('Неизвестный вариант решения.');
      else if (rs.decision !== def.correctDecision) problems.push('Решение неверно. ' + d.consequence);
    }

    var conds = def.conditions.filter(function (c) { return !c.advOnly || adv; });
    var correctIds = conds.filter(function (c) { return c.correct; }).map(function (c) { return c.id; });
    var picked = conds.filter(function (c) { return !!rs.checks[c.id]; }).map(function (c) { return c.id; });
    var extra = picked.filter(function (id) { return correctIds.indexOf(id) === -1; });
    var missing = correctIds.filter(function (id) { return picked.indexOf(id) === -1; });
    if (!picked.length) {
      problems.push('Не выбрано ни одного ' + (def.orderRequired ? 'шага' : 'условия') + ' (нужно ' + correctIds.length + ' обязательных).');
    }
    extra.forEach(function (id) {
      var c = findById(conds, id);
      problems.push((def.orderRequired ? 'Лишний шаг: ' : 'Лишнее условие: ') + condText(c, adv) + ' — ' + c.why);
    });
    if (picked.length && missing.length) {
      problems.push('Не хватает обязательных ' + (def.orderRequired ? 'шагов' : 'условий') + ': выбрано ' + (correctIds.length - missing.length) + ' из ' + correctIds.length + '. Сверьтесь с уставом совета: что закрывает проверку миграции, восстановления и мягких рисков?');
    }
    if (def.orderRequired) {
      var ord = (rs.order || []).filter(function (id) { return !!findById(conds, id); });
      if (sameSet(ord, correctIds) && ord.join(',') !== def.orderRequired.join(',')) {
        problems.push('Порядок шагов неверный. Сначала остановите запись через v2.3, затем фиксируйте журнал и затронутые публикации, после этого восстанавливайте адреса с дельтой и проверяйте результат.');
      }
    }

    def.selects.filter(function (s) { return !s.advOnly || adv; }).forEach(function (s) {
      var v = rs.selects[s.key];
      if (!v) { problems.push('Не заполнено обоснование: «' + s.label + '».'); return; }
      var o = findValue(s.options, v);
      if (!o) { problems.push('Неизвестный вариант в поле «' + s.label + '».'); return; }
      if (v !== s.correct) problems.push('«' + s.label + '»: ' + o.why);
    });

    def.numbers.filter(function (n) { return !n.advOnly || adv; }).forEach(function (n) {
      var raw = rs.numbers[n.key];
      var str = raw === undefined || raw === null ? '' : String(raw).trim();
      if (str === '') { problems.push('Не заполнено число: «' + n.label + '».'); return; }
      var val = parseNum(str);
      if (isNaN(val)) { problems.push('«' + n.label + '»: введите число (можно с запятой или точкой).'); return; }
      if (Math.abs(val - n.answer) > n.tol + 1e-9) {
        problems.push('«' + n.label + '»: ' + fmt(val) + ' — неверно. Проверьте формулу: ' + n.hint + '.');
      }
    });

    var unTicked = COUNCIL_CHECKLIST.filter(function (c) { return !rs.checklist[c.id]; }).length;
    if (unTicked) {
      problems.push('Отметьте все пункты чек-листа самопроверки (отмечено ' + (COUNCIL_CHECKLIST.length - unTicked) + ' из ' + COUNCIL_CHECKLIST.length + ').');
    }
    return { ok: problems.length === 0, problems: problems };
  }

  function renderCouncilEvidence(rid, h) {
    if (rid === 'r1') {
      var cards = [
        ['Тесты', 'unit 13/13 · contract CRLF — pass · integration 8/8 · e2e 4/4. Проверки пайплайна зелёные.'],
        ['Безопасность', 'SAST и зависимости: 0 high/critical, 2 medium.'],
        ['Производительность', 'p95 0,94 с при лимите 1,0 с (обычная нагрузка, 20 пользователей, 10 мин). 5-кратная нагрузка и 8-часовая выдержка не проводились.'],
        ['Дефект M-217 (открыт)', 'CRLF перед заголовком превращается в один перевод строки; публикация проходит, текст меняется; влияние не оценено.'],
        ['Миграция данных', 'v2.3 при старте каждого экземпляра запускает V14_migrate_urls и переписывает адреса всех 4 280 публикаций. Обратного скрипта нет; на копии базы миграцию не запускали.'],
        ['Ссылки и восстановление', 'Старые ссылки после миграции не проверялись; восстановление не тренировались; резервная копия — раз в сутки в 10:00.']
      ];
      return h('div', { class: 't14-evidence' },
        h('div', { class: 'grid-2 t14-ev-grid' }, cards.map(function (c) {
          return h('div', { class: 't14-ev-card' }, h('h3', null, c[0]), h('p', null, c[1]));
        }))
      );
    }
    if (rid === 'r2') {
      return h('div', { class: 't14-evidence' },
        h('div', { class: 'grid-2 t14-ev-grid' },
          h('div', { class: 't14-ev-card t14-ev-wide' },
            h('h3', null, 'Окно канарейки 10%'),
            h('p', null, 'На v2.3 направляется 10% запросов. За окно прошло 1 500 запросов; завершённые попытки распределились так:'),
            h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Данные окна канарейки 10 процентов' },
              h('table', { class: 'dossier-table t14-table' },
                h('thead', null, h('tr', null,
                  h('th', { scope: 'col' }, 'Поток'), h('th', { scope: 'col' }, 'Попытки'),
                  h('th', { scope: 'col' }, 'Ошибки'), h('th', { scope: 'col' }, 'Доля ошибок'))),
                h('tbody', null,
                  h('tr', null, h('th', { scope: 'row' }, 'v2.3 — канарейка 10%'), h('td', null, '150'), h('td', null, '2'), h('td', null, 'посчитайте ниже')),
                  h('tr', null, h('th', { scope: 'row' }, 'v2.2 — то же окно'), h('td', null, '1 350'), h('td', null, '0'), h('td', null, '0%')),
                  h('tr', null, h('th', { scope: 'row' }, 'Всего в окне'), h('td', null, '1 500'), h('td', null, '2'), h('td', null, 'посчитайте ниже'))
                )
              )
            )
          ),
          h('div', { class: 't14-ev-card' },
            h('h3', null, 'Ориентир v2.2 до выпуска'),
            h('p', null, '2 850 попыток, 14 ошибок — база для сравнения версий.')
          ),
          h('div', { class: 't14-ev-card' },
            h('h3', null, 'Правила и пороги'),
            h('p', null, 'Порог остановки: доля ошибок v2.3 ≥ 1,0% за окно → расширение доли запрещено. SLO 99,9%: допустимая доля ошибок — 0,1%.')
          )
        )
      );
    }
    if (rid === 'r3') {
      return h('div', { class: 't14-evidence' },
        h('div', { class: 'grid-2 t14-ev-grid' },
          h('div', { class: 't14-ev-card t14-ev-wide' },
            h('h3', null, 'Следующий срез канарейки 10%'),
            h('p', null, 'За 2 часа прошло 10 000 запросов; v2.3 по-прежнему получает 10% трафика.'),
            h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Данные расширенного окна канарейки' },
              h('table', { class: 'dossier-table t14-table' },
                h('thead', null, h('tr', null,
                  h('th', { scope: 'col' }, 'Поток'), h('th', { scope: 'col' }, 'Попытки'),
                  h('th', { scope: 'col' }, 'Ошибки'), h('th', { scope: 'col' }, 'Доля ошибок'))),
                h('tbody', null,
                  h('tr', null, h('th', { scope: 'row' }, 'v2.2'), h('td', null, '9 000'), h('td', null, '3'), h('td', null, '0,033% (SLI 99,97%)')),
                  h('tr', null, h('th', { scope: 'row' }, 'v2.3 — канарейка 10%'), h('td', null, '1 000'), h('td', null, '39'), h('td', null, 'посчитайте ниже')),
                  h('tr', null, h('th', { scope: 'row' }, 'Всего в окне'), h('td', null, '10 000'), h('td', null, '42'), h('td', null, 'посчитайте ниже'))
                )
              )
            )
          ),
          h('div', { class: 't14-ev-card' },
            h('h3', null, 'Порог остановки и выборка'),
            h('p', null, 'Доля ошибок v2.3 ≥ 1,0% за окно → расширение запрещено. Плановая выборка ≈299 попыток на v2.3 (≈2 990 запросов при 10% канарейке) набрана: 1 000 попыток.')
          ),
          h('div', { class: 't14-ev-card' },
            h('h3', null, 'SLO 99,9%'),
            h('p', null, 'Допустимая доля ошибок — 0,1%. v2.2 в этом окне даёт 0,033% (SLI 99,97%, 0,33× бюджета) — здорова. Признаков повреждения данных нет; флаг v2.3 → 0% доступен (≤ 2 мин).')
          )
        )
      );
    }
    var r4cards = [
      ['Что случилось', '3 публикации, сохранённые через v2.3, получили новые адреса. v2.2 возвращает 404 на их старые ссылки. Одна из них опубликована в 10:15.'],
      ['Резервная копия', 'Последняя копия — 10:00. Журнал миграции содержит соответствие старых и новых адресов для всех 4 280 записей.'],
      ['Код и миграция', 'Обратного скрипта нет. V14_migrate_urls выполняется при каждом старте v2.3. Откат кода на v2.2 не меняет данные в базе.'],
      ['Флаг', 'Feature flag переводит долю v2.3 на 0% за ≤ 2 мин, но не отменяет уже выполненную миграцию и не восстанавливает адреса.']
    ];
    return h('div', { class: 't14-evidence' },
      h('div', { class: 'grid-2 t14-ev-grid' }, r4cards.map(function (c) {
        return h('div', { class: 't14-ev-card' }, h('h3', null, c[0]), h('p', null, c[1]));
      }))
    );
  }

  /* =====================================================================
   *  t14-release-council — интерфейс
   * ===================================================================== */

  function mountCouncil(root, api) {
    var h = api.h;
    root.appendChild(h('style', null, CSS));
    var wrap = h('div', { class: 't14-root' });
    root.appendChild(wrap);

    var state = normalizeCouncil(api.loadState(defaultCouncilState()));
    function save() { api.saveState(state); }
    function lv() { return state.levels[state.level]; }
    function isAdv() { return state.level === 'advanced'; }

    var chipEls = {};
    var levelRadios = {};
    var levelBar = h('div', { class: 't14-levelbar', role: 'group', 'aria-label': 'Уровень сложности' },
      h('span', { class: 't14-levelbar-title' }, 'Уровень:')
    );
    ['base', 'advanced'].forEach(function (key) {
      var input = h('input', { type: 'radio', name: 't14-c-level', value: key, checked: state.level === key });
      input.addEventListener('change', function () {
        if (!input.checked) return;
        state.level = key;
        save();
        syncLevelUI();
        renderAll();
        api.setResult('Уровень: ' + levelName(key) + '. Прогресс уровней хранится отдельно.', 'info');
      });
      levelRadios[key] = input;
      var chip = h('label', { class: 't14-chip' + (state.level === key ? ' on' : '') }, input, ' ' + (key === 'base' ? 'Базовый' : 'Продвинутый'));
      chipEls[key] = chip;
      levelBar.appendChild(chip);
    });
    levelBar.appendChild(h('span', { class: 'small muted' }, 'Базовый: устав открыт, после ошибки показывается правило. Продвинутый: устав свёрнут, добавляются достаточность выборки, конфаундер и SLO.'));

    var progressEl = h('p', { class: 'small muted t14-progress' });
    var stepperEl = h('ol', { class: 't14-stepper', 'aria-label': 'Раунды релизного совета' });
    var stepBtns = {};
    COUNCIL_ORDER.forEach(function (rid, i) {
      var btn = h('button', { type: 'button', class: 't14-step' },
        h('span', { class: 't14-step-kicker' }, 'Раунд ' + (i + 1)),
        h('span', { class: 't14-step-title' }, COUNCIL_ROUNDS[rid].short),
        h('span', { class: 't14-step-state' }, '')
      );
      btn.addEventListener('click', function () {
        lv().current = rid;
        save();
        api.setResult('', 'info');
        renderRound(true);
        updateStepper();
      });
      stepBtns[rid] = btn;
      stepperEl.appendChild(h('li', null, btn));
    });
    wrap.appendChild(h('div', { class: 't14-top' }, levelBar, progressEl, stepperEl));

    var charterEl = h('details', { class: 't14-charter' },
      h('summary', null, 'Устав совета: 8 правил допуска, остановки и восстановления'),
      h('ol', null, COUNCIL_RULES.map(function (r) { return h('li', null, r); }))
    );
    wrap.appendChild(charterEl);

    var host = h('div', { class: 't14-round-host' });
    wrap.appendChild(host);

    function syncLevelUI() {
      COUNCIL_LEVELS.forEach(function (k) {
        levelRadios[k].checked = state.level === k;
        chipEls[k].classList.toggle('on', state.level === k);
      });
      charterEl.open = state.level === 'base';
    }

    function ensureUnlocked() {
      var L = lv();
      var first = 'r4';
      for (var i = 0; i < COUNCIL_ORDER.length; i++) {
        var id = COUNCIL_ORDER[i];
        if (!L.rounds[id].passed) {
          if (i === 0 || L.rounds[COUNCIL_ORDER[i - 1]].passed) { first = id; break; }
        }
      }
      var curIdx = COUNCIL_ORDER.indexOf(L.current);
      if (curIdx < 0) L.current = first;
      else if (curIdx > 0 && !L.rounds[COUNCIL_ORDER[curIdx - 1]].passed) L.current = first;
      save();
    }

    function updateStepper() {
      var L = lv();
      var passedCount = 0;
      var attempts = 0;
      COUNCIL_ORDER.forEach(function (rid, i) {
        var r = L.rounds[rid];
        var unlocked = i === 0 || L.rounds[COUNCIL_ORDER[i - 1]].passed;
        var current = L.current === rid;
        var st;
        if (r.passed) st = '✓ пройден';
        else if (r.attempts > 0) st = current ? '✗ есть ошибки · текущий' : '✗ есть ошибки';
        else st = current ? 'текущий' : (unlocked ? 'доступен' : 'заблокирован');
        if (r.passed) passedCount += 1;
        attempts += r.attempts;
        var btn = stepBtns[rid];
        btn.querySelector('.t14-step-state').textContent = st;
        btn.disabled = !unlocked;
        btn.classList.toggle('passed', !!r.passed);
        btn.classList.toggle('failed', !r.passed && r.attempts > 0);
        btn.classList.toggle('current', current);
        if (current) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current');
        btn.setAttribute('aria-label', 'Раунд ' + (i + 1) + ': ' + COUNCIL_ROUNDS[rid].short + ' — ' + st + (unlocked ? '' : '; сначала пройдите предыдущий раунд'));
      });
      progressEl.textContent = 'Пройдено раундов: ' + passedCount + ' из 4 · попыток: ' + attempts + ' · с первой попытки: ' + L.firstTry + ' · уровень: ' + levelName(state.level);
    }

    function renderAll() {
      syncLevelUI();
      updateStepper();
      renderRound(false);
    }

    function renderRound(focusHeading) {
      clearNode(host);
      var L = lv();
      var rid = L.current;
      var def = COUNCIL_ROUNDS[rid];
      var rs = L.rounds[rid];
      var section = h('section', { class: 't14-round', 'aria-labelledby': 't14-round-title' });
      var titleEl = h('h2', { id: 't14-round-title', tabindex: '-1' }, def.label);
      section.appendChild(h('div', { class: 't14-round-head' },
        h('span', { class: 'badge badge-note' }, 'Раунд ' + (COUNCIL_ORDER.indexOf(rid) + 1) + ' из 4 · ' + levelName(state.level) + ' уровень'),
        titleEl,
        h('p', { class: 't14-lead' }, def.intro)
      ));
      section.appendChild(renderCouncilEvidence(rid, h));
      var fb = h('div', { class: 't14-feedback', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', tabindex: '-1' });
      if (rs.passed) {
        section.appendChild(renderCouncilReview(rid, def, rs));
      } else {
        section.appendChild(buildCouncilForm(rid, def, rs, fb));
        if (rs.last && !rs.last.ok && Array.isArray(rs.last.problems)) fillCouncilFail(def, rs, fb, rs.last);
      }
      section.appendChild(fb);
      host.appendChild(section);
      if (focusHeading) focusEl(titleEl);
    }

    function buildCouncilForm(rid, def, rs, fb) {
      var adv = isAdv();
      var form = h('form', { class: 't14-form', novalidate: 'novalidate' });
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        submitCouncil(rid);
      });

      function touch() {
        clearNode(fb);
        rs.last = null;
        save();
        updateStepper();
      }

      /* 1. Решение */
      var decOpts = h('div', { class: 't14-options' });
      def.decisions.forEach(function (d) {
        var inputId = 't14-' + rid + '-dec-' + d.value;
        var input = h('input', { type: 'radio', id: inputId, name: 't14-' + rid + '-decision', value: d.value, checked: rs.decision === d.value });
        var label = h('label', { class: 't14-option' + (rs.decision === d.value ? ' on' : ''), for: inputId },
          input,
          h('span', { class: 't14-option-body' }, h('span', { class: 't14-option-main' }, d.label))
        );
        input.addEventListener('change', function () {
          if (!input.checked) return;
          rs.decision = d.value;
          Array.prototype.forEach.call(decOpts.children, function (el) { el.classList.remove('on'); });
          label.classList.add('on');
          touch();
        });
        decOpts.appendChild(label);
      });
      form.appendChild(h('fieldset', { class: 't14-fieldset' },
        h('legend', null, '1. Решение совета'),
        h('p', { class: 't14-fs-note' }, def.decisionNote),
        decOpts
      ));

      /* 2. Условия / шаги */
      var conds = def.conditions.filter(function (c) { return !c.advOnly || adv; });
      var condField = h('fieldset', { class: 't14-fieldset' },
        h('legend', null, def.orderRequired ? '2. Обязательные шаги и их порядок' : '2. Обязательные условия'),
        h('p', { class: 't14-fs-note' }, def.conditionsNote)
      );
      if (def.orderRequired) {
        var bank = conds.map(function (c) { return { id: c.id, label: c.text }; });
        var orderWidget = makeOrderWidget(h, {
          idPrefix: 't14-' + rid + '-step',
          bank: bank,
          selected: rs.order,
          listLabel: 'Порядок шагов',
          listTitle: 'Порядок выбранных шагов',
          emptyText: 'Шаги не выбраны: отметьте нужные шаги в списке слева — они появятся здесь в порядке выбора.',
          onChange: function (order) {
            rs.order = order;
            rs.checks = {};
            order.forEach(function (id) { rs.checks[id] = true; });
            touch();
          }
        });
        condField.appendChild(orderWidget);
      } else {
        var condOpts = h('div', { class: 't14-options' });
        conds.forEach(function (c) {
          var inputId = 't14-' + rid + '-cond-' + c.id;
          var input = h('input', { type: 'checkbox', id: inputId, checked: !!rs.checks[c.id] });
          var label = h('label', { class: 't14-option' + (rs.checks[c.id] ? ' on' : ''), for: inputId },
            input,
            h('span', { class: 't14-option-body' }, h('span', { class: 't14-option-main' }, condText(c, adv)))
          );
          input.addEventListener('change', function () {
            if (input.checked) rs.checks[c.id] = true; else delete rs.checks[c.id];
            label.classList.toggle('on', input.checked);
            touch();
          });
          condOpts.appendChild(label);
        });
        condField.appendChild(condOpts);
      }
      form.appendChild(condField);

      /* 3. Обоснование: селекты и числа */
      var selects = def.selects.filter(function (s) { return !s.advOnly || adv; });
      var numbers = def.numbers.filter(function (n) { return !n.advOnly || adv; });
      if (selects.length || numbers.length) {
        var fieldsBox = h('div', { class: 't14-fields' });
        selects.forEach(function (sel) {
          var sid = 't14-' + rid + '-sel-' + sel.key;
          var select = h('select', { id: sid });
          select.appendChild(h('option', { value: '' }, '— выберите вариант —'));
          sel.options.forEach(function (o) {
            select.appendChild(h('option', { value: o.value, selected: rs.selects[sel.key] === o.value }, o.label));
          });
          select.addEventListener('change', function () {
            if (select.value) rs.selects[sel.key] = select.value; else delete rs.selects[sel.key];
            touch();
          });
          fieldsBox.appendChild(h('div', { class: 'field full' },
            h('label', { for: sid }, sel.label),
            select
          ));
        });
        numbers.forEach(function (n, i) {
          var nid = 't14-' + rid + '-num-' + n.key;
          var input = h('input', {
            type: 'text', id: nid, inputmode: 'decimal', autocomplete: 'off',
            value: rs.numbers[n.key] || '', placeholder: 'число, например 1,33'
          });
          input.addEventListener('input', function () {
            rs.numbers[n.key] = input.value.slice(0, 12);
            clearNode(fb);
            rs.last = null;
            save();
          });
          fieldsBox.appendChild(h('div', { class: 'field' },
            h('label', { for: nid }, n.label),
            input,
            i === 0 ? h('small', null, 'Можно вводить с запятой или точкой.') : null
          ));
        });
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, selects.length && numbers.length ? '3. Обоснование: структура и расчёты' : (selects.length ? '3. Обоснование по структуре' : '3. Расчёты')),
          fieldsBox
        ));
      }

      /* 4. Чек-лист самопроверки */
      var checkOpts = h('div', { class: 't14-options' });
      COUNCIL_CHECKLIST.forEach(function (c) {
        var cid = 't14-' + rid + '-check-' + c.id;
        var input = h('input', { type: 'checkbox', id: cid, checked: !!rs.checklist[c.id] });
        var label = h('label', { class: 't14-option' + (rs.checklist[c.id] ? ' on' : ''), for: cid },
          input,
          h('span', { class: 't14-option-body' }, h('span', { class: 't14-option-main' }, c.text))
        );
        input.addEventListener('change', function () {
          if (input.checked) rs.checklist[c.id] = true; else delete rs.checklist[c.id];
          label.classList.toggle('on', input.checked);
          touch();
        });
        checkOpts.appendChild(label);
      });
      form.appendChild(h('fieldset', { class: 't14-fieldset' },
        h('legend', null, '4. Чек-лист самопроверки'),
        h('p', { class: 't14-fs-note' }, 'Отметки не оцениваются автоматически — это самопроверка; без всех пунктов раунд не принимается.'),
        checkOpts
      ));

      var clearBtn = h('button', { type: 'button', class: 'btn' }, 'Очистить ответы раунда');
      clearBtn.addEventListener('click', function () {
        rs.decision = '';
        rs.checks = {};
        rs.selects = {};
        rs.numbers = {};
        rs.order = [];
        rs.checklist = {};
        rs.last = null;
        save();
        api.setResult('', 'info');
        renderRound(true);
        updateStepper();
      });
      form.appendChild(h('div', { class: 't14-actions' },
        h('button', { type: 'submit', class: 'btn primary' }, 'Проверить раунд'),
        clearBtn
      ));
      return form;
    }

    function fillCouncilFail(def, rs, fb, last) {
      clearNode(fb);
      fb.appendChild(h('div', { class: 'error-box' },
        h('p', { class: 't14-feedback-title' }, 'Раунд не пройден · попытка ' + rs.attempts),
        h('ul', null, (last.problems || []).map(function (p) { return h('li', null, p); }))
      ));
      if (!isAdv() && def.ruleHint) {
        fb.appendChild(h('p', { class: 'warn-box small' }, h('strong', null, 'Правило совета. '), def.ruleHint));
      } else {
        fb.appendChild(h('p', { class: 'small muted' }, 'Откройте «Устав совета» или подсказки в боковой панели, исправьте ответ и нажмите «Проверить раунд» ещё раз.'));
      }
    }

    function submitCouncil(rid) {
      var L = lv();
      var def = COUNCIL_ROUNDS[rid];
      var rs = L.rounds[rid];
      if (rs.passed) return;
      rs.attempts += 1;
      var res = evalCouncilRound(def, rs, isAdv());
      if (res.ok) {
        rs.passed = true;
        rs.last = { ok: true };
        if (rs.attempts === 1) L.firstTry += 1;
        var allDone = COUNCIL_ORDER.every(function (k) { return L.rounds[k].passed; });
        if (allDone) {
          if (!L.completed) {
            L.completed = true;
            L.completedAt = new Date().toISOString();
          }
        }
        save();
        if (allDone && L.completed) completeCouncil();
        api.setResult('Раунд «' + def.short + '» пройден. ' + def.shortOk, 'ok');
        renderRound(false);
        updateStepper();
        var heading = host.querySelector('h2');
        if (heading) focusEl(heading);
      } else {
        rs.last = { ok: false, problems: res.problems };
        save();
        updateStepper();
        var fb = host.querySelector('.t14-feedback');
        fillCouncilFail(def, rs, fb, rs.last);
        api.setResult('Раунд «' + def.short + '» не пройден: ' + res.problems[0], 'error');
        if (fb) focusEl(fb);
      }
    }

    function renderCouncilReview(rid, def, rs) {
      var adv = isAdv();
      var box = h('div', { class: 't14-review' });
      box.appendChild(h('div', { class: 'ok-box' },
        h('p', { class: 't14-feedback-title' }, 'Раунд пройден' + (rs.attempts === 1 ? ' с первой попытки' : ' · попыток: ' + rs.attempts)),
        h('p', null, def.shortOk)
      ));
      var dec = findValue(def.decisions, def.correctDecision);
      box.appendChild(h('div', { class: 't14-rev-block' },
        h('h3', null, 'Решение совета'),
        h('p', null, h('strong', null, dec.label), ' — ' + dec.why)
      ));
      var conds = def.conditions.filter(function (c) { return !c.advOnly || adv; });
      var condNodes = [];
      if (def.orderRequired) {
        condNodes.push(h('ol', { class: 't14-rev-order' }, def.orderRequired.map(function (id) {
          var c = findById(conds, id);
          return h('li', null, h('strong', null, c.text), ' — ' + c.why);
        })));
      } else {
        condNodes.push(h('ul', { class: 't14-rev-list' }, conds.filter(function (c) { return c.correct; }).map(function (c) {
          return h('li', null, h('strong', null, c.text), ' — ' + c.why);
        })));
      }
      box.appendChild(h('div', { class: 't14-rev-block' },
        h('h3', null, def.orderRequired ? 'Шаги и порядок' : 'Обязательные условия'),
        condNodes
      ));
      var selNodes = def.selects.filter(function (s) { return !s.advOnly || adv; }).map(function (s) {
        var o = findValue(s.options, s.correct);
        return h('li', null, h('strong', null, s.label + ': '), o.label, ' — ' + (o.why || ''));
      });
      box.appendChild(h('div', { class: 't14-rev-block' },
        h('h3', null, 'Обоснование'),
        h('ul', { class: 't14-rev-list' }, selNodes)
      ));
      var nums = def.numbers.filter(function (n) { return !n.advOnly || adv; });
      if (nums.length) {
        box.appendChild(h('div', { class: 't14-rev-block' },
          h('h3', null, 'Расчёты'),
          h('ul', { class: 't14-rev-list' }, nums.map(function (n) {
            return h('li', null, n.label + ' — ', h('strong', null, fmt(n.answer)), ' (', n.hint, ')');
          }))
        ));
      }
      var idx = COUNCIL_ORDER.indexOf(rid);
      var next = COUNCIL_ORDER[idx + 1];
      if (next) {
        var nextBtn = h('button', { type: 'button', class: 'btn primary' }, 'Следующий раунд: ' + COUNCIL_ROUNDS[next].short + ' →');
        nextBtn.addEventListener('click', function () {
          lv().current = next;
          save();
          api.setResult('', 'info');
          renderRound(true);
          updateStepper();
        });
        box.appendChild(h('div', { class: 't14-actions' }, nextBtn));
      } else {
        box.appendChild(h('p', { class: 'small muted' }, 'Все четыре раунда пройдены. Итог совета: v2.3 не расширяется (hold), канарейка 10% переведена на 0% при 3,9% ошибок, данные восстановлены по журналу миграции. Если панель записи в досье ниже не видна, значит запись уже сформирована ранее.'));
      }
      return box;
    }

    function completeCouncil() {
      var L = lv();
      var adv = isAdv();
      var rounds = {};
      COUNCIL_ORDER.forEach(function (k) {
        rounds[k] = { passed: !!L.rounds[k].passed, attempts: L.rounds[k].attempts };
      });
      var r2 = L.rounds.r2.numbers;
      var r3 = L.rounds.r3.numbers;
      var nums = {
        r2: { v23: numOrNull(r2.v23), v22base: numOrNull(r2.v22base), overall: numOrNull(r2.overall) },
        r3: { v23: numOrNull(r3.v23), overall: numOrNull(r3.overall) }
      };
      if (adv) {
        nums.r2.minB = numOrNull(r2.minB);
        nums.r2.total10 = numOrNull(r2.total10);
        nums.r3.sloRatio = numOrNull(r3.sloRatio);
        nums.r3.burnService = numOrNull(r3.burnService);
      }
      var hints = typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0;
      var attempts = 0;
      COUNCIL_ORDER.forEach(function (k) { attempts += L.rounds[k].attempts; });
      var observed = 'Раунды 1–4 (' + levelName(state.level) + ' уровень): R1 hold + C1–C4; R2 limited — оставить канарейку 10% и разобрать ошибки (2/150 = 1,33% ≥ 1%, 150 < 299); R3 hold — флаг v2.3 на 0% (39/1000 = 3,9% ≥ 1%; 42/10 000 = 0,42%, сервис выше SLO 99,9% в 4,2 раза, v2.3 — в 39 раз); R4 hold — S1 → S2 → S3 → S4.' +
        (adv ? ' Дополнительно: 299 попыток на v2.3 (2 990 запросов при 10% канарейке), разрез по размеру файла (конфаундер), burn rate сервиса 4,2× и разбор инцидента по SLO.' : '') +
        ' Попыток: ' + attempts + ', с первой попытки: ' + L.firstTry + ' из 4, подсказок: ' + hints + '.';
      api.complete({
        summary: 'Релизный совет 2.3: hold — допуск отложен, канарейка 10% остановлена при 3,9% ошибок, данные восстановлены по журналу',
        detail: 'Пройдены 4 раунда (' + levelName(state.level) + ' уровень) · с первой попытки: ' + L.firstTry + ' из 4 · подсказок: ' + hints + '.',
        entry: {
          type: 'release_decision',
          method: 'release-readiness-review',
          requirementOrRisk: { text: 'Допуск версии 2.3 движка курсов к выпуску', refs: ['SLO 99,9%', 'канарейка 10%', 'условия отката'] },
          expected: 'Совет решает по свидетельствам: откладывает допуск 2.3 до проверки необратимой миграции, при доле ошибок v2.3 ≥ 1% останавливает расширение канарейки 10% (3,9% → флаг на 0%), а данные восстанавливает по журналу миграции, а не откатом кода или копией 10:00.',
          observed: observed,
          conditions: { version: 'konspekt-app v2.3 (учебная модель, данные из §6)', env: 'offline' },
          status: 'passed',
          decision: 'hold',
          limitation: 'Учебная модель: данные из §6, согласованные с занятием 16; реальные прогоны, замеры и выпуск не выполнялись.',
          provenance: 'own'
        },
        autoChecks: {
          trainer: 't14-release-council',
          level: state.level,
          rounds: rounds,
          firstTry: L.firstTry,
          hintsUsed: hints,
          numbers: nums,
          decisions: { r1: 'hold', r2: 'limited', r3: 'hold', r4: 'hold' }
        }
      });
    }

    syncLevelUI();
    ensureUnlocked();
    renderAll();
  }

  /* =====================================================================
   *  t14-pipeline — данные (реальный ci-cd.yml konspekt-app, d0c0212)
   * ===================================================================== */

  var PIPE_ORDER = ['p1', 'p2', 'p3', 'p4'];
  var PIPE_LEVELS = ['base', 'advanced'];

  var PIPE_STAGES = {
    p1: { short: 'Триггеры и права', label: 'Этап 1. Триггеры и права' },
    p2: { short: 'Verify', label: 'Этап 2. Цепочка verify' },
    p3: { short: 'Артефакт и deploy', label: 'Этап 3. Артефакт и deploy' },
    p4: { short: 'Сценарии', label: 'Этап 4. Сценарии' }
  };

  var PIPE_STAGE_INTRO = {
    p1: 'Соберите триггеры и права workflow реального konspekt-app: какие события запускают конвейер, что разрешено всему workflow и что — только job deploy.',
    p2: 'Расставьте шаги job verify в порядке выполнения: от окружения и дешёвых проверок к браузерным тестам, сборке и проверке собранного сайта. Карточки в банке перемешаны — отмечайте их по порядку.',
    p3: 'Свяжите артефакт с проверкой: как собирается и передаётся dist/, какие шаги выполняет deploy и что проверяет Reject stale candidate.',
    p4: 'Прогоните два сценария на собранном конвейере: красный CRLF-тест в PR и два быстрых merge в main, а затем ответьте на вопросы.'
  };

  var PIPE_TRIGGERS = [
    { id: 'T1', correct: true, text: 'on: pull_request → main', why: 'PR в main запускает Verify; артефакт на PR не загружается, deploy не выполняется.' },
    { id: 'T2', correct: true, text: 'on: push → main', why: 'Push в main запускает Verify и (при успехе) загрузку артефакта и deploy.' },
    { id: 'T3', correct: false, text: 'on: pull_request_target', why: 'Даёт workflow права базовой ветки и доступ к секретам даже для PR из форков; в реальном ci-cd.yml его нет.' },
    { id: 'T4', correct: false, text: 'on: push → все ветки', why: 'В реальном workflow push ограничен веткой main; из других веток публикация не идёт.' },
    { id: 'T5', correct: false, text: 'on: schedule → каждую ночь', why: 'В реальном ci-cd.yml нет расписания: проверки идут на pull_request и push в main.' }
  ];

  var PIPE_TOP_PERMS = [
    { value: 'read', correct: true, label: 'permissions: contents: read — на весь workflow', why: 'Минимум для чтения репозитория; write-права проверке PR не нужны.' },
    { value: 'writeall', correct: false, label: 'permissions: write-all — на весь workflow', why: 'Проверка PR (verify) получила бы право записи в репозиторий, включая PR из форков.' },
    { value: 'none', correct: false, label: 'permissions: {} — вообще без прав', why: 'Тогда checkout не сможет прочитать репозиторий.' },
    { value: 'pages', correct: false, label: 'permissions: contents: read + pages: write + id-token: write — на весь workflow', why: 'Право публикации получили бы все job, включая verify на pull_request; pages: write и id-token: write нужны только deploy.' }
  ];

  var PIPE_DEPLOY_PERMS = [
    { id: 'PD1', correct: true, text: 'pages: write', why: 'Нужно deploy-pages для публикации на GitHub Pages.' },
    { id: 'PD2', correct: true, text: 'id-token: write', why: 'Нужно deploy-pages для OIDC-токена подтверждения источника.' },
    { id: 'PD3', correct: true, text: 'contents: read', why: 'Job-level permissions заменяют верхний блок, поэтому contents: read повторяется в deploy (нужен для чтения репозитория и gh api).' },
    { id: 'PD4', correct: false, text: 'contents: write', why: 'Запись в репозиторий deploy не нужна: он только публикует готовый артефакт.' },
    { id: 'PD5', correct: false, text: 'actions: write', why: 'Управление Actions deploy не нужно.' },
    { id: 'PD6', correct: false, text: 'packages: write', why: 'Пакеты deploy не публикует.' }
  ];

  var PIPE_LEAK_OPTIONS = [
    { value: 'public', correct: true, label: 'check:public-files — сверка git ls-files с белым списком путей из .github/public-files.txt', why: 'Шаг валит Verify, если в индексе есть путь вне белого списка; после интеграции тренажёров список расширен.' },
    { value: 'pages', correct: false, label: 'test:pages — проверка dist/ под /konspekt-app/', why: 'test:pages проверяет собранный сайт и не сверяет список файлов с белым списком путей.' },
    { value: 'deploy', correct: false, label: 'deploy — отклонит публикацию по SHA', why: 'Deploy проверяет свежесть SHA, а не состав файлов; до него дело может не дойти.' },
    { value: 'record', correct: false, label: 'Record release — не запишет сводку', why: 'Record release только фиксирует Commit, Artifact ID и URL.' }
  ];

  var PIPE_VERIFY = [
    { id: 'V1', label: 'checkout (ref: github.sha, persist-credentials: false) → setup-node (.node-version) → npm ci', note: 'Окружение и зависимости из lockfile.' },
    { id: 'V2', label: 'check:public-files — сверка git ls-files с белым списком путей из .github/public-files.txt', note: 'Защита от утечки лекционных файлов; после интеграции тренажёров список расширен.' },
    { id: 'V3', label: 'test:unit (включая contract-тест CRLF) + test:api', note: 'Быстрые проверки без браузера.' },
    { id: 'V4', label: 'playwright install --with-deps chromium → test:visual → test:e2e', note: 'Дорогие браузерные проверки.' },
    { id: 'V5', label: 'build:pages (RELEASE_SHA) — один раз собирает dist/', note: 'Единственная сборка сайта.' },
    { id: 'V6', label: 'test:pages — проверка собранного dist/ под путём /konspekt-app/', note: 'Проверка уже собранного артефакта.' }
  ];
  var PIPE_VERIFY_ORDER = ['V1', 'V2', 'V3', 'V4', 'V5', 'V6'];
  var PIPE_VERIFY_BANK = ['V3', 'V6', 'V1', 'V4', 'V2', 'V5'];

  var PIPE_ARTIFACT_OPTIONS = [
    { value: 'once', correct: true, label: 'verify собирает dist/ один раз, test:pages проверяет его, upload-pages-artifact загружает только dist/ на push main; deploy берёт artifact_name того же прогона', why: 'Сайт собирается один раз, проверяется и публикуется без пересборки.' },
    { value: 'rebuild', correct: false, label: 'deploy пересобирает dist/ из исходников и публикует свежую сборку', why: 'deploy не содержит build:pages; пересборка нарушила бы принцип «один проверенный пакет».' },
    { value: 'pr', correct: false, label: 'upload-pages-artifact загружает dist/ на каждом PR, чтобы deploy мог взять готовое', why: 'Upload идёт только при push main и success(); на PR артефакт не загружается.' },
    { value: 'byid', correct: false, label: 'deploy получает artifact_id и по нему запускает deploy-pages', why: 'В ci-cd.yml deploy-pages получает artifact_name; artifact_id проверяется на формат ^[0-9]+$ и попадает в сводку.' }
  ];

  var PIPE_DEPLOY_STEPS = [
    { id: 'D1', correct: true, label: 'Reject stale candidate: ARTIFACT_ID — цифры; VERIFIED_SHA == GITHUB_SHA; gh api main == VERIFIED_SHA', note: 'До публикации сверяет проверенный SHA с текущим main.' },
    { id: 'D2', correct: true, label: 'deploy-pages: artifact_name из verify (без пересборки)', note: 'Публикует проверенный пакет того же прогона.' },
    { id: 'D3', correct: true, label: 'Record release: Commit, Artifact ID, Pages URL в сводку', note: 'Фиксирует выпуск в summary.' },
    { id: 'DX1', correct: false, label: 'build:pages — пересобрать dist/ в deploy', note: 'Лишний шаг: сборка уже прошла в verify.' },
    { id: 'DX2', correct: false, label: 'upload-pages-artifact — загрузить dist/ на pull_request', note: 'Лишний шаг: артефакт загружается только на push main.' }
  ];
  var PIPE_DEPLOY_ORDER = ['D1', 'D2', 'D3'];
  var PIPE_DEPLOY_BANK = ['D2', 'DX1', 'D1', 'DX2', 'D3'];

  var PIPE_STALE_OPTIONS = [
    { value: 'full', correct: true, label: 'ARTIFACT_ID — цифры; VERIFIED_SHA == GITHUB_SHA; текущий main через gh api == VERIFIED_SHA', why: 'Три проверки шага Reject stale candidate в ci-cd.yml.' },
    { value: 'time', correct: false, label: 'Время создания артефакта: не старше 7 дней (retention-days)', why: 'retention-days задаёт срок хранения, а не свежесть коммита; проверяется SHA.' },
    { value: 'run', correct: false, label: 'Номер прогона: deploy идёт только для последнего запуска workflow', why: 'Очередь и concurrency не заменяют проверку SHA относительно main.' },
    { value: 'name', correct: false, label: 'Совпадение artifact_name с коротким SHA коммита', why: 'Имя артефакта pages-<sha>-<attempt> — удобная метка; надёжность даёт сверка полного VERIFIED_SHA с main.' }
  ];

  var PIPE_ARTIFACT_REF_OPTIONS = [
    { value: 'name', correct: true, label: 'deploy-pages получает artifact_name из verify; artifact_id проверяется на формат ^[0-9]+$ и попадает в сводку', why: 'Так устроен ci-cd.yml: deploy-pages.with.artifact_name = needs.verify.outputs.artifact_name.' },
    { value: 'id', correct: false, label: 'deploy-pages получает artifact_id; artifact_name не используется', why: 'В ci-cd.yml deploy-pages получает artifact_name (needs.verify.outputs.artifact_name); artifact_id проверяется на формат и пишется в сводку.' },
    { value: 'rebuild', correct: false, label: 'deploy-pages пересобирает dist/ из artifact_id', why: 'Пересборки в deploy нет.' },
    { value: 'any', correct: false, label: 'deploy-pages берёт последний артефакт репозитория независимо от прогона', why: 'Артефакт берётся того же прогона по artifact_name.' }
  ];

  var PIPE_SCEN_A = [
    { value: 'ok', correct: true, label: 'Verify упал на test:unit (CRLF); артефакт не загружен; deploy не запускался; сайт остался на прежней версии', why: 'Красный обязательный тест останавливает verify, а без зелёного verify нет ни артефакта, ни deploy.' },
    { value: 'pubBroken', correct: false, label: 'deploy опубликовал сломанный dist', why: 'deploy не запускается без успешного verify (needs: verify).' },
    { value: 'updated', correct: false, label: 'Тест упал, но сайт обновился', why: 'Upload и deploy не выполняются при красном verify.' },
    { value: 'deployFailed', correct: false, label: 'Упал deploy', why: 'До deploy дело не дошло: упал шаг test:unit в verify.' }
  ];

  var PIPE_SCEN_B7 = [
    { value: 'b7', correct: true, label: 'deploy B опубликует d0c0212: main совпадает с проверенным SHA', why: 'Verify B зелёный, artifact загружен, main = d0c0212 = VERIFIED_SHA — stale-check пропускает B.' },
    { value: 'b7wait', correct: false, label: 'deploy B будет ждать завершения Verify A', why: 'Deploy B не зависит от Verify A: у каждого прогона свой verify и свой артефакт.' },
    { value: 'b7fail', correct: false, label: 'Verify B упадёт: в main уже был коммит 77247a0', why: 'Verify B проверяет свой SHA d0c0212 и не зависит от предыдущего коммита.' },
    { value: 'b7stale', correct: false, label: 'deploy B отклонит stale-check: main изменился после старта B', why: 'После старта B main не менялся: main = d0c0212 = VERIFIED_SHA, stale-check пропустит B.' }
  ];

  var PIPE_SCEN_B9 = [
    { value: 'b9', correct: true, label: 'Deploy A встанет в очередь (cancel-in-progress: false), Reject stale candidate отклонит кандидата: main = d0c0212 ≠ VERIFIED_SHA 77247a0; сайт останется d0c0212', why: 'Stale-check сравнивает VERIFIED_SHA 77247a0 с текущим main d0c0212 и отклоняет устаревший кандидат; сайт не меняется.' },
    { value: 'b9a', correct: false, label: 'deploy A опубликует 77247a0 и перезапишет сайт', why: 'Stale-check сравнивает VERIFIED_SHA 77247a0 с текущим main d0c0212 и отклоняет устаревший кандидат.' },
    { value: 'b9b', correct: false, label: 'deploy A отменит идущую публикацию B', why: 'cancel-in-progress: false — идущая публикация не отменяется; deploy A ждёт в очереди.' },
    { value: 'b9c', correct: false, label: 'Verify A упадёт с ошибкой тестов', why: 'Verify A зелёный: коммит 77247a0 прошёл проверки; проблема не в тестах, а в устаревшем SHA.' }
  ];

  var PIPE_SETTINGS = [
    { value: 'ok', correct: true, label: 'stale-check включён; cancel-in-progress: false; queue: max', why: 'Stale-check не даёт опубликовать устаревший SHA, cancel-in-progress: false не обрывает идущую публикацию, queue: max держит очередь до 100 ожидающих.' },
    { value: 'noStale', correct: false, label: 'stale-check выключен; cancel-in-progress: true', why: 'Без stale-check старый A перезапишет сайт на 77247a0; cancel-in-progress: true может оборвать идущую публикацию B.' },
    { value: 'cancel', correct: false, label: 'stale-check включён; cancel-in-progress: true', why: 'cancel-in-progress: true может оборвать идущую публикацию B посреди деплоя.' },
    { value: 'noConc', correct: false, label: 'stale-check включён; без concurrency', why: 'Без concurrency два deploy могут выполняться одновременно; queue: max удерживает очередь до 100 ожидающих.' }
  ];

  var PIPE_WHATIF_STALE = [
    { value: 'overwrite', correct: true, label: 'Deploy A опубликует 77247a0 после B и перезапишет сайт на старый SHA', why: 'Именно от этого защищает Reject stale candidate: без него устаревший A публикуется после нового B.' },
    { value: 'nothing', correct: false, label: 'Ничего не изменится: concurrency не даст A опубликоваться', why: 'Concurrency лишь ставит A в очередь; без stale-check A опубликует устаревший 77247a0.' },
    { value: 'failA', correct: false, label: 'Verify A упадёт', why: 'Verify A уже зелёный; без stale-check изменится только deploy.' },
    { value: 'artifact', correct: false, label: 'Артефакт B станет недоступен', why: 'Артефакт B уже загружен и не зависит от шага stale-check.' }
  ];

  var PIPE_WHATIF_CANCEL = [
    { value: 'interrupt', correct: true, label: 'Идущая публикация B может быть оборвана посреди деплоя', why: 'Именно поэтому в ci-cd.yml cancel-in-progress: false и queue: max.' },
    { value: 'faster', correct: false, label: 'Очередь ускорится без риска', why: 'Отмена идущего deploy может оставить публикацию незавершённой.' },
    { value: 'stale', correct: false, label: 'Stale candidate перестанет срабатывать', why: 'Stale-check не зависит от cancel-in-progress.' },
    { value: 'red', correct: false, label: 'Verify начнёт пропускать красные тесты', why: 'cancel-in-progress управляет очередью deploy, а не проверками.' }
  ];

  var PIPE_EVENTS = [
    { id: 'EB1', label: 't=0: push 77247a0 в main → стартует Verify A (≈9 мин)' },
    { id: 'EB2', label: 't=1: push d0c0212 в main → стартует Verify B (≈6 мин)' },
    { id: 'EB3', label: 't=7: Verify B зелёный → upload + deploy B публикует d0c0212' },
    { id: 'EB4', label: 't=9: Verify A зелёный → upload A → deploy A встаёт в очередь (cancel-in-progress: false)' },
    { id: 'EB5', label: 't=9: Reject stale candidate: main d0c0212 ≠ VERIFIED_SHA 77247a0 → Stale Pages candidate, deploy A падает' },
    { id: 'EB6', label: 'Итог: сайт остаётся на d0c0212; 77247a0 не опубликован' }
  ];
  var PIPE_EVENT_ORDER = ['EB1', 'EB2', 'EB3', 'EB4', 'EB5', 'EB6'];
  var PIPE_EVENT_BANK = ['EB4', 'EB2', 'EB6', 'EB1', 'EB5', 'EB3'];

  /* =====================================================================
   *  t14-pipeline — состояние и проверка
   * ===================================================================== */

  function defaultPipeStage(id) {
    if (id === 'p1') return { triggers: {}, topPerm: '', deployPerms: {}, leak: '', passed: false, attempts: 0, last: null };
    if (id === 'p2') return { order: [], passed: false, attempts: 0, last: null };
    if (id === 'p3') return { artifact: '', order: [], stale: '', artifactRef: '', passed: false, attempts: 0, last: null };
    return { aRan: false, aAnswer: '', bRan: false, bAnswer: '', bAnswer2: '', bAnswer3: '', bOrder: [], whatIfStale: '', whatIfCancel: '', passed: false, attempts: 0, last: null };
  }

  function defaultPipeLevel() {
    var stages = {};
    PIPE_ORDER.forEach(function (id) { stages[id] = defaultPipeStage(id); });
    return { current: 'p1', completed: false, completedAt: null, firstTry: 0, stages: stages };
  }

  function defaultPipeState() {
    return { v: 1, level: 'base', levels: { base: defaultPipeLevel(), advanced: defaultPipeLevel() } };
  }

  function normalizePipe(saved) {
    var d = defaultPipeState();
    if (!saved || typeof saved !== 'object' || saved.v !== 1 || !saved.levels || typeof saved.levels !== 'object') return d;
    d.level = saved.level === 'advanced' ? 'advanced' : 'base';
    PIPE_LEVELS.forEach(function (lvKey) {
      var s = saved.levels[lvKey];
      if (!s || typeof s !== 'object') return;
      var t = d.levels[lvKey];
      if (typeof s.current === 'string' && t.stages[s.current]) t.current = s.current;
      t.completed = !!s.completed;
      t.completedAt = typeof s.completedAt === 'string' ? s.completedAt : null;
      var readLast = function (sr, tr) {
        if (sr.last && typeof sr.last === 'object') {
          if (sr.last.ok === true) tr.last = { ok: true };
          else if (sr.last.ok === false && Array.isArray(sr.last.problems)) {
            tr.last = { ok: false, problems: sr.last.problems.filter(function (p) { return typeof p === 'string'; }).slice(0, 20) };
          }
        }
        tr.passed = !!sr.passed;
        tr.attempts = Math.max(0, Number(sr.attempts) || 0);
      };
      var sr1 = s.stages && s.stages.p1;
      if (sr1 && typeof sr1 === 'object') {
        var tr1 = t.stages.p1;
        if (sr1.triggers && typeof sr1.triggers === 'object') PIPE_TRIGGERS.forEach(function (x) { if (sr1.triggers[x.id] === true) tr1.triggers[x.id] = true; });
        if (typeof sr1.topPerm === 'string' && findValue(PIPE_TOP_PERMS, sr1.topPerm)) tr1.topPerm = sr1.topPerm;
        if (sr1.deployPerms && typeof sr1.deployPerms === 'object') PIPE_DEPLOY_PERMS.forEach(function (x) { if (sr1.deployPerms[x.id] === true) tr1.deployPerms[x.id] = true; });
        if (typeof sr1.leak === 'string' && findValue(PIPE_LEAK_OPTIONS, sr1.leak)) tr1.leak = sr1.leak;
        readLast(sr1, tr1);
      }
      var sr2 = s.stages && s.stages.p2;
      if (sr2 && typeof sr2 === 'object') {
        var tr2 = t.stages.p2;
        if (Array.isArray(sr2.order)) sr2.order.forEach(function (id) { if (typeof id === 'string' && findById(PIPE_VERIFY, id) && tr2.order.indexOf(id) === -1) tr2.order.push(id); });
        readLast(sr2, tr2);
      }
      var sr3 = s.stages && s.stages.p3;
      if (sr3 && typeof sr3 === 'object') {
        var tr3 = t.stages.p3;
        if (typeof sr3.artifact === 'string' && findValue(PIPE_ARTIFACT_OPTIONS, sr3.artifact)) tr3.artifact = sr3.artifact;
        if (Array.isArray(sr3.order)) sr3.order.forEach(function (id) { if (typeof id === 'string' && findById(PIPE_DEPLOY_STEPS, id) && tr3.order.indexOf(id) === -1) tr3.order.push(id); });
        if (typeof sr3.stale === 'string' && findValue(PIPE_STALE_OPTIONS, sr3.stale)) tr3.stale = sr3.stale;
        if (typeof sr3.artifactRef === 'string' && findValue(PIPE_ARTIFACT_REF_OPTIONS, sr3.artifactRef)) tr3.artifactRef = sr3.artifactRef;
        readLast(sr3, tr3);
      }
      var sr4 = s.stages && s.stages.p4;
      if (sr4 && typeof sr4 === 'object') {
        var tr4 = t.stages.p4;
        tr4.aRan = sr4.aRan === true;
        tr4.bRan = sr4.bRan === true;
        if (typeof sr4.aAnswer === 'string' && findValue(PIPE_SCEN_A, sr4.aAnswer)) tr4.aAnswer = sr4.aAnswer;
        if (typeof sr4.bAnswer === 'string' && findValue(PIPE_SCEN_B7, sr4.bAnswer)) tr4.bAnswer = sr4.bAnswer;
        if (typeof sr4.bAnswer2 === 'string' && findValue(PIPE_SCEN_B9, sr4.bAnswer2)) tr4.bAnswer2 = sr4.bAnswer2;
        if (typeof sr4.bAnswer3 === 'string' && findValue(PIPE_SETTINGS, sr4.bAnswer3)) tr4.bAnswer3 = sr4.bAnswer3;
        if (Array.isArray(sr4.bOrder)) sr4.bOrder.forEach(function (id) { if (typeof id === 'string' && findById(PIPE_EVENTS, id) && tr4.bOrder.indexOf(id) === -1) tr4.bOrder.push(id); });
        if (typeof sr4.whatIfStale === 'string' && findValue(PIPE_WHATIF_STALE, sr4.whatIfStale)) tr4.whatIfStale = sr4.whatIfStale;
        if (typeof sr4.whatIfCancel === 'string' && findValue(PIPE_WHATIF_CANCEL, sr4.whatIfCancel)) tr4.whatIfCancel = sr4.whatIfCancel;
        readLast(sr4, tr4);
      }
      var ft = 0;
      PIPE_ORDER.forEach(function (id) {
        var st = t.stages[id];
        if (st.passed && st.attempts === 1) ft += 1;
      });
      t.firstTry = (s.firstTry === undefined) ? ft : Math.max(0, Math.min(4, Number(s.firstTry) || 0));
      var first = 'p4';
      for (var i = 0; i < PIPE_ORDER.length; i++) {
        var id = PIPE_ORDER[i];
        if (!t.stages[id].passed) {
          if (i === 0 || t.stages[PIPE_ORDER[i - 1]].passed) { first = id; break; }
        }
      }
      var curIdx = PIPE_ORDER.indexOf(t.current);
      if (curIdx > 0 && !t.stages[PIPE_ORDER[curIdx - 1]].passed) t.current = first;
      if (t.stages.p4.passed && !t.completed) {
        t.completed = true;
        t.completedAt = t.completedAt || new Date().toISOString();
      }
    });
    return d;
  }

  function evalPipeStage(stageId, st, adv) {
    var problems = [];
    if (stageId === 'p1') {
      var pickedT = PIPE_TRIGGERS.filter(function (t) { return !!st.triggers[t.id]; }).map(function (t) { return t.id; });
      var correctT = ['T1', 'T2'];
      if (!pickedT.length) problems.push('Не выбрано ни одного триггера.');
      PIPE_TRIGGERS.forEach(function (t) {
        if (st.triggers[t.id] && !t.correct) problems.push('Лишний триггер: ' + t.text + ' — ' + t.why);
      });
      var missT = correctT.filter(function (id) { return pickedT.indexOf(id) === -1; });
      if (missT.length) problems.push('Не хватает обязательных триггеров: выбрано ' + (correctT.length - missT.length) + ' из 2. Нужны события, на которых работает реальный ci-cd.yml (PR в main и push в main).');

      if (!st.topPerm) problems.push('Не выбраны права на уровне workflow.');
      else {
        var tp = findValue(PIPE_TOP_PERMS, st.topPerm);
        if (!tp) problems.push('Неизвестный вариант прав workflow.');
        else if (st.topPerm !== 'read') problems.push('Права workflow — «' + tp.label + '»: ' + tp.why);
      }

      var pickedD = PIPE_DEPLOY_PERMS.filter(function (p) { return !!st.deployPerms[p.id]; }).map(function (p) { return p.id; });
      var correctD = ['PD1', 'PD2', 'PD3'];
      if (!pickedD.length) problems.push('Не выбраны права job deploy.');
      PIPE_DEPLOY_PERMS.forEach(function (p) {
        if (st.deployPerms[p.id] && !p.correct) problems.push('Лишнее право deploy: ' + p.text + ' — ' + p.why);
      });
      var missD = correctD.filter(function (id) { return pickedD.indexOf(id) === -1; });
      if (missD.length) problems.push('Права deploy неполные: выбрано ' + (correctD.length - missD.length) + ' из ' + correctD.length + '. deploy нужны pages: write, id-token: write и contents: read (job-level блок заменяет верхний).');

      if (adv) {
        if (!st.leak) problems.push('Не выбран шаг, который остановит попадание лекционного файла в индекс.');
        else {
          var lo = findValue(PIPE_LEAK_OPTIONS, st.leak);
          if (st.leak !== 'public') problems.push('Утечка в индекс: ' + lo.why);
        }
      }
      return { ok: problems.length === 0, problems: problems };
    }

    if (stageId === 'p2') {
      var order = (st.order || []).filter(function (id) { return !!findById(PIPE_VERIFY, id); });
      var allIds = PIPE_VERIFY_ORDER;
      if (order.length !== allIds.length || !sameSet(order, allIds)) {
        var missing = allIds.filter(function (id) { return order.indexOf(id) === -1; });
        problems.push('В цепочке verify должны быть все 6 шагов по одному разу (сейчас ' + order.length + ' из 6).' + (missing.length ? ' Не хватает: ' + missing.join(', ') + '.' : ''));
      } else if (order.join(',') !== PIPE_VERIFY_ORDER.join(',')) {
        var pos = {};
        order.forEach(function (id, i) { pos[id] = i; });
        if (pos.V1 !== 0) problems.push('V1 (checkout, setup-node, npm ci) должен идти первым: без него нет репозитория и зависимостей.');
        else if (pos.V3 < pos.V2) problems.push('check:public-files (V2) — дешёвая проверка белого списка путей — идёт раньше unit/api (V3).');
        else if (pos.V4 < pos.V3) problems.push('Браузерные тесты (V4) не могут идти раньше unit/api (V3): сначала быстрое, потом дорогое.');
        else if (pos.V5 < pos.V4) problems.push('build:pages (V5) идёт после браузерных тестов (V4): сайт собирают только после зелёных e2e.');
        else if (pos.V6 < pos.V5) problems.push('test:pages (V6) проверяет уже собранный dist/, поэтому идёт после build:pages (V5).');
        else problems.push('Порядок шагов verify не совпадает с ci-cd.yml: V1 → V2 → V3 → V4 → V5 → V6.');
      }
      return { ok: problems.length === 0, problems: problems };
    }

    if (stageId === 'p3') {
      if (!st.artifact) problems.push('Не выбрано правило сборки и передачи артефакта.');
      else {
        var ao = findValue(PIPE_ARTIFACT_OPTIONS, st.artifact);
        if (!ao) problems.push('Неизвестный вариант правила артефакта.');
        else if (st.artifact !== 'once') problems.push('Артефакт: ' + ao.why);
      }
      var dorder = (st.order || []).filter(function (id) { return !!findById(PIPE_DEPLOY_STEPS, id); });
      dorder.forEach(function (id) {
        var s = findById(PIPE_DEPLOY_STEPS, id);
        if (s && !s.correct) problems.push('Лишний шаг в deploy: ' + s.label + ' — ' + s.note);
      });
      var missD2 = PIPE_DEPLOY_ORDER.filter(function (id) { return dorder.indexOf(id) === -1; });
      if (missD2.length) {
        problems.push('В цепочке deploy не хватает обязательных шагов: выбрано ' + (PIPE_DEPLOY_ORDER.length - missD2.length) + ' из ' + PIPE_DEPLOY_ORDER.length + ' (Reject stale candidate → deploy-pages → Record release).');
      } else if (dorder.length === PIPE_DEPLOY_ORDER.length && dorder.join(',') !== PIPE_DEPLOY_ORDER.join(',')) {
        problems.push('Порядок deploy неверный: сначала Reject stale candidate, затем deploy-pages, затем Record release.');
      }
      if (!st.stale) problems.push('Не выбрано, что проверяет Reject stale candidate.');
      else {
        var so = findValue(PIPE_STALE_OPTIONS, st.stale);
        if (!so) problems.push('Неизвестный вариант проверки stale candidate.');
        else if (st.stale !== 'full') problems.push('Reject stale candidate — «' + so.label + '»: ' + so.why);
      }
      if (adv) {
        if (!st.artifactRef) problems.push('Не выбрано, что получает deploy-pages (artifact_name или artifact_id).');
        else {
          var ar = findValue(PIPE_ARTIFACT_REF_OPTIONS, st.artifactRef);
          if (!ar) problems.push('Неизвестный вариант получения артефакта.');
          else if (st.artifactRef !== 'name') problems.push('Артефакт в deploy: ' + ar.why);
        }
      }
      return { ok: problems.length === 0, problems: problems };
    }

    /* p4 */
    if (!st.aRan) problems.push('Сценарий A не запущен: нажмите «Запустить сценарий A» и посмотрите трассу.');
    if (!st.aAnswer) problems.push('Не выбран ответ по сценарию A.');
    else {
      var oa = findValue(PIPE_SCEN_A, st.aAnswer);
      if (!oa) problems.push('Неизвестный вариант ответа по сценарию A.');
      else if (st.aAnswer !== 'ok') problems.push('Сценарий A: ' + oa.why);
    }
    if (!st.bRan) problems.push('Сценарий B не запущен: нажмите «Запустить сценарий B» и посмотрите таймлайн.');
    if (!adv) {
      if (!st.bAnswer) problems.push('Не выбран ответ на вопрос о t=7 (сценарий B).');
      else {
        var o1 = findValue(PIPE_SCEN_B7, st.bAnswer);
        if (!o1) problems.push('Неизвестный вариант ответа о t=7.');
        else if (st.bAnswer !== 'b7') problems.push('Сценарий B, t=7: ' + o1.why);
      }
      if (!st.bAnswer2) problems.push('Не выбран ответ на вопрос о t=9 (сценарий B).');
      else {
        var o2 = findValue(PIPE_SCEN_B9, st.bAnswer2);
        if (!o2) problems.push('Неизвестный вариант ответа о t=9.');
        else if (st.bAnswer2 !== 'b9') problems.push('Сценарий B, t=9: ' + o2.why);
      }
    } else {
      var evOrder = (st.bOrder || []).filter(function (id) { return !!findById(PIPE_EVENTS, id); });
      var allEv = PIPE_EVENT_ORDER;
      if (evOrder.length !== allEv.length || !sameSet(evOrder, allEv)) {
        var missEv = allEv.filter(function (id) { return evOrder.indexOf(id) === -1; });
        problems.push('В таймлайне сценария B должны быть все 6 событий по одному разу (сейчас ' + evOrder.length + ' из 6).' + (missEv.length ? ' Не хватает: ' + missEv.join(', ') + '.' : ''));
      } else if (evOrder.join(',') !== allEv.join(',')) {
        problems.push('Порядок событий сценария B неверный. B (d0c0212) финиширует на t=7 и публикуется; A (77247a0) финиширует на t=9, встаёт в очередь и отклоняется stale-check; сайт остаётся на d0c0212.');
      }
      if (!st.whatIfStale) problems.push('Не выбран ответ «что если убрать stale-check».');
      else {
        var w1 = findValue(PIPE_WHATIF_STALE, st.whatIfStale);
        if (!w1) problems.push('Неизвестный вариант «что если убрать stale-check».');
        else if (st.whatIfStale !== 'overwrite') problems.push('Что если убрать stale-check: ' + w1.why);
      }
      if (!st.whatIfCancel) problems.push('Не выбран ответ «что если включить cancel-in-progress: true».');
      else {
        var w2 = findValue(PIPE_WHATIF_CANCEL, st.whatIfCancel);
        if (!w2) problems.push('Неизвестный вариант «что если cancel-in-progress: true».');
        else if (st.whatIfCancel !== 'interrupt') problems.push('Что если cancel-in-progress: true: ' + w2.why);
      }
    }
    if (!st.bAnswer3) problems.push('Не выбрана комбинация настроек deploy (stale-check, cancel-in-progress, queue).');
    else {
      var o3 = findValue(PIPE_SETTINGS, st.bAnswer3);
      if (!o3) problems.push('Неизвестный вариант настроек deploy.');
      else if (st.bAnswer3 !== 'ok') problems.push('Настройки deploy: ' + o3.why);
    }
    return { ok: problems.length === 0, problems: problems };
  }

  /* =====================================================================
   *  t14-pipeline — интерфейс
   * ===================================================================== */

  function mountPipeline(root, api) {
    var h = api.h;
    root.appendChild(h('style', null, CSS));
    var wrap = h('div', { class: 't14-root' });
    root.appendChild(wrap);

    var state = normalizePipe(api.loadState(defaultPipeState()));
    function save() { api.saveState(state); }
    function lv() { return state.levels[state.level]; }
    function isAdv() { return state.level === 'advanced'; }

    var chipEls = {};
    var levelRadios = {};
    var levelBar = h('div', { class: 't14-levelbar', role: 'group', 'aria-label': 'Уровень сложности' },
      h('span', { class: 't14-levelbar-title' }, 'Уровень:')
    );
    PIPE_LEVELS.forEach(function (key) {
      var input = h('input', { type: 'radio', name: 't14-p-level', value: key, checked: state.level === key });
      input.addEventListener('change', function () {
        if (!input.checked) return;
        state.level = key;
        save();
        syncLevelUI();
        renderAll();
        api.setResult('Уровень: ' + levelName(key) + '. Прогресс уровней хранится отдельно.', 'info');
      });
      levelRadios[key] = input;
      var chip = h('label', { class: 't14-chip' + (state.level === key ? ' on' : '') }, input, ' ' + (key === 'base' ? 'Базовый' : 'Продвинутый'));
      chipEls[key] = chip;
      levelBar.appendChild(chip);
    });
    levelBar.appendChild(h('span', { class: 'small muted' }, 'Схема: реальный .github/workflows/ci-cd.yml konspekt-app (d0c0212), симуляция локальная. В продвинутом уровне добавляются pull_request_target, утечка в индекс, artifact_name/artifact_id, порядок событий и «что если».'));

    var progressEl = h('p', { class: 'small muted t14-progress' });
    var stepperEl = h('ol', { class: 't14-stepper', 'aria-label': 'Этапы сборки конвейера' });
    var stepBtns = {};
    PIPE_ORDER.forEach(function (sid, i) {
      var btn = h('button', { type: 'button', class: 't14-step' },
        h('span', { class: 't14-step-kicker' }, 'Этап ' + (i + 1)),
        h('span', { class: 't14-step-title' }, PIPE_STAGES[sid].short),
        h('span', { class: 't14-step-state' }, '')
      );
      btn.addEventListener('click', function () {
        lv().current = sid;
        save();
        api.setResult('', 'info');
        renderStage(true);
        updateStepper();
      });
      stepBtns[sid] = btn;
      stepperEl.appendChild(h('li', null, btn));
    });
    wrap.appendChild(h('div', { class: 't14-top' }, levelBar, progressEl, stepperEl));

    var host = h('div', { class: 't14-pipe-host' });
    wrap.appendChild(host);

    function syncLevelUI() {
      PIPE_LEVELS.forEach(function (k) {
        levelRadios[k].checked = state.level === k;
        chipEls[k].classList.toggle('on', state.level === k);
      });
    }

    function firstUnlocked(L) {
      for (var i = 0; i < PIPE_ORDER.length; i++) {
        var id = PIPE_ORDER[i];
        if (!L.stages[id].passed && (i === 0 || L.stages[PIPE_ORDER[i - 1]].passed)) return id;
      }
      return 'p4';
    }

    function ensureUnlocked() {
      var L = lv();
      var curIdx = PIPE_ORDER.indexOf(L.current);
      if (curIdx < 0) L.current = firstUnlocked(L);
      else if (curIdx > 0 && !L.stages[PIPE_ORDER[curIdx - 1]].passed) L.current = firstUnlocked(L);
      save();
    }

    function updateStepper() {
      var L = lv();
      var passedCount = 0;
      var attempts = 0;
      PIPE_ORDER.forEach(function (sid, i) {
        var st = L.stages[sid];
        var unlocked = i === 0 || L.stages[PIPE_ORDER[i - 1]].passed;
        var current = L.current === sid;
        var labelState;
        if (st.passed) labelState = '✓ пройден';
        else if (st.attempts > 0) labelState = current ? '✗ есть ошибки · текущий' : '✗ есть ошибки';
        else labelState = current ? 'текущий' : (unlocked ? 'доступен' : 'заблокирован');
        if (st.passed) passedCount += 1;
        attempts += st.attempts;
        var btn = stepBtns[sid];
        btn.querySelector('.t14-step-state').textContent = labelState;
        btn.disabled = !unlocked;
        btn.classList.toggle('passed', !!st.passed);
        btn.classList.toggle('failed', !st.passed && st.attempts > 0);
        btn.classList.toggle('current', current);
        if (current) btn.setAttribute('aria-current', 'step'); else btn.removeAttribute('aria-current');
        btn.setAttribute('aria-label', 'Этап ' + (i + 1) + ': ' + PIPE_STAGES[sid].short + ' — ' + labelState + (unlocked ? '' : '; сначала пройдите предыдущий этап'));
      });
      progressEl.textContent = 'Пройдено этапов: ' + passedCount + ' из 4 · попыток: ' + attempts + ' · с первой попытки: ' + L.firstTry + ' · уровень: ' + levelName(state.level);
    }

    function renderAll() {
      syncLevelUI();
      updateStepper();
      renderStage(false);
    }

    function renderStage(focusHeading) {
      clearNode(host);
      var L = lv();
      var sid = L.current;
      var st = L.stages[sid];
      var section = h('section', { class: 't14-round', 'aria-labelledby': 't14-pipe-title' });
      var titleEl = h('h2', { id: 't14-pipe-title', tabindex: '-1' }, PIPE_STAGES[sid].label);
      section.appendChild(h('div', { class: 't14-round-head' },
        h('span', { class: 'badge badge-note' }, 'Этап ' + (PIPE_ORDER.indexOf(sid) + 1) + ' из 4 · ' + levelName(state.level) + ' уровень'),
        titleEl,
        h('p', { class: 't14-lead' }, PIPE_STAGE_INTRO[sid])
      ));
      var fb = h('div', { class: 't14-feedback', role: 'status', 'aria-live': 'polite', 'aria-atomic': 'true', tabindex: '-1' });
      if (st.passed) {
        section.appendChild(renderPipeReview(sid, st));
      } else {
        section.appendChild(buildPipeForm(sid, st, fb));
        if (st.last && !st.last.ok && Array.isArray(st.last.problems)) fillPipeFail(sid, st, fb, st.last);
      }
      section.appendChild(fb);
      host.appendChild(section);
      if (focusHeading) focusEl(titleEl);
    }

    function buildRadios(name, options, current, onPick) {
      var box = h('div', { class: 't14-options' });
      options.forEach(function (o, idx) {
        var id = 't14-' + name + '-' + idx;
        var input = h('input', { type: 'radio', id: id, name: 't14-' + name, value: o.value, checked: current === o.value });
        var label = h('label', { class: 't14-option' + (current === o.value ? ' on' : ''), for: id },
          input,
          h('span', { class: 't14-option-body' }, h('span', { class: 't14-option-main' }, o.label))
        );
        input.addEventListener('change', function () {
          if (!input.checked) return;
          Array.prototype.forEach.call(box.children, function (el) { el.classList.remove('on'); });
          label.classList.add('on');
          onPick(o.value);
        });
        box.appendChild(label);
      });
      return box;
    }

    function buildChecks(prefix, items, selectedMap, onToggle) {
      var box = h('div', { class: 't14-options' });
      items.forEach(function (it) {
        var id = 't14-' + prefix + '-' + it.id;
        var input = h('input', { type: 'checkbox', id: id, checked: !!selectedMap[it.id] });
        var label = h('label', { class: 't14-option' + (selectedMap[it.id] ? ' on' : ''), for: id },
          input,
          h('span', { class: 't14-option-body' }, h('span', { class: 't14-option-main' }, it.text))
        );
        input.addEventListener('change', function () {
          label.classList.toggle('on', input.checked);
          onToggle(it.id, input.checked);
        });
        box.appendChild(label);
      });
      return box;
    }

    function buildSelect(id, label, options, current, onChange) {
      var select = h('select', { id: id });
      select.appendChild(h('option', { value: '' }, '— выберите вариант —'));
      options.forEach(function (o) {
        select.appendChild(h('option', { value: o.value, selected: current === o.value }, o.label));
      });
      select.addEventListener('change', function () { onChange(select.value); });
      return h('div', { class: 'field full' }, h('label', { for: id }, label), select);
    }

    function traceList(items) {
      return h('ul', { class: 't14-trace', 'aria-label': 'Трасса сценария' }, items.map(function (it) {
        return h('li', { class: 't14-st-' + (it.kind || 'info') }, h('span', { class: 't14-tag' }, it.tag), it.text);
      }));
    }

    function traceAItems() {
      var items = [
        { kind: 'ok', tag: 'V1', text: 'checkout + setup-node + npm ci — успешно' },
        { kind: 'ok', tag: 'V2', text: 'check:public-files — успешно (белый список путей соблюдён)' },
        { kind: 'bad', tag: 'V3', text: 'test:unit: contract CRLF — FAIL (1 !== 2); test:api не запускался' },
        { kind: 'skip', tag: 'V4–V6', text: 'пропущены: шаг verify уже упал' },
        { kind: 'skip', tag: 'upload', text: 'пропущен: if success() && push main' },
        { kind: 'skip', tag: 'deploy', text: 'пропущен: needs verify' },
        { kind: 'info', tag: 'Итог', text: 'сайт остаётся на прежней версии (d0c0212); красный коммит не опубликован' }
      ];
      if (!isAdv()) {
        items.push({ kind: 'info', tag: 'Тест', text: 'CRLF-тест проверяет и количество слайдов, и заголовки: подмена split(/\\r\\n|\\n/) на split(\'\\n\') ломает разбор CRLF.' });
      }
      return items;
    }

    function traceBItems() {
      var items = [
        { kind: 'info', tag: 't=0', text: 'push 77247a0 → Verify A старт (≈9 мин)' },
        { kind: 'info', tag: 't=1', text: 'push d0c0212 → Verify B старт (≈6 мин)' },
        { kind: 'ok', tag: 't=7', text: 'Verify B зелёный → upload pages-d0c0212-1 → deploy B: main = d0c0212 = VERIFIED_SHA → публикация d0c0212' },
        { kind: 'info', tag: 't=9', text: 'Verify A зелёный → upload pages-77247a0-1 → deploy A встаёт в очередь (concurrency: github-pages-production, cancel-in-progress: false, queue: max)' }
      ];
      if (isAdv()) {
        items.push({ kind: 'skip', tag: 't=9', text: 'Reject stale candidate: VERIFIED_SHA 77247a0, текущий main d0c0212 — результат проверки и итог сайта скрыты до вашего ответа' });
      } else {
        items.push({ kind: 'bad', tag: 't=9', text: 'Reject stale candidate: VERIFIED_SHA 77247a0 ≠ main d0c0212 → Stale Pages candidate; deploy A падает' });
        items.push({ kind: 'info', tag: 'Итог', text: 'сайт остаётся на d0c0212; 77247a0 не опубликован' });
      }
      return items;
    }

    function buildPipeForm(sid, st, fb) {
      var adv = isAdv();
      var form = h('form', { class: 't14-form', novalidate: 'novalidate' });
      form.addEventListener('submit', function (event) {
        event.preventDefault();
        submitPipe(sid);
      });
      function touch() {
        clearNode(fb);
        st.last = null;
        save();
        updateStepper();
      }
      function addActions(box) {
        var clearBtn = h('button', { type: 'button', class: 'btn' }, 'Очистить ответы этапа');
        clearBtn.addEventListener('click', function () {
          var fresh = defaultPipeStage(sid);
          L_stage_reset(fresh);
          save();
          api.setResult('', 'info');
          renderStage(true);
          updateStepper();
        });
        box.appendChild(h('div', { class: 't14-actions' },
          h('button', { type: 'submit', class: 'btn primary' }, 'Проверить этап'),
          clearBtn
        ));
        return box;
      }
      function L_stage_reset(fresh) {
        /* очищаем только ответы текущего этапа, сохраняя счётчик попыток */
        var attempts = st.attempts;
        Object.keys(st).forEach(function (k) { delete st[k]; });
        Object.keys(fresh).forEach(function (k) { st[k] = fresh[k]; });
        st.attempts = attempts;
      }

      if (sid === 'p1') {
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, '1. Триггеры workflow'),
          h('p', { class: 't14-fs-note' }, 'Отметьте события, которые запускают «CI and Pages» в реальном ci-cd.yml.'),
          buildChecks('p1-trig', PIPE_TRIGGERS, st.triggers, function (id, on) {
            if (on) st.triggers[id] = true; else delete st.triggers[id];
            touch();
          })
        ));
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, '2. Права на уровне workflow'),
          h('p', { class: 't14-fs-note' }, 'Один вариант для всего workflow.'),
          buildRadios('p1-top', PIPE_TOP_PERMS, st.topPerm, function (v) { st.topPerm = v; touch(); })
        ));
        var depField = h('fieldset', { class: 't14-fieldset' },
          h('legend', null, '3. Права job deploy'),
          h('p', { class: 't14-fs-note' }, 'Job-level блок permissions заменяет верхний: отметьте всё, что нужно deploy, и ничего лишнего.'),
          buildChecks('p1-dep', PIPE_DEPLOY_PERMS, st.deployPerms, function (id, on) {
            if (on) st.deployPerms[id] = true; else delete st.deployPerms[id];
            touch();
          })
        );
        if (adv) {
          depField.appendChild(h('div', { class: 't14-fields', style: { marginTop: '10px' } },
            buildSelect('t14-p1-leak', 'В индекс попал файл Занятие14/Student.html. Какой шаг остановит пайплайн?', PIPE_LEAK_OPTIONS, st.leak, function (v) { st.leak = v; touch(); })
          ));
        }
        form.appendChild(depField);
        return addActions(form);
      }

      if (sid === 'p2') {
        var bank2 = PIPE_VERIFY_BANK.map(function (id) {
          var v = findById(PIPE_VERIFY, id);
          return { id: v.id, label: v.label, note: v.note };
        });
        var w2 = makeOrderWidget(h, {
          idPrefix: 't14-p2-card',
          bank: bank2,
          selected: st.order,
          listLabel: 'Собранная цепочка verify',
          listTitle: 'Цепочка verify',
          emptyText: 'Цепочка пуста: отмечайте карточки в банке в том порядке, в котором они должны выполняться.',
          onChange: function (order) { st.order = order; touch(); }
        });
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, 'Цепочка шагов verify'),
          h('p', { class: 't14-fs-note' }, 'Отметьте все 6 карточек в правильном порядке; порядок меняется кнопками «вверх» и «вниз» в списке справа.'),
          w2
        ));
        return addActions(form);
      }

      if (sid === 'p3') {
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, '1. Сборка и передача артефакта'),
          buildRadios('p3-art', PIPE_ARTIFACT_OPTIONS, st.artifact, function (v) { st.artifact = v; touch(); })
        ));
        var bank3 = PIPE_DEPLOY_BANK.map(function (id) {
          var d = findById(PIPE_DEPLOY_STEPS, id);
          return { id: d.id, label: d.label, note: d.note };
        });
        var w3 = makeOrderWidget(h, {
          idPrefix: 't14-p3-step',
          bank: bank3,
          selected: st.order,
          listLabel: 'Собранная цепочка deploy',
          listTitle: 'Цепочка deploy',
          emptyText: 'Цепочка deploy пуста: отметьте обязательные шаги и уберите лишние.',
          onChange: function (order) { st.order = order; touch(); }
        });
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, '2. Шаги job deploy и их порядок'),
          h('p', { class: 't14-fs-note' }, 'Отметьте только обязательные шаги и расставьте их по порядку.'),
          w3
        ));
        var p3fields = h('div', { class: 't14-fields' },
          buildSelect('t14-p3-stale', 'Что проверяет шаг Reject stale candidate?', PIPE_STALE_OPTIONS, st.stale, function (v) { st.stale = v; touch(); })
        );
        if (adv) {
          p3fields.appendChild(buildSelect('t14-p3-ref', 'Что получает deploy-pages и что проверяется как artifact_id?', PIPE_ARTIFACT_REF_OPTIONS, st.artifactRef, function (v) { st.artifactRef = v; touch(); }));
        }
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, '3. Проверка кандидата и артефакта'),
          p3fields
        ));
        return addActions(form);
      }

      /* p4: сценарии */
      var scenA = h('div', { class: 't14-scenario' },
        h('h3', null, 'Сценарий A. Красный CRLF-тест'),
        h('p', null, 'PR меняет в lib/renderB.js разбиение строк: split(/\\r\\n|\\n/) → split(\'\\n\'). Обязательный contract-тест CRLF входит в test:unit. Запустите Verify.'),
        h('div', { class: 't14-actions' })
      );
      var traceHostA = h('div', { 'aria-live': 'polite' });
      var runA = h('button', { type: 'button', class: 'btn' }, st.aRan ? 'Сценарий A прогнан ✓' : 'Запустить сценарий A');
      runA.addEventListener('click', function () {
        if (st.aRan) return;
        st.aRan = true;
        runA.textContent = 'Сценарий A прогнан ✓';
        traceHostA.appendChild(traceList(traceAItems()));
        touch();
      });
      scenA.querySelector('.t14-actions').appendChild(runA);
      scenA.appendChild(traceHostA);
      if (st.aRan) traceHostA.appendChild(traceList(traceAItems()));
      form.appendChild(scenA);
      form.appendChild(h('fieldset', { class: 't14-fieldset' },
        h('legend', null, 'Ответ по сценарию A'),
        h('p', { class: 't14-fs-note' }, 'Что произошло после красного CRLF-теста?'),
        buildRadios('p4-a', PIPE_SCEN_A, st.aAnswer, function (v) { st.aAnswer = v; touch(); })
      ));

      var scenB = h('div', { class: 't14-scenario' },
        h('h3', null, 'Сценарий B. Два быстрых merge в main'),
        h('p', null, 't=0: в main влит 77247a0 → запущен Verify A (≈9 мин). t=1: в main влит d0c0212 → запущен Verify B (≈6 мин). Оба Verify зелёные. Запустите конвейер и посмотрите таймлайн.'),
        h('div', { class: 't14-actions' })
      );
      var traceHostB = h('div', { 'aria-live': 'polite' });
      var runB = h('button', { type: 'button', class: 'btn' }, st.bRan ? 'Сценарий B прогнан ✓' : 'Запустить сценарий B');
      runB.addEventListener('click', function () {
        if (st.bRan) return;
        st.bRan = true;
        runB.textContent = 'Сценарий B прогнан ✓';
        traceHostB.appendChild(traceList(traceBItems()));
        touch();
      });
      scenB.querySelector('.t14-actions').appendChild(runB);
      scenB.appendChild(traceHostB);
      if (st.bRan) traceHostB.appendChild(traceList(traceBItems()));
      form.appendChild(scenB);

      if (!adv) {
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, 'Вопрос 1 по сценарию B: что произойдёт в t=7 после зелёного Verify B?'),
          buildRadios('p4-b7', PIPE_SCEN_B7, st.bAnswer, function (v) { st.bAnswer = v; touch(); })
        ));
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, 'Вопрос 2 по сценарию B: что произойдёт в t=9 после зелёного Verify A?'),
          buildRadios('p4-b9', PIPE_SCEN_B9, st.bAnswer2, function (v) { st.bAnswer2 = v; touch(); })
        ));
      } else {
        var evBank = PIPE_EVENT_BANK.map(function (id) {
          var ev = findById(PIPE_EVENTS, id);
          return { id: ev.id, label: ev.label };
        });
        var evWidget = makeOrderWidget(h, {
          idPrefix: 't14-p4-ev',
          bank: evBank,
          selected: st.bOrder,
          listLabel: 'Таймлайн сценария B',
          listTitle: 'Таймлайн сценария B',
          emptyText: 'Таймлайн пуст: отметьте все 6 событий в правильном порядке.',
          onChange: function (order) { st.bOrder = order; touch(); }
        });
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, 'Сценарий B: расставьте 6 событий по времени и причине'),
          h('p', { class: 't14-fs-note' }, 'Трасса в продвинутом уровне скрывает результат stale-check — восстановите ход событий сами.'),
          evWidget
        ));
      }

      form.appendChild(h('fieldset', { class: 't14-fieldset' },
        h('legend', null, 'Настройки deploy для сценария B'),
        h('p', { class: 't14-fs-note' }, 'Какая комбинация воспроизводит поведение реального ci-cd.yml и защищает сайт?'),
        buildRadios('p4-set', PIPE_SETTINGS, st.bAnswer3, function (v) { st.bAnswer3 = v; touch(); })
      ));

      if (adv) {
        var whatIf = h('div', { class: 't14-fields' },
          buildSelect('t14-p4-stale', 'Что будет, если убрать шаг Reject stale candidate?', PIPE_WHATIF_STALE, st.whatIfStale, function (v) { st.whatIfStale = v; touch(); }),
          buildSelect('t14-p4-cancel', 'Что будет, если включить cancel-in-progress: true?', PIPE_WHATIF_CANCEL, st.whatIfCancel, function (v) { st.whatIfCancel = v; touch(); })
        );
        form.appendChild(h('fieldset', { class: 't14-fieldset' },
          h('legend', null, 'Что если… (продвинутый уровень)'),
          whatIf
        ));
      }
      return addActions(form);
    }

    function fillPipeFail(sid, st, fb, last) {
      clearNode(fb);
      fb.appendChild(h('div', { class: 'error-box' },
        h('p', { class: 't14-feedback-title' }, 'Этап не пройден · попытка ' + st.attempts),
        h('ul', null, (last.problems || []).map(function (p) { return h('li', null, p); }))
      ));
      fb.appendChild(h('p', { class: 'small muted' }, 'Исправьте ответ и нажмите «Проверить этап» ещё раз. Подсказки — в боковой панели; они учитываются в попытке.'));
    }

    function submitPipe(sid) {
      var L = lv();
      var st = L.stages[sid];
      if (st.passed) return;
      st.attempts += 1;
      var res = evalPipeStage(sid, st, isAdv());
      if (res.ok) {
        st.passed = true;
        st.last = { ok: true };
        if (st.attempts === 1) L.firstTry += 1;
        var allDone = PIPE_ORDER.every(function (k) { return L.stages[k].passed; });
        if (allDone && !L.completed) {
          L.completed = true;
          L.completedAt = new Date().toISOString();
        }
        save();
        if (allDone && L.completed) completePipe();
        api.setResult('Этап «' + PIPE_STAGES[sid].short + '» пройден.', 'ok');
        renderStage(false);
        updateStepper();
        var heading = host.querySelector('h2');
        if (heading) focusEl(heading);
      } else {
        st.last = { ok: false, problems: res.problems };
        save();
        updateStepper();
        var fb = host.querySelector('.t14-feedback');
        fillPipeFail(sid, st, fb, st.last);
        api.setResult('Этап «' + PIPE_STAGES[sid].short + '» не пройден: ' + res.problems[0], 'error');
        if (fb) focusEl(fb);
      }
    }

    function reviewBlock(title, nodes) {
      return h('div', { class: 't14-rev-block' }, h('h3', null, title), nodes);
    }

    function renderPipeReview(sid, st) {
      var adv = isAdv();
      var box = h('div', { class: 't14-review' });
      box.appendChild(h('div', { class: 'ok-box' },
        h('p', { class: 't14-feedback-title' }, 'Этап пройден' + (st.attempts === 1 ? ' с первой попытки' : ' · попыток: ' + st.attempts)),
        h('p', null, sid === 'p1' ? 'Триггеры и права собраны верно: PR и push в main; contents: read наверху; write-права только у deploy.' :
          (sid === 'p2' ? 'Цепочка verify собрана в порядке реального ci-cd.yml: от окружения и дешёвых проверок к сборке и проверке dist/.' :
            (sid === 'p3' ? 'Артефакт собирается один раз в verify, deploy его не пересобирает и проверяет свежесть SHA.' :
              'Оба сценария разобраны верно: красный не публикуется, устаревший кандидат отклоняется, артефакт собирается один раз.')))
      ));

      if (sid === 'p1') {
        box.appendChild(reviewBlock('Триггеры', h('ul', { class: 't14-rev-list' }, PIPE_TRIGGERS.filter(function (t) { return t.correct; }).map(function (t) {
          return h('li', null, h('strong', null, t.text), ' — ' + t.why);
        }))));
        var top = findValue(PIPE_TOP_PERMS, 'read');
        box.appendChild(reviewBlock('Права workflow', h('p', null, h('strong', null, top.label), ' — ' + top.why)));
        box.appendChild(reviewBlock('Права job deploy', h('ul', { class: 't14-rev-list' }, PIPE_DEPLOY_PERMS.filter(function (p) { return p.correct; }).map(function (p) {
          return h('li', null, h('strong', null, p.text), ' — ' + p.why);
        }))));
        if (adv) {
          var lk = findValue(PIPE_LEAK_OPTIONS, 'public');
          box.appendChild(reviewBlock('Утечка файла в индекс', h('p', null, h('strong', null, lk.label), ' — ' + lk.why)));
        }
      } else if (sid === 'p2') {
        box.appendChild(reviewBlock('Порядок verify', h('ol', { class: 't14-rev-order' }, PIPE_VERIFY_ORDER.map(function (id) {
          var v = findById(PIPE_VERIFY, id);
          return h('li', null, h('strong', null, v.id + ': ' + v.label), ' — ' + v.note);
        }))));
      } else if (sid === 'p3') {
        var ao = findValue(PIPE_ARTIFACT_OPTIONS, 'once');
        box.appendChild(reviewBlock('Артефакт', h('p', null, h('strong', null, ao.label), ' — ' + ao.why)));
        box.appendChild(reviewBlock('Порядок deploy', h('ol', { class: 't14-rev-order' }, PIPE_DEPLOY_ORDER.map(function (id) {
          var d = findById(PIPE_DEPLOY_STEPS, id);
          return h('li', null, h('strong', null, d.label), ' — ' + d.note);
        }))));
        var so = findValue(PIPE_STALE_OPTIONS, 'full');
        box.appendChild(reviewBlock('Reject stale candidate', h('p', null, h('strong', null, so.label), ' — ' + so.why)));
        if (adv) {
          var ar = findValue(PIPE_ARTIFACT_REF_OPTIONS, 'name');
          box.appendChild(reviewBlock('artifact_name и artifact_id', h('p', null, h('strong', null, ar.label), ' — ' + ar.why)));
        }
      } else {
        var oa = findValue(PIPE_SCEN_A, 'ok');
        box.appendChild(reviewBlock('Сценарий A: красный CRLF-тест', h('p', null, h('strong', null, oa.label), ' — ' + oa.why)));
        var bItems = [];
        if (!adv) {
          var o1 = findValue(PIPE_SCEN_B7, 'b7');
          var o2 = findValue(PIPE_SCEN_B9, 'b9');
          bItems.push(h('li', null, h('strong', null, 't=7: '), o1.label, ' — ' + o1.why));
          bItems.push(h('li', null, h('strong', null, 't=9: '), o2.label, ' — ' + o2.why));
        } else {
          bItems.push(h('li', null, 'Таймлайн: ' + PIPE_EVENT_ORDER.map(function (id) { return findById(PIPE_EVENTS, id).label; }).join(' → ')));
          var w1 = findValue(PIPE_WHATIF_STALE, 'overwrite');
          var w2 = findValue(PIPE_WHATIF_CANCEL, 'interrupt');
          bItems.push(h('li', null, h('strong', null, 'Без stale-check: '), w1.label, ' — ' + w1.why));
          bItems.push(h('li', null, h('strong', null, 'cancel-in-progress: true: '), w2.label, ' — ' + w2.why));
        }
        var o3 = findValue(PIPE_SETTINGS, 'ok');
        bItems.push(h('li', null, h('strong', null, 'Настройки: '), o3.label, ' — ' + o3.why));
        box.appendChild(reviewBlock('Сценарий B: два быстрых merge', h('ul', { class: 't14-rev-list' }, bItems)));
      }

      var idx = PIPE_ORDER.indexOf(sid);
      var next = PIPE_ORDER[idx + 1];
      if (next) {
        var nextBtn = h('button', { type: 'button', class: 'btn primary' }, 'Следующий этап: ' + PIPE_STAGES[next].short + ' →');
        nextBtn.addEventListener('click', function () {
          lv().current = next;
          save();
          api.setResult('', 'info');
          renderStage(true);
          updateStepper();
        });
        box.appendChild(h('div', { class: 't14-actions' }, nextBtn));
      } else {
        box.appendChild(h('p', { class: 'small muted' }, 'Все четыре этапа пройдены: конвейер собран и проверен сценариями. Если панель записи в досье ниже не видна, значит запись уже сформирована ранее.'));
      }
      return box;
    }

    function completePipe() {
      var L = lv();
      var adv = isAdv();
      var stages = {};
      PIPE_ORDER.forEach(function (k) { stages[k] = { passed: !!L.stages[k].passed, attempts: L.stages[k].attempts }; });
      var hints = typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0;
      var observed = 'Собраны триггеры pull_request/push main; verify V1 → V6 (check-public-files, unit+api, visual+e2e, build:pages, test:pages); артефакт pages-<sha>-<attempt> загружается из verify; deploy D1 → D3 (Reject stale candidate → deploy-pages по artifact_name → Record release); права: contents: read наверху, pages: write + id-token: write + contents: read только у deploy. Сценарий A: красный CRLF-тест валит test:unit, артефакт не загружен, сайт не меняется. Сценарий B: d0c0212 (B) публикуется в t=7; 77247a0 (A) встаёт в очередь и отклоняется stale-check; сайт остаётся на d0c0212.' +
        (adv ? ' Дополнительно: pull_request_target отклонён, check:public-files ловит утечку в индекс, deploy-pages получает artifact_name, what-if stale-check и cancel-in-progress разобраны.' : '') +
        ' Этапов с первой попытки: ' + L.firstTry + ' из 4, подсказок: ' + hints + '.';
      api.complete({
        summary: 'Конвейер konspekt-app: один проверенный SHA до сайта, минимальные права, красный не публикуется',
        detail: 'Пройдены 4 этапа (' + levelName(state.level) + ' уровень) · с первой попытки: ' + L.firstTry + ' из 4 · подсказок: ' + hints + '.',
        entry: {
          type: 'finding',
          method: 'pipeline-design',
          requirementOrRisk: { text: 'Один проверенный SHA до сайта; минимальные права; без публикации красного', refs: ['CI-CD workflow konspekt-app'] },
          expected: 'Конвейер собирает dist/ один раз из проверенного SHA, не публикует красный результат, отклоняет устаревший кандидат и выдаёт write-права только job deploy.',
          observed: observed,
          conditions: { version: 'konspekt-app d0c0212 (.github/workflows/ci-cd.yml)', env: 'offline' },
          status: 'passed',
          decision: 'release',
          limitation: 'Учебная симуляция по ci-cd.yml (d0c0212): реальные прогоны GitHub Actions не запускались, права и гейты воспроизведены по файлу workflow.',
          provenance: 'own'
        },
        autoChecks: {
          trainer: 't14-pipeline',
          level: state.level,
          stages: stages,
          firstTry: L.firstTry,
          hintsUsed: hints,
          triggers: ['T1', 'T2'],
          topPermissions: 'contents: read',
          deployPermissions: ['pages: write', 'id-token: write', 'contents: read'],
          verifyOrder: PIPE_VERIFY_ORDER.slice(),
          deployOrder: PIPE_DEPLOY_ORDER.slice(),
          artifact: 'built once in verify; deploy uses artifact_name of the same run',
          scenarioA: 'verify red -> no artifact -> no deploy -> site unchanged',
          scenarioB: adv ? { timeline: PIPE_EVENT_ORDER.slice(), staleCheck: true, cancelInProgress: false } : { t7: 'd0c0212 published', t9: '77247a0 rejected as stale', staleCheck: true, cancelInProgress: false }
        }
      });
    }

    syncLevelUI();
    ensureUnlocked();
    renderAll();
  }

  /* =====================================================================
   *  Регистрация занятия 14
   * ===================================================================== */

  Q.registerLesson({
    id: 't14',
    number: 14,
    slug: 'release-ci-cd',
    title: 'Выпуск, CI/CD и безопасность поставки',
    summary: 'Допуск версии 2.3 движка курсов по свидетельствам: релизный совет с канарейкой 10% и порогом остановки 1%, условия повторного допуска, достаточность выборки, восстановление данных после необратимой миграции и сборка CI/CD-конвейера konspekt-app с одним проверенным SHA до сайта.',
    minutes: 80,
    source: 'Занятие-14.md §6.1–6.2; сверка 31.12.2026',
    trainers: [
      {
        id: 't14-release-council',
        kind: 'flagship',
        minutes: 13,
        title: 'Релизный совет „Движок курсов“: допуск 2.3',
        goal: 'Провести релизный совет по допуску v2.3 движка курсов: отложить выпуск из-за непроверенной необратимой миграции, назначить обязательные условия повторного допуска, остановить расширение канарейки 10% при доле ошибок v2.3 1,33% → 3,9%, выбрать восстановление данных по журналу миграции вместо отката кода или копии 10:00.',
        keywords: 'релизный совет, допуск выпуска, условия повторного допуска, канарейка 10%, 3,9%, 2/150, 14/2850, достаточность выборки, 299 попыток, 2990 запросов, SLO 99,9%, порог остановки 1%, feature flag, необратимая миграция, откат кода, восстановление данных, hold, limited',
        context: [
          '«Движок курсов» — учебный сервис из §6 отчёта: в общей базе 4 280 опубликованных конспектов, резервная копия — раз в сутки в 10:00. Числа учебные; реальные прогоны в тренажёре не выполняются.',
          'Версия 2.3 при старте каждого экземпляра запускает V14_migrate_urls и переписывает адреса всех 4 280 публикаций; обратного скрипта нет, на копии базы миграцию не запускали.',
          'Канарейка — ограниченный выпуск: новая версия получает долю трафика (здесь 10%), остальные запросы идут в прежнюю версию. Доля ошибок считается по версиям, а не по всему сервису.',
          'Порог остановки: доля ошибок v2.3 ≥ 1,0% за окно → расширение доли запрещено. SLO 99,9%: допустимая доля ошибок — 0,1%. Для 95% шанса увидеть хотя бы одну ошибку при истинной частоте 1% нужно n ≥ ln(0,05)/ln(0,99) ≈ 299 попыток на v2.3, то есть ≈2 990 запросов при канарейке 10%.',
          'Откат кода ≠ восстановление данных: v2.2 не читает новые адреса, копия 10:00 теряет публикации после 10:00, а feature flag переключает маршрутизацию, но не отменяет уже выполненную миграцию.',
          'Совет работает по уставу из 8 правил (R1–R8). В базовом уровне устав открыт, в продвинутом — свёрнут; прогресс уровней хранится отдельно.'
        ],
        theory: [
          { title: 'Обязательные и мягкие условия', text: 'Блокирующее условие (R1): необратимое изменение данных без проверки на копии, старых ссылок и восстановления. Мягкие условия (M-217, нагрузка 5× и 8 ч) входят в условия повторного допуска, но закрываются исправлением или ограниченным исключением со сроком.' },
          { title: 'Доли ошибок по версиям', text: 'Доля = ошибки ÷ попытки версии. 2/150 = 1,33%; 14/2 850 = 0,49%; 2/1 500 = 0,13% (общая доля окна); расширенное окно 10 000 запросов: v2.2 — 3/9 000 = 0,033% (SLI 99,97%, 0,33×), v2.3 — 39/1 000 = 3,9% (SLI 96,1%, 39×), всего 42/10 000 = 0,42% (SLI 99,58%, 4,2×). Порог 1% применяется к доле v2.3, а не к общей доле.' },
          { title: 'Достаточность выборки', text: 'n = ln(0,05)/ln(0,99) ≈ 299 попыток на v2.3 при истинной частоте 1% и вероятности 95%. При канарейке 10% это ≈2 990 запросов всего; 150 попыток дают лишь ≈78% шанса увидеть ошибку. Меньше 299 — «v2.3 хуже v2.2» не доказано, но порог остановки всё равно действует.' },
          { title: 'Порог остановки и расширения', text: 'Остановка расширения: доля ошибок v2.3 ≥ 1% за окно. Первое превышение без вреда → оставить 10% и разобрать. Подтверждённое превышение (на плановом объёме ≥ 299 попыток) или вред данным → флаг v2.3 на 0%. Расширение допустимо только при доле < 1%, выборке ≥ 299 и отсутствии повреждений.' },
          { title: 'SLO 99,9%', text: 'Допустимая доля ошибок — 0,1%. Burn rate — во сколько раз доля ошибок выше допустимых 0,1%: v2.2 — 0,033% / 0,1% = 0,33× (здорова), v2.3 — 3,9% / 0,1% = 39×, сервис — 0,42% / 0,1% = 4,2×.' },
          { title: 'Восстановление данных', text: 'Остановить запись через v2.3 (флаг 0%), сохранить журнал миграции, зафиксировать затронутые публикации, восстановить исходные адреса и применить дельту, проверить старые ссылки и публикацию 10:15, затем возобновить запись.' }
        ],
        hints: [
          'Раунд 1: какое изменение данных необратимо и что для него не проверено? Раунд 2: сравнивай долю ошибок v2.3 с порогом 1%, а не общую долю окна. Раунд 4: копия 10:00 не содержит публикацию 10:15.',
          'Необратимая миграция запускается при старте каждого экземпляра v2.3, и feature flag её не отменяет. Достаточность: n = ln(0,05)/ln(0,99) ≈ 299 попыток на v2.3; при 10% канарейке это 299 ÷ 0,10 ≈ 2 990 запросов.',
          'Раунд 2: 2 ÷ 150 × 100 = 1,33% ≥ 1% → расширение запрещено; 150 < 299 → «v2.3 хуже v2.2» ещё не доказано; вреда нет → оставить 10% и разобрать ошибки.',
          'Раунд 3: 39 ÷ 1 000 × 100 = 3,9% ≥ 1% на плановом объёме → подтверждённое превышение, флаг v2.3 на 0% (≤ 2 мин); сервис: (39 + 3) ÷ 10 000 × 100 = 0,42%; burn rate v2.3 3,9 ÷ 0,1 = 39×, сервиса 0,42 ÷ 0,1 = 4,2×. Раунд 4: сначала остановить запись, потом фиксировать журнал, восстанавливать адреса с дельтой и проверять.'
        ],
        source: 'Занятие-14.md §6.1; §3.3.2 (достаточность выборки, миграции), §5.1; сверка 31.12.2026',
        modelNote: 'Учебная модель: «Движок курсов» и свидетельства — из §6; согласовано с занятием 16 и каноническим окном из отчёта 16 (Курс 2027/Занятие-16, t16.js): канарейка 10% для v2.3, доля ошибок v2.3 3,9% (39 из 1 000), порог остановки 1% за 2 часа, SLO 99,9% (допустимо 0,1%). Первое окно канарейки 10% приведено к 1 500 запросам (150 на v2.3, 2 ошибки = 1,33%; v2.2 в окне 1 350/0), база v2.2 до выпуска — 2 850 попыток/14 ошибок = 0,49% из §6; расширенное окно — 10 000 запросов: v2.2 3/9 000 = 0,033% (SLI 99,97%, burn rate 0,33×), v2.3 39/1 000 = 3,9% (SLI 96,1%, 39×), всего 42/10 000 = 0,42% (SLI 99,58%, burn rate сервиса 4,2×). Достаточность: 299 попыток на v2.3, 2 990 запросов при 10% канарейке. ИИ-блок сокращён: в тренажёре только решение о допуске по свидетельствам; живые прогоны и замеры не выполняются.',
        mount: mountCouncil
      },
      {
        id: 't14-pipeline',
        kind: 'short',
        minutes: 6,
        title: 'Собери конвейер: один SHA до сайта',
        goal: 'Собрать из карточек конвейер реального konspekt-app (триггеры PR/push main, verify, артефакт, deploy с проверкой stale SHA, минимальные права), прогнать сценарии «красный CRLF-тест» и «два быстрых merge в main» и увидеть, что красный не публикуется, устаревший кандидат отклоняется, артефакт собирается один раз, а write-права есть только у deploy.',
        keywords: 'CI/CD, GitHub Actions, konspekt-app, ci-cd.yml, verify, deploy, GitHub Pages, артефакт, artifact_name, artifact_id, stale candidate, VERIFIED_SHA, permissions, contents: read, pages: write, id-token: write, pull_request_target, check:public-files, concurrency, cancel-in-progress, queue: max, CRLF',
        context: [
          'konspekt-app — реальный редактор курса; сайт публикуется на GitHub Pages workflow .github/workflows/ci-cd.yml из коммита d0c0212. В тренажёре — локальная симуляция по этому файлу, реальные прогоны GitHub Actions не запускаются.',
          'CI (Continuous Integration) — автоматическая проверка каждого изменения; CD (Continuous Delivery) — версия всегда готова к выпуску, установка требует разрешения; Continuous Deployment ставит автоматически после обязательных проверок.',
          'Артефакт — сохранённый результат сборки dist/. Workflow собирает его один раз в verify (build:pages с RELEASE_SHA), проверяет test:pages и загружает upload-pages-artifact только на push в main; deploy берёт artifact_name того же прогона.',
          'version.json на сайте содержит SHA коммита, из которого собран сайт. Шаг Reject stale candidate не даёт опубликовать устаревший кандидат: сверяет VERIFIED_SHA с GITHUB_SHA и с текущим main через gh api.',
          'Права: наверху permissions: contents: read; pages: write и id-token: write — только у job deploy (job-level блок заменяет верхний, поэтому contents: read повторяется в deploy). pull_request_target даёт workflow права базовой ветки и секреты для PR из форков — его в реальном workflow нет.'
        ],
        theory: [
          { title: 'Триггеры', text: 'on: pull_request → main и on: push → main. Загрузка артефакта и job deploy выполняются только при push в main и success().' },
          { title: 'Права', text: 'Верхний уровень: permissions: contents: read. Job deploy: contents: read, pages: write, id-token: write. Никаких write-all и write-прав на уровне workflow.' },
          { title: 'Порядок verify', text: 'checkout (ref: github.sha, persist-credentials: false) → setup-node (.node-version) → npm ci → check:public-files → test:unit → test:api → playwright install --with-deps chromium → test:visual → test:e2e → build:pages (RELEASE_SHA) → test:pages.' },
          { title: 'Артефакт и deploy', text: 'upload-pages-artifact: path dist/, name pages-<sha>-<attempt>, только push main. deploy: needs verify, environment github-pages, concurrency github-pages-production (cancel-in-progress: false, queue: max); шаги Reject stale candidate → deploy-pages (artifact_name) → Record release.' },
          { title: 'Stale candidate', text: 'Проверки: ARTIFACT_ID — цифры; VERIFIED_SHA == GITHUB_SHA; gh api repos/.../git/ref/heads/main == VERIFIED_SHA. Иначе job падает, сайт не меняется.' },
          { title: 'Гейты в PR и утечки', text: 'Ruleset требует прохождения проверки Verify; check:public-files сверяет git ls-files с белым списком путей из .github/public-files.txt (после интеграции тренажёров список расширен) и валит CI, если в индекс попал лекционный файл. Красный CRLF-тест в test:unit останавливает verify до загрузки артефакта.' }
        ],
        hints: [
          'Триггеры: PR в main проверяет, но не публикует; публикация — только push в main. pull_request_target не использовать.',
          'Права: наверху только contents: read; pages: write и id-token: write — только у job deploy. Job-level блок заменяет верхний, поэтому contents: read повторяется в deploy.',
          'Verify: сначала checkout + setup-node + npm ci, затем дешёвые проверки (public-files, unit/api), потом браузерные (visual, e2e), потом build:pages и test:pages (уже собранный dist/).',
          'Артефакт: build:pages и upload — один раз в verify (upload только на push main); deploy не пересобирает, а берёт artifact_name; artifact_id проверяется на формат. Reject stale candidate сверяет VERIFIED_SHA с GITHUB_SHA и текущим main.',
          'Сценарий B: B (d0c0212) финиширует на t=7 и публикуется; A (77247a0) финиширует на t=9, встаёт в очередь (cancel-in-progress: false) и отклоняется stale-check; сайт остаётся на d0c0212.'
        ],
        source: 'Занятие-14.md §6.2; konspekt-app/.github/workflows/ci-cd.yml (d0c0212); scripts/check-public-files.cjs; сверка 31.12.2026',
        modelNote: 'Данные — реальный .github/workflows/ci-cd.yml konspekt-app (d0c0212): триггеры, job verify и deploy, шаги, права, artifact_name/artifact_id, stale-check, concurrency. Симуляция локальная: GitHub Actions не запускаются, номера прогонов и времена (t=0…t=9) учебные.',
        mount: mountPipeline
      }
    ]
  });
})();
