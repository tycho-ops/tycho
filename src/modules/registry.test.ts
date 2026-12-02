/**
 * Version resolution on the stable and next channels.
 * @license AGPL-3.0-only
 */
import { describe, expect, test } from "bun:test";
import { type Packument, resolveVersion } from "./registry";

/**
 * Builds a packument holding the given versions.
 * @param versions Published versions.
 * @param tags Dist-tags.
 * @returns The packument.
 */
function packument(versions: string[], tags: Record<string, string>): Packument {
   const entries = versions.map((version) => [
      version,
      { name: "@tycho/forge", version, dist: { tarball: `https://example.test/forge-${version}.tgz` } },
   ]);
   return { name: "@tycho/forge", "dist-tags": tags, versions: Object.fromEntries(entries) };
}

const published = packument(["1.0.0", "1.1.0", "1.1.1-next.4", "1.1.1-next.7", "2.0.0-next.1"], {
   latest: "1.1.0",
   next: "1.1.1-next.7",
});

describe("resolveVersion on the stable channel", () => {
   test("follows the latest dist-tag by default", () => {
      expect(resolveVersion(published, undefined, "stable").version).toBe("1.1.0");
   });

   test("ignores pre-releases in a range", () => {
      expect(resolveVersion(published, "^1.0.0", "stable").version).toBe("1.1.0");
   });

   test("selects a pre-release asked explicitly", () => {
      expect(resolveVersion(published, "1.1.1-next.4", "stable").version).toBe("1.1.1-next.4");
   });

   test("follows a dist-tag asked by name", () => {
      expect(resolveVersion(published, "next", "stable").version).toBe("1.1.1-next.7");
   });
});

describe("resolveVersion on the next channel", () => {
   test("follows the next dist-tag when it is ahead of latest", () => {
      expect(resolveVersion(published, undefined, "next").version).toBe("1.1.1-next.7");
   });

   test("falls back to latest when next is behind or missing", () => {
      const behind = packument(["1.1.0", "1.0.1-next.3"], { latest: "1.1.0", next: "1.0.1-next.3" });
      expect(resolveVersion(behind, undefined, "next").version).toBe("1.1.0");
      const none = packument(["1.1.0"], { latest: "1.1.0" });
      expect(resolveVersion(none, undefined, "next").version).toBe("1.1.0");
   });

   test("counts a pre-release as the release it prepares in a range", () => {
      expect(resolveVersion(published, "^1.0.0", "next").version).toBe("1.1.1-next.7");
      expect(resolveVersion(published, "~1.1.0", "next").version).toBe("1.1.1-next.7");
      expect(resolveVersion(published, "^2.0.0", "next").version).toBe("2.0.0-next.1");
   });

   test("still fails when nothing matches", () => {
      expect(() => resolveVersion(published, "^3.0.0", "next")).toThrow(/no version/);
   });
});
