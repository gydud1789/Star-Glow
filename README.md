# Star Grow · 행성 키우기

작은 소행성에서 시작해 안드로메다 은하까지 23단계 천체를 흡수해 성장하는 서바이벌 게임의 Android(Capacitor) 패키지입니다.

- 패키지 ID: `com.monodesk.stargrow` · 앱 이름: `Star Grow`
- 웹 앱 루트: `www/` — 2.0 분리 구조 (`index.html`, `css/style.css`, `js/*.js` 9개)
- 개인정보처리방침: https://gydud1789.github.io/Star-Glow/privacy-policy.html
- 원스토어 Web(AI Games) 실행 페이지: https://gydud1789.github.io/Star-Glow/play/ (`docs/play/index.html`, 원스토어 H5 Game SDK v1.2.0·IAA/IAP 연동 단일 파일 빌드 — `www/`와 별도 관리)

## 소스 구조 (`www/`)

| 파일 | 역할 |
| --- | --- |
| `index.html` | 로비·HUD·모달·스킬 버튼 등 마크업 (스크립트 9개 로드) |
| `css/style.css` | 전체 스타일 (반응형·라이트/다크·스킬 버튼·2.5D 이펙트) |
| `js/data.js` | 천체 23단계, 스킬/각성/특성, 액티브 스킬 4종(`ACTIVE_SKILLS`)·강화 비용 |
| `js/audio.js` | SFX·BGM |
| `js/render.js` | 캔버스 렌더 (천체·이펙트·Lv.10 시그니처 연출) |
| `js/engine.js` | 게임 상태·성장(레벨업)·충돌·액티브 2슬롯·별조각·시작 설정 |
| `js/ads.js` | AdMob 래퍼 (`window.GameAds`, Android Capacitor 네이티브 전용) |
| `js/ui.js` | HUD·모달·상점·도감·로비 UI, 스킬 버튼/키보드 입력 |
| `js/meta.js` | 메타 진행 (스킨 10종·7일 출석·일일 미션·업적/칭호·오늘의 모드) |
| `js/meta-ui.js` | 메타 UI (스킨 상점·출석·미션·업적 패널) |
| `js/boss.js` | 난이도 노말/하드/헬 + 5레벨 보스전 (고정 피해·약점 링) |

## 출시(정식) 설정 — `www/js/engine.js` 상단

- `START_STAGE = 0` — Lv.1(소행성)에서 시작
- `TEST_GOD_MODE = false` — 플레이어 무적 해제 (피격 데미지 정상 적용)
- 액티브 4종 기본 해금/비용 (`js/data.js` `unlockCost`): `supernova` 초신성 0(무료 해금) · `singularity` 특이점 60 · `meteor` 유성우 150 · `collapse` 차원 붕괴 300 별조각
  - 첫 실행 시 `activeUnlocked = ["supernova"]`, 슬롯 1에 초신성 장착, 슬롯 2는 비어 있음(다른 스킬을 해금하면 자동 장착)
- `RUN_SHARD_CAP = 50` — 한 판 별조각 획득 상한

> 테스트 빌드에서만 `START_STAGE`·`TEST_GOD_MODE` 를 잠시 바꿔 쓰고, 커밋 전에는 반드시 위 정식값으로 되돌립니다.

## 2.0 기능 요약 (2026-12-31 기준)

- **별조각**: 한 판 상한 50개 · 흡수 60회마다 1개(초반 완만), Lv.22/Lv.26 진화 보너스
- **액티브 스킬 4종** (각 Lv.1~10, Lv.5·Lv.10 강화)
  - 💥 초신성 폭발 [생존] — 단발 360° 정화(0.48 / 0.65 / 0.95초) + 넉백 (무적·회복·2연타 삭제)
  - 🌀 특이점 흡입 [파밍] — EXP 2배 폭풍 흡입 (Lv.10에서 위험 천체 견인 제거)
  - ☄️ 유성우 폭격 [극딜] — 보스·대형 천체 집중 폭격 (Lv.5 황금 유성 1발, Lv.10 3발)
  - 🌌 차원 붕괴 [시간정지] — 위험 천체 0.05× 초감속 + 충돌 무시·관통
- **액티브 2슬롯 동시 장착**: 슬롯별 독립 쿨타임, 같은 스킬 선택 시 두 슬롯 스왑, 빈 슬롯 2에 새 스킬 자동 장착, `Space`(슬롯 1) / `Q`(슬롯 2)
- **인게임 스킬 버튼**: 왼쪽 아래 세로 2개 배치, `READY`/남은 초 표시, 멀티터치 드래그(`movePointerId`)와 분리되어 손가락 드래그 중에도 발동
- **Lv.10 만렙 2.5D 시그니처 이펙트** 4종
- **메타**: 스킨 10종, 7일 출석, 일일 미션, 업적·칭호, 오늘의 모드
- **난이도**: 노말/하드/헬 + 5레벨 보스전 (고정 피해 · 약점 링)

## 빌드
GitHub Actions(`.github/workflows/build-aab.yml`)가 main 푸시 또는 수동 실행 시 Capacitor Android 프로젝트를 만들고
`bundleRelease`(unsigned `.aab`)와 `assembleDebug`(디버그 서명 `.apk`)를 빌드해 아티팩트 `star-grow-aab`, `star-grow-apk`로 올립니다.

- `android-patch/apply.sh`: `VIBRATE`·`AD_ID` 권한, AdMob `com.google.android.gms.ads.APPLICATION_ID` 메타데이터
  (`ca-app-pub-4343922005587736~1983544663`), WebView 자동재생 허용(`setMediaPlaybackRequiresUserGesture(false)`), `minSdk 24` / `compileSdk·targetSdk 36`
- `android-icons/res`: `www/release/icon-512.png`에서 생성한 런처 아이콘(mipmap 5밀도, 적응형 아이콘 foreground 포함). 재생성: `python3 scripts/make_icons.py`
- `docs/`: GitHub Pages (`main` / `/docs`) 문서 — 개인정보처리방침 · `app-ads.txt`
- `store-assets/icon-512.png`: Play Console 등록용 아이콘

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
