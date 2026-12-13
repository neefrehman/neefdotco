import * as fs from "node:fs/promises";
import { createRequire } from "node:module";
import path from "node:path";

import sharp from "sharp";

type AtcqOptions = {
  maxColors: number;
  disconnects: boolean;
  maxIterations: number;
};

type WeightedColor = {
  color: number[];
  weight: number;
};

type AtcqInstance = {
  addData(data: Uint8Array): void;
  quantizeAsync(): Promise<void>;
  getWeightedPalette(count?: number): WeightedColor[];
};

type AtcqFactory = (options: AtcqOptions) => AtcqInstance;

const require = createRequire(import.meta.url);
const ATCQ = require("atcq") as AtcqFactory;

const appDirectory = path.join(import.meta.dirname, "..");
const rawPhotosDirectory = path.join(appDirectory, "src/photos/_raw");
const largePhotosDirectory = path.join(appDirectory, "src/photos/large");
const cacheJsonFile = path.join(appDirectory, "src/data/quantized-photo-colors.json");

const JPEG_EXTENSION = /\.jpe?g$/i;

const processedPhotos: Record<string, string> = JSON.parse(
  await fs.readFile(cacheJsonFile, "utf-8"),
);

const writeCache = async () => {
  const sortedCache = Object.fromEntries(
    Object.entries(processedPhotos).sort(([a], [b]) => (a < b ? -1 : 1)),
  );
  await fs.writeFile(cacheJsonFile, `${JSON.stringify(sortedCache, null, 4)}\n`);
};

// Raw photos are named `.jpg` from here on, renaming any `.jpeg` or `.JPG` files on disk.
const rawPhotos: string[] = [];
for (const name of await fs.readdir(rawPhotosDirectory)) {
  if (!JPEG_EXTENSION.test(name)) {
    continue;
  }
  const normalisedName = name.replace(JPEG_EXTENSION, ".jpg");
  if (normalisedName !== name) {
    console.log(`renaming extension for ${name}`);
    await fs.rename(
      path.join(rawPhotosDirectory, name),
      path.join(rawPhotosDirectory, normalisedName),
    );
  }
  rawPhotos.push(normalisedName);
}

const rawPhotoSet = new Set(rawPhotos);
const photosToDelete = Object.keys(processedPhotos).filter((name) => !rawPhotoSet.has(name));
const photosToProcess = rawPhotos.filter((name) => !(name in processedPhotos));

const extractColor = async (name: string): Promise<string> => {
  // Colour extraction doesn't need much detail, so use a small version of the photo.
  const { data: pixels } = await sharp(path.join(rawPhotosDirectory, name))
    .resize({ width: 100 })
    .ensureAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });

  const atcq = ATCQ({ maxColors: 8, disconnects: false, maxIterations: 5 });
  atcq.addData(pixels);
  await atcq.quantizeAsync();

  const [weightedColor] = atcq.getWeightedPalette(1);
  if (!weightedColor) {
    throw new Error(`ATCQ returned no color for ${name}`);
  }
  return `#${weightedColor.color
    .map((channel) => Math.round(channel).toString(16).padStart(2, "0"))
    .join("")}`;
};

// Keep photos small enough to check into the repo and for Astro to process.
const resizePhoto = (name: string) =>
  sharp(path.join(rawPhotosDirectory, name))
    .rotate() // Apply EXIF orientation so width is the displayed width.
    .resize({ width: 1920 })
    .toFile(path.join(largePhotosDirectory, name)); // Metadata is dropped by default.

if (photosToDelete.length === 0 && photosToProcess.length === 0) {
  console.log("🙌🏾 no new photos to process 🙌🏾");
  process.exit(0);
}

try {
  if (photosToDelete.length > 0) {
    console.log(`photos that have been removed: ${photosToDelete}`, "\n");
  }
  for (const name of photosToDelete) {
    await fs.rm(path.join(largePhotosDirectory, name), { force: true });
    delete processedPhotos[name];
    console.log(`deleted ${name}`, "\n");
  }

  if (photosToProcess.length > 0) {
    console.log(`starting processing for ${photosToProcess.length} new photos`);
  }
  for (const name of photosToProcess) {
    const color = await extractColor(name);
    await resizePhoto(name);
    processedPhotos[name] = color;
    console.log(`${name} color is: `, color, "\n");
  }
  console.log("✨ 🖼  done with photo processing 🖼  ✨", "\n");
} finally {
  // Keep progress if a photo fails, so earlier photos don't need to be redone.
  await writeCache();
}
