import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { initWizardChess } from './wizardChessEngine.js';
import { SANCTUM_REALMS, type RealmId } from './remixModules';
import {
  DEFAULT_GLOBAL_SETTINGS,
  clearSavedMatch,
  loadGlobalSettings,
  loadMatchConfig,
  loadSavedMatch,
  saveGlobalSettings,
  saveMatchConfig,
  saveSavedMatch
} from './state/appStore';
import type {
  AnimusTransitionKind,
  EngineHudState,
  GlobalSettings,
  MatchConfig,
  SavedMatchRecord,
  ScreenId,
  StoryLightingPreset,
  StoryPlaybackState,
  WizardChessEngineApi,
  WizardStage
} from './types/gameFlow';
import { IntroScreen } from './components/IntroScreen';
import { MainMenuScreen } from './components/MainMenuScreen';
import { NewGameWizard } from './components/NewGameWizard';
import { RealmGalleryScreen } from './components/RealmGalleryScreen';
import { ChessCollectionScreen } from './components/ChessCollectionScreen';
import { SettingsScreen } from './components/SettingsScreen';
import { CreditsScreen } from './components/CreditsScreen';
import { OptionsModal } from './components/OptionsModal';
import { MatchResultOverlay } from './components/MatchResultOverlay';
import { TrinitySplashArtwork } from './components/TrinitySplashArtwork';
import { AnimusTransitionVeil } from './components/AnimusTransitionVeil';
import { soundEngine } from './soundEngine';
import StoryOverlay from './components/StoryOverlay';
import {
  CEASEFIRE_TOTAL_DURATION,
  EXACT_STORY_COPY,
  OPENING_SCENES,
  STORY_TOTAL_DURATION
} from './story/storyTimeline';

function getEngine(): WizardChessEngineApi | undefined {
  return (window as unknown as { wizardChess?: WizardChessEngineApi }).wizardChess;
}

function formatClock(sec: number): string {
  const m = Math.floor(sec / 60);
  const s = sec % 60;
  return `${String(m).padStart(2, '0')}:${String(s).padStart(2, '0')}`;
}

export default function App() {
  const initializedRef = useRef(false);

  // Centralized Multi-Screen Flow State
  const [globalSettings, setGlobalSettings] = useState<GlobalSettings>(() => loadGlobalSettings());
  const [matchConfig, setMatchConfig] = useState<MatchConfig>(() => loadMatchConfig());
  const [savedMatch, setSavedMatch] = useState<SavedMatchRecord | null>(() => loadSavedMatch());

  const [screen, setScreen] = useState<ScreenId>('intro');
  const [assetsReady, setAssetsReady] = useState(false);
  const [wizardStage, setWizardStage] = useState<WizardStage>(1);
  const [isPaused, setIsPaused] = useState(false);
  const [resultDismissed, setResultDismissed] = useState(false);

  // Compact Gameplay HUD & Camera Preset
  const [activeCamPreset, setActiveCamPreset] = useState<'player' | 'top' | 'side' | 'wide'>('player');
  const [cameraMenuOpen, setCameraMenuOpen] = useState(false);
  const [matchElapsedSec, setMatchElapsedSec] = useState(0);
  const [openingBannerDismissed, setOpeningBannerDismissed] = useState(false);
  const [ceasefireActive, setCeasefireActive] = useState(false);
  const [ceasefireCompleted, setCeasefireCompleted] = useState(false);
  const timedCeasefireTriggeredRef = useRef(false);
  const [animusState, setAnimusState] = useState<{
    triggerKey: number;
    kind: AnimusTransitionKind;
    angleDeg: number;
    durationMs: number;
  }>({ triggerKey: 0, kind: 'shard_wipe', angleDeg: 42, durationMs: 520 });
  const animusClearTimerRef = useRef<number | null>(null);
  const lastStorySkipAtRef = useRef(0);
  const triggerAnimusTransitionRef = useRef<
    (kind?: AnimusTransitionKind, angleDeg?: number, durationMs?: number) => void
  >(() => {});
  const [storyState, setStoryState] = useState<StoryPlaybackState>({
    active: false,
    paused: false,
    phase: 'opening',
    sceneIndex: 1,
    totalScenes: OPENING_SCENES.length,
    sceneTitle: OPENING_SCENES[0].title,
    chapterNumeral: OPENING_SCENES[0].chapterNumeral,
    caption: null,
    progress: 0,
    fadeOpacity: 0,
    destination: 'menu'
  });

  // Live Engine State Snapshot
  const [hudState, setHudState] = useState<EngineHudState>({
    currentTurn: 'w',
    playerColor: 'w',
    aiDifficulty: 'tactician',
    realmId: matchConfig.realmId,
    gameOver: false,
    inCheck: false,
    isAnimatingMove: false,
    moveCount: 0,
    sanHistory: [],
    capturedWhitePieces: [],
    capturedBlackPieces: [],
    capturedByWhite: 0,
    capturedByBlack: 0,
    muted: false,
    slowMoCaptureCam: matchConfig.slowMoCaptureCam,
    gameResult: null
  });

  // Boot the 3D engine once; keep initial screen on the Splash Screen until assets finish loading
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;
    try {
      initWizardChess();
    } catch (err) {
      console.error('3D engine initialization failed:', err);
      document.getElementById('loading-overlay')?.classList.add('hidden');
      setAssetsReady(true);
    }
  }, []);

  // Apply uiScale and reduced-motion attributes to root body
  useEffect(() => {
    document.body.dataset.uiScale = globalSettings.uiScale;
    document.body.classList.toggle('wc-reduced-motion', globalSettings.reducedMotion);
  }, [globalSettings.uiScale, globalSettings.reducedMotion]);

  // Apply Global Settings to 3D Engine whenever updated
  useEffect(() => {
    saveGlobalSettings(globalSettings);
    const apply = () => getEngine()?.applyGlobalSettings?.(globalSettings);
    apply();
    const retry = window.setTimeout(apply, 600);
    return () => window.clearTimeout(retry);
  }, [globalSettings]);

  // Persist Match Config whenever updated
  useEffect(() => {
    saveMatchConfig(matchConfig);
  }, [matchConfig]);

  // Sync live engine state events
  useEffect(() => {
    const syncState = (e: Event) => {
      const detail = (e as CustomEvent<EngineHudState>).detail;
      if (detail) {
        setHudState(detail);
      }
    };
    window.addEventListener('wizard-chess-state', syncState);

    const poll = window.setTimeout(() => {
      const api = getEngine();
      if (api?.getRemixState) {
        setHudState(api.getRemixState());
      }
      api?.applyGlobalSettings?.(globalSettings);
      api?.previewAppearance?.(matchConfig);
    }, 500);

    const onEngineReady = () => {
      setAssetsReady(true);
    };
    window.addEventListener('wizard-chess-ready', onEngineReady);

    const readyFallback = window.setTimeout(() => {
      setAssetsReady(true);
    }, 2600);

    const syncStoryState = (e: Event) => {
      const detail = (e as CustomEvent<StoryPlaybackState>).detail;
      if (detail) {
        setStoryState(detail);
      }
    };
    const onStoryComplete = (e: Event) => {
      const detail = (e as CustomEvent<{ destination?: 'menu' | 'playing' }>).detail;
      const destination = detail?.destination === 'playing' ? 'playing' : 'menu';
      const recentlySkipped = performance.now() - lastStorySkipAtRef.current < 200;
      if (destination === 'menu' && !recentlySkipped) {
        triggerAnimusTransitionRef.current('fade_dissolve', 0, 320);
      }
      if (destination === 'playing') {
        setMatchElapsedSec(0);
        setOpeningBannerDismissed(false);
        setCeasefireActive(false);
        setCeasefireCompleted(false);
        timedCeasefireTriggeredRef.current = false;
        setActiveCamPreset('player');
        setScreen('playing');
      } else {
        setScreen('menu');
      }
    };
    const onCeasefireActive = () => {
      setCeasefireActive(true);
      setCeasefireCompleted(false);
      setIsPaused(false);
      setScreen('story');
    };
    const onCeasefireComplete = () => {
      const recentlySkipped = performance.now() - lastStorySkipAtRef.current < 200;
      if (!recentlySkipped) {
        triggerAnimusTransitionRef.current('fade_dissolve', 0, 340);
      }
      setCeasefireActive(false);
      setCeasefireCompleted(true);
      setResultDismissed(false);
      setScreen('playing');
    };
    window.addEventListener('wizard-chess-story-state', syncStoryState);
    window.addEventListener('wizard-chess-story-complete', onStoryComplete);
    window.addEventListener('wizard-chess-ceasefire-active', onCeasefireActive);
    window.addEventListener('wizard-chess-ceasefire-complete', onCeasefireComplete);

    return () => {
      window.removeEventListener('wizard-chess-state', syncState);
      window.removeEventListener('wizard-chess-ready', onEngineReady);
      window.removeEventListener('wizard-chess-story-state', syncStoryState);
      window.removeEventListener('wizard-chess-story-complete', onStoryComplete);
      window.removeEventListener('wizard-chess-ceasefire-active', onCeasefireActive);
      window.removeEventListener('wizard-chess-ceasefire-complete', onCeasefireComplete);
      window.clearTimeout(poll);
      window.clearTimeout(readyFallback);
    };
  }, []);

  // Match elapsed timer (ticks only during active, unpaused, non-gameover play)
  useEffect(() => {
    if (screen !== 'playing' || isPaused || hudState.gameOver) return;
    const id = window.setInterval(() => {
      setMatchElapsedSec((prev) => prev + 1);
    }, 1000);
    return () => window.clearInterval(id);
  }, [screen, isPaused, hudState.gameOver]);

  // Trigger timed ceasefire when configured countdown expires during active play
  useEffect(() => {
    if (screen !== 'playing' || isPaused || hudState.gameOver) return;
    const limitMin = matchConfig.matchDurationMinutes;
    if (!limitMin || limitMin <= 0) return;
    const limitSec = limitMin * 60;
    if (matchElapsedSec >= limitSec && !timedCeasefireTriggeredRef.current) {
      timedCeasefireTriggeredRef.current = true;
      getEngine()?.resolveTimedCeasefire?.();
    }
  }, [screen, isPaused, hudState.gameOver, matchConfig.matchDurationMinutes, matchElapsedSec]);

  // Auto-save ongoing match whenever SAN history updates during play
  useEffect(() => {
    if (screen !== 'playing') return;
    if (hudState.gameOver) {
      clearSavedMatch();
      setSavedMatch(null);
      return;
    }
    if (hudState.sanHistory.length > 0 && !hudState.isAnimatingMove) {
      const snap = getEngine()?.exportSavedMatch?.(matchConfig, matchElapsedSec);
      if (snap) {
        saveSavedMatch(snap);
        setSavedMatch(snap);
      }
    }
  }, [screen, hudState.sanHistory.length, hudState.gameOver, hudState.isAnimatingMove, matchConfig]);

  // Reset result & ceasefire state if a new match starts
  useEffect(() => {
    if (!hudState.gameResult) {
      setResultDismissed(false);
      setCeasefireActive(false);
      setCeasefireCompleted(false);
      timedCeasefireTriggeredRef.current = false;
    }
  }, [hudState.gameResult]);

  // Keep engine sceneMode & adaptive cathedral soundtrack synced with screen & pause state
  useEffect(() => {
    soundEngine.setMusicMode(
      screen === 'story'
        ? 'story'
        : screen === 'playing'
          ? (isPaused ? 'paused' : 'playing')
          : 'menu'
    );
    const api = getEngine();
    if (!api?.setSceneMode) return;
    if (screen === 'story') {
      api.setSceneMode('story');
    } else if (screen === 'playing') {
      api.setSceneMode(isPaused ? 'paused' : 'playing');
    } else {
      api.setSceneMode('showcase');
    }
  }, [screen, isPaused]);

  // Global keyboard handler (Esc for Pause/Back, Space for Story Pause/Resume)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (screen === 'story' && e.code === 'Space') {
        e.preventDefault();
        if (storyState.paused) {
          getEngine()?.resumeStoryMode?.();
        } else {
          getEngine()?.pauseStoryMode?.();
        }
        return;
      }
      if (screen === 'story' && (e.key === 'ArrowRight' || e.key === 'ArrowLeft')) {
        const starts = storyState.chapterStarts && storyState.chapterStarts.length > 0
          ? storyState.chapterStarts
          : OPENING_SCENES.map((s) => s.startTime / STORY_TOTAL_DURATION);
        const totalSec = storyState.phase === 'ceasefire' ? CEASEFIRE_TOTAL_DURATION : STORY_TOTAL_DURATION;
        const idx = Math.max(0, Math.min(starts.length - 1, (storyState.sceneIndex || 1) - 1));
        const nextIdx = e.key === 'ArrowRight'
          ? Math.min(starts.length - 1, idx + 1)
          : Math.max(0, idx - 1);
        if (nextIdx !== idx || e.key === 'ArrowLeft') {
          e.preventDefault();
          getEngine()?.seekStoryTime?.((starts[nextIdx] || 0) * totalSec + 0.05);
        }
        return;
      }
      if (e.key === 'Escape') {
        if (screen === 'story') {
          if (storyState.paused) {
            getEngine()?.resumeStoryMode?.();
          } else {
            getEngine()?.pauseStoryMode?.();
          }
          return;
        }
        if (screen === 'playing' && !hudState.gameResult) {
          setIsPaused((prev) => !prev);
        } else if (screen === 'settings') {
          setScreen('menu');
        } else if (screen === 'gallery' || screen === 'collection' || screen === 'credits') {
          setScreen('menu');
        }
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [
    screen,
    storyState.paused,
    storyState.phase,
    storyState.sceneIndex,
    storyState.chapterStarts,
    hudState.gameResult
  ]);

  // Handlers
  const handleUpdateMatchConfig = useCallback((patch: Partial<MatchConfig>) => {
    setMatchConfig((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleUpdateGlobalSettings = useCallback((patch: Partial<GlobalSettings>) => {
    setGlobalSettings((prev) => ({ ...prev, ...patch }));
  }, []);

  const handleResetGlobalSettings = useCallback(() => {
    setGlobalSettings({ ...DEFAULT_GLOBAL_SETTINGS });
  }, []);

  const handlePreviewAppearance = useCallback((partial: Partial<MatchConfig>) => {
    getEngine()?.previewAppearance?.(partial);
  }, []);

  const handleEnableAmbience = useCallback(() => {
    soundEngine.startAmbientAudio();
    getEngine()?.startAmbientAudio?.();
  }, []);

  const clearAnimusVeil = useCallback(() => {
    if (animusClearTimerRef.current !== null) {
      window.clearTimeout(animusClearTimerRef.current);
      animusClearTimerRef.current = null;
    }
    setAnimusState((prev) => (prev.triggerKey === 0 ? prev : { ...prev, triggerKey: 0 }));
  }, []);

  const triggerAnimusTransition = useCallback(
    (kind: AnimusTransitionKind = 'shard_wipe', angleDeg = 42, durationMs = 520) => {
      if (animusClearTimerRef.current !== null) {
        window.clearTimeout(animusClearTimerRef.current);
        animusClearTimerRef.current = null;
      }
      if (!globalSettings.muted && globalSettings.cinematicAudioEnabled !== false) {
        soundEngine.playAnimusTransitionCue(kind);
      }
      const nextKey = Date.now() + Math.floor(Math.random() * 1000);
      setAnimusState({ triggerKey: nextKey, kind, angleDeg, durationMs });
      const safeWait = (globalSettings.reducedMotion ? 240 : durationMs) + 120;
      animusClearTimerRef.current = window.setTimeout(() => {
        animusClearTimerRef.current = null;
        setAnimusState((prev) => (prev.triggerKey === nextKey ? { ...prev, triggerKey: 0 } : prev));
      }, safeWait);
    },
    [globalSettings.muted, globalSettings.cinematicAudioEnabled, globalSettings.reducedMotion]
  );

  useEffect(() => {
    triggerAnimusTransitionRef.current = triggerAnimusTransition;
  }, [triggerAnimusTransition]);

  useEffect(() => {
    return () => {
      if (animusClearTimerRef.current !== null) {
        window.clearTimeout(animusClearTimerRef.current);
      }
    };
  }, []);

  // Launch the complete 11-scene Opening Story returning to Main Menu
  const handleLaunchOpeningStory = useCallback(() => {
    clearAnimusVeil();
    document.body.classList.remove('cinematic-ui-hidden');
    setResultDismissed(false);
    setCeasefireActive(false);
    setCeasefireCompleted(false);
    setIsPaused(false);
    setCameraMenuOpen(false);
    setStoryState({
      active: true,
      paused: false,
      phase: 'opening',
      sceneIndex: 1,
      totalScenes: OPENING_SCENES.length,
      sceneTitle: OPENING_SCENES[0].title,
      chapterNumeral: OPENING_SCENES[0].chapterNumeral,
      caption: null,
      progress: 0,
      fadeOpacity: 0,
      destination: 'menu'
    });
    setScreen('story');
    getEngine()?.startStoryMode?.(matchConfig, {
      destination: 'menu',
      reducedCamera: Boolean(globalSettings.reducedCinematicCamera || globalSettings.reduceCameraShake),
      reducedEffects: Boolean(globalSettings.reducedVisualEffects),
      cinematicAudio: globalSettings.cinematicAudioEnabled !== false,
      torchIntensity: globalSettings.storyTorchIntensity,
      lightingPreset: globalSettings.storyLightingPreset
    });
  }, [
    matchConfig,
    globalSettings.reducedCinematicCamera,
    globalSettings.reduceCameraShake,
    globalSettings.reducedVisualEffects,
    globalSettings.cinematicAudioEnabled,
    globalSettings.storyTorchIntensity,
    globalSettings.storyLightingPreset
  ]);

  const handleStoryTorchIntensityChange = useCallback((intensity: number) => {
    const clamped = Math.max(0.25, Math.min(2.0, intensity));
    getEngine()?.setStoryTorchIntensity?.(clamped);
    setGlobalSettings((prev) => ({ ...prev, storyTorchIntensity: clamped }));
  }, []);

  const handleStoryLightingPresetChange = useCallback((preset: StoryLightingPreset) => {
    getEngine()?.setStoryLightingPreset?.(preset);
    setGlobalSettings((prev) => ({ ...prev, storyLightingPreset: preset }));
  }, []);

  // Splash Screen auto-completion: automatically launch Opening Story if enabled, else Main Menu
  const handleSplashComplete = useCallback(() => {
    soundEngine.startAmbientAudio();
    if (globalSettings.enableStoryIntro) {
      handleLaunchOpeningStory();
    } else {
      triggerAnimusTransition('blade_slash', 42, 540);
      setScreen('menu');
    }
  }, [globalSettings.enableStoryIntro, handleLaunchOpeningStory, triggerAnimusTransition]);

  // New Game Wizard Stage 08 -> Launch directly into live play without returning to Story Mode
  const handleStartNewMatch = useCallback(() => {
    document.body.classList.remove('cinematic-ui-hidden');
    clearSavedMatch();
    setSavedMatch(null);
    setResultDismissed(false);
    setCeasefireActive(false);
    setCeasefireCompleted(false);
    setOpeningBannerDismissed(false);
    timedCeasefireTriggeredRef.current = false;
    setIsPaused(false);
    setCameraMenuOpen(false);
    setActiveCamPreset('player');
    setMatchElapsedSec(0);
    const effectiveConfig: MatchConfig = {
      ...matchConfig,
      playOpeningStory: false,
      showLegalHighlights: matchConfig.showLegalHighlights && globalSettings.showLegalIndicators,
      showLatinCoordinates: matchConfig.showLatinCoordinates && globalSettings.showBoardCoordinates
    };

    triggerAnimusTransition('fade_dissolve', 0, 320);
    getEngine()?.applyMatchConfig?.(effectiveConfig, { startFreshMatch: true });
    setScreen('playing');
  }, [
    matchConfig,
    globalSettings.showLegalIndicators,
    globalSettings.showBoardCoordinates,
    triggerAnimusTransition
  ]);

  const handleWatchStoryNow = handleLaunchOpeningStory;

  const handleToggleStoryPause = useCallback(() => {
    if (storyState.paused) {
      getEngine()?.resumeStoryMode?.();
    } else {
      getEngine()?.pauseStoryMode?.();
    }
  }, [storyState.paused]);

  const handleRestartStory = useCallback(() => {
    getEngine()?.restartStoryMode?.();
  }, []);

  const handleSkipStory = useCallback(() => {
    lastStorySkipAtRef.current = performance.now();
    triggerAnimusTransition('fade_dissolve', 0, 320);
    getEngine()?.skipStoryMode?.();
  }, [triggerAnimusTransition]);

  const handleSeekStoryProgress = useCallback(
    (progress01: number) => {
      const clamped = Math.max(0, Math.min(0.999, progress01));
      const totalSec =
        storyState.phase === 'ceasefire' ? CEASEFIRE_TOTAL_DURATION : STORY_TOTAL_DURATION;
      getEngine()?.seekStoryTime?.(clamped * totalSec);
    },
    [storyState.phase]
  );

  const handleContinueGame = useCallback(() => {
    if (!savedMatch) return;
    document.body.classList.remove('cinematic-ui-hidden');
    setMatchConfig(savedMatch.config);
    setMatchElapsedSec(savedMatch.elapsedSeconds || 0);
    setResultDismissed(false);
    setIsPaused(false);
    setCameraMenuOpen(false);
    setActiveCamPreset('player');
    triggerAnimusTransition('synchronization', 42, 580);
    const restored = getEngine()?.restoreSavedMatch?.(savedMatch);
    if (restored) {
      setScreen('playing');
    }
  }, [savedMatch, triggerAnimusTransition]);

  const handleRestartMatch = useCallback(() => {
    document.body.classList.remove('cinematic-ui-hidden');
    clearSavedMatch();
    setSavedMatch(null);
    setResultDismissed(false);
    setCeasefireActive(false);
    setCeasefireCompleted(false);
    setOpeningBannerDismissed(false);
    timedCeasefireTriggeredRef.current = false;
    setIsPaused(false);
    setCameraMenuOpen(false);
    setMatchElapsedSec(0);
    setActiveCamPreset('player');
    triggerAnimusTransition('shard_wipe', 42, 480);
    getEngine()?.applyMatchConfig?.(matchConfig, { startFreshMatch: true });
  }, [matchConfig, triggerAnimusTransition]);

  const handleReturnToMenuFromGame = useCallback(() => {
    document.body.classList.remove('cinematic-ui-hidden');
    if (!hudState.gameOver && hudState.sanHistory.length > 0) {
      const snap = getEngine()?.exportSavedMatch?.(matchConfig, matchElapsedSec);
      if (snap) {
        saveSavedMatch(snap);
        setSavedMatch(snap);
      }
    }
    triggerAnimusTransition('blade_slash', -42, 520);
    setIsPaused(false);
    setCameraMenuOpen(false);
    setScreen('menu');
  }, [hudState.gameOver, hudState.sanHistory.length, matchConfig, matchElapsedSec, triggerAnimusTransition]);

  const handleOpenSettingsFromMenu = useCallback(() => {
    setScreen('settings');
  }, []);

  const handleBackFromSettings = useCallback(() => {
    setScreen('menu');
  }, []);

  const handleOpenNewGameWizard = useCallback(() => {
    setMatchConfig((prev) => ({
      ...prev,
      slowMoCaptureCam: prev.slowMoCaptureCam ?? globalSettings.defaultSlowMoCam
    }));
    setWizardStage(1);
    setScreen('wizard');
  }, [globalSettings.defaultSlowMoCam]);

  const handleStartWithRealmFromGallery = useCallback((realmId: RealmId) => {
    setMatchConfig((prev) => ({ ...prev, realmId }));
    setWizardStage(1);
    setScreen('wizard');
  }, []);

  const handlePreviewRealm = useCallback((realmId: RealmId) => {
    setMatchConfig((prev) => ({ ...prev, realmId }));
    getEngine()?.setRealm?.(realmId);
  }, []);

  const handleFocusPiece = useCallback((pieceType: string) => {
    getEngine()?.focusPieceShowcase?.(pieceType);
  }, []);

  const handleRestoreUI = useCallback(() => {
    const api = getEngine();
    if (api?.toggleUI) {
      api.toggleUI(false);
    } else {
      document.body.classList.remove('cinematic-ui-hidden');
    }
  }, []);

  const handleCamPreset = useCallback((preset: 'player' | 'top' | 'side' | 'wide') => {
    setActiveCamPreset(preset);
    getEngine()?.setCameraPreset?.(preset);
  }, []);

  const handleSwitchSide = useCallback(() => {
    const nextSide = hudState.playerColor === 'w' ? 'b' : 'w';
    getEngine()?.setPlayerSide?.(nextSide);
  }, [hudState.playerColor]);

  // Derived Gameplay Metadata
  const activeRealm = SANCTUM_REALMS[hudState.realmId] ?? SANCTUM_REALMS.obsidian;
  const whiteLabel = (matchConfig.whitePlayerName || '').trim() || 'White';
  const blackLabel =
    matchConfig.gameMode === 'single'
      ? (matchConfig.blackPlayerName || '').trim() ||
        (matchConfig.aiDifficulty === 'grandmaster'
          ? 'Master AI'
          : matchConfig.aiDifficulty === 'novice'
            ? 'Novice AI'
            : 'Tactician AI')
      : (matchConfig.blackPlayerName || '').trim() || 'Black';

  const isPlaying = screen === 'playing';
  const activeTurnName = hudState.currentTurn === 'w' ? whiteLabel : blackLabel;
  const isAiTurn =
    matchConfig.gameMode === 'single' &&
    hudState.aiDifficulty !== 'local2p' &&
    hudState.currentTurn !== hudState.playerColor &&
    !hudState.gameOver;
  const hasTimerLimit = typeof matchConfig.matchDurationMinutes === 'number' && matchConfig.matchDurationMinutes > 0;
  const remainingSec = hasTimerLimit
    ? Math.max(0, matchConfig.matchDurationMinutes * 60 - matchElapsedSec)
    : 0;
  const isLowTime = hasTimerLimit && remainingSec <= 60 && !hudState.gameOver;
  const showOpeningCommandBanner =
    isPlaying && hudState.moveCount === 0 && !hudState.gameOver && !openingBannerDismissed;

  return (
    <>
      {/* Replicated Exact Trinity Orb Guard Initial Asset Loader */}
      <div id="loading-overlay">
        <TrinitySplashArtwork
          barId="loader-bar"
          textId="loader-text"
          statusText="INITIALIZING SYSTEM..."
          reducedMotion={globalSettings.reducedMotion}
        />
      </div>

      {/* Persistent Live 3D WebGL Viewport */}
      <div id="canvas-container"></div>

      {/* Screen 01 — Timed Flash / Splash Screen (transitions automatically into Opening Story or Main Menu) */}
      {screen === 'intro' && (
        <IntroScreen
          assetsReady={assetsReady}
          willLaunchStory={globalSettings.enableStoryIntro}
          onComplete={handleSplashComplete}
          onEnableAmbience={handleEnableAmbience}
          reducedMotion={globalSettings.reducedMotion}
        />
      )}

      {/* Screen 02 — Main Menu */}
      {screen === 'menu' && (
        <MainMenuScreen
          savedMatch={savedMatch}
          onContinueGame={handleContinueGame}
          onNewGame={handleOpenNewGameWizard}
          onWatchStory={handleWatchStoryNow}
          onNavigate={(target) => {
            if (target === 'settings') {
              handleOpenSettingsFromMenu();
            } else {
              setScreen(target);
            }
          }}
        />
      )}

      {/* Screen 03 — Sequential 8-Stage New Game Wizard */}
      {screen === 'wizard' && (
        <NewGameWizard
          stage={wizardStage}
          config={matchConfig}
          onStageChange={setWizardStage}
          onUpdateConfig={handleUpdateMatchConfig}
          onPreviewAppearance={handlePreviewAppearance}
          onCancel={() => setScreen('menu')}
          onStartMatch={handleStartNewMatch}
        />
      )}

      {/* Screen 04 — Realm Gallery */}
      {screen === 'gallery' && (
        <RealmGalleryScreen
          activeRealmId={matchConfig.realmId}
          onPreviewRealm={handlePreviewRealm}
          onStartWithRealm={handleStartWithRealmFromGallery}
          onBack={() => setScreen('menu')}
        />
      )}

      {/* Screen 05 — Chess Collection */}
      {screen === 'collection' && (
        <ChessCollectionScreen
          onFocusPiece={handleFocusPiece}
          onBack={() => setScreen('menu')}
        />
      )}

      {/* Screen 06 — Consolidated Options (Menu Entry) */}
      {screen === 'settings' && (
        <SettingsScreen
          settings={globalSettings}
          matchConfig={matchConfig}
          onUpdateSettings={handleUpdateGlobalSettings}
          onUpdateMatchConfig={handleUpdateMatchConfig}
          onPreviewAppearance={handlePreviewAppearance}
          onResetDefaults={handleResetGlobalSettings}
          onWatchStory={handleWatchStoryNow}
          onBack={handleBackFromSettings}
        />
      )}

      {/* Screen 07 — Credits */}
      {screen === 'credits' && <CreditsScreen onBack={() => setScreen('menu')} />}

      {/* Phase 02 — Automatic Opening Story & Story / Chronicles Replay */}
      {screen === 'story' && (
        <StoryOverlay
          storyState={storyState}
          allowSkip={globalSettings.allowStorySkip}
          torchIntensity={globalSettings.storyTorchIntensity}
          lightingPreset={globalSettings.storyLightingPreset}
          onTorchIntensityChange={handleStoryTorchIntensityChange}
          onLightingPresetChange={handleStoryLightingPresetChange}
          onTogglePause={handleToggleStoryPause}
          onRestart={handleRestartStory}
          onSkip={handleSkipStory}
          onSeekProgress={handleSeekStoryProgress}
          onUnlockAudio={handleEnableAmbience}
        />
      )}

      {/* Screen 08 — Restrained Fallen Kingdom Gameplay HUD */}
      <div
        className={`wc-gameplay-hud ${isPlaying ? 'visible' : 'hidden'} ${globalSettings.compactHudLayout ? 'wc-hud-compact' : ''}`}
        aria-hidden={!isPlaying}
      >
        <button
          type="button"
          className="hud-btn mobile-only-restore-ui"
          id="btn-mobile-show-ui"
          onClick={handleRestoreUI}
          title="Show HUD Controls"
        >
          Show UI
        </button>

        {/* Top Bar: Compact Dark-Metal Player/Turn Status Plate + Single Options Trigger */}
        <header id="hud-top" className="wc-hud-bar">
          <div className="wc-hud-match-info" id="hud-left">
            <div
              className={`wc-turn-plate ${hudState.inCheck && !hudState.gameOver ? 'in-check' : ''}`}
              id="status-pill"
            >
              <div className="wc-heraldic-mark" aria-hidden="true">
                <svg className="wc-heraldic-crest-svg" viewBox="0 0 24 24">
                  <path
                    d="M12 2.2 19 5.4v6.2c0 4.6-2.9 8.6-7 10.2-4.1-1.6-7-5.6-7-10.2V5.4L12 2.2Z"
                    fill="none"
                    stroke="currentColor"
                    strokeWidth="1.4"
                  />
                  <path d="M8.5 14.2 10 9.2l2 2 2-2 1.5 5H8.5Z" fill="currentColor" />
                </svg>
                <span
                  className={`turn-dot ${hudState.currentTurn === 'b' ? 'black' : ''}`}
                  id="turn-dot"
                />
              </div>

              <div className="wc-turn-copy">
                <div className="wc-turn-title-row">
                  <span className="wc-turn-primary" id="turn-text">
                    {hudState.gameOver
                      ? hudState.gameResult?.reason === 'timed_ceasefire'
                        ? 'Ceasefire · Accord Declared'
                        : hudState.gameResult?.reason === 'stalemate'
                          ? 'Stalemate · Draw'
                          : `Checkmate · ${hudState.gameResult?.winnerColor === 'w' ? whiteLabel : blackLabel}`
                      : hudState.inCheck
                        ? `${activeTurnName} in Check`
                        : isAiTurn
                          ? `${activeTurnName} Thinking`
                          : `${activeTurnName} to Move`}
                  </span>
                  {hudState.inCheck && !hudState.gameOver && (
                    <span className="wc-status-tag wc-status-check">Check</span>
                  )}
                </div>

                <div className="wc-turn-sub-row" id="mode-badge">
                  <span className={hudState.currentTurn === 'w' && !hudState.gameOver ? 'wc-team-active' : ''}>
                    ♔ {whiteLabel}
                  </span>
                  <span className="wc-realm-sep" aria-hidden="true">vs</span>
                  <span className={hudState.currentTurn === 'b' && !hudState.gameOver ? 'wc-team-active' : ''}>
                    ♚ {blackLabel}
                  </span>
                  <span className="wc-realm-sep" aria-hidden="true">·</span>
                  <span className={`wc-clock-readout ${isLowTime ? 'low' : ''}`} id="match-countdown">
                    {hasTimerLimit ? `${formatClock(remainingSec)} left` : formatClock(matchElapsedSec)}
                  </span>
                </div>
              </div>
            </div>
          </div>

          <div className="wc-hud-actions" id="hud-right">
            {hudState.gameResult && resultDismissed && (
              <button
                type="button"
                className="hud-btn wc-btn-gold-inline"
                onClick={() => setResultDismissed(false)}
              >
                Summary
              </button>
            )}

            <button
              type="button"
              className="hud-btn wc-btn-options"
              id="btn-options"
              onClick={() => setIsPaused(true)}
              title="Open Options [Esc]"
            >
              <svg className="wc-hud-icon" viewBox="0 0 16 16" aria-hidden="true">
                <path
                  d="M2.5 4.2h11M2.5 8h11M2.5 11.8h11"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="1.5"
                  strokeLinecap="round"
                />
                <circle cx="5.4" cy="4.2" r="1.2" fill="currentColor" />
                <circle cx="10.6" cy="8" r="1.2" fill="currentColor" />
                <circle cx="6.6" cy="11.8" r="1.2" fill="currentColor" />
              </svg>
              <span>Options</span>
            </button>
          </div>
        </header>

        {/* Pre-First-Move Commander Directive Banner (Dismisses on first move or Engage) */}
        {showOpeningCommandBanner && (
          <div
            className="wc-war-command-banner"
            id="war-command-banner"
            role="status"
            aria-live="polite"
          >
            <div className="wc-war-command-copy">
              <span className="wc-war-command-eyebrow">Royal Battlefield Directive · {activeRealm.name}</span>
              <p className="wc-war-command-text">{EXACT_STORY_COPY.gameplayOpeningCommand}</p>
            </div>
            <button
              type="button"
              className="wc-war-command-dismiss"
              onClick={() => setOpeningBannerDismissed(true)}
              aria-label="Dismiss Royal Directive"
            >
              Engage
            </button>
          </div>
        )}

        {/* Bottom-Right Compact Camera Selector (Collapsible on Mobile Landscape) */}
        <footer id="hud-bottom" className="wc-hud-bottom wc-hud-bottom-end">
          <div
            className={`wc-cam-dock ${cameraMenuOpen ? 'open' : ''} ${globalSettings.showControlsHint ? '' : 'wc-hidden-pref'}`}
          >
            <button
              type="button"
              className={`hud-btn wc-cam-collapse-btn ${cameraMenuOpen ? 'active' : ''}`}
              id="btn-cam-collapse"
              aria-expanded={cameraMenuOpen}
              aria-controls="controls-hint"
              onClick={() => setCameraMenuOpen((prev) => !prev)}
            >
              <svg className="wc-hud-icon wc-hud-icon-sm" viewBox="0 0 16 16" aria-hidden="true">
                <rect x="2" y="4.2" width="8.5" height="7.6" rx="1.2" fill="none" stroke="currentColor" strokeWidth="1.4" />
                <path d="M10.5 6.8 13.8 5v6l-3.3-1.8Z" fill="none" stroke="currentColor" strokeWidth="1.4" strokeLinejoin="round" />
              </svg>
              <span>Camera</span>
            </button>

            <div className={`wc-cam-bar ${cameraMenuOpen ? 'mobile-expanded' : ''}`} id="controls-hint">
              <button
                type="button"
                className={`wc-cam-btn ${activeCamPreset === 'player' ? 'active' : ''}`}
                id="btn-cam-player"
                onClick={() => {
                  handleCamPreset('player');
                  setCameraMenuOpen(false);
                }}
              >
                <span>Player View</span>
              </button>
              <button
                type="button"
                className={`wc-cam-btn ${activeCamPreset === 'top' ? 'active' : ''}`}
                id="btn-cam-top"
                onClick={() => {
                  handleCamPreset('top');
                  setCameraMenuOpen(false);
                }}
              >
                <span>Overhead</span>
              </button>
              <button
                type="button"
                className={`wc-cam-btn ${activeCamPreset === 'side' ? 'active' : ''}`}
                id="btn-cam-side"
                onClick={() => {
                  handleCamPreset('side');
                  setCameraMenuOpen(false);
                }}
              >
                <span>Side Angle</span>
              </button>
              <button
                type="button"
                className={`wc-cam-btn ${activeCamPreset === 'wide' ? 'active' : ''}`}
                id="btn-cam-wide"
                onClick={() => {
                  handleCamPreset('wide');
                  setCameraMenuOpen(false);
                }}
              >
                <span>Great Hall</span>
              </button>
            </div>
          </div>
        </footer>
      </div>

      {/* Consolidated 8-Section Options Interface during Active Play */}
      {isPlaying && isPaused && !hudState.gameResult && (
        <OptionsModal
          mode="gameplay"
          initialSection="match"
          settings={globalSettings}
          matchConfig={matchConfig}
          hudState={hudState}
          elapsedSeconds={matchElapsedSec}
          activeCamPreset={activeCamPreset}
          onUpdateSettings={handleUpdateGlobalSettings}
          onUpdateMatchConfig={handleUpdateMatchConfig}
          onPreviewAppearance={handlePreviewAppearance}
          onResetDefaults={handleResetGlobalSettings}
          onClose={() => setIsPaused(false)}
          onWatchStory={handleWatchStoryNow}
          onCamPreset={handleCamPreset}
          onUndoMove={() => getEngine()?.undoLastMove?.()}
          onHintMove={() => getEngine()?.showTacticalHint?.()}
          onSwitchSide={handleSwitchSide}
          onTriggerAiMove={() => getEngine()?.triggerAIMoveNow?.()}
          onToggleSlowMo={() => getEngine()?.toggleSlowMoCaptureCam?.()}
          onToggleHudVisibility={() => getEngine()?.toggleUI?.()}
          onRestartMatch={handleRestartMatch}
          onReturnToMenu={handleReturnToMenuFromGame}
        />
      )}

      {/* Dedicated Match Result Screens (Revealed cleanly after ceasefire resolution completes or skips) */}
      {isPlaying && hudState.gameResult && !resultDismissed && !ceasefireActive && ceasefireCompleted && (
        <MatchResultOverlay
          result={hudState.gameResult}
          hudState={hudState}
          matchConfig={matchConfig}
          elapsedSeconds={matchElapsedSec}
          onRematch={handleRestartMatch}
          onReplayKingFall={() => {
            setResultDismissed(true);
            getEngine()?.triggerCheckmateSequence?.(
              hudState.gameResult?.defeatedColor || undefined,
              hudState.gameResult?.winnerColor || undefined,
              true
            );
          }}
          onInspectBoard={() => setResultDismissed(true)}
          onReturnToMenu={handleReturnToMenuFromGame}
        />
      )}

      {/* Global Assassin's Creed / Animus Screen Transition Veil */}
      <AnimusTransitionVeil
        triggerKey={animusState.triggerKey}
        durationMs={animusState.durationMs}
        kind={animusState.kind}
        angleDeg={animusState.angleDeg}
        reducedMotion={globalSettings.reducedMotion}
        onComplete={clearAnimusVeil}
      />
    </>
  );
}
