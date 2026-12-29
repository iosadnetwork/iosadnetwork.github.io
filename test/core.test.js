import test from 'node:test';
import assert from 'node:assert/strict';
import { extract, compare, exportIds, sortIds, FORMATS, MAX_INPUT } from '../core.js';
const A = 'example100.skadnetwork', B = 'example200.skadnetwork', C = 'example300.skadnetwork';

test('reads a mix of plist, JSON and plain text', () => {
  const r = extract(`<dict><key>SKAdNetworkIdentifier</key><string>${A}</string></dict>\n{"skadnetwork_ids":[{"id":1,"skadnetwork_id":"${B}"}]}\n- ${C}, and more.`);
  assert.deepEqual(r.ids, [A, B, C]); assert.deepEqual(r.invalid, []);
});
test('lowercases, removes duplicates and reports both', () => {
  const r = extract(`Example100.SKAdNetwork ${A}\n${A}`);
  assert.deepEqual(r.ids, [A]); assert.deepEqual(r.duplicates, [{ id: A, count: 3 }]); assert.deepEqual(r.lowercased, [A]); assert.equal(r.total, 3);
});
test('adds a missing ending only where the position is clear', () => {
  assert.deepEqual(extract('example100').ids, [A]);
  assert.deepEqual(extract('<key>SKAdNetworkIdentifier</key>\n <string>EXAMPLE100</string>').ids, [A]);
  assert.deepEqual(extract('{"SKAdNetworkIdentifier":"example100"}').suffixed, [A]);
  assert.deepEqual(extract('<key>Name</key><string>iphoneos26</string> we use example100 in prose').ids, []);
  assert.deepEqual(extract('<string>background</string>\nbackground\n1234567890').ids, []);
});
test('flags malformed values', () => {
  const why = (s) => extract(s).invalid[0]?.reason ?? '';
  assert.match(why('abc_123.skadnetwork'), /letters/);
  assert.match(why('example100.skadnetwork.skadnetwork'), /twice/);
  assert.match(why('com.app.example100.skadnetwork'), /extra text/);
  assert.match(why('exämple100.skadnetwork'), /letters/);
  assert.match(why('{"SKAdNetworkIdentifier":"nope"}'), /not an ad network ID/);
});
test('flags unusual length without dropping the ID', () => {
  const r = extract('abc123.skadnetwork'); assert.equal(r.ids.length, 1); assert.equal(r.unusual.length, 1);
});
test('ignores commented-out XML and counts it', () => {
  const r = extract(`<!-- <string>${A}</string> --><string>${B}</string><!-- open ${C}`);
  assert.deepEqual(r.ids, [B, C]); assert.equal(r.commented, 1);
});
test('strips invisible characters and handles sentence punctuation and escaped XML', () => {
  assert.deepEqual(extract(`\ufeffexam\u200bple100.skadnetwork. &lt;string&gt;${B}&lt;/string&gt;`).ids, [A, B]);
});
test('ignores the key name and a lone ending', () => {
  const r = extract('SKAdNetworkItems .skadnetwork SKAdNetwork'); assert.equal(r.total, 0); assert.deepEqual(r.invalid, []);
});
test('empty and huge input', () => {
  assert.deepEqual(extract('').ids, []);
  assert.throws(() => extract('x'.repeat(MAX_INPUT + 1)), /2 million/);
  const t = Date.now(); extract('<!--'.repeat(400000)); extract('<key>SKAdNetworkIdentifier</key>'.repeat(40000)); extract(' '.repeat(1900000)); extract('"'.repeat(1900000)+'x');
  assert.ok(Date.now() - t < 5000);
});
test('compares two lists', () => {
  assert.deepEqual(compare([A, B], [B, C]), { onlyA: [A], onlyB: [C], both: [B], all: [A, B, C] });
});
test('every export reads back to the same IDs', () => {
  for (const f of Object.keys(FORMATS)) { assert.deepEqual(extract(exportIds([A, B], f)).ids, [A, B], f); assert.equal(typeof exportIds([], f), 'string'); }
  assert.deepEqual(JSON.parse(exportIds([A], 'json')), { SKAdNetworkItems: [{ SKAdNetworkIdentifier: A }] });
  assert.match(exportIds([A], 'xml'), /^<key>SKAdNetworkItems<\/key>\n<array>\n\t<dict>\n\t\t<key>SKAdNetworkIdentifier<\/key>/);
  assert.throws(() => exportIds([], 'toString'));
});
test('sorts', () => assert.deepEqual(sortIds([C, A, B]), [A, B, C]));
