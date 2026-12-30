// The small picture of each exercise in the Muscu lists, taken from the page itself: exercise-3d-<id>.jpg.
// Needs Playwright and its Chromium (`npm i -g playwright`): node scripts/thumbnails.mjs [id…]
import { createRequire } from "node:module";
import { writeFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";

const { chromium } = createRequire(import.meta.url)("playwright");
const resources = fileURLToPath(new URL("../../Nuo/Resources/Exercise3D/", import.meta.url));
const VIEW = 720;
/** 76 points on a 3x screen, the largest place they are shown at. */
const SIZE = 240;

/** Which step of the repetition, then the square kept: left, top and side, in tenths of the view. */
const FRAMES = {
  "pec-fly": [1, 0.8, 2.6, 6.6],
  "cable-fly": [1, 1.0, 0.9, 6.4],
  "incline-machine-press": [2, 1.6, 1.2, 7.0],
  "incline-dumbbell-press": [2, 1.2, 1.3, 7.0],
  "shoulder-press": [2, 2.2, 1.5, 6.6],
  "shoulder-press-dumbbell": [1, 2.4, 2.6, 5.6],
  "lat-pulldown": [1, 1.6, 2.9, 6.0],
  "cable-pulldown": [1, 3.0, 2.9, 5.6],
  "seated-row": [2, 2.2, 2.0, 6.2],
  "cable-row": [2, 1.8, 1.3, 7.0],
  "leg-press": [1, 2.6, 1.8, 7.0],
  "hack-squat": [2, 1.2, 2.3, 6.6],
  "leg-curl": [1, 0.9, 0.8, 7.6],
  "leg-extension": [2, 0.3, 0.7, 7.8],
  "triceps-rope": [1, 2.6, 1.3, 5.0],
  "triceps-bar": [2, 2.8, 1.4, 5.2],
  "hammer-curl": [2, 3.0, 1.3, 4.8],
  "curl-bar": [1, 3.0, 1.3, 4.8],
};

const wanted = process.argv.slice(2);
const browser = await chromium.launch({ args: ["--use-gl=angle", "--use-angle=swiftshader", "--enable-unsafe-swiftshader"] });
const page = await browser.newPage({ viewport: { width: VIEW, height: VIEW } });
for (const [id, [step, left, top, side]] of Object.entries(FRAMES)) {
  if (wanted.length && !wanted.includes(id)) continue;
  await page.goto("about:blank");
  await page.goto(`file://${resources}exercise-3d.html#${id},en`);
  // The person and the machine alone, in the whole view.
  await page.addStyleTag({ content: "body > *:not(#stage) { visibility: hidden !important } #sheet { display: none !important }" });
  await page.waitForFunction(() => document.body.dataset.ready, null, { timeout: 60_000 });
  await page.evaluate((index) => {
    dispatchEvent(new Event("resize"));
    document.querySelector(`[data-step="${index}"]`).click();
  }, step);
  await page.waitForTimeout(3500);
  const [x, y, width] = [left, top, side].map((tenths) => (tenths * VIEW) / 10);
  const shot = await page.screenshot({ clip: { x, y, width, height: width } });
  const picture = await page.evaluate(
    async ([source, size]) => {
      const image = new Image();
      image.src = source;
      await image.decode();
      const canvas = Object.assign(document.createElement("canvas"), { width: size, height: size });
      const context = canvas.getContext("2d");
      context.imageSmoothingQuality = "high";
      context.drawImage(image, 0, 0, size, size);
      return canvas.toDataURL("image/jpeg", 0.86).split(",")[1];
    },
    [`data:image/png;base64,${shot.toString("base64")}`, SIZE],
  );
  await writeFile(`${resources}exercise-3d-${id}.jpg`, Buffer.from(picture, "base64"));
  console.log(`exercise-3d-${id}.jpg`);
}
await browser.close();
