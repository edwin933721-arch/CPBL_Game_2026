#!/bin/sh
# Downloads Three.js r147 + GLTFLoader + fflate + FBXLoader
# so CPBL Baseball 2026 loads Mixamo .fbx AND .glb motion-capture files directly offline!
# Run from the project root:  sh setup_three.sh
set -e
cd "$(dirname "$0")"
mkdir -p js/vendor assets/models assets/audio

BASE="https://cdn.jsdelivr.net/npm/three@0.147.0"
echo "Downloading three.min.js ..."
curl -fL "$BASE/build/three.min.js" -o js/vendor/three.min.js
echo "Downloading GLTFLoader.js ..."
curl -fL "$BASE/examples/js/loaders/GLTFLoader.js" -o js/vendor/GLTFLoader.js
echo "Downloading fflate.min.js (needed for Mixamo FBX) ..."
curl -fL "$BASE/examples/js/libs/fflate.min.js" -o js/vendor/fflate.min.js
echo "Downloading FBXLoader.js ..."
curl -fL "$BASE/examples/js/loaders/FBXLoader.js" -o js/vendor/FBXLoader.js

# Activate vendor <script> tags in index.html cleanly
python3 - <<'PY'
p = 'index.html'
s = open(p).read()
marker = '<!-- THREE_VENDOR_SCRIPTS -->'
tags = '<script src="js/vendor/three.min.js"></script>\n  <script src="js/vendor/GLTFLoader.js"></script>'
if marker in s:
    s = s.replace(marker, tags)
fbx_marker = '<!-- FBX_VENDOR_SCRIPTS -->'
fbx_tags = '<script src="js/vendor/fflate.min.js"></script>\n  <script src="js/vendor/FBXLoader.js"></script>'
if fbx_marker in s:
    s = s.replace(fbx_marker, fbx_tags)
open(p, 'w').write(s)
print("Activated Three.js + FBXLoader scripts in index.html")
PY

echo ""
echo "Done! Files saved to:"
ls -lh js/vendor/
echo ""
echo "Now refresh http://127.0.0.1:8765/ (or push to GitHub Pages) to play with real Mixamo mocap!"
