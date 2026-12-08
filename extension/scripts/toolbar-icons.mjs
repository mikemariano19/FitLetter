// Toolbar icons: the 128px icon with its store padding cropped off, so the mark
// fills the toolbar slot. The Web Store wants the 128px icon padded; the toolbar
// doesn't, and padded icons look small there.
// Run after replacing public/icons/icon-128.png: node scripts/toolbar-icons.mjs
import sharp from "sharp";
import { fileURLToPath } from "node:url";

const dir = fileURLToPath(new URL("../public/icons/", import.meta.url));
const src = sharp(`${dir}icon-128.png`);
const { data, info } = await src.clone().raw().ensureAlpha().toBuffer({ resolveWithObject: true });

// The bounding box of the visible mark.
let [minX, minY, maxX, maxY] = [info.width, info.height, -1, -1];
for (let y = 0; y < info.height; y++)
  for (let x = 0; x < info.width; x++)
    if (data[(y * info.width + x) * 4 + 3] > 8) {
      minX = Math.min(minX, x);
      minY = Math.min(minY, y);
      maxX = Math.max(maxX, x);
      maxY = Math.max(maxY, y);
    }
const side = Math.max(maxX - minX, maxY - minY) + 1;

for (const size of [16, 24, 32]) {
  await sharp(`${dir}icon-128.png`)
    .extract({ left: minX, top: minY, width: side, height: side })
    .resize(size, size, { kernel: "lanczos3" })
    .png()
    .toFile(`${dir}action-${size}.png`);
}
console.log(`Wrote action-16/24/32.png from a ${side}px crop.`);
