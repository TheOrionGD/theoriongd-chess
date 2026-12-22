import type { DifficultyId, RealmId } from '../remixModules';

export type ScreenId =
  | 'intro'
  | 'story'
  | 'menu'
  | 'wizard'
  | 'gallery'
  | 'collection'
  | 'settings'
  | 'credits'
  | 'playing';

export type WizardStage = 1 | 2 | 3 | 4 | 5 | 6 | 7 | 8;

export type GameModeOption = 'single' | 'local';
export type PlayerSideOption = 'w' | 'b' | 'random';
export type EnvironmentLightingOption = 'torchlit' | 'moonlit' | 'hearth_blaze';
export type BoardMaterialOption = 'obsidian_alabaster' | 'charcoal_ivory' | 'slate_silver';
export type PieceMaterialOption = 'marble_obsidian' | 'gilded_onyx' | 'sterling_basalt';
export type TrimFinishOption = 'gold' | 'silver' | 'pewter';
export type ParticleIntensityOption = 'subtle' | 'standard' | 'dramatic';
export type StoryLightingPreset = 'dusk' | 'midnight' | 'cathedral_gold';
export type MatchDurationMinutes = 0 | 5 | 10 | 15 | 30;
export type StoryModePhase = 'opening' | 'ceasefire';

export type ChessPieceType = 'king' | 'queen' | 'rook' | 'bishop' | 'knight' | 'pawn';

export interface SurvivingPieceSummary {
  type: ChessPieceType;
  color: 'w' | 'b';
  row: number;
  col: number;
}

export interface CeasefireSummary {
  reason: 'checkmate' | 'stalemate' | 'timed_ceasefire';
  winnerColor: 'w' | 'b' | null;
  defeatedColor: 'w' | 'b' | null;
  survivingWhite: SurvivingPieceSummary[];
  survivingBlack: SurvivingPieceSummary[];
  capturedWhitePieces: string[];
  capturedBlackPieces: string[];
  whiteRepresentative: SurvivingPieceSummary;
  blackRepresentative: SurvivingPieceSummary;
  fullMoves?: number;
}

export interface MatchConfig {
  // Stage 01 — Game Mode
  gameMode: GameModeOption;
  // Stage 02 — Opponent Configuration
  aiDifficulty: Exclude<DifficultyId, 'local2p'>;
  playerSide: PlayerSideOption;
  whitePlayerName: string;
  blackPlayerName: string;
  // Stage 03 — Chess Rules & Campaign Options
  ruleVariant: 'standard';
  allowUndo: boolean;
  allowHints: boolean;
  showLegalHighlights: boolean;
  matchDurationMinutes: MatchDurationMinutes;
  playOpeningStory: boolean;
  // Stage 04 — Realm Selection
  realmId: RealmId;
  // Stage 05 — Environment
  environmentId: 'great_hall';
  lightingAtmosphere: EnvironmentLightingOption;
  // Stage 06 — Chess Appearance
  boardMaterial: BoardMaterialOption;
  pieceMaterial: PieceMaterialOption;
  trimFinish: TrimFinishOption;
  showObsidianAltar: boolean;
  showOuterGoldenRunes: boolean;
  showLatinCoordinates: boolean;
  // Stage 07 — Combat and Effects
  captureSpatterEnabled: boolean;
  movementTrailsEnabled: boolean;
  slowMoCaptureCam: boolean;
  particleIntensity: ParticleIntensityOption;
  combatAudioEnabled: boolean;
}

export type SettingsCategory =
  | 'general'
  | 'audio'
  | 'graphics'
  | 'gameplay'
  | 'controls'
  | 'accessibility'
  | 'interface';

export type OptionsSectionId =
  | 'match'
  | 'players'
  | 'gameplay'
  | 'camera'
  | 'audio'
  | 'visuals'
  | 'accessibility'
  | 'controls';

export interface GlobalSettings {
  // General & Story Preferences
  language: 'en' | 'en_archaic';
  enableStoryIntro: boolean; // Play opening story automatically after splash
  allowStorySkip: boolean; // Allow skipping cinematic story
  cinematicAudioEnabled: boolean; // Orchestral & Foley cues during story
  reducedCinematicCamera: boolean; // Gentler camera motion during story
  storyTorchIntensity: number; // 0.25..2.0 wall torch fire & particle glow scale
  storyLightingPreset: StoryLightingPreset; // Dusk, Midnight, Cathedral Gold
  // Audio
  masterVolume: number; // 0..100
  musicVolume: number; // 0..100 (Gameplay music)
  storyMusicVolume: number; // 0..100 (Story Mode music)
  sfxVolume: number; // 0..100
  ambienceVolume: number; // 0..100
  muted: boolean;
  // Graphics
  qualityPreset: 'performance' | 'balanced' | 'ultra';
  shadowsEnabled: boolean;
  shadowQuality: 'off' | 'standard' | 'high';
  particleQuality: ParticleIntensityOption;
  reflectionsEnabled: boolean;
  lightingQuality: 'standard' | 'enhanced' | 'cinematic';
  exposure: number; // 0.85..1.45
  // Gameplay
  showLegalIndicators: boolean;
  enableMoveHints: boolean;
  highlightLastMove: boolean;
  highlightCheck: boolean;
  showBoardCoordinates: boolean;
  autoOrientCamera: boolean;
  defaultSlowMoCam: boolean;
  // Controls
  cameraMoveSpeed: number; // 5..60
  cameraRotateSpeed: number; // 5..60
  cameraZoomSpeed: number; // 50..200 (%)
  invertOrbitControls: boolean;
  // Accessibility
  reducedMotion: boolean;
  reduceCameraShake: boolean;
  highContrastHighlights: boolean;
  reducedVisualEffects: boolean;
  uiScale: 'compact' | 'standard' | 'large';
  // Interface
  showControlsHint: boolean;
  autoOpenMoveLog: boolean;
  showCapturedMaterial: boolean;
  compactHudLayout: boolean;
}

export interface StoryPlaybackOptions {
  destination: 'menu' | 'playing';
  phase?: StoryModePhase;
  ceasefireSummary?: CeasefireSummary;
  reducedCamera?: boolean;
  reducedEffects?: boolean;
  cinematicAudio?: boolean;
  torchIntensity?: number;
  lightingPreset?: StoryLightingPreset;
}

export type AnimusTransitionKind =
  | 'shard_wipe'
  | 'memory_corridor'
  | 'blade_slash'
  | 'synchronization'
  | 'fade_dissolve';

export interface StoryPlaybackState {
  active: boolean;
  paused: boolean;
  phase?: StoryModePhase;
  sceneIndex: number; // 1..11 (opening) or 1..3 (ceasefire)
  totalScenes: number;
  sceneTitle: string;
  chapterNumeral?: string;
  chapterStarts?: number[];
  caption: string | null;
  progress: number; // 0..1
  fadeOpacity: number; // 0..1 black curtain
  whipBlur?: number; // 0..1 directional whip-pan motion blur
  whipDirection?: -1 | 1;
  dofBlur?: number; // 0..1 rack-focus / close-up optical edge depth of field
  flashOpacity?: number; // 0..1 controlled warm golden/doorway light burst
  barRetract?: number; // 0..1 letterbox bar smooth retraction in final transformation
  speedScale?: number; // Active narrative playback speed ramp
  animusPulse?: number; // 0..1 geometric cut pulse (kept at 0 during narrative scenes)
  animusKind?: AnimusTransitionKind;
  animusAngleDeg?: number;
  destination?: 'menu' | 'playing';
}

export interface MatchResultInfo {
  outcome: 'victory' | 'defeat' | 'draw';
  reason: 'checkmate' | 'stalemate' | 'timed_ceasefire';
  winnerColor: 'w' | 'b' | null;
  defeatedColor: 'w' | 'b' | null;
  ceasefireSummary?: CeasefireSummary;
}

export interface SavedMatchCell {
  type: string;
  color: 'w' | 'b';
  hasMoved?: boolean;
}

export interface SavedMatchRecord {
  savedAt: number;
  config: MatchConfig;
  resolvedPlayerColor: 'w' | 'b';
  currentTurn: 'w' | 'b';
  moveCount: number;
  elapsedSeconds: number;
  sanHistory: string[];
  capturedWhitePieces: string[];
  capturedBlackPieces: string[];
  capturedByWhite: number;
  capturedByBlack: number;
  lastMoveSquares: {
    fromR: number;
    fromC: number;
    toR: number;
    toC: number;
    color?: 'w' | 'b';
  } | null;
  cells: (SavedMatchCell | null)[][];
}

export interface EngineHudState {
  currentTurn: 'w' | 'b';
  playerColor: 'w' | 'b';
  aiDifficulty: DifficultyId;
  realmId: RealmId;
  gameOver: boolean;
  inCheck: boolean;
  isAnimatingMove: boolean;
  moveCount: number;
  sanHistory: string[];
  capturedWhitePieces: string[];
  capturedBlackPieces: string[];
  capturedByWhite: number;
  capturedByBlack: number;
  muted: boolean;
  slowMoCaptureCam: boolean;
  gameResult: MatchResultInfo | null;
  matchDurationMinutes?: MatchDurationMinutes;
}

export interface WizardChessEngineApi {
  toggleUI?: (force?: boolean) => void;
  setRealm?: (realmId: RealmId) => void;
  setDifficulty?: (level: DifficultyId) => void;
  undoLastMove?: () => boolean;
  showTacticalHint?: () => unknown;
  toggleAudio?: () => boolean;
  toggleSlowMoCaptureCam?: (force?: boolean) => boolean;
  setCameraPreset?: (preset: string) => void;
  triggerAIMoveNow?: () => void;
  resetChessBoard?: (orientCamera?: boolean, preserveScript?: boolean) => void;
  triggerCheckmateSequence?: (
    defeatedColor?: 'w' | 'b',
    winnerColor?: 'w' | 'b',
    isReplay?: boolean
  ) => boolean;
  getRemixState?: () => EngineHudState;
  // Phase 01 Extended Architecture API
  setSceneMode?: (mode: 'showcase' | 'playing' | 'paused' | 'story') => void;
  applyMatchConfig?: (
    config: MatchConfig,
    options?: { startFreshMatch?: boolean; resolvedSide?: 'w' | 'b' }
  ) => 'w' | 'b';
  previewAppearance?: (config: Partial<MatchConfig>) => void;
  applyGlobalSettings?: (settings: GlobalSettings) => void;
  exportSavedMatch?: (config: MatchConfig, elapsedSeconds: number) => SavedMatchRecord | null;
  restoreSavedMatch?: (record: SavedMatchRecord) => boolean;
  focusPieceShowcase?: (pieceType: string) => void;
  setPlayerSide?: (side: 'w' | 'b') => void;
  startAmbientAudio?: () => void;
  // Phase 02 & Story Rectification API
  startStoryMode?: (config?: MatchConfig, options?: StoryPlaybackOptions) => void;
  startCeasefireSequence?: (summary: CeasefireSummary, options?: StoryPlaybackOptions) => void;
  skipCeasefireSequence?: () => void;
  pauseStoryMode?: () => void;
  resumeStoryMode?: () => void;
  restartStoryMode?: () => void;
  skipStoryMode?: () => void;
  exitStoryToMenu?: () => void;
  setStoryTorchIntensity?: (intensity: number) => void;
  setStoryLightingPreset?: (preset: StoryLightingPreset) => void;
  getSurvivingPiecesSnapshot?: () => SurvivingPieceSummary[];
  resolveTimedCeasefire?: () => CeasefireSummary | null;
  seekStoryTime?: (seconds: number) => void;
  getStoryState?: () => StoryPlaybackState;
}
