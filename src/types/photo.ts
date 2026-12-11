export type ShootingMode = 'portrait' | 'object' | 'landscape' | 'street';

export type GuideType = 'thirds' | 'golden' | 'diagonals' | 'center' | 'none';

export type SourceType = 'camera' | 'scene' | 'upload';

export type AppTab = 'viewfinder' | 'portrait' | 'lessons' | 'gallery';

export type PoseCategory = 'all' | 'solo' | 'fullbody' | 'seated' | 'beach' | 'cinematic' | 'couple' | 'kids';

export type PoseAnatomyPart = 'face' | 'hands' | 'posture' | 'legs';

export interface PoseHotspot {
  x: number; // 0-100 left % on reference photo
  y: number; // 0-100 top % on reference photo
  part: PoseAnatomyPart;
  label: string;
  how: string;
  why: string;
}

export interface PoseAnatomyGuide {
  whyItWorks: string;
  avoidMistake: string;
  hotspots: PoseHotspot[];
}

export interface SubjectTargetBox {
  x: number; // 0-100 center X
  y: number; // 0-100 center Y
  width: number; // 0-100 width
  height: number; // 0-100 height
  label: string;
}

export interface PoseTemplate {
  id: string;
  name: string;
  subtitle: string;
  category: Exclude<PoseCategory, 'all'>;
  framing: string;
  referenceImageUrl: string;
  lightDirection: 'left-45' | 'right-45' | 'front-high' | 'back-rim' | 'side-window';
  lightLabel: string;
  angleTip: string;
  lightingTip: string;
  poseTip: string;
  expressionTip: string;
  anatomy: PoseAnatomyGuide;
  recommendedSettings: {
    aperture: string;
    shutter: string;
    iso: string;
    focalLength: string;
  };
  targetBox: SubjectTargetBox;
}

export interface TrainingScene {
  id: string;
  title: string;
  subtitle: string;
  imageUrl: string;
  mode: ShootingMode;
  recommendedGuide: GuideType;
  recommendedPoseId: string | null;
  subjectAnchor: { x: number; y: number };
  lightingSummary: string;
}

export type SubjectPresence = 'none' | 'empty-zone' | 'off-target' | 'cluttered' | 'focused';

export interface OpticalMetrics {
  avgLuminance: number; // 0-255
  contrast: number; // 0-100
  highlightClipPct: number; // 0-100
  shadowClipPct: number; // 0-100
  colorTempK: number; // 2800-7500
  warmthLabel: string;
  balanceX: number; // 0-100 strongest focal cluster X
  balanceY: number; // 0-100 strongest focal cluster Y
  histogram: number[]; // 16 bins normalized 0-100
  evDelta: number; // -2.0 to +2.0
  lightingStatus: 'optimal' | 'underexposed' | 'overexposed' | 'high-contrast';
  lightingStatusLabel: string;
  recommendedAperture: string;
  recommendedShutter: string;
  recommendedIso: string;
  recommendedFocal: string;
  settingsReason: string;
  liveCompositionTip: string;
  liveLightingTip: string;
  subjectPresence: SubjectPresence;
  statusBadge: string;
  isHorizonLevel: boolean;
  isAlignedToTarget: boolean;
}

export interface AiFrameAnalysis {
  isHumanDetected: boolean;
  hasClearSubject: boolean;
  isCompositionGood: boolean;
  subjectSummary: string;
  recommendedGuide: GuideType;
  recommendedPoseId: string;
  subjectTarget: SubjectTargetBox;
  compositionAdvice: string;
  lightingAdvice: string;
  cameraSettings: {
    aperture: string;
    shutter: string;
    iso: string;
    focalLength: string;
    whiteBalance: string;
    reason: string;
  };
  portraitAdvice: {
    angle: string;
    faceLighting: string;
    pose: string;
    expression: string;
  };
  quickAction: string;
  timestamp: number;
}

export interface CropRect {
  x: number; // 0-100 left %
  y: number; // 0-100 top %
  width: number; // 20-100 width %
  height: number; // 20-100 height %
}

export interface ShotCritique {
  recommendedCrop: CropRect;
  cropReason: string;
  distractions: string[];
  improvements: string[];
  strengths: string[];
  source: 'ai' | 'local';
}

export interface PhotoMission {
  id: string;
  title: string;
  subtitle: string;
  difficulty: 'Базовый' | 'Средний' | 'Продвинутый';
  mode: ShootingMode;
  recommendedGuide: GuideType;
  recommendedPoseId: string | null;
  recommendedSceneId?: string;
  requireLevelHorizon?: boolean;
  requireAlignedSubject?: boolean;
  requireOptimalLight?: boolean;
  requireAiCheck?: boolean;
  checklistLabel: string;
}

export interface CapturedShot {
  id: string;
  dataUrl: string;
  createdAt: string;
  mode: ShootingMode;
  guide: GuideType;
  poseName: string | null;
  aperture: string;
  shutter: string;
  iso: string;
  note: string;
  aiSummary?: string;
  missionId?: string;
  critique?: ShotCritique;
}
