import { useEffect } from 'react';
import { REALM_LIST, SANCTUM_REALMS } from '../remixModules';
import type {
  BoardMaterialOption,
  EnvironmentLightingOption,
  MatchConfig,
  MatchDurationMinutes,
  ParticleIntensityOption,
  PieceMaterialOption,
  PlayerSideOption,
  TrimFinishOption,
  WizardStage
} from '../types/gameFlow';
import { formatMatchDurationLabel } from '../story/storyTimeline';

interface NewGameWizardProps {
  stage: WizardStage;
  config: MatchConfig;
  onStageChange: (stage: WizardStage) => void;
  onUpdateConfig: (patch: Partial<MatchConfig>) => void;
  onPreviewAppearance: (partial: Partial<MatchConfig>) => void;
  onCancel: () => void;
  onStartMatch: () => void;
}

interface StageMeta {
  id: WizardStage;
  code: string;
  shortLabel: string;
  title: string;
  description: string;
  isLivePreview?: boolean;
}

const STAGES: StageMeta[] = [
  {
    id: 1,
    code: '01',
    shortLabel: 'Mode',
    title: 'Game Mode',
    description: 'Choose whether to face the sanctum tactical engine alone or share the altar in local two-player play.'
  },
  {
    id: 2,
    code: '02',
    shortLabel: 'Opponent',
    title: 'Opponent Configuration',
    description: 'Configure opponent strength, side allegiance, and player names for the match chronicle.'
  },
  {
    id: 3,
    code: '03',
    shortLabel: 'Rules',
    title: 'Chess Rules',
    description: 'Classical chess rules with optional tactical aids for hints, undo support, and legal path indicators.'
  },
  {
    id: 4,
    code: '04',
    shortLabel: 'Realm',
    title: 'Realm Selection',
    description: 'Select the atmospheric lighting and metallic color register of the Great Hall. Updates live in 3D.',
    isLivePreview: true
  },
  {
    id: 5,
    code: '05',
    shortLabel: 'Hall',
    title: 'Environment & Lighting',
    description: 'Set the architectural setting and hearth-to-window lighting mood across the vaulted hall.',
    isLivePreview: true
  },
  {
    id: 6,
    code: '06',
    shortLabel: 'Craft',
    title: 'Chess Appearance',
    description: 'Customize stone board surfaces, piece finishes, trim metalwork, altar layers, and Latin coordinates.',
    isLivePreview: true
  },
  {
    id: 7,
    code: '07',
    shortLabel: 'Combat',
    title: 'Combat & Effects',
    description: 'Configure piece-value capture spatter, polarity trails, slow-motion capture lens, and battle acoustics.'
  },
  {
    id: 8,
    code: '08',
    shortLabel: 'Review',
    title: 'Review & Start',
    description: 'Inspect every stage of your match configuration, jump back to edit any detail, or begin play.'
  }
];

const LIGHTING_OPTIONS: {
  id: EnvironmentLightingOption;
  title: string;
  subtitle: string;
  detail: string;
}[] = [
  {
    id: 'torchlit',
    title: 'Torchlit Evening',
    subtitle: 'Balanced Hearth & Chandeliers',
    detail: 'Signature Great Hall balance of golden chandelier rings, hearth embers, and cool silver clerestory light.'
  },
  {
    id: 'moonlit',
    title: 'Moonlit Vigil',
    subtitle: 'High Clerestory Silver',
    detail: 'Heightened leaded-window radiance with hushed hearth flames and deeper atmospheric fog across the nave.'
  },
  {
    id: 'hearth_blaze',
    title: 'High Hearth Blaze',
    subtitle: 'Monumental Warmth',
    detail: 'Roaring hearthfire and luminous gilded brass chandeliers casting rich contrast across sculpted stone.'
  }
];

const BOARD_MATERIALS: {
  id: BoardMaterialOption;
  title: string;
  subtitle: string;
  swatches: [string, string];
}[] = [
  {
    id: 'obsidian_alabaster',
    title: 'Obsidian & Alabaster',
    subtitle: 'Polished jet black & luminous white marble',
    swatches: ['#e6e7ea', '#16181c']
  },
  {
    id: 'charcoal_ivory',
    title: 'Charcoal & Warm Ivory',
    subtitle: 'Honed matte stone with heritage ivory squares',
    swatches: ['#dfd8c8', '#26282e']
  },
  {
    id: 'slate_silver',
    title: 'Slate & Brushed Silver',
    subtitle: 'Metallic honed slate paired with bright silver',
    swatches: ['#d4d9e0', '#202328']
  }
];

const PIECE_MATERIALS: {
  id: PieceMaterialOption;
  title: string;
  subtitle: string;
  swatches: [string, string];
}[] = [
  {
    id: 'marble_obsidian',
    title: 'Carrara Marble & Obsidian',
    subtitle: 'Classic high-contrast white & dark volcanic stone',
    swatches: ['#f4f5f7', '#16171a']
  },
  {
    id: 'gilded_onyx',
    title: 'Ivory Stone & Polished Onyx',
    subtitle: 'Warm cream stonework paired with mirror-sheen onyx',
    swatches: ['#f1ead8', '#111214']
  },
  {
    id: 'sterling_basalt',
    title: 'Sterling Silver & Basalt',
    subtitle: 'Burnished silver-white statues facing forged basalt',
    swatches: ['#dce1e8', '#26282c']
  }
];

const TRIM_FINISHES: { id: TrimFinishOption; title: string; swatch: string }[] = [
  { id: 'gold', title: 'Burnished Gold', swatch: '#d9b754' },
  { id: 'silver', title: 'Polished Silver', swatch: '#d0d6df' },
  { id: 'pewter', title: 'Antique Pewter', swatch: '#7b8088' }
];

const PARTICLE_INTENSITIES: { id: ParticleIntensityOption; title: string; desc: string }[] = [
  { id: 'subtle', title: 'Subtle', desc: 'Refined, restrained trails and stone shards' },
  { id: 'standard', title: 'Standard', desc: 'Balanced arcane wake and capture impacts' },
  { id: 'dramatic', title: 'Dramatic', desc: 'Dense dual-layer wakes and heavy shatter volleys' }
];

const MATCH_DURATIONS: { minutes: MatchDurationMinutes; label: string; desc: string }[] = [
  { minutes: 0, label: 'Unlimited', desc: 'Play without a ceasefire clock' },
  { minutes: 5, label: '5 min', desc: 'Swift 5-minute skirmish' },
  { minutes: 10, label: '10 min', desc: 'Standard royal campaign' },
  { minutes: 15, label: '15 min', desc: 'Deliberate tactical war' },
  { minutes: 30, label: '30 min', desc: 'Extended siege chronicle' }
];

function labelDifficulty(diff: MatchConfig['aiDifficulty']): string {
  if (diff === 'novice') return 'Novice AI';
  if (diff === 'grandmaster') return 'Master AI';
  return 'Tactician AI';
}

function labelSide(side: PlayerSideOption): string {
  if (side === 'w') return 'White (First Move)';
  if (side === 'b') return 'Black';
  return 'Random Assignment';
}

function labelLighting(lighting: EnvironmentLightingOption): string {
  return LIGHTING_OPTIONS.find((l) => l.id === lighting)?.title ?? 'Torchlit Evening';
}

function labelBoardMat(mat: BoardMaterialOption): string {
  return BOARD_MATERIALS.find((m) => m.id === mat)?.title ?? 'Obsidian & Alabaster';
}

function labelPieceMat(mat: PieceMaterialOption): string {
  return PIECE_MATERIALS.find((m) => m.id === mat)?.title ?? 'Carrara Marble & Obsidian';
}

function labelTrim(trim: TrimFinishOption): string {
  return TRIM_FINISHES.find((t) => t.id === trim)?.title ?? 'Burnished Gold';
}

export function NewGameWizard({
  stage,
  config,
  onStageChange,
  onUpdateConfig,
  onPreviewAppearance,
  onCancel,
  onStartMatch
}: NewGameWizardProps) {
  const currentMeta = STAGES[stage - 1];
  const isPreviewStage = Boolean(currentMeta.isLivePreview);

  // Sync live 3D Great Hall preview whenever visual settings change inside the wizard
  useEffect(() => {
    onPreviewAppearance({
      realmId: config.realmId,
      lightingAtmosphere: config.lightingAtmosphere,
      boardMaterial: config.boardMaterial,
      pieceMaterial: config.pieceMaterial,
      trimFinish: config.trimFinish,
      showObsidianAltar: config.showObsidianAltar,
      showOuterGoldenRunes: config.showOuterGoldenRunes,
      showLatinCoordinates: config.showLatinCoordinates
    });
  }, [
    config.realmId,
    config.lightingAtmosphere,
    config.boardMaterial,
    config.pieceMaterial,
    config.trimFinish,
    config.showObsidianAltar,
    config.showOuterGoldenRunes,
    config.showLatinCoordinates,
    onPreviewAppearance
  ]);

  const handleBack = () => {
    if (stage <= 1) {
      onCancel();
    } else {
      onStageChange((stage - 1) as WizardStage);
    }
  };

  const handleContinue = () => {
    if (stage < 8) {
      onStageChange((stage + 1) as WizardStage);
    } else {
      onStartMatch();
    }
  };

  const selectedRealm = SANCTUM_REALMS[config.realmId] ?? SANCTUM_REALMS.obsidian;

  return (
    <div
      className={`wc-wizard-shell ${isPreviewStage ? 'wc-wizard-shell-preview' : 'wc-wizard-shell-centered'}`}
      role="region"
      aria-label="New Game Configuration"
    >
      <div className={`wc-editorial-panel wc-wizard-panel ${isPreviewStage ? 'wc-wizard-panel-side' : ''}`}>
        {/* Top Stage Progress Rail */}
        <header className="wc-wizard-top">
          <div className="wc-wizard-kicker-row">
            <span className="wc-eyebrow">
              New Match · Stage {currentMeta.code} of 08
            </span>
            <button type="button" className="wc-text-link" onClick={onCancel}>
              Exit to Main Menu
            </button>
          </div>

          <nav className="wc-stage-rail" aria-label="Configuration Stages">
            {STAGES.map((st) => {
              const isCurrent = st.id === stage;
              const isCompleted = st.id < stage;
              return (
                <button
                  key={st.id}
                  type="button"
                  className={`wc-stage-step ${isCurrent ? 'current' : ''} ${isCompleted ? 'completed' : ''}`}
                  aria-current={isCurrent ? 'step' : undefined}
                  onClick={() => onStageChange(st.id)}
                >
                  <span className="wc-stage-num">{st.code}</span>
                  <span className="wc-stage-name">{st.shortLabel}</span>
                </button>
              );
            })}
          </nav>

          <div className="wc-stage-heading">
            <h2 className="wc-panel-title">{currentMeta.title}</h2>
            <p className="wc-panel-lead">{currentMeta.description}</p>
          </div>
        </header>

        {/* Stage Content Body */}
        <div className="wc-wizard-body" key={stage}>
          {stage === 1 && (
            <div className="wc-choice-grid wc-choice-grid-2">
              <button
                type="button"
                className={`wc-choice-card ${config.gameMode === 'single' ? 'selected' : ''}`}
                aria-pressed={config.gameMode === 'single'}
                onClick={() => onUpdateConfig({ gameMode: 'single' })}
              >
                <div className="wc-choice-top">
                  <span className="wc-choice-glyph" aria-hidden="true">♔</span>
                  {config.gameMode === 'single' && <span className="wc-selected-label">Selected</span>}
                </div>
                <h3 className="wc-choice-title">Single Player</h3>
                <p className="wc-choice-desc">
                  Challenge Novice, Tactician, or Master AI opponents with automated responses and tactical hints.
                </p>
              </button>

              <button
                type="button"
                className={`wc-choice-card ${config.gameMode === 'local' ? 'selected' : ''}`}
                aria-pressed={config.gameMode === 'local'}
                onClick={() => onUpdateConfig({ gameMode: 'local' })}
              >
                <div className="wc-choice-top">
                  <span className="wc-choice-glyph" aria-hidden="true">♔ ♚</span>
                  {config.gameMode === 'local' && <span className="wc-selected-label">Selected</span>}
                </div>
                <h3 className="wc-choice-title">Local Multiplayer</h3>
                <p className="wc-choice-desc">
                  Two players share the board on one device, alternating turns for White and Black with full 3D combat.
                </p>
              </button>
            </div>
          )}

          {stage === 2 && (
            <div className="wc-stage-stack">
              {config.gameMode === 'single' ? (
                <>
                  <div className="wc-field-group">
                    <h3 className="wc-group-label">Opponent Intelligence</h3>
                    <div className="wc-choice-grid wc-choice-grid-3">
                      {(
                        [
                          {
                            id: 'novice',
                            title: 'Novice AI',
                            desc: 'Approachable 1-ply heuristic with playful variety for relaxed games.'
                          },
                          {
                            id: 'tactician',
                            title: 'Tactician AI',
                            desc: 'Sharp 2-ply minimax evaluator that punishes tactical blunders.'
                          },
                          {
                            id: 'grandmaster',
                            title: 'Master AI',
                            desc: 'Deep 3-ply alpha-beta search with positional piece-square mastery.'
                          }
                        ] as const
                      ).map((tier) => (
                        <button
                          key={tier.id}
                          type="button"
                          className={`wc-choice-card ${config.aiDifficulty === tier.id ? 'selected' : ''}`}
                          aria-pressed={config.aiDifficulty === tier.id}
                          onClick={() => onUpdateConfig({ aiDifficulty: tier.id })}
                        >
                          <div className="wc-choice-top">
                            <span className="wc-choice-title">{tier.title}</span>
                            {config.aiDifficulty === tier.id && (
                              <span className="wc-selected-label">Selected</span>
                            )}
                          </div>
                          <p className="wc-choice-desc">{tier.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="wc-field-group">
                    <h3 className="wc-group-label">Side Assignment</h3>
                    <div className="wc-choice-grid wc-choice-grid-3">
                      {(
                        [
                          { id: 'w', title: 'White', desc: 'Command the alabaster army and take the opening move.' },
                          { id: 'b', title: 'Black', desc: 'Command obsidian statues and counter the AI opening.' },
                          { id: 'random', title: 'Random', desc: 'Let fate assign your color when the match begins.' }
                        ] as const
                      ).map((side) => (
                        <button
                          key={side.id}
                          type="button"
                          className={`wc-choice-card ${config.playerSide === side.id ? 'selected' : ''}`}
                          aria-pressed={config.playerSide === side.id}
                          onClick={() => onUpdateConfig({ playerSide: side.id })}
                        >
                          <div className="wc-choice-top">
                            <span className="wc-choice-title">{side.title}</span>
                            {config.playerSide === side.id && (
                              <span className="wc-selected-label">Selected</span>
                            )}
                          </div>
                          <p className="wc-choice-desc">{side.desc}</p>
                        </button>
                      ))}
                    </div>
                  </div>
                </>
              ) : (
                <div className="wc-info-banner">
                  Local Multiplayer is active — both White and Black pieces are controlled manually turn by turn.
                </div>
              )}

              <div className="wc-field-group">
                <h3 className="wc-group-label">Player Names</h3>
                <div className="wc-input-grid">
                  <label className="wc-input-field">
                    <span className="wc-input-label">White Commander</span>
                    <input
                      type="text"
                      maxLength={24}
                      value={config.whitePlayerName}
                      onChange={(e) => onUpdateConfig({ whitePlayerName: e.target.value })}
                      placeholder="White Commander"
                    />
                  </label>
                  <label className="wc-input-field">
                    <span className="wc-input-label">
                      {config.gameMode === 'single' ? 'Opponent Name' : 'Black Commander'}
                    </span>
                    <input
                      type="text"
                      maxLength={24}
                      value={config.blackPlayerName}
                      onChange={(e) => onUpdateConfig({ blackPlayerName: e.target.value })}
                      placeholder={config.gameMode === 'single' ? labelDifficulty(config.aiDifficulty) : 'Black Commander'}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {stage === 3 && (
            <div className="wc-stage-stack">
              <div className="wc-field-group">
                <h3 className="wc-group-label">Rule Set</h3>
                <div className="wc-choice-card selected" aria-current="true">
                  <div className="wc-choice-top">
                    <span className="wc-choice-title">Standard Classical Chess</span>
                    <span className="wc-selected-label">Active Standard</span>
                  </div>
                  <p className="wc-choice-desc">
                    Full legal piece movement, kingside and queenside castling, check validation, pawn promotion to Queen, checkmate, and stalemate detection.
                  </p>
                </div>
              </div>

              <div className="wc-field-group">
                <h3 className="wc-group-label">Battlefield Match Timer</h3>
                <div className="wc-duration-row" role="group" aria-label="Match Duration">
                  {MATCH_DURATIONS.map((opt) => {
                    const isSelected = config.matchDurationMinutes === opt.minutes;
                    return (
                      <button
                        key={opt.minutes}
                        type="button"
                        id={`btn-duration-${opt.minutes}`}
                        className={`wc-segment-btn wc-duration-btn ${isSelected ? 'selected' : ''}`}
                        aria-pressed={isSelected}
                        title={opt.desc}
                        onClick={() => onUpdateConfig({ matchDurationMinutes: opt.minutes })}
                      >
                        <span>{opt.label}</span>
                      </button>
                    );
                  })}
                </div>
                <p className="wc-toggle-desc">
                  When a timed match reaches 00:00 without checkmate, both armies declare an honorable ceasefire.
                </p>
              </div>

              <div className="wc-field-group">
                <h3 className="wc-group-label">Match Aids</h3>
                <div className="wc-toggle-list">

                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Allow Undo Move</span>
                      <span className="wc-toggle-desc">Permit stepping back moves during the match.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.allowUndo}
                      onChange={(e) => onUpdateConfig({ allowUndo: e.target.checked })}
                    />
                  </label>

                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Allow Tactical Hints</span>
                      <span className="wc-toggle-desc">Enable on-board suggested move rings from the engine.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.allowHints}
                      onChange={(e) => onUpdateConfig({ allowHints: e.target.checked })}
                    />
                  </label>

                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Legal Move Path Highlights</span>
                      <span className="wc-toggle-desc">Display polarity-contrasting legal square markers and capture rings on selection.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.showLegalHighlights}
                      onChange={(e) => onUpdateConfig({ showLegalHighlights: e.target.checked })}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {stage === 4 && (
            <div className="wc-stage-stack">
              <div className="wc-realm-list" role="listbox" aria-label="Realm Selection">
                {REALM_LIST.map((realm) => {
                  const isActive = config.realmId === realm.id;
                  return (
                    <button
                      key={realm.id}
                      type="button"
                      role="option"
                      aria-selected={isActive}
                      className={`wc-realm-card ${isActive ? 'selected' : ''}`}
                      onClick={() => onUpdateConfig({ realmId: realm.id })}
                    >
                      <span className="wc-realm-card-head">
                        <span className="wc-swatch-mark" style={{ background: realm.swatch }} aria-hidden="true" />
                        <span className="wc-realm-card-name">{realm.name}</span>
                        {isActive && <span className="wc-selected-label">Selected</span>}
                      </span>
                      <span className="wc-realm-card-sub">{realm.subtitle}</span>
                    </button>
                  );
                })}
              </div>

              <div className="wc-detail-box">
                <div className="wc-detail-header">
                  <span className="wc-detail-title">{selectedRealm.name} Preview</span>
                  <span className="wc-detail-meta">Live 3D Hall</span>
                </div>
                <p className="wc-detail-body">{selectedRealm.description}</p>
                <p className="wc-detail-notes">{selectedRealm.moodNotes}</p>
              </div>
            </div>
          )}

          {stage === 5 && (
            <div className="wc-stage-stack">
              <div className="wc-field-group">
                <h3 className="wc-group-label">Architectural Setting</h3>
                <div className="wc-choice-card selected">
                  <div className="wc-choice-top">
                    <span className="wc-choice-title">The Great Hall</span>
                    <span className="wc-selected-label">Selected</span>
                  </div>
                  <p className="wc-choice-desc">
                    Vaulted hammerbeam timber hall with stone hearth, twin ring chandeliers, leaded arched windows, and central Obsidian Altar.
                  </p>
                </div>
              </div>

              <div className="wc-field-group">
                <h3 className="wc-group-label">Lighting &amp; Atmosphere</h3>
                <div className="wc-choice-stack">
                  {LIGHTING_OPTIONS.map((opt) => {
                    const isSelected = config.lightingAtmosphere === opt.id;
                    return (
                      <button
                        key={opt.id}
                        type="button"
                        className={`wc-choice-card ${isSelected ? 'selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => onUpdateConfig({ lightingAtmosphere: opt.id })}
                      >
                        <div className="wc-choice-top">
                          <span className="wc-choice-title">{opt.title}</span>
                          {isSelected ? (
                            <span className="wc-selected-label">Selected</span>
                          ) : (
                            <span className="wc-choice-meta">{opt.subtitle}</span>
                          )}
                        </div>
                        <p className="wc-choice-desc">{opt.detail}</p>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          )}

          {stage === 6 && (
            <div className="wc-stage-stack">
              <div className="wc-field-group">
                <h3 className="wc-group-label">Board Surface Materials</h3>
                <div className="wc-choice-stack">
                  {BOARD_MATERIALS.map((mat) => {
                    const isSelected = config.boardMaterial === mat.id;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        className={`wc-choice-card wc-choice-compact ${isSelected ? 'selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => onUpdateConfig({ boardMaterial: mat.id })}
                      >
                        <div className="wc-choice-top">
                          <span className="wc-swatch-pair" aria-hidden="true">
                            <span className="wc-swatch-mark" style={{ background: mat.swatches[0] }} />
                            <span className="wc-swatch-mark" style={{ background: mat.swatches[1] }} />
                          </span>
                          <span className="wc-choice-title">{mat.title}</span>
                          {isSelected && <span className="wc-selected-label">Selected</span>}
                        </div>
                        <p className="wc-choice-desc">{mat.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="wc-field-group">
                <h3 className="wc-group-label">Sculpted Piece Finishes</h3>
                <div className="wc-choice-stack">
                  {PIECE_MATERIALS.map((mat) => {
                    const isSelected = config.pieceMaterial === mat.id;
                    return (
                      <button
                        key={mat.id}
                        type="button"
                        className={`wc-choice-card wc-choice-compact ${isSelected ? 'selected' : ''}`}
                        aria-pressed={isSelected}
                        onClick={() => onUpdateConfig({ pieceMaterial: mat.id })}
                      >
                        <div className="wc-choice-top">
                          <span className="wc-swatch-pair" aria-hidden="true">
                            <span className="wc-swatch-mark" style={{ background: mat.swatches[0] }} />
                            <span className="wc-swatch-mark" style={{ background: mat.swatches[1] }} />
                          </span>
                          <span className="wc-choice-title">{mat.title}</span>
                          {isSelected && <span className="wc-selected-label">Selected</span>}
                        </div>
                        <p className="wc-choice-desc">{mat.subtitle}</p>
                      </button>
                    );
                  })}
                </div>
              </div>

              <div className="wc-field-group">
                <h3 className="wc-group-label">Metallic Frame &amp; Inlay Finish</h3>
                <div className="wc-segment-row">
                  {TRIM_FINISHES.map((trim) => (
                    <button
                      key={trim.id}
                      type="button"
                      className={`wc-segment-btn ${config.trimFinish === trim.id ? 'selected' : ''}`}
                      aria-pressed={config.trimFinish === trim.id}
                      onClick={() => onUpdateConfig({ trimFinish: trim.id })}
                    >
                      <span className="wc-swatch-mark" style={{ background: trim.swatch }} aria-hidden="true" />
                      <span>{trim.title}</span>
                    </button>
                  ))}
                </div>
              </div>

              <div className="wc-field-group">
                <h3 className="wc-group-label">Altar &amp; Board Craft Layers</h3>
                <div className="wc-toggle-list">
                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Original Obsidian Altar</span>
                      <span className="wc-toggle-desc">Carved dark obsidian pedestal supporting the chessboard.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.showObsidianAltar}
                      onChange={(e) => onUpdateConfig({ showObsidianAltar: e.target.checked })}
                    />
                  </label>

                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Outer Golden Rune Border</span>
                      <span className="wc-toggle-desc">Restored gilded runic outer frame around the altar apron.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.showOuterGoldenRunes}
                      onChange={(e) => onUpdateConfig({ showOuterGoldenRunes: e.target.checked })}
                    />
                  </label>

                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Latin Board Coordinates (A–H · 1–8)</span>
                      <span className="wc-toggle-desc">Classical engraved serif letters and rank numerals on all four borders.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.showLatinCoordinates}
                      onChange={(e) => onUpdateConfig({ showLatinCoordinates: e.target.checked })}
                    />
                  </label>
                </div>
              </div>
            </div>
          )}

          {stage === 7 && (
            <div className="wc-stage-stack">
              <div className="wc-field-group">
                <h3 className="wc-group-label">Combat &amp; Kinetic Systems</h3>
                <div className="wc-toggle-list">
                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Piece-Specific Capture Spatter</span>
                      <span className="wc-toggle-desc">Distinct crimson impact profiles scaled to Pawn, Knight, Bishop, Rook, Queen, and King.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.captureSpatterEnabled}
                      onChange={(e) => onUpdateConfig({ captureSpatterEnabled: e.target.checked })}
                    />
                  </label>

                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Magical Movement Trails</span>
                      <span className="wc-toggle-desc">Dual-layer piece-polarity trails and settle bursts tuned to the active realm.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.movementTrailsEnabled}
                      onChange={(e) => onUpdateConfig({ movementTrailsEnabled: e.target.checked })}
                    />
                  </label>

                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Slow-Motion Capture Camera</span>
                      <span className="wc-toggle-desc">Cinematic bullet-time sweep tracking falling stone shards and airborne spatter.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.slowMoCaptureCam}
                      onChange={(e) => onUpdateConfig({ slowMoCaptureCam: e.target.checked })}
                    />
                  </label>

                  <label className="wc-toggle-row">
                    <div>
                      <span className="wc-toggle-title">Combat Sound Effects</span>
                      <span className="wc-toggle-desc">Procedural stone movement, blade clashes, shatter echoes, and check chimes.</span>
                    </div>
                    <input
                      type="checkbox"
                      checked={config.combatAudioEnabled}
                      onChange={(e) => onUpdateConfig({ combatAudioEnabled: e.target.checked })}
                    />
                  </label>
                </div>
              </div>

              <div className="wc-field-group">
                <h3 className="wc-group-label">Particle &amp; Debris Intensity</h3>
                <div className="wc-choice-grid wc-choice-grid-3">
                  {PARTICLE_INTENSITIES.map((opt) => (
                    <button
                      key={opt.id}
                      type="button"
                      className={`wc-choice-card ${config.particleIntensity === opt.id ? 'selected' : ''}`}
                      aria-pressed={config.particleIntensity === opt.id}
                      onClick={() => onUpdateConfig({ particleIntensity: opt.id })}
                    >
                      <div className="wc-choice-top">
                        <span className="wc-choice-title">{opt.title}</span>
                        {config.particleIntensity === opt.id && (
                          <span className="wc-selected-label">Selected</span>
                        )}
                      </div>
                      <p className="wc-choice-desc">{opt.desc}</p>
                    </button>
                  ))}
                </div>
              </div>
            </div>
          )}

          {stage === 8 && (
            <div className="wc-review-grid">
              <div className="wc-review-card">
                <div className="wc-review-head">
                  <span className="wc-review-stage">01 · Game Mode</span>
                  <button type="button" className="wc-text-link" onClick={() => onStageChange(1)}>
                    Edit
                  </button>
                </div>
                <p className="wc-review-value">
                  {config.gameMode === 'single' ? 'Single Player' : 'Local Multiplayer (2P)'}
                </p>
              </div>

              <div className="wc-review-card">
                <div className="wc-review-head">
                  <span className="wc-review-stage">02 · Opponent &amp; Sides</span>
                  <button type="button" className="wc-text-link" onClick={() => onStageChange(2)}>
                    Edit
                  </button>
                </div>
                <p className="wc-review-value">
                  {config.gameMode === 'single'
                    ? `${labelDifficulty(config.aiDifficulty)} · ${labelSide(config.playerSide)}`
                    : `${config.whitePlayerName || 'White'} vs ${config.blackPlayerName || 'Black'}`}
                </p>
              </div>

              <div className="wc-review-card">
                <div className="wc-review-head">
                  <span className="wc-review-stage">03 · Chess Rules &amp; Timer</span>
                  <button type="button" className="wc-text-link" onClick={() => onStageChange(3)}>
                    Edit
                  </button>
                </div>
                <p className="wc-review-value">
                  Standard Chess · Timer {formatMatchDurationLabel(config.matchDurationMinutes)} · Undo{' '}
                  {config.allowUndo ? 'On' : 'Off'}
                </p>
              </div>

              <div className="wc-review-card">
                <div className="wc-review-head">
                  <span className="wc-review-stage">04 · Realm</span>
                  <button type="button" className="wc-text-link" onClick={() => onStageChange(4)}>
                    Edit
                  </button>
                </div>
                <p className="wc-review-value">
                  {selectedRealm.name} · {selectedRealm.subtitle}
                </p>
              </div>

              <div className="wc-review-card">
                <div className="wc-review-head">
                  <span className="wc-review-stage">05 · Environment</span>
                  <button type="button" className="wc-text-link" onClick={() => onStageChange(5)}>
                    Edit
                  </button>
                </div>
                <p className="wc-review-value">Great Hall · {labelLighting(config.lightingAtmosphere)}</p>
              </div>

              <div className="wc-review-card">
                <div className="wc-review-head">
                  <span className="wc-review-stage">06 · Chess Appearance</span>
                  <button type="button" className="wc-text-link" onClick={() => onStageChange(6)}>
                    Edit
                  </button>
                </div>
                <p className="wc-review-value">
                  {labelBoardMat(config.boardMaterial)} · {labelPieceMat(config.pieceMaterial)} · {labelTrim(config.trimFinish)} ·{' '}
                  {config.showObsidianAltar ? 'Altar' : 'No Altar'} · {config.showOuterGoldenRunes ? 'Golden Runes' : 'No Runes'} ·{' '}
                  {config.showLatinCoordinates ? 'Latin A–H / 1–8' : 'No Labels'}
                </p>
              </div>

              <div className="wc-review-card wc-review-card-wide">
                <div className="wc-review-head">
                  <span className="wc-review-stage">07 · Combat &amp; Effects</span>
                  <button type="button" className="wc-text-link" onClick={() => onStageChange(7)}>
                    Edit
                  </button>
                </div>
                <p className="wc-review-value">
                  Capture Spatter {config.captureSpatterEnabled ? 'On' : 'Off'} · Movement Trails{' '}
                  {config.movementTrailsEnabled ? 'On' : 'Off'} · Slow-Mo Cam {config.slowMoCaptureCam ? 'On' : 'Off'} · Intensity{' '}
                  {config.particleIntensity.charAt(0).toUpperCase() + config.particleIntensity.slice(1)} · Audio{' '}
                  {config.combatAudioEnabled ? 'On' : 'Off'}
                </p>
              </div>
            </div>
          )}
        </div>

        {/* Bottom Wizard Navigation */}
        <footer className="wc-panel-footer">
          <button type="button" className="wc-btn-secondary" onClick={handleBack}>
            {stage === 1 ? 'Back to Menu' : `Back to ${STAGES[stage - 2].shortLabel}`}
          </button>

          <button type="button" className="wc-btn-primary" onClick={handleContinue}>
            {stage === 8 ? 'Start Match' : `Continue to ${STAGES[stage].shortLabel}`}
          </button>
        </footer>
      </div>
    </div>
  );
}
