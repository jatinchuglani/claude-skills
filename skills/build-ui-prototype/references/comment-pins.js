/*
 * Comment Pins: click-to-comment review feedback for any HTML prototype.
 * Framework-free, no dependencies, no design-system classes (styles itself via cpins-* classes).
 *
 * Reviewers click "Comment mode", click anywhere on the mock, and leave a name + note.
 * Each pin stores: project, screen, x, y, target (what they clicked), name, text, status, ts.
 *
 * Drop-in: paste this file inside a script tag at the END of body (single-file mocks), or put it
 * in public/ and load it with a script src tag from index.html (scaffolded apps).
 * (Never write a literal closing script tag in this comment: it ends an inlined script early.)
 *
 * Optional config, set in an earlier script tag:
 *   window.COMMENT_PINS = {
 *     project: "checkout-redesign-v2",    // groups pins; defaults to document.title
 *     screen: () => currentScreenName,    // function or string; else nearest [data-screen], else path+hash
 *     api: "https://feedback.example.com/api/prototype"  // optional shared store; omit = localStorage
 *   };
 *
 * Theming: override the CSS variables to match your design system, e.g.
 *   :root { --cpins-accent: var(--brand-primary); --cpins-font: inherit; }
 *
 * Hide for clean screenshots / source-verification: add ?comments=off to the URL.
 *
 * This is review chrome, not product UI. Never put customer or confidential data in a comment
 * if the prototype is hosted somewhere broadly visible.
 */
(function () {
  if (/[?&]comments=off\b/.test(location.search)) return;

  var cfg = Object.assign({ project: document.title || "prototype", screen: null, api: null }, window.COMMENT_PINS || {});
  var LS_KEY = "comment-pins:" + cfg.project;
  var NAME_KEY = "comment-pins:name";
  var TIMEOUT_MS = 35000; // a sleeping free-tier server can take 20-30s to wake

  function screenId() {
    if (typeof cfg.screen === "function") return String(cfg.screen());
    if (cfg.screen) return String(cfg.screen);
    var el = document.querySelector("[data-screen]");
    if (el) return el.getAttribute("data-screen");
    return (location.pathname.split("/").pop() || "index") + (location.hash || "");
  }

  // ---------- storage ----------
  function loadLocal() {
    try { return JSON.parse(localStorage.getItem(LS_KEY) || "[]"); } catch (e) { return []; }
  }
  function saveLocal(list) { localStorage.setItem(LS_KEY, JSON.stringify(list)); }

  function apiFetch(path, opts) {
    var ctrl = new AbortController();
    var t = setTimeout(function () { ctrl.abort(); }, TIMEOUT_MS);
    return fetch(cfg.api.replace(/\/$/, "") + path, Object.assign({ signal: ctrl.signal, headers: { "Content-Type": "application/json" } }, opts))
      .then(function (r) { clearTimeout(t); if (!r.ok) throw new Error("HTTP " + r.status); return r.json(); })
      .catch(function (e) { clearTimeout(t); throw e; });
  }

  var pins = loadLocal();   // local copy is always kept, even in api mode (backstop)
  var serverState = cfg.api ? "loading" : "local"; // local | loading | ok | offline

  function persist() { saveLocal(pins); }

  function syncFromServer() {
    if (!cfg.api) return;
    serverState = "loading"; renderToolbar();
    apiFetch("/comments?project=" + encodeURIComponent(cfg.project))
      .then(function (rows) {
        var byId = {};
        pins.forEach(function (p) { byId[p.id] = p; });
        (rows || []).forEach(function (r) { r.synced = true; byId[r.id] = Object.assign(byId[r.id] || {}, r); });
        pins = Object.keys(byId).map(function (k) { return byId[k]; });
        persist(); serverState = "ok"; render();
      })
      .catch(function () { serverState = "offline"; render(); });
  }

  function pushPin(p) {
    if (!cfg.api) return;
    apiFetch("/comments", { method: "POST", body: JSON.stringify(p) })
      .then(function () { p.synced = true; persist(); render(); })
      .catch(function () { p.synced = false; persist(); render(); }); // keep the pin; never lose a note silently
  }

  // ---------- DOM ----------
  var style = document.createElement("style");
  style.textContent = [
    ":root{--cpins-accent:#0b5cff;--cpins-ok:#2e844a;--cpins-warn:#dd7a01;--cpins-err:#c23934;--cpins-bg:#fff;--cpins-fg:#181818;--cpins-muted:#5c5c5c;--cpins-border:#d8d8d8;--cpins-font:system-ui,-apple-system,Segoe UI,Roboto,sans-serif}",
    ".cpins-layer{position:absolute;top:0;left:0;width:100%;height:0;z-index:9001;pointer-events:none}",
    ".cpins-pin{position:absolute;transform:translate(-50%,-50%);pointer-events:auto;width:1.75rem;height:1.75rem;border-radius:50%;",
    "  display:flex;align-items:center;justify-content:center;font:700 .75rem var(--cpins-font);cursor:pointer;",
    "  background:var(--cpins-accent);color:#fff;border:2px solid #fff;box-shadow:0 2px 4px rgba(0,0,0,.3)}",
    ".cpins-pin.is-resolved{background:var(--cpins-ok)}",
    ".cpins-pin.is-unsynced{background:var(--cpins-warn)}",
    ".cpins-overlay{position:fixed;inset:0;z-index:9000;cursor:crosshair;background:rgba(0,0,0,.03);outline:3px dashed var(--cpins-accent);outline-offset:-3px}",
    ".cpins-pop,.cpins-card{font:400 .875rem/1.4 var(--cpins-font);color:var(--cpins-fg);background:var(--cpins-bg);border:1px solid var(--cpins-border);border-radius:.5rem;box-shadow:0 4px 16px rgba(0,0,0,.15)}",
    ".cpins-pop{position:absolute;z-index:9002;width:20rem}",
    ".cpins-pop-body,.cpins-card-body{padding:.75rem 1rem}",
    ".cpins-card-hdr{padding:.75rem 1rem 0}.cpins-card-foot{display:flex;gap:.5rem;padding:.5rem 1rem .75rem;border-top:1px solid var(--cpins-border)}",
    ".cpins-h{font-weight:700;font-size:1rem;margin:0 0 .5rem}",
    ".cpins-muted{color:var(--cpins-muted);font-size:.75rem;margin:0 0 .5rem}.cpins-error{color:var(--cpins-err);font-size:.75rem}",
    ".cpins-text{margin:.5rem 0}.cpins-strong{font-weight:700;margin:0}.cpins-row{padding:.5rem 0;border-bottom:1px solid var(--cpins-border)}",
    ".cpins-input{display:block;box-sizing:border-box;width:100%;margin:0 0 .5rem;padding:.4rem .6rem;font:inherit;border:1px solid var(--cpins-border);border-radius:.25rem}",
    ".cpins-actions{display:flex;flex-wrap:wrap;justify-content:flex-end;gap:.5rem}",
    ".cpins-btn{font:600 .8125rem var(--cpins-font);padding:.35rem .9rem;border-radius:1rem;cursor:pointer;border:1px solid var(--cpins-border)}",
    ".cpins-btn-neutral{background:var(--cpins-bg);color:var(--cpins-accent)}.cpins-btn-brand{background:var(--cpins-accent);border-color:var(--cpins-accent);color:#fff}",
    ".cpins-badge{font:600 .75rem var(--cpins-font);padding:.2rem .6rem;border-radius:1rem;background:#ececec;color:var(--cpins-fg)}.cpins-badge.is-warn{background:var(--cpins-warn);color:#fff}",
    ".cpins-bar{position:fixed;left:1rem;bottom:1rem;z-index:9003;display:flex;gap:.5rem;align-items:center}",
    ".cpins-panel{position:fixed;left:1rem;bottom:4rem;z-index:9003;width:24rem;max-height:60vh;overflow:auto}"
  ].join("\n");
  document.head.appendChild(style);

  var layer = document.createElement("div"); layer.className = "cpins-layer";
  var bar = document.createElement("div"); bar.className = "cpins-bar";
  var overlay = null, pop = null, panel = null, commentMode = false, lastScreen = screenId();
  document.body.appendChild(layer); document.body.appendChild(bar);

  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function btn(label, variant, onClick) { var b = el("button", "cpins-btn " + (variant || "cpins-btn-neutral"), label); b.type = "button"; b.addEventListener("click", onClick); return b; }

  function docWidth() { return Math.max(document.documentElement.scrollWidth, 1); }
  function screenPins(includeArchived) {
    var s = screenId();
    return pins.filter(function (p) { return p.screen === s && (includeArchived || p.status !== "archived"); });
  }

  function renderToolbar() {
    bar.textContent = "";
    var open = screenPins().filter(function (p) { return p.status === "open"; }).length;
    bar.appendChild(btn(commentMode ? "Exit comment mode" : "Comment mode", commentMode ? "cpins-btn-brand" : "cpins-btn-neutral", toggleMode));
    bar.appendChild(btn("Comments (" + open + " open)", "cpins-btn-neutral", togglePanel));
    var status = { local: "Saved in this browser only", loading: "Connecting to comment server…", ok: "Shared", offline: "Comment server unreachable; saving locally" }[serverState];
    bar.appendChild(el("span", "cpins-badge" + (serverState === "offline" ? " is-warn" : ""), status));
  }

  function renderPins() {
    layer.textContent = "";
    var w = docWidth();
    screenPins().forEach(function (p, i) {
      var d = el("div", "cpins-pin" + (p.status === "resolved" ? " is-resolved" : "") + (cfg.api && !p.synced ? " is-unsynced" : ""), String(i + 1));
      d.style.left = (p.x * w) + "px"; d.style.top = p.y + "px";
      d.title = p.name + ": " + p.text;
      d.addEventListener("click", function (e) { e.stopPropagation(); showPin(p, d); });
      layer.appendChild(d);
    });
  }

  function render() { renderToolbar(); renderPins(); if (panel) renderPanel(); }

  function closePop() { if (pop) { pop.remove(); pop = null; } }

  function placePop(px, py) {
    pop.style.left = Math.min(px + 16, document.documentElement.scrollWidth - 340) + "px";
    pop.style.top = (py + 16) + "px";
    document.body.appendChild(pop);
  }

  function popShell(title) {
    closePop();
    pop = el("section", "cpins-pop");
    pop.setAttribute("role", "dialog");
    var body = el("div", "cpins-pop-body");
    body.appendChild(el("h2", "cpins-h", title));
    pop.appendChild(body);
    return body;
  }

  function targetLabel(cx, cy) {
    if (overlay) overlay.style.display = "none";
    var t = document.elementFromPoint(cx, cy);
    if (overlay) overlay.style.display = "";
    if (!t) return "";
    var labelled = t.closest("[data-comment-label],[aria-label],button,a,th,label,h1,h2,h3");
    var src = labelled || t;
    var txt = src.getAttribute("data-comment-label") || src.getAttribute("aria-label") || src.textContent || "";
    // Landed on a big container: name it by its first heading, not all its text.
    if (txt.length > 80) {
      var h = src.querySelector("h1,h2,h3,legend,[role=heading]");
      if (h) txt = h.textContent;
      else txt = ((src.innerText || "").split("\n").filter(function (l) { return l.trim(); })[0] || txt);
    }
    return txt.replace(/\s+/g, " ").trim().slice(0, 80);
  }

  function newPinForm(e) {
    var px = e.clientX + window.scrollX, py = e.clientY + window.scrollY;
    var target = targetLabel(e.clientX, e.clientY);
    var body = popShell("Add a comment");
    if (target) body.appendChild(el("p", "cpins-muted", "On: " + target));
    var name = el("input", "cpins-input"); name.placeholder = "Your name"; name.value = localStorage.getItem(NAME_KEY) || "";
    var text = el("textarea", "cpins-input"); text.placeholder = "What should change, or what's confusing?"; text.rows = 3;
    body.appendChild(name); body.appendChild(text);
    var actions = el("div", "cpins-actions");
    actions.appendChild(btn("Cancel", "cpins-btn-neutral", closePop));
    actions.appendChild(btn("Post", "cpins-btn-brand", function () {
      if (!text.value.trim()) { text.focus(); return; }
      localStorage.setItem(NAME_KEY, name.value.trim());
      var p = {
        id: Date.now().toString(36) + Math.random().toString(36).slice(2, 7),
        project: cfg.project, screen: screenId(), x: px / docWidth(), y: py,
        viewport: window.innerWidth, target: target,
        name: name.value.trim() || "Anonymous", text: text.value.trim(),
        status: "open", ts: new Date().toISOString(), synced: false
      };
      pins.push(p); persist(); pushPin(p); closePop(); render();
    }));
    body.appendChild(actions);
    placePop(px, py);
    (name.value ? text : name).focus();
  }

  // In shared (api) mode only the admin can change status: ask for the token once per tab session.
  function setStatus(p, status) {
    if (!cfg.api) { p.status = status; persist(); closePop(); render(); return; }
    var token = sessionStorage.getItem("comment-pins:admin") || window.prompt("Admin token (only the prototype owner can resolve or archive):");
    if (!token) return;
    var path = { resolved: "/comments/" + p.id + "/resolve", open: "/comments/" + p.id + "/reopen", archived: "/comments/" + p.id };
    apiFetch(path[status], { method: status === "archived" ? "DELETE" : "PUT", headers: { "Content-Type": "application/json", Authorization: "Bearer " + token } })
      .then(function () { sessionStorage.setItem("comment-pins:admin", token); p.status = status; persist(); closePop(); render(); })
      .catch(function () { sessionStorage.removeItem("comment-pins:admin"); window.alert("Wrong admin token, or the server is unreachable. Nothing was changed."); });
  }

  function showPin(p, anchor) {
    var body = popShell(p.name);
    body.appendChild(el("p", "cpins-muted", new Date(p.ts).toLocaleString() + (p.target ? " · on: " + p.target : "")));
    body.appendChild(el("p", "cpins-text", p.text));
    if (cfg.api && !p.synced) body.appendChild(el("p", "cpins-error", "Not saved to the server yet."));
    var actions = el("div", "cpins-actions");
    if (cfg.api && !p.synced) actions.appendChild(btn("Retry save", "cpins-btn-neutral", function () { pushPin(p); closePop(); }));
    if (p.status === "open") actions.appendChild(btn("Resolve", "cpins-btn-neutral", function () { setStatus(p, "resolved"); }));
    else actions.appendChild(btn("Reopen", "cpins-btn-neutral", function () { setStatus(p, "open"); }));
    actions.appendChild(btn("Archive", "cpins-btn-neutral", function () { setStatus(p, "archived"); }));
    actions.appendChild(btn("Close", "cpins-btn-brand", closePop));
    body.appendChild(actions);
    var r = anchor.getBoundingClientRect();
    placePop(r.left + window.scrollX, r.top + window.scrollY);
  }

  function toggleMode() {
    commentMode = !commentMode;
    closePop();
    if (commentMode) {
      overlay = el("div", "cpins-overlay");
      overlay.addEventListener("click", newPinForm);
      document.body.appendChild(overlay);
    } else if (overlay) { overlay.remove(); overlay = null; }
    renderToolbar();
  }

  function asText(list) {
    return list.map(function (p) {
      return "- [" + p.status + "] " + p.screen + (p.target ? " › " + p.target : "") + " — " + p.name + ": " + p.text;
    }).join("\n");
  }

  function download(name, data) {
    var a = el("a"); a.href = URL.createObjectURL(new Blob([data], { type: "application/json" })); a.download = name; a.click();
  }

  function renderPanel() {
    panel.textContent = "";
    var card = el("article", "cpins-card");
    var hdr = el("div", "cpins-card-hdr");
    hdr.appendChild(el("h2", "cpins-h", "Comments on this screen"));
    card.appendChild(hdr);
    var bodyEl = el("div", "cpins-card-body");
    var list = screenPins();
    if (!list.length) bodyEl.appendChild(el("p", "cpins-muted", serverState === "offline" ? "Can't reach the comment server. Showing comments saved in this browser." : "No comments yet. Turn on Comment mode and click the screen."));
    list.forEach(function (p, i) {
      var row = el("div", "cpins-row");
      row.appendChild(el("p", "cpins-strong", (i + 1) + ". " + p.name + (p.status !== "open" ? " (" + p.status + ")" : "")));
      row.appendChild(el("p", null, p.text));
      bodyEl.appendChild(row);
    });
    card.appendChild(bodyEl);
    var foot = el("footer", "cpins-card-foot");
    foot.appendChild(btn("Copy all as text", "cpins-btn-neutral", function () {
      var all = pins.filter(function (p) { return p.status !== "archived"; });
      navigator.clipboard.writeText(asText(all));
    }));
    foot.appendChild(btn("Export JSON", "cpins-btn-neutral", function () {
      download(cfg.project.replace(/\W+/g, "-") + "-comments.json", JSON.stringify(pins, null, 2));
    }));
    card.appendChild(foot);
    panel.appendChild(card);
  }

  function togglePanel() {
    if (panel) { panel.remove(); panel = null; return; }
    panel = el("div", "cpins-panel"); document.body.appendChild(panel); renderPanel();
  }

  document.addEventListener("keydown", function (e) { if (e.key === "Escape") { closePop(); if (commentMode) toggleMode(); } });
  window.addEventListener("resize", renderPins);
  // Mocks often switch screens with React state, not URLs: watch the screen id and redraw.
  setInterval(function () { var s = screenId(); if (s !== lastScreen) { lastScreen = s; closePop(); render(); } }, 800);

  window.CommentPins = { all: function () { return pins.slice(); }, refresh: render, sync: syncFromServer };
  render(); syncFromServer();
})();
