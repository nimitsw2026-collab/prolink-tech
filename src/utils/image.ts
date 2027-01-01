export interface CompressImageOptions {
  maxWidth: number;
  maxHeight: number;
  quality?: number;
  maxDataUrlBytes?: number;
}

const MAX_RAW_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

export function estimateUtf8Bytes(text: string): number {
  return new Blob([text]).size;
}

function readFileAsDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        resolve(reader.result);
      } else {
        reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
      }
    };
    reader.onerror = () => reject(new Error('ไม่สามารถอ่านไฟล์รูปภาพได้'));
    reader.readAsDataURL(file);
  });
}

function loadImage(src: string): Promise<HTMLImageElement> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('ไฟล์นี้ไม่ใช่รูปภาพที่รองรับ'));
    img.src = src;
  });
}

export async function compressImageFile(
  file: File,
  { maxWidth, maxHeight, quality = 0.78, maxDataUrlBytes = 140 * 1024 }: CompressImageOptions
): Promise<string> {
  if (!file.type.startsWith('image/')) {
    throw new Error('กรุณาเลือกไฟล์รูปภาพเท่านั้น (JPG, PNG, WebP)');
  }
  if (file.size > MAX_RAW_FILE_BYTES) {
    throw new Error('ขนาดไฟล์รูปภาพใหญ่เกิน 10 MB กรุณาเลือกรูปที่มีขนาดเล็กลง');
  }

  const rawDataUrl = await readFileAsDataUrl(file);
  const img = await loadImage(rawDataUrl);

  let targetWidth = img.naturalWidth || img.width;
  let targetHeight = img.naturalHeight || img.height;

  const widthRatio = maxWidth / targetWidth;
  const heightRatio = maxHeight / targetHeight;
  const scale = Math.min(1, widthRatio, heightRatio);

  targetWidth = Math.max(1, Math.round(targetWidth * scale));
  targetHeight = Math.max(1, Math.round(targetHeight * scale));

  const canvas = document.createElement('canvas');
  canvas.width = targetWidth;
  canvas.height = targetHeight;

  const ctx = canvas.getContext('2d');
  if (!ctx) {
    throw new Error('เบราว์เซอร์ไม่รองรับการย่อขนาดรูปภาพ');
  }

  // Fill white background for transparent PNGs converted to JPEG
  ctx.fillStyle = '#FFFFFF';
  ctx.fillRect(0, 0, targetWidth, targetHeight);
  ctx.drawImage(img, 0, 0, targetWidth, targetHeight);

  let currentQuality = quality;
  let result = canvas.toDataURL('image/jpeg', currentQuality);

  while (estimateUtf8Bytes(result) > maxDataUrlBytes && currentQuality > 0.35) {
    currentQuality -= 0.1;
    result = canvas.toDataURL('image/jpeg', currentQuality);
  }

  // If still slightly large, scale down dimensions once more
  if (estimateUtf8Bytes(result) > maxDataUrlBytes) {
    const smallerCanvas = document.createElement('canvas');
    smallerCanvas.width = Math.max(1, Math.round(targetWidth * 0.72));
    smallerCanvas.height = Math.max(1, Math.round(targetHeight * 0.72));
    const smallerCtx = smallerCanvas.getContext('2d');
    if (smallerCtx) {
      smallerCtx.fillStyle = '#FFFFFF';
      smallerCtx.fillRect(0, 0, smallerCanvas.width, smallerCanvas.height);
      smallerCtx.drawImage(canvas, 0, 0, smallerCanvas.width, smallerCanvas.height);
      result = smallerCanvas.toDataURL('image/jpeg', 0.65);
    }
  }

  return result;
}
