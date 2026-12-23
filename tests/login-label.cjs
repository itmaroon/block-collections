const { test } = require('node:test');
const assert = require('node:assert/strict');
const ts = require('typescript');
const fs = require('node:fs');
const path = require('node:path');
const { JSDOM } = require('jsdom');
const moduleFixture = { exports: {} };
const source = fs.readFileSync(path.join(__dirname, '../src/blocks/design-title/loginLabel.ts'), 'utf8');
new Function('exports', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(moduleFixture.exports);
const { renderLoginLabel } = moduleFixture.exports;
const fallback = { login: 'Login', logout: 'Logout' };

test('login/logout switching preserves heading wrappers and original labels', () => {
  const dom = new JSDOM('<div><h4><strong>ログイン</strong><br>ログアウト</h4></div>');
  const control = dom.window.document.querySelector('div');
  renderLoginLabel(control, false, fallback);
  assert.equal(control.innerHTML, '<h4><strong>ログイン</strong></h4>');
  renderLoginLabel(control, true, fallback);
  assert.equal(control.innerHTML, '<h4>ログアウト</h4>');
  assert.equal(control.getAttribute('role'), 'button');
  assert.equal(control.tabIndex, 0);
  assert.equal(control.getAttribute('aria-label'), 'ログアウト');
  renderLoginLabel(control, false, fallback);
  assert.equal(control.textContent, 'ログイン');
});

test('single-line and empty labels have usable fallback text', () => {
  const dom = new JSDOM('<div><h3>Sign in</h3></div><div></div>');
  const [single, empty] = dom.window.document.querySelectorAll('div');
  renderLoginLabel(single, true, fallback);
  assert.equal(single.innerHTML, '<h3>Logout</h3>');
  renderLoginLabel(single, false, fallback);
  assert.equal(single.textContent, 'Sign in');
  renderLoginLabel(empty, false, fallback);
  assert.equal(empty.textContent, 'Login');
});
