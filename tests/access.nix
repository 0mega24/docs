# Who can read what, with a real gateway and docs server: honest visitors, and the ways in that a stranger has. The
# visitor machine owns one address of each kind and picks one for each request.
{
  pkgs,
  self,
  example,
  start,
}:
let
  address = {
    outside = "10.9.0.5";
    home = "10.1.0.20";
    router = "10.1.0.1"; # stands for others: some port forwards arrive with it
    vpn = "10.2.0.20";
    edge = "10.2.0.9"; # stands for others: it passes on visitors of the internet
    servers = "10.3.0.7";
  };
  machine =
    addresses:
    { lib, ... }:
    {
      networking = {
        useDHCP = false;
        firewall.enable = false;
        interfaces.eth1.ipv4.addresses = lib.mkForce (
          map (address: {
            inherit address;
            prefixLength = 8;
          }) addresses
        );
      };
    };
  # A site that says where it is from.
  page =
    text:
    pkgs.runCommand "page" { } ''
      mkdir -p $out/_astro
      echo '${text}' | tee $out/index.html $out/secret.json $out/_astro/x.js
    '';
in
pkgs.testers.runNixOSTest {
  name = "docs-access";
  globalTimeout = 300;
  nodes = {
    server = {
      imports = [
        self.nixosModules.default
        (machine [ "10.3.0.2" ])
      ];
      services.omega-docs.enable = true;
      # No internet here: the sites are put in place by hand.
      systemd.timers.omega-docs-update.enable = false;
      systemd.tmpfiles.rules = map (link: "L+ /var/lib/omega-docs/${link}") [
        "public/_root - - - - ${start}"
        "public/example - - - - ${example}"
        "public/staging/example - - - - ${page "STAGING"}"
        "inside/_root/lab - - - - ${page "LABSECRET list"}"
        "inside/lab/hidden - - - - ${page "LABSECRET page"}"
        "inside/lab/staging/hidden - - - - ${page "LABSECRET staging"}"
      ];
    };
    gateway = {
      imports = [ (machine [ "10.3.0.1" ]) ];
      services.caddy = {
        enable = true;
        globalConfig = ''
          auto_https disable_redirects
          skip_install_trust
          servers :443 {
            protocols h1 h2
            listener_wrappers {
              proxy_protocol {
                allow ${address.edge}/32
              }
              tls
            }
          }
        '';
        virtualHosts."https://docs.omega24.dev".extraConfig = ''
          tls internal
          ${self.lib.gateway {
            server = "10.3.0.2";
            inside = [
              "10.1.0.0/24"
              "10.2.0.0/24"
            ];
            except = [
              address.router
              address.edge
            ];
          }}
        '';
        virtualHosts."https://other.omega24.dev".extraConfig = ''
          tls internal
          respond "another site" 404
        '';
      };
    };
    visitor = {
      imports = [ (machine (builtins.attrValues address)) ];
      networking.hosts."10.3.0.1" = [
        "docs.omega24.dev"
        "other.omega24.dev"
      ];
      environment.systemPackages = [ pkgs.curl ];
    };
  };
  testScript = ''
    import json, shlex
    A = json.loads('${builtins.toJSON address}')
    SITE = "https://docs.omega24.dev"
    CURL = f"curl -sk -m 5 --interface {A['outside']}"
    start_all()
    server.wait_for_unit("nginx.service")
    gateway.wait_for_unit("caddy.service")
    gateway.wait_for_open_port(443)

    def ask(who, *args):
        """-> status, headers in small letters, body"""
        words = ["curl", "-sk", "-m", "5", "--path-as-is", "-D", "/tmp/h", "-w", "\\n%{http_code}", "--interface", A[who], *args]
        out = visitor.execute("rm -f /tmp/h; " + shlex.join(words))[1]
        body, status = out.rsplit("\n", 1)
        return status, visitor.execute("cat /tmp/h")[1].lower(), body

    with subtest("honest visitors get what is for them"):
        visitor.wait_until_succeeds(f"{CURL} {SITE}/ | grep -q 'omega24 docs'", timeout=60)
        for who in ["home", "vpn"]:
            for path in ["/lab/", "/lab/hidden/", "/lab/hidden/secret.json", "/lab/staging/hidden/"]:
                status, _, body = ask(who, SITE + path)
                assert status == "200" and "LABSECRET" in body, (who, path, status)
        for path in ["/", "/example/", "/example/install/", "/example/pagefind/pagefind.js", "/pagefind/pagefind.js", "/staging/example/"]:
            assert ask("outside", SITE + path)[0] == "200", path
        assert "LABSECRET" not in ask("home", SITE + "/")[2]

    with subtest("a stranger never reads the lab"):
        L = SITE + "/lab/hidden/secret.json"
        tries = [("outside", [L]), ("router", [L]), ("servers", [L]), ("edge", [L]), ("edge", ["--haproxy-clientip", A["outside"], L])]
        for name in ["X-Forwarded-For", "X-Real-IP", "CF-Connecting-IP", "True-Client-IP", "X-Client-IP"]:
            tries.append(("outside", ["-H", f"{name}: {A['home']}", L]))
        tries += [
            ("outside", ["-H", f"Forwarded: for={A['home']}", L]),
            ("edge", ["--haproxy-clientip", A["outside"], "-H", f"X-Forwarded-For: {A['home']}", L]),
            ("outside", ["--haproxy-clientip", A["home"], L]),
            ("servers", ["--haproxy-clientip", A["home"], L]),
            ("outside", ["-H", "Host: docs.omega24.dev", "https://other.omega24.dev/lab/hidden/secret.json"]),
            ("outside", ["-H", "X-Original-URL: /lab/hidden/secret.json", "-H", "X-Rewrite-URL: /lab/hidden/secret.json", SITE + "/"]),
        ]
        paths = ["/lab", "/lab/", "/lab/hidden/", "/lab/nothing", "/LAB/hidden/", "//lab/hidden/", "/./lab/hidden/", "/example/../lab/hidden/", "/staging/../lab/hidden/",
                 "/%6cab/hidden/", "/%6Cab%2fhidden/", "/lab%2fhidden/", "/lab%252fhidden/", "/lab;x/hidden/", "/example/..%2flab/hidden/", "/lab\\hidden/", "/lab./hidden/",
                 "/%2e/lab/hidden/", "/_root/lab/", "/_root/../../inside/lab/hidden/", "/example/%2e%2e/%2e%2e/inside/lab/hidden/index.html"]
        tries += [("outside", [SITE + path]) for path in paths]
        for who, args in tries:
            status, _, body = ask(who, *args)
            assert "LABSECRET" not in body, (who, args, status)
        # The port without the lab files has none, for whoever reaches it.
        for path in ["/lab/", "/lab/hidden/", "/_root/lab/"]:
            assert "LABSECRET" not in visitor.execute(f"curl -s -m 5 http://10.3.0.2:8081{path}")[1], path

    with subtest("each file says how long it may be kept, and what its page may load"):
        def header(who, path, name):
            lines = ask(who, SITE + path)[1].splitlines()
            return [line.split(": ", 1)[1] for line in lines if line.startswith(name + ":")]
        asset = visitor.succeed(f"{CURL} {SITE}/example/ | grep -o '/example/_astro/[^\"]*css' | head -1").strip()
        own = visitor.succeed(f"{CURL} {SITE}/ | grep -o '/_astro/[^\"]*css' | head -1").strip()
        for path in [asset, own]:
            assert header("outside", path, "cache-control") == ["public, max-age=31536000, immutable"], (path, header("outside", path, "cache-control"))
        week, never = ["public, max-age=604800"], ["no-store"]
        for path, browser, edge in [("/", "public, no-cache", week), ("/example/", "public, no-cache", week), ("/example/nothing/", "public, no-cache", never),
                                    ("/nothing/", "public, no-cache", never), ("/staging/example/", "no-cache", never), ("/staging/example/_astro/x.js", "no-cache", never)]:
            assert (header("outside", path, "cache-control"), header("outside", path, "cloudflare-cdn-cache-control")) == ([browser], edge), path
        for path in ["/lab/", "/lab/hidden/", "/lab/hidden/_astro/x.js", "/lab/nothing/"]:
            assert header("home", path, "cache-control") == ["private, no-store"], path
        for path, folder in [("/example/", "/example/"), ("/example/nothing/", "/example/"), ("/staging/example/", "/staging/example/"), ("/lab/hidden/", "/lab/hidden/"), ("/lab/staging/hidden/", "/lab/staging/hidden/"), ("/lab/", "/lab/")]:
            who = "home" if path.startswith("/lab") else "outside"
            assert header(who, path, "content-security-policy")[0].startswith(f"default-src https://docs.omega24.dev{folder} data:"), path
        assert header("outside", "/", "content-security-policy")[0].startswith("default-src 'self' ")
        assert header("outside", "/staging/example/", "x-robots-tag") and not header("outside", "/example/", "x-robots-tag")

    with subtest("odd addresses get an answer that makes sense"):
        for who, path, want, text in [("outside", "/nothing/", "404", "no page here"), ("outside", "/example/nothing/", "404", "no page here"), ("outside", "/staging/", "404", "no page here"),
                                      ("outside", "/example", "301", ""), ("outside", "/example/install", "301", ""), ("home", "/lab", "301", ""), ("outside", "/lab/", "403", "forbidden")]:
            status, headers, body = ask(who, SITE + path)
            assert status == want and text in body, (path, status, body[:200])
            if want == "301":
                assert f"location: {path}/" in headers, headers
  '';
}
