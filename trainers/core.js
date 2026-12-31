/* Ядро тренажёров курса «Оценка качества ПО».
 * Классический скрипт без сборки и внешних зависимостей: работает по HTTP
 * в konspekt-app и GitHub Pages, а также по file:// при копировании папки. */
(function () {
  'use strict';

  var QD = window.QDossier;
  if (!QD) {
    document.addEventListener('DOMContentLoaded', function () {
      document.getElementById('app').textContent =
        'Не загружен dossier-core.js. Проверьте целостность папки trainers.';
    });
    return;
  }

  var Q = window.Q;
  if (!Q || typeof Q.registerLesson !== 'function') Q = window.Q = {};

  var LS = {
    dossier: 'qc:dossier:v1',
    progress: 'qc:progress:v1',
    trainerPrefix: 'qc:state:'
  };
  var STORAGE_WORKING = true;
  var storageWarned = false;
  var serverSync = false;
  var apiBase = typeof window.KONSPEKT_API_BASE === 'string' ? window.KONSPEKT_API_BASE : null;

  /* ---------- Безопасное хранилище ---------- */

  function clone(value) {
    if (value === undefined) return undefined;
    return JSON.parse(JSON.stringify(value));
  }

  function storeGet(key, fallback) {
    try {
      var raw = window.localStorage.getItem(key);
      if (raw === null) return clone(fallback);
      return JSON.parse(raw);
    } catch (err) {
      if (!storageWarned) {
        storageWarned = true;
        STORAGE_WORKING = false;
        showStorageBanner('Автосохранение в браузере недоступно (' + (err && err.name ? err.name : 'ошибка') +
          '). Тренажёры работают, но прогресс и досье нужно скачивать файлом.');
      }
      return clone(fallback);
    }
  }

  function storeSet(key, value) {
    try {
      window.localStorage.setItem(key, JSON.stringify(value));
      return true;
    } catch (err) {
      STORAGE_WORKING = false;
      showStorageBanner('Не удалось сохранить данные в браузере (' + (err && err.name ? err.name : 'ошибка') +
        '). Скачайте досье файлом, чтобы не потерять работу.');
      return false;
    }
  }

  function storeRemove(key) {
    try { window.localStorage.removeItem(key); } catch (err) { /* хранилище недоступно */ }
  }

  function showStorageBanner(message) {
    var banner = document.getElementById('storage-banner');
    if (!banner) return;
    banner.textContent = message;
    banner.hidden = false;
  }

  /* ---------- DOM-помощники ---------- */

  function esc(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;').replace(/'/g, '&#39;');
  }

  function appendChildren(parent, children) {
    for (var i = 0; i < children.length; i++) {
      var child = children[i];
      if (child === null || child === undefined || child === false || child === true) continue;
      if (Array.isArray(child)) { appendChildren(parent, child); continue; }
      if (child instanceof Node) { parent.appendChild(child); continue; }
      parent.appendChild(document.createTextNode(String(child)));
    }
  }

  function h(tag, attrs) {
    var el = document.createElement(tag);
    var start = 1;
    if (attrs && typeof attrs === 'object' && !(attrs instanceof Node) && !Array.isArray(attrs)) {
      start = 2;
      Object.keys(attrs).forEach(function (key) {
        var value = attrs[key];
        if (value === undefined || value === null || value === false) return;
        if (key === 'class' || key === 'className') { el.className = value; return; }
        if (key === 'text') { el.textContent = value; return; }
        if (key === 'html') { el.innerHTML = value; return; }
        if (key === 'dataset') {
          Object.keys(value).forEach(function (k) { el.dataset[k] = value[k]; });
          return;
        }
        if (key === 'style' && typeof value === 'object') {
          Object.keys(value).forEach(function (k) { el.style[k] = value[k]; });
          return;
        }
        if (key.indexOf('on') === 0 && typeof value === 'function') {
          el.addEventListener(key.slice(2).toLowerCase(), value);
          return;
        }
        if (key === 'for') { el.htmlFor = value; return; }
        if (key === 'value' || key === 'checked' || key === 'disabled' || key === 'hidden' ||
            key === 'selected' || key === 'open' || key === 'readOnly' || key === 'multiple' ||
            key === 'required' || key === 'tabIndex') {
          el[key] = value;
          return;
        }
        el.setAttribute(key, value === true ? '' : String(value));
      });
    }
    appendChildren(el, Array.prototype.slice.call(arguments, start));
    return el;
  }

  function clear(node) {
    while (node && node.firstChild) node.removeChild(node.firstChild);
  }

  function safeName(value) {
    return String(value || 'student').trim().replace(/[^\w.-]+/g, '_').replace(/^_+|_+$/g, '') || 'student';
  }

  function download(filename, text, mime) {
    var blob = new Blob([text], { type: (mime || 'application/json') + ';charset=utf-8' });
    var url = URL.createObjectURL(blob);
    var a = h('a', { href: url, download: filename, style: { display: 'none' } });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () {
      try { document.body.removeChild(a); } catch (err) { /* уже удалена */ }
      URL.revokeObjectURL(url);
    }, 500);
  }

  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(function () { return true; }, function () {
        return legacyCopy(text);
      });
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    var ta = h('textarea', { value: text, style: { position: 'fixed', left: '-9999px', top: '0' } });
    document.body.appendChild(ta);
    ta.select();
    var ok = false;
    try { ok = document.execCommand('copy'); } catch (err) { ok = false; }
    document.body.removeChild(ta);
    return ok;
  }

  function formatDate(iso) {
    var d = new Date(iso);
    if (Number.isNaN(d.getTime())) return String(iso || '');
    try {
      return d.toLocaleString('ru-RU', { day: '2-digit', month: '2-digit', hour: '2-digit', minute: '2-digit' });
    } catch (err) { return iso; }
  }

  function plural(n, one, few, many) {
    var n10 = n % 10;
    var n100 = n % 100;
    if (n10 === 1 && n100 !== 11) return one;
    if (n10 >= 2 && n10 <= 4 && (n100 < 10 || n100 >= 20)) return few;
    return many;
  }

  /* ---------- Фоновое исполнение (Blob Web Worker) ---------- */

  function runWorker(source, message, timeoutMs) {
    return new Promise(function (resolve, reject) {
      if (typeof Worker === 'undefined' || typeof Blob === 'undefined') {
        reject(new Error('Web Worker недоступен в этом браузере.'));
        return;
      }
      var url = null;
      var worker = null;
      var settled = false;
      var timer = null;
      function finish(err, data) {
        if (settled) return;
        settled = true;
        if (timer) clearTimeout(timer);
        try { if (worker) worker.terminate(); } catch (ignore) { /* уже завершён */ }
        try { if (url) URL.revokeObjectURL(url); } catch (ignore) { /* уже отозван */ }
        if (err) reject(err); else resolve(data);
      }
      try {
        url = URL.createObjectURL(new Blob([source], { type: 'text/javascript' }));
        worker = new Worker(url);
        timer = setTimeout(function () {
          finish(new Error('Превышен лимит времени ' + (timeoutMs || 1500) +
            ' мс: возможен бесконечный цикл. Прогон остановлен.'));
        }, timeoutMs || 1500);
        worker.onmessage = function (event) { finish(null, event.data); };
        worker.onerror = function (event) {
          finish(new Error(event && event.message ? event.message : 'Ошибка в фоновом исполнителе.'));
        };
        worker.postMessage(message);
      } catch (err) {
        finish(err);
      }
    });
  }

  /* ---------- Регистрация занятий и тренажёров ---------- */

  Q.lessons = Q.lessons || [];
  Q.trainers = Q.trainers || {};

  Q.registerLesson = function (definition) {
    if (!definition || !definition.id) throw new Error('registerLesson: нужен id занятия');
    var lesson = clone(Object.assign({}, definition, { trainers: undefined }));
    lesson.trainers = [];
    lessonNumber: {
      if (!Number.isInteger(definition.number)) throw new Error('registerLesson: number должен быть целым');
    }
    lesson.number = definition.number;
    (definition.trainers || []).forEach(function (trainer) {
      if (!trainer || !trainer.id) throw new Error('Тренажёр без id в занятии ' + definition.id);
      if (Q.trainers[trainer.id]) throw new Error('Повторяется id тренажёра: ' + trainer.id);
      if (typeof trainer.mount !== 'function') throw new Error('Тренажёр ' + trainer.id + ' без mount()');
      var registered = Object.assign({}, trainer, {
        lessonId: lesson.id,
        lessonNumber: lesson.number,
        lessonTitle: lesson.title
      });
      Q.trainers[trainer.id] = registered;
      lesson.trainers.push(registered);
    });
    Q.lessons.push(lesson);
    Q.lessons.sort(function (a, b) { return a.number - b.number; });
    return lesson;
  };

  Q.esc = esc;
  Q.h = h;
  Q.runWorker = runWorker;
  Q.download = download;
  Q.copyText = copyText;

  /* ---------- Состояние приложения ---------- */

  var dossier = null;
  var progress = { completed: {}, attempts: [] };
  var currentCleanup = null;
  var currentTimer = null;
  var trainerSession = null;
  var completionState = null;
  var lastImportReport = '';
  var teacherFiles = [];
  var teacherErrors = [];
  var teacherSeen = Object.create(null);

  function loadState() {
    var saved = storeGet(LS.dossier, null);
    if (saved) {
      var check = QD.validateDossier(saved);
      if (check.ok) {
        dossier = saved;
        if (!Array.isArray(dossier.attempts)) dossier.attempts = [];
      } else {
        storeSet(LS.dossier + '.corrupted-backup', saved);
        dossier = QD.emptyDossier('student');
        showStorageBanner('Сохранённое досье повреждено и не перезаписано. Создано новое; резервная копия сохранена в браузере.');
      }
    } else {
      dossier = QD.emptyDossier('student');
    }
    var savedProgress = storeGet(LS.progress, null);
    if (savedProgress && typeof savedProgress === 'object' && !Array.isArray(savedProgress)) {
      progress = {
        completed: savedProgress.completed && typeof savedProgress.completed === 'object' ? savedProgress.completed : {},
        attempts: Array.isArray(savedProgress.attempts) ? savedProgress.attempts : []
      };
    }
    if (!Array.isArray(dossier.attempts)) dossier.attempts = [];
    if (!STORAGE_WORKING) {
      showStorageBanner('Автосохранение в браузере недоступно. Работайте в тренажёрах и скачивайте досье файлом.');
    }
  }

  function saveDossier() {
    dossier.updatedAt = new Date().toISOString();
    var saved = storeSet(LS.dossier, dossier);
    if (apiBase) syncSaveDossier();
    return saved;
  }

  function saveProgress() {
    return storeSet(LS.progress, progress);
  }

  function syncSaveDossier() {
    if (!apiBase || typeof fetch !== 'function') return;
    serverSync = true;
    fetch(apiBase + 'dossier', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(dossier)
    }).then(function (res) { return res.json().catch(function () { return null; }); })
      .then(function (data) {
        if (!data || !data.ok) {
          showStorageBanner('Досье сохранено в браузере, но не на локальном сервере' +
            (data && data.error ? ': ' + data.error : '.') + ' Скачайте JSON-файл досье.');
        }
      })
      .catch(function () {
        showStorageBanner('Локальный сервер недоступен: досье сохранено только в этом браузере. Скачайте JSON-файл.');
      });
  }

  function syncLoadDossier() {
    if (!apiBase || typeof fetch !== 'function') return;
    serverSync = true;
    fetch(apiBase + 'dossier', { cache: 'no-store' })
      .then(function (res) { return res.json(); })
      .then(function (data) {
        if (!data) return;
        if (data.status === 'ok' && data.dossier) {
          var serverHas = data.dossier.entries.length > 0 || (data.dossier.attempts || []).length > 0;
          var localHas = dossier.entries.length > 0 || (dossier.attempts || []).length > 0;
          if (serverHas && !localHas && QD.validateDossier(data.dossier).ok) {
            dossier = data.dossier;
            if (!Array.isArray(dossier.attempts)) dossier.attempts = [];
            storeSet(LS.dossier, dossier);
            renderCurrentRoute(false);
          } else if (localHas && !serverHas) {
            syncSaveDossier();
          }
        } else if (data.status === 'corrupted') {
          showStorageBanner('Файл data/quality-dossier.json на сервере повреждён. Он не перезаписан; работа идёт с копией в браузере.');
        } else if (dossier.entries.length > 0 || (dossier.attempts || []).length > 0) {
          syncSaveDossier();
        }
      })
      .catch(function () { /* режим без сервера: остаёмся в localStorage */ });
  }

  function toast(message, kind) {
    var el = document.getElementById('toast');
    if (!el) return;
    el.textContent = message;
    el.className = 'toast show ' + (kind || 'info');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () {
      el.className = 'toast';
    }, 5200);
  }

  function announce(message) {
    var el = document.getElementById('sr-announcer');
    if (el) el.textContent = message;
  }

  /* ---------- Досье: операции ---------- */

  function addEntry(partial, attemptId) {
    var result = QD.addEntry(dossier, partial, {
      now: new Date().toISOString(),
      attemptId: attemptId || ('attempt-' + Date.now()),
      trainerId: partial.trainerId || null
    });
    if (!result.ok) return result;
    dossier = result.dossier;
    if (!Array.isArray(dossier.attempts)) dossier.attempts = [];
    saveDossier();
    return result;
  }

  function updateAlias(raw) {
    var alias = String(raw || '').trim().slice(0, 80);
    if (!alias) return false;
    dossier.owner.alias = alias;
    saveDossier();
    return true;
  }

  /* ---------- Маршрутизация ---------- */

  function parseRoute() {
    var raw = (location.hash || '#/').replace(/^#\/?/, '');
    var parts = raw.split('/').filter(Boolean).map(function (part) {
      try { return decodeURIComponent(part); } catch (err) { return part; }
    });
    if (!parts.length) return { name: 'hub' };
    if (parts[0] === 'trainer' && parts[1]) return { name: 'trainer', id: parts[1] };
    if (parts[0] === 'dossier') return { name: 'dossier' };
    if (parts[0] === 'teacher') return { name: 'teacher' };
    return { name: 'hub' };
  }

  function navigate(hash) {
    if (location.hash === hash) renderCurrentRoute(true);
    else location.hash = hash;
  }

  function cleanupCurrent() {
    if (currentTimer) { clearInterval(currentTimer); currentTimer = null; }
    if (typeof currentCleanup === 'function') {
      try { currentCleanup(); } catch (err) { /* тренер уже завершился */ }
    }
    currentCleanup = null;
    trainerSession = null;
    completionState = null;
  }

  function setActiveNav(routeName) {
    var links = document.querySelectorAll('[data-nav]');
    for (var i = 0; i < links.length; i++) {
      var active = links[i].getAttribute('data-nav') === routeName;
      links[i].classList.toggle('active', active);
      if (active) links[i].setAttribute('aria-current', 'page');
      else links[i].removeAttribute('aria-current');
    }
  }

  function renderCurrentRoute(focusMain) {
    cleanupCurrent();
    var app = document.getElementById('app');
    if (!app) return;
    clear(app);
    var route = parseRoute();
    var title = 'Тренажёры · Оценка качества ПО';
    if (route.name === 'hub') {
      setActiveNav('hub');
      renderHub(app);
    } else if (route.name === 'trainer') {
      setActiveNav('trainer');
      title = 'Тренажёр · Оценка качества ПО';
      renderTrainer(app, route.id);
    } else if (route.name === 'dossier') {
      setActiveNav('dossier');
      title = 'Досье качества · Оценка качества ПО';
      renderDossier(app);
    } else if (route.name === 'teacher') {
      setActiveNav('teacher');
      title = 'Преподавателю · Оценка качества ПО';
      renderTeacher(app);
    }
    document.title = title;
    if (focusMain) {
      var heading = app.querySelector('h1');
      if (heading) {
        heading.setAttribute('tabindex', '-1');
        try { heading.focus({ preventScroll: false }); } catch (err) { heading.focus(); }
      } else {
        app.focus();
      }
    }
  }

  /* ---------- Каталог ---------- */

  function renderHub(app) {
    var stats = QD.summary(dossier);
    var totalTrainers = Object.keys(Q.trainers).length;
    var completedCount = Object.keys(progress.completed).filter(function (id) { return Q.trainers[id]; }).length;

    var aliasInput = h('input', {
      id: 'hub-alias', type: 'text', value: dossier.owner.alias, maxlength: '80',
      autocomplete: 'off', 'aria-label': 'Псевдоним студента или пары'
    });
    var aliasForm = h('form', {
      class: 'alias-form',
      onsubmit: function (event) {
        event.preventDefault();
        if (updateAlias(aliasInput.value)) toast('Псевдоним сохранён: ' + dossier.owner.alias, 'ok');
        else { toast('Введите псевдоним (не ФИО).', 'error'); aliasInput.focus(); }
      }
    },
      h('label', { for: 'hub-alias' }, 'Псевдоним для досье'),
      aliasInput,
      h('button', { type: 'submit', class: 'btn' }, 'Сохранить')
    );

    var search = h('input', {
      type: 'search', id: 'hub-search', placeholder: 'Например: мутант, RTM, доступность',
      'aria-label': 'Поиск по занятиям и тренажёрам'
    });

    var cards = Q.lessons.map(function (lesson) {
      var trainerNodes = lesson.trainers.map(function (trainer) {
        var done = completionState ? false : Boolean(progress.completed[trainer.id]);
        var isDone = Boolean(progress.completed[trainer.id]);
        return h('a', {
          class: 'trainer-card' + (isDone ? ' done' : ''),
          href: '#/trainer/' + encodeURIComponent(trainer.id),
          'data-search': (lesson.title + ' ' + lesson.summary + ' ' + trainer.title + ' ' +
            (trainer.goal || '') + ' ' + (trainer.keywords || '')).toLowerCase()
        },
          h('span', { class: 'badge ' + (trainer.kind === 'flagship' ? 'badge-flagship' : 'badge-short') },
            trainer.kind === 'flagship' ? 'Флагман' : 'Короткий'),
          h('span', { class: 'trainer-card-title' }, trainer.title),
          h('span', { class: 'trainer-card-meta' },
            '≈ ' + trainer.minutes + ' мин · ' + (isDone ? '✓ выполнен' : 'не пройден'))
        );
      });
      return h('article', {
        class: 'lesson-card',
        'data-search': (lesson.title + ' ' + lesson.summary + ' ' + lesson.trainers.map(function (t) {
          return t.title + ' ' + (t.goal || '') + ' ' + (t.keywords || '');
        }).join(' ')).toLowerCase()
      },
        h('div', { class: 'lesson-card-head' },
          h('span', { class: 'lesson-num' }, 'Занятие ' + String(lesson.number).padStart(2, '0')),
          h('span', { class: 'lesson-minutes' }, lesson.minutes ? lesson.minutes + ' мин' : ''),
          lesson.planNote ? h('span', { class: 'badge badge-note' }, lesson.planNote) : null
        ),
        h('h2', null, lesson.title),
        h('p', { class: 'lesson-summary' }, lesson.summary),
        h('div', { class: 'trainer-grid' }, trainerNodes)
      );
    });

    var hub = h('div', { class: 'page hub' },
      h('section', { class: 'hero' },
        h('p', { class: 'eyebrow' }, 'Курс «Оценка качества ПО» · версия 2027 · план А'),
        h('h1', null, 'Тренажёры: от улики до решения о выпуске'),
        h('p', { class: 'lead' },
          '16 занятий, 32 практикума. Здесь студент не выбирает готовый ответ, а собирает проверки, ' +
          'считает метрики, запускает код, защищает вывод и записывает доказательство в досье качества. ' +
          'Всё работает офлайн; данные не уходят из браузера.'),
        h('div', { class: 'hero-actions' },
          h('a', { class: 'btn primary', href: '#/trainer/t10-mutants' }, 'Начать с флагмана: выживание мутанта'),
          h('a', { class: 'btn', href: '#/dossier' }, 'Открыть досье'),
          h('a', { class: 'btn', href: '../' }, '← Вернуться в редактор')
        )
      ),
      h('section', { class: 'stats-row', 'aria-label': 'Прогресс' },
        statCard(completedCount + ' / ' + totalTrainers, 'тренажёров пройдено'),
        statCard(String(stats.own), 'собственных записей в досье'),
        statCard(stats.lessonsCovered + ' / 16', 'занятий закрыто собственными записями'),
        statCard(stats.givenDefault ? String(stats.givenDefault) : '0', 'записей из готовых пакетов')
      ),
      h('section', { class: 'hub-tools panel' },
        aliasForm,
        h('p', { class: 'muted small' },
          'Псевдоним не должен содержать ФИО. Досье хранится в этом браузере' +
          (apiBase ? ' и синхронизируется с локальным сервером.' : '; для сдачи скачайте JSON или Markdown.')),
        h('label', { class: 'search-label', for: 'hub-search' }, 'Поиск по курсу'),
        search,
        h('p', { id: 'hub-empty-search', class: 'muted', hidden: true }, 'Ничего не найдено. Измените запрос.')
      ),
      h('section', { class: 'lesson-list', 'aria-label': 'Занятия и тренажёры' }, cards),
      h('section', { class: 'panel honesty' },
        h('h2', null, 'Правила честности'),
        h('ul', null,
          h('li', null, 'Запись «пройдено» появляется только после проверки в тренажёре; версия и ограничение вывода обязательны.'),
          h('li', null, 'Готовый пакет для пропустившего занятие помечается как given-default и не считается собственной работой.'),
          h('li', null, 'Свободный текст не оценивается по ключевым словам: машина проверяет структуру и детерминированные ответы, смысл — по рубрике и на защите.'),
          h('li', null, 'Симуляции помечены как локальная модель, а не живой замер сервера.')
        )
      )
    );
    app.appendChild(hub);

    search.addEventListener('input', function () {
      var query = search.value.trim().toLowerCase();
      var visible = 0;
      cards.forEach(function (card) {
        var matchesLesson = card.getAttribute('data-search').indexOf(query) !== -1;
        card.hidden = !matchesLesson;
        if (matchesLesson) visible += 1;
      });
      document.getElementById('hub-empty-search').hidden = visible !== 0;
    });
  }

  function statCard(value, label) {
    return h('div', { class: 'stat-card' },
      h('strong', null, value),
      h('span', null, label)
    );
  }

  /* ---------- Экран тренажёра ---------- */

  function renderTrainer(app, trainerId) {
    var trainer = Q.trainers[trainerId];
    if (!trainer) {
      app.appendChild(h('div', { class: 'page' },
        h('p', { class: 'eyebrow' }, 'Тренажёр не найден'),
        h('h1', null, 'Такого тренажёра нет'),
        h('p', null, 'Возможно, ссылка устарела. Вернитесь в каталог и выберите занятие.'),
        h('a', { class: 'btn primary', href: '#/' }, 'В каталог тренажёров')
      ));
      return;
    }
    var lesson = Q.lessons.filter(function (l) { return l.id === trainer.lessonId; })[0];
    var session = {
      trainerId: trainer.id,
      startedAt: Date.now(),
      hintsUsed: 0,
      revealedHints: {},
      attemptStartedAt: Date.now()
    };
    trainerSession = session;

    var workspace = h('div', { class: 'trainer-workspace', id: 'trainer-workspace' });
    var resultBar = h('div', { class: 'trainer-result', id: 'trainer-result', role: 'status', 'aria-live': 'polite' });
    var completionBox = h('div', { class: 'completion-box', id: 'trainer-completion' });
    var hintBox = h('div', { class: 'hint-box', id: 'trainer-hints', 'aria-live': 'polite' });

    var aside = h('aside', { class: 'trainer-aside', 'aria-label': 'Контекст, правила и подсказки' },
      h('details', { class: 'side-box', open: true },
        h('summary', null, 'Мне нужен контекст'),
        h('p', { class: 'small muted' }, 'Если вы пропустили прошлую пару, начните отсюда.'),
        (trainer.context || []).map(function (line) { return h('p', null, line); })
      ),
      h('details', { class: 'side-box' },
        h('summary', null, 'Справочник и правила'),
        (trainer.theory || []).map(function (item) {
          if (typeof item === 'string') return h('p', null, item);
          return h('div', { class: 'theory-item' },
            item.title ? h('strong', null, item.title) : null,
            item.text ? h('p', null, item.text) : null
          );
        })
      ),
      h('div', { class: 'side-box' },
        h('h2', { class: 'side-title' }, 'Подсказки'),
        h('p', { class: 'small muted' }, 'Открывайте по одной после собственной попытки. Использование фиксируется в попытке.'),
        h('div', { class: 'hint-buttons' }, (trainer.hints || []).map(function (hint, index) {
          var btn = h('button', { type: 'button', class: 'btn small-btn' }, 'Подсказка ' + (index + 1));
          btn.addEventListener('click', function () {
            if (!session.revealedHints[index]) {
              session.revealedHints[index] = true;
              session.hintsUsed += 1;
              btn.disabled = true;
              btn.textContent = 'Подсказка ' + (index + 1) + ' открыта';
              hintBox.appendChild(h('p', { class: 'hint-line' }, h('strong', null, 'Подсказка ' + (index + 1) + '. '), hint));
            }
          });
          return btn;
        })),
        hintBox
      ),
      h('div', { class: 'side-box' },
        h('p', { class: 'small muted' }, 'Источник и дата сверки: ' + (trainer.source || lesson && lesson.source || 'материалы курса, 31.12.2026')),
        h('p', { class: 'small muted' }, trainer.modelNote || 'Учебная модель; данные встроены в страницу.')
      )
    );

    var backLink = h('a', { class: 'back-link', href: '#/' }, '← Все тренажёры');
    var header = h('header', { class: 'trainer-head' },
      h('div', { class: 'crumbs' }, backLink, h('span', null, ' / Занятие ' + String(trainer.lessonNumber).padStart(2, '0'))),
      h('div', { class: 'trainer-badges' },
        h('span', { class: 'badge ' + (trainer.kind === 'flagship' ? 'badge-flagship' : 'badge-short') },
          trainer.kind === 'flagship' ? 'Флагманский тренажёр' : 'Короткий тренажёр'),
        h('span', { class: 'badge badge-note' }, '≈ ' + trainer.minutes + ' мин'),
        h('span', { class: 'badge badge-note' }, lesson ? lesson.title : '')
      ),
      h('h1', null, trainer.title),
      h('p', { class: 'lead' }, trainer.goal || '')
    );

    var resetBtn = h('button', { type: 'button', class: 'btn small-btn reset-btn' }, 'Сбросить тренажёр');
    resetBtn.addEventListener('click', function () {
      if (!window.confirm('Сбросить состояние этого тренажёра? Записи, уже сохранённые в досье, останутся.')) return;
      storeRemove(LS.trainerPrefix + trainer.id);
      completionState = null;
      renderCurrentRoute(true);
    });

    app.appendChild(h('div', { class: 'page trainer-page' },
      header,
      h('div', { class: 'trainer-toolbar' },
        h('span', { class: 'small muted', id: 'trainer-timer', 'aria-live': 'off' }, 'Время: 00:00'),
        resetBtn
      ),
      h('div', { class: 'trainer-layout' },
        h('section', { class: 'trainer-main', 'aria-label': 'Рабочая область тренажёра' },
          workspace,
          resultBar,
          completionBox
        ),
        aside
      )
    ));

    var timerEl = document.getElementById('trainer-timer');
    currentTimer = setInterval(function () {
      var sec = Math.floor((Date.now() - session.startedAt) / 1000);
      var mm = String(Math.floor(sec / 60)).padStart(2, '0');
      var ss = String(sec % 60).padStart(2, '0');
      if (timerEl) timerEl.textContent = 'Время: ' + mm + ':' + ss;
    }, 1000);

    var api = createTrainerApi(trainer, lesson, session, workspace, resultBar, completionBox);
    try {
      var cleanup = trainer.mount(workspace, api);
      if (typeof cleanup === 'function') currentCleanup = cleanup;
    } catch (err) {
      clear(workspace);
      workspace.appendChild(h('div', { class: 'error-box', role: 'alert' },
        h('strong', null, 'Тренажёр не смог запуститься. '),
        'Обновите страницу или вернитесь в каталог. Техническая причина: ' + (err && err.message ? err.message : String(err))
      ));
    }
  }

  function createTrainerApi(trainer, lesson, session, workspace, resultBar, completionBox) {
    var stateKey = LS.trainerPrefix + trainer.id;

    function setResult(message, kind) {
      resultBar.textContent = message || '';
      resultBar.className = 'trainer-result' + (message ? ' show ' + (kind || 'info') : '');
      if (message) announce(message);
    }

    function saveState(value) {
      return storeSet(stateKey, value);
    }

    function loadState(fallback) {
      var value = storeGet(stateKey, undefined);
      if (value === undefined || value === null) return clone(fallback);
      return value;
    }

    function clearState() {
      storeRemove(stateKey);
    }

    function complete(result) {
      if (!result || typeof result !== 'object') throw new Error('api.complete: нужен объект результата');
      var entry = Object.assign({}, result.entry || {});
      var nowIso = new Date().toISOString();
      var attemptId = 'att-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
      var summaryText = result.summary || 'Тренажёр пройден';
      var durationSec = Math.max(1, Math.round((Date.now() - session.attemptStartedAt) / 1000));
      var attempt = {
        id: attemptId,
        trainerId: trainer.id,
        lesson: trainer.lessonNumber,
        kind: trainer.kind,
        at: nowIso,
        durationSec: durationSec,
        hintsUsed: session.hintsUsed,
        summary: summaryText,
        autoChecks: result.autoChecks || null
      };
      completionState = { attemptId: attemptId };
      progress.completed[trainer.id] = {
        at: nowIso, summary: summaryText, durationSec: durationSec, hintsUsed: session.hintsUsed
      };
      progress.attempts.push(attempt);
      if (progress.attempts.length > 200) progress.attempts = progress.attempts.slice(-200);
      dossier.attempts.push(clone(attempt));
      if (dossier.attempts.length > 500) dossier.attempts = dossier.attempts.slice(-500);
      saveProgress();
      saveDossier();

      entry.lesson = trainer.lessonNumber;
      entry.createdAt = nowIso;
      entry.trainerId = trainer.id;
      entry.attemptId = attemptId;
      if (!entry.provenance) entry.provenance = result.givenDefault ? 'given-default' : 'own';
      if (!Array.isArray(entry.evidenceRefs) || !entry.evidenceRefs.length) {
        entry.evidenceRefs = [{ kind: 'trainer-run', ref: attemptId }];
      }
      if (result.givenDefault) entry.provenance = 'given-default';
      if (!entry.links) entry.links = [];
      renderCompletionPanel(completionBox, entry, result, attemptId);
    }

    function saveEntry(partial) {
      var entry = Object.assign({}, partial || {});
      entry.lesson = trainer.lessonNumber;
      entry.trainerId = trainer.id;
      if (!entry.createdAt) entry.createdAt = new Date().toISOString();
      return addEntry(entry);
    }

    return {
      trainer: trainer,
      lesson: lesson,
      root: workspace,
      h: h,
      esc: esc,
      setResult: setResult,
      saveState: saveState,
      loadState: loadState,
      clearState: clearState,
      complete: complete,
      saveEntry: saveEntry,
      download: download,
      copyText: copyText,
      runWorker: runWorker,
      getHintsUsed: function () { return session.hintsUsed; },
      getElapsedSec: function () { return Math.round((Date.now() - session.attemptStartedAt) / 1000); }
    };
  }

  function renderCompletionPanel(container, entry, result, attemptId) {
    clear(container);
    var limitationId = 'completion-limitation';
    var decisionId = 'completion-decision';
    var panel = h('section', { class: 'completion-panel', 'aria-labelledby': 'completion-title' },
      h('p', { class: 'eyebrow' }, 'Результат принят'),
      h('h2', { id: 'completion-title', tabindex: '-1' }, result.summary || 'Тренажёр пройден'),
      result.detail ? h('p', { class: 'small muted' }, result.detail) : null,
      entry.provenance === 'given-default'
        ? h('p', { class: 'warn-line' }, 'Это готовый пакет для пропустившего занятие. Запись получит пометку given-default и не будет считаться собственной работой.')
        : null,
      h('div', { class: 'completion-fields' },
        h('label', { for: limitationId }, 'Ограничение вывода (обязательно: что этот результат не доказывает)'),
        h('textarea', {
          id: limitationId, rows: '3', maxlength: '600',
          placeholder: 'Например: проверены только фиксированные входы; полный Markdown и браузер не проверялись.'
        }, entry.limitation || ''),
        h('label', { for: decisionId }, 'Решение по этому свидетельству'),
        buildDecisionSelect(decisionId, entry.decision || 'no_decision')
      ),
      h('div', { class: 'completion-actions' },
        h('button', { type: 'button', class: 'btn primary', id: 'completion-save' },
          entry.provenance === 'given-default' ? 'Записать как готовый пакет' : 'Записать в досье'),
        h('span', { class: 'small muted' }, 'Запись получит версию продукта, условия, ссылку на попытку и ограничение.')
      ),
      h('div', { class: 'completion-errors', id: 'completion-errors', role: 'alert' }),
      h('div', { class: 'completion-success', id: 'completion-success', hidden: true })
    );
    container.appendChild(panel);

    var textarea = panel.querySelector('#' + limitationId);
    var select = panel.querySelector('#' + decisionId);
    var saveBtn = panel.querySelector('#completion-save');
    var errorsBox = panel.querySelector('#completion-errors');
    var successBox = panel.querySelector('#completion-success');

    saveBtn.addEventListener('click', function () {
      clear(errorsBox);
      successBox.hidden = true;
      var next = clone(entry);
      next.limitation = textarea.value.trim();
      next.decision = select.value;
      var saved = addEntry(next, attemptId);
      if (!saved.ok) {
        errorsBox.appendChild(h('p', null, 'Запись не сохранена:'));
        errorsBox.appendChild(h('ul', null, saved.errors.map(function (error) { return h('li', null, error); })));
        if (!next.limitation) textarea.focus();
        return;
      }
      saveBtn.disabled = true;
      textarea.readOnly = true;
      select.disabled = true;
      errorsBox.textContent = '';
      successBox.hidden = false;
      successBox.appendChild(h('p', null,
        'Запись ', h('strong', null, saved.entry.id), ' добавлена в досье. ',
        h('a', { href: '#/dossier' }, 'Открыть досье')));
      toast('Запись ' + saved.entry.id + ' добавлена в досье.', 'ok');
    });

    var heading = panel.querySelector('#completion-title');
    if (heading && heading.scrollIntoView) {
      try { heading.scrollIntoView({ block: 'nearest' }); heading.focus({ preventScroll: true }); } catch (err) { /* старый браузер */ }
    }
  }

  function buildDecisionSelect(id, selected) {
    var select = h('select', { id: id });
    QD.DECISIONS.forEach(function (value) {
      select.appendChild(h('option', { value: value, selected: value === selected },
        QD.DECISION_LABELS[value] || value));
    });
    return select;
  }

  /* ---------- Досье ---------- */

  function renderDossier(app) {
    var stats = QD.summary(dossier);
    var aliasInput = h('input', {
      id: 'dossier-alias', type: 'text', value: dossier.owner.alias, maxlength: '80', autocomplete: 'off'
    });
    var aliasForm = h('form', {
      class: 'alias-form',
      onsubmit: function (event) {
        event.preventDefault();
        if (updateAlias(aliasInput.value)) toast('Псевдоним обновлён.', 'ok');
        else { toast('Псевдоним не может быть пустым.', 'error'); aliasInput.focus(); }
      }
    },
      h('label', { for: 'dossier-alias' }, 'Псевдоним (не ФИО)'),
      aliasInput,
      h('button', { type: 'submit', class: 'btn' }, 'Сохранить')
    );

    function exportJson() {
      download('quality-dossier-' + safeName(dossier.owner.alias) + '.json',
        JSON.stringify(dossier, null, 2) + '\n', 'application/json');
    }
    function exportMarkdown() {
      download('quality-dossier-' + safeName(dossier.owner.alias) + '.md', QD.toMarkdown(dossier), 'text/markdown');
    }
    function copyMarkdown() {
      copyText(QD.toMarkdown(dossier)).then(function (ok) {
        toast(ok ? 'Markdown-сводка скопирована в буфер обмена.' : 'Не удалось скопировать. Скачайте Markdown-файл.', ok ? 'ok' : 'error');
      });
    }

    var importInput = h('input', {
      type: 'file', id: 'dossier-import', accept: '.json,application/json', multiple: false,
      'aria-label': 'Импортировать досье из JSON'
    });
    var preferIncoming = h('input', { type: 'checkbox', id: 'dossier-prefer-incoming' });
    importInput.addEventListener('change', function () {
      var file = importInput.files && importInput.files[0];
      if (!file) return;
      file.text().then(function (text) {
        var parsed;
        try { parsed = JSON.parse(text); }
        catch (err) { lastImportReport = 'Импорт отклонён: файл не является корректным JSON. Текущее досье не изменено.'; renderCurrentRoute(true); return; }
        var check = QD.validateDossier(parsed);
        if (!check.ok) {
          lastImportReport = 'Импорт отклонён: ' + check.errors.slice(0, 5).join('; ') +
            (check.errors.length > 5 ? ' и ещё ' + (check.errors.length - 5) + '…' : '') +
            '. Текущее досье не изменено.';
          renderCurrentRoute(true);
          return;
        }
        var merged = QD.mergeDossiers(dossier, parsed, { preferIncoming: preferIncoming.checked });
        if (!merged.ok) {
          lastImportReport = 'Импорт отклонён: ' + merged.errors.join('; ') + '. Текущее досье не изменено.';
          renderCurrentRoute(true);
          return;
        }
        dossier = merged.dossier;
        saveDossier();
        lastImportReport = 'Импорт выполнен: добавлено ' + merged.added.length +
          ', обновлено ' + merged.updated.length +
          ', пропущено ' + merged.skipped.length +
          (merged.conflicts.length ? ' (конфликтов: ' + merged.conflicts.join(', ') + ')' : '') + '.';
        renderCurrentRoute(true);
      }).catch(function (err) {
        lastImportReport = 'Не удалось прочитать файл: ' + (err && err.message ? err.message : 'ошибка') + '. Досье не изменено.';
        renderCurrentRoute(true);
      });
    });

    var clearBtn = h('button', { type: 'button', class: 'btn danger' }, 'Очистить досье');
    clearBtn.addEventListener('click', function () {
      if (!window.confirm('Удалить все записи и попытки из досье? Отменить это действие будет нельзя.')) return;
      var keepAlias = dossier.owner.alias;
      dossier = QD.emptyDossier(keepAlias);
      progress = { completed: {}, attempts: [] };
      saveDossier();
      saveProgress();
      lastImportReport = '';
      toast('Досье очищено. Можно начинать заново.', 'ok');
      renderCurrentRoute(true);
    });

    var entriesRows = dossier.entries.map(function (entry) {
      var deleteBtn = h('button', {
        type: 'button', class: 'btn tiny danger',
        'aria-label': 'Удалить запись ' + entry.id
      }, 'Удалить');
      deleteBtn.addEventListener('click', function () {
        if (!window.confirm('Удалить запись ' + entry.id + ' из досье?')) return;
        dossier.entries = dossier.entries.filter(function (e) { return e.id !== entry.id; });
        saveDossier();
        toast('Запись ' + entry.id + ' удалена.', 'ok');
        renderCurrentRoute(false);
      });
      return h('tr', null,
        h('th', { scope: 'row' }, entry.id),
        h('td', null, String(entry.lesson)),
        h('td', null, QD.TYPE_LABELS[entry.type] || entry.type),
        h('td', null, entry.requirementOrRisk.text +
          ((entry.requirementOrRisk.refs || []).length ? ' [' + entry.requirementOrRisk.refs.join(', ') + ']' : '')),
        h('td', null, entry.observed),
        h('td', null, h('span', { class: 'status status-' + entry.status }, QD.STATUS_LABELS[entry.status] || entry.status)),
        h('td', null, entry.limitation),
        h('td', null, QD.PROVENANCE_LABELS[entry.provenance] || entry.provenance),
        h('td', null, deleteBtn)
      );
    });

    var page = h('div', { class: 'page dossier-page' },
      h('p', { class: 'eyebrow' }, 'Сквозной результат курса'),
      h('h1', null, 'Досье качества'),
      h('p', { class: 'lead' }, 'Один накопительный файл на студента или пару: каждая запись отвечает, что проверяли, при каких условиях, что увидели и чего вывод не доказывает.'),
      h('section', { class: 'stats-row', 'aria-label': 'Сводка по досье' },
        statCard(String(stats.total), 'всего записей'),
        statCard(String(stats.own), 'собственных записей'),
        statCard(String(stats.lessonsCovered) + ' / 16', 'занятий покрыто'),
        statCard(String(stats.attempts || dossier.attempts.length), 'попыток в тренажёрах')
      ),
      h('section', { class: 'panel' },
        h('h2', null, 'Владелец и перенос'),
        aliasForm,
        h('div', { class: 'button-row' },
          h('button', { type: 'button', class: 'btn', onclick: exportJson }, 'Скачать JSON'),
          h('button', { type: 'button', class: 'btn', onclick: exportMarkdown }, 'Скачать Markdown'),
          h('button', { type: 'button', class: 'btn', onclick: copyMarkdown }, 'Скопировать Markdown'),
          clearBtn
        ),
        h('div', { class: 'import-box' },
          h('label', { for: 'dossier-import' }, 'Импортировать JSON-досье (слияние по id записей)'),
          importInput,
          h('label', { class: 'check-label' }, preferIncoming, ' Заменять конфликтующие записи версией из файла')
        ),
        lastImportReport ? h('p', { class: 'import-report', role: 'status' }, lastImportReport) : null,
        serverSync ? h('p', { class: 'small muted' }, 'Синхронизация: браузер + локальный сервер (data/quality-dossier.json).') :
          h('p', { class: 'small muted' }, 'Синхронизация: только этот браузер. Для сдачи скачайте JSON или Markdown.')
      ),
      h('section', { class: 'panel' },
        h('h2', null, 'Записи досье'),
        dossier.entries.length === 0
          ? h('div', { class: 'empty-state' },
              h('p', null, 'Досье пока пустое. Пройдите любой тренажёр и запишите результат — запись появится здесь.'),
              h('a', { class: 'btn primary', href: '#/' }, 'Выбрать тренажёр'))
          : h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Таблица записей досье' },
              h('table', { class: 'dossier-table' },
                h('caption', null, 'Записи досье: ' + dossier.entries.length),
                h('thead', null, h('tr', null,
                  h('th', { scope: 'col' }, 'ID'),
                  h('th', { scope: 'col' }, 'Зан.'),
                  h('th', { scope: 'col' }, 'Тип'),
                  h('th', { scope: 'col' }, 'Требование / риск'),
                  h('th', { scope: 'col' }, 'Наблюдение'),
                  h('th', { scope: 'col' }, 'Статус'),
                  h('th', { scope: 'col' }, 'Ограничение вывода'),
                  h('th', { scope: 'col' }, 'Происхождение'),
                  h('th', { scope: 'col' }, '')
                )),
                h('tbody', null, entriesRows)
              ))
      ),
      h('section', { class: 'panel' },
        h('h2', null, 'Попытки в тренажёрах'),
        (dossier.attempts || []).length === 0
          ? h('p', { class: 'muted' }, 'Попыток пока нет.')
          : h('ul', { class: 'attempt-list' }, dossier.attempts.slice().reverse().slice(0, 30).map(function (a) {
              var t = Q.trainers[a.trainerId];
              return h('li', null,
                h('strong', null, t ? t.title : a.trainerId), ' · ',
                formatDate(a.at), ' · ', Math.round((a.durationSec || 0) / 60) + ' мин',
                ', подсказок: ' + (a.hintsUsed || 0), ' — ', a.summary || ''
              );
            }))
      )
    );
    app.appendChild(page);
  }

  /* ---------- Режим преподавателя ---------- */

  function renderTeacher(app) {
    var summaryBox = h('div', { id: 'teacher-summary' });
    var errorsBox = h('div', { id: 'teacher-errors' });

    var fileInput = h('input', {
      type: 'file', id: 'teacher-files', accept: '.json,application/json', multiple: true,
      'aria-label': 'Загрузить JSON-файлы досье студентов'
    });
    fileInput.addEventListener('change', function () {
      var files = Array.prototype.slice.call(fileInput.files || []);
      if (!files.length) return;
      Promise.all(files.map(function (file) {
        return file.text().then(function (text) {
          return { name: file.name, text: text };
        }, function () {
          return { name: file.name, text: null };
        });
      })).then(function (items) {
        items.forEach(function (item) {
          if (item.text === null) { teacherErrors.push(item.name + ': не удалось прочитать файл'); return; }
          var parsed;
          try { parsed = JSON.parse(item.text); }
          catch (err) { teacherErrors.push(item.name + ': некорректный JSON'); return; }
          var check = QD.validateDossier(parsed);
          if (!check.ok) {
            teacherErrors.push(item.name + ': ' + check.errors.slice(0, 3).join('; '));
            return;
          }
          var lastAttempt = (parsed.attempts || []).length ? parsed.attempts[parsed.attempts.length - 1].id : 'none';
          var fingerprint = [parsed.owner.alias, parsed.updatedAt, parsed.entries.length, lastAttempt].join('|');
          if (teacherSeen[fingerprint]) return;
          teacherSeen[fingerprint] = true;
          teacherFiles.push({ name: item.name, dossier: parsed });
        });
        renderCurrentRoute(false);
        var box = document.getElementById('teacher-summary');
        if (box) box.setAttribute('tabindex', '-1');
        var heading = document.getElementById('teacher-summary-heading');
        if (heading) { try { heading.focus(); } catch (err) { /* без фокуса */ } }
      });
    });

    var clearBtn = h('button', { type: 'button', class: 'btn' }, 'Очистить загруженный список');
    clearBtn.addEventListener('click', function () {
      teacherFiles = [];
      teacherErrors = [];
      teacherSeen = Object.create(null);
      renderCurrentRoute(false);
    });
    clearBtn.disabled = teacherFiles.length === 0 && teacherErrors.length === 0;

    var csvBtn = h('button', { type: 'button', class: 'btn' }, 'Скачать CSV-сводку');
    csvBtn.disabled = teacherFiles.length === 0;
    csvBtn.addEventListener('click', function () {
      var lines = ['alias;entries;own;given_default;lessons_covered;attempts;avg_hints;planned;passed;failed;updated_at;file'];
      teacherFiles.forEach(function (item) {
        var d = item.dossier;
        var s = QD.summary(d);
        var attempts = d.attempts || [];
        var avgHints = attempts.length ? (attempts.reduce(function (sum, a) { return sum + (Number(a.hintsUsed) || 0); }, 0) / attempts.length).toFixed(2) : '0';
        lines.push([
          d.owner.alias, s.total, s.own, s.givenDefault, s.lessonsCovered, attempts.length, avgHints,
          s.byStatus.planned + s.byStatus.not_run, s.byStatus.passed, s.byStatus.failed, d.updatedAt, item.name
        ].map(csvCell).join(';'));
      });
      download('quality-cohort.csv', '\uFEFF' + lines.join('\r\n') + '\r\n', 'text/csv');
    });

    var rows = teacherFiles.map(function (item) {
      var d = item.dossier;
      var s = QD.summary(d);
      var attempts = d.attempts || [];
      var avgHints = attempts.length ? (attempts.reduce(function (sum, a) { return sum + (Number(a.hintsUsed) || 0); }, 0) / attempts.length).toFixed(1) : '—';
      var missingLimit = d.entries.filter(function (e) { return !e.limitation || e.limitation.trim().length < QD.MIN_LIMITATION; }).length;
      return h('tr', null,
        h('th', { scope: 'row' }, d.owner.alias),
        h('td', null, String(s.total)),
        h('td', null, String(s.own)),
        h('td', null, String(s.givenDefault)),
        h('td', null, s.lessonsCovered + ' / 16'),
        h('td', null, String(attempts.length)),
        h('td', null, String(avgHints)),
        h('td', null, String(s.byStatus.passed)),
        h('td', null, String(s.byStatus.planned + s.byStatus.not_run)),
        h('td', null, String(s.byStatus.failed)),
        h('td', null, missingLimit ? String(missingLimit) : '0'),
        h('td', null, formatDate(d.updatedAt)),
        h('td', null, d.entries.map(function (e) { return e.id; }).join(', ') || '—')
      );
    });

    var page = h('div', { class: 'page teacher-page' },
      h('p', { class: 'eyebrow' }, 'Офлайн-режим без сервера и персональных данных'),
      h('h1', null, 'Преподавателю: сводка по досье'),
      h('p', { class: 'lead' }, 'Загрузите JSON-файлы досье, которые студенты скачали в разделе «Досье». Файлы читаются прямо в браузере и никуда не отправляются. Повторно загруженный тот же файл не дублируется.'),
      h('section', { class: 'panel' },
        h('label', { for: 'teacher-files' }, 'JSON-файлы досье (можно несколько)'),
        fileInput,
        h('div', { class: 'button-row' },
          csvBtn,
          clearBtn
        )
      ),
      errorsBox,
      summaryBox
    );
    app.appendChild(page);

    if (teacherErrors.length) {
      errorsBox.appendChild(h('div', { class: 'error-box', role: 'alert' },
        h('strong', null, 'Файлы с ошибками (' + teacherErrors.length + '): '),
        h('ul', null, teacherErrors.map(function (line) { return h('li', null, line); }))
      ));
    }

    var summaryPanel = h('section', { class: 'panel', 'aria-labelledby': 'teacher-summary-heading' },
      h('h2', { id: 'teacher-summary-heading', tabindex: '-1' }, 'Загружено досье: ' + teacherFiles.length),
      teacherFiles.length === 0
        ? h('p', { class: 'muted' }, 'Пока ничего не загружено. Подойдут файлы quality-dossier-*.json, скачанные из тренажёров.')
        : h('div', { class: 'table-scroll', tabindex: '0', role: 'region', 'aria-label': 'Сводка по загруженным досье' },
            h('table', { class: 'dossier-table cohort-table' },
              h('caption', null, 'Сводка по студентам и парам'),
              h('thead', null, h('tr', null,
                h('th', { scope: 'col' }, 'Псевдоним'),
                h('th', { scope: 'col' }, 'Записей'),
                h('th', { scope: 'col' }, 'Своих'),
                h('th', { scope: 'col' }, 'Готовый пакет'),
                h('th', { scope: 'col' }, 'Занятий'),
                h('th', { scope: 'col' }, 'Попыток'),
                h('th', { scope: 'col' }, 'Подсказок в среднем'),
                h('th', { scope: 'col' }, 'Пройдено'),
                h('th', { scope: 'col' }, 'План / не запускалось'),
                h('th', { scope: 'col' }, 'Провалено'),
                h('th', { scope: 'col' }, 'Коротких ограничений'),
                h('th', { scope: 'col' }, 'Обновлено'),
                h('th', { scope: 'col' }, 'Записи')
              )),
              h('tbody', null, rows)
            )),
      h('p', { class: 'small muted' }, 'Красные флаги для разговора: много записей given-default, пустые или короткие ограничения, статус «пройдено» без попыток, разрыв между числом попыток и записей.')
    );
    summaryBox.appendChild(summaryPanel);
  }

  function csvCell(value) {
    var s = String(value === undefined || value === null ? '' : value);
    if (/[";\r\n]/.test(s)) return '"' + s.replace(/"/g, '""') + '"';
    return s;
  }

  /* ---------- Запуск ---------- */

  function start() {
    loadState();
    window.addEventListener('hashchange', function () { renderCurrentRoute(true); });
    renderCurrentRoute(false);
    syncLoadDossier();
  }

  Q.start = start;
  Q.addEntry = addEntry;
  Q.getDossier = function () { return dossier; };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start);
  } else {
    start();
  }
})();
