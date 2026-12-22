import { useState, type MouseEvent } from 'react';
import type { StoryLightingPreset, StoryPlaybackState } from '../types/gameFlow';
import { OPENING_SCENES, STORY_TOTAL_DURATION } from '../story/storyTimeline';

interface StoryOverlayProps {
  storyState: StoryPlaybackState;
  allowSkip: boolean;
  torchIntensity: number;
  lightingPreset: StoryLightingPreset;
  onTorchIntensityChange: (intensity: number) => void;
  onLightingPresetChange: (preset: StoryLightingPreset) => void;
  onTogglePause: () => void;
  onRestart: () => void;
  onSkip: () => void;
  onSeekProgress?: (progress01: number) => void;
  onUnlockAudio?: () => void;
}

const ROMAN_NUMERALS = ['I', 'II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII'];
const DEFAULT_OPENING_MARKERS = OPENING_SCENES.map((s) => s.startTime / STORY_TOTAL_DURATION);

const LIGHTING_PRESET_OPTIONS: {
  id: StoryLightingPreset;
  label: string;
  swatch: string;
}[] = [
  { id: 'dusk', label: 'Dusk', swatch: '#c97b58' },
  { id: 'midnight', label: 'Midnight', swatch: '#6b8fd6' },
  { id: 'cathedral_gold', label: 'Cathedral Gold', swatch: '#dfb556' },
];

export default function StoryOverlay({
  storyState,
  allowSkip,
  torchIntensity,
  lightingPreset,
  onTorchIntensityChange,
  onLightingPresetChange,
  onTogglePause,
  onRestart,
  onSkip,
  onSeekProgress,
  onUnlockAudio,
}: StoryOverlayProps) {
  const [atmosphereOpen, setAtmosphereOpen] = useState(false);

  const isCeasefire = storyState.phase === 'ceasefire';
  const totalScenes = Math.max(1, storyState.totalScenes || (isCeasefire ? 4 : OPENING_SCENES.length));
  const safeIndex = Math.max(1, Math.min(totalScenes, storyState.sceneIndex || 1));
  const romanChapter = storyState.chapterNumeral || ROMAN_NUMERALS[safeIndex - 1] || String(safeIndex);
  const totalRoman = ROMAN_NUMERALS[totalScenes - 1] || String(totalScenes);
  const chapterMarkers =
    storyState.chapterStarts && storyState.chapterStarts.length > 0
      ? storyState.chapterStarts
      : DEFAULT_OPENING_MARKERS;

  const progressPct = Math.max(0, Math.min(100, storyState.progress * 100));
  const dofBlur = Math.max(0, Math.min(1, storyState.dofBlur ?? 0));
  const barRetract = Math.max(0, Math.min(1, storyState.barRetract ?? 0));

  const skipLabel = isCeasefire
    ? 'Skip to Summary'
    : storyState.destination === 'playing'
      ? 'Skip to Match'
      : 'Skip to Main Menu';
  const torchPct = Math.round(torchIntensity * 100);

  const handleTimelineSeek = (e: MouseEvent<HTMLDivElement>) => {
    if (!onSeekProgress) return;
    const rect = e.currentTarget.getBoundingClientRect();
    if (rect.width <= 0) return;
    const ratio = (e.clientX - rect.left) / rect.width;
    onSeekProgress(Math.max(0, Math.min(0.995, ratio)));
  };

  const handleJumpChapter = (idxZeroBased: number) => {
    if (!onSeekProgress) return;
    const clampedIdx = Math.max(0, Math.min(chapterMarkers.length - 1, idxZeroBased));
    const startRatio = chapterMarkers[clampedIdx] ?? 0;
    onSeekProgress(Math.min(0.992, startRatio + 0.0005));
  };

  // Scene 01 theatrical title card reveal (shown briefly over exterior vista before chamber action)
  let titleCardOpacity = 0;
  if (!isCeasefire && storyState.sceneIndex === 1 && !storyState.paused) {
    const p = storyState.progress;
    if (p > 0.005 && p < 0.025) {
      const fadeIn = Math.min(1, (p - 0.005) / 0.006);
      const fadeOut = Math.min(1, (0.025 - p) / 0.006);
      titleCardOpacity = Math.max(0, Math.min(fadeIn, fadeOut));
    }
  }

  return (
    <div
      className="story-overlay"
      role="region"
      aria-label={isCeasefire ? 'Battlefield Ceasefire Chronicle' : 'Cinematic Story Introduction'}
      onPointerDown={() => onUnlockAudio?.()}
    >
      {/* Subtle architectural edge vignette framing the 3D WebGL stage */}
      <div className="story-frame-vignette" style={{ opacity: 1 - barRetract }} aria-hidden="true" />

      {/* Opening/inter-location black fade curtain (never active during scroll or pigeon actions) */}
      {storyState.fadeOpacity > 0.005 && (
        <div
          className="story-fade-curtain"
          style={{ opacity: storyState.fadeOpacity }}
          aria-hidden="true"
        />
      )}

      {/* Subtle optical peripheral depth vignette during extreme close-ups */}
      {dofBlur > 0.02 && (
        <div
          className="story-dof-vignette"
          style={{ opacity: dofBlur * 0.6 }}
          aria-hidden="true"
        />
      )}

      {/* Widescreen top letterbox bar */}
      <div
        className="story-bar story-bar-top"
        style={{
          transform: `translate3d(0, ${-barRetract * 115}%, 0)`,
          opacity: 1 - barRetract,
        }}
      >
        <div className="story-chapter-meta">
          <span className="story-chapter-index">
            {isCeasefire ? `CEASEFIRE · ACT ${romanChapter}` : `SCENE ${romanChapter}`}
          </span>
          <span className="story-chapter-divider" aria-hidden="true" />
          <span className="story-chapter-title">{storyState.sceneTitle}</span>
        </div>

        <div className="story-chronicle-mark">
          <span className="story-crest-diamond" aria-hidden="true" />
          <span>{isCeasefire ? 'TRUCE OF THE TWO KINGDOMS' : 'THE CHRONICLES OF TWO KINGDOMS'}</span>
        </div>
      </div>

      {/* Scene 01 Opening Theatrical Title Reveal */}
      {titleCardOpacity > 0.01 && (
        <div
          className="story-title-card"
          style={{ opacity: titleCardOpacity }}
          aria-hidden="true"
        >
          <span className="story-title-eyebrow">TRINITY TØG</span>
          <h1 className="story-title-main">The Chronicles of Two Kingdoms</h1>
          <div className="story-title-ornament">
            <span className="story-ornament-line" />
            <span className="story-ornament-diamond" />
            <span className="story-ornament-line" />
          </div>
        </div>
      )}

      {/* Centered narrative subtitle caption */}
      {storyState.caption && !storyState.paused && barRetract < 0.3 && (
        <div
          className={`story-caption-wrap ${atmosphereOpen ? 'story-caption-lifted' : ''}`}
          aria-live="polite"
        >
          <p key={storyState.caption} className="story-caption-text">{storyState.caption}</p>
        </div>
      )}

      {/* Dedicated Editorial Pause Modal Veil with Live Atmosphere Controls */}
      {storyState.paused && (
        <div className="story-pause-veil" role="dialog" aria-modal="true" aria-label="Story Paused">
          <div className="story-pause-card">
            <div className="story-pause-eyebrow">
              {isCeasefire ? `CEASEFIRE ${romanChapter}` : `SCENE ${romanChapter}`} · PAUSED
            </div>
            <h2 className="story-pause-title">{storyState.sceneTitle}</h2>
            <div className="story-title-ornament story-pause-ornament" aria-hidden="true">
              <span className="story-ornament-line" />
              <span className="story-ornament-diamond" />
              <span className="story-ornament-line" />
            </div>

            {!isCeasefire && (
              <div className="story-pause-atmosphere">
                <div className="story-atmo-block">
                  <span className="story-atmo-label">Royal Chamber Lighting</span>
                  <div className="story-preset-group" role="group" aria-label="Royal Chamber Lighting Preset">
                    {LIGHTING_PRESET_OPTIONS.map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`story-preset-btn ${lightingPreset === preset.id ? 'active' : ''}`}
                        aria-pressed={lightingPreset === preset.id}
                        onClick={() => onLightingPresetChange(preset.id)}
                      >
                        <span
                          className="story-preset-swatch"
                          style={{ backgroundColor: preset.swatch }}
                          aria-hidden="true"
                        />
                        <span>{preset.label}</span>
                      </button>
                    ))}
                  </div>
                </div>

                <label className="story-atmo-block story-slider-block">
                  <span className="story-slider-head">
                    <span className="story-atmo-label">Torch Fire &amp; Particle Glow</span>
                    <span className="story-slider-value">{torchPct}%</span>
                  </span>
                  <input
                    type="range"
                    className="story-torch-slider"
                    min={25}
                    max={200}
                    step={5}
                    value={torchPct}
                    aria-label="Torch Fire Intensity and Particle Glow"
                    onChange={(e) => onTorchIntensityChange(Number(e.target.value) / 100)}
                  />
                </label>
              </div>
            )}

            <div className="story-pause-actions">
              <button
                type="button"
                className="story-pause-btn story-pause-btn-gold"
                onClick={onTogglePause}
              >
                Resume Chronicle
              </button>
              <button type="button" className="story-pause-btn" onClick={onRestart}>
                {isCeasefire ? 'Replay Ceasefire' : 'Replay from Scene I'}
              </button>
              {(allowSkip || isCeasefire) && (
                <button type="button" className="story-pause-btn" onClick={onSkip}>
                  {skipLabel}
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Widescreen bottom letterbox bar + Collapsible Live Atmosphere Dock */}
      <div
        className="story-bar story-bar-bottom"
        style={{
          transform: `translate3d(0, ${barRetract * 115}%, 0)`,
          opacity: 1 - barRetract,
        }}
      >
        {atmosphereOpen && !isCeasefire && !storyState.paused && barRetract < 0.2 && (
          <div
            className="story-atmosphere-dock"
            role="region"
            aria-label="Story Chamber Lighting and Torch Controls"
          >
            <div className="story-dock-section">
              <span className="story-atmo-label">Chamber Lighting</span>
              <div className="story-preset-group" role="group" aria-label="Chamber Lighting Preset">
                {LIGHTING_PRESET_OPTIONS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    id={`btn-story-lighting-${preset.id}`}
                    className={`story-preset-btn ${lightingPreset === preset.id ? 'active' : ''}`}
                    aria-pressed={lightingPreset === preset.id}
                    onClick={() => onLightingPresetChange(preset.id)}
                  >
                    <span
                      className="story-preset-swatch"
                      style={{ backgroundColor: preset.swatch }}
                      aria-hidden="true"
                    />
                    <span>{preset.label}</span>
                  </button>
                ))}
              </div>
            </div>

            <div className="story-dock-divider" aria-hidden="true" />

            <label className="story-dock-section story-dock-slider-section">
              <span className="story-atmo-label">Torch Fire &amp; Glow</span>
              <input
                type="range"
                id="story-torch-intensity-slider"
                className="story-torch-slider"
                min={25}
                max={200}
                step={5}
                value={torchPct}
                aria-label="Torch Fire Intensity and Particle Glow"
                onChange={(e) => onTorchIntensityChange(Number(e.target.value) / 100)}
              />
              <span className="story-slider-value">{torchPct}%</span>
            </label>
          </div>
        )}

        {/* Interactive chapter progress scrubber */}
        <div
          className="story-progress-track story-progress-interactive"
          role="slider"
          aria-label="Story Timeline Scrubber"
          aria-valuemin={0}
          aria-valuemax={100}
          aria-valuenow={Math.round(progressPct)}
          tabIndex={0}
          onClick={handleTimelineSeek}
        >
          <div className="story-progress-fill" style={{ width: `${progressPct}%` }} />
          <div className="story-progress-playhead" style={{ left: `${progressPct}%` }} />
          {chapterMarkers.slice(1).map((mark, idx) => (
            <span
              key={idx}
              className="story-progress-tick"
              style={{ left: `${mark * 100}%` }}
            />
          ))}
        </div>

        <div className="story-controls-row">
          <div className="story-nav-group">
            <div className="story-status-hint">
              <button
                type="button"
                className="story-nav-step"
                disabled={safeIndex <= 1}
                onClick={() => handleJumpChapter(safeIndex - 2)}
                aria-label="Previous Scene"
                title="Previous Scene [←]"
              >
                ‹
              </button>
              <span className="story-status-numeral">{romanChapter}</span>
              <span className="story-status-sep">/</span>
              <span>{totalRoman}</span>
              <button
                type="button"
                className="story-nav-step"
                disabled={safeIndex >= totalScenes}
                onClick={() => handleJumpChapter(safeIndex)}
                aria-label="Next Scene"
                title="Next Scene [→]"
              >
                ›
              </button>
            </div>

            {!isCeasefire && (
              <div className="story-chapter-rail" role="navigation" aria-label="Story Chapters">
                {OPENING_SCENES.map((scene, idx) => (
                  <button
                    key={scene.id}
                    type="button"
                    className={`story-chapter-pip ${
                      safeIndex === scene.index ? 'active' : safeIndex > scene.index ? 'visited' : ''
                    }`}
                    onClick={() => handleJumpChapter(idx)}
                    title={`Scene ${scene.chapterNumeral}: ${scene.title}`}
                    aria-label={`Jump to Scene ${scene.chapterNumeral}: ${scene.title}`}
                  >
                    {scene.chapterNumeral}
                  </button>
                ))}
              </div>
            )}
          </div>

          <div className="story-control-buttons">
            {!isCeasefire && (
              <button
                type="button"
                id="btn-story-atmosphere"
                className={`story-ctrl-btn ${atmosphereOpen ? 'story-ctrl-btn-active' : ''}`}
                aria-expanded={atmosphereOpen}
                onClick={() => setAtmosphereOpen((prev) => !prev)}
              >
                Lighting &amp; Fire
              </button>
            )}
            <button type="button" className="story-ctrl-btn" onClick={onTogglePause}>
              {storyState.paused ? 'Resume' : 'Pause'}
            </button>
            <button type="button" className="story-ctrl-btn" onClick={onRestart}>
              {isCeasefire ? 'Replay' : 'Replay Story'}
            </button>
            {(allowSkip || isCeasefire) && (
              <button
                type="button"
                className="story-ctrl-btn story-ctrl-btn-primary"
                onClick={onSkip}
              >
                {skipLabel}
              </button>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
