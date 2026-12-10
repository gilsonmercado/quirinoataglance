import { defineConfig } from "astro/config";

export default defineConfig({
  output: "static",
  // Scope component CSS with a short class instead of a data-astro-cid attribute on every element (same
  // specificity). Large tables repeat it on every cell, and the page-weight budget counts those bytes.
  scopedStyleStrategy: "class",
});
