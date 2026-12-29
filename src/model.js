const CostModel = (() => {
  'use strict';
  const MAX_USERS = 10_000_000;
  function defaults() {
    return {
      users: 1000, paid: 50, price: 4.99, period: 'monthly', platform: 'ios', fee: 15,
      ai: 0, hosting: 10, other: 0, annual: 0, membership: 99, transaction: 0, setup: 0,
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
    for (const key of ['price', 'membership', 'transaction', 'ai', 'hosting', 'other', 'annual', 'setup', 'rcLimit', 'swLimit',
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
    const cycles = s.spread ? 1n : months;
    const web = s.platform === 'web';
    const transaction = web ? unit(s.transaction) * 100n : 0n;
    const billedAt = p => round(price * BigInt(p), scale * (months / cycles)) + extra;
    const rcOn = gross => s.rc && gross * scale > rcLimit;
    const swOn = gross => s.sw && gross * attribution > swLimit * 100n;
    const rcCharge = amount => rcOn(amount) ? round(amount * rcRate, pct) : 0n;
    const swCharge = amount => swOn(amount) ? round(amount * attribution * swRate, pct * pct) : 0n;
    const signed = (value, divisor) => value < 0n ? -round(-value, divisor) : round(value, divisor);
    function sales(p, details = false) {
      // Charge annual customers once. Apply the monthly provider threshold
      // to the renewal cohort, not the annual total of monthly subscriptions.
      const count = BigInt(p), billed = billedAt(p);
      const salesTotal = round(price * count, scale) + extra * months;
      const returned = round(salesTotal * refund, pct);
      const fees = (salesTotal - extra * months) * fee + extraFees * months;
      const store = round(fees * (web ? pct : pct - refund), pct * pct);
      const processing = price ? round(transaction * count, scale) : 0n;
      const rcTotal = (rcCharge(billed) + (cycles - 1n) * rcCharge(extra)) * (months / cycles);
      const swTotal = (swCharge(billed) + (cycles - 1n) * swCharge(extra)) * (months / cycles);
      const periodNet = salesTotal - returned - store - processing - rcTotal - swTotal;
      if (!details) return periodNet;
      const billing = s.rc || s.sw ? {
        eligible: dollars(s.rc ? billed : round(billed * attribution, pct)),
        invoice: dollars(s.rc ? rcCharge(billed) : swCharge(billed)),
      } : null;
      return {gross: round(salesTotal, months), commission: round(store + processing, months),
        refunds: round(returned, months), rcFee: round(rcTotal, months), swFee: round(swTotal, months),
        billing, periodNet, salesTotal};
    }

    // Operating amounts share a denominator (three decimal factors, annual
    // allocation and percent churn). Round the aggregate, not each meter.
    const cube = scale ** 3n, denominator = 12n * cube;
    const money = n => unit(n) * scale * scale;
    const fixed = 12n * (money(s.ai) + money(s.hosting) + money(s.other)) + money(s.annual) + money(s.membership);
    const replacement = unit(s.cac) * (s.period === 'lifetime' ? pct : unit(s.churn)) * scale * 12n;
    const meters = s.rows.map(([, base, limit, rate, free, paid, jump]) => {
      const f = unit(free) * unit(s.freeUse), d = unit(paid) * unit(s.paidUse);
      const allowance = unit(limit) * scale, baseCost = money(base), upgrade = money(jump), per = unit(rate);
      return {
        freeBound: (f * per * 100n * months + cube - 1n) / cube,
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
      const {gross, commission, refunds, rcFee, swFee, billing, periodNet, salesTotal} = sales(p, true);
      const cost = round(operating(n, p, services), denominator);
      const periodCost = round(operating(n, p) * months, denominator);
      const profit = signed(periodNet - periodCost, months);
      const annual = months === 12n ? {
        annualProfit: dollars(periodNet - periodCost), annualSales: dollars(salesTotal),
        billingMonth: dollars(cycles === 1n ? profit : periodNet - cost),
      } : {};
      return {...annual, ...(billing ? {billing} : {}), gross: dollars(gross), commission: dollars(commission), refunds: dollars(refunds),
        rcFee: dollars(rcFee), swFee: dollars(swFee), operating: dollars(cost), profit: dollars(profit),
        margin: gross ? Number(profit) / Number(gross) * 100 : 0, services};
    }

    // Profit is NOT monotone. Split at every tier/fee cliff and at the point
    // where all users are paid. Within each piece unrounded profit is affine.
    function find(targets) {
      const pending = new Map(targets.map(t => [t, (unit(t) * 100n + scale - 1n) / scale]));
      const hits = new Map();
      function segment(start, end, audience, scaled = false) {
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
        if (s.rc) split(p => rcOn(billedAt(p)));
        if (s.sw) split(p => swOn(billedAt(p)));
        const edges = [...cuts].sort((a, b) => a - b);
        for (let i = 1; i < edges.length && pending.size; i++) {
          const lo = edges[i - 1], hi = edges[i] - 1;
          const profit = p => sales(p) - round(operating(audience(p), p) * months, denominator);
          // Rounding projected audience up changes costs by at most one free
          // user's usage. Include that bound when pruning a linear segment.
          const slack = scaled ? meters.reduce((v, m) => v + m.freeBound, 0n) : 0n;
          function visit(a, b, left, right) {
            if (!pending.size) return;
            // Gross rounding affects at most four deductions; together with
            // five independently rounded bills, error is <=5 cents per point.
            // Allow for error at both endpoints and interior before pruning.
            const ceiling = (left > right ? left : right) + 12n + slack;
            let possible = false;
            for (const goal of pending.values()) if (goal * months <= ceiling) possible = true;
            if (!possible) return;
            if (b - a > 12) {
              const m = (a + b) >> 1;
              visit(a, m, left, profit(m));
              if (pending.size) visit(m + 1, b, profit(m + 1), right);
              return;
            }
            for (let p = a; p <= b && pending.size; p++) {
              const value = p === a ? left : p === b ? right : profit(p);
              for (const [target, cents] of pending) if (value >= cents * months) {
                hits.set(target, p);
                pending.delete(target);
              }
            }
          }
          // For flat or declining margins, avoid scanning millions of identical
          // rounding cycles. Only skip if every rounded component repeats
          // with an integral offset and no threshold changes in this segment.
          const left = profit(lo), right = profit(hi);
          if (hi - lo > 4096 && right <= left) {
            let step = 1n;
            function align(n, d) {
              let a = n * step, b = d;
              if (a < 0n) a = -a;
              while (b) [a, b] = [b, a % b];
              step *= d / a;
            }
            if (scaled) align(BigInt(s.users), BigInt(s.paid));
            align(price, scale); align(price * refund, scale * pct);
            align(price * fee * (web ? pct : pct - refund), scale * pct * pct);
            if (web) align(transaction, scale);
            if (s.rc || s.sw) align(price, scale * (months / cycles));
            if (s.rc) align(price * rcRate, scale * (months / cycles) * pct);
            if (s.sw) align(price * attribution * swRate, scale * (months / cycles) * pct * pct);
            if (step <= 4096n) {
              const next = lo + Number(step);
              const delta = (operating(audience(next), next) - operating(audience(lo), lo)) * months;
              step = 1n; // align the number of full cycles required by costs
              align(delta, denominator);
              const period = step * BigInt(next - lo);
              if (period <= 4096n && profit(lo + Number(period)) <= left) {
                const end = lo + Number(period) - 1;
                visit(lo, end, left, profit(end));
                continue;
              }
            }
          }
          visit(lo, hi, left, right);
        }
      }
      // Keep today's audience for lower targets. Growth keeps the observed
      // paid share, rounding audience up. With no sales, assume conversion
      // of existing users first, then one new user per additional sale.
      const audience = p => s.paid ? Math.max(s.users, Math.ceil(p * s.users / s.paid)) : Math.max(p, s.users);
      const pivot = s.paid || s.users;
      const cap = s.paid ? Math.floor(MAX_USERS * s.paid / s.users) : MAX_USERS;
      segment(0, pivot, audience);
      segment(pivot + 1, cap, audience, !!s.paid);
      return targets.map(target => {
        const paid = hits.get(target) ?? null;
        return {target, paid, audience: paid === null ? null : audience(paid)};
      });
    }
    return {bill, find};
  }

  function calculate(s) {
    const {bill, find} = model(s);
    return {...bill(s.users, s.paid), breakEven: find([0])[0].paid};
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
    return model(s).find([...new Set([1000, 3000, 5000, 10000, s.goal])]);
  }
  return {calculate, scenarios, goals, validate, defaults, parseRows};
})();