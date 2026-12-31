// 행성 키우기 · 4단계 — 난이도 3단계(노말/하드/헬) + 5레벨 보스전(코어 오브 · 패턴 · 보스 HP 바)
// 저장 키:
//   sg2_diff_unlocked  (JSON 배열, 기본 ["normal"])
//   sg2_diff_sel       (문자열, 기본 "normal")
//   sg2_diff_cleared   (JSON 배열 — 난이도별 클리어 기록, hell_clear 업적 판정용)
const BOSS = (function () {
  // ===================== 1. 난이도 데이터 =====================
  const DIFFS = [
    { id: "normal", icon: "🟢", name: "노말", enName: "Normal",
      desc: "기본 밸런스 · 별조각 ×1", enDesc: "Standard balance · Shards ×1",
      shardMul: 1.0, enemySpeedMul: 1.0, dmgMul: 1.0, bhRateMul: 1.0, bossHpMul: 1.0, bossCdMul: 1.0 },
    { id: "hard", icon: "🟠", name: "하드", enName: "Hard",
      desc: "적 속도 1.22× · 피해 1.25× · 보스 HP 1.45× · 보스 공격 0.88× 간격 · 별조각 ×1.4",
      enDesc: "Enemy speed 1.22× · Damage 1.25× · Boss HP 1.45× · Boss cadence 0.88× · Shards ×1.4",
      shardMul: 1.4, enemySpeedMul: 1.22, dmgMul: 1.25, bhRateMul: 1.35, bossHpMul: 1.45, bossCdMul: 0.88 },
    { id: "hell", icon: "🔴", name: "헬", enName: "Hell",
      desc: "적 속도 1.42× · 피해 1.50× · 보스 HP 1.90× · 보스 공격 0.75× 간격 · 별조각 ×1.8",
      enDesc: "Enemy speed 1.42× · Damage 1.50× · Boss HP 1.90× · Boss cadence 0.75× · Shards ×1.8",
      shardMul: 1.8, enemySpeedMul: 1.42, dmgMul: 1.50, bhRateMul: 1.65, bossHpMul: 1.90, bossCdMul: 0.75 }
  ];
  const K_UNLOCK = "sg2_diff_unlocked", K_SEL = "sg2_diff_sel", K_CLEAR = "sg2_diff_cleared";
  let unlocked = ["normal"];
  let selectedId = "normal";
  let cleared = [];
  let runDiff = null;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function isKo() { return (typeof appLang === "undefined" ? "ko" : appLang) === "ko"; }
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function fmtMul(v) { return String(Math.round(v * 100) / 100); }
  function diffById(id) { return DIFFS.find(d => d.id === id) || null; }
  function selectedDef() { return diffById(selectedId) || DIFFS[0]; }
  function curDef() { return runDiff || selectedDef(); }

  function loadDiff() {
    try {
      const raw = JSON.parse(lsGet(K_UNLOCK) || "null");
      if (Array.isArray(raw)) {
        const v = raw.filter(id => DIFFS.some(d => d.id === id));
        if (!v.includes("normal")) v.unshift("normal");
        unlocked = Array.from(new Set(v));
      }
    } catch (e) { unlocked = ["normal"]; }
    const rs = lsGet(K_SEL);
    selectedId = (rs && unlocked.includes(rs)) ? rs : "normal";
    try {
      const rc = JSON.parse(lsGet(K_CLEAR) || "null");
      if (Array.isArray(rc)) cleared = Array.from(new Set(rc.filter(id => DIFFS.some(d => d.id === id))));
    } catch (e) { cleared = []; }
  }
  loadDiff();

  function isUnlocked(id) { return unlocked.includes(id); }
  function isHellCleared() { return cleared.includes("hell"); }
  function getSelectedId() { return selectedId; }
  function getCleared() { return cleared.slice(); }
  function getUnlocked() { return unlocked.slice(); }
  function unlockDiff(id) {
    if (!diffById(id) || unlocked.includes(id)) return false;
    unlocked.push(id);
    lsSet(K_UNLOCK, JSON.stringify(unlocked));
    return true;
  }
  function selectDiff(id) {
    if (!diffById(id) || !unlocked.includes(id)) return false;
    selectedId = id;
    lsSet(K_SEL, id);
    updateDiffUI();
    return true;
  }
  function enemySpeedMul() { return curDef().enemySpeedMul; }
  function dmgMul() { return curDef().dmgMul; }
  function bhRateMul() { return curDef().bhRateMul; }
  function bossHpMul() { return curDef().bossHpMul; }
  function bossCdMul() { return curDef().bossCdMul; }
  function shardMul() { return curDef().shardMul; }

  // ===================== 2. 난이도 UI =====================
  let toastTimer = null;
  function showToast(text) {
    const node = document.getElementById("lobbyToast");
    if (!node) return;
    node.textContent = text;
    node.style.display = "block";
    if (node.classList) node.classList.add("show");
    if (toastTimer) clearTimeout(toastTimer);
    toastTimer = setTimeout(() => {
      node.style.display = "none";
      if (node.classList) node.classList.remove("show");
      toastTimer = null;
    }, 2400);
  }
  function unlockConditionText(id) {
    const ko = isKo();
    if (id === "hard") return ko ? "🔒 하드 잠김 — 노말에서 Lv.22(블랙홀) 도달 시 해금!" : "🔒 Hard locked — Reach Lv.22 (Black Hole) on Normal!";
    if (id === "hell") return ko ? "🔒 헬 잠김 — 하드에서 Lv.22(블랙홀) 도달 시 해금!" : "🔒 Hell locked — Reach Lv.22 (Black Hole) on Hard!";
    return "";
  }
  function updateHudDiffBadge() {
    const badge = document.getElementById("hudDiffBadge");
    if (!badge) return;
    const inRun = (typeof playing !== "undefined") && playing;
    if (!inRun) { badge.style.display = "none"; badge.textContent = ""; return; }
    const d = curDef();
    let dailyMul = 1;
    try { const tm = (typeof META !== "undefined") ? META.getRunMode() : null; dailyMul = tm ? (tm.shardMul || 1) : 1; } catch (e) {}
    const total = Math.round(d.shardMul * dailyMul * 100) / 100;
    badge.style.display = "inline-flex";
    badge.textContent = `${d.icon} ${isKo() ? d.name : d.enName} · ✦×${fmtMul(total)}`;
  }
  function updateDiffUI() {
    const ko = isKo();
    for (const d of DIFFS) {
      const node = document.getElementById(diffBtnId(d.id));
      if (!node) continue;
      const unl = unlocked.includes(d.id);
      const sel = selectedId === d.id;
      node.textContent = unl ? `${d.icon} ${ko ? d.name : d.enName}` : `🔒 ${ko ? d.name : d.enName}`;
      if (node.classList) { node.classList.toggle("active", sel); node.classList.toggle("locked", !unl); }
      if (node.setAttribute) node.setAttribute("aria-pressed", sel ? "true" : "false");
    }
    const desc = document.getElementById("lobbyDiffDesc");
    if (desc) {
      const d = selectedDef();
      desc.textContent = ko ? `${d.icon} ${d.name} — ${d.desc}` : `${d.icon} ${d.enName} — ${d.enDesc}`;
    }
    updateHudDiffBadge();
  }
  function diffBtnId(id) { return id === "normal" ? "diffNormalBtn" : (id === "hard" ? "diffHardBtn" : "diffHellBtn"); }
  function bindDiffChips() {
    for (const d of DIFFS) {
      const node = document.getElementById(diffBtnId(d.id));
      if (!node || !node.addEventListener) continue;
      node.addEventListener("click", () => {
        if (unlocked.includes(d.id)) {
          if (selectedId !== d.id) {
            selectDiff(d.id);
            try { if (typeof tone === "function") tone(560, 880, 0.1, "triangle", 0.1); } catch (e) {}
            try { if (typeof haptic === "function") haptic(8); } catch (e) {}
          } else updateDiffUI();
        } else {
          showToast(unlockConditionText(d.id));
          try { if (typeof tone === "function") tone(220, 150, 0.14, "square", 0.07); } catch (e) {}
          try { if (typeof haptic === "function") haptic(10); } catch (e) {}
        }
      });
    }
  }

  // ===================== 3. 보스 데이터 =====================
  // 패턴: dash(돌진 예고선) / barrage(원형 탄막) / ring(확장 화염 링) / gravity(중력 흡입) / galaxy(중력 파동 + 소환)
  const BOSS_DEFS = [
    { id: "comet", level: 5, icon: "☄️", name: "거대 혜성 군주", enName: "Great Comet Lord",
      baseHp: 250, rewardShards: 5, rewardHp: 15, r: 26, touchDmg: 8, pattern: "dash", patternCd: 4.6,
      color: "#fb923c", color2: "#fde047",
      patternKo: "돌진 예고선 → 고속 돌진", patternEn: "Telegraphed high-speed dash" },
    { id: "gas", level: 10, icon: "🌪️", name: "폭주 가스 거인", enName: "Rampaging Gas Giant",
      baseHp: 500, rewardShards: 8, rewardHp: 20, r: 52, touchDmg: 11, pattern: "barrage", patternCd: 4.0,
      color: "#c084fc", color2: "#f472b6",
      patternKo: "원형 파편 탄막 방출", patternEn: "Circular debris barrage" },
    { id: "flare", level: 15, icon: "☀️", name: "초거성 플레어", enName: "Supergiant Flare",
      baseHp: 1000, rewardShards: 12, rewardHp: 25, r: 280, touchDmg: 31, pattern: "beam", patternCd: 4.4,
      color: "#fbbf24", color2: "#f97316",
      patternKo: "예고 후 십자 플레어 빔", patternEn: "Telegraphed cross flare beams" },
    { id: "twinbh", level: 20, icon: "🕳️", name: "쌍성 블랙홀", enName: "Twin Black Holes",
      baseHp: 400, rewardShards: 18, rewardHp: 30, r: 1600, touchDmg: 17, pattern: "gravity", patternCd: 5.0,
      color: "#c084fc", color2: "#22d3ee",
      patternKo: "주기적 중력 흡입 파동", patternEn: "Periodic gravity suction wave" },
    { id: "andromeda", level: 25, icon: "🌌", name: "안드로메다 은하", enName: "Andromeda Galaxy",
      baseHp: 600, rewardShards: 25, rewardHp: 40, r: 2600, touchDmg: 20, pattern: "galaxy", patternCd: 5.2,
      color: "#fde68a", color2: "#7c3aed",
      patternKo: "중력 파동 + 소환", patternEn: "Gravity waves + summons" }
  ];
  const BOSS_LEVELS = BOSS_DEFS.map(b => b.level);
  function bossDefByLevel(level) { return BOSS_DEFS.find(b => b.level === level) || null; }

  // ===================== 4. 보스 상태 =====================
  let boss = null;
  let orbs = [];        // 황금 코어 오브
  let shots = [];       // 탄막 · 소환수
  let rings = [];       // 충격파 링
  let telegraph = null; // 돌진 예고선
  let spawnedLevels = {};
  let orbTimer = 0;
  let orbCd = 1.4;
  let lastDefeat = null;

  // 🎯 보스전 진행 중 여부 — engine.js의 일반 천체 스폰 중지·정리 판단에 사용
  function isBossActive() { return !!(boss && boss.alive); }

  function resetBossEntities() {
    orbs = []; shots = []; rings = []; telegraph = null; orbTimer = 0;
  }
  function resetBossState() {
    boss = null;
    resetBossEntities();
    spawnedLevels = {};
    updateBossHud(true);
  }

  // ---------- 보스 HP 바 UI ----------
  let _hudSig = "";
  function updateBossHud(force) {
    const bar = document.getElementById("bossHudBar");
    if (!bar) return;
    if (!boss || !boss.alive) {
      bar.style.display = "none";
      const fill0 = document.getElementById("bossHudFill");
      if (fill0) fill0.style.width = "0%";
      _hudSig = "hidden";
      return;
    }
    const ko = isKo();
    const sig = `${boss.level}|${Math.ceil(boss.hp)}|${boss.maxHp}|${ko ? "ko" : "en"}`;
    if (!force && sig === _hudSig) return;
    _hudSig = sig;
    bar.style.display = "flex";
    const pct = Math.max(0, Math.min(100, (boss.hp / Math.max(1, boss.maxHp)) * 100));
    const nm = document.getElementById("bossHudName");
    const hp = document.getElementById("bossHudHp");
    const fill = document.getElementById("bossHudFill");
    const tip = document.getElementById("bossHudTip");
    if (nm) nm.textContent = `Lv.${boss.level} ${boss.def.icon} ${ko ? boss.def.name : boss.def.enName}`;
    if (hp) hp.textContent = `${Math.ceil(boss.hp)} / ${boss.maxHp}`;
    if (fill) fill.style.width = pct.toFixed(1) + "%";
    if (tip) tip.textContent = ko
      ? "황금 코어 오브를 먹거나 ⚡ 액티브 스킬로 공격!"
      : "Eat golden Core Orbs or strike with ⚡ Active skills!";
  }

  // ---------- 스폰 ----------
  function spawnBoss(level) {
    const def = bossDefByLevel(level);
    if (!def) return null;
    if (spawnedLevels[level]) return null; // 같은 판에서 레벨당 1회만
    spawnedLevels[level] = true;
    boss = null;
    resetBossEntities();
    const zoom = Math.max(0.02, camZoom);
    const wHalfW = (W / 2) / zoom - 24, wHalfH = (H / 2) / zoom - 24;
    const pr = getPlayerR();
    const minHalf = Math.min(wHalfW, wHalfH);
    const ang = Math.random() * Math.PI * 2;
    let dist = Math.max(minHalf * 0.72, pr + def.r + 24 / zoom);
    dist = Math.min(dist, minHalf * 0.9);
    let bx = clamp(player.x + Math.cos(ang) * dist, W / 2 - wHalfW + def.r, W / 2 + wHalfW - def.r);
    let by = clamp(player.y + Math.sin(ang) * dist, H / 2 - wHalfH + 40 + def.r, H / 2 + wHalfH - def.r);
    if (Math.hypot(bx - player.x, by - player.y) < pr + def.r + 16 / zoom) {
      bx = clamp(W / 2 + wHalfW - def.r, W / 2 - wHalfW + def.r, W / 2 + wHalfW - def.r);
    }
    const hp = Math.max(1, Math.round(def.baseHp * curDef().bossHpMul));
    boss = {
      def, level, hp, maxHp: hp, x: bx, y: by, r: def.r,
      alive: true, hitFlash: 0, t: 0,
      cd: 1.8 * curDef().bossCdMul, phase: "idle", phaseT: 0,
      dirX: 1, dirY: 0, telDur: 0.85, dashSpeed: 1, dashDur: 1,
      dashSX: bx, dashSY: by, dashTX: bx, dashTY: by, dashHit: false,
      gravDur: 2.4, waveAlt: 0, patternCount: 0, orbit: Math.random() * Math.PI * 2
    };
    orbCd = 1.4 * curDef().bossCdMul;
    orbTimer = 0;
    const ko = isKo();
    // 🎯 보스전 집중: 화면에 남아 있던 일반 천체·블랙홀·안드로메다 은하를 정리(작은 폭발 연출과 함께 제거) — 보스/황금 코어 오브/탄막은 그대로 유지
    if (typeof entities !== "undefined" && entities && entities.length) {
      const victims = entities.slice();
      entities.length = 0;
      const shown = Math.min(victims.length, 12);
      for (let vi = 0; vi < shown; vi++) {
        const en = victims[vi];
        if (!en) continue;
        const st = (typeof STAGES !== "undefined" && STAGES[en.stage]) ? STAGES[en.stage] : null;
        if (st && typeof spawnBurst === "function") spawnBurst(en.x, en.y, 6, st.c1);
      }
      floats.push({
        x: player.x, y: player.y - pr - 30,
        text: ko ? "🎯 보스전 집중! 주변 천체 정리" : "🎯 Boss focus! Field cleared",
        life: 1.8, col: "#fca5a5"
      });
    }
    floats.push({
      x: player.x, y: player.y - pr - 54,
      text: `${def.icon} ${ko ? def.name : def.enName} ${ko ? "출현!" : "appears!"} · Lv.${level}`,
      life: 2.8, col: def.color
    });
    haptic([30, 40, 60]);
    tone(140, 520, 0.4, "sawtooth", 0.13);
    tone(440, 110, 0.45, "triangle", 0.11);
    updateBossHud(true);
    return boss;
  }

  // ---------- 코어 오브 ----------
  function spawnCoreOrbs() {
    if (!boss || !boss.alive) return;
    const zoom = Math.max(0.02, camZoom);
    const orbR = Math.max(15 / zoom, boss.r * 0.28);
    const minHalf = Math.min((W / 2) / zoom - 24, (H / 2) / zoom - 24);
    const orbDist = boss.r + Math.max(orbR * 2.1, minHalf * 0.17);
    const baseAng = Math.random() * Math.PI * 2;
    for (let k = 0; k < 3; k++) {
      const a = baseAng + k * (Math.PI * 2 / 3);
      orbs.push({ ang: a, dist: orbDist, x: boss.x + Math.cos(a) * orbDist, y: boss.y + Math.sin(a) * orbDist, r: orbR, life: 999, spin: 0.95 });
    }
    tone(880, 1320, 0.14, "sine", 0.08);
    haptic(8);
  }

  // ---------- 피해 / 처치 ----------
  function damageBoss(amount, source, fxX, fxY) {
    if (!boss || !boss.alive) return 0;
    const b = boss;
    const dmg = Math.max(1, Math.round(amount));
    b.hp = Math.max(0, b.hp - dmg);
    b.hitFlash = 1;
    const zoom = Math.max(0.02, camZoom);
    const invZ = 1 / zoom;
    const px = fxX === undefined ? b.x : fxX;
    const py = fxY === undefined ? b.y : fxY;
    const ko = isKo();
    if (source === "orb") {
      spawnBurst(px, py, 24, "#fde047");
      spawnBurst(px, py, 12, "#ffffff");
      burstRings.push({ x: px, y: py, r: b.r * 0.25, maxR: Math.max(b.r * 1.5, 70 * invZ), life: 1, col: "#fde047" });
      burstRings.push({ x: px, y: py, r: b.r * 0.18, maxR: Math.max(b.r * 0.9, 40 * invZ), life: 0.9, col: "#ffffff", fill: true });
      tone(660, 1320, 0.16, "triangle", 0.14);
      tone(440, 880, 0.12, "sine", 0.1);
      haptic(20);
      shakeAmt = Math.max(shakeAmt, 7);
      floats.push({ x: px, y: py - b.r * 0.35, text: (ko ? "🎯 약점 치명타! " : "🎯 Weak Hit! ") + `-${dmg}`, life: 1.25, col: "#fde047" });
    } else {
      const col = source === "meteor" ? "#fb923c" : (source === "supernova" ? "#fbbf24" : (source === "collapse" ? "#818cf8" : "#c084fc"));
      spawnBurst(px, py, source === "meteor" ? 18 : 10, col);
      if (source === "meteor") burstRings.push({ x: px, y: py, r: b.r * 0.12, maxR: Math.max(b.r * 0.7, 40 * invZ), life: 0.9, col });
      tone(520 + Math.min(400, dmg), 880, 0.1, "triangle", 0.08);
      floats.push({ x: px, y: py - b.r * 0.3, text: `-${dmg}`, life: 0.9, col: "#fca5a5" });
    }
    if (b.hp <= 0) defeatBoss();
    else updateBossHud(false);
    return dmg;
  }

  function defeatBoss() {
    const b = boss;
    if (!b) return null;
    const def = b.def;
    const ko = isKo();
    spawnPlanetBurst(b.x, b.y, b.r, def.color, "#ffffff");
    spawnPlanetBurst(b.x, b.y, b.r * 0.8, "#fde047", def.color2);
    spawnBurst(b.x, b.y, 60, "#fde047");
    spawnBurst(b.x, b.y, 40, def.color);
    burstRings.push({ x: b.x, y: b.y, r: b.r * 0.5, maxR: b.r * 4.2, life: 1, col: "#ffffff" });
    burstRings.push({ x: b.x, y: b.y, r: b.r * 0.3, maxR: b.r * 6.5, life: 0.9, col: def.color });
    shakeAmt = Math.max(shakeAmt, b.level >= 20 ? 26 : 16);
    if (flashEl && flashEl.classList) {
      flashEl.classList.add("on");
      setTimeout(() => flashEl.classList.remove("on"), 180);
    }
    haptic([30, 40, 30, 40, 110]);
    playEvolve();
    tone(220, 990, 0.4, "triangle", 0.15);
    // 별조각 즉시 지급 — addRunShards 경유(난이도 × 오늘의 모드 배수 반영)
    const before = runShards;
    addRunShards(def.rewardShards);
    const gained = Math.max(0, runShards - before);
    player.hp = Math.min(maxHp, player.hp + def.rewardHp);
    const pr = getPlayerR();
    floats.push({ x: player.x, y: player.y - pr - 46, text: (ko ? "🏆 보스 격파! " : "🏆 Boss Defeated! ") + `+✦${gained}`, life: 2.8, col: "#fde047" });
    if (def.rewardHp > 0) floats.push({ x: player.x, y: player.y - pr - 20, text: `💚 +${def.rewardHp} HP`, life: 2.0, col: "#4ade80" });
    if (b.level === 25) {
      floats.push({ x: player.x, y: player.y - pr - 74, text: ko ? "🌌 최종 보스 안드로메다 은하 격파!!" : "🌌 Final boss Andromeda Galaxy defeated!", life: 3.2, col: "#c084fc" });
    }
    lastDefeat = { level: b.level, id: def.id, shards: gained, heal: def.rewardHp };
    boss = null;
    resetBossEntities();
    updateBossHud(true);
    // 🎯 보스 격파 → 일반 천체 스폰 재개(engine.js의 spawnEntity가 자동 재개). 보스전 중 보류됐던 Lv.26 만렙 안드로메다 은하 확정 스폰도 여기서 이어받는다.
    try {
      if (typeof isMaxLv === "function" && isMaxLv() && typeof spawnGalaxy === "function" && typeof entities !== "undefined" && entities && !entities.some(e => e.stage === 22)) {
        spawnGalaxy(true);
      }
    } catch (e) {}
    if (typeof updateHud === "function") updateHud();
    return lastDefeat;
  }

  // ---------- 플레이어 피해 ----------
  function hurtPlayer(dmg, label, sx, sy) {
    dmg = Math.max(1, Math.round(dmg));
    if (typeof TEST_GOD_MODE === "undefined" || !TEST_GOD_MODE) {
      player.hp = Math.max(0, player.hp - dmg);
    }
    player.inv = Math.max(player.inv || 0, 60);
    const zoom = Math.max(0.02, camZoom);
    const wHalfW = (W / 2) / zoom - 20, wHalfH = (H / 2) / zoom - 24;
    const pr = getPlayerR();
    const pa = Math.atan2(player.y - sy, player.x - sx);
    const push = Math.max(70 / zoom, pr * 1.1);
    player.tx = clamp(player.x + Math.cos(pa) * push, W / 2 - wHalfW, W / 2 + wHalfW);
    player.ty = clamp(player.y + Math.sin(pa) * push, H / 2 - wHalfH + 40, H / 2 + wHalfH);
    if (label) floats.push({ x: player.x, y: player.y - pr - 8, text: `${label} -${dmg} HP`, life: 1.2, col: "#f87171" });
    shakeAmt = Math.max(shakeAmt, 8);
    spawnBurst(player.x, player.y, 14, "#f87171");
    playHit();
    haptic(40);
    if (typeof updateHud === "function") updateHud();
    if (player.hp <= 0 && typeof triggerGameOver === "function") triggerGameOver();
    return dmg;
  }

  // ---------- 패턴 시작 ----------
  function startPattern(b, def, zoom, minHalf) {
    b.patternCount = (b.patternCount || 0) + 1;
    const cdMul = curDef().bossCdMul;
    const wHalfW = (W / 2) / zoom - 20, wHalfH = (H / 2) / zoom - 24;
    const minX = W / 2 - wHalfW, maxX = W / 2 + wHalfW, minY = H / 2 - wHalfH + 40, maxY = H / 2 + wHalfH;
    if (def.pattern === "dash") {
      let ang = Math.atan2(player.y - b.y, player.x - b.x) + (Math.random() - 0.5) * 0.22;
      const len = minHalf * 1.5;
      let tx = clamp(b.x + Math.cos(ang) * len, minX, maxX);
      let ty = clamp(b.y + Math.sin(ang) * len, minY, maxY);
      if (Math.hypot(tx - b.x, ty - b.y) < minHalf * 0.35) {
        ang += Math.PI;
        tx = clamp(b.x + Math.cos(ang) * len, minX, maxX);
        ty = clamp(b.y + Math.sin(ang) * len, minY, maxY);
      }
      b.dirX = Math.cos(ang); b.dirY = Math.sin(ang);
      b.dashTX = tx; b.dashTY = ty;
      b.telDur = 0.85;
      b.dashSpeed = minHalf * 3.2;
      b.phase = "telegraph"; b.phaseT = 0;
      telegraph = { x1: b.x, y1: b.y, x2: tx, y2: ty };
      tone(880, 440, 0.25, "square", 0.09);
      return;
    }
    if (def.pattern === "barrage") {
      const n = 14;
      const baseAng = Math.random() * Math.PI * 2;
      const speed = minHalf * 0.52;
      const shotR = Math.max(b.r * 0.16, 7 / zoom);
      for (let k = 0; k < n; k++) {
        const a = baseAng + k * (Math.PI * 2 / n);
        shots.push({ x: b.x + Math.cos(a) * b.r * 0.7, y: b.y + Math.sin(a) * b.r * 0.7, vx: Math.cos(a) * speed, vy: Math.sin(a) * speed, r: shotR, life: 5.5, homing: 0, col: "#c084fc", col2: "#f472b6" });
      }
      tone(180, 620, 0.3, "sawtooth", 0.12);
      haptic(14);
    } else if (def.pattern === "beam") {
      const m = Math.floor(Math.random() * 3);
      if (m === 0) {
        rings.push({ x: b.x, y: b.y, r: b.r * 0.6, maxR: b.r + (minHalf - b.r) * 0.55, spd: minHalf * 0.55, w: Math.max(b.r * 0.25, 26 / zoom), life: 1, hit: false, kind: "flare", col: "#fbbf24", col2: "#f97316" });
        tone(120, 480, 0.4, "sawtooth", 0.13);
        haptic([16, 20]);
        b.phase = "idle"; b.phaseT = 0;
        b.cd = def.patternCd * cdMul;
        return;
      }
      b.beamSpin = (m === 2);
      b.beamBaseAng = (m === 1) ? 0 : Math.PI / 4;
      b.beamLen = minHalf * 2.2;
      b.beamW = Math.max(b.r * 0.14, 18 / zoom);
      b.beamTel = 0.95;
      b.beamDur = b.beamSpin ? 1.55 : 1.0;
      b.beamHit = false;
      b.phase = "beam_tel"; b.phaseT = 0;
      b.cd = def.patternCd * cdMul;
      tone(640, 960, 0.28, "triangle", 0.1);
      return;
    } else if (def.pattern === "gravity") {
      b.phase = "gravity"; b.phaseT = 0; b.gravDur = 2.4;
      b.cd = def.patternCd * cdMul;
      tone(90, 40, 0.5, "sine", 0.13);
      haptic([18, 22, 38]);
      return;
    } else if (def.pattern === "galaxy") {
      if ((b.waveAlt || 0) % 2 === 0) {
        const gAng = Math.random() * Math.PI * 2;
        rings.push({ x: b.x, y: b.y, r: b.r * 0.55, maxR: minHalf * 1.9, spd: minHalf * 0.52, w: Math.max(b.r * 0.22, 30 / zoom), life: 1, hit: false, kind: "gravity", col: "#c084fc", col2: "#7dd3fc", gapAng: gAng, gapHalf: Math.PI * 0.19 });
        tone(110, 40, 0.5, "sine", 0.13);
      } else {
        for (let k = 0; k < 4; k++) {
          const a = (b.orbit || 0) + k * (Math.PI / 2);
          const sp0 = minHalf * 0.22;
          shots.push({ x: b.x + Math.cos(a) * b.r * 0.7, y: b.y + Math.sin(a) * b.r * 0.7, vx: Math.cos(a) * sp0, vy: Math.sin(a) * sp0, r: Math.max(b.r * 0.14, 9 / zoom), life: 8, homing: 1, col: "#fde68a", col2: "#a78bfa" });
        }
        tone(300, 900, 0.3, "triangle", 0.12);
      }
      b.waveAlt = (b.waveAlt || 0) + 1;
    }
    b.phase = "idle"; b.phaseT = 0;
    b.cd = def.patternCd * cdMul;
  }

  // ---------- 프레임 업데이트 ----------
  function updateBossRuntime(dt, pr) {
    if (!boss || !boss.alive) return;
    const b = boss, def = b.def;
    const zoom = Math.max(0.02, camZoom);
    const wHalfW = (W / 2) / zoom - 20, wHalfH = (H / 2) / zoom - 24;
    const minX = W / 2 - wHalfW, maxX = W / 2 + wHalfW, minY = H / 2 - wHalfH + 40, maxY = H / 2 + wHalfH;
    const minHalf = Math.min(wHalfW, wHalfH);
    const padX = Math.min(b.r * 0.6, wHalfW * 0.45), padY = Math.min(b.r * 0.6, wHalfH * 0.45);
    b.t += dt;
    if (b.hitFlash > 0) b.hitFlash = Math.max(0, b.hitFlash - dt * 3.5);

    // ---- 패턴 상태 진행 ----
    if (b.phase === "idle") {
      const dx = player.x - b.x, dy = player.y - b.y;
      const d = Math.hypot(dx, dy) || 1;
      const want = Math.min(minHalf * 0.42, Math.max(pr + b.r + 40 / zoom, minHalf * 0.28));
      const speed = minHalf * 0.085;
      if (d > want * 1.12) { b.x += (dx / d) * speed * dt; b.y += (dy / d) * speed * dt; }
      else if (d < want * 0.72) { b.x -= (dx / d) * speed * 0.8 * dt; b.y -= (dy / d) * speed * 0.8 * dt; }
      b.x = clamp(b.x, minX + padX, maxX - padX);
      b.y = clamp(b.y, minY + padY, maxY - padY);
      b.cd -= dt;
      if (b.cd <= 0) startPattern(b, def, zoom, minHalf);
    } else if (b.phase === "telegraph") {
      b.phaseT += dt;
      if (b.phaseT >= b.telDur) {
        b.phase = "dash"; b.phaseT = 0; b.dashHit = false;
        b.dashSX = b.x; b.dashSY = b.y;
        const len = Math.hypot(b.dashTX - b.dashSX, b.dashTY - b.dashSY) || 1;
        b.dashDur = Math.max(0.12, len / b.dashSpeed);
        telegraph = null;
        tone(520, 1100, 0.16, "sawtooth", 0.12);
      }
    } else if (b.phase === "dash") {
      b.phaseT += dt;
      const frac = Math.min(1, b.phaseT / b.dashDur);
      b.x = b.dashSX + (b.dashTX - b.dashSX) * frac;
      b.y = b.dashSY + (b.dashTY - b.dashSY) * frac;
      if (Math.random() < 0.6) {
        particles.push({ x: b.x + (Math.random() - 0.5) * b.r, y: b.y + (Math.random() - 0.5) * b.r, vx: -b.dirX * 2, vy: -b.dirY * 2, r: Math.max(2, b.r * 0.08), life: 0.9, col: def.color });
      }
      if (!b.dashHit && player.inv <= 0) {
        const seg = pointSegDist(player.x, player.y, b.dashSX, b.dashSY, b.x, b.y);
        if (seg < pr + b.r * 0.62) {
          b.dashHit = true;
          hurtPlayer(18 * curDef().dmgMul, "☄️ 돌진!", b.x, b.y);
          if (!boss) return;
        }
      }
      if (frac >= 1) { b.phase = "recover"; b.phaseT = 0; }
    } else if (b.phase === "recover") {
      b.phaseT += dt;
      if (b.phaseT >= 0.55) { b.phase = "idle"; b.phaseT = 0; b.cd = def.patternCd * curDef().bossCdMul; }
    } else if (b.phase === "beam_tel") {
      b.phaseT += dt;
      if (b.phaseT >= b.beamTel) {
        b.phase = "beam_fire"; b.phaseT = 0;
        tone(180, 520, 0.4, "sawtooth", 0.14);
        haptic([18, 24]);
        shakeAmt = Math.max(shakeAmt, 5);
      }
    } else if (b.phase === "beam_fire") {
      b.phaseT += dt;
      if (b.beamSpin) b.beamBaseAng += 0.65 * dt;
      if (!b.beamHit && player.inv <= 0) {
        for (let k = 0; k < 4; k++) {
          const a = b.beamBaseAng + k * (Math.PI / 2);
          const ex = b.x + Math.cos(a) * b.beamLen, ey = b.y + Math.sin(a) * b.beamLen;
          if (pointSegDist(player.x, player.y, b.x, b.y, ex, ey) < pr + b.beamW * 0.45) {
            b.beamHit = true;
            hurtPlayer(31 * curDef().dmgMul, "☀️ 플레어 빔!", b.x, b.y);
            if (!boss) return;
            break;
          }
        }
      }
      if (b.phaseT >= b.beamDur) {
        b.phase = "idle"; b.phaseT = 0;
        b.cd = def.patternCd * curDef().bossCdMul;
      }
    } else if (b.phase === "gravity") {
      b.phaseT += dt;
      const dx = b.x - player.x, dy = b.y - player.y;
      const d = Math.hypot(dx, dy) || 1;
      const pullStep = minHalf * 0.42 * dt;
      player.tx = clamp(player.tx + (dx / d) * pullStep, minX, maxX);
      player.ty = clamp(player.ty + (dy / d) * pullStep, minY, maxY);
      player.x += (dx / d) * pullStep * 0.35;
      player.y += (dy / d) * pullStep * 0.35;
      if (b.phaseT >= b.gravDur) {
        b.phase = "idle"; b.phaseT = 0;
        b.cd = def.patternCd * curDef().bossCdMul;
        rings.push({ x: b.x, y: b.y, r: b.r * 0.5, maxR: minHalf * 1.5, spd: minHalf * 0.9, w: Math.max(b.r * 0.2, 22 / zoom), life: 1, hit: true, kind: "gravity", col: "#c084fc", col2: "#7dd3fc" });
        tone(220, 80, 0.3, "triangle", 0.1);
      }
    }

    // ---- 보스 몸체 접촉 ----
    if (player.inv <= 0 && Math.hypot(player.x - b.x, player.y - b.y) < pr + b.r * 0.62) {
      hurtPlayer(def.touchDmg * curDef().dmgMul, "💥 접촉!", b.x, b.y);
      if (!boss) return;
    }

    // ---- 회전 약점 링 스쳐 때리기 ----
    if (orbs.length === 0) {
      orbTimer += dt;
      if (orbTimer >= 0.75) { orbTimer = 0; spawnCoreOrbs(); }
    }
    for (let i = orbs.length - 1; i >= 0; i--) {
      const o = orbs[i];
      o.ang += o.spin * dt;
      o.x = clamp(b.x + Math.cos(o.ang) * o.dist, W / 2 - wHalfW + o.r, W / 2 + wHalfW - o.r);
      o.y = clamp(b.y + Math.sin(o.ang) * o.dist, H / 2 - wHalfH + 40 + o.r, H / 2 + wHalfH - o.r);
      if (Math.hypot(o.x - player.x, o.y - player.y) < pr + o.r) {
        const ox = o.x, oy = o.y;
        orbs.splice(i, 1);
        const isFinisher = (orbs.length === 0);
        const weakDmg = (25 + b.level * 2) + (isFinisher ? 20 : 0);
        damageBoss(weakDmg, "orb", ox, oy);
        if (isFinisher && boss && boss.alive) {
          floats.push({ x: b.x, y: b.y - b.r * 0.65, text: isKo() ? "🔥 3연속 약점 콤보!" : "🔥 3-Hit Weak Combo!", life: 1.4, col: "#fb923c" });
        }
        if (!boss) return;
      }
    }

    // ---- 투사체(탄막/소환수) ----
    for (let i = shots.length - 1; i >= 0; i--) {
      const s = shots[i];
      s.life -= dt;
      if (s.homing) {
        const dx = player.x - s.x, dy = player.y - s.y;
        const d = Math.hypot(dx, dy) || 1;
        const cur = Math.hypot(s.vx, s.vy) || 1;
        const k = Math.min(1, dt * 1.7);
        s.vx += ((dx / d) * cur - s.vx) * k;
        s.vy += ((dy / d) * cur - s.vy) * k;
        const sp = Math.min(minHalf * 0.36, cur + minHalf * 0.22 * dt);
        const vm = Math.hypot(s.vx, s.vy) || 1;
        s.vx = (s.vx / vm) * sp; s.vy = (s.vy / vm) * sp;
      }
      s.x += s.vx * dt; s.y += s.vy * dt;
      if (s.life <= 0 || s.x < minX - minHalf || s.x > maxX + minHalf || s.y < minY - minHalf || s.y > maxY + minHalf) {
        shots.splice(i, 1); continue;
      }
      if (player.inv <= 0 && Math.hypot(s.x - player.x, s.y - player.y) < pr + s.r) {
        const hx = s.x, hy = s.y, homing = s.homing;
        shots.splice(i, 1);
        hurtPlayer((homing ? 15 : 12) * curDef().dmgMul, homing ? "🌌 소환수!" : "🌪️ 파편!", hx, hy);
        if (!boss) return;
      }
    }
    if (shots.length > 64) shots.splice(0, shots.length - 64);

    // ---- 충격파 링 ----
    for (let i = rings.length - 1; i >= 0; i--) {
      const r = rings[i];
      r.r += r.spd * dt;
      if (r.r >= r.maxR) { rings.splice(i, 1); continue; }
      if (!r.hit && player.inv <= 0) {
        const d = Math.hypot(player.x - r.x, player.y - r.y);
        if (Math.abs(d - r.r) < pr * 0.55 + r.w * 0.5) {
          let inGap = false;
          if (typeof r.gapAng === "number" && r.gapHalf > 0) {
            const pAng = Math.atan2(player.y - r.y, player.x - r.x);
            let diff = pAng - r.gapAng;
            while (diff > Math.PI) diff -= Math.PI * 2;
            while (diff < -Math.PI) diff += Math.PI * 2;
            if (Math.abs(diff) <= r.gapHalf) inGap = true;
          }
          if (!inGap) {
            r.hit = true;
            hurtPlayer((r.kind === "gravity" ? 22 : 31) * curDef().dmgMul, r.kind === "gravity" ? "🌌 중력 파동!" : "🔥 충격파!", r.x, r.y);
            if (!boss) return;
          }
        }
      }
    }
    if (rings.length > 4) rings.splice(0, rings.length - 4);

    updateBossHud(false);
  }

  // ===================== 5. 액티브 스킬 → 보스 피해 =====================
  // meteor: 낙하 유성 착탄 직격(발당 · 황금은 1.6×) · singularity: 0.25초 틱 · supernova: 폭발 직격 · collapse: 균열 피해
  function bossMeteorHit(x, y, r, lv, isGold) {
    if (!boss || !boss.alive) return false;
    const zoom = Math.max(0.02, camZoom);
    const reach = boss.r * 0.62 + (Number(r) || 0) + 12 / zoom;
    if (Math.hypot(boss.x - x, boss.y - y) > reach) return false;
    damageBoss((3 + lv * 1.0) * (isGold ? 1.6 : 1), "meteor", x, y);
    return true;
  }
  function bossSkillTick(type, lv, dt) {
    if (!boss || !boss.alive || type !== "singularity") return;
    if (typeof activeFx === "undefined" || !activeFx || activeFx.type !== "singularity") return;
    const d = Math.hypot(boss.x - player.x, boss.y - player.y);
    if (d > activeFx.range + boss.r * 0.5) return;
    activeFx._bossTick = (activeFx._bossTick || 0) + dt;
    while (activeFx._bossTick >= 0.25) {
      activeFx._bossTick -= 0.25;
      damageBoss(1.5 + lv * 0.6, "singularity", boss.x, boss.y);
      if (!boss) return;
    }
  }
  function bossSkillHit(type, lv, blastIndex) {
    if (!boss || !boss.alive) return;
    const zoom = Math.max(0.02, camZoom);
    if (type === "supernova") {
      let range = Math.max(W, H) * (0.05 + lv * 0.05) / zoom;
      if (blastIndex === 1) range *= 0.92;
      if (blastIndex === 2) range *= 1.28;
      if (Math.hypot(boss.x - player.x, boss.y - player.y) <= range + boss.r * 0.5) {
        damageBoss(6 + lv * 2, "supernova", boss.x, boss.y);
      }
    } else if (type === "collapse") {
      if (typeof activeFx === "undefined" || !activeFx || activeFx.type !== "collapse") return;
      if (activeFx._bossHit) return;
      if (Math.hypot(boss.x - player.x, boss.y - player.y) <= activeFx.range + boss.r * 0.5) {
        activeFx._bossHit = true;
        damageBoss(8 + lv * 3, "collapse", boss.x, boss.y);
      }
    }
  }

  // ===================== 6. 렌더 (shadowBlur 0회) =====================
  function drawBossWorld(pr) {
    if (!boss || !boss.alive) return;
    const b = boss, def = b.def;
    const zoom = Math.max(0.02, camZoom);
    const invZ = 1 / zoom;
    const tc = (typeof tClock === "number") ? tClock : 0;

    // 돌진 예고선
    if (b.phase === "telegraph" && telegraph) {
      const pulse = 0.55 + 0.45 * Math.sin(tc * 18);
      ctx.save();
      ctx.lineCap = "round";
      ctx.globalAlpha = 0.26 + 0.22 * pulse;
      ctx.strokeStyle = "#ef4444";
      ctx.lineWidth = Math.max(b.r * 0.34, 16 * invZ);
      ctx.beginPath(); ctx.moveTo(telegraph.x1, telegraph.y1); ctx.lineTo(telegraph.x2, telegraph.y2); ctx.stroke();
      ctx.globalAlpha = 0.72 + 0.28 * pulse;
      ctx.strokeStyle = "#fde047";
      ctx.lineWidth = Math.max(b.r * 0.09, 4 * invZ);
      ctx.beginPath(); ctx.moveTo(telegraph.x1, telegraph.y1); ctx.lineTo(telegraph.x2, telegraph.y2); ctx.stroke();
      // 화살촉
      const ang = Math.atan2(telegraph.y2 - telegraph.y1, telegraph.x2 - telegraph.x1);
      const ah = Math.max(b.r * 0.5, 20 * invZ);
      ctx.beginPath();
      ctx.moveTo(telegraph.x2, telegraph.y2);
      ctx.lineTo(telegraph.x2 - Math.cos(ang - 0.45) * ah, telegraph.y2 - Math.sin(ang - 0.45) * ah);
      ctx.moveTo(telegraph.x2, telegraph.y2);
      ctx.lineTo(telegraph.x2 - Math.cos(ang + 0.45) * ah, telegraph.y2 - Math.sin(ang + 0.45) * ah);
      ctx.stroke();
      ctx.restore();
    }

    // 충격파 링
    for (let i = 0; i < rings.length; i++) {
      const r = rings[i];
      const al = Math.max(0, 1 - r.r / r.maxR);
      ctx.save();
      ctx.globalAlpha = 0.24 + 0.5 * al;
      ctx.strokeStyle = r.col;
      ctx.lineWidth = Math.max(r.w, 3 * invZ);
      const aStart = (typeof r.gapAng === "number" && r.gapHalf > 0) ? (r.gapAng + r.gapHalf) : 0;
      const aEnd = (typeof r.gapAng === "number" && r.gapHalf > 0) ? (r.gapAng + Math.PI * 2 - r.gapHalf) : Math.PI * 2;
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, aStart, aEnd); ctx.stroke();
      ctx.globalAlpha = 0.85 * al + 0.1;
      ctx.strokeStyle = r.col2;
      ctx.lineWidth = Math.max(r.w * 0.35, 2 * invZ);
      ctx.beginPath(); ctx.arc(r.x, r.y, r.r, aStart, aEnd); ctx.stroke();
      ctx.restore();
    }

    // 플레어 빔 (예고 / 발사)
    if (b.phase === "beam_tel" || b.phase === "beam_fire") {
      const isFire = b.phase === "beam_fire";
      const prog = isFire ? (1 - Math.min(1, b.phaseT / Math.max(0.01, b.beamDur))) : Math.min(1, b.phaseT / Math.max(0.01, b.beamTel));
      ctx.save();
      ctx.lineCap = "round";
      for (let k = 0; k < 4; k++) {
        const a = b.beamBaseAng + k * (Math.PI / 2);
        const sx = b.x + Math.cos(a) * b.r * 0.55, sy = b.y + Math.sin(a) * b.r * 0.55;
        const ex = b.x + Math.cos(a) * b.beamLen, ey = b.y + Math.sin(a) * b.beamLen;
        if (!isFire) {
          ctx.globalAlpha = 0.25 + 0.45 * prog + 0.15 * Math.sin(tc * 22);
          ctx.strokeStyle = "#fb923c";
          ctx.lineWidth = Math.max(b.beamW * (0.35 + 0.35 * prog), 3 * invZ);
          ctx.setLineDash([16 * invZ, 12 * invZ]);
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        } else {
          ctx.setLineDash([]);
          ctx.globalAlpha = 0.45 + 0.35 * prog;
          ctx.strokeStyle = "#f97316";
          ctx.lineWidth = b.beamW;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
          ctx.globalAlpha = 0.85 + 0.15 * prog;
          ctx.strokeStyle = "#fef08a";
          ctx.lineWidth = b.beamW * 0.45;
          ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(ex, ey); ctx.stroke();
        }
      }
      ctx.restore();
    }

    // 중력 흡입 연출
    if (b.phase === "gravity") {
      const prog = Math.min(1, b.phaseT / Math.max(0.01, b.gravDur));
      ctx.save();
      ctx.translate(b.x, b.y);
      for (let k = 0; k < 3; k++) {
        const ph = (prog * 1.8 + k / 3) % 1;
        const rr = b.r * (1.08 + (1 - ph) * 1.55);
        ctx.globalAlpha = 0.22 + 0.55 * ph;
        ctx.strokeStyle = k % 2 === 0 ? "#c084fc" : "#22d3ee";
        ctx.lineWidth = Math.max(b.r * 0.06, 3 * invZ);
        ctx.beginPath(); ctx.arc(0, 0, rr, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.globalAlpha = 0.5;
      for (let k = 0; k < 6; k++) {
        const a0 = tc * 1.4 + k * (Math.PI / 3);
        ctx.beginPath();
        for (let s = 0; s <= 5; s++) {
          const f = s / 5;
          const rr = b.r * (1.1 + f * 1.4);
          const aa = a0 - f * 1.2;
          const sx = Math.cos(aa) * rr, sy = Math.sin(aa) * rr;
          if (s === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
        }
        ctx.strokeStyle = "rgba(125,211,252,0.6)";
        ctx.lineWidth = Math.max(b.r * 0.04, 2 * invZ);
        ctx.stroke();
      }
      ctx.restore();
      ctx.globalAlpha = 1;
    }

    // 보스 본체
    ctx.save();
    ctx.translate(b.x, b.y);
    if (def.id === "comet") {
      const tail = Math.max(b.r * 2.4, 60 * invZ);
      const ta = (b.phase === "dash" || b.phase === "telegraph") ? Math.atan2(b.dirY, b.dirX) : Math.atan2(b.y - player.y, b.x - player.x);
      ctx.save();
      ctx.rotate(ta);
      const tg = ctx.createLinearGradient(0, 0, -tail, 0);
      tg.addColorStop(0, "rgba(253,224,71,0.85)");
      tg.addColorStop(0.45, "rgba(251,146,60,0.5)");
      tg.addColorStop(1, "rgba(239,68,68,0)");
      ctx.fillStyle = tg;
      ctx.beginPath(); ctx.moveTo(0, -b.r * 0.85); ctx.lineTo(-tail, -b.r * 0.18); ctx.lineTo(-tail, b.r * 0.18); ctx.lineTo(0, b.r * 0.85); ctx.closePath(); ctx.fill();
      ctx.restore();
      const g = ctx.createRadialGradient(-b.r * 0.25, -b.r * 0.25, b.r * 0.1, 0, 0, b.r);
      g.addColorStop(0, "#fffbeb"); g.addColorStop(0.45, "#fde047"); g.addColorStop(0.8, "#fb923c"); g.addColorStop(1, "#7c2d12");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      for (let k = 0; k < 6; k++) {
        const a = tc * 0.9 + k * (Math.PI * 2 / 6);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a - 0.16) * b.r * 0.9, Math.sin(a - 0.16) * b.r * 0.9);
        ctx.lineTo(Math.cos(a) * b.r * 1.38, Math.sin(a) * b.r * 1.38);
        ctx.lineTo(Math.cos(a + 0.16) * b.r * 0.9, Math.sin(a + 0.16) * b.r * 0.9);
        ctx.closePath(); ctx.fillStyle = "#fde047"; ctx.fill();
      }
    } else if (def.id === "gas") {
      const g = ctx.createRadialGradient(-b.r * 0.2, -b.r * 0.2, b.r * 0.1, 0, 0, b.r);
      g.addColorStop(0, "#f5d0fe"); g.addColorStop(0.4, "#c084fc"); g.addColorStop(0.78, "#7c3aed"); g.addColorStop(1, "#3b0764");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      ctx.save(); ctx.rotate(tc * 0.5);
      for (let k = 0; k < 3; k++) {
        ctx.beginPath();
        ctx.ellipse(0, (k - 1) * b.r * 0.45, b.r * (0.96 - Math.abs(k - 1) * 0.15), b.r * 0.18, 0, 0, Math.PI * 2);
        ctx.strokeStyle = k === 1 ? "rgba(244,114,182,0.85)" : "rgba(232,121,249,0.65)";
        ctx.lineWidth = Math.max(b.r * 0.09, 3 * invZ);
        ctx.stroke();
      }
      ctx.restore();
      ctx.beginPath(); ctx.ellipse(0, 0, b.r * 1.28, b.r * 0.36, 0.35, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(253,224,71,0.6)"; ctx.lineWidth = Math.max(b.r * 0.06, 2 * invZ); ctx.stroke();
    } else if (def.id === "flare") {
      ctx.save(); ctx.rotate(tc * 0.35);
      for (let k = 0; k < 12; k++) {
        const a = k * (Math.PI * 2 / 12);
        const r1 = b.r * 0.95, r2 = b.r * (k % 2 === 0 ? 1.65 : 1.3);
        ctx.beginPath(); ctx.moveTo(Math.cos(a - 0.1) * r1, Math.sin(a - 0.1) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.lineTo(Math.cos(a + 0.1) * r1, Math.sin(a + 0.1) * r1);
        ctx.closePath(); ctx.fillStyle = k % 2 === 0 ? "rgba(251,191,36,0.75)" : "rgba(249,115,22,0.65)"; ctx.fill();
      }
      ctx.restore();
      const g = ctx.createRadialGradient(0, 0, b.r * 0.05, 0, 0, b.r);
      g.addColorStop(0, "#fffbeb"); g.addColorStop(0.4, "#fde047"); g.addColorStop(0.75, "#fb923c"); g.addColorStop(1, "#9a3412");
      ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      const cp = 0.88 + 0.12 * Math.sin(tc * 6);
      ctx.beginPath(); ctx.arc(0, 0, b.r * 1.2 * cp, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(254,240,138,0.8)"; ctx.lineWidth = Math.max(b.r * 0.08, 3 * invZ); ctx.stroke();
    } else if (def.id === "twinbh") {
      const orbD = b.r * 0.62;
      for (let k = 0; k < 2; k++) {
        const a = tc * 0.9 + k * Math.PI;
        const cx = Math.cos(a) * orbD, cy = Math.sin(a) * orbD * 0.55;
        const cr = b.r * 0.5;
        ctx.beginPath(); ctx.ellipse(cx, cy, cr * 1.85, cr * 0.72, a + 0.4, 0, Math.PI * 2);
        ctx.strokeStyle = k === 0 ? "rgba(192,132,252,0.9)" : "rgba(34,211,238,0.85)";
        ctx.lineWidth = Math.max(cr * 0.22, 3 * invZ); ctx.stroke();
        ctx.beginPath(); ctx.ellipse(cx, cy, cr * 1.35, cr * 0.52, a + 0.4, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(254,240,138,0.8)"; ctx.lineWidth = Math.max(cr * 0.1, 2 * invZ); ctx.stroke();
        const bg = ctx.createRadialGradient(cx, cy, cr * 0.2, cx, cy, cr);
        bg.addColorStop(0, "#000000"); bg.addColorStop(0.72, "#0b0620"); bg.addColorStop(1, "#2e1065");
        ctx.fillStyle = bg; ctx.beginPath(); ctx.arc(cx, cy, cr, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.arc(cx, cy, cr * 1.04, 0, Math.PI * 2);
        ctx.strokeStyle = "rgba(192,132,252,0.9)"; ctx.lineWidth = Math.max(cr * 0.07, 2 * invZ); ctx.stroke();
      }
      ctx.beginPath(); ctx.ellipse(0, 0, orbD * 1.15, orbD * 0.6, tc * 0.6, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(125,211,252,0.35)"; ctx.lineWidth = Math.max(b.r * 0.05, 2 * invZ); ctx.stroke();
    } else {
      // 안드로메다 은하 — 기존 s22.png(GALAXY_IMG) 재사용
      const spriteHalf = b.r / 0.64;
      const gi = (typeof GALAXY_IMG !== "undefined") ? GALAXY_IMG : null;
      ctx.save();
      ctx.rotate(tc * 0.22 + b.t * 0.08);
      if (gi && gi.complete && gi.naturalWidth > 0) {
        ctx.drawImage(gi, -spriteHalf, -spriteHalf, spriteHalf * 2, spriteHalf * 2);
      } else {
        const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, b.r);
        gg.addColorStop(0, "rgba(254,240,138,0.95)"); gg.addColorStop(0.45, "rgba(192,132,252,0.6)"); gg.addColorStop(1, "rgba(30,27,75,0)");
        ctx.fillStyle = gg; ctx.beginPath(); ctx.arc(0, 0, b.r, 0, Math.PI * 2); ctx.fill();
      }
      ctx.restore();
      ctx.beginPath(); ctx.arc(0, 0, b.r * 1.02, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(192,132,252,0.55)"; ctx.lineWidth = Math.max(b.r * 0.035, 2 * invZ); ctx.stroke();
      ctx.beginPath(); ctx.arc(0, 0, b.r * 1.12 + Math.sin(tc * 3) * b.r * 0.03, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(253,224,71,0.4)"; ctx.lineWidth = Math.max(b.r * 0.02, 1.5 * invZ); ctx.stroke();
    }
    if (b.hitFlash > 0) {
      ctx.globalAlpha = Math.min(0.6, b.hitFlash * 0.55);
      ctx.fillStyle = "#ffffff";
      ctx.beginPath(); ctx.arc(0, 0, b.r * (def.id === "andromeda" ? 0.95 : 1.02), 0, Math.PI * 2); ctx.fill();
      ctx.globalAlpha = 1;
    }
    ctx.restore();

    // 황금 코어 오브
    // 회전 약점 링 궤도 + 타겟 마크
    if (orbs.length > 0) {
      ctx.save();
      ctx.globalAlpha = 0.28;
      ctx.strokeStyle = "#f43f5e";
      ctx.lineWidth = Math.max(2 * invZ, b.r * 0.025);
      ctx.setLineDash([10 * invZ, 10 * invZ]);
      ctx.beginPath(); ctx.arc(b.x, b.y, orbs[0].dist, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    for (let i = 0; i < orbs.length; i++) {
      const o = orbs[i];
      const pulse = 0.9 + 0.14 * Math.sin(tc * 8 + i * 2.1);
      ctx.save();
      ctx.translate(o.x, o.y);
      ctx.rotate(tc * 2.4 + i);
      const gg = ctx.createRadialGradient(0, 0, o.r * 0.1, 0, 0, o.r * 1.8 * pulse);
      gg.addColorStop(0, "rgba(251,113,133,0.95)");
      gg.addColorStop(0.5, "rgba(244,63,94,0.45)");
      gg.addColorStop(1, "rgba(244,63,94,0)");
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(0, 0, o.r * 1.8 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#fda4af";
      ctx.lineWidth = Math.max(o.r * 0.16, 2.2 * invZ);
      ctx.beginPath(); ctx.arc(0, 0, o.r * 0.95 * pulse, 0, Math.PI * 2); ctx.stroke();
      ctx.fillStyle = "#fde047";
      ctx.beginPath(); ctx.arc(0, 0, o.r * 0.42 * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "#ffffff";
      ctx.lineWidth = Math.max(o.r * 0.12, 1.8 * invZ);
      ctx.beginPath(); ctx.moveTo(-o.r * 1.35 * pulse, 0); ctx.lineTo(-o.r * 0.65 * pulse, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(o.r * 0.65 * pulse, 0); ctx.lineTo(o.r * 1.35 * pulse, 0); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, -o.r * 1.35 * pulse); ctx.lineTo(0, -o.r * 0.65 * pulse); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, o.r * 0.65 * pulse); ctx.lineTo(0, o.r * 1.35 * pulse); ctx.stroke();
      ctx.restore();
    }
    ctx.globalAlpha = 1;

    // 탄막 · 소환수
    for (let i = 0; i < shots.length; i++) {
      const s = shots[i];
      const pulse = 0.9 + 0.12 * Math.sin(tc * 8 + i);
      ctx.save();
      ctx.translate(s.x, s.y);
      const sg = ctx.createRadialGradient(-s.r * 0.25, -s.r * 0.25, s.r * 0.1, 0, 0, s.r * 1.25);
      sg.addColorStop(0, "#ffffff"); sg.addColorStop(0.45, s.col); sg.addColorStop(1, s.col2);
      ctx.fillStyle = sg; ctx.beginPath(); ctx.arc(0, 0, s.r * pulse, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(255,255,255,0.65)"; ctx.lineWidth = Math.max(s.r * 0.12, 1.2 * invZ);
      ctx.beginPath(); ctx.arc(0, 0, s.r * pulse, 0, Math.PI * 2); ctx.stroke();
      if (s.homing) {
        ctx.rotate(tc * 3);
        ctx.beginPath(); ctx.arc(s.r * 0.5, 0, s.r * 0.55, 0, Math.PI);
        ctx.strokeStyle = "rgba(253,224,71,0.8)"; ctx.lineWidth = Math.max(s.r * 0.14, 1.5 * invZ); ctx.stroke();
      }
      ctx.restore();
    }
    ctx.globalAlpha = 1;
  }

  // ===================== 7. 생명주기 훅 =====================
  function recordClear() {
    const d = curDef();
    const id = d.id;
    let newly = false;
    if (!cleared.includes(id)) {
      cleared.push(id);
      lsSet(K_CLEAR, JSON.stringify(cleared));
      newly = true;
    }
    let unlockId = null;
    if (id === "normal" && !unlocked.includes("hard")) unlockId = "hard";
    else if (id === "hard" && !unlocked.includes("hell")) unlockId = "hell";
    if (unlockId) {
      unlockDiff(unlockId);
      const nd = diffById(unlockId);
      const ko = isKo();
      floats.push({
        x: player.x, y: player.y - getPlayerR() - 82,
        text: `${nd.icon} ${ko ? nd.name : nd.enName} ${ko ? "난이도 해금!" : "difficulty unlocked!"}`,
        life: 3.0, col: "#fde047"
      });
      tone(520, 1040, 0.22, "triangle", 0.13);
      tone(780, 1560, 0.2, "sine", 0.09);
      haptic([18, 22, 30]);
      if (typeof MetaUI !== "undefined" && MetaUI && typeof MetaUI.refresh === "function") MetaUI.refresh();
    }
    if (id === "hell" && newly) {
      if (typeof MetaUI !== "undefined" && MetaUI && typeof MetaUI.onMetaChange === "function") MetaUI.onMetaChange();
    }
    updateDiffUI();
    return { diff: id, newly, unlockId };
  }

  function onLevelReached(level) {
    const lv = Math.floor(Number(level) || 0);
    if (BOSS_LEVELS.includes(lv) && !spawnedLevels[lv]) {
      spawnBoss(lv);
    }
    if (lv >= 22) recordClear(); // Lv.22(블랙홀 도달) 또는 Lv.26 클리어 시 클리어 처리 → 다음 난이도 해금
  }

  function onStart() {
    runDiff = selectedDef();
    resetBossState();
    updateDiffUI();
  }
  function onExitToLobby() {
    runDiff = null;
    resetBossState();
    updateDiffUI();
  }
  function onGameOver() {
    const bar = document.getElementById("bossHudBar");
    if (bar) bar.style.display = "none";
    updateHudDiffBadge();
  }
  function onRevive() {
    updateDiffUI();
    updateBossHud(true);
  }
  function applyLang() {
    updateDiffUI();
    if (boss) updateBossHud(true);
  }

  // ===================== 8. 테스트/디버그 조회 =====================
  function getState() {
    const d = curDef();
    const bar = document.getElementById("bossHudBar");
    return {
      diff: {
        unlocked: unlocked.slice(), selected: selectedId, cleared: cleared.slice(), run: runDiff ? runDiff.id : null,
        shardMul: d.shardMul, enemySpeedMul: d.enemySpeedMul, dmgMul: d.dmgMul, bhRateMul: d.bhRateMul,
        bossHpMul: d.bossHpMul, bossCdMul: d.bossCdMul
      },
      spawnedLevels: Object.keys(spawnedLevels).map(Number),
      boss: boss ? {
        id: boss.def.id, level: boss.level, name: boss.def.name, enName: boss.def.enName, icon: boss.def.icon,
        hp: boss.hp, maxHp: boss.maxHp, x: boss.x, y: boss.y, r: boss.r, phase: boss.phase,
        pattern: boss.def.pattern, patternCount: boss.patternCount, cd: boss.cd
      } : null,
      orbs: orbs.map(o => ({ x: o.x, y: o.y, r: o.r, life: o.life })),
      shots: shots.map(s => ({ x: s.x, y: s.y, r: s.r, homing: !!s.homing, life: s.life })),
      rings: rings.map(r => ({ x: r.x, y: r.y, r: r.r, maxR: r.maxR, w: r.w, kind: r.kind, hit: r.hit })),
      telegraph: telegraph ? { x1: telegraph.x1, y1: telegraph.y1, x2: telegraph.x2, y2: telegraph.y2 } : null,
      lastDefeat: lastDefeat,
      hud: {
        display: bar ? bar.style.display : "",
        name: document.getElementById("bossHudName").textContent,
        hp: document.getElementById("bossHudHp").textContent,
        fill: document.getElementById("bossHudFill").style.width,
        tip: document.getElementById("bossHudTip").textContent
      }
    };
  }

  // ===================== 9. 초기화 =====================
  bindDiffChips();
  updateDiffUI();
  // hell_clear 업적 등록 (META.addAchievement — 기존 8종 업적은 meta.js에 그대로 보존)
  if (typeof META !== "undefined" && META && typeof META.addAchievement === "function") {
    META.addAchievement({
      id: "hell_clear", icon: "🔥", reward: 100, name: "지옥의 정복자", enName: "Conqueror of Hell",
      desc: "헬 난이도 클리어 (Lv.22 도달)", enDesc: "Clear Hell difficulty (reach Lv.22)",
      title: "지옥의 정복자", enTitle: "Conqueror of Hell"
    }, function () { return isHellCleared(); });
  }

  return {
    DIFFS, BOSS_DEFS, BOSS_LEVELS,
    // 난이도
    isUnlocked, getSelectedId, getUnlocked, getCleared, isHellCleared, selectDiff, unlockDiff,
    enemySpeedMul, dmgMul, bhRateMul, bossHpMul, bossCdMul, shardMul,
    // 생명주기
    onStart, onExitToLobby, onGameOver, onRevive, onLevelReached, applyLang, updateDiffUI,
    // 보스
    spawnBoss, damageBoss, defeatBoss, updateBossHud, getState, isActive: isBossActive,
    // 테스트용 내부 참조
    _boss: () => boss, _orbs: () => orbs, _shots: () => shots, _rings: () => rings,
    _spawnOrbs: spawnCoreOrbs, _reset: resetBossState,
    _updateRuntime: updateBossRuntime, _meteorHit: bossMeteorHit, _skillTick: bossSkillTick,
    _skillHit: bossSkillHit, _draw: drawBossWorld
  };
})();

// engine.js / render.js 에서 호출하는 전역 진입점 (최소 훅)
function updateBossRuntime(dt, pr) { BOSS._updateRuntime(dt, pr); }
function bossMeteorHit(x, y, r, lv, isGold) { return BOSS._meteorHit(x, y, r, lv, isGold); }
function bossSkillTick(type, lv, dt) { return BOSS._skillTick(type, lv, dt); }
function bossSkillHit(type, lv, blastIndex) { return BOSS._skillHit(type, lv, blastIndex); }
function drawBossWorld(pr) { BOSS._draw(pr); }
