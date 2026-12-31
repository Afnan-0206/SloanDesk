const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Load actual production script without initializing browser features.
const sandbox = { document: { addEventListener() {} } };
vm.createContext(sandbox);
vm.runInContext(fs.readFileSync(path.join(__dirname, '../app.js'), 'utf8'), sandbox);
const plan = input => JSON.parse(JSON.stringify(sandbox.buildClutterPlan(input)));

test('classifies valid files with production logic', () => {
  const result = plan('Screenshot A.png\ninvoice October.pdf\nlogs.tar.gz');
  assert.deepEqual(result.entries.map(e => e.targetDir), ['Screenshots/2026', 'Finance/Receipts', 'Archives']);
  assert.equal(result.warnings.length, 0);
});
test('uses preview by default and quotes literal filename data', () => {
  const result = plan("Owner's $notes.txt");
  assert.match(result.script, /param\(\[switch\]\$Apply\)/);
  assert.match(result.script, /elseif \(\$Apply\)/);
  assert.ok(result.script.includes("'./Owner''s $notes.txt'"));
  assert.ok(result.script.includes("Move-Item -LiteralPath"));
  assert.ok(result.script.includes("Test-Path -LiteralPath './Documents/owner''s_$notes.txt'"));
});
test('rejects paths and non-portable filename inputs', () => {
  const result = plan('../other.txt\nfolder/document.pdf\nC:\\notes.txt\nCON.txt\nends.\nvalid.txt');
  assert.equal(result.entries.length, 1);
  assert.equal(result.entries[0].file, 'valid.txt');
  assert.equal(result.warnings.length, 5);
});
test('skips normalized destination collisions and duplicates', () => {
  const result = plan('Budget Report.pdf\nbudget_report.pdf\nBUDGET REPORT.pdf');
  assert.equal(result.entries.length, 1);
  assert.equal(result.warnings.length, 2);
});

test('preserves meaningful filename whitespace and rejects ambiguous quoting', () => {
  const result = plan("trailing.txt \n lead.txt\nsmart’quote.txt\nsmart“quote.txt\nvisually\u202eambiguous.txt");
  assert.deepEqual(result.entries.map(e => e.file), [' lead.txt']);
  assert.equal(result.warnings.length, 4);
  assert.ok(result.script.includes("'./ lead.txt'"));
});
