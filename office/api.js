/* ===== api.js — طبقة الاتصال بـ Supabase (بدون مكتبات) ===== */
const API = (function () {
  const BASE = window.CONFIG.SUPABASE_URL;
  const KEY = window.CONFIG.SUPABASE_ANON_KEY;
  const SKEY = 'office.session.v1';
  let session = null;

  function loadSession() {
    try { session = JSON.parse(localStorage.getItem(SKEY) || 'null'); } catch (e) { session = null; }
    return session;
  }
  function saveSession(s) {
    session = s;
    if (s) {
      s.expires_at = Date.now() + (s.expires_in ? s.expires_in * 1000 : 3600 * 1000);
      localStorage.setItem(SKEY, JSON.stringify(s));
    } else {
      localStorage.removeItem(SKEY);
    }
  }
  function clear() { session = null; localStorage.removeItem(SKEY); }
  function getSession() { return session; }

  async function raw(path, opts) {
    opts = opts || {};
    const headers = Object.assign({ 'apikey': KEY }, opts.headers || {});
    if (opts.token) headers['Authorization'] = 'Bearer ' + opts.token;
    if (opts.body !== undefined) headers['Content-Type'] = 'application/json';
    const res = await fetch(BASE + path, {
      method: opts.method || 'GET',
      headers,
      body: opts.body !== undefined ? JSON.stringify(opts.body) : undefined
    });
    const text = await res.text();
    let data = null;
    try { data = text ? JSON.parse(text) : null; } catch (e) { data = text; }
    if (!res.ok) {
      const msg = (data && (data.message || data.msg || data.error_description || data.hint || data.error)) || ('خطأ ' + res.status);
      const err = new Error(msg);
      err.status = res.status;
      err.data = data;
      throw err;
    }
    return data;
  }

  async function refresh() {
    if (!session || !session.refresh_token) throw new Error('انتهت الجلسة');
    const d = await raw('/auth/v1/token?grant_type=refresh_token', {
      method: 'POST', body: { refresh_token: session.refresh_token }
    });
    saveSession(d);
    return d;
  }

  async function accessToken() {
    if (!session) throw new Error('مش مسجّل دخول');
    if (!session.expires_at || session.expires_at - Date.now() < 60000) {
      try { await refresh(); } catch (e) { clear(); throw new Error('انتهت الجلسة، سجّل دخول تاني'); }
    }
    return session.access_token;
  }

  async function rest(path, opts) {
    opts = opts || {};
    let token = await accessToken();
    const headers = { 'Accept': 'application/json' };
    if (opts.prefer) headers['Prefer'] = opts.prefer;
    try {
      return await raw('/rest/v1' + path, { method: opts.method || 'GET', headers, body: opts.body, token });
    } catch (e) {
      if (e.status === 401) {
        await refresh();
        token = session.access_token;
        return await raw('/rest/v1' + path, { method: opts.method || 'GET', headers, body: opts.body, token });
      }
      throw e;
    }
  }

  function toEmail(username) {
    return String(username).trim().toLowerCase() + '@office.local';
  }

  async function login(username, password) {
    const d = await raw('/auth/v1/token?grant_type=password', {
      method: 'POST', body: { email: toEmail(username), password }
    });
    saveSession(d);
    return d;
  }

  async function myProfile() {
    const uid = session && session.user && session.user.id;
    const rows = await rest('/profiles?select=id,username,full_name,role,active&id=eq.' + uid);
    if (!rows || !rows.length) {
      const e = new Error('الحساب ده مش متفعّل على التطبيق. كلّم المدير.');
      e.code = 'no_profile';
      throw e;
    }
    if (rows[0].active === false) {
      const e = new Error('حسابك متوقف. كلّم المدير.');
      e.code = 'inactive';
      throw e;
    }
    return rows[0];
  }

  /* إنشاء حساب موظف: signup على عميل منفصل عشان جلسة المدير تفضل زي ما هي */
  async function createEmployeeAccount(username, password) {
    const d = await raw('/auth/v1/signup', {
      method: 'POST', body: { email: toEmail(username), password }
    });
    const id = (d && d.user && d.user.id) || (d && d.id);
    if (!id) throw new Error('معرفناش نعمل الحساب');
    return id;
  }

  async function rpc(fn, args) {
    return rest('/rpc/' + fn, { method: 'POST', body: args || {} });
  }

  async function changeMyPassword(password) {
    const token = await accessToken();
    return raw('/auth/v1/user', { method: 'PUT', body: { password }, token });
  }

  function logout() { clear(); }

  return {
    loadSession, saveSession, getSession, login, myProfile, rest, rpc,
    createEmployeeAccount, changeMyPassword, logout, toEmail
  };
})();
