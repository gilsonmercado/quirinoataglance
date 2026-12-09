/// <reference types="astro/client" />

// Lets the TypeScript tests import .astro components (rendered through Astro's container).
declare module "*.astro" {
  const component: import("astro/runtime/server/index.js").AstroComponentFactory;
  export default component;
}
