import { validate } from "../src/lib/data";

const errors = validate();
if (errors.length > 0) {
  for (const e of errors) console.error(e);
  console.error(`${errors.length} data error(s)`);
  process.exit(1);
}
console.log("Data OK");
