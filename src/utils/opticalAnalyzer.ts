import type {
  GuideType,
  OpticalMetrics,
  ShootingMode,
  SubjectPresence,
  SubjectTargetBox,
} from '../types/photo';

const ANALYSIS_W = 96;
const ANALYSIS_H = 72;

// Spatial grid for localized saliency (prevents opposite edges averaging into an empty center!)
const GRID_COLS = 6;
const GRID_ROWS = 4;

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

export interface OpticalAnalysisOptions {
  panX?: number;
  panY?: number;
  zoom?: number;
  horizonDeg?: number;
}

export function analyzeSourcePixels(
  source: HTMLVideoElement | HTMLImageElement | HTMLCanvasElement,
  mode: ShootingMode,
  guide: GuideType,
  targetBox: SubjectTargetBox,
  options?: OpticalAnalysisOptions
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

  const zoom = options?.zoom ?? 1;
  const panX = options?.panX ?? 0;
  const panY = options?.panY ?? 0;
  const horizonDeg = options?.horizonDeg ?? 0;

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
  const edgeGrid = new Float32Array(totalPixels);
  const bins = new Array<number>(16).fill(0);

  let sumLuma = 0;
  let sumR = 0;
  let sumG = 0;
  let sumB = 0;
  let highlights = 0;
  let shadows = 0;

  // Also sample border color so we can detect figure-ground color contrast inside the target box
  let borderR = 0;
  let borderG = 0;
  let borderB = 0;
  let borderCount = 0;

  for (let y = 0; y < ANALYSIS_H; y++) {
    const isBorderY = y < 6 || y >= ANALYSIS_H - 6;
    for (let x = 0; x < ANALYSIS_W; x++) {
      const i = y * ANALYSIS_W + x;
      const off = i * 4;
      const r = imgData[off];
      const g = imgData[off + 1];
      const b = imgData[off + 2];
      const luma = 0.2126 * r + 0.7152 * g + 0.0722 * b;
      lumaGrid[i] = luma;
      sumLuma += luma;
      sumR += r;
      sumG += g;
      sumB += b;

      if (isBorderY || x < 8 || x >= ANALYSIS_W - 8) {
        borderR += r;
        borderG += g;
        borderB += b;
        borderCount++;
      }

      const binIdx = Math.min(15, Math.floor((luma / 256) * 16));
      bins[binIdx]++;

      if (luma > 242) highlights++;
      if (luma < 14) shadows++;
    }
  }

  const avgLuminance = sumLuma / totalPixels;
  const avgBorderR = borderR / Math.max(1, borderCount);
  const avgBorderG = borderG / Math.max(1, borderCount);
  const avgBorderB = borderB / Math.max(1, borderCount);

  // Global contrast (standard deviation of luminance)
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

  // Compute target rectangle in pixel coordinates
  const tLeftPct = Math.max(4, Math.min(96 - targetBox.width, targetBox.x - targetBox.width / 2));
  const tTopPct = Math.max(4, Math.min(96 - targetBox.height, targetBox.y - targetBox.height / 2));
  const tRightPct = tLeftPct + targetBox.width;
  const tBottomPct = tTopPct + targetBox.height;

  // Compute local gradient & cell-based saliency (6x4 grid)
  const cellEdgeSum = new Float32Array(GRID_COLS * GRID_ROWS);
  const cellColorDiffSum = new Float32Array(GRID_COLS * GRID_ROWS);
  const cellCount = new Float32Array(GRID_COLS * GRID_ROWS);

  let insideEdgeSum = 0;
  let insideStrongEdges = 0;
  let insideLumaSum = 0;
  let insideLumaSqSum = 0;
  let insideCount = 0;

  let outsideEdgeSum = 0;
  let outsideCount = 0;

  for (let y = 1; y < ANALYSIS_H - 1; y++) {
    const yPct = (y / ANALYSIS_H) * 100;
    const row = Math.min(GRID_ROWS - 1, Math.floor((y / ANALYSIS_H) * GRID_ROWS));
    for (let x = 1; x < ANALYSIS_W - 1; x++) {
      const xPct = (x / ANALYSIS_W) * 100;
      const col = Math.min(GRID_COLS - 1, Math.floor((x / ANALYSIS_W) * GRID_COLS));
      const idx = y * ANALYSIS_W + x;

      // Sobel-like local gradient
      const gx = Math.abs(lumaGrid[idx + 1] - lumaGrid[idx - 1]);
      const gy = Math.abs(lumaGrid[idx + ANALYSIS_W] - lumaGrid[idx - ANALYSIS_W]);
      const edge = gx + gy;
      edgeGrid[idx] = edge;

      const off = idx * 4;
      const colorDist =
        (Math.abs(imgData[off] - avgBorderR) +
          Math.abs(imgData[off + 1] - avgBorderG) +
          Math.abs(imgData[off + 2] - avgBorderB)) /
        3;

      const cellIdx = row * GRID_COLS + col;
      cellEdgeSum[cellIdx] += edge;
      cellColorDiffSum[cellIdx] += colorDist;
      cellCount[cellIdx] += 1;

      const inTarget = xPct >= tLeftPct && xPct <= tRightPct && yPct >= tTopPct && yPct <= tBottomPct;
      if (inTarget) {
        insideEdgeSum += edge;
        if (edge > 28) insideStrongEdges++;
        insideLumaSum += lumaGrid[idx];
        insideLumaSqSum += lumaGrid[idx] * lumaGrid[idx];
        insideCount++;
      } else {
        outsideEdgeSum += edge;
        outsideCount++;
      }
    }
  }

  // Evaluate each grid cell's saliency score (sharpness/structure + mild color distinctiveness)
  const cellScores: { col: number; row: number; cx: number; cy: number; edgeAvg: number; score: number }[] = [];
  for (let r = 0; r < GRID_ROWS; r++) {
    for (let c = 0; c < GRID_COLS; c++) {
      const idx = r * GRID_COLS + c;
      const cnt = Math.max(1, cellCount[idx]);
      const edgeAvg = cellEdgeSum[idx] / cnt;
      const colorAvg = cellColorDiffSum[idx] / cnt;
      // Only let color difference amplify real structure (prevents smooth gradients from looking like objects)
      const score = edgeAvg + Math.min(18, colorAvg * 0.22) * (edgeAvg > 8 ? 1 : 0.2);
      cellScores.push({
        col: c,
        row: r,
        cx: ((c + 0.5) / GRID_COLS) * 100,
        cy: ((r + 0.5) / GRID_ROWS) * 100,
        edgeAvg,
        score,
      });
    }
  }

  const sortedByScore = [...cellScores].sort((a, b) => b.score - a.score);
  const peakCell = sortedByScore[0];
  const medianCell = sortedByScore[Math.floor(sortedByScore.length / 2)];

  // Target-zone internal metrics (strictly inside targetBox!)
  const insideEdgeAvg = insideCount > 0 ? insideEdgeSum / insideCount : 0;
  const outsideEdgeAvg = outsideCount > 0 ? outsideEdgeSum / outsideCount : 0;
  const insideStrongEdgeRatio = insideCount > 0 ? insideStrongEdges / insideCount : 0;
  const insideMeanLuma = insideCount > 0 ? insideLumaSum / insideCount : avgLuminance;
  const insideVariance = Math.max(0, insideLumaSqSum / Math.max(1, insideCount) - insideMeanLuma * insideMeanLuma);
  const insideStdDev = Math.sqrt(insideVariance);

  // Peak saliency inside targetBox vs outside targetBox
  let insidePeakScore = 0;
  let outsidePeakScore = 0;
  let outsidePeakCell = peakCell;

  for (const cell of cellScores) {
    const overlapsTarget =
      cell.cx >= tLeftPct && cell.cx <= tRightPct && cell.cy >= tTopPct && cell.cy <= tBottomPct;
    if (overlapsTarget) {
      if (cell.score > insidePeakScore) insidePeakScore = cell.score;
    } else {
      if (cell.score > outsidePeakScore) {
        outsidePeakScore = cell.score;
        outsidePeakCell = cell;
      }
    }
  }

  // Localized focal center around the peak cell (NOT a global average of opposite edges!)
  let localWeightSum = 0;
  let localWeightedX = 0;
  let localWeightedY = 0;
  for (const cell of cellScores) {
    if (Math.abs(cell.col - peakCell.col) <= 1 && Math.abs(cell.row - peakCell.row) <= 1 && cell.score > 10) {
      const w = cell.score * cell.score;
      localWeightSum += w;
      localWeightedX += cell.cx * w;
      localWeightedY += cell.cy * w;
    }
  }

  const balanceX = localWeightSum > 0 ? Math.round(localWeightedX / localWeightSum) : Math.round(peakCell.cx);
  const balanceY = localWeightSum > 0 ? Math.round(localWeightedY / localWeightSum) : Math.round(peakCell.cy);

  // Estimate warmth / color temperature from R/B channel ratio
  const rbRatio = (sumR + 1) / (sumB + 1);
  const colorTempK = Math.round(Math.max(3000, Math.min(7200, 5200 - (rbRatio - 1.05) * 2400)));
  const warmthLabel =
    colorTempK < 4200 ? 'Тёплый свет' : colorTempK > 5800 ? 'Холодный свет' : 'Нейтральный дневной';

  const highlightClipPct = Math.round((highlights / totalPixels) * 100);
  const shadowClipPct = Math.round((shadows / totalPixels) * 100);
  const evDelta = Number(((avgLuminance - 125) / 55).toFixed(1));

  // Lighting diagnosis (purely factual luminance & clipping telemetry)
  let lightingStatus: OpticalMetrics['lightingStatus'] = 'optimal';
  let lightingStatusLabel = 'Свет сбалансирован';
  let liveLightingTip = 'Хороший баланс светов и теней. Базовая экспозиция 0.0 EV.';

  if (avgLuminance < 72 || shadowClipPct > 28) {
    lightingStatus = 'underexposed';
    lightingStatusLabel = 'Недостаток света';
    liveLightingTip = 'Кадр темноват: поверните объект ближе к источнику света, откройте диафрагму или поднимите ISO.';
  } else if (avgLuminance > 192 || highlightClipPct > 22) {
    lightingStatus = 'overexposed';
    lightingStatusLabel = 'Риск пересвета';
    liveLightingTip = 'Яркие участки теряют детали: укоротите выдержку или уведите экспозицию в −0.7 EV.';
  } else if (contrast > 76 && (highlightClipPct > 10 || shadowClipPct > 15)) {
    lightingStatus = 'high-contrast';
    lightingStatusLabel = 'Жёсткий контраст';
    liveLightingTip = 'Сильный перепад света и тени: перейдите в мягкую тень или поверните объект на 45° к свету.';
  } else if (mode === 'portrait') {
    liveLightingTip = 'Ровный свет по яркости. Для объёма лица поверните модель на 30–45° к источнику света.';
  }

  const rec = computeRecommendedExposure(avgLuminance, mode);

  // =========================================================================
  // HONEST SUBJECT PRESENCE & HORIZON VERIFICATION (Zero Hallucinations!)
  // =========================================================================
  const absHorizon = Math.abs(horizonDeg);
  const isHorizonLevel = absHorizon <= 2.0;

  // Thresholds grounded in real pixel gradients inside vs outside targetBox:
  // 1) Is the entire frame basically empty/flat (blank wall, uniform floor, covered lens)?
  const hasAnyDistinctStructure = peakCell.edgeAvg >= 15 && contrast >= 14;

  // 2) Is there actual visual structure/object INSIDE targetBox (not flat wood/wall)?
  const targetHasDetail =
    insideEdgeAvg >= 11.5 && insideStrongEdgeRatio >= 0.075 && insideStdDev >= 16;

  // 3) Are edges/clutter OUTSIDE targetBox significantly stronger than what's inside?
  // (Catches empty floor in center with blanket/furniture on the borders!)
  const outerDominatesTarget =
    outsidePeakScore > insidePeakScore * 1.28 ||
    (outsideEdgeAvg > insideEdgeAvg * 1.35 && !targetHasDetail);

  // 4) Is the frame uniformly busy/cluttered with no clear focal separation?
  const separationRatio = peakCell.score / Math.max(1, medianCell.score);
  const isUniformlyCluttered =
    hasAnyDistinctStructure && separationRatio < 1.32 && insideEdgeAvg < outsideEdgeAvg * 1.15;

  // 5) Is the strongest focal cluster actually positioned inside/near targetBox?
  const dx = balanceX - targetBox.x;
  const dy = balanceY - targetBox.y;
  const peakInsideTarget =
    balanceX >= tLeftPct &&
    balanceX <= tRightPct &&
    balanceY >= tTopPct &&
    balanceY <= tBottomPct;

  let subjectPresence: SubjectPresence = 'none';
  if (!hasAnyDistinctStructure) {
    subjectPresence = 'none';
  } else if (!targetHasDetail) {
    // Target zone itself is flat/empty (e.g. bare wooden floor or empty sky/wall)
    subjectPresence = outsidePeakScore >= 18 ? 'empty-zone' : 'none';
  } else if (outerDominatesTarget && !peakInsideTarget) {
    subjectPresence = 'off-target';
  } else if (isUniformlyCluttered) {
    subjectPresence = 'cluttered';
  } else if (peakInsideTarget || Math.hypot(dx, dy) < 16) {
    subjectPresence = 'focused';
  } else {
    subjectPresence = 'off-target';
  }

  // NEVER mark frame aligned if horizon is tilted OR no real focal object is inside targetBox!
  const isAlignedToTarget = isHorizonLevel && subjectPresence === 'focused';

  let statusBadge = targetBox.label;
  let liveCompositionTip = '';

  // Priority 1: Always call out tilted horizon honestly!
  if (!isHorizonLevel) {
    const tiltRounded = absHorizon >= 10 ? `${Math.round(absHorizon)}°` : `${absHorizon.toFixed(1)}°`;
    statusBadge = `Завал горизонта ${horizonDeg > 0 ? '+' : '−'}${tiltRounded}`;

    if (subjectPresence === 'none' || subjectPresence === 'empty-zone') {
      liveCompositionTip = `Горизонт завален на ${tiltRounded}, и в целевой зоне нет объекта. Сначала выровняйте камеру до зелёной линии уровня и наведите главный объект в рамку.`;
    } else if (subjectPresence === 'off-target') {
      liveCompositionTip = `Горизонт завален на ${tiltRounded}. Выровняйте камеру по центральной линии уровня, затем перенесите главный объект в целевую рамку.`;
    } else {
      liveCompositionTip = `Горизонт завален на ${tiltRounded}: выровняйте камеру, пока центральная линия уровня не станет горизонтальной и зелёной.`;
    }
  } else if (subjectPresence === 'none') {
    statusBadge = 'Нет объекта в кадре';
    liveCompositionTip =
      mode === 'portrait'
        ? 'В кадре не видно чёткого объекта. Наведите камеру на модель так, чтобы глаза попали в верхнюю часть рамки.'
        : 'В кадре не видно выраженного объекта (равномерный фон). Поместите главный предмет в целевую рамку или нажмите «ИИ-анализ».';
  } else if (subjectPresence === 'empty-zone') {
    statusBadge = 'Целевая зона пуста';
    const edgeSide =
      outsidePeakCell.cx < 33
        ? 'у левого края'
        : outsidePeakCell.cx > 67
          ? 'у правого края'
          : outsidePeakCell.cy < 35
            ? 'вверху кадра'
            : 'по краям кадра';
    liveCompositionTip = `Внутри целевой рамки сейчас пустой фон, а детали сосредоточены ${edgeSide}. Наведите главный объект прямо в рамку и уберите лишнее с краёв.`;
  } else if (subjectPresence === 'cluttered') {
    statusBadge = 'Объект сливается с фоном';
    liveCompositionTip =
      'Фон и центр почти одинаковы по контрасту — взгляд не цепляется за главный объект. Подойдите ближе к предмету или выберите более спокойный фон.';
  } else if (subjectPresence === 'off-target') {
    statusBadge = 'Сместите акцент в зону';
    const horizMove = dx > 10 ? 'левее' : dx < -10 ? 'правее' : '';
    const vertMove = dy > 10 ? 'выше' : dy < -10 ? 'ниже' : '';
    const movePhrase = [horizMove, vertMove].filter(Boolean).join(' и ');
    if (guide === 'thirds') {
      liveCompositionTip = `Основной контраст сейчас смещён от рамки. Поверните камеру, чтобы главный объект встал ${movePhrase || 'в точку третей'} («${targetBox.label}»).`;
    } else if (guide === 'diagonals') {
      liveCompositionTip = `Направьте ведущие линии по диагонали и сместите главный объект ${movePhrase || 'в целевую зону'}.`;
    } else {
      liveCompositionTip = `Самая контрастная часть кадра вне рамки — сместите камеру так, чтобы объект оказался ${movePhrase || 'внутри целевой зоны'}.`;
    }
  } else {
    // subjectPresence === 'focused' AND isHorizonLevel === true
    statusBadge = 'Горизонт 0° · Акцент в зоне';
    liveCompositionTip =
      mode === 'portrait'
        ? 'Горизонт ровный, основной контраст в целевой зоне. Проверьте резкость на глазах (для точной проверки позы нажмите «ИИ-анализ»).'
        : 'Горизонт ровный, основной визуальный акцент находится в целевой зоне. Проверьте края кадра на лишние детали и снимайте.';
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
    subjectPresence,
    statusBadge,
    isHorizonLevel,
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
