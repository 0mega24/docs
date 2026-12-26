# Pages

Plain GitHub Markdown. The same file must read well on GitHub and on the site.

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

A long line wraps. Nothing on a page scrolls sideways, apart from a wide table.

## Pictures and videos

- Put them in `docs/`, for example in `docs/media/`.
- Say in the text of a picture what it shows: `![The bar with three open windows](media/bar.png)`.
- A link to a video, alone in its paragraph, becomes a player: `[The search in use](media/search.mp4)`. A picture with the
  same name, `media/search.webp`, is the still picture.
- Record at 24 frames per second or more.

A page can load only files of its own project: a picture from another address does not show.
