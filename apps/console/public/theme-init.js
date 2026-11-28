// Runs before the page paints so a saved dark/light choice never flashes the other theme.
(function () {
  var pref = null;
  try { pref = localStorage.getItem("spark.theme"); } catch (e) {}
  var dark = pref === "dark" || (pref !== "light" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  var root = document.documentElement;
  root.setAttribute("data-theme", dark ? "dark" : "light");
  root.style.colorScheme = dark ? "dark" : "light";
})();
