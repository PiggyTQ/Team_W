import {isResumePhoto} from './resume-photo-model.js';

const MAX_FILE_BYTES = 10 * 1024 * 1024;
const PHOTO_WIDTH = 240;
const PHOTO_HEIGHT = 320;
const pngSignature = [137, 80, 78, 71, 13, 10, 26, 10];

export async function readResumePhoto(file) {
  if (file.size > MAX_FILE_BYTES) throw Error('照片不能超过 10 MB。');
  const signature = new Uint8Array(await file.slice(0, 12).arrayBuffer());
  const jpeg = signature[0] === 255 && signature[1] === 216 && signature[2] === 255;
  const png = pngSignature.every((byte, index) => signature[index] === byte);
  const webp = String.fromCharCode(...signature.subarray(0, 4)) === 'RIFF' &&
    String.fromCharCode(...signature.subarray(8, 12)) === 'WEBP';
  if (!jpeg && !png && !webp) throw Error('请选择 JPG、PNG 或 WebP 图片。');

  let bitmap;
  try {
    bitmap = await createImageBitmap(file);
    const canvas = document.createElement('canvas');
    canvas.width = PHOTO_WIDTH;
    canvas.height = PHOTO_HEIGHT;
    const context = canvas.getContext('2d', {alpha: false});
    context.fillStyle = 'white';
    context.fillRect(0, 0, PHOTO_WIDTH, PHOTO_HEIGHT);
    const scale = Math.max(PHOTO_WIDTH / bitmap.width, PHOTO_HEIGHT / bitmap.height);
    const width = bitmap.width * scale;
    const height = bitmap.height * scale;
    context.drawImage(bitmap, (PHOTO_WIDTH - width) / 2, (PHOTO_HEIGHT - height) / 2, width, height);

    for (const quality of [.89, .78, .65, .5, .38]) {
      const photo = canvas.toDataURL('image/jpeg', quality);
      if (isResumePhoto(photo)) return photo;
    }
  } catch {
    throw Error('无法读取这张照片，请换一张图片。');
  } finally {
    bitmap?.close();
  }
  throw Error('无法读取这张照片，请换一张图片。');
}
