import React from 'react';

interface ARPoseOverlayProps {
  poseId: string;
  opacity?: number; // 0.15 - 0.9
  mirrored?: boolean;
  scale?: number; // 0.8 - 1.25
  showCues?: boolean;
  className?: string;
}

export const ARPoseOverlay: React.FC<ARPoseOverlayProps> = ({
  poseId,
  opacity = 0.62,
  mirrored = false,
  scale = 1,
  showCues = true,
  className = '',
}) => {
  const transformStyle = `scale(${mirrored ? -scale : scale}, ${scale})`;

  return (
    <div
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none ${className}`}
      style={{ opacity }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 400 300"
        className="h-full w-full transition-transform duration-200 ease-out"
        style={{ transform: transformStyle }}
        fill="none"
      >
        <defs>
          <filter id="arPoseShadow" x="-15%" y="-15%" width="130%" height="130%">
            <feDropShadow dx="0" dy="0" stdDeviation="2.2" floodColor="#000000" floodOpacity="0.85" />
          </filter>
          <linearGradient id="poseFill" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#F2B705" stopOpacity="0.14" />
            <stop offset="100%" stopColor="#F4F4F5" stopOpacity="0.04" />
          </linearGradient>
        </defs>

        <g filter="url(#arPoseShadow)">
          {poseId === 'rembrandt-34' && (
            <>
              {/* Classic 3/4 portrait silhouette */}
              <path
                d="M158 298 C162 246 174 206 196 186 C204 178 214 172 222 164 L224 148 C212 142 204 128 205 110 C206 86 221 69 242 69 C264 69 278 86 278 109 C278 128 269 144 256 150 L258 166 C278 176 306 192 318 224 C326 246 330 274 334 298"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Turned shoulders line */}
              <path
                d="M186 206 Q244 174 308 218"
                stroke="#F2B705"
                strokeWidth="1.6"
                strokeDasharray="6 4"
              />
              {/* Eye level & 3/4 gaze axis */}
              <line x1="196" y1="106" x2="286" y2="106" stroke="#F2B705" strokeWidth="1.4" strokeDasharray="4 4" />
              <circle cx="228" cy="106" r="3" fill="#F2B705" />
              <circle cx="251" cy="106" r="3" fill="#F2B705" />
              {/* Nose/face direction curve */}
              <path d="M236 90 Q232 114 238 134" stroke="#F4F4F5" strokeOpacity="0.7" strokeWidth="1.3" strokeDasharray="3 3" />

              {showCues && (
                <>
                  {/* 45 deg key light rays from top-left */}
                  <g stroke="#F2B705" strokeWidth="1.6" strokeLinecap="round">
                    <line x1="78" y1="44" x2="146" y2="86" />
                    <path d="M138 87 L147 86 L143 78" />
                    <line x1="94" y1="30" x2="154" y2="68" strokeOpacity="0.55" />
                  </g>
                  <text x="64" y="34" fill="#F2B705" fontSize="10" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Свет 45°
                  </text>
                  <text x="290" y="109" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Линия глаз
                  </text>
                  <text x="296" y="198" fill="#F2B705" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Плечи 45°
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'window-profile' && (
            <>
              {/* Window vertical frame hint on left */}
              <line x1="128" y1="16" x2="128" y2="284" stroke="#F2B705" strokeOpacity="0.55" strokeWidth="1.6" strokeDasharray="8 6" />
              {/* Semi-profile woman/model near window */}
              <path
                d="M168 298 C166 254 166 218 176 196 C164 198 152 192 142 178 C136 168 134 156 138 152 C144 150 154 164 164 176 C178 170 198 164 210 156 L210 142 C198 136 190 124 190 108 C190 85 206 70 226 70 C248 70 264 87 264 112 C264 134 252 148 242 156 C268 170 288 196 294 236 L300 298"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Eye gaze vector toward window */}
              <line x1="198" y1="106" x2="146" y2="104" stroke="#F2B705" strokeWidth="1.6" strokeDasharray="4 3" />
              <path d="M152 100 L145 104 L152 108" stroke="#F2B705" strokeWidth="1.6" />
              <circle cx="204" cy="106" r="3" fill="#F2B705" />

              {showCues && (
                <>
                  <g stroke="#F2B705" strokeWidth="1.5" strokeLinecap="round" strokeOpacity="0.8">
                    <line x1="88" y1="88" x2="120" y2="96" />
                    <line x1="88" y1="118" x2="120" y2="122" />
                    <line x1="88" y1="148" x2="120" y2="148" />
                  </g>
                  <text x="54" y="76" fill="#F2B705" fontSize="10" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Окно (мягкий свет)
                  </text>
                  <text x="270" y="108" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Подбородок вперёд
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'confident-business' && (
            <>
              {/* Confident centered chest-up business portrait */}
              <path
                d="M112 298 C118 242 132 198 164 180 C176 173 184 166 186 154 C174 146 168 130 168 110 C168 82 182 64 200 64 C218 64 232 82 232 110 C232 130 226 146 214 154 C216 166 224 173 236 180 C268 198 282 242 288 298"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Headroom clearance guide */}
              <line x1="164" y1="48" x2="236" y2="48" stroke="#F2B705" strokeOpacity="0.6" strokeWidth="1.2" strokeDasharray="4 4" />
              {/* Eyes horizontal */}
              <line x1="158" y1="104" x2="242" y2="104" stroke="#F2B705" strokeWidth="1.5" strokeDasharray="4 4" />
              <circle cx="187" cy="104" r="3" fill="#F2B705" />
              <circle cx="213" cy="104" r="3" fill="#F2B705" />
              {/* Slight natural shoulder tilt */}
              <line x1="138" y1="194" x2="262" y2="186" stroke="#F2B705" strokeWidth="1.4" strokeDasharray="6 4" />

              {showCues && (
                <>
                  <text x="248" y="107" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Уровень глаз
                  </text>
                  <text x="166" y="42" fill="#F2B705" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Воздух над головой
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'walking-street' && (
            <>
              {/* Full/three-quarter dynamic walking pose placed on left third with lead room right */}
              <path
                d="M148 54 C162 54 172 66 172 82 C172 98 162 110 148 110 C134 110 124 98 124 82 C124 66 134 54 148 54 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
              />
              {/* Torso & coat in motion */}
              <path
                d="M138 112 L120 126 C106 142 100 172 96 204 L116 208 L124 166 L122 232 L108 296 M160 112 L180 128 C192 144 198 172 204 200 L186 204 L176 164 L178 230 L196 296"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Motion direction arrow into lead room */}
              <line x1="208" y1="146" x2="292" y2="146" stroke="#F2B705" strokeWidth="1.8" strokeDasharray="6 4" />
              <path d="M284 140 L294 146 L284 152" stroke="#F2B705" strokeWidth="1.8" />
              <circle cx="155" cy="80" r="2.8" fill="#F2B705" />

              {showCues && (
                <>
                  <text x="212" y="136" fill="#F2B705" fontSize="10" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Пространство по шагу
                  </text>
                  <text x="74" y="42" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Контровой свет сзади
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'closeup-eyes' && (
            <>
              {/* Close-up beauty/portrait frame */}
              <path
                d="M114 298 C120 264 134 242 162 228 L166 206 C144 190 132 162 132 126 C132 76 162 42 200 42 C238 42 268 76 268 126 C268 162 256 190 234 206 L238 228 C266 242 280 264 286 298"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.3"
                strokeLinecap="round"
              />
              {/* Exact upper-third eye alignment */}
              <line x1="94" y1="112" x2="306" y2="112" stroke="#F2B705" strokeWidth="1.6" strokeDasharray="5 4" />
              {/* Detailed eyes & catchlights */}
              <ellipse cx="174" cy="112" rx="14" ry="7" stroke="#F2B705" strokeWidth="1.6" />
              <circle cx="176" cy="110" r="2.2" fill="#F2B705" />
              <ellipse cx="226" cy="112" rx="14" ry="7" stroke="#F2B705" strokeWidth="1.6" />
              <circle cx="228" cy="110" r="2.2" fill="#F2B705" />
              {/* Gentle tilt centerline */}
              <line x1="204" y1="54" x2="196" y2="196" stroke="#F4F4F5" strokeOpacity="0.45" strokeWidth="1.2" strokeDasharray="3 4" />

              {showCues && (
                <>
                  <text x="276" y="104" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Фокус на глаза
                  </text>
                  <text x="150" y="216" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Наклон головы 5–8°
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'seated-cafe' && (
            <>
              {/* Seated leaning forward cafe pose */}
              <line x1="40" y1="252" x2="360" y2="252" stroke="#F2B705" strokeOpacity="0.48" strokeWidth="1.5" strokeDasharray="8 5" />
              <path
                d="M150 252 L176 206 C188 186 202 174 214 166 L214 150 C200 144 192 128 192 108 C192 84 208 66 228 66 C248 66 264 84 264 108 C264 128 256 144 244 152 L248 168 C274 182 292 208 302 252"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Forearms resting gently on table */}
              <path
                d="M168 252 C188 232 214 230 236 244 C252 232 276 234 292 252"
                stroke="#F4F4F5"
                strokeOpacity="0.85"
                strokeWidth="2"
                strokeLinecap="round"
              />
              {/* Forward lean vector */}
              <path d="M262 126 Q244 134 224 126" stroke="#F2B705" strokeWidth="1.4" strokeDasharray="4 3" />
              <circle cx="216" cy="106" r="3" fill="#F2B705" />
              <circle cx="238" cy="106" r="3" fill="#F2B705" />

              {showCues && (
                <>
                  <text x="52" y="244" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Линия стола (отражатель)
                  </text>
                  <text x="272" y="110" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Лёгкий наклон к камере
                  </text>
                </>
              )}
            </>
          )}
        </g>
      </svg>
    </div>
  );
};
