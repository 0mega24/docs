# docs: the look, the builder and the hosting of every docs site. `make` or `make help` lists the targets.
SHELL := bash
.SHELLFLAGS := -euo pipefail -c
.DELETE_ON_ERROR:
.DEFAULT_GOAL := help
.SUFFIXES:
MAKEFLAGS += --warn-undefined-variables --no-builtin-rules --no-print-directory

# Every build and test runs at low CPU and IO priority, so the desktop stays usable while
# worktrees build. LOWPRIO=0 turns it off (benchmarks).
LOWPRIO ?= 1
ifeq ($(LOWPRIO),1)
$(shell renice -n 19 -p $$PPID >/dev/null 2>&1; ionice -c 3 -p $$PPID >/dev/null 2>&1)
endif
# Use the dev shell when not in it already.
ifeq ($(IN_NIX_SHELL),)
DEV ?= nix develop -c
else
DEV ?=
endif

NIX_FILES = git ls-files -z '*.nix'

# `make <verb> <noun>`, for example `make check format`.
NOUNS = format sync update
NOUN := $(firstword $(filter $(NOUNS),$(MAKECMDGOALS)))
.PHONY: $(NOUNS)
$(NOUNS): ; @:

.PHONY: help
help: ## Show the targets
	@awk 'BEGIN {FS = ":.*##"} /^##@/ {printf "\n%s\n", substr($$0, 5)} /^[a-z0-9\/]+:.*##/ {sub("/", " ", $$1); printf "  %-16s %s\n", $$1, $$2}' $(MAKEFILE_LIST)

##@ Build
DIR ?= .
.PHONY: run
run: ## Live preview of a project: DIR=~/projects/x, by default this repo
	nix run . -- preview $(DIR)

##@ Quality
.PHONY: fmt lint quick check/format audit
fmt: ## Format the Nix files
	$(NIX_FILES) | xargs -0r $(DEV) nixfmt

check/format: ## Check the format of the Nix files
	$(NIX_FILES) | xargs -0r $(DEV) nixfmt --check

lint: ## statix, deadnix, shellcheck, actionlint
	$(DEV) statix check .
	$(NIX_FILES) | xargs -0r $(DEV) deadnix --fail
	$(DEV) shellcheck -s bash -e SC2164,SC2011,SC2012,SC2016 host/update.sh tests/update.sh
	$(DEV) actionlint

quick: check/format ## No-build checks: format and typos
	git ls-files -z -- ':!site/package-lock.json' | xargs -0r $(DEV) typos

audit: ## Known faults in the npm packages, and the workflow
	cd site && $(DEV) npm audit --audit-level=high
	$(DEV) zizmor --offline .github

##@ Tests
.PHONY: test/sync test/update
test/sync: ## Tests of site/sync.mjs alone
	cd site && $(DEV) node --test test/*.test.mjs

test/update: ## Tests of host/update.sh alone
	$(DEV) bash tests/update.sh

ifeq ($(NOUN),)
.PHONY: test check
test: ## Every test, real sites and the attack test in VMs
	nix flake check -L

##@ Aggregate
check: quick lint test ## The merge gate, what CI runs
else
.PHONY: test check
test: $(if $(filter sync update,$(NOUN)),test/$(NOUN))
check: $(if $(filter format,$(NOUN)),check/format)
endif
