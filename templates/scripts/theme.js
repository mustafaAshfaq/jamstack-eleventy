(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SiteTheme = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var STORAGE_KEY = "theme";
  var THEMES = ["light", "dark"];

  function resolveTheme(stored, prefersDark) {
    if (THEMES.indexOf(stored) !== -1) return stored;
    return prefersDark ? "dark" : "light";
  }

  function nextTheme(current) {
    return current === "dark" ? "light" : "dark";
  }

  function read(storage) {
    try { return storage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }

  function write(storage, value) {
    try { storage.setItem(STORAGE_KEY, value); } catch (e) { /* storage unavailable */ }
  }

  function apply(env, theme) {
    env.root.setAttribute("data-theme", theme);
    return theme;
  }

  // env: { root: element, storage: Storage, prefersDark: boolean }
  function init(env) {
    return apply(env, resolveTheme(read(env.storage), env.prefersDark));
  }

  function toggle(env) {
    var current = resolveTheme(read(env.storage), env.prefersDark);
    var attr = env.root.getAttribute && env.root.getAttribute("data-theme");
    if (THEMES.indexOf(attr) !== -1) current = attr;
    var next = nextTheme(current);
    write(env.storage, next);
    return apply(env, next);
  }

  return { STORAGE_KEY: STORAGE_KEY, resolveTheme: resolveTheme, nextTheme: nextTheme, init: init, toggle: toggle };
});
