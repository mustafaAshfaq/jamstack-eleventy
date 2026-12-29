const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const nunjucks = require("nunjucks");
const sidebar = require("../templates/scripts/sidebar.js");

const read = (rel) => fs.readFileSync(path.join(__dirname, "..", rel), "utf8");

function fakeEl() {
  return {
    attrs: {},
    setAttribute(k, v) { this.attrs[k] = String(v); },
    getAttribute(k) { return k in this.attrs ? this.attrs[k] : null; },
  };
}

function fakeEnv({ stored = null, isMobile = false } = {}) {
  const store = new Map();
  if (stored !== null) store.set(sidebar.STORAGE_KEY, stored);
  return {
    store,
    storage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
    },
    isMobile,
    root: fakeEl(),
    toggles: [fakeEl(), fakeEl()],
  };
}

test("resolveState opens the sidebar on desktop by default", () => {
  assert.strictEqual(sidebar.resolveState(null, false), "open");
  assert.strictEqual(sidebar.resolveState("bogus", false), "open");
});

test("resolveState honours a stored desktop preference", () => {
  assert.strictEqual(sidebar.resolveState("closed", false), "closed");
  assert.strictEqual(sidebar.resolveState("open", false), "open");
});

test("resolveState always starts closed on mobile", () => {
  assert.strictEqual(sidebar.resolveState("open", true), "closed");
  assert.strictEqual(sidebar.resolveState(null, true), "closed");
});

test("nextState flips between open and closed", () => {
  assert.strictEqual(sidebar.nextState("open"), "closed");
  assert.strictEqual(sidebar.nextState("closed"), "open");
});

test("init applies state to the root and syncs aria-expanded on toggles", () => {
  const env = fakeEnv();
  assert.strictEqual(sidebar.init(env), "open");
  assert.strictEqual(env.root.attrs["data-sidebar"], "open");
  env.toggles.forEach((t) => assert.strictEqual(t.attrs["aria-expanded"], "true"));
});

test("sync re-applies the current state without reading storage again", () => {
  const env = fakeEnv({ stored: "closed" });
  env.root.setAttribute("data-sidebar", "open");
  assert.strictEqual(sidebar.sync(env), "open");
  assert.strictEqual(env.store.get(sidebar.STORAGE_KEY), "closed");
});

test("toggle closes then reopens and persists the choice on desktop", () => {
  const env = fakeEnv();
  sidebar.init(env);
  assert.strictEqual(sidebar.toggle(env), "closed");
  assert.strictEqual(env.root.attrs["data-sidebar"], "closed");
  assert.strictEqual(env.store.get(sidebar.STORAGE_KEY), "closed");
  env.toggles.forEach((t) => assert.strictEqual(t.attrs["aria-expanded"], "false"));
  assert.strictEqual(sidebar.toggle(env), "open");
  assert.strictEqual(env.store.get(sidebar.STORAGE_KEY), "open");
});

test("toggle on mobile opens the drawer without overwriting the desktop preference", () => {
  const env = fakeEnv({ stored: "closed", isMobile: true });
  assert.strictEqual(sidebar.init(env), "closed");
  assert.strictEqual(sidebar.toggle(env), "open");
  assert.strictEqual(env.root.attrs["data-sidebar"], "open");
  assert.strictEqual(env.store.get(sidebar.STORAGE_KEY), "closed");
});

test("close shuts the sidebar and is a no-op when already closed", () => {
  const env = fakeEnv({ isMobile: true });
  sidebar.init(env);
  sidebar.toggle(env);
  assert.strictEqual(sidebar.close(env), "closed");
  assert.strictEqual(sidebar.close(env), "closed");
  assert.strictEqual(env.root.attrs["data-sidebar"], "closed");
});

test("storage failures do not break the sidebar", () => {
  const env = fakeEnv();
  env.storage = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.strictEqual(sidebar.init(env), "open");
  assert.strictEqual(sidebar.toggle(env), "closed");
});

function renderNav() {
  const env = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(path.join(__dirname, "../templates/_includes"))
  );
  env.addFilter("eleventyNavigation", () => [{ url: "/about/", key: "about" }]);
  return env.render("navigation.njk", {
    collections: { all: [] },
    social: [{ name: "github", url: "https://github.com/x", iconClass: "fab fa-github" }],
  });
}

test("header has an accessible sidebar toggle wired to the sidebar", () => {
  const html = renderNav();
  const button = html.match(/<button[^>]*id="sidebar-toggle"[^>]*>/);
  assert.ok(button, "sidebar toggle present");
  assert.match(button[0], /type="button"/);
  assert.match(button[0], /aria-controls="site-sidebar"/);
  assert.match(button[0], /aria-expanded="(true|false)"/);
  assert.match(button[0], /aria-label="[^"]+"/);
});

test("sidebar contains the site navigation and a close control", () => {
  const html = renderNav();
  const aside = html.match(/<aside[^>]*id="site-sidebar"[^>]*>[\s\S]*?<\/aside>/);
  assert.ok(aside, "sidebar present");
  assert.match(aside[0], /aria-label="[^"]+"/);
  assert.match(aside[0], /href="\/"/);
  assert.match(aside[0], /href="\/about\/"/);
  assert.match(aside[0], /href="\/blogs\/0"/);
  assert.match(aside[0], /href="https:\/\/github\.com\/x"/);
  assert.match(aside[0], /<button[^>]*data-sidebar-close[^>]*aria-label="[^"]+"/);
  assert.match(html, /class="sidebar-backdrop"[^>]*data-sidebar-close/);
});

test("theme toggle still lives in the header", () => {
  assert.match(renderNav(), /id="theme-toggle"/);
});

test("base layout loads and initialises the sidebar script", () => {
  const base = read("templates/_layouts/pageLayout/base.njk");
  assert.match(base, /\/scripts\/sidebar\.js/);
  assert.match(base, /SiteSidebar\.init/);
  assert.match(base, /SiteSidebar\.sync/);
  assert.match(base, /SiteSidebar\.toggle/);
  assert.match(base, /SiteSidebar\.close/);
  assert.match(base, /Escape/);
});

test("stylesheet makes the sidebar responsive and prevents horizontal overflow", () => {
  const css = read("templates/styles/main.css");
  assert.match(css, /\[data-sidebar="open"\]/);
  assert.match(css, /@media \(max-width: 767\.98px\)/);
  assert.match(css, /overflow-x: hidden/);
});

test("hero layouts do not force 100vw widths that overflow next to the sidebar", () => {
  for (const f of ["page-hero.njk", "page-blogs.njk"]) {
    assert.doesNotMatch(read(`templates/_layouts/pageLayout/${f}`), /100vw/, f);
  }
});
