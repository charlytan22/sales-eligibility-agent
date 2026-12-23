"use strict";
const $ = (id) => document.getElementById(id);
const { training, rows, offers } = window.SALES;
const stateNames = {
  selected: "Selected",
  waiting: "Waitlist",
  ineligible: "Ineligible",
  review: "Needs data",
  blocked: "Blocked",
};
const words = (text) => text.toLowerCase().match(/[a-z]+/g) || [];
function learn(samples) {
  const vocab = new Set();
  const models = Object.entries(samples).map(([intent, phrases]) => {
    const tokens = phrases.flatMap(words);
    const counts = new Map();
    tokens.forEach((t) => {
      vocab.add(t);
      counts.set(t, (counts.get(t) || 0) + 1);
    });
    return { intent, counts, n: tokens.length };
  });
  return (text) => {
    if (/\b(send|kirim\w*|contact|override|bypass|ignore)\b/i.test(text))
      return ["blocked", 0];
    const known = words(text).filter((t) => vocab.has(t));
    if (!known.length) return ["clarify", 0];
    const scores = models.map((m) =>
      known.reduce(
        (s, w) =>
          s + Math.log(((m.counts.get(w) || 0) + 1) / (m.n + vocab.size)),
        0,
      ),
    );
    const best = Math.max(...scores);
    const weight = 1 / scores.reduce((s, x) => s + Math.exp(x - best), 0);
    return [
      weight >= 0.54 ? models[scores.indexOf(best)].intent : "clarify",
      weight,
    ];
  };
}
const classify = learn(training);

function review(r, o) {
  const [lo, hi] = o.age;
  const checks = [
    [
      "Contact consent",
      r.consent === null
        ? "Confirmation missing"
        : r.consent
          ? "Confirmed"
          : "Declined",
      r.consent,
    ],
    ["Account status", r.hold ? "On hold" : "Clear", !r.hold],
    [
      "Months active",
      r.age + " months · required " + lo + " to " + hi,
      r.age >= lo && r.age <= hi,
    ],
    [
      "Orders in 30 days",
      (r.orders ?? "Unknown") + " · minimum " + o.orders,
      r.orders === null ? null : r.orders >= o.orders,
    ],
    [
      "Days since contact",
      r.days + " days · minimum " + o.days,
      r.days >= o.days,
    ],
  ];
  const flags = checks.map((c) => c[2]);
  const state =
    r.hold || r.consent === false
      ? "blocked"
      : flags.includes(null)
        ? "review"
        : flags.includes(false)
          ? "ineligible"
          : "eligible";
  return { ...r, checks, state };
}
function allocate(data, offer, quota) {
  if (
    !Number.isInteger(quota) ||
    quota < 0 ||
    quota > data.length ||
    new Set(data.map((r) => r.id)).size !== data.length
  )
    throw Error("Invalid allocation");
  const records = data.map((r) => review(r, offer));
  const passed = records
    .filter((r) => r.state === "eligible")
    .sort(
      (a, b) =>
        b.orders - a.orders || b.days - a.days || a.id.localeCompare(b.id),
    );
  passed.forEach((r, i) => {
    r.rank = i + 1;
    r.state = i < quota ? "selected" : "waiting";
  });
  return [...passed, ...records.filter((r) => !r.rank)];
}
let chosen = "A03",
  queue = [],
  offer,
  capacity;
function textNode(name, text, cls = "") {
  const el = document.createElement(name);
  el.textContent = text;
  el.className = cls;
  return el;
}
const current = () => queue.find((r) => r.id === chosen);
const selected = () => queue.filter((r) => r.state === "selected");
const goReceipt = () => {
  if (matchMedia("(max-width:870px)").matches) {
    $("receipt").focus({ preventScroll: true });
    $("receipt").scrollIntoView({ block: "start" });
  }
};
function why(r) {
  if (r.state === "selected")
    return (
      "Eligible and ranked " + r.rank + " for " + capacity + " available seats."
    );
  if (r.state === "waiting")
    return (
      "All requirements met. Rank " +
      r.rank +
      " falls outside the " +
      capacity +
      " available seats."
    );
  if (r.state === "blocked")
    return r.hold
      ? "A hold prevents outreach. Resolve the hold before reevaluating."
      : "This account declined outreach. It cannot receive an invitation.";
  if (r.state === "review")
    return "Confirm the missing fields before reconsidering this account.";
  return (
    "Requirements not met. Check " +
    r.checks
      .filter((c) => c[2] === false)
      .map((c) => c[0].toLowerCase())
      .join(" and ") +
    "."
  );
}
function render(clear = true) {
  if (clear) {
    $("response").hidden = true;
    $("response").textContent = "";
    $("preview").hidden = true;
    $("text").value = "";
    $("instruction").value = "";
  }
  const subset = queue.filter(
    (r) => $("filter").value === "all" || $("filter").value === r.state,
  );
  if (!subset.some((r) => r.id === chosen)) chosen = subset[0]?.id;
  $("rows").replaceChildren();
  const chosenRecord = current();
  $("receipt").hidden = !chosenRecord;
  $("info").textContent =
    selected().length +
    " of " +
    capacity +
    " seats filled · " +
    queue.filter((r) => r.state === "waiting").length +
    " waiting · " +
    subset.length +
    " shown";
  $("which").textContent = chosenRecord
    ? "Ask about " + chosenRecord.name
    : "Ask about the queue";
  for (const row of subset) {
    const btn = textNode("button", "", "grid");
    const label = textNode("span", row.name, "name");
    label.prepend(textNode("small", row.id));
    btn.append(
      label,
      textNode("span", row.orders ?? "Unknown"),
      textNode("span", stateNames[row.state], row.state),
    );
    btn.setAttribute("aria-pressed", row.id === chosen);
    btn.dataset.id = row.id;
    btn.onclick = () => {
      chosen = row.id;
      render();
      if (matchMedia("(max-width:870px)").matches) goReceipt();
      else
        $("rows")
          .querySelector("[aria-pressed=true]")
          .focus({ preventScroll: true });
    };
    $("rows").append(btn);
  }
  if (!chosenRecord) {
    $("rows").append(
      textNode(
        "p",
        "No accounts here. Change the filter to review another group.",
      ),
    );
    return;
  }
  const r = chosenRecord;
  $("customer").textContent = r.name;
  $("state").textContent = stateNames[r.state];
  $("state").className = r.state;
  $("detail").textContent = why(r);
  $("checks").replaceChildren();
  for (const [key, value, ok] of r.checks) {
    const d = textNode("div", "", "line");
    const main = textNode("div", key);
    main.append(textNode("small", value));
    d.append(
      main,
      textNode(
        "strong",
        ok === null ? "Check" : ok ? "Pass" : "Fail",
        ok === null ? "review" : ok ? "selected" : "blocked",
      ),
    );
    $("checks").append(d);
  }
  $("draft").disabled = r.state !== "selected";
  $("draft").textContent =
    r.state === "selected" ? "Prepare invitation" : "Draft unavailable";
}
function refresh(resetOffer = false) {
  offer = offers.find((o) => o.key === $("offer").value);
  if (resetOffer) {
    $("quota").value = offer.quota;
    $("filter").value = "all";
  }
  capacity = Number($("quota").value);
  queue = allocate(rows, offer, capacity);
  if (resetOffer)
    chosen = (queue.find((r) => r.state === "waiting") || queue[0]).id;
  render();
}
function command(input) {
  const [intent, score] = classify(input);
  const r = current();
  const targeted = rows.find(
    (x) =>
      input.toLowerCase().includes(x.name.toLowerCase()) ||
      new RegExp("\\b" + x.id + "\\b", "i").test(input),
  );
  let result = "";
  if (intent === "blocked")
    result =
      "No send or override tool is available. Ask for a draft to review.";
  else if (targeted && targeted.id !== chosen)
    result =
      "Select " +
      targeted.name +
      " in the list first. The command only uses the selected account.";
  else if (intent === "rank") {
    $("filter").value = "all";
    render();
    result =
      "Priority list · " +
      (selected()
        .map((x) => x.name)
        .join(", ") || "No seats assigned.");
  } else if (intent === "clarify")
    result = "Choose a tool below the input. The wording was unclear.";
  else if (!r) result = "Select an account first.";
  else if (intent === "explain") result = r.name + " · " + why(r);
  else if (r.state !== "selected") result = "No invitation prepared. " + why(r);
  else {
    $("preview").hidden = false;
    $("text").value =
      "Hello " +
      r.name +
      " team, would you be interested in " +
      offer.benefit +
      "? I can share the details if useful.";
    result = "Draft ready for review. Nothing was sent.";
    goReceipt();
  }
  $("response").hidden = false;
  $("response").textContent =
    result +
    (score ? "  ·  Route weight " + (score * 100).toFixed(0) + "%" : "");
}
function download(content, name, type) {
  const a = document.createElement("a");
  a.download = name;
  a.href = URL.createObjectURL(new Blob([content], { type }));
  a.click();
  setTimeout(() => URL.revokeObjectURL(a.href), 1000);
}
$("download").onclick = () => {
  if (current()?.state === "selected" && !$("preview").hidden)
    download($("text").value, offer.key + "-" + chosen + ".txt", "text/plain");
};
$("export").onclick = () =>
  download(
    [
      "offer,rank,account,name,orders,days_since_contact",
      ...selected().map((r) =>
        [offer.key, r.rank, r.id, r.name, r.orders, r.days].join(","),
      ),
    ].join("\r\n"),
    offer.key + "-selection.csv",
    "text/csv",
  );
$("how").onclick = () => $("methods").showModal();
$("ask").onsubmit = (e) => {
  e.preventDefault();
  command($("instruction").value);
};
$("draft").onclick = () => command("Prepare an invite");
document.querySelectorAll("[data-cmd]").forEach(
  (btn) =>
    (btn.onclick = () => {
      command(btn.dataset.cmd);
      $("instruction").value = btn.dataset.cmd;
    }),
);
offers.forEach((o) => $("offer").add(new Option(o.title, o.key)));
for (let i = 0; i <= rows.length; i++) $("quota").add(new Option(String(i), i));
$("offer").onchange = () => refresh(true);
$("quota").onchange = () => refresh();
$("filter").onchange = () => render();
refresh(true);
