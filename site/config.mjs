// What the builder was asked to build (../lib/build.nix), for sync.mjs and astro.config.mjs:
// a project { kind: 'project', path, repo, branch, commit } or the start page { kind: 'list', path, cards }.
import { readFileSync } from 'node:fs';

export const config = JSON.parse(process.env.DOCS_CONFIG_JSON ?? readFileSync(process.env.DOCS_CONFIG, 'utf8'));
// Astro and the links want "/pumice", and "" at the root.
export const base = config.path.replace(/\/$/, '');
export const github = config.repo && `https://github.com/${config.repo}`;
export const home = 'https://docs.omega24.dev';
export const staging = config.branch === 'staging';
