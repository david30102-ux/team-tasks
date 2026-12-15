/* מעקב ניקיון – המסך (קובץ נפרד מהמשימות). נטען לפני app.js; app.js מפעיל אותו עם הכלים שלו (CLEAN.setup).
 * שלושה מצבים:
 *  - אחראי ניקיון (מנהל / מי שהמנהל הוסיף): לשונית "🧹 ניקיון" באפליקציית המשימות – היום, שליטה, משימות, דף שבועי, טבלה, מפה, תכנית, עובדים.
 *  - עובד ניקיון עם אפליקציה (scope=clean): רק הרשימה שלו, עם כפתור גדול "בוצע".
 *  - עמדה (scope=kiosk, טלפון המשרד): בוחרים עובד ומסמנים בשבילו.
 * כל טקסט בעברית, מימין לשמאל. */
(function () {
  'use strict';

  var U = null, h = null;
  var C = {
    data: null, loading: false, loadP: null, lastLoad: 0, err: '',
    q: [], sending: false, net: 'ok',
    sub: 'today', date: '', mapMode: 'day', planW: '', wDate: '', kioskW: '', kioskT: 0, ix: null,
    wk: '', tSel: {}, tDone: false, tFromDay: false, // הדף השבועי: תחילת השבוע שמוצג. משימות: מה נבחר לשיבוץ, והאם הגיעו ממסך היום
    tb: { b: '', w: '', miss: false }, // הטבלה: סינון (בניין, עובד, רק מה שחסר)
    bd: { b: '', w: '', miss: false } // מסך השליטה: סינון (בניין, עובד, רק מה שלא בוצע)
  };
  var DAYN = ['ראשון', 'שני', 'שלישי', 'רביעי', 'חמישי', 'שישי', 'מוצאי שבת'];
  var DAYL = ['א׳', 'ב׳', 'ג׳', 'ד׳', 'ה׳', 'ו׳', 'מוצ״ש'];
  var MODE = { app: '📱 עם אפליקציה', kiosk: '🏢 מסמן בעמדה', info: '📌 קבוע, לא מסמן' };
  var SHIFT_RANK = { 'בוקר': 1, 'צהריים': 2, 'ערב': 3 };
  var ERR = {
    bad_date: 'התאריך לא תקין.', too_old: 'אי אפשר לסמן יום ישן כל כך.', bad_day: 'הפריט לא שייך ליום הזה.',
    bad_worker: 'צריך לבחור עובד פעיל.', no_building: 'צריך לבחור בניין.', dup_place: 'כבר יש מקום בשם הזה באותו בניין וקומה.',
    bad_mode: 'קוד הזמנה יש רק לעובד "עם אפליקציה".', no_title: 'צריך לכתוב מה עושים.', no_name: 'צריך למלא שם.',
    forbidden: 'אין לכם הרשאה לפעולה הזו.', not_found: 'הפריט לא נמצא (אולי נמחק). רעננו את המסך.',
    already_done: 'הפריט כבר סומן כבוצע ביום הזה.', already_moved: 'כבר יש בקשה להעביר את הפריט הזה.', moved: 'הפריט הועבר ליום אחר.',
    to_passed: 'היום שאליו ביקשו להעביר כבר עבר. אפשר להעביר בעצמכם ליום אחר.', not_pending: 'הבקשה כבר טופלה. רעננו את המסך.',
    task_taken: 'אחת המשימות כבר שובצה או נמחקה. הרשימה עודכנה – בדקו ונסו שוב.',
    changed: 'התא השתנה בינתיים (מישהו אחר ערך אותו). הטבלה עודכנה – בדקו ונסו שוב.',
    bad_time: 'השעה לא תקינה (אי אפשר לבחור שעה שעוד לא הגיעה).'
  };
  var KIND = { '': '🧹 ניקיון', order: '🧺 סדר' };
  function errText(r) { return ERR[r && r.error] || U.errText(r); }

  // ================================================================ הפעלה
  function setup(ui) {
    U = ui; h = ui.h;
    C.data = U.sget('clData', null);
    C.q = U.sget('clQ', []);
    C.sub = U.sget('clSub', 'today');
    C.mapMode = U.sget('clMap', 'day');
    index();
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    [700, 1100].forEach(function (px) { // סיבוב הטלפון / שינוי גודל החלון: הטבלאות נבנות מחדש לרוחב החדש
      var mq = window.matchMedia('(max-width: ' + px + 'px)');
      if (mq.addEventListener) mq.addEventListener('change', function () { if (C.sub === 'table' || C.sub === 'board') rerender(); });
    });
    window.addEventListener('online', function () { if (U.S.token) flushQ(); });
  }
  function clear() {
    C.data = null; C.q = []; C.ix = null; C.kioskW = ''; C.wDate = ''; C.date = ''; C.wk = ''; C.tSel = {};
    ['clData', 'clQ', 'clTaskW', 'clWkW'].forEach(U.sdel);
  }
  function scoped() { return !!(U.S.me && U.S.me.scope); }
  function rerender() { if (U.S.token && U.S.me) U.render(); }

  // ================================================================ נתונים
  function D() { return C.data || { places: [], workers: [], items: [], extras: [], marks: [], notes: [], moves: [], holy: [], names: {} }; }
  function index() {
    var d = D(), ix = { place: {}, worker: {}, ref: {}, buildings: [] };
    d.places.slice().sort(function (a, b) { return a.o - b.o; }).forEach(function (p) {
      ix.place[p.id] = p;
      if (ix.buildings.indexOf(p.b) < 0) ix.buildings.push(p.b);
    });
    d.workers.forEach(function (w) { ix.worker[w.id] = w; });
    (d.old || []).forEach(function (i) { ix.ref[i.id] = i; }); // פריטים שנסגרו: בשביל הסימונים של ימים שעברו
    d.items.forEach(function (i) { ix.ref[i.id] = i; });
    d.extras.forEach(function (x) { ix.ref[x.id] = x; });
    C.ix = ix;
  }
  function place(id) { return C.ix.place[id] || null; }
  /** המקומות לפי בניין ולפי קומה (בסדר שבו הם מופיעים), כך שמקום חדש נכנס לקומה שלו. */
  function grouped() {
    var ps = D().places.slice().sort(function (a, b) { return a.o - b.o; });
    return C.ix.buildings.map(function (b) {
      var inB = ps.filter(function (p) { return p.b === b; }), floors = [];
      inB.forEach(function (p) { if (floors.indexOf(p.f) < 0) floors.push(p.f); });
      return { b: b, floors: floors.map(function (f) { return { f: f, list: inB.filter(function (p) { return p.f === f; }) }; }) };
    });
  }
  function worker(id) { return C.ix.worker[id] || null; }
  function workersSorted(all) {
    return D().workers.filter(function (w) { return all || w.active; }).sort(function (a, b) { return (b.active - a.active) || (a.o - b.o); });
  }
  function setData(r) {
    var d = {};
    ['ver', 'today', 'from', 'mode', 'places', 'workers', 'items', 'old', 'tasks', 'extras', 'marks', 'notes', 'moves', 'holy', 'me', 'admins', 'isManager', 'names', 'users', 'kiosk'].forEach(function (k) { if (r[k] !== undefined) d[k] = r[k]; });
    C.data = d;
    U.sset('clData', d);
    index();
  }
  function load(force) {
    if (C.loading) return C.loadP;
    C.loading = true;
    var d = C.data;
    C.loadP = U.api('cleanData', { since: !force && d ? d.ver : '', day: d ? d.today : '' }).then(function (r) {
      C.loading = false;
      C.lastLoad = Date.now();
      var was = C.err + '|' + C.net, changed = false;
      if (r.ok) { C.err = ''; C.net = 'ok'; if (!r.same) { setData(r); changed = true; } }
      else if (r.error === 'auth') { U.lostLogin(); return; }
      else if (r.error === 'network') C.net = 'off';
      else C.err = r.error;
      if (changed || was !== C.err + '|' + C.net) rerender();
    });
    return C.loadP;
  }
  function tick() {
    if (!U.S.token) return;
    if (C.q.length) flushQ();
    load();
  }

  // ---------------------------------------------------------------- תאריכים
  function td() { return U.today(); }
  function dow(s) { return U.dateOf(s).getDay(); }
  function isHoly(s) { return (D().holy || []).indexOf(s) >= 0; }
  function dayName(s) { var g = dow(s); return g === 6 ? 'מוצ״ש' : 'יום ' + U.DAYS[g]; }
  function dayLabel(s) {
    var n = U.dayDiff(s, td());
    var rel = n === 0 ? 'היום' : n === 1 ? 'אתמול' : n === -1 ? 'מחר' : '';
    return (rel ? rel + ' · ' : '') + dayName(s) + ' ' + U.shortDate(s);
  }

  // ---------------------------------------------------------------- מה מתוכנן, מה בוצע
  /** מיון לפי משמרת; כותרות אחרות (למשל קומה בסדר) נשארות יחד, לפי הסדר שבו הופיעו. */
  function sortItems(list) {
    var first = {};
    list.forEach(function (e) { var k = e.s || ''; if (!(k in first) || e.o < first[k]) first[k] = e.o; });
    return list.sort(function (a, b) { return ((SHIFT_RANK[a.s] || 0) - (SHIFT_RANK[b.s] || 0)) || (first[a.s || ''] - first[b.s || '']) || (a.o - b.o); });
  }
  /** מה צריך לעשות עובד ביום מסוים: פריטי התכנית של היום בשבוע + משימות חד־פעמיות לאותו תאריך. בחג – כלום. */
  function expected(date, wid) {
    if (isHoly(date)) return [];
    var g = dow(date), out = [], MV = movesMap();
    D().items.concat(D().old || []).forEach(function (i) {
      if (i.w !== wid || i.d !== g || (i.fr && date < i.fr) || (i.to && date >= i.to)) return; // fr–to: התקופה שבה הפריט בתוקף
      var m = MV[i.id + '|' + date], e = { ref: i.id, t: i.t, s: i.s, p: i.p, opt: i.opt, o: i.o, w: wid };
      if (m && m.st === 'approved') e.moved = m; else if (m) e.move = m;
      out.push(e);
    });
    sortItems(out);
    D().extras.forEach(function (x) {
      if (x.w !== wid || x.date !== date) return;
      var m = MV[x.id + '|' + date], e = { ref: x.id, t: x.t, s: '', p: x.p, opt: false, o: 999, w: wid, extra: x };
      if (m && m.st !== 'approved') e.move = m;
      out.push(e);
    });
    return out;
  }
  /** העברות לפי פריט ויום המקור (האחרונה). בקשות שמחכות – גם לפי מזהה. */
  function movesMap() {
    var m = {};
    (D().moves || []).slice().sort(function (a, b) { return a.at < b.at ? -1 : 1; }).forEach(function (v) { m[v.ref + '|' + v.from] = v; });
    return m;
  }
  function pendingMoves() { return (D().moves || []).filter(function (v) { return v.st === 'pending'; }).sort(function (a, b) { return a.at < b.at ? -1 : 1; }); }
  function refTitle(ref) { var e = C.ix.ref[ref]; return e ? e.t : ''; }
  /** "היום" / "מחר" / "יום ג׳ 15.12" */
  function dayShort(s) {
    var n = U.dayDiff(s, td());
    if (n === 0) return 'היום';
    if (n === -1) return 'מחר';
    if (n === 1) return 'אתמול';
    var g = dow(s);
    return (g === 6 ? 'מוצ״ש' : 'יום ' + DAYL[g]) + ' ' + U.shortDate(s);
  }
  /** הסימונים מהשרת, יחד עם מה שעוד ממתין לשליחה. st: done (בוצע) / notdone ("לא ביצעתי"). */
  function marks() {
    var m = {};
    D().marks.forEach(function (x) { m[x.date + '|' + x.ref] = x; });
    C.q.forEach(function (x) {
      var k = x.date + '|' + x.ref;
      if (x.st === 'done' || x.st === 'notdone') m[k] = { date: x.date, ref: x.ref, w: x.w, st: x.st, da: x.da || '', at: x.at || '', pending: true, by: U.S.me ? U.S.me.id : '' };
      else if (x.st === 'undo') delete m[k];
    });
    return m;
  }
  function isDone(m) { return !!m && m.st !== 'notdone'; }
  function isNo(m) { return !!m && m.st === 'notdone'; }
  /** עובד סדר: כל פריט נפתח לחלון עם פירוט, ומסמנים בו "ביצעתי" (עם שעה) או "לא ביצעתי". */
  function isOrder(e) { var w = worker(e.w); return !!w && w.kind === 'order'; }
  /** הפירוט של המקומות בפריט (מה צריך לעשות). */
  function details(e) {
    var ps = (e.p || []).map(place).filter(function (p) { return p && p.det; });
    return ps.map(function (p) { return ps.length > 1 || p.n !== e.t ? p.n + ': ' + p.det : p.det; });
  }
  function p2(n) { return (n < 10 ? '0' : '') + n; }
  function ymdOf(d) { return d.getFullYear() + '-' + p2(d.getMonth() + 1) + '-' + p2(d.getDate()); }
  function hmNow() { var d = new Date(); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }
  function minOf(hm) { var p = String(hm).split(':'); return Number(p[0]) * 60 + Number(p[1]); }
  /** מתי בוצע: "08:40", או "בוצע 08:40 · סומן 09:15" כשסימנו מאוחר יותר. */
  function markTime(m) {
    if (!m) return '';
    var at = m.at ? timeOf(m.at) : '', atDay = m.at ? ymdOf(new Date(m.at)) : '';
    var late = atDay && atDay !== m.date ? ' (' + U.shortDate(atDay) + ')' : '';
    if (!m.da) return at + late;
    if (!at || (!late && Math.abs(minOf(m.da) - minOf(at)) <= 5)) return m.da;
    return 'בוצע ' + m.da + ' · סומן ' + at + late;
  }
  /** ההערות (פריט ביום מסוים), יחד עם מה שעוד ממתין לשליחה. */
  function notes() {
    var n = {};
    (D().notes || []).forEach(function (x) { n[x.date + '|' + x.ref] = x; });
    C.q.forEach(function (x) {
      if (x.st !== 'note') return;
      var k = x.date + '|' + x.ref;
      if (x.text) n[k] = { date: x.date, ref: x.ref, w: x.w, text: x.text, pending: true };
      else delete n[k];
    });
    return n;
  }
  function progress(list, M, date) {
    var need = list.filter(function (e) { return !e.opt && !e.moved; });
    var done = need.filter(function (e) { return isDone(M[date + '|' + e.ref]); }).length;
    var no = need.filter(function (e) { return isNo(M[date + '|' + e.ref]); }).length;
    return { n: need.length, done: done, no: no };
  }
  function placeNames(ids) { return (ids || []).map(function (id) { var p = place(id); return p ? p.n : ''; }).filter(function (x) { return x; }); }

  // ---------------------------------------------------------------- סימון (בתור, כך שלא נאבד בלי רשת)
  function toggle(date, e, M) {
    var done = isDone(M[date + '|' + e.ref]);
    setMark(date, e, done ? 'undo' : 'done');
    if (!done) U.toast(CHEERS[Math.floor(Math.random() * CHEERS.length)]);
  }
  /** המצב שהשרת יודע (כולל מה שכבר בדרך אליו): '' / done / notdone. */
  function baseState(date, ref) {
    var s = '';
    D().marks.forEach(function (x) { if (x.date === date && x.ref === ref) s = x.st || 'done'; });
    C.q.forEach(function (x) { if (x.inflight && x.date === date && x.ref === ref && x.st !== 'note') s = x.st === 'undo' ? '' : x.st; });
    return s;
  }
  /** סימון: done (da = השעה שבה בוצע; now = "ביצעתי עכשיו") / notdone / undo. סימון קודם שעוד לא נשלח – מוחלף. */
  function setMark(date, e, st, da, now) {
    C.q = C.q.filter(function (x) { return !(x.date === date && x.ref === e.ref && x.st !== 'note' && !x.inflight); });
    if ((st === 'undo' ? '' : st) !== baseState(date, e.ref)) C.q.push({ id: U.rid(), date: date, ref: e.ref, w: e.w, st: st, da: da || '', now: !!now, at: new Date().toISOString() });
    saveQ();
    rerender();
    flushQ();
  }
  /** הערה על פריט ביום מסוים. טקסט ריק = מחיקה. נכנסת לאותו תור של הסימונים. */
  function setNote(date, e, text) {
    C.q = C.q.filter(function (x) { return !(x.st === 'note' && x.date === date && x.ref === e.ref && !x.inflight); });
    C.q.push({ id: U.rid(), date: date, ref: e.ref, w: e.w, st: 'note', text: text });
    saveQ();
    U.toast(text ? 'ההערה נשמרה ✓' : 'ההערה נמחקה');
    rerender();
    flushQ();
  }
  var CHEERS = ['✓ בוצע, תודה!', '✓ יישר כח!', '✓ כל הכבוד!', '✓ מצוין!'];
  function qItem(x) {
    var o = { id: x.id, date: x.date, ref: x.ref, w: x.w, st: x.st };
    if (x.st === 'note') o.text = x.text;
    if (x.st === 'done' || x.st === 'notdone') { o.at = x.at || ''; if (x.da) o.da = x.da; if (x.now) o.now = true; }
    return o;
  }
  function saveQ() { U.sset('clQ', C.q.map(qItem)); }
  function flushQ() {
    if (C.sending || !C.q.length || !U.S.token) return Promise.resolve();
    C.sending = true;
    var batch = C.q.slice(0, 60);
    batch.forEach(function (x) { x.inflight = true; });
    return U.api('cleanMark', { marks: batch.map(qItem) }).then(function (r) {
      C.sending = false;
      var ids = {};
      batch.forEach(function (x) { ids[x.id] = 1; delete x.inflight; });
      if (r.ok) {
        C.net = 'ok';
        C.q = C.q.filter(function (x) { return !ids[x.id]; });
        saveQ();
        setData(r);
        var bad = (r.results || []).filter(function (x) { return !x.ok; });
        if (bad.length) U.toast('לא נשמר: ' + errText(bad[0]));
        rerender();
        if (C.q.length) flushQ();
        return;
      }
      if (r.error === 'auth') { U.lostLogin(); return; }
      if (r.error === 'network' || r.error === 'busy') { C.net = 'off'; rerender(); return; } // נשאר בתור, ננסה שוב
      C.q = C.q.filter(function (x) { return !ids[x.id]; });
      saveQ();
      U.toast('לא נשמר: ' + errText(r));
      rerender();
    });
  }
  function qBar(el) {
    if (!C.q.length) { if (C.net === 'off') el.appendChild(h('div', { class: 'cl-qbar', text: 'אין חיבור לשרת כרגע. מה שמוצג נשמר מהפעם הקודמת.' })); return; }
    el.appendChild(h('div', { class: 'cl-qbar', text: '⏳ ' + (C.q.length === 1 ? 'עדכון אחד ממתין' : C.q.length + ' עדכונים ממתינים') + ' לשמירה' + (C.net === 'off' ? ' (אין חיבור – נשמר בטלפון ויישלח לבד)' : '…') }));
  }

  // ================================================================ רשימת יום של עובד (עובד בעצמו / עמדה / אחראי)
  function entryRow(date, e, M, N, onTap, compact, canMark, canSide) {
    if (e.moved) onTap = function () { U.toast('הפריט הועבר ל' + dayShort(e.moved.to) + '.'); };
    var mk = M[date + '|' + e.ref], done = isDone(mk), no = isNo(mk), pend = !!mk && mk.pending, ord = isOrder(e);
    var nt = N[date + '|' + e.ref];
    var names = placeNames(e.p);
    var meta = [];
    if (no) meta.push(h('span', { class: 'chip cl-no', text: '✗ לא בוצע' }));
    if (ord && done && !compact) meta.push(h('span', { class: 'chip cl-time', text: '🕘 ' + markTime(mk) }));
    if (e.extra && e.extra.mf) meta.push(h('span', { class: 'chip cl-extra', text: '↪ הועבר מ' + dayShort(e.extra.mf) }));
    else if (e.extra) meta.push(h('span', { class: 'chip cl-extra', text: '⭐ משימה נוספת' }));
    if (e.moved) meta.push(h('span', { class: 'chip cl-moved', text: '↪ הועבר ל' + dayShort(e.moved.to) }));
    if (e.move && e.move.st === 'pending') meta.push(h('span', { class: 'chip cl-pend', text: '⏳ בקשה להעביר ל' + dayShort(e.move.to) + ' – מחכה לאישור' }));
    if (e.move && e.move.st === 'rejected') meta.push(h('span', { class: 'chip cl-rej', text: '✗ ההעברה ל' + dayShort(e.move.to) + ' לא אושרה' }));
    if (e.opt) meta.push(h('span', { class: 'chip', text: 'לפי הצורך' }));
    if (names.length && !(names.length === 1 && names[0] === e.t)) meta.push(h('span', { class: 'chip', text: '📍 ' + names.join(' · ') }));
    if (e.extra && e.extra.note) meta.push(h('span', { class: 'chip', text: 'ℹ️ ' + e.extra.note }));
    if (pend) meta.push(h('span', { class: 'chip cl-pend', text: '⏳ ממתין לשמירה' }));
    var item = h('button', {
      class: 'cl-item' + (done ? ' done' : '') + (no ? ' notdone' : '') + (e.moved ? ' moved' : '') + (compact ? ' compact' : '') + (ord ? ' order' : ''), type: 'button', 'data-ref': e.ref, 'aria-pressed': done ? 'true' : 'false',
      onclick: onTap
    }, [
      h('span', { class: 'ring', text: done ? '✓' : no ? '✗' : e.moved ? '↪' : '' }),
      h('span', { class: 'cl-b' }, [
        h('span', { class: 'cl-t', text: e.t }),
        meta.length ? h('span', { class: 'cl-m' }, meta) : null,
        nt ? h('span', { class: 'cl-note', text: '📝 ' + nt.text + (nt.pending ? ' ⏳' : '') }) : null
      ]),
      ord ? h('span', { class: 'chev', text: '‹' }) : null
    ]);
    return h('div', { class: 'cl-row' + (compact ? ' compact' : '') }, [
      item,
      canSide ? h('button', { class: 'cl-note-btn' + (nt || e.move || e.moved ? ' has' : ''), type: 'button', 'data-note': e.ref, 'aria-label': 'הערה או העברה ליום אחר',
        onclick: function () { U.openSheet(noteSheet(date, e)); } }, [h('span', { text: '📝' }), h('small', { text: 'הערה' }), h('small', { text: 'העברה' })]) : null
    ]);
  }
  /** הרשימה של יום אחד, מחולקת למשמרות. canMark=false לתאריך עתידי. */
  function dayList(el, date, list, M, canMark, onToggle, compact) {
    if (isHoly(date)) { el.appendChild(h('div', { class: 'empty' }, [h('div', { class: 'big', text: '🕯️' }), 'חג – אין ניקיון מתוכנן.'])); return; }
    if (!list.length) { el.appendChild(h('div', { class: 'empty' }, [h('div', { class: 'big', text: '☀️' }), 'אין ניקיון מתוכנן ליום הזה.'])); return; }
    var shifts = list.some(function (e) { return e.s; });
    var cur = null, ul = null, N = notes();
    list.forEach(function (e) {
      var key = e.extra ? 'נוסף' : (e.s || '');
      if (!ul || (shifts && key !== cur)) {
        if (shifts) el.appendChild(h('div', { class: 'cl-shift', text: e.extra ? '⭐ משימות נוספות' : (e.s ? (SHIFT_RANK[e.s] ? 'משמרת ' + e.s : e.s) : 'כללי') }));
        ul = h('div', { class: 'cl-list' });
        el.appendChild(ul);
        cur = key;
      }
      // עובד סדר: לחיצה פותחת את הפירוט, ושם מסמנים. ניקיון: לחיצה = בוצע, והכפתור שבצד = הערה / לא בוצע / העברה.
      var tap = isOrder(e) ? function () { U.openSheet(noteSheet(date, e)); } : canMark ? function () { onToggle(e); } : function () { U.toast('אי אפשר לסמן יום שעוד לא הגיע.'); };
      ul.appendChild(entryRow(date, e, M, N, tap, compact, canMark, !isOrder(e) && (canMark || date > td())));
    });
  }
  function progressBox(p, past) {
    if (!p.n) return null;
    var all = p.done >= p.n;
    return h('div', { class: 'cl-progress' }, [
      h('div', { class: 'cl-prog' }, h('span', { style: 'width:' + Math.round(100 * p.done / p.n) + '%' })),
      h('div', { class: 'cl-prog-t' + (all ? ' ok-text' : ''), text: all ? '✓ הכל בוצע (' + p.n + '). ' + (past ? 'תודה!' : 'כל הכבוד! 👏') : 'בוצעו ' + p.done + ' מתוך ' + p.n + (p.no ? ' · ✗ לא בוצעו ' + p.no : '') })
    ]);
  }
  /** שבב לכל יום מהשבוע האחרון שיש בו משהו (תמיד גם "היום"), עם כמה בוצע. */
  function dayChips(el, wid, sel, M, onPick) {
    var row = h('div', { class: 'cl-days' });
    for (var k = 0; k <= 6; k++) {
      var d = U.addDays(td(), -k), list = expected(d, wid);
      if (k && !list.length) continue;
      var p = progress(list, M, d);
      (function (d) {
        row.appendChild(h('button', { class: 'opt cl-day' + (d === sel ? ' on' : '') + (p.n && p.done >= p.n ? ' all' : ''), type: 'button', 'data-date': d, onclick: function () { onPick(d); } }, [
          h('span', { class: 'cl-day-n', text: k === 0 ? 'היום' : k === 1 ? 'אתמול' : dayName(d).replace('יום ', '') }),
          h('span', { class: 'cl-day-c', text: p.n ? p.done + '/' + p.n : '–' })
        ]));
      })(d);
    }
    el.appendChild(row);
  }
  function workerDay(el, w) {
    var M = marks();
    if (!C.wDate || U.dayDiff(C.wDate, td()) > 6 || C.wDate > td()) C.wDate = td();
    var date = C.wDate;
    dayChips(el, w.id, date, M, function (d) { C.wDate = d; rerender(); });
    var list = expected(date, w.id);
    if (date !== td()) el.appendChild(h('div', { class: 'cl-past', text: 'מסמנים בשביל ' + dayLabel(date) }));
    var pb = progressBox(progress(list, M, date), date !== td());
    if (pb) el.appendChild(pb);
    dayList(el, date, list, M, true, function (e) { toggle(date, e, marks()); });
  }

  // ================================================================ עובד ניקיון עם אפליקציה
  function renderScoped() {
    var el = U.$('view');
    el.textContent = '';
    var bn = document.querySelector('.top .brandname'), me = C.data && C.data.me ? worker(C.data.me) : null;
    if (bn) bn.textContent = me && me.kind === 'order' ? 'סדר' : 'ניקיון';
    if (!C.data || C.data.mode === 'admin') {
      el.appendChild(h('div', { class: 'empty' }, [h('div', { class: 'big', text: '🧹' }), C.err ? errText({ error: C.err }) : 'טוען…']));
      if (!C.loading) load(true);
      return;
    }
    if (Date.now() - C.lastLoad > 60000 && !C.loading) load();
    qBar(el);
    if (U.S.me.scope === 'kiosk') { viewKiosk(el); return; }
    var w = worker(D().me);
    if (!w) { el.appendChild(h('div', { class: 'empty', text: 'הרשימה שלך לא נמצאה. פנו לאחראי הניקיון.' })); return; }
    el.appendChild(helloCard('שלום ' + U.firstName(w.name) + ' 👋', w));
    if (w.until && !U.pushHere()) el.appendChild(h('div', { class: 'box cl-push' }, [ // בלי התראות – התזכורת לא תגיע
      h('p', { text: '🔔 כדי לקבל תזכורת לפני ' + w.until + ', צריך להפעיל התראות בטלפון.' }),
      h('button', { class: 'btn small-btn', type: 'button', text: 'הפעלת התראות', onclick: function (ev) { U.enablePush(ev.currentTarget); } })
    ]));
    workerDay(el, w);
  }
  function helloCard(title, w) {
    var d = new Date(), ord = w && w.kind === 'order';
    return h('div', { class: 'today-card' }, [
      h('div', { class: 'cl-hello', text: title }),
      h('div', { class: 'today-date', text: 'יום ' + U.DAYS[d.getDay()] + ' · ' + U.hebDate(d.toISOString()) + ' · ' + U.shortDate(td()) }),
      w && w.until ? h('div', { class: 'cl-until', text: '⏰ עד ' + w.until }) : null,
      h('div', { class: 'small', text: ord ? 'לוחצים על כל מקום, רואים מה צריך לעשות בו, ומסמנים "ביצעתי" או "לא ביצעתי".' : 'לוחצים על כל מה שסיימתם. לחיצה נוספת מבטלת.' })
    ]);
  }

  // ================================================================ עמדה (טלפון המשרד)
  function viewKiosk(el) {
    clearTimeout(C.kioskT);
    var w = C.kioskW && worker(C.kioskW);
    if (w) {
      C.kioskT = setTimeout(function () { C.kioskW = ''; C.wDate = ''; rerender(); }, 3 * 60000); // אחרי 3 דקות בלי פעולה – חזרה לרשימת העובדים
      el.appendChild(h('div', { class: 'cl-kiosk-top' }, [
        h('button', { class: 'btn secondary small-btn', type: 'button', text: '→ חזרה לרשימת העובדים', onclick: function () { C.kioskW = ''; C.wDate = ''; rerender(); window.scrollTo(0, 0); } })
      ]));
      el.appendChild(helloCard(w.name, w));
      workerDay(el, w);
      return;
    }
    var M = marks(), list = D().workers.filter(function (x) { return x.active && x.mode === 'kiosk'; }).sort(function (a, b) { return a.o - b.o; });
    el.appendChild(h('div', { class: 'today-card' }, [
      h('div', { class: 'cl-hello', text: 'עמדת ניקיון' }),
      h('div', { class: 'today-date', text: dayLabel(td()) + ' · ' + U.hebDate(new Date().toISOString()) }),
      h('div', { class: 'small', text: 'לוחצים על השם שלכם, ומסמנים מה עשיתם. אפשר לסמן גם ימים קודמים (למשל שישי ומוצאי שבת).' })
    ]));
    if (!list.length) { el.appendChild(h('div', { class: 'empty', text: 'אין עובדים שמסמנים בעמדה.' })); return; }
    var grid = h('div', { class: 'kiosk-grid' });
    list.forEach(function (x) {
      var p = progress(expected(td(), x.id), M, td());
      grid.appendChild(h('button', { class: 'kiosk-btn' + (p.n && p.done >= p.n ? ' all' : ''), type: 'button', 'data-worker': x.id, onclick: function () { C.kioskW = x.id; C.wDate = td(); rerender(); window.scrollTo(0, 0); } }, [
        h('span', { class: 'avatar', text: x.name.charAt(0) }),
        h('span', { class: 'kn', text: x.name }),
        h('span', { class: 'kp', text: p.n ? 'היום: ' + p.done + ' מתוך ' + p.n : 'היום אין ניקיון מתוכנן' })
      ]));
    });
    el.appendChild(grid);
  }

  // ================================================================ אחראי: לשונית "ניקיון"
  function view(el) {
    if (!C.data || C.data.mode !== 'admin') {
      el.appendChild(h('div', { class: 'empty' }, [h('div', { class: 'big', text: '🧹' }), C.err ? errText({ error: C.err }) : 'טוען את נתוני הניקיון…']));
      if (!C.loading) load(true);
      return;
    }
    if (Date.now() - C.lastLoad > 60000 && !C.loading) load();
    qBar(el);
    var subs = [['today', 'היום'], ['board', 'שליטה'], ['tasks', 'משימות'], ['week', 'דף שבועי'], ['table', 'טבלה'], ['map', 'מפה'], ['plan', 'תכנית'], ['workers', 'עובדים']];
    el.appendChild(h('div', { class: 'cl-sub' }, subs.map(function (s) {
      return h('button', { class: 'opt' + (C.sub === s[0] ? ' on' : ''), type: 'button', 'data-sub': s[0], onclick: function () { C.sub = s[0]; C.tFromDay = false; U.sset('clSub', C.sub); rerender(); } }, s[1]);
    })));
    if (!C.date) C.date = td();
    if (C.sub === 'map') viewMap(el);
    else if (C.sub === 'board') viewBoard(el);
    else if (C.sub === 'tasks') viewTasks(el);
    else if (C.sub === 'week') viewWeek(el);
    else if (C.sub === 'table') viewTable(el);
    else if (C.sub === 'plan') viewPlan(el);
    else if (C.sub === 'workers') viewWorkers(el);
    else viewToday(el);
  }

  function dateNav(el) {
    var d = C.date;
    el.appendChild(h('div', { class: 'cl-nav' }, [
      h('button', { class: 'icon-btn cl-arrow', type: 'button', 'aria-label': 'יום קודם', text: '›', onclick: function () { C.date = U.addDays(C.date, -1); rerender(); } }),
      h('div', { class: 'grow' }, [h('div', { class: 'cl-nav-d', text: dayLabel(d) }), d !== td() ? h('button', { class: 'link-btn', type: 'button', text: 'חזרה להיום', onclick: function () { C.date = td(); rerender(); } }) : null]),
      h('button', { class: 'icon-btn cl-arrow', type: 'button', 'aria-label': 'יום הבא', text: '‹', onclick: function () { C.date = U.addDays(C.date, 1); rerender(); } })
    ]));
  }

  // ---------------------------------------------------------------- היום
  function viewToday(el) {
    var date = C.date, M = marks(), future = date > td(), past = date < td();
    movesBox(el);
    dateNav(el);
    var openN = (D().tasks || []).filter(function (t) { return !t.x; }).length;
    el.appendChild(h('div', { class: 'actions cl-top-acts' }, [
      openN ? h('button', { class: 'btn secondary small-btn', type: 'button', text: '📋 שיבוץ מהרשימה (' + openN + ')', onclick: function () { C.sub = 'tasks'; C.tFromDay = true; U.sset('clSub', C.sub); rerender(); window.scrollTo(0, 0); } }) : null,
      h('button', { class: 'btn secondary small-btn', type: 'button', text: '+ משימת ניקיון חד־פעמית', onclick: function () { U.openSheet(extraSheet(null, { date: date < td() ? td() : date })); } })
    ]));
    if (isHoly(date)) { el.appendChild(h('div', { class: 'empty' }, [h('div', { class: 'big', text: '🕯️' }), 'חג – אין ניקיון מתוכנן.'])); return; }
    var tot = { n: 0, done: 0 }, cards = [], info = [], none = [];
    workersSorted().forEach(function (w) {
      var list = expected(date, w.id);
      if (w.mode === 'info') { if (list.length) info.push({ w: w, list: list }); return; }
      if (!list.length) { none.push(w.name); return; }
      var p = progress(list, M, date);
      tot.n += p.n; tot.done += p.done;
      cards.push({ w: w, list: list, p: p });
    });
    var sum = !tot.n ? 'אין ניקיון מתוכנן ליום הזה.' : future ? 'מתוכננים ' + tot.n + ' פריטים.' :
      tot.done >= tot.n ? '✓ הכל בוצע (' + tot.n + ' פריטים).' : 'בוצעו ' + tot.done + ' מתוך ' + tot.n + (past ? ' · לא בוצעו ' + (tot.n - tot.done) : '');
    el.appendChild(h('div', { class: 'team-sum cl-sum' + (past && tot.done < tot.n ? ' bad' : ''), text: sum }));
    cards.forEach(function (c) {
      var card = h('div', { class: 'cl-card', 'data-worker': c.w.id });
      card.appendChild(h('div', { class: 'cl-card-h' }, [
        h('span', { class: 'avatar small', text: c.w.name.charAt(0) }),
        h('span', { class: 'grow' }, [c.w.name, c.w.kind === 'order' || c.w.until ? h('span', { class: 'cl-card-sub', text: (c.w.kind === 'order' ? KIND.order : '') + (c.w.until ? ' · עד ' + c.w.until : '') }) : null]),
        h('span', { class: 'cl-cnt' + (c.p.n && c.p.done >= c.p.n ? ' ok-text' : past && c.p.done < c.p.n ? ' bad-text' : ''), text: c.p.done + '/' + c.p.n })
      ]));
      if (c.p.n) card.appendChild(h('div', { class: 'cl-prog' }, h('span', { style: 'width:' + Math.round(100 * c.p.done / c.p.n) + '%' })));
      var box = h('div', { class: 'cl-in-card' });
      dayList(box, date, c.list, M, !future, function (e) {
        var done = isDone(marks()[date + '|' + e.ref]);
        if (!window.confirm((done ? 'לבטל את הסימון של ' : 'לסמן "בוצע" בשם ') + c.w.name + '?\n' + e.t)) return;
        toggle(date, e, marks());
      }, true);
      var N = notes();
      c.list.forEach(function (e) { // מי סימן ומתי, ומי כתב את ההערה
        var m = M[date + '|' + e.ref], n = N[date + '|' + e.ref];
        var row = box.querySelector('[data-ref="' + e.ref + '"] .cl-m') || null;
        if (m && !m.pending) {
          var tag = isNo(m) ? h('span', { class: 'chip cl-no', text: 'סומן ' + byText(m) + (m.at ? ' ' + timeOf(m.at) : '') }) :
            h('span', { class: 'chip cl-by', text: '✓ ' + byText(m) + ' ' + markTime(m) });
          if (row) row.appendChild(tag);
          else { var b = box.querySelector('[data-ref="' + e.ref + '"] .cl-b'); if (b) b.insertBefore(h('span', { class: 'cl-m' }, tag), b.querySelector('.cl-note')); }
        }
        var ne = box.querySelector('[data-ref="' + e.ref + '"] .cl-note');
        if (n && !n.pending && ne) ne.textContent += ' (' + byText(n) + ')';
        if (e.extra) {
          var it = box.querySelector('[data-ref="' + e.ref + '"]');
          if (it) it = it.parentNode; // השורה (הפריט + כפתור ההערה)
          if (it) it.parentNode.insertBefore(h('button', { class: 'link-btn cl-edit-extra', type: 'button', text: '✎ עריכה / ביטול של המשימה הנוספת', onclick: function () { U.openSheet(extraSheet(e.extra)); } }), it.nextSibling);
        }
      });
      card.appendChild(box);
      el.appendChild(card);
    });
    if (info.length) el.appendChild(h('div', { class: 'box cl-info' }, [h('h3', { text: '📌 עובדים קבועים (לא מסמנים)' })].concat(info.map(function (x) {
      return h('p', {}, [h('b', { text: x.w.name + ': ' }), x.list.map(function (e) { return e.t; }).join(' · ')]);
    }))));
    if (none.length && tot.n) el.appendChild(h('p', { class: 'small cl-none', text: 'אין להם ניקיון ביום הזה: ' + none.join(', ') }));
  }
  function movesBox(el) {
    var pm = pendingMoves();
    if (!pm.length) return;
    var box = h('div', { class: 'box cl-moves' }, [h('h3', { text: '↪ בקשות להעברה (' + pm.length + ')' })]);
    pm.forEach(function (v) {
      var w = worker(v.w);
      box.appendChild(h('div', { class: 'cl-mv', 'data-move': v.id }, [
        h('div', { class: 'cl-mv-t' }, [h('b', { text: (w ? w.name : '') + ': ' }), refTitle(v.ref)]),
        h('div', { class: 'small', text: 'מ' + dayShort(v.from) + ' ל' + dayShort(v.to) + (v.reason ? ' · ' + v.reason : '') + ' · ' + byText(v) }),
        h('div', { class: 'cl-mv-acts' }, [
          h('button', { class: 'btn small-btn', type: 'button', text: '✓ אישור', onclick: function (ev) { moveAct({ op: 'approve', id: v.id }, ev.currentTarget, 'ההעברה אושרה ✓'); } }),
          h('button', { class: 'btn danger small-btn', type: 'button', text: '✗ לא לאשר', onclick: function (ev) { moveAct({ op: 'reject', id: v.id }, ev.currentTarget, 'הבקשה לא אושרה'); } })
        ])
      ]));
    });
    el.appendChild(box);
  }
  function byText(m) { return m.via === 'kiosk' ? 'בעמדה' : m.via === 'self' ? 'באפליקציה' : 'ע״י ' + ((D().names || {})[m.by] || ''); }
  function timeOf(iso) { var d = new Date(iso); return (d.getHours() < 10 ? '0' : '') + d.getHours() + ':' + (d.getMinutes() < 10 ? '0' : '') + d.getMinutes(); }

  // ---------------------------------------------------------------- רשימת המשימות המיוחדות (משותפת לאחראים)
  /** המשימות לפי מצב: open (ממתינות לשיבוץ), given (שובצו), done (בוצעו). */
  function tasksByState(M) {
    var r = { open: [], given: [], done: [] };
    (D().tasks || []).forEach(function (t) {
      var x = t.x ? C.ix.ref[t.x] : null;
      if (!x) { r.open.push({ t: t }); return; }
      var o = { t: t, x: x, mk: M[x.date + '|' + x.id] };
      r[isDone(o.mk) ? 'done' : 'given'].push(o);
    });
    r.open.sort(function (a, b) { return a.t.at < b.t.at ? -1 : 1; });
    r.given.sort(function (a, b) { return a.x.date < b.x.date ? -1 : 1; });
    r.done.sort(function (a, b) { return a.x.date < b.x.date ? 1 : -1; });
    return r;
  }
  function viewTasks(el) {
    var T = tasksByState(marks()), sel = C.tSel;
    Object.keys(sel).forEach(function (id) { if (!T.open.some(function (o) { return o.t.id === id; })) delete sel[id]; });
    el.appendChild(h('div', { class: 'sec' }, [h('span', { text: 'ממתינות לשיבוץ (' + T.open.length + ')' }),
      h('button', { class: 'btn small-btn', type: 'button', text: '+ משימות חדשות', onclick: function () { U.openSheet(newTasksSheet()); } })]));
    el.appendChild(h('p', { class: 'small cl-hint', text: 'עובד מבקש משימות? לוחצים על מה שרוצים לתת לו, ואז "שיבוץ".' }));
    if (!T.open.length) el.appendChild(h('div', { class: 'empty', text: 'אין כרגע משימות שמחכות לשיבוץ.' }));
    var box = h('div', { class: 'cl-list' });
    T.open.forEach(function (o) {
      var t = o.t, on = !!sel[t.id], names = placeNames(t.p), by = (D().names || {})[t.by];
      box.appendChild(h('div', { class: 'cl-row' }, [
        h('button', { class: 'cl-item cl-task' + (on ? ' sel' : ''), type: 'button', 'data-task': t.id, 'aria-pressed': on ? 'true' : 'false',
          onclick: function () { if (sel[t.id]) delete sel[t.id]; else sel[t.id] = 1; rerender(); } }, [
          h('span', { class: 'ring', text: on ? '✓' : '' }),
          h('span', { class: 'cl-b' }, [
            h('span', { class: 'cl-t', text: t.t }),
            h('span', { class: 'cl-m' }, [
              names.length ? h('span', { class: 'chip', text: '📍 ' + names.join(' · ') }) : null,
              t.note ? h('span', { class: 'chip', text: 'ℹ️ ' + t.note }) : null,
              h('span', { class: 'chip', text: 'נרשמה ' + U.shortDate(ymdOf(new Date(t.at))) + (by ? ' ע״י ' + U.firstName(by) : '') })
            ])
          ])
        ]),
        h('button', { class: 'cl-note-btn', type: 'button', 'data-tedit': t.id, 'aria-label': 'עריכה: ' + t.t, onclick: function () { U.openSheet(taskSheet(t)); } }, [h('span', { text: '✎' }), h('small', { text: 'עריכה' })])
      ]));
    });
    el.appendChild(box);
    var ids = Object.keys(sel);
    if (ids.length) el.appendChild(h('div', { class: 'cl-tbar2' }, [
      h('button', { class: 'btn', type: 'button', text: ids.length === 1 ? 'שיבוץ המשימה לעובד' : 'שיבוץ ' + ids.length + ' משימות לעובד', onclick: function () { U.openSheet(assignSheet(ids)); } }),
      h('button', { class: 'btn secondary', type: 'button', text: 'ביטול', 'aria-label': 'ביטול הבחירה', onclick: function () { C.tSel = {}; rerender(); } })
    ]));

    if (T.given.length) {
      el.appendChild(h('div', { class: 'sec' }, h('span', { text: 'שובצו ועוד לא בוצעו (' + T.given.length + ')' })));
      T.given.forEach(function (o) {
        var x = o.x, w = worker(x.w), no = isNo(o.mk), late = no || x.date < td();
        el.appendChild(h('div', { class: 'box cl-given' + (late ? ' late' : ''), 'data-given': o.t.id }, [
          h('div', { class: 'cl-t', text: x.t }),
          h('div', { class: 'small', text: (w ? w.name : '') + ' · ' + dayShort(x.date) }),
          h('div', { class: late ? 'bad-text' : 'small', text: no ? '✗ סומן "לא בוצע"' : late ? 'לא סומן אם בוצע' : 'עוד לא סומן' }),
          h('div', { class: 'cl-mv-acts' }, [
            x.date <= td() ? h('button', { class: 'btn ok small-btn', type: 'button', text: '✓ בוצע', onclick: function () { setMark(x.date, { ref: x.id, w: x.w }, 'done'); U.toast('סומן כבוצע ✓'); } }) : null,
            h('button', { class: 'btn secondary small-btn', type: 'button', text: '↩ חזרה לרשימה', onclick: function (ev) { save('unassign', { id: o.t.id }, false, ev.currentTarget, function () { U.toast('המשימה חזרה לרשימה ✓'); }); } }),
            x.date >= td() ? h('button', { class: 'btn secondary small-btn', type: 'button', text: '✎ שינוי', onclick: function () { U.openSheet(extraSheet(x)); } }) : null
          ])
        ]));
      });
    }
    if (T.done.length) {
      var dt = h('details', { class: 'cl-done' }, [h('summary', { text: '✓ בוצעו (' + T.done.length + ')' })].concat(T.done.map(function (o) {
        var w = worker(o.x.w);
        return h('p', {}, [h('b', { text: o.x.t }), ' – ' + (w ? w.name : '') + ' · ' + dayLabel(o.x.date)]);
      })));
      if (C.tDone) dt.open = true;
      dt.addEventListener('toggle', function () { C.tDone = dt.open; });
      el.appendChild(dt);
    }
  }
  function newTasksSheet() {
    return function (el) {
      U.sheetHead(el, 'משימות מיוחדות חדשות');
      var ta = h('textarea', { class: 'cl-newtasks', placeholder: 'למשל:\nניקוי חלונות בספרייה\nסידור המחסן', 'aria-label': 'משימות חדשות, כל שורה היא משימה' });
      el.appendChild(field('כל שורה היא משימה נפרדת', ta));
      var go = h('button', { class: 'btn', type: 'button', text: 'הוספה לרשימה' });
      go.addEventListener('click', function () {
        var l = ta.value.split('\n').map(function (x) { return x.trim(); }).filter(function (x) { return x; });
        if (!l.length) { U.toast(ERR.no_title); ta.focus(); return; }
        if (l.length > 40) { U.toast('אפשר להוסיף עד 40 משימות בבת אחת.'); return; }
        save('task', { titles: l }, false, go);
      });
      el.appendChild(h('div', { class: 'actions' }, go));
      el.appendChild(h('p', { class: 'small', text: 'פרטים ומקום אפשר להוסיף אחר כך, בכפתור ✎ ליד המשימה.' }));
      return ta;
    };
  }
  function taskSheet(t) {
    var p = t.p.slice();
    return function (el) {
      U.sheetHead(el, 'עריכת משימה מיוחדת');
      var title = h('input', { type: 'text', class: 'title-input', value: t.t, maxlength: '120', 'aria-label': 'מה צריך לעשות' });
      el.appendChild(field('מה צריך לעשות', title));
      var note = h('textarea', { placeholder: 'פרטים נוספים (לא חובה)', 'aria-label': 'פרטים', maxlength: '300' });
      note.value = t.note;
      el.appendChild(field('פרטים', note));
      el.appendChild(field('איפה (לא חובה)', placesField(p)));
      var go = h('button', { class: 'btn', type: 'button', text: 'שמירה' });
      go.addEventListener('click', function () {
        if (!title.value.trim()) { U.toast(ERR.no_title); title.focus(); return; }
        save('task', { id: t.id, title: title.value.trim(), note: note.value.trim(), places: p }, false, go);
      });
      el.appendChild(h('div', { class: 'actions' }, [go, h('button', { class: 'btn danger', type: 'button', text: 'מחיקה מהרשימה', onclick: function (ev) {
        if (!window.confirm('למחוק את "' + t.t + '" מהרשימה?')) return;
        save('task', { id: t.id }, true, ev.currentTarget);
      } })]));
      return null;
    };
  }
  /** למי ומתי. ברירת המחדל: העובד שנבחר בפעם הקודמת. */
  function assignSheet(ids) {
    var list = (D().tasks || []).filter(function (t) { return ids.indexOf(t.id) >= 0; });
    var st = { date: C.tFromDay && C.date >= td() ? C.date : td() };
    return function (el) {
      U.sheetHead(el, list.length === 1 ? 'שיבוץ משימה' : 'שיבוץ ' + list.length + ' משימות');
      el.appendChild(h('div', { class: 'box' }, list.map(function (t) { return h('p', { text: '⭐ ' + t.t }); })));
      var last = worker(U.sget('clTaskW', ''));
      var ws = workerSelect(last && last.active && last.mode !== 'info' ? last.id : '', function (w) { return w.mode !== 'info'; });
      el.appendChild(field('למי', ws));
      var opts = [];
      for (var k = 0; k <= 7; k++) { var d = U.addDays(td(), k); opts.push([d, dayShort(d)]); }
      var dIn = h('input', { type: 'date', value: st.date, min: td(), 'aria-label': 'תאריך אחר' });
      var dc = chipsField(opts, st.date, function (v) { st.date = v; dIn.value = v; });
      dIn.addEventListener('change', function () {
        if (!dIn.value) return;
        st.date = dIn.value;
        Array.prototype.forEach.call(dc.children, function (b) { b.classList.toggle('on', b.getAttribute('data-v') === st.date); });
      });
      el.appendChild(field('מתי', h('div', {}, [dc, h('div', { class: 'two' }, dIn)])));
      var go = h('button', { class: 'btn', type: 'button', text: 'שיבוץ' });
      go.addEventListener('click', function () {
        if (!ws.value) { U.toast(ERR.bad_worker); return; }
        U.sset('clTaskW', ws.value);
        save('assign', { ids: ids, workerId: ws.value, date: st.date }, false, go, function () {
          C.tSel = {};
          if (C.tFromDay) { C.tFromDay = false; C.sub = 'today'; U.sset('clSub', C.sub); C.date = st.date; } // הגיעו ממסך היום: חוזרים אליו
          rerender();
          U.toast('שובץ: ' + worker(ws.value).name + ', ' + dayShort(st.date) + ' ✓');
        });
      });
      el.appendChild(h('div', { class: 'actions' }, go));
      return null;
    };
  }

  // ---------------------------------------------------------------- דף שבועי: הדפסה, והזנה של מה שהעובד מילא בדף
  function weekStart(d) { return U.addDays(d, -dow(d)); }
  function weekWorkers() { return workersSorted().filter(function (w) { return isCleaner(w) && w.mode !== 'info'; }); }
  /** הימים שבדף: א–ה לעובד שעובד באמצע השבוע, ועוד כל יום שיש בו משהו. */
  function weekDays(w, start) {
    var plan = [0, 1, 2, 3, 4, 5, 6].map(function (d) { return D().items.some(function (i) { return i.w === w.id && i.d === d; }); });
    var mid = plan.slice(0, 5).some(function (x) { return x; });
    var r = [0, 1, 2, 3, 4, 5, 6].filter(function (d) { return plan[d] || (mid && d < 5) || (start && expected(U.addDays(start, d), w.id).length); });
    return r.length ? r : [0, 1, 2, 3, 4];
  }
  function weekText(s) { return U.shortDate(s) + '–' + U.shortDate(U.addDays(s, 6)); }
  /** מעבר בין שבועות (אותו שבוע בדף השבועי ובמסך השליטה). */
  function weekNav(el) {
    var cur = weekStart(td()), start = C.wk = C.wk || cur;
    el.appendChild(h('div', { class: 'cl-nav' }, [
      h('button', { class: 'icon-btn cl-arrow', type: 'button', 'aria-label': 'שבוע קודם', text: '›', disabled: start <= U.addDays(cur, -49), onclick: function () { C.wk = U.addDays(start, -7); rerender(); } }),
      h('div', { class: 'grow' }, [
        h('div', { class: 'cl-nav-d', text: (start === cur ? 'השבוע · ' : start === U.addDays(cur, -7) ? 'שבוע שעבר · ' : '') + weekText(start) }),
        start !== cur ? h('button', { class: 'link-btn', type: 'button', text: 'חזרה לשבוע הזה', onclick: function () { C.wk = cur; rerender(); } }) : null
      ]),
      h('button', { class: 'icon-btn cl-arrow', type: 'button', 'aria-label': 'שבוע הבא', text: '‹', disabled: start >= U.addDays(cur, 28), onclick: function () { C.wk = U.addDays(start, 7); rerender(); } })
    ]));
  }
  function viewWeek(el) {
    var ws = weekWorkers();
    if (!ws.length) { el.appendChild(h('div', { class: 'empty', text: 'אין עובדים שמסמנים ביצוע.' })); return; }
    var last = U.sget('clWkW', ''), w = ws.filter(function (x) { return x.id === last; })[0] || ws[0];
    if (!C.wk) C.wk = weekStart(td());
    var start = C.wk, M = marks(), N = notes();
    var sel = workerSelect(w.id, function (x) { return ws.indexOf(x) >= 0; });
    sel.addEventListener('change', function () { U.sset('clWkW', sel.value); rerender(); });
    el.appendChild(h('div', { class: 'cl-tbar' }, [sel, h('button', { class: 'btn small-btn', type: 'button', text: '📄 הדף להדפסה', onclick: function () { U.openSheet(paperSheet(w.id, start)); } })]));
    weekNav(el);
    el.appendChild(h('p', { class: 'small cl-hint', text: 'הזנה מהדף: לחיצה אחת = ✓ בוצע, שתיים = ✗ לא בוצע, שלוש = ריק. הכל נשמר לבד.' }));
    var grid = h('div', { class: 'cl-wk' }), days = weekDays(w, start);
    grid.style.setProperty('--n', days.length);
    days.forEach(function (d) { grid.appendChild(weekCol(w, U.addDays(start, d), M, N)); });
    el.appendChild(grid);
  }
  /** יום אחד בדף השבועי. */
  function weekCol(w, date, M, N) {
    var d = dow(date), list = expected(date, w.id), can = date <= td() && date >= U.addDays(td(), -60), p = progress(list, M, date);
    var left = list.filter(function (e) { return !e.opt && !e.moved && !M[date + '|' + e.ref]; });
    var col = h('div', { class: 'cl-wkd' + (can ? '' : ' off') + (date === td() ? ' today' : ''), 'data-wkd': date }, h('div', { class: 'cl-wkh' }, [
      h('span', { class: 'grow', text: (d === 6 ? 'מוצ״ש' : 'יום ' + DAYL[d]) + ' ' + U.shortDate(date) }),
      p.n ? h('span', { class: 'cl-cnt' + (p.done >= p.n ? ' ok-text' : ''), text: p.done + '/' + p.n }) : null,
      can && left.length ? h('button', { class: 'link-btn', type: 'button', 'aria-label': 'סימון הכל כבוצע, ' + dayFull(d), text: '✓ הכל', onclick: function () {
        markMany(date, left, 'done');
        U.toast(left.length === 1 ? 'סומן פריט אחד ✓' : 'סומנו ' + left.length + ' פריטים ✓', 'ביטול', function () { markMany(date, left, 'undo'); });
      } }) : null
    ]));
    if (isHoly(date)) { col.appendChild(h('p', { class: 'small', text: '🕯️ חג' })); return col; }
    if (!list.length) col.appendChild(h('p', { class: 'small', text: 'אין ניקיון בתכנית.' }));
    list.forEach(function (e) {
      var k = date + '|' + e.ref, done = isDone(M[k]), no = isNo(M[k]), n = N[k];
      col.appendChild(h('div', { class: 'cl-wkr' }, [
        h('button', {
          class: 'cl-wki' + (done ? ' done' : no ? ' notdone' : ''), type: 'button', 'data-wki': k, disabled: !can || !!e.moved, 'aria-label': e.t + ': ' + (done ? 'בוצע' : no ? 'לא בוצע' : 'ריק'),
          onclick: function () { setMark(date, e, done ? 'notdone' : no ? 'undo' : 'done'); }
        }, [
          h('span', { class: 'sq', text: done ? '✓' : no ? '✗' : '' }),
          h('span', { class: 'grow' }, [
            (e.extra ? '⭐ ' : '') + e.t,
            e.s ? h('small', { text: ' ' + e.s }) : null,
            e.opt ? h('small', { text: ' לפי הצורך' }) : null,
            e.moved ? h('small', { text: ' הועבר ל' + dayShort(e.moved.to) }) : null,
            n ? h('small', { class: 'nt', text: '📝 ' + n.text }) : null
          ])
        ]),
        can && !e.moved ? h('button', { class: 'cl-wkn', type: 'button', 'aria-label': 'הערה: ' + e.t, text: '📝', onclick: function () { U.openSheet(noteSheet(date, e)); } }) : null
      ]));
    });
    if (can) col.appendChild(h('button', { class: 'link-btn cl-did', type: 'button', text: '+ דבר נוסף שעשה', onclick: function () { U.openSheet(didSheet(w, date)); } }));
    return col;
  }
  /** סימון של כמה פריטים יחד (באותו תור של הסימונים). */
  function markMany(date, list, st) {
    list.forEach(function (e) {
      C.q = C.q.filter(function (x) { return !(x.date === date && x.ref === e.ref && x.st !== 'note' && !x.inflight); });
      if ((st === 'undo' ? '' : st) !== baseState(date, e.ref)) C.q.push({ id: U.rid(), date: date, ref: e.ref, w: e.w, st: st, da: '', now: false, at: new Date().toISOString() });
    });
    saveQ();
    rerender();
    flushQ();
  }
  /** דבר נוסף שהעובד כתב בדף: נרשם אצלו ביום הזה, ישר כבוצע. */
  function didSheet(w, date) {
    return function (el) {
      U.sheetHead(el, 'דבר נוסף שעשה');
      el.appendChild(h('p', { class: 'small', text: w.name + ' · ' + dayLabel(date) }));
      var t = h('input', { type: 'text', class: 'title-input', maxlength: '120', placeholder: 'למשל: פינוי קרטונים מהמחסן', 'aria-label': 'מה עשה' });
      el.appendChild(field('מה עשה', t));
      var note = h('input', { type: 'text', maxlength: '300', placeholder: 'לא חובה', 'aria-label': 'פרטים' });
      el.appendChild(field('פרטים', note));
      var go = h('button', { class: 'btn', type: 'button', text: 'הוספה כבוצע' });
      go.addEventListener('click', function () {
        if (!t.value.trim()) { U.toast(ERR.no_title); t.focus(); return; }
        save('extra', { workerId: w.id, date: date, title: t.value.trim(), note: note.value.trim(), places: [], did: true }, false, go);
      });
      el.appendChild(h('div', { class: 'actions' }, go));
      return t;
    };
  }

  // ---------------------------------------------------------------- הדף המודפס (A4 לרוחב)
  function esc(s) { return String(s || '').replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }
  /** הדף של עובד. start = תחילת השבוע (עם תאריכים ומשימות שכבר שובצו), או '' = בלי תאריכים, למילוי ביד. */
  function paperHtml(w, start) {
    var days = weekDays(w, start), sh = [], col = {}, ex = {};
    days.forEach(function (d) {
      var l = start ? expected(U.addDays(start, d), w.id).filter(function (e) { return !e.moved; }) :
        sortItems(D().items.filter(function (i) { return i.w === w.id && i.d === d; }).map(function (i) { return { t: i.t, s: i.s, opt: i.opt, o: i.o }; }));
      ex[d] = l.filter(function (e) { return e.extra; });
      l.forEach(function (e) {
        if (e.extra) return;
        var s = e.s || '';
        if (sh.indexOf(s) < 0) sh.push(s);
        (col[d + '|' + s] = col[d + '|' + s] || []).push(e);
      });
    });
    sh.sort(function (a, b) { return (SHIFT_RANK[a] || 0) - (SHIFT_RANK[b] || 0); });
    var sq = '<span class="sq"></span>', rows = '', mm = 58, perLine = (281 / days.length - 10) / 2; // mm: הערכת הגובה (כותרות, הערות וחתימה = 58 מ״מ)
    function band(t) { mm += 6.5; return '<tr class="band"><th colspan="' + days.length + '">' + t + '</th></tr>'; }
    function row(cls, cell) { return '<tr' + (cls ? ' class="' + cls + '"' : '') + '>' + days.map(cell).join('') + '</tr>'; }
    sh.forEach(function (s) {
      if (sh.length > 1 || s) rows += band(esc(SHIFT_RANK[s] ? 'משמרת ' + s : s || 'כללי'));
      var max = Math.max.apply(null, days.map(function (d) { return (col[d + '|' + s] || []).length; }));
      for (var k = 0; k < max; k++) {
        var big = 1; // כמה שורות טקסט יש בתא הארוך ביותר
        rows += row('', function (d) {
          var e = (col[d + '|' + s] || [])[k];
          if (e) big = Math.max(big, Math.ceil((e.t.length + (e.opt ? 12 : 0)) / perLine));
          return '<td>' + (e ? '<div class="i">' + sq + '<span>' + esc(e.t) + (e.opt ? ' <small>(לפי הצורך)</small>' : '') + '</span></div>' : '') + '</td>';
        });
        mm += Math.max(9.2, big * 4.5 + 2);
      }
    });
    rows += band('משימות נוספות / דברים נוספים שעשיתי');
    var exN = Math.max(4, Math.max.apply(null, days.map(function (d) { return ex[d].length; })) + 2);
    for (var j = 0; j < exN; j++) rows += row('ex', function (d) { return '<td><div class="i">' + sq + '<span>' + (ex[d][j] ? esc(ex[d][j].t) : '') + '</span></div></td>'; });
    mm += exN * 10.6;
    return '<div class="paper' + (mm > 190 ? ' tight' : '') + '"><div class="top"><span class="bsd">בס״ד</span><h1>דף ניקיון שבועי – ' + esc(w.name) + '</h1>' +
      '<span class="wk">' + (start ? 'שבוע ' + esc(weekText(start)) : 'שבוע מתאריך <u></u> עד <u></u>') + '</span></div>' +
      '<table><thead><tr>' + days.map(function (d) { return '<th>' + (d === 6 ? 'מוצ״ש' : DAYN[d]) + '</th>'; }).join('') + '</tr>' +
      '<tr class="dt">' + days.map(function (d) {
        var dt = start ? U.addDays(start, d) : '';
        return '<td>תאריך: ' + (dt ? '<b>' + esc(U.shortDate(dt)) + '</b>' + (isHoly(dt) ? ' · חג' : '') : '<u></u>') + '</td>';
      }).join('') + '</tr></thead><tbody>' + rows + '</tbody></table>' +
      '<div class="notes"><b>הערות (מה חסר, מה לא הספקתי, תקלות):</b><div></div><div></div></div>' +
      '<div class="foot"><span>סימון: ✓ בוצע &nbsp; ✗ לא בוצע</span><span>חתימה: <u></u></span><span>למשרד: ' + sq + ' הוזן באפליקציה ע״י <u></u></span></div></div>';
  }
  var PAPER_CSS = '@page{size:A4 landscape;margin:8mm}*{box-sizing:border-box}body{margin:0;background:#fff;color:#000;-webkit-text-size-adjust:none;text-size-adjust:none;font:13.5px/1.25 Arial,"Segoe UI",sans-serif;direction:rtl}' +
    '.paper{max-width:281mm;margin:0 auto}.top{display:flex;align-items:baseline;gap:10px;margin-bottom:6px}.top h1{font-size:20px;margin:0;flex:1;text-align:center}.bsd{font-size:11px;width:70mm}.wk{width:70mm;text-align:left;font-size:13px;white-space:nowrap}' +
    'u{display:inline-block;min-width:18mm;border-bottom:1px solid #000;text-decoration:none;height:1em}' +
    'table{width:100%;border-collapse:collapse;table-layout:fixed}th,td{border:1px solid #444;padding:3px 6px;vertical-align:middle;text-align:right}' +
    'thead th{background:#d9d9d9;text-align:center;font-size:15px;padding:4px}.dt td{text-align:center;height:8.5mm}.dt u{min-width:24mm}' +
    'tbody td{height:9.2mm;overflow-wrap:anywhere}.ex td{height:10.6mm}.band th{background:#eee;text-align:center;font-size:13px;padding:3px}' +
    '.i{display:flex;align-items:center;gap:6px}.sq{flex:none;display:inline-block;width:4.6mm;height:4.6mm;border:1.4px solid #000;border-radius:2px;vertical-align:middle}small{font-size:10.5px}' +
    '.notes{margin-top:7px}.notes div{border-bottom:1px solid #777;height:8mm}.foot{display:flex;justify-content:space-between;margin-top:10px;font-size:12.5px}.foot u{min-width:30mm}' +
    '.tight{font-size:11.5px;line-height:1.15}.tight td,.tight th{padding-top:1px;padding-bottom:1px}.tight tbody td{height:6.8mm}.tight .ex td{height:8mm}.tight .dt td{height:7mm}.tight .band th{padding:1px;font-size:11.5px}.tight .sq{width:4mm;height:4mm}.tight .notes div{height:6.5mm}.tight .notes,.tight .foot{margin-top:5px}' +
    'tr{break-inside:avoid}*{-webkit-print-color-adjust:exact;print-color-adjust:exact}';
  function paperDoc(w, start, btn) {
    return '<!doctype html><html lang="he" dir="rtl"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>דף ניקיון שבועי – ' + esc(w.name) + '</title><style>' + PAPER_CSS +
      (btn ? '.pb{display:block;margin:12px auto;padding:10px 24px;font:700 17px Arial;border:0;border-radius:10px;background:#1f4e79;color:#fff}.paper{padding:8px}@media print{.pb{display:none}.paper{padding:0}}' : '') + '</style></head><body>' +
      (btn ? '<button class="pb" onclick="window.print()">🖨️ הדפסה</button>' : '') + paperHtml(w, start) + '</body></html>';
  }
  /** הדף כקובץ PDF (Blob): הדפדפן מצייר את אותו דף כתמונה חדה, והיא נעטפת ב-PDF של עמוד A4 לרוחב אחד. בלי ספרייה חיצונית. */
  function paperPdf(w, start) {
    var MM = 96 / 25.4, PW = 297 * MM, PH = 210 * MM, M = 8 * MM, K = 2.2; // K: בערך 210 נקודות לאינץ׳
    return new Promise(function (ok, fail) {
      var f = h('iframe', { title: 'הכנת הדף', 'aria-hidden': 'true', style: 'position:fixed;top:0;left:-5000px;width:281mm;height:194mm;border:0;visibility:hidden' });
      f.addEventListener('load', function () {
        try {
          var doc = f.contentDocument, body = doc.body, tall = doc.querySelector('.paper').getBoundingClientRect().height;
          var z = Math.min(1, (PH - 2 * M) / tall); // אם בכל זאת ארוך מעמוד: מקטינים שייכנס
          body.insertBefore(doc.querySelector('style').cloneNode(true), body.firstChild);
          body.setAttribute('dir', 'rtl');
          var svg = '<svg xmlns="http://www.w3.org/2000/svg" width="' + PW * K + '" height="' + PH * K + '" viewBox="0 0 ' + PW + ' ' + PH + '"><g transform="translate(' + (M + (1 - z) * (PW - 2 * M) / 2) + ' ' + M + ') scale(' + z + ')">' +
            '<foreignObject x="0" y="0" width="' + (PW - 2 * M) + '" height="' + (tall + 4) + '">' + new XMLSerializer().serializeToString(body) + '</foreignObject></g></svg>';
          f.remove();
          var img = new Image();
          img.onerror = function () { fail(new Error('image')); };
          img.onload = function () {
            try {
              var c = document.createElement('canvas'), g = c.getContext('2d');
              c.width = Math.round(PW * K); c.height = Math.round(PH * K);
              g.fillStyle = '#fff'; g.fillRect(0, 0, c.width, c.height);
              g.drawImage(img, 0, 0, c.width, c.height);
              ok(pdfOf(atob(c.toDataURL('image/jpeg', 0.92).split(',')[1]), c.width, c.height));
            } catch (e) { fail(e); }
          };
          img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
        } catch (e) { f.remove(); fail(e); }
      });
      f.srcdoc = paperDoc(w, start, false);
      document.body.appendChild(f);
    });
  }
  /** קובץ PDF של עמוד אחד עם תמונה אחת (jpg = הבתים של התמונה כמחרוזת). */
  function pdfOf(jpg, iw, ih) {
    var page = 'q 841.89 0 0 595.28 0 0 cm /I Do Q';
    var objs = ['<</Type/Catalog/Pages 2 0 R>>', '<</Type/Pages/Kids[3 0 R]/Count 1>>',
      '<</Type/Page/Parent 2 0 R/MediaBox[0 0 841.89 595.28]/Resources<</XObject<</I 5 0 R>>>>/Contents 4 0 R>>',
      '<</Length ' + page.length + '>>stream\n' + page + '\nendstream',
      '<</Type/XObject/Subtype/Image/Width ' + iw + '/Height ' + ih + '/ColorSpace/DeviceRGB/BitsPerComponent 8/Filter/DCTDecode/Length ' + jpg.length + '>>stream\n' + jpg + '\nendstream'];
    var s = '%PDF-1.4\n', at = [];
    objs.forEach(function (o, i) { at.push(s.length); s += (i + 1) + ' 0 obj\n' + o + '\nendobj\n'; });
    var x = s.length;
    s += 'xref\n0 ' + (objs.length + 1) + '\n0000000000 65535 f \n' + at.map(function (n) { return ('000000000' + n).slice(-10) + ' 00000 n \n'; }).join('') +
      'trailer\n<</Size ' + (objs.length + 1) + '/Root 1 0 R>>\nstartxref\n' + x + '\n%%EOF';
    var b = new Uint8Array(s.length);
    for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i);
    return new Blob([b], { type: 'application/pdf' });
  }
  /** חלון הדף: לאיזה שבוע, ואז הורדה כקובץ או הדפסה. */
  function paperSheet(wid, start) {
    var cur = weekStart(td()), next = U.addDays(cur, 7);
    var st = { wk: start === cur && dow(td()) >= 5 ? next : start }; // בסוף השבוע מציעים כבר את הדף של השבוע הבא
    return function (el) {
      var w = worker(wid);
      U.sheetHead(el, '📄 הדף להדפסה – ' + w.name);
      var opts = [[cur, 'השבוע ' + weekText(cur)], [next, 'השבוע הבא ' + weekText(next)]];
      if (start !== cur && start !== next) opts.unshift([start, 'שבוע ' + weekText(start)]);
      opts.push(['', 'בלי תאריכים, למילוי ביד']);
      el.appendChild(field('לאיזה שבוע', chipsField(opts, st.wk, function (v) { st.wk = v; })));
      el.appendChild(h('p', { class: 'small', text: 'הדף נבנה לפי התכנית של עכשיו, עם המשימות הנוספות שכבר שובצו לשבוע שנבחר.' }));
      var alt = h('div', { class: 'actions hidden' }, h('button', { class: 'btn secondary', type: 'button', text: 'פתיחה כדף נפרד', onclick: function () { // אם הדפדפן לא יודע להכין קובץ
        var url = URL.createObjectURL(new Blob([paperDoc(w, st.wk, true)], { type: 'text/html;charset=utf-8' }));
        if (!window.open(url, '_blank')) U.toast('הדפדפן חסם את הפתיחה. נסו את כפתור "הדפסה".');
        setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
      } }));
      el.appendChild(h('div', { class: 'actions' }, [
        h('button', { class: 'btn', type: 'button', text: '⬇️ הורדת הדף (PDF)', onclick: function (ev) {
          var b = ev.currentTarget, wk = st.wk;
          U.busy(b, true, 'מכין את הדף…');
          paperPdf(w, wk).then(function (blob) {
            var url = URL.createObjectURL(blob), p = wk.split('-');
            var a = h('a', { href: url, download: 'דף ניקיון - ' + w.name.replace(/[\\/:*?"<>|]/g, '') + (wk ? ' - ' + p[2] + '-' + p[1] + '-' + p[0] : '') + '.pdf' });
            document.body.appendChild(a);
            a.click();
            a.remove();
            setTimeout(function () { URL.revokeObjectURL(url); }, 120000);
            U.busy(b, false);
            U.toast('הדף ירד ✓ הוא בתיקיית ההורדות');
          }, function () { U.busy(b, false); alt.classList.remove('hidden'); U.toast('הדפדפן הזה לא הצליח להכין קובץ. נסו "פתיחה כדף נפרד".'); });
        } }),
        h('button', { class: 'btn secondary', type: 'button', text: '🖨️ הדפסה', onclick: function () { // במסגרת נסתרת: מודפס רק הדף, לרוחב
          var old = U.$('clPaper');
          if (old) old.remove();
          var f = h('iframe', { id: 'clPaper', title: 'דף להדפסה', 'aria-hidden': 'true', style: 'position:fixed;width:0;height:0;border:0;inset-inline-end:0;bottom:0' });
          f.addEventListener('load', function () { try { f.contentWindow.focus(); f.contentWindow.print(); } catch (e) { alt.classList.remove('hidden'); U.toast('ההדפסה לא נפתחה. נסו "פתיחה כדף נפרד".'); } });
          f.srcdoc = paperDoc(w, st.wk, false);
          document.body.appendChild(f);
        } })
      ]));
      el.appendChild(alt);
      return null;
    };
  }

  // ---------------------------------------------------------------- מפה
  /** כמה ימים בשבוע כל מקום משובץ בתכנית (בלי "לפי הצורך"), ומי מנקה. */
  function coverage() {
    var cov = {};
    D().items.forEach(function (i) {
      var w = worker(i.w);
      if (!w || !w.active || i.opt) return;
      i.p.forEach(function (pid) {
        var c = cov[pid] || (cov[pid] = { days: {}, who: {} });
        c.days[i.d] = 1;
        (c.who[w.id] = c.who[w.id] || {})[i.d] = 1;
      });
    });
    return cov;
  }
  function whoText(c) {
    if (!c) return '';
    return workersSorted().filter(function (w) { return c.who[w.id]; }).map(function (w) {
      return U.firstName(w.name) + ': ' + Object.keys(c.who[w.id]).map(Number).sort().map(function (d) { return DAYL[d]; }).join(',');
    }).join(' · ');
  }
  function covState(p, c) {
    var n = c ? Object.keys(c.days).length : 0;
    if (!p.mine) return { cls: 'na', text: p.note || 'לא באחריות הניקיון' };
    if (!n) return { cls: 'bad', text: 'לא משובץ בתכנית' + (p.req ? ' (נדרש ' + reqText(p.req) + ')' : '') };
    if (n < p.req) return { cls: 'warn', text: 'משובץ ' + n + ' ימים, נדרש ' + p.req };
    return { cls: 'ok', text: 'משובץ ' + (n === 1 ? 'יום אחד' : n + ' ימים') + ' בשבוע' };
  }
  function reqText(n) { return n === 1 ? 'פעם בשבוע' : n + ' פעמים בשבוע'; }
  /** מתי המקום נוקה לאחרונה (עד התאריך), לפי הסימונים. */
  function lastDoneMap(M) {
    var last = {};
    Object.keys(M).forEach(function (k) {
      var m = M[k], e = C.ix.ref[m.ref];
      if (!e || !isDone(m)) return;
      e.p.forEach(function (pid) { (last[pid] = last[pid] || []).push(m.date); });
    });
    return last;
  }
  function dayState(p, date, M, perW, last, N) {
    var st = dayState0(p, date, M, perW, last);
    if (p.mine && N) { // הערות של אותו יום על פריטים במקום הזה
      var tx = [];
      perW.forEach(function (x) { x.list.forEach(function (e) { var n = N[date + '|' + e.ref]; if (n && e.p.indexOf(p.id) >= 0 && tx.indexOf(n.text) < 0) tx.push(n.text); }); });
      if (tx.length) st.note = '📝 ' + tx.join(' / ');
    }
    return st;
  }
  function dayState0(p, date, M, perW, last) {
    if (!p.mine) return { cls: 'na', text: p.note || 'לא באחריות הניקיון' };
    var done = [], due = [], no = [], info = [], ord = false;
    var add = function (l, w) { if (l.indexOf(w) < 0) l.push(w); };
    perW.forEach(function (x) {
      x.list.forEach(function (e) {
        if (e.opt || e.moved || e.p.indexOf(p.id) < 0) return;
        if (x.w.kind === 'order') ord = true;
        if (x.w.mode === 'info') { add(info, x.w); return; }
        var m = M[date + '|' + e.ref];
        if (isDone(m)) add(done, x.w); else if (isNo(m)) add(no, x.w); else add(due, x.w);
      });
    });
    if (!ord) ord = D().items.some(function (i) { var w = worker(i.w); return w && w.kind === 'order' && i.p.indexOf(p.id) >= 0; });
    var V = ord ? { ok: 'בוצע', bad: 'לא בוצע', what: 'סדר' } : { ok: 'נוקה', bad: 'לא נוקה', what: 'ניקיון' }; // מקום של סדר: "בוצע" במקום "נוקה"
    var nm = function (l) { return l.map(function (w) { return U.firstName(w.name); }).join(', '); };
    if (due.length || no.length) {
      var part = done.length ? ' (חלקית)' : '';
      if (!due.length) return { cls: 'bad', text: '✗ סומן "לא בוצע"' + part + ' · ' + nm(no) };
      if (date < td()) return { cls: 'bad', text: V.bad + part + ' · ' + nm(due.concat(no)) };
      return { cls: 'due', text: (date === td() ? 'מתוכנן היום, עוד לא סומן' : 'מתוכנן') + part + ' · ' + nm(due) };
    }
    if (done.length) return { cls: 'ok', text: V.ok + ' · ' + nm(done) };
    if (info.length) return { cls: 'info', text: 'קבוע (לא מסמנים) · ' + nm(info) };
    var ds = (last[p.id] || []).filter(function (x) { return x <= date; }).sort();
    if (!ds.length) return { cls: 'none', text: 'לא סומן ' + V.what + ' מאז ' + U.shortDate(D().from || date) };
    var ago = U.dayDiff(ds[ds.length - 1], date);
    return { cls: 'none', text: V.ok + ' לאחרונה ' + (ago === 0 ? 'באותו יום' : ago === 1 ? 'יום לפני' : 'לפני ' + ago + ' ימים') + ' (' + U.shortDate(ds[ds.length - 1]) + ')' };
  }
  function viewMap(el) {
    var modes = [['day', 'מה נוקה'], ['plan', 'שיבוץ בתכנית']];
    el.appendChild(h('div', { class: 'chips cl-modes' }, modes.map(function (m) {
      return h('button', { class: 'opt' + (C.mapMode === m[0] ? ' on' : ''), type: 'button', 'data-map': m[0], onclick: function () { C.mapMode = m[0]; U.sset('clMap', C.mapMode); rerender(); } }, m[1]);
    })));
    var plan = C.mapMode === 'plan', date = C.date, M = marks(), N = notes(), cov = coverage(), last = null, perW = null;
    if (!plan) {
      dateNav(el);
      last = lastDoneMap(M);
      perW = workersSorted().map(function (w) { return { w: w, list: expected(date, w.id) }; });
      el.appendChild(legend([['ok', 'נוקה'], ['due', 'מתוכנן, עוד לא סומן'], ['bad', 'לא נוקה'], ['info', 'עובד קבוע'], ['none', 'לא מתוכנן ביום הזה'], ['na', 'לא באחריותנו']]));
    } else {
      el.appendChild(legend([['bad', 'לא משובץ'], ['warn', 'פחות מהנדרש'], ['ok', 'תקין'], ['na', 'לא באחריותנו']]));
      el.appendChild(h('p', { class: 'small cl-hint', text: 'לחיצה על מקום: מי מנקה, ושינוי של כמה פעמים בשבוע צריך לנקות אותו.' }));
    }
    var tot = { bad: 0, warn: 0 };
    var body = h('div');
    grouped().forEach(function (g) {
      var b = g.b, cnt = { bad: 0, warn: 0 }, wrap = h('div', { class: 'cl-bwrap' });
      var ps = [];
      g.floors.forEach(function (fl) { fl.list.forEach(function (p, k) { ps.push({ p: p, head: k === 0 ? fl.f : '' }); }); });
      ps.forEach(function (x) {
        var p = x.p;
        if (x.head) wrap.appendChild(h('div', { class: 'cl-floor', text: x.head }));
        var st = plan ? covState(p, cov[p.id]) : dayState(p, date, M, perW, last, N);
        if (st.cls === 'bad') cnt.bad++;
        if (st.cls === 'warn') cnt.warn++;
        var sub = plan && p.mine ? whoText(cov[p.id]) : '';
        wrap.appendChild(h('button', { class: 'cl-place st-' + st.cls, type: 'button', 'data-place': p.id, onclick: function () { U.openSheet(placeSheet(p.id)); } }, [
          h('span', { class: 'cl-dot ' + st.cls }),
          h('span', { class: 'grow' }, [h('span', { class: 'pn', text: p.n }), h('span', { class: 'ps ' + st.cls, text: st.text }), st.note ? h('span', { class: 'ps cl-pnote', text: st.note }) : null, sub ? h('span', { class: 'ps', text: sub }) : null]),
          h('span', { class: 'chev', text: '‹' })
        ]));
      });
      tot.bad += cnt.bad; tot.warn += cnt.warn;
      var badge = [cnt.bad ? (plan ? '🔴 ' + cnt.bad + ' לא משובצים' : '🔴 ' + cnt.bad + ' לא נוקו') : '', cnt.warn ? '🟠 ' + cnt.warn + ' פחות מהנדרש' : ''].filter(function (x) { return x; }).join(' · ');
      body.appendChild(h('div', { class: 'cl-bld' }, [h('span', { text: '🏢 ' + b }), badge ? h('span', { class: 'cl-bld-c', text: badge }) : null]));
      body.appendChild(wrap);
    });
    el.appendChild(h('div', { class: 'team-sum cl-sum' + (tot.bad ? ' bad' : ''), text: plan ?
      (tot.bad || tot.warn ? [tot.bad ? tot.bad + ' מקומות לא משובצים' : '', tot.warn ? tot.warn + ' משובצים פחות מהנדרש' : ''].filter(function (x) { return x; }).join(' · ') : '✓ כל המקומות משובצים כנדרש') :
      (tot.bad ? tot.bad + ' מקומות לא נוקו ביום הזה' : '') }));
    el.appendChild(body);
    el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn secondary', type: 'button', text: '+ מקום חדש', onclick: function () { U.openSheet(placeSheet(null)); } })]));
  }
  function legend(list) {
    return h('div', { class: 'cl-legend' }, list.map(function (x) { return h('span', {}, [h('span', { class: 'cl-dot ' + x[0] }), x[1]]); }));
  }

  // ---------------------------------------------------------------- טבלה: כל המקומות × ימי השבוע (התכנית הקבועה)
  /** מה יש בכל תא (מקום|יום), והמשימות בלי מקום. all = כולל עובדי סדר (בלעדיו רק מה שנערך בתא של הטבלה). ord(b) = בניין שיש בו רק סדר. */
  function tableData(all) {
    var T = { cell: {}, gen: [] }, B = {};
    D().items.forEach(function (i) {
      var w = worker(i.w);
      if (!w) return;
      var ps = i.p.map(place).filter(function (p) { return p; }), ord = w.kind === 'order';
      ps.forEach(function (p) { (B[p.b] = B[p.b] || {})[ord ? 'ord' : 'cl'] = 1; });
      if ((ord && !all) || !w.active) return;
      if (!ps.length) T.gen.push(i);
      ps.forEach(function (p) { var k = p.id + '|' + i.d; (T.cell[k] = T.cell[k] || []).push(i); });
    });
    Object.keys(T.cell).forEach(function (k) { sortItems(T.cell[k]); });
    T.ord = function (b) { return !!B[b] && !!B[b].ord && !B[b].cl; };
    return T;
  }
  var HUES = [205, 145, 275, 48, 325, 180, 22, 88, 245];
  function narrow() { return window.innerWidth <= 700; }
  function isCleaner(w) { return w.kind !== 'order'; }
  /** צבע קבוע לכל עובד, כדי לראות בטבלה במבט אחד מי איפה. */
  function hueOf(w) {
    var ws = D().workers.slice().sort(function (a, b) { return (isCleaner(b) - isCleaner(a)) || (a.o - b.o); });
    return HUES[Math.max(0, ws.indexOf(w)) % HUES.length];
  }
  /** השם בטבלה: במסך צר רק השם הפרטי (אם אין שניים כאלה). */
  function wName(w) {
    var f = U.firstName(w.name);
    return window.innerWidth > 1100 || D().workers.some(function (x) { return x !== w && x.active && U.firstName(x.name) === f; }) ? w.name : f;
  }
  /** שם העובד בצבע שלו. לחיצה = להבליט רק אותו. */
  function wChip(w, F, sub) {
    var on = F.w === w.id;
    return h('button', { class: 'cl-tw cl-wc' + (on ? ' on' : F.w ? ' dim' : ''), type: 'button', style: '--h:' + hueOf(w), 'data-w': w.id, 'aria-pressed': on ? 'true' : 'false', onclick: function () { F.w = on ? '' : w.id; rerender(); } },
      [h('b', { text: wName(w) }), sub ? h('small', { text: sub }) : null]);
  }
  function groupRow(b, f, span) { return h('tr', { class: 'cl-tg' }, h('th', { colspan: String(span), scope: 'colgroup' }, h('span', {}, ['🏢 ', h('b', { text: b }), f ? ' · ' + f : '']))); }
  function dayFull(d) { return d === 6 ? 'מוצאי שבת' : 'יום ' + DAYN[d]; }
  function chipOf(i, tag, attrs) {
    var w = worker(i.w), sub = [isCleaner(w) ? i.s : '', i.opt ? 'לפי הצורך' : ''].filter(function (x) { return x; }).join(' · ');
    return h(tag || 'span', Object.assign({ class: 'cl-tw' + (i.opt ? ' opt' : '') + (C.tb.w && C.tb.w !== i.w ? ' dim' : ''), style: '--h:' + hueOf(w), title: i.t }, attrs || {}),
      [h('b', { text: wName(w) }), sub ? h('small', { text: sub }) : null]);
  }
  /** בלי גלילה פנימית: כל הטבלה בדף, וכותרת הימים נדבקת מתחת לכותרת האפליקציה. */
  function gridWrap(table) {
    var top = document.querySelector('.topbar');
    return h('div', { class: 'cl-grid-w', style: '--top:' + (top ? top.offsetHeight : 0) + 'px' }, table);
  }
  function gridHead(first, second) {
    return [h('colgroup', {}, [h('col', { class: 'p' }), second ? h('col', { class: 'r' }) : null].concat(DAYL.map(function () { return h('col'); }))),
      h('thead', {}, h('tr', {}, [h('th', { scope: 'col', text: first }), second ? h('th', { scope: 'col', text: second }) : null].concat(DAYL.map(function (l, d) { return h('th', { scope: 'col', 'aria-label': dayFull(d), text: l }); }))))];
  }
  function reqSelect(p) {
    var s = h('select', { class: 'cl-req', 'data-req': p.id, 'aria-label': 'כמה פעמים בשבוע צריך לנקות: ' + p.n });
    for (var n = 0; n <= Math.max(7, p.req); n++) s.appendChild(h('option', { value: String(n), text: n ? String(n) : '–' }));
    s.value = String(p.req);
    s.addEventListener('change', function () {
      s.disabled = true;
      U.api('cleanSave', { kind: 'req', obj: { id: p.id, req: Number(s.value) } }).then(function (r) {
        s.disabled = false;
        if (!r.ok) { s.value = String(p.req); if (r.error === 'auth') U.lostLogin(); else U.toast(errText(r)); return; }
        setData(r);
        U.toast('נשמר ✓');
        rerender();
      });
    });
    return s;
  }
  function viewTable(el) {
    var T = tableData(true), F = C.tb, groups = grouped(), slim = narrow(), cnt = {};
    if (F.b && !groups.some(function (g) { return g.b === F.b; })) F.b = '';
    if (F.w && !(worker(F.w) && worker(F.w).active)) F.w = '';
    el.appendChild(h('p', { class: 'small cl-hint', text: 'התכנית הקבועה של כל העובדים. לחיצה על עובד מבליטה רק אותו, לחיצה על תא משנה אותו, ולחיצה על שם של מקום פותחת אותו לעריכה. כל שינוי חל על כל השבועות מכאן והלאה.' }));
    D().items.forEach(function (i) { cnt[i.w] = (cnt[i.w] || 0) + 1; });
    el.appendChild(h('div', { class: 'cl-wstrip' }, workersSorted().map(function (w) { return wChip(w, F, cnt[w.id] ? cnt[w.id] + ' בשבוע' : 'לא משובץ'); })));

    // סינון
    var bs = h('select', { 'aria-label': 'סינון לפי בניין', 'data-f': 'b' }, [h('option', { value: '', text: 'כל הבניינים' })].concat(groups.map(function (g) { return h('option', { value: g.b, text: g.b }); })));
    bs.value = F.b;
    bs.addEventListener('change', function () { F.b = bs.value; rerender(); });
    el.appendChild(h('div', { class: 'cl-tbar' }, [bs,
      h('button', { class: 'opt' + (F.miss ? ' on' : ''), type: 'button', 'data-f': 'miss', 'aria-pressed': F.miss ? 'true' : 'false', onclick: function () { F.miss = !F.miss; rerender(); } }, 'רק מה שחסר'),
      h('button', { class: 'btn secondary small-btn', type: 'button', text: '+ מקום חדש', onclick: function () { U.openSheet(placeSheet(null)); } })]));

    // הטבלה
    var tot = { n: 0, bad: 0, warn: 0 }, body = h('tbody'), shown = 0;
    groups.forEach(function (g) {
      var ord = T.ord(g.b); // הבניין של הסדר: לוחצים על העובד עצמו כדי לערוך
      g.floors.forEach(function (fl) {
        var rows = [];
        fl.list.forEach(function (p) {
          var days = {}, has = false;
          DAYL.forEach(function (l, d) { (T.cell[p.id + '|' + d] || []).forEach(function (i) { if (!i.opt) days[d] = 1; if (i.w === F.w) has = true; }); });
          var n = Object.keys(days).length, st = covState(p, { days: days });
          tot.n++;
          if (st.cls === 'bad') tot.bad++;
          if (st.cls === 'warn') tot.warn++;
          if ((F.b && g.b !== F.b) || (F.w && !has) || (F.miss && st.cls !== 'bad' && st.cls !== 'warn')) return;
          rows.push(h('tr', { 'data-row': p.id, class: 'st-' + st.cls }, [
            h('th', { scope: 'row', class: 'pl' }, h('button', { class: 'cl-tp', type: 'button', 'data-place': p.id, title: st.text, onclick: function () { U.openSheet(placeSheet(p.id)); } }, [
              h('span', { class: 'cl-dot ' + st.cls }), h('span', { class: 'grow' }, [h('span', { class: 'pn', text: p.n }), p.mine ? null : h('span', { class: 'ps', text: p.note || 'לא באחריותנו' })])])),
            slim ? null : h('td', { class: 'rq' }, p.mine ? [reqSelect(p), h('span', { class: 'ps ' + st.cls, text: n ? 'משובץ ' + n : 'לא משובץ' })] : null)
          ].concat(DAYL.map(function (l, d) {
            var list = T.cell[p.id + '|' + d] || [];
            if (ord) return h('td', { class: 'dc' }, list.map(function (i) { return chipOf(i, 'button', { type: 'button', 'data-gitem': i.id, onclick: function () { U.openSheet(itemSheet(i.id)); } }); }));
            return h('td', {}, h('button', { class: 'cl-cell' + (list.length ? '' : ' none'), type: 'button', 'data-cell': p.id + '|' + d,
              'aria-label': p.n + ', ' + dayFull(d) + ': ' + (list.length ? list.map(function (i) { return worker(i.w).name + (i.s ? ' ' + i.s : ''); }).join(', ') : 'אין ניקיון'),
              onclick: function () { U.openSheet(cellSheet(p.id, d)); } }, list.length ? list.map(function (i) { return chipOf(i); }) : '+'));
          }))));
        });
        if (!rows.length) return;
        shown += rows.length;
        body.appendChild(groupRow(g.b, fl.f, slim ? 8 : 9));
        rows.forEach(function (r) { body.appendChild(r); });
      });
    });
    el.appendChild(h('div', { class: 'team-sum cl-sum' }, [tot.n + ' מקומות' + (tot.bad || tot.warn ? '' : ' · ✓ כולם משובצים כנדרש'),
      tot.bad ? h('span', { class: 'bad-text', text: ' · 🔴 ' + (tot.bad === 1 ? 'אחד לא משובץ' : tot.bad + ' לא משובצים') }) : null,
      tot.warn ? h('span', { class: 'cl-warn', text: ' · 🟠 ' + (tot.warn === 1 ? 'אחד' : tot.warn) + ' פחות מהנדרש' }) : null]));
    if (shown) el.appendChild(gridWrap(h('table', { class: 'cl-grid cl-main-grid' }, gridHead('מקום', slim ? '' : 'בשבוע').concat([body]))));
    else el.appendChild(h('div', { class: 'empty' }, F.miss && !F.b && !F.w ? '✓ אין מקומות שחסר בהם ניקיון.' : 'אין מקומות שמתאימים לסינון.'));

    // משימות בלי מקום במפה (למשל חלוקת נייר וסבון)
    if (F.b || F.miss) return;
    var names = [], by = {};
    T.gen.forEach(function (i) {
      if (F.w && i.w !== F.w) return;
      if (!by[i.t]) { by[i.t] = {}; names.push(i.t); }
      (by[i.t][i.d] = by[i.t][i.d] || []).push(i);
    });
    el.appendChild(h('div', { class: 'sec' }, [h('span', { text: 'משימות כלליות (בלי מקום)' }),
      h('button', { class: 'link-btn', type: 'button', text: '+ משימה כללית', onclick: function () { U.openSheet(itemSheet(null, { w: F.w || workersSorted().filter(isCleaner).map(function (w) { return w.id; })[0], d: 0 })); } })]));
    if (!names.length) { el.appendChild(h('p', { class: 'small cl-noday', text: 'אין.' })); return; }
    el.appendChild(gridWrap(h('table', { class: 'cl-grid cl-gen' }, gridHead('מה עושים', '').concat([h('tbody', {}, names.map(function (t) {
      var any = by[t][Object.keys(by[t])[0]][0];
      return h('tr', { 'data-gen': t }, [h('th', { scope: 'row', class: 'pl' }, h('span', { class: 'cl-tp', text: t }))].concat(DAYL.map(function (l, d) {
        var list = by[t][d] || [];
        return h('td', {}, list.length ? list.map(function (i) { return chipOf(i, 'button', { type: 'button', 'data-gitem': i.id, onclick: function () { U.openSheet(itemSheet(i.id)); } }); }) :
          h('button', { class: 'cl-cell none', type: 'button', 'aria-label': t + ', ' + dayFull(d) + ': אין. הוספה', onclick: function () { U.openSheet(itemSheet(null, { w: any.w, d: d, t: t, s: any.s })); } }, '+'));
      })));
    }))]))));
  }

  // ---------------------------------------------------------------- שליטה: כל העובדים בשבוע אחד – מה תוכנן, מה בוצע ומה לא
  /** היום הראשון שיש בו סימון. לפניו לא היה מעקב, ולכן לא מראים "לא סומן". */
  function trackFrom() { var m = td(); D().marks.forEach(function (x) { if (x.date < m) m = x.date; }); return m; }
  var DO_TEXT = { done: 'בוצע', no: 'לא בוצע', un: 'לא סומן', opt: 'לפי הצורך, לא סומן', moved: 'הועבר ליום אחר', info: 'עובד קבוע, לא מסמן', plan: 'מתוכנן', off: 'לפני תחילת המעקב' };
  function weekBoard(start) {
    var M = marks(), N = notes(), T0 = trackFrom(), now = td(), R = { cell: {}, gen: {}, names: [], ws: [], tot: { n: 0, due: 0, done: 0, no: 0, un: 0 } };
    var dates = [0, 1, 2, 3, 4, 5, 6].map(function (d) { return U.addDays(start, d); });
    workersSorted(true).forEach(function (w) {
      var row = { w: w, days: [], n: 0, done: 0 }, any = false;
      dates.forEach(function (date, d) {
        var s = { n: 0, done: 0, no: 0, un: 0 };
        (w.active ? expected(date, w.id) : []).forEach(function (e) {
          var k = date + '|' + e.ref, mk = M[k], st = e.moved ? 'moved' : w.mode === 'info' ? 'info' : isDone(mk) ? 'done' : isNo(mk) ? 'no' :
            date >= now ? 'plan' : date < T0 ? 'off' : e.opt ? 'opt' : 'un';
          var c = { e: e, w: w, date: date, st: st, note: N[k] }, ps = (e.p || []).filter(place);
          any = true;
          if (!e.opt && !e.moved) { s.n++; if (s[st] !== undefined && st !== 'n') s[st]++; }
          ps.forEach(function (p) { var ck = p + '|' + d; (R.cell[ck] = R.cell[ck] || []).push(c); });
          if (!ps.length) {
            if (!R.gen[e.t]) { R.gen[e.t] = {}; R.names.push(e.t); }
            (R.gen[e.t][d] = R.gen[e.t][d] || []).push(c);
          }
        });
        row.days.push(s); row.n += s.n; row.done += s.done;
        if (w.mode === 'info') return;
        R.tot.n += s.n; R.tot.done += s.done; R.tot.no += s.no; R.tot.un += s.un;
        if (date <= now && date >= T0) R.tot.due += s.n;
      });
      if (any) R.ws.push(row);
    });
    R.dates = dates; R.T0 = T0;
    return R;
  }
  /** עובד בפריט אחד ביום אחד: מלא = בוצע, חלול = לא. לחיצה פותחת את החלון של הפריט (סימון, הערה, העברה). */
  function doChip(c, F) {
    var info = c.st === 'info', sy = { done: '✓', no: '✗', moved: '↪' }[c.st], txt = c.e.t + ' · ' + c.w.name + (c.e.s ? ' · ' + c.e.s : '') + ' · ' + DO_TEXT[c.st] + (c.note ? ' · הערה: ' + c.note.text : '');
    var a = { class: 'cl-tw do s-' + c.st + (F.w && F.w !== c.w.id ? ' dim' : ''), style: '--h:' + hueOf(c.w), title: txt, 'data-do': c.date + '|' + c.e.ref };
    if (!info) { a.type = 'button'; a['aria-label'] = txt; a.onclick = function () { U.openSheet(noteSheet(c.date, c.e)); }; }
    return h(info ? 'span' : 'button', a, [sy ? h('span', { class: 'sy', text: sy }) : null, h('b', { text: (c.e.extra ? '⭐' : '') + wName(c.w) + (c.note ? ' 📝' : '') }), c.e.s && isCleaner(c.w) && !narrow() ? h('small', { text: c.e.s }) : null]);
  }
  function viewBoard(el) {
    weekNav(el);
    var F = C.bd, R = weekBoard(C.wk), now = td(), t = R.tot;
    if (F.w && !R.ws.some(function (r) { return r.w.id === F.w; })) F.w = '';
    el.appendChild(h('div', { class: 'team-sum cl-sum' }, !t.n && !R.ws.length ? 'אין ניקיון מתוכנן בשבוע הזה.' :
      C.wk > now ? 'מתוכננים ' + t.n + ' פריטים בשבוע הזה.' :
      !t.due ? 'אין סימונים בשבוע הזה: המעקב התחיל ב-' + U.shortDate(R.T0) + '.' :
      [(C.wk === weekStart(now) ? 'עד עכשיו: ' : '') + 'בוצעו ' + t.done + ' מתוך ' + t.due,
        t.no ? h('span', { class: 'bad-text', text: ' · ✗ ' + t.no + ' לא בוצעו' }) : null,
        t.un ? h('span', { class: 'cl-warn', text: ' · ▢ ' + t.un + ' לא סומנו' }) : null,
        t.due && t.done >= t.due ? ' ✓' : null]));
    if (!R.ws.length) return;

    // סיכום: עובדים × ימים. שם העובד (בצבע שלו) הוא גם הסינון
    var head = function (first) { return [h('colgroup', {}, [h('col', { class: 'p' })].concat(DAYL.map(function () { return h('col'); }))),
      h('thead', {}, h('tr', {}, [h('th', { scope: 'col', text: first })].concat(R.dates.map(function (date, d) {
        return h('th', { scope: 'col', class: date === now ? 'now' : '', 'aria-label': dayFull(d) + ' ' + U.shortDate(date) }, [DAYL[d], h('small', { text: (isHoly(date) ? '🕯️ חג' : U.shortDate(date)) })]);
      }))))]; };
    el.appendChild(gridWrap(h('table', { class: 'cl-grid cl-sumgrid' }, head('עובד').concat([h('tbody', {}, R.ws.map(function (r) {
      var info = r.w.mode === 'info';
      return h('tr', { 'data-sumw': r.w.id }, [h('th', { scope: 'row', class: 'pl' }, wChip(r.w, F, info ? 'לא מסמן' : C.wk > now ? String(r.n) : r.done + '/' + r.n))].concat(r.days.map(function (s, d) {
        var date = R.dates[d], past = date < now && date >= R.T0 && !info, full = !info && s.n && s.done >= s.n;
        return h('td', { class: 'sm' + (full ? ' ok' : past && s.n ? (s.done || s.no ? ' bad' : ' none') : ''), 'data-sumd': r.w.id + '|' + d, text: !s.n ? '' : info || date > now || date < R.T0 ? String(s.n) : s.done + '/' + s.n });
      })));
    }))]))));

    // סינון ומקרא
    var gs = grouped(), bs = h('select', { 'aria-label': 'סינון לפי בניין', 'data-f': 'b' }, [h('option', { value: '', text: 'כל הבניינים' })].concat(gs.map(function (g) { return h('option', { value: g.b, text: g.b }); })));
    if (!gs.some(function (g) { return g.b === F.b; })) F.b = '';
    bs.value = F.b;
    bs.addEventListener('change', function () { F.b = bs.value; rerender(); });
    el.appendChild(h('div', { class: 'cl-tbar' }, [bs,
      h('button', { class: 'opt' + (F.miss ? ' on' : ''), type: 'button', 'data-f': 'miss', 'aria-pressed': F.miss ? 'true' : 'false', onclick: function () { F.miss = !F.miss; rerender(); } }, 'רק מה שלא בוצע')]));
    el.appendChild(h('div', { class: 'cl-legend cl-dleg' }, [['done', '✓', 'בוצע'], ['no', '✗', 'לא בוצע'], ['un', '', 'לא סומן'], ['plan', '', 'מתוכנן']].map(function (x) {
      return h('span', {}, [h('span', { class: 'cl-tw do s-' + x[0], style: '--h:205' }, x[1] ? h('span', { class: 'sy', text: x[1] }) : null), x[2]]); })));

    // המפה: מקומות × ימים
    var body = h('tbody'), shown = 0;
    function pick(list) { return (list || []).filter(function (c) { return !F.miss || c.st === 'no' || c.st === 'un'; }); }
    function cells(get) {
      var has = false, tds = R.dates.map(function (date, d) {
        var list = pick(get(d));
        if (list.some(function (c) { return !F.w || c.w.id === F.w; })) has = true;
        return h('td', { class: 'dc' + (date === now ? ' now' : '') }, list.map(function (c) { return doChip(c, F); }));
      });
      return has ? tds : null;
    }
    gs.forEach(function (g) {
      if (F.b && g.b !== F.b) return;
      g.floors.forEach(function (fl) {
        var rows = [];
        fl.list.forEach(function (p) {
          var tds = cells(function (d) { return R.cell[p.id + '|' + d]; });
          if (tds) rows.push(h('tr', { 'data-row': p.id }, [h('th', { scope: 'row', class: 'pl' }, h('button', { class: 'cl-tp', type: 'button', 'data-place': p.id, onclick: function () { U.openSheet(placeSheet(p.id)); } }, h('span', { class: 'pn', text: p.n })))].concat(tds)));
        });
        if (!rows.length) return;
        shown += rows.length;
        body.appendChild(groupRow(g.b, fl.f, 8));
        rows.forEach(function (r) { body.appendChild(r); });
      });
    });
    var gen = F.b ? [] : R.names.map(function (t) {
      var tds = cells(function (d) { return R.gen[t][d]; });
      return tds ? h('tr', { 'data-gen': t }, [h('th', { scope: 'row', class: 'pl' }, h('span', { class: 'cl-tp' }, h('span', { class: 'pn', text: t })))].concat(tds)) : null;
    }).filter(function (x) { return x; });
    if (gen.length) {
      shown += gen.length;
      body.appendChild(h('tr', { class: 'cl-tg' }, h('th', { colspan: '8', scope: 'colgroup' }, h('span', { text: 'משימות כלליות ונוספות (בלי מקום)' }))));
      gen.forEach(function (r) { body.appendChild(r); });
    }
    if (shown) el.appendChild(gridWrap(h('table', { class: 'cl-grid cl-dogrid' }, head('מקום').concat([body]))));
    else el.appendChild(h('div', { class: 'empty', text: F.miss ? '✓ אין מה שלא בוצע.' : 'אין ניקיון שמתאים לסינון.' }));
  }

  /** תא בטבלה: מי מנקה את המקום ביום הזה. פריט שמשותף לכמה מקומות – השינוי חל רק על המקום הזה. */
  function cellSheet(pid, d) {
    var p = place(pid), cur = (tableData().cell[pid + '|' + d] || []).slice(), also = [];
    function blank() { return { id: '', w: '', s: '', opt: false, t: '', rest: [] }; }
    var ents = cur.map(function (i) {
      var rest = i.p.filter(function (x) { return x !== pid && place(x); });
      return { id: i.id, w: i.w, s: i.s, opt: i.opt, t: i.t, was: i, rest: rest, keep: placeNames(rest).join(' + ').slice(0, 120), off: false };
    });
    if (!ents.length) ents.push(blank());
    function changed(e) { return e.off || e.w !== e.was.w || e.s !== e.was.s || e.opt !== e.was.opt; }
    function send(list, btn) {
      var keep = {};
      ents.forEach(function (e) { if (e.rest.length) keep[e.id] = e.keep.trim(); });
      save('cell', { place: pid, day: d, base: cur.map(function (i) { return i.id; }), keep: keep, also: also.slice().sort(),
        list: list.map(function (e) { return { id: e.id, w: e.w, s: e.s, opt: e.opt, t: e.rest.length ? '' : e.t.trim() }; }) }, false, btn);
    }
    return function (el) {
      U.sheetHead(el, p.n + ' – ' + dayFull(d));
      el.appendChild(h('p', { class: 'small', text: p.b + (p.f ? ' · ' + p.f : '') + (p.mine ? (p.req ? ' · צריך ' + reqText(p.req) : '') : ' · ' + (p.note || 'לא באחריותנו')) }));
      var box = h('div'), first = null;
      el.appendChild(box);
      function entry(e) {
        if (e.off) return h('div', { class: 'box cl-ent off' }, [h('p', {}, [h('s', { text: worker(e.was.w).name }), ' יוסר בשמירה. ', h('button', { class: 'link-btn', type: 'button', text: 'ביטול ההסרה', onclick: function () { e.off = false; draw(); } })]), restField(e)]);
        var b = h('div', { class: 'box cl-ent', 'data-ent': e.id || 'new' }), rest = null;
        function upd() { if (rest) rest.classList.toggle('hidden', !changed(e)); }
        var ws = workerSelect('', isCleaner);
        ws.insertBefore(h('option', { value: '', text: 'בחירת עובד…' }), ws.firstChild);
        ws.value = e.w;
        ws.addEventListener('change', function () { e.w = ws.value; upd(); });
        first = first || ws;
        b.appendChild(field('מי מנקה', ws));
        var sh = [['', 'בלי'], ['בוקר', 'בוקר'], ['צהריים', 'צהריים']];
        if (e.s && !sh.some(function (o) { return o[0] === e.s; })) sh.push([e.s, e.s]);
        b.appendChild(field('משמרת', chipsField(sh, e.s, function (v) { e.s = v; upd(); })));
        if (!e.rest.length) {
          var ti = h('input', { type: 'text', value: e.t, maxlength: '120', placeholder: p.n, 'aria-label': 'מה עושים' });
          ti.addEventListener('input', function () { e.t = ti.value; });
          b.appendChild(field('מה עושים (כך זה מופיע אצל העובד)', ti));
        }
        var opt = h('input', { type: 'checkbox' });
        opt.checked = e.opt;
        opt.addEventListener('change', function () { e.opt = opt.checked; upd(); });
        b.appendChild(h('label', { class: 'check-row cl-opt' }, [opt, 'לפי הצורך – אם לא בוצע, לא נחשב חוסר']));
        if (e.rest.length) {
          b.appendChild(h('p', { class: 'small cl-shared' }, ['🔗 חלק מהפריט "' + e.was.t + '", יחד עם: ' + placeNames(e.rest).join(', ') + '. שינוי כאן חל רק על ' + p.n + '. ',
            h('button', { class: 'link-btn', type: 'button', text: 'עריכת כל הפריט', onclick: function () { U.replaceSheet(itemSheet(e.id)); } })]));
          rest = restField(e);
          b.appendChild(rest);
          upd();
        }
        if (ents.length > 1) b.appendChild(h('button', { class: 'link-btn cl-rm', type: 'button', text: '✕ הסרת העובד מהתא', onclick: function () { if (e.id) e.off = true; else ents.splice(ents.indexOf(e), 1); draw(); } }));
        return b;
      }
      /** מה נשאר אצל העובד משאר המקומות, אחרי שהמקום הזה יצא מהפריט המשותף. */
      function restField(e) {
        if (!e.rest.length) return null;
        var i = h('input', { type: 'text', value: e.keep, maxlength: '120', 'aria-label': 'מה נשאר לעובד', 'data-rest': e.id });
        i.addEventListener('input', function () { e.keep = i.value; });
        return h('div', { class: 'cl-rest' }, field('מה נשאר אצל ' + worker(e.was.w).name + ' ביום הזה', i));
      }
      function draw() {
        box.textContent = '';
        ents.forEach(function (e) { box.appendChild(entry(e)); });
        box.appendChild(h('button', { class: 'link-btn', type: 'button', text: '+ עוד עובד באותו תא', onclick: function () { ents.push(blank()); draw(); } }));
        if (ents.some(function (e) { return !e.id; })) box.appendChild(field(cur.length ? 'את העובד החדש להוסיף גם בימים' : 'אותו דבר גם בימים (לא חובה)',
          multiChips(DAYL.map(function (l, i) { return [i, l]; }).filter(function (o) { return o[0] !== d; }), also)));
      }
      draw();
      var go = h('button', { class: 'btn', type: 'button', text: 'שמירה' });
      go.addEventListener('click', function () {
        if (ents.some(function (e) { return !e.off && !e.w && (e.id || !cur.length || e.t.trim() || also.length); })) { U.toast('צריך לבחור מי מנקה.'); return; }
        send(ents.filter(function (e) { return !e.off && e.w; }), go);
      });
      var acts = [go];
      if (cur.length) acts.push(h('button', { class: 'btn danger', type: 'button', text: 'ריקון התא', onclick: function (ev) {
        var sh = [];
        ents.forEach(function (e) { if (e.rest.length) sh = sh.concat(placeNames(e.rest)); });
        if (!window.confirm('להוריד את הניקיון של "' + p.n + '" ב' + dayFull(d) + ', בכל שבוע?' + (sh.length ? '\nהמקומות האחרים באותו פריט לא משתנים: ' + sh.join(', ') + '.' : ''))) return;
        send([], ev.currentTarget);
      } }));
      el.appendChild(h('div', { class: 'actions' }, acts));
      el.appendChild(h('p', { class: 'small', text: 'השינוי קבוע, לכל שבוע. לשינוי של פעם אחת: בלשונית "היום", כפתור 📝 ליד הפריט ← "העברה ליום אחר".' }));
      return cur.length ? null : first;
    };
  }

  // ---------------------------------------------------------------- תכנית שבועית
  function viewPlan(el) {
    var ws = workersSorted();
    if (!ws.length) { el.appendChild(h('div', { class: 'empty', text: 'אין עדיין עובדי ניקיון. מוסיפים בלשונית "עובדים".' })); return; }
    if (!C.planW || !worker(C.planW) || !worker(C.planW).active) C.planW = ws[0].id;
    el.appendChild(h('div', { class: 'chips cl-wchips' }, ws.map(function (w) {
      return h('button', { class: 'opt' + (C.planW === w.id ? ' on' : ''), type: 'button', 'data-w': w.id, onclick: function () { C.planW = w.id; rerender(); } }, U.firstName(w.name) === w.name ? w.name : w.name);
    })));
    var w = worker(C.planW);
    el.appendChild(h('div', { class: 'worker-head' }, [
      h('div', { class: 'wh-title', text: w.name }),
      h('div', { class: 'small', text: MODE[w.mode] + (w.kind === 'order' ? ' · ' + KIND.order : '') + (w.until ? ' · עד ' + w.until : '') + (w.note ? ' · ' + w.note : '') }),
      h('button', { class: 'link-btn', type: 'button', text: '✎ פרטי העובד', onclick: function () { U.openSheet(workerSheet(w.id)); } })
    ]));
    for (var d = 0; d <= 6; d++) {
      var items = sortItems(D().items.filter(function (i) { return i.w === w.id && i.d === d; }));
      (function (d, items) {
        el.appendChild(h('div', { class: 'cl-day-h', 'data-day': d }, [
          h('span', { text: 'יום ' + DAYN[d].replace('מוצאי שבת', '') + (d === 6 ? 'מוצאי שבת' : '') + (items.length ? ' (' + items.length + ')' : '') }),
          h('button', { class: 'link-btn', type: 'button', text: '+ הוספה', onclick: function () { U.openSheet(itemSheet(null, { w: w.id, d: d })); } })
        ]));
        if (!items.length) { el.appendChild(h('p', { class: 'small cl-noday', text: 'אין.' })); return; }
        var ul = h('div', { class: 'cl-list' });
        items.forEach(function (i) {
          var names = placeNames(i.p);
          ul.appendChild(h('button', { class: 'cl-item plan', type: 'button', 'data-item': i.id, onclick: function () { U.openSheet(itemSheet(i.id)); } }, [
            h('span', { class: 'cl-b' }, [
              h('span', { class: 'cl-t', text: i.t }),
              h('span', { class: 'cl-m' }, [i.s ? h('span', { class: 'chip', text: (SHIFT_RANK[i.s] ? '🕘 ' : '📂 ') + i.s }) : null, i.opt ? h('span', { class: 'chip', text: 'לפי הצורך' }) : null,
                names.length ? h('span', { class: 'chip', text: '📍 ' + names.join(' · ') }) : h('span', { class: 'chip', text: 'משימה כללית (בלי מקום במפה)' })])
            ]),
            h('span', { class: 'chev', text: '‹' })
          ]));
        });
        el.appendChild(ul);
      })(d, items);
    }
  }

  // ---------------------------------------------------------------- עובדים
  function userState(w) {
    if (w.mode !== 'app') return '';
    var u = w.user;
    if (!u) return 'עוד אין לו כניסה – צריך "קוד הזמנה"';
    if (!u.active) return 'הכניסה מושבתת – צריך קוד הזמנה חדש';
    if (u.locked) return '🔒 הכניסה נעולה – צריך קוד הזמנה חדש';
    if (!u.hasPin) return u.invitePending ? 'הוזמן, עוד לא נכנס' : 'עוד לא נכנס – צריך קוד הזמנה חדש';
    return '✓ מחובר לאפליקציה';
  }
  function viewWorkers(el) {
    el.appendChild(h('div', { class: 'sec' }, [h('span', { text: 'עובדי ניקיון' }),
      h('button', { class: 'link-btn', type: 'button', text: '+ עובד חדש', onclick: function () { U.openSheet(workerSheet(null)); } })]));
    var box = h('div', { class: 'people' });
    workersSorted(true).forEach(function (w) {
      var st = userState(w);
      box.appendChild(h('button', { class: 'person' + (w.active ? '' : ' off'), type: 'button', 'data-worker': w.id, onclick: function () { U.openSheet(workerSheet(w.id)); } }, [
        h('span', { class: 'avatar', text: w.name.charAt(0) }),
        h('span', { class: 'grow' }, [
          h('span', { class: 'pname' }, [w.name, w.active ? null : h('span', { class: 'role muted-role', text: 'לא פעיל' })]),
          h('span', { class: 'stats', text: MODE[w.mode] + (w.kind === 'order' ? ' · ' + KIND.order : '') + (w.until ? ' · עד ' + w.until : '') + (w.note ? ' · ' + w.note : '') }),
          st ? h('span', { class: 'pstatus' + (/^✓/.test(st) ? ' ok-text' : ''), text: st }) : null
        ]),
        h('span', { class: 'chev', text: '‹' })
      ]));
    });
    el.appendChild(box);

    var k = D().kiosk;
    var kst = !k ? 'עוד לא הוגדרה' : !k.active ? 'מושבתת' : k.locked ? '🔒 נעולה – צריך קוד הזמנה חדש' : k.hasPin ? '✓ פעילה' : k.invitePending ? 'הוזמנה, עוד לא נכנסו' : 'צריך קוד הזמנה חדש';
    el.appendChild(h('div', { class: 'box cl-kiosk-box' }, [
      h('h3', { text: '🏢 עמדת המשרד' }),
      h('p', { text: 'טלפון במשרד שבו עובדים בלי אפליקציה מסמנים מה עשו. מצב: ' + kst }),
      h('p', { class: 'small', text: 'אפשר לסמן בשם עובד גם מהטלפון שלכם: בלשונית "היום" לוחצים על הפריט.' }),
      h('button', { class: 'btn secondary small-btn', type: 'button', text: k ? 'קוד הזמנה חדש לעמדה' : 'הגדרת עמדה (קוד הזמנה)', onclick: function (e) { invite({ kiosk: true }, e.currentTarget); } })
    ]));

    if (D().isManager) {
      var sel = (D().admins || []).slice();
      var users = (D().users || []).filter(function (u) { return u.role !== 'manager'; });
      var list = h('div');
      users.forEach(function (u) {
        var cb = h('input', { type: 'checkbox' });
        cb.checked = sel.indexOf(u.id) >= 0;
        cb.addEventListener('change', function () { var i = sel.indexOf(u.id); if (cb.checked && i < 0) sel.push(u.id); if (!cb.checked && i >= 0) sel.splice(i, 1); });
        list.appendChild(h('label', { class: 'check-row', 'data-admin': u.id }, [cb, u.name]));
      });
      el.appendChild(h('div', { class: 'box cl-admins' }, [
        h('h3', { text: '👷 אחראי ניקיון' }),
        h('p', { class: 'small', text: 'מנהלים רואים את הניקיון תמיד. כאן מוסיפים עוד אחראים: הם יקבלו את הלשונית "🧹 ניקיון".' }),
        users.length ? list : h('p', { class: 'small', text: 'אין עובדים נוספים.' }),
        users.length ? h('button', { class: 'btn small-btn', type: 'button', text: 'שמירת האחראים', onclick: function (e) {
          var b = e.currentTarget; U.busy(b, true, 'שומר…');
          U.api('cleanAdmins', { ids: sel }).then(function (r) { U.busy(b, false); if (!r.ok) { U.toast(errText(r)); return; } setData(r); U.toast('נשמר ✓'); rerender(); });
        } }) : null
      ]));
    }
  }

  // ================================================================ חלונות עריכה
  function save(kind, obj, del, btn, onOk) {
    U.busy(btn, true, del ? 'מוחק…' : 'שומר…');
    return U.api('cleanSave', { kind: kind, obj: obj, del: !!del }).then(function (r) {
      U.busy(btn, false);
      if (!r.ok) { 
        if (r.error === 'auth') { U.lostLogin(); return; }
        U.toast(errText(r));
        if (r.error === 'changed' || r.error === 'task_taken') { U.closeSheet(); load(true); } // מישהו ערך את אותו תא: מציגים את המצב החדש
        return;
      }
      setData(r);
      U.closeSheet();
      U.toast(del ? 'נמחק ✓' : 'נשמר ✓');
      rerender();
      if (onOk) onOk(r);
    });
  }
  function field(label, input) { return h('div', { class: 'field' }, [h('span', { class: 'lbl', text: label }), input]); }
  function chipsField(opts, cur, onPick) {
    var row = h('div', { class: 'chips' });
    function draw() {
      row.textContent = '';
      opts.forEach(function (o) {
        row.appendChild(h('button', { class: 'opt' + (o[0] === cur ? ' on' : ''), type: 'button', 'data-v': String(o[0]), onclick: function () { cur = o[0]; onPick(cur); draw(); } }, o[1]));
      });
    }
    draw();
    return row;
  }
  /** כמה אפשרויות יחד (sel = המערך שנבחר, מתעדכן במקום). */
  function multiChips(opts, sel) {
    var row = h('div', { class: 'chips' });
    function draw() {
      row.textContent = '';
      opts.forEach(function (o) {
        row.appendChild(h('button', { class: 'opt' + (sel.indexOf(o[0]) >= 0 ? ' on' : ''), type: 'button', 'data-v': String(o[0]), 'aria-pressed': sel.indexOf(o[0]) >= 0 ? 'true' : 'false', onclick: function () {
          var i = sel.indexOf(o[0]);
          if (i >= 0) sel.splice(i, 1); else sel.push(o[0]);
          draw();
        } }, o[1]));
      });
    }
    draw();
    return row;
  }
  function workerSelect(cur, filter) {
    var s = h('select', { 'aria-label': 'עובד' });
    workersSorted().filter(filter || function () { return true; }).forEach(function (w) { s.appendChild(h('option', { value: w.id, text: w.name })); });
    if (cur) s.value = cur;
    return s;
  }
  /** בחירת מקומות: מה שנבחר למעלה, ורשימה לפי בניין וקומה עם חיפוש. */
  function placesField(sel) {
    var wrap = h('div', { class: 'cl-places-f' });
    var chosen = h('div', { class: 'cl-sel' });
    var q = h('input', { type: 'text', placeholder: '🔍 חיפוש מקום', 'aria-label': 'חיפוש מקום' });
    var list = h('div', { class: 'cl-pick-list' });
    function drawSel() {
      chosen.textContent = '';
      if (!sel.length) chosen.appendChild(h('span', { class: 'none', text: 'לא נבחר מקום (משימה כללית)' }));
      sel.forEach(function (id) { var p = place(id); if (p) chosen.appendChild(h('span', { text: p.n })); });
    }
    function drawList() {
      list.textContent = '';
      var t = q.value.trim(), b = null, f = null, all = [];
      grouped().forEach(function (g) { g.floors.forEach(function (fl) { all = all.concat(fl.list); }); });
      all.forEach(function (p) {
        if (t && (p.n + ' ' + p.b + ' ' + p.f).indexOf(t) < 0) return;
        if (p.b !== b) { b = p.b; f = null; list.appendChild(h('div', { class: 'cl-pick-b', text: '🏢 ' + b })); }
        if (p.f !== f) { f = p.f; if (f) list.appendChild(h('div', { class: 'cl-pick-f', text: f })); }
        var cb = h('input', { type: 'checkbox' });
        cb.checked = sel.indexOf(p.id) >= 0;
        cb.addEventListener('change', function () { var i = sel.indexOf(p.id); if (cb.checked && i < 0) sel.push(p.id); if (!cb.checked && i >= 0) sel.splice(i, 1); drawSel(); });
        list.appendChild(h('label', { class: 'check-row', 'data-place': p.id }, [cb, p.n + (p.mine ? '' : ' (לא באחריותנו)')]));
      });
    }
    q.addEventListener('input', drawList);
    drawSel(); drawList();
    wrap.appendChild(chosen);
    wrap.appendChild(q);
    wrap.appendChild(list);
    return wrap;
  }

  function itemSheet(id, preset) {
    var it = id ? C.ix.ref[id] : null;
    var st = it ? { w: it.w, d: it.d, s: it.s, t: it.t, p: it.p.slice(), opt: it.opt } : { w: preset.w, d: preset.d, days: [preset.d], s: preset.s || '', t: preset.t || '', p: [], opt: false };
    return function (el) {
      U.sheetHead(el, it ? 'עריכת פריט בתכנית' : 'פריט חדש בתכנית');
      var title = h('input', { type: 'text', class: 'title-input', value: st.t, placeholder: 'מה עושים? (למשל: שטיפת בית המדרש)', 'aria-label': 'מה עושים' });
      el.appendChild(field('מה עושים', title));
      var ws = workerSelect(st.w);
      el.appendChild(field('מי', ws));
      var dayOpts = DAYL.map(function (l, i) { return [i, l]; });
      if (it) el.appendChild(field('באיזה יום', chipsField(dayOpts, st.d, function (v) { st.d = v; })));
      else el.appendChild(field('באילו ימים (אפשר לבחור כמה)', multiChips(dayOpts, st.days)));
      // משמרת, או כותרת אחרת ברשימה של העובד (בסדר: הקומה, למשל "קומת קרקע")
      var custom = !!st.s && !SHIFT_RANK[st.s];
      var sIn = h('input', { type: 'text', value: custom ? st.s : '', placeholder: 'או כותרת אחרת, למשל: קומת קרקע', 'aria-label': 'כותרת ברשימה', maxlength: '20' });
      var sc = chipsField([['', 'בלי'], ['בוקר', 'בוקר'], ['צהריים', 'צהריים']], custom ? '#' : st.s, function (v) { st.s = v; sIn.value = ''; });
      sIn.addEventListener('input', function () {
        st.s = sIn.value.trim();
        Array.prototype.forEach.call(sc.children, function (b) { b.classList.toggle('on', !st.s && b.getAttribute('data-v') === ''); });
      });
      el.appendChild(field('משמרת / כותרת ברשימה', h('div', {}, [sc, sIn])));
      el.appendChild(field('אילו מקומות (בשביל המפה)', placesField(st.p)));
      var opt = h('input', { type: 'checkbox' });
      opt.checked = st.opt;
      el.appendChild(h('label', { class: 'check-row cl-opt' }, [opt, 'לפי הצורך – אם לא בוצע, לא נחשב חוסר']));
      if (it && (it.w !== st.w || it.d !== st.d)) { /* נקבע בשמירה */ }
      var go = h('button', { class: 'btn', type: 'button', text: it ? 'שמירה' : 'הוספה לתכנית' });
      go.addEventListener('click', function () {
        if (!title.value.trim()) { U.toast(ERR.no_title); title.focus(); return; }
        if (!it && !st.days.length) { U.toast('צריך לבחור לפחות יום אחד.'); return; }
        save('item', { id: it ? it.id : '', workerId: ws.value, day: st.d, days: it ? undefined : st.days.slice().sort(), shift: st.s, title: title.value.trim(), places: st.p, optional: opt.checked }, false, go);
      });
      var acts = [go];
      if (it) acts.push(h('button', { class: 'btn danger', type: 'button', text: 'מחיקה מהתכנית', onclick: function (e) {
        if (!window.confirm('למחוק את "' + it.t + '" מהתכנית?')) return;
        save('item', { id: it.id }, true, e.currentTarget);
      } }));
      el.appendChild(h('div', { class: 'actions' }, acts));
      if (it) el.appendChild(h('p', { class: 'small', text: 'שינוי של העובד או של היום יוצר פריט חדש. הסימונים מהימים שעברו נשמרים.' }));
      return title;
    };
  }

  function extraSheet(x, preset) {
    var st = x ? { w: x.w, date: x.date, t: x.t, p: x.p.slice(), note: x.note } : { w: (preset && preset.w) || '', date: (preset && preset.date) || td(), t: '', p: [], note: '' };
    return function (el) {
      U.sheetHead(el, x ? 'משימת ניקיון נוספת' : 'משימת ניקיון חד־פעמית');
      var title = h('input', { type: 'text', class: 'title-input', value: st.t, placeholder: 'מה צריך לעשות? (למשל: סידור כיסאות באולם)', 'aria-label': 'מה צריך לעשות' });
      el.appendChild(field('מה צריך לעשות', title));
      var ws = workerSelect(st.w, function (w) { return w.mode !== 'info'; });
      el.appendChild(field('למי', ws));
      var dIn = h('input', { type: 'date', value: st.date, 'aria-label': 'תאריך' });
      var opts = [[td(), 'היום'], [U.addDays(td(), 1), 'מחר'], [U.addDays(td(), 2), 'מחרתיים']];
      var dc = chipsField(opts, st.date, function (v) { st.date = v; dIn.value = v; });
      dIn.addEventListener('change', function () { if (dIn.value) { st.date = dIn.value; Array.prototype.forEach.call(dc.children, function (b) { b.classList.toggle('on', b.getAttribute('data-v') === st.date); }); } });
      el.appendChild(field('מתי', h('div', {}, [dc, h('div', { class: 'two' }, dIn)])));
      el.appendChild(field('איפה (לא חובה)', placesField(st.p)));
      var note = h('textarea', { placeholder: 'פרטים נוספים (לא חובה)', 'aria-label': 'פרטים' });
      note.value = st.note;
      el.appendChild(field('פרטים', note));
      var go = h('button', { class: 'btn', type: 'button', text: x ? 'שמירה' : 'הוספה' });
      go.addEventListener('click', function () {
        if (!title.value.trim()) { U.toast(ERR.no_title); title.focus(); return; }
        save('extra', { id: x ? x.id : '', workerId: ws.value, date: st.date, title: title.value.trim(), places: st.p, note: note.value.trim() }, false, go);
      });
      var acts = [go];
      if (x) acts.push(h('button', { class: 'btn danger', type: 'button', text: 'ביטול המשימה', onclick: function (e) {
        if (!window.confirm('לבטל את המשימה "' + x.t + '"?')) return;
        save('extra', { id: x.id }, true, e.currentTarget);
      } }));
      el.appendChild(h('div', { class: 'actions' }, acts));
      el.appendChild(h('p', { class: 'small', text: 'המשימה תופיע לעובד ברשימה של אותו יום, עם ⭐, והוא יסמן אותה כמו כל פריט.' }));
      return title;
    };
  }

  function cheer() { U.toast(CHEERS[Math.floor(Math.random() * CHEERS.length)]); }
  /** חלון של פריט ביום מסוים: פירוט (מה צריך לעשות), סימון "בוצע" / "לא בוצע" (בסדר: עם השעה שבה בוצע),
   *  הערה (למשל למה לא בוצע), והעברה נקודתית ליום אחר (באישור אחראי). החלון מתעדכן לבד כשהנתונים משתנים. */
  function noteSheet(date, e0) {
    var ui = { ask: '', to: '' }; // ask: '' / now (השאלה "ביצעת עכשיו?") / time (בחירת שעה). נשמר גם כשהחלון מתעדכן
    var fn = function (el) {
      var e = expected(date, e0.w).filter(function (x) { return x.ref === e0.ref; })[0] || e0;
      var key = date + '|' + e.ref, cur = notes()[key], mk = marks()[key], done = isDone(mk), no = isNo(mk), w = worker(e.w);
      var admin = !!C.data && C.data.mode === 'admin', mv = e.move, ord = isOrder(e);
      U.sheetHead(el, e.t);
      el.appendChild(h('div', { class: 'box cl-note-head' }, [
        h('p', { class: 'small', text: (w ? w.name + ' · ' : '') + dayLabel(date) }),
        e.moved ? h('p', { class: 'cl-moved', text: '↪ הועבר ל' + dayShort(e.moved.to) }) :
          h('p', { class: 'cl-st ' + (done ? 'ok-text' : no ? 'bad-text' : 'small'), text: done ? '✓ בוצע' + (markTime(mk) ? ' · ' + markTime(mk) : '') + (admin && !mk.pending ? ' · ' + byText(mk) : '') :
            no ? '✗ סומן "לא בוצע"' : date > td() ? 'מתוכנן' : 'עוד לא סומן' })
      ]));
      var det = details(e);
      if (det.length) el.appendChild(h('div', { class: 'box cl-det' }, [h('h3', { text: '📋 מה צריך לעשות' })].concat(det.map(function (t) { return h('p', { text: t }); }))));
      if (!e.moved && date <= td()) el.appendChild(markBox(date, e, mk, ord, admin, ui));
      if (e.moved) { // הועבר: רק ביטול (אחראי)
        el.appendChild(h('div', { class: 'box cl-move-box' }, [
          h('h3', { text: '↪ הועבר ל' + dayLabel(e.moved.to) }),
          e.moved.reason ? h('p', { text: 'סיבה: ' + e.moved.reason }) : null,
          admin ? h('button', { class: 'btn danger small-btn', type: 'button', text: 'ביטול ההעברה', onclick: function (ev) { moveAct({ op: 'cancel', id: e.moved.id }, ev.currentTarget, 'ההעברה בוטלה'); } }) :
            h('p', { class: 'small', text: 'רק אחראי יכול לבטל העברה.' })
        ]));
        return null;
      }
      if (date <= td()) { // הערה
        var ta = h('textarea', { placeholder: done ? 'למשל: חסר סבון / נוקה רק חלקית' : 'למשל: החדר היה נעול / לא היה זמן', 'aria-label': 'ההערה', maxlength: '300', 'data-keep': 'clnote' });
        ta.value = cur ? cur.text : '';
        var go = h('button', { class: 'btn small-btn', type: 'button', text: 'שמירת ההערה' });
        go.addEventListener('click', function () {
          var t = ta.value.trim();
          if (!t) { U.toast('צריך לכתוב משהו.'); ta.focus(); return; }
          U.closeSheet();
          setNote(date, e, t);
        });
        var acts = [go];
        if (cur) acts.push(h('button', { class: 'btn danger small-btn', type: 'button', text: 'מחיקת ההערה', onclick: function () { U.closeSheet(); setNote(date, e, ''); } }));
        el.appendChild(h('div', { class: 'box cl-note-box' }, [h('h3', { text: '📝 הערה' }), ta, h('div', { class: 'actions' }, acts),
          h('p', { class: 'small', text: 'ההערה לא משנה את הסימון. האחראי רואה אותה.' })]));
      }
      if (ord && !admin) return null; // עובד סדר לא מעביר ליום אחר (רק אחראי יכול)
      var box = h('div', { class: 'box cl-move-box' }, [h('h3', { text: '↪ העברה ליום אחר' })]);
      if (mv && mv.st === 'pending') {
        box.appendChild(h('p', { text: '⏳ יש בקשה להעביר ל' + dayShort(mv.to) + (mv.reason ? ' (' + mv.reason + ')' : '') + '. מחכה לאישור של אחראי.' }));
        var ma = [];
        if (admin) {
          ma.push(h('button', { class: 'btn small-btn', type: 'button', text: '✓ אישור', onclick: function (ev) { moveAct({ op: 'approve', id: mv.id }, ev.currentTarget, 'ההעברה אושרה ✓'); } }));
          ma.push(h('button', { class: 'btn danger small-btn', type: 'button', text: '✗ לא לאשר', onclick: function (ev) { moveAct({ op: 'reject', id: mv.id }, ev.currentTarget, 'הבקשה לא אושרה'); } }));
        } else if (mv.by === U.S.me.id) {
          ma.push(h('button', { class: 'btn secondary small-btn', type: 'button', text: 'ביטול הבקשה', onclick: function (ev) { moveAct({ op: 'cancel', id: mv.id }, ev.currentTarget, 'הבקשה בוטלה'); } }));
        }
        if (ma.length) box.appendChild(h('div', { class: 'actions' }, ma));
      } else if (done) {
        box.appendChild(h('p', { class: 'small', text: 'הפריט כבר סומן כבוצע ביום הזה, ולכן אין מה להעביר.' }));
      } else {
        if (mv && mv.st === 'rejected') box.appendChild(h('p', { class: 'cl-rej', text: '✗ הבקשה להעביר ל' + dayShort(mv.to) + ' לא אושרה.' }));
        box.appendChild(h('p', { class: 'small', text: admin ? 'רק הפעם: הפריט יעבור ליום שתבחרו, וביום הזה לא ייחשב חוסר.' :
          'הבקשה תישלח לאחראי. עד שהוא יאשר, הפריט נשאר ביום הזה.' }));
        var opts = [];
        for (var k = 0; k <= 7 && opts.length < 7; k++) { var d = U.addDays(td(), k); if (d !== date) opts.push([d, dayShort(d)]); }
        box.appendChild(field('לאיזה יום?', chipsField(opts, ui.to, function (v) { ui.to = v; })));
        var why = h('input', { type: 'text', placeholder: 'למה? (לא חובה)', 'aria-label': 'סיבה', maxlength: '200', 'data-keep': 'clwhy' });
        box.appendChild(why);
        box.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn small-btn', type: 'button', text: admin ? '↪ העברה' : '↪ שליחת בקשה לאחראי', onclick: function (ev) {
          var to = ui.to;
          if (!to) { U.toast('צריך לבחור לאיזה יום.'); return; }
          moveAct({ op: 'request', ref: e.ref, w: e.w, from: date, to: to, reason: why.value.trim() }, ev.currentTarget,
            admin ? 'הועבר ל' + dayShort(to) + ' ✓' : 'הבקשה נשלחה לאחראי ✓');
        } })]));
      }
      el.appendChild(box);
      return null;
    };
    fn.live = true;
    return fn;
  }
  /** סימון בתוך החלון. סדר: "ביצעתי" ← "ביצעת את זה עכשיו?" ← כן (השעה עכשיו) / לא (בוחרים שעה). */
  function markBox(date, e, mk, ord, admin, ui) {
    var mb = h('div', { class: 'box cl-mark-box' });
    var L = admin ? { ok: '✓ בוצע', no: '✗ לא בוצע', now: 'זה בוצע עכשיו?', when: 'באיזו שעה זה בוצע?' } :
      { ok: '✓ ביצעתי', no: '✗ לא ביצעתי', now: 'ביצעת את זה עכשיו?', when: 'באיזו שעה ביצעת?' };
    if (mk) {
      ui.ask = '';
      mb.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn secondary small-btn', type: 'button', text: 'ביטול הסימון', onclick: function () { setMark(date, e, 'undo'); U.toast('הסימון בוטל'); } })]));
      return mb;
    }
    if (ord && ui.ask === 'now') {
      mb.appendChild(h('h3', { text: L.now }));
      mb.appendChild(h('div', { class: 'cl-ask' }, [
        h('button', { class: 'btn', type: 'button', text: 'כן, עכשיו', onclick: function () { ui.ask = ''; U.closeSheet(); setMark(date, e, 'done', hmNow(), true); cheer(); } }),
        h('button', { class: 'btn secondary', type: 'button', text: 'לא, בשעה אחרת', onclick: function () { ui.ask = 'time'; rerender(); } })
      ]));
      return mb;
    }
    if (ord && ui.ask === 'time') {
      mb.appendChild(h('h3', { text: L.when }));
      var tm = h('input', { type: 'time', class: 'ltr cl-time-in', 'aria-label': 'שעה', 'data-keep': 'cltime' });
      if (date === td()) tm.max = hmNow();
      mb.appendChild(tm);
      mb.appendChild(h('div', { class: 'cl-ask' }, [
        h('button', { class: 'btn', type: 'button', text: 'שמירה', onclick: function () {
          var v = tm.value;
          if (!/^\d\d:\d\d$/.test(v)) { U.toast('צריך לבחור שעה.'); tm.focus(); return; }
          if (date === td() && minOf(v) > minOf(hmNow())) { U.toast(ERR.bad_time); tm.focus(); return; }
          ui.ask = ''; U.closeSheet(); setMark(date, e, 'done', v, false); cheer();
        } }),
        h('button', { class: 'btn secondary', type: 'button', text: 'חזרה', onclick: function () { ui.ask = date === td() ? 'now' : ''; rerender(); } })
      ]));
      return mb;
    }
    mb.appendChild(h('div', { class: 'cl-ask' }, [
      h('button', { class: 'btn ok-btn', type: 'button', 'data-mark': 'done', text: L.ok, onclick: function () {
        if (!ord) { U.closeSheet(); setMark(date, e, 'done'); cheer(); return; }
        ui.ask = date === td() ? 'now' : 'time'; rerender(); // יום קודם: ישר לבחירת השעה
      } }),
      h('button', { class: 'btn danger', type: 'button', 'data-mark': 'notdone', text: L.no, onclick: function () {
        setMark(date, e, 'notdone');
        U.toast('סומן "לא בוצע". כדאי לכתוב בהערה למה.');
        setTimeout(function () { var t = document.querySelector('#sheet [data-keep="clnote"]'); if (t) t.focus(); }, 80);
      } })
    ]));
    return mb;
  }
  function moveAct(req, btn, okMsg) {
    U.busy(btn, true);
    return U.api('cleanMove', req).then(function (r) {
      U.busy(btn, false);
      if (!r.ok) { if (r.error === 'auth') U.lostLogin(); else U.toast(errText(r)); return; }
      setData(r);
      U.closeSheet();
      U.toast(okMsg);
      rerender();
    });
  }

  function placeSheet(id) {
    var p = id ? place(id) : null;
    var st = p ? { n: p.n, b: p.b, f: p.f, mine: p.mine, req: p.req, note: p.note, det: p.det || '' } : { n: '', b: C.ix.buildings[0] || '', f: '', mine: true, req: 1, note: '', det: '' };
    return function (el) {
      U.sheetHead(el, p ? p.n : 'מקום חדש');
      if (p) { // מי מנקה, ומתי נוקה לאחרונה
        var c = coverage()[p.id], cs = covState(p, c);
        el.appendChild(h('div', { class: 'box' }, [
          h('h3', { text: 'בתכנית השבועית' }),
          h('p', { class: 'ps ' + cs.cls, text: cs.text }),
          c ? h('p', { text: whoText(c) }) : null
        ]));
        var M = marks(), rows = [];
        Object.keys(M).forEach(function (k) { var m = M[k], e = C.ix.ref[m.ref]; if (e && e.p.indexOf(p.id) >= 0) rows.push(m); });
        rows.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        el.appendChild(h('div', { class: 'box' }, [h('h3', { text: 'סומן לאחרונה' })].concat(rows.length ? rows.slice(0, 10).map(function (m) {
          var w = worker(m.w), e = C.ix.ref[m.ref];
          return h('p', { class: isNo(m) ? 'bad-text' : '', text: (isNo(m) ? '✗ לא בוצע: ' : '') + dayLabel(m.date) + ' – ' + (w ? w.name : '') + (e ? ' (' + e.t + ')' : '') + (isDone(m) && w && w.kind === 'order' && markTime(m) ? ' · ' + markTime(m) : '') });
        }) : [h('p', { class: 'small', text: 'אין סימונים בחודשיים האחרונים.' })])));
        var N = notes(), nr = [];
        Object.keys(N).forEach(function (k) { var n = N[k], e = C.ix.ref[n.ref]; if (e && e.p.indexOf(p.id) >= 0) nr.push(n); });
        nr.sort(function (a, b) { return a.date < b.date ? 1 : -1; });
        if (nr.length) el.appendChild(h('div', { class: 'box cl-pnotes' }, [h('h3', { text: '📝 הערות אחרונות' })].concat(nr.slice(0, 10).map(function (n) {
          var w = worker(n.w), e = C.ix.ref[n.ref];
          return h('p', {}, [h('b', { text: dayLabel(n.date) + ' – ' + (w ? w.name : '') + (e ? ' (' + e.t + ')' : '') + ': ' }), n.text]);
        }))));
      }
      var name = h('input', { type: 'text', value: st.n, placeholder: 'שם המקום', 'aria-label': 'שם המקום' });
      el.appendChild(field('שם', name));
      var bs = h('select', { 'aria-label': 'בניין' });
      C.ix.buildings.forEach(function (b) { bs.appendChild(h('option', { value: b, text: b })); });
      bs.appendChild(h('option', { value: '__new', text: '+ בניין חדש…' }));
      bs.value = st.b || '__new';
      var nb = h('input', { type: 'text', placeholder: 'שם הבניין החדש', class: bs.value === '__new' ? '' : 'hidden' });
      bs.addEventListener('change', function () { nb.classList.toggle('hidden', bs.value !== '__new'); });
      el.appendChild(field('בניין', h('div', {}, [bs, nb])));
      var floors = {};
      D().places.forEach(function (x) { if (x.f) floors[x.f] = 1; });
      var dl = h('datalist', { id: 'clFloors' }, Object.keys(floors).map(function (f) { return h('option', { value: f }); }));
      var fl = h('input', { type: 'text', value: st.f, list: 'clFloors', placeholder: 'למשל: קרקע / ראשונה', 'aria-label': 'קומה' });
      el.appendChild(field('קומה', h('div', {}, [fl, dl])));
      var mine = h('input', { type: 'checkbox' });
      mine.checked = st.mine;
      el.appendChild(h('label', { class: 'check-row' }, [mine, 'באחריות צוות הניקיון']));
      var rq = h('select', { 'aria-label': 'כמה פעמים בשבוע' });
      [[0, 'לא נדרש קבוע'], [1, 'פעם בשבוע'], [2, 'פעמיים בשבוע'], [3, '3 פעמים בשבוע'], [4, '4 פעמים בשבוע'], [5, '5 פעמים בשבוע (כל יום עבודה)'], [6, '6 פעמים בשבוע'], [7, 'כל יום (7)']].forEach(function (o) {
        rq.appendChild(h('option', { value: String(o[0]), text: o[1] }));
      });
      rq.value = String(st.req);
      el.appendChild(field('כמה פעמים בשבוע צריך לנקות', rq));
      var note = h('input', { type: 'text', value: st.note, placeholder: 'הערה (לא חובה), למשל: הדיירים מנקים', 'aria-label': 'הערה' });
      el.appendChild(field('הערה', note));
      var det = h('textarea', { placeholder: 'למשל: הכיסאות במקום, השולחנות ריקים', 'aria-label': 'פירוט', maxlength: '600', class: 'cl-det-in' });
      det.value = st.det;
      el.appendChild(field('פירוט: מה צריך לעשות במקום (העובד רואה את זה כשהוא לוחץ)', det));
      var go = h('button', { class: 'btn', type: 'button', text: p ? 'שמירה' : 'הוספת המקום' });
      go.addEventListener('click', function () {
        var b = bs.value === '__new' ? nb.value.trim() : bs.value;
        if (!name.value.trim()) { U.toast(ERR.no_name); name.focus(); return; }
        if (!b) { U.toast(ERR.no_building); return; }
        save('place', { id: p ? p.id : '', name: name.value.trim(), building: b, floor: fl.value.trim(), mine: mine.checked, req: Number(rq.value), note: note.value.trim(), details: det.value.trim() }, false, go);
      });
      var acts = [go];
      if (p) acts.push(h('button', { class: 'btn danger', type: 'button', text: 'הסרת המקום', onclick: function (e) {
        if (!window.confirm('להסיר את "' + p.n + '"?\nהניקיון של המקום הזה יירד מהתכנית של העובדים. מה שסומן עד היום נשמר.')) return;
        save('place', { id: p.id }, true, e.currentTarget);
      } }));
      el.appendChild(h('div', { class: 'actions' }, acts));
      return p ? null : name;
    };
  }

  function workerSheet(id) {
    var w = id ? worker(id) : null;
    var st = w ? { name: w.name, mode: w.mode, kind: w.kind || '', until: w.until || '', note: w.note, active: w.active } : { name: '', mode: 'kiosk', kind: '', until: '', note: '', active: true };
    return function (el) {
      U.sheetHead(el, w ? w.name : 'עובד ניקיון חדש');
      var name = h('input', { type: 'text', value: st.name, placeholder: 'שם מלא', 'aria-label': 'שם' });
      el.appendChild(field('שם', name));
      el.appendChild(field('איך מסמן', chipsField([['app', MODE.app], ['kiosk', MODE.kiosk], ['info', MODE.info]], st.mode, function (v) { st.mode = v; })));
      el.appendChild(field('סוג העבודה', chipsField([['', KIND['']], ['order', KIND.order]], st.kind, function (v) { st.kind = v; })));
      el.appendChild(h('p', { class: 'small cl-hint', text: 'סדר: לוחצים על מקום, רואים מה צריך לעשות בו, ומסמנים "ביצעתי" (עם השעה) או "לא ביצעתי".' }));
      var until = h('input', { type: 'time', class: 'ltr', value: st.until, 'aria-label': 'עד שעה' });
      el.appendChild(field('עד איזו שעה צריך לסיים (לא חובה)', until));
      el.appendChild(h('p', { class: 'small cl-hint', text: 'אם יש שעה: חצי שעה לפני – תזכורת לעובד (אם יש לו אפליקציה). בשעה עצמה – התראה למנהל אם משהו לא בוצע.' }));
      var note = h('input', { type: 'text', value: st.note, placeholder: 'למשל: ראשון עד חמישי, בוקר וצהריים', 'aria-label': 'הערה' });
      el.appendChild(field('הערה (ימים, שעות)', note));
      var act = h('input', { type: 'checkbox' });
      act.checked = st.active;
      if (w) el.appendChild(h('label', { class: 'check-row' }, [act, 'פעיל']));
      var go = h('button', { class: 'btn', type: 'button', text: w ? 'שמירה' : 'הוספת העובד' });
      go.addEventListener('click', function () {
        if (!name.value.trim()) { U.toast(ERR.no_name); name.focus(); return; }
        if (w && w.active && !act.checked && !window.confirm('להפוך את ' + w.name + ' ללא פעיל?\nהוא ייעלם מהתכנית ומהמפה, והכניסה שלו לאפליקציה תבוטל.')) return;
        save('worker', { id: w ? w.id : '', name: name.value.trim(), mode: st.mode, kind: st.kind, until: until.value || '', note: note.value.trim(), active: w ? act.checked : true }, false, go, function (r) {
          if (!w && st.mode === 'app') U.toast('נשמר ✓ עכשיו לוחצים על העובד ← "קוד הזמנה".');
          if (!w) C.planW = r.savedId;
        });
      });
      el.appendChild(h('div', { class: 'actions' }, [go]));
      if (w && w.mode === 'app' && w.active) {
        var phone = h('input', { type: 'tel', class: 'ltr', placeholder: '050-1234567', value: w.user && w.user.phone ? U.prettyPhone(w.user.phone) : '', 'aria-label': 'טלפון' });
        el.appendChild(h('div', { class: 'box' }, [
          h('h3', { text: '📱 כניסה לאפליקציה' }),
          h('p', { text: userState(w) }),
          field('הטלפון הנייד שלו (בשביל וואטסאפ וכניסה ממכשיר נוסף)', phone),
          h('button', { class: 'btn secondary', type: 'button', text: 'קוד הזמנה', onclick: function (e) { invite({ workerId: w.id, phone: phone.value }, e.currentTarget); } })
        ]));
      }
      return w ? null : name;
    };
  }

  function invite(req, btn) {
    U.busy(btn, true);
    U.api('cleanInvite', req).then(function (r) {
      U.busy(btn, false);
      if (!r.ok) { if (r.error === 'auth') U.lostLogin(); else U.toast(errText(r)); return; }
      setData(r);
      rerender();
      U.openSheet(inviteSheet(r.inviteName, r.inviteCode, r.invitePhone, r.inviteKiosk));
    });
  }
  function inviteText(name, code, kiosk) {
    var steps = '1. פותחים את הקישור: ' + U.APP_URL + '\n' +
      '2. מתקינים למסך הבית:\n' +
      '   • אייפון: בספארי, כפתור השיתוף ← "הוסף למסך הבית".\n' +
      '   • אנדרואיד: בכרום, ⋮ ← "התקנת אפליקציה" (או "הוספה למסך הבית").\n' +
      '3. פותחים מהאייקון ומקלידים את הקוד: ' + code + '\n' +
      '4. בוחרים קוד אישי של 4 ספרות (כדאי לרשום אותו).\n\nהקוד בתוקף 48 שעות.';
    if (kiosk) return 'הגדרת עמדת הניקיון בטלפון המשרד:\n\n' + steps + '\n\nאחרי זה הטלפון יציג את עובדי הניקיון, וכל אחד לוחץ על השם שלו ומסמן מה עשה.';
    return 'שלום ' + name + ',\nזו האפליקציה לסימון הניקיון: כל יום רואים מה צריך לעשות, ולוחצים על מה שסיימתם.\n\n' + steps;
  }
  function inviteSheet(name, code, phone, kiosk) {
    return function (el) {
      U.sheetHead(el, kiosk ? 'קוד הזמנה לעמדת המשרד' : 'קוד הזמנה ל' + name);
      el.appendChild(h('div', { class: 'code-big', text: code.slice(0, 3) + ' ' + code.slice(3) }));
      el.appendChild(h('p', { class: 'center small', text: 'הקוד בתוקף 48 שעות ולשימוש אחד.' }));
      var msg = inviteText(name, code, kiosk);
      el.appendChild(h('div', { class: 'pre', text: msg }));
      var acts = [];
      if (!kiosk) acts.push(h('a', { class: 'btn', href: 'https://wa.me/' + (phone || '') + '?text=' + encodeURIComponent(msg), target: '_blank', rel: 'noopener', text: 'שליחה בוואטסאפ' }));
      acts.push(h('button', { class: 'btn secondary', type: 'button', text: 'העתקת ההודעה', onclick: function () { U.copyText(msg); } }));
      el.appendChild(h('div', { class: 'actions' }, acts));
    };
  }

  // ================================================================ הגדרות (עובד ניקיון / עמדה)
  function settingsSheet() {
    return function (el) {
      U.sheetHead(el, 'הגדרות');
      el.appendChild(h('div', { class: 'info' }, [h('span', { class: 'k', text: 'מחובר בתור: ' }), U.S.me.name]));
      var ib = U.installBox();
      if (ib) el.appendChild(ib);
      if (U.S.me.scope === 'clean') el.appendChild(h('div', { class: 'box cl-push' }, U.pushHere() ? [
        h('p', { class: 'ok-text', text: '🔔 התראות פעילות בטלפון הזה' }),
        h('button', { class: 'btn secondary small-btn', type: 'button', text: 'התראת ניסיון', onclick: function (ev) { U.testPush(ev.currentTarget); } })
      ] : [
        h('p', { text: '🔔 התראות: תזכורת כשמתקרבת השעה לסיים.' }),
        h('button', { class: 'btn small-btn', type: 'button', text: 'הפעלת התראות', onclick: function (ev) { U.enablePush(ev.currentTarget); } })
      ]));
      el.appendChild(h('div', { class: 'actions' }, [
        h('button', { class: 'btn secondary', type: 'button', text: 'רענון', onclick: function (e) {
          var b = e.currentTarget; U.busy(b, true, 'מרענן…');
          flushQ().then(function () { return load(true); }).then(function () { U.busy(b, false); U.toast(C.net === 'ok' ? 'עודכן ✓' : 'אין חיבור לשרת כרגע'); });
        } }),
        h('button', { class: 'btn secondary', type: 'button', text: 'בדיקת עדכון לאפליקציה', onclick: U.checkForUpdate })
      ]));
      el.appendChild(h('button', { class: 'danger-link', type: 'button', text: 'יציאה מהמכשיר הזה', onclick: function () {
        if (!window.confirm('לצאת מהאפליקציה במכשיר הזה?' + (C.q.length ? '\nשימו לב: יש סימונים שעוד לא נשמרו, והם יימחקו.' : ''))) return;
        U.logout();
      } }));
      el.appendChild(h('p', { class: 'small', text: 'גרסה ' + U.version }));
    };
  }

  function badge() { return C.data && C.data.mode === 'admin' ? pendingMoves().length : 0; }

  var CSS = [
    'body.scoped #tabs, body.scoped #fab, body.scoped #searchWrap { display: none !important; }',
    '.cl-sub { display: flex; flex-wrap: wrap; gap: 6px; margin: 12px 0 4px; }',
    '.cl-sub .opt { flex: 1 1 21%; padding: 7px 4px; font-weight: 700; white-space: nowrap; }',
    '@media (min-width: 701px) { .cl-sub .opt { flex: 1 1 0; } }',
    '.cl-modes { margin: 10px 0 2px; }',
    '.cl-nav { display: flex; align-items: center; gap: 6px; margin: 8px 0 4px; background: var(--card); border-radius: 14px; box-shadow: var(--shadow); padding: 2px 4px; }',
    '.cl-nav .grow { flex: 1; text-align: center; }',
    '.cl-nav-d { font-weight: 700; }',
    '.cl-nav .link-btn { padding: 2px 6px; font-size: 14px; }',
    '.cl-arrow { font-size: 30px; color: var(--brand); }',
    '.cl-top-acts { margin-top: 8px; }',
    '.cl-sum { margin-top: 10px; }',
    '.cl-sum.bad, .bad-text { color: var(--bad); }',
    '.cl-card { background: var(--card); border-radius: 14px; box-shadow: var(--shadow); padding: 10px 12px; margin: 10px 0; }',
    '.cl-card-h { display: flex; align-items: center; gap: 10px; font-weight: 800; }',
    '.cl-card-h .grow { flex: 1; min-width: 0; }',
    '.avatar.small { width: 34px; height: 34px; font-size: 15px; }',
    '.cl-cnt { font-weight: 800; color: var(--muted); }',
    '.cl-prog { height: 8px; background: var(--line); border-radius: 99px; overflow: hidden; margin: 8px 0 2px; }',
    '.cl-prog > span { display: block; height: 100%; background: var(--ok); border-radius: 99px; }',
    '.cl-progress { margin: 10px 2px 4px; }',
    '.cl-prog-t { font-weight: 700; font-size: 15px; color: var(--muted); }',
    '.cl-list { display: flex; flex-direction: column; gap: 8px; }',
    '.cl-item { display: flex; align-items: center; gap: 12px; width: 100%; text-align: start; border: 0; font: inherit; color: inherit; cursor: pointer;',
    '  background: var(--card); border-radius: 14px; box-shadow: var(--shadow); padding: 10px 12px; min-height: 66px; }',
    '.cl-item .ring { flex: none; width: 36px; height: 36px; border-radius: 50%; border: 2.5px solid var(--muted); display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 800; font-size: 20px; }',
    '.cl-item.done .ring { background: var(--ok); border-color: var(--ok); }',
    '.cl-item.done .cl-t { text-decoration: line-through; color: var(--muted); font-weight: 600; }',
    '.cl-item .cl-b { flex: 1; min-width: 0; display: flex; flex-direction: column; }',
    '.cl-t { font-weight: 700; font-size: 18px; overflow-wrap: anywhere; }',
    '.cl-m { display: flex; flex-wrap: wrap; gap: 2px 10px; font-size: 14px; color: var(--muted); margin-top: 2px; min-width: 0; }',
    '.cl-m .chip { white-space: normal; overflow-wrap: anywhere; min-width: 0; }',
    '.cl-row { display: flex; gap: 6px; align-items: stretch; }',
    '.cl-row > .cl-item { flex: 1; min-width: 0; }',
    '.cl-note-btn { flex: none; width: 50px; border: 0; border-radius: 14px; background: var(--card); box-shadow: var(--shadow); cursor: pointer; font: inherit; color: var(--muted);',
    '  display: flex; flex-direction: column; align-items: center; justify-content: center; gap: 1px; font-size: 19px; padding: 4px 0; }',
    '.cl-note-btn small { font-size: 10.5px; font-weight: 700; line-height: 1.15; }',
    '.cl-item.notdone .ring { background: var(--bad); border-color: var(--bad); }',
    '.cl-no { color: var(--bad); font-weight: 700; }',
    '.cl-time { color: var(--ok); font-weight: 700; }',
    '.cl-item .chev { flex: none; color: var(--muted); font-size: 22px; }',
    '.cl-until { font-weight: 800; color: var(--brand); margin: 2px 0; }',
    '.cl-card-sub { display: block; font-size: 13px; font-weight: 600; color: var(--muted); }',
    '.cl-det { background: var(--brand-soft); }',
    '.cl-det p { margin: 4px 0 0; font-size: 17px; line-height: 1.5; }',
    '.cl-ask { display: flex; gap: 8px; margin-top: 6px; }',
    '.cl-ask .btn { flex: 1; }',
    '.btn.ok-btn { background: var(--ok); border-color: var(--ok); color: #fff; }',
    '.cl-time-in { font-size: 22px; width: 100%; margin-top: 4px; }',
    '.cl-det-in { width: 100%; min-height: 70px; }',
    '.cl-st { font-weight: 700; }',
    '.cl-push { border: 2px solid var(--brand); }',
    '.cl-push p { margin: 0 0 8px; font-weight: 600; }',
    '.cl-item.moved { opacity: .7; }',
    '.cl-item.moved .ring { border-style: dashed; color: var(--muted); }',
    '.cl-moved { color: var(--muted); font-weight: 700; }',
    '.cl-rej { color: var(--bad); font-weight: 700; }',
    '.cl-moves { border: 2px solid var(--warn); }',
    '.cl-mv { border-top: 1px solid var(--line); padding: 8px 0 2px; }',
    '.cl-mv:first-of-type { border-top: 0; }',
    '.cl-mv-acts { display: flex; gap: 8px; margin-top: 6px; }',
    '.cl-mv-acts .btn { flex: 1; }',
    '.cl-move-box input { margin-top: 8px; }',
    '.cl-note-box textarea { width: 100%; }',
    '.cl-note-btn.has { background: var(--brand-soft); color: var(--brand); }',
    '.cl-row.compact .cl-note-btn { width: 44px; box-shadow: none; background: var(--bg); font-size: 17px; }',
    '.cl-row.compact .cl-note-btn.has { background: var(--brand-soft); }',
    '.cl-note { display: block; margin-top: 4px; font-size: 14px; font-weight: 600; color: var(--brand); background: var(--brand-soft); border-radius: 8px; padding: 2px 8px; overflow-wrap: anywhere; }',
    '.cl-item.done .cl-note { text-decoration: none; }',
    '.ps.cl-pnote { color: var(--brand); font-weight: 600; }',
    '.cl-note-head p { margin: 4px 0 0; }',
    '.cl-pnotes p { font-size: 15px; }',
    '.cl-item.compact { min-height: 52px; padding: 7px 10px; box-shadow: none; background: var(--bg); }',
    '.cl-item.compact .ring { width: 30px; height: 30px; font-size: 17px; }',
    '.cl-item.compact .cl-t { font-size: 16px; }',
    '.cl-item.plan { min-height: 52px; }',
    '.cl-item.plan .cl-t { font-size: 16px; }',
    '.cl-in-card { margin-top: 6px; }',
    '.cl-in-card .cl-list { gap: 6px; }',
    '.cl-extra { color: var(--warn); font-weight: 700; }',
    '.cl-pend { color: var(--warn); font-weight: 700; }',
    '.cl-by { color: var(--ok); }',
    '.cl-edit-extra { font-size: 14px; padding: 0 6px 4px; text-align: start; }',
    '.cl-shift { font-weight: 800; color: var(--brand); margin: 14px 4px 6px; font-size: 15px; }',
    '.cl-in-card .cl-shift { margin: 8px 2px 4px; font-size: 14px; }',
    '.cl-days { display: flex; gap: 6px; overflow-x: auto; padding: 10px 0 4px; }',
    '.cl-day { display: flex; flex-direction: column; align-items: center; min-width: 64px; padding: 5px 10px; line-height: 1.2; flex: none; }',
    '.cl-day-n { font-weight: 700; font-size: 15px; }',
    '.cl-day-c { font-size: 13px; color: var(--muted); }',
    '.cl-day.all .cl-day-c { color: var(--ok); font-weight: 700; }',
    '.cl-past { background: var(--warn-bg); color: var(--warn); border-radius: 12px; padding: 8px 12px; margin: 8px 0 0; font-weight: 700; }',
    '.cl-hello { font-size: 21px; font-weight: 800; margin-bottom: 2px; }',
    '.cl-qbar { background: var(--warn-bg); color: var(--warn); border-radius: 12px; padding: 8px 12px; margin: 10px 0 0; font-weight: 700; font-size: 15px; }',
    '.kiosk-grid { display: grid; grid-template-columns: repeat(auto-fill, minmax(150px, 1fr)); gap: 12px; margin: 14px 0; }',
    '.kiosk-btn { display: flex; flex-direction: column; align-items: center; gap: 6px; border: 0; background: var(--card); border-radius: 18px; box-shadow: var(--shadow); padding: 18px 10px; cursor: pointer; font: inherit; color: inherit; min-height: 150px; justify-content: center; }',
    '.kiosk-btn .avatar { width: 58px; height: 58px; font-size: 26px; }',
    '.kiosk-btn .kn { font-weight: 800; font-size: 19px; text-align: center; }',
    '.kiosk-btn .kp { font-size: 14px; color: var(--muted); text-align: center; }',
    '.kiosk-btn.all .kp { color: var(--ok); font-weight: 700; }',
    '.cl-kiosk-top { margin: 10px 0 0; }',
    '.cl-legend { display: flex; flex-wrap: wrap; gap: 4px 14px; font-size: 13px; color: var(--muted); margin: 8px 4px 0; }',
    '.cl-legend > span { display: inline-flex; align-items: center; gap: 5px; }',
    '.cl-hint { margin: 6px 4px 0; }',
    '.cl-dot { flex: none; width: 13px; height: 13px; border-radius: 50%; background: var(--line); display: inline-block; }',
    '.cl-dot.ok { background: var(--ok); } .cl-dot.bad { background: var(--bad); } .cl-dot.due { background: #e3a900; }',
    '.cl-dot.warn { background: #f08c00; } .cl-dot.info { background: var(--brand); } .cl-dot.none { background: var(--line); }',
    '.cl-dot.na { background: transparent; border: 2px dashed var(--muted); }',
    '.cl-bld { display: flex; justify-content: space-between; align-items: baseline; gap: 8px; flex-wrap: wrap; font-size: 18px; font-weight: 800; margin: 20px 4px 4px; }',
    '.cl-bld-c { font-size: 13px; font-weight: 700; color: var(--bad); }',
    '.cl-floor { font-weight: 700; color: var(--muted); margin: 10px 6px 4px; font-size: 14px; }',
    '.cl-place { display: flex; align-items: center; gap: 10px; width: 100%; text-align: start; border: 0; font: inherit; color: inherit; cursor: pointer;',
    '  background: var(--card); border-radius: 12px; box-shadow: var(--shadow); padding: 9px 12px; margin: 5px 0; }',
    '.cl-place .grow { flex: 1; min-width: 0; }',
    '.cl-place .pn { display: block; font-weight: 700; }',
    '.ps { display: block; font-size: 14px; color: var(--muted); }',
    '.ps.bad { color: var(--bad); font-weight: 700; } .ps.warn { color: var(--warn); font-weight: 700; } .ps.ok { color: var(--ok); } .ps.due { color: var(--warn); }',
    '.cl-place.st-na { opacity: .7; }',
    '.cl-wchips { margin: 12px 0 4px; }',
    '.cl-day-h { display: flex; justify-content: space-between; align-items: center; margin: 16px 4px 6px; font-weight: 800; color: var(--brand); }',
    '.cl-noday { margin: 0 6px; }',
    '.cl-sel { display: flex; flex-wrap: wrap; gap: 6px; margin: 0 0 8px; }',
    '.cl-sel span { background: var(--brand-soft); color: var(--brand); border-radius: 999px; padding: 2px 10px; font-size: 14px; font-weight: 600; }',
    '.cl-sel span.none { background: none; color: var(--muted); font-weight: 400; padding: 0; }',
    '.cl-pick-list { max-height: 300px; overflow-y: auto; border: 1px solid var(--line); border-radius: 12px; padding: 2px 10px 8px; margin-top: 8px; background: var(--card); }',
    '.cl-pick-b { font-weight: 800; margin: 10px 0 0; }',
    '.cl-pick-f { font-size: 13px; color: var(--muted); font-weight: 700; margin: 6px 0 0; }',
    '.cl-pick-list .check-row { padding: 4px 0; }',
    '.cl-opt { margin-top: 8px; }',
    '.cl-info p { font-size: 15px; }',
    '.cl-none { margin: 8px 4px; }',
    // הטבלה: רחבה יותר משאר המסכים, כותרת הימים ושם המקום נשארים במקום בזמן גלילה
    'main:has(.cl-grid), main:has(.cl-wk) { max-width: 1380px; }',
    // רשימת המשימות המיוחדות
    '.cl-task.sel { outline: 2px solid var(--brand); background: var(--brand-soft); } .cl-task .ring { border-radius: 9px; } .cl-task.sel .ring { background: var(--brand); border-color: var(--brand); color: var(--brand-text); }',
    '.cl-tbar2 { position: sticky; bottom: calc(10px + env(safe-area-inset-bottom)); z-index: 3; display: flex; gap: 8px; margin: 12px 0; padding: 8px; background: var(--card); border-radius: 14px; box-shadow: 0 2px 14px rgba(0,0,0,.22); }',
    '.cl-tbar2 .btn { flex: 1; } .cl-tbar2 .btn.secondary { flex: none; }',
    '.cl-given { background: var(--card); box-shadow: var(--shadow); } .cl-given.late { border-inline-start: 4px solid var(--bad); } .cl-given .cl-mv-acts { flex-wrap: wrap; } .cl-given .btn { flex: 1 1 auto; }',
    '.cl-done { margin: 16px 4px; } .cl-done summary { cursor: pointer; font-weight: 700; color: var(--ok); padding: 6px 0; } .cl-done p { margin: 4px 0; font-size: 15px; }',
    '.cl-newtasks { min-height: 150px; }',
    // הדף השבועי: במחשב עמודה לכל יום, כמו בדף; בטלפון יום מתחת ליום
    '.cl-wk { display: grid; grid-template-columns: repeat(var(--n), minmax(0, 1fr)); gap: 8px; margin: 10px 0; align-items: start; }',
    '@media (max-width: 900px) { .cl-wk { grid-template-columns: minmax(0, 1fr); } }',
    '.cl-wkd { background: var(--card); border-radius: 12px; box-shadow: var(--shadow); padding: 4px 8px 6px; } .cl-wkd.today { outline: 2px solid var(--brand); } .cl-wkd.off { opacity: .6; }',
    '.cl-wkh { display: flex; align-items: center; gap: 6px; min-height: 42px; font-weight: 700; border-bottom: 1px solid var(--line); } .cl-wkh .grow { flex: 1; } .cl-wkh .cl-cnt { font-size: 14px; } .cl-wkh .link-btn { white-space: nowrap; }',
    '.cl-wkr { display: flex; align-items: stretch; border-bottom: 1px solid var(--line); }',
    '.cl-wki { flex: 1; min-width: 0; display: flex; align-items: center; gap: 8px; min-height: 44px; padding: 4px 2px; border: 0; background: none; color: inherit; font: inherit; font-size: 15px; line-height: 1.25; text-align: start; cursor: pointer; overflow-wrap: anywhere; }',
    '.cl-wki:disabled { cursor: default; } .cl-wki .grow { flex: 1; min-width: 0; } .cl-wki small { color: var(--muted); font-size: 12.5px; } .cl-wki small.nt { display: block; color: var(--brand); }',
    '.cl-wki .sq { flex: none; width: 27px; height: 27px; border: 2px solid var(--muted); border-radius: 7px; display: flex; align-items: center; justify-content: center; color: #fff; font-weight: 800; font-size: 17px; }',
    '.cl-wki.done .sq { background: var(--ok); border-color: var(--ok); } .cl-wki.notdone .sq { background: var(--bad); border-color: var(--bad); }',
    '.cl-wkn { flex: none; width: 34px; border: 0; background: none; cursor: pointer; opacity: .55; font-size: 15px; padding: 0; }',
    '.cl-did { padding: 8px 0 4px; }',
    '.cl-warn { color: var(--warn); }',
    '.cl-tbar { display: flex; flex-wrap: wrap; gap: 8px; margin: 10px 0 0; align-items: center; }',
    '.cl-tbar select { width: auto; flex: 1 1 130px; max-width: 230px; padding: 7px 10px; font-size: 15px; background: var(--card); }',
    '.cl-tbar .btn { width: auto; flex: none; margin-inline-start: auto; }',
    '.cl-grid-w { margin: 10px 0; background: var(--card); border-radius: 12px; box-shadow: var(--shadow); }',
    '.cl-grid { border-collapse: separate; border-spacing: 0; table-layout: fixed; width: 100%; font-size: 14px; line-height: 1.25; }',
    '.cl-grid col.p { width: 204px; } .cl-grid col.r { width: 112px; }',
    '.cl-grid thead th { position: sticky; top: var(--top, 0); z-index: 2; background: var(--brand); color: var(--brand-text); padding: 8px 4px; font-size: 15px; }',
    '.cl-grid thead th:first-child { inset-inline-start: 0; z-index: 3; text-align: start; padding-inline-start: 12px; }',
    '.cl-grid td { border-bottom: 1px solid var(--line); border-inline-start: 1px solid var(--line); padding: 0; height: 36px; vertical-align: top; }',
    '.cl-grid th.pl { position: sticky; inset-inline-start: 0; z-index: 1; background: var(--card); border-bottom: 1px solid var(--line); padding: 0; text-align: start; height: 36px; }',
    '.cl-tp { display: flex; align-items: center; gap: 8px; width: 100%; min-height: 36px; padding: 3px 10px; border: 0; background: none; font: inherit; color: inherit; text-align: start; overflow-wrap: anywhere; }',
    'button.cl-tp { cursor: pointer; } .cl-tp .grow { flex: 1; min-width: 0; } .cl-tp .pn { display: block; font-weight: 700; } .cl-tp .ps { font-size: 12px; font-weight: 400; }',
    '.cl-tg th { background: var(--brand-soft); color: var(--brand); text-align: start; padding: 6px 0; font-weight: 600; }',
    '.cl-tg b { font-weight: 700; }',
    '.cl-tg th > span { position: sticky; inset-inline-start: 10px; display: inline-block; }',
    '.cl-grid td.rq { text-align: center; padding: 3px 4px; white-space: nowrap; vertical-align: middle; } .cl-grid td.rq .ps { display: inline; margin-inline-start: 5px; }',
    '.cl-grid td.rq .ps { font-size: 12px; }',
    '.cl-req { display: inline-block; width: 46px; min-height: 0; height: 28px; border-radius: 8px; padding: 0 4px; font-size: 15px; font-weight: 700; text-align: center; text-align-last: center; }',
    '.cl-cell { display: flex; flex-direction: column; justify-content: center; gap: 3px; width: 100%; height: 100%; min-height: 36px; padding: 3px; border: 0; background: none; font: inherit; color: inherit; cursor: pointer; }',
    '.cl-cell.none { align-items: center; justify-content: center; color: var(--muted); opacity: .45; font-size: 18px; }',
    '.cl-tw { display: block; width: 100%; background: hsl(var(--h) 62% 90%); border: 1px solid transparent; border-radius: 8px; padding: 3px 4px; text-align: center; font: inherit; color: inherit; overflow-wrap: anywhere; }',
    '.cl-tw b { font-size: 13px; font-weight: 700; } .cl-tw small { font-size: 11px; color: var(--muted); margin-inline-start: 4px; }',
    '.cl-tw.opt { min-height: 0; background: none; border: 1px dashed hsl(var(--h) 40% 55%); } .cl-tw.dim { opacity: .35; }',
    '.cl-gen td { padding: 4px; } .cl-gen td > .cl-tw { cursor: pointer; } .cl-gen td > .cl-tw + .cl-tw { margin-top: 3px; } .cl-gen .cl-tp { font-weight: 700; } .cl-gen .cl-cell { min-height: 38px; }',
    '@media (hover: hover) { .cl-cell:hover, button.cl-tp:hover { background: var(--brand-soft); opacity: 1; } }',
    '.cl-cell:focus-visible, .cl-tp:focus-visible { outline: 2px solid var(--brand); outline-offset: -2px; }',
    // מסך השליטה: מלא = בוצע, חלול = לא בוצע / לא סומן, בהיר = עוד לא הגיע הזמן
    '.cl-grid td.dc { padding: 3px; } .cl-grid td.dc > .cl-tw + .cl-tw { margin-top: 3px; } .cl-grid td.dc > button.cl-tw { cursor: pointer; }',
    '.cl-grid td.now { background: color-mix(in srgb, var(--brand) 7%, transparent); } .cl-grid thead th.now { text-decoration: underline; text-underline-offset: 3px; }',
    '.cl-grid thead th small { font-weight: 400; font-size: 12.5px; margin-inline-start: 5px; }',
    '.cl-tw .sy { font-weight: 800; margin-inline-end: 3px; }',
    '.cl-tw.s-done { background: hsl(var(--h) 60% 78%); border-color: hsl(var(--h) 45% 58%); } .cl-tw.s-done .sy { color: #14602b; }',
    '.cl-tw.s-no { background: none; border: 2px solid var(--bad); } .cl-tw.s-no .sy { color: var(--bad); }',
    '.cl-tw.s-un { background: none; border: 2px solid hsl(var(--h) 42% 52%); }',
    '.cl-tw.s-opt, .cl-tw.s-moved { background: none; border: 1px dashed var(--muted); } .cl-tw.s-opt b, .cl-tw.s-moved b, .cl-tw.s-off b { font-weight: 400; color: var(--muted); }',
    '.cl-tw.s-plan { opacity: .75; } .cl-tw.s-off { background: none; } .cl-tw.do.dim { opacity: .25; }',
    '.cl-dleg .cl-tw { width: 26px; height: 20px; padding: 0; line-height: 17px; } .cl-dleg .sy { margin: 0; font-size: 13px; }',
    '.cl-wstrip { display: flex; flex-wrap: wrap; gap: 6px; margin: 10px 0 0; } .cl-wstrip .cl-tw { width: auto; padding: 6px 12px; border-radius: 999px; }',
    '.cl-wc { cursor: pointer; } .cl-wc.on { outline: 2px solid var(--brand); outline-offset: 1px; }',
    '.cl-sumgrid th.pl { padding: 3px; } .cl-sumgrid thead th { position: static; } .cl-sumgrid td.sm { text-align: center; vertical-align: middle; color: var(--muted); font-size: 14px; } .cl-sumgrid td.ok { background: var(--ok-bg); color: var(--ok); font-weight: 700; } .cl-sumgrid td.bad { background: var(--bad-bg); color: var(--bad); font-weight: 700; } .cl-sumgrid td.none { background: var(--warn-bg); color: var(--warn); }',
    '@media (prefers-color-scheme: dark) { .cl-tw { background: hsl(var(--h) 34% 25%); } .cl-tw.s-done { background: hsl(var(--h) 40% 34%); border-color: hsl(var(--h) 40% 50%); } .cl-tw.s-done .sy { color: #9be3b2; } }',
    '@media (max-width: 700px) { .cl-grid col.p { width: 96px; } .cl-tp { padding: 3px 5px; gap: 4px; font-size: 12.5px; line-height: 1.2; } .cl-tbar select { flex-basis: 40%; max-width: none; }',
    '.cl-grid thead th { padding: 6px 0; font-size: 13.5px; } .cl-grid thead th:first-child { padding-inline-start: 6px; } .cl-grid thead th:last-child { font-size: 11.5px; } .cl-grid thead th small { display: block; margin: 0; font-size: 10.5px; }',
    '.cl-grid .cl-tw { padding: 2px 0; border-radius: 6px; line-height: 1.15; } .cl-grid .cl-tw b { display: block; font-size: 11px; font-weight: 700; letter-spacing: -.2px; } .cl-grid .cl-tw small { display: block; margin: 0; font-size: 9.5px; } .cl-tw .sy { display: block; margin: 0; font-size: 13px; line-height: 1; }',
    '.cl-cell { padding: 2px 1px; } .cl-grid td.dc, .cl-gen td { padding: 2px 1px; } .cl-grid td.dc > .cl-tw { min-height: 32px; display: flex; flex-direction: column; align-items: center; justify-content: center; } .cl-sumgrid td.sm { font-size: 12.5px; } .cl-sumgrid .cl-wc b { font-size: 12.5px; } .cl-sumgrid .cl-wc small { font-size: 11px; } }',
    '.cl-ent.off { opacity: .8; } .cl-rm { color: var(--bad); padding-inline-start: 0; }',
    '.cl-rest { border-top: 1px solid var(--line); margin-top: 8px; padding-top: 4px; }',
    '.cl-shared .link-btn { padding: 0; font-size: inherit; }'
  ].join('\n');

  window.CLEAN = {
    setup: setup, view: view, renderScoped: renderScoped, tick: tick, load: load, badge: badge, settingsSheet: settingsSheet, clear: clear,
    _C: C, _expected: expected, _board: weekBoard, _marks: marks, _paper: function (wid, start) { return paperDoc(worker(wid), start || '', false); }, _pdf: function (wid, start) { return paperPdf(worker(wid), start || ''); }
  };
})();
