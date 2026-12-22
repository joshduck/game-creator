// Original Cozy Cats pixel art. One logical pixel per canvas pixel.
// Paint scenery once and scroll cached planes independently of the simulation.
type G = CanvasRenderingContext2D;
const W = 384;
const H = 216;

export function surface(width: number, height: number, paint: (g: G) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const g = canvas.getContext("2d");
  if (!g) throw Error("Canvas unavailable");
  g.imageSmoothingEnabled = false;
  paint(g);
  return canvas;
}

export function rect(g: G, c: string, x: number, y: number, w: number, h: number) {
  g.fillStyle = c;
  g.fillRect(Math.round(x), Math.round(y), w, h);
}

export function blob(g: G, c: string, x: number, y: number, w: number, h: number) {
  for (let i = -h; i <= h; i += 2) {
    const r = Math.round(w * Math.sqrt(1 - (i / h) ** 2));
    rect(g, c, x - r, y + i, r * 2, 2);
  }
}

export function sprite(lines: string[], palette: Record<string, string>) {
  return surface(Math.max(...lines.map((l) => l.length)), lines.length, (g) => {
    lines.forEach((line, y) => {
      [...line].forEach((key, x) => {
        const color = palette[key];
        if (color) rect(g, color, x, y, 1, 1);
      });
    });
  });
}

export const cat = sprite(
  [
    "..........##.........##.",
    "..........#o#.......#o#.",
    "..........#op#######po#.",
    "..........#oppororoppo#.",
    ".........#ooooororooooo#",
    ".........#ooooooooooooo#",
    "..###....#ooooooooooooo#",
    ".#www#...#ooo##ooooo##o#",
    ".#www#...#ooo##oowoo##o#",
    ".#ooo#...#oppowwwwwwoop#",
    "..#ro####oowwww#ww#wwww#",
    "..#roooorooowwwwwwwwww#.",
    "...#oooorrooooooooooo#..",
    "....#oooroobbbbbbbbbb#..",
    "....#ooooooorowwwwyy#...",
    "....#oooooowwwwwwwyy#...",
    "....#oorowwwwwwwwww#....",
    "....#oo#oooooooo#oo#....",
    "....#ww#ww####ww#ww#....",
    "....######...#######....",
  ],
  {
    "#": "#542f41",
    o: "#fca048",
    r: "#dc6d39",
    p: "#ff9391",
    w: "#fff6e6",
    b: "#26b5ae",
    y: "#ffdc49",
  },
);
export const star = sprite(
  [
    ".....bb.....",
    "....bwwb....",
    "....bwyb....",
    "bbbbwyyobbbb",
    "bwwyyyyyyyob",
    ".byyyyyyyob.",
    "..byyyyyob..",
    "..byyyyyob..",
    ".byyyoooyob.",
    ".byyobboyob.",
    ".bobb..bbob.",
    ".bb......bb.",
  ],
  { b: "#b06426", o: "#ffa01e", w: "#fffcc1", y: "#ffdc29" },
);
export const butterfly = sprite(["yy..y", "oyooy", ".opo.", "yy.y."], {
  p: "#623c62",
  o: "#ff8430",
  y: "#fff4a2",
});

export function sky() {
  return surface(W, H, (g) => {
    [
      "#78cefa",
      "#83d1f7",
      "#91d6f2",
      "#a7d9e8",
      "#badddf",
      "#cfdfd5",
      "#e1e3cc",
      "#ffe5bf",
      "#fff7c4",
    ].forEach((color, n) => {
      rect(g, color, 0, n * 16, W, H - n * 16);
    });
    blob(g, "#fff4b6", 290, 46, 22, 22);
    blob(g, "#fffbd7", 290, 46, 18, 18);
    function cloud(x: number, y: number, s: number) {
      for (const [dx, dy, r] of [
        [-15, 0, 8],
        [0, -5, 14],
        [13, -2, 8],
        [20, 1, 6],
      ] as const) {
        blob(g, "#ffebd4", x + dx * s, y + dy * s, r * s, r * s);
        blob(g, "#fff9ed", x + dx * s, y + dy * s - 3, r * s, r * s);
      }
      rect(g, "#ffefde", x - 30 * s, y, 63 * s, 5);
      rect(g, "#fff9ed", x - 23 * s, y + 9, 35 * s, 2);
    }
    cloud(53, 44, 2);
    cloud(184, 34, 1);
    cloud(262, 62, 1);
    cloud(366, 32, 1);
    cloud(139, 76, 1);
    for (const [x, y] of [
      [112, 20],
      [123, 24],
      [104, 25],
      [325, 52],
    ] as const) {
      rect(g, "#7780ac", x, y, 2, 1);
      rect(g, "#7780ac", x + 2, y + 1, 2, 1);
      rect(g, "#7780ac", x + 4, y, 2, 1);
    }
  });
}

export function peaks() {
  return surface(W, H, (g) => {
    for (const [cx, y, w] of [
      [-4, 76, 96],
      [66, 68, 82],
      [139, 87, 68],
      [243, 50, 105],
      [306, 77, 82],
      [380, 76, 96],
    ] as const) {
      for (let x = -w; x < w; x += 2) {
        const h = Math.floor(Math.abs(x) * 0.94 + Math.sin(x / 6) * 3);
        const color = x < 0 ? "#a4b6dc" : "#929fce";
        rect(g, color, cx + x, y + h, 2, 130);
        const snow = 22 + Math.round(5 * Math.sin(x / 2) + 3 * Math.cos(x / 4)) - h;
        if (snow > 0) rect(g, x < 0 ? "#f5edea" : "#d5dafa", cx + x, y + h, 2, snow);
      }
    }
    for (let i = 0; i < 192; i++) {
      const y =
        108 + Math.round(8 * Math.sin((i * Math.PI) / 32) + 10 * Math.sin((i * Math.PI) / 48));
      rect(g, "#78b6b6", i * 2, y, 2, 100);
      if (i % 3 === 0) pine(g, i * 2, y + 4, 8 + (i % 7), "#78b6b6", "#78b6b6");
    }
  });
}

export function pine(g: G, x: number, y: number, h: number, shade: string, light: string) {
  rect(g, shade, x - 2, y - 9, 4, 10);
  for (let i = 2; i < h - 4; i += 2) {
    const r = Math.ceil(i * 0.37) - (((i % 12) / 3) | 0);
    rect(g, shade, x - r, y - h + i, 2 * r + 1, 2);
    rect(g, light, x - r, y - h + i, r + 1, 2);
  }
}

export function woods() {
  return surface(W, H, (g) => {
    for (let i = 0; i < 32; i++) {
      const x = i * 12;
      const h = 24 + Math.round(11 * Math.cos(i * 0.59) + 8 * Math.sin(i * 1.57));
      pine(g, x, 141, h, "#499e99", "#54aaa1");
    }
    rect(g, "#499e99", 0, 132, W, 50);
    rect(g, "#80d5c4", 0, 143, W, 34);
    for (let i = 0; i < 35; i++)
      rect(g, "#c3efd3", (i * 47) % W, 144 + ((i * 13) % 17), 6 + (i % 11), 1);
    for (const [x, h] of [
      [18, 93],
      [43, 73],
      [91, 53],
      [342, 73],
      [370, 105],
      [292, 53],
    ] as const) {
      pine(g, x, 164, h, "#307b79", "#429681");
    }
    for (let i = 0; i < 28; i++) {
      const x = i * 14;
      const y = 168 - ((i * 13) % 12);
      blob(g, "#337e65", x, y, 17, 14);
      blob(g, "#61b357", x, y - 4, 16, 12);
      blob(g, "#95cf55", x - 4, y - 9, 10, 7);
    }
  });
}

export function grass(g: G, x: number, y: number, w: number, h: number) {
  rect(g, "#764155", x, y, w, h);
  rect(g, "#ac5850", x + 2, y + 3, w - 4, h - 5);
  for (let i = 2; i < w - 6; i += 5) {
    const drop = ((i * 13) % 7) + 4;
    rect(g, "#d07c53", x + i, y + drop, 4, 3);
    rect(g, "#853e42", x + i + 2, y + drop + 3, 3, 2);
    if (h > 20) {
      rect(g, "#92494c", x + i, y + drop * 2 + 8, 4, 5);
      rect(g, "#cc7050", x + i + 2, y + drop + 18, 3, 3);
    }
  }
  for (let i = 0; i < w; i += 4) {
    const d = (i * 31) % 5;
    rect(g, "#366449", x + i, y, 4, 7 + d);
    rect(g, "#6bab31", x + i, y, 4, 5 + d);
    rect(g, "#aada35", x + i, y, 4, 3 + (d % 3));
    rect(g, "#e3f760", x + i, y, 4, 1);
  }
}

function meadow() {
  return surface(W, H, (g) => {
    for (let i = 0; i < W; i += 16) {
      rect(g, "#c98150", i, 158, 5, 18);
      rect(g, "#f2bb6e", i, 158, 4, 16);
      rect(g, "#92534c", i, 163, 16, 5);
      rect(g, "#edab68", i, 163, 16, 3);
    }
    for (let i = 0; i < W; i += 3) {
      rect(g, "#79b331", i, 171 + (i % 5), 3, 8);
      if (i % 4 === 0) rect(g, "#e2ed65", i, 170 + (i % 5), 1, 4);
    }
    grass(g, 0, 177, W, 40);
    for (let i = 0; i < W; i += 29) {
      const h = 8 + (i % 18);
      rect(g, "#385f47", i, 184, 1, h);
      for (let j = 0; j < h; j += 4) rect(g, "#82bb37", i + (j % 8 === 0 ? -2 : 1), 184 + j, 2, 3);
    }
  });
}

export const ledge = surface(56, 16, (g) => grass(g, 0, 0, 56, 16));
export const flowers = surface(22, 15, (g) => {
  for (const [x, y, c] of [
    [4, 8, "#fffaf3"],
    [11, 4, "#ff8daf"],
    [17, 9, "#fffcf2"],
  ] as const) {
    rect(g, "#428447", x, y, 1, 15);
    rect(g, "#87c135", x - 3, y + 4, 3, 2);
    rect(g, c, x - 3, y - 1, 7, 3);
    rect(g, c, x - 1, y - 3, 3, 7);
    rect(g, "#ffae11", x - 1, y - 1, 3, 3);
  }
});

export function painter(g: G) {
  const layers: [HTMLCanvasElement, number][] = [
    [peaks(), 0.08],
    [woods(), 0.35],
    [meadow(), 1],
  ];
  const background = sky();
  function draw(frame: Int32Array, running: boolean) {
    const [camera = 0, x = 0, y = 0, face = 1, , , tick = 0] = frame;
    g.drawImage(background, 0, 0);
    for (const [layer, speed] of layers) {
      const dx = Math.round(camera * speed) % W;
      g.drawImage(layer, -dx, 0);
      if (dx) g.drawImage(layer, W - dx, 0);
    }
    for (let i = 7; i < frame.length; i += 3) {
      const kind = frame[i],
        ox = frame[i + 1] ?? 0,
        oy = frame[i + 2] ?? 0;
      if (kind === 1) {
        const up = Math.round(2 * Math.sin(tick * 0.07 + ox * 0.05));
        g.drawImage(star, ox - 6, oy - 6 + up);
      } else if (kind === 2) g.drawImage(ledge, ox - 28, oy);
      else if (kind === 3) g.drawImage(flowers, ox - 11, oy - 15);
      else if (kind === 4)
        g.drawImage(butterfly, ox, oy + Math.round(Math.sin((tick + i) * 0.09) * 6));
    }
    g.save();
    g.translate(x, y);
    g.scale(face, 1);
    const bob = running ? Math.floor(tick / 5) % 2 : 0;
    g.drawImage(cat, -12, -20 - bob);
    g.restore();
  }
  return draw;
}
