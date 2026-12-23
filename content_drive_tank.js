// 專屬 Google Drive 首頁（drive.google.com）的「雲端企鵝樂園」展示層
(() => {
  if (document.getElementById("ascii-drive-penguin-sanctuary")) return;

  const canvas = document.createElement("canvas");
  canvas.id = "ascii-drive-penguin-sanctuary";
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    zIndex: "9998",
    pointerEvents: "none"
  });
  document.body.appendChild(canvas);

  const hud = document.createElement("div");
  Object.assign(hud.style, {
    position: "fixed",
    bottom: "16px",
    right: "20px",
    zIndex: "9999",
    background: "rgba(9, 13, 22, 0.88)",
    border: "1px solid #38bdf8",
    color: "#38bdf8",
    fontFamily: '"Courier New", Consolas, monospace',
    fontSize: "12px",
    padding: "8px 12px",
    borderRadius: "6px",
    boxShadow: "0 4px 12px rgba(0,0,0,0.4)",
    display: "flex",
    alignItems: "center",
    gap: "10px"
  });
  hud.innerHTML = `
    <span id="driveSanctuaryStatus">🐧 Drive 企鵝樂園載入中...</span>
    <button id="toggleDriveInteract" style="background:#0284c7; color:#fff; border:none; padding:4px 8px; border-radius:4px; cursor:pointer; font-family:inherit;">
      切換檢視/餵小魚模式
    </button>
  `;
  document.body.appendChild(hud);

  let interactiveMode = false;
  const toggleBtn = document.getElementById("toggleDriveInteract");
  toggleBtn.addEventListener("click", () => {
    interactiveMode = !interactiveMode;
    canvas.style.pointerEvents = interactiveMode ? "auto" : "none";
    canvas.style.background = interactiveMode ? "rgba(6, 15, 28, 0.42)" : "transparent";
    toggleBtn.textContent = interactiveMode ? "✅ 返回 Drive 操作模式" : "切換檢視/餵小魚模式";
    toggleBtn.style.background = interactiveMode ? "#059669" : "#0284c7";
  });

  const ctx = canvas.getContext("2d");
  let width = (canvas.width = window.innerWidth);
  let height = (canvas.height = window.innerHeight);

  let sceneryItems = [];
  const IGLOO_ART = [
    "   _..---.._   ",
    " .'  _   _  '. ",
    "/   |_| |_|   \\",
    "|     .-.     |",
    "|____|   |____|"
  ];
  const PINE_ART = [
    "     *    ",
    "    /.\\   ",
    "   /.' \\  ",
    "  /. ' .\\ ",
    "    |_|   "
  ];

  function buildDriveScenery() {
    sceneryItems = [];
    const slots = [0.12, 0.32, 0.52, 0.72, 0.88];
    slots.forEach((ratio, idx) => {
      sceneryItems.push({
        type: idx % 2 === 0 ? "igloo" : "pine",
        x: width * ratio - 50
      });
    });
  }
  buildDriveScenery();

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    buildDriveScenery();
  });

  let sanctuaryPenguins = [];
  let snowflakes = [];
  let specialParticles = [];
  let fishTreats = [];
  let selectedPenguinInfo = null;

  for (let i = 0; i < 30; i++) {
    snowflakes.push({
      x: Math.random() * width,
      y: Math.random() * height,
      vy: 0.4 + Math.random() * 0.5,
      char: Math.random() < 0.5 ? "·" : "*",
      phase: Math.random() * Math.PI * 2
    });
  }

  function assignRandomWalk(p) {
    const angle = Math.random() * Math.PI * 2;
    const speed = 0.28 + Math.random() * 0.45;
    p.vx = Math.cos(angle) * speed;
    p.vy = Math.sin(angle) * speed;
    if (Math.abs(p.vx) > 0.05) {
      p.dir = p.vx >= 0 ? 1 : -1;
    }
  }

  function loadSanctuaryFromState(state) {
    const savedList = state?.sanctuary || [];
    const crownCount = savedList.filter((p) => p.isCrowned || p.speciesId === "crowned").length;
    document.getElementById("driveSanctuaryStatus").textContent =
      `🐧 Google Drive 企鵝樂園 (${savedList.length} 隻收藏 | 👑 ${crownCount})`;

    const existingMap = new Map(sanctuaryPenguins.map((p) => [p.data.id, p]));
    sanctuaryPenguins = savedList.map((penguin) => {
      if (existingMap.has(penguin.id)) return existingMap.get(penguin.id);
      const ent = {
        data: penguin,
        x: 100 + Math.random() * (width - 200),
        y: 110 + Math.random() * (height - 200),
        vx: 0,
        vy: 0,
        dir: Math.random() < 0.5 ? 1 : -1,
        wanderTimer: 60 + Math.floor(Math.random() * 140),
        pauseTimer: 0,
        slideTimer: 0,
        happyTimer: 0,
        phase: Math.random() * Math.PI * 2
      };
      assignRandomWalk(ent);
      return ent;
    });
  }

  chrome.runtime.sendMessage({ type: "GET_STATE" }, (res) => {
    if (res?.state) loadSanctuaryFromState(res.state);
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "STATE_UPDATED") loadSanctuaryFromState(msg.state);
  });

  canvas.addEventListener("click", (e) => {
    if (!interactiveMode) return;
    const cx = e.clientX;
    const cy = e.clientY;

    for (const p of sanctuaryPenguins) {
      if (Math.hypot(p.x - cx, p.y - cy) < 62) {
        selectedPenguinInfo = { penguin: p.data, x: cx, y: cy, timer: 240 };
        return;
      }
    }
    fishTreats.push({ x: cx, y: cy, life: 320 });
  });

  function renderDriveSanctuary() {
    ctx.clearRect(0, 0, width, height);
    ctx.font = 'bold 12px "Courier New", Consolas, monospace';

    for (const item of sceneryItems) {
      if (item.type === "igloo") {
        ctx.fillStyle = "rgba(186, 230, 253, 0.5)";
        IGLOO_ART.forEach((line, idx) => {
          ctx.fillText(line, item.x, height - (IGLOO_ART.length - idx) * 13 - 4);
        });
      } else {
        ctx.fillStyle = "rgba(52, 211, 153, 0.5)";
        PINE_ART.forEach((line, idx) => {
          ctx.fillText(line, item.x, height - (PINE_ART.length - idx) * 13 - 4);
        });
      }
    }

    ctx.fillStyle = "rgba(224, 242, 254, 0.7)";
    for (const s of snowflakes) {
      s.phase += 0.04;
      s.y += s.vy;
      s.x += Math.sin(s.phase) * 0.35;
      if (s.y > height) {
        s.y = -10;
        s.x = Math.random() * width;
      }
      ctx.fillText(s.char, s.x, s.y);
    }

    for (let i = specialParticles.length - 1; i >= 0; i--) {
      const sp = specialParticles[i];
      sp.y -= 0.25;
      sp.life--;
      ctx.fillStyle = sp.color;
      ctx.fillText(sp.char, sp.x, sp.y);
      if (sp.life <= 0) specialParticles.splice(i, 1);
    }

    if (sanctuaryPenguins.length === 0) {
      ctx.fillStyle = "rgba(56, 189, 248, 0.7)";
      ctx.fillText(
        "你的 Google Drive 企鵝樂園目前是空的 — 快去網頁上把滑鼠移到企鵝身上用手套捕捉吧！",
        width / 2 - 280,
        height - 75
      );
    }

    for (let i = fishTreats.length - 1; i >= 0; i--) {
      const f = fishTreats[i];
      f.life--;
      ctx.fillStyle = "#fde047";
      ctx.fillText("><*>", f.x - 14, f.y);
      if (f.life <= 0) fishTreats.splice(i, 1);
    }

    for (const p of sanctuaryPenguins) {
      p.phase += 0.08;
      if (p.slideTimer > 0) p.slideTimer--;
      if (p.happyTimer > 0) p.happyTimer--;

      if (p.data.isMythic && Math.random() < 0.25) {
        specialParticles.push({
          x: p.x + (Math.random() - 0.5) * 56,
          y: p.y + (Math.random() - 0.5) * 32,
          char: Math.random() < 0.5 ? "✦" : "°",
          color: "#ff2e93",
          life: 48
        });
      } else if (p.data.speciesId === "aurora_yeti" && Math.random() < 0.25) {
        specialParticles.push({
          x: p.x + (Math.random() - 0.5) * 44,
          y: p.y + (Math.random() - 0.5) * 28,
          char: Math.random() < 0.5 ? "❄" : "*",
          color: "#00f5d4",
          life: 48
        });
      }

      if (fishTreats.length > 0) {
        const target = fishTreats[0];
        const dx = target.x - p.x;
        const dy = target.y - p.y;
        p.dir = dx >= 0 ? 1 : -1;
        p.pauseTimer = 0;
        if (!p.data.isMythic) p.slideTimer = 20;
        p.x += Math.sign(dx) * 1.3;
        p.y += Math.sign(dy) * 0.8;
        if (Math.hypot(dx, dy) < 22) {
          target.life -= 80;
          p.happyTimer = 100;
        }
      } else if (p.pauseTimer > 0) {
        p.pauseTimer--;
        if (!p.data.isMythic && p.pauseTimer % 35 === 0 && Math.random() < 0.5) p.dir *= -1;
      } else {
        p.wanderTimer--;
        if (p.wanderTimer <= 0) {
          if (Math.random() < 0.22) {
            p.pauseTimer = 45 + Math.floor(Math.random() * 75);
          } else {
            assignRandomWalk(p);
          }
          p.wanderTimer = 70 + Math.floor(Math.random() * 140);
        }

        p.x += p.vx;
        p.y += p.vy;

        if (p.x < 70) { p.x = 70; p.vx = Math.abs(p.vx); p.dir = 1; }
        if (p.x > width - 70) { p.x = width - 70; p.vx = -Math.abs(p.vx); p.dir = -1; }
        if (p.y < 80) { p.y = 80; p.vy = Math.abs(p.vy); }
        if (p.y > height - 70) { p.y = height - 70; p.vy = -Math.abs(p.vy); }
      }

      let art = p.data.asciiArt;
      if (p.data.isMythic) {
        art = p.dir === -1 ? PENGUIN_ENGINE.flipAsciiArt(p.data.asciiArt) : p.data.asciiArt;
      } else if (p.slideTimer > 0) {
        art = p.dir === 1
          ? PENGUIN_ENGINE.BELLY_SLIDE_ART
          : PENGUIN_ENGINE.flipAsciiArt(PENGUIN_ENGINE.BELLY_SLIDE_ART);
      }

      const waddleY = p.data.isMythic
        ? p.y + Math.sin(p.phase * 0.5) * 4
        : p.slideTimer > 0 || p.pauseTimer > 0
        ? p.y
        : p.y + Math.abs(Math.sin(p.phase)) * -3;

      ctx.fillStyle = p.data.color;

      if (p.data.isMythic || p.data.speciesId === "aurora_yeti" || p.data.isCrowned) {
        ctx.shadowColor = p.data.color;
        ctx.shadowBlur = p.data.isMythic ? 16 : 11;
      }

      const offsetX = p.data.isMythic ? 68 : 28;
      art.forEach((line, idx) => {
        ctx.fillText(line, p.x - offsetX, waddleY + (idx - art.length / 2) * 13);
      });
      ctx.shadowBlur = 0;

      if (p.happyTimer > 0) {
        ctx.fillStyle = "#f472b6";
        ctx.fillText("<3", p.x - 4, waddleY - 22);
      }
    }

    if (selectedPenguinInfo && selectedPenguinInfo.timer > 0) {
      selectedPenguinInfo.timer--;
      const { penguin, x, y } = selectedPenguinInfo;
      const boxX = Math.min(width - 260, Math.max(20, x));
      const boxY = Math.min(height - 110, Math.max(20, y - 80));

      ctx.fillStyle = "rgba(9, 13, 22, 0.92)";
      ctx.fillRect(boxX, boxY, 245, 82);
      ctx.strokeStyle = penguin.color;
      ctx.strokeRect(boxX, boxY, 245, 82);

      ctx.fillStyle = "#fff";
      ctx.font = 'bold 12px "Courier New", monospace';
      ctx.fillText(`${penguin.name} | ${"★".repeat(penguin.rarity)}`, boxX + 10, boxY + 20);
      ctx.fillStyle = "#94a3b8";
      ctx.fillText(`捕獲冰原: ${penguin.caughtFrom}`, boxX + 10, boxY + 42);
      ctx.fillText(`捕獲日期: ${penguin.caughtDate}`, boxX + 10, boxY + 62);
    }

    requestAnimationFrame(renderDriveSanctuary);
  }

  renderDriveSanctuary();
})();