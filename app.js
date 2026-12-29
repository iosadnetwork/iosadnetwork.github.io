import { extract, compare, exportIds, sortIds, FORMATS } from './core.js';
const $ = (id) => document.getElementById(id);
const el = (t, text, cls) => { const e = document.createElement(t); if (text != null) e.textContent = text; if (cls) e.className = cls; return e; };
const count = (n, one, many = one + 's') => `${n.toLocaleString('en')} ${n === 1 ? one : many}`;
const SAMPLE_A = `<key>SKAdNetworkItems</key>
<array>
  <dict>
    <key>SKAdNetworkIdentifier</key>
    <string>Example100.SKAdNetwork</string>
  </dict>
</array>
["example200.skadnetwork", "example100.skadnetwork"]
example300
example_400.skadnetwork`;
const SAMPLE_B = 'example200.skadnetwork, example500.skadnetwork';
let sets = {}, chosen = [];

function names(list) { return list.slice(0, 5).join(', ') + (list.length > 5 ? ` and ${(list.length - 5).toLocaleString('en')} more` : ''); }
function side(k) {
  const v = $(k).value, tally = $('n' + k), ul = $('i' + k); ul.replaceChildren(); tally.textContent = '';
  if (!v.trim()) return [];
  let r; try { r = extract(v); } catch (e) { tally.textContent = e.message; return []; }
  tally.textContent = r.ids.length ? count(r.ids.length, 'unique ID') : 'No IDs found. Look for values that end in .skadnetwork.';
  const add = (t, cls) => ul.append(el('li', t, cls));
  for (const x of r.invalid.slice(0, 30)) add(`Left out ${x.value.slice(0, 80)}: ${x.reason}`, 'bad');
  if (r.invalid.length > 30) add(`and ${count(r.invalid.length - 30, 'more invalid value')}`, 'bad');
  if (r.duplicates.length) add(`Removed ${count(r.duplicates.reduce((n, d) => n + d.count - 1, 0), 'duplicate')}: ${names(r.duplicates.map((d) => d.id))}`);
  if (r.lowercased.length) add(`Changed to lowercase: ${names(r.lowercased)}`);
  if (r.suffixed.length) add(`Added .skadnetwork: ${names(r.suffixed)}`);
  if (r.unusual.length) add(`Unusual length, check for a copy error: ${names(r.unusual)}`);
  if (r.commented) add(`Skipped ${count(r.commented, 'ID')} inside XML comments`);
  return r.ids;
}
function render() {
  const a = side('a'), b = side('b'), c = compare(a, b), was = $('which').value, both = $('a').value.trim() && $('b').value.trim();
  sets = both ? { all: ['A and B combined', c.all], onlyB: ['Only in B, missing from A', c.onlyB], onlyA: ['Only in A', c.onlyA], both: ['In both lists', c.both], a: ['All of A', a], b: ['All of B', b] } : { all: ['All IDs', c.all] };
  $('which').replaceChildren(...Object.entries(sets).map(([k, [name, ids]]) => new Option(`${name} (${ids.length})`, k)));
  if (sets[was]) $('which').value = was;
  output();
}
function output() {
  chosen = sets[$('which').value][1]; if ($('sort').checked) chosen = sortIds(chosen);
  const has = chosen.length > 0;
  $('result').value = has ? exportIds(chosen, $('format').value) : '';
  $('copy').disabled = $('save').disabled = !has;
  $('summary').textContent = has ? `${count(chosen.length, 'ID')} in this export` : 'Nothing to export yet.';
}
let timer; for (const k of ['a', 'b']) $(k).oninput = () => { clearTimeout(timer); timer = setTimeout(render, $(k).value.length > 50000 ? 300 : 0); };
$('which').onchange = $('format').onchange = $('sort').onchange = output;
$('sample').onclick = () => { $('a').value = SAMPLE_A; $('b').value = SAMPLE_B; render(); };
$('clear').onclick = () => { $('a').value = $('b').value = ''; render(); $('a').focus(); };
$('copy').onclick = async () => { try { await navigator.clipboard.writeText($('result').value); $('copy').textContent = 'Copied'; } catch { $('result').select(); $('copy').textContent = 'Copy failed'; } setTimeout(() => { $('copy').textContent = 'Copy'; }, 1600); };
$('save').onclick = () => {
  const f = FORMATS[$('format').value], a = el('a'); a.href = URL.createObjectURL(new Blob([$('result').value], { type: f.type })); a.download = f.file; a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
};
render();
