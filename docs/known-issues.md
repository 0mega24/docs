# Known issues

- `tests/access.nix` failed once at its first request, which timed out after 60 seconds, and passed in every later run. The
  cause is not known.
- `npm audit` shows faults in packages of the build (Astro and what it needs). None of them is in a built page.
- A gif in `docs/` is not turned into a video. Convert it to `demo.mp4` first ([brand](brand.md)).
