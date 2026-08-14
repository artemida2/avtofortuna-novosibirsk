/* ============================================================
   Логика шаблона. Данных о клиенте здесь нет и быть не должно —
   всё приходит из content.js через window.SITE.

   Классический скрипт, без модулей: по file:// Chrome считает каждый
   файл отдельным origin и режет <script type="module"> по CORS.

   ЭТАП 2: собран только первый экран. Секции ниже подключаются
   на этапе 3 — заготовки функций помечены TODO.
   ============================================================ */
(function () {
  'use strict';

  var S = window.SITE || {};
  var $  = function (s, r) { return (r || document).querySelector(s); };
  var $$ = function (s, r) { return Array.prototype.slice.call((r || document).querySelectorAll(s)); };

  var REDUCED = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* Безопасное чтение вложенного поля: get('business.phone').
     Нет поля — пустая строка, страница не ломается. */
  function get(path, fallback) {
    var v = path.split('.').reduce(function (o, k) {
      return (o && typeof o === 'object' && k in o) ? o[k] : undefined;
    }, S);
    if (v === undefined || v === null || v === '') return fallback === undefined ? '' : fallback;
    return v;
  }

  function arr(path) {
    var v = get(path, []);
    return Array.isArray(v) ? v : [];
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* ============================================================
     ИДЕНТИЧНОСТЬ: подстановка полей, ссылки, акцент
     ============================================================ */
  function identity() {
    /* Акцент клиента — только цвет схемы. Оранжевый на действиях
       намеренно не зависит от него, иначе кнопка «позвонить»
       потеряется при любом светлом акценте. */
    var accent = get('brand.accent');
    if (accent) document.documentElement.style.setProperty('--beam', accent);

    $$('[data-f]').forEach(function (el) {
      el.textContent = get(el.getAttribute('data-f'));
    });

    var name = get('business.name');
    var city = get('business.city');
    document.title = city ? name + ' — автосервис, ' + city : name;

    var desc = $('meta[name="description"]');
    if (desc) desc.setAttribute('content', get('hero.sub'));

    /* Логотип картинкой заменяет буквы, если файл указан */
    var logoUrl = get('brand.logoUrl');
    if (logoUrl) {
      $$('.logo__mark').forEach(function (m) {
        m.innerHTML = '<img src="' + esc(logoUrl) + '" alt="' + esc(name) + '">';
      });
    }

    /* Телефон: один источник — content.js */
    var tel = String(get('business.phone')).replace(/[^\d+]/g, '');
    $$('#hdrTel, #heroCall, #failCall, #doneCall, #sCall').forEach(function (a) {
      if (tel) a.setAttribute('href', 'tel:' + tel);
    });

    /* Ссылки на документы. Поле пустое — ссылку разворачиваем
       в обычный текст: мёртвый href="#" на живом сайте хуже,
       чем просто фраза без ссылки. */
    var policy = get('legal.policyUrl');
    $$('#policyLink, #ckPolicy').forEach(function (a) {
      if (policy) {
        a.setAttribute('href', policy);
      } else if (a.parentNode) {
        a.parentNode.replaceChild(document.createTextNode(a.textContent), a);
      }
    });

    /* Подписи переключателя ракурса */
    var bu = $('#viewUnder'), bt = $('#viewTop');
    if (bu) bu.textContent = get('viewToggle.under', 'Снизу');
    if (bt) bt.textContent = get('viewToggle.top', 'Сверху');
  }

  /* ============================================================
     СПИСОК УЗЛОВ ↔ ПОДСВЕТКА НА СХЕМЕ
     Наведение и фокус подсвечивают временно, нажатие закрепляет.
     Нажатие важно: на телефоне навести нечем.
     ============================================================ */
  function nodes() {
    var list = $('#nodes'), pit = $('#pit');
    if (!list || !pit) return;

    var items = arr('underside');
    if (!items.length) {
      list.hidden = true;
      var hint = $('#nodesHint');
      if (hint) hint.hidden = true;
      return;
    }

    list.innerHTML = items.map(function (n) {
      return '<li><button class="node" type="button" aria-pressed="false" data-part="' +
             esc(n.id) + '">' +
             '<span class="node__n">' + esc(n.name) + '</span>' +
             '<span class="node__t">' + esc(n.note) + '</span>' +
             '</button></li>';
    }).join('');

    var pinned = '';
    var cap = $('#pitCap');
    var byId = {};
    items.forEach(function (n) { byId[n.id] = n; });

    function paint(part) {
      $$('.part', pit).forEach(function (g) {
        g.classList.toggle('is-hi', !!part && g.getAttribute('data-part') === part);
      });
      if (part) pit.setAttribute('data-hi', part);
      else pit.removeAttribute('data-hi');

      /* Подпись у схемы: на телефоне список уезжает далеко от машины */
      if (cap) {
        var n = part && byId[part];
        cap.innerHTML = n
          ? '<b>' + esc(n.name) + '</b><span>' + esc(n.note) + '</span>'
          : '';
      }
    }

    $$('.node', list).forEach(function (btn) {
      var part = btn.getAttribute('data-part');

      /* Временная подсветка */
      ['pointerenter', 'focus'].forEach(function (ev) {
        btn.addEventListener(ev, function () { paint(part); });
      });
      ['pointerleave', 'blur'].forEach(function (ev) {
        btn.addEventListener(ev, function () { paint(pinned); });
      });

      /* Закрепление */
      btn.addEventListener('click', function () {
        pinned = (pinned === part) ? '' : part;
        $$('.node', list).forEach(function (b) {
          b.setAttribute('aria-pressed', String(b.getAttribute('data-part') === pinned));
        });
        paint(pinned);
      });
    });

    /* Вид сверху смотреть незачем — подсветку снимаем */
    pit.addEventListener('viewchange', function () {
      if (pit.getAttribute('data-view') !== 'under') {
        pinned = '';
        $$('.node', list).forEach(function (b) { b.setAttribute('aria-pressed', 'false'); });
        paint('');
      }
    });
  }

  /* ============================================================
     ПЕРЕКЛЮЧАТЕЛЬ РАКУРСА
     Весь смысл приёма: сверху смотреть не на что, поэтому и
     приходится верить на слово. Снизу — не приходится.
     ============================================================ */
  function viewSwitch() {
    var pit = $('#pit'), bu = $('#viewUnder'), bt = $('#viewTop');
    if (!pit || !bu || !bt) return;

    function apply(v) {
      pit.setAttribute('data-view', v);
      bu.setAttribute('aria-pressed', String(v === 'under'));
      bt.setAttribute('aria-pressed', String(v === 'top'));
      pit.dispatchEvent(new CustomEvent('viewchange'));
    }

    function setView(v) {
      if (pit.getAttribute('data-view') === v) return;
      /* View Transitions — прогрессивное улучшение: без поддержки
         и при reduced-motion ракурс просто меняется без анимации. */
      if (REDUCED || !document.startViewTransition) { apply(v); return; }
      document.startViewTransition(function () { apply(v); });
    }

    bu.addEventListener('click', function () { setView('under'); });
    bt.addEventListener('click', function () { setView('top'); });
  }

  /* Показать необязательную секцию и её пункт в меню.
     По умолчанию всё скрыто: пустой блок не должен оставлять дыру. */
  function reveal(secId, navKey) {
    var s = $('#' + secId);
    if (s) s.hidden = false;
    if (navKey) {
      var n = $('[data-nav="' + navKey + '"]');
      if (n) n.hidden = false;
    }
  }

  function hideSection(secId, navSelector) {
    var s = $('#' + secId);
    if (s) s.hidden = true;
    var n = navSelector && $(navSelector);
    if (n) n.hidden = true;
  }

  function money(n) {
    var v = Number(n);
    if (!isFinite(v) || v <= 0) return '';
    return v.toLocaleString('ru-RU') + ' ₽';
  }

  /* ============================================================
     ЕСЛИ НАЙДУТ ЕЩЁ
     Вариант выбирается до начала работ и попадает в заказ-наряд.
     Сумму здесь не называем — её называет клиент.
     ============================================================ */
  function fork() {
    var opts = arr('extraWork.options');
    if (!opts.length) { hideSection('extra', '.hdr__nav a[href="#extra"]'); return; }

    $('#forkTitle').textContent = get('extraWork.title', 'Если найдут что-то ещё');
    $('#forkLead').textContent  = get('extraWork.lead');

    var law = get('extraWork.lawNote');
    var lawEl = $('#forkLaw');
    if (law) lawEl.textContent = law; else lawEl.hidden = true;

    var host = $('#forkOpts'), out = $('#forkText');
    host.innerHTML = opts.map(function (o, i) {
      return '<label class="opt">' +
             '<input type="radio" name="fork" value="' + i + '"' + (i === 0 ? ' checked' : '') + '>' +
             '<span class="opt__t">' + esc(o.label) + '</span></label>';
    }).join('');

    function show(i) { out.textContent = (opts[i] && opts[i].text) || ''; }
    show(0);
    host.addEventListener('change', function (e) {
      if (e.target && e.target.name === 'fork') show(Number(e.target.value));
    });
  }

  /* ============================================================
     ЧТО ДЕЛАЕМ / УДОБСТВА / КАК ПРОХОДИТ
     ============================================================ */
  function services() {
    var items = arr('services');
    if (!items.length) return;
    $('#svcList').innerHTML = items.map(function (s) {
      return '<li><b>' + esc(s.name) + '</b><span>' + esc(s.note) + '</span></li>';
    }).join('');
    reveal('services', 'services');
  }

  function features() {
    var items = arr('features');
    if (!items.length) return;
    $('#featList').innerHTML = items.map(function (f) {
      return '<li>' + esc(typeof f === 'string' ? f : f.text) + '</li>';
    }).join('');
    reveal('features');
  }

  function process() {
    var items = arr('process');
    if (!items.length) { hideSection('how', '.hdr__nav a[href="#how"]'); return; }
    $('#howList').innerHTML = items.map(function (p) {
      return '<li><span class="how__t">' + esc(p.title) + '</span>' +
             '<span class="how__d">' + esc(p.text) + '</span></li>';
    }).join('');
  }

  /* ============================================================
     ЦЕНЫ
     Работа и деталь раздельно — видно, за что именно платит клиент.
     Если деталей нет ни в одной строке, колонка не рисуется вовсе.
     ============================================================ */
  function prices() {
    var rows = arr('prices');
    if (!rows.length) return;

    var hasPart = rows.some(function (r) { return Number(r.part) > 0; });

    var groups = [];
    rows.forEach(function (r) {
      var name = r.group || '';
      var g = null;
      for (var i = 0; i < groups.length; i++) if (groups[i].name === name) g = groups[i];
      if (!g) { g = { name: name, rows: [] }; groups.push(g); }
      g.rows.push(r);
    });

    $('#prList').innerHTML = groups.map(function (g) {
      var body = g.rows.map(function (r) {
        var work = money(r.work);
        /* Подпись «работа» нужна, только когда рядом стоит «деталь».
           Одна колонка в подписи не нуждается. */
        var cells = '<span class="pr__v">' +
                    (work ? (r.from ? 'от ' : '') + work + (hasPart ? '<i>работа</i>' : '') : '—') + '</span>';
        if (hasPart) {
          var part = money(r.part);
          cells += '<span class="pr__v">' + (part ? part + '<i>деталь</i>' : '—') + '</span>';
        }
        return '<div class="pr__row"><span class="pr__s">' + esc(r.service) + '</span>' + cells +
               (r.note ? '<span class="pr__note">' + esc(r.note) + '</span>' : '') + '</div>';
      }).join('');
      return '<div class="pr__g">' + (g.name ? '<h3>' + esc(g.name) + '</h3>' : '') + body + '</div>';
    }).join('');

    var note = get('pricesNote');
    if (!note) {
      note = hasPart
        ? 'Работа и деталь показаны отдельно — видно, из чего складывается сумма.'
        : 'Цены на работу. Детали считаются отдельно, по тому, что реально встало на машину.';
    }
    $('#prNote').textContent = note;

    var rate = money(get('laborRate'));
    if (rate) {
      var el = $('#prRate');
      el.textContent = 'Нормо-час — ' + rate + '.';
      el.hidden = false;
    }

    reveal('prices', 'prices');
  }

  /* ============================================================
     МАСТЕРА / ОТЗЫВЫ / ВОПРОСЫ
     ============================================================ */
  function team() {
    var items = arr('masters');
    if (!items.length) return;
    $('#msList').innerHTML = items.map(function (m) {
      /* Пустое фото даёт геометрическую заглушку. Сток с людьми
         в белых халатах в этой нише работает против доверия. */
      var ph = m.photoUrl
        ? '<div class="ms__ph"><img src="' + esc(m.photoUrl) + '" alt="' + esc(m.name) + '"></div>'
        : '<div class="ms__ph ms__ph--empty"></div>';
      return '<div class="ms__c">' + ph + '<div class="ms__b">' +
             '<p class="ms__n">' + esc(m.name) + '</p>' +
             (m.role ? '<p class="ms__r">' + esc(m.role) + '</p>' : '') +
             '</div></div>';
    }).join('');
    reveal('team');
  }

  function reviews() {
    var items = arr('reviews');
    if (!items.length) return;
    $('#rvList').innerHTML = items.map(function (r) {
      return '<div class="rv__c"><p class="rv__t">' + esc(r.text) + '</p>' +
             '<p class="rv__m">' + esc(r.name) +
             (r.car ? ' <span>' + esc(r.car) + '</span>' : '') + '</p></div>';
    }).join('');
    reveal('reviews');
  }

  function faq() {
    var items = arr('faq');
    if (!items.length) return;
    /* Общий name делает аккордеон взаимоисключающим средствами HTML,
       а <details> остаётся доступным поиску по странице. */
    $('#faqList').innerHTML = items.map(function (f) {
      return '<details name="faqgrp"><summary>' + esc(f.q) + '</summary>' +
             '<p class="faq__a">' + esc(f.a) + '</p></details>';
    }).join('');
    reveal('faq', 'faq');
  }

  /* ============================================================
     КОНТАКТЫ
     ============================================================ */
  function chanUrl(v, kind) {
    if (!v) return '';
    var s = String(v).trim();
    if (/^https?:/i.test(s)) return s;
    var n = s.replace(/^@/, '');
    if (kind === 'telegram') return 'https://t.me/' + n;
    if (kind === 'max')      return 'https://max.ru/' + n;
    if (kind === 'vk')       return 'https://vk.com/' + n;
    if (kind === 'whatsapp') return 'https://wa.me/' + n.replace(/\D/g, '');
    return s;
  }

  function contacts() {
    var tel = String(get('business.phone')).replace(/[^\d+]/g, '');
    var rows = [];

    /* Адрес отдельной строкой не выводим — он уже на карточке карты,
       вместе с ориентиром. Две одинаковые строки подряд читаются
       как недоделка. */
    var addr = get('business.address');
    var lm = get('business.landmark');
    if (lm) {
      var lmEl = $('#mapLandmark');
      if (lmEl) { lmEl.textContent = lm; lmEl.hidden = false; }
    }

    if (get('business.hours')) {
      rows.push('<div class="inf"><span class="inf__k">Часы работы</span>' +
                '<span class="inf__v">' + esc(get('business.hours')) + '</span></div>');
    }
    if (tel) {
      rows.push('<div class="inf"><span class="inf__k">Телефон</span>' +
                '<span class="inf__v"><a href="tel:' + esc(tel) + '">' +
                esc(get('business.phoneDisplay')) + '</a></span></div>');
    }

    /* Блок работает и как вторая точка (адрес сверху, телефон снизу),
       и как просто второй номер (тогда телефон занимает главную
       строку, а пустого места под адрес не остаётся). */
    arr('business.extraLocations').forEach(function (l) {
      var t = String(l.phone || '').replace(/[^\d+]/g, '');
      var telHtml = t ? '<a href="tel:' + esc(t) + '">' + esc(l.phoneDisplay || t) + '</a>' : '';
      var main = l.address ? esc(l.address) : telHtml;
      if (!main) return;
      var sub = (l.address && telHtml) ? '<span class="inf__s">' + telHtml + '</span>' : '';
      rows.push('<div class="inf"><span class="inf__k">' + esc(l.label || 'Ещё точка') + '</span>' +
                '<span class="inf__v">' + main + '</span>' + sub + '</div>');
    });

    /* Мессенджеры. MAX идёт первым и выделен: WhatsApp в РФ работает
       нестабильно, поэтому единственным каналом связи его делать нельзя. */
    var chans = [
      { k: 'max',      t: 'MAX',      main: true },
      { k: 'telegram', t: 'Telegram' },
      { k: 'vk',       t: 'ВКонтакте' },
      { k: 'whatsapp', t: 'WhatsApp' }
    ].filter(function (c) { return !!get('business.' + c.k); });

    if (chans.length) {
      rows.push('<div class="chan">' + chans.map(function (c) {
        return '<a href="' + esc(chanUrl(get('business.' + c.k), c.k)) + '"' +
               ' target="_blank" rel="noopener"' + (c.main ? ' data-main' : '') + '>' +
               esc(c.t) + '</a>';
      }).join('') + '</div>');
    }

    /* Карточки в 2ГИС и на Яндекс.Картах: отзывам там верят больше,
       чем блоку «отзывы» на самом сайте. */
    var maps = [];
    if (get('business.map2gis'))   maps.push({ u: get('business.map2gis'),   t: '2ГИС' });
    if (get('business.mapYandex')) maps.push({ u: get('business.mapYandex'), t: 'Яндекс.Карты' });
    if (maps.length) {
      rows.push('<div class="inf"><span class="inf__k">Отзывы</span><span class="inf__v">' +
        maps.map(function (m) {
          return '<a href="' + esc(m.u) + '" target="_blank" rel="noopener">' + esc(m.t) + '</a>';
        }).join(' · ') + '</span></div>');
    }

    $('#info').innerHTML = rows.join('');

    /* Карта ссылкой, а не встроенным виджетом: страница работает
       без интернета и не тянет сторонние скрипты. */
    var q = get('business.mapQuery') || addr;
    var mapUrl = q ? 'https://yandex.ru/maps/?text=' + encodeURIComponent(q) : '';
    $$('#map, #sMap').forEach(function (a) {
      if (mapUrl) a.setAttribute('href', mapUrl); else a.hidden = true;
    });

    var chat = $('#sChat');
    if (chans.length && chat) {
      chat.setAttribute('href', chanUrl(get('business.' + chans[0].k), chans[0].k));
      chat.hidden = false;
    }
  }

  /* ============================================================
     ФОРМА ЗАЯВКИ
     Правила приёма — в form-relay.md. Менять здесь можно вёрстку
     и поля; нельзя — метод, формат тела, honeypot и блокировку кнопки.
     ============================================================ */
  var RELAY = 'https://hooks.neirolanding.ru/api/submit/';

  function form() {
    var f = $('#form');
    if (!f) return;

    var SITE_ID = get('business.formSiteId');

    /* Без site_id форма никуда не отправит заявку. Живой сайт
       с формой, которая молча теряет обращения, хуже, чем сайт
       без формы, — поэтому секции формы просто нет. */
    if (!SITE_ID) {
      f.remove();
      var ct = $('#ct');
      if (ct) ct.setAttribute('data-noform', '');
      return;
    }

    var pd = $('#fPd');

    /* aria-invalid держим в такт с :user-invalid, иначе скринридер
       объявит ошибку раньше, чем её увидит зрячий посетитель. */
    function syncAria(el) {
      if (!el || !el.matches) return;
      if (el.matches('input, textarea')) {
        el.setAttribute('aria-invalid', el.matches(':user-invalid') ? 'true' : 'false');
      }
    }
    f.addEventListener('blur', function (e) { syncAria(e.target); }, true);
    f.addEventListener('input', function (e) {
      if (e.target && e.target.hasAttribute && e.target.hasAttribute('aria-invalid')) syncAria(e.target);
    });

    /* :user-invalid не работает на чекбоксе так, как нужно, поэтому
       согласие проверяем руками — и только после попытки отправки. */
    pd.addEventListener('change', function () {
      if (pd.checked) f.removeAttribute('data-pd-bad');
    });

    f.addEventListener('submit', function (e) {
      e.preventDefault();

      if (!pd.checked) {
        f.setAttribute('data-pd-bad', '');
        pd.focus();
        return;
      }
      if (!f.checkValidity()) {
        var bad = f.querySelector(':invalid');
        $$('input, textarea', f).forEach(syncAria);
        if (bad) bad.focus();
        return;
      }

      var btn = f.querySelector('button[type="submit"]');
      var data = {};
      new FormData(f).forEach(function (v, k) { data[k] = v; });

      btn.disabled = true;
      $('#formFail').hidden = true;

      fetch(RELAY + SITE_ID, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      })
        .then(function (res) {
          if (!res.ok) throw new Error('bad_status');
          f.setAttribute('data-sent', '');
        })
        .catch(function () {
          /* Коды ошибок посетителю не разбираем: ему достаточно
             «не получилось, позвоните» и видимого телефона. */
          $('#formFail').hidden = false;
        })
        .finally(function () { btn.disabled = false; });
    });
  }

  /* ============================================================
     ПОДВАЛ И COOKIE
     ============================================================ */
  function footer() {
    var inn = get('legal.inn'), ogrn = get('legal.ogrn');
    var name = get('business.name');

    var lg = [];
    if (name) lg.push('<span>' + esc(name) + '</span>');
    if (inn)  lg.push('<span>ИНН ' + esc(inn) + '</span>');
    if (ogrn) lg.push('<span>ОГРН ' + esc(ogrn) + '</span>');
    $('#ftrLegal').innerHTML = lg.join('');

    var links = [];
    if (get('legal.policyUrl')) {
      links.push('<a href="' + esc(get('legal.policyUrl')) + '" target="_blank" rel="noopener">Политика обработки персональных данных</a>');
    }
    if (get('legal.offerUrl')) {
      links.push('<a href="' + esc(get('legal.offerUrl')) + '" target="_blank" rel="noopener">Договор-оферта</a>');
    }
    $('#ftrLinks').innerHTML = links.join('');

    $('#ftrCp').textContent = '© ' + new Date().getFullYear() + ' ' + name +
      (get('business.city') ? ', ' + get('business.city') : '');
  }

  function cookie() {
    var KEY = 'cookie-consent-v1', box = $('#ck');
    if (!box) return;
    var ok = false;
    try { ok = localStorage.getItem(KEY) === '1'; } catch (e) {}
    if (!ok) box.setAttribute('data-show', '');
    $('#ckOk').addEventListener('click', function () {
      try { localStorage.setItem(KEY, '1'); } catch (e) {}
      box.removeAttribute('data-show');
    });
  }

  function boot() {
    identity();
    nodes();
    viewSwitch();
    fork();
    services();
    features();
    process();
    prices();
    team();
    reviews();
    faq();
    contacts();
    form();
    footer();
    cookie();
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
