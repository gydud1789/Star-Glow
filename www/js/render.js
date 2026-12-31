// 행성 키우기 · 렌더 — 캔버스/우주 배경 초기화 · 천체 이미지 스프라이트 · 파티클/천체 그리기
const canvas = document.getElementById("game");
const ctx = canvas.getContext("2d");
const flashEl = document.getElementById("flash");

let W = window.innerWidth, H = window.innerHeight;
let dpr = Math.min(window.devicePixelRatio || 1, 2);

let stars = [];
let meteors = [];
let nebulae = [];

function initSpace() {
  stars = Array.from({ length: 165 }, () => ({
    x: Math.random() * W,
    y: Math.random() * H,
    r: Math.random() * 1.7 + 0.35,
    p: Math.random() * Math.PI * 2,
    sp: Math.random() * 0.025 + 0.008,
    col: Math.random() < 0.16 ? "#bae6fd" : (Math.random() < 0.12 ? "#fde68a" : "#ffffff")
  }));
  nebulae = [
    { x: W * 0.22, y: H * 0.28, r: Math.max(W, H) * 0.38, col: "rgba(99, 102, 241, 0.13)" },
    { x: W * 0.8, y: H * 0.68, r: Math.max(W, H) * 0.42, col: "rgba(56, 189, 248, 0.11)" },
    { x: W * 0.55, y: H * 0.15, r: Math.max(W, H) * 0.32, col: "rgba(192, 132, 252, 0.10)" }
  ];
}

let isLandscapePreview = false;
function resize() {
  if (isLandscapePreview) {
    W = window.innerHeight; H = window.innerWidth;
  } else {
    W = window.innerWidth; H = window.innerHeight;
  }
  dpr = isLandscapePreview ? 1 : Math.min(window.devicePixelRatio || 1, 1.5);
  canvas.width = W * dpr; canvas.height = H * dpr;
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  initSpace();
}
document.getElementById("toggleLandBtn").addEventListener("click", () => {
  isLandscapePreview = !isLandscapePreview;
  document.body.classList.toggle("landscape-preview", isLandscapePreview);
  document.getElementById("toggleLandBtn").textContent = isLandscapePreview ? "🔄 세로" : "🔄 가로";
  resize();
  if (playing) {
    player.x = W / 2; player.y = H / 2;
    player.tx = W / 2; player.ty = H / 2;
  }
});
window.addEventListener("resize", resize);
resize();

const nebulaImg = new Image();
nebulaImg.src = "nebula-bg.jpg";
let nebulaReady = false;
nebulaImg.onload = () => { nebulaReady = true; };
const healCoreImg = new Image();
healCoreImg.src = "heal-core.png";
// 🐎 말머리성운 실사 스프라이트 (Lv.25~26 안드로메다 은하 × 적 블랙홀 충돌 → 적 블랙홀 폭발 + 3초 범위 슬로우)
const NEBULA_IMG = new Image();
NEBULA_IMG.src = "horsehead.png";
function spawnPlanetBurst(x, y, r, c1, c2) {
  haptic(18);
  if (burstRings.length > 26) burstRings.splice(0, burstRings.length - 26);
  if (particles.length > 158) particles.splice(0, particles.length - 158);
  // 충격파 링 (줌아웃돼도 시원하게 보이도록 반경 강화)
  burstRings.push({ x, y, r: r * 0.5, maxR: r * 3.4, life: 1, col: c1 });
  // 중심 섬광 코어
  burstRings.push({ x, y, r: r * 0.9, maxR: r * 1.65, life: 0.92, col: "#ffffff", fill: true });
  // 행성 색 혼합 고속 파편 22개
  const cols = [c1, c2, "#ffffff", c1];
  for (let i = 0; i < 22; i++) {
    const a = (Math.PI * 2 * i) / 22 + (Math.random() - 0.5) * 0.3;
    const sp = 1.6 + Math.random() * (3.6 + r * 0.11);
    particles.push({
      x: x + Math.cos(a) * r * 0.25,
      y: y + Math.sin(a) * r * 0.25,
      vx: Math.cos(a) * sp,
      vy: Math.sin(a) * sp,
      r: 1.6 + Math.random() * Math.min(5.2, 2.2 + r * 0.12),
      life: 1,
      col: cols[i % cols.length]
    });
  }
}

function spawnBurst(x, y, n, color) {
  if (particles.length > 160) particles.splice(0, particles.length - 160);
  for (let i = 0; i < n; i++) {
    const a = Math.random() * Math.PI * 2;
    const sp = 1.4 + Math.random() * 4.2;
    particles.push({ x, y, vx: Math.cos(a) * sp, vy: Math.sin(a) * sp, r: 1.5 + Math.random() * 3.0, life: 1, col: color });
  }
}


// NASA급 실사 질감 오프스크린 텍스처 캐시 (60fps 무지연)

// 실제 NASA급 포토 리얼리스틱 행성 사진 스프라이트 (0..20)
const PLANET_IMGS = {};
for (let i = 0; i < 21; i++) {
  const img = new Image();
  img.src = `planets/s${i}.png`;
  PLANET_IMGS[i] = img;
}
// 🌌 23단계 안드로메다 은하 실사 나선은하 스프라이트 (512px RGBA 투명 누끼)
const GALAXY_IMG = new Image();
GALAXY_IMG.src = "planets/s22.png";


function drawBody(x, y, r, stage, rot, isPlayer) {
  const st = STAGES[stage];
  ctx.save();
  ctx.translate(x, y);

  // 🌌 23단계 최종 위험요소 · 안드로메다 은하: 원형 클립 없이 s22.png 나선은하 전체를 천천히 회전 렌더 (shadowBlur 0회!)
  if (st.kind === "galaxy") {
    const spriteHalf = r / 0.64; // 스프라이트 내 나선은하 외곽(정규화 반지름 0.64)이 r에 닿도록
    ctx.save();
    ctx.rotate(rot);
    if (GALAXY_IMG.complete && GALAXY_IMG.naturalWidth > 0) {
      ctx.drawImage(GALAXY_IMG, -spriteHalf, -spriteHalf, spriteHalf * 2, spriteHalf * 2);
    } else {
      // 이미지 로딩 전 폴백: 황금-보라 나선 원반
      const gg = ctx.createRadialGradient(0, 0, 0, 0, 0, r);
      gg.addColorStop(0, "rgba(254,240,138,0.95)");
      gg.addColorStop(0.4, "rgba(192,132,252,0.55)");
      gg.addColorStop(1, "rgba(30,27,75,0)");
      ctx.fillStyle = gg;
      ctx.beginPath(); ctx.arc(0, 0, r, 0, Math.PI * 2); ctx.fill();
    }
    ctx.restore();
    if (!isPlayer) {
      const pulse = 0.5 + 0.5 * Math.sin(tClock * 3.2);
      const izoom = Math.max(0.02, camZoom);
      if (isMaxLv()) {
        // Lv.26 만렙: 황금 펄스 링 + "포식 가능" 시각 힌트
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.05 + pulse * 0.05), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(253,224,71,${0.55 + pulse * 0.4})`;
        ctx.lineWidth = Math.max(1.8, (2.2 + pulse * 1.6) / izoom);
        ctx.stroke();
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.20 + pulse * 0.08), 0, Math.PI * 2);
        ctx.strokeStyle = `rgba(254,240,138,${0.2 + pulse * 0.24})`;
        ctx.lineWidth = Math.max(1.2, 1.4 / izoom);
        ctx.stroke();
        const fs = 13 / izoom;
        ctx.save();
        ctx.font = `800 ${fs}px Pretendard, sans-serif`;
        ctx.textAlign = "center";
        ctx.textBaseline = "middle";
        ctx.lineWidth = 3.2 / izoom;
        ctx.strokeStyle = "rgba(2, 6, 23, 0.9)";
        ctx.fillStyle = "#fde047";
        const lbl = appLang === "ko" ? "✦ 포식 가능 ✦" : "✦ EDIBLE ✦";
        ctx.strokeText(lbl, 0, -r * 1.26);
        ctx.fillText(lbl, 0, -r * 1.26);
        ctx.restore();
      }
    }
    ctx.restore();
    return;
  }

  // 파란색 테두리 띠 제거 (실사 천체·블랙홀 깔끔 표시)

  // 행성 뒤쪽 이중 고리 (천왕성·토성) — 토성(10)은 실사 고리가 s10.png에 포함되어 있어 코드 고리를 그리지 않는다
  if (st.kind === "ring" && stage !== 10) {
    ctx.save();
    ctx.rotate(stage === 9 ? 1.15 : -0.32);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.98, r * 0.44, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = stage === 9 ? "rgba(165,243,252,0.42)" : "rgba(253,230,138,0.68)";
    ctx.lineWidth = Math.max(2.2, r * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.56, r * 0.34, 0, Math.PI, Math.PI * 2);
    ctx.strokeStyle = stage === 9 ? "rgba(103,232,249,0.28)" : "rgba(217,119,6,0.56)";
    ctx.lineWidth = Math.max(1.5, r * 0.13);
    ctx.stroke();
    ctx.restore();
  }

  // 블랙홀 (궁수자리 A*): 칠흑 특이점 + 어두운 배경에서도 확 띄는 은은한 보라-청백 사건의 지평선 링!
  if (st.kind === "blackhole") {
    const gg = ctx.createRadialGradient(0, 0, r * 0.72, 0, 0, r * 1.55);
    gg.addColorStop(0, "rgba(0,0,0,1)");
    gg.addColorStop(0.28, "rgba(168,85,247,0.72)");
    gg.addColorStop(0.56, "rgba(56,189,248,0.34)");
    gg.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = gg;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.45, 0, Math.PI * 2);
    ctx.fill();

    // 칠흑같은 순수 블랙홀 코어 (파란 테두리 없음!)
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fillStyle = "#000000";
    ctx.fill();

    // 적 블랙홀 전용: 4겹 시공간 붕괴 이펙트 (shadowBlur 0회 · r 비례!)
    if (!isPlayer) {
      const lw = Math.max(1.5, r * 0.045);
      // ① 안쪽으로 수축하며 빨려 들어가는 중력 우물 역맥동 링
      for (let w = 0; w < 2; w++) {
        const ph = (tClock * 0.65 + w * 0.5) % 1;
        const wr = r * (1.92 - ph * 0.90);
        ctx.beginPath();
        ctx.arc(0, 0, wr, 0, Math.PI * 2);
        ctx.strokeStyle = w === 0 ? `rgba(192,132,252,${(1 - ph) * 0.52})` : `rgba(56,189,248,${(1 - ph) * 0.40})`;
        ctx.lineWidth = lw * (1.1 - ph * 0.5);
        ctx.stroke();
      }
      // ② 불규칙하게 일렁이는 외곽 시공간 왜곡 링
      ctx.beginPath();
      const segs = 36;
      for (let k = 0; k <= segs; k++) {
        const a = (k / segs) * Math.PI * 2;
        const warp = Math.sin(a * 6 + tClock * 4.8) * 0.065 + Math.cos(a * 9 - tClock * 3.4) * 0.04;
        const rr = r * (1.16 + warp);
        const px = Math.cos(a) * rr, py = Math.sin(a) * rr;
        if (k === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
      }
      ctx.closePath();
      ctx.strokeStyle = "rgba(232,121,249,0.72)";
      ctx.lineWidth = lw * 1.15;
      ctx.stroke();
      // ③ 역회전 소용돌이 균열 아크 4줄
      for (let k = 0; k < 4; k++) {
        const a0 = -tClock * (2.2 - (k % 2) * 0.6) + k * (Math.PI / 2);
        ctx.beginPath();
        ctx.arc(0, 0, r * (1.07 + (k % 2) * 0.22), a0, a0 + 0.95);
        ctx.strokeStyle = k % 2 === 0 ? "rgba(216,180,254,0.88)" : "rgba(125,211,252,0.75)";
        ctx.lineWidth = lw * (1.25 - (k % 2) * 0.35);
        ctx.stroke();
      }
    }

    ctx.restore();
    return;
  }

  // 항성·펄서 코로나 글로우
  if (st.kind === "star" || st.kind === "pulsar" || stage === 16 || stage === 17 || stage === 18) {
    let g1 = "rgba(251,191,36,0.62)", g2 = "rgba(251,191,36,0.18)", haloMul = 2.15;
    if (st.kind === "pulsar") { g1 = "rgba(129,140,248,0.65)"; g2 = "rgba(129,140,248,0.18)"; }
    else if (stage === 16) { g1 = "rgba(56,189,248,0.82)"; g2 = "rgba(56,189,248,0.28)"; haloMul = 2.45; } // 청색거성
    else if (stage === 17) { g1 = "rgba(250,204,21,0.82)"; g2 = "rgba(250,204,21,0.28)"; haloMul = 2.45; } // 황색거성
    else if (stage === 18) { g1 = "rgba(248,113,113,0.82)"; g2 = "rgba(239,68,68,0.28)"; haloMul = 2.45; } // 적색거성
    const pulse = (stage >= 16 && stage <= 18) ? (1 + Math.sin(tClock * 2.6 + stage) * 0.09) : 1;
    const hr = r * haloMul * pulse;
    const g = ctx.createRadialGradient(0, 0, r * 0.55, 0, 0, hr);
    g.addColorStop(0, g1);
    g.addColorStop(0.45, g2);
    g.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(0, 0, hr, 0, Math.PI * 2);
    ctx.fill();
  }

  // 청색거성(16) · 황색거성(17) · 적색거성(18): 무늬 없이 순수하게 색깔 빛만 나는 항성!
  if (stage === 16 || stage === 17 || stage === 18) {
    const cMid = stage === 16 ? "#38bdf8" : (stage === 17 ? "#facc15" : "#f87171");
    const cOut = stage === 16 ? "#0284c7" : (stage === 17 ? "#ca8a04" : "#dc2626");
    const coreG = ctx.createRadialGradient(0, 0, r * 0.08, 0, 0, r * 1.05);
    coreG.addColorStop(0, "#ffffff");
    coreG.addColorStop(0.55, cMid);
    coreG.addColorStop(1, cOut);
    ctx.fillStyle = coreG;
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
    return;
  }

  // 100% 실제 NASA 사진 스프라이트 (0~15, 19~20단계) + 입체 이중 고리 (토성·천왕성)
  const pImg = PLANET_IMGS[stage];
  if (pImg && pImg.complete && pImg.naturalWidth > 0) {
    if (stage === 10) {
      // 토성: 실사 고리까지 s10.png에 들어 있음 → 원형 클립·회전 없이, 구체 반지름이 r과 같아지도록 그린다
      // (512px 스프라이트에서 토성 구체 반지름 103.2px = 반쪽 256px의 0.4031배 → r / 0.4031 = r * 2.4805)
      const dr = r * 2.4805;
      ctx.drawImage(pImg, -dr, -dr, dr * 2, dr * 2);
      ctx.restore();
      return;
    }
    ctx.save();
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.clip();
    ctx.rotate(rot * 0.24);
    const dr = r * 1.07; // 가장자리 1~2px 검정 테두리 완벽 제거
    ctx.drawImage(pImg, -dr, -dr, dr * 2, dr * 2);
    ctx.restore();



    // 행성 앞쪽 이중 고리 (토성·천왕성) — 토성(10)은 실사 고리를 스프라이트에 포함
    if (st.kind === "ring" && stage !== 10) {
      ctx.save();
      ctx.rotate(stage === 9 ? 1.15 : -0.32);
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.98, r * 0.44, 0, 0, Math.PI);
      ctx.strokeStyle = stage === 9 ? "rgba(165,243,252,0.52)" : "rgba(253,230,138,0.82)";
      ctx.lineWidth = Math.max(2.2, r * 0.22);
      ctx.stroke();
      ctx.beginPath();
      ctx.ellipse(0, 0, r * 1.56, r * 0.34, 0, 0, Math.PI);
      ctx.strokeStyle = stage === 9 ? "rgba(103,232,249,0.34)" : "rgba(217,119,6,0.68)";
      ctx.lineWidth = Math.max(1.5, r * 0.13);
      ctx.stroke();
      ctx.restore();
    }

    ctx.restore();
    return;
  }


  // 지구형·가스형 대기권 글로우
  if (st.kind === "earth" || st.kind === "band") {
    const atmo = ctx.createRadialGradient(0, 0, r * 0.85, 0, 0, r * 1.28);
    atmo.addColorStop(0, stage === 11 ? "rgba(56,189,248,0.38)" : (stage === 12 ? "rgba(96,165,250,0.32)" : "rgba(253,224,71,0.18)"));
    atmo.addColorStop(1, "rgba(0,0,0,0)");
    ctx.fillStyle = atmo;
    ctx.beginPath();
    ctx.arc(0, 0, r * 1.28, 0, Math.PI * 2);
    ctx.fill();
  }

  // 본체 3D 구체
  ctx.beginPath();
  ctx.arc(0, 0, r, 0, Math.PI * 2);
  ctx.save();
  ctx.clip();

  const bodyG = ctx.createRadialGradient(-r * 0.34, -r * 0.36, r * 0.06, 0, 0, r * 1.08);
  bodyG.addColorStop(0, st.c1);
  bodyG.addColorStop(0.72, st.c2);
  bodyG.addColorStop(1, "rgba(2,6,23,0.94)");
  ctx.fillStyle = bodyG;
  ctx.fillRect(-r, -r, r * 2, r * 2);

  if (st.kind === "rock") {
    ctx.fillStyle = "rgba(15,23,42,0.38)";
    ctx.beginPath(); ctx.ellipse(-r * 0.25, -r * 0.1, r * 0.35, r * 0.22, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.32, r * 0.28, r * 0.24, r * 0.18, -0.3, 0, Math.PI * 2); ctx.fill();
  } else if (st.kind === "crater") {
    const cr = [[-0.28,-0.22,0.22],[0.3,0.16,0.18],[-0.1,0.36,0.16],[0.15,-0.38,0.12]];
    for (const [cx, cy, cs] of cr) {
      ctx.beginPath(); ctx.arc(cx * r, cy * r, cs * r, 0, Math.PI * 2);
      ctx.fillStyle = "rgba(30,41,59,0.42)"; ctx.fill();
      ctx.strokeStyle = "rgba(241,245,249,0.25)"; ctx.lineWidth = Math.max(0.8, r * 0.04); ctx.stroke();
    }
  } else if (st.kind === "ice") {
    ctx.strokeStyle = "rgba(255,255,255,0.48)";
    ctx.lineWidth = Math.max(0.9, r * 0.045);
    ctx.beginPath(); ctx.moveTo(-r*0.7, -r*0.2); ctx.lineTo(-r*0.1, r*0.05); ctx.lineTo(r*0.65, -r*0.3); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(-r*0.3, r*0.55); ctx.lineTo(r*0.2, r*0.1); ctx.lineTo(r*0.7, r*0.35); ctx.stroke();
  } else if (st.kind === "plain") {
    if (stage === 9) {
      ctx.fillStyle = "rgba(255,255,255,0.75)";
      ctx.beginPath(); ctx.ellipse(0, -r * 0.84, r * 0.42, r * 0.16, 0, 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(124,45,18,0.45)";
      ctx.beginPath(); ctx.ellipse(0.1 * r, 0.15 * r, r * 0.48, r * 0.11, -0.2, 0, Math.PI * 2); ctx.fill();
    } else {
      ctx.fillStyle = "rgba(120,53,15,0.55)";
      ctx.beginPath(); ctx.arc(-r*0.2, r*0.2, r*0.14, 0, Math.PI*2); ctx.fill();
      ctx.beginPath(); ctx.arc(r*0.3, -r*0.25, r*0.11, 0, Math.PI*2); ctx.fill();
    }
  } else if (st.kind === "earth") {
    ctx.fillStyle = "rgba(34,197,94,0.86)";
    ctx.beginPath(); ctx.ellipse(-r * 0.28, -r * 0.18, r * 0.44, r * 0.26, 0.4, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.32, r * 0.24, r * 0.36, r * 0.22, -0.35, 0, Math.PI * 2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.42)";
    ctx.beginPath(); ctx.ellipse(-r * 0.12 + Math.sin(rot) * r * 0.12, -r * 0.45, r * 0.56, r * 0.11, 0.15, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.ellipse(r * 0.1 - Math.sin(rot) * r * 0.1, r * 0.42, r * 0.48, r * 0.10, -0.1, 0, Math.PI * 2); ctx.fill();
  } else if (st.kind === "band" || st.kind === "ring") {
    const bands = stage === 15
      ? [[-0.55,"rgba(154,52,18,0.42)"],[-0.25,"rgba(254,243,199,0.38)"],[0.05,"rgba(194,65,12,0.46)"],[0.35,"rgba(253,230,138,0.35)"],[0.62,"rgba(124,45,18,0.36)"]]
      : [[-0.45,"rgba(255,255,255,0.22)"],[-0.1,"rgba(15,23,42,0.18)"],[0.25,"rgba(255,255,255,0.20)"],[0.52,"rgba(15,23,42,0.16)"]];
    for (const [by, col] of bands) {
      ctx.fillStyle = col;
      ctx.fillRect(-r, by * r, r * 2, r * 0.19);
    }
    if (stage === 15) {
      ctx.fillStyle = "rgba(185,28,28,0.78)";
      ctx.beginPath(); ctx.ellipse(r * 0.28, r * 0.22, r * 0.28, r * 0.15, 0, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(254,215,170,0.65)"; ctx.lineWidth = Math.max(0.8, r * 0.04); ctx.stroke();
    }
    if (stage === 12) {
      ctx.fillStyle = "rgba(15,23,42,0.48)";
      ctx.beginPath(); ctx.ellipse(-r * 0.22, r * 0.18, r * 0.22, r * 0.12, 0, 0, Math.PI * 2); ctx.fill();
    }
  } else if (st.kind === "star") {
    ctx.fillStyle = "rgba(255,255,255,0.32)";
    ctx.beginPath(); ctx.arc(-r*0.25, -r*0.22, r*0.42, 0, Math.PI*2); ctx.fill();
    ctx.fillStyle = "rgba(255,255,255,0.16)";
    ctx.beginPath(); ctx.arc(r*0.32, r*0.26, r*0.24, 0, Math.PI*2); ctx.fill();
  }

  const spec = ctx.createRadialGradient(-r * 0.38, -r * 0.38, 0, -r * 0.38, -r * 0.38, r * 0.6);
  spec.addColorStop(0, "rgba(255,255,255,0.34)");
  spec.addColorStop(1, "rgba(255,255,255,0)");
  ctx.fillStyle = spec;
  ctx.fillRect(-r, -r, r * 2, r * 2);
  ctx.restore();

  if (st.kind === "ring") {
    ctx.save();
    ctx.rotate(stage === 9 ? 1.15 : -0.32);
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.98, r * 0.44, 0, 0, Math.PI);
    ctx.strokeStyle = stage === 9 ? "rgba(165,243,252,0.58)" : "rgba(253,230,138,0.88)";
    ctx.lineWidth = Math.max(2.2, r * 0.22);
    ctx.stroke();
    ctx.beginPath();
    ctx.ellipse(0, 0, r * 1.56, r * 0.34, 0, 0, Math.PI);
    ctx.strokeStyle = stage === 9 ? "rgba(103,232,249,0.40)" : "rgba(217,119,6,0.72)";
    ctx.lineWidth = Math.max(1.5, r * 0.13);
    ctx.stroke();
    ctx.restore();
  }

  if (st.kind !== "star") {
    ctx.beginPath();
    ctx.arc(0, 0, r, 0, Math.PI * 2);
    ctx.strokeStyle = st.kind === "earth" ? "rgba(125,211,252,0.65)" : "rgba(255,255,255,0.22)";
    ctx.lineWidth = Math.max(1, r * 0.05);
    ctx.stroke();
  }

  ctx.restore();
}

// ⚡ 2단계 액티브 스킬 연출 — shadowBlur 없이 깔끔한 링/꼬리/오라/파티클 (월드 좌표)
function drawActiveSkillFx(pr) {
  if (typeof activeFx === "undefined" || !activeFx) return;
  const fx = activeFx;
  if (typeof pausedForPerk !== "undefined" && (pausedForPerk || pausedForModal)) return;
  const lv = fx.lv || 1;
  const zoom = Math.max(0.02, camZoom);
  const invZoom = 1 / zoom;
  const p = Math.max(0, Math.min(1, fx.elapsed / Math.max(0.01, fx.duration)));
  const fade = Math.max(0.12, Math.min(1, (fx.duration - fx.elapsed) / Math.max(0.08, fx.duration)));
  ctx.save();

  if (fx.type === "meteor") {
    const mts = fx.meteors || [];
    for (let i = 0; i < mts.length; i++) {
      const mt = mts[i];
      if (mt.state === "done") continue;
      const gold = !!mt.isGold;
      // 착탄 예고 링 (지면에 작게 깜빡이는 주황/금색 타겟 원)
      const blink = 0.45 + 0.4 * Math.sin(tClock * 18 + i * 1.7);
      const ringR = (gold ? 17 : 11) * invZoom * (mt.state === "fall" ? 1 + Math.min(1, mt.t / mt.fallT) * 0.7 : 1);
      ctx.beginPath();
      ctx.arc(mt.tx, mt.ty, ringR, 0, Math.PI * 2);
      ctx.strokeStyle = gold ? `rgba(253,224,71,${(0.35 + blink * 0.6).toFixed(3)})` : `rgba(251,146,60,${(0.3 + blink * 0.55).toFixed(3)})`;
      ctx.lineWidth = Math.max(1.2, (gold ? 2.6 : 2.0) * invZoom);
      ctx.stroke();
      ctx.beginPath();
      ctx.arc(mt.tx, mt.ty, Math.max(1.5, ringR * 0.22), 0, Math.PI * 2);
      ctx.fillStyle = gold ? `rgba(254,240,138,${(0.5 + blink * 0.4).toFixed(3)})` : `rgba(253,186,116,${(0.45 + blink * 0.4).toFixed(3)})`;
      ctx.fill();
      if (mt.state !== "fall") continue;
      // 낙하 중인 유성 본체 + 불타는 꼬리 (선형 그라디언트 · shadowBlur 0회)
      const u = Math.max(0, Math.min(1, mt.t / Math.max(0.01, mt.fallT)));
      const ease = u * u;
      const hx = mt.tx - mt.ox * (1 - ease), hy = mt.ty - mt.oy * (1 - ease);
      const dl = Math.hypot(mt.ox, mt.oy) || 1;
      const dx = mt.ox / dl, dy = mt.oy / dl;
      const tailLen = (gold ? 118 : 74) * invZoom * (0.6 + 0.4 * u);
      const tlx = hx - dx * tailLen, tly = hy - dy * tailLen;
      const lg = ctx.createLinearGradient(tlx, tly, hx, hy);
      if (gold) {
        lg.addColorStop(0, "rgba(253,224,71,0)");
        lg.addColorStop(0.45, "rgba(250,204,21,0.72)");
        lg.addColorStop(0.85, "rgba(254,240,138,0.96)");
        lg.addColorStop(1, "rgba(255,255,255,1)");
      } else {
        lg.addColorStop(0, "rgba(251,146,60,0)");
        lg.addColorStop(0.45, "rgba(249,115,22,0.68)");
        lg.addColorStop(0.85, "rgba(253,186,116,0.95)");
        lg.addColorStop(1, "rgba(255,247,237,1)");
      }
      ctx.lineCap = "round";
      ctx.strokeStyle = lg;
      ctx.beginPath(); ctx.moveTo(tlx, tly); ctx.lineTo(hx, hy);
      ctx.lineWidth = (gold ? 13 : 7.5) * invZoom; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(hx - dx * tailLen * 0.5, hy - dy * tailLen * 0.5); ctx.lineTo(hx, hy);
      ctx.strokeStyle = gold ? "rgba(255,255,255,0.92)" : "rgba(255,237,213,0.9)";
      ctx.lineWidth = (gold ? 4.6 : 2.8) * invZoom; ctx.stroke();
      // 유성 머리 (불덩이)
      const headR = (gold ? 17 : 10) * invZoom;
      const hg = ctx.createRadialGradient(hx, hy, 0, hx, hy, headR * (lv >= 10 ? 2.8 : 2.1));
      hg.addColorStop(0, "rgba(255,255,255,1)");
      hg.addColorStop(0.32, gold ? "rgba(254,240,138,0.98)" : (lv >= 10 ? "rgba(254,215,170,0.98)" : "rgba(253,186,116,0.98)"));
      hg.addColorStop(0.68, gold ? "rgba(250,204,21,0.58)" : (lv >= 10 ? "rgba(244,114,182,0.52)" : "rgba(249,115,22,0.55)"));
      hg.addColorStop(1, "rgba(249,115,22,0)");
      ctx.fillStyle = hg;
      ctx.beginPath(); ctx.arc(hx, hy, headR * (lv >= 10 ? 2.8 : 2.1), 0, Math.PI * 2); ctx.fill();
      ctx.fillStyle = "rgba(255,255,255,0.95)";
      ctx.beginPath(); ctx.arc(hx, hy, headR * 0.56, 0, Math.PI * 2); ctx.fill();
      // 🌟 Lv.10 만렙: 2.5D 타원형 플라즈마 충격파 헤일로
      if (lv >= 10) {
        ctx.save(); ctx.translate(hx, hy); ctx.rotate(Math.atan2(dy, dx) + Math.PI / 2);
        ctx.beginPath(); ctx.ellipse(0, 0, headR * 2.2, headR * 0.72, 0, 0, Math.PI * 2);
        ctx.strokeStyle = gold ? "rgba(254,240,138,0.88)" : "rgba(251,146,60,0.78)";
        ctx.lineWidth = Math.max(1.4, 2.2 * invZoom);
        ctx.stroke();
        ctx.restore();
      }
    }
  } else if (fx.type === "singularity") {
    const range = fx.range || pr * 4.2;
    const g = ctx.createRadialGradient(player.x, player.y, pr * 0.35, player.x, player.y, range);
    g.addColorStop(0, lv >= 10 ? "rgba(254,240,138,0.26)" : "rgba(192,132,252,0.24)");
    g.addColorStop(0.48, "rgba(139,92,246,0.16)");
    g.addColorStop(0.85, lv >= 10 ? "rgba(253,224,71,0.12)" : "rgba(56,189,248,0.10)");
    g.addColorStop(1, "rgba(139,92,246,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(player.x, player.y, range, 0, Math.PI * 2); ctx.fill();
    // 회전하는 흡입 아크
    for (let k = 0; k < 5; k++) {
      const a0 = -tClock * (2.4 + k * 0.22) + k * (Math.PI * 2 / 5);
      ctx.beginPath();
      ctx.arc(player.x, player.y, range * (0.28 + k * 0.15), a0, a0 + 1.15);
      ctx.strokeStyle = k % 2 === 0 ? `rgba(216,180,254,${0.72 * fade})` : `rgba(253,224,71,${0.5 * fade})`;
      ctx.lineWidth = Math.max(1.5, (3.0 - k * 0.3) * invZoom);
      ctx.stroke();
    }
    ctx.beginPath(); ctx.arc(player.x, player.y, range * (0.98 + Math.sin(tClock * 6) * 0.02), 0, Math.PI * 2);
    ctx.strokeStyle = lv >= 10 ? `rgba(254,240,138,${0.62 * fade})` : `rgba(192,132,252,${0.5 * fade})`;
    ctx.lineWidth = Math.max(1.5, 2.2 * invZoom);
    ctx.stroke();
    for (let k = 0; k < 14; k++) {
      const a = tClock * 1.8 + k * (Math.PI / 7);
      const rr = range * (0.35 + ((k * 37) % 60) / 100);
      ctx.fillStyle = k % 3 === 0 ? "rgba(254,240,138,0.75)" : "rgba(216,180,254,0.65)";
      ctx.beginPath(); ctx.arc(player.x + Math.cos(a) * rr, player.y + Math.sin(a) * rr, Math.max(1.5, (2.4 + (k % 2)) * invZoom), 0, Math.PI * 2); ctx.fill();
    }
    if (lv >= 10) {
      // 🌟 Lv.10 만렙: 2.5D 인터스텔라 강착원반 (기울어진 타원 이중 궤도 + 역회전 링)
      ctx.save(); ctx.translate(player.x, player.y);
      ctx.rotate(-0.32 + Math.sin(tClock * 1.4) * 0.08);
      for (let k = 0; k < 3; k++) {
        const er = range * (0.42 + k * 0.24);
        ctx.beginPath(); ctx.ellipse(0, 0, er, er * (0.28 + k * 0.05), 0, 0, Math.PI * 2);
        ctx.strokeStyle = k === 0 ? `rgba(254,240,138,${0.86 * fade})` : (k === 1 ? `rgba(192,132,252,${0.72 * fade})` : `rgba(56,189,248,${0.55 * fade})`);
        ctx.lineWidth = Math.max(1.6, (3.6 - k * 0.8) * invZoom);
        ctx.stroke();
      }
      ctx.rotate(1.05 + tClock * 1.1);
      ctx.beginPath(); ctx.ellipse(0, 0, pr * 3.1, pr * 1.05, 0, 0, Math.PI * 2);
      ctx.strokeStyle = `rgba(255,255,255,${0.72 * fade})`;
      ctx.lineWidth = Math.max(1.4, 2.2 * invZoom);
      ctx.stroke();
      ctx.restore();
    }
  } else if (fx.type === "supernova") {
    const pulse = 0.85 + 0.15 * Math.sin(tClock * 18);
    const coreR = Math.max(pr * (lv >= 10 ? 3.2 : 2.6), (lv >= 10 ? 52 : 38) * invZoom) * (1 - p * 0.55) * pulse;
    const g = ctx.createRadialGradient(player.x, player.y, 0, player.x, player.y, coreR);
    g.addColorStop(0, "rgba(255,255,255,0.98)");
    g.addColorStop(0.32, lv >= 10 ? "rgba(254,240,138,0.88)" : "rgba(253,224,71,0.58)");
    g.addColorStop(0.68, lv >= 10 ? "rgba(244,114,182,0.48)" : "rgba(244,114,182,0.26)");
    g.addColorStop(1, "rgba(192,132,252,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(player.x, player.y, coreR, 0, Math.PI * 2); ctx.fill();
    ctx.save(); ctx.translate(player.x, player.y);
    const rays = lv >= 10 ? 16 : 8;
    ctx.rotate(tClock * 2.8);
    for (let k = 0; k < rays; k++) {
      ctx.rotate((Math.PI * 2) / rays);
      ctx.beginPath(); ctx.moveTo(pr * 0.65, 0); ctx.lineTo(coreR * ((lv >= 10 ? 1.85 : 1.45) + (k % 2) * 0.42), 0);
      ctx.strokeStyle = k % 3 === 0 ? `rgba(255,255,255,${0.86 * fade})` : (k % 2 === 0 ? `rgba(254,240,138,${0.82 * fade})` : `rgba(244,114,182,${0.65 * fade})`);
      ctx.lineWidth = Math.max(1.2, ((lv >= 10 ? 3.2 : 2.4) + (k % 2)) * invZoom);
      ctx.stroke();
    }
    if (lv >= 10) {
      // 🌟 Lv.10 만렙: 2.5D 교차 3축 오비탈 폭발 링
      for (let m = 0; m < 3; m++) {
        ctx.save();
        ctx.rotate(m * (Math.PI / 3) - tClock * 1.9);
        const rr = coreR * (1.15 + p * 0.95);
        ctx.beginPath(); ctx.ellipse(0, 0, rr, rr * 0.34, 0, 0, Math.PI * 2);
        ctx.strokeStyle = m === 0 ? `rgba(254,240,138,${0.9 * fade})` : (m === 1 ? `rgba(244,114,182,${0.78 * fade})` : `rgba(125,211,252,${0.78 * fade})`);
        ctx.lineWidth = Math.max(1.5, 2.8 * invZoom);
        ctx.stroke();
        ctx.restore();
      }
    }
    ctx.restore();
  } else if (fx.type === "collapse") {
    const range = fx.range || Math.max(W, H) * 0.5 / zoom;
    // 시공 균열 오라
    ctx.save(); ctx.translate(player.x, player.y); ctx.rotate(tClock * 0.9);
    for (let k = 0; k < 3; k++) {
      ctx.beginPath();
      ctx.arc(0, 0, pr * (1.35 + k * 0.5), k * 1.2 + tClock * (1.2 - k * 0.25), k * 1.2 + tClock * (1.2 - k * 0.25) + 1.4);
      ctx.strokeStyle = k === 0 ? `rgba(167,139,250,${0.82 * fade})` : (k === 1 ? `rgba(56,189,248,${0.58 * fade})` : `rgba(232,121,249,${0.48 * fade})`);
      ctx.lineWidth = Math.max(1.5, (3.0 - k * 0.55) * invZoom);
      ctx.stroke();
    }
    // 시공 균열 크랙 (지그재그 8줄)
    for (let k = 0; k < 8; k++) {
      const a = k * (Math.PI / 4) + Math.sin(tClock * 2.2 + k) * 0.08;
      const r1 = pr * (1.52 + (k % 2) * 0.22), r2 = pr * (2.25 + (k % 3) * 0.28);
      const mx = Math.cos(a + 0.08) * ((r1 + r2) * 0.5), my = Math.sin(a + 0.08) * ((r1 + r2) * 0.5);
      ctx.beginPath(); ctx.moveTo(Math.cos(a) * r1, Math.sin(a) * r1); ctx.lineTo(mx, my); ctx.lineTo(Math.cos(a) * r2, Math.sin(a) * r2);
      ctx.strokeStyle = k % 2 === 0 ? `rgba(196,181,253,${0.7 * fade})` : `rgba(125,211,252,${0.55 * fade})`;
      ctx.lineWidth = Math.max(1, (2.2 - (k % 2) * 0.7) * invZoom);
      ctx.stroke();
    }
    ctx.restore();
    // 범위 링
    ctx.beginPath(); ctx.arc(player.x, player.y, range, 0, Math.PI * 2);
    ctx.strokeStyle = lv >= 10 ? `rgba(196,181,253,${0.55 * fade})` : `rgba(129,140,248,${0.42 * fade})`;
    ctx.lineWidth = Math.max(1.2, 2.0 * invZoom);
    ctx.stroke();
    if (lv >= 10) {
      // 🌟 Lv.10 만렙: 2.5D 시공간 터널 (수축·회전하는 다중 타원 균열)
      ctx.save(); ctx.translate(player.x, player.y);
      for (let k = 0; k < 4; k++) {
        const phase = ((tClock * 1.4 + k * 0.25) % 1);
        const tr = range * (1 - phase * 0.72);
        ctx.save();
        ctx.rotate(tClock * (0.6 + k * 0.2) + k * 0.78);
        ctx.beginPath(); ctx.ellipse(0, 0, tr, tr * 0.42, 0, 0, Math.PI * 2);
        ctx.strokeStyle = k % 2 === 0 ? `rgba(253,224,71,${(1 - phase) * 0.62 * fade})` : `rgba(196,181,253,${(1 - phase) * 0.72 * fade})`;
        ctx.lineWidth = Math.max(1.4, (2.6 - phase) * invZoom);
        ctx.stroke();
        ctx.restore();
      }
      ctx.restore();
      // 보라/시안 안개 오라
      const cg = ctx.createRadialGradient(player.x, player.y, pr * 0.4, player.x, player.y, range * 0.55);
      cg.addColorStop(0, "rgba(192,132,252,0.20)");
      cg.addColorStop(0.55, "rgba(56,189,248,0.10)");
      cg.addColorStop(1, "rgba(15,23,42,0)");
      ctx.fillStyle = cg;
      ctx.beginPath(); ctx.arc(player.x, player.y, range * 0.55, 0, Math.PI * 2); ctx.fill();
    }
  }

  ctx.restore();
}


// 🎨 3단계 스킨 연출 — shadowBlur 없이 궤도 트레일(플레이어 위치 이력 ≤18점) + 오라 링 (월드 좌표)
function drawMetaCosmetics(pr) {
  if (typeof META === "undefined" || typeof player === "undefined") return;
  const zoom = Math.max(0.02, camZoom);
  const invZoom = 1 / zoom;
  ctx.save();
  drawMetaTrail(pr, invZoom);
  drawMetaAura(pr, invZoom);
  ctx.restore();
}

function _metaStarFrac(v) { return v - Math.floor(v); }

function drawMetaTrail(pr, invZoom) {
  const trail = META.getEquippedTrail();
  if (!trail) return;
  const hist = META.getTrailHistory();
  const pts = [];
  for (let i = 0; i < hist.length; i++) pts.push(hist[i]);
  const lastP = pts[pts.length - 1];
  if (!lastP || Math.hypot(player.x - lastP.x, player.y - lastP.y) > 0.01) pts.push({ x: player.x, y: player.y, r: pr });
  const n = pts.length;
  if (n < 2) return;
  const id = trail.id;
  ctx.save();
  ctx.lineCap = "round";
  ctx.lineJoin = "round";

  if (id === "trail_default") {
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const t = (i + 1) / (n - 1);
      const rr = ((a.r || pr) + (b.r || pr)) * 0.5;
      const al = Math.pow(t, 1.7);
      ctx.strokeStyle = "rgba(147,197,253," + (0.22 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.2 * invZoom, rr * (0.35 + 0.6 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = "rgba(224,242,254," + (0.7 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(0.8 * invZoom, rr * (0.06 + 0.2 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
  } else if (id === "trail_meteor") {
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const t = (i + 1) / (n - 1);
      const rr = ((a.r || pr) + (b.r || pr)) * 0.5;
      const al = Math.pow(t, 1.5);
      ctx.strokeStyle = "rgba(234,88,12," + (0.30 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(2.0 * invZoom, rr * (0.55 + 0.75 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = "rgba(251,146,60," + (0.58 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.4 * invZoom, rr * (0.26 + 0.36 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = "rgba(253,224,71," + (0.92 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(0.8 * invZoom, rr * (0.08 + 0.14 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // 불티 (꼬리를 따라 흩날리는 작은 불꽃)
    for (let i = 1; i < n - 1; i++) {
      const p = pts[i];
      const rr = p.r || pr;
      const t = i / (n - 1);
      const r1 = _metaStarFrac(Math.sin(i * 12.9898) * 43758.5453);
      const r2 = _metaStarFrac(Math.sin(i * 78.233) * 12543.123);
      const fl = 0.55 + 0.45 * Math.sin(tClock * 14 + i * 1.7);
      const ex = p.x + (r1 - 0.5) * rr * 1.25;
      const ey = p.y + (r2 - 0.5) * rr * 1.25;
      ctx.fillStyle = i % 2 === 0 ? "rgba(253,224,71," + (0.85 * t * fl).toFixed(3) + ")" : "rgba(251,146,60," + (0.8 * t * fl).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(ex, ey, Math.max(1.0 * invZoom, rr * 0.07), 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === "trail_prism") {
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const t = (i + 1) / (n - 1);
      const rr = ((a.r || pr) + (b.r || pr)) * 0.5;
      const al = Math.pow(t, 1.4);
      const hue = (i * 26 + tClock * 110) % 360;
      ctx.strokeStyle = "hsla(" + hue.toFixed(0) + ",95%,62%," + (0.28 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.8 * invZoom, rr * (0.48 + 0.62 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = "hsla(" + ((hue + 40) % 360).toFixed(0) + ",100%,82%," + (0.86 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(0.8 * invZoom, rr * (0.07 + 0.16 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // 프리즘 결정 (작은 마름모 반짝임)
    for (let i = 1; i < n - 1; i += 2) {
      const p = pts[i];
      const rr = p.r || pr;
      const t = i / (n - 1);
      const hue = (i * 26 + tClock * 110) % 360;
      const sz = Math.max(1.2 * invZoom, rr * (0.07 + 0.06 * t));
      ctx.save();
      ctx.translate(p.x, p.y);
      ctx.rotate(Math.PI / 4 + tClock * 2 + i);
      ctx.fillStyle = "hsla(" + ((hue + 180) % 360).toFixed(0) + ",100%,85%," + (0.75 * t).toFixed(3) + ")";
      ctx.fillRect(-sz, -sz, sz * 2, sz * 2);
      ctx.restore();
    }
  } else if (id === "trail_plasma") {
    const wA = [], wB = [];
    for (let i = 0; i < n; i++) {
      const p = pts[i];
      const prev = pts[Math.max(0, i - 1)], next = pts[Math.min(n - 1, i + 1)];
      let dx = next.x - prev.x, dy = next.y - prev.y;
      const dl = Math.hypot(dx, dy) || 1;
      dx /= dl; dy /= dl;
      const nx = -dy, ny = dx;
      const rr = p.r || pr;
      const t = i / (n - 1);
      const amp = rr * (0.16 + 0.24 * t);
      const sA = Math.sin(i * 1.15 + tClock * 11) * amp;
      const sB = Math.sin(i * 1.15 + tClock * 11 + Math.PI) * amp;
      wA.push({ x: p.x + nx * sA, y: p.y + ny * sA });
      wB.push({ x: p.x + nx * sB, y: p.y + ny * sB });
    }
    for (let i = 0; i < n - 1; i++) {
      const t = (i + 1) / (n - 1);
      const al = Math.pow(t, 1.35);
      const rr = ((pts[i].r || pr) + (pts[i + 1].r || pr)) * 0.5;
      ctx.strokeStyle = "rgba(56,189,248," + (0.55 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.4 * invZoom, rr * (0.16 + 0.2 * t));
      ctx.beginPath(); ctx.moveTo(wA[i].x, wA[i].y); ctx.lineTo(wA[i + 1].x, wA[i + 1].y); ctx.stroke();
      ctx.strokeStyle = "rgba(232,121,249," + (0.55 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.2 * invZoom, rr * (0.13 + 0.17 * t));
      ctx.beginPath(); ctx.moveTo(wB[i].x, wB[i].y); ctx.lineTo(wB[i + 1].x, wB[i + 1].y); ctx.stroke();
      ctx.strokeStyle = "rgba(255,255,255," + (0.6 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(0.7 * invZoom, rr * 0.05);
      ctx.beginPath(); ctx.moveTo((wA[i].x + wB[i].x) * 0.5, (wA[i].y + wB[i].y) * 0.5); ctx.lineTo((wA[i + 1].x + wB[i + 1].x) * 0.5, (wA[i + 1].y + wB[i + 1].y) * 0.5); ctx.stroke();
    }
  } else if (id === "trail_stardust") {
    for (let i = 0; i < n - 1; i++) {
      const a = pts[i], b = pts[i + 1];
      const t = (i + 1) / (n - 1);
      const rr = ((a.r || pr) + (b.r || pr)) * 0.5;
      const al = Math.pow(t, 1.45);
      ctx.strokeStyle = "rgba(109,40,217," + (0.14 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(3.0 * invZoom, rr * (1.5 + 0.85 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = "rgba(139,92,246," + (0.32 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(1.8 * invZoom, rr * (0.6 + 0.5 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
      ctx.strokeStyle = "rgba(237,233,254," + (0.72 * al).toFixed(3) + ")";
      ctx.lineWidth = Math.max(0.8 * invZoom, rr * (0.06 + 0.15 * t));
      ctx.beginPath(); ctx.moveTo(a.x, a.y); ctx.lineTo(b.x, b.y); ctx.stroke();
    }
    // 별가루 (반짝이는 점 + 십자 별)
    for (let i = 1; i < n - 1; i++) {
      const p = pts[i];
      const rr = p.r || pr;
      const t = i / (n - 1);
      const r1 = _metaStarFrac(Math.sin(i * 12.9898) * 43758.5453);
      const r2 = _metaStarFrac(Math.sin(i * 78.233) * 12543.123);
      const r3 = _metaStarFrac(Math.sin(i * 39.425) * 9331.77);
      const tw = 0.45 + 0.55 * Math.sin(tClock * 5 + i * 2.3) ** 2;
      const sx = p.x + (r1 - 0.5) * rr * 1.9;
      const sy = p.y + (r2 - 0.5) * rr * 1.9;
      const sz = Math.max(1.0 * invZoom, rr * (0.05 + r3 * 0.07));
      ctx.fillStyle = i % 3 === 0 ? "rgba(254,249,195," + (0.9 * t * tw).toFixed(3) + ")" : (i % 3 === 1 ? "rgba(233,213,255," + (0.85 * t * tw).toFixed(3) + ")" : "rgba(255,255,255," + (0.8 * t * tw).toFixed(3) + ")");
      ctx.beginPath(); ctx.arc(sx, sy, sz, 0, Math.PI * 2); ctx.fill();
      if (i % 2 === 0) {
        ctx.strokeStyle = "rgba(254,249,195," + (0.7 * t * tw).toFixed(3) + ")";
        ctx.lineWidth = Math.max(0.7 * invZoom, sz * 0.4);
        ctx.beginPath(); ctx.moveTo(sx - sz * 2.2, sy); ctx.lineTo(sx + sz * 2.2, sy); ctx.moveTo(sx, sy - sz * 2.2); ctx.lineTo(sx, sy + sz * 2.2); ctx.stroke();
      }
    }
  }
  ctx.restore();
}

function drawMetaAura(pr, invZoom) {
  const aura = META.getEquippedAura();
  if (!aura || aura.id === "aura_default") return;
  const id = aura.id;
  ctx.save();
  ctx.translate(player.x, player.y);

  if (id === "aura_gold") {
    const pulse = 1 + Math.sin(tClock * 4.5) * 0.04;
    const g = ctx.createRadialGradient(0, 0, pr * 0.85, 0, 0, pr * 2.0 * pulse);
    g.addColorStop(0, "rgba(253,224,71,0.30)");
    g.addColorStop(0.55, "rgba(251,191,36,0.14)");
    g.addColorStop(1, "rgba(251,191,36,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, pr * 2.0 * pulse, 0, Math.PI * 2); ctx.fill();
    // 불꽃 스파이크 10개
    for (let k = 0; k < 10; k++) {
      const a = -tClock * 1.1 + k * (Math.PI * 2 / 10);
      const base = pr * 1.12;
      const len = Math.max(pr * 0.3, 3.2 * invZoom) * (1 + 0.3 * Math.sin(tClock * 6 + k * 1.7));
      const wA = 0.085;
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - wA) * base, Math.sin(a - wA) * base);
      ctx.lineTo(Math.cos(a) * (base + len), Math.sin(a) * (base + len));
      ctx.lineTo(Math.cos(a + wA) * base, Math.sin(a + wA) * base);
      ctx.closePath();
      ctx.fillStyle = k % 2 === 0 ? "rgba(254,240,138,0.85)" : "rgba(251,146,60,0.75)";
      ctx.fill();
    }
    // 회전하는 코로나 아크 3겹
    for (let k = 0; k < 3; k++) {
      const a0 = tClock * (1.6 + k * 0.5) + k * 2.1;
      ctx.beginPath(); ctx.arc(0, 0, pr * (1.3 + k * 0.17) * pulse, a0, a0 + 1.35 - k * 0.2);
      ctx.strokeStyle = k === 0 ? "rgba(254,240,138,0.95)" : (k === 1 ? "rgba(253,224,71,0.7)" : "rgba(251,146,60,0.55)");
      ctx.lineWidth = Math.max(1.5 * invZoom, pr * (0.055 - k * 0.012));
      ctx.stroke();
    }
    // 공전하는 황금 불티 8개
    for (let k = 0; k < 8; k++) {
      const a = tClock * 2.2 + k * (Math.PI / 4);
      const rr = pr * (1.36 + (k % 2) * 0.14);
      ctx.fillStyle = k % 2 ? "rgba(254,249,195,0.95)" : "rgba(253,224,71,0.9)";
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, Math.max(1.2 * invZoom, pr * 0.045), 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === "aura_cyber") {
    const g = ctx.createRadialGradient(0, 0, pr * 0.9, 0, 0, pr * 1.95);
    g.addColorStop(0, "rgba(34,211,238,0.16)");
    g.addColorStop(0.7, "rgba(232,121,249,0.07)");
    g.addColorStop(1, "rgba(34,211,238,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, pr * 1.95, 0, Math.PI * 2); ctx.fill();
    // 네온 세그먼트 12개 (회전)
    ctx.save();
    ctx.rotate(tClock * 0.9);
    for (let k = 0; k < 12; k++) {
      const a0 = k * (Math.PI * 2 / 12);
      ctx.beginPath(); ctx.arc(0, 0, pr * 1.34, a0, a0 + 0.34);
      ctx.strokeStyle = k % 2 === 0 ? "rgba(34,211,238,0.92)" : "rgba(232,121,249,0.88)";
      ctx.lineWidth = Math.max(1.8 * invZoom, pr * 0.07);
      ctx.stroke();
    }
    ctx.restore();
    // 바깥 점선 링 (반대 회전)
    ctx.save();
    ctx.rotate(-tClock * 1.5);
    for (let k = 0; k < 6; k++) {
      const a0 = k * (Math.PI * 2 / 6);
      ctx.beginPath(); ctx.arc(0, 0, pr * 1.6, a0, a0 + 0.55);
      ctx.strokeStyle = k % 2 === 0 ? "rgba(125,211,252,0.62)" : "rgba(240,171,252,0.55)";
      ctx.lineWidth = Math.max(1.1 * invZoom, pr * 0.03);
      ctx.stroke();
    }
    ctx.restore();
    // 리티클 틱 4개
    const r0 = pr * 1.78, r1 = pr * 1.98;
    ctx.strokeStyle = "rgba(165,243,252,0.8)";
    ctx.lineWidth = Math.max(1.1 * invZoom, pr * 0.035);
    for (let k = 0; k < 4; k++) {
      const a = k * (Math.PI / 2) + tClock * 0.35;
      const cx = Math.cos(a), cy = Math.sin(a);
      ctx.beginPath();
      ctx.moveTo(cx * r0, cy * r0); ctx.lineTo(cx * r1, cy * r1);
      ctx.stroke();
    }
  } else if (id === "aura_sakura") {
    const g = ctx.createRadialGradient(0, 0, pr * 0.85, 0, 0, pr * 1.95);
    g.addColorStop(0, "rgba(249,168,212,0.24)");
    g.addColorStop(0.6, "rgba(244,114,182,0.10)");
    g.addColorStop(1, "rgba(244,114,182,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, pr * 1.95, 0, Math.PI * 2); ctx.fill();
    ctx.beginPath(); ctx.arc(0, 0, pr * 1.3, 0, Math.PI * 2);
    ctx.strokeStyle = "rgba(251,207,232,0.38)";
    ctx.lineWidth = Math.max(1.0 * invZoom, pr * 0.03);
    ctx.stroke();
    // 공전하는 벚꽃잎 12장
    const pl = Math.max(pr * 0.26, 2.6 * invZoom), pw = pl * 0.48;
    for (let k = 0; k < 12; k++) {
      const a = tClock * 0.75 + k * (Math.PI * 2 / 12);
      const dist = pr * (1.5 + Math.sin(tClock * 2.1 + k * 1.3) * 0.09) + pl * 0.4;
      ctx.save();
      ctx.translate(Math.cos(a) * dist, Math.sin(a) * dist);
      ctx.rotate(a + Math.PI / 2 + Math.sin(tClock * 1.5 + k) * 0.4);
      ctx.beginPath();
      ctx.moveTo(0, -pl);
      ctx.quadraticCurveTo(pw, 0, 0, pl);
      ctx.quadraticCurveTo(-pw, 0, 0, -pl);
      ctx.closePath();
      ctx.fillStyle = k % 3 === 0 ? "rgba(253,242,248,0.92)" : (k % 3 === 1 ? "rgba(249,168,212,0.88)" : "rgba(244,114,182,0.8)");
      ctx.fill();
      ctx.restore();
    }
    // 별가루 반짝임 10개
    for (let k = 0; k < 10; k++) {
      const a = -tClock * 1.3 + k * (Math.PI * 2 / 10);
      const rr = pr * (1.28 + (k % 3) * 0.13);
      const tw = 0.4 + 0.6 * Math.sin(tClock * 5 + k * 2.1) ** 2;
      ctx.fillStyle = "rgba(255,241,250," + (0.85 * tw).toFixed(3) + ")";
      ctx.beginPath(); ctx.arc(Math.cos(a) * rr, Math.sin(a) * rr, Math.max(0.9 * invZoom, pr * 0.035), 0, Math.PI * 2); ctx.fill();
    }
  } else if (id === "aura_void") {
    const g = ctx.createRadialGradient(0, 0, pr * 0.9, 0, 0, pr * 2.05);
    g.addColorStop(0, "rgba(76,29,149,0.34)");
    g.addColorStop(0.6, "rgba(30,27,75,0.14)");
    g.addColorStop(1, "rgba(15,23,42,0)");
    ctx.fillStyle = g;
    ctx.beginPath(); ctx.arc(0, 0, pr * 2.05, 0, Math.PI * 2); ctx.fill();
    // 공허의 고리 3겹 (회전 점선 아크)
    for (let k = 0; k < 3; k++) {
      const dir = k % 2 === 0 ? 1 : -1;
      const a0 = tClock * dir * (0.9 + k * 0.45);
      const rr = pr * (1.26 + k * 0.2) * (1 + Math.sin(tClock * 3 + k) * 0.02);
      const segs = 7 - k;
      ctx.strokeStyle = k === 0 ? "rgba(216,180,254,0.7)" : (k === 1 ? "rgba(139,92,246,0.62)" : "rgba(76,29,149,0.7)");
      ctx.lineWidth = Math.max(1.1 * invZoom, pr * (0.045 - k * 0.01));
      for (let s = 0; s < segs; s++) {
        const sA = a0 + s * (Math.PI * 2 / segs);
        ctx.beginPath(); ctx.arc(0, 0, rr, sA, sA + (Math.PI * 2 / segs) * 0.56); ctx.stroke();
      }
    }
    // 보이드 크라운 스파이크 7개
    const base = pr * 1.16;
    for (let k = 0; k < 7; k++) {
      const a = -tClock * 0.45 + k * (Math.PI * 2 / 7);
      const tip = base + Math.max(pr * 0.5, 4.5 * invZoom) * (1 + 0.14 * Math.sin(tClock * 3 + k * 2));
      ctx.beginPath();
      ctx.moveTo(Math.cos(a - 0.17) * base, Math.sin(a - 0.17) * base);
      ctx.lineTo(Math.cos(a) * tip, Math.sin(a) * tip);
      ctx.lineTo(Math.cos(a + 0.17) * base, Math.sin(a + 0.17) * base);
      ctx.closePath();
      ctx.fillStyle = k % 2 === 0 ? "rgba(139,92,246,0.9)" : "rgba(76,29,149,0.94)";
      ctx.fill();
      ctx.strokeStyle = "rgba(216,180,254,0.75)";
      ctx.lineWidth = Math.max(0.8 * invZoom, pr * 0.02);
      ctx.stroke();
    }
    // 공전하는 공허 구체 6개
    for (let k = 0; k < 6; k++) {
      const a = tClock * 1.5 + k * (Math.PI / 3);
      const rr = pr * 1.7;
      const ox = Math.cos(a) * rr, oy = Math.sin(a) * rr;
      const orb = Math.max(1.6 * invZoom, pr * 0.075);
      ctx.fillStyle = "rgba(2,6,23,0.92)";
      ctx.beginPath(); ctx.arc(ox, oy, orb, 0, Math.PI * 2); ctx.fill();
      ctx.strokeStyle = "rgba(167,139,250,0.8)";
      ctx.lineWidth = Math.max(0.8 * invZoom, orb * 0.32);
      ctx.stroke();
    }
  }
  ctx.restore();
}
