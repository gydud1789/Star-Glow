# Star Grow · 행성 키우기

작은 소행성에서 시작해 안드로메다 은하까지 23단계 천체를 흡수해 성장하는 서바이벌 게임의 Android(Capacitor) 패키지입니다.

- 패키지 ID: `com.monodesk.stargrow` · 앱 이름: `Star Grow`
- 웹 앱 루트: `www/` (피클 미니앱 `mini-apps/star-grow/` 2.0 코드와 동일 파일 — `index.html`, `css/style.css`, `js/*.js` 9개)
- 개인정보처리방침: https://gydud1789.github.io/Star-Grow/privacy-policy.html
- 원스토어 Web(AI Games) 실행 페이지: https://gydud1789.github.io/Star-Glow/play/ (`docs/play/index.html`, `scripts/build_play.py` 로 생성)

## 빌드
GitHub Actions(`.github/workflows/build-aab.yml`)가 main 푸시 또는 수동 실행 시 Capacitor Android 프로젝트를 만들고
`bundleRelease`(unsigned `.aab`)와 `assembleDebug`(디버그 서명 `.apk`)를 빌드해 아티팩트 `star-grow-aab`, `star-grow-apk`로 올립니다.

- `android-patch/apply.sh`: `VIBRATE`·`AD_ID` 권한, AdMob `com.google.android.gms.ads.APPLICATION_ID` 메타데이터
  (`ca-app-pub-4343922005587736~1983544663`), WebView 자동재생 허용(`setMediaPlaybackRequiresUserGesture(false)`)
- `android-icons/res`: `www/release/icon-512.png`에서 생성한 런처 아이콘(mipmap 5밀도, 적응형 아이콘 foreground 포함). 재생성: `python3 scripts/make_icons.py`
- `docs/`: GitHub Pages (`main` / `/docs`) 문서 — 개인정보처리방침 · `app-ads.txt`
- `store-assets/icon-512.png`: Play Console 등록용 아이콘

### 업로드 키스토어 서명 (GitHub Secrets)
저장소 Secrets 에 아래 4개를 등록하면 다음 빌드부터 `app-release.aab` 가 자동 서명되어 `star-grow-aab-signed` 아티팩트로 올라갑니다.
없으면 서명을 건너뛰고 unsigned AAB를 그대로 올립니다(빌드 실패 없음).

| Secret | 값 |
| --- | --- |
| `KEYSTORE_BASE64` | 업로드 키스토어 `.jks` 파일을 `base64 -w0 upload-keystore.jks` 한 값 |
| `KEYSTORE_PASSWORD` | 키스토어 비밀번호 |
| `KEY_ALIAS` | 키 별칭 (예: `upload`) |
| `KEY_PASSWORD` | 키 비밀번호 |

## AdMob 광고 (`www/js/ads.js`)
- 광고 단위: 배너 `ca-app-pub-4343922005587736/5539646295` · 전면 `…/6661156271` · 보상형 `…/9095747922`
- **Android 네이티브(Capacitor `isNativePlatform()`)에서만** AdMob SDK(`@capacitor-community/admob` 6.x)를 호출합니다.
  웹/원스토어 H5 에서는 아무 것도 하지 않고 기존 동작(즉시 부활·즉시 부활권 지급 폴백)을 유지합니다.
- 광고 지점: 하단 배너(상점 '광고 제거' 시 숨김) · 게임오버 '광고 보고 부활'(보상형) · 상점 '무료 부활권 +1장'(보상형) ·
  3번째 '다시 도전'마다 전면 광고 1회
- **테스트 광고 / 무효 트래픽 방지**: `www/js/ads.js` 맨 위
  - `USE_TEST_ADS = false` → release 기본값, 실제 광고 단위 + `isTesting: false`
  - `USE_TEST_ADS = true` → 디버그 빌드용, Google 공식 테스트 광고 단위(`isTesting: true`)
  - `TESTING_DEVICE_IDS = []` → 실제 광고 단위 그대로 특정 기기만 테스트 광고로 받을 때
    (`adb logcat | grep setTestDeviceIds` 로 나온 기기 해시 ID). 값이 있을 때만 `initializeForTesting: true`
