import sharp from 'sharp';

const MAX_PIXELS = 20_000_000;
const options = { limitInputPixels: MAX_PIXELS, failOn: 'error' as const };

/** Decode the original only within the existing single-frame PNG/JPEG budget. */
export async function visualImageMetadata(bytes: Buffer) {
  if (!bytes.length || bytes.length > 32 * 1024 * 1024) throw Error('visual_image_budget');
  const metadata = await sharp(bytes, options).metadata();
  if (!['png', 'jpeg'].includes(metadata.format ?? '') || (metadata.pages ?? 1) !== 1 ||
      !metadata.width || !metadata.height || metadata.width * metadata.height > MAX_PIXELS) {
    throw Error('visual_image_budget');
  }
  if (metadata.format === 'png') {
    // libvips may expose only the first APNG frame. Preserve the single-frame contract.
    for (let offset = 8; offset + 12 <= bytes.length;) {
      const length = bytes.readUInt32BE(offset), kind = bytes.toString('ascii', offset + 4, offset + 8);
      if (length > bytes.length - offset - 12 || kind === 'acTL') throw Error('visual_image_budget');
      offset += length + 12;
      if (kind === 'IEND') break;
    }
  }
  await sharp(bytes, options).timeout({ seconds: 20 }).stats();
  return metadata.autoOrient;
}

/** Display derivatives never replace the stored original or its exact locator. */
export async function renderVisualImage(bytes: Buffer, region?: string) {
  const metadata = await visualImageMetadata(bytes);
  let image = sharp(bytes, options).timeout({ seconds: 20 }).autoOrient().removeAlpha().toColourspace('srgb');
  if (region !== undefined) {
    const values = region.split(',').map(Number);
    const [x1, y1, x2, y2] = values;
    if (values.length !== 4 || values.some(v => !Number.isFinite(v)) ||
        !(0 <= x1 && x1 < x2 && x2 <= 1 && 0 <= y1 && y1 < y2 && y2 <= 1)) {
      throw Error('visual_invalid_region');
    }
    const left = Math.floor(x1 * metadata.width), top = Math.floor(y1 * metadata.height);
    image = image.extract({ left, top,
      width: Math.max(Math.floor(x2 * metadata.width), left + 1) - left,
      height: Math.max(Math.floor(y2 * metadata.height), top + 1) - top });
  }
  const result = await image.resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .png().toBuffer({ resolveWithObject: true });
  if (result.data.length > 4 * 1024 * 1024) throw Error('visual_image_budget');
  return { image: result.data, width: result.info.width, height: result.info.height };
}
