# docs

The look, the builder and the hosting of [docs.omega24.dev](https://docs.omega24.dev).

A project keeps its text, its logo and two colors in its own repo, in one `docs` folder with fixed file names. This repo does
the rest: layout, checks, search, and the server that builds each site after a push.

- [Add a project](docs/add-a-project.md): three steps, no build files
- [Brand](docs/brand.md): the logo, banner and color files
- [Pages](docs/pages.md): what a page can hold
- [Hosting](docs/hosting.md): the server and the gateway

## Try it on a project

```sh
nix run github:0mega24/docs -- ~/projects/example
```

## Work on it

```sh
make run     # these docs, with a live preview
make check   # everything CI runs
```

| Folder | What it holds |
|---|---|
| `sites.json` | The public projects, in the order of the start page |
| `site/` | The shared Astro Starlight site |
| `lib/` | The builder and the `docs` command |
| `host/` | The server module, the updater and the gateway rule |
| `template/` | The smallest project that works |

## License

[BSD-2-Clause](LICENSE)
