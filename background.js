// 背景核心：管理企鵝樂園存檔、顯示設定開關、Google OAuth 驗證與 Google Drive JSON 同步
const SAVE_FILE_NAME = "[ASCII_Penguin]_SaveData.json";

const DEFAULT_SAVE_DATA = {
  version: "1.1",
  playerEmail: "",
  lastUpdated: new Date().toISOString(),
  settings: {
    enabled: true,
    maxCount: 12
  },
  sanctuary: []
};

let cachedState = null;
let driveFileId = null;

chrome.sidePanel
  .setPanelBehavior({ openPanelOnActionClick: true })
  .catch((err) => console.error("SidePanel Error:", err));

async function getState() {
  if (cachedState) return cachedState;
  const res = await chrome.storage.local.get(["asciiPenguinSave"]);
  if (res.asciiPenguinSave && Array.isArray(res.asciiPenguinSave.sanctuary)) {
    cachedState = {
      ...DEFAULT_SAVE_DATA,
      ...res.asciiPenguinSave,
      settings: {
        ...DEFAULT_SAVE_DATA.settings,
        ...(res.asciiPenguinSave.settings || {})
      }
    };
  } else {
    cachedState = JSON.parse(JSON.stringify(DEFAULT_SAVE_DATA));
    await chrome.storage.local.set({ asciiPenguinSave: cachedState });
  }
  return cachedState;
}

async function saveState(newState, syncCloud = true) {
  newState.lastUpdated = new Date().toISOString();
  cachedState = newState;
  await chrome.storage.local.set({ asciiPenguinSave: cachedState });

  chrome.runtime.sendMessage({ type: "STATE_UPDATED", state: cachedState }).catch(() => {});
  const tabs = await chrome.tabs.query({});
  for (const tab of tabs) {
    if (tab.id) {
      chrome.tabs.sendMessage(tab.id, { type: "STATE_UPDATED", state: cachedState }).catch(() => {});
    }
  }

  if (syncCloud && cachedState.playerEmail) {
    syncToGoogleDrive(cachedState).catch((err) => console.warn("Drive sync skipped:", err));
  }
}

function getAuthToken(interactive = false) {
  return new Promise((resolve, reject) => {
    chrome.identity.getAuthToken({ interactive }, (token) => {
      if (chrome.runtime.lastError || !token) {
        reject(chrome.runtime.lastError || new Error("No auth token"));
      } else {
        resolve(token);
      }
    });
  });
}

async function fetchUserEmail(token) {
  const res = await fetch("https://www.googleapis.com/oauth2/v2/userinfo", {
    headers: { Authorization: `Bearer ${token}` }
  });
  if (!res.ok) throw new Error("Failed to fetch user info");
  const data = await res.json();
  return data.email;
}

async function findOrCreateDriveFile(token, initialData) {
  const query = encodeURIComponent(`name='${SAVE_FILE_NAME}' and trashed=false`);
  const searchRes = await fetch(
    `https://www.googleapis.com/drive/v3/files?q=${query}&fields=files(id,name)`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const searchJson = await searchRes.json();

  if (searchJson.files && searchJson.files.length > 0) {
    driveFileId = searchJson.files[0].id;
    const fileRes = await fetch(
      `https://www.googleapis.com/drive/v3/files/${driveFileId}?alt=media`,
      { headers: { Authorization: `Bearer ${token}` } }
    );
    if (fileRes.ok) {
      return await fileRes.json();
    }
  }

  const metadata = { name: SAVE_FILE_NAME, mimeType: "application/json" };
  const boundary = "-------314159265358979323846";
  const body =
    `\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(metadata) +
    `\r\n--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n` +
    JSON.stringify(initialData, null, 2) +
    `\r\n--${boundary}--`;

  const createRes = await fetch(
    "https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id",
    {
      method: "POST",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": `multipart/related; boundary="${boundary}"`
      },
      body
    }
  );
  const createJson = await createRes.json();
  driveFileId = createJson.id;
  return initialData;
}

async function syncToGoogleDrive(data) {
  let token;
  try {
    token = await getAuthToken(false);
  } catch {
    return;
  }

  if (!driveFileId) {
    await findOrCreateDriveFile(token, data);
  }

  const res = await fetch(
    `https://www.googleapis.com/upload/drive/v3/files/${driveFileId}?uploadType=media`,
    {
      method: "PATCH",
      headers: {
        Authorization: `Bearer ${token}`,
        "Content-Type": "application/json"
      },
      body: JSON.stringify(data, null, 2)
    }
  );

  if (res.status === 401) {
    chrome.identity.removeCachedAuthToken({ token }, async () => {
      await syncToGoogleDrive(data);
    });
  }
}

chrome.runtime.onMessage.addListener((msg, sender, sendResponse) => {
  (async () => {
    const state = await getState();

    if (msg.type === "GET_STATE") {
      sendResponse({ state });
    } else if (msg.type === "GOOGLE_LOGIN") {
      try {
        const token = await getAuthToken(true);
        const email = await fetchUserEmail(token);
        state.playerEmail = email;
        const cloudData = await findOrCreateDriveFile(token, state);
        if (!Array.isArray(cloudData.sanctuary)) cloudData.sanctuary = [];

        const mergedIds = new Set(cloudData.sanctuary.map((p) => p.id));
        for (const localPenguin of state.sanctuary) {
          if (!mergedIds.has(localPenguin.id)) {
            cloudData.sanctuary.push(localPenguin);
          }
        }
        cloudData.playerEmail = email;
        cloudData.settings = state.settings;
        await saveState(cloudData, true);
        sendResponse({ ok: true, state: cloudData });
      } catch (err) {
        sendResponse({ ok: false, error: err.message });
      }
    } else if (msg.type === "UPDATE_SETTINGS") {
      state.settings = {
        ...state.settings,
        ...msg.settings
      };
      await saveState(state, false);
      sendResponse({ ok: true, state });
    } else if (msg.type === "CLEAR_ACTIVE_TAB_PENGUINS") {
      const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (activeTab && activeTab.id) {
        chrome.tabs.sendMessage(activeTab.id, { type: "CLEAR_SCREEN_PENGUINS" }).catch(() => {});
      }
      sendResponse({ ok: true });
    } else if (msg.type === "CATCH_PENGUIN") {
      const penguin = msg.penguin;
      penguin.caughtFrom = msg.domain || "未知冰原";
      penguin.caughtDate = new Date().toLocaleDateString("zh-TW");
      state.sanctuary.unshift(penguin);
      await saveState(state, true);
      sendResponse({ ok: true, state });
    } else if (msg.type === "RELEASE_PENGUIN") {
      const idx = state.sanctuary.findIndex((p) => p.id === msg.id);
      if (idx !== -1) {
        state.sanctuary.splice(idx, 1);
        await saveState(state, true);
      }
      sendResponse({ ok: true, state });
    }
  })();
  return true;
});