/* Единый формат досье качества (quality-dossier/1.0).
 * Работает и в браузере (window.QDossier), и в Node.js (require).
 * Никаких зависимостей и сетевых вызовов. */
(function (root, factory) {
  if (typeof module === 'object' && module.exports) module.exports = factory();
  else root.QDossier = factory();
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var SCHEMA = 'quality-dossier/1.0';
  var COURSE = 'quality-of-software';
  var MAX_ENTRIES = 500;

  var ENTRY_TYPES = [
    'quality_assessment', 'process', 'requirement', 'finding', 'architecture',
    'test_idea', 'test_run', 'security', 'performance', 'accessibility',
    'release_decision', 'ai_eval', 'incident', 'final'
  ];
  var STATUSES = ['planned', 'passed', 'failed', 'inconclusive', 'not_run'];
  var DECISIONS = ['release', 'limited', 'hold', 'fix', 'no_decision'];
  var PROVENANCES = ['own', 'given-default', 'imported'];
  var MIN_LIMITATION = 8;

  var TYPE_LABELS = {
    quality_assessment: 'Оценка качества', process: 'Процесс и поток',
    requirement: 'Требование', finding: 'Находка', architecture: 'Архитектура',
    test_idea: 'Проверка (план)', test_run: 'Прогон проверки',
    security: 'Безопасность', performance: 'Производительность',
    accessibility: 'Доступность', release_decision: 'Решение о выпуске',
    ai_eval: 'Оценка ИИ', incident: 'Инцидент', final: 'Итог'
  };
  var STATUS_LABELS = {
    planned: 'запланировано', passed: 'пройдено', failed: 'провалено',
    inconclusive: 'недостаточно данных', not_run: 'не запускалось'
  };
  var DECISION_LABELS = {
    release: 'выпускать', limited: 'выпускать с ограничениями',
    hold: 'удержать', fix: 'исправить', no_decision: 'решение не принято'
  };
  var PROVENANCE_LABELS = {
    own: 'собственная работа', 'given-default': 'готовый пакет (не собственный прогон)',
    imported: 'импортировано'
  };

  function isObject(value) {
    return value !== null && typeof value === 'object' && !Array.isArray(value);
  }
  function isNonEmptyString(value, min) {
    return typeof value === 'string' && value.trim().length >= (min || 1);
  }
  function isIsoDate(value) {
    return typeof value === 'string' && value.trim().length > 0 && !Number.isNaN(Date.parse(value));
  }
  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }
  function pad3(n) { return String(n).padStart(3, '0'); }

  function emptyDossier(alias) {
    return {
      schema: SCHEMA,
      course: COURSE,
      product: {
        id: 'konspekt-app',
        name: 'Конспект → HTML-презентация',
        version: 'commit d0c0212 (ветка al.volkov/opah)',
        environment: 'local-server | github-pages | offline-file'
      },
      owner: { alias: isNonEmptyString(alias) ? alias.trim() : 'student' },
      updatedAt: new Date().toISOString(),
      entries: [],
      attempts: []
    };
  }

  function validateEntry(entry, index) {
    var errors = [];
    var at = typeof index === 'number' ? 'entries[' + index + ']: ' : '';
    if (!isObject(entry)) return [at + 'запись должна быть объектом'];
    if (!isNonEmptyString(entry.id)) errors.push(at + 'пустой id');
    if (!Number.isInteger(entry.lesson) || entry.lesson < 1 || entry.lesson > 16) {
      errors.push(at + 'lesson должен быть целым числом от 1 до 16');
    }
    if (!isIsoDate(entry.createdAt)) errors.push(at + 'createdAt должен быть датой ISO');
    if (ENTRY_TYPES.indexOf(entry.type) === -1) errors.push(at + 'неизвестный type');
    if (!isNonEmptyString(entry.method)) errors.push(at + 'пустой method');
    if (!isObject(entry.requirementOrRisk) || !isNonEmptyString(entry.requirementOrRisk.text)) {
      errors.push(at + 'requirementOrRisk.text не заполнен');
    } else if (entry.requirementOrRisk.refs !== undefined &&
               (!Array.isArray(entry.requirementOrRisk.refs) ||
                entry.requirementOrRisk.refs.some(function (r) { return typeof r !== 'string'; }))) {
      errors.push(at + 'requirementOrRisk.refs должен быть массивом строк');
    }
    if (!isNonEmptyString(entry.expected)) errors.push(at + 'expected не заполнен');
    if (!isNonEmptyString(entry.observed)) errors.push(at + 'observed не заполнен');
    if (!isObject(entry.conditions) || !isNonEmptyString(entry.conditions.version)) {
      errors.push(at + 'conditions.version не заполнена');
    }
    if (!isObject(entry.conditions) || !isNonEmptyString(entry.conditions.env)) {
      errors.push(at + 'conditions.env не заполнена');
    }
    if (STATUSES.indexOf(entry.status) === -1) errors.push(at + 'неизвестный status');
    if (!isNonEmptyString(entry.limitation)) {
      errors.push(at + 'limitation обязателен: чем этот вывод не подтверждён');
    } else if (entry.limitation.trim().length < MIN_LIMITATION) {
      errors.push(at + 'limitation слишком короткий (нужно не меньше ' + MIN_LIMITATION + ' символов)');
    }
    if (DECISIONS.indexOf(entry.decision) === -1) errors.push(at + 'неизвестный decision');
    if (!Array.isArray(entry.evidenceRefs) || entry.evidenceRefs.length === 0) {
      errors.push(at + 'нужна хотя бы одна ссылка evidenceRefs');
    } else {
      entry.evidenceRefs.forEach(function (ref, i) {
        if (!isObject(ref) || !isNonEmptyString(ref.kind) || !isNonEmptyString(ref.ref)) {
          errors.push(at + 'evidenceRefs[' + i + '] должен содержать kind и ref');
        }
      });
    }
    if (entry.links !== undefined &&
        (!Array.isArray(entry.links) || entry.links.some(function (l) { return typeof l !== 'string'; }))) {
      errors.push(at + 'links должен быть массивом строк');
    }
    if (PROVENANCES.indexOf(entry.provenance) === -1) errors.push(at + 'неизвестный provenance');
    if ((entry.type === 'release_decision' || entry.type === 'final') &&
        (!Array.isArray(entry.evidenceRefs) || entry.evidenceRefs.length === 0)) {
      errors.push(at + 'решение или итог требуют ссылок на основания');
    }
    if (entry.status === 'passed' && entry.provenance !== 'given-default' &&
        !isNonEmptyString(entry.conditions && entry.conditions.version)) {
      errors.push(at + 'passed без версии продукта запрещён');
    }
    return errors;
  }

  function validateDossier(dossier) {
    var errors = [];
    if (!isObject(dossier)) return { ok: false, errors: ['Досье должно быть JSON-объектом'] };
    if (dossier.schema !== SCHEMA) errors.push('schema должен быть "' + SCHEMA + '"');
    if (dossier.course !== COURSE) errors.push('course должен быть "' + COURSE + '"');
    if (!isObject(dossier.product)) errors.push('product должен быть объектом');
    else {
      if (!isNonEmptyString(dossier.product.id)) errors.push('product.id не заполнен');
      if (!isNonEmptyString(dossier.product.name)) errors.push('product.name не заполнен');
      if (!isNonEmptyString(dossier.product.version)) errors.push('product.version не заполнена');
      if (!isNonEmptyString(dossier.product.environment)) errors.push('product.environment не заполнено');
    }
    if (!isObject(dossier.owner) || !isNonEmptyString(dossier.owner.alias)) {
      errors.push('owner.alias не заполнен');
    } else if (dossier.owner.alias.trim().length > 80) {
      errors.push('owner.alias длиннее 80 символов');
    }
    if (!isIsoDate(dossier.updatedAt)) errors.push('updatedAt должен быть датой ISO');
    if (!Array.isArray(dossier.entries)) errors.push('entries должен быть массивом');
    else {
      if (dossier.entries.length > MAX_ENTRIES) errors.push('слишком много записей (максимум ' + MAX_ENTRIES + ')');
      var seen = Object.create(null);
      dossier.entries.forEach(function (entry, i) {
        validateEntry(entry, i).forEach(function (e) { errors.push(e); });
        if (isObject(entry) && typeof entry.id === 'string') {
          if (seen[entry.id]) errors.push('entries[' + i + ']: повторяется id ' + entry.id);
          seen[entry.id] = true;
        }
      });
    }
    if (dossier.attempts !== undefined && !Array.isArray(dossier.attempts)) {
      errors.push('attempts должен быть массивом, если присутствует');
    }
    return { ok: errors.length === 0, errors: errors };
  }

  function nextEntryId(dossier, lesson) {
    var prefix = 'L' + String(lesson).padStart(2, '0') + '-';
    var max = 0;
    ((dossier && dossier.entries) || []).forEach(function (entry) {
      if (typeof entry.id === 'string' && entry.id.indexOf(prefix) === 0) {
        var n = Number(entry.id.slice(prefix.length));
        if (Number.isInteger(n) && n > max) max = n;
      }
    });
    return prefix + pad3(max + 1);
  }

  /* Добавляет запись, не меняя исходный объект. ctx: { now, attemptId, trainerId }. */
  function addEntry(dossier, partial, ctx) {
    var base = isObject(dossier) ? clone(dossier) : emptyDossier();
    if (!Array.isArray(base.entries)) base.entries = [];
    if (!Array.isArray(base.attempts)) base.attempts = [];
    ctx = ctx || {};
    var now = ctx.now || new Date().toISOString();
    var entry = clone(partial || {});
    entry.lesson = entry.lesson !== undefined ? entry.lesson : 1;
    if (!isNonEmptyString(entry.id)) entry.id = nextEntryId(base, entry.lesson);
    if (!isIsoDate(entry.createdAt)) entry.createdAt = now;
    if (!isObject(entry.requirementOrRisk)) entry.requirementOrRisk = { text: '', refs: [] };
    if (!Array.isArray(entry.requirementOrRisk.refs)) entry.requirementOrRisk.refs = [];
    if (!isNonEmptyString(entry.provenance)) entry.provenance = 'own';
    if (!isObject(entry.conditions)) entry.conditions = {};
    if (!Array.isArray(entry.evidenceRefs) || entry.evidenceRefs.length === 0) {
      entry.evidenceRefs = [{
        kind: 'trainer-run',
        ref: ctx.attemptId || ('attempt-' + Date.now())
      }];
    }
    if (ctx.trainerId && !entry.trainerId) entry.trainerId = ctx.trainerId;
    if (entry.links === undefined) entry.links = [];
    var errors = validateEntry(entry);
    if (errors.length) return { ok: false, errors: errors, dossier: dossier };
    if (base.entries.some(function (e) { return e.id === entry.id; })) {
      return { ok: false, errors: ['Запись с id ' + entry.id + ' уже есть в досье'], dossier: dossier };
    }
    base.entries.push(entry);
    base.updatedAt = now;
    return { ok: true, dossier: base, entry: entry };
  }

  /* Объединяет досье без дублей по id. Конфликтующие записи по умолчанию
   * сохраняют версию из текущего досье; preferIncoming=true заменяет её. */
  function mergeDossiers(current, incoming, options) {
    var opts = options || {};
    var checked = validateDossier(incoming);
    if (!checked.ok) return { ok: false, errors: checked.errors };
    var base = isObject(current) ? clone(current) : emptyDossier();
    if (!isObject(base.owner)) base.owner = { alias: 'student' };
    if (!Array.isArray(base.entries)) base.entries = [];
    if (!Array.isArray(base.attempts)) base.attempts = [];
    var byId = Object.create(null);
    base.entries.forEach(function (entry) { byId[entry.id] = entry; });
    var added = [];
    var updated = [];
    var skipped = [];
    var conflicts = [];
    incoming.entries.forEach(function (entry) {
      var existing = byId[entry.id];
      if (!existing) {
        var copy = clone(entry);
        copy.provenance = 'imported';
        base.entries.push(copy);
        byId[copy.id] = copy;
        added.push(copy.id);
      } else if (JSON.stringify(existing) === JSON.stringify(entry)) {
        skipped.push(entry.id);
      } else if (opts.preferIncoming) {
        var index = base.entries.indexOf(existing);
        base.entries[index] = clone(entry);
        byId[entry.id] = base.entries[index];
        updated.push(entry.id);
      } else {
        conflicts.push(entry.id);
        skipped.push(entry.id);
      }
    });
    (incoming.attempts || []).forEach(function (attempt) {
      if (!isObject(attempt)) return;
      var exists = base.attempts.some(function (a) {
        return isObject(a) && attempt.id && a.id === attempt.id;
      });
      if (!exists && base.attempts.length < 500) base.attempts.push(clone(attempt));
    });
    base.updatedAt = opts.now || new Date().toISOString();
    return {
      ok: true, dossier: base, added: added, updated: updated,
      skipped: skipped, conflicts: conflicts
    };
  }

  function cell(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/\|/g, '\\|')
      .replace(/\r?\n/g, ' ');
  }

  function toMarkdown(dossier) {
    var lines = [];
    lines.push('# Досье качества — ' + (dossier.owner && dossier.owner.alias ? dossier.owner.alias : 'student'));
    lines.push('');
    lines.push('- Схема: `' + dossier.schema + '`');
    lines.push('- Продукт: ' + (dossier.product ? dossier.product.name : '') +
      ' (`' + (dossier.product ? dossier.product.id : '') + '`, ' +
      (dossier.product ? dossier.product.version : '') + ', ' +
      (dossier.product ? dossier.product.environment : '') + ')');
    lines.push('- Обновлено: ' + dossier.updatedAt);
    lines.push('- Записей: ' + dossier.entries.length + '; попыток в тренажёрах: ' + ((dossier.attempts || []).length));
    lines.push('');
    lines.push('| ID | Занятие | Тип | Требование или риск | Метод | Ожидание | Наблюдение | Версия и условия | Статус | Ограничение вывода | Решение | Происхождение |');
    lines.push('|---|---:|---|---|---|---|---|---|---|---|---|---|');
    dossier.entries.forEach(function (e) {
      lines.push('| ' + [
        cell(e.id), cell(e.lesson), cell(TYPE_LABELS[e.type] || e.type),
        cell(e.requirementOrRisk.text + ((e.requirementOrRisk.refs || []).length ? ' [' + e.requirementOrRisk.refs.join(', ') + ']' : '')),
        cell(e.method), cell(e.expected), cell(e.observed),
        cell(e.conditions.version + '; ' + e.conditions.env),
        cell(STATUS_LABELS[e.status] || e.status), cell(e.limitation),
        cell(DECISION_LABELS[e.decision] || e.decision),
        cell(PROVENANCE_LABELS[e.provenance] || e.provenance)
      ].join(' | ') + ' |');
    });
    var given = dossier.entries.filter(function (e) { return e.provenance === 'given-default'; });
    if (given.length) {
      lines.push('');
      lines.push('> Внимание: записи ' + given.map(function (e) { return e.id; }).join(', ') +
        ' получены из готового пакета, а не из собственных прогонов студента. Их нельзя выдавать за собственные измерения.');
    }
    lines.push('');
    lines.push('## Ссылки на свидетельства');
    dossier.entries.forEach(function (e) {
      var refs = (e.evidenceRefs || []).map(function (r) { return r.kind + ':' + r.ref; }).join(', ');
      lines.push('- ' + e.id + ': ' + (refs || '—'));
    });
    return lines.join('\n') + '\n';
  }

  function summary(dossier) {
    var entries = (dossier && dossier.entries) || [];
    var byStatus = {};
    STATUSES.forEach(function (s) { byStatus[s] = 0; });
    var byLesson = {};
    var own = 0;
    var givenDefault = 0;
    entries.forEach(function (e) {
      if (byStatus[e.status] !== undefined) byStatus[e.status] += 1;
      var lesson = String(e.lesson);
      if (!byLesson[lesson]) byLesson[lesson] = { total: 0, own: 0, passed: 0, failed: 0, planned: 0, other: 0 };
      byLesson[lesson].total += 1;
      if (e.provenance === 'own') { own += 1; byLesson[lesson].own += 1; }
      if (e.provenance === 'given-default') givenDefault += 1;
      if (e.status === 'passed') byLesson[lesson].passed += 1;
      else if (e.status === 'failed') byLesson[lesson].failed += 1;
      else if (e.status === 'planned' || e.status === 'not_run') byLesson[lesson].planned += 1;
      else byLesson[lesson].other += 1;
    });
    return {
      total: entries.length,
      own: own,
      givenDefault: givenDefault,
      byStatus: byStatus,
      byLesson: byLesson,
      lessonsCovered: Object.keys(byLesson).filter(function (k) { return byLesson[k].own > 0; }).length,
      attempts: ((dossier && dossier.attempts) || []).length
    };
  }

  return {
    SCHEMA: SCHEMA,
    COURSE: COURSE,
    ENTRY_TYPES: ENTRY_TYPES,
    STATUSES: STATUSES,
    DECISIONS: DECISIONS,
    PROVENANCES: PROVENANCES,
    TYPE_LABELS: TYPE_LABELS,
    STATUS_LABELS: STATUS_LABELS,
    DECISION_LABELS: DECISION_LABELS,
    PROVENANCE_LABELS: PROVENANCE_LABELS,
    MIN_LIMITATION: MIN_LIMITATION,
    emptyDossier: emptyDossier,
    validateEntry: validateEntry,
    validateDossier: validateDossier,
    nextEntryId: nextEntryId,
    addEntry: addEntry,
    mergeDossiers: mergeDossiers,
    toMarkdown: toMarkdown,
    summary: summary
  };
});
