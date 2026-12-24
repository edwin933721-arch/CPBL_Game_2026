#!/bin/sh
# Downloads Three.js r147 (last release with classic non-module global scripts)
# plus GLTFLoader so CPBL Baseball 2026 runs 100% locally with real 3D shadows & .glb support.
# Run from the project root:  sh setup_three.sh
set -e
cd "$(dirname "$0")"
mkdir -p js/vendor assets/models assets/audio

BASE="https://cdn.jsdelivr.net/npm/three@0.147.0"
echo "Downloading three.min.js ..."
curl -fL "$BASE/build/three.min.js" -o js/vendor/three.min.js
echo "Downloading GLTFLoader.js ..."
curl -fL "$BASE/examples/js/loaders/GLTFLoader.js" -o js/vendor/GLTFLoader.js

# Activate vendor <script> tags in index.html cleanly
python3 - <<'PY'
p = 'index.html'
s = open(p).read()
marker = '<!-- THREE_VENDOR_SCRIPTS -->'
tags = '<script src="js/vendor/three.min.js"></script>\n  <script src="js/vendor/GLTFLoader.js"></script>'
if marker in s:
    s = s.replace(marker, tags)
    open(p, 'w').write(s)
    print("Activated Three.js scripts in index.html")
PY

echo ""
echo "Done! Files saved to:"
ls -lh js/vendor/
echo ""
echo "Now refresh http://127.0.0.1:8765/ (or open index.html) to launch Three.js PBR 3D mode."
echo "Optional: drop .glb models into assets/models/ (see ASSETS_GUIDE.md)."
