// 행성 키우기 · 게임 로직 — 게임 상태 · 스폰/충돌/성장(레벨업) · 드래그 조작 · 메인 루프(step)
// 게임 상태
let playing = false;
let pausedForPerk = false;
let pausedForModal = false;
let winShown = false;
let finaleShown = false; // Lv.26 만렙 진 엔딩 1회 출력 플래그
let winModalMode = "bh"; // "bh" = Lv.22 블랙홀 진화 모달 / "finale" = Lv.26 만렙 진 엔딩 모달
let galaxySlain = localStorage.getItem("sg2_andromeda_eaten") === "1"; // 안드로메다 은하 포식 완료 기록
let startTime = 0;
let perks = { magnet:0, speed:0, shield:0, xp:0, sat:0, slow:0, wave:0, crit:0, dodge:0, spawn:0, inv:0, chain:0 };
let awakened = {};
let waveTimer = 0;
let waveRings = [];
let maxHp = 100;
const START_STAGE = 0; // 게임 시작 레벨 Lv.1 (0-based index 0)
const TEST_GOD_MODE = false; // 테스트용 무적 모드 (정식 출시: false)
let player = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, stage: START_STAGE, xp: 0, hp: 100, inv: 0, bounce: 0 };
let entities = [];
let particles = [];
let burstRings = [];
let floats = [];
let eatCount = 0;
let totalEatCount = 0;
try {
  const _te = Math.floor(Number(localStorage.getItem("sg2_total_eat") || 0));
  const _be = Math.floor(Number(localStorage.getItem("sg2_best_eat") || 0));
  totalEatCount = Number.isFinite(_te) && _te > 0 ? _te : (Number.isFinite(_be) && _be > 0 ? _be : 0);
} catch (e) { totalEatCount = 0; }
function saveTotalEat() {
  try { localStorage.setItem("sg2_total_eat", String(totalEatCount)); } catch (e) {}
}
let tClock = 0;
let camZoom = 1.38;
let bgOffX = 0, bgOffY = 0;
let comets = [];
let regenTimer = 0;
let shards = []; // 박치기/파괴 시 튀어나오는 흡수 가능한 미니 파편들
let healCore = null; // 체력 40% 이하일 때만 뜨는 긴급 회복 코어 (+20 HP, 동시 1개)
let nebulaZones = []; // 활성 말머리성운 범위 { x, y, r, life, maxLife } — 반경 안 천체만 0.42× 슬로우 (동시 최대 3개)
let nebulaSlowTimer = 0; // 가장 오래 남은 성운 범위의 잔여 시간(초) — 표시·검증용 (실제 슬로우 판정은 엔티티별 범위 포함 여부)
let ambientRocks = []; // 내 중력권 주위를 도는 작은 암석/조각들
let activeTraits = {}; // 선택한 천체 특성 (5/10/15단계)
let traitQueue = []; // 진화 직후 열릴 특성 모달 큐
let shakeAmt = 0; // 박치기/폭발 시 화면 미세 쉐이크
let traitRegenTimer = 0;

// ⚡ 2단계: 영구 재화 '별조각' + 액티브 스킬 4종 상태/저장/실행
let starShards = 0;
try {
  const _savedShards = Math.floor(Number(localStorage.getItem("sg2_star_shards") || 0));
  starShards = Number.isFinite(_savedShards) && _savedShards > 0 ? _savedShards : 0;
} catch (e) { starShards = 0; }
let activeUnlocked = new Set(["supernova"]); // 정식 기본: 초신성(무료)만 해금 — 특이점 60 · 유성우 150 · 차원 붕괴 300
let activeLevels = { meteor: 1, singularity: 1, supernova: 1, collapse: 1 };
let activeEquipped = "supernova"; // 1번 슬롯 호환용 (activeEquippedSlots[0] 미러)
let activeEquippedSlots = ["supernova", null]; // ⚔️ 2슬롯 동시 장착 [슬롯1, 슬롯2] (해금된 스킬만 · 중복 없음)
let activeGauge = 0; // 1번 슬롯 호환용 (activeGauges[0] 미러)
let activeGauges = [0, 0]; // ⚔️ 슬롯별 독립 쿨타임 게이지
function pickOtherUnlockedActive(excludeId) {
  const other = ACTIVE_SKILLS.find(s => activeUnlocked.has(s.id) && s.id !== excludeId);
  return other ? other.id : null;
}
function loadActiveSkillState() {
  const validIds = ACTIVE_SKILLS.map(s => s.id);
  let migrated = false;
  let unlocked = ["supernova"];
  try {
    const raw = JSON.parse(localStorage.getItem("sg2_active_unlocked") || "null");
    if (Array.isArray(raw)) {
      if (raw.includes("warp")) migrated = true;
      unlocked = raw.map(id => id === "warp" ? "meteor" : id).filter(id => validIds.includes(id));
      if (!unlocked.includes("supernova")) unlocked.unshift("supernova");
    }
  } catch (e) {}
  activeUnlocked = new Set(unlocked);
  const levels = { meteor: 1, singularity: 1, supernova: 1, collapse: 1 };
  try {
    const rawLv = JSON.parse(localStorage.getItem("sg2_active_levels") || "null");
    if (rawLv && typeof rawLv === "object") {
      if (rawLv.warp !== undefined) migrated = true;
      const src = Object.assign({}, rawLv);
      if (src.meteor === undefined && src.warp !== undefined) src.meteor = src.warp; // 구 저장값 warp → meteor 승계
      for (const s of ACTIVE_SKILLS) {
        if (src[s.id] !== undefined) {
          const v = Math.floor(Number(src[s.id]));
          levels[s.id] = Number.isFinite(v) ? Math.max(1, Math.min(10, v)) : 1;
        }
      }
    }
  } catch (e) {}
  activeLevels = levels;
  let eq = "supernova";
  try {
    let rawEq = localStorage.getItem("sg2_active_equipped") || "supernova";
    if (rawEq === "warp") { rawEq = "meteor"; migrated = true; }
    if (validIds.includes(rawEq) && activeUnlocked.has(rawEq)) eq = rawEq;
  } catch (e) {}
  // ⚔️ 2슬롯 장착 상태 로드 (없으면 기존 단일 장착값을 슬롯 1로, 해금된 다른 스킬을 슬롯 2로 자동 채움)
  let slots = null;
  try {
    const rawSlots = JSON.parse(localStorage.getItem("sg2_active_equipped_slots") || "null");
    if (Array.isArray(rawSlots) && rawSlots.length > 0) {
      const norm = v => (v === "warp" ? "meteor" : v);
      const a = norm(rawSlots[0]);
      const b = norm(rawSlots[1]);
      const aOk = typeof a === "string" && validIds.includes(a) && activeUnlocked.has(a);
      const bOk = typeof b === "string" && validIds.includes(b) && activeUnlocked.has(b) && b !== a;
      if (aOk && bOk) slots = [a, b];
      else if (aOk) slots = [a, null];
      else if (bOk) slots = [b, null];
      if (slots && (slots[0] !== rawSlots[0] || (slots[1] || null) !== (rawSlots[1] || null))) migrated = true;
    }
  } catch (e) {}
  if (!slots) {
    const first = activeUnlocked.has(eq) ? eq : (ACTIVE_SKILLS.find(s => activeUnlocked.has(s.id)) || ACTIVE_SKILLS[0]).id;
    slots = [first, pickOtherUnlockedActive(first)];
    migrated = true; // 최초 2슬롯 저장값 생성
  } else if (!slots[1]) {
    const fill = pickOtherUnlockedActive(slots[0]);
    if (fill) { slots[1] = fill; migrated = true; } // 빈 슬롯 2는 해금된 다른 스킬로 자동 채움
  }
  activeEquippedSlots = slots;
  activeEquipped = slots[0];
  if (activeEquipped !== eq) migrated = true; // 기존 단일 키도 슬롯 1과 동기화
  if (migrated) saveActiveSkillData();
}
loadActiveSkillState();
let activeFx = null;
let runShards = 0;
let runShardsBanked = 0;
let runShardsSettled = false;
let runEat = 0;

function saveStarShards() {
  try { localStorage.setItem("sg2_star_shards", String(Math.max(0, Math.floor(starShards || 0)))); } catch (e) {}
}
function saveActiveSkillData() {
  try { localStorage.setItem("sg2_active_unlocked", JSON.stringify(ACTIVE_SKILLS.filter(s => activeUnlocked.has(s.id)).map(s => s.id))); } catch (e) {}
  try { localStorage.setItem("sg2_active_levels", JSON.stringify(activeLevels)); } catch (e) {}
  try { localStorage.setItem("sg2_active_equipped", activeEquipped); } catch (e) {}
  try { localStorage.setItem("sg2_active_equipped_slots", JSON.stringify(activeEquippedSlots)); } catch (e) {}
}
function resetActiveGauges() {
  activeGauges[0] = 0;
  activeGauges[1] = 0;
  activeGauge = 0;
}
function getActiveLevel(id) {
  return Math.max(1, Math.min(10, Math.floor(activeLevels[id] || 1)));
}
const RUN_SHARD_CAP = 50;
function addRunShards(n) {
  n = Math.floor(Number(n) || 0);
  if (n === 0) return;
  if (typeof META !== "undefined") n = META.scaleRunShards(n); // 오늘의 모드 별조각 배수
  if (n <= 0) return;
  const room = Math.max(0, RUN_SHARD_CAP - runShards);
  const actual = Math.min(n, room);
  if (actual <= 0) return;
  runShards += actual;
  if (typeof META !== "undefined") META.onShardsEarned(actual);
  if (typeof updateShardDisplays === "function") updateShardDisplays();
}
function trackAbsorb(n = 1) {
  n = Math.max(0, Math.floor(Number(n) || 0));
  if (n <= 0) return;
  runEat += n;
  totalEatCount += n;
  if (totalEatCount % 10 < n) saveTotalEat();
  if (typeof META !== "undefined") META.onAbsorb(n);
  while (runEat >= 60) { runEat -= 60; addRunShards(1); }
}
function settleRunShards() {
  saveTotalEat();
  if (runShardsSettled) return 0;
  runShardsSettled = true;
  const delta = Math.max(0, runShards - runShardsBanked);
  if (delta > 0) {
    runShardsBanked = runShards;
    starShards = Math.max(0, starShards + delta);
    saveStarShards();
    if (typeof updateShardDisplays === "function") updateShardDisplays();
  }
  return delta;
}
function rearmRunShardSettlement() {
  if (runShardsSettled) runShardsSettled = false;
}
function unlockActiveSkill(id) {
  const sk = ACTIVE_SKILLS.find(s => s.id === id);
  if (!sk || activeUnlocked.has(id)) return false;
  if (starShards < sk.unlockCost) return false;
  starShards -= sk.unlockCost;
  saveStarShards();
  activeUnlocked.add(id);
  if (!activeEquippedSlots[1]) activeEquippedSlots[1] = id; // 빈 슬롯 2가 비어 있으면 새로 해금한 스킬 자동 장착
  saveActiveSkillData();
  if (typeof updateShardDisplays === "function") updateShardDisplays();
  return true;
}
function upgradeActiveSkill(id) {
  const sk = ACTIVE_SKILLS.find(s => s.id === id);
  if (!sk || !activeUnlocked.has(id)) return false;
  const lv = getActiveLevel(id);
  if (lv >= 10) return false;
  const cost = ACTIVE_UPGRADE_COSTS[lv - 1];
  if (cost === undefined || starShards < cost) return false;
  starShards -= cost;
  activeLevels[id] = lv + 1;
  saveStarShards();
  saveActiveSkillData();
  if (typeof updateShardDisplays === "function") updateShardDisplays();
  return true;
}
// ⚔️ 2슬롯 장착 — 지정한 슬롯(slotIndex 0/1)에 스킬을 낀다.
// 이미 다른 슬롯에 장착된 스킬을 고르면 두 슬롯 위치를 스왑(중복 장착 방지).
function equipActiveSkill(id, slotIndex = 0) {
  if (!ACTIVE_SKILLS.some(s => s.id === id) || !activeUnlocked.has(id)) return false;
  const idx = slotIndex === 1 ? 1 : 0;
  const other = 1 - idx;
  const before = [activeEquippedSlots[0] || null, activeEquippedSlots[1] || null];
  if (before[idx] === id) return false;
  if (before[other] === id) {
    activeEquippedSlots[other] = before[idx]; // 스왑
  }
  activeEquippedSlots[idx] = id;
  activeEquipped = activeEquippedSlots[0] || "supernova";
  for (let i = 0; i < 2; i++) {
    if ((activeEquippedSlots[i] || null) !== before[i]) activeGauges[i] = 0; // 슬롯 주인이 바뀌면 게이지는 0부터
  }
  activeGauge = activeGauges[0];
  saveActiveSkillData();
  return true;
}
function isEntityEdible(en) {
  if (!en) return false;
  if (en.stage === 22) return isMaxLv();
  if (player.stage === 21) return en.stage <= 21;
  return en.stage <= player.stage;
}
function pointSegDist(px, py, x1, y1, x2, y2) {
  const dx = x2 - x1, dy = y2 - y1;
  const len2 = dx * dx + dy * dy;
  if (len2 <= 1e-9) return Math.hypot(px - x1, py - y1);
  let t = ((px - x1) * dx + (py - y1) * dy) / len2;
  t = Math.max(0, Math.min(1, t));
  return Math.hypot(px - (x1 + dx * t), py - (y1 + dy * t));
}
function consumeAndromedaReward(en) {
  galaxySlain = true;
  if (typeof META !== "undefined") META.onAndromedaEat();
  try { localStorage.setItem("sg2_andromeda_eaten", "1"); } catch (_) {}
  eatCount += 60;
  totalEatCount += 60;
  saveTotalEat();
  player.xp += 2600;
  player.bounce = 1;
  shakeAmt = Math.max(shakeAmt, 22);
  haptic([30, 40, 30, 40, 90]);
  flashEl.classList.add("on");
  setTimeout(() => flashEl.classList.remove("on"), 220);
  for (let k = 0; k < 4; k++) {
    spawnPlanetBurst(en.x, en.y, en.r * (1.1 + k * 0.4), k % 2 === 0 ? "#fde68a" : "#c084fc", "#7c3aed");
  }
  spawnBurst(en.x, en.y, 90, "#fef08a");
  spawnBurst(en.x, en.y, 60, "#c084fc");
  spawnBurst(en.x, en.y, 60, "#7dd3fc");
  const prNow = getPlayerR();
  floats.push({ x: player.x, y: player.y - prNow - 44, text: "🌌 안드로메다 흡수!!", life: 2.8, col: "#fde68a" });
  floats.push({ x: player.x, y: player.y - prNow - 72, text: appLang === "ko" ? "우주 정복 완료 · 흡수 +60 · EXP +2600" : "COSMOS CONQUERED · +60 Ate · EXP +2600", life: 2.6, col: "#fef08a" });
  addRunShards(100);
  floats.push({ x: player.x, y: player.y - prNow - 98, text: appLang === "ko" ? "✦ +100 별조각" : "✦ +100 Star Shards", life: 2.4, col: "#fde047" });
  playEvolve();
  updateHud();
}
function computeActiveGainXp(en, opts = {}) {
  let xpBonus = 0;
  if (awakened.bigbang) xpBonus = 1;
  else if ((perks.xp || 0) >= 3) xpBonus = Math.random() < 0.55 ? 1 : 0;
  else if ((perks.xp || 0) >= 2) xpBonus = Math.random() < 0.35 ? 1 : 0;
  else if ((perks.xp || 0) === 1) xpBonus = Math.random() < 0.20 ? 1 : 0;
  const baseXp = (en.stage === 21 && player.stage >= 21)
    ? [3, 4, 5, 6, 7][Math.min(4, Math.max(0, en.bhStep ?? en.bhTier ?? 0))]
    : (en.stage === player.stage ? 3 : (en.stage === player.stage - 1 ? 2 : 1));
  let gainXp = baseXp + xpBonus;
  if (opts.singularityBonus) gainXp *= 2; // 특이점 흡입: EXP 2배 폭풍 파밍!
  const critChance = awakened.superring ? 0.18 : ((perks.crit || 0) >= 3 ? 0.16 : ((perks.crit || 0) >= 2 ? 0.11 : ((perks.crit || 0) === 1 ? 0.06 : 0)));
  if (critChance > 0 && Math.random() < critChance) gainXp *= 2;
  let traitXpMul = 1;
  if (activeTraits.crust) traitXpMul *= 0.9;
  if (activeTraits.unstable) traitXpMul *= 1.15;
  if (activeTraits.collapse) traitXpMul *= 1.2;
  return Math.max(1, Math.round(gainXp * traitXpMul));
}
function absorbEntityByActive(idx, opts = {}) {
  const en = entities[idx];
  if (!en) return false;
  if (en.stage === 22) {
    if (!isMaxLv()) return false;
    entities.splice(idx, 1);
    consumeAndromedaReward(en);
    return true;
  }
  if (!isEntityEdible(en)) return false;
  const gainXp = computeActiveGainXp(en, opts);
  eatCount += 1;
  trackAbsorb(1);
  player.xp += gainXp;
  player.bounce = 1;
  spawnBurst(en.x, en.y, 7, STAGES[en.stage].c1);
  floats.push({ x: en.x, y: en.y, text: `+${gainXp} EXP`, life: 0.85, col: en.stage === player.stage ? "#fde047" : "#7dd3fc" });
  if (Math.random() < 0.4) playEat(en.stage);
  entities.splice(idx, 1);
  return true;
}
function absorbShardByActive(idx, opts = {}) {
  const sh = shards[idx];
  if (!sh) return false;
  let sxp = sh.xp;
  if (activeTraits.collapse) sxp = Math.ceil(sxp * 1.2);
  player.xp += sxp;
  eatCount += 1;
  trackAbsorb(1);
  if (ambientRocks.length < 12) {
    ambientRocks.push({
      ang: Math.atan2(sh.y - player.y, sh.x - player.x),
      dist: 14 + Math.random() * 16,
      r: Math.max(2.0, Math.min(4.2, sh.r * 0.85)),
      spd: 0.024 + Math.random() * 0.022,
      col: sh.col,
      orbitLife: 240 + Math.random() * 120
    });
  }
  if (Math.random() < 0.35) playEat(Math.max(0, player.stage - 2));
  floats.push({ x: sh.x, y: sh.y - 4, text: `+${sxp} EXP`, life: 0.55, col: "#fde68a" });
  shards.splice(idx, 1);
  return true;
}
function buildMeteorTargets(count, goldCount) {
  const zoom = Math.max(0.02, camZoom);
  const hw = (W / 2) / zoom, hh = (H / 2) / zoom;
  const minX = W / 2 - hw * 0.9, maxX = W / 2 + hw * 0.9;
  const minY = H / 2 - hh * 0.9 + 16 / zoom, maxY = H / 2 + hh * 0.9;
  const clampX = v => Math.max(minX, Math.min(maxX, v));
  const clampY = v => Math.max(minY, Math.min(maxY, v));
  const bs = (typeof BOSS !== "undefined") ? BOSS.getState().boss : null;
  const bossIdx = [];
  if (bs) {
    for (let i = 0; i < count; i++) if (Math.random() < 0.45) bossIdx.push(i);
    while (bossIdx.length < Math.min(2, count)) {
      const cand = [];
      for (let i = 0; i < count; i++) if (bossIdx.indexOf(i) < 0) cand.push(i);
      if (!cand.length) break;
      bossIdx.push(cand[Math.floor(Math.random() * cand.length)]);
    }
  }
  const inView = entities.filter(en => en.x >= minX - en.r * 0.3 && en.x <= maxX + en.r * 0.3 && en.y >= minY - en.r * 0.3 && en.y <= maxY + en.r * 0.3);
  const edible = inView.filter(en => isEntityEdible(en));
  const hazards = inView.filter(en => !isEntityEdible(en) && en.stage > player.stage);
  const gold = {};
  let got = 0, attempts = 0;
  while (got < goldCount && attempts++ < 64) {
    const gi = Math.floor(Math.random() * count);
    if (!gold[gi]) { gold[gi] = 1; got++; }
  }
  for (let i = 0; got < goldCount && i < count; i++) if (!gold[i]) { gold[i] = 1; got++; }
  const diag = Math.max(W, H) / zoom;
  const meteors = [];
  for (let i = 0; i < count; i++) {
    let tx, ty;
    if (bossIdx.indexOf(i) >= 0) {
      tx = clampX(bs.x + (Math.random() - 0.5) * bs.r * 1.1);
      ty = clampY(bs.y + (Math.random() - 0.5) * bs.r * 1.1);
    } else {
      const pool = edible.length ? edible : hazards;
      if (pool.length) {
        const en = pool[Math.floor(Math.random() * pool.length)];
        const jr = Math.max(6 / zoom, en.r * 0.3);
        tx = clampX(en.x + (Math.random() - 0.5) * jr);
        ty = clampY(en.y + (Math.random() - 0.5) * jr);
      } else {
        tx = minX + Math.random() * (maxX - minX);
        ty = minY + Math.random() * (maxY - minY);
      }
    }
    meteors.push({
      tx, ty, isGold: !!gold[i], state: "pending", t: 0,
      fallT: 0.28 + Math.random() * 0.10,
      ox: diag * (0.34 + Math.random() * 0.07), oy: diag * (0.42 + Math.random() * 0.08)
    });
  }
  return meteors;
}
function meteorImpact(fx, mt, pr, zoom) {
  const lv = fx.lv, invZoom = 1 / zoom, tx = mt.tx, ty = mt.ty;
  const baseR = Math.max(pr * 2.2, 70 * invZoom) * (1 + lv * 0.02);
  const blastR = baseR * (mt.isGold ? 2 : 1);
  let absorbed = 0;
  for (let i = entities.length - 1; i >= 0; i--) {
    const en = entities[i];
    if (!isEntityEdible(en)) continue;
    if (Math.hypot(en.x - tx, en.y - ty) <= blastR + en.r * 0.6) {
      if (absorbEntityByActive(i, { source: "meteor" })) absorbed++;
    }
  }
  for (let si = shards.length - 1; si >= 0; si--) {
    const sh = shards[si];
    if (Math.hypot(sh.x - tx, sh.y - ty) <= blastR + sh.r) {
      if (absorbShardByActive(si, { source: "meteor" })) absorbed++;
    }
  }
  shockwavePushHazards(tx, ty, blastR * 1.18, (mt.isGold ? 15 : 7.5) + lv * 0.5);
  let debris = 3 + Math.floor(lv * 0.4);
  if (mt.isGold) debris *= 2;
  spawnShards(tx, ty, debris, Math.min(21, player.stage), pr);
  const col = mt.isGold ? "#fde047" : "#fb923c";
  burstRings.push({ x: tx, y: ty, r: baseR * 0.16, maxR: blastR * 1.15, life: 1, col });
  burstRings.push({ x: tx, y: ty, r: baseR * 0.1, maxR: blastR * 0.62, life: 0.9, col: "#fff7ed", fill: mt.isGold });
  spawnBurst(tx, ty, mt.isGold ? 34 : 16, col);
  if (mt.isGold) spawnBurst(tx, ty, 20, "#fef08a");
  shakeAmt = Math.max(shakeAmt, (mt.isGold ? 18 : 8) + lv * 0.5);
  tone(mt.isGold ? 90 : 150, mt.isGold ? 560 : 380, 0.22, "sawtooth", mt.isGold ? 0.13 : 0.09);
  tone(mt.isGold ? 1250 : 900, 220, 0.2, "triangle", 0.07);
  haptic(mt.isGold ? [24, 30, 45] : [12, 16]);
  if (typeof bossMeteorHit === "function") bossMeteorHit(tx, ty, blastR, lv, mt.isGold);
  return absorbed;
}
function shockwavePushHazards(x, y, range, power) {
  const zoom = Math.max(0.02, camZoom);
  for (const en of entities) {
    if (en.stage <= player.stage) continue;
    const dx = en.x - x, dy = en.y - y;
    const d = Math.hypot(dx, dy) || 1;
    if (d >= range) continue;
    const mul = en.stage === 22 ? 0.04 : 1;
    const fall = (1 - d / range) * mul;
    en.vx += (dx / d) * power * fall;
    en.vy += (dy / d) * power * fall;
    en.x += (dx / d) * (power * 0.35 / zoom) * fall;
    en.y += (dy / d) * (power * 0.35 / zoom) * fall;
  }
}
function detonateSupernova(fx, blastIndex) {
  const zoom = Math.max(0.02, camZoom);
  const lv = fx.lv;
  const pr = getPlayerR() * (1 + player.bounce * 0.14);
  let range = Math.max(W, H) * (0.05 + lv * 0.05) / zoom;
  if (blastIndex === 1) range *= 0.92;
  if (blastIndex === 2) range *= 1.28;
  let absorbed = 0;
  for (let i = entities.length - 1; i >= 0; i--) {
    const en = entities[i];
    if (!isEntityEdible(en)) continue;
    const d = Math.hypot(en.x - player.x, en.y - player.y);
    if (d <= range + en.r * 0.25) {
      if (absorbEntityByActive(i, { source: "supernova" })) absorbed++;
    }
  }
  for (let si = shards.length - 1; si >= 0; si--) {
    const sh = shards[si];
    if (Math.hypot(sh.x - player.x, sh.y - player.y) <= range) {
      if (absorbShardByActive(si, { source: "supernova" })) absorbed++;
    }
  }
  // 위험 천체 강한 넉백 (안드로메다는 초대형이라 약하게만 밀림)
  const knockR = range * 1.22;
  for (const en of entities) {
    if (en.stage <= player.stage) continue;
    const dx = en.x - player.x, dy = en.y - player.y;
    const d = Math.hypot(dx, dy) || 1;
    if (d >= knockR) continue;
    const mul = en.stage === 22 ? 0.05 : 1;
    const fall = (1 - d / knockR) * mul;
    const power = (blastIndex === 2 ? 20 : (7 + lv * 1.0)) * fall;
    en.vx += (dx / d) * power;
    en.vy += (dy / d) * power;
    en.x += (dx / d) * (power * 0.42 / zoom);
    en.y += (dy / d) * (power * 0.42 / zoom);
  }
  // 3~4겹 폭발 링 + 화면 흔들림 + 파티클 (Lv.10 만렙 시 압도적 플레어 버스트)
  const colA = lv >= 10 ? "#fef08a" : (lv >= 5 ? "#fde047" : "#fbbf24");
  burstRings.push({ x: player.x, y: player.y, r: pr * 0.55, maxR: range * (lv >= 10 ? 1.28 : 1.16), life: 1, col: blastIndex === 2 ? "#f472b6" : colA });
  burstRings.push({ x: player.x, y: player.y, r: pr * 0.35, maxR: range * 0.78, life: 0.95, col: lv >= 10 ? "#f472b6" : "#7dd3fc" });
  burstRings.push({ x: player.x, y: player.y, r: pr * 0.5, maxR: range * 0.42, life: 0.95, col: colA });
  if (lv >= 10) {
    burstRings.push({ x: player.x, y: player.y, r: pr * 0.25, maxR: range * 1.48, life: 1.05, col: "#c084fc" });
    flashEl.classList.add("on");
    setTimeout(() => flashEl.classList.remove("on"), 120);
  }
  burstRings.push({ x: player.x, y: player.y, r: pr * 0.4, maxR: Math.max(pr * 2.2, (lv >= 10 ? 96 : 70) / zoom), life: 0.92, col: "#ffffff", fill: true });
  spawnBurst(player.x, player.y, 42 + lv * (lv >= 10 ? 7 : 4), colA);
  spawnBurst(player.x, player.y, 26 + lv * (lv >= 10 ? 5 : 3), "#f472b6");
  if (lv >= 10) spawnBurst(player.x, player.y, 38, "#7dd3fc");
  if (blastIndex === 2) {
    spawnBurst(player.x, player.y, 88, "#ffffff");
    spawnBurst(player.x, player.y, 64, "#c084fc");
    spawnShards(player.x, player.y, 16, Math.min(21, player.stage), pr);
    flashEl.classList.add("on");
    setTimeout(() => flashEl.classList.remove("on"), 200);
    shakeAmt = Math.max(shakeAmt, 28);
    haptic([30, 35, 60]);
    tone(120, 900, 0.32, "sawtooth", 0.16);
    tone(1500, 140, 0.4, "triangle", 0.12);
  } else {
    shakeAmt = Math.max(shakeAmt, 15 + lv * 1.1);
    haptic([20, 25, 35]);
    tone(95, 720, 0.28, "sawtooth", 0.14);
    tone(1100, 180, 0.3, "triangle", 0.09);
  }
  if (typeof bossSkillHit === "function") bossSkillHit("supernova", lv, blastIndex);
  if (absorbed > 0) updateHud();
  if (!pausedForPerk && !pausedForModal) checkLevelUp(getPlayerR());
}
function activateEquippedActive(slotIndex = 0) {
  return triggerActiveSkill(slotIndex);
}
// ⚔️ 지정 슬롯(0/1)의 액티브 스킬 발동. 다른 스킬 이펙트가 이미 도는 중이면 게이지를 소모하지 않고 안전하게 무시한다.
function triggerActiveSkill(slotIndex = 0) {
  if (!playing || pausedForPerk || pausedForModal) return false;
  if (activeFx) return false;
  const si = slotIndex === 1 ? 1 : 0;
  const id = activeEquippedSlots[si];
  if (!id || !activeUnlocked.has(id)) return false;
  const sk = getActiveSkillDef(id);
  const lv = getActiveLevel(id);
  const req = getActiveChargeReq(id, lv);
  if ((activeGauges[si] || 0) < req) { haptic(8); return false; }
  activeGauges[si] = 0;
  if (si === 0) activeGauge = 0;
  if (typeof META !== "undefined") META.onActiveUse();
  const zoom = Math.max(0.02, camZoom);
  const pr = getPlayerR() * (1 + player.bounce * 0.14);
  const dur = sk.duration(lv);
  if (id === "meteor") {
    const totalCount = 5 + Math.floor((lv - 1) * 0.78); // Lv.1 5발 → Lv.10 12발
    const goldCount = lv >= 10 ? 3 : (lv >= 5 ? 1 : 0);
    activeFx = {
      type: id, lv, elapsed: 0, duration: dur, remaining: dur,
      meteors: buildMeteorTargets(totalCount, goldCount),
      spawnTimer: 0, totalCount, spawnedCount: 0, goldLeft: goldCount,
      interval: Math.max(0.05, (dur - 0.38) / totalCount)
    };
    shakeAmt = Math.max(shakeAmt, 6 + lv * 0.35);
    haptic([14, 18, 26]);
    tone(660, 170, 0.32, "sawtooth", 0.11);
    tone(90, 420, 0.42, "triangle", 0.1);
  } else if (id === "singularity") {
    const range = pr * (4.2 + lv * 0.45) * (lv >= 10 ? 1.3 : 1);
    activeFx = { type: id, lv, elapsed: 0, duration: dur, remaining: dur, range };
    shakeAmt = Math.max(shakeAmt, 6 + lv * 0.4);
    haptic([18, 22]);
    tone(170, 640, 0.36, "sine", 0.12);
    tone(340, 70, 0.42, "triangle", 0.09);
  } else if (id === "supernova") {
    activeFx = { type: id, lv, elapsed: 0, duration: dur, remaining: dur, blastTimes: [], nextBlast: 0 };
    haptic([22, 28]);
    detonateSupernova(activeFx, 0);
  } else if (id === "collapse") {
    const range = Math.max(W, H) * (0.42 + lv * 0.025) / zoom * (lv >= 10 ? 1.25 : 1);
    activeFx = { type: id, lv, elapsed: 0, duration: dur, remaining: dur, range, didKnockback: false };
    const heal = lv >= 10 ? 20 : (lv >= 5 ? 10 : 0);
    if (heal > 0 && player.hp > 0) {
      player.hp = Math.min(maxHp, player.hp + heal);
      floats.push({ x: player.x, y: player.y - pr - 14, text: `💚 +${heal} HP`, life: 1.1, col: "#4ade80" });
    }
    shakeAmt = Math.max(shakeAmt, 12 + lv * 0.4);
    haptic([26, 30, 45]);
    tone(220, 42, 0.5, "sawtooth", 0.13);
    tone(90, 28, 0.55, "triangle", 0.11);
  }
  if (activeFx) activeFx.slot = si; // 어느 슬롯 이펙트인지 기록 (버튼 표시용)
  if (typeof updateActiveSkillBtn === "function") updateActiveSkillBtn();
  return true;
}
function updateActiveSkillRuntime(dt, pr) {
  if (pausedForPerk || pausedForModal) return;
  // ⚔️ 두 슬롯 게이지는 서로 독립적으로 상시 충전 (이펙트 진행 여부와 무관)
  if (playing) {
    for (let s = 0; s < 2; s++) {
      const sid = activeEquippedSlots[s];
      if (!sid) continue;
      const req = getActiveChargeReq(sid, getActiveLevel(sid));
      if ((activeGauges[s] || 0) < req) activeGauges[s] = Math.min(req, (activeGauges[s] || 0) + dt);
    }
    activeGauge = activeGauges[0];
  }
  if (!activeFx) {
    if (playing && typeof updateActiveSkillBtn === "function") updateActiveSkillBtn();
    return;
  }
  const fx = activeFx;
  fx.elapsed += dt;
  fx.remaining = Math.max(0, fx.duration - fx.elapsed);
  const zoom = Math.max(0.02, camZoom);

  if (fx.type === "meteor") {
    if (fx.spawnedCount < fx.totalCount) {
      fx.spawnTimer -= dt;
      while (fx.spawnTimer <= 0 && fx.spawnedCount < fx.totalCount) {
        const mt = fx.meteors[fx.spawnedCount++];
        mt.state = "fall";
        if (mt.isGold) fx.goldLeft = Math.max(0, fx.goldLeft - 1);
        fx.spawnTimer += fx.interval;
      }
    }
    let absorbed = 0;
    for (let mi = 0; mi < fx.meteors.length; mi++) {
      const mt = fx.meteors[mi];
      if (mt.state !== "fall") continue;
      mt.t += dt;
      if (mt.t >= mt.fallT) {
        mt.state = "done";
        absorbed += meteorImpact(fx, mt, pr, zoom);
        if (pausedForPerk || pausedForModal) return;
      }
    }
    if (absorbed > 0) {
      updateHud();
      if (checkLevelUp(getPlayerR())) return;
    }
  } else if (fx.type === "singularity") {
    const range = fx.range;
    const pullBase = (2.2 + fx.lv * 0.4) / zoom;
    if (typeof bossSkillTick === "function") bossSkillTick("singularity", fx.lv, dt);
    let absorbed = 0;
    for (let i = entities.length - 1; i >= 0; i--) {
      const en = entities[i];
      const dx = player.x - en.x, dy = player.y - en.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d >= range) continue;
      if (isEntityEdible(en)) {
        if (d < pr + en.r * 0.78 + 4 / zoom) {
          if (absorbEntityByActive(i, { singularityBonus: true, source: "singularity" })) absorbed++;
        } else {
          const f = 1 - d / range;
          const step = Math.min(d * 0.24, pullBase * (0.55 + f));
          en.x += (dx / d) * step; en.y += (dy / d) * step;
          en.vx += (dx / d) * (0.08 + fx.lv * 0.012);
          en.vy += (dy / d) * (0.08 + fx.lv * 0.012);
        }
      } else if (fx.lv < 10 && en.stage !== 21 && en.stage !== 22) {
        // 하이리스크: Lv.10 미만에서는 위험 천체도 살짝 끌려온다!
        const f = 1 - d / range;
        const step = Math.min(d * 0.08, pullBase * 0.28 * f);
        en.x += (dx / d) * step; en.y += (dy / d) * step;
      }
    }
    for (let si = shards.length - 1; si >= 0; si--) {
      const sh = shards[si];
      const dx = player.x - sh.x, dy = player.y - sh.y;
      const d = Math.hypot(dx, dy) || 1;
      if (d >= range) continue;
      if (d < pr + sh.r + 2 / zoom) {
        if (absorbShardByActive(si, { source: "singularity" })) absorbed++;
      } else {
        const f = 1 - d / range;
        const step = Math.min(d * 0.3, pullBase * (0.7 + f));
        sh.x += (dx / d) * step; sh.y += (dy / d) * step;
      }
    }
    if (absorbed > 0) {
      updateHud();
      if (checkLevelUp(getPlayerR())) return;
    }
  } else if (fx.type === "supernova") {
    if (fx.blastTimes && fx.nextBlast < fx.blastTimes.length) {
      while (fx.nextBlast < fx.blastTimes.length && fx.elapsed >= fx.blastTimes[fx.nextBlast]) {
        const bi = fx.nextBlast + 1;
        fx.nextBlast++;
        detonateSupernova(fx, bi);
        if (pausedForPerk || pausedForModal) return;
      }
    }
  } else if (fx.type === "collapse") {
    if (!fx.didKnockback) {
      fx.didKnockback = true;
      const kr = Math.max(W, H) * 0.60 / zoom * (fx.lv >= 10 ? 1.25 : 1);
      for (const en of entities) {
        if (en.stage <= player.stage) continue;
        const dx = en.x - player.x, dy = en.y - player.y;
        const d = Math.hypot(dx, dy) || 1;
        if (d >= kr) continue;
        const mul = en.stage === 22 ? 0.06 : 1;
        const fall = (1 - d / kr) * mul;
        const pos = Math.max(pr * 0.18, 22 / zoom) * fall;
        const vel = (6.5 + fx.lv * 0.35) * fall;
        en.x += (dx / d) * pos; en.y += (dy / d) * pos;
        en.vx += (dx / d) * vel; en.vy += (dy / d) * vel;
      }
    }
    if (typeof bossSkillHit === "function") bossSkillHit("collapse", fx.lv, 0);
    const range = fx.range;
    let absorbed = 0;
    for (let i = entities.length - 1; i >= 0; i--) {
      const en = entities[i];
      if (!isEntityEdible(en)) continue;
      const d = Math.hypot(en.x - player.x, en.y - player.y);
      if (d <= range + en.r * 0.25) {
        if (absorbEntityByActive(i, { source: "collapse" })) absorbed++;
      }
    }
    for (let si = shards.length - 1; si >= 0; si--) {
      const sh = shards[si];
      if (Math.hypot(sh.x - player.x, sh.y - player.y) <= range) {
        if (absorbShardByActive(si, { source: "collapse" })) absorbed++;
      }
    }
    if (absorbed > 0) {
      updateHud();
      if (checkLevelUp(getPlayerR())) return;
    }
  }

  if (!pausedForPerk && !pausedForModal && activeFx === fx && fx.remaining <= 0) finishActiveSkill();
}
function finishActiveSkill() {
  if (!activeFx) return;
  activeFx = null;
  if (typeof updateActiveSkillBtn === "function") updateActiveSkillBtn();
}
function triggerGameOver() {
  playing = false;
  activeFx = null;
  if (typeof BOSS !== "undefined") BOSS.onGameOver();
  if (typeof META !== "undefined") META.onRunEnd();
  const gained = settleRunShards();
  if (typeof showResultShards === "function") showResultShards("over", gained);
  document.getElementById("overStage").textContent = `${player.stage + 1 + (player.bhLv || 0)} / 26`;
  document.getElementById("overEat").textContent = String(eatCount);
  refreshShopUI();
  recordTop5(player.stage + 1, eatCount);
  document.getElementById("overModal").classList.add("show");
  if (typeof updateActiveSkillBtn === "function") updateActiveSkillBtn();
}
function spawnShards(x, y, count, stage, baseR) {
  if (shards.length > 60) shards.splice(0, shards.length - 60);
  const c1 = STAGES[stage].c1;
  const c2 = STAGES[stage].c2;
  for (let k = 0; k < count; k++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.6 + Math.random() * 2.8;
    shards.push({
      x, y,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: Math.max(2.6, Math.min(5.8, baseR * 0.28 + Math.random() * 1.8)),
      col: Math.random() < 0.55 ? c1 : c2,
      life: 480, // 8초간 유지
      xp: 1,
      ang: Math.random() * Math.PI * 2
    });
  }
}
const targetZoom = () => ZOOM_BY_STAGE[Math.min(player.stage, ZOOM_BY_STAGE.length - 1)] || 1.0;
// 🌌 Lv.26 만렙(블랙홀 bhLv 4단계) = 안드로메다 은하 포식 가능 상태
const isMaxLv = () => player.stage >= 21 && (player.bhLv || 0) >= 4;

// 🛰️ 위성 포획 — Lv.1은 일반 천체를 3타 맞춰야 부순다 (피해 누적 → 0 이하면 흡수·격파)
const SAT_BODY_HP = 100;      // 일반 천체 위성 내구 (Lv.1 34 × 3타 = 102 ≥ 100 → ceil(100/34) = 3타)
const SAT_HIT_COOLDOWN = 30;  // 프레임(약 0.5초) — 위성이 같은 천체를 연속 타격하는 최소 간격
function getSatelliteDamage() {
  if (awakened.superring) return 100; // 👑 각성 ★ 초신성 링: 1타 격파
  const lv = perks.sat || 0;
  if (lv >= 3) return 67;            // ★ 위성 군단(진화): 2타 (67 × 2 = 134)
  if (lv === 2) return 50;           // Lv.2: 2타
  if (lv === 1) return 34;           // Lv.1: 3타
  return 0;
}

// 내 천체 실제 반지름 (블랙홀 Lv.22~26: 400 / 500 / 600 / 700 / 800)
function getPlayerR() {
  if (player.stage === 21) return 400 + Math.min(4, Math.max(0, player.bhLv || 0)) * 100;
  return STAGES[player.stage].r;
}

// 🌌 23단계 최종 위험요소 · 안드로메다 은하 전용 스폰 (화면 내 동시 최대 1개)
function spawnGalaxy(guaranteed = false) {
  const st = STAGES[22];
  const pad = st.r + 12;
  const worldHalfW = (W / 2) / Math.max(0.008, camZoom);
  const worldHalfH = (H / 2) / Math.max(0.008, camZoom);
  const minX = W / 2 - worldHalfW - pad;
  const maxX = W / 2 + worldHalfW + pad;
  const minY = H / 2 - worldHalfH - pad;
  const maxY = H / 2 + worldHalfH + pad;
  const side = Math.floor(Math.random() * 4);
  let x, y;
  if (side === 0) { x = minX + Math.random() * (maxX - minX); y = minY; }
  else if (side === 1) { x = maxX; y = minY + Math.random() * (maxY - minY); }
  else if (side === 2) { x = minX + Math.random() * (maxX - minX); y = maxY; }
  else { x = minX; y = minY + Math.random() * (maxY - minY); }
  const ang = Math.atan2(H / 2 - y, W / 2 - x) + (Math.random() - 0.5) * 0.4;
  const speed = 0.55 + Math.random() * 0.6;
  entities.push({
    x, y,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    stage: 22,
    bhTier: -1,
    bhStep: -1,
    bhAte: 0,
    bhScale: null,
    r: st.r,
    rot: Math.random() * Math.PI * 2,
    vrot: 0.0022 + Math.random() * 0.0014 // 천천히 회전
  });
  floats.push({
    x: player.x, y: player.y - getPlayerR() - 60,
    text: isMaxLv() ? (appLang === "ko" ? "🌌 안드로메다 은하 출현! (포식 가능)" : "🌌 Andromeda Galaxy appeared! (EDIBLE)")
                   : (appLang === "ko" ? "🌌 안드로메다 은하 출현!" : "🌌 Andromeda Galaxy appeared!"),
    life: guaranteed ? 2.6 : 2.0, col: "#fde68a"
  });
}

function spawnEntity(initial = false) {
  // 🎯 보스전 집중: 보스가 살아 있는 동안에는 일반 천체·블랙홀·안드로메다 은하를 새로 스폰하지 않는다 (보스 격파 후 자동 재개)
  if (typeof BOSS !== "undefined" && BOSS && typeof BOSS.isActive === "function" && BOSS.isActive()) return;
  const pS = player.stage;
  const _bhMul = ((typeof META !== "undefined") ? META.bhRateMul() : 1) * ((typeof BOSS !== "undefined") ? BOSS.bhRateMul() : 1); // 오늘의 모드 × 난이도
  // 🌌 안드로메다 은하: Lv.25(블랙홀 4단계, bhLv===3)에서만 자연 스폰 — 동시 최대 1개, 출현율 0.8%
  if (pS === 21 && (player.bhLv || 0) === 3 && !initial && Math.random() < 0.008) {
    let galaxyCnt = 0;
    for (let gi = 0; gi < entities.length; gi++) if (entities[gi].stage === 22) galaxyCnt++;
    if (galaxyCnt < 1) {
      spawnGalaxy(false);
      return;
    }
  }
  // 78% 확률로 내 단계 이하 (작거나 같은 크기! 잘 먹히게), 22% 확률로 1~2단계 더 큰 위험 천체
  let s;
  if (pS >= 21) {
    s = (!initial && Math.random() < 0.08 * _bhMul) ? 21 : Math.floor(Math.random() * 21); // 블랙홀 구간 적 블랙홀 8%! (모드 시 배수)
  } else if (pS === 20) {
    // 중성자별 구간 전용: 블랙홀 6.5% / 나보다 작은 천체 33.5% / 빈 공간 60%
    const r20 = Math.random();
    if (r20 < 0.065 * _bhMul) {
      s = 21;
    } else if (r20 < 0.40) {
      s = 15 + Math.floor(Math.random() * 6); // 태양(16)~중성자별(21), 정확히 5단계 아래까지!
    } else {
      return;
    }
  } else {
    const roll = Math.random();
    const edibleRate = awakened.galaxy ? 0.47 : 0.39;
    const dangerRate = (pS >= 16 && pS <= 19) ? 0.20 : 0.256; // 거성~초거성 구간 20%!
    // 희귀 스폰: 4% 확률 깜짝 등장 (기본 max <= pS + 6, 단 목성 구간 pS===11은 +5단계까지!)
    const maxStepUp = (pS === 11) ? 5 : 6;
    const maxAllowed = Math.min(20, pS + maxStepUp);
    const rareRoll = Math.random();
    const bhRate = _bhMul * (pS >= 18 ? 0.06 : (pS >= 16 ? 0.05 : (pS >= 14 ? 0.04 : 0.03))); // Lv.10~14:3% / 15~16:4% / 17~18:5% / 19~20:6% / 21:6.5% / 22+:8%
    if (!initial && rareRoll < bhRate && pS >= 9) {
      let bhCnt = 0;
      for (let bi = 0; bi < entities.length; bi++) if (entities[bi].stage === 21) bhCnt++;
      if (bhCnt >= 2) return; // Lv.20 이하 적 블랙홀 동시 최대 2개!
      s = 21; // 적 블랙홀 (Lv.10부터 단계적 출현율 상승, 레벨별 5단계 성장!)
    } else if (!initial && rareRoll < 0.04) {
      s = Math.floor(Math.random() * (maxAllowed + 1)); // 0 ~ maxAllowed 랜덤 깜짝 출현!
    } else if (roll < edibleRate) {
      s = Math.max(0, pS - Math.floor(Math.random() * 3));
    } else if (roll < edibleRate + dangerRate) {
      s = Math.min(maxAllowed, pS + 1 + (Math.random() < 0.35 ? 1 : 0));
    } else {
      return; // 나머지 29%는 빈 공간(스폰 패스)
    }
  }
  if (pS === 11 && s > pS + 5) s = pS + 5; // 목성 구간 +5단계 상한 가드
  if (pS === 12 && s !== 21 && s > 17) s = 17; // 갈색왜성 구간: 일반 천체 적색거성(18) 이상 차단 → 황색거성(17)까지 (블랙홀 21은 허용!)
  if (s !== 21 && s >= pS + 7) s = pS + 6; // 최종 안전 가드 (블랙홀 21은 허용!)
  const st = STAGES[s];
  const isBh = s === 21;
  const bhTier = isBh ? (Math.random() < 0.45 ? 0 : (Math.random() < 0.7 ? 1 : 2)) : -1;
  const pLv = pS + 1;
  const bhScale = !isBh ? null
    : (pLv >= 22 ? [400, 500, 600, 700, 800]
    : (pLv >= 19 ? [300, 400, 450, 500, 550]
    : (pLv >= 17 ? [150, 200, 250, 290, 340]
    : (pLv >= 15 ? [80, 90, 100, 110, 120]
    : [10, 15, 20, 40, 60]))));
  const bhR = isBh ? bhScale[bhTier] : 0;
  const pad = (isBh ? bhR : st.r) + 12; // 실제 스폰 크기 기준으로 pad 계산 (Lv.10~18 블랙홀 즉사 버그 수정!)
  let x, y;
  const worldHalfW = (W / 2) / Math.max(0.008, camZoom);
  const worldHalfH = (H / 2) / Math.max(0.008, camZoom);
  const minX = W / 2 - worldHalfW - pad;
  const maxX = W / 2 + worldHalfW + pad;
  const minY = H / 2 - worldHalfH - pad;
  const maxY = H / 2 + worldHalfH + pad;
  if (initial) {
    let tries = 0;
    do {
      x = minX + Math.random() * (maxX - minX);
      y = minY + Math.random() * (maxY - minY);
    } while (Math.hypot(x - player.x, y - player.y) < STAGES[pS].r + st.r + 80 && ++tries < 40);
  } else {
    const side = Math.floor(Math.random() * 4);
    if (side === 0) { x = minX + Math.random() * (maxX - minX); y = minY; }
    else if (side === 1) { x = maxX; y = minY + Math.random() * (maxY - minY); }
    else if (side === 2) { x = minX + Math.random() * (maxX - minX); y = maxY; }
    else { x = minX; y = minY + Math.random() * (maxY - minY); }
  }
  const speed = 0.55 + Math.random() * 1.1;
  const ang = Math.atan2(H / 2 - y + (Math.random() - 0.5) * H * 0.7, W / 2 - x + (Math.random() - 0.5) * W * 0.7);
  entities.push({
    x, y,
    vx: Math.cos(ang) * speed,
    vy: Math.sin(ang) * speed,
    stage: s,
    bhTier,
    bhStep: bhTier,
    bhAte: 0,
    bhScale,
    r: isBh ? bhR : st.r * (0.94 + Math.random() * 0.08),
    rot: Math.random() * Math.PI * 2,
    vrot: (Math.random() - 0.5) * 0.02
  });
}

function checkLevelUp(pr = getPlayerR()) {
  if (pausedForPerk || pausedForModal) return false;
  const _canLevelAfterBh = () => {
    const readyAwk = AWAKEN_RECIPES.some(r => !awakened[r.id] && r.req.every(id => (perks[id] || 0) >= 3));
    if (readyAwk) return true;
    const oA = PERK_POOL.filter(p => p.cat === "active" && (perks[p.id] || 0) > 0).length;
    const oP = PERK_POOL.filter(p => p.cat === "passive" && (perks[p.id] || 0) > 0).length;
    return PERK_POOL.some(p => {
      const lv = perks[p.id] || 0;
      if (lv >= 3) return false;
      if (lv > 0) return true;
      return p.cat === "active" ? oA < 4 : oP < 4;
    });
  };
  const _needXp = (typeof META !== "undefined") ? META.xpNeed(player.stage) : STAGES[player.stage].xp;
  const _bhNeed = (typeof META !== "undefined") ? META.xpNeed(21) : 700;
  if (player.stage < 21 && player.xp >= _needXp) {
    player.xp -= _needXp;
    player.stage += 1;
    if (typeof META !== "undefined") META.onLevelReached(player.stage + 1);
    addRunShards(player.stage + 1 <= 10 ? 1 : 2); // 초반(Lv.1~10) +1, 이후 +2
    if (player.stage === 21) {
      addRunShards(10); // Lv.22 블랙홀 진화 보너스
      floats.push({ x: player.x, y: player.y - pr - 34, text: appLang === "ko" ? "✦ +10 별조각" : "✦ +10 Star Shards", life: 2.4, col: "#fde047" });
    }
    player.hp = Math.min(maxHp, player.hp + 20);
    haptic([24, 30, 36]);
    flashEl.classList.add("on");
    setTimeout(() => flashEl.classList.remove("on"), 120);
    spawnBurst(player.x, player.y, 34, player.stage === 21 ? "#c084fc" : "#fde047");
    floats.push({ x: player.x, y: player.y - pr - 10, text: `진화! ${STAGES[player.stage].name}`, life: 1.4, col: "#fde047" });
    playEvolve();
    if (navigator.vibrate) try { navigator.vibrate([25, 25, 50]); } catch (e) {}
    if (player.stage === 21 && !winShown) {
      winShown = true;
      winModalMode = "bh";
      applyWinModalText();
      const sec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
      document.getElementById("winEat").textContent = String(eatCount);
      document.getElementById("winTime").textContent = formatPlayTime(sec);
      const gained = settleRunShards();
      if (typeof showResultShards === "function") showResultShards("win", gained);
      pausedForPerk = true; // 블랙홀 진화 모달을 읽는 동안 게임 일시정지 (진 엔딩 모달과 동일)
      setTimeout(() => document.getElementById("winModal").classList.add("show"), 700);
    } else if (player.stage < 21) {
      const nextLvNum = player.stage + 1;
      if (TRAIT_TIERS[nextLvNum]) traitQueue.push(nextLvNum);
      updateHud();
      openPerkChoice();
      return true;
    }
    updateHud();
    return true;
  } else if (player.stage >= 21 && (player.bhLv || 0) < 4 && _canLevelAfterBh() && player.xp >= _bhNeed) {
    player.xp -= _bhNeed;
    player.bhLv = (player.bhLv || 0) + 1;
    if (typeof META !== "undefined") META.onLevelReached(22 + player.bhLv);
    addRunShards(2); // 블랙홀 이후 레벨업마다 별조각 +2
    if (player.bhLv >= 4) {
      addRunShards(15); // Lv.26 만렙 진화(진 엔딩) 보너스
      floats.push({ x: player.x, y: player.y - pr - 58, text: appLang === "ko" ? "✦ +15 별조각" : "✦ +15 Star Shards", life: 2.6, col: "#fde047" });
    }
    player.hp = Math.min(maxHp, player.hp + 20);
    floats.push({ x: player.x, y: player.y - pr - 10, text: `Lv.${22 + player.bhLv}!`, life: 1.2, col: "#c084fc" });
    playEvolve();
    if (player.bhLv >= 4) {
      // 🌌 Lv.26 만렙 달성 → 즉시 진 엔딩(우주 정복 완료) + 안드로메다 은하 포식 가능 전환
      floats.push({ x: player.x, y: player.y - pr - 34, text: "🌌 안드로메다 포식 가능!", life: 2.8, col: "#fde047" });
      // 🎯 보스전 중이면 안드로메다 은하는 보스 격파 직후(defeatBoss)로 보류
      const _bossOnNow = (typeof BOSS !== "undefined" && BOSS && typeof BOSS.isActive === "function") ? BOSS.isActive() : false;
      if (!_bossOnNow && !entities.some(e => e.stage === 22)) spawnGalaxy(true); // 아직 없으면 가까운 바깥쪽에 1개 확정 등장
      updateHud();
      if (!finaleShown) {
        finaleShown = true;
        winModalMode = "finale";
        applyWinModalText();
        const sec = Math.max(1, Math.round((Date.now() - startTime) / 1000));
        document.getElementById("winEat").textContent = String(eatCount);
        document.getElementById("winTime").textContent = formatPlayTime(sec);
        const gained = settleRunShards();
        if (typeof showResultShards === "function") showResultShards("win", gained);
        pausedForPerk = true; // 진 엔딩 모달을 읽는 동안 게임 일시정지
        window._finalePerkPending = true; // 모달 닫은 뒤 스킬 선택 열기
        setTimeout(() => document.getElementById("winModal").classList.add("show"), 650);
      }
      return true;
    }
    updateHud();
    openPerkChoice();
    return true;
  }
  return false;
}

function startGame() {
  switchBgm("game");
  playing = true;
  pausedForPerk = false;
  winShown = false;
  finaleShown = false;
  winModalMode = "bh";
  window._finalePerkPending = false;
  window._bhPerkShown = false;
  startTime = Date.now();
  eatCount = 0;
  runShards = 0;
  runShardsBanked = 0;
  runShardsSettled = false;
  runEat = 0;
  resetActiveGauges();
  activeFx = null;
  if (typeof META !== "undefined") META.onRunStart(); // 오늘의 모드·트레일·판 카운트 시작
  if (typeof BOSS !== "undefined") BOSS.onStart(); // 4단계: 난이도 스냅샷 + 보스전 초기화
  pausedForModal = false;
  camZoom = 1.38;
  maxHp = 100;
  perks = { magnet:0, speed:0, shield:0, xp:0, sat:0, slow:0, wave:0, crit:0, dodge:0, spawn:0, inv:0, chain:0 };
  awakened = {};
  activeTraits = {};
  traitQueue = [];
  shards = [];
  healCore = null;
  ambientRocks = [];
  shakeAmt = 0;
  traitRegenTimer = 0;
  regenTimer = 0;
  window._cometCd = 0;
  waveTimer = 0;
  waveRings = [];
  nebulaZones = [];
  nebulaSlowTimer = 0;
  player = { x: W / 2, y: H / 2, tx: W / 2, ty: H / 2, stage: START_STAGE, xp: 0, hp: maxHp, inv: 0, bounce: 0, faceAng: 0 };
  if (START_STAGE >= 14) {
    perks = { magnet: 2, sat: 2, wave: 2, chain: 1, speed: 2, shield: 2, regen: 2, crit: 1 };
    maxHp = 130;
    player.hp = maxHp;
  } else if (START_STAGE >= 9) {
    perks = { magnet: 2, sat: 2, wave: 1, speed: 2, shield: 1, regen: 1 };
    maxHp = 115;
    player.hp = maxHp;
  }
  camZoom = targetZoom();
  entities = [];
  particles = [];
  burstRings = [];
  floats = [];
  for (let i = 0; i < 10; i++) spawnEntity(true);
  document.getElementById("startModal").classList.remove("show");
  document.getElementById("traitModal").classList.remove("show");
  document.getElementById("overModal").classList.remove("show");
  document.getElementById("winModal").classList.remove("show");
  document.getElementById("perkModal").classList.remove("show");
  document.getElementById("activeModal")?.classList.remove("show");
  document.getElementById("hud").style.display = "flex";
  document.getElementById("tip").style.display = "block";
  updateHud();
  if (typeof updateShardDisplays === "function") updateShardDisplays();
  if (typeof updateActiveSkillBtn === "function") updateActiveSkillBtn();
  syncBgm();
  if (typeof BOSS !== "undefined" && BOSS.onLevelReached) BOSS.onLevelReached(START_STAGE + 1);
}

// 상대 드래그 조작 (멀티터치 대응: 오른손 드래그를 유지하면서 왼손으로 스킬 동시 입력)
let dragging = false;
let movePointerId = null;
let lastTouchX = 0;
let lastTouchY = 0;
canvas.addEventListener("pointerdown", (e) => {
  if (!playing) return;
  if (movePointerId !== null && movePointerId !== e.pointerId) return;
  dragging = true;
  movePointerId = e.pointerId;
  try { canvas.setPointerCapture(e.pointerId); } catch (_) {}
  lastTouchX = e.clientX;
  lastTouchY = e.clientY;
  document.getElementById("tip").style.display = "none";
});
canvas.addEventListener("pointermove", (e) => {
  if (!dragging || !playing || e.pointerId !== movePointerId) return;
  const rawDx = e.clientX - lastTouchX;
  const rawDy = e.clientY - lastTouchY;
  lastTouchX = e.clientX;
  lastTouchY = e.clientY;
  const dx = isLandscapePreview ? rawDy : rawDx;
  const dy = isLandscapePreview ? -rawDx : rawDy;
  const dragGain = 0.85 / Math.max(0.02, camZoom);
  const wHalfW = (W / 2) / Math.max(0.008, camZoom) - 20;
  const wHalfH = (H / 2) / Math.max(0.008, camZoom) - 24;
  player.tx = Math.max(W / 2 - wHalfW, Math.min(W / 2 + wHalfW, player.tx + dx * dragGain));
  player.ty = Math.max(H / 2 - wHalfH + 40, Math.min(H / 2 + wHalfH, player.ty + dy * dragGain));
});
const endMovePointer = (e) => {
  if (!e || e.pointerId === movePointerId) {
    dragging = false;
    movePointerId = null;
  }
};
window.addEventListener("pointerup", endMovePointer);
window.addEventListener("pointercancel", endMovePointer);
canvas.addEventListener("pointercancel", endMovePointer);
window.addEventListener("blur", () => { dragging = false; movePointerId = null; });

function step() {
  tClock += 0.02;

  // 우주 배경 그리기
  const bg = ctx.createRadialGradient(W * 0.5, H * 0.42, 30, W * 0.5, H * 0.5, Math.max(W, H) * 0.85);
  bg.addColorStop(0, player.stage === 21 ? "#1b0d30" : "#0b1228");
  bg.addColorStop(0.55, "#050814");
  bg.addColorStop(1, "#020308");
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, W, H);

  // 배경 패럴랙스 오프셋 (모든 줌 배율에서 화면 픽셀 기준 동일한 부드러운 속도!)
  const targetBgX = playing ? -(player.x - W / 2) * camZoom * 0.34 : 0;
  const targetBgY = playing ? -(player.y - H / 2) * camZoom * 0.34 : 0;
  bgOffX += (targetBgX - bgOffX) * 0.07;
  bgOffY += (targetBgY - bgOffY) * 0.07;

  if (nebulaReady && nebulaImg.naturalWidth > 0) {
    const iw = nebulaImg.naturalWidth, ih = nebulaImg.naturalHeight;
    const sc = Math.max(W / iw, H / ih) * 1.48; // 넓은 이동폭에서도 가장자리 틈 방지용 48% 여유 확대
    const dw = iw * sc, dh = ih * sc;
    const maxShiftX = Math.max(0, (dw - W) / 2);
    const maxShiftY = Math.max(0, (dh - H) / 2);
    const ox = Math.max(-maxShiftX, Math.min(maxShiftX, bgOffX));
    const oy = Math.max(-maxShiftY, Math.min(maxShiftY, bgOffY));
    ctx.save();
    ctx.globalAlpha = 0.88;
    ctx.drawImage(nebulaImg, (W - dw) / 2 + ox, (H - dh) / 2 + oy, dw, dh);
    ctx.restore();
  } else {
    nebulae.forEach(n => {
      const nx = n.x + bgOffX * 0.8;
      const ny = n.y + bgOffY * 0.8;
      const g = ctx.createRadialGradient(nx, ny, 10, nx, ny, n.r);
      g.addColorStop(0, n.col); g.addColorStop(1, "rgba(0,0,0,0)");
      ctx.fillStyle = g;
      ctx.beginPath(); ctx.arc(nx, ny, n.r, 0, Math.PI * 2); ctx.fill();
    });
  }

  stars.forEach(s => {
    s.p += s.sp;
    const a = 0.25 + (Math.sin(s.p) * 0.5 + 0.5) * 0.72;
    const sx = ((s.x + bgOffX * 1.8) % W + W) % W;
    const sy = ((s.y + bgOffY * 1.8) % H + H) % H;
    ctx.globalAlpha = a;
    ctx.fillStyle = s.col;
    ctx.beginPath(); ctx.arc(sx, sy, s.r, 0, Math.PI * 2); ctx.fill();
  });
  ctx.globalAlpha = 1;

  // 가끔 별똥별
  if (Math.random() < 0.008) {
    meteors.push({ x: Math.random() * W * 0.8, y: -10, vx: 5 + Math.random() * 4, vy: 3 + Math.random() * 3, life: 1 });
  }
  for (let i = meteors.length - 1; i >= 0; i--) {
    const m = meteors[i];
    m.x += m.vx; m.y += m.vy; m.life -= 0.025;
    if (m.life <= 0) { meteors.splice(i, 1); continue; }
    ctx.globalAlpha = m.life * 0.7;
    ctx.strokeStyle = "#e0f2fe"; ctx.lineWidth = 1.6;
    ctx.beginPath(); ctx.moveTo(m.x, m.y); ctx.lineTo(m.x - m.vx * 5, m.y - m.vy * 5); ctx.stroke();
    ctx.globalAlpha = 1;
  }

  if (playing) {
    // 진화할수록 카메라 부드럽게 줌아웃 (시점이 점점 뒤로!)
    camZoom += (targetZoom() - camZoom) * 0.15;
    // 🐎 말머리성운 범위 수명 (3초 = 180프레임 @60fps · 일시정지 중에는 멈춤)
    if (!pausedForPerk && !pausedForModal) {
      for (let zi = nebulaZones.length - 1; zi >= 0; zi--) {
        nebulaZones[zi].life -= 1 / 60;
        if (nebulaZones[zi].life <= 1e-9) nebulaZones.splice(zi, 1);
      }
      nebulaSlowTimer = 0;
      for (let zi = 0; zi < nebulaZones.length; zi++) {
        if (nebulaZones[zi].life > nebulaSlowTimer) nebulaSlowTimer = nebulaZones[zi].life;
      }
    }
    const pr = getPlayerR() * (1 + player.bounce * 0.14);
    // 💚 나노 재생 / 👑 은하 연쇄 폭발 (5초마다 HP 자동 회복!)
    if (((perks.regen || 0) > 0 || awakened.galaxy) && player.hp > 0 && player.hp < maxHp) {
      regenTimer += 1;
      if (regenTimer >= 300) {
        regenTimer = 0;
        const healAmt = awakened.galaxy ? 10 : (perks.regen >= 3 ? 6 : perks.regen * 2);
        player.hp = Math.min(maxHp, player.hp + healAmt);
        floats.push({ x: player.x, y: player.y - pr - 10, text: `+${healAmt} HP`, life: 1.0, col: "#4ade80" });
      }
    }
    // 🌍 생명권 대기 특성: 6초마다 HP +3 자동 회복
    if (activeTraits.biosphere && player.hp > 0 && player.hp < maxHp && !pausedForPerk && !pausedForModal) {
      traitRegenTimer += 1;
      if (traitRegenTimer >= 360) {
        traitRegenTimer = 0;
        player.hp = Math.min(maxHp, player.hp + 3);
        floats.push({ x: player.x, y: player.y - pr - 18, text: "🌍 +3 HP", life: 0.9, col: "#4ade80" });
      }
    }
    // 🌀 중력 펄스 (파동으로 작은 천체·파편 흡입 & 큰 적 밀쳐 냄! 중력 성채 단독 발동 포함)
    if (((perks.comet || 0) > 0 || awakened.fortress) && !pausedForPerk && !pausedForModal) {
      window._cometCd = (window._cometCd || 0) + 1;
      const pulseInterval = awakened.fortress ? 115 : (perks.comet >= 3 ? 150 : (perks.comet === 2 ? 190 : 240));
      if (window._cometCd >= pulseInterval) {
        window._cometCd = 0;
        // 줌아웃·거성에서도 비율이 똑같이 시원하게 퍼지는 pr 비례 중력 펄스 반경!
        const pRange = awakened.fortress ? Math.max(pr + 165, pr * 3.8)
          : (perks.comet >= 3 ? Math.max(pr + 125, pr * 3.1)
          : (perks.comet === 2 ? Math.max(pr + 82, pr * 2.5)
          : Math.max(pr + 49, pr * 1.95)));
        const pullPower = awakened.fortress ? 3.2 : (perks.comet >= 3 ? 2.5 : 1.7 + perks.comet * 0.35);
        const pushPower = awakened.fortress ? 3.6 : (perks.comet >= 3 ? 2.8 : 1.9 + perks.comet * 0.4);
        comets.push({ x: player.x, y: player.y, r: pr + 6, maxR: pRange, life: 1 });
        tone(140, 290, 0.22, "sine", 0.09);
        for (const en of entities) {
          const dx = en.x - player.x, dy = en.y - player.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < pRange) {
            const falloff = 1 - d / pRange;
            if (en.stage <= player.stage || (player.stage === 21 && (en.stage !== 22 || isMaxLv()))) {
              en.vx -= (dx / d) * pullPower * falloff;
              en.vy -= (dy / d) * pullPower * falloff;
            } else {
              en.vx += (dx / d) * pushPower * falloff;
              en.vy += (dy / d) * pushPower * falloff;
            }
          }
        }
        for (const sh of shards) {
          const dx = sh.x - player.x, dy = sh.y - player.y;
          const d = Math.hypot(dx, dy) || 1;
          if (d < pRange) {
            const falloff = 1 - d / pRange;
            sh.vx -= (dx / d) * (pullPower * 1.3) * falloff;
            sh.vy -= (dy / d) * (pullPower * 1.3) * falloff;
          }
        }
      }
    }
    for (let ci = comets.length - 1; ci >= 0; ci--) {
      const c = comets[ci];
      if (!pausedForPerk && !pausedForModal) {
        c.r += (c.maxR - c.r) * 0.14;
        c.life -= 0.036;
      }
      if (c.life <= 0) comets.splice(ci, 1);
    }
    ctx.save();
    const shkX = shakeAmt > 0.2 ? (Math.random() - 0.5) * shakeAmt : 0;
    const shkY = shakeAmt > 0.2 ? (Math.random() - 0.5) * shakeAmt : 0;
    shakeAmt *= 0.84;
    ctx.translate(W / 2 + shkX, H / 2 + shkY);
    ctx.scale(camZoom, camZoom);
    ctx.translate(-W / 2, -H / 2);
    // 🐎 말머리성운 범위(3초): 서서히 부풀며 페이드인 → 유지 → 페이드아웃 + 은은한 원형 경계/안개 글로우 (shadowBlur 0회!)
    for (let zi = 0; zi < nebulaZones.length; zi++) {
      const nz = nebulaZones[zi];
      const nProg = 1 - Math.max(0, nz.life) / nz.maxLife; // 0 → 1 (3초 경과율)
      const nFadeIn = Math.min(1, nProg / 0.14);
      const nFadeOut = Math.min(1, Math.max(0, nz.life) / 0.65);
      const nAlpha = 0.72 * Math.min(nFadeIn, nFadeOut);
      if (nAlpha <= 0.004) continue;
      const nGrow = Math.min(1, nProg / 0.16);
      const zr = nz.r * (0.80 + 0.20 * (1 - Math.pow(1 - nGrow, 3))); // 0.80R → R로 부풀 듯 등장
      const zInvZoom = 1 / Math.max(0.01, camZoom);
      ctx.save();
      ctx.translate(nz.x, nz.y);
      // 자홍빛 안개 글로우 (원형 · 범위 밖으로 새지 않음)
      const zg = ctx.createRadialGradient(0, 0, zr * 0.18, 0, 0, zr);
      zg.addColorStop(0, `rgba(244,114,182,${(nAlpha * 0.18).toFixed(3)})`);
      zg.addColorStop(0.62, `rgba(192,132,252,${(nAlpha * 0.13).toFixed(3)})`);
      zg.addColorStop(0.9, `rgba(232,121,249,${(nAlpha * 0.10).toFixed(3)})`);
      zg.addColorStop(1, "rgba(244,114,182,0)");
      ctx.fillStyle = zg;
      ctx.beginPath(); ctx.arc(0, 0, zr, 0, Math.PI * 2); ctx.fill();
      // 실사 말머리성운 이미지
      if (NEBULA_IMG.complete && NEBULA_IMG.naturalWidth > 0) {
        const hs = zr * 1.06;
        ctx.globalAlpha = nAlpha;
        ctx.drawImage(NEBULA_IMG, -hs, -hs, hs * 2, hs * 2);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
    }
    if (!pausedForPerk && !pausedForModal) updateActiveSkillRuntime(1 / 60, pr);
    if (!pausedForPerk && !pausedForModal && typeof updateBossRuntime === "function") updateBossRuntime(1 / 60, pr);
    if (!pausedForPerk && !pausedForModal) {
      // 플레이어 부드러운 이동 (초광속 추진 + 트레이드오프 특성 반영)
      const baseEase = awakened.horizon ? 0.26 : ((perks.speed || 0) >= 3 ? 0.22 : Math.min(0.20, 0.14 * (1 + (perks.speed || 0) * 0.09)));
      const traitSpdMul = (activeTraits.solarwind ? 1.25 : 1) * (activeTraits.unstable ? 0.92 : 1);
      let moveEase = Math.min(0.32, baseEase * traitSpdMul);
      // 🐎 말머리성운 범위 안에 들어온 플레이어도 적 천체와 똑같이 0.21× 슬로우 (기존 0.42× 대비 2배 더 느림!)
      for (let zi = 0; zi < nebulaZones.length; zi++) {
        const nz = nebulaZones[zi];
        if (nz.life > 0 && Math.hypot(player.x - nz.x, player.y - nz.y) < nz.r) { moveEase *= 0.21; break; }
      }
      const _mvx = player.tx - player.x, _mvy = player.ty - player.y;
      if (Math.hypot(_mvx, _mvy) > 0.4) player.faceAng = Math.atan2(_mvy, _mvx);
      player.x += (player.tx - player.x) * moveEase;
      player.y += (player.ty - player.y) * moveEase;
      player.bounce *= 0.84;
      if (player.inv > 0) player.inv--;
      if (typeof META !== "undefined") META.recordTrail(player.x, player.y, pr);
    }

    // 🪐 빙하 고리 특성: 내 주위를 감싸는 실버 얼음 고리
    if (activeTraits.icering) {
      ctx.save();
      ctx.translate(player.x, player.y);
      ctx.rotate(tClock * 0.4);
      ctx.beginPath();
      ctx.ellipse(0, 0, pr + 16, (pr + 16) * 0.38, 0.2, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(186, 230, 253, 0.65)";
      ctx.lineWidth = 4;
      ctx.stroke();
      ctx.restore();
    }

    // 🪨 내 중력권 주위를 공전하다가 스르륵 본체로 흡수돼 경험치 주는 조각들!
    for (let ai = ambientRocks.length - 1; ai >= 0; ai--) {
      const ar = ambientRocks[ai];
      if (!pausedForPerk && !pausedForModal) {
        ar.ang += ar.spd;
        if (ar.orbitLife === undefined) ar.orbitLife = 260 + Math.random() * 140;
        ar.orbitLife -= 1;
        // 6개 이상 쌓이거나 시간이 다 되면 본체로 빨려 들어가며 +1 EXP 흡수!
        if (ar.orbitLife <= 0 || ambientRocks.length > 8) {
          ar.pulling = true;
          ar.dist -= Math.max(1.1, (pr * 0.20 + Math.max(0, ar.dist)) * 0.14);
          ar.spd += 0.008;
        }
        const absorbFloor = -pr * 0.25;
        if (ar.dist <= absorbFloor) {
          let axp = 1;
          if (activeTraits.collapse) axp = 2;
          player.xp += axp;
          eatCount += 1;
          trackAbsorb(1);
          playEat(Math.max(0, player.stage - 2));
          floats.push({ x: player.x, y: player.y - pr - 6, text: `+${axp} 조각흡수`, life: 0.55, col: "#e0f2fe" });
          ambientRocks.splice(ai, 1);
          updateHud();
          if (checkLevelUp(pr)) break;
          continue;
        }
      }
      // 거성·초거성에서도 항상 행성 반지름만큼 시원하게 바깥으로 돌게 pr 비례 궤도 적용!
      const distScale = Math.max(1, pr / 28);
      const orbitR = ar.pulling
        ? Math.max(0, pr * 1.50 + ar.dist * distScale)
        : (pr * 1.50 + Math.max(0, ar.dist) * distScale);
      const ax = player.x + Math.cos(ar.ang) * orbitR;
      const ay = player.y + Math.sin(ar.ang) * orbitR * 0.88;
      // 🪨 공전 부스러기도 미세한 중력으로 주변 작은 천체·파편을 은근히 끌어당김!
      if (!pausedForPerk && !pausedForModal) {
        const rockGravR = Math.max(46, pr * 1.15);
        for (let ei = 0; ei < entities.length; ei++) {
          const en = entities[ei];
          if (en.stage > player.stage && player.stage !== 21) continue;
          if (en.stage === 22 && !isMaxLv()) continue; // 안드로메다 은하는 Lv.26 전까지 내 중력에 끌리지 않음
          const rdx = ax - en.x, rdy = ay - en.y;
          const rd = Math.hypot(rdx, rdy) || 1;
          if (rd < rockGravR) {
            const rf = 1 - rd / rockGravR;
            const rp = rf * rf * 0.045;
            en.vx += (rdx / rd) * rp;
            en.vy += (rdy / rd) * rp;
          }
        }
        for (let si = 0; si < shards.length; si++) {
          const sh = shards[si];
          const sdx = ax - sh.x, sdy = ay - sh.y;
          const sd = Math.hypot(sdx, sdy) || 1;
          if (sd < rockGravR) {
            const sf = 1 - sd / rockGravR;
            sh.vx += (sdx / sd) * sf * 0.09;
            sh.vy += (sdy / sd) * sf * 0.09;
          }
        }
      }
      const visArR = Math.max(ar.r, 2.6 / Math.max(0.02, camZoom));
      ctx.fillStyle = ar.col;
      ctx.globalAlpha = ar.orbitLife !== undefined && ar.orbitLife <= 30 ? 0.95 : 0.78;
      ctx.beginPath(); ctx.arc(ax, ay, visArR, 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 궤도 위성 위치 계산 & 그리기 (위성 궤도포 특수능력)
    const satPositions = [];
    const satEvo = (perks.sat || 0) >= 3;
    const satN = awakened.superring ? 6 : (satEvo ? 4 : (perks.sat || 0));
    for (let si = 0; si < satN; si++) {
      const ang = tClock * 2.0 + (si * Math.PI * 2) / satN;
      const satRad = Math.max(satEvo ? pr + 58 : pr + 40, pr * (satEvo ? 2.1 : 1.75));
      const sx = player.x + Math.cos(ang) * satRad;
      const sy = player.y + Math.sin(ang) * satRad;
      satPositions.push({ x: sx, y: sy });
      ctx.beginPath();
      ctx.arc(sx, sy, 5.5, 0, Math.PI * 2);
      ctx.fillStyle = "#38bdf8";
      ctx.fill();
      ctx.strokeStyle = "#e0f2fe"; ctx.lineWidth = 2; ctx.stroke();
    }

    // 플라즈마 파동 (wave / 솔라 플레어 / 👑 빅뱅 파동)
    if (!pausedForPerk && ((perks.wave || 0) > 0 || awakened.bigbang)) {
      waveTimer++;
      const waveInterval = awakened.bigbang ? 190 : ((perks.wave || 0) >= 3 ? 260 : Math.max(300, 380 - (perks.wave || 0) * 35));
      if (waveTimer >= waveInterval) {
        waveTimer = 0;
        const maxR = awakened.bigbang ? pr + Math.max(95, pr * 2.2) : ((perks.wave || 0) >= 3 ? pr + Math.max(72, pr * 1.35) : ((perks.wave || 0) >= 2 ? pr + Math.max(66, pr * 1.0) : pr + Math.max(56, pr * 0.75)));
        waveRings.push({ x: player.x, y: player.y, r: pr + 8, maxR });
        tone(220, 480, 0.14, "sine", 0.08);
      }
    }
    for (let wi = waveRings.length - 1; wi >= 0; wi--) {
      const wr = waveRings[wi];
      if (!pausedForPerk && !pausedForModal) wr.r += 4.2;
      const alpha = Math.max(0, 1 - wr.r / wr.maxR);
      ctx.beginPath();
      ctx.arc(wr.x, wr.y, wr.r, 0, Math.PI * 2);
      ctx.strokeStyle = awakened.bigbang ? `rgba(250,204,21,${alpha})` : `rgba(251,146,60,${alpha})`;
      ctx.lineWidth = awakened.bigbang ? 5 : 3;
      ctx.stroke();
      if (wr.r >= wr.maxR) waveRings.splice(wi, 1);
    }

    // 엔티티 이동 & 충돌
    const _dsm = (typeof BOSS !== "undefined") ? BOSS.enemySpeedMul() : 1; // 난이도 적 속도 배수
    for (let i = entities.length - 1; i >= 0; i--) {
      const en = entities[i];
      if (!pausedForPerk && !pausedForModal) {
        en.rot += en.vrot;

        // 중력 자석 (-15% 너프) + 자성 핵/중력 그물 특성 + 블랙홀 궁극 흡입!
        if ((player.stage === 21 && (en.stage !== 22 || isMaxLv())) || en.stage <= player.stage) {
          const dx = player.x - en.x, dy = player.y - en.y;
          const d = Math.hypot(dx, dy) || 1;
          const magEvo = (perks.magnet || 0) >= 3;
          const magLv = perks.magnet || 0;
          const magTraitMul = (activeTraits.magcore ? 1.3 : 1) * (activeTraits.gravnet ? 1.45 : 1);
          const range = ((player.stage === 21 || awakened.horizon) ? Math.max(185, pr * 2.5) : (magEvo ? Math.max(125, pr * 2.2) : (magLv >= 2 ? Math.max(96, pr * 1.85) : (magLv === 1 ? Math.max(80, pr * 1.55) : 52)))) * magTraitMul;
          if (d < range) {
            const strength = ((player.stage === 21 || awakened.horizon) ? 2.0 : (magEvo ? 1.4 : (magLv > 0 ? (0.62 + magLv * 0.25) : 0.42))) * (activeTraits.magcore ? 1.25 : 1);
            const pull = (1 - d / range) * strength;
            en.vx += (dx / d) * pull * 0.16;
            en.vy += (dy / d) * pull * 0.16;
          } else if (en.cracked && d < Math.max(range + 110, pr * 3.8)) {
            // 거성·초거성에서도 날아가다 자연스럽게 감속되며 내 중력에 스르륵 잡혀 되돌아옴! (사이드 이탈 시 탈출 가능)
            const maxGravR = Math.max(range + 110, pr * 3.8);
            const gFall = Math.max(0, 1 - d / maxGravR);
            const gPull = gFall * gFall * 0.22;
            en.vx = en.vx * 0.992 + (dx / d) * gPull;
            en.vy = en.vy * 0.992 + (dy / d) * gPull;
            en.vx += (dx / d) * gPull;
            en.vy += (dy / d) * gPull;
          }
        } else if (!pausedForPerk && !pausedForModal) {
          // 🌀 큰 위험 천체의 실제 중력 끌어당김! (은근한 슬링샷/긴장감)
          const gdx = en.x - player.x, gdy = en.y - player.y;
          const gd = Math.hypot(gdx, gdy) || 1;
          const gRange = en.stage === 21 ? Math.max(en.r * 6.0, pr * 6.5) : en.r * 4.4;
          if (gd < gRange && gd > pr + en.r * 0.9) {
            const gResist = activeTraits.biosphere ? 0.65 : 1;
            // 모든 적 블랙홀은 레벨/크기와 무관하게 가장 큰 블랙홀 기준(최대 기본 세기 0.56 × 3.0)으로 동일하게 흡입!
            const gBase = en.stage === 21 ? 0.56 : (0.28 + Math.min(0.28, (en.stage - player.stage) * 0.05));
            const bhGravMul = en.stage === 21 ? 3.0 : 1;
            const gForce = (1 - gd / gRange) * gBase * gResist * bhGravMul;
            if (activeTraits.solarwind && gd < en.r * 2.2) {
              // 항성풍 추진: 아주 가까울 때 약한 척력으로 밀어내기
              en.vx -= (gdx / gd) * 0.06;
              en.vy -= (gdy / gd) * 0.06;
            } else {
              player.x += (gdx / gd) * gForce;
              player.y += (gdy / gd) * gForce;
              player.tx += (gdx / gd) * gForce * 0.35;
              player.ty += (gdy / gd) * gForce * 0.35;
            }
          }
        }

        // 🕳️ 적 블랙홀(stage 21, 소/중/대): 자석 10% 강도로 주변 행성·파편·더 작은 블랙홀까지 포식!
        if (!pausedForPerk && !pausedForModal && en.stage === 21) {
          const bhRange = Math.max(en.r * 3.8, pr * 6.5); // 작은 블랙홀도 큰 애처럼 주변 행성·파편을 확실히 빨아들임!
          for (let oi = entities.length - 1; oi >= 0; oi--) {
            if (oi === i) continue;
            const other = entities[oi];
            if (!other) continue;
            // 블랙홀끼리는 더 큰 블랙홀만 작은 블랙홀을 삼킴!
            if (other.stage === 22) continue; // 적 블랙홀은 안드로메다 은하를 먹거나 끌지 못함
            if (other.stage === 21 && other.r >= en.r - 1) continue;
            const bdx = en.x - other.x, bdy = en.y - other.y;
            const bd = Math.hypot(bdx, bdy) || 1;
            if (bd < en.r + other.r * 0.55) {
              const sc = en.bhScale || [10, 15, 20, 40, 60];
              if (other.stage === 21) {
                const nextStep = Math.min(4, (en.bhStep ?? en.bhTier ?? 0) + 1);
                en.bhStep = nextStep;
                en.r = sc[nextStep];
                spawnPlanetBurst(other.x, other.y, other.r * 1.15, "#a855f7", "#020617");
                floats.push({ x: en.x, y: en.y - en.r - 8, text: `블랙홀 병합! (${nextStep + 1}/5)`, life: 0.9, col: "#d8b4fe" });
              } else {
                en.bhAte = (en.bhAte || 0) + 1;
                if (en.bhAte % 3 === 0 && (en.bhStep ?? en.bhTier ?? 0) < 4) {
                  const nextStep = (en.bhStep ?? en.bhTier ?? 0) + 1;
                  en.bhStep = nextStep;
                  en.r = sc[nextStep];
                  floats.push({ x: en.x, y: en.y - en.r - 8, text: `블랙홀 성장! (${nextStep + 1}/5)`, life: 0.85, col: "#c084fc" });
                }
                spawnShards(other.x, other.y, 3, other.stage, other.r);
                spawnPlanetBurst(other.x, other.y, other.r * 0.85, "#7e22ce", "#0f172a");
              }
              entities.splice(oi, 1);
              if (oi < i) i--;
            } else if (bd < bhRange) {
              const bPull = (1 - bd / bhRange) * 0.3485; // 0.2904 -> +20%
              other.vx += (bdx / bd) * bPull;
              other.vy += (bdy / bd) * bPull;
            }
          }
          for (let si2 = shards.length - 1; si2 >= 0; si2--) {
            const sh2 = shards[si2];
            const sdx2 = en.x - sh2.x, sdy2 = en.y - sh2.y;
            const sd2 = Math.hypot(sdx2, sdy2) || 1;
            if (sd2 < en.r + sh2.r) {
              shards.splice(si2, 1);
            } else if (sd2 < bhRange) {
              sh2.vx += (sdx2 / sd2) * 0.3485; // 0.2904 -> +20%
              sh2.vy += (sdy2 / sd2) * 0.3485;
            }
          }
        }

        // 🌌 안드로메다 은하(stage 22): 주변 행성·파편·적 블랙홀을 중력으로 끌어당겨 포식!
        if (!pausedForPerk && !pausedForModal && en.stage === 22) {
          const galRange = en.r * 1.9;
          const galCore = en.r * 0.72;
          for (let oi = entities.length - 1; oi >= 0; oi--) {
            if (oi === i) continue;
            const other = entities[oi];
            if (!other || other.stage === 22) continue; // 다른 안드로메다 은하는 제외
            const gdx2 = en.x - other.x, gdy2 = en.y - other.y;
            const gd2 = Math.hypot(gdx2, gdy2) || 1;
            if (other.stage === 21) {
              // 적 블랙홀은 안드로메다에 가까이 오면 먹히지 않고 강하게 튕겨 나감! (Lv.24 이하)
              // 💥 Lv.25~26: 부딪힌 적 블랙홀은 튕겨 나가지 않고 그 자리에서 대폭발하며 소멸 + 말머리성운 3초 범위 슬로우
              const bounceR = en.r * 0.92 + other.r;
              if (gd2 < bounceR) {
                if (player.stage === 21 && (player.bhLv || 0) >= 3) {
                  const bx = other.x, by = other.y, br = other.r;
                  // 1) 적 블랙홀 대폭발: 보라·자홍·백금 다중 링 + 파편
                  for (let k = 0; k < 3; k++) {
                    spawnPlanetBurst(bx, by, br * (1.25 + k * 0.45), k % 2 === 0 ? "#c084fc" : "#f472b6", "#ffffff");
                  }
                  spawnBurst(bx, by, 36, "#f472b6");
                  spawnBurst(bx, by, 28, "#c084fc");
                  spawnBurst(bx, by, 22, "#ffffff");
                  burstRings.push({ x: bx, y: by, r: br * 0.5, maxR: br * 5.2, life: 1, col: "#f472b6" });
                  burstRings.push({ x: bx, y: by, r: br * 0.3, maxR: br * 7.0, life: 0.85, col: "#e879f9" });
                  burstRings.push({ x: bx, y: by, r: br * 0.9, maxR: br * 2.4, life: 0.95, col: "#ffffff", fill: true });
                  shakeAmt = Math.max(shakeAmt, 26);
                  haptic([25, 30, 45, 30, 110]);
                  tone(180, 42, 0.5, "sawtooth", 0.16);
                  tone(660, 90, 0.4, "triangle", 0.12);
                  // 2) 폭발 지점에 말머리성운 3초 범위 생성 (동시 최대 3개 · 중복 폭발 스팸 방지)
                  nebulaZones.push({ x: bx, y: by, r: Math.max(5400, br * 14.4), life: 7.0, maxLife: 7.0 });
                  if (nebulaZones.length > 3) nebulaZones.splice(0, nebulaZones.length - 3);
                  nebulaSlowTimer = Math.max(nebulaSlowTimer, 7.0);
                  floats.push({ x: bx, y: by - Math.max(br * 1.4, 300), text: appLang === "ko" ? "🐎 말머리성운! 7초 슬로우" : "🐎 Horsehead Nebula! 7s Slow", life: 2.2, col: "#f472b6" });
                  // 3) 적 블랙홀은 그 자리에서 소멸 (튕겨 나가지 않음)
                  entities.splice(oi, 1);
                  if (oi < i) i--;
                } else {
                  // Lv.24 이하: 기존처럼 보라색 충격파 링과 함께 강하게 튕겨 나감
                  const nx = -(gdx2 / gd2), ny = -(gdy2 / gd2);
                  const pushOut = bounceR - gd2 + 24;
                  other.x += nx * pushOut;
                  other.y += ny * pushOut;
                  other.vx = nx * 8.5;
                  other.vy = ny * 8.5;
                  burstRings.push({ x: other.x, y: other.y, r: other.r * 0.6, maxR: other.r * 2.4, life: 0.7, col: "#c084fc" });
                }
              }
              continue;
            }
            if (gd2 < galCore + other.r * 0.4) {
              spawnShards(other.x, other.y, 2, other.stage, other.r);
              spawnPlanetBurst(other.x, other.y, other.r * 0.9, "#fde68a", "#7c3aed");
              entities.splice(oi, 1);
              if (oi < i) i--;
            } else if (gd2 < galRange) {
              const gPull2 = (1 - gd2 / galRange) * 0.42;
              other.vx += (gdx2 / gd2) * gPull2;
              other.vy += (gdy2 / gd2) * gPull2;
            }
          }
          for (let si2 = shards.length - 1; si2 >= 0; si2--) {
            const sh2 = shards[si2];
            const sdx2 = en.x - sh2.x, sdy2 = en.y - sh2.y;
            const sd2 = Math.hypot(sdx2, sdy2) || 1;
            if (sd2 < galCore + sh2.r) {
              shards.splice(si2, 1);
            } else if (sd2 < galRange) {
              sh2.vx += (sdx2 / sd2) * 0.42;
              sh2.vy += (sdy2 / sd2) * 0.42;
            }
          }
        }

        // 시간 감속장 (👑 시공 정지: -30% 감속 / ★진화 -18% / Lv.2 -12% / Lv.1 -6%)
        const skillSlowMul = (en.stage > player.stage && ((perks.slow || 0) > 0 || awakened.timestop))
          ? (awakened.timestop ? 0.70 : (perks.slow >= 3 ? 0.82 : (perks.slow >= 2 ? 0.88 : 0.94)))
          : 1;
        // 🐎 말머리성운 범위(AoE) 슬로우: 활성 성운 반경 안에 들어온 천체만 0.21× (기존 0.42× 대비 2배 더 느림 · 하한 0.14)
        let inNebulaSlow = false;
        for (let zi = 0; zi < nebulaZones.length; zi++) {
          const nz = nebulaZones[zi];
          if (nz.life > 0 && Math.hypot(en.x - nz.x, en.y - nz.y) < nz.r) { inNebulaSlow = true; break; }
        }
        let activeSlowMul = 1;
        if (activeFx && activeFx.type === "collapse" && en.stage > player.stage) {
          activeSlowMul = en.stage === 22 ? 0.25 : 0.08; // 적 블랙홀 포함 0.08× · 안드로메다는 감속
        }
        const slowMul = (inNebulaSlow ? Math.max(0.14, skillSlowMul * 0.21) : skillSlowMul) * activeSlowMul;
        const stageSpd = Math.min(1, 0.5 + player.stage * 0.08) * 0.90;
        // 1~22단계 계단 없이 매끄럽게 이어지는 줌 연동 속도 곡선!
        const zoomSpd = Math.min(26, Math.max(1, Math.pow(1 / Math.max(0.02, camZoom), 0.85)));
        en.x += en.vx * slowMul * stageSpd * zoomSpd * _dsm;
        en.y += en.vy * slowMul * stageSpd * zoomSpd * _dsm;
        const wHalfW = (W / 2) / Math.max(0.008, camZoom);
        const wHalfH = (H / 2) / Math.max(0.008, camZoom);
        const killPad = Math.max(180, en.r * 1.35 + 180); // 큰 행성이 스폰 직후 즉사하지 않도록 r 비례 여유!
        if (en.x < W / 2 - wHalfW - killPad || en.x > W / 2 + wHalfW + killPad || en.y < H / 2 - wHalfH - killPad || en.y > H / 2 + wHalfH + killPad) {
          entities.splice(i, 1);
          continue;
        }
      }

      const minEnScreenR = en.stage <= player.stage ? 9.5 : 5.0; // 먹을 수 있는 작은 행성 최소 지름 19px!
      const visEnR = Math.max(en.r, minEnScreenR / Math.max(0.02, camZoom));
      drawBody(en.x, en.y, visEnR, en.stage, en.rot, false);
      // 위험 천체 빨간 점선 띠 제거 (순수 실사 우주 뷰)
      if (pausedForPerk) continue;


      // 🛰️ 위성 궤도포 충돌: 위성이 닿을 때마다 피해를 누적하고, 내구가 0 이하일 때만 흡수·격파한다.
      //    Lv.1 = 34(3타) · Lv.2 = 50(2타) · 진화 ★위성 군단 = 67(2타) · 각성 ★초신성 링 = 100(1타)
      let hitBySat = false;
      if (en.stage <= player.stage) {
        if (en.satHitCd > 0) en.satHitCd--;
        let satTouch = false;
        if (!(en.satHitCd > 0)) {
          for (let spi = 0; spi < satPositions.length; spi++) {
            const sp = satPositions[spi];
            if (Math.hypot(en.x - sp.x, en.y - sp.y) < en.r + (satEvo ? 14 : 9.5)) { satTouch = true; break; }
          }
        }
        if (satTouch) {
          if (en.satHp === undefined) en.satHp = SAT_BODY_HP;
          const satDmg = getSatelliteDamage();
          if (satDmg > 0) {
            en.satHp = Math.max(0, en.satHp - satDmg);
            en.satHitCd = SAT_HIT_COOLDOWN;
            if (en.satHp <= 0) {
              hitBySat = true; // 3타(레벨별 1~3타) 모두 맞아 부서짐 → 아래 흡수 처리로
            } else {
              // 아직 버팀 → 위성 타격 이펙트만 내고 계속 접근 (박치기 흡수는 기존 그대로 가능)
              spawnBurst(en.x, en.y, 4, "#38bdf8");
              floats.push({ x: en.x, y: en.y - 6, text: `🛰️ -${satDmg}%`, life: 0.55, col: "#7dd3fc" });
              if (typeof tone === "function") tone(360, 300, 0.05, "square", 0.03);
            }
          }
        }
        if (!hitBySat) {
          for (const wr of waveRings) {
            const dw = Math.hypot(en.x - wr.x, en.y - wr.y);
            if (Math.abs(dw - wr.r) < en.r + 10) { hitBySat = true; break; }
          }
        }
      }

      // 🌌 안드로메다 은하 전용 충돌 처리 (Lv.22~25 최종 위험요소 / Lv.26 포식 가능)
      if (en.stage === 22) {
        const gdist = Math.hypot(en.x - player.x, en.y - player.y);
        if (gdist < pr + en.r * 0.78) {
          if (isMaxLv()) {
            // Lv.26 만렙: 포식 성공! 초호화 폭발 + EXP/흡수 보너스
            entities.splice(i, 1);
            consumeAndromedaReward(en);
            continue;
          } else if (player.inv <= 0) {
            // Lv.22~25: 위험요소! 닿으면 -95 HP + 강한 반동 (위성 방어·특성과 무관하게 baseDmg 95 고정)
            const gDmg = 95;
            if (!TEST_GOD_MODE) player.hp = Math.max(0, player.hp - gDmg);
            floats.push({ x: player.x, y: player.y - pr - 10, text: `⚠️ 안드로메다 충돌! -${gDmg} HP`, life: 1.7, col: "#f87171" });
            haptic([50, 30, 90]);
            shakeAmt = Math.max(shakeAmt, 18);
            flashEl.classList.add("on");
            setTimeout(() => flashEl.classList.remove("on"), 170);
            spawnBurst(player.x, player.y, 28, "#f87171");
            playHit();
            player.inv = awakened.fortress ? 115 : 70;
            const pushAng = Math.atan2(player.y - en.y, player.x - en.x);
            const pushDist = Math.max(240, pr * 5.5);
            const _wHW2 = (W / 2) / Math.max(0.008, camZoom) - 20;
            const _wHH2 = (H / 2) / Math.max(0.008, camZoom) - 24;
            player.tx = Math.max(W / 2 - _wHW2, Math.min(W / 2 + _wHW2, player.x + Math.cos(pushAng) * pushDist));
            player.ty = Math.max(H / 2 - _wHH2 + 40, Math.min(H / 2 + _wHH2, player.y + Math.sin(pushAng) * pushDist));
            // 안드로메다 은하도 반동으로 크게 밀려남
            en.x += Math.cos(pushAng + Math.PI) * pr * 0.9;
            en.y += Math.sin(pushAng + Math.PI) * pr * 0.9;
            en.vx = Math.cos(pushAng + Math.PI) * 1.2;
            en.vy = Math.sin(pushAng + Math.PI) * 1.2;
            updateHud();
            if (player.hp <= 0) triggerGameOver();
          }
        }
        continue;
      }

      const dist = Math.hypot(en.x - player.x, en.y - player.y);
      if (hitBySat || dist < pr + en.r * 0.78) {
        if (en.stage <= player.stage || player.stage === 21) {
          // 🪨 비슷한 크기(내 단계와 0~1단계 차이)는 2히트 박치기 손맛! (불안정 핵/위성/블랙홀은 1방)
          const needsCrack = !hitBySat && player.stage < 21 && !activeTraits.unstable && en.stage >= player.stage - 1 && en.stage >= 1;
          if (needsCrack && !en.cracked) {
            en.cracked = true;
            const pushA = Math.atan2(en.y - player.y, en.x - player.x);
            const crackPush = Math.max(14, pr * 0.45);
            const crackSpd = 2.6; // 매 프레임 zoomSpd가 이미 곱해지므로 화면 기준 일정한 얌전한 속도!
            en.x += Math.cos(pushA) * crackPush;
            en.y += Math.sin(pushA) * crackPush;
            en.vx = Math.cos(pushA) * crackSpd;
            en.vy = Math.sin(pushA) * crackSpd;
            player.bounce = 0.8;
            shakeAmt = Math.max(shakeAmt, 5.5);
            const shCnt = activeTraits.icering ? 4 : 2;
            spawnShards(en.x, en.y, shCnt, en.stage, en.r);
            spawnBurst(en.x, en.y, 10, activeTraits.magma ? "#fb923c" : "#fde047");
            if (activeTraits.magma) {
              player.xp += 3;
              floats.push({ x: en.x, y: en.y - 10, text: "🌋 융해 +3", life: 0.75, col: "#fb923c" });
            } else {
              floats.push({ x: en.x, y: en.y - 8, text: "💥 쩍!", life: 0.65, col: "#fef08a" });
            }
            playEat(en.stage);
            if (navigator.vibrate) try { navigator.vibrate(14); } catch (e) {}
            updateHud();
            if (checkLevelUp(pr)) break;
            continue;
          }
          // 흡수 성공! (경험치 공명 + 특성 보정)
          let xpBonus = 0;
          if (awakened.bigbang) {
            xpBonus = 1;
          } else if ((perks.xp || 0) >= 3) {
            xpBonus = Math.random() < 0.55 ? 1 : 0;
          } else if ((perks.xp || 0) >= 2) {
            xpBonus = Math.random() < 0.35 ? 1 : 0;
          } else if ((perks.xp || 0) === 1) {
            xpBonus = Math.random() < 0.20 ? 1 : 0;
          }
          const baseXp = (en.stage === 21 && player.stage >= 21)
            ? [3, 4, 5, 6, 7][Math.min(4, Math.max(0, en.bhStep ?? en.bhTier ?? 0))]
            : (en.stage === player.stage ? 3 : (en.stage === player.stage - 1 ? 2 : 1));
          let gainXp = baseXp + xpBonus;
          const critChance = awakened.superring ? 0.18 : ((perks.crit || 0) >= 3 ? 0.16 : ((perks.crit || 0) >= 2 ? 0.11 : ((perks.crit || 0) === 1 ? 0.06 : 0)));
          if (critChance > 0 && Math.random() < critChance) gainXp *= 2;
          let traitXpMul = 1;
          if (activeTraits.crust) traitXpMul *= 0.9;
          if (activeTraits.unstable) traitXpMul *= 1.15;
          if (activeTraits.collapse) traitXpMul *= 1.2;
          gainXp = Math.max(1, Math.round(gainXp * traitXpMul));
          eatCount += 1;
          trackAbsorb(1);
          player.xp += gainXp;
          player.bounce = 1;
          shakeAmt = Math.max(shakeAmt, Math.min(8, 2.5 + en.stage * 0.25));
          spawnShards(en.x, en.y, en.stage >= player.stage - 1 ? 2 : 1, en.stage, en.r);
          spawnPlanetBurst(en.x, en.y, en.r, STAGES[en.stage].c1, STAGES[en.stage].c2);
          floats.push({ x: en.x, y: en.y, text: `+${gainXp} EXP`, life: 1, col: en.stage === player.stage ? "#fde047" : "#7dd3fc" });
          playEat(en.stage);
          if (navigator.vibrate) try { navigator.vibrate(10); } catch (e) {}
          entities.splice(i, 1);
          // 연쇄 붕괴 / 👑 은하 연쇄 폭발: 흡수 시 주변 먹을 수 있는 천체 추가 흡수
          if ((perks.chain || 0) > 0 || awakened.galaxy) {
            let maxChain = awakened.galaxy ? 3 : ((perks.chain || 0) >= 3 ? 2 : 1);
            const cRad = awakened.galaxy ? Math.max(95, pr * 2.4) : ((perks.chain || 0) >= 3 ? Math.max(75, pr * 1.9) : Math.max(55, pr * 1.45));
            for (let ci = entities.length - 1; ci >= 0 && maxChain > 0; ci--) {
              const ce = entities[ci];
              if (ce.stage <= player.stage && Math.hypot(ce.x - en.x, ce.y - en.y) < cRad) {
                spawnBurst(ce.x, ce.y, 7, STAGES[ce.stage].c1);
                player.xp += 1;
                eatCount += 1;
                trackAbsorb(1);
                entities.splice(ci, 1);
                if (ci < i) i--;
                maxChain--;
              }
            }
          }

          // 진화 체크! (블랙홀 이후에도 보유/가능 스킬·진화·각성이 전부 풀강될 때까지 계속 레벨업!)
          if (checkLevelUp(pr)) break;
          updateHud();
        } else if (player.inv <= 0) {
          // 반동 회피 / 양자 위상 / 시공 정지 체크
          const dodgeChance = awakened.timestop ? 0.22 : ((perks.dodge || 0) >= 3 ? 0.18 : ((perks.dodge || 0) >= 2 ? 0.11 : ((perks.dodge || 0) === 1 ? 0.06 : 0)));
          if (dodgeChance > 0 && Math.random() < dodgeChance) {
            player.inv = 36;
            floats.push({ x: player.x, y: player.y - pr, text: "회피!", life: 1.0, col: "#bae6fd" });
            tone(520, 740, 0.09, "sine", 0.09);
            continue;
          }
          // 더 큰 천체와 충돌!
          let _dmg = en.stage === 21
            ? (en.r <= 25 ? 24 : (en.r <= 110 ? 36 : (en.r <= 260 ? 48 : 60)))
            : (18 + Math.min(42, (en.stage - player.stage) * 6));
          if (activeTraits.magcore) _dmg = Math.round(_dmg * 1.1);
          if (activeTraits.crust) _dmg = Math.round(_dmg * 0.78);
          if (typeof BOSS !== "undefined") _dmg = Math.round(_dmg * BOSS.dmgMul());
          if (!TEST_GOD_MODE) player.hp = Math.max(0, player.hp - _dmg);
          haptic(45);
          shakeAmt = Math.max(shakeAmt, 9);
          floats.push({ x: player.x, y: player.y - pr - 6, text: `-${_dmg} HP`, life: 1.0, col: "#f87171" });
          player.inv = awakened.fortress ? 115 : 70;
          const pushAng = Math.atan2(player.y - en.y, player.x - en.x);
          const pushDist = activeTraits.collapse ? Math.max(46, pr * 1.55) : Math.max(90, pr * 3.1);
          const _wHW = (W / 2) / Math.max(0.008, camZoom) - 20;
          const _wHH = (H / 2) / Math.max(0.008, camZoom) - 24;
          player.tx = Math.max(W / 2 - _wHW, Math.min(W / 2 + _wHW, player.x + Math.cos(pushAng) * pushDist));
          player.ty = Math.max(H / 2 - _wHH + 40, Math.min(H / 2 + _wHH, player.y + Math.sin(pushAng) * pushDist));
          spawnBurst(player.x, player.y, 18, "#f87171");
          playHit();
          if (navigator.vibrate) try { navigator.vibrate([35, 25, 55]); } catch (e) {}
          updateHud();

          if (player.hp <= 0) triggerGameOver();
        }
      }
    }

    // 스폰 유지 (1~11단계: 11~19개 / 12~15단계: 22개 / 16~22단계: 최대 30개) — 🎯 보스전 중에는 일반 천체 스폰 중지
    const maxEntities = player.stage >= 15 ? 30 : (player.stage >= 11 ? 22 : Math.min(19, Math.round((11 + player.stage) * 0.90)));
    const spawnProb = (typeof META !== "undefined" ? META.spawnMul() : 1) * (player.stage >= 15 ? 0.20 : (player.stage >= 11 ? 0.14 : (player.stage < 4 ? 0.0585 : 0.0945)));
    const _bossFocus = (typeof BOSS !== "undefined" && BOSS && typeof BOSS.isActive === "function") ? BOSS.isActive() : false;
    if (!pausedForPerk && !pausedForModal && !_bossFocus && entities.length < maxEntities && Math.random() < spawnProb) spawnEntity(false);

    // 각성 스킬 6종 초화려 pr 비례 고유 오라 이펙트! (소행성~중성자별~블랙홀 어디서든 웅장하게!)
    ctx.save();
    ctx.translate(player.x, player.y);
    const au = Math.max(0.45, pr / 22); // 내 행성 반지름 비례 스케일!

    // 1. 사건의 지평선: 황금-보라 회전 이중 강착원반 + 광자 입자 12개
    if (awakened.horizon) {
      for (let k = 0; k < 3; k++) {
        const a0 = tClock * (2.6 - k * 0.4) + k * (Math.PI * 2 / 3);
        ctx.beginPath();
        ctx.arc(0, 0, pr * (1.28 + k * 0.24), a0, a0 + 1.55);
        ctx.strokeStyle = k === 0 ? "rgba(250,204,21,0.92)" : (k === 1 ? "rgba(192,132,252,0.78)" : "rgba(56,189,248,0.55)");
        ctx.lineWidth = Math.max(2, (3.4 - k * 0.5) * au);
        ctx.stroke();
      }
      for (let k = 0; k < 12; k++) {
        const pa = -tClock * 1.8 + k * (Math.PI / 6);
        const pd = pr * (1.35 + (k % 3) * 0.18);
        ctx.fillStyle = k % 2 === 0 ? "rgba(254,240,138,0.95)" : "rgba(216,180,254,0.88)";
        ctx.beginPath();
        ctx.arc(Math.cos(pa) * pd, Math.sin(pa) * pd, Math.max(1.8, 2.5 * au), 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // 2. 초신성 링: 황금-주황 불꽃 이중 코로나 + 회전 플레어 스파이크 8줄
    if (awakened.superring) {
      const pulse = Math.sin(tClock * 5.2) * pr * 0.12;
      const g = ctx.createRadialGradient(0, 0, pr * 0.95, 0, 0, pr * 1.95 + pulse);
      g.addColorStop(0, "rgba(250,204,21,0.48)");
      g.addColorStop(0.55, "rgba(251,146,60,0.28)");
      g.addColorStop(1, "rgba(251,146,60,0)");
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(0, 0, pr * 1.95 + pulse, 0, Math.PI * 2);
      ctx.fill();
      for (let k = 0; k < 8; k++) {
        const a = -tClock * 1.9 + k * (Math.PI / 4);
        ctx.beginPath();
        ctx.arc(0, 0, pr * 1.48 + pulse * 0.5, a, a + 0.48);
        ctx.strokeStyle = k % 2 === 0 ? "rgba(254,240,138,0.95)" : "rgba(251,146,60,0.9)";
        ctx.lineWidth = Math.max(2, 3.2 * au);
        ctx.stroke();
      }
    }

    // 3. 빅뱅 진화론: 황금-흰빛 십자 성광 4줄 + 맥동 충격파 링
    if (awakened.bigbang) {
      const rayL = pr * (2.15 + Math.sin(tClock * 4.2) * 0.35);
      ctx.save();
      ctx.rotate(tClock * 0.72);
      for (let k = 0; k < 4; k++) {
        ctx.rotate(Math.PI / 2);
        const rg = ctx.createLinearGradient(0, 0, rayL, 0);
        rg.addColorStop(0, "rgba(255,255,255,0.95)");
        rg.addColorStop(0.45, "rgba(250,204,21,0.75)");
        rg.addColorStop(1, "rgba(254,240,138,0)");
        ctx.fillStyle = rg;
        ctx.beginPath();
        ctx.moveTo(pr * 0.7, -3.2 * au);
        ctx.lineTo(rayL, 0);
        ctx.lineTo(pr * 0.7, 3.2 * au);
        ctx.closePath();
        ctx.fill();
      }
      ctx.restore();
      const bWave = ((tClock * 0.9) % 1);
      ctx.beginPath();
      ctx.arc(0, 0, pr * (1.1 + bWave * 1.25), 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(254,240,138,${(1 - bWave) * 0.65})`;
      ctx.lineWidth = Math.max(1.5, 2.2 * au);
      ctx.stroke();
    }

    // 4. 시공 정지: 황금-시안 12눈금 정밀 시계 마법진 + 회전하는 시침/분침
    if (awakened.timestop) {
      ctx.save();
      ctx.rotate(-tClock * 0.65);
      ctx.beginPath();
      ctx.arc(0, 0, pr * 1.62, 0, Math.PI * 2);
      ctx.strokeStyle = "rgba(250,204,21,0.72)";
      ctx.lineWidth = Math.max(1.5, 2.2 * au);
      ctx.stroke();
      for (let k = 0; k < 12; k++) {
        const a = k * (Math.PI / 6);
        const r1 = pr * 1.42, r2 = pr * (k % 3 === 0 ? 1.82 : 1.66);
        ctx.beginPath();
        ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1);
        ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
        ctx.strokeStyle = k % 3 === 0 ? "rgba(254,240,138,0.95)" : "rgba(103,232,249,0.72)";
        ctx.lineWidth = Math.max(1.5, (k % 3 === 0 ? 2.8 : 1.6) * au);
        ctx.stroke();
      }
      // 시침/분침
      ctx.strokeStyle = "rgba(255,255,255,0.85)";
      ctx.lineWidth = Math.max(1.8, 2.2 * au);
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(tClock * 2.2) * pr * 1.38, Math.sin(tClock * 2.2) * pr * 1.38); ctx.stroke();
      ctx.beginPath(); ctx.moveTo(0, 0); ctx.lineTo(Math.cos(tClock * 0.4) * pr * 0.98, Math.sin(tClock * 0.4) * pr * 0.98); ctx.stroke();
      ctx.restore();
    }

    // 5. 중력 성채: 황금-보라 회전 육각 에너지 쉴드 돔 + 6개 발광 노드!
    if (awakened.fortress) {
      ctx.save();
      ctx.rotate(tClock * 0.55);
      const hr = pr * 1.48;
      ctx.beginPath();
      for (let k = 0; k < 6; k++) {
        const a = k * (Math.PI / 3);
        const x = Math.cos(a) * hr, y = Math.sin(a) * hr;
        if (k === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
      }
      ctx.closePath();
      ctx.fillStyle = "rgba(250,204,21,0.10)";
      ctx.fill();
      ctx.strokeStyle = "rgba(253,224,71,0.92)";
      ctx.lineWidth = Math.max(2, 2.8 * au);
      ctx.stroke();
      for (let k = 0; k < 6; k++) {
        const a = k * (Math.PI / 3);
        ctx.fillStyle = k % 2 === 0 ? "#fde047" : "#c084fc";
        ctx.beginPath();
        ctx.arc(Math.cos(a) * hr, Math.sin(a) * hr, Math.max(2.5, 4.2 * au), 0, Math.PI * 2);
        ctx.fill();
      }
      ctx.restore();
    }

    // 6. 은하 연쇄 폭발: 황금-보라-시안 나선 팔 3줄 + 별빛 꼬리 18개
    if (awakened.galaxy) {
      ctx.save();
      ctx.rotate(tClock * 1.25);
      for (let arm = 0; arm < 3; arm++) {
        const baseA = arm * (Math.PI * 2 / 3);
        for (let s = 1; s <= 6; s++) {
          const sa = baseA + s * 0.34;
          const sr = pr * (1.18 + s * 0.22);
          ctx.beginPath();
          ctx.arc(Math.cos(sa) * sr, Math.sin(sa) * sr, Math.max(2, (3.2 + (6 - s) * 0.4) * au), 0, Math.PI * 2);
          ctx.fillStyle = s % 3 === 0 ? "rgba(254,240,138,0.95)" : (s % 3 === 1 ? "rgba(192,132,252,0.90)" : "rgba(125,211,252,0.88)");
          ctx.fill();
        }
      }
      ctx.restore();
    }

    ctx.restore();

    // 🌀 중력 펄스 파동 링 그리기 (shadowBlur 제거 — 슬로우 완전 해결!)
    for (const c of comets) {
      const ca = Math.max(0, c.life * 0.72);
      ctx.save();
      ctx.globalAlpha = ca * 0.4;
      ctx.strokeStyle = awakened.fortress ? "#facc15" : "#0ea5e9";
      ctx.lineWidth = awakened.fortress ? 8 : 6;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke();
      ctx.globalAlpha = ca;
      ctx.strokeStyle = awakened.fortress ? "#fde047" : "#38bdf8";
      ctx.lineWidth = awakened.fortress ? 3.5 : 2.2;
      ctx.beginPath(); ctx.arc(c.x, c.y, c.r, 0, Math.PI * 2); ctx.stroke();
      ctx.restore();
    }
    // 💚 긴급 회복 코어 (체력 40% 이하 위기 때만 · 동시 1개 · +20 HP!)
    if (!healCore && player.hp > 0 && player.hp <= maxHp * 0.40 && Math.random() < 0.0028) {
      const ang = Math.random() * Math.PI * 2;
      const dist = (Math.min(W, H) * 0.42) / Math.max(0.02, camZoom);
      healCore = {
        x: player.x + Math.cos(ang) * dist,
        y: player.y + Math.sin(ang) * dist,
        vx: -Math.cos(ang) * 0.35 * (1 / Math.max(0.02, camZoom) * 0.14 + 0.86),
        vy: -Math.sin(ang) * 0.35 * (1 / Math.max(0.02, camZoom) * 0.14 + 0.86),
        life: 900 // 약 15초 동안 유지
      };
    }
    if (healCore) {
      healCore.x += healCore.vx;
      healCore.y += healCore.vy;
      healCore.life -= 1;
      const _pLv = player.stage + 1;
      const _hRatio = _pLv <= 7 ? 0.50 : (_pLv <= 15 ? 0.42 : 0.35);
      const _hMinPx = _pLv <= 7 ? 10 : (_pLv <= 15 ? 13 : 16);
      const hr = Math.max(pr * _hRatio, _hMinPx / Math.max(0.01, camZoom));
      const hdist = Math.hypot(healCore.x - player.x, healCore.y - player.y);
      if (hdist < pr + hr) {
        player.hp = Math.min(maxHp, player.hp + 20);
        haptic(22);
        tone(520, 880, 0.16, "sine", 0.11);
        floats.push({ x: player.x, y: player.y - pr - 16, text: "❤️ +20 HP", life: 1.2, col: "#fb7185" });
        burstRings.push({ x: healCore.x, y: healCore.y, r: hr * 0.5, maxR: hr * 2.8, col: "#f43f5e", life: 1 });
        healCore = null;
      } else if (healCore.life <= 0) {
        healCore = null;
      } else {
        const pulse = 0.88 + 0.16 * Math.sin(tClock * 6.2);
        ctx.save();
        ctx.translate(healCore.x, healCore.y);
        // 은은한 루비 레드 글로우 링 (shadowBlur 0회)
        const hg = ctx.createRadialGradient(0, 0, hr * 0.2, 0, 0, hr * 1.95 * pulse);
        hg.addColorStop(0, "rgba(244,63,94,0.72)");
        hg.addColorStop(0.55, "rgba(225,29,72,0.28)");
        hg.addColorStop(1, "rgba(225,29,72,0)");
        ctx.fillStyle = hg;
        ctx.beginPath(); ctx.arc(0, 0, hr * 1.95 * pulse, 0, Math.PI * 2); ctx.fill();
        if (healCoreImg.complete && healCoreImg.naturalWidth > 0) {
          ctx.rotate(Math.sin(tClock * 2.2) * 0.14);
          const ds = hr * 2.2 * pulse;
          ctx.drawImage(healCoreImg, -ds / 2, -ds / 2, ds, ds);
        } else {
          ctx.beginPath(); ctx.arc(0, 0, hr * 0.82, 0, Math.PI * 2);
          ctx.fillStyle = "#10b981"; ctx.fill();
        }
        ctx.restore();
      }
    }

    // 💎 박치기/파괴 시 튀어나온 흡수 가능 파편(shards) 업데이트 & 그리기
    for (let si = shards.length - 1; si >= 0; si--) {
      const sh = shards[si];
      if (!pausedForPerk && !pausedForModal) {
        sh.life -= 1;
        sh.x += sh.vx; sh.y += sh.vy;
        sh.vx *= 0.94; sh.vy *= 0.94;
        const sdx = player.x - sh.x, sdy = player.y - sh.y;
        const sd = Math.hypot(sdx, sdy) || 1;
        const shRange = (activeTraits.gravnet ? 185 : 120) * (activeTraits.magcore ? 1.3 : 1) + pr;
        if (sd < shRange) {
          const spull = (1 - sd / shRange) * 0.72;
          sh.vx += (sdx / sd) * spull;
          sh.vy += (sdy / sd) * spull;
        }
        if (sd < pr + sh.r + 3) {
          let sxp = sh.xp;
          if (activeTraits.collapse) sxp = Math.ceil(sxp * 1.2);
          player.xp += sxp;
          eatCount += 1;
          trackAbsorb(1);
          // 먹은 부스러기 일부는 내 주위 공전 조각으로 붙었다가 한 번 더 융합 흡수됨!
          if (ambientRocks.length < 12) {
            ambientRocks.push({
              ang: Math.atan2(sh.y - player.y, sh.x - player.x),
              dist: 14 + Math.random() * 16,
              r: Math.max(2.0, Math.min(4.2, sh.r * 0.85)),
              spd: 0.024 + Math.random() * 0.022,
              col: sh.col,
              orbitLife: 240 + Math.random() * 120
            });
          }
          playEat(Math.max(0, player.stage - 2));
          floats.push({ x: sh.x, y: sh.y - 4, text: `+${sxp} EXP`, life: 0.55, col: "#fde68a" });
          shards.splice(si, 1);
          updateHud();
          if (checkLevelUp(pr)) break;
          continue;
        }
        if (sh.life <= 0) { shards.splice(si, 1); continue; }
      }
      ctx.save();
      ctx.translate(sh.x, sh.y);
      ctx.rotate(sh.ang + tClock * 2.5);
      ctx.globalAlpha = Math.min(1, sh.life / 80);
      const visShR = Math.max(sh.r, 3.0 / Math.max(0.02, camZoom));
      ctx.fillStyle = sh.col;
      ctx.fillRect(-visShR * 0.7, -visShR * 0.7, visShR * 1.4, visShR * 1.4);
      ctx.restore();
    }


    // ⚡ 액티브 스킬 연출 (shadowBlur 없이 링/플래시/꼬리/오라)
    if (typeof drawActiveSkillFx === "function") drawActiveSkillFx(pr);

    // 🎨 3단계 스킨 연출 (궤도 트레일 + 오라 링 · shadowBlur 0회)
    if (typeof drawMetaCosmetics === "function") drawMetaCosmetics(pr);
    if (typeof drawBossWorld === "function") drawBossWorld(pr); // 4단계: 보스·코어 오브·패턴

    // 플레이어 그리기 (무적 깜빡임)
    if (player.inv === 0 || Math.floor(player.inv / 5) % 2 === 0) {
      drawBody(player.x, player.y, pr, player.stage, tClock * 0.6, true);
    }

    // 월드 좌표 안에서 폭발 링 · 파편 · 플로팅 텍스트 렌더링 (줌아웃돼도 정확한 위치!)
    const invZoom = 1 / Math.max(0.01, camZoom);
    for (let bi = burstRings.length - 1; bi >= 0; bi--) {
      const br = burstRings[bi];
      if (!pausedForPerk && !pausedForModal) {
        br.r += (br.maxR - br.r) * 0.16;
        br.life -= br.fill ? 0.075 : 0.045;
      }
      if (br.life <= 0) { burstRings.splice(bi, 1); continue; }
      ctx.save();
      ctx.globalAlpha = Math.max(0, br.life);
      ctx.beginPath();
      ctx.arc(br.x, br.y, br.r, 0, Math.PI * 2);
      if (br.fill) {
        ctx.fillStyle = br.col;
        ctx.globalAlpha = Math.max(0, br.life * 0.62);
        ctx.fill();
      } else {
        ctx.strokeStyle = br.col;
        ctx.lineWidth = Math.max(1.5, 3.2 * br.life * invZoom);
        ctx.stroke();
      }
      ctx.restore();
    }
    for (let i = particles.length - 1; i >= 0; i--) {
      const p = particles[i];
      if (!pausedForPerk && !pausedForModal) {
        p.x += p.vx; p.y += p.vy; p.vx *= 0.95; p.vy *= 0.95; p.life -= 0.026;
      }
      if (p.life <= 0) { particles.splice(i, 1); continue; }
      ctx.globalAlpha = Math.max(0, p.life);
      ctx.fillStyle = p.col;
      ctx.beginPath(); ctx.arc(p.x, p.y, Math.max(p.r, 1.4 * invZoom), 0, Math.PI * 2); ctx.fill();
    }
    ctx.globalAlpha = 1;

    // 플로팅 텍스트 (상한 캡 28개 · 천천히 오래 읽히도록 2.2배 유지)
    if (floats.length > 28) floats.splice(0, floats.length - 28);
    const fSize = Math.round(14 * invZoom);
    ctx.save();
    ctx.font = `800 ${fSize}px Pretendard, sans-serif`;
    ctx.textAlign = "center";
    ctx.lineWidth = Math.max(2, 3 * invZoom);
    ctx.strokeStyle = "rgba(2, 6, 23, 0.85)";
    for (let i = floats.length - 1; i >= 0; i--) {
      const f = floats[i];
      if (!pausedForPerk && !pausedForModal) {
        f.y -= 0.62 * invZoom; f.life -= 0.011;
      }
      if (f.life <= 0) { floats.splice(i, 1); continue; }
      ctx.globalAlpha = Math.min(1, f.life * 2.2);
      ctx.strokeText(f.text, f.x, f.y);
      ctx.fillStyle = f.col;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.restore();
    ctx.globalAlpha = 1;

    ctx.restore();
  } else {
    // 시작 화면 장식용 행성
    drawBody(W / 2, H * 0.44, 48, 11, tClock * 0.3, false);
  }

  if (typeof updateActiveSkillBtn === "function") updateActiveSkillBtn();
  requestAnimationFrame(step);
}

