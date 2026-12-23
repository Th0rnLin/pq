// Classic ASCII 企鵝圖鑑庫（極光雪怪企鵝 5% / 傳說南極人 5% / 各自專屬色系 / 左右鏡像翻轉）
const PENGUIN_ENGINE = (() => {
  const SPECIES_CATALOG = {
    chick: {
      speciesId: "chick",
      name: "雛企鵝",
      rarity: 1,
      baseCatchRate: 0.90,
      weight: 34,
      specialOnly: false,
      art: [
        "   _.._   ",
        " .'o  o'. ",
        "(   <>   )",
        " 'm----m' "
      ]
    },
    adelie: {
      speciesId: "adelie",
      name: "阿德利企鵝",
      rarity: 2,
      baseCatchRate: 0.78,
      weight: 26,
      specialOnly: false,
      art: [
        "    _.._    ",
        "  .'o  o'.  ",
        " /   <>   \\ ",
        "(| (    ) |)",
        " \\_'----'_/ ",
        "   m    m   "
      ]
    },
    rockhopper: {
      speciesId: "rockhopper",
      name: "跳岩企鵝",
      rarity: 3,
      baseCatchRate: 0.70,
      weight: 16,
      specialOnly: false,
      art: [
        "  \\ _.._ /  ",
        "  ~.'o  o'.~ ",
        "  /   <>   \\ ",
        " (| (    ) |)",
        "  \\_'----'_/ ",
        "    m    m   "
      ]
    },
    scarf: {
      speciesId: "scarf",
      name: "圍巾企鵝",
      rarity: 3,
      baseCatchRate: 0.68,
      weight: 14,
      specialOnly: false,
      art: [
        "    _.._    ",
        "  .'o  o'.  ",
        " /   <>   \\ ",
        "(|[======]|)",
        " \\_'----'_/ ",
        "   m    m   "
      ]
    },
    emperor: {
      speciesId: "emperor",
      name: "皇帝企鵝",
      rarity: 4,
      baseCatchRate: 0.55,
      weight: 10,
      specialOnly: false,
      art: [
        "     _...._     ",
        "   .' o  o '.   ",
        "  /    <>    \\  ",
        " /  .-''''-.  \\ ",
        "(| /        \\ |)",
        "(| |        | |)",
        " \\_'-.____.-'_/ ",
        "   mm      mm   "
      ]
    },
    crowned: {
      speciesId: "crowned",
      name: "👑 皇冠企鵝王",
      rarity: 5,
      baseCatchRate: 0.05,
      weight: 0,
      isCrowned: true,
      specialOnly: false,
      customColor: "#facc15", // 專屬金黃色
      art: [
        "   .v.v.   ",
        "   |wWw|   ",
        "  .'o  o'. ",
        " /   <>   \\",
        "(| (    ) |)",
        " \\_'----'_/",
        "   m    m  "
      ]
    },
    aurora_yeti: {
      speciesId: "aurora_yeti",
      name: "❄️ 極光雪怪企鵝",
      rarity: 5,
      baseCatchRate: 0.15,
      weight: 0,
      isSpecialLegend: true,
      specialOnly: true,
      customColor: "#00f5d4", // 專屬極光薄荷青（與其他企鵝區分）
      art: [
        "    *  .v.  *   ",
        "   ~ .'o  o'. ~ ",
        "  ~ /   <>   \\ ~",
        " ~ (| (    ) |)~",
        " ~ (| (    ) |)~",
        "  ~ \\_'----'_/ ~",
        "     mm    mm   "
      ]
    },
    ningen: {
      speciesId: "ningen",
      name: "🤍 傳說南極人 (Ningen)",
      rarity: 5,
      baseCatchRate: 0.05,
      weight: 0,
      isSpecialLegend: true,
      isMythic: true,
      specialOnly: true,
      customColor: "#ff2e93", // 專屬霓虹洋紅（高辨識度且與極光雪怪企鵝不同）
      art: [
        "      _..---.._     ",
        "    .'   o   o '.   ",
        "   /      .-'   \\  ",
        "  |     '---'     | ",
        "   \\   /   \\   /  ",
        "    | |       | |   ",
        "   /__|      /__|   "
      ]
    }
  };

  // 南極人滑鼠靠近互動：停步驚訝凝視
  const NINGEN_WAVE_ART = [
    "   *  _..---.._  *  ",
    "    .'   O   O '.   ",
    "   /      .-'   \\  ",
    "  |      'o'      | ",
    "   \\   /   \\   /  ",
    "    | |       | |   ",
    "   /__|      /__|   "
  ];

  // 企鵝互動狀態：滑肚子衝刺（預設朝右，向左滑行時會自動鏡像翻轉）
  const BELLY_SLIDE_ART = [
    "           _.._   ",
    "~-.      .'  o '> ",
    "   '-..-'  (    \\=",
    "     '----m'---'m'"
  ];

  // 一般海域色系（刻意避開 #00f5d4 極光青與 #ff2e93 霓虹洋紅）
  const POLAR_BIOMES = {
    cyber: { id: "cyber", name: "賽博冰原", color: "#60a5fa" },
    ink: { id: "ink", name: "水墨雪原", color: "#94a3b8" },
    neon: { id: "neon", name: "暮光冰川", color: "#c084fc" },
    ice: { id: "ice", name: "蔚藍浮冰海", color: "#38bdf8" }
  };

  function detectPolarBiome(hostname = "") {
    const host = hostname.toLowerCase();
    if (/github|gitlab|stackoverflow|developer|localhost|codepen|vercel/.test(host)) {
      return POLAR_BIOMES.cyber;
    }
    if (/wikipedia|medium|notion|substack|news|nytimes|bbc/.test(host)) {
      return POLAR_BIOMES.ink;
    }
    if (/youtube|twitch|x\.com|twitter|instagram|tiktok|reddit/.test(host)) {
      return POLAR_BIOMES.neon;
    }
    return POLAR_BIOMES.ice;
  }

  function isSpecialSanctuaryUrl(urlString = "") {
    try {
      const u = new URL(urlString);
      const host = u.hostname.toLowerCase();
      const path = u.pathname;
      const isGoogleHome = /^www\.google\./.test(host) && (path === "/" || path === "/webhp");
      const isTh0rnlin = host === "th0rnlin.github.io" || host.endsWith(".th0rnlin.github.io");
      return {
        isGoogleHome,
        isTh0rnlin,
        isSpecial: isGoogleHome || isTh0rnlin
      };
    } catch {
      return { isGoogleHome: false, isTh0rnlin: false, isSpecial: false };
    }
  }

  function generatePenguin(biomeId = "ice", siteFlags = { isGoogleHome: false, isTh0rnlin: false }, forcedSpeciesId = null) {
    const biomeKeys = Object.keys(POLAR_BIOMES);
    const resolvedBiomeId = biomeId === "all" ? biomeKeys[Math.floor(Math.random() * biomeKeys.length)] : biomeId;
    const biome = POLAR_BIOMES[resolvedBiomeId] || POLAR_BIOMES.ice;

    let chosenSpec = null;

    if (forcedSpeciesId && SPECIES_CATALOG[forcedSpeciesId]) {
      chosenSpec = SPECIES_CATALOG[forcedSpeciesId];
    } else {
      const roll = Math.random();
      if (siteFlags.isTh0rnlin) {
        // th0rnlin.github.io 專屬：傳說南極人 5%、極光雪怪企鵝 5%、皇冠企鵝王 5%
        if (roll < 0.05) {
          chosenSpec = SPECIES_CATALOG.ningen;
        } else if (roll < 0.10) {
          chosenSpec = SPECIES_CATALOG.aurora_yeti;
        } else if (roll < 0.15) {
          chosenSpec = SPECIES_CATALOG.crowned;
        }
      } else if (siteFlags.isGoogleHome) {
        // Google 首頁：極光雪怪企鵝 5%、皇冠企鵝王 5%（不含南極人）
        if (roll < 0.05) {
          chosenSpec = SPECIES_CATALOG.aurora_yeti;
        } else if (roll < 0.10) {
          chosenSpec = SPECIES_CATALOG.crowned;
        }
      } else {
        // 一般網頁：皇冠企鵝王 5%
        if (roll < 0.05) {
          chosenSpec = SPECIES_CATALOG.crowned;
        }
      }

      if (!chosenSpec) {
        const pool = Object.values(SPECIES_CATALOG).filter((s) => !s.specialOnly && s.weight > 0);
        const totalWeight = pool.reduce((sum, s) => sum + s.weight, 0);
        let r = Math.random() * totalWeight;
        for (const item of pool) {
          r -= item.weight;
          if (r <= 0) {
            chosenSpec = item;
            break;
          }
        }
        if (!chosenSpec) chosenSpec = SPECIES_CATALOG.chick;
      }
    }

    const color = chosenSpec.customColor || biome.color;

    return {
      id: `penguin_${Date.now()}_${Math.floor(Math.random() * 10000)}`,
      speciesId: chosenSpec.speciesId,
      name: chosenSpec.name,
      rarity: chosenSpec.rarity,
      baseCatchRate: chosenSpec.baseCatchRate,
      isCrowned: Boolean(chosenSpec.isCrowned),
      isSpecialLegend: Boolean(chosenSpec.isSpecialLegend),
      isMythic: Boolean(chosenSpec.isMythic),
      color,
      biomeName: biome.name,
      asciiArt: [...chosenSpec.art],
      caughtFrom: "",
      caughtDate: ""
    };
  }

  // 水平鏡像翻轉演算法
  function flipAsciiArt(lines) {
    const maxLen = Math.max(...lines.map((l) => l.length));
    const mirrorMap = {
      "(": ")",
      ")": "(",
      "<": ">",
      ">": "<",
      "/": "\\",
      "\\": "/",
      "[": "]",
      "]": "[",
      "{": "}",
      "}": "{"
    };

    return lines.map((line) => {
      const padded = line.padEnd(maxLen, " ");
      return padded
        .split("")
        .reverse()
        .map((ch) => mirrorMap[ch] || ch)
        .join("");
    });
  }

  return {
    SPECIES_CATALOG,
    NINGEN_WAVE_ART,
    BELLY_SLIDE_ART,
    POLAR_BIOMES,
    detectPolarBiome,
    isSpecialSanctuaryUrl,
    generatePenguin,
    flipAsciiArt
  };
})();