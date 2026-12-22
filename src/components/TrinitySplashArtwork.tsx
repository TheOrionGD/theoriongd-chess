interface TrinitySplashArtworkProps {
  barId?: string;
  textId?: string;
  progressPct?: number;
  statusText: string;
  hintText?: string;
  reducedMotion?: boolean;
}

const SPLASH_PARTICLES = Array.from({ length: 28 }, (_, idx) => ({
  id: idx,
  leftPct: ((idx * 37 + 11) % 94) + 3,
  topPct: ((idx * 29 + 17) % 82) + 12,
  isSparkle: idx % 3 === 0,
  sizePx: idx % 3 === 0 ? 11 + (idx % 3) * 3 : idx % 5 === 0 ? 5 : 3.5,
  delaySec: -((idx * 0.65) % 7),
  durationSec: 6.5 + (idx % 5) * 1.4,
  isGold: idx % 3 !== 1,
}));

export function TrinitySplashArtwork({
  barId,
  textId,
  progressPct,
  statusText,
  hintText,
  reducedMotion = false,
}: TrinitySplashArtworkProps) {
  const clampedPct =
    typeof progressPct === 'number' ? Math.max(0, Math.min(100, progressPct)) : undefined;

  return (
    <div className={`trinity-splash-stage ${reducedMotion ? 'trinity-reduced' : ''}`}>
      {/* Animated obsidian silk nebula & counter-drifting gold-silver aurora waves */}
      <div className="trinity-obsidian-backdrop" aria-hidden="true" />
      {!reducedMotion && (
        <>
          <div className="trinity-aurora-layer trinity-aurora-gold" aria-hidden="true" />
          <div className="trinity-aurora-layer trinity-aurora-silver" aria-hidden="true" />
          <div className="trinity-particle-field" aria-hidden="true">
            {SPLASH_PARTICLES.map((p) => (
              <span
                key={p.id}
                className={`trinity-mote ${p.isSparkle ? 'trinity-mote-sparkle' : ''} ${
                  p.isGold ? 'trinity-mote-gold' : 'trinity-mote-silver'
                }`}
                style={{
                  left: `${p.leftPct}%`,
                  top: `${p.topPct}%`,
                  width: `${p.sizePx}px`,
                  height: `${p.sizePx}px`,
                  animationDelay: `${p.delaySec}s`,
                  animationDuration: `${p.durationSec}s`,
                }}
              />
            ))}
          </div>
        </>
      )}

      <div className="trinity-artwork-frame">
        {/* Counter-rotating hairline orbital rings aligned behind the central Ø compass */}
        {!reducedMotion && (
          <div className="trinity-orbital-system" aria-hidden="true">
            <div className="trinity-orbit-ring trinity-orbit-outer" />
            <div className="trinity-orbit-ring trinity-orbit-inner" />
          </div>
        )}

        <img
          src="/assets/aistudio/Trinity_Orb_Guard_System_Interface_3df190e3.png"
          alt="Trinity Orb Guard — Secure, Govern, Protect"
          className="trinity-artwork-img"
          draggable={false}
        />

        {/* Animated core glow pulse + subtle diagonal metallic sheen across the horizon */}
        {!reducedMotion && (
          <>
            <div className="trinity-core-shimmer" aria-hidden="true" />
            <div className="trinity-light-sweep" aria-hidden="true" />
          </>
        )}

        {/* Clean dark obsidian mask over only the baked bar/status band so live progress renders without ghosting */}
        <div className="trinity-live-band">
          <div className="trinity-progress-track">
            <div
              id={barId}
              className="trinity-progress-fill"
              style={clampedPct !== undefined ? { width: `${clampedPct}%` } : undefined}
            />
          </div>

          <div id={textId} className="trinity-status-text">
            {statusText}
          </div>
        </div>
      </div>

      {hintText && <p className="trinity-tap-hint">{hintText}</p>}
    </div>
  );
}

