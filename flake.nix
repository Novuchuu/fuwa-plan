{
  description = "Fuwa Plan: a soft planner for shifts, gigs, classes and due dates";

  inputs = {
    nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";
    fuwa-core.url = "github:Novuchuu/fuwa-core";
    fuwa-core.inputs.nixpkgs.follows = "nixpkgs";
  };

  outputs =
    {
      self,
      nixpkgs,
      fuwa-core,
      ...
    }:
    let
      systems = [ "x86_64-linux" ];
      forAll =
        f:
        nixpkgs.lib.genAttrs systems (
          system: f system (import nixpkgs { inherit system; })
        );
    in
    {
      packages = forAll (
        system: pkgs:
        let
          fuwa-plan = pkgs.callPackage ./nix/package.nix {
            inherit fuwa-core;
            fuwaCoreLib = fuwa-core.lib.${system};
            fuwa-syncd = fuwa-core.packages.${system}.fuwa-syncd;
          };
        in
        {
          inherit fuwa-plan;
          default = fuwa-plan;
        }
      );

      apps = forAll (system: _pkgs: {
        default = {
          type = "app";
          program = "${self.packages.${system}.default}/bin/fuwa-plan";
        };
      });

      checks = forAll (system: _pkgs: {
        fuwa-plan = self.packages.${system}.fuwa-plan;
      });

      devShells = forAll (system: pkgs: {
        default = pkgs.mkShell {
          packages =
            with pkgs;
            [
              rustc
              cargo
              rustfmt
              clippy
              nodejs_22
              pkg-config
            ]
            ++ fuwa-core.lib.${system}.tauriLinuxDeps pkgs;

          shellHook = ''
            root="$(git rev-parse --show-toplevel 2>/dev/null || pwd)"
            if [ ! -d "$root/../fuwa-core" ]; then
              echo "Clone fuwa-core beside this repo (../fuwa-core) for local cargo/npm path deps."
            fi
            echo "Fuwa Plan dev shell (Rust, Node, Tauri Linux deps from fuwa-core)"
          '';
        };
      });

      nixosModules.default = ./nix/module.nix;

      homeManagerModules.default = {
        config,
        lib,
        pkgs,
        ...
      }:
      let
        cfg = config.programs.fuwa-plan;
      in
      {
        options.programs.fuwa-plan = {
          enable = lib.mkEnableOption "Fuwa Plan, a soft planner";
          package = lib.mkOption {
            type = lib.types.package;
            default = pkgs.fuwa-plan;
            description = "The Fuwa Plan package to install.";
          };
        };

        config = lib.mkIf cfg.enable {
          home.packages = [ cfg.package ];
        };
      };

      overlays.default = (
        final: _prev:
        {
          fuwa-plan = self.packages.${final.stdenv.hostPlatform.system}.fuwa-plan;
        }
      );
    };
}