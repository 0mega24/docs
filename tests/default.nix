{ pkgs, self }:
let
  inherit (pkgs.stdenv.hostPlatform) system;
  project =
    name: src:
    self.lib.build {
      inherit system src;
      config = {
        kind = "project";
        path = "/${name}/";
        repo = "0mega24/${name}";
        branch = "main";
      };
    };
  list =
    path: cards:
    self.lib.build {
      inherit system;
      config = {
        kind = "list";
        inherit path cards;
      };
    };
  # This repo is a project of the site too, and the starter must build as it is.
  docs = project "docs" ./..;
  example = project "example" ../template;
  start = list "/" (
    map (
      site:
      builtins.fromJSON (builtins.unsafeDiscardStringContext (builtins.readFile "${site}/card.json"))
    ) [ example ]
  );
in
{
  inherit docs;

  pages = pkgs.runCommand "pages" { nativeBuildInputs = [ pkgs.jq ]; } ''
    jq -e '.title == "example" and .path == "/example/" and .pages == [{"title": "Install", "slug": "install"}]' ${example}/card.json
    grep -q 'href="/example/install/"' ${example}/index.html
    grep -q 'class="margin"' ${example}/install/index.html
    test -s ${example}/brand/mark.svg
    grep -q 'src="/example/brand/mark.svg"' ${start}/index.html
    grep -q 'href="/example/install/"' ${start}/index.html
    touch $out
  '';

  # A link to a heading that does not exist fails the build.
  broken = pkgs.runCommand "broken-site" { } ''
    grep -q 'invalid' ${pkgs.testers.testBuildFailure (project "broken" ./broken)}/testBuildFailure.log
    touch $out
  '';

  sync = pkgs.runCommand "sync-tests" { nativeBuildInputs = [ pkgs.nodejs ]; } ''
    cp -r ${../site} site
    chmod -R u+w site
    cd site
    node --test test/*.test.mjs
    touch $out
  '';

  update =
    pkgs.runCommand "update-tests"
      {
        nativeBuildInputs = [
          pkgs.jq
          pkgs.gawk
        ];
      }
      ''
        cp -r ${../host} host
        mkdir tests
        cp ${./update.sh} tests/update.sh
        patchShebangs tests
        sed -i 's|#!/usr/bin/env bash|#!${pkgs.runtimeShell}|' tests/update.sh
        bash tests/update.sh
        touch $out
      '';

  access = import ./access.nix {
    inherit
      pkgs
      self
      example
      start
      ;
  };
}
