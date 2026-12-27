// ============================================================
// hours.js: is a place open right now? (from OpenStreetMap's opening_hours tag)
// ============================================================
// OpenStreetMap stores hours as text such as "Mo-Fr 08:00-18:00; Sa 09:00-17:00; Su off".
// This reads the common forms. Anything unusual (bank holidays, sunrise, months) gives
// undefined, meaning "unknown", rather than a wrong answer.

const DAYS = ['Mo', 'Tu', 'We', 'Th', 'Fr', 'Sa', 'Su'];

// "Mo-Fr,Su" → the set of day numbers it covers (Monday = 0)
function parseDays(text) {
  const out = new Set();
  for (const part of text.split(',')) {
    const [a, b] = part.split('-').map(d => DAYS.indexOf(d.trim()));
    if (a < 0 || (b !== undefined && b < 0)) return null;      // not a day list we understand
    if (b === undefined) { out.add(a); continue; }
    for (let d = a; ; d = (d + 1) % 7) { out.add(d); if (d === b) break; }   // wraps, e.g. Fr-Mo
  }
  return out;
}

// "08:00-18:00,19:00-02:00" → list of [startMinute, endMinute]; ends after midnight go past 1440
function parseTimes(text) {
  const out = [];
  for (const part of text.split(',')) {
    const m = part.trim().match(/^(\d{1,2}):(\d{2})-(\d{1,2}):(\d{2})\+?$/);
    if (!m) return null;
    const start = +m[1] * 60 + +m[2];
    let end = +m[3] * 60 + +m[4];
    if (end <= start) end += 1440;                            // closes after midnight
    out.push([start, end]);
  }
  return out;
}

// true = open, false = closed, undefined = we can't tell
export function isOpenNow(hours, now = new Date()) {
  if (!hours) return undefined;
  const text = hours.trim();
  if (text === '24/7') return true;

  const today = (now.getDay() + 6) % 7;                       // JavaScript counts from Sunday; OSM from Monday
  const yesterday = (today + 6) % 7;
  const minute = now.getHours() * 60 + now.getMinutes();
  let result, understood = false;

  // Later rules override earlier ones for the days they mention, as in the OSM rules
  for (const rule of text.split(';').map(r => r.trim()).filter(Boolean)) {
    if (/^(PH|SH)\b/.test(rule)) continue;                   // public or school holiday rules: assume today is not one
    const m = rule.match(/^([A-Za-z,\- ]+?)\s+(.+)$/) || [null, 'Mo-Su', rule];   // no days means every day
    const days = parseDays(m[1].replace(/\s/g, ''));
    if (!days) return undefined;
    understood = true;
    const spec = m[2].trim();

    if (/^(off|closed)$/i.test(spec)) { if (days.has(today)) result = false; continue; }
    const times = parseTimes(spec);
    if (!times) return undefined;

    if (days.has(today)) result = times.some(([s, e]) => minute >= s && minute < e);
    // Still open from last night's late session?
    if (days.has(yesterday) && times.some(([, e]) => e > 1440 && minute < e - 1440)) result = true;
  }
  return understood ? (result ?? false) : undefined;
}
