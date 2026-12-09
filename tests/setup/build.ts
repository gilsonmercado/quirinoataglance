import { spawnSync } from "node:child_process";

export default function setup() {
  const r = spawnSync("npx astro build", { shell: true, encoding: "utf8" });
  if (r.status !== 0) {
    console.error(r.stdout, r.stderr);
    throw new Error(`astro build failed with status ${r.status}`);
  }
}
