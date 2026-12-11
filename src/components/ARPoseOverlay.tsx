import React from 'react';

interface ARPoseOverlayProps {
  poseId: string;
  opacity?: number; // 0.15 - 0.9
  mirrored?: boolean;
  scale?: number; // 0.5 - 1.8
  offsetX?: number;
  offsetY?: number;
  isInteracting?: boolean;
  showCues?: boolean;
  className?: string;
}

export const ARPoseOverlay: React.FC<ARPoseOverlayProps> = ({
  poseId,
  opacity = 0.62,
  mirrored = false,
  scale = 1,
  offsetX = 0,
  offsetY = 0,
  isInteracting = false,
  showCues = true,
  className = '',
}) => {
  const transformStyle = `translate(${offsetX}px, ${offsetY}px) scale(${mirrored ? -scale : scale}, ${scale})`;

  return (
    <div
      className={`pointer-events-none absolute inset-0 flex items-center justify-center overflow-hidden select-none ${className}`}
      style={{ opacity }}
      aria-hidden="true"
    >
      <svg
        viewBox="0 0 400 300"
        className={`h-full w-full ${isInteracting ? 'transition-none' : 'transition-transform duration-150 ease-out'}`}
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

          {poseId === 'couple-portrait' && (
            <>
              {/* Taller partner on right */}
              <path
                d="M196 298 L200 184 C202 162 214 148 228 142 L228 128 C216 122 210 108 210 92 C210 70 224 54 242 54 C260 54 274 70 274 92 C274 108 266 122 256 128 L258 144 C280 156 294 180 298 220 L302 298"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Second partner slightly lower & leaning in on left */}
              <path
                d="M104 298 L112 222 C118 186 134 166 154 156 L156 144 C146 136 142 122 144 106 C146 86 160 72 178 74 C194 76 206 92 204 112 C202 128 194 140 184 146 L188 160 C200 168 208 182 210 202 L212 298"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Triangle composition line connecting heads & embrace */}
              <path
                d="M174 104 L242 86 M140 218 L242 86 L278 218"
                stroke="#F2B705"
                strokeOpacity="0.65"
                strokeWidth="1.4"
                strokeDasharray="5 4"
              />
              <circle cx="170" cy="106" r="2.8" fill="#F2B705" />
              <circle cx="236" cy="88" r="2.8" fill="#F2B705" />

              {showCues && (
                <>
                  <text x="86" y="66" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Разная высота голов
                  </text>
                  <text x="278" y="90" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    В одной плоскости фокуса
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'full-body-standing' && (
            <>
              {/* Top headroom & bottom foot clearance guides */}
              <line x1="120" y1="24" x2="280" y2="24" stroke="#F2B705" strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="4 4" />
              <line x1="110" y1="282" x2="290" y2="282" stroke="#F2B705" strokeOpacity="0.55" strokeWidth="1.2" strokeDasharray="4 4" />
              {/* Full-length standing S-curve silhouette */}
              <circle cx="200" cy="54" r="17" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.1" />
              <path
                d="M192 72 L170 84 C158 92 154 114 156 144 L168 148 L174 112 L176 164 L168 232 L176 276 L192 276 L194 220 L204 176 L216 226 L228 274 L244 272 L228 220 L226 164 L228 112 L236 146 L246 144 C248 114 242 92 228 84 L208 72 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Weight shift center vertical line */}
              <line x1="196" y1="74" x2="186" y2="274" stroke="#F2B705" strokeWidth="1.3" strokeDasharray="5 4" />
              <circle cx="195" cy="52" r="2.6" fill="#F2B705" />
              <circle cx="206" cy="52" r="2.6" fill="#F2B705" />

              {showCues && (
                <>
                  <text x="236" y="54" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Камера на уровне груди
                  </text>
                  <text x="242" y="218" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Вес на задней ноге
                  </text>
                  <text x="148" y="294" fill="#F2B705" fontSize="9" fontFamily="Manrope, sans-serif">
                    Не обрезайте обувь
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'child-eye-level' && (
            <>
              {/* Low eye-level seated child silhouette */}
              <circle cx="200" cy="110" r="28" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.2" />
              <path
                d="M150 264 C140 250 144 228 164 218 L170 156 C174 146 184 140 200 140 C216 140 226 146 230 156 L236 218 C256 228 260 250 250 264 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Eye-level horizontal line */}
              <line x1="100" y1="108" x2="300" y2="108" stroke="#F2B705" strokeWidth="1.6" strokeDasharray="5 4" />
              <circle cx="190" cy="108" r="3" fill="#F2B705" />
              <circle cx="210" cy="108" r="3" fill="#F2B705" />
              {/* Ground line */}
              <line x1="70" y1="266" x2="330" y2="266" stroke="#F4F4F5" strokeOpacity="0.32" strokeWidth="1.3" strokeDasharray="6 4" />

              {showCues && (
                <>
                  <text x="242" y="100" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Присядьте до уровня глаз
                  </text>
                  <text x="150" y="284" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Выдержка 1/500 с для движений
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'leaning-wall' && (
            <>
              {/* Vertical wall line on right */}
              <line x1="258" y1="18" x2="258" y2="286" stroke="#F2B705" strokeOpacity="0.6" strokeWidth="1.6" strokeDasharray="8 5" />
              {/* S-curve leaning silhouette */}
              <circle cx="204" cy="54" r="16" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.1" />
              <path
                d="M196 72 L176 84 C166 94 162 122 160 156 L172 158 L178 116 L180 164 L182 230 L172 276 L188 276 L196 226 L204 178 L216 216 L194 268 L208 274 L232 218 L232 162 L242 114 L244 152 L254 150 C256 114 248 90 232 82 L212 72 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* S-curve guide */}
              <path d="M204 74 Q226 132 198 186 Q180 232 204 274" stroke="#F2B705" strokeWidth="1.4" strokeDasharray="5 4" />
              <circle cx="199" cy="52" r="2.5" fill="#F2B705" />
              <circle cx="210" cy="52" r="2.5" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="266" y="102" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Опора плечом
                  </text>
                  <text x="86" y="148" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Зазор у талии
                  </text>
                  <text x="236" y="254" fill="#F2B705" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Нога на носок
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'hands-framing' && (
            <>
              {/* Waist-up portrait with delicate hand raised near collarbone/jaw */}
              <path
                d="M126 298 C132 246 146 202 178 182 L182 160 C168 150 160 132 162 110 C164 82 180 64 202 64 C226 64 242 84 242 112 C242 134 232 150 220 160 L224 180 C256 196 274 236 280 298"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Delicate hand curving up to jaw/collarbone */}
              <path
                d="M150 258 C166 226 184 196 202 172 C210 162 222 160 228 168"
                stroke="#F2B705"
                strokeWidth="2.1"
                strokeLinecap="round"
              />
              <circle cx="192" cy="108" r="2.8" fill="#F2B705" />
              <circle cx="212" cy="108" r="2.8" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="242" y="170" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Кисть ребром к камере
                  </text>
                  <text x="248" y="108" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Поворот 3/4 к свету
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'seated-legs' && (
            <>
              {/* Bench horizontal line */}
              <line x1="88" y1="212" x2="294" y2="212" stroke="#F2B705" strokeOpacity="0.55" strokeWidth="1.5" strokeDasharray="7 4" />
              {/* Seated torso & diagonal extended legs */}
              <circle cx="176" cy="64" r="17" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.1" />
              <path
                d="M168 84 L152 100 L148 166 C148 192 164 206 194 206 L240 206 L278 272 L294 268 L256 198 L224 190 L216 146 L204 100 L186 84 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Diagonal leg elongation axis */}
              <line x1="186" y1="196" x2="288" y2="274" stroke="#F2B705" strokeWidth="1.6" strokeDasharray="5 4" />
              <circle cx="172" cy="62" r="2.5" fill="#F2B705" />
              <circle cx="183" cy="62" r="2.5" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="64" y="150" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Прямая спина
                  </text>
                  <text x="234" y="236" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Диагональ ног
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'male-confident' && (
            <>
              {/* Broad-shouldered 3/4 male standing pose */}
              <circle cx="200" cy="56" r="18" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.2" />
              <path
                d="M188 76 L152 94 C138 104 134 132 138 176 L156 178 L162 132 L166 206 L160 296 M212 76 L248 94 C262 104 268 134 262 164 L224 166 L220 152 L242 148 L236 128 L234 206 L240 296"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Confident shoulder line & cuff hand accent */}
              <line x1="146" y1="98" x2="254" y2="92" stroke="#F2B705" strokeWidth="1.5" strokeDasharray="6 4" />
              <circle cx="193" cy="54" r="2.8" fill="#F2B705" />
              <circle cx="207" cy="54" r="2.8" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="256" y="96" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Разворот 35°
                  </text>
                  <text x="242" y="176" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Рука у часов / манжеты
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'beach-golden-walk' && (
            <>
              {/* Horizon line cleanly below chin / above shoulders */}
              <line x1="24" y1="86" x2="376" y2="86" stroke="#F2B705" strokeOpacity="0.48" strokeWidth="1.3" strokeDasharray="7 5" />
              {/* Hat & head */}
              <ellipse cx="204" cy="52" rx="28" ry="8" fill="url(#poseFill)" stroke="#F2B705" strokeWidth="1.6" />
              <circle cx="202" cy="68" r="15" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.1" />
              {/* Raised arm to hat + flowing dress + stepped toe */}
              <path
                d="M190 84 L162 70 L176 50 M194 84 L176 110 L170 220 C192 224 232 226 254 216 L224 108 L210 84 M190 222 L188 274 L174 276 M220 220 L244 268 L252 258"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="198" cy="66" r="2.5" fill="#F2B705" />
              <circle cx="207" cy="66" r="2.5" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="48" y="78" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Горизонт без завала
                  </text>
                  <text x="242" y="68" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Взгляд через плечо
                  </text>
                  <text x="252" y="268" fill="#F2B705" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Нога на носок
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'beach-seated-sand' && (
            <>
              {/* Calm ocean horizon line */}
              <line x1="24" y1="92" x2="376" y2="92" stroke="#F2B705" strokeOpacity="0.45" strokeWidth="1.3" strokeDasharray="7 5" />
              {/* Ground sand line */}
              <line x1="40" y1="262" x2="360" y2="262" stroke="#F4F4F5" strokeOpacity="0.32" strokeWidth="1.2" strokeDasharray="6 4" />
              {/* Seated beach side silhouette */}
              <circle cx="148" cy="116" r="18" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.1" />
              <path
                d="M140 136 L112 162 L84 246 L124 244 L142 184 L152 246 L232 204 L298 256 L326 258 L244 176 L206 164 L172 140 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.1"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Forearm draped on knee */}
              <path d="M174 154 L236 168 C252 172 260 184 260 198" stroke="#F2B705" strokeWidth="2" strokeLinecap="round" />
              {/* Diagonal leg line */}
              <line x1="168" y1="234" x2="326" y2="258" stroke="#F2B705" strokeWidth="1.4" strokeDasharray="5 4" />
              <circle cx="158" cy="114" r="2.6" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="176" y="114" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Профиль к морю
                  </text>
                  <text x="266" y="184" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Мягкая кисть
                  </text>
                  <text x="242" y="276" fill="#F2B705" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Диагональ ног
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'kids-playful-jump' && (
            <>
              {/* Eye-level horizontal axis */}
              <line x1="70" y1="88" x2="330" y2="88" stroke="#F2B705" strokeOpacity="0.6" strokeWidth="1.4" strokeDasharray="5 4" />
              {/* Joyful running child with outstretched arms */}
              <circle cx="200" cy="84" r="21" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.2" />
              <path
                d="M184 108 L112 148 L122 160 L176 132 L176 198 L184 256 L198 256 L200 202 L222 238 L234 228 L224 196 L224 132 L278 156 L288 144 L216 108 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              <circle cx="193" cy="84" r="2.8" fill="#F2B705" />
              <circle cx="207" cy="84" r="2.8" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="234" y="82" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Низкий ракурс
                  </text>
                  <text x="244" y="246" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Выдержка 1/1000 с
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'kids-curious-crouch' && (
            <>
              {/* Ground meadow line */}
              <line x1="50" y1="262" x2="350" y2="262" stroke="#F4F4F5" strokeOpacity="0.35" strokeWidth="1.3" strokeDasharray="6 4" />
              {/* Crouching child silhouette holding flower */}
              <circle cx="200" cy="108" r="25" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.2" />
              <path
                d="M168 138 C144 156 134 198 140 236 L166 254 L234 254 L260 236 C266 198 256 156 232 138 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Little flower / object focal anchor */}
              <circle cx="200" cy="154" r="8" stroke="#F2B705" strokeWidth="1.8" />
              <line x1="200" y1="162" x2="200" y2="188" stroke="#F2B705" strokeWidth="1.6" />
              <circle cx="192" cy="112" r="2.5" fill="#F2B705" />
              <circle cx="208" cy="112" r="2.5" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="238" y="114" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Взгляд на цветок
                  </text>
                  <text x="148" y="280" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Камера на уровне травы
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'cinema-neon-lookback' && (
            <>
              {/* Street vanishing perspective lines */}
              <line x1="54" y1="296" x2="148" y2="128" stroke="#F2B705" strokeOpacity="0.38" strokeWidth="1.3" strokeDasharray="6 5" />
              <line x1="346" y1="296" x2="284" y2="128" stroke="#F2B705" strokeOpacity="0.38" strokeWidth="1.3" strokeDasharray="6 5" />
              {/* Over-shoulder coat silhouette */}
              <circle cx="212" cy="92" r="24" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.2" />
              <path
                d="M196 118 L174 148 L166 298 L272 298 L268 158 C264 134 248 122 232 116 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Hand touching raised collar */}
              <path d="M180 186 L186 146 L202 134" stroke="#F2B705" strokeWidth="2.1" strokeLinecap="round" />
              <circle cx="202" cy="90" r="2.8" fill="#F2B705" />
              <circle cx="216" cy="90" r="2.8" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="246" y="92" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Взгляд через плечо
                  </text>
                  <text x="72" y="156" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Кисть у воротника
                  </text>
                </>
              )}
            </>
          )}

          {poseId === 'cinema-window-silhouette' && (
            <>
              {/* Tall loft window frame on left */}
              <rect x="66" y="18" width="66" height="264" stroke="#F2B705" strokeOpacity="0.55" strokeWidth="1.6" strokeDasharray="8 5" />
              {/* Dramatic chiaroscuro male torso leaning forearm on frame */}
              <circle cx="222" cy="94" r="24" fill="url(#poseFill)" stroke="#F4F4F5" strokeWidth="2.2" />
              <path
                d="M204 120 L140 132 C128 134 124 146 124 166 L136 196 L150 190 L146 156 L194 156 L202 298 L302 298 L296 172 C292 144 270 128 242 120 Z"
                fill="url(#poseFill)"
                stroke="#F4F4F5"
                strokeWidth="2.2"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
              {/* Directional gaze out window */}
              <line x1="202" y1="92" x2="146" y2="92" stroke="#F2B705" strokeWidth="1.6" strokeDasharray="4 3" />
              <path d="M152 88 L145 92 L152 96" stroke="#F2B705" strokeWidth="1.6" />
              <circle cx="208" cy="92" r="2.8" fill="#F2B705" />
              {showCues && (
                <>
                  <text x="254" y="94" fill="#F2B705" fontSize="9.5" fontWeight="600" fontFamily="Manrope, sans-serif">
                    Свет из окна (профиль)
                  </text>
                  <text x="148" y="216" fill="#F4F4F5" fontSize="9.5" fontFamily="Manrope, sans-serif">
                    Свободная кисть на раме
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
