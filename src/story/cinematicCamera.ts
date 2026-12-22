import * as THREE from 'three';

export type EasingName =
  | 'linear'
  | 'easeInCubic'
  | 'easeOutCubic'
  | 'easeInOutCubic'
  | 'easeOutExpo'
  | 'easeInExpo'
  | 'easeInOutQuint'
  | 'whipPan'
  | 'dramaticPull';

export type CameraShotKind =
  | 'establishing'
  | 'crane'
  | 'dolly'
  | 'tracking'
  | 'orbital'
  | 'lowHero'
  | 'overShoulder'
  | 'extremeCloseUp'
  | 'whipPan';

export interface CameraShotSpec {
  id: string;
  kind: CameraShotKind;
  startTime: number;
  endTime: number;
  startPos: THREE.Vector3;
  midPos?: THREE.Vector3; // Optional quadratic Bezier control point for curved 3D flight
  endPos: THREE.Vector3;
  startTarget: THREE.Vector3;
  midTarget?: THREE.Vector3;
  endTarget: THREE.Vector3;
  startFov?: number;
  endFov?: number;
  easing?: EasingName;
  handheldAmp?: number; // Subtle organic camera breathing / footstep grit (0 = locked tripod)
  rollDeg?: number; // Subtle dramatic dutch tilt or whip-pan banking
  speedScale?: number; // Target narrative playback speed scale for speed ramping
  whipBlurMax?: number; // Max directional motion blur intensity (0..1) during whip pan
  dofBlurMax?: number; // Max edge depth-of-field blur (0..1) during rack focus / extreme close-ups
}

export interface OpticalLensState {
  whipBlur: number; // 0..1 directional horizontal motion blur streak
  whipDirection: -1 | 1;
  dofBlur: number; // 0..1 optical depth-of-field edge blur (rack focus)
  dofPullProgress: number; // 0..1 rack-focus sweep progress
  flashOpacity: number; // 0..1 controlled golden/white light burst
  barRetract: number; // 0..1 smooth letterbox retraction during Transition 08
  speedScale: number; // Active time-dilation speed ramp (0.2..1.4)
  cameraVelocity: THREE.Vector3;
}

export function evaluateEasing(name: EasingName | undefined, tRaw: number): number {
  const t = Math.max(0, Math.min(1, tRaw));
  switch (name) {
    case 'linear':
      return t;
    case 'easeInCubic':
      return t * t * t;
    case 'easeOutCubic':
      return 1 - Math.pow(1 - t, 3);
    case 'easeInOutCubic':
      return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2;
    case 'easeOutExpo':
      return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t);
    case 'easeInExpo':
      return t <= 0 ? 0 : Math.pow(2, 10 * t - 10);
    case 'easeInOutQuint':
      return t < 0.5 ? 16 * t * t * t * t * t : 1 - Math.pow(-2 * t + 2, 5) / 2;
    case 'whipPan': {
      // Explosive mid-acceleration with silky settle onto target subject
      const s = t < 0.5 ? 8 * t * t * t * t : 1 - Math.pow(-2 * t + 2, 4) / 2;
      return s;
    }
    case 'dramaticPull': {
      // Deliberate heroic hold at start, accelerating smoothly outward to reveal the full court
      return Math.pow(t, 1.85) * (3 - 2 * Math.pow(t, 1.15));
    }
    default:
      return t * t * (3 - 2 * t);
  }
}

function evalQuadratic(
  a: THREE.Vector3,
  mid: THREE.Vector3 | undefined,
  b: THREE.Vector3,
  u: number,
  out: THREE.Vector3
): THREE.Vector3 {
  if (!mid) {
    return out.lerpVectors(a, b, u);
  }
  const inv = 1 - u;
  out.set(
    inv * inv * a.x + 2 * inv * u * mid.x + u * u * b.x,
    inv * inv * a.y + 2 * inv * u * mid.y + u * u * b.y,
    inv * inv * a.z + 2 * inv * u * mid.z + u * u * b.z
  );
  return out;
}

/**
 * Dedicated AAA Cinematic Camera & Optical Lens Director.
 * Supports curved Bezier flight paths, whip pans, rack-focus cues, smooth speed ramping,
 * controlled handheld grit, footstep impact shakes, and dynamic FOV/roll choreography.
 */
export class CinematicCameraDirector {
  private readonly prevPos = new THREE.Vector3();
  private readonly currPos = new THREE.Vector3();
  private readonly currTarget = new THREE.Vector3();
  private readonly velocity = new THREE.Vector3();
  private shakeIntensity = 0;
  private currentSpeedScale = 1.0;

  public readonly lens: OpticalLensState = {
    whipBlur: 0,
    whipDirection: 1,
    dofBlur: 0,
    dofPullProgress: 0,
    flashOpacity: 0,
    barRetract: 0,
    speedScale: 1.0,
    cameraVelocity: this.velocity,
  };

  public reset(): void {
    this.shakeIntensity = 0;
    this.currentSpeedScale = 1.0;
    this.velocity.set(0, 0, 0);
    this.lens.whipBlur = 0;
    this.lens.dofBlur = 0;
    this.lens.dofPullProgress = 0;
    this.lens.flashOpacity = 0;
    this.lens.barRetract = 0;
    this.lens.speedScale = 1.0;
  }

  /**
   * Injects a subtle camera impact impulse (e.g. heavy armored footstep or shockwave blast).
   */
  public addImpactShake(amount: number): void {
    this.shakeIntensity = Math.min(0.28, this.shakeIntensity + amount);
  }

  /**
   * Smoothly interpolates speed-ramping scale so transitions between slow-mo and acceleration feel silky.
   */
  public updateSpeedRamp(targetScale: number, dt: number): number {
    const rate = targetScale < this.currentSpeedScale ? 4.8 : 3.2;
    const alpha = 1 - Math.exp(-Math.max(0.001, dt) * rate);
    this.currentSpeedScale += (targetScale - this.currentSpeedScale) * alpha;
    this.lens.speedScale = this.currentSpeedScale;
    return this.currentSpeedScale;
  }

  /**
   * Evaluates a structured CameraShotSpec and applies position, target, FOV, handheld micro-motion,
   * banking roll, and optical lens parameters to the Three.js PerspectiveCamera.
   */
  public applyShot(
    camera: THREE.PerspectiveCamera,
    shot: CameraShotSpec,
    timelineT: number,
    dt: number,
    options?: {
      whipDirection?: -1 | 1;
      dofPull?: number;
      flashOpacity?: number;
      barRetract?: number;
    }
  ): void {
    const dur = Math.max(0.001, shot.endTime - shot.startTime);
    const rawP = Math.max(0, Math.min(1, (timelineT - shot.startTime) / dur));
    const u = evaluateEasing(shot.easing ?? 'easeInOutCubic', rawP);

    this.prevPos.copy(camera.position);
    evalQuadratic(shot.startPos, shot.midPos, shot.endPos, u, this.currPos);
    evalQuadratic(shot.startTarget, shot.midTarget, shot.endTarget, u, this.currTarget);

    // Controlled organic handheld micro-breathing + damped impact tremor
    const amp = shot.handheldAmp ?? 0;
    if (amp > 0.0001 || this.shakeIntensity > 0.0005) {
      const hx =
        (Math.sin(timelineT * 2.7) * 0.6 + Math.sin(timelineT * 6.3) * 0.4) * amp +
        Math.sin(timelineT * 37.0) * this.shakeIntensity;
      const hy =
        (Math.cos(timelineT * 2.1) * 0.65 + Math.sin(timelineT * 5.1) * 0.35) * amp +
        Math.cos(timelineT * 43.0) * this.shakeIntensity * 0.85;
      const hz = Math.sin(timelineT * 1.9) * amp * 0.45;
      this.currPos.x += hx;
      this.currPos.y += hy;
      this.currPos.z += hz;
    }

    // Decay impact shake smoothly
    this.shakeIntensity *= Math.exp(-Math.max(0.001, dt) * 11.0);
    if (this.shakeIntensity < 0.0005) this.shakeIntensity = 0;

    camera.position.copy(this.currPos);

    // Smooth FOV transition
    const startFov = shot.startFov ?? 46;
    const endFov = shot.endFov ?? startFov;
    const nextFov = THREE.MathUtils.lerp(startFov, endFov, u);
    if (Math.abs(camera.fov - nextFov) > 0.02) {
      camera.fov = nextFov;
      camera.updateProjectionMatrix();
    }

    camera.lookAt(this.currTarget);

    // Subtle banking roll (e.g. during aerial swoops or whip pans)
    if (shot.rollDeg && Math.abs(shot.rollDeg) > 0.01) {
      const bankEnvelope = Math.sin(rawP * Math.PI);
      camera.rotateZ(THREE.MathUtils.degToRad(shot.rollDeg * bankEnvelope));
    }

    // Track camera spatial velocity for camera-reactive particles
    const safeDt = Math.max(0.008, dt);
    this.velocity.subVectors(camera.position, this.prevPos).divideScalar(safeDt);
    // Clamp spikes across physical scene swaps so particles stay cohesive
    if (this.velocity.lengthSq() > 400) {
      this.velocity.setLength(14);
    }

    // Optical whip-pan directional blur bell curve
    const whipPeak = Math.pow(Math.sin(rawP * Math.PI), 1.4);
    this.lens.whipBlur = (shot.whipBlurMax ?? 0) * whipPeak;
    this.lens.whipDirection = options?.whipDirection ?? 1;

    // Rack focus / edge depth-of-field blur
    const dofBase = shot.dofBlurMax ?? 0;
    this.lens.dofBlur = dofBase;
    this.lens.dofPullProgress = options?.dofPull ?? 0;
    this.lens.flashOpacity = options?.flashOpacity ?? 0;
    this.lens.barRetract = options?.barRetract ?? 0;
  }
}
