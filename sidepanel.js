function renderUI(state) {
  if (!state) return;

  if (state.playerEmail) {
    document.getElementById("userStatus").textContent = `已同步：${state.playerEmail}`;
    document.getElementById("loginBtn").textContent = "✅ 已連結 Drive";
  }

  const enabled = state.settings?.enabled !== false;
  const toggleBtn = document.getElementById("toggleEnableBtn");
  toggleBtn.className = enabled ? "btn active" : "btn danger";
  toggleBtn.textContent = enabled ? "● 顯示企鵝中（點擊隱藏）" : "○ 已隱藏企鵝（點擊開啟）";

  const maxCount = state.settings?.maxCount || 12;
  document.querySelectorAll(".density-btn").forEach((btn) => {
    btn.classList.toggle("active", Number(btn.dataset.count) === maxCount);
  });

  const list = state.sanctuary || [];
  const crownTotal = list.filter((p) => p.isCrowned || p.speciesId === "crowned").length;
  document.getElementById("totalCount").textContent = list.length;
  document.getElementById("crownCount").textContent = crownTotal;

  const ownedSpeciesSet = new Set(list.map((p) => p.speciesId));
  const badgesEl = document.getElementById("speciesBadges");
  badgesEl.innerHTML = "";

  Object.values(PENGUIN_ENGINE.SPECIES_CATALOG).forEach((spec) => {
    const badge = document.createElement("span");
    const unlocked = ownedSpeciesSet.has(spec.speciesId);
    badge.className = `species-badge ${unlocked ? "unlocked" : ""}`;
    badge.textContent = unlocked ? `✓ ${spec.name}` : `? ${spec.name}`;
    badgesEl.appendChild(badge);
  });

  const listEl = document.getElementById("sanctuaryList");
  listEl.innerHTML = "";

  if (list.length === 0) {
    listEl.innerHTML = `<div class="hint" style="padding:6px;">尚未捕捉企鵝，快把滑鼠移到網頁上的企鵝點擊捕捉吧！</div>`;
    return;
  }

  list.forEach((penguin) => {
    const stars = "★".repeat(penguin.rarity) + "☆".repeat(5 - penguin.rarity);
    const cardClass = penguin.isMythic
      ? "ningen"
      : penguin.speciesId === "aurora_yeti"
      ? "aurora"
      : penguin.isCrowned
      ? "crowned"
      : "";

    const card = document.createElement("div");
    card.className = `penguin-card ${cardClass}`;
    card.innerHTML = `
      <div style="display:flex; justify-content:space-between; color:${penguin.color}; font-weight:bold; font-size:11px;">
        <span>${penguin.name}</span>
        <span style="color:#facc15;">${stars}</span>
      </div>
      <div class="ascii-preview" style="color:${penguin.color};">${penguin.asciiArt.join("\n")}</div>
      <div class="hint" style="font-size:10px;">來源：${penguin.caughtFrom} (${penguin.caughtDate})</div>
      <div class="card-actions">
        <button class="btn copy-btn">📋 複製</button>
        <button class="btn danger release-btn">❄️ 放生</button>
      </div>
    `;

    card.querySelector(".copy-btn").addEventListener("click", () => {
      navigator.clipboard.writeText(penguin.asciiArt.join("\n"));
      const btn = card.querySelector(".copy-btn");
      btn.textContent = "✅ 已複製";
      setTimeout(() => (btn.textContent = "📋 複製"), 1200);
    });

    card.querySelector(".release-btn").addEventListener("click", () => {
      chrome.runtime.sendMessage({ type: "RELEASE_PENGUIN", id: penguin.id }, (res) => {
        if (res?.state) renderUI(res.state);
      });
    });

    listEl.appendChild(card);
  });
}

async function refreshActiveTabInfo() {
  const infoEl = document.getElementById("tabBiomeInfo");
  try {
    const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
    if (!tab || !tab.url) {
      infoEl.textContent = "無法偵測當前分頁";
      return;
    }
    const urlObj = new URL(tab.url);
    const biome = PENGUIN_ENGINE.detectPolarBiome(urlObj.hostname);
    const specialCheck = PENGUIN_ENGINE.isSpecialSanctuaryUrl(tab.url);

    let extraHint = "一般網頁：全螢幕出現 5 種極地企鵝 + 5% 皇冠王";
    if (urlObj.hostname === "drive.google.com") {
      extraHint = "Google Drive 首頁：正在展示你的個人雲端企鵝樂園！";
    } else if (specialCheck.isTh0rnlin) {
      extraHint = "✨ th0rnlin.github.io 聖域：極光雪怪企鵝(5%) 與傳說南極人(5%) 已啟用！";
    } else if (specialCheck.isGoogleHome) {
      extraHint = "✨ Google 首頁聖域：極光雪怪企鵝(5%) 已啟用！";
    }

    infoEl.innerHTML = `
      <div>網址：<span style="color:#e0f2fe;">${urlObj.hostname}</span></div>
      <div>海域：<span style="color:${biome.color};">${biome.name}</span></div>
      <div style="margin-top:3px; color:#fde047;">${extraHint}</div>
    `;
  } catch {
    infoEl.textContent = "系統頁面（無企鵝出沒）";
  }
}

chrome.runtime.sendMessage({ type: "GET_STATE" }, (res) => {
  if (res?.state) renderUI(res.state);
});

refreshActiveTabInfo();

chrome.runtime.onMessage.addListener((msg) => {
  if (msg.type === "STATE_UPDATED") renderUI(msg.state);
});

document.getElementById("loginBtn").addEventListener("click", () => {
  const btn = document.getElementById("loginBtn");
  btn.textContent = "⏳ 連接中...";
  chrome.runtime.sendMessage({ type: "GOOGLE_LOGIN" }, (res) => {
    if (res?.ok) {
      renderUI(res.state);
    } else {
      alert("登入失敗，請確認 manifest.json 的 client_id 已正確設定：\n" + (res?.error || ""));
      btn.textContent = "🔑 綁定 Google Drive";
    }
  });
});

document.getElementById("openDriveBtn").addEventListener("click", () => {
  chrome.tabs.create({ url: "https://drive.google.com/drive/my-drive" });
});

document.getElementById("toggleEnableBtn").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "GET_STATE" }, (res) => {
    const currentEnabled = res?.state?.settings?.enabled !== false;
    chrome.runtime.sendMessage(
      { type: "UPDATE_SETTINGS", settings: { enabled: !currentEnabled } },
      (updateRes) => {
        if (updateRes?.state) renderUI(updateRes.state);
      }
    );
  });
});

document.querySelectorAll(".density-btn").forEach((btn) => {
  btn.addEventListener("click", () => {
    const maxCount = Number(btn.dataset.count);
    chrome.runtime.sendMessage(
      { type: "UPDATE_SETTINGS", settings: { maxCount } },
      (res) => {
        if (res?.state) renderUI(res.state);
      }
    );
  });
});

document.getElementById("clearScreenBtn").addEventListener("click", () => {
  chrome.runtime.sendMessage({ type: "CLEAR_ACTIVE_TAB_PENGUINS" });
});