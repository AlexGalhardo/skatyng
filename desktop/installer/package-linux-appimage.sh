#!/usr/bin/env bash
set -euo pipefail

ROOT_DIR="$(cd "$(dirname "$0")/../.." && pwd)"
cd "$ROOT_DIR"

VERSION="${VERSION:-$(bun -e 'console.log(require("./package.json").version)')}"
ARCH="$(uname -m)"

BINARY_PATH="$ROOT_DIR/dist/skatyng"
if [ ! -f "$BINARY_PATH" ]; then
	echo "Compiling standalone Linux binary..."
	bun run build
	bun run compile
fi

BUILD_DIR="$ROOT_DIR/desktop/build/linux"
APPDIR="$BUILD_DIR/Skatyng.AppDir"
OUT_DIR="$ROOT_DIR/desktop/build/installer"
APPIMAGE_PATH="$OUT_DIR/Skatyng-${VERSION}-linux-${ARCH}.AppImage"

rm -rf "$BUILD_DIR"
mkdir -p "$APPDIR/usr/bin" "$OUT_DIR"

cp "$BINARY_PATH" "$APPDIR/usr/bin/skatyng"
chmod +x "$APPDIR/usr/bin/skatyng"

cat > "$APPDIR/AppRun" <<'EOF'
#!/usr/bin/env bash
set -euo pipefail
HERE="$(dirname "$(readlink -f "$0")")"
exec "$HERE/usr/bin/skatyng" "$@"
EOF
chmod +x "$APPDIR/AppRun"

cat > "$APPDIR/skatyng.desktop" <<'EOF'
[Desktop Entry]
Type=Application
Name=Skatyng
Comment=3D Alpine Downhill Skateboard Runner
Exec=skatyng
Icon=skatyng
Categories=Game;ActionGame;
Terminal=false
EOF

ICON_SRC="$ROOT_DIR/desktop/installer/skatyng.png"
if [ -f "$ICON_SRC" ]; then
	cp "$ICON_SRC" "$APPDIR/skatyng.png"
	cp "$ICON_SRC" "$APPDIR/.DirIcon"
fi

APPIMAGETOOL="${APPIMAGETOOL:-}"
if [ -z "$APPIMAGETOOL" ]; then
	if command -v appimagetool >/dev/null 2>&1; then
		APPIMAGETOOL="$(command -v appimagetool)"
	else
		APPIMAGETOOL="/tmp/appimagetool-${ARCH}.AppImage"
		if [ ! -x "$APPIMAGETOOL" ]; then
			echo "Downloading appimagetool for ${ARCH}..."
			curl -fsSL "https://github.com/AppImage/appimagetool/releases/download/continuous/appimagetool-${ARCH}.AppImage" -o "$APPIMAGETOOL"
			chmod +x "$APPIMAGETOOL"
		fi
	fi
fi

rm -f "$APPIMAGE_PATH"
ARCH="$ARCH" "$APPIMAGETOOL" --appimage-extract-and-run "$APPDIR" "$APPIMAGE_PATH"
chmod +x "$APPIMAGE_PATH"

ls -lh "$APPIMAGE_PATH"
echo "Built Linux AppImage: $APPIMAGE_PATH"
