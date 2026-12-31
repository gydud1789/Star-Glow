// 행성 키우기 · UI — HUD/모달/도감/상점/설정 · 저장값 · 언어 전환 · 버튼 이벤트 · 시작 초기화
// 저장값
let bestStage = Number(localStorage.getItem("sg2_best_stage") || 1);
let bestEat = Number(localStorage.getItem("sg2_best_eat") || 0);
function haptic(ms) {
  if (!vibOn) return;
  try { if (navigator.vibrate) navigator.vibrate(ms); } catch(_) {}
}

document.getElementById("startBestStage").textContent = `${bestStage} / 26`;
document.getElementById("startBestEat").textContent = String(bestEat);

let appLang = localStorage.getItem("sg2_lang") || "ko";
let top5 = [];
try { top5 = JSON.parse(localStorage.getItem("sg2_top5") || "[]"); } catch (e) { top5 = []; }
let unlockedAwake = new Set();
try {
  const savedAw = JSON.parse(localStorage.getItem("sg2_unlocked_awake") || "[]");
  if (Array.isArray(savedAw)) unlockedAwake = new Set(savedAw);
} catch (e) {}
function markAwakenUnlocked(id) {
  if (!id || unlockedAwake.has(id)) return;
  unlockedAwake.add(id);
  try { localStorage.setItem("sg2_unlocked_awake", JSON.stringify([...unlockedAwake])); } catch (e) {}
}
function recordTop5(stageNum, eats) {
  const sIdx = Math.min(STAGES.length - 1, Math.max(0, stageNum - 1));
  const sName = stageNum >= 22 && stageNum <= 26 ? `블랙홀 Lv.${stageNum}` : (STAGES[sIdx] ? STAGES[sIdx].name : "?");
  top5.push({ stage: stageNum, name: sName, eats, date: new Date().toLocaleDateString("ko-KR") });
  top5.sort((a, b) => (b.stage - a.stage) || (b.eats - a.eats));
  top5 = top5.slice(0, 5);
  try { localStorage.setItem("sg2_top5", JSON.stringify(top5)); } catch (e) {}
}
function formatPlayTime(sec) {
  const s = Math.max(1, Math.round(sec));
  const m = Math.floor(s / 60);
  const r = s % 60;
  if (appLang === "ko") return m > 0 ? `${m}분 ${r}초` : `${r}초`;
  return m > 0 ? `${m}m ${r}s` : `${r}s`;
}

// ⚡ 2단계: 별조각 표시 · 결과 모달 보상 표시 · 액티브 스킬 모달
let lastWinShardReward = 0;
let lastOverShardReward = 0;
let _lastActiveBtnSig = "";
function formatShardText(amount) {
  const n = Math.max(0, Math.floor(Number(amount) || 0));
  return appLang === "ko" ? `+${n} 별조각` : `+${n} Star Shards`;
}
function showResultShards(kind, amount) {
  const val = Math.max(0, Math.floor(Number(amount) || 0));
  if (kind === "win") lastWinShardReward = val; else lastOverShardReward = val;
  const el = document.getElementById(kind === "win" ? "winShards" : "overShards");
  if (el) el.textContent = formatShardText(val);
}
function updateShardDisplays() {
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = String(v); };
  set("lobbyShards", starShards);
  set("activeShardBalance", starShards);
  set("hudRunShards", runShards);
}

function openTraitChoice(stageNum) {
  const tier = TRAIT_TIERS[stageNum];
  if (!tier) { pausedForPerk = false; return; }
  pausedForPerk = true;
  document.getElementById("traitTitle").textContent = tier.title;
  document.getElementById("traitSub").textContent = tier.sub;
  const list = document.getElementById("traitList");
  list.innerHTML = tier.options.map(o => `
    <button type="button" class="perk-card trait" data-id="${o.id}">
      <span class="perk-cat" style="background:rgba(56,189,248,0.22);border:1px solid #7dd3fc;color:#e0f2fe;">🧬 특성</span>
      <div class="perk-ico">${o.ico}</div>
      <div>
        <div class="perk-title">${o.name}</div>
        <div class="perk-desc">
          <span class="trait-pos">+ ${o.pos}</span>
          ${o.neg ? `<span class="trait-neg">- ${o.neg}</span>` : ""}
        </div>
      </div>
      <div class="perk-pick">특성 각성</div>
    </button>
  `).join("");
  list.querySelectorAll(".perk-card").forEach(btn => {
    btn.addEventListener("click", () => {
      const tid = btn.dataset.id;
      activeTraits[tid] = true;
      if (tid === "gravnet") {
        for (let k = 0; k < 3; k++) {
          ambientRocks.push({ ang: Math.random() * Math.PI * 2, dist: 16 + Math.random() * 14, r: 2.2 + Math.random() * 1.6, spd: 0.02 + Math.random() * 0.025, col: "#7dd3fc" });
        }
      }
      playEvolve();
      flashEl.classList.add("on");
      setTimeout(() => flashEl.classList.remove("on"), 180);
      spawnBurst(player.x, player.y, 38, "#38bdf8");
      document.getElementById("traitModal").classList.remove("show");
      updateHud();
      setTimeout(() => { pausedForPerk = false; }, 400);
    });
  });
  document.getElementById("traitModal").classList.add("show");
}
function updateHud() {
  const st = STAGES[player.stage];
  const dispLv = player.stage + 1 + (player.bhLv || 0);
  document.getElementById("stageName").textContent = player.stage >= 21 && (player.bhLv || 0) > 0
    ? `Lv.${dispLv} · ${st.name}`
    : `${player.stage + 1}. ${st.name}`;
  if (player.stage >= 21 && (player.bhLv || 0) >= 4) {
    document.getElementById("xpText").textContent = "MAX · Lv.26";
    document.getElementById("xpFill").style.width = "100%";
  } else {
    const needXp = (typeof META !== "undefined") ? META.xpNeed(player.stage) : (player.stage >= 21 ? 700 : st.xp);
    const pct = Math.min(100, Math.round((player.xp / needXp) * 100));
    document.getElementById("xpText").textContent = `EXP ${player.xp} / ${needXp} (${pct}%)`;
    document.getElementById("xpFill").style.width = pct + "%";
  }
  const _hpPct = Math.max(0, Math.min(100, (player.hp / maxHp) * 100));
  const _hpLbl = document.getElementById("hpLabel");
  const _hpFill = document.getElementById("hpFill");
  if (_hpLbl) _hpLbl.textContent = `HP ${Math.round(player.hp)} / ${maxHp}`;
  if (_hpFill) {
    _hpFill.style.width = _hpPct + "%";
    _hpFill.style.background = _hpPct > 60
      ? "linear-gradient(90deg,#10b981,#34d399)"
      : (_hpPct > 30 ? "linear-gradient(90deg,#f59e0b,#fbbf24)" : "linear-gradient(90deg,#ef4444,#f87171)");
  }
  const pb = document.getElementById("perkBadges");
  if (pb) {
    const totalOwned =
      AWAKEN_RECIPES.filter(r => awakened[r.id]).length +
      ALL_TRAITS.filter(t => activeTraits[t.id]).length +
      PERK_POOL.filter(p => (perks[p.id] || 0) > 0).length;
    pb.style.flexDirection = "row";
    const skillPts = PERK_POOL.reduce((a, p) => a + (perks[p.id] || 0), 0) + Object.values(awakened).filter(Boolean).length;
    const traitCnt = Object.values(activeTraits).filter(Boolean).length;
    const lbl = traitCnt > 0 ? `✨ 내 스킬 (${skillPts}강 · 특성${traitCnt})` : `✨ 내 스킬 (${skillPts}강)`;
    pb.innerHTML = `<button type="button" class="perk-badge" id="openMySkillsBtn" style="padding:4px 10px;font-size:11.5px;font-weight:800;background:rgba(15,23,42,0.72);border-color:rgba(125,211,252,0.55);color:#e0f2fe;">${lbl}</button>`;
    const mBtn = document.getElementById("openMySkillsBtn");
    if (mBtn) {
      mBtn.addEventListener("click", (ev) => {
        ev.stopPropagation();
        openMySkillsModal();
      });
    }
  }
  document.getElementById("eatCount").textContent = String(eatCount);
  const teEl = document.getElementById("totalEatCount");
  if (teEl && typeof totalEatCount !== "undefined") teEl.textContent = String(totalEatCount);
  const curLvNum = player.stage === 21 ? 22 + Math.min(4, Math.max(0, player.bhLv || 0)) : player.stage + 1;
  if (curLvNum > bestStage) {
    bestStage = curLvNum;
    localStorage.setItem("sg2_best_stage", String(bestStage));
  }
  if (eatCount > bestEat) {
    bestEat = eatCount;
    localStorage.setItem("sg2_best_eat", String(bestEat));
  }
  document.getElementById("bestStage").textContent = String(bestStage);
  updateShardDisplays();
}

function openPerkChoice() {
  pausedForPerk = true;
  const readyAwake = AWAKEN_RECIPES.filter(r =>
    !awakened[r.id] && r.req.every(id => (perks[id] || 0) >= 3)
  );
  const ownedActive = PERK_POOL.filter(p => p.cat === "active" && (perks[p.id] || 0) > 0).length;
  const ownedPassive = PERK_POOL.filter(p => p.cat === "passive" && (perks[p.id] || 0) > 0).length;
  const avail = PERK_POOL.filter(p => {
    const lv = perks[p.id] || 0;
    if (lv >= 3) return false;
    if (lv > 0) return true; // 이미 가진 스킬은 슬롯 차도 계속 강화 가능!
    return p.cat === "active" ? ownedActive < 4 : ownedPassive < 4;
  });

  const cards = [];
  if (readyAwake.length > 0) {
    cards.push({ kind: "awake", item: readyAwake[0] });
  }
  const weightedPick = (arr) => {
    const weights = arr.map(it => {
      const lv = perks[it.id] || 0;
      if (lv === 2) return 3.2; // 진화 직전 우선!
      if (lv === 1) return 2.3;
      const pairBonus = AWAKEN_RECIPES.some(r => r.req.includes(it.id) && r.req.some(rid => rid !== it.id && (perks[rid] || 0) >= 1));
      return pairBonus ? 2.5 : 1;
    });
    const total = weights.reduce((a, b) => a + b, 0);
    let rnd = Math.random() * total;
    for (let i = 0; i < arr.length; i++) {
      rnd -= weights[i];
      if (rnd <= 0) return i;
    }
    return arr.length - 1;
  };
  const shuffled = [];
  const _pool = [...avail];
  while (_pool.length > 0) {
    shuffled.push(_pool.splice(weightedPick(_pool), 1)[0]);
  }
  while (cards.length < 3 && shuffled.length > 0) {
    cards.push({ kind: "base", item: shuffled.shift() });
  }
  if (cards.length === 0) {
    player.hp = Math.min(maxHp, player.hp + 20);
    pausedForPerk = false;
    updateHud();
    return;
  }

  document.getElementById("perkTitle").textContent = readyAwake.length > 0
    ? `👑 각성 기회! · ${STAGES[player.stage].name}`
    : `✨ ${STAGES[player.stage].name} 진화!`;
  document.getElementById("perkSub").textContent = `Lv.${player.stage + 1 + (player.bhLv || 0)}/26 · ⚔️ 무기 ${ownedActive}/4 · 🛡️ 지원 ${ownedPassive}/4 · 3장 중 택 1`;
  const list = document.getElementById("perkList");
  list.innerHTML = cards.map(c => {
    if (c.kind === "awake") {
      const r = c.item;
      return `<button type="button" class="perk-card awake" data-kind="awake" data-id="${r.id}">
        <span class="perk-cat awaken">👑 각성</span>
        <div class="perk-ico">${r.ico}</div>
        <div>
          <div class="perk-title">${r.name}</div>
          <div class="perk-desc">${r.desc.replace(/\n/g, "<br/>")}</div>
        </div>
        <div class="perk-pick">👑 각성하기</div>
      </button>`;
    }
    const p = c.item;
    const lv = perks[p.id] || 0;
    const isEvo = lv === 2;
    const ico = isEvo ? p.evIco : p.ico;
    const title = isEvo ? p.evName : `${p.name} ${lv === 0 ? "Lv.1" : "Lv.2"}`;
    const desc = isEvo ? p.evDesc : p.desc;
    const pickTxt = isEvo ? "★ 진화하기" : "선택하기";
    const catBadge = p.cat === "active"
      ? `<span class="perk-cat active">⚔️ 무기</span>`
      : `<span class="perk-cat passive">🛡️ 지원</span>`;
    const recipe = AWAKEN_RECIPES.find(r => r.req.includes(p.id));
    let pairHtml = "";
    if (recipe) {
      const mateId = recipe.req.find(id => id !== p.id);
      const mate = PERK_POOL.find(x => x.id === mateId);
      const mateLv = perks[mateId] || 0;
      const owned = mateLv > 0;
      const statusTxt = mateLv >= 3 ? " ★완료" : (mateLv > 0 ? ` ✓Lv.${mateLv}` : "");
      pairHtml = `<div class="perk-pair ${owned ? "owned" : ""}">짝: ${mate ? mate.ico + " " + mate.name : mateId}${statusTxt}</div>`;
    }
    return `<button type="button" class="perk-card ${isEvo ? "evolve" : ""}" data-kind="base" data-id="${p.id}">
      ${catBadge}
      <div class="perk-ico">${ico}</div>
      <div>
        <div class="perk-title">${title}</div>
        <div class="perk-desc">${desc}</div>
      </div>
      ${pairHtml}
      <div class="perk-pick">${pickTxt}</div>
    </button>`;
  }).join("");

  list.querySelectorAll(".perk-card").forEach(btn => {
    btn.addEventListener("click", () => {
      const kind = btn.dataset.kind;
      const id = btn.dataset.id;
      if (kind === "awake") {
        awakened[id] = true;
        markAwakenUnlocked(id);
        if (id === "fortress") { maxHp += 40; player.hp = Math.min(maxHp, player.hp + 40); }
        playEvolve();
        flashEl.classList.add("on");
        setTimeout(() => flashEl.classList.remove("on"), 200);
        spawnBurst(player.x, player.y, 44, "#e879f9");
      } else {
        const nextLv = Math.min(3, (perks[id] || 0) + 1);
        perks[id] = nextLv;
        if (id === "shield") {
          if (nextLv >= 3) { maxHp += 1; player.hp = Math.min(maxHp, player.hp + 20); }
          else { maxHp += 1; if (Math.random() < 0.3) player.hp = Math.min(maxHp, player.hp + 20); }
        }
        if (nextLv >= 3) {
          playEvolve();
          flashEl.classList.add("on");
          setTimeout(() => flashEl.classList.remove("on"), 150);
        } else {
          tone(440, 880, 0.18, "triangle", 0.14);
        }
      }
      document.getElementById("perkModal").classList.remove("show");
      updateHud();
      if (traitQueue.length > 0) {
        const nextTier = traitQueue.shift();
        setTimeout(() => openTraitChoice(nextTier), 260);
      } else {
        setTimeout(() => { pausedForPerk = false; }, 500);
      }
    });
  });
  document.getElementById("perkModal").classList.add("show");
}

// 버튼들
document.getElementById("startBtn").addEventListener("click", startGame);
document.getElementById("retryBtn").addEventListener("click", () => {
  // Android 네이티브 AdMob: 3번째 '다시 도전'마다 전면 광고를 먼저 보여주고 시작
  // (웹/원스토어 H5는 기존처럼 즉시 startGame)
  if (adsNativeAds() && !noAds) {
    retryAdCount += 1;
    try { localStorage.setItem("sg2_retry_count", String(retryAdCount)); } catch (_) {}
    if (retryAdCount % 3 === 0 && !adBusy) {
      adBusy = true;
      window.GameAds.showInterstitial().then(() => { adBusy = false; startGame(); });
      return;
    }
  }
  startGame();
});
document.getElementById("winRestartBtn").addEventListener("click", startGame);
document.getElementById("keepBlackholeBtn").addEventListener("click", () => {
  document.getElementById("winModal").classList.remove("show");
  rearmRunShardSettlement(); // 클리어 모달에서 계속 탐험할 때 이후 획득 별조각도 다음 정산 때 받도록 재무장
  updateActiveSkillBtn(true);
  if (window._finalePerkPending) {
    window._finalePerkPending = false;
    window._bhPerkShown = true;
    openPerkChoice();
    return;
  }
  if (!window._bhPerkShown) {
    window._bhPerkShown = true;
    openPerkChoice();
  }
});
const sfxBtn = document.getElementById("sfxBtn");
sfxBtn.textContent = sfxOn ? "🔊" : "🔇";
sfxBtn.addEventListener("click", () => {
  sfxOn = !sfxOn;
  localStorage.setItem("sg2_sfx", sfxOn ? "on" : "off");
  sfxBtn.textContent = sfxOn ? "🔊" : "🔇";
});

step();

// 상점 · 광고 · 부활 시스템
let noAds = localStorage.getItem("sg2_noads") === "1";
let reviveTickets = Number(localStorage.getItem("sg2_revives") || 0);

// ── 광고(AdMob) — Android 네이티브에서만 실제 광고 호출, 웹/원스토어 H5는 기존 동작 유지 ──
let adBusy = false;
let retryAdCount = Number(localStorage.getItem("sg2_retry_count") || 0);
function adsNativeAds() { return !!(window.GameAds && window.GameAds.isNative()); }
function showAdToast(text) {
  const node = document.getElementById("lobbyToast");
  if (!node) return;
  node.textContent = text;
  node.style.display = "block";
  node.classList.add("show");
  clearTimeout(showAdToast._t);
  showAdToast._t = setTimeout(() => { node.style.display = "none"; node.classList.remove("show"); }, 2400);
}
function adFailToast() {
  showAdToast(appLang === "ko" ? "광고를 불러오지 못했어요. 잠시 후 다시 시도해 주세요." : "Couldn't load the ad. Please try again.");
}

function refreshShopUI() {
  const adBannerEl = document.getElementById("adBanner");
  if (adsNativeAds()) {
    // 네이티브 AdMob 배너가 하단 --ad-h(50px) 영역을 덮으므로 HTML 플레이스홀더 문구는 숨긴다
    adBannerEl.classList.add("native-ads-hidden");
    adBannerEl.classList.remove("hidden");
    document.body.classList.toggle("no-ads", noAds);
    window.GameAds.setBannerVisible(!noAds);
  } else {
    adBannerEl.classList.remove("native-ads-hidden");
    adBannerEl.classList.toggle("hidden", noAds);
    document.body.classList.toggle("no-ads", noAds);
  }
  document.getElementById("shopReviveCount").textContent = String(reviveTickets);
  document.getElementById("shopNoAdsStatus").textContent = noAds ? "적용됨 ✓" : "미적용";
  const buyNoAds = document.getElementById("buyNoAdsBtn");
  buyNoAds.textContent = noAds ? "보유 중" : "₩2,900";
  buyNoAds.disabled = noAds;
  const rtBtn = document.getElementById("reviveTicketBtn");
  if (reviveTickets > 0) {
    rtBtn.style.display = "block";
    rtBtn.textContent = `🎫 부활권 사용하여 부활 (${reviveTickets}장)`;
  } else {
    rtBtn.style.display = "none";
  }
}

document.getElementById("openShopBtn").addEventListener("click", () => {
  pausedForModal = true;
  refreshShopUI();
  document.getElementById("shopModal").classList.add("show");
});
document.getElementById("closeShopBtn").addEventListener("click", () => {
  document.getElementById("shopModal").classList.remove("show");
  pausedForModal = document.getElementById("codexModal").classList.contains("show");
});

function openAutoPauseOnBackground() {
  if (!playing) return;
  const anyOtherOpen = ["perkModal", "traitModal", "overModal", "winModal", "codexModal", "shopModal", "mySkillsModal", "settingsModal", "activeModal"]
    .some(mid => document.getElementById(mid)?.classList.contains("show"));
  if (anyOtherOpen) return;
  resetArmed = false;
  resetExitBtnUI();
  const eb = document.getElementById("optExitBtn");
  if (eb) eb.style.display = "block";
  pausedForModal = true;
  applyLangUI();
  syncOptBgmUI();
  document.getElementById("settingsModal")?.classList.add("show");
}
// 언어 전환 (KO / EN)
const langBtnEl = document.getElementById("langBtn");
// 클리어 모달 텍스트: "bh" = Lv.22 블랙홀 진화 / "finale" = Lv.26 만렙 우주 정복 진 엔딩
function applyWinModalText() {
  const isKo = appLang === "ko";
  const fin = winModalMode === "finale";
  const winH = document.querySelector("#winModal h2");
  if (winH) winH.textContent = fin
    ? (isKo ? "🌌 우주 정복 완료! — 진 엔딩" : "🌌 COSMOS CONQUERED — True Ending")
    : (isKo ? "🕳️ 블랙홀 진화 완료!" : "🕳️ Black Hole Reached!");
  const winP = document.querySelector("#winModal p");
  if (winP) winP.innerHTML = fin
    ? (isKo
      ? "마침내 <b>Lv.26 만렙</b>에 도달했어요!<br/>모든 천체를 삼킨 <b>블랙홀</b>이 우주의 정점에 섰어요.<br/>이제 <b>안드로메다 은하</b>마저 포식할 수 있어요."
      : "You reached <b>Lv.26 MAX</b>!<br/>Your <b>Black Hole</b> stands at the pinnacle of the cosmos.<br/>Even the <b>Andromeda Galaxy</b> is yours to devour.")
    : (isKo
      ? "드디어 빛조차 삼키는 <b>블랙홀</b>이 됐어요!<br/>이제 주변의 모든 별을 중력으로 빨아들여요."
      : "You evolved into a <b>Black Hole</b>!<br/>Devour every star in the cosmos.");
  const kb = document.getElementById("keepBlackholeBtn");
  if (kb) kb.textContent = fin
    ? (isKo ? "🌌 계속 탐험하기 (무한 모드)" : "🌌 Keep Exploring (Endless)")
    : (isKo ? "계속 삼키기" : "Keep Devouring");
  const wrb = document.getElementById("winRestartBtn");
  if (wrb) wrb.textContent = isKo ? "처음부터 다시" : "Play Again";
  const wel = document.getElementById("winEatLbl"); if (wel) wel.textContent = isKo ? "총 흡수" : "Absorbed";
  const wtl = document.getElementById("winTimeLbl"); if (wtl) wtl.textContent = isKo ? "플레이 시간" : "Play Time";
}
function renderActiveSkillModal() {
  const list = document.getElementById("activeList");
  if (!list) return;
  const isKo = appLang === "ko";
  updateShardDisplays();
  // ⚔️ 상단: 현재 장착 슬롯 2개 요약 (슬롯 1 · 슬롯 2)
  const summary = document.getElementById("activeSlotsSummary");
  if (summary) {
    summary.innerHTML = [0, 1].map(i => {
      const sid = activeEquippedSlots[i];
      const sdef = sid ? getActiveSkillDef(sid) : null;
      const slv = sid ? getActiveLevel(sid) : 0;
      return `<div class="active-slot-pill slot-${i === 0 ? "a" : "b"}${sdef ? "" : " empty"}">
        <div class="asl-top"><span class="asl-tag">${isKo ? `슬롯 ${i + 1}` : `Slot ${i + 1}`}</span>${sdef ? `<span class="asl-lv">Lv.${slv}</span>` : ""}</div>
        <div class="asl-main"><span class="asl-ico">${sdef ? sdef.ico : "＋"}</span><span class="asl-name">${sdef ? (isKo ? sdef.name : sdef.enName) : (isKo ? "비어 있음" : "Empty")}</span></div>
      </div>`;
    }).join("");
  }
  list.innerHTML = ACTIVE_SKILLS.map(sk => {
    const unlocked = activeUnlocked.has(sk.id);
    const lv = getActiveLevel(sk.id);
    const slotIdx = unlocked ? activeEquippedSlots.indexOf(sk.id) : -1;
    const equipped = slotIdx >= 0;
    const req = sk.chargeReq(lv);
    const name = isKo ? sk.name : sk.enName;
    const desc = isKo ? sk.desc : sk.enDesc;
    const lv5 = isKo ? sk.lv5Desc : sk.enLv5Desc;
    const lv10 = isKo ? sk.lv10Desc : sk.enLv10Desc;
    const badge5 = lv >= 5 ? `<span class="active-badge lv5">★ Lv.5</span>` : "";
    const badgeMax = lv >= 10 ? `<span class="active-badge max">MAX ★</span>` : "";
    const slotBadge = equipped
      ? `<span class="active-badge slot-${slotIdx === 0 ? "a" : "b"}">${isKo ? `슬롯 ${slotIdx + 1} 장착중` : `Slot ${slotIdx + 1} Equipped`}</span>`
      : "";
    const extraTxt = sk.id === "supernova"
      ? (isKo ? `단발 정화` : `Instant purge`)
      : (isKo ? `지속 ${sk.duration(lv).toFixed(2)}초` : `Duration ${sk.duration(lv).toFixed(2)}s`);
    const chargeTxt = isKo ? `쿨타임: ${req}초` : `Cooldown: ${req}s`;
    const status = unlocked
      ? `<div class="active-charge">⚡ ${chargeTxt} · ${extraTxt}</div>`
      : `<div class="active-charge">🔒 ${isKo ? "미해금" : "Locked"} · ${chargeTxt}</div>`;
    let actions = "";
    if (!unlocked) {
      const can = starShards >= sk.unlockCost;
      actions = `<div class="active-actions"><button type="button" class="act-btn unlock" data-active-action="unlock" data-active-id="${sk.id}" ${can ? "" : "disabled"}>${isKo ? `해금 (✦${sk.unlockCost})` : `Unlock (✦${sk.unlockCost})`}</button></div>`;
    } else {
      const slotBtns = [0, 1].map(i => {
        const on = slotIdx === i;
        const lbl = on ? (isKo ? `✓ 슬롯 ${i + 1}` : `✓ Slot ${i + 1}`) : (isKo ? `슬롯 ${i + 1}` : `Slot ${i + 1}`);
        return `<button type="button" class="act-btn equip slot-${i === 0 ? "a" : "b"}${on ? " equipped" : ""}" data-active-action="equip" data-active-slot="${i}" data-active-id="${sk.id}" ${on ? "disabled" : ""} aria-label="${isKo ? `${name} ${i + 1}번 슬롯에 장착` : `Equip ${sk.enName} to slot ${i + 1}`}">${lbl}</button>`;
      }).join("");
      let upBtn;
      if (lv >= 10) {
        upBtn = `<button type="button" class="act-btn max" disabled>MAX ★</button>`;
      } else {
        const nCost = ACTIVE_UPGRADE_COSTS[lv - 1];
        const canUp = starShards >= nCost;
        upBtn = `<button type="button" class="act-btn upgrade" data-active-action="upgrade" data-active-id="${sk.id}" ${canUp ? "" : "disabled"}>${isKo ? `강화 (✦${nCost})` : `Upgrade (✦${nCost})`}</button>`;
      }
      actions = `<div class="active-actions"><div class="active-slot-btns">${slotBtns}</div>${upBtn}</div>`;
    }
    return `<div class="active-card ${unlocked ? "unlocked" : "locked"} ${equipped ? "equipped slot-" + (slotIdx === 0 ? "a" : "b") : ""}">
      <div class="active-card-head">
        <div class="active-card-ico">${sk.ico}</div>
        <div class="active-card-info">
          <div class="active-card-name">${name} <span class="active-lv">Lv.${lv} / 10</span> ${badge5} ${badgeMax} ${slotBadge}</div>
          ${status}
        </div>
      </div>
      <div class="active-card-desc">${desc}</div>
      <div class="active-mile">
        <div class="active-mile-row ${lv >= 5 ? "on" : ""}">★ Lv.5 · ${lv5}</div>
        <div class="active-mile-row max ${lv >= 10 ? "on" : ""}">MAX ★ · ${lv10}</div>
      </div>
      ${actions}
    </div>`;
  }).join("");
}

// ⚔️ 인게임 액티브 버튼 2개(슬롯 1 · 슬롯 2) 갱신
function updateActiveSkillBtn(force = false) {
  const isKo = appLang === "ko";
  const shortEn = { meteor: "Meteor", singularity: "Singular", supernova: "Nova", collapse: "Collapse" };
  for (let s = 0; s < 2; s++) {
    const btn = document.getElementById(s === 0 ? "activeSkillBtn" : "activeSkillBtn2");
    if (!btn) continue;
    const id = activeEquippedSlots[s];
    const sk = id ? getActiveSkillDef(id) : null;
    const lv = id ? getActiveLevel(id) : 1;
    const req = id ? getActiveChargeReq(id, lv) : 1;
    const gauge = (activeGauges && typeof activeGauges[s] === "number") ? activeGauges[s] : 0;
    const isActive = !!(activeFx && activeFx.slot === s);
    const remain = isActive ? Math.max(0, activeFx.remaining || 0) : 0;
    const dur = isActive ? Math.max(0.01, activeFx.duration || 1) : 1;
    const pct = isActive
      ? Math.max(0, Math.min(100, (remain / dur) * 100))
      : Math.max(0, Math.min(100, (gauge / Math.max(1, req)) * 100));
    const isReady = gauge >= req - 0.05;
    const remainCool = Math.max(0, req - gauge);
    const sig = `${playing ? 1 : 0}|${id || ""}|${lv}|${req}|${isReady ? "R" : remainCool.toFixed(1)}|${isActive ? remain.toFixed(1) : ""}|${activeFx ? 1 : 0}|${appLang}`;
    if (!force && btn.dataset && btn.dataset.activeSig === sig) continue;
    if (btn.dataset) btn.dataset.activeSig = sig;
    btn.classList.toggle("show", !!playing && !!sk);
    btn.classList.toggle("ready", !!playing && !!sk && !isActive && !activeFx && isReady);
    btn.classList.toggle("active", isActive);
    if (btn.style.setProperty) btn.style.setProperty("--p", (isReady ? 100 : pct).toFixed(1) + "%");
    const ico = document.getElementById(s === 0 ? "activeBtnIco" : "activeBtnIco2");
    if (ico) ico.textContent = sk ? sk.ico : "＋";
    const cnt = document.getElementById(s === 0 ? "activeBtnCount" : "activeBtnCount2");
    if (cnt) {
      if (!sk) cnt.textContent = "";
      else if (isActive) cnt.textContent = `${remain.toFixed(1)}s`;
      else if (isReady) cnt.textContent = "READY";
      else cnt.textContent = `${Math.ceil(remainCool)}s`;
    }
    const nm = document.getElementById(s === 0 ? "activeBtnName" : "activeBtnName2");
    if (nm) {
      if (!sk) nm.textContent = isKo ? "비어 있음" : "Empty";
      else nm.textContent = isKo ? sk.name.replace(" 폭격", "").replace(" 대시", "").replace(" 흡입", "").replace(" 폭발", "").replace(" 붕괴", "") : shortEn[sk.id];
    }
    if (btn.setAttribute) btn.setAttribute("aria-label", sk ? (isKo ? `슬롯 ${s + 1} · ${sk.name} Lv.${lv}` : `Slot ${s + 1} · ${sk.enName} Lv.${lv}`) : (isKo ? `슬롯 ${s + 1} 비어 있음` : `Slot ${s + 1} empty`));
  }
}

function openActiveSkillModal() {
  pausedForModal = true;
  renderActiveSkillModal();
  document.getElementById("activeModal")?.classList.add("show");
}

// ⚡ 액티브 스킬 모달 · 로비 버튼 · 인게임 플로팅 버튼 이벤트
document.getElementById("activeList")?.addEventListener("click", (ev) => {
  const btn = ev.target && ev.target.closest ? ev.target.closest("[data-active-action]") : null;
  if (!btn || btn.disabled) return;
  const action = btn.dataset.activeAction;
  const id = btn.dataset.activeId;
  let ok = false;
  if (action === "unlock") {
    ok = unlockActiveSkill(id);
    if (ok) { tone(520, 1040, 0.22, "triangle", 0.14); haptic(22); }
  } else if (action === "upgrade") {
    ok = upgradeActiveSkill(id);
    if (ok) {
      const newLv = getActiveLevel(id);
      tone(440, 960, 0.2, "triangle", 0.14);
      haptic(newLv >= 10 ? [18, 20, 35] : 16);
      if (newLv === 10) playEvolve();
    }
  } else if (action === "equip") {
    const slotIdx = Number(btn.dataset.activeSlot || 0) === 1 ? 1 : 0;
    ok = equipActiveSkill(id, slotIdx);
    if (ok) { tone(660, 880, 0.12, "sine", 0.11); haptic(12); }
  }
  if (ok) {
    renderActiveSkillModal();
    updateShardDisplays();
    updateActiveSkillBtn(true);
  }
});
document.getElementById("lobbyActiveBtn")?.addEventListener("click", openActiveSkillModal);
document.getElementById("closeActiveBtn")?.addEventListener("click", () => {
  document.getElementById("activeModal")?.classList.remove("show");
  pausedForModal = document.getElementById("shopModal")?.classList.contains("show") || document.getElementById("codexModal")?.classList.contains("show");
});

const activeSkillBtnEl = document.getElementById("activeSkillBtn");
const activeSkillBtnEl2 = document.getElementById("activeSkillBtn2");
function bindActiveSkillBtn(btn, slotIndex) {
  if (!btn) return;
  let lastDown = 0;
  const down = (e) => {
    if (e) {
      if (e.stopPropagation) e.stopPropagation();
      if (e.cancelable !== false && e.preventDefault) e.preventDefault();
    }
    const now = Date.now();
    if (now - lastDown < 120) return;
    lastDown = now;
    triggerActiveSkill(slotIndex);
  };
  btn.addEventListener("pointerdown", down, { passive: false });
  btn.addEventListener("touchstart", down, { passive: false });
  btn.addEventListener("click", (e) => {
    if (e && e.stopPropagation) e.stopPropagation();
    if (!("PointerEvent" in window)) triggerActiveSkill(slotIndex);
  });
  btn.addEventListener("contextmenu", (e) => { if (e && e.preventDefault) e.preventDefault(); });
}
bindActiveSkillBtn(activeSkillBtnEl, 0);
bindActiveSkillBtn(activeSkillBtnEl2, 1);
// ⌨️ PC 테스트용: Space = 슬롯 1, Q = 슬롯 2
document.addEventListener("keydown", (e) => {
  if (!playing || !e || e.repeat) return;
  const code = e.code || "";
  if (code === "Space" || e.key === " " || e.key === "Spacebar") {
    if (e.preventDefault) e.preventDefault();
    triggerActiveSkill(0);
  } else if (code === "KeyQ" || e.key === "q" || e.key === "Q") {
    if (e.preventDefault) e.preventDefault();
    triggerActiveSkill(1);
  }
});

function applyLangUI() {
  const isKo = appLang === "ko";
  if (langBtnEl) langBtnEl.textContent = isKo ? "EN" : "한";
  document.getElementById("openShopBtn").textContent = isKo ? "🛒 상점" : "🛒 Shop";
  document.getElementById("openCodexBtn").textContent = isKo ? "📖 도감" : "📖 Codex";
  document.getElementById("codexTitle").textContent = isKo ? "📖 우주 도감" : "📖 Cosmic Codex";
  const set = (id, v) => { const el = document.getElementById(id); if (el) el.textContent = v; };
  const setH = (id, v) => { const el = document.getElementById(id); if (el) el.innerHTML = v; };
  set("lblBest", isKo ? "최고" : "Best");
  set("lblEat", isKo ? "흡수" : "Ate");
  set("lobbyTitle", isKo ? "행성 키우기" : "STAR GROW");
  setH("lobbyDesc", isKo
    ? "작은 소행성에서 시작해 <b>블랙홀</b>까지!<br/>30종 스킬 조합으로 우주를 삼켜 보세요."
    : "Start as an asteroid, grow into a <b>Black Hole</b>!<br/>Combine 30 skills and devour the cosmos.");
  set("startBtn", isKo ? "🚀 우주 출발하기" : "🚀 Launch");
  set("lobbyCodexBtn", isKo ? "📖 도감" : "📖 Codex");
  set("lobbyShopBtn", isKo ? "🛒 상점" : "🛒 Shop");
  set("lobbyTip", isKo ? "드래그 이동 · 작은 별 흡수 · 큰 별 회피" : "Drag to move · Absorb smaller · Dodge bigger");
  set("hudRunShardsUnit", isKo ? "별조각" : "Star Shards");
  set("lobbyShardsUnit", isKo ? "별조각" : "Star Shards");
  set("activeShardUnit", isKo ? "별조각" : "Star Shards");
  set("lobbyActiveBtn", isKo ? "⚡ 액티브" : "⚡ Active");
  set("activeModalTitle", isKo ? "⚡ 액티브 스킬" : "⚡ Active Skills");
  set("activeModalSub", isKo ? "별조각으로 해금·강화하고, 슬롯 2개에 장착해 게임 중 왼쪽 버튼으로 발동!" : "Unlock & upgrade with Star Shards, equip up to 2 slots, and fire from the buttons at bottom left in game!");
  set("closeActiveBtn", isKo ? "닫기" : "Close");
  set("optTitle", isKo ? "⚙️ 옵션" : "⚙️ Options");
  set("optLangLbl", isKo ? "🌐 언어" : "🌐 Language");
  set("optLangBtn", isKo ? "한국어" : "English");
  set("optBgmLbl", isKo ? "🎵 배경음악" : "🎵 Music");
  set("optSfxLbl", isKo ? "🔊 효과음" : "🔊 SFX");
  set("optVibLbl", isKo ? "📳 진동" : "📳 Vibration");
  set("optResetLbl", isKo ? "🗑️ 최고 기록" : "🗑️ Best Record");
  set("optResetBtn", isKo ? "초기화" : "Reset");
  set("closeOptBtn", isKo ? "닫기" : "Close");
  // 스플래시 / 도감 / 상점 / 클리어 / 게임오버 일괄 번역
  const sh = document.querySelector(".splash-hint"); if (sh) sh.textContent = isKo ? "터치하면 바로 시작" : "Tap to start";
  const st = document.querySelector(".splash-title"); if (st) st.textContent = isKo ? "행성 키우기" : "STAR GROW";
  const codexTabsMap = { bodies: ["천체 23", "Bodies 23"], skills: ["스킬 12", "Skills 12"], evolved: ["진화 12", "Evolved 12"], recipes: ["각성·특성", "Awaken"], top5: ["TOP 5", "TOP 5"] };
  document.querySelectorAll("[data-ctab]").forEach(btn => {
    const pair = codexTabsMap[btn.dataset.ctab];
    if (pair) btn.textContent = isKo ? pair[0] : pair[1];
  });
  set("closeCodexBtn", isKo ? "닫기" : "Close");
  set("closeShopBtn", isKo ? "닫기" : "Close");
  const shopH = document.querySelector("#shopModal h2"); if (shopH) shopH.textContent = isKo ? "🛒 상점" : "🛒 Shop";
  applyWinModalText();
  const ovH = document.querySelector("#overModal h2"); if (ovH) ovH.textContent = isKo ? "💥 충돌!" : "💥 Destroyed!";
  const ovP = document.querySelector("#overModal p"); if (ovP) ovP.innerHTML = isKo
    ? "너무 큰 천체와 부딪혀 흩어졌어요.<br/>나보다 작은 것부터 차근차근 흡수해 봐요!"
    : "Shattered by a massive celestial body.<br/>Absorb smaller bodies to grow stronger!";
  set("ovStageLbl", isKo ? "도달 단계" : "Stage");
  set("ovEatLbl", isKo ? "흡수 수" : "Absorbed");
  set("retryBtn", isKo ? "다시 도전" : "Try Again");
  set("reviveAdBtn", isKo ? "▶ 광고 보고 부활 (체력 100% · 무적 3초)" : "▶ Watch Ad to Revive (100% HP · 3s Inv)");
  const rtEl = document.getElementById("reviveTicketBtn");
  if (rtEl) rtEl.textContent = isKo ? `🎫 부활권 사용하여 부활 (${reviveTickets}장)` : `🎫 Use Revive Ticket (${reviveTickets})`;
  set("adReviveTicketBtn", isKo ? "광고 보기" : "Watch Ad");
  const closeMy = document.getElementById("closeMySkillsBtn"); if (closeMy) closeMy.textContent = isKo ? "계속하기" : "Resume";
  const myH = document.querySelector("#mySkillsModal h2"); if (myH) myH.textContent = isKo ? "✨ 보유 스킬" : "✨ My Skills";
  const tipEl = document.getElementById("tip"); if (tipEl) tipEl.innerHTML = isKo
    ? "드래그해서 나보다 <b>작거나 같은 크기</b>를 먹어 보세요!"
    : "Drag to absorb bodies <b>smaller or equal</b> to you!";
  document.querySelectorAll("#shopModal .shop-item-title").forEach(el => {
    const t = el.textContent;
    if (t.includes("광고 제거") || t.includes("Remove Ads")) el.textContent = isKo ? "🚫 광고 제거" : "🚫 Remove Ads";
    if (t.includes("부활권") || t.includes("Revive Ticket")) el.textContent = isKo ? "▶ 무료 부활권 +1장" : "▶ Free Revive Ticket +1";
  });
  document.querySelectorAll("#shopModal .shop-item-sub").forEach(el => {
    const t = el.textContent;
    if (t.includes("배너") || t.includes("banner")) el.textContent = isKo ? "하단 배너 및 전면 광고 영구 제거" : "Remove banner & interstitial ads forever";
    if (t.includes("보상형") || t.includes("rewarded")) el.textContent = isKo ? "보상형 광고 시청 후 즉시 지급" : "Watch a rewarded ad to claim instantly";
  });
  showResultShards("win", lastWinShardReward);
  showResultShards("over", lastOverShardReward);
  updateShardDisplays();
  renderActiveSkillModal();
  updateActiveSkillBtn(true);
  if (typeof MetaUI !== "undefined") MetaUI.applyLang();
  if (typeof BOSS !== "undefined") BOSS.applyLang();
}
function syncOptBgmUI() {
  const b = document.getElementById("optBgmBtn");
  if (b) { b.textContent = bgmOn ? "ON" : "OFF"; b.classList.toggle("off", !bgmOn); }
  const s = document.getElementById("optSfxBtn");
  if (s) { s.textContent = sfxOn ? "ON" : "OFF"; s.classList.toggle("off", !sfxOn); }
  const v = document.getElementById("optVibBtn");
  if (v) { v.textContent = vibOn ? "ON" : "OFF"; v.classList.toggle("off", !vibOn); }
}
let resetArmed = false;
let exitArmed = false;
let exitArmTimer = null;
function resetExitBtnUI() {
  exitArmed = false;
  if (exitArmTimer) { clearTimeout(exitArmTimer); exitArmTimer = null; }
  const eb = document.getElementById("optExitBtn");
  if (!eb) return;
  eb.textContent = appLang === "ko" ? "🏠 로비로 나가기" : "🏠 Exit to Lobby";
  eb.style.background = "";
}
function returnToLobby() {
  if (playing) settleRunShards();
  if (typeof META !== "undefined") META.onExitToLobby();
  playing = false;
  activeFx = null;
  resetActiveGauges();
  if (typeof BOSS !== "undefined") BOSS.onExitToLobby();
  pausedForModal = false;
  pausedForPerk = false;
  winShown = false;
  finaleShown = false;
  winModalMode = "bh";
  window._finalePerkPending = false;
  traitQueue = [];
  ["settingsModal", "perkModal", "traitModal", "overModal", "winModal", "mySkillsModal", "codexModal", "shopModal", "activeModal", "rewardsModal", "skinsModal"].forEach(mid => {
    document.getElementById(mid)?.classList.remove("show");
  });
  document.getElementById("startBestStage").textContent = `${bestStage} / 26`;
  document.getElementById("startBestEat").textContent = String(bestEat);
  updateShardDisplays();
  updateActiveSkillBtn(true);
  document.getElementById("startModal")?.classList.add("show");
  resetExitBtnUI();
  switchBgm("lobby");
}
document.getElementById("lobbyOptBtn")?.addEventListener("click", () => {
  resetArmed = false;
  resetExitBtnUI();
  const eb = document.getElementById("optExitBtn");
  if (eb) eb.style.display = "none";
  pausedForModal = true;
  applyLangUI();
  syncOptBgmUI();
  document.getElementById("settingsModal").classList.add("show");
});
document.getElementById("inGameOptBtn")?.addEventListener("click", () => {
  resetArmed = false;
  resetExitBtnUI();
  const eb = document.getElementById("optExitBtn");
  if (eb) eb.style.display = playing ? "block" : "none";
  pausedForModal = true;
  applyLangUI();
  syncOptBgmUI();
  document.getElementById("settingsModal").classList.add("show");
});
document.getElementById("optExitBtn")?.addEventListener("click", () => {
  const eb = document.getElementById("optExitBtn");
  if (!exitArmed) {
    exitArmed = true;
    if (eb) {
      eb.textContent = appLang === "ko" ? "한 번 더 누르면 로비로 이동" : "Tap again to exit";
      eb.style.background = "rgba(239,68,68,0.22)";
    }
    exitArmTimer = setTimeout(() => resetExitBtnUI(), 3000);
    return;
  }
  returnToLobby();
});
document.getElementById("closeOptBtn")?.addEventListener("click", () => {
  resetExitBtnUI();
  document.getElementById("settingsModal").classList.remove("show");
  pausedForModal = false;
});
document.getElementById("optLangBtn")?.addEventListener("click", () => {
  appLang = appLang === "ko" ? "en" : "ko";
  localStorage.setItem("sg2_lang", appLang);
  applyLangUI();
});
document.getElementById("optBgmBtn")?.addEventListener("click", () => {
  bgmOn = !bgmOn;
  localStorage.setItem("sg2_bgm", bgmOn ? "on" : "off");
  syncBgm(); // HUD 음악 버튼 아이콘도 syncBgm에서 🎵/🔕 로 통일
  syncOptBgmUI();
});
document.getElementById("optSfxBtn")?.addEventListener("click", () => {
  sfxOn = !sfxOn;
  localStorage.setItem("sg2_sfx", sfxOn ? "on" : "off");
  if (sfxBtn) sfxBtn.textContent = sfxOn ? "🔊" : "🔇";
  if (sfxOn) tone(520, 740, 0.09, "sine", 0.09);
  syncOptBgmUI();
});
document.getElementById("optVibBtn")?.addEventListener("click", () => {
  vibOn = !vibOn;
  localStorage.setItem("sg2_vib", vibOn ? "on" : "off");
  if (vibOn) haptic(25);
  syncOptBgmUI();
});
document.getElementById("optResetBtn")?.addEventListener("click", () => {
  const btn = document.getElementById("optResetBtn");
  if (!resetArmed) {
    resetArmed = true;
    btn.textContent = appLang === "ko" ? "한번 더!" : "Confirm?";
    setTimeout(() => { resetArmed = false; applyLangUI(); }, 2500);
    return;
  }
  resetArmed = false;
  localStorage.removeItem("sg2_best_stage");
  localStorage.removeItem("sg2_best_eat");
  localStorage.removeItem("sg2_top5");
  top5 = [];
  bestStage = 0; bestEat = 0;
  document.getElementById("startBestStage").textContent = "1 / 26";
  document.getElementById("startBestEat").textContent = "0";
  btn.textContent = appLang === "ko" ? "완료!" : "Done!";
  setTimeout(() => applyLangUI(), 1200);
});
if (langBtnEl) {
  langBtnEl.addEventListener("click", () => {
    appLang = appLang === "ko" ? "en" : "ko";
    localStorage.setItem("sg2_lang", appLang);
    applyLangUI();
  });
}
applyLangUI();

// 도감 / 각성 조합표 / TOP 5 모달
let currentCodexTab = "bodies";
function renderCodex(tab) {
  currentCodexTab = tab || currentCodexTab;
  document.querySelectorAll(".tab-btn").forEach(b => b.classList.toggle("active", b.dataset.ctab === currentCodexTab));
  const box = document.getElementById("codexBody");
  if (currentCodexTab === "bodies") {
    box.innerHTML = `<div class="codex-grid">` + STAGES.map((st, idx) => {
      const unlocked = idx === 22 ? (bestStage >= 22 || galaxySlain) : (idx + 1) <= bestStage;
      const isKoC = appLang === "ko";
      const giantOrb = (idx === 16 || idx === 17 || idx === 18)
        ? (idx === 16
          ? `<div style="width:44px;height:44px;border-radius:50%;margin:0 auto 5px;background:radial-gradient(circle,#fff 8%,#38bdf8 55%,#0284c7 100%);box-shadow:0 0 18px rgba(56,189,248,0.95);"></div>`
          : idx === 17
            ? `<div style="width:44px;height:44px;border-radius:50%;margin:0 auto 5px;background:radial-gradient(circle,#fff 8%,#facc15 55%,#ca8a04 100%);box-shadow:0 0 18px rgba(250,204,21,0.95);"></div>`
            : `<div style="width:44px;height:44px;border-radius:50%;margin:0 auto 5px;background:radial-gradient(circle,#fff 8%,#f87171 55%,#dc2626 100%);box-shadow:0 0 18px rgba(248,113,113,0.95);"></div>`)
        : "";
      const thumb = idx === 22
        ? `<img src="planets/s22.png" alt="${st.name}" style="width:52px;height:52px;object-fit:contain;display:block;margin:-4px auto 2px;${unlocked ? "" : "filter:brightness(0.18) contrast(1.2);"}">`
        : idx === 21
        ? `<div style="width:44px;height:44px;border-radius:50%;background:#02040a;margin:0 auto 5px;box-shadow:0 0 10px rgba(0,0,0,0.9);"></div>`
        : (giantOrb && unlocked
          ? giantOrb
          : `<img src="planets/s${idx}.png" alt="${st.name}" style="width:44px;height:44px;${idx === 10 ? "object-fit:contain;" : "border-radius:50%;object-fit:cover;"}display:block;margin:0 auto 5px;${unlocked ? "" : "filter:brightness(0.18) contrast(1.2);"}">`);
      return `<div class="codex-card ${unlocked ? "unlocked" : ""}" style="text-align:center;">
        ${thumb}
        <div style="font-weight:800;color:${unlocked ? "#f8fafc" : "#64748b"};">${idx + 1}. ${unlocked ? st.name : "???"}</div>
        <div style="font-size:10px;color:#94a3b8;margin-top:2px;">${idx === 21
          ? (isKoC ? "MAX · 블랙홀" : "MAX · Black Hole")
          : (idx === 22
            ? (isKoC ? (galaxySlain ? "포식 완료 · Lv.26" : "최종 위험요소 · Lv.22+") : (galaxySlain ? "Devoured · Lv.26" : "Final Threat · Lv.22+"))
            : `필요 EXP ${st.xp}`)}</div>
      </div>`;
    }).join("") + `</div>`;
  } else if (currentCodexTab === "skills") {
    const renderGroup = (cat, title, color) => {
      const list = PERK_POOL.filter(p => p.cat === cat);
      return `<div style="font-size:12px;font-weight:800;color:${color};margin:8px 0 6px;">${title}</div>` +
        list.map(p => {
          const lv = perks[p.id] || 0;
          const badge = lv >= 3 ? `<span style="color:#c084fc;font-size:10px;">★진화</span>` : (lv > 0 ? `<span style="color:#4ade80;font-size:10px;">Lv.${lv}</span>` : "");
          return `<div class="codex-card ${lv > 0 ? "unlocked" : ""}">
            <div style="font-weight:800;color:#f8fafc;">${p.ico} ${p.name} ${badge}</div>
            <div style="font-size:10.5px;color:#cbd5e1;margin-top:2px;">${p.desc}</div>
            <div style="font-size:10px;color:#d8b4fe;margin-top:2px;">→ ${p.evIco} ${p.evName}: ${p.evDesc}</div>
          </div>`;
        }).join("");
    };
    box.innerHTML = renderGroup("active", "⚔️ 무기 스킬 6종 (슬롯 최대 4)", "#fda4af") +
      renderGroup("passive", "🛡️ 지원 스킬 6종 (슬롯 최대 4)", "#7dd3fc");
  } else if (currentCodexTab === "evolved") {
    box.innerHTML = `<div style="font-size:12px;font-weight:800;color:#c084fc;margin:6px 0 8px;">★ 진화 스킬 12종 (2중첩 후 Lv.3 달성)</div>` +
      PERK_POOL.map(p => {
        const done = (perks[p.id] || 0) >= 3;
        return `<div class="codex-card ${done ? "unlocked" : ""}" style="border-color:rgba(192,132,252,0.45);background:rgba(88,28,135,0.2);">
          <div style="font-weight:800;color:#d8b4fe;">${p.evIco} ${p.evName} ${done ? `<span style="color:#4ade80;font-size:10px;">달성!</span>` : ""}</div>
          <div style="font-size:10px;color:#94a3b8;margin-top:2px;">기반: ${p.ico} ${p.name} (${p.cat === "active" ? "무기" : "지원"})</div>
          <div style="font-size:10.5px;color:#e2e8f0;margin-top:2px;">${p.evDesc}</div>
        </div>`;
      }).join("");
  } else if (currentCodexTab === "recipes") {
    const isKo = appLang === "ko";
    box.innerHTML = AWAKEN_RECIPES.map(r => {
      const unlocked = unlockedAwake.has(r.id) || !!awakened[r.id];
      if (!unlocked) {
        return `<div class="codex-card" style="border-color:rgba(100,116,139,0.4);background:rgba(15,23,42,0.65);opacity:0.82;">
          <div style="font-weight:800;color:#64748b;">👑 ???</div>
          <div style="font-size:10.5px;color:#64748b;margin-top:2px;">${isKo ? "조합: ??? + ???" : "Combo: ??? + ???"}</div>
          <div style="font-size:10.5px;color:#475569;margin-top:2px;">${isKo ? "게임 중 각성하면 해금돼요." : "Unlock by awakening in game."}</div>
        </div>`;
      }
      const p1 = PERK_POOL.find(p => p.id === r.req[0]);
      const p2 = PERK_POOL.find(p => p.id === r.req[1]);
      return `<div class="codex-card awake-card">
        <div style="font-weight:800;color:#fde047;">${r.name}</div>
        <div style="font-size:10.5px;color:#e9d5ff;margin-top:2px;">${isKo ? "조합" : "Combo"}: ${p1.evIco} ${p1.evName} + ${p2.evIco} ${p2.evName}</div>
        <div style="font-size:10.5px;color:#94a3b8;margin-top:2px;white-space:pre-line;">${r.desc}</div>
      </div>`;
    }).join("") +
    `<div style="font-size:12px;font-weight:800;color:#7dd3fc;margin:12px 0 6px;">🧬 마일스톤 특성 9종 (5 · 10 · 15단계)</div>` +
    Object.entries(TRAIT_TIERS).map(([lv, tier]) =>
      `<div style="font-size:10.5px;color:#bae6fd;margin:6px 0 4px;font-weight:700;">${lv}단계 · ${tier.title}</div>` +
      tier.options.map(o => `<div class="codex-card ${activeTraits[o.id] ? "unlocked" : ""}">
        <div style="font-weight:800;color:#f8fafc;">${o.ico} ${o.name} ${activeTraits[o.id] ? "<span style='color:#4ade80;font-size:10px;'>적용 중</span>" : ""}</div>
        <div style="font-size:10.5px;color:#86efac;margin-top:2px;">+ ${o.pos}</div>
        ${o.neg ? `<div style="font-size:10.5px;color:#fca5a5;">- ${o.neg}</div>` : ""}
      </div>`).join("")
    ).join("");
  } else {
    if (!top5.length) {
      box.innerHTML = `<div class="codex-card" style="text-align:center;color:#94a3b8;">아직 기록이 없어요. 첫 도전을 시작해 보세요!</div>`;
    } else {
      box.innerHTML = top5.map((t, i) => `<div class="codex-card unlocked" style="display:flex;justify-content:space-between;align-items:center;">
        <div><b style="color:#fde047;">#${i + 1}</b> ${t.stage}단계 · ${t.name}</div>
        <div style="font-size:10.5px;color:#bae6fd;">흡수 ${t.eats}</div>
      </div>`).join("");
    }
  }
}
function openMySkillsModal() {
  pausedForModal = true;
  const body = document.getElementById("mySkillsBody");
  const secs = [];
  const awks = AWAKEN_RECIPES.filter(r => awakened[r.id]);
  if (awks.length) {
    secs.push(`<div style="font-size:11.5px;font-weight:800;color:#fde047;margin:4px 0;">👑 각성 (${awks.length})</div>` +
      awks.map(r => `<div class="codex-card awake-card">
        <div style="font-weight:800;color:#fde047;">${r.name}</div>
        <div style="font-size:10.5px;color:#cbd5e1;margin-top:2px;white-space:pre-line;">${r.desc}</div>
      </div>`).join(""));
  }
  const trs = ALL_TRAITS.filter(t => activeTraits[t.id]);
  if (trs.length) {
    secs.push(`<div style="font-size:11.5px;font-weight:800;color:#7dd3fc;margin:8px 0 4px;">🧬 특성 (${trs.length})</div>` +
      trs.map(t => `<div class="codex-card unlocked">
        <div style="font-weight:800;color:#f8fafc;">${t.ico} ${t.name}</div>
        <div style="font-size:10.5px;color:#86efac;margin-top:2px;">+ ${t.pos}</div>
        ${t.neg ? `<div style="font-size:10.5px;color:#fca5a5;">- ${t.neg}</div>` : ""}
      </div>`).join(""));
  }
  const renderOwn = (cat, label, color) => {
    const list = PERK_POOL.filter(p => p.cat === cat && (perks[p.id] || 0) > 0);
    if (!list.length) return;
    secs.push(`<div style="font-size:11.5px;font-weight:800;color:${color};margin:8px 0 4px;">${label} (${list.length}/4)</div>` +
      list.map(p => {
        const lv = perks[p.id];
        const isEvo = lv >= 3;
        const rec = AWAKEN_RECIPES.find(r => r.req.includes(p.id));
        let mateTxt = "";
        if (rec) {
          const mid = rec.req.find(x => x !== p.id);
          const mate = PERK_POOL.find(x => x.id === mid);
          const mlv = perks[mid] || 0;
          mateTxt = `<div style="font-size:10px;color:#e879f9;margin-top:2px;">짝꿍: ${mate ? mate.ico + " " + mate.name : mid} (${mlv >= 3 ? "★완료" : "Lv." + mlv}) → ${rec.name}</div>`;
        }
        return `<div class="codex-card unlocked">
          <div style="font-weight:800;color:${isEvo ? "#fde68a" : "#f8fafc"};">${isEvo ? p.evIco + " " + p.evName + " ★진화" : p.ico + " " + p.name + " Lv." + lv}</div>
          <div style="font-size:10.5px;color:#cbd5e1;margin-top:2px;">${isEvo ? p.evDesc : p.desc}</div>
          ${mateTxt}
        </div>`;
      }).join(""));
  };
  renderOwn("active", "⚔️ 무기", "#fda4af");
  renderOwn("passive", "🛡️ 지원", "#7dd3fc");
  body.innerHTML = secs.length
    ? secs.join("")
    : `<div class="codex-card" style="text-align:center;color:#94a3b8;">아직 얻은 스킬이 없어요!</div>`;
  document.getElementById("mySkillsModal").classList.add("show");
}
document.getElementById("closeMySkillsBtn").addEventListener("click", () => {
  document.getElementById("mySkillsModal").classList.remove("show");
  pausedForModal = document.getElementById("shopModal").classList.contains("show") || document.getElementById("codexModal").classList.contains("show");
});
document.getElementById("openCodexBtn").addEventListener("click", () => {
  pausedForModal = true;
  renderCodex("bodies");
  document.getElementById("codexModal").classList.add("show");
});
document.getElementById("closeCodexBtn").addEventListener("click", () => {
  document.getElementById("codexModal").classList.remove("show");
  pausedForModal = document.getElementById("shopModal").classList.contains("show");
});
document.querySelectorAll(".tab-btn").forEach(btn => {
  btn.addEventListener("click", () => renderCodex(btn.dataset.ctab));
});

document.getElementById("buyNoAdsBtn").addEventListener("click", () => {
  noAds = true;
  localStorage.setItem("sg2_noads", "1");
  tone(520, 880, 0.16, "triangle", 0.14);
  refreshShopUI();
});
document.getElementById("buyReviveBtn").addEventListener("click", () => {
  reviveTickets += 3;
  localStorage.setItem("sg2_revives", String(reviveTickets));
  tone(520, 880, 0.16, "triangle", 0.14);
  refreshShopUI();
});
function grantReviveTicket() {
  reviveTickets += 1;
  localStorage.setItem("sg2_revives", String(reviveTickets));
  tone(440, 740, 0.15, "sine", 0.12);
  refreshShopUI();
}
document.getElementById("adReviveTicketBtn").addEventListener("click", async () => {
  // 웹/원스토어 H5: 기존처럼 즉시 지급 (폴백)
  if (!adsNativeAds()) { grantReviveTicket(); return; }
  if (adBusy) return;
  adBusy = true;
  const ok = await window.GameAds.showRewarded();
  adBusy = false;
  if (ok) grantReviveTicket();
  else adFailToast();
});

function doRevive() {
  player.hp = maxHp; // 부활 시 체력 100% 풀회복!
  player.inv = 180;
  rearmRunShardSettlement();
  activeFx = null;
  for (const en of entities) {
    if (en.stage > player.stage) {
      const d = Math.hypot(en.x - player.x, en.y - player.y);
      if (d < 220) {
        const a = Math.atan2(en.y - player.y, en.x - player.x);
        en.x = player.x + Math.cos(a) * 260;
        en.y = player.y + Math.sin(a) * 260;
      }
    }
  }
  document.getElementById("overModal").classList.remove("show");
  playing = true;
  if (typeof META !== "undefined") META.onRevive();
  if (typeof BOSS !== "undefined") BOSS.onRevive();
  flashEl.classList.add("on");
  setTimeout(() => flashEl.classList.remove("on"), 180);
  playEvolve();
  updateHud();
  updateActiveSkillBtn(true);
}

document.getElementById("reviveAdBtn").addEventListener("click", async () => {
  // 웹/원스토어 H5: 기존처럼 즉시 부활 (폴백)
  if (!adsNativeAds()) { doRevive(); return; }
  if (adBusy) return;
  adBusy = true;
  const btn = document.getElementById("reviveAdBtn");
  const prevLabel = btn.textContent;
  btn.disabled = true;
  btn.textContent = appLang === "ko" ? "광고 불러오는 중…" : "Loading ad…";
  const ok = await window.GameAds.showRewarded();
  btn.disabled = false;
  btn.textContent = prevLabel;
  adBusy = false;
  if (ok) doRevive();
  else adFailToast();
});
document.getElementById("reviveTicketBtn").addEventListener("click", () => {
  if (reviveTickets <= 0) return;
  reviveTickets -= 1;
  localStorage.setItem("sg2_revives", String(reviveTickets));
  refreshShopUI();
  doRevive();
});

refreshShopUI();

// Android 네이티브: 스플래시가 걷힌 뒤 AdMob 초기화 + 배너 표시 (웹/원스토어 H5는 아무 것도 하지 않음)
if (adsNativeAds()) {
  setTimeout(() => {
    window.GameAds.init().then(() => refreshShopUI());
  }, 1900);
}

// 로비 한글 도감/상점 버튼 → 실제 openCodexBtn / openShopBtn 연결
document.getElementById("lobbyCodexBtn")?.addEventListener("click", () => {
  document.getElementById("openCodexBtn")?.click();
});
document.getElementById("lobbyShopBtn")?.addEventListener("click", () => {
  document.getElementById("openShopBtn")?.click();
});

// 스플래시 화면: 1.75초 후 자동 페이드아웃 + 터치 즉시 스킵
(function() {
  const sp = document.getElementById("splashScreen");
  if (!sp) return;
  let closed = false;
  const closeSplash = () => {
    if (closed) return;
    closed = true;
    sp.classList.add("hide");
    setTimeout(() => { try { sp.remove(); } catch(_) {} }, 500);
  };
  sp.addEventListener("pointerdown", closeSplash, { once: true });
  setTimeout(closeSplash, 1750);
})();
