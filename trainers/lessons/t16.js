/* Тренажёры занятия 16 «Эксплуатация, инциденты и итоговое заключение».
 * t16-on-call — «Дежурный и владелец сервиса»: 7 порций инцидента v2.3 по одной,
 *   решение по каждой порции до открытия следующей, детерминированные последствия,
 *   пятипольный отчёт об инциденте; 2 уровня.
 * t16-final-report — «Итоговое заключение по досье»: аудит полноты своего досье
 *   (Q.getDossier) или готового учебного набора (given-default), вердикт
 *   release/limited/hold/fix, заключение по структуре; текст — по рубрике.
 * Классический скрипт: без сети, без eval и динамического конструктора функций, без внешних зависимостей.
 * Подключается после core.js и dossier-core.js.
 * Источник: Занятие-16.md §6.1–6.2 (отдельная версия 16 + материалы объединённой
 * пары); сверка 31.12.2026. Канареечный срез согласован с t14.js (занятие 14). */
(function () {
  'use strict';

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') return;

  /* =====================================================================
   *  Стили (один <style> в root, префиксы .t16-…)
   * ===================================================================== */

  var CSS = [
    '.t16{display:flex;flex-direction:column;gap:14px;min-width:0}',
    '.t16 *{box-sizing:border-box}',
    '.t16-progress{display:flex;flex-direction:column;gap:8px;min-width:0}',
    '.t16-progress-line{margin:0;font-size:.92rem;color:var(--text-soft);line-height:1.45}',
    '.t16-steps{list-style:none;display:flex;flex-wrap:wrap;gap:6px;margin:0;padding:0;min-width:0}',
    '.t16-step{display:inline-flex;align-items:center;gap:6px;max-width:100%;min-width:0;padding:4px 10px;border:1px solid var(--border);border-radius:999px;background:var(--panel-alt);color:var(--text-soft);font-size:.82rem;line-height:1.35}',
    '.t16-step-mark{flex:0 0 auto;font-weight:700}',
    '.t16-step-text{min-width:0;overflow-wrap:anywhere}',
    '.t16-step[data-status="current"]{border-color:var(--accent);background:var(--accent-soft);color:var(--accent-strong);font-weight:700}',
    '.t16-step[data-status="done"]{border-color:var(--ok-border);background:var(--ok-bg);color:var(--ok)}',
    '.t16-step[data-status="locked"]{background:var(--panel);color:var(--muted)}',
    '.t16-portion{gap:10px;min-width:0}',
    '.t16-portion h2{margin:0;font-size:1.22rem;line-height:1.3;overflow-wrap:anywhere}',
    '.t16-portion h3{margin:8px 0 0;font-size:1.02rem;line-height:1.35;overflow-wrap:anywhere}',
    '.t16-portion p{margin:0}',
    '.t16-kv{display:grid;grid-template-columns:repeat(3,minmax(0,1fr));gap:8px;margin:0}',
    '.t16-kv>div{min-width:0;padding:9px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt)}',
    '.t16-kv dt{margin:0 0 2px;font-size:.78rem;line-height:1.3;color:var(--muted)}',
    '.t16-kv dd{margin:0;font-size:.95rem;font-weight:700;line-height:1.4;overflow-wrap:anywhere}',
    '.t16-pre{margin:0;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt);color:var(--text);font-family:var(--mono);font-size:.8rem;line-height:1.55;white-space:pre-wrap;overflow-wrap:anywhere;word-break:break-word;max-width:100%}',
    '.t16-trace{display:flex;flex-direction:column;gap:4px;min-width:0;padding:10px 12px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt)}',
    '.t16-trace strong{overflow-wrap:anywhere}',
    '.t16-trace p{margin:0;font-size:.92rem;line-height:1.5;overflow-wrap:anywhere}',
    '.t16-list{margin:0;padding-left:20px;display:flex;flex-direction:column;gap:4px;line-height:1.5}',
    '.t16-list li{overflow-wrap:anywhere}',
    '.t16 .t16-table{min-width:600px}',
    '.t16 .t16-table--narrow{min-width:460px}',
    '.t16 .t16-table td.num,.t16 .t16-table th.num{text-align:right;font-variant-numeric:tabular-nums;white-space:nowrap}',
    '.t16 .t16-table thead th{white-space:normal}',
    '.t16 .t16-table td{overflow-wrap:anywhere}',
    '.t16-tablebox{max-height:360px;overflow-y:auto}',
    '.t16-tablebox .t16-table{min-width:720px}',
    '.t16-form{display:flex;flex-direction:column;gap:12px;min-width:0}',
    '.t16-decision{min-width:0}',
    '.t16-decision h2,.t16-decision h3{margin:0;line-height:1.35;overflow-wrap:anywhere}',
    '.t16-decision h2{font-size:1.1rem}',
    '.t16-decision h3{font-size:1rem}',
    '.t16-fieldset{display:flex;flex-direction:column;gap:8px;min-width:0;margin:0;padding:10px 12px 12px;border:1px solid var(--border);border-radius:10px}',
    '.t16-fieldset legend{padding:0 6px;font-size:.95rem;font-weight:700;line-height:1.35;overflow-wrap:anywhere}',
    '.t16-legend-note{margin:0}',
    '.t16-choices{display:flex;flex-direction:column;gap:6px;min-width:0}',
    '.t16-choices-scroll{max-height:250px;overflow-y:auto;padding-right:4px}',
    '.t16-choice{display:flex;align-items:flex-start;gap:9px;min-width:0;min-height:44px;padding:8px 10px;border:1px solid var(--border);border-radius:10px;background:var(--panel);font-weight:400;line-height:1.45;cursor:pointer}',
    '.t16-choice:hover{border-color:var(--border-strong)}',
    '.t16-choice:focus-within{outline:3px solid var(--focus);outline-offset:2px}',
    '.t16-choice input{flex:0 0 auto;width:18px;height:18px;margin:3px 0 0;accent-color:var(--accent)}',
    '.t16-choice-body{display:flex;flex-direction:column;gap:2px;min-width:0;overflow-wrap:anywhere}',
    '.t16-choice-body strong{font-weight:700}',
    '.t16-choice-desc{display:block;font-size:.88rem;color:var(--text-soft);font-weight:400}',
    '.t16-calc{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:10px 12px;min-width:0}',
    '.t16-actions{display:flex;flex-wrap:wrap;align-items:center;gap:8px}',
    '.t16-feedback{display:flex;flex-direction:column;gap:6px;margin:0;outline:none}',
    '.t16-feedback p{margin:0}',
    '.t16-feedback ul{margin:4px 0 0;padding-left:20px}',
    '.t16-formula{margin:0;padding:8px 10px;border-left:3px solid var(--accent);border-radius:6px;background:var(--accent-soft);color:var(--text);font-size:.9rem;line-height:1.45;overflow-wrap:anywhere}',
    '.t16-flag{color:var(--err);font-weight:700;font-size:.82rem;white-space:nowrap}',
    '.t16-input-bad{border-color:var(--err-border)!important;background:var(--err-bg)!important}',
    '.t16-archive{border:1px solid var(--border);border-radius:10px;background:var(--panel);min-width:0}',
    '.t16-archive>summary{display:list-item;min-height:44px;padding:10px 14px;font-weight:700;line-height:1.4;cursor:pointer;border-radius:10px;overflow-wrap:anywhere}',
    '.t16-archive-body{display:flex;flex-direction:column;gap:12px;padding:0 14px 14px;min-width:0}',
    '.t16-archived{display:flex;flex-direction:column;gap:8px;min-width:0;padding:12px;border:1px dashed var(--border);border-radius:10px;background:var(--panel-alt)}',
    '.t16-archived h3{margin:0;font-size:1rem;line-height:1.35;overflow-wrap:anywhere}',
    '.t16-archived p{margin:0}',
    '.t16-locked{min-width:0}',
    '.t16-locked p{margin:0}',
    '.t16-result{display:flex;flex-direction:column;gap:10px;min-width:0}',
    '.t16-result h2{margin:0;font-size:1.2rem;line-height:1.3;overflow-wrap:anywhere}',
    '.t16-result h3{margin:4px 0 0;font-size:1rem;line-height:1.35}',
    '.t16-quote{margin:0;padding:10px 12px;border-left:3px solid var(--accent);border-radius:6px;background:var(--panel-alt);white-space:pre-wrap;overflow-wrap:anywhere;line-height:1.55}',
    '.t16-score{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:8px;margin:0}',
    '.t16-score>div{min-width:0;padding:8px 10px;border:1px solid var(--border);border-radius:10px;background:var(--panel-alt)}',
    '.t16-score dt{margin:0;font-size:.78rem;line-height:1.3;color:var(--muted)}',
    '.t16-score dd{margin:0;font-weight:700;font-size:.95rem;overflow-wrap:anywhere}',
    '.t16-start{min-width:0}',
    '.t16-start h2{margin:0;font-size:1.25rem;line-height:1.3}',
    '.t16-start p{margin:0}',
    '.t16-ev{display:flex;flex-direction:column;gap:2px;min-width:0}',
    '.t16-ev strong{overflow-wrap:anywhere}',
    '@media (max-width:680px){.t16-kv{grid-template-columns:repeat(2,minmax(0,1fr))}.t16-score{grid-template-columns:repeat(2,minmax(0,1fr))}}',
    '@media (max-width:520px){.t16-calc{grid-template-columns:minmax(0,1fr)}.t16-kv{grid-template-columns:minmax(0,1fr)}.t16-step{font-size:.78rem;padding:3px 8px}.t16-portion h2{font-size:1.1rem}.t16-choice{padding:8px}.t16-archive>summary{padding:8px 10px}.t16-archive-body{padding:0 10px 10px}}'
  ].join('\n');

  /* =====================================================================
   *  Общие помощники
   * ===================================================================== */

  function clone(value) { return JSON.parse(JSON.stringify(value)); }

  function trimStr(value) {
    return String(value === undefined || value === null ? '' : value).trim();
  }

  function sameSet(a, b) {
    if (!Array.isArray(a) || !Array.isArray(b)) return false;
    var x = a.slice().sort();
    var y = b.slice().sort();
    if (x.length !== y.length) return false;
    for (var i = 0; i < x.length; i++) if (x[i] !== y[i]) return false;
    return true;
  }

  /* Число из строки: принимает «1 234,75», «1234.75», «96,0%» (знак % отбрасывается). */
  function readNum(raw) {
    if (typeof raw === 'number') return isFinite(raw) ? raw : null;
    var s = String(raw === undefined || raw === null ? '' : raw)
      .replace(/\u00A0/g, ' ')
      .replace(/%/g, '')
      .replace(/\s+/g, '')
      .replace(',', '.');
    if (s === '' || !/^[-+]?\d*\.?\d+$/.test(s)) return null;
    var n = Number(s);
    return isFinite(n) ? n : null;
  }

  function closeTo(value, answer, tol) {
    if (value === null) return false;
    return Math.abs(value - answer) <= tol + 1e-9;
  }

  function flashBox(h, flash, id) {
    if (!flash) return null;
    var kind = flash.kind === 'ok' ? 'ok-box' : (flash.kind === 'error' ? 'error-box' : (flash.kind === 'warn' ? 'warn-box' : 'info-box'));
    var kids = [];
    if (flash.title) kids.push(h('strong', null, flash.title));
    (flash.lines || []).forEach(function (line) {
      if (line && typeof line === 'object' && line.nodeType) kids.push(h('p', null, line));
      else kids.push(h('p', null, String(line)));
    });
    return h('div', {
      class: 't16-feedback ' + kind,
      id: id || null,
      role: flash.kind === 'error' ? 'alert' : 'status',
      'aria-live': flash.kind === 'error' ? 'assertive' : 'polite',
      'aria-atomic': 'true',
      tabindex: '-1'
    }, kids);
  }

  function kvList(h, items) {
    return h('dl', { class: 't16-kv' }, items.map(function (it) {
      return h('div', null, h('dt', null, it[0]), h('dd', null, it[1]));
    }));
  }

  function dataTable(h, cfg) {
    var numFrom = cfg.numFrom === undefined ? 999 : cfg.numFrom;
    var head = h('tr', null, cfg.headers.map(function (label, i) {
      return h('th', { scope: 'col', class: i >= numFrom ? 'num' : null }, label);
    }));
    var body = h('tbody', null, cfg.rows.map(function (row) {
      return h('tr', null, row.map(function (cell, i) {
        var attrs = i === 0 ? { scope: 'row' } : { class: i >= numFrom ? 'num' : null };
        var tag = i === 0 ? 'th' : 'td';
        return h(tag, attrs, cell);
      }));
    }));
    var wrapClass = 'table-scroll' + (cfg.box ? ' t16-tablebox' : '');
    return h('div', { class: wrapClass, tabindex: '0', role: 'region', 'aria-label': cfg.aria || cfg.caption },
      h('table', { class: 'dossier-table t16-table' + (cfg.narrow ? ' t16-table--narrow' : '') },
        h('caption', null, cfg.caption),
        h('thead', null, head),
        body));
  }

  function radioGroup(h, cfg) {
    var inputs = [];
    var list = h('div', { class: 't16-choices' });
    cfg.options.forEach(function (opt) {
      var input = h('input', { type: 'radio', name: cfg.name, value: opt.id, checked: cfg.selected === opt.id });
      inputs.push(input);
      var bodyKids = [];
      if (opt.node) bodyKids.push(opt.node);
      else bodyKids.push(h('strong', null, opt.title || opt.label));
      if (opt.desc) bodyKids.push(h('span', { class: 't16-choice-desc' }, opt.desc));
      list.appendChild(h('label', { class: 't16-choice' }, input, h('span', { class: 't16-choice-body' }, bodyKids)));
    });
    var legendKids = [cfg.legend];
    if (cfg.flag) legendKids.push(h('span', { class: 't16-flag' }, ' — проверьте'));
    return {
      el: h('fieldset', { class: 't16-fieldset' },
        h('legend', null, legendKids),
        cfg.note ? h('p', { class: 'small muted t16-legend-note' }, cfg.note) : null,
        list),
      inputs: inputs,
      getValue: function () {
        for (var i = 0; i < inputs.length; i++) if (inputs[i].checked) return inputs[i].value;
        return '';
      }
    };
  }

  function checkboxGroup(h, cfg) {
    var inputs = [];
    var list = h('div', { class: 't16-choices' + (cfg.scroll ? ' t16-choices-scroll' : '') });
    var selected = cfg.selected || [];
    cfg.options.forEach(function (opt) {
      var input = h('input', { type: 'checkbox', name: cfg.name, value: opt.id, checked: selected.indexOf(opt.id) !== -1 });
      inputs.push(input);
      var bodyKids = [];
      if (opt.node) bodyKids.push(opt.node);
      else bodyKids.push(h('span', null, opt.title || opt.label));
      if (opt.desc) bodyKids.push(h('span', { class: 't16-choice-desc' }, opt.desc));
      list.appendChild(h('label', { class: 't16-choice' }, input, h('span', { class: 't16-choice-body' }, bodyKids)));
    });
    var legendKids = [cfg.legend];
    if (cfg.flag) legendKids.push(h('span', { class: 't16-flag' }, ' — проверьте'));
    return {
      el: h('fieldset', { class: 't16-fieldset' },
        h('legend', null, legendKids),
        cfg.note ? h('p', { class: 'small muted t16-legend-note' }, cfg.note) : null,
        list),
      inputs: inputs,
      getValues: function () {
        var out = [];
        for (var i = 0; i < inputs.length; i++) if (inputs[i].checked) out.push(inputs[i].value);
        return out;
      }
    };
  }

  function selectField(h, cfg) {
    var sel = h('select', { id: cfg.id });
    if (cfg.placeholder) {
      sel.appendChild(h('option', { value: '', selected: !cfg.value }, cfg.placeholder));
    }
    cfg.options.forEach(function (opt) {
      sel.appendChild(h('option', { value: opt.id, selected: cfg.value === opt.id }, opt.label));
    });
    var labelKids = [cfg.label];
    if (cfg.flag) labelKids.push(h('span', { class: 't16-flag' }, ' — проверьте'));
    return {
      el: h('div', { class: 'field' },
        h('label', { for: cfg.id }, labelKids),
        sel,
        cfg.note ? h('small', null, cfg.note) : null),
      select: sel
    };
  }

  function findOption(list, id) {
    for (var i = 0; i < list.length; i++) if (list[i].id === id) return list[i];
    return null;
  }

  function readOwnDossier() {
    try {
      var Qd = window.Q;
      if (!Qd || typeof Qd.getDossier !== 'function') {
        return { ok: false, reason: 'Досье недоступно: функция Q.getDossier() не найдена. Возьмите готовый учебный набор — он будет помечен given-default.' };
      }
      var d = Qd.getDossier();
      if (!d || !Array.isArray(d.entries)) {
        return { ok: false, reason: 'Досье недоступно: Q.getDossier() не вернул записи. Возьмите готовый учебный набор (given-default).' };
      }
      var entries = d.entries.filter(function (e) { return e && typeof e === 'object'; });
      if (!entries.length) {
        return {
          ok: false, empty: true,
          reason: 'Ваше досье пустое: в нём нет ни одной записи. Сначала пройдите тренажёры или возьмите готовый учебный набор — он будет помечен given-default и не считается вашей работой.'
        };
      }
      return { ok: true, entries: entries, alias: (d.owner && d.owner.alias) || 'student', total: entries.length };
    } catch (err) {
      return { ok: false, reason: 'Не удалось прочитать досье из localStorage. Возьмите готовый учебный набор (given-default).' };
    }
  }

  function findEntryInDossier(entry) {
    try {
      var Qd = window.Q;
      var d = Qd && typeof Qd.getDossier === 'function' ? Qd.getDossier() : null;
      if (!d || !Array.isArray(d.entries) || !entry) return null;
      for (var i = 0; i < d.entries.length; i++) {
        var e = d.entries[i];
        if (!e || e.trainerId !== entry.trainerId || e.type !== entry.type || e.method !== entry.method) continue;
        if (e.status !== entry.status || e.decision !== entry.decision) continue;
        if (e.conditions && entry.conditions && e.conditions.version === entry.conditions.version) return e.id;
      }
    } catch (err) { /* вне браузера или хранилище недоступно */ }
    return null;
  }

  /* =====================================================================
   *  t16-on-call: данные модели (§6.1; канарейка согласована с занятием 14)
   * ===================================================================== */

  var OC_PORTIONS = [
    { n: 1, title: 'Дашборд и регламент', short: 'SLI и SLO' },
    { n: 2, title: 'Окно инцидента 09:00–11:00', short: 'Расчёты' },
    { n: 3, title: 'Изменения и риски', short: 'Сдерживание' },
    { n: 4, title: 'Логи, трасса и дубли', short: 'Гипотеза' },
    { n: 5, title: 'После переключения', short: 'Восстановление' },
    { n: 6, title: 'Канарейка v2.3', short: 'Канарейка' },
    { n: 7, title: 'Досье до выпуска', short: 'Отчёт' }
  ];

  var OC_SLI_OPTIONS = [
    {
      id: 'http200',
      title: 'Доля запросов POST /api/build с ответом HTTP 200 за 5 минут',
      desc: 'Любой ответ 200 считается успехом.',
      why: 'HTTP 200 не равен успеху: без сохранённого черновика /api/build отвечает 200 с ok:false и не создаёт файл; медленные сборки дольше 3,0 с и нечитаемый файл тоже не отсеиваются.'
    },
    {
      id: 'ok',
      title: 'Доля запросов с HTTP 200 и ok:true за 5 минут',
      desc: 'Транспортный код и поле ok без проверки файла и времени.',
      why: 'Поле ok:true не проверяет, что файл output/presentation.html действительно создан и читается, и не ограничивает время 3,0 с.'
    },
    {
      id: 'work',
      title: 'Доля допустимых запросов сборки (черновик сохранён), завершившихся за ≤ 3,0 с с HTTP 200, ok:true и читаемым файлом output/presentation.html (slideCount ≥ 1)',
      desc: 'rejected без черновика исключается; потеря черновика из-за хранения — нет; result_opened — отдельный продуктовый сигнал.',
      why: 'Верно: SLI измеряет рабочий результат для пользователя за 3,0 с и проверяет файл; rejected без черновика исключается из знаменателя, а потеря черновика по вине хранения — нет.'
    },
    {
      id: 'opened',
      title: 'Доля пользовательских сессий, в которых событие result_opened пришло за 3 секунды',
      desc: 'Продуктовая аналитика открытия результата.',
      why: 'result_opened — продуктовый сигнал доставки и открытия; он может теряться и не равен серверному SLI сборки.'
    }
  ];

  var OC_CALC_FIELDS = [
    { id: 'budget', label: 'Бюджет ошибок на 30 суток, запросов', answer: 500, tol: 0, display: '500', short: 'бюджет', formula: '0,1% × 500 000 = ?' },
    { id: 'remaining', label: 'Остаток бюджета к 09:00 18-го дня, запросов', answer: 190, tol: 0, display: '190', short: 'остаток до инцидента', formula: 'бюджет − 310 = ?' },
    { id: 'bad', label: 'Плохих событий SLI за 2 часа (09:00–11:00)', answer: 26, tol: 0, display: '26', short: 'плохие за 2 ч', formula: '5xx + успешные, но > 3 с = ?' },
    { id: 'sli23', label: 'SLI v2.3 за 2 часа, %', answer: 576 / 600 * 100, tol: 0.05, display: '96,0', short: 'SLI v2.3', formula: 'хорошие ÷ все запросы v2.3 × 100% = ?' },
    { id: 'sliTotal', label: 'SLI сервиса за 2 часа, %', answer: 5974 / 6000 * 100, tol: 0.05, display: '99,57', short: 'SLI сервиса', formula: 'хорошие ÷ все запросы сервиса × 100% = ?' },
    { id: 'err23', label: 'Доля 5xx у v2.3 за 2 часа, %', answer: 22 / 600 * 100, tol: 0.05, display: '3,67', short: 'доля 5xx v2.3', formula: '5xx v2.3 ÷ все запросы v2.3 × 100% (не всего сервиса!) = ?' },
    { id: 'burn23', label: 'Burn rate v2.3 к цели 0,1%, ×', answer: 40, tol: 0.5, display: '40', short: 'burn rate v2.3', formula: 'доля плохих событий v2.3 ÷ 0,1% = ?' },
    { id: 'after', label: 'Остаток бюджета после 2 часов, запросов', answer: 164, tol: 0, display: '164', short: 'остаток после 2 ч', formula: 'остаток до инцидента − плохие за 2 ч = ?' }
  ];

  var OC_CONTAIN_OPTIONS = [
    { id: 'continue', title: 'Продолжать наблюдать', desc: 'Оставить v2.3 на 10% ещё 30 минут и смотреть на дашборд.' },
    { id: 'limit1', title: 'Ограничить канарейку до 1% на 30 минут', desc: 'Уменьшить долю v2.3, но не выключать её полностью.' },
    { id: 'flag', title: 'Выключить флаг v2.3: 10% → 0% за ≤ 2 мин', desc: 'Прекратить направлять новые запросы в v2.3; весь новый трафик идёт в v2.2.' },
    { id: 'rollback', title: 'Полный откат кода на v2.2', desc: 'Вернуть старый код целиком (25 мин).' },
    { id: 'ignore', title: 'Не откатывать из-за миграции и ничего не делать', desc: 'Считать, что раз миграция необратима, менять ничего нельзя.' }
  ];

  var OC_JUSTIFY_OPTIONS = [
    {
      id: 'right',
      title: 'Миграция необратима, но поток новых запросов в v2.3 — нет: флаг за ≤ 2 мин прекращает ущерб, не трогая схему и данные; «полный откат» потребовал бы восстанавливать БД из снимка (≈45 мин, ≈800 плохих).',
      why: 'Верно.'
    },
    {
      id: 'noop',
      title: 'Если миграция необратима, безопаснее не менять ничего и ждать.',
      why: 'Это смешивает «не откатывать миграцию» с «не ограничивать ущерб»: ошибки продолжаются (≈13 плохих/ч), а флаг не откатывает миграцию — он прекращает новые запросы в v2.3.'
    },
    {
      id: 'reverts',
      title: 'Флаг откатывает миграцию базы данных, поэтому он и есть полный откат.',
      why: 'Флаг переключает маршрутизацию: новые запросы идут в v2.2, уже выполненная миграция и данные не откатываются.'
    },
    {
      id: 'rb',
      title: 'Полный откат всегда безопаснее флага, потому что возвращает старый код.',
      why: 'При необратимой миграции старый код не решит проблему схемы: v2.2 с новой схемой работает, а «полный откат» потребует восстановления БД из снимка с потерей 2 ч записей и ≈800 плохих сборок.'
    }
  ];

  var OC_HYP_OPTIONS = [
    { id: 'cpu', label: 'Медленный код на CPU: v2.3 не хватает процессора.' },
    { id: 'pool', label: 'Тайм-аут записи в хранилище из-за ожидания пула соединений; повтор после тайм-аута без ключа идемпотентности создаёт дубль.' },
    { id: 'ddos', label: 'DDoS-атака на /api/build.' },
    { id: 'leak', label: 'Утечка памяти в v2.3.' }
  ];

  var OC_FACT_OPTIONS = [
    { id: 'cpu', label: 'CPU 35% — процессор не насыщен, при этом пул 20/20 занят и 48 запросов ждут соединение.' },
    { id: 'trace', label: 'В трассе T1 pool.wait = 1 840 мс из 1 970 мс записи; в логах reason=storage_timeout wait_ms=2000.' },
    { id: 'retry', label: 'У 5 из 7 подтверждённых дублей в логах есть retry=1 с тем же operation_id; есть duplicate_suspect record_id=8812/8813.' },
    { id: 'pii', label: 'В логах записаны id пользователя и содержимое конспекта — видно, кто виноват.' },
    { id: 'all7', label: 'У всех 7 дублей в логах есть retry=1.' },
    { id: 'p95', label: 'p95 0,94 с из досье доказывает, что причина — в коде рендеринга.' }
  ];

  var OC_UNPROVEN_OPTIONS = [
    { id: 'all7', label: 'Что повтор после тайм-аута без ключа идемпотентности — причина всех 7 дублей.' },
    { id: 'poolwait', label: 'Что pool.wait занимает 1 840 мс в трассе T1.' },
    { id: 'err5xx', label: 'Что у v2.3 за 2 часа 22 ответа 5xx.' },
    { id: 'cpu35', label: 'Что CPU в момент T1 — 35%.' }
  ];

  var OC_RECOVERY_CHECKS = [
    { id: 'two_windows', ok: true, label: 'Два последовательных 10-минутных окна с SLI ≥ 99,9% на сопоставимом потоке.' },
    { id: 'p95', ok: true, label: 'p95 времени ответа ≤ 1,0 с.' },
    { id: 'pool', ok: true, label: 'pool.wait p95 < 100 мс.' },
    { id: 'nodup', ok: true, label: 'Ноль новых дублей (7 старых остаются и разбираются отдельно).' },
    { id: 'file', ok: true, label: 'Контрольный файл output/presentation.html открывается и читается (slideCount ≥ 1).' },
    { id: 'queue', ok: true, label: 'Очередь на пул соединений равна 0.' },
    { id: 'one_window', ok: false, label: 'Достаточно одного 5-минутного окна без 5xx.' },
    { id: 'p95_bad', ok: false, label: 'p95 ≤ 2,1 с — как в момент инцидента.' },
    { id: 'old_dups', ok: false, label: 'Нужно, чтобы исчезли все 7 старых дублей.' },
    { id: 'cpu', ok: false, label: 'CPU < 50% в течение 10 минут.' }
  ];

  var OC_DECLARE_OPTIONS = [
    {
      id: 'confirmed_not_expand',
      label: 'Восстановление подтверждено по критерию (2 окна ≥ 99,9%, p95 0,93 с, pool.wait < 50 мс, очередь 0, новых дублей 0). Расширять канарейку нельзя, пока причина не разобрана и не исправлена.',
      why: 'Верно.'
    },
    {
      id: 'confirmed_expand',
      label: 'Восстановление подтверждено — можно сразу расширять канарейку до 50%.',
      why: 'Восстановление по критерию не означает, что причина устранена: повтор без ключа идемпотентности и риск дублей остаются, расширение — отдельное решение после разбора и исправления.'
    },
    {
      id: 'not_confirmed_dups',
      label: 'Восстановление не подтверждено: остались 7 старых дублей.',
      why: '7 старых дублей остаются, но критерий восстановления говорит о нуле НОВЫХ дублей; оба 10-минутных окна дали SLI 100% на сопоставимом потоке, p95 0,93 с, pool.wait p95 < 50 мс, очередь 0.'
    },
    {
      id: 'closed',
      label: 'Инцидент закрыт и причина устранена: раз ошибок нет, повтор больше не возникнет.',
      why: 'Ошибок нет после флага, но причина (pool.wait и повтор без ключа идемпотентности) не доказана для всех 7 дублей и не исправлена; закрывать разбор рано.'
    }
  ];

  var OC_CANARY_OPTIONS = [
    {
      id: 'expand100',
      label: 'Расширить канарейку v2.3 до 100%: 10% трафика мало для статистики.',
      why: 'Неверно: 39 из 1 000 = 3,9% при пороге 1% — подтверждённое превышение на плановом объёме (1 000 > 299). При 100% трафика 3,9% ошибок дали бы ≈390 ошибок на 10 000 запросов; уже сейчас доля сервиса 42 из 10 000 = 0,42% в 4,2 раза выше допустимых 0,1% по SLO 99,9%, а доля v2.3 (3,9%) — в 39 раз выше.'
    },
    {
      id: 'hold_flag0',
      label: 'Остановить расширение и перевести новые запросы v2.3 на 0% флагом (≤ 2 мин), разобрать 39 ошибок; данных о повреждении нет — восстановление из копии не требуется.',
      why: 'Верно: 3,9% ≥ 1% на 1 000 попытках (у v2.2 — 3 из 9 000 = 0,033%, SLI 99,97%; всего 42 из 10 000 = 0,42%, доля сервиса выше SLO 0,1% в 4,2 раза), флаг v2.3 → 0% за ≤ 2 мин, разбор ошибок; признаков повреждения данных нет.'
    },
    {
      id: 'stay10',
      label: 'Оставить 10% и продолжить наблюдение без изменений.',
      why: 'Это уже подтверждённое превышение на плановом объёме (1 000 > 299), а не первое единичное: правило требует перевести новые запросы v2.3 на 0% флагом.'
    },
    {
      id: 'restore',
      label: 'Откатить v2.3 и восстановить базу из копии 10:00.',
      why: 'Данных о повреждении нет: восстановление из копии 10:00 потеряло бы более поздние публикации. Для остановки ошибок достаточно флага v2.3 → 0% за ≤ 2 мин.'
    }
  ];

  var OC_REPORT_WHAT = [
    { id: 'v23_storage', label: 'Деградация v2.3 на канарейке 10%: тайм-ауты storage.write из-за ожидания пула соединений; за 2 ч у v2.3 22 ответа 5xx и 2 медленных успеха (SLI 96,0%); после флага v2.3 → 0% новые ошибки прекратились.' },
    { id: 'ddos', label: 'DDoS-атака на /api/build: аномальный рост запросов утром 18-го дня.' },
    { id: 'cpu', label: 'Перегрузка CPU на v2.3: процессор не справлялся с нагрузкой канарейки.' },
    { id: 'noise', label: 'Обычный шум канарейки: 3,67% — допустимое отклонение, инцидента нет.' },
    { id: 'leak', label: 'Утечка памяти в v2.3: сервис перезапускался каждые 10 минут.' }
  ];

  var OC_REPORT_IMPACT = [
    { id: 'right', label: 'За 2 ч (6 000 запросов) 26 плохих сборок (SLI сервиса 99,567%): у v2.3 — 24 из 600 (SLI 96,0%, 5xx 3,67%). Бюджет ошибок 190 → 164. За сутки 7 подтверждённых дублей (5 с retry=1), жалоба на двойную публикацию в 10:05; для 2 из 7 связь с retry не доказана.' },
    { id: 'zero', label: 'Влияния нет: HTTP 200 получили все запросы, файл не пострадал.' },
    { id: 'budget_dead', label: 'Бюджет ошибок исчерпан полностью: 500 из 500 плохих событий, остаток 0.' },
    { id: 'v22', label: 'Основной ущерб у v2.2: 5 400 запросов и 22 ответа 5xx.' },
    { id: 'dup0', label: 'Дублей нет: 7 записей — это плановые повторные публикации.' }
  ];

  var OC_REPORT_CAUSE = [
    { id: 'right', label: 'Сильная гипотеза: storage.write ждёт пул соединений (pool.wait 1 840 мс, пул 20/20, 48 в очереди, CPU 35%) и достигает тайм-аута 2 000 мс; повтор без ключа идемпотентности объясняет 5 из 7 дублей. Для всех 7 дублей связь не доказана.' },
    { id: 'cpu', label: 'Доказанная причина — нехватка CPU: профиль показал 100% загрузки процессора.' },
    { id: 'proven7', label: 'Доказано, что все 7 дублей вызваны повтором после тайм-аута.' },
    { id: 'ddos', label: 'Причина — внешняя атака; внутренние изменения ни при чём.' },
    { id: 'db', label: 'Причина — ошибка в коде рендеринга renderB: 13/13 тестов на a1b2 это доказывают.' }
  ];

  var OC_REPORT_ACTIONS = [
    { id: 'idem', ok: true, label: 'Ввести ключ идемпотентности на публикацию и тест «повтор после тайм-аута не создаёт дубль» (владелец: backend; до следующей канарейки; проверка: тест и повторный прогон).' },
    { id: 'pool', ok: true, label: 'Добавить метрику и алерт на pool.wait и storage_timeout, повторить нагрузочный тест (владелец: SRE/backend; до расширения канарейки; проверка: p95 pool.wait и тест).' },
    { id: 'dups', ok: true, label: 'Сверить и разобрать 7 подтверждённых дублей, связаться с пользователями, устранить лишние публикации (владелец: поддержка/backend; 2 рабочих дня; проверка: список дублей закрыт).' },
    { id: 'timeout', ok: false, label: 'Поднять тайм-аут storage.write до 30 с и увеличить пул до 200 — это устранит причину.' },
    { id: 'slo', ok: false, label: 'Повысить SLO до 100%, чтобы ошибки не расходовали бюджет.' },
    { id: 'blame', ok: false, label: 'Ограничиться дисциплинарными мерами: обязать инженеров внимательнее проверять релизы.' },
    { id: 'expand', ok: false, label: 'Сразу расширить канарейку до 50%: после флага сервис же стабилен.' }
  ];

  var OC_REPORT_LIMITS = [
    { id: 'not_all7', ok: true, label: 'Связь повтора с дублями не доказана для всех 7: у 2 дублей в логах нет retry=1.' },
    { id: 'untested', ok: true, label: 'Не проверялись ночное окно и пик 10×, безопасность, LLM-функции и полная доступность.' },
    { id: 'a1b2', ok: true, label: '13/13 тестов renderB на a1b2 не доказывают качество сборки v2.3: связь коммита a1b2 со сборкой v2.3 не подтверждена.' },
    { id: 'not_recovered', ok: false, label: 'Восстановление не подтверждено, потому что остались 7 старых дублей.' },
    { id: 'minutes', ok: false, label: 'Бюджет ошибок нельзя считать в запросах: 30 дней — это 43 800 минут, поэтому бюджет не определён.' },
    { id: 'prod', ok: false, label: 'Симуляция — живой замер продакшена, поэтому выводы переносятся на любой сервис без ограничений.' }
  ];

  var OC_RUBRIC = [
    { id: 'facts', label: 'Названы факты с числами и окном (2 ч, 6 000 запросов; v2.3 — 600, 22 ответа 5xx, 2 медленных успеха, SLI 96,0%).' },
    { id: 'hyp', label: 'Гипотеза отделена от доказанного: связь повтора с 5 из 7 дублей сильная, но для всех 7 не доказана.' },
    { id: 'actions', label: 'Действия проверяемые: у каждого есть владелец, срок и способ проверки; нет «улучшить внимательность».' },
    { id: 'limits', label: 'Указано, что не проверено и чего вывод не доказывает.' },
    { id: 'blameless', label: 'Тон blameless: разбираем систему и данные, а не обвиняем людей.' }
  ];

  var OC_SAMPLE_REPORT = [
    'Что случилось. 18-й день окна SLO, 09:00–11:00. После включения канарейки v2.3 на 10% допустимых запросов у v2.3 выросли ошибки сборки: 22 ответа 5xx и 2 успешных ответа медленнее 3 с из 600 запросов — SLI 96,0%, доля 5xx 3,67% (порог остановки 1,0%).',
    '',
    'Влияние. За 2 часа 26 плохих сборок из 6 000 (SLI сервиса 99,567%); остаток бюджета ошибок 164 из 190. За сутки подтверждено 7 дублей публикаций (у 5 — retry=1 с тем же operation_id), жалоба на двойную публикацию в 10:05.',
    '',
    'Причина (гипотеза). В трассе T1 storage.write занял 1 970 мс, из них pool.wait 1 840 мс; пул 20/20, 48 запросов в очереди, CPU 35%. Тайм-аут 2 000 мс и повтор без ключа идемпотентности объясняют 5 из 7 дублей; для 2 дублей связь не доказана.',
    '',
    'Сдерживание и восстановление. Флаг v2.3 10% → 0% за ≤ 2 мин; новые запросы идут в v2.2. Два 10-минутных окна по 500 запросов: SLI 100%, p95 0,93 с, pool.wait p95 < 50 мс, очередь 0, новых дублей 0, контрольный файл читается. 7 старых дублей остаются.',
    '',
    'Действия. 1) Ключ идемпотентности и тест повтора (backend, до следующей канарейки). 2) Метрика и алерт pool.wait и storage_timeout, нагрузочный тест (SRE/backend, до расширения канарейки). 3) Сверка и разбор 7 дублей (поддержка/backend, 2 дня). Повторная канарейка — только после исправления и проверки; канарейка 10% с 39 ошибками из 1 000 (3,9%) расширение остановила.',
    '',
    'Ограничения. Учебная симуляция на данных §6; не проверялись ночное окно, пик 10×, безопасность, LLM-функции и полная доступность; 13/13 тестов renderB на a1b2 не связаны со сборкой v2.3; связь повтора с 2 из 7 дублей не доказана.'
  ].join('\n');

  function ocFresh(level) {
    return {
      v: 1,
      level: level === 'advanced' ? 'advanced' : 'basic',
      started: false, stage: 1, done: false, failed: false, savedId: '',
      sli: { choice: '', attempts: 0, solved: false },
      calc: { values: {}, submits: 0, wrongFields: 0, solved: false, revealed: false, lastWrong: [] },
      containment: { selected: '', applied: '', attempts: 0, firstApplied: '', solved: false, justification: '', justificationAttempts: 0, justificationSolved: false, justificationRevealed: false },
      hypothesis: { hyp: '', facts: [], unproven: '', attempts: 0, solved: false, revealed: false },
      recovery: { checks: [], declare: '', attempts: 0, solved: false, revealed: false },
      canary: { choice: '', attempts: 0, solved: false, revealed: false },
      report: { what: '', impact: '', cause: '', actions: [], limits: [], text: '', rubric: [], attempts: 0, solved: false, revealed: false, lastWrong: [] },
      flash: null, log: [], entry: null, score: null
    };
  }

  function ocNormalize(raw) {
    var fresh = ocFresh(raw && raw.level === 'advanced' ? 'advanced' : 'basic');
    if (!raw || raw.v !== 1 || !raw.started) return fresh;
    var out = fresh;
    out.level = raw.level === 'advanced' ? 'advanced' : 'basic';
    out.started = true;
    out.stage = Math.min(7, Math.max(1, Number(raw.stage) || 1));
    out.done = !!raw.done && !!raw.entry && !!raw.score;
    out.failed = !!raw.failed && !!raw.score && !out.done;
    out.savedId = raw.savedId || '';
    ['sli', 'calc', 'containment', 'hypothesis', 'recovery', 'canary', 'report'].forEach(function (k) {
      if (raw[k] && typeof raw[k] === 'object') out[k] = Object.assign(out[k], raw[k]);
    });
    out.flash = raw.flash && typeof raw.flash === 'object' ? raw.flash : null;
    out.log = Array.isArray(raw.log) ? raw.log : [];
    out.entry = raw.entry || null;
    out.score = raw.score || null;
    if (!Array.isArray(out.calc.lastWrong)) out.calc.lastWrong = [];
    if (!Array.isArray(out.hypothesis.facts)) out.hypothesis.facts = [];
    if (!Array.isArray(out.recovery.checks)) out.recovery.checks = [];
    if (!Array.isArray(out.report.actions)) out.report.actions = [];
    if (!Array.isArray(out.report.limits)) out.report.limits = [];
    if (!Array.isArray(out.report.rubric)) out.report.rubric = [];
    if (!Array.isArray(out.report.lastWrong)) out.report.lastWrong = [];
    return out;
  }

  function ocStageSolved(s) {
    switch (s.stage) {
      case 1: return !!s.sli.solved;
      case 2: return !!s.calc.solved;
      case 3: return !!s.containment.solved;
      case 4: return !!s.hypothesis.solved;
      case 5: return !!s.recovery.solved;
      case 6: return !!s.canary.solved;
      case 7: return !!s.report.solved;
      default: return false;
    }
  }

  function ocContainPoints(s) {
    if (!s.containment.firstApplied) return 0;
    if (s.containment.firstApplied === 'flag') return 3;
    if (s.level === 'basic' && s.containment.firstApplied === 'rollback') return 1;
    return 0;
  }

  /* Детерминированные последствия решения о сдерживании. */
  function ocContainOutcome(level, choice) {
    if (choice === 'flag') {
      return {
        ok: true, kind: 'ok', bad: 0, dup: 0, verdict: 'Верно',
        text: 'Флаг v2.3 10% → 0% за ≤ 2 мин: новые запросы идут в v2.2, через 2 мин 5xx прекращаются, через 10 мин появляются контрольные данные. Новых плохих событий и дублей в модели не добавляется; бюджет остаётся 164. 7 старых дублей флаг не удаляет — их разбирают отдельно.'
      };
    }
    if (choice === 'limit1') {
      return {
        ok: false, kind: 'warn', bad: 1, dup: '0–1', verdict: 'Частично, не по регламенту',
        text: 'Ограничение до 1% на 30 мин: часть запросов всё ещё идёт в v2.3, 5xx остаются. Регламент при 3,67% ≥ 1,0% требует прекратить новые запросы в v2.3 полностью (0%). В модели: ≈ +1 плохое событие, 0–1 дубль.'
      };
    }
    if (choice === 'continue') {
      return {
        ok: false, kind: 'error', bad: 7, dup: 2, verdict: 'Ошибка',
        text: 'Ожидание 30 мин: 4,0% плохих в v2.3 сохраняются (≈13 плохих/ч по сервису), в пике ≈3,5 дубля/ч. За 30 минут в модели: +7 плохих, +2 дубля; регламент нарушен.'
      };
    }
    if (choice === 'rollback') {
      if (level === 'advanced') {
        return {
          ok: false, kind: 'error', bad: 800, dup: 2, verdict: 'Критическая ошибка',
          text: 'Миграция необратима: «полный откат» требует восстановления БД из снимка — ≈45 мин простоя, потеря 2 ч записей ≈ 800 плохих сборок (бюджет 164 будет превышен), +2 дубля. Флаг отключил бы новые запросы за ≤ 2 мин, не трогая схему и данные.'
        };
      }
      return {
        ok: false, kind: 'warn', bad: 5, dup: 1, verdict: 'Допустимо, но хуже флага',
        text: 'Схема обратно совместима, полный откат кода безопасен, но занимает 25 мин: остановка позже, чем флагом за ≤ 2 мин. В модели: +5 плохих, +1 дубль.'
      };
    }
    return {
      ok: false, kind: 'error', bad: '≈13/ч', dup: '≈0,5/ч', verdict: 'Ошибка',
      text: '«Не откатывать миграцию» ≠ «не ограничивать ущерб»: ошибки продолжаются — ≈13 плохих/ч и ≈0,5 дубля/ч, бюджет 164 тает. Флаг не откатывает миграцию, он прекращает новые запросы в v2.3.'
    };
  }

  function ocCalcSuccessLines() {
    return [
      'Бюджет = 0,1% × 500 000 = 500; остаток к 09:00 = 500 − 310 = 190.',
      'За 2 ч: v2.3 — 576 хороших из 600 → SLI 96,0% (плохих 24: 22 ответа 5xx + 2 медленных успеха); доля 5xx v2.3 = 22 / 600 = 3,67%. Сервис: 5 974 / 6 000 = 99,57% (26 плохих: 24 + 2).',
      'Burn rate v2.3 = 4,0% / 0,1% = 40× (сервис 4,33×, v2.2 0,37×). Остаток после 2 ч = 190 − 26 = 164 (32,8% от 500).',
      'Регламент сработал: 3,67% ≥ 1,0% → новые запросы в v2.3 прекращают (флаг 10% → 0%). При темпе ≈13 плохих/ч остатка 164 хватит ≈ на 12,6 ч; за сутки добавилось бы ≈312 плохих — больше 190.'
    ];
  }

  function ocHypSuccessLines() {
    return [
      'Основная гипотеза: тайм-аут storage.write из-за ожидания пула соединений; повтор после тайм-аута без ключа идемпотентности создаёт дубль.',
      'Подтверждают: CPU 35% (не насыщен), пул 20/20, 48 запросов ждут; в T1 pool.wait 1 840 мс из 1 970 мс записи; в логах reason=storage_timeout wait_ms=2000 и retry=1; у 5 из 7 дублей retry=1 с тем же operation_id.',
      'Не доказано: что повтор объясняет все 7 дублей — у 2 дублей связи с retry в логах нет. Это сильная гипотеза, а не установленная причина для всех 7.'
    ];
  }

  function ocRecoverySuccessLines() {
    return [
      'Критерий восстановления: два последовательных 10-минутных окна с SLI ≥ 99,9% на сопоставимом потоке, p95 ≤ 1,0 с, pool.wait p95 < 100 мс, ноль новых дублей, контрольный файл читается, очередь 0.',
      'После флага: 11:07–11:17 и 11:17–11:27 — по 500 запросов только к v2.2, 0 плохих, SLI 100%; p95 0,93 с; pool.wait p95 < 50 мс; очередь 0; новых дублей 0; GET /output/presentation.html отдаёт файл.',
      'Восстановление подтверждено по критерию, но 7 старых дублей остаются и разбираются отдельно; причина не устранена — расширение канарейки отдельное решение.'
    ];
  }

  function ocCanarySuccessLines() {
    return [
      'Канарейка v2.3: 10% трафика; за 2 часа 10 000 запросов, на v2.3 — 1 000 попыток и 39 ошибок = 3,9% ≥ порога 1,0% (у v2.2 — 3 ошибки из 9 000 = 0,033%, SLI 99,97%; всего 42 из 10 000 = 0,42%). Расширение остановлено, новые запросы v2.3 переводятся на 0% флагом (≤ 2 мин), ошибки разбираются.',
      '3,9% — в 39 раз выше допустимой доли 0,1% по SLO 99,9%; доля сервиса 0,42% — в 4,2 раза выше (burn rate 4,2×). Данных о повреждении нет, поэтому восстановление БД из копии 10:00 не требуется: оно потеряло бы более поздние публикации.',
      'Канон расширенного окна (отчёт 16, занятие 16; согласовано с занятием 14): 10% канарейка v2.3, 39 из 1 000 = 3,9%, у v2.2 — 3 из 9 000 = 0,033% (SLI 99,97%), всего 42 из 10 000 = 0,42% (в 4,2 раза выше SLO 0,1%, burn rate 4,2×); порог остановки 1% за 2 часа. Окно инцидента 09:00–11:00 (6 000 запросов, v2.3: 600 попыток, 5xx 3,67%, SLI 96,0%) — отдельные данные §6; окна не складываются.'
    ];
  }

  function ocReportSuccessLines() {
    return [
      'Отчёт: деградация v2.3 на канарейке 10% — 22 ответа 5xx и 2 медленных успеха из 600 (SLI 96,0%); за 2 часа 26 плохих из 6 000 (SLI сервиса 99,567%), остаток бюджета 164; 7 дублей за сутки (5 с retry=1).',
      'Причина — сильная гипотеза (pool.wait 1 840 мс, пул 20/20, CPU 35%, тайм-аут 2 000 мс, повтор без ключа идемпотентности), но для 2 из 7 дублей связь не доказана.',
      'Действия: ключ идемпотентности и тест повтора; метрика/алерт pool.wait и нагрузочный тест; разбор 7 дублей. Ограничения: не проверялись ночное окно, пик 10×, безопасность, LLM-функции и полная доступность; 13/13 renderB на a1b2 не связаны со сборкой v2.3.'
    ];
  }

  function ocScore(s) {
    var sli = s.sli.solved ? (s.sli.attempts === 0 ? 2 : 1) : 0;
    var calc = 0;
    if (s.calc.solved) {
      if (s.calc.revealed) calc = 0;
      else if (s.calc.submits === 1) calc = 3;
      else if (s.calc.wrongFields <= 2) calc = 2;
      else calc = 1;
    }
    var contain = s.containment.solved ? ocContainPoints(s) : 0;
    var justify = 0;
    if (s.level === 'advanced' && s.containment.justificationSolved) {
      justify = s.containment.justificationRevealed ? 0 : (s.containment.justificationAttempts === 0 ? 2 : 1);
    }
    var hyp = s.hypothesis.solved ? (s.hypothesis.revealed ? 0 : (s.hypothesis.attempts === 0 ? 2 : 1)) : 0;
    var rec = s.recovery.solved ? (s.recovery.revealed ? 0 : (s.recovery.attempts === 0 ? 2 : 1)) : 0;
    var can = s.canary.solved ? (s.canary.revealed ? 0 : (s.canary.attempts === 0 ? 2 : 1)) : 0;
    var rep = s.report.solved ? (s.report.revealed ? 0 : (s.report.attempts === 0 ? 2 : 1)) : 0;
    var base = sli + calc + contain + justify + hyp + rec + can + rep;
    var max = s.level === 'advanced' ? 18 : 16;
    var threshold = s.level === 'advanced' ? 14 : 12;
    var anyReveal = !!(s.calc.revealed || s.containment.justificationRevealed || s.hypothesis.revealed || s.recovery.revealed || s.canary.revealed || s.report.revealed);
    var hintsUsed = typeof apiHintsUsed === 'function' ? apiHintsUsed() : 0;
    var bonus = (!anyReveal && hintsUsed === 0) ? 1 : 0;
    return {
      parts: [
        { id: 'sli', label: 'SLI', got: sli, max: 2 },
        { id: 'calc', label: 'Расчёты', got: calc, max: 3 },
        { id: 'contain', label: 'Сдерживание', got: contain, max: 3 },
        { id: 'justify', label: 'Обоснование (усл.)', got: justify, max: s.level === 'advanced' ? 2 : 0 },
        { id: 'hyp', label: 'Гипотеза и факты', got: hyp, max: 2 },
        { id: 'rec', label: 'Критерий восстановления', got: rec, max: 2 },
        { id: 'can', label: 'Канарейка', got: can, max: 2 },
        { id: 'rep', label: 'Отчёт', got: rep, max: 2 }
      ],
      base: base, max: max, threshold: threshold, bonus: bonus, total: base + bonus,
      passed: base >= threshold, anyReveal: anyReveal, hintsUsed: hintsUsed,
      checks: { sli: sli, calc: calc, contain: contain, justify: justify, hypothesis: hyp, recovery: rec, canary: can, report: rep }
    };
  }

  /* apiHintsUsed подставляется в mount; вне mount не используется. */
  var apiHintsUsed = null;

  function ocBuildEntry(s, sc) {
    return {
      lesson: 16,
      trainerId: 't16-on-call',
      type: 'incident',
      method: 'incident-simulation',
      requirementOrRisk: {
        text: 'SLI/SLO, бюджет ошибок, сдерживание и восстановление сервиса',
        refs: ['SLI', 'SLO 99,9%', 'бюджет ошибок', 'blameless postmortem']
      },
      expected: 'SLI = доля допустимых запросов сборки с рабочей ссылкой за ≤ 3,0 с (HTTP 200, ok:true, читаемый output/presentation.html); SLO ≥ 99,9% за 30 суток (бюджет 500 из 500 000 запросов); при доле 5xx у v2.3 ≥ 1,0% за 2 ч — прекратить новые запросы в v2.3 (флаг 10% → 0%); расширение канарейки останавливают при доле ошибок ≥ 1%.',
      observed: 'За 2 ч (6 000 допустимых запросов): v2.3 — 600 запросов, 22 ответа 5xx (3,67%) и 2 медленных успеха, SLI 96,0%; сервис — 26 плохих из 6 000 (SLI 99,567%); остаток бюджета 190 → 164; 7 подтверждённых дублей за сутки (у 5 retry=1). После флага v2.3 → 0%: два 10-минутных окна по 500 запросов, SLI 100%, p95 0,93 с, pool.wait p95 < 50 мс, очередь 0, новых дублей 0, контрольный файл читается. Канарейка 10% (канон отчёта 16 и занятия 16, согласовано с занятием 14): на v2.3 — 39 ошибок из 1 000 (3,9%), у v2.2 — 3 из 9 000 (0,033%, SLI 99,97%), всего 42 из 10 000 = 0,42% (в 4,2 раза выше SLO 0,1%, burn rate 4,2×) → расширение остановлено, новые запросы v2.3 переведены на 0%.',
      conditions: { version: 'учебная модель инцидента v2.3 (данные §6)', env: 'offline' },
      status: 'failed',
      decision: 'fix',
      limitation: 'Учебная симуляция на детерминированных данных §6: не живой замер продакшена; связь повтора с 2 из 7 дублей не доказана; ночное окно, пик 10×, безопасность, LLM-функции и полная доступность не проверялись.',
      provenance: 'own',
      simulation: {
        level: s.level, score: sc.base, max: sc.max, bonus: sc.bonus,
        sli: 'work', containment: 'flag', canary: 'hold_flag0',
        budget: { total: 500, spentBefore: 310, remainingBefore: 190, bad2h: 26, remainingAfter: 164 },
        duplicates: { confirmed: 7, linkedToRetry: 5 },
        canaryCheck: {
          share: 10, v22Attempts: 9000, v22Errors: 3, v22ErrorShare: 0.033,
          v23Attempts: 1000, v23Errors: 39, v23ErrorShare: 3.9,
          totalAttempts: 10000, totalErrors: 42, totalErrorShare: 0.42, totalBurnRate: 4.2
        }
      }
    };
  }

  function mountOnCall(root, api) {
    var h = api.h;
    apiHintsUsed = function () { return typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0; };

    root.appendChild(h('style', { text: CSS }));
    var wrap = h('div', { class: 't16 t16-oncall' });
    root.appendChild(wrap);

    var state = ocNormalize(api.loadState(null));
    var pendingFocus = 'stage';
    var focusTarget = null;
    var feedbackTarget = null;
    var decisionFocus = null;

    function persist() { api.saveState(state); }

    function log(action, ok, detail) {
      state.log.push({ stage: state.stage, action: action, ok: !!ok, detail: detail || '' });
      if (state.log.length > 300) state.log.splice(0, state.log.length - 300);
    }

    function setFlash(kind, title, lines) { state.flash = { kind: kind, title: title, lines: lines || [] }; }

    function solved() { return ocStageSolved(state); }

    function focusNode(el) {
      if (!el || typeof el.focus !== 'function') return;
      try { el.focus(); } catch (err) { /* без фокуса */ }
    }

    function applyFocus() {
      if (pendingFocus === 'feedback' && feedbackTarget) { focusNode(feedbackTarget); pendingFocus = null; return; }
      if (pendingFocus === 'decision' && decisionFocus) { focusNode(decisionFocus); pendingFocus = null; return; }
      if (pendingFocus === 'stage' && focusTarget) { focusNode(focusTarget); pendingFocus = null; return; }
      if (pendingFocus) pendingFocus = null;
    }

    function ocFlash() {
      var fb = flashBox(h, state.flash, 't16-oc-feedback');
      if (fb) feedbackTarget = fb;
      return fb;
    }

    function actionsRow(buttons) {
      return h('div', { class: 't16-actions' }, buttons);
    }

    function markFeedback() {
      state.flash = state.flash || null;
    }

    /* ---------- Стартовый экран ---------- */

    function renderStart() {
      var radios = [];
      var list = h('div', { class: 't16-choices' });
      [
        { id: 'basic', title: 'Базовый уровень · 13 мин', desc: 'Схема БД обратно совместима: полный откат кода безопасен, но медленнее флага. Порог зачёта — 12 из 16 баллов.' },
        { id: 'advanced', title: 'Усложнённый уровень · 15 мин', desc: 'Вместе с v2.3 применена необратимая миграция: «полный откат» требует восстановления БД (≈45 мин, ≈800 плохих). Нужно обоснование; порог — 14 из 18 баллов.' }
      ].forEach(function (opt) {
        var input = h('input', { type: 'radio', name: 't16-oc-level', value: opt.id, checked: state.level === opt.id });
        radios.push(input);
        list.appendChild(h('label', { class: 't16-choice' }, input,
          h('span', { class: 't16-choice-body' }, h('strong', null, opt.title), h('span', { class: 't16-choice-desc' }, opt.desc))));
      });
      var startBtn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          var lvl = state.level;
          for (var i = 0; i < radios.length; i++) if (radios[i].checked) lvl = radios[i].value;
          state = ocFresh(lvl);
          state.started = true;
          log('start', true, 'Старт: ' + (state.level === 'advanced' ? 'усложнённый' : 'базовый') + ' уровень');
          persist();
          pendingFocus = 'stage';
          render();
          api.setResult('Инцидент начат. Открыта порция 1 из 7: дашборд и регламент.', 'info');
        }
      }, 'Начать инцидент');

      wrap.appendChild(h('section', { class: 'panel t16-start' },
        h('p', { class: 'eyebrow' }, 'Занятие 16 · Флагманский тренажёр'),
        h('h2', null, 'Дежурный и владелец сервиса'),
        h('p', null, '18-й день 30-суточного окна SLO, 11:00. Канарейка v2.3 на 10% трафика дала рост ошибок сборки. Вы получаете 7 порций данных по одной: следующая откроется только после верного решения по текущей. Ошибиться можно — модель покажет последствия, а решение можно исправить до перехода дальше.'),
        h('details', { class: 't16-archive' },
          h('summary', null, 'Минимум для старта (60 секунд)'),
          h('div', { class: 't16-archive-body' },
            h('ul', { class: 't16-list' },
              h('li', null, 'SLI — что считаем хорошим результатом. SLO — целевая доля за период (здесь ≥ 99,9% за 30 суток). Бюджет ошибок = (100% − SLO) × объём = 0,1% × 500 000 = 500 плохих событий. Остаток = бюджет − израсходовано.'),
              h('li', null, 'HTTP 200 ≠ успех: /api/build без сохранённого черновика отвечает 200 с ok:false и не создаёт файл.'),
              h('li', null, 'Burn rate = доля плохих событий / допустимая доля (0,1%). Например, 4,0% / 0,1% = 40×.'),
              h('li', null, 'Флаг (feature flag) выключает новую версию для новых запросов за ≤ 2 мин, не трогая БД. Полный откат возвращает старый код.'),
              h('li', null, 'Канарейка: если доля ошибок на канарейке ≥ 1% за окно, её долю не увеличивают; при подтверждённом превышении новые запросы версии переводят на 0% флагом.'),
              h('li', null, 'Отчёт об инциденте: факт → гипотеза → проверка; действия с владельцем, сроком и способом проверки; blameless — разбираем систему, а не людей.'),
              h('li', null, 'Базы месяца: 30 суток = 43 200 минут; среднемесячная длительность 730 ч = 43 800 минут. Это разные базы, их не смешивают.')))),
        h('fieldset', { class: 't16-fieldset' }, h('legend', null, 'Уровень сложности'), list),
        actionsRow([startBtn]),
        h('p', { class: 'small muted' }, 'Подсказки в боковой панели не снижают баллы, но бонус +1 за самостоятельность начисляется только при 0 использованных подсказок и без открытия разборов.')));
    }

    /* ---------- Порции ---------- */

    function ocP1() {
      return [
        h('p', null, 'Вы — дежурный инженер и владелец сервиса «Конспект» (учебный продукт курса). 18-й день 30-суточного окна SLO. В 09:00 на 10% трафика включили канарейку v2.3 — и выросли ошибки сборки. Каждая следующая порция открывается только после верного решения по текущей.'),
        h('div', { class: 'warn-box' },
          h('strong', null, 'HTTP 200 ≠ успех. '),
          'В реальном server.js POST /api/build без сохранённого черновика отвечает HTTP 200 с JSON {ok:false, error:"Черновик ещё не сохранён…"} и не создаёт файл. Поэтому SLI нельзя считать по одному коду 200 или по одному полю ok.'),
        kvList(h, [
          ['SLO', '≥ 99,9% допустимых запросов сборки за скользящие 30 суток'],
          ['Плановый объём 30 суток', '500 000 допустимых запросов → бюджет ошибок 500'],
          ['К 09:00 18-го дня', 'израсходовано 310 → осталось 190'],
          ['Канарейка', 'v2.3 — 10% допустимых запросов, v2.2 — 90%'],
          ['Регламент (виден сразу)', 'доля 5xx у v2.3 за 2 часа ≥ 1,0% → прекратить новые запросы в v2.3 (флаг 10% → 0%)'],
          ['Средняя нагрузка', '≈ 694 запроса/ч (500 000 за 720 ч); утренний пик — около 3 000/ч']
        ]),
        h('div', { class: 'info-box' },
          h('strong', null, 'База месяца подписывается и не смешивается. '),
          '30 суток = 43 200 минут; среднемесячная длительность 730 ч = 43 800 минут (365 сут / 12 ≈ 30,4 сут). Этот SLO задан долей запросов (500 000 за 30 суток → бюджет 500), поэтому процент запросов в минуты не переводится. Для справки: 99,9% в минутах доступности — это 43,2 мин (30 сут) или 43,8 мин (730 ч); 99% — 432 или 438 мин; 99,99% — 4,32 или 4,38 мин. Это другая модель доступности, а не бюджет 500 запросов.')
      ];
    }

    function ocP2() {
      return [
        h('p', null, 'Окно инцидента — 2 часа (09:00–11:00), утренний пик: 6 000 допустимых запросов (≈3 000/ч против средней 694/ч, в 4,3 раза выше).'),
        dataTable(h, {
          caption: 'Окно 09:00–11:00: 6 000 допустимых запросов (все — с сохранённым черновиком)',
          headers: ['Группа', 'Запросов за 2 ч', '5xx', 'Успешны, но > 3 с', 'Хороших (SLI)', 'Плохих (SLI)', 'SLI', 'Доля 5xx'],
          rows: [
            ['v2.2 (90%)', '5 400', '2', '0', '5 398', '2', '99,963%', '0,037%'],
            ['v2.3 (10%)', '600', '22', '2', '576', '24', '96,0%', '3,67%'],
            ['Всего', '6 000', '24', '2', '5 974', '26', '99,567%', '0,40%']
          ],
          numFrom: 1
        }),
        h('p', null, 'Последние 5 минут (10:55–11:00): 500 запросов. v2.2 — 450 хороших, 0 плохих. v2.3 — 50 запросов: 48 хороших, 1 ответ 5xx, 1 успешный, но за 4,0 с (повтор после тайм-аута). Итого 498/500 = 99,6%; у v2.3 SLI 96,0% и доля 5xx 2,0%. Это отдельное короткое окно — не складывайте его с 2-часовым.'),
        h('p', { class: 'small muted' }, 'Плохое событие SLI — ответ 5xx или успешный ответ медленнее 3,0 с (а также нечитаемый файл). Хорошее — HTTP 200, ok:true, читаемый output/presentation.html (slideCount ≥ 1) за ≤ 3,0 с.')
      ];
    }

    function ocP3() {
      var nodes = [
        h('p', null, state.level === 'advanced'
          ? 'Флаг доступен: переводит долю v2.3 с 10% на 0% за ≤ 2 мин. Полный откат кода на v2.2 занимает 25 мин. Вместе с v2.3 применена необратимая миграция (переиндексация и новая колонка): v2.2 с новой схемой работает, поэтому 90% трафика живы, но откатить миграцию нельзя.'
          : 'Флаг доступен: переводит долю v2.3 с 10% на 0% за ≤ 2 мин. Полный откат кода на v2.2 занимает 25 мин. В базовом уровне схема БД обратно совместима: полный откат безопасен, но медленнее.')
      ];
      if (state.level === 'advanced') {
        nodes.push(h('div', { class: 'warn-box' },
          h('strong', null, 'Необратимая миграция. '),
          'В усложнённом уровне «полный откат» означает восстановление БД из снимка: ≈45 мин простоя и потеря 2 ч записей ≈ 800 плохих сборок — бюджет 164 будет превышен.'));
      }
      nodes.push(h('p', { class: 'small muted' }, 'Регламент из порции 1 действует: 3,67% ≥ 1,0% → новые запросы в v2.3 прекращают.'));
      return nodes;
    }

    function ocP4() {
      return [
        h('h3', null, 'Логи (фрагмент, 10:12 UTC)'),
        h('pre', { class: 't16-pre' },
          '10:12:41Z service=builder version=2.3 trace_id=7ac9 op=build outcome=error reason=storage_timeout wait_ms=2000\n' +
          '10:12:42Z version=2.3 trace_id=7ac9 retry=1 outcome=ok duration_ms=1970\n' +
          '10:12:44Z version=2.3 trace_id=7b02 op=build retry=1 outcome=duplicate_suspect record_id=8812/8813'),
        h('p', { class: 'small muted' }, 'В логах нет id пользователя и содержимого конспекта.'),
        h('h3', null, 'Трасса и инфраструктура'),
        h('div', { class: 't16-trace' },
          h('strong', null, 'T1 — ответ 5xx, всего 2 104 мс'),
          h('p', null, 'build.assemble 80 мс → storage.write 1 970 мс (внутри: pool.wait 1 840 мс + write 130 мс; тайм-аут 2 000 мс) → render 54 мс.'),
          h('p', null, 'Инфраструктура: CPU 35% (не насыщен) · пул 20/20 занят · 48 запросов ждут соединение · p95 времени ответа 2,1 с.')),
        h('div', { class: 't16-trace' },
          h('strong', null, 'T2 — успех с повтором'),
          h('p', null, 'storage.write attempt 1 — тайм-аут 2 000 мс; retry attempt 2 — 1 970 мс (pool.wait 1 840 + write 130); итого 3 970 мс > 3 с: HTTP 200 ok:true, но для SLI это плохое событие; в БД появилась вторая запись (дубль).')),
        h('p', { class: 'small muted' }, 'Числа: 80 + 1 970 + 54 = 2 104 мс; 1 840 + 130 = 1 970 мс; 2 000 + 1 970 = 3 970 мс. Тайм-аут 2 000 мс и запись 1 970 мс — разные величины.'),
        h('h3', null, 'Дубли'),
        h('ul', { class: 't16-list' },
          h('li', null, 'За сутки подтверждено 7 дублей публикаций.'),
          h('li', null, 'У 5 из 7 в логах есть retry=1 с тем же operation_id; у 2 дублей связи с retry в логах нет.'),
          h('li', null, 'Жалоба пользователя «опубликовалось два раза» в 10:05.'),
          h('li', null, 'Требование: одно действие публикации → одна запись.'),
          h('li', null, 'Гипотеза «повтор после тайм-аута без ключа идемпотентности создаёт дубль» сильна, но не доказана для всех 7.'))
      ];
    }

    function ocP5() {
      return [
        h('p', null, 'Сдерживание сработало по регламенту: флаг перевёл v2.3 с 10% на 0%, новые запросы идут только в v2.2. Прошло 20 минут — накопились два 10-минутных окна.'),
        dataTable(h, {
          caption: 'Данные после переключения (флаг v2.3 → 0%)',
          headers: ['Окно после флага', 'Запросов', 'Плохих', 'SLI', 'p95 ответа', 'pool.wait p95', 'Очередь', 'Новых дублей'],
          rows: [
            ['11:07–11:17 (10 мин)', '500 (только v2.2)', '0', '100%', '0,93 с', '< 50 мс', '0', '0'],
            ['11:17–11:27 (10 мин)', '500 (только v2.2)', '0', '100%', '0,93 с', '< 50 мс', '0', '0']
          ],
          numFrom: 1
        }),
        h('p', null, 'Контрольный файл: GET /output/presentation.html → HTTP 200, slideCount ≥ 1, файл читается.'),
        h('p', null, '7 старых дублей остаются: флаг и откат кода не удаляют уже созданные записи.'),
        h('p', { class: 'small muted' }, 'Данные приведены для верного сдерживания (флаг v2.3 → 0%). Модель детерминирована.')
      ];
    }

    function ocP6() {
      return [
        h('p', null, 'Отдельный срез, согласованный с занятием 14: канарейка v2.3 остаётся на 10% трафика (v2.2 — 90%), окно наблюдения — 2 часа.'),
        kvList(h, [
          ['Канарейка v2.3', '10% трафика; v2.2 — 90%'],
          ['Запросов за 2 ч', '10 000 (v2.3 — 1 000 попыток, v2.2 — 9 000)'],
          ['Ошибки v2.3', '39 из 1 000 = 3,9%'],
          ['Ошибки v2.2', '3 из 9 000 = 0,033% (SLI 99,97%)'],
          ['Всего за окно', '42 из 10 000 = 0,42% (SLI 99,58%); доля сервиса выше SLO 0,1% в 4,2 раза, burn rate 4,2×'],
          ['Порог остановки', 'доля ошибок v2.3 ≥ 1,0% за окно → расширение прекращают; при подтверждённом превышении (≥ 299 попыток) новые запросы v2.3 переводят на 0% флагом'],
          ['План', 'при успехе расширить канарейку до 100%']
        ]),
        h('p', { class: 'small muted' }, 'Канон расширенного окна (отчёт 16, занятие 16; согласовано с занятием 14): 10% канарейка v2.3, 39 из 1 000 = 3,9%, у v2.2 — 3 из 9 000 = 0,033% (SLI 99,97%), всего 42 из 10 000 = 0,42% (в 4,2 раза выше SLO 0,1%, burn rate 4,2×). Окно инцидента 09:00–11:00 (6 000 запросов, v2.3: 600 попыток, 22 ответа 5xx — 3,67%, SLI 96,0%) — отдельные данные §6; окна не складывайте и доли не усредняйте.')
      ];
    }

    function ocP7() {
      return [
        h('p', null, 'Досье до выпуска (собрано до инцидента) — ограниченная выборка свидетельств:'),
        kvList(h, [
          ['p95 ответа сборки', '0,94 с при 20 одновременных пользователях за 10 мин (порог ≤ 1,0 с)'],
          ['Тесты renderB', '13/13 на коммите a1b2 (Node 20); связь a1b2 со сборкой v2.3 не подтверждена'],
          ['Не проверялось', 'ночное окно и пик 10×'],
          ['Нет данных', 'безопасность, LLM-функции, полная доступность']
        ]),
        h('p', { class: 'small muted' }, 'Отчёт об инциденте не должен заявлять больше, чем доказывает эта выборка.')
      ];
    }

    function ocPortionBody(n) {
      if (n === 1) return ocP1();
      if (n === 2) return ocP2();
      if (n === 3) return ocP3();
      if (n === 4) return ocP4();
      if (n === 5) return ocP5();
      if (n === 6) return ocP6();
      return ocP7();
    }

    function buildPortion(n, current) {
      var p = OC_PORTIONS[n - 1];
      var head = current
        ? h('h2', { id: 't16-oc-portion-title', tabindex: '-1' }, 'Порция ' + n + ': ' + p.title)
        : h('h3', null, 'Порция ' + n + ': ' + p.title);
      var kids = [
        h('p', { class: 'eyebrow' }, 'Порция ' + n + ' из 7' + (current ? ' · открыта' : ' · открыта ранее')),
        head
      ];
      ocPortionBody(n).forEach(function (node) { if (node) kids.push(node); });
      if (current) {
        focusTarget = head;
        return h('section', { class: 't16-portion panel', 'aria-labelledby': 't16-oc-portion-title' }, kids);
      }
      return h('section', { class: 't16-archived', 'aria-label': 'Порция ' + n + ': ' + p.title }, kids);
    }

    function renderArchive() {
      if (state.stage <= 1) return null;
      var body = h('div', { class: 't16-archive-body' });
      for (var n = 1; n < state.stage; n++) body.appendChild(buildPortion(n, false));
      return h('details', { class: 't16-archive' },
        h('summary', null, 'Ранее открытые порции (1–' + (state.stage - 1) + ' из 7)'),
        body);
    }

    /* ---------- Заголовок и прогресс ---------- */

    function renderHeader() {
      var ol = h('ol', { class: 't16-steps', 'aria-label': 'Шаги тренажёра' });
      OC_PORTIONS.forEach(function (p, idx) {
        var n = idx + 1;
        var isDone = n < state.stage || (n === state.stage && solved());
        var status = isDone ? 'done' : (n === state.stage ? 'current' : 'locked');
        var mark = isDone ? '✓' : (status === 'current' ? '▶' : '·');
        var statusText = isDone ? 'готово' : (status === 'current' ? 'сейчас' : 'закрыто');
        var attrs = { class: 't16-step', dataset: { status: status } };
        if (n === state.stage) attrs['aria-current'] = 'step';
        ol.appendChild(h('li', attrs,
          h('span', { class: 't16-step-mark', 'aria-hidden': 'true' }, mark),
          h('span', { class: 't16-step-text' }, n + '. ' + p.short + ' — ' + statusText)));
      });
      return h('div', { class: 't16-progress' },
        h('p', { class: 't16-progress-line' },
          'Шаг ' + state.stage + ' из 7 · Уровень: ',
          h('strong', null, state.level === 'advanced' ? 'усложнённый' : 'базовый'),
          ' · порог зачёта: ' + (state.level === 'advanced' ? '14 из 18' : '12 из 16') + ' баллов'),
        ol);
    }

    /* ---------- Решения по шагам ---------- */

    function goNext() {
      if (!solved() || state.stage >= 7) return;
      state.stage += 1;
      state.flash = null;
      log('open-portion', true, 'Открыта порция ' + state.stage + ': ' + OC_PORTIONS[state.stage - 1].title);
      persist();
      pendingFocus = 'stage';
      render();
      api.setResult('Открыта порция ' + state.stage + ' из 7: ' + OC_PORTIONS[state.stage - 1].title + '.', 'info');
    }

    function ocDecision1() {
      var g = radioGroup(h, {
        name: 't16-oc-sli', options: OC_SLI_OPTIONS, selected: state.sli.choice,
        legend: 'Шаг 1. Выберите SLI операции публикации',
        note: 'Один вариант. После верного выбора откроется порция 2.'
      });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          var v = g.getValue();
          if (!v) {
            setFlash('warn', 'Выберите вариант', ['Отметьте одно определение SLI.']);
            persist(); pendingFocus = 'feedback'; render(); return;
          }
          state.sli.choice = v;
          if (v === 'work') {
            state.sli.solved = true;
            var pts = state.sli.attempts === 0 ? 2 : 1;
            log('sli', true, 'SLI выбран верно (' + pts + ' из 2)');
            setFlash('ok', 'SLI выбран верно: ' + pts + ' из 2 баллов', [
              'SLI = доля допустимых запросов сборки (черновик сохранён), завершившихся за ≤ 3,0 с с HTTP 200, ok:true и читаемым файлом output/presentation.html (slideCount ≥ 1).',
              'rejected без черновика (HTTP 200, ok:false) исключается из знаменателя; потеря черновика из-за хранения — не исключается. result_opened — отдельный продуктовый сигнал и в SLI не входит.'
            ]);
          } else {
            state.sli.attempts += 1;
            var opt = findOption(OC_SLI_OPTIONS, v);
            log('sli', false, 'Неверный SLI: ' + v);
            setFlash('error', 'SLI выбран неверно', [
              opt ? opt.why : 'Это не SLI операции сборки.',
              'Подсказка: SLI должен измерять рабочий результат пользователя за 3,0 с и проверять, что файл действительно создан и читается.'
            ]);
            api.setResult('SLI выбран неверно. Посмотрите разбор и попробуйте снова.', 'error');
          }
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Зафиксировать SLI');
      return [h('div', { class: 't16-form' }, g.el, actionsRow([btn]), ocFlash())];
    }

    function ocDecision2() {
      var inputs = {};
      var grid = h('div', { class: 't16-calc' });
      OC_CALC_FIELDS.forEach(function (f) {
        var wrong = state.calc.lastWrong.indexOf(f.id) !== -1;
        var id = 't16-oc-calc-' + f.id;
        var input = h('input', {
          type: 'text', id: id, inputmode: 'decimal', autocomplete: 'off',
          value: state.calc.values[f.id] === undefined ? '' : state.calc.values[f.id],
          class: wrong ? 't16-input-bad' : null,
          'aria-invalid': wrong ? 'true' : null
        });
        inputs[f.id] = input;
        grid.appendChild(h('div', { class: 'field' },
          h('label', { for: id }, f.label, wrong ? h('span', { class: 't16-flag' }, ' — проверьте') : null),
          input));
      });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          OC_CALC_FIELDS.forEach(function (f) { state.calc.values[f.id] = inputs[f.id].value; });
          var wrong = [];
          OC_CALC_FIELDS.forEach(function (f) {
            if (!closeTo(readNum(state.calc.values[f.id]), f.answer, f.tol)) wrong.push(f.id);
          });
          state.calc.submits += 1;
          if (!wrong.length) {
            state.calc.solved = true;
            state.calc.lastWrong = [];
            log('calc', true, 'Расчёты верны с попытки ' + state.calc.submits);
            setFlash('ok', 'Расчёты верны' + (state.calc.submits === 1 ? ': 3 из 3 баллов' : ''), ocCalcSuccessLines());
          } else {
            state.calc.wrongFields += wrong.length;
            state.calc.lastWrong = wrong;
            log('calc', false, 'Неверные поля: ' + wrong.join(', '));
            var lines = ['Проверьте поля: ' + wrong.map(function (id) {
              var f = findOption(OC_CALC_FIELDS, id);
              return f ? f.label : id;
            }).join('; ') + '.'];
            wrong.forEach(function (id) {
              var f = findOption(OC_CALC_FIELDS, id);
              if (f) lines.push('Формула для «' + f.short + '»: ' + f.formula);
            });
            lines.push('Проценты округляйте до сотых; можно вводить с запятой или точкой.');
            setFlash('error', 'Пока не сходится (' + wrong.length + ' из 8 полей)', lines);
            api.setResult('Расчёты пока не сходятся: неверных полей — ' + wrong.length + ' из 8. Проверьте формулы в разборе.', 'error');
          }
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Проверить расчёты');
      var rev = null;
      if (state.calc.submits >= 2) {
        rev = h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            OC_CALC_FIELDS.forEach(function (f) { state.calc.values[f.id] = f.display; });
            state.calc.revealed = true;
            state.calc.solved = true;
            state.calc.lastWrong = [];
            log('calc', true, 'Показан полный расчёт');
            setFlash('warn', 'Полный расчёт показан (0 баллов за шаг)', ocCalcSuccessLines());
            persist(); pendingFocus = 'feedback'; render();
          }
        }, 'Показать расчёт полностью');
      }
      return [h('div', { class: 't16-form' }, grid, actionsRow([btn, rev]), ocFlash())];
    }

    function ocConsequenceBlock(choice, out) {
      var title = '';
      var base = findOption(OC_CONTAIN_OPTIONS, choice);
      if (base) title = base.title;
      var metrics;
      if (choice === 'flag') metrics = 'бюджет ошибок 164 (без изменений) · дубли: 7 старых + 0 новых';
      else if (choice === 'limit1') metrics = 'бюджет ошибок ≈ 163 · дубли: 7 + 0–1 новых';
      else if (choice === 'continue') metrics = 'бюджет ошибок 157 (164 − 7) · дубли: 9 (+2 новых)';
      else if (choice === 'rollback') {
        metrics = state.level === 'advanced'
          ? 'бюджет ошибок −636 (превышение на 636) · дубли: 9 (+2 новых)'
          : 'бюджет ошибок 159 (164 − 5) · дубли: 8 (+1 новый)';
      } else metrics = 'бюджет ошибок 164 − ≈13/ч · дубли: 7 + ≈0,5/ч';
      var cls = out.ok ? 'ok-box' : (out.kind === 'warn' ? 'warn-box' : 'error-box');
      return h('div', { class: cls + ' t16-consequence' },
        h('strong', null, 'Последствия решения «' + title + '»: ' + out.verdict + '.'),
        h('p', null, out.text),
        h('p', null, h('strong', null, 'В модели: '), metrics + '.'),
        !out.ok ? h('p', { class: 'small' }, 'Это не то решение, которого требует регламент и которое минимизирует ущерб. Можно вернуться и исправить выбор: попытка уже в протоколе и влияет только на балл за шаг.') : null);
    }

    function ocDecision3() {
      var c = state.containment;
      var nodes = [];
      if (!c.applied) {
        var opts = OC_CONTAIN_OPTIONS.map(function (o) {
          var desc = o.desc;
          if (o.id === 'rollback' && state.level === 'advanced') desc = 'Вернуть старый код; миграция необратима, поэтому потребуется восстановление БД из снимка.';
          return { id: o.id, title: o.title, desc: desc };
        });
        var g = radioGroup(h, {
          name: 't16-oc-contain', options: opts, selected: c.selected,
          legend: 'Шаг 3. Что делаете с v2.3?',
          note: 'Одно решение. Модель покажет последствия: плохие события, дубли, остаток бюджета.'
        });
        var btn = h('button', {
          type: 'button', class: 'btn primary',
          onclick: function () {
            var v = g.getValue();
            if (!v) {
              setFlash('warn', 'Выберите решение', ['Отметьте один вариант сдерживания.']);
              persist(); pendingFocus = 'feedback'; render(); return;
            }
            c.selected = v; c.applied = v; c.attempts += 1;
            if (!c.firstApplied) c.firstApplied = v;
            var out = ocContainOutcome(state.level, v);
            var title = findOption(OC_CONTAIN_OPTIONS, v);
            log('contain', out.ok, 'Применено: ' + (title ? title.title : v) + ' → ' + out.verdict);
            if (!out.ok) api.setResult('Решение «' + (title ? title.title : v) + '»: ' + out.verdict + '. Посмотрите последствия и при необходимости вернитесь и исправьте выбор.', 'error');
            if (out.ok && state.level === 'basic') {
              c.solved = true;
              setFlash('ok', 'Решение верное: флаг v2.3 10% → 0% (' + ocContainPoints(state) + ' из 3 баллов)', [out.text]);
            }
            persist();
            pendingFocus = (out.ok && state.level === 'basic') ? 'feedback' : 'decision';
            render();
          }
        }, 'Применить решение');
        nodes.push(h('div', { class: 't16-form' }, g.el, actionsRow([btn]), ocFlash()));
        return nodes;
      }
      var out2 = ocContainOutcome(state.level, c.applied);
      nodes.push(ocConsequenceBlock(c.applied, out2));
      if (c.applied === 'flag') {
        nodes.push(h('p', { class: 'small muted' }, 'Решение верное. Для зачёта усложнённого уровня объясните, почему «не откатывать миграцию» ≠ «не ограничивать ущерб» (+2 балла).'));
        var jg = radioGroup(h, {
          name: 't16-oc-justify', options: OC_JUSTIFY_OPTIONS, selected: c.justification,
          legend: 'Обоснование решения', note: 'Один вариант.'
        });
        var jbtn = h('button', {
          type: 'button', class: 'btn primary',
          onclick: function () {
            var v = jg.getValue();
            if (!v) {
              setFlash('warn', 'Выберите обоснование', ['Отметьте один вариант.']);
              persist(); pendingFocus = 'feedback'; render(); return;
            }
            c.justification = v;
            if (v === 'right') {
              c.justificationSolved = true; c.solved = true;
              var jp = c.justificationAttempts === 0 ? 2 : 1;
              log('justify', true, 'Обоснование верное (' + jp + ' из 2)');
              setFlash('ok', 'Обоснование принято: ' + jp + ' из 2 баллов', [
                'Миграция необратима, но поток новых запросов в v2.3 — нет: флаг за ≤ 2 мин прекращает ущерб, не трогая схему и данные.',
                '«Полный откат» при необратимой миграции означал бы восстановление БД из снимка: ≈45 мин простоя, потеря 2 ч записей ≈ 800 плохих сборок (бюджет 164 превышен).',
                'Сдерживание: ' + ocContainPoints(state) + ' из 3 баллов (' + (c.firstApplied === 'flag' ? 'флаг применён первым решением' : 'первое применённое решение было другим') + ').'
              ]);
            } else {
              c.justificationAttempts += 1;
              var jo = findOption(OC_JUSTIFY_OPTIONS, v);
              log('justify', false, 'Неверное обоснование: ' + v);
              setFlash('error', 'Обоснование неверное', [
                jo ? jo.why : 'Это не объясняет выбор.',
                'Подсказка: флаг не откатывает миграцию — он прекращает направлять новые запросы в v2.3 за ≤ 2 мин. Подумайте, что именно необратимо: схема БД или поток новых запросов.'
              ]);
              api.setResult('Обоснование неверное. Посмотрите разбор и попробуйте ещё раз.', 'error');
            }
            persist(); pendingFocus = 'feedback'; render();
          }
        }, 'Обосновать');
        var jrev = null;
        if (c.justificationAttempts >= 2) {
          jrev = h('button', {
            type: 'button', class: 'btn',
            onclick: function () {
              c.justification = 'right'; c.justificationRevealed = true; c.justificationSolved = true; c.solved = true;
              log('justify', true, 'Показан разбор обоснования');
              setFlash('warn', 'Разбор обоснования показан (0 баллов за обоснование)', [
                'Миграция необратима, но поток новых запросов в v2.3 — нет: флаг за ≤ 2 мин прекращает ущерб, не трогая схему и данные.',
                '«Полный откат» при необратимой миграции означал бы восстановление БД из снимка: ≈45 мин простоя, потеря 2 ч записей ≈ 800 плохих сборок (бюджет 164 превышен).',
                'Сдерживание: ' + ocContainPoints(state) + ' из 3 баллов.'
              ]);
              persist(); pendingFocus = 'feedback'; render();
            }
          }, 'Показать разбор обоснования');
        }
        nodes.push(h('div', { class: 't16-form' }, jg.el, actionsRow([jbtn, jrev]), ocFlash()));
        return nodes;
      }
      nodes.push(actionsRow([h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          c.applied = '';
          state.flash = null;
          var title = findOption(OC_CONTAIN_OPTIONS, c.selected);
          log('contain-undo', true, 'Возврат к выбору после решения «' + (title ? title.title : c.selected) + '»');
          persist(); pendingFocus = 'decision'; render();
        }
      }, 'Вернуться и исправить решение')]));
      return nodes;
    }

    function ocDecision4() {
      var st = state.hypothesis;
      var hg = radioGroup(h, { name: 't16-oc-hyp', options: OC_HYP_OPTIONS, selected: st.hyp, legend: 'Шаг 4. Основная гипотеза причины', note: 'Один вариант.' });
      var fg = checkboxGroup(h, { name: 't16-oc-fact', options: OC_FACT_OPTIONS, selected: st.facts, legend: 'Подтверждающие факты', note: 'Отметьте ровно три факта, которые подтверждаются порцией 4.' });
      var ug = radioGroup(h, { name: 't16-oc-unproven', options: OC_UNPROVEN_OPTIONS, selected: st.unproven, legend: 'Что ещё НЕ доказано', note: 'Один вариант.' });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          var hv = hg.getValue(), fv = fg.getValues(), uv = ug.getValue();
          st.hyp = hv; st.facts = fv; st.unproven = uv;
          if (!hv || !fv.length || !uv) {
            setFlash('warn', 'Заполните все части', ['Выберите основную гипотезу, отметьте подтверждающие факты и укажите недоказанное утверждение.']);
            persist(); pendingFocus = 'feedback'; render(); return;
          }
          var okHyp = hv === 'pool';
          var okFacts = sameSet(fv, ['cpu', 'trace', 'retry']);
          var okUnp = uv === 'all7';
          if (okHyp && okFacts && okUnp) {
            st.solved = true;
            setFlash('ok', 'Гипотеза и факты верны: ' + (st.attempts === 0 ? 2 : 1) + ' из 2 баллов', ocHypSuccessLines());
          } else {
            st.attempts += 1;
            log('hypothesis', false, 'Гипотеза/факты неверны: ' + hv + '; ' + fv.join(',') + '; ' + uv);
            var lines = [];
            if (!okHyp) lines.push('Основная гипотеза не согласуется с данными: CPU 35% (не насыщен), а storage.write 1 970 мс, из них pool.wait 1 840 мс; пул 20/20, 48 ждут. Признаков DDoS и утечки памяти в порции нет.');
            if (!okFacts) lines.push('Среди фактов есть неверные или не хватает подтверждающих: в логах нет id пользователя и текста конспекта; retry=1 есть только у 5 из 7 дублей; p95 0,94 с из досье не доказывает причину.');
            if (!okUnp) lines.push('Недоказанное утверждение — то, которое не подтверждено прямым измерением или полным совпадением: подумайте, для скольких из 7 дублей есть retry=1 в логах.');
            setFlash('error', 'Пока неверно', lines);
            api.setResult('Гипотеза или факты пока неверны. Проверьте порцию 4 и разбор.', 'error');
          }
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Проверить гипотезу');
      var rev = null;
      if (st.attempts >= 2) {
        rev = h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            st.hyp = 'pool'; st.facts = ['cpu', 'trace', 'retry']; st.unproven = 'all7';
            st.revealed = true; st.solved = true;
            log('hypothesis', true, 'Показан разбор гипотезы');
            setFlash('warn', 'Разбор показан (0 баллов за шаг)', ocHypSuccessLines());
            persist(); pendingFocus = 'feedback'; render();
          }
        }, 'Показать разбор');
      }
      return h('div', { class: 't16-form' }, hg.el, fg.el, ug.el, actionsRow([btn, rev]), ocFlash());
    }

    function ocDecision5() {
      var st = state.recovery;
      var cg = checkboxGroup(h, { name: 't16-oc-recovery', options: OC_RECOVERY_CHECKS, selected: st.checks, legend: 'Шаг 5. Критерий восстановления: отметьте всё, что должно выполняться', note: 'Отметьте полный набор пунктов и ничего лишнего.' });
      var dg = radioGroup(h, { name: 't16-oc-declare', options: OC_DECLARE_OPTIONS, selected: st.declare, legend: 'Что можно заявить после двух окон?', note: 'Один вариант.' });
      var correctChecks = OC_RECOVERY_CHECKS.filter(function (o) { return o.ok; }).map(function (o) { return o.id; });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          var cv = cg.getValues(), dv = dg.getValue();
          st.checks = cv; st.declare = dv;
          if (!cv.length || !dv) {
            setFlash('warn', 'Заполните критерий и заявление', ['Отметьте пункты критерия восстановления и выберите, что можно заявить.']);
            persist(); pendingFocus = 'feedback'; render(); return;
          }
          var okChecks = sameSet(cv, correctChecks);
          var okDec = dv === 'confirmed_not_expand';
          if (okChecks && okDec) {
            st.solved = true;
            setFlash('ok', 'Критерий восстановления верен: ' + (st.attempts === 0 ? 2 : 1) + ' из 2 баллов', ocRecoverySuccessLines());
          } else {
            st.attempts += 1;
            log('recovery', false, 'Критерий/заявление неверны: ' + cv.join(',') + '; ' + dv);
            var lines = [];
            if (!okChecks) lines.push('Критерий восстановления: сверьтесь с порцией 5 и правилом «два последовательных 10-минутных окна с SLI ≥ 99,9% на сопоставимом потоке, p95 ≤ 1,0 с, pool.wait p95 < 100 мс, ноль новых дублей, контрольный файл читается, очередь 0». Одно 5-минутное окно, p95 2,1 с, исчезновение старых дублей и CPU к восстановлению не относятся.');
            if (!okDec) {
              var dopt = findOption(OC_DECLARE_OPTIONS, dv);
              lines.push(dopt ? dopt.why : 'Заявление не согласуется с данными после переключения.');
            }
            setFlash('error', 'Пока неверно', lines);
            api.setResult('Критерий восстановления или заявление пока неверны. Проверьте разбор.', 'error');
          }
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Проверить критерий');
      var rev = null;
      if (st.attempts >= 2) {
        rev = h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            st.checks = correctChecks.slice(); st.declare = 'confirmed_not_expand';
            st.revealed = true; st.solved = true;
            log('recovery', true, 'Показан разбор критерия');
            setFlash('warn', 'Разбор показан (0 баллов за шаг)', ocRecoverySuccessLines());
            persist(); pendingFocus = 'feedback'; render();
          }
        }, 'Показать разбор');
      }
      return h('div', { class: 't16-form' }, cg.el, dg.el, actionsRow([btn, rev]), ocFlash());
    }

    function ocDecision6() {
      var st = state.canary;
      var g = radioGroup(h, {
        name: 't16-oc-canary', options: OC_CANARY_OPTIONS, selected: st.choice,
        legend: 'Шаг 6. Канарейка v2.3 на 10%: что делаете по срезу 10 000 запросов?',
        note: 'Один вариант.'
      });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          var v = g.getValue();
          if (!v) {
            setFlash('warn', 'Выберите решение', ['Отметьте один вариант по канарейке.']);
            persist(); pendingFocus = 'feedback'; render(); return;
          }
          st.choice = v;
          if (v === 'hold_flag0') {
            st.solved = true;
            setFlash('ok', 'Решение по канарейке верное: ' + (st.attempts === 0 ? 2 : 1) + ' из 2 баллов', ocCanarySuccessLines());
          } else {
            st.attempts += 1;
            var opt = findOption(OC_CANARY_OPTIONS, v);
            log('canary', false, 'Неверное решение по канарейке: ' + v);
            setFlash('error', 'Решение по канарейке неверное', [
              opt ? opt.why : 'Это не следует из правила канарейки.',
              'Подсказка: 39 из 1 000 = 3,9% ≥ 1,0%; выборка 1 000 больше ≈299, значит превышение подтверждено на плановом объёме.'
            ]);
            api.setResult('Решение по канарейке неверное. Посмотрите разбор и попробуйте снова.', 'error');
          }
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Зафиксировать решение');
      var rev = null;
      if (st.attempts >= 2) {
        rev = h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            st.choice = 'hold_flag0'; st.revealed = true; st.solved = true;
            log('canary', true, 'Показан разбор решения по канарейке');
            setFlash('warn', 'Разбор показан (0 баллов за шаг)', ocCanarySuccessLines());
            persist(); pendingFocus = 'feedback'; render();
          }
        }, 'Показать разбор');
      }
      return h('div', { class: 't16-form' }, g.el, actionsRow([btn, rev]), ocFlash());
    }

    function ocDecision7() {
      var st = state.report;
      var lw = st.lastWrong || [];
      function flagged(key) { return lw.indexOf(key) !== -1; }
      var whatSel = selectField(h, { id: 't16-oc-rep-what', label: 'Что случилось', value: st.what, options: OC_REPORT_WHAT, placeholder: '— выберите формулировку —', flag: flagged('what') });
      var impactSel = selectField(h, { id: 't16-oc-rep-impact', label: 'Влияние', value: st.impact, options: OC_REPORT_IMPACT, placeholder: '— выберите формулировку —', flag: flagged('impact') });
      var causeSel = selectField(h, { id: 't16-oc-rep-cause', label: 'Причина (гипотеза отделена от доказанного)', value: st.cause, options: OC_REPORT_CAUSE, placeholder: '— выберите формулировку —', flag: flagged('cause') });
      var actGroup = checkboxGroup(h, { name: 't16-oc-rep-actions', options: OC_REPORT_ACTIONS, selected: st.actions, legend: 'Действия (отметьте три проверяемых действия)', note: 'У каждого действия должен быть владелец, срок и способ проверки.', flag: flagged('actions') });
      var limGroup = checkboxGroup(h, { name: 't16-oc-rep-limits', options: OC_REPORT_LIMITS, selected: st.limits, legend: 'Ограничения вывода', note: 'Что не проверено и чего отчёт не доказывает.', flag: flagged('limits') });
      var ta = h('textarea', {
        id: 't16-oc-rep-text', rows: '5', maxlength: '4000',
        placeholder: 'Формулировка для команды: факт → гипотеза → проверка → действия → ограничения.'
      }, st.text || '');
      var rubricGroup = checkboxGroup(h, { name: 't16-oc-rep-rubric', options: OC_RUBRIC, selected: st.rubric, legend: 'Самопроверка текста по рубрике (машина смысл не оценивает)', note: 'Отметьте пункты, которые выполнены в вашем тексте. Это чек-лист для самопроверки, а не машинная оценка смысла.' });
      var correctActions = OC_REPORT_ACTIONS.filter(function (o) { return o.ok; }).map(function (o) { return o.id; });
      var correctLimits = OC_REPORT_LIMITS.filter(function (o) { return o.ok; }).map(function (o) { return o.id; });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          st.what = whatSel.select.value; st.impact = impactSel.select.value; st.cause = causeSel.select.value;
          st.actions = actGroup.getValues(); st.limits = limGroup.getValues(); st.text = ta.value; st.rubric = rubricGroup.getValues();
          if (!st.what && !st.impact && !st.cause && !st.actions.length && !st.limits.length) {
            setFlash('warn', 'Заполните структурные поля отчёта', ['Выберите, что случилось, влияние и причину, отметьте действия и ограничения. Текст можно дополнить своими словами.']);
            persist(); pendingFocus = 'feedback'; render(); return;
          }
          var wrong = [];
          if (st.what !== 'v23_storage') wrong.push('what');
          if (st.impact !== 'right') wrong.push('impact');
          if (st.cause !== 'right') wrong.push('cause');
          if (!sameSet(st.actions, correctActions)) wrong.push('actions');
          if (!sameSet(st.limits, correctLimits)) wrong.push('limits');
          if (!wrong.length) {
            st.solved = true; st.lastWrong = [];
            log('report', true, 'Отчёт верен с попытки ' + (st.attempts + 1));
            setFlash('ok', 'Отчёт принят: ' + (st.attempts === 0 ? 2 : 1) + ' из 2 баллов', ocReportSuccessLines());
            ocFinalize();
            return;
          }
          st.attempts += 1; st.lastWrong = wrong;
          log('report', false, 'Неверные поля отчёта: ' + wrong.join(','));
          var lines = [];
          if (wrong.indexOf('what') !== -1) lines.push('Что случилось: сверьтесь с таблицей за 2 часа и трассой — деградация v2.3 (22 ответа 5xx и 2 медленных успеха из 600), а не DDoS, CPU, шум или утечка.');
          if (wrong.indexOf('impact') !== -1) lines.push('Влияние: 26 плохих из 6 000 (SLI сервиса 99,567%), остаток бюджета 164 (190 − 26), 7 дублей за сутки (5 с retry=1), для 2 из 7 связь не доказана.');
          if (wrong.indexOf('cause') !== -1) lines.push('Причина: это гипотеза, а не доказанный факт; для всех 7 дублей связь не доказана, а 13/13 renderB на a1b2 не связаны со сборкой v2.3.');
          if (wrong.indexOf('actions') !== -1) lines.push('Действия: нужны три проверяемых действия с владельцем, сроком и проверкой; тайм-аут 30 с, SLO 100%, дисциплинарные меры и немедленное расширение канарейки не устраняют причину и не проверяемы.');
          if (wrong.indexOf('limits') !== -1) lines.push('Ограничения: что не проверено и чего вывод не доказывает; восстановление подтверждено по критерию, 7 старых дублей его не опровергают; 43 200 и 43 800 минут — разные базы месяца, а бюджет здесь считается в запросах.');
          setFlash('error', 'Отчёт пока неверен (' + wrong.length + ' из 5 полей)', lines);
          api.setResult('Отчёт пока неверен: проверьте полей — ' + wrong.length + ' из 5.', 'error');
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Проверить отчёт');
      var rev = null;
      if (st.attempts >= 3) {
        rev = h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            st.what = 'v23_storage'; st.impact = 'right'; st.cause = 'right';
            st.actions = correctActions.slice(); st.limits = correctLimits.slice();
            st.text = ta.value; st.rubric = rubricGroup.getValues();
            st.revealed = true; st.solved = true; st.lastWrong = [];
            log('report', true, 'Показаны верные структурные поля отчёта');
            setFlash('warn', 'Верные структурные поля показаны (0 баллов за шаг). Текст отчёта сохранён и оценивается по рубрике.', ocReportSuccessLines());
            ocFinalize();
          }
        }, 'Показать верные поля отчёта');
      }
      return h('div', { class: 't16-form' }, whatSel.el, impactSel.el, causeSel.el, actGroup.el, limGroup.el,
        h('div', { class: 'field' },
          h('label', { for: 't16-oc-rep-text' }, 'Текст отчёта для команды (свободный текст; проверяется по рубрике, не по ключевым словам)'),
          ta),
        rubricGroup.el, actionsRow([btn, rev]), ocFlash());
    }

    var OC_DECISION_TITLES = [
      'Шаг 1. Выбор SLI',
      'Шаг 2. Бюджет и окно ошибок',
      'Шаг 3. Сдерживание',
      'Шаг 4. Гипотеза и доказательства',
      'Шаг 5. Критерий восстановления',
      'Шаг 6. Канарейка',
      'Шаг 7. Итоговый отчёт об инциденте'
    ];

    function buildDecision() {
      var head = h('h2', { id: 't16-oc-decision-title', tabindex: '-1' }, OC_DECISION_TITLES[state.stage - 1]);
      decisionFocus = head;
      if (solved()) {
        var kids = [head];
        var fb = flashBox(h, state.flash, 't16-oc-feedback');
        if (fb) { feedbackTarget = fb; kids.push(fb); }
        if (state.stage < 7) {
          kids.push(actionsRow([h('button', {
            type: 'button', class: 'btn primary',
            onclick: goNext
          }, 'Открыть порцию ' + (state.stage + 1) + ': ' + OC_PORTIONS[state.stage].title + ' →')]));
        }
        if (state.stage === 7) {
          kids.push(h('p', { class: 'small muted' }, 'Отчёт принят. Если порог зачёта не достигнут, откроется экран с разбором баллов.'));
        }
        return { el: h('section', { class: 'panel t16-decision', 'aria-labelledby': 't16-oc-decision-title' }, kids) };
      }
      var body;
      if (state.stage === 1) body = ocDecision1();
      else if (state.stage === 2) body = ocDecision2();
      else if (state.stage === 3) body = ocDecision3();
      else if (state.stage === 4) body = [ocDecision4()];
      else if (state.stage === 5) body = [ocDecision5()];
      else if (state.stage === 6) body = [ocDecision6()];
      else body = [ocDecision7()];
      return { el: h('section', { class: 'panel t16-decision', 'aria-labelledby': 't16-oc-decision-title' }, [head].concat(body)) };
    }

    /* ---------- Завершение и результат ---------- */

    function ocFinalize() {
      var sc = ocScore(state);
      sc.hintsUsed = typeof api.getHintsUsed === 'function' ? api.getHintsUsed() : 0;
      state.score = sc;
      if (!sc.passed) {
        state.failed = true;
        state.done = false;
        log('finish', false, 'Не зачёт: ' + sc.base + ' из ' + sc.max + ' (нужно ' + sc.threshold + ')');
        persist();
        pendingFocus = 'stage';
        render();
        api.setResult('Порог зачёта не достигнут: ' + sc.base + ' из ' + sc.max + ' (нужно ' + sc.threshold + '). Можно пройти заново.', 'error');
        return;
      }
      var entry = ocBuildEntry(state, sc);
      state.entry = entry;
      state.done = true;
      state.failed = false;
      state.savedId = '';
      log('finish', true, 'Зачёт: ' + sc.base + ' из ' + sc.max + ', бонус ' + sc.bonus);
      persist();
      pendingFocus = 'stage';
      render();
      api.setResult('Тренажёр пройден: ' + sc.base + ' из ' + sc.max + ' баллов' + (sc.bonus ? ' + 1 бонус' : '') + '. Заполните ограничение и решение в панели ниже и сохраните запись в досье.', 'ok');
      api.complete({
        summary: 'Инцидент v2.3 разобран: 7 порций, ' + sc.base + ' из ' + sc.max + ' баллов' + (sc.bonus ? ' (+1 бонус)' : ''),
        detail: 'Уровень: ' + (state.level === 'advanced' ? 'усложнённый' : 'базовый') + '. Все решения шагов верны; сдерживание — флаг v2.3 10% → 0%; канарейка остановлена. В панели ниже проверьте ограничение и решение и нажмите «Записать в досье».',
        entry: clone(entry),
        autoChecks: {
          level: state.level, base: sc.base, max: sc.max, threshold: sc.threshold, bonus: sc.bonus, total: sc.total, passed: sc.passed,
          checks: sc.checks, revealed: sc.anyReveal, hintsUsed: sc.hintsUsed
        }
      });
    }

    function ocScoreTable(sc) {
      var cards = [];
      sc.parts.forEach(function (p) {
        if (!p.max) return;
        cards.push(h('div', null, h('dt', null, p.label), h('dd', null, p.got + ' / ' + p.max)));
      });
      cards.push(h('div', null, h('dt', null, 'Бонус за самостоятельность'), h('dd', null, '+' + sc.bonus)));
      cards.push(h('div', null, h('dt', null, 'Итого (порог ' + sc.threshold + ')'), h('dd', null, sc.base + ' / ' + sc.max + (sc.bonus ? ' + ' + sc.bonus : '') + ' · зачёт')));
      return h('dl', { class: 't16-score' }, cards);
    }

    function ocLogList() {
      if (!state.log.length) return h('p', { class: 'muted' }, 'Пока пусто.');
      return h('ul', { class: 'attempt-list' }, state.log.slice(-80).map(function (item) {
        return h('li', null, 'Шаг ' + item.stage + ' · ' + item.action + ' · ' + (item.ok ? 'верно/принято' : 'ошибка/возврат') + (item.detail ? ' — ' + item.detail : ''));
      }));
    }

    function ocSaveEntry() {
      if (!state.entry || state.savedId) return;
      if (typeof api.saveEntry !== 'function') {
        api.setResult('Сохранение из тренажёра недоступно: используйте панель результата под тренажёром.', 'error');
        return;
      }
      var found = findEntryInDossier(state.entry);
      if (found) {
        state.savedId = found;
        persist(); render();
        api.setResult('Запись уже есть в досье: ' + found + '.', 'info');
        return;
      }
      var res = api.saveEntry(clone(state.entry));
      if (res && res.ok) {
        state.savedId = res.entry.id;
        state.flash = null;
        log('save-entry', true, res.entry.id);
        persist(); render();
        api.setResult('Запись ' + res.entry.id + ' добавлена в досье.', 'ok');
      } else {
        var msg = res && res.errors && res.errors.length ? res.errors.join('; ') : 'Неизвестная ошибка сохранения.';
        setFlash('error', 'Запись не сохранена', [msg]);
        persist(); render();
        api.setResult('Запись не сохранена: ' + msg, 'error');
      }
    }

    function ocDoneOutcomes() {
      return kvList(h, [
        ['SLI', 'рабочая ссылка за ≤ 3,0 с: HTTP 200, ok:true, читаемый output/presentation.html'],
        ['Бюджет', '500 → остаток 190 → после 2 ч 164'],
        ['Плохие за 2 ч', '26 из 6 000 (SLI 99,57%); v2.3 — 24 из 600 (SLI 96,0%, 5xx 3,67%)'],
        ['Сдерживание', 'флаг v2.3 10% → 0% за ≤ 2 мин' + (state.level === 'advanced' ? '; миграция необратима, полный откат не применялся' : '; полный откат безопасен, но медленнее')],
        ['Дубли', '7 подтверждённых, 5 с retry=1; новых после флага 0'],
        ['Восстановление', '2 окна по 10 мин: SLI 100%, p95 0,93 с, pool.wait p95 < 50 мс, очередь 0, файл читается'],
        ['Канарейка', '10% v2.3, 39 ошибок из 1 000 (3,9%) → расширение остановлено, новые запросы v2.3 на 0% флагом'],
        ['Ограничения', 'связь повтора с 2 из 7 дублей не доказана; ночное окно, пик 10×, безопасность, LLM и полная доступность не проверялись']
      ]);
    }

    function renderDone() {
      var sc = state.score;
      var head = h('h2', { id: 't16-oc-done-title', tabindex: '-1' }, 'Итог: инцидент v2.3 разобран, отчёт собран');
      focusTarget = head;
      var kids = [
        h('p', { class: 'eyebrow' }, 'Тренажёр пройден · Занятие 16'),
        head,
        h('p', { class: 'small muted' }, 'Уровень: ' + (state.level === 'advanced' ? 'усложнённый' : 'базовый') + ' · баллы: ' + sc.base + ' из ' + sc.max + (sc.bonus ? ' + 1 бонус' : '') + ' · порог ' + sc.threshold + ' · зачёт получен.')
      ];
      var fb = flashBox(h, state.flash, 't16-oc-feedback');
      if (fb) kids.push(fb);
      kids.push(ocScoreTable(sc));
      if (!sc.bonus) {
        kids.push(h('p', { class: 'small muted' }, sc.hintsUsed > 0 && sc.anyReveal
          ? 'Бонус +1 не начислен: использованы подсказки платформы (' + sc.hintsUsed + ') и открывался разбор шага.'
          : (sc.hintsUsed > 0
            ? 'Бонус +1 не начислен: использованы подсказки платформы (' + sc.hintsUsed + ').'
            : 'Бонус +1 не начислен: открывался разбор шага.')));
      }
      kids.push(ocDoneOutcomes());
      kids.push(h('details', { class: 't16-archive' },
        h('summary', null, 'Образец формулировки отчёта (для сверки)'),
        h('div', { class: 't16-archive-body' }, h('div', { class: 't16-quote' }, OC_SAMPLE_REPORT))));
      kids.push(h('details', { class: 't16-archive' },
        h('summary', null, 'Протокол попыток (' + state.log.length + ')'),
        h('div', { class: 't16-archive-body' }, ocLogList())));
      var found = state.savedId || findEntryInDossier(state.entry);
      if (found) {
        kids.push(h('p', { class: 'ok-box' }, 'Запись в досье: ' + found + '.'));
      } else {
        kids.push(actionsRow([h('button', { type: 'button', class: 'btn', onclick: ocSaveEntry }, 'Сохранить запись в досье')]));
      }
      kids.push(h('p', { class: 'small muted' }, 'Основной способ сохранить запись — кнопка в панели результата под тренажёром: там можно уточнить ограничение вывода и решение. Кнопка выше нужна, если страница уже перезагружалась.'));
      kids.push(actionsRow([
        h('button', {
          type: 'button', class: 'btn primary',
          onclick: function () {
            state = ocFresh(state.level === 'advanced' ? 'basic' : 'advanced');
            persist(); pendingFocus = 'stage'; render();
          }
        }, 'Пройти другой уровень'),
        h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            var lvl = state.level;
            state = ocFresh(lvl);
            state.started = true;
            log('start', true, 'Повторный старт: ' + (lvl === 'advanced' ? 'усложнённый' : 'базовый') + ' уровень');
            persist(); pendingFocus = 'stage'; render();
          }
        }, 'Пройти заново (этот уровень)')
      ]));
      wrap.appendChild(h('section', { class: 'panel t16-result', 'aria-labelledby': 't16-oc-done-title' }, kids));
    }

    function renderFailed() {
      var sc = state.score;
      var head = h('h2', { id: 't16-oc-fail-title', tabindex: '-1' }, 'Пока не зачёт: ' + sc.base + ' из ' + sc.max + ' (нужно ' + sc.threshold + ')');
      focusTarget = head;
      var kids = [
        h('p', { class: 'eyebrow' }, 'Порог не достигнут · Занятие 16'),
        head,
        h('p', null, 'Все решения шагов доведены до верных, но часть шагов была исправлена после ошибок или открыта через разбор — баллы снижены. Чтобы получить зачёт, пройдите тренажёр заново, не открывая разборы и стараясь отвечать с первой попытки.'),
        h('div', { class: 'warn-box' }, 'Порог базового уровня — 12 из 16, усложнённого — 14 из 18 (бонус +1 за самостоятельность начисляется сверх порога).')
      ];
      var fb = flashBox(h, state.flash, 't16-oc-feedback');
      if (fb) kids.push(fb);
      kids.push(ocScoreTable(sc));
      kids.push(h('details', { class: 't16-archive' },
        h('summary', null, 'Протокол попыток (' + state.log.length + ')'),
        h('div', { class: 't16-archive-body' }, ocLogList())));
      kids.push(actionsRow([
        h('button', {
          type: 'button', class: 'btn primary',
          onclick: function () {
            var lvl = state.level;
            state = ocFresh(lvl);
            state.started = true;
            log('start', true, 'Повторный старт после незачёта: ' + (lvl === 'advanced' ? 'усложнённый' : 'базовый') + ' уровень');
            persist(); pendingFocus = 'stage'; render();
            api.setResult('Инцидент начат заново. Открыта порция 1 из 7.', 'info');
          }
        }, 'Пройти заново'),
        h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            state = ocFresh(state.level);
            persist(); pendingFocus = 'stage'; render();
          }
        }, 'Выбрать уровень')
      ]));
      wrap.appendChild(h('section', { class: 'panel t16-result', 'aria-labelledby': 't16-oc-fail-title' }, kids));
    }

    /* ---------- Общий рендер ---------- */

    function render() {
      while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
      focusTarget = null; feedbackTarget = null; decisionFocus = null;
      if (!state.started) {
        renderStart();
        return;
      }
      if (state.done) {
        renderDone();
        applyFocus();
        return;
      }
      if (state.failed) {
        renderFailed();
        applyFocus();
        return;
      }
      wrap.appendChild(renderHeader());
      var arch = renderArchive();
      if (arch) wrap.appendChild(arch);
      wrap.appendChild(buildPortion(state.stage, true));
      wrap.appendChild(buildDecision().el);
      if (state.stage < 7) {
        wrap.appendChild(h('div', { class: 'warn-box t16-locked' },
          h('p', null, solved()
            ? 'Порция ' + (state.stage + 1) + ' («' + OC_PORTIONS[state.stage].title + '») откроется после нажатия кнопки перехода.'
            : 'Порция ' + (state.stage + 1) + ' («' + OC_PORTIONS[state.stage].title + '») закрыта: сначала примите верное решение на шаге ' + state.stage + '.')));
      }
      applyFocus();
    }

    render();
  }

  /* =====================================================================
   *  t16-final-report: «Итоговое заключение по досье»
   * ===================================================================== */

  var FR_AREAS = [
    { id: 'requirements', short: 'Требования', label: 'Требования и трассировка', match: function (e) { return e.type === 'requirement' || e.lesson === 8; } },
    { id: 'code_tests', short: 'Код и тесты', label: 'Код, мутации и автотесты', match: function (e) { return e.type === 'quality_assessment' || e.type === 'finding' || e.type === 'test_idea' || e.type === 'test_run' || (e.lesson >= 9 && e.lesson <= 11); } },
    { id: 'security', short: 'Безопасность', label: 'Безопасность', match: function (e) { return e.type === 'security' || e.lesson === 12; } },
    { id: 'performance', short: 'Производительность', label: 'Производительность', match: function (e) { return e.type === 'performance' || e.lesson === 13; } },
    { id: 'release', short: 'Выпуск и CI/CD', label: 'Выпуск и CI/CD', match: function (e) { return e.type === 'release_decision' || e.type === 'process' || e.lesson === 14; } },
    { id: 'accessibility', short: 'Доступность', label: 'Доступность', match: function (e) { return e.type === 'accessibility'; } },
    { id: 'ai', short: 'ИИ-функции', label: 'ИИ-функции и их оценка', match: function (e) { return e.type === 'ai_eval'; } }
  ];

  var FR_VERDICTS = [
    { id: 'release', title: 'Выпускать (release)', desc: 'Свидетельств достаточно для выпуска без дополнительных условий.' },
    { id: 'limited', title: 'Выпускать с ограничениями (limited)', desc: 'Основные проверки пройдены, но есть пробелы; выпуск допустим при явных ограничениях и условиях.' },
    { id: 'hold', title: 'Удержать (hold)', desc: 'Свидетельств недостаточно или они несогласованы; сначала собрать доказательства.' },
    { id: 'fix', title: 'Исправить (fix)', desc: 'Есть проваленная проверка или дефект; сначала исправить и перепроверить.' }
  ];

  var FR_VERDICT_LABELS = { release: 'выпускать', limited: 'выпускать с ограничениями', hold: 'удержать', fix: 'исправить' };
  var FR_VERDICT_STATUS = { release: 'passed', limited: 'passed', hold: 'inconclusive', fix: 'failed' };

  var FR_STEPS = [
    { n: 1, short: 'Аудит полноты', title: 'Шаг 1. Аудит полноты досье' },
    { n: 2, short: 'Вердикт', title: 'Шаг 2. Итоговый вердикт' },
    { n: 3, short: 'Заключение', title: 'Шаг 3. Заключение по структуре' }
  ];

  var FR_AUDIT_HINTS = {
    topics: 'Темы: считайте только собственные (не given-default) записи со статусом «пройдено» и ограничением не короче 8 символов; одна тема = одна область (требования, код и тесты, безопасность, производительность, выпуск, доступность, ИИ).',
    given: 'Given-default: ищите записи с происхождением «готовый пакет (given-default)» — они не подтверждают вашу работу.',
    shortLim: 'Ограничение: пустое или короче 8 символов не проходит правило досье (QD.MIN_LIMITATION = 8).',
    statuses: 'Статусы: посчитайте все записи со статусами «запланировано», «не запускалось», «недостаточно данных» и «провалено».'
  };

  var FR_STATUS_OPTIONS = [
    { id: 'none', label: 'Все записи — «пройдено»' },
    { id: 'unresolved', label: 'Есть запланированные, не запускавшиеся или «недостаточно данных»; проваленных нет' },
    { id: 'failed', label: 'Есть проваленные; незавершённых нет' },
    { id: 'both', label: 'Есть и незавершённые, и проваленные' }
  ];

  var FR_RUBRIC = [
    { id: 'ev', label: 'Названы проверенные области и главные свидетельства со ссылками на entry.id.' },
    { id: 'gaps', label: 'Отдельно перечислено, что не проверено, и почему это важно для решения.' },
    { id: 'cond', label: 'Условия допуска конкретны: что сделать и до какого события (публичный релиз, расширение нагрузки).' },
    { id: 'humble', label: 'Вывод не сильнее доказательств: нет заявлений «полностью безопасно» или «соответствует WCAG» без проверок.' },
    { id: 'blameless', label: 'Тон безличный: разбираем свидетельства и пробелы, а не оцениваем людей.' }
  ];

  function frEntry(o) {
    return {
      id: o.id,
      lesson: o.lesson,
      createdAt: '2026-12-20T10:00:00.000Z',
      type: o.type,
      method: o.method,
      requirementOrRisk: { text: o.req, refs: o.refs || [] },
      expected: o.expected,
      observed: o.observed,
      conditions: { version: o.version, env: o.env || 'offline' },
      status: o.status,
      limitation: o.limitation === undefined ? '' : o.limitation,
      decision: o.decision || 'limited',
      evidenceRefs: [{ kind: o.refKind || 'trainer-run', ref: o.ref || (o.id + '-run') }],
      links: [],
      provenance: o.provenance || 'own'
    };
  }

  var FR_SET_A_ENTRIES = [
    frEntry({
      id: 'L08-001', lesson: 8, type: 'requirement', method: 'traceability-matrix',
      req: 'Требования к публикации и предпросмотру', refs: ['R1–R6'],
      expected: 'Каждое требование имеет проверку или обоснованное исключение',
      observed: '10 из 12 требований прослежены к проверкам; 2 отложены решением владельца продукта',
      version: 'draft v2.2', status: 'passed',
      limitation: 'Проверены 12 требований; 2 отложенных требования не проверялись на этой версии.',
      refKind: 'traceability-matrix', ref: 'L08-matrix'
    }),
    frEntry({
      id: 'L10-001', lesson: 10, type: 'quality_assessment', method: 'mutation-testing',
      req: 'Мутационная оценка ядра сборки', refs: ['mutation score'],
      expected: 'Выживание мутантов объяснено',
      observed: 'Убито 72% мутантов; 9 выживших разобраны как эквивалентные или требующие теста',
      version: 'builder v2.2', status: 'passed',
      limitation: 'Мутанты только для модуля builder; ручной разбор 9 выживших не перепроверялся вторым инженером.',
      refKind: 'mutation-report', ref: 'L10-mutants'
    }),
    frEntry({
      id: 'L11-001', lesson: 11, type: 'test_run', method: 'e2e-smoke',
      req: 'Регрессия публикации: черновик → сборка → файл', refs: ['E2E-1..8'],
      expected: '8 из 8 сценариев проходят в Chromium',
      observed: '8/8 пройдено; время сборки 0,7–0,9 с',
      version: 'commit a1b2, Node 20', env: 'local-server', status: 'passed',
      limitation: 'Проверен только Chromium; Firefox, Safari и мобильные браузеры не проверялись.',
      refKind: 'test-report', ref: 'L11-e2e'
    }),
    frEntry({
      id: 'L12-001', lesson: 12, type: 'security', method: 'security-checklist',
      req: 'Проверка безопасности по OWASP-чек-листу', refs: ['Security self-check'],
      expected: 'Чек-лист пройден, находки закрыты или приняты',
      observed: 'Проверка запланирована на следующий спринт; не запускалась',
      version: 'v2.2', status: 'planned',
      limitation: 'Проверка безопасности не проводилась; выводов о защищённости нет.',
      refKind: 'plan', ref: 'L12-plan'
    }),
    frEntry({
      id: 'L13-001', lesson: 13, type: 'performance', method: 'load-test',
      req: 'p95 ответа сборки при 20 одновременных пользователях', refs: ['p95 ≤ 1,0 с'],
      expected: 'p95 ≤ 1,0 с за 10 минут',
      observed: 'p95 0,94 с при 20 пользователях за 10 минут; пик 10× и ночное окно не проверялись',
      version: 'builder v2.2', env: 'local-server', status: 'passed',
      limitation: 'Проверены 20 пользователей и 10 минут; пик 10×, ночное окно и рост данных не проверялись.',
      refKind: 'load-report', ref: 'L13-load'
    }),
    frEntry({
      id: 'L14-001', lesson: 14, type: 'process', method: 'ci-pipeline-check',
      req: 'Единая сборка и артефакт с привязкой к коммиту', refs: ['CI green'],
      expected: 'Сборка из коммита a1b2 зелёная, артефакт сохранён',
      observed: 'CI зелёный; артефакт pages-a1b2-118; связь артефакта с прод-сборкой v2.2 не перепроверялась',
      version: 'commit a1b2', env: 'ci', status: 'passed',
      limitation: 'Связь артефакта с прод-сборкой не перепроверялась; ручные шаги деплоя не проверялись.',
      refKind: 'ci-run', ref: 'L14-ci'
    }),
    frEntry({
      id: 'L15-001', lesson: 15, type: 'ai_eval', method: 'llm-output-review',
      req: 'Оценка LLM-функции «улучшить конспект»', refs: ['LLM eval'],
      expected: 'Оценка по рубрике и датасету',
      observed: 'Не запускалась: функция не входит в релиз 2.2',
      version: 'v2.2', status: 'not_run',
      limitation: 'LLM-функция в релиз 2.2 не входит и не оценивалась.',
      refKind: 'plan', ref: 'L15-plan'
    }),
    frEntry({
      id: 'L16-001', lesson: 16, type: 'accessibility', method: 'keyboard-probe',
      req: 'Клавиатурная доступность редактора', refs: ['WCAG 2.2: 2.1.1, 2.4.11'],
      expected: 'Основные действия выполнимы с клавиатуры',
      observed: '4 дефекта найдены и исправлены; повторная проба 4/4',
      version: 'editor v2.2', status: 'passed',
      limitation: 'Проверена только клавиатурная часть; WCAG 2.2 AA полностью не подтверждён, скринридеры и контраст не проверялись.',
      refKind: 'keyboard-probe', ref: 'L16-kbd'
    })
  ];

  var FR_SET_B_ENTRIES = [
    frEntry({
      id: 'L08-001', lesson: 8, type: 'requirement', method: 'traceability-matrix',
      req: 'Требования к публикации и предпросмотру', refs: ['R1–R6'],
      expected: 'Каждое требование имеет проверку или обоснованное исключение',
      observed: '10 из 12 требований прослежены к проверкам; 2 отложены решением владельца продукта',
      version: 'draft v2.3', status: 'passed',
      limitation: 'Проверены 12 требований; 2 отложенных требования не проверялись на этой версии.',
      refKind: 'traceability-matrix', ref: 'L08-matrix'
    }),
    frEntry({
      id: 'L10-001', lesson: 10, type: 'quality_assessment', method: 'mutation-testing',
      req: 'Мутационная оценка ядра сборки', refs: ['mutation score'],
      expected: 'Выживание мутантов объяснено',
      observed: 'Убито 72% мутантов; 9 выживших разобраны как эквивалентные или требующие теста',
      version: 'builder v2.3', status: 'passed',
      limitation: 'Мутанты только для модуля builder; ручной разбор 9 выживших не перепроверялся вторым инженером.',
      refKind: 'mutation-report', ref: 'L10-mutants'
    }),
    frEntry({
      id: 'L11-001', lesson: 11, type: 'test_run', method: 'e2e-smoke',
      req: 'Регрессия публикации: черновик → сборка → файл', refs: ['E2E-1..8'],
      expected: '8 из 8 сценариев проходят в Chromium',
      observed: '8/8 сценариев пройдено в Chromium; время сборки 0,7–0,9 с',
      version: 'commit c3d4, Node 20', env: 'local-server', status: 'passed',
      limitation: '',
      refKind: 'test-report', ref: 'L11-e2e'
    }),
    frEntry({
      id: 'L11-002', lesson: 11, type: 'test_run', method: 'given-pack',
      req: 'Регрессия публикации (готовый пакет)', refs: ['E2E-1..8'],
      expected: '8 из 8 сценариев проходят в Chromium',
      observed: '8/8 сценариев пройдено; это готовый пакет для пропустивших занятие',
      version: 'учебный набор, Node 20', env: 'offline', status: 'passed',
      limitation: 'Готовый пакет для пропустивших занятие: собственный прогон не выполнялся.',
      provenance: 'given-default', refKind: 'given-pack', ref: 'L11-given'
    }),
    frEntry({
      id: 'L12-001', lesson: 12, type: 'security', method: 'security-checklist',
      req: 'Проверка безопасности по OWASP-чек-листу', refs: ['Security self-check'],
      expected: 'Чек-лист пройден, находки закрыты или приняты',
      observed: 'Проверка безопасности запланирована; не запускалась',
      version: 'v2.3', status: 'planned',
      limitation: 'Проверка безопасности не проводилась; выводов о защищённости нет.',
      refKind: 'plan', ref: 'L12-plan'
    }),
    frEntry({
      id: 'L13-001', lesson: 13, type: 'performance', method: 'load-test',
      req: 'p95 ответа сборки при 20 одновременных пользователях', refs: ['p95 ≤ 1,0 с'],
      expected: 'p95 ≤ 1,0 с за 10 минут',
      observed: 'p95 1,4 с при 20 пользователях; замеры нестабильны, окружение отличалось от целевого',
      version: 'builder v2.3', env: 'local-server', status: 'inconclusive',
      limitation: 'Замер неустойчив и превышает порог; пик 10× и ночное окно не проверялись.',
      refKind: 'load-report', ref: 'L13-load'
    }),
    frEntry({
      id: 'L14-001', lesson: 14, type: 'process', method: 'ci-pipeline-check',
      req: 'Единая сборка и артефакт с привязкой к коммиту', refs: ['CI green'],
      expected: 'Сборка из коммита c3d4 зелёная, артефакт сохранён',
      observed: 'CI зелёный; артефакт pages-c3d4-121; связь артефакта с прод-сборкой v2.3 не перепроверялась',
      version: 'commit c3d4', env: 'ci', status: 'passed',
      limitation: 'Связь артефакта с прод-сборкой не перепроверялась; ручные шаги деплоя не проверялись.',
      refKind: 'ci-run', ref: 'L14-ci'
    }),
    frEntry({
      id: 'L15-001', lesson: 15, type: 'ai_eval', method: 'llm-output-review',
      req: 'Оценка LLM-функции «улучшить конспект»', refs: ['LLM eval'],
      expected: 'Оценка по рубрике и датасету',
      observed: 'Оценка LLM-функции запланирована; не запускалась',
      version: 'v2.3', status: 'planned',
      limitation: 'Оценка LLM-функции не проводилась; выводов о её качестве нет.',
      refKind: 'plan', ref: 'L15-plan'
    }),
    frEntry({
      id: 'L16-001', lesson: 16, type: 'accessibility', method: 'keyboard-probe',
      req: 'Клавиатурная доступность редактора', refs: ['WCAG 2.2: 2.1.1, 2.4.11'],
      expected: 'Основные действия выполнимы с клавиатуры',
      observed: 'Клавиатурная проба и проверка доступности запланированы',
      version: 'editor v2.3', status: 'planned',
      limitation: 'Проверка доступности не проводилась; соответствие WCAG 2.2 не установлено.',
      refKind: 'plan', ref: 'L16-plan'
    })
  ];

  var FR_SETS = {
    A: {
      key: 'A',
      label: 'учебный набор A «релиз 2.2» (базовый)',
      verdict: 'limited',
      entries: FR_SET_A_ENTRIES,
      conditionOptions: [
        { id: 'c_sec', ok: true, label: 'До публичного релиза провести проверку безопасности по чек-листу занятия 12.' },
        { id: 'c_ai', ok: true, label: 'До публичного релиза провести оценку ИИ-функций (если функция входит в релиз).' },
        { id: 'c_peak', ok: true, label: 'До расширения нагрузки проверить пиковый режим 10× и ночное окно.' },
        { id: 'c_fullwcag', ok: true, label: 'До заявления о соответствии WCAG 2.2 AA провести полную проверку доступности (скринридеры, контраст, масштабирование).' },
        { id: 'w_slo', ok: false, label: 'Повысить целевой SLO до 100%, чтобы ограничения не понадобились.' },
        { id: 'w_clean', ok: false, label: 'Удалить из досье записи со статусами «запланировано» и «не запускалось», чтобы все статусы были «пройдено».' }
      ]
    },
    B: {
      key: 'B',
      label: 'учебный набор B «черновик 2.3» (усложнённый)',
      verdict: 'hold',
      entries: FR_SET_B_ENTRIES,
      conditionOptions: [
        { id: 'c_fixrecords', ok: true, label: 'Переоформить L11-001 (заполнить ограничение) и L11-002 (выполнить собственный прогон вместо given-default) либо не использовать их как доказательства.' },
        { id: 'c_recheck', ok: true, label: 'Пересмотреть вердикт после закрытия пробелов; не выдавать given-default за собственные измерения.' },
        { id: 'c_fixfail', ok: true, label: 'Завершить или перепроверить незавершённые проверки (безопасность, производительность, доступность, ИИ) и оформить их как собственные записи.' },
        { id: 'w_release', ok: false, label: 'Считать доказательств достаточно: проваленных записей нет, значит можно выпускать.' },
        { id: 'w_clean', ok: false, label: 'Удалить из досье неудобные записи, чтобы все статусы были «пройдено».' },
        { id: 'w_nothing', ok: false, label: 'Ничего не делать: ограничения можно не указывать.' }
      ]
    }
  };

  function frLimOk(e) {
    return !!e && typeof e.limitation === 'string' && e.limitation.trim().length >= 8;
  }
  function frIsOwnish(e) { return !!e && e.provenance !== 'given-default'; }
  function frIsValidPassed(e) { return frIsOwnish(e) && e.status === 'passed' && frLimOk(e); }

  function frBucket(n) {
    return n <= 0 ? '0' : (n === 1 ? '1' : (n === 2 ? '2' : '3+'));
  }

  function frAudit(entries) {
    var list = entries || [];
    var valid = list.filter(frIsValidPassed);
    var covered = FR_AREAS.filter(function (a) {
      return valid.some(function (e) { return a.match(e); });
    });
    var gaps = FR_AREAS.filter(function (a) { return covered.indexOf(a) === -1; });
    var given = list.filter(function (e) { return e.provenance === 'given-default'; });
    var shortLim = list.filter(function (e) { return !frLimOk(e); });
    var ownish = list.filter(frIsOwnish);
    var unresolved = ownish.filter(function (e) { return e.status === 'planned' || e.status === 'not_run' || e.status === 'inconclusive'; });
    var failed = ownish.filter(function (e) { return e.status === 'failed'; });
    var anyUnresolved = list.some(function (e) { return e.status === 'planned' || e.status === 'not_run' || e.status === 'inconclusive'; });
    var anyFailed = list.some(function (e) { return e.status === 'failed'; });
    var statusKind = (anyFailed && anyUnresolved) ? 'both' : (anyFailed ? 'failed' : (anyUnresolved ? 'unresolved' : 'none'));
    return {
      entries: list, validPassed: valid, covered: covered, gaps: gaps, given: given, shortLim: shortLim,
      unresolved: unresolved, failed: failed, statusKind: statusKind, total: list.length
    };
  }

  function frAuditExpected(audit) {
    return {
      topics: String(audit.covered.length),
      given: frBucket(audit.given.length),
      shortLim: frBucket(audit.shortLim.length),
      statuses: audit.statusKind
    };
  }

  function frAuditLines(audit) {
    var lines = [];
    lines.push('Собственных подтверждённых записей: ' + audit.validPassed.length + ' (' + (audit.validPassed.map(function (e) { return e.id; }).join(', ') || 'нет') + ').');
    lines.push('Ими закрыто тем: ' + audit.covered.length + ' из 7' + (audit.covered.length ? ' (' + audit.covered.map(function (a) { return a.short; }).join(', ') + ')' : '') + '; пробелы: ' + (audit.gaps.length ? audit.gaps.map(function (a) { return a.short; }).join(', ') : 'нет') + '.');
    lines.push('Given-default: ' + audit.given.length + ' (' + (audit.given.map(function (e) { return e.id; }).join(', ') || 'нет') + '); записей с пустым или коротким ограничением: ' + audit.shortLim.length + ' (' + (audit.shortLim.map(function (e) { return e.id; }).join(', ') || 'нет') + ').');
    lines.push('Незавершённых/недостаточных собственных проверок: ' + audit.unresolved.length + ' (' + (audit.unresolved.map(function (e) { return e.id; }).join(', ') || 'нет') + '); проваленных: ' + audit.failed.length + '.');
    return lines;
  }

  function frDataset(state) {
    if (state.source === 'own') {
      var own = readOwnDossier();
      if (!own.ok) return null;
      return {
        source: 'own', isOwn: true, entries: own.entries, alias: own.alias,
        label: 'ваше досье (' + own.entries.length + ' записей)', keyVerdict: null, setKey: null, set: null
      };
    }
    var key = state.source === 'B' ? 'B' : 'A';
    var set = FR_SETS[key];
    return {
      source: key, isOwn: false, entries: set.entries, alias: null,
      label: set.label, keyVerdict: set.verdict, setKey: key, set: set
    };
  }

  function frAllowedVerdicts(state, dataset, audit) {
    if (!dataset.isOwn) return [dataset.keyVerdict];
    if (audit.failed.length) return ['fix', 'hold'];
    if (audit.gaps.length === 0 && audit.unresolved.length === 0) return ['release'];
    var minPassed = state.level === 'advanced' ? 4 : 3;
    var coveredIds = audit.covered.map(function (a) { return a.id; });
    if (audit.validPassed.length >= minPassed && coveredIds.indexOf('code_tests') !== -1 && coveredIds.indexOf('release') !== -1) return ['limited', 'hold'];
    return ['hold'];
  }

  function frVerdictLines(state, dataset, audit, v) {
    if (!dataset.isOwn) {
      if (dataset.keyVerdict === 'limited') {
        return ['Основные проверки пройдены собственными записями (требования, код и тесты, производительность, выпуск, доступность), проваленных проверок нет. Пробелы: безопасность не проверялась, ИИ-функции не оценивались; у нагрузочного теста и клавиатурной пробы есть ограничения. Вывод: выпускать с ограничениями (limited) при условиях из заключения.'];
      }
      return ['Собственных подтверждённых записей мало (' + audit.validPassed.length + ': ' + audit.validPassed.map(function (e) { return e.id; }).join(', ') + '), не закрыто тем: ' + audit.gaps.length + '. Запись L11-001 с пустым ограничением и L11-002 (given-default) не годятся как собственные доказательства; есть незавершённые проверки. Свидетельств недостаточно для release или limited: удержать (hold) до сбора доказательств.'];
    }
    return ['Вердикт «' + FR_VERDICT_LABELS[v] + '» согласован с вашим досье: собственных подтверждённых записей — ' + audit.validPassed.length + ', тем закрыто — ' + audit.covered.length + ' из 7, пробелов — ' + audit.gaps.length + ', проваленных проверок — ' + audit.failed.length + ', незавершённых — ' + audit.unresolved.length + '.'];
  }

  function frVerdictHint(state, dataset, audit, choice, namesAllowed) {
    if (!dataset.isOwn) {
      if (dataset.keyVerdict === 'limited') {
        return 'Сверьтесь с аудитом: собственных подтверждённых записей — ' + audit.validPassed.length + ', тем закрыто ' + audit.covered.length + ' из 7, проваленных нет, но есть незавершённые проверки и ограничения. Полный release требует закрыть все темы и снять пробелы; fix и hold не нужны, потому что проваленных проверок нет, а основные свидетельства собраны.';
      }
      return 'Сверьтесь с аудитом: собственных подтверждённых записей — ' + audit.validPassed.length + ' (' + audit.covered.map(function (x) { return x.short; }).join(', ') + '), не закрыто тем — ' + audit.gaps.length + ', given-default — ' + audit.given.length + ', коротких/пустых ограничений — ' + audit.shortLim.length + ', незавершённых проверок — ' + audit.unresolved.length + '. Этого недостаточно для release или limited.';
    }
    var allowed = frAllowedVerdicts(state, dataset, audit);
    var base = '';
    if (choice === 'release') {
      var why = [];
      if (audit.gaps.length) why.push('не закрыто тем: ' + audit.gaps.length);
      if (audit.failed.length) why.push('проваленных проверок: ' + audit.failed.length);
      if (audit.unresolved.length) why.push('незавершённых собственных проверок: ' + audit.unresolved.length);
      base = 'Release пока не следует из досье: ' + why.join('; ') + '.';
    } else if (choice === 'limited' && audit.failed.length) {
      base = 'Есть проваленные проверки: сначала исправить (fix) или удержать (hold), а не выпускать с ограничениями.';
    } else if (allowed.length === 1 && allowed[0] === 'release') {
      base = 'Все 7 тем закрыты собственными пройденными записями с ограничениями, проваленных и незавершённых нет — допустим release.';
    } else if (allowed.length === 1 && allowed[0] === 'hold') {
      base = 'Собственных подтверждённых свидетельств пока недостаточно для limited (нужны минимум ' + (state.level === 'advanced' ? 4 : 3) + ' записи, включая код и тесты, а также выпуск/CI-CD, и отсутствие проваленных проверок).';
    } else {
      base = 'Вердикт не согласуется со свидетельствами досье.';
    }
    if (namesAllowed) base += ' Допустимый вердикт: ' + allowed.map(function (v) { return FR_VERDICT_LABELS[v]; }).join(' или ') + '.';
    return base;
  }

  function frConditionsFor(state, dataset, audit) {
    if (!dataset.isOwn) {
      var opts = dataset.set.conditionOptions;
      return {
        options: opts,
        correct: opts.filter(function (o) { return o.ok; }).map(function (o) { return o.id; }),
        note: 'Отметьте все условия, которые нужны для этого вердикта, и ни одного лишнего.'
      };
    }
    var own = [];
    if (audit.gaps.length) {
      own.push({ id: 'c_gapsown', ok: true, label: 'Закрыть пробелы по темам без собственных подтверждённых записей (' + audit.gaps.map(function (a) { return a.short; }).join(', ') + ') и затем пересмотреть вердикт.' });
    }
    if (audit.failed.length || audit.unresolved.length) {
      own.push({ id: 'c_fixfail', ok: true, label: 'Исправить или завершить проваленные и незавершённые проверки до выпуска.' });
    }
    own.push({ id: 'c_limits', ok: true, label: 'Указать в ограничениях, что именно не проверялось, и не заявлять о соответствии сверх доказанного.' });
    own.push({ id: 'w_release', ok: false, label: 'Считать доказательств достаточно для полного выпуска без ограничений, даже если есть пробелы.' });
    own.push({ id: 'w_clean', ok: false, label: 'Удалить из досье неудобные записи, чтобы все статусы были «пройдено».' });
    own.push({ id: 'w_slo', ok: false, label: 'Повысить целевой SLO до 100%, чтобы пробелы не мешали.' });
    return {
      options: own,
      correct: own.filter(function (o) { return o.ok; }).map(function (o) { return o.id; }),
      note: 'Отметьте все условия, которые следуют из вашего досье, и ни одного лишнего.'
    };
  }

  function frFresh(level) {
    return {
      v: 1, level: level === 'advanced' ? 'advanced' : 'basic', started: false, done: false, savedId: '',
      source: '', step: 1,
      audit: { topics: '', given: '', shortLim: '', statuses: '', attempts: 0, solved: false, revealed: false, lastWrong: [] },
      verdict: { choice: '', attempts: 0, solved: false },
      conclusion: { covered: [], evidence: [], gaps: [], conditions: [], text: '', rubric: [], attempts: 0, solved: false, revealed: false, lastWrong: [] },
      flash: null, log: [], result: null, entry: null
    };
  }

  function frNormalize(raw) {
    var fresh = frFresh(raw && raw.level === 'advanced' ? 'advanced' : 'basic');
    if (!raw || raw.v !== 1 || !raw.started) return fresh;
    var out = fresh;
    out.level = raw.level === 'advanced' ? 'advanced' : 'basic';
    out.started = true;
    out.source = raw.source === 'own' || raw.source === 'B' ? raw.source : 'A';
    out.step = Math.min(3, Math.max(1, Number(raw.step) || 1));
    out.done = !!raw.done && !!raw.result && !!raw.entry;
    out.savedId = raw.savedId || '';
    ['audit', 'verdict', 'conclusion'].forEach(function (k) {
      if (raw[k] && typeof raw[k] === 'object') out[k] = Object.assign(out[k], raw[k]);
    });
    out.flash = raw.flash && typeof raw.flash === 'object' ? raw.flash : null;
    out.log = Array.isArray(raw.log) ? raw.log : [];
    out.result = raw.result || null;
    out.entry = raw.entry || null;
    if (!Array.isArray(out.audit.lastWrong)) out.audit.lastWrong = [];
    if (!Array.isArray(out.conclusion.covered)) out.conclusion.covered = [];
    if (!Array.isArray(out.conclusion.evidence)) out.conclusion.evidence = [];
    if (!Array.isArray(out.conclusion.gaps)) out.conclusion.gaps = [];
    if (!Array.isArray(out.conclusion.conditions)) out.conclusion.conditions = [];
    if (!Array.isArray(out.conclusion.rubric)) out.conclusion.rubric = [];
    if (!Array.isArray(out.conclusion.lastWrong)) out.conclusion.lastWrong = [];
    return out;
  }

  function frStepSolved(s, n) {
    if (n === 1) return !!s.audit.solved;
    if (n === 2) return !!s.verdict.solved;
    return !!s.conclusion.solved;
  }

  function frScore(s) {
    var audit = s.audit.solved ? (s.audit.revealed ? 0 : (s.audit.attempts === 0 ? 2 : 1)) : 0;
    var verdict = s.verdict.solved ? (s.verdict.attempts === 0 ? 2 : 1) : 0;
    var conclusion = s.conclusion.solved ? (s.conclusion.revealed ? 0 : (s.conclusion.attempts === 0 ? 4 : 2)) : 0;
    return {
      audit: audit, verdict: verdict, conclusion: conclusion,
      base: audit + verdict + conclusion, max: 8,
      revealed: !!(s.audit.revealed || s.conclusion.revealed)
    };
  }

  function frBuildEntry(state, ds, audit, score) {
    var v = state.verdict.choice;
    var vLabel = FR_VERDICT_LABELS[v] || v;
    var refs = audit.validPassed.map(function (e) { return { kind: 'dossier-entry', ref: e.id }; });
    if (!refs.length) {
      refs = [{ kind: 'dossier-audit', ref: (ds.entries[0] && ds.entries[0].id) || ('entries-' + ds.entries.length) }];
    }
    var version = ds.isOwn
      ? 'досье студента: ' + ds.alias + ' (' + audit.total + ' записей)'
      : 'учебный набор ' + ds.setKey + ' — given-default (не собственные данные)';
    var observed = 'Источник: ' + ds.label + '. Записей: ' + audit.total +
      '; собственных подтверждённых (пройдено, ограничение ≥ 8 символов, не given-default): ' + audit.validPassed.length +
      ' [' + (audit.validPassed.map(function (e) { return e.id; }).join(', ') || 'нет') + ']' +
      '; закрыто тем: ' + audit.covered.length + ' из 7' +
      (audit.gaps.length ? '; пробелы: ' + audit.gaps.map(function (a) { return a.short; }).join(', ') : '') +
      '; given-default: ' + audit.given.length + '; коротких/пустых ограничений: ' + audit.shortLim.length +
      '; незавершённых/недостаточных собственных проверок: ' + audit.unresolved.length +
      '; вердикт: ' + vLabel + ' (' + v + ').';
    return {
      lesson: 16,
      trainerId: 't16-final-report',
      type: 'final',
      method: 'final-quality-report',
      requirementOrRisk: { text: 'Итоговое заключение о качестве версии по досье', refs: ['досье качества'] },
      expected: 'Вердикт следует из свидетельств досье; заключение называет проверенные области, главные свидетельства со ссылками на entry.id, что не проверено, условия допуска и ограничение вывода.',
      observed: observed,
      conditions: { version: version, env: 'offline' },
      status: FR_VERDICT_STATUS[v] || 'inconclusive',
      decision: v,
      limitation: 'Итог основан на ограниченной выборке свидетельств (' + audit.total + ' записей ' + (ds.isOwn ? 'вашего досье' : 'учебного набора given-default') + '; закрыто тем ' + audit.covered.length + ' из 7); не все темы и режимы проверены, вывод не является аудитом всего продукта.',
      provenance: ds.isOwn ? 'own' : 'given-default',
      evidenceRefs: refs,
      links: [],
      conclusion: {
        level: state.level, source: ds.source, verdict: v,
        checkedAreas: state.conclusion.covered.slice(),
        evidence: state.conclusion.evidence.slice(),
        notChecked: state.conclusion.gaps.slice(),
        conditions: state.conclusion.conditions.slice(),
        text: state.conclusion.text,
        rubricMarked: state.conclusion.rubric.length
      }
    };
  }

  function frSample(r) {
    var ev = r.evidenceIds.length ? r.evidenceIds.join(', ') : 'собственных подтверждённых свидетельств нет';
    var gaps = r.gapLabels.length ? r.gapLabels.join(', ') : 'пробелов по ключевым темам нет';
    var src = r.isOwn ? 'моё досье' : 'учебный набор (given-default, не мои измерения)';
    return 'Что проверяли. По источнику «' + r.sourceLabel + '» (' + src + ') собственные подтверждённые записи (статус «пройдено», ограничение не короче 8 символов, не given-default) закрывают ' + r.counts.covered + ' из 7 ключевых тем; главные свидетельства: ' + ev + '.\n\n' +
      'Что не проверено. Пробелы: ' + gaps + '. Записи given-default (' + r.counts.given + ') и записи с пустым или коротким ограничением (' + r.counts.shortLim + ') не используются как собственные доказательства; ограничения записей (например, пик 10×, ночное окно, полная доступность WCAG 2.2 AA) перечисляются в заключении отдельно.\n\n' +
      'Условия допуска. Закрыть перечисленные пробелы собственными проверками и пересмотреть вердикт; не заявлять о соответствии сверх доказанного; в ограничениях вывода указать, что именно не проверялось.\n\n' +
      'Решение. ' + (FR_VERDICT_LABELS[r.verdict] || r.verdict) + ' (' + r.verdict + '). Итог основан на ограниченной выборке свидетельств (' + r.counts.total + ' записей); это учебное заключение, а не аудит всего продукта.';
  }

  function frLabel(mapName, key, fallback) {
    var QD = window.QDossier;
    var map = QD && QD[mapName];
    if (map && map[key]) return map[key];
    return fallback || String(key || '');
  }

  function frProvenance(e) {
    if (e.provenance === 'given-default') return 'готовый пакет (given-default)';
    if (e.provenance === 'imported') return 'импортировано';
    return 'собственная работа';
  }

  function frConclusionSuccessLines() {
    return [
      'Структура заключения верна: «что проверяли» и «что не проверено» — по темам; «главные свидетельства» — все собственные подтверждённые записи; «условия допуска» — без лишних.',
      'Свободный текст не оценивался машиной по ключевым словам: сверьте его с рубрикой и образцом; окончательный смысл проверяет преподаватель или взаимная проверка.'
    ];
  }

  function mountFinal(root, api) {
    var h = api.h;
    root.appendChild(h('style', { text: CSS }));
    var wrap = h('div', { class: 't16 t16-final' });
    root.appendChild(wrap);

    var state = frNormalize(api.loadState(null));
    var pendingFocus = 'stage';
    var notice = '';
    var focusTarget = null;
    var feedbackTarget = null;
    var stepHead = null;

    function persist() { api.saveState(state); }

    function log(action, ok, detail) {
      state.log.push({ step: state.step, action: action, ok: !!ok, detail: detail || '' });
      if (state.log.length > 200) state.log.splice(0, state.log.length - 200);
    }

    function setFlash(kind, title, lines) { state.flash = { kind: kind, title: title, lines: lines || [] }; }

    function focusNode(el) {
      if (!el || typeof el.focus !== 'function') return;
      try { el.focus(); } catch (err) { /* без фокуса */ }
    }

    function applyFocus() {
      if (pendingFocus === 'feedback' && feedbackTarget) { focusNode(feedbackTarget); pendingFocus = null; return; }
      if (pendingFocus === 'stage' && focusTarget) { focusNode(focusTarget); pendingFocus = null; return; }
      if (pendingFocus) pendingFocus = null;
    }

    function actionsRow(buttons) { return h('div', { class: 't16-actions' }, buttons); }

    /* ---------- Старт ---------- */

    function renderStart() {
      var radios = [];
      var list = h('div', { class: 't16-choices' });
      [
        { id: 'basic', title: 'Базовый уровень · 6 мин', desc: 'Учебный набор A: основные проверки пройдены, есть пробелы. Для своего досье вердикт limited допустим уже при 3 собственных подтверждённых записях (включая код и тесты, выпуск).' },
        { id: 'advanced', title: 'Усложнённый уровень · 6–7 мин', desc: 'Учебный набор B: несогласованные записи (given-default, пустое ограничение, незавершённые проверки). Для своего досье порог строже: ≥ 4 собственных подтверждённых записей.' }
      ].forEach(function (opt) {
        var input = h('input', { type: 'radio', name: 't16-fr-level', value: opt.id, checked: state.level === opt.id });
        radios.push(input);
        list.appendChild(h('label', { class: 't16-choice' }, input,
          h('span', { class: 't16-choice-body' }, h('strong', null, opt.title), h('span', { class: 't16-choice-desc' }, opt.desc))));
      });
      function pickedLevel() {
        for (var i = 0; i < radios.length; i++) if (radios[i].checked) return radios[i].value;
        return state.level;
      }
      var ownInfo = readOwnDossier();
      var ownNote = ownInfo.ok
        ? 'В вашем досье сейчас ' + ownInfo.entries.length + ' записей (псевдоним ' + ownInfo.alias + ').'
        : 'Ваше досье пустое или недоступно — можно взять готовый учебный набор (given-default).';
      var noticeEl = notice ? h('div', { class: 'warn-box', role: 'status', tabindex: '-1' }, notice) : null;
      if (noticeEl) { focusTarget = noticeEl; }
      wrap.appendChild(h('section', { class: 'panel t16-start' },
        h('p', { class: 'eyebrow' }, 'Занятие 16 · Короткий тренажёр'),
        h('h2', null, 'Итоговое заключение по досье'),
        h('p', null, 'Соберите вывод о качестве версии по досье: проверьте полноту записей, выберите вердикт (release / limited / hold / fix) и заполните заключение по структуре. Машина проверяет структуру и детерминированные ответы; смысл свободного текста оценивается по рубрике, а не по ключевым словам.'),
        noticeEl,
        h('fieldset', { class: 't16-fieldset' }, h('legend', null, 'Уровень сложности'), list),
        actionsRow([
          h('button', {
            type: 'button', class: 'btn primary',
            onclick: function () {
              state.level = pickedLevel();
              var own = readOwnDossier();
              if (!own.ok) {
                notice = own.reason;
                pendingFocus = 'stage';
                api.setResult('Досье пустое или недоступно: возьмите готовый учебный набор (given-default).', 'error');
                persist(); render();
                return;
              }
              notice = '';
              state.source = 'own'; state.started = true; state.step = 1; state.flash = null;
              log('start', true, 'Источник: своё досье, ' + own.entries.length + ' записей, уровень ' + state.level);
              persist(); pendingFocus = 'stage'; render();
              api.setResult('Шаг 1 из 3: аудит полноты вашего досье.', 'info');
            }
          }, 'Взять моё досье'),
          h('button', {
            type: 'button', class: 'btn',
            onclick: function () {
              state.level = pickedLevel();
              notice = '';
              state.source = state.level === 'advanced' ? 'B' : 'A';
              state.started = true; state.step = 1; state.flash = null;
              log('start', true, 'Источник: учебный набор ' + state.source + ' (given-default), уровень ' + state.level);
              persist(); pendingFocus = 'stage'; render();
              api.setResult('Шаг 1 из 3: аудит полноты учебного набора (given-default).', 'info');
            }
          }, 'Готовый учебный набор (given-default)')
        ]),
        h('p', { class: 'small muted' }, ownNote),
        h('p', { class: 'small muted' }, 'Учебный набор — это не ваши измерения: итоговая запись в досье получит происхождение given-default. Пустое досье не выдаётся за набор данных.')));
    }

    /* ---------- Заголовок и источник ---------- */

    function renderHeader() {
      var ol = h('ol', { class: 't16-steps', 'aria-label': 'Шаги тренажёра' });
      FR_STEPS.forEach(function (s) {
        var n = s.n;
        var isDone = n < state.step || (n === state.step && frStepSolved(state, n));
        var status = isDone ? 'done' : (n === state.step ? 'current' : 'locked');
        var mark = isDone ? '✓' : (status === 'current' ? '▶' : '·');
        var statusText = isDone ? 'готово' : (status === 'current' ? 'сейчас' : 'закрыто');
        var attrs = { class: 't16-step', dataset: { status: status } };
        if (n === state.step) attrs['aria-current'] = 'step';
        ol.appendChild(h('li', attrs,
          h('span', { class: 't16-step-mark', 'aria-hidden': 'true' }, mark),
          h('span', { class: 't16-step-text' }, n + '. ' + s.short + ' — ' + statusText)));
      });
      return h('div', { class: 't16-progress' },
        h('p', { class: 't16-progress-line' },
          'Шаг ' + state.step + ' из 3 · Уровень: ',
          h('strong', null, state.level === 'advanced' ? 'усложнённый' : 'базовый'),
          ' · источник: ',
          h('strong', null, state.source === 'own' ? 'ваше досье' : 'учебный набор ' + state.source + ' (given-default)')),
        ol);
    }

    function frSourceDetails(ds, audit, open) {
      var rows = ds.entries.map(function (e) {
        var lim = trimStr(e.limitation);
        return [
          e.id,
          String(e.lesson === undefined ? '—' : e.lesson),
          frLabel('TYPE_LABELS', e.type),
          frLabel('STATUS_LABELS', e.status),
          lim || '(не заполнено)',
          frProvenance(e)
        ];
      });
      var table = dataTable(h, {
        caption: 'Записи источника: ' + ds.label + ' · всего ' + audit.total,
        headers: ['ID', 'Зан.', 'Тип', 'Статус', 'Ограничение вывода', 'Происхождение'],
        rows: rows,
        numFrom: 1,
        box: true
      });
      return h('details', { class: 't16-archive', open: !!open },
        h('summary', null, 'Записи источника (' + audit.total + '): таблица для аудита'),
        h('div', { class: 't16-archive-body' }, table));
    }

    /* ---------- Шаг 1: аудит ---------- */

    function frAuditForm(audit, ds) {
      var lw = state.audit.lastWrong || [];
      function flagged(k) { return lw.indexOf(k) !== -1; }
      var s1 = selectField(h, {
        id: 't16-fr-audit-topics', label: '1. Сколько из 7 ключевых тем закрыто собственными подтверждёнными записями?',
        value: state.audit.topics,
        options: ['0', '1', '2', '3', '4', '5', '6', '7'].map(function (v) { return { id: v, label: v }; }),
        placeholder: '— выберите число —',
        flag: flagged('topics'), note: 'Считайте только собственные записи (не given-default) со статусом «пройдено» и ограничением не короче 8 символов.'
      });
      var s2 = selectField(h, {
        id: 't16-fr-audit-given', label: '2. Сколько в наборе записей given-default?',
        value: state.audit.given,
        options: [{ id: '0', label: '0' }, { id: '1', label: '1' }, { id: '2', label: '2' }, { id: '3+', label: '3 и более' }],
        placeholder: '— выберите число —',
        flag: flagged('given'), note: 'Given-default — готовый пакет, а не собственные измерения.'
      });
      var s3 = selectField(h, {
        id: 't16-fr-audit-short', label: '3. Сколько записей с пустым или слишком коротким ограничением (меньше 8 символов)?',
        value: state.audit.shortLim,
        options: [{ id: '0', label: '0' }, { id: '1', label: '1' }, { id: '2', label: '2' }, { id: '3+', label: '3 и более' }],
        placeholder: '— выберите число —',
        flag: flagged('shortLim'), note: 'Ограничение вывода обязательно и должно быть не короче 8 символов (QD.MIN_LIMITATION).'
      });
      var s4 = selectField(h, {
        id: 't16-fr-audit-statuses', label: '4. Какие статусы, кроме «пройдено», встречаются в записях?',
        value: state.audit.statuses,
        options: FR_STATUS_OPTIONS,
        placeholder: '— выберите вариант —',
        flag: flagged('statuses'), note: 'Смотрите столбец «Статус» в таблице записей.'
      });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          state.audit.topics = s1.select.value; state.audit.given = s2.select.value;
          state.audit.shortLim = s3.select.value; state.audit.statuses = s4.select.value;
          if (!state.audit.topics || !state.audit.given || !state.audit.shortLim || !state.audit.statuses) {
            setFlash('warn', 'Ответьте на все четыре вопроса', ['Выберите вариант в каждом из четырёх списков.']);
            persist(); pendingFocus = 'feedback'; render(); return;
          }
          var exp = frAuditExpected(audit);
          var wrong = [];
          if (state.audit.topics !== exp.topics) wrong.push('topics');
          if (state.audit.given !== exp.given) wrong.push('given');
          if (state.audit.shortLim !== exp.shortLim) wrong.push('shortLim');
          if (state.audit.statuses !== exp.statuses) wrong.push('statuses');
          if (!wrong.length) {
            state.audit.solved = true; state.audit.lastWrong = [];
            log('audit', true, 'Аудит верен с попытки ' + (state.audit.attempts + 1));
            setFlash('ok', 'Аудит верен: ' + (state.audit.attempts === 0 ? 2 : 1) + ' из 2 баллов', frAuditLines(audit));
          } else {
            state.audit.attempts += 1; state.audit.lastWrong = wrong;
            log('audit', false, 'Неверные ответы аудита: ' + wrong.join(','));
            var lines = wrong.map(function (k) { return FR_AUDIT_HINTS[k]; });
            setFlash('error', 'Аудит пока неверен (' + wrong.length + ' из 4)', lines);
            api.setResult('Аудит пока неверен: неверных ответов — ' + wrong.length + ' из 4.', 'error');
          }
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Проверить аудит');
      var rev = null;
      if (state.audit.attempts >= 2) {
        rev = h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            var exp = frAuditExpected(audit);
            state.audit.topics = exp.topics; state.audit.given = exp.given;
            state.audit.shortLim = exp.shortLim; state.audit.statuses = exp.statuses;
            state.audit.revealed = true; state.audit.solved = true; state.audit.lastWrong = [];
            log('audit', true, 'Показаны верные ответы аудита');
            setFlash('warn', 'Верные ответы аудита показаны (0 баллов за шаг)', frAuditLines(audit));
            persist(); pendingFocus = 'feedback'; render();
          }
        }, 'Показать верные ответы аудита');
      }
      return h('div', { class: 't16-form' },
        h('p', { class: 'small muted' }, 'Собственная подтверждённая запись — provenance не given-default, статус «пройдено», ограничение непустое и не короче 8 символов. Тема закрыта, если есть хотя бы одна такая запись.'),
        h('div', { class: 't16-calc' }, s1.el, s2.el, s3.el, s4.el),
        actionsRow([btn, rev]));
    }

    /* ---------- Шаг 2: вердикт ---------- */

    function frVerdictForm(audit, ds) {
      var g = radioGroup(h, {
        name: 't16-fr-verdict', options: FR_VERDICTS, selected: state.verdict.choice,
        legend: 'Шаг 2. Итоговый вердикт по досье',
        note: ds.isOwn ? 'Вердикт должен быть согласован со свидетельствами вашего досье.' : 'Вердикт определяется свидетельствами учебного набора.'
      });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          var v = g.getValue();
          if (!v) {
            setFlash('warn', 'Выберите вердикт', ['Отметьте один из четырёх вердиктов.']);
            persist(); pendingFocus = 'feedback'; render(); return;
          }
          state.verdict.choice = v;
          var allowed = frAllowedVerdicts(state, ds, audit);
          if (allowed.indexOf(v) !== -1) {
            state.verdict.solved = true;
            log('verdict', true, 'Вердикт верный: ' + v);
            setFlash('ok', 'Вердикт верный: «' + FR_VERDICT_LABELS[v] + '» (' + (state.verdict.attempts === 0 ? 2 : 1) + ' из 2 баллов)', frVerdictLines(state, ds, audit, v));
          } else {
            state.verdict.attempts += 1;
            log('verdict', false, 'Неверный вердикт: ' + v);
            var hint = frVerdictHint(state, ds, audit, v, state.verdict.attempts >= 2);
            setFlash('error', 'Вердикт не согласуется со свидетельствами', [hint]);
            api.setResult('Вердикт не согласуется со свидетельствами досье. Посмотрите разбор.', 'error');
          }
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Проверить вердикт');
      return h('div', { class: 't16-form' }, g.el, actionsRow([btn]));
    }

    /* ---------- Шаг 3: заключение ---------- */

    function frConclusionForm(audit, ds) {
      var c = state.conclusion;
      var lw = c.lastWrong || [];
      function flagged(k) { return lw.indexOf(k) !== -1; }
      var cond = frConditionsFor(state, ds, audit);
      var verdict = state.verdict.choice;
      var summary = h('div', { class: 'info-box' },
        h('strong', null, 'Вердикт: ' + FR_VERDICT_LABELS[verdict] + ' (' + verdict + '). '),
        'Собственных подтверждённых записей: ' + audit.validPassed.length + ' из ' + audit.total + '; тем закрыто ' + audit.covered.length + ' из 7. Заполните заключение по структуре.');
      var coveredGroup = checkboxGroup(h, {
        name: 't16-fr-covered', options: FR_AREAS.map(function (a) { return { id: a.id, label: a.label }; }),
        selected: c.covered, legend: '1. Что проверяли: темы с собственными подтверждёнными записями',
        note: 'Собственная запись (не given-default), статус «пройдено», ограничение не короче 8 символов.', flag: flagged('covered')
      });
      var evOptions = ds.entries.map(function (e) {
        var lim = trimStr(e.limitation);
        return {
          id: e.id,
          node: h('span', { class: 't16-ev' },
            h('strong', null, e.id + ' · ' + frLabel('TYPE_LABELS', e.type) + ' · ' + frLabel('STATUS_LABELS', e.status) + ' · ' + frProvenance(e)),
            h('span', { class: 't16-choice-desc' }, 'Ограничение: ' + (lim || 'не заполнено')))
        };
      });
      var evGroup = checkboxGroup(h, {
        name: 't16-fr-evidence', options: evOptions, selected: c.evidence,
        legend: '2. Главные свидетельства (отметьте все записи, которые действительно подтверждают качество)',
        note: 'Подходят только собственные записи (не given-default) со статусом «пройдено» и ограничением не короче 8 символов.',
        scroll: true, flag: flagged('evidence')
      });
      var gapGroup = checkboxGroup(h, {
        name: 't16-fr-gaps', options: FR_AREAS.map(function (a) { return { id: a.id, label: a.label }; }),
        selected: c.gaps, legend: '3. Что не проверено: темы без собственных подтверждённых записей',
        note: 'Отметьте все пробелы и ни одной закрытой темы.', flag: flagged('gaps')
      });
      var condGroup = checkboxGroup(h, {
        name: 't16-fr-conditions', options: cond.options, selected: c.conditions,
        legend: '4. Условия допуска', note: cond.note, flag: flagged('conditions')
      });
      var ta = h('textarea', {
        id: 't16-fr-text', rows: '9', maxlength: '6000',
        placeholder: '1–2 страницы: что проверяли; главные свидетельства со ссылками на entry.id; что не проверено; условия допуска; решение.'
      }, c.text || '');
      var rubricGroup = checkboxGroup(h, {
        name: 't16-fr-rubric', options: FR_RUBRIC, selected: c.rubric,
        legend: '5. Самопроверка текста по рубрике (машина не оценивает смысл по ключевым словам)',
        note: 'Отметьте пункты, которые выполнены в вашем тексте; окончательную оценку смысла даёт преподаватель или взаимная проверка.'
      });
      var correctCovered = audit.covered.map(function (a) { return a.id; });
      var correctEvidence = audit.validPassed.map(function (e) { return e.id; });
      var correctGaps = audit.gaps.map(function (a) { return a.id; });
      var btn = h('button', {
        type: 'button', class: 'btn primary',
        onclick: function () {
          c.covered = coveredGroup.getValues(); c.evidence = evGroup.getValues();
          c.gaps = gapGroup.getValues(); c.conditions = condGroup.getValues();
          c.text = ta.value; c.rubric = rubricGroup.getValues();
          if (!trimStr(c.text)) {
            setFlash('warn', 'Напишите текст заключения', ['Структурные поля отмечены, но заключение должно содержать связный текст: что проверяли, свидетельства, что не проверено, условия допуска и решение.']);
            persist(); pendingFocus = 'feedback'; render(); return;
          }
          var wrong = [];
          if (!sameSet(c.covered, correctCovered)) wrong.push('covered');
          if (!sameSet(c.evidence, correctEvidence)) wrong.push('evidence');
          if (!sameSet(c.gaps, correctGaps)) wrong.push('gaps');
          if (!sameSet(c.conditions, cond.correct)) wrong.push('conditions');
          if (!wrong.length) {
            c.solved = true; c.lastWrong = [];
            log('conclusion', true, 'Заключение верно с попытки ' + (c.attempts + 1));
            setFlash('ok', 'Заключение принято (' + (c.attempts === 0 ? 4 : 2) + ' из 4 баллов)', frConclusionSuccessLines());
            frFinalize(audit, ds);
            return;
          }
          c.attempts += 1; c.lastWrong = wrong;
          log('conclusion', false, 'Неверные поля заключения: ' + wrong.join(','));
          var lines = [];
          if (wrong.indexOf('covered') !== -1) lines.push('Что проверяли: отметьте темы, где есть хотя бы одна собственная подтверждённая запись (статус «пройдено», ограничение ≥ 8 символов, не given-default), и ни одной лишней.');
          if (wrong.indexOf('evidence') !== -1) lines.push('Главные свидетельства: отметьте все собственные записи со статусом «пройдено» и ограничением ≥ 8 символов; записи given-default, незавершённые и записи с пустым или коротким ограничением не годятся.');
          if (wrong.indexOf('gaps') !== -1) lines.push('Что не проверено: это темы, по которым нет ни одной собственной подтверждённой записи.');
          if (wrong.indexOf('conditions') !== -1) lines.push('Условия допуска: отметьте только условия, которые следуют из пробелов и ограничений досье, и ни одного лишнего.');
          setFlash('error', 'Заключение пока неверно (' + wrong.length + ' из 4 структурных полей)', lines);
          api.setResult('Заключение пока неверно: проверьте структурных полей — ' + wrong.length + ' из 4.', 'error');
          persist(); pendingFocus = 'feedback'; render();
        }
      }, 'Проверить заключение');
      var rev = null;
      if (c.attempts >= 3) {
        rev = h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            c.covered = correctCovered.slice();
            c.evidence = correctEvidence.slice();
            c.gaps = correctGaps.slice();
            c.conditions = cond.correct.slice();
            c.text = ta.value; c.rubric = rubricGroup.getValues();
            c.revealed = true; c.solved = true; c.lastWrong = [];
            log('conclusion', true, 'Показаны верные структурные поля заключения');
            setFlash('warn', 'Верные структурные поля показаны (0 баллов за структуру; текст сохранён и оценивается по рубрике)', frConclusionSuccessLines());
            frFinalize(audit, ds);
          }
        }, 'Показать верные структурные поля');
      }
      return h('div', { class: 't16-form' }, summary, coveredGroup.el, evGroup.el, gapGroup.el, condGroup.el,
        h('div', { class: 'field' },
          h('label', { for: 't16-fr-text' }, 'Текст заключения (1–2 страницы; свободный текст, проверяется по рубрике)'),
          ta),
        rubricGroup.el, actionsRow([btn, rev]));
    }

    /* ---------- Завершение ---------- */

    function frFinalize(audit, ds) {
      var score = frScore(state);
      var entry = frBuildEntry(state, ds, audit, score);
      state.entry = entry;
      var uncoveredAll = audit.entries.filter(function (e) { return e.status === 'planned' || e.status === 'not_run' || e.status === 'inconclusive'; }).length;
      state.result = {
        source: ds.source, sourceLabel: ds.label, isOwn: ds.isOwn, level: state.level,
        verdict: state.verdict.choice,
        counts: {
          total: audit.total, valid: audit.validPassed.length, covered: audit.covered.length, gaps: audit.gaps.length,
          given: audit.given.length, shortLim: audit.shortLim.length, unresolved: audit.unresolved.length,
          unresolvedAll: uncoveredAll, failed: audit.failed.length
        },
        coveredLabels: audit.covered.map(function (a) { return a.short; }),
        gapLabels: audit.gaps.map(function (a) { return a.short; }),
        evidenceIds: audit.validPassed.map(function (e) { return e.id; }),
        score: score, text: state.conclusion.text, rubricCount: state.conclusion.rubric.length
      };
      state.done = true;
      state.savedId = '';
      log('finish', true, 'Заключение принято: ' + state.verdict.choice);
      persist();
      pendingFocus = 'stage';
      render();
      api.setResult('Тренажёр пройден: заключение по досье принято (вердикт «' + FR_VERDICT_LABELS[state.verdict.choice] + '»). Заполните ограничение и решение в панели ниже и сохраните запись в досье.', 'ok');
      api.complete({
        summary: 'Итоговое заключение готово: вердикт «' + FR_VERDICT_LABELS[state.verdict.choice] + '» · ' + (ds.isOwn ? 'своё досье' : 'учебный набор, given-default'),
        detail: 'Собственных подтверждённых свидетельств: ' + audit.validPassed.length + ' из ' + audit.total + ' записей; тем закрыто ' + audit.covered.length + ' из 7; пробелы: ' + (audit.gaps.map(function (a) { return a.short; }).join(', ') || 'нет') + '. В панели ниже проверьте ограничение и решение и нажмите «Записать в досье».',
        entry: clone(entry),
        givenDefault: !ds.isOwn,
        autoChecks: {
          level: state.level, source: ds.source, audit: score.audit, verdict: score.verdict, conclusion: score.conclusion,
          base: score.base, max: score.max, revealed: score.revealed,
          mistakes: state.audit.attempts + state.verdict.attempts + state.conclusion.attempts
        }
      });
    }

    function frLogList() {
      if (!state.log.length) return h('p', { class: 'muted' }, 'Пока пусто.');
      return h('ul', { class: 'attempt-list' }, state.log.slice(-60).map(function (item) {
        return h('li', null, 'Шаг ' + item.step + ' · ' + item.action + ' · ' + (item.ok ? 'верно/принято' : 'ошибка') + (item.detail ? ' — ' + item.detail : ''));
      }));
    }

    function frSaveEntry() {
      if (!state.entry || state.savedId) return;
      if (typeof api.saveEntry !== 'function') {
        api.setResult('Сохранение из тренажёра недоступно: используйте панель результата под тренажёром.', 'error');
        return;
      }
      var found = findEntryInDossier(state.entry);
      if (found) {
        state.savedId = found;
        persist(); render();
        api.setResult('Запись уже есть в досье: ' + found + '.', 'info');
        return;
      }
      var res = api.saveEntry(clone(state.entry));
      if (res && res.ok) {
        state.savedId = res.entry.id;
        state.flash = null;
        log('save-entry', true, res.entry.id);
        persist(); render();
        api.setResult('Запись ' + res.entry.id + ' добавлена в досье.', 'ok');
      } else {
        var msg = res && res.errors && res.errors.length ? res.errors.join('; ') : 'Неизвестная ошибка сохранения.';
        setFlash('error', 'Запись не сохранена', [msg]);
        persist(); render();
        api.setResult('Запись не сохранена: ' + msg, 'error');
      }
    }

    function renderDone() {
      var r = state.result;
      var head = h('h2', { id: 't16-fr-done-title', tabindex: '-1' }, 'Итоговое заключение принято');
      focusTarget = head;
      var kids = [
        h('p', { class: 'eyebrow' }, 'Тренажёр пройден · Занятие 16'),
        head
      ];
      var fb = flashBox(h, state.flash, 't16-fr-feedback');
      if (fb) kids.push(fb);
      kids.push(h('div', { class: r.isOwn ? 'info-box' : 'warn-box' },
        h('strong', null, 'Вердикт: ' + FR_VERDICT_LABELS[r.verdict] + ' (' + r.verdict + '). '),
        r.isOwn
          ? 'Источник: ' + r.sourceLabel + ' — ваши записи из этого браузера.'
          : 'Источник: ' + r.sourceLabel + ' — готовый учебный набор; запись в досье получит пометку given-default и не считается вашей работой.'));
      kids.push(kvList(h, [
        ['Записей в источнике', String(r.counts.total)],
        ['Собственных подтверждённых', String(r.counts.valid)],
        ['Тем закрыто', r.counts.covered + ' из 7' + (r.coveredLabels.length ? ' (' + r.coveredLabels.join(', ') + ')' : '')],
        ['Пробелы', r.gapLabels.length ? r.gapLabels.join(', ') : 'нет'],
        ['Given-default / коротких ограничений', r.counts.given + ' / ' + r.counts.shortLim],
        ['Свидетельства', r.evidenceIds.length ? r.evidenceIds.join(', ') : 'нет собственных подтверждённых записей']
      ]));
      kids.push(h('dl', { class: 't16-score' },
        h('div', null, h('dt', null, 'Аудит полноты'), h('dd', null, r.score.audit + ' / 2')),
        h('div', null, h('dt', null, 'Вердикт'), h('dd', null, r.score.verdict + ' / 2')),
        h('div', null, h('dt', null, 'Заключение'), h('dd', null, r.score.conclusion + ' / 4')),
        h('div', null, h('dt', null, 'Итого'), h('dd', null, r.score.base + ' / ' + r.score.max))));
      kids.push(h('h3', null, 'Ваше заключение'));
      kids.push(h('div', { class: 't16-quote' }, r.text));
      kids.push(h('p', { class: 'small muted' }, 'Отмечено пунктов рубрики: ' + r.rubricCount + ' из ' + FR_RUBRIC.length + '. Смысл текста машина не оценивает: сверьте его с рубрикой и образцом; окончательную оценку даёт преподаватель или взаимная проверка.'));
      kids.push(h('details', { class: 't16-archive' },
        h('summary', null, 'Образец формулировки для сверки'),
        h('div', { class: 't16-archive-body' }, h('div', { class: 't16-quote' }, frSample(r)))));
      kids.push(h('details', { class: 't16-archive' },
        h('summary', null, 'Протокол попыток (' + state.log.length + ')'),
        h('div', { class: 't16-archive-body' }, frLogList())));
      var found = state.savedId || (typeof api.saveEntry === 'function' ? findEntryInDossier(state.entry) : null);
      if (found) {
        kids.push(h('p', { class: 'ok-box' }, 'Запись в досье: ' + found + '.'));
      } else {
        kids.push(actionsRow([h('button', { type: 'button', class: 'btn', onclick: frSaveEntry }, 'Сохранить запись в досье')]));
      }
      kids.push(h('p', { class: 'small muted' }, 'Основной способ сохранить запись — кнопка в панели результата под тренажёром (там можно уточнить ограничение вывода). Кнопка выше нужна, если страница уже перезагружалась.'));
      kids.push(actionsRow([
        h('button', {
          type: 'button', class: 'btn primary',
          onclick: function () {
            var lvl = state.level;
            state = frFresh(lvl); notice = ''; persist(); pendingFocus = 'stage'; render();
          }
        }, 'Пройти заново'),
        h('button', {
          type: 'button', class: 'btn',
          onclick: function () {
            state = frFresh(state.level === 'advanced' ? 'basic' : 'advanced'); notice = ''; persist(); pendingFocus = 'stage'; render();
          }
        }, 'Другой уровень')
      ]));
      wrap.appendChild(h('section', { class: 'panel t16-result', 'aria-labelledby': 't16-fr-done-title' }, kids));
    }

    /* ---------- Общий рендер ---------- */

    function render() {
      while (wrap.firstChild) wrap.removeChild(wrap.firstChild);
      focusTarget = null; feedbackTarget = null; stepHead = null;
      if (!state.started) {
        renderStart();
        applyFocus();
        return;
      }
      if (state.done && state.result) {
        renderDone();
        applyFocus();
        return;
      }
      var ds = frDataset(state);
      if (!ds) {
        var msg = 'Досье больше недоступно или пустое. Возьмите готовый учебный набор (given-default) или соберите записи в тренажёрах.';
        state = frFresh(state.level);
        notice = msg;
        renderStart();
        applyFocus();
        return;
      }
      var audit = frAudit(ds.entries);
      wrap.appendChild(renderHeader());
      wrap.appendChild(h('div', { class: ds.isOwn ? 'info-box' : 'warn-box' },
        ds.isOwn
          ? h('span', null, h('strong', null, 'Источник: ваше досье. '), 'Псевдоним: ' + ds.alias + '; записей: ' + ds.entries.length + '. Данные прочитаны из этого браузера через Q.getDossier() в момент выбора.')
          : h('span', null, h('strong', null, 'Готовый учебный набор ' + ds.setKey + ' (given-default). '), 'Это не ваши измерения и не ваша работа: запись в досье получит пометку given-default. Набор нужен, чтобы потренироваться в аудите и заключении.')));
      wrap.appendChild(frSourceDetails(ds, audit, state.step === 1));

      stepHead = h('h2', { id: 't16-fr-step-title', tabindex: '-1' }, FR_STEPS[state.step - 1].title);
      focusTarget = stepHead;
      var stepKids = [
        h('p', { class: 'eyebrow' }, 'Шаг ' + state.step + ' из 3 · ' + FR_STEPS[state.step - 1].short),
        stepHead
      ];
      var fb = flashBox(h, state.flash, 't16-fr-feedback');
      if (fb) { feedbackTarget = fb; stepKids.push(fb); }
      if (state.step === 1) {
        if (state.audit.solved) {
          stepKids.push(actionsRow([h('button', {
            type: 'button', class: 'btn primary',
            onclick: function () {
              state.step = 2; state.flash = null;
              log('open-step', true, 'Открыт шаг 2: вердикт');
              persist(); pendingFocus = 'stage'; render();
              api.setResult('Шаг 2 из 3: выберите итоговый вердикт по досье.', 'info');
            }
          }, 'Перейти к вердикту →')]));
        } else {
          stepKids.push(frAuditForm(audit, ds));
        }
      } else if (state.step === 2) {
        if (state.verdict.solved) {
          stepKids.push(actionsRow([h('button', {
            type: 'button', class: 'btn primary',
            onclick: function () {
              state.step = 3; state.flash = null;
              log('open-step', true, 'Открыт шаг 3: заключение');
              persist(); pendingFocus = 'stage'; render();
              api.setResult('Шаг 3 из 3: заполните заключение по структуре.', 'info');
            }
          }, 'Перейти к заключению →')]));
        } else {
          stepKids.push(frVerdictForm(audit, ds));
        }
      } else {
        stepKids.push(frConclusionForm(audit, ds));
      }
      wrap.appendChild(h('section', { class: 'panel t16-portion', 'aria-labelledby': 't16-fr-step-title' }, stepKids));
      applyFocus();
    }

    render();
  }

  /* =====================================================================
   *  Регистрация занятия
   * ===================================================================== */

  Q.registerLesson({
    id: 't16',
    number: 16,
    slug: 'exploitation-incidents-final',
    title: 'Эксплуатация, инциденты и итоговое заключение',
    summary: 'Дежурный и владелец сервиса — пошаговая симуляция инцидента v2.3 по 7 порциям: SLI, бюджет ошибок, сдерживание флагом при необратимой миграции, гипотеза по трассе, критерий восстановления, канарейка и отчёт об инциденте. Итоговое заключение по досье — аудит полноты своего досье или готового набора (given-default), вердикт release/limited/hold/fix и заключение по структуре.',
    minutes: 80,
    source: 'Занятие-16.md §6.1–6.2 (отдельная версия 16 + материалы объединённой пары); сверка 31.12.2026',
    trainers: [
      {
        id: 't16-on-call',
        kind: 'flagship',
        flagship: true,
        minutes: 13,
        title: 'Дежурный и владелец сервиса',
        goal: 'Пройти 7 порций инцидента v2.3 по одной, принимая решение до открытия следующей: выбрать SLI (рабочая ссылка за 3 с с проверкой файла, а не HTTP 200), посчитать бюджет ошибок и окно, сдержать ущерб флагом (в том числе при необратимой миграции), сформулировать гипотезу по трассе и логам, задать критерий восстановления, остановить расширение канарейки при 3,9% ошибок и собрать пятипольный отчёт об инциденте.',
        keywords: 'SLI, SLO 99,9%, бюджет ошибок, burn rate, инцидент, HTTP 200 ok:false, сдерживание, feature flag, полный откат, необратимая миграция, канарейка 10%, 3,9%, пул соединений, pool.wait, идемпотентность, дубли, критерий восстановления, blameless postmortem',
        context: [
          'Вы — дежурный инженер и владелец сервиса «Конспект». Операция публикации: POST /api/build → output/presentation.html; без сохранённого черновика сервер отвечает HTTP 200 с ok:false и файл не создаёт.',
          'SLO ≥ 99,9% допустимых запросов сборки за скользящие 30 суток; плановый объём 500 000 запросов → бюджет ошибок 500. К 09:00 18-го дня израсходовано 310, осталось 190.',
          'Канарейка v2.3 занимает 10% допустимых запросов, v2.2 — 90%. Регламент: доля 5xx у v2.3 за 2 часа ≥ 1,0% → прекратить новые запросы в v2.3 (флаг 10% → 0%).',
          'Окно инцидента 09:00–11:00: 6 000 допустимых запросов (утренний пик, ≈3 000/ч против средней 694/ч). Трасса T1: 2 104 мс = 80 + 1 970 (pool.wait 1 840 + write 130) + 54.',
          'Тренажёр — учебная модель на детерминированных данных §6.1; числа не являются живым замером продакшена. Канареечный срез — канон расширенного окна (отчёт 16, занятие 16; согласовано с занятием 14): 10% канарейка, v2.3 — 39 из 1 000 = 3,9%, v2.2 — 3 из 9 000 = 0,033% (SLI 99,97%), всего 42 из 10 000 = 0,42% (в 4,2 раза выше SLO 0,1%).'
        ],
        theory: [
          { title: 'SLI и контракт /api/build', text: 'HTTP 200 ≠ успех: без сохранённого черновика сервер отвечает 200 с ok:false и не создаёт файл. SLI = доля допустимых запросов сборки, завершившихся за ≤ 3,0 с с HTTP 200, ok:true и читаемым файлом output/presentation.html (slideCount ≥ 1). rejected без черновика исключается из знаменателя; потеря черновика из-за хранения — нет. result_opened — отдельный продуктовый сигнал.' },
          { title: 'Бюджет ошибок и burn rate', text: 'SLO 99,9% → допустимая доля плохих событий 0,1%. Бюджет = 0,1% × 500 000 = 500. Остаток = бюджет − израсходовано. Плохое событие SLI — ответ 5xx или успешный ответ медленнее 3,0 с. Burn rate = доля плохих событий / 0,1%: 4,0% → 40×, 0,433% → 4,33×, 0,037% → 0,37×.' },
          { title: 'Две базы месяца', text: '30 суток = 43 200 минут; среднемесячная длительность 730 ч = 43 800 минут (365/12 ≈ 30,4 сут). Не смешивайте: SLO в запросах не переводится в минуты. Для справки 99,9% в минутах доступности: 43,2 мин (30 сут) или 43,8 мин (730 ч).' },
          { title: 'Сдерживание: флаг или откат', text: 'Флаг переводит долю v2.3 10% → 0% за ≤ 2 мин и не трогает БД. Полный откат возвращает старый код; при необратимой миграции он означал бы восстановление БД из снимка (≈45 мин, потеря 2 ч записей ≈ 800 плохих). «Не откатывать миграцию» ≠ «не ограничивать ущерб».' },
          { title: 'Гипотеза, восстановление, канарейка', text: 'Трасса T1: 80 + 1 970 (pool.wait 1 840 + write 130) + 54 = 2 104 мс; CPU 35%, пул 20/20, 48 ждут — узкое место не CPU. Критерий восстановления: два последовательных 10-минутных окна с SLI ≥ 99,9% на сопоставимом потоке, p95 ≤ 1,0 с, pool.wait p95 < 100 мс, ноль новых дублей, контрольный файл читается, очередь 0. Канарейка: доля ошибок v2.3 ≥ 1,0% → расширение не увеличивают; при подтверждённом превышении новые запросы v2.3 переводят на 0% флагом.' },
          { title: 'Отчёт об инциденте', text: 'Пять полей: что случилось, влияние, причина (гипотеза отделена от доказанного), действия (владелец, срок, способ проверки), ограничения. Blameless: разбираем систему и данные, а не обвиняем людей.' }
        ],
        hints: [
          'Шаг 1: SLI — это рабочий результат за 3,0 с с проверкой файла, а не HTTP 200 и не одно поле ok.',
          'Шаг 2: 0,1% от 500 000; плохие = 5xx + успешные медленнее 3 с; долю 5xx у v2.3 считайте от запросов v2.3, а не всего сервиса; burn rate = доля плохих / 0,1%.',
          'Шаг 3: регламент требует 0% для v2.3; флаг не откатывает миграцию и не трогает данные, а полный откат при необратимой миграции стоил бы ≈45 мин и ≈800 плохих.',
          'Шаг 4: 1 970 мс — это pool.wait 1 840 мс + write 130 мс; CPU 35%; повтор объясняет 5 из 7 дублей, а не все 7.',
          'Шаг 5: два последовательных 10-минутных окна, p95 ≤ 1,0 с, pool.wait p95 < 100 мс, ноль новых дублей; 7 старых дублей не исчезнут и восстановлению не мешают.',
          'Шаг 6: 39 из 1 000 = 3,9% ≥ 1,0%, у v2.2 — 3 из 9 000 = 0,033%, всего 42 из 10 000 = 0,42% (в 4,2 раза выше SLO 0,1%, burn rate 4,2×); выборка 1 000 > 299 → превышение подтверждено, новые запросы v2.3 на 0% флагом; данных о повреждении нет.'
        ],
        source: 'Занятие-16.md §3.7, §6.1; Занятие-14.md §6.1 (канарейка 10%, 3,9%); сверка 31.12.2026',
        modelNote: 'Учебная модель инцидента v2.3 на детерминированных данных §6.1: окно 09:00–11:00 — 6 000 запросов (v2.3 — 600: 22 ответа 5xx и 2 медленных успеха, SLI 96,0%, 5xx 3,67%; v2.2 — 5 400: 2 плохих; итого 26 плохих, SLI 99,567%, остаток бюджета 190 → 164, burn rate v2.3 40×). Трасса T1 проверена по §6.1: всего 2 104 мс = 80 + 1 970 + 54, внутри записи pool.wait 1 840 + write 130, тайм-аут 2 000 мс (не 2 000 и не 2 100 мс). Канарейка — канон расширенного окна (отчёт 16, занятие 16; согласовано с занятием 14): 10% трафика, 10 000 запросов, на v2.3 — 1 000 попыток и 39 ошибок (3,9%), на v2.2 — 3 ошибки из 9 000 (0,033%, SLI 99,97%), всего 42 из 10 000 = 0,42% (доля сервиса выше SLO 0,1% в 4,2 раза, burn rate 4,2×), расширение остановлено, новые запросы v2.3 переведены на 0% флагом. Для окна инцидента в отчёте 16 другие числа (SLI 96,0%, 5xx 3,67%) — это отдельное окно, доли не усредняются. Симуляция не является живым замером продакшена.',
        mount: mountOnCall
      },
      {
        id: 't16-final-report',
        kind: 'short',
        short: true,
        minutes: 6,
        title: 'Итоговое заключение по досье',
        goal: 'Провести аудит полноты своего досье (Q.getDossier) или готового учебного набора (given-default): посчитать собственные подтверждённые записи, given-default и короткие ограничения, выбрать вердикт release/limited/hold/fix и заполнить заключение по структуре со ссылками на entry.id; свободный текст сверить с рубрикой.',
        keywords: 'итоговое заключение, досье качества, аудит полноты, ограничение вывода, given-default, entry.id, вердикт, release, limited, hold, fix, условия допуска, что не проверено, рубрика',
        context: [
          'Досье качества — накопительный файл записей: каждая отвечает, что проверяли, при каких условиях, что увидели и чего вывод не доказывает.',
          'Собственная подтверждённая запись для итога: provenance не given-default (own или imported), статус «пройдено», ограничение непустое и не короче 8 символов.',
          'Семь ключевых тем: требования; код, мутации и автотесты; безопасность; производительность; выпуск и CI/CD; доступность; ИИ-функции.',
          'Вердикты: release — выпускать; limited — выпускать с ограничениями; hold — удержать до сбора доказательств; fix — исправить проваленное.',
          'Готовый учебный набор помечается given-default и не считается вашей работой; пустое досье не выдаётся за набор данных.'
        ],
        theory: [
          { title: 'Как проверяется полнота', text: 'Считайте только собственные записи (provenance не given-default) со статусом passed и ограничением ≥ 8 символов. Тема закрыта, если есть хотя бы одна такая запись. Given-default — готовый пакет, он не подтверждает вашу работу; пустое или короткое ограничение не проходит правило досье.' },
          { title: 'Вердикт по учебному набору', text: 'Набор A (базовый): основные темы закрыты собственными записями, проваленных нет, но безопасность и ИИ не проверялись, а у записей L13 и L16 есть ограничения → limited. Набор B (усложнённый): собственных подтверждённых записей мало (L08-001, L10-001, L14-001), четыре темы не закрыты, L11-001 с пустым ограничением, L11-002 — given-default → hold.' },
          { title: 'Вердикт по своему досье', text: 'Правила согласованности: есть проваленные проверки → fix или hold; все 7 тем закрыты без незавершённых собственных проверок → release; нет проваленных, но есть пробелы и достаточно собственных подтверждённых записей (≥ 3 в базовом, ≥ 4 в усложнённом, включая код и тесты, а также выпуск/CI-CD) → limited или hold; иначе hold.' },
          { title: 'Структура заключения', text: 'Что проверяли (темы) → главные свидетельства со ссылками на entry.id → что не проверено → условия допуска → решение. Текст 1–2 страницы: факты с числами, гипотезы отделены от доказанного, ограничения названы явно, тон безличный. Смысл текста машина не оценивает по ключевым словам — только рубрика и чек-лист.' }
        ],
        hints: [
          'Аудит: выпишите по таблице все записи, затем отметьте собственные (не given-default), со статусом «пройдено» и ограничением не короче 8 символов — только они закрывают темы.',
          'Given-default — готовый пакет, а не ваши измерения; пустое или короткое ограничение (< 8 символов) не проходит правило досье.',
          'Вердикт следует из свидетельств: limited — основные проверки пройдены, но есть пробелы; hold — доказательств недостаточно; fix — есть проваленное; release — все 7 тем закрыты без пробелов и провалов.',
          'Главные свидетельства — все собственные подтверждённые записи; «что не проверено» — темы без них; условия допуска закрывают пробелы и ограничения, без лишних пунктов.',
          'Текст заключения сверьте с рубрикой: свидетельства со ссылками, пробелы, конкретные условия, отсутствие заявлений сверх доказанного.'
        ],
        source: 'Занятие-16.md §5.1–5.2, §6 (структура итогового заключения и критерии); сверка 31.12.2026',
        modelNote: 'Учебная модель: для готовых наборов A и B вердикт задан ключом (limited / hold), для вашего досье вердикт проверяется детерминированными правилами согласованности; ссылки, полнота полей и аудит проверяются машиной, свободный текст — только по рубрике и чек-листу, без анализа ключевых слов. Готовый набор помечается given-default; итоговая запись в досье отражает ограниченную выборку свидетельств.',
        mount: mountFinal
      }
    ]
  });
})();
