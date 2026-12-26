# Design

The site does most of this for you. The rules are here for the parts that are yours, the pictures and the text, and for a
change of the theme.

## In your hands

- One idea for a logo: the part of the name that does what the tool does.
- Words before color. "Careful" and what can happen, not only a red box.
- No thin or small text in a picture. It must read at the width of a phone.
- All gray tones of a picture have the same hue, and a shadow on a color has the hue of that color.
- A gradient eases in and out. It has no hard start.
- Parts that overlap fade together, as one group.
- Motion runs at 24 frames per second or more.

## In the theme

- The first page opens with a cover in the project's link color, the same in light and dark.
- Few lines. Space and alignment show what belongs together.
- Every icon is from the set of the site (Unicons, in Starlight). No letter, character or emoji stands in for one.
- Buttons and links in a row stay on one line.
- A link that leads to a page has an arrow or a ground, and lights up in the project's color. Only a link inside a sentence is
  underlined.
- What the reader looks for stands out: the current page, a match of a search.
- The focus ring stays: 3 px, in the accent color.
- Nothing scrolls sideways. A wide table does so in its own box.
- No text under 14 px.
- Zeros in code have a slash.
- Full height uses `svh`, so that the bars of a phone do not cover it.
- The opening mark of a quote hangs in the edge.
- Each page has a title, a description and a preview picture for a shared link.

## Where to change it

| File | What it holds |
|---|---|
| [site/palette.mjs](../site/palette.mjs) | The shared colors |
| [site/src/styles/theme.css](../site/src/styles/theme.css) | Every style. It names no color value |
| [site/src/components/](../site/src/components/) | The header, the first page, the start page |

A change reaches every site at the next build, a few minutes after it is on `main`.
