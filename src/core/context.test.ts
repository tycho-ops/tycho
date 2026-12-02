/**
 * Execution context: release channel.
 * @license AGPL-3.0-only
 */
import { describe, expect, test } from "bun:test";
import { createContext } from "./context";

describe("createContext channel", () => {
   test("defaults to stable", () => {
      const ctx = createContext({}, false);
      expect(ctx.channel).toBe("stable");
      expect(ctx.env.TYCHO_CHANNEL).toBe("stable");
   });

   test("reads TYCHO_CHANNEL and hands it to modules", () => {
      const ctx = createContext({ TYCHO_CHANNEL: "next" }, false);
      expect(ctx.channel).toBe("next");
      expect(ctx.env.TYCHO_CHANNEL).toBe("next");
   });

   test("refuses an unknown channel", () => {
      expect(() => createContext({ TYCHO_CHANNEL: "beta" }, false)).toThrow(/TYCHO_CHANNEL/);
   });
});
