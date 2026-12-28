const CostModel = (() => {
  'use strict';
  const MAX_USERS = 100000;
  function defaults() {
    return {
      users: 1000, paid: 50, price: 4.99, period: 'monthly', platform: 'ios', fee: 15,
      ai: 0, hosting: 10, other: 0, annual: 99, setup: 0,
      rc: false, rcRate: 1, rcLimit: 2500, sw: false, swRate: 1, swLimit: 10000,
      attribution: 100, refund: 0, churn: 0, cac: 0, freeUse: 1, paidUse: 1,
      goal: 1000, rows: [], streams: []
    };
  }

  function check(ok, field) {
    if (!ok) throw new TypeError(`Invalid ${field}`);
  }
  function number(value, field, max = 1e8) {
    check(Number.isFinite(value) && value >= 0 && value <= max, field);
  }
  function table(rows, width, field) {
    check(Array.isArray(rows) && rows.length <= 30, field);
    for (const row of rows) {
      check(Array.isArray(row) && row.length === width, field);
      const name = row[0];
      check(typeof name === 'string' && name.trim() && name.length <= 48 &&
        !/[<>\x00-\x1f\x7f-\x9f\u202a-\u202e\u2066-\u2069]/.test(name), `${field} name`);
      for (let i = 1; i < width; i++) number(row[i], field, width === 3 && i === 2 ? 100 : 1e8);
    }
    return rows;
  }
  function parseRows(str) {
    check(typeof str === 'string' && str.length <= 30000, 'service JSON');
    const rows = table(JSON.parse(str), 7, 'rows');
    check(rows.length, 'empty import');
    return rows;
  }
  function validate(s) {
    check(s && typeof s === 'object' && !Array.isArray(s), 'state');
    for (const key of Object.keys(defaults())) check(Object.hasOwn(s, key), key);
    number(s.users, 'users', MAX_USERS);
    number(s.paid, 'paid', s.users);
    check(Number.isInteger(s.users) && Number.isInteger(s.paid), 'whole user counts');
    check(['monthly', 'annual', 'lifetime'].includes(s.period), 'period');
    check(['ios', 'android', 'web', 'mixed'].includes(s.platform), 'platform');
    for (const key of ['rc', 'sw']) check(typeof s[key] === 'boolean', key);
    for (const key of ['fee', 'rcRate', 'swRate', 'attribution', 'refund', 'churn']) number(s[key], key, 100);
    for (const key of ['price', 'ai', 'hosting', 'other', 'annual', 'setup', 'rcLimit', 'swLimit',
      'cac', 'freeUse', 'paidUse', 'goal']) number(s[key], key);
    table(s.rows, 7, 'rows');
    table(s.streams, 3, 'streams');
    return s;
  }

  // Use each input's decimal spelling, including scientific notation. All bill
  // components round half up, never via a binary floating point cent comparison.
  function decimal(n) {
    const [mantissa, exponent = '0'] = String(n).split('e');
    const [whole, fraction = ''] = mantissa.split('.');
    return [BigInt(whole + fraction), fraction.length - Number(exponent)];
  }
  const round = (n, d) => (n + d / 2n) / d; // nonnegative amounts only
  const dollars = cents => Number(cents) / 100;

  function model(s) {
    validate(s);
    const inputs = [...Object.keys(defaults()).map(k => s[k]),
      ...s.rows.flat(), ...s.streams.flat()].filter(Number.isFinite);
    const digits = Math.max(0, ...inputs.map(n => decimal(n)[1]));
    const scale = 10n ** BigInt(digits);
    function unit(n) {
      const [value, places] = decimal(n);
      return value * 10n ** BigInt(digits - places);
    }
    const pct = 100n * scale;
    const price = unit(s.price) * 100n;
    const months = s.period === 'annual' ? 12n : 1n;
    const fee = unit(s.fee), refund = unit(s.refund), attribution = unit(s.attribution);
    const rcRate = unit(s.rcRate), swRate = unit(s.swRate);
    const rcLimit = unit(s.rcLimit) * 100n, swLimit = unit(s.swLimit) * 100n;
    let extra = 0n, extraFees = 0n;
    for (const [, amount, rate] of s.streams) {
      const cents = round(unit(amount) * 100n, scale);
      extra += cents;
      extraFees += cents * unit(rate);
    }
    // Primary annual price is recognized monthly. Lifetime means new sales
    // this month. Streams are fixed monthly amounts with their own commission.
    const grossAt = p => round(price * BigInt(p), scale * months) + extra;
    const rcOn = gross => s.rc && gross * scale > rcLimit;
    const swOn = gross => s.sw && gross * attribution > swLimit * 100n;
    function sales(p) {
      const gross = grossAt(p);
      const commission = round((gross - extra) * fee + extraFees, pct);
      const refunds = round(gross * refund, pct);
      // Both fees apply to the full qualifying base, before refunds, not
      // just overage. Do not round attributed revenue before testing the cap.
      const rcFee = rcOn(gross) ? round(gross * rcRate, pct) : 0n;
      const swFee = swOn(gross) ? round(gross * attribution * swRate, pct * pct) : 0n;
      return {gross, commission, refunds, rcFee, swFee, net: gross - commission - refunds - rcFee - swFee};
    }

    // Operating amounts share a denominator (three decimal factors, annual
    // allocation and percent churn). Round the aggregate, not each meter.
    const cube = scale ** 3n, denominator = 12n * cube;
    const money = n => unit(n) * scale * scale;
    const fixed = 12n * (money(s.ai) + money(s.hosting) + money(s.other)) + money(s.annual);
    const replacement = unit(s.cac) * unit(s.churn) * scale * 12n;
    const meters = s.rows.map(([, base, limit, rate, free, paid, jump]) => {
      const f = unit(free) * unit(s.freeUse), d = unit(paid) * unit(s.paidUse);
      const allowance = unit(limit) * scale, baseCost = money(base), upgrade = money(jump), per = unit(rate);
      return {
        excess: (n, p) => BigInt(n - p) * f + BigInt(p) * d - allowance,
        cost: x => baseCost + (x > 0n ? x * per + upgrade : 0n)
      };
    });
    function operating(n, p, services) {
      // Numerator in cents. Expected churn replacements can be fractional.
      let total = fixed * 100n + replacement * BigInt(p);
      for (const meter of meters) {
        const cost = meter.cost(meter.excess(n, p));
        total += cost * 1200n;
        if (services) services.push(dollars(round(cost * 100n, cube)));
      }
      return total;
    }
    function bill(n, p) {
      const services = [];
      const {gross, commission, refunds, rcFee, swFee, net} = sales(p);
      const cost = round(operating(n, p, services), denominator);
      const profit = net - cost;
      return {gross: dollars(gross), commission: dollars(commission), refunds: dollars(refunds),
        rcFee: dollars(rcFee), swFee: dollars(swFee), operating: dollars(cost), profit: dollars(profit),
        margin: gross ? Number(profit) / Number(gross) * 100 : 0, services};
    }

    // Profit is NOT monotone. Split at every tier/fee cliff and at the point
    // where all users are paid. Within each piece unrounded profit is affine.
    function find(targets, grow) {
      const pending = new Map(targets.map(t => [t, (unit(t) * 100n + scale - 1n) / scale]));
      const hits = new Map();
      function segment(start, end, audience) {
        if (start > end || !pending.size) return;
        const cuts = new Set([start, end + 1]);
        function split(test) {
          let a = start, b = end;
          const initial = test(a);
          if (initial === test(b)) return;
          while (b - a > 1) {
            const mid = (a + b) >> 1;
            if (test(mid) === initial) a = mid;
            else b = mid;
          }
          cuts.add(b);
        }
        for (const meter of meters) split(p => meter.excess(audience(p), p) > 0n);
        if (s.rc) split(p => rcOn(grossAt(p)));
        if (s.sw) split(p => swOn(grossAt(p)));
        const edges = [...cuts].sort((a, b) => a - b);
        for (let i = 1; i < edges.length && pending.size; i++) {
          const lo = edges[i - 1], hi = edges[i] - 1;
          const base = operating(audience(lo), lo);
          const slope = hi === lo ? 0n : operating(audience(lo + 1), lo + 1) - base;
          const profit = p => sales(p).net - round(base + BigInt(p - lo) * slope, denominator);
          function visit(a, b, left, right) {
            if (!pending.size) return;
            // Gross rounding affects at most four deductions; together with
            // five independently rounded bills, error is <=5 cents per point.
            // Allow for error at both endpoints and interior before pruning.
            const ceiling = (left > right ? left : right) + 10n;
            let possible = false;
            for (const goal of pending.values()) if (goal <= ceiling) possible = true;
            if (!possible) return;
            if (b - a > 12) {
              const m = (a + b) >> 1;
              visit(a, m, left, profit(m));
              if (pending.size) visit(m + 1, b, profit(m + 1), right);
              return;
            }
            for (let p = a; p <= b && pending.size; p++) {
              const value = p === a ? left : p === b ? right : profit(p);
              for (const [target, cents] of pending) if (value >= cents) {
                hits.set(target, p);
                pending.delete(target);
              }
            }
          }
          visit(lo, hi, profit(lo), profit(hi));
        }
      }
      segment(0, s.users, () => s.users);
      if (grow) segment(s.users + 1, MAX_USERS, p => p);
      return targets.map(target => ({target, paid: hits.get(target) ?? null}));
    }
    return {bill, find};
  }

  function calculate(s) {
    const {bill, find} = model(s);
    return {...bill(s.users, s.paid), breakEven: find([0], false)[0].paid};
  }
  function scenarios(s) {
    const {bill} = model(s);
    return [100, 1000, 10000, 100000].map(users => {
      const paid = s.users ? Number(round(BigInt(users * s.paid), BigInt(s.users))) : 0;
      const {gross, profit, operating} = bill(users, paid);
      return {users, paid, gross, profit, operating};
    });
  }
  function goals(s) {
    return model(s).find([...new Set([1000, 3000, 5000, 10000, s.goal])], true);
  }
  return {calculate, scenarios, goals, validate, defaults, parseRows};
})();
