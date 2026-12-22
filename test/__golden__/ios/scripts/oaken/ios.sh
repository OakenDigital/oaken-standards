#!/usr/bin/env bash
# Build, test, lint and run Trail Notes on the iOS simulator.
# Managed by Oaken Standards (scripts/oaken/**); change it in OakenDigital/oaken-standards.
#
# Usage: scripts/oaken/ios.sh <command>
#   bootstrap   Install tools, write Config/Local.xcconfig, generate the project, resolve packages
#   config      Write missing Config/Local.xcconfig keys from environment variables
#   generate    Generate TrailNotes.xcodeproj from project.yml
#   build       Build for the simulator
#   test        Run unit and UI tests on the simulator
#   lint        Check formatting (SwiftFormat) and lint (SwiftLint)
#   format      Apply SwiftFormat
#   run         Build, install and launch on the simulator
#   screenshot  Save a simulator screenshot (default: .build/screenshot.png)
#   simulator   Print the simulator that will be used
#
# Set OAKEN_IOS_SIMULATOR to a simulator name or UDID to choose the device.
set -euo pipefail

SCHEME="TrailNotes"
BUNDLE_ID="com.oakendigital.trailnotes"
PROJECT="${SCHEME}.xcodeproj"
# Only public values: everything in Config/*.xcconfig ships in the app bundle.
CONFIG_KEYS=("SUPABASE_URL" "SUPABASE_PUBLISHABLE_KEY" "SENTRY_DSN" "STATSIG_CLIENT_KEY" )
DERIVED=".build/DerivedData"
TOOLS=(xcodegen swiftlint swiftformat)

cd "$(git rev-parse --show-toplevel 2>/dev/null || pwd)"

die() { echo "ios.sh: $*" >&2; exit 1; }

require_macos() {
  [[ "$(uname -s)" == "Darwin" ]] || die "iOS builds need macOS with Xcode. Cloud agents for this repo use the macOS environment in .cursor/environment.json."
  command -v xcodebuild >/dev/null || die "Xcode is not installed. Install it from the App Store, then run: sudo xcode-select -s /Applications/Xcode.app"
}

require_tool() {
  command -v "$1" >/dev/null || die "$1 is not installed. Run: scripts/oaken/ios.sh bootstrap"
}

install_tools() {
  local missing=()
  for tool in "${TOOLS[@]}"; do command -v "$tool" >/dev/null || missing+=("$tool"); done
  [[ ${#missing[@]} -eq 0 ]] && return
  command -v brew >/dev/null || die "Missing ${missing[*]} and Homebrew is not installed: https://brew.sh"
  echo "Installing ${missing[*]} with Homebrew"
  HOMEBREW_NO_AUTO_UPDATE=1 brew install "${missing[@]}"
}

# xcconfig treats // as a comment, so URLs are written as https:/$()/host.
escape_xcconfig() { printf '%s' "$1" | sed 's#//#/$()/#g'; }

write_config() {
  local file="Config/Local.xcconfig" written=0
  mkdir -p Config
  if [[ ! -f "$file" ]]; then
    if [[ -f Config/Local.example.xcconfig ]]; then
      grep -E '^[[:space:]]*//' Config/Local.example.xcconfig > "$file" || true
    else
      : > "$file"
    fi
  fi
  for key in ${CONFIG_KEYS[@]+"${CONFIG_KEYS[@]}"}; do
    local value="${!key:-}"
    [[ -z "$value" ]] && continue
    grep -Eq "^[[:space:]]*${key}[[:space:]]*=" "$file" && continue
    printf '%s = %s\n' "$key" "$(escape_xcconfig "$value")" >> "$file"
    written=$((written + 1))
  done
  echo "Config/Local.xcconfig: added $written key(s) from the environment"
  for key in ${CONFIG_KEYS[@]+"${CONFIG_KEYS[@]}"}; do
    grep -Eq "^[[:space:]]*${key}[[:space:]]*=[[:space:]]*[^[:space:]]" "$file" || echo "  missing: $key (see docs/oaken/stack.md)"
  done
}

generate() {
  require_tool xcodegen
  xcodegen generate --spec project.yml --quiet
}

# Regenerate on every build: new source files only join a target when XcodeGen runs.
ensure_project() { generate; }

simulator_udid() {
  local wanted="${OAKEN_IOS_SIMULATOR:-}"
  local list
  list="$(xcrun simctl list devices available)"
  if [[ -n "$wanted" ]]; then
    printf '%s\n' "$list" | awk -v want="$wanted" '
      /^-- iOS/ { ios = 1; next } /^-- / { ios = 0; next }
      ios && (index($0, want " (") || index($0, "(" want ")")) {
        if (match($0, /\([0-9A-F]+-[0-9A-F]+-[0-9A-F]+-[0-9A-F]+-[0-9A-F]+\)/)) { print substr($0, RSTART + 1, RLENGTH - 2); exit }
      }'
    return
  fi
  # Newest iOS runtime first, then the first iPhone in it.
  printf '%s\n' "$list" | awk '
    /^-- iOS/ { ios = 1; section++; next } /^-- / { ios = 0; next }
    ios && /iPhone/ && match($0, /\([0-9A-F]+-[0-9A-F]+-[0-9A-F]+-[0-9A-F]+-[0-9A-F]+\)/) { udid[section] = udid[section] ? udid[section] : substr($0, RSTART + 1, RLENGTH - 2) }
    END { for (s = section; s > 0; s--) if (udid[s]) { print udid[s]; exit } }'
}

destination() {
  local udid
  udid="$(simulator_udid)"
  [[ -n "$udid" ]] || die "No iPhone simulator found${OAKEN_IOS_SIMULATOR:+ matching $OAKEN_IOS_SIMULATOR}. Install an iOS runtime: xcodebuild -downloadPlatform iOS"
  printf 'id=%s' "$udid"
}

# Xcode 27 replaced Simulator.app with DeviceHub.app. The app runs without a window either way.
open_simulator_window() {
  local dev app
  dev="$(xcode-select -p 2>/dev/null || true)"
  for app in "$dev/../Applications/DeviceHub.app" "$dev/Applications/Simulator.app"; do
    [[ -n "$dev" && -d "$app" ]] && open "$app" --args -CurrentDeviceUDID "$1" && return
  done
  open -a Simulator --args -CurrentDeviceUDID "$1" 2>/dev/null \
    || echo "note: could not open a simulator window; the app still runs on the booted simulator" >&2
}

xcb() {
  xcodebuild -project "$PROJECT" -scheme "$SCHEME" -destination "$(destination)" -derivedDataPath "$DERIVED" -quiet "$@"
}

cmd="${1:-}"
case "$cmd" in
  bootstrap)
    require_macos
    xcodebuild -checkFirstLaunchStatus >/dev/null 2>&1 || xcodebuild -runFirstLaunch
    install_tools
    write_config
    generate
    xcodebuild -resolvePackageDependencies -project "$PROJECT" -scheme "$SCHEME" -derivedDataPath "$DERIVED" -quiet
    [[ -n "$(simulator_udid)" ]] || echo "warning: no iPhone simulator found. Install an iOS runtime: xcodebuild -downloadPlatform iOS" >&2
    echo "Ready. Next: scripts/oaken/ios.sh test"
    ;;
  config) write_config ;;
  generate) generate ;;
  build)
    require_macos; ensure_project
    xcb build
    ;;
  test)
    require_macos; ensure_project
    rm -rf .build/TestResults.xcresult
    xcb test -resultBundlePath .build/TestResults.xcresult
    ;;
  lint)
    require_tool swiftformat; require_tool swiftlint
    # Not --quiet: it also hides which file and rule failed.
    swiftformat --lint .
    swiftlint lint --strict --quiet
    ;;
  format)
    require_tool swiftformat
    swiftformat . --quiet
    ;;
  run)
    require_macos; ensure_project
    udid="$(simulator_udid)"
    [[ -n "$udid" ]] || die "No iPhone simulator found"
    xcb build
    xcrun simctl boot "$udid" 2>/dev/null || true
    open_simulator_window "$udid"
    xcrun simctl bootstatus "$udid" -b >/dev/null
    xcrun simctl install "$udid" "$DERIVED/Build/Products/Debug-iphonesimulator/${SCHEME}.app"
    xcrun simctl launch "$udid" "$BUNDLE_ID"
    ;;
  screenshot)
    require_macos
    out="${2:-.build/screenshot.png}"
    mkdir -p "$(dirname "$out")"
    xcrun simctl io booted screenshot "$out"
    echo "$out"
    ;;
  simulator)
    require_macos
    udid="$(simulator_udid)"
    [[ -n "$udid" ]] || die "No iPhone simulator found"
    xcrun simctl list devices available | grep "$udid"
    ;;
  *)
    sed -n '2,17p' "$0" | sed 's/^# \{0,1\}//'
    [[ -z "$cmd" ]] || exit 2
    ;;
esac
