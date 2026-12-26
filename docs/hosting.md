# Hosting

One server builds and serves every site. This repo has its NixOS module, the rule for the gateway in front of it, and a test
that attacks both.

| Address | Who can read it | Built from |
|---|---|---|
| `/NAME/` | everyone | the default branch of each repo in [sites.json](../sites.json) |
| `/staging/NAME/` | everyone with the link | the `staging` branch, if there is one |
| `/lab/NAME/` | the inside network | the default branch of each repo in the private list |
| `/lab/staging/NAME/` | the inside network | its `staging` branch |

## The server

```nix
{
  imports = [ docs.nixosModules.default ];
  services.omega-docs = {
    enable = true;
    lab = [ "owner/name" ];
    githubTokenFile = "/run/secrets/github-docs-token";
    cloudflare = {
      zone = "...";
      tokenFile = "/run/secrets/cloudflare-purge-token";
    };
  };
}
```

Every two minutes the server compares each repo with what it serves, and builds what changed. It also follows this repo: a
new line in `sites.json` or a change of the theme needs no deploy of the server.

- A new build replaces the old one in one step.
- A build that fails leaves the old copy, and the unit `omega-docs-update` fails. The log says why.
- A project that leaves the list is gone at the next run.

Port 8081 serves the public part, port 8082 the lab part. Open both to the gateway only.

## The lab part

The names of lab projects are only in the private config of the server. This public repo knows only the path `/lab/`.

The gateway decides who is inside, by the address of the connection. It reads no header for that, because a visitor can
write any header. The public port has no path to the lab files: a wrong rule at the gateway shows an empty page.

```nix
services.caddy.virtualHosts."docs.omega24.dev".extraConfig = docs.lib.gateway {
  server = "...";             # the docs server
  inside = [ "..." ];         # networks that may read /lab/
  except = [ "..." ];         # addresses in them that stand for someone else
};
```

`except` needs the home router, because some port forwards arrive with its address, and the edge server, because it passes
on visitors of the internet. The gateway also needs these two settings:

- The PROXY protocol, allowed for the edge server alone.
- `protocols h1 h2`. HTTP/3 would skip the PROXY protocol.

From inside, the name must resolve to the gateway itself, for IPv4 and IPv6. If the answer is Cloudflare, the gateway sees an
address of Cloudflare, and refuses `/lab/` to people inside too. So the DNS server of the inside network answers the name
alone, and VPN devices ask that DNS server.

The start page asks for `/lab/`. Someone inside gets the list, and the page adds it. Someone outside gets a refusal, and the
page stays as it is. So the server decides, and no lab name is in the public page.

> [!WARNING]
> An address says where a visitor is, not who. Every device on the inside network can read the lab part.

## What a page may load

To a browser, a public page and a lab page are the same site. A bad script on a public page could read the lab for a visitor
who is inside. So each site may load only files of its own folder: the server sends that rule with each page.

## How long a file is kept

| File | Browser | Cloudflare |
|---|---|---|
| Below `/_astro/`: styles, scripts, fonts | a year, the name changes with the content | a week |
| Pages, pictures, the search | asks each time if it changed | a week, dropped after a new build |
| Staging | asks each time | never |
| Lab | never | never |

Cloudflare needs one cache rule for the host name: eligible for cache, with the times of the headers.

## The test

`make test` builds a gateway, a server and a visitor. It tries forged headers, forged PROXY lines, addresses that stand for
others and odd spellings of the path. None of them may show a lab file.
