# Fuwa Plan on NixOS

The repository is a flake. It builds Fuwa Plan from source for Linux and has a NixOS module that installs it and
opens the two ports a paired phone uses to sync over Wi-Fi.

The first build compiles the app (several minutes); after that only changes are rebuilt. The flake pulls
**fuwa-core** as its own input (`github:Novuchuu/fuwa-core`); both repos are private unless you already have access.

## Private GitHub flakes

Nix needs credentials for `github:Novuchuu/fuwa-core` and `github:Novuchuu/fuwa-plan`. Either:

- `nix.settings.access-tokens = "github.com=<fine-grained PAT>"` in `/etc/nix/nix.conf` or `~/.config/nix/nix.conf`
  (Contents read on both repos), or
- `git+ssh://git@github.com/Novuchuu/fuwa-plan` / `fuwa-core` inputs if your SSH key works for Nix, or
- `path:/home/you/fuwa-plan` for a local clone (still fetches fuwa-core from GitHub unless you override that input too).

## 1. Get the source

    gh auth login                                   # once, if you haven't
    gh repo clone Novuchuu/fuwa-plan ~/fuwa-plan

## 2a. Just try it

    nix run ~/fuwa-plan

## 2b. Install it with your system (recommended)

In `nix-config/flake.nix`, add the input and the module:

```nix
{
  inputs = {
    nixpkgs.url = "github:nixos/nixpkgs/nixos-unstable";

    fuwa-plan = {
      url = "path:/home/novuchuu/fuwa-plan"; # or github:Novuchuu/fuwa-plan
      inputs.nixpkgs.follows = "nixpkgs";
      inputs.fuwa-core.follows = "fuwa-core"; # optional: pin core with your config
    };

    fuwa-core.url = "github:Novuchuu/fuwa-core";
    fuwa-core.inputs.nixpkgs.follows = "nixpkgs";
  };

  outputs = inputs: {
    nixosConfigurations.dango = inputs.nixpkgs.lib.nixosSystem {
      system = "x86_64-linux";
      modules = [
        ./configuration.nix
        inputs.fuwa-plan.nixosModules.default
        { programs.fuwa-plan.enable = true; }
      ];
    };
  };
}
```

Then rebuild as usual:

    sudo nixos-rebuild switch --flake /etc/nixos#dango

Fuwa Plan then shows up in your launcher (fuzzel) and as the command `fuwa-plan`.

`path:` points at your local clone, so `sudo` never needs your GitHub login. If you'd rather not open the sync
ports, use `{ programs.fuwa-plan = { enable = true; openFirewall = false; }; }`.

## Updating

    cd ~/fuwa-plan && git pull
    cd /etc/nixos && sudo nix flake update fuwa-plan
    sudo nixos-rebuild switch --flake /etc/nixos#dango

## Without the module

`nix profile install ~/fuwa-plan` installs it for your user only. Sync with the phone then needs the ports open
yourself: TCP 47323 and UDP 47324 in `networking.firewall`.

## If the window is blank

The package turns off WebKitGTK's DMA-BUF renderer by default, which fixes the blank window many NVIDIA cards get.
If you still see nothing, try `WEBKIT_DISABLE_COMPOSITING_MODE=1 fuwa-plan`. If it works, add that to the
module's package with an override, or tell whoever maintains this repo.

## What differs from Windows

The tray icon and starting with Windows are Windows-only. Update with the steps above.
