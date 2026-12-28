#!/usr/bin/env bash
set -euo pipefail

MANIFEST="android/app/src/main/AndroidManifest.xml"
if ! grep -q "android.permission.VIBRATE" "$MANIFEST"; then
  sed -i 's|<application|<uses-permission android:name="android.permission.VIBRATE" />\n    <application|' "$MANIFEST"
fi

MAIN_ACT=$(find android/app/src/main/java -name "MainActivity.java" | head -n 1)
if [ -n "$MAIN_ACT" ]; then
  cat << 'JAVA_EOF' > "$MAIN_ACT"
package com.monodesk.stargrow;

import android.os.Bundle;
import com.getcapacitor.BridgeActivity;

public class MainActivity extends BridgeActivity {
    @Override
    public void onCreate(Bundle savedInstanceState) {
        super.onCreate(savedInstanceState);
        if (getBridge() != null && getBridge().getWebView() != null) {
            getBridge().getWebView().getSettings().setMediaPlaybackRequiresUserGesture(false);
        }
    }
}
JAVA_EOF
fi

echo "Applied VIBRATE permission and WebView autoplay setting."
grep -n "VIBRATE" "$MANIFEST" || true
head -n 20 "$MAIN_ACT" || true
