> 🇫🇷 [Version française](README.fr.md)

# Tycho

Tycho deploys and operates self-hosted services from generic recipes, on Kubernetes or on a single
Podman host, with security and compliance checks built in. This repository holds the **core**: the
only executable, which installs and runs the Tycho modules.

## Install

```bash
curl -fsSL https://qtrn.io/install.sh | bash
```

The installer downloads the core for your platform (Linux or macOS, amd64 or arm64) from
`git.qtrn.io`, verifies its SHA-256 checksum and installs it into `~/.local/bin` (or
`/usr/local/bin` as root). To add modules at the same time:

```bash
curl -fsSL https://qtrn.io/install.sh | TYCHO_MODULES="forge security" bash
```

No runtime is needed: the core embeds its own (Bun).

### Windows

A native `tycho.exe` (amd64, also runs on arm64 through emulation) is installed from PowerShell,
without WSL nor admin rights:

```powershell
irm https://qtrn.io/install.ps1 | iex
```

The installer verifies the SHA-256 checksum, installs into `%LOCALAPPDATA%\Programs\tycho` and adds
it to the user `PATH`. It reads the same variables as `install.sh` (`TYCHO_VERSION`,
`TYCHO_CHANNEL`, `TYCHO_MODULES`, `TYCHO_BASE_URL`, `TYCHO_INSTALL_DIR`), set beforehand, e.g.
`$env:TYCHO_MODULES = "forge"`; `TYCHO_NO_MODIFY_PATH=1` leaves the `PATH` untouched (CI).

### Unstable versions (next channel)

Every push on `develop` publishes pre-releases: the core as the rolling release `next`, the
modules under the `next` dist-tag, versioned `x.y.(z+1)-next.N`. To run them on purpose:

```bash
curl -fsSL https://qtrn.io/install.sh | TYCHO_CHANNEL=next bash
export TYCHO_CHANNEL=next        # modules too: tycho module add forge takes the newest of latest and next
```

On `next`, a pre-release counts as the release it prepares in a range (`forge@^1.0.0` may select
`1.0.1-next.7`). Unset `TYCHO_CHANNEL` and reinstall the modules to go back to stable.

## Modules

Every feature is a module, an npm package `@tycho/<module>` that the core downloads from
`https://qtrn.io/`, verifies (sha512 integrity, compatibility with the core version) and runs.

```bash
tycho module add forge            # install the latest version
tycho module add forge@~1.0.0     # or a version range
tycho module list
tycho module remove forge
```

| Module | Command | Purpose |
| :--- | :--- | :--- |
| [forge](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/forge) | `tycho forge` | Pull requests, issues, mirrors on Forgejo, GitHub, GitLab, Bitbucket |
| [containers](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/containers) | `tycho containers` | Single-host Podman deployments of catalogue recipes |
| [orchestration](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/orchestration) | `tycho orchestration` | Kubernetes deployments of catalogue recipes |
| [knowledge](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/knowledge) | `tycho knowledge` | Open Knowledge Format (OKF) curation and sync |
| [security](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/security) | `tycho security`, `tycho sec` | Security audits of code and deployments |

Modules are installed in `~/.local/share/tycho/modules` (user mode),
`/usr/local/share/tycho/modules` (as root) or `%LOCALAPPDATA%\tycho\modules` (Windows), with a `modules.lock` recording each version and its
integrity.

## Organisations and targets

A target is a deployment environment (a Kubernetes cluster or a Podman host) described by the
`target.yaml` of its own repository (RFC-001 §3). An organisation groups the targets of one
instance (a customer, a company). One `tycho` manages several organisations and targets, and every
module acts on the selected one; with a single organisation, everything stays in `default`.

```bash
tycho context add ~/src/acme/k8s-scaleway-production    # name and organisation from target.yaml
tycho context add ~/src/acme/k8s-scaleway-staging
tycho context add ~/src/globex/k8s-scaleway-production --org globex
tycho org list
tycho org use acme
tycho context use staging                                # acme/staging
tycho orchestration plan                                 # current target
tycho orchestration status --target globex/production    # or TYCHO_TARGET, TYCHO_ORG, --org
tycho -c globex:production orchestration status          # short form, before the command
```

Short options go **before** the command: `-c <org>:<context>` (or `-c <context>` in the current
organisation) and `-o <org>`. After the command, `-c` and `-o` belong to the module (git uses
them), so only the long options `--context` (alias `--target`) and `--org` are read there.

Selection: organisation `--org`, else `TYCHO_ORG`, else the current one; target `--target`
(`name` or `org/name`), else `TYCHO_TARGET`, else the organisation's current target. Tycho never
guesses. `metadata.organization` in `target.yaml` pins a target to its organisation. Targets are
kept in `~/.config/tycho/targets.json` (`%APPDATA%\tycho\targets.json` on Windows).

## Banner and confirmations

Every module command first prints, on stderr, the organisation and context it acts on
(`tycho · acme:production (kubernetes)`). Hide it with `-q` before the command, `TYCHO_BANNER=0`, or
for good with `tycho config set banner off`.

Every destructive action asks for confirmation, naming the organisation and context. Without a
terminal the answer is no, unless `TYCHO_ASSUME_YES=1` is set on purpose (CI). Modules receive this
confirmation as `ctx.confirm(action)`.

## Module development

`tycho module link <dir>` uses a module from a local working copy (a built module whose
`package.json` declares the `tycho` contract), instead of a published version.

## Configuration

| Variable | Default | Purpose |
| :--- | :--- | :--- |
| `TYCHO_REGISTRY` | `https://qtrn.io/` | npm registry serving `@tycho/*` (mirror, air-gapped site) |
| `TYCHO_REGISTRY_TOKEN` | — | Token for a private registry |
| `TYCHO_CHANNEL` | `stable` | `next` installs pre-releases built from `develop` (unstable) |
| `TYCHO_MODULES_DIR` | see above | Where modules are installed |
| `TYCHO_CONFIG_DIR` | `~/.config/tycho` (Windows: `%APPDATA%\tycho`) | Where targets are registered |
| `TYCHO_ORG` | — | Organisation of the command, instead of the current one |
| `TYCHO_TARGET` | — | Target of the command (`name` or `org/name`), instead of the current one |
| `NO_COLOR` | — | Disables colours |

## Design

The design documents live in the [wiki](https://git.qtrn.io/tycho/tycho/wiki):

- [RFCs](https://git.qtrn.io/tycho/tycho/wiki) (in French for now): stacks, plugins and targets (RFC-001), Gate (RFC-002), Ledger (RFC-003), vulnerability risk (RFC-004)
- [Roadmap](https://git.qtrn.io/tycho/tycho/wiki/Roadmap)

## Development

```bash
bun install
bun test              # unit tests (fake registry, integrity, archive safety)
bun run typecheck
bun run build:local   # compiled core in bin/tycho
bun run build:release # the five platforms (Linux, macOS, Windows) + SHA256SUMS in dist/
```

## Licence

GNU Affero General Public License v3.0 only (AGPL-3.0-only). Copyright Quatrain Technologies.
