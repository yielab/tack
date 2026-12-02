class Tack < Formula
  desc "Plan the work AI agents do, keep the plan in your repo, and decide what merges"
  homepage "https://github.com/yielab/tack"
  license "MIT"

  # Homebrew scans the version out of the archive URL. On the aarch64
  # archives that scan is right; on the x86_64 ones it reads "86.64" out of
  # "x86_64", which mislabels the install and fails the test below. So the
  # intel branches name the version explicitly and the arm branches don't —
  # `brew audit` rejects an explicit version wherever the scan already agrees.
  on_macos do
    on_arm do
      url "https://github.com/yielab/tack/releases/download/v0.2.0-beta.1/tack-v0.2.0-beta.1-macos-aarch64.tar.gz"
      sha256 "548e0f8940278ebee6efe2851c2b38d298084cdedc95491a9edeb82e01d53490"
    end
    on_intel do
      url "https://github.com/yielab/tack/releases/download/v0.2.0-beta.1/tack-v0.2.0-beta.1-macos-x86_64.tar.gz"
      sha256 "ec1ac9c65ff7ebc5953119c70bf831d2aad5efc283d9042f5b50bc9108d3c637"
      version "0.2.0-beta.1"
    end
  end

  on_linux do
    on_arm do
      # tack-packaging:linux-aarch64 — sync-packaging.sh maintains this branch.
      url "https://github.com/yielab/tack/releases/download/v0.2.0-beta.1/tack-v0.2.0-beta.1-linux-aarch64.tar.gz"
      sha256 "1a1744d545f476d668fbf4155bfdc83fa405f1c31c4d01924ca33db515b80b80"
    end
    on_intel do
      url "https://github.com/yielab/tack/releases/download/v0.2.0-beta.1/tack-v0.2.0-beta.1-linux-x86_64.tar.gz"
      sha256 "83000e54044b530efe75ab6bc8d4a7ebb4505a1f5fe80776f4a990f8a836d946"
      version "0.2.0-beta.1"
    end
  end

  def install
    bin.install "tack"
    doc.install "README.md", "QUICKSTART.txt", "LICENSE"
  end

  def caveats
    <<~EOS
      tack stores its data (tack.db and a storage/ directory for attachments)
      in the directory you run it from, not under the Homebrew prefix.
      Start it with:
        tack
      then open http://localhost:3210
    EOS
  end

  test do
    assert_match version.to_s, shell_output("#{bin}/tack --version")
  end
end
