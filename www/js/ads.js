/* ============================================================================
 * 행성 키우기 · 광고 래퍼 (Google AdMob · Android Capacitor 네이티브 전용)
 * ----------------------------------------------------------------------------
 * · Android 앱(Capacitor.isNativePlatform() === true)에서만
 *   @capacitor-community/admob 6.x 플러그인을 호출한다.
 * · 웹 브라우저 / 원스토어 Web(AI Games) H5 에서는 아무 것도 하지 않는다.
 *   (원스토어 H5 Game SDK 이벤트 훅과 기존 광고 버튼 폴백 동작은 그대로 유지)
 *
 * ■ 테스트 광고 / 무효 트래픽 방지 스위치
 *   USE_TEST_ADS = false → release 빌드 기본값. 실제 AdMob 광고 단위(AD_UNITS)로 요청
 *                          (모든 광고 요청에 isTesting: false 를 명시)
 *   USE_TEST_ADS = true  → 디버그·검증 빌드. Google 공식 테스트 광고 단위로 요청
 *                          (isTesting: true → 플러그인이 Google 테스트 광고 ID 사용)
 *   TESTING_DEVICE_IDS    → 실제 광고 단위 그대로 두고 특정 기기만 테스트 광고로 보고 싶을 때
 *                          adb logcat 에 찍히는 기기 해시 ID
 *                          ("Use RequestConfiguration.Builder().setTestDeviceIds(...)") 를 넣는다.
 *                          값이 있을 때만 initializeForTesting: true 로 초기화한다.
 * ========================================================================== */
(function () {
  "use strict";

  // ── 설정 ──────────────────────────────────────────────────────────────────
  const USE_TEST_ADS = false;
  const TESTING_DEVICE_IDS = [];

  const APP_ID = "ca-app-pub-4343922005587736~1983544663"; // 행성 키우기 (com.monodesk.stargrow)
  const AD_UNITS = {
    banner: "ca-app-pub-4343922005587736/5539646295",       // StarGrow_Banner
    interstitial: "ca-app-pub-4343922005587736/6661156271", // StarGrow_Interstitial
    rewarded: "ca-app-pub-4343922005587736/9095747922",     // StarGrow_Rewarded
  };
  // Google 공식 샘플 테스트 광고 단위 (USE_TEST_ADS = true 일 때만 사용)
  const TEST_AD_UNITS = {
    banner: "ca-app-pub-3940256099942544/6300978111",
    interstitial: "ca-app-pub-3940256099942544/1033173712",
    rewarded: "ca-app-pub-3940256099942544/5224354917",
  };

  // Android Capacitor 네이티브 앱에서만 AdMob 사용
  const isNative = !!(
    window.Capacitor &&
    typeof window.Capacitor.isNativePlatform === "function" &&
    window.Capacitor.isNativePlatform()
  );
  const admob = (isNative && window.Capacitor.Plugins && window.Capacitor.Plugins.AdMob) || null;
  const enabled = !!(isNative && admob);

  let initPromise = null;
  let initialized = false;
  let bannerState = "none"; // none | shown | hidden
  let rewardWaiter = null;
  let interstitialWaiter = null;

  const unit = (kind) => (USE_TEST_ADS ? TEST_AD_UNITS[kind] : AD_UNITS[kind]);
  const isTesting = () => !!USE_TEST_ADS;

  function init() {
    if (!enabled) return Promise.resolve(false);
    if (initPromise) return initPromise;
    initPromise = (async () => {
      try {
        await admob.initialize({
          initializeForTesting: TESTING_DEVICE_IDS.length > 0,
          testingDevices: TESTING_DEVICE_IDS,
        });
        // 보상형: 보상 획득 / 닫힘
        await admob.addListener("onRewardedVideoAdReward", () => {
          if (rewardWaiter) rewardWaiter(true);
        });
        await admob.addListener("onRewardedVideoAdDismissed", () => {
          if (rewardWaiter) rewardWaiter(false);
        });
        // 전면: 닫힘
        await admob.addListener("interstitialAdDismissed", () => {
          if (interstitialWaiter) interstitialWaiter();
        });
        initialized = true;
        return true;
      } catch (e) {
        console.warn("[ads] AdMob initialize 실패", e);
        initPromise = null; // 다음 호출 때 재시도
        return false;
      }
    })();
    return initPromise;
  }

  // ── 배너 ──────────────────────────────────────────────────────────────────
  function showBanner() {
    if (!enabled || !initialized || bannerState === "shown") return Promise.resolve();
    const resume = bannerState === "hidden";
    const req = resume
      ? admob.resumeBanner()
      : admob.showBanner({
          adId: unit("banner"),
          adSize: "ADAPTIVE_BANNER",
          position: "BOTTOM_CENTER",
          margin: 0,
          isTesting: isTesting(),
        });
    return Promise.resolve(req)
      .then(() => { bannerState = "shown"; })
      .catch((e) => {
        console.warn("[ads] 배너 표시 실패", e);
        bannerState = resume ? "hidden" : "none";
      });
  }

  function hideBanner() {
    if (!enabled || !initialized || bannerState !== "shown") return Promise.resolve();
    return admob.hideBanner()
      .then(() => { bannerState = "hidden"; })
      .catch((e) => { console.warn("[ads] 배너 숨김 실패", e); });
  }

  function setBannerVisible(visible) {
    if (!enabled || !initialized) return Promise.resolve();
    return visible ? showBanner() : hideBanner();
  }

  function removeBanner() {
    if (!enabled || !initialized || bannerState === "none") return Promise.resolve();
    bannerState = "none";
    return admob.removeBanner().catch((e) => { console.warn("[ads] 배너 제거 실패", e); });
  }

  // ── 전면 광고 ─────────────────────────────────────────────────────────────
  // 광고가 실제로 표시되어 닫힐 때 resolve(true). 로드 실패·미표시 시 resolve(false).
  function showInterstitial() {
    if (!enabled) return Promise.resolve(false);
    return init().then(async (ok) => {
      if (!ok) return false;
      try {
        await admob.prepareInterstitial({ adId: unit("interstitial"), isTesting: isTesting() });
      } catch (e) {
        console.warn("[ads] 전면 광고 로드 실패", e);
        return false;
      }
      return new Promise((resolve) => {
        let done = false;
        const finish = (shown) => {
          if (done) return;
          done = true;
          interstitialWaiter = null;
          clearTimeout(timer);
          resolve(shown);
        };
        const timer = setTimeout(() => finish(true), 120000);
        interstitialWaiter = () => finish(true);
        admob.showInterstitial().catch((e) => {
          console.warn("[ads] 전면 광고 표시 실패", e);
          finish(false);
        });
      });
    });
  }

  // ── 보상형 광고 ───────────────────────────────────────────────────────────
  // 광고 끝까지 보고 보상을 받았을 때만 resolve(true). 조기 닫힘·로드 실패 시 resolve(false).
  function showRewarded() {
    if (!enabled) return Promise.resolve(false);
    return init().then(async (ok) => {
      if (!ok) return false;
      try {
        await admob.prepareRewardVideoAd({ adId: unit("rewarded"), isTesting: isTesting() });
      } catch (e) {
        console.warn("[ads] 보상형 광고 로드 실패", e);
        return false;
      }
      return new Promise((resolve) => {
        let done = false;
        const finish = (earned) => {
          if (done) return;
          done = true;
          rewardWaiter = null;
          clearTimeout(timer);
          resolve(earned);
        };
        const timer = setTimeout(() => finish(false), 120000);
        rewardWaiter = finish;
        admob.showRewardVideoAd()
          .then((reward) => { if (reward) finish(true); })
          .catch((e) => {
            console.warn("[ads] 보상형 광고 표시 실패", e);
            finish(false);
          });
      });
    });
  }

  window.GameAds = {
    isNative: () => enabled,
    init,
    showBanner,
    hideBanner,
    setBannerVisible,
    removeBanner,
    showInterstitial,
    showRewarded,
    config: { USE_TEST_ADS, TESTING_DEVICE_IDS, APP_ID, AD_UNITS, TEST_AD_UNITS },
  };
})();
