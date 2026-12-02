/**
 * Publishes a release of this repository on its Forgejo instance, with its assets.
 * Environment: FORGEJO_API (e.g. https://git.qtrn.io/api/v1/repos/tycho/tycho), FORGEJO_TOKEN, TAG;
 * for the rolling `next` pre-release: REPLACE=1 (deletes the previous release and tag first),
 * TARGET (commit the tag is created on) and VERSION (pre-release version shown in the notes).
 * Usage: bun run scripts/publish-release.ts <asset>...
 * @license AGPL-3.0-only
 */
import { readFileSync } from "fs";
import { basename } from "path";

const { FORGEJO_API: api, FORGEJO_TOKEN: token, TAG: tag, REPLACE: replace, TARGET: target, VERSION: version } = process.env;
const assets = process.argv.slice(2);
if (!api || !token || !tag || assets.length === 0) {
   console.error("FORGEJO_API, FORGEJO_TOKEN, TAG and at least one asset are required");
   process.exit(2);
}
const headers = { Authorization: `token ${token}` };
const sums = assets.find((a) => basename(a) === "SHA256SUMS");
const rolling = replace === "1";
const body = [
   rolling ? `Tycho core ${version ?? tag}: unstable pre-release built from develop, replaced on every push.` : `Tycho core ${tag}.`,
   "",
   rolling
      ? "Install: `curl -fsSL https://qtrn.io/install.sh | TYCHO_CHANNEL=next bash`"
      : "Install: `curl -fsSL https://qtrn.io/install.sh | bash`",
   ...(sums ? ["", "SHA-256:", "```", readFileSync(sums, "utf-8").trim(), "```"] : []),
].join("\n");

if (rolling) {
   const previous = await fetch(`${api}/releases/tags/${encodeURIComponent(tag)}`, { headers });
   if (previous.ok) {
      const { id: previousId } = (await previous.json()) as { id: number };
      await fetch(`${api}/releases/${previousId}`, { method: "DELETE", headers });
   }
   await fetch(`${api}/tags/${encodeURIComponent(tag)}`, { method: "DELETE", headers });
}

const created = await fetch(`${api}/releases`, {
   method: "POST",
   headers: { ...headers, "Content-Type": "application/json" },
   body: JSON.stringify({
      tag_name: tag,
      ...(target ? { target_commitish: target } : {}),
      name: rolling ? `${tag} (${version ?? "unstable"})` : tag,
      body,
      draft: false,
      prerelease: rolling || tag.includes("-"),
   }),
});
if (!created.ok) {
   console.error(`release ${tag}: HTTP ${created.status} ${await created.text()}`);
   process.exit(1);
}
const { id, html_url: url } = (await created.json()) as { id: number; html_url: string };
for (const path of assets) {
   const form = new FormData();
   form.append("attachment", new Blob([readFileSync(path)]), basename(path));
   const res = await fetch(`${api}/releases/${id}/assets?name=${encodeURIComponent(basename(path))}`, { method: "POST", headers, body: form });
   if (!res.ok) {
      console.error(`${basename(path)}: HTTP ${res.status} ${await res.text()}`);
      process.exit(1);
   }
   console.log(`uploaded ${basename(path)}`);
}
console.log(url);
