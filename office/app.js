/* ===== app.js — واجهة التطبيق ===== */
(function () {
  const app = document.getElementById('app');

  const S = {
    profile: null,
    employees: [],
    tasks: [],
    msgs: [],
    tab: 'tasks',
    filter: 'all',
    taskId: null,
    empId: null,
    menu: false
  };

  /* ---------- helpers ---------- */
  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  }
  function todayStr() {
    const d = new Date();
    return d.getFullYear() + '-' + String(d.getMonth() + 1).padStart(2, '0') + '-' + String(d.getDate()).padStart(2, '0');
  }
  function daysLabel(n) {
    if (n === 1) return 'يوم';
    if (n === 2) return 'يومين';
    if (n >= 3 && n <= 10) return n + ' أيام';
    return n + ' يوم';
  }
  function dueInfo(d) {
    if (!d) return { label: 'من غير ميعاد', cls: '' };
    const t0 = new Date(todayStr() + 'T00:00:00');
    const d0 = new Date(d + 'T00:00:00');
    const diff = Math.round((d0 - t0) / 86400000);
    if (diff < 0) return { label: 'متأخر ' + daysLabel(-diff), cls: 'late' };
    if (diff === 0) return { label: 'النهاردة', cls: 'today' };
    if (diff === 1) return { label: 'بكرة', cls: 'today' };
    if (diff <= 6) return { label: 'بعد ' + daysLabel(diff), cls: '' };
    try {
      return { label: new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(d0), cls: '' };
    } catch (e) { return { label: d, cls: '' }; }
  }
  function isLate(t) {
    return t.status !== 'done' && t.due_date && t.due_date < todayStr();
  }
  function statusLabel(t) {
    const mgr = S.profile && S.profile.role === 'manager';
    if (t.status === 'done') return mgr ? 'خلص' : 'خلصت';
    if (t.status === 'started') return 'شغال عليها';
    return 'لسه مبدأش';
  }
  function timeLabel(iso) {
    try {
      return new Intl.DateTimeFormat('ar-EG', { hour: 'numeric', minute: '2-digit' }).format(new Date(iso));
    } catch (e) { return ''; }
  }
  function dateLabel(iso) {
    try {
      return new Intl.DateTimeFormat('ar-EG', { day: 'numeric', month: 'long' }).format(new Date(iso));
    } catch (e) { return ''; }
  }
  let toastT = null;
  function toast(msg) {
    const old = document.querySelector('.toast');
    if (old) old.remove();
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    document.body.appendChild(el);
    clearTimeout(toastT);
    toastT = setTimeout(() => el.remove(), 3200);
  }
  function isManager() { return S.profile && S.profile.role === 'manager'; }

  /* ---------- data ---------- */
  async function loadEmployees() {
    S.employees = await API.rest('/profiles?select=id,full_name,username,role,active&role=eq.employee&order=full_name.asc');
  }
  async function loadTasks() {
    let q = '/tasks?select=id,title,details,due_date,status,needs_attention,created_at,done_at,assignee,assignee_profile:profiles!tasks_assignee_fkey(id,full_name)&order=due_date.asc.nullslast,created_at.desc';
    if (!isManager()) q += '&assignee=eq.' + S.profile.id;
    S.tasks = await API.rest(q);
  }
  async function loadMsgs(taskId) {
    S.msgs = await API.rest('/task_messages?select=id,task_id,body,from_manager,created_at,author&task_id=eq.' + taskId + '&order=created_at.asc');
  }
  async function refreshAll() {
    if (isManager()) await loadEmployees();
    await loadTasks();
  }

  /* ---------- render ---------- */
  function render() {
    if (!S.profile) return;
    if (S.taskId) return renderTask();
    app.innerHTML = isManager() ? managerShell() : employeeShell();
  }

  function header() {
    const name = S.profile.full_name || S.profile.username;
    return '<div class="hdr">' +
      '<div style="flex:1"><h1>' + esc(isManager() ? 'المقر' : 'مهامي') +
      '<span class="sub">' + (isManager() ? 'أهلاً ' + esc(name.split(' ')[0]) : esc(name)) + '</span></h1></div>' +
      '<button class="iconbtn" data-act="refresh" title="تحديث">⟳</button>' +
      '<button class="iconbtn" data-act="menu" title="حسابي">⋯</button>' +
      '</div>';
  }

  function statsHTML() {
    const late = S.tasks.filter(isLate).length;
    const wait = S.tasks.filter(t => t.needs_attention && t.status !== 'done').length;
    const started = S.tasks.filter(t => t.status === 'started').length;
    const done = S.tasks.filter(t => t.status === 'done').length;
    return '<div class="stats">' +
      '<div class="stat wait"><b>' + wait + '</b><span>' + (isManager() ? 'مستني ردك' : 'مستني رد المدير') + '</span></div>' +
      '<div class="stat late"><b>' + late + '</b><span>متأخر</span></div>' +
      '<div class="stat"><b>' + started + '</b><span>شغال</span></div>' +
      '<div class="stat done"><b>' + done + '</b><span>خلص</span></div>' +
      '</div>';
  }

  function dueFor(t) {
    if (t.status === 'done' && t.due_date) return { label: 'كان ميعادها ' + dateLabel(t.due_date + 'T00:00:00'), cls: '' };
    return dueInfo(t.due_date);
  }

  function taskCard(t) {
    const d = dueFor(t);
    const who = t.assignee_profile ? t.assignee_profile.full_name : 'من غير مسؤول';
    const badge = t.needs_attention && t.status !== 'done'
      ? '<span class="badge wait">سؤال</span>'
      : '<span class="badge ' + t.status + '">' + statusLabel(t) + '</span>';
    return '<div class="card" data-act="openTask" data-id="' + t.id + '">' +
      (t.needs_attention && t.status !== 'done' ? '<span class="dot"></span>' : '') +
      '<div class="body">' +
      '<p class="t">' + esc(t.title) + '</p>' +
      '<div class="meta">' +
      (isManager() ? '<span class="who">' + esc(who) + '</span>' : '') +
      '<span class="due ' + d.cls + '">' + d.label + '</span>' +
      badge +
      '</div></div></div>';
  }

  function section(title, list, num) {
    if (!list.length) return '';
    return '<div class="sect-t">' + title + '<span class="n">' + list.length + '</span></div>' + list.map(taskCard).join('');
  }

  function filtersHTML() {
    const opts = isManager()
      ? [['all', 'الكل'], ['wait', 'مستني ردك'], ['late', 'متأخر'], ['started', 'شغال'], ['new', 'لسه مبدأش'], ['done', 'خلص']]
      : [['all', 'الكل'], ['late', 'متأخر'], ['started', 'شغال'], ['done', 'خلص']];
    return '<div class="filters">' + opts.map(o =>
      '<button class="chip ' + (S.filter === o[0] ? 'on' : '') + '" data-act="filter" data-f="' + o[0] + '">' + o[1] + '</button>'
    ).join('') + '</div>';
  }

  function taskListHTML() {
    let list = S.tasks.slice();
    if (S.filter === 'wait') list = list.filter(t => t.needs_attention && t.status !== 'done');
    else if (S.filter === 'late') list = list.filter(isLate);
    else if (S.filter === 'started') list = list.filter(t => t.status === 'started');
    else if (S.filter === 'new') list = list.filter(t => t.status === 'new');
    else if (S.filter === 'done') list = list.filter(t => t.status === 'done');

    if (!S.tasks.length) {
      return '<div class="empty"><div class="big">📋</div>' +
        '<p>' + (isManager() ? 'مفيش مهام لسه. ابدأ وضيف أول مهمة لفريقك.' : 'مفيش مهام عليك دلوقتي.') + '</p>' +
        (isManager() ? '<button class="btn" data-act="addTask" style="max-width:240px;margin:0 auto">+ مهمة جديدة</button>' : '') +
        '</div>';
    }
    if (!list.length) return '<div class="empty"><p>مفيش حاجة في القسم ده.</p></div>';

    if (S.filter !== 'all') {
      return '<div class="wrap">' + list.map(taskCard).join('') + '</div>';
    }
    if (isManager()) {
      return '<div class="wrap">' +
        section('مستني ردك', list.filter(t => t.needs_attention && t.status !== 'done')) +
        section('متأخر', list.filter(t => isLate(t))) +
        section('شغال عليه', list.filter(t => t.status === 'started' && !t.needs_attention)) +
        section('لسه مبدأش', list.filter(t => t.status === 'new' && !t.needs_attention && !isLate(t))) +
        section('خلص', list.filter(t => t.status === 'done')) +
        '</div>';
    }
    return '<div class="wrap">' +
      section('مستني رد المدير', list.filter(t => t.needs_attention && t.status !== 'done')) +
      section('متأخر', list.filter(t => isLate(t))) +
      section('شغلك', list.filter(t => t.status !== 'done' && !t.needs_attention && !isLate(t))) +
      section('خلصت', list.filter(t => t.status === 'done')) +
      '</div>';
  }

  function navHTML() {
    return '<div class="nav">' +
      '<button class="' + (S.tab === 'tasks' ? 'on' : '') + '" data-act="tab" data-t="tasks"><span class="ic">📋</span>المهام</button>' +
      (isManager()
        ? '<button class="' + (S.tab === 'team' ? 'on' : '') + '" data-act="tab" data-t="team"><span class="ic">👥</span>الفريق</button>'
        : '<button class="' + (S.filter === 'done' ? 'on' : '') + '" data-act="filter" data-f="done"><span class="ic">✅</span>خلصت</button>') +
      '</div>';
  }

  function managerShell() {
    if (S.tab === 'team') return header() + teamHTML() + navHTML();
    return header() + statsHTML() + filtersHTML() + taskListHTML() + navHTML() +
      '<button class="fab" data-act="addTask" title="مهمة جديدة">+</button>';
  }

  function employeeShell() {
    return header() + statsHTML() + filtersHTML() + taskListHTML() + navHTML();
  }

  function teamHTML() {
    let h = '<div class="wrap">';
    if (!S.employees.length) {
      h += '<div class="empty"><div class="big">👥</div><p>لسه مفيش حد في الفريق. ضيف أول موظف وهو هيقدر يدخل بحسابه ويشوف مهامه.</p></div>';
    } else {
      S.employees.forEach(e => {
        const own = S.tasks.filter(t => t.assignee === e.id);
        const open = own.filter(t => t.status !== 'done').length;
        const late = own.filter(isLate).length;
        h += '<div class="emp-row" data-act="openEmp" data-id="' + e.id + '">' +
          '<div class="avatar">' + esc((e.full_name || '؟').trim().charAt(0)) + '</div>' +
          '<div class="info"><b>' + esc(e.full_name) + '</b><span>' + open + ' مهمة مفتوحة' + (late ? ' · ' + late + ' متأخر' : '') + (e.active === false ? ' · متوقف' : '') + '</span></div>' +
          '<div style="color:var(--muted)">‹</div></div>';
      });
    }
    h += '<div style="margin-top:16px"><button class="btn" data-act="addEmp">+ إضافة موظف</button></div>';
    h += '<div class="sep"></div><p class="note">كل موظف بيدخل باسم المستخدم وكلمة السر اللي إنت بتعملهم. هو بيشوف مهامه بس، وإنت بتشوف كل حاجة.</p>';
    h += '</div>';
    return h;
  }

  /* ---------- task detail ---------- */
  function renderTask() {
    const t = S.tasks.find(x => x.id === S.taskId);
    if (!t) { S.taskId = null; return render(); }
    const d = dueFor(t);
    const who = t.assignee_profile ? t.assignee_profile.full_name : 'من غير مسؤول';
    let actions = '';
    if (isManager()) {
      actions = '<div class="row" style="margin-top:14px">' +
        (t.status !== 'done'
          ? '<button class="btn ghost" data-act="status" data-s="done">علّم كخلص</button>'
          : '<button class="btn ghost" data-act="status" data-s="started">رجّعها شغال</button>') +
        '<button class="btn ghost" data-act="editTask">تعديل</button>' +
        '</div>' +
        '<button class="btn danger" style="margin-top:8px" data-act="delTask">حذف المهمة</button>';
    } else {
      actions = '<div class="row" style="margin-top:14px">' +
        (t.status === 'new' ? '<button class="btn" data-act="status" data-s="started">ابدأ</button>' : '') +
        (t.status !== 'done' ? '<button class="btn" data-act="status" data-s="done">خلصت</button>' : '') +
        (t.status === 'done' ? '<button class="btn ghost" data-act="status" data-s="started">لسه شغال عليها</button>' : '') +
        '</div>';
    }
    const msgs = S.msgs.map(m => {
      const mine = (m.from_manager && isManager()) || (!m.from_manager && !isManager());
      return '<div class="msg ' + (mine ? 'me' : 'them') + '">' + esc(m.body) +
        '<span class="tm">' + (m.from_manager ? 'المدير · ' : '') + timeLabel(m.created_at) + '</span></div>';
    }).join('');

    app.innerHTML =
      '<div class="page">' +
      '<div class="ph"><button data-act="closeTask">›</button><h2>' + (isManager() ? 'تفاصيل المهمة' : 'مهمتك') + '</h2></div>' +
      '<div class="dtl-h"><h3>' + esc(t.title) + '</h3>' +
      '<div class="meta">' +
      (isManager() ? '<span class="who" style="color:var(--accent);font-weight:700">' + esc(who) + '</span>' : '') +
      '<span class="due ' + d.cls + '">' + d.label + '</span>' +
      '<span class="badge ' + t.status + '">' + statusLabel(t) + '</span>' +
      '</div></div>' +
      '<div class="dtl-body">' +
      (t.details ? '<div class="txt">' + esc(t.details) + '</div>' : '<p class="note">مفيش تفاصيل مكتوبة.</p>') +
      actions +
      '<div class="msgs" id="msgs">' + (msgs || '<p class="note" style="text-align:center;margin-top:18px">مفيش كلام على المهمة دي لسه.</p>') + '</div>' +
      '<div class="reply">' +
      '<textarea id="replyBox" rows="1" placeholder="' + (isManager() ? 'اكتب رد أو ملاحظة…' : 'اسأل المدير لو محتاج حاجة…') + '"></textarea>' +
      '<button data-act="send">إرسال</button>' +
      '</div></div></div>';
  }

  /* ---------- login ---------- */
  function renderLogin(msg) {
    app.innerHTML =
      '<div class="login">' +
      '<div class="brand"><div class="logo">🏢</div><h1>المقر</h1><p>مهام الفريق في مكان واحد</p></div>' +
      (msg ? '<div class="err">' + esc(msg) + '</div>' : '') +
      '<form data-form="login">' +
      '<div class="field"><label>اسم المستخدم</label><input name="u" dir="ltr" autocomplete="username" autocapitalize="none" placeholder="ahmed" required></div>' +
      '<div class="field"><label>كلمة السر</label><input name="p" type="password" dir="ltr" autocomplete="current-password" placeholder="••••••" required></div>' +
      '<button class="btn" type="submit">دخول</button>' +
      '</form>' +
      '<p class="note" style="text-align:center;margin-top:18px">الدخول باسم المستخدم اللي المدير عمله لك.</p>' +
      '</div>';
  }

  /* ---------- sheets ---------- */
  function sheet(title, bodyHTML, opts) {
    opts = opts || {};
    const html = '<div class="page" id="sheet"><div class="ph"><button data-act="closeSheet">›</button><h2>' + esc(title) + '</h2></div><div class="pbody">' + bodyHTML + '</div></div>';
    const div = document.createElement('div');
    div.innerHTML = html;
    document.body.appendChild(div.firstChild);
    if (opts.focus) { const f = document.querySelector(opts.focus); if (f) f.focus(); }
  }
  function closeSheet() { const s = document.getElementById('sheet'); if (s) s.remove(); }

  function addTaskSheet() {
    const emps = S.employees.filter(e => e.active !== false);
    if (!emps.length) { toast('ضيف موظف الأول من تبويب الفريق'); return; }
    sheet('مهمة جديدة',
      '<form data-form="task">' +
      '<div class="field"><label>المهمة</label><input name="title" placeholder="مثال: تجهيز طلبيات المعرض" required></div>' +
      '<div class="field"><label>لمين؟</label><select name="assignee" required>' +
      emps.map(e => '<option value="' + e.id + '">' + esc(e.full_name) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>آخر ميعاد</label><input name="due" type="date" value="' + todayStr() + '"></div>' +
      '<div class="field"><label>تفاصيل (اختياري)</label><textarea name="details" placeholder="أي تفاصيل تفيده"></textarea></div>' +
      '<button class="btn" type="submit">حفظ المهمة</button>' +
      '</form>');
  }

  function addEmpSheet() {
    sheet('موظف جديد',
      '<form data-form="emp">' +
      '<div class="field"><label>الاسم</label><input name="name" placeholder="مثال: أحمد سيد" required></div>' +
      '<div class="field"><label>اسم المستخدم للدخول</label><input name="username" dir="ltr" autocapitalize="none" placeholder="ahmed" required>' +
      '<div class="hint">حروف إنجليزي صغيرة أو أرقام، من غير مسافات. الموظف هيدخل بيه.</div></div>' +
      '<div class="field"><label>كلمة السر</label><input name="password" dir="ltr" minlength="6" placeholder="6 حروف أو أرقام على الأقل" required>' +
      '<div class="hint">سهّلها عليه، مثال: 123456 أو اسمه وأرقام.</div></div>' +
      '<button class="btn" type="submit">إنشاء الحساب</button>' +
      '</form>');
  }

  function editTaskSheet(t) {
    const emps = S.employees;
    sheet('تعديل المهمة',
      '<form data-form="edit">' +
      '<div class="field"><label>المهمة</label><input name="title" value="' + esc(t.title) + '" required></div>' +
      '<div class="field"><label>لمين؟</label><select name="assignee">' +
      emps.map(e => '<option value="' + e.id + '"' + (e.id === t.assignee ? ' selected' : '') + '>' + esc(e.full_name) + '</option>').join('') + '</select></div>' +
      '<div class="field"><label>آخر ميعاد</label><input name="due" type="date" value="' + (t.due_date || '') + '"></div>' +
      '<div class="field"><label>تفاصيل</label><textarea name="details">' + esc(t.details || '') + '</textarea></div>' +
      '<button class="btn" type="submit">حفظ التعديل</button>' +
      '</form>');
  }

  function menuSheet() {
    const emp = isManager() ? null : S.profile;
    sheet('حسابي',
      '<div class="emp-row" style="box-shadow:none"><div class="avatar">' + esc((S.profile.full_name || '؟').charAt(0)) + '</div>' +
      '<div class="info"><b>' + esc(S.profile.full_name) + '</b><span>' + esc(S.profile.username) + ' · ' + (isManager() ? 'مدير' : 'موظف') + '</span></div></div>' +
      '<div class="sep"></div>' +
      '<form data-form="pw"><div class="field"><label>كلمة سر جديدة</label><input name="password" dir="ltr" minlength="6" placeholder="6 حروف أو أرقام على الأقل" required></div>' +
      '<button class="btn ghost" type="submit">تغيير كلمة السر</button></form>' +
      '<div class="sep"></div>' +
      '<button class="btn danger" data-act="logout">خروج</button>' +
      '<p class="note" style="margin-top:14px">المقر — نسخة الويب. تقدر تضيفه على شاشة الموبايل من متصفح كروم: قائمة ⋮ ثم «إضافة إلى الشاشة الرئيسية».</p>');
  }

  /* ---------- actions ---------- */
  async function doLogin(f) {
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'بيدخل…';
    try {
      await API.login(f.u.value.trim(), f.p.value);
      S.profile = await API.myProfile();
      await refreshAll();
      S.filter = 'all';
      render();
    } catch (e) {
      const m = /invalid/i.test(e.message) ? 'اسم المستخدم أو كلمة السر غلط' : e.message;
      renderLogin(m);
    }
  }

  async function createTask(f) {
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'بيحفظ…';
    try {
      await API.rest('/tasks', {
        method: 'POST',
        prefer: 'return=representation',
        body: {
          title: f.title.value.trim(),
          details: f.details.value.trim() || null,
          assignee: f.assignee.value,
          due_date: f.due.value || null,
          created_by: S.profile.id
        }
      });
      closeSheet();
      await loadTasks();
      S.filter = 'all';
      render();
      toast('المهمة اتحفظت وبقت على موبايل الموظف');
    } catch (e) {
      toast(e.message);
      btn.disabled = false; btn.textContent = 'حفظ المهمة';
    }
  }

  async function createEmployee(f) {
    const name = f.name.value.trim();
    const username = f.username.value.trim().toLowerCase();
    const password = f.password.value;
    if (!/^[a-z0-9._-]{3,20}$/.test(username)) { toast('اسم المستخدم: حروف إنجليزي صغيرة أو أرقام، 3 لـ20 حرف'); return; }
    if (password.length < 6) { toast('كلمة السر 6 حروف على الأقل'); return; }
    const btn = f.querySelector('button[type=submit]');
    btn.disabled = true; btn.textContent = 'بيعمل الحساب…';
    try {
      const id = await API.createEmployeeAccount(username, password);
      await API.rest('/profiles', {
        method: 'POST',
        body: { id: id, username: username, full_name: name, role: 'employee' }
      });
      closeSheet();
      await refreshAll();
      render();
      toast('الموظف اتضاف. سلّمه اسم المستخدم وكلمة السر');
    } catch (e) {
      const m = /already|exists|registered|duplicate/i.test(e.message) ? 'اسم المستخدم ده متاخد، جرّب غيره' : e.message;
      toast(m);
      btn.disabled = false; btn.textContent = 'إنشاء الحساب';
    }
  }

  async function setStatus(s) {
    try {
      await API.rest('/tasks?id=eq.' + S.taskId, { method: 'PATCH', body: { status: s } });
      await loadTasks();
      await loadMsgs(S.taskId);
      renderTask();
      toast(s === 'done' ? 'تمام، اتعلّمت خلصت' : 'تمام');
    } catch (e) { toast(e.message); }
  }

  async function sendMsg() {
    const box = document.getElementById('replyBox');
    const body = box.value.trim();
    if (!body) return;
    try {
      await API.rest('/task_messages', {
        method: 'POST',
        body: { task_id: S.taskId, author: S.profile.id, from_manager: isManager(), body: body }
      });
      box.value = '';
      await loadMsgs(S.taskId);
      await loadTasks();
      renderTask();
      toast(isManager() ? 'الرد وصل للموظف' : 'السؤال وصل للمدير');
    } catch (e) { toast(e.message); }
  }

  async function deleteTask() {
    if (!confirm('تحذف المهمة دي خلاص؟')) return;
    try {
      await API.rest('/tasks?id=eq.' + S.taskId, { method: 'DELETE' });
      S.taskId = null; S.msgs = [];
      await loadTasks();
      render();
      toast('المهمة اتحذفت');
    } catch (e) { toast(e.message); }
  }

  async function changePw(f) {
    const pw = f.password.value;
    if (pw.length < 6) { toast('6 حروف على الأقل'); return; }
    try {
      await API.changeMyPassword(pw);
      closeSheet();
      toast('كلمة السر اتغيرت');
    } catch (e) { toast(e.message); }
  }

  function openEmp(id) {
    S.empId = id;
    const e = S.employees.find(x => x.id === id);
    const own = S.tasks.filter(t => t.assignee === id);
    const rows = own.length
      ? own.map(taskCard).join('')
      : '<p class="note">مفيش مهام على الموظف ده.</p>';
    sheet(e.full_name,
      '<div class="emp-row" style="box-shadow:none"><div class="avatar">' + esc((e.full_name || '؟').charAt(0)) + '</div>' +
      '<div class="info"><b>' + esc(e.full_name) + '</b><span>' + esc(e.username) + '</span></div></div>' +
      '<div class="sep"></div>' + rows +
      '<div class="sep"></div>' +
      '<form data-form="resetpw"><div class="field"><label>كلمة سر جديدة للموظف</label><input name="password" dir="ltr" minlength="6" placeholder="6 حروف أو أرقام" required></div>' +
      '<button class="btn ghost" type="submit">تعيين كلمة السر</button></form>' +
      '<button class="btn danger" style="margin-top:10px" data-act="delEmp" data-id="' + id + '">حذف الموظف وكل مهامه</button>');
  }

  async function resetEmpPw(f) {
    const pw = f.password.value;
    if (pw.length < 6) { toast('6 حروف على الأقل'); return; }
    try {
      await API.rpc('reset_employee_password', { p_user: S.empId, p_password: pw });
      closeSheet();
      toast('كلمة السر اتغيرت، قوله يدخل بيها');
    } catch (e) { toast(e.message); }
  }

  async function deleteEmp(id) {
    if (!confirm('هتحذف الموظف وكل المهام اللي عليه. متأكد؟')) return;
    try {
      await API.rpc('delete_employee', { p_user: id });
      closeSheet();
      await refreshAll();
      S.tab = 'team';
      render();
      toast('الموظف اتحذف');
    } catch (e) { toast(e.message); }
  }

  /* ---------- events ---------- */
  document.addEventListener('submit', async (ev) => {
    const f = ev.target.closest('form[data-form]');
    if (!f) return;
    ev.preventDefault();
    const kind = f.dataset.form;
    if (kind === 'login') return doLogin(f);
    if (kind === 'task') return createTask(f);
    if (kind === 'emp') return createEmployee(f);
    if (kind === 'pw') return changePw(f);
    if (kind === 'resetpw') return resetEmpPw(f);
    if (kind === 'edit') return saveEdit(f);
  });

  async function saveEdit(f) {
    try {
      await API.rest('/tasks?id=eq.' + S.taskId, {
        method: 'PATCH',
        body: {
          title: f.title.value.trim(),
          details: f.details.value.trim() || null,
          assignee: f.assignee.value,
          due_date: f.due.value || null
        }
      });
      closeSheet();
      await loadTasks();
      renderTask();
      toast('التعديل اتحفظ');
    } catch (e) { toast(e.message); }
  }

  document.addEventListener('click', async (ev) => {
    const el = ev.target.closest('[data-act]');
    if (!el) return;
    const act = el.dataset.act;
    if (act === 'filter') { S.filter = el.dataset.f; render(); return; }
    if (act === 'tab') { S.tab = el.dataset.t; S.filter = 'all'; render(); return; }
    if (act === 'refresh') {
      try { await refreshAll(); render(); toast('اتحدّث'); } catch (e) { toast(e.message); }
      return;
    }
    if (act === 'menu') { menuSheet(); return; }
    if (act === 'closeSheet') { closeSheet(); return; }
    if (act === 'addTask') { addTaskSheet(); return; }
    if (act === 'addEmp') { addEmpSheet(); return; }
    if (act === 'openEmp') { openEmp(el.dataset.id); return; }
    if (act === 'editTask') { const t = S.tasks.find(x => x.id === S.taskId); if (t) editTaskSheet(t); return; }
    if (act === 'status') { await setStatus(el.dataset.s); return; }
    if (act === 'send') { await sendMsg(); return; }
    if (act === 'delTask') { await deleteTask(); return; }
    if (act === 'delEmp') { await deleteEmp(el.dataset.id); return; }
    if (act === 'logout') { API.logout(); S.profile = null; closeSheet(); renderLogin(); return; }
    if (act === 'openTask') {
      S.taskId = el.dataset.id;
      try { await loadMsgs(S.taskId); } catch (e) { S.msgs = []; }
      renderTask();
      window.scrollTo(0, 0);
      return;
    }
    if (act === 'closeTask') {
      S.taskId = null; S.msgs = [];
      await loadTasks();
      render();
      return;
    }
  });

  /* auto-refresh while the app is open */
  setInterval(async () => {
    if (!S.profile || document.hidden) return;
    try {
      await loadTasks();
      if (isManager()) await loadEmployees();
      if (S.taskId) { await loadMsgs(S.taskId); renderTask(); } else { render(); }
    } catch (e) { /* صامت */ }
  }, 45000);

  document.addEventListener('visibilitychange', async () => {
    if (!document.hidden && S.profile) {
      try {
        await refreshAll();
        if (S.taskId) { await loadMsgs(S.taskId); renderTask(); } else render();
      } catch (e) {}
    }
  });

  /* ---------- boot ---------- */
  (async function boot() {
    if (!API.loadSession()) return renderLogin();
    try {
      S.profile = await API.myProfile();
      await refreshAll();
      render();
    } catch (e) {
      API.logout();
      renderLogin(e.code === 'no_profile' ? e.message : '');
    }
  })();
})();
