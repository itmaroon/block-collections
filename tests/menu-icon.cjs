const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const ts = require('typescript');
const moduleFixture = { exports: {} };
const source = fs.readFileSync(path.join(__dirname, '../src/blocks/design-group/menuIcon.ts'), 'utf8');
new Function('exports', ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText)(moduleFixture.exports);
const { menuIconVars } = moduleFixture.exports;

test('configured menu icon appearance is retained', () => {
 assert.deepEqual(menuIconVars({ icon_type: 'awesome', icon_name: 'f00d', icon_family: 'Font Awesome 6 Free', icon_size: '32px', icon_color: '#abc' }), {
  '--itmar-menu-icon': '"\\f00d"',
  '--itmar-menu-icon-family': '"Font Awesome 6 Free"',
  '--itmar-menu-icon-weight': '900',
  '--itmar-menu-icon-size': '32px',
  '--itmar-menu-icon-color': '#abc',
 });
});

test('partially configured menu icons retain a usable default size and color', () => {
 const defaults = menuIconVars();
 assert.deepEqual(menuIconVars({ icon_type: 'awesome' }), defaults);
 assert.equal(defaults['--itmar-menu-icon-size'], '24px');
 assert.equal(defaults['--itmar-menu-icon-color'], 'var(--itmar-content)');
});
