export type DeviceSaveMethod = 'shared' | 'downloaded' | 'cancelled' | 'failed';

export function dataUrlToBlob(dataUrl: string): Blob | null {
  try {
    const parts = dataUrl.split(',');
    if (parts.length < 2) return null;
    const mimeMatch = parts[0].match(/:(.*?);/);
    const mime = mimeMatch ? mimeMatch[1] : 'image/jpeg';
    const binary = atob(parts[1]);
    const len = binary.length;
    const bytes = new Uint8Array(len);
    for (let i = 0; i < len; i++) {
      bytes[i] = binary.charCodeAt(i);
    }
    return new Blob([bytes], { type: mime });
  } catch {
    return null;
  }
}

export function isMobileTouchDevice(): boolean {
  if (typeof navigator === 'undefined') return false;
  return /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);
}

/**
 * Saves a JPEG dataUrl reliably to the user's device:
 * - On mobile (iOS / Android) when preferNativeShare is true and Web Share Level 2
 *   supports file sharing, opens the native system sheet ("Save Image" / "Save to Gallery").
 * - Otherwise triggers a Blob ObjectURL download (much more reliable than raw data: URLs
 *   on mobile Chrome and desktop browsers).
 */
export async function saveImageToDevice(
  dataUrl: string,
  filename: string,
  options?: { preferNativeShare?: boolean; title?: string }
): Promise<DeviceSaveMethod> {
  const blob = dataUrlToBlob(dataUrl);
  if (!blob) return 'failed';

  const safeFilename = filename.endsWith('.jpg') || filename.endsWith('.jpeg') ? filename : `${filename}.jpg`;
  const shouldTryShare = Boolean(options?.preferNativeShare && isMobileTouchDevice());

  if (shouldTryShare && typeof navigator !== 'undefined' && typeof File !== 'undefined') {
    try {
      const file = new File([blob], safeFilename, { type: blob.type || 'image/jpeg' });
      const nav = navigator as Navigator & {
        canShare?: (data?: ShareData) => boolean;
      };
      if (typeof nav.share === 'function' && (!nav.canShare || nav.canShare({ files: [file] }))) {
        await nav.share({
          files: [file],
          title: options?.title || 'КадрМастер',
        });
        return 'shared';
      }
    } catch (err) {
      // User dismissed share sheet — do not force an extra fallback download
      if (err instanceof Error && err.name === 'AbortError') {
        return 'cancelled';
      }
      // Otherwise fall through to Blob download
    }
  }

  try {
    const objectUrl = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = objectUrl;
    link.download = safeFilename;
    link.rel = 'noopener';
    link.style.display = 'none';
    document.body.appendChild(link);
    link.click();
    document.body.removeChild(link);
    window.setTimeout(() => URL.revokeObjectURL(objectUrl), 15000);
    return 'downloaded';
  } catch {
    return 'failed';
  }
}

/**
 * Downscales large uploaded smartphone photos so they stay crisp (<= 1600px)
 * and fast to store in IndexedDB / share / crop.
 */
export function normalizeUploadedImage(dataUrl: string, maxDimension = 1600, quality = 0.88): Promise<string> {
  return new Promise((resolve) => {
    const img = new Image();
    img.onload = () => {
      try {
        const w = img.naturalWidth;
        const h = img.naturalHeight;
        if (!w || !h) {
          resolve(dataUrl);
          return;
        }
        const scale = Math.min(1, maxDimension / Math.max(w, h));
        const outW = Math.round(w * scale);
        const outH = Math.round(h * scale);
        const canvas = document.createElement('canvas');
        canvas.width = outW;
        canvas.height = outH;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          resolve(dataUrl);
          return;
        }
        ctx.drawImage(img, 0, 0, outW, outH);
        resolve(canvas.toDataURL('image/jpeg', quality));
      } catch {
        resolve(dataUrl);
      }
    };
    img.onerror = () => resolve(dataUrl);
    img.src = dataUrl;
  });
}
