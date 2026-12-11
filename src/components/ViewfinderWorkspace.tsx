import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import confetti from 'canvas-confetti';
import {
  Aperture,
  Camera,
  Check,
  CheckCircle2,
  Contrast,
  Download,
  FlipHorizontal2,
  Focus,
  Grid3X3,
  Image as ImageIcon,
  Layers,
  Move,
  RefreshCw,
  RotateCcw,
  ScanEye,
  SlidersHorizontal,
  Sparkles,
  Sun,
  SwitchCamera,
  Target,
  Upload,
  UserRound,
  Volume2,
  VolumeX,
  WifiOff,
  X,
} from 'lucide-react';
import { PORTRAIT_POSES, SHOOTING_MODE_META, TRAINING_SCENES } from '../data/presets';
import type {
  AiFrameAnalysis,
  CapturedShot,
  GuideType,
  OpticalMetrics,
  PhotoMission,
  ShootingMode,
  SourceType,
  SubjectTargetBox,
} from '../types/photo';
import { analyzeSourcePixels } from '../utils/opticalAnalyzer';
import { saveImageToDevice } from '../utils/saveImageToDevice';
import { isSpeechSupported, speakCoachCue, stopVoiceCoach } from '../utils/voiceCoach';
import { ARPoseOverlay } from './ARPoseOverlay';
import { CompositionOverlay } from './CompositionOverlay';
import { ZebraOverlay } from './ZebraOverlay';

interface ViewfinderWorkspaceProps {
  mode: ShootingMode;
  onModeChange: (mode: ShootingMode) => void;
  activePoseId: string;
  onSelectPose: (poseId: string) => void;
  showArPose: boolean;
  onToggleArPose: (show: boolean) => void;
  onSaveShot: (shot: CapturedShot) => void;
  onOpenGallery: () => void;
  isOnline: boolean;
  onJumpToPortraitLibrary: () => void;
  activeMission: PhotoMission | null;
  onClearMission: () => void;
  onCompleteMission: (missionId: string) => void;
  completedMissionIds: string[];
}

const GUIDE_OPTIONS: { id: GuideType; label: string }[] = [
  { id: 'thirds', label: 'Трети' },
  { id: 'golden', label: 'Спираль' },
  { id: 'diagonals', label: 'Диагонали' },
  { id: 'center', label: 'Центр' },
  { id: 'none', label: 'Без сетки' },
];

const DEFAULT_TARGETS: Record<ShootingMode, SubjectTargetBox> = {
  portrait: { x: 60, y: 36, width: 34, height: 50, label: 'Глаза на верхней трети' },
  object: { x: 58, y: 58, width: 36, height: 36, label: 'Точка акцента предмета' },
  landscape: { x: 50, y: 38, width: 52, height: 34, label: 'Точка схода / Горизонт' },
  street: { x: 36, y: 48, width: 32, height: 54, label: 'Воздух по ходу движения' },
};

const APERTURE_STOPS = ['f/1.4', 'f/1.8', 'f/2.0', 'f/2.8', 'f/4.0', 'f/5.6', 'f/8.0', 'f/11'];
const SHUTTER_STOPS = ['1/1000 с', '1/500 с', '1/250 с', '1/125 с', '1/60 с', '1/30 с'];
const ISO_STOPS = ['ISO 100', 'ISO 200', 'ISO 400', 'ISO 800', 'ISO 1600', 'ISO 3200'];

export const ViewfinderWorkspace: React.FC<ViewfinderWorkspaceProps> = ({
  mode,
  onModeChange,
  activePoseId,
  onSelectPose,
  showArPose,
  onToggleArPose,
  onSaveShot,
  onOpenGallery,
  isOnline,
  onJumpToPortraitLibrary,
  activeMission,
  onClearMission,
  onCompleteMission,
  completedMissionIds,
}) => {
  // Media source state
  const [sourceType, setSourceType] = useState<SourceType>('scene');
  const [selectedSceneId, setSelectedSceneId] = useState<string>(TRAINING_SCENES[0].id);
  const [uploadedImageUrl, setUploadedImageUrl] = useState<string | null>(null);
  const [facingMode, setFacingMode] = useState<'environment' | 'user'>('environment');
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [cameraActive, setCameraActive] = useState(false);

  // Composition, Zebra, Voice & AR overlay controls
  const [guide, setGuide] = useState<GuideType>('thirds');
  const [flipGolden, setFlipGolden] = useState(false);
  const [showTargetZone, setShowTargetZone] = useState(true);
  const [showHorizon, setShowHorizon] = useState(true);
  const [showZebra, setShowZebra] = useState(false);
  const [voiceEnabled, setVoiceEnabled] = useState(false);
  const [horizonDeg, setHorizonDeg] = useState(0);
  const [arOpacity, setArOpacity] = useState(0.62);
  const [arMirrored, setArMirrored] = useState(false);
  const [arScale, setArScale] = useState(1);
  const [arOffset, setArOffset] = useState({ x: 0, y: 0 });
  const [isArInteracting, setIsArInteracting] = useState(false);
  const [arScaleHud, setArScaleHud] = useState<string | null>(null);
  const arHudTimerRef = useRef<number | null>(null);
  const [showArCues, setShowArCues] = useState(true);

  // Multi-touch pointer tracking for pinch-to-resize AR silhouette & pan
  const activePointersRef = useRef<Map<number, { x: number; y: number }>>(new Map());
  const pinchStartRef = useRef<{
    dist: number;
    scale: number;
    midX: number;
    midY: number;
    offsetX: number;
    offsetY: number;
  } | null>(null);
  const arDragStartRef = useRef<{ x: number; y: number; offsetX: number; offsetY: number } | null>(null);

  // Interactive framing (pan & zoom for practice scenes / uploaded photos)
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const [zoom, setZoom] = useState(1.12);
  const isDraggingRef = useRef(false);
  const dragStartRef = useRef({ x: 0, y: 0, panX: 0, panY: 0 });

  // Practice manual dials simulation
  const [practiceManual, setPracticeManual] = useState(false);
  const [apertureIdx, setApertureIdx] = useState(2); // f/2.0
  const [shutterIdx, setShutterIdx] = useState(2); // 1/250
  const [isoIdx, setIsoIdx] = useState(1); // ISO 200

  // Real-time optical telemetry & Gemini AI vision analysis
  const [metrics, setMetrics] = useState<OpticalMetrics | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AiFrameAnalysis | null>(null);
  const [isAnalyzingAi, setIsAnalyzingAi] = useState(false);
  const [aiError, setAiError] = useState<string | null>(null);
  const [autoAiEnabled, setAutoAiEnabled] = useState(false);

  // Mobile overlay bottom sheet (zero camera layout shift when opening settings)
  type MobileSheetType = 'overlays' | 'settings' | 'portrait' | 'scenes' | 'mission' | null;
  const [mobileSheet, setMobileSheet] = useState<MobileSheetType>(null);

  // Shutter flash, feedback toast & device export state
  const [shutterFlash, setShutterFlash] = useState(false);
  const [savedToast, setSavedToast] = useState<string | null>(null);
  const [lastCapturedShot, setLastCapturedShot] = useState<CapturedShot | null>(null);
  const [imageLoadFailed, setImageLoadFailed] = useState(false);
  const [autoSaveDevice, setAutoSaveDevice] = useState<boolean>(() => {
    try {
      return localStorage.getItem('kadrmaster_autosave_device_v1') === 'true';
    } catch {
      return false;
    }
  });
  const savedToastTimerRef = useRef<number | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem('kadrmaster_autosave_device_v1', String(autoSaveDevice));
    } catch {
      // ignore storage error
    }
  }, [autoSaveDevice]);

  useEffect(() => {
    return () => {
      if (savedToastTimerRef.current !== null) {
        window.clearTimeout(savedToastTimerRef.current);
      }
    };
  }, []);

  useEffect(() => {
    if (!mobileSheet) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setMobileSheet(null);
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [mobileSheet]);

  const videoRef = useRef<HTMLVideoElement | null>(null);
  const imageRef = useRef<HTMLImageElement | null>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const speechAvailable = useMemo(() => isSpeechSupported(), []);

  const activeScene = useMemo(
    () => TRAINING_SCENES.find((s) => s.id === selectedSceneId) ?? TRAINING_SCENES[0],
    [selectedSceneId]
  );

  const activePose = useMemo(
    () => PORTRAIT_POSES.find((p) => p.id === activePoseId) ?? PORTRAIT_POSES[0],
    [activePoseId]
  );

  // Pre-configure viewfinder when user launches a Photo Mission
  useEffect(() => {
    if (!activeMission) return;
    setGuide(activeMission.recommendedGuide);
    if (activeMission.recommendedSceneId && sourceType !== 'camera') {
      setSelectedSceneId(activeMission.recommendedSceneId);
      setSourceType('scene');
      setPan({ x: 0, y: 0 });
      setZoom(1.1);
    }
    if (activeMission.recommendedPoseId) {
      onSelectPose(activeMission.recommendedPoseId);
      onToggleArPose(true);
    } else {
      onToggleArPose(false);
    }
  }, [activeMission?.id]);

  // Effective target placement box: AI target > AR pose target (in portrait) > mode default
  const effectiveTargetBox: SubjectTargetBox = useMemo(() => {
    if (aiAnalysis?.subjectTarget) {
      return aiAnalysis.subjectTarget;
    }
    if (mode === 'portrait' && showArPose) {
      return activePose.targetBox;
    }
    return DEFAULT_TARGETS[mode];
  }, [aiAnalysis, mode, showArPose, activePose]);

  // Switch scene helper
  const handleSelectScene = (sceneId: string) => {
    const found = TRAINING_SCENES.find((s) => s.id === sceneId);
    if (!found) return;
    setSelectedSceneId(sceneId);
    setSourceType('scene');
    setImageLoadFailed(false);
    setPan({ x: 0, y: 0 });
    setZoom(1.1);
    onModeChange(found.mode);
    setGuide(found.recommendedGuide);
    if (found.recommendedPoseId) {
      onSelectPose(found.recommendedPoseId);
      onToggleArPose(true);
    } else {
      onToggleArPose(false);
    }
    setAiAnalysis(null);
    setAiError(null);
  };

  // Start / Stop live camera
  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(
    async (preferredFacing: 'environment' | 'user' = facingMode) => {
      stopCamera();
      setCameraError(null);

      if (!navigator.mediaDevices?.getUserMedia) {
        setCameraError(
          'Браузер не поддерживает доступ к камере. Вы можете тренироваться на учебных сценах или загрузить фото.'
        );
        return;
      }

      try {
        const stream = await navigator.mediaDevices.getUserMedia({
          video: {
            facingMode: { ideal: preferredFacing },
            width: { ideal: 1280 },
            height: { ideal: 960 },
          },
          audio: false,
        });
        streamRef.current = stream;
        if (videoRef.current) {
          videoRef.current.srcObject = stream;
          await videoRef.current.play();
        }
        setCameraActive(true);
      } catch (err) {
        const msg = err instanceof Error ? err.message : '';
        if (msg.toLowerCase().includes('permission') || msg.toLowerCase().includes('denied')) {
          setCameraError(
            'Доступ к камере запрещён. Разрешите камеру в настройках браузера или выберите учебную сцену для практики.'
          );
        } else {
          setCameraError(
            'Камера не найдена на этом устройстве. Используйте интерактивные учебные сцены или загрузите снимок.'
          );
        }
      }
    },
    [facingMode, stopCamera]
  );

  useEffect(() => {
    if (sourceType === 'camera') {
      startCamera(facingMode);
    } else {
      stopCamera();
    }
    return () => {
      stopCamera();
    };
  }, [sourceType, facingMode, startCamera, stopCamera]);

  // Stop voice speech on unmount
  useEffect(() => {
    return () => stopVoiceCoach();
  }, []);

  // Device orientation horizon level on mobile devices (handles portrait & landscape roll accurately)
  useEffect(() => {
    const handleOrientation = (e: DeviceOrientationEvent) => {
      if (typeof e.gamma !== 'number' || typeof e.beta !== 'number') return;
      if (Number.isNaN(e.gamma) || Number.isNaN(e.beta)) return;

      const screenAngle =
        typeof window.screen?.orientation?.angle === 'number' ? window.screen.orientation.angle : 0;

      let roll = e.gamma;
      if (screenAngle === 90) {
        roll = e.beta;
      } else if (screenAngle === 270 || screenAngle === -90) {
        roll = -e.beta;
      } else if (screenAngle === 180) {
        roll = -e.gamma;
      }

      const clamped = Math.max(-35, Math.min(35, Math.round(roll * 2) / 2));
      setHorizonDeg(clamped);
    };
    window.addEventListener('deviceorientation', handleOrientation);
    return () => window.removeEventListener('deviceorientation', handleOrientation);
  }, []);

  // Real-time local pixel optical analyzer loop (works 100% offline!)
  const runOpticalPass = useCallback(() => {
    if (sourceType === 'camera' && videoRef.current && videoRef.current.readyState >= 2) {
      const result = analyzeSourcePixels(videoRef.current, mode, guide, effectiveTargetBox, {
        horizonDeg,
      });
      if (result) setMetrics(result);
    } else if ((sourceType === 'scene' || sourceType === 'upload') && imageRef.current && imageRef.current.complete) {
      const result = analyzeSourcePixels(imageRef.current, mode, guide, effectiveTargetBox, {
        panX: pan.x,
        panY: pan.y,
        zoom,
        horizonDeg,
      });
      if (result) setMetrics(result);
    }
  }, [sourceType, mode, guide, effectiveTargetBox, pan.x, pan.y, zoom, horizonDeg]);

  useEffect(() => {
    runOpticalPass();
    const interval = window.setInterval(runOpticalPass, 450);
    return () => window.clearInterval(interval);
  }, [runOpticalPass]);

  // Capture current viewfinder frame as clean JPEG base64 (preserves natural phone orientation)
  const captureFrameBase64 = useCallback(
    (maxLongSide = 1080, quality = 0.86): string | null => {
      const canvas = document.createElement('canvas');
      let srcEl: HTMLVideoElement | HTMLImageElement | null = null;
      let srcW = 0;
      let srcH = 0;

      if (sourceType === 'camera' && videoRef.current && videoRef.current.videoWidth > 0 && videoRef.current.videoHeight > 0) {
        srcEl = videoRef.current;
        srcW = videoRef.current.videoWidth;
        srcH = videoRef.current.videoHeight;
      } else if (imageRef.current && imageRef.current.naturalWidth > 0 && imageRef.current.naturalHeight > 0) {
        srcEl = imageRef.current;
        srcW = imageRef.current.naturalWidth;
        srcH = imageRef.current.naturalHeight;
      }

      if (!srcEl || !srcW || !srcH) return null;

      let outW: number;
      let outH: number;

      if (sourceType === 'camera') {
        const scale = Math.min(1, maxLongSide / Math.max(srcW, srcH));
        outW = Math.max(1, Math.round(srcW * scale));
        outH = Math.max(1, Math.round(srcH * scale));
      } else {
        const aspect = 4 / 3;
        outW = Math.min(maxLongSide, srcW);
        outH = Math.round(outW / aspect);
      }

      canvas.width = outW;
      canvas.height = outH;

      const ctx = canvas.getContext('2d');
      if (!ctx) return null;

      if (practiceManual) {
        try {
          const evOffset = (2 - apertureIdx) * 0.45 + (shutterIdx - 2) * 0.55 + (isoIdx - 1) * 0.5;
          const mult = Math.max(0.42, Math.min(1.85, 1 + evOffset * 0.28));
          ctx.filter = `brightness(${mult.toFixed(2)})`;
        } catch {
          // ignore unsupported filter
        }
      }

      if (sourceType === 'camera') {
        if (facingMode === 'user') {
          ctx.translate(outW, 0);
          ctx.scale(-1, 1);
        }
        ctx.drawImage(srcEl, 0, 0, srcW, srcH, 0, 0, outW, outH);
      } else {
        const visibleW = srcW / zoom;
        const visibleH = srcH / zoom;
        const maxShiftX = (srcW - visibleW) / 2;
        const maxShiftY = (srcH - visibleH) / 2;
        const sx = Math.max(0, Math.min(srcW - visibleW, (srcW - visibleW) / 2 - (pan.x / 100) * maxShiftX));
        const sy = Math.max(0, Math.min(srcH - visibleH, (srcH - visibleH) / 2 - (pan.y / 100) * maxShiftY));
        ctx.drawImage(srcEl, sx, sy, visibleW, visibleH, 0, 0, outW, outH);
      }

      try {
        return canvas.toDataURL('image/jpeg', quality);
      } catch {
        if (sourceType === 'upload' && uploadedImageUrl?.startsWith('data:')) {
          return uploadedImageUrl;
        }
        return null;
      }
    },
    [sourceType, facingMode, zoom, pan.x, pan.y, practiceManual, apertureIdx, shutterIdx, isoIdx, uploadedImageUrl]
  );

  // Trigger Gemini Vision AI frame analysis (strictly online-guarded)
  const runAiAnalysis = useCallback(async () => {
    if (!isOnline) {
      setAiError('Нет подключения к интернету. Работает встроенный офлайн-анализ экспозиции и композиции.');
      return;
    }
    if (isAnalyzingAi) return;

    const dataUrl = captureFrameBase64(640, 0.78);
    if (!dataUrl) {
      setAiError('Сначала включите камеру или выберите учебную сцену.');
      return;
    }

    const base64 = dataUrl.split(',')[1];
    if (!base64) return;

    setIsAnalyzingAi(true);
    setAiError(null);

    try {
      const res = await fetch('/api/analyze-frame', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: base64,
          mimeType: 'image/jpeg',
          mode,
          metrics: metrics
            ? {
                avgLuminance: metrics.avgLuminance,
                contrast: metrics.contrast,
                balanceX: metrics.balanceX,
                balanceY: metrics.balanceY,
                horizonDeg,
              }
            : { horizonDeg },
        }),
      });

      if (res.status === 404) {
        setAiError(
          'ИИ-разбор кадра доступен в полной версии с сервером. Сейчас работают офлайн-подсказки: свет, композиция и AR-позы.'
        );
        return;
      }

      const payload = await res.json();
      if (!res.ok) {
        setAiError(payload?.error || 'Не удалось выполнить ИИ-анализ кадра.');
        return;
      }

      if (payload?.analysis) {
        const result: AiFrameAnalysis = {
          ...payload.analysis,
          timestamp: Date.now(),
        };
        setAiAnalysis(result);

        if (voiceEnabled && result.quickAction) {
          speakCoachCue(result.quickAction, { force: true });
        }

        if (['thirds', 'golden', 'diagonals', 'center'].includes(result.recommendedGuide)) {
          setGuide(result.recommendedGuide as GuideType);
        }

        if (result.isHumanDetected) {
          if (mode !== 'portrait') {
            onModeChange('portrait');
          }
          if (result.recommendedPoseId && PORTRAIT_POSES.some((p) => p.id === result.recommendedPoseId)) {
            onSelectPose(result.recommendedPoseId);
            onToggleArPose(true);
          }
        }
      }
    } catch {
      setAiError('Ошибка соединения с сервером анализа. Продолжается офлайн-замер света.');
    } finally {
      setIsAnalyzingAi(false);
    }
  }, [
    isOnline,
    isAnalyzingAi,
    captureFrameBase64,
    mode,
    metrics,
    horizonDeg,
    voiceEnabled,
    onModeChange,
    onSelectPose,
    onToggleArPose,
  ]);

  // Optional auto AI refresh loop when enabled and online
  useEffect(() => {
    if (!autoAiEnabled || !isOnline) return;
    const timer = window.setInterval(() => {
      runAiAnalysis();
    }, 6500);
    return () => window.clearInterval(timer);
  }, [autoAiEnabled, isOnline, runAiAnalysis]);

  // Handle photo upload
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setUploadedImageUrl(reader.result);
        setSourceType('upload');
        setImageLoadFailed(false);
        setPan({ x: 0, y: 0 });
        setZoom(1);
        setAiAnalysis(null);
        setAiError(null);
      }
    };
    reader.readAsDataURL(file);
    e.target.value = '';
  };

  const flashArScaleHud = (scaleVal: number) => {
    setArScaleHud(`AR ${Math.round(scaleVal * 100)}%`);
    if (arHudTimerRef.current !== null) {
      window.clearTimeout(arHudTimerRef.current);
    }
    arHudTimerRef.current = window.setTimeout(() => {
      setArScaleHud(null);
      arHudTimerRef.current = null;
    }, 1100);
  };

  // Multi-touch pinch-to-resize AR silhouettes + drag-to-reframe handlers
  const handlePointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    // Ignore taps on interactive HUD buttons inside viewfinder
    if ((e.target as HTMLElement)?.closest('button, input, a, label')) return;

    activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    try {
      e.currentTarget.setPointerCapture(e.pointerId);
    } catch {
      // ignore if capture is unavailable
    }

    // Two-finger pinch gesture -> resize & move AR silhouette smoothly
    if (showArPose && activePointersRef.current.size === 2) {
      isDraggingRef.current = false;
      arDragStartRef.current = null;
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      pinchStartRef.current = {
        dist: Math.max(12, dist),
        scale: arScale,
        midX: (pts[0].x + pts[1].x) / 2,
        midY: (pts[0].y + pts[1].y) / 2,
        offsetX: arOffset.x,
        offsetY: arOffset.y,
      };
      setIsArInteracting(true);
      flashArScaleHud(arScale);
      return;
    }

    // Single-finger drag on live camera with AR active -> nudge silhouette position
    if (sourceType === 'camera' && showArPose && activePointersRef.current.size === 1) {
      arDragStartRef.current = {
        x: e.clientX,
        y: e.clientY,
        offsetX: arOffset.x,
        offsetY: arOffset.y,
      };
      setIsArInteracting(true);
      return;
    }

    if (sourceType === 'camera') return;
    isDraggingRef.current = true;
    dragStartRef.current = { x: e.clientX, y: e.clientY, panX: pan.x, panY: pan.y };
  };

  const handlePointerMove = (e: React.PointerEvent<HTMLDivElement>) => {
    if (activePointersRef.current.has(e.pointerId)) {
      activePointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    }

    if (showArPose && pinchStartRef.current && activePointersRef.current.size >= 2) {
      const pts = Array.from(activePointersRef.current.values());
      const dist = Math.hypot(pts[1].x - pts[0].x, pts[1].y - pts[0].y);
      const ratio = dist / pinchStartRef.current.dist;
      const nextScale = Math.max(0.5, Math.min(1.8, pinchStartRef.current.scale * ratio));
      const midX = (pts[0].x + pts[1].x) / 2;
      const midY = (pts[0].y + pts[1].y) / 2;
      const nextX = Math.max(-140, Math.min(140, pinchStartRef.current.offsetX + (midX - pinchStartRef.current.midX)));
      const nextY = Math.max(-140, Math.min(140, pinchStartRef.current.offsetY + (midY - pinchStartRef.current.midY)));
      setArScale(nextScale);
      setArOffset({ x: nextX, y: nextY });
      flashArScaleHud(nextScale);
      return;
    }

    if (showArPose && arDragStartRef.current && activePointersRef.current.size === 1) {
      const dx = e.clientX - arDragStartRef.current.x;
      const dy = e.clientY - arDragStartRef.current.y;
      setArOffset({
        x: Math.max(-140, Math.min(140, arDragStartRef.current.offsetX + dx)),
        y: Math.max(-140, Math.min(140, arDragStartRef.current.offsetY + dy)),
      });
      return;
    }

    if (!isDraggingRef.current) return;
    const dx = e.clientX - dragStartRef.current.x;
    const dy = e.clientY - dragStartRef.current.y;
    setPan({
      x: Math.max(-100, Math.min(100, dragStartRef.current.panX + dx * 0.45)),
      y: Math.max(-100, Math.min(100, dragStartRef.current.panY + dy * 0.45)),
    });
  };

  const handlePointerUp = (e: React.PointerEvent<HTMLDivElement>) => {
    activePointersRef.current.delete(e.pointerId);
    if (activePointersRef.current.size < 2) {
      pinchStartRef.current = null;
    }
    if (activePointersRef.current.size === 0) {
      arDragStartRef.current = null;
      isDraggingRef.current = false;
      setIsArInteracting(false);
    }
    try {
      if (e.currentTarget.hasPointerCapture(e.pointerId)) {
        e.currentTarget.releasePointerCapture(e.pointerId);
      }
    } catch {
      // ignore
    }
  };

  // Trackpad pinch / Ctrl+wheel desktop AR resizing
  const handleViewfinderWheel = (e: React.WheelEvent<HTMLDivElement>) => {
    if (!showArPose || (!e.ctrlKey && !e.shiftKey)) return;
    e.preventDefault();
    const delta = -e.deltaY * 0.004;
    setArScale((prev) => {
      const next = Math.max(0.5, Math.min(1.8, prev + delta));
      flashArScaleHud(next);
      return next;
    });
  };

  // Simulated exposure brightness multiplier when user turns on Manual Practice Dials
  const manualBrightnessMultiplier = useMemo(() => {
    if (!practiceManual) return 1;
    const evOffset = (2 - apertureIdx) * 0.45 + (shutterIdx - 2) * 0.55 + (isoIdx - 1) * 0.5;
    return Math.max(0.42, Math.min(1.85, 1 + evOffset * 0.28));
  }, [practiceManual, apertureIdx, shutterIdx, isoIdx]);

  const manualVisualFilter = practiceManual ? `brightness(${manualBrightnessMultiplier.toFixed(2)})` : undefined;

  // Clear stale AI tips when switching shooting mode or after 12s on live moving camera
  useEffect(() => {
    setAiAnalysis(null);
  }, [mode, sourceType]);

  useEffect(() => {
    if (!aiAnalysis || sourceType !== 'camera') return;
    const timer = window.setTimeout(() => {
      setAiAnalysis(null);
    }, 12000);
    return () => window.clearTimeout(timer);
  }, [aiAnalysis, sourceType]);

  // Evaluate live Active Mission conditions
  const missionChecks = useMemo(() => {
    if (!activeMission) return null;
    const items: { label: string; ok: boolean }[] = [
      {
        label: `Режим «${SHOOTING_MODE_META[activeMission.mode].label}»`,
        ok: mode === activeMission.mode,
      },
    ];
    if (activeMission.requireLevelHorizon) {
      items.push({ label: 'Ровный горизонт (±2°)', ok: Math.abs(horizonDeg) <= 2.0 });
    }
    if (activeMission.requireAlignedSubject) {
      items.push({ label: 'Объект в целевой зоне', ok: Boolean(metrics?.isAlignedToTarget) });
    }
    if (activeMission.requireOptimalLight) {
      items.push({
        label: 'Сбалансированный свет',
        ok: metrics?.lightingStatus === 'optimal',
      });
    }
    if (activeMission.requireAiCheck) {
      items.push({ label: 'Выполнен «ИИ-анализ»', ok: Boolean(aiAnalysis) });
    }
    const allReady = items.every((i) => i.ok);
    return { items, allReady };
  }, [activeMission, mode, horizonDeg, metrics, aiAnalysis]);

  // Display values (AI overrides local recommendations when freshly analyzed)
  const displayAperture = practiceManual
    ? APERTURE_STOPS[apertureIdx]
    : aiAnalysis?.cameraSettings.aperture ?? metrics?.recommendedAperture ?? 'f/2.0';
  const displayShutter = practiceManual
    ? SHUTTER_STOPS[shutterIdx]
    : aiAnalysis?.cameraSettings.shutter ?? metrics?.recommendedShutter ?? '1/250 с';
  const displayIso = practiceManual
    ? ISO_STOPS[isoIdx]
    : aiAnalysis?.cameraSettings.iso ?? metrics?.recommendedIso ?? 'ISO 200';
  const displayFocal =
    aiAnalysis?.cameraSettings.focalLength ??
    (mode === 'portrait' ? activePose.recommendedSettings.focalLength : metrics?.recommendedFocal ?? '50 мм');

  const isHorizonLevel = Math.abs(horizonDeg) <= 2.0;
  const isFrameTrulyAligned =
    isHorizonLevel &&
    (aiAnalysis ? aiAnalysis.hasClearSubject && aiAnalysis.isCompositionGood : Boolean(metrics?.isAlignedToTarget));

  const isPortraitContext = mode === 'portrait' || Boolean(aiAnalysis?.isHumanDetected);
  const currentSceneSrc = sourceType === 'upload' && uploadedImageUrl ? uploadedImageUrl : activeScene.imageUrl;

  // Honest live status badge & coaching tip (live tilted horizon ALWAYS overrides stale praise!)
  const liveStatusLabel = !isHorizonLevel
    ? `Завал горизонта ${horizonDeg > 0 ? '+' : '−'}${
        Math.abs(horizonDeg) >= 10 ? Math.round(Math.abs(horizonDeg)) : Math.abs(horizonDeg).toFixed(1)
      }°`
    : aiAnalysis
      ? !aiAnalysis.hasClearSubject
        ? 'Нет объекта в кадре'
        : aiAnalysis.isCompositionGood
          ? `Горизонт 0° · ${aiAnalysis.subjectSummary}`
          : aiAnalysis.subjectSummary
      : metrics?.statusBadge ?? effectiveTargetBox.label;

  const liveQuickPrompt = !isHorizonLevel
    ? metrics?.liveCompositionTip ??
      `Горизонт завален на ${Math.round(Math.abs(horizonDeg))}° — выровняйте камеру до зелёной линии уровня.`
    : aiAnalysis?.quickAction ??
      metrics?.liveCompositionTip ??
      'Наведите главный объект в целевую рамку композиции.';

  // Hands-free Russian Voice Coach live guidance
  useEffect(() => {
    if (!voiceEnabled) {
      stopVoiceCoach();
      return;
    }
    if (liveQuickPrompt) {
      speakCoachCue(liveQuickPrompt, { cooldownMs: 6500 });
    }
  }, [voiceEnabled, liveQuickPrompt]);

  const handleToggleVoice = () => {
    if (!speechAvailable) return;
    setVoiceEnabled((prev) => {
      const next = !prev;
      if (next) {
        speakCoachCue('Голосовой помощник включён. ' + liveQuickPrompt, { force: true });
      } else {
        stopVoiceCoach();
      }
      return next;
    });
  };

  const handleSpeakModelDirection = () => {
    if (!speechAvailable) return;
    const poseLine = aiAnalysis?.isHumanDetected
      ? `${aiAnalysis.portraitAdvice.pose} ${aiAnalysis.portraitAdvice.expression}`
      : `${activePose.poseTip} ${activePose.expressionTip}`;
    speakCoachCue(poseLine, { force: true });
  };

  const showTransientToast = (message: string, durationMs = 4500) => {
    setSavedToast(message);
    if (savedToastTimerRef.current !== null) {
      window.clearTimeout(savedToastTimerRef.current);
    }
    savedToastTimerRef.current = window.setTimeout(() => {
      setSavedToast(null);
      savedToastTimerRef.current = null;
    }, durationMs);
  };

  const handleSaveShotToDevice = async (shot: CapturedShot) => {
    const res = await saveImageToDevice(shot.dataUrl, `kadrmaster-${shot.id}.jpg`, {
      preferNativeShare: true,
      title: 'Снимок из КадрМастер',
    });
    if (res === 'shared') {
      showTransientToast('Готово! Выберите «Сохранить изображение» в меню телефона.', 3600);
    } else if (res === 'downloaded') {
      showTransientToast('JPG сохранён в Загрузки / фотогалерею устройства.', 3600);
    } else if (res === 'failed') {
      showTransientToast('Не удалось выгрузить файл — откройте вкладку «Снимки» и нажмите «Скачать».', 4000);
    }
  };

  // Shutter capture
  const handleCaptureShot = () => {
    const dataUrl = captureFrameBase64(1200, 0.88);
    if (!dataUrl) {
      setLastCapturedShot(null);
      showTransientToast(
        sourceType === 'camera'
          ? 'Камера ещё запускается — подождите секунду и нажмите «Снять» снова.'
          : 'Изображение ещё загружается — попробуйте ещё раз.',
        3200
      );
      return;
    }

    setShutterFlash(true);
    window.setTimeout(() => setShutterFlash(false), 180);

    const missionCompletedNow = Boolean(activeMission && missionChecks?.allReady);

    const shot: CapturedShot = {
      id: `shot-${Date.now()}`,
      dataUrl,
      createdAt: new Date().toLocaleTimeString('ru-RU', { hour: '2-digit', minute: '2-digit' }),
      mode,
      guide,
      poseName: mode === 'portrait' && showArPose ? activePose.name : null,
      aperture: displayAperture,
      shutter: displayShutter,
      iso: displayIso,
      note: aiAnalysis?.quickAction || metrics?.liveCompositionTip || 'Тренировочный снимок',
      aiSummary: aiAnalysis?.compositionAdvice,
      missionId: missionCompletedNow && activeMission ? activeMission.id : undefined,
    };

    onSaveShot(shot);
    setLastCapturedShot(shot);

    if (autoSaveDevice) {
      void saveImageToDevice(shot.dataUrl, `kadrmaster-${shot.id}.jpg`, { preferNativeShare: false });
    }

    if (missionCompletedNow && activeMission) {
      onCompleteMission(activeMission.id);
      showTransientToast(`Миссия выполнена: «${activeMission.title}»!`, 5200);
      if (voiceEnabled) {
        speakCoachCue(`Отличный кадр! Миссия ${activeMission.title} выполнена.`, { force: true });
      }
      try {
        confetti({ particleCount: 65, spread: 60, origin: { y: 0.65 } });
      } catch {
        // ignore
      }
    } else {
      showTransientToast(
        autoSaveDevice ? 'Снимок сохранён в «Снимки» и на устройство' : 'Снимок сохранён в «Снимки»',
        5200
      );
      if (voiceEnabled) {
        speakCoachCue('Снимок сохранён.', { force: true });
      }
    }
  };

  const hasCustomOverlayActive = showZebra || (showArPose && isPortraitContext) || guide !== 'thirds' || voiceEnabled;

  // Shared Panel Content: Optimal Exposure Settings & Manual Dials
  const renderExposureSettingsCard = (translucentSheet = false) => (
    <section
      className={`rounded-2xl border p-4 sm:p-5 transition ${
        translucentSheet
          ? 'border-white/15 bg-black/30 backdrop-blur-[4px]'
          : 'border-[#26262C] bg-[#141418]'
      }`}
    >
      <div className="mb-3.5 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#F4F4F5]">Оптимальные настройки</h2>
        <button
          type="button"
          onClick={() => setPracticeManual((v) => !v)}
          className={`inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium whitespace-nowrap transition ${
            practiceManual
              ? 'border-[#F2B705]/60 bg-[#F2B705]/20 text-[#F2B705]'
              : 'border-[#26262C] bg-[#0A0A0C]/70 text-[#9A9AA6] hover:text-[#F4F4F5]'
          }`}
        >
          <SlidersHorizontal className="h-3.5 w-3.5" />
          {practiceManual ? 'Свои крутилки' : 'Покрутить'}
        </button>
      </div>

      <div
        className={`grid grid-cols-3 gap-2 border-b pb-3.5 sm:gap-2.5 ${
          translucentSheet ? 'border-white/12' : 'border-[#26262C]'
        }`}
      >
        <div
          className={`min-w-0 rounded-xl p-2.5 sm:p-3 ${
            translucentSheet ? 'bg-black/35' : 'bg-[#0D0D11]'
          }`}
        >
          <div className="truncate text-[11px] text-[#B8B8C4]">Диафрагма</div>
          <div className="mt-1 truncate font-telemetry text-sm font-semibold text-[#F2B705] sm:text-lg">
            {displayAperture}
          </div>
        </div>
        <div
          className={`min-w-0 rounded-xl p-2.5 sm:p-3 ${
            translucentSheet ? 'bg-black/35' : 'bg-[#0D0D11]'
          }`}
        >
          <div className="truncate text-[11px] text-[#B8B8C4]">Выдержка</div>
          <div className="mt-1 truncate font-telemetry text-sm font-semibold text-[#F4F4F5] sm:text-lg">
            {displayShutter}
          </div>
        </div>
        <div
          className={`min-w-0 rounded-xl p-2.5 sm:p-3 ${
            translucentSheet ? 'bg-black/35' : 'bg-[#0D0D11]'
          }`}
        >
          <div className="truncate text-[11px] text-[#B8B8C4]">Чувствит.</div>
          <div className="mt-1 truncate font-telemetry text-sm font-semibold text-[#F4F4F5] sm:text-base">
            {displayIso}
          </div>
        </div>
      </div>

      {practiceManual && (
        <div
          className={`space-y-2.5 border-b py-3.5 ${
            translucentSheet ? 'border-white/12' : 'border-[#26262C]'
          }`}
        >
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[#E4E4EC]">Диафрагма (размытие фона)</span>
              <span className="font-telemetry font-semibold text-[#F2B705]">{APERTURE_STOPS[apertureIdx]}</span>
            </div>
            <input
              type="range"
              min={0}
              max={APERTURE_STOPS.length - 1}
              value={apertureIdx}
              onChange={(e) => setApertureIdx(Number(e.target.value))}
              className="camera-dial w-full"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[#E4E4EC]">Выдержка (заморозка движения)</span>
              <span className="font-telemetry font-semibold text-[#F4F4F5]">{SHUTTER_STOPS[shutterIdx]}</span>
            </div>
            <input
              type="range"
              min={0}
              max={SHUTTER_STOPS.length - 1}
              value={shutterIdx}
              onChange={(e) => setShutterIdx(Number(e.target.value))}
              className="camera-dial w-full"
            />
          </div>
          <div>
            <div className="mb-1 flex justify-between text-xs">
              <span className="text-[#E4E4EC]">ISO (яркость в темноте)</span>
              <span className="font-telemetry font-semibold text-[#F4F4F5]">{ISO_STOPS[isoIdx]}</span>
            </div>
            <input
              type="range"
              min={0}
              max={ISO_STOPS.length - 1}
              value={isoIdx}
              onChange={(e) => setIsoIdx(Number(e.target.value))}
              className="camera-dial w-full"
            />
          </div>
        </div>
      )}

      <div className="mt-3 space-y-2 text-sm">
        <div className="flex items-center justify-between text-xs text-[#C8C8D2]">
          <span>Оптика · {displayFocal}</span>
          <span>
            {aiAnalysis?.cameraSettings.whiteBalance ??
              (metrics ? `${metrics.colorTempK}K · ${metrics.warmthLabel}` : '5200K · Дневной')}
          </span>
        </div>
        {!translucentSheet && (
          <p className="text-[13px] leading-relaxed text-[#D4D4DC]">
            {aiAnalysis?.cameraSettings.reason ??
              metrics?.settingsReason ??
              'Подбираем экспозицию под освещённость сцены...'}
          </p>
        )}
        <label
          className={`mt-2 flex cursor-pointer items-center justify-between gap-2 border-t pt-2.5 text-xs text-[#E4E4EC] ${
            translucentSheet ? 'border-white/12' : 'border-[#26262C]'
          }`}
        >
          <span>Автосохранение JPG в телефон</span>
          <input
            type="checkbox"
            checked={autoSaveDevice}
            onChange={(e) => setAutoSaveDevice(e.target.checked)}
            className="h-4 w-4 accent-[#F2B705]"
          />
        </label>
      </div>
    </section>
  );

  // Shared Panel Content: Light & Composition Diagnostics
  const renderLightAndCompCard = () => (
    <section className="rounded-2xl border border-[#26262C] bg-[#141418] p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 className="text-base font-semibold text-[#F4F4F5]">Свет и композиция</h2>
        <label className="inline-flex cursor-pointer items-center gap-2 text-xs text-[#9A9AA6]">
          <input
            type="checkbox"
            checked={autoAiEnabled}
            disabled={!isOnline}
            onChange={(e) => setAutoAiEnabled(e.target.checked)}
            className="h-4 w-4 accent-[#F2B705]"
          />
          <span>Авто ИИ (6 с)</span>
        </label>
      </div>

      {!isOnline && (
        <div className="mb-3 flex items-center gap-2 rounded-xl border border-[#2E2E36] bg-[#0D0D11] px-3 py-2 text-xs text-[#D4D4DC]">
          <WifiOff className="h-4 w-4 shrink-0 text-[#F2B705]" />
          <span>Офлайн-режим: работает локальный анализ света, зебра, голос и сетка.</span>
        </div>
      )}

      {aiError && (
        <div className="mb-3 rounded-xl border border-[#E11D48]/35 bg-[#E11D48]/10 px-3 py-2 text-xs text-[#FCA5A5]">
          {aiError}
        </div>
      )}

      <div className="space-y-3.5">
        <div>
          <div className="mb-1 flex items-center justify-between text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F4F5]">
              <Sun className="h-3.5 w-3.5 text-[#F2B705]" />
              Освещение
            </span>
            <span
              className={`font-medium ${
                metrics?.lightingStatus === 'optimal'
                  ? 'text-[#10B981]'
                  : metrics?.lightingStatus === 'overexposed'
                    ? 'text-[#FB7185]'
                    : 'text-[#F2B705]'
              }`}
            >
              {metrics?.lightingStatusLabel ?? 'Замер...'}
            </span>
          </div>
          <p className="text-[13px] leading-relaxed text-[#D4D4DC]">
            {aiAnalysis?.lightingAdvice ?? metrics?.liveLightingTip ?? activeScene.lightingSummary}
          </p>
        </div>

        <div className="h-px bg-[#26262C]" />

        <div>
          <div className="mb-1 flex flex-wrap items-center justify-between gap-1 text-xs">
            <span className="inline-flex items-center gap-1.5 font-medium text-[#F4F4F5]">
              <ScanEye className="h-3.5 w-3.5 text-[#F2B705]" />
              Композиция и горизонт
            </span>
            <span
              className={`font-medium ${
                !isHorizonLevel
                  ? 'text-[#FB7185]'
                  : isFrameTrulyAligned
                    ? 'text-[#10B981]'
                    : 'text-[#F2B705]'
              }`}
            >
              {liveStatusLabel}
            </span>
          </div>
          <p className="text-[13px] leading-relaxed text-[#D4D4DC]">
            {!isHorizonLevel
              ? metrics?.liveCompositionTip
              : aiAnalysis?.compositionAdvice ?? metrics?.liveCompositionTip}
          </p>
        </div>
      </div>
    </section>
  );

  // Shared Panel Content: Portrait & AR Pose Coaching
  const renderPortraitCoachCard = (compactInSheet = false) => (
    <section
      className={
        compactInSheet
          ? 'space-y-4'
          : 'rounded-2xl border border-[#F2B705]/35 bg-[#141418] p-4 sm:p-5'
      }
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          {!compactInSheet && <Layers className="h-4 w-4 shrink-0 text-[#F2B705]" />}
          <h2 className="text-sm font-semibold text-[#F4F4F5] sm:text-base">
            {compactInSheet ? 'Силуэт и подсказки модели' : 'Портрет и AR-поза'}
          </h2>
        </div>
        <div className="flex items-center gap-2">
          {compactInSheet && (
            <button
              type="button"
              onClick={() => onToggleArPose(!showArPose)}
              className={`inline-flex min-h-[34px] items-center gap-1.5 rounded-lg border px-2.5 text-xs font-medium transition ${
                showArPose
                  ? 'border-[#F2B705]/60 bg-[#F2B705]/15 text-[#F2B705]'
                  : 'border-[#26262C] bg-[#0D0D11] text-[#9A9AA6]'
              }`}
            >
              <UserRound className="h-3.5 w-3.5" />
              {showArPose ? 'AR вкл' : 'AR выкл'}
            </button>
          )}
          {speechAvailable && (
            <button
              type="button"
              onClick={handleSpeakModelDirection}
              title="Озвучить подсказку позы и эмоции вслух для модели"
              className="inline-flex min-h-[34px] items-center gap-1 rounded-lg border border-[#26262C] bg-[#0D0D11] px-2.5 text-xs text-[#D4D4DC] whitespace-nowrap hover:border-[#F2B705]/50 hover:text-[#F2B705]"
            >
              <Volume2 className="h-3.5 w-3.5" />
              Модели
            </button>
          )}
          <button
            type="button"
            onClick={() => {
              setMobileSheet(null);
              onJumpToPortraitLibrary();
            }}
            className="text-xs font-medium text-[#F2B705] whitespace-nowrap hover:underline"
          >
            Все {PORTRAIT_POSES.length} поз →
          </button>
        </div>
      </div>

      {/* Compact AR Pose selector (all poses) */}
      <div className="grid max-h-40 grid-cols-2 gap-1.5 overflow-y-auto pr-0.5">
        {PORTRAIT_POSES.map((pose) => {
          const active = pose.id === activePose.id && showArPose;
          return (
            <button
              key={pose.id}
              type="button"
              onClick={() => {
                onSelectPose(pose.id);
                onToggleArPose(true);
              }}
              className={`min-h-[40px] min-w-0 rounded-xl border px-2.5 py-1.5 text-left text-xs font-medium transition ${
                active
                  ? 'border-[#F2B705] bg-[#F2B705]/15 text-[#F4F4F5]'
                  : 'border-[#26262C] bg-[#0D0D11] text-[#9A9AA6] hover:border-[#3A3A44] hover:text-[#F4F4F5]'
              }`}
            >
              <div className="truncate">{pose.name}</div>
            </button>
          );
        })}
      </div>

      {/* AR Overlay fine-tuning controls */}
      {showArPose && (
        <div className="space-y-2.5 rounded-xl bg-[#0D0D11] p-3">
          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <span className="shrink-0 text-xs text-[#9A9AA6]">Прозрачность AR</span>
            <input
              type="range"
              min="0.15"
              max="0.9"
              step="0.05"
              value={arOpacity}
              onChange={(e) => setArOpacity(Number(e.target.value))}
              className="camera-dial min-w-0 flex-1 max-w-[140px]"
            />
            <span className="font-telemetry w-9 shrink-0 text-right text-xs text-[#F4F4F5]">
              {Math.round(arOpacity * 100)}%
            </span>
          </div>

          <div className="flex items-center justify-between gap-2 sm:gap-3">
            <span className="shrink-0 text-xs text-[#9A9AA6]">Масштаб позы</span>
            <input
              type="range"
              min="0.5"
              max="1.8"
              step="0.05"
              value={arScale}
              onChange={(e) => setArScale(Number(e.target.value))}
              className="camera-dial min-w-0 flex-1 max-w-[140px]"
            />
            <span className="font-telemetry w-9 shrink-0 text-right text-xs text-[#F4F4F5]">
              {Math.round(arScale * 100)}%
            </span>
          </div>
          <div className="flex items-center justify-between gap-2 text-[11px] text-[#9A9AA6]">
            <span>Можно сжимать и растягивать двумя пальцами прямо на экране</span>
            {(arScale !== 1 || arOffset.x !== 0 || arOffset.y !== 0) && (
              <button
                type="button"
                onClick={() => {
                  setArScale(1);
                  setArOffset({ x: 0, y: 0 });
                }}
                className="shrink-0 font-medium text-[#F2B705] hover:underline"
              >
                Сбросить
              </button>
            )}
          </div>

          <div className="flex items-center gap-2 pt-1">
            <button
              type="button"
              onClick={() => setArMirrored((m) => !m)}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition ${
                arMirrored
                  ? 'border-[#F2B705]/50 bg-[#F2B705]/15 text-[#F2B705]'
                  : 'border-[#26262C] bg-[#141418] text-[#D4D4DC]'
              }`}
            >
              <FlipHorizontal2 className="h-3.5 w-3.5" />
              Отзеркалить
            </button>
            <button
              type="button"
              onClick={() => setShowArCues((c) => !c)}
              className={`inline-flex min-h-[38px] flex-1 items-center justify-center gap-1.5 rounded-lg border text-xs font-medium transition ${
                showArCues
                  ? 'border-[#F2B705]/50 bg-[#F2B705]/15 text-[#F2B705]'
                  : 'border-[#26262C] bg-[#141418] text-[#D4D4DC]'
              }`}
            >
              Подписи линий
            </button>
          </div>
        </div>
      )}

      {/* Structured Portrait Recommendations */}
      <dl className="space-y-3 text-[13px]">
        <div>
          <dt className="text-xs font-semibold text-[#F2B705]">Ракурс лица</dt>
          <dd className="mt-0.5 leading-relaxed text-[#D4D4DC]">
            {aiAnalysis?.isHumanDetected && aiAnalysis.portraitAdvice.angle
              ? aiAnalysis.portraitAdvice.angle
              : activePose.angleTip}
          </dd>
        </div>
        <div className="h-px bg-[#26262C]" />
        <div>
          <dt className="text-xs font-semibold text-[#F2B705]">Освещение лица</dt>
          <dd className="mt-0.5 leading-relaxed text-[#D4D4DC]">
            {aiAnalysis?.isHumanDetected && aiAnalysis.portraitAdvice.faceLighting
              ? aiAnalysis.portraitAdvice.faceLighting
              : activePose.lightingTip}
          </dd>
        </div>
        <div className="h-px bg-[#26262C]" />
        <div>
          <dt className="text-xs font-semibold text-[#F2B705]">Поза и осанка</dt>
          <dd className="mt-0.5 leading-relaxed text-[#D4D4DC]">
            {aiAnalysis?.isHumanDetected && aiAnalysis.portraitAdvice.pose
              ? aiAnalysis.portraitAdvice.pose
              : activePose.poseTip}
          </dd>
        </div>
        <div className="h-px bg-[#26262C]" />
        <div>
          <dt className="text-xs font-semibold text-[#F2B705]">Выражение лица</dt>
          <dd className="mt-0.5 leading-relaxed text-[#D4D4DC]">
            {aiAnalysis?.isHumanDetected && aiAnalysis.portraitAdvice.expression
              ? aiAnalysis.portraitAdvice.expression
              : activePose.expressionTip}
          </dd>
        </div>
      </dl>
    </section>
  );

  // Shared Panel Content: Training Scenes & Zoom/Tilt Reframing
  const renderScenesAndReframingContent = (closeOnPick = false) => (
    <div className="space-y-3.5">
      <div className="space-y-2.5 rounded-xl bg-[#0D0D11] p-3">
        <label className="flex items-center justify-between gap-3 text-xs text-[#9A9AA6]">
          <span className="shrink-0">Зум кадра</span>
          <input
            type="range"
            min="1"
            max="1.7"
            step="0.02"
            value={zoom}
            onChange={(e) => setZoom(Number(e.target.value))}
            className="camera-dial min-w-0 flex-1"
          />
          <span className="font-telemetry w-10 shrink-0 text-right text-[#F4F4F5]">{zoom.toFixed(1)}×</span>
        </label>

        <label className="flex items-center justify-between gap-3 text-xs text-[#9A9AA6]">
          <span className="shrink-0">Наклон горизонта</span>
          <input
            type="range"
            min="-12"
            max="12"
            step="0.5"
            value={horizonDeg}
            onChange={(e) => setHorizonDeg(Number(e.target.value))}
            className="camera-dial min-w-0 flex-1"
          />
          <span className="font-telemetry w-10 shrink-0 text-right text-[#F4F4F5]">
            {horizonDeg > 0 ? `+${horizonDeg.toFixed(1)}°` : `${horizonDeg.toFixed(1)}°`}
          </span>
        </label>

        <div className="flex justify-end pt-0.5">
          <button
            type="button"
            onClick={() => {
              setPan({ x: 0, y: 0 });
              setZoom(1.1);
              setHorizonDeg(0);
            }}
            className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-[#26262C] bg-[#141418] px-3 text-xs text-[#D4D4DC] hover:bg-[#1E1E24]"
          >
            <RotateCcw className="h-3.5 w-3.5" />
            Сбросить кадрирование
          </button>
        </div>
      </div>

      {sourceType === 'scene' && (
        <div className="grid grid-cols-2 gap-2.5">
          {TRAINING_SCENES.map((scene) => {
            const selected = scene.id === selectedSceneId;
            return (
              <button
                key={scene.id}
                type="button"
                onClick={() => {
                  handleSelectScene(scene.id);
                  if (closeOnPick) setMobileSheet(null);
                }}
                className={`group overflow-hidden rounded-xl border text-left transition ${
                  selected
                    ? 'border-[#F2B705] bg-[#1C1C22]'
                    : 'border-[#26262C] bg-[#0F0F13] hover:border-[#3A3A44]'
                }`}
              >
                <div className="aspect-[4/3] w-full overflow-hidden bg-[#0A0A0C]">
                  <img
                    src={scene.imageUrl}
                    alt={scene.title}
                    referrerPolicy="no-referrer"
                    className="h-full w-full object-cover"
                  />
                </div>
                <div className="p-2">
                  <div className="truncate text-xs font-semibold text-[#F4F4F5]">{scene.title}</div>
                  <div className="mt-0.5 truncate text-[11px] text-[#9A9AA6]">
                    {SHOOTING_MODE_META[scene.mode].label}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      )}
    </div>
  );

  return (
    <div className="flex h-full min-h-0 w-full flex-col overflow-hidden px-2.5 pt-2 pb-1.5 sm:px-4 sm:pt-2.5 sm:pb-2 lg:mx-auto lg:block lg:h-auto lg:max-w-[1400px] lg:overflow-visible lg:px-8 lg:py-5">
      {/* Shared hidden photo upload input */}
      <input
        ref={fileInputRef}
        type="file"
        accept="image/*"
        onChange={handleFileUpload}
        className="hidden"
      />

      {/* DESKTOP ONLY: Active Photo Mission Banner */}
      {activeMission && missionChecks && (
        <div className="mb-4 hidden flex-row items-center justify-between gap-3 rounded-2xl border border-[#F2B705]/45 bg-[#161510] px-4 py-3.5 lg:flex">
          <div className="min-w-0 space-y-1.5">
            <div className="flex flex-wrap items-center gap-x-2 gap-y-1 text-xs">
              <Target className="h-4 w-4 shrink-0 text-[#F2B705]" />
              <span className="font-semibold text-[#F2B705]">Активная миссия</span>
              <span aria-hidden="true" className="text-[#9A9AA6]">
                ·
              </span>
              <span className="font-semibold text-[#F4F4F5]">{activeMission.title}</span>
              {completedMissionIds.includes(activeMission.id) && (
                <span className="text-[#10B981]">· Выполнена</span>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-x-4 gap-y-1 text-xs">
              {missionChecks.items.map((item) => (
                <span
                  key={item.label}
                  className={`inline-flex items-center gap-1.5 ${
                    item.ok ? 'text-[#10B981]' : 'text-[#9A9AA6]'
                  }`}
                >
                  <CheckCircle2 className="h-3.5 w-3.5 shrink-0" />
                  {item.label}
                </span>
              ))}
            </div>
          </div>

          <div className="flex shrink-0 items-center gap-2">
            <span className="text-xs font-medium text-[#D4D4DC]">
              {missionChecks.allReady ? 'Условия выполнены — жмите «Снять»!' : 'Выполните условия и нажмите «Снять»'}
            </span>
            <button
              type="button"
              onClick={onClearMission}
              className="inline-flex h-8 w-8 shrink-0 items-center justify-center rounded-lg text-[#9A9AA6] hover:bg-[#26262C] hover:text-[#F4F4F5]"
              aria-label="Скрыть активную миссию"
            >
              <X className="h-4 w-4" />
            </button>
          </div>
        </div>
      )}

      {/* DESKTOP ONLY: Top Workspace Toolbar */}
      <div className="mb-5 hidden w-full min-w-0 items-center justify-between gap-3 lg:flex">
        <div className="inline-flex items-center rounded-xl border border-[#26262C] bg-[#141418] p-1">
          <button
            type="button"
            onClick={() => setSourceType('scene')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
              sourceType === 'scene'
                ? 'bg-[#26262C] text-[#F4F4F5]'
                : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
            }`}
          >
            <ImageIcon className="h-4 w-4 shrink-0" />
            <span>Сцены учебные</span>
          </button>
          <button
            type="button"
            onClick={() => setSourceType('camera')}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
              sourceType === 'camera'
                ? 'bg-[#F2B705] text-[#0A0A0C]'
                : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
            }`}
          >
            <Camera className="h-4 w-4 shrink-0" />
            <span>Камера</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex min-h-[40px] items-center justify-center gap-2 rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
              sourceType === 'upload'
                ? 'bg-[#26262C] text-[#F4F4F5]'
                : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
            }`}
          >
            <Upload className="h-4 w-4 shrink-0" />
            <span>Своё фото</span>
          </button>
        </div>

        <div className="inline-flex items-center rounded-xl border border-[#26262C] bg-[#141418] p-1">
          {(Object.keys(SHOOTING_MODE_META) as ShootingMode[]).map((m) => (
            <button
              key={m}
              type="button"
              onClick={() => {
                onModeChange(m);
                setGuide(SHOOTING_MODE_META[m].defaultGuide);
                if (m === 'portrait') {
                  onToggleArPose(true);
                } else {
                  onToggleArPose(false);
                }
              }}
              className={`min-h-[40px] rounded-lg px-3.5 text-sm font-medium whitespace-nowrap transition-colors ${
                mode === m
                  ? 'bg-[#F4F4F5] text-[#0A0A0C]'
                  : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
              }`}
            >
              {SHOOTING_MODE_META[m].label}
            </button>
          ))}
        </div>
      </div>

      {/* MOBILE ONLY: Fixed-Height Top Micro-Strip (NEVER wraps or shifts camera) */}
      <div className="mb-1.5 flex h-9 w-full shrink-0 items-center justify-between gap-1.5 lg:hidden">
        <div className="grid min-w-0 flex-1 grid-cols-3 rounded-xl border border-[#26262C] bg-[#141418] p-0.5">
          <button
            type="button"
            onClick={() => setSourceType('scene')}
            className={`inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-medium transition-colors ${
              sourceType === 'scene' ? 'bg-[#26262C] text-[#F4F4F5]' : 'text-[#9A9AA6]'
            }`}
          >
            <ImageIcon className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Сцены</span>
          </button>
          <button
            type="button"
            onClick={() => setSourceType('camera')}
            className={`inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-semibold transition-colors ${
              sourceType === 'camera' ? 'bg-[#F2B705] text-[#0A0A0C]' : 'text-[#9A9AA6]'
            }`}
          >
            <Camera className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Камера</span>
          </button>
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            className={`inline-flex h-8 min-w-0 items-center justify-center gap-1 rounded-lg px-1.5 text-[11px] font-medium transition-colors ${
              sourceType === 'upload' ? 'bg-[#26262C] text-[#F4F4F5]' : 'text-[#9A9AA6]'
            }`}
          >
            <Upload className="h-3.5 w-3.5 shrink-0" />
            <span className="truncate">Фото</span>
          </button>
        </div>

        <div className="flex shrink-0 items-center gap-1">
          {activeMission && missionChecks && (
            <button
              type="button"
              onClick={() => setMobileSheet('mission')}
              className={`inline-flex h-9 items-center gap-1 rounded-xl border px-2 text-[11px] font-semibold transition ${
                missionChecks.allReady
                  ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981]'
                  : 'border-[#F2B705]/50 bg-[#F2B705]/15 text-[#F2B705]'
              }`}
              aria-label="Открыть активную миссию"
            >
              <Target className="h-3.5 w-3.5 shrink-0" />
              <span className="hidden min-[380px]:inline">Миссия</span>
            </button>
          )}

          {sourceType === 'camera' ? (
            <button
              type="button"
              onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#26262C] bg-[#141418] text-[#F4F4F5] active:scale-95"
              aria-label="Переключить камеру"
              title="Переключить камеру"
            >
              <SwitchCamera className="h-4 w-4" />
            </button>
          ) : (
            <button
              type="button"
              onClick={() => setMobileSheet('scenes')}
              className="inline-flex h-9 w-9 items-center justify-center rounded-xl border border-[#26262C] bg-[#141418] text-[#D4D4DC] active:scale-95"
              aria-label="Выбрать сцену и зум"
              title="Сцены и зум"
            >
              <Layers className="h-4 w-4 text-[#F2B705]" />
            </button>
          )}

          {speechAvailable && (
            <button
              type="button"
              onClick={handleToggleVoice}
              className={`inline-flex h-9 w-9 items-center justify-center rounded-xl border transition active:scale-95 ${
                voiceEnabled
                  ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981]'
                  : 'border-[#26262C] bg-[#141418] text-[#9A9AA6]'
              }`}
              aria-label={voiceEnabled ? 'Выключить голосовой помощник' : 'Включить голосовой помощник'}
              title="Голосовые подсказки"
            >
              {voiceEnabled ? <Volume2 className="h-4 w-4" /> : <VolumeX className="h-4 w-4" />}
            </button>
          )}
        </div>
      </div>

      {/* Main Responsive Layout: Locked Flex Column on Mobile, 12-Col Studio Grid on Desktop */}
      <div className="flex min-h-0 w-full min-w-0 flex-1 flex-col lg:grid lg:grid-cols-12 lg:items-start lg:gap-6">
        {/* LEFT COLUMN: Single Shared Viewfinder Stage */}
        <div className="flex min-h-0 min-w-0 flex-1 flex-col lg:col-span-8 lg:block lg:space-y-4">
          {/* SINGLE Locked Viewfinder Stage (NEVER shifts when settings open on mobile!) */}
          <div
            onPointerDown={handlePointerDown}
            onPointerMove={handlePointerMove}
            onPointerUp={handlePointerUp}
            onPointerCancel={handlePointerUp}
            onWheel={handleViewfinderWheel}
            className={`relative min-h-0 w-full flex-1 overflow-hidden rounded-2xl border border-[#26262C] bg-[#050507] lg:flex-none lg:aspect-[4/3] ${
              showArPose || sourceType !== 'camera' ? 'touch-none' : ''
            } ${sourceType !== 'camera' ? 'cursor-grab active:cursor-grabbing' : ''}`}
          >
            {/* Camera Video Feed (Single mounted instance) */}
            {sourceType === 'camera' && (
              <>
                <video
                  ref={videoRef}
                  playsInline
                  muted
                  autoPlay
                  className={`h-full w-full object-cover transition-[filter] duration-150 ${
                    facingMode === 'user' ? 'scale-x-[-1]' : ''
                  }`}
                  style={{ filter: manualVisualFilter }}
                />
                {!cameraActive && (
                  <div className="absolute inset-0 flex flex-col items-center justify-center bg-[#0D0D10] p-5 text-center">
                    <Camera className="mb-2.5 h-9 w-9 text-[#F2B705]" />
                    <p className="max-w-md text-sm font-medium text-[#F4F4F5] sm:text-base">
                      {cameraError || 'Подключаем камеру устройства...'}
                    </p>
                    <p className="mt-1.5 max-w-md text-xs text-[#9A9AA6] sm:text-sm">
                      На смартфоне откроется основная камера с живыми направляющими и AR-силуэтами.
                    </p>
                    <div className="mt-4 flex flex-wrap justify-center gap-2.5">
                      <button
                        type="button"
                        onClick={() => startCamera(facingMode)}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#F2B705] px-4 py-2 text-xs font-semibold text-[#0A0A0C] transition hover:brightness-105 sm:text-sm"
                      >
                        <RefreshCw className="h-4 w-4" />
                        Повторить
                      </button>
                      <button
                        type="button"
                        onClick={() => setSourceType('scene')}
                        className="inline-flex min-h-[42px] items-center gap-2 rounded-xl border border-[#2E2E36] bg-[#18181D] px-4 py-2 text-xs font-medium text-[#F4F4F5] transition hover:bg-[#222229] sm:text-sm"
                      >
                        Учебные сцены
                      </button>
                    </div>
                  </div>
                )}
              </>
            )}

            {/* Interactive Training Scene or Uploaded Photo (Single mounted instance) */}
            {(sourceType === 'scene' || sourceType === 'upload') && (
              <>
                {!imageLoadFailed ? (
                  <img
                    ref={imageRef}
                    src={currentSceneSrc}
                    alt={sourceType === 'scene' ? activeScene.title : 'Загруженный кадр для анализа'}
                    referrerPolicy="no-referrer"
                    onLoad={runOpticalPass}
                    onError={() => setImageLoadFailed(true)}
                    draggable={false}
                    className="h-full w-full object-cover select-none transition-[filter] duration-150"
                    style={{
                      transform: `scale(${zoom}) translate(${(pan.x * (zoom - 1)) / (2 * zoom)}%, ${
                        (pan.y * (zoom - 1)) / (2 * zoom)
                      }%)`,
                      filter: manualVisualFilter,
                    }}
                  />
                ) : (
                  <div className="flex h-full w-full flex-col items-center justify-center bg-gradient-to-br from-[#141418] to-[#0A0A0C] p-6 text-center">
                    <ImageIcon className="mb-3 h-10 w-10 text-[#9A9AA6]" />
                    <p className="text-sm font-medium text-[#F4F4F5]">Не удалось загрузить изображение сцены</p>
                  </div>
                )}
              </>
            )}

            {/* Real-time Highlight / Shadow Zebra Hatching Overlay */}
            <ZebraOverlay
              enabled={showZebra}
              sourceType={sourceType}
              videoRef={videoRef}
              imageRef={imageRef}
              pan={pan}
              zoom={zoom}
              facingMode={facingMode}
              brightnessMultiplier={manualBrightnessMultiplier}
            />

            {/* Composition & Subject Placement Overlay */}
            <CompositionOverlay
              guide={guide}
              targetBox={effectiveTargetBox}
              showTargetZone={showTargetZone}
              showHorizon={showHorizon}
              horizonDeg={horizonDeg}
              isAligned={isFrameTrulyAligned}
              balancePoint={metrics ? { x: metrics.balanceX, y: metrics.balanceY } : undefined}
              showBalancePointer={metrics?.subjectPresence === 'off-target'}
              flipGolden={flipGolden}
            />

            {/* Semi-Transparent AR Portrait Pose Overlay (Pinch with 2 fingers to resize!) */}
            {showArPose && (
              <ARPoseOverlay
                poseId={activePose.id}
                opacity={arOpacity}
                mirrored={arMirrored}
                scale={arScale}
                offsetX={arOffset.x}
                offsetY={arOffset.y}
                isInteracting={isArInteracting}
                showCues={showArCues}
              />
            )}

            {/* Live Pinch Scale HUD */}
            {showArPose && arScaleHud && (
              <div className="pointer-events-none absolute top-12 left-1/2 z-30 -translate-x-1/2 rounded-full border border-[#F2B705]/60 bg-black/55 px-3 py-1 font-telemetry text-xs font-semibold text-[#F2B705] backdrop-blur-md">
                {arScaleHud}
              </div>
            )}

            {/* Top Viewfinder Optical Telemetry Scrim */}
            <div className="pointer-events-none absolute inset-x-0 top-0 bg-gradient-to-b from-black/80 via-black/40 to-transparent px-2.5 pt-2 pb-5 sm:px-4 sm:pt-3 sm:pb-7">
              <div className="flex items-center justify-between gap-2">
                {/* Tabular Camera Exposure Telemetry (Tappable on mobile to open Exposure Sheet) */}
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setMobileSheet('settings');
                  }}
                  className="pointer-events-auto flex min-w-0 items-center gap-1 rounded-lg bg-black/30 px-1.5 py-0.5 font-telemetry text-[11px] text-[#F4F4F5] backdrop-blur-[2px] lg:pointer-events-none lg:gap-3 lg:bg-transparent lg:p-0 lg:text-sm lg:backdrop-blur-none"
                  title="Открыть настройки экспозиции"
                >
                  <span className="font-semibold text-[#F2B705]">{displayAperture}</span>
                  <span aria-hidden="true" className="text-white/35">
                    /
                  </span>
                  <span className="truncate">{displayShutter}</span>
                  <span aria-hidden="true" className="text-white/35">
                    /
                  </span>
                  <span className="truncate">{displayIso}</span>
                  {practiceManual && (
                    <span className="ml-0.5 rounded bg-[#F2B705] px-1 text-[9px] font-bold text-[#0A0A0C]">M</span>
                  )}
                  <span aria-hidden="true" className="hidden text-white/30 lg:inline">
                    ·
                  </span>
                  <span className="hidden text-[#D4D4DC] lg:inline">
                    {metrics ? `${metrics.colorTempK}K` : '5200K'}
                  </span>
                  {metrics && (
                    <span className="hidden text-[#D4D4DC] xl:inline">
                      EV {metrics.evDelta > 0 ? `+${metrics.evDelta}` : metrics.evDelta}
                    </span>
                  )}
                </button>

                {/* Live Mini Luminance Histogram & Horizon Angle */}
                <div className="flex shrink-0 items-center gap-1.5 sm:gap-2.5">
                  {showZebra && metrics && (
                    <span className="font-telemetry text-[10px] text-[#F4F4F5] sm:text-[11px]">
                      <span className="text-[#FB7185]">▲{metrics.highlightClipPct}%</span>{' '}
                      <span className="text-[#38BDF8]">▼{metrics.shadowClipPct}%</span>
                    </span>
                  )}
                  {metrics && (
                    <div
                      className="flex h-4 w-11 items-end gap-[1.5px] opacity-90 sm:h-6 sm:w-20 sm:gap-[2px]"
                      title="Живая гистограмма яркости"
                    >
                      {metrics.histogram.map((val, idx) => (
                        <div
                          key={idx}
                          className="flex-1 rounded-t-[1px] bg-[#F4F4F5]/75 transition-all duration-200"
                          style={{
                            height: `${Math.max(10, val)}%`,
                            backgroundColor:
                              idx >= 14 && metrics.highlightClipPct > 15
                                ? '#E11D48'
                                : idx <= 1 && metrics.shadowClipPct > 20
                                  ? '#38BDF8'
                                  : 'rgba(244,244,245,0.75)',
                          }}
                        />
                      ))}
                    </div>
                  )}
                  <span
                    className={`font-telemetry text-[10px] font-semibold sm:text-[11px] ${
                      isHorizonLevel
                        ? 'text-[#10B981]'
                        : Math.abs(horizonDeg) > 6
                          ? 'text-[#FB7185]'
                          : 'text-[#F2B705]'
                    }`}
                  >
                    {horizonDeg === 0 ? '0.0°' : `${horizonDeg > 0 ? '+' : ''}${horizonDeg.toFixed(1)}°`}
                  </span>
                </div>
              </div>
            </div>

            {/* Mobile Dismissible AI Notice Overlay inside Viewfinder (never shifts layout) */}
            {aiError && (
              <div className="absolute top-10 right-2.5 left-2.5 z-20 flex items-center justify-between gap-2 rounded-xl border border-[#E11D48]/45 bg-[#190B10]/92 px-3 py-2 text-[11px] text-[#FCA5A5] backdrop-blur-md lg:hidden">
                <span className="leading-snug">{aiError}</span>
                <button
                  type="button"
                  onClick={(e) => {
                    e.stopPropagation();
                    setAiError(null);
                  }}
                  className="inline-flex h-6 w-6 shrink-0 items-center justify-center rounded-lg text-[#FCA5A5] hover:bg-white/10"
                  aria-label="Скрыть уведомление"
                >
                  <X className="h-3.5 w-3.5" />
                </button>
              </div>
            )}

            {/* Bottom Live Prompt Scrim & Target Label */}
            <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/85 via-black/45 to-transparent px-2.5 pt-6 pb-2 sm:px-4 sm:pt-10 sm:pb-3.5">
              <div className="flex items-end justify-between gap-3">
                <div className="min-w-0 max-w-xl">
                  <div className="mb-0.5 flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-[10px] text-[#D4D4DC] sm:mb-1 sm:gap-2 sm:text-xs">
                    <span className="font-semibold text-[#F2B705]">
                      {aiAnalysis && isHorizonLevel ? 'ИИ-режиссёр' : 'Подсказка'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span
                      className={`truncate font-medium ${
                        !isHorizonLevel
                          ? 'text-[#FB7185]'
                          : isFrameTrulyAligned
                            ? 'text-[#10B981]'
                            : 'text-[#F4F4F5]'
                      }`}
                    >
                      {liveStatusLabel}
                    </span>
                    {voiceEnabled && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#10B981]">Голос</span>
                      </>
                    )}
                    {showZebra && (
                      <>
                        <span aria-hidden="true">·</span>
                        <span className="text-[#FB7185]">Зебра</span>
                      </>
                    )}
                  </div>
                  <p className="line-clamp-2 text-[11px] font-medium leading-snug text-[#F4F4F5] sm:text-xs lg:line-clamp-none lg:text-[15px]">
                    {liveQuickPrompt}
                  </p>
                </div>

                {sourceType !== 'camera' && (
                  <div className="hidden shrink-0 items-center gap-1.5 text-xs text-[#D4D4DC]/80 lg:flex">
                    <Move className="h-3.5 w-3.5" />
                    <span>Перетащите кадр</span>
                  </div>
                )}
              </div>
            </div>

            {/* Shutter Flash Feedback */}
            {shutterFlash && <div className="pointer-events-none absolute inset-0 bg-white/80" />}

            {/* Saved Shot Confirmation Toast with One-Tap Save to Phone Gallery & Open Gallery */}
            {savedToast && (
              <div
                onClick={(e) => e.stopPropagation()}
                className="pointer-events-auto absolute top-11 left-1/2 z-20 flex w-[calc(100%-20px)] max-w-md -translate-x-1/2 flex-wrap items-center justify-between gap-2 rounded-xl border border-[#10B981]/45 bg-[#0A0A0C]/95 px-3 py-2 text-[11px] font-medium text-[#F4F4F5] shadow-lg backdrop-blur-md sm:top-14 sm:w-auto sm:px-3.5 sm:text-xs"
              >
                <div className="flex min-w-0 items-center gap-1.5">
                  <Check className="h-3.5 w-3.5 shrink-0 text-[#10B981] sm:h-4 sm:w-4" />
                  <span className="truncate">{savedToast}</span>
                </div>

                {lastCapturedShot && (
                  <div className="flex shrink-0 items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => void handleSaveShotToDevice(lastCapturedShot)}
                      className="inline-flex h-7 items-center gap-1 rounded-lg bg-[#F2B705] px-2.5 text-[11px] font-semibold text-[#0A0A0C] active:scale-95"
                    >
                      <Download className="h-3 w-3 shrink-0" />
                      В телефон
                    </button>
                    <button
                      type="button"
                      onClick={onOpenGallery}
                      className="inline-flex h-7 items-center rounded-lg border border-[#2E2E36] bg-[#18181F] px-2 text-[11px] font-medium text-[#F4F4F5] active:scale-95"
                    >
                      Снимки
                    </button>
                  </div>
                )}
              </div>
            )}
          </div>

          {/* MOBILE ONLY: Thumb-Zone Pro Camera Control Deck (Locked under viewfinder, zero scroll!) */}
          <div className="mt-2 shrink-0 space-y-2 lg:hidden">
            {/* Row 1: 4-Mode Switcher (Strict grid-cols-4, zero clipping) */}
            <div className="grid grid-cols-4 gap-1 rounded-xl border border-[#26262C] bg-[#141418] p-1">
              {(Object.keys(SHOOTING_MODE_META) as ShootingMode[]).map((m) => (
                <button
                  key={m}
                  type="button"
                  onClick={() => {
                    onModeChange(m);
                    setGuide(SHOOTING_MODE_META[m].defaultGuide);
                    if (m === 'portrait') {
                      onToggleArPose(true);
                    } else {
                      onToggleArPose(false);
                    }
                  }}
                  className={`h-8 min-w-0 truncate rounded-lg px-1 text-[11px] font-medium transition-colors ${
                    mode === m ? 'bg-[#F4F4F5] font-semibold text-[#0A0A0C]' : 'text-[#9A9AA6]'
                  }`}
                >
                  {SHOOTING_MODE_META[m].label}
                </button>
              ))}
            </div>

            {/* Row 2: 5-Slot Pro Camera Shutter Bar */}
            <div className="grid grid-cols-5 items-center gap-1 pt-0.5">
              {/* Slot 1: Grid & Overlays Bottom Sheet */}
              <button
                type="button"
                onClick={() => setMobileSheet('overlays')}
                className="relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-[#26262C] bg-[#141418] px-1 text-[#D4D4DC] active:scale-95"
              >
                <Grid3X3 className={`h-[18px] w-[18px] ${hasCustomOverlayActive ? 'text-[#F2B705]' : 'text-[#D4D4DC]'}`} />
                <span className="max-w-full truncate text-[10px] font-medium">Сетка</span>
                {hasCustomOverlayActive && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#F2B705]" />
                )}
              </button>

              {/* Slot 2: Instant AI Frame Analysis */}
              <button
                type="button"
                onClick={runAiAnalysis}
                disabled={isAnalyzingAi || !isOnline}
                className="relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-[#F2B705]/40 bg-[#F2B705]/10 px-1 text-[#F2B705] transition active:scale-95 disabled:opacity-40"
              >
                <Sparkles className={`h-[18px] w-[18px] ${isAnalyzingAi ? 'animate-spin' : ''}`} />
                <span className="max-w-full truncate text-[10px] font-semibold">
                  {isAnalyzingAi ? '...' : 'ИИ'}
                </span>
                {aiAnalysis && !isAnalyzingAi && (
                  <span className="absolute top-1.5 right-1.5 h-1.5 w-1.5 rounded-full bg-[#10B981]" />
                )}
              </button>

              {/* Slot 3 (CENTER HERO): Tactile Pro Shutter Button */}
              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleCaptureShot}
                  aria-label="Снять кадр"
                  title="Снять кадр"
                  className="flex h-14 w-14 items-center justify-center rounded-full border-[3px] border-[#F2B705] bg-[#0A0A0C] p-1 shadow-[0_0_20px_rgba(242,183,5,0.22)] transition active:scale-90"
                >
                  <span className="flex h-full w-full items-center justify-center rounded-full bg-[#F2B705] text-[#0A0A0C]">
                    <Aperture className="h-5 w-5" />
                  </span>
                </button>
              </div>

              {/* Slot 4: Exposure & Light Coach Bottom Sheet */}
              <button
                type="button"
                onClick={() => setMobileSheet('settings')}
                className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-1 active:scale-95 ${
                  practiceManual
                    ? 'border-[#F2B705]/50 bg-[#F2B705]/12 text-[#F2B705]'
                    : 'border-[#26262C] bg-[#141418] text-[#D4D4DC]'
                }`}
              >
                <SlidersHorizontal className="h-[18px] w-[18px]" />
                <span className="max-w-full truncate text-[10px] font-medium">Свет</span>
              </button>

              {/* Slot 5: Context-Smart (AR Poses in Portrait / Scenes in Practice / Flip Camera) */}
              {isPortraitContext ? (
                <button
                  type="button"
                  onClick={() => setMobileSheet('portrait')}
                  className={`relative flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border px-1 active:scale-95 ${
                    showArPose
                      ? 'border-[#F2B705]/55 bg-[#F2B705]/12 text-[#F2B705]'
                      : 'border-[#26262C] bg-[#141418] text-[#D4D4DC]'
                  }`}
                >
                  <UserRound className="h-[18px] w-[18px]" />
                  <span className="max-w-full truncate text-[10px] font-medium">Позы</span>
                </button>
              ) : sourceType !== 'camera' ? (
                <button
                  type="button"
                  onClick={() => setMobileSheet('scenes')}
                  className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-[#26262C] bg-[#141418] px-1 text-[#D4D4DC] active:scale-95"
                >
                  <ImageIcon className="h-[18px] w-[18px] text-[#F2B705]" />
                  <span className="max-w-full truncate text-[10px] font-medium">Сцены</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  className="flex min-h-[48px] flex-col items-center justify-center gap-1 rounded-xl border border-[#26262C] bg-[#141418] px-1 text-[#D4D4DC] active:scale-95"
                >
                  <SwitchCamera className="h-[18px] w-[18px]" />
                  <span className="max-w-full truncate text-[10px] font-medium">Камера</span>
                </button>
              )}
            </div>
          </div>

          {/* DESKTOP ONLY: Primary Viewfinder Action Strip */}
          <div className="hidden w-full min-w-0 flex-wrap items-center justify-between gap-3 rounded-2xl border border-[#26262C] bg-[#141418] p-3.5 lg:flex">
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="inline-flex items-center gap-1 rounded-xl bg-[#0A0A0C] p-1">
                {GUIDE_OPTIONS.map((opt) => (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => setGuide(opt.id)}
                    className={`min-h-[38px] rounded-lg px-2.5 text-xs font-medium whitespace-nowrap transition-colors ${
                      guide === opt.id
                        ? 'bg-[#26262C] text-[#F2B705]'
                        : 'text-[#9A9AA6] hover:text-[#F4F4F5]'
                    }`}
                  >
                    {opt.label}
                  </button>
                ))}
              </div>

              {guide === 'golden' && (
                <button
                  type="button"
                  onClick={() => setFlipGolden((v) => !v)}
                  className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border border-[#26262C] bg-[#0A0A0C] px-3 text-xs font-medium text-[#D4D4DC] hover:border-[#3A3A44]"
                  title="Отразить спираль"
                >
                  <FlipHorizontal2 className="h-3.5 w-3.5" />
                  Отразить
                </button>
              )}

              <button
                type="button"
                onClick={() => setShowTargetZone((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  showTargetZone
                    ? 'border-[#F2B705]/40 bg-[#F2B705]/10 text-[#F2B705]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6]'
                }`}
              >
                <Focus className="h-3.5 w-3.5" />
                Зона
              </button>

              <button
                type="button"
                onClick={() => setShowHorizon((v) => !v)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  showHorizon
                    ? 'border-[#F2B705]/40 bg-[#F2B705]/10 text-[#F2B705]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6]'
                }`}
              >
                <Grid3X3 className="h-3.5 w-3.5" />
                Горизонт
              </button>

              <button
                type="button"
                onClick={() => setShowZebra((v) => !v)}
                title="Подсветка пересветов (красный) и провалов теней (синий)"
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  showZebra
                    ? 'border-[#FB7185]/60 bg-[#FB7185]/15 text-[#FB7185]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6] hover:text-[#F4F4F5]'
                }`}
              >
                <Contrast className="h-3.5 w-3.5" />
                Зебра
              </button>

              {speechAvailable && (
                <button
                  type="button"
                  onClick={handleToggleVoice}
                  title="Озвучивать подсказки голосом, не отрываясь от модели"
                  className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                    voiceEnabled
                      ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981]'
                      : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6] hover:text-[#F4F4F5]'
                  }`}
                >
                  {voiceEnabled ? <Volume2 className="h-3.5 w-3.5" /> : <VolumeX className="h-3.5 w-3.5" />}
                  Голос
                </button>
              )}

              <button
                type="button"
                onClick={() => onToggleArPose(!showArPose)}
                className={`inline-flex min-h-[40px] items-center gap-1.5 rounded-xl border px-3 text-xs font-medium whitespace-nowrap transition-colors ${
                  showArPose
                    ? 'border-[#F2B705]/60 bg-[#F2B705]/15 text-[#F2B705]'
                    : 'border-[#26262C] bg-[#0A0A0C] text-[#9A9AA6] hover:text-[#F4F4F5]'
                }`}
              >
                <UserRound className="h-3.5 w-3.5" />
                AR-поза
              </button>
            </div>

            <div className="flex items-center gap-2.5">
              {sourceType === 'camera' && (
                <button
                  type="button"
                  onClick={() => setFacingMode((m) => (m === 'environment' ? 'user' : 'environment'))}
                  className="inline-flex min-h-[44px] min-w-[44px] shrink-0 items-center justify-center rounded-xl border border-[#26262C] bg-[#0A0A0C] text-[#F4F4F5] transition hover:border-[#3F3F4A]"
                  title="Переключить камеру"
                  aria-label="Переключить камеру"
                >
                  <SwitchCamera className="h-5 w-5" />
                </button>
              )}

              <button
                type="button"
                onClick={runAiAnalysis}
                disabled={isAnalyzingAi || !isOnline}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl border border-[#F2B705]/50 bg-[#F2B705]/15 px-3.5 text-sm font-semibold text-[#F2B705] whitespace-nowrap transition hover:bg-[#F2B705]/25 disabled:cursor-not-allowed disabled:opacity-45"
              >
                <Sparkles className={`h-4 w-4 shrink-0 ${isAnalyzingAi ? 'animate-spin' : ''}`} />
                {isAnalyzingAi ? 'Анализирую...' : 'ИИ-анализ'}
              </button>

              <button
                type="button"
                onClick={handleCaptureShot}
                className="inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl bg-[#F2B705] px-4 text-sm font-semibold text-[#0A0A0C] whitespace-nowrap transition active:scale-95 hover:brightness-105"
                title="Сохранить учебный кадр"
              >
                <Aperture className="h-4 w-4 shrink-0" />
                Снять
              </button>
            </div>
          </div>

          {/* DESKTOP ONLY: Interactive Scene Picker & Reframing Controls */}
          {sourceType !== 'camera' && (
            <div className="hidden rounded-2xl border border-[#26262C] bg-[#141418] p-4 lg:block">
              <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h3 className="text-sm font-semibold text-[#F4F4F5]">
                    {sourceType === 'scene' ? 'Интерактивные учебные сцены' : 'Практика кадрирования'}
                  </h3>
                  <p className="text-xs text-[#9A9AA6]">
                    Сдвигайте кадр и меняйте зум — подсказки, гистограмма и зебра пересчитываются в реальном времени
                  </p>
                </div>

                <div className="flex items-center gap-3">
                  <label className="flex items-center gap-2 text-xs text-[#9A9AA6]">
                    <span>Зум</span>
                    <input
                      type="range"
                      min="1"
                      max="1.7"
                      step="0.02"
                      value={zoom}
                      onChange={(e) => setZoom(Number(e.target.value))}
                      className="camera-dial w-24"
                    />
                    <span className="font-telemetry w-9 text-right text-[#F4F4F5]">{zoom.toFixed(1)}×</span>
                  </label>

                  <label className="flex items-center gap-2 text-xs text-[#9A9AA6]">
                    <span>Наклон</span>
                    <input
                      type="range"
                      min="-12"
                      max="12"
                      step="0.5"
                      value={horizonDeg}
                      onChange={(e) => setHorizonDeg(Number(e.target.value))}
                      className="camera-dial w-20"
                    />
                  </label>

                  <button
                    type="button"
                    onClick={() => {
                      setPan({ x: 0, y: 0 });
                      setZoom(1.1);
                      setHorizonDeg(0);
                    }}
                    className="inline-flex min-h-[36px] shrink-0 items-center gap-1 rounded-lg border border-[#26262C] px-2.5 text-xs text-[#D4D4DC] hover:bg-[#1E1E24]"
                    title="Сбросить кадрирование"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                    Сброс
                  </button>
                </div>
              </div>

              {sourceType === 'scene' && (
                <div className="grid grid-cols-4 gap-2.5">
                  {TRAINING_SCENES.map((scene) => {
                    const selected = scene.id === selectedSceneId;
                    return (
                      <button
                        key={scene.id}
                        type="button"
                        onClick={() => handleSelectScene(scene.id)}
                        className={`group overflow-hidden rounded-xl border text-left transition ${
                          selected
                            ? 'border-[#F2B705] bg-[#1C1C22]'
                            : 'border-[#26262C] bg-[#0F0F13] hover:border-[#3A3A44]'
                        }`}
                      >
                        <div className="aspect-[4/3] w-full overflow-hidden bg-[#0A0A0C]">
                          <img
                            src={scene.imageUrl}
                            alt={scene.title}
                            referrerPolicy="no-referrer"
                            className="h-full w-full object-cover transition-transform duration-200 group-hover:scale-105"
                          />
                        </div>
                        <div className="p-2.5">
                          <div className="truncate text-xs font-semibold text-[#F4F4F5]">{scene.title}</div>
                          <div className="mt-0.5 truncate text-[11px] text-[#9A9AA6]">
                            {SHOOTING_MODE_META[scene.mode].label}
                          </div>
                        </div>
                      </button>
                    );
                  })}
                </div>
              )}
            </div>
          )}
        </div>

        {/* DESKTOP ONLY RIGHT COLUMN: Live Photography Coach & Camera Recommendations */}
        <aside className="hidden min-w-0 space-y-4 lg:col-span-4 lg:block">
          {renderExposureSettingsCard()}
          {renderLightAndCompCard()}
          {isPortraitContext && renderPortraitCoachCard(false)}
        </aside>
      </div>

      {/* MOBILE ONLY: Overlay Bottom Sheets (Floats over bottom edge — camera viewfinder NEVER shifts!) */}
      {mobileSheet && (
        <div
          className={`fixed inset-0 z-50 flex items-end transition-colors lg:hidden ${
            mobileSheet === 'settings' && practiceManual
              ? 'bg-transparent'
              : mobileSheet === 'portrait' || mobileSheet === 'settings'
                ? 'bg-black/20'
                : 'bg-black/45 backdrop-blur-[1px]'
          }`}
          role="dialog"
          aria-modal="true"
          onClick={() => setMobileSheet(null)}
        >
          <div
            className={`w-full overflow-y-auto rounded-t-3xl border-t px-4 pt-2.5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl transition ${
              mobileSheet === 'settings' && practiceManual
                ? 'max-h-[54dvh] border-white/20 bg-[#0A0A0C]/42 backdrop-blur-[8px]'
                : mobileSheet === 'portrait'
                  ? 'max-h-[58dvh] border-white/15 bg-[#121216]/72 backdrop-blur-md'
                  : 'max-h-[66dvh] border-[#2E2E36] bg-[#141418]/92 backdrop-blur-md'
            }`}
            onClick={(e) => e.stopPropagation()}
          >
            {/* Drag Handle */}
            <div className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-white/25" />

            {/* Sheet Header */}
            <div className="mb-3.5 flex items-center justify-between gap-3">
              <h2 className="text-base font-semibold text-[#F4F4F5] drop-shadow-sm">
                {mobileSheet === 'overlays' && 'Сетка и помощники'}
                {mobileSheet === 'settings' && (practiceManual ? 'Свои крутилки (живой просмотр)' : 'Свет, экспозиция и разбор')}
                {mobileSheet === 'portrait' && 'Портрет и AR-поза'}
                {mobileSheet === 'scenes' && 'Учебные сцены и зум'}
                {mobileSheet === 'mission' && 'Активная фото-миссия'}
              </h2>
              <button
                type="button"
                onClick={() => setMobileSheet(null)}
                className="inline-flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-white/15 bg-black/35 text-[#F4F4F5] active:scale-95"
                aria-label="Закрыть панель"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            {/* Sheet 1: Grids & Overlays */}
            {mobileSheet === 'overlays' && (
              <div className="space-y-4">
                <div>
                  <div className="mb-2 text-xs font-medium text-[#9A9AA6]">Сетка композиции</div>
                  <div className="grid grid-cols-3 gap-2">
                    {GUIDE_OPTIONS.map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setGuide(opt.id)}
                        className={`min-h-[42px] rounded-xl border px-2 text-xs font-medium transition ${
                          guide === opt.id
                            ? 'border-[#F2B705] bg-[#F2B705]/15 text-[#F2B705]'
                            : 'border-[#26262C] bg-[#0D0D11] text-[#D4D4DC]'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                    {guide === 'golden' && (
                      <button
                        type="button"
                        onClick={() => setFlipGolden((v) => !v)}
                        className={`inline-flex min-h-[42px] items-center justify-center gap-1.5 rounded-xl border px-2 text-xs font-medium transition ${
                          flipGolden
                            ? 'border-[#F2B705] bg-[#F2B705]/15 text-[#F2B705]'
                            : 'border-[#26262C] bg-[#0D0D11] text-[#D4D4DC]'
                        }`}
                      >
                        <FlipHorizontal2 className="h-3.5 w-3.5" />
                        Отразить
                      </button>
                    )}
                  </div>
                </div>

                <div>
                  <div className="mb-2 text-xs font-medium text-[#9A9AA6]">Визуальные и голосовые помощники</div>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => setShowTargetZone((v) => !v)}
                      className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium transition ${
                        showTargetZone
                          ? 'border-[#F2B705]/60 bg-[#F2B705]/15 text-[#F2B705]'
                          : 'border-[#26262C] bg-[#0D0D11] text-[#9A9AA6]'
                      }`}
                    >
                      <Focus className="h-4 w-4 shrink-0" />
                      Целевая зона
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowHorizon((v) => !v)}
                      className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium transition ${
                        showHorizon
                          ? 'border-[#F2B705]/60 bg-[#F2B705]/15 text-[#F2B705]'
                          : 'border-[#26262C] bg-[#0D0D11] text-[#9A9AA6]'
                      }`}
                    >
                      <Grid3X3 className="h-4 w-4 shrink-0" />
                      Горизонт
                    </button>

                    <button
                      type="button"
                      onClick={() => setShowZebra((v) => !v)}
                      className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium transition ${
                        showZebra
                          ? 'border-[#FB7185]/60 bg-[#FB7185]/15 text-[#FB7185]'
                          : 'border-[#26262C] bg-[#0D0D11] text-[#9A9AA6]'
                      }`}
                    >
                      <Contrast className="h-4 w-4 shrink-0" />
                      Зебра света
                    </button>

                    <button
                      type="button"
                      onClick={() => onToggleArPose(!showArPose)}
                      className={`inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium transition ${
                        showArPose
                          ? 'border-[#F2B705]/60 bg-[#F2B705]/15 text-[#F2B705]'
                          : 'border-[#26262C] bg-[#0D0D11] text-[#9A9AA6]'
                      }`}
                    >
                      <UserRound className="h-4 w-4 shrink-0" />
                      AR-силуэт
                    </button>

                    {speechAvailable && (
                      <button
                        type="button"
                        onClick={handleToggleVoice}
                        className={`col-span-2 inline-flex min-h-[46px] items-center justify-center gap-2 rounded-xl border px-3 text-xs font-medium transition ${
                          voiceEnabled
                            ? 'border-[#10B981]/60 bg-[#10B981]/15 text-[#10B981]'
                            : 'border-[#26262C] bg-[#0D0D11] text-[#9A9AA6]'
                        }`}
                      >
                        {voiceEnabled ? <Volume2 className="h-4 w-4 shrink-0" /> : <VolumeX className="h-4 w-4 shrink-0" />}
                        {voiceEnabled ? 'Голосовой тренер включён' : 'Включить голосовой тренер'}
                      </button>
                    )}
                  </div>
                </div>
              </div>
            )}

            {/* Sheet 2: Exposure Settings & Light/Composition Coach */}
            {mobileSheet === 'settings' && (
              <div className="space-y-3.5">
                {renderExposureSettingsCard(practiceManual)}
                {!practiceManual && renderLightAndCompCard()}
              </div>
            )}

            {/* Sheet 3: Portrait & AR Pose */}
            {mobileSheet === 'portrait' && renderPortraitCoachCard(true)}

            {/* Sheet 4: Training Scenes & Zoom/Tilt */}
            {mobileSheet === 'scenes' && renderScenesAndReframingContent(true)}

            {/* Sheet 5: Active Mission Checklist */}
            {mobileSheet === 'mission' && activeMission && missionChecks && (
              <div className="space-y-4">
                <div className="rounded-2xl border border-[#F2B705]/40 bg-[#0D0D11] p-4">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#F2B705]">
                    <Target className="h-4 w-4 shrink-0" />
                    <span>{activeMission.title}</span>
                  </div>
                  <p className="mt-1.5 text-xs leading-relaxed text-[#9A9AA6]">{activeMission.subtitle}</p>
                  <div className="mt-3 space-y-2 border-t border-[#26262C] pt-3">
                    {missionChecks.items.map((item) => (
                      <div
                        key={item.label}
                        className={`flex items-center gap-2 text-xs ${
                          item.ok ? 'font-medium text-[#10B981]' : 'text-[#D4D4DC]'
                        }`}
                      >
                        <CheckCircle2 className="h-4 w-4 shrink-0" />
                        <span>{item.label}</span>
                      </div>
                    ))}
                  </div>
                </div>

                <p className="text-center text-xs font-medium text-[#F4F4F5]">
                  {missionChecks.allReady
                    ? 'Все условия выполнены — закройте панель и нажмите «Снять»!'
                    : 'Выполните условия в кадре и нажмите кнопку затвора.'}
                </p>

                <div className="flex gap-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      onClearMission();
                      setMobileSheet(null);
                    }}
                    className="min-h-[44px] flex-1 rounded-xl border border-[#26262C] bg-[#0D0D11] text-xs font-medium text-[#9A9AA6]"
                  >
                    Скрыть миссию
                  </button>
                  <button
                    type="button"
                    onClick={() => setMobileSheet(null)}
                    className="min-h-[44px] flex-1 rounded-xl bg-[#F2B705] text-xs font-semibold text-[#0A0A0C]"
                  >
                    К съёмке
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
