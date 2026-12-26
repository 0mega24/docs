# The docs server: builds every site of the list after a push and serves it on two ports. The public port has no path to
# the lab files, so a wrong rule at the gateway shows an empty page there, not the lab. docs/hosting.md is the manual.
self:
{
  config,
  lib,
  pkgs,
  ...
}:
let
  cfg = config.services.omega-docs;
  update = pkgs.writeShellApplication {
    name = "docs-update";
    runtimeInputs = [
      config.nix.package
      pkgs.git
      pkgs.jq
      pkgs.curl
      pkgs.gawk
    ];
    text = builtins.readFile ./update.sh;
  };
  # What a page may load: files of its own folder. Else a bad script on a public or staging page could read /lab/ from the
  # browser of someone inside. The start page is ours and may read the lab list.
  policy =
    from:
    "default-src ${from} data: blob: 'unsafe-inline' 'wasm-unsafe-eval'; frame-src 'none'; frame-ancestors 'none'; object-src 'none'; base-uri 'none'; form-action 'none'";
  serve = port: folder: {
    listen = [
      {
        addr = cfg.address;
        inherit port;
      }
    ];
    root = "${cfg.stateDir}/${folder}";
    extraConfig = ''
      absolute_redirect off;
      server_tokens off;
      add_header Cache-Control $docs_browser always;
      add_header Cloudflare-CDN-Cache-Control $docs_edge always;
      add_header Content-Security-Policy $docs_policy always;
      add_header X-Robots-Tag $docs_robots always;
      add_header X-Content-Type-Options nosniff always;
      add_header Referrer-Policy strict-origin-when-cross-origin always;
      error_page 404 @missing;
    '';
    locations = {
      "/".tryFiles = "$uri $uri/ /_root$uri =404";
      # Folders of links: they have no page of their own.
      "= /".tryFiles = "/_root/index.html =404";
      "= /lab".return = "301 /lab/";
      "= /lab/".tryFiles = "/_root/lab/index.html =404";
      "= /lab/staging/".return = "404";
      "= /staging/".return = "404";
      # The "not found" page of the project, or the one of the start page.
      "@missing".tryFiles = "\${docs_folder}404.html /_root/404.html /_root/lab/404.html =404";
    };
  };
in
{
  options.services.omega-docs = {
    enable = lib.mkEnableOption "the docs server of docs.omega24.dev";
    host = lib.mkOption {
      type = lib.types.str;
      default = "docs.omega24.dev";
      description = "The name that visitors use.";
    };
    lab = lib.mkOption {
      type = lib.types.listOf lib.types.str;
      default = [ ];
      example = [ "owner/name" ];
      description = "The projects below /lab/, in the order of the lab list. Keep this list in a private repo.";
    };
    address = lib.mkOption {
      type = lib.types.str;
      default = "0.0.0.0";
      description = "The address to listen on. Open both ports to the gateway only.";
    };
    ports = {
      public = lib.mkOption {
        type = lib.types.port;
        default = 8081;
        description = "Everything that is not below /lab/.";
      };
      lab = lib.mkOption {
        type = lib.types.port;
        default = 8082;
        description = "Everything below /lab/. The gateway sends only visitors from inside here.";
      };
    };
    stateDir = lib.mkOption {
      type = lib.types.path;
      default = "/var/lib/omega-docs";
      readOnly = true;
      description = "The links to the built sites.";
    };
    githubTokenFile = lib.mkOption {
      type = lib.types.nullOr lib.types.str;
      default = null;
      description = "A token that may read the private repos of `lab`.";
    };
    cloudflare = {
      zone = lib.mkOption {
        type = lib.types.str;
        default = "";
        description = "The zone ID, to drop the copies of a site after a new build.";
      };
      tokenFile = lib.mkOption {
        type = lib.types.nullOr lib.types.str;
        default = null;
        description = "A token that may clear the cache of the zone, and nothing else.";
      };
    };
  };

  config = lib.mkIf cfg.enable {
    assertions = [
      {
        assertion = (cfg.cloudflare.zone == "") == (cfg.cloudflare.tokenFile == null);
        message = "services.omega-docs.cloudflare: set both zone and tokenFile, or none";
      }
    ];
    nix.settings.experimental-features = [
      "nix-command"
      "flakes"
    ];

    users.users.omega-docs = {
      isSystemUser = true;
      group = "omega-docs";
    };
    users.groups.omega-docs = { };

    systemd.services.omega-docs-update = {
      description = "Build the docs sites that changed";
      after = [ "network-online.target" ];
      wants = [ "network-online.target" ];
      environment = {
        HOME = cfg.stateDir; # nix keeps its fetch cache there
        DOCS_STATE = cfg.stateDir;
        DOCS_LAB = builtins.toJSON cfg.lab;
        DOCS_SYSTEM = pkgs.stdenv.hostPlatform.system;
        DOCS_HOST = cfg.host;
        DOCS_ZONE = cfg.cloudflare.zone;
      };
      serviceConfig = {
        Type = "oneshot";
        User = "omega-docs";
        StateDirectory = "omega-docs";
        StateDirectoryMode = "0755";
        ExecStart = lib.getExe update;
        LoadCredential =
          lib.optional (cfg.githubTokenFile != null) "github-token:${cfg.githubTokenFile}"
          ++ lib.optional (cfg.cloudflare.tokenFile != null) "cloudflare-token:${cfg.cloudflare.tokenFile}";
        NoNewPrivileges = true;
        ProtectSystem = "strict";
        ProtectHome = true;
        PrivateTmp = true;
        Nice = 10;
      };
    };
    systemd.timers.omega-docs-update = {
      wantedBy = [ "timers.target" ];
      timerConfig = {
        OnBootSec = "1min";
        OnUnitInactiveSec = "2min";
      };
    };

    services.nginx = {
      enable = true;
      recommendedGzipSettings = true;
      # The folder of the site that a file belongs to, and from it what a browser may load and how long it keeps the file.
      # $uri starts with /_root when the start page or the lab list answers. A file of /_astro/ has a code of its content
      # in its name, so it never changes.
      commonHttpConfig = ''
        map $uri $docs_folder {
          default /;
          "~^(/_root)?(?<docs_f>/lab/staging/[a-z0-9][a-z0-9.-]*/)" $docs_f;
          "~^(/_root)?/lab/(_astro|pagefind|brand|index\.html|404\.html|$)" /lab/;
          "~^(?<docs_f>/lab/[a-z0-9][a-z0-9.-]*/)" $docs_f;
          "~^(?<docs_f>/staging/[a-z0-9][a-z0-9.-]*/)" $docs_f;
          "~^/(pagefind|brand|staging)/" /;
          "~^(?<docs_f>/[a-z0-9][a-z0-9.-]*/)" $docs_f;
        }
        map $docs_folder $docs_policy {
          / "${policy "'self'"}";
          default "${policy "https://${cfg.host}$docs_folder"}";
        }
        map $uri $docs_browser {
          default "public, no-cache";
          "~^(/_root)?/lab(/|$)" "private, no-store";
          "~^/staging/" "no-cache";
          "~^(/[a-z0-9_][a-z0-9.-]*)?/_astro/" "public, max-age=31536000, immutable";
        }
        # Cloudflare keeps a page for a week; docs-update drops it after a new build. Not an error page.
        map $status:$uri $docs_edge {
          default "no-store";
          "~^(200|206|304):(/_root)?/(lab|staging)(/|$)" "no-store";
          "~^(200|206|304):" "public, max-age=604800";
        }
        map $uri $docs_robots {
          default "";
          "~^(/_root)?/(lab|staging)(/|$)" "noindex, nofollow";
        }
      '';
      virtualHosts = {
        omega-docs-public = serve cfg.ports.public "public";
        omega-docs-lab = serve cfg.ports.lab "inside";
      };
    };
  };

  _file = "${self}/host/module.nix";
}
