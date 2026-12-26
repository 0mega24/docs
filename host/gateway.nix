# The Caddy rule for the gateway in front of the docs server, as text for `services.caddy.virtualHosts.NAME.extraConfig`.
# It decides by the address of the connection, never by a header: a visitor can write any header. docs/hosting.md says what
# the gateway needs besides this.
{
  # The docs server, without a port.
  server,
  # Networks that may read /lab/.
  inside,
  # Addresses in those networks that stand for someone else: the home router, the edge server.
  except ? [ ],
  ports ? {
    public = 8081;
    lab = 8082;
  },
}:
assert inside != [ ];
''
  @lab path /lab /lab/*
  handle @lab {
    @inside {
      remote_ip ${toString inside}
      ${if except == [ ] then "" else "not remote_ip ${toString except}"}
    }
    handle @inside {
      header Cross-Origin-Resource-Policy same-origin
      header Cross-Origin-Opener-Policy same-origin
      reverse_proxy ${server}:${toString ports.lab}
    }
    respond "forbidden" 403
  }
  handle {
    reverse_proxy ${server}:${toString ports.public}
  }
''
