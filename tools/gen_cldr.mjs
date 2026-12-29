// Writes src/cldr.fr and tests/cldr_tests.fr from the CLDR data inside Node's `Intl`.
//
//     node tools/gen_cldr.mjs && fero fmt
//
// Needs a Node with full ICU data (the default). The tables hold what `Intl` shows for sample
// values, taken apart into patterns; the test file holds more samples to compare with.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.join(path.dirname(fileURLToPath(import.meta.url)), '..');

const LANGUAGES = (
  'en zh zh-Hant ja ko de fr es ru ar pt it nl sv da nb fi pl cs sk uk hu tr vi id ro el he hi ' +
  'fa th bg hr sl lt lv et ca sr sr-Latn ms bn ur'
).split(' ');

const UNITS = (
  'celsius fahrenheit percent kilometer kilometer-per-hour meter kilogram gram second minute ' +
  'hour day week month year byte kilobyte megabyte gigabyte'
).split(' ');

const NAMED_LANGUAGES = (
  'zh en ja ko fr de es pt it ru ar hi vi th id tr pl nl sv uk he fa el da nb fi cs sk hu ro bg ' +
  'hr sl lt lv et ca sr ms bn ur'
).split(' ');
const NAMED_REGIONS = (
  'CN TW HK MO US GB JP KR DE FR ES IT RU BR CA AU IN SG EG SA IL AT CH BE NL LU SE NO DK FI PL ' +
  'CZ SK HU RO BG GR TR UA HR SI RS LT LV EE PT IE MX AR CL CO PE TH VN ID MY PH AE IR PK BD ' +
  'ZA NG NZ'
).split(' ');
const NAMED_SCRIPTS =
  'Hans Hant Latn Cyrl Arab Hebr Jpan Kore Deva Grek Thai Beng'.split(' ');
const NAMED_CURRENCIES = (
  'CNY USD EUR GBP JPY KRW HKD TWD CHF CAD AUD INR RUB BRL MXN SGD NZD SEK NOK DKK PLN CZK HUF ' +
  'RON BGN TRY UAH RSD ILS AED SAR EGP IRR PKR BDT THB VND IDR MYR PHP ZAR'
).split(' ');

// Wording of this crate that is kept where it differs from CLDR's.
const KEEP = {
  en: { units: { byte: { one: '{0} byte', other: '{0} bytes' }, 'kilometer-per-hour': '{0} km/h' } },
  zh: {
    units: {
      'kilometer-per-hour': '{0}公里/小时',
      byte: '{0}字节',
      kilobyte: '{0} KB',
      megabyte: '{0} MB',
      gigabyte: '{0} GB',
      gram: '{0}克',
    },
    words: { year: { '-2': '前年', 2: '后年' } },
    regions: { TW: '中国台湾', HK: '中国香港', MO: '中国澳门' },
    scripts: {
      Hans: '简体中文', Hant: '繁体中文', Latn: '拉丁文', Cyrl: '西里尔文', Arab: '阿拉伯文',
      Hebr: '希伯来文', Jpan: '日文', Kore: '韩文', Deva: '天城文',
    },
  },
  'zh-Hant': {
    am: '上午',
    pm: '下午',
    words: { year: { '-2': '前年', 2: '後年' } },
    regions: { HK: '香港', MO: '澳門' },
  },
};

const CATEGORIES = ['zero', 'one', 'two', 'few', 'many', 'other'];
const REL_UNITS = ['second', 'minute', 'hour', 'day', 'week', 'month', 'year'];

const fail = (...args) => {
  console.error(...args);
  process.exitCode = 1;
};
// Plain spaces, hyphens and yen signs, no direction marks: this crate has always written numbers so.
const plain = (s) =>
  s
    .replace(/[\u00a0\u202f\u2009]/g, ' ')
    .replace(/[\u200e\u200f\u061c]/g, '')
    .replace(/\u2212/g, '-')
    .replace(/￥/g, '¥');
const spaces = (s) => s.replace(/[\u00a0\u202f\u2009]/g, ' ');
const join = (items, sep = '|') => {
  for (const i of items) if (i.includes(sep)) fail('separator in', i);
  return items.join(sep);
};
const uniform = (items) => (items.every((i) => i === items[0]) ? items.slice(0, 1) : items);

function numbers(tag, sys) {
  const nf = (o, t = `${tag}-u-nu-${sys}`) => new Intl.NumberFormat(t, o);
  const part = (o, v, type) =>
    nf(o).formatToParts(v).find((p) => p.type === type)?.value ?? '';
  const pattern = (o, v) => {
    let out = '';
    for (const p of nf(o).formatToParts(v)) {
      if (p.type === 'integer') out += '0';
      else if (p.type === 'currency') out += '¤';
      else if (p.type === 'percentSign') out += '%';
      else if (p.type === 'minusSign') out += '-';
      else out += p.value;
    }
    return plain(out);
  };
  const ints = nf({ useGrouping: 'always' })
    .formatToParts(1234567890123)
    .filter((p) => p.type === 'integer')
    .map((p) => p.value.length);
  const grouped = nf({ useGrouping: 'auto' }).formatToParts(1234).length > 1;
  // (A symbol without letters: a code would get a space.)
  const eur = {
    style: 'currency', currency: 'EUR', currencyDisplay: 'narrowSymbol', maximumFractionDigits: 0,
  };
  const money = { ...eur, maximumFractionDigits: 1, useGrouping: 'always' };
  return join([
    part({}, 0.5, 'decimal'),
    part({ useGrouping: 'always' }, 1e9, 'group'),
    plain(part({ style: 'percent' }, 0.5, 'percentSign')),
    String(ints.at(-1)),
    String(ints.at(-2)),
    grouped ? '1' : '2',
    pattern({ style: 'percent' }, 0.5),
    pattern(eur, 5),
    pattern(eur, -5),
    pattern({ ...eur, currencySign: 'accounting' }, -5),
    part(money, 0.5, 'decimal'),
    part(money, 1e9, 'group'),
  ]);
}

function compactRule(tag, power, long) {
  const nf = new Intl.NumberFormat(`${tag}-u-nu-latn`, {
    notation: 'compact',
    compactDisplay: long ? 'long' : 'short',
    maximumFractionDigits: 1,
    useGrouping: false,
  });
  const rules = new Intl.PluralRules(tag, { maximumFractionDigits: 1 });
  const base = 10 ** power;
  const read = (value) => {
    const parts = nf.formatToParts(value);
    if (!parts.some((p) => p.type === 'compact')) return null;
    let digits = '';
    let before = '';
    let after = '';
    for (const p of parts) {
      if (p.type === 'integer' || p.type === 'fraction') digits += p.value;
      else if (p.type === 'decimal') digits += '.';
      else if (digits) after += p.value;
      else before += p.value;
    }
    // French and Italian write a thousand without a number.
    if (!digits) return { alone: plain(before) };
    if (plain(before)) fail(tag, 'text before a compact number', before);
    return { shown: Number(digits), suffix: plain(after) };
  };
  let first = read(base);
  if (!first) return null;
  const alone = first.alone;
  if (alone) first = { shown: read(base * 2).shown / 2 };
  const divisor = Math.round(base / first.shown);
  const suffixes = {};
  for (const m of [1, 2, 3, 5, 6, 11, 12, 20, 21, 100, 1.1, 1.5, 2.5]) {
    const value = m * divisor;
    if (value < base || value >= base * 10) continue;
    const r = read(value);
    if (!r || r.shown !== m) continue;
    if (value === base) first.suffix ??= r.suffix;
    const cat = rules.select(m);
    if (suffixes[cat] !== undefined && suffixes[cat] !== r.suffix)
      fail(tag, 'two compact forms for', cat, power, suffixes[cat], r.suffix);
    suffixes[cat] = r.suffix;
  }
  suffixes.other ??= suffixes.many ?? suffixes.few ?? suffixes.one;
  return { power, divisor: Math.round(Math.log10(divisor)), suffixes, alone: alone ?? '' };
}

function compact(tag) {
  const rows = [];
  for (let power = 14; power >= 3; power--) {
    const short = compactRule(tag, power, false);
    const long = compactRule(tag, power, true);
    if (!short && !long) continue;
    rows.push({ power, short, long });
  }
  // One list for each length: they do not always start at the same number.
  const list = (kind) => {
    const out = [];
    for (const row of rows) {
      const r = row[kind];
      if (!r) continue;
      const forms = CATEGORIES.map((c) => r.suffixes[c] ?? '');
      const last = out.at(-1);
      if (
        last &&
        last.divisor === r.divisor &&
        !last.alone &&
        last.forms.every((f, i) => !f || !forms[i] || f === forms[i])
      ) {
        last.power = r.power;
        last.forms = last.forms.map((f, i) => f || forms[i]);
        last.alone = r.alone;
      } else out.push({ power: r.power, divisor: r.divisor, forms, alone: r.alone });
    }
    return out.map((r) => {
      const other = r.forms[5];
      const forms = r.forms.map((f, i) => (i < 5 && f === other ? '' : f));
      const text = r.alone
        ? [...forms, r.alone]
        : forms.slice(0, 5).some(Boolean) ? forms : [other];
      return join([String(r.power), String(r.divisor), ...text], '^');
    });
  };
  return [join(list('short')), join(list('long'))];
}

function dates(tag, keep) {
  const loc = `${tag}-u-nu-latn-ca-gregory`;
  const df = (o) => new Intl.DateTimeFormat(loc, { timeZone: 'UTC', ...o });
  const at = (y, m, d, h = 0, mi = 7, s = 9) => new Date(Date.UTC(y, m, d, h, mi, s));
  const get = (o, d, type) => df(o).formatToParts(d).find((p) => p.type === type)?.value;
  const each = (n, f) => Array.from({ length: n }, (_, i) => f(i));
  const uses = (style, type) => /\p{L}/u.test(get({ dateStyle: style }, at(2024, 2, 5), type) ?? '');

  // The names as the styles use them, else as a date with a day has them.
  const name = (style, o, type) => (d) =>
    (uses(style, type) && get({ dateStyle: style }, d, type)) || get(o, d, type);
  const wide = each(12, (m) =>
    name('long', { month: 'long', day: 'numeric' }, 'month')(at(2024, m, 5)),
  );
  const short = each(12, (m) =>
    name('medium', { month: 'short', day: 'numeric' }, 'month')(at(2024, m, 5)),
  );
  // 2024-09-01 was a Sunday.
  const wdWide = each(7, (d) => name('full', { weekday: 'long' }, 'weekday')(at(2024, 8, 1 + d)));
  const wdShort = each(7, (d) => get({ weekday: 'short' }, at(2024, 8, 1 + d), 'weekday'));
  const period = (h) =>
    spaces(get({ hour: 'numeric', hour12: true }, at(2024, 2, 5, h), 'dayPeriod') ?? '');
  const am = keep.am ?? period(9);
  const pm = keep.pm ?? period(15);

  const zero = get({ hour: 'numeric', hour12: true }, at(2024, 2, 5, 0), 'hour') === '0';
  const pattern = (o) => {
    let out = '';
    for (const p of df(o).formatToParts(at(2024, 2, 5, o.hour12 === false ? 4 : 16))) {
      const two = p.value.length > 1;
      if (p.type === 'year') out += p.value.length > 2 ? '{YYYY}' : '{YY}';
      else if (p.type === 'day') out += two ? '{DD}' : '{D}';
      else if (p.type === 'weekday') out += p.value === wdWide[2] ? '{EEEE}' : '{EEE}';
      else if (p.type === 'month') {
        if (/^\d+$/.test(p.value)) out += two ? '{MM}' : '{M}';
        else out += p.value === wide[2] && p.value !== short[2] ? '{MMMM}' : '{MMM}';
        if (p.value === wide[2] && p.value === short[2] && o.dateStyle !== 'medium')
          out = out.replace('{MMM}', '{MMMM}');
      } else if (p.type === 'hour') out += o.hour12 ? (zero ? '{K}' : two ? '{hh}' : '{h}') : two ? '{HH}' : '{H}';
      else if (p.type === 'minute') out += two ? '{mm}' : '{m}';
      else if (p.type === 'second') out += two ? '{ss}' : '{s}';
      else if (p.type === 'dayPeriod') out += '{a}';
      else if (p.type === 'timeZoneName') out += '{tz}';
      else out += spaces(p.value);
    }
    return out;
  };
  const STYLES = ['full', 'long', 'medium', 'short'];
  const datePatterns = STYLES.map((dateStyle) => pattern({ dateStyle }));
  const joins = STYLES.map((dateStyle) => {
    const d = at(2024, 2, 5, 4);
    const all = df({ dateStyle, timeStyle: 'short', hour12: false }).format(d);
    const date = df({ dateStyle }).format(d);
    const time = df({ timeStyle: 'short', hour12: false }).format(d);
    const split = all.lastIndexOf(time);
    if (split < 0) fail(tag, 'join', dateStyle, all, date, time);
    if (split < all.indexOf(date)) return spaces(all.replace(time, '{time}').replace(date, '{date}'));
    const before = all.slice(0, split);
    // With a time some locales write the date in another way: keep the date, take what is between.
    const between = before.startsWith(date)
      ? before.slice(date.length)
      : /[^\p{L}\p{N}]*$/u.exec(before)[0];
    return spaces(`{date}${between}{time}${all.slice(split + time.length)}`);
  });

  // Does the pattern give the same text for every month?
  STYLES.forEach((dateStyle, i) => {
    for (let m = 0; m < 12; m++) {
      const d = at(1987, m, 25);
      const got = datePatterns[i]
        .replace('{YYYY}', '1987').replace('{YY}', '87').replace('{MMMM}', wide[m])
        .replace('{MMM}', short[m]).replace('{MM}', String(m + 1).padStart(2, '0'))
        .replace('{M}', m + 1).replace(/\{DD?\}/, 25).replace('{EEEE}', wdWide[d.getUTCDay()])
        .replace('{EEE}', wdShort[d.getUTCDay()]);
      const want = spaces(df({ dateStyle }).format(d));
      if (got !== want) console.error('note:', tag, dateStyle, got, '<>', want);
    }
  });
  return {
    months: join([...wide, ...short]),
    weekdays: join([...wdWide, ...wdShort]),
    clock: join([am, pm, new Intl.DateTimeFormat(tag, { hour: 'numeric' }).resolvedOptions().hour12 ? '12' : '24']),
    dates: join([...datePatterns, ...joins]),
    times: join([
      ...STYLES.map((timeStyle) => pattern({ timeStyle, hour12: true })),
      ...STYLES.map((timeStyle) => pattern({ timeStyle, hour12: false })),
    ]),
  };
}

// A number of each plural category: a whole one if there is any.
function samples(tag) {
  const rules = new Intl.PluralRules(tag, { maximumFractionDigits: 1 });
  const out = {};
  for (const n of [...Array.from({ length: 101 }, (_, i) => i), 1.5, 0.5]) out[rules.select(n)] ??= n;
  return out;
}

function numbered(parts) {
  let out = '';
  let seen = false;
  for (const p of parts) {
    if (['integer', 'fraction', 'decimal', 'group'].includes(p.type)) {
      if (!seen) out += '{0}';
      seen = true;
    } else out += p.value;
  }
  return plain(out);
}

function relative(tag, keep) {
  const loc = `${tag}-u-nu-latn`;
  const always = new Intl.RelativeTimeFormat(loc, { numeric: 'always' });
  const auto = new Intl.RelativeTimeFormat(loc, { numeric: 'auto' });
  const nums = samples(tag);
  return join(
    REL_UNITS.map((unit) => {
      const words = [-2, -1, 0, 1, 2].map((n) => {
        const w = auto.format(n, unit);
        if (keep.words?.[unit]?.[n]) return keep.words[unit][n];
        return w === always.format(n, unit) && n !== 0 ? '' : /\d/.test(w) && n === 0 && w === always.format(n, unit) ? '' : plain(w);
      });
      const side = (sign) => {
        const all = CATEGORIES.map((c) =>
          nums[c] === undefined ? '' : numbered(always.formatToParts(sign * nums[c] || sign * 0, unit)),
        );
        const other = all[5];
        return all.map((t, i) => (i < 5 && t === other ? '' : t));
      };
      return join([...words, ...side(-1), ...side(1)]);
    }),
    '^',
  );
}

function lists(tag) {
  const out = [];
  for (const type of ['conjunction', 'disjunction', 'unit']) {
    const lf = new Intl.ListFormat(tag, { type });
    const between = /^A(.*)B(.*)C(.*)D$/.exec(lf.format(['A', 'B', 'C', 'D']))?.slice(1) ?? [];
    const pair = lf.format(['A', 'B']).replace('A', '{0}').replace('B', '{1}');
    if (between.length !== 3) fail(tag, 'list', type, between);
    out.push(pair, ...between.map((b) => `{0}${b}{1}`));
  }
  return join(out);
}

function units(tag, keep) {
  const nums = samples(tag);
  return join(
    UNITS.map((unit) => {
      const nf = new Intl.NumberFormat(`${tag}-u-nu-latn`, { style: 'unit', unit });
      const kept = keep.units?.[unit];
      if (typeof kept === 'string') return kept;
      const all = CATEGORIES.map((c) =>
        kept ? (kept[c] ?? '') : nums[c] === undefined ? '' : numbered(nf.formatToParts(nums[c])),
      );
      const forms = all.map((t, i) => (i < 5 && t === all[5] ? '' : t));
      return forms.slice(0, 5).some(Boolean) ? join(forms, '^') : forms[5];
    }),
  );
}

const CURRENCIES = Intl.supportedValuesOf('currency');
const symbolOf = (tag, currency, currencyDisplay) =>
  plain(
    new Intl.NumberFormat(tag, { style: 'currency', currency, currencyDisplay })
      .formatToParts(1)
      .find((p) => p.type === 'currency').value,
  );
const symbols = (tag) => CURRENCIES.map((c) => symbolOf(tag, c, 'symbol'));
const symbolField = (own, parent) =>
  join(
    CURRENCIES.map((c, i) => [c, own[i], parent ? parent[i] : c])
      .filter(([, s, p]) => s !== p)
      .map(([c, s]) => `${c}${s}`),
  );

function names(tag, type, codes, keep = {}) {
  const dn = new Intl.DisplayNames(tag, { type, fallback: 'none' });
  return join(codes.map((c) => keep[c] ?? plain(dn.of(c) ?? '')));
}

function entry(tag) {
  const keep = KEEP[tag] ?? KEEP[tag.split('-')[0]] ?? {};
  const sys = new Intl.NumberFormat(tag).resolvedOptions().numberingSystem;
  const [compactShort, compactLong] = compact(tag);
  return {
    digits: sys,
    numbers: numbers(tag, sys),
    numbers_latn: sys === 'latn' ? '=' : numbers(tag, 'latn'),
    compact_short: compactShort,
    compact_long: compactLong,
    ...dates(tag, keep),
    relative: relative(tag, keep),
    lists: lists(tag),
    units: units(tag, keep),
    symbols: symbols(tag).join('|'),
    languages: names(tag, 'language', NAMED_LANGUAGES, keep.languages),
    regions: names(tag, 'region', NAMED_REGIONS, keep.regions),
    scripts: names(tag, 'script', NAMED_SCRIPTS, keep.scripts),
    currencies: names(tag, 'currency', NAMED_CURRENCIES, keep.currencies),
  };
}

// ---- all locales; a regional one only says what differs from an earlier one of its language

const rows = [];
const KNOWN = ['digits', 'numbers', 'numbers_latn', 'compact_short', 'compact_long', 'months',
  'weekdays', 'clock', 'dates', 'times', 'relative', 'lists', 'units', 'symbols'];
const FIELDS = [...KNOWN, 'languages', 'regions', 'scripts', 'currencies'];

const REGIONS = [];
for (let a = 65; a <= 90; a++)
  for (let b = 65; b <= 90; b++) REGIONS.push(String.fromCharCode(a, b));

for (const lang of LANGUAGES) {
  const base = { tag: lang, parent: null, own: entry(lang), regions: [] };
  const family = [base];
  const candidates = [...(lang === 'en' ? ['GB', 'AU'] : []), ...(lang === 'es' ? ['419', 'MX', 'US'] : []), ...REGIONS];
  for (const region of new Set(candidates)) {
    const tag = `${lang}-${region}`;
    if (new Intl.NumberFormat(tag).resolvedOptions().locale !== tag) continue;
    const max = new Intl.Locale(`${lang.split('-')[0]}-${region}`).maximize();
    if (max.script !== new Intl.Locale(lang).maximize().script) continue;
    const own = entry(tag);
    // The names are those of the language: only what formats numbers and dates varies.
    const cost = (row) =>
      KNOWN.reduce((n, f) => n + (row.own[f] === own[f] ? 0 : (f === 'symbols' ? symbolField(own[f].split('|'), row.own[f].split('|')) : own[f]).length + 1), 0);
    const best = family.reduce((a, b) => (cost(b) < cost(a) ? b : a));
    if (cost(best) === 0) best.regions.push(region);
    else family.push({ tag, parent: best, own: { ...best.own, ...Object.fromEntries(KNOWN.map((f) => [f, own[f]])) }, regions: [region] });
  }
  rows.push(...family);
}

const SIZES = {};
const quote = (s) =>
  '"' +
  s
    .replace(/\\/g, '\\\\')
    .replace(/"/g, '\\"')
    .replace(/[\u00a0\u202f\u2009\u200b-\u200f\u061c\u2212]/g, (c) => `\\u{${c.codePointAt(0).toString(16)}}`) +
  '"';

let src = `//! What the locales write: numbers, dates, relative times, lists, units and names.
//!
//! Generated by tools/gen_cldr.mjs from CLDR ${process.versions.cldr}. Do not edit.
//!
//! The items of a field are separated by \`|\`, those of an item by \`^\`. The six plural forms are in
//! the order zero, one, two, few, many, other; an empty one is the same as other. An empty field is
//! that of the parent.

/// The data of a language, or of some of its regions.
pub(crate) struct LocaleData {
    /// The language, with a script when it has two.
    pub(crate) language: &'static str,
    /// The regions, separated by spaces; empty for the language itself.
    pub(crate) regions: &'static str,
    /// Where the empty fields are found.
    pub(crate) parent: Option<usize>,
`;
const DOCS = {
  digits: 'The numbering system.',
  numbers:
    'Decimal, group, percent sign, group sizes, digits before grouping starts, patterns; decimal and group for money.',
  numbers_latn: 'The same with Latin digits; `=` when those are the default.',
  compact_short:
    'Smallest power of ten, power to divide by, text after the number (and for 1, without it).',
  compact_long: 'The same in words.',
  months: 'Twelve long and twelve short names.',
  weekdays: 'Seven long and seven short names from Sunday.',
  clock: 'Before noon, after noon, and 12 or 24.',
  dates: 'Full, long, medium, short; then how a time is joined to each.',
  times: 'Full, long, medium, short with 12 hours, then with 24.',
  relative: 'For each unit words for -2 to 2, past forms, future forms.',
  lists: 'Pair, start, middle, end of the three types.',
  units: 'Forms of the units in `UNITS`.',
  symbols: 'Currency code and symbol, where the symbol is not that of the parent (else the code).',
  languages: 'Names for `LANGUAGES`.',
  regions: 'Names for `REGIONS`.',
  scripts: 'Names for `SCRIPTS`.',
  currencies: 'Names for `CURRENCIES`.',
};
const FIELD_NAME = (f) => (['languages', 'regions', 'scripts', 'currencies'].includes(f) ? `${f.slice(0, -1).replace('currencie', 'currency')}_names` : f);
for (const f of FIELDS) src += `    /// ${DOCS[f]}\n    pub(crate) ${FIELD_NAME(f)}: &'static str,\n`;
src += '}\n\n';
const list = (name, doc, items) =>
  `/// ${doc}\npub(crate) const ${name}: &str = ${quote(items.join('|'))};\n\n`;
src += list('UNITS', 'The units with data.', UNITS);
src += list('LANGUAGES', 'The languages with names.', NAMED_LANGUAGES);
src += list('REGIONS', 'The regions with names.', NAMED_REGIONS);
src += list('SCRIPTS', 'The scripts with names.', NAMED_SCRIPTS);
src += list('CURRENCIES', 'The currencies with names.', NAMED_CURRENCIES);
const digitsOf = (c) =>
  new Intl.NumberFormat('en', { style: 'currency', currency: c }).resolvedOptions().maximumFractionDigits;
src += '/// The currencies that do not have two decimals (ISO 4217).\npub(crate) const FRACTION_DIGITS: &[(&str, usize)] = &[\n';
for (const c of CURRENCIES) if (digitsOf(c) !== 2) src += `    ("${c}", ${digitsOf(c)}),\n`;
src += '];\n\n/// All data: a language comes before its regions.\npub(crate) static LOCALES: &[LocaleData] = &[\n';
for (const row of rows) {
  src += `    LocaleData {\n        language: "${row.parent ? row.tag.replace(/-[^-]+$/, '') : row.tag}",\n`;
  src += `        regions: "${row.parent ? row.regions.join(' ') : ''}",\n`;
  src += `        parent: ${row.parent ? `Some(${rows.indexOf(row.parent)})` : 'None'},\n`;
  for (const f of FIELDS) {
    const same = row.parent && row.parent.own[f] === row.own[f];
    const text = f === 'symbols' ? symbolField(row.own[f].split('|'), row.parent?.own[f].split('|')) : row.own[f];
    src += `        ${FIELD_NAME(f)}: ${quote(same ? '' : text)},\n`;
    if (!same) SIZES[f] = (SIZES[f] ?? 0) + Buffer.byteLength(text);
  }
  src += '    },\n';
}
src += '];\n';
fs.writeFileSync(path.join(ROOT, 'src/cldr.fr'), src);
console.error(SIZES);
console.error(rows.length, 'rows', src.length, 'chars', Buffer.byteLength(src), 'bytes');

// ---- samples for the tests: what Intl writes, with plain spaces and without direction marks

const SAMPLED = [
  ...LANGUAGES,
  ...('en-GB en-AU en-CA en-IN de-AT de-CH fr-CA fr-CH es-MX es-US es-AR es-CO pt-PT pt-AO ar-EG ' +
    'ar-AE ar-MA zh-HK it-CH nl-BE').split(' '),
];
const WHEN = new Date(Date.UTC(2024, 2, 5, 16, 7, 9));
const cases = [];
for (const tag of SAMPLED) {
  const nf = (o, v) => new Intl.NumberFormat(tag, o).format(v);
  const df = (o) =>
    new Intl.DateTimeFormat(`${tag}-u-ca-gregory`, { timeZone: 'UTC', ...o }).format(WHEN);
  const add = (kind, value, text) => cases.push([tag, kind, value, plain(text)]);
  const money = (currency) => ({ style: 'currency', currency });
  add('number', '1234', nf({}, 1234));
  add('number', '-1234567.891', nf({}, -1234567.891));
  add('percent', '0.5', nf({ style: 'percent' }, 0.5));
  for (const c of ['USD', 'CNY', 'JPY', 'SEK', 'CLP']) add(c, '1234.5', nf(money(c), 1234.5));
  add('EUR', '-9.99', nf(money('EUR'), -9.99));
  for (const v of [1.5, 0.285, 999999, 2e6, 1.5e9]) {
    add('short', String(v), nf({ notation: 'compact' }, v));
    add('long', String(v), nf({ notation: 'compact', compactDisplay: 'long' }, v));
  }
  for (const dateStyle of ['full', 'medium', 'short']) add('date', dateStyle, df({ dateStyle }));
  for (const [kind, hour12] of [['time', undefined], ['time12', true], ['time24', false]])
    add(kind, 'short', df({ timeStyle: 'short', hour12 }));
  const rel = new Intl.RelativeTimeFormat(tag, { numeric: 'auto' });
  for (const [v, unit] of [[-1, 'day'], [2, 'hour'], [-3, 'minute'], [5, 'month'], [-21, 'second'], [1, 'year']])
    add(unit, String(v), rel.format(v, unit));
  for (const type of ['conjunction', 'disjunction', 'unit']) {
    const lf = new Intl.ListFormat(tag, { type });
    add(type, '2', lf.format(['A', 'B']));
    add(type, '4', lf.format(['A', 'B', 'C', 'D']));
  }
}
const quoted = (s) => '"' + s.replace(/\\/g, '\\\\').replace(/"/g, '\\"') + '"';
let test = `//! Compares the formats with those of \`Intl\`.
//!
//! Generated by tools/gen_cldr.mjs from CLDR ${process.versions.cldr}. Do not edit.

use i18n::{data::*, format::*, prelude::*};

/// Locale, kind, value, what Intl writes (with plain spaces, and without direction marks).
const CASES: &[(&str, &str, &str, &str)] = &[
`;
for (const c of cases) test += `    (${c.map(quoted).join(', ')}),\n`;
test += `];

fn plain(text: &str) -> String {
    text.chars()
        .filter(|c| !matches!(c, '\\u{200e}' | '\\u{200f}' | '\\u{61c}'))
        .map(|c| match c {
            '\\u{a0}' | '\\u{202f}' => ' ',
            '\\u{2212}' => '-',
            c => c,
        })
        .collect()
}

fn format(locale: &Locale, kind: &str, value: &str) -> String {
    let number = |options: NumberFormatOptions| {
        NumberFormatter::with_options(locale, options).format(value.parse().unwrap())
    };
    let datetime = |options: DateTimeFormatOptions| {
        let when = DateTimeParts::ymd_hms(2024, 3, 5, 16, 7, 9);
        DateTimeFormatter::new(locale, options).format(&when)
    };
    let relative = |unit: RelativeUnit| {
        RelativeTimeFormatter::new(locale, RelativeTimeNumeric::Auto)
            .format(value.parse().unwrap(), unit)
    };
    let list = |list_type: ListType| {
        let count: usize = value.parse().unwrap();
        ListFormatter::new(locale, list_type).format(&["A", "B", "C", "D"][..count])
    };
    match kind {
        "number" => number(NumberFormatOptions::decimal()),
        "percent" => number(NumberFormatOptions::percent()),
        "short" => number(NumberFormatOptions::compact(CompactDisplay::Short)),
        "long" => number(NumberFormatOptions::compact(CompactDisplay::Long)),
        "date" => datetime(DateTimeFormatOptions::date(match value {
            "full" => DateStyle::Full,
            "medium" => DateStyle::Medium,
            _ => DateStyle::Short,
        })),
        "time" => datetime(DateTimeFormatOptions::time(TimeStyle::Short)),
        "time12" => datetime(DateTimeFormatOptions::time(TimeStyle::Short).hour12(true)),
        "time24" => datetime(DateTimeFormatOptions::time(TimeStyle::Short).hour12(false)),
        "second" => relative(RelativeUnit::Second),
        "minute" => relative(RelativeUnit::Minute),
        "hour" => relative(RelativeUnit::Hour),
        "day" => relative(RelativeUnit::Day),
        "month" => relative(RelativeUnit::Month),
        "year" => relative(RelativeUnit::Year),
        "conjunction" => list(ListType::Conjunction),
        "disjunction" => list(ListType::Disjunction),
        "unit" => list(ListType::Unit),
        currency => number(NumberFormatOptions::currency(currency)),
    }
}

#[test]
fn formats_are_those_of_cldr() {
    let mut wrong = 0;
    for (tag, kind, value, want) in CASES {
        let locale = Locale::parse(tag).unwrap();
        assert!(StaticDataProvider::has_locale(&locale), "{}", tag);
        let got = plain(&format(&locale, kind, value));
        if got != *want {
            wrong += 1;
            println!("{} {} {}: {:?}, Intl {:?}", tag, kind, value, got, want);
        }
    }
    assert_eq!(wrong, 0, "of {}", CASES.len());
}
`;
fs.writeFileSync(path.join(ROOT, 'tests/cldr_tests.fr'), test);
