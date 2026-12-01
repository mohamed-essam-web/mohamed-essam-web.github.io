/* IRONCLAD — front-end logic.
   Uses the ASP.NET Core API when <html data-api-base> is set; otherwise the same
   data comes from an in-browser mock so the GitHub Pages version keeps working. */
(function () {
  'use strict';

  var nav = document.getElementById('nav');
  var burger = document.getElementById('burger');
  if (burger) burger.addEventListener('click', function () {
    nav.classList.toggle('open');
    burger.setAttribute('aria-expanded', nav.classList.contains('open') ? 'true' : 'false');
  });
  document.querySelectorAll('.nav ul a').forEach(function (a) {
    a.addEventListener('click', function () { if (nav) nav.classList.remove('open'); });
  });
  var io = 'IntersectionObserver' in window ? new IntersectionObserver(function (es) {
    es.forEach(function (e) { if (e.isIntersecting) { e.target.classList.add('in'); io.unobserve(e.target); } });
  }, { threshold: 0.1 }) : null;
  document.querySelectorAll('.reveal').forEach(function (el) { io ? io.observe(el) : el.classList.add('in'); });

  var API_BASE = (document.documentElement.dataset.apiBase || '').replace(/\/$/, '');
  var BOOK_KEY = 'ironclad.bookings';

  function api(path, opts) {
    if (!API_BASE) return Promise.reject(new Error('local-mode'));
    return fetch(API_BASE + path, Object.assign({ headers: { 'Content-Type': 'application/json' } }, opts || {}))
      .then(function (r) { if (!r.ok) throw new Error('api ' + r.status); return r.json(); });
  }
  function setMode(el, connected) {
    if (!el) return;
    el.querySelector('span').textContent = connected ? 'Connected to the live API' : 'Local preview - in-browser mock of the API';
    el.querySelector('i').style.background = connected ? '#7cd992' : '#e8a33d';
  }

  /* ---------------- data ---------------- */
  var CLASSES = {
    barbell:    { name: 'Barbell Club',    type: 'strength',     coach: 'Karim Adel',  mins: 60, cap: 10 },
    engine:     { name: 'Engine Room',     type: 'conditioning', coach: 'Omar Sherif', mins: 45, cap: 14 },
    functional: { name: 'Functional 45',   type: 'group',        coach: 'Dina Fawzy',  mins: 45, cap: 14 },
    mobility:   { name: 'Mobility & Yoga', type: 'mobility',     coach: 'Hazem Nabil', mins: 50, cap: 16 },
    spin:       { name: 'Spin & Run',      type: 'cardio',       coach: 'Omar Sherif', mins: 40, cap: 18 },
    climb:      { name: 'Bouldering',      type: 'climbing',     coach: 'Hazem Nabil', mins: 90, cap: 20 },
    womens:     { name: "Women's Strength",type: 'strength',     coach: 'Dina Fawzy',  mins: 60, cap: 10 }
  };
  var WEEK = [
    { label: 'Sat', day: 6, sessions: [['07:00','barbell'],['09:00','engine'],['12:00','functional'],['17:00','spin'],['19:00','barbell']] },
    { label: 'Sun', day: 0, sessions: [['06:30','engine'],['09:30','mobility'],['14:00','womens'],['17:30','functional'],['20:00','spin']] },
    { label: 'Mon', day: 1, sessions: [['07:00','barbell'],['10:00','climb'],['13:00','engine'],['18:00','mobility'],['19:30','barbell']] },
    { label: 'Tue', day: 2, sessions: [['06:30','functional'],['09:00','barbell'],['12:30','spin'],['17:00','engine'],['20:00','mobility']] },
    { label: 'Wed', day: 3, sessions: [['07:00','engine'],['10:00','climb'],['14:00','womens'],['18:00','functional'],['19:30','barbell']] },
    { label: 'Thu', day: 4, sessions: [['06:30','barbell'],['09:00','mobility'],['13:00','engine'],['17:30','spin'],['20:00','functional']] },
    { label: 'Fri', day: 5, sessions: [['09:00','climb'],['11:00','functional'],['16:00','mobility'],['18:00','barbell']] }
  ];
  var PLANS = [
    { id: 'offpeak', name: 'Off-Peak', monthly: 850, annual: 8670, tag: '', blurb: 'Weekdays before 4 pm and all day Friday.',
      features: ['Open gym + all off-peak classes', 'Induction and programme', 'Locker and towel', 'Freeze once a year'] },
    { id: 'full', name: 'Full Access', monthly: 1400, annual: 14280, tag: 'Most popular', blurb: 'Every class, every hour, including the wall.',
      features: ['All classes, all times', 'Bouldering wall access', 'Monthly body-composition scan', 'One guest pass a month', 'Freeze once a year'] },
    { id: 'pt', name: 'Coached', monthly: 2900, annual: 29580, tag: '', blurb: 'Full access plus four one-to-one sessions.',
      features: ['Everything in Full Access', '4 PT sessions a month', 'Nutrition check-in', 'Priority class booking', 'Freeze twice a year'] }
  ];

  function hash(s) { var h = 0; for (var i = 0; i < s.length; i++) h = (h * 33 + s.charCodeAt(i)) % 99991; return h; }
  function bookings() { try { return JSON.parse(localStorage.getItem(BOOK_KEY) || '[]'); } catch (e) { return []; } }
  function bookedCount(key, cap) { return hash(key) % (cap + 3); }

  function dateKey(d, time) { return d.toISOString().slice(0, 10) + '|' + time; }

  /* ---------------- index page: today's table ---------------- */
  var todayRows = document.getElementById('todayRows');
  if (todayRows) {
    var today = new Date();
    var entry = WEEK.find(function (w) { return w.day === today.getDay(); }) || WEEK[0];
    var mine = bookings().map(function (b) { return b.key; });
    todayRows.innerHTML = entry.sessions.map(function (s) {
      var c = CLASSES[s[1]];
      var key = dateKey(today, s[0]);
      var taken = bookedCount(key, c.cap) + (mine.indexOf(key) > -1 ? 1 : 0);
      var left = Math.max(0, c.cap - taken);
      var pct = Math.min(100, Math.round(taken / c.cap * 100));
      return '<tr><td class="t">' + s[0] + '</td><td><div class="nm">' + c.name + '</div><div class="lv">' + c.mins + ' min</div></td>' +
        '<td>' + c.coach + '</td><td class="lv">All levels</td>' +
        '<td><div class="bar' + (left === 0 ? ' full' : '') + '"><i style="width:' + pct + '%"></i></div><div class="spots">' + (left === 0 ? 'Waitlist' : left + ' left') + '</div></td>' +
        '<td><a class="btn small ghost" href="schedule.html">Book</a></td></tr>';
    }).join('');
  }

  /* ---------------- index page: plans ---------------- */
  var plansBox = document.getElementById('plans');
  var cycle = 'monthly';
  function renderPlans() {
    if (!plansBox) return;
    plansBox.innerHTML = PLANS.map(function (p) {
      var amount = cycle === 'monthly' ? p.monthly : p.annual;
      var save = cycle === 'annual' ? 'Two months free' : '';
      return '<div class="plan' + (p.tag ? ' hot' : '') + '">' + (p.tag ? '<span class="badge">' + p.tag + '</span>' : '') +
        '<h3>' + p.name + '</h3><div class="amt">' + amount.toLocaleString('en-US') + ' <small>EGP / ' + (cycle === 'monthly' ? 'month' : 'year') + '</small></div>' +
        '<div class="save">' + save + '</div><p style="font-size:.86rem;min-height:44px">' + p.blurb + '</p>' +
        '<ul>' + p.features.map(function (f) { return '<li>' + f + '</li>'; }).join('') + '</ul>' +
        '<a class="btn' + (p.tag ? '' : ' ghost') + '" href="schedule.html">Choose ' + p.name + '</a></div>';
    }).join('');
  }
  renderPlans();
  var billing = document.getElementById('billing');
  if (billing) billing.addEventListener('click', function (ev) {
    var b = ev.target.closest('button'); if (!b) return;
    billing.querySelectorAll('button').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on'); cycle = b.dataset.cycle; renderPlans();
  });

  /* ---------------- index page: trial form ---------------- */
  var trialForm = document.getElementById('trialForm');
  if (trialForm) {
    api('/api/health').then(function () { setMode(document.getElementById('mode'), true); })
      .catch(function () { setMode(document.getElementById('mode'), false); });
    trialForm.addEventListener('submit', function (ev) {
      ev.preventDefault();
      var data = Object.fromEntries(new FormData(trialForm).entries());
      var note = document.getElementById('trialNote');
      if (!data.firstName || !data.lastName || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(data.email || '') || (data.phone || '').length < 8) {
        note.textContent = 'Please add your name, a valid email and a mobile number.';
        note.style.color = '#ff8a6b';
        return;
      }
      var btn = trialForm.querySelector('button');
      btn.disabled = true; btn.textContent = 'Booking…';
      api('/api/trials', { method: 'POST', body: JSON.stringify(data) })
        .catch(function () { return { reference: 'IC-' + Math.floor(1000 + Math.random() * 9000) }; })
        .then(function (res) {
          note.textContent = 'You are in. Reference ' + res.reference + (API_BASE ? ' — saved by the API.' : ' - local preview, nothing left this browser.');
          note.style.color = 'var(--lime)';
          btn.textContent = 'Booked ✓';
        });
    });
  }

  /* ---------------- schedule page ---------------- */
  var list = document.getElementById('list');
  if (!list) return;

  var daysBox = document.getElementById('days');
  var activeDay = 0, activeType = 'all';

  // next 7 days starting today
  var dayObjs = [];
  for (var i = 0; i < 7; i++) {
    var d = new Date(); d.setDate(d.getDate() + i);
    var w = WEEK.find(function (x) { return x.day === d.getDay(); });
    dayObjs.push({ date: new Date(d), label: w.label, sessions: w.sessions, iso: d.toISOString().slice(0, 10) });
  }

  daysBox.innerHTML = dayObjs.map(function (o, idx) {
    return '<button class="dbtn' + (idx === 0 ? ' on' : '') + '" data-i="' + idx + '"><b>' + o.date.getDate() + '</b><small>' + o.label + (idx === 0 ? ' · today' : '') + '</small></button>';
  }).join('');
  daysBox.addEventListener('click', function (ev) {
    var b = ev.target.closest('.dbtn'); if (!b) return;
    daysBox.querySelectorAll('.dbtn').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on'); activeDay = Number(b.dataset.i); render();
  });

  document.getElementById('filters').addEventListener('click', function (ev) {
    var b = ev.target.closest('.chip'); if (!b) return;
    document.querySelectorAll('.chip').forEach(function (x) { x.classList.remove('on'); });
    b.classList.add('on'); activeType = b.dataset.type; render();
  });

  function render() {
    var o = dayObjs[activeDay];
    var mine = bookings();
    var rows = o.sessions.filter(function (s) { return activeType === 'all' || CLASSES[s[1]].type === activeType; });
    document.getElementById('empty').hidden = rows.length > 0;
    list.innerHTML = rows.map(function (s) {
      var c = CLASSES[s[1]];
      var key = o.iso + '|' + s[0];
      var booked = mine.some(function (b) { return b.key === key; });
      var taken = bookedCount(key, c.cap) + (booked ? 1 : 0);
      var left = Math.max(0, c.cap - taken);
      var pct = Math.min(100, Math.round(taken / c.cap * 100));
      return '<div class="sess"><div class="time">' + s[0] + '</div>' +
        '<div><h3>' + c.name + '</h3><div class="sub">' + c.coach + ' · ' + c.mins + ' min</div></div>' +
        '<div class="cap"><div class="bar' + (left === 0 ? ' full' : '') + '"><i style="width:' + pct + '%"></i></div><div style="margin-top:6px">' + (left === 0 ? 'Waitlist only' : '<b>' + left + '</b> of ' + c.cap + ' spots left') + '</div></div>' +
        '<div class="act">' + (booked ? '<span class="mode" style="border-color:#2c6b3d;color:#8fe0a2"><i style="background:#7cd992"></i> Booked</span>'
          : '<button class="btn small" data-book="' + s[0] + '|' + s[1] + '">' + (left === 0 ? 'Waitlist' : 'Reserve') + '</button>') + '</div></div>';
    }).join('');
    list.querySelectorAll('[data-book]').forEach(function (btn) {
      btn.addEventListener('click', function () { openDialog(btn.dataset.book); });
    });
  }

  var dlg = document.getElementById('bookDialog');
  var pending = null;
  function openDialog(payload) {
    var parts = payload.split('|'); var time = parts[0], classId = parts[1];
    var o = dayObjs[activeDay]; var c = CLASSES[classId];
    pending = { key: o.iso + '|' + time, time: time, classId: classId, iso: o.iso };
    document.getElementById('dlgTitle').textContent = c.name;
    document.getElementById('dlgMeta').textContent = o.date.toLocaleDateString('en-GB', { weekday: 'long', day: 'numeric', month: 'long' }) + ' at ' + time + ' with ' + c.coach;
    if (dlg.showModal) dlg.showModal(); else dlg.setAttribute('open', '');
  }
  document.getElementById('dlgCancel').addEventListener('click', function () { dlg.close(); pending = null; });
  document.getElementById('dlgForm').addEventListener('submit', function (ev) {
    ev.preventDefault();
    if (!pending) return;
    var name = document.getElementById('dlgName').value.trim();
    var email = document.getElementById('dlgEmail').value.trim();
    if (name.length < 3 || !/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email)) { return; }
    var body = { sessionId: pending.classId + '-' + pending.iso + '-' + pending.time, className: CLASSES[pending.classId].name, date: pending.iso, time: pending.time, name: name, email: email };
    api('/api/bookings', { method: 'POST', body: JSON.stringify(body) })
      .catch(function () { return { reference: 'IC-' + Math.floor(1000 + Math.random() * 9000) }; })
      .then(function (res) {
        var all = bookings();
        all.push({ key: pending.key, ref: res.reference, name: name, email: email, classId: pending.classId, time: pending.time, iso: pending.iso });
        try { localStorage.setItem(BOOK_KEY, JSON.stringify(all)); } catch (e) {}
        document.getElementById('dlgTitle').textContent = 'You are booked';
        document.getElementById('dlgMeta').textContent = 'Reference ' + res.reference + '. Your spot is held until five minutes before the class.';
        document.getElementById('dlgForm').innerHTML = '<div class="acts"><button type="button" class="btn" id="dlgDone">Done</button></div>';
        document.getElementById('dlgDone').addEventListener('click', function () { dlg.close(); pending = null; render(); });
      });
  });

  api('/api/classes').then(function () { setMode(document.getElementById('mode'), true); })
    .catch(function () { setMode(document.getElementById('mode'), false); });
  render();
})();
