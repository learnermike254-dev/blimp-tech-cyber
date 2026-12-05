/* ==========================================================================
   BLIMP TECHNOLOGIES: script.js (vanilla JS, no dependencies)
   --------------------------------------------------------------------------
   CONTENTS
    0. CONFIG  <-- owner edits this
    1. Helpers
    2. Theme toggle
    3. Mobile navigation
    4. Smooth scroll with sticky-header offset
    5. Active nav link (IntersectionObserver)
    6. Scroll-reveal
    7. FAQ accordion
    8. Booking form: validation + WhatsApp / email hand-off
    9. Back-to-top, header shadow, live "open now", year
   ========================================================================== */
(function () {
  'use strict';

  /* 0. CONFIG ============================================================= */
  var CONFIG = {
    businessName: 'Blimp Technologies',

    // EDIT: WhatsApp number in INTERNATIONAL format, digits only (no +, spaces or dashes).
    // 0769 282 033  ->  254769282033
    whatsappNumber: '254769282033',

    // EDIT: the email address that receives booking requests sent by email.
    email: 'blimptechcyber@gmail.com',

    // EDIT: opening hours (24h clock). days: 0 = Sunday ... 6 = Saturday.
    hours: { days: [1, 2, 3, 4, 5, 6], open: 8, close: 19, timeZone: 'Africa/Nairobi' },

    // Bookings are also saved to MongoDB through the Vercel function in api/book.js.
    // Set to '' to turn saving off. Saving is skipped automatically on file:// (no server).
    apiEndpoint: '/api/book',

    // Cloudflare Turnstile (free spam check on the booking form).
    // Paste your Turnstile SITE key (public) here. Leave '' to switch it off.
    turnstileSiteKey: '',

    // Prices: paste the "Publish to web" CSV URL of your Google Sheet here.
    // Leave '' to use the prices hardcoded in index.html (also the fallback
    // if the sheet can't be reached). Sheet format: group,item,price — see README.
    pricesCsvUrl: 'https://docs.google.com/spreadsheets/d/e/2PACX-1vQAsASGlWiwlHnlaIyUYAWQhNSSJ48of3FgfREd7iVnhG6o7HJsStN5w7zbcHVPIDU2kfis-BWwh32_/pub?output=csv',

    // EDIT: what we promise after a request is sent
    followUpText: 'Our team will contact you shortly to confirm the price and time.'
  };

  /* 1. HELPERS ============================================================ */
  function $(sel, ctx) { return (ctx || document).querySelector(sel); }
  function $$(sel, ctx) { return Array.prototype.slice.call((ctx || document).querySelectorAll(sel)); }
  var reduceMotion = !!(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
  var header = $('.site-header');
  function headerHeight() { return header ? header.offsetHeight : 72; }
  function safeStorage(action, key, value) {
    try {
      if (action === 'get') { return window.localStorage.getItem(key); }
      window.localStorage.setItem(key, value);
    } catch (e) { /* storage unavailable (private mode / file://) - ignore */ }
    return null;
  }

  var closeNav = function () {}; // replaced by initNav

  /* 1b. WHATSAPP LINKS: one number, everywhere ============================
     Every <a data-whatsapp> on the page gets its href from CONFIG.whatsappNumber.
     Optional data-whatsapp-text="..." pre-fills the chat message.            */
  function initWhatsapp() {
    $$('a[data-whatsapp]').forEach(function (a) {
      var text = a.getAttribute('data-whatsapp-text');
      a.setAttribute('href', 'https://wa.me/' + CONFIG.whatsappNumber + (text ? '?text=' + encodeURIComponent(text) : ''));
    });
  }

  /* 2. THEME TOGGLE ======================================================= */
  function initTheme() {
    var root = document.documentElement;
    var btn = $('[data-theme-toggle]');
    var stored = safeStorage('get', 'blimp-theme');
    var prefersDark = !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);

    function apply(theme) {
      root.setAttribute('data-theme', theme);
      var meta = $('meta[name="theme-color"]');
      if (meta) { meta.setAttribute('content', theme === 'dark' ? '#081125' : '#0a1a3a'); }
      if (btn) {
        btn.setAttribute('aria-pressed', theme === 'dark' ? 'true' : 'false');
        btn.setAttribute('aria-label', theme === 'dark' ? 'Switch to light mode' : 'Switch to dark mode');
      }
    }

    apply(stored === 'dark' || stored === 'light' ? stored : (prefersDark ? 'dark' : 'light'));

    if (btn) {
      btn.addEventListener('click', function () {
        var next = root.getAttribute('data-theme') === 'dark' ? 'light' : 'dark';
        apply(next);
        safeStorage('set', 'blimp-theme', next);
      });
    }
  }

  /* 3. MOBILE NAVIGATION ================================================== */
  function initNav() {
    var toggle = $('[data-nav-toggle]');
    var nav = $('#primary-nav');
    if (!toggle || !nav) { return; }
    var desktop = window.matchMedia ? window.matchMedia('(min-width: 64em)') : null;
    var scrollLockEls = [document.documentElement, document.body];

    function isOpen() { return nav.classList.contains('is-open'); }

    function open() {
      nav.classList.add('is-open');
      toggle.setAttribute('aria-expanded', 'true');
      toggle.setAttribute('aria-label', 'Close menu');
      scrollLockEls.forEach(function (el) { el.classList.add('no-scroll'); });
      var first = $('a', nav);
      if (first) { first.focus({ preventScroll: true }); }
    }

    closeNav = function (returnFocus) {
      if (!isOpen()) { return; }
      nav.classList.remove('is-open');
      toggle.setAttribute('aria-expanded', 'false');
      toggle.setAttribute('aria-label', 'Open menu');
      scrollLockEls.forEach(function (el) { el.classList.remove('no-scroll'); });
      if (returnFocus) { toggle.focus({ preventScroll: true }); }
    };

    toggle.addEventListener('click', function () { if (isOpen()) { closeNav(true); } else { open(); } });

    // Close when any nav link is chosen
    $$('a', nav).forEach(function (a) { a.addEventListener('click', function () { closeNav(false); }); });

    document.addEventListener('keydown', function (e) {
      if (!isOpen()) { return; }
      if (e.key === 'Escape' || e.key === 'Esc') { e.preventDefault(); closeNav(true); return; }
      if (e.key === 'Tab') { // keep keyboard focus inside the open menu
        var items = $$('a[href], button', header).filter(function (el) { return el.getClientRects().length > 0; });
        if (!items.length) { return; }
        var first = items[0], last = items[items.length - 1];
        if (e.shiftKey && document.activeElement === first) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    });

    // Reset when the viewport grows to desktop layout
    if (desktop) {
      var onChange = function (ev) { if (ev.matches) { closeNav(false); } };
      if (desktop.addEventListener) { desktop.addEventListener('change', onChange); }
      else if (desktop.addListener) { desktop.addListener(onChange); }
    }
  }

  /* 4. SMOOTH SCROLL ====================================================== */
  function initSmoothScroll() {
    document.addEventListener('click', function (e) {
      var a = e.target.closest ? e.target.closest('a[href^="#"]') : null;
      if (!a) { return; }
      var hash = a.getAttribute('href');
      if (!hash || hash.length < 2) {
        if (hash === '#top') { e.preventDefault(); window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' }); }
        return;
      }
      var target = document.getElementById(hash.slice(1));
      if (!target) { return; }
      e.preventDefault();
      closeNav(false);
      // wait a frame so the scroll-lock is released before measuring
      window.requestAnimationFrame(function () {
        var top = target.getBoundingClientRect().top + window.pageYOffset - headerHeight() + 1;
        window.scrollTo({ top: Math.max(top, 0), behavior: reduceMotion ? 'auto' : 'smooth' });
        try { window.history.pushState(null, '', hash); } catch (err) { /* file:// may block pushState */ }
        if (!target.hasAttribute('tabindex')) { target.setAttribute('tabindex', '-1'); }
        target.focus({ preventScroll: true });
      });
    });
  }

  /* 5. ACTIVE NAV LINK ==================================================== */
  function initActiveNav() {
    if (!('IntersectionObserver' in window)) { return; }
    var links = $$('.nav__link');
    var map = {};
    links.forEach(function (l) { map[l.getAttribute('href').slice(1)] = l; });
    var sections = Object.keys(map).map(function (id) { return document.getElementById(id); }).filter(Boolean);
    if (!sections.length) { return; }

    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (entry) {
        if (!entry.isIntersecting) { return; }
        links.forEach(function (l) { l.classList.remove('is-active'); l.removeAttribute('aria-current'); });
        var active = map[entry.target.id];
        if (active) { active.classList.add('is-active'); active.setAttribute('aria-current', 'true'); }
      });
    }, { rootMargin: '-45% 0px -50% 0px', threshold: 0 });
    sections.forEach(function (s) { io.observe(s); });

    // Clear highlight when back in the hero
    var hero = $('.hero');
    if (hero) {
      new IntersectionObserver(function (en) {
        if (en[0].isIntersecting) { links.forEach(function (l) { l.classList.remove('is-active'); l.removeAttribute('aria-current'); }); }
      }, { rootMargin: '-40% 0px -40% 0px' }).observe(hero);
    }
  }

  /* 6. SCROLL-REVEAL ====================================================== */
  function initReveal() {
    var els = $$('[data-reveal]');
    if (!els.length || reduceMotion || !('IntersectionObserver' in window)) { return; }
    var seen = new WeakMap();
    els.forEach(function (el) {
      var parent = el.parentNode;
      var index = seen.get(parent) || 0;
      seen.set(parent, index + 1);
      el.style.transitionDelay = Math.min(index, 5) * 80 + 'ms';
      el.classList.add('reveal');
    });
    var io = new IntersectionObserver(function (entries, obs) {
      entries.forEach(function (entry) {
        if (entry.isIntersecting) { entry.target.classList.add('is-visible'); obs.unobserve(entry.target); }
      });
    }, { threshold: 0.12, rootMargin: '0px 0px -40px 0px' });
    els.forEach(function (el) { io.observe(el); });
  }

  /* 7. FAQ ACCORDION ====================================================== */
  // Uses native <details>/<summary> (keyboard accessible by default).
  // Enhancement: single-open behaviour. Set SINGLE_OPEN = false for multi-open.
  function initFaq() {
    var SINGLE_OPEN = true;
    var items = $$('.faq__item');
    items.forEach(function (item) {
      item.addEventListener('toggle', function () {
        if (!SINGLE_OPEN || !item.open) { return; }
        items.forEach(function (other) { if (other !== item && other.open) { other.open = false; } });
      });
    });
  }

  /* 8. BOOKING FORM ======================================================= */
  function initBooking() {
    var form = $('#booking-form');
    if (!form) { return; }

    var fields = {
      name: $('#name'), phone: $('#phone'), service: $('#service'),
      date: $('#date'), time: $('#time'), message: $('#message')
    };
    var summary = $('#form-summary');
    var success = $('#form-success');
    var successName = $('[data-success-name]');
    var successText = $('[data-success-text]');
    var retryLink = $('[data-retry-link]');
    var newBtn = $('[data-new-request]');
    var lastChannel = 'whatsapp';
    var lastWhatsappUrl = '';
    var lastMailto = '';

    /* ---- Cloudflare Turnstile (optional; only loads when a site key is set) ---- */
    var tsBox = $('#turnstile-box');
    var tsToken = '';
    var tsId = null;
    var tsRequired = !!(CONFIG.turnstileSiteKey && tsBox);
    function tsError(msg) { var el = $('#turnstile-error'); if (el) { el.textContent = msg; } }
    if (tsRequired) {
      tsBox.hidden = false;
      window.__blimpTurnstileReady = function () {
        if (!window.turnstile) { tsRequired = false; tsBox.hidden = true; return; }
        try {
          tsId = window.turnstile.render('#turnstile-widget', {
            sitekey: CONFIG.turnstileSiteKey,
            callback: function (t) { tsToken = t; tsError(''); },
            'expired-callback': function () { tsToken = ''; },
            // Widget failed (network, key problem): don't lock visitors out of WhatsApp/email.
            'error-callback': function () { tsToken = ''; tsRequired = false; tsBox.hidden = true; }
          });
        } catch (err) {
          tsRequired = false;
          tsBox.hidden = true;
        }
      };
      var tsScript = document.createElement('script');
      tsScript.src = 'https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=__blimpTurnstileReady';
      tsScript.async = true;
      tsScript.defer = true;
      // If the script is blocked (ad-blocker, offline) don't lock the visitor out of WhatsApp/email.
      tsScript.onerror = function () { tsRequired = false; tsBox.hidden = true; };
      document.head.appendChild(tsScript);
    }

    // Prevent past dates in the date picker
    if (fields.date) {
      var t = new Date();
      fields.date.min = t.getFullYear() + '-' + pad(t.getMonth() + 1) + '-' + pad(t.getDate());
    }
    function pad(n) { return (n < 10 ? '0' : '') + n; }

    /* ---- validators: return an error string, or '' when valid ---- */
    var validators = {
      name: function (v) {
        v = v.trim();
        if (!v) { return 'Please enter your full name.'; }
        if (v.length < 2 || /^[\d\s\W]+$/.test(v)) { return 'Please enter a valid name (at least 2 letters).'; }
        return '';
      },
      phone: function (v) {
        var cleaned = v.replace(/[\s\-().]/g, '');
        if (!cleaned) { return 'Please enter your phone number so we can reach you.'; }
        // Kenyan mobile: 07xx / 01xx xxx xxx, +2547xx / +2541xx, or 2547xx
        if (!/^(?:\+?254|0)[17]\d{8}$/.test(cleaned)) { return 'Enter a valid Kenyan mobile number, e.g. 0712 345 678.'; }
        return '';
      },
      service: function (v) { return v ? '' : 'Please choose a service category.'; },
      date: function (v) {
        if (!v) { return ''; }
        var parts = v.split('-');
        var d = new Date(+parts[0], +parts[1] - 1, +parts[2]);
        var today = new Date(); today.setHours(0, 0, 0, 0);
        if (isNaN(d.getTime())) { return 'Please enter a valid date.'; }
        if (d < today) { return 'Please choose today or a future date.'; }
        if (CONFIG.hours.days.indexOf(d.getDay()) === -1) { return "We're closed on Sundays. Please pick Monday to Saturday."; }
        return '';
      }
    };

    function errorEl(key) { return $('#' + key + '-error'); }

    function showError(key, msg) {
      var input = fields[key], out = errorEl(key);
      if (!input || !out) { return; }
      out.textContent = msg;
      if (msg) { input.setAttribute('aria-invalid', 'true'); } else { input.removeAttribute('aria-invalid'); }
    }

    function validateField(key) {
      if (!validators[key] || !fields[key]) { return ''; }
      var msg = validators[key](fields[key].value || '');
      showError(key, msg);
      return msg;
    }

    // Validate on blur, and re-validate live once a field has been flagged
    Object.keys(validators).forEach(function (key) {
      var input = fields[key];
      if (!input) { return; }
      input.addEventListener('blur', function () { validateField(key); });
      var evt = input.tagName === 'SELECT' || input.type === 'date' ? 'change' : 'input';
      input.addEventListener(evt, function () {
        if (input.getAttribute('aria-invalid') === 'true') { validateField(key); }
      });
    });

    // Remember which button was used (WhatsApp vs email)
    $$('button[type="submit"]', form).forEach(function (b) {
      b.addEventListener('click', function () { lastChannel = b.getAttribute('data-channel') || 'whatsapp'; });
    });

    /* ---- build messages ---- */
    function formatDate(v) {
      if (!v) { return ''; }
      var p = v.split('-');
      var d = new Date(+p[0], +p[1] - 1, +p[2]);
      try { return d.toLocaleDateString('en-KE', { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' }); }
      catch (e) { return v; }
    }

    function buildText(data) {
      var lines = [
        'Hello ' + CONFIG.businessName + '! I would like to book a service.',
        '',
        'Name: ' + data.name,
        'Phone: ' + data.phone,
        'Service: ' + data.service
      ];
      var when = [formatDate(data.date), data.time].filter(Boolean).join(', ');
      if (when) { lines.push('Preferred date/time: ' + when); }
      if (data.message) { lines.push('Details: ' + data.message); }
      return lines.join('\n');
    }

    // Fire-and-forget save to /api/book. Never blocks or breaks the WhatsApp/email hand-off.
    function saveBooking(data, channel) {
      if (!CONFIG.apiEndpoint || window.location.protocol === 'file:' || !window.fetch) { return; }
      try {
        window.fetch(CONFIG.apiEndpoint, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          keepalive: true,
          body: JSON.stringify({
            name: data.name, phone: data.phone, service: data.service,
            date: data.date, time: data.time, message: data.message,
            channel: channel,
            turnstileToken: tsToken,
            website: $('#website') ? $('#website').value : ''
          })
        }).catch(function () { /* ignore: visitor still reaches us via WhatsApp/email */ });
      } catch (err) { /* ignore */ }
    }

    function whatsappUrl(text) { return 'https://wa.me/' + CONFIG.whatsappNumber + '?text=' + encodeURIComponent(text); }
    function mailtoUrl(text, service) {
      return 'mailto:' + CONFIG.email + '?subject=' + encodeURIComponent('Booking request: ' + service) + '&body=' + encodeURIComponent(text);
    }

    /* ---- submit ---- */
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var channel = (e.submitter && e.submitter.getAttribute('data-channel')) || lastChannel || 'whatsapp';

      var firstInvalid = null, count = 0;
      Object.keys(validators).forEach(function (key) {
        if (validateField(key)) { count++; if (!firstInvalid) { firstInvalid = fields[key]; } }
      });

      if (tsRequired && !tsToken) {
        count++;
        tsError('Please complete the security check.');
        if (!firstInvalid) { firstInvalid = tsBox; }
      }

      if (count) {
        if (summary) { summary.textContent = 'Please fix ' + count + (count === 1 ? ' field' : ' fields') + ' below and try again.'; }
        if (firstInvalid) { firstInvalid.focus(); }
        return;
      }
      if (summary) { summary.textContent = ''; }

      var data = {
        name: fields.name.value.trim(),
        phone: fields.phone.value.trim(),
        service: fields.service.value,
        date: fields.date ? fields.date.value : '',
        time: fields.time ? fields.time.value : '',
        message: fields.message ? fields.message.value.trim() : ''
      };
      var text = buildText(data);
      lastWhatsappUrl = whatsappUrl(text);
      lastMailto = mailtoUrl(text, data.service);

      // Hand off first so we know whether the window actually opened (popup blockers).
      var opened = true;
      if (channel === 'email') {
        window.location.href = lastMailto;
      } else {
        var w = window.open(lastWhatsappUrl, '_blank');
        if (w) { try { w.opener = null; } catch (err) { /* ignore */ } }
        else { opened = false; }
      }

      // Show success state
      if (successName) { successName.textContent = data.name.split(/\s+/)[0]; }
      if (successText) {
        successText.innerHTML = '';
        successText.appendChild(document.createTextNode(
          (channel === 'email'
            ? 'Your email is ready in your mail app. Press Send to deliver it. '
            : opened
              ? 'We opened WhatsApp with your details. Press Send to deliver your request. '
              : 'Your browser blocked the WhatsApp window. Tap the button below to open it. ') + CONFIG.followUpText));
      }
      if (retryLink) {
        retryLink.textContent = channel === 'email' ? 'Open email again' : (opened ? 'Open WhatsApp again' : 'Open WhatsApp');
        retryLink.setAttribute('href', channel === 'email' ? lastMailto : lastWhatsappUrl);
        if (channel === 'email') { retryLink.removeAttribute('target'); } else { retryLink.setAttribute('target', '_blank'); }
      }
      form.hidden = true;
      if (success) { success.hidden = false; success.focus(); }

      saveBooking(data, channel);
      // Turnstile tokens are single-use: fetch a fresh one for the next request
      if (tsId !== null && window.turnstile) { tsToken = ''; try { window.turnstile.reset(tsId); } catch (err) { /* ignore */ } }
    });

    if (newBtn) {
      newBtn.addEventListener('click', function () {
        form.reset();
        Object.keys(fields).forEach(function (k) { showError(k, ''); });
        if (success) { success.hidden = true; }
        form.hidden = false;
        if (fields.name) { fields.name.focus(); }
      });
    }

    // "Book this service" links on the service cards pre-select the category
    $$('[data-service]').forEach(function (link) {
      link.addEventListener('click', function () {
        var val = link.getAttribute('data-service');
        // Reset first (if the success panel is showing), then pre-select, so the value survives.
        if (form.hidden && newBtn) { newBtn.click(); }
        if (fields.service) { fields.service.value = val; if (fields.service.value !== val) { fields.service.selectedIndex = 0; } }
      });
    });
  }

  /* 8b. LIVE PRICES (optional Google Sheet) ================================
     Fetches a published Google Sheet as CSV and replaces each price card's
     list. The prices hardcoded in index.html remain as the fallback: on any
     failure (offline, file://, unpublished sheet) nothing changes.          */
  function parseCsv(text) {
    var rows = [], row = [], field = '', inQ = false;
    for (var i = 0; i < text.length; i++) {
      var c = text.charAt(i);
      if (inQ) {
        if (c === '"') { if (text.charAt(i + 1) === '"') { field += '"'; i++; } else { inQ = false; } }
        else { field += c; }
      } else if (c === '"') { inQ = true; }
      else if (c === ',') { row.push(field); field = ''; }
      else if (c === '\n' || c === '\r') {
        if (c === '\r' && text.charAt(i + 1) === '\n') { i++; }
        row.push(field); field = '';
        if (row.length > 1 || row[0] !== '') { rows.push(row); }
        row = [];
      } else { field += c; }
    }
    if (field !== '' || row.length) { row.push(field); rows.push(row); }
    return rows;
  }

  function initPrices() {
    var url = CONFIG.pricesCsvUrl;
    if (!url || !window.fetch) { return; }

    // Hide the price lists until live data arrives (or we fall back). visibility
    // keeps the layout space, so there's no flash of fallback prices and no CLS.
    var pricingSection = $('#pricing');
    if (pricingSection) { pricingSection.classList.add('prices-loading'); }
    function revealPrices() { if (pricingSection) { pricingSection.classList.remove('prices-loading'); } }

    // Don't leave prices hidden forever if the sheet hangs
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? window.setTimeout(function () { ctrl.abort(); }, 8000) : null;

    window.fetch(url, { cache: 'no-store', signal: ctrl ? ctrl.signal : undefined }).then(function (r) {
      if (!r.ok) { throw new Error('HTTP ' + r.status); }
      return r.text();
    }).then(function (text) {
      if (!text) { throw new Error('empty sheet'); }
      var rows = parseCsv(text);
      if (!rows.length) { throw new Error('no rows'); }

      // Optional header row: group,item,price (any order, extra columns ignored)
      var head = rows[0].map(function (c) { return c.trim().toLowerCase(); });
      var gi = head.indexOf('group'), ii = head.indexOf('item'), pi = head.indexOf('price');
      if (gi !== -1 && ii !== -1 && pi !== -1) { rows.shift(); }
      else { gi = 0; ii = 1; pi = 2; }

      // Map each existing card to its list, keyed by the card's <h3> text.
      // Groups in the sheet that match no card get a new card appended to the grid.
      var grid = $('.grid--pricing');
      var cards = {};
      $$('.price-card').forEach(function (card) {
        var h = card.querySelector('h3');
        var list = card.querySelector('.price-list');
        if (h && list) { cards[h.textContent.trim().toLowerCase()] = list; }
      });

      function listFor(group) {
        var key = group.toLowerCase();
        if (cards[key]) { return cards[key]; }
        if (!grid) { return null; }
        var card = document.createElement('article');
        card.className = 'card price-card';
        var h = document.createElement('h3');
        h.textContent = group;
        var ul = document.createElement('ul');
        ul.className = 'price-list';
        ul.setAttribute('role', 'list');
        card.appendChild(h);
        card.appendChild(ul);
        grid.appendChild(card);
        cards[key] = ul;
        return ul;
      }

      var touched = {};
      rows.forEach(function (r) {
        var group = (r[gi] || '').trim(), item = (r[ii] || '').trim(), price = (r[pi] || '').trim();
        var key = group.toLowerCase();
        var list = group ? listFor(group) : null;
        if (!list || !item || !price) { return; }
        if (!touched[key]) { list.innerHTML = ''; touched[key] = true; }
        var li = document.createElement('li');
        var span = document.createElement('span');
        span.textContent = item;
        var strong = document.createElement('strong');
        strong.className = 'price';
        strong.textContent = price;
        li.appendChild(span);
        li.appendChild(strong);
        list.appendChild(li);
      });
      if (timer) { window.clearTimeout(timer); }
      revealPrices();
    }).catch(function () {
      if (timer) { window.clearTimeout(timer); }
      revealPrices(); // keep the prices hardcoded in index.html
    });
  }

  /* 9. SMALL EXTRAS ======================================================= */
  function initExtras() {
    // Back to top + header shadow
    var topBtn = $('[data-back-to-top]');
    var ticking = false;
    function onScroll() {
      var y = window.pageYOffset || document.documentElement.scrollTop;
      if (header) { header.classList.toggle('is-scrolled', y > 8); }
      if (topBtn) { topBtn.classList.toggle('is-visible', y > 700); }
      ticking = false;
    }
    window.addEventListener('scroll', function () {
      if (!ticking) { ticking = true; window.requestAnimationFrame(onScroll); }
    }, { passive: true });
    onScroll();
    if (topBtn) {
      topBtn.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: reduceMotion ? 'auto' : 'smooth' });
        var skip = $('.brand');
        if (skip) { skip.focus({ preventScroll: true }); }
      });
    }

    // Footer year
    $$('[data-year]').forEach(function (el) { el.textContent = new Date().getFullYear(); });

    // Live "Open now" status in the hero trust strip
    var statusEls = $$('[data-open-status]');
    if (statusEls.length && window.Intl && Intl.DateTimeFormat) {
      try {
        var h = CONFIG.hours;
        var parts = new Intl.DateTimeFormat('en-GB', { timeZone: h.timeZone, weekday: 'short', hour: 'numeric', minute: 'numeric', hour12: false }).formatToParts(new Date());
        var dayMap = { Sun: 0, Mon: 1, Tue: 2, Wed: 3, Thu: 4, Fri: 5, Sat: 6 };
        var names = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
        var day = 0, hour = 0, min = 0;
        parts.forEach(function (p) {
          if (p.type === 'weekday') { day = dayMap[p.value]; }
          if (p.type === 'hour') { hour = parseInt(p.value, 10) % 24; }
          if (p.type === 'minute') { min = parseInt(p.value, 10); }
        });
        var now = hour + min / 60;
        var isOpenDay = h.days.indexOf(day) !== -1;
        function fmt(hr) { var h12 = hr % 12 === 0 ? 12 : hr % 12; return h12 + ':00 ' + (hr < 12 ? 'AM' : 'PM'); }
        var text;
        if (isOpenDay && now >= h.open && now < h.close) {
          text = 'Open now · closes ' + fmt(h.close) + ' · Walk-ins welcome';
        } else if (isOpenDay && now < h.open) {
          text = 'Opens today at ' + fmt(h.open);
        } else {
          var next = day, i = 0;
          do { next = (next + 1) % 7; i++; } while (h.days.indexOf(next) === -1 && i < 8);
          text = 'Closed now · opens ' + (i === 1 ? 'tomorrow' : names[next]) + ' ' + fmt(h.open);
        }
        statusEls.forEach(function (el) { el.textContent = text; });
      } catch (err) { /* keep the static fallback text */ }
    }
  }

  /* BOOT ================================================================== */
  function boot() {
    initWhatsapp();
    initTheme();
    initNav();
    initSmoothScroll();
    initActiveNav();
    initReveal();
    initFaq();
    initBooking();
    initPrices();
    initExtras();
    initServiceWorker();
  }

  /* 10. OFFLINE FALLBACK ====================================================
     Registers sw.js, which serves offline.html (maintenance page + dino game)
     whenever the network or server can't be reached. No-op on file://. */
  function initServiceWorker() {
    if (!('serviceWorker' in navigator) || location.protocol.indexOf('http') !== 0) { return; }
    window.addEventListener('load', function () {
      navigator.serviceWorker.register('sw.js').catch(function () { /* offline support is best-effort */ });
    });
  }
  if (document.readyState === 'loading') { document.addEventListener('DOMContentLoaded', boot); } else { boot(); }
})();
