import React from 'react';
import type { GuideType, SubjectTargetBox } from '../types/photo';

interface CompositionOverlayProps {
  guide: GuideType;
  targetBox: SubjectTargetBox;
  showTargetZone: boolean;
  showHorizon: boolean;
  horizonDeg: number;
  isAligned: boolean;
  balancePoint?: { x: number; y: number };
  showBalancePointer?: boolean;
  flipGolden?: boolean;
}

export const CompositionOverlay: React.FC<CompositionOverlayProps> = ({
  guide,
  targetBox,
  showTargetZone,
  showHorizon,
  horizonDeg,
  isAligned,
  balancePoint,
  showBalancePointer = false,
  flipGolden = false,
}) => {
  const absHorizon = Math.abs(horizonDeg);
  const isLevel = absHorizon <= 2.0;
  const horizonColor = isLevel ? '#10B981' : absHorizon > 6 ? '#FB7185' : '#F2B705';

  return (
    <svg
      viewBox="0 0 100 100"
      preserveAspectRatio="none"
      className="pointer-events-none absolute inset-0 h-full w-full select-none"
      aria-hidden="true"
    >
      <defs>
        <filter id="guideGlow" x="-20%" y="-20%" width="140%" height="140%">
          <feDropShadow dx="0" dy="0" stdDeviation="0.4" floodColor="#000000" floodOpacity="0.8" />
        </filter>
      </defs>

      {/* Rule of Thirds */}
      {guide === 'thirds' && (
        <g filter="url(#guideGlow)">
          <line x1="33.33" y1="0" x2="33.33" y2="100" stroke="rgba(255,255,255,0.42)" strokeWidth="0.25" />
          <line x1="66.66" y1="0" x2="66.66" y2="100" stroke="rgba(255,255,255,0.42)" strokeWidth="0.25" />
          <line x1="0" y1="33.33" x2="100" y2="33.33" stroke="rgba(255,255,255,0.42)" strokeWidth="0.25" />
          <line x1="0" y1="66.66" x2="100" y2="66.66" stroke="rgba(255,255,255,0.42)" strokeWidth="0.25" />

          {/* Four power-point intersection rings */}
          {[
            [33.33, 33.33],
            [66.66, 33.33],
            [33.33, 66.66],
            [66.66, 66.66],
          ].map(([cx, cy]) => (
            <g key={`${cx}-${cy}`}>
              <circle
                cx={cx}
                cy={cy}
                r="1.45"
                fill="none"
                stroke="#F2B705"
                strokeOpacity="0.8"
                strokeWidth="0.3"
              />
              <circle cx={cx} cy={cy} r="0.38" fill="#F2B705" fillOpacity="0.9" />
            </g>
          ))}
        </g>
      )}

      {/* Golden Ratio / Phi Grid + Spiral */}
      {guide === 'golden' && (
        <g
          filter="url(#guideGlow)"
          transform={flipGolden ? 'translate(100, 0) scale(-1, 1)' : undefined}
        >
          {/* Phi grid lines (38.2% & 61.8%) */}
          <line x1="38.2" y1="0" x2="38.2" y2="100" stroke="rgba(255,255,255,0.34)" strokeWidth="0.22" strokeDasharray="1.2 1.2" />
          <line x1="61.8" y1="0" x2="61.8" y2="100" stroke="rgba(255,255,255,0.34)" strokeWidth="0.22" strokeDasharray="1.2 1.2" />
          <line x1="0" y1="38.2" x2="100" y2="38.2" stroke="rgba(255,255,255,0.34)" strokeWidth="0.22" strokeDasharray="1.2 1.2" />
          <line x1="0" y1="61.8" x2="100" y2="61.8" stroke="rgba(255,255,255,0.34)" strokeWidth="0.22" strokeDasharray="1.2 1.2" />

          {/* Golden Fibonacci spiral curve */}
          <path
            d="M 0 100 A 61.8 100 0 0 1 61.8 0 A 38.2 61.8 0 0 1 100 61.8 A 23.6 38.2 0 0 1 76.4 100 A 14.6 23.6 0 0 1 61.8 76.4 A 9 14.6 0 0 1 70.8 61.8"
            fill="none"
            stroke="#F2B705"
            strokeOpacity="0.72"
            strokeWidth="0.4"
          />
          <circle cx="70.8" cy="61.8" r="1.2" fill="none" stroke="#F2B705" strokeWidth="0.35" />
        </g>
      )}

      {/* Dynamic Symmetry Diagonals & Leading Lines */}
      {guide === 'diagonals' && (
        <g filter="url(#guideGlow)">
          <line x1="0" y1="0" x2="100" y2="100" stroke="rgba(255,255,255,0.42)" strokeWidth="0.25" />
          <line x1="100" y1="0" x2="0" y2="100" stroke="rgba(255,255,255,0.42)" strokeWidth="0.25" />
          <line x1="0" y1="100" x2="61.8" y2="0" stroke="rgba(242,183,5,0.45)" strokeWidth="0.24" strokeDasharray="1.4 1.2" />
          <line x1="100" y1="100" x2="38.2" y2="0" stroke="rgba(242,183,5,0.45)" strokeWidth="0.24" strokeDasharray="1.4 1.2" />
          <circle cx="50" cy="50" r="1.4" fill="none" stroke="rgba(255,255,255,0.55)" strokeWidth="0.28" />
        </g>
      )}

      {/* Center Symmetry */}
      {guide === 'center' && (
        <g filter="url(#guideGlow)">
          <line x1="50" y1="0" x2="50" y2="100" stroke="rgba(255,255,255,0.42)" strokeWidth="0.25" />
          <line x1="0" y1="50" x2="100" y2="50" stroke="rgba(255,255,255,0.42)" strokeWidth="0.25" />
          <rect
            x="16"
            y="14"
            width="68"
            height="72"
            fill="none"
            stroke="rgba(255,255,255,0.28)"
            strokeWidth="0.24"
            strokeDasharray="1.5 1.5"
          />
          <circle cx="50" cy="50" r="3.2" fill="none" stroke="#F2B705" strokeOpacity="0.8" strokeWidth="0.3" />
          <line x1="47.5" y1="50" x2="52.5" y2="50" stroke="#F2B705" strokeWidth="0.28" />
          <line x1="50" y1="47.5" x2="50" y2="52.5" stroke="#F2B705" strokeWidth="0.28" />
        </g>
      )}

      {/* Electronic Horizon Level */}
      {showHorizon && (
        <g filter="url(#guideGlow)">
          {/* Fixed reference ticks */}
          <line x1="22" y1="50" x2="31" y2="50" stroke="rgba(255,255,255,0.55)" strokeWidth="0.32" />
          <line x1="69" y1="50" x2="78" y2="50" stroke="rgba(255,255,255,0.55)" strokeWidth="0.32" />
          {/* Tilting live horizon bar */}
          <g transform={`rotate(${horizonDeg}, 50, 50)`}>
            <line
              x1="34"
              y1="50"
              x2="66"
              y2="50"
              stroke={horizonColor}
              strokeWidth="0.48"
              strokeLinecap="round"
            />
            <circle cx="50" cy="50" r="0.68" fill={horizonColor} />
          </g>
        </g>
      )}

      {/* Recommended Subject Placement Zone */}
      {showTargetZone && (
        <g filter="url(#guideGlow)">
          {(() => {
            const left = Math.max(4, Math.min(96 - targetBox.width, targetBox.x - targetBox.width / 2));
            const top = Math.max(4, Math.min(96 - targetBox.height, targetBox.y - targetBox.height / 2));
            const right = left + targetBox.width;
            const bottom = top + targetBox.height;
            const c = 4.2;
            const strokeColor = isAligned ? '#10B981' : '#F2B705';

            return (
              <>
                <rect
                  x={left}
                  y={top}
                  width={targetBox.width}
                  height={targetBox.height}
                  rx="1.2"
                  fill={isAligned ? 'rgba(16,185,129,0.06)' : 'rgba(242,183,5,0.06)'}
                  stroke={strokeColor}
                  strokeOpacity="0.6"
                  strokeWidth="0.32"
                  strokeDasharray="1.8 1.4"
                />
                {/* Crisp optical corner brackets */}
                <path
                  d={`M ${left} ${top + c} L ${left} ${top} L ${left + c} ${top}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="0.55"
                />
                <path
                  d={`M ${right - c} ${top} L ${right} ${top} L ${right} ${top + c}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="0.55"
                />
                <path
                  d={`M ${left} ${bottom - c} L ${left} ${bottom} L ${left + c} ${bottom}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="0.55"
                />
                <path
                  d={`M ${right - c} ${bottom} L ${right} ${bottom} L ${right} ${bottom - c}`}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="0.55"
                />
                {/* Center aim reticle */}
                <circle
                  cx={targetBox.x}
                  cy={targetBox.y}
                  r="1.1"
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="0.32"
                />
                {/* Show offset indicator ONLY when an actual off-target focal cluster is detected */}
                {showBalancePointer && balancePoint && !isAligned && (
                  <g opacity="0.72">
                    <line
                      x1={balancePoint.x}
                      y1={balancePoint.y}
                      x2={targetBox.x}
                      y2={targetBox.y}
                      stroke="#F2B705"
                      strokeWidth="0.28"
                      strokeDasharray="1 1"
                    />
                    <circle cx={balancePoint.x} cy={balancePoint.y} r="0.9" fill="#F4F4F5" />
                  </g>
                )}
              </>
            );
          })()}
        </g>
      )}
    </svg>
  );
};
