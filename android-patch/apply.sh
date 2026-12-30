#!/usr/bin/env bash
set -euo pipefail

MANIFEST="android/app/src/main/AndroidManifest.xml"
ADMOB_APP_ID="ca-app-pub-4343922005587736~1983544663"   # 행성 키우기 (com.monodesk.stargrow) AdMob App ID

# 1) 진동 권한
if ! grep -q "android.permission.VIBRATE" "$MANIFEST"; then
  sed -i 's|<application|<uses-permission android:name="android.permission.VIBRATE" />\n    <application|' "$MANIFEST"
fi

# 2) Android 13+ 광고 ID 권한 (Google Mobile Ads SDK)
if ! grep -q "com.google.android.gms.permission.AD_ID" "$MANIFEST"; then
  sed -i 's|<application|<uses-permission android:name="com.google.android.gms.permission.AD_ID" />\n    <application|' "$MANIFEST"
fi

# 3) AdMob App ID 메타데이터 — Google Mobile Ads SDK는 APPLICATION_ID 가 없으면 앱 시작 시 크래시한다
python3 - "$MANIFEST" "$ADMOB_APP_ID" <<'PY_EOF'
import re
import sys

path, app_id = sys.argv[1], sys.argv[2]
with open(path, encoding="utf-8") as f:
    s = f.read()
if "com.google.android.gms.ads.APPLICATION_ID" in s:
    print("AdMob APPLICATION_ID meta-data already present")
else:
    m = re.search(r"<application\b[^>]*>", s)
    if not m:
        sys.exit("AndroidManifest.xml 에 <application> 태그가 없습니다")
    meta = '\n        <meta-data android:name="com.google.android.gms.ads.APPLICATION_ID" android:value="%s" />' % app_id
    s = s[:m.end()] + meta + s[m.end():]
    with open(path, "w", encoding="utf-8") as f:
        f.write(s)
    print("Added AdMob APPLICATION_ID meta-data: " + app_id)
PY_EOF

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

echo "Applied VIBRATE, AD_ID permissions, AdMob APPLICATION_ID and WebView autoplay setting."
grep -n "VIBRATE\|AD_ID\|APPLICATION_ID" "$MANIFEST" || true
head -n 20 "$MAIN_ACT" || true

# 4) Play Console 요구사항: minSdkVersion 24+, compileSdk/targetSdk 36
VARS_GRADLE="android/variables.gradle"
if [ -f "$VARS_GRADLE" ]; then
  sed -i 's/minSdkVersion = [0-9][0-9]*/minSdkVersion = 24/' "$VARS_GRADLE"
  sed -i 's/compileSdkVersion = [0-9][0-9]*/compileSdkVersion = 36/' "$VARS_GRADLE"
  sed -i 's/targetSdkVersion = [0-9][0-9]*/targetSdkVersion = 36/' "$VARS_GRADLE"
  echo "Updated $VARS_GRADLE:"
  grep -E "minSdkVersion|compileSdkVersion|targetSdkVersion" "$VARS_GRADLE" || true
fi

GRADLE_PROPS="android/gradle.properties"
if [ -f "$GRADLE_PROPS" ]; then
  if ! grep -q "android.suppressUnsupportedCompileSdk" "$GRADLE_PROPS"; then
    echo -e "\nandroid.suppressUnsupportedCompileSdk=36" >> "$GRADLE_PROPS"
  fi
fi
