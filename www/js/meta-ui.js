// 행성 키우기 · 3단계 메타 UI — 로비 보상/스킨 모달 · 탭 · 빨간 점 배지 · 칭호 · 오늘의 모드 토글 · KO/EN
const MetaUI = (function () {
  let rewardsTab = "attendance"; // attendance | missions | achievements
  let skinsTab = "aura";         // aura | trail
  const tabDotCache = {};

  function isKo() {
    try { return (typeof appLang !== "undefined" ? appLang : "ko") === "ko"; } catch (e) { return true; }
  }
  function el(id) { return document.getElementById(id); }
  function clickSfx() { try { if (typeof tone === "function") tone(560, 880, 0.1, "triangle", 0.1); } catch (e) {} }
  function okSfx() { try { if (typeof tone === "function") { tone(520, 880, 0.16, "triangle", 0.13); tone(880, 1320, 0.14, "sine", 0.08); } } catch (e) {} }
  function denySfx() { try { if (typeof tone === "function") tone(220, 150, 0.14, "square", 0.07); } catch (e) {} }

  // ---------- 동적 상태 반영 ----------
  function updateBalances() {
    let n = 0;
    try { n = Math.max(0, Math.floor(starShards || 0)); } catch (e) {}
    const rb = el("rewardsBalance"); if (rb) rb.textContent = String(n);
    const sb = el("skinsBalance"); if (sb) sb.textContent = String(n);
  }

  function updateTitlePill() {
    const ko = isKo();
    const pill = el("lobbyTitlePill");
    if (!pill) return;
    const t = META.getEquippedTitle();
    if (!t) { pill.style.display = "none"; pill.innerHTML = ""; return; }
    pill.style.display = "inline-flex";
    pill.innerHTML = `<span class="title-pill-ico">🏅</span><span class="title-pill-name">${ko ? t.title : t.enTitle}</span>`;
  }

  function updateBadges() {
    const dot = el("lobbyRewardsDot");
    if (dot) dot.style.display = META.hasAnyReward() ? "block" : "none";
    updateTabDots();
  }

  function updateTabDots() {
    const ko = isKo();
    const set = (id, label, dot) => {
      const node = el(id);
      if (!node) return;
      const html = label + (dot ? `<span class="dot-badge"></span>` : "");
      if (tabDotCache[id] === html) return;
      tabDotCache[id] = html;
      node.innerHTML = html;
    };
    set("rtAttendance", ko ? "출석" : "Attendance", META.hasAttendanceClaim());
    set("rtMissions", ko ? "미션" : "Missions", META.hasMissionClaim());
    set("rtAchievements", ko ? "업적" : "Achievements", META.hasAchClaim());
  }

  function updateModeUI() {
    const ko = isKo();
    const tm = META.getTodayMode();
    const on = META.isLobbyModeOn();
    const g = el("modeGeneralBtn");
    const t = el("modeTodayBtn");
    if (g) { g.textContent = ko ? "일반" : "Standard"; g.classList.toggle("active", !on); }
    if (t) {
      t.textContent = ko ? `${tm.icon} 오늘의 모드 · ✦×${tm.shardMul}` : `${tm.icon} Today's Mode · ✦×${tm.shardMul}`;
      t.classList.toggle("active", on);
    }
    const desc = el("lobbyModeDesc");
    if (desc) desc.textContent = on
      ? (ko ? `${tm.icon} ${tm.name} — ${tm.desc}` : `${tm.icon} ${tm.enName} — ${tm.enDesc}`)
      : (ko ? "오늘의 모드를 켜면 특수 규칙 + 별조각 배수가 적용돼요." : "Turn on Today's Mode for a special rule + Star Shard multiplier.");
    const badge = el("hudModeBadge");
    if (badge) {
      const rm = META.getRunMode();
      if (rm) {
        badge.style.display = "inline-flex";
        badge.textContent = ko ? `${rm.icon} ${rm.name} · ✦×${rm.shardMul}` : `${rm.icon} ${rm.enName} · ✦×${rm.shardMul}`;
      } else {
        badge.style.display = "none";
        badge.textContent = "";
      }
    }
  }

  // ---------- 정적 라벨 (KO/EN) ----------
  function renderStaticLabels() {
    const ko = isKo();
    const set = (id, v) => { const n = el(id); if (n) n.textContent = v; };
    set("lobbyRewardsLbl", ko ? "🎁 보상" : "🎁 Rewards");
    set("lobbySkinsBtn", ko ? "🎨 스킨" : "🎨 Skins");
    set("rewardsTitle", ko ? "🎁 보상" : "🎁 Rewards");
    set("skinsTitle", ko ? "🎨 스킨" : "🎨 Skins");
    set("rewardsUnit", ko ? "별조각" : "Star Shards");
    set("skinsUnit", ko ? "별조각" : "Star Shards");
    set("closeRewardsBtn", ko ? "닫기" : "Close");
    set("closeSkinsBtn", ko ? "닫기" : "Close");
    set("stAura", ko ? "오라" : "Aura");
    set("stTrail", ko ? "트레일" : "Trail");
  }

  // ---------- 🎁 보상 모달 ----------
  function renderAttendanceTab() {
    const ko = isKo();
    const st = META.getAttendanceState();
    const cards = META.ATTENDANCE_REWARDS.map(rw => {
      const claimed = rw.day <= st.cycleDay;
      const current = st.canClaim && rw.day === st.nextDay;
      const parts = [];
      if (rw.shards) parts.push("✦" + rw.shards);
      if (rw.revive) parts.push(ko ? "부활권 +" + rw.revive : "Revive +" + rw.revive);
      return `<div class="att-card ${claimed ? "claimed" : ""} ${current ? "current" : ""}">
        <div class="att-day">DAY ${rw.day}</div>
        <div class="att-ico">${rw.icon}</div>
        <div class="att-reward">${parts.join(" + ")}</div>
        ${claimed ? `<div class="att-check">✓</div>` : ""}
      </div>`;
    }).join("");
    let btnLabel, disabled;
    if (st.canClaim) {
      btnLabel = ko ? `DAY ${st.nextDay} 보상 받기` : `Claim DAY ${st.nextDay} Reward`;
      disabled = false;
    } else if (st.day >= 7) {
      btnLabel = ko ? "7일 완료! 내일 새 순환 시작" : "7-Day Complete! New cycle tomorrow";
      disabled = true;
    } else {
      btnLabel = ko ? "오늘 보상 수령 완료 · 내일 다시!" : "Claimed today · Back tomorrow!";
      disabled = true;
    }
    el("rewardsBody").innerHTML =
      `<div class="att-grid">${cards}</div>` +
      `<button type="button" class="meta-claim-btn" data-mact="claim_attendance" ${disabled ? "disabled" : ""}>${btnLabel}</button>` +
      `<p class="meta-note">${ko ? "기기 날짜 기준 하루 1회 · 7일 완료 후 다음 날 1일차부터 다시 시작" : "Once per local day · After day 7, the cycle restarts at day 1"}</p>`;
  }

  function renderMissionsTab() {
    const ko = isKo();
    const list = META.getDailyMissions();
    const cards = list.map(m => {
      const pct = Math.min(100, Math.round((m.progress / Math.max(1, m.target)) * 100));
      const name = ko ? m.name : m.enName;
      let action = "";
      if (m.claimed) {
        action = `<div class="mission-actions"><button type="button" class="meta-act-btn" disabled>✓ ${ko ? "수령 완료" : "Claimed"}</button></div>`;
      } else if (m.done) {
        action = `<div class="mission-actions"><button type="button" class="meta-act-btn claim" data-mact="claim_mission" data-id="${m.id}">✦ ${m.reward} ${ko ? "수령" : "Claim"}</button></div>`;
      }
      return `<div class="mission-card ${m.claimed ? "claimed" : (m.done ? "done" : "")}">
        <div class="mission-head">
          <div class="mission-ico">${m.icon}</div>
          <div class="mission-info"><div class="mission-title">${name}</div></div>
          <div class="mission-reward">✦ ${m.reward}</div>
        </div>
        <div class="mission-prog-row"><span>${m.progress} / ${m.target}</span><span>${pct}%</span></div>
        <div class="mission-bar"><div class="mission-bar-fill" style="width:${pct}%"></div></div>
        ${action}
      </div>`;
    }).join("");
    el("rewardsBody").innerHTML = cards +
      `<p class="meta-note">${ko ? "매일 자정(기기 시간 기준)에 새로운 미션 3개가 나와요" : "3 new missions every midnight (local time)"}</p>`;
  }

  function renderAchievementsTab() {
    const ko = isKo();
    const list = META.getAchievements();
    const cards = list.map(a => {
      const name = ko ? a.name : a.enName;
      const desc = ko ? a.desc : a.enDesc;
      const title = ko ? a.title : a.enTitle;
      let stateLine = "";
      let actions = "";
      if (a.claimed) {
        stateLine = `<div class="ach-state claimed">✓ ${ko ? "획득 완료" : "Claimed"} · <span class="ach-title-chip">🏅 ${title}</span></div>`;
        actions = `<div class="ach-actions">` + (a.equipped
          ? `<button type="button" class="meta-act-btn equip equipped" data-mact="equip_title" data-id="">🏅 ${ko ? "칭호 장착중 · 눌러서 해제" : "Title Equipped · Tap to unequip"}</button>`
          : `<button type="button" class="meta-act-btn title-eq" data-mact="equip_title" data-id="${a.id}">🏅 ${ko ? "칭호 장착" : "Equip Title"}</button>`) + `</div>`;
      } else if (a.done) {
        stateLine = `<div class="ach-state done">✨ ${ko ? "달성! 보상을 수령하세요" : "Achieved! Claim your reward"}</div>`;
        actions = `<div class="ach-actions"><button type="button" class="meta-act-btn claim" data-mact="claim_achievement" data-id="${a.id}">✦ ${a.reward} ${ko ? "수령" : "Claim"}</button></div>`;
      } else {
        stateLine = `<div class="ach-state">🔒 ${ko ? "미달성" : "Locked"} · 🏅 ${title}</div>`;
      }
      return `<div class="ach-card ${a.claimed ? "claimed" : ""} ${a.equipped ? "equipped" : ""}">
        <div class="mission-head">
          <div class="ach-ico">${a.icon}</div>
          <div class="ach-info">
            <div class="ach-name">${name}</div>
            <div class="ach-desc">${desc}</div>
          </div>
          <div class="ach-reward">✦ ${a.reward}</div>
        </div>
        ${stateLine}
        ${actions}
      </div>`;
    }).join("");
    el("rewardsBody").innerHTML = cards +
      `<p class="meta-note">${ko ? "업적을 수령하면 칭호를 얻고, 칭호를 장착하면 로비 상단에 표시돼요" : "Claim an achievement to earn its title; equip a title to show it at the top of the lobby"}</p>`;
  }

  function renderRewards() {
    const tabs = [["rtAttendance", "attendance"], ["rtMissions", "missions"], ["rtAchievements", "achievements"]];
    for (const pair of tabs) {
      const node = el(pair[0]);
      if (node) node.classList.toggle("active", rewardsTab === pair[1]);
    }
    updateTabDots();
    updateBalances();
    if (rewardsTab === "missions") renderMissionsTab();
    else if (rewardsTab === "achievements") renderAchievementsTab();
    else renderAttendanceTab();
  }

  // ---------- 🎨 스킨 모달 ----------
  function renderSkinsBody() {
    const ko = isKo();
    const type = skinsTab;
    const list = META.getCosmeticList(type);
    const eqId = type === "aura" ? META.getAuraEqId() : META.getTrailEqId();
    let shardsNow = 0;
    try { shardsNow = Math.max(0, Math.floor(starShards || 0)); } catch (e) {}
    const cards = list.map(c => {
      const unlocked = META.isCosUnlocked(c.id);
      const equipped = eqId === c.id;
      const name = ko ? c.name : c.enName;
      const desc = ko ? c.desc : c.enDesc;
      const swatch = type === "aura"
        ? `<div class="skin-swatch-aura" style="background:${c.swatch};"></div>`
        : `<div class="skin-swatch-trail"><i style="background:${c.swatch};"></i></div>`;
      let side;
      if (equipped) {
        side = `<button type="button" class="meta-act-btn equip equipped" disabled>✓ ${ko ? "장착중" : "Equipped"}</button>`;
      } else if (unlocked) {
        side = `<button type="button" class="meta-act-btn equip" data-mact="equip_cosmetic" data-id="${c.id}">${ko ? "장착" : "Equip"}</button>`;
      } else {
        const can = shardsNow >= c.cost;
        side = `<button type="button" class="meta-act-btn buy" data-mact="buy_cosmetic" data-id="${c.id}" ${can ? "" : "disabled"}>${ko ? "해금" : "Unlock"} ✦${c.cost}</button>`;
      }
      const costLine = c.cost === 0 ? (ko ? "무료 기본" : "Free default")
        : (unlocked ? (ko ? "보유 중" : "Owned") : `✦ ${c.cost}`);
      const badge = equipped
        ? `<span class="skin-badge">${ko ? "장착중" : "Equipped"}</span>`
        : (unlocked ? `<span class="skin-badge">${ko ? "보유" : "Owned"}</span>` : "");
      return `<div class="skin-card ${equipped ? "equipped" : ""} ${unlocked ? "" : "locked"}">
        ${swatch}
        <div class="skin-info">
          <div class="skin-name">${c.icon} ${name} ${badge}</div>
          <div class="skin-desc">${desc}</div>
          <div class="skin-cost">${costLine}</div>
        </div>
        <div class="skin-side">${side}</div>
      </div>`;
    }).join("");
    const note = type === "aura"
      ? (ko ? "오라는 행성 주위를 감싸고, 트레일은 지나간 궤적을 따라 흐르는 잔상이에요" : "Auras wrap around your planet; trails glow along your recent path")
      : (ko ? "게임 중 이동 궤적을 따라 최대 18개의 위치 이력으로 트레일이 그려져요" : "Trails are drawn from up to 18 recent positions of your path in game");
    el("skinsBody").innerHTML = cards + `<p class="meta-note">${note}</p>`;
  }

  function renderSkins() {
    const a = el("stAura"), b = el("stTrail");
    if (a) a.classList.toggle("active", skinsTab === "aura");
    if (b) b.classList.toggle("active", skinsTab === "trail");
    updateBalances();
    renderSkinsBody();
  }

  // ---------- 액션 처리 ----------
  function handleAction(ds) {
    if (!ds || !ds.mact) return false;
    switch (ds.mact) {
      case "claim_attendance": {
        const r = META.claimAttendance();
        if (r) okSfx(); else denySfx();
        updateBadges(); updateBalances(); renderRewards();
        return !!r;
      }
      case "claim_mission": {
        const r = META.claimMission(ds.id);
        if (r) okSfx(); else denySfx();
        updateBadges(); updateBalances(); renderRewards();
        return !!r;
      }
      case "claim_achievement": {
        const r = META.claimAchievement(ds.id);
        if (r) okSfx(); else denySfx();
        updateBadges(); updateBalances(); renderRewards();
        return !!r;
      }
      case "equip_title": {
        const ok = META.equipTitle(ds.id || "");
        if (ok) clickSfx();
        renderRewards(); updateTitlePill();
        return ok;
      }
      case "buy_cosmetic": {
        const ok = META.buyCosmetic(ds.id);
        if (ok) {
          META.equipCosmetic(ds.id); // 해금 직후 바로 장착
          okSfx();
        } else denySfx();
        transportAfterCosmetic();
        return ok;
      }
      case "equip_cosmetic": {
        const ok = META.equipCosmetic(ds.id);
        if (ok) clickSfx();
        transportAfterCosmetic();
        return ok;
      }
    }
    return false;
  }
  function transportAfterCosmetic() {
    updateBalances();
    renderSkins();
  }

  // ---------- 모달 열기/닫기 ----------
  function anyBlockingModalOpen() {
    const ids = ["perkModal", "traitModal", "overModal", "winModal", "mySkillsModal", "codexModal", "shopModal", "activeModal", "settingsModal", "rewardsModal", "skinsModal"];
    return ids.some(id => { const n = el(id); return !!(n && n.classList.contains("show")); });
  }
  function openRewards(tab) {
    if (tab) rewardsTab = tab;
    pausedForModal = true;
    renderStaticLabels();
    renderRewards();
    const m = el("rewardsModal");
    if (m) m.classList.add("show");
    try { if (typeof haptic === "function") haptic(8); } catch (e) {}
  }
  function closeRewards() {
    const m = el("rewardsModal");
    if (m) m.classList.remove("show");
    pausedForModal = anyBlockingModalOpen();
    updateBadges();
  }
  function openSkins(tab) {
    if (tab) skinsTab = tab;
    pausedForModal = true;
    renderStaticLabels();
    renderSkins();
    const m = el("skinsModal");
    if (m) m.classList.add("show");
    try { if (typeof haptic === "function") haptic(8); } catch (e) {}
  }
  function closeSkins() {
    const m = el("skinsModal");
    if (m) m.classList.remove("show");
    pausedForModal = anyBlockingModalOpen();
  }

  // ---------- 외부 훅 ----------
  function refresh() {
    renderStaticLabels();
    updateModeUI();
    updateTitlePill();
    updateBalances();
    updateBadges();
    const rm = el("rewardsModal");
    if (rm && rm.classList.contains("show")) renderRewards();
    const sm = el("skinsModal");
    if (sm && sm.classList.contains("show")) renderSkins();
  }
  function applyLang() {
    refresh();
    renderRewards();
    renderSkins();
  }
  function onMetaChange() {
    updateModeUI();
    updateTitlePill();
    updateBalances();
    updateBadges();
    const rm = el("rewardsModal");
    if (rm && rm.classList.contains("show")) renderRewards();
    const sm = el("skinsModal");
    if (sm && sm.classList.contains("show")) renderSkins();
  }

  // ---------- 초기화 ----------
  (function init() {
    const on = (id, ev, fn) => { const n = el(id); if (n) n.addEventListener(ev, fn); };
    on("lobbyRewardsBtn", "click", () => openRewards("attendance"));
    on("lobbySkinsBtn", "click", () => openSkins("aura"));
    on("closeRewardsBtn", "click", closeRewards);
    on("closeSkinsBtn", "click", closeSkins);
    on("rtAttendance", "click", () => { rewardsTab = "attendance"; renderRewards(); });
    on("rtMissions", "click", () => { rewardsTab = "missions"; renderRewards(); });
    on("rtAchievements", "click", () => { rewardsTab = "achievements"; renderRewards(); });
    on("stAura", "click", () => { skinsTab = "aura"; renderSkins(); });
    on("stTrail", "click", () => { skinsTab = "trail"; renderSkins(); });
    on("modeGeneralBtn", "click", () => { if (META.isLobbyModeOn()) { META.setLobbyMode(false); clickSfx(); } });
    on("modeTodayBtn", "click", () => { if (!META.isLobbyModeOn()) { META.setLobbyMode(true); clickSfx(); } });
    const rb = el("rewardsBody");
    if (rb && rb.addEventListener) {
      rb.addEventListener("click", (ev) => {
        const t = ev.target && ev.target.closest ? ev.target.closest("[data-mact]") : null;
        if (t && t.dataset) handleAction(t.dataset);
      });
    }
    const sb = el("skinsBody");
    if (sb && sb.addEventListener) {
      sb.addEventListener("click", (ev) => {
        const t = ev.target && ev.target.closest ? ev.target.closest("[data-mact]") : null;
        if (t && t.dataset) handleAction(t.dataset);
      });
    }
    applyLang();
    // 날짜가 바뀌거나 인게임에서 달성한 업적을 로비 배지에 주기 반영
    if (typeof setInterval === "function") {
      setInterval(() => { try { updateBadges(); updateModeUI(); } catch (e) {} }, 2500);
    }
  })();

  return {
    applyLang, onMetaChange, refresh, handleAction,
    openRewards, closeRewards, openSkins, closeSkins,
    renderRewards, renderSkins, updateBadges, updateModeUI,
    _getState: () => ({ rewardsTab, skinsTab })
  };
})();
