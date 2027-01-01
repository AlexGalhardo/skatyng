#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

VERSION="${VERSION:-$(bun -e 'console.log(require("./package.json").version)')}"
RAW_ARCH="$(uname -m)"
ARCH="${RAW_ARCH}"
if [ "$RAW_ARCH" = "x86_64" ]; then
	ARCH="x64"
fi

BINARY_PATH="$ROOT_DIR/dist/skatyng"
if [ ! -f "$BINARY_PATH" ]; then
	echo "Compiling standalone macOS binary..."
	bun run build
	bun run compile
fi

BUILD_DIR="$ROOT_DIR/desktop/build/macos"
STAGE_DIR="$BUILD_DIR/dmg-stage"
APP_BUNDLE="$STAGE_DIR/Skatyng.app"
OUT_DIR="$ROOT_DIR/desktop/build/installer"
DMG_PATH="$OUT_DIR/Skatyng-${VERSION}-macos-${ARCH}.dmg"

rm -rf "$BUILD_DIR"
mkdir -p "$APP_BUNDLE/Contents/MacOS" "$APP_BUNDLE/Contents/Resources" "$OUT_DIR"

cp "$BINARY_PATH" "$APP_BUNDLE/Contents/MacOS/Skatyng"
chmod +x "$APP_BUNDLE/Contents/MacOS/Skatyng"

ICON_SRC="$ROOT_DIR/desktop/installer/skatyng.png"
if [ -f "$ICON_SRC" ] && command -v sips >/dev/null 2>&1 && command -v iconutil >/dev/null 2>&1; then
	ICONSET_DIR="$BUILD_DIR/AppIcon.iconset"
	mkdir -p "$ICONSET_DIR"
	sips -z 16 16     "$ICON_SRC" --out "$ICONSET_DIR/icon_16x16.png" >/dev/null
	sips -z 32 32     "$ICON_SRC" --out "$ICONSET_DIR/icon_16x16@2x.png" >/dev/null
	sips -z 32 32     "$ICON_SRC" --out "$ICONSET_DIR/icon_32x32.png" >/dev/null
	sips -z 64 64     "$ICON_SRC" --out "$ICONSET_DIR/icon_32x32@2x.png" >/dev/null
	sips -z 128 128   "$ICON_SRC" --out "$ICONSET_DIR/icon_128x128.png" >/dev/null
	sips -z 256 256   "$ICON_SRC" --out "$ICONSET_DIR/icon_128x128@2x.png" >/dev/null
	sips -z 256 256   "$ICON_SRC" --out "$ICONSET_DIR/icon_256x256.png" >/dev/null
	sips -z 512 512   "$ICON_SRC" --out "$ICONSET_DIR/icon_256x256@2x.png" >/dev/null
	sips -z 512 512   "$ICON_SRC" --out "$ICONSET_DIR/icon_512x512.png" >/dev/null
	cp "$ICON_SRC" "$ICONSET_DIR/icon_512x512@2x.png"
	iconutil -c icns "$ICONSET_DIR" -o "$APP_BUNDLE/Contents/Resources/AppIcon.icns"
fi

cat > "$APP_BUNDLE/Contents/Info.plist" <<EOF
<?xml version="1.0" encoding="UTF-8"?>
<!DOCTYPE plist PUBLIC "-//Apple//DTD PLIST 1.0//EN" "http://www.apple.com/DTDs/PropertyList-1.0.dtd">
<plist version="1.0">
<dict>
	<key>CFBundleDevelopmentRegion</key>
	<string>en</string>
	<key>CFBundleDisplayName</key>
	<string>Skatyng</string>
	<key>CFBundleExecutable</key>
	<string>Skatyng</string>
	<key>CFBundleIconFile</key>
	<string>AppIcon</string>
	<key>CFBundleIdentifier</key>
	<string>com.alexgalhardo.skatyng</string>
	<key>CFBundleInfoDictionaryVersion</key>
	<string>6.0</string>
	<key>CFBundleName</key>
	<string>Skatyng</string>
	<key>CFBundlePackageType</key>
	<string>APPL</string>
	<key>CFBundleShortVersionString</key>
	<string>${VERSION}</string>
	<key>CFBundleVersion</key>
	<string>${VERSION}</string>
	<key>LSMinimumSystemVersion</key>
	<string>13.0</string>
	<key>NSHighResolutionCapable</key>
	<true/>
</dict>
</plist>
EOF

ln -s /Applications "$STAGE_DIR/Applications"

rm -f "$DMG_PATH"
hdiutil create \
	-volname "Skatyng ${VERSION}" \
	-srcfolder "$STAGE_DIR" \
	-ov \
	-format UDZO \
	"$DMG_PATH"

rm -rf "$STAGE_DIR"

ls -lh "$DMG_PATH"
echo "Built macOS DMG: $DMG_PATH"
