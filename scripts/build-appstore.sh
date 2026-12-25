#!/usr/bin/env bash
# Archive + export Digital Habits: Focus for App Store Connect (iOS IPA or Mac App Store pkg).
#
# Signing: the archive step uses no Apple certificate and no API key. Archiving
# with automatic signing on a fresh CI runner makes Apple create a new
# Development certificate every time, until the account hits its limit. Instead
# the archive is signed "ad hoc" (no certificate) with the entitlements the
# export step needs, and only the export signs with Apple's cloud-managed
# Distribution certificate. See docs/app-store-ci.md.
#
# Requires App Store Connect API key env vars (Admin role, for cloud signing
# at export):
#   APP_STORE_CONNECT_API_KEY_ID
#   APP_STORE_CONNECT_API_ISSUER_ID
#   APP_STORE_CONNECT_API_KEY_P8   — base64 of AuthKey_*.p8
#   (or APPLE_API_KEY_PATH pointing at a decoded .p8 file)
#
# Usage:
#   ./scripts/build-appstore.sh ios
#   ./scripts/build-appstore.sh macos
#   IOS_BUILD_NUMBER=86 ./scripts/build-appstore.sh ios
#   MAS_BUILD_NUMBER=86 ./scripts/build-appstore.sh macos
#
# Outputs:
#   for-distribution/digital-habits-focus_<version>.ipa
#   for-distribution/digital-habits-focus_<version>.pkg

set -euo pipefail

ROOT="$(cd "$(dirname "$0")/.." && pwd)"
cd "$ROOT"

PLATFORM="${1:-}"
if [[ "$PLATFORM" != "ios" && "$PLATFORM" != "macos" ]]; then
  echo "Usage: $0 ios|macos" >&2
  exit 1
fi

MANIFEST="$ROOT/Shared (Extension)/Resources/manifest.json"
VERSION="$(node -e "console.log(JSON.parse(require('fs').readFileSync(process.argv[1],'utf8')).version)" "$MANIFEST")"
TEAM_ID="${APPLE_DEVELOPMENT_TEAM:-JD647S9RT6}"
PROJECT="Digital Habits Focus.xcodeproj"
BUILD_DIR="$ROOT/build/appstore"
OUT_DIR="$ROOT/for-distribution"
EXPORT_OPTIONS="$ROOT/ci/ExportOptions-AppStore.plist"

mkdir -p "$BUILD_DIR" "$OUT_DIR"

# --- Auth key for the export step (-allowProvisioningUpdates) ---
KEY_PATH="${APPLE_API_KEY_PATH:-}"
CLEANUP_KEY=0
if [[ -z "$KEY_PATH" ]]; then
  : "${APP_STORE_CONNECT_API_KEY_P8:?Set APP_STORE_CONNECT_API_KEY_P8 (base64) or APPLE_API_KEY_PATH}"
  # macOS mktemp only substitutes trailing Xs, so make a dir and name the key.
  KEY_DIR="$(mktemp -d /tmp/asc-key.XXXXXX)"
  KEY_PATH="$KEY_DIR/AuthKey.p8"
  CLEANUP_KEY=1
  echo "$APP_STORE_CONNECT_API_KEY_P8" | base64 --decode > "$KEY_PATH"
fi
: "${APP_STORE_CONNECT_API_KEY_ID:?Set APP_STORE_CONNECT_API_KEY_ID}"
: "${APP_STORE_CONNECT_API_ISSUER_ID:?Set APP_STORE_CONNECT_API_ISSUER_ID}"

cleanup() {
  if [[ "$CLEANUP_KEY" -eq 1 && -n "${KEY_DIR:-}" ]]; then
    rm -rf "$KEY_DIR"
  fi
}
trap cleanup EXIT

AUTH_ARGS=(
  -allowProvisioningUpdates
  -authenticationKeyPath "$KEY_PATH"
  -authenticationKeyID "$APP_STORE_CONNECT_API_KEY_ID"
  -authenticationKeyIssuerID "$APP_STORE_CONNECT_API_ISSUER_ID"
)

# Optional build-number override (re-upload same marketing version)
BUILD_NUMBER=""
if [[ "$PLATFORM" == "ios" ]]; then
  BUILD_NUMBER="${IOS_BUILD_NUMBER:-}"
else
  BUILD_NUMBER="${MAS_BUILD_NUMBER:-}"
fi

VERSION_ARGS=()
if [[ -n "$BUILD_NUMBER" ]]; then
  VERSION_ARGS+=(CURRENT_PROJECT_VERSION="$BUILD_NUMBER")
  echo "Using CURRENT_PROJECT_VERSION override: $BUILD_NUMBER"
fi

if [[ "$PLATFORM" == "ios" ]]; then
  SCHEME="MindShield (iOS)"
  DESTINATION="generic/platform=iOS"
  ARCHIVE="$BUILD_DIR/DigitalHabitsFocus-iOS.xcarchive"
  EXPORT_DIR="$BUILD_DIR/export-ios"
  ARTIFACT_GLOB="*.ipa"
  APP="$ARCHIVE/Products/Applications/Digital Habits Focus.app"
  APPEX="$APP/PlugIns/Digital Habits Focus Extension.appex"
  APP_ENTITLEMENTS="$ROOT/iOS (App)/Focus.entitlements"
  APPEX_ENTITLEMENTS="$ROOT/iOS (Extension)/FocusExtension.entitlements"
  APP_ID_KEY="application-identifier"
  # Xcode refuses to ad hoc sign iOS apps without a profile, so build unsigned.
  ARCHIVE_SIGNING_ARGS=(CODE_SIGNING_ALLOWED=NO)
  CODESIGN_OPTIONS=()
  STAGED="digital-habits-focus_${VERSION}.ipa"
else
  SCHEME="MindShield (macOS)"
  DESTINATION="generic/platform=macOS"
  ARCHIVE="$BUILD_DIR/DigitalHabitsFocus-macOS.xcarchive"
  EXPORT_DIR="$BUILD_DIR/export-macos"
  ARTIFACT_GLOB="*.pkg"
  APP="$ARCHIVE/Products/Applications/Digital Habits Focus.app"
  APPEX="$APP/Contents/PlugIns/Digital Habits Focus Extension.appex"
  APP_ENTITLEMENTS="$ROOT/macOS (App)/MindShield.entitlements"
  APPEX_ENTITLEMENTS="$ROOT/macOS (Extension)/MindShield.entitlements"
  APP_ID_KEY="com.apple.application-identifier"
  # Ad hoc signing keeps the entitlements Xcode generates from build settings
  # (sandbox, network, file access). The entitlements files hold an App Group,
  # which Xcode only accepts with a certificate, so sign_archive adds them.
  ARCHIVE_SIGNING_ARGS=(CODE_SIGN_STYLE=Manual CODE_SIGN_IDENTITY=- CODE_SIGN_ENTITLEMENTS=)
  CODESIGN_OPTIONS=(--options runtime)
  STAGED="digital-habits-focus_${VERSION}.pkg"
fi

ENTITLEMENTS_DIR="$BUILD_DIR/entitlements-$PLATFORM"

# Print a bundle's signed entitlements as a plist (an empty dict if it has none).
read_entitlements() {
  local xml
  xml="$(codesign -d --entitlements - --xml "$1" 2>/dev/null || true)"
  if [[ -n "$xml" ]]; then
    printf '%s' "$xml"
  else
    printf '%s' '<?xml version="1.0" encoding="UTF-8"?><plist version="1.0"><dict/></plist>'
  fi
}

# Ad hoc sign one archived bundle with: the entitlements it already has, its
# entitlements file, and the app/team identifiers.
sign_bundle() {
  local bundle="$1" source="$2" merged="$3" bundle_id
  bundle_id="$(plutil -extract CFBundleIdentifier raw -o - "$(find "$bundle" -maxdepth 2 -name Info.plist | head -1)")"
  read_entitlements "$bundle" > "$merged"
  python3 - "$merged" "$source" "$APP_ID_KEY" "$TEAM_ID" "$bundle_id" <<'PY'
import plistlib, sys
merged, source, app_id_key, team, bundle_id = sys.argv[1:]
with open(merged, "rb") as f:
    entitlements = plistlib.load(f)
with open(source, "rb") as f:
    entitlements.update(plistlib.load(f))
entitlements[app_id_key] = f"{team}.{bundle_id}"
entitlements["com.apple.developer.team-identifier"] = team
with open(merged, "wb") as f:
    plistlib.dump(entitlements, f)
PY
  codesign --force --sign - --generate-entitlement-der \
    ${CODESIGN_OPTIONS[@]+"${CODESIGN_OPTIONS[@]}"} \
    --entitlements "$merged" "$bundle"
}

# Fail unless an exported bundle has a valid Distribution signature and kept
# every entitlement it was given in the archive.
verify_bundle() {
  local bundle="$1" expected="$2" actual="$2.exported" details
  codesign --verify --strict "$bundle"
  details="$(codesign -dvv "$bundle" 2>&1)"
  if [[ "$details" != *"Authority=Apple Distribution"* ]]; then
    echo "Not signed with an Apple Distribution certificate: $bundle" >&2
    echo "$details" >&2
    return 1
  fi
  read_entitlements "$bundle" > "$actual"
  echo "Entitlements of $(basename "$bundle"):"
  plutil -p "$actual"
  python3 - "$expected" "$actual" <<'PY'
import plistlib, sys
with open(sys.argv[1], "rb") as f:
    expected = plistlib.load(f)
with open(sys.argv[2], "rb") as f:
    actual = plistlib.load(f)
problems = [f"{k}: expected {v!r}, got {actual.get(k)!r}"
            for k, v in expected.items() if actual.get(k) != v]
if actual.get("get-task-allow") or actual.get("com.apple.security.get-task-allow"):
    problems.append("get-task-allow is on (development signing)")
if problems:
    sys.exit("Wrong entitlements in the exported package:\n  " + "\n  ".join(problems))
PY
}

echo "=== Archiving ${SCHEME} (v${VERSION}) ==="
rm -rf "$ARCHIVE" "$EXPORT_DIR" "$ENTITLEMENTS_DIR"
mkdir -p "$EXPORT_DIR" "$ENTITLEMENTS_DIR"

# ${arr[@]+...} guards the empty-array case: macOS ships bash 3.2, where
# "${VERSION_ARGS[@]}" under `set -u` aborts with "unbound variable" — and
# exits 0, silently skipping the build (bit us in CI).
# Do not pass AUTH_ARGS here: that is what created the extra certificates.
xcodebuild archive \
  -project "$PROJECT" \
  -scheme "$SCHEME" \
  -configuration Release \
  -destination "$DESTINATION" \
  -archivePath "$ARCHIVE" \
  DEVELOPMENT_TEAM="$TEAM_ID" \
  "${ARCHIVE_SIGNING_ARGS[@]}" \
  ${VERSION_ARGS[@]+"${VERSION_ARGS[@]}"}

echo "=== Adding entitlements to the archive (ad hoc, no certificate) ==="
# Inner bundle first: signing the app seals the extension inside it.
sign_bundle "$APPEX" "$APPEX_ENTITLEMENTS" "$ENTITLEMENTS_DIR/extension.plist"
sign_bundle "$APP" "$APP_ENTITLEMENTS" "$ENTITLEMENTS_DIR/app.plist"
codesign --verify --deep --strict "$APP"

echo "=== Exporting App Store package ==="
xcodebuild -exportArchive \
  -archivePath "$ARCHIVE" \
  -exportPath "$EXPORT_DIR" \
  -exportOptionsPlist "$EXPORT_OPTIONS" \
  "${AUTH_ARGS[@]}"

ARTIFACT="$(find "$EXPORT_DIR" -type f -name "$ARTIFACT_GLOB" | head -1)"
if [[ -z "$ARTIFACT" ]]; then
  echo "No ${ARTIFACT_GLOB} produced in $EXPORT_DIR" >&2
  ls -laR "$EXPORT_DIR" >&2 || true
  exit 1
fi

echo "=== Checking the exported package ==="
UNPACKED="$EXPORT_DIR/unpacked"
if [[ "$PLATFORM" == "ios" ]]; then
  ditto -x -k "$ARTIFACT" "$UNPACKED"
else
  pkgutil --expand-full "$ARTIFACT" "$UNPACKED"
fi
EXPORTED_APP="$(find "$UNPACKED" -type d -name "$(basename "$APP")" | head -1)"
EXPORTED_APPEX="$(find "$UNPACKED" -type d -name "$(basename "$APPEX")" | head -1)"
if [[ -z "$EXPORTED_APP" || -z "$EXPORTED_APPEX" ]]; then
  echo "App or extension missing from $ARTIFACT" >&2
  exit 1
fi
verify_bundle "$EXPORTED_APPEX" "$ENTITLEMENTS_DIR/extension.plist"
verify_bundle "$EXPORTED_APP" "$ENTITLEMENTS_DIR/app.plist"

cp "$ARTIFACT" "$OUT_DIR/$STAGED"
echo "✅ App Store artifact: $OUT_DIR/$STAGED"
ls -la "$OUT_DIR/$STAGED"
