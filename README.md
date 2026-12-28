# Star Grow · 우주 별 키우기

작은 소행성에서 시작해 블랙홀(궁수자리 A*)까지 20단계 천체를 흡수해 성장하는 서바이벌 게임의 Android(Capacitor) 패키지입니다.

- 패키지 ID: `com.monodesk.stargrow` · 앱 이름: `Star Grow`
- 웹 앱 루트: `www/` (피클 미니앱 출시 빌드와 동일 파일)
- 개인정보처리방침: https://gydud1789.github.io/Star-Grow/privacy-policy.html

## 빌드
GitHub Actions(`.github/workflows/build-aab.yml`)가 main 푸시 또는 수동 실행 시 Capacitor Android 프로젝트를 만들고
`bundleRelease`(unsigned `.aab`)와 `assembleDebug`(디버그 서명 `.apk`)를 빌드해 아티팩트 `star-grow-aab`, `star-grow-apk`로 올립니다.

- `android-patch/apply.sh`: `VIBRATE` 권한 추가 + WebView 자동재생 허용(`setMediaPlaybackRequiresUserGesture(false)`)
- `android-icons/res`: `www/release/icon-512.png`에서 생성한 런처 아이콘(mipmap 5밀도, 적응형 아이콘 foreground 포함). 재생성: `python3 scripts/make_icons.py`
- `docs/`: GitHub Pages (`main` / `/docs`) 문서 — 개인정보처리방침
- `store-assets/icon-512.png`: Play Console 등록용 아이콘
