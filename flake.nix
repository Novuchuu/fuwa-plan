{
  description = "Fuwa Plan: a soft planner for shifts, gigs, classes and due dates";

  inputs.nixpkgs.url = "github:NixOS/nixpkgs/nixos-unstable";

  outputs =
    { self, nixpkgs }:
    let
      systems = [
        "x86_64-linux"
        "aarch64-linux"
      ];
      forAll = f: nixpkgs.lib.genAttrs systems (system: f nixpkgs.legacyPackages.${system});
    in
    {
      # nix build / nix run / nix profile install
      packages = forAll (pkgs: rec {
        fuwa-plan = pkgs.callPackage ./nix/package.nix { };
        default = fuwa-plan;
      });

      apps = forAll (pkgs: {
        default = {
          type = "app";
          program = nixpkgs.lib.getExe self.packages.${pkgs.stdenv.hostPlatform.system}.default;
        };
      });

      # In a NixOS configuration: modules = [ fuwa-plan.nixosModules.default ]; programs.fuwa-plan.enable = true;
      nixosModules.default = ./nix/module.nix;

      overlays.default = final: _prev: { fuwa-plan = final.callPackage ./nix/package.nix { }; };
    };
}
