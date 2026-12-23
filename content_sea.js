// 全網頁與 Google 首頁生態引擎（隨機漫步移動、定期汰換刷新、南極人與極光雪怪企鵝專屬特效、自動捕撈手套）
(() => {
  if (document.getElementById("ascii-penguin-sea-canvas")) return;

  const host = window.location.hostname.toLowerCase();
  const siteFlags = PENGUIN_ENGINE.isSpecialSanctuaryUrl(window.location.href);
  const isGoogleHome = siteFlags.isGoogleHome;
  const biome = isGoogleHome ? { id: "all", name: "極地全物種聖域" } : PENGUIN_ENGINE.detectPolarBiome(host);

  const canvas = document.createElement("canvas");
  canvas.id = "ascii-penguin-sea-canvas";
  Object.assign(canvas.style, {
    position: "fixed",
    inset: "0",
    width: "100vw",
    height: "100vh",
    zIndex: "2147483645",
    pointerEvents: "none",
    background: "transparent"
  });
  document.body.appendChild(canvas);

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

  function buildPolarScenery() {
    sceneryItems = [];
    if (!isGoogleHome) return;

    const slots = [0.12, 0.28, 0.50, 0.72, 0.88];
    slots.forEach((ratio, idx) => {
      sceneryItems.push({
        type: idx % 2 === 0 ? "igloo" : "pine",
        x: width * ratio - 50
      });
    });
  }
  buildPolarScenery();

  window.addEventListener("resize", () => {
    width = canvas.width = window.innerWidth;
    height = canvas.height = window.innerHeight;
    buildPolarScenery();
  });

  const GRID_COLS = 4;
  const GRID_ROWS = 3;

  function getSparsestCellPosition(entities) {
    const counts = new Array(GRID_COLS * GRID_ROWS).fill(0);
    const cellW = width / GRID_COLS;
    const cellH = height / GRID_ROWS;

    for (const ent of entities) {
      const c = Math.min(GRID_COLS - 1, Math.max(0, Math.floor(ent.x / cellW)));
      const r = Math.min(GRID_ROWS - 1, Math.max(0, Math.floor(ent.y / cellH)));
      counts[r * GRID_COLS + c]++;
    }

    const minCount = Math.min(...counts);
    const candidates = [];
    counts.forEach((cnt, idx) => {
      if (cnt === minCount) candidates.push(idx);
    });

    const chosen = candidates[Math.floor(Math.random() * candidates.length)];
    const col = chosen % GRID_COLS;
    const row = Math.floor(chosen / GRID_COLS);

    const padX = 55;
    const padY = 45;
    return {
      x: col * cellW + padX + Math.random() * Math.max(10, cellW - padX * 2),
      y: row * cellH + padY + Math.random() * Math.max(10, cellH - padY * 2)
    };
  }

  let settings = { enabled: true, maxCount: 12 };
  let penguins = [];
  let snowflakes = [];
  let specialParticles = [];
  let floatingTexts = [];
  let mouseX = -999;
  let mouseY = -999;
  let isGloveActive = false;
  let hoveredPenguin = null;

  function assignRandomVelocity(p, speedScale = 1.0) {
    const angle = Math.random() * Math.PI * 2;
    const baseSpeed = (0.28 + Math.random() * 0.48) * speedScale;
    p.vx = Math.cos(angle) * baseSpeed;
    p.vy = Math.sin(angle) * baseSpeed;
    if (Math.abs(p.vx) > 0.05) {
      p.dir = p.vx >= 0 ? 1 : -1;
    }
  }

  function createPenguinEntity(posOverride = null) {
    const data = PENGUIN_ENGINE.generatePenguin(biome.id, siteFlags);
    const pos = posOverride || getSparsestCellPosition(penguins);
    const entity = {
      data,
      x: pos.x,
      y: pos.y,
      vx: 0,
      vy: 0,
      dir: Math.random() < 0.5 ? 1 : -1,
      wanderTimer: 60 + Math.floor(Math.random() * 140),
      pauseTimer: 0,
      slideTimer: 0,
      paradeCooldown: 90,
      happyTimer: 0,
      phase: Math.random() * Math.PI * 2
    };
    assignRandomVelocity(entity);
    return entity;
  }

  function populatePenguins(targetCount) {
    if (!settings.enabled) {
      penguins = [];
      return;
    }
    while (penguins.length > targetCount) {
      penguins.pop();
    }
    while (penguins.length < targetCount) {
      const idx = penguins.length;
      const col = idx % GRID_COLS;
      const row = Math.floor(idx / GRID_COLS) % GRID_ROWS;
      const cellW = width / GRID_COLS;
      const cellH = height / GRID_ROWS;
      const pos = {
        x: col * cellW + 50 + Math.random() * Math.max(10, cellW - 100),
        y: row * cellH + 40 + Math.random() * Math.max(10, cellH - 80)
      };
      penguins.push(createPenguinEntity(pos));
    }
  }

  chrome.runtime.sendMessage({ type: "GET_STATE" }, (res) => {
    if (res?.state?.settings) {
      settings = res.state.settings;
    }
    populatePenguins(settings.maxCount);
  });

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg.type === "STATE_UPDATED" && msg.state?.settings) {
      settings = msg.state.settings;
      canvas.style.display = settings.enabled ? "block" : "none";
      populatePenguins(settings.maxCount);
    } else if (msg.type === "CLEAR_SCREEN_PENGUINS") {
      penguins = [];
      if (settings.enabled) {
        setTimeout(() => populatePenguins(settings.maxCount), 2500);
      }
    }
  });

  // 定期替換 1 隻常規企鵝，讓畫面生態持續流動（提高遇到 5% 特殊生物的機會）
  setInterval(() => {
    if (!settings.enabled || penguins.length === 0) return;
    const replaceableIndices = penguins
      .map((p, idx) => (!p.data.isMythic && !p.data.isSpecialLegend ? idx : -1))
      .filter((idx) => idx !== -1);
    if (replaceableIndices.length === 0) return;
    const pickIdx = replaceableIndices[Math.floor(Math.random() * replaceableIndices.length)];
    const oldPos = { x: penguins[pickIdx].x, y: penguins[pickIdx].y };
    penguins[pickIdx] = createPenguinEntity(oldPos);
  }, 9000);

  if (isGoogleHome) {
    for (let i = 0; i < 32; i++) {
      snowflakes.push({
        x: Math.random() * width,
        y: Math.random() * height,
        vy: 0.4 + Math.random() * 0.6,
        char: Math.random() < 0.5 ? "·" : "*",
        phase: Math.random() * Math.PI * 2
      });
    }
  }

  function addFloatingText(x, y, text, color = "#facc15") {
    floatingTexts.push({ x, y, text, color, life: 70 });
  }

  window.addEventListener("mousemove", (e) => {
    if (!settings.enabled) return;
    mouseX = e.clientX;
    mouseY = e.clientY;

    hoveredPenguin = null;
    for (const p of penguins) {
      const dist = Math.hypot(p.x - mouseX, p.y - mouseY);
      if (dist < 105 && p.slideTimer === 0) {
        if (p.data.isMythic) {
          p.slideTimer = 95;
          p.pauseTimer = 95;
          p.dir = mouseX >= p.x ? 1 : -1;
        } else {
          p.slideTimer = 85;
          p.pauseTimer = 0;
          const fleeAngle = Math.atan2(p.y - mouseY, p.x - mouseX) + (Math.random() - 0.5) * 0.6;
          p.vx = Math.cos(fleeAngle) * 1.1;
          p.vy = Math.sin(fleeAngle) * 1.1;
          p.dir = p.vx >= 0 ? 1 : -1;
        }
      }
      const hitRadius = p.data.isMythic ? 66 : 48;
      if (dist < hitRadius && !hoveredPenguin) {
        hoveredPenguin = p;
      }
    }

    isGloveActive = hoveredPenguin !== null;
    canvas.style.pointerEvents = isGloveActive ? "auto" : "none";
    canvas.style.cursor = isGloveActive ? "grab" : "default";
  });

  canvas.addEventListener("click", (e) => {
    if (!settings.enabled || !isGloveActive) return;
    const cx = e.clientX;
    const cy = e.clientY;

    for (let i = penguins.length - 1; i >= 0; i--) {
      const p = penguins[i];
      const hitRadius = p.data.isMythic ? 70 : 52;
      if (Math.hypot(p.x - cx, p.y - cy) < hitRadius) {
        if (Math.random() < p.data.baseCatchRate) {
          const caught = penguins.splice(i, 1)[0];
          const msgText = caught.data.isMythic
            ? "🤍 都市傳說捕獲！南極人 (Ningen)！"
            : caught.data.speciesId === "aurora_yeti"
            ? "❄️ 傳說捕獲！極光雪怪企鵝！"
            : caught.data.isCrowned
            ? "👑 奇蹟捕獲！皇冠企鵝王！"
            : `🧤 成功捕獲 ${caught.data.name}！`;
          addFloatingText(caught.x, caught.y - 16, msgText, caught.data.color);

          chrome.runtime.sendMessage({
            type: "CATCH_PENGUIN",
            penguin: caught.data,
            domain: host
          });

          setTimeout(() => {
            if (settings.enabled && penguins.length < settings.maxCount) {
              penguins.push(createPenguinEntity());
            }
          }, 1800);
        } else {
          if (!p.data.isMythic) {
            p.slideTimer = 100;
            p.dir = p.x < cx ? -1 : 1;
          }
          const failMsg = p.data.isMythic
            ? "🌫️ 南極人潛入深海迷霧中了！(5% 機率)"
            : p.data.speciesId === "aurora_yeti"
            ? "❄️ 極光雪怪企鵝融進極光裡了！(15% 機率)"
            : p.data.isCrowned
            ? "💨 皇冠企鵝王滑走了！(5% 機率)"
            : "💨 滑肚子溜走了！";
          addFloatingText(p.x, p.y - 16, failMsg, "#f87171");
        }
        break;
      }
    }
  });

  function updateAndDraw() {
    ctx.clearRect(0, 0, width, height);
    if (!settings.enabled) {
      requestAnimationFrame(updateAndDraw);
      return;
    }

    ctx.font = 'bold 12px "Courier New", Consolas, monospace';

    if (isGoogleHome) {
      for (const item of sceneryItems) {
        if (item.type === "igloo") {
          ctx.fillStyle = "rgba(186, 230, 253, 0.55)";
          IGLOO_ART.forEach((line, idx) => {
            ctx.fillText(line, item.x, height - (IGLOO_ART.length - idx) * 13 - 4);
          });
        } else {
          ctx.fillStyle = "rgba(52, 211, 153, 0.55)";
          PINE_ART.forEach((line, idx) => {
            ctx.fillText(line, item.x, height - (PINE_ART.length - idx) * 13 - 4);
          });
        }
      }

      ctx.fillStyle = "rgba(224, 242, 254, 0.75)";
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
    }

    // 特殊生物專屬粒子（南極人：洋紅星霧；極光雪怪企鵝：薄荷青冰晶）
    for (let i = specialParticles.length - 1; i >= 0; i--) {
      const sp = specialParticles[i];
      sp.y -= 0.25;
      sp.life--;
      ctx.fillStyle = sp.color;
      ctx.fillText(sp.char, sp.x, sp.y);
      if (sp.life <= 0) specialParticles.splice(i, 1);
    }

    for (let i = 0; i < penguins.length; i++) {
      const p = penguins[i];
      p.phase += 0.09;
      if (p.slideTimer > 0) p.slideTimer--;
      if (p.paradeCooldown > 0) p.paradeCooldown--;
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

      if (p.pauseTimer > 0) {
        p.pauseTimer--;
        if (!p.data.isMythic && p.pauseTimer % 35 === 0 && Math.random() < 0.5) {
          p.dir *= -1;
        }
      } else {
        p.wanderTimer--;
        if (p.wanderTimer <= 0 && p.slideTimer === 0) {
          const actionRoll = Math.random();
          if (actionRoll < 0.22) {
            p.pauseTimer = 45 + Math.floor(Math.random() * 75);
            p.wanderTimer = 80 + Math.floor(Math.random() * 120);
          } else if (actionRoll < 0.34 && !p.data.isMythic) {
            p.slideTimer = 55;
            assignRandomVelocity(p, 1.4);
            p.wanderTimer = 90 + Math.floor(Math.random() * 120);
          } else {
            assignRandomVelocity(p, 1.0);
            p.wanderTimer = 70 + Math.floor(Math.random() * 150);
          }
        }

        const speedMult = p.slideTimer > 0 && !p.data.isMythic ? 1.8 : 1.0;
        p.x += p.vx * speedMult;
        p.y += p.vy * speedMult;
      }

      const padX = 60;
      const padY = 48;
      if (p.x < padX) {
        p.x = padX;
        p.vx = Math.abs(p.vx);
        p.dir = 1;
      } else if (p.x > width - padX) {
        p.x = width - padX;
        p.vx = -Math.abs(p.vx);
        p.dir = -1;
      }
      if (p.y < padY) {
        p.y = padY;
        p.vy = Math.abs(p.vy);
      } else if (p.y > height - padY) {
        p.y = height - padY;
        p.vy = -Math.abs(p.vy);
      }

      if (isGoogleHome && p.data.speciesId === "emperor" && p.paradeCooldown === 0) {
        for (const other of penguins) {
          if (other !== p && other.data.speciesId === "chick" && Math.hypot(p.x - other.x, p.y - other.y) < 55) {
            p.paradeCooldown = 220;
            p.happyTimer = 100;
            other.happyTimer = 100;
            other.vx = p.vx;
            other.vy = p.vy;
            other.dir = p.dir;
            addFloatingText(other.x, other.y - 16, "♪ <3", "#f472b6");
            break;
          }
        }
      }

      let artToDraw = p.data.asciiArt;
      if (p.data.isMythic) {
        const baseMythicArt = p.slideTimer > 0 ? PENGUIN_ENGINE.NINGEN_WAVE_ART : p.data.asciiArt;
        artToDraw = p.dir === -1 ? PENGUIN_ENGINE.flipAsciiArt(baseMythicArt) : baseMythicArt;
      } else if (p.slideTimer > 0) {
        artToDraw = p.dir === 1
          ? PENGUIN_ENGINE.BELLY_SLIDE_ART
          : PENGUIN_ENGINE.flipAsciiArt(PENGUIN_ENGINE.BELLY_SLIDE_ART);
      }

      const isMoving = p.pauseTimer === 0;
      const waddleY = p.data.isMythic
        ? p.y + Math.sin(p.phase * 0.5) * 4
        : p.slideTimer > 0 || !isMoving
        ? p.y
        : p.y + Math.abs(Math.sin(p.phase)) * -3;

      ctx.fillStyle = p.data.color;

      if (p.data.isMythic || p.data.speciesId === "aurora_yeti" || p.data.isCrowned) {
        ctx.shadowColor = p.data.color;
        ctx.shadowBlur = p.data.isMythic ? 16 : 11;
      }

      const offsetX = p.data.isMythic ? 68 : 28;
      artToDraw.forEach((line, rowIdx) => {
        ctx.fillText(line, p.x - offsetX, waddleY + (rowIdx - artToDraw.length / 2) * 12);
      });
      ctx.shadowBlur = 0;

      if (p.slideTimer > 0) {
        ctx.fillStyle = p.data.color;
        ctx.fillText(p.data.isMythic ? "?" : "!", p.x, waddleY - (p.data.isMythic ? 44 : 18));
      } else if (p.happyTimer > 0) {
        ctx.fillStyle = "#f472b6";
        ctx.fillText("<3", p.x - 4, waddleY - 22);
      }

      if (hoveredPenguin === p) {
        ctx.strokeStyle = p.data.color;
        ctx.setLineDash([3, 3]);
        const boxW = p.data.isMythic ? 150 : 76;
        const boxH = p.data.isMythic ? 88 : 62;
        ctx.strokeRect(p.x - boxW / 2, waddleY - boxH / 2, boxW, boxH);
        ctx.setLineDash([]);
      }
    }

    if (isGloveActive && mouseX >= 0 && mouseY >= 0) {
      ctx.font = "16px sans-serif";
      ctx.fillText("🧤", mouseX + 8, mouseY + 6);
      ctx.font = 'bold 12px "Courier New", Consolas, monospace';
    }

    for (let i = floatingTexts.length - 1; i >= 0; i--) {
      const ft = floatingTexts[i];
      ft.y -= 0.45;
      ft.life--;
      ctx.fillStyle = ft.color;
      ctx.fillText(ft.text, ft.x - 45, ft.y);
      if (ft.life <= 0) floatingTexts.splice(i, 1);
    }

    requestAnimationFrame(updateAndDraw);
  }

  updateAndDraw();
})();