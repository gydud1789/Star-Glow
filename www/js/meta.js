// 행성 키우기 · 3단계 메타 — 스킨/트레일 상점 · 7일 출석 · 일일 미션 · 업적/칭호 · 오늘의 특수 모드
// 저장 키:
//   sg2_cos_unlocked   (JSON 배열, 기본 ["aura_default","trail_default"])
//   sg2_aura_eq        (기본 "aura_default")
//   sg2_trail_eq       (기본 "trail_default")
//   sg2_attendance     (JSON { day: 0..7, lastDate: "YYYY-MM-DD" })
//   sg2_daily_missions (JSON { date: "YYYY-MM-DD", items: [{ id, progress, claimed }] })
//   sg2_ach_claimed    (JSON 배열)
//   sg2_ach_stats      (JSON { plays, activeUses, andromedaEats })
//   sg2_title_eq       (문자열, 기본 "")
// 오늘의 특수 모드는 저장하지 않고 날짜 해시 시드로 매일 1개 로테이션한다. 로비 토글(일반/오늘의 모드)도 저장하지 않는다(기본 일반).
const META = (function () {
  const AURA_LIST = [
    { id: "aura_default", type: "aura", cost: 0, icon: "⚪", name: "기본 오라", enName: "Default Aura", desc: "기본 스타일 · 추가 오라 없음", enDesc: "Default look · no extra aura", swatch: "radial-gradient(circle at 50% 50%, rgba(226,232,240,0.35), rgba(148,163,184,0.06) 70%)" },
    { id: "aura_gold", type: "aura", cost: 80, icon: "☀️", name: "황금 코로나", enName: "Golden Corona", desc: "회전하는 황금 코로나와 불꽃 스파이크", enDesc: "Spinning golden corona & flame spikes", swatch: "radial-gradient(circle at 50% 50%, #fef9c3, #facc15 45%, #b45309 100%)" },
    { id: "aura_cyber", type: "aura", cost: 150, icon: "💠", name: "사이버 네온", enName: "Cyber Neon", desc: "시안·마젠타 네온 세그먼트 링과 회전 리티클", enDesc: "Cyan & magenta neon segments with reticle", swatch: "conic-gradient(#22d3ee, #e879f9, #22d3ee)" },
    { id: "aura_sakura", type: "aura", cost: 220, icon: "🌸", name: "벚꽃 은하", enName: "Sakura Galaxy", desc: "공전하는 연분홍 벚꽃잎과 별가루 광채", enDesc: "Orbiting pink petals & stardust glow", swatch: "radial-gradient(circle at 50% 50%, #fce7f3, #f9a8d4 50%, #be185d 100%)" },
    { id: "aura_void", type: "aura", cost: 400, icon: "👑", name: "보이드 크라운", enName: "Void Crown", desc: "심연 보라 왕관 스파이크와 공허의 고리", enDesc: "Abyssal violet crown spikes & void rings", swatch: "radial-gradient(circle at 50% 50%, #c4b5fd, #7c3aed 45%, #1e1b4b 100%)" }
  ];
  const TRAIL_LIST = [
    { id: "trail_default", type: "trail", cost: 0, icon: "💫", name: "기본 궤도", enName: "Default Orbit", desc: "은은한 하늘빛 궤도 잔상", enDesc: "Soft azure orbit afterglow", swatch: "linear-gradient(90deg, rgba(147,197,253,0.08), #e0f2fe)" },
    { id: "trail_meteor", type: "trail", cost: 60, icon: "☄️", name: "유성 꼬리", enName: "Meteor Tail", desc: "타오르는 주황 불꽃 꼬리와 불티", enDesc: "Blazing orange tail with embers", swatch: "linear-gradient(90deg, rgba(239,68,68,0.08), #fb923c 55%, #fde047)" },
    { id: "trail_prism", type: "trail", cost: 140, icon: "🌈", name: "무지개 프리즘", enName: "Rainbow Prism", desc: "일곱 빛깔이 흐르는 프리즘 궤적", enDesc: "Flowing seven-color prism ribbon", swatch: "linear-gradient(90deg, #f472b6, #facc15, #4ade80, #38bdf8, #a78bfa)" },
    { id: "trail_plasma", type: "trail", cost: 240, icon: "⚡", name: "플라즈마 파동", enName: "Plasma Wave", desc: "마젠타·시안이 진동하는 플라즈마 파동", enDesc: "Vibrating magenta & cyan plasma waves", swatch: "linear-gradient(90deg, #38bdf8, #e879f9, #38bdf8)" },
    { id: "trail_stardust", type: "trail", cost: 380, icon: "🌌", name: "별가루 은하수", enName: "Stardust Milky Way", desc: "보랏빛 성운 띠 위로 흩날리는 별가루", enDesc: "Violet nebula band with scattered stardust", swatch: "linear-gradient(90deg, rgba(76,29,149,0.1), #8b5cf6 55%, #fde68a)" }
  ];
  const ALL_COSMETICS = AURA_LIST.concat(TRAIL_LIST);
  const COSMETIC_IDS = ALL_COSMETICS.map(c => c.id);

  // 7일 출석 보상 (1일차 → 7일차)
  const ATTENDANCE_REWARDS = [
    { day: 1, icon: "✦", shards: 7 },
    { day: 2, icon: "✦", shards: 10 },
    { day: 3, icon: "✦", shards: 15 },
    { day: 4, icon: "✦", shards: 18 },
    { day: 5, icon: "🎫", revive: 1 },
    { day: 6, icon: "✦", shards: 25 },
    { day: 7, icon: "🎁", shards: 50, revive: 1 }
  ];

  // 일일 미션 후보 풀 (날짜 해시 시드로 매일 중복 없는 3종 선정)
  const MISSION_POOL = [
    { id: "eat_60", type: "eat", target: 60, reward: 8, icon: "🍽️", name: "천체 60개 흡수", enName: "Absorb 60 bodies" },
    { id: "eat_150", type: "eat", target: 150, reward: 15, icon: "🍽️", name: "천체 150개 흡수", enName: "Absorb 150 bodies" },
    { id: "reach_10", type: "reach", target: 10, reward: 10, icon: "🚀", name: "Lv.10 도달", enName: "Reach Lv.10" },
    { id: "reach_15", type: "reach", target: 15, reward: 15, icon: "🌟", name: "Lv.15 도달", enName: "Reach Lv.15" },
    { id: "active_2", type: "active", target: 2, reward: 10, icon: "⚡", name: "액티브 스킬 2회 발동", enName: "Activate active skill 2 times" },
    { id: "active_5", type: "active", target: 5, reward: 15, icon: "💥", name: "액티브 스킬 5회 발동", enName: "Activate active skill 5 times" },
    { id: "play_1", type: "play", target: 1, reward: 7, icon: "🕹️", name: "1판 완주/종료", enName: "Finish 1 run" },
    { id: "shards_25", type: "shards", target: 25, reward: 12, icon: "✦", name: "별조각 25개 획득", enName: "Earn 25 Star Shards" }
  ];

  // 업적 8종 (달성 후 수령 시 별조각 + 칭호 획득)
  const ACHIEVEMENTS = [
    { id: "first_play", icon: "🚀", reward: 7, name: "첫 출항", enName: "First Launch", desc: "1판 플레이", enDesc: "Play 1 run", title: "신입 탐험가", enTitle: "Rookie Explorer" },
    { id: "lv_7", icon: "🌍", reward: 10, name: "지구 궤도 돌파", enName: "Earth Orbit Breakthrough", desc: "Lv.7 달성", enDesc: "Reach Lv.7", title: "지구 수호자", enTitle: "Earth Guardian" },
    { id: "lv_15", icon: "☀️", reward: 15, name: "항성의 주인", enName: "Lord of Stars", desc: "Lv.15 달성", enDesc: "Reach Lv.15", title: "태양의 주인", enTitle: "Sun Sovereign" },
    { id: "lv_22", icon: "🕳️", reward: 35, name: "블랙홀 각성", enName: "Black Hole Awakening", desc: "Lv.22 블랙홀 진화", enDesc: "Evolve into Lv.22 Black Hole", title: "블랙홀 지배자", enTitle: "Black Hole Ruler" },
    { id: "lv_26", icon: "🌌", reward: 70, name: "우주 정복자", enName: "Cosmos Conqueror", desc: "Lv.26 달성 (진 엔딩)", enDesc: "Reach Lv.26 (True Ending)", title: "우주 정복자", enTitle: "Cosmos Conqueror" },
    { id: "eat_andromeda", icon: "💫", reward: 80, name: "은하 포식자", enName: "Galaxy Devourer", desc: "안드로메다 은하 1회 포식", enDesc: "Devour the Andromeda Galaxy once", title: "은하 포식자", enTitle: "Galaxy Devourer" },
    { id: "active_20", icon: "💥", reward: 25, name: "필살기 장인", enName: "Finisher Master", desc: "액티브 누적 20회 발동", enDesc: "Activate active skills 20 times total", title: "필살기 장인", enTitle: "Finisher Master" },
    { id: "awake_3", icon: "👑", reward: 35, name: "각성 수집가", enName: "Awakening Collector", desc: "각성 도감 3종 해금", enDesc: "Unlock 3 awakened skills", title: "각성 마스터", enTitle: "Awakening Master" }
  ];

  // 오늘의 특수 모드 4종 (날짜 해시 시드로 매일 1개 로테이션)
  const TODAY_MODES = [
    { id: "bh_rush", icon: "🕳️", name: "블랙홀 러시", enName: "Black Hole Rush", desc: "적 블랙홀 출현율 1.8× · 별조각 ×1.15", enDesc: "Enemy black hole rate 1.8× · Shards ×1.15", shardMul: 1.15, bhRateMul: 1.8 },
    { id: "fast_xp", icon: "⚡", name: "초고속 성장", enName: "Hyper Growth", desc: "진화 필요 EXP -20% · 별조각 ×1.05", enDesc: "Required EXP -20% · Shards ×1.05", shardMul: 1.05, expReqMul: 0.8 },
    { id: "active_fest", icon: "💥", name: "필살기 축제", enName: "Finisher Fest", desc: "액티브 쿨타임 -35% · 별조각 ×1.1", enDesc: "Active cooldown -35% · Shards ×1.1", shardMul: 1.1, chargeReqMul: 0.65 },
    { id: "meteor_storm", icon: "☄️", name: "소행성 폭풍", enName: "Meteor Storm", desc: "스폰 밀도 +35% · 별조각 ×1.15", enDesc: "Spawn density +35% · Shards ×1.15", shardMul: 1.15, spawnMul: 1.35 }
  ];

  // ---------- 내부 상태 ----------
  let cosUnlocked = ["aura_default", "trail_default"];
  let auraEq = "aura_default";
  let trailEq = "trail_default";
  let attendance = { day: 0, lastDate: "" };
  let daily = null; // { date, items: [{ id, progress, claimed }] }
  let achClaimed = [];
  let achStats = { plays: 0, activeUses: 0, andromedaEats: 0 };
  let titleEq = "";
  const ACH_EXT = {}; // 4단계 확장 업적(hell_clear 등) 달성 판정 — boss.js가 등록
  let lobbyModeOn = false; // 로비 토글 (일반=false / 오늘의 모드=true) — 저장 안 함
  let runMode = null;      // 이번 판에 적용 중인 모드 정의 (없으면 null)
  let runActive = false;
  let runEnded = false;
  let playCounted = false;
  let trailHist = [];      // 최근 플레이어 위치 이력 (최대 18점)
  let shardCarry = 0;      // 별조각 배수 소수점 이월
  let dateOverride = null; // 테스트용 날짜 고정 (YYYY-MM-DD)
  const TRAIL_MAX = 18;

  function lsGet(k) { try { return localStorage.getItem(k); } catch (e) { return null; } }
  function lsSet(k, v) { try { localStorage.setItem(k, v); } catch (e) {} }
  function pad2(n) { return n < 10 ? "0" + n : String(n); }
  function realDateStr() {
    const d = new Date();
    return d.getFullYear() + "-" + pad2(d.getMonth() + 1) + "-" + pad2(d.getDate());
  }
  function todayStr() { return dateOverride || realDateStr(); }

  function hashStr(s) {
    let h = 2166136261 >>> 0;
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h >>> 0;
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      let t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  // ---------- 로드 ----------
  function loadAll() {
    try {
      const rawCos = JSON.parse(lsGet("sg2_cos_unlocked") || "null");
      if (Array.isArray(rawCos)) {
        const valid = rawCos.filter(id => COSMETIC_IDS.includes(id));
        if (!valid.includes("aura_default")) valid.unshift("aura_default");
        if (!valid.includes("trail_default")) valid.push("trail_default");
        cosUnlocked = Array.from(new Set(valid));
      }
    } catch (e) { cosUnlocked = ["aura_default", "trail_default"]; }
    const rawAura = lsGet("sg2_aura_eq");
    auraEq = (rawAura && cosUnlocked.includes(rawAura) && AURA_LIST.some(a => a.id === rawAura)) ? rawAura : "aura_default";
    const rawTrail = lsGet("sg2_trail_eq");
    trailEq = (rawTrail && cosUnlocked.includes(rawTrail) && TRAIL_LIST.some(t => t.id === rawTrail)) ? rawTrail : "trail_default";
    try {
      const rawAtt = JSON.parse(lsGet("sg2_attendance") || "null");
      if (rawAtt && typeof rawAtt === "object") {
        const d = Math.floor(Number(rawAtt.day) || 0);
        attendance = { day: Math.max(0, Math.min(7, d)), lastDate: typeof rawAtt.lastDate === "string" ? rawAtt.lastDate : "" };
      }
    } catch (e) { attendance = { day: 0, lastDate: "" }; }
    try {
      const rawDaily = JSON.parse(lsGet("sg2_daily_missions") || "null");
      if (rawDaily && typeof rawDaily === "object" && typeof rawDaily.date === "string" && Array.isArray(rawDaily.items)) {
        const items = [];
        for (const it of rawDaily.items) {
          if (!it || typeof it.id !== "string" || !MISSION_POOL.some(p => p.id === it.id)) continue;
          if (items.some(x => x.id === it.id)) continue;
          const def = getMissionDef(it.id);
          items.push({ id: it.id, progress: Math.max(0, Math.min(def.target, Math.floor(Number(it.progress) || 0))), claimed: !!it.claimed });
        }
        if (items.length === 3) daily = { date: rawDaily.date, items };
      }
    } catch (e) { daily = null; }
    try {
      const rawAch = JSON.parse(lsGet("sg2_ach_claimed") || "null");
      if (Array.isArray(rawAch)) achClaimed = Array.from(new Set(rawAch.filter(id => ACHIEVEMENTS.some(a => a.id === id))));
    } catch (e) { achClaimed = []; }
    try {
      const rawStats = JSON.parse(lsGet("sg2_ach_stats") || "null");
      if (rawStats && typeof rawStats === "object") {
        achStats = {
          plays: Math.max(0, Math.floor(Number(rawStats.plays) || 0)),
          activeUses: Math.max(0, Math.floor(Number(rawStats.activeUses) || 0)),
          andromedaEats: Math.max(0, Math.floor(Number(rawStats.andromedaEats) || 0))
        };
      }
    } catch (e) { achStats = { plays: 0, activeUses: 0, andromedaEats: 0 }; }
    const rawTitle = lsGet("sg2_title_eq");
    titleEq = (rawTitle && achClaimed.includes(rawTitle) && ACHIEVEMENTS.some(a => a.id === rawTitle)) ? rawTitle : "";
  }

  function saveCos() { lsSet("sg2_cos_unlocked", JSON.stringify(cosUnlocked)); }
  function saveAttendance() { lsSet("sg2_attendance", JSON.stringify(attendance)); }
  function saveDaily() { if (daily) lsSet("sg2_daily_missions", JSON.stringify(daily)); }
  function saveAchClaimed() { lsSet("sg2_ach_claimed", JSON.stringify(achClaimed)); }
  function saveAchStats() { lsSet("sg2_ach_stats", JSON.stringify(achStats)); }

  // ---------- 외부(ui/engine) 연동 유틸 ----------
  function notifyChange() {
    if (typeof MetaUI !== "undefined" && MetaUI && typeof MetaUI.onMetaChange === "function") {
      try { MetaUI.onMetaChange(); } catch (e) {}
    }
  }
  function grantShards(n) {
    const v = Math.max(0, Math.floor(Number(n) || 0));
    if (v <= 0) return 0;
    try {
      starShards = Math.max(0, Math.floor(starShards || 0)) + v;
      if (typeof saveStarShards === "function") saveStarShards();
      if (typeof updateShardDisplays === "function") updateShardDisplays();
    } catch (e) {}
    return v;
  }
  function grantRevive(n) {
    const v = Math.max(0, Math.floor(Number(n) || 0));
    if (v <= 0) return 0;
    try {
      reviveTickets = Math.max(0, Math.floor(reviveTickets || 0)) + v;
      lsSet("sg2_revives", String(reviveTickets));
      if (typeof refreshShopUI === "function") refreshShopUI();
    } catch (e) {}
    return v;
  }

  // ---------- 스킨(오라/트레일) ----------
  function getCosmeticList(type) { return type === "trail" ? TRAIL_LIST.slice() : AURA_LIST.slice(); }
  function getCosmeticDef(id) { return ALL_COSMETICS.find(c => c.id === id) || null; }
  function isCosUnlocked(id) { return cosUnlocked.includes(id); }
  function getUnlockedCosmetics() { return cosUnlocked.slice(); }
  function getAuraEqId() { return auraEq; }
  function getTrailEqId() { return trailEq; }
  function getEquippedAura() { return AURA_LIST.find(a => a.id === auraEq) || AURA_LIST[0]; }
  function getEquippedTrail() { return TRAIL_LIST.find(t => t.id === trailEq) || TRAIL_LIST[0]; }
  function buyCosmetic(id) {
    const def = getCosmeticDef(id);
    if (!def) return false;
    if (cosUnlocked.includes(id)) return false; // 이미 보유
    const cost = Math.max(0, Math.floor(def.cost || 0));
    let cur = 0;
    try { cur = Math.max(0, Math.floor(starShards || 0)); } catch (e) { cur = 0; }
    if (cur < cost) return false; // 부족 거부
    try {
      starShards = cur - cost;
      if (typeof saveStarShards === "function") saveStarShards();
    } catch (e) {}
    cosUnlocked.push(id);
    saveCos();
    if (typeof updateShardDisplays === "function") updateShardDisplays();
    notifyChange();
    return true;
  }
  function equipCosmetic(id) {
    const def = getCosmeticDef(id);
    if (!def || !cosUnlocked.includes(id)) return false;
    if (def.type === "aura") { auraEq = id; lsSet("sg2_aura_eq", id); }
    else { trailEq = id; lsSet("sg2_trail_eq", id); }
    notifyChange();
    return true;
  }

  // ---------- 7일 출석 ----------
  function getAttendanceState() {
    const today = todayStr();
    const claimedToday = attendance.lastDate === today;
    // 7일차까지 모두 받고 날짜가 바뀌면 다음 날 1일차부터 새 순환
    const cycleDay = (attendance.day >= 7 && !claimedToday) ? 0 : attendance.day;
    const nextDay = cycleDay >= 7 ? 1 : cycleDay + 1;
    return { day: attendance.day, lastDate: attendance.lastDate, claimedToday, cycleDay, nextDay, canClaim: !claimedToday };
  }
  function claimAttendance() {
    const today = todayStr();
    if (attendance.lastDate === today) return null; // 당일 중복 수령 차단
    const nextDay = attendance.day >= 7 ? 1 : attendance.day + 1;
    const rw = ATTENDANCE_REWARDS[nextDay - 1];
    if (!rw) return null;
    if (rw.shards) grantShards(rw.shards);
    if (rw.revive) grantRevive(rw.revive);
    attendance = { day: nextDay, lastDate: today };
    saveAttendance();
    notifyChange();
    return { day: nextDay, shards: rw.shards || 0, revive: rw.revive || 0 };
  }

  // ---------- 일일 미션 ----------
  function getMissionDef(id) { return MISSION_POOL.find(p => p.id === id) || null; }
  function buildDailyFor(dateStr) {
    const rnd = mulberry32(hashStr("missions:" + dateStr));
    const pool = MISSION_POOL.slice();
    for (let i = pool.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      const tmp = pool[i]; pool[i] = pool[j]; pool[j] = tmp;
    }
    // 중복 없는 3종: 같은 id는 물론 같은 유형(type)도 겹치지 않게 서로 다른 유형 3개를 뽑는다
    const picked = [];
    const usedTypes = new Set();
    for (const p of pool) {
      if (picked.length >= 3) break;
      if (usedTypes.has(p.type)) continue;
      usedTypes.add(p.type);
      picked.push(p);
    }
    for (const p of pool) {
      if (picked.length >= 3) break;
      if (!picked.includes(p)) picked.push(p);
    }
    return { date: dateStr, items: picked.slice(0, 3).map(p => ({ id: p.id, progress: 0, claimed: false })) };
  }
  function ensureDaily() {
    const ds = todayStr();
    if (daily && daily.date === ds && Array.isArray(daily.items) && daily.items.length === 3) return daily;
    daily = buildDailyFor(ds);
    saveDaily();
    return daily;
  }
  function getDailyMissions() {
    const d = ensureDaily();
    return d.items.map(it => {
      const def = getMissionDef(it.id);
      return { id: it.id, progress: it.progress, claimed: it.claimed, target: def.target, reward: def.reward, type: def.type, icon: def.icon, name: def.name, enName: def.enName, done: it.progress >= def.target };
    });
  }
  function addMissionByType(type, n) {
    const d = ensureDaily();
    let changed = false;
    for (const it of d.items) {
      const def = getMissionDef(it.id);
      if (!def || def.type !== type) continue;
      const before = it.progress;
      it.progress = Math.min(def.target, it.progress + n);
      if (it.progress !== before) changed = true;
    }
    if (changed) saveDaily();
    return changed;
  }
  function missionReach(level) {
    const d = ensureDaily();
    let changed = false;
    for (const it of d.items) {
      const def = getMissionDef(it.id);
      if (!def || def.type !== "reach") continue;
      const v = Math.min(def.target, Math.max(0, Math.floor(level)));
      if (v > it.progress) { it.progress = v; changed = true; }
    }
    if (changed) saveDaily();
    return changed;
  }
  function claimMission(id) {
    const d = ensureDaily();
    const it = d.items.find(x => x.id === id);
    const def = it ? getMissionDef(it.id) : null;
    if (!it || !def) return 0;
    if (it.claimed) return 0;          // 중복 수령 차단
    if (it.progress < def.target) return 0; // 미달성 거부
    it.claimed = true;
    saveDaily();
    grantShards(def.reward);
    notifyChange();
    return def.reward;
  }

  // ---------- 업적 & 칭호 ----------
  function getBestStageVal() {
    try { if (typeof bestStage !== "undefined") return Number(bestStage) || 1; } catch (e) {}
    return Number(lsGet("sg2_best_stage") || 1) || 1;
  }
  function getAwakenCount() {
    try { if (typeof unlockedAwake !== "undefined" && unlockedAwake && typeof unlockedAwake.size === "number") return unlockedAwake.size; } catch (e) {}
    try { const arr = JSON.parse(lsGet("sg2_unlocked_awake") || "[]"); return Array.isArray(arr) ? arr.length : 0; } catch (e) { return 0; }
  }
  function isAchievementDone(id) {
    if (typeof ACH_EXT[id] === "function") return !!ACH_EXT[id]();
    switch (id) {
      case "first_play": return achStats.plays >= 1;
      case "lv_7": return getBestStageVal() >= 7;
      case "lv_15": return getBestStageVal() >= 15;
      case "lv_22": return getBestStageVal() >= 22;
      case "lv_26": return getBestStageVal() >= 26;
      case "eat_andromeda": return achStats.andromedaEats >= 1;
      case "active_20": return achStats.activeUses >= 20;
      case "awake_3": return getAwakenCount() >= 3;
    }
    return false;
  }
  function isAchievementClaimed(id) { return achClaimed.includes(id); }
  function getAchievements() {
    return ACHIEVEMENTS.map(a => ({
      id: a.id, icon: a.icon, reward: a.reward, name: a.name, enName: a.enName, desc: a.desc, enDesc: a.enDesc,
      title: a.title, enTitle: a.enTitle,
      done: isAchievementDone(a.id), claimed: achClaimed.includes(a.id), equipped: titleEq === a.id
    }));
  }
  function claimAchievement(id) {
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a) return 0;
    if (achClaimed.includes(id)) return 0; // 중복 수령 차단
    if (!isAchievementDone(id)) return 0;   // 미달성 거부
    achClaimed.push(id);
    saveAchClaimed();
    grantShards(a.reward);
    notifyChange();
    return a.reward;
  }
  function getTitleEqId() { return titleEq; }
  function getEquippedTitle() {
    if (!titleEq) return null;
    const a = ACHIEVEMENTS.find(x => x.id === titleEq);
    if (!a || !achClaimed.includes(titleEq)) return null;
    return { id: a.id, title: a.title, enTitle: a.enTitle };
  }
  function equipTitle(id) {
    if (!id) { titleEq = ""; lsSet("sg2_title_eq", ""); notifyChange(); return true; }
    const a = ACHIEVEMENTS.find(x => x.id === id);
    if (!a || !achClaimed.includes(id)) return false;
    titleEq = id;
    lsSet("sg2_title_eq", id);
    notifyChange();
    return true;
  }
  function getAchStats() { return { plays: achStats.plays, activeUses: achStats.activeUses, andromedaEats: achStats.andromedaEats }; }
  // 4단계 확장 업적 등록 (boss.js의 hell_clear 등) — 등록 시 저장된 수령/칭호를 다시 대조한다
  function addAchievement(def, doneFn) {
    if (!def || !def.id || ACHIEVEMENTS.some(a => a.id === def.id)) return false;
    ACHIEVEMENTS.push(def);
    if (typeof doneFn === "function") ACH_EXT[def.id] = doneFn;
    try {
      const rawAch = JSON.parse(lsGet("sg2_ach_claimed") || "null");
      if (Array.isArray(rawAch)) achClaimed = Array.from(new Set(rawAch.filter(id => ACHIEVEMENTS.some(a => a.id === id))));
    } catch (e) {}
    const rawTitle = lsGet("sg2_title_eq");
    titleEq = (rawTitle && achClaimed.includes(rawTitle) && ACHIEVEMENTS.some(a => a.id === rawTitle)) ? rawTitle : "";
    notifyChange();
    return true;
  }

  // ---------- 오늘의 특수 모드 ----------
  let todayCache = { date: "", mode: null };
  function getTodayMode(dateStr) {
    const ds = dateStr || todayStr();
    if (!todayCache.mode || todayCache.date !== ds) {
      const idx = hashStr("mode:" + ds) % TODAY_MODES.length;
      todayCache = { date: ds, mode: TODAY_MODES[idx] };
    }
    return todayCache.mode;
  }
  function getModeById(id) { return TODAY_MODES.find(m => m.id === id) || null; }
  function isLobbyModeOn() { return lobbyModeOn; }
  function setLobbyMode(on) { lobbyModeOn = !!on; notifyChange(); }
  function getRunMode() { return runMode; }
  function isModeActive(id) { return !!runMode && runMode.id === id; }
  function bhRateMul() { return isModeActive("bh_rush") ? 1.8 : 1; }
  function expReqMul() { return isModeActive("fast_xp") ? 0.8 : 1; }
  function chargeReqMul() { return isModeActive("active_fest") ? 0.65 : 1; }
  function spawnMul() { return isModeActive("meteor_storm") ? 1.35 : 1; }
  function shardMul() {
    const dm = runMode ? (runMode.shardMul || 1) : 1;
    const diff = (typeof BOSS !== "undefined" && BOSS && typeof BOSS.shardMul === "function") ? BOSS.shardMul() : 1;
    return dm * diff; // 오늘의 모드 × 난이도
  }
  function xpNeed(stage) {
    const base = (stage >= 21) ? 700 : ((typeof STAGES !== "undefined" && STAGES[stage]) ? STAGES[stage].xp : 0);
    return Math.max(1, Math.round(base * expReqMul()));
  }

  // ---------- 인게임/정산 훅 ----------
  function recordTrail(x, y, r) {
    if (!runActive || runEnded) return;
    const rr = r || 10;
    const last = trailHist[trailHist.length - 1];
    if (last) {
      const dx = x - last.x, dy = y - last.y;
      const d2 = dx * dx + dy * dy;
      const step = Math.max(0.5, rr * 0.28);
      if (d2 < step * step) return;
      if (d2 > rr * rr * 25) trailHist = []; // 워프 등 순간이동은 꼬리 끊기
    }
    trailHist.push({ x, y, r: rr });
    while (trailHist.length > TRAIL_MAX) trailHist.shift();
  }
  function getTrailHistory() { return trailHist; }

  function scaleRunShards(n) {
    n = Math.floor(Number(n) || 0);
    if (n <= 0) return 0;
    const mul = shardMul();
    if (mul === 1) return n;
    const total = n * mul + shardCarry;
    const add = Math.floor(total + 1e-9);
    shardCarry = total - add;
    return add;
  }

  function onRunStart() {
    if (runActive && !runEnded) onRunEnd(); // 이전 판이 끝나지 않은 채 새 판 시작 → 종료 처리
    runActive = true; runEnded = false; playCounted = false;
    trailHist = [];
    shardCarry = 0;
    runMode = lobbyModeOn ? getTodayMode() : null;
    achStats.plays = Math.max(0, achStats.plays) + 1; // 1판 플레이 카운트
    saveAchStats();
    ensureDaily();
    notifyChange();
  }
  function onRunEnd() {
    if (!runActive) return;
    if (runEnded) return;
    runEnded = true;
    if (!playCounted) { playCounted = true; addMissionByType("play", 1); }
    notifyChange();
  }
  function onRevive() {
    if (runActive) runEnded = false; // 부활 → 같은 판 계속 (모드 유지)
  }
  function onExitToLobby() {
    if (runActive) onRunEnd();
    runActive = false; runEnded = false; playCounted = false;
    runMode = null;
    trailHist = [];
    shardCarry = 0;
    notifyChange();
  }
  function onLevelReached(level) {
    const changed = missionReach(level);
    if (changed) notifyChange();
    if (typeof BOSS !== "undefined" && BOSS && typeof BOSS.onLevelReached === "function") BOSS.onLevelReached(level);
  }
  function onAbsorb(n) {
    const nn = Math.max(0, Math.floor(Number(n) || 0));
    if (nn <= 0) return;
    addMissionByType("eat", nn);
    ensureDaily();
  }
  function onShardsEarned(n) {
    const nn = Math.max(0, Math.floor(Number(n) || 0));
    if (nn <= 0) return;
    addMissionByType("shards", nn);
  }
  function onActiveUse() {
    achStats.activeUses = Math.max(0, achStats.activeUses) + 1;
    saveAchStats();
    addMissionByType("active", 1);
  }
  function onAndromedaEat() {
    achStats.andromedaEats = Math.max(0, achStats.andromedaEats) + 1;
    saveAchStats();
  }

  // ---------- 보상 배지 ----------
  function hasAttendanceClaim() { return attendance.lastDate !== todayStr(); }
  function hasMissionClaim() {
    const d = ensureDaily();
    return d.items.some(it => {
      const def = getMissionDef(it.id);
      return def && !it.claimed && it.progress >= def.target;
    });
  }
  function hasAchClaim() { return ACHIEVEMENTS.some(a => !achClaimed.includes(a.id) && isAchievementDone(a.id)); }
  function hasAnyReward() { return hasAttendanceClaim() || hasMissionClaim() || hasAchClaim(); }

  // ---------- 테스트용 ----------
  function _setDateOverride(ds) {
    dateOverride = ds || null;
    todayCache = { date: "", mode: null };
  }

  loadAll();
  ensureDaily();

  return {
    // 데이터
    AURA_LIST, TRAIL_LIST, ATTENDANCE_REWARDS, MISSION_POOL, ACHIEVEMENTS, TODAY_MODES, TRAIL_MAX,
    // 스킨
    getCosmeticList, getCosmeticDef, isCosUnlocked, getUnlockedCosmetics, getAuraEqId, getTrailEqId,
    getEquippedAura, getEquippedTrail, buyCosmetic, equipCosmetic,
    // 출석
    getAttendanceState, claimAttendance,
    // 미션
    getMissionDef, getDailyMissions, claimMission,
    // 업적/칭호
    getAchievements, isAchievementDone, isAchievementClaimed, claimAchievement, getTitleEqId, getEquippedTitle, equipTitle, getAchStats, addAchievement,
    // 모드
    getTodayMode, getModeById, isLobbyModeOn, setLobbyMode, getRunMode, isModeActive,
    bhRateMul, expReqMul, chargeReqMul, spawnMul, shardMul, xpNeed, scaleRunShards,
    // 훅
    recordTrail, getTrailHistory, onRunStart, onRunEnd, onRevive, onExitToLobby,
    onLevelReached, onAbsorb, onShardsEarned, onActiveUse, onAndromedaEat,
    // 배지
    hasAttendanceClaim, hasMissionClaim, hasAchClaim, hasAnyReward,
    // 유틸
    todayStr, hashStr, _setDateOverride
  };
})();
