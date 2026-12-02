/**
 * Module contract: compatibility with a pre-release core.
 * @license AGPL-3.0-only
 */
import { describe, expect, test } from "bun:test";
import { type ModulePackage, validateContract } from "./manifest";

const pkg: ModulePackage = {
   name: "@tycho/forge",
   version: "1.0.0",
   main: "index.js",
   tycho: { module: "forge", commands: ["forge"], core: "^1.0.0", trust: "official" },
};

describe("validateContract", () => {
   test("accepts a stable core in range", () => {
      expect(validateContract(pkg, "1.0.0", ["official"]).module).toBe("forge");
   });

   test("accepts a pre-release core as the release it prepares", () => {
      expect(validateContract(pkg, "1.0.1-next.12", ["official"]).module).toBe("forge");
   });

   test("refuses a core out of range, pre-release or not", () => {
      expect(() => validateContract(pkg, "2.0.0-next.1", ["official"])).toThrow(/requires core/);
      expect(() => validateContract(pkg, "2.0.0", ["official"])).toThrow(/requires core/);
   });
});
