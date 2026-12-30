// Turns "Kevin finished Tuesday 9:00" into a person, a day and a time. No page code, so it can be tested on its own.
const Talk = (() => {
  const L = typeof Logic !== 'undefined' ? Logic : require('./logic.js');
  const N = {one:1,two:2,three:3,four:4,five:5,six:6,seven:7,eight:8,nine:9,ten:10,eleven:11,twelve:12,fifteen:15,twenty:20,thirty:30,forty:40,fifty:50};
  const W = {sun:0,sunday:0,mon:1,monday:1,tue:2,tues:2,tuesday:2,wed:3,wednesday:3,thu:4,thur:4,thurs:4,thursday:4,fri:5,friday:5,sat:6,saturday:6};
  const plain = s => String(s).toLowerCase().normalize('NFD').replace(/[\u0300-\u036f]/g, '');
  function words(text) {
    return plain(text).replace(/\b([ap])\s*\.?\s*m\b\.?/g, ' $1m ').replace(/(\d)([ap]m)\b/g, '$1 $2').replace(/(\d)\.(\d\d)\b/g, '$1:$2').replace(/['’]s\b/g, '').replace(/['’]/g, '')
      .replace(/[^a-z0-9: ]+/g, ' ').split(/\s+/).filter(Boolean);
  }
  function near(a, b) { if (a === b) return true; if (Math.min(a.length, b.length) < 4 || a[0] !== b[0] || Math.abs(a.length - b.length) > 1 || a in W || a in N) return false;
    let i = 0; while (i < a.length && a[i] === b[i]) i++; return a.slice(i+1) === b.slice(i+1) || a.slice(i) === b.slice(i+1) || a.slice(i+1) === b.slice(i); }

  // Who is named at position i? Full names beat first names, exact beats nearly right.
  function who(t, i, people) {
    let best = [], len = 0, rank = 0;
    for (const p of people) { const full = words(p.name);
      for (const [n, base] of [[full, full.length > 1 ? 4 : 2], [full.slice(0, 1), 2]]) { if (!n.length) continue;
        const exact = n.every((w, k) => t[i+k] === w), close = exact || n.every((w, k) => t[i+k] && near(t[i+k], w)); if (!close) continue;
        const r = base + (exact ? 1 : 0); if (r > rank) { best = [p.id]; rank = r; len = n.length; } else if (r === rank && !best.includes(p.id)) best.push(p.id); } }
    return best.length ? {ids: best, len} : null;
  }
  // A clock time at position i: {h, m, mer, len}
  function time(t, i) {
    const mer = j => t[j] === 'am' || t[j] === 'pm' ? t[j] : t[j] === 'in' && t[j+1] === 'the' && t[j+2] === 'morning' ? 'am' : /^(at)$/.test(t[j]) && t[j+1] === 'night' ? 'pm' : '';
    const done = (h, m, j) => { if (h > 23 || m > 59) return null; const x = h > 12 || h === 0 ? '' : mer(j), used = x ? (t[j] === 'in' ? 3 : t[j] === 'at' ? 2 : 1) : /^(am|pm|oclock)$/.test(t[j]) ? 1 : 0; return {h, m, mer: x, len: j + used - i}; };
    const hour = w => /^\d{1,2}$/.test(w || '') ? +w : N[w] <= 12 ? N[w] : null;
    if (t[i] === 'midnight') return {h: 0, m: 0, mer: 'am', len: 1}; if (t[i] === 'noon') return {h: 12, m: 0, mer: 'pm', len: 1};
    if (/^(half|quarter)$/.test(t[i]) && /^(past|to|after|till)$/.test(t[i+1])) { const h = hour(t[i+2]); if (h === null || h < 1 || h > 12) return null; const to = /^t/.test(t[i+1]); if (to && t[i] === 'half') return null; return done(to ? (h === 1 ? 12 : h - 1) : h, t[i] === 'half' ? 30 : to ? 45 : 15, i + 3); }
    const c = /^(\d{1,2}):(\d\d)$/.exec(t[i] || ''); if (c) return done(+c[1], +c[2], i + 1);
    if (/^\d{3,4}$/.test(t[i] || '')) return done(+t[i].slice(0, -2), +t[i].slice(-2), i + 1);
    const h = hour(t[i]); if (h === null || h > 23) return null;
    let j = i + 1, m = 0; if (/^[0-5]\d$/.test(t[j] || '')) { m = +t[j]; j++; } else if (N[t[j]] >= 10 && N[t[j]] !== 11 && N[t[j]] !== 12) { m = N[t[j]]; j++; if (m >= 20 && N[t[j]] < 10) { m += N[t[j]]; j++; } }
    if (t[j] === 'oclock') { j++; } return done(h, m, j);
  }

  // Returns [{ids, day:{w}|{back}|{dom}|null, end, start, brk, absent}]
  function parse(text, people) {
    const t = words(text), out = []; let cur = null, wait = null;
    const lead = {day: null}; let i = 0;
    const fresh = ids => ({ids, day: null, end: null, start: null, brk: null, absent: false});
    while (i < t.length) {
      const p = who(t, i, people);
      if (p) { cur = fresh(p.ids); if (lead.day) { cur.day = lead.day; lead.day = null; } out.push(cur); wait = null; i += p.len; continue; }
      const day = t[i] in W ? {w: W[t[i]]} : t[i] === 'today' || t[i] === 'tonight' ? {back: 0} : t[i] === 'yesterday' ? {back: 1} : t[i] === 'last' && t[i+1] === 'night' ? {back: 1} : /^\d{1,2}(st|nd|rd|th)$/.test(t[i]) ? {dom: parseInt(t[i])} : null;
      if (day) { const into = cur || lead; into.day = {...into.day, ...day}; i += t[i] === 'last' ? 2 : 1; continue; }
      if (/^(started|start|starting|from|arrived|came)$/.test(t[i])) { wait = 'start'; i++; continue; }
      if (/^(finished|finish|ended|end|left|done|out|until|till|off)$/.test(t[i])) { wait = 'end'; i++; continue; }
      const rest = t.slice(i, i + 4).join(' ');
      if (cur && /^(didnt|did not) (work|come|show)|^(called in|called sick|no show|sick|absent)/.test(rest)) { cur.absent = true; i += /^did not/.test(rest) ? 3 : /^(sick|absent)/.test(rest) ? 1 : 2; continue; }
      if (cur && /^no break/.test(rest)) { cur.brk = 0; i += 2; continue; }
      const b = /^(\w+) (?:minute|minutes|min|mins) break/.exec(rest); if (cur && b && (/^\d+$/.test(b[1]) || N[b[1]])) { cur.brk = N[b[1]] || +b[1]; i += 3; continue; }
      const x = cur && time(t, i);
      if (x) { const {len, ...v} = x; if (wait === 'start') { cur.start = v; wait = 'end'; } else if (cur.end && !cur.start && t[i-1] === 'to') { cur.start = cur.end; cur.end = v; } else if (cur.end) cur.unclear = true; else cur.end = v; i += len; continue; }
      i++;
    }
    // "Kevin and Ava finished Tuesday at 9": Kevin takes what follows Ava. "Tuesday Kevin 9, Ava 10": Ava takes the day before.
    for (let k = out.length - 2; k >= 0; k--) { const a = out[k], b = out[k+1]; if (!a.end && !a.absent && !a.start) { a.end = b.end; a.start = b.start; a.absent = b.absent; if (a.brk === null) a.brk = b.brk; if (!a.day) a.day = b.day; } }
    for (let k = 1; k < out.length; k++) if (!out[k].day) out[k].day = out[k-1].day;
    return out;
  }

  // The most recent matching day that isn't in the future, starting from the week on screen.
  function dateOf(day, from, today) {
    if (!day) return today; if (day.back !== undefined) return L.add(today, -day.back);
    if (day.dom) { for (let k = 0; k < 31; k++) { const d = L.add(today, -k); if (+d.slice(8) === day.dom) return day.w === undefined || L.wday(d) === day.w ? d : ''; } return ''; }
    const end = L.add(from, 6) < today ? L.add(from, 6) : today; return L.add(end, -((L.wday(end) - day.w + 7) % 7));
  }
  // "9:00" with no am or pm: whichever is closer to the planned time.
  function clock(x, near) {
    const f = m => String(Math.floor(m / 60)).padStart(2, '0') + ':' + String(m % 60).padStart(2, '0');
    if (x.mer) return f((x.h % 12 + (x.mer === 'pm' ? 12 : 0)) * 60 + x.m); if (x.h > 12 || x.h === 0) return f(x.h * 60 + x.m);
    const a = x.h % 12 * 60 + x.m, far = m => { const d = Math.abs(m - L.mins(near)); return Math.min(d, 1440 - d); }; return f(far(a) < far(a + 720) ? a : a + 720);
  }
  return {parse, dateOf, clock, words};
})();
if (typeof module !== 'undefined') module.exports = Talk;
