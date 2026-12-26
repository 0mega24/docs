# Add a project

A project holds text and brand, nothing else: no Nix, no Astro and no build for its docs.

```text
docs/
  site.json        the name, the first page and the chapters
  install.md       one file for each page
  brand/
    brand.json     two colors and a font
    logo-light.svg, logo-dark.svg
    mark.svg
    banner-light.svg, banner-dark.svg
    preview.png
```

## 1. Add the files

[The starter](../template/docs/) has the smallest set that works. Copy its `docs` folder into your repo, then change
[docs/site.json](site-json.md) and write [pages](pages.md).

The [brand](brand.md) can come later. Without it the site shows the name as text and a book as the mark.

## 2. Look at it

In the folder of your project:

```sh
nix run github:0mega24/docs
```

This opens a live preview. It follows your files as you save them. To run every check that the server runs:

```sh
nix run github:0mega24/docs -- check
```

## 3. Put it on the list

Add one line to [sites.json](../sites.json) in this repo. The order there is the order on the start page.

> [!NOTE]
> A project for the inside network only does not go in this list. Its name belongs in the private config of the server:
> see [hosting](hosting.md#the-lab-part).

About two minutes after that change is on `main`, the project is at `/NAME/` and on the start page. `NAME` is the name of
the repo.

## Drafts

Push a branch named `staging` to your repo, and it appears at `/staging/NAME/`. Everyone with the link can read it, search
engines are told to stay away, and the start page does not list it. Delete the branch, and the copy goes away.
