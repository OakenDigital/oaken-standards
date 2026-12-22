#!/usr/bin/env bash
# Prepare a cloud agent VM (or a laptop) to work on this repo.
# Run by .cursor/environment.json; point other agent products at the same command:
#   bash scripts/oaken/agent-setup.sh
#
# Safe to re-run. Only the dependency install can fail the script; every other
# step warns and continues. It never prints secret values, never starts dev
# servers, and never contacts the Oaken package registry.
# See docs/oaken/cloud-agents.md.
set -euo pipefail

ROOT="$(cd "$(dirname "${BASH_SOURCE[0]}")/../.." && pwd)"
cd "$ROOT"

CLI_TOOLS=("supabase" "gh" )
SERVICES=("docker" "supabase" )
REQUIRED_ENV=("NEXT_PUBLIC_SUPABASE_URL" "NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY" "SUPABASE_SECRET_KEY" "NEXT_PUBLIC_SITE_URL" )
NODE_MAJOR="22"

OS="$(uname -s | tr '[:upper:]' '[:lower:]')"
WARNINGS=0

log() { printf '==> %s\n' "$*"; }
warn() { printf 'WARN: %s\n' "$*" >&2; WARNINGS=$((WARNINGS + 1)); }

contains() {
  local needle="$1"
  shift
  local item
  for item in "$@"; do
    [[ "$item" == "$needle" ]] && return 0
  done
  return 1
}

can_sudo() {
  [[ "$(id -u)" -eq 0 ]] || { command -v sudo >/dev/null 2>&1 && sudo -n true 2>/dev/null; }
}

as_root() {
  if [[ "$(id -u)" -eq 0 ]]; then "$@"; else sudo -n "$@"; fi
}

# --- Node and package manager -------------------------------------------------

if command -v node >/dev/null 2>&1; then
  current_major="$(node -p 'process.versions.node.split(".")[0]' 2>/dev/null || echo "?")"
  if [[ "$current_major" != "$NODE_MAJOR" ]]; then
    warn "Node ${current_major} found; this project expects Node ${NODE_MAJOR}."
  fi
else
  warn "node is not installed."
fi

if command -v corepack >/dev/null 2>&1; then
  if ! corepack enable 2>/dev/null; then
    if can_sudo && as_root corepack enable 2>/dev/null; then
      :
    else
      warn "corepack enable failed; using whatever package manager is on PATH."
    fi
  fi
else
  warn "corepack not found; skipping."
fi

# --- Dependencies (the only fatal step) ---------------------------------------

log "Installing dependencies: pnpm install --frozen-lockfile"
pnpm install --frozen-lockfile

# --- Command-line tools -------------------------------------------------------

bin_dir() {
  if [[ -w /usr/local/bin ]] || can_sudo; then
    echo /usr/local/bin
  else
    mkdir -p "$HOME/.local/bin"
    echo "$HOME/.local/bin"
  fi
}

install_into() {
  local src="$1" dir="$2"
  if [[ -w "$dir" ]]; then
    install -m 0755 "$src" "$dir/"
  else
    as_root install -m 0755 "$src" "$dir/"
  fi
}

install_supabase() {
  local arch
  case "$(uname -m)" in
    x86_64|amd64) arch=amd64 ;;
    arm64|aarch64) arch=arm64 ;;
    *) warn "No supabase CLI build for $(uname -m)."; return 1 ;;
  esac
  if [[ "$OS" != "linux" && "$OS" != "darwin" ]]; then
    warn "No supabase CLI build for ${OS}."
    return 1
  fi
  local url="https://github.com/supabase/cli/releases/latest/download/supabase_${OS}_${arch}.tar.gz"
  local tmp dir
  tmp="$(mktemp -d)"
  dir="$(bin_dir)"
  log "Downloading supabase CLI into ${dir}"
  if ! curl -fsSL "$url" -o "$tmp/supabase.tar.gz"; then
    rm -rf "$tmp"
    warn "Could not download ${url}."
    return 1
  fi
  if ! tar -xzf "$tmp/supabase.tar.gz" -C "$tmp" supabase || ! install_into "$tmp/supabase" "$dir"; then
    rm -rf "$tmp"
    warn "Could not install the supabase CLI into ${dir}."
    return 1
  fi
  rm -rf "$tmp"
  case ":$PATH:" in
    *":$dir:"*) ;;
    *) export PATH="$dir:$PATH"; warn "${dir} is not on PATH. Add it to use supabase in new shells." ;;
  esac
}

install_gh() {
  if command -v apt-get >/dev/null 2>&1 && can_sudo; then
    log "Installing gh with apt-get"
    if as_root apt-get update -qq && as_root apt-get install -y -qq gh; then
      return 0
    fi
  fi
  warn "gh is not installed and could not be installed automatically. See https://cli.github.com."
  return 1
}

install_vercel() {
  log "Installing vercel with pnpm add -g"
  if ! pnpm add -g vercel; then
    warn "pnpm add -g vercel failed (run 'pnpm setup' if pnpm has no global bin directory)."
    return 1
  fi
}

for tool in ${CLI_TOOLS[@]+"${CLI_TOOLS[@]}"}; do
  if command -v "$tool" >/dev/null 2>&1; then
    log "${tool} already installed"
    continue
  fi
  case "$tool" in
    supabase) install_supabase || true ;;
    gh) install_gh || true ;;
    vercel) install_vercel || true ;;
    *)
      if command -v brew >/dev/null 2>&1; then
        log "Installing ${tool} with Homebrew"
        HOMEBREW_NO_AUTO_UPDATE=1 brew install "$tool" || warn "brew install ${tool} failed."
      else
        warn "Don't know how to install ${tool}; skipping."
      fi
      ;;
  esac
done

# --- Services -----------------------------------------------------------------

start_docker() {
  if docker info >/dev/null 2>&1; then
    log "Docker is running"
    return 0
  fi
  if [[ "$OS" == "darwin" ]]; then
    warn "Docker is not running. Start Docker Desktop."
    return 1
  fi
  if ! command -v dockerd >/dev/null 2>&1; then
    warn "dockerd is not installed; cannot start Docker."
    return 1
  fi
  if ! can_sudo; then
    warn "Docker is not running and sudo needs a password; start dockerd by hand."
    return 1
  fi
  # VMs often have no systemd, so start the daemon directly.
  if ! pgrep -x dockerd >/dev/null 2>&1; then
    log "Starting dockerd (log: /tmp/dockerd.log)"
    as_root sh -c 'nohup dockerd > /tmp/dockerd.log 2>&1 &'
  fi
  local i
  for i in $(seq 1 30); do
    [[ -S /var/run/docker.sock ]] && break
    sleep 1
  done
  if [[ -S /var/run/docker.sock ]] && ! docker info >/dev/null 2>&1; then
    # Socket exists but is root-only.
    as_root chmod 666 /var/run/docker.sock || true
  fi
  for i in $(seq 1 10); do
    docker info >/dev/null 2>&1 && { log "Docker is running"; return 0; }
    sleep 1
  done
  warn "Docker did not start. See /tmp/dockerd.log."
  return 1
}

start_supabase() {
  if ! command -v supabase >/dev/null 2>&1; then
    warn "supabase CLI not found; skipping supabase start."
    return 1
  fi
  if supabase status >/dev/null 2>&1; then
    log "Local Supabase is running"
    return 0
  fi
  log "Starting local Supabase"
  if ! supabase start; then
    warn "supabase start failed. Check Docker, then run supabase start again."
    return 1
  fi
}

if contains docker ${SERVICES[@]+"${SERVICES[@]}"}; then
  start_docker || true
fi
if contains supabase ${SERVICES[@]+"${SERVICES[@]}"}; then
  start_supabase || true
fi

# --- Environment (names only, never values) -----------------------------------

has_env_key() {
  local key="$1"
  [[ -f .env.local ]] && grep -Eq "^[[:space:]]*(export[[:space:]]+)?${key}=" .env.local
}

if [[ ${#REQUIRED_ENV[@]} -gt 0 ]]; then
  [[ -f .env.local ]] || warn ".env.local does not exist. See docs/oaken/cloud-agents.md to recreate it."
  missing=()
  for key in "${REQUIRED_ENV[@]}"; do
    has_env_key "$key" || missing+=("$key")
  done
  if [[ ${#missing[@]} -gt 0 ]]; then
    warn "Required keys missing from .env.local:"
    for key in "${missing[@]}"; do
      if [[ -n "${!key:-}" ]]; then
        printf '  - %s (set in the environment)\n' "$key" >&2
      else
        printf '  - %s\n' "$key" >&2
      fi
    done
  else
    log "All required keys are present in .env.local"
  fi
fi

if [[ -n "${LINEAR_API_KEY:-}" ]]; then
  log "LINEAR_API_KEY is set (fallback for node scripts/oaken/linear.mjs)"
else
  log "LINEAR_API_KEY is not set. Optional: only needed when Linear MCP is unavailable."
fi

log "Setup finished with ${WARNINGS} warning(s)."
