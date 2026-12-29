/* דף צבע – בניין הישיבה. נפתח מתוך לשונית התחזוקה (עובד בלי אפליקציה) בכפתור "🎨 צבע".
 * רק המנהל והאחראי על עובד התחזוקה. החדרים = רשימת המקומות של הניקיון (בניין הישיבה) + חדרים שנוספו כאן.
 * חדר: 🎨 צריך צבע → ➡️ אצל העובד (משימה לכל חדר) → ✅ נצבע (אוטומטית כשהמשימה בוצעה, או ידנית עם תאריך).
 * נטען לפני app.js; app.js מפעיל אותו עם הכלים שלו (PAINT.setup). כל טקסט בעברית, מימין לשמאל. */
(function () {
  'use strict';

  var U = null, h = null;
  var P = { data: null, loading: false, loadP: null, err: '', net: 'ok', lastLoad: 0, seenVer: '', f: 'all', sel: {} };
  var ERR = {
    already_open: 'כבר מסומן שהחדר הזה צריך צבע.',
    is_sent: 'החדר כבר הועבר לעובד. "בוצע" מסמנים במשימה שלו.',
    nothing_to_send: 'אין חדרים להעברה (אולי כבר הועברו). הרשימה עודכנה.',
    bad_worker: 'אין לכם הרשאה להעביר משימות לעובד הזה.',
    bad_date: 'התאריך לא תקין (אי אפשר לבחור תאריך עתידי).',
    bad_time: 'הזמן שנבחר להתראה לא תקין.',
    dup_room: 'כבר יש חדר בשם הזה באותה קומה.',
    room_open: 'לחדר הזה יש צורך פתוח בצבע. קודם מסיימים או מבטלים אותו.',
    no_name: 'צריך לכתוב שם לחדר.',
    not_found: 'הפריט לא נמצא (אולי השתנה בינתיים). הרשימה עודכנה.',
    forbidden: 'אין לכם הרשאה לדף הצבע.'
  };
  function errText(r) { return ERR[r && r.error] || U.errText(r); }

  // ================================================================ הפעלה
  function setup(ui) {
    U = ui; h = ui.h;
    P.data = U.sget('ptData', null);
    var st = document.createElement('style');
    st.textContent = CSS;
    document.head.appendChild(st);
  }
  function clear() { P.data = null; P.sel = {}; P.f = 'all'; P.err = ''; P.seenVer = ''; U.sdel('ptData'); }
  function rerender() { if (U.S.token && U.S.me) U.render(); }

  function D() { return P.data || { rooms: [], marks: [], workers: [], names: {} }; }
  function setData(r) {
    var d = {};
    ['today', 'building', 'rooms', 'marks', 'workers', 'names'].forEach(function (k) { if (r[k] !== undefined) d[k] = r[k]; });
    var same = JSON.stringify(d) === JSON.stringify(P.data);
    P.data = d;
    U.sset('ptData', d);
    var ok = {};
    d.marks.forEach(function (m) { if (m.st === 'need') ok[m.id] = 1; });
    Object.keys(P.sel).forEach(function (k) { if (!ok[k]) delete P.sel[k]; }); // מה שכבר לא "צריך צבע" יוצא מהבחירה
    return !same;
  }
  function load() {
    if (P.loading) return P.loadP;
    P.loading = true;
    P.loadP = U.api('paintData', {}).then(function (r) {
      P.loading = false;
      P.lastLoad = Date.now();
      var was = P.err + '|' + P.net, changed = false;
      if (r.ok) { P.err = ''; P.net = 'ok'; changed = setData(r); }
      else if (r.error === 'auth') { U.lostLogin(); return; }
      else if (r.error === 'network') P.net = 'off';
      else P.err = r.error;
      if (changed || was !== P.err + '|' + P.net) rerender();
    });
    return P.loadP;
  }
  /** נכנסים לדף: טוענים את המצב העדכני (למשל משימת צבע שסומנה כבוצעה). */
  function enter() { load(); }

  // ================================================================ עזרים
  function name(uid) { return (D().names || {})[uid] || ''; }
  function first(uid) { return U.firstName(name(uid)); }
  function room(id) { return D().rooms.find(function (r) { return r.id === id; }) || null; }
  function dmy(ymd) { return ymd ? Number(ymd.slice(8, 10)) + '.' + Number(ymd.slice(5, 7)) + '.' + ymd.slice(0, 4) : ''; }
  function dm(iso) { if (!iso) return ''; var d = new Date(iso); return d.getDate() + '.' + (d.getMonth() + 1); }
  function openOf(rid) { return D().marks.find(function (m) { return m.room === rid && (m.st === 'need' || m.st === 'sent'); }) || null; }
  function doneOf(rid) {
    return D().marks.filter(function (m) { return m.room === rid && m.st === 'done'; })
      .sort(function (a, b) { return a.doneAt < b.doneAt ? 1 : a.doneAt > b.doneAt ? -1 : 0; });
  }
  function floors() { // הקומות לפי הסדר שבו הן מופיעות ברשימה
    var out = [], seen = {};
    D().rooms.forEach(function (r) { if (!seen[r.f]) { seen[r.f] = 1; out.push(r.f); } });
    return out;
  }
  function needs() { return D().marks.filter(function (m) { return m.st === 'need'; }); }
  function sents() { return D().marks.filter(function (m) { return m.st === 'sent'; }); }
  function field(label, input) { return h('div', { class: 'field' }, [h('span', { class: 'lbl', text: label }), input]); }

  function save(req, btn, okMsg, after) {
    U.busy(btn, true, 'שומר…');
    return U.api('paintSave', req).then(function (r) {
      U.busy(btn, false);
      if (!r.ok) {
        if (r.error === 'auth') { U.lostLogin(); return; }
        U.toast(errText(r));
        if (r.error === 'not_found' || r.error === 'nothing_to_send' || r.error === 'already_open' || r.error === 'is_sent') { U.closeSheet(); load(); }
        return;
      }
      setData(r);
      if (req.kind !== 'del') U.closeSheet(); // מחיקה מההיסטוריה: נשארים בחלון החדר (הוא מתעדכן)
      U.toast(okMsg || 'נשמר ✓');
      rerender();
      if (after) after(r);
    });
  }

  // ================================================================ המסך
  /** uid = עובד התחזוקה של הלשונית (אליו מועברות המשימות). */
  function view(el, uid) {
    var ver = U.S.data && U.S.data.ver;
    if (!P.loading && (!P.lastLoad || ver !== P.seenVer)) { P.seenVer = ver; load(); } // משימה השתנתה (למשל בוצעה): טוענים שוב
    var wn = U.firstName(U.uname(uid));
    var d = D(), N = needs(), S = sents();
    el.appendChild(h('div', { class: 'worker-head pt-head' }, [
      h('div', { class: 'wh-title', text: '🎨 צבע – בניין ה' + (d.building || 'ישיבה') }),
      h('div', { class: 'small', text: 'מסמנים חדר שצריך צבע, מעבירים ל' + wn + ', וכשהמשימה שלו מסומנת "בוצע" – החדר נרשם כנצבע.' })
    ]));
    if (!P.data) {
      el.appendChild(h('div', { class: 'empty', text: P.err ? errText({ error: P.err }) : P.net === 'off' ? 'אין חיבור. נסו שוב כשיש רשת.' : 'טוען…' }));
      return;
    }
    if (P.err) el.appendChild(h('p', { class: 'pt-warn', text: '⚠ ' + errText({ error: P.err }) }));
    else if (P.net === 'off') el.appendChild(h('p', { class: 'pt-warn', text: 'אין חיבור – מוצג המצב האחרון שנטען.' }));

    var opts = [['all', 'הכל'], ['need', '🎨 צריך צבע' + (N.length ? ' (' + N.length + ')' : '')], ['sent', '➡️ אצל ' + wn + (S.length ? ' (' + S.length + ')' : '')], ['done', '✅ נצבעו']];
    el.appendChild(h('div', { class: 'chips pt-filter' }, opts.map(function (o) {
      return h('button', { class: 'opt' + (P.f === o[0] ? ' on' : ''), type: 'button', 'data-pf': o[0], text: o[1], onclick: function () { P.f = o[0]; rerender(); } });
    })));

    if (P.f === 'done') { viewDone(el); return; }
    if (P.f === 'need') { viewNeed(el, uid, wn, N); return; }
    if (N.length && P.f === 'all') {
      el.appendChild(h('div', { class: 'pt-banner' }, [
        h('span', { text: '🎨 ' + (N.length === 1 ? 'חדר אחד צריך' : N.length + ' חדרים צריכים') + ' צבע ועוד לא הועבר' + (N.length === 1 ? '' : 'ו') + ' ל' + wn + '.' }),
        h('button', { class: 'btn small-btn', type: 'button', 'data-go-need': '1', text: 'להעברה ←', onclick: function () { P.f = 'need'; rerender(); window.scrollTo(0, 0); } })
      ]));
    }
    var shown = 0;
    floors().forEach(function (f) {
      var list = d.rooms.filter(function (r) {
        if (r.f !== f) return false;
        if (P.f === 'sent') { var o = openOf(r.id); return !!o && o.st === 'sent'; }
        return !r.gone;
      });
      if (!list.length) return;
      el.appendChild(h('div', { class: 'sec pt-floor' }, [h('span', { text: f || 'בלי קומה' })]));
      el.appendChild(h('div', { class: 'people pt-rooms' }, list.map(function (r) { shown++; return roomRow(r, wn); })));
    });
    if (!shown) el.appendChild(h('div', { class: 'empty', text: P.f === 'sent' ? 'אין כרגע חדרים אצל ' + wn + '.' : 'אין חדרים ברשימה.' }));
    if (P.f === 'all') {
      el.appendChild(h('div', { class: 'actions' }, h('button', { class: 'btn secondary', type: 'button', 'data-add-room': '1', text: '+ חדר שלא ברשימה', onclick: function () { U.openSheet(roomEditSheet(null)); } })));
      el.appendChild(h('p', { class: 'small pt-hint', text: 'הרשימה לקוחה מהמקומות של הניקיון (בניין הישיבה). חדר שנוסף כאן לא משנה את הניקיון.' }));
    }
  }

  function stateOf(r) {
    var o = openOf(r.id);
    if (o && o.st === 'need') return { cls: 'need', text: '🎨 צריך צבע', sub: o.note };
    if (o && o.st === 'sent') return { cls: 'sent', text: '➡️ אצל ' + first(o.to) + ' מ-' + dm(o.sentAt), sub: o.note };
    var last = doneOf(r.id)[0];
    return last ? { cls: 'ok', text: 'נצבע ' + dmy(last.doneAt), sub: '' } : { cls: 'none', text: 'אין מידע', sub: '' };
  }
  function roomRow(r, wn) {
    var s = stateOf(r);
    return h('button', { class: 'person pt-room', type: 'button', 'data-room': r.id, onclick: function () { U.openSheet(roomSheet(r.id, wn)); } }, [
      h('span', { class: 'grow' }, [
        h('span', { class: 'pname', text: r.n + (r.gone ? ' (הוסר)' : '') }),
        s.sub ? h('span', { class: 'pt-sub', text: s.sub }) : null
      ]),
      h('span', { class: 'pt-st ' + s.cls, text: s.text })
    ]);
  }

  /** "צריך צבע": בוחרים חדרים ומעבירים לעובד. */
  function viewNeed(el, uid, wn, N) {
    if (!N.length) {
      el.appendChild(h('div', { class: 'empty', text: 'אין חדרים שמחכים להעברה. כדי לסמן חדר: "הכל" ← לוחצים על החדר ← "🎨 צריך צבע".' }));
      return;
    }
    var all = N.every(function (m) { return P.sel[m.id]; });
    var k = N.filter(function (m) { return P.sel[m.id]; }).length;
    el.appendChild(h('div', { class: 'pt-sendbar' }, [
      h('button', { class: 'btn secondary small-btn', type: 'button', 'data-sel-all': '1', text: all ? 'ביטול הבחירה' : 'בחירת הכל', onclick: function () {
        P.sel = {};
        if (!all) N.forEach(function (m) { P.sel[m.id] = true; });
        rerender();
      } }),
      h('button', { class: 'btn small-btn', type: 'button', 'data-send': '1', disabled: k ? null : 'disabled', text: '➡️ העברה ל' + wn + (k ? ' (' + k + ')' : ''), onclick: function () {
        var ids = N.filter(function (m) { return P.sel[m.id]; }).map(function (m) { return m.id; });
        if (ids.length) U.openSheet(sendSheet(ids, uid));
      } })
    ]));
    floors().forEach(function (f) {
      var list = N.filter(function (m) { var r = room(m.room); return r && r.f === f; });
      if (!list.length) return;
      el.appendChild(h('div', { class: 'sec pt-floor' }, [h('span', { text: f || 'בלי קומה' })]));
      el.appendChild(h('div', { class: 'people' }, list.map(function (m) {
        var r = room(m.room), cb = h('input', { type: 'checkbox', 'data-pick': m.id, 'aria-label': 'בחירת ' + r.n });
        cb.checked = !!P.sel[m.id];
        cb.addEventListener('change', function () { if (cb.checked) P.sel[m.id] = true; else delete P.sel[m.id]; rerender(); });
        return h('div', { class: 'person pt-pick' }, [
          h('label', { class: 'check-row grow' }, [cb, h('span', { class: 'grow' }, [h('span', { class: 'pname', text: r.n }), m.note ? h('span', { class: 'pt-sub', text: m.note }) : null])]),
          h('button', { class: 'small-x', type: 'button', 'aria-label': 'פרטים', text: '⋯', onclick: function () { U.openSheet(roomSheet(r.id, wn)); } })
        ]);
      })));
    });
  }

  /** "נצבעו": כל הצביעות, מהחדשה לישנה. */
  function viewDone(el) {
    var list = D().marks.filter(function (m) { return m.st === 'done'; })
      .sort(function (a, b) { return a.doneAt < b.doneAt ? 1 : a.doneAt > b.doneAt ? -1 : 0; });
    if (!list.length) { el.appendChild(h('div', { class: 'empty', text: 'עוד לא נרשמו צביעות. אפשר לרשום גם צביעה ישנה: לוחצים על החדר ← "✅ נצבע".' })); return; }
    var wn = '';
    el.appendChild(h('div', { class: 'people pt-done' }, list.map(function (m) {
      var r = room(m.room) || { n: '?', f: '' };
      return h('button', { class: 'person pt-room', type: 'button', 'data-room': m.room, onclick: function () { U.openSheet(roomSheet(m.room, wn)); } }, [
        h('span', { class: 'grow' }, [
          h('span', { class: 'pname', text: r.n + (r.gone ? ' (הוסר)' : '') }),
          h('span', { class: 'pt-sub', text: [r.f, m.note].filter(function (x) { return x; }).join(' · ') })
        ]),
        h('span', { class: 'pt-st ok', text: dmy(m.doneAt) })
      ]);
    })));
  }

  // ================================================================ חלונות
  function roomSheet(rid, wn) {
    return U.live(function (el) { // חלון נתונים: מתעדכן אחרי כל שינוי
      var r = room(rid);
      if (!r) { U.sheetHead(el, 'החדר לא נמצא'); return; }
      U.sheetHead(el, r.n);
      if (r.f) el.appendChild(h('p', { class: 'small', text: 'קומה: ' + r.f }));
      var o = openOf(rid), tabUid = (U.S.tab || '').indexOf('w:') === 0 ? U.S.tab.slice(2) : '';
      var box = h('div', { class: 'box pt-now' });
      if (!o) {
        box.appendChild(h('h3', { text: 'עכשיו' }));
        box.appendChild(h('p', { text: 'לא מסומן שצריך צבע.' }));
        if (!r.gone) box.appendChild(h('div', { class: 'actions' }, [
          h('button', { class: 'btn', type: 'button', 'data-need': '1', text: '🎨 צריך צבע', onclick: function () { U.openSheet(needSheet(rid, null)); } }),
          h('button', { class: 'btn secondary', type: 'button', 'data-hand': '1', text: '✅ נצבע (רישום)', onclick: function () { U.openSheet(doneSheet(rid, null)); } })
        ]));
      } else if (o.st === 'need') {
        box.appendChild(h('h3', { text: '🎨 צריך צבע' }));
        if (o.note) box.appendChild(h('p', { text: o.note }));
        box.appendChild(h('p', { class: 'small', text: 'סומן ' + (o.needAt ? 'ב-' + dm(o.needAt) + ' ' : '') + (o.needBy ? 'ע״י ' + name(o.needBy) : '') }));
        var acts = [];
        if (tabUid) acts.push(h('button', { class: 'btn', type: 'button', 'data-send-one': '1', text: '➡️ העברה ל' + U.firstName(U.uname(tabUid)), onclick: function () { U.openSheet(sendSheet([o.id], tabUid)); } }));
        acts.push(h('button', { class: 'btn secondary', type: 'button', 'data-edit-note': '1', text: '✎ עריכת ההערה', onclick: function () { U.openSheet(needSheet(rid, o)); } }));
        acts.push(h('button', { class: 'btn secondary', type: 'button', 'data-hand': '1', text: '✅ נצבע (בלי משימה)', onclick: function () { U.openSheet(doneSheet(rid, o)); } }));
        acts.push(h('button', { class: 'btn danger', type: 'button', 'data-cancel': '1', text: '✗ כבר לא צריך', onclick: function (e) {
          if (!window.confirm('לבטל את הסימון "צריך צבע" של ' + r.n + '?')) return;
          save({ kind: 'cancel', id: o.id }, e.currentTarget, 'הסימון בוטל ✓');
        } }));
        box.appendChild(h('div', { class: 'actions' }, acts));
      } else {
        box.appendChild(h('h3', { text: '➡️ אצל ' + name(o.to) }));
        if (o.note) box.appendChild(h('p', { text: o.note }));
        box.appendChild(h('p', { class: 'small', text: 'הועבר ב-' + dm(o.sentAt) + (o.sentBy ? ' ע״י ' + name(o.sentBy) : '') + '. כשהמשימה תסומן "בוצע", החדר יירשם כנצבע.' }));
        box.appendChild(h('div', { class: 'actions' }, [
          h('button', { class: 'btn secondary', type: 'button', 'data-open-task': o.task, text: '📋 פתיחת המשימה', onclick: function () { U.openTask(o.task); } }),
          h('button', { class: 'btn danger', type: 'button', 'data-cancel': '1', text: '✗ כבר לא צריך', onclick: function (e) {
            if (!window.confirm('לבטל את הצבע של ' + r.n + '?\nגם המשימה אצל ' + first(o.to) + ' תבוטל.')) return;
            save({ kind: 'cancel', id: o.id }, e.currentTarget, 'בוטל, גם המשימה ✓', function () { U.sync(true); });
          } })
        ]));
      }
      el.appendChild(box);

      var hist = doneOf(rid);
      el.appendChild(h('div', { class: 'box pt-hist' }, [h('h3', { text: '🕓 מתי נצבע' })].concat(hist.length ? hist.map(function (m) {
        return h('div', { class: 'pt-hrow' }, [
          h('span', { class: 'grow' }, [
            h('b', { text: dmy(m.doneAt) }),
            m.note ? ' · ' + m.note : '',
            h('span', { class: 'small', text: ' · ' + (m.how === 'task' ? 'משימה של ' + first(m.to) + (m.doneBy ? ', סומן ע״י ' + first(m.doneBy) : '') : 'נרשם ע״י ' + first(m.doneBy)) })
          ]),
          h('button', { class: 'small-x', type: 'button', 'data-del': m.id, 'aria-label': 'מחיקת הצביעה', text: '🗑', onclick: function (e) {
            if (!window.confirm('למחוק את הצביעה מ-' + dmy(m.doneAt) + '?\n(למשל אם נרשמה בטעות)')) return;
            save({ kind: 'del', id: m.id }, e.currentTarget, 'נמחק ✓');
          } })
        ]);
      }) : [h('p', { class: 'small', text: 'אין רישום של צביעה. אפשר לרשום צביעה ישנה ב"✅ נצבע".' })])));

      if (r.own && !r.gone) el.appendChild(h('div', { class: 'actions' }, h('button', { class: 'btn secondary', type: 'button', 'data-edit-room': '1', text: '✎ שם החדר / הסרה', onclick: function () { U.openSheet(roomEditSheet(r)); } })));
    });
  }

  /** סימון "צריך צבע", או עריכת ההערה (m = הצורך הקיים). */
  function needSheet(rid, m) {
    return function (el) {
      var r = room(rid) || { n: '' };
      U.sheetHead(el, (m ? 'עריכת ההערה – ' : '🎨 צריך צבע – ') + r.n);
      var note = h('textarea', { maxlength: '300', placeholder: 'למשל: קיר ליד הלוח, תיקון טיח לפני צבע', 'aria-label': 'מה צריך לצבוע', 'data-keep': 'ptNote' });
      note.value = m ? m.note : '';
      el.appendChild(field('מה צריך לצבוע (לא חובה)', note));
      var go = h('button', { class: 'btn', type: 'button', text: m ? 'שמירה' : 'סימון: צריך צבע' });
      go.addEventListener('click', function () {
        if (m) save({ kind: 'note', id: m.id, note: note.value.trim() }, go);
        else save({ kind: 'need', room: rid, note: note.value.trim() }, go, 'סומן: צריך צבע ✓', function () { U.closeSheet(); });
      });
      el.appendChild(h('div', { class: 'actions' }, go));
      return note;
    };
  }

  /** רישום צביעה ידנית (בלי משימה): צבע ישן, צבעי חיצוני. */
  function doneSheet(rid, m) {
    return function (el) {
      var r = room(rid) || { n: '' };
      var td = U.today();
      U.sheetHead(el, '✅ נצבע – ' + r.n);
      var di = h('input', { type: 'date', max: td, value: td, 'aria-label': 'מתי נצבע', 'data-keep': 'ptDate' });
      el.appendChild(field('מתי נצבע', di));
      var note = h('input', { type: 'text', maxlength: '300', placeholder: 'למשל: צבעי חיצוני, צבע לבן', 'aria-label': 'הערה', 'data-keep': 'ptDoneNote' });
      note.value = m ? m.note : '';
      el.appendChild(field('הערה (לא חובה)', note));
      var go = h('button', { class: 'btn ok', type: 'button', text: 'שמירה' });
      go.addEventListener('click', function () {
        if (!/^\d{4}-\d{2}-\d{2}$/.test(di.value) || di.value > td) { U.toast(ERR.bad_date); return; }
        save({ kind: 'done', room: rid, id: m ? m.id : '', date: di.value, note: note.value.trim() }, go, 'נרשם: נצבע ✓', function () { U.closeSheet(); });
      });
      el.appendChild(h('div', { class: 'actions' }, go));
    };
  }

  /** העברה לעובד: משימה לכל חדר. אם מישהו אחר (האחראי) יקבל התראה – אפשר לדחות אותה. */
  function sendSheet(ids, uid) {
    return function (el) {
      var w = (D().workers || []).find(function (x) { return x.id === uid; }) || { name: U.uname(uid), sup: '' };
      var wn = U.firstName(w.name);
      U.sheetHead(el, '➡️ העברה ל' + wn);
      var list = ids.map(function (id) { return D().marks.find(function (m) { return m.id === id; }); }).filter(function (m) { return m; });
      el.appendChild(h('p', { text: (list.length === 1 ? 'תיווצר משימה אחת' : 'ייווצרו ' + list.length + ' משימות') + ' ברשימה של ' + wn + ':' }));
      el.appendChild(h('ul', { class: 'pt-sendlist' }, list.map(function (m) {
        var r = room(m.room) || { n: '?' };
        return h('li', {}, [h('b', { text: '🎨 צביעה: ' + r.n }), m.note ? ' – ' + m.note : '']);
      })));
      var later = null, mode = 'now';
      var tellSup = w.sup && w.sup !== U.S.me.id; // האחראי מקבל התראה (אם הוא זה שמעביר – אין התראה)
      if (tellSup) {
        var sn = U.firstName(name(w.sup) || U.uname(w.sup));
        var lf = U.laterField('ל' + sn);
        lf.el.classList.add('hidden');
        el.appendChild(field('🔔 התראה ל' + sn, h('div', { class: 'chips' }, [['now', 'עכשיו'], ['later', '🔕 מאוחר יותר']].map(function (o) {
          return h('button', { class: 'opt' + (o[0] === mode ? ' on' : ''), type: 'button', 'data-when': o[0], text: o[1], onclick: function (e) {
            mode = o[0];
            Array.prototype.forEach.call(e.currentTarget.parentNode.children, function (b) { b.classList.toggle('on', b === e.currentTarget); });
            lf.el.classList.toggle('hidden', mode !== 'later');
          } });
        }))));
        el.appendChild(lf.el);
        later = lf;
        el.appendChild(h('p', { class: 'small', text: 'התראה אחת ל' + sn + ' על כל החדרים יחד.' }));
      }
      var go = h('button', { class: 'btn', type: 'button', 'data-send-go': '1', text: '➡️ העברה' });
      go.addEventListener('click', function () {
        var req = { kind: 'send', ids: ids, uid: uid };
        if (later && mode === 'later') { var v = later.value(); if (!v) return; req.later = v; }
        save(req, go, (list.length === 1 ? 'הועבר ל' : list.length + ' חדרים הועברו ל') + wn + ' ✓', function (r) {
          ids.forEach(function (id) { delete P.sel[id]; });
          U.closeSheet(); // גם חלון החדר, אם ההעברה התחילה ממנו
          P.f = 'sent';
          U.sync(true); // המשימות החדשות נכנסות לרשימה של העובד
          rerender();
        });
      });
      el.appendChild(h('div', { class: 'actions' }, go));
    };
  }

  /** חדר שלא ברשימת הניקיון: הוספה, שינוי שם, הסרה. */
  function roomEditSheet(r) {
    return function (el) {
      U.sheetHead(el, r ? 'עריכת חדר' : 'חדר שלא ברשימה');
      var nm = h('input', { type: 'text', maxlength: '60', placeholder: 'למשל: חדר פנימייה 3', 'aria-label': 'שם החדר', 'data-keep': 'ptRoomName' });
      nm.value = r ? r.n : '';
      el.appendChild(field('שם החדר', nm));
      var fs = h('select', { 'aria-label': 'קומה' });
      floors().forEach(function (f) { fs.appendChild(h('option', { value: f, text: f || 'בלי קומה' })); });
      fs.appendChild(h('option', { value: '__new', text: '+ קומה אחרת…' }));
      fs.value = r ? r.f : (floors()[0] || '__new');
      var nf = h('input', { type: 'text', maxlength: '40', placeholder: 'שם הקומה', class: fs.value === '__new' ? '' : 'hidden', 'aria-label': 'שם הקומה' });
      fs.addEventListener('change', function () { nf.classList.toggle('hidden', fs.value !== '__new'); });
      el.appendChild(field('קומה', h('div', {}, [fs, nf])));
      var go = h('button', { class: 'btn', type: 'button', text: r ? 'שמירה' : 'הוספת החדר' });
      go.addEventListener('click', function () {
        if (!nm.value.trim()) { U.toast(ERR.no_name); nm.focus(); return; }
        save({ kind: 'room', id: r ? r.id : '', name: nm.value.trim(), floor: fs.value === '__new' ? nf.value.trim() : fs.value }, go, r ? 'נשמר ✓' : 'החדר נוסף ✓', function () { if (r) U.closeSheet(); });
      });
      var acts = [go];
      if (r) acts.push(h('button', { class: 'btn danger', type: 'button', text: 'הסרת החדר', onclick: function (e) {
        if (!window.confirm('להסיר את "' + r.n + '" מהרשימה?\nצביעות שנרשמו לו נשמרות.')) return;
        save({ kind: 'room', id: r.id, del: true }, e.currentTarget, 'הוסר ✓', function () { U.closeSheet(); });
      } }));
      el.appendChild(h('div', { class: 'actions' }, acts));
      return r ? null : nm;
    };
  }

  var CSS = [
    '.w-mode { margin: 10px 0 2px; }',
    '.w-mode .opt { flex: 1 1 0; min-width: 0; }',
    '.pt-filter { margin: 10px 0 4px; gap: 5px; flex-wrap: nowrap; overflow-x: auto; }',
    '.pt-filter .opt { flex: 1 1 auto; padding: 6px 7px; font-size: 14px; min-height: 38px; white-space: nowrap; }',
    '.pt-room .pname { font-weight: 700; }',
    '.pt-sub { display: block; font-size: 14px; color: var(--muted); margin-top: 2px; overflow-wrap: anywhere; }',
    '.pt-st { flex: none; font-size: 14px; font-weight: 700; border-radius: 999px; padding: 4px 10px; white-space: nowrap; }',
    '.pt-st.need { background: var(--warn-bg); color: var(--warn); }',
    '.pt-st.sent { background: var(--brand-soft); color: var(--brand); }',
    '.pt-st.ok { background: var(--ok-bg); color: var(--ok); }',
    '.pt-st.none { color: var(--muted); font-weight: 400; }',
    '.pt-banner { display: flex; align-items: center; gap: 10px; background: var(--warn-bg); color: var(--warn); border-radius: 12px; padding: 10px 12px; margin: 10px 0; font-weight: 700; }',
    '.pt-banner span { flex: 1; }',
    '.pt-banner .btn { flex: none; }',
    '.pt-sendbar { display: flex; gap: 8px; margin: 10px 0; position: sticky; top: 0; z-index: 2; background: var(--bg); padding: 6px 0; }',
    '.pt-sendbar .btn { flex: 1 1 0; }',
    '.pt-pick { cursor: default; padding: 6px 10px; }',
    '.pt-pick .check-row { flex: 1; min-width: 0; }',
    '.pt-pick .check-row input { width: 24px; height: 24px; }',
    '.pt-hrow { display: flex; align-items: center; gap: 8px; padding: 6px 0; border-top: 1px solid var(--line); }',
    '.pt-hrow:first-of-type { border-top: 0; }',
    '.pt-hrow .grow { flex: 1; min-width: 0; }',
    '.pt-sendlist { margin: 6px 0 4px; padding-inline-start: 22px; }',
    '.pt-sendlist li { margin: 4px 0; }',
    '.pt-warn { color: var(--warn); font-weight: 700; margin: 8px 4px; }',
    '.pt-hint { margin: 8px 4px 24px; }'
  ].join('\n');

  window.PAINT = { setup: setup, view: view, enter: enter, clear: clear, load: load, _P: P };
})();
