// Sample each pixel centre once. Reusing the resulting diamond keeps the
// edge at a crisp two horizontal pixels per row, even on high DPI screens.
const diamonds = new WeakMap<HTMLCanvasElement, HTMLCanvasElement>();
export function diamond(tile: HTMLCanvasElement) {
  const cached = diamonds.get(tile);
  if (cached) return cached;
  const pixels = tile.getContext("2d")!.getImageData(0, 0, 16, 16).data;
  const out = document.createElement("canvas");
  out.width = 32;
  out.height = 16;
  const g = out.getContext("2d")!,
    data = g.createImageData(32, 16);
  for (let row = 0; row < 16; row++) {
    const inset = 2 * Math.max(7 - row, row - 8);
    for (let col = inset; col < 32 - inset; col++) {
      const u = (col - 15.5) / 2;
      const a = Math.floor(row + 0.5 + u),
        b = Math.floor(row + 0.5 - u);
      const i = (b * 16 + a) * 4;
      data.data.set(pixels.subarray(i, i + 4), (row * 32 + col) * 4);
    }
  }
  g.putImageData(data, 0, 0);
  diamonds.set(tile, out);
  return out;
}
