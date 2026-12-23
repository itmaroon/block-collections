const { test } = require('node:test');
const assert = require('node:assert/strict');
const path = require('node:path');
const sass = require('sass');
const { JSDOM } = require('jsdom');
const css = sass.compile(path.join(__dirname, '../src/blocks/design-group/editor.scss')).css;

test('a visible auth modal raises the entire nested pattern above sibling calendar layers', () => {
 const { window } = new JSDOM(`<style>
 .pattern {position:relative;z-index:1} .bar {position:relative;z-index:10}
 .modal-shell {position:fixed;z-index:2000} .calendar {position:relative;z-index:30}
 ${css}</style><div class="editor-styles-wrapper"><div class="wp-block pattern" id="pattern">
 <div class="itmar-wrap bar" id="bar"><div class="group_contents"><div class="itmar-wrap modal-shell" id="shell"><div class="wp-block" id="modal"></div></div></div></div>
 </div><div class="wp-block calendar" id="calendar"></div></div>`);
 const doc = window.document, modal = doc.getElementById('modal');
 const z = id => Number(window.getComputedStyle(doc.getElementById(id)).zIndex);
 assert(z('pattern') < z('calendar'));
 modal.setAttribute('data-itmar-editor-front-layer', 'true');
 assert(z('pattern') > z('calendar'), 'pattern stacking context must be raised too');
 assert(z('bar') > z('calendar'));
 assert(z('shell') >= z('bar'));
 modal.removeAttribute('data-itmar-editor-front-layer');
 assert.equal(z('pattern'), 1);
 assert.equal(z('bar'), 10);
 assert.equal(z('shell'), 2000);
});

test('editor preview stacking rules do not change the frontend', () => {
 const { window } = new JSDOM(`<style>.bar{position:relative;z-index:10}${css}</style><div class="itmar-wrap bar" id="bar"><div data-itmar-editor-front-layer="true"></div></div>`);
 assert.equal(window.getComputedStyle(window.document.getElementById('bar')).zIndex, '10');
});
