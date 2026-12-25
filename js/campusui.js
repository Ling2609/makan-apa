// =============================================================
// campusui.js: the first screen. What's sold at the cafeteria for the money you have, one dish, then what you really paid.
// The dish is in the address (#campus?d=id), so Back returns to the list. makanui.js passes `api`, as it does for Tahan.
// =============================================================
/* global FoodArt, CAMPUS_NAME, loadCampus, saveCampus, campusList, parseMenu, menuSlots, craveOrder, dietRules, allergenName, validateUsuals, USUAL_MAX, addDays */
const CAMPUS_UI = (function () {
  "use strict";
  let ui = null, api = null, reveal = false, justPaid = null, done = null, shown = [];
  const $ = sel => ui.view.querySelector(sel);
  const $$ = sel => [...ui.view.querySelectorAll(sel)];
  const frame = (cls, html) => { ui.view.innerHTML = `<div class="page decide ${cls}">${html}</div>`; };
  const once = fn => () => { if (ui.busy()) return; ui.guard(); fn(); };
  const CAPS = [6, 8, 10, 0];
  const FOR = { B: "breakfast", L: "lunch", D: "dinner", S: "supper" };

  function lists() {
    const p = api.prefs(), day = api.day();
    return campusList({ diet: ui.profile().diet, slot: day.slot, today: api.today(), state: loadCampus(), own: p.own, paid: p.paid, never: p.never, ate: day.ate, cap: p.cap, left: day.left });
  }
  const artOf = x => (x.own ? { n: x.n } : { id: x.id });
  function when(x) {
    if (!x.checked) return x.sample ? "Sample price" : "Your price";
    const today = api.today();
    return x.checked === today ? "You paid this today" : x.checked === addDays(today, -1) ? "You paid this yesterday" : `You paid this on ${new Date(`${x.checked}T12:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "short" })}`;
  }
  const place = x => (x.own ? x.at || "Your usual" : x.at);

  function render(u, a) {
    ui = u; api = a;
    const id = new URLSearchParams(location.hash.split("?")[1] || "").get("d");
    if (!id) { done = null; return list(); }
    if (done && done.id === id) return finished();
    const l = lists(), x = l.can.concat(l.over, l.gone).find(r => r.id === id);
    if (x) dish(x); else list(); // sold out of the list by a rule or meal time that changed since
  }
  function again(msg) {
    render(ui, api); ui.view.scrollTo(0, 0);
    const h = $("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    if (msg) ui.say(msg);
  }

  // ---------- 1. what's there ----------
  function list() {
    const l = lists(), p = api.prefs(), day = api.day(), [first, ...rest] = l.can, n = l.can.length;
    const time = new Date().toLocaleTimeString("en-MY", { hour: "numeric", minute: "2-digit" });
    const row = x => `<li><a class="cp-row${x.sold ? " sold" : ""}" href="#campus?d=${x.id}">${FoodArt.plate(artOf(x))}<span><strong>${ui.esc(x.n)}</strong><small>${ui.esc(place(x))}. ${x.sold ? "Sold out today" : when(x)}</small></span><b class="num${justPaid === x.id ? " stamp" : ""}">${ui.rm(x.rm)}</b></a></li>`;
    frame("cp-list", `
      ${api.modeNav("out")}
      <p class="cp-where">${ui.icon("pin")} ${CAMPUS_NAME}, ${ui.esc(time)}</p>
      <h1>${n ? `${n} ${n === 1 ? "thing" : "things"} you can get for ${FOR[day.slot]}.` : l.over.length ? "Nothing here at that price." : `Nothing here fits you for ${FOR[day.slot]}.`}</h1>
      <div class="cp-cash" role="group" aria-label="Most to spend">${CAPS.map(c => `<button type="button" data-cap="${c}" aria-pressed="${c === p.cap}">${c ? `RM ${c}` : "Any"}</button>`).join("")}</div>
      ${day.left !== undefined ? `<p class="cp-left">You have ${ui.rm(day.left)} left ${day.until}.</p>` : ""}
      ${first ? `<a class="cp-first" href="#campus?d=${first.id}"><span><strong>${ui.esc(first.n)}</strong><small>${ui.esc(place(first))}</small><b class="num${justPaid === first.id ? " stamp" : ""}">${ui.rm(first.rm)}</b><small>${when(first)}</small></span>${FoodArt.plate(artOf(first))}</a>` : ""}
      ${n > 1 ? `<div class="cp-choose"><button type="button" class="btn decide-go" id="cp-pick">Can't decide. Choose for me</button></div>` : ""}
      ${rest.length || l.gone.length ? `<ul class="cp-rows">${rest.concat(l.gone).map(row).join("")}</ul>` : ""}
      ${l.over.length ? `<p class="cp-note">${l.over.length} more ${l.over.length === 1 ? "costs" : "cost"} over ${ui.rm(Math.min(p.cap || Infinity, day.left === undefined ? Infinity : day.left))}.</p>` : ""}
      ${n ? "" : `<div class="decide-actions">${p.cap ? `<button type="button" class="btn decide-go" id="cp-any">Show any price</button>` : ""}<a class="btn btn-quiet" href="#cook">Cook instead</a><a class="btn btn-quiet" href="#dapur">Find free food</a></div>`}
      <div class="cp-foot"><p>The stalls and prices marked “Sample” are made up for now. Type what you paid and yours replace them. This app is made by a student, not by APU.</p>
        <button type="button" class="btn btn-quiet" id="cp-add">${ui.icon("plus")} Add a stall's menu</button><a class="btn btn-quiet" href="#home?s=${day.slot}">${ui.icon("store")} Not on campus</a></div>`);
    justPaid = null;
    $$("[data-cap]").forEach(b => b.addEventListener("click", () => {
      const q = api.prefs(); q.cap = Number(b.dataset.cap); api.savePrefs(q);
      list(); const el = $(`[data-cap="${q.cap}"]`); if (el) el.focus(); ui.say($("h1").textContent);
    }));
    const any = $("#cp-any"); if (any) any.addEventListener("click", () => { const q = api.prefs(); q.cap = 0; api.savePrefs(q); again(); });
    $("#cp-add").addEventListener("click", addStall);
    const pick = $("#cp-pick"); if (pick) pick.addEventListener("click", choose);
  }
  // A different dish each time, until they've all had a turn
  function choose() {
    const can = lists().can, main = can.filter(x => !x.snack), all = main.length ? main : can; let left = all.filter(x => !shown.includes(x.id));
    if (!left.length) { const last = shown[shown.length - 1]; shown = []; left = all.filter(x => x.id !== last); }
    if (!left.length) return;
    const x = left[Math.floor(Math.random() * left.length)];
    shown.push(x.id); reveal = true; location.hash = `#campus?d=${x.id}`;
  }

  // ---------- 2. one dish ----------
  function dish(x) {
    const covered = reveal, order = x.own ? null : craveOrder(x.id), meal = api.buyMeal(x.id); reveal = false;
    frame("decide-pick cp-dish", `
      <div class="dish-stage${covered ? " covered" : ""}">${FoodArt.plate(artOf(x))}${covered ? FoodArt.cover() : ""}</div>
      <a class="decide-back" href="#campus">${ui.icon("back")} All the food</a>
      <div class="decide-verdict"><h1>${ui.esc(x.n)}</h1>
        <p class="decide-facts"><span class="num">${ui.rm(x.rm)}</span>, ${ui.esc(place(x))}</p>
        <p class="cp-when">${x.sold ? "Marked sold out today" : when(x)}</p>
        ${order ? `<p class="cp-say"><small>Say this</small>“${ui.esc(order)}”</p>` : ""}</div>
      <p class="decide-may">${ui.esc(api.mayContain(meal))}</p>
      <div class="decide-actions"><button type="button" class="btn decide-go" id="cp-eat">I got this</button>
        ${covered || shown.includes(x.id) ? `<button type="button" class="btn btn-quiet" id="cp-nah">Nah</button>` : ""}
        <button type="button" class="btn btn-quiet" id="cp-gone">${x.sold ? "It's back" : "Sold out"}</button></div>`);
    $("#cp-eat").addEventListener("click", () => paid(x));
    const nah = $("#cp-nah"); if (nah) nah.addEventListener("click", once(choose));
    $("#cp-gone").addEventListener("click", once(() => {
      const c = loadCampus(); if (x.sold) delete c.gone[x.id]; else c.gone[x.id] = api.today();
      saveCampus(c); ui.say(x.sold ? `${x.n} is back` : `${x.n} marked sold out for today`); location.hash = "#campus";
    }));
  }

  // ---------- 3. what it really cost ----------
  function paid(x) {
    // The meal it was. Lunch already logged? Then this is something extra, unless they say it replaces it
    const now = api.day().slot, had = s => { const l = api.logged(s).prev; return l && (l.label || "what you logged"); }, guess = x.snack || had(now) ? "S" : now;
    const options = ["B", "L", "D", "S"].map(s => `<option value="${s}"${s === guess ? " selected" : ""}>${s === "S" ? "A drink, snack or extra" : ui.esc(`${{ B: "Breakfast", L: "Lunch", D: "Dinner" }[s]}${had(s) ? `, instead of ${had(s)}` : ""}`)}</option>`).join("");
    ui.openSheet("What did you pay?", `<form id="cp-paid" novalidate>
        <p>${x.sample ? `RM ${x.rm.toFixed(2)} is only a sample. The price you type replaces it.` : `It was ${ui.rm(x.rm)} last time.`}</p>
        <div class="cp-step"><button type="button" data-by="-0.5" aria-label="50 sen less">−</button><label><span class="sr-only">Price in RM</span><span aria-hidden="true">RM</span><input id="cp-rm" type="number" inputmode="decimal" min="0" max="200" step="0.1" value="${x.rm.toFixed(2)}"></label><button type="button" data-by="0.5" aria-label="50 sen more">+</button></div>
        <label class="field-label" for="cp-slot">It was</label><select id="cp-slot" class="text-input">${options}</select>
        <div id="cp-error" role="alert"></div>
        <div class="sheet-actions"><button class="btn" type="submit">${ui.icon("check")} That's what I paid</button></div></form>`, root => {
      const form = root.querySelector("#cp-paid"), input = root.querySelector("#cp-rm");
      root.querySelectorAll("[data-by]").forEach(b => b.addEventListener("click", () => { input.value = Math.min(200, Math.max(0, (Number(input.value) || 0) + Number(b.dataset.by))).toFixed(2); ui.say(`RM ${input.value}`); }));
      form.addEventListener("submit", e => {
        e.preventDefault();
        const v = Math.round(Number(input.value) * 100) / 100;
        if (input.value === "" || !Number.isFinite(v) || v < 0 || v > 200) return ui.showError(root.querySelector("#cp-error"), "Type a price from RM 0 to RM 200.", form);
        const slot = root.querySelector("#cp-slot").value, p = api.prefs(), before = { paid: p.paid[x.id], rm: x.rm, checked: loadCampus().paid[x.id] };
        const log = api.logged(slot);
        const more = slot === "S" && log.prev && log.prev.label; // a second snack is added to the first
        if (more) api.ate(slot, null, Math.round(((log.prev.rm || 0) + v) * 100) / 100, `${more}, ${x.n}`.slice(0, 80)); else api.ate(slot, api.buyMeal(x.id), v);
        api.setPaid(x.id, v);
        const c = loadCampus(); c.paid[x.id] = api.today(); delete c.gone[x.id]; saveCampus(c);
        done = { id: x.id, x, v, slot, log, before }; justPaid = x.id; shown = [];
        ui.closeSheet(); again(`${x.n} added to your day`);
      });
    });
  }
  function finished() {
    const { x, v, slot, log, before } = done, day = api.day();
    frame("decide-done cp-done", `
      <div class="dish-stage">${FoodArt.plate(artOf(x))}</div>
      <h1>Enjoy it.</h1>
      <p class="decide-lead">${ui.esc(x.n)}, ${ui.rm(v)}. ${v === x.rm && !x.sample ? "Same price as last time." : "I'll use your price from now on."}</p>
      ${day.left !== undefined ? `<p class="decide-lead">You have ${ui.rm(day.left)} left ${day.until}.</p>` : ""}
      <div class="decide-actions"><a class="btn decide-go" href="#day">See my day</a><button type="button" class="btn btn-quiet" id="cp-undo">Undo</button></div>`);
    $("#cp-undo").addEventListener("click", once(() => {
      api.undo(log, slot);
      const p = api.prefs(), c = loadCampus();
      if (x.own) p.own = p.own.map(u => (u.id === x.id ? { ...u, rm: before.rm } : u)); else if (before.paid === undefined) delete p.paid[x.id]; else p.paid[x.id] = before.paid;
      if (before.checked) c.paid[x.id] = before.checked; else delete c.paid[x.id];
      api.savePrefs(p); saveCampus(c); done = null; justPaid = null; again("Undone. It's off your day");
    }));
  }

  // ---------- a stall of your own ----------
  function addStall() {
    const rules = dietRules(ui.profile().diet), ruleWords = rules.map(r => ({ halal: "halal", vegetarian: "vegetarian", noBeef: "no beef" }[r] || `no ${allergenName(r).toLowerCase()}`));
    ui.openSheet("Add a stall's menu", `<form id="cp-menu" class="other-form" novalidate>
        <p>One dish on each line, with the price at the end. Got a photo of the board? Most phones let you hold the words in the photo to copy them, then paste them here.</p>
        <label class="field-label" for="cp-stall">Stall</label><input id="cp-stall" class="text-input" type="text" maxlength="60" autocomplete="off" placeholder="e.g. Warung Mak Cik">
        <label class="field-label" for="cp-text">Dishes and prices</label><textarea id="cp-text" class="text-input" rows="6" placeholder="Nasi ayam 6.50&#10;Mee goreng 7"></textarea>
        ${rules.length ? `<label class="us-safe"><input type="checkbox" id="cp-safe"><span>All of these are safe for me (${ui.esc(ruleWords.join(", "))}). I can't check meals you add.</span></label>` : ""}
        <div id="cp-menu-error" role="alert"></div>
        <div class="sheet-actions"><button class="btn" type="submit">${ui.icon("plus")} Add</button></div></form>`, root => {
      const form = root.querySelector("#cp-menu"), fail = t => ui.showError(root.querySelector("#cp-menu-error"), t, form);
      form.addEventListener("submit", e => {
        e.preventDefault();
        const { dishes, bad } = parseMenu(root.querySelector("#cp-text").value), p = api.prefs(), place = root.querySelector("#cp-stall").value.trim();
        if (!place) return fail("Type the stall's name.");
        if (bad.length) return fail(`I can't find a price in “${ui.esc(bad[0])}”. Put it at the end of the line, like: Nasi ayam 6.50`);
        if (!dishes.length) return fail("Type at least one dish and its price.");
        if (rules.length && !root.querySelector("#cp-safe").checked) return fail("Confirm they're safe for you first, or leave out the ones that aren't.");
        // The same stall again: new prices replace the old ones
        const keep = p.own.filter(u => !(u.place.toLowerCase() === place.toLowerCase() && dishes.some(d => d.n.toLowerCase() === u.n.toLowerCase())));
        if (keep.length + dishes.length > USUAL_MAX) return fail(`I can keep ${USUAL_MAX} of your meals. Remove some under Menu, My usual places.`);
        const stamp = Date.now().toString(36);
        p.own = validateUsuals(keep.concat(dishes.map((d, i) => ({ id: `u${stamp}${i.toString(36)}`, n: d.n, place, rm: d.rm, base: d.base, slots: menuSlots(d.n), ok: rules }))));
        api.savePrefs(p); ui.closeSheet(); again(`${dishes.length} ${dishes.length === 1 ? "dish" : "dishes"} added from ${place}`);
      });
    });
  }
  return { render };
})();
