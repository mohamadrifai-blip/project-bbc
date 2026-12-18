/* Draws the app shell (sidebar and top bar) around each preview's <main>. Lucide icon paths. */
(function () {
  const P = {
    inbox: '<polyline points="22 12 16 12 14 15 10 15 8 12 2 12"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    gauge: '<path d="m12 14 4-4"/><path d="M3.34 19a10 10 0 1 1 17.32 0"/>',
    bell: '<path d="M10.27 21a2 2 0 0 0 3.46 0"/><path d="M3.26 15.33A1 1 0 0 0 4 17h16a1 1 0 0 0 .74-1.67C19.41 13.96 18 12.5 18 8A6 6 0 0 0 6 8c0 4.5-1.41 5.96-2.74 7.33"/>',
    clip: '<rect width="8" height="4" x="8" y="2" rx="1"/><path d="M16 4h2a2 2 0 0 1 2 2v14a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2V6a2 2 0 0 1 2-2h2"/><path d="M12 11h4"/><path d="M12 16h4"/><path d="M8 11h.01"/><path d="M8 16h.01"/>',
    folder: '<path d="M4 20h16a2 2 0 0 0 2-2V8a2 2 0 0 0-2-2h-7.93a2 2 0 0 1-1.66-.9l-.82-1.2A2 2 0 0 0 7.93 3H4a2 2 0 0 0-2 2v13c0 1.1.9 2 2 2Z"/><path d="M8 10v4"/><path d="M12 10v2"/><path d="M16 10v6"/>',
    msg: '<path d="M22 17a2 2 0 0 1-2 2H6.83a2 2 0 0 0-1.41.59l-2.2 2.2A.71.71 0 0 1 2 21.29V5a2 2 0 0 1 2-2h16a2 2 0 0 1 2 2z"/><path d="M7 11h10"/><path d="M7 15h6"/><path d="M7 7h8"/>',
    todo: '<rect x="3" y="5" width="6" height="6" rx="1"/><path d="m3 17 2 2 4-4"/><path d="M13 6h8"/><path d="M13 12h8"/><path d="M13 18h8"/>',
    telescope: '<path d="m10.07 11.05.95 2.33"/><path d="M14.53 13.7 10.62 4.15a1 1 0 0 1 .55-1.3l2.3-.94a1 1 0 0 1 1.3.55l3.91 9.55a1 1 0 0 1-.55 1.3l-2.3.94a1 1 0 0 1-1.3-.55z"/><path d="M2.85 13.66a1 1 0 0 0 .54 1.31l1.54.63a1 1 0 0 0 1.3-.55l1.35-3.29a1 1 0 0 0-.55-1.31l-1.53-.63a1 1 0 0 0-1.31.55z"/><path d="m7.48 15.23 2.56-1.05"/><path d="m12 18 4 4"/><path d="m12 18-4 4"/><path d="M12 13v5"/>',
    flask: '<path d="M14 2v6a2 2 0 0 0 .245.96l5.51 10.08A2 2 0 0 1 18 22H6a2 2 0 0 1-1.755-2.96l5.51-10.08A2 2 0 0 0 10 8V2"/><path d="M6.453 15h11.094"/><path d="M8.5 2h7"/>',
    truck: '<path d="M14 18V6a2 2 0 0 0-2-2H4a2 2 0 0 0-2 2v11a1 1 0 0 0 1 1h2"/><path d="M15 18H9"/><path d="M19 18h2a1 1 0 0 0 1-1v-3.65a1 1 0 0 0-.22-.624l-3.48-4.35A1 1 0 0 0 17.52 8H14"/><circle cx="17" cy="18" r="2"/><circle cx="7" cy="18" r="2"/>',
    boxes: '<path d="m7.5 4.27 9 5.15"/><path d="M21 8a2 2 0 0 0-1-1.73l-7-4a2 2 0 0 0-2 0l-7 4A2 2 0 0 0 3 8v8a2 2 0 0 0 1 1.73l7 4a2 2 0 0 0 2 0l7-4A2 2 0 0 0 21 16Z"/><path d="m3.3 7 8.7 5 8.7-5"/><path d="M12 22V12"/>',
    store: '<path d="m2 7 4.41-4.41A2 2 0 0 1 7.83 2h8.34a2 2 0 0 1 1.42.59L22 7"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/><path d="M15 22v-4a2 2 0 0 0-2-2h-2a2 2 0 0 0-2 2v4"/><path d="M2 7h20"/>',
    chart: '<path d="M3 3v16a2 2 0 0 0 2 2h16"/><path d="M18 17V9"/><path d="M13 17V5"/><path d="M8 17v-3"/>',
    left: '<path d="m12 19-7-7 7-7"/><path d="M19 12H5"/>',
    menu: '<path d="M4 12h16"/><path d="M4 18h16"/><path d="M4 6h16"/>',
    logout: '<path d="m16 17 5-5-5-5"/><path d="M21 12H9"/><path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"/>',
  };
  const icon = (n) => `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${P[n]}</svg>`;
  window.ICON = icon;
  const on = document.body.dataset.nav;
  const item = (key, label, ic, href, n) =>
    `<a class="navitem${on === key ? " on" : ""}" href="${href}"${on === key ? ' aria-current="page"' : ""}>${icon(ic)}${label}${n ? `<span class="n${key === "initiatives" ? " mine" : ""}">${n}</span>` : ""}</a>`;
  const side = `<nav class="side" aria-label="Main">
    <div class="brand"><span class="mark" aria-hidden="true"></span>Procurement Hub</div>
    ${item("home", "Needs you", "inbox", "#", "3")}
    ${item("notif", "Notifications", "bell", "#")}
    <div class="navlabel">Work</div>
    ${item("req", "Requirements", "clip", "#")}
    ${item("proj", "Projects", "folder", "#")}
    ${item("act", "Activities", "msg", "#")}
    ${item("ai", "Action items", "todo", "#")}
    <div class="navlabel">Development</div>
    ${item("overview", "Overview", "telescope", "overview.html")}
    ${item("initiatives", "Initiatives", "flask", "initiatives.html", "4")}
    <div class="navlabel">Inventory</div>
    ${item("stock", "Stock on hand", "boxes", "#")}
    <div class="navlabel">Reports</div>
    ${item("rep", "Reports", "chart", "#")}
    <div class="navlabel">Master data</div>
    ${item("ven", "Vendors", "store", "#")}
  </nav>`;
  const top = `<header class="top">
    <button class="btn icon menu-btn" aria-label="Open menu">${icon("menu")}</button>
    <span class="back">${icon("left")}Back</span>
    <div class="right">
      <span class="demo">Preview · illustrative data</span>
      <span class="bell muted">Notifications</span>
      <span class="who">Rizky Research</span>
      <span class="btn sm">${icon("logout")}Sign out</span>
    </div>
  </header>`;
  const main = document.querySelector("main");
  const shell = document.createElement("div");
  shell.className = "shell";
  shell.innerHTML = side + `<div class="col">${top}</div>`;
  document.body.prepend(shell);
  shell.querySelector(".col").appendChild(main);
})();
