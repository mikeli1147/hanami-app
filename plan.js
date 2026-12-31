// Auto-fill: decides who works when. No page code, so it can be tested on its own.
const Plan = (() => {
  const L = typeof Logic !== 'undefined' ? Logic : require('./logic.js');
  const DAY = {sun:0,mon:1,tue:2,wed:3,thu:4,fri:5,sat:6};
  const tier = p => p.tier === 'flex' ? 'flex' : 'core';
  const usual = p => p.want ?? (tier(p) === 'core' ? 4 : 2);
  const answer = (p, week) => p.av?.[week];
  const want = (p, week) => answer(p, week)?.want ?? usual(p);
  const away = (p, d) => (p.off || []).some(o => d >= o.from && d <= o.to);
  const can = (p, d, week) => !away(p, d) && (answer(p, week) ? answer(p, week).can.includes(d) : !(p.cant || []).includes(L.wday(d)));

  // Best assignment for the slots: fills the most places first, busy days before others,
  // then the full-time/part-time mix, then an even spread. (Minimum-cost flow.)
  function solve(slots, people, caps, open, value) {
    const N = 2 + slots.length + people.length * 8, g = Array.from({length: N}, () => []), S = 0, T = 1;
    const link = (a, b, c, w) => { g[a].push({to: b, c, w, r: g[b].length}); g[b].push({to: a, c: 0, w: -w, r: g[a].length - 1}); };
    const P = i => 2 + slots.length + i * 8;
    slots.forEach((s, i) => { link(S, 2 + i, s.n, 0); people.forEach((p, j) => { if (open(p, s)) link(2 + i, P(j) + 1 + s.i, 1, -value(p, s)); }); });
    people.forEach((p, j) => { for (let i = 0; i < 7; i++) link(P(j) + 1 + i, P(j), 1, 0); for (let k = 0; k < caps[j]; k++) link(P(j), T, 1, Math.round(8 * (k + 1) / caps[j])); });
    for (;;) {
      const dist = Array(N).fill(Infinity), via = Array(N), queue = [S], inq = Array(N).fill(false); dist[S] = 0;
      while (queue.length) { const a = queue.shift(); inq[a] = false; g[a].forEach((x, i) => { if (x.c > 0 && dist[a] + x.w < dist[x.to]) { dist[x.to] = dist[a] + x.w; via[x.to] = [a, i]; if (!inq[x.to]) { inq[x.to] = true; queue.push(x.to); } } }); }
      if (!(dist[T] < 0)) break;
      for (let b = T; b !== S;) { const [a, i] = via[b], x = g[a][i]; x.c--; g[b][x.r].c++; b = a; }
    }
    const out = []; let score = 0;
    slots.forEach((s, i) => g[2 + i].forEach(x => { if (x.to > 1 + slots.length && x.c === 0 && x.w < 0) { const p = people[Math.floor((x.to - 2 - slots.length) / 8)]; out.push({p, s}); score += value(p, s); } }));
    return {out, score};
  }

  // needs: {role, busy:[weekday], list:[{id,name,start,end,brk,n:[7 by weekday],f:[7: how many should be part-time]}]}
  // kept: shifts already there that must stay. shifts: everything else, used for rest time and weekend history.
  function build({people, needs, set, week, today, shifts, loc, fits = () => true, like = () => false}) {
    const dates = [0,1,2,3,4,5,6].map(i => L.add(week, i)), end = dates[6];
    const team = people.filter(p => !p.gone && (!needs.role || (p.role || '').trim().toLowerCase() === needs.role.toLowerCase()));
    const ids = new Set(team.map(p => p.id));
    const redo = s => s.auto && !s.state && s.date >= week && s.date <= end && s.date >= today && ids.has(s.staff);
    const old = shifts.filter(redo), kept = shifts.filter(s => !redo(s) && s.state !== 'absent');
    const mine = new Map(team.map(p => [p.id, kept.filter(s => s.staff === p.id)]));
    const wk = p => mine.get(p.id).filter(s => s.date >= week && s.date <= end);
    const at = (d, x) => { const a = L.num(d) * 1440 + L.mins(x.start); return [a, a + L.span(x.start, x.end)]; };
    const slots = [], places = [];
    for (const x of needs.list) dates.forEach((d, i) => {
      const n = x.n[L.wday(d)] || 0, f = Math.min(x.f[L.wday(d)] || 0, n); if (!n) return;
      const [a, b] = at(d, x), have = kept.filter(s => ids.has(s.staff) && s.date === d && (!loc || s.loc === loc)).filter(s => { const [c, e] = L.times(s); return Math.min(b, e) - Math.max(a, c) >= (b - a) / 2; });
      const hf = have.filter(s => tier(people.find(p => p.id === s.staff)) === 'flex').length, past = d < today, left = past ? 0 : Math.max(0, n - have.length);
      const flex = Math.min(left, Math.max(0, f - hf)), place = {x, d, i, n, f, past, have: have.map(s => s.staff), got: []};
      places.push(place);
      for (const [kind, c] of [['core', left - flex], ['flex', flex]]) if (c) slots.push({x, d, i, kind, n: c, place, t: [a, b]});
    });
    const weekend = new Map(team.map(p => [p.id, shifts.filter(s => s.staff === p.id && s.state !== 'absent' && s.date < week && s.date >= L.add(week, -28) && [0, 6].includes(L.wday(s.date))).length]));
    const same = new Set(old.map(s => [s.staff, s.date, s.start].join()));
    const banned = new Set(), key = (p, s) => p.id + '|' + s.d + '|' + s.x.id;
    const restOk = (p, t, d) => mine.get(p.id).every(k => { const [a, b] = L.times(k), gap = Math.max(a - t[1], t[0] - b); return k.date !== d && gap >= set.rest * 60; });
    const open = (p, s) => !banned.has(key(p, s)) && fits(p, s.x) && can(p, s.d, week) && !wk(p).some(k => k.date === s.d) && restOk(p, s.t, s.d);
    const value = (p, s) => 1e6 + (needs.busy.includes(L.wday(s.d)) ? 1e4 : 0) + (tier(p) === s.kind ? 100 : tier(p) === 'core' ? 30 : 0) + (like(p, s.x) ? 200 : 0) + (same.has([p.id, s.d, s.x.start].join()) ? 15 : 0) - ([0, 6].includes(L.wday(s.d)) ? Math.min(6, weekend.get(p.id)) : 0);
    const caps = team.map(p => Math.max(0, want(p, week) - new Set(wk(p).map(s => s.date)).size));
    const limit = p => Math.min(set.ot, p.max || Infinity) * 60;
    let tries = 0;
    // The flow can't see rest time or weekly hours, so when a result breaks one, forbid part of it and solve again.
    function settle() {
      const r = solve(slots, team, caps, open, value); if (++tries > 80) return trim(r);
      for (let j = 0; j < team.length; j++) {
        const p = team[j], m = r.out.filter(o => o.p === p).sort((a, b) => a.s.t[0] - b.s.t[0]);
        for (let i = 1; i < m.length; i++) if (m[i].s.t[0] - m[i-1].s.t[1] < set.rest * 60) {
          let best = null; for (const o of [m[i-1], m[i]]) { const k = key(p, o.s); banned.add(k); const q = settle(); banned.delete(k); if (!best || q.score > best.score) best = q; } return best;
        }
        const total = wk(p).reduce((t, s) => t + L.counts(s), 0) + m.reduce((t, o) => t + L.paid(o.s.x), 0);
        if (m.length && total > limit(p)) { const c = caps[j]; caps[j] = m.length - 1; const q = settle(); caps[j] = c; return q; }
      }
      return r;
    }
    function trim(r) { // too many tangles to search fully: drop whatever breaks a rule, leaving a visible gap
      const out = []; for (const o of [...r.out].sort((a, b) => b.s.t[0] - a.s.t[0] ? value(b.p, b.s) - value(a.p, a.s) : 0)) { const m = out.filter(q => q.p === o.p);
        if (m.every(q => Math.max(q.s.t[0] - o.s.t[1], o.s.t[0] - q.s.t[1]) >= set.rest * 60) && wk(o.p).reduce((t, s) => t + L.counts(s), 0) + [...m, o].reduce((t, q) => t + L.paid(q.s.x), 0) <= limit(o.p)) out.push(o); }
      return {out, score: out.reduce((t, o) => t + value(o.p, o.s), 0)};
    }
    const res = settle();
    for (const o of res.out) o.s.place.got.push(o.p.id);
    const isOn = (id, d) => res.out.some(o => o.p.id === id && o.s.d === d) || kept.some(s => s.staff === id && s.date === d);
    for (const q of places) {
      q.short = q.past ? 0 : Math.max(0, q.n - q.have.length - q.got.length);
      q.ask = q.short ? team.filter(p => fits(p, q.x) && can(p, q.d, week) && !isOn(p.id, q.d)).map(p => p.id) : [];
      q.flex = [...q.have, ...q.got].filter(id => tier(people.find(p => p.id === id)) === 'flex').length;
    }
    const add = res.out.map(o => ({staff: o.p.id, date: o.s.d, start: o.s.x.start, end: o.s.x.end, brk: o.s.x.brk || 0, state: '', auto: true}));
    const sig = a => a.map(s => [s.staff, s.date, s.start, s.end, s.brk || 0].join()).sort().join(';');
    return {places, add, remove: old.map(s => s.id), same: sig(add) === sig(old), needed: places.filter(q => !q.past).reduce((t, q) => t + q.n, 0), short: places.reduce((t, q) => t + q.short, 0),
      people: team.map(p => ({id: p.id, tier: tier(p), want: want(p, week), got: new Set([...wk(p).map(s => s.date), ...res.out.filter(o => o.p === p).map(o => o.s.d)]).size}))};
  }

  // Rows copied from a Google Form's answer sheet.
  function answers(text, people, week) {
    const rows = String(text).split(/\r?\n/).filter(l => l.trim()).map(l => l.split('\t').map(c => c.trim().replace(/^"|"$/g, ''))), good = new Map(), bad = [];
    let col = null; const h = rows[0] || [], find = re => h.findIndex(c => re.test(c)), nm = find(/name/i);
    if (nm >= 0) { col = {n: nm, w: find(/how many|number of/i)}; col.c = h.findIndex((c, i) => i !== col.w && i !== nm && /can|avail|which/i.test(c)); }
    rows.slice(col ? 1 : 0).forEach((r, i) => {
      const no = i + (col ? 2 : 1), c = col || (/^\d{1,4}[\/-]\d/.test(r[0]) ? {n: 1, c: 2, w: 3} : {n: 0, c: 1, w: 2}), name = r[c.n] || '', days = (r[c.c] || '').toLowerCase(), num = r[c.w] || '';
      const fail = why => bad.push({line: no, name: name || '(no name)', why});
      const p = people.filter(x => !x.gone && x.name.toLowerCase() === name.toLowerCase()); if (p.length !== 1) return fail('is not in your staff list with that spelling');
      if (/except|but|not|n't|after|before|only|\d/.test(days)) return fail(`"${r[c.c]}" needs a person to read it. Set it by hand below`);
      let list = /\b(all|any|every|everyday)\b/.test(days) ? [0,1,2,3,4,5,6] : /^(none|no days?)$/.test(days) ? [] : null;
      if (!list) { const w = days.split(/[^a-z]+/).filter(Boolean), d = w.map(x => /^(sun|mon|tues?|wed|thu|thur|thurs|fri|sat)$|^(sun|mon|tues|wednes|thurs|fri|satur)days?$/.test(x) ? DAY[x.slice(0, 3)] : x === 'and' ? 'and' : null).filter(x => x !== 'and'); if (!d.length || d.includes(null)) return fail('has days that could not be read'); list = d; }
      const n = num.match(/^(\d)(\s*days?)?$/); if (!n || +n[1] > 7) return fail('needs how many days they want, as a number from 0 to 7');
      good.set(p[0].id, {want: +n[1], can: [0,1,2,3,4,5,6].map(k => L.add(week, k)).filter(d => list.includes(L.wday(d)))});
    });
    return {good, bad};
  }
  return {build, answers, can, away, want, usual, tier, answer};
})();
if (typeof module !== 'undefined') module.exports = Plan;
