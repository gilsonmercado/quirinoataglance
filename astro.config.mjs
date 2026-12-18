import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  // Scope component CSS with a short class instead of a data-astro-cid attribute on every element (same
  // specificity). Large tables repeat it on every cell, and the page-weight budget counts those bytes.
  scopedStyleStrategy: "class",
  // The People and Other figures pages became the People tab. The build writes a small page at each old
  // address that forwards to the new one, so old links and bookmarks still work.
  redirects: {
    "/data-bank/social": "/data-bank/people/",
    "/data-bank/other": "/data-bank/people/",
    // Public places became the Places tab.
    "/data-bank/infrastructure": "/data-bank/places/",
    // Land and climate became the Land tab.
    "/data-bank/environmental": "/data-bank/land/",
    // Economy became the Economy tab.
    "/data-bank/economic": "/data-bank/economy/",
  },
});
