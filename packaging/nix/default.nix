# Fetches and repackages the release archive rather than building from
# source — release.yml's profile (lto + opt-level="z") already produces a
# small, statically-linked (musl) binary, and stdenvNoCC avoids pulling in a
# Rust toolchain just to unpack a tarball. Because the Linux binary is a
# static musl build, it needs no interpreter/rpath patching (no
# autoPatchelfHook) to run under Nix's non-FHS store layout, unlike most
# prebuilt Linux binaries.
{ lib, stdenvNoCC, fetchurl }:

# Same binary, two possible sources — keyed on the evaluating system rather
# than split into arch-suffixed attributes, since Nix (unlike a PKGBUILD)
# only ever evaluates for one platform at a time.
let
  isAarch64 = stdenvNoCC.hostPlatform.system == "aarch64-linux";
  platform = if isAarch64 then "aarch64" else "x86_64";
  sha256 = if isAarch64
    then "1a1744d545f476d668fbf4155bfdc83fa405f1c31c4d01924ca33db515b80b80"
    else "83000e54044b530efe75ab6bc8d4a7ebb4505a1f5fe80776f4a990f8a836d946";
in
stdenvNoCC.mkDerivation rec {
  pname = "tack";
  version = "0.2.0-beta.1";

  src = fetchurl {
    url = "https://github.com/yielab/tack/releases/download/v${version}/tack-v${version}-linux-${platform}.tar.gz";
    inherit sha256;
  };

  sourceRoot = "tack-v${version}-linux-${platform}";

  dontConfigure = true;
  dontBuild = true;

  installPhase = ''
    runHook preInstall
    install -Dm755 tack "$out/bin/tack"
    install -Dm644 LICENSE "$out/share/licenses/tack/LICENSE"
    install -Dm644 QUICKSTART.txt "$out/share/doc/tack/QUICKSTART.txt"
    runHook postInstall
  '';

  meta = with lib; {
    description = "Plan the work AI agents do, keep the plan in your repo, and decide what merges";
    homepage = "https://github.com/yielab/tack";
    license = licenses.mit;
    platforms = [ "x86_64-linux" "aarch64-linux" ];
    mainProgram = "tack";
  };
}
