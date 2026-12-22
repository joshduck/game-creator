import type { Brush } from "./ink";

// Original 384 × 216 parallax layers. Only the sky is fixed to the viewport.
// Draw each moving layer across the seam so the same art can repeat indefinitely.
export const scenePack = {
  Village: { sky: "Apricot", far: "Windmills", near: "Chimneys" },
  Ruins: { sky: "Afterglow", far: "Temple", near: "Pillars" },
  Wilds: { sky: "Mist", far: "Canopy", near: "Falls" },
  Space: { sky: "Deep space", far: "Moons", near: "Asteroids" },
  Foundry: { sky: "Haze", far: "Cranes", near: "Pipelines" },
  "Crystal cave": { sky: "Cavern", far: "Grotto", near: "Crystals" },
  Volcano: { sky: "Embers", far: "Caldera", near: "Lava" },
  Lagoon: { sky: "Trade winds", far: "Atolls", near: "Palms" },
} as const;

type Paint = (b: Brush) => void;
const skies: Record<string, string[]> = {
  Apricot: ["#7b9dce", "#a6bada", "#e0c9cb", "#ffd7b3", "#ffe4af", "#ffedcb"],
  Afterglow: ["#363069", "#584783", "#885492", "#c46b94", "#f29991", "#ffd09a"],
  Mist: ["#71b6b0", "#83c9b3", "#a3d6b9", "#c3e2b6", "#dcebbc", "#edf4d7"],
  "Deep space": ["#0d1435", "#101940", "#151d49", "#1a2353", "#242860", "#2d2e6a"],
  Haze: ["#365270", "#526983", "#7c8696", "#ab9893", "#dba790", "#ffbd8a"],
  Cavern: ["#191431", "#20183e", "#2c224f", "#372b60", "#40356f", "#493e7a"],
  Embers: ["#361936", "#58213e", "#812e47", "#a34146", "#df5940", "#ff9b4f"],
  "Trade winds": ["#448cbb", "#56adcf", "#76c9d8", "#a3e2df", "#c9f1df", "#f9f6cb"],
};

function sky(name: string, bands: string[], b: Brush) {
  const { r, l, o, shine } = b;
  bands.forEach((c, i) => {
    r(c, 0, i * 22, 384, 216);
    if (i)
      for (let j = 0; j < 18; j++)
        r(c, (j * 73 + i * 11) % 384, i * 22 - 1 - (j % 3), 6 + (j % 12));
  });
  if (name === "Deep space" || name === "Afterglow" || name === "Cavern" || name === "Embers") {
    for (let i = 0; i < 122; i++) {
      const x = (i * 139 + Math.floor(i / 8) * 11) % 384,
        y = (i * 37 + i * i * 13) % 153;
      if (name === "Embers") r(i % 3 ? "#e67046" : "#ffac58", x, y, 1, 1 + (i % 3));
      else if (i % 17 === 0) shine(x, y, "#c5e5ff");
      else r(i % 2 ? "#847eb1" : "#abafd6", x, y);
    }
    if (name === "Afterglow") {
      o("#ffd4b1", 70, 26, 40, 40);
      o("#935991", 82, 20, 35, 38);
    }
    if (name === "Deep space")
      for (const [x, y] of [
        [30, 63],
        [248, 34],
        [291, 92],
      ] as const) {
        l("#5967a6", x, y, x + 37, y - 15);
        l("#a0c8dd", x, y, x + 11, y - 4);
        shine(x, y, "#d0ecff");
      }
    return;
  }
  o("#fff4c5", 264, 35, 46, 46);
  for (let i = 0; i < 10; i++) {
    const x = ((i * 137 + 18) % 365) - 18,
      y = 20 + ((i * 41) % 83);
    const c = name === "Haze" ? "#d6b6a6" : "#fff8d8";
    r(c, x, y, 52, 2);
    r(c, x + 8, y - 3, 32, 3);
    r(c, x + 15, y - 6, 22, 3);
    r(c, x + 41, y + 4, 22);
  }
  for (const [x, y] of [
    [111, 46],
    [96, 51],
    [122, 56],
  ] as const) {
    l("#576380", x - 4, y - 2, x, y);
    l("#576380", x, y, x + 4, y - 2);
  }
}

function ridge({ r }: Brush, color: string, base: number, height: number, n: number) {
  for (let x = 0; x < 384; x += 2) {
    const a = (x * Math.PI) / 192;
    const y = base + Math.round(height * (Math.sin(a * n) + 0.5 * Math.cos(a * 7)));
    r(color, x, y, 2, 216 - y);
  }
}

const layers: Record<string, Paint> = {
  Windmills(b) {
    const { o, l, r, p } = b;
    ridge(b, "#a6b495", 111, 12, 3);
    for (const [x, y] of [
      [78, 100],
      [256, 88],
      [307, 101],
    ] as const) {
      p("#cc9073", x - 5, y, x + 5, y, x + 10, y + 41, x - 9, y + 41);
      p("#ffe1aa", x - 5, y, x, y, x - 1, y + 41, x - 9, y + 41);
      p("#a45559", x - 8, y, x, y - 12, x + 8, y);
      r("#855369", x - 1, y + 11, 3, 5);
      for (let i = 0; i < 4; i++) {
        const a = (i * Math.PI) / 2 + 0.52,
          dx = Math.cos(a),
          dy = Math.sin(a);
        l("#875261", x, y, x + 24 * dx, y + 24 * dy);
        p(
          "#b57264",
          x + 6 * dx,
          y + 6 * dy,
          x + 7 * dx - 4 * dy,
          y + 7 * dy + 4 * dx,
          x + 23 * dx - 3 * dy,
          y + 23 * dy + 3 * dx,
          x + 24 * dx,
          y + 24 * dy,
        );
      }
      o("#854f63", x - 2, y - 2, 5, 5);
    }
    ridge(b, "#7c9a80", 135, 11, 2);
    ridge(b, "#60877c", 149, 8, 4);
  },
  Chimneys(b) {
    const { r, o, p } = b;
    ridge(b, "#426d6c", 164, 5, 3);
    for (let i = 0; i < 8; i++) {
      const x = i * 48 + 4,
        y = 137 + ((i * 17) % 32);
      o("#43736b", x - 10, y - 4, 29, 46);
      o("#70926a", x - 7, y - 6, 19, 23);
      r("#c57e60", x, y, 37, 49);
      r("#f3bc81", x, y, 18, 45);
      r("#6e4751", x + 27, y - 18, 5, 16);
      r("#895457", x + 26, y - 19, 7, 3);
      p("#874858", x - 5, y, x + 9, y - 18, x + 26, y - 18, x + 41, y);
      p("#d25e4c", x + 9, y - 18, x + 26, y - 18, x + 41, y, x + 23, y);
      p("#ffe0a1", x - 1, y, x + 9, y - 13, x + 19, y);
      for (let j = 0; j < 3; j++) {
        r("#684654", x + 5 + j * 12, y + 6, 6, 9);
        r("#ffda84", x + 6 + j * 12, y + 7, 3, 5);
      }
      r("#8c5350", x, y + 19, 37, 3);
      for (let n = 0; n < 11; n++) {
        const dy = (n * 7) % 15;
        r("#e78558", x + 11 + dy * 0.75 + ((n * 5) % 12), y - 17 + dy, 3);
      }
      r("#8c5350", x + 9, y - 6, 2, 5);
      r("#af6952", x + 1, y + 1, 2, 18);
      r("#854652", x + 18, y + 1, 2, 18);
      if (i % 3 !== 1) {
        o("#356661", x + 25, 156, 28, 25);
        o("#5a8b62", x + 26, 155, 22, 14);
        o("#83a164", x + 29, 154, 11, 6);
      }
    }
    ridge(b, "#35555c", 176, 3, 4);
  },
  Temple(b) {
    const { r, p, l } = b;
    ridge(b, "#9c6081", 128, 14, 4);
    for (const [x, y] of [
      [61, 114],
      [182, 83],
      [288, 123],
    ] as const) {
      const c = "#735176";
      for (let j = 0; j < 6; j++) r(c, x + j * 13, y, 8, 61);
      r("#9d6782", x - 5, y - 5, 83, 5);
      p(c, x - 10, y - 5, x + 36, y - 28, x + 82, y - 5);
      p("#ac6a82", x, y - 8, x + 36, y - 24, x + 72, y - 8);
      l("#ffc399", x - 9, y - 6, x + 36, y - 29);
      for (let j = 0; j < 8; j++) r(c, x - 7 - j * 5, y + 39 + j * 3, 87 + j * 10, 3);
    }
    ridge(b, "#604568", 158, 6, 5);
  },
  Pillars(b) {
    const { r } = b;
    for (let i = 0; i < 8; i++) {
      const x = i * 48 + 6,
        y = 87 + ((i * 41) % 74);
      r("#463960", x, y, 19, 135);
      r("#81516b", x, y, 4, 113);
      for (let j = 0; j < 3; j++) r("#322d51", x + 6 + j * 4, y, 2, 110);
      r("#463960", x - 5, y, 29, 7);
      r("#ad6b79", x - 5, y, 29, 2);
      r("#362d51", x - 2, y + 7, 23, 3);
      for (let j = 1; j < 5; j++) r("#302845", x, y + 17 * j, 19, 2);
      for (let j = 0; j < 5; j++) {
        const stem = x - 4 + j * 4,
          length = 5 + ((j * 17 + i * 5) % 24);
        r("#29505b", stem, y - 2, 4, length);
        for (let k = 0; k < length; k += 4)
          r(k % 8 ? "#3c7473" : "#55907b", stem - 1 + (k % 8 ? 0 : 2), y + k, 3, 3);
      }
    }
    ridge(b, "#352a4b", 166, 9, 3);
  },
  Canopy(b) {
    const { r, o } = b;
    for (let i = 0; i < 24; i++) {
      const x = i * 16,
        y = 52 + ((i * 31) % 64);
      r("#77ad92", x, y, 5, 140);
      o("#91c194", x - 33, y - 16, 71, 38);
    }
    for (let i = 0; i < 15; i++) {
      const x = (i * 79) % 384,
        y = 79 + ((i * 13) % 55);
      r("#48877b", x, y, 9, 143);
      for (let j = 0; j < 5; j++)
        o(j % 2 ? "#519978" : "#65a579", x - 30 + j * 9, y - 11 - ((j * 11) % 17), 37, 28);
    }
    ridge(b, "#438577", 134, 12, 5);
  },
  Falls(b) {
    const { r, o } = b;
    for (let j = 0; j < 6; j++) {
      const x = j * 64,
        y = 104 + ((j * 37) % 49);
      r("#28586a", x, y, 64, 130);
      for (let i = 0; i < 5; i++) r(i % 2 ? "#346875" : "#306172", x + i * 12, y, 8, 26 + i * 7);
      o("#2b7465", x - 9, y - 5, 54, 18);
      r("#589765", x, y - 4, 52, 6);
      if (j % 2) continue;
      r("#6abdc0", x + 13, y - 3, 26, 100);
      for (let i = 0; i < 9; i++)
        r(i % 2 ? "#95e3d8" : "#c9f2dd", x + 13 + i * 3, y - 3, 1 + (i % 2), 16 + ((i * 19) % 58));
      o("#93cfbf", x + 1, 162, 50, 13);
      for (let n = 0; n < 13; n++) o("#b9e7d6", x + 10 + n * 3, 161 - ((n * 11) % 7), 6, 6);
      for (let n = 0; n < 13; n++)
        r("#d1edd7", x + 5 + ((n * 19) % 45), 157 - ((n * 13) % 19), 2, 2);
    }
    r("#2d747e", 0, 172, 384, 44);
    for (let i = 0; i < 74; i++) r("#60a499", (i * 137) % 384, 172 + ((i * 11) % 32), 12);
  },
  Moons({ o, r, l }) {
    o("#89cbe0", 202, 20, 110, 110);
    o("#597cb4", 204, 23, 108, 107);
    o("#3b4988", 227, 33, 84, 96);
    for (const [x, y, d] of [
      [215, 61, 18],
      [255, 82, 27],
      [244, 38, 10],
      [274, 61, 12],
      [238, 98, 11],
    ] as const) {
      o("#506299", x, y, d, d);
      o("#374582", x + 1, y + 2, d - 3, d - 2);
    }
    o("#e49689", 70, 101, 32, 32);
    o("#965676", 77, 103, 25, 30);
    for (let i = 0; i < 3; i++) l("#e3ae97", 56, 125 + i, 117, 103 + i);
    r("#f4cd9a", 65, 120, 8, 1);
  },
  Asteroids({ p, r }) {
    for (let i = 0; i < 19; i++) {
      const x = (i * 113) % 384,
        y = 107 + ((i * 47 + i * i * 3) % 97),
        s = 4 + ((i * 23) % 14);
      p(
        "#302952",
        x - s,
        y,
        x - s / 2,
        y - s,
        x + 6,
        y - s,
        x + s,
        y - 2,
        x + s - 1,
        y + 8,
        x - 5,
        y + s,
      );
      p("#635484", x - s, y, x - s / 2, y - s, x + 6, y - s, x + 1, y - s + 4, x - s + 4, y + 1);
      r("#463661", x - 3, y, 6, 4);
      r("#514574", x + 2, y + 4, 4, 2);
      r("#8972a0", x - 1, y - s + 2, 3, 1);
      r("#493b64", x - s - 5, y + 12, 3, 2);
    }
  },
  Cranes(b) {
    const { r, l } = b;
    for (let i = 0; i < 4; i++) {
      const x = i * 96 + 13,
        y = 63 + ((i * 29) % 59),
        c = "#535877";
      for (let j = 0; j < 9; j++) {
        const t = y + j * 12;
        r(c, x, t, 2, 12);
        r(c, x + 9, t, 2, 12);
        l(c, x, t, x + 9, t + 12);
        l(c, x + 9, t, x, t + 12);
        l(c, x + i * 2 + j * 9 - 10, y, x + i * 2 + j * 9 - 1, y + 5);
      }
      r(c, x, y - 23, 3, 23);
      l(c, x, y - 22, x + 66, y);
      r(c, x - 13, y, 88);
      r(c, x - 13, y + 5, 88, 2);
      r(c, x - 10, y + 6, 9, 10);
      r(c, x + 2, y + 7, 14, 11);
      r("#e7a476", x + 6, y + 8, 8, 4);
      r(c, x + 51, y + 7, 1, 34);
      r(c, x + 49, y + 41, 5, 4);
    }
    ridge(b, "#4a526e", 148, 7, 4);
  },
  Pipelines({ r, o }) {
    r("#2a344b", 0, 168, 384, 48);
    for (let i = 0; i < 8; i++) {
      const x = i * 48,
        y = 117 + ((i * 19) % 42);
      o("#576177", x + 9, y - 10, 30, 20);
      r("#384460", x + 9, y, 30, 65);
      r("#606880", x + 13, y, 7, 67);
      r("#252e4a", x + 27, y, 12, 67);
      r("#b96049", x + 9, y + 5, 30, 7);
      for (let j = 0; j < 4; j++) r("#fdb570", x + 14 + j * 6, y + 7, 3, 2);
    }
    for (const y of [158, 184]) {
      r("#222942", 0, y, 384, 11);
      r("#657081", 0, y, 384, 3);
      for (let x = 0; x < 384; x += 32) r("#313b54", x, y - 2, 5, 14);
    }
  },
  Grotto(b) {
    const { p, r } = b;
    for (let i = 0; i < 16; i++) {
      const x = i * 24,
        h = 10 + ((i * 37) % 59);
      p("#292148", x, 0, x + 26, 0, x + 10, h);
      p("#44326b", x + 9, 0, x + 26, 0, x + 10, h);
      p("#302859", x, 180, x + 24, 180, x + 18, 146 - h);
      r("#302859", x, 180, 24, 36);
    }
  },
  Crystals(b) {
    const { p, l } = b;
    for (let i = 0; i < 19; i++) {
      const x = (i * 79) % 384,
        y = 97 + ((i * 19) % 69),
        dx = i % 3 === 0 ? -12 : 16;
      p("#484498", x, 181, x + dx - 9, y + 11, x + dx, y, x + dx + 11, y + 11, x + 16, 181);
      p(i % 3 ? "#745abd" : "#407eaf", x, 181, x + dx - 9, y + 11, x + dx, y, x + dx + 1, y + 20);
      p(
        i % 3 ? "#b08be1" : "#80c5d1",
        x + dx - 9,
        y + 11,
        x + dx,
        y,
        x + dx + 11,
        y + 11,
        x + dx,
        y + 18,
      );
      l("#c9bde8", x + dx - 9, y + 11, x + dx, y);
    }
    ridge(b, "#231d44", 166, 9, 4);
  },
  Caldera(b) {
    const { p, r, o } = b;
    ridge(b, "#873347", 135, 12, 4);
    for (const [x, y] of [
      [86, 98],
      [251, 64],
    ] as const) {
      for (let j = 0; j < 5; j++)
        o("#743144", x - 19 + j * 5, y - 12 - j * 12, 31 + j * 7, 13 + j * 3);
      p("#5b273f", x - 103, 163, x - 28, y, x + 22, y, x + 99, 163);
      p("#9a3a48", x - 28, y, x - 12, y, x - 76, 154, x - 94, 159);
      r("#ffbc5d", x - 28, y, 51, 4);
      p("#f76442", x - 14, y + 2, x, y + 2, x - 26, y + 23, x - 32, y + 57, x - 31, y + 19);
      p("#ff9851", x + 5, y + 2, x + 17, y + 2, x + 32, y + 43);
    }
    ridge(b, "#48233b", 143, 9, 4);
  },
  Lava(b) {
    const { r, p } = b;
    r("#da4939", 0, 153, 384, 63);
    for (let j = 0; j < 83; j++)
      r(j % 2 ? "#fc743b" : "#ffbf50", (j * 137) % 384, 153 + ((j * 27) % 59), 13, 2);
    for (let i = 0; i < 12; i++) {
      const x = i * 32,
        y = 112 + ((i * 19) % 41);
      p("#301d36", x - 11, 164, x + 5, y, x + 15, y - 6, x + 37, 163);
      p("#783046", x - 11, 164, x + 5, y, x + 15, y - 6, x + 8, y + 7);
    }
  },
  Atolls(b) {
    const { r, o, p } = b;
    for (const [x, y] of [
      [40, 97],
      [107, 115],
      [279, 74],
    ] as const) {
      p("#65acaa", x - 26, 147, x + 17, y, x + 43, y - 5, x + 85, 147);
      p("#52989c", x + 17, y, x + 43, y - 5, x + 85, 147, x + 32, 133);
      o("#6fb294", x + 9, y - 7, 42, 13);
    }
    r("#3f9eb0", 0, 140, 384, 76);
    for (let i = 0; i < 98; i++) r("#82d0d0", (i * 37) % 384, 140 + ((i * 43) % 60), 14, 1);
  },
  Palms(b) {
    const { p, o, r } = b;
    for (const [x, y] of [
      [36, 77],
      [91, 131],
      [294, 115],
      [343, 95],
    ] as const) {
      p("#485963", x, y, x + 4, y, x + 16, 172, x + 8, 172);
      for (let n = 0; n < 8; n++) r("#786456", x + 3 + n, y + 8 + n * 8, 4, 2);
      for (let j = 0; j < 8; j++) {
        const dx = (j % 2 ? 1 : -1) * (40 - 4 * j),
          dy = 11 + ((j * 23 + x) % 21);
        const c = j % 3 === 0 ? "#3a9377" : j % 3 === 1 ? "#286e65" : "#27605d";
        for (let k = 0; k <= 36; k++) {
          const t = k / 36;
          const h = Math.sin(Math.PI * t);
          const u = x + dx * t,
            v = y + dy * t - (j < 2 ? 31 : 17) * h;
          r(c, u, v, 2, 2 + Math.round((6 + (k % 5)) * h));
          if (k % 4) r("#499679", u, v, 2);
        }
      }
      o("#4e5c56", x - 3, y, 10, 7);
    }
    ridge(b, "#edc785", 175, 7, 4);
    ridge(b, "#48786c", 192, 5, 6);
  },
};

export function paintPackLayer(name: string, b: Brush) {
  const bands = skies[name];
  if (bands) {
    sky(name, bands, b);
    return true;
  }
  const paint = layers[name];
  if (!paint) return false;
  for (const x of [-384, 0, 384]) {
    b.g.save();
    b.g.translate(x, 0);
    paint(b);
    b.g.restore();
  }
  return true;
}
