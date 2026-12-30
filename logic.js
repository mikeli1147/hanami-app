// Pure schedule and hours logic: no page code, so it can be tested on its own.
// Times are wall-clock. A shift that ends at or before its start time runs into the next day,
// and all its hours belong to the day it started.
const Logic = (() => {
  const DAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];
  const num = d => Date.UTC(+d.slice(0,4), +d.slice(5,7)-1, +d.slice(8,10)) / 864e5;
  const day = n => new Date(n * 864e5).toISOString().slice(0,10);
  const add = (d, n) => day(num(d) + n);
  const wday = d => ((num(d) + 4) % 7 + 7) % 7;
  const weekOf = (d, first) => add(d, -((wday(d) - first + 7) % 7));
  const bucket = d => weekOf(d, 1); // storage key, always a Monday, whatever week start is chosen
  const mins = t => /^([01]\d|2[0-3]):[0-5]\d$/.test(t || '') ? +t.slice(0,2) * 60 + +t.slice(3) : null;
  const span = (s, e) => { const a = mins(s), b = mins(e); if (a === null || b === null || a === b) return null; return b > a ? b - a : b + 1440 - a; };
  const paid = x => span(x.start, x.end) - (x.brk || 0);
  const worked = s => s.state === 'worked' ? paid(s.real || s) : 0;
  const counts = s => s.state === 'worked' ? worked(s) : s.state === 'absent' ? 0 : paid(s);
  const times = s => { const x = s.state === 'worked' && s.real || s, a = num(s.date) * 1440 + mins(x.start); return [a, a + span(x.start, x.end)]; };
  const hrs = m => (Math.round(m / 60 * 100) / 100).toFixed(2);
  const say = m => { const h = Math.floor(m / 60), r = m % 60; return (h || !r ? h + 'h' : '') + (h && r ? ' ' : '') + (r ? r + 'm' : ''); };
  const clock = t => { const m = mins(t), h = Math.floor(m / 60), r = m % 60; return (h % 12 || 12) + (r ? ':' + String(r).padStart(2, '0') : '') + (h < 12 ? ' am' : ' pm'); };

  function check(x) {
    if (!x.date) return 'Choose a day.';
    return checkTime(x);
  }
  function checkTime(x) {
    if (mins(x.start) === null || mins(x.end) === null) return 'Enter a start and end time.';
    const g = span(x.start, x.end); if (g === null) return 'Start and end can\'t be the same time.';
    if (!Number.isInteger(x.brk) || x.brk < 0) return 'Break must be a whole number of minutes.';
    if (x.brk >= g) return 'The break is as long as the shift.';
    return '';
  }

  // Problems for shifts that start in [from, from+6]; looks a few days either side for rest between shifts.
  function problems(shifts, staff, set, from) {
    const out = [], to = add(from, 6), inWeek = s => s.date >= from && s.date <= to;
    for (const p of staff) {
      const mine = shifts.filter(s => s.staff === p.id && s.state !== 'absent').sort((a, b) => times(a)[0] - times(b)[0]);
      let last = null;
      for (const s of mine) {
        const [a, b] = times(s), push = text => { if (inWeek(s)) out.push({id: s.id, staff: p.id, date: s.date, text}); };
        if (last) {
          const gap = a - last.end;
          if (gap < 0) push('overlaps another shift');
          else if (s.date !== last.date && gap < set.rest * 60) push(`only ${say(gap)} off since the last shift`);
        }
        if (!last || b > last.end) last = {end: b, date: s.date};
        if (s.state !== 'worked') {
          if ((p.off || []).some(o => s.date >= o.from && s.date <= o.to)) push('has time off');
          else if (p.av?.[from] && inWeek(s) ? !p.av[from].can.includes(s.date) : (p.cant || []).includes(wday(s.date))) push(`isn't available on ${DAYS[wday(s.date)]}s`);
        }
        const x = s.state === 'worked' && s.real || s;
        if (set.brkAfter && span(x.start, x.end) > set.brkAfter * 60 && !x.brk) push(`${say(span(x.start, x.end))} with no break`);
      }
      const total = mine.filter(inWeek).reduce((t, s) => t + counts(s), 0);
      if (total > set.ot * 60) out.push({staff: p.id, text: `${say(total)} this week, ${say(total - set.ot * 60)} over ${set.ot}h`});
      else if (p.max && total > p.max * 60) out.push({staff: p.id, text: `${say(total)} this week, over their ${p.max}h limit`});
    }
    return out;
  }

  // Overtime is worked out separately for each week, then added up.
  function report(shifts, staff, set, from, weeks) {
    const rows = staff.map(p => {
      const r = {id: p.id, name: p.name, gone: !!p.gone, planned: 0, worked: 0, over: 0, open: 0, n: 0};
      for (let w = 0; w < weeks; w++) {
        const a = add(from, w * 7), b = add(a, 6); let week = 0;
        for (const s of shifts) if (s.staff === p.id && s.date >= a && s.date <= b) { r.n++; r.planned += paid(s); week += worked(s); if (!s.state) r.open++; }
        r.worked += week; r.over += Math.max(0, week - set.ot * 60);
      }
      r.regular = r.worked - r.over; return r;
    });
    return rows.filter(r => r.n || !r.gone);
  }

  const common = (shifts, n) => { const m = new Map(); for (const s of shifts) { const k = [s.start, s.end, s.brk || 0].join('|'); m.set(k, (m.get(k) || 0) + 1); } return [...m].sort((a, b) => b[1] - a[1]).slice(0, n).map(([k]) => { const [start, end, brk] = k.split('|'); return {start, end, brk: +brk}; }); };
  const cell = v => { v = String(v ?? ''); if (/^[=+@\t\r]|^-(?!\d)/.test(v)) v = "'" + v; return /[",\n]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
  const csv = rows => rows.map(r => r.map(cell).join(',')).join('\r\n');
  return {DAYS, num, day, add, wday, weekOf, bucket, mins, span, paid, worked, counts, times, hrs, say, clock, check, checkTime, problems, report, common, csv};
})();
if (typeof module !== 'undefined') module.exports = Logic;
