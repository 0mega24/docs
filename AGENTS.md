# docs

docs.omega24.dev: the look, the builder and the hosting of every project's docs. A project repo holds only `docs/site.json`,
`docs/*.md` and `docs/brand/` (fixed file names); all code is here. `docs/` is the manual, for users and for agents, and is
itself a project on the site. Status: new, not hosted yet. What comes next: `docs/plan.md` and `bd ready`.

## Build and test

- `make run` is a live preview of this repo's docs, `make run DIR=~/projects/x` of another project.
- `make test sync` and `make test update` take seconds. `make test` also builds real sites and attacks a real gateway in VMs.
- After a change of `site/package-lock.json`: `nix run nixpkgs#prefetch-npm-deps -- site/package-lock.json`, and put the hash
  in `lib/build.nix`.

## Rules for this repo

- This repo is public. No lab project, host name, address or network range in it, also not in tests, examples and commits.
  The addresses of `tests/access.nix` are made up.
- Lab names reach a visitor only through `/lab/`, which the gateway refuses to outsiders. Never put lab data in a page and
  hide it with a script.
- `site.json` fields, brand file names, `brand.json` settings and the arguments of `host/` are contracts with other repos:
  add, do not rename. `docs/site-json.md` and `docs/brand.md` describe them.
- The server follows `main` of this repo: a merge reaches every site in minutes.
- `site/` names no project.
- `docs/briefs/` is not in git. Why things are as they are: `spec/decisions/`.
