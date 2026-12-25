// =============================================================
// giveui.js: the first screen, and the screens for Masak Apa (#box), Jom Habis (#jom) and Dapur (#dapur).
// The step is in the address (#box?v=cook&d=id), so Back works. What's in a link is checked in give.js and escaped here.
// The first screen and Masak Apa are in Malay and English; the rest is for students and is in English.
// =============================================================
/* global storeGet, BOX_KEY, jomCooked, giveTel, giveNewer, GiveArt, FoodArt, BOX_FOODS, BOX_KITCHEN, BOX_DISHES, planBox, boxSteps, boxContains, BOX_OTHER, BOX_CARE, loadBox, saveBox, allergenName, JOM_HOURS, JOM_ALLERGENS, jomTotals, packPost, readPost, jomTimes, jomWarnings,
   giveNow, loadJom, saveJom, loadDapur, saveDapur, validateCupboard, packCupboard, readCupboard, packGive, readGive, takeOff, givePhone, giveText, giveQr, giveStock, DAPUR_ITEMS, toKey, ingShort */
const GIVE_ROUTES = ["start", "box", "jom", "dapur", "about"];
const GIVE_UI = (function () {
  "use strict";
  let ui = null, timer = null, box = null, fresh = false, undo = null, english = false, chosen = { s: "" }; // chosen: what was picked on a link's page, kept when the language changes
  const $ = sel => ui.view.querySelector(sel);
  const $$ = sel => [...ui.view.querySelectorAll(sel)];
  const query = () => new URLSearchParams(location.hash.split("?")[1] || "");
  // english: the screens for whoever gives food out are in English only. The ones for whoever needs it are in both
  const inEn = () => english || !!box.lang, t = (ms, en) => (inEn() ? en : ms);
  const locale = () => t("ms-MY", "en-MY");
  const ALLERGEN_MS = { gluten: "gluten (gandum)", peanut: "kacang tanah", treenut: "kacang seperti badam, gajus dan walnut", soy: "soya", fish: "ikan", crustacean: "udang dan ketam", mollusc: "sotong dan kerang", egg: "telur", milk: "susu", sesame: "bijan" };
  const allergen = a => ui.esc(t(ALLERGEN_MS[a], allergenName(a).toLowerCase()));
  const plain = s => s[0].toLowerCase() + s.slice(1);
  const nameOf = id => (BOX_FOODS[id] || BOX_KITCHEN[id])[box.lang];
  const list = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")}${t(" dan ", " and ")}${a[a.length - 1]}`);
  const enList = a => (a.length < 2 ? a.join("") : `${a.slice(0, -1).join(", ")} and ${a[a.length - 1]}`);
  const on = (sel, fn) => $$(sel).forEach(el => el.addEventListener("click", () => fn(el)));
  const once = fn => el => { if (ui.busy()) return; ui.guard(); fn(el); };
  const show = (cls, html, malay) => { ui.view.innerHTML = `<div class="page decide gv ${cls}"${malay ? ' lang="ms"' : ""}>${html}</div>`; };
  const back = (href, label) => `<a class="decide-back" href="${href}">${ui.icon("back")} ${label}</a>`;
  const link = hash => `${location.origin}${location.pathname}#${hash}`;
  function refocus(msg) { ui.view.scrollTo(0, 0); const h = $("h1"); if (h) { h.setAttribute("tabindex", "-1"); h.focus({ preventScroll: true }); } if (msg) ui.say(msg); }
  const langNav = () => `<div class="gv-lang" role="group" aria-label="${t("Bahasa", "Language")}"><button type="button" data-lang="0" lang="ms" aria-pressed="${!box.lang}">Bahasa Melayu</button><button type="button" data-lang="1" lang="en" aria-pressed="${!!box.lang}">English</button></div>`;
  // Says what's wrong right under the question it's about, and brings both onto the screen
  function wrong(box, msg, form, near) {
    const el = $(near), typed = !["radio", "checkbox"].includes(el.type);
    form.querySelectorAll("[aria-invalid]").forEach(x => { x.removeAttribute("aria-invalid"); x.removeAttribute("aria-describedby"); });
    (el.closest(".gv-two, .gv-add") || el.closest(".gv-field, .gv-set, ul")).after(box);
    ui.showError(box, msg, form);
    if (typed) { el.setAttribute("aria-invalid", "true"); el.setAttribute("aria-describedby", box.id); }
    form.addEventListener("input", () => { el.removeAttribute("aria-invalid"); el.removeAttribute("aria-describedby"); }, { once: true });
    el.focus({ preventScroll: true }); (typed ? el : box).scrollIntoView({ block: "center" });
  }
  const wireLang = () => on("[data-lang]", el => { box.lang = Number(el.dataset.lang); saveBox(box); render(ui); const b = $(`[data-lang="${box.lang}"]`); if (b) b.focus(); });

  function render(u, route = document.body.dataset.route) {
    ui = u; clearInterval(timer); box = loadBox(); english = false;
    if (route === "box") boxRoute(); else if (route === "jom") jomRoute(); else if (route === "dapur") dapurRoute(); else if (route === "about") about(); else start();
  }

  // ---------- the first screen ----------
  function start() {
    const row = (href, cls, art, title, text) => `<li><a class="gv-door ${cls}" href="${href}"><span class="gv-door-art">${art}</span><span><strong>${title}</strong><small>${text}</small></span></a></li>`;
    show("gv-start", `${langNav()}
      <h1>${t("Makanan apa yang anda ada, atau perlukan?", "What food do you have, or need?")}</h1>
      <ul class="gv-doors">
        ${row("#box", "d-box", GiveArt.crate(["bayam", "tomato", "labu", "terung"]), t("Saya dapat sekotak sayur", "I got a box of vegetables"), t("Lihat apa boleh dimasak, sebelum ia rosak", "See what to cook before it spoils"))}
        ${row("#jom", "d-jom", FoodArt.plate({ id: "nasilemak" }), t("Ada makanan lebih", "There's food left over"), t("Beritahu orang lain, atau pergi ambil", "Tell people, or go and get some"))}
        ${row("#dapur", "d-dapur", GiveArt.shelf(9), t("Saya perlukan barang makanan", "I need groceries"), t("Almari makanan percuma di kampus", "Free food cupboards on campus"))}
        ${row("#campus", "d-cafe", FoodArt.plate({ id: "chickenrice" }), t("Saya lapar di APU", "I'm hungry at APU"), t("Apa yang boleh dibeli di kafeteria dengan duit anda (dalam bahasa Inggeris)", "What the cafeteria has for your money"))}
        ${row("#tahan", "d-tahan", FoodArt.plate({ id: "ecoriceegg" }), t("Duit saya hampir habis", "My money is running out"), t("Makan setiap hari hingga duit masuk (dalam bahasa Inggeris)", "Eat every day until more comes in"))}
      </ul>
      <p class="gv-links"><a href="#about">${ui.icon("info")} ${t("Tentang aplikasi ini", "About this app")}</a></p>`, !box.lang);
    wireLang();
  }
  function about() {
    const out = (href, label) => `<a href="${href}" target="_blank" rel="noopener noreferrer">${label}</a>`;
    show("gv-start gv-about", `${back("#start", t("Laman utama", "Start"))}${langNav()}<h1>${t("Tentang aplikasi ini", "About this app")}</h1>
      <h2>${t("Siapa yang buat", "Who made it")}</h2><p>${t("Seorang pelajar, Low Wei Ling. Ia percuma. Ia bukan perkhidmatan rasmi APU atau mana-mana bank makanan.", "A student, Low Wei Ling. It's free. It isn't an official service of APU or any food bank.")}</p>
      <h2>${t("Apa yang disimpan", "What it keeps")}</h2><p>${t("Semuanya kekal dalam telefon anda. Tiada akaun dan tiada penjejakan. Pautan yang anda kongsi membawa apa yang anda taip, jadi sesiapa yang ada pautan itu boleh membacanya.", "Everything stays on your phone. There's no account and no tracking. A link you share carries what you typed, so anyone who has it can read it.")}</p>
      <h2>${t("Keselamatan makanan", "Food safety")}</h2><p>${t(`Makanan yang dimasak tidak patut berada pada suhu bilik lebih daripada ${JOM_HOURS} jam. Dua jam lebih selamat. Jika ragu, buang.`, `Cooked food shouldn't be at room temperature for more than ${JOM_HOURS} hours, and two is safer. If you aren't sure about it, throw it away.`)} ${out("https://www.utusan.com.my/gaya/kesihatan/2026/03/keselamatan-makanan-tanggungjawab-bersama-di-aidilfitri/", t("Kementerian Kesihatan Malaysia", "Ministry of Health Malaysia"))}, ${out("https://www.who.int/europe/news-room/fact-sheets/item/public-health-advice-on-food-safety-during-summer", "WHO")}</p>
      <p>${t("Maklumat halal dan alahan datang daripada orang yang berkongsi makanan. Tanya mereka jika ia penting bagi anda.", "Halal and allergy details come from the person sharing the food. Ask them if it matters to you.")}</p>
      <h2>${t("Resipi", "Recipes")}</h2><p>${t("Masakan rumah yang ringkas, bukan nasihat perubatan.", "Simple home cooking, not medical advice.")}</p>
      <h2>${t("Ada yang salah?", "Something wrong?")}</h2><p>${out("https://github.com/Ling2609/makan-apa/issues", t("Beritahu di GitHub", "Report it on GitHub"))}</p>`, !box.lang);
    wireLang();
  }

  // =============================================================
  // MASAK APA
  // =============================================================
  const meals = () => planBox(box.box, box.soft, box.home, box.skip).meals;
  const panArt = m => m.d.art || m.use.concat(m.extra.filter(h => ["telur", "bilis", "sardin"].includes(h)));
  const pan = (m, drop) => GiveArt.pan(panArt(m), m.d.base, drop);
  const drops = () => { const f = fresh; fresh = false; return f; };
  function boxRoute() {
    const q = query(), f = q.get("f");
    // The QR code on a printed card: start with what that box had in it
    if (f !== null) {
      const ids = [...new Set(f.split(","))].filter(id => Object.prototype.hasOwnProperty.call(BOX_FOODS, id));
      if (storeGet(BOX_KEY, null) === null) box.lang = 0; // most people who get a printed card read Malay, and English is one tap away
      const same = ids.length && box.card === ids.join(",") && box.box.length;
      if (ids.length && !same) box = { ...box, box: ids, soft: [], skip: [], total: ids.length, card: ids.join(",") };
      saveBox(box); if (same) box.again = true;
      try { history.replaceState(null, "", "#box"); } catch (e) { /* the address keeps the list, which does no harm */ }
      return pick();
    }
    const v = q.get("v");
    if (v === "card") return card();
    if (v === "other") return other();
    if (v === "done" && undo) return cooked();
    if (!box.box.length || !v) return pick();
    if (v === "kitchen") return kitchen();
    const all = meals();
    if (v === "cook") { const m = all.find(x => x.d.id === q.get("d")); if (m) return cook(m); }
    dishes(all);
  }
  function pick() {
    show("gv-dark gv-pick", `${back("#start", t("Laman utama", "Start"))}${langNav()}
      <h1>${t("Apa ada dalam kotak?", "What came in your box?")}</h1>
      ${box.again ? `<p class="lead">${t("Ini yang belum dimasak daripada kotak ini.", "This is what you haven't cooked yet from this box.")} <button type="button" class="gv-inline" id="gv-refill">${t("Mula semula", "Start it again")}</button></p>` : ""}
      <div class="gv-crate-wrap" id="crate">${GiveArt.crate(box.box)}</div>
      <div class="gv-tiles">${Object.keys(BOX_FOODS).map(id => `<button type="button" class="gv-tile" data-food="${id}" aria-pressed="${box.box.includes(id)}">${GiveArt.icon(id)}<span>${nameOf(id)}</span></button>`).join("")}</div>
      <button type="button" class="gv-go" id="gv-next"></button>
      <p class="gv-links"><a href="#box?v=other">${ui.icon("search")} ${t("Bahan saya tiada dalam senarai", "Something that isn't here")}</a><br><a href="#box?v=card">${ui.icon("print")} ${t("Sukarelawan? Buat kad untuk kotak", "Volunteer? Make cards for the boxes")}</a></p>`, !box.lang);
    const next = $("#gv-next"), label = () => { const n = box.box.length; next.disabled = !n; next.textContent = n ? t(`Masak ${n} bahan ini`, n > 1 ? `Cook these ${n}` : "Cook this") : t("Tekan apa yang anda dapat", "Tap what you got"); };
    label(); wireLang();
    const refill = $("#gv-refill"); if (refill) refill.addEventListener("click", once(() => { const ids = box.card.split(","); box = { ...box, box: ids, soft: [], skip: [], total: ids.length }; saveBox(box); render(ui); refocus(); }));
    on("[data-food]", el => {
      const id = el.dataset.food, add = !box.box.includes(id);
      box.box = add ? box.box.concat(id) : box.box.filter(x => x !== id); box.soft = box.soft.filter(x => box.box.includes(x)); box.skip = []; box.total = box.box.length; saveBox(box);
      el.setAttribute("aria-pressed", add); $("#crate").innerHTML = GiveArt.crate(box.box);
      const put = add && $(`[data-in="${id}"]`); if (put) put.classList.add("new");
      label();
    });
    next.addEventListener("click", () => { location.hash = "#box?v=kitchen"; });
  }
  function other() {
    show("gv-leaf", `${back("#box", t("Kembali ke kotak", "Back to the box"))}${langNav()}
      <h1>${t("Tiada dalam senarai?", "Not on the list?")}</h1><p class="lead">${t("Masak mengikut jenisnya.", "Cook it by what kind of thing it is.")}</p>
      <ul class="gv-kinds">${BOX_OTHER.map(o => `<li>${GiveArt.icon(o.art)}<div><h2>${o.n[box.lang]}</h2><p>${o.s[box.lang]}</p></div></li>`).join("")}</ul>
      <h2>${t("Yang ini mesti dimasak betul-betul", "Cook these properly")}</h2><ul class="gv-care">${BOX_CARE.map(c => `<li>${c[box.lang]}</li>`).join("")}</ul>`, !box.lang); wireLang();
  }
  function kitchen() {
    const opt = (kind, id, on1, art) => `<button type="button" class="gv-opt" data-${kind}="${id}" aria-pressed="${on1}">${art}<span>${nameOf(id)}</span></button>`;
    show("gv-leaf", `${back("#box", t("Kembali ke kotak", "Back to the box"))}${langNav()}
      <h1>${t("Mana yang sudah lembik atau layu?", "Which are already soft?")}</h1><p class="lead">${t("Yang itu kita masak dahulu.", "Those get cooked first.")}</p>
      <div class="gv-opts">${box.box.map(id => opt("soft", id, box.soft.includes(id), GiveArt.icon(id))).join("")}</div>
      <p class="gv-note">${t("Yang lembik atau kecut masih boleh dimasak. Buang jika berlendir, berkulat atau berbau busuk, atau jika kentang sudah hijau atau bercambah.", "Soft or wrinkled is fine to cook. Throw it away if it is slimy, mouldy or smells bad, or if a potato has turned green or sprouted.")}${box.box.includes("roti") ? t(" Jika sekeping roti sudah berkulat, buang semua roti dalam bungkusan itu.", " If one slice of bread is mouldy, throw away the whole loaf.") : ""}</p>
      <h2>${t("Apa ada di dapur?", "What is in your kitchen?")}</h2><p>${t("Jangan pilih apa yang keluarga anda tidak boleh makan. Tiada pun tidak mengapa.", "Leave out anything your family can't eat. None of these is fine too.")}</p>
      <div class="gv-opts">${Object.keys(BOX_KITCHEN).map(id => opt("home", id, box.home.includes(id), "")).join("")}</div>
      <button type="button" class="gv-go" id="gv-next">${t("Boleh masak apa?", "What can I cook?")}</button>`, !box.lang); wireLang();
    ["soft", "home"].forEach(k => on(`[data-${k}]`, el => { const id = el.dataset[k]; box[k] = box[k].includes(id) ? box[k].filter(x => x !== id) : box[k].concat(id); box.skip = []; saveBox(box); el.setAttribute("aria-pressed", box[k].includes(id)); }));
    $("#gv-next").addEventListener("click", () => { fresh = true; location.hash = "#box?v=dishes"; });
  }
  function why(m) {
    const soft = m.use.filter(v => box.soft.includes(v)), k = Math.max(...m.use.map(v => BOX_FOODS[v][2]));
    return soft.length ? t(`${list(soft.map(nameOf))} sudah lembik`, `Uses the soft ${list(soft.map(nameOf).map(plain))}`) : k === 3 ? t("Cepat rosak, masak dahulu", "Spoils fast, so cook it first") : k === 2 ? t("Dalam beberapa hari", "Within a few days") : t("Tahan lama, boleh tunggu", "Keeps well, so it can wait");
  }
  const cookHref = m => `#box?v=cook&d=${m.d.id}`;
  function dishes(all) {
    if (!all.length) { box.skip = []; saveBox(box); all = meals(); } // every dish was turned down: offer them again
    const [a, ...rest] = all, n = all.length;
    show("gv-gold", `${back("#box", t("Ubah kotak", "Change the box"))}${langNav()}
      <h1>${n > 1 ? t(`${n} hidangan daripada kotak ini.`, `${n} dishes from this box.`) : t("Satu hidangan daripada kotak ini.", "One dish from this box.")}</h1>
      <div class="gv-meals"><a class="gv-first" href="${cookHref(a)}">${pan(a, drops())}<span><strong>${a.d.n[box.lang]}</strong><small>${why(a)}. ${a.d.min} ${t("minit", "minutes")}.</small></span></a>
      ${rest.length ? `<ul class="gv-rows">${rest.map(m => `<li><a class="gv-row" href="${cookHref(m)}">${pan(m)}<span><em>${why(m)}</em><strong>${m.d.n[box.lang]}</strong><small>${list(m.use.map(nameOf).map(plain))}</small></span></a></li>`).join("")}</ul>` : ""}</div>
      <p class="gv-small">${t("Susunan ini panduan umum. Periksa sayur anda sebelum memasak.", "The order is a general guide. Check your vegetables before you cook.")}</p>
      ${box.skip.length ? `<p class="gv-links"><button type="button" id="gv-unskip">${ui.icon("back")} ${t("Tunjuk semula hidangan yang ditolak", "Bring back the dishes I turned down")}</button></p>` : ""}`, !box.lang);
    wireLang(); const un = $("#gv-unskip"); if (un) un.addEventListener("click", once(() => { box.skip = []; saveBox(box); render(ui); refocus(); }));
  }
  function cook(m) {
    // Offered only while everything in the box can still be cooked without this dish
    const has = boxContains(m), others = planBox(box.box, box.soft, box.home, box.skip.concat(m.d.id)), swap = others.left.length ? null : others.meals.find(x => x.use.includes(m.use[0]));
    show("gv-gold gv-cook", `${back("#box?v=dishes", t("Semua hidangan", "All the dishes"))}${langNav()}
      <div class="gv-cook-pan">${pan(m, true)}</div>
      <div class="gv-cook-how"><h1>${m.d.n[box.lang]}</h1>
      <ul class="gv-with">${m.use.map(id => `<li>${GiveArt.icon(id)}${nameOf(id)}</li>`).join("")}${m.extra.map(id => `<li class="text">${nameOf(id)}</li>`).join("")}</ul>
      <ol class="cook-steps">${boxSteps(m, box.lang).map(s => `<li>${s}</li>`).join("")}</ol>
      ${has.length ? `<p class="gv-small">${t("Mengandungi", "Contains")}: ${has.map(a => ui.esc(t({ egg: "telur", fish: "ikan", gluten: "gandum", soy: "soya" }[a], allergenName(a).toLowerCase()))).join(", ")}.</p>` : ""}
      <button type="button" class="gv-go" id="gv-cooked">${t("Sudah masak", "We cooked it")}</button>
      ${swap ? `<button type="button" class="gv-quiet" id="gv-swap">${t("Hidangan lain", "Something else instead")}</button>` : ""}</div>`, !box.lang);
    wireLang(); if (swap) $("#gv-swap").addEventListener("click", once(() => { box.skip = box.skip.concat(m.d.id); saveBox(box); location.replace(cookHref(swap)); }));
    $("#gv-cooked").addEventListener("click", once(() => {
      undo = { box: box.box.slice(), soft: box.soft.slice(), used: m.use };
      box.box = box.box.filter(v => !m.use.includes(v)); box.soft = box.soft.filter(v => box.box.includes(v)); saveBox(box);
      location.hash = "#box?v=done";
    }));
  }
  function cooked() {
    const n = meals()[0], total = Math.max(box.total, undo.box.length);
    show("gv-dark gv-end", `<div class="gv-crate-wrap">${GiveArt.crate(box.box)}</div>
      <h1>${n ? t("Sedap!", "Well cooked.") : t("Kotak kosong.", "The box is empty.")}</h1>
      <p class="lead">${n ? t(`Tinggal ${list(box.box.map(nameOf).map(plain))}. Seterusnya: ${n.d.n[0]}.`, `Still in the box: ${list(box.box.map(nameOf).map(plain))}. Next up: ${n.d.n[1]}.`) : t(total > 1 ? `Semua ${total} bahan sudah dimasak.` : "Semuanya sudah dimasak.", total > 1 ? `All ${total} foods got cooked.` : "It all got cooked.")}</p>
      <div class="gv-acts">${n ? `<a class="gv-go" href="${cookHref(n)}">${t("Lihat yang seterusnya", "See the next one")}</a>` : `<button type="button" class="gv-go" id="gv-new">${t("Kotak baharu", "Start a new box")}</button>`}
      <button type="button" class="gv-quiet" id="gv-left">${t("Masih ada bahan yang belum dimasak", "Some is left over")}</button></div>
      <p class="gv-links"><a href="#start">${t("Kembali ke laman utama", "Back to the start")}</a></p>`, !box.lang);
    const fresher = $("#gv-new"); if (fresher) fresher.addEventListener("click", () => { box = { ...box, box: [], soft: [], skip: [], total: 0, card: "" }; saveBox(box); undo = null; location.hash = "#box"; });
    $("#gv-left").addEventListener("click", once(() => { const back1 = v => undo.used.includes(v); box.box = [...new Set(undo.box.filter(v => back1(v) || box.box.includes(v)).concat(box.box))]; box.soft = [...new Set(box.soft.concat(undo.soft.filter(back1)))]; saveBox(box); undo = null; location.hash = "#box?v=dishes"; }));
  }
  // One card a dish, in both languages. Recipes here need only what's in the box and oil, onion and salt.
  function card() {
    const own = box.box.length > 0, ids = own ? box.box : ["bayam", "tomato", "kacang", "kubis"], all = planBox(ids).meals, url = link(`box?f=${ids.join(",")}`);
    show("gv-leaf gv-cards", `<div class="no-print">${back("#box", t("Kembali ke kotak", "Back to the box"))}
      <h1>${t("Kad untuk kotak", "Cards for the boxes")}</h1><p class="lead">${own ? t("Daripada bahan yang anda pilih.", "Made from what you picked.") : t("Contoh. Pilih bahan dahulu untuk kad anda sendiri.", "An example. Pick what's in the boxes to make your own.")}</p>
      <div class="gv-acts"><button type="button" class="gv-go" id="gv-print">${ui.icon("print")} ${all.length > 1 ? t(`Cetak ${all.length} kad`, `Print ${all.length} cards`) : t("Cetak kad", "Print the card")}</button></div></div>
      <div class="gv-sheet">${all.map(m => `<article class="gv-card"><div class="gv-card-head"><div><h2 lang="ms">${m.d.n[0]}</h2><p lang="en">${m.d.n[1]}</p></div>${qrSvg(url, "")}</div>
        <div class="gv-card-mix">${m.use.map(id => `<span>${GiveArt.icon(id)}<b lang="ms">${BOX_FOODS[id][0]}</b></span>`).join("")}</div>
        <ol>${boxSteps(m, 0).map((s, i) => `<li><b lang="ms">${s}</b><span lang="en">${boxSteps(m, 1)[i]}</span></li>`).join("")}</ol>
        <p class="gv-card-foot"><b lang="ms">Imbas untuk hidangan lain.</b> <span lang="en">Scan for more dishes from this box.</span></p></article>`).join("")}</div>`, !box.lang);
    $("#gv-print").addEventListener("click", () => window.print());
  }

  // =============================================================
  // Sharing: a QR code for paper, a link for a group chat
  // =============================================================
  function qrSvg(text, label) {
    const m = giveQr(text); if (!m) return "";
    let d = ""; m.forEach((r, y) => r.forEach((v, x) => { if (v) d += `M${x} ${y}h1v1h-1z`; }));
    return `<svg class="gv-qr" viewBox="-3 -3 ${m.length + 6} ${m.length + 6}" ${label ? `role="img" aria-label="${ui.esc(label)}"` : 'aria-hidden="true"'}><rect x="-3" y="-3" width="${m.length + 6}" height="${m.length + 6}" fill="#fff"/><path d="${d}" fill="#111" shape-rendering="crispEdges"/></svg>`;
  }
  const waHref = (text, phone = "") => `https://wa.me/${phone}?text=${encodeURIComponent(text)}`;
  const opens = () => `<span class="sr-only"> ${t("(membuka WhatsApp)", "(opens WhatsApp)")}</span>`;
  const shareHtml = (text, pic) => `<div class="gv-acts no-print"><a class="gv-go" href="${ui.esc(waHref(text))}" target="_blank" rel="noopener noreferrer">Send on WhatsApp<span class="sr-only"> (opens WhatsApp)</span></a>
      <button type="button" class="gv-quiet" id="gv-copy">${ui.icon("copy")} Copy</button>${navigator.share ? `<button type="button" class="gv-quiet" id="gv-share">Other apps</button>` : ""}${pic ? `<button type="button" class="gv-quiet" id="gv-pic">Make a picture</button>` : ""}</div><p class="gv-small no-print" id="gv-copied" role="status"></p>
      <label class="gv-field no-print" id="gv-manual" hidden><span>Copy this</span><textarea id="gv-text" rows="4" readonly></textarea></label>`;
  // A picture for a story or a status, where a link can't be tapped. Drawn here, so nothing is uploaded.
  // o: { title, big, lines, art: an SVG from GiveArt or FoodArt, url, paper }. Resolves to a PNG blob
  async function picture(o) {
    const W = 1080, H = 1350, ink = "#243d30", c = document.createElement("canvas"), g = c.getContext("2d"), fonts = ["Bricolage Grotesque", "Inter"];
    c.width = W; c.height = H;
    if (document.fonts) await Promise.all(fonts.map(f => document.fonts.load(`700 60px "${f}"`))).catch(() => { /* the system font will do */ });
    // On its own, an SVG needs its namespace and a size
    const [, , vw, vh] = /viewBox="([^"]+)"/.exec(o.art)[1].split(" ").map(Number), tall = Math.round(480 * vh / vw);
    const img = new Image(); img.src = `data:image/svg+xml,${encodeURIComponent(o.art.replace("<svg ", `<svg width="960" height="${tall * 2}" `).replace(/^(<svg (?:(?!xmlns)[^>])*)>/, '$1 xmlns="http://www.w3.org/2000/svg">'))}`;
    await img.decode();
    g.fillStyle = o.paper; g.fillRect(0, 0, W, H);
    // Break into lines that fit, and cut a word that is longer than a line
    const wrap = (text, max) => { const out = [""]; [...text.split(" ")].forEach(w => { [...(out[out.length - 1] ? ` ${w}` : w)].forEach((ch, i) => { if (!i && ch === " " && g.measureText(`${out[out.length - 1]} ${w}`).width > max) { out.push(""); return; } if (g.measureText(out[out.length - 1] + ch).width > max) out.push(""); out[out.length - 1] += ch; }); }); return out; };
    const put = (text, font, y, lh, w, draw = true) => { g.font = font; g.fillStyle = ink; const l = wrap(text, w); if (draw) l.forEach((x, i) => g.fillText(x, 72, y + i * lh)); return y + l.length * lh; };
    g.drawImage(img, 560, 280 - tall / 2, 480, tall);
    put(o.title, `700 104px "${fonts[0]}", sans-serif`, 180, 108, 470);
    const top = put(o.big, `700 80px "${fonts[0]}", sans-serif`, 620, 84, W - 144) - 24;
    // Never cut a time, a place or an allergen: make the words smaller until all of them fit beside the code
    const lines = (size, draw) => o.lines.filter(Boolean).reduce((y, l, i) => put(l, `${i ? 500 : 700} ${size}px "${fonts[1]}", sans-serif`, y + size * .3, size * 1.24, y > H - 520 ? 510 : W - 144, draw), top + size * .4);
    let size = 46; while (size > 22 && lines(size, false) - size > H - 60) size -= 2;
    lines(size, true);
    const m = giveQr(o.url);
    if (m) { const k = Math.floor(390 / (m.length + 8)), s = k * (m.length + 8), x0 = W - 60 - s, y0 = H - 60 - s; g.fillStyle = "#fff"; g.fillRect(x0, y0, s, s); g.fillStyle = "#111"; m.forEach((r, j) => r.forEach((v, i) => { if (v) g.fillRect(x0 + (i + 4) * k, y0 + (j + 4) * k, k, k); })); }
    return new Promise((ok, no) => c.toBlob(b => (b ? ok(b) : no(new Error("no picture"))), "image/png"));
  }
  let picUrl = "";
  const wirePic = (o, name, alt) => $("#gv-pic").addEventListener("click", once(async () => {
    let blob; try { blob = await picture(o); } catch (e) { $("#gv-copied").textContent = "This browser couldn't make the picture. Take a screenshot of the poster below."; return; }
    if (picUrl) URL.revokeObjectURL(picUrl);
    picUrl = URL.createObjectURL(blob);
    const file = typeof File === "function" ? new File([blob], name, { type: "image/png" }) : null, can = !!(file && navigator.canShare && navigator.canShare({ files: [file] }));
    ui.openSheet("Your picture", `<img class="gv-pic" src="${picUrl}" width="1080" height="1350" alt="${ui.esc(alt)}"><p>For Instagram, a WhatsApp status or a printed notice.</p><div class="sheet-actions">${can ? `<button type="button" class="btn" id="pic-share">Share it</button>` : ""}<a class="btn${can ? " btn-quiet" : ""}" href="${picUrl}" download="${name}">Save it</a></div>`, root => { const b = root.querySelector("#pic-share"); if (b) b.addEventListener("click", () => navigator.share({ files: [file] }).catch(() => { /* closed without sharing */ })); });
  }));
  function wireShare(text) {
    $("#gv-copy").addEventListener("click", async () => {
      try { await navigator.clipboard.writeText(text); $("#gv-copied").textContent = "Copied. Paste it in your group chat."; }
      catch (e) { $("#gv-manual").hidden = false; const b = $("#gv-text"); b.value = text; b.focus(); b.select(); $("#gv-copied").textContent = "Your browser blocked copying. The text is selected, so copy it yourself."; }
    });
    const s = $("#gv-share"); if (s) s.addEventListener("click", () => navigator.share({ text }).catch(() => { /* closed without sharing */ }));
  }

  // =============================================================
  // JOM HABIS
  // =============================================================
  // With the day when it isn't today, because packed food can be collected tomorrow
  const dated = min => { const d = new Date(min * 60000); return `${d.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" })}, ${d.toLocaleDateString(locale(), { weekday: "long", day: "numeric", month: "short" })}`; };
  const clock = min => { const d = new Date(min * 60000); return toKey(d) === toKey(new Date()) ? d.toLocaleTimeString(locale(), { hour: "numeric", minute: "2-digit" }) : dated(min); };
  const hhmm = min => { const d = new Date(min * 60000); return `${String(d.getHours()).padStart(2, "0")}:${String(d.getMinutes()).padStart(2, "0")}`; };
  function leftText(min) { const m = Math.max(0, Math.ceil(min)), h = Math.floor(m / 60); return h ? t(`${h} jam ${m % 60} minit`, `${h} h ${m % 60} min`) : t(`${m} minit`, `${m} min`); }
  const foodArt = p => (FoodArt.has({ n: p.food }) ? FoodArt.plate({ n: p.food }) : FoodArt.cover());
  const packs = n => t(`${n} bahagian`, `${n} ${n === 1 ? "portion" : "portions"}`);
  const leftFor = min => t(`Tinggal ${leftText(min)}`, `${leftText(min)} left`);
  function jomRoute() {
    const q = query();
    if (q.has("p")) return post(q.get("p"));
    english = q.has("new") || q.has("record") || q.has("mine");
    if (q.has("new")) return jomForm(q.get("new"));
    if (q.has("record")) return record();
    if (q.has("mine")) { const s = q.get("mine"); const j = loadJom(); if (j.mine.includes(s)) return shared(s); if (!j.log.some(e => e.s === s)) { english = false; return post(s); } }
    english = false; jomHome();
  }
  // How many portions nobody took, for the club's own record
  function askLeft(s, done) {
    const p = readPost(s), was = loadJom().log.find(x => x.s === s);
    ui.openSheet("How many were left?", `<form id="jom-left-form" novalidate><p>${ui.esc(p.food)}, out of ${packs(p.n)}. A guess is fine.</p><div class="gv-field"><label for="jom-left-n">Portions nobody took</label><input id="jom-left-n" type="number" inputmode="numeric" min="0" max="${p.n}" value="${was && was.left !== null ? was.left : ""}"></div><div id="jom-left-error" role="alert"></div><div class="sheet-actions"><button type="submit" class="btn">Save</button></div></form>`, root => root.querySelector("form").addEventListener("submit", e => {
      e.preventDefault();
      const raw = root.querySelector("#jom-left-n").value, left = Number(raw);
      if (raw === "" || !Number.isInteger(left) || left < 0 || left > p.n) return ui.showError(root.querySelector("#jom-left-error"), `Type a number from 0 to ${p.n}.`, e.target);
      const j = loadJom(), had = j.log.find(x => x.s === s);
      if (had) had.left = left; else j.log.unshift({ s, left });
      saveJom(j); ui.closeSheet(); done(left);
    }));
  }
  function record() {
    const j = loadJom(), all = jomTotals(j.log), day = min => new Date(min * 60000).toLocaleDateString("en-MY", { day: "numeric", month: "short", year: "numeric" });
    if (!all.posts) { english = false; return jomHome(); }
    const counted = j.log.filter(e => e.left !== null).map(e => ({ s: e.s, p: readPost(e.s), left: e.left })), span = day(all.from) === day(all.to) ? `on ${day(all.from)}` : `from ${day(all.from)} to ${day(all.to)}`;
    const names = new Set(counted.map(x => x.p.by)), who = names.size === 1 ? [...names][0] : "";
    const text = `${who || "We"} shared leftover food ${all.posts === 1 ? "once" : `${all.posts} times`} ${span}. ${all.eaten} of ${packs(all.made)} got eaten.\n${counted.map(x => `${day(x.p.cooked)}: ${x.p.food}, ${x.p.n - x.left} of ${x.p.n}`).join("\n")}\nOur own count. It supports SDG 2 (zero hunger) and SDG target 12.3 (less food waste).`;
    show("gv-clay", `${back("#jom", "Leftovers")}<h1>${packs(all.eaten)} eaten, not binned.</h1>
      <p class="lead">You shared food ${all.posts === 1 ? "once" : `${all.posts} times`} ${span}.</p>
      <p class="gv-note">For a club report, send yourself this list. It's your own count, and it's only on this phone.</p>
      ${shareHtml(text)}
      <h2>Every time</h2><ul class="gv-rows">${counted.map(x => `<li><button type="button" class="gv-row" data-ask="${x.s}">${foodArt(x.p)}<span><em>${day(x.p.cooked)}</em><strong>${ui.esc(x.p.food)}</strong><small>${x.p.n - x.left} of ${x.p.n} eaten.<span class="no-print"> Tap to correct</span></small></span></button></li>`).join("")}</ul>
      <p class="gv-links"><button type="button" id="jom-clear">${ui.icon("trash")} Clear this record</button></p>`);
    wireShare(text);
    on("[data-ask]", el => askLeft(el.dataset.ask, () => { render(ui); refocus("Saved"); }));
    $("#jom-clear").addEventListener("click", () => ui.openSheet("Clear this record?", `<p>The list of what you shared is deleted from this phone. There's no other copy.</p><div class="sheet-actions"><button type="button" class="btn" id="jom-yes">Clear it</button></div>`, root => root.querySelector("#jom-yes").addEventListener("click", () => { const k = loadJom(); k.log = k.log.filter(e => e.left === null); saveJom(k); ui.closeSheet(); location.hash = "#jom"; })));
  }
  function jomHome() {
    const j = loadJom(), now = giveNow(), waiting = e => e.left === null && readPost(e.s).until <= now, row = (s, mine) => { const p = readPost(s); return `<li><a class="gv-row" href="#jom?${mine ? "mine" : "p"}=${s}">${foodArt(p)}<span><em>${leftFor(p.until - now)}</em><strong>${ui.esc(p.food)}</strong><small>${ui.esc(p.where)}</small></span></a></li>`; };
    const seen = j.seen.filter(s => !j.mine.includes(s) && !j.log.some(e => e.s === s));
    show("gv-clay", `${back("#start", t("Laman utama", "Start"))}${langNav()}
      <div class="gv-jom-art">${FoodArt.plate({ id: "nasilemak" })}${FoodArt.plate({ id: "meegoreng" })}</div>
      <h1>${t("Makan sebelum dibuang.", "Eat it before it's binned.")}</h1>
      <p class="lead">${t("Ada makanan lebih selepas majlis? Beritahu apa dan di mana, kemudian hantar ke kumpulan WhatsApp. Seminit sahaja.", "Food left after an event? Say what and where, then send it to a group chat. It takes a minute.")}</p>
      <a class="gv-go" href="#jom?new=1">${t("Saya ada makanan lebih", "I have leftovers to give")}</a>
      ${j.log.some(waiting) ? `<h2>${t("Bagaimana hasilnya?", "How did it go?")}</h2><ul class="gv-rows">${j.log.filter(waiting).map(e => { const p = readPost(e.s); return `<li><button type="button" class="gv-row" data-ask="${e.s}">${foodArt(p)}<span><em>${t("Tamat", "Finished")} ${clock(p.until)}</em><strong>${ui.esc(p.food)}</strong><small>${t("Beritahu berapa yang tinggal", "Say how many were left")}</small></span></button></li>`; }).join("")}</ul>` : ""}
      ${j.mine.length ? `<h2>${t("Yang anda kongsi", "You shared")}</h2><ul class="gv-rows">${j.mine.map(s => row(s, true)).join("")}</ul>` : ""}
      <h2>${t("Makanan yang boleh diambil", "Food you can get")}</h2>${seen.length ? `<ul class="gv-rows">${seen.map(s => row(s)).join("")}</ul>` : `<p class="gv-note">${t("Tiada buat masa ini. Buka pautan Jom Habis daripada kumpulan WhatsApp dan ia kekal di sini hingga tamat masa.", "Nothing right now. Open a Jom Habis link from a group chat and it stays here until its time is up.")}</p>`}
      ${jomTotals(j.log).posts ? `<p class="gv-links"><a href="#jom?record=1">${ui.icon("check")} ${t("Apa yang telah diselamatkan", "What we've saved so far")}</a></p>` : ""}`, !box.lang);
    wireLang();
    on("[data-ask]", el => askLeft(el.dataset.ask, () => { location.hash = "#jom?record=1"; }));
    timer = setInterval(() => { if (!$(".gv-clay h1") || document.querySelector("dialog[open]")) return; $$(".gv-rows a").forEach(a => { const p = readPost(a.hash.split("=")[1]), em = a.querySelector("em"); if (p) em.textContent = p.until > giveNow() ? leftFor(p.until - giveNow()) : t("Masa tamat", "Time's up"); }); }, 15000);
  }
  // from: one of my own posts, opened again to put something right
  function jomForm(from) {
    const old = loadJom().mine.includes(from) ? readPost(from) : null;
    if (!old && from !== "1") { english = false; return jomHome(); } // its time ran out: say how it went instead
    const last = loadJom().last, v = old || { kind: "cooked", food: "", n: "", where: last.where, cooked: 0, until: 0, halal: "", has: [], unsure: false, by: last.by, phone: last.phone }, tick = b => (b ? " checked" : ""), field = (id, label, input, hint) => `<div class="gv-field"><label for="${id}">${label}</label>${hint ? `<small>${hint}</small>` : ""}${input}</div>`;
    show("gv-clay", `${back("#jom", "Leftovers")}<h1>${old ? "Put it right." : "What's left?"}</h1>
      <form id="jom-form" novalidate>
        <fieldset class="gv-set"><legend>What kind of food?</legend><div class="gv-chips">${[["cooked", "Cooked, even if it's in packs"], ["packed", "Shop-sealed, bread or fruit"]].map(([k, l]) => `<label class="chip"><input type="radio" name="kind" value="${k}"${tick(v.kind === k)}><span>${l}</span></label>`).join("")}</div></fieldset>
        ${field("jom-food", "Food", `<input id="jom-food" type="text" maxlength="60" value="${ui.esc(v.food)}" placeholder="Nasi lemak ayam" autocomplete="off">`)}
        <div class="gv-two">${field("jom-n", old ? "Portions at the start" : "How many portions", `<input id="jom-n" type="number" inputmode="numeric" min="1" max="500" value="${v.n}">`)}
        ${field("jom-where", "Where", `<input id="jom-where" type="text" maxlength="80" value="${ui.esc(v.where)}" placeholder="Block B lobby" autocomplete="off">`)}</div>
        <div class="gv-two" id="jom-times">${field("jom-cooked", "Off the heat since", `<input id="jom-cooked" type="time" value="${v.cooked && v.kind === "cooked" ? hhmm(v.cooked) : ""}">`)}
        ${field("jom-until", "Collect until", `<input id="jom-until" type="time" value="${v.until ? hhmm(v.until) : ""}">`)}</div>
        <p class="gv-note" id="jom-rule"></p>
        <fieldset class="gv-set"><legend>Is it halal?</legend><div class="gv-chips">${[["yes", "Halal"], ["no", "Not halal"], ["ask", "Not sure"]].map(([h, l]) => `<label class="chip"><input type="radio" name="halal" value="${h}"${tick(v.halal === h)}><span>${l}</span></label>`).join("")}</div></fieldset>
        <fieldset class="gv-set"><legend>What has it got in it?</legend><div class="gv-chips">${JOM_ALLERGENS.map(a => `<label class="chip"><input type="checkbox" name="has" value="${a}"${tick(v.has.includes(a))}><span>${ui.esc(allergenName(a))}</span></label>`).join("")}<label class="chip"><input type="checkbox" id="jom-unsure"${tick(v.unsure)}><span>I'm not sure</span></label></div></fieldset>
        ${field("jom-by", "Who is sharing it", `<input id="jom-by" type="text" maxlength="40" value="${ui.esc(v.by)}" placeholder="Club or event name" autocomplete="off">`, "If you want. Everyone with the link can see it.")}
        ${field("jom-phone", "WhatsApp number", `<input id="jom-phone" type="tel" maxlength="20" value="${v.phone ? giveTel(v.phone) : ""}" placeholder="012-345 6789" autocomplete="off">`, "If you want people to say they're coming. Everyone with the link can see it.")}
        <div id="jom-error" role="alert"></div>
        <button type="submit" class="gv-go">${old ? "Make the corrected post" : "Make the post"}</button></form>`);
    const kind = () => $("[name=kind]:checked").value, rule = () => {
      const packed = kind() === "packed"; $("#jom-cooked").closest(".gv-field").hidden = packed; $("#jom-times").classList.toggle("one", packed);
      $("#jom-rule").textContent = packed ? "Check the expiry date first. A time that has already passed today means tomorrow." : `The first time is when it was cooked, or when it stopped being kept hot. Cooked food shouldn't stay at room temperature for more than ${JOM_HOURS} hours, so a post can't run longer than that. Keep it covered.`;
    };
    $$("[name=kind]").forEach(r => r.addEventListener("change", rule)); rule();
    const form = $("#jom-form"), val = id => $(id).value, err = (msg, id) => wrong($("#jom-error"), msg, form, id);
    form.addEventListener("submit", e => {
      e.preventDefault();
      const food = giveText(val("#jom-food"), 60), where = giveText(val("#jom-where"), 80), n = Number(val("#jom-n")), halal = form.querySelector("[name=halal]:checked"), has = [...form.querySelectorAll("[name=has]:checked")].map(c => c.value), unsure = $("#jom-unsure").checked;
      if (!food) return err("Say what the food is.", "#jom-food");
      if (kind() === "packed" && jomCooked(food)) return err("That sounds like cooked food. Choose “Cooked” even if it's in packs. If its maker sealed it, add “sealed” to the name.", "#jom-food");
      if (!Number.isInteger(n) || n < 1 || n > 500) return err("Type a number of portions from 1 to 500.", "#jom-n");
      if (!where) return err("Say where people can collect it.", "#jom-where");
      const time = jomTimes(val("#jom-cooked"), val("#jom-until"), new Date(), kind(), old && old.cooked);
      if (time.error) return err(time.error, `#jom-${time.at}`);
      if (!halal) return err("Say if it's halal. “Not sure” is fine.", "[name=halal]");
      if (!has.length && !unsure) return err("Tick what's in it, or tick “I'm not sure”. Someone's allergy may depend on it.", "[name=has]");
      if (val("#jom-phone").trim() && !givePhone(val("#jom-phone"))) return err("That doesn't look like a phone number. Type all of it, like 012-345 6789.", "#jom-phone");
      const s = packPost({ kind: kind(), food, n, where, ...time, halal: halal.value, has, unsure, by: val("#jom-by"), phone: val("#jom-phone") });
      if (!s) return err("Something in the post isn't right. Check each answer.", "#jom-food");
      const j = loadJom(); if (old) { j.mine = j.mine.filter(x => x !== from); j.log = j.log.filter(e => e.s !== from); } j.mine.unshift(s); j.log.unshift({ s, left: null }); j.last = { by: val("#jom-by"), where, phone: val("#jom-phone") }; saveJom(j); location.hash = `#jom?mine=${s}${old ? "&fixed=1" : ""}`;
    });
  }
  const halalOf = p => ({ yes: "Halal", no: t("Tidak halal", "Not halal"), ask: t("Tidak pasti sama ada halal", "Not sure if it's halal") }[p.halal]);
  const hasOf = p => (p.has.length ? `${t("Mengandungi", "Contains")} ${list(p.has.map(a => t(ALLERGEN_MS[a], allergenName(a).toLowerCase())))}${p.unsure ? t(", dan mungkin ada bahan lain", ", and maybe more") : ""}` : t("Tanya kandungannya jika anda ada alahan", "Ask what's in it if you have an allergy"));
  const postText = (p, s, fixed) => `${fixed ? "Correction. " : ""}${t("Makanan percuma", "Free food")}: ${p.food}, ${packs(p.n)}\n${p.where}, ${t("hingga", "until")} ${dated(p.until)}\n${halalOf(p)}. ${hasOf(p)}.\n${link(`jom?p=${s}`)}`;
  function shared(s) {
    const p = readPost(s), url = link(`jom?p=${s}`), fixed = query().has("fixed");
    show("gv-clay gv-shared", `<div class="no-print">${back("#jom", "Leftovers")}<h1>${fixed ? "Send it again." : "Now tell people."}</h1><p class="lead">${fixed ? "The link you sent before still shows the old details, so send this one to the same group." : "Nobody sees your post until you send it. Put it in your club or class group."}</p></div>
      ${shareHtml(postText(p, s, fixed), true)}
      <article class="gv-poster"><h2>${ui.esc(p.food)}</h2><p>Free. ${packs(p.n)}, ${ui.esc(p.where)}, until ${dated(p.until)}.</p>${qrSvg(url, "QR code that opens this post")}<p class="gv-small">${halalOf(p)}. ${ui.esc(hasOf(p))}. Scan for the rest.</p></article>
      ${p.phone ? `<p class="gv-note no-print">People can message ${giveTel(p.phone)} to say they're coming. If that number is wrong, fix it before you send this.</p>` : ""}
      <div class="gv-acts no-print"><button type="button" class="gv-quiet" id="jom-gone">It's finished</button><a class="gv-quiet" href="#jom?new=${s}">Fix or update it</a><a class="gv-quiet" href="#jom?p=${s}">See what others see</a></div>`);
    wireShare(postText(p, s, fixed));
    wirePic({ title: "Free food", big: p.food, art: foodArt(p), paper: "#f3d3c5", url, lines: [`Until ${dated(p.until)}`, p.where, `${packs(p.n)}. ${halalOf(p)}.`, `${hasOf(p)}.`, p.by && `From ${p.by}`, "Scan before you go. It may be finished."] }, "free-food.png", `Free food: ${p.food}, ${p.where}, until ${clock(p.until)}`);
    $("#jom-gone").addEventListener("click", () => askLeft(s, left => {
      const j = loadJom(); j.mine = j.mine.filter(x => x !== s); j.seen = j.seen.filter(x => x !== s); saveJom(j);
      const text = left ? `Collection has ended: ${p.food} at ${p.where}. Thank you to everyone who came.` : `All gone: ${p.food} at ${p.where}. Thank you for finishing it.`;
      show("gv-clay gv-end", `<div class="gv-jom-one">${FoodArt.plate({ id: "empty-plate" })}</div><h1>${!left ? "None of it was binned." : left < p.n ? `${packs(p.n - left)} got eaten.` : "Nobody could take it this time."}</h1><p class="lead">Your link still works until ${clock(p.until)}, so tell the group it's finished.</p>${shareHtml(text)}<p class="gv-links"><a href="#jom?record=1">What we've saved so far</a><br><a href="#jom">Back to leftovers</a></p>`);
      wireShare(text); refocus(); clearInterval(timer);
    }));
    // Left open on the table until time is up: it stops asking people to come
    timer = setInterval(() => { if (p.until > giveNow() || document.querySelector("dialog[open]")) return; render(ui); refocus("Collection has ended"); }, 5000);
  }
  function warnLine(w) {
    return { allergy: () => t(`Ada ${allergen(w.id)}, dan anda alah kepadanya.`, `It has ${allergen(w.id)}, which you said you can't eat.`), unsure: () => t("Orang yang berkongsi tidak pasti apa kandungannya, dan anda ada alahan.", "The person sharing isn't sure what's in it, and you have an allergy."), nothalal: () => t("Tidak halal.", "It's not halal."), askhalal: () => t("Mereka tidak pasti sama ada ia halal.", "They aren't sure it's halal."), veg: () => t("Tanya sama ada ia sesuai untuk vegetarian.", "Ask if it's vegetarian."), beef: () => t("Tanya sama ada ia ada daging lembu.", "Ask if it has beef in it.") }[w.kind]();
  }
  function post(s) {
    const p = readPost(s);
    // A day or more ahead is a link with something wrong in it, or a phone with the wrong date
    if (!p || p.cooked > giveNow() + 1440) { show("gv-clay gv-end", `${langNav()}<div class="gv-jom-one">${FoodArt.cover()}</div><h1>${t("Pautan ini rosak.", "This link is broken.")}</h1><p class="lead">${t("Mungkin sebahagiannya terpotong. Minta sekali lagi dan buka pautan penuh.", "Part of it may have been cut off. Ask for it again, and open the whole link.")}</p><a class="gv-go" href="#jom">${t("Ke makanan lebih", "Go to leftovers")}</a>`, !box.lang); wireLang(); return; }
    const j = loadJom(), own = j.mine.includes(s) || j.log.some(e => e.s === s); if (p.until > giveNow() && !j.seen.includes(s) && !own) { j.seen.unshift(s); saveJom(j); }
    if (chosen.s !== s) chosen = { s, n: 1 };
    let mine = chosen.n; const most = Math.min(p.n, 10), come = by => {
      mine = chosen.n = Math.max(1, Math.min(most, mine + by)); $("#come-n").textContent = mine;
      const [less, more] = $$("[data-come]"), at = document.activeElement; less.disabled = mine === 1; more.disabled = mine === most;
      if (at === less && less.disabled && !more.disabled) more.focus(); if (at === more && more.disabled && !less.disabled) less.focus();
      $("#come").href = waHref(t(`Hai, boleh saya datang ambil ${packs(mine)} ${p.food} di ${p.where}? Masih ada lagi?`, `Hi, may I come for ${packs(mine)} of ${p.food} at ${p.where}? Is there still some left?`), p.phone);
    };
    const total = p.until - p.cooked, draw = () => {
      const left = p.until - giveNow(), over = left <= 0, warn = jomWarnings(p, ui.profile() ? ui.profile().diet : null);
      show(`gv-red gv-post${over ? " over" : ""}`, `${back("#jom", t("Makanan lebih", "Leftovers"))}${langNav()}
        <div class="gv-ring"><svg viewBox="0 0 320 320" aria-hidden="true"><circle cx="160" cy="160" r="150" pathLength="100"/><circle class="gv-ring-left" cx="160" cy="160" r="150" pathLength="100" stroke-dasharray="${over ? 0 : Math.max(1, Math.min(100, left / total * 100)).toFixed(1)} 100"/></svg>${foodArt(p)}</div>
        <p class="gv-count" id="jom-left">${over ? t("Masa tamat", "Time's up") : leftFor(left)}</p>
        <h1>${ui.esc(p.food)}</h1>
        <p class="lead">${over ? `${t("Tamat pada", "Collection ended at")} ${clock(p.until)}. ${p.kind === "packed" ? t("Tanya mereka sebelum pergi.", "Ask them before you go.") : t("Makanan ini jangan dimakan lagi, walaupun masih ada.", "Please don't eat it now, even if some is left.")}` : `${ui.esc(p.where)}, ${t("hingga", "until")} ${clock(p.until)}. ${t("Percuma", "Free")}.`}</p>
        ${over ? `<a class="gv-go" href="#start">${t("Cari makanan lain", "Find other food")}</a>` : `
        ${warn.length ? `<div class="gv-warn">${ui.icon("alert")}<ul>${warn.map(w => `<li>${warnLine(w)}</li>`).join("")}</ul></div>` : ""}
        <dl class="gv-facts">${[[t("Jumlah asal", "Started with"), packs(p.n)], p.kind === "packed" ? [t("Jenis", "Kind"), t("Berbungkus dari kedai, roti atau buah", "Shop-sealed, bread or fruit")] : [t("Siap dimasak pada", "Off the heat since"), clock(p.cooked)], ["Halal", { yes: t("Ya", "Yes"), no: t("Tidak", "No"), ask: t("Tidak pasti", "Not sure") }[p.halal]],
          [t("Mengandungi", "Contains"), `${p.has.map(allergen).join(", ")}${p.unsure ? (p.has.length ? t(", dan mungkin ada bahan lain", ", and maybe more") : t("Mereka tidak pasti. Tanya dahulu.", "They're not sure. Ask first.")) : ""}`], p.by && [t("Daripada", "From"), ui.esc(p.by)]].filter(Boolean).map(([k, v]) => `<div><dt>${k}</dt><dd>${v}</dd></div>`).join("")}</dl>
        <p class="gv-small">${t("Maklumat ini datang daripada orang yang berkongsi makanan.", "These details come from the person sharing the food.")} ${p.kind === "packed" ? t("Periksa tarikh luput.", "Check the expiry date.") : t(`Bawa bekas dan makan sebelum ${clock(p.cooked + JOM_HOURS * 60)}.`, `Bring a container and eat it by ${clock(p.cooked + JOM_HOURS * 60)}.`)} ${t("Jika bau atau rupanya pelik, jangan makan.", "If it smells or looks wrong, leave it.")}</p>
        ${own ? `<p class="gv-note">This is your post.${p.phone ? " Everyone else also sees a button here to tell you they're coming." : ""}</p>` : p.phone ? `<div class="gv-come"><p id="come-l">${t("Bahagian untuk anda", "Portions for you")}</p><span class="gv-count-by"><button type="button" data-come="-1" aria-label="${t("Kurangkan", "One less")}">−</button><output id="come-n" aria-labelledby="come-l">${mine}</output><button type="button" data-come="1" aria-label="${t("Tambah", "One more")}">+</button></span></div><a class="gv-go" id="come" target="_blank" rel="noopener noreferrer">${t("Beritahu saya akan datang", "Tell them I'm coming")}${opens()}</a>` : ""}
        <a class="gv-quiet" href="${ui.esc(waHref(postText(p, s)))}" target="_blank" rel="noopener noreferrer">${t("Beritahu kawan", "Tell a friend")}${opens()}</a>`}`, !box.lang);
      wireLang();
      if ($("#come")) { come(0); on("[data-come]", el => come(Number(el.dataset.come))); }
      return over;
    };
    let over = draw();
    timer = setInterval(() => {
      const el = $("#jom-left"); if (!el || over) return clearInterval(timer);
      const left = p.until - giveNow();
      if (left <= 0) { over = draw(); ui.say(t("Masa sudah tamat untuk makanan ini", "Time's up for this food")); return; }
      el.textContent = leftFor(left); $(".gv-ring-left").setAttribute("stroke-dasharray", `${Math.max(1, left / total * 100).toFixed(1)} 100`);
    }, 5000);
  }

  // =============================================================
  // DAPUR
  // =============================================================
  const dayGapFrom = day => Math.max(0, Math.round((Date.parse(toKey(new Date())) - Date.parse(day)) / 864e5));
  const updated = day => { const d = dayGapFrom(day); return d === 0 ? t("Dikemas kini hari ini", "Updated today") : d === 1 ? t("Dikemas kini semalam", "Updated yesterday") : t(`Dikemas kini ${d} hari lalu`, `Updated ${d} days ago`); };
  function dapurRoute() {
    const q = query();
    if (q.has("c")) return cupboard(q.get("c"));
    english = q.has("give") || q.has("run") || q.has("share");
    if (q.has("give")) return handOver(q.get("give"));
    if (q.has("run")) return keeper();
    if (q.has("share")) return posterFor();
    const d = loadDapur();
    show("gv-leaf", `${back("#start", t("Laman utama", "Start"))}${langNav()}
      <div class="gv-shelf-wrap">${GiveArt.shelf(d.seen.length ? 12 : 9)}</div>
      <h1>${t("Ambil apa yang perlu.", "Take what you need.")}</h1>
      ${d.seen.length ? `<ul class="gv-rows">${d.seen.map(s => { const c = readCupboard(s); return `<li><a class="gv-row text" href="#dapur?c=${s}"><span><em>${updated(c.day)}</em><strong>${ui.esc(c.name)}</strong><small>${ui.esc(c.where)}, ${t(`${c.items.length} jenis makanan`, `${c.items.length} ${c.items.length === 1 ? "kind" : "kinds"} of food`)}</small></span></a></li>`; }).join("")}</ul>`
        : `<p class="lead">${t("Almari makanan memberi barang dapur percuma, dan anda tidak perlu beri sebab. Imbas kod di pintunya atau buka pautannya, dan senarainya kekal di sini.", "A food cupboard gives free groceries, and you don't have to explain why. Scan the code on its door, or open its link, and its list stays here.")}</p><p class="gv-note">${t("Tiada almari berdekatan?", "No cupboard near you?")} <a href="#tahan?food=1">${t("Lihat tempat lain untuk makanan percuma atau RM 5 (dalam bahasa Inggeris)", "See where else to get free or RM 5 food")}</a>.</p>`}
      <h2>${t("Anda uruskan almari?", "Do you run one?")}</h2><p>${t("Senaraikan isinya dan cetak kod untuk pintu. Pelajar boleh lihat apa yang ada dan minta secara peribadi.", "List what's inside and print a code for the door. Students can check what's there and ask for it privately.")}</p>
      <a class="${d.seen.length ? "gv-quiet" : "gv-go"}" href="#dapur?run=1">${d.mine ? t("Kemas kini almari saya", "Update my cupboard") : t("Daftarkan almari", "Set up a cupboard")}</a>`, !box.lang);
    wireLang();
  }
  function cupboard(s) {
    const c = readCupboard(s);
    if (!c) { show("gv-leaf gv-end", `${langNav()}<div class="gv-shelf-wrap">${GiveArt.shelf(0)}</div><h1>${t("Pautan ini rosak.", "This link is broken.")}</h1><p class="lead">${t("Imbas kod sekali lagi, atau minta pautan penuh.", "Scan the code again, or ask for the whole link.")}</p><a class="gv-go" href="#dapur">${t("Ke almari makanan", "Go to food cupboards")}</a>`, !box.lang); wireLang(); return; }
    const d = loadDapur(), key = x => { const o = readCupboard(x); return `${o.name}|${o.where}`.toLowerCase(); }, have = d.seen.find(x => key(x) === key(s));
    // An old link or printed code never replaces a newer list
    const today = toKey(new Date()), newer = have && giveNewer(readCupboard(have), c, today) ? have : null;
    if (!newer) { d.seen = [s].concat(d.seen.filter(x => key(x) !== key(s))); saveDapur(d); }
    if (chosen.s !== s) chosen = { s, want: new Map() };
    const want = chosen.want, old = dayGapFrom(c.day) > 3;
    show("gv-leaf", `${back("#dapur", t("Almari makanan", "Food cupboards"))}${langNav()}
      <div class="gv-shelf-wrap">${GiveArt.shelf(c.items.length)}</div>
      <h1>${ui.esc(c.name)}</h1><p class="lead">${ui.esc(c.where)}${c.open ? `. ${t("Buka", "Open")} ${ui.esc(c.open)}` : ""}.</p>
      <p class="gv-note">${updated(c.day)}.${old ? t(" Mungkin sebahagiannya sudah habis, jadi tanya dahulu.", " Some of it may be gone, so ask first.") : ""}${newer ? ` ${t("Anda ada senarai lebih baharu.", "You have a newer list.")} <a href="#dapur?c=${newer}">${t("Buka", "Open it")}</a>.` : ""}</p>
      ${c.items.length ? `<h2>${t("Apa yang anda perlukan?", "What do you need?")}</h2><ul class="gv-stock">${c.items.map((i, k) => `<li><span><strong>${ui.esc(i.n)}</strong><small>${t(`Ada ${i.q}`, `${i.q} there`)}</small></span><span class="gv-count-by"><button type="button" data-k="${k}" data-by="-1" aria-label="${t("Kurangkan", "One less")} ${ui.esc(i.n)}"${want.get(k) ? "" : " disabled"}>−</button><output id="want-${k}" aria-label="${ui.esc(i.n)}${t(" diminta", " wanted")}">${want.get(k) || 0}</output><button type="button" data-k="${k}" data-by="1" aria-label="${t("Tambah", "One more")} ${ui.esc(i.n)}"${(want.get(k) || 0) >= i.q ? " disabled" : ""}>+</button></span></li>`).join("")}</ul>
      <div class="gv-acts" id="ask"></div><p class="gv-small" id="gv-copied" role="status"></p><label class="gv-field" id="gv-manual" hidden><span>${t("Salin mesej ini", "Copy this message")}</span><textarea id="gv-text" rows="5" readonly></textarea></label><p class="gv-small">${c.phone ? t("Hanya penjaga almari melihat mesej anda. ", "Only the person who runs the cupboard sees your message. ") : ""}${t("Aplikasi ini tidak menyimpan rekod permintaan anda.", "This app keeps no record of what you ask for.")}</p>` : `<p class="lead">${t("Kosong buat masa ini.", "It's empty right now.")}</p><a class="gv-go" href="#tahan?food=1">${t("Lihat makanan percuma lain (dalam bahasa Inggeris)", "See other free food")}</a>`}
      <p class="gv-links"><button type="button" id="dp-mine">${ui.icon("users")} ${t("Saya jaga almari ini", "I look after this cupboard")}</button><br><button type="button" id="dp-forget">${ui.icon("trash")} ${t("Buang daripada senarai saya", "Take it off my list")}</button></p>`, !box.lang);
    wireLang();
    $("#dp-forget").addEventListener("click", once(() => { const k = loadDapur(); k.seen = k.seen.filter(x => key(x) !== key(s)); saveDapur(k); location.hash = "#dapur"; }));
    // This phone already has a newer list of the same cupboard: open that, and never put the old one over it
    const same = d.mine && d.mine.name && d.mine.name.toLowerCase() === c.name.toLowerCase(), best = newer ? readCupboard(newer) : c;
    if (same && !giveNewer(best, d.mine, today)) $("#dp-mine").addEventListener("click", () => { location.hash = "#dapur?run=1"; });
    else $("#dp-mine").addEventListener("click", () => ui.openSheet("Look after this cupboard?", `<p>This phone gets its own copy of the list, so you can update it and print the code.</p>${d.mine && d.mine.name && d.mine.name.toLowerCase() !== c.name.toLowerCase() ? `<p>It replaces <strong>${ui.esc(d.mine.name)}</strong>, which is on this phone now.</p>` : ""}<p>If more than one of you does this, send each other the new link after every change.</p><div class="sheet-actions"><button type="button" class="btn" id="dp-yes">Yes, I look after it</button></div>`, root => root.querySelector("#dp-yes").addEventListener("click", () => { const k = loadDapur(); k.mine = best; saveDapur(k); ui.closeSheet(); location.hash = "#dapur?run=1"; })));
    if (!c.items.length) return;
    const at = Date.now() * 1000 + Math.floor(Math.random() * 1000), text = () => { const l = [...want].filter(([, n]) => n).map(([k, n]) => ({ n: c.items[k].n, q: n })); const what = list(l.map(i => `${i.q} x ${i.n}`)); return `${t(`Hai, boleh saya ambil daripada ${c.name}: ${what}? Bila boleh saya datang?\n\nUntuk penjaga almari: buka pautan ini selepas saya ambil, untuk menolaknya daripada senarai anda.`, `Hi, may I collect from ${c.name}: ${what}? When can I come?\n\nFor whoever runs it: open this after I collect, to take it off your list.`)}\n${link(`dapur?give=${packGive(c.name, l, at)}`)}`; };
    const ask = () => {
      const any = [...want.values()].some(Boolean);
      $("#ask").innerHTML = !any ? `<button type="button" class="gv-go" disabled>${t("Tekan + pada yang anda perlukan", "Tap + on what you need")}</button>`
        : c.phone ? `<a class="gv-go" href="${ui.esc(waHref(text(), c.phone))}" target="_blank" rel="noopener noreferrer">${t("Minta secara peribadi di WhatsApp", "Ask privately on WhatsApp")}${opens()}</a><button type="button" class="gv-quiet" id="ask-copy">${ui.icon("copy")} ${t("Salin", "Copy")}</button>` : `<button type="button" class="gv-go" id="ask-copy">${t("Salin mesej untuk dihantar", "Copy a message to send them")}</button>`;
      // Free food makes the money last longer, so it can go straight into the plan
      const got = [...new Set([...want].filter(([, n]) => n).map(([k]) => giveStock(c.items[k].n)).filter(Boolean))];
      if (got.length) $("#ask").insertAdjacentHTML("beforeend", `<a class="gv-quiet" href="#tahan?food=1&got=${got.join(".")}">${t("Sudah ambil? Tambah ke pelan wang saya (dalam bahasa Inggeris)", `Got it? Add ${list(got.map(ingShort))} to my money plan`)}</a>`);
      const b = $("#ask-copy"); if (b) b.addEventListener("click", async () => { try { await navigator.clipboard.writeText(text()); $("#gv-copied").textContent = t("Sudah disalin.", "Copied."); } catch (e) { $("#gv-manual").hidden = false; const x = $("#gv-text"); x.value = text(); x.focus(); x.select(); $("#gv-copied").textContent = t("Telefon anda tidak benarkan salinan automatik. Salin teks yang dipilih.", "Your browser blocked copying. The text is selected, so copy it yourself."); } });
    };
    on("[data-k]", el => {
      const k = Number(el.dataset.k), n = Math.max(0, Math.min(c.items[k].q, (want.get(k) || 0) + Number(el.dataset.by))); want.set(k, n);
      $(`#want-${k}`).textContent = n; $(`[data-k="${k}"][data-by="-1"]`).disabled = !n; $(`[data-k="${k}"][data-by="1"]`).disabled = n >= c.items[k].q;
      if (el.disabled) $(`[data-k="${k}"][data-by="${-Number(el.dataset.by)}"]`).focus();
      ask();
    });
    ask();
  }
  // Opened from a student's message by whoever runs the cupboard, on the phone that holds the list
  function handOver(s) {
    const g = readGive(s), d = loadDapur(), c = d.mine, end = (h, p, href, label) => show("gv-leaf gv-end", `<div class="gv-shelf-wrap">${GiveArt.shelf(c ? c.items.filter(i => i.q).length : 0)}</div><h1>${h}</h1><p class="lead">${p}</p><a class="gv-go" href="${href}">${label}</a>`);
    if (!g) return end("This link is broken.", "Ask for the message again, or change the numbers by hand.", "#dapur", "Go to food cupboards");
    if (!c || !c.name) return end("This is for whoever runs it.", `Open it on the phone and browser that hold the list for ${ui.esc(g.name)}. If you look after it too, open the cupboard's link here first and tap “I look after this cupboard”.`, "#dapur", "Go to food cupboards");
    const other = c.name.toLowerCase() !== g.name.toLowerCase();
    if (d.done.includes(s)) return end("Already taken off.", "This request was counted before, so nothing changed.", "#dapur?run=1", "See my list");
    const { items, missing } = takeOff(c.items, g);
    show("gv-leaf", `${back("#dapur?run=1", "My cupboard")}<h1>Did they collect it?</h1><p class="lead">This takes it off your list.</p>${other ? `<p class="gv-note">They asked ${ui.esc(g.name)}, and your list is called ${ui.esc(c.name)}. Only go on if it's the same cupboard.</p>` : ""}
      <ul class="gv-stock">${g.items.map(i => { const k = c.items.findIndex(x => x.n.toLowerCase() === i.n.toLowerCase()); return `<li><span><strong>${i.q} x ${ui.esc(i.n)}</strong><small>${k < 0 ? "Not on your list" : `${c.items[k].q} on your list, ${items[k].q} after`}</small></span></li>`; }).join("")}</ul>
      ${missing.length ? `<p class="gv-note">Your list has less than they asked for: ${ui.esc(enList(missing))}. Check the shelf.</p>` : ""}
      <button type="button" class="gv-go" id="dp-give">Yes, take it off</button>`);
    $("#dp-give").addEventListener("click", once(() => { const k = loadDapur(); if (!k.mine || k.done.includes(s)) return render(ui); Object.assign(k.mine, { items: takeOff(k.mine.items, g).items, day: toKey(new Date()), at: Math.floor(giveNow()) }); k.done.unshift(s); saveDapur(k); location.hash = "#dapur?share=1&done=1"; ui.say("Taken off the list"); }));
  }
  const QUICK = ["Rice", "Eggs", "Instant noodles", "Tinned sardines", "Bread", "Milk", "Biscuits", "Cooking oil", "Oats", "Sanitary pads"];
  function keeper() {
    const d = loadDapur(), c = d.mine || { name: "", where: "", open: "", phone: "", day: toKey(new Date()), items: [] };
    const save = () => { const k = loadDapur(); c.day = toKey(new Date()); c.at = Math.floor(giveNow()); k.mine = c; saveDapur(k); }, f = (id, label, val, max, ph, hint, type = "text") => `<div class="gv-field"><label for="dp-${id}">${label}</label>${hint ? `<small>${hint}</small>` : ""}<input id="dp-${id}" type="${type}" maxlength="${max}" value="${ui.esc(val)}" placeholder="${ph}" autocomplete="off"></div>`;
    show("gv-leaf", `${back("#dapur", "Food cupboards")}<h1>Your cupboard</h1>
      <form id="dp-form" novalidate>
        <h2>What's inside now</h2><ul class="gv-stock" id="dp-items"></ul>
        <div class="gv-chips" id="dp-quick"></div>
        <div class="gv-add"><div class="gv-field"><label for="dp-new">Something else</label><input id="dp-new" type="text" maxlength="32" autocomplete="off"></div><button type="button" class="gv-quiet" id="dp-add">Add</button></div>
        <h2>About it</h2>
        ${f("name", "Name", c.name, 40, "Dapur APU")}${f("where", "Where", c.where, 80, "Student services, Level 3")}${f("open", "When it's open", c.open, 60, "weekdays, 9 am to 5 pm")}
        ${f("phone", "WhatsApp number for requests", c.phone ? giveTel(c.phone) : "", 20, "012-345 6789", "Everyone with the link or code can see it, so use a club or office number.", "tel")}
        <div id="dp-error" role="alert"></div>
        <button type="submit" class="gv-go">Save and share</button></form>
      ${d.mine ? `<p class="gv-links"><button type="button" id="dp-remove">${ui.icon("trash")} Remove this cupboard</button></p>` : ""}`);
    const items = () => {
      $("#dp-items").innerHTML = c.items.map((i, k) => `<li><span><strong>${ui.esc(i.n)}</strong></span><span class="gv-count-by"><button type="button" data-i="${k}" data-by="-1" aria-label="${i.q ? `One less ${ui.esc(i.n)}` : `Take ${ui.esc(i.n)} off the list`}">${i.q ? "−" : ui.icon("x")}</button><input type="number" inputmode="numeric" min="0" max="999" value="${i.q}" data-q="${k}" aria-label="How many ${ui.esc(i.n)}"><button type="button" data-i="${k}" data-by="1" aria-label="One more ${ui.esc(i.n)}">+</button></span></li>`).join("") || `<li class="gv-none">Nothing yet. Tap what you have.</li>`;
      $("#dp-quick").innerHTML = QUICK.filter(q => !c.items.some(i => i.n.toLowerCase() === q.toLowerCase())).map(q => `<button type="button" class="gv-chip" data-quick="${q}">${ui.icon("plus")} ${q}</button>`).join("");
      on("[data-quick]", el => add(el.dataset.quick));
      on("[data-i]", el => {
        const k = Number(el.dataset.i), i = c.items[k], by = el.dataset.by;
        if (by === "-1" && !i.q) c.items.splice(k, 1); else i.q = Math.max(0, Math.min(999, i.q + Number(by)));
        save(); items(); const next = $(`[data-i="${k}"][data-by="${by}"]`) || $("#dp-new"); next.focus(); ui.say(c.items[k] === i ? `${i.n}, ${i.q}` : `${i.n} taken off the list`);
      });
      $$("[data-q]").forEach(el => el.addEventListener("change", () => { const n = Number(el.value), i = c.items[Number(el.dataset.q)]; if (el.value !== "" && Number.isInteger(n) && n >= 0 && n <= 999) { i.q = n; save(); return; } err(`Type a whole number from 0 to 999. It's still ${i.q}.`, `[data-q="${el.dataset.q}"]`); el.value = i.q; }));
    };
    const err = (msg, id) => wrong($("#dp-error"), msg, $("#dp-form"), id);
    const put = raw => {
      const n = giveText(raw, 32); if (!n) return err("Type the food first.", "#dp-new") || "";
      if (c.items.some(i => i.n.toLowerCase() === n.toLowerCase())) return n;
      if (c.items.length >= DAPUR_ITEMS) return err(`A list holds up to ${DAPUR_ITEMS} kinds of food.`, "#dp-new") || "";
      c.items.push({ n, q: 1 }); return n;
    };
    const add = raw => {
      const n = put(raw); if (!n) return;
      save(); items(); $("#dp-new").value = ""; ui.say(`${n} added`); const last = $(`[data-i="${c.items.findIndex(i => i.n.toLowerCase() === n.toLowerCase())}"][data-by="1"]`); if (last) last.focus();
    };
    items();
    $("#dp-add").addEventListener("click", () => add($("#dp-new").value));
    $("#dp-new").addEventListener("keydown", e => { if (e.key === "Enter") { e.preventDefault(); add(e.target.value); } });
    ["name", "where", "open", "phone"].forEach(k => $(`#dp-${k}`).addEventListener("change", e => { const v = e.target.value; if (k === "phone" && v.trim() && !givePhone(v)) return; c[k] = v; save(); })); // a mistyped number doesn't wipe the good one
    $("#dp-form").addEventListener("submit", e => {
      e.preventDefault();
      const val = k => $(`#dp-${k}`).value, name = giveText(val("name"), 40), where = giveText(val("where"), 80), phone = val("phone");
      // Typed, but "Add" wasn't pressed
      if (giveText(val("new"), 32)) { if (!put($("#dp-new").value)) return; items(); $("#dp-new").value = ""; }
      if (!name) return err("Give the cupboard a name.", "#dp-name");
      if (!where) return err("Say where it is.", "#dp-where");
      if (phone.trim() && !givePhone(phone)) return err("That doesn't look like a phone number. Type all of it, like 012-345 6789.", "#dp-phone");
      Object.assign(c, { name, where, open: val("open"), phone }); save();
      if (!packCupboard(c)) return err("This list is too long for a code. Shorten some names, or take a few foods off.", "#dp-new");
      location.hash = "#dapur?share=1";
    });
    const rm = $("#dp-remove"); if (rm) rm.addEventListener("click", () => ui.openSheet("Remove this cupboard?", `<p>Its list is deleted from this phone. Codes you printed keep showing the old list, so take them down.</p><div class="sheet-actions"><button type="button" class="btn" id="dp-yes">Remove it</button></div>`, root => root.querySelector("#dp-yes").addEventListener("click", () => { const k = loadDapur(); k.mine = null; saveDapur(k); ui.closeSheet(); location.hash = "#dapur"; })));
  }
  function posterFor() {
    const c = validateCupboard(loadDapur().mine), s = c && packCupboard(c);
    if (!s) return keeper();
    const url = link(`dapur?c=${s}`), n = c.items.filter(i => i.q).length, text = `Free food at ${c.name}, ${c.where}${c.open ? `, open ${c.open}` : ""}. See what's there:\n${url}`;
    const kinds = `${n} ${n === 1 ? "kind" : "kinds"} of food`, done = query().has("done");
    if (!n) return show("gv-leaf gv-end", `${back("#dapur?run=1", "Edit the list")}<div class="gv-shelf-wrap">${GiveArt.shelf(0)}</div><h1>The cupboard is empty.</h1><p class="lead">Fill in what's inside before you share it. The code on the door still shows the last list you printed.</p><a class="gv-go" href="#dapur?run=1">Add food to the list</a><p class="gv-links"><a href="#dapur?c=${s}">See what students see</a></p>`);
    show("gv-leaf gv-shared", `<div class="no-print">${back("#dapur?run=1", "Edit the list")}<h1>${done ? "Done. Now share the new list." : "Put this on the door."}</h1><p class="lead">${done ? `${kinds} left. The code you printed and links you sent still show the old list, so send this one.` : `The code holds today's list: ${kinds}. When the food changes, update the list and share or print it again.`}</p>${c.phone ? `<p class="gv-note">Requests go to ${giveTel(c.phone)} on WhatsApp.</p>` : ""}
      <div class="gv-acts"><button type="button" class="gv-go" id="gv-print">${ui.icon("print")} Print the poster</button></div></div>
      <article class="gv-poster"><h2>${ui.esc(c.name)}</h2><p>Free food. Take what you need.</p>${qrSvg(url, "QR code that opens the cupboard's list")}<p><b>${ui.esc(c.where)}</b>${c.open ? `<br>Open ${ui.esc(c.open)}` : ""}</p><p class="gv-small">Scan to see what's inside and ask privately. List from ${ui.esc(new Date(`${c.day}T12:00:00`).toLocaleDateString("en-MY", { day: "numeric", month: "long" }))}.</p></article>
      <h2 class="no-print">Or send it to a group</h2>${shareHtml(text, true)}
      <p class="gv-links no-print"><a href="#dapur?c=${s}">See what students see</a></p>`);
    $("#gv-print").addEventListener("click", () => window.print()); wireShare(text);
    wirePic({ title: "Free food", big: c.name, art: GiveArt.shelf(n), paper: "#d3e3c8", url, lines: [c.where, c.open && `Open ${c.open}`, "Take what you need. You don't have to explain why.", "Scan to see what's inside."] }, "food-cupboard.png", `Free food at ${c.name}, ${c.where}`);
  }

  return { routes: GIVE_ROUTES, render };
})();
