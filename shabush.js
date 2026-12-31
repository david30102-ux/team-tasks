/* שבושים – ניהול הגיוס (לשונית "🎯 שבושים"). רק המנהל ומי שהמנהל הוסיף (אחראי השבושים).
 * רשימת הבחורים עם מיון וסינון, כרטיס לכל בחור (שלב, שיחות, "לא ענה", הודעות, שבוש, ירידה מהרשימה, תמונה),
 * הוספה (גם בלי טלפון), וואטסאפ / SMS עם נוסחים קבועים, ושליחה ברצף לכמה בחורים.
 * נטען לפני app.js; app.js מפעיל אותו עם הכלים שלו (SHABUSH.setup). כל טקסט בעברית, מימין לשמאל.
 * הנתונים רגישים (שמות וטלפונים של בחורים): נשמרים רק בשרת ובמכשיר של מי שמורשה. אין כאן שום נתון אמיתי. */
(function () {
  'use strict';

  var U = null, h = null;
  var B = {
    data: null, loading: false, loadP: null, err: '', net: 'ok', lastLoad: 0,
    f: { grp: 'main', cum: '', stage: '', yid: '', region: '', kind: '', star: false, nophone: false, dropped: false, sort: 'stage' },
    q: '', selMode: false, sel: {}, photos: {}, listEl: null, showF: false
  };

  var STAGES = ['collected', 'messaged', 'contact', 'talked', 'scheduled', 'visited', 'accepted', 'rejected', 'incomplete', 'letter', 'registered', 'started'];
  var STAGE_HE = {
    collected: 'נאסף מספר', messaged: 'נשלחה הודעה', contact: 'יש קשר', talked: 'דיברנו ומתלבט', scheduled: 'קבע שבוש',
    visited: 'היה בשבוש', accepted: 'התקבל', rejected: 'לא התקבל', incomplete: 'לא השלים תהליך', letter: 'נשלח מכתב קבלה',
    registered: 'נרשם', started: 'התחיל ללמוד'
  };
  var DROP = [
    ['hesder', 'רוצה הסדר'], ['mechina', 'רוצה מכינה'], ['bigger', 'מחפש ישיבה גדולה יותר / ביהמ"ד קטן לו'], ['style', 'מחפש סגנון אחר'],
    ['haredi', 'הולך לישיבה חרדית'], ['rabbi', 'הרב שלו כיוון למקום אחר'], ['far', 'רוצה ישיבה רחוקה מהבית'], ['notfit', 'לא מתאים לנו'],
    ['elsewhere', 'סגר במקום אחר'], ['notint', 'לא מעוניין'], ['noexplain', 'לא רצה להסביר'], ['other', 'אחר']
  ];
  var KINDS = [['12', 'שמיניסט'], ['11', 'שביעיסט'], ['old', 'מבוגר יותר']];
  // שתי קבוצות נפרדות בכל הספירות: שמיניסטים (עם השביעיסטים, ועם מי שעוד לא צוין לו סוג) – זה המעקב העיקרי; ושיעורים אחרים.
  var GRP = [['main', '🎓 שמיניסטים'], ['old', 'שיעורים אחרים']];
  // מצטבר: מי שהגיע לשלב אי פעם – גם אם ירד מהרשימה אחר כך. כל מי שהתקבל היה בשבוש, וכל מי שנרשם התקבל.
  var CUM = [['visited', 'היו בשבוש'], ['accepted', 'התקבלו'], ['registered', 'נרשמו'], ['started', 'התחילו ללמוד']];
  var CUM_ST = {
    visited: ['visited', 'accepted', 'rejected', 'incomplete', 'letter', 'registered', 'started'],
    accepted: ['accepted', 'letter', 'registered', 'started'], registered: ['registered', 'started'], started: ['started']
  };
  var SOURCES = [['visit', 'ביקור בישיבה'], ['fair', 'יריד / יום ישיבות'], ['friend', 'חבר או בוגר'], ['rabbi', 'הרב שלו המליץ'], ['self', 'פנה לבד'], ['other', 'אחר']];
  var REGIONS = [['center', 'מרכז ושפלה'], ['jerusalem', 'ירושלים ובית שמש'], ['south', 'דרום'], ['binyamin', 'בנימין, שומרון ויהודה'], ['north', 'שרון וצפון']];
  var TYPES = [['tichonit', 'תיכונית'], ['ketana', 'ישיבה קטנה'], ['other', 'אחר']];
  var LOG_ICON = { call: '📞', noans: '📵', msg: '💬', note: '📝', stage: '➡️', drop: '⬇️', undrop: '↩️', visit: '🏫', 'new': '🆕' };

  var ERR = {
    forbidden: 'אין לכם הרשאה ללשונית השבושים.',
    not_found: 'הבחור לא נמצא (אולי נמחק בינתיים). הרשימה עודכנה.',
    no_name: 'צריך לכתוב שם.',
    bad_phone: 'מספר הטלפון לא תקין. אפשר גם להשאיר ריק ולהשלים אחר כך.',
    bad_date: 'התאריך לא תקין.',
    bad_stage: 'השלב לא תקין.',
    dropped: 'הבחור ירד מהרשימה. קודם מחזירים אותו לרשימה.',
    bad_reason: 'צריך לבחור סיבה.',
    no_text: 'צריך לכתוב משהו.',
    tpl_empty: 'לכל נוסח צריך שם וטקסט.',
    bad_yeshiva: 'הישיבה לא נמצאה. בחרו שוב.',
    dup_yeshiva: 'כבר יש ישיבה בשם הזה.',
    too_big: 'התמונה גדולה מדי.',
    bad_type: 'אפשר להעלות רק תמונה.',
    no_seed: 'אין נתונים לייבוא.',
    seed_done: 'הנתונים האלה כבר יובאו.',
    seed_changed: 'נתוני הייבוא השתנו בינתיים. פתחו שוב את הסיכום.',
    no_rows: 'עוד לא נכתב אף בחור.',
    bad_image: 'התמונה לא תקינה. נסו לצלם שוב.',
    ocr_failed: 'קריאת הצילום נכשלה. נסו שוב בעוד רגע, או הקלידו.',
    ocr_empty: 'לא נמצא טקסט בצילום. נסו צילום ברור יותר: ישר, מקרוב ובאור טוב.'
  };
  function errText(r) { return ERR[r && r.error] || U.errText(r); }

  // ================================================================ הפעלה
  function setup(ui) {
    U = ui; h = ui.h;
    B.data = U.sget('sbData', null);
    var f = U.sget('sbFilter', null);
    if (f) Object.keys(B.f).forEach(function (k) { if (f[k] !== undefined) B.f[k] = f[k]; });
    if (B.f.kind === 'old') { B.f.grp = 'old'; B.f.kind = ''; } // סינון ישן לפי סוג
    if (B.f.grp !== 'old') B.f.grp = 'main';
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
    // חוזרים לאפליקציה אחרי טופס ההגעה (עד 3 שעות): בודקים מיד אם התשובה נכנסה
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible' || !B.formAt || !U.S.me || !U.S.me.shabush) return;
      if (Date.now() - B.formAt > 3 * 3600000) { B.formAt = 0; return; }
      load(true);
    });
  }
  /** קישור לטופס ההגעה, כשהשם הפרטי, הטלפון, הישיבה והר"מ כבר ממולאים. */
  function formUrl(b) {
    var F = D().form;
    if (!F || !F.url) return '';
    var e = F.e || {}, p = [['usp', 'pp_url']];
    var parts = String(b.name || '').trim().split(/\s+/);
    if (e.first && parts[0]) p.push([e.first, parts[0]]); // שם פרטי; שם המשפחה – גיא משלים (אם אין לו שאלה בקישור)
    if (e.last && parts.length > 1) p.push([e.last, parts.slice(1).join(' ')]);
    if (e.phone && b.phone) p.push([e.phone, '0' + String(b.phone).replace(/^972/, '')]);
    if (e.yesh && b.yid && yName(b.yid)) p.push([e.yesh, yName(b.yid)]);
    if (e.rav && b.rav) p.push([e.rav, b.rav]);
    return F.url + '?' + p.map(function (x) { return (x[0] === 'usp' ? 'usp' : 'entry.' + x[0]) + '=' + encodeURIComponent(x[1]); }).join('&');
  }
  function clear() { B.data = null; B.sel = {}; B.selMode = false; B.q = ''; B.err = ''; B.photos = {}; B.lastLoad = 0; U.sdel('sbData'); U.sdel('sbFilter'); }
  function rerender() { if (U.S.token && U.S.me) U.render(); }
  function saveFilter() { U.sset('sbFilter', B.f); }

  function D() { return B.data || { boys: [], log: [], yeshivot: [], tpl: [], names: {} }; }
  function setData(r) {
    var d = {};
    ['today', 'ver', 'boys', 'log', 'yeshivot', 'tpl', 'names', 'users', 'seed', 'form'].forEach(function (k) { if (r[k] !== undefined) d[k] = r[k]; });
    var same = JSON.stringify(d) === JSON.stringify(B.data);
    B.data = d;
    U.sset('sbData', d);
    var ok = {};
    d.boys.forEach(function (b) { ok[b.id] = 1; });
    Object.keys(B.sel).forEach(function (k) { if (!ok[k]) delete B.sel[k]; });
    return !same;
  }
  /** form: חוזרים מטופס ההגעה – השרת בודק מיד אם נכנסה תשובה חדשה. */
  function load(form) {
    if (B.loading) return B.loadP;
    B.loading = true;
    B.loadP = U.api('shabushData', form ? { form: 1 } : {}).then(function (r) {
      B.loading = false;
      B.lastLoad = Date.now();
      var was = B.err + '|' + B.net, changed = false;
      if (r.ok) {
        B.err = ''; B.net = 'ok'; changed = setData(r);
        if (r.formN) U.toast('📝 מטופס ההגעה: ' + (r.formN === 1 ? 'בחור אחד סומן' : r.formN + ' בחורים סומנו') + ' "היה בשבוש"');
      }
      else if (r.error === 'auth') { U.lostLogin(); return; }
      else if (r.error === 'network') B.net = 'off';
      else B.err = r.error;
      if (changed || was !== B.err + '|' + B.net) rerender();
    });
    return B.loadP;
  }

  /** שמירה בשרת. מחזיר Promise עם התשובה (או null בשגיאה, אחרי הודעה). */
  function save(req, btn, okMsg, opts) {
    opts = opts || {};
    U.busy(btn, true, 'שומר…');
    return U.api('shabushSave', req).then(function (r) {
      U.busy(btn, false);
      if (!r.ok) {
        if (r.error === 'auth') { U.lostLogin(); return null; }
        if (opts.raw) return r;
        U.toast(errText(r));
        if (r.error === 'not_found') { U.closeSheet(); load(); }
        return null;
      }
      setData(r);
      if (opts.close !== false) U.closeSheet();
      if (okMsg) U.toast(okMsg);
      rerender();
      return r;
    });
  }

  // ================================================================ עזרים
  function boy(id) { return D().boys.find(function (b) { return b.id === id; }) || null; }
  function yesh(id) { return D().yeshivot.find(function (y) { return y.id === id; }) || null; }
  function yName(id) { var y = yesh(id); return y ? y.name : ''; }
  function label(list, v) { var o = list.find(function (x) { return x[0] === v; }); return o ? o[1] : ''; }
  function logOf(id) { return D().log.filter(function (l) { return l.b === id; }); }
  /** כמה "לא ענה" ברצף מאז השיחה האחרונה שנענתה. */
  function noAns(id) {
    var L = logOf(id).slice().sort(function (a, b) { return a.at < b.at ? -1 : a.at > b.at ? 1 : 0; });
    var n = 0;
    L.forEach(function (l) { if (l.k === 'noans') n++; else if (l.k === 'call') n = 0; });
    return n;
  }
  function lastTouch(id) { var L = logOf(id); var m = ''; L.forEach(function (l) { if (l.at > m) m = l.at; }); return m; }
  function heb(ymd) { return ymd ? U.hebDate(ymd + 'T12:00:00') : ''; }
  function dm(ymd) { return ymd ? Number(ymd.slice(8, 10)) + '.' + Number(ymd.slice(5, 7)) : ''; }
  function firstName(n) { return U.firstName(n); }
  function fill(text, b) { return String(text || '').replace(/\{שם מלא\}/g, b.name).replace(/\{שם\}/g, firstName(b.name)); }
  function waUrl(b, text) { return 'https://wa.me/' + b.phone + (text ? '?text=' + encodeURIComponent(text) : ''); }
  function smsUrl(b, text) { return 'sms:+' + b.phone + (text ? '?&body=' + encodeURIComponent(text) : ''); }
  function field(lbl, input) { return h('div', { class: 'field' }, [h('span', { class: 'lbl', text: lbl }), input]); }
  function chipsPick(list, cur, onPick, attr) {
    return h('div', { class: 'chips' }, list.map(function (o) {
      var a = { class: 'opt' + (cur === o[0] ? ' on' : ''), type: 'button', text: o[1] };
      a[attr || 'data-v'] = o[0];
      a.onclick = function (e) {
        var wrap = e.currentTarget.parentNode;
        Array.prototype.forEach.call(wrap.children, function (c) { c.classList.toggle('on', c === e.currentTarget && !c.classList.contains('on')); });
        var on = e.currentTarget.classList.contains('on');
        onPick(on ? o[0] : '');
      };
      return h('button', a);
    }));
  }
  function stageChip(b) {
    if (b.drop) return h('span', { class: 'sb-st sb-drop', text: '⬇ ירד מהרשימה' });
    return h('span', { class: 'sb-st sb-s-' + b.stage, text: STAGE_HE[b.stage] || b.stage });
  }
  function isMgr() { return !!U.S.me && U.S.me.role === 'manager'; }
  function grpOf(b) { return b.kind === 'old' ? 'old' : 'main'; }
  function cumHas(b, c) { return (c === 'visited' && !!b.visit) || CUM_ST[c].indexOf(b.stage) >= 0; }

  // ================================================================ סינון ומיון
  function shownBoys() {
    var f = B.f, q = B.q.trim().toLowerCase(), qd = q.replace(/\D/g, '');
    var list = D().boys.filter(function (b) {
      if (!q && grpOf(b) !== f.grp) return false; // בחיפוש – בשתי הקבוצות
      if (f.cum) { if (!cumHas(b, f.cum)) return false; } // מצטבר: כולל מי שירד
      else if (!!b.drop !== !!f.dropped) return false;
      if (f.stage && b.stage !== f.stage) return false;
      if (f.yid && b.yid !== f.yid) return false;
      if (f.region) { var y = yesh(b.yid); if (!y || y.region !== f.region) return false; }
      if (f.kind && (f.kind === 'none' ? !!b.kind : b.kind !== f.kind)) return false;
      if (f.star && !b.star) return false;
      if (f.nophone && b.phone) return false;
      if (q) {
        var hay = (b.name + ' ' + yName(b.yid) + ' ' + b.town + ' ' + b.rav).toLowerCase();
        var ph = String(b.phone || '').replace(/^972/, '0');
        if (hay.indexOf(q) < 0 && !(qd.length >= 3 && ph.indexOf(qd.replace(/^972/, '0')) >= 0)) return false;
      }
      return true;
    });
    var key = f.sort;
    var cmpName = function (a, b) { return a.name.localeCompare(b.name, 'he'); };
    list.sort(function (a, b) {
      if (a.star !== b.star) return b.star - a.star; // ⭐ קודם
      if (key === 'yeshiva') { var c = yName(a.yid).localeCompare(yName(b.yid), 'he'); return c || cmpName(a, b); }
      if (key === 'name') return cmpName(a, b);
      if (key === 'new') return a.at < b.at ? 1 : a.at > b.at ? -1 : cmpName(a, b);
      if (key === 'noans') return (noAns(b.id) - noAns(a.id)) || cmpName(a, b);
      if (key === 'touch') { var ta = lastTouch(a.id), tb = lastTouch(b.id); return ta < tb ? -1 : ta > tb ? 1 : cmpName(a, b); } // הכי מזמן לא טיפלו – קודם
      return (STAGES.indexOf(a.stage) - STAGES.indexOf(b.stage)) || cmpName(a, b);
    });
    return list;
  }

  // ================================================================ המסך
  /** q = מה שהוקלד בתיבת החיפוש של האפליקציה (היא מחוץ למסך, כך שהמקלדת לא נסגרת). */
  function view(el, q) {
    B.q = q || '';
    if (!B.loading && (!B.lastLoad || Date.now() - B.lastLoad > 60000)) load(); // נכנסים ללשונית: טוענים מחדש (לכל היותר פעם בדקה)
    var d = D();
    var gb = d.boys.filter(function (b) { return grpOf(b) === B.f.grp; });
    var live = gb.filter(function (b) { return !b.drop; });
    el.appendChild(h('div', { class: 'worker-head sb-head' }, [
      h('div', { class: 'sb-title-row' }, [
        h('div', { class: 'wh-title', text: '🎯 שבושים' }),
        h('button', { class: 'btn small-btn secondary', type: 'button', 'data-sb-settings': '1', text: '⚙ הגדרות', onclick: function () { U.openSheet(settingsSheet()); } })
      ]),
      h('div', { class: 'small', text: B.data ? (B.f.grp === 'old' ? 'שיעורים אחרים: ' : '') + live.length + ' בחורים ברשימה' + (gb.length > live.length ? ' · ' + (gb.length - live.length) + ' ירדו' : '') + ' · ⭐ ' + live.filter(function (b) { return b.star; }).length : '' })
    ]));
    if (!B.data) {
      el.appendChild(h('div', { class: 'empty', text: B.err ? errText({ error: B.err }) : B.net === 'off' ? 'אין חיבור. נסו שוב כשיש רשת.' : 'טוען…' }));
      return;
    }
    if (B.err) el.appendChild(h('p', { class: 'sb-warn', text: '⚠ ' + errText({ error: B.err }) }));
    else if (B.net === 'off') el.appendChild(h('p', { class: 'sb-warn', text: 'אין חיבור – מוצג המצב האחרון שנטען.' }));
    if (d.seed && isMgr()) {
      el.appendChild(h('div', { class: 'sb-banner' }, [
        h('span', { text: '📥 נתונים מהקבצים הקודמים מוכנים לייבוא: ' + d.seed.boys + ' בחורים.' }),
        h('button', { class: 'btn small-btn', type: 'button', 'data-sb-seed': '1', text: 'סיכום וייבוא ←', onclick: function () { U.openSheet(seedSheet()); } })
      ]));
    }

    el.appendChild(grpSwitch());
    el.appendChild(cumBox(gb));

    // שלבים: כמה בכל שלב עכשיו (לחיצה = סינון)
    var counts = {};
    live.forEach(function (b) { counts[b.stage] = (counts[b.stage] || 0) + 1; });
    el.appendChild(h('div', { class: 'sb-stages' }, STAGES.filter(function (s) { return counts[s]; }).map(function (s) {
      return h('button', { class: 'sb-stc sb-s-' + s + (B.f.stage === s ? ' on' : ''), type: 'button', 'data-sb-stage': s, onclick: function () {
        B.f.stage = B.f.stage === s ? '' : s; B.f.dropped = false; B.f.cum = ''; saveFilter(); rerender();
      } }, [h('b', { text: String(counts[s]) }), ' ' + STAGE_HE[s]]);
    })));

    el.appendChild(filterBar());

    // בחירה ושליחה ברצף
    var selN = Object.keys(B.sel).length;
    var bar = [h('button', { class: 'opt' + (B.selMode ? ' on' : ''), type: 'button', 'data-sb-selmode': '1', text: B.selMode ? '✓ בחירה פעילה' : '☑ בחירה לשליחה ברצף', onclick: function () {
      B.selMode = !B.selMode; if (!B.selMode) B.sel = {}; rerender();
    } })];
    if (B.selMode) {
      bar.push(h('button', { class: 'opt', type: 'button', 'data-sb-selall': '1', text: 'כל המוצגים', onclick: function () {
        shownBoys().forEach(function (b) { if (b.phone) B.sel[b.id] = 1; }); rerender();
      } }));
      if (selN) bar.push(h('button', { class: 'opt', type: 'button', 'data-sb-selnone': '1', text: 'ניקוי', onclick: function () { B.sel = {}; rerender(); } }));
      bar.push(h('button', { class: 'btn small-btn', type: 'button', 'data-sb-run': '1', disabled: selN ? null : true, text: '💬 שליחה ברצף' + (selN ? ' (' + selN + ')' : ''), onclick: function () {
        var ids = shownBoys().filter(function (b) { return B.sel[b.id]; }).map(function (b) { return b.id; });
        Object.keys(B.sel).forEach(function (k) { if (ids.indexOf(k) < 0 && boy(k)) ids.push(k); });
        if (ids.length) U.openSheet(runPickSheet(ids));
      } }));
    }
    el.appendChild(h('div', { class: 'chips sb-selbar' }, bar));

    B.listEl = h('div', { class: 'sb-list' });
    el.appendChild(B.listEl);
    drawList();
  }

  /** מעבר בין הקבוצות. כל המספרים במסך – רק של הקבוצה שנבחרה. */
  function grpSwitch() {
    var n = { main: 0, old: 0 };
    D().boys.forEach(function (b) { if (!b.drop) n[grpOf(b)]++; });
    return h('div', { class: 'sb-grp', role: 'tablist' }, GRP.map(function (g) {
      var on = B.f.grp === g[0];
      return h('button', { class: 'sb-grpb' + (on ? ' on' : ''), type: 'button', role: 'tab', 'aria-selected': on ? 'true' : 'false', 'data-sb-grp': g[0], onclick: function () {
        if (on) return;
        B.f.grp = g[0]; B.f.stage = ''; B.f.cum = ''; B.f.kind = ''; B.sel = {}; saveFilter(); rerender();
      } }, [g[1] + ' ', h('b', { text: String(n[g[0]]) })]);
    }));
  }
  /** מצטבר עד היום, כולל מי שירד מהרשימה. לחיצה על מספר = הרשימה של מי שבו. */
  function cumBox(gb) {
    var tiles = [h('div', { class: 'sb-cum-t sb-cum-all', 'data-sb-cumn': 'all' }, [h('b', { text: String(gb.length) }), h('span', { text: 'נאספו' })])];
    CUM.forEach(function (c) {
      var n = gb.filter(function (b) { return cumHas(b, c[0]); }).length;
      if (c[0] === 'started' && !n) return;
      var on = B.f.cum === c[0];
      tiles.push(h('button', { class: 'sb-cum-t' + (on ? ' on' : ''), type: 'button', 'data-sb-cum': c[0], 'aria-pressed': on ? 'true' : 'false', onclick: function () {
        B.f.cum = on ? '' : c[0]; B.f.stage = ''; B.f.dropped = false; saveFilter(); rerender();
      } }, [h('b', { text: String(n) }), h('span', { text: c[1] })]));
    });
    return h('div', { class: 'sb-cum' }, [
      h('div', { class: 'small sb-cum-h', text: '📊 עד היום' + (B.f.grp === 'old' ? ' (שיעורים אחרים)' : '') + ' · כולל מי שירד מהרשימה' }),
      h('div', { class: 'sb-cum-row' }, tiles)
    ]);
  }

  function filterBar() {
    var f = B.f, d = D();
    function sel(key, opts, first) {
      var s = h('select', { class: 'sb-sel', 'data-sb-f': key }, [h('option', { value: '', text: first })].concat(opts.map(function (o) {
        var a = { value: o[0], text: o[1] };
        if (f[key] === o[0]) a.selected = true;
        return h('option', a);
      })));
      s.addEventListener('change', function () { f[key] = s.value; saveFilter(); rerender(); });
      return s;
    }
    var kinds = f.grp === 'old' ? null : [['12', 'שמיניסט'], ['11', 'שביעיסט'], ['none', 'סוג לא צוין']];
    var ys = d.yeshivot.filter(function (y) { return d.boys.some(function (b) { return b.yid === y.id; }); })
      .sort(function (a, b) { return a.name.localeCompare(b.name, 'he'); }).map(function (y) { return [y.id, y.name]; });
    var sorts = [['stage', 'מיון: לפי שלב'], ['yeshiva', 'מיון: לפי ישיבה'], ['name', 'מיון: לפי שם'], ['new', 'מיון: חדשים קודם'], ['touch', 'מיון: הכי מזמן לא טופלו'], ['noans', 'מיון: הכי הרבה "לא ענה"']];
    var srt = h('select', { class: 'sb-sel', 'data-sb-sort': '1' }, sorts.map(function (o) { var a = { value: o[0], text: o[1] }; if (f.sort === o[0]) a.selected = true; return h('option', a); }));
    srt.addEventListener('change', function () { f.sort = srt.value; saveFilter(); rerender(); });
    function tog(key, text) {
      return h('button', { class: 'opt' + (f[key] ? ' on' : ''), type: 'button', 'data-sb-tog': key, text: text, onclick: function () { f[key] = !f[key]; if (key === 'dropped') { f.stage = ''; f.cum = ''; } saveFilter(); rerender(); } });
    }
    var nOn = ['cum', 'stage', 'yid', 'region', 'kind', 'star', 'nophone', 'dropped'].filter(function (k) { return !!f[k]; }).length;
    var clear = nOn ? h('button', { class: 'opt', type: 'button', 'data-sb-clear': '1', text: '✕ ניקוי סינון', onclick: function () {
      f.cum = ''; f.stage = ''; f.yid = ''; f.region = ''; f.kind = ''; f.star = false; f.nophone = false; f.dropped = false; saveFilter(); rerender();
    } }) : null;
    // סגור כברירת מחדל, כדי שהרשימה תתחיל גבוה במסך של הטלפון
    var head = h('div', { class: 'chips sb-fhead' }, [
      h('button', { class: 'opt' + (B.showF ? ' on' : ''), type: 'button', 'data-sb-ftoggle': '1', 'aria-expanded': B.showF ? 'true' : 'false',
        text: (B.showF ? '🔼' : '🔽') + ' סינון ומיון' + (nOn ? ' (' + nOn + ')' : '') + (f.sort !== 'stage' && !B.showF ? ' · ' + label(sorts, f.sort).replace('מיון: ', '') : ''),
        onclick: function () { B.showF = !B.showF; rerender(); } }),
      B.showF ? null : clear
    ]);
    if (!B.showF) return h('div', { class: 'sb-fwrap' }, [head]);
    return h('div', { class: 'sb-fwrap' }, [
      head,
      h('div', { class: 'sb-filters' }, [sel('yid', ys, 'כל הישיבות'), sel('region', REGIONS, 'כל האזורים'), kinds ? sel('kind', kinds, 'כל הסוגים') : null, srt]),
      h('div', { class: 'chips sb-togs' }, [tog('star', '⭐ מתאימים מאוד'), tog('nophone', '☎ בלי טלפון'), tog('dropped', '⬇ ירדו מהרשימה'), clear])
    ]);
  }

  function drawList() {
    var el = B.listEl;
    if (!el) return;
    el.textContent = '';
    var list = shownBoys();
    if (!list.length) {
      el.appendChild(h('div', { class: 'empty', text: D().boys.length ? 'אין בחורים שמתאימים לסינון.' : 'עוד אין בחורים. מוסיפים בכפתור ＋ למטה.' }));
      return;
    }
    el.appendChild(h('div', { class: 'small sb-count', text: (list.length === 1 ? 'בחור אחד' : list.length + ' בחורים') + (B.f.cum ? ' · ' + label(CUM, B.f.cum) + ' (כולל מי שירד)' : '') }));
    var lastY = null;
    list.forEach(function (b) {
      if (B.f.sort === 'yeshiva') {
        var yn = yName(b.yid) || 'בלי ישיבה';
        if (yn !== lastY) { lastY = yn; el.appendChild(h('div', { class: 'sb-group', text: yn })); }
      }
      el.appendChild(row(b));
    });
  }

  function row(b) {
    var na = noAns(b.id);
    var sub = [B.f.sort === 'yeshiva' ? '' : yName(b.yid), b.town].filter(function (x) { return x; }).join(' · ');
    var kids = [];
    if (B.selMode) kids.push(h('span', { class: 'sb-cb' + (B.sel[b.id] ? ' on' : '') + (b.phone ? '' : ' off'), 'data-sb-cb': b.id, text: B.sel[b.id] ? '☑' : '☐' }));
    kids.push(h('div', { class: 'grow' }, [
      h('div', { class: 'sb-name' }, [b.star ? h('span', { class: 'sb-star', text: '⭐ ' }) : null, b.name]),
      sub ? h('div', { class: 'small', text: sub }) : null,
      h('div', { class: 'meta' }, [
        stageChip(b),
        B.q.trim() && grpOf(b) !== B.f.grp ? h('span', { class: 'sb-tag', text: label(GRP, grpOf(b)).replace('🎓 ', '') }) : null,
        b.stage === 'scheduled' && b.sched ? h('span', { text: '📅 ' + dm(b.sched) }) : null,
        !b.phone ? h('span', { class: 'sb-warnc', text: '☎ חסר טלפון' }) : null,
        na ? h('span', { class: 'sb-na', text: '📵 ' + na }) : null
      ])
    ]));
    return h('button', { class: 'person sb-row', type: 'button', 'data-boy': b.id, onclick: function () {
      if (B.selMode) { if (!b.phone) { U.toast('אין לו טלפון – אי אפשר לשלוח.'); return; } if (B.sel[b.id]) delete B.sel[b.id]; else B.sel[b.id] = 1; rerender(); return; }
      U.openSheet(boySheet(b.id));
    } }, kids);
  }

  // ================================================================ כרטיס בחור
  function boySheet(id) {
    return U.live(function (el) {
      var b = boy(id);
      if (!b) { U.sheetHead(el, 'הבחור לא נמצא'); el.appendChild(h('p', { class: 'small', text: 'אולי נמחק בינתיים.' })); return; }
      U.sheetHead(el, (b.star ? '⭐ ' : '') + b.name);
      var info = [yName(b.yid), b.town, b.rav ? 'הר"מ: ' + b.rav : '', b.kind ? label(KINDS, b.kind) + (b.kind === 'old' && b.shiur ? ' · שיעור ' + b.shiur : '') + (b.army ? (b.army === 'before' ? ' · לפני צבא' : ' · אחרי צבא') : '') : '', b.src ? 'הגיע דרך: ' + label(SOURCES, b.src) : '']
        .filter(function (x) { return x; });
      el.appendChild(h('div', { class: 'sb-info' }, [
        h('div', { class: 'small', text: info.join(' · ') || 'אין עוד פרטים.' }),
        h('div', { class: 'meta' }, [stageChip(b), b.stage === 'scheduled' && b.sched ? h('span', { text: '📅 ' + heb(b.sched) }) : null])
      ]));

      // קשר
      if (b.phone) {
        el.appendChild(h('div', { class: 'sb-phone ltr', text: U.prettyPhone(b.phone) }));
        el.appendChild(h('div', { class: 'actions sb-contact' }, [
          h('a', { class: 'btn', href: 'tel:+' + b.phone, 'data-sb-tel': '1', text: '📞 חיוג' }),
          h('button', { class: 'btn', type: 'button', 'data-sb-wa': '1', text: '💬 וואטסאפ', onclick: function () { U.openSheet(tplSheet([b.id], 'wa')); } }),
          h('button', { class: 'btn secondary', type: 'button', 'data-sb-sms': '1', text: '✉️ SMS', onclick: function () { U.openSheet(tplSheet([b.id], 'sms')); } })
        ]));
      } else {
        el.appendChild(h('div', { class: 'sb-banner sb-warnb' }, [
          h('span', { text: '☎ אין טלפון לבחור הזה.' }),
          h('button', { class: 'btn small-btn', type: 'button', 'data-sb-addphone': '1', text: '✎ הוספת טלפון', onclick: function () { U.openSheet(editSheet(b.id)); } })
        ]));
      }

      if (b.drop) {
        var why = label(DROP, b.why) + (b.where ? ' · ' + b.where : '') + (b.whyText ? ' · ' + b.whyText : '');
        el.appendChild(h('div', { class: 'sb-banner sb-dropb' }, [
          h('span', { text: '⬇ ירד מהרשימה: ' + why }),
          h('button', { class: 'btn small-btn secondary', type: 'button', 'data-sb-undrop': '1', text: '↩ החזרה לרשימה', onclick: function (e) { save({ kind: 'undrop', id: b.id }, e.currentTarget, 'חזר לרשימה ✓', { close: false }); } })
        ]));
      } else {
        // שיחה
        var na = noAns(b.id);
        el.appendChild(h('h3', { class: 'sb-h3', text: 'שיחה' }));
        el.appendChild(h('div', { class: 'actions sb-calls' }, [
          h('button', { class: 'btn', type: 'button', 'data-sb-ans': '1', text: '📞 ענה – רישום שיחה', onclick: function () { U.openSheet(callSheet(b.id)); } }),
          h('button', { class: 'btn secondary', type: 'button', 'data-sb-noans': '1', text: '📵 לא ענה', onclick: function (e) {
            save({ kind: 'call', id: b.id, ans: false }, e.currentTarget, '📵 נרשם "לא ענה" (' + (noAns(b.id) + 1) + ' ברצף)', { close: false });
          } })
        ]));
        if (na) el.appendChild(h('p', { class: 'small sb-na-line', text: '📵 ' + (na === 1 ? 'ניסיון אחד לא נענה' : na + ' ניסיונות ברצף לא נענו') + ' מאז השיחה האחרונה.' }));

        // שלב
        el.appendChild(h('h3', { class: 'sb-h3', text: 'שלב' }));
        el.appendChild(h('div', { class: 'chips sb-stage-pick' }, STAGES.map(function (s) {
          return h('button', { class: 'opt' + (b.stage === s ? ' on' : ''), type: 'button', 'data-sb-setstage': s, text: STAGE_HE[s], onclick: function (e) {
            if (s === 'visited') { U.openSheet(visitSheet(b.id)); return; }
            if (s === 'scheduled') { U.openSheet(schedSheet(b.id)); return; }
            if (b.stage === s) return;
            save({ kind: 'stage', id: b.id, stage: s }, e.currentTarget, 'השלב עודכן: ' + STAGE_HE[s], { close: false });
          } });
        })));
        // טופס ההגעה: גיא ממלא עם הבחור. אחרי השליחה הבחור מסומן לבד "היה בשבוש"
        var fu = formUrl(b);
        if (fu) {
          el.appendChild(h('div', { class: 'actions sb-form' }, [h('a', { class: 'btn secondary', href: fu, target: '_blank', rel: 'noopener', 'data-sb-form': '1', text: '📝 טופס הגעה (ממלאים עם הבחור)', onclick: function () { B.formAt = Date.now(); } })]));
          if (!b.visit) el.appendChild(h('p', { class: 'small', text: 'השם, הטלפון, הישיבה והר"מ כבר ממולאים בטופס. אחרי השליחה הבחור יסומן לבד "היה בשבוש".' }));
        }
        // השבוש
        if (b.visit || STAGES.indexOf(b.stage) >= STAGES.indexOf('visited')) {
          el.appendChild(h('div', { class: 'sb-visit' }, [
            h('span', { text: b.visit ? '🏫 היה בשבוש ' + heb(b.visit) + (b.less3 ? ' · פחות מ-3 סדרים' : '') + (b.done ? ' · ✅ השלים שבוש' : ' · ⏳ עוד לא סומן "השלים שבוש"') : '🏫 תאריך השבוש לא נרשם' }),
            h('button', { class: 'btn small-btn secondary', type: 'button', 'data-sb-visit': '1', text: '✎ פרטי השבוש', onclick: function () { U.openSheet(visitSheet(b.id)); } })
          ]));
        }
      }

      // תמונה
      el.appendChild(h('h3', { class: 'sb-h3', text: 'תמונה' }));
      el.appendChild(photoBox(b));

      // פעולות
      el.appendChild(h('div', { class: 'actions' }, [
        h('button', { class: 'btn secondary', type: 'button', 'data-sb-note': '1', text: '📝 הערה', onclick: function () { U.openSheet(noteSheet(b.id)); } }),
        h('button', { class: 'btn secondary', type: 'button', 'data-sb-star': '1', text: b.star ? '☆ הסרת ⭐' : '⭐ מתאים מאוד', onclick: function (e) { save({ kind: 'star', id: b.id, on: !b.star }, e.currentTarget, b.star ? 'הוסר הסימון ⭐' : 'סומן ⭐ מתאים מאוד', { close: false }); } }),
        h('button', { class: 'btn secondary', type: 'button', 'data-sb-edit': '1', text: '✎ עריכת פרטים', onclick: function () { U.openSheet(editSheet(b.id)); } }),
        b.drop ? null : h('button', { class: 'btn secondary', type: 'button', 'data-sb-drop': '1', text: '⬇ ירידה מהרשימה', onclick: function () { U.openSheet(dropSheet(b.id)); } })
      ]));

      // היסטוריה
      var L = logOf(b.id).slice().sort(function (x, y) { return x.at < y.at ? 1 : x.at > y.at ? -1 : 0; });
      el.appendChild(h('h3', { class: 'sb-h3', text: 'היסטוריה' }));
      el.appendChild(h('ul', { class: 'sb-log' }, L.length ? L.map(function (l) {
        var who = l.by && l.by !== U.S.me.id ? ' · ' + firstName((D().names || {})[l.by] || '') : '';
        return h('li', { 'data-log': l.k }, [
          h('span', { class: 'sb-lic', text: LOG_ICON[l.k] || '•' }),
          h('div', { class: 'grow' }, [
            h('div', { text: logText(l) }),
            h('div', { class: 'small', text: heb(l.d) + ' · ' + dm(l.d) + who })
          ])
        ]);
      }) : [h('li', { class: 'small', text: 'אין עדיין רישומים.' })]));

      el.appendChild(h('div', { class: 'actions sb-del' }, [
        h('button', { class: 'btn danger small-btn', type: 'button', 'data-sb-del': '1', text: '🗑 מחיקה (הוכנס בטעות)', onclick: function () { U.replaceSheet(delSheet(b.id)); } })
      ]));
    });
  }
  function logText(l) {
    if (l.k === 'noans') return 'לא ענה';
    if (l.k === 'call') return 'שיחה' + (l.x ? ': ' + l.x : '');
    if (l.k === 'msg') return 'נשלחה הודעה – ' + l.x;
    if (l.k === 'new') return 'נכנס לרשימה' + (l.x ? ' (' + l.x + ')' : '');
    if (l.k === 'stage') return 'שלב: ' + l.x;
    return l.x;
  }

  // ---------------------------------------------------------------- תמונה
  function photoBox(b) {
    var wrap = h('div', { class: 'sb-photo' });
    if (b.photo) {
      var src = B.photos[b.id];
      if (src) wrap.appendChild(h('img', { src: src, alt: 'תמונה של ' + b.name, 'data-sb-img': '1' }));
      else {
        wrap.appendChild(h('div', { class: 'small', text: 'טוען תמונה…' }));
        if (!B.photos['_' + b.id]) {
          B.photos['_' + b.id] = 1;
          U.api('shabushPhoto', { id: b.id }).then(function (r) {
            delete B.photos['_' + b.id];
            if (r.ok) { B.photos[b.id] = 'data:' + r.mime + ';base64,' + r.data; rerender(); }
          });
        }
      }
    }
    var inp = h('input', { type: 'file', accept: 'image/*', class: 'hidden', 'data-sb-photo-in': '1' });
    inp.addEventListener('change', function () { if (inp.files && inp.files[0]) uploadPhoto(b.id, inp.files[0], pbtn); });
    var pbtn = h('button', { class: 'btn secondary small-btn', type: 'button', 'data-sb-photo': '1', text: b.photo ? '📷 החלפת תמונה' : '📷 הוספת תמונה', onclick: function () { inp.click(); } });
    wrap.appendChild(inp);
    wrap.appendChild(pbtn);
    return wrap;
  }
  /** מקטינים בטלפון (עד 1000 פיקסלים, JPEG) ושולחים. */
  function uploadPhoto(id, file, btn) {
    U.busy(btn, true, 'מעלה…');
    shrink(file, 1000).then(function (url) {
      var data = url.split(',')[1];
      return U.api('shabushUpload', { id: id, data: data, mime: 'image/jpeg' }, 90000).then(function (r) {
        U.busy(btn, false);
        if (!r.ok) { if (r.error === 'auth') { U.lostLogin(); return; } U.toast(errText(r)); return; }
        B.photos[id] = url;
        setData(r);
        U.toast('📷 התמונה נשמרה');
        rerender();
      });
    }).catch(function () { U.busy(btn, false); U.toast('לא הצלחתי לקרוא את התמונה.'); });
  }
  function shrink(file, max) {
    return new Promise(function (res, rej) {
      var fr = new FileReader();
      fr.onerror = rej;
      fr.onload = function () {
        var img = new Image();
        img.onerror = rej;
        img.onload = function () {
          var k = Math.min(1, max / Math.max(img.width, img.height));
          var c = document.createElement('canvas');
          c.width = Math.round(img.width * k); c.height = Math.round(img.height * k);
          c.getContext('2d').drawImage(img, 0, 0, c.width, c.height);
          res(c.toDataURL('image/jpeg', 0.82));
        };
        img.src = fr.result;
      };
      fr.readAsDataURL(file);
    });
  }

  // ---------------------------------------------------------------- חלונות קטנים
  function dateInput(v, key) { return h('input', { type: 'date', class: 'sb-date', value: v, 'data-keep': key }); }

  function callSheet(id) {
    return function (el) {
      var b = boy(id);
      U.sheetHead(el, '📞 שיחה עם ' + (b ? firstName(b.name) : ''));
      var ta = h('textarea', { rows: 4, class: 'sb-ta', placeholder: 'על מה דיברתם? מה הלאה?', 'data-keep': 'sbcall' });
      var di = dateInput(U.today(), 'sbcalld');
      el.appendChild(field('מה היה בשיחה', ta));
      el.appendChild(field('תאריך השיחה', di));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', 'data-sb-callsave': '1', text: 'שמירה', onclick: function (e) {
        save({ kind: 'call', id: id, ans: true, text: ta.value, date: di.value }, e.currentTarget, '📞 השיחה נרשמה');
      } })]));
    };
  }
  function noteSheet(id) {
    return function (el) {
      U.sheetHead(el, '📝 הערה');
      var ta = h('textarea', { rows: 4, class: 'sb-ta', placeholder: 'הערה חופשית', 'data-keep': 'sbnote' });
      el.appendChild(ta);
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', 'data-sb-notesave': '1', text: 'שמירה', onclick: function (e) {
        if (!ta.value.trim()) { U.toast(ERR.no_text); return; }
        save({ kind: 'note', id: id, text: ta.value }, e.currentTarget, 'ההערה נשמרה');
      } })]));
    };
  }
  function schedSheet(id) {
    return function (el) {
      var b = boy(id);
      U.sheetHead(el, '📅 קבע שבוש');
      var di = dateInput((b && b.sched) || '', 'sbsched');
      el.appendChild(field('מתי הוא מגיע? (אפשר להשאיר ריק אם עוד לא נקבע)', di));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', 'data-sb-schedsave': '1', text: 'שמירה', onclick: function (e) {
        save({ kind: 'stage', id: id, stage: 'scheduled', date: di.value }, e.currentTarget, 'נרשם: קבע שבוש');
      } })]));
    };
  }
  function visitSheet(id) {
    return function (el) {
      var b = boy(id) || {};
      U.sheetHead(el, '🏫 היה בשבוש');
      var di = dateInput(b.visit || U.today(), 'sbvisit');
      el.appendChild(field('תאריך השבוש', di));
      var l3 = h('input', { type: 'checkbox', 'data-sb-less3': '1' }); l3.checked = !!b.less3;
      var cp = h('input', { type: 'checkbox', 'data-sb-done': '1' }); cp.checked = !!b.done;
      el.appendChild(h('label', { class: 'check-row' }, [l3, h('span', { text: 'היה פחות מ-3 סדרים (נדיר – לא מזכה בבונוס)' })]));
      el.appendChild(h('label', { class: 'check-row' }, [cp, h('span', { text: '✅ השלים שבוש' })]));
      el.appendChild(h('p', { class: 'small', text: 'בהמשך: אחרי הסימון "השלים שבוש" יישלח מייל לרבנים להערכה.' }));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', 'data-sb-visitsave': '1', text: 'שמירה', onclick: function (e) {
        save({ kind: 'visit', id: id, date: di.value, less3: l3.checked, completed: cp.checked }, e.currentTarget, '🏫 השבוש נשמר');
      } })]));
    };
  }
  function dropSheet(id) {
    return function (el) {
      var b = boy(id);
      U.sheetHead(el, '⬇ ירידה מהרשימה – ' + (b ? firstName(b.name) : ''));
      var st = { why: '' };
      var where = h('input', { type: 'text', placeholder: 'באיזו ישיבה?', 'data-keep': 'sbwhere' });
      var whereF = field('איפה סגר', where);
      whereF.classList.add('hidden');
      el.appendChild(field('למה?', chipsPick(DROP, '', function (v) { st.why = v; whereF.classList.toggle('hidden', v !== 'elsewhere'); }, 'data-sb-why')));
      el.appendChild(whereF);
      var ta = h('textarea', { rows: 3, class: 'sb-ta', placeholder: 'פירוט (לא חובה)', 'data-keep': 'sbwhy' });
      el.appendChild(field('פירוט', ta));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', 'data-sb-dropsave': '1', text: 'הורדה מהרשימה', onclick: function (e) {
        if (!st.why) { U.toast(ERR.bad_reason); return; }
        save({ kind: 'drop', id: id, why: st.why, where: where.value, text: ta.value }, e.currentTarget, 'ירד מהרשימה. אפשר להחזיר אותו מהכרטיס.');
      } })]));
    };
  }
  function delSheet(id) {
    return function (el) {
      var b = boy(id);
      U.sheetHead(el, '🗑 מחיקה');
      el.appendChild(h('p', { text: 'למחוק את ' + (b ? b.name : '') + '? מוחקים רק בחור שהוכנס בטעות. בחור שלא מעוניין – מורידים מהרשימה (עם סיבה), כדי שיישאר בסיכומים.' }));
      el.appendChild(h('div', { class: 'actions' }, [
        h('button', { class: 'btn danger', type: 'button', 'data-sb-delok': '1', text: 'כן, למחוק', onclick: function (e) {
          save({ kind: 'del', id: id }, e.currentTarget, 'נמחק');
        } }),
        h('button', { class: 'btn secondary', type: 'button', 'data-sb-delno': '1', text: 'ביטול', onclick: function () { U.replaceSheet(boySheet(id)); } })
      ]));
    };
  }

  // ---------------------------------------------------------------- הוספה / עריכה
  function add() { U.openSheet(listSheet()); }
  function defKind() { return B.f.grp === 'old' ? 'old' : '12'; }
  /** "שם  050-1234567" בכל שורה (מהעתקה מוואטסאפ / אקסל / פתק) → [{name, phone}]. */
  function parseLines(text) {
    return String(text || '').split(/\r?\n/).map(function (line) {
      line = line.replace(/^\s*\d{1,3}[.)]\s*/, '').trim(); // מספור בתחילת השורה
      if (!line) return null;
      var m = line.match(/(\+?972|0)[\d\s\-]{8,12}\d/);
      var phone = m ? m[0].trim() : '';
      var name = (m ? line.replace(m[0], ' ') : line).replace(/[\t,;|:\-–]+/g, ' ').replace(/\s+/g, ' ').trim();
      return name || phone ? { name: name, phone: phone } : null;
    }).filter(function (x) { return x; });
  }
  // ---------------------------------------------------------------- צילום דף: מה ש-Drive קרא → שורות
  // Drive (חינם) קורא היטב מספרים ודפוס, אבל כתב יד עברי כמעט לא. לכן העוגן הוא הטלפון: כל טלפון – שורה.
  // מתקנים בלבולים נפוצים של הקריאה: S/O/l במקום 5/0/1, 0 שנבלע או נקרא 5/9, מספר שנחתך לשתי מילים.
  var LOOK = { O: '0', o: '0', S: '5', s: '5', l: '1', I: '1', '|': '1' };
  function phoneFix(d) {
    if (/^972\d{8,9}$/.test(d)) d = '0' + d.slice(3);
    if (d.length > 10) { var m = d.match(/05\d{8}/); return m ? m[0] : ''; }
    if (d.length === 10 && d[0] !== '0' && d[1] === '5') d = '0' + d.slice(1);
    if (d.length === 9 && d[0] === '5') d = '0' + d;
    return d.length === 9 || d.length === 10 ? d : '';
  }
  function numTok(t) { return /\d/.test(t) && /^[\d\-.\/OoSsIl|]+$/.test(t); }
  function digitsOf(t) { return t.replace(/[OoSsIl|]/g, function (c) { return LOOK[c]; }).replace(/\D/g, ''); }
  function linePhones(words) {
    var out = [], i = 0;
    while (i < words.length) {
      if (!numTok(words[i])) { i++; continue; }
      var d = digitsOf(words[i]), j = i;
      while (d.length < 9 && j + 1 < words.length && numTok(words[j + 1])) { j++; d += digitsOf(words[j]); }
      var p = d.length >= 9 ? phoneFix(d) : '';
      if (p && (j === i || d.length <= 10)) { out.push({ p: p, from: i, to: j }); i = j + 1; } else i++;
    }
    return out;
  }
  function fmtPhone(d) { return /^05\d{8}$/.test(d) ? d.slice(0, 3) + '-' + d.slice(3) : /^0[2-489]\d{7}$/.test(d) ? d.slice(0, 2) + '-' + d.slice(2) : d; }
  function hebOnly(s) { return String(s || '').split(/\s+/).filter(function (w) { return /[א-ת]/.test(w); }).join(' ').replace(/[^א-ת"'׳״\s\-]/g, '').replace(/\s+/g, ' ').trim(); }
  var HEAD = /^(בס"?ד|רשימת .*|שם|שמות|שם מלא|שם ומשפחה|טלפון|טל|פלאפון|נייד|ישיבה|ישוב|יישוב|עיר|שם הר"?מ|ר"?מ|כיתה|מס'?|מספר)$/;
  /** הטקסט שנקרא מצילום הדף → [{name, phone}]. שם – רק אם נקרא בעברית באותה שורה עם הטלפון.
   * שורות עברית בלי טלפון מוצמדות לטלפונים רק כשמספרן שווה (טבלה שנקראה טור אחרי טור); אחרת זה בדרך כלל כתב יד שלא נקרא. */
  function ocrRows(text) {
    var rows = [], loose = [];
    String(text || '').split(/\n/).forEach(function (line) {
      line = line.replace(/^\s*\d{1,3}[.)]\s+/, '').trim();
      if (!line) return;
      var words = line.split(/\s+/), ph = linePhones(words);
      if (!ph.length) { var hb = hebOnly(line); if (hb.length > 2 && !HEAD.test(hb)) loose.push(hb); return; }
      ph.forEach(function (x) {
        var nm = '';
        if (ph.length === 1) {
          nm = hebOnly(words.slice(0, x.from).join(' '));
          var aft = hebOnly(words.slice(x.to + 1).join(' '));
          if (!nm && aft && aft.split(' ').length <= 3) nm = aft;
          if (HEAD.test(nm)) nm = '';
        }
        rows.push({ name: nm, phone: fmtPhone(x.p) });
      });
    });
    if (!rows.length) return loose.map(function (n) { return { name: n, phone: '' }; });
    if (loose.length === rows.length && rows.every(function (r) { return !r.name; })) rows.forEach(function (r, i) { r.name = loose[i]; });
    return rows;
  }
  /** "כנ"ל" על הדף: ״ / " / = / – / כנ"ל */
  function isDitto(s) { return /^\s*(״|"|''|〃|=|-|–|—|~|כנ"?ל|\s)+\s*$/.test(String(s || '')) && String(s).trim() !== ''; }
  function yKey(s) { return String(s || '').replace(/["'`״׳\-–.,()]/g, ' ').replace(/^\s*ישיבת?\s+/, '').replace(/\s+/g, ' ').trim(); }
  /** ישיבה קיימת לפי מה שנכתב (גם בלי "ישיבת", גם חלק מהשם אם יש רק אחת כזו). */
  function yMatch(text) {
    var k = yKey(text);
    if (!k) return null;
    var Y = D().yeshivot;
    var ex = Y.filter(function (y) { return yKey(y.name) === k; });
    if (ex.length) return ex[0];
    if (k.length < 3) return null;
    var part = Y.filter(function (y) { var n = yKey(y.name); return n.indexOf(k) >= 0 || (n.length >= 3 && k.indexOf(n) >= 0); });
    return part.length === 1 ? part[0] : null;
  }
  function phoneKey(s) { var d = String(s || '').replace(/\D/g, ''); if (/^972/.test(d)) d = '0' + d.slice(3); return d; }
  function boyByPhone(s) { var k = phoneKey(s); if (k.length < 9) return null; return D().boys.find(function (b) { return b.phone && phoneKey(b.phone) === k; }) || null; }
  function phoneOk(s) { return /^0\d{8,9}$/.test(phoneKey(s)); }

  /** רשימת בחורים: הישיבה, הסוג, המקור והר"מ – פעם אחת; ואז שם וטלפון לכל בחור.
   * אפשר גם ישיבה, ר"מ ויישוב לכל שורה (כמו בדף של גיא): ישיבה / ר"מ ריקים = כמו השורה שמעל. */
  function listSheet() {
    return function (el) {
      var st = { kind: defKind(), src: 'visit', more: false };
      U.sheetHead(el, '📋 רשימת בחורים מישיבה');
      el.appendChild(h('div', { class: 'sb-lone' }, [
        h('span', { class: 'small', text: 'בוחרים פעם אחת את הישיבה, ואז שם וטלפון לכל בחור.' }),
        h('button', { class: 'btn small-btn secondary', type: 'button', 'data-sb-one': '1', text: '👤 בחור אחד עם כל הפרטים', onclick: function () {
          U.replaceSheet(editSheet(null, { kind: st.kind, src: st.src, yid: ysel.value === '__new' ? '' : ysel.value, rav: rav.value }));
        } })
      ]));
      var ysel = null;
      var ywrap = h('div', {});
      var ynew = h('input', { type: 'text', placeholder: 'שם הישיבה החדשה', class: 'hidden', 'data-sb-lynew': '1', autocomplete: 'off' });
      function drawY(cur) {
        var ys = D().yeshivot.slice().sort(function (a, c) { return a.name.localeCompare(c.name, 'he'); });
        ysel = h('select', { class: 'sb-sel', 'data-sb-lyid': '1' }, [h('option', { value: '', text: 'בחירת ישיבה…' })].concat(ys.map(function (y) {
          var a = { value: y.id, text: y.name }; if (cur === y.id) a.selected = true; return h('option', a);
        })).concat([h('option', { value: '__new', text: '＋ ישיבה שלא ברשימה' })]));
        ysel.addEventListener('change', function () { ynew.classList.toggle('hidden', ysel.value !== '__new'); if (ysel.value === '__new') ynew.focus(); });
        ywrap.textContent = '';
        ywrap.appendChild(ysel);
        ywrap.appendChild(ynew);
        ynew.classList.add('hidden');
      }
      drawY(B.f.yid || '');
      el.appendChild(field('ישיבה', ywrap));
      el.appendChild(field('סוג', chipsPick(KINDS, st.kind, function (v) { st.kind = v; }, 'data-sb-lkind')));
      el.appendChild(field('מאיפה הגיעו אלינו', chipsPick(SOURCES, st.src, function (v) { st.src = v; }, 'data-sb-lsrc')));
      var rav = h('input', { type: 'text', placeholder: 'שם הר"מ – לכל הרשימה (לא חובה)', 'data-sb-lrav': '1', autocomplete: 'off' });
      el.appendChild(field('ר"מ', rav));

      // השלמה אוטומטית: ישיבות קיימות ויישובים שכבר הופיעו
      var towns = {};
      D().boys.forEach(function (b) { if (b.town) towns[b.town] = 1; });
      el.appendChild(h('datalist', { id: 'sbYList' }, D().yeshivot.map(function (y) { return h('option', { value: y.name }); })));
      el.appendChild(h('datalist', { id: 'sbTList' }, Object.keys(towns).sort(function (a, c) { return a.localeCompare(c, 'he'); }).map(function (t) { return h('option', { value: t }); })));

      // הבחורים: שורה = שם + טלפון (ובמצב המורחב גם ישיבה, ר"מ ויישוב). כשכותבים בשורה האחרונה – נפתחת עוד אחת.
      var box = h('div', { class: 'sb-lrows' });
      var saveBtn = null;
      function rowsEls() { return Array.prototype.slice.call(box.querySelectorAll('.sb-lrow')); }
      function inp(r, k) { return r.querySelector('[data-sb-l' + k + ']'); }
      function val(r) { return { name: inp(r, 'name').value.trim(), phone: inp(r, 'phone').value.trim(), yesh: inp(r, 'yesh').value.trim(), rav: inp(r, 'rav2').value.trim(), town: inp(r, 'town').value.trim() }; }
      function filled(r) { var v = val(r); return !!(v.name || v.phone); }
      function skipped(r) { return r.classList.contains('exists') && !r._force; }
      function refresh() {
        var all = rowsEls();
        all.forEach(function (r, i) { r.querySelector('.sb-lnum').textContent = (i + 1) + '.'; });
        if (!all.length || filled(all[all.length - 1])) addRow();
        var n = rowsEls().filter(function (r) { return filled(r) && !skipped(r); }).length;
        var fromPh = rowsEls().some(function (r) { return r.classList.contains('sb-lph') && filled(r); });
        if (saveBtn) saveBtn.textContent = n ? (fromPh ? 'אישור ושמירת ' : 'שמירת ') + (n === 1 ? 'בחור אחד' : n + ' בחורים') : 'שמירה';
      }
      function setMore(on) {
        st.more = on;
        box.classList.toggle('more', on);
        moreBtn.classList.toggle('on', on);
        moreHint.classList.toggle('hidden', !on);
      }
      /** בחור שכבר ברשימה (לפי הטלפון): מסומן, ולא נשמר שוב – אלא אם מבקשים. */
      function checkRow(r) {
        var v = val(r), info = r.querySelector('.sb-linfo');
        var ex = v.phone ? boyByPhone(v.phone) : null;
        r.classList.toggle('exists', !!ex);
        r.classList.toggle('forced', !!(ex && r._force));
        inp(r, 'phone').classList.toggle('sb-lchk', !!v.phone && !phoneOk(v.phone) && (r.classList.contains('sb-lph') || document.activeElement !== inp(r, 'phone')));
        info.textContent = '';
        info.classList.toggle('hidden', !ex);
        if (!ex) { r._force = false; return; }
        info.appendChild(h('span', { text: '✓ כבר ברשימה: ' + ex.name + (r._force ? '' : ' – לא יישמר שוב. ') }));
        if (!r._force) info.appendChild(h('button', { class: 'opt', type: 'button', 'data-sb-lkeep': '1', text: 'בחור אחר – לשמור', onclick: function () { r._force = true; checkRow(r); refresh(); } }));
      }
      function yHint(r) {
        var t = inp(r, 'yesh').value.trim(), hn = r.querySelector('.sb-lyh');
        if (!t) { hn.textContent = ''; return; }
        if (isDitto(t)) { hn.textContent = 'כנ"ל'; hn.className = 'sb-lyh'; return; }
        var y = yMatch(t);
        hn.textContent = y ? '✓ ' + y.name : '＋ ישיבה חדשה';
        hn.className = 'sb-lyh ' + (y ? 'ok' : 'new');
      }
      function addRow(v, fromPhoto) {
        v = v || {};
        var nm = h('input', { type: 'text', value: v.name || '', placeholder: 'שם', 'data-sb-lname': '1', autocomplete: 'off', enterkeyhint: 'next' });
        var ph = h('input', { type: 'tel', class: 'ltr', value: v.phone || '', placeholder: 'טלפון', 'data-sb-lphone': '1', autocomplete: 'off', enterkeyhint: 'next' });
        var ye = h('input', { type: 'text', value: v.yesh || '', placeholder: 'ישיבה', list: 'sbYList', 'data-sb-lyesh': '1', autocomplete: 'off', enterkeyhint: 'next' });
        var rv = h('input', { type: 'text', value: v.rav || '', placeholder: 'ר"מ', 'data-sb-lrav2': '1', autocomplete: 'off', enterkeyhint: 'next' });
        var tw = h('input', { type: 'text', value: v.town || '', placeholder: 'יישוב', list: 'sbTList', 'data-sb-ltown': '1', autocomplete: 'off', enterkeyhint: 'next' });
        var r = h('div', { class: 'sb-lrow' + (fromPhoto ? ' sb-lph' : '') }, [h('span', { class: 'sb-lnum' }), nm, ph,
          h('button', { class: 'sb-lx', type: 'button', 'data-sb-lx': '1', 'aria-label': 'מחיקת השורה', title: 'מחיקת השורה', text: '✕', onclick: function () { r.remove(); refresh(); } }),
          h('div', { class: 'sb-lmore2' }, [h('div', { class: 'sb-lyw' }, [ye, h('span', { class: 'sb-lyh' })]), rv, tw]),
          h('div', { class: 'sb-linfo hidden' }),
          h('div', { class: 'sb-lerr hidden' })]);
        [nm, ph, ye, rv, tw].forEach(function (x) {
          x.addEventListener('input', function () { r.classList.remove('bad'); if (x === ph) checkRow(r); if (x === ye) yHint(r); refresh(); });
          x.addEventListener('keydown', function (e) { // Enter = לשדה הבא
            if (e.key !== 'Enter') return;
            e.preventDefault();
            var all = Array.prototype.slice.call(box.querySelectorAll('input')).filter(function (i) { return i.offsetParent !== null; });
            var nx = all[all.indexOf(x) + 1];
            if (nx) nx.focus();
          });
        });
        ph.addEventListener('blur', function () { checkRow(r); });
        box.appendChild(r);
        if (v.phone) checkRow(r);
        if (v.yesh) yHint(r);
        return r;
      }
      for (var i = 0; i < 4; i++) addRow();
      var moreBtn = h('button', { class: 'opt', type: 'button', 'data-sb-lmore': '1', text: '🏫 ישיבה, ר"מ ויישוב לכל שורה', onclick: function () { setMore(!st.more); } });
      var moreHint = h('p', { class: 'small hidden sb-lmh', text: 'ישיבה או ר"מ ריקים = כמו השורה שמעל (כנ"ל). ביישוב כותבים ״ כדי להעתיק מלמעלה.' });
      el.appendChild(h('div', { class: 'sb-lhead' }, [h('h3', { class: 'sb-h3', text: 'הבחורים' }), moreBtn]));
      el.appendChild(moreHint);

      // צילום דף בכתב יד: הצילום נשאר למעלה (נעוץ), עם הגדלה, וגיא משלים מולו
      var shot = h('div', { class: 'sb-lshot hidden', 'data-sb-lshot': '1' });
      el.appendChild(shot);
      el.appendChild(box);

      // הדבקה של רשימה מוכנה (מוואטסאפ / אקסל): כל שורה – בחור
      var ta = h('textarea', { rows: 5, class: 'sb-ta', placeholder: 'מדביקים כאן – בחור בכל שורה: שם וטלפון', 'data-sb-lpaste': '1' });
      var pbox = h('div', { class: 'hidden sb-lpaste' }, [ta, h('div', { class: 'actions' }, [
        h('button', { class: 'btn secondary', type: 'button', 'data-sb-lsplit': '1', text: 'פיזור לשורות', onclick: function () {
          var L = parseLines(ta.value);
          if (!L.length) { U.toast('לא נמצאו שורות.'); return; }
          putRows(L, false);
          ta.value = '';
          pbox.classList.add('hidden');
          U.toast((L.length === 1 ? 'שורה אחת' : L.length + ' שורות') + ' – בודקים ושומרים');
        } })
      ])]);
      function putRows(L, fromPhoto) {
        rowsEls().filter(function (r) { return !filled(r); }).forEach(function (r) { r.remove(); });
        L.forEach(function (v) { addRow(v, fromPhoto); });
        refresh();
      }

      var file = h('input', { type: 'file', accept: 'image/*', class: 'hidden', 'data-sb-lfile': '1' });
      var photoBtn = h('button', { class: 'opt', type: 'button', 'data-sb-lphoto': '1', text: '📷 צילום דף בכתב יד', onclick: function () { file.click(); } });
      file.addEventListener('change', function () {
        var fl = file.files && file.files[0];
        if (!fl) return;
        U.busy(photoBtn, true, '📷 קורא את הדף… (כ-10 שניות)');
        shrink(fl, 2000).then(function (url) {
          file.value = '';
          return U.api('shabushOcr', { img: url.split(',')[1] }, 90000).then(function (r) {
            U.busy(photoBtn, false);
            if (!r.ok) { if (r.error === 'auth') { U.lostLogin(); return; } U.toast(errText(r)); return; }
            var L = ocrRows(r.text);
            showShot(url, r.text);
            if (!L.length) { U.toast('לא זוהו טלפונים בצילום. אפשר לנסות צילום ברור יותר, או להקליד מול התמונה.'); return; }
            setMore(true);
            putRows(L, true);
            var ex = rowsEls().filter(function (x) { return x.classList.contains('sb-lph') && x.classList.contains('exists'); }).length;
            var nm = L.filter(function (x) { return x.name; }).length;
            U.toast('נקלטו ' + (L.length === 1 ? 'טלפון אחד' : L.length + ' טלפונים') + (nm ? ' (' + nm + ' עם שם)' : '') + (ex ? ' · ' + ex + ' כבר ברשימה' : '') + ' – משלימים מול התמונה ושומרים');
          });
        }).catch(function () { file.value = ''; U.busy(photoBtn, false); U.toast('לא הצלחתי לקרוא את התמונה.'); });
      });
      function showShot(url, text) {
        shot.textContent = '';
        var img = h('img', { src: url, alt: 'הדף שצולם', 'data-sb-limg': '1' });
        var pan = h('div', { class: 'sb-lpan' }, [img]);
        var zoom = h('button', { class: 'opt', type: 'button', 'data-sb-lzoom': '1', text: '🔍 הגדלה', onclick: function () {
          var on = img.classList.toggle('zoom'); zoom.textContent = on ? '🔍 הקטנה' : '🔍 הגדלה'; zoom.classList.toggle('on', on);
        } });
        var hide = h('button', { class: 'opt', type: 'button', 'data-sb-lhide': '1', text: '▲ הסתרה', onclick: function () {
          var off = shot.classList.toggle('folded'); hide.textContent = off ? '▼ הצגת הצילום' : '▲ הסתרה';
        } });
        img.onclick = function () { zoom.click(); };
        shot.appendChild(h('div', { class: 'sb-lshot-bar' }, [h('span', { class: 'small', text: '📷 הדף שצולם – משלימים ובודקים מולו' }), zoom, hide]));
        shot.appendChild(pan);
        shot.appendChild(h('details', { class: 'sb-lraw' }, [h('summary', { text: 'הטקסט שנקרא מהדף' }), h('div', { class: 'small', text: text })]));
        shot.classList.remove('hidden', 'folded');
        if (shot.scrollIntoView) shot.scrollIntoView({ block: 'start' });
      }
      el.appendChild(h('div', { class: 'chips' }, [photoBtn, h('button', { class: 'opt', type: 'button', 'data-sb-lpastebtn': '1', text: '📋 הדבקת רשימה מוכנה', onclick: function () {
        pbox.classList.toggle('hidden'); if (!pbox.classList.contains('hidden')) ta.focus();
      } }), file]));
      el.appendChild(pbox);

      function showErr(r, x) {
        var e = r.querySelector('.sb-lerr');
        e.textContent = '';
        r.classList.add('bad');
        e.classList.remove('hidden');
        if (x.error === 'dup_phone') {
          e.appendChild(h('span', { text: 'הטלפון כבר קיים: ' + (x.dupName || '') + '. ' }));
          e.appendChild(h('button', { class: 'opt', type: 'button', 'data-sb-lforce': '1', text: 'לשמור בכל זאת', onclick: function (ev) {
            r._force = true; ev.currentTarget.classList.add('on'); ev.currentTarget.textContent = '✓ יישמר בכל זאת';
          } }));
        } else e.textContent = x.error === 'no_name' ? 'חסר שם.' : x.error === 'bad_phone' ? 'הטלפון לא תקין (אפשר להשאיר ריק).' : errText(x);
      }
      /** לכל שורה: ישיבה / ר"מ / יישוב אחרי "כנ"ל" (ריק = כמו מעל; ביישוב רק ״). */
      function resolved(rows) {
        var lastY = ysel.value === '__new' ? { ynew: ynew.value.trim() } : { yid: ysel.value }, lastR = rav.value.trim(), lastT = '';
        return rows.map(function (r) {
          var v = val(r), o = { name: v.name, phone: v.phone };
          if (r._force) o.force = true;
          if (!st.more) return o;
          if (v.yesh && !isDitto(v.yesh)) { var y = yMatch(v.yesh); lastY = y ? { yid: y.id } : { ynew: v.yesh }; }
          if (v.rav && !isDitto(v.rav)) lastR = v.rav;
          lastT = isDitto(v.town) ? lastT : v.town;
          o.yid = lastY.yid || ''; o.ynew = lastY.ynew || ''; o.rav = lastR; o.town = lastT;
          return o;
        });
      }
      function go(btn) {
        var all = rowsEls().filter(filled);
        var rows = all.filter(function (r) { return !skipped(r); });
        var skipN = all.length - rows.length;
        if (!rows.length) { U.toast(skipN ? 'כל הבחורים ברשימה הזו כבר קיימים.' : ERR.no_rows); return; }
        if (ysel.value === '__new' && !ynew.value.trim()) { U.toast('כותבים את שם הישיבה החדשה.'); ynew.focus(); return; }
        var res0 = resolved(all), send = [];
        all.forEach(function (r, i) { if (!skipped(r)) send.push(res0[i]); });
        var req = { kind: 'boys', kindOf: st.kind, src: st.src, rav: rav.value, rows: send };
        if (ysel.value === '__new') req.ynew = ynew.value; else req.yid = ysel.value;
        var yn = st.more ? '' : ysel.value === '__new' ? ynew.value.trim() : yName(ysel.value);
        save(req, btn, null, { raw: true, close: false }).then(function (r) {
          if (!r) return;
          if (r.ok === false) { U.toast(errText(r)); return; }
          var okN = 0, bad = 0, newY = '';
          (r.res || []).forEach(function (x, i) {
            var R = rows[i];
            if (!R) return;
            if (x.ok) { okN++; R.remove(); if (!newY) newY = (boy(x.id) || {}).yid || ''; }
            else if (x.error) { bad++; showErr(R, x); }
            else R.remove();
          });
          if (ysel.value === '__new' && newY && !st.more) drawY(newY); // הישיבה החדשה נוצרה – מעכשיו היא ברשימה
          var skipTxt = skipN ? ' · ' + (skipN === 1 ? 'אחד כבר היה ברשימה' : skipN + ' כבר היו ברשימה') : '';
          if (!bad) { U.closeSheet(); U.toast('נוספו ' + (okN === 1 ? 'בחור אחד' : okN + ' בחורים') + (yn ? ' מ' + yn : '') + skipTxt + ' ✓'); return; }
          refresh();
          U.toast((okN ? 'נשמרו ' + okN + ' ✓ · ' : '') + (bad === 1 ? 'שורה אחת צריכה' : bad + ' שורות צריכות') + ' תיקון (מסומן באדום)');
        });
      }
      saveBtn = h('button', { class: 'btn', type: 'button', 'data-sb-lsave': '1', text: 'שמירה', onclick: function (e) { go(e.currentTarget); } });
      el.appendChild(h('div', { class: 'actions' }, [saveBtn]));
      el.appendChild(h('p', { class: 'small', text: 'בלי טלפון? אפשר לשמור רק שם, והבחור יסומן "☎ חסר טלפון". ⭐ והערות – בכרטיס של כל בחור.' }));
      refresh();
    };
  }
  function editSheet(id, preset) {
    return function (el) {
      var b = id ? boy(id) : null;
      var p = preset || {};
      U.sheetHead(el, b ? '✎ ' + b.name : '＋ בחור חדש');
      var st = { kind: b ? b.kind : (p.kind !== undefined ? p.kind : defKind()), army: b ? b.army : '', src: b ? b.src : (p.src || ''), yid: b ? b.yid : (p.yid || ''), star: false };
      var nm = h('input', { type: 'text', value: b ? b.name : '', placeholder: 'שם מלא', 'data-keep': 'sbname', autocomplete: 'off' });
      var ph = h('input', { type: 'tel', class: 'ltr', value: b && b.phone ? U.prettyPhone(b.phone) : '', placeholder: '050-0000000 (אפשר להשאיר ריק)', 'data-keep': 'sbphone', autocomplete: 'off' });
      el.appendChild(field('שם', nm));
      el.appendChild(field('טלפון', ph));
      // ישיבה: מהרשימה, או חדשה
      var ys = D().yeshivot.slice().sort(function (a, c) { return a.name.localeCompare(c.name, 'he'); });
      var ysel = h('select', { class: 'sb-sel', 'data-sb-yid': '1' }, [h('option', { value: '', text: 'בחירת ישיבה…' })].concat(ys.map(function (y) {
        var a = { value: y.id, text: y.name }; if (st.yid === y.id) a.selected = true; return h('option', a);
      })).concat([h('option', { value: '__new', text: '＋ ישיבה שלא ברשימה' })]));
      var ynew = h('input', { type: 'text', placeholder: 'שם הישיבה החדשה', class: 'hidden', 'data-keep': 'sbynew' });
      ysel.addEventListener('change', function () { ynew.classList.toggle('hidden', ysel.value !== '__new'); if (ysel.value === '__new') ynew.focus(); });
      el.appendChild(field('ישיבה', h('div', {}, [ysel, ynew])));
      var town = h('input', { type: 'text', value: b ? b.town : (p.town || ''), placeholder: 'יישוב', 'data-keep': 'sbtown' });
      var rav = h('input', { type: 'text', value: b ? b.rav : (p.rav || ''), placeholder: 'שם הר"מ', 'data-keep': 'sbrav' });
      el.appendChild(field('יישוב', town));
      el.appendChild(field('ר"מ', rav));
      var oldBox = h('div', { class: st.kind === 'old' ? '' : 'hidden' });
      var shiur = h('input', { type: 'text', value: b ? b.shiur : '', placeholder: 'למשל: ב\'', 'data-keep': 'sbshiur' });
      oldBox.appendChild(field('באיזה שיעור', shiur));
      oldBox.appendChild(field('צבא', chipsPick([['before', 'לפני צבא'], ['after', 'אחרי צבא']], st.army, function (v) { st.army = v; }, 'data-sb-army')));
      el.appendChild(field('סוג', chipsPick(KINDS, st.kind, function (v) { st.kind = v; oldBox.classList.toggle('hidden', v !== 'old'); }, 'data-sb-kind')));
      el.appendChild(oldBox);
      el.appendChild(field('מאיפה הגיע אלינו', chipsPick(SOURCES, st.src, function (v) { st.src = v; }, 'data-sb-src')));
      var note = null, starCb = null;
      if (!b) {
        starCb = h('input', { type: 'checkbox', 'data-sb-newstar': '1' });
        el.appendChild(h('label', { class: 'check-row' }, [starCb, h('span', { text: '⭐ מתאים מאוד (להתקשר אליו קודם)' })]));
        note = h('textarea', { rows: 3, class: 'sb-ta', placeholder: 'הערה (לא חובה)', 'data-keep': 'sbnewnote' });
        el.appendChild(field('הערה', note));
      }
      function req(force) {
        var r = { kind: 'boy', id: b ? b.id : '', name: nm.value, phone: ph.value, town: town.value, rav: rav.value, kindOf: st.kind, shiur: shiur.value, army: st.army, src: st.src };
        if (ysel.value === '__new') r.ynew = ynew.value; else r.yid = ysel.value;
        if (!b) { r.star = starCb.checked; r.note = note.value; }
        if (force) r.force = true;
        return r;
      }
      function go(btn, again, force) {
        if (!nm.value.trim()) { U.toast(ERR.no_name); nm.focus(); return; }
        save(req(force), btn, null, { raw: true, close: false }).then(function (r) {
          if (!r) return;
          if (r.ok === false) {
            if (r.error === 'dup_phone') { U.openSheet(dupSheet(r, function (b2) { go(b2, again, true); })); return; }
            U.toast(errText(r));
            return;
          }
          var name = nm.value.trim();
          if (!b && again) { // הוספה מהירה של רשימה: אותה ישיבה, אותו ר"מ – החלון מתחלף בטופס ריק
            var y = r.made ? (boy(r.made) || {}).yid : '';
            U.replaceSheet(editSheet(null, { yid: y, rav: rav.value, kind: st.kind, src: st.src }));
            U.toast('נוסף: ' + name + ' ✓ – אפשר להוסיף את הבא');
          } else { U.closeSheet(); U.toast(b ? 'הפרטים נשמרו ✓' : 'נוסף: ' + name + ' ✓'); }
        });
      }
      var acts = [h('button', { class: 'btn', type: 'button', 'data-sb-save': '1', text: 'שמירה', onclick: function (e) { go(e.currentTarget, false); } })];
      if (!b) acts.push(h('button', { class: 'btn secondary', type: 'button', 'data-sb-saveagain': '1', text: 'שמירה והוספת עוד', onclick: function (e) { go(e.currentTarget, true); } }));
      el.appendChild(h('div', { class: 'actions' }, acts));
      if (!b) el.appendChild(h('p', { class: 'small', text: 'בלי טלפון? אפשר לשמור, והבחור יסומן "☎ חסר טלפון".' }));
    };
  }
  function dupSheet(r, onForce) {
    return function (el) {
      U.sheetHead(el, 'הטלפון כבר קיים');
      el.appendChild(h('p', { text: 'כבר יש ברשימה בחור עם הטלפון הזה: ' + (r.dupName || '') + '.' }));
      el.appendChild(h('div', { class: 'actions' }, [
        h('button', { class: 'btn', type: 'button', 'data-sb-opendup': '1', text: 'פתיחת הכרטיס של ' + firstName(r.dupName || ''), onclick: function () { U.replaceSheet(boySheet(r.dupId)); } }),
        h('button', { class: 'btn secondary', type: 'button', 'data-sb-force': '1', text: 'לשמור בכל זאת', onclick: function (e) { U.closeSheet(); onForce(e.currentTarget); } })
      ]));
    };
  }

  // ---------------------------------------------------------------- נוסחים ושליחה
  /** בחירת נוסח לבחור אחד (או יותר): פותח וואטסאפ / SMS עם הטקסט, ורושם "נשלחה הודעה". */
  function tplSheet(ids, ch) {
    return function (el) {
      var b = boy(ids[0]);
      if (!b) { U.sheetHead(el, 'הבחור לא נמצא'); return; }
      U.sheetHead(el, (ch === 'sms' ? '✉️ SMS ל' : '💬 וואטסאפ ל') + firstName(b.name));
      var T = D().tpl || [];
      el.appendChild(h('p', { class: 'small', text: 'בוחרים נוסח – ' + (ch === 'sms' ? 'ההודעות' : 'הוואטסאפ') + ' נפתח עם הטקסט, ושם לוחצים "שלח".' }));
      var list = h('div', { class: 'sb-tpls' });
      T.forEach(function (t) {
        var text = fill(t.text, b);
        list.appendChild(h('a', { class: 'sb-tpl', href: ch === 'sms' ? smsUrl(b, text) : waUrl(b, text), target: '_blank', rel: 'noopener', 'data-sb-tpl': t.id, onclick: function () {
          markSent([b.id], ch, t.name);
          setTimeout(U.closeSheet, 300);
        } }, [h('b', { text: t.name }), h('div', { class: 'small', text: text })]));
      });
      list.appendChild(h('a', { class: 'sb-tpl', href: ch === 'sms' ? smsUrl(b, '') : waUrl(b, ''), target: '_blank', rel: 'noopener', 'data-sb-tpl': 'free', onclick: function () {
        markSent([b.id], ch, 'בלי נוסח');
        setTimeout(U.closeSheet, 300);
      } }, [h('b', { text: 'בלי נוסח (כתיבה חופשית)' })]));
      el.appendChild(list);
    };
  }
  function markSent(ids, ch, tplName) {
    U.api('shabushSave', { kind: 'msg', ids: ids, ch: ch, tpl: tplName }).then(function (r) {
      if (r.ok) { setData(r); rerender(); }
      else if (r.error === 'auth') U.lostLogin();
      else U.toast('ההודעה נפתחה, אבל הרישום "נשלחה הודעה" לא נשמר: ' + errText(r));
    });
  }

  /** שליחה ברצף: בוחרים ערוץ ונוסח, ואז עוברים בחור-בחור. */
  function runPickSheet(ids) {
    return function (el) {
      U.sheetHead(el, '💬 שליחה ברצף ל-' + ids.length + ' בחורים');
      var st = { ch: 'wa', tpl: '' };
      el.appendChild(field('איך שולחים', chipsPick([['wa', '💬 וואטסאפ'], ['sms', '✉️ SMS']], 'wa', function (v) { st.ch = v || 'wa'; }, 'data-sb-ch')));
      var T = D().tpl || [];
      el.appendChild(field('נוסח', chipsPick(T.map(function (t) { return [t.id, t.name]; }), '', function (v) { st.tpl = v; }, 'data-sb-runtpl')));
      el.appendChild(h('p', { class: 'small', text: 'לכל בחור נפתח ' + 'וואטסאפ / SMS עם הנוסח והשם שלו. שולחים, חוזרים לכאן, וממשיכים לבא.' }));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', 'data-sb-runstart': '1', text: 'התחלה ←', onclick: function () {
        var t = T.find(function (x) { return x.id === st.tpl; });
        if (!t) { U.toast('צריך לבחור נוסח.'); return; }
        U.replaceSheet(runSheet({ ids: ids.slice(), i: 0, ch: st.ch, tpl: t, sent: 0, skipped: 0 }));
      } })]));
    };
  }
  function runSheet(R) {
    return function (el) {
      while (R.i < R.ids.length && !(boy(R.ids[R.i]) || {}).phone) { R.i++; R.skipped++; } // בלי טלפון: מדלגים
      if (R.i >= R.ids.length) {
        U.sheetHead(el, '✓ סיימנו');
        el.appendChild(h('p', { 'data-sb-rundone': '1', text: 'נשלחו ' + R.sent + ' הודעות' + (R.skipped ? ', דילגת על ' + R.skipped : '') + '.' }));
        el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', text: 'סגירה', onclick: function () { B.selMode = false; B.sel = {}; U.closeSheet(); rerender(); } })]));
        return;
      }
      var b = boy(R.ids[R.i]);
      U.sheetHead(el, (R.i + 1) + ' מתוך ' + R.ids.length);
      el.appendChild(h('div', { class: 'sb-run-name', text: b.name }));
      el.appendChild(h('div', { class: 'small', text: [yName(b.yid), U.prettyPhone(b.phone)].filter(function (x) { return x; }).join(' · ') }));
      var text = fill(R.tpl.text, b);
      el.appendChild(h('div', { class: 'sb-run-text', text: text }));
      el.appendChild(h('div', { class: 'actions' }, [
        h('a', { class: 'btn block', href: R.ch === 'sms' ? smsUrl(b, text) : waUrl(b, text), target: '_blank', rel: 'noopener', 'data-sb-runopen': '1',
          text: R.ch === 'sms' ? '✉️ פתיחת SMS ל' + firstName(b.name) : '💬 פתיחת וואטסאפ ל' + firstName(b.name), onclick: function () {
            markSent([b.id], R.ch, R.tpl.name);
            R.sent++; R.i++;
            setTimeout(function () { U.replaceSheet(runSheet(R)); }, 400);
          } }),
        h('button', { class: 'btn secondary', type: 'button', 'data-sb-runskip': '1', text: 'דילוג ←', onclick: function () { R.skipped++; R.i++; U.replaceSheet(runSheet(R)); } })
      ]));
    };
  }

  // ---------------------------------------------------------------- הגדרות
  function settingsSheet() {
    return U.live(function (el) {
      U.sheetHead(el, '⚙ הגדרות שבושים');
      var T = D().tpl || [];
      el.appendChild(h('h3', { class: 'sb-h3', text: 'נוסחי הודעות' }));
      el.appendChild(h('p', { class: 'small', text: 'בתוך הנוסח, {שם} מתחלף בשם הפרטי של הבחור, ו-{שם מלא} בשם המלא.' }));
      el.appendChild(h('div', { class: 'sb-tpls' }, T.map(function (t, i) {
        return h('button', { class: 'sb-tpl', type: 'button', 'data-sb-tpledit': t.id, onclick: function () { U.openSheet(tplEditSheet(i)); } }, [h('b', { text: t.name }), h('div', { class: 'small', text: t.text })]);
      })));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn secondary', type: 'button', 'data-sb-tpladd': '1', text: '＋ נוסח חדש', onclick: function () { U.openSheet(tplEditSheet(-1)); } })]));
      if (isMgr() && D().users) {
        el.appendChild(h('h3', { class: 'sb-h3', text: 'מי רואה את לשונית השבושים' }));
        el.appendChild(h('p', { class: 'small', text: 'מנהלים רואים תמיד. כאן מוסיפים עובדים (למשל אחראי השבושים).' }));
        // "שבושים בלבד": העובד רואה רק את "שלי" ואת "שבושים", ולא נותן משימות לאחרים (בלי פרויקטים, פתקים והיסטוריה)
        var boxes = D().users.map(function (u) {
          var cb = h('input', { type: 'checkbox', 'data-sb-user': u.id }); cb.checked = !!u.on;
          var oc = h('input', { type: 'checkbox', 'data-sb-only': u.id }); oc.checked = !!u.only; oc.disabled = !u.on;
          var orow = h('label', { class: 'check-row sb-only-row' + (u.on ? '' : ' off') }, [oc, h('span', { text: '🔒 שבושים בלבד: רק "שלי" ו"שבושים", בלי מתן משימות לאחרים' })]);
          cb.addEventListener('change', function () { oc.disabled = !cb.checked; if (!cb.checked) oc.checked = false; orow.classList.toggle('off', !cb.checked); });
          return h('div', { class: 'sb-user' }, [h('label', { class: 'check-row' }, [cb, h('span', { text: u.name })]), orow]);
        });
        el.appendChild(h('div', {}, boxes));
        el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn', type: 'button', 'data-sb-userssave': '1', text: 'שמירת ההרשאות', onclick: function (e) {
          var ids = [];
          var only = [];
          el.querySelectorAll('[data-sb-user]').forEach(function (c) { if (c.checked) ids.push(c.getAttribute('data-sb-user')); });
          el.querySelectorAll('[data-sb-only]').forEach(function (c) { if (c.checked && !c.disabled) only.push(c.getAttribute('data-sb-only')); });
          var btn = e.currentTarget;
          U.busy(btn, true, 'שומר…');
          U.api('shabushUsers', { ids: ids, only: only }).then(function (r) {
            U.busy(btn, false);
            if (!r.ok) { if (r.error === 'auth') { U.lostLogin(); return; } U.toast(errText(r)); return; }
            setData(r); U.toast('ההרשאות נשמרו ✓'); rerender();
          });
        } })]));
      }
    });
  }
  function tplEditSheet(i) {
    return function (el) {
      var T = (D().tpl || []).slice();
      var t = i >= 0 ? T[i] : null;
      U.sheetHead(el, t ? '✎ ' + t.name : '＋ נוסח חדש');
      var nm = h('input', { type: 'text', value: t ? t.name : '', placeholder: 'שם הנוסח (למשל: אחרי ביקור)', 'data-keep': 'sbtpln' });
      var tx = h('textarea', { rows: 6, class: 'sb-ta', placeholder: 'שלום {שם}, …', 'data-keep': 'sbtplt' });
      tx.value = t ? t.text : '';
      el.appendChild(field('שם', nm));
      el.appendChild(field('הטקסט', tx));
      function put(list, btn) {
        U.busy(btn, true, 'שומר…');
        U.api('shabushSave', { kind: 'tpl', list: list }).then(function (r) {
          U.busy(btn, false);
          if (!r.ok) { if (r.error === 'auth') { U.lostLogin(); return; } U.toast(errText(r)); return; }
          setData(r); U.closeSheet(); U.toast('הנוסחים נשמרו ✓'); rerender();
        });
      }
      var acts = [h('button', { class: 'btn', type: 'button', 'data-sb-tplsave': '1', text: 'שמירה', onclick: function (e) {
        if (!nm.value.trim() || !tx.value.trim()) { U.toast(ERR.tpl_empty); return; }
        var o = { id: t ? t.id : '', name: nm.value.trim(), text: tx.value.trim() };
        if (t) T[i] = o; else T.push(o);
        put(T, e.currentTarget);
      } })];
      if (t) acts.push(h('button', { class: 'btn danger', type: 'button', 'data-sb-tpldel': '1', text: '🗑 מחיקת הנוסח', onclick: function (e) { T.splice(i, 1); put(T, e.currentTarget); } }));
      el.appendChild(h('div', { class: 'actions' }, acts));
    };
  }

  // ---------------------------------------------------------------- ייבוא (מנהל)
  function seedSheet() {
    return U.live(function (el) {
      var s = D().seed;
      U.sheetHead(el, '📥 ייבוא מהקבצים הקודמים');
      if (!s) { el.appendChild(h('p', { text: 'אין נתונים שמחכים לייבוא.' })); return; }
      var rows = STAGES.filter(function (k) { return s.stages[k]; }).map(function (k) { return h('li', { text: STAGE_HE[k] + ': ' + s.stages[k] }); });
      el.appendChild(h('p', { text: 'זה מה שייכנס (' + (s.src || s.key) + '):' }));
      el.appendChild(h('ul', { class: 'sb-seed', 'data-sb-seedsum': '1' }, [
        h('li', { text: s.boys + ' בחורים' })
      ].concat(rows).concat([
        s.visited ? h('li', { text: '🏫 היו בשבוש (מטופס ההגעה, עם התאריך): ' + s.visited }) : null,
        h('li', { text: '⬇ ירדו מהרשימה (אדום בקובץ): ' + s.dropped }),
        h('li', { text: '⭐ מתאימים מאוד (מודגשים בקובץ): ' + s.star }),
        h('li', { text: '☎ בלי טלפון: ' + s.noPhone }),
        h('li', { text: '📝 עם הערה מהקובץ: ' + s.notes }),
        h('li', { text: '🏫 ישיבות: ' + s.yeshivot }),
        s.dupFile ? h('li', { text: 'טלפון כפול בתוך הקובץ (ייכנס פעם אחת): ' + s.dupFile }) : null,
        s.dupHave ? h('li', { text: 'כבר קיימים ברשימה (לא ייכנסו שוב): ' + s.dupHave }) : null
      ])));
      el.appendChild(h('p', { class: 'small', text: 'הייבוא נעשה פעם אחת. אחריו כל השינויים נעשים כאן, לא בקובץ.' }));
      el.appendChild(h('div', { class: 'actions' }, [h('button', { class: 'btn block', type: 'button', 'data-sb-import': '1', text: 'ייבוא ' + s.boys + ' בחורים', onclick: function (e) {
        var btn = e.currentTarget;
        U.busy(btn, true, 'מייבא… (עד דקה)');
        U.api('shabushImport', { key: s.key }, 180000).then(function (r) {
          U.busy(btn, false);
          if (!r.ok) { if (r.error === 'auth') { U.lostLogin(); return; } U.toast(errText(r)); return; }
          setData(r); U.closeSheet();
          U.toast('יובאו ' + r.imported.boys + ' בחורים ✓' + (r.imported.skipped ? ' (' + r.imported.skipped + ' כבר היו)' : ''));
          rerender();
        });
      } })]));
    });
  }

  var CSS = [
    '.sb-head .sb-title-row{display:flex;align-items:center;justify-content:space-between;gap:8px}',
    '.sb-warn{color:var(--warn);background:var(--warn-bg);border-radius:10px;padding:8px 12px}',
    '.sb-banner{display:flex;align-items:center;justify-content:space-between;gap:10px;flex-wrap:wrap;background:var(--brand-soft);border-radius:12px;padding:10px 12px;margin:10px 0}',
    '.sb-warnb{background:var(--warn-bg)}.sb-dropb{background:var(--bad-bg)}',
    '.sb-grp{display:flex;gap:6px;margin:10px 0 6px;background:var(--bg);border-radius:14px;padding:4px}',
    '.sb-grpb{flex:1;border:0;border-radius:11px;padding:8px 10px;font-size:15px;cursor:pointer;background:transparent;color:var(--muted);min-height:42px;font-family:inherit}',
    '.sb-grpb.on{background:var(--brand);color:#fff;font-weight:700}.sb-grpb b{font-weight:700}',
    '.sb-cum{background:var(--card);border:1.5px solid var(--line);border-radius:14px;padding:8px 10px;margin:6px 0}',
    '.sb-cum-h{margin:0 2px 6px}',
    '.sb-cum-row{display:grid;grid-template-columns:repeat(auto-fit,minmax(64px,1fr));gap:6px}',
    '.sb-cum-t{display:flex;flex-direction:column;align-items:center;gap:1px;border:1.5px solid transparent;border-radius:11px;padding:6px 4px;background:var(--bg);color:var(--text);font-family:inherit;cursor:pointer}',
    '.sb-cum-t b{font-size:22px;line-height:1.1}.sb-cum-t span{font-size:13px;color:var(--muted);text-align:center}',
    '.sb-cum-t.on{border-color:var(--brand);background:var(--brand-soft)}.sb-cum-all{cursor:default}',
    '.sb-tag{background:var(--bg);border-radius:999px;padding:1px 8px;font-size:12px;color:var(--muted)}',
    '.sb-lone{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;margin-bottom:6px}',
    '.sb-lrows{display:flex;flex-direction:column;gap:6px}',
    '.sb-lrow{display:grid;grid-template-columns:1.6em 1fr 8.6em 2.2em;gap:6px;align-items:center}',
    '.sb-lrows.more .sb-lrow{border-bottom:1px solid var(--line);padding-bottom:8px}',
    '.sb-lmore2{display:none;grid-column:2 / 4;grid-template-columns:1.2fr 1fr 1fr;gap:6px}.sb-lrows.more .sb-lmore2{display:grid}',
    '.sb-lmore2 input{font-size:14px !important;padding:7px 8px !important;min-height:38px}',
    '.sb-lyw{position:relative;min-width:0}.sb-lyh{display:block;font-size:12px;line-height:1.2;margin-top:2px;color:var(--muted)}.sb-lyh.ok{color:#1b5e20}.sb-lyh.new{color:var(--warn)}',
    '.sb-linfo{grid-column:2 / 4;font-size:14px;color:#1b5e20;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.sb-linfo.hidden{display:none}.sb-linfo .opt{font-size:13px;min-height:32px;padding:3px 10px}',
    '.sb-lrow.exists:not(.forced) input{opacity:.55}',
    'input.sb-lchk{border-color:var(--warn) !important;background:var(--warn-bg) !important}',
    '.sb-lhead{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap}.sb-lhead .sb-h3{margin-bottom:6px}.sb-lhead .opt{font-size:13px;min-height:34px;padding:4px 10px}',
    '.sb-lmh{margin:0 0 6px}',
    '.sb-lx{border:0;background:transparent;color:var(--muted);font-size:18px;cursor:pointer;min-height:40px;padding:0}',
    '.sb-lph input{background:#fffbea}',
    '.sb-lshot{position:sticky;top:0;z-index:3;background:var(--card);margin:4px 0 10px;padding:6px 0;border-bottom:1.5px solid var(--line)}',
    '.sb-lshot-bar{display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:4px}.sb-lshot-bar .small{flex:1}.sb-lshot-bar .opt{font-size:13px;min-height:32px;padding:3px 10px}',
    '.sb-lpan{max-height:30vh;overflow:auto;border-radius:10px;border:1.5px solid var(--line);-webkit-overflow-scrolling:touch}',
    '.sb-lpan img{display:block;width:100%;cursor:zoom-in}.sb-lpan img.zoom{width:260%;max-width:none;cursor:zoom-out}',
    '.sb-lshot.folded .sb-lpan,.sb-lshot.folded .sb-lraw{display:none}',
    '.sb-lraw{margin-top:4px}.sb-lraw .small{white-space:pre-wrap;background:var(--bg);border-radius:10px;padding:6px 10px;margin-top:4px}',
    '.sb-lrow input{min-width:0;width:100%;box-sizing:border-box}',
    '.sb-lnum{color:var(--muted);font-size:14px;text-align:center}',
    '.sb-lrow.bad input{border-color:var(--bad)}',
    '.sb-lerr{grid-column:2 / 4;color:var(--bad);font-size:14px;display:flex;align-items:center;gap:6px;flex-wrap:wrap}.sb-lerr.hidden{display:none}',
    '.sb-lerr .opt{font-size:13px;min-height:32px;padding:3px 10px}',
    '.sb-lpaste{margin-top:6px}',
    '.sb-stages{display:flex;flex-wrap:wrap;gap:6px;margin:10px 0}',
    '.sb-stc{border:1.5px solid transparent;border-radius:999px;padding:5px 11px;font-size:14px;cursor:pointer;min-height:36px}',
    '.sb-stc.on{border-color:var(--text);font-weight:700}',
    '.sb-fwrap{margin:6px 0}.sb-fhead{margin-bottom:6px}.sb-fhead .opt{font-size:14px;min-height:38px;padding:5px 11px}',
    '.sb-filters{display:grid;grid-template-columns:1fr 1fr;gap:6px;margin-bottom:6px}',
    '.sb-sel{width:100%;font-size:15px;padding:8px;border:1.5px solid var(--line);border-radius:10px;background:var(--card);color:var(--text);min-height:42px}',
    '.sb-togs .opt,.sb-selbar .opt{font-size:14px;min-height:38px;padding:5px 11px}',
    '.sb-selbar{margin:8px 0}',
    '.sb-list{display:flex;flex-direction:column;gap:8px;margin-top:8px}',
    '.sb-count{margin:2px 4px}',
    '.sb-group{font-weight:700;color:var(--brand);margin:10px 4px 0}',
    '.sb-row .sb-name{font-weight:700;font-size:17px}',
    '.sb-cb{flex:none;font-size:26px;line-height:1;color:var(--muted)}.sb-cb.on{color:var(--brand)}.sb-cb.off{opacity:.35}',
    '.sb-st{display:inline-block;border-radius:999px;padding:1px 9px;font-size:13px;font-weight:700}',
    '.sb-s-collected{background:#eceff1;color:#455a64}.sb-s-messaged{background:#e3f2fd;color:#1565c0}.sb-s-contact{background:#e0f7fa;color:#00838f}',
    '.sb-s-talked{background:#fff3e0;color:#e65100}.sb-s-scheduled{background:#e8f5e9;color:#2e7d32}.sb-s-visited{background:#c8e6c9;color:#1b5e20}',
    '.sb-s-accepted{background:#e0f2f1;color:#00695c}.sb-s-rejected{background:#ffebee;color:#c62828}.sb-s-incomplete{background:#fffde7;color:#8d6e00}',
    '.sb-s-letter{background:#f3e5f5;color:#6a1b9a}.sb-s-registered{background:#1e7d3a;color:#fff}.sb-s-started{background:#b8860b;color:#fff}',
    '.sb-drop{background:var(--bad-bg);color:var(--bad)}',
    '.sb-warnc{color:var(--warn);font-weight:700}.sb-na{color:var(--bad);font-weight:700}',
    '.sb-info{margin:4px 0 8px}.sb-phone{font-size:20px;font-weight:700;margin:6px 0;text-align:right;direction:ltr;unicode-bidi:plaintext}',
    '.sb-contact .btn{flex:1}',
    '.sb-h3{font-size:16px;margin:18px 0 6px;color:var(--muted)}',
    '.sb-stage-pick .opt{font-size:14px;min-height:38px;padding:5px 11px}',
    '.sb-visit{display:flex;align-items:center;justify-content:space-between;gap:8px;flex-wrap:wrap;background:#e8f5e9;border-radius:12px;padding:10px 12px;margin-top:10px}',
    '.sb-photo{display:flex;flex-direction:column;align-items:flex-start;gap:8px}.sb-photo img{max-width:100%;max-height:260px;border-radius:12px}',
    '.sb-log{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:8px}',
    '.sb-log li{display:flex;gap:10px;align-items:flex-start;background:var(--bg);border-radius:10px;padding:8px 10px}',
    '.sb-lic{flex:none;width:22px;text-align:center}',
    '.sb-user{border-bottom:1px solid var(--line);padding:2px 0 6px}.sb-only-row{margin-inline-start:30px;font-size:14px}.sb-only-row.off{opacity:.45}',
    '.sb-ta{width:100%;box-sizing:border-box;font-size:16px;padding:10px;border:1.5px solid var(--line);border-radius:12px;font-family:inherit}',
    '.sb-date{font-size:16px;padding:8px;border:1.5px solid var(--line);border-radius:10px}',
    '.sb-tpls{display:flex;flex-direction:column;gap:8px}',
    '.sb-tpl{display:block;text-align:start;background:var(--card);border:1.5px solid var(--line);border-radius:12px;padding:10px 12px;color:var(--text);text-decoration:none;cursor:pointer;font-size:16px;width:100%;box-sizing:border-box}',
    '.sb-tpl .small{margin-top:4px;white-space:pre-wrap}',
    '.sb-run-name{font-size:22px;font-weight:700;margin-top:6px}',
    '.sb-run-text{white-space:pre-wrap;background:var(--bg);border-radius:12px;padding:10px 12px;margin:10px 0}',
    '.sb-seed{margin:6px 0;padding-inline-start:20px;line-height:1.7}',
    '.sb-del{margin-top:26px}'
  ].join('\n');

  window.SHABUSH = { setup: setup, clear: clear, view: view, add: add, load: load, _B: B };
})();
