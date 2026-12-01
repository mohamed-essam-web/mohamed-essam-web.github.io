/* Northline Dental — front-end logic.
   Talks to the ASP.NET Core API when <html data-api-base="https://..."> is set,
   and falls back to an identical in-browser mock so the GitHub Pages version works. */
(function () {
  'use strict';

  /* ---------- nav + reveal (both pages) ---------- */
  var nav = document.getElementById('nav');
  var burger = document.getElementById('burger');
  if (burger) burger.addEventListener('click', function () {
    nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', nav.classList.contains('open') ? 'true' : 'false');
  });
  document.querySelectorAll('.nav ul a').forEach(function (a) {
    a.addEventListener('click', function () { if (nav) nav.classList.remove('open'); });
  });
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (entries) {
    entries.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.12 }) : null;
  document.querySelectorAll('.reveal').forEach(function (el) { io ? io.observe(el) : el.classList.add('in'); });

  /* ---------- booking page ---------- */
  var svcChoices = document.getElementById('svcChoices');
  if (!svcChoices) return;

  var API_BASE = (document.documentElement.dataset.apiBase || '').replace(/\/$/, '');
  var LS_KEY = 'northline.appointments';

  var MOCK = {
    services: [
      { id: 1, name: 'Check-up & hygiene', priceFrom: 450, durationMinutes: 45, note: 'Exam, X-rays if needed, scale and polish' },
      { id: 2, name: 'Teeth whitening', priceFrom: 3200, durationMinutes: 90, note: 'In-chair whitening with shade tracking' },
      { id: 3, name: 'Implants & crowns', priceFrom: 14500, durationMinutes: 90, note: 'Consultation and scan for a single implant' },
      { id: 4, name: 'Fillings & root canals', priceFrom: 1100, durationMinutes: 60, note: 'Pain-managed, single visit for most cases' },
      { id: 5, name: "Children's dentistry", priceFrom: 350, durationMinutes: 30, note: 'First visit, sealants and fluoride' },
      { id: 6, name: 'Emergency care', priceFrom: 600, durationMinutes: 45, note: 'Pain, swelling or a broken tooth' }
    ],
    dentists: [
      { id: 1, name: 'Dr. Salma Fathy', speciality: 'Restorative & endodontics', days: [0, 1, 2, 3] },
      { id: 2, name: 'Dr. Nour Hassan', speciality: 'Cosmetic dentistry', days: [1, 2, 3, 4, 6] },
      { id: 3, name: 'Dr. Yara Mansour', speciality: 'Paediatric dentistry', days: [0, 2, 4, 6] },
      { id: 0, name: 'First available', speciality: 'We pick the earliest slot', days: [0, 1, 2, 3, 4, 6] }
    ]
  };

  function api(path, opts) {
    if (!API_BASE) return Promise.reject(new Error('local-mode'));
    return fetch(API_BASE + path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}))
      .then(function (r) { if (!r.ok) throw new Error('api ' + r.status); return r.json(); });
  }

  var state = { service: null, dentist: null, date: null, slot: null, services: [], dentists: [] };

  function setMode(connected) {
    var t = document.getElementById('modeText');
    t.textContent = connected ? 'Connected to the live API' : 'Local preview - in-browser mock of the API';
    document.querySelector('#mode i').style.background = connected ? '#2fae7d' : '#e8a33d';
  }

  function money(n) { return n.toLocaleString('en-US') + ' EGP'; }

  function loadCatalog() {
    return Promise.all([api('/api/services'), api('/api/dentists')])
      .then(function (res) { state.services = res[0]; state.dentists = res[1]; setMode(true); })
      .catch(function () { state.services = MOCK.services; state.dentists = MOCK.dentists; setMode(false); })
      .then(renderServices);
  }

  function renderServices() {
    svcChoices.innerHTML = state.services.map(function (s) {
      return '<button type="button" class="choice" data-id="' + s.id + '">' +
        '<b>' + s.name + '</b><small>' + (s.note || s.description || '') + '</small>' +
        '<span class="p">From ' + money(s.priceFrom) + ' · ' + s.durationMinutes + ' min</span></button>';
    }).join('');
    svcChoices.querySelectorAll('.choice').forEach(function (b) {
      b.addEventListener('click', function () {
        svcChoices.querySelectorAll('.choice').forEach(function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        state.service = state.services.find(function (s) { return String(s.id) === b.dataset.id; });
        document.getElementById('toStep2').disabled = false;
        if (!state.dentists.length) return;
        renderDentists();
      });
    });
  }

  function renderDentists() {
    var box = document.getElementById('docChoices');
    box.innerHTML = state.dentists.map(function (d) {
      return '<button type="button" class="choice" data-id="' + d.id + '"><b>' + d.name + '</b><small>' + d.speciality + '</small></button>';
    }).join('');
    box.querySelectorAll('.choice').forEach(function (b) {
      b.addEventListener('click', function () {
        box.querySelectorAll('.choice').forEach(function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        state.dentist = state.dentists.find(function (d) { return String(d.id) === b.dataset.id; });
        state.slot = null;
        renderSlots();
      });
    });
    if (!state.date) buildDays();
  }

  function buildDays() {
    var box = document.getElementById('days');
    box.innerHTML = '';
    var today = new Date();
    for (var i = 0; i < 14; i++) {
      var d = new Date(today.getFullYear(), today.getMonth(), today.getDate() + i);
      var dow = d.getDay();
      var closed = dow === 5 || (dow === 6 && d.getHours() > 16);
      if (closed) continue;
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'day';
      b.dataset.date = d.toISOString().slice(0, 10);
      b.innerHTML = '<b>' + d.getDate() + '</b><small>' + d.toLocaleDateString('en-GB', { weekday: 'short' }) + '</small>';
      b.addEventListener('click', function (ev) {
        box.querySelectorAll('.day').forEach(function (x) { x.classList.remove('sel'); });
        ev.currentTarget.classList.add('sel');
        state.date = ev.currentTarget.dataset.date;
        state.slot = null;
        renderSlots();
      });
      box.appendChild(b);
    }
  }

  function slotTimes() {
    var out = [], h = 9, m = 0;
    while (h < 19) {
      if (!(h === 13)) out.push(String(h).padStart(2, '0') + ':' + String(m).padStart(2, '0'));
      m += 45; if (m >= 60) { h += Math.floor(m / 60); m = m % 60; }
    }
    return out;
  }

  function hash(str) { var h = 0; for (var i = 0; i < str.length; i++) h = (h * 31 + str.charCodeAt(i)) % 100000; return h; }

  function bookedKeys() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || '[]').map(function (a) { return a.key; }); } catch (e) { return []; }
  }

  function availability(date, dentistId) {
    var taken = bookedKeys();
    return slotTimes().map(function (t) {
      var key = date + '|' + dentistId + '|' + t;
      var free = hash(key) % 5 !== 0 && taken.indexOf(key) === -1;
      return { time: t, available: free, key: key };
    });
  }

  function renderSlots() {
    var box = document.getElementById('slots');
    var hint = document.getElementById('slotHint');
    if (!state.dentist || !state.date) {
      box.innerHTML = '<p class="hint" style="grid-column:1/-1">Choose a dentist and a day to see open times.</p>';
      hint.textContent = '';
      return;
    }
    var slots = availability(state.date, state.dentist.id);
    hint.textContent = '· ' + slots.filter(function (s) { return s.available; }).length + ' open on ' + state.date;
    box.innerHTML = slots.map(function (s) {
      return '<button type="button" class="slot" data-time="' + s.time + '"' + (s.available ? '' : ' disabled') + '>' + s.time + '</button>';
    }).join('');
    box.querySelectorAll('.slot:not(:disabled)').forEach(function (b) {
      b.addEventListener('click', function () {
        box.querySelectorAll('.slot').forEach(function (x) { x.classList.remove('sel'); });
        b.classList.add('sel');
        state.slot = b.dataset.time;
        document.getElementById('toStep3').disabled = false;
      });
    });
    document.getElementById('toStep3').disabled = true;
  }

  function goStep(n) {
    [1, 2, 3, 4].forEach(function (i) { document.getElementById('panel' + i).hidden = i !== n; });
    document.querySelectorAll('.step-chip').forEach(function (c) {
      c.classList.toggle('active', Number(c.dataset.step) <= Math.min(n, 3));
    });
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function prettyDate(iso) {
    var d = new Date(iso + 'T00:00:00');
    return d.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' });
  }

  function summaryHtml() {
    return [
      ['Treatment', state.service.name],
      ['Dentist', state.dentist.name],
      ['When', prettyDate(state.date) + ' at ' + state.slot],
      ['Duration', state.service.durationMinutes + ' minutes'],
      ['From', money(state.service.priceFrom)]
    ].map(function (r) { return '<div><span>' + r[0] + '</span><span>' + r[1] + '</span></div>'; }).join('');
  }

  document.getElementById('toStep2').addEventListener('click', function () { renderDentists(); goStep(2); });
  document.getElementById('back1').addEventListener('click', function () { goStep(1); });
  document.getElementById('toStep3').addEventListener('click', function () {
    document.getElementById('summary').innerHTML = summaryHtml();
    goStep(3);
  });
  document.getElementById('back2').addEventListener('click', function () { goStep(2); });

  document.getElementById('bookForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    var name = document.getElementById('name').value.trim();
    var phone = document.getElementById('phone').value.trim();
    var email = document.getElementById('email').value.trim();
    var bad = [];
    if (name.length < 3) bad.push('name');
    if (!/^[0-9+\s()-]{8,}$/.test(phone)) bad.push('phone');
    if (email && !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) bad.push('email');
    ['name', 'phone', 'email'].forEach(function (id) {
      var el = document.getElementById(id);
      el.style.borderColor = bad.indexOf(id) > -1 ? '#d64545' : '';
    });
    if (bad.length) { document.getElementById(bad[0]).focus(); return; }

    var payload = {
      serviceId: state.service.id, dentistId: state.dentist.id,
      date: state.date, time: state.slot,
      patientName: name, phone: phone, email: email,
      notes: document.getElementById('notes').value.trim(),
      isNewPatient: document.getElementById('patient').value === 'new'
    };
    var btn = document.getElementById('confirmBtn');
    btn.disabled = true; btn.textContent = 'Booking…';

    api('/api/appointments', { method: 'POST', body: JSON.stringify(payload) })
      .catch(function () {
        var ref = 'ND-' + String(Math.floor(1000 + Math.random() * 9000));
        try {
          var all = JSON.parse(localStorage.getItem(LS_KEY) || '[]');
          all.push({ key: state.date + '|' + state.dentist.id + '|' + state.slot, ref: ref, name: name, service: state.service.name, date: state.date, time: state.slot });
          localStorage.setItem(LS_KEY, JSON.stringify(all));
        } catch (e) {}
        return { reference: ref, status: 'PendingConfirmation' };
      })
      .then(function (res) {
        document.getElementById('refCode').textContent = res.reference || 'ND-0000';
        document.getElementById('successSummary').innerHTML = summaryHtml();
        document.getElementById('successNote').textContent = API_BASE
          ? 'Saved by the API with status ' + (res.status || 'PendingConfirmation') + '.'
          : 'Local preview: the booking was saved in this browser only - the real API call is in /backend.';
        goStep(4);
      })
      .finally(function () { btn.disabled = false; btn.textContent = 'Confirm booking'; });
  });

  document.getElementById('again').addEventListener('click', function () {
    state.service = null; state.slot = null;
    document.getElementById('bookForm').reset();
    document.getElementById('toStep2').disabled = true;
    document.querySelectorAll('.choice').forEach(function (c) { c.classList.remove('sel'); });
    goStep(1);
  });

  loadCatalog();
})();
