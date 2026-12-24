#!/bin/sh
# Run engine tests with macOS built-in JavaScriptCore (no Node needed): sh test/jsc.sh [games]
cd "$(dirname "$0")/.."
JSC=/System/Library/Frameworks/JavaScriptCore.framework/Versions/A/Helpers/jsc
printf 'var window=this; var console={log:function(){print(Array.prototype.map.call(arguments,function(a){return typeof a==="object"?JSON.stringify(a):a}).join(" "))}};\n' > /tmp/cpbl_pre.js
$JSC /tmp/cpbl_pre.js js/rosters.js js/engine.js test/sim.js -- "$@"
