#!/bin/usr/env bash
set -euo pipefail

setupChangeOwnership() {
  sudo chown -Rv $(whoami):$(whoami) $HOME
}

installHomebrew() {
  curl -fsSL https://raw.githubusercontent.com/Homebrew/install/HEAD/install.sh | /bin/bash -s -- --path /home/node/.linuxbrew

  echo >> /home/node/.bashrc
  echo 'eval "$(/home/node/.linuxbrew/bin/brew shellenv bash)"' >> /home/node/.bashrc
  eval "$(/home/node/.linuxbrew/bin/brew shellenv bash)"
}

installHomebrewOpencodeV2() {
  brew install --yes anomalyco/tap/opencode-v2
}

installHomebrewFffMcp() {
  brew install dmtrKovalenko/fff/fff-mcp
  brew upgrade fff-mcp   # after new stable releases
}

installHomebrewCorepack() {
  brew install --yes corepack
}

echo "--- SETUP Change Ownership START ---"
setupChangeOwnership
echo "--- SETUP Change Ownership END ---"

echo "--- INSTALL Homebrew START ---"
installHomebrew
echo "--- INSTALL Homebrew END ---"

echo "--- INSTALL Homebrew Opencode V2 START ---"
installHomebrewOpencodeV2
echo "--- INSTALL Homebrew Opencode V2 END ---"

echo "--- INSTALL Homebrew FFF MCP START ---"
installHomebrewFffMcp
echo "--- INSTALL Homebrew FFF MCP END ---"

#echo "--- INSTALL Homebrew Corepack START ---"
#installHomebrewCorepack
#echo "--- INSTALL Homebrew Corepack END ---"
