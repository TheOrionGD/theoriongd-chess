import type { AnimusTransitionKind } from '../types/gameFlow';

interface AnimusTransitionVeilProps {
  intensity?: number; // 0..1 continuous timeline mode (Story Director)
  triggerKey?: number; // > 0 one-shot GPU CSS animation mode (Screen transitions)
  durationMs?: number;
  kind?: AnimusTransitionKind;
  angleDeg?: number;
  reducedMotion?: boolean;
  onComplete?: () => void;
}

const SHARDS = [
  { id: 0, clip: 'polygon(0% 0%, 44% 0%, 16% 54%, 0% 36%)', dx: -42, dy: -24, rot: -10 },
  { id: 1, clip: 'polygon(68% 0%, 100% 0%, 100% 44%, 58% 30%)', dx: 44, dy: -22, rot: 11 },
  { id: 2, clip: 'polygon(0% 48%, 30% 60%, 14% 100%, 0% 100%)', dx: -44, dy: 24, rot: -10 },
  { id: 3, clip: 'polygon(72% 52%, 100% 38%, 100% 100%, 56% 100%)', dx: 42, dy: 26, rot: 10 },
];

export function AnimusTransitionVeil({
  intensity = 0,
  triggerKey = 0,
  durationMs = 520,
  kind = 'shard_wipe',
  angleDeg = 42,
  reducedMotion = false,
  onComplete,
}: AnimusTransitionVeilProps) {
  // Mode 0: Ultra-lightweight GPU-composited single-layer dissolve for Storyboard & Next Screen transitions
  if (triggerKey > 0 && kind === 'fade_dissolve') {
    return (
      <div
        key={triggerKey}
        className="animus-veil animus-oneshot animus-kind-fade_dissolve"
        style={
          {
            '--animus-dur': `${reducedMotion ? 180 : durationMs}ms`,
          } as React.CSSProperties
        }
        onAnimationEnd={onComplete}
        aria-hidden="true"
      />
    );
  }

  // Mode 1: GPU-composited one-shot CSS transition (never stutters or gets stuck in React rAF)
  if (triggerKey > 0) {
    return (
      <div
        key={triggerKey}
        className={`animus-veil animus-oneshot animus-kind-${kind} ${
          reducedMotion ? 'animus-veil-reduced' : ''
        }`}
        style={
          {
            '--animus-dur': `${reducedMotion ? 220 : durationMs}ms`,
            '--animus-angle': `${angleDeg}deg`,
          } as React.CSSProperties
        }
        onAnimationEnd={onComplete}
        aria-hidden="true"
      >
        {!reducedMotion && (
          <>
            <div className="animus-wireframe-grid" />
            <div className="animus-shards-layer">
              {SHARDS.map((shard) => (
                <div
                  key={shard.id}
                  className={`animus-shard ${shard.id % 2 === 0 ? 'animus-shard-gold' : 'animus-shard-silver'}`}
                  style={{ clipPath: shard.clip }}
                />
              ))}
            </div>
            <div className="animus-blade-slash" />
            {(kind === 'synchronization' || kind === 'memory_corridor') && (
              <div className="animus-sync-diamond" />
            )}
          </>
        )}
      </div>
    );
  }

  // Mode 2: Story Director synchronized timeline intensity (0..1)
  const pulse = Math.max(0, Math.min(1, intensity));
  if (pulse <= 0.015) return null;

  if (reducedMotion) {
    return (
      <div
        className="animus-veil animus-veil-reduced"
        style={{ opacity: pulse * 0.42 }}
        aria-hidden="true"
      />
    );
  }

  const slashTravel = (1 - pulse) * 18;
  const gridOpacity = kind === 'memory_corridor' || kind === 'synchronization' ? pulse * 0.48 : pulse * 0.3;
  const invertDir = angleDeg < 0 ? -1 : 1;

  return (
    <div
      className={`animus-veil animus-kind-${kind}`}
      style={{ opacity: Math.min(1, pulse * 1.1) }}
      aria-hidden="true"
    >
      <div className="animus-wireframe-grid" style={{ opacity: gridOpacity }} />

      <div className="animus-shards-layer">
        {SHARDS.map((shard) => {
          const drift = 1 - pulse;
          const tx = shard.dx * drift * invertDir;
          const ty = shard.dy * drift;
          const r = shard.rot * drift;
          return (
            <div
              key={shard.id}
              className={`animus-shard ${shard.id % 2 === 0 ? 'animus-shard-gold' : 'animus-shard-silver'}`}
              style={{
                clipPath: shard.clip,
                opacity: pulse * 0.68,
                transform: `translate3d(${tx}px, ${ty}px, 0) rotate(${r}deg) scale(${0.96 + pulse * 0.05})`,
              }}
            />
          );
        })}
      </div>

      <div
        className="animus-blade-slash"
        style={{
          opacity: Math.min(1, pulse * 1.25),
          transform: `translate3d(${invertDir * slashTravel}px, ${-slashTravel * 0.5}px, 0) rotate(${angleDeg}deg) scaleX(${0.68 + pulse * 0.48})`,
        }}
      />

      {(kind === 'synchronization' || kind === 'memory_corridor') && (
        <div
          className="animus-sync-diamond"
          style={{
            opacity: pulse * 0.72,
            transform: `translate(-50%, -50%) rotate(45deg) scale(${0.74 + pulse * 0.44})`,
          }}
        />
      )}
    </div>
  );
}
