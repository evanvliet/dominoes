const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

test('new history stays at the bottom across consecutive renders', () => {
  const html = fs.readFileSync(path.join(__dirname, '../index.html'), 'utf8');
  const start = html.indexOf('function patchMiniHistory(');
  const end = html.indexOf('\nfunction startEdit(', start);
  assert.ok(start >= 0 && end > start);

  const list = {
    children: [],
    clientHeight: 40,
    _scrollTop: 0,
    get scrollHeight() { return this.children.length * 20; },
    get scrollTop() { return this._scrollTop; },
    set scrollTop(value) {
      this._scrollTop = Math.max(0, Math.min(value, this.scrollHeight - this.clientHeight));
    },
    replaceChildren(...children) { this.children = children; }
  };
  const container = { querySelector: () => list };
  const state = { records: [], gameOver: false, phase: 'play', shouldScrollHistory: true };
  const frames = [];
  const document = {
    querySelector: () => container,
    createElement: () => ({
      dataset: {},
      setAttribute() {},
      appendChild() {},
      append() {}
    })
  };
  const context = vm.createContext({ S: state, document, requestAnimationFrame: callback => frames.push(callback) });
  const deletableStart = html.indexOf('function isScoreDeletable(');
  const deletableEnd = html.indexOf('\nfunction recalcTotals(', deletableStart);
  vm.runInContext(html.slice(deletableStart, deletableEnd), context);
  const fitStart = html.indexOf('function fitHistoryRows(');
  const fitEnd = html.indexOf('\nfunction patchMiniHistory(', fitStart);
  vm.runInContext(html.slice(fitStart, fitEnd), context);
  vm.runInContext(html.slice(start, end), context);
  const entries = Array.from({ length: 5 }, (_, id) => ({ id, kind: 'score', points: 1 }));

  context.patchMiniHistory(entries);
  state.shouldScrollHistory = true;
  context.patchMiniHistory([...entries, { id: 5, kind: 'hand', scores: [1, 0] }]);
  context.patchMiniHistory([...entries, { id: 5, kind: 'hand', scores: [1, 0] }]);
  frames.forEach(callback => callback());
  assert.equal(list.scrollTop, list.scrollHeight - list.clientHeight);

  list.scrollTop = 0;
  context.patchMiniHistory(entries);
  frames.splice(0).forEach(callback => callback());
  assert.equal(list.scrollTop, 0);

  state.shouldScrollHistory = true;
  context.patchMiniHistory([...entries, { id: 6, kind: 'score', pending: true, points: 2 }]);
  frames.splice(0).forEach(callback => callback());
  assert.equal(list.scrollTop, list.scrollHeight - list.clientHeight);
});
