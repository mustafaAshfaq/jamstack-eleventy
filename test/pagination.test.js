const test = require("node:test");
const assert = require("node:assert");
const path = require("path");
const nunjucks = require("nunjucks");

// Mirrors the pagination object Eleventy 1.x provides for /blogs/ (2 pages).
function render(pageNumber) {
  const hrefs = ["/blogs/0/", "/blogs/1/"];
  const env = new nunjucks.Environment(
    new nunjucks.FileSystemLoader(path.join(__dirname, "../templates/_includes"))
  );
  env.addFilter("url", (v) => v); // pathPrefix is "/", so url is identity for valid paths
  return env.render("pagination.njk", {
    pagination: {
      pageNumber,
      hrefs,
      href: {
        previous: hrefs[pageNumber - 1] || null,
        next: hrefs[pageNumber + 1] || null,
      },
    },
  });
}

const hrefsIn = (html) => [...html.matchAll(/<a [^>]*href="([^"]*)"/g)].map((m) => m[1]);

test("first page links to every page and next, with no broken hrefs", () => {
  assert.deepStrictEqual(hrefsIn(render(0)), ["/blogs/0/", "/blogs/1/", "/blogs/1/"]);
});

test("last page links back and has no dangling next link", () => {
  assert.deepStrictEqual(hrefsIn(render(1)), ["/blogs/0/", "/blogs/0/", "/blogs/1/"]);
});
