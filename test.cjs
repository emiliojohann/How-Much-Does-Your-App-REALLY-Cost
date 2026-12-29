// Run with node test.cjs. Exercise the standalone browser source, not a copy.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const source = fs.readFileSync(`${__dirname}/src/model.js`, 'utf8');
const {defaults, validate, parseRows, calculate, goals, scenarios} = vm.runInNewContext(`${source}\nCostModel`);
const blank = overrides => ({...defaults(), membership: 0, annual: 0, hosting: 0, fee: 0, ...overrides});
const bill = overrides => calculate(blank(overrides));
let count = 0;
function eq(actual, expected) {
  assert.deepEqual(structuredClone(actual), expected);
  count++;
}
function rejects(fn) { assert.throws(fn); count++; }

const yearly = {period:'annual', paid:50, price:60, rc:true};
eq(bill(yearly).rcFee, 2.5);
eq(bill(yearly).profit, 247.5);
eq(bill({...yearly, spread:true}).rcFee, 0);
eq(bill({...yearly, price:50}).rcFee, 0);
eq(bill({...yearly, price:240, rc:false, sw:true}).swFee, 10);
eq(bill({...yearly, price:240, rc:false, sw:true, attribution:50}).swFee, 0);
eq(bill({period:'monthly', price:5, paid:50, rc:true}).rcFee, 0);
eq(bill({platform:'web',fee:3,transaction:.3,price:10,paid:10,refund:10}).profit,84);
eq(bill({fee:15,price:10,paid:10,refund:10}).profit,76.5);
eq(bill({period:'annual',price:99.99,paid:1}).annualProfit,99.99);
eq(bill({...yearly,fee:15,hosting:10}).billingMonth,2510);
eq(bill({...yearly,fee:15,hosting:10,spread:true}).billingMonth,202.5);
eq(bill({period:'lifetime',price:10,paid:5,churn:80,cac:2}).profit,40);
eq(bill({users:10, paid:1, hosting:100, price:5, fee:15}).breakEven,24);
const growth = blank({users:100,paid:10,price:10,rows:[['Usage',0,0,1,0.5,1,0]]});
eq(goals(growth)[0].paid,223);
eq(goals(growth)[0].audience,2230);
eq(bill({period:'annual',paid:1,price:60,platform:'web',transaction:0.3,fee:3}).annualProfit,57.9);
eq(bill({paid:1,price:100,fee:30,refund:100}).commission,0);
eq(bill({price:10,paid:50,hosting:0,annual:120,membership:99}).operating,18.25);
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
for (const [users, cost, first] of [[0, 5, 2], [100, 5, 2], [101, 15.1, 4]]) {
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
eq(charged.gross, 200); eq(charged.commission, 17.1); eq(charged.refunds, 20);
eq(charged.rcFee, 4); eq(charged.swFee, 1.5); eq(charged.operating, 3.5); eq(charged.profit, 153.9);
eq(bill({...fees, rcLimit: 200}).rcFee, 0); eq(bill({...fees, swLimit: 50}).swFee, 0);
eq(bill({...fees, sw: false, rc: false}).profit, 159.4);
eq(bill({...fees, attribution: 0, swLimit: 0}).swFee, 0);
const cliff = blank({price: 10, users: 500, paid: 500, rc: true, rcLimit: 1000, rcRate: 100, goal: 1001});
eq(goals(cliff).map(g => g.paid), [100, null, null, null, null]);
eq(calculate({...cliff, hosting: 1000}).breakEven, 100);
eq(goals(blank({price: .01, users: 0, paid: 0, goal: .001})).map(g => g.paid), [100000, 300000, 500000, 1000000, 1]);
eq(goals(blank({users:10000,paid:1,price:1}))[0].audience,10000000);
eq(goals(blank({users:10001,paid:1,price:1}))[0].paid,null);
eq(bill({users:10000000,paid:10000000,price:1}).gross,10000000);
rejects(() => bill({users:10000001}));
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
      const units = (Math.max(200, 20 * p) - p) * (i % 5) + p * (i % 3);
      const cost = s.hosting + (units > 300 ? units - 300 + 600 : 0);
      const gross = p * s.price;
      const net = gross * (100 - i) - (gross > s.rcLimit ? gross * 10 : 0) -
        (gross > 2 * s.swLimit ? Math.round(gross * 2.5) : 0);
      if (net >= (cost + target) * 100) return p;
    }
    return null;
  }
  eq(calculate(s).breakEven, first(0, 500000));
  for (const g of goals(s)) eq(g.paid, first(g.target, 500000));
}

for (const key of Object.keys(defaults())) {
  const s = defaults(); delete s[key];
  rejects(() => validate(s)); rejects(() => validate({...s, [key]: null}));
}
for (const invalid of [{users: 10000001}, {users: 5}, {paid: 1.2}, {paid: -1}, {users: 50.5},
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
// Exercise the actual edit handlers with a minimal offline DOM.
const panel = fs.readFileSync(`${__dirname}/src/panel.html`, 'utf8');
const ui = fs.readFileSync(`${__dirname}/src/ui.js`, 'utf8');
const element = () => ({children: [], setAttribute() {}, add() {}, append(child) { this.children.push(child); },
  replaceChildren() { this.children = []; }});
const ids = Object.fromEntries([...panel.matchAll(/id="(\w+)"/g)].map(m => [m[1], element()]));
const root = {querySelector: selector => ids[selector.slice(1)]};

let redraw;
vm.runInNewContext(`${source}\n${ui}`, {
  document: {addEventListener() {}, querySelector: () => root, createElement: element}, Option: function() {},
  clearTimeout() {}, setTimeout(fn) { redraw = fn; },
});
function edit(group, index, value) {
  const input = ids[group].children[index].children[0];
  input.value = value;
  input.oninput();
}
assert.match(panel, /id="goalNote"[^>]*hidden/);
assert.match(ids.goalNote.textContent, /10 million/);
eq(bill({users:10000000,paid:10000000,hosting:.01,fee:15,price:1,rows:[['Cost',0,0,1,0,.85,0]]}).breakEven,null);
eq(ids.rcFields.children.length, 0);
eq(ids.swFields.children.length, 1);
assert.match(ids.rcLimitNote.textContent, /2,500.*1%/);
assert.match(ids.swLimitNote.textContent, /10,000.*1%/);
ids.sw.checked = true; ids.sw.onchange(); edit('swFields',0,'101'); redraw(); eq(ids.results.hidden,true);
ids.sw.checked = false; ids.sw.onchange(); redraw(); eq(ids.results.hidden,false);
const bad = ids.more.children[5].children[0];
bad.validity = {badInput:true}; edit('more',5,''); redraw(); eq(ids.results.hidden,true);
bad.validity.badInput = false; edit('more',5,''); redraw(); eq(ids.results.hidden,false);
for (const key of ['rc', 'sw', 'rc']) {
  ids[key].checked = true; ids[key].onchange(); redraw();
  const other = key === 'rc' ? 'sw' : 'rc';
  eq(ids[other].checked, false);
  eq(ids[other + 'Box'].hidden, true);
  eq(ids[key + 'Box'].hidden, false);
}
assert.doesNotMatch(panel, /Save or load|Assumptions|↗|Download offline/);
assert.doesNotMatch(ui, /localStorage/);
assert.doesNotMatch(panel, /What if I go viral|Disclaimer:|id="projection"|<summary>How many paying/);
assert.match(panel, /Start fresh<\/button>\s*<a class="github" [^>]*aria-label="View on GitHub"[^>]*>\s*<svg[^>]*aria-hidden="true"/);
assert.doesNotMatch(panel, />GitHub<\/a>/);
ids.demo.onclick();
eq(ids.goals.children.length, 4);
eq(ids.goals.children[0].children[0].textContent, '$1,000');
eq(ids.goals.children[3].children[1].textContent, '2,362 paying');
assert.doesNotMatch(panel, /Your monthly bill|<section id="targets"|Estimated customers needed/);
eq(ids.cards.children.length, 6);
eq(ids.cards.children[4].children[1].textContent, '77.7%');
eq(ids.cards.children[5].children[1].textContent, '$2,325.84');
eq(ids.more.children.length, 6);
assert.doesNotMatch(panel, /id="(basic|advanced|extra|agent|bill|presets|streams)"/);
const baseBreakEven = ids.cards.children[2].children[1].textContent;
edit('more',4,'0.10'); edit('more',5,'0.50'); redraw();
eq(ids.cards.children[3].children[1].textContent, '$73.82');
assert.notEqual(ids.cards.children[2].children[1].textContent, baseBreakEven);
assert.notEqual(ids.goals.children[3].children[1].textContent, '2,362 paying');
edit('more',4,''); edit('more',5,''); redraw();
eq(ids.cards.children[3].children[1].textContent, '$193.82');
ids.demo.onclick();
const profit = () => ids.cards.children[3].children[1].textContent;
for (const [platform, annual, setup] of [['android',0,25],['mixed',99,25],['web',0,0],['ios',99,0]]) {
  edit('income',0,platform); redraw();
  eq(ids.more.children[0].children[0].value, 0);
  eq(ids.more.children[1].children[0].value, 0);
  eq(ids.storeNote.hidden, platform === 'web');
  eq(ids.income.children[5].children[0].disabled, platform === 'web');
  eq(ids.mix.textContent, 'Conversion rate: 5%');
  if (setup) {
    const monthly = profit();
    eq(ids.playFee.textContent, '$25.00');
    eq(ids.thisMonth.textContent, platform === 'android' ? '$177.07' : '$168.82');
    ids.registered.checked = true; ids.registered.onchange();
    eq(ids.results.hidden, false); eq(ids.targets.hidden, false);
    eq(ids.playFee.textContent, '$0.00');
    eq(ids.thisMonth.textContent, monthly); eq(profit(), monthly);
    ids.registered.checked = false; ids.registered.onchange();
    eq(ids.playFee.textContent, '$25.00');
  }
}
ids.demo.onclick(); edit('more',0,'120'); redraw(); eq(profit(),'$183.82');
edit('income',0,'android'); eq(profit(),'$192.07'); edit('income',0,'ios'); eq(profit(),'$183.82');
edit('income',5,'30'); eq(profit(),'$146.40');
edit('income',5,'custom'); edit('processor',0,'20'); redraw(); eq(profit(),'$171.35');
edit('income',0,'web'); edit('processor',0,'3'); edit('processor',1,'0.30'); redraw(); eq(profit(),'$207.01');
edit('income',0,'ios'); eq(profit(),'$171.35');
ids.demo.onclick(); edit('income',0,'android'); edit('income',1,'annual'); edit('income',4,'60'); ids.rc.checked=true; ids.rc.onchange(); redraw();
eq(profit(),'$200.00'); eq(ids.thisMonth.textContent,'$2,485.00');
ids.demo.onclick(); edit('income',2,'10000000');
for (const [buyers, expected] of [[1,'<0.001%'],[99,'<0.001%'],[100,'0.001%'],[0,'0%'],[9999999,'>99.999%'],[10000000,'100%']]) {
  edit('income',3,String(buyers)); redraw();
  eq(ids.mix.textContent, 'Conversion rate: ' + expected);
}
console.log(`${count} financial, projection, search, validation and UI checks passed`);