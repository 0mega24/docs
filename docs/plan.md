# Plan

What is left until every project is on docs.omega24.dev. Each step is one or more work items in the private tracker (`bd ready`
shows what can start). What is done goes to [progress](progress.md).

| Step | Work item | Done when |
|---|---|---|
| 1. This repo is public | docs-8ov.4 | It is on GitHub, locked down, and CI is green on `main` |
| 2. The server uses it | docs-8ov.5 | The start page is live, an outsider gets a refusal for `/lab/` |
| 3. Docs of each project | docs-7u2.*, docs-8ov.6 to .8 | One pull request for each repo, `docs check` passes on it |
| 4. Brands, in the same pull requests | docs-8ov.10, docs-8ov.9 | Each has a logo, colors, a font and a banner from the owner |
| 5. Merge and list | docs-8ov.12 | Each project has its line in `sites.json` and its page is live |
| Later | docs-4vk, docs-uee | A skill that writes the docs of a repo; a demo page for each project |

## Order that matters

- One pull request for each repo holds its docs and its brand. It stays open until the brand is in.
- Step 3 needs no brand and no server: a project without `docs/brand/` gets a stand-in until then.
- Two projects build their own docs today, and the old server reads that build. Merge their pull requests and list them right
  before the switch: the old server then keeps its last copy, and the new one builds them at its first run. Merged earlier,
  their docs stand still. Merged later, they are gone until then.
- A link in a README to `docs.omega24.dev/NAME/` works only after step 5. Such a pull request merges with its line in
  `sites.json` ready.
