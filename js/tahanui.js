// =============================================================
// tahanui.js: the Tahan screens. How much and how long, what's at home, then a plan that re-does itself
// after every meal. The maths is in tahan.js; makanui.js passes `api` (the day's log and saved choices).
// =============================================================
/* global HOME_ITEMS, PACKS, KEYS, mealById, addDays, allergenName, ingShort, cookItemSafe, craveOf, craveOrder, buyRange, TAHAN_DAYS, KEEP_DAYS,
   loadTahan, saveTahan, tahanLog, tahanSettle, loadJom, readPost, jomWarnings, loadDapur, readCupboard, tahanUnlog, tahanBefore, tahanBought, tahanPlan, tahanNah, tahanSummary, packMeals, dayGap */
const TAHAN_UI = (function () {
  "use strict";
  let ui = null, api = null, memo = null, open = {}, shownPlates = "", fresh = null; // fresh: the meal that just changed, so only that one moves
  const $ = sel => ui.view.querySelector(sel);
  const $$ = sel => [...ui.view.querySelectorAll(sel)];
  const SLOT = { B: "Breakfast", L: "Lunch", D: "Dinner", S: "Supper", X: "Also bought" };
  const date = key => new Date(`${key}T12:00:00`);
  const longDay = key => date(key).toLocaleDateString("en-MY", { weekday: "long", day: "numeric", month: "short" });
  const shortDay = key => date(key).toLocaleDateString("en-MY", { weekday: "short", day: "numeric", month: "short" });
  const plural = (n, w) => `${n} ${w}${n === 1 ? "" : "s"}`;
  const words = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  const money = n => (Number.isInteger(n) ? `RM ${n}` : ui.rm(n));
  const frame = (cls, html) => { ui.view.innerHTML = `<div class="page decide tahan ${cls}">${html}</div>`; };

  // Checked on 22 Dec 2026. Only programmes with a source that says they run now, and how to reach them.
  const HELP = [
    ["Your student affairs office (HEP)", "Ask for “Dapur Siswa” or the campus food bank. Public universities got RM 26 million for this in 2026. Private colleges may have their own fund, so ask there too.", "https://www.utusan.com.my/rencana/2026/12/tiada-mahasiswa-harus-berlapar/", "About Dapur Siswa"],
    ["Menu Rahmah, RM 5 or less", "Over 3,200 places sell a set of rice, chicken or fish, and vegetables. The official site lists them.", "https://menurahmah.kpdn.gov.my", "Find one near you"],
    ["A gurdwara (Sikh temple)", "Many serve free vegetarian meals to anyone, of any religion. Times differ, so call first.", "https://www.google.com/maps/search/?api=1&query=gurdwara", "Find one in Google Maps"]
  ];
  // Free food this phone already knows about: leftover posts still open, and cupboards with something in them
  function freeNow() {
    const prof = ui.profile(), row = (href, em, name, where) => `<li><a class="gv-row text" href="${href}"><span><em>${em}</em><strong>${ui.esc(name)}</strong><small>${ui.esc(where)}</small></span></a></li>`;
    const time = min => new Date(min * 60000).toLocaleString("en-MY", { weekday: "short", hour: "numeric", minute: "2-digit" }), jom = loadJom();
    const posts = jom.seen.filter(s => !jom.mine.includes(s) && !jom.log.some(e => e.s === s)).map(s => ({ s, p: readPost(s) })).filter(x => !jomWarnings(x.p, prof.diet).some(w => ["allergy", "unsure", "nothalal"].includes(w.kind)));
    const cups = loadDapur().seen.map(s => ({ s, c: readCupboard(s) })).filter(x => x.c.items.length);
    const rows = posts.map(({ s, p }) => row(`#jom?p=${s}`, `Until ${time(p.until)}`, p.food, p.where)).concat(cups.map(({ s, c }) => row(`#dapur?c=${s}`, "Food cupboard", c.name, c.items.slice(0, 4).map(i => i.n).join(", "))));
    return rows.length ? `<section class="th-free" aria-labelledby="th-free"><h2 id="th-free">Free food you can get</h2><ul class="gv-rows">${rows.slice(0, 4).join("")}</ul></section>` : "";
  }
  const helpList = rahmah => `<ul class="th-help">${HELP.map(([n, d, href, label]) => `<li><strong>${n}</strong><p>${d}</p><a href="${href}" target="_blank" rel="noopener noreferrer">${label}<span class="sr-only"> (opens another site)</span></a></li>`).join("")}</ul>
      <label class="th-check"><input type="checkbox" id="th-rahmah" ${rahmah ? "checked" : ""}><span>I can get a Menu Rahmah set near me. Use it in my plan</span></label>`;

  const context = t => {
    const p = api.prefs(), prof = ui.profile();
    return { today: api.today(), hour: new Date().getHours(), profile: { ...prof, breakfast: t.meals !== 2, rahmah: prof.rahmah || t.rahmah }, stove: api.stove(p), shop: t.noShop !== api.today(), own: p.own, paid: p.paid, never: p.never, far: p.far };
  };
  // Working the plan out takes a moment on a slow phone, so it's kept until something it depends on changes
  const planKey = (t, ctx) => JSON.stringify([t, ctx]);
  function planFor(t) {
    const ctx = context(t);
    const key = planKey(t, ctx);
    if (!memo || memo.key !== key) memo = { key, plan: tahanPlan(t, ctx), ctx };
    return memo;
  }
  function again(msg) {
    render(ui, api); ui.view.scrollTo(0, 0);
    const h = $("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); }
    if (msg) ui.say(msg);
  }
  const once = fn => () => { if (ui.busy()) return; ui.guard(); fn(); };

  function render(u, a) {
    ui = u; api = a;
    const t = loadTahan(), q = new URLSearchParams(location.hash.split("?")[1] || "");
    // Food just collected from a cupboard (#tahan?food=1&got=rice.eggs)
    const got = (q.get("got") || "").split(".").filter(id => HOME_ITEMS.includes(id));
    if (!t || q.get("new") === "1" || (got.length && api.today() >= t.until)) return start(t, got);
    if (q.get("food") === "1") return food(t, got);
    if (api.today() >= t.until) return finished(t);
    plan(t);
  }

  // ---------- 1. how much, how long ----------
  function start(t, got) {
    const today = api.today(), old = t && today < t.until ? t : null;
    frame("decide-cook th-start", `
      ${api.modeNav("tahan")}
      <div class="th-hero"><h1>Make your food money last.</h1>${FoodArt.plate({ id: "nasilemak" })}</div>
      <p class="lead">Tell me what's left. I'll plan every meal until more comes in.</p>
      <form id="th-form" novalidate>
        <label class="th-field" for="th-rm"><span>I can spend on food</span><span class="th-money"><b>RM</b><input id="th-rm" type="number" inputmode="decimal" min="0" max="3000" step="0.5" placeholder="23" value="${old ? Math.max(0, old.left) : ""}" required></span></label>
        <label class="th-field" for="th-days"><span>Money comes in</span><select id="th-days"><option value="">Choose a day</option>${Array.from({ length: TAHAN_DAYS }, (_, i) => i + 1).map(n => { const k = addDays(today, n); return `<option value="${n}" ${old && old.until === k ? "selected" : ""}>${n === 1 ? "Tomorrow" : `In ${n} days`}, ${shortDay(k)}</option>`; }).join("")}</select></label>
        <label class="th-field" for="th-meals"><span>Each day I eat</span><select id="th-meals"><option value="3">3 meals</option><option value="2" ${(t ? t.meals === 2 : ui.profile().breakfast === false) ? "selected" : ""}>Lunch and dinner</option></select></label>
        <div id="th-error" role="alert"></div>
        <button class="btn decide-go" type="submit">Next: food I already have</button>
        <p class="th-note">Saved on this phone only. No one else sees it.</p>
      </form>`);
    const form = $("#th-form");
    form.addEventListener("submit", e => {
      e.preventDefault();
      const raw = $("#th-rm").value, rm = Math.round(Number(raw) * 100) / 100, n = Number($("#th-days").value);
      if (raw === "" || !Number.isFinite(rm) || rm < 0 || rm > 3000) { ui.showError($("#th-error"), "Type how much is left, from RM 0 to RM 3000.", form); $("#th-rm").focus(); return; }
      if (!n) { ui.showError($("#th-error"), "Choose the day more money comes in. A guess is fine.", form); $("#th-days").focus(); return; }
      saveTahan({ start: today, until: addDays(today, n), first: rm, left: rm, stock: t ? t.stock : {}, meals: Number($("#th-meals").value), rahmah: !!(t && t.rahmah), ...(t && t.basics !== undefined ? { basics: t.basics } : {}), log: tahanBefore(t ? t.log : [], api.eaten(), today), nah: { date: today }, swaps: 0 });
      // Opened from "see other free food", the address is this already, and setting it again would do nothing
      const next = `#tahan?food=1${got.length ? `&got=${got.join(".")}` : ""}`;
      if (location.hash === next) again(); else location.hash = next;
    });
  }

  // ---------- 2. what's at home ----------
  function food(t, got) {
    const today = api.today(), prefs = api.prefs(), items = HOME_ITEMS.filter(id => cookItemSafe(id, ui.profile().diet));
    const n = {};
    items.forEach(id => { if (t.stock[id] && dayGap(t.stock[id].d, today) < (KEEP_DAYS[id] || 60)) n[id] = t.stock[id].n; });
    // A first plan starts from what they already ticked in Cook
    const known = !Object.keys(t.stock).length && !t.log.some(e => !e.pre) ? items.filter(id => prefs.have[id] && !got.includes(id)) : [];
    known.forEach(id => { n[id] = 3; });
    const added = got.filter(id => items.includes(id)), unsafe = got.filter(id => !items.includes(id));
    added.forEach(id => { n[id] = Math.min(30, (n[id] || 0) + 3); });
    const stale = Object.keys(t.stock).filter(id => !n[id] && items.includes(id));
    frame("decide-cook th-food", `
      <a class="decide-back" href="#tahan">${ui.icon("back")} My plan</a>
      <h1>What food do you have?</h1>
      ${added.length ? `<p class="th-note">I added your ${ui.esc(words(added.map(ingShort)))}, as about 3 meals each. Change the numbers below if that's wrong.</p>` : ""}
      ${unsafe.length ? `<p class="th-note">I left out your ${ui.esc(words(unsafe.map(ingShort)))}, because of the food rules you gave me.</p>` : ""}
      ${known.length ? `<p class="th-note">I ticked what you told me you have in Cook. Change anything that's run out.</p>` : ""}
      <form id="th-food">
        <label class="cook-heat">I can use a <select id="th-stove"><option value="1" ${api.stove(prefs) ? "selected" : ""}>stove</option><option value="0" ${api.stove(prefs) ? "" : "selected"}>kettle only</option></select></label>
        <label class="th-check"><input type="checkbox" id="th-basics" ${t.basics === undefined ? (Object.keys(n).length ? "checked" : "") : t.basics ? "checked" : ""}><span>I have cooking oil and salt</span></label>
        ${stale.length ? `<p class="th-note">Your ${ui.esc(words(stale.map(ingShort)))} may be too old now, so I unticked ${stale.length === 1 ? "it" : "them"}. Check before you eat ${stale.length === 1 ? "it" : "them"}.</p>` : ""}
        <div class="cook-items" role="group" aria-label="Food you have">${items.map(id => `<label class="chip"><input type="checkbox" value="${id}" ${n[id] ? "checked" : ""}><span>${FoodArt.item(id)}${ui.esc(ingShort(id))}</span></label>`).join("")}</div>
        <div id="th-counts"></div>
        <button class="btn decide-go" type="submit"></button>
      </form>`);
    const form = $("#th-food"), box = $("#th-counts"), btn = form.querySelector("button[type=submit]");
    const draw = () => {
      const ids = items.filter(id => n[id]);
      btn.textContent = ids.length ? "Make my plan" : "Nothing. Make my plan";
      box.innerHTML = ids.length ? `<h2>About how many meals is each good for?</h2><p class="th-note">A rough guess is fine. Two eggs make one meal.</p><ul class="th-counts">${ids.map(id => `<li>${FoodArt.item(id)}<span class="th-name">${ui.esc(ingShort(id))}</span><span class="th-step"><button type="button" data-n="-1" data-id="${id}" aria-label="Fewer meals of ${ui.esc(ingShort(id))}">−</button><output>${n[id]}</output><button type="button" data-n="1" data-id="${id}" aria-label="More meals of ${ui.esc(ingShort(id))}">+</button></span></li>`).join("")}</ul>` : `<p class="th-note">Tick anything you have. Even half a bag of rice makes the money go further.</p>`;
    };
    draw();
    // Someone with rice at home nearly always has oil and salt, and someone with nothing hasn't. Their own answer wins
    let asked = t.basics !== undefined;
    form.addEventListener("change", e => { if (e.target.type !== "checkbox") return; if (e.target.id === "th-basics") { asked = true; return; } if (e.target.checked) n[e.target.value] = n[e.target.value] || 3; else delete n[e.target.value]; if (!asked) $("#th-basics").checked = Object.keys(n).length > 0; draw(); });
    box.addEventListener("click", e => {
      const b = e.target.closest("[data-n]"); if (!b) return;
      n[b.dataset.id] = Math.min(30, Math.max(1, n[b.dataset.id] + Number(b.dataset.n)));
      b.parentNode.querySelector("output").textContent = n[b.dataset.id];
      ui.say(`${ingShort(b.dataset.id)}: ${plural(n[b.dataset.id], "meal")}`);
    });
    form.addEventListener("submit", e => {
      e.preventDefault();
      const stock = {};
      Object.keys(n).forEach(id => { stock[id] = { n: n[id], d: t.stock[id] && !stale.includes(id) && t.stock[id].n === n[id] ? t.stock[id].d : today }; });
      saveTahan({ ...loadTahan(), stock, basics: $("#th-basics").checked, menu: null });
      const p = api.prefs(); p.stove = $("#th-stove").value === "1"; p.have = Object.fromEntries(Object.keys(stock).map(id => [id, true])); api.savePrefs(p);
      // Going back mustn't count the same food twice
      if (got.length) location.replace("#tahan"); else location.hash = "#tahan";
    });
  }

  // ---------- 3. the plan ----------
  const priceText = m => (m.hi === m.lo ? money(m.lo) : `RM ${m.lo.toFixed(2)} to ${m.hi.toFixed(2)}`);
  function mealRow(t, m) {
    const wait = m.kind === "home" ? m.needs.filter(id => !t.stock[id]) : [];
    const all = m.kind === "home" ? m.dish.contains.concat(m.dish.may).map(allergenName).map(s => s.toLowerCase()) : [];
    const buy = m.kind === "buy" ? api.buyMeal(m.id) : null;
    return `<li class="th-meal${fresh === m.slot ? " fresh" : ""}" data-slot="${m.slot}">${FoodArt.plate(m.kind === "home" ? { name: m.n, use: m.use } : api.artOf(buy))}<p class="th-slot">${SLOT[m.slot]}</p><h3>${ui.esc(m.n)}</h3>
        <p class="th-cost">${m.kind === "home" ? (wait.length ? "Cook it after the shopping above" : `Uses your ${ui.esc(words(m.use.map(ingShort)))}. RM 0`) : `Buy it, ${priceText(m)}`}</p>
        <div class="th-do">${wait.length ? "" : `<button type="button" class="btn" data-ate="${m.slot}">Ate this</button>`}<button type="button" class="btn btn-quiet" data-nah="${m.slot}">Nah<span class="sr-only">, not ${ui.esc(m.n)}</span></button></div>
        <details data-open="${m.slot}" ${open[m.slot] ? "open" : ""}><summary>${m.kind === "home" ? `How to cook it, ${m.dish.min} minutes` : "What it is and where"}</summary>
          ${m.kind === "home" ? `<ol class="cook-steps">${m.dish.steps.map(s => `<li>${ui.esc(s)}.</li>`).join("")}</ol><p class="th-note">${all.length ? `Can contain ${ui.esc(all.join(", "))}. ` : ""}Check the labels on packets and cans.</p>`
          : `<p>${ui.esc(m.d)}.</p><p class="decide-links"><a href="${api.nearHref(buy)}" target="_blank" rel="noopener noreferrer">${ui.icon("pin")} Find it nearby<span class="sr-only"> (opens Google Maps)</span></a></p><p class="th-note">${ui.esc(api.mayContain(buy))}</p>`}</details></li>`;
  }
  // One plate for each day to go: full when the money covers it, an empty outline when it doesn't. The heading says the same in words.
  const PLATE = '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="18" fill="#fffaf0" stroke="#2f6b4a" stroke-width="3"/><circle cx="17" cy="17" r="8" fill="#fff" stroke="#d9cda9" stroke-width="1.5"/><circle cx="26" cy="25" r="5" fill="#c9752f"/><path d="M13 30q-1-6 6-5 0 6-6 5z" fill="#4f8a48"/></svg>';
  const GAP = '<svg viewBox="0 0 40 40" aria-hidden="true" focusable="false"><circle cx="20" cy="20" r="17.5" fill="none" stroke="#7d3517" stroke-width="2.5" stroke-dasharray="5 5"/></svg>';
  const plates = p => { const key = `${p.covers}/${p.days}`, move = key !== shownPlates; shownPlates = key; return p.days < 2 ? "" : `<div class="th-plates${move ? " deal" : ""}${p.days > 16 ? " many" : ""}" aria-hidden="true">${Array.from({ length: p.days }, (_, i) => (i < p.covers ? PLATE : GAP)).join("")}</div>`; };
  function plan(t) {
    const { plan: p, ctx } = planFor(t);
    // Remember what was shown, so tomorrow's meals stay put unless the money or food says otherwise
    if (JSON.stringify(t.menu) !== JSON.stringify(p.menu)) { t = { ...t, menu: p.menu }; saveTahan(t); memo.key = planKey(t, ctx); }
    const today = ctx.today, left = Math.max(0, t.left);
    const now = p.meals.filter(m => m.day === 0), next = p.meals.filter(m => m.day > 0);
    const eaten = t.log.filter(e => e.date === today), end = longDay(t.until);
    const noFood = p.short === null; // it isn't the money: there aren't enough meals I know are safe
    const home = p.enough && p.meals.length && !p.cost && p.planned === p.days; // no more to buy at all
    const head = home ? `Your food at home covers ${p.days === 1 ? "today" : plural(p.days, "day")}.` : p.few ? `${money(left)} covers your next ${p.few === 1 ? "meal" : `${p.few} meals`}.` : p.enough ? `${money(left)} can last ${p.days === 1 ? "today" : plural(p.days, "day")}.` : p.covers ? `${money(left)} covers ${p.covers} of ${plural(p.days, "day")}.` : noFood ? "I can't plan this safely." : `${money(left)} won't cover ${p.over ? "tomorrow" : "today"}.`;
    const say = home ? `That gets you to ${end}, and you keep your ${money(left)}.` : p.enough ? `That gets you to ${end}. It's about ${ui.rm(p.perDay)} a day${p.spare >= 1 ? `, and this plan keeps ${ui.rm(p.spare)} spare` : ""}.`
      : noFood ? "I don't know enough meals that fit your food rules. Add ones you trust in My usual places, and I'll use those."
      : `You need about ${money(p.short)} more to reach ${end}. Don't skip meals. Start here:`;
    const days = [...new Set(next.map(m => m.date))];
    // Buying what's already ticked looks like a mistake unless it says why
    const more = p.shop.filter(id => t.stock[id] && !p.old.includes(id)).map(id => { const uses = p.meals.filter(m => m.use && m.use.includes(id)).length; return uses > t.stock[id].n ? `This plan uses ${ui.esc(ingShort(id))} in ${uses} meals, and yours is enough for ${t.stock[id].n}.` : ""; }).filter(Boolean).join(" ");
    frame(`th-plan ${p.enough ? "th-ok" : "th-short"}`, `
      ${api.modeNav("tahan")}
      <section class="th-head"><h1>${head}</h1>${noFood ? "" : plates(p)}<p class="lead">${say}</p>
        ${p.enough ? "" : noFood ? `<p><a class="btn" href="#usuals">Add my usual meals</a></p>` : helpList(t.rahmah)}
        ${t.left < 0 ? `<p class="th-note">You're ${ui.rm(-t.left)} past what you started with. If you have more than RM 0, correct it below.</p>` : ""}</section>
      ${freeNow()}
      ${p.shop.length ? `<section class="th-card th-shop"><h2>Buy this ${t.noShop === today ? "tomorrow" : "today"}</h2><ul>${p.shop.map((id, i) => `<li>${FoodArt.item(id)}<span>${ui.esc(PACKS[id].name)}${p.packs[i] > 1 ? `, ${p.packs[i]} packs` : ""}</span></li>`).join("")}</ul>
        <p>Up to <strong>${ui.rm(p.shopRm)}</strong>. It goes into ${plural(p.meals.filter(m => m.needs && m.needs.length).length, "meal")} below.${p.basics ? ` You also need cooking oil and salt, and I've kept about ${ui.rm(p.basics)} for them.` : ""}${more ? ` ${more}` : ""}</p>
        <div class="th-do"><button type="button" class="btn" id="th-bought">Bought it</button>${t.noShop === today ? `<button type="button" class="btn btn-quiet" id="th-shop">I can shop today</button>` : `<button type="button" class="btn btn-quiet" id="th-noshop">Can't shop today</button>`}</div></section>` : ""}
      ${p.basics && !p.shop.length && p.meals.some(m => m.kind === "home") ? `<p class="th-note">You'll need cooking oil and salt for this, so I've kept about ${ui.rm(p.basics)} for them.</p>` : ""}
      ${p.soon.length ? `<p class="th-note th-soon">Eat soon, before it spoils: ${ui.esc(words(p.soon.map(ingShort)))}.</p>` : ""}
      <section class="th-card" aria-labelledby="th-today"><h2 id="th-today">Today</h2>
        ${eaten.length ? `<ul class="th-eaten">${eaten.map((e, i) => `<li class="${fresh === e.slot && i === eaten.length - 1 ? "fresh" : ""}"><span>${ui.icon("check")} <strong>${ui.esc(e.n)}</strong><small>${SLOT[e.slot]}, ${e.pre ? "before this plan" : ui.rm(e.rm)}</small></span><button type="button" class="btn btn-ghost" data-undo="${i}">Undo<span class="sr-only"> ${ui.esc(e.n)}</span></button></li>`).join("")}</ul>` : ""}
        ${now.length ? `<ul class="th-meals">${now.map(m => mealRow(t, m)).join("")}</ul>` : `<p>${p.covers || !p.meals.length && p.enough ? "Nothing more to plan today." : "Your money doesn't reach another meal. Try the places above first."}</p>`}
        <button type="button" class="btn btn-quiet th-other" id="th-other">I ate or bought something else</button></section>
      ${days.length ? `<section class="th-card"><h2>Next ${days.length === 1 ? "day" : `${days.length} days`}</h2><ul class="th-days">${days.map(d => `<li><strong>${shortDay(d)}</strong><span>${next.filter(m => m.date === d).map(m => `${ui.esc(m.n)}${m.hi ? ` <em>${ui.rm(m.hi)}</em>` : ""}`).join("<br>")}</span></li>`).join("")}</ul>
        <p class="th-note">${p.covers > p.planned ? "I've kept enough money back for the days after these. " : ""}This changes when you eat something else. Prices are guesses until you tell me what you paid, so I count the higher one.</p></section>` : ""}
      ${p.enough ? `<details class="th-card th-more"><summary>Free and RM 5 food</summary>${helpList(t.rahmah)}</details>` : ""}
      <div class="th-foot"><button type="button" class="btn btn-quiet" id="th-fix">Correct my money</button><a class="btn btn-quiet" href="#tahan?food=1">Change my food</a><a class="btn btn-quiet" href="#tahan?new=1">Start again</a><button type="button" class="btn btn-quiet" id="th-send">Send feedback</button></div>`);
    const set = (next, msg) => { saveTahan(next); again(msg); };
    const click = (sel, fn) => { const el = $(sel); if (el) el.addEventListener("click", once(fn)); };
    $$("[data-ate]").forEach(b => b.addEventListener("click", once(() => {
      const m = now.find(x => x.slot === b.dataset.ate);
      if (m.kind === "home") { api.ate(m.slot, null, m.dish.rm, m.n, { use: m.use, planned: true }); fresh = m.slot; again(`${m.n} logged. RM 0 spent`); fresh = null; } else askPaid(m);
    })));
    $$("[data-nah]").forEach(b => b.addEventListener("click", once(() => {
      const m = now.find(x => x.slot === b.dataset.nah), swapped = tahanNah(t, ctx, m);
      if (!swapped) { ui.say(""); ui.openSheet("That's the one that fits", `<p>Anything else I know for ${SLOT[m.slot].toLowerCase()} would leave you short before ${end}.</p><p>If you eat something else anyway, tell me what it cost and I'll redo the plan.</p><div class="sheet-actions"><button type="button" class="btn" id="th-ok">OK</button></div>`, root => root.querySelector("#th-ok").addEventListener("click", ui.closeSheet)); return; }
      fresh = m.slot; saveTahan(swapped); render(ui, api); fresh = null;
      const row = $(`.th-meal[data-slot="${m.slot}"] h3`); if (row) { row.setAttribute("tabindex", "-1"); row.focus({ preventScroll: true }); ui.say(`How about ${row.textContent}?`); }
    })));
    $$("[data-undo]").forEach(b => b.addEventListener("click", once(() => {
      const e = eaten[Number(b.dataset.undo)];
      if (e.slot === "X") { if (e.n === "Groceries") undoShop(t, e); else saveTahan({ ...t, menu: null, left: Math.round((t.left + (e.set ? 0 : e.rm)) * 100) / 100, log: t.log.filter(x => x !== e) }); } else api.unate(e.slot);
      again(e.pre || e.set ? "Undone. Your money stays as you typed it" : "Undone. The money is back");
    })));
    $$("details[data-open]").forEach(d => d.addEventListener("toggle", () => { open[d.dataset.open] = d.open; }));
    click("#th-bought", () => askShop(t, p));
    click("#th-noshop", () => set({ ...t, noShop: today, menu: null }, "The shopping moved to tomorrow"));
    click("#th-shop", () => set({ ...t, noShop: null, menu: null }, "The shopping is back on today"));
    click("#th-other", () => askOther(t));
    click("#th-fix", () => askMoney("Correct my money", "How much can you spend on food now?", Math.max(0, t.left), 3000, rm => set(tahanSettle(loadTahan(), rm), "Plan updated")));
    click("#th-send", () => feedback(t));
    const r = $("#th-rahmah"); if (r) r.addEventListener("change", () => { const on = r.checked; saveTahan({ ...t, rahmah: on, menu: null }); again(on ? "Menu Rahmah is in your plan" : "Menu Rahmah is out of your plan"); });
  }

  // ---------- small questions ----------
  function askMoney(title, label, value, max, done, extra = "") {
    ui.openSheet(title, `<form id="th-ask" class="other-form" novalidate>${extra}
        <label class="field-label" for="th-ask-rm">${label}</label>
        <span class="money-input"><span>RM</span><input id="th-ask-rm" type="number" inputmode="decimal" min="0" max="${max}" step="0.1" value="${value === "" ? "" : value.toFixed(2)}"></span>
        <div id="th-ask-error" role="alert"></div>
        <div class="sheet-actions"><button class="btn" type="submit">${ui.icon("check")} Save</button></div></form>`, root => {
      const form = root.querySelector("#th-ask"), input = root.querySelector("#th-ask-rm");
      form.addEventListener("submit", e => {
        e.preventDefault();
        const v = Math.round(Number(input.value) * 100) / 100;
        if (input.value === "" || !Number.isFinite(v) || v < 0 || v > max) return ui.showError(root.querySelector("#th-ask-error"), `Type an amount from RM 0 to RM ${max}. If it was free, type 0.`, form);
        const f = new FormData(form); ui.closeSheet(); done(v, f);
      });
      input.focus(); input.select();
    });
  }
  function askPaid(m) {
    askMoney(`What did ${m.n} cost?`, "Type the real price. I'll use it next time.", m.lo, 200, rm => {
      api.setPaid(m.id, rm); api.ate(m.slot, api.buyMeal(m.id), rm, undefined, { planned: true }); fresh = m.slot; again(`Saved. ${ui.rm(Math.max(0, loadTahan().left))} left`); fresh = null;
    });
  }
  function askShop(t, p) {
    const today = api.today();
    askMoney("How much was the shopping?", `For ${p.basics ? "cooking oil, salt, " : ""}${ui.esc(words(p.shop.map((id, i) => ingShort(id) + (p.packs[i] > 1 ? ` (${p.packs[i]} packs)` : ""))))}.`, p.shopRm + p.basics, 500, rm => {
      saveTahan({ ...tahanBought(loadTahan(), p.shop, rm, today, p.packs), ...(p.basics ? { basics: true } : {}) });
      const q = api.prefs(); p.shop.forEach(id => { q.have[id] = true; }); api.savePrefs(q);
      again("Added to your food at home");
    });
  }
  // Groceries carry what was bought in `use`, so taking them back takes the food back too
  function undoShop(t, e) {
    const stock = { ...t.stock };
    e.use.forEach(id => { const n = (stock[id] ? stock[id].n : 0) - packMeals(id); if (n > 0) stock[id] = { ...stock[id], n }; else delete stock[id]; });
    saveTahan({ ...t, menu: null, stock, left: Math.round((t.left + (e.set ? 0 : e.rm)) * 100) / 100, log: t.log.filter(x => x !== e) });
  }
  function askOther(t) {
    const today = api.today(), h = new Date().getHours(), done = t.log.filter(e => e.date === today).map(e => e.slot);
    const guess = ["B", "L", "D"].find(s => h < { B: 11, L: 16, D: 24 }[s] && !done.includes(s) && (s !== "B" || t.meals !== 2)) || "X";
    askMoney("What else?", "What did it cost? Type 0 if it was free.", "", 500, (rm, f) => {
      const slot = ["B", "L", "D", "X"].includes(f.get("slot")) ? f.get("slot") : "X", name = String(f.get("name") || "").trim().slice(0, 60);
      // That meal is logged already, so this came on top of it
      if (slot === "X" || done.includes(slot)) saveTahan(tahanLog({ ...loadTahan(), menu: null }, { date: today, slot: "X", rm, n: name || "Drink or snack" })); else api.ate(slot, null, rm, name || "Something else");
      again(`Saved. ${ui.rm(Math.max(0, loadTahan().left))} left`);
    }, `<label class="field-label" for="th-slot">It was</label><select id="th-slot" name="slot" class="text-input">${[["B", "Breakfast"], ["L", "Lunch"], ["D", "Dinner"], ["X", "A drink, snack or other food"]].map(([v, n]) => `<option value="${v}" ${v === guess ? "selected" : ""}>${n}${v !== "X" && done.includes(v) ? ", as an extra" : ""}</option>`).join("")}</select>
        <label class="field-label" for="th-name">Name, if you like</label><input id="th-name" name="name" class="text-input" type="text" maxlength="60" autocomplete="off" placeholder="e.g. Mee rebus">`);
  }

  // ---------- the end, and what a friend sends back ----------
  function finished(t) {
    frame("decide-done th-done", `
      <div class="dish-stage">${FoodArt.plate({ id: "nasikandar" })}</div>
      <h1>${t.left >= 0 ? "You made it." : "Payday."}</h1>
      <p class="decide-lead">${t.left > 0 ? `You still had ${ui.rm(t.left)} left.` : "The money should be in now."}</p>
      <div class="decide-note"><p>Did this help? Your answer decides what gets fixed next.</p><button type="button" class="btn btn-quiet" id="th-send">Send feedback</button></div>
      <div class="decide-actions"><a class="btn decide-go" href="#tahan?new=1">Money's in. Start again</a></div>`);
    $("#th-send").addEventListener("click", () => feedback(t));
  }
  function feedback(t) {
    const s = tahanSummary(t, api.today());
    const text = `Makan Apa, Tahan\nDay ${s.days} of ${s.of}. Used on ${plural(s.used, "day")}, ${plural(s.meals, "meal")} logged, ${plural(s.swaps, "nah")}.\nMoney held so far: ${s.held ? "yes" : "no"}\n\nWhat helped:\nWhat was wrong or annoying:\nWould I use it again (yes/no):`;
    ui.openSheet("Send feedback", `<p>Fill this in, then copy it and send it to whoever gave you this app. It has no amounts and no meal names. Nothing is sent from here.</p>
      <label class="field-label" for="th-text">Your feedback</label><textarea id="th-text" class="text-input" rows="10">${ui.esc(text)}</textarea>
      <div class="sheet-actions"><button type="button" class="btn" id="th-copy">${ui.icon("copy")} Copy</button></div><p id="th-copied" role="status"></p>`, root => {
      root.querySelector("#th-copy").addEventListener("click", async () => {
        const box = root.querySelector("#th-text"), out = root.querySelector("#th-copied");
        try { await navigator.clipboard.writeText(box.value); out.textContent = "Copied. Paste it in a message."; } catch (e) { box.focus(); box.select(); out.textContent = "Your browser blocked copying. The text is selected, so copy it by hand."; }
      });
    });
  }
  return { render };
})();
