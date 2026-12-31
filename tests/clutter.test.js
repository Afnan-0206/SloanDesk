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
  assert.match(result.script, /if \(\$Apply\)/);
  assert.ok(result.script.includes("Invoke-TriageFile 'Owner''s $notes.txt' 'Documents' 'owner''s_$notes.txt'"));
  assert.ok(result.script.includes('Get-Item -LiteralPath $Path -Force'));
  assert.ok(result.script.includes('[IO.File]::Move($sourcePath, $targetPath)'));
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
  assert.ok(result.script.includes("' lead.txt'"));
});

test('script checks every directory component before moving and rejects reparse points', () => {
  const { script } = plan('invoice October.pdf');
  assert.ok(script.includes('$ancestor = $ancestor.Parent'));
  assert.ok(script.includes("foreach ($part in ($RelativeDirectory -split '/'))"));
  assert.ok(script.includes('Assert-TriageDirectory $current'));
  assert.ok(script.includes('$item.Attributes -band [IO.FileAttributes]::ReparsePoint'));
  assert.ok(script.includes('$sourceItem.Attributes -band [IO.FileAttributes]::ReparsePoint'));
  assert.ok(script.indexOf('Test-TriageDirectory $Directory -Create') < script.indexOf('[IO.File]::Move($sourcePath, $targetPath)'));
  assert.ok(script.includes("Invoke-TriageFile 'invoice October.pdf' 'Finance/Receipts' 'invoice_october.pdf'"));
});

test('Windows PowerShell: preview, apply, existing destination and junction rejection', { skip: process.platform !== 'win32' }, () => {
  const os = require('node:os');
  const { spawnSync } = require('node:child_process');
  const temp = fs.mkdtempSync(path.join(os.tmpdir(), 'sloandesk-triage-'));
  const root = path.join(temp, 'root');
  const outside = path.join(temp, 'outside');
  fs.mkdirSync(root);
  fs.mkdirSync(outside);
  const run = (input, apply = false) => spawnSync('powershell.exe', [
    '-NoProfile', '-NonInteractive', '-Command',
    '& {' + plan(input).script + '\n}' + (apply ? ' -Apply' : '')
  ], { cwd: root, encoding: 'utf8', timeout: 30000 });
  const ok = result => assert.equal(result.status, 0, result.stderr || String(result.error || result.stdout));
  try {
    const source = path.join(root, "Owner's $notes.txt");
    const target = path.join(root, 'Documents', "owner's_$notes.txt");
    fs.writeFileSync(source, 'original');
    ok(run("Owner's $notes.txt"));
    assert.equal(fs.existsSync(path.dirname(target)), false);
    assert.equal(fs.readFileSync(source, 'utf8'), 'original');
    ok(run("Owner's $notes.txt", true));
    assert.equal(fs.existsSync(source), false);
    assert.equal(fs.readFileSync(target, 'utf8'), 'original');
    fs.writeFileSync(source, 'new');
    ok(run("Owner's $notes.txt", true));
    assert.equal(fs.readFileSync(source, 'utf8'), 'new');
    assert.equal(fs.readFileSync(target, 'utf8'), 'original');

    const nested = path.join(root, 'Finance');
    fs.symlinkSync(outside, nested, 'junction');
    fs.writeFileSync(path.join(root, 'invoice.pdf'), 'blocked');
    for (const apply of [false, true]) {
      const result = run('invoice.pdf', apply);
      assert.notEqual(result.status, 0);
      assert.match(result.stderr, /Unsafe directory/);
      assert.equal(fs.readFileSync(path.join(root, 'invoice.pdf'), 'utf8'), 'blocked');
      assert.deepEqual(fs.readdirSync(outside), []);
    }
  } finally {
    fs.rmSync(temp, { recursive: true, force: true });
  }
});
