# Brand

Every project uses the same file names, in `docs/brand/`. The site finds them by name, and so can the README. A file that is
missing has a stand-in. A file with a wrong shape or name fails the build.

| File | Shape | Where it shows |
|---|---|---|
| `logo-light.svg`, `logo-dark.svg` | wide, any width | The header of the site, 38 px high |
| `mark.svg` | square | The browser tab at 16 px, the start page at 72 px |
| `banner-light.svg`, `banner-dark.svg` | 3 to 4 times as wide as high, such as 1280 x 320 | The top of the README |
| `preview.png` | 2 to 1, 1280 x 640 | A shared link, and the social preview of the GitHub repo |
| `demo.mp4`, or `.webm`, `.gif`, `.webp`, `.png` | any | Next to the headline of the first page |
| `demo-poster.webp` | as the demo | The still picture before the video plays |
| `brand.json` | | The colors and the font |

> [!TIP]
> `nix run github:0mega24/docs` shows a new logo or color as soon as you save it.

## Rules for the pictures

- Draw text as shapes. A font that is on your computer is not on the reader's.
- Give each SVG a `viewBox`, cut close to the drawing: empty space around a logo makes it look small.
- `logo-light.svg` stands on `#f3f6f9`, `logo-dark.svg` on `#1c242d`.
- `mark.svg` is one file for light and dark. Give it its own background, colors that work on both, or a `prefers-color-scheme`
  rule inside the file.
- Look at the mark at 16 px. If you cannot tell what it is, draw a simpler one.

## The banner in the README

```html
<picture>
  <source media="(prefers-color-scheme: dark)" srcset="docs/brand/banner-dark.svg">
  <img alt="example: one sentence that says what it is" src="docs/brand/banner-light.svg" width="100%">
</picture>
```

## Colors and font

```json
{
  "link": { "light": "#3a5f80", "dark": "#93bbdf" },
  "accent": { "light": "#a9471f", "dark": "#f0a07c" },
  "headings": "Crimson Pro"
}
```

| Setting | What it colors |
|---|---|
| `link` | Links, the main button, and the commands in code |
| `accent` | The current page, the title of a note, the play button, and text in quotes in code |
| `headings` | The font of the headings: `Crimson Pro`, `Geist`, `JetBrains Mono`, `Outfit` or `Departure Mono` |

All three are optional. The background, the text and the gray tones are the same on every site.

A color needs a contrast of 4.5 to 1 with the page, with code blocks, and with the text of its button. The build measures
that and names the color that is too weak. For most colors this means a dark one for light and a pale one for dark.

## Families

Projects that belong together share the font of their logo:

| Family | Font |
|---|---|
| The desktop | Geist |
| Terminal tools | JetBrains Mono |
| Color | Outfit |
| OpenComputers | Departure Mono |
