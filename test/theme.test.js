const test = require("node:test");
const assert = require("node:assert");
const fs = require("node:fs");
const path = require("node:path");
const nunjucks = require("nunjucks");
const theme = require("../templates/scripts/theme.js");

function fakeEnv({ stored = null, prefersDark = false } = {}) {
  const store = new Map();
  if (stored !== null) store.set(theme.STORAGE_KEY, stored);
  return {
    store,
    storage: {
      getItem: (k) => (store.has(k) ? store.get(k) : null),
      setItem: (k, v) => store.set(k, v),
    },
    prefersDark,
    root: { attrs: {}, setAttribute(k, v) { this.attrs[k] = v; } },
  };
}

test("resolveTheme prefers a valid stored value over system preference", () => {
  assert.strictEqual(theme.resolveTheme("light", true), "light");
  assert.strictEqual(theme.resolveTheme("dark", false), "dark");
});

test("resolveTheme falls back to system preference for missing/invalid stored value", () => {
  assert.strictEqual(theme.resolveTheme(null, true), "dark");
  assert.strictEqual(theme.resolveTheme("bogus", false), "light");
});

test("nextTheme toggles between light and dark", () => {
  assert.strictEqual(theme.nextTheme("light"), "dark");
  assert.strictEqual(theme.nextTheme("dark"), "light");
});

test("init applies the stored theme to the root element", () => {
  const env = fakeEnv({ stored: "dark" });
  assert.strictEqual(theme.init(env), "dark");
  assert.strictEqual(env.root.attrs["data-theme"], "dark");
});

test("init uses system preference when nothing is stored", () => {
  const env = fakeEnv({ prefersDark: true });
  assert.strictEqual(theme.init(env), "dark");
  assert.strictEqual(env.root.attrs["data-theme"], "dark");
});

test("toggle flips the theme, applies it and persists the choice", () => {
  const env = fakeEnv({ stored: "light" });
  theme.init(env);
  assert.strictEqual(theme.toggle(env), "dark");
  assert.strictEqual(env.root.attrs["data-theme"], "dark");
  assert.strictEqual(env.store.get(theme.STORAGE_KEY), "dark");
});

test("storage failures do not break theming", () => {
  const env = fakeEnv();
  env.storage = { getItem() { throw new Error("denied"); }, setItem() { throw new Error("denied"); } };
  assert.strictEqual(theme.init(env), "light");
  assert.strictEqual(theme.toggle(env), "dark");
  assert.strictEqual(env.root.attrs["data-theme"], "dark");
});

function renderNav() {
  const env = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(path.join(__dirname, "../templates/_includes"))
  );
  env.addFilter("eleventyNavigation", () => []);
  return env.render("navigation.njk", { collections: { all: [] }, social: [] });
}

test("header has an accessible theme toggle button with an icon", () => {
  const html = renderNav();
  const button = html.match(/<button[^>]*id="theme-toggle"[^>]*>[\s\S]*?<\/button>/);
  assert.ok(button, "theme toggle button present");
  assert.match(button[0], /type="button"/);
  assert.match(button[0], /aria-label="[^"]+"/);
  assert.match(button[0], /<i class="[^"]*fa-(moon|sun)/);
});

test("base layout sets the theme early and loads the theme script", () => {
  const base = fs.readFileSync(path.join(__dirname, "../templates/_layouts/pageLayout/base.njk"), "utf8");
  assert.match(base, /\/scripts\/theme\.js/);
  assert.match(base, /SiteTheme\.init/);
  assert.match(base, /theme-toggle/);
});

test("stylesheet defines dark theme overrides", () => {
  const css = fs.readFileSync(path.join(__dirname, "../templates/styles/main.css"), "utf8");
  assert.match(css, /\[data-theme="dark"\]/);
});

test("eleventy passes the scripts directory through to the build", () => {
  const config = fs.readFileSync(path.join(__dirname, "../.eleventy.js"), "utf8");
  assert.match(config, /addPassthroughCopy\('\.\/templates\/scripts'\)/);
});
