{
  description = "docs.omega24.dev: the look, the builder and the hosting of every project's docs";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { self, nixpkgs }:
    let
      inherit (nixpkgs) lib;
      eachSystem =
        f: lib.genAttrs [ "x86_64-linux" "aarch64-linux" ] (system: f nixpkgs.legacyPackages.${system});
    in
    {
      # What the server calls (host/update.sh). This flake's own nixpkgs builds, so a site is built with the versions tested here.
      lib = {
        # The public projects, in the order of the start page: "owner/name" on GitHub.
        sites = lib.importJSON ./sites.json;
        # The rule for the gateway: host/gateway.nix has the arguments.
        gateway = import ./host/gateway.nix;
        # config: { kind = "project"; path; repo; branch; } or { kind = "list"; path; cards; }
        build =
          {
            system,
            config,
            src ? ./.,
            # The files of the branch media, for the clips that are too big for main.
            media ? null,
          }:
          import ./lib/build.nix { pkgs = nixpkgs.legacyPackages.${system}; } config src media;
      };

      nixosModules.default = import ./host/module.nix self;

      packages = eachSystem (pkgs: {
        default = import ./lib/docs.nix { inherit pkgs; };
      });

      checks = eachSystem (pkgs: import ./tests { inherit pkgs self; });

      formatter = eachSystem (pkgs: pkgs.nixfmt-tree);

      devShells = eachSystem (pkgs: {
        default = pkgs.mkShellNoCC {
          packages = with pkgs; [
            nodejs
            nixfmt
            statix
            deadnix
            shellcheck
            typos
            actionlint
            zizmor
          ];
        };
      });
    };
}
