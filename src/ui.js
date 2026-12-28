const root = document.querySelector("#app-cost"),
  $ = (id) => root.querySelector("#" + id),
  M = CostModel;
const usd = new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
  }),
  money = (n) => usd.format(n),
  num = (n) => n.toLocaleString("en-US");
let state = M.defaults(),
  timer;
function node(tag, parent, text) {
  const el = document.createElement(tag);
  parent.append(el);
  if (text !== undefined) el.textContent = text;
  return el;
}
function action(parent, label, fn) {
  const btn = node("button", parent, label);
  btn.onclick = fn;
  return btn;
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
    el.required = true;
    el.inputMode = "decimal";
  }
  el.value = value ?? "";
  el.oninput = () => {
    change(
      el.type === "number"
        ? el.value === ""
          ? null
          : Number(el.value)
        : el.value,
    );
    edited();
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
        state[key] = v;
        if (key === "platform") {
          state.fee = v === "web" ? 0 : 15;
          fillIncome();
        }
      },
      options,
    );
}
function fillIncome() {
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
    ["paid", "Paying customers"],
    ["price", "Price per billing period ($)"],
    ["fee", "Store or payment fee (%)"],
  ]);
}
function mode(advanced) {
  $("extra").hidden = !advanced;
  $("advanced").setAttribute("aria-pressed", String(advanced));
  $("basic").setAttribute("aria-pressed", String(!advanced));
  hint();
}
function hint() {
  const has =
    state.rows.length ||
    state.streams.length ||
    state.churn ||
    state.annual ||
    state.refund ||
    state.setup;
  $("feesHint").textContent = [
    state.rc || state.sw
      ? "Above the free limit, the fee applies to the full eligible revenue."
      : "",
    has && $("extra").hidden
      ? "Advanced settings still apply. Open Advanced for details."
      : "",
  ]
    .filter(Boolean)
    .join(" ");
}
$("basic").onclick = () => mode(false);
$("advanced").onclick = () => mode(true);
function rows(key) {
  const p = $(key);
  p.replaceChildren();
  state[key].forEach((row, i) => {
    const group = node("fieldset", p);
    node("legend", group, (key === "rows" ? "Service " : "Revenue ") + (i + 1));
    const grid = node("div", group);
    grid.className = "grid";
    const labels =
      key === "rows"
        ? [
            "Service",
            "Base ($/mo)",
            "Included units",
            "Extra unit ($)",
            "Units / free user",
            "Units / paid user",
            "Upgrade above limit ($)",
          ]
        : ["Name", "Monthly sales ($)", "Store fee (%)"];
    row.forEach((v, j) =>
      field(grid, labels[j], v, (value) => (row[j] = value)),
    );
    action(group, "Remove", () => {
      state[key].splice(i, 1);
      rows(key);
      edited();
    });
  });
}
function paint(s, label) {
  state = s;
  fillIncome();
  fields("fixed", [
    ["ai", "AI ($)"],
    ["hosting", "Hosting & database ($)"],
    ["other", "Other ($)"],
  ]);

  fields("more", [
    ["annual", "Annual dues ($)"],
    ["setup", "One-time setup ($)"],
    ["refund", "Refunds (%)"],
    ["churn", "Monthly churn (%)"],
    ["cac", "Acquisition per user ($)"],
    ["freeUse", "Free activity multiplier"],
    ["paidUse", "Paid activity multiplier"],
  ]);
  fields("target", [["goal", "Custom monthly profit ($)"]]);
  for (const k of ["rc", "sw"]) {
    const spec = [
      [k + "Rate", "Fee (%)"],
      [k + "Limit", "Free up to ($)"],
    ];
    if (k === "sw") spec.push(["attribution", "Attributed sales (%)"]);
    fields(k + "Fields", spec);
    $(k).checked = state[k];
    $(k + "Box").hidden = !state[k];
    $(k).onchange = () => {
      state[k] = $(k).checked;
      $(k + "Box").hidden = !state[k];
      // Repair hidden inputs immediately, even if saved before the next draw.
      if (!state[k]) {
        const defaults = M.defaults();
        for (const [key] of spec) {
          const value = state[key], max = key === k + "Limit" ? 1e8 : 100;
          if (!Number.isFinite(value) || value < 0 || value > max)
            state[key] = defaults[key];
        }
        fields(k + "Fields", spec);
      }
      edited();
    };
  }
  rows("streams");
  rows("rows");
  $("status").textContent = label;
  hint();
  draw();
}
function showOutputs(visible) {
  for (const id of ["results", "goals", "projection"]) $(id).hidden = !visible;
}
function edited() {
  $("status").textContent = "Edited · Not saved";
  hint();
  clearTimeout(timer);
  showOutputs(false);
  timer = setTimeout(draw, 120);
}
function pair(parent, label, value) {
  const box = node("div", parent);
  box.className = "pair";
  node("span", box, label);
  return node("strong", box, value);
}
function draw() {
  const s = state;
  $("mix").textContent = "";
  $("error").textContent = "";
  showOutputs(false);
  try {
    M.validate(s);
  } catch (e) {
    $("error").textContent =
      s.paid > s.users
        ? "Paying customers cannot exceed active users."
        : "Check all fields, including Advanced. Enter nonnegative values, whole user counts up to 100,000 and percentages from 0 to 100. Use zero only for known zero costs.";
    return;
  }
  const a = M.calculate(s);
  $("mix").textContent =
    `${num(s.users - s.paid)} free · ${num(s.paid)} paying · ${s.users ? ((100 * s.paid) / s.users).toFixed(2) : 0}% conversion`;
  const cards = $("cards");
  cards.replaceChildren();
  const total = a.operating + a.rcFee + a.swFee + a.refunds + a.commission;
  pair(cards, "Gross sales", money(a.gross));
  pair(cards, "Fees & costs", money(total));
  pair(
    cards,
    "Break-even",
    a.breakEven == null ? "Not reached" : num(a.breakEven) + " paid",
  );
  pair(cards, "Monthly profit", money(a.profit)).className =
    a.profit < 0 ? "negative" : "positive";
  $("insight").textContent = [
    a.gross ? `${((100 * a.profit) / a.gross).toFixed(1)}% margin` : "No sales",
    `${money(a.profit * 12)} annualized at this pace.`,
    a.profit < 0 ? "Your sales do not cover these costs." : "",
    s.setup ? `After setup this month: ${money(a.profit - s.setup)}.` : "",
    s.rc && a.gross <= s.rcLimit
      ? `RevenueCat: ${money(s.rcLimit - a.gross)} left before fees.`
      : "",
    s.sw && (a.gross * s.attribution) / 100 <= s.swLimit
      ? `Superwall: ${money(s.swLimit - (a.gross * s.attribution) / 100)} of attributed revenue left before fees.`
      : "",
  ]
    .filter(Boolean)
    .join(" ");
  const bill = $("bill");
  bill.replaceChildren();
  for (const [label, v] of [
    ["Store / payment fees", a.commission],
    ["Refunds", a.refunds],
    ["RevenueCat", a.rcFee],
    ["Superwall", a.swFee],
    ["AI", s.ai],
    ["Hosting & database", s.hosting],
    ["Other", s.other],
    ["Annual dues ÷ 12", s.annual / 12],
    ["Replacement acquisition", (s.churn * s.paid * s.cac) / 100],
    ...s.rows.map((r, i) => [r[0], a.services[i]]),
  ])
    pair(bill, label, money(v));
  $("goals").replaceChildren();
  for (const g of M.goals(s))
    pair(
      $("goals"),
      money(g.target),
      g.paid == null ? "Not reached" : num(g.paid) + " paying",
    );
  $("growth").replaceChildren();
  const t = node("table", $("growth")),
    head = node("tr", node("thead", t));
  for (const label of ["Users", "Paying", "Sales", "Profit"])
    node("th", head, label);
  const body = node("tbody", t);
  for (const row of M.scenarios(s)) {
    const tr = node("tr", body);
    for (const v of [
      num(row.users),
      num(row.paid),
      money(row.gross),
      money(row.profit),
    ])
      node("td", tr, v);
  }
  showOutputs(true);
}
for (const label of [
  "Supabase",
  "Firebase",
  "Cloudflare",
  "OpenAI",
  "Anthropic",
  "SMS",
  "Custom",
])
  action($("presets"), "+ " + label, () => {
    if (state.rows.length >= 30) return;
    state.rows.push([label, 0, 0, 0, 0, 0, 0]);
    rows("rows");
    edited();
    $("rows").lastChild.querySelector("input").focus();
  });
$("newStream").onclick = () => {
  if (state.streams.length >= 10) return;
  state.streams.push(["Additional plan", 0, 0]);
  rows("streams");
  edited();
};
$("demo").onclick = () => paint(M.defaults(), "Editable example · Not saved");
$("clear").onclick = () =>
  paint(
    {
      ...M.defaults(),
      users: 0,
      paid: 0,
      price: 0,
      annual: 0,
      ai: 0,
      hosting: 0,
      other: 0,
      rows: [],
      streams: [],
    },
    "New estimate · Check the store rate",
  );
$("copy").onclick = async () => {
  try {
    await navigator.clipboard.writeText($("prompt").value);
    $("agentMsg").textContent = "Copied.";
  } catch {
    $("prompt").select();
    $("agentMsg").textContent = "Select and copy the instructions above.";
  }
};
$("importRows").onclick = () => {
  try {
    const data = M.parseRows($("agent").value);
    state.rows = data;
    rows("rows");
    edited();
    $("agentMsg").textContent =
      "Usage rows replaced. Check for duplicate costs.";
  } catch {
    $("agentMsg").textContent = "Invalid service rows. No changes made.";
  }
};
const prefix = "app-cost:v1:";
function profiles() {
  const box = $("profiles");
  box.replaceChildren();
  try {
    for (const key of Object.keys(localStorage)
      .filter((k) => k.startsWith(prefix))
      .sort())
      box.add(new Option(key.slice(prefix.length), key));
  } catch {}
  if (!box.length) box.add(new Option("No saved profiles", ""));
}
function profile(fn) {
  return async () => {
    try {
      $("profileMsg").textContent = await fn();
    } catch {
      $("profileMsg").textContent =
        "Could not complete that action. Check inputs, file format and browser storage.";
    }
  };
}
function restore(text) {
  if (!text || text.length > 60000) throw Error();
  const s = JSON.parse(text);
  M.validate(s);
  paint(s, "Loaded profile");
  return "Profile loaded.";
}
$("save").onclick = profile(() => {
  M.validate(state);
  const name = $("name").value.trim();
  if (!name) return "Enter a profile name.";
  const k = prefix + name;
  if (localStorage.getItem(k) && !confirm("Replace this saved profile?"))
    return "Cancelled.";
  localStorage.setItem(k, JSON.stringify(state));
  profiles();
  $("profiles").value = k;
  $("status").textContent = "Saved locally";
  return "Profile saved.";
});
$("load").onclick = profile(() => {
  const k = $("profiles").value;
  if (!k.startsWith(prefix)) return "Choose a profile.";
  const result = restore(localStorage.getItem(k));
  $("name").value = k.slice(prefix.length);
  return result;
});
$("remove").onclick = profile(() => {
  const k = $("profiles").value;
  if (!k.startsWith(prefix) || !confirm("Delete this saved profile?"))
    return "Cancelled.";
  localStorage.removeItem(k);
  profiles();
  $("status").textContent = "Current estimate";
  return "Profile deleted.";
});
$("export").onclick = profile(() => {
  M.validate(state);
  const el = document.createElement("a");
  el.href = URL.createObjectURL(
    new Blob([JSON.stringify(state)], { type: "application/json" }),
  );
  el.download = "app-cost.json";
  el.click();
  setTimeout(() => URL.revokeObjectURL(el.href), 3000);
  return "Export requested.";
});
$("file").onchange = profile(async () => {
  const f = $("file").files[0];
  $("file").value = "";
  if (!f || f.size > 60000) throw Error();
  return restore(await f.text());
});
profiles();
paint(state, "Editable example · Not saved");
