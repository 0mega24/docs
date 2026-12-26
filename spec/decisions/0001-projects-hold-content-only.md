# 0001: A project holds text and brand, this repo holds all code

2026-12-26, accepted.

Before, each project had its own site build, and each drifted in look and versions. Now a project repo has `docs/site.json`,
`docs/*.md` and `docs/brand/`, with fixed names. This repo has the layout, the checks, the build and the server.

- A change of the look reaches every site with one merge here. A mistake here does too, so `make check` builds real sites.
- A project cannot change its layout. A need for that is a change here, for all.
- The field and file names are a contract: add, do not rename.
