// Phase 2 mockups. ?d=a|b|c picks the direction, ?s=dashboard|prs|compare|po|inventory picks the screen.
const M = window.MOCK;
const qs = new URLSearchParams(location.search);
const D = qs.get("d") || "a";
const S = qs.get("s") || "dashboard";
document.documentElement.dataset.dir = D;

const FONTS = {
  a: "family=IBM+Plex+Sans:wght@400;500;600&family=IBM+Plex+Mono:wght@400;500",
  b: "family=Geist:wght@400;500;600&family=Geist+Mono:wght@400;500",
  c: "family=Inter:wght@400;500;600;700&family=JetBrains+Mono:wght@400;500",
};
document.head.insertAdjacentHTML("beforeend", `<link rel="stylesheet" href="https://fonts.googleapis.com/css2?${FONTS[D]}&display=swap">`);

const ICON = {
  search: '<circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/>',
  bell: '<path d="M6 8a6 6 0 1 1 12 0c0 7 3 9 3 9H3s3-2 3-9"/><path d="M10.3 21a1.94 1.94 0 0 0 3.4 0"/>',
  plus: '<path d="M12 5v14M5 12h14"/>',
  more: '<circle cx="5" cy="12" r="1"/><circle cx="12" cy="12" r="1"/><circle cx="19" cy="12" r="1"/>',
  down: '<path d="m6 9 6 6 6-6"/>',
  sort: '<path d="m7 15 5 5 5-5M7 9l5-5 5 5"/>',
  filter: '<path d="M3 5h18M6 12h12M10 19h4"/>',
  x: '<path d="M18 6 6 18M6 6l12 12"/>',
  file: '<path d="M14 3H6a2 2 0 0 0-2 2v14a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V9z"/><path d="M14 3v6h6"/>',
  arrow: '<path d="M5 12h14M13 6l6 6-6 6"/>',
  inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
  print: '<path d="M6 9V2h12v7M6 18H4a2 2 0 0 1-2-2v-5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2v5a2 2 0 0 1-2 2h-2"/><path d="M6 14h12v8H6z"/>',
};
const i = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICON[n]}</svg>`;
const dag = (r) => (r && r.illustrative ? '<span class="dagger" title="Illustrative row">†</span>' : "");
const tag = (tone, text) => `<span class="tag tone-${tone}">${text}</span>`;
const PR_STATUS = { draft: ["neutral", "Draft"], submitted: ["info", "Awaiting signed PO"], approved: ["success", "Signed · PO issued"], rejected: ["danger", "Rejected"] };
const prTag = (s) => tag(...PR_STATUS[s]);
const sum = (a) => a.reduce((x, y) => x + y, 0);
const fmt = (n) => n.toLocaleString("en-US");

// Stage indicators: each direction expresses "where is it" its own way.
function stage(n) {
  if (n === null || n === undefined) return '<span class="muted">—</span>';
  const name = M.stages[n];
  if (D === "b") return `<span class="line" role="img" aria-label="Stage ${n + 1} of 8: ${name}">${M.stages.map((_, k) => `<i class="${k < n ? "done" : k === n ? "now" : ""}"></i>`).join("")}</span><span class="stagelabel">${name}</span>`;
  if (D === "a") return `<span class="stagecell"><span class="stagebar" aria-hidden="true">${M.stages.map((_, k) => `<i class="${k < n ? "done" : k === n ? "now" : ""}"></i>`).join("")}</span>${name}</span>`;
  return `<span class="mono" style="font-size:12px">${String(n + 1).padStart(2, "0")}/08</span> ${name}`;
}

/* ---------------- Shells ---------------- */
const crumbsFor = { dashboard: ["Home"], prs: ["Purchasing", "Purchase requests"], compare: ["Sourcing", "REQ-2026-0005", "Compare quotations"], po: ["Purchasing", "Purchase orders", "PO-X16G3"], inventory: ["Inventory", "Stock on hand"] };
const activeNav = { dashboard: "home", prs: "prs", compare: "requirements", po: "pos", inventory: "inventory" };
const crumbs = () => `<nav class="crumbs" aria-label="Breadcrumb">${crumbsFor[S].map((c, k, a) => (k === a.length - 1 ? `<b>${c}</b>` : `${c} <span aria-hidden="true">/</span> `)).join("")}</nav>`;

function navList() {
  return M.nav.map((g) => `<div class="navgroup">${g.label ? `<div class="navlabel">${g.label}</div>` : ""}${g.items.map(([k, l, c]) => {
    const label = D === "b" && k === "home" ? "Needs you" : l;
    const count = D === "b" && k === "home" ? 4 : c;
    return `<a href="#" class="navitem ${activeNav[S] === k ? "on" : ""} ${D === "b" && k === "home" ? "needs" : ""}" ${activeNav[S] === k ? 'aria-current="page"' : ""}><span>${label}</span>${count ? `<span class="count">${count}</span>` : ""}</a>`;
  }).join("")}</div>`).join("");
}

function shellA(body) {
  return `<div class="shell"><aside class="rail"><div class="brand"><span class="mark">PH</span>Procurement Hub</div><nav aria-label="Main">${navList()}</nav></aside>
  <div><header class="topbar">${crumbs()}<span class="input">${i("search")} Search PRs, POs, vendors, products…</span><button class="btn icon ghost" aria-label="Notifications, 9 unread">${i("bell")}</button><span class="avatar">${M.user.initials}</span></header>
  <main class="content">${body}</main></div></div>`;
}
function shellB(body) {
  return `<div class="shell"><aside class="side"><div class="brand"><span class="mark">PH</span>Procurement Hub</div><span class="input">${i("search")} Search or jump to… <span class="kbd">⌘K</span></span><nav aria-label="Main">${navList()}</nav></aside>
  <div class="main"><header class="topbar">${crumbs()}<div class="tools"><button class="btn icon ghost" aria-label="Notifications, 9 unread">${i("bell")}</button></div></header><main class="content">${body}</main></div></div>`;
}
const MODULES = [["Home", "dashboard", 4], ["Sourcing", "compare", 2], ["Purchasing", "prs", 1], ["Logistics", null, 0], ["Warehouse", "inventory", 0], ["Finance", null, 1], ["Reports", null, 0]];
const SUB = { dashboard: ["My queue", "Waiting on others", "Spend"], prs: ["Purchase requests", "Purchase orders", "Projects"], po: ["Purchase requests", "Purchase orders", "Projects"], compare: ["Requirements", "Comparison", "Vendors"], inventory: ["Stock on hand", "Movements", "Reservations", "Assets", "Locations"] };
const MOD_OF = { dashboard: "Home", prs: "Purchasing", po: "Purchasing", compare: "Sourcing", inventory: "Warehouse" };
const SUB_ON = { dashboard: "My queue", prs: "Purchase requests", po: "Purchase orders", compare: "Comparison", inventory: "Stock on hand" };
function shellC(body) {
  return `<header class="top"><div class="brand"><span class="mark">PH</span>Procurement Hub</div>${MODULES.map(([m, , c]) => `<a href="#" class="mod ${MOD_OF[S] === m ? "on" : ""}">${m}${c ? `<span class="count">${c}</span>` : ""}</a>`).join("")}<span class="input">${i("search")} Search  <span class="kbd" style="margin-left:auto;background:transparent;border-color:#3a414b;color:#98a2ae">/</span></span><button class="btn icon ghost" style="color:#c8ced6" aria-label="Notifications, 9 unread">${i("bell")}</button><span class="avatar">${M.user.initials}</span></header>
  <nav class="subnav" aria-label="Section">${SUB[S].map((s) => `<a href="#" class="${SUB_ON[S] === s ? "on" : ""}">${s}</a>`).join("")}</nav>${body}`;
}

/* ---------------- Screens ---------------- */
const SCREENS = {};

SCREENS.dashboard = () => {
  const q = M.queue, w = M.waiting, sp = M.spend;
  if (D === "a") {
    return `<div class="ph"><div><h1>Good afternoon, Putri</h1><p>Tuesday 16 December 2026 · Procurement</p></div><div style="display:flex;gap:8px"><button class="btn">${i("plus")} New requirement</button></div></div>
    <section class="panel" style="margin-bottom:16px"><header><h2>Spend, ${sp.period}</h2><a class="muted" href="#" style="font-size:12px">Management overview ${i("arrow")}</a></header>
      <div class="kpis">${[["Committed", sp.committed], ["Invoiced", sp.invoiced], ["Paid", sp.paid], ["Outstanding", sp.outstanding]].map(([l, v]) => `<div><span class="flabel">${l}</span>${v.map(([c, n]) => `<div class="big num">${c} ${n}</div>`).join("")}</div>`).join("")}</div></section>
    <div style="display:grid;grid-template-columns:1.6fr 1fr;gap:16px">
      <section class="panel"><header><h2>Needs you <span class="muted">· ${q.length}</span></h2></header>
        <table class="t"><thead><tr><th>Task</th><th>Record</th><th>Stage</th><th class="right">Age</th><th></th></tr></thead><tbody>
        ${q.map((r) => `<tr><td>${tag(r.tone, r.kind)}</td><td class="wrap"><span class="link mono">${r.code}</span><span class="sub">${r.title} · ${r.detail}</span></td><td>${stage(r.stage)}</td><td class="right num muted">${r.age}</td><td class="right"><button class="btn">${r.action}</button></td></tr>`).join("")}</tbody></table></section>
      <section class="panel"><header><h2>Waiting on others <span class="muted">· ${w.length}</span></h2></header>
        <table class="t"><tbody>${w.map((r) => `<tr><td class="wrap"><span class="link mono">${r.code}</span><span class="sub">${r.title} · ${r.detail}</span></td><td>${tag("info", r.kind)}</td></tr>`).join("")}</tbody></table>
        <div class="pagefoot">Nothing waiting on: ${M.emptyQueues.join(", ")}.</div></section>
    </div>
    <section class="panel" style="margin-top:16px"><header><h2>Committed by month, USD</h2><span class="muted" style="font-size:12px">IDR shown separately · not converted</span></header>
      <div style="padding:16px 16px 12px;display:grid;grid-template-columns:repeat(3,1fr);gap:24px;align-items:end;height:150px">${sp.months.map((m) => `<div><div style="height:${Math.max(2, (m.usd / 6000) * 90)}px;background:${m.m === "Dec" ? "var(--primary)" : "#9fb3d6"}"></div><div style="display:flex;justify-content:space-between;font-size:12px;margin-top:6px"><span>${m.m}</span><span class="num">${m.usd ? "USD " + fmt(m.usd) : "—"}${m.idr ? ` · <span class="muted">IDR ${fmt(m.idr)}</span>` : ""}</span></div></div>`).join("")}</div></section>
    <p class="legend">Mockup · Direction A · Data: local seed records, 16 Dec 2026.</p>`;
  }
  if (D === "b") {
    return `<div class="ph"><div><h1>Needs you</h1><p>4 tasks are yours. 3 records are waiting on vendors.</p></div><button class="btn primary">${i("plus")} New requirement</button></div>
    <section class="section"><header><h2>Your tasks<span class="n">${q.length}</span></h2><span class="muted" style="font-size:12px">Oldest first</span></header>
      <div class="inbox">${q.map((r) => `<div class="row"><div><div class="what">${r.kind}</div><div class="meta">${r.owner}</div></div><div><div><span class="mono" style="font-size:12.5px">${r.code}</span> · ${r.title}</div><div class="meta">${r.detail}</div></div><div>${r.stage === null ? `<span class="meta">Renewal · outside the purchase line</span>` : stage(r.stage)}</div><div style="text-align:right"><button class="btn">${r.action}</button></div></div>`).join("")}</div>
      <div class="collapsed">Nothing waiting on: ${M.emptyQueues.map((e) => `<span>${e}</span>`).join("")}</div></section>
    <section class="section"><header><h2>Waiting on others<span class="n">${w.length}</span></h2></header>
      <div class="inbox">${w.map((r) => `<div class="row"><div><div class="what">${r.kind}</div><div class="meta">${r.owner} · ${r.age}</div></div><div><div><span class="mono" style="font-size:12.5px">${r.code}</span> · ${r.title}</div><div class="meta">${r.detail}</div></div><div>${stage(r.stage)}</div><div></div></div>`).join("")}</div></section>
    <section class="section"><header><h2>Spend · ${sp.period}</h2><a href="#" class="muted" style="font-size:12px">Management overview →</a></header>
      <div class="sum" style="margin-top:12px">${[["Committed", sp.committed], ["Invoiced", sp.invoiced], ["Paid", sp.paid], ["Outstanding", sp.outstanding]].map(([l, v]) => `<div><div class="meta muted" style="font-size:12px">${l}</div>${v.map(([c, n]) => `<div class="big num">${c} ${n}</div>`).join("")}</div>`).join("")}</div></section>
    <p class="legend">Mockup · Direction B · Data: local seed records, 16 Dec 2026.</p>`;
  }
  // C
  const rows = [...q.map((r) => ({ ...r, mine: true })), ...w.map((r) => ({ ...r, action: "—", tone: "neutral" }))];
  return `<div class="work nofacets"><div class="pane">
    <div class="kpis">
      <div class="kpi"><div class="l">My queue</div><div class="v">4</div><div class="s">2 sourcing · 1 finance · 1 license</div></div>
      <div class="kpi"><div class="l">Waiting on vendors</div><div class="v">3</div><div class="s">Oldest IPX0VVC-PO-001 · 26 d</div></div>
      <div class="kpi"><div class="l">Committed · USD</div><div class="v">10,851.05</div><div class="s">+ IDR 4,500,000.00 · since 1 Oct</div></div>
      <div class="kpi"><div class="l">Invoiced · USD</div><div class="v">2,100.00</div><div class="s">Paid 2,060.00</div></div>
      <div class="kpi"><div class="l">Outstanding · USD</div><div class="v">40.00</div><div class="s">0 overdue</div></div>
    </div>
    <div class="box"><header><h2>Next actions · all open records</h2><span class="muted" style="font-size:11.5px">Sorted by age ${i("sort")}</span></header>
    <table class="t"><thead><tr><th>Record</th><th>Subject</th><th>Stage</th><th>Next</th><th>Who</th><th class="right">Age</th><th></th></tr></thead><tbody>
    ${rows.map((r) => `<tr class="${r.mine ? "" : "dim"}"><td><span class="link mono">${r.code}</span></td><td class="wrap">${r.title} <span class="muted">· ${r.detail}</span></td><td>${stage(r.stage)}</td><td class="next">${r.kind}</td><td>${r.mine ? tag("info", "You") : tag("neutral", r.owner)}</td><td class="age right">${r.age}</td><td class="right">${r.mine ? `<button class="btn">${r.action}</button>` : ""}</td></tr>`).join("")}
    </tbody></table><div class="pagefoot"><span>7 records · 4 need you</span><span>Empty: ${M.emptyQueues.join(" · ")}</span></div></div>
    <p class="legend">Mockup · Direction C · Data: local seed records, 16 Dec 2026.</p></div></div>`;
};

SCREENS.prs = () => {
  const rows = M.prs;
  const counts = { all: rows.length, draft: 1, submitted: 1, rejected: 1, approved: 3 };
  if (D === "a") {
    return `<div class="ph"><div><h1>Purchase requests</h1><p>Raised from a chosen quotation. Management signs the PO on paper; Procurement records it here.</p></div><button class="btn primary">${i("plus")} New purchase request</button></div>
    <section class="panel">
      <div style="display:flex;gap:8px;padding:12px 14px;border-bottom:1px solid var(--border);align-items:center">
        <span class="input" style="width:340px">${i("search")} PR, vendor, requirement or project</span>
        <button class="btn">Status: Open ${i("down")}</button><button class="btn">Vendor ${i("down")}</button><button class="btn">Currency ${i("down")}</button>
        <span class="muted" style="margin-left:auto;font-size:12px">${rows.length} results</span></div>
      <table class="t"><thead><tr><th>PR ${i("sort")}</th><th>Requirement</th><th>Vendor</th><th class="right">Total ${i("sort")}</th><th>Stage</th><th>Status</th><th>Submitted ${i("sort")}</th></tr></thead><tbody>
      ${rows.map((r) => `<tr><td><span class="link mono">${r.pr ?? "Draft"}</span>${dag(r)}${r.rev > 1 ? ` <span class="muted" style="font-size:12px">rev. ${r.rev}</span>` : ""}${r.po ? `<span class="sub mono">${r.po}</span>` : ""}</td><td class="wrap"><span class="mono" style="font-size:12px">${r.req}</span><span class="sub" style="color:var(--fg);font-size:13px">${r.title}</span></td><td>${r.vendor}</td><td class="right num"><span class="muted">${r.cur}</span> ${r.total}</td><td>${stage(r.stage)}</td><td>${prTag(r.status)}</td><td class="num muted">${r.submitted}</td></tr>`).join("")}
      </tbody></table><div class="pagefoot"><span>Showing 1–${rows.length} of ${rows.length}</span><span>Rows per page 50</span></div></section>
    <p class="legend">Mockup · Direction A · Rows marked † are illustrative, added to show the draft, awaiting-signature and rejected states. Others are local seed records.</p>`;
  }
  if (D === "b") {
    return `<div class="ph"><div><h1>Purchase requests</h1></div><button class="btn primary">${i("plus")} New purchase request</button></div>
    <div style="display:flex;gap:6px;align-items:center;margin-bottom:8px">
      ${[["Needs you", 2, true], ["Awaiting signature", 1], ["Signed", 3], ["All", 6]].map(([l, n, on]) => `<a href="#" class="chip" style="${on ? "background:#17191e;color:#fff;border-color:#17191e" : ""}">${l} <b class="num" style="${on ? "" : "color:var(--muted)"}">${n}</b></a>`).join("")}
      <span style="margin-left:auto;display:flex;gap:6px"><span class="input" style="width:260px">${i("search")} Filter by PR, vendor, requirement</span><button class="btn">${i("filter")} Filter</button></span></div>
    <table class="t" style="margin-top:4px"><thead><tr><th>PR</th><th>For</th><th>Vendor</th><th class="right">Total</th><th>Where it is</th><th>Next</th></tr></thead><tbody>
    ${rows.map((r) => `<tr><td><span class="mono" style="font-weight:500">${r.pr ?? "Draft"}</span>${dag(r)}${r.rev > 1 ? ` <span class="muted" style="font-size:12px">r${r.rev}</span>` : ""}</td><td class="wrap">${r.title}<span class="sub mono">${r.req}</span></td><td>${r.vendor}</td><td class="right num">${r.total} <span class="muted">${r.cur}</span></td><td>${stage(r.stage)}</td><td>${r.status === "approved" && r.stage === 7 ? `<span class="muted">Done</span>` : `<span class="tag tone-${r.owner === "Procurement" ? "info" : "neutral"}">${r.next}</span><span class="sub">${r.owner === "Procurement" ? "You" : r.owner}</span>`}</td></tr>`).join("")}
    </tbody></table>
    <p class="legend">Mockup · Direction B · Rows marked † are illustrative, added to show the draft, awaiting-signature and rejected states. Others are local seed records.</p>`;
  }
  return `<div class="work split">
    <aside class="facets"><h3>Status</h3>${[["Open", 3, true], ["Draft", 1], ["Awaiting signed PO", 1], ["Rejected", 1], ["Signed · PO issued", 3]].map(([l, n, on]) => `<div class="facet ${on ? "on" : ""}"><span>${l}</span><span>${n}</span></div>`).join("")}
      <h3>Next owner</h3>${[["Procurement (you)", 2], ["Approver", 1], ["Vendor", 2]].map(([l, n]) => `<div class="facet"><span>${l}</span><span>${n}</span></div>`).join("")}
      <h3>Currency</h3>${[["USD", 4], ["IDR", 2]].map(([l, n]) => `<div class="facet"><span>${l}</span><span>${n}</span></div>`).join("")}</aside>
    <div class="pane"><div class="ph"><h1>Purchase requests</h1><span class="n">6 records</span><div class="tools"><span class="input" style="width:240px">${i("search")} PR, vendor, requirement</span><button class="btn">Columns</button><button class="btn primary">${i("plus")} New PR</button></div></div>
      <div class="box"><table class="t"><thead><tr><th><input type="checkbox" aria-label="Select all"></th><th>PR ${i("sort")}</th><th>Requirement</th><th>Vendor</th><th>Cur</th><th class="right">Total</th><th>Status</th><th>Next</th><th>Who</th><th class="right">Age</th></tr></thead><tbody>
      ${rows.map((r, k) => `<tr style="${k === 3 ? "background:#eef3ff" : ""}"><td><input type="checkbox" aria-label="Select ${r.pr ?? "draft"}"></td><td><span class="link mono">${r.pr ?? "DRAFT"}</span>${dag(r)}</td><td class="wrap"><span class="mono">${r.req}</span> <span class="muted">${r.title}</span></td><td>${r.vendor}</td><td class="mono">${r.cur}</td><td class="right num">${r.total}</td><td>${prTag(r.status)}</td><td class="next">${r.next}</td><td>${r.owner === "Procurement" ? tag("info", "You") : r.owner === "—" ? "—" : r.owner}</td><td class="age right">${r.status === "submitted" ? "1 d" : r.status === "rejected" ? "4 d" : "0 d"}</td></tr>`).join("")}
      </tbody></table><div class="pagefoot"><span>1–6 of 6</span><span>‹ 1 ›</span></div></div>
      <p class="legend">Mockup · Direction C · † rows illustrative; others local seed records.</p></div>
    <aside class="detail"><span class="mono muted" style="font-size:12px">PR-2026-0004 †</span><h2>Badge printer ribbons</h2>${prTag("submitted")}
      <dl class="kv"><dt>Vendor</dt><dd>Office Supply Co</dd><dt>Total</dt><dd class="num">IDR 3,450,000.00</dd><dt>Submitted</dt><dd>15 Dec 2026 by Putri Procurement</dd><dt>Next</dt><dd><b>Record signed PO</b> after the approver signs</dd><dt>Review</dt><dd>${tag("success", "R&D accepted")}</dd></dl>
      <div style="display:flex;gap:6px;margin-top:14px"><button class="btn primary">Record signed PO</button><button class="btn">Record rejection</button><button class="btn icon" aria-label="More actions">${i("more")}</button></div></aside></div>`;
};

SCREENS.compare = () => {
  const c = M.compare, Q = c.quotes;
  const usd = Q.filter((q) => q.cur === "USD");
  const lowLine = c.items.map((_, k) => Math.min(...usd.map((q) => q.lines_n[k] ?? Infinity)));
  const lowTotal = Math.min(...usd.filter((q) => q.covered === c.items.length).map((q) => q.total_n));
  const cell = (q, k) => {
    const l = q.lines[k];
    if (!l) return `<td class="wrap">${D === "c" ? tag("warning", "Not quoted") : `<span class="muted">Not quoted</span>`}</td>`;
    const best = q.cur === "USD" && q.lines_n[k] === lowLine[k];
    return `<td class="wrap"><span class="num" style="font-weight:600">${l[0]}</span>${best ? ` <span class="best">Lowest USD</span>` : ""}<span class="sub num">${l[1]}</span></td>`;
  };
  const head = (q) => `<th style="text-transform:none;letter-spacing:0;font-size:13px;color:var(--fg);vertical-align:bottom;padding-top:10px;padding-bottom:8px;height:auto;white-space:normal">
      <div style="font-weight:600">${q.vendor}</div><div class="muted" style="font-weight:400;font-size:12px">${q.cur} · revision ${q.rev} · ${q.covered} of ${c.items.length} items</div></th>`;
  const totalRow = `<tr><td style="font-weight:600">Total</td>${Q.map((q) => `<td><span class="num" style="font-weight:700;font-size:15px">${q.cur} ${q.total}</span>${q.cur === "USD" && q.total_n === lowTotal ? ` <span class="best">Lowest complete USD</span>` : ""}${q.covered < c.items.length ? `<span class="sub" style="color:var(--tone-warning-fg)">Partial: ${c.items.length - q.covered} item not quoted</span>` : ""}</td>`).join("")}</tr>`;
  const rowsAfter = [["Extra or alternative lines", () => "None"], ["Cost breakdown", () => "No discount, tax, shipping or other costs"], ["Valid until", (q) => q.valid], ["Lead time", (q) => q.lead], ["Technical review", (q) => tag("warning", "R&D · " + q.review)], ["Vendor", (q) => tag("success", q.vendorStatus)]];
  const actions = `<tr><td></td>${Q.map((q) => `<td><button class="btn ${q.vendor.startsWith("Bravo") ? "primary" : ""}">Create PR</button></td>`).join("")}</tr>`;
  const table = `<table class="t compare"><thead><tr><th style="width:240px;vertical-align:bottom">Requirement item</th>${Q.map(head).join("")}</tr></thead><tbody>
    ${c.items.map((it, k) => `<tr><td class="wrap"><span class="muted num">${it.no}.</span> <b style="font-weight:500">${it.d}</b><span class="sub">${it.q} requested</span></td>${Q.map((q) => cell(q, k)).join("")}</tr>`).join("")}
    ${totalRow}${rowsAfter.map(([l, f]) => `<tr><td class="muted">${l}</td>${Q.map((q) => `<td class="wrap">${f(q)}</td>`).join("")}</tr>`).join("")}${actions}</tbody></table>`;
  const warn = `Two currencies: USD and IDR. Totals are never converted, so “lowest” compares within USD only.`;
  if (D === "a") return `<div class="ph"><div><span class="mono muted" style="font-size:12px">REQ-2026-0005</span><h1>Compare quotations · Card readers X184G</h1><p>3 active quotations from 3 vendors. Choose one to create a purchase request.</p></div><button class="btn">${i("print")} Print</button></div>
    <div class="panel" style="padding:10px 14px;margin-bottom:12px;border-color:#f0d9a8;background:#fffaf0;font-size:13px;color:#7a4b00">${warn}</div>
    <section class="panel">${table}</section><p class="legend">Mockup · Direction A · Data: local seed records.</p>`;
  if (D === "b") return `<div class="ph"><div><h1>Card readers X184G</h1><p><span class="mono">REQ-2026-0005</span> · 2 items · 3 quotations</p></div><div style="display:flex;gap:6px"><button class="btn">Show differences only</button><button class="btn icon" aria-label="More">${i("more")}</button></div></div>
    <div class="bigline" aria-label="Stage 3 of 8: Review">${M.stages.map((s, k) => `<div class="${k < 2 ? "done" : k === 2 ? "now" : ""}">${s}</div>`).join("")}</div>
    <p class="muted" style="font-size:13px;margin:16px 0 8px">${warn}</p>${table}<p class="legend">Mockup · Direction B · Data: local seed records.</p>`;
  return `<div class="work nofacets"><div class="pane"><div class="ph"><h1>Comparison · <span class="mono">REQ-2026-0005</span> Card readers X184G</h1><span class="n">3 quotations · USD, IDR</span><div class="tools">${tag("warning", "Mixed currency")}<button class="btn">Pivot: vendors as rows</button><button class="btn">Export CSV</button></div></div>
    <div class="box">${table}</div><p class="legend">Mockup · Direction C · Data: local seed records.</p></div></div>`;
};

SCREENS.po = () => {
  const p = M.po, m = p.money;
  const linesTable = `<table class="t"><thead><tr><th>#</th><th>Item</th><th class="right">Ordered</th><th class="right">Unit price</th><th class="right">Line total</th><th class="right">Shipped</th><th class="right">Accepted</th><th class="right">Open</th></tr></thead><tbody>
    ${p.lines.map((l) => `<tr><td class="muted num">${l.no}</td><td class="wrap"><b style="font-weight:500">${l.d}</b><span class="sub">${l.type}</span></td><td class="right num">${l.qty}</td><td class="right num">${l.price}</td><td class="right num">${l.total}</td><td class="right num">${l.shipped}</td><td class="right num">${l.accepted}</td><td class="right num" style="font-weight:600">${l.open}</td></tr>`).join("")}</tbody></table>`;
  if (D === "a") {
    return `<div class="ph"><div><span class="muted" style="font-size:12px">Purchase order · from <span class="mono">${p.pr}</span> rev. ${p.prRev}</span><h1><span class="mono">${p.no}</span> · ${p.vendor}</h1></div>
      <div style="display:flex;gap:8px;align-items:center">${tag("info", "Issued · awaiting shipment")}<button class="btn">Record invoice</button><button class="btn">${i("print")}</button><button class="btn icon" aria-label="More actions: close, cancel">${i("more")}</button></div></div>
    <section class="panel" style="margin-bottom:16px"><div class="formgrid" style="border-top:0">
      ${[["Vendor", p.vendor], ["Buying company", p.company], ["PO date", p.date], ["Currency", p.cur], ["Requirement", `<span class="mono">${p.req}</span> ${p.reqTitle}`], ["Project", p.project], ...p.facts.slice(0, 2)].map(([l, v]) => `<div><label>${l}</label>${v}</div>`).join("")}
    </div></section>
    <div style="display:grid;grid-template-columns:1fr 340px;gap:16px">
      <div style="display:grid;gap:16px;align-content:start">
        <section class="panel"><header><h2>Lines</h2><span class="muted" style="font-size:12px">From the signed PR · cannot change</span></header>${linesTable}
          <div style="padding:12px 16px 16px;border-top:1px solid var(--border)"><div class="totals num"><div><span>Subtotal</span><span>${m.subtotal}</span></div><div class="muted"><span>Discount, tax, shipping, other</span><span>none</span></div><div class="grand"><span>Total</span><span>USD ${m.total}</span></div></div></div></section>
        <section class="panel"><header><h2>Invoices &amp; payments</h2><button class="btn">${i("plus")} Record invoice</button></header>
          <div class="kpis">${[["Invoiced", m.invoiced], ["Paid", m.paid], ["Outstanding", m.outstanding], ["Not yet invoiced", m.notInvoiced]].map(([l, v]) => `<div><span class="flabel">${l}</span><div class="big num" style="font-size:16px">USD ${v}</div></div>`).join("")}</div>
          <div class="pagefoot">No invoices yet.</div></section>
      </div>
      <aside style="display:grid;gap:16px;align-content:start">
        <section class="panel"><header><h2>Approval</h2></header><div style="padding:12px 16px;font-size:13px">${p.timeline.filter((t) => t.stamp).map((t) => `<div style="display:flex;justify-content:space-between;padding:6px 0;border-bottom:1px solid var(--border)"><span>${t.who}<span class="sub muted" style="display:block;font-size:12px">${t.when}${t.note ? " · " + t.note : ""}</span></span>${tag(t.tone, t.stamp)}</div>`).join("")}<div style="display:flex;justify-content:space-between;padding:8px 0 0"><span>Technical review · R&amp;D</span>${tag("success", "Accepted")}</div></div></section>
        <section class="panel"><header><h2>Documents</h2></header><div style="padding:10px 16px;font-size:13px;display:flex;gap:8px;align-items:center">${i("file")} signed-po.pdf <span class="muted" style="margin-left:auto">PDF</span></div></section>
        <section class="panel"><header><h2>Activity</h2></header><div style="padding:6px 16px 12px;font-size:12.5px">${p.timeline.slice().reverse().map((t) => `<div style="padding:6px 0;border-bottom:1px solid var(--border)"><b style="font-weight:500">${t.what}</b><span class="muted" style="display:block">${t.who} · ${t.when}</span></div>`).join("")}</div></section>
      </aside></div><p class="legend">Mockup · Direction A · Data: local seed records.</p>`;
  }
  if (D === "b") {
    return `<div class="ph" style="align-items:flex-start"><div><div class="muted" style="font-size:12.5px"><span class="mono">${p.no}</span> · Purchase order</div><h1 style="font-size:22px;margin-top:2px">${p.vendor}</h1><p>USD ${m.total} · ${p.company} · from <span class="mono">${p.pr}</span> r${p.prRev}</p></div>
      <div style="display:flex;gap:6px"><button class="btn">Edit details</button><button class="btn primary">Record invoice</button><button class="btn icon" aria-label="More actions: close, cancel, print">${i("more")}</button></div></div>
    <div class="bigline" aria-label="Stage 6 of 8: PO">${M.stages.map((s, k) => `<div class="${k < 5 ? "done" : k === 5 ? "now" : ""}">${s}</div>`).join("")}</div>
    <p style="font-size:13px;margin:14px 0 0"><b style="font-weight:600">Next:</b> the vendor ships. Shipping records the shipment, then Warehouse receives it. <span class="muted">Nothing has shipped yet.</span></p>
    <div style="display:grid;grid-template-columns:1fr 320px;gap:40px">
      <div>
        <section class="section"><header><h2>Lines<span class="n">1</span></h2><span class="muted" style="font-size:12px">From the signed PR, fixed</span></header>${linesTable}</section>
        <section class="section"><header><h2>Money</h2></header><div class="sum" style="margin-top:12px">${[["Total", m.total], ["Invoiced", m.invoiced], ["Paid", m.paid], ["Not yet invoiced", m.notInvoiced]].map(([l, v]) => `<div><div class="muted" style="font-size:12px">${l}</div><div class="big num">USD ${v}</div></div>`).join("")}</div><p class="muted" style="font-size:12.5px;margin-top:8px">No discount, tax, shipping or other costs. No invoices yet.</p></section>
        <section class="section"><header><h2>Details</h2></header><dl class="facts" style="margin-top:12px">${p.facts.map(([k, v]) => `<dt>${k}</dt><dd class="${v === "—" || v.startsWith("Not") ? "muted" : ""}">${v}</dd>`).join("")}</dl></section>
      </div>
      <aside><section class="section"><header><h2>Timeline</h2></header>
        <ol style="list-style:none;margin:12px 0 0;padding:0;display:grid;gap:14px">${p.timeline.map((t) => `<li style="display:grid;grid-template-columns:1fr auto;gap:8px;align-items:start"><div style="font-size:13px"><b style="font-weight:500">${t.what}</b>${t.amount ? ` <span class="num muted">${t.amount}</span>` : ""}<div class="muted" style="font-size:12px">${t.who} · ${t.when}</div>${t.note ? `<div style="font-size:12px;margin-top:2px">${t.note}</div>` : ""}</div>${t.stamp ? `<span class="stamp tone-${t.tone}"><b>${t.stamp}</b><span>16·12·26</span></span>` : ""}</li>`).join("")}</ol></section>
        <section class="section"><header><h2>Documents</h2></header><p style="font-size:13px;display:flex;gap:8px;align-items:center;margin:10px 0 0">${i("file")} signed-po.pdf</p></section></aside>
    </div><p class="legend">Mockup · Direction B · Data: local seed records.</p>`;
  }
  return `<div class="work split" style="grid-template-columns:1fr 380px">
    <div class="pane"><div class="ph"><h1><span class="mono">${p.no}</span> · ${p.vendor}</h1>${tag("info", "Issued")}${tag("warning", "Not shipped")}<div class="tools"><button class="btn">Edit</button><button class="btn primary">Record invoice</button><button class="btn icon" aria-label="More actions">${i("more")}</button></div></div>
      <div class="kpis"><div class="kpi"><div class="l">PO total</div><div class="v">1,600.00</div><div class="s">USD · 1 line</div></div><div class="kpi"><div class="l">Received</div><div class="v">0 / 8</div><div class="meter"><i style="width:0"></i></div></div><div class="kpi"><div class="l">Invoiced</div><div class="v">0.00</div><div class="s">1,600.00 not invoiced</div></div><div class="kpi"><div class="l">Paid</div><div class="v">0.00</div><div class="s">0 outstanding</div></div><div class="kpi"><div class="l">Age</div><div class="v mono">0 d</div><div class="s">Issued 16 Dec · no ETA</div></div></div>
      <div class="box" style="margin-bottom:10px"><header><h2>Lines · ordered, shipped, received</h2></header>${linesTable}<div class="pagefoot"><span>Subtotal 1,600.00 · discount 0.00 · tax 0.00 · shipping 0.00 · other 0.00</span><b class="num" style="color:var(--fg)">Total USD 1,600.00</b></div></div>
      <div style="display:grid;grid-template-columns:1fr 1fr;gap:10px"><div class="box"><header><h2>Shipments</h2><button class="btn">${i("plus")} Add</button></header><div class="pagefoot" style="border:0">None recorded.</div></div><div class="box"><header><h2>Invoices</h2><button class="btn">${i("plus")} Record</button></header><div class="pagefoot" style="border:0">None recorded.</div></div></div>
      <p class="legend">Mockup · Direction C · Data: local seed records.</p></div>
    <aside class="detail"><h3 style="font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin:0 0 8px">Header</h3>
      <dl class="kv" style="margin-top:0">${[["Buying company", p.company], ["PO date", p.date], ["Purchase request", `<span class="mono">${p.pr}</span> r${p.prRev}`], ["Requirement", `<span class="mono">${p.req}</span>`], ["Project", p.project], ...p.facts].map(([k, v]) => `<dt>${k}</dt><dd>${v}</dd>`).join("")}</dl>
      <h3 style="font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin:18px 0 6px">Log</h3>
      <table class="t" style="font-size:12px"><tbody>${p.timeline.map((t) => `<tr><td class="age" style="height:auto;padding:5px 6px 5px 0;vertical-align:top">${t.when.slice(0, 6)}</td><td class="wrap" style="height:auto;padding:5px 0">${t.what}${t.stamp ? " " + tag(t.tone, t.stamp) : ""}<span class="sub">${t.who}</span></td></tr>`).join("")}</tbody></table></aside></div>`;
};

SCREENS.inventory = () => {
  const st = M.stock.map((p) => { const on = sum(p.locs.map((l) => l[1])), res = sum(p.locs.map((l) => l[2])); return { ...p, on, res, av: on - res, low: p.min !== null && on < p.min }; });
  const lowN = st.filter((p) => p.low).length;
  if (D === "a") {
    return `<div class="ph"><div><h1>Stock on hand</h1><p>Totals per product, with each location below. Minimum stock applies to the product total.</p></div><div style="display:flex;gap:8px"><button class="btn">Transfer</button><button class="btn">Adjust</button><button class="btn primary">Issue to project</button></div></div>
    <section class="panel"><div style="display:flex;gap:8px;padding:12px 14px;border-bottom:1px solid var(--border);align-items:center"><span class="input" style="width:320px">${i("search")} Product or SKU</span><button class="btn">Location: All ${i("down")}</button><button class="btn">Below minimum (${lowN})</button><span class="muted" style="margin-left:auto;font-size:12px">${st.length} products · ${sum(st.map((p) => p.locs.length))} locations</span></div>
    <table class="t"><thead><tr><th>Product</th><th>Tracking</th><th class="right">On hand</th><th class="right">Reserved</th><th class="right">Available</th><th class="right">Minimum</th><th>Level</th><th></th></tr></thead><tbody>
    ${st.map((p) => `<tr style="background:#fafbfc"><td><span class="link">${p.product}</span>${dag(p)}${p.sku ? `<span class="sub mono">${p.sku}</span>` : ""}</td><td class="muted">${p.tracking}</td><td class="right num" style="font-weight:600">${p.on} ${p.unit}</td><td class="right num">${p.res}</td><td class="right num" style="font-weight:600">${p.av}</td><td class="right num">${p.min ?? "—"}</td><td>${p.min === null ? '<span class="muted">No minimum</span>' : p.on === 0 ? tag("danger", "Out of stock") : p.low ? tag("warning", "Below minimum") : tag("success", "OK")}</td><td class="right"><button class="btn icon ghost" aria-label="Actions for ${p.product}">${i("more")}</button></td></tr>
      ${p.locs.length > 1 ? p.locs.map(([l, on, r]) => `<tr><td style="padding-left:34px" class="muted mono">${l}</td><td></td><td class="right num">${on}</td><td class="right num">${r}</td><td class="right num">${on - r}</td><td colspan="3"></td></tr>`).join("") : ""}`).join("")}
    </tbody></table></section><p class="legend">Mockup · Direction A · Rows marked † are illustrative, added to show the below-minimum and out-of-stock states. Others are local seed records.</p>`;
  }
  if (D === "b") {
    return `<div class="ph"><div><h1>Stock on hand</h1><p>${st.length} products in ${new Set(st.flatMap((p) => p.locs.map((l) => l[0]))).size} locations · ${lowN} below minimum</p></div><div style="display:flex;gap:6px"><button class="btn">Adjust</button><button class="btn primary">Issue to project</button></div></div>
    <div style="display:flex;gap:6px;margin-bottom:8px">${[["All", st.length, true], ["Below minimum", lowN], ["Reserved", 1], ["Serial", 3]].map(([l, n, on]) => `<a href="#" class="chip" style="${on ? "background:#17191e;color:#fff;border-color:#17191e" : ""}">${l} <b class="num">${n}</b></a>`).join("")}<span class="input" style="margin-left:auto;width:240px">${i("search")} Product or SKU</span></div>
    <table class="t"><thead><tr><th>Product</th><th>Where</th><th class="right">Available</th><th style="width:220px">Against minimum</th><th></th></tr></thead><tbody>
    ${st.map((p) => `<tr><td class="wrap"><b style="font-weight:500">${p.product}</b>${dag(p)}<span class="sub">${[p.sku, p.tracking].filter(Boolean).join(" · ")}</span></td><td class="wrap muted" style="font-size:12.5px">${p.locs.map(([l, on]) => `<span class="mono">${l}</span> ${on}`).join(" · ")}</td><td class="right num"><b style="font-weight:600">${p.av}</b> <span class="muted">${p.unit}</span>${p.res ? `<span class="sub">${p.res} reserved</span>` : ""}</td>
      <td>${p.min === null ? '<span class="muted" style="font-size:12px">No minimum set</span>' : `<div style="display:flex;align-items:center;gap:8px"><div style="flex:1;height:6px;border-radius:3px;background:#eceef2;position:relative"><div style="position:absolute;inset:0 auto 0 0;width:${Math.min(100, (p.on / (p.min * 2)) * 100)}%;border-radius:3px;background:${p.low ? "var(--tone-warning-fg)" : "var(--ink)"}"></div><div style="position:absolute;left:50%;top:-3px;bottom:-3px;width:1.5px;background:#17191e"></div></div><span class="num" style="font-size:12px;width:62px">${p.on} / ${p.min}</span></div>`}</td>
      <td class="right">${p.low ? `<button class="btn">Raise requirement</button>` : `<button class="btn icon ghost" aria-label="Actions">${i("more")}</button>`}</td></tr>`).join("")}
    </tbody></table><p class="legend">Mockup · Direction B · Bar: on hand against twice the minimum; the tick marks the minimum. † rows illustrative.</p>`;
  }
  return `<div class="work split" style="grid-template-columns:220px 1fr 360px">
    <aside class="facets"><h3>Level</h3>${[["All", st.length, true], ["Below minimum", lowN], ["Out of stock", 1], ["Reserved", 1]].map(([l, n, on]) => `<div class="facet ${on ? "on" : ""}"><span>${l}</span><span>${n}</span></div>`).join("")}
      <h3>Location</h3>${[["IPX0VVC-WH1", 4], ["IPX0VVC-WH2", 2], ["IT-MXPX0VVD", 1], ["WH-X16H2", 1]].map(([l, n]) => `<div class="facet"><span class="mono">${l}</span><span>${n}</span></div>`).join("")}
      <h3>Tracking</h3>${[["Bulk", 3], ["Serial", 3]].map(([l, n]) => `<div class="facet"><span>${l}</span><span>${n}</span></div>`).join("")}</aside>
    <div class="pane"><div class="ph"><h1>Stock on hand</h1><span class="n">${st.length} products · movements recorded: ${Object.values(M.movements).reduce((a, b) => a + b, 0)}</span><div class="tools"><span class="input" style="width:220px">${i("search")} Product, SKU</span><button class="btn">Export</button></div></div>
      <div class="box"><table class="t"><thead><tr><th>Product</th><th>SKU</th><th>Location</th><th class="right">On hand</th><th class="right">Rsv</th><th class="right">Avail</th><th class="right">Min</th><th style="width:120px">Level</th><th>State</th></tr></thead><tbody>
      ${st.flatMap((p) => p.locs.map(([l, on, r], k) => `<tr style="${p.product.startsWith("Card reader") ? "background:#eef3ff" : ""}"><td>${k === 0 ? `<b style="font-weight:600">${p.product}</b>${dag(p)}` : ""}</td><td class="mono" style="font-size:12px">${k === 0 ? p.sku ?? "—" : ""}</td><td class="mono" style="font-size:12px">${l}</td><td class="right num">${on}</td><td class="right num">${r}</td><td class="right num">${on - r}</td><td class="right num">${k === 0 ? p.min ?? "—" : ""}</td><td>${k === 0 && p.min !== null ? `<div class="meter ${p.low ? "warn" : ""}"><i style="width:${Math.min(100, (p.on / (p.min * 2)) * 100)}%"></i><b style="left:50%"></b></div>` : ""}</td><td>${k === 0 ? (p.min === null ? "" : p.on === 0 ? tag("danger", "Out") : p.low ? tag("warning", "Low") : tag("success", "OK")) : ""}</td></tr>`)).join("")}
      </tbody></table><div class="pagefoot"><span>${st.length} products · ${sum(st.map((p) => p.locs.length))} rows</span><span>Minimum applies to product total</span></div></div>
      <p class="legend">Mockup · Direction C · † rows illustrative.</p></div>
    <aside class="detail"><span class="mono muted" style="font-size:12px">CR-DESK-01 †</span><h2>Card reader, desk model</h2>${tag("warning", "Below minimum")}
      <dl class="kv"><dt>On hand</dt><dd class="num">6 pcs (minimum 10)</dd><dt>Reserved</dt><dd class="num">2 for project E2EX16IP</dd><dt>Available</dt><dd class="num"><b>4 pcs</b></dd><dt>By location</dt><dd><span class="mono">IPX0VVC-WH1</span> 4 · <span class="mono">IPX0VVC-WH2</span> 2</dd></dl>
      <div style="display:flex;gap:6px;margin-top:14px;flex-wrap:wrap"><button class="btn primary">Issue to project</button><button class="btn">Transfer</button><button class="btn">Adjust</button><button class="btn">Raise requirement</button></div>
      <h3 style="font-size:10.5px;letter-spacing:.07em;text-transform:uppercase;color:var(--muted);margin:18px 0 6px">Recent movements</h3><p class="muted" style="font-size:12px">Illustrative product: no movements recorded.</p></aside></div>`;
};

const body = (SCREENS[S] || SCREENS.dashboard)();
document.getElementById("app").innerHTML = D === "a" ? shellA(body) : D === "b" ? shellB(body) : shellC(body);
document.title = `${D.toUpperCase()} · ${S} · Procurement Hub mockup`;
