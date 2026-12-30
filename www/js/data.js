// 행성 키우기 · 데이터 — 천체 23단계(STAGES) · 스킬/각성/특성 정의 · 단계별 카메라 줌 테이블
const STAGES = [
  { name: "소행성", r: 8.3, xp: 38, c1: "#cbd5e1", c2: "#64748b", kind: "rock" },
  { name: "명왕성", r: 10.1, xp: 54, c1: "#e7e5e4", c2: "#78716c", kind: "rock" },
  { name: "달", r: 12.1, xp: 72, c1: "#e2e8f0", c2: "#64748b", kind: "crater" },
  { name: "수성", r: 13.0, xp: 92, c1: "#d6d3d1", c2: "#57534e", kind: "crater" },
  { name: "화성", r: 14.8, xp: 116, c1: "#fb923c", c2: "#9a3412", kind: "planet" },
  { name: "금성", r: 18.6, xp: 138, c1: "#fde68a", c2: "#d97706", kind: "planet" },
  { name: "지구", r: 20.5, xp: 185, c1: "#38bdf8", c2: "#1d4ed8", kind: "planet" },
  { name: "프록시마 b", r: 21.5, xp: 220, c1: "#f59e0b", c2: "#7c2d12", kind: "planet" },
  { name: "해왕성", r: 24.0, xp: 255, c1: "#60a5fa", c2: "#1e3a8a", kind: "planet" },
  { name: "천왕성", r: 26.6, xp: 290, c1: "#a5f3fc", c2: "#0891b2", kind: "ring" },
  { name: "토성", r: 29.1, xp: 325, c1: "#fde68a", c2: "#b45309", kind: "ring" },
  { name: "목성", r: 43.7, xp: 360, c1: "#fed7aa", c2: "#9a3412", kind: "planet" },
  { name: "갈색왜성", r: 65.6, xp: 395, c1: "#c084fc", c2: "#581c87", kind: "planet" },
  { name: "적색왜성", r: 98.4, xp: 430, c1: "#f87171", c2: "#7f1d1d", kind: "star" },
  { name: "황색왜성", r: 147.6, xp: 480, c1: "#fef08a", c2: "#ca8a04", kind: "star" },
  { name: "태양", r: 221.4, xp: 520, c1: "#fde047", c2: "#ea580c", kind: "star" },
  { name: "청색거성", r: 332.1, xp: 555, c1: "#e0f2fe", c2: "#2563eb", kind: "star" },
  { name: "황색거성", r: 498.2, xp: 590, c1: "#fef9c3", c2: "#d97706", kind: "star" },
  { name: "적색거성", r: 747.3, xp: 625, c1: "#fdba74", c2: "#dc2626", kind: "star" },
  { name: "초거성", r: 1120.9, xp: 650, c1: "#fb7185", c2: "#991b1b", kind: "star" },
  { name: "중성자별", r: 450.0, xp: 660, c1: "#f8fafc", c2: "#94a3b8", kind: "pulsar" },
  { name: "블랙홀", r: 400, xp: 700, c1: "#020617", c2: "#000000", kind: "blackhole" },
  { name: "안드로메다 은하", r: 6800, xp: 0, c1: "#fde68a", c2: "#7c3aed", kind: "galaxy" }
];

const PERK_POOL = [
  // ⚔️ 무기 (액티브 · 6종)
  { id: "magnet", cat: "active", ico: "🧲", name: "중력 자석", desc: "작은 천체 흡입 · 비례 범위 (2중첩)", evIco: "🕳️", evName: "★ 블랙홀 코어", evDesc: "진화! 범위 pr×2.2 · 인력 강화" },
  { id: "sat", cat: "active", ico: "🪐", name: "행성 포획", desc: "공전 방어 · 피해 -60%/-70% (2중첩)", evIco: "🛰️", evName: "★ 위성 군단", evDesc: "진화! 최대 4개 · 피해 -80%" },
  { id: "wave", cat: "active", ico: "🔥", name: "플라즈마 파동", desc: "충격파 흡수 · 비례 범위 (2중첩)", evIco: "☀️", evName: "★ 솔라 플레어", evDesc: "진화! 빠른 주기 · 범위 pr+1.35×" },
  { id: "chain", cat: "active", ico: "💥", name: "연쇄 붕괴", desc: "근접 1개 연쇄 · 비례 범위 (2중첩)", evIco: "🎆", evName: "★ 퀘이사 연쇄", evDesc: "진화! 주변 2개 연쇄 (pr×1.9)" },
  { id: "slow", cat: "active", ico: "🧊", name: "시간 감속장", desc: "위험 -6%/-12% 감속 (2중첩)", evIco: "❄️", evName: "★ 절대 영도장", evDesc: "진화! 위험 -18% 감속" },
  { id: "comet", cat: "active", ico: "🌀", name: "중력 펄스", desc: "파동으로 흡입·적 밀침 (2중첩)", evIco: "🌌", evName: "★ 중력 폭풍", evDesc: "진화! 넓은 범위 · 강한 척력" },
  // 🛡️ 지원 (패시브 · 6종)
  { id: "speed", cat: "passive", ico: "⚡", name: "초광속 추진", desc: "반응 속도 +9% (2중첩)", evIco: "🚀", evName: "★ 워프 드라이브", evDesc: "진화! 기동 반응 강화" },
  { id: "shield", cat: "passive", ico: "🛡️", name: "성운 보호막", desc: "HP +15 · 30% 회복 (2중첩)", evIco: "💎", evName: "★ 아이기스 성벽", evDesc: "진화! HP +25 · 즉시 회복" },
  { id: "xp", cat: "passive", ico: "✨", name: "경험치 공명", desc: "20%/35% EXP +1 (2중첩)", evIco: "🌟", evName: "★ 초신성 공명", evDesc: "진화! 55% EXP +1" },
  { id: "crit", cat: "passive", ico: "🔗", name: "공명 궤도", desc: "6%/11% EXP 2배 · 궤도 강화 (2중첩)", evIco: "💠", evName: "★ 특이점 공명", evDesc: "진화! 16% EXP 2배 · 빠른 궤도" },
  { id: "dodge", cat: "passive", ico: "💨", name: "반동 회피", desc: "6%/11% 확률 회피 (2중첩)", evIco: "👻", evName: "★ 양자 위상", evDesc: "진화! 18% 피해 무효" },
  { id: "regen", cat: "passive", ico: "💚", name: "나노 재생", desc: "5초마다 HP +2 자동 회복 (2중첩)", evIco: "🧬", evName: "★ 불사 세포", evDesc: "진화! 5초마다 HP +6 회복" }
];

// 특정 진화 스킬 2개 조합으로만 해금되는 궁극 각성 스킬 6종 (전부 합쳐지지는 않음!)
const AWAKEN_RECIPES = [
  { id: "horizon", req: ["magnet", "speed"], ico: "👑", name: "👑 사건의 지평선", desc: "🧲 자석 + ⚡ 추진 각성!\n기동 강화 + 전방위 흡입(범위 185)" },
  { id: "superring", req: ["sat", "crit"], ico: "🌋", name: "👑 초신성 링", desc: "🪐 포획 + 🔗 공명 각성!\n포획 6개 · 피해 -90% + 18% EXP 2배" },
  { id: "bigbang", req: ["wave", "xp"], ico: "🌌", name: "👑 빅뱅 파동", desc: "🔥 파동 + ✨ 공명 각성!\n파동 범위 95 + 항상 +1 EXP" },
  { id: "timestop", req: ["slow", "dodge"], ico: "⌛", name: "👑 시공 정지", desc: "🧊 감속 + 💨 회피 각성!\n위험 천체 -30% 감속 + 22% 회피" },
  { id: "fortress", req: ["comet", "shield"], ico: "🏰", name: "👑 중력 성채", desc: "🌀 펄스 + 🛡️ 보호막 각성!\n강력한 중력 펄스 · 적 밀침 + 최대 HP +40" },
  { id: "galaxy", req: ["chain", "regen"], ico: "💫", name: "👑 은하 연쇄 폭발", desc: "💥 연쇄 + 💚 재생 각성!\n주변 3개 연쇄(pr×2.4) + 5초마다 HP +10" }
];

// ⚡ 2단계: 영구 재화 '별조각'으로 해금·강화하는 액티브 스킬 4종 (Lv.1~10)
const ACTIVE_UPGRADE_COSTS = [25, 45, 70, 100, 140, 190, 250, 320, 420];
const ACTIVE_SKILLS = [
  {
    id: "meteor", ico: "☄️", name: "유성우 폭격", enName: "Meteor Shower", unlockCost: 0, color: "#fb923c",
    desc: "불타는 유성 5~12발이 내리꽂혀 적 천체 흡수·넉백 & 보스 강타!",
    enDesc: "Rain 5–12 blazing meteors to absorb bodies, knock hazards & hit bosses!",
    lv5Desc: "대형 황금 유성 1발 추가 (폭발 범위 2배 · 강한 넉백)",
    enLv5Desc: "+1 Giant Golden Meteor (2x blast radius & heavy knockback)",
    lv10Desc: "종말의 운석군! 황금 대형 유성 3발 + 대량 파편 방출",
    enLv10Desc: "Apocalypse Shower! 3 Giant Golden Meteors + massive debris",
    chargeReq: lv => Math.max(6, Math.round((12 - (lv - 1) * 0.67) * 10) / 10),
    duration: lv => 0.9 + Math.min(10, Math.max(1, lv)) * 0.14
  },
  {
    id: "singularity", ico: "🌀", name: "특이점 흡입", enName: "Singularity Pull", unlockCost: 60, color: "#c084fc",
    desc: "광범위한 특이점을 열어 주변 천체·파편을 강제 흡입",
    enDesc: "Open a wide singularity and forcibly pull in nearby bodies & shards",
    lv5Desc: "흡입으로 먹은 천체 추가 EXP +1 확률 30%",
    enLv5Desc: "30% chance of +1 bonus EXP on pulled bodies",
    lv10Desc: "각성 보라/황금 오라 + 범위 극대화 + 위험 천체 약한 밀침",
    enLv10Desc: "Awakened violet/gold aura + max range + weak repulsion on hazards",
    chargeReq: lv => Math.max(8, Math.round((15 - (lv - 1) * 0.78) * 10) / 10),
    duration: lv => 2.0 + (lv - 1) * 0.2
  },
  {
    id: "supernova", ico: "💥", name: "초신성 폭발", enName: "Supernova Burst", unlockCost: 150, color: "#fbbf24",
    desc: "광역 초신성으로 먹을 수 있는 천체 전부 흡수 + 위험 천체 강한 넉백",
    enDesc: "Absorb every edible body in a huge blast + strong hazard knockback",
    lv5Desc: "2연타 폭발 (0.35초 뒤 한 번 더 충격파)",
    enLv5Desc: "Double blast (+1 shockwave 0.35s later)",
    lv10Desc: "3연타 초신성 + 화면 플래시 + 최대 충격파 & 대량 파편",
    enLv10Desc: "Triple supernova + screen flash + max shockwave & huge debris",
    chargeReq: lv => Math.max(10, Math.round((18 - (lv - 1) * 0.89) * 10) / 10),
    duration: lv => lv >= 10 ? 0.75 : (lv >= 5 ? 0.35 : 0.18)
  },
  {
    id: "collapse", ico: "🌌", name: "차원 붕괴", enName: "Dimensional Collapse", unlockCost: 300, color: "#818cf8",
    desc: "화면 내 위험 천체를 초감속(0.08×) + 넉백 + 범위 내 작은 천체 포식",
    enDesc: "Ultra-slow (0.08×) hazards + knockback + devour small bodies in range",
    lv5Desc: "발동 시 HP +10 회복",
    enLv5Desc: "Restore +10 HP on activation",
    lv10Desc: "시공 균열 오라 + 정지 시간 극대화 + HP +20 회복 + 범위 내 천체 싹쓸이",
    enLv10Desc: "Spacetime rift aura + max duration + +20 HP + sweep all bodies in range",
    chargeReq: lv => Math.max(12, Math.round((22 - (lv - 1) * 1.11) * 10) / 10),
    duration: lv => 2.5 + (lv - 1) * 0.22 + (lv >= 10 ? 1.2 : 0)
  }
];
function getActiveSkillDef(id) {
  return ACTIVE_SKILLS.find(s => s.id === id) || ACTIVE_SKILLS[0];
}
function getActiveChargeReq(id, lv) {
  const base = getActiveSkillDef(id).chargeReq(Math.max(1, Math.min(10, lv || 1)));
  // 💥 오늘의 모드 '필살기 축제': 쿨타임 -35%
  const mul = (typeof META !== "undefined") ? META.chargeReqMul() : 1;
  return Math.max(1, Math.round(base * mul * 10) / 10);
}

const TRAIT_TIERS = {
  5: {
    title: "🪨 5단계 원시 행성 변이!",
    sub: "장점과 단점이 있는 코어를 하나 선택해 보세요.",
    options: [
      { id: "magcore", ico: "🧲", name: "자성 핵", pos: "중력·흡수 범위 +30%", neg: "받는 피해 +10%" },
      { id: "crust", ico: "🛡️", name: "암석 외피", pos: "받는 피해 -22%", neg: "획득 EXP -10%" },
      { id: "unstable", ico: "⚡", name: "불안정 핵", pos: "박치기 1방 분쇄 · EXP +15%", neg: "이동 속도 -8%" }
    ]
  },
  10: {
    title: "🌋 10단계 행성 고유 특성!",
    sub: "행성의 표면을 바꿀 고유 특성을 고르세요.",
    options: [
      { id: "magma", ico: "🌋", name: "마그마 표면", pos: "박치기 시 상대 융해 · 추가 +3 EXP", neg: "" },
      { id: "icering", ico: "🪐", name: "빙하 고리", pos: "고리 실드 + 충돌 시 파편 2배 방출", neg: "" },
      { id: "biosphere", ico: "🌍", name: "생명권 대기", pos: "6초마다 HP +3 · 적 중력 저항 -35%", neg: "" }
    ]
  },
  15: {
    title: "🌌 15단계 항성계 지배 특성!",
    sub: "우주의 질서를 바꿀 최종 특성입니다.",
    options: [
      { id: "gravnet", ico: "🕸️", name: "중력 그물", pos: "파편 흡입 범위 +45% · 공전 암석 +3", neg: "" },
      { id: "collapse", ico: "💫", name: "초중력 붕괴", pos: "위험 반동 -50% · 모든 EXP +20%", neg: "" },
      { id: "solarwind", ico: "🚀", name: "항성풍 추진", pos: "이동 속도 +25% · 위험 천체 약한 척력", neg: "" }
    ]
  }
};
const ALL_TRAITS = Object.values(TRAIT_TIERS).flatMap(t => t.options);
// 23단계 개별 카메라 줌 테이블 (레벨 하나만 바꿔도 다른 레벨에 영향 없음!)
const ZOOM_BY_STAGE = [
  1.38,  // Lv.1  소행성     (r=8.3)
  1.28,  // Lv.2  명왕성     (r=10.1)
  1.22,  // Lv.3  달         (r=12.1)
  1.21,  // Lv.4  수성       (r=13.0)
  1.20,  // Lv.5  화성       (r=14.8)
  1.19,  // Lv.6  금성       (r=18.6)
  1.08,  // Lv.7  지구       (r=20.5)
  1.03,  // Lv.8  프록시마 b (r=21.5)
  0.92,  // Lv.9  해왕성     (r=24.0)
  0.83,  // Lv.10 천왕성     (r=26.6)
  0.76,  // Lv.11 토성       (r=29.1)
  0.58,  // Lv.12 목성       (r=43.7)
  0.34,  // Lv.13 갈색왜성   (r=65.6)
  0.22,  // Lv.14 적색왜성   (r=98.4)
  0.15,  // Lv.15 황색왜성   (r=147.6)
  0.10,  // Lv.16 태양       (r=221.4)
  0.067, // Lv.17 청색거성   (r=332.1)
  0.044, // Lv.18 황색거성   (r=498.2)
  0.030, // Lv.19 적색거성   (r=747.3)
  0.020, // Lv.20 초거성     (r=1120.9)
  0.023, // Lv.21 중성자별   (r=450.0)
  0.020, // Lv.22 블랙홀     (r=400.0)
  0.018  // Lv.23 안드로메다 은하 (r=6800.0, 확장 슬롯 · 인덱스 0~21 영향 없음)
];
