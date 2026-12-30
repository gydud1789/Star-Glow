// 행성 키우기 · 사운드 — AudioContext SFX · BGM(lobby/space) 제어 · 백그라운드/앱 상태 변화 처리
let sfxOn = localStorage.getItem("sg2_sfx") !== "off";
let vibOn = localStorage.getItem("sg2_vib") !== "off";
let audioCtx = null;
function tone(f1, f2, dur, type = "sine", vol = 0.09) {
  if (!sfxOn) return;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  try {
    if (!audioCtx) audioCtx = new AC();
    if (audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
    const now = audioCtx.currentTime;
    const o = audioCtx.createOscillator();
    const g = audioCtx.createGain();
    o.type = type;
    o.frequency.setValueAtTime(f1, now);
    o.frequency.exponentialRampToValueAtTime(Math.max(20, f2), now + dur);
    g.gain.setValueAtTime(vol, now);
    g.gain.exponentialRampToValueAtTime(0.001, now + dur);
    o.connect(g); g.connect(audioCtx.destination);
    o.start(now); o.stop(now + dur + 0.02);
  } catch (e) {}
}
function playEat(stage) {
  const f = 220 + stage * 35;
  tone(f, f * 1.65, 0.11, "triangle", 0.11);
}
function playEvolve() {
  [261, 329, 392, 523, 659].forEach((f, i) => {
    setTimeout(() => tone(f, f * 1.03, 0.34, "triangle", 0.15), i * 65);
  });
}
function playHit() {
  tone(160, 48, 0.25, "sawtooth", 0.14);
}

let bgmOn = localStorage.getItem("sg2_bgm") !== "off";
const bgmEl = document.getElementById("bgmSpace");
const bgmLobbyEl = document.getElementById("bgmLobby");
if (bgmEl) bgmEl.volume = 0.55;
if (bgmLobbyEl) bgmLobbyEl.volume = 0.55;
let appInBackground = false;
function pauseAllAudio() {
  if (bgmEl) bgmEl.pause();
  if (bgmLobbyEl) bgmLobbyEl.pause();
  if (audioCtx && audioCtx.state === "running") audioCtx.suspend().catch(() => {});
}
function syncBgm() {
  const active = bgmOn && !document.hidden && !appInBackground;
  if (active) {
    if (currentBgmMode === "lobby") {
      if (bgmEl) bgmEl.pause();
      if (bgmLobbyEl && bgmLobbyEl.paused) bgmLobbyEl.play().catch(() => {});
    } else {
      if (bgmLobbyEl) bgmLobbyEl.pause();
      if (bgmEl && bgmEl.paused) bgmEl.play().catch(() => {});
    }
    if (audioCtx && audioCtx.state === "suspended") audioCtx.resume().catch(() => {});
  } else {
    pauseAllAudio();
  }
  const bb = document.getElementById("bgmBtn");
  if (bb) bb.textContent = bgmOn ? "🎵" : "🔕";
}
let currentBgmMode = "lobby";
function switchBgm(mode) {
  currentBgmMode = mode;
  const lobbyEl = document.getElementById("bgmLobby");
  const gameEl = document.getElementById("bgmSpace");
  if (!lobbyEl || !gameEl) return;
  lobbyEl.volume = 0.55;
  gameEl.volume = 0.55;
  if (!bgmOn || document.hidden || appInBackground) { pauseAllAudio(); return; }
  if (mode === "lobby") {
    gameEl.pause();
    if (lobbyEl.paused) lobbyEl.play().catch(()=>{});
  } else {
    lobbyEl.pause();
    if (gameEl.paused) gameEl.play().catch(()=>{});
  }
}
// BGM 토글 & 백그라운드 자동 정지
const bgmBtnEl = document.getElementById("bgmBtn");
if (bgmBtnEl) {
  bgmBtnEl.textContent = bgmOn ? "🎵" : "🔕";
  bgmBtnEl.addEventListener("click", () => {
    bgmOn = !bgmOn;
    localStorage.setItem("sg2_bgm", bgmOn ? "on" : "off");
    syncBgm();
  });
}
document.addEventListener("visibilitychange", () => {
  appInBackground = document.hidden;
  if (document.hidden) { openAutoPauseOnBackground(); pauseAllAudio(); }
  else syncBgm();
});
window.addEventListener("pagehide", () => { appInBackground = true; openAutoPauseOnBackground(); pauseAllAudio(); });
window.addEventListener("pageshow", () => { appInBackground = document.hidden; syncBgm(); });
if (window.Capacitor && window.Capacitor.Plugins && window.Capacitor.Plugins.App) {
  window.Capacitor.Plugins.App.addListener("appStateChange", ({ isActive }) => {
    appInBackground = !isActive;
    if (isActive) syncBgm();
    else { openAutoPauseOnBackground(); pauseAllAudio(); }
  });
}
[bgmLobbyEl, bgmEl].forEach(el => {
  if (!el) return;
  el.addEventListener("ended", () => {
    if (bgmOn && !document.hidden && !appInBackground) {
      el.currentTime = 0;
      el.play().catch(() => {});
    }
  });
});
["touchstart", "pointerdown", "click"].forEach(ev => {
  document.addEventListener(ev, () => {
    appInBackground = document.hidden;
    if (bgmOn && !document.hidden) {
      const cur = currentBgmMode === "lobby" ? bgmLobbyEl : bgmEl;
      if (cur && cur.paused) syncBgm();
    }
  }, { passive: true });
});

// 스플래시/로비 진입 시 하이톤 로비 BGM 자동 재생 (첫 터치 폴백 포함)
switchBgm("lobby");
const unlockLobbyAudio = () => {
  if (currentBgmMode === "lobby" && bgmOn) switchBgm("lobby");
};
window.addEventListener("pointerdown", unlockLobbyAudio, { once: true });

