/* משימות צוות – המסך (גרסה 2: המערכת המלאה). כל טקסט בעברית, מימין לשמאל. */
(function () {
  'use strict';

  var APP_VERSION = '2.33.0';
  var API_LEVEL = 2;
  var CFG = self.APP_CONFIG || {};
  var SERVER = CFG.serverUrl || '';
  var APP_URL = CFG.appUrl || location.href.replace(/[?#].*$/, '').replace(/[^/]*$/, '');

  // ================================================================ כלים
  function $(id) { return document.getElementById(id); }

  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v === null || v === undefined || v === false) return;
      if (k === 'class') el.className = v;
      else if (k === 'text') el.textContent = v;
      else if (k === 'value') el.value = v;
      else if (k.slice(0, 2) === 'on') el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? '' : v);
    });
    add(el, kids);
    return el;
  }
  function add(el, kids) {
    if (kids === null || kids === undefined || kids === false) return;
    if (Array.isArray(kids)) { kids.forEach(function (k) { add(el, k); }); return; }
    el.appendChild(typeof kids === 'string' || typeof kids === 'number' ? document.createTextNode(String(kids)) : kids);
  }

  function sget(k, d) { try { var v = localStorage.getItem('tt.' + k); return v === null ? d : JSON.parse(v); } catch (e) { return d; } }
  function sset(k, v) { try { localStorage.setItem('tt.' + k, JSON.stringify(v)); } catch (e) { /* אין מקום */ } }
  function sdel(k) { try { localStorage.removeItem('tt.' + k); } catch (e) { /* לא חשוב */ } }

  function rid() {
    var a = new Uint8Array(10);
    if (self.crypto && crypto.getRandomValues) crypto.getRandomValues(a);
    else for (var i = 0; i < a.length; i++) a[i] = Math.floor(Math.random() * 256);
    return Date.now().toString(36) + Array.prototype.map.call(a, function (b) { return (b % 36).toString(36); }).join('');
  }

  var UA = navigator.userAgent || '';
  var IS_IOS = /iphone|ipad|ipod/i.test(UA) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  var IS_ANDROID = /android/i.test(UA);
  function standalone() {
    return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true;
  }
  function deviceName() { return (IS_IOS ? 'אייפון' : IS_ANDROID ? 'אנדרואיד' : 'מחשב') + (standalone() ? ' (מותקן)' : ' (דפדפן)'); }

  // ================================================================ תאריכים
  var DAYS = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'שבת'];
  var DAY_LETTERS = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'ש׳'];
  var MONTHS = ['ינואר', 'פברואר', 'מרץ', 'אפריל', 'מאי', 'יוני', 'יולי', 'אוגוסט', 'ספטמבר', 'אוקטובר', 'נובמבר', 'דצמבר'];
  var HEB_MONTHS = [['tishrei', 'תשרי'], ['cheshvan', 'חשוון'], ['kislev', 'כסלו'], ['tevet', 'טבת'], ['shevat', 'שבט'], ['adar1', 'אדר א׳'],
    ['adar', 'אדר (בשנה מעוברת: אדר ב׳)'], ['nisan', 'ניסן'], ['iyar', 'אייר'], ['sivan', 'סיוון'], ['tamuz', 'תמוז'], ['av', 'אב'], ['elul', 'אלול']];
  var HEB_NAME = {};
  HEB_MONTHS.forEach(function (m) { HEB_NAME[m[0]] = m[1].replace(/ \(.*/, ''); });
  var EN_HEB = { Tishri: 'tishrei', Heshvan: 'cheshvan', Kislev: 'kislev', Tevet: 'tevet', Shevat: 'shevat', 'Adar I': 'adar1', 'Adar II': 'adar', Adar: 'adar', Nisan: 'nisan', Iyar: 'iyar', Sivan: 'sivan', Tamuz: 'tamuz', Av: 'av', Elul: 'elul' };

  function pad(n) { return (n < 10 ? '0' : '') + n; }
  function ymd(d) { return d.getFullYear() + '-' + pad(d.getMonth() + 1) + '-' + pad(d.getDate()); }
  function today() { return ymd(new Date()); }
  function dateOf(s) { var p = s.split('-'); return new Date(+p[0], +p[1] - 1, +p[2]); }
  function addDays(s, n) { var d = dateOf(s); d.setDate(d.getDate() + n); return ymd(d); }
  function dayDiff(a, b) { // כמה ימים מ-a עד b
    var pa = a.split('-'), pb = b.split('-');
    return Math.round((Date.UTC(+pb[0], pb[1] - 1, +pb[2]) - Date.UTC(+pa[0], pa[1] - 1, +pa[2])) / 864e5);
  }
  function isoDay(iso) { return iso ? ymd(new Date(iso)) : ''; }
  function nextThursday() { var d = new Date(); return addDays(today(), (4 - d.getDay() + 7) % 7); }
  function daysWord(n) { return n === 1 ? 'יום אחד' : n === 2 ? 'יומיים' : n + ' ימים'; }
  function shortDate(s) { var p = s.split('-'); return (+p[2]) + '.' + (+p[1]); }
  function fullDate(iso) { var d = new Date(iso); return d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); }
  function timeOf(iso) { var d = new Date(iso); return pad(d.getHours()) + ':' + pad(d.getMinutes()); }
  function gim(n) { // מספר באותיות: 5 → ה׳, 15 → ט״ו, 5787 → תשפ״ז
    var ones = ['', 'א', 'ב', 'ג', 'ד', 'ה', 'ו', 'ז', 'ח', 'ט'], tens = ['', 'י', 'כ', 'ל', 'מ', 'נ', 'ס', 'ע', 'פ', 'צ'];
    var s = '';
    n = n % 1000;
    while (n >= 400) { s += 'ת'; n -= 400; }
    if (n >= 100) { s += ['', 'ק', 'ר', 'ש'][Math.floor(n / 100)]; n %= 100; }
    if (n === 15) s += 'טו'; else if (n === 16) s += 'טז'; else s += tens[Math.floor(n / 10)] + ones[n % 10];
    return s.length === 1 ? s + '׳' : s.slice(0, -1) + '״' + s.slice(-1);
  }
  function hebDate(iso) {
    try {
      var f = new Intl.DateTimeFormat('he-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' });
      if (!f.formatToParts) return f.format(new Date(iso));
      return f.formatToParts(new Date(iso)).map(function (p) {
        return (p.type === 'day' || p.type === 'year') && /^\d+$/.test(p.value) ? gim(+p.value) : p.value;
      }).join('');
    } catch (e) { return ''; }
  }
  /** היום העברי והחודש העברי של תאריך (בשביל ברירת מחדל במשימה חוזרת). */
  function hebParts(d) {
    try {
      var o = {};
      new Intl.DateTimeFormat('en-u-ca-hebrew', { day: 'numeric', month: 'long', year: 'numeric' }).formatToParts(d)
        .forEach(function (p) { o[p.type] = p.value; });
      return { d: +o.day, m: EN_HEB[o.month] || 'tishrei' };
    } catch (e) { return { d: 1, m: 'tishrei' }; }
  }
  /** "למתי" = היום שבו מטפלים במשימה. */
  function dueLabel(s) {
    var diff = dayDiff(today(), s);
    if (diff < 0) return { text: 'באיחור ' + daysWord(-diff), cls: 'late' };
    if (diff === 0) return { text: 'להיום', cls: 'today' };
    if (diff === 1) return { text: 'למחר', cls: '' };
    if (diff < 7) return { text: 'ליום ' + DAYS[dateOf(s).getDay()] + ' ' + shortDate(s), cls: '' };
    return { text: 'ל-' + shortDate(s), cls: '' };
  }
  function remindDay(t) { return t.remindAt ? isoDay(t.remindAt) : ''; }
  /** היום שבו מגיע זמן הטיפול במשימה: המוקדם מבין "למתי" ויום התזכורת. '' = בלי תאריך. */
  function taskDay(t) { var a = t.dueDate || '', b = remindDay(t); return !a ? b : !b ? a : (a < b ? a : b); }
  function isFuture(t) { var d = taskDay(t); return !!d && d > today(); }
  /** כמה זמן המשימה פתוחה. short: סימן קצר לכרטיס ("⏳ 3 י׳"), ריק כשנפתחה היום. */
  /** כמה ימים המשימה פתוחה: מיום היצירה, או – אם נקבע/נדחה לה יום מאוחר יותר – מהיום שנקבע (בקשת דוד, 1.12). */
  function ageInfo(t) {
    var created = isoDay(t.createdAt) || today(), from = created, d = taskDay(t);
    if (d && d > from) from = d;
    var n = dayDiff(from, today());
    var text = n <= 0 ? (from === created ? 'נפתחה היום' : '') : 'פתוחה ' + daysWord(n) + (from === created ? '' : ' (מאז ' + shortDate(from) + ')');
    return { n: n, text: text, short: n <= 0 ? '' : '⏳ ' + n + ' י׳', cls: n >= 7 ? 'age-red' : n >= 3 ? 'age-orange' : '' };
  }
  function whenShort(iso) {
    if (!iso) return '';
    return isoDay(iso) === today() ? 'היום ב-' + timeOf(iso) : 'ב-' + shortDate(isoDay(iso));
  }
  function whenLabel(iso) { // היום 14:30 / מחר 09:00 / 20.11 09:00
    var d = isoDay(iso), diff = dayDiff(today(), d);
    return (diff === 0 ? 'היום ' : diff === 1 ? 'מחר ' : shortDate(d) + ' ') + timeOf(iso);
  }
  function dayNum(s) { var p = s.split('-'); return Math.floor(Date.UTC(+p[0], p[1] - 1, +p[2]) / 864e5); }
  function holyDay(s) { return dateOf(s).getDay() === 6 || (S.data.holy || []).indexOf(s) >= 0; }
  /** "עבר יום עבודה": אותה שעה ביום העבודה הבא (שבת וחג לא נספרים). */
  function acceptLate(t) {
    if (t.status !== 'pending') return false;
    var at = new Date(t.assignedAt || t.createdAt);
    if (isNaN(at)) return false;
    var d = addDays(ymd(at), 1);
    while (holyDay(d)) d = addDays(d, 1);
    var dl = dateOf(d);
    dl.setHours(at.getHours(), at.getMinutes(), 0, 0);
    return Date.now() >= dl.getTime();
  }

  // ================================================================ מצב
  function emptyData() { return { ver: '', users: [], tasks: [], comments: [], files: [], series: [], quotes: [], settings: { quoteDays: 1 }, holy: [], notes: [], projects: [] }; }
  var S = {
    token: sget('token', ''),
    me: sget('me', null),
    data: Object.assign(emptyData(), sget('data', null) || {}),
    outbox: sget('outbox', []),
    ups: sget('ups', []),
    seen: sget('seen', null),
    tab: sget('tab', 'mine'),
    wPaint: sget('wPaint', ''), // לשונית תחזוקה שבה פתוח דף הצבע (מזהה העובד)
    meet: sget('meet', null),
    net: 'ok',
    flushing: false, syncing: false, uploading: false, retryTimer: 0, dragging: false, renderLater: false
  };
  var V = { tasks: [], users: [], series: [], comments: {}, files: {}, pending: {}, notes: [], projects: [] }; // הנתונים מהשרת + פעולות שעוד לא נשלחו

  function derive() {
    V.users = S.data.users || [];
    V.tasks = (S.data.tasks || []).map(function (t) { return Object.assign({}, t); });
    V.series = (S.data.series || []).slice();
    V.allComments = (S.data.comments || []).slice();
    V.allFiles = (S.data.files || []).slice();
    V.notes = (S.data.notes || []).map(function (n) { return Object.assign({}, n, { items: (n.items || []).map(function (i) { return { t: i.t, d: i.d ? 1 : 0 }; }), shared: (n.shared || []).slice() }); });
    V.projects = (S.data.projects || []).map(function (p) { return Object.assign({}, p, { shared: (p.shared || []).slice() }); });
    V.pending = {};
    S.outbox.forEach(function (op) {
      applyLocal(V, op);
      if (op.id) V.pending[op.id] = 1;
      if (op.task) V.pending[op.task.id] = 1;
    });
    V.comments = {};
    V.allComments.sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; }).forEach(function (c) {
      (V.comments[c.taskId] = V.comments[c.taskId] || []).push(c);
    });
    V.files = {};
    V.allFiles.forEach(function (f) { (V.files[f.taskId] = V.files[f.taskId] || []).push(f); });
  }
  function findTask(v, id) { for (var i = 0; i < v.tasks.length; i++) if (v.tasks[i].id === id) return v.tasks[i]; return null; }
  function task(id) { return findTask(V, id); }
  function user(id) { for (var i = 0; i < V.users.length; i++) if (V.users[i].id === id) return V.users[i]; return null; }
  function uname(id) { if (S.me && id === S.me.id) return S.me.name; var u = user(id); return u ? u.name : '?'; }
  function isMgr() { return !!S.me && S.me.role === 'manager'; }
  function byName(a, b) { return a.name.localeCompare(b.name, 'he'); }
  function seriesById(id) { for (var i = 0; i < V.series.length; i++) if (V.series[i].id === id) return V.series[i]; return null; }
  function isActive(t) { return t.status === 'pending' || t.status === 'open' || t.status === 'rejected' || t.status === 'returned'; }

  /** מבצע פעולה על הנתונים במכשיר, בדיוק כמו שהשרת יבצע אותה. */
  function applyLocal(v, op) {
    var me = S.me ? S.me.id : '';
    if (op.type === 'noteSave') { // פתק: מחליפים את התוכן (הכותב, השיתוף והנעיצה נשארים)
      var old = null;
      v.notes = v.notes.filter(function (x) { if (x.id === op.note.id) old = x; return x.id !== op.note.id; });
      var nn = Object.assign({}, old || { ownerId: me, shared: [], pinned: !!op.note.pinned, createdAt: op.at }, op.note, { updatedAt: op.at });
      if (old) nn.pinned = old.pinned;
      delete nn.base;
      v.notes.push(nn);
      return;
    }
    if (op.type === 'noteDel' || op.type === 'noteLeave') { v.notes = v.notes.filter(function (x) { return x.id !== op.id; }); return; }
    if (op.type === 'notePin' || op.type === 'noteShare') {
      v.notes.forEach(function (x) { if (x.id !== op.id) return; if (op.type === 'notePin') x.pinned = !!op.pinned; else x.shared = (op.shared || []).slice(); });
      return;
    }
    if (/^proj/.test(op.type)) { projLocal(v, op, me); return; } // פרויקטים
    if (op.type === 'create') {
      if (findTask(v, op.task.id)) return;
      var as = op.task.assigneeId || me;
      var par = op.task.parentId ? findTask(v, op.task.parentId) : null;
      var nt = Object.assign({ note: '', priority: 'normal', dueDate: '', remindAt: '', rank: null, stepRank: null, waitFor: '', memo: [] }, op.task, {
        assigneeId: as, createdById: me, assignedById: me, createdAt: op.at, assignedAt: op.at, updatedAt: op.at, status: as === me || (user(as) || {}).noApp ? 'open' : 'pending'
      });
      if (par) { nt.projectId = par.projectId || ''; nt.parentTitle = par.title; if (par.personal) nt.personal = true; }
      if (as !== me) delete nt.hideMine;
      v.tasks.push(nt);
      return;
    }
    if (op.type === 'stepOrder') {
      var sp = {};
      op.ids.forEach(function (id, i) { sp[id] = i + 1; });
      v.tasks.forEach(function (t) { if (t.parentId === op.id && sp[t.id]) t.stepRank = sp[t.id]; });
      return;
    }
    if (op.type === 'createSeries') {
      if (!v.series.some(function (s) { return s.id === op.series.id; })) v.series.push(Object.assign({}, op.series, { createdById: me, accepted: (op.series.assigneeId || me) === me }));
      return;
    }
    if (op.type === 'stopSeries') { v.series = v.series.filter(function (s) { return s.id !== op.id; }); return; }
    if (op.type === 'delFile') { v.allFiles = v.allFiles.filter(function (f) { return f.id !== op.id; }); return; }
    if (op.type === 'order') {
      var pos = {};
      op.ids.forEach(function (id, i) { pos[id] = i + 1; });
      v.tasks.forEach(function (t) { if (t.assigneeId === (op.uid || me) && t.status === 'open' && pos[t.id]) t.rank = pos[t.id]; });
      return;
    }
    if (op.type === 'autoOrder') { v.tasks.forEach(function (t) { if (t.assigneeId === (op.uid || me)) t.rank = null; }); return; }
    var t = findTask(v, op.id);
    if (!t) return;
    switch (op.type) {
      case 'update':
        if ('assigneeId' in op.fields && op.fields.assigneeId !== t.assigneeId) {
          t.rank = null; t.assignedAt = op.at; t.reason = ''; t.respondedAt = ''; t.assignedById = me; t.waitFor = ''; t.hideMine = false;
          if (t.status !== 'done' && t.status !== 'cancelled') t.status = (op.fields.assigneeId === me || op.fields.assigneeId === t.createdById || (user(op.fields.assigneeId) || {}).noApp) ? 'open' : 'pending';
        }
        if ('remindAt' in op.fields && op.fields.remindAt !== t.remindAt) t.remindSent = false;
        Object.assign(t, op.fields);
        if ('projectId' in op.fields) v.tasks.forEach(function (s) { if (s.parentId === t.id) s.projectId = op.fields.projectId; }); // הצעדים עוברים עם המשימה הראשית
        break;
      case 'accept':
        if (t.status === 'pending') { t.status = 'open'; t.respondedAt = op.at; t.notifyAt = ''; }
        if (t.seriesId) v.tasks.forEach(function (o) { if (o.seriesId === t.seriesId && o.assigneeId === me && o.status === 'pending') o.status = 'open'; });
        break;
      case 'reject': if (t.status === 'pending') { t.status = 'rejected'; t.reason = op.reason; t.rank = null; } break;
      case 'return': if (t.status === 'open') { t.status = 'returned'; t.reason = op.reason; t.rank = null; } break;
      case 'resend':
        if (t.status === 'rejected' || t.status === 'returned') {
          t.status = (t.assigneeId === me || t.assigneeId === t.createdById) ? 'open' : 'pending';
          t.reason = ''; t.respondedAt = ''; t.assignedAt = op.at; t.rank = null;
        }
        if (op.text && !v.allComments.some(function (c) { return c.id === op.cid; })) v.allComments.push({ id: op.cid, taskId: t.id, userId: me, at: op.at, text: op.text, kind: 'comment' });
        break;
      case 'done': if (isActive(t)) { t.status = 'done'; t.doneAt = op.at; t.doneById = me; } break;
      case 'reopen': t.status = 'open'; t.doneAt = ''; t.doneById = ''; break;
      case 'cancel': t.status = 'cancelled'; break;
      case 'delete': v.tasks = v.tasks.filter(function (x) { return x !== t; }); return;
      case 'comment':
      case 'nudge':
        if (!v.allComments.some(function (c) { return c.id === op.cid; })) v.allComments.push({ id: op.cid, taskId: t.id, userId: me, at: op.at, text: op.text, kind: op.type });
        break;
    }
    t.updatedAt = op.at;
  }

  // ================================================================ שרת
  function api(action, payload, timeoutMs) {
    if (!SERVER) return Promise.resolve({ ok: false, error: 'no_server' });
    var body = JSON.stringify(Object.assign({ action: action, token: S.token || '' }, payload || {}));
    var ctrl = window.AbortController ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, timeoutMs || 40000) : 0;
    return fetch(SERVER, {
      method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: body, redirect: 'follow',
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) { return res.json(); })
      .then(function (j) {
        clearTimeout(timer);
        if (j && j.apiLevel && j.apiLevel > API_LEVEL) showUpdateBanner();
        return j || { ok: false, error: 'server_error' };
      })
      .catch(function (e) { clearTimeout(timer); return { ok: false, error: 'network', message: String((e && e.message) || e) }; });
  }

  var ERR = {
    network: 'אין חיבור לשרת. בדקו את האינטרנט ונסו שוב.',
    bad_code: 'קוד ההזמנה לא נכון, או שפג תוקפו. בדקו את הקוד, או בקשו מהמנהל קוד חדש.',
    locked: 'היו יותר מדי ניסיונות שגויים. נסו שוב בעוד חצי שעה.',
    bad_pin: 'הקוד האישי צריך להיות 4 ספרות.',
    bad_phone: 'מספר הטלפון לא תקין.',
    phone_taken: 'מספר הטלפון הזה כבר רשום אצל עובד אחר.',
    bad_login: 'מספר הטלפון או הקוד האישי לא נכונים.',
    sb_only: 'בחשבון הזה עובדים רק על המשימות שלך ועל השבושים.',
    pin_locked: 'הכניסה נעולה אחרי 5 ניסיונות שגויים. בקשו מהמנהל קוד הזמנה חדש.',
    forbidden: 'אין לכם הרשאה לפעולה הזו.',
    not_found: 'המשימה לא נמצאה. ייתכן שנמחקה.',
    busy: 'השרת עמוס כרגע. נסו שוב בעוד רגע.',
    no_name: 'צריך למלא שם.',
    no_title: 'צריך למלא מה צריך לעשות.',
    no_reason: 'צריך לכתוב סיבה.',
    no_text: 'צריך לכתוב משהו.',
    not_open: 'המשימה כבר לא פתוחה.',
    bad_assignee: 'העובד שנבחר כבר לא פעיל.',
    bad_rule: 'הגדרת החזרה לא תקינה.',
    self: 'אי אפשר להשבית את עצמכם או לשנות את ההרשאה של עצמכם.',
    too_big: 'הקובץ גדול מדי (עד 10MB).',
    bad_supervisor: 'צריך לבחור אחראי/ת שיש לו/ה אפליקציה.',
    is_supervisor: 'העובד הזה אחראי על עובד בלי אפליקציה. קודם מעבירים את האחריות למישהו אחר.',
    no_app: 'לעובד הזה אין אפליקציה, ולכן אין לו קוד הזמנה.',
    bad_type: 'אפשר לצרף תמונות, הקלטות, PDF, Word, Excel, PowerPoint וקובצי טקסט.',
    bad_email: 'כתובת המייל לא תקינה.',
    bad_calendar: 'מזהה היומן לא תקין. הוא נראה כמו כתובת מייל.',
    calendar_not_allowed: 'אפשר לחבר יומן ראשי רק אם המנהל רשם אצלך את כתובת ה-Gmail הזו. אפשר לחבר יומן נוסף (מזהה שמסתיים ב-group.calendar.google.com).',
    calendar_taken: 'היומן הזה כבר מחובר לעובד אחר.',
    calendar_not_shared: 'השרת לא רואה את היומן. בדקו שהוא שותף עם חשבון העמותה עם "הצגת כל פרטי האירוע".',
    quiet: 'בשבת ובחג לא נשלחות התראות.',
    no_device: 'המכשיר עוד לא רשום להתראות. לחצו קודם "הפעלת התראות".',
    server_error: 'תקלה בשרת. נסו שוב, ואם זה חוזר, ספרו למנהל.',
    no_server: 'השרת עוד לא הוגדר.',
    too_many_notes: 'אפשר לשמור עד 300 פתקים. מחקו פתקים ישנים ונסו שוב.',
    personal_task: 'משימה אישית נשארת אצלך.',
    bad_parent: 'המשימה הראשית לא נמצאה.',
    parent_closed: 'המשימה הראשית כבר סגורה. פתחו אותה מחדש כדי להוסיף צעדים.',
    bad_project: 'הפרויקט לא נמצא, או שהשיתוף שלו הוסר.',
    proj_changed: 'מישהו אחר עדכן בינתיים את הרשימה בפרויקט. הרשימה רועננה – בדקו ועדכנו שוב.',
    too_many_projects: 'אפשר עד 100 פרויקטים. העבירו לארכיון או מחקו פרויקטים ישנים.'
  };
  function errText(r) {
    var t = ERR[r && r.error] || ('שגיאה: ' + ((r && (r.message || r.error)) || 'לא ידועה'));
    if (r && r.error === 'bad_login' && r.left) t += ' נשארו ' + r.left + ' ניסיונות.';
    return t;
  }

  // ---------------------------------------------------------------- תור שליחה
  var flushT = 0;
  function queue(op) {
    op.opId = rid();
    op.at = new Date().toISOString();
    S.outbox.push(op);
    sset('outbox', S.outbox);
    sset('outboxOwner', S.me && S.me.id);
    derive();
    render();
    clearTimeout(flushT);
    flushT = setTimeout(flush, 350);
  }

  function flush() {
    if (S.flushing || !S.outbox.length || !S.token) return Promise.resolve();
    S.flushing = true;
    setNet('saving');
    var batch = S.outbox.slice(0, 25);
    var sent = {};
    batch.forEach(function (op) { sent[op.opId] = 1; });
    return api('ops', { ops: batch }).then(function (r) {
      S.flushing = false;
      if (r.ok) {
        S.outbox = S.outbox.filter(function (op) { return !sent[op.opId]; });
        sset('outbox', S.outbox);
        var bad = (r.results || []).filter(function (x) { return !x.ok; });
        if (bad.length) toast(errText(bad[0]));
        takeSnapshot(r);
        if (S.outbox.length) return flush();
        setNet('ok');
        processUploads();
      } else if (r.error === 'auth') {
        lostLogin();
      } else if (r.error === 'network' || r.error === 'busy' || r.error === 'server_error') {
        setNet('offline');
        clearTimeout(S.retryTimer);
        S.retryTimer = setTimeout(flush, 15000);
      } else { // הבקשה נדחתה כולה: לא נתקעים עליה
        S.outbox = S.outbox.filter(function (op) { return !sent[op.opId]; });
        sset('outbox', S.outbox);
        toast(errText(r));
        setNet('ok');
        derive();
        render();
      }
    });
  }

  function sync(force) {
    if (!S.token || S.syncing) return Promise.resolve();
    if (S.outbox.length) return flush();
    S.syncing = true;
    return api('sync', { since: force ? '' : S.data.ver }).then(function (r) {
      S.syncing = false;
      if (r.ok) { if (!r.same) takeSnapshot(r); setNet('ok'); processUploads(); }
      else if (r.error === 'auth') lostLogin();
      else if (r.error === 'network') setNet('nonet');
    });
  }

  function tick() {
    if (!S.token) return;
    if (isScoped()) { CLEAN.tick(); return; } // עובד ניקיון / עמדה: אין משימות
    if (S.outbox.length) flush(); else sync();
    if (S.me && S.me.cleanAdmin && window.CLEAN) CLEAN.tick(); // אחראי ניקיון: גם בלשונית אחרת (המונה של בקשות ההעברה)
  }

  function takeSnapshot(r) {
    if (r.me) { S.me = r.me; sset('me', S.me); }
    if (r.tasks) {
      var d = emptyData();
      Object.keys(d).forEach(function (k) { if (r[k] !== undefined) d[k] = r[k]; });
      if (r.allQuotes) d.allQuotes = r.allQuotes;
      if (r.quoteLog) d.quoteLog = r.quoteLog;
      if (r.intake) d.intake = r.intake;
      S.data = d;
      sset('data', S.data);
    }
    derive();
    render();
    if (NE && NE.refresh) NE.refresh();
  }

  function setNet(state) { S.net = state; renderSync(); }

  function lostLogin() {
    var msg = 'הכניסה במכשיר הזה בוטלה. אפשר להיכנס שוב עם מספר הטלפון והקוד האישי, או לבקש מהמנהל קוד הזמנה חדש.';
    clearLocal();
    showLogin(msg);
  }

  function clearLocal() {
    S.token = ''; S.me = null; S.data = emptyData(); S.seen = null; S.meet = null; S.ups = [];
    ['token', 'me', 'data', 'seen', 'meet', 'ups', 'pushToken', 'pushAt'].forEach(sdel);
    if (window.CLEAN) CLEAN.clear();
    if (window.PAINT) PAINT.clear();
    if (window.SHABUSH) SHABUSH.clear();
    S.wPaint = ''; sdel('wPaint');
    idbClear();
    while (stack.length) stack.pop();
    showTop();
    derive();
  }

  // ================================================================ קבצים: שמירה במכשיר והעלאה
  var DB = null;
  function idb() {
    return new Promise(function (res, rej) {
      if (DB) { res(DB); return; }
      if (!window.indexedDB) { rej(new Error('no idb')); return; }
      var r = indexedDB.open('tt', 1);
      r.onupgradeneeded = function () { var d = r.result; ['up', 'files', 'share'].forEach(function (n) { if (!d.objectStoreNames.contains(n)) d.createObjectStore(n); }); };
      r.onsuccess = function () { DB = r.result; res(DB); };
      r.onerror = function () { rej(r.error); };
    });
  }
  function idbDo(store, mode, fn) {
    return idb().then(function (db) {
      return new Promise(function (res, rej) {
        var tx = db.transaction(store, mode), req = fn(tx.objectStore(store));
        tx.oncomplete = function () { res(req ? req.result : undefined); };
        tx.onerror = function () { rej(tx.error); };
      });
    });
  }
  function idbGet(store, key) { return idbDo(store, 'readonly', function (s) { return s.get(key); }); }
  function idbPut(store, key, val) { return idbDo(store, 'readwrite', function (s) { return s.put(val, key); }); }
  function idbDel(store, key) { return idbDo(store, 'readwrite', function (s) { return s.delete(key); }); }
  function idbClear() { ['up', 'files', 'share'].forEach(function (n) { idbDo(n, 'readwrite', function (s) { return s.clear(); }).catch(function () {}); }); }

  function blobToB64(blob) {
    return new Promise(function (resolve, reject) {
      var fr = new FileReader();
      fr.onload = function () { resolve(String(fr.result).split(',')[1] || ''); };
      fr.onerror = function () { reject(fr.error); };
      fr.readAsDataURL(blob);
    });
  }
  function b64ToBlob(b64, mime) {
    var bin = atob(b64), len = bin.length, bytes = new Uint8Array(len);
    for (var i = 0; i < len; i++) bytes[i] = bin.charCodeAt(i);
    return new Blob([bytes], { type: mime });
  }
  function kb(n) { return n >= 1048576 ? (n / 1048576).toFixed(1) + 'MB' : Math.max(1, Math.round(n / 1024)) + 'KB'; }

  function resizeImage(file, max, quality) {
    return new Promise(function (resolve, reject) {
      var url = URL.createObjectURL(file);
      var img = new Image();
      img.onload = function () {
        var scale = Math.min(1, max / Math.max(img.naturalWidth, img.naturalHeight));
        var w = Math.round(img.naturalWidth * scale), hh = Math.round(img.naturalHeight * scale);
        var c = document.createElement('canvas'); c.width = w; c.height = hh;
        c.getContext('2d').drawImage(img, 0, 0, w, hh);
        URL.revokeObjectURL(url);
        c.toBlob(function (b) { b ? resolve(b) : reject(new Error('toBlob')); }, 'image/jpeg', quality);
      };
      img.onerror = function () { URL.revokeObjectURL(url); reject(new Error('לא הצלחתי לקרוא את התמונה')); };
      img.src = url;
    });
  }

  // מסמכים שמותר לצרף (חייב להתאים ל-DOC_MIMES בשרת)
  var DOC_EXT = {
    pdf: 'application/pdf', doc: 'application/msword', docx: 'application/vnd.openxmlformats-officedocument.wordprocessingml.document',
    xls: 'application/vnd.ms-excel', xlsx: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
    ppt: 'application/vnd.ms-powerpoint', pptx: 'application/vnd.openxmlformats-officedocument.presentationml.presentation',
    txt: 'text/plain', csv: 'text/csv'
  };
  var DOC_ACCEPT = Object.keys(DOC_EXT).map(function (e) { return '.' + e; }).concat(Object.keys(DOC_EXT).map(function (e) { return DOC_EXT[e]; })).join(',');
  function isDocMime(m) { return Object.keys(DOC_EXT).some(function (e) { return DOC_EXT[e] === m; }); }

  /** קובץ שנבחר/הוקלט → צרופה מוכנה {fid, blob, mime, name, kind, dur}. */
  function makeAttachment(file, dur) {
    var mime = String(file.type || '').split(';')[0].toLowerCase();
    var ext = (String(file.name || '').match(/\.([a-z0-9]+)$/i) || [])[1];
    ext = ext ? ext.toLowerCase() : '';
    // טלפונים לפעמים לא יודעים את סוג הקובץ (ריק או octet-stream): לפי הסיומת
    if ((!mime || mime === 'application/octet-stream' || !isDocMime(mime) && !/^(image|audio)\//.test(mime)) && DOC_EXT[ext]) mime = DOC_EXT[ext];
    if (/^image\//.test(mime) && mime !== 'image/gif') {
      return resizeImage(file, 1600, 0.82).then(function (b) {
        return { fid: rid(), blob: b, mime: 'image/jpeg', name: 'תמונה.jpg', kind: 'image', dur: 0 };
      });
    }
    var kind = /^image\/(jpeg|png|webp|gif)$/.test(mime) ? 'image' : /^audio\//.test(mime) ? 'audio' : mime === 'application/pdf' ? 'pdf' : isDocMime(mime) ? 'doc' : '';
    if (!kind) return Promise.reject(new Error(ERR.bad_type));
    if (file.size > 10 * 1024 * 1024) return Promise.reject(new Error(ERR.too_big));
    return Promise.resolve({ fid: rid(), blob: file, mime: mime, name: file.name || (kind === 'audio' ? 'הקלטה' : 'קובץ'), kind: kind, dur: dur || 0 });
  }

  /** שומר צרופה בתור ההעלאה (במכשיר) ומעלה ברקע. */
  function queueUpload(taskId, a) {
    var meta = { fid: a.fid, taskId: taskId, mime: a.mime, name: a.name, kind: a.kind, dur: a.dur || 0, tries: 0 };
    blobUrl[a.fid] = URL.createObjectURL(a.blob);
    return idbPut('up', a.fid, a.blob).then(function () {
      S.ups.push(meta);
      sset('ups', S.ups);
      render();
      processUploads();
    }, function () { toast('לא הצלחתי לשמור את הקובץ במכשיר.'); });
  }

  var upTimer = 0;
  function processUploads() {
    if (S.uploading || !S.ups.length || !S.token) return;
    var onServer = {};
    (S.data.tasks || []).forEach(function (t) { onServer[t.id] = 1; });
    var meta = S.ups.filter(function (u) { return onServer[u.taskId]; })[0];
    if (!meta) return; // המשימה עוד לא נשמרה בשרת: מחכים
    S.uploading = true;
    idbGet('up', meta.fid).then(function (blob) {
      if (!blob) throw new Error('missing');
      return blobToB64(blob).then(function (data) {
        return api('upload', { fid: meta.fid, taskId: meta.taskId, data: data, mime: meta.mime, name: meta.name, dur: meta.dur }, 120000)
          .then(function (r) { return { r: r, blob: blob }; });
      });
    }).then(function (x) {
      S.uploading = false;
      var r = x.r;
      if (r.ok) {
        idbPut('files', meta.fid, x.blob).catch(function () {});
        dropUpload(meta.fid);
        sync(true);
        return;
      }
      if (r.error === 'auth') { lostLogin(); return; }
      if (r.error === 'network' || r.error === 'busy' || r.error === 'server_error') {
        clearTimeout(upTimer);
        upTimer = setTimeout(processUploads, 20000);
        render();
        return;
      }
      meta.tries = (meta.tries || 0) + 1;
      if (r.error !== 'not_found' || meta.tries >= 3) { dropUpload(meta.fid); toast('הקובץ לא נשמר: ' + errText(r)); }
      else sset('ups', S.ups);
    }, function () {
      S.uploading = false;
      dropUpload(meta.fid);
    });
  }
  function dropUpload(fid) {
    S.ups = S.ups.filter(function (u) { return u.fid !== fid; });
    sset('ups', S.ups);
    idbDel('up', fid).catch(function () {});
    render();
    setTimeout(processUploads, 50);
  }

  var blobUrl = {}; // fid → כתובת מקומית לתצוגה
  function fileUrl(f) {
    if (blobUrl[f.id]) return Promise.resolve(blobUrl[f.id]);
    return idbGet('files', f.id).catch(function () { return null; }).then(function (b) {
      if (b) return b;
      return api('file', { id: f.id }, 90000).then(function (r) {
        if (!r.ok) throw new Error(errText(r));
        var blob = b64ToBlob(r.data, r.mime || f.mime);
        idbPut('files', f.id, blob).catch(function () {});
        return blob;
      });
    }).then(function (b) { blobUrl[f.id] = blobUrl[f.id] || URL.createObjectURL(b); return blobUrl[f.id]; });
  }

  // ================================================================ התראות (Firebase)
  var FB_VER = '10.14.1';
  var messaging = null;
  function pushSupported() {
    return 'Notification' in window && 'serviceWorker' in navigator && 'PushManager' in window &&
      !!(CFG.firebase && CFG.firebase.apiKey) && location.protocol === 'https:';
  }
  function pushHere() { return pushSupported() && Notification.permission === 'granted' && !!sget('pushToken', ''); }
  function loadScript(src) {
    return new Promise(function (resolve, reject) {
      var s = document.createElement('script'); s.src = src;
      s.onload = resolve; s.onerror = function () { reject(new Error('לא הצלחתי לטעון את רכיב ההתראות')); };
      document.head.appendChild(s);
    });
  }
  function loadFirebase() {
    if (window.firebase && window.firebase.messaging) return Promise.resolve();
    var base = 'https://www.gstatic.com/firebasejs/' + FB_VER + '/';
    return loadScript(base + 'firebase-app-compat.js').then(function () { return loadScript(base + 'firebase-messaging-compat.js'); });
  }
  function registerPush() {
    return loadFirebase().then(function () {
      if (!firebase.apps.length) firebase.initializeApp(CFG.firebase);
      if (!messaging) {
        messaging = firebase.messaging();
        messaging.onMessage(function (p) {
          // האפליקציה פתוחה: Firebase לא מציג התראה בעצמו, אז מציגים אותה כאן (עם הצליל של הטלפון)
          var n = (p && p.notification) || {}, d = (p && p.data) || {};
          var title = d.title || n.title || 'עדכון', body = d.body || n.body || '';
          tick();
          showLocalNotification(title, body, d);
          toast(title + (body ? ': ' + body : ''), d.taskId ? 'פתיחה' : null, d.taskId ? function () { openTask(d.taskId, { title: title, body: body, kind: d.kind || '' }); } : null);
        });
      }
      return navigator.serviceWorker.ready;
    }).then(function (reg) {
      var opts = { serviceWorkerRegistration: reg };
      if (CFG.vapidKey) opts.vapidKey = CFG.vapidKey;
      return messaging.getToken(opts);
    }).then(function (token) {
      if (!token) throw new Error('לא התקבל אישור מהשירות');
      return api('pushRegister', { pushToken: token, platform: deviceName() }).then(function (r) {
        if (!r.ok) throw new Error(errText(r));
        sset('pushToken', token);
        sset('pushAt', Date.now());
        return token;
      });
    });
  }
  function showLocalNotification(title, body, d) {
    if (!('serviceWorker' in navigator) || !window.Notification || Notification.permission !== 'granted') return;
    navigator.serviceWorker.ready.then(function (reg) {
      return reg.showNotification(title, {
        body: body, icon: 'icon-192.png', badge: 'icon-192.png', lang: 'he', dir: 'rtl',
        tag: d.taskId || d.kind || 'tt', renotify: true, requireInteraction: d.kind === 'remind', vibrate: [300, 120, 300],
        data: { ttTask: d.taskId || '', ttKind: d.kind || '', ttLink: APP_URL + (d.taskId ? '#t=' + d.taskId : '') }
      });
    }).catch(function () { /* לא חשוב */ });
  }
  function testPush(btn) {
    busy(btn, true, 'שולח…');
    api('pushTest', {}).then(function (r) {
      busy(btn, false);
      toast(r.ok ? 'נשלחה התראת ניסיון. היא אמורה להגיע תוך כמה שניות.' : errText(r));
    });
  }

  /** הפעלה בלחיצה (חייב לבקש אישור מיד בלחיצה, אחרת אייפון חוסם). */
  function enablePush(btn) {
    if (!pushSupported()) {
      toast(IS_IOS && !standalone() ? 'באייפון צריך קודם להתקין את האפליקציה למסך הבית ולפתוח אותה מהאייקון.' : 'המכשיר או הדפדפן הזה לא תומכים בהתראות.');
      return;
    }
    busy(btn, true, 'מפעיל…');
    var p = Notification.requestPermission();
    var permP = (p && p.then) ? p : new Promise(function (r) { setTimeout(function () { r(Notification.permission); }, 800); });
    permP.then(function (perm) {
      if (perm !== 'granted') throw new Error(perm === 'denied' ? 'ההתראות חסומות. צריך לאפשר אותן בהגדרות הטלפון או הדפדפן (פרטים בהגדרות).' : 'לא אישרתם התראות.');
      return registerPush();
    }).then(function () {
      busy(btn, false);
      toast('ההתראות הופעלו ✓');
      render();
    }).catch(function (e) {
      busy(btn, false);
      toast('לא הצליח: ' + e.message);
    });
  }
  function refreshPush() { // רענון שקט של רישום המכשיר (פעם ב-3 ימים)
    if (!pushSupported() || Notification.permission !== 'granted' || !S.token) return;
    if (sget('pushToken', '') && Date.now() - sget('pushAt', 0) < 3 * 864e5) { if (!messaging) registerPush().catch(function () {}); return; }
    registerPush().catch(function () {});
  }

  // ================================================================ עדכונים חדשים ("נקרא")
  function seenAt(taskId) {
    if (!S.seen) return '';
    var x = S.seen.t[taskId] || '';
    return x > S.seen.base ? x : S.seen.base;
  }
  function markSeen(taskId) {
    if (!S.seen) return;
    S.seen.t[taskId] = new Date().toISOString();
    var keys = Object.keys(S.seen.t);
    if (keys.length > 400) keys.sort(function (a, b) { return S.seen.t[a] < S.seen.t[b] ? -1 : 1; }).slice(0, 100).forEach(function (k) { delete S.seen.t[k]; });
    sset('seen', S.seen);
  }
  function markAllSeen() { S.seen = { base: new Date().toISOString(), t: {} }; sset('seen', S.seen); render(); }
  /** אירועים חדשים במשימות שלי ושנתתי: תגובות, אישורים, דחיות וביצוע. */
  function activity() {
    var me = S.me.id, out = [];
    V.tasks.forEach(function (t) {
      var mine = t.assigneeId === me, gave = giverOf(t) === me && t.assigneeId !== me;
      if (!mine && !gave) return;
      var since = seenAt(t.id);
      (V.comments[t.id] || []).forEach(function (c) {
        if (c.userId !== me && c.at > since) out.push({ taskId: t.id, at: c.at, who: c.userId, text: c.text, kind: c.kind, title: t.title });
      });
      if (gave && t.status === 'done' && t.doneById && t.doneById !== me && t.doneAt > since) {
        out.push({ taskId: t.id, at: t.doneAt, who: t.doneById, text: '✓ ביצע/ה את המשימה', kind: 'system', title: t.title });
      }
    });
    return out.sort(function (a, b) { return a.at < b.at ? 1 : -1; });
  }
  /** '' = אין חדש; 'c' = תגובה או הקפצה חדשה; 's' = עדכון אחר (אישור, דחייה, קובץ). */
  function unreadComments(t) {
    var since = seenAt(t.id), me = S.me.id, kind = '';
    (V.comments[t.id] || []).forEach(function (c) { if (c.userId !== me && c.at > since) kind = c.kind === 'system' && kind !== 'c' ? 's' : 'c'; });
    return kind;
  }

  // ================================================================ תצוגה ראשית
  function render() {
    if (S.dragging) { S.renderLater = true; return; }
    if (!S.token || !S.me) { if ($('login').classList.contains('hidden')) showLogin(); return; }
    $('login').classList.add('hidden');
    $('app').classList.remove('hidden');
    $('who').textContent = S.me.name;
    var sc = isScoped();
    document.body.classList.toggle('scoped', sc);
    $('btnNotes').classList.toggle('hidden', sc || sbOnly());
    $('btnNotes').classList.toggle('on', S.tab === 'notes');
    $('btnNotes').setAttribute('aria-pressed', S.tab === 'notes' ? 'true' : 'false');
    $('btnProj').classList.toggle('hidden', sc || sbOnly());
    $('btnProj').classList.toggle('on', S.tab === 'projects');
    $('btnProj').setAttribute('aria-pressed', S.tab === 'projects' ? 'true' : 'false');
    document.querySelector('.top .brandname').textContent = sc ? 'ניקיון' : 'משימות';
    if (sc) { CLEAN.renderScoped(); renderSync(); refreshSheet(); return; } // עובד ניקיון / עמדה: רק מסך הניקיון
    renderTabs();
    renderView();
    renderSync();
    refreshSheet();
  }
  function isScoped() { return !!(S.me && S.me.scope) && !!window.CLEAN; }
  /** "שבושים בלבד" (31.12): רק "שלי" ו"שבושים". בלי מתן משימות לאחרים, פרויקטים, פתקים והיסטוריה. השרת אוכף. */
  function sbOnly() { return !!(S.me && S.me.sbOnly); }

  function renderSync() {
    var el = $('syncState');
    var n = S.outbox.length + S.ups.length;
    var map = {
      saving: ['שומר…', 'saving'],
      offline: ['⚠ ממתין לשמירה (' + n + ')', 'offline'],
      nonet: ['אין חיבור', 'nonet']
    };
    var st = S.net === 'ok' && n ? 'saving' : S.net;
    var m = map[st];
    if (!m || (st === 'saving' && !n)) { el.classList.add('hidden'); return; }
    el.textContent = m[0];
    el.className = 'sync ' + m[1];
  }

  function renderTabs() {
    var me = S.me.id;
    var mineN = V.tasks.filter(function (t) { return t.assigneeId === me && (t.status === 'pending' || (t.status === 'open' && !isFuture(t) && inMine(t))); }).length;
    var givenN = V.tasks.filter(function (t) { return giverOf(t) === me && t.assigneeId !== me && isActive(t); }).length;
    var tabs = [['mine', 'שלי', mineN], ['given', 'נתתי', givenN]];
    myWorkers().forEach(function (u) { // לשונית לכל עובד בלי אפליקציה שאני אחראי עליו (מנהל: לכולם)
      var n = V.tasks.filter(function (t) { return t.assigneeId === u.id && t.status === 'open' && !isFuture(t); }).length;
      tabs.push(['w:' + u.id, '🔧 ' + firstName(u.name), n]);
    });
    myTeam().forEach(function (u) { // לשונית לכל עובד שאני האחראי/ת הישיר/ה שלו (צפייה)
      var n = V.tasks.filter(function (t) { return t.assigneeId === u.id && (t.status === 'pending' || (t.status === 'open' && !isFuture(t))); }).length;
      tabs.push(['w:' + u.id, '👤 ' + firstName(u.name), n]);
    });
    if (isMgr()) tabs.push(['team', 'צוות', 0]);
    if (S.me.cleanAdmin && window.CLEAN) { var cb = CLEAN.badge(); tabs.push(['clean', cb ? '🧹' : '🧹 ניקיון', cb]); } // עם בקשות שמחכות: רק הסמל והמונה, כדי שהמספר לא ייחתך
    if (S.me.shabush && window.SHABUSH) tabs.push(['shabush', '🎯 שבושים', 0]); // גיוס בחורים (shabush.js)
    tabs.push(['history', 'היסטוריה', 0]);
    if (sbOnly()) tabs = tabs.filter(function (t) { return t[0] === 'mine' || t[0] === 'shabush'; });
    if ((sbOnly() || (S.tab !== 'notes' && S.tab !== 'projects')) && !tabs.some(function (t) { return t[0] === S.tab; })) S.tab = 'mine'; // פתקים ופרויקטים: נפתחים מהכפתורים למעלה
    var nav = $('tabs');
    nav.textContent = '';
    nav.classList.toggle('many', tabs.length > 4);
    // יותר מ-4 לשוניות: בטלפון שתי שורות (או יותר), כדי שהשמות לא ייחתכו. מספר הלשוניות בשורה מתחלק שווה (7 → 4+3, 6 → 3+3)
    nav.style.setProperty('--cols', String(tabs.length > 4 ? Math.ceil(tabs.length / Math.ceil(tabs.length / 4)) : tabs.length));
    tabs.forEach(function (t) {
      var on = S.tab === t[0];
      nav.appendChild(h('button', {
        class: 'tab' + (on ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': on ? 'true' : 'false', 'data-tab': t[0],
        onclick: function () { S.tab = t[0]; sset('tab', S.tab); render(); window.scrollTo(0, 0); }
      }, [t[1], t[2] ? h('span', { class: 'count', text: String(t[2]) }) : null]));
    });
  }

  function renderView() {
    var el = $('view');
    var keep = histKeep();
    searchBar();
    el.textContent = '';
    $('fab').classList.toggle('hidden', S.tab === 'clean' || paintMode());
    $('fab').setAttribute('aria-label', S.tab === 'notes' ? 'פתק חדש' : S.tab === 'projects' ? 'פרויקט חדש' : S.tab === 'shabush' ? 'בחור חדש' : 'משימה חדשה');
    var q = paintMode() ? '' : (LQ[S.tab] || '').trim();
    if (S.tab === 'clean') CLEAN.view(el);
    else if (S.tab === 'shabush') SHABUSH.view(el, q);
    else if (S.tab === 'notes') viewNotes(el, q);
    else if (S.tab === 'projects') viewProjects(el, q);
    else if (q && (S.tab !== 'team' || isMgr())) viewSearch(el, q);
    else if (S.tab.indexOf('w:') === 0) viewWorker(el, S.tab.slice(2));
    else if (S.tab === 'given') viewGiven(el);
    else if (S.tab === 'team' && isMgr()) viewTeam(el);
    else if (S.tab === 'history') viewHistory(el, keep);
    else viewMine(el);
  }

  // ---------------------------------------------------------------- חיפוש ב"שלי" / "נתתי" / "צוות"
  // תיבת החיפוש יושבת מחוץ ל-#view, כך שעדכון הרשימה לא סוגר את המקלדת באמצע הקלדה.
  var LQ = { mine: '', given: '', team: '', notes: '', projects: '', shabush: '' };
  var LQ_PH = { mine: '🔍 חיפוש במשימות שלי', given: '🔍 חיפוש במשימות שנתתי', team: '🔍 חיפוש בכל משימות הצוות', notes: '🔍 חיפוש בפתקים', projects: '🔍 חיפוש בפרויקטים', shabush: '🔍 חיפוש לפי שם, ישיבה, יישוב או טלפון' };
  function searchBar() {
    var wrap = $('searchWrap'), qi = $('listQ'), x = $('listQx');
    var on = (LQ.hasOwnProperty(S.tab) || S.tab.indexOf('w:') === 0) && (S.tab !== 'team' || isMgr()) && (S.tab !== 'notes' || V.notes.length > 0) && (S.tab !== 'projects' || V.projects.length > 3) && !paintMode();
    wrap.classList.toggle('hidden', !on);
    if (!on) return;
    if (!qi.getAttribute('data-wired')) {
      qi.setAttribute('data-wired', '1');
      qi.addEventListener('input', function () { LQ[qi.getAttribute('data-tab')] = qi.value; x.classList.toggle('hidden', !qi.value); renderView(); });
      qi.addEventListener('keydown', function (e) {
        if (e.key === 'Enter') qi.blur(); // סוגר את המקלדת ומשאיר את התוצאות
        if (e.key === 'Escape') clearQ();
      });
      x.addEventListener('click', function () { clearQ(); qi.focus(); });
    }
    if (qi.getAttribute('data-tab') !== S.tab) {
      qi.setAttribute('data-tab', S.tab);
      qi.value = LQ[S.tab] || '';
      qi.placeholder = LQ_PH[S.tab] || '🔍 חיפוש במשימות של ' + firstName(uname(S.tab.slice(2)));
    }
    x.classList.toggle('hidden', !qi.value);
  }
  function clearQ() {
    var qi = $('listQ');
    qi.value = '';
    LQ[qi.getAttribute('data-tab')] = '';
    $('listQx').classList.add('hidden');
    renderView();
  }
  function norm(s) { return String(s || '').toLowerCase().replace(/[֑-ׇ]/g, ''); } // בלי ניקוד וטעמים
  /** תוצאות חיפוש: בשם, בהערה, בשם האחראי, בשם מי שנתן ובאנשי הקשר. כל המילים צריכות להופיע. */
  function viewSearch(el, q) {
    var me = S.me.id, words = norm(q).split(/\s+/).filter(Boolean);
    var hits = V.tasks.filter(function (t) {
      if (S.tab === 'mine' && t.assigneeId !== me) return false;
      if (S.tab === 'given' && (giverOf(t) !== me || t.assigneeId === me)) return false;
      if (S.tab.indexOf('w:') === 0 && t.assigneeId !== S.tab.slice(2)) return false;
      var hay = norm(t.title + ' ' + (t.note || '') + ' ' + uname(t.assigneeId) + ' ' + uname(t.createdById) + ' ' + contactsText(t.contacts, true) + ' ' + projName(t.projectId) + ' ' + (t.waitFor || ''));
      return words.every(function (w) { return hay.indexOf(w) >= 0; });
    });
    var rank = { pending: 0, rejected: 0, returned: 0, open: 1, done: 2, cancelled: 3 };
    hits.sort(function (a, b) {
      return ((rank[a.status] || 0) - (rank[b.status] || 0)) ||
        (a.status === 'done' || a.status === 'cancelled' ? (b.doneAt || b.updatedAt || '').localeCompare(a.doneAt || a.updatedAt || '') : autoCmp(a, b));
    });
    if (!hits.length) el.appendChild(h('div', { class: 'empty', text: 'לא נמצאו משימות עם "' + q + '".' }));
    else {
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: hits.length === 1 ? 'נמצאה משימה אחת' : 'נמצאו ' + hits.length + ' משימות' })]));
      var ul = h('ul', { class: 'list', 'data-list': 'search' });
      hits.forEach(function (t) { ul.appendChild(card(t, 'search', false)); });
      el.appendChild(ul);
    }
    el.appendChild(h('p', { class: 'search-note' }, ['משימות ישנות שבוצעו או בוטלו? ',
      h('button', { class: 'link-btn', type: 'button', text: 'לחפש גם בהיסטוריה', onclick: function () {
        H.q = q; S.tab = 'history'; sset('tab', S.tab); render(); window.scrollTo(0, 0);
      } })]));
  }

  // ---------------------------------------------------------------- מיון
  var PR = ['high', 'normal', 'low'];
  var PR_LABEL = { high: '🔴 דחוף', normal: '🟡 רגיל', low: '⚪ לא דחוף' };
  function cmpArr(a, b) { for (var i = 0; i < a.length; i++) { if (a[i] < b[i]) return -1; if (a[i] > b[i]) return 1; } return 0; }
  function autoKey(t, td) {
    return [t.dueDate && t.dueDate < td ? 0 : 1, t.priority === 'high' ? 0 : 1, t.dueDate || '9999-12-31',
      t.priority === 'low' ? 1 : 0, t.createdAt || ''];
  }
  function autoCmp(a, b) { var td = today(); return cmpArr(autoKey(a, td), autoKey(b, td)); }
  function manualCmp(a, b) {
    if (a.rank === null && b.rank === null) return (b.createdAt || '').localeCompare(a.createdAt || ''); // חדשות למעלה
    if (a.rank === null) return -1;
    if (b.rank === null) return 1;
    return a.rank - b.rank;
  }
  function prOf(t) { return PR.indexOf(t.priority) >= 0 ? t.priority : 'normal'; }
  /** המשימות הפתוחות שלי: "להיום" (היום ומה שעבר), קבוצות דחיפות (בלי תאריך), ועתידיות (מחר והלאה). */
  function myOpen(uid) {
    var me = uid || S.me.id, td = today();
    var open = V.tasks.filter(function (t) { return t.assigneeId === me && t.status === 'open' && inMine(t); });
    var todayL = [], future = [], undated = [];
    open.forEach(function (t) {
      if (t.rank === undefined) t.rank = null;
      var d = taskDay(t);
      (!d ? undated : d > td ? future : todayL).push(t);
    });
    var manual = undated.some(function (t) { return t.rank !== null; });
    undated.sort(manual ? manualCmp : autoCmp);
    var groups = { high: [], normal: [], low: [] };
    undated.forEach(function (t) { groups[prOf(t)].push(t); });
    // להיום: קודם משימות עם שעה (לפי השעה), אחר כך בלי שעה: מה שבאיחור, ואז לפי דחיפות
    var timeOfT = function (t) { return t.remindAt && remindDay(t) <= td ? t.remindAt : ''; };
    todayL.sort(function (a, b) {
      var ta = timeOfT(a), tb = timeOfT(b);
      return cmpArr([ta ? 0 : 1, ta, taskDay(a), PR.indexOf(prOf(a)), a.createdAt || ''], [tb ? 0 : 1, tb, taskDay(b), PR.indexOf(prOf(b)), b.createdAt || '']);
    });
    future.sort(function (a, b) { return cmpArr([taskDay(a), a.remindAt || '9', PR.indexOf(prOf(a))], [taskDay(b), b.remindAt || '9', PR.indexOf(prOf(b))]); });
    return { list: groups.high.concat(groups.normal, groups.low), groups: groups, manual: manual, today: todayL, future: future };
  }
  function doneOn(day, uid) {
    return V.tasks.filter(function (t) { return t.assigneeId === uid && t.status === 'done' && isoDay(t.doneAt) === day; })
      .sort(function (a, b) { return (b.doneAt || '').localeCompare(a.doneAt || ''); });
  }

  // ---------------------------------------------------------------- "שלי"
  var CHEER_DONE = ['יישר כח!', 'כל הכבוד, יום פורה!', 'עבודה ברוכה, תודה רבה!', 'מצוין! עוד צעד קדימה.', 'ישר כוחך, רואים את ההשקעה.'];
  // משפטי השראה מושבתים כרגע לפי החלטת דוד (16.11). המשפטים נשמרים בשרת; כדי להחזיר: true
  var SHOW_QUOTES = false;
  function todayQuote() {
    var mq = S.data.settings && S.data.settings.quote; // משפט שהמנהל פרסם לזמן מוגבל
    if (mq && mq.text && mq.until >= today()) return mq;
    if (!SHOW_QUOTES) return null;
    var q = S.data.quotes || [];
    if (!q.length) return null;
    var n = Math.max(1, (S.data.settings && S.data.settings.quoteDays) || 1);
    return q[Math.floor(dayNum(today()) / n) % q.length];
  }
  function todayCard() {
    var td = today(), d = new Date();
    var box = h('div', { class: 'today-card' });
    box.appendChild(h('div', { class: 'today-date', text: 'יום ' + DAYS[d.getDay()] + ' · ' + hebDate(d.toISOString()) + ' · ' + shortDate(td) }));
    var q = todayQuote();
    if (q) box.appendChild(h('div', { class: 'quote' }, [h('span', { class: 'qt', text: '״' + q.text + '״' }), q.source ? h('span', { class: 'qs', text: ' (' + q.source + ')' }) : null]));
    var n = doneOn(td, S.me.id).length;
    var msg;
    if (n) msg = '✓ היום ביצעת ' + (n === 1 ? 'משימה אחת' : n + ' משימות') + '. ' + CHEER_DONE[dayNum(td) % CHEER_DONE.length] + ' 👏';
    else msg = d.getHours() < 16 ? 'משימה אחת קטנה, וזה כבר מתגלגל. בהצלחה!' : 'מחר יום חדש, בהצלחה!';
    if (d.getDay() === 5) msg += ' שבת שלום ומבורכת! 🕯️';
    box.appendChild(h('div', { class: 'cheer', text: msg }));
    return box;
  }
  function pushCard() {
    if (!pushSupported() || Notification.permission !== 'default' || pushHere()) return null;
    if (Date.now() - sget('pushAsk', 0) < 3 * 864e5) return null;
    return h('div', { class: 'box push-card' }, [
      h('h3', { text: '🔔 התראות לטלפון' }),
      h('p', { text: 'כדי לדעת מיד על משימה חדשה, תגובה ותזכורת, צריך להפעיל התראות במכשיר הזה.' }),
      h('div', { class: 'actions' }, [
        h('button', { class: 'btn', type: 'button', text: 'הפעלת התראות', onclick: function (e) { enablePush(e.currentTarget); } }),
        h('button', { class: 'btn secondary', type: 'button', text: 'לא עכשיו', onclick: function () { sset('pushAsk', Date.now()); render(); } })
      ])
    ]);
  }
  function updatesBox() {
    var list = activity();
    if (!list.length) return null;
    var box = h('div', { class: 'updates' });
    box.appendChild(h('div', { class: 'sec' }, [h('span', { text: '🔔 עדכונים חדשים (' + list.length + ')' }),
      h('button', { class: 'link-btn', type: 'button', text: 'סימון הכל כנקרא', onclick: markAllSeen })]));
    list.slice(0, 8).forEach(function (a) {
      var icon = a.kind === 'nudge' ? '🔔' : a.kind === 'system' ? '' : '💬';
      box.appendChild(h('button', { class: 'upd' + (a.kind === 'nudge' ? ' nudge' : ''), type: 'button', 'data-task': a.taskId, onclick: function () { openTask(a.taskId); } }, [
        h('span', { class: 'upd-text', text: (icon ? icon + ' ' : '') + uname(a.who) + ': ' + a.text }),
        h('span', { class: 'upd-sub', text: a.title + ' · ' + whenShort(a.at) })
      ]));
    });
    return box;
  }
  /** הרשימות הפתוחות של עובד (שלי, או של עובד בלי אפליקציה שאני אחראי עליו): להיום, דחיפות, בוצעו היום, עתידיות. */
  function taskLists(el, uid, title, viewOnly) {
    var mine = uid === S.me.id, o = myOpen(uid);
    var listKey = mine ? 'mine' : 'worker';
    el.appendChild(h('div', { class: 'sec' }, [
      h('span', { text: title }),
      viewOnly ? null : o.manual
        ? h('button', { class: 'link-btn', type: 'button', text: 'סדר אוטומטי', onclick: function () { queue(mine ? { type: 'autoOrder' } : { type: 'autoOrder', uid: uid }); toast('הרשימה חזרה לסדר אוטומטי'); } })
        : (o.list.length > 1 ? h('span', { class: 'hint', text: 'גוררים ≡ כדי לשנות סדר' }) : null)
    ]));
    if (o.today.length) {
      el.appendChild(h('div', { class: 'grp-h grp-today', text: '⏰ להיום (' + o.today.length + ')' }));
      var tul = h('ul', { class: 'list grp', 'data-list': listKey, 'data-group': 'today' });
      o.today.forEach(function (t) { tul.appendChild(card(t, 'today', false)); });
      el.appendChild(tul);
    }
    if (!o.list.length && !o.today.length) {
      el.appendChild(h('div', { class: 'empty' }, [h('div', { class: 'big', text: '🎉' }),
        o.future.length ? 'אין משימות להיום.' : 'אין משימות פתוחות.', viewOnly ? null : h('br'), viewOnly ? null : 'לחצו על + כדי להוסיף משימה.']));
    } else {
      PR.forEach(function (p) {
        var g = o.groups[p];
        if (!g.length) return;
        el.appendChild(h('div', { class: 'grp-h grp-' + p, text: PR_LABEL[p] + ' (' + g.length + ')' }));
        var ul = h('ul', { class: 'list grp', 'data-list': listKey, 'data-group': p, 'data-uid': mine ? null : uid });
        g.forEach(function (t) { ul.appendChild(card(t, 'mine', g.length > 1 && !viewOnly)); });
        el.appendChild(ul);
      });
    }
    doneSection(el, 'בוצעו היום (#) 👏', doneOn(today(), uid), 'mine', 'done');
    if (o.future.length) {
      var fKey = mine ? 'showFuture' : 'showFuture.' + uid;
      var showF = !!sget(fKey, false);
      el.appendChild(h('button', { class: 'future-btn', type: 'button', 'aria-expanded': showF ? 'true' : 'false', onclick: function () { sset(fKey, !showF); render(); } },
        [h('span', { text: '📅 משימות עתידיות (' + o.future.length + ')' }), h('span', { class: 'chev', text: showF ? '▴' : '▾' })]));
      if (showF) {
        var ful = h('ul', { class: 'list', 'data-list': 'future' });
        o.future.forEach(function (t) { ful.appendChild(card(t, 'future', false)); });
        el.appendChild(ful);
      }
    }
  }

  // ---------------------------------------------------------------- עובד בלי אפליקציה (למשל תחזוקה)
  function firstName(n) { return String(n || '').split(' ')[0]; }
  /** האם אני מנהל את המשימות של העובד הזה (הוא בלי אפליקציה, ואני האחראי עליו או מנהל). */
  function manages(uid) { var u = user(uid); return !!u && !!u.noApp && (isMgr() || u.supervisorId === S.me.id); }
  /** בלשונית של עובד תחזוקה פתוח דף הצבע (ולא רשימת המשימות). */
  function paintMode() { return !!window.PAINT && S.tab.indexOf('w:') === 0 && S.wPaint === S.tab.slice(2) && manages(S.wPaint); }
  /** למי מגיעה התראה על משימה של העובד הזה: לו, או (בלי אפליקציה) לאחראי עליו. */
  function notifyWho(uid) { var u = user(uid) || {}; return u.noApp ? (u.supervisorId ? uname(u.supervisorId) : '') : u.name || ''; }
  function canDone(t) { return t.assigneeId === S.me.id || manages(t.assigneeId); }
  function myWorkers() { return V.users.filter(function (u) { return u.active && u.noApp && (isMgr() || u.supervisorId === S.me.id); }).sort(byName); }
  /** אני האחראי/ת הישיר/ה של העובד הזה (יש לו אפליקציה): רואה את משימות העבודה שלו, מגיב/ה ומקפיץ/ה. */
  function leads(uid) { var u = user(uid); return !!u && !u.noApp && u.supervisorId === S.me.id; }
  function myTeam() { return V.users.filter(function (u) { return u.active && !u.noApp && u.supervisorId === S.me.id && u.id !== S.me.id; }).sort(byName); }
  function viewWorker(el, uid) {
    var u = user(uid);
    if (!u) { el.appendChild(h('div', { class: 'empty', text: 'העובד לא נמצא.' })); return; }
    if (!u.noApp) { // אני האחראי/ת הישיר/ה: צפייה במשימות העבודה שלו
      el.appendChild(h('div', { class: 'worker-head' }, [
        h('div', { class: 'wh-title', text: '👤 המשימות של ' + u.name }),
        h('div', { class: 'small', text: 'את/ה האחראי/ת הישיר/ה: רואה את משימות העבודה (בלי משימות 🔒 אישיות), ויכול/ה להגיב ולהקפיץ. "בוצע" מסמן/ת ' + firstName(u.name) + '.' }),
        h('div', { class: 'actions' }, h('button', { class: 'btn', type: 'button', text: '+ משימה ל' + firstName(u.name), onclick: function () { openSheet(editSheet(null, { assigneeId: uid })); } }))
      ]));
      var pend = V.tasks.filter(function (t) { return t.assigneeId === uid && t.status === 'pending'; }).sort(function (a, b) { return (a.assignedAt || '').localeCompare(b.assignedAt || ''); });
      if (pend.length) {
        el.appendChild(h('div', { class: 'sec' }, [h('span', { text: '📌 ממתינות לאישור של ' + firstName(u.name) + ' (' + pend.length + ')' })]));
        var pl = h('ul', { class: 'list', 'data-list': 'lead-pending' });
        pend.forEach(function (t) { pl.appendChild(card(t, 'team', false)); });
        el.appendChild(pl);
      }
      taskLists(el, uid, 'המשימות הפתוחות', true);
      return;
    }
    if (window.PAINT && manages(uid)) { // עובד תחזוקה: משימות / דף צבע
      var pm = S.wPaint === uid;
      el.appendChild(h('div', { class: 'chips w-mode' }, [['', '📋 משימות'], [uid, '🎨 צבע']].map(function (o) {
        return h('button', { class: 'opt' + ((pm ? uid : '') === o[0] ? ' on' : ''), type: 'button', 'data-wmode': o[0] ? 'paint' : 'tasks', text: o[1], onclick: function () {
          if (S.wPaint === o[0]) return;
          S.wPaint = o[0]; sset('wPaint', o[0]);
          if (o[0]) PAINT.enter();
          render(); window.scrollTo(0, 0);
        } });
      })));
      if (pm) { PAINT.view(el, uid); return; }
    }
    var sup = u.supervisorId ? (u.supervisorId === S.me.id ? 'אני' : uname(u.supervisorId)) : 'עוד לא נקבע';
    el.appendChild(h('div', { class: 'worker-head' }, [
      h('div', { class: 'wh-title', text: '🔧 המשימות של ' + u.name }),
      h('div', { class: 'small', text: '📵 בלי אפליקציה · אחראי/ת: ' + sup }),
      h('div', { class: 'actions' }, [
        h('button', { class: 'btn', type: 'button', text: '+ משימה ל' + firstName(u.name), onclick: function () { openSheet(editSheet(null, { assigneeId: uid })); } }),
        h('button', { class: 'btn secondary', type: 'button', text: '🖨️ הדפסה', onclick: function () { openSheet(printSheet(uid)); } })
      ])
    ]));
    taskLists(el, uid, 'המשימות הפתוחות');
  }

  // ---------------------------------------------------------------- הדפסה (דף משימות לעובד בלי אפליקציה)
  var PRINT_CSS = '.pa{font-family:Arial,"Segoe UI",sans-serif;color:#000;background:#fff;direction:rtl;font-size:13pt;line-height:1.35}' +
    '.pa h1{font-size:20pt;margin:0 0 4px}.pa .pa-date{font-size:12pt}.pa .pa-sub{font-size:11pt;color:#444;margin:2px 0 10px}' +
    '.pa h2{font-size:14pt;margin:16px 0 6px;border-bottom:2px solid #000;padding-bottom:2px}' +
    '.pa table{width:100%;border-collapse:collapse}.pa tr{page-break-inside:avoid;break-inside:avoid}' +
    '.pa th,.pa td{border:1px solid #555;padding:6px 8px;vertical-align:top;text-align:right}' +
    '.pa th{background:#eee;font-size:11pt}.pa td.bx{width:34px;text-align:center}' +
    '.pa .sq{display:inline-block;width:18px;height:18px;border:2px solid #000;margin-top:2px}' +
    '.pa td.when{width:86px;font-size:11pt}.pa td.blank{width:27%}' +
    '.pa .t{font-weight:700}.pa .n{font-size:11pt;margin-top:3px;white-space:pre-wrap}.pa .m{font-size:10pt;color:#555;margin-top:2px}' +
    '.pa .foot{margin-top:18px;font-size:11pt}.pa .lines div{border-bottom:1px solid #777;height:30px}' +
    '@page{size:A4;margin:14mm}';
  function endOfWeek(td) { return addDays(td, 6 - dateOf(td).getDay()); } // עד שבת
  /** המשימות להדפסה, בסדר של המסך: לפי דחיפות; בתוך כל דחיפות – של היום, אחר כך לפי הסדר שנקבע, ואז עתידיות. */
  function printList(uid, prs, range) {
    var o = myOpen(uid), td = today(), wk = endOfWeek(td), out = [];
    PR.forEach(function (p) {
      if (prs.indexOf(p) < 0) return;
      var inP = function (t) { return prOf(t) === p; };
      var fut = o.future.filter(inP).filter(function (t) { return range === 'all' || (range === 'week' && taskDay(t) <= wk); });
      out.push({ p: p, list: o.today.filter(inP).concat(o.groups[p], fut) });
    });
    return out.filter(function (g) { return g.list.length; });
  }
  /** תוכן הדף כטקסט בלבד: משמש גם להדפסה במסך וגם ל-PDF שהשרת מכין. */
  function printData(u, groups, range, withNotes) {
    var d = new Date(), td = today(), n = 0;
    groups.forEach(function (g) { n += g.list.length; });
    var rangeTxt = { now: 'של היום ומה שפתוח', week: 'עד סוף השבוע', all: 'כל המשימות הפתוחות' }[range];
    return {
      title: 'משימות – ' + u.name,
      date: 'יום ' + DAYS[d.getDay()] + ' · ' + hebDate(d.toISOString()) + ' · ' + shortDate(td) + '.' + d.getFullYear(),
      sub: rangeTxt + ' · ' + (n === 1 ? 'משימה אחת' : n + ' משימות') + ' · מסמנים ✓ בריבוע כשהמשימה בוצעה',
      groups: groups.map(function (g) {
        return {
          label: PR_LABEL[g.p] + ' (' + g.list.length + ')',
          rows: g.list.map(function (t) {
            var day = taskDay(t), when = '—';
            if (day) when = day < td ? 'באיחור (' + shortDate(day) + ')' : day === td ? 'היום' : 'יום ' + DAYS[dateOf(day).getDay()] + ' ' + shortDate(day);
            if (t.remindAt && remindDay(t) === day) when += ' ' + timeOf(t.remindAt);
            return { t: t.title, n: withNotes ? (t.note || '') : '', c: contactsText(t.contacts), w: when, f: t.createdById !== u.id ? 'מאת ' + uname(t.createdById) : '' };
          })
        };
      }),
      foot: (u.supervisorId ? 'אחראי/ת: ' + uname(u.supervisorId) + ' · ' : '') + 'הודפס מאפליקציית המשימות'
    };
  }
  function printDoc(pd) {
    var doc = h('div', { class: 'pa' }, [h('h1', { text: pd.title }), h('div', { class: 'pa-date', text: pd.date }), h('div', { class: 'pa-sub', text: pd.sub })]);
    pd.groups.forEach(function (g) {
      doc.appendChild(h('h2', { text: g.label }));
      var tb = h('table', {}, h('tr', {}, [h('th', { text: '✓' }), h('th', { text: 'משימה' }), h('th', { text: 'למתי' }), h('th', { text: 'הערות' })]));
      g.rows.forEach(function (r) {
        tb.appendChild(h('tr', {}, [
          h('td', { class: 'bx' }, h('span', { class: 'sq' })),
          h('td', {}, [h('div', { class: 't', text: r.t }), r.n ? h('div', { class: 'n', text: r.n }) : null, r.c ? h('div', { class: 'n', text: r.c }) : null, r.f ? h('div', { class: 'm', text: r.f }) : null]),
          h('td', { class: 'when', text: r.w }),
          h('td', { class: 'blank' })
        ]));
      });
      doc.appendChild(tb);
    });
    doc.appendChild(h('div', { class: 'foot' }, [h('div', { text: 'הערות / חוסרים:' }), h('div', { class: 'lines' }, [h('div'), h('div'), h('div')])]));
    doc.appendChild(h('div', { class: 'pa-sub', text: pd.foot }));
    return doc;
  }
  /** שם הקובץ: התאריך של היום, למשל 18.11.2026.pdf */
  function pdfName() { var d = new Date(); return pad(d.getDate()) + '.' + pad(d.getMonth() + 1) + '.' + d.getFullYear() + '.pdf'; }
  function b64ToBytes(s) { var bin = atob(s), out = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i); return out; }
  function saveFile(file) {
    var url = URL.createObjectURL(file);
    var a = h('a', { href: url, download: file.name, class: 'hidden' });
    document.body.appendChild(a);
    a.click();
    setTimeout(function () { a.remove(); URL.revokeObjectURL(url); }, 2000);
  }
  function printSheet(uid) {
    return function (el) {
      var u = user(uid) || { id: uid, name: '' };
      sheetHead(el, '🖨️ הדפסת משימות – ' + u.name);
      var prs = PR.slice(), range = 'now', withNotes = true;
      var count = h('p', { class: 'small print-count' });
      function upd() {
        var n = 0;
        printList(uid, prs, range).forEach(function (g) { n += g.list.length; });
        count.textContent = n ? 'יודפסו ' + (n === 1 ? 'משימה אחת' : n + ' משימות') + '.' : 'אין משימות לפי הבחירה.';
        go.disabled = !n; open2.disabled = !n; pdfBtn.disabled = !n;
        pdfFile = null; // הבחירה השתנתה: צריך להכין PDF חדש
        pdfReady.classList.add('hidden');
        pdfBtn.classList.remove('hidden');
      }
      function current() { return printData(u, printList(uid, prs, range), range, withNotes); }

      // PDF מוכן לוואטסאפ. שני שלבים: (1) השרת מכין את הקובץ, (2) לחיצה פותחת את תפריט השיתוף.
      // (תפריט השיתוף חייב להיפתח מלחיצה ישירה, ולכן לא פותחים אותו אוטומטית אחרי ההמתנה לשרת.)
      var pdfFile = null;
      var pdfBtn = h('button', { class: 'btn block', type: 'button', text: '📄 הכנת PDF לוואטסאפ', onclick: function () {
        busy(pdfBtn, true, 'מכין PDF…');
        api('printPdf', { doc: current() }, 90000).then(function (r) {
          busy(pdfBtn, false);
          if (!r.ok) {
            if (r.error === 'auth') { lostLogin(); return; }
            toast(r.error === 'network' ? 'אין חיבור לאינטרנט. אפשר בינתיים "הדפסה" רגילה.' : 'לא הצלחתי להכין PDF: ' + errText(r));
            return;
          }
          pdfFile = new File([b64ToBytes(r.data)], pdfName(), { type: 'application/pdf' });
          pdfName_.textContent = '✓ הקובץ מוכן: ';
          pdfName_.appendChild(h('bdi', { dir: 'ltr', text: pdfFile.name })); // שם הקובץ משמאל לימין (אחרת נראה הפוך)
          pdfBtn.classList.add('hidden');
          pdfReady.classList.remove('hidden');
        });
      } });
      var pdfName_ = h('div', { class: 'msg ok' });
      var shareBtn = h('button', { class: 'btn block', type: 'button', text: '📤 שליחה (וואטסאפ)', onclick: function () {
        if (!pdfFile) return;
        var data = { files: [pdfFile], title: pdfFile.name };
        if (navigator.canShare && navigator.share && navigator.canShare(data)) {
          navigator.share(data).catch(function (e) { if (e && e.name !== 'AbortError') { saveFile(pdfFile); toast('הקובץ נשמר בהורדות. בוואטסאפ: 📎 ← מסמך.'); } });
        } else {
          saveFile(pdfFile);
          toast('הקובץ נשמר בהורדות (' + pdfFile.name + '). בוואטסאפ: 📎 ← מסמך ← בוחרים אותו.');
        }
      } });
      var dlBtn = h('button', { class: 'btn secondary', type: 'button', text: '⬇️ שמירה במכשיר', onclick: function () { if (pdfFile) { saveFile(pdfFile); toast('נשמר: ' + pdfFile.name); } } });
      var pdfReady = h('div', { class: 'pdf-ready hidden' }, [pdfName_, shareBtn, h('div', { class: 'actions' }, dlBtn),
        h('p', { class: 'small', text: 'בתפריט השיתוף בוחרים וואטסאפ, ואז את איש הקשר.' })]);
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'אילו דחיפויות' }),
        optChips([['high', '🔴 דחוף'], ['normal', '🟡 רגיל'], ['low', '⚪ לא דחוף']], prs.slice(), function (v, on) {
          prs = prs.filter(function (x) { return x !== v; });
          if (on) prs.push(v);
          upd();
        }, true)]));
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'אילו משימות' }),
        optChips([['now', 'של היום ומה שפתוח'], ['week', 'עד סוף השבוע'], ['all', 'הכל (כולל עתידיות)']], range, function (v) { range = v; upd(); })]));
      var cb = h('input', { type: 'checkbox', id: 'printNotes' });
      cb.checked = true;
      cb.addEventListener('change', function () { withNotes = cb.checked; upd(); });
      el.appendChild(h('label', { class: 'check-row', 'for': 'printNotes' }, [cb, h('span', { text: 'כולל ההערות של כל משימה' })]));
      el.appendChild(count);
      el.appendChild(pdfBtn);
      el.appendChild(pdfReady);
      var go = h('button', { class: 'btn secondary', type: 'button', text: '🖨️ הדפסה', onclick: function () {
        var doc = printDoc(current());
        var area = $('printArea');
        if (!area) {
          document.head.appendChild(h('style', { id: 'printCss', text: PRINT_CSS + '#printArea{display:none}@media print{body>*:not(#printArea){display:none!important}#printArea{display:block!important}}' }));
          area = h('div', { id: 'printArea' });
          document.body.appendChild(area);
        }
        area.textContent = '';
        area.appendChild(doc);
        try { window.print(); } catch (e) { toast('ההדפסה לא נפתחה. נסו "פתיחה כדף נפרד".'); }
      } });
      // גיבוי: דף נפרד (למשל באייפון: שיתוף ← הדפסה / שמירה כ-PDF)
      var open2 = h('button', { class: 'btn secondary', type: 'button', text: 'פתיחה כדף נפרד', onclick: function () {
        var doc = printDoc(current());
        var html = '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">' +
          '<title>משימות – ' + doc.querySelector('h1').textContent.replace(/[<>&]/g, '') + '</title><style>body{margin:12px;background:#fff}' + PRINT_CSS + '</style></head><body>' + doc.outerHTML + '</body></html>';
        var url = URL.createObjectURL(new Blob([html], { type: 'text/html' }));
        var w = window.open(url, '_blank');
        if (!w) location.href = url;
        setTimeout(function () { URL.revokeObjectURL(url); }, 60000);
      } });
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: 'או להדפיס ישר' })]));
      el.appendChild(h('div', { class: 'actions', style: 'margin-top:4px' }, [go, open2]));
      upd();
    };
  }

  function viewMine(el) {
    var me = S.me.id;
    el.appendChild(todayCard());
    add(el, pushCard());
    add(el, updatesBox());

    var pend = V.tasks.filter(function (t) { return t.assigneeId === me && t.status === 'pending'; })
      .sort(function (a, b) { return (a.assignedAt || '').localeCompare(b.assignedAt || ''); });
    if (pend.length) {
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: '📌 ממתינות לאישור שלך (' + pend.length + ')' })]));
      var pl = h('ul', { class: 'list', 'data-list': 'pending' });
      pend.forEach(function (t) { pl.appendChild(card(t, 'pending', false)); });
      el.appendChild(pl);
    }

    taskLists(el, me, 'המשימות שלי');
    var ser = V.series.filter(function (s) { return s.assigneeId === me || s.createdById === me; });
    if (ser.length) {
      el.appendChild(h('div', { class: 'center', style: 'margin-top:14px' },
        h('button', { class: 'link-btn', type: 'button', text: '🔁 משימות חוזרות (' + ser.length + ')', onclick: function () { openSheet(seriesListSheet()); } })));
    }
  }

  // ---------------------------------------------------------------- "נתתי"
  function viewGiven(el) {
    var me = S.me.id;
    var given = V.tasks.filter(function (t) { return giverOf(t) === me && t.assigneeId !== me; });
    var back = V.tasks.filter(function (t) { return giverOf(t) === me && (t.status === 'rejected' || t.status === 'returned'); });
    var late = given.filter(acceptLate);
    var waiting = given.filter(function (t) { return t.status === 'pending' && !acceptLate(t); });
    var working = given.filter(function (t) { return t.status === 'open'; }).sort(autoCmp);
    var week = addDays(today(), -7);
    var done = given.filter(function (t) { return t.status === 'done' && isoDay(t.doneAt) >= week; })
      .sort(function (a, b) { return (b.doneAt || '').localeCompare(a.doneAt || ''); });
    function section(title, list, key) {
      if (!list.length) return;
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: title + ' (' + list.length + ')' })]));
      var ul = h('ul', { class: 'list', 'data-list': key });
      list.forEach(function (t) { ul.appendChild(card(t, 'given', false)); });
      el.appendChild(ul);
    }
    var active = back.concat(late, waiting, working);
    if (!active.length) {
      el.appendChild(h('div', { class: 'empty' }, ['אין משימות פתוחות שנתתם לאחרים.', h('br'),
        h('span', { class: 'small', text: 'כדי לתת משימה, לוחצים + ובוחרים "למי".' })]));
    } else {
      // מיון: לפי מצב (ברירת מחדל) או לפי עובד. הבחירה נשמרת במכשיר.
      var by = sget('givenBy', 'status');
      el.appendChild(h('div', { class: 'given-sort' }, [h('span', { class: 'lbl', text: 'מיון:' }),
        optChips([['status', 'לפי מצב'], ['user', '👤 לפי עובד']], by, function (v) { sset('givenBy', v); renderView(); })]));
      if (by === 'user') {
        var rank = function (t) { return t.status === 'rejected' || t.status === 'returned' ? 0 : t.status === 'pending' ? (acceptLate(t) ? 1 : 2) : 3; };
        var people = {};
        active.forEach(function (t) { (people[t.assigneeId] = people[t.assigneeId] || []).push(t); });
        Object.keys(people).map(function (id) { return { id: id, name: uname(id) }; }).sort(byName).forEach(function (p) {
          var list = people[p.id].sort(function (a, b) { return (rank(a) - rank(b)) || autoCmp(a, b); });
          el.appendChild(h('div', { class: 'grp-h grp-user', text: '👤 ' + p.name + ' (' + list.length + ')' }));
          var ul = h('ul', { class: 'list', 'data-list': 'by-user', 'data-user': p.id });
          list.forEach(function (t) { ul.appendChild(card(t, 'given', false)); });
          el.appendChild(ul);
        });
      } else {
        section('↩ חזרו אליך – צריך להחליט', back, 'back');
        section('⏰ עבר יום ועדיין לא אושרו', late, 'late');
        section('ממתינות לאישור', waiting, 'waiting');
        section('התקבלו – בעבודה', working, 'working');
      }
    }
    doneSection(el, 'בוצעו בשבוע האחרון (#)', done, 'given', 'done');
  }

  // ---------------------------------------------------------------- "צוות" (מנהל)
  function counts(uid) {
    var td = today();
    var open = V.tasks.filter(function (t) { return t.assigneeId === uid && (t.status === 'open' || t.status === 'pending'); });
    return {
      open: open,
      pending: open.filter(function (t) { return t.status === 'pending'; }).length,
      lateAccept: open.filter(acceptLate).length,
      late: open.filter(function (t) { return t.dueDate && t.dueDate < td; }).length,
      doneToday: doneOn(td, uid).length
    };
  }
  function userStatus(u) {
    if (!u.active) return 'לא פעיל';
    if (u.noApp) return '';
    if (u.locked) return '🔒 הכניסה נעולה – צריך קוד הזמנה חדש';
    if (!u.hasPin) return u.invitePending ? 'הוזמן, עוד לא נכנס' : 'עוד לא נכנס – צריך קוד הזמנה חדש';
    return '';
  }
  function viewTeam(el) {
    el.appendChild(h('div', { class: 'sec' }, [
      h('span', { text: 'הצוות' }),
      h('button', { class: 'link-btn', type: 'button', text: '+ הוספת עובד', onclick: function () { openSheet(addUserSheet()); } })
    ]));
    var users = V.users.slice().sort(function (a, b) { return (b.active - a.active) || byName(a, b); });
    var totalDone = 0;
    var box = h('div', { class: 'people' });
    users.forEach(function (u) {
      var c = counts(u.id);
      totalDone += c.doneToday;
      var parts = [c.open.length === 1 ? 'משימה פתוחה אחת' : c.open.length + ' פתוחות'];
      if (c.pending) parts.push(c.pending + ' ממתינות לאישור' + (c.lateAccept ? ' (⏰ ' + c.lateAccept + ')' : ''));
      if (c.late) parts.push(c.late + ' באיחור');
      if (c.doneToday) parts.push('✓ ' + c.doneToday + ' בוצעו היום');
      var st = userStatus(u);
      box.appendChild(h('button', {
        class: 'person' + (u.active ? '' : ' off'), type: 'button', 'data-user': u.id,
        onclick: function () { openSheet(userSheet(u.id)); }
      }, [
        h('span', { class: 'avatar', text: (u.name || '?').charAt(0) }),
        h('span', { class: 'grow' }, [
          h('span', { class: 'pname' }, [u.name, u.role === 'manager' ? h('span', { class: 'role', text: 'מנהל' }) : null,
            u.noApp ? h('span', { class: 'role muted-role', text: '📵 בלי אפליקציה' }) : (u.active && !u.hasPush ? h('span', { class: 'role muted-role', text: 'בלי התראות' }) : null)]),
          u.active ? h('span', { class: 'stats', text: parts.join(' · ') }) : null,
          st ? h('span', { class: 'pstatus', text: st }) : null
        ]),
        h('span', { class: 'chev', text: '‹' })
      ]));
    });
    el.appendChild(h('div', { class: 'team-sum', text: totalDone ? '✓ היום בוצעו בצוות ' + (totalDone === 1 ? 'משימה אחת' : totalDone + ' משימות') + '. יישר כח לכולם!' : 'היום עוד לא סומנו משימות כבוצעו.' }));
    el.appendChild(box);
  }

  // ---------------------------------------------------------------- "היסטוריה"
  var H = { q: '', userId: '', res: null, key: '', loading: false, timer: 0, more: false, offset: 0 };
  function histKeep() {
    var a = document.activeElement;
    return a && a.id === 'histQ' ? { pos: a.selectionStart } : null;
  }
  function histLocal() {
    var q = H.q.toLowerCase();
    return V.tasks.filter(function (t) {
      return (t.status === 'done' || t.status === 'cancelled') && (!H.userId || t.assigneeId === H.userId) &&
        (!q || (t.title + ' ' + (t.note || '')).toLowerCase().indexOf(q) >= 0);
    }).sort(function (a, b) { return (b.doneAt || b.updatedAt || '').localeCompare(a.doneAt || a.updatedAt || ''); });
  }
  function histFetch(more) {
    var key = H.q + '|' + H.userId;
    if (!more) H.offset = 0;
    H.loading = true;
    api('history', { q: H.q, userId: H.userId, offset: H.offset }).then(function (r) {
      H.loading = false;
      if (key !== H.q + '|' + H.userId) return;
      if (r.ok) {
        H.res = more && H.key === key ? (H.res || []).concat(r.tasks) : r.tasks;
        H.more = r.more;
        H.offset += r.tasks.length;
      } else if (!more) { H.res = null; H.more = false; } // בלי חיבור: מציגים מה שיש במכשיר
      H.key = key;
      if (S.tab === 'history') render();
    });
  }
  function viewHistory(el, keep) {
    var qi = h('input', { type: 'text', id: 'histQ', placeholder: '🔍 חיפוש במשימות שבוצעו או בוטלו', value: H.q, 'aria-label': 'חיפוש' });
    qi.addEventListener('input', function () {
      H.q = qi.value.trim();
      clearTimeout(H.timer);
      H.timer = setTimeout(function () { histFetch(false); render(); }, 450);
    });
    var bar = h('div', { class: 'hist-bar' }, qi);
    if (isMgr()) {
      var sel = h('select', { 'aria-label': 'עובד' });
      sel.appendChild(h('option', { value: '', text: 'כל העובדים' }));
      V.users.slice().sort(byName).forEach(function (u) { sel.appendChild(h('option', { value: u.id, text: u.name })); });
      sel.value = H.userId;
      sel.addEventListener('change', function () { H.userId = sel.value; histFetch(false); render(); });
      bar.appendChild(sel);
    }
    el.appendChild(bar);
    if (keep) { setTimeout(function () { qi.focus(); try { qi.setSelectionRange(keep.pos, keep.pos); } catch (e) { /* לא חשוב */ } }, 0); }
    var key = H.q + '|' + H.userId;
    if (H.key !== key && !H.loading) histFetch(false);
    var list = H.key === key && H.res ? H.res : histLocal();
    if (!list.length) {
      el.appendChild(h('div', { class: 'empty', text: H.loading ? 'מחפש…' : (H.q ? 'לא נמצאו משימות.' : 'עוד אין משימות שבוצעו.') }));
      return;
    }
    var ul = h('ul', { class: 'list', 'data-list': 'history' });
    list.forEach(function (t) { ul.appendChild(card(t, 'history', false)); });
    el.appendChild(ul);
    if (H.more && H.key === key) {
      el.appendChild(h('div', { class: 'center' }, h('button', { class: 'btn secondary', type: 'button', text: 'עוד מהעבר', onclick: function () { histFetch(true); } })));
    }
  }

  // ---------------------------------------------------------------- כרטיס משימה
  function chip(text, cls) { return h('span', { class: 'chip' + (cls ? ' ' + cls : ''), text: text }); }

  function card(t, mode, draggable) {
    var me = S.me.id;
    var li = h('li', { class: 'task p-' + prOf(t) + ' is-' + t.status, 'data-id': t.id });
    // רק מי שהמשימה שלו מסמן "בוצע" (או מבטל)
    var canCheck = (t.status === 'open' || t.status === 'done') && mode !== 'history' && mode !== 'pending' && canDone(t);
    var check = h('button', {
      class: 'check', type: 'button', 'aria-label': t.status === 'done' ? 'החזרה לפתוחות' : 'סימון כבוצע'
    }, h('span', { class: 'ring', text: t.status === 'done' ? '✓' : '' }));
    if (canCheck) check.addEventListener('click', function (e) { e.stopPropagation(); toggleDone(t.id); });
    else {
      check.disabled = true;
      if (t.assigneeId !== me && t.status === 'open') check.title = 'רק ' + uname(t.assigneeId) + ' יכול/ה לסמן שהמשימה בוצעה';
    }

    var meta = h('div', { class: 'meta' });
    var active = t.status === 'open' || t.status === 'pending';
    var nowIso = new Date().toISOString(), td = today();
    if (mode === 'today' && t.remindAt && remindDay(t) <= td) { // ברשימת "להיום": השעה בולטת, ואדומה כשהגיע הזמן
      var due = t.remindAt <= nowIso;
      meta.appendChild(chip('⏰ ' + (remindDay(t) === td ? timeOf(t.remindAt) : whenLabel(t.remindAt)) + (due ? ' · הגיע הזמן' : ''), due ? 'late' : 'remind'));
    }
    if (t.priority === 'high' && active && mode !== 'mine') meta.appendChild(chip('דחוף', 'urgent'));
    if (t.dueDate && active && !(mode === 'today' && t.dueDate === td)) { var d = dueLabel(t.dueDate); meta.appendChild(chip(d.text, d.cls)); }
    if (mode !== 'today' && t.remindAt && !t.remindSent && active && t.remindAt > nowIso) meta.appendChild(chip('⏰ ' + (remindDay(t) === t.dueDate ? timeOf(t.remindAt) : whenLabel(t.remindAt)), 'remind'));
    if (t.personal) meta.appendChild(chip('🔒 אישי', 'pers'));
    if (t.seriesId) meta.appendChild(chip('🔁', ''));
    if ((mode === 'mine' || mode === 'pending' || mode === 'today' || mode === 'future' || mode === 'search') && giverOf(t) !== me) meta.appendChild(chip('מאת ' + uname(giverOf(t)), ''));
    if (mode === 'proj' && t.assigneeId !== me) meta.appendChild(chip('אצל ' + uname(t.assigneeId), ''));
    // משימה מורכבת: כמה צעדים בוצעו; צעד: של איזו משימה; ממתין ל…; פרויקט
    var si = !t.parentId ? stepInfo(t) : null;
    if (si) meta.appendChild(chip('📦 ' + si.done + '/' + si.n, si.done === si.n ? 'okc' : 'stepc'));
    if (t.parentId && t.parentTitle && mode !== 'step') meta.appendChild(chip('📦 חלק מ: ' + t.parentTitle, ''));
    if (t.waitFor && isActive(t)) meta.appendChild(chip('⏳ ממתין: ' + t.waitFor, 'pend'));
    if (t.projectId && proj(t.projectId) && mode !== 'proj') meta.appendChild(chip('🗂️ ' + projName(t.projectId), 'projc'));
    if (mode === 'given' || ((mode === 'history' || mode === 'search') && t.assigneeId !== me)) meta.appendChild(chip('אצל ' + uname(t.assigneeId), ''));
    if (mode === 'team' && t.createdById !== t.assigneeId) meta.appendChild(chip('מאת ' + uname(t.createdById), ''));
    // התראה מאוחרת שעוד לא נשלחה (ב"נתתי", בצוות ובמסך של עובד בלי אפליקציה)
    if (t.notifyAt && t.assigneeId !== me && (t.status === 'pending' || (t.status === 'open' && (user(t.assigneeId) || {}).noApp))) meta.appendChild(chip('🔕 התראה ' + ((user(t.assigneeId) || {}).noApp ? 'ל' + firstName(notifyWho(t.assigneeId)) : 'אליו') + ' ' + whenLabel(t.notifyAt), 'remind'));
    if (mode === 'given' || mode === 'team' || mode === 'search') {
      if (t.status === 'pending') meta.appendChild(acceptLate(t) ? chip('⏰ עבר יום ועדיין לא אושרה', 'late') : chip('ממתינה לאישור', 'pend'));
      if (t.status === 'rejected') meta.appendChild(chip('✗ לא התקבלה: ' + t.reason, 'late'));
      if (t.status === 'returned') meta.appendChild(chip('↩ הוחזרה: ' + t.reason, 'late'));
    }
    if (t.status === 'open' && !(t.dueDate && t.dueDate < td)) { var a = ageInfo(t); if (a.short) { var ac = chip(a.short, a.cls); ac.title = a.text; ac.setAttribute('aria-label', a.text); meta.appendChild(ac); } }
    if (t.status === 'done' && mode !== 'mine') {
      var took = dayDiff(isoDay(t.createdAt), isoDay(t.doneAt));
      meta.appendChild(chip('✓ בוצעה ' + whenShort(t.doneAt) + (mode === 'history' ? ' · ' + (took <= 0 ? 'באותו יום' : 'תוך ' + daysWord(took)) : ''), 'okc'));
    }
    if (t.status === 'cancelled') meta.appendChild(chip('בוטלה', ''));
    if (t.note) meta.appendChild(chip('📝', ''));
    if (t.contacts && t.contacts.length) meta.appendChild(chip('👤 ' + (t.contacts.length === 1 ? (t.contacts[0].name || t.contacts[0].phone).slice(0, 18) : t.contacts.length + ' אנשי קשר'), ''));
    var fl = (V.files[t.id] || []).concat(S.ups.filter(function (u) { return u.taskId === t.id; }));
    if (fl.some(function (f) { return f.kind === 'image'; })) meta.appendChild(chip('📷', ''));
    if (fl.some(function (f) { return f.kind === 'audio'; })) meta.appendChild(chip('🎤', ''));
    if (fl.some(function (f) { return f.kind === 'pdf' || f.kind === 'doc'; })) meta.appendChild(chip('📄', ''));
    var nc = (V.comments[t.id] || []).filter(function (c) { return c.kind !== 'system'; }).length;
    var un = unreadComments(t);
    if (un) meta.appendChild(chip(un === 'c' ? '💬 חדש' : '● עדכון חדש', 'newc'));
    else if (nc) meta.appendChild(chip('💬 ' + nc, ''));
    if (V.pending[t.id]) meta.appendChild(chip('⏳ ממתין לשמירה', 'pend'));

    var prName = { high: 'דחוף', normal: 'רגיל', low: 'לא דחוף' }[prOf(t)];
    var body = h('div', { class: 'body' }, [h('div', { class: 'ttl' }, [h('span', { class: 'pdot p-' + prOf(t), title: prName, 'aria-label': prName }), si ? '📦 ' : '', t.title]), meta]);
    if (si && si.next && isActive(t)) { // שורה אחת + הצעד הבא
      var nx = si.next;
      body.appendChild(h('div', { class: 'next-step', text: '▸ הבא: ' + nx.title + (nx.assigneeId !== t.assigneeId ? ' · ' + firstName(uname(nx.assigneeId)) : '') + (nx.waitFor ? ' · ⏳ ' + nx.waitFor : '') }));
    }
    add(li, [check, body]);
    if (mode === 'pending') {
      body.appendChild(h('div', { class: 'card-acts' }, [
        h('button', { class: 'btn small-btn ok', type: 'button', text: '✓ מקבל/ת', onclick: function (e) { e.stopPropagation(); acceptTask(t.id); } }),
        h('button', { class: 'btn small-btn secondary', type: 'button', text: '✗ לא יכול/ה', onclick: function (e) { e.stopPropagation(); openSheet(reasonSheet(t.id, 'reject')); } })
      ]));
    }
    if (mode === 'given' && t.status === 'pending' && acceptLate(t)) {
      body.appendChild(h('div', { class: 'card-acts' }, h('button', { class: 'btn small-btn secondary', type: 'button', text: '🔔 הקפצה', onclick: function (e) { e.stopPropagation(); openSheet(nudgeSheet(t.id)); } })));
    }
    if (draggable) {
      var hd = h('button', { class: 'handle', type: 'button', 'aria-label': 'גרירה לשינוי הסדר', text: '≡' });
      hd.addEventListener('pointerdown', startDrag);
      hd.addEventListener('click', function (e) { e.stopPropagation(); });
      li.appendChild(hd);
    }
    li.addEventListener('click', function () { openTask(t.id); });
    return li;
  }

  /** note: מה שהתעדכן (מהתראה שנלחצה) – מוצג בראש המשימה. */
  function openTask(id, note) {
    if (noteById(id)) { showNote(id); return; } // התראה על פתק משותף
    if (proj(id)) { openProject(id); return; }  // התראה על פרויקט (שיתוף, רשומה ביומן)
    markSeen(id);
    if (!task(id) && !(H.res || []).some(function (t) { return t.id === id; })) {
      sync(true).then(function () { if (noteById(id)) showNote(id); else if (proj(id)) openProject(id); else openSheet(taskSheet(id, note)); });
      return;
    }
    if (note) sync(true); // שהתגובה/העדכון החדשים יופיעו מיד
    openSheet(taskSheet(id, note));
  }

  var CHEERS = ['כל הכבוד! ✓', 'יישר כח! 👏', 'מצוין, בוצע ✓', 'עוד אחת מאחוריך 💪', 'בוצע. תודה! ✓'];
  function toggleDone(id) {
    var t = task(id);
    if (!t) return;
    if (!canDone(t)) { toast('רק ' + uname(t.assigneeId) + ' יכול/ה לסמן שהמשימה בוצעה.'); return; }
    if (t.status === 'open' || t.status === 'pending') {
      var openSteps = t.parentId ? [] : stepsOf(id).filter(isActive);
      if (openSteps.length) { // משימה ראשית עם צעדים פתוחים
        if (!window.confirm('יש במשימה ' + (openSteps.length === 1 ? 'צעד פתוח אחד' : openSteps.length + ' צעדים פתוחים') + '.\nלבטל ' + (openSteps.length === 1 ? 'אותו' : 'אותם') + ' ולסמן שהמשימה בוצעה?')) return;
        openSteps.forEach(function (s) { queue({ type: 'cancel', id: s.id }); });
      }
      queue({ type: 'done', id: id });
      toast(CHEERS[Math.floor(Math.random() * CHEERS.length)], 'ביטול', function () { queue({ type: 'reopen', id: id }); });
    } else if (t.status === 'done') {
      queue({ type: 'reopen', id: id });
      toast('המשימה חזרה לפתוחות');
    }
  }
  function acceptTask(id) {
    queue({ type: 'accept', id: id });
    toast('המשימה התקבלה ✓ היא ברשימה שלך.');
  }

  // ---------------------------------------------------------------- הסרת משימות שבוצעו מהמסך (נשמר במכשיר; המשימה נשארת בהיסטוריה)
  function isHid(t) { var m = sget('hidDone', {}); return !!m[t.id] && m[t.id] === t.doneAt; }
  function hideDone(list) {
    var m = sget('hidDone', {}), now = Date.now(), cut = new Date(now - 30 * 864e5).toISOString();
    Object.keys(m).forEach(function (k) { if (!m[k] || m[k] < cut) delete m[k]; }); // ניקוי ישנים
    list.forEach(function (t) { m[t.id] = t.doneAt; });
    sset('hidDone', m);
    sset('swipeTip', 1);
    render();
    toast(list.length === 1 ? 'הוסר מהמסך. המשימה נשמרת ב"היסטוריה".' : 'הוסרו ' + list.length + ' משימות מהמסך. הן נשמרות ב"היסטוריה".', 'ביטול', function () {
      var m2 = sget('hidDone', {});
      list.forEach(function (t) { delete m2[t.id]; });
      sset('hidDone', m2);
      render();
    });
  }
  /** החלקה הצידה (אצבע או עכבר) מסירה את הכרטיס. גלילה למעלה/למטה ממשיכה לעבוד רגיל. */
  function enableSwipe(li, onGone) {
    li.classList.add('swipe');
    var x0 = null, y0 = 0, dx = 0, on = false, moved = false;
    li.addEventListener('pointerdown', function (e) {
      if (e.button) return;
      x0 = e.clientX; y0 = e.clientY; dx = 0; on = false; moved = false;
    });
    li.addEventListener('pointermove', function (e) {
      if (x0 === null) return;
      var mx = e.clientX - x0, my = e.clientY - y0;
      if (!on) {
        if (Math.abs(mx) > 12 && Math.abs(mx) > Math.abs(my) * 1.5) {
          on = true; moved = true; S.dragging = true;
          li.classList.add('swiping');
          try { li.setPointerCapture(e.pointerId); } catch (x) { /* לא נתמך */ }
        } else if (Math.abs(my) > 12) { x0 = null; return; } else return;
      }
      dx = mx;
      li.style.transform = 'translateX(' + dx + 'px)';
      li.style.opacity = String(Math.max(0.15, 1 - Math.abs(dx) / li.offsetWidth));
    });
    function end() {
      x0 = null;
      if (!on) return;
      on = false;
      li.classList.remove('swiping');
      var gone = Math.abs(dx) > li.offsetWidth * 0.3;
      li.style.transition = 'transform .18s ease-out, opacity .18s';
      li.style.transform = gone ? 'translateX(' + (dx > 0 ? 1 : -1) * li.offsetWidth * 1.2 + 'px)' : '';
      li.style.opacity = gone ? '0' : '';
      setTimeout(function () {
        S.dragging = false;
        if (gone) { S.renderLater = false; onGone(); }
        else { li.style.transition = ''; if (S.renderLater) { S.renderLater = false; render(); } }
      }, 190);
    }
    li.addEventListener('pointerup', end);
    li.addEventListener('pointercancel', end);
    // אחרי החלקה: לא לפתוח את המשימה ולא לבטל את ה-✓
    li.addEventListener('click', function (e) { if (moved) { moved = false; e.stopPropagation(); e.preventDefault(); } }, true);
  }
  function doneSection(el, title, list, mode, key) {
    list = list.filter(function (t) { return !isHid(t); });
    if (!list.length) return;
    el.appendChild(h('div', { class: 'sec' }, [h('span', { text: title.replace('#', list.length) }),
      h('button', { class: 'link-btn', type: 'button', text: 'ניקוי', 'aria-label': 'הסרת כל המשימות שבוצעו מהמסך', onclick: function () { hideDone(list); } })]));
    var ul = h('ul', { class: 'list', 'data-list': key });
    list.forEach(function (t) {
      var li = card(t, mode, false);
      enableSwipe(li, function () { hideDone([t]); });
      ul.appendChild(li);
    });
    el.appendChild(ul);
    if (!sget('swipeTip', 0)) el.appendChild(h('p', { class: 'small swipe-tip', text: '💡 מחליקים משימה שבוצעה הצידה כדי להסיר אותה מהמסך.' }));
  }

  /** "לראש הרשימה": לראש הקבוצה שלה (לפי דחיפות). */
  function moveToTop(id) {
    var o = myOpen(), t = task(id);
    var g = o.groups[prOf(t)].map(function (x) { return x.id; }).filter(function (x) { return x !== id; });
    g.unshift(id);
    var ids = [];
    PR.forEach(function (p) { ids = ids.concat(p === prOf(t) ? g : o.groups[p].map(function (x) { return x.id; })); });
    queue({ type: 'order', ids: ids });
  }

  // ---------------------------------------------------------------- גרירה לשינוי סדר (בתוך קבוצת הדחיפות)
  function startDrag(e) {
    if (e.button) return;
    e.preventDefault();
    e.stopPropagation();
    var hd = e.currentTarget, li = hd.closest('li'), list = li.parentNode;
    var items = Array.prototype.slice.call(list.children);
    var from = items.indexOf(li), to = from;
    var tops = items.map(function (x) { return x.offsetTop; });
    var hs = items.map(function (x) { return x.offsetHeight; });
    var gap = items.length > 1 ? Math.max(0, tops[1] - tops[0] - hs[0]) : 8;
    var step = hs[from] + gap;
    var y0 = e.clientY + window.scrollY, lastY = e.clientY, raf = 0;
    try { hd.setPointerCapture(e.pointerId); } catch (x) { /* לא נתמך */ }
    S.dragging = true;
    li.classList.add('dragging');
    list.classList.add('drag-on');

    function place() {
      var dy = lastY + window.scrollY - y0;
      li.style.transform = 'translateY(' + dy + 'px)';
      var center = tops[from] + hs[from] / 2 + dy;
      to = 0;
      for (var i = 0; i < items.length; i++) if (i !== from && tops[i] + hs[i] / 2 < center) to++;
      items.forEach(function (it, i) {
        if (i === from) return;
        var s = (from < to && i > from && i <= to) ? -step : (from > to && i >= to && i < from) ? step : 0;
        it.style.transform = s ? 'translateY(' + s + 'px)' : '';
      });
    }
    function edgeScroll() {
      var edge = lastY < 70 ? -1 : lastY > window.innerHeight - 70 ? 1 : 0;
      if (edge) { window.scrollBy(0, edge * 10); place(); raf = requestAnimationFrame(edgeScroll); } else raf = 0;
    }
    function move(ev) { lastY = ev.clientY; place(); if (!raf) raf = requestAnimationFrame(edgeScroll); }
    function up() {
      hd.removeEventListener('pointermove', move);
      hd.removeEventListener('pointerup', up);
      hd.removeEventListener('pointercancel', up);
      cancelAnimationFrame(raf);
      items.forEach(function (it) { it.style.transform = ''; });
      li.classList.remove('dragging');
      list.classList.remove('drag-on');
      S.dragging = false;
      if (to !== from) {
        var g = items.map(function (x) { return x.getAttribute('data-id'); });
        g.splice(from, 1);
        g.splice(to, 0, li.getAttribute('data-id'));
        var wuid = list.getAttribute('data-uid') || ''; // רשימה של עובד בלי אפליקציה
        var o = myOpen(wuid || undefined), grp = list.getAttribute('data-group'), ids = [];
        PR.forEach(function (p) { ids = ids.concat(p === grp ? g : o.groups[p].map(function (x) { return x.id; })); });
        queue(wuid ? { type: 'order', ids: ids, uid: wuid } : { type: 'order', ids: ids });
      } else if (S.renderLater) { S.renderLater = false; render(); }
    }
    hd.addEventListener('pointermove', move);
    hd.addEventListener('pointerup', up);
    hd.addEventListener('pointercancel', up);
  }


  // ================================================================ פתקים אישיים
  // פתק = דברים שצריך לרשום ואינם משימות. רק הכותב רואה אותו (גם לא המנהל), ומי שהוא בחר לשתף איתו.
  // מי שקיבל פתק משותף קורא ועורך; רק הכותב מוחק ומשנה את השיתוף. נעיצה – לכל אחד לעצמו.
  // נשמר אוטומטית: כשסוגרים את הפתק, וכשיוצאים מהאפליקציה באמצע. טיוטה נשמרת בטלפון תוך כדי הקלדה.
  var NOTE_ITEMS_MAX = 150;
  var NE = null; // הפתק שפתוח לעריכה: {b, commit, resize}
  function noteById(id) { for (var i = 0; i < V.notes.length; i++) if (V.notes[i].id === id) return V.notes[i]; return null; }
  function noteMine(n) { return !n.ownerId || (!!S.me && n.ownerId === S.me.id); }
  /** "ליגל, הודיה +2" */
  function namesShort(ids, max) {
    var n = ids.map(function (id) { return firstName(uname(id)); });
    return n.length > max ? n.slice(0, max).join(', ') + ' +' + (n.length - max) : n.join(', ');
  }
  function andList(ids) { var n = ids.map(function (id) { return firstName(uname(id)); }); return n.length < 2 ? n.join('') : n.slice(0, -1).join(', ') + ' ו' + n[n.length - 1]; }
  function shareTargets() { return V.users.filter(function (u) { return u.active && !u.noApp && u.id !== S.me.id; }).sort(byName); }
  function showNote(id) {
    if (S.tab !== 'notes') { S.prevTab = S.tab; S.tab = 'notes'; sset('tab', S.tab); render(); }
    openNote(id);
  }
  function noteSort(a, b) {
    if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
    var x = a.updatedAt || '', y = b.updatedAt || '';
    return x > y ? -1 : x < y ? 1 : 0;
  }
  /** הפתק כטקסט רגיל: רשימה = שורה לכל פריט עם ⬜ / ✅. */
  function noteText(n) {
    if (n.kind === 'list') return (n.items || []).map(function (i) { return (i.d ? '✅ ' : '⬜ ') + i.t; }).join('\n');
    return n.body || '';
  }
  function noteWhen(iso) {
    if (!iso) return '';
    var d = isoDay(iso), y = new Date(iso).getFullYear() === new Date().getFullYear();
    if (d === today()) return 'היום ' + timeOf(iso);
    if (d === addDays(today(), -1)) return 'אתמול ' + timeOf(iso);
    return y ? shortDate(d) : fullDate(iso);
  }
  var BULLET = /^\s*(?:[-•·▪◦–]|(?:\*|\d{1,2}[.)])(?=\s)|⬜|☐|✅|☑️?|✓|✔️?|\[[ xX]?\])\s*/; // "3.5 ק״ג" ו"*מודגש*" נשארים כמו שהם
  var BULLET_DONE = /^\s*(?:✅|☑|✓|✔|\[[xX]\])/;
  /** טקסט (כמה שורות) → פריטי רשימה. סימנים כמו "-", "1." או "✅" בתחילת שורה יורדים. */
  function noteToItems(txt) {
    return String(txt || '').split(/\r?\n/).map(function (line) {
      var t = line.replace(BULLET, '').trim();
      return t ? { t: t.slice(0, 300), d: BULLET_DONE.test(line) ? 1 : 0 } : null;
    }).filter(function (x) { return x; });
  }

  function viewNotes(el, q) {
    el.appendChild(h('div', { class: 'notes-top' }, [
      h('div', { class: 'notes-h', text: '📝 הפתקים שלי' }),
      h('div', { class: 'small', text: '🔒 הפתקים שלכם פרטיים: גם המנהל לא רואה אותם. אפשר לשתף פתק מסוים עם מי שתבחרו (👥 שיתוף בתוך הפתק).' }),
      h('div', { class: 'notes-new' }, [
        h('button', { class: 'btn small-btn', type: 'button', text: '📝 פתק חדש', onclick: function () { openNote(null, 'text'); } }),
        h('button', { class: 'btn small-btn secondary', type: 'button', text: '☑ רשימה חדשה', onclick: function () { openNote(null, 'list'); } })
      ])
    ]));
    if (!V.notes.length) {
      el.appendChild(h('div', { class: 'empty' }, [h('div', { class: 'big', text: '📝' }), h('b', { text: 'עוד אין פתקים.' }), h('br'),
        'כאן רושמים דברים שצריך לזכור ואינם משימות: רשימת קניות, רעיונות, מספרים חשובים, סיכום שיחה.']));
      return;
    }
    var nq = norm(q);
    var list = V.notes.filter(function (n) {
      return !nq || norm([n.title, n.body].concat((n.items || []).map(function (i) { return i.t; })).join('\n')).indexOf(nq) >= 0;
    }).sort(noteSort);
    if (!list.length) { el.appendChild(h('div', { class: 'empty', text: 'לא נמצאו פתקים עם "' + q + '".' })); return; }
    var ul = h('ul', { class: 'list notes-list' });
    list.forEach(function (n) { ul.appendChild(noteCard(n)); });
    el.appendChild(ul);
  }

  function noteCard(n) {
    var open = function () { openNote(n.id); };
    var li = h('li', { class: 'note-card' + (n.pinned ? ' pinned' : ''), role: 'button', tabindex: '0', 'data-id': n.id, onclick: open,
      onkeydown: function (e) { if (e.key === 'Enter') open(); } });
    if (n.title) li.appendChild(h('div', { class: 'nc-title', text: n.title }));
    var items = n.items || [], doneN = items.filter(function (i) { return i.d; }).length;
    if (n.kind === 'list') {
      var box = h('div', { class: 'nc-items' });
      items.slice(0, 5).forEach(function (i) { box.appendChild(h('div', { class: 'nc-item' + (i.d ? ' done' : ''), text: (i.d ? '✅ ' : '⬜ ') + i.t })); });
      if (items.length > 5) box.appendChild(h('div', { class: 'nc-more', text: '…ועוד ' + (items.length - 5) }));
      if (items.length) li.appendChild(box);
    } else if (n.body) li.appendChild(h('div', { class: 'nc-body', text: n.body }));
    li.appendChild(h('div', { class: 'meta' }, [
      n.pinned ? h('span', { class: 'chip', text: '📌 נעוץ' }) : null,
      !noteMine(n) ? h('span', { class: 'chip shared', text: '👥 של ' + firstName(uname(n.ownerId)) }) :
        (n.shared || []).length ? h('span', { class: 'chip shared', text: '👥 עם ' + namesShort(n.shared, 2) }) : null,
      n.kind === 'list' && items.length ? h('span', { class: 'chip' + (doneN === items.length ? ' okc' : ''), text: '☑ ' + doneN + '/' + items.length }) : null,
      h('span', { class: 'chip', text: 'עודכן ' + noteWhen(n.updatedAt) })
    ]));
    return li;
  }

  function openNote(id, kind) {
    if (id && !noteById(id)) { toast('הפתק לא נמצא. ייתכן שנמחק.'); return; }
    if (NE) { var ne = NE; NE = null; ne.commit(); }
    openSheet(noteSheet(id, kind));
    var n = id && noteById(id);
    if (n && (!noteMine(n) || (n.shared || []).length)) sync(); // פתק משותף: אולי מישהו שינה אותו הרגע
  }

  /** ביטול מחיקה: הפתק חוזר עם הנעיצה והשיתוף. */
  function restoreNote(o, pinned, shared) {
    queue({ type: 'noteSave', note: Object.assign({ base: '', pinned: pinned }, o) });
    if (shared && shared.length) queue({ type: 'noteShare', id: o.id, shared: shared });
  }

  /** טיוטה שנשארה בטלפון (האפליקציה נסגרה באמצע כתיבה): נשמרת עכשיו. */
  function restoreNoteDraft() {
    var d = sget('noteDraft', null);
    if (!d) return;
    sdel('noteDraft');
    var o = d.note;
    if (!S.me || d.uid !== S.me.id || !o || !o.id) return;
    if (!o.title && !String(o.body || '').trim() && !(o.items || []).length) return;
    queue({ type: 'noteSave', note: Object.assign({ base: d.base || '' }, o) });
  }

  /** בחירת עובדים לשיתוף פתק. */
  function noteShareSheet(cur, onSave, title, text) {
    return function (el) {
      sheetHead(el, title || '👥 שיתוף הפתק');
      el.appendChild(h('p', { class: 'small', text: text || 'מי שתבחרו יראה את הפתק אצלו ב"📝 פתקים", יוכל לקרוא ולערוך אותו (למשל לסמן פריטים ברשימה), ויקבל התראה. רק אתם יכולים למחוק את הפתק או לשנות את השיתוף.' }));
      var people = shareTargets();
      if (!people.length) { el.appendChild(h('div', { class: 'empty', text: 'אין עובדים עם אפליקציה לשתף איתם.' })); return null; }
      var boxes = people.map(function (u) { var b = h('input', { type: 'checkbox', id: 'ns-' + u.id }); b.checked = cur.indexOf(u.id) >= 0; return b; });
      el.appendChild(h('div', { class: 'multi-box' }, h('div', { class: 'multi-list note-share-list' }, people.map(function (u, i) {
        return h('label', { class: 'check-row', 'for': 'ns-' + u.id }, [boxes[i], h('span', { text: u.name })]);
      }))));
      el.appendChild(h('div', { class: 'actions' }, [
        h('button', { class: 'btn', type: 'button', text: 'שמירה', onclick: function () {
          onSave(people.filter(function (u, i) { return boxes[i].checked; }).map(function (u) { return u.id; }));
        } }),
        h('button', { class: 'btn secondary', type: 'button', text: 'ביטול', onclick: closeSheet })
      ]));
      return null;
    };
  }

  function noteSheet(id, kind) {
    var src = id ? noteById(id) : null;
    var st = src
      ? { id: src.id, title: src.title || '', body: src.body || '', kind: src.kind === 'list' ? 'list' : 'text', items: (src.items || []).map(function (i) { return { t: i.t, d: i.d ? 1 : 0 }; }), pinned: !!src.pinned, shared: (src.shared || []).slice() }
      : { id: rid(), title: '', body: '', kind: kind === 'list' ? 'list' : 'text', items: [], pinned: false, shared: [] };
    var mine = !src || noteMine(src), ownerId = src && src.ownerId ? src.ownerId : (S.me && S.me.id);
    var pinSaved = st.pinned; // נעיצה נשמרת בנפרד (לכל אחד לעצמו)
    var base = src ? (src.updatedAt || '') : ''; // מתי עודכן כשפתחנו (כדי לא לדרוס שינוי ממכשיר אחר)
    var existed = !!src;
    var body = null, newItem = null, draftT = 0;

    /** מה שנשמר (בלי לשנות את מה שעל המסך). */
    function data() {
      var o = { id: st.id, title: st.title.trim(), kind: st.kind };
      if (st.kind === 'list') {
        o.items = st.items.filter(function (i) { return i.t.trim(); }).map(function (i) { return { t: i.t.trim(), d: i.d ? 1 : 0 }; });
        if (newItem && newItem.value.trim()) o.items = o.items.concat(noteToItems(newItem.value).map(function (i) { return { t: i.t, d: 0 }; })); // הוקלד ולא נוסף
        o.items = o.items.slice(0, NOTE_ITEMS_MAX);
      } else o.body = st.body.replace(/\s+$/, '');
      return o;
    }
    function isEmpty(o) { return !o.title && !(o.body || '').trim() && !(o.items || []).length; }
    var saved = JSON.stringify(data());

    function draft() {
      clearTimeout(draftT);
      draftT = setTimeout(function () {
        var js = JSON.stringify(data());
        if (js === saved || !S.me) sdel('noteDraft');
        else sset('noteDraft', { uid: S.me.id, base: base, note: JSON.parse(js) });
      }, 400);
    }
    function commit(keepOpen) {
      clearTimeout(draftT);
      if (!S.token || !S.me) return;
      var o = data(), js = JSON.stringify(o);
      sdel('noteDraft');
      if (js !== saved) {
        if (isEmpty(o)) { // כל התוכן נמחק
          if (!existed) { saved = js; return; }
          if (!mine) { // פתק של מישהו אחר לא נמחק כך
            if (!keepOpen) toast('פתק משותף לא נמחק כשמרוקנים אותו. כדי להסיר אותו מהרשימה שלכם: "🚪 הסרה מהפתקים שלי".');
            return;
          }
          var before = JSON.parse(saved), pin = st.pinned, sh = st.shared.slice();
          saved = js; existed = false; base = '';
          queue({ type: 'noteDel', id: st.id });
          if (!keepOpen) toast('הפתק הריק נמחק', 'ביטול', function () { restoreNote(before, pin, sh); });
          return;
        }
        saved = js;
        var op = { type: 'noteSave', note: Object.assign({ base: base }, o) };
        queue(op);
        base = op.at; existed = true;
      }
      if (existed && st.pinned !== pinSaved) { pinSaved = st.pinned; queue({ type: 'notePin', id: st.id, pinned: st.pinned }); }
    }
    function growBody() {
      if (!body || !body.offsetParent) return;
      var vh = window.visualViewport ? visualViewport.height : window.innerHeight;
      grow(body, Math.max(160, vh - 250));
    }

    var ed = { commit: commit, resize: growBody };
    var b = function (el) {
      sheetHead(el, '');
      var h2 = el.querySelector('.sheet-head h2');
      var setHead = function () { h2.textContent = st.kind === 'list' ? '☑ רשימה' : '📝 פתק'; };
      setHead();
      var title = h('input', { type: 'text', class: 'title-input note-title', maxlength: '120', placeholder: 'כותרת', autocomplete: 'off', enterkeyhint: 'next', 'aria-label': 'כותרת', value: st.title });
      title.addEventListener('input', function () { st.title = title.value; draft(); });
      title.addEventListener('keydown', function (e) {
        if (e.key !== 'Enter') return;
        e.preventDefault();
        if (body) body.focus(); else if (newItem) newItem.focus();
      });
      el.appendChild(title);
      var wrap = h('div', { class: 'note-content' });
      el.appendChild(wrap);
      var clearBtn = null;
      function updClear() {
        if (!clearBtn) return;
        var n = st.items.filter(function (i) { return i.d; }).length;
        clearBtn.textContent = '🧹 הסרת המסומנים (' + n + ')';
        clearBtn.classList.toggle('hidden', !n);
      }
      function itemRow(it) {
        var cb = h('input', { type: 'checkbox', 'aria-label': 'סימון' });
        cb.checked = !!it.d;
        var tx = h('input', { type: 'text', class: 'ni-t', maxlength: '300', autocomplete: 'off', enterkeyhint: 'next', 'aria-label': 'פריט', value: it.t });
        var row = h('div', { class: 'ni' + (it.d ? ' done' : '') });
        cb.addEventListener('change', function () { it.d = cb.checked ? 1 : 0; row.classList.toggle('done', cb.checked); updClear(); draft(); });
        tx.addEventListener('input', function () { it.t = tx.value; draft(); });
        tx.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); newItem.focus(); } });
        add(row, [h('label', { class: 'ni-cbw' }, cb), tx,
          h('button', { class: 'icon-btn small-x', type: 'button', 'aria-label': 'הסרת הפריט', text: '✕', onclick: function () {
            st.items.splice(st.items.indexOf(it), 1); row.remove(); updClear(); draft();
          } })]);
        return row;
      }
      function content() {
        wrap.textContent = '';
        body = null; newItem = null; clearBtn = null;
        if (st.kind === 'text') {
          body = h('textarea', { class: 'note-body', maxlength: '10000', placeholder: 'כותבים כאן…', 'aria-label': 'תוכן הפתק' });
          body.value = st.body;
          body.addEventListener('input', function () { st.body = body.value; growBody(); draft(); });
          wrap.appendChild(body);
          setTimeout(growBody, 0);
          return;
        }
        var ul = h('div', { class: 'ni-list' });
        st.items.forEach(function (it) { ul.appendChild(itemRow(it)); });
        wrap.appendChild(ul);
        newItem = h('input', { type: 'text', class: 'ni-new', maxlength: '300', placeholder: '+ פריט חדש', autocomplete: 'off', enterkeyhint: 'enter', 'aria-label': 'פריט חדש' });
        var addItems = function (list) {
          var room = NOTE_ITEMS_MAX - st.items.length;
          if (room <= 0) { toast('אפשר עד ' + NOTE_ITEMS_MAX + ' פריטים ברשימה אחת.'); return; }
          if (list.length > room) toast('נוספו רק ' + room + ' פריטים (עד ' + NOTE_ITEMS_MAX + ' ברשימה).');
          list.slice(0, room).forEach(function (it) { st.items.push(it); ul.appendChild(itemRow(it)); });
          updClear(); draft();
        };
        var addIt = function () {
          var list = noteToItems(newItem.value).map(function (i) { return { t: i.t, d: 0 }; });
          newItem.value = '';
          if (list.length) addItems(list);
          newItem.focus();
        };
        newItem.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addIt(); } });
        newItem.addEventListener('input', draft);
        newItem.addEventListener('paste', function (e) { // הדבקה של כמה שורות (למשל מוואטסאפ) = פריט לכל שורה
          var txt = e.clipboardData && e.clipboardData.getData('text');
          if (!txt || !/\n/.test(txt.trim())) return;
          e.preventDefault();
          addItems(noteToItems(txt));
        });
        wrap.appendChild(h('div', { class: 'ni-add' }, [newItem, h('button', { class: 'btn small-btn secondary', type: 'button', text: '+ הוספה', onclick: addIt })]));
        clearBtn = h('button', { class: 'link-btn ni-clear hidden', type: 'button', onclick: function () {
          var prev = st.items.slice(), n = prev.filter(function (i) { return i.d; }).length;
          st.items = st.items.filter(function (i) { return !i.d; });
          content(); draft();
          toast('הוסרו ' + (n === 1 ? 'פריט אחד' : n + ' פריטים'), 'ביטול', function () { st.items = prev; content(); draft(); });
        } });
        wrap.appendChild(clearBtn);
        updClear();
      }
      content();

      var pinBtn = h('button', { class: 'opt', type: 'button' });
      var setPin = function () { pinBtn.classList.toggle('on', st.pinned); pinBtn.textContent = st.pinned ? '📌 נעוץ למעלה' : '📌 נעיצה למעלה'; };
      setPin();
      pinBtn.addEventListener('click', function () { st.pinned = !st.pinned; setPin(); draft(); });
      var kindBtn = h('button', { class: 'opt', type: 'button' });
      var setKind = function () { kindBtn.textContent = st.kind === 'list' ? '📝 להפוך לטקסט' : '☑ להפוך לרשימת סימון'; };
      setKind();
      kindBtn.addEventListener('click', function () {
        if (st.kind === 'text') {
          var items = noteToItems(st.body);
          if (items.length > NOTE_ITEMS_MAX) { toast('הפתק ארוך מדי לרשימה (עד ' + NOTE_ITEMS_MAX + ' שורות).'); return; }
          st.items = items; st.kind = 'list';
        } else {
          var cur = data();
          st.body = (cur.items || []).map(function (i) { return (i.d ? '✓ ' : '') + i.t; }).join('\n');
          st.items = []; st.kind = 'text';
        }
        setHead(); setKind(); content(); draft();
        if (body) body.focus(); else if (newItem) newItem.focus();
      });
      var shareBtn = null, updShare = function () {};
      if (mine) {
        shareBtn = h('button', { class: 'opt', type: 'button', onclick: function () {
          if (isEmpty(data())) { toast('קודם כותבים משהו בפתק, ואז משתפים.'); return; }
          openSheet(noteShareSheet(st.shared, function (ids) {
            var added = ids.filter(function (u) { return st.shared.indexOf(u) < 0; });
            st.shared = ids;
            closeSheet(); // חזרה לפתק
            commit(true); // הפתק נשמר עכשיו (גם פתק חדש), ואז השיתוף
            queue({ type: 'noteShare', id: st.id, shared: ids });
            updShare(); updFoot();
            toast(!ids.length ? 'השיתוף בוטל. רק אתם רואים את הפתק.' : added.length ? 'הפתק שותף עם ' + andList(added) + '. הם יקבלו התראה.' : 'השיתוף עודכן.');
          }));
        } });
        updShare = function () { shareBtn.classList.toggle('on', !!st.shared.length); shareBtn.textContent = st.shared.length ? '👥 משותף עם ' + namesShort(st.shared, 2) : '👥 שיתוף'; };
        updShare();
      }
      el.appendChild(h('div', { class: 'extras note-tools' }, [
        pinBtn, kindBtn,
        h('button', { class: 'opt', type: 'button', text: '📤 שליחה / העתקה', onclick: function () {
          var o = data(), txt = ((o.title ? o.title + '\n' : '') + noteText(o)).trim();
          if (!txt) { toast('הפתק ריק.'); return; }
          if (navigator.share && (IS_IOS || IS_ANDROID)) { navigator.share({ text: txt }).catch(function () {}); return; }
          var done = function () { toast('הפתק הועתק. אפשר להדביק אותו בוואטסאפ או במייל.'); };
          if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt); done(); });
          else { fallbackCopy(txt); done(); }
        } }),
        h('button', { class: 'opt', type: 'button', text: '➕ משימה מהפתק', onclick: function () {
          var o = data(), lines = noteText(o).split('\n'), t = o.title;
          if (!t) t = (lines.shift() || '').replace(/^(?:⬜|✅) /, '');
          if (!t.trim()) { toast('הפתק ריק.'); return; }
          openSheet(editSheet(null, { title: t.slice(0, 200), note: lines.join('\n').trim().slice(0, 2000) }));
        } }),
        shareBtn,
        mine ? h('button', { class: 'opt note-del', type: 'button', text: '🗑 מחיקה', onclick: function () {
          if (!window.confirm((st.shared.length ? 'הפתק משותף עם ' + andList(st.shared) + ', והוא יימחק גם אצלם.\n' : '') + 'למחוק את הפתק?')) return;
          var o = data(), was = existed, pin = st.pinned, sh = st.shared.slice();
          clearTimeout(draftT); sdel('noteDraft');
          NE = null; // לא שומרים בסגירה
          closeSheet();
          if (!was) return; // פתק חדש שעוד לא נשמר
          queue({ type: 'noteDel', id: st.id });
          toast('הפתק נמחק', 'ביטול', function () { restoreNote(o, pin, sh); });
        } }) : h('button', { class: 'opt note-del', type: 'button', text: '🚪 הסרה מהפתקים שלי', onclick: function () {
          if (!window.confirm('להסיר את הפתק מהרשימה שלכם? הפתק יישאר אצל ' + firstName(uname(ownerId)) + '.')) return;
          commit(true); // מה ששיניתם עד עכשיו נשמר בפתק
          NE = null;
          closeSheet();
          queue({ type: 'noteLeave', id: st.id });
          toast('הפתק הוסר מהרשימה שלכם');
        } })
      ]));
      var foot = h('p', { class: 'small note-foot' });
      var updFoot = function () {
        var cur = noteById(st.id), at = cur && cur.updatedAt;
        var others = st.shared.filter(function (u) { return S.me && u !== S.me.id; });
        foot.textContent = (mine ? (st.shared.length ? '👥 משותף עם ' + andList(st.shared) + '. הם יכולים לקרוא ולערוך.' : '🔒 רק אתם רואים את הפתק.')
          : '👥 הפתק של ' + firstName(uname(ownerId)) + ', והוא משותף אתכם' + (others.length ? ' ועם ' + andList(others) : '') + '. אפשר לקרוא ולערוך.') +
          ' הוא נשמר אוטומטית.' + (at ? ' עודכן ' + noteWhen(at) + '.' : '');
      };
      updFoot();
      el.appendChild(foot);
      // מישהו אחר שינה את הפתק בזמן שהוא פתוח כאן, ולא שיניתם בו כלום: מציגים את הגרסה החדשה
      ed.refresh = function () {
        var cur = noteById(st.id);
        if (!cur || !existed || (cur.updatedAt || '') === base || JSON.stringify(data()) !== saved) return;
        st.title = cur.title || ''; st.body = cur.body || ''; st.kind = cur.kind === 'list' ? 'list' : 'text';
        st.items = (cur.items || []).map(function (i) { return { t: i.t, d: i.d ? 1 : 0 }; });
        st.shared = (cur.shared || []).slice();
        base = cur.updatedAt || '';
        title.value = st.title;
        setHead(); setKind(); content(); updFoot(); updShare();
        saved = JSON.stringify(data());
      };
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn', type: 'button', text: '✓ סיום', onclick: closeSheet })]));
      if (src) return null; // פתק קיים: בלי להקפיץ מקלדת
      return st.kind === 'list' ? newItem : body;
    };
    ed.b = b;
    NE = ed;
    return b;
  }

  // ================================================================ משימה מורכבת (משימה ראשית + צעדים)
  // כל צעד הוא משימה רגילה (אחראי, תאריך, תזכורת, העברה) עם parentId. רמה אחת בלבד.
  function giverOf(t) { return t.assignedById || t.createdById; } // מי שנתן (העביר לאחרונה); במשימה ישנה – מי שיצר
  function stepRankOf(s) { return s.stepRank === null || s.stepRank === undefined || s.stepRank === '' ? 1e9 : Number(s.stepRank); }
  function stepsOf(id) {
    return V.tasks.filter(function (s) { return s.parentId === id && s.status !== 'cancelled'; })
      .sort(function (a, b) { return (stepRankOf(a) - stepRankOf(b)) || (a.createdAt || '').localeCompare(b.createdAt || ''); });
  }
  function nextStepRank(id) { var m = 0; V.tasks.forEach(function (s) { if (s.parentId === id && stepRankOf(s) < 1e9) m = Math.max(m, stepRankOf(s)); }); return m + 1; }
  /** {n: כמה צעדים, done: כמה בוצעו, next: הצעד הבא}, או null כשאין צעדים. */
  function stepInfo(t) {
    var l = stepsOf(t.id);
    if (!l.length) return null;
    return { n: l.length, done: l.filter(function (s) { return s.status === 'done'; }).length, next: l.filter(isActive)[0] || null };
  }
  function dueNow(t) { var d = taskDay(t); return !!d && d <= today(); }
  /** האם המשימה מופיעה ב"שלי" של מי שהיא אצלו. */
  function inMine(t) {
    var p = t.parentId ? task(t.parentId) : null;
    if (p && p.assigneeId === t.assigneeId && isActive(p)) return dueNow(t); // צעד במשימה מורכבת שלי: מופיע בתוכה, ול"להיום" ביום שלו
    if (t.hideMine) return dueNow(t);                                         // הוסתרה (פרויקט): רק ביום התזכורת / המעקב
    return true;
  }
  var STEPS_OPEN = {}, MEMO_OPEN = {};
  function addSteps(t, titles) {
    var r = nextStepRank(t.id), as = user(t.assigneeId) ? t.assigneeId : S.me.id;
    titles.forEach(function (v, i) {
      v = String(v || '').trim().slice(0, 200);
      if (v) queue({ type: 'create', task: { id: rid(), title: v, parentId: t.id, assigneeId: as, stepRank: r + i } });
    });
  }
  function moveStep(pid, sid, dir) {
    var ids = stepsOf(pid).map(function (s) { return s.id; }), i = ids.indexOf(sid), j = i + dir;
    if (i < 0 || j < 0 || j >= ids.length) return;
    ids[i] = ids[j]; ids[j] = sid;
    queue({ type: 'stepOrder', id: pid, ids: ids });
  }
  function stepsBox(t, can) {
    var wrap = h('div', { class: 'steps-box' }), list = stepsOf(t.id);
    if (!list.length && !STEPS_OPEN[t.id]) {
      if (can && isActive(t)) wrap.appendChild(h('button', { class: 'btn secondary small-btn', type: 'button', text: '📦 לפרק לצעדים', onclick: function () {
        STEPS_OPEN[t.id] = 1; refreshSheet();
        var x = document.querySelector('.step-add'); if (x) x.focus();
      } }));
      return wrap;
    }
    var done = list.filter(function (s) { return s.status === 'done'; }).length;
    wrap.appendChild(h('div', { class: 'sec' }, [h('span', { text: '📦 צעדים' + (list.length ? ' (' + done + '/' + list.length + ')' : '') })]));
    var ul = h('ul', { class: 'steps' });
    list.forEach(function (s, i) {
      var chk = h('button', { class: 'check', type: 'button', 'aria-label': s.status === 'done' ? 'החזרה לפתוחות' : 'סימון כבוצע' }, h('span', { class: 'ring', text: s.status === 'done' ? '✓' : '' }));
      if (canDone(s) && (s.status === 'open' || s.status === 'done')) chk.addEventListener('click', function (e) { e.stopPropagation(); toggleDone(s.id); });
      else chk.disabled = true;
      var sub = [];
      if (s.assigneeId !== t.assigneeId) sub.push('👤 ' + firstName(uname(s.assigneeId)) + (s.status === 'pending' ? ' (ממתין לאישור)' : s.status === 'rejected' || s.status === 'returned' ? ' (חזר: ' + s.reason + ')' : ''));
      var d = taskDay(s);
      if (d && isActive(s)) sub.push(dueLabel(d).text);
      if (s.waitFor && isActive(s)) sub.push('⏳ ' + s.waitFor);
      if ((V.comments[s.id] || []).some(function (c) { return c.kind !== 'system'; })) sub.push('💬');
      var li = h('li', { class: 'step is-' + s.status, 'data-id': s.id, onclick: function () { openSheet(taskSheet(s.id)); } },
        [chk, h('div', { class: 'step-body' }, [h('div', { class: 'step-t', text: s.title }), sub.length ? h('div', { class: 'step-sub', text: sub.join(' · ') }) : null])]);
      if (can && list.length > 1) {
        li.appendChild(h('span', { class: 'step-mv' }, [
          i > 0 ? h('button', { class: 'mv', type: 'button', 'aria-label': 'למעלה', text: '▲', onclick: function (e) { e.stopPropagation(); moveStep(t.id, s.id, -1); } }) : null,
          i < list.length - 1 ? h('button', { class: 'mv', type: 'button', 'aria-label': 'למטה', text: '▼', onclick: function (e) { e.stopPropagation(); moveStep(t.id, s.id, 1); } }) : null
        ]));
      }
      ul.appendChild(li);
    });
    wrap.appendChild(ul);
    if (can && isActive(t)) {
      var inp = h('input', { type: 'text', class: 'step-add', maxlength: '200', placeholder: '➕ צעד חדש – כותבים ולוחצים Enter', 'data-keep': 'step-' + t.id, enterkeyhint: 'enter', 'aria-label': 'צעד חדש' });
      var addNow = function () { var v = inp.value.trim(); if (!v) return; inp.value = ''; addSteps(t, [v]); var x = document.querySelector('.step-add'); if (x) x.focus(); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addNow(); } });
      wrap.appendChild(h('div', { class: 'step-add-row' }, [inp, h('button', { class: 'btn small-btn', type: 'button', text: 'הוספה', onclick: addNow })]));
      wrap.appendChild(h('div', { class: 'extras' }, [
        h('button', { class: 'opt', type: 'button', text: '📋 הדבקת כמה שורות', onclick: function () {
          openSheet(linesSheet('📋 צעדים מכמה שורות', 'מדביקים או כותבים רשימה: כל שורה תהיה צעד.', 'הוספת הצעדים', function (lines) { addSteps(t, lines); toast(lines.length === 1 ? 'נוסף צעד ✓' : 'נוספו ' + lines.length + ' צעדים ✓'); }));
        } }),
        h('button', { class: 'opt', type: 'button', text: '➕ צעד עם פרטים (למי, מתי)', onclick: function () { openSheet(editSheet(null, { parentId: t.id })); } })
      ]));
    }
    return wrap;
  }
  /** "📌 לזכור / בקשות": רשימה קצרה בלי אחראי ותאריך. כל פריט אפשר להפוך לצעד. */
  function memoBox(t, can) {
    var items = (t.memo || []).map(function (i) { return { t: i.t, d: i.d ? 1 : 0 }; });
    var wrap = h('div', { class: 'memo-box' });
    if (!items.length && !MEMO_OPEN[t.id]) {
      if (can && isActive(t)) wrap.appendChild(h('button', { class: 'btn secondary small-btn', type: 'button', text: '📌 לזכור / בקשות', onclick: function () {
        MEMO_OPEN[t.id] = 1; refreshSheet();
        var x = document.querySelector('.memo-add'); if (x) x.focus();
      } }));
      return wrap;
    }
    var save = function (list) { queue({ type: 'update', id: t.id, fields: { memo: list } }); };
    wrap.appendChild(h('div', { class: 'sec' }, [h('span', { text: '📌 לזכור / בקשות (' + items.filter(function (i) { return !i.d; }).length + ')' })]));
    items.forEach(function (it, i) {
      var cb = h('input', { type: 'checkbox', 'aria-label': 'טופל' });
      cb.checked = !!it.d;
      cb.disabled = !can;
      cb.addEventListener('change', function () { var l = items.slice(); l[i] = { t: it.t, d: cb.checked ? 1 : 0 }; save(l); });
      wrap.appendChild(h('div', { class: 'memo-row' + (it.d ? ' done' : '') }, [cb, h('span', { class: 'memo-t', text: it.t }),
        can && isActive(t) && !it.d ? h('button', { class: 'link-btn', type: 'button', text: '→ צעד', onclick: function () {
          addSteps(t, [it.t]); var l = items.slice(); l[i] = { t: it.t, d: 1 }; save(l); toast('נוסף צעד ✓');
        } }) : null,
        can ? h('button', { class: 'link-btn del', type: 'button', 'aria-label': 'הסרה', text: '✕', onclick: function () { save(items.filter(function (x, k) { return k !== i; })); } }) : null]));
    });
    if (can) {
      var inp = h('input', { type: 'text', class: 'memo-add', maxlength: '300', placeholder: '➕ בקשה / דבר לזכור – Enter', 'data-keep': 'memo-' + t.id, 'aria-label': 'דבר לזכור' });
      var addNow = function () { var v = inp.value.trim(); if (!v) return; inp.value = ''; save(items.concat([{ t: v, d: 0 }])); var x = document.querySelector('.memo-add'); if (x) x.focus(); };
      inp.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); addNow(); } });
      wrap.appendChild(h('div', { class: 'step-add-row' }, [inp, h('button', { class: 'btn small-btn secondary', type: 'button', text: 'הוספה', onclick: addNow })]));
    }
    return wrap;
  }
  /** יום עבודה אחרי n ימים (בלי שבת וחג), ב-9:00. */
  function followUpAt(days, from) {
    var d = addDays(from && from > today() ? from : today(), days);
    while (holyDay(d)) d = addDays(d, 1);
    var x = dateOf(d); x.setHours(9, 0, 0, 0);
    return x.toISOString();
  }
  /** "⏳ ממתין ל…": מחכים למישהו אחר (ספק, תשובה). ביום המעקב המשימה חוזרת ל"להיום" עם תזכורת "⏳ מעקב". */
  function waitBox(t, can) {
    if (!isActive(t)) return null;
    if (!t.waitFor) return can ? h('div', { class: 'extras' }, h('button', { class: 'opt', type: 'button', text: '⏳ ממתין ל…', onclick: function () { openSheet(waitSheet(t.id)); } })) : null;
    return h('div', { class: 'wait-box' }, [
      h('div', { class: 'wait-t', text: '⏳ ממתין ל: ' + t.waitFor }),
      t.remindAt && !t.remindSent ? h('div', { class: 'small', text: 'מעקב: ' + whenLabel(t.remindAt) }) : null,
      can ? h('div', { class: 'actions' }, [
        h('button', { class: 'btn small-btn ok', type: 'button', text: '✓ התקבל', onclick: function () {
          var f = { waitFor: '' };
          if (t.remindAt && t.remindAt > new Date().toISOString()) f.remindAt = ''; // המעקב כבר לא נחוץ
          queue({ type: 'update', id: t.id, fields: f });
          toast('סומן שהתקבל ✓ אפשר להמשיך לצעד הבא.');
        } }),
        h('button', { class: 'btn small-btn secondary', type: 'button', text: '⏰ עוד 3 ימים', onclick: function () {
          var at = followUpAt(3, !t.remindSent ? isoDay(t.remindAt) : ''); // דחייה: 3 ימים מהמעקב שכבר נקבע (אם עוד לא עבר)
          queue({ type: 'update', id: t.id, fields: { remindAt: at } });
          toast('המעקב נדחה ל' + whenLabel(at));
        } }),
        h('button', { class: 'btn small-btn secondary', type: 'button', text: '✎', 'aria-label': 'עריכה', onclick: function () { openSheet(waitSheet(t.id)); } })
      ]) : null
    ]);
  }
  function waitSheet(id) {
    return function (el) {
      var t = task(id);
      if (!t) { sheetHead(el, 'המשימה לא נמצאה'); return null; }
      sheetHead(el, '⏳ ממתין ל…');
      el.appendChild(h('p', { class: 'small', text: 'למי או למה מחכים (למשל "ספק – הצעת מחיר" או "תשובה מהעירייה"). ביום המעקב המשימה תחזור ל"להיום" עם תזכורת.' }));
      var inp = h('input', { type: 'text', maxlength: '80', placeholder: 'ממתין ל…', value: t.waitFor || '', 'aria-label': 'ממתין ל' });
      el.appendChild(h('div', { class: 'field' }, inp));
      var when = 3;
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'מתי לבדוק שוב' }),
        optChips([[1, 'מחר'], [3, 'עוד 3 ימים'], [7, 'עוד שבוע'], [0, 'בלי תזכורת']], when, function (v) { when = v; })]));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn', type: 'button', text: 'שמירה', onclick: function () {
        var v = inp.value.trim();
        if (!v) { toast('צריך לכתוב למה מחכים'); inp.focus(); return; }
        var f = { waitFor: v };
        if (when) f.remindAt = followUpAt(when);
        queue({ type: 'update', id: id, fields: f });
        closeSheet();
        toast('⏳ נשמר' + (when ? '. מעקב ' + whenLabel(f.remindAt) : ''));
      } }), h('button', { class: 'btn secondary', type: 'button', text: 'ביטול', onclick: closeSheet })]));
      return inp;
    };
  }
  /** חלון להדבקת כמה שורות: כל שורה = פריט. */
  function linesSheet(title, hint, okText, onDone) {
    return function (el) {
      sheetHead(el, title);
      el.appendChild(h('p', { class: 'small', text: hint }));
      var ta = h('textarea', { rows: '8', placeholder: 'שורה ראשונה\nשורה שנייה\n…', 'aria-label': title });
      el.appendChild(h('div', { class: 'field' }, ta));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn', type: 'button', text: okText, onclick: function () {
        var lines = noteToItems(ta.value).map(function (i) { return i.t; });
        if (!lines.length) { toast('אין שורות להוספה'); return; }
        closeSheet();
        onDone(lines);
      } }), h('button', { class: 'btn secondary', type: 'button', text: 'ביטול', onclick: closeSheet })]));
      return ta;
    };
  }
  function shareOrCopy(txt, copied) {
    if (navigator.share && (IS_IOS || IS_ANDROID)) { navigator.share({ text: txt }).catch(function () {}); return; }
    var done = function () { toast(copied); };
    if (navigator.clipboard && navigator.clipboard.writeText) navigator.clipboard.writeText(txt).then(done, function () { fallbackCopy(txt); done(); });
    else { fallbackCopy(txt); done(); }
  }

  // ================================================================ פרויקטים
  // פרויקט גלוי רק למי שיצר אותו, ולמי שהוא שיתף איתו. מי ששותף רואה ועורך; רק היוצר מוחק, מעביר לארכיון ומשנה שיתוף.
  var LIGHT = { green: '🟢', yellow: '🟡', red: '🔴' };
  var LIGHT_T = { green: 'מתקדם כמתוכנן', yellow: 'צריך תשומת לב', red: 'תקוע' };
  function proj(id) { if (!id) return null; for (var i = 0; i < V.projects.length; i++) if (V.projects[i].id === id) return V.projects[i]; return null; }
  function projName(id) { var p = proj(id); return p ? p.name : ''; }
  function myProjects() { return V.projects.filter(function (p) { return !p.archived; }).sort(byName); }
  function projTasks(id) { return V.tasks.filter(function (t) { return t.projectId === id; }); }
  function curStage(p) { return (p.stages || []).filter(function (s) { return !s.d; })[0] || null; }
  function daysAgo(iso) { return iso ? Math.max(0, dayDiff(isoDay(iso), today())) : 0; }
  /** מה הלאה בפרויקט: קודם מה שממתין לאחרים, אחר כך המשימה הקרובה. */
  function projNextText(p) {
    var act = projTasks(p.id).filter(isActive);
    var w = act.filter(function (t) { return t.waitFor; })[0];
    if (w) return '⏳ ' + w.title + ' (' + w.waitFor + ')';
    var top = act.filter(function (t) { return !t.parentId; }).sort(autoCmp)[0];
    if (!top) return '';
    var si = stepInfo(top);
    return si && si.next ? top.title + ' ▸ ' + si.next.title : top.title;
  }
  function projLocal(v, op, me) {
    var find = function (id) { for (var i = 0; i < v.projects.length; i++) if (v.projects[i].id === id) return v.projects[i]; return null; };
    if (op.type === 'projSave') {
      var p = find(op.project.id);
      if (!p) { p = { id: op.project.id, ownerId: me, name: '', goal: '', light: 'green', statusText: '', stuck: '', stages: [], contacts: [], links: [], mineDefault: 'show', shared: [], archived: false, createdAt: op.at }; v.projects.push(p); }
      Object.assign(p, op.project, { updatedAt: op.at, updatedById: me, touchedAt: op.at });
      return;
    }
    if (op.type === 'projShare') { var ps = find(op.id); if (ps) ps.shared = (op.shared || []).slice(); return; }
    if (op.type === 'projArchive') { var pa = find(op.id); if (pa) pa.archived = !!op.archived; return; }
    if (op.type === 'projLeave' || op.type === 'projDel') {
      v.projects = v.projects.filter(function (x) { return x.id !== op.id; });
      if (op.type === 'projDel') v.tasks.forEach(function (t) { if (t.projectId === op.id) t.projectId = ''; });
      return;
    }
    if (op.type === 'projLog') { var pl = find(op.id); if (pl) pl.touchedAt = op.at; }
  }
  /** שמירה: רק השדות שנשלחו. ברשימות (שלבים, אנשי קשר, קישורים) נשלח גם מתי הרשימה השתנתה בפעם האחרונה. */
  function projSave(p, fields) {
    var base = {};
    ['stages', 'contacts', 'links'].forEach(function (k) { if (k in fields) base[k] = p[k + 'At'] || ''; });
    queue({ type: 'projSave', project: Object.assign({ id: p.id }, fields), base: base });
  }
  function openProject(id, stack) {
    LOGS[id] = null; // היומן נטען מחדש בכל פתיחה
    if (stack) openSheet(projSheet(id)); else { closeAll(); openSheet(projSheet(id)); }
  }

  function viewProjects(el, q) {
    el.appendChild(h('div', { class: 'notes-top' }, [
      h('div', { class: 'notes-h', text: '🗂️ פרויקטים' }),
      h('div', { class: 'small', text: '🔒 פרויקט גלוי רק לכם, ולמי שתבחרו לשתף (👥 שיתוף בתוך הפרויקט). גם המנהל לא רואה פרויקט שלא שותף איתו.' }),
      h('div', { class: 'notes-new' }, h('button', { class: 'btn small-btn', type: 'button', text: '➕ פרויקט חדש', onclick: function () { openSheet(projEditSheet(null)); } }))
    ]));
    if (!V.projects.length) {
      el.appendChild(h('div', { class: 'empty' }, [h('div', { class: 'big', text: '🗂️' }), h('b', { text: 'עוד אין פרויקטים.' }), h('br'),
        'פרויקט מרכז במקום אחד: איפה אנחנו, השלבים, המשימות והצעדים, יומן עדכונים והחלטות, אנשי קשר ומסמכים.']));
      return;
    }
    var me = S.me.id, nq = norm(q);
    var list = V.projects.filter(function (p) { return !nq || norm(p.name + ' ' + (p.goal || '') + ' ' + (p.statusText || '')).indexOf(nq) >= 0; })
      .sort(function (a, b) { return (b.touchedAt || '').localeCompare(a.touchedAt || ''); });
    var sect = function (title, l) {
      if (!l.length) return;
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: title + ' (' + l.length + ')' })]));
      var ul = h('ul', { class: 'list proj-list' });
      l.forEach(function (p) { ul.appendChild(projCard(p)); });
      el.appendChild(ul);
    };
    sect('שלי', list.filter(function (p) { return !p.archived && p.ownerId === me; }));
    sect('משותפים איתי', list.filter(function (p) { return !p.archived && p.ownerId !== me; }));
    var arch = list.filter(function (p) { return p.archived; });
    if (arch.length) {
      var showA = !!sget('showArchProj', false);
      el.appendChild(h('button', { class: 'future-btn', type: 'button', 'aria-expanded': showA ? 'true' : 'false', onclick: function () { sset('showArchProj', !showA); renderView(); } },
        [h('span', { text: '🗄 ארכיון (' + arch.length + ')' }), h('span', { class: 'chev', text: showA ? '▴' : '▾' })]));
      if (showA) { var ul = h('ul', { class: 'list proj-list' }); arch.forEach(function (p) { ul.appendChild(projCard(p)); }); el.appendChild(ul); }
    }
    if (!list.length) el.appendChild(h('div', { class: 'empty', text: 'לא נמצאו פרויקטים עם "' + q + '".' }));
  }
  function projCard(p) {
    var me = S.me.id, act = projTasks(p.id).filter(isActive), st = curStage(p), nx = projNextText(p), ds = daysAgo(p.touchedAt);
    var waitN = act.filter(function (t) { return t.waitFor; }).length;
    var li = h('li', { class: 'proj-card', role: 'button', tabindex: '0', 'data-id': p.id, onclick: function () { openProject(p.id, true); },
      onkeydown: function (e) { if (e.key === 'Enter') openProject(p.id, true); } }, [
      h('div', { class: 'pc-title' }, [h('span', { class: 'pc-light', title: LIGHT_T[p.light] || '', text: LIGHT[p.light] || '🟢' }), p.name]),
      st ? h('div', { class: 'pc-line', text: '📍 שלב: ' + st.t + (st.due ? ' · יעד ' + shortDate(st.due) : '') }) : null,
      nx ? h('div', { class: 'pc-line', text: '▸ הבא: ' + nx }) : null,
      h('div', { class: 'meta' }, [
        chip(act.length ? act.length + ' פתוחות' : 'אין משימות פתוחות', ''),
        waitN ? chip('⏳ ' + waitN + ' ממתינים', 'pend') : null,
        p.ownerId !== me ? chip('👥 של ' + firstName(uname(p.ownerId)), 'shared') : (p.shared || []).length ? chip('👥 עם ' + namesShort(p.shared, 2), 'shared') : null,
        chip('עודכן ' + (ds === 0 ? 'היום' : 'לפני ' + daysWord(ds)), ds >= 14 ? 'late' : '')
      ])
    ]);
    return li;
  }

  var LOGS = {}; // יומן לכל פרויקט: {items, err} – נטען כשפותחים את הפרויקט
  function loadLog(id) {
    if (LOGS[id] && (LOGS[id].items || LOGS[id].loading)) return;
    LOGS[id] = { loading: true };
    api('projLog', { projectId: id }).then(function (r) {
      LOGS[id] = r.ok ? { items: r.items } : { err: errText(r) };
      refreshSheet();
    });
  }
  function projSheet(id) {
    var fn = live(function (el) {
      var p = proj(id);
      if (!p) { sheetHead(el, 'הפרויקט לא נמצא'); el.appendChild(h('p', { text: 'ייתכן שנמחק, או שהשיתוף שלו הוסר.' })); return; }
      loadLog(id);
      var me = S.me.id, owner = p.ownerId === me;
      sheetHead(el, '🗂️ ' + p.name);
      if (p.goal) el.appendChild(h('div', { class: 'proj-goal', text: '🎯 ' + p.goal }));
      el.appendChild(h('div', { class: 'small proj-who', text: owner ? ((p.shared || []).length ? '👥 משותף עם ' + andList(p.shared) : '🔒 רק את/ה רואה את הפרויקט') : '👥 הפרויקט של ' + uname(p.ownerId) + ((p.shared || []).length > 1 ? ' · משותף גם עם ' + andList(p.shared.filter(function (u) { return u !== me; })) : '') }));
      if (p.archived) el.appendChild(h('div', { class: 'msg', text: '🗄 הפרויקט בארכיון.' }));

      // 1. תמונת מצב
      var stBox = h('div', { class: 'proj-status light-' + (p.light || 'green') }, [
        h('div', { class: 'ps-head' }, [h('b', { text: 'תמונת מצב' }), h('button', { class: 'link-btn', type: 'button', text: '✎ עדכון', onclick: function () { openSheet(projEditSheet(id)); } })]),
        optChips([['green', '🟢 מתקדם'], ['yellow', '🟡 תשומת לב'], ['red', '🔴 תקוע']], p.light || 'green', function (v) { if (v !== p.light) projSave(p, { light: v }); }),
        h('div', { class: 'ps-k', text: '📍 איפה אנחנו' }), h('div', { class: 'ps-v' + (p.statusText ? '' : ' empty-v'), text: p.statusText || 'עוד לא נכתב. לוחצים "✎ עדכון".' }),
        p.stuck ? h('div', { class: 'ps-k', text: '⚠️ מה תקוע' }) : null, p.stuck ? h('div', { class: 'ps-v', text: p.stuck }) : null,
        h('div', { class: 'small', text: 'עודכן ' + (daysAgo(p.touchedAt) === 0 ? 'היום' : 'לפני ' + daysWord(daysAgo(p.touchedAt))) + (p.updatedById ? ' · ' + uname(p.updatedById) : '') })
      ]);
      el.appendChild(stBox);
      el.appendChild(h('div', { class: 'actions' }, [
        h('button', { class: 'btn', type: 'button', text: '➕ משימה לפרויקט', onclick: function () { openSheet(editSheet(null, { projectId: id })); } }),
        h('button', { class: 'btn secondary', type: 'button', text: '📤 דוח מצב', onclick: function () { shareOrCopy(projReport(p), 'הדוח הועתק. אפשר להדביק אותו בוואטסאפ או במייל.'); } }),
        owner ? h('button', { class: 'btn secondary', type: 'button', text: '👥 שיתוף', onclick: function () {
          openSheet(noteShareSheet(p.shared || [], function (ids) {
            queue({ type: 'projShare', id: id, shared: ids });
            closeSheet();
            toast(ids.length ? 'הפרויקט משותף עם ' + andList(ids) + ' ✓' : 'הפרויקט פרטי ✓');
          }, '👥 שיתוף הפרויקט', 'מי שתבחרו יראה את הפרויקט אצלו ב"🗂️ פרויקטים", יוכל לעדכן את המצב, השלבים והיומן ולהוסיף משימות, ויקבל התראה. רק אתם יכולים למחוק את הפרויקט או לשנות את השיתוף.'));
        } }) : null
      ]));

      // 2. הצעדים הבאים: קודם מה שממתין לאחרים
      var all = projTasks(id), act = all.filter(isActive);
      var inParent = function (t) { var pr = t.parentId ? task(t.parentId) : null; return !!pr && isActive(pr) && pr.projectId === id; };
      var waiting = act.filter(function (t) { return t.waitFor; });
      var rest = act.filter(function (t) { return !t.waitFor && !inParent(t); }).sort(autoCmp);
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: '▸ הצעדים הבאים (' + act.length + ')' })]));
      if (!act.length) el.appendChild(h('div', { class: 'small empty-v', text: 'אין משימות פתוחות בפרויקט. לוחצים "➕ משימה לפרויקט".' }));
      if (waiting.length) {
        el.appendChild(h('div', { class: 'grp-h', text: '⏳ ממתינים לאחרים (' + waiting.length + ')' }));
        var wl = h('ul', { class: 'list' }); waiting.forEach(function (t) { wl.appendChild(card(t, 'proj', false)); }); el.appendChild(wl);
      }
      if (rest.length) { var rl = h('ul', { class: 'list' }); rest.forEach(function (t) { rl.appendChild(card(t, 'proj', false)); }); el.appendChild(rl); }
      var doneL = all.filter(function (t) { return t.status === 'done' && !t.parentId; }).sort(function (a, b) { return (b.doneAt || '').localeCompare(a.doneAt || ''); });
      if (doneL.length) {
        var dk = 'projDone.' + id, showD = !!sget(dk, false);
        el.appendChild(h('button', { class: 'future-btn', type: 'button', onclick: function () { sset(dk, !showD); refreshSheet(); } },
          [h('span', { text: '✓ בוצעו (' + doneL.length + ')' }), h('span', { class: 'chev', text: showD ? '▴' : '▾' })]));
        if (showD) { var dl = h('ul', { class: 'list' }); doneL.forEach(function (t) { dl.appendChild(card(t, 'proj', false)); }); el.appendChild(dl); }
      }

      // 3. שלבים
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: '📍 שלבים' }), h('button', { class: 'link-btn', type: 'button', text: '✎ עריכה', onclick: function () { openSheet(stagesSheet(id)); } })]));
      var stages = p.stages || [];
      if (!stages.length) {
        el.appendChild(h('div', { class: 'extras' }, [
          h('button', { class: 'opt', type: 'button', text: '➕ הוספת שלבים (לא חובה)', onclick: function () { openSheet(stagesSheet(id)); } })
        ]));
      } else {
        var cur = curStage(p);
        var sl = h('ul', { class: 'stages' });
        stages.forEach(function (s, i) {
          var cb = h('input', { type: 'checkbox', 'aria-label': s.t });
          cb.checked = !!s.d;
          cb.addEventListener('change', function () { var l = stages.map(function (x) { return { t: x.t, due: x.due || '', d: x.d ? 1 : 0 }; }); l[i].d = cb.checked ? 1 : 0; projSave(p, { stages: l }); });
          sl.appendChild(h('li', { class: 'stage' + (s.d ? ' done' : '') + (s === cur ? ' cur' : '') }, [cb, h('span', { class: 'st-t', text: (s === cur ? '▶ ' : '') + s.t }),
            s.due ? h('span', { class: 'st-due' + (!s.d && s.due < today() ? ' late' : ''), text: 'יעד ' + shortDate(s.due) + ' · ' + hebDate(dateOf(s.due).toISOString()) }) : null]));
        });
        el.appendChild(sl);
      }

      // 4. יומן
      el.appendChild(logBox(p));

      // 5. אנשי קשר
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: '👤 אנשי קשר' + ((p.contacts || []).length ? ' (' + p.contacts.length + ')' : '') }), h('button', { class: 'link-btn', type: 'button', text: '✎ עריכה', onclick: function () { openSheet(projListSheet(id, 'contacts')); } })]));
      if ((p.contacts || []).length) el.appendChild(contactsView(p.contacts));
      else el.appendChild(h('div', { class: 'small empty-v', text: 'עוד אין. כדי להוסיף (שם, תפקיד וטלפון) לוחצים "✎ עריכה".' }));

      // 6. מסמכים (קישורים)
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: '🔗 מסמכים (קישורים)' }), h('button', { class: 'link-btn', type: 'button', text: '✎ עריכה', onclick: function () { openSheet(projListSheet(id, 'links')); } })]));
      if ((p.links || []).length) {
        var lk = h('div', { class: 'links' });
        p.links.forEach(function (l) { lk.appendChild(h('a', { class: 'proj-link', href: l.url, target: '_blank', rel: 'noopener', text: '🔗 ' + (l.t || l.url) })); });
        el.appendChild(lk);
      } else el.appendChild(h('div', { class: 'small empty-v', text: 'קישור לתיקייה ב-Drive, לתוכניות, להצעות מחיר. קבצים מצרפים למשימה עצמה.' }));

      // 7. הגדרה: משימות הפרויקט ב"שלי"
      el.appendChild(h('div', { class: 'field proj-mine' }, [h('span', { class: 'lbl', text: 'משימות חדשות של הפרויקט שאני אחראי/ת עליהן' }),
        optChips([['show', '👁 להציג ב"שלי"'], ['hide', 'רק בדף הפרויקט']], p.mineDefault || 'show', function (v) { if (v !== p.mineDefault) projSave(p, { mineDefault: v }); }),
        h('div', { class: 'small', text: 'משימה שמוסתרת מ"שלי" קופצת בכל זאת ל"להיום" ביום התזכורת שלה. אפשר לשנות לכל משימה בעריכה.' })]));

      // 8. ארכיון / מחיקה / יציאה
      if (owner) {
        el.appendChild(h('button', { class: 'danger-link', type: 'button', text: p.archived ? '🗄 החזרה מהארכיון' : '🗄 העברה לארכיון (הפרויקט הסתיים)', onclick: function () {
          queue({ type: 'projArchive', id: id, archived: !p.archived }); toast(p.archived ? 'הפרויקט חזר לרשימה' : 'הפרויקט עבר לארכיון');
        } }));
        el.appendChild(h('button', { class: 'danger-link', type: 'button', text: 'מחיקת הפרויקט', onclick: function () {
          if (!window.confirm('למחוק את הפרויקט "' + p.name + '"?\nהיומן, השלבים ואנשי הקשר יימחקו' + ((p.shared || []).length ? ', גם אצל מי ששותף' : '') + '. המשימות נשארות, בלי פרויקט.')) return;
          queue({ type: 'projDel', id: id }); closeSheet(); toast('הפרויקט נמחק');
        } }));
      } else {
        el.appendChild(h('button', { class: 'danger-link', type: 'button', text: 'הסרה מהפרויקטים שלי', onclick: function () {
          if (!window.confirm('להסיר את "' + p.name + '" מהרשימה שלך? הוא נשאר אצל ' + uname(p.ownerId) + '.')) return;
          queue({ type: 'projLeave', id: id }); closeSheet(); toast('הפרויקט הוסר מהרשימה שלך');
        } }));
      }
    });
    fn.projId = id;
    return fn;
  }
  function logBox(p) {
    var wrap = h('div', { class: 'log-box' }), L = LOGS[p.id] || {}, onlyDec = !!sget('logDec', false);
    wrap.appendChild(h('div', { class: 'sec' }, [h('span', { text: '📒 יומן הפרויקט' }),
      h('button', { class: 'link-btn' + (onlyDec ? ' on' : ''), type: 'button', text: onlyDec ? '⚖ רק החלטות ✓' : '⚖ רק החלטות', onclick: function () { sset('logDec', !onlyDec); refreshSheet(); } })]));
    var ta = h('textarea', { class: 'log-add', rows: '2', maxlength: '10000', placeholder: 'עדכון, שיחה, החלטה…', 'data-keep': 'log-' + p.id, 'aria-label': 'רשומה ביומן' });
    var dec = h('input', { type: 'checkbox', id: 'log-dec' });
    var add1 = function () {
      var v = ta.value.trim();
      if (!v) { toast('צריך לכתוב משהו'); ta.focus(); return; }
      postLog(p.id, v, dec.checked);
      ta.value = '';
      toast(dec.checked ? '⚖ ההחלטה נשמרה ביומן' : 'נשמר ביומן ✓');
    };
    wrap.appendChild(h('div', { class: 'field' }, [ta,
      h('div', { class: 'log-tools' }, [h('label', { class: 'check-row', 'for': 'log-dec' }, [dec, h('span', { text: '⚖ זו החלטה' })]),
        h('button', { class: 'btn small-btn', type: 'button', text: 'שמירה ביומן', onclick: add1 })]),
      h('button', { class: 'link-btn', type: 'button', text: '📋 סיכום פגישה → משימות', onclick: function () { openSheet(meetingSheet(p.id)); } })]));
    if (L.loading) wrap.appendChild(h('div', { class: 'small', text: 'טוען את היומן…' }));
    else if (L.err) wrap.appendChild(h('div', { class: 'msg bad', text: L.err }));
    else {
      var items = (L.items || []).filter(function (x) { return !onlyDec || x.decision; });
      if (!items.length) wrap.appendChild(h('div', { class: 'small empty-v', text: onlyDec ? 'אין עדיין החלטות ביומן.' : 'היומן ריק. כאן רושמים עדכונים, סיכומי שיחות והחלטות – עם תאריך ושם.' }));
      items.forEach(function (x) {
        var mine = x.userId === S.me.id || p.ownerId === S.me.id;
        wrap.appendChild(h('div', { class: 'log-item' + (x.decision ? ' dec' : '') }, [
          h('div', { class: 'log-h' }, [h('span', { text: (x.decision ? '⚖ ' : '') + uname(x.userId) + ' · ' + noteWhen(x.at) + (isoDay(x.at) !== today() ? ' (' + hebDate(x.at) + ')' : '') }),
            mine ? h('span', { class: 'log-acts' }, [
              h('button', { class: 'link-btn', type: 'button', text: x.decision ? 'לא החלטה' : '⚖ החלטה', onclick: function () { x.decision = !x.decision; queue({ type: 'projLogDec', id: x.id, decision: x.decision }); refreshSheet(); } }),
              h('button', { class: 'link-btn del', type: 'button', text: 'מחיקה', onclick: function () {
                if (!window.confirm('למחוק את הרשומה מהיומן?')) return;
                L.items = L.items.filter(function (y) { return y !== x; }); queue({ type: 'projLogDel', id: x.id }); refreshSheet();
              } })]) : null]),
          h('div', { class: 'log-t', text: x.text })
        ]));
      });
    }
    return wrap;
  }
  function postLog(pid, text, decision) {
    var lid = rid(), L = LOGS[pid];
    if (L && L.items) L.items.unshift({ id: lid, userId: S.me.id, at: new Date().toISOString(), text: text, decision: !!decision });
    queue({ type: 'projLog', id: pid, lid: lid, text: text, decision: !!decision });
  }
  /** סיכום פגישה: נשמר ביומן, והשורות שמסמנים הופכות למשימות בפרויקט. */
  function meetingSheet(pid) {
    var st = { lines: null };
    return live(function (el) {
      var p = proj(pid);
      if (!p) { sheetHead(el, 'הפרויקט לא נמצא'); return null; }
      sheetHead(el, '📋 סיכום פגישה');
      if (!st.lines) {
        el.appendChild(h('p', { class: 'small', text: 'מדביקים או כותבים את הסיכום. בשלב הבא מסמנים אילו שורות הן משימות.' }));
        var ta = h('textarea', { rows: '9', maxlength: '10000', placeholder: 'סיכום הפגישה…', 'aria-label': 'סיכום הפגישה' });
        if (st.text) ta.value = st.text;
        el.appendChild(h('div', { class: 'field' }, ta));
        el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn', type: 'button', text: 'המשך: בחירת משימות', onclick: function () {
          if (!ta.value.trim()) { toast('הסיכום ריק'); return; }
          st.text = ta.value.trim();
          st.lines = noteToItems(st.text).map(function (i) { return { t: i.t.slice(0, 200), on: false }; });
          refreshSheet();
        } })]));
        return ta;
      }
      el.appendChild(h('p', { class: 'small', text: 'מסמנים את השורות שהן משימות (הן ייכנסו לפרויקט, אצלך – ואפשר להעביר אחר כך). הסיכום כולו נשמר ביומן.' }));
      var box = h('div', { class: 'multi-list' });
      st.lines.forEach(function (l, i) {
        var cb = h('input', { type: 'checkbox', id: 'ml-' + i });
        cb.checked = l.on;
        cb.addEventListener('change', function () { l.on = cb.checked; btnOk.textContent = okText(); });
        box.appendChild(h('label', { class: 'check-row', 'for': 'ml-' + i }, [cb, h('span', { text: l.t })]));
      });
      el.appendChild(h('div', { class: 'multi-box' }, box));
      var okText = function () { var n = st.lines.filter(function (l) { return l.on; }).length; return 'שמירה ביומן' + (n ? ' + ' + (n === 1 ? 'משימה אחת' : n + ' משימות') : ''); };
      var btnOk = h('button', { class: 'btn', type: 'button', text: okText(), onclick: function () {
        postLog(pid, '📋 סיכום פגישה\n' + st.text, false);
        var picked = st.lines.filter(function (l) { return l.on; });
        picked.forEach(function (l) { queue({ type: 'create', task: { id: rid(), title: l.t, projectId: pid, assigneeId: S.me.id, hideMine: p.mineDefault === 'hide' } }); });
        closeSheet();
        toast('הסיכום נשמר ביומן' + (picked.length ? ' ונוספו ' + picked.length + ' משימות ✓' : ' ✓'));
      } });
      el.appendChild(h('div', { class: 'actions' }, [btnOk, h('button', { class: 'btn secondary', type: 'button', text: '→ חזרה לעריכה', onclick: function () { st.lines = null; refreshSheet(); } })]));
      return null;
    });
  }
  /** דוח מצב כטקסט (לוואטסאפ / מייל). */
  function projReport(p) {
    var td = today(), out = ['🗂️ ' + p.name + ' – דוח מצב', '📅 ' + hebDate(new Date().toISOString()) + ' · ' + shortDate(td) + '.' + td.slice(0, 4), ''];
    out.push((LIGHT[p.light] || '🟢') + ' ' + (LIGHT_T[p.light] || LIGHT_T.green));
    if (p.goal) out.push('🎯 מטרה: ' + p.goal);
    if (p.statusText) out.push('📍 איפה אנחנו: ' + p.statusText);
    if (p.stuck) out.push('⚠️ מה תקוע: ' + p.stuck);
    var cur = curStage(p);
    if ((p.stages || []).length) {
      out.push('', 'שלבים:');
      p.stages.forEach(function (s) { out.push((s.d ? '✅ ' : s === cur ? '▶️ ' : '⬜ ') + s.t + (s.due ? ' (יעד ' + shortDate(s.due) + ')' : '')); });
    }
    var act = projTasks(p.id).filter(isActive);
    var waiting = act.filter(function (t) { return t.waitFor; });
    var next = act.filter(function (t) { return !t.waitFor && !t.parentId; }).sort(autoCmp).slice(0, 10);
    if (next.length) {
      out.push('', 'הצעדים הבאים:');
      next.forEach(function (t) { var d = taskDay(t), si = stepInfo(t); out.push('• ' + t.title + ' – ' + firstName(uname(t.assigneeId)) + (d ? ', ' + shortDate(d) : '') + (si ? ' (' + si.done + '/' + si.n + (si.next ? ', הבא: ' + si.next.title : '') + ')' : '')); });
    }
    if (waiting.length) { out.push('', 'ממתינים לאחרים:'); waiting.forEach(function (t) { out.push('⏳ ' + t.title + ' – ' + t.waitFor); }); }
    var dec = ((LOGS[p.id] || {}).items || []).filter(function (x) { return x.decision; }).slice(0, 5);
    if (dec.length) { out.push('', 'החלטות אחרונות:'); dec.forEach(function (x) { out.push('⚖ ' + shortDate(isoDay(x.at)) + ': ' + x.text.split('\n')[0].slice(0, 200)); }); }
    return out.join('\n');
  }
  /** יצירה / עדכון: שם, מטרה, רמזור, איפה אנחנו, מה תקוע. */
  function projEditSheet(id) {
    return function (el) {
      var p = id ? proj(id) : null;
      if (id && !p) { sheetHead(el, 'הפרויקט לא נמצא'); return null; }
      sheetHead(el, p ? '✎ תמונת מצב' : '🗂️ פרויקט חדש');
      var name = h('input', { type: 'text', maxlength: '80', placeholder: 'שם הפרויקט', value: p ? p.name : '', 'aria-label': 'שם הפרויקט' });
      var goal = h('input', { type: 'text', maxlength: '300', placeholder: 'מטרה במשפט אחד (לא חובה)', value: p ? p.goal || '' : '', 'aria-label': 'מטרה' });
      var light = p ? p.light || 'green' : 'green';
      var stx = h('textarea', { rows: '3', maxlength: '2000', placeholder: 'איפה אנחנו עכשיו?', 'aria-label': 'איפה אנחנו' }); stx.value = p ? p.statusText || '' : '';
      var stuck = h('textarea', { rows: '2', maxlength: '1000', placeholder: 'מה תקוע / מה מעכב? (לא חובה)', 'aria-label': 'מה תקוע' }); stuck.value = p ? p.stuck || '' : '';
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'שם' }), name]));
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: '🎯 מטרה' }), goal]));
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'רמזור' }), optChips([['green', '🟢 מתקדם'], ['yellow', '🟡 תשומת לב'], ['red', '🔴 תקוע']], light, function (v) { light = v; })]));
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: '📍 איפה אנחנו' }), stx]));
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: '⚠️ מה תקוע' }), stuck]));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', text: p ? 'שמירה' : 'יצירת הפרויקט', onclick: function () {
        var n = name.value.trim();
        if (!n) { toast('צריך לתת שם לפרויקט'); name.focus(); return; }
        var f = { name: n, goal: goal.value.trim(), light: light, statusText: stx.value.trim(), stuck: stuck.value.trim() };
        if (p) {
          var ch = {};
          Object.keys(f).forEach(function (k) { if ((p[k] || '') !== f[k]) ch[k] = f[k]; });
          if (Object.keys(ch).length) projSave(p, ch);
          closeSheet();
          toast('נשמר ✓');
          return;
        }
        var nid = 'p' + rid();
        queue({ type: 'projSave', project: Object.assign({ id: nid }, f), base: {} });
        if (S.tab !== 'projects') { S.prevTab = S.tab; S.tab = 'projects'; sset('tab', S.tab); render(); }
        replaceSheet(projSheet(nid));
        toast('הפרויקט נוצר ✓');
      } })]));
      return p ? stx : name;
    };
  }
  /** עריכת שלבים: שם ותאריך יעד לכל שלב. */
  function stagesSheet(id) {
    return function (el) {
      var p = proj(id);
      if (!p) { sheetHead(el, 'הפרויקט לא נמצא'); return null; }
      sheetHead(el, '📍 שלבים');
      var rows = (p.stages || []).map(function (s) { return { t: s.t, due: s.due || '', d: s.d ? 1 : 0 }; });
      if (!rows.length) rows.push({ t: '', due: '', d: 0 }); // שורה ראשונה מוכנה לכתיבה
      var list = h('div', { class: 'edit-rows' });
      var draw = function () {
        list.textContent = '';
        rows.forEach(function (r, i) {
          var t = h('input', { type: 'text', maxlength: '120', value: r.t, placeholder: 'שם השלב', 'aria-label': 'שם השלב' });
          t.addEventListener('input', function () { r.t = t.value; });
          var d = h('input', { type: 'date', value: r.due, 'aria-label': 'תאריך יעד' });
          d.addEventListener('change', function () { r.due = d.value; });
          list.appendChild(h('div', { class: 'edit-row' }, [t, d,
            i > 0 ? h('button', { class: 'mv', type: 'button', 'aria-label': 'למעלה', text: '▲', onclick: function () { var x = rows[i - 1]; rows[i - 1] = r; rows[i] = x; draw(); } }) : null,
            h('button', { class: 'link-btn del', type: 'button', 'aria-label': 'הסרה', text: '✕', onclick: function () { rows.splice(i, 1); draw(); } })]));
        });
      };
      draw();
      el.appendChild(list);
      el.appendChild(h('div', { class: 'extras' }, [
        h('button', { class: 'opt', type: 'button', text: '➕ שלב', onclick: function () { rows.push({ t: '', due: '', d: 0 }); draw(); var x = list.querySelectorAll('input[type=text]'); if (x.length) x[x.length - 1].focus(); } })
      ]));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn', type: 'button', text: 'שמירה', onclick: function () {
        projSave(p, { stages: rows.filter(function (r) { return r.t.trim(); }).map(function (r) { return { t: r.t.trim(), due: r.due, d: r.d }; }) });
        closeSheet(); toast('השלבים נשמרו ✓');
      } }), h('button', { class: 'btn secondary', type: 'button', text: 'ביטול', onclick: closeSheet })]));
      return null;
    };
  }
  /** אנשי קשר (שם, תפקיד, טלפון – עד 20) או קישורים (שם, כתובת – עד 20). */
  function projListSheet(id, kind) {
    return function (el) {
      var p = proj(id);
      if (!p) { sheetHead(el, 'הפרויקט לא נמצא'); return null; }
      var isC = kind === 'contacts';
      sheetHead(el, isC ? '👤 אנשי קשר בפרויקט' : '🔗 מסמכים (קישורים)');
      if (!isC) el.appendChild(h('p', { class: 'small', text: 'מעתיקים קישור (למשל לתיקייה ב-Google Drive) ומדביקים כאן. רק כתובות שמתחילות ב-https.' }));
      var rows = (p[kind] || []).map(function (x) { return Object.assign({}, x); });
      var list = h('div', { class: 'edit-rows' });
      var draw = function () {
        list.textContent = '';
        rows.forEach(function (r, i) {
          var inp = function (k, ph, type, max) {
            var x = h('input', { type: type || 'text', maxlength: String(max), value: r[k] || '', placeholder: ph, 'aria-label': ph });
            if (type === 'tel' || type === 'url') x.setAttribute('dir', 'ltr');
            x.addEventListener('input', function () { r[k] = x.value; });
            return x;
          };
          list.appendChild(h('div', { class: 'edit-row' + (isC ? ' c3' : '') }, isC
            ? [inp('name', 'שם', 'text', 60), inp('role', 'תפקיד', 'text', 40), inp('phone', 'טלפון', 'tel', 20)]
            : [inp('t', 'שם (למשל: תיקיית הפרויקט)', 'text', 80), inp('url', 'https://…', 'url', 500)]).appendChild(
            h('button', { class: 'link-btn del', type: 'button', 'aria-label': 'הסרה', text: '✕', onclick: function () { rows.splice(i, 1); draw(); } })).parentNode);
        });
      };
      draw();
      el.appendChild(list);
      el.appendChild(h('div', { class: 'extras' }, h('button', { class: 'opt', type: 'button', text: isC ? '➕ איש קשר' : '➕ קישור', onclick: function () {
        if (rows.length >= 20) { toast('אפשר עד 20'); return; }
        rows.push(isC ? { name: '', role: '', phone: '' } : { t: '', url: '' }); draw();
        var x = list.querySelectorAll('input'); if (x.length) x[x.length - (isC ? 3 : 2)].focus();
      } })));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn', type: 'button', text: 'שמירה', onclick: function () {
        var out = [];
        for (var i = 0; i < rows.length; i++) {
          var r = rows[i];
          if (isC) {
            if (!String(r.name || '').trim() && !String(r.phone || '').trim()) continue;
            if (String(r.phone || '').replace(/\D/g, '').length < 3) { toast('לכל איש קשר צריך מספר טלפון'); return; }
            out.push({ name: String(r.name || '').trim(), role: String(r.role || '').trim(), phone: String(r.phone).trim() });
          } else {
            var u = String(r.url || '').trim();
            if (!u && !String(r.t || '').trim()) continue;
            if (!/^https?:\/\/\S+$/i.test(u)) { toast('הקישור צריך להתחיל ב-https://'); return; }
            out.push({ t: String(r.t || '').trim(), url: u });
          }
        }
        var f = {}; f[kind] = out;
        projSave(p, f);
        closeSheet(); toast('נשמר ✓');
      } }), h('button', { class: 'btn secondary', type: 'button', text: 'ביטול', onclick: closeSheet })]));
      return null;
    };
  }

  // ================================================================ חלונות
  // כל חלון: {b: הפונקציה שבונה אותו, node: התוכן שנבנה, y: מיקום הגלילה}.
  // חלון שמתחת לחלון אחר נשמר כמו שהוא (עם מה שהוקלד בו), ולא נבנה מחדש כשחוזרים אליו.
  var stack = [];
  function topSheet() { return stack[stack.length - 1]; }
  function openSheet(builder) {
    var t = topSheet();
    if (t) t.y = $('sheetBox').scrollTop;
    stack.push({ b: builder, node: null, y: 0 });
    try { history.pushState({ sheet: stack.length }, ''); } catch (e) { /* לא נתמך */ }
    showTop(true);
  }
  function replaceSheet(builder) { stack[stack.length - 1] = { b: builder, node: null, y: 0 }; showTop(true); }
  // כל חלון פתוח = רשומה אחת בהיסטוריה (כדי שכפתור "חזרה" בטלפון יסגור אותו).
  // סוגרים מיד, ואז מסירים את הרשומה; skipPop מונע סגירה כפולה (ויציאה מהאפליקציה בלחיצה כפולה).
  var skipPop = 0;
  function closeAll() {
    var n = history.state && history.state.sheet ? Math.min(stack.length, history.state.sheet) : 0;
    while (stack.length) stack.pop();
    showTop();
    if (n) { skipPop++; try { history.go(-n); } catch (e) { skipPop--; } }
  }
  function closeSheet() {
    if (!stack.length) return;
    var hadEntry = !!(history.state && history.state.sheet);
    stack.pop();
    showTop();
    if (hadEntry) { skipPop++; try { history.back(); } catch (e) { skipPop--; } }
  }
  function mount(t) {
    var host = $('sheet');
    while (host.firstChild) host.removeChild(host.firstChild);
    host.appendChild(t.node);
    Array.prototype.forEach.call(t.node.querySelectorAll('textarea[data-keep]'), function (x) { grow(x, 160); });
  }
  /** בונה מחדש חלון שמציג נתונים (פרטי משימה), ושומר טקסט שהתחילו להקליד בו. מחזיר איזה שדה היה בפוקוס. */
  function rebuild(t) {
    var keep = {}, act = document.activeElement, focusKey = '';
    if (t.node) {
      if (t.node.contains(act) && act.getAttribute) focusKey = act.getAttribute('data-keep') || '';
      Array.prototype.forEach.call(t.node.querySelectorAll('[data-keep]'), function (x) { keep[x.getAttribute('data-keep')] = x.value; });
    }
    t.node = h('div');
    t.focusEl = t.b(t.node);
    Object.keys(keep).forEach(function (k) { var x = t.node.querySelector('[data-keep="' + k + '"]'); if (x) x.value = keep[k]; });
    return focusKey;
  }
  function showTop(focus) {
    var wrap = $('sheetWrap'), box = $('sheetBox');
    stopRecording();
    if (NE && !stack.some(function (x) { return x.b === NE.b; })) { var ne = NE; NE = null; ne.commit(); } // פתק שנסגר (✕, חזרה, נגיעה בחוץ): נשמר
    if (!stack.length) {
      wrap.classList.add('hidden');
      $('sheet').textContent = '';
      document.body.classList.remove('noscroll');
      if (S.token && S.me && !$('app').classList.contains('hidden')) renderView(); // למשל: עדכון שנקרא יורד מהרשימה
      return;
    }
    wrap.classList.remove('hidden');
    document.body.classList.add('noscroll');
    var t = topSheet(), fresh = !t.node;
    if (fresh || t.b.live) rebuild(t); // חלון חדש נבנה; חלון נתונים מתעדכן; טופס נשאר כמו שהיה
    mount(t);
    if (fresh) {
      box.scrollTop = 0;
      if (focus && t.focusEl && t.focusEl.focus) t.focusEl.focus();
    } else box.scrollTop = t.y || 0;
  }
  /** חלון שמציג נתונים מתעדכן; טקסט שהתחילו להקליד בו נשמר. חלון עם טופס לא נוגעים בו. */
  function refreshSheet() {
    var t = topSheet();
    if (!t || !t.b.live || !t.node) return;
    var box = $('sheetBox');
    if (Array.prototype.some.call(t.node.querySelectorAll('audio'), function (a) { return !a.paused; })) return; // לא קוטעים השמעה
    var y = box.scrollTop;
    var focusKey = rebuild(t);
    mount(t);
    box.scrollTop = y;
    if (focusKey) { var f = t.node.querySelector('[data-keep="' + focusKey + '"]'); if (f) f.focus(); }
  }
  window.addEventListener('popstate', function () {
    if (skipPop) { skipPop--; return; }
    if (stack.length) { stack.pop(); showTop(); }
  });

  function sheetHead(el, title) {
    el.appendChild(h('div', { class: 'sheet-head' }, [
      h('h2', { text: title }),
      h('button', { class: 'icon-btn', type: 'button', 'aria-label': 'סגירה', text: '✕', onclick: closeSheet })
    ]));
  }
  function live(fn) { fn.live = true; return fn; }

  // ---------------------------------------------------------------- תיבות טקסט שגדלות
  function grow(ta, max) {
    if (!ta.offsetParent) return; // מוסתרת: נחשב כשתוצג
    ta.style.height = 'auto';
    var need = ta.scrollHeight + 2;
    ta.style.height = Math.min(need, max) + 'px';
    ta.style.overflowY = need > max ? 'auto' : 'hidden';
  }
  function noteMax() { return Math.max(120, Math.round((window.visualViewport ? visualViewport.height : window.innerHeight) * 0.4)); }

  // ---------------------------------------------------------------- פרטי משימה
  function ruleText(r) {
    if (!r) return '';
    switch (r.t) {
      case 'daily': return 'כל יום, ראשון עד ' + (r.fri ? 'שישי' : 'חמישי');
      case 'weekly': return r.days.length === 1 ? 'כל יום ' + DAYS[r.days[0]] : 'כל שבוע: ' + r.days.map(function (d) { return DAYS[d]; }).join(', ');
      case 'monthly': return 'כל ' + r.d + ' בחודש';
      case 'hmonthly': return 'כל ' + gim(r.d) + ' בחודש העברי';
      case 'yearly': return 'כל שנה ב-' + r.d + ' ב' + MONTHS[r.m - 1];
      case 'hyearly': return 'כל שנה ב' + gim(r.d) + ' ב' + HEB_NAME[r.m];
    }
    return '';
  }

  function taskSheet(id, note) {
    var fn = taskSheetBuilder(id, note);
    fn.taskId = id;
    return fn;
  }
  function taskSheetBuilder(id, note) {
    var scrolled = false;
    return live(function (el) {
      var t = task(id) || (H.res || []).filter(function (x) { return x.id === id; })[0];
      if (!t) { sheetHead(el, 'המשימה לא נמצאה'); el.appendChild(h('p', { text: 'ייתכן שהיא נמחקה.' })); return; }
      markSeen(id);
      var me = S.me.id, mgr = isMgr();
      var isCreator = t.createdById === me, isAssignee = t.assigneeId === me;
      var par = t.parentId ? task(t.parentId) : null;
      var parOwner = !!par && (par.assigneeId === me || par.createdById === me || par.assignedById === me); // מנהל/ת את המשימה הראשית
      var canEdit = mgr || isCreator || manages(t.assigneeId) || giverOf(t) === me || parOwner;
      sheetHead(el, (stepsOf(t.id).length ? '📦 ' : '') + t.title);
      // נפתח מהתראה: מה בדיוק התעדכן
      if (note && note.title) el.appendChild(h('div', { class: 'notif-note', text: '🔔 ' + note.title + (note.body ? ' – ' + note.body : '') }));
      if (note && note.kind === 'comment' && !scrolled) { // תגובה / הקפצה / קובץ: גוללים ישר לתגובות
        scrolled = true;
        setTimeout(function () { var c = el.querySelector('.comments'); if (c) try { c.scrollIntoView({ block: 'start', behavior: 'smooth' }); } catch (x) { /* לא חשוב */ } }, 250);
      }

      var status;
      if (t.status === 'done') {
        var took = dayDiff(isoDay(t.createdAt), isoDay(t.doneAt));
        status = '✓ בוצעה ' + whenShort(t.doneAt) + (t.doneById && t.doneById !== t.assigneeId ? ' (סימן ' + uname(t.doneById) + ')' : '') +
          ' · ' + (took <= 0 ? 'באותו יום' : 'תוך ' + daysWord(took));
      } else if (t.status === 'cancelled') status = 'המשימה בוטלה';
      else {
        var bits = [t.priority === 'high' ? '🔴 דחוף' : t.priority === 'low' ? '⚪ לא דחוף' : '🟡 רגיל'];
        if (t.status === 'pending') bits.push(acceptLate(t) ? '⏰ עבר יום ועדיין לא אושרה' : 'ממתינה לאישור');
        if (t.dueDate) bits.push(dueLabel(t.dueDate).text + ' (' + shortDate(t.dueDate) + ')');
        if (t.status === 'open' && ageInfo(t).text) bits.push(ageInfo(t).text);
        status = bits.join(' · ');
      }
      el.appendChild(h('div', { class: 'status-line', text: status }));
      if (t.status === 'rejected' || t.status === 'returned') {
        el.appendChild(h('div', { class: 'msg bad', text: (t.status === 'rejected' ? '✗ ' + uname(t.assigneeId) + ' לא יכול/ה לקבל: ' : '↩ ' + uname(t.assigneeId) + ' החזיר/ה: ') + t.reason }));
      }
      if (t.personal) el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: '🔒 ' }), 'משימה אישית – רק את/ה רואה אותה']));
      el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'אחראי: ' }), isAssignee ? 'אני' : uname(t.assigneeId)]));
      el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'נוצרה: ' }),
        fullDate(t.createdAt) + ' (' + hebDate(t.createdAt) + ')' + (isCreator ? '' : ' · ע״י ' + uname(t.createdById))]));
      if (t.assignedById && t.assignedById !== t.createdById && t.assignedById !== t.assigneeId) {
        el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'נתן/ה: ' }), t.assignedById === me ? 'אני' : uname(t.assignedById)]));
      }
      if (t.parentId && (par || t.parentTitle)) {
        el.appendChild(h('div', { class: 'info part-of' }, [h('span', { class: 'k', text: '📦 חלק מ: ' }),
          par ? h('button', { class: 'link-btn', type: 'button', text: par.title, onclick: function () { openSheet(taskSheet(par.id)); } }) : t.parentTitle]));
      }
      if (t.projectId && proj(t.projectId)) {
        el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: '🗂️ פרויקט: ' }),
          h('button', { class: 'link-btn', type: 'button', text: projName(t.projectId), onclick: function () { openProject(t.projectId, true); } })]));
      }
      if (t.hideMine && isActive(t)) el.appendChild(h('div', { class: 'info small', text: '👁 מוסתרת מ"שלי" – מופיעה בדף הפרויקט, וביום התזכורת קופצת ל"להיום".' }));
      if (t.remindAt && isActive(t)) {
        el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: '⏰ תזכורת: ' }), whenLabel(t.remindAt) + (t.remindSent ? ' (נשלחה)' : '')]));
      }
      var naT = (user(t.assigneeId) || {}).noApp;
      if (t.notifyAt && (t.status === 'pending' || (t.status === 'open' && naT)) && !isAssignee) {
        el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: naT ? '🔕 התראה ל' + notifyWho(t.assigneeId) + ': ' : '🔕 התראה אליו: ' }), whenLabel(t.notifyAt) + (naT ? ' (המשימה כבר ברשימה)' : ' (המשימה כבר מופיעה אצלו באפליקציה)')]));
      }
      var ser = t.seriesId ? seriesById(t.seriesId) : null;
      if (t.seriesId) el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: '🔁 חוזרת: ' }), ser ? ruleText(ser.rule) : 'החזרה הופסקה']));
      if (t.note) el.appendChild(h('div', { class: 'note-box', text: t.note }));
      if (t.contacts && t.contacts.length) el.appendChild(contactsView(t.contacts));
      if (V.pending[t.id]) el.appendChild(h('div', { class: 'msg bad', text: '⏳ השינוי האחרון עוד לא נשמר בשרת. הוא שמור בטלפון ויישלח כשיהיה חיבור.' }));
      add(el, waitBox(t, isAssignee || canEdit));

      // פעולות
      var acts = h('div', { class: 'actions' });
      var btn = function (cls, text, fn) { acts.appendChild(h('button', { class: 'btn ' + cls, type: 'button', text: text, onclick: fn })); };
      if (t.status === 'pending' && isAssignee) {
        btn('ok', '✓ מקבל/ת את המשימה', function () { acceptTask(id); });
        btn('secondary', '✗ לא יכול/ה לקבל', function () { openSheet(reasonSheet(id, 'reject')); });
      } else if (t.status === 'open') {
        if (canDone(t)) btn('ok', '✓ בוצע', function () { closeSheet(); toggleDone(id); });
        if (isAssignee && !taskDay(t) && myOpen().list.length > 1 && myOpen().groups[prOf(t)][0] && myOpen().groups[prOf(t)][0].id !== id) {
          btn('secondary', '⬆ לראש הרשימה', function () { moveToTop(id); closeSheet(); toast('הועברה לראש הקבוצה'); });
        }
        if (isAssignee && giverOf(t) !== me) btn('secondary', '↩ החזרה למי שנתן', function () { openSheet(reasonSheet(id, 'return')); });
      } else if (t.status === 'done') {
        btn('secondary', 'החזרה לפתוחות', function () { queue({ type: 'reopen', id: id }); toast('המשימה חזרה לפתוחות'); });
      } else if (t.status === 'cancelled' && canEdit) {
        btn('secondary', 'שחזור המשימה', function () { queue({ type: 'reopen', id: id }); toast('המשימה שוחזרה'); });
      }
      if ((t.status === 'rejected' || t.status === 'returned') && canEdit && !sbOnly()) {
        btn('', '↪ להעביר / לשלוח שוב', function () { openSheet(assignSheet(id)); });
        btn('secondary', 'לקחת לעצמי', function () { queue({ type: 'update', id: id, fields: { assigneeId: me } }); toast('המשימה עברה אליך'); });
      }
      if ((canEdit || leads(t.assigneeId)) && !isAssignee && (t.status === 'pending' || t.status === 'open')) {
        btn('secondary', '🔔 הקפצה', function () { openSheet(nudgeSheet(id)); });
      }
      if (canEdit && isActive(t)) btn('secondary', '✎ עריכה', function () { openSheet(editSheet(id)); });
      else if (isAssignee && (t.status === 'open' || t.status === 'pending')) btn('secondary', '⏰ תזכורת', function () { openSheet(remindSheet(id)); });
      if (canEdit && isActive(t)) {
        btn('danger', 'ביטול המשימה', function () {
          queue({ type: 'cancel', id: id });
          closeSheet();
          toast('המשימה בוטלה', 'שחזור', function () { queue({ type: 'reopen', id: id }); });
        });
      }
      el.appendChild(acts);

      // משימה מורכבת: צעדים ו"לזכור" (רק במשימה ראשית, לא בצעד)
      if (!t.parentId && !t.seriesId) {
        el.appendChild(stepsBox(t, isAssignee || canEdit || (t.projectId && !!proj(t.projectId))));
        el.appendChild(memoBox(t, isAssignee || canEdit));
      }
      el.appendChild(filesBox(t));
      el.appendChild(commentsBox(t));

      if (ser && (mgr || ser.createdById === me)) {
        el.appendChild(h('button', {
          class: 'danger-link', type: 'button', text: '🔁 עצירת החזרה (ההופעות שכבר נוצרו נשארות)', onclick: function () {
            if (!window.confirm('לעצור את החזרה של "' + ser.title + '"?\nלא ייווצרו יותר הופעות חדשות.')) return;
            queue({ type: 'stopSeries', id: ser.id });
            toast('החזרה נעצרה');
          }
        }));
      }
      if (mgr) {
        el.appendChild(h('button', {
          class: 'danger-link', type: 'button', text: 'מחיקה לצמיתות (מנהל)', onclick: function () {
            if (!window.confirm('למחוק את המשימה לצמיתות? אי אפשר לשחזר. (ביטול משימה משאיר אותה בהיסטוריה.)')) return;
            queue({ type: 'delete', id: id });
            closeSheet();
            toast('המשימה נמחקה');
          }
        }));
      }
    });
  }

  // ---------------------------------------------------------------- קבצים במשימה
  function fileView(f, pending) {
    var box = h('div', { class: 'file' + (f.kind === 'image' ? ' img' : '') });
    var status = h('div', { class: 'small' });
    if (f.kind === 'image') {
      var img = h('img', { alt: 'תמונה', class: 'thumb' });
      img.addEventListener('click', function () { if (img.src) openSheet(imageSheet(img.src)); });
      box.appendChild(img);
      if (blobUrl[f.id || f.fid]) img.src = blobUrl[f.id || f.fid];
      else if (!pending) { status.textContent = 'טוען…'; fileUrl(f).then(function (u) { img.src = u; status.textContent = ''; }, function (e) { status.textContent = e.message; }); }
    } else if (f.kind === 'audio') {
      var au = h('audio', { controls: true, preload: 'none' });
      box.appendChild(h('div', { class: 'fname', text: '🎤 הקלטה' + (f.dur ? ' (' + f.dur + ' שניות)' : '') }));
      box.appendChild(au);
      if (blobUrl[f.id || f.fid]) au.src = blobUrl[f.id || f.fid];
      else if (!pending) {
        var load = h('button', { class: 'btn small-btn secondary', type: 'button', text: '▶ טעינה והשמעה', onclick: function () {
          busy(load, true, 'טוען…');
          fileUrl(f).then(function (u) { load.remove(); au.src = u; au.play().catch(function () {}); }, function (e) { busy(load, false); status.textContent = e.message; });
        } });
        box.insertBefore(load, au);
      }
    } else {
      var a = h('a', { class: 'fname', href: '#', text: '📄 ' + (f.name || 'קובץ') });
      a.addEventListener('click', function (e) {
        e.preventDefault();
        status.textContent = 'טוען…';
        fileUrl(f).then(function (u) {
          status.textContent = '';
          if (f.kind === 'pdf') { window.open(u, '_blank'); return; }
          // Word/Excel/PowerPoint: הורדה עם השם המקורי, כדי שהטלפון יפתח אותו באפליקציה המתאימה
          var dl = h('a', { href: u, download: f.name || 'קובץ', class: 'hidden' });
          document.body.appendChild(dl);
          dl.click();
          setTimeout(function () { dl.remove(); }, 1000);
        }, function (er) { status.textContent = er.message; });
      });
      box.appendChild(a);
    }
    var sub = pending ? '⏳ ממתין להעלאה' : uname(f.by) + ' · ' + whenShort(f.at);
    box.appendChild(h('div', { class: 'small', text: sub }));
    box.appendChild(status);
    if (!pending && (isMgr() || f.by === S.me.id)) {
      box.appendChild(h('button', { class: 'link-btn del-file', type: 'button', text: 'הסרה', onclick: function () {
        if (!window.confirm('להסיר את הקובץ מהמשימה?')) return;
        queue({ type: 'delFile', id: f.id });
      } }));
    }
    return box;
  }
  function filesBox(t) {
    var wrap = h('div', { class: 'files-box' });
    var list = V.files[t.id] || [], pend = S.ups.filter(function (u) { return u.taskId === t.id; });
    if (list.length || pend.length) {
      wrap.appendChild(h('div', { class: 'sec' }, [h('span', { text: 'קבצים (' + (list.length + pend.length) + ')' })]));
      var g = h('div', { class: 'files' });
      list.forEach(function (f) { g.appendChild(fileView(f, false)); });
      pend.forEach(function (u) { g.appendChild(fileView(u, true)); });
      wrap.appendChild(g);
    }
    if (t.status !== 'cancelled') {
      wrap.appendChild(attachButtons(function (a) { queueUpload(t.id, a); toast(a.kind === 'audio' ? 'ההקלטה נוספה ✓' : 'הקובץ נוסף ✓'); }));
    }
    return wrap;
  }
  function hasCamera() { return IS_IOS || IS_ANDROID || !!window.TT_FORCE_PHONE; }
  /** כפתורי צירוף: בטלפון "צילום" (פותח את המצלמה ישר), "גלריה" ו"קובץ"; במחשב "תמונה או קובץ". ועוד "הקלטה". */
  function pickers(onAttach, btnClass) {
    function inp(accept, capture) {
      var i = h('input', { type: 'file', accept: accept, multiple: capture ? null : true, capture: capture || null, class: 'hidden', 'aria-label': 'בחירת קובץ' });
      i.addEventListener('change', function () {
        var files = Array.prototype.slice.call(i.files || []);
        i.value = '';
        files.forEach(function (f) { makeAttachment(f).then(onAttach, function (e) { toast(e.message); }); });
      });
      return i;
    }
    var out = [];
    if (hasCamera()) {
      var cam = inp('image/*', 'environment'), gal = inp('image/*');
      out.push(cam, h('button', { class: btnClass, type: 'button', text: '📷 צילום', onclick: function () { cam.click(); } }));
      out.push(gal, h('button', { class: btnClass, type: 'button', text: '🖼️ גלריה', onclick: function () { gal.click(); } }));
      var doc = inp(DOC_ACCEPT);
      out.push(doc, h('button', { class: btnClass, type: 'button', text: '📎 קובץ', onclick: function () { doc.click(); } }));
    } else {
      var any = inp('image/*,audio/*,' + DOC_ACCEPT);
      out.push(any, h('button', { class: btnClass, type: 'button', text: '📎 תמונה או קובץ', onclick: function () { any.click(); } }));
    }
    out.push(h('button', { class: btnClass, type: 'button', text: '🎤 הקלטה', onclick: function () { openSheet(recordSheet(onAttach)); } }));
    return out;
  }
  function attachButtons(onAttach) {
    return h('div', { class: 'attach' }, pickers(onAttach, 'btn small-btn secondary'));
  }
  function imageSheet(src) {
    return function (el) {
      sheetHead(el, 'תמונה');
      el.appendChild(h('img', { src: src, class: 'full-img', alt: 'תמונה' }));
    };
  }

  // ---------------------------------------------------------------- תגובות
  function commentsBox(t) {
    var me = S.me.id;
    var wrap = h('div', { class: 'comments' });
    var list = V.comments[t.id] || [];
    wrap.appendChild(h('div', { class: 'sec' }, [h('span', { text: 'תגובות ועדכונים' + (list.length ? ' (' + list.length + ')' : '') })]));
    list.forEach(function (c) {
      var mine = c.userId === me;
      wrap.appendChild(h('div', { class: 'cmt ' + (c.kind || 'comment') + (mine ? ' mine' : '') }, [
        h('div', { class: 'cmt-h', text: (mine ? 'אני' : uname(c.userId)) + ' · ' + whenShort(c.at) + (c.kind === 'nudge' ? ' · 🔔 הקפצה' : '') }),
        h('div', { class: 'cmt-t', text: c.text })
      ]));
    });
    if (t.status === 'cancelled') return wrap;
    var ta = h('textarea', { class: 'cmt-input', rows: '1', maxlength: '1000', placeholder: 'כתיבת תגובה…', 'data-keep': 'c-' + t.id, 'aria-label': 'תגובה' });
    ta.addEventListener('input', function () { grow(ta, 160); });
    var send = h('button', { class: 'btn small-btn', type: 'button', text: 'שליחה', onclick: function () {
      var v = ta.value.trim();
      if (!v) { ta.focus(); return; }
      ta.value = '';
      queue({ type: 'comment', id: t.id, cid: rid(), text: v });
      toast('התגובה נשלחה ✓');
    } });
    wrap.appendChild(h('div', { class: 'cmt-new' }, [ta, send]));
    return wrap;
  }

  // ---------------------------------------------------------------- דחייה / החזרה / הקפצה / העברה / תזכורת
  function reasonSheet(id, type) {
    return function (el) {
      var t = task(id);
      sheetHead(el, type === 'reject' ? 'לא יכול/ה לקבל את המשימה' : 'החזרת המשימה');
      if (t) el.appendChild(h('p', { class: 'small', text: '"' + t.title + '" – ' + uname(t.createdById) + ' יקבל/תקבל את הסיבה ויחליט/תחליט מה לעשות.' }));
      var ta = h('textarea', { maxlength: '300', placeholder: type === 'reject' ? 'למה? (למשל: אני לא בעבודה השבוע)' : 'למה? (למשל: לא אספיק השבוע)', 'aria-label': 'סיבה' });
      el.appendChild(h('div', { class: 'field' }, ta));
      el.appendChild(h('div', { class: 'actions' }, h('button', { class: 'btn block', type: 'button', text: 'שליחה', onclick: function () {
        var v = ta.value.trim();
        if (!v) { toast(ERR.no_reason); ta.focus(); return; }
        queue({ type: type, id: id, reason: v });
        closeAll();
        toast(type === 'reject' ? 'נשלח. המשימה חזרה למי שנתן אותה.' : 'המשימה הוחזרה.');
      } })));
      return ta;
    };
  }

  var NUDGES = ['מה קורה עם זה?', 'אפשר עדכון?', 'תזכורת ידידותית 🙂'];
  function waLink(uid, text) {
    var u = user(uid) || {};
    return 'https://wa.me/' + (u.phone || '') + '?text=' + encodeURIComponent(text);
  }
  function nudgeSheet(id) {
    return function (el) {
      var t = task(id);
      if (!t) { sheetHead(el, 'המשימה לא נמצאה'); return; }
      var u = user(t.assigneeId) || {};
      sheetHead(el, '🔔 הקפצה ל' + uname(t.assigneeId));
      el.appendChild(h('p', { class: 'small', text: '"' + t.title + '"' }));
      var text = NUDGES[0];
      var custom = h('input', { type: 'text', maxlength: '200', placeholder: 'או נוסח משלכם…', 'aria-label': 'נוסח משלכם' });
      el.appendChild(h('div', { class: 'field' }, optChips(NUDGES.map(function (n) { return [n, n]; }), text, function (v) { text = v; custom.value = ''; })));
      el.appendChild(h('div', { class: 'field' }, custom));
      el.appendChild(h('div', { class: 'actions' }, h('button', { class: 'btn block', type: 'button', text: 'שליחת הקפצה', onclick: function () {
        var v = custom.value.trim() || text;
        queue({ type: 'nudge', id: id, cid: rid(), text: v });
        if (u.hasPush) { closeSheet(); toast('ההקפצה נשלחה ✓'); return; }
        replaceSheet(waSheet(t.assigneeId, v + '\n"' + t.title + '"\n' + APP_URL + '#t=' + t.id, 'ההקפצה נשמרה ✓'));
      } })));
    };
  }
  /** לעובד שעוד לא הפעיל התראות: כפתור לשליחה ידנית בוואטסאפ. */
  function waSheet(uid, msg, title) {
    return function (el) {
      sheetHead(el, title);
      el.appendChild(h('p', { text: uname(uid) + ' עוד לא הפעיל/ה התראות, ולכן לא יקבל/תקבל הודעה לטלפון. אפשר ליידע בוואטסאפ:' }));
      el.appendChild(h('div', { class: 'pre', text: msg }));
      el.appendChild(h('div', { class: 'actions' }, [
        h('a', { class: 'btn', href: waLink(uid, msg), target: '_blank', rel: 'noopener', text: 'שליחה בוואטסאפ', onclick: function () { setTimeout(closeSheet, 300); } }),
        h('button', { class: 'btn secondary', type: 'button', text: 'לא עכשיו', onclick: closeSheet })
      ]));
    };
  }
  function assignSheet(id) {
    return function (el) {
      var t = task(id);
      // משימה שנדחתה/הוחזרה: אפשר גם לשלוח שוב לאותו עובד (חוזרת לאישור שלו)
      var prev = t && (t.status === 'rejected' || t.status === 'returned') && t.assigneeId !== S.me.id && (user(t.assigneeId) || {}).active ? t.assigneeId : '';
      sheetHead(el, prev ? 'למי לשלוח את המשימה?' : 'להעביר למישהו אחר');
      var sel = h('select', { 'aria-label': 'למי' });
      if (prev) sel.appendChild(h('option', { value: prev, text: '↩ שוב ל' + uname(prev) + ' (לאישור)' }));
      V.users.filter(function (u) { return u.active && (!t || u.id !== t.assigneeId); }).sort(byName).forEach(function (u) {
        sel.appendChild(h('option', { value: u.id, text: u.id === S.me.id ? 'אני' : u.name }));
      });
      el.appendChild(h('div', { class: 'field' }, sel));
      var note = h('textarea', { rows: '2', maxlength: '300', placeholder: 'למשל: אין מי שיעשה את זה במקומך. אפשר ביום ראשון.' });
      var noteBox = h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'הסבר ל' + uname(prev) + ' (לא חובה)' }), note]);
      var sendBtn = h('button', { class: 'btn block', type: 'button' });
      function upd() {
        var again = !!prev && sel.value === prev;
        noteBox.classList.toggle('hidden', !again);
        sendBtn.textContent = again ? 'שליחה שוב' : 'העברה';
      }
      sel.addEventListener('change', upd);
      if (prev) el.appendChild(noteBox);
      upd();
      sendBtn.addEventListener('click', function () {
        if (prev && sel.value === prev) {
          queue({ type: 'resend', id: id, cid: rid(), text: note.value.trim() });
          closeSheet();
          toast('המשימה נשלחה שוב ל' + uname(prev) + ' ✓ מחכה לאישור');
          return;
        }
        queue({ type: 'update', id: id, fields: { assigneeId: sel.value } });
        closeSheet();
        toast(sel.value === S.me.id ? 'המשימה עברה אליך' : 'המשימה נשלחה ל' + uname(sel.value) + ' ✓');
      });
      el.appendChild(h('div', { class: 'actions' }, sendBtn));
    };
  }
  function remindSheet(id) {
    return function (el) {
      var t = task(id);
      sheetHead(el, '⏰ תזכורת');
      var r = remindField(t ? t.remindAt : '', t ? t.dueDate : '');
      r.open();
      el.appendChild(r.el);
      el.appendChild(h('div', { class: 'actions' }, h('button', { class: 'btn block', type: 'button', text: 'שמירה', onclick: function () {
        var v = r.value();
        if (v === null) return;
        queue({ type: 'update', id: id, fields: { remindAt: v } });
        closeSheet();
        toast(v ? 'התזכורת נקבעה ל' + whenLabel(v) : 'התזכורת בוטלה');
      } })));
    };
  }

  // ---------------------------------------------------------------- הקלטה
  var REC = null;
  var REC_TYPES = ['audio/mp4', 'audio/mp4;codecs=mp4a.40.2', 'audio/webm;codecs=opus', 'audio/webm', 'audio/ogg;codecs=opus'];
  function pickMime() {
    if (!window.MediaRecorder || !MediaRecorder.isTypeSupported) return '';
    for (var i = 0; i < REC_TYPES.length; i++) if (MediaRecorder.isTypeSupported(REC_TYPES[i])) return REC_TYPES[i];
    return '';
  }
  function stopRecording() {
    if (!REC) return;
    try { if (REC.rec && REC.rec.state === 'recording') { REC.cancel = true; REC.rec.stop(); } } catch (e) { /* לא חשוב */ }
    try { REC.stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* לא חשוב */ }
    clearInterval(REC.timer);
    REC = null;
  }
  function micHelp() {
    return IS_IOS ? 'באייפון: הגדרות ← Safari ← מיקרופון ← "אפשר", ואז לסגור ולפתוח את האפליקציה.'
      : IS_ANDROID ? 'באנדרואיד: הגדרות הטלפון ← אפליקציות ← Chrome ← הרשאות ← מיקרופון ← "אפשר".'
        : 'במחשב: לוחצים על הסמל שמשמאל לכתובת ← מיקרופון ← "אפשר", ומרעננים.';
  }
  function recordSheet(onAttach) {
    return function (el) {
      sheetHead(el, '🎤 הקלטה');
      var out = h('div', { class: 'rec-out', text: 'לוחצים "התחלה", מדברים, ולוחצים "עצירה". עד 5 דקות.' });
      var player = h('audio', { controls: true, class: 'hidden' });
      var btn = h('button', { class: 'btn block rec-btn', type: 'button', text: '● התחלת הקלטה' });
      var useBtn = h('button', { class: 'btn ok hidden', type: 'button', text: '✓ צירוף ההקלטה' });
      var result = null;
      btn.addEventListener('click', function () {
        if (REC && REC.rec && REC.rec.state === 'recording') { REC.rec.stop(); return; }
        if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia || !window.MediaRecorder) { out.textContent = 'המכשיר או הדפדפן לא תומכים בהקלטה.'; return; }
        navigator.mediaDevices.getUserMedia({ audio: true }).then(function (stream) {
          var mime = pickMime(), rec;
          try { rec = mime ? new MediaRecorder(stream, { mimeType: mime }) : new MediaRecorder(stream); } catch (e) { rec = new MediaRecorder(stream); }
          var chunks = [], start = Date.now();
          REC = { rec: rec, stream: stream, timer: 0 };
          rec.ondataavailable = function (e) { if (e.data && e.data.size) chunks.push(e.data); };
          rec.onstop = function () {
            var cancelled = REC && REC.cancel;
            try { stream.getTracks().forEach(function (tr) { tr.stop(); }); } catch (e) { /* לא חשוב */ }
            if (REC) clearInterval(REC.timer);
            REC = null;
            if (cancelled) return;
            var type = (rec.mimeType || mime || 'audio/webm').split(';')[0];
            var secs = Math.max(1, Math.round((Date.now() - start) / 1000));
            result = { fid: rid(), blob: new Blob(chunks, { type: type }), mime: type, name: 'הקלטה', kind: 'audio', dur: secs };
            player.src = URL.createObjectURL(result.blob);
            player.classList.remove('hidden');
            useBtn.classList.remove('hidden');
            btn.textContent = '● הקלטה מחדש';
            btn.classList.remove('recording');
            out.textContent = 'הוקלטו ' + secs + ' שניות. אפשר לשמוע, ואז ללחוץ "צירוף".';
          };
          rec.start();
          btn.textContent = '■ עצירה';
          btn.classList.add('recording');
          useBtn.classList.add('hidden');
          player.classList.add('hidden');
          REC.timer = setInterval(function () {
            var s = Math.round((Date.now() - start) / 1000);
            out.textContent = '● מקליט… ' + Math.floor(s / 60) + ':' + pad(s % 60);
            if (s >= 300 && rec.state === 'recording') rec.stop();
          }, 250);
        }).catch(function (e) {
          out.textContent = 'אין גישה למיקרופון (' + e.name + '). כנראה ההרשאה נחסמה. ' + micHelp();
        });
      });
      useBtn.addEventListener('click', function () { if (!result) return; var r = result; closeSheet(); onAttach(r); });
      el.appendChild(out);
      el.appendChild(btn);
      el.appendChild(player);
      el.appendChild(h('div', { class: 'actions' }, useBtn));
    };
  }

  // ---------------------------------------------------------------- הוספה ועריכה
  function optChips(options, current, onPick, multi) {
    var box = h('div', { class: 'chips' });
    options.forEach(function (o) {
      var on = multi ? current.indexOf(o[0]) >= 0 : o[0] === current;
      box.appendChild(h('button', {
        class: 'opt' + (on ? ' on' : ''), type: 'button', 'data-v': String(o[0]), text: o[1],
        onclick: function (e) {
          if (multi) { e.currentTarget.classList.toggle('on'); onPick(o[0], e.currentTarget.classList.contains('on')); return; }
          Array.prototype.forEach.call(box.children, function (b) { b.classList.remove('on'); });
          e.currentTarget.classList.add('on');
          onPick(o[0]);
        }
      }));
    });
    return box;
  }
  function selectOf(options, value, label) {
    var s = h('select', { 'aria-label': label });
    options.forEach(function (o) { s.appendChild(h('option', { value: String(o[0]), text: o[1] })); });
    s.value = String(value);
    return s;
  }
  function range(a, b) { var r = []; for (var i = a; i <= b; i++) r.push(i); return r; }
  function nextHour() { var d = new Date(); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1); return pad(d.getHours()) + ':00'; }

  /** בחירת שעה בשתי רשימות פשוטות (שעה : דקות), במקום בורר השעה של הטלפון. allowNone: אפשרות "בלי". */
  function timeSelect(value, allowNone, onChange) {
    var p = /^\d\d:\d\d$/.test(value || '') ? value.split(':') : ['', '00'];
    var hours = range(0, 23).map(function (i) { return [pad(i), pad(i)]; });
    if (allowNone) hours.unshift(['', 'בלי']);
    var mins = range(0, 11).map(function (i) { return [pad(i * 5), pad(i * 5)]; });
    if (mins.every(function (m) { return m[0] !== p[1]; })) { mins.push([p[1], p[1]]); mins.sort(); }
    var hs = selectOf(hours, p[0], 'שעה'), ms = selectOf(mins, p[1], 'דקות');
    function sync() { ms.disabled = !hs.value; if (onChange) onChange(); }
    hs.addEventListener('change', sync);
    ms.addEventListener('change', sync);
    ms.disabled = !hs.value;
    return {
      el: h('div', { class: 'time-pick' }, [hs, h('span', { class: 'colon', text: ':' }), ms]),
      value: function () { return hs.value ? hs.value + ':' + ms.value : ''; },
      set: function (v) { var q = v.split(':'); hs.value = q[0]; ms.value = q[1]; sync(); }
    };
  }

  /** שדה תזכורת: בלי / בעוד שעה / מחר 9:00 / לבחור יום ושעה. value(): ISO, '' או null (שגיאה). */
  function remindField(current, dueDate) {
    var td = today(), tm = addDays(td, 1), t2 = addDays(td, 2);
    var wrap = h('div', { class: 'field remind-field' });
    var mode = current ? 'pick' : '';
    var day = current ? isoDay(current) : (dueDate && dueDate >= td ? dueDate : td);
    var dayOpts = [[td, 'היום'], [tm, 'מחר'], [t2, 'מחרתיים']];
    if (dueDate && dueDate > t2) dayOpts.push([dueDate, 'ביום היעד (' + shortDate(dueDate) + ')']);
    dayOpts.push(['other', '📅 תאריך אחר']);
    var known = dayOpts.some(function (o) { return o[0] === day; });
    var dayMode = known ? day : 'other';
    var dIn = h('input', { type: 'date', min: td, class: known ? 'hidden' : '', value: known ? '' : day, 'aria-label': 'תאריך התזכורת' });
    dIn.style.marginTop = '8px';
    var summary = h('p', { class: 'remind-sum' });
    var tsel = timeSelect(current ? timeOf(current) : nextHour(), false, upd);
    var dayChips = optChips(dayOpts, dayMode, function (v) {
      dayMode = v;
      dIn.classList.toggle('hidden', v !== 'other');
      if (v === 'other') { if (!dIn.value) dIn.value = addDays(td, 3); try { dIn.showPicker(); } catch (e) { /* לא נתמך */ } }
      upd();
    });
    dIn.addEventListener('change', upd);
    var pick = h('div', { class: 'remind-pick' + (mode === 'pick' ? '' : ' hidden') }, [
      h('span', { class: 'lbl', text: 'באיזה יום' }), dayChips, dIn,
      h('span', { class: 'lbl', style: 'margin-top:12px', text: 'באיזו שעה' }), tsel.el, summary
    ]);
    function when() { // הרגע שנבחר, או null
      if (mode === 'hour') return new Date(Date.now() + 3600000);
      if (mode === 'tom9') { var x = dateOf(tm); x.setHours(9, 0, 0, 0); return x; }
      if (mode !== 'pick') return null;
      var dd = dayMode === 'other' ? dIn.value : dayMode;
      if (!dd) return null;
      var d = dateOf(dd), p = tsel.value().split(':');
      d.setHours(+p[0], +p[1], 0, 0);
      return d;
    }
    function upd() {
      var d = when();
      var past = d && d.getTime() < Date.now() - 60000 && (!current || d.toISOString() !== current);
      summary.textContent = !d ? '' : past ? '⚠ הזמן הזה כבר עבר. בחרו זמן אחר.' : '⏰ התזכורת תגיע: ' + whenLabel(d.toISOString()) + ' (' + 'יום ' + DAYS[d.getDay()] + ')';
      summary.className = 'remind-sum' + (past ? ' bad' : '');
    }
    var chips = optChips([['', 'בלי'], ['hour', 'בעוד שעה'], ['tom9', 'מחר ב-9:00'], ['pick', '⏰ לבחור יום ושעה']], mode, function (v) {
      mode = v;
      pick.classList.toggle('hidden', v !== 'pick');
      upd();
    });
    wrap.appendChild(h('span', { class: 'lbl', text: '⏰ תזכורת לטלפון' }));
    wrap.appendChild(chips);
    wrap.appendChild(pick);
    if (!pushHere()) wrap.appendChild(h('p', { class: 'small', text: 'התזכורת מגיעה כהתראה לטלפון של האחראי. כדי לקבל התראות במכשיר הזה: ⚙ ← "הפעלת התראות".' }));
    upd();
    return {
      el: wrap,
      open: function () { if (!mode) { chips.querySelector('[data-v="pick"]').click(); } },
      value: function () {
        if (!mode) return '';
        var d = when();
        if (!d) { toast('צריך לבחור יום לתזכורת'); return null; }
        if (d.getTime() < Date.now() - 60000 && (!current || d.toISOString() !== current)) { toast('הזמן שנבחר לתזכורת כבר עבר'); return null; }
        return d.toISOString();
      }
    };
  }

  /** הבוקר הבא שאינו שבת/חג, ב-8:30. */
  function nextWorkMorning() {
    var d = addDays(today(), 1);
    while (holyDay(d)) d = addDays(d, 1);
    var x = dateOf(d);
    x.setHours(8, 30, 0, 0);
    return x;
  }
  /** "מתי לשלוח לו התראה": מחר ב-8:30 (בלחיצה) או יום ושעה לבחירה. value(): ISO או null (שגיאה). */
  function laterField(to) { // to: 'אליו' או 'לאחראי/ת'
    to = to || 'אליו';
    var td = today(), nm = nextWorkMorning();
    var mode = 'morning';
    var summary = h('p', { class: 'remind-sum' });
    var dIn = h('input', { type: 'date', min: td, value: ymd(nm), 'aria-label': 'יום ההתראה' });
    var tsel = timeSelect('08:30', false, upd);
    dIn.addEventListener('change', upd);
    var pick = h('div', { class: 'remind-pick hidden' }, [
      h('span', { class: 'lbl', text: 'באיזה יום' }), dIn,
      h('span', { class: 'lbl', style: 'margin-top:12px', text: 'באיזו שעה' }), tsel.el
    ]);
    function when() {
      if (mode === 'morning') return nm;
      if (!dIn.value) return null;
      var d = dateOf(dIn.value), p = tsel.value().split(':');
      d.setHours(+p[0], +p[1], 0, 0);
      return d;
    }
    function upd() {
      var d = when();
      var past = d && d.getTime() < Date.now() + 60000;
      summary.textContent = !d ? '' : past ? '⚠ הזמן הזה כבר עבר. בחרו זמן אחר.'
        : '🔔 ההתראה תגיע ' + to + ' ' + whenLabel(d.toISOString()) + ' (יום ' + DAYS[d.getDay()] + '). המשימה עצמה ' + (to === 'אליו' ? 'מופיעה אצלו באפליקציה' : 'נכנסת לרשימה') + ' כבר עכשיו.';
      summary.className = 'remind-sum' + (past ? ' bad' : '');
    }
    var quick = (dayDiff(td, ymd(nm)) === 1 ? 'מחר' : 'ביום ' + DAYS[nm.getDay()]) + ' ב-8:30';
    var chips = optChips([['morning', quick], ['pick', '📅 יום ושעה אחרים']], mode, function (v) {
      mode = v;
      pick.classList.toggle('hidden', v !== 'pick');
      upd();
    });
    upd();
    return {
      el: h('div', { class: 'field later-field' }, [h('span', { class: 'lbl', text: '🔕 מתי לשלוח לו התראה?' }), chips, pick, summary]),
      value: function () {
        var d = when();
        if (!d) { toast('צריך לבחור יום להתראה'); return null; }
        if (d.getTime() < Date.now() + 60000) { toast('הזמן שנבחר להתראה כבר עבר'); return null; }
        return d.toISOString();
      }
    };
  }

  /** שדה חזרה: כל יום / שבוע / חודש / חודש עברי / שנה / שנה עברית. */
  function repeatField() {
    var now = new Date(), hp = hebParts(now);
    var st = { t: '', fri: false, days: [now.getDay() === 6 ? 0 : now.getDay()], d: now.getDate(), m: now.getMonth() + 1, hd: hp.d, hm: hp.m };
    var wrap = h('div', { class: 'field' });
    var params = h('div', { class: 'repeat-params' });
    var desc = h('p', { class: 'small' });
    function rule() {
      switch (st.t) {
        case 'daily': return { t: 'daily', fri: st.fri };
        case 'weekly': return { t: 'weekly', days: st.days.slice().sort() };
        case 'monthly': return { t: 'monthly', d: +st.d };
        case 'hmonthly': return { t: 'hmonthly', d: +st.hd };
        case 'yearly': return { t: 'yearly', m: +st.m, d: +st.d };
        case 'hyearly': return { t: 'hyearly', m: st.hm, d: +st.hd };
      }
      return null;
    }
    function upd() {
      var r = rule();
      desc.textContent = r ? '🔁 ' + ruleText(r) + '. כל הופעה נוצרת בבוקר של היום שלה' + (r.t === 'daily' ? ' (בשבת ובחג אין).' : '. בשבת – ביום חמישי שלפני; בחג – ביום שלפניו.') : '';
    }
    function buildParams() {
      params.textContent = '';
      if (st.t === 'daily') params.appendChild(optChips([['fri', 'כולל יום שישי']], st.fri ? ['fri'] : [], function (v, on) { st.fri = on; upd(); }, true));
      if (st.t === 'weekly') params.appendChild(optChips(DAY_LETTERS.map(function (l, i) { return [i, l]; }), st.days, function (v, on) {
        st.days = st.days.filter(function (x) { return x !== v; });
        if (on) st.days.push(v);
        if (!st.days.length) { st.days = [v]; params.querySelector('[data-v="' + v + '"]').classList.add('on'); }
        upd();
      }, true));
      if (st.t === 'monthly' || st.t === 'yearly') {
        var ds = selectOf(range(1, 31).map(function (i) { return [i, String(i)]; }), st.d, 'יום בחודש');
        ds.addEventListener('change', function () { st.d = +ds.value; upd(); });
        var row = h('div', { class: 'two' }, ds);
        if (st.t === 'yearly') {
          var ms = selectOf(MONTHS.map(function (n, i) { return [i + 1, n]; }), st.m, 'חודש');
          ms.addEventListener('change', function () { st.m = +ms.value; upd(); });
          row.appendChild(ms);
        }
        params.appendChild(row);
      }
      if (st.t === 'hmonthly' || st.t === 'hyearly') {
        var hd = selectOf(range(1, 30).map(function (i) { return [i, gim(i)]; }), st.hd, 'יום בחודש העברי');
        hd.addEventListener('change', function () { st.hd = +hd.value; upd(); });
        var row2 = h('div', { class: 'two' }, hd);
        if (st.t === 'hyearly') {
          var hm = selectOf(HEB_MONTHS, st.hm, 'חודש עברי');
          hm.addEventListener('change', function () { st.hm = hm.value; upd(); });
          row2.appendChild(hm);
        }
        params.appendChild(row2);
      }
      upd();
    }
    wrap.appendChild(h('span', { class: 'lbl', text: '🔁 חוזרת' }));
    wrap.appendChild(optChips([['daily', 'כל יום'], ['weekly', 'כל שבוע'], ['monthly', 'כל חודש'], ['hmonthly', 'חודש עברי'], ['yearly', 'כל שנה'], ['hyearly', 'שנה עברית']], st.t, function (v) {
      st.t = v; buildParams();
    }));
    wrap.appendChild(params);
    wrap.appendChild(desc);
    return { el: wrap, rule: rule, pick: function (t) { var b = wrap.querySelector('.chips [data-v="' + t + '"]'); if (b) b.click(); } };
  }

  /** טקסט שהודבק (למשל מוואטסאפ): שורה ראשונה = שם המשימה, השאר = הערה. */
  function parsePasted(text) {
    var lines = String(text || '').split(/\r?\n/).map(function (l) {
      return l.replace(/^‏?\[?\d{1,2}[./]\d{1,2}[./]\d{2,4},? \d{1,2}:\d{2}(:\d{2})?\]? ?(-\s)?[^:]{1,40}: /, '').trim();
    });
    while (lines.length && !lines[0]) lines.shift();
    return { title: (lines.shift() || '').slice(0, 200), note: lines.join('\n').trim().slice(0, 2000) };
  }

  /** חלון משימה חדשה / עריכה. preset: {title, note, files, source} (מהדבקה או משיתוף). */
  function editSheet(id, preset) {
    return function (el) {
      var t = id ? task(id) : null;
      if (id && !t) { sheetHead(el, 'המשימה לא נמצאה'); return; }
      preset = preset || {};
      // צעד במשימה מורכבת: נפתח מתוך המשימה הראשית ("➕ צעד עם פרטים")
      var parent = preset.parentId ? task(preset.parentId) : (t && t.parentId ? task(t.parentId) : null);
      var isStep = !!(preset.parentId || (t && t.parentId));
      var st = { priority: t ? t.priority : 'normal', dueDate: t ? (t.dueDate || '') : '', files: (preset.files || []).slice(), source: preset.source || '' };
      st.contacts = ((t ? t.contacts : preset.contacts) || []).slice(0, MAX_CONTACTS).map(function (c) { return { name: c.name || '', phone: c.phone || '' }; });
      sheetHead(el, t ? 'עריכת משימה' : isStep ? 'צעד חדש' : 'משימה חדשה');
      if (parent) el.appendChild(h('div', { class: 'info part-of' }, [h('span', { class: 'k', text: '📦 חלק מ: ' }), parent.title]));

      // שם המשימה: תיבה שגדלה עם הטקסט (Enter = שמירה). הדבקה של כמה שורות: הראשונה לשם, השאר להערה.
      var title = h('textarea', { class: 'title-input', rows: '1', maxlength: '200', placeholder: 'מה צריך לעשות?', enterkeyhint: 'done', 'aria-label': 'מה צריך לעשות' });
      title.value = t ? t.title : (preset.title || '');
      title.addEventListener('keydown', function (e) { if (e.key === 'Enter' && !e.isComposing) { e.preventDefault(); save(); } });
      title.addEventListener('input', function () {
        title.classList.remove('err');
        if (/[\r\n]/.test(title.value)) title.value = title.value.replace(/\s*[\r\n]+\s*/g, ' ');
        grow(title, 168);
      });
      title.addEventListener('paste', function (e) {
        var txt = e.clipboardData && e.clipboardData.getData('text');
        if (!txt || !/\n/.test(txt.trim())) return;
        e.preventDefault();
        fillPasted(txt);
      });
      el.appendChild(h('div', { class: 'field' }, title));
      if (!t) {
        el.appendChild(h('button', { class: 'link-btn paste-btn', type: 'button', text: '📋 הדבקה מוואטסאפ', onclick: function () {
          if (!navigator.clipboard || !navigator.clipboard.readText) { toast('לוחצים לחיצה ארוכה בתיבה ובוחרים "הדבק".'); title.focus(); return; }
          navigator.clipboard.readText().then(function (txt) {
            if (!txt) { toast('הזיכרון ריק. קודם מעתיקים הודעה בוואטסאפ.'); return; }
            fillPasted(txt);
          }, function () { toast('לוחצים לחיצה ארוכה בתיבה ובוחרים "הדבק".'); title.focus(); });
        } }));
      }

      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'דחיפות' }),
        optChips([['high', '🔴 דחוף'], ['normal', '🟡 רגיל'], ['low', '⚪ לא דחוף']], st.priority, function (v) { st.priority = v; })]));

      var sel = h('select', { 'aria-label': 'למי' });
      sel.appendChild(h('option', { value: S.me.id, text: 'לעצמי' }));
      V.users.filter(function (u) { return u.active && u.id !== S.me.id && !sbOnly(); }).sort(byName).forEach(function (u) { // "שבושים בלבד": רק לעצמי
        sel.appendChild(h('option', { value: u.id, text: u.name }));
      });
      var assignee = t ? t.assigneeId : (preset.assigneeId && user(preset.assigneeId) ? preset.assigneeId : parent && user(parent.assigneeId) ? parent.assigneeId : S.me.id);
      if (!Array.prototype.some.call(sel.options, function (o) { return o.value === assignee; })) sel.appendChild(h('option', { value: assignee, text: uname(assignee) }));
      sel.value = assignee;
      Array.prototype.forEach.call(sel.options, function (o) { if ((user(o.value) || {}).noApp) o.textContent = '🔧 ' + o.textContent; });
      var MULTI = '__multi';
      var multiBox = null, multiIds = [];
      if (!t && isMgr() && !isStep) { // שליחה לכמה עובדים: כל אחד מקבל עותק משלו
        sel.appendChild(h('option', { value: MULTI, text: '👥 לכולם / לכמה עובדים…' }));
        var others = V.users.filter(function (u) { return u.active && u.id !== S.me.id; }).sort(byName);
        multiIds = others.map(function (u) { return u.id; });
        var boxes = others.map(function (u) {
          var cb = h('input', { type: 'checkbox', id: 'mu-' + u.id, 'data-uid': u.id });
          cb.checked = true;
          cb.addEventListener('change', function () { multiIds = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.getAttribute('data-uid'); }); syncHint(); });
          return cb;
        });
        var setAll = function (on) { boxes.forEach(function (b) { b.checked = on; }); multiIds = on ? others.map(function (u) { return u.id; }) : []; syncHint(); };
        multiBox = h('div', { class: 'multi-box hidden' }, [
          h('div', { class: 'multi-acts' }, [h('button', { class: 'link-btn', type: 'button', text: 'סימון כולם', onclick: function () { setAll(true); } }),
            h('button', { class: 'link-btn', type: 'button', text: 'ניקוי', onclick: function () { setAll(false); } })]),
          h('div', { class: 'multi-list' }, others.map(function (u, i) { return h('label', { class: 'check-row', 'for': 'mu-' + u.id }, [boxes[i], h('span', { text: (u.noApp ? '🔧 ' : '') + u.name })]); }))
        ]);
      }
      var isMulti = function () { return sel.value === MULTI; };
      // 🔒 משימה אישית: רק כשאני רושם לעצמי. אף אחד אחר לא רואה אותה באפליקציה, גם לא מנהל.
      var canPersonal = function () { return !isStep && sel.value === S.me.id && (!t || (t.assigneeId === S.me.id && t.createdById === S.me.id)); };
      st.personal = !!(t && t.personal);
      var persBtn = h('button', { class: 'opt pers-btn' + (st.personal ? ' on' : ''), type: 'button', text: '🔒 אישי' });
      var persHint = h('p', { class: 'small pers-hint' + (st.personal ? '' : ' hidden'), text: 'משימה אישית: רק את/ה רואה אותה. היא לא מופיעה לאף אחד אחר באפליקציה, גם לא למנהל.' });
      persBtn.addEventListener('click', function () {
        st.personal = !st.personal;
        persBtn.classList.toggle('on', st.personal);
        persHint.classList.toggle('hidden', !st.personal);
        sel.disabled = st.personal; // משימה אישית נשארת אצלי
      });
      var persRow = h('div', { class: 'extras' + (canPersonal() ? '' : ' hidden') }, persBtn);
      sel.disabled = st.personal;
      // "התראה אליו מאוחר יותר" (רק כשנותנים למישהו אחר): המשימה מופיעה אצלו מיד, וההתראה לטלפון בזמן שנבחר
      var later = null; // נבנה רק בלחיצה, כדי שלא יהיו בחלון שתי בחירות שעה מוסתרות
      var laterOn = false;
      var laterBox = h('div', { class: 'hidden' });
      var laterBtn = h('button', { class: 'opt later-btn', type: 'button', text: '🔕 התראה אליו מאוחר יותר' });
      laterBtn.addEventListener('click', function () {
        if (!later) { later = laterField(laterTo()); laterBox.appendChild(later.el); }
        laterOn = !laterOn;
        laterBtn.classList.toggle('on', laterOn);
        syncLater();
      });
      var laterRow = h('div', { class: 'extras hidden' }, laterBtn);
      function laterTo() { if (isMulti()) return 'אליהם'; var u = user(sel.value) || {}; return u.noApp ? 'ל' + uname(u.supervisorId) + ' (האחראי/ת)' : 'אליו'; }
      function laterAllowed() {
        var u = user(sel.value) || {};
        if (u.noApp && (!u.supervisorId || u.supervisorId === S.me.id)) return false; // האחראי עצמו נותן: ממילא אין התראה
        return sel.value !== S.me.id && (!t || sel.value !== t.assigneeId) && !(repBox && !repBox.classList.contains('hidden'));
      }
      function syncLater() {
        var ok = laterAllowed();
        laterRow.classList.toggle('hidden', !ok);
        laterBox.classList.toggle('hidden', !ok || !laterOn);
      }
      var hint = h('p', { class: 'small hint-assign hidden' });
      function syncHint() { // מה יקרה כשהמשימה תישלח
        var u = user(sel.value) || {};
        var show = sel.value !== S.me.id && (!t || sel.value !== t.assigneeId);
        if (multiBox) multiBox.classList.toggle('hidden', !isMulti());
        persRow.classList.toggle('hidden', !canPersonal());
        persHint.classList.toggle('hidden', !canPersonal() || !st.personal);
        if (isMulti()) {
          hint.textContent = '👥 ' + (multiIds.length === 1 ? 'עובד אחד יקבל' : multiIds.length + ' עובדים יקבלו') + ' כל אחד עותק משלו של המשימה, ויאשר ויסמן "בוצע" בנפרד.';
          hint.classList.remove('hidden');
          return;
        }
        hint.textContent = u.noApp
          ? '🔧 ל' + u.name + ' אין אפליקציה: המשימה תיכנס ישר לרשימה שלו' + (u.supervisorId && u.supervisorId !== S.me.id ? ', ו' + uname(u.supervisorId) + ' (האחראי/ת) יקבל/תקבל התראה.' : '.')
          : 'המשימה תגיע אליו/ה לאישור.';
        hint.classList.toggle('hidden', !show);
      }
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'למי' }), sel, multiBox, hint, persRow, persHint, laterRow]));
      el.appendChild(laterBox);
      // 🗂️ פרויקט (לא חובה): רק פרויקט שלי או ששותף איתי. צעד שייך לפרויקט של המשימה הראשית.
      var projSel = null, hideCb = null, hideRow = null;
      var canProj = !sbOnly() && !isStep && (!t || !t.projectId || !!proj(t.projectId)) && (myProjects().length > 0 || !!(t && t.projectId));
      if (canProj) {
        projSel = h('select', { 'aria-label': 'פרויקט', class: 'proj-sel' });
        projSel.appendChild(h('option', { value: '', text: 'בלי פרויקט' }));
        myProjects().forEach(function (p) { projSel.appendChild(h('option', { value: p.id, text: p.name })); });
        var curP = t ? (t.projectId || '') : (preset.projectId && proj(preset.projectId) ? preset.projectId : '');
        if (curP && !Array.prototype.some.call(projSel.options, function (o) { return o.value === curP; })) projSel.appendChild(h('option', { value: curP, text: projName(curP) }));
        projSel.value = curP;
        // "להציג ב'שלי'": רק כשהמשימה אצלי. מוסתרת = רק בדף הפרויקט, וביום התזכורת קופצת בכל זאת ל"להיום"
        hideCb = h('input', { type: 'checkbox', id: 'hide-mine' });
        hideCb.checked = t ? !t.hideMine : !(curP && (proj(curP) || {}).mineDefault === 'hide');
        hideRow = h('label', { class: 'check-row hide-row', 'for': 'hide-mine' }, [hideCb, h('span', { text: '👁 להציג ב"שלי" (אם לא – רק בדף הפרויקט; ביום התזכורת היא קופצת בכל זאת ל"להיום")' })]);
        var syncHide = function () { hideRow.classList.toggle('hidden', !projSel.value || sel.value !== S.me.id); };
        projSel.addEventListener('change', function () { if (!t) hideCb.checked = !((proj(projSel.value) || {}).mineDefault === 'hide'); syncHide(); });
        sel.addEventListener('change', syncHide);
        syncHide();
        el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: '🗂️ פרויקט' }), projSel, hideRow]));
      }
      function syncLaterBtn() { // לעובד בלי אפליקציה ההתראה הולכת לאחראי עליו
        var u = user(sel.value) || {};
        laterBtn.textContent = isMulti() ? '🔕 התראה אליהם מאוחר יותר' : u.noApp ? '🔕 התראה ל' + firstName(uname(u.supervisorId)) + ' מאוחר יותר' : '🔕 התראה אליו מאוחר יותר';
      }
      syncHint();
      syncLaterBtn();
      syncLater();
      sel.addEventListener('change', function () {
        syncHint();
        syncLaterBtn();
        if (later) { laterBox.textContent = ''; later = laterField(laterTo()); laterBox.appendChild(later.el); } // הטקסט לפי מי שנבחר
        syncLater();
      });

      // "למתי" = היום שבו רוצים לראות את המשימה ולטפל בה. משימה לתאריך עתידי מחכה ב"משימות עתידיות".
      var td = today(), tm = addDays(td, 1);
      var dueOpts = [['', 'בלי תאריך'], [td, 'היום'], [tm, 'מחר'], ['pick', '📅 תאריך…']];
      var preset2 = dueOpts.some(function (o) { return o[0] === st.dueDate; });
      var dateIn = h('input', { type: 'date', class: preset2 ? 'hidden' : '', value: preset2 ? '' : st.dueDate, min: td, 'aria-label': 'למתי' });
      dateIn.style.marginTop = '8px';
      var picked = preset2 ? st.dueDate : 'pick';
      var dueHint = h('p', { class: 'small' + (st.dueDate > td ? '' : ' hidden'), text: 'עד היום הזה המשימה מחכה למטה, ב"משימות עתידיות", ולא מעמיסה על הרשימה.' });
      var dueField = h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'למתי' }),
        optChips(dueOpts, picked, function (v) {
          picked = v;
          dateIn.classList.toggle('hidden', v !== 'pick');
          if (v === 'pick') { if (!dateIn.value) dateIn.value = addDays(td, 2); try { dateIn.showPicker(); } catch (e) { dateIn.focus(); } }
          dueHint.classList.toggle('hidden', !(v === 'pick' || v > td));
        }), dateIn, dueHint]);
      el.appendChild(dueField);

      // תוספות (נפתחות בלחיצה)
      var rem = remindField(t ? t.remindAt : '', st.dueDate);
      var remBox = h('div', { class: t && t.remindAt ? '' : 'hidden' }, rem.el);
      var rep = t || isStep ? null : repeatField();
      var repTime = timeSelect('', true);
      var repBox = rep ? h('div', { class: 'hidden' }, [rep.el, h('div', { class: 'field' }, [h('span', { class: 'lbl', text: '⏰ שעת תזכורת בכל הופעה (לא חובה)' }), repTime.el])]) : null;
      var note = h('textarea', { placeholder: 'פרטים נוספים (לא חובה)', maxlength: '2000', 'aria-label': 'הערה' });
      note.value = t ? (t.note || '') : (preset.note || '');
      note.addEventListener('input', function () { grow(note, noteMax()); });
      var noteBox = h('div', { class: 'field' + (note.value ? '' : ' hidden') }, [h('span', { class: 'lbl', text: 'הערה' }), note]);
      var filesList = h('div', { class: 'files' });
      var filesBoxEl = h('div', { class: 'field' + (st.files.length ? '' : ' hidden') }, [h('span', { class: 'lbl', text: 'קבצים' }), filesList]);
      function drawFiles() {
        filesList.textContent = '';
        st.files.forEach(function (a, i) {
          blobUrl[a.fid] = blobUrl[a.fid] || URL.createObjectURL(a.blob);
          var box = h('div', { class: 'file' + (a.kind === 'image' ? ' img' : '') });
          if (a.kind === 'image') box.appendChild(h('img', { class: 'thumb', src: blobUrl[a.fid], alt: 'תמונה' }));
          else if (a.kind === 'audio') box.appendChild(h('audio', { controls: true, src: blobUrl[a.fid] }));
          else box.appendChild(h('div', { class: 'fname', text: '📄 ' + a.name }));
          box.appendChild(h('button', { class: 'link-btn del-file', type: 'button', text: 'הסרה', onclick: function () { st.files.splice(i, 1); drawFiles(); } }));
          filesList.appendChild(box);
        });
        filesBoxEl.classList.toggle('hidden', !st.files.length);
      }
      drawFiles();
      function attach(a) { st.files.push(a); drawFiles(); }

      var extras = h('div', { class: 'extras' });
      var xbtn = function (text, box, onOpen) {
        var b = h('button', { class: 'opt', type: 'button', text: text });
        b.addEventListener('click', function () {
          var open = box.classList.toggle('hidden') === false;
          b.classList.toggle('on', open);
          if (open && onOpen) onOpen();
        });
        if (!box.classList.contains('hidden')) b.classList.add('on');
        extras.appendChild(b);
        return b;
      };
      xbtn('⏰ תזכורת', remBox, function () { rem.open(); });
      if (rep) xbtn('🔁 חוזרת', repBox, function () { if (!rep.rule()) rep.pick('weekly'); });
      xbtn('📝 הערה', noteBox, function () { grow(note, noteMax()); note.focus(); });
      var ctf = contactsField(st);
      var ctBtn = xbtn('👤 איש קשר', ctf.el, function () { ctf.focus(); });
      var pickBtns = pickers(attach, 'opt').filter(function (x) { extras.appendChild(x); return x.tagName === 'BUTTON'; });
      el.appendChild(extras);
      el.appendChild(remBox);
      if (repBox) el.appendChild(repBox);
      el.appendChild(noteBox);
      el.appendChild(ctf.el);
      el.appendChild(filesBoxEl);
      if (repBox) { // משימה חוזרת: בלי תאריך יעד, תזכורת וקבצים בודדים
        var syncRep = function () {
          var on = !repBox.classList.contains('hidden');
          dueField.classList.toggle('hidden', on);
          remBox.classList.toggle('hidden', on || !extras.firstChild.classList.contains('on'));
          extras.firstChild.classList.toggle('hidden', on);
          pickBtns.forEach(function (b) { b.classList.toggle('hidden', on); });
          ctBtn.classList.toggle('hidden', on);
          ctf.el.classList.toggle('hidden', on || !ctBtn.classList.contains('on'));
          syncLater();
        };
        extras.children[1].addEventListener('click', syncRep);
      }
      el.dropTarget = attach; // גרירת קבצים במחשב

      el.appendChild(h('div', { class: 'actions' }, h('button', { class: 'btn block', type: 'button', text: t ? 'שמירה' : 'הוספת המשימה', onclick: save })));

      function fillPasted(txt) {
        var p = parsePasted(txt);
        if (p.title) title.value = p.title;
        if (p.note) {
          note.value = note.value ? note.value + '\n' + p.note : p.note;
          noteBox.classList.remove('hidden');
          extras.children[rep ? 2 : 1].classList.add('on');
          grow(note, noteMax());
        }
        st.source = 'paste';
        grow(title, 168);
        title.classList.remove('err');
      }

      function save() {
        var v = title.value.trim();
        if (!v) { title.classList.add('err'); title.focus(); toast('צריך לכתוב מה צריך לעשות'); return; }
        var isRep = rep && !repBox.classList.contains('hidden') && rep.rule();
        if (!isRep && !ctf.flush()) return; // מה שהוקלד בשדות איש הקשר ולא נוסף
        var targets = isMulti() ? multiIds.slice() : [sel.value];
        if (!targets.length) { toast('צריך לבחור לפחות עובד אחד'); return; }
        var personal = st.personal && canPersonal();
        if (isRep) {
          targets.forEach(function (uid) {
            queue({ type: 'createSeries', series: { id: rid(), title: v, note: note.value.trim(), priority: st.priority, assigneeId: uid, rule: rep.rule(), remindTime: repTime.value(), personal: personal } });
          });
          closeSheet();
          toast('🔁 משימה חוזרת נשמרה: ' + ruleText(rep.rule()));
          return;
        }
        var remind = remBox.classList.contains('hidden') ? (t ? t.remindAt || '' : '') : rem.value();
        if (remind === null) return;
        var nAt = '';
        if (laterOn && laterAllowed()) { nAt = later.value(); if (nAt === null) return; }
        var due = picked === 'pick' ? (dateIn.value || '') : picked;
        var fields = { title: v, note: note.value.trim(), priority: st.priority, assigneeId: sel.value, dueDate: due, remindAt: remind };
        if (projSel) fields.projectId = projSel.value;
        var hideOn = !!(projSel && projSel.value && sel.value === S.me.id && !hideCb.checked);
        if (!t && isMulti()) { // עותק נפרד לכל עובד שנבחר
          targets.forEach(function (uid) {
            var mid = rid();
            var mk = Object.assign({ id: mid }, fields, { assigneeId: uid });
            if (nAt) mk.notifyAt = nAt;
            if (st.contacts.length) mk.contacts = st.contacts.slice();
            queue({ type: 'create', task: mk });
            st.files.forEach(function (a) { queueUpload(mid, Object.assign({}, a, { fid: rid() })); });
          });
          closeSheet();
          toast('המשימה נשלחה ל' + (targets.length === 1 ? uname(targets[0]) : '-' + targets.length + ' עובדים') + ' ✓' + (nAt ? ' ההתראה תגיע ' + whenLabel(nAt) : ''));
          return;
        }
        if (!t) {
          var nid = rid();
          var tk = Object.assign({ id: nid }, fields);
          if (st.source) tk.source = st.source;
          if (nAt) tk.notifyAt = nAt;
          if (personal) tk.personal = true;
          if (st.contacts.length) tk.contacts = st.contacts.slice();
          if (!tk.projectId) delete tk.projectId;
          if (tk.projectId && fields.assigneeId === S.me.id) tk.hideMine = hideOn;
          if (parent) { tk.parentId = parent.id; tk.stepRank = nextStepRank(parent.id); }
          queue({ type: 'create', task: tk });
          st.files.forEach(function (a) { queueUpload(nid, a); });
          var other = fields.assigneeId !== S.me.id;
          var u = user(fields.assigneeId) || {};
          if (parent && !(other && !u.noApp && !u.hasPush)) { closeSheet(); toast(other ? 'הצעד נשלח ל' + u.name + ' ✓' : 'הצעד נוסף ✓'); return; }
          if (other && u.noApp) { // עובד בלי אפליקציה: נכנסת ישר לרשימה שלו
            closeSheet();
            toast('המשימה נוספה לרשימה של ' + u.name + ' ✓' + (nAt ? ' ההתראה ל' + uname(u.supervisorId) + ' תגיע ' + whenLabel(nAt) : ''));
            return;
          }
          if (other && nAt) { // לא להפריע לו עכשיו: בלי הצעת וואטסאפ
            closeSheet();
            toast('המשימה נשלחה ל' + u.name + ' ✓ ההתראה תגיע אליו ' + whenLabel(nAt) + (u.hasPush ? '' : '. שימו לב: אצלו ההתראות לא מופעלות.'));
            return;
          }
          if (other && !u.hasPush) {
            replaceSheet(waSheet(fields.assigneeId, 'שלום ' + u.name + ', נתתי לך משימה באפליקציה:\n"' + v + '"\n' + APP_URL + '#t=' + nid, 'המשימה נשלחה ל' + u.name + ' ✓'));
            return;
          }
          closeSheet();
          var fut = isFuture({ dueDate: due, remindAt: remind });
          if (personal && !fut) { toast('🔒 משימה אישית נוספה ✓ רק את/ה רואה אותה.'); return; }
          toast(other ? 'המשימה נשלחה ל' + uname(fields.assigneeId) + ' לאישור ✓'
            : fut ? 'המשימה נוספה ✓ היא מחכה ב"משימות עתידיות" עד ' + dueLabel(taskDay({ dueDate: due, remindAt: remind })).text.replace(/^ל-?/, '') : 'המשימה נוספה ✓');
        } else {
          var ch = {};
          Object.keys(fields).forEach(function (k) { if ((t[k] || '') !== fields[k]) ch[k] = fields[k]; });
          if (ch.assigneeId && nAt) ch.notifyAt = nAt;
          if (canPersonal() && !!t.personal !== st.personal) ch.personal = st.personal;
          if (JSON.stringify(t.contacts || []) !== JSON.stringify(st.contacts)) ch.contacts = st.contacts.slice();
          if (projSel && fields.projectId && sel.value === S.me.id && hideOn !== !!t.hideMine) ch.hideMine = hideOn;
          if (Object.keys(ch).length) queue({ type: 'update', id: t.id, fields: ch });
          st.files.forEach(function (a) { queueUpload(t.id, a); });
          closeSheet();
          toast(ch.notifyAt ? 'נשמר ✓ ההתראה תגיע ל' + uname(ch.assigneeId) + ' ' + whenLabel(nAt) : 'נשמר ✓');
        }
      }
      setTimeout(function () { grow(title, 168); grow(note, noteMax()); }, 0);
      grow(title, 168);
      return t ? null : title;
    };
  }

  // ---------------------------------------------------------------- משימות חוזרות (רשימה)
  function seriesListSheet() {
    return live(function (el) {
      sheetHead(el, '🔁 משימות חוזרות');
      var me = S.me.id;
      var list = V.series.filter(function (s) { return isMgr() || s.assigneeId === me || s.createdById === me; });
      if (!list.length) { el.appendChild(h('p', { text: 'אין משימות חוזרות פעילות. כדי ליצור: + ← "🔁 חוזרת".' })); return; }
      list.forEach(function (s) {
        var row = h('div', { class: 'box' }, [
          h('h3', { text: s.title }),
          h('p', { text: ruleText(s.rule) + (s.remindTime ? ' · ⏰ ' + s.remindTime : '') }),
          h('p', { class: 'small', text: 'אחראי: ' + (s.assigneeId === me ? 'אני' : uname(s.assigneeId)) + (s.createdById !== me ? ' · מאת ' + uname(s.createdById) : '') + (s.accepted ? '' : ' · ממתינה לאישור') })
        ]);
        if (isMgr() || s.createdById === me) {
          row.appendChild(h('button', { class: 'danger-link', type: 'button', text: 'עצירת החזרה', onclick: function () {
            if (!window.confirm('לעצור את החזרה של "' + s.title + '"?')) return;
            queue({ type: 'stopSeries', id: s.id });
            toast('החזרה נעצרה');
          } }));
        }
        el.appendChild(row);
      });
    });
  }

  // ---------------------------------------------------------------- עובד (מנהל)
  function userSheet(uid) {
    return live(function (el) {
      var u = user(uid);
      if (!u) { sheetHead(el, 'העובד לא נמצא'); return; }
      var self = u.id === S.me.id;
      // למעלה רק השם, אחריו המשימות. פרטים, פעולות והעברת משימות – בסוף הדף (בקשת דוד).
      sheetHead(el, u.name + (self ? ' (אני)' : ''));
      var c = counts(u.id);
      el.appendChild(h('div', { class: 'sec' }, [h('span', { text: 'משימות פתוחות (' + c.open.length + ')' })]));
      if (!c.open.length) el.appendChild(h('p', { class: 'small', text: 'אין משימות פתוחות.' }));
      else {
        var ul = h('ul', { class: 'list sub-list' });
        c.open.sort(autoCmp).forEach(function (t) { ul.appendChild(card(t, 'team', false)); });
        el.appendChild(ul);
      }
      var done = doneOn(today(), u.id);
      if (done.length) {
        el.appendChild(h('div', { class: 'sec' }, [h('span', { text: 'בוצעו היום (' + done.length + ')' })]));
        var ul2 = h('ul', { class: 'list sub-list' });
        done.forEach(function (t) { ul2.appendChild(card(t, 'team', false)); });
        el.appendChild(ul2);
      }

      var det = h('div', { class: 'box user-details' });
      det.appendChild(h('h3', { text: 'פרטים ופעולות' }));
      det.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'טלפון: ' }), h('span', { class: 'ltr', text: prettyPhone(u.phone) || 'לא נשמר' })]));
      if (u.noApp) {
        det.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: '📵 ' }), 'בלי אפליקציה – המשימות שלו מודפסות']));
        det.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'אחראי/ת: ' }), u.supervisorId ? uname(u.supervisorId) : 'עוד לא נקבע']));
      } else {
        det.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'תפקיד: ' }), u.role === 'manager' ? 'מנהל (רואה את כל המשימות)' : 'עובד']));
        if (u.supervisorId) det.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'אחראי/ת ישיר/ה: ' }), uname(u.supervisorId) + ' (רואה את משימות העבודה)']));
        det.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'התראות: ' }), u.hasPush ? 'פעילות' : 'עוד לא הופעלו']));
      }
      var st = userStatus(u);
      if (st) det.appendChild(h('div', { class: 'msg bad', text: st }));
      el.appendChild(det);

      var acts = h('div', { class: 'actions' });
      if (u.active && u.noApp) {
        acts.appendChild(h('button', { class: 'btn', type: 'button', text: '🔧 המסך של ' + firstName(u.name), onclick: function () {
          closeAll(); S.tab = 'w:' + u.id; sset('tab', S.tab); render(); window.scrollTo(0, 0);
        } }));
      } else if (u.active) {
        acts.appendChild(h('button', { class: 'btn', type: 'button', text: 'קוד הזמנה חדש', onclick: function (e) { newInvite(u.id, e.currentTarget); } }));
      }
      if (u.active) acts.appendChild(h('button', { class: 'btn secondary', type: 'button', text: '✎ עריכת פרטים', onclick: function () { openSheet(editUserSheet(u.id)); } }));
      if (!self) {
        acts.appendChild(h('button', {
          class: 'btn ' + (u.active ? 'danger' : 'secondary'), type: 'button', text: u.active ? 'השבתת העובד' : 'הפעלה מחדש',
          onclick: function (e) { toggleActive(u, e.currentTarget); }
        }));
      }
      det.appendChild(acts);
      if (!u.noApp) det.appendChild(h('p', { class: 'small', text: '"קוד הזמנה חדש" משמש לכניסה ראשונה, לטלפון חדש, או כשהכניסה ננעלה.' }));

      var openAll = V.tasks.filter(function (t) { return t.assigneeId === u.id && isActive(t); });
      if (openAll.length && !self) {
        var to = h('select', { 'aria-label': 'למי להעביר' });
        V.users.filter(function (x) { return x.active && x.id !== u.id; }).sort(byName).forEach(function (x) { to.appendChild(h('option', { value: x.id, text: x.id === S.me.id ? 'אליי' : x.name })); });
        var tb = h('button', { class: 'btn secondary', type: 'button', text: 'העברה', onclick: function () {
          if (!window.confirm('להעביר את כל ' + openAll.length + ' המשימות הפתוחות של ' + u.name + ' ל' + uname(to.value) + '?')) return;
          busy(tb, true, 'מעביר…');
          api('transferTasks', { fromId: u.id, toId: to.value }).then(function (r) {
            busy(tb, false);
            if (!r.ok) { if (r.error === 'auth') lostLogin(); else toast(errText(r)); return; }
            takeSnapshot(r);
            toast('הועברו ' + r.moved + ' משימות ✓');
          });
        } });
        el.appendChild(h('div', { class: 'box' }, [h('h3', { text: 'העברת כל המשימות הפתוחות (' + openAll.length + ')' }),
          h('p', { class: 'small', text: 'למשל כשעובד עוזב. המשימות יגיעו לאישור של מי שמקבל אותן.' }), h('div', { class: 'two' }, [to, tb])]));
      }
    });
  }

  // ---------------------------------------------------------------- אנשי קשר במשימה
  var MAX_CONTACTS = 5;
  /** מספר בפורמט בינלאומי (ספרות בלבד, למשל 972501234567), או '' כשאי אפשר לדעת. */
  function intlPhone(p) {
    var s = String(p || '').replace(/[^\d+]/g, '');
    if (/^\+/.test(s)) s = s.slice(1);
    else if (/^00/.test(s)) s = s.slice(2);
    else if (/^0\d{8,9}$/.test(s)) s = '972' + s.slice(1);
    else if (!/^972\d{8,9}$/.test(s)) return '';
    return /^\d{10,15}$/.test(s) ? s : '';
  }
  /** וואטסאפ: נייד ישראלי (05X), מספר 07X, או מספר מחו"ל. לא לטלפון קווי. */
  function waNumber(p) {
    var s = intlPhone(p);
    return s && (!/^972/.test(s) || /^972[57]/.test(s)) ? s : '';
  }
  function telHref(p) { return 'tel:' + String(p || '').replace(/[^\d+*#]/g, ''); }
  /** "איש קשר: דני 050-1234567" (להדפסה) או "דני 050..." (לחיפוש). */
  function contactsText(list, bare) {
    if (!list || !list.length) return '';
    var s = list.map(function (c) { return (c.name ? c.name + ' ' : '') + c.phone; }).join(' · ');
    return bare ? s + ' ' + list.map(function (c) { return String(c.phone).replace(/\D/g, ''); }).join(' ') : (list.length === 1 ? 'איש קשר: ' : 'אנשי קשר: ') + s;
  }
  function ltrText(s) { return h('bdi', { dir: 'ltr', text: s }); }
  /** בפרטי המשימה: שם, טלפון, וכפתורי חיוג ווואטסאפ. */
  function contactsView(list) {
    var box = h('div', { class: 'contacts' }, h('div', { class: 'lbl', text: list.length === 1 ? '👤 איש קשר' : '👤 אנשי קשר' }));
    list.forEach(function (c) {
      var wa = waNumber(c.phone);
      box.appendChild(h('div', { class: 'ct-row' }, [
        h('div', { class: 'ct-who' }, [c.name || c.role ? h('div', { class: 'ct-name', text: (c.name || '') + (c.role ? (c.name ? ' · ' : '') + c.role : '') }) : null, h('div', { class: 'ct-phone' }, ltrText(c.phone))]),
        h('div', { class: 'ct-acts' }, [
          h('a', { class: 'btn secondary ct-btn', href: telHref(c.phone), text: '📞 חיוג' }),
          wa ? h('a', { class: 'btn secondary ct-btn', href: 'https://wa.me/' + wa, target: '_blank', rel: 'noopener', text: '💬 וואטסאפ' }) : null
        ])
      ]));
    });
    return box;
  }
  /** איש קשר מכרטיס vCard (קובץ ‎.vcf ששותף מאנשי הקשר או מוואטסאפ). */
  function qpDecode(s) {
    var bytes = [];
    for (var i = 0; i < s.length; i++) {
      if (s.charAt(i) === '=' && /^[0-9A-F]{2}$/i.test(s.substr(i + 1, 2))) { bytes.push(parseInt(s.substr(i + 1, 2), 16)); i += 2; } else bytes.push(s.charCodeAt(i) & 255);
    }
    try { return new TextDecoder('utf-8').decode(new Uint8Array(bytes)); } catch (e) { return s; }
  }
  function parseVcard(txt) {
    var raw = String(txt || '').replace(/\r\n?/g, '\n').split('\n'), lines = [], out = [], cur = null;
    for (var i = 0; i < raw.length; i++) {
      var l = raw[i];
      if (/^[ \t]/.test(l) && lines.length) { lines[lines.length - 1] += l.slice(1); continue; }
      while (/QUOTED-PRINTABLE/i.test(l) && /=$/.test(l) && i + 1 < raw.length) l = l.slice(0, -1) + raw[++i];
      lines.push(l);
    }
    var unesc = function (v) { return v.replace(/\\n/gi, ' ').replace(/\\([,;\\])/g, '$1').trim(); };
    lines.forEach(function (l) {
      if (/^BEGIN:VCARD/i.test(l)) { cur = { fn: '', n: '', tels: [] }; return; }
      if (/^END:VCARD/i.test(l)) {
        if (cur && cur.tels.length) {
          var tel = (cur.tels.filter(function (x) { return x.cell; })[0] || cur.tels[0]).v;
          out.push({ name: (cur.fn || cur.n).slice(0, 60), phone: tel.slice(0, 20) });
        }
        cur = null; return;
      }
      if (!cur) return;
      var m = /^(?:[\w-]+\.)?([A-Za-z-]+)((?:;[^:]*)?):(.*)$/.exec(l);
      if (!m) return;
      var key = m[1].toUpperCase(), params = m[2].toUpperCase(), v = m[3];
      if (/QUOTED-PRINTABLE/.test(params)) v = qpDecode(v);
      if (key === 'FN') cur.fn = unesc(v);
      else if (key === 'N') cur.n = v.split(';').slice(0, 2).reverse().map(unesc).join(' ').trim();
      else if (key === 'TEL') { var tv = v.replace(/^tel:/i, '').trim(); if (tv) cur.tels.push({ v: tv, cell: /CELL|MOBILE|WAID|IPHONE/.test(params) }); }
    });
    return out;
  }
  function isVcf(f) { return /vcard|x-vcard|directory/i.test(f.type || '') || /\.vcf$/i.test(f.name || ''); }
  /** אנשי קשר בחלון המשימה: רשימה, הוספה ידנית, ובאנדרואיד גם בחירה מאנשי הקשר בטלפון. */
  function contactsField(st) {
    var list = h('div', { class: 'ct-list' });
    var nameIn = h('input', { type: 'text', maxlength: '60', placeholder: 'שם', 'aria-label': 'שם איש הקשר', autocomplete: 'off' });
    var phoneIn = h('input', { type: 'tel', class: 'ltr', maxlength: '20', placeholder: 'טלפון', 'aria-label': 'טלפון של איש הקשר', inputmode: 'tel', autocomplete: 'off' });
    var addRow = h('div', { class: 'ct-add' }, [nameIn, phoneIn, h('button', { class: 'opt', type: 'button', text: '+ הוספה', onclick: function () { addTyped(true); } })]);
    var canPick = !!(navigator.contacts && navigator.contacts.select);
    var pickBtn = canPick ? h('button', { class: 'opt ct-pick', type: 'button', text: '📇 בחירה מאנשי הקשר בטלפון', onclick: function () {
      navigator.contacts.select(['name', 'tel'], { multiple: true }).then(function (res) {
        var n = 0;
        (res || []).forEach(function (c) {
          var tels = (c.tel || []).filter(Boolean);
          var tel = tels.filter(function (x) { return /^9725/.test(intlPhone(x)); })[0] || tels[0];
          if (tel && add((c.name || []).filter(Boolean)[0] || '', tel)) n++;
        });
        if (res && res.length && !n) toast('לאיש הקשר שנבחר אין מספר טלפון');
      }).catch(function () { /* המשתמש ביטל */ });
    } }) : null;
    var box = h('div', { class: 'field' + (st.contacts.length ? '' : ' hidden') }, [h('span', { class: 'lbl', text: 'אנשי קשר (עד ' + MAX_CONTACTS + ')' }), list, pickBtn, addRow]);
    function draw() {
      list.textContent = '';
      st.contacts.forEach(function (c, i) {
        list.appendChild(h('div', { class: 'ct-item' }, [
          h('span', { class: 'ct-who' }, [c.name ? h('b', { text: c.name + ' ' }) : null, ltrText(c.phone)]),
          h('button', { class: 'link-btn del-ct', type: 'button', text: 'הסרה', onclick: function () { st.contacts.splice(i, 1); draw(); } })
        ]));
      });
      var full = st.contacts.length >= MAX_CONTACTS;
      addRow.classList.toggle('hidden', full);
      if (pickBtn) pickBtn.classList.toggle('hidden', full);
    }
    function add(name, phone) {
      phone = String(phone || '').replace(/[^\d+\-\s()*#]/g, '').trim().slice(0, 20);
      if (phone.replace(/\D/g, '').length < 3) return false;
      var dg = phone.replace(/\D/g, '');
      if (st.contacts.some(function (c) { return String(c.phone).replace(/\D/g, '') === dg; })) return false;
      if (st.contacts.length >= MAX_CONTACTS) { toast('אפשר לצרף עד ' + MAX_CONTACTS + ' אנשי קשר'); return false; }
      st.contacts.push({ name: String(name || '').trim().slice(0, 60), phone: phone });
      draw();
      return true;
    }
    /** מה שהוקלד בשדות. false = יש בעיה (ולא שומרים). */
    function addTyped(fromBtn) {
      var nm = nameIn.value.trim(), ph = phoneIn.value.trim();
      if (!nm && !ph) { if (fromBtn) nameIn.focus(); return true; }
      if (ph.replace(/\D/g, '').length < 3) { phoneIn.classList.add('err'); phoneIn.focus(); toast('צריך מספר טלפון לאיש הקשר'); return false; }
      phoneIn.classList.remove('err');
      add(nm, ph);
      nameIn.value = ''; phoneIn.value = '';
      if (fromBtn) nameIn.focus();
      return true;
    }
    phoneIn.addEventListener('input', function () { phoneIn.classList.remove('err'); });
    phoneIn.addEventListener('keydown', function (e) { if (e.key === 'Enter') { e.preventDefault(); addTyped(true); } });
    draw();
    return { el: box, flush: function () { return box.classList.contains('hidden') || addTyped(false); }, focus: function () { if (!st.contacts.length && !canPick) nameIn.focus(); } };
  }

  function prettyPhone(p) {
    if (!p) return '';
    var d = '0' + String(p).replace(/^972/, '');
    return d.length === 10 ? d.slice(0, 3) + '-' + d.slice(3) : d;
  }

  function busy(btn, on, text) {
    if (!btn) return;
    if (on) { btn.dataset.text = btn.textContent; btn.textContent = text || 'רגע…'; btn.disabled = true; }
    else { btn.textContent = btn.dataset.text || btn.textContent; btn.disabled = false; }
  }

  function newInvite(uid, btn) {
    busy(btn, true);
    api('newInvite', { id: uid }).then(function (r) {
      busy(btn, false);
      if (!r.ok) { if (r.error === 'auth') lostLogin(); else toast(errText(r)); return; }
      takeSnapshot(r);
      openSheet(inviteSheet(r.userId, r.inviteCode));
    });
  }

  function toggleActive(u, btn) {
    var q = u.active
      ? 'להשבית את ' + u.name + '?\nהכניסה שלו תבוטל מיד בכל המכשירים. המשימות שלו יישארו (אפשר להעביר אותן לעובד אחר).'
      : 'להפעיל מחדש את ' + u.name + '?\nאחר כך צריך לשלוח לו קוד הזמנה חדש.';
    if (!window.confirm(q)) return;
    busy(btn, true);
    api('updateUser', { id: u.id, active: !u.active }).then(function (r) {
      busy(btn, false);
      if (!r.ok) { if (r.error === 'auth') lostLogin(); else toast(errText(r)); return; }
      takeSnapshot(r);
      toast(u.active ? u.name + ' הושבת' : u.name + ' הופעל מחדש');
    });
  }

  function inviteMessage(u, code) {
    return 'שלום ' + u.name + ',\nהוזמנת לאפליקציית המשימות של הצוות.\n\n' +
      '1. פותחים את הקישור: ' + APP_URL + '\n' +
      '2. מתקינים למסך הבית:\n' +
      '   • אייפון: בספארי, כפתור השיתוף ← "הוסף למסך הבית".\n' +
      '   • אנדרואיד: בכרום, ⋮ ← "התקנת אפליקציה" (או "הוספה למסך הבית").\n' +
      '3. פותחים את האפליקציה מהאייקון ומקלידים את קוד ההזמנה: ' + code + '\n' +
      '4. באפליקציה לוחצים "הפעלת התראות", כדי לדעת על משימות חדשות.\n\n' +
      'הקוד בתוקף 48 שעות.';
  }

  function inviteSheet(uid, code) {
    return function (el) {
      var u = user(uid) || { name: '', phone: '' };
      sheetHead(el, 'קוד הזמנה ל' + u.name);
      el.appendChild(h('div', { class: 'code-big', text: code.slice(0, 3) + ' ' + code.slice(3) }));
      el.appendChild(h('p', { class: 'center small', text: 'הקוד בתוקף 48 שעות ולשימוש אחד.' }));
      var msg = inviteMessage(u, code);
      el.appendChild(h('div', { class: 'pre', text: msg }));
      var wa = 'https://wa.me/' + (u.phone || '') + '?text=' + encodeURIComponent(msg);
      el.appendChild(h('div', { class: 'actions' }, [
        h('a', { class: 'btn', href: wa, target: '_blank', rel: 'noopener', text: 'שליחה בוואטסאפ', id: 'inviteWa' }),
        h('button', { class: 'btn secondary', type: 'button', text: 'העתקת ההודעה', onclick: function () { copyText(msg); } })
      ]));
    };
  }

  function copyText(text, msg) {
    var done = function () { toast(msg || 'ההודעה הועתקה'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(text).then(done, function () { fallbackCopy(text); done(); });
    } else { fallbackCopy(text); done(); }
  }
  function fallbackCopy(text) {
    var ta = h('textarea', { style: 'position:fixed;top:-100px' });
    ta.value = text;
    document.body.appendChild(ta);
    ta.select();
    try { document.execCommand('copy'); } catch (e) { /* לא נתמך */ }
    ta.remove();
  }

  function userForm(el, u, role, onSave, btnText) {
    var self = u && u.id === S.me.id;
    var name = h('input', { type: 'text', maxlength: '40', placeholder: 'למשל: משה כהן', autocomplete: 'off', value: u ? u.name : '' });
    var phone = h('input', { type: 'tel', class: 'ltr', inputmode: 'tel', placeholder: '050-1234567', autocomplete: 'off', value: u ? prettyPhone(u.phone) : '' });
    var msg = h('div', { class: 'msg bad hidden' });
    el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'שם' }), name]));
    var phoneLbl = h('span', { class: 'lbl', text: 'טלפון נייד' });
    el.appendChild(h('div', { class: 'field' }, [phoneLbl, phone]));
    // עובד בלי טלפון/מחשב (למשל תחזוקה): לא נכנס לאפליקציה, ואחראי מנהל ומדפיס לו את המשימות
    var noApp = !!(u && u.noApp);
    var supSel = h('select', { 'aria-label': 'אחראי' });
    var noAppBox = h('div', { class: 'field' });
    var roleBox = null;
    if (!self) {
      V.users.filter(function (x) { return x.active && !x.noApp && (!u || x.id !== u.id); }).sort(byName).forEach(function (x) {
        supSel.appendChild(h('option', { value: x.id, text: x.id === S.me.id ? 'אני' : x.name }));
      });
      supSel.insertBefore(h('option', { value: '', text: '— אין —' }), supSel.firstChild);
      supSel.value = u && u.supervisorId ? u.supervisorId : (noApp ? S.me.id : '');
      var supLbl = h('span', { class: 'lbl', style: 'margin-top:10px' });
      var supHint = h('p', { class: 'small' });
      var syncSup = function () {
        supLbl.textContent = noApp ? 'מי אחראי/ת עליו (מסדר/ת לו משימות ומדפיס/ה)' : 'אחראי/ת ישיר/ה (לא חובה)';
        supHint.textContent = noApp
          ? 'לאחראי/ת ולמנהל תופיע לשונית "🔧" עם המשימות שלו וכפתור הדפסה. כל אחד יכול לתת לו משימה, והאחראי/ת מקבל/ת התראה.'
          : 'האחראי/ת יקבל/תקבל לשונית "👤" ויראה/תראה את משימות העבודה של העובד (לא את המשימות ה-🔒 אישיות), עם אפשרות להגיב ולהקפיץ.';
        if (noApp && !supSel.value) supSel.value = S.me.id;
      };
      var supBox = h('div', { class: 'sup-box' }, [supLbl, supSel, supHint]);
      syncSup();
      var cb = h('input', { type: 'checkbox', id: 'noAppCb' });
      cb.checked = noApp;
      cb.addEventListener('change', function () {
        noApp = cb.checked;
        syncSup();
        if (roleBox) roleBox.classList.toggle('hidden', noApp);
        phoneLbl.textContent = noApp ? 'טלפון (לא חובה)' : 'טלפון נייד';
      });
      noAppBox.appendChild(h('label', { class: 'check-row', 'for': 'noAppCb' }, [cb, h('span', { text: '📵 אין לו טלפון/מחשב – משימות מודפסות' })]));
      noAppBox.appendChild(supBox);
      roleBox = h('div', { class: 'field' + (noApp ? ' hidden' : '') }, [h('span', { class: 'lbl', text: 'תפקיד' }),
        optChips([['employee', 'עובד'], ['manager', 'מנהל (רואה הכל)']], role, function (v) { role = v; })]);
      el.appendChild(roleBox);
      el.appendChild(noAppBox);
      if (noApp) phoneLbl.textContent = 'טלפון (לא חובה)';
    }
    el.appendChild(msg);
    var btn = h('button', { class: 'btn block', type: 'button', text: btnText });
    btn.addEventListener('click', function () {
      msg.classList.add('hidden');
      if (!name.value.trim()) { msg.textContent = ERR.no_name; msg.classList.remove('hidden'); return; }
      var req = { name: name.value };
      if (phone.value.trim() || !u || (noApp && u && u.phone)) req.phone = phone.value;
      if (!self) {
        req.role = noApp ? 'employee' : role;
        req.noApp = noApp;
        req.supervisorId = supSel.value;
      }
      busy(btn, true, 'שומר…');
      onSave(req).then(function (r) {
        busy(btn, false);
        if (!r.ok) {
          if (r.error === 'auth') { lostLogin(); return; }
          msg.textContent = errText(r);
          msg.classList.remove('hidden');
        }
      });
    });
    el.appendChild(h('div', { class: 'actions' }, btn));
    return name;
  }

  function addUserSheet() {
    return function (el) {
      sheetHead(el, 'הוספת עובד');
      var f = userForm(el, null, 'employee', function (req) {
        return api('addUser', req).then(function (r) {
          if (r.ok) {
            takeSnapshot(r);
            if (!r.inviteCode) { closeSheet(); toast('נוסף ✓ הלשונית "🔧 ' + firstName(uname(r.userId)) + '" מוכנה למעלה.'); render(); }
            else replaceSheet(inviteSheet(r.userId, r.inviteCode));
          }
          return r;
        });
      }, 'הוספה וקבלת קוד הזמנה');
      el.appendChild(h('p', { class: 'small', text: 'אחרי ההוספה יופיע קוד הזמנה, עם כפתור לשליחה לעובד בוואטסאפ. (לעובד בלי טלפון/מחשב אין קוד.)' }));
      return f;
    };
  }

  function editUserSheet(uid) {
    return function (el) {
      var u = user(uid);
      if (!u) { sheetHead(el, 'העובד לא נמצא'); return; }
      sheetHead(el, 'עריכת פרטים');
      userForm(el, u, u.role, function (req) {
        req.id = u.id;
        return api('updateUser', req).then(function (r) {
          if (r.ok) { takeSnapshot(r); closeSheet(); toast('נשמר ✓'); }
          return r;
        });
      }, 'שמירה');
    };
  }

  // ---------------------------------------------------------------- הגדרות
  var installEvt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); installEvt = e; });

  function installBox() {
    if (standalone()) return null;
    var box = h('div', { class: 'box' }, [h('h3', { text: '📲 התקנה למסך הבית' })]);
    if (IS_IOS) {
      box.appendChild(h('ol', { class: 'steps' }, [
        h('li', { text: 'פותחים את הקישור בספארי.' }),
        h('li', { text: 'לוחצים על כפתור השיתוף (ריבוע עם חץ למעלה).' }),
        h('li', { text: 'בוחרים "הוסף למסך הבית" ← "הוסף".' }),
        h('li', { text: 'פותחים את האפליקציה מהאייקון החדש.' })
      ]));
    } else if (installEvt) {
      box.appendChild(h('button', {
        class: 'btn block', type: 'button', text: 'התקנת האפליקציה', onclick: function () {
          installEvt.prompt();
          installEvt.userChoice.then(function () { installEvt = null; });
        }
      }));
    } else if (IS_ANDROID) {
      box.appendChild(h('p', { text: 'בכרום: לוחצים ⋮ (שלוש נקודות למעלה) ← "התקנת אפליקציה" או "הוספה למסך הבית".' }));
    } else {
      box.appendChild(h('p', { text: 'בכרום או ב-Edge: לוחצים על סמל ההתקנה בשורת הכתובת (מסך עם חץ), או בתפריט ⋮ ← "התקנה".' }));
    }
    return box;
  }

  function pushBox() {
    var box = h('div', { class: 'box' }, [h('h3', { text: '🔔 התראות לטלפון' })]);
    if (pushHere()) {
      box.appendChild(h('p', { class: 'ok-text', text: '✓ ההתראות פעילות במכשיר הזה.' }));
      box.appendChild(h('button', { class: 'btn secondary', type: 'button', text: 'שליחת התראת ניסיון', onclick: function (e) { testPush(e.currentTarget); } }));
      box.appendChild(h('p', { class: 'small', style: 'margin-top:10px', text: '🔊 הצליל: ההתראות משמיעות את צליל ההתראות של הטלפון, ואת הצליל בוחרים בהגדרות הטלפון:' }));
      box.appendChild(h('ul', { class: 'steps small' }, [
        h('li', { text: 'אנדרואיד: הגדרות ← אפליקציות ← "משימות" ← התראות ← לוחצים על סוג ההתראות ← "צליל" (וגם לבדוק שמסומן "צליל וחלון קופץ" או "חשיבות גבוהה").' }),
        h('li', { text: 'אייפון: הגדרות ← התראות ← "משימות" ← להפעיל "צלילים".' }),
        h('li', { text: 'כשהטלפון במצב שקט או רטט, גם ההתראות שקטות.' })
      ]));
      box.appendChild(h('p', { class: 'small', text: '⏰ תזכורת נשארת על המסך עד שלוחצים עליה.' }));
    }
    else if (!pushSupported()) {
      box.appendChild(h('p', { text: IS_IOS && !standalone() ? 'באייפון ההתראות עובדות רק באפליקציה המותקנת. קודם מתקינים למסך הבית ופותחים מהאייקון.' : 'המכשיר או הדפדפן הזה לא תומכים בהתראות.' }));
    } else if (Notification.permission === 'denied') {
      box.appendChild(h('p', { text: 'ההתראות חסומות במכשיר הזה.' }));
      box.appendChild(h('p', { class: 'small', text: IS_ANDROID ? 'באנדרואיד: הגדרות הטלפון ← אפליקציות ← "משימות" (או Chrome) ← התראות ← להפעיל. אחר כך לחזור לכאן וללחוץ "הפעלה".' :
        IS_IOS ? 'באייפון: הגדרות ← התראות ← "משימות" ← "אפשר התראות". אחר כך לחזור לכאן וללחוץ "הפעלה".' : 'לוחצים על הסמל שמשמאל לכתובת ← התראות ← "אפשר", ומרעננים.' }));
      box.appendChild(h('button', { class: 'btn secondary', type: 'button', text: 'הפעלה', onclick: function (e) { enablePush(e.currentTarget); } }));
    } else {
      box.appendChild(h('p', { text: 'כדי לקבל התראה על משימה חדשה, תגובה ותזכורת:' }));
      box.appendChild(h('button', { class: 'btn', type: 'button', text: 'הפעלת התראות', onclick: function (e) { enablePush(e.currentTarget); } }));
    }
    var prefs = S.me.prefs || { remind: 1, task: 1, comment: 1, response: 1 };
    var labels = [['remind', '⏰ תזכורות'], ['task', '📌 משימה חדשה'], ['comment', '💬 תגובות והקפצות'], ['response', '✓ אישור, דחייה וביצוע של משימות שנתתי']];
    box.appendChild(h('p', { class: 'small', text: 'על מה לקבל התראה:' }));
    labels.forEach(function (l) {
      var cb = h('input', { type: 'checkbox', 'data-pref': l[0] });
      cb.checked = prefs[l[0]] !== 0;
      cb.addEventListener('change', function () {
        var p = Object.assign({}, S.me.prefs || {});
        p[l[0]] = cb.checked ? 1 : 0;
        api('prefs', { prefs: p }).then(function (r) {
          if (r.ok) { S.me = r.me; sset('me', S.me); toast('נשמר ✓'); } else { cb.checked = !cb.checked; toast(errText(r)); }
        });
      });
      box.appendChild(h('label', { class: 'check-row' }, [cb, ' ' + l[1]]));
    });
    box.appendChild(h('p', { class: 'small', text: 'בשבת ובחג לא נשלחות התראות (מחצי שעה לפני הדלקת נרות ועד רבע שעה אחרי צאת השבת). מה שהצטבר נשלח ביום החול הבא ב-8:00.' }));
    return box;
  }

  function quotesSheet() {
    return function (el) {
      sheetHead(el, '💬 משפטי השראה');
      var list = (S.data.allQuotes || []).map(function (q) { return Object.assign({}, q); });
      var days = (S.data.settings && S.data.settings.quoteDays) || 1;
      el.appendChild(h('p', { class: 'small', text: 'כל הצוות רואה את אותו משפט באותו יום, בראש הלשונית "שלי".' }));
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'המשפט מתחלף כל' }),
        optChips([[1, 'יום'], [2, 'יומיים'], [3, '3 ימים'], [7, 'שבוע']], days, function (v) { days = v; })]));
      var box = h('div', {});
      function draw() {
        box.textContent = '';
        list.forEach(function (q, i) {
          var cb = h('input', { type: 'checkbox', 'aria-label': 'פעיל' });
          cb.checked = q.active !== false;
          cb.addEventListener('change', function () { q.active = cb.checked; });
          box.appendChild(h('div', { class: 'q-row' + (q.active === false ? ' off' : '') }, [
            h('label', { class: 'q-text' }, [cb, ' ' + q.text, q.source ? h('span', { class: 'small', text: ' (' + q.source + ')' }) : null]),
            h('button', { class: 'icon-btn small-x', type: 'button', 'aria-label': 'מחיקה', text: '✕', onclick: function () { list.splice(i, 1); draw(); } })
          ]));
        });
      }
      draw();
      el.appendChild(box);
      var nt = h('input', { type: 'text', maxlength: '300', placeholder: 'משפט חדש' });
      var ns = h('input', { type: 'text', maxlength: '80', placeholder: 'מקור (לא חובה)' });
      el.appendChild(h('div', { class: 'box' }, [h('h3', { text: 'הוספת משפט' }), nt, h('div', { style: 'height:8px' }), ns,
        h('button', { class: 'btn secondary', type: 'button', style: 'margin-top:8px', text: '+ הוספה לרשימה', onclick: function () {
          if (!nt.value.trim()) { nt.focus(); return; }
          list.push({ text: nt.value.trim(), source: ns.value.trim(), active: true });
          nt.value = ''; ns.value = '';
          draw();
        } })]));
      var saveBtn = h('button', { class: 'btn block', type: 'button', text: 'שמירה', onclick: function () {
        busy(saveBtn, true, 'שומר…');
        api('quotesSave', { quotes: list, quoteDays: days }).then(function (r) {
          busy(saveBtn, false);
          if (!r.ok) { toast(errText(r)); return; }
          takeSnapshot(r);
          closeSheet();
          toast('המשפטים נשמרו ✓');
        });
      } });
      el.appendChild(h('div', { class: 'actions' }, saveBtn));
    };
  }


  // ================================================================ ייבוא מהיומן (קובץ ICS, או ה-ZIP ש-Google מורידה)
  // הקובץ נקרא רק במכשיר. לשרת נשלחים רק האירועים שנבחרו, כמשימות רגילות של המשתמש.
  var CAL_DAYS = 30; // חודש קדימה (החלטת דוד)
  function icsUnesc(v) { return String(v || '').replace(/\\n/gi, '\n').replace(/\\([,;\\])/g, '$1').trim(); }
  /** תאריך מ-ICS: 20261125T100000Z (UTC), 20261125T100000 עם TZID (שעון המכשיר), או 20261125 (יום שלם). */
  function icsDate(v, params) {
    v = String(v || '').trim();
    var y = +v.slice(0, 4), mo = +v.slice(4, 6) - 1, d = +v.slice(6, 8);
    if (/VALUE=DATE(?!-)/.test(params || '') || /^\d{8}$/.test(v)) return { ms: new Date(y, mo, d).getTime(), allDay: true };
    var hh = +v.slice(9, 11), mi = +v.slice(11, 13), ss = +v.slice(13, 15) || 0;
    if (/Z$/.test(v)) return { ms: Date.UTC(y, mo, d, hh, mi, ss), allDay: false };
    return { ms: new Date(y, mo, d, hh, mi, ss).getTime(), allDay: false };
  }
  function parseIcs(text) {
    var lines = String(text || '').replace(/\r?\n[ \t]/g, '').split(/\r?\n/);
    var cal = '', evs = [], cur = null;
    lines.forEach(function (ln) {
      if (ln === 'BEGIN:VEVENT') { cur = { ex: [] }; return; }
      if (ln === 'END:VEVENT') { if (cur && cur.start) evs.push(cur); cur = null; return; }
      var m = /^([A-Z-]+)((?:;[^:]*)?):(.*)$/.exec(ln);
      if (!m) return;
      var key = m[1], params = m[2], val = m[3];
      if (!cur) { if (key === 'X-WR-CALNAME') cal = icsUnesc(val); return; }
      if (key === 'SUMMARY') cur.title = icsUnesc(val);
      else if (key === 'DESCRIPTION') cur.desc = icsUnesc(val);
      else if (key === 'LOCATION') cur.loc = icsUnesc(val);
      else if (key === 'UID') cur.uid = val;
      else if (key === 'STATUS') cur.status = val.toUpperCase();
      else if (key === 'DTSTART') cur.start = icsDate(val, params);
      else if (key === 'DTEND') cur.end = icsDate(val, params);
      else if (key === 'RRULE') cur.rrule = val;
      else if (key === 'EXDATE') val.split(',').forEach(function (x) { cur.ex.push(icsDate(x, params).ms); });
      else if (key === 'RECURRENCE-ID') cur.recurId = icsDate(val, params).ms;
    });
    evs.forEach(function (e) { e.cal = cal; });
    return evs;
  }
  var ICS_DAY = { SU: 0, MO: 1, TU: 2, WE: 3, TH: 4, FR: 5, SA: 6 };
  /** כל ההופעות של אירוע בטווח [from, to): גם אירוע חוזר (יומי, שבועי, חודשי, שנתי). */
  function icsOccurrences(ev, from, to) {
    var s = ev.start.ms;
    if (!ev.rrule) return s >= from && s < to ? [s] : [];
    var r = {};
    ev.rrule.split(';').forEach(function (p) { var kv = p.split('='); r[kv[0].toUpperCase()] = kv[1] || ''; });
    var iv = Math.max(1, +r.INTERVAL || 1), count = r.COUNT ? +r.COUNT : Infinity;
    var until = r.UNTIL ? icsDate(r.UNTIL, '').ms + (r.UNTIL.length === 8 ? 864e5 - 1 : 0) : Infinity;
    var st = new Date(s), out = [], n = 0, guard = 0;
    var at = function (y, mo, d) { return new Date(y, mo, d, st.getHours(), st.getMinutes(), st.getSeconds()).getTime(); }; // יום שעובר את סוף החודש ממשיך לחודש הבא
    var atM = function (y, mo, d) { var x = new Date(y, mo, d, st.getHours(), st.getMinutes(), st.getSeconds()); return x.getMonth() === ((mo % 12) + 12) % 12 ? x.getTime() : null; }; // חודשי: 31 בחודש קצר = אין
    function take(t) { // מחזיר false כשצריך לעצור
      if (t === null || t < s) return true;
      if (t > until || n >= count || t >= to) return false;
      n++;
      if (t >= from && ev.ex.indexOf(t) < 0) out.push(t);
      return true;
    }
    var byday = r.BYDAY ? r.BYDAY.split(',') : null;
    if (r.FREQ === 'DAILY') {
      for (var k = 0; guard++ < 20000; k += iv) if (!take(at(st.getFullYear(), st.getMonth(), st.getDate() + k))) break;
    } else if (r.FREQ === 'WEEKLY') {
      var days = (byday || [Object.keys(ICS_DAY)[st.getDay()]]).map(function (x) { return ICS_DAY[x.slice(-2)]; }).sort();
      var w0 = st.getDate() - st.getDay();
      weeks: for (var w = 0; guard++ < 5000; w += iv) {
        for (var i = 0; i < days.length; i++) if (!take(at(st.getFullYear(), st.getMonth(), w0 + w * 7 + days[i]))) break weeks;
      }
    } else if (r.FREQ === 'MONTHLY' || r.FREQ === 'YEARLY') {
      var yearly = r.FREQ === 'YEARLY';
      for (var mth = 0; guard++ < 2000; mth += yearly ? 12 * iv : iv) {
        var y = st.getFullYear(), mo = st.getMonth() + mth, t;
        if (byday && /^-?\d/.test(byday[0])) { // למשל 2MO (יום שני השני), -1FR (שישי האחרון)
          var nth = parseInt(byday[0], 10), wd = ICS_DAY[byday[0].slice(-2)];
          if (nth > 0) { var f = new Date(y, mo, 1).getDay(); t = atM(y, mo, 1 + ((wd - f + 7) % 7) + (nth - 1) * 7); }
          else { var last = new Date(y, mo + 1, 0); t = atM(y, mo, last.getDate() - ((last.getDay() - wd + 7) % 7) + (nth + 1) * 7); }
        } else t = atM(y, mo, r.BYMONTHDAY ? +r.BYMONTHDAY : st.getDate());
        if (t === null) continue; // 31 בחודש קצר: מדלגים (כמו ביומן)
        if (!take(t)) break;
      }
    } else if (s >= from && s < to) out.push(s); // חזרה מסוג שלא מכירים: רק הפעם הראשונה
    return out;
  }
  /** מזהה קבוע לכל הופעה (כך שייבוא חוזר לא יוצר כפילויות). */
  function calId(key) {
    var h = function (str, seed) {
      var h1 = 0xdeadbeef ^ seed, h2 = 0x41c6ce57 ^ seed;
      for (var i = 0; i < str.length; i++) { var c = str.charCodeAt(i); h1 = Math.imul(h1 ^ c, 2654435761); h2 = Math.imul(h2 ^ c, 1597334677); }
      h1 = Math.imul(h1 ^ (h1 >>> 16), 2246822507) ^ Math.imul(h2 ^ (h2 >>> 13), 3266489909);
      h2 = Math.imul(h2 ^ (h2 >>> 16), 2246822507) ^ Math.imul(h1 ^ (h1 >>> 13), 3266489909);
      return (4294967296 * (2097151 & h2) + (h1 >>> 0)).toString(36);
    };
    return ('cal' + h(key, 1) + h(key, 7)).slice(0, 40);
  }
  /** כל האירועים מהקבצים, בחודש הקרוב, מוכנים לבחירה. */
  function calItems(texts) {
    var from = dateOf(today()).getTime(), to = from + CAL_DAYS * 864e5, evs = [];
    texts.forEach(function (tx) { evs = evs.concat(parseIcs(tx)); });
    var moved = {}; // הופעות של אירוע חוזר שהוזזו/בוטלו (RECURRENCE-ID)
    evs.forEach(function (e) { if (e.recurId) moved[e.uid + '|' + e.recurId] = 1; });
    var items = [];
    evs.forEach(function (e) {
      if (e.status === 'CANCELLED') return;
      var dur = e.end ? e.end.ms - e.start.ms : 0;
      (e.recurId ? (e.start.ms >= from && e.start.ms < to ? [e.start.ms] : []) : icsOccurrences(e, from, to)).forEach(function (ms) {
        if (!e.recurId && moved[e.uid + '|' + ms]) return;
        items.push({ id: calId((e.uid || e.title) + '|' + (e.recurId || ms)), title: (e.title || '(בלי שם)').slice(0, 200), ms: ms, allDay: e.start.allDay,
          end: dur > 0 ? ms + dur : 0, loc: e.loc || '', desc: e.desc || '', cal: e.cal || '' });
      });
    });
    return items.sort(function (a, b) { return a.ms - b.ms; });
  }
  /** קורא ZIP (כמו ש-Google מורידה) ומחזיר את טקסטי קובצי ה-ICS שבתוכו. */
  function unzipIcs(buf) {
    var dv = new DataView(buf), eocd = -1;
    for (var i = buf.byteLength - 22; i >= Math.max(0, buf.byteLength - 65557); i--) if (dv.getUint32(i, true) === 0x06054b50) { eocd = i; break; }
    if (eocd < 0) return Promise.reject(new Error('bad_zip'));
    var cnt = dv.getUint16(eocd + 10, true), off = dv.getUint32(eocd + 16, true), jobs = [];
    var dec = function (u8) { return new TextDecoder('utf-8').decode(u8); };
    for (var k = 0; k < cnt && dv.getUint32(off, true) === 0x02014b50; k++) {
      var method = dv.getUint16(off + 10, true), csize = dv.getUint32(off + 20, true);
      var nlen = dv.getUint16(off + 28, true), xlen = dv.getUint16(off + 30, true), clen = dv.getUint16(off + 32, true);
      var lho = dv.getUint32(off + 42, true), name = dec(new Uint8Array(buf, off + 46, nlen));
      off += 46 + nlen + xlen + clen;
      if (!/\.ics$/i.test(name)) continue;
      var data = new Uint8Array(buf, lho + 30 + dv.getUint16(lho + 26, true) + dv.getUint16(lho + 28, true), csize);
      if (method === 0) jobs.push(Promise.resolve(dec(data)));
      else if (method === 8 && window.DecompressionStream) jobs.push(new Response(new Blob([data]).stream().pipeThrough(new DecompressionStream('deflate-raw'))).text());
      else jobs.push(Promise.reject(new Error('no_inflate')));
    }
    return Promise.all(jobs);
  }
  function readCalFile(f) {
    return f.arrayBuffer().then(function (buf) {
      var head = new Uint8Array(buf, 0, Math.min(4, buf.byteLength));
      if (head[0] === 0x50 && head[1] === 0x4b) return unzipIcs(buf); // PK = ZIP
      return [new TextDecoder('utf-8').decode(buf)];
    });
  }
  function calWhen(it) {
    var d = new Date(it.ms), w = 'יום ' + DAYS[d.getDay()] + ' ' + shortDate(ymd(d));
    if (it.allDay) return w + ' · כל היום';
    // טווח השעות בבידוד משמאל לימין (אחרת בעברית הוא נראה הפוך: 08:45–08:00)
    return w + ' · ⁦' + pad(d.getHours()) + ':' + pad(d.getMinutes()) + (it.end ? '–' + pad(new Date(it.end).getHours()) + ':' + pad(new Date(it.end).getMinutes()) : '') + '⁩';
  }
  function calImportSheet() {
    return function (el) {
      sheetHead(el, '📅 ייבוא מהיומן');
      var body = h('div');
      el.appendChild(h('div', { class: 'box cal-help' }, [
        h('h3', { text: 'איך מורידים את הקובץ מיומן Google (במחשב)' }),
        h('ol', {}, [
          h('li', { text: 'נכנסים ל-calendar.google.com, לוחצים ⚙ ואז "הגדרות".' }),
          h('li', { text: 'בצד ימין: "ייבוא וייצוא" ← "ייצוא". יורד קובץ ZIP.' }),
          h('li', { text: 'כאן לוחצים "בחירת קובץ" ובוחרים אותו (את ה-ZIP כמו שהוא).' })
        ]),
        h('p', { class: 'small', text: 'הקובץ נקרא רק במכשיר הזה. לשרת עוברים רק האירועים שתסמנו, כמשימות שלכם.' })
      ]));
      var inp = h('input', { type: 'file', accept: '.ics,.zip,text/calendar,application/zip', class: 'hidden', 'aria-label': 'קובץ יומן' });
      var pick = h('button', { class: 'btn block', type: 'button', text: '📂 בחירת קובץ', onclick: function () { inp.click(); } });
      el.appendChild(inp);
      el.appendChild(h('div', { class: 'actions' }, pick));
      el.appendChild(body);
      inp.addEventListener('change', function () {
        var f = inp.files && inp.files[0];
        inp.value = '';
        if (!f) return;
        busy(pick, true, 'קורא את הקובץ…');
        readCalFile(f).then(function (texts) {
          busy(pick, false);
          show(calItems(texts));
        }).catch(function (e) {
          busy(pick, false);
          toast(e && e.message === 'no_inflate' ? 'הדפדפן הזה לא יודע לפתוח ZIP. פתחו את ה-ZIP במחשב והעלו את קובץ ה-ics שבתוכו.' : 'לא הצלחתי לקרוא את הקובץ. צריך קובץ ics או ZIP מיומן Google.');
        });
      });
      function show(items) {
        body.textContent = '';
        var have = {};
        V.tasks.forEach(function (t) { have[t.id] = 1; });
        if (!items.length) { body.appendChild(h('div', { class: 'empty', text: 'לא נמצאו אירועים בחודש הקרוב.' })); return; }
        var fresh = items.filter(function (it) { return !have[it.id]; });
        var remind = 'm15', personal = false;
        body.appendChild(h('div', { class: 'msg ok cal-found', text: 'נמצאו ' + items.length + ' אירועים בחודש הקרוב' + (items.length > fresh.length ? ' (' + (items.length - fresh.length) + ' כבר הועתקו)' : '') + '.' }));
        body.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: '⏰ תזכורת' }),
          optChips([['', 'בלי'], ['m0', 'בשעת האירוע'], ['m15', 'רבע שעה לפני']], remind, function (v) { remind = v; })]));
        var pcb = h('input', { type: 'checkbox', id: 'calPersonal' });
        pcb.addEventListener('change', function () { personal = pcb.checked; });
        body.appendChild(h('label', { class: 'check-row', 'for': 'calPersonal' }, [pcb, h('span', { text: '🔒 לסמן את כולן כמשימות אישיות' })]));
        var boxes = [];
        var go = h('button', { class: 'btn block', type: 'button' });
        var upd = function () { var n = boxes.filter(function (b) { return b.checked; }).length; go.textContent = n ? 'העתקת ' + (n === 1 ? 'משימה אחת' : n + ' משימות') : 'לא נבחרו אירועים'; go.disabled = !n; };
        body.appendChild(h('div', { class: 'multi-acts' }, [
          h('button', { class: 'link-btn', type: 'button', text: 'סימון הכל', onclick: function () { boxes.forEach(function (b) { b.checked = true; }); upd(); } }),
          h('button', { class: 'link-btn', type: 'button', text: 'ניקוי', onclick: function () { boxes.forEach(function (b) { b.checked = false; }); upd(); } })]));
        var list = h('div', { class: 'cal-list' });
        var lastDay = '';
        items.forEach(function (it) {
          var day = ymd(new Date(it.ms));
          if (day !== lastDay) { lastDay = day; list.appendChild(h('div', { class: 'cal-day', text: 'יום ' + DAYS[new Date(it.ms).getDay()] + ' ' + shortDate(day) })); }
          var done = !!have[it.id];
          var cb = h('input', { type: 'checkbox', id: 'cal-' + it.id });
          cb.checked = !done; cb.disabled = done;
          cb.addEventListener('change', upd);
          if (!done) { cb.item = it; boxes.push(cb); }
          list.appendChild(h('label', { class: 'check-row cal-row' + (done ? ' done' : ''), 'for': 'cal-' + it.id }, [cb, h('span', { class: 'grow' }, [
            h('span', { class: 'cal-t', text: it.title }),
            h('span', { class: 'small cal-w', text: calWhen(it).replace(/^יום \S+ \S+ · /, '') + (it.cal ? ' · ' + it.cal : '') + (done ? ' · ✓ כבר הועתק' : '') })
          ])]));
        });
        body.appendChild(list);
        go.addEventListener('click', function () {
          var sel = boxes.filter(function (b) { return b.checked; }).map(function (b) { return b.item; });
          if (!sel.length) return;
          var now = Date.now();
          sel.forEach(function (it) {
            var note = [calWhen(it), it.loc ? '📍 ' + it.loc : '', it.desc].filter(function (x) { return x; }).join('\n').slice(0, 2000);
            var rAt = '';
            if (!it.allDay && remind) { var r = it.ms - (remind === 'm15' ? 15 * 60000 : 0); if (r > now + 60000) rAt = new Date(r).toISOString(); }
            var tk = { id: it.id, title: it.title, note: note, priority: 'normal', assigneeId: S.me.id, dueDate: ymd(new Date(it.ms)), remindAt: rAt };
            if (personal) tk.personal = true;
            queue({ type: 'create', task: tk });
          });
          closeSheet();
          toast('📅 הועתקו ' + (sel.length === 1 ? 'משימה אחת' : sel.length + ' משימות') + ' ✓ כל אחת תופיע ב"להיום" ביום שלה (עד אז – ב"משימות עתידיות").');
        });
        body.appendChild(h('div', { class: 'actions' }, go));
        upd();
      }
    };
  }

  /** מנהל: משפט השראה שמופיע לכל הצוות בראש "שלי" לזמן שנבחר, ואז נעלם עד הפעם הבאה. */
  function quoteNowSheet() {
    return function (el) {
      sheetHead(el, '💬 משפט השראה לצוות');
      var cur = S.data.settings && S.data.settings.quote;
      var active = cur && cur.text && cur.until >= today();
      if (active) {
        var rm = h('button', { class: 'btn danger', type: 'button', text: 'הסרה עכשיו', onclick: function () {
          busy(rm, true, 'מסיר…');
          api('quoteSet', { text: '' }).then(function (r) {
            busy(rm, false);
            if (!r.ok) { if (r.error === 'auth') lostLogin(); else toast(errText(r)); return; }
            takeSnapshot(r); closeSheet(); toast('המשפט הוסר');
          });
        } });
        el.appendChild(h('div', { class: 'box quote-now' }, [h('div', { class: 'small', text: 'מוצג עכשיו לכל הצוות, עד יום ' + DAYS[dateOf(cur.until).getDay()] + ' ' + shortDate(cur.until) + ':' }),
          h('div', { class: 'quote' }, [h('span', { class: 'qt', text: '״' + cur.text + '״' }), cur.source ? h('span', { class: 'qs', text: ' (' + cur.source + ')' }) : null]),
          h('div', { class: 'actions' }, rm)]));
      }
      var txt = h('textarea', { maxlength: '300', placeholder: 'למשל: הוי מקבל את כל האדם בסבר פנים יפות', 'aria-label': 'המשפט' });
      var src = h('input', { type: 'text', maxlength: '80', placeholder: 'מקור (לא חובה), למשל: אבות א, טו', 'aria-label': 'מקור' });
      var days = 1;
      // משפט שכבר פורסם: "כבר פורסם ב..." (בלי להבדיל בניקוד, פיסוק ורווחים; גם חלק ממשפט שפורסם)
      var qlog = (S.data.quoteLog || []).slice().sort(function (a, b) { return (b.at || '').localeCompare(a.at || ''); });
      var qn = function (x) { return norm(x).replace(/[^\u05d0-\u05eaa-z0-9]+/g, ' ').trim(); };
      var pubDay = function (iso) { var d = new Date(iso); return 'ביום ' + DAYS[d.getDay()] + ' ' + d.getDate() + '.' + (d.getMonth() + 1) + '.' + d.getFullYear(); };
      var warn = h('div', { class: 'msg warn quote-dup hidden' });
      var checkDup = function () {
        var v = qn(txt.value);
        var hits = v.length < 4 ? [] : qlog.filter(function (q) { var o = qn(q.text); return o === v || (Math.min(o.length, v.length) >= 15 && (o.indexOf(v) >= 0 || v.indexOf(o) >= 0)); });
        warn.classList.toggle('hidden', !hits.length);
        if (!hits.length) return;
        warn.textContent = '⚠ המשפט הזה כבר פורסם ' + (hits.length > 1 ? hits.length + ' פעמים: ' : '') + hits.map(function (q) { return pubDay(q.at); }).join(', ') +
          (qn(hits[0].text) !== v ? ' – "' + hits[0].text + '"' : '');
      };
      txt.addEventListener('input', checkDup);
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: active ? 'משפט חדש (יחליף את הנוכחי)' : 'המשפט' }), txt, warn]));
      el.appendChild(h('div', { class: 'field' }, src));
      el.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'כמה זמן להציג' }),
        optChips([[1, 'היום'], [2, 'היום ומחר'], [3, '3 ימים'], [7, 'שבוע']], days, function (v) { days = v; })]));
      var go = h('button', { class: 'btn block', type: 'button', text: '📣 פרסום לכל הצוות', onclick: function () {
        var v = txt.value.trim();
        if (!v) { toast('צריך לכתוב משפט'); txt.focus(); return; }
        busy(go, true, 'מפרסם…');
        api('quoteSet', { text: v, source: src.value.trim(), days: days }).then(function (r) {
          busy(go, false);
          if (!r.ok) { if (r.error === 'auth') lostLogin(); else toast(errText(r)); return; }
          takeSnapshot(r); closeSheet();
          toast('המשפט יוצג לכל הצוות' + (days === 1 ? ' היום' : ' עד ' + shortDate(r.settings && r.settings.quote ? r.settings.quote.until : today())) + ' ✓');
        });
      } });
      el.appendChild(h('div', { class: 'actions' }, go));
      el.appendChild(h('p', { class: 'small', text: 'המשפט מופיע בראש המסך "שלי" אצל כולם, ונעלם מעצמו בסוף הזמן שבחרתם.' }));
      if (qlog.length) { // פורסמו לאחרונה – לחיצה ממלאת את המשפט (לפרסום שוב)
        el.appendChild(h('div', { class: 'sec' }, [h('span', { text: '📜 פורסמו לאחרונה' })]));
        el.appendChild(h('div', { class: 'quote-recent' }, qlog.slice(0, 8).map(function (q) {
          return h('button', { class: 'qr-row', type: 'button', onclick: function () { txt.value = q.text; src.value = q.source || ''; checkDup(); txt.focus(); } }, [
            h('span', { class: 'qr-date', text: pubDay(q.at).replace('ביום ', '') }), h('span', { class: 'qr-text', text: q.text })]);
        })));
      }
    };
  }

  /** ההוראות שמעתיקים לעוזר החיצוני (כולל המפתח). */
  function intakeGuide(key) {
    var me = S.me.name;
    return [
      'הוספת משימה לאפליקציה "משימות צוות" (בשם ' + me + ').',
      'שולחים בקשת POST עם גוף JSON לכתובת:',
      SERVER,
      '',
      'דוגמה ב-curl (עם -L, כי Google מפנה לכתובת אחרת; בלי -X POST):',
      "curl -sL -H 'Content-Type: application/json' -d '{\"action\":\"addTask\",\"key\":\"" + key + "\",\"title\":\"להתקשר לספק\",\"assignee\":\"משה\",\"dueDate\":\"2027-01-05\",\"priority\":\"high\"}' '" + SERVER + "'",
      '',
      'שדות:',
      '• action – תמיד "addTask" (חובה)',
      '• key – המפתח הסודי (חובה): ' + key,
      '• title – כותרת המשימה (חובה, עד 200 תווים)',
      '• note – הערה (לא חובה, עד 2000 תווים)',
      '• dueDate – תאריך יעד, YYYY-MM-DD (לא חובה)',
      '• priority – high (דחוף) / normal (רגיל, ברירת מחדל) / low (לא דחוף)',
      '• assignee – למי המשימה: שם העובד כמו באפליקציה, או שם פרטי. ריק = ' + me,
      '• remindAt – תזכורת, "YYYY-MM-DD HH:MM" לפי שעון ישראל (לא חובה)',
      '• notifyAt – במשימה לעובד אחר: מתי תגיע אליו ההתראה, "YYYY-MM-DD HH:MM" (לא חובה; בלי זה – מיד)',
      '• personal – true = משימה אישית 🔒 (רק במשימה ל' + me + ')',
      '• id – מזהה משלך, 8–40 אותיות באנגלית וספרות (לא חובה). שליחה חוזרת עם אותו id לא יוצרת משימה כפולה.',
      '',
      'תשובה כשהצליח: {"ok":true,"id":"…","assignee":"…","status":"open"} (status "pending" = ממתינה לאישור העובד).',
      'שגיאה: {"ok":false,"error":"…"}. ב-assignee_not_found או assignee_ambiguous מגיעה ב-options רשימת השמות – שואלים את ' + me + ' למי התכוון.',
      'שגיאות נוספות: bad_key, no_title, bad_date, bad_priority, bad_remind, bad_notify, too_many (יותר מ-60 משימות בשעה).'
    ].join('\n');
  }

  /** מנהל: חיבור לעוזר חיצוני (למשל Claude) שמוסיף משימות. המפתח מוצג פעם אחת בלבד. */
  function intakeSheet(newKey) {
    return function (el) {
      sheetHead(el, '🤖 חיבור לעוזר (Claude)');
      var ik = S.data.intake || { on: false };
      el.appendChild(h('p', { text: 'עוזר חיצוני (למשל Claude) יכול להוסיף משימות בשמך בעזרת מפתח סודי. המשימה נוצרת כאילו הוספת אותה בעצמך: המקבל מקבל התראה, ועובד אחר צריך לאשר אותה.' }));
      if (newKey) {
        el.appendChild(h('div', { class: 'box intake-new' }, [
          h('h3', { text: '🔑 המפתח החדש' }),
          h('p', { class: 'msg warn', text: 'המפתח מוצג רק עכשיו. מעתיקים את ההוראות ומדביקים אצל העוזר. מי שמחזיק את המפתח יכול להוסיף משימות, אז לא שולחים אותו לאף אחד אחר.' }),
          h('div', { class: 'pre ltr intake-key', text: newKey }),
          h('div', { class: 'actions' }, [
            h('button', { class: 'btn', type: 'button', text: '📋 העתקת ההוראות לעוזר', onclick: function () { copyText(intakeGuide(newKey), 'ההוראות הועתקו ✓ עכשיו מדביקים אותן אצל העוזר'); } }),
            h('button', { class: 'btn secondary', type: 'button', text: '📋 רק המפתח', onclick: function () { copyText(newKey, 'המפתח הועתק ✓'); } })
          ])
        ]));
      } else if (ik.on) {
        el.appendChild(h('div', { class: 'info intake-on' }, '✅ מחובר. המפתח נוצר ב-' + fullDate(ik.at) +
          (ik.count ? ' · נוספו ' + ik.count + ' משימות, האחרונה ב-' + fullDate(ik.last) + ' ' + timeOf(ik.last) : ' · עוד לא נוספו משימות')));
      } else {
        el.appendChild(h('p', { class: 'small', text: 'כרגע אין חיבור. לוחצים "יצירת מפתח", ואז מעתיקים את ההוראות לעוזר.' }));
      }
      var gen = h('button', { class: 'btn' + (ik.on ? ' secondary' : ''), type: 'button', text: ik.on ? '🔑 מפתח חדש (הישן יפסיק לעבוד)' : '🔑 יצירת מפתח', onclick: function () {
        if (ik.on && !window.confirm('ליצור מפתח חדש? המפתח הקודם יפסיק לעבוד, וצריך יהיה לתת לעוזר את החדש.')) return;
        busy(gen, true, 'יוצר…');
        api('intakeKey', {}).then(function (r) {
          busy(gen, false);
          if (!r.ok) { if (r.error === 'auth') lostLogin(); else toast(errText(r)); return; }
          takeSnapshot(r);
          replaceSheet(intakeSheet(r.key));
        });
      } });
      var row = [gen];
      if (ik.on) row.push(h('button', { class: 'btn danger', type: 'button', text: '⛔ ניתוק', onclick: function (e) {
        if (!window.confirm('לנתק את העוזר? המפתח יפסיק לעבוד מיד.')) return;
        var b = e.currentTarget; busy(b, true, 'מנתק…');
        api('intakeKey', { off: true }).then(function (r) {
          busy(b, false);
          if (!r.ok) { if (r.error === 'auth') lostLogin(); else toast(errText(r)); return; }
          takeSnapshot(r);
          replaceSheet(intakeSheet());
          toast('העוזר נותק. המפתח כבר לא עובד.');
        });
      } }));
      el.appendChild(h('div', { class: 'actions' }, row));
    };
  }

  function settingsSheet() {
    return function (el) {
      sheetHead(el, 'הגדרות');
      el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'מחובר בתור: ' }), S.me.name + (isMgr() ? ' (מנהל)' : '')]));
      var meU = user(S.me.id) || {};
      if (meU.supervisorId && !meU.noApp) el.appendChild(h('div', { class: 'info lead-info' }, [h('span', { class: 'k', text: '👤 ' }),
        uname(meU.supervisorId) + ' (אחראי/ת ישיר/ה) רואה את משימות העבודה שלך. משימות 🔒 אישיות – רק את/ה.']));
      var ib = installBox();
      if (ib) el.appendChild(ib);
      el.appendChild(pushBox());
      var links = h('div', { class: 'actions' });
      links.appendChild(h('button', { class: 'btn secondary', type: 'button', text: '🔁 משימות חוזרות', onclick: function () { openSheet(seriesListSheet()); } }));
      links.appendChild(h('button', { class: 'btn secondary', type: 'button', text: '📅 ייבוא מהיומן', onclick: function () { openSheet(calImportSheet()); } }));
      if (isMgr()) links.appendChild(h('button', { class: 'btn secondary', type: 'button', text: '💬 משפט השראה', onclick: function () { openSheet(quoteNowSheet()); } }));
      if (isMgr()) links.appendChild(h('button', { class: 'btn secondary', type: 'button', text: '🤖 חיבור לעוזר', onclick: function () { openSheet(intakeSheet()); } }));
      if (isMgr() && SHOW_QUOTES) links.appendChild(h('button', { class: 'btn secondary', type: 'button', text: '💬 משפטי השראה', onclick: function () { openSheet(quotesSheet()); } }));
      el.appendChild(links);
      el.appendChild(h('div', { class: 'box' }, [
        h('h3', { text: '💻 כניסה ממכשיר נוסף' }),
        h('p', { text: 'במכשיר השני פותחים את הקישור, לוחצים "כבר נרשמתי" ומקלידים את מספר הטלפון ואת הקוד האישי.' }),
        h('p', { class: 'small ltr', text: APP_URL }),
        S.me.phone ? null : h('p', { class: 'msg bad', text: 'עוד לא נשמר אצלך מספר טלפון, ולכן אי אפשר להיכנס ממכשיר נוסף. המנהל יכול להוסיף אותו במסך "צוות".' })
      ]));
      el.appendChild(h('div', { class: 'actions' }, [
        h('button', { class: 'btn secondary', type: 'button', text: 'רענון הנתונים', onclick: function (e) {
          var b = e.currentTarget; busy(b, true, 'מרענן…');
          (S.outbox.length ? flush() : sync(true)).then(function () { busy(b, false); toast(S.net === 'ok' ? 'הנתונים עודכנו ✓' : 'אין חיבור לשרת כרגע'); });
        } }),
        h('button', { class: 'btn secondary', type: 'button', text: 'בדיקת עדכון לאפליקציה', onclick: checkForUpdate })
      ]));
      el.appendChild(h('button', {
        class: 'danger-link', type: 'button', text: 'יציאה מהמכשיר הזה', onclick: function () {
          var warn = (S.outbox.length || S.ups.length) ? '\nשימו לב: יש שינויים או קבצים שעוד לא נשמרו בשרת, והם יימחקו.' : '';
          if (!window.confirm('לצאת מהאפליקציה במכשיר הזה?' + warn)) return;
          logoutHere();
        }
      }));
      el.appendChild(h('p', { class: 'small', text: 'גרסה ' + APP_VERSION }));
    };
  }
  function logoutHere() {
    api('logout', { pushToken: sget('pushToken', '') });
    S.outbox = []; sset('outbox', []);
    clearLocal();
    showLogin('יצאתם מהמכשיר. אפשר להיכנס שוב עם מספר הטלפון והקוד האישי.');
  }

  // ================================================================ כניסה
  var L = { step: 'code', code: '', name: '', needPhone: false, here: false };

  function showLogin(msg) {
    $('app').classList.add('hidden');
    var box = $('login');
    box.classList.remove('hidden');
    box.textContent = '';
    box.appendChild(h('img', { class: 'logo', src: 'icon-192.png', alt: '' }));
    var msgEl = h('div', { class: 'msg bad' + (msg ? '' : ' hidden'), text: msg || '' });
    function fail(text) { msgEl.textContent = text; msgEl.className = 'msg bad'; }

    if (L.step === 'code') {
      box.appendChild(h('h1', { text: 'משימות הצוות' }));
      box.appendChild(h('p', { class: 'lead', text: 'אורות התורה בת ים' }));
      if (IS_IOS && !standalone() && !L.here) {
        box.appendChild(h('div', { class: 'box' }, [
          h('h3', { text: 'קודם מתקינים את האפליקציה' }),
          h('ol', { class: 'steps' }, [
            h('li', { text: 'לוחצים על כפתור השיתוף בספארי (ריבוע עם חץ למעלה).' }),
            h('li', { text: 'בוחרים "הוסף למסך הבית" ← "הוסף".' }),
            h('li', { text: 'סוגרים את ספארי ופותחים את "משימות" מהאייקון החדש.' }),
            h('li', { text: 'שם מקלידים את קוד ההזמנה.' })
          ]),
          h('p', { class: 'small', text: 'חשוב: אם נכנסים כאן בספארי, הכניסה לא תעבור לאפליקציה המותקנת.' })
        ]));
        box.appendChild(h('button', { class: 'link-btn', type: 'button', text: 'להמשיך בספארי בכל זאת', onclick: function () { L.here = true; showLogin(); } }));
        return;
      }
      var ib = IS_ANDROID ? installBox() : null;
      if (ib) box.appendChild(ib);
      var code = h('input', { type: 'text', class: 'code-input', inputmode: 'numeric', autocomplete: 'one-time-code', maxlength: '7', placeholder: '••••••', value: L.code, 'aria-label': 'קוד הזמנה' });
      var go = h('button', { class: 'btn block', type: 'button', text: 'המשך' });
      var submit = function () {
        var c = code.value.replace(/\D/g, '');
        if (c.length !== 6) { fail('קוד ההזמנה הוא 6 ספרות.'); return; }
        busy(go, true, 'בודק…');
        api('checkInvite', { code: c }).then(function (r) {
          busy(go, false);
          if (!r.ok) { fail(errText(r)); return; }
          L.step = 'pin'; L.code = c; L.name = r.name; L.needPhone = !!r.needPhone;
          showLogin();
        });
      };
      go.addEventListener('click', submit);
      code.addEventListener('keydown', function (e) { if (e.key === 'Enter') submit(); });
      box.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'קוד הזמנה (6 ספרות, קיבלתם מהמנהל)' }), code]));
      box.appendChild(msgEl);
      box.appendChild(go);
      box.appendChild(h('div', { class: 'center', style: 'margin-top:18px' },
        h('button', { class: 'link-btn', type: 'button', text: 'כבר נרשמתי – כניסה ממכשיר נוסף', onclick: function () { L.step = 'other'; showLogin(); } })));
      return;
    }

    if (L.step === 'pin') {
      box.appendChild(h('h1', { text: 'שלום ' + L.name + '! 👋' }));
      box.appendChild(h('p', { class: 'lead', text: 'עוד צעד אחד ונכנסים.' }));
      var phone = h('input', { type: 'tel', class: 'ltr', inputmode: 'tel', placeholder: '050-1234567', autocomplete: 'tel', 'aria-label': 'מספר טלפון' });
      if (L.needPhone) box.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'מספר הטלפון הנייד שלך' }), phone]));
      var p1 = h('input', { type: 'tel', class: 'pin-input', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', 'aria-label': 'קוד אישי' });
      var p2 = h('input', { type: 'tel', class: 'pin-input', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', 'aria-label': 'אימות הקוד האישי' });
      box.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'בחרו קוד אישי של 4 ספרות' }), p1]));
      box.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'הקלידו אותו שוב' }), p2]));
      box.appendChild(h('p', { class: 'small', text: 'הקוד האישי משמש רק לכניסה ממכשיר נוסף (למשל מהמחשב). כדאי לזכור אותו.' }));
      box.appendChild(msgEl);
      var go2 = h('button', { class: 'btn block', type: 'button', text: 'כניסה' });
      go2.addEventListener('click', function () {
        if (L.needPhone && !phone.value.replace(/\D/g, '')) { fail('צריך למלא מספר טלפון.'); return; }
        if (!/^\d{4}$/.test(p1.value)) { fail(ERR.bad_pin); return; }
        if (p1.value !== p2.value) { fail('שני הקודים לא זהים. הקלידו שוב.'); p2.value = ''; return; }
        busy(go2, true, 'נכנס…');
        var req = { code: L.code, pin: p1.value, device: deviceName() };
        if (L.needPhone) req.phone = phone.value;
        api('redeem', req).then(function (r) {
          busy(go2, false);
          if (!r.ok) {
            if (r.error === 'bad_code') { L.step = 'code'; showLogin(errText(r)); return; }
            fail(errText(r));
            return;
          }
          loggedIn(r);
        });
      });
      box.appendChild(go2);
      box.appendChild(h('div', { class: 'center', style: 'margin-top:14px' },
        h('button', { class: 'link-btn', type: 'button', text: 'חזרה', onclick: function () { L.step = 'code'; showLogin(); } })));
      return;
    }

    // L.step === 'other': טלפון וקוד אישי
    box.appendChild(h('h1', { text: 'כניסה ממכשיר נוסף' }));
    box.appendChild(h('p', { class: 'lead', text: 'מקלידים את מספר הטלפון ואת הקוד האישי שבחרתם בכניסה הראשונה.' }));
    var ph = h('input', { type: 'tel', class: 'ltr', inputmode: 'tel', placeholder: '050-1234567', autocomplete: 'tel', 'aria-label': 'מספר טלפון' });
    var pin = h('input', { type: 'tel', class: 'pin-input', inputmode: 'numeric', maxlength: '4', autocomplete: 'off', 'aria-label': 'קוד אישי' });
    box.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'מספר טלפון נייד' }), ph]));
    box.appendChild(h('div', { class: 'field' }, [h('span', { class: 'lbl', text: 'קוד אישי (4 ספרות)' }), pin]));
    box.appendChild(msgEl);
    var go3 = h('button', { class: 'btn block', type: 'button', text: 'כניסה' });
    go3.addEventListener('click', function () {
      if (!ph.value.replace(/\D/g, '')) { fail('צריך למלא מספר טלפון.'); return; }
      if (!/^\d{4}$/.test(pin.value)) { fail(ERR.bad_pin); return; }
      busy(go3, true, 'נכנס…');
      api('pinLogin', { phone: ph.value, pin: pin.value, device: deviceName() }).then(function (r) {
        busy(go3, false);
        if (!r.ok) { fail(errText(r)); pin.value = ''; return; }
        loggedIn(r);
      });
    });
    box.appendChild(go3);
    box.appendChild(h('p', { class: 'small', style: 'margin-top:14px', text: 'שכחתם את הקוד? בקשו מהמנהל "קוד הזמנה חדש".' }));
    box.appendChild(h('div', { class: 'center' },
      h('button', { class: 'link-btn', type: 'button', text: 'יש לי קוד הזמנה', onclick: function () { L.step = 'code'; showLogin(); } })));
  }

  function loggedIn(r) {
    if (sget('outboxOwner', null) !== r.me.id) { S.outbox = []; sset('outbox', []); }
    S.token = r.token; sset('token', S.token);
    S.me = r.me; sset('me', S.me);
    S.data = emptyData();
    S.seen = { base: new Date().toISOString(), t: {} }; sset('seen', S.seen);
    L = { step: 'code', code: '', name: '', needPhone: false, here: false };
    derive();
    render();
    if (isScoped()) { // עובד ניקיון / עמדה: בלי משימות. עובד ניקיון: התראות (תזכורת), אם כבר אישר בטלפון הזה
      CLEAN.load(true);
      if (S.me.scope === 'clean') refreshPush();
    } else {
      sync(true).then(function () { checkHash(); checkShare(); });
      refreshPush();
    }
    toast('ברוכים הבאים, ' + S.me.name + '!');
  }

  // ================================================================ הודעות ועדכונים
  var toastT = 0;
  function toast(text, actionLabel, action) {
    var el = $('toast');
    el.textContent = '';
    el.appendChild(h('span', { text: text }));
    if (actionLabel) el.appendChild(h('button', { type: 'button', text: actionLabel, onclick: function () { hideToast(); action(); } }));
    el.classList.remove('hidden');
    clearTimeout(toastT);
    toastT = setTimeout(hideToast, actionLabel ? 6000 : 3500);
  }
  function hideToast() { $('toast').classList.add('hidden'); }

  function banner(text, onClick) {
    var b = $('banner');
    b.textContent = text;
    b.onclick = onClick;
    b.classList.remove('hidden');
  }

  var swReg = null, wantReload = false, lastSwCheck = 0;
  function showUpdateBanner() { banner('יש גרסה חדשה של האפליקציה. לחצו כאן לרענון.', applyUpdate); }
  function applyUpdate() {
    wantReload = true;
    if (swReg && swReg.waiting) swReg.waiting.postMessage('skipWaiting');
    else location.reload();
    setTimeout(function () { location.reload(); }, 4000);
  }
  function checkForUpdate() {
    if (!swReg) { toast('האפליקציה מעודכנת (גרסה ' + APP_VERSION + ')'); return; }
    swReg.update().then(function () {
      setTimeout(function () {
        if (swReg.waiting || swReg.installing) showUpdateBanner();
        else toast('האפליקציה מעודכנת (גרסה ' + APP_VERSION + ')');
      }, 1500);
    }, function () { toast('אין חיבור לבדיקת עדכון'); });
  }
  function initSW() {
    if (!('serviceWorker' in navigator) || location.protocol !== 'https:') return;
    navigator.serviceWorker.register('sw.js').then(function (reg) {
      swReg = reg;
      if (reg.waiting && navigator.serviceWorker.controller) showUpdateBanner();
      reg.addEventListener('updatefound', function () {
        var nw = reg.installing;
        if (!nw) return;
        nw.addEventListener('statechange', function () {
          if (nw.state === 'installed' && navigator.serviceWorker.controller) showUpdateBanner();
        });
      });
    }).catch(function () { /* בלי התקנה במצב לא מאובטח */ });
    navigator.serviceWorker.addEventListener('controllerchange', function () { if (wantReload) location.reload(); });
  }

  // ================================================================ קישור ישיר למשימה, שיתוף מוואטסאפ, גרירת קבצים
  function checkHash() {
    var m = /^#t=([a-z0-9]{8,40})(?:&k=([^&]*))?(?:&m=(.*))?$/i.exec(location.hash || '');
    if (!m || !S.token) return;
    try { history.replaceState(null, '', location.pathname + location.search); } catch (e) { /* לא חשוב */ }
    var dec = function (x) { try { return decodeURIComponent(x || ''); } catch (e) { return ''; } };
    openTask(m[1], m[3] ? { title: dec(m[3]), body: '', kind: dec(m[2]) } : null);
  }
  function checkShare() {
    if (!/[?&]share=1/.test(location.search) || !S.token) return;
    try { history.replaceState(null, '', location.pathname); } catch (e) { /* לא חשוב */ }
    idbGet('share', 'last').then(function (d) {
      if (!d) return;
      idbDel('share', 'last').catch(function () {});
      var contacts = [];
      var text = [d.title, d.text, d.url].filter(function (x) { return x; }).join('\n').replace(/BEGIN:VCARD[\s\S]*?END:VCARD/gi, function (v) { contacts = contacts.concat(parseVcard(v)); return ''; }).trim();
      var p = parsePasted(text);
      var all = (d.files || []).map(function (f) { return f.blob || f; });
      var cards = all.filter(isVcf), files = all.filter(function (f) { return !isVcf(f); });
      Promise.all(cards.map(function (f) { return f.text().then(parseVcard).catch(function () { return []; }); })).then(function (lists) {
        lists.forEach(function (l) { contacts = contacts.concat(l); });
        return Promise.all(files.map(function (f) { return makeAttachment(f).catch(function () { return null; }); }));
      }).then(function (atts) {
        openSheet(editSheet(null, { title: p.title, note: p.note, files: atts.filter(function (a) { return a; }), contacts: contacts.slice(0, MAX_CONTACTS), source: 'share' }));
      });
    }).catch(function () {});
  }
  function initDrop() {
    var box = $('sheetBox');
    var dropInfo = function () { var t = topSheet(); return t ? { target: t.node && t.node.dropTarget, taskId: t.b.taskId } : {}; };
    box.addEventListener('dragover', function (e) { var d = dropInfo(); if (d.target || d.taskId) { e.preventDefault(); box.classList.add('drop'); } });
    box.addEventListener('dragleave', function () { box.classList.remove('drop'); });
    box.addEventListener('drop', function (e) {
      box.classList.remove('drop');
      var files = Array.prototype.slice.call((e.dataTransfer && e.dataTransfer.files) || []);
      if (!files.length) return;
      e.preventDefault();
      var d = dropInfo();
      files.forEach(function (f) {
        makeAttachment(f).then(function (a) {
          if (d.target) d.target(a);
          else if (d.taskId) { queueUpload(d.taskId, a); toast('הקובץ נוסף ✓'); }
        }, function (er) { toast(er.message); });
      });
    });
  }

  // ================================================================ הפעלה
  function init() {
    if (S.outbox.length && sget('outboxOwner', null) !== (S.me && S.me.id)) { S.outbox = []; sset('outbox', []); }
    if (S.token && !S.seen) { S.seen = { base: new Date().toISOString(), t: {} }; sset('seen', S.seen); }
    if (window.CLEAN) CLEAN.setup({ // מעקב ניקיון (clean.js) מקבל את הכלים של האפליקציה
      h: h, $: $, api: api, sget: sget, sset: sset, sdel: sdel, rid: rid, S: S,
      openSheet: openSheet, replaceSheet: replaceSheet, closeSheet: closeSheet, sheetHead: sheetHead, toast: toast, busy: busy, errText: errText, copyText: copyText,
      today: today, addDays: addDays, dateOf: dateOf, dayDiff: dayDiff, shortDate: shortDate, hebDate: hebDate, DAYS: DAYS,
      render: render, lostLogin: lostLogin, logout: logoutHere, firstName: firstName, prettyPhone: prettyPhone,
      installBox: installBox, checkForUpdate: checkForUpdate, APP_URL: APP_URL, version: APP_VERSION,
      enablePush: enablePush, pushHere: pushHere, testPush: testPush
    });
    if (window.PAINT) PAINT.setup({ // דף צבע (paint.js) בתוך לשונית התחזוקה
      h: h, api: api, sget: sget, sset: sset, sdel: sdel, S: S, render: render, lostLogin: lostLogin, sync: sync,
      openSheet: openSheet, closeSheet: closeSheet, sheetHead: sheetHead, live: live, toast: toast, busy: busy, errText: errText,
      today: today, firstName: firstName, uname: uname, openTask: openTask, laterField: laterField
    });
    if (window.SHABUSH) SHABUSH.setup({ // שבושים (shabush.js): לשונית הגיוס
      h: h, api: api, sget: sget, sset: sset, sdel: sdel, S: S, render: render, lostLogin: lostLogin,
      openSheet: openSheet, replaceSheet: replaceSheet, closeSheet: closeSheet, closeAll: closeAll, sheetHead: sheetHead, live: live, toast: toast, busy: busy, errText: errText,
      today: today, hebDate: hebDate, firstName: firstName, prettyPhone: prettyPhone
    });
    derive();
    $('fab').addEventListener('click', function () {
      if (S.tab === 'shabush') { SHABUSH.add(); return; }
      if (S.tab === 'notes') { openNote(null, 'text'); return; }
      if (S.tab === 'projects') { openSheet(projEditSheet(null)); return; }
      openSheet(editSheet(null, S.tab.indexOf('w:') === 0 ? { assigneeId: S.tab.slice(2) } : null));
    });
    $('btnNotes').addEventListener('click', function () { // פתקים: לחיצה נוספת מחזירה ללשונית הקודמת
      if (S.tab === 'notes') S.tab = S.prevTab || 'mine';
      else { if (S.tab !== 'projects') S.prevTab = S.tab; S.tab = 'notes'; }
      sset('tab', S.tab);
      render();
      window.scrollTo(0, 0);
    });
    $('btnProj').addEventListener('click', function () { // פרויקטים: לחיצה נוספת מחזירה ללשונית הקודמת
      if (S.tab === 'projects') S.tab = S.prevTab || 'mine';
      else { if (S.tab !== 'notes') S.prevTab = S.tab; S.tab = 'projects'; }
      sset('tab', S.tab);
      render();
      window.scrollTo(0, 0);
    });
    $('btnSettings').addEventListener('click', function () { openSheet(isScoped() ? CLEAN.settingsSheet() : settingsSheet()); });
    $('syncState').addEventListener('click', function () {
      if (S.outbox.length) { flush(); toast('מנסים לשמור שוב. השינויים שמורים בטלפון ולא יאבדו.'); }
      else { sync(true); processUploads(); }
    });
    $('sheetWrap').addEventListener('click', function (e) { if (e.target === $('sheetWrap')) closeSheet(); });
    // כשהמקלדת נפתחת, החלון מתכווץ לחלק הגלוי של המסך, כך שאפשר לגלול בו עד הסוף
    var vv = window.visualViewport;
    if (vv) {
      var fitSheet = function (e) {
        var w = $('sheetWrap');
        w.style.top = vv.offsetTop + 'px';
        w.style.height = vv.height + 'px';
        w.style.bottom = 'auto';
        if (NE && NE.resize) NE.resize(); // פתק פתוח: תיבת הטקסט מתאימה את עצמה למקלדת
        var a = document.activeElement;
        if (e && e.type === 'resize' && a && w.contains(a) && /^(INPUT|TEXTAREA|SELECT)$/.test(a.tagName)) {
          setTimeout(function () { try { a.scrollIntoView({ block: 'nearest' }); } catch (x) { /* לא חשוב */ } }, 50);
        }
      };
      vv.addEventListener('resize', fitSheet);
      vv.addEventListener('scroll', fitSheet);
      fitSheet();
    }
    initDrop();
    document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && stack.length) closeSheet(); });
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { if (NE) NE.commit(true); return; } // יוצאים מהאפליקציה באמצע כתיבת פתק: נשמר
      tick();
      render(); // "היום" ו"פתוחה כבר" מתעדכנים
      if (swReg && Date.now() - lastSwCheck > 30 * 60000) { lastSwCheck = Date.now(); swReg.update().catch(function () {}); }
    });
    window.addEventListener('online', function () { tick(); processUploads(); });
    window.addEventListener('hashchange', checkHash);
    if ('serviceWorker' in navigator) { // לחיצה על התראה כשהאפליקציה כבר פתוחה: פותחים את המשימה בלי לטעון מחדש
      navigator.serviceWorker.addEventListener('message', function (e) {
        var m = e.data || {};
        if (!S.token || !(m.openTask || m.note)) return;
        if (m.openTask) openTask(m.openTask, m.note); // ישר למשימה, עם מה שהתעדכן
        else if (m.note && m.note.title) toast(m.note.title + (m.note.body ? ': ' + m.note.body : ''));
      });
    }
    setInterval(function () { if (!document.hidden) tick(); }, 60000);
    render();
    initSW();
    if (S.token) {
      if (!isScoped()) restoreNoteDraft();
      tick();
      if (!isScoped()) {
        processUploads();
        refreshPush();
        checkHash();
        checkShare();
      } else if (S.me && S.me.scope === 'clean') refreshPush();
    }
    window.TT = { S: S, V: V, flush: flush, sync: sync, version: APP_VERSION, parsePasted: parsePasted, acceptLate: acceptLate, makeAttachment: makeAttachment, queueUpload: queueUpload, ruleText: ruleText, hebParts: hebParts, openTask: openTask, render: render, cal: { parseIcs: parseIcs, items: calItems, unzip: unzipIcs, id: calId }, ct: { vcard: parseVcard, intl: intlPhone, wa: waNumber, text: contactsText, share: checkShare }, notes: { open: openNote, editor: function () { return NE; }, toItems: noteToItems, restore: restoreNoteDraft } };
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', init);
  else init();
})();
