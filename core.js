// Extract, clean, compare and export SKAdNetwork IDs. No DOM access, no bundled ID list.
export const MAX_INPUT = 2_000_000;
const SUFFIX = '.skadnetwork';
const DELIMITERS = /[\s"'<>,;:=&|`()[\]{}\\]+/;

/** Blank out XML comments. Linear time even when a comment is never closed. */
function dropComments(s) {
  let out = '', at = 0, skipped = '';
  for (;;) {
    const a = s.indexOf('<!--', at);
    if (a < 0) return { text: out + s.slice(at), skipped };
    const b = s.indexOf('-->', a + 4);
    if (b < 0) return { text: out + s.slice(at), skipped };
    out += s.slice(at, a) + ' '; skipped += s.slice(a + 4, b) + '\n'; at = b + 3;
  }
}

function reason(id) {
  const body = id.slice(0, -SUFFIX.length);
  if (body.includes(SUFFIX)) return 'The .skadnetwork ending appears twice.';
  if (body.includes('.') || body.includes('/')) return 'There is extra text before the ID.';
  return 'Only letters a to z and digits can come before .skadnetwork.';
}

/**
 * Pull IDs out of any mix of plist XML, JSON, CSV or plain text.
 * @returns {{ids:string[], total:number, duplicates:{id:string,count:number}[], invalid:{value:string,reason:string}[], lowercased:string[], suffixed:string[], unusual:string[], commented:number}}
 */
export function extract(input) {
  const raw = String(input ?? '');
  if (raw.length > MAX_INPUT) throw new Error('That is more than 2 million characters. Paste a smaller part of the file.');
  const { text, skipped } = dropComments(raw.replace(/[\u200b-\u200d\u2060\ufeff]/g, ''));
  const counts = new Map(), invalid = new Map(), lowercased = new Set(), suffixed = new Set();
  let total = 0;
  const accept = (token, added) => {
    const id = token.toLowerCase();
    total++;
    if (!/^[a-z0-9]+\.skadnetwork$/.test(id)) { invalid.set(token, reason(id)); return; }
    if (token !== id) lowercased.add(id);
    if (added) suffixed.add(id);
    counts.set(id, (counts.get(id) ?? 0) + 1);
  };
  const bare = (value) => { if (/^[a-z0-9]{10}$/i.test(value)) accept(value + SUFFIX, true); else { total++; invalid.set(value || '(empty)', 'This value is not an ad network ID.'); } };

  for (const token of text.split(DELIMITERS)) {
    const t = token.replace(/^[.*\-]+|[.*]+$/g, '');
    if (t.length > SUFFIX.length && t.toLowerCase().endsWith(SUFFIX)) accept(t, false);
  }
  // IDs with no ending count only where the position makes the meaning clear.
  const lacks = (v) => !v.toLowerCase().includes('skadnetwork');
  for (const m of text.matchAll(/<key>SKAdNetworkIdentifier<\/key>\s*<string>([^<]*)<\/string>/gi)) if (lacks(m[1])) bare(m[1].trim());
  for (const m of text.matchAll(/"(?:SKAdNetworkIdentifier|skadnetwork_id)"\s*:\s*"([^"\n]*)"/gi)) if (lacks(m[1])) bare(m[1].trim());
  for (const line of text.split(/\r?\n/)) {
    const v = line.trim().replace(/^["'\-*\s]+|["',;\s]+$/g, '');
    if (/^(?=.*\d)(?=.*[a-z])[a-z0-9]{10}$/i.test(v)) accept(v + SUFFIX, true);
  }
  const ids = [...counts.keys()];
  return {
    ids, total,
    duplicates: [...counts].filter(([, n]) => n > 1).map(([id, count]) => ({ id, count })),
    invalid: [...invalid].map(([value, why]) => ({ value, reason: why })),
    lowercased: [...lowercased], suffixed: [...suffixed],
    unusual: ids.filter((id) => id.length !== 10 + SUFFIX.length),
    commented: skipped.split(DELIMITERS).filter((t) => t.length > SUFFIX.length && t.toLowerCase().endsWith(SUFFIX)).length,
  };
}

export function compare(a, b) {
  const A = new Set(a), B = new Set(b);
  return { onlyA: a.filter((x) => !B.has(x)), onlyB: b.filter((x) => !A.has(x)), both: a.filter((x) => B.has(x)), all: [...new Set([...a, ...b])] };
}

export const sortIds = (ids) => [...ids].sort((x, y) => (x < y ? -1 : x > y ? 1 : 0));

const array = (ids, pad) => ids.length
  ? `${pad}<array>\n${ids.map((id) => `${pad}\t<dict>\n${pad}\t\t<key>SKAdNetworkIdentifier</key>\n${pad}\t\t<string>${id}</string>\n${pad}\t</dict>\n`).join('')}${pad}</array>`
  : `${pad}<array/>`;

export const FORMATS = {
  xml: { file: 'SKAdNetworkItems.xml', type: 'application/xml', make: (ids) => `<key>SKAdNetworkItems</key>\n${array(ids, '')}\n` },
  plist: { file: 'SKAdNetworkItems.plist', type: 'application/xml', make: (ids) => `<?xml version="1.0" encoding="UTF-8"?>\n<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">\n<plist version="1.0">\n<dict>\n\t<key>SKAdNetworkItems</key>\n${array(ids, '\t')}\n</dict>\n</plist>\n` },
  json: { file: 'SKAdNetworkItems.json', type: 'application/json', make: (ids) => JSON.stringify({ SKAdNetworkItems: ids.map((id) => ({ SKAdNetworkIdentifier: id })) }, null, 2) + '\n' },
  list: { file: 'skadnetwork-ids.json', type: 'application/json', make: (ids) => JSON.stringify(ids, null, 2) + '\n' },
  csv: { file: 'skadnetwork-ids.csv', type: 'text/csv', make: (ids) => 'SKAdNetworkIdentifier\n' + ids.map((id) => id + '\n').join('') },
};
export function exportIds(ids, format) {
  if (!Object.hasOwn(FORMATS, format)) throw new Error('Unknown format.');
  return FORMATS[format].make(ids);
}
