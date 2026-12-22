import { normalizeRealmId } from '../remixModules';
import type { GlobalSettings, MatchConfig, SavedMatchRecord } from '../types/gameFlow';

const MATCH_CONFIG_KEY = 'wizard_chess_match_config_v1';
const GLOBAL_SETTINGS_KEY = 'wizard_chess_global_settings_v1';
const SAVED_MATCH_KEY = 'wizard_chess_saved_match_v1';

export const DEFAULT_MATCH_CONFIG: MatchConfig = {
  gameMode: 'single',
  aiDifficulty: 'tactician',
  playerSide: 'w',
  whitePlayerName: 'White Warden',
  blackPlayerName: 'Obsidian Challenger',
  ruleVariant: 'standard',
  matchDurationMinutes: 10,
  playOpeningStory: false,
  allowUndo: true,
  allowHints: true,
  showLegalHighlights: true,
  realmId: 'obsidian',
  environmentId: 'great_hall',
  lightingAtmosphere: 'torchlit',
  boardMaterial: 'obsidian_alabaster',
  pieceMaterial: 'marble_obsidian',
  trimFinish: 'gold',
  showObsidianAltar: true,
  showOuterGoldenRunes: true,
  showLatinCoordinates: true,
  captureSpatterEnabled: true,
  movementTrailsEnabled: true,
  slowMoCaptureCam: true,
  particleIntensity: 'standard',
  combatAudioEnabled: true
};

export const DEFAULT_GLOBAL_SETTINGS: GlobalSettings = {
  // General & Story
  language: 'en',
  enableStoryIntro: true,
  allowStorySkip: true,
  cinematicAudioEnabled: true,
  reducedCinematicCamera: false,
  storyTorchIntensity: 1.0,
  storyLightingPreset: 'cathedral_gold',
  // Audio
  masterVolume: 85,
  musicVolume: 85,
  storyMusicVolume: 85,
  sfxVolume: 90,
  ambienceVolume: 65,
  muted: false,
  // Graphics
  qualityPreset: 'balanced',
  shadowsEnabled: true,
  shadowQuality: 'standard',
  particleQuality: 'standard',
  reflectionsEnabled: true,
  lightingQuality: 'cinematic',
  exposure: 1.22,
  // Gameplay
  showLegalIndicators: true,
  enableMoveHints: true,
  highlightLastMove: true,
  highlightCheck: true,
  showBoardCoordinates: true,
  autoOrientCamera: true,
  defaultSlowMoCam: true,
  // Controls
  cameraMoveSpeed: 14,
  cameraRotateSpeed: 12,
  cameraZoomSpeed: 100,
  invertOrbitControls: false,
  // Accessibility
  reducedMotion: false,
  reduceCameraShake: false,
  highContrastHighlights: false,
  reducedVisualEffects: false,
  uiScale: 'standard',
  // Interface
  showControlsHint: true,
  autoOpenMoveLog: false,
  showCapturedMaterial: true,
  compactHudLayout: false
};

export function loadMatchConfig(): MatchConfig {
  try {
    const raw = localStorage.getItem(MATCH_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_MATCH_CONFIG };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_MATCH_CONFIG };
    }
    const merged: MatchConfig = { ...DEFAULT_MATCH_CONFIG, ...parsed, playOpeningStory: false };
    merged.realmId = normalizeRealmId(merged.realmId);
    if (typeof merged.whitePlayerName !== 'string') merged.whitePlayerName = DEFAULT_MATCH_CONFIG.whitePlayerName;
    if (typeof merged.blackPlayerName !== 'string') merged.blackPlayerName = DEFAULT_MATCH_CONFIG.blackPlayerName;
    return merged;
  } catch {
    return { ...DEFAULT_MATCH_CONFIG };
  }
}

export function saveMatchConfig(config: MatchConfig): void {
  try {
    localStorage.setItem(MATCH_CONFIG_KEY, JSON.stringify(config));
  } catch {
    // ignore storage errors
  }
}

export function loadGlobalSettings(): GlobalSettings {
  try {
    const raw = localStorage.getItem(GLOBAL_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_GLOBAL_SETTINGS };
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return { ...DEFAULT_GLOBAL_SETTINGS };
    }
    const merged = { ...DEFAULT_GLOBAL_SETTINGS, ...parsed };
    if (typeof merged.musicVolume !== 'number' || Number.isNaN(merged.musicVolume)) {
      merged.musicVolume = DEFAULT_GLOBAL_SETTINGS.musicVolume;
    }
    if (typeof merged.storyMusicVolume !== 'number' || Number.isNaN(merged.storyMusicVolume)) {
      merged.storyMusicVolume = DEFAULT_GLOBAL_SETTINGS.storyMusicVolume;
    }
    return merged;
  } catch {
    return { ...DEFAULT_GLOBAL_SETTINGS };
  }
}

export function saveGlobalSettings(settings: GlobalSettings): void {
  try {
    localStorage.setItem(GLOBAL_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // ignore storage errors
  }
}

export function loadSavedMatch(): SavedMatchRecord | null {
  try {
    const raw = localStorage.getItem(SAVED_MATCH_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as SavedMatchRecord;
    if (!parsed || typeof parsed !== 'object' || !Array.isArray(parsed.cells) || parsed.cells.length !== 8) {
      return null;
    }
    if (!Array.isArray(parsed.sanHistory)) parsed.sanHistory = [];
    if (parsed.config && typeof parsed.config === 'object') {
      parsed.config = { ...DEFAULT_MATCH_CONFIG, ...parsed.config };
      parsed.config.realmId = normalizeRealmId(parsed.config.realmId);
    } else {
      parsed.config = { ...DEFAULT_MATCH_CONFIG };
    }
    return parsed;
  } catch {
    return null;
  }
}

export function saveSavedMatch(record: SavedMatchRecord | null): void {
  try {
    if (!record) {
      localStorage.removeItem(SAVED_MATCH_KEY);
    } else {
      localStorage.setItem(SAVED_MATCH_KEY, JSON.stringify(record));
    }
  } catch {
    // ignore storage errors
  }
}

export function clearSavedMatch(): void {
  saveSavedMatch(null);
}
