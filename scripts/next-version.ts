/**
 * Stamps a `next` pre-release version on the core before a build from develop:
 * x.y.(z+1)-next.N, N being the number of commits of HEAD (monotonic on develop), so a
 * pre-release always sorts above the last release and below the next one.
 * Writes package.json and CORE_VERSION, then prints the version.
 * Usage: bun run scripts/next-version.ts   (needs the full history: fetch-depth 0)
 * @license AGPL-3.0-only
 */
import { readFileSync, writeFileSync } from "fs";

const count = Bun.spawnSync(["git", "rev-list", "--count", "HEAD"]).stdout.toString().trim();
if (!/^\d+$/.test(count)) {
   console.error("cannot count the commits of HEAD (shallow clone?)");
   process.exit(1);
}
const pkg = JSON.parse(readFileSync("package.json", "utf-8"));
const match = /^(\d+)\.(\d+)\.(\d+)$/.exec(pkg.version);
if (!match) {
   console.error(`package.json version ${pkg.version} is not a release X.Y.Z`);
   process.exit(1);
}
const version = `${match[1]}.${match[2]}.${Number(match[3]) + 1}-next.${count}`;
pkg.version = version;
writeFileSync("package.json", `${JSON.stringify(pkg, null, 2)}\n`, "utf-8");
const contextPath = "src/core/context.ts";
const context = readFileSync(contextPath, "utf-8");
const stamped = context.replace(/CORE_VERSION = "[^"]+"/, `CORE_VERSION = "${version}"`);
if (stamped === context) {
   console.error(`CORE_VERSION not found in ${contextPath}`);
   process.exit(1);
}
writeFileSync(contextPath, stamped, "utf-8");
console.log(version);
