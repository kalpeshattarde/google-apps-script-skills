#!/usr/bin/env bash
# Secret scan with gitleaks, pinned to one release and checked against its SHA-256 before it runs.
# Used by the master repository's workflows and, as tooling/gitleaks.sh, by every client repository's workflows.
#
#   bash deployment/tooling/gitleaks.sh git .     # the whole git history (needs a full clone: fetch-depth 0)
#   bash deployment/tooling/gitleaks.sh dir .     # the files as they are now
#
# Linux x64 only (GitHub's ubuntu runners). On a Windows PC, download gitleaks yourself and run `gitleaks dir .`.
# Exit code 1 = a leak was found (or an error). Findings are redacted in the log.
# To upgrade: change VERSION and SHA256 together, copying the hash from that release's gitleaks_<v>_checksums.txt.
set -euo pipefail
VERSION="8.30.1"
SHA256="551f6fc83ea457d62a0d98237cbad105af8d557003051f41f3e7ca7b3f2470eb" # gitleaks_8.30.1_linux_x64.tar.gz
dir="$(mktemp -d)"
trap 'rm -rf "$dir"' EXIT
curl -sSfL -o "$dir/gitleaks.tar.gz" "https://github.com/gitleaks/gitleaks/releases/download/v${VERSION}/gitleaks_${VERSION}_linux_x64.tar.gz"
echo "${SHA256}  $dir/gitleaks.tar.gz" | sha256sum -c --quiet -
tar -xzf "$dir/gitleaks.tar.gz" -C "$dir" gitleaks
"$dir/gitleaks" "$@" --redact --no-banner
