// Run with node test.cjs. Exercise the standalone browser source, not a copy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(`${__dirname}/src/model.js`, 'utf8');
const {defaults, validate, parseRows, calculate, goals, scenarios} = vm.runInNewContext(`${source}\nCostModel`);
const blank = overrides => ({...defaults(), annual: 0, hosting: 0, fee: 0, ...overrides});
const bill = overrides => calculate(blank(overrides));
let count = 0;
function eq(actual, expected) {
  assert.deepEqual(structuredClone(actual), expected);
  count++;
}
function rejects(fn) { assert.throws(fn); count++; }

const demo = defaults();
assert.equal(validate(demo), demo);
eq(calculate(demo), {gross: 249.5, commission: 37.43, refunds: 0, rcFee: 0, swFee: 0,
  operating: 18.25, profit: 193.82, margin: 19382 / 24950 * 100, services: [], breakEven: 5});
eq(goals(demo).map(g => g.paid), [241, 712, 1184, 2362]);
demo.rows.push([]); demo.streams.push([]);
eq(defaults().rows, []); eq(defaults().streams, []);

// Regression examples from the original calculator.
const ai = ['AI', 0, 0, .01, 0, 1500, 0];
const plan = ['Traffic', 5, 100, .1, 1, 1, 10];
const viral = bill({users: 1, paid: 1, rows: [ai]});
eq(viral.operating, 15); eq(viral.profit, -10.01); eq(viral.breakEven, 0);
eq(bill({rows: [ai], hosting: 1}).breakEven, null);
for (const [users, cost, first] of [[0, 5, null], [100, 5, 2], [101, 15.1, 4]]) {
  const r = bill({users, paid: 0, rows: [plan]});
  eq(r.operating, cost); eq(r.breakEven, first);
}
eq(bill({users: 100, paid: 0, rows: [plan], freeUse: 2}).operating, 25);
eq(bill({users: 3, paid: 3, rows: [['A', 3, 1, 0, 0, 1, 20]]}).breakEven, 1);
eq(bill({paid: 10, fee: 15}).profit, 42.41);
const original = calculate({...defaults(), rows: [['Database', 0, 1000, 0, 1, 1, 20],
  ['Storage', 0, 10, .02, .01, .05, 0], ['Traffic', 0, 100, .1, .1, .4, 0],
  ['AI', 0, 0, .01, 10, 150, 0], ['Auth', 0, 10000, .003, 1, 1, 0]]});
eq(original.operating, 189.79); eq(original.profit, 22.28); eq(original.breakEven, 43);

// Usage ties, aggregate rounding, declining usage, and decimal price ties.
eq(bill({users: 3, paid: 1, rows: [['A', 0, .3, 1, .1, .1, 12]]}).operating, 0);
eq(bill({users: 3, paid: 1, rows: [['A', 0, .3, 1, .1, .1000000001, 12]]}).operating, 12);
eq(bill({users: 10, paid: 3, freeUse: .5, paidUse: 2, rows: [['A', 2, 15, .5, 2, 3, 5]]}).services, [12]);
eq(bill({users: 10, paid: 0, price: 0, rows: [['A', 0, 3, 1, 1, 0, 10]]}).breakEven, 7);
eq(bill({rows: [['A', .004, 0, 0, 0, 0, 0], ['B', .004, 0, 0, 0, 0, 0]]}).operating, .01);
eq(bill({price: 1.005, paid: 1}).gross, 1.01);
eq(bill({price: 5e-8, users: 100000, paid: 100000}).gross, .01);
eq(bill({period: 'annual', price: 12.06, paid: 1, annual: .06}).profit, 1);
eq(bill({period: 'lifetime', price: 12, paid: 3, setup: 2500}).profit, 36);
eq(bill({users: 0, paid: 0, annual: 99, ai: 5, other: 1, hosting: 3}).operating, 17.25);
eq(bill({users: 0, paid: 0}).margin, 0);

const fees = {price: 10, paid: 10, fee: 15, refund: 10, churn: 5, cac: 7,
  streams: [['Ads', 20, 0], ['Sales', 80, 5]], rc: true, rcLimit: 199.99, rcRate: 2,
  sw: true, swLimit: 49.99, attribution: 25, swRate: 3};
const charged = bill(fees);
eq(charged.gross, 200); eq(charged.commission, 19); eq(charged.refunds, 20);
eq(charged.rcFee, 4); eq(charged.swFee, 1.5); eq(charged.operating, 3.5); eq(charged.profit, 152);
eq(bill({...fees, rcLimit: 200}).rcFee, 0); eq(bill({...fees, swLimit: 50}).swFee, 0);
eq(bill({...fees, sw: false, rc: false}).profit, 157.5);
eq(bill({...fees, attribution: 0, swLimit: 0}).swFee, 0);
const cliff = blank({price: 10, users: 500, paid: 500, rc: true, rcLimit: 1000, rcRate: 100, goal: 1001});
eq(goals(cliff).map(g => g.paid), [100, null, null, null, null]);
eq(calculate({...cliff, hosting: 1000}).breakEven, 100);
eq(goals(blank({price: .01, users: 0, paid: 0, goal: .001})).map(g => g.paid), [100000, null, null, null, 1]);
eq(goals(blank({price: 10, users: 50, paid: 0, rows: [['All', 0, 0, 1, 1, 1, 0]], goal: 40})).map(g => g.paid), [112, 334, 556, 1112, 9]);
eq(goals(blank({streams: [['A', 1000, 0]]}))[0].paid, 0);
eq(scenarios(blank({users: 200, paid: 1, price: 2, streams: [['A', 5, 20]]}))[0],
  {users: 100, paid: 1, gross: 7, profit: 6, operating: 0});
eq(scenarios(blank({users: 0, paid: 0})).map(r => r.paid), [0, 0, 0, 0]);
eq(scenarios(blank({users: 20000, paid: 145})).map(r => r.paid), [1, 7, 73, 725]);

// Compare the segmented search with a separate exhaustive integer-cent oracle.
for (let i = 1; i <= 80; i++) {
  const s = blank({users: 200, paid: 10, price: i + 1, fee: i, hosting: i * 8, goal: i * 10,
    rc: true, rcLimit: i * 50, rcRate: 10, sw: true, swLimit: i * 70, swRate: 5,
    attribution: 50, rows: [['Meter', 0, 300, 1, i % 5, i % 3, 600]]});
  function first(target, max) {
    for (let p = 0; p <= max; p++) {
      const units = Math.max(200 - p, 0) * (i % 5) + p * (i % 3);
      const cost = s.hosting + (units > 300 ? units - 300 + 600 : 0);
      const gross = p * s.price;
      const net = gross * (100 - i) - (gross > s.rcLimit ? gross * 10 : 0) -
        (gross > 2 * s.swLimit ? Math.round(gross * 2.5) : 0);
      if (net >= (cost + target) * 100) return p;
    }
    return null;
  }
  eq(calculate(s).breakEven, first(0, 200));
  for (const g of goals(s)) eq(g.paid, first(g.target, 100000));
}

for (const key of Object.keys(defaults())) {
  const s = defaults(); delete s[key];
  rejects(() => validate(s)); rejects(() => validate({...s, [key]: null}));
}
for (const invalid of [{users: 100001}, {users: 5}, {paid: 1.2}, {paid: -1}, {users: 50.5},
  {fee: 101}, {refund: -1}, {rc: 1}, {sw: 'false'}, {price: NaN}, {cac: Infinity}, {goal: '1'},
  {period: 'daily'}, {platform: 'other'}, {streams: [['A', 1, 101]]}, {streams: [['', 1, 1]]},
  {rows: [Array(7)]}, {rows: Array(31).fill(ai)}, {streams: Array(31).fill(['A', 1, 0])}]) {
  rejects(() => calculate({...defaults(), ...invalid}));
}
eq(parseRows(JSON.stringify([ai, plan])), [ai, plan]);
for (const invalid of ['[]', 'null', 'not JSON', ' '.repeat(30001), JSON.stringify(Array(31).fill(ai)),
  ...[null, false, -1, '2', 1e9].map(x => JSON.stringify([['bad', x, 0, 0, 0, 0, 0]])),
  ...[' ', '<b>', 'a\n', 'x\u202e', 'x'.repeat(49)].map(x => JSON.stringify([[x, 0, 0, 0, 0, 0, 0]]))]) {
  rejects(() => parseRows(invalid));
}
// Exercise the actual edit and save handlers with a minimal offline DOM.
const panel = fs.readFileSync(`${__dirname}/src/panel.html`, 'utf8');
const ui = fs.readFileSync(`${__dirname}/src/ui.js`, 'utf8');
const element = () => ({children: [], add() {}, append(child) { this.children.push(child); },
  replaceChildren() { this.children = []; }});
const ids = Object.fromEntries([...panel.matchAll(/id="(\w+)"/g)].map(m => [m[1], element()]));
const root = {querySelector: selector => ids[selector.slice(1)]};
let redraw, saved;
vm.runInNewContext(`${source}\n${ui}`, {
  document: {querySelector: () => root, createElement: element}, Option: function() {},
  clearTimeout() {}, setTimeout(fn) { redraw = fn; },
  localStorage: {getItem() {}, setItem(key, value) { saved = JSON.parse(value); }},
});
function edit(group, index, value) {
  const input = ids[group].children[index].children[0];
  input.value = value;
  input.oninput();
}
for (const key of ['rc', 'sw']) {
  ids[key].checked = true; ids[key].onchange();
  edit(key + 'Fields', 0, '');
  edit(key + 'Fields', 1, '123');
  if (key === 'sw') edit('swFields', 2, '101');
  redraw(); eq(ids.results.hidden, true);
  ids[key].checked = false; ids[key].onchange();
  ids.name.value = 'Test'; saved = undefined;
  ids.save.onclick(); // Save before the debounced redraw.
  eq(saved?.[key + 'Rate'], defaults()[key + 'Rate']);
  eq(saved[key + 'Limit'], 123);
  eq(saved.attribution, defaults().attribution);
  redraw(); eq(ids.results.hidden, false);
}
// The goal editor must sit outside the container hidden on every edit.
assert.match(panel, /id="results"[\s\S]*?<div id="bill"><\/div>\s*<\/details>\s*<\/div>[\s\S]*?id="target"/);
edit('target', 0, ''); redraw(); eq(ids.goals.hidden, true);
edit('target', 0, '321'); redraw(); eq(ids.goals.hidden, false);
eq(ids.goals.children.at(-1).children[0].textContent, '$321.00');
console.log(`${count} financial, projection, search, validation and UI checks passed`);
