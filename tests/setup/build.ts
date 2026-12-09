import { spawnSync } from "node:child_process";

function build(command: string, env: Record<string, string> = {}) {
  const r = spawnSync(command, { shell: true, encoding: "utf8", env: { ...process.env, ...env } });
  if (r.status !== 0) {
    console.error(r.stdout, r.stderr);
    throw new Error(`${command} failed with status ${r.status}`);
  }
}

export default function setup() {
  build("npx astro build");
  build("npx pagefind --site dist");
  // Second build with fixture data so page tests can assert real values and sources.
  build("npx astro build --outDir dist-fixture", { QUIRINO_DATA_DIR: "tests/fixtures/databank" });
  build("npx astro build --outDir dist-towns", { QUIRINO_DATA_DIR: "tests/fixtures/towns" });
  build("npx astro build --outDir dist-pending", { QUIRINO_DATA_DIR: "tests/fixtures/pending" });
  build("npx astro build --outDir dist-reference", { QUIRINO_DATA_DIR: "tests/fixtures/reference" });
}
