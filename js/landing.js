// landing.js: puts the food drawings on the landing page. Without it the page still says everything in words.
/* global FoodArt */
document.querySelectorAll("[data-food]").forEach(el => {
  const id = el.dataset.food;
  // The covered plate opens while a pointer is on it, as it does in the app
  el.innerHTML = id === "cover" ? FoodArt.plate({ id: "meegoreng" }) + FoodArt.cover() : FoodArt.plate({ id });
});
