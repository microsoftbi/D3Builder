#!/bin/bash
# 打包为可双击运行的 macOS 应用（.app）：bash tools/package-mac.sh
set -euo pipefail
cd "$(dirname "$0")/.."
ROOT="$(pwd)"
APP_NAME="D3Builder"
APP="$ROOT/$APP_NAME.app"
ELECTRON_APP="$ROOT/node_modules/electron/dist/Electron.app"

if [ ! -d "$ELECTRON_APP" ]; then
  echo "缺少 electron 依赖，请先执行 npm install"; exit 1
fi

echo "==> 1/5 生成图标"
python3 tools/make-icon.py
iconutil -c icns build/AppIcon.iconset -o build/AppIcon.icns

echo "==> 2/5 复制 Electron 运行时"
rm -rf "$APP"
cp -R "$ELECTRON_APP" "$APP"
rm -f "$APP/Contents/Resources/default_app.asar"

echo "==> 3/5 写入应用代码与素材"
RES="$APP/Contents/Resources/app"
mkdir -p "$RES/3DM" "$RES/node_modules/three/build" \
         "$RES/node_modules/three/examples/jsm/controls" \
         "$RES/node_modules/three/examples/jsm/objects" \
         "$RES/node_modules/three/examples/jsm/loaders" \
         "$RES/node_modules/three/examples/jsm/utils"
cp -R app "$RES/app"
find "$RES" -name ".DS_Store" -delete
cp 3DM/*.json "$RES/3DM/"
cp node_modules/three/build/three.module.js "$RES/node_modules/three/build/three.module.js"
cp node_modules/three/examples/jsm/controls/OrbitControls.js "$RES/node_modules/three/examples/jsm/controls/OrbitControls.js"
cp node_modules/three/examples/jsm/objects/Reflector.js "$RES/node_modules/three/examples/jsm/objects/Reflector.js"
cp node_modules/three/examples/jsm/loaders/GLTFLoader.js "$RES/node_modules/three/examples/jsm/loaders/GLTFLoader.js"
cp node_modules/three/examples/jsm/utils/BufferGeometryUtils.js "$RES/node_modules/three/examples/jsm/utils/BufferGeometryUtils.js"
cp node_modules/three/package.json "$RES/node_modules/three/package.json"
cat > "$RES/package.json" <<'JSON'
{
  "name": "d3builder",
  "productName": "D3Builder",
  "version": "1.0.0",
  "description": "3D 图形基本属性编辑器（Electron + three.js）",
  "main": "app/main.js"
}
JSON

echo "==> 4/5 写入应用信息与图标"
PLIST="$APP/Contents/Info.plist"
/usr/libexec/PlistBuddy -c "Set :CFBundleName D3Builder" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleDisplayName $APP_NAME" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleIdentifier com.d3builder.editor" "$PLIST"
/usr/libexec/PlistBuddy -c "Set :CFBundleShortVersionString 1.0.0" "$PLIST" 2>/dev/null || true
/usr/libexec/PlistBuddy -c "Set :CFBundleVersion 1.0.0" "$PLIST" 2>/dev/null || true
cp build/AppIcon.icns "$APP/Contents/Resources/electron.icns"
xattr -cr "$APP"

echo "==> 5/5 本机临时签名（可选，失败不影响本机运行）"
codesign --force --deep --sign - "$APP" >/dev/null 2>&1 || true

echo "打包完成：$APP"
