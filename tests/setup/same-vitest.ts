import path from "node:path";

// On Windows the drive letter of a path can be "d:" or "D:" depending on the shell that
// started npm (the .bin shim builds the CLI path from the cwd). Node keys ES modules by
// URL, so file:///d:/... and file:///D:/... are two modules. Vite resolves `import "vitest"`
// in a test file to the real path ("D:"), while the worker runs the copy the CLI loaded
// ("d:"): the test gets a second vitest without a runner, and every file fails with
// "Cannot read properties of undefined (reading 'config')".
// This alias points `vitest` at the copy the CLI loaded, written exactly as the CLI was.
export function sameVitestAlias(cliPath: string | undefined = process.argv[1]) {
  if (!cliPath) return [];
  const p = path.win32.normalize(cliPath).split(path.win32.sep).join("/");
  const m = /^(.*\/node_modules\/vitest)\/vitest\.mjs$/.exec(p);
  if (!m) return [];
  return [{ find: /^vitest$/, replacement: `${m[1]}/dist/index.js` }];
}
