# The file docs/site.json

```json
{
  "title": "example",
  "description": "One sentence that says what it is.",
  "headline": "What you can do with it",
  "intro": "Two or three lines: what it does for you, in plain words.",
  "command": "nix run github:0mega24/example",
  "demo": "What the picture or the video of the first page shows",
  "chapters": [
    {
      "title": "Start here",
      "pages": [
        { "page": "install", "about": "Nix, a package or Go" },
        "quick-start"
      ]
    }
  ]
}
```

| Field | Needed | What it is |
|---|---|---|
| `title` | yes | The name of the project |
| `description` | yes | One sentence, for the start page and for search engines |
| `headline` | no | The large text of the first page. Without it: the description |
| `intro` | no | The lines below the headline |
| `command` | no | One command that shows the tool at work, without an install. It gets a copy button |
| `demo` | with a demo | What `brand/demo.mp4` shows, for people who cannot see it |
| `moved` | no | Addresses that pages had before, see [below](#addresses-that-changed) |
| `chapters` | yes | The contents, in order |

## Chapters

A chapter has a `title` and `pages`. The first page of the site shows all chapters. Its button leads to the first page of
the first chapter, so begin with `install`.

An entry of `pages` is one of these:

| Entry | What it adds |
|---|---|
| `"install"` | The page `docs/install.md`, with its own title |
| `{ "page": "install", "title": "...", "about": "..." }` | The same, with a shorter title or a line that says what it is for |
| `{ "page": "reference/", "title": "Commands" }` | The pages of the folder `docs/reference/` that no other entry names, closed until someone opens it |
| `{ "page": "../CHANGELOG.md", "title": "Changes" }` | A Markdown file outside `docs/` |
| `{ "link": "https://...", "title": "..." }` | A link to another site |

A file that no chapter names is not published. Notes for contributors and agents can stay in `docs/`: a link to one goes to
GitHub.

## Addresses that changed

`moved` keeps old links alive. Each entry is an old address and the page it leads to now. A star stands for the name of any
page:

```json
{ "moved": { "docs/*": "*", "setup": "install" } }
```

`/NAME/docs/keys/` then leads to `/NAME/keys/`, at the same heading.

## A text of your own on the first page

`docs/index.md` is special. If it exists, its text comes below the first page.
