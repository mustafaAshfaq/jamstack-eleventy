(function (root, factory) {
  if (typeof module === "object" && module.exports) module.exports = factory();
  else root.SiteSidebar = factory();
})(typeof self !== "undefined" ? self : this, function () {
  var STORAGE_KEY = "sidebar";
  var STATES = ["open", "closed"];

  // Mobile always starts closed so the drawer never covers the page on load.
  function resolveState(stored, isMobile) {
    if (isMobile) return "closed";
    return STATES.indexOf(stored) !== -1 ? stored : "open";
  }

  function read(storage) {
    try { return storage.getItem(STORAGE_KEY); } catch (e) { return null; }
  }

  function write(storage, value) {
    try { storage.setItem(STORAGE_KEY, value); } catch (e) { /* storage unavailable */ }
  }

  function apply(env, state) {
    env.root.setAttribute("data-sidebar", state);
    (env.toggles || []).forEach(function (el) {
      el.setAttribute("aria-expanded", state === "open" ? "true" : "false");
    });
    return state;
  }

  function current(env) {
    var attr = env.root.getAttribute && env.root.getAttribute("data-sidebar");
    return STATES.indexOf(attr) !== -1 ? attr : resolveState(read(env.storage), env.isMobile);
  }

  // env: { root: element, storage: Storage, isMobile: boolean, toggles?: element[] }
  function init(env) {
    return apply(env, resolveState(read(env.storage), env.isMobile));
  }

  // Only the desktop choice is remembered; the mobile drawer is transient.
  function toggle(env) {
    var next = current(env) === "open" ? "closed" : "open";
    if (!env.isMobile) write(env.storage, next);
    return apply(env, next);
  }

  function close(env) {
    return apply(env, "closed");
  }

  return { STORAGE_KEY: STORAGE_KEY, resolveState: resolveState, init: init, toggle: toggle, close: close };
});
