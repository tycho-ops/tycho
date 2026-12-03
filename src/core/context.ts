/**
 * Execution context of the Tycho core: version, mode (user / system) and directories.
 * @license AGPL-3.0-only
 */

import { homedir } from "os";
import { join } from "path";

/** Version of the Tycho core, compared with the `core` range declared by each module. */
export const CORE_VERSION = "1.0.0";

/** Default npm registry serving the official `@tycho/*` modules (scope routed on the bare domain). */
export const DEFAULT_REGISTRY = "https://qtrn.io/";

/** Scope of the official modules. */
export const MODULE_SCOPE = "@tycho";

/** Release channels: `stable` follows releases, `next` also takes pre-releases built from develop. */
export const CHANNELS = ["stable", "next"] as const;

/** Release channel selected by `TYCHO_CHANNEL`. */
export type Channel = (typeof CHANNELS)[number];

/** Execution mode: `system` when run as root, `user` otherwise. */
export type ExecutionMode = "user" | "system";

/** Paths and settings shared by every core command and handed to modules. */
export interface CoreContext {
   /** Core version. */
   version: string;
   /** Execution mode. */
   mode: ExecutionMode;
   /** Directory holding installed modules (`<dir>/node_modules/@tycho/<module>`). */
   modulesDir: string;
   /** Lock file recording installed modules, versions and integrity. */
   lockFile: string;
   /** Release channel: which module versions `module add` may select. */
   channel: Channel;
   /** Base URL of the npm registry, always ending with a slash. */
   registry: string;
   /** Environment passed to modules. */
   env: Record<string, string>;
}

/**
 * Default directory of the installed modules.
 * Unix: `/usr/local/share/tycho/modules` as root, else `$XDG_DATA_HOME` or `~/.local/share`.
 * Windows: `$XDG_DATA_HOME` when set, else `%LOCALAPPDATA%` (no system mode on Windows).
 * @param env Process environment.
 * @param isRoot Whether the process runs as root.
 * @param platform Operating system.
 * @returns The directory.
 */
export function defaultModulesDir(env: NodeJS.ProcessEnv, isRoot: boolean, platform: NodeJS.Platform): string {
   if (platform === "win32") {
      const base = env.XDG_DATA_HOME || env.LOCALAPPDATA || join(homedir(), "AppData", "Local");
      return join(base, "tycho", "modules");
   }
   if (isRoot) {
      return "/usr/local/share/tycho/modules";
   }
   return join(env.XDG_DATA_HOME || join(homedir(), ".local", "share"), "tycho", "modules");
}

/**
 * Builds the execution context from the process environment.
 * `TYCHO_MODULES_DIR` and `TYCHO_REGISTRY` override the defaults (tests, air-gapped mirrors);
 * `TYCHO_CHANNEL=next` opts into pre-releases.
 * @param env Process environment.
 * @param isRoot Whether the process runs as root.
 * @param platform Operating system (`process.platform`), for the default directories.
 * @returns The core context.
 * @throws Error when `TYCHO_CHANNEL` names an unknown channel.
 */
export function createContext(env: NodeJS.ProcessEnv, isRoot: boolean, platform: NodeJS.Platform = process.platform): CoreContext {
   const mode: ExecutionMode = isRoot ? "system" : "user";
   const modulesDir = env.TYCHO_MODULES_DIR || defaultModulesDir(env, isRoot, platform);
   const channel = (env.TYCHO_CHANNEL || "stable") as Channel;
   if (!CHANNELS.includes(channel)) {
      throw new Error(`TYCHO_CHANNEL must be one of ${CHANNELS.join(", ")} (got "${env.TYCHO_CHANNEL}")`);
   }
   const registryRaw = env.TYCHO_REGISTRY || DEFAULT_REGISTRY;
   const registry = registryRaw.endsWith("/") ? registryRaw : `${registryRaw}/`;
   return {
      version: CORE_VERSION,
      mode,
      modulesDir,
      lockFile: join(modulesDir, "modules.lock"),
      channel,
      registry,
      env: {
         ...(env as Record<string, string>),
         TYCHO_VERSION: CORE_VERSION,
         TYCHO_MODE: mode,
         TYCHO_MODULES_DIR: modulesDir,
         TYCHO_CHANNEL: channel,
      },
   };
}
