/**
 * Execution context: release channel and default directories.
 * @license AGPL-3.0-only
 */
import { describe, expect, test } from "bun:test";
import { join } from "path";
import { createContext, defaultModulesDir } from "./context";
import { configDir } from "./targets";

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

describe("default directories", () => {
   test("Unix user mode follows XDG", () => {
      expect(defaultModulesDir({ XDG_DATA_HOME: "/data" }, false, "linux")).toBe(join("/data", "tycho", "modules"));
      expect(configDir({ XDG_CONFIG_HOME: "/conf" }, "linux")).toBe(join("/conf", "tycho"));
   });

   test("Unix system mode uses /usr/local/share", () => {
      expect(defaultModulesDir({}, true, "darwin")).toBe("/usr/local/share/tycho/modules");
   });

   test("Windows uses LOCALAPPDATA and APPDATA", () => {
      const env = { LOCALAPPDATA: "C:\\Users\\me\\AppData\\Local", APPDATA: "C:\\Users\\me\\AppData\\Roaming" };
      expect(defaultModulesDir(env, false, "win32")).toBe(join(env.LOCALAPPDATA, "tycho", "modules"));
      expect(configDir(env, "win32")).toBe(join(env.APPDATA, "tycho"));
   });

   test("Windows still honours XDG variables and TYCHO_* overrides", () => {
      const env = { LOCALAPPDATA: "L", APPDATA: "A", XDG_DATA_HOME: "X", XDG_CONFIG_HOME: "Y" };
      expect(defaultModulesDir(env, false, "win32")).toBe(join("X", "tycho", "modules"));
      expect(configDir(env, "win32")).toBe(join("Y", "tycho"));
      expect(configDir({ ...env, TYCHO_CONFIG_DIR: "T" }, "win32")).toBe("T");
      expect(createContext({ ...env, TYCHO_MODULES_DIR: "M" }, false, "win32").modulesDir).toBe("M");
   });

   test("Windows has no system mode", () => {
      expect(defaultModulesDir({ LOCALAPPDATA: "L" }, true, "win32")).toBe(join("L", "tycho", "modules"));
   });
});
