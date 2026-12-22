import { useEffect, useRef, useState } from 'react';
import { TrinitySplashArtwork } from './TrinitySplashArtwork';

interface IntroScreenProps {
  assetsReady: boolean;
  willLaunchStory: boolean;
  onComplete: () => void;
  onEnableAmbience: () => void;
  reducedMotion: boolean;
}

export function IntroScreen({
  assetsReady,
  willLaunchStory,
  onComplete,
  onEnableAmbience,
  reducedMotion,
}: IntroScreenProps) {
  const [stage, setStage] = useState<'reveal' | 'ready' | 'exiting'>(
    reducedMotion ? 'ready' : 'reveal'
  );
  const [fillPct, setFillPct] = useState(assetsReady ? 68 : 28);
  const completedRef = useRef(false);

  const finishSplash = (immediate = false) => {
    if (completedRef.current) return;
    completedRef.current = true;
    onEnableAmbience();
    if (immediate || reducedMotion) {
      onComplete();
      return;
    }
    setStage('exiting');
    window.setTimeout(() => {
      onComplete();
    }, 440);
  };

  useEffect(() => {
    if (reducedMotion) {
      setStage('ready');
      return;
    }
    const revealTimer = window.setTimeout(() => setStage('ready'), 420);
    return () => window.clearTimeout(revealTimer);
  }, [reducedMotion]);

  // Animate the luminous gold comet progress bar smoothly across the splash duration
  useEffect(() => {
    if (!assetsReady) {
      setFillPct(42);
      return;
    }
    setFillPct(62);
    const t1 = window.setTimeout(() => setFillPct(86), 240);
    const t2 = window.setTimeout(() => setFillPct(100), 780);
    return () => {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
    };
  }, [assetsReady]);

  // Automatically transition from Splash Screen -> Opening Story (or Main Menu if disabled) once assets are loaded
  useEffect(() => {
    if (!assetsReady) return;
    const autoDelay = reducedMotion ? 950 : 1850;
    const timer = window.setTimeout(() => {
      finishSplash(false);
    }, autoDelay);
    return () => window.clearTimeout(timer);
  }, [assetsReady, reducedMotion]);

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      if (e.key === 'Enter' || e.key === ' ' || e.key === 'Escape') {
        e.preventDefault();
        finishSplash(true);
      }
    };
    window.addEventListener('keydown', handleKey);
    return () => window.removeEventListener('keydown', handleKey);
  }, []);

  const statusText = !assetsReady
    ? 'INITIALIZING SYSTEM...'
    : willLaunchStory
      ? 'INITIALIZING CHRONICLE...'
      : 'SYSTEM READY...';

  return (
    <div
      className={`wc-intro-screen wc-intro-${stage}`}
      role="region"
      aria-label="Trinity Orb Guard Splash Screen"
      onClick={() => finishSplash(false)}
    >
      <TrinitySplashArtwork
        progressPct={fillPct}
        statusText={statusText}
        hintText="Tap anywhere or press Space to continue"
        reducedMotion={reducedMotion}
      />
    </div>
  );
}
