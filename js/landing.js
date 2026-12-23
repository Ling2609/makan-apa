// landing.js: puts the food drawings on the landing page. Without it the page still says everything in words.
/* global FoodArt, GiveArt */
document.querySelectorAll("[data-food]").forEach(el => {
  const id = el.dataset.food;
  if (id === "crate") { el.innerHTML = GiveArt.crate(["bayam", "tomato", "labu", "terung"]); return; }
  if (id === "shelf") { el.innerHTML = GiveArt.shelf(12); return; }
  // The covered plate opens while a pointer is on it, as it does in the app
  el.innerHTML = id === "cover" ? FoodArt.plate({ id: "meegoreng" }) + FoodArt.cover() : FoodArt.plate({ id });
});
