# Pages

Plain GitHub Markdown. The same file must read well on GitHub and on the site.

## What belongs here

The site is for people who use the program: what it does, how to get it, how to use each feature. How the code is built,
tested or laid out is for the repo. Such a file can stay in `docs/`, but no chapter names it.

Show each feature: a clip or a picture, the few lines that give this result, and the names of the settings in it.

## Title and links

- Begin with one `# Title` line.
- Link to a page by its file: `[Install](install.md)`. The build turns that into a link of the site.
- A link to a file that is not on the site goes to GitHub.
- A link to a page, a heading, a file or a picture that does not exist fails the build.

Two or more `##` headings give the page a line of links below its title.

## Notes

```md
> [!NOTE]
> A short note stands in the margin, next to the text above it.
```

> [!NOTE]
> This is one.

`NOTE`, `TIP` and `IMPORTANT` say something useful. `WARNING` and `CAUTION` say what can go wrong: put that in words, the
color alone does not tell. A note with a list or code, or with more than 280 characters, stays in the text.

## Code

Give each block a language. A file name goes in the title:

````md
```lua title="config.lua"
border = 2
```
````

Blocks with a `tab` that follow each other become tabs. A reader who picks Nix once gets Nix everywhere:

````md
```lua tab="Lua"
border = 2
```

```nix tab="Nix"
border = 2;
```
````

A link with the title "show", alone in its paragraph, puts a whole file of the repo on the page. An example then never differs
from the file that people get:

```md
[borders.lua](../examples/borders.lua "show")
```

A color such as `#3a5f80` in code gets a sample. A long line wraps. Nothing on a page scrolls sideways, apart from a wide table.

## Pictures and videos

- Put them in `docs/`, for example in `docs/media/`.
- Say in the text of a picture what it shows: `![The bar with three open windows](media/bar.png)`.
- A link to a video, alone in its paragraph, becomes a player: `[The search in use](media/search.mp4)`. A picture with the
  same name, `media/search.webp`, is the still picture. It plays without sound while it is in view.
- Record at 24 frames per second or more.

A page can load only files of its own project: a picture from another address does not show.

### Many or big clips

A video in `main` stays in the history of the repo forever. Put many clips on a branch named `media` instead, and link to them
there:

```md
[Tiles that swap places](https://github.com/0mega24/example/blob/media/swap-web.mp4)
```

On GitHub the link opens the clip. The site has a copy of the branch and plays it from there.

| File on the branch | What it is |
|---|---|
| `NAME-web.mp4` | The clip, in H.264 |
| `NAME-web.av1.mp4` | The same in AV1, for browsers that play it. Optional |
| `NAME-still.jpg` | The still picture |

A picture works too, with `raw` in place of `blob`: `![A tile](https://github.com/0mega24/example/raw/media/swap-still.jpg)`.

## Demos and the reference

Say below a clip what it shows, as links to the reference:

```md
Shows: [`blur.enabled`](../settings.md#blur), [`node --swap`](../ipc.md#node)
```

On the site this is a list, with the text that the table in the reference has for each name. The row in the reference gets a
link back to the demo. A name matches a row when it is the code in the first cell, or ends with it. Without a row the text comes
from a line `NAME  # what it does` in a code block, or from the section with that name. A name on the page of the demo itself is
not listed.
