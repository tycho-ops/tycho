> 🇬🇧 [English version](README.md)

# Tycho

Tycho déploie et exploite des services auto-hébergés à partir de recettes génériques, sur
Kubernetes ou sur un hôte Podman unique, avec des contrôles de sécurité et de conformité intégrés.
Ce dépôt contient le **cœur** : le seul exécutable, qui installe et exécute les modules Tycho.

## Installation

```bash
curl -fsSL https://qtrn.io/install.sh | bash
```

L'installeur télécharge le cœur pour votre plateforme (Linux ou macOS, amd64 ou arm64) depuis
`git.qtrn.io`, vérifie sa somme SHA-256 et l'installe dans `~/.local/bin` (ou `/usr/local/bin`
en root). Pour ajouter des modules en même temps :

```bash
curl -fsSL https://qtrn.io/install.sh | TYCHO_MODULES="forge security" bash
```

Aucun runtime n'est nécessaire : le cœur embarque le sien (Bun).

### Windows

Un `tycho.exe` natif (amd64, qui tourne aussi sur arm64 par émulation) s'installe depuis
PowerShell, sans WSL ni droits administrateur :

```powershell
irm https://qtrn.io/install.ps1 | iex
```

L'installeur vérifie la somme SHA-256, installe dans `%LOCALAPPDATA%\Programs\tycho` et l'ajoute au
`PATH` de l'utilisateur. Il lit les mêmes variables que `install.sh` (`TYCHO_VERSION`,
`TYCHO_CHANNEL`, `TYCHO_MODULES`, `TYCHO_BASE_URL`, `TYCHO_INSTALL_DIR`), à définir avant, par
exemple `$env:TYCHO_MODULES = "forge"` ; `TYCHO_NO_MODIFY_PATH=1` laisse le `PATH` intact (CI).

### Versions instables (canal next)

Chaque push sur `develop` publie des pré-versions : le cœur dans la release glissante `next`,
les modules sous le dist-tag `next`, numérotés `x.y.(z+1)-next.N`. Pour les utiliser sciemment :

```bash
curl -fsSL https://qtrn.io/install.sh | TYCHO_CHANNEL=next bash
export TYCHO_CHANNEL=next        # modules aussi : tycho module add forge prend la plus récente de latest et next
```

Sur `next`, une pré-version compte comme la version qu'elle prépare dans une plage (`forge@^1.0.0`
peut choisir `1.0.1-next.7`). Retirer `TYCHO_CHANNEL` et réinstaller les modules pour revenir au stable.

## Modules

Chaque fonctionnalité est un module, un paquet npm `@tycho/<module>` que le cœur télécharge depuis
`https://qtrn.io/`, vérifie (intégrité sha512, compatibilité avec la version du cœur) et exécute.

```bash
tycho module add forge            # installer la dernière version
tycho module add forge@~1.0.0     # ou une plage de versions
tycho module list
tycho module remove forge
```

| Module | Commande | Rôle |
| :--- | :--- | :--- |
| [forge](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/forge) | `tycho forge` | Pull requests, issues, miroirs sur Forgejo, GitHub, GitLab, Bitbucket |
| [containers](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/containers) | `tycho containers` | Déploiements Podman sur un seul hôte, à partir des recettes du catalogue |
| [orchestration](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/orchestration) | `tycho orchestration` | Déploiements Kubernetes à partir des recettes du catalogue |
| [knowledge](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/knowledge) | `tycho knowledge` | Curation et synchronisation au format OKF (Open Knowledge Format) |
| [security](https://git.qtrn.io/tycho/modules/src/branch/develop/modules/security) | `tycho security`, `tycho sec` | Audits de sécurité du code et des déploiements |

Les modules sont installés dans `~/.local/share/tycho/modules` (mode utilisateur),
`/usr/local/share/tycho/modules` (en root) ou `%LOCALAPPDATA%\tycho\modules` (Windows), avec un `modules.lock` qui enregistre chaque version
et son intégrité.

## Organisations et cibles

Une cible est un environnement de déploiement (un cluster Kubernetes ou un hôte Podman) décrit par
le `target.yaml` de son propre dépôt (RFC-001 §3). Une organisation regroupe les cibles d'une
instance (un client, une entreprise). Un même `tycho` gère plusieurs organisations et cibles, et
chaque module agit sur la cible sélectionnée ; avec une seule organisation, tout reste dans
`default`.

```bash
tycho context add ~/src/acme/k8s-scaleway-production    # nom et organisation lus dans target.yaml
tycho context add ~/src/acme/k8s-scaleway-staging
tycho context add ~/src/globex/k8s-scaleway-production --org globex
tycho org list
tycho org use acme
tycho context use staging                                # acme/staging
tycho orchestration plan                                 # cible courante
tycho orchestration status --target globex/production    # ou TYCHO_TARGET, TYCHO_ORG, --org
tycho -c globex:production orchestration status          # forme courte, avant la commande
```

Les options courtes se placent **avant** la commande : `-c <org>:<contexte>` (ou `-c <contexte>`
dans l'organisation courante) et `-o <org>`. Après la commande, `-c` et `-o` appartiennent au module
(git les utilise) : seules les options longues `--context` (alias `--target`) et `--org` y sont lues.

Sélection : organisation `--org`, sinon `TYCHO_ORG`, sinon l'organisation courante ; cible
`--target` (`nom` ou `org/nom`), sinon `TYCHO_TARGET`, sinon la cible courante de l'organisation.
Tycho ne devine jamais. `metadata.organization` dans `target.yaml` rattache une cible à son
organisation. Les cibles sont enregistrées dans `~/.config/tycho/targets.json` (`%APPDATA%\tycho\targets.json` sous Windows).

## Bandeau et confirmations

Chaque commande de module affiche d'abord, sur stderr, l'organisation et le contexte sur lesquels
elle agit (`tycho · acme:production (kubernetes)`). Pour le masquer : `-q` avant la commande,
`TYCHO_BANNER=0`, ou durablement `tycho config set banner off`.

Chaque action destructive demande confirmation, en nommant l'organisation et le contexte. Sans
terminal, la réponse est non, sauf si `TYCHO_ASSUME_YES=1` est posé volontairement (CI). Les modules
reçoivent cette confirmation sous la forme `ctx.confirm(action)`.

## Développement de modules

`tycho module link <dossier>` utilise un module depuis une copie de travail locale (un module
construit dont le `package.json` déclare le contrat `tycho`), à la place d'une version publiée.

## Configuration

| Variable | Défaut | Rôle |
| :--- | :--- | :--- |
| `TYCHO_REGISTRY` | `https://qtrn.io/` | Registre npm servant `@tycho/*` (miroir, site isolé) |
| `TYCHO_REGISTRY_TOKEN` | — | Jeton pour un registre privé |
| `TYCHO_CHANNEL` | `stable` | `next` installe les pré-versions construites depuis `develop` (instables) |
| `TYCHO_MODULES_DIR` | voir ci-dessus | Emplacement des modules |
| `TYCHO_CONFIG_DIR` | `~/.config/tycho` (Windows : `%APPDATA%\tycho`) | Emplacement des cibles enregistrées |
| `TYCHO_ORG` | — | Organisation de la commande, à la place de l'organisation courante |
| `TYCHO_TARGET` | — | Cible de la commande (`nom` ou `org/nom`), à la place de la cible courante |
| `NO_COLOR` | — | Désactive les couleurs |

## Conception

Les documents de conception sont dans le [wiki](https://git.qtrn.io/tycho/tycho/wiki) :

- [RFC](https://git.qtrn.io/tycho/tycho/wiki) : stacks, plugins et cibles (RFC-001), Gate (RFC-002), Ledger (RFC-003), risque vulnérabilités (RFC-004)
- [Feuille de route](https://git.qtrn.io/tycho/tycho/wiki/Roadmap-fr.-)

## Développement

```bash
bun install
bun test              # tests unitaires (faux registre, intégrité, sûreté des archives)
bun run typecheck
bun run build:local   # cœur compilé dans bin/tycho
bun run build:release # les cinq plateformes (Linux, macOS, Windows) + SHA256SUMS dans dist/
```

## Licence

GNU Affero General Public License v3.0 uniquement (AGPL-3.0-only). Copyright Quatrain Technologies.
