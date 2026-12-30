// Made-up staff for practice mode, planned around today's date.
function demoData(today) {
  const L = Logic, w = L.weekOf(today, 0), d = {}, K = [0,2,3,4,5,6];
  const T = [['maya','Maya','g','core',5,K],['kevin','Kevin','g','core',4,[0,2,3,5,6]],['ava','Ava','g','core',4,[2,3,4,5,6]],['dev','Dev','g','core',4,[0,4,5,6]],['leo','Leo','g','core',4,[0,2,4,5,6]],['emi','Emi','g','flex',2,[0,5,6]],['finn','Finn','g','flex',2,[2,3]],['zoe','Zoe','gh','flex',1,[0,4]],
    ['nina','Nina','h','core',5,[0,2,3,5,6]],['owen','Owen','h','core',4,[0,3,4,6]],['priya','Priya','h','core',4,[2,4,5,6]],['sam','Sam','h','flex',3,[2,3,6]],['tara','Tara','h','flex',3]];
  T.forEach(([id, name, at, tier, want, can], order) => { d['people/' + id] = {name}; d['jobs/' + id] = {tier, order, at: [...at], want, code: 'DEMO' + id.toUpperCase()}; if (can) d['avail/' + id] = {can, at: [...at], want}; });
  const G = {0:['maya','kevin','dev','leo'],2:['maya','kevin','ava','finn'],3:['maya','kevin','ava','finn'],4:['ava','dev','leo','zoe'],5:['maya','dev','leo','emi'],6:['maya','kevin','leo','emi']}, H = {0:['nina','owen','tara'],2:['nina','priya','sam'],3:['nina','owen','sam'],4:['owen','priya'],5:['nina','priya','tara'],6:['nina','owen','sam']};
  const end = ['21:00','21:30','21:30','21:30','21:30','22:00','22:00'];
  for (const [loc, R] of [['g', G], ['h', H]]) for (const k of [-7, 0]) { const from = L.add(w, k), days = {}, e = {};
    for (const i in R) { const date = L.add(from, +i); const S = i === '0' ? ['11:00','11:00','11:30','15:00'] : ['11:30','11:30','16:00','17:00'], t = Object.fromEntries(R[i].map((p, n) => [p, S[loc === 'h' && n === 2 ? 3 - (i !== '0') : n]])); days[date] = {start: S[0], end: end[i], who: R[i], at: t}; if (date < today) for (const p of R[i]) if (k || date !== L.add(today, -1) || p !== R[i][1]) e[date + '_' + p] = {start: t[p], end: p === 'ava' ? '21:45' : end[i], brk: t[p] < '15:00' || end[i] > '21:00' && t[p] < '16:30' ? 30 : t[p] === '15:00' ? 30 : 0}; }
    d[`drafts/${from}_${loc}`] = d[`weeks/${from}_${loc}`] = {from, loc, days}; d[`hours/${from}_${loc}`] = {e}; }
  let off = L.add(w, 20); d['requests/r1'] = {p: 'leo', kind: 'off', days: [off], state: 'new', at: 1};
  let ask = L.add(w, 10); d['requests/r2'] = {p: 'finn', kind: 'ask', days: [ask], loc: 'g', state: 'new', at: 2};
  return d;
}
