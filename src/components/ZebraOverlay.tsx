import React, { useEffect, useRef } from 'react';
import type { SourceType } from '../types/photo';

interface ZebraOverlayProps {
  enabled: boolean;
  sourceType: SourceType;
  videoRef: React.RefObject<HTMLVideoElement | null>;
  imageRef: React.RefObject<HTMLImageElement | null>;
  pan: { x: number; y: number };
  zoom: number;
  facingMode: 'environment' | 'user';
  brightnessMultiplier: number;
}

const ZEBRA_W = 160;
const ZEBRA_H = 120;

export const ZebraOverlay: React.FC<ZebraOverlayProps> = ({
  enabled,
  sourceType,
  videoRef,
  imageRef,
  pan,
  zoom,
  facingMode,
  brightnessMultiplier,
}) => {
  const canvasRef = useRef<HTMLCanvasElement | null>(null);
  const sampleCanvasRef = useRef<HTMLCanvasElement | null>(null);

  useEffect(() => {
    if (!enabled) return;

    if (!sampleCanvasRef.current) {
      const c = document.createElement('canvas');
      c.width = ZEBRA_W;
      c.height = ZEBRA_H;
      sampleCanvasRef.current = c;
    }

    let phase = 0;

    const drawZebra = () => {
      const outCanvas = canvasRef.current;
      const sampleCanvas = sampleCanvasRef.current;
      if (!outCanvas || !sampleCanvas) return;

      const outCtx = outCanvas.getContext('2d');
      const sCtx = sampleCanvas.getContext('2d', { willReadFrequently: true });
      if (!outCtx || !sCtx) return;

      let src: HTMLVideoElement | HTMLImageElement | null = null;
      let srcW = 0;
      let srcH = 0;

      if (sourceType === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
        src = videoRef.current;
        srcW = videoRef.current.videoWidth;
        srcH = videoRef.current.videoHeight;
      } else if (imageRef.current && imageRef.current.complete && imageRef.current.naturalWidth > 0) {
        src = imageRef.current;
        srcW = imageRef.current.naturalWidth;
        srcH = imageRef.current.naturalHeight;
      }

      if (!src || !srcW || !srcH) {
        outCtx.clearRect(0, 0, ZEBRA_W, ZEBRA_H);
        return;
      }

      sCtx.save();
      sCtx.clearRect(0, 0, ZEBRA_W, ZEBRA_H);

      if (sourceType === 'camera') {
        const aspect = 4 / 3;
        const srcAspect = srcW / srcH;
        let sx = 0;
        let sy = 0;
        let sw = srcW;
        let sh = srcH;
        if (srcAspect > aspect) {
          sw = srcH * aspect;
          sx = (srcW - sw) / 2;
        } else {
          sh = srcW / aspect;
          sy = (srcH - sh) / 2;
        }
        if (facingMode === 'user') {
          sCtx.translate(ZEBRA_W, 0);
          sCtx.scale(-1, 1);
        }
        sCtx.drawImage(src, sx, sy, sw, sh, 0, 0, ZEBRA_W, ZEBRA_H);
      } else {
        const visibleW = srcW / zoom;
        const visibleH = srcH / zoom;
        const maxShiftX = (srcW - visibleW) / 2;
        const maxShiftY = (srcH - visibleH) / 2;
        const sx = Math.max(0, Math.min(srcW - visibleW, (srcW - visibleW) / 2 - (pan.x / 100) * maxShiftX));
        const sy = Math.max(0, Math.min(srcH - visibleH, (srcH - visibleH) / 2 - (pan.y / 100) * maxShiftY));
        sCtx.drawImage(src, sx, sy, visibleW, visibleH, 0, 0, ZEBRA_W, ZEBRA_H);
      }
      sCtx.restore();

      try {
        const srcData = sCtx.getImageData(0, 0, ZEBRA_W, ZEBRA_H).data;
        const outImg = outCtx.createImageData(ZEBRA_W, ZEBRA_H);
        const dst = outImg.data;
        phase = (phase + 1) % 6;

        for (let y = 0; y < ZEBRA_H; y++) {
          for (let x = 0; x < ZEBRA_W; x++) {
            const i = (y * ZEBRA_W + x) * 4;
            const r = Math.min(255, srcData[i] * brightnessMultiplier);
            const g = Math.min(255, srcData[i + 1] * brightnessMultiplier);
            const b = Math.min(255, srcData[i + 2] * brightnessMultiplier);
            const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;

            const stripe = (x + y + phase) % 6 < 2;
            if (luma > 236 && stripe) {
              // Crimson zebra stripes for blown highlights
              dst[i] = 251;
              dst[i + 1] = 113;
              dst[i + 2] = 133;
              dst[i + 3] = 205;
            } else if (luma < 14 && stripe) {
              // Cool sky-blue zebra stripes for crushed shadows
              dst[i] = 56;
              dst[i + 1] = 189;
              dst[i + 2] = 248;
              dst[i + 3] = 175;
            }
          }
        }
        outCtx.putImageData(outImg, 0, 0);
      } catch {
        // ignore cross-origin canvas errors
      }
    };

    drawZebra();
    const timer = window.setInterval(drawZebra, 240);
    return () => window.clearInterval(timer);
  }, [enabled, sourceType, videoRef, imageRef, pan.x, pan.y, zoom, facingMode, brightnessMultiplier]);

  if (!enabled) return null;

  return (
    <canvas
      ref={canvasRef}
      width={ZEBRA_W}
      height={ZEBRA_H}
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
      aria-hidden="true"
    />
  );
};
