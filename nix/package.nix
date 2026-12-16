# Fuwa Plan for Linux (Nix), built with fuwa-core as the sibling ../fuwa-core layout expects.
{
  lib,
  pkgs,
  stdenv,
  rustPlatform,
  cargo-tauri,
  fuwa-core,
  fuwaCoreLib,
  fuwa-syncd,
  nodejs,
  importNpmLock,
  pkg-config,
  wrapGAppsHook4,
  glib-networking,
  libsoup_3,
  openssl,
  webkitgtk_4_1,
  libayatana-appindicator,
  gst_all_1,
  rustc,
  runCommand,
}:

let
  repo = lib.cleanSourceWith {
    src = ../.;
    filter =
      path: type:
      let
        p = toString path;
        base = baseNameOf p;
      in
        base != ".git"
        && base != "node_modules"
        && base != "result"
        && base != "target"
        && !lib.hasSuffix ".nix~" p
        && !lib.hasInfix "/app/node_modules" p
        && !lib.hasInfix "/app/build" p
        && !lib.hasInfix "/app/.svelte-kit" p
        && !lib.hasInfix "/app/src-tauri/target" p
        && !lib.hasInfix "/app/src-tauri/gen/android" p;
  };

  # Tarball src so stdenv unpack + sourceRoot = "fuwa-plan/app" works (directory src breaks chmod).
  src = runCommand "fuwa-plan-src.tar.gz" { } ''
    root=$(mktemp -d)
    mkdir -p "$root/fuwa-plan" "$root/fuwa-core"
    cp -ra ${repo}/. "$root/fuwa-plan/"
    cp -ra ${fuwaCoreLib.flakeSource}/. "$root/fuwa-core/"
    tar -C "$root" -czf $out .
  '';

in
rustPlatform.buildRustPackage (finalAttrs: {
  pname = "fuwa-plan";
  version = (lib.importJSON "${repo}/app/package.json").version;

  inherit src;
  sourceRoot = "fuwa-plan/app";

  cargoLock.lockFile = "${repo}/app/src-tauri/Cargo.lock";
  npmDeps = importNpmLock {
    npmRoot = "${repo}/app";
  };

  cargoRoot = "src-tauri";
  buildAndTestSubdir = finalAttrs.cargoRoot;

  nativeBuildInputs = [
    cargo-tauri.hook
    nodejs
    importNpmLock.npmConfigHook
    pkg-config
    wrapGAppsHook4
    rustc
  ];

  buildInputs =
    (lib.subtractLists (with pkgs; [ pkg-config wrapGAppsHook3 ]) (fuwaCoreLib.tauriLinuxDeps pkgs))
    ++ (with gst_all_1; [
      gstreamer
      gst-plugins-base
      gst-plugins-good
      gst-plugins-bad
      gst-libav
    ]);

  # Tauri bundles only `deb` here so the nix hook can install; NixOS users install via this flake, not
  # in-app updates. fuwa-core's sidecar is staged from the core flake (not built in the npm beforeBuild hook).
  tauriBundleType = "deb";

  patchPhase = ''
    runHook prePatch
    substituteInPlace src-tauri/tauri.conf.json \
      --replace '"beforeBuildCommand": "npm run build:syncd && npm run build"' \
                '"beforeBuildCommand": "npm run build"'
    runHook postPatch
  '';

  preBuild = ''
    host=$(rustc -vV | sed -n 's/^host: //p')
    mkdir -p src-tauri/binaries
    install -m755 ${fuwa-syncd}/bin/fuwa-syncd "src-tauri/binaries/fuwa-syncd-$host"
    chmod u+w ../../fuwa-core
    ln -sfn "$(pwd)/node_modules" ../../fuwa-core/node_modules
  '';

  # WebKitGTK's DMA-BUF renderer shows a blank window on many NVIDIA hybrid laptops (Wayland).
  preFixup = ''
    gappsWrapperArgs+=(--set-default WEBKIT_DISABLE_DMABUF_RENDERER 1)
  '';

  postInstall = lib.optionalString stdenv.hostPlatform.isLinux ''
    host=$(rustc -vV | sed -n 's/^host: //p')
    if [ -f "$out/bin/fuwa-plan" ] && [ -f "src-tauri/binaries/fuwa-syncd-$host" ]; then
      install -m755 "src-tauri/binaries/fuwa-syncd-$host" "$out/bin/fuwa-syncd-$host"
    fi
    install -Dm444 src-tauri/icons/128x128.png $out/share/icons/hicolor/128x128/apps/fuwa-plan.png
    install -Dm444 src-tauri/icons/32x32.png $out/share/icons/hicolor/32x32/apps/fuwa-plan.png
    install -Dm444 src-tauri/icons/128x128@2x.png $out/share/icons/hicolor/256x256/apps/fuwa-plan.png
    cat > $out/share/applications/fuwa-plan.desktop <<EOF
[Desktop Entry]
Type=Application
Name=Fuwa Plan
Comment=A soft planner for shifts, gigs, classes and due dates
Exec=fuwa-plan
Icon=fuwa-plan
Terminal=false
Categories=Office;Calendar;
MimeType=text/calendar;x-scheme-handler/webcal;x-scheme-handler/webcals;
StartupWMClass=com.novuchuu.fuwaplan
EOF
    substituteInPlace $out/share/applications/fuwa-plan.desktop \
      --replace-fail "Exec=fuwa-plan" "Exec=$out/bin/fuwa-plan"
    # cargo-tauri deb install also drops Tauri's minimal "Fuwa Plan.desktop"; keep our entry only.
    rm -f "$out/share/applications/Fuwa Plan.desktop"
  '';

  doCheck = false;

  meta = {
    description = "A soft planner for shifts, gigs, classes and due dates";
    homepage = "https://github.com/Novuchuu/fuwa-plan";
    license = lib.licenses.mit;
    mainProgram = "fuwa-plan";
    platforms = lib.platforms.linux;
  };
})