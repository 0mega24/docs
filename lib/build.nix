# Builds one site with ../site: a project, or the start page from the cards of the projects.
{ pkgs }:
config: src:
pkgs.buildNpmPackage {
  pname = "docs-site${
    builtins.replaceStrings [ "/" ] [ "-" ] (pkgs.lib.removeSuffix "/" config.path)
  }";
  version = "0";
  src = ../site;
  npmDepsHash = "sha256-DNHQIrlDt63yakQPMSW3I3bo6vc4dNob84A8BlM14TE=";
  env = {
    ASTRO_TELEMETRY_DISABLED = "1";
    DOCS_CONFIG = pkgs.writeText "docs-config.json" (builtins.toJSON config);
    # A path of the store keeps the whole repo: links to its other files are checked too.
    DOCS_SRC = "${src}";
  };
  preBuild = "node sync.mjs";
  installPhase = "cp -r dist $out";
}
