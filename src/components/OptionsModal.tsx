import { useMemo, useState } from 'react';
import { SANCTUM_REALMS } from '../remixModules';
import { DEFAULT_GLOBAL_SETTINGS } from '../state/appStore';
import type {
  BoardMaterialOption,
  EngineHudState,
  GlobalSettings,
  MatchConfig,
  OptionsSectionId,
  PieceMaterialOption,
  TrimFinishOption
} from '../types/gameFlow';

const PIECE_GLYPHS: Record<string, { w: string; b: string; weight: number }> = {
  pawn: { w: '♙', b: '♟', weight: 1 },
  knight: { w: '♘', b: '♞', weight: 3 },
  bishop: { w: '♗', b: '♝', weight: 3 },
  rook: { w: '♖', b: '♜', weight: 5 },
  queen: { w: '♕', b: '♛', weight: 9 }
};

export interface OptionsModalProps {
  mode: 'gameplay' | 'menu';
  initialSection?: OptionsSectionId;
  settings: GlobalSettings;
  matchConfig: MatchConfig;
  hudState?: EngineHudState;
  elapsedSeconds?: number;
  activeCamPreset?: 'player' | 'top' | 'side' | 'wide';
  onUpdateSettings: (patch: Partial<GlobalSettings>) => void;
  onUpdateMatchConfig: (patch: Partial<MatchConfig>) => void;
  onPreviewAppearance?: (partial: Partial<MatchConfig>) => void;
  onResetDefaults: () => void;
  onClose: () => void;
  onWatchStory: () => void;
  // Gameplay-only live callbacks
  onCamPreset?: (preset: 'player' | 'top' | 'side' | 'wide') => void;
  onUndoMove?: () => void;
  onHintMove?: () => void;
  onSwitchSide?: () => void;
  onTriggerAiMove?: () => void;
  onToggleSlowMo?: () => void;
  onToggleHudVisibility?: () => void;
  onRestartMatch?: () => void;
  onReturnToMenu?: () => void;
}

const SECTIONS: { id: OptionsSectionId; label: string; subtitle: string }[] = [
  {
    id: 'match',
    label: 'Match',
    subtitle: 'Active match status, clock, move chronicle, captured pieces & match actions'
  },
  {
    id: 'players',
    label: 'Players',
    subtitle: 'White & Black identities, difficulty, side switching & AI command'
  },
  {
    id: 'gameplay',
    label: 'Gameplay',
    subtitle: 'Legal move indicators, move highlights, tactical hints, undo & board coordinates'
  },
  {
    id: 'camera',
    label: 'Camera',
    subtitle: 'Great Hall camera presets, movement sensitivity, orbit inversion & capture lens'
  },
  {
    id: 'audio',
    label: 'Audio',
    subtitle: 'Master mix, Story Mode score, Gameplay music, environment & combat Foley'
  },
  {
    id: 'visuals',
    label: 'Visuals',
    subtitle: 'Quality presets, shadows, particles, lighting, reflections, exposure & board craft'
  },
  {
    id: 'accessibility',
    label: 'Accessibility',
    subtitle: 'Text scale, high-contrast highlights, reduced motion & camera shake reduction'
  },
  {
    id: 'controls',
    label: 'Controls',
    subtitle: 'Mouse, keyboard, touch controls, camera shortcuts & HUD visibility'
  }
];

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export function OptionsModal({
  mode,
  initialSection,
  settings,
  matchConfig,
  hudState,
  elapsedSeconds = 0,
  activeCamPreset = 'player',
  onUpdateSettings,
  onUpdateMatchConfig,
  onPreviewAppearance,
  onResetDefaults,
  onClose,
  onWatchStory,
  onCamPreset,
  onUndoMove,
  onHintMove,
  onSwitchSide,
  onTriggerAiMove,
  onToggleSlowMo,
  onToggleHudVisibility,
  onRestartMatch,
  onReturnToMenu
}: OptionsModalProps) {
  const [activeSection, setActiveSection] = useState<OptionsSectionId>(
    initialSection ?? (mode === 'gameplay' ? 'match' : 'gameplay')
  );
  const [confirmAction, setConfirmAction] = useState<'restart' | 'menu' | null>(null);
  const [sanCopied, setSanCopied] = useState(false);

  const currentSection = SECTIONS.find((s) => s.id === activeSection) ?? SECTIONS[0];
  const hasCustomSettings = JSON.stringify(settings) !== JSON.stringify(DEFAULT_GLOBAL_SETTINGS);

  const activeRealm = SANCTUM_REALMS[hudState?.realmId ?? matchConfig.realmId] ?? SANCTUM_REALMS.obsidian;
  const whiteLabel = (matchConfig.whitePlayerName || '').trim() || 'White Warden';
  const blackLabel =
    matchConfig.gameMode === 'single'
      ? (matchConfig.blackPlayerName || '').trim() ||
        (matchConfig.aiDifficulty === 'grandmaster'
          ? 'Master AI'
          : matchConfig.aiDifficulty === 'novice'
            ? 'Novice AI'
            : 'Tactician AI')
      : (matchConfig.blackPlayerName || '').trim() || 'Obsidian Challenger';

  const sanHistory = hudState?.sanHistory ?? [];
  const movePairs = useMemo(() => {
    const pairs: { num: number; white: string; black?: string }[] = [];
    for (let i = 0; i < sanHistory.length; i += 2) {
      pairs.push({
        num: Math.floor(i / 2) + 1,
        white: sanHistory[i],
        black: sanHistory[i + 1]
      });
    }
    return pairs;
  }, [sanHistory]);

  const capturedWhite = hudState?.capturedWhitePieces ?? [];
  const capturedBlack = hudState?.capturedBlackPieces ?? [];
  const whiteScore = capturedBlack.reduce((sum, t) => sum + (PIECE_GLYPHS[t]?.weight || 0), 0);
  const blackScore = capturedWhite.reduce((sum, t) => sum + (PIECE_GLYPHS[t]?.weight || 0), 0);
  const matDelta = whiteScore - blackScore;

  const hasTimerLimit = typeof matchConfig.matchDurationMinutes === 'number' && matchConfig.matchDurationMinutes > 0;
  const remainingSec = hasTimerLimit
    ? Math.max(0, matchConfig.matchDurationMinutes * 60 - elapsedSeconds)
    : 0;

  const difficultyLabel =
    matchConfig.gameMode === 'local'
      ? 'Local Pass & Play'
      : matchConfig.aiDifficulty === 'grandmaster'
        ? 'Master AI'
        : matchConfig.aiDifficulty === 'novice'
          ? 'Novice AI'
          : 'Tactician AI';

  const matchStatusLabel = !hudState
    ? 'Ready'
    : hudState.gameOver
      ? hudState.gameResult?.reason === 'timed_ceasefire'
        ? 'Ceasefire Accord'
        : hudState.gameResult?.reason === 'stalemate'
          ? 'Stalemate · Draw'
          : `Checkmate · ${hudState.gameResult?.winnerColor === 'w' ? whiteLabel : blackLabel}`
      : hudState.inCheck
        ? `${hudState.currentTurn === 'w' ? whiteLabel : blackLabel} in Check`
        : `${hudState.currentTurn === 'w' ? whiteLabel : blackLabel} to Move`;

  const handleCopyNotation = () => {
    if (sanHistory.length === 0) return;
    const text = sanHistory
      .reduce<string[]>((acc, san, idx) => {
        if (idx % 2 === 0) acc.push(`${Math.floor(idx / 2) + 1}. ${san}`);
        else acc[acc.length - 1] += ` ${san}`;
        return acc;
      }, [])
      .join(' ');
    navigator.clipboard?.writeText?.(text).catch(() => {});
    setSanCopied(true);
    window.setTimeout(() => setSanCopied(false), 1600);
  };

  return (
    <div
      className="wc-screen-overlay wc-screen-center wc-options-backdrop"
      role="dialog"
      aria-modal="true"
      aria-label="Options"
    >
      <div className="wc-editorial-panel wc-options-panel">
        <header className="wc-panel-header wc-options-header">
          <div>
            <p className="wc-eyebrow">{mode === 'gameplay' ? 'Fallen Kingdom Command' : 'Fortress Configuration'}</p>
            <h2 className="wc-panel-title">Options</h2>
          </div>
          <button
            type="button"
            className="wc-btn-primary wc-options-close-btn"
            id="btn-options-close"
            onClick={onClose}
          >
            {mode === 'gameplay' ? 'Resume Match' : 'Close'}
          </button>
        </header>

        <div className="wc-options-layout">
          <nav className="wc-options-sidebar" role="tablist" aria-label="Options Sections">
            {SECTIONS.map((sec) => (
              <button
                key={sec.id}
                type="button"
                role="tab"
                aria-selected={activeSection === sec.id}
                className={`wc-options-tab ${activeSection === sec.id ? 'active' : ''}`}
                onClick={() => {
                  setConfirmAction(null);
                  setActiveSection(sec.id);
                }}
              >
                <span className="wc-options-tab-label">{sec.label}</span>
              </button>
            ))}
          </nav>

          <section className="wc-options-content" role="tabpanel" aria-label={currentSection.label}>
            <div className="wc-options-section-head">
              <h3 className="wc-options-section-title">{currentSection.label}</h3>
              <p className="wc-options-section-sub">{currentSection.subtitle}</p>
            </div>

            {/* 1. MATCH SECTION */}
            {activeSection === 'match' && (
              <div className="wc-stage-stack">
                {confirmAction ? (
                  <div className="wc-confirm-box" role="alertdialog" aria-label="Confirm Action">
                    <h4 className="wc-confirm-title">
                      {confirmAction === 'restart' ? 'Restart Current Match?' : 'Return to Main Menu?'}
                    </h4>
                    <p className="wc-confirm-desc">
                      {confirmAction === 'restart'
                        ? 'All chess pieces will return to their starting ranks and current board progress will be reset.'
                        : 'Your ongoing match state is automatically saved so you can resume via Continue Game.'}
                    </p>
                    <div className="wc-confirm-actions">
                      <button
                        type="button"
                        className="wc-btn-secondary"
                        onClick={() => setConfirmAction(null)}
                      >
                        Cancel
                      </button>
                      <button
                        type="button"
                        className={confirmAction === 'restart' ? 'wc-btn-danger' : 'wc-btn-primary'}
                        onClick={() => {
                          const act = confirmAction;
                          setConfirmAction(null);
                          if (act === 'restart') onRestartMatch?.();
                          else onReturnToMenu?.();
                        }}
                      >
                        {confirmAction === 'restart' ? 'Confirm Restart' : 'Confirm Return'}
                      </button>
                    </div>
                  </div>
                ) : (
                  <>
                    <div className="wc-options-summary-grid">
                      <div className="wc-summary-cell">
                        <span className="wc-summary-k">Game Mode</span>
                        <span className="wc-summary-v">{difficultyLabel}</span>
                      </div>
                      <div className="wc-summary-cell">
                        <span className="wc-summary-k">Realm</span>
                        <span className="wc-summary-v">{activeRealm.name}</span>
                      </div>
                      <div className="wc-summary-cell">
                        <span className="wc-summary-k">Match Clock</span>
                        <span className="wc-summary-v">
                          {mode === 'gameplay'
                            ? hasTimerLimit
                              ? `${formatClock(remainingSec)} left`
                              : formatClock(elapsedSeconds)
                            : matchConfig.matchDurationMinutes > 0
                              ? `${matchConfig.matchDurationMinutes} min`
                              : 'Unlimited'}
                        </span>
                      </div>
                      <div className="wc-summary-cell">
                        <span className="wc-summary-k">Status</span>
                        <span className="wc-summary-v">{matchStatusLabel}</span>
                      </div>
                    </div>

                    {mode === 'gameplay' ? (
                      <>
                        <div className="wc-options-card">
                          <div className="wc-options-card-head">
                            <span className="wc-group-label">Captured Pieces &amp; Material Balance</span>
                            <span className="wc-range-val">
                              {matDelta > 0
                                ? `${whiteLabel} +${matDelta}`
                                : matDelta < 0
                                  ? `${blackLabel} +${Math.abs(matDelta)}`
                                  : 'Balanced'}
                            </span>
                          </div>
                          {capturedBlack.length === 0 && capturedWhite.length === 0 ? (
                            <p className="wc-toggle-desc">No pieces captured yet. All 32 warriors remain on the Obsidian Altar.</p>
                          ) : (
                            <div className="wc-captured-summary-rows">
                              <div className="wc-captured-summary-row">
                                <span className="wc-captured-side">{whiteLabel} captured:</span>
                                <span className="wc-captured-glyphs">
                                  {capturedBlack.length > 0
                                    ? capturedBlack.map((t, i) => (
                                        <span key={`cb-${i}`}>{PIECE_GLYPHS[t]?.b || '♟'}</span>
                                      ))
                                    : '—'}
                                </span>
                              </div>
                              <div className="wc-captured-summary-row">
                                <span className="wc-captured-side">{blackLabel} captured:</span>
                                <span className="wc-captured-glyphs">
                                  {capturedWhite.length > 0
                                    ? capturedWhite.map((t, i) => (
                                        <span key={`cw-${i}`}>{PIECE_GLYPHS[t]?.w || '♙'}</span>
                                      ))
                                    : '—'}
                                </span>
                              </div>
                            </div>
                          )}
                        </div>

                        <div className="wc-options-card">
                          <div className="wc-options-card-head">
                            <span className="wc-group-label">Move History ({sanHistory.length} plies)</span>
                            {sanHistory.length > 0 && (
                              <button type="button" className="wc-text-link" onClick={handleCopyNotation}>
                                {sanCopied ? 'Copied' : 'Copy SAN'}
                              </button>
                            )}
                          </div>
                          {movePairs.length === 0 ? (
                            <p className="wc-toggle-desc">Awaiting opening maneuver on the Obsidian Altar.</p>
                          ) : (
                            <ol className="wc-move-list wc-move-list-inline">
                              {movePairs.map((pair, idx) => {
                                const isLast = idx === movePairs.length - 1;
                                return (
                                  <li key={pair.num} className={`wc-move-row ${isLast ? 'latest' : ''}`}>
                                    <span className="wc-move-num">{pair.num}.</span>
                                    <span className={`wc-move-san ${isLast && !pair.black ? 'active-ply' : ''}`}>
                                      {pair.white}
                                    </span>
                                    <span className={`wc-move-san ${isLast && pair.black ? 'active-ply' : ''}`}>
                                      {pair.black || '—'}
                                    </span>
                                  </li>
                                );
                              })}
                            </ol>
                          )}
                        </div>

                        <div className="wc-options-action-row">
                          <button
                            type="button"
                            className="wc-btn-secondary"
                            id="btn-reset"
                            onClick={() => setConfirmAction('restart')}
                          >
                            Restart Match
                          </button>
                          <button
                            type="button"
                            className="wc-btn-danger"
                            id="btn-return-menu"
                            onClick={() => setConfirmAction('menu')}
                          >
                            Return to Main Menu
                          </button>
                        </div>
                      </>
                    ) : (
                      <div className="wc-options-card">
                        <span className="wc-group-label">Chronicle &amp; Match Actions</span>
                        <p className="wc-toggle-desc" style={{ marginTop: 6 }}>
                          Active match telemetry, captured material, and live move history appear here when a match is underway in the Great Hall.
                        </p>
                        <div className="wc-options-action-row" style={{ marginTop: 12 }}>
                          <button type="button" className="wc-btn-primary" onClick={onWatchStory}>
                            Watch Opening Story
                          </button>
                        </div>
                      </div>
                    )}
                  </>
                )}
              </div>
            )}

            {/* 2. PLAYERS SECTION */}
            {activeSection === 'players' && (
              <div className="wc-stage-stack">
                <div className="wc-options-summary-grid">
                  <div className={`wc-summary-cell ${hudState?.currentTurn === 'w' ? 'active-turn' : ''}`}>
                    <span className="wc-summary-k">White Forces</span>
                    <span className="wc-summary-v">♔ {whiteLabel}</span>
                  </div>
                  <div className={`wc-summary-cell ${hudState?.currentTurn === 'b' ? 'active-turn' : ''}`}>
                    <span className="wc-summary-k">Black Forces</span>
                    <span className="wc-summary-v">♚ {blackLabel}</span>
                  </div>
                </div>

                <div className="wc-options-card">
                  <span className="wc-group-label">Mode &amp; Opponent Command</span>
                  <p className="wc-toggle-desc" style={{ marginTop: 4 }}>
                    {matchConfig.gameMode === 'local'
                      ? 'Local Multiplayer (Pass & Play): Both White and Black are controlled manually on this device.'
                      : `Single Player vs ${difficultyLabel}: You currently command ${
                          (hudState?.playerColor ?? matchConfig.playerSide) === 'b' ? 'Black' : 'White'
                        }.`}
                  </p>
                  {mode === 'gameplay' && (
                    <div className="wc-options-action-row" style={{ marginTop: 12 }}>
                      <button
                        type="button"
                        className="wc-btn-secondary"
                        id="btn-side-toggle"
                        disabled={matchConfig.gameMode === 'local'}
                        onClick={onSwitchSide}
                      >
                        {(hudState?.playerColor ?? 'w') === 'w' ? 'Switch to Black' : 'Switch to White'}
                      </button>
                      <button
                        type="button"
                        className="wc-btn-secondary"
                        id="btn-ai-move"
                        disabled={Boolean(hudState?.gameOver || hudState?.isAnimatingMove)}
                        onClick={onTriggerAiMove}
                      >
                        Trigger Engine Move
                      </button>
                    </div>
                  )}
                </div>

                <div className="wc-field-group">
                  <span className="wc-group-label">Chronicle Language Style</span>
                  <div className="wc-segment-row">
                    {(
                      [
                        { id: 'en', label: 'English' },
                        { id: 'en_archaic', label: 'Royal Chronicle' }
                      ] as const
                    ).map((lang) => (
                      <button
                        key={lang.id}
                        type="button"
                        className={`wc-segment-btn ${settings.language === lang.id ? 'selected' : ''}`}
                        aria-pressed={settings.language === lang.id}
                        onClick={() => onUpdateSettings({ language: lang.id })}
                      >
                        {lang.label}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            )}

            {/* 3. GAMEPLAY SECTION */}
            {activeSection === 'gameplay' && (
              <div className="wc-stage-stack">
                {mode === 'gameplay' && (
                  <div className="wc-options-action-row">
                    <button
                      type="button"
                      className="wc-btn-secondary"
                      id="btn-undo"
                      disabled={!matchConfig.allowUndo || !hudState || hudState.moveCount === 0 || hudState.isAnimatingMove}
                      onClick={onUndoMove}
                    >
                      Undo Last Move
                    </button>
                    <button
                      type="button"
                      className="wc-btn-secondary"
                      id="btn-hint"
                      disabled={!matchConfig.allowHints || !settings.enableMoveHints || Boolean(hudState?.gameOver || hudState?.isAnimatingMove)}
                      onClick={onHintMove}
                    >
                      Show Tactical Hint
                    </button>
                  </div>
                )}

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Legal Move Indicators</span>
                    <span className="wc-toggle-desc">
                      Illuminate valid destination tiles and capture rings when a chess piece is selected.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showLegalIndicators}
                    onChange={(e) => {
                      onUpdateSettings({ showLegalIndicators: e.target.checked });
                      onUpdateMatchConfig({ showLegalHighlights: e.target.checked });
                    }}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Last-Move Highlighting</span>
                    <span className="wc-toggle-desc">
                      Keep origin, destination, and tactical path illuminated after each move.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.highlightLastMove}
                    onChange={(e) => onUpdateSettings({ highlightLastMove: e.target.checked })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Check Notifications</span>
                    <span className="wc-toggle-desc">
                      Project a restrained crimson alert beneath a threatened King when in check.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.highlightCheck}
                    onChange={(e) => onUpdateSettings({ highlightCheck: e.target.checked })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Tactical Hints</span>
                    <span className="wc-toggle-desc">
                      Allow suggested move guidance inside the Options panel during matches.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.enableMoveHints}
                    onChange={(e) => {
                      onUpdateSettings({ enableMoveHints: e.target.checked });
                      onUpdateMatchConfig({ allowHints: e.target.checked });
                    }}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Allow Undo Moves</span>
                    <span className="wc-toggle-desc">
                      Permit stepping back previous turns during active play.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={matchConfig.allowUndo}
                    onChange={(e) => onUpdateMatchConfig({ allowUndo: e.target.checked })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Latin Board Coordinates (A–H / 1–8)</span>
                    <span className="wc-toggle-desc">
                      Display engraved file and rank coordinates along the Obsidian Altar perimeter.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showBoardCoordinates}
                    onChange={(e) => {
                      onUpdateSettings({ showBoardCoordinates: e.target.checked });
                      onPreviewAppearance?.({ showLatinCoordinates: e.target.checked });
                    }}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Play Opening Story on Startup</span>
                    <span className="wc-toggle-desc">
                      Automatically launch The Chronicles of Two Kingdoms after the splash screen.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.enableStoryIntro}
                    onChange={(e) => onUpdateSettings({ enableStoryIntro: e.target.checked })}
                  />
                </label>
              </div>
            )}

            {/* 4. CAMERA SECTION */}
            {activeSection === 'camera' && (
              <div className="wc-stage-stack">
                {mode === 'gameplay' && onCamPreset && (
                  <div className="wc-field-group">
                    <span className="wc-group-label">Camera Presets</span>
                    <div className="wc-segment-row">
                      {(
                        [
                          { id: 'player', label: 'Player View' },
                          { id: 'top', label: 'Overhead' },
                          { id: 'side', label: 'Side Angle' },
                          { id: 'wide', label: 'Great Hall' }
                        ] as const
                      ).map((cam) => (
                        <button
                          key={cam.id}
                          type="button"
                          className={`wc-segment-btn ${activeCamPreset === cam.id ? 'selected' : ''}`}
                          onClick={() => onCamPreset(cam.id)}
                        >
                          {cam.label}
                        </button>
                      ))}
                    </div>
                  </div>
                )}

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Camera Flight Speed (WASD / R-F)</span>
                    <span className="wc-range-val">{settings.cameraMoveSpeed}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={60}
                    step={1}
                    value={settings.cameraMoveSpeed}
                    onChange={(e) => onUpdateSettings({ cameraMoveSpeed: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Rotation Sensitivity (Arrows)</span>
                    <span className="wc-range-val">{settings.cameraRotateSpeed}%</span>
                  </div>
                  <input
                    type="range"
                    min={5}
                    max={60}
                    step={1}
                    value={settings.cameraRotateSpeed}
                    onChange={(e) => onUpdateSettings({ cameraRotateSpeed: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Scroll Zoom Sensitivity</span>
                    <span className="wc-range-val">{settings.cameraZoomSpeed}%</span>
                  </div>
                  <input
                    type="range"
                    min={50}
                    max={200}
                    step={5}
                    value={settings.cameraZoomSpeed}
                    onChange={(e) => onUpdateSettings({ cameraZoomSpeed: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Invert Orbit Drag Direction</span>
                    <span className="wc-toggle-desc">
                      Reverse horizontal and vertical mouse drag direction when orbiting the Great Hall.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.invertOrbitControls}
                    onChange={(e) => onUpdateSettings({ invertOrbitControls: e.target.checked })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Auto-Orient Camera to Side</span>
                    <span className="wc-toggle-desc">
                      Frame the chessboard from your assigned color when starting or switching sides.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.autoOrientCamera}
                    onChange={(e) => onUpdateSettings({ autoOrientCamera: e.target.checked })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Slow-Motion Capture Lens</span>
                    <span className="wc-toggle-desc">
                      Enable cinematic slow-motion stone impact framing on captures [C].
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={mode === 'gameplay' ? Boolean(hudState?.slowMoCaptureCam) : settings.defaultSlowMoCam}
                    onChange={(e) => {
                      onUpdateSettings({ defaultSlowMoCam: e.target.checked });
                      onUpdateMatchConfig({ slowMoCaptureCam: e.target.checked });
                      if (mode === 'gameplay') onToggleSlowMo?.();
                    }}
                  />
                </label>
              </div>
            )}

            {/* 5. AUDIO SECTION */}
            {activeSection === 'audio' && (
              <div className="wc-stage-stack">
                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Mute All Audio</span>
                    <span className="wc-toggle-desc">
                      Silence all orchestral scores, Great Hall ambience, and stone combat sound effects.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.muted}
                    onChange={(e) => onUpdateSettings({ muted: e.target.checked })}
                  />
                </label>

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Master Volume</span>
                    <span className="wc-range-val">{settings.masterVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.masterVolume}
                    onChange={(e) => onUpdateSettings({ masterVolume: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Story Mode Music Volume</span>
                    <span className="wc-range-val">{settings.storyMusicVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.storyMusicVolume}
                    onChange={(e) => onUpdateSettings({ storyMusicVolume: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Gameplay Music Volume</span>
                    <span className="wc-range-val">{settings.musicVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.musicVolume}
                    onChange={(e) => onUpdateSettings({ musicVolume: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Environmental Ambience Volume</span>
                    <span className="wc-range-val">{settings.ambienceVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.ambienceVolume}
                    onChange={(e) => onUpdateSettings({ ambienceVolume: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Chess &amp; Combat SFX Volume</span>
                    <span className="wc-range-val">{settings.sfxVolume}%</span>
                  </div>
                  <input
                    type="range"
                    min={0}
                    max={100}
                    value={settings.sfxVolume}
                    onChange={(e) => onUpdateSettings({ sfxVolume: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Cinematic Story Orchestral Cues</span>
                    <span className="wc-toggle-desc">
                      Enable war horns, percussion swells, and scene Foley during story cinematics.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.cinematicAudioEnabled}
                    onChange={(e) => onUpdateSettings({ cinematicAudioEnabled: e.target.checked })}
                  />
                </label>
              </div>
            )}

            {/* 6. VISUALS SECTION */}
            {activeSection === 'visuals' && (
              <div className="wc-stage-stack">
                <div className="wc-field-group">
                  <span className="wc-group-label">Quality Preset</span>
                  <div className="wc-segment-row">
                    {(
                      [
                        { id: 'performance', label: 'Performance' },
                        { id: 'balanced', label: 'Balanced' },
                        { id: 'ultra', label: 'Ultra' }
                      ] as const
                    ).map((preset) => (
                      <button
                        key={preset.id}
                        type="button"
                        className={`wc-segment-btn ${settings.qualityPreset === preset.id ? 'selected' : ''}`}
                        aria-pressed={settings.qualityPreset === preset.id}
                        onClick={() => onUpdateSettings({ qualityPreset: preset.id })}
                      >
                        {preset.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="wc-field-group">
                  <span className="wc-group-label">Shadow Quality</span>
                  <div className="wc-segment-row">
                    {(
                      [
                        { id: 'off', label: 'Off' },
                        { id: 'standard', label: 'Standard' },
                        { id: 'high', label: 'High' }
                      ] as const
                    ).map((sq) => (
                      <button
                        key={sq.id}
                        type="button"
                        className={`wc-segment-btn ${settings.shadowQuality === sq.id ? 'selected' : ''}`}
                        aria-pressed={settings.shadowQuality === sq.id}
                        onClick={() =>
                          onUpdateSettings({
                            shadowQuality: sq.id,
                            shadowsEnabled: sq.id !== 'off'
                          })
                        }
                      >
                        {sq.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="wc-field-group">
                  <span className="wc-group-label">Particle &amp; Lighting Quality</span>
                  <div className="wc-segment-row">
                    {(
                      [
                        { id: 'subtle', label: 'Subtle FX' },
                        { id: 'standard', label: 'Standard FX' },
                        { id: 'dramatic', label: 'Dramatic FX' }
                      ] as const
                    ).map((pq) => (
                      <button
                        key={pq.id}
                        type="button"
                        className={`wc-segment-btn ${settings.particleQuality === pq.id ? 'selected' : ''}`}
                        aria-pressed={settings.particleQuality === pq.id}
                        onClick={() => onUpdateSettings({ particleQuality: pq.id })}
                      >
                        {pq.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="wc-field-group">
                  <span className="wc-group-label">Lighting Atmosphere</span>
                  <div className="wc-segment-row">
                    {(
                      [
                        { id: 'standard', label: 'Standard' },
                        { id: 'enhanced', label: 'Enhanced' },
                        { id: 'cinematic', label: 'Cinematic' }
                      ] as const
                    ).map((lq) => (
                      <button
                        key={lq.id}
                        type="button"
                        className={`wc-segment-btn ${settings.lightingQuality === lq.id ? 'selected' : ''}`}
                        aria-pressed={settings.lightingQuality === lq.id}
                        onClick={() => onUpdateSettings({ lightingQuality: lq.id })}
                      >
                        {lq.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="wc-field-group">
                  <span className="wc-group-label">Board &amp; Piece Craft</span>
                  <div className="wc-segment-row">
                    {(
                      [
                        { id: 'obsidian_alabaster', label: 'Obsidian & Alabaster' },
                        { id: 'charcoal_ivory', label: 'Charcoal & Ivory' },
                        { id: 'slate_silver', label: 'Slate & Silver' }
                      ] as { id: BoardMaterialOption; label: string }[]
                    ).map((bm) => (
                      <button
                        key={bm.id}
                        type="button"
                        className={`wc-segment-btn ${matchConfig.boardMaterial === bm.id ? 'selected' : ''}`}
                        onClick={() => {
                          onUpdateMatchConfig({ boardMaterial: bm.id });
                          onPreviewAppearance?.({ boardMaterial: bm.id });
                        }}
                      >
                        {bm.label}
                      </button>
                    ))}
                  </div>
                  <div className="wc-segment-row" style={{ marginTop: 8 }}>
                    {(
                      [
                        { id: 'marble_obsidian', label: 'Marble & Obsidian' },
                        { id: 'gilded_onyx', label: 'Tarnished Onyx' },
                        { id: 'sterling_basalt', label: 'Oxidized Basalt' }
                      ] as { id: PieceMaterialOption; label: string }[]
                    ).map((pm) => (
                      <button
                        key={pm.id}
                        type="button"
                        className={`wc-segment-btn ${matchConfig.pieceMaterial === pm.id ? 'selected' : ''}`}
                        onClick={() => {
                          onUpdateMatchConfig({ pieceMaterial: pm.id });
                          onPreviewAppearance?.({ pieceMaterial: pm.id });
                        }}
                      >
                        {pm.label}
                      </button>
                    ))}
                  </div>
                  <div className="wc-segment-row" style={{ marginTop: 8 }}>
                    {(
                      [
                        { id: 'gold', label: 'Antique Gold Trim' },
                        { id: 'silver', label: 'Oxidized Silver' },
                        { id: 'pewter', label: 'Weathered Pewter' }
                      ] as { id: TrimFinishOption; label: string }[]
                    ).map((tf) => (
                      <button
                        key={tf.id}
                        type="button"
                        className={`wc-segment-btn ${matchConfig.trimFinish === tf.id ? 'selected' : ''}`}
                        onClick={() => {
                          onUpdateMatchConfig({ trimFinish: tf.id });
                          onPreviewAppearance?.({ trimFinish: tf.id });
                        }}
                      >
                        {tf.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Reflections &amp; Environment Map</span>
                    <span className="wc-toggle-desc">
                      Reflect Great Hall illumination across obsidian, stone masonry, and tarnished bronze.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.reflectionsEnabled}
                    onChange={(e) => onUpdateSettings({ reflectionsEnabled: e.target.checked })}
                  />
                </label>

                <label className="wc-range-row">
                  <div className="wc-range-head">
                    <span className="wc-toggle-title">Exposure Balance</span>
                    <span className="wc-range-val">{settings.exposure.toFixed(2)}</span>
                  </div>
                  <input
                    type="range"
                    min={0.85}
                    max={1.45}
                    step={0.02}
                    value={settings.exposure}
                    onChange={(e) => onUpdateSettings({ exposure: Number(e.target.value) })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Reduced Visual Effects</span>
                    <span className="wc-toggle-desc">
                      Tone down drifting embers, ash motes, and capture particle bursts.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.reducedVisualEffects}
                    onChange={(e) => onUpdateSettings({ reducedVisualEffects: e.target.checked })}
                  />
                </label>
              </div>
            )}

            {/* 7. ACCESSIBILITY SECTION */}
            {activeSection === 'accessibility' && (
              <div className="wc-stage-stack">
                <div className="wc-field-group">
                  <span className="wc-group-label">Interface Text Scale</span>
                  <div className="wc-segment-row">
                    {(
                      [
                        { id: 'compact', label: 'Compact' },
                        { id: 'standard', label: 'Standard' },
                        { id: 'large', label: 'Large' }
                      ] as const
                    ).map((scale) => (
                      <button
                        key={scale.id}
                        type="button"
                        className={`wc-segment-btn ${settings.uiScale === scale.id ? 'selected' : ''}`}
                        aria-pressed={settings.uiScale === scale.id}
                        onClick={() => onUpdateSettings({ uiScale: scale.id })}
                      >
                        {scale.label}
                      </button>
                    ))}
                  </div>
                </div>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">High-Contrast Board Highlights</span>
                    <span className="wc-toggle-desc">
                      Increase tile selection and last-move highlight clarity across dark squares.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.highContrastHighlights}
                    onChange={(e) => onUpdateSettings({ highContrastHighlights: e.target.checked })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Reduced Motion Intensity</span>
                    <span className="wc-toggle-desc">
                      Disable menu orbital drift and rapid UI animations.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.reducedMotion}
                    onChange={(e) => onUpdateSettings({ reducedMotion: e.target.checked })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Reduce Camera Shake</span>
                    <span className="wc-toggle-desc">
                      Suppress capture impact vibration and handheld camera drift.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.reduceCameraShake}
                    onChange={(e) => onUpdateSettings({ reduceCameraShake: e.target.checked })}
                  />
                </label>

                <label className="wc-toggle-row">
                  <div>
                    <span className="wc-toggle-title">Show Bottom Camera Selector</span>
                    <span className="wc-toggle-desc">
                      Keep the compact camera preset bar accessible during gameplay.
                    </span>
                  </div>
                  <input
                    type="checkbox"
                    checked={settings.showControlsHint}
                    onChange={(e) => onUpdateSettings({ showControlsHint: e.target.checked })}
                  />
                </label>
              </div>
            )}

            {/* 8. CONTROLS SECTION */}
            {activeSection === 'controls' && (
              <div className="wc-stage-stack">
                <div className="wc-keybind-table">
                  <div className="wc-keybind-row">
                    <span className="wc-key-label">Select &amp; Move Piece</span>
                    <span className="wc-key-val">Click / Tap Piece &amp; Square</span>
                  </div>
                  <div className="wc-keybind-row">
                    <span className="wc-key-label">Mouse Camera Control</span>
                    <span className="wc-key-val">Left Drag Orbit · Right Drag Pan · Wheel Zoom</span>
                  </div>
                  <div className="wc-keybind-row">
                    <span className="wc-key-label">Touch Camera Control</span>
                    <span className="wc-key-val">One-Finger Drag Orbit · Pinch Zoom</span>
                  </div>
                  <div className="wc-keybind-row">
                    <span className="wc-key-label">Keyboard Camera Flight</span>
                    <span className="wc-key-val">W A S D · R / F · Arrow Keys</span>
                  </div>
                  <div className="wc-keybind-row">
                    <span className="wc-key-label">Slow-Motion Capture Lens</span>
                    <span className="wc-key-val">C Key</span>
                  </div>
                  <div className="wc-keybind-row">
                    <span className="wc-key-label">Hide / Restore HUD</span>
                    <span className="wc-key-val">H Key</span>
                  </div>
                  <div className="wc-keybind-row">
                    <span className="wc-key-label">Open / Close Options</span>
                    <span className="wc-key-val">Esc Key</span>
                  </div>
                </div>

                {mode === 'gameplay' && onToggleHudVisibility && (
                  <div className="wc-options-action-row">
                    <button
                      type="button"
                      className="wc-btn-secondary"
                      id="btn-hide-ui"
                      onClick={() => {
                        onToggleHudVisibility();
                        onClose();
                      }}
                    >
                      Hide Gameplay HUD [H]
                    </button>
                  </div>
                )}
              </div>
            )}
          </section>
        </div>

        <footer className="wc-panel-footer wc-options-footer">
          <button
            type="button"
            className="wc-btn-secondary"
            disabled={!hasCustomSettings}
            onClick={onResetDefaults}
          >
            Reset Defaults
          </button>
          <button type="button" className="wc-btn-primary" onClick={onClose}>
            Done
          </button>
        </footer>
      </div>
    </div>
  );
}
