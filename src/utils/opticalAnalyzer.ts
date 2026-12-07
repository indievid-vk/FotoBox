import type { GuideType, OpticalMetrics, ShootingMode, SubjectTargetBox } from '../types/photo';

const ANALYSIS_W = 96;
const ANALYSIS_H = 72;

let offscreenCanvas: HTMLCanvasElement | null = null;

function getOffscreenContext(): CanvasRenderingContext2D | null {
  if (typeof document === 'undefined') return null;
  if (!offscreenCanvas) {
    offscreenCanvas = document.createElement('canvas');
    offscreenCanvas.width = ANALYSIS_W;
    offscreenCanvas.height = ANALYSIS_H;
  }
  return offscreenCanvas.getContext('2d', { willReadFrequently: true });
}

export function analyzeSourcePixels(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  mode: ShootingMode,
  guide: GuideType,
  targetBox: SubjectTargetBox,
  cropTransform?: { panX: number; panY: number; zoom: number }
): OpticalMetrics | null {
  const ctx = getOffscreenContext();
  if (!ctx) return null;

  let srcW = 0;
  let srcH = 0;
  if (source instanceof HTMLVideoElement) {
    srcW = source.videoWidth;
    srcH = source.videoHeight;
  } else if (source instanceof HTMLImageElement) {
    srcW = source.naturalWidth;
    srcH = source.naturalHeight;
  } else {
    srcW = source.width;
    srcH = source.height;
  }

  if (!srcW || !srcH) return null;

  ctx.clearRect(0, 0, ANALYSIS_W, ANALYSIS_H);

  // Respect training scene pan/zoom so reframing dynamically updates real optical telemetry!
  const zoom = cropTransform?.zoom ?? 1;
  const panX = cropTransform?.panX ?? 0; // -100 to 100 (% shift)
  const panY = cropTransform?.panY ?? 0;

  const visibleW = srcW / zoom;
  const visibleH = srcH / zoom;
  const maxShiftX = (srcW - visibleW) / 2;
  const maxShiftY = (srcH - visibleH) / 2;
  const sx = Math.max(0, Math.min(srcW - visibleW, (srcW - visibleW) / 2 - (panX / 100) * maxShiftX));
  const sy = Math.max(0, Math.min(srcH - visibleH, (srcH - visibleH) / 2 - (panY / 100) * maxShiftY));

  try {
    ctx.drawImage(source, sx, sy, visibleW, visibleH, 0, 0, ANALYSIS_W, ANALYSIS_H);
  } catch {
    return null;
  }

  const imgData = ctx.getImageData(0, 0, ANALYSIS_W, ANALYSIS_H).data;
  const totalPixels = ANALYSIS_W * ANALYSIS_H;
  const lumaGrid = new Float32Array(totalPixels);
  const bins = new Array<number>(16).fill(0);

  let sumLuma = 0;
  let sumR = 0;
  let sumB = 0;
  let highlights = 0;
  let shadows = 0;

  for (let i = 0; i < totalPixels; i++) {
    const off = i * 4;
    const r = imgData[off];
    const g = imgData[off + 1];
    const b = imgData[off + 2];
    const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
    lumaGrid[i] = luma;
    sumLuma += luma;
    sumR += r;
    sumB += b;

    const binIdx = Math.min(15, Math.floor((luma / 256) * 16));
    bins[binIdx]++;

    if (luma > 242) highlights++;
    if (luma < 14) shadows++;
  }

  const avgLuminance = sumLuma / totalPixels;

  // Contrast (standard deviation of luminance)
  let varianceSum = 0;
  for (let i = 0; i < totalPixels; i++) {
    const diff = lumaGrid[i] - avgLuminance;
    varianceSum += diff * diff;
  }
  const stdDev = Math.sqrt(varianceSum / totalPixels);
  const contrast = Math.min(100, Math.round((stdDev / 95) * 100));

  // Normalize histogram bins 0..100
  const maxBin = Math.max(...bins, 1);
  const histogram = bins.map((count) => Math.round((count / maxBin) * 100));

  // Edge-weighted visual center of mass (detects where detail/subject sits in the frame)
  let weightSum = 0;
  let weightedX = 0;
  let weightedY = 0;
  for (let y = 1; y < ANALYSIS_H - 1; y++) {
    for (let x = 1; x < ANALYSIS_W - 1; x++) {
      const idx = y * ANALYSIS_W + x;
      const gx = Math.abs(lumaGrid[idx + 1] - lumaGrid[idx - 1]);
      const gy = Math.abs(lumaGrid[idx + ANALYSIS_W] - lumaGrid[idx - ANALYSIS_W]);
      const edge = gx + gy;
      if (edge > 22) {
        const w = edge * edge;
        weightSum += w;
        weightedX += (x / ANALYSIS_W) * 100 * w;
        weightedY += (y / ANALYSIS_H) * 100 * w;
      }
    }
  }

  const balanceX = weightSum > 0 ? Math.round(weightedX / weightSum) : 50;
  const balanceY = weightSum > 0 ? Math.round(weightedY / weightSum) : 50;

  // Estimate warmth / color temperature from R/B channel ratio
  const rbRatio = (sumR + 1) / (sumB + 1);
  const colorTempK = Math.round(Math.max(3000, Math.min(7200, 5200 - (rbRatio - 1.05) * 2400)));
  const warmthLabel =
    colorTempK < 4200 ? 'Тёплый свет' : colorTempK > 5800 ? 'Холодный свет' : 'Нейтральный дневной';

  const highlightClipPct = Math.round((highlights / totalPixels) * 100);
  const shadowClipPct = Math.round((shadows / totalPixels) * 100);

  // EV delta relative to balanced mid-tone (~128)
  const evDelta = Number(((avgLuminance - 125) / 55).toFixed(1));

  // Lighting diagnosis
  let lightingStatus: OpticalMetrics['lightingStatus'] = 'optimal';
  let lightingStatusLabel = 'Свет сбалансирован';
  let liveLightingTip = 'Хороший баланс светов и теней. Снимайте с базовой экспозицией 0.0 EV.';

  if (avgLuminance < 72 || shadowClipPct > 28) {
    lightingStatus = 'underexposed';
    lightingStatusLabel = 'Недостаток света';
    liveLightingTip = 'Кадр темноват: поверните объект ближе к источнику света или поднимите ISO и откройте диафрагму.';
  } else if (avgLuminance > 192 || highlightClipPct > 22) {
    lightingStatus = 'overexposed';
    lightingStatusLabel = 'Риск пересвета';
    liveLightingTip = 'Слишком яркие светлые участки: укоротите выдержку или уведите экспозицию в −0.7 EV, чтобы сохранить детали.';
  } else if (contrast > 76 && (highlightClipPct > 10 || shadowClipPct > 15)) {
    lightingStatus = 'high-contrast';
    lightingStatusLabel = 'Жёсткий контраст';
    liveLightingTip = 'Сильный перепад света и тени: переместите съёмку в мягкую тень или поверните объект под 45° к свету.';
  } else if (mode === 'portrait') {
    liveLightingTip = 'Мягкий ровный свет — идеально для кожи. Разверните лицо на 30–45° к окну или солнцу для объёма.';
  }

  // Dynamic exposure recommendation from real brightness + shooting mode
  const rec = computeRecommendedExposure(avgLuminance, mode);

  // Composition alignment check relative to targetBox (or rule-of-thirds power points)
  const dx = balanceX - targetBox.x;
  const dy = balanceY - targetBox.y;
  const dist = Math.hypot(dx, dy);
  const isAlignedToTarget = dist < 17;

  let liveCompositionTip = '';
  if (isAlignedToTarget) {
    liveCompositionTip =
      mode === 'portrait'
        ? 'Отличное кадрирование: модель в сильной зоне композиции. Проверьте линию глаз и нажимайте спуск.'
        : 'Композиция сбалансирована: главный акцент точно попадает в целевую зону кадра.';
  } else {
    const horizMove = dx > 12 ? 'левее' : dx < -12 ? 'правее' : '';
    const vertMove = dy > 12 ? 'выше' : dy < -12 ? 'ниже' : '';
    const movePhrase = [horizMove, vertMove].filter(Boolean).join(' и ');
    if (guide === 'thirds') {
      liveCompositionTip = `Сместите главный объект ${movePhrase || 'ближе к точке пересечения'} к зоне «${targetBox.label}».`;
    } else if (guide === 'diagonals') {
      liveCompositionTip = `Выровняйте ведущие линии по диагонали и сместите акцент ${movePhrase || 'в точку схода'}.`;
    } else {
      liveCompositionTip = `Попробуйте перекадрировать: сдвиньте камеру так, чтобы объект встал ${movePhrase || 'в целевую рамку'}.`;
    }
  }

  return {
    avgLuminance: Math.round(avgLuminance),
    contrast,
    highlightClipPct,
    shadowClipPct,
    colorTempK,
    warmthLabel,
    balanceX,
    balanceY,
    histogram,
    evDelta,
    lightingStatus,
    lightingStatusLabel,
    recommendedAperture: rec.aperture,
    recommendedShutter: rec.shutter,
    recommendedIso: rec.iso,
    recommendedFocal: rec.focal,
    settingsReason: rec.reason,
    liveCompositionTip,
    liveLightingTip,
    isAlignedToTarget,
  };
}

function computeRecommendedExposure(avgLuma: number, mode: ShootingMode) {
  const isDark = avgLuma < 80;
  const isBright = avgLuma > 168;

  if (mode === 'portrait') {
    if (isDark) {
      return {
        aperture: 'f/1.8',
        shutter: '1/160 с',
        iso: 'ISO 800',
        focal: '50–85 мм',
        reason: 'Открытая диафрагма f/1.8 впустит максимум света и размоет фон, а 1/160 с защитит портрет от смаза.',
      };
    }
    if (isBright) {
      return {
        aperture: 'f/2.2',
        shutter: '1/1000 с',
        iso: 'ISO 100',
        focal: '85 мм',
        reason: 'Быстрая выдержка 1/1000 с и базовое ISO 100 позволяют оставить красивое боке даже на ярком солнце.',
      };
    }
    return {
      aperture: 'f/2.0',
      shutter: '1/250 с',
      iso: 'ISO 200',
      focal: '50–85 мм',
      reason: 'f/2.0 мягко отделит лицо от фона, а выдержка 1/250 с чётко зафиксирует живую мимику.',
    };
  }

  if (mode === 'landscape') {
    if (isDark) {
      return {
        aperture: 'f/5.6',
        shutter: '1/60 с',
        iso: 'ISO 800',
        focal: '24–28 мм',
        reason: 'f/5.6 сохранит глубину резкости, но держите камеру двумя руками или используйте опору на 1/60 с.',
      };
    }
    if (isBright) {
      return {
        aperture: 'f/11',
        shutter: '1/250 с',
        iso: 'ISO 100',
        focal: '24 мм',
        reason: 'Закрытая диафрагма f/11 обеспечит звенящую резкость от переднего плана до самого горизонта.',
      };
    }
    return {
      aperture: 'f/8.0',
      shutter: '1/160 с',
      iso: 'ISO 100',
      focal: '28 мм',
      reason: 'Классическая пейзажная f/8 даёт оптимальную резкость оптики по всему полю кадра без шумов.',
    };
  }

  if (mode === 'street') {
    if (isDark) {
      return {
        aperture: 'f/2.0',
        shutter: '1/250 с',
        iso: 'ISO 1600',
        focal: '35 мм',
        reason: 'В уличной съёмке важнее поймать движение без смаза (1/250 с) — лучше поднять ISO, чем потерять резкость.',
      };
    }
    if (isBright) {
      return {
        aperture: 'f/5.6',
        shutter: '1/1000 с',
        iso: 'ISO 100',
        focal: '35 мм',
        reason: 'f/5.6 даст широкую зону резкости для быстрой реакции, а 1/1000 с заморозит шаги и жесты.',
      };
    }
    return {
      aperture: 'f/4.0',
      shutter: '1/500 с',
      iso: 'ISO 250',
      focal: '35 мм',
      reason: 'Выдержка 1/500 с мгновенно фиксирует городскую динамику, а f/4 сохраняет контекст улицы.',
    };
  }

  // object / still life
  if (isDark) {
    return {
      aperture: 'f/2.8',
      shutter: '1/100 с',
      iso: 'ISO 640',
      focal: '50 мм',
      reason: 'f/2.8 сохранит детали всего предмета в фокусе, мягко приглушив дальний фон.',
    };
  }
  if (isBright) {
    return {
      aperture: 'f/4.0',
      shutter: '1/500 с',
      iso: 'ISO 100',
      focal: '50 мм',
      reason: 'f/4.0 проработает фактуру и форму предмета целиком при минимальном уровне цифрового шума.',
    };
  }
  return {
    aperture: 'f/3.2',
    shutter: '1/160 с',
    iso: 'ISO 160',
    focal: '50 мм',
    reason: 'Оптимальная глубина резкости для предметного кадра: объект целиком резкий, а задний план мягко размыт.',
  };
}
