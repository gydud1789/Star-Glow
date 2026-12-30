#!/usr/bin/env python3
"""docs/play/index.html (원스토어 Web · AI Games 배포용) 빌드 스크립트.

www/ 의 최신 게임 코드(index.html · css/style.css · js/*.js)를 한 파일로 합치고,
원스토어 H5 Game SDK v1.2.0 연동 + 초기 로딩 경량화(무거운 스프라이트 지연 로드,
가벼운 아이콘/로비 이미지, BGM preload=none)를 적용해 docs/play/index.html 을 만든다.

· AdMob 래퍼(js/ads.js)는 Android 네이티브 전용이므로 docs/play 에는 넣지 않는다.
· 사용: python3 scripts/build_play.py   (저장소 루트에서 실행)
"""
import pathlib
import re
import sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
WWW = ROOT / "www"
OUT = ROOT / "docs" / "play" / "index.html"

ONESTORE_SDK = """<!-- 원스토어 H5 Game SDK v1.2.0 (Web · AI Games) : createSDK → initializeAsync → setLoadingProgress → startGameAsync -->
<script type="module">
  import { createSDK } from "https://h5sdk.onestore.net/lib/v1.2.0/onestore-h5-sdk.min.js";
  const oneSdk = createSDK();
  const oneBridge = { sdk: oneSdk, supported: false, ready: false, info: null };
  window.__onestore = oneBridge;
  (async () => {
    try {
      const info = await oneSdk.initializeAsync();
      if (!info || info.err) return; // 원스토어 호스트 밖(일반 브라우저)에서는 SDK 없이 그대로 실행
      oneBridge.supported = true;
      oneBridge.info = info;
      oneSdk.on("pause", () => window.dispatchEvent(new Event("onestore-pause")));
      oneSdk.on("resume", () => window.dispatchEvent(new Event("onestore-resume")));
      oneSdk.on("exit", () => window.dispatchEvent(new Event("onestore-exit")));
      oneSdk.setLoadingProgress(60);
      const finish = async () => {
        oneSdk.setLoadingProgress(100);
        try {
          await oneSdk.startGameAsync();
          oneBridge.ready = true;
          window.dispatchEvent(new Event("onestore-ready"));
        } catch (e) { console.warn("[onestore] startGameAsync 실패", e && e.reason, e && e.message); }
      };
      if (document.readyState === "complete") finish();
      else window.addEventListener("load", finish, { once: true });
    } catch (e) {
      console.warn("[onestore] initializeAsync 실패", e && e.reason, e && e.message);
    }
  })();
</script>
"""

ONESTORE_EVENTS = """
// 원스토어 Web SDK 이벤트 — 광고·앱 전환 시 일시정지/복귀
window.addEventListener("onestore-pause", () => { appInBackground = true; pauseAllAudio(); });
window.addEventListener("onestore-resume", () => { appInBackground = false; syncBgm(); });
window.addEventListener("onestore-exit", () => { try { pauseAllAudio(); } catch (e) {} });
"""


def patch_render(js: str) -> str:
    """무거운 스프라이트(행성 22장·성운·회복 코어)를 문서 load 이후에 내려받도록 변경."""
    old1 = 'const healCoreImg = new Image();\nhealCoreImg.src = "heal-core.png";\n'
    new1 = 'const healCoreImg = new Image();\n'
    old2 = 'const NEBULA_IMG = new Image();\nNEBULA_IMG.src = "horsehead.png";\n'
    new2 = 'const NEBULA_IMG = new Image();\n'
    old3 = (
        'const PLANET_IMGS = {};\n'
        'for (let i = 0; i < 21; i++) {\n'
        '  const img = new Image();\n'
        '  img.src = `planets/s${i}.png`;\n'
        '  PLANET_IMGS[i] = img;\n'
        '}\n'
        '// 🌌 23단계 안드로메다 은하 실사 나선은하 스프라이트 (512px RGBA 투명 누끼)\n'
        'const GALAXY_IMG = new Image();\n'
        'GALAXY_IMG.src = "planets/s22.png";\n'
    )
    new3 = (
        'const PLANET_IMGS = {};\n'
        'for (let i = 0; i < 21; i++) PLANET_IMGS[i] = new Image();\n'
        '// 🌌 23단계 안드로메다 은하 실사 나선은하 스프라이트 (512px RGBA 투명 누끼)\n'
        'const GALAXY_IMG = new Image();\n'
        '// 무거운 스프라이트(행성 22장·성운·회복코어)는 문서 load 이벤트 이후에 내려받아 초기 로딩을 막지 않는다\n'
        'function preloadSprites() {\n'
        '  for (let i = 0; i < 21; i++) if (!PLANET_IMGS[i].src) PLANET_IMGS[i].src = `planets/s${i}.png`;\n'
        '  if (!GALAXY_IMG.src) GALAXY_IMG.src = "planets/s22.png";\n'
        '  if (!healCoreImg.src) healCoreImg.src = "heal-core.png";\n'
        '  if (!NEBULA_IMG.src) NEBULA_IMG.src = "horsehead.png";\n'
        '}\n'
        'if (document.readyState === "complete") setTimeout(preloadSprites, 0);\n'
        'else window.addEventListener("load", () => setTimeout(preloadSprites, 0), { once: true });\n'
    )
    for old, new in ((old1, new1), (old2, new2), (old3, new3)):
        if old not in js:
            sys.exit("build_play: render.js 패치 대상 코드를 찾지 못했습니다:\n" + old[:80])
        js = js.replace(old, new, 1)
    return js


def patch_audio(js: str) -> str:
    anchor = ('if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {\n'
              '  window.Capacitor.Plugins.App.addListener("appStateChange", ({ isActive }) => {\n'
              '    appInBackground = !isActive;\n'
              '    if (isActive) syncBgm();\n'
              '    else { openAutoPauseOnBackground(); pauseAllAudio(); }\n'
              '  });\n'
              '}\n')
    if anchor not in js:
        sys.exit("build_play: audio.js 패치 대상(앱 상태 리스너)을 찾지 못했습니다")
    return js.replace(anchor, anchor + ONESTORE_EVENTS, 1)


def main() -> None:
    html = (WWW / "index.html").read_text(encoding="utf-8")
    css = (WWW / "css" / "style.css").read_text(encoding="utf-8")
    # 인라인 CSS는 index.html 기준 경로로 되돌린다 (css/ → 루트)
    css = css.replace('url("../nebula-bg.jpg")', 'url("nebula-bg.jpg")')

    if '<link rel="stylesheet" href="css/style.css" />' not in html:
        sys.exit("build_play: index.html 의 css 링크를 찾지 못했습니다")
    html = html.replace('<link rel="stylesheet" href="css/style.css" />', "<style>\n" + css + "\n</style>", 1)

    # 경량 에셋 + 지연 로딩
    reps = [
        ('<img src="release/icon-512.png" alt="행성 키우기">',
         '<img src="release/icon-256.webp" alt="행성 키우기" decoding="async">'),
        ('<audio id="bgmLobby" src="bgm-lobby.mp3" loop preload="auto"></audio>',
         '<audio id="bgmLobby" src="bgm-lobby.mp3" loop preload="none"></audio>'),
        ('<audio id="bgmSpace" src="bgm-space.mp3" loop preload="auto"></audio>',
         '<audio id="bgmSpace" src="bgm-space.mp3" loop preload="none"></audio>'),
        ('<img class="lobby-planet" src="planets/s6.png" alt="지구">',
         '<img class="lobby-planet" src="planets/s6-lobby.webp" alt="지구" loading="lazy" decoding="async">'),
    ]
    for old, new in reps:
        if old not in html:
            sys.exit("build_play: index.html 패치 대상이 없습니다: " + old[:60])
        html = html.replace(old, new, 1)

    order = ["data.js", "audio.js", "render.js", "engine.js", "ui.js", "meta.js", "meta-ui.js", "boss.js"]
    scripts = []
    for name in order:
        src = (WWW / "js" / name).read_text(encoding="utf-8")
        if name == "render.js":
            src = patch_render(src)
        if name == "audio.js":
            src = patch_audio(src)
        # 분리 파일과 같은 스크립트 실행 순서·스코프 의미를 유지하려고 파일마다 인라인 <script> 를 따로 둔다
        scripts.append(f"<script>\n// ===== js/{name} =====\n" + src + "\n</script>\n")

    # 기존 개별 <script src="js/..."> 태그(ads.js 포함)를 모두 제거하고 인라인 스크립트로 대체
    html = re.sub(r'<script src="js/[^"]+"></script>\n?', "", html)
    if "</body>" not in html:
        sys.exit("build_play: </body> 를 찾지 못했습니다")
    html = html.replace("</body>", "".join(scripts) + "</body>", 1)

    if "</head>" not in html:
        sys.exit("build_play: </head> 를 찾지 못했습니다")
    html = html.replace("</head>", ONESTORE_SDK + "</head>", 1)

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(html, encoding="utf-8")
    print(f"built {OUT} ({len(html.encode('utf-8')):,} bytes)")


if __name__ == "__main__":
    main()
