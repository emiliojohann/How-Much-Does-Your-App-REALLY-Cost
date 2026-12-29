const root = document.querySelector("#app-cost"),
  $ = (id) => root.querySelector("#" + id),
  M = CostModel;
const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }),
  money = (n) => usd.format(n),
  num = (n) => n.toLocaleString("en-US");
function rateLabel(paid, users) {
  if (paid > 0 && paid * 100000 < users) return "<0.001%";
  if (paid < users && (users - paid) * 100000 < users) return ">99.999%";
  return num(100 * paid / users) + "%";
}
let state = M.defaults(),
  timer;
function node(tag, parent, text) {
  const el = document.createElement(tag);
  parent.append(el);
  if (text !== undefined) el.textContent = text;
  return el;
}
function field(parent, label, value, change, options) {
  const wrap = node("label", parent, label),
    el = node(options ? "select" : "input", wrap);
  if (options) {
    for (const [key, v] of Object.entries(options)) el.add(new Option(v, key));
  } else if (typeof value === "string") {
    el.type = "text";
    el.maxLength = 48;
  } else {
    el.type = "number";
    el.min = "0";
    el.step = "any";
    el.required = parent !== $("more");
    el.inputMode = "decimal";
  }
  el.value = Number.isNaN(value) ? "" : (value ?? "");
  el.oninput = () => {
    change(
      el.validity?.badInput ? NaN : el.type === "number"
        ? el.value === ""
          ? null
          : Number(el.value)
        : el.value,
    );
    edited();
    if (options) {
      clearTimeout(timer);
      draw();
    }
  };
  return el;
}
function fields(id, spec) {
  const p = $(id);
  p.replaceChildren();
  for (const [key, label, options] of spec)
    field(
      p,
      label,
      state[key],
      (v) => {
        if (key === "platform") {
          platformEdits.set(state.platform, { preset: state.preset, customRate: state.customRate });
          Object.assign(state, platformEdits.get(v) ?? { preset: "15", customRate: 15 });
          state.platform = v;
          fillIncome();
        } else if (key === "preset") {
          state.preset = v;
          fillProcessor();
        } else if (key === "period") {
          state.period = v;
          fillIncome();
          fillMore();
        } else {
          state[key] = id === "more" ? (v ?? 0) : v;
        }
      },
      options,
    );
}
const platformEdits = new Map();
const usesPlay = (platform) => platform === "android" || platform === "mixed";
const usesApple = p => p === "ios" || p === "mixed";
function fillProcessor() {
  const web = state.platform === "web";
  $("processor").hidden = !web && state.preset !== "custom";
  fields("processor", web ? [
    ["webRate", "Processor fee (%)"], ["fixedFee", "Per transaction ($)"],
  ] : state.preset === "custom" ? [["customRate", "Effective rate (%)"]] : []);
  $("refundHint").textContent = web
    ? "Assumes your processor keeps both fees on refunds."
    : "Store commission is calculated after refunds.";
}
function fillMore() {
  const once = state.period === "lifetime";
  fields("more", [
    ["otherAnnual", "Other yearly costs ($)"],
    ["refund", "Sales refunded (%)"],
    ["churn", "Customers lost (%/mo)"],
    ["cac", "Per new customer ($)"],
    ["freeCost", "Per free user ($/mo)"],
    ["paidCost", "Per paid user ($/mo)"],
  ]);
  $("more").children[2].hidden = once;
  $("more").children[2].children[0].disabled = once;
  $("optionalHint").textContent = "Enter only extra costs. Yearly costs are divided by 12. " + (once
    ? "Acquisition cost applies to each new sale. Include ongoing costs for past buyers in Other, not per-user costs."
    : "Acquisition cost applies to replacing lost customers, not growing your audience.");
}
$("registered").onchange = () => {
  if (!usesPlay(state.platform)) return;
  clearTimeout(timer);
  $("status").textContent = "Edited";
  draw();
};
function fillIncome() {
  $("playOption").hidden = !usesPlay(state.platform);
  $("storeNote").hidden = state.platform === "web";
  $("storeNote").textContent = {
    ios: "Apple membership included: $99/year ($8.25/month).",
    android: "Google Play: $25 once per developer account. No annual fee.",
    mixed: "Apple included: $99/year ($8.25/month). Google Play: $25 once per developer account.",
    web: "",
  }[state.platform];
  const once = state.period === "lifetime";
  const web = state.platform === "web";
  fields("income", [
    [
      "platform",
      "Platform",
      {
        ios: "App Store",
        android: "Google Play",
        mixed: "Both / blended",
        web: "Web",
      },
    ],
    [
      "period",
      "Billing",
      {
        monthly: "Monthly",
        annual: "Annual",
        lifetime: "Lifetime / new sales",
      },
    ],
    ["users", "Monthly active users"],
    ["paid", once ? "New sales per month" : "Paying customers"],
    ["price", once ? "Lifetime price ($)" : state.period === "annual" ? "Yearly price ($)" : "Monthly price ($)"],
    ["preset", "Store fee", web ? {15: "Not applicable"} : {15: "15%", 30: "30%", custom: "Custom"}],
  ]);
  $("income").children[5].children[0].disabled = web;
  fillProcessor();
}
$("spread").onchange = () => {
  state.spread = $("spread").checked;
  edited();
  clearTimeout(timer);
  draw();
};
function hint() {
  const annual = state.period === "annual";
  $("timing").hidden = !annual;
  $("feesHint").textContent = annual ? (state.spread
    ? "Estimates equal monthly collections across the year."
    : "Assumes all annual payments arrive in one month. Monthly results are averages.") : "";
  $("setupLabel").textContent = annual && !state.spread ? "Billing month after setup" : "This month after setup";
}
function paint(s, label) {
  state = { ...s, freeCost: 0, paidCost: 0, otherAnnual: 0, preset: "15", customRate: 15, webRate: 0, fixedFee: 0 };
  $("spread").checked = false;
  platformEdits.clear();
  $("registered").checked = false;
  fillIncome();
  fields("fixed", [
    ["ai", "AI ($)"],
    ["hosting", "Hosting & database ($)"],
    ["other", "Other ($)"],
  ]);

  fillMore();
  for (const k of ["rc", "sw"]) {
    const spec = k === "sw" ? [["attribution", "Attributed sales (%)"]] : [];
    const basis = k === "rc" ? "tracked" : "paywall-attributed";
    $(k + "LimitNote").textContent = `Free up to $${num(state[k + "Limit"])}/month, then 1% of all ${basis} revenue.`;
    fields(k + "Fields", spec);
    $(k).checked = state[k];
    $(k + "Box").hidden = !state[k];
    $(k).onchange = () => {
      const other = k === "rc" ? "sw" : "rc";
      if ($(k).checked && state[other]) {
        $(other).checked = false;
        $(other).onchange();
      }
      state[k] = $(k).checked;
      $(k + "Box").hidden = !state[k];
      // Repair hidden inputs immediately, before the next draw.
      if (!state[k]) {
        const defaults = M.defaults();
        for (const [key] of spec) {
          const value = state[key];
          if (!Number.isFinite(value) || value < 0 || value > 100)
            state[key] = defaults[key];
        }
        fields(k + "Fields", spec);
      }
      edited();
    };
  }
  $("status").textContent = label;
  hint();
  draw();
}
function showOutputs(visible) {
  for (const id of ["results", "targets"]) $(id).hidden = !visible;
}
function edited() {
  $("status").textContent = "Edited";
  hint();
  clearTimeout(timer);
  timer = setTimeout(draw, 120);
}
function pair(parent, label, value) {
  const box = node("div", parent);
  box.className = "pair";
  node("span", box, label);
  return node("strong", box, value);
}
function draw() {
  const web = state.platform === "web", once = state.period === "lifetime", yearly = state.period === "annual";
  const s = { ...state,
    fee: web ? state.webRate : state.preset === "custom" ? state.customRate : Number(state.preset),
    transaction: web ? state.fixedFee : 0,
    annual: state.otherAnnual, membership: usesApple(state.platform) ? 99 : 0,
    churn: once ? 0 : state.churn,
    rows: [["Usage", 0, 0, 1, state.freeCost, state.paidCost, 0]] };
  $("usage").textContent = "";
  const registration = usesPlay(s.platform) && !$("registered").checked ? 25 : 0;
  $("playFee").textContent = money(registration);
  $("mix").textContent = "";
  $("error").textContent = "";
  try {
    M.validate(s);
  } catch (e) {
    showOutputs(false);
    $("thisMonth").textContent = "—";
    $("error").textContent =
      s.paid > s.users
        ? "Paying customers cannot exceed active users."
        : "Check all fields, including Optional settings. Enter nonnegative values, whole user counts up to 10,000,000 and percentages from 0 to 100. Use zero only for known zero costs.";
    return;
  }
  const a = M.calculate(s);
  const setup = s.setup + registration;
  $("thisMonth").textContent = money((a.billingMonth ?? a.profit) - setup);
  $("mix").textContent = s.users
    ? `${once ? "New sales / active users" : "Conversion rate"}: ${rateLabel(s.paid, s.users)}`
    : "";
  const salesLabel = n => num(n) + (n === 1 ? " sale" : " sales");
  const cards = $("cards");
  cards.replaceChildren();
  const total = a.gross - a.profit;
  pair(cards, yearly ? "Avg. monthly sales" : "Gross sales", money(a.gross));
  pair(cards, yearly ? "Avg. fees & costs" : "Fees & costs", money(total));
  pair(
    cards,
    "Break-even",
    a.breakEven == null ? "Not reached by 10M users" : once ? salesLabel(a.breakEven) : num(a.breakEven) + " paid",
  );
  pair(cards, yearly ? "Avg. monthly profit" : "Monthly profit", money(a.profit)).className =
    a.profit < 0 ? "negative" : "positive";
  pair(cards, "Profit margin", a.gross ? `${((100 * a.profit) / a.gross).toFixed(1)}%` : "—");
  pair(cards, yearly ? "Annual profit" : once ? "Projected annual profit" : "Annualized profit", money(a.annualProfit ?? a.profit * 12));
  $("insight").textContent = [
    a.profit < 0 ? "Your sales do not cover these costs." : "",
    yearly && !s.spread ? `Billed upfront: ${money(a.annualSales)}.${usesPlay(s.platform) ? "" : ` Billing month after costs: ${money(a.billingMonth)}.`}` : "",
    once ? "Projection assumes the same number of new sales each month." : "",
    a.billing
      ? `${s.rc ? "RevenueCat" : "Superwall"}: ${money(a.billing.eligible)} ${s.rc ? "tracked" : "attributed"} in the billing month · ${money(a.billing.invoice)} fee.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  if (a.services[0] > 0) $("usage").textContent = `User costs: ${money(a.services[0])}/month.`;
  $("goals").replaceChildren();
  for (const g of M.goals(s)) {
    pair($("goals"), "$" + num(g.target), g.paid == null ? "Not met by 10M users" : once ? salesLabel(g.paid) : num(g.paid) + " paying");
    if (g.paid != null && s.paid) node("small", $("goals").children[$("goals").children.length - 1], `${num(g.audience)} active ${g.audience === 1 ? "user" : "users"}`);
  }
  $("goalNote").textContent = (s.paid
    ? `Growth assumes your current ${once ? "sales" : "conversion"} rate.`
    : "No sales yet. Estimates convert existing users first, then add buyers only.") +
    " Estimates stop at 10 million active users." +
    (s.rc || s.sw ? " Crossing a fee threshold can temporarily lower profit." : "");
  showOutputs(true);
}
let pinned = false;
function showHelp(open) {
  if (!open) pinned = false;
  $("goalNote").hidden = !open;
  $("goalInfo").setAttribute("aria-expanded", String(open));
}
$("goalHelp").onpointerenter = e => { if (e.pointerType === "mouse") showHelp(true); };
$("goalHelp").onpointerleave = () => { if (!pinned) showHelp(false); };
$("goalInfo").onclick = () => { pinned = !pinned; showHelp(pinned); };
$("goalInfo").onblur = () => showHelp(false);
document.addEventListener("pointerdown", e => {
  if (!$("goalNote").hidden && !$("goalHelp").contains(e.target)) showHelp(false);
});
document.addEventListener("keydown", e => { if (e.key === "Escape") showHelp(false); });
$("demo").onclick = () => paint(M.defaults(), "Editable example");
$("clear").onclick = () =>
  paint(
    {
      ...M.defaults(),
      users: 0,
      paid: 0,
      price: 0,
      ai: 0,
      hosting: 0,
      other: 0,
      rows: [],
      streams: [],
    },
    "New estimate · Check the store rate",
  );
paint(state, "Editable example");