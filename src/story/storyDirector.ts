import * as THREE from 'three';
import {
  createRoyalCharacter,
  poseRoyalCharacter,
  promoteSpyToRoyalKnight,
  setCharacterOpacity,
  setCharacterTransformBlend,
  updateCharacterAnimation,
  type RoyalCharacterRig,
  type RoyalPieceType,
  type StoryPieceTemplates,
} from './royalCharacters';
import { createRoyalGoldMaterialSet } from './royalGoldMaterials';
import {
  STORY_LIGHTING_PRESETS,
  createRoyalChamber,
  createTwoKingdomsVista,
  type RoyalChamberRig,
  type TwoKingdomsVistaRig,
} from './royalChambers';
import {
  createAnimatedWarScroll,
  createCarrierPigeonRig,
  createKnightInsigniaRig,
  createPigeonMessageRig,
  setWarScrollUnfold,
  updateCarrierPigeon,
  updatePigeonMessageState,
  type CarrierPigeonRig,
  type KnightInsigniaRig,
  type PigeonMessageRig,
  type RoyalWarScrollRig,
} from './storyProps';
import {
  createBorderSpyEnvironment,
  createFlightCorridorEnvironment,
  createSunriseBattlefieldEnvironment,
  type BorderSpyEnvRig,
  type FlightCorridorRig,
  type SunriseBattlefieldRig,
} from './campaignEnvironments';
import {
  CEASEFIRE_CAPTIONS,
  CEASEFIRE_TOTAL_DURATION,
  OPENING_CAPTIONS,
  OPENING_SCENES,
  STORY_TOTAL_DURATION,
  getOpeningSceneForTime,
} from './storyTimeline';
import { CinematicCameraDirector, evaluateEasing, type CameraShotSpec } from './cinematicCamera';
import {
  createCircularGlowSpriteTexture,
  createSparkleStarSpriteTexture,
} from '../utils/particleSprites';
import type {
  AnimusTransitionKind,
  CeasefireSummary,
  StoryLightingPreset,
  StoryModePhase,
  StoryPlaybackOptions,
  StoryPlaybackState,
} from '../types/gameFlow';

export { STORY_TOTAL_DURATION, CEASEFIRE_TOTAL_DURATION };

export interface StoryEngineBridge {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  maxAniso: number;
  boardSquareSize?: number;
  getStoryPieceTemplates?: () => StoryPieceTemplates;
  setStoryEnvironment?: (active: boolean, envIntensity?: number) => void;
  soundEngine: {
    playWarHorns: () => void;
    playOrchestralSwell: (mood: 'low' | 'command' | 'march') => void;
    playParchmentUnfurl: () => void;
    playMarchStep: (heavy?: boolean) => void;
    playTransformationPulse: () => void;
    playSubBassImpact: (intensity?: number) => void;
    playWhipPanWhoosh: (direction?: -1 | 1) => void;
    playDoorGroanAndOpen: () => void;
    playArmorClank: (intensity?: number) => void;
    playWarDrumStrike: (accent?: boolean) => void;
    playTorchCrackleBurst: () => void;
    playRisingStrings: (durationSec?: number) => void;
    playHeraldryRevealCue: () => void;
    playAnimusTransitionCue?: (kind?: AnimusTransitionKind) => void;
    playPigeonWingFlap?: () => void;
    playQuillWrite?: () => void;
    playCeremonyChime?: () => void;
    playCeasefireResolution?: () => void;
  };
  setGreatHallVisible: (visible: boolean) => void;
  setLivePiecesPresentation: (visible: boolean, scaleFactor?: number) => void;
  setBrandRevealLighting?: (active: boolean, sweepT?: number) => void;
  getGameplayCameraPose: () => { pos: THREE.Vector3; lookAt: THREE.Vector3 };
  boardToWorld: (r: number, c: number) => THREE.Vector3;
  onStoryFinish: (destination: 'menu' | 'playing') => void;
  onCeasefireFinish?: (summary: CeasefireSummary) => void;
  restoreRealmEnvironment: () => void;
}

interface ChamberCast {
  king: RoyalCharacterRig;
  queen: RoyalCharacterRig;
  knights: [RoyalCharacterRig, RoyalCharacterRig];
  bishops: [RoyalCharacterRig, RoyalCharacterRig];
  rooks: [RoyalCharacterRig, RoyalCharacterRig];
  pawns: RoyalCharacterRig[];
  messenger: RoyalCharacterRig;
}

interface BattlefieldUnit {
  rig: RoyalCharacterRig;
  side: 'w' | 'b';
  row: number;
  col: number;
  fieldPos: THREE.Vector3;
  targetPos: THREE.Vector3;
  startPos: THREE.Vector3;
  targetRotY: number;
}

const BACK_RANK_ORDER: RoyalPieceType[] = [
  'rook',
  'knight',
  'bishop',
  'queen',
  'king',
  'bishop',
  'knight',
  'rook',
];

function smoothstep(edge0: number, edge1: number, x: number): number {
  const t = Math.max(0, Math.min(1, (x - edge0) / Math.max(0.0001, edge1 - edge0)));
  return t * t * (3 - 2 * t);
}

export class StoryDirector {
  private readonly bridge: StoryEngineBridge;
  private readonly camDirector = new CinematicCameraDirector();
  private built = false;
  private active = false;
  private paused = false;
  private phase: StoryModePhase = 'opening';
  private ceasefireSummary: CeasefireSummary | null = null;
  private elapsed = 0;
  private animTime = 0;
  private lastBroadcast = -1;
  private savedDefaultFov = 45;
  private destination: 'menu' | 'playing' = 'menu';
  private reducedCamera = false;
  private reducedEffects = false;
  private cinematicAudio = true;
  private torchIntensity = 1.0;
  private lightingPreset: StoryLightingPreset = 'cathedral_gold';
  private activeStage: 'vista' | 'chamber' | 'corridor' | 'border' | 'flight' | 'battlefield' | 'great_hall' =
    'vista';
  private readonly storyFog = new THREE.FogExp2(0x17100b, 0.015);
  private storyEnvActive = false;
  private lastStoryEnvIntensity = -1;
  private greatHallEnvReady = false;
  private shadersWarmed = false;
  private warmedStages = new Set<
    'vista' | 'whiteChamber' | 'blackChamber' | 'borderEnv' | 'flightEnv' | 'sunriseBattleEnv' | 'battlefield' | 'ceasefire'
  >();
  private manualSeekFade = 0;

  // Story 3D containers
  private storyRoot!: THREE.Group;
  private vista!: TwoKingdomsVistaRig;
  private whiteChamber!: RoyalChamberRig;
  private blackChamber!: RoyalChamberRig;
  private whiteCast!: ChamberCast;
  private blackCast!: ChamberCast;

  // New Spy, Camp, Flight & Sunrise/Ceasefire stages
  private borderEnv!: BorderSpyEnvRig;
  private flightEnv!: FlightCorridorRig;
  private sunriseBattleEnv!: SunriseBattlefieldRig;

  // Dedicated distinct story props & persistent Spy->Knight actor
  private warScroll!: RoyalWarScrollRig;
  private spyReportMsg!: PigeonMessageRig;
  private kingReplyMsg!: PigeonMessageRig;
  private pigeon!: CarrierPigeonRig;
  private knightInsignia!: KnightInsigniaRig;
  private spyRig!: RoyalCharacterRig;
  private campWitnessSoldier!: RoyalCharacterRig;
  private campKnightCommander!: RoyalCharacterRig;

  // Camera-reactive embers & dust
  private cameraVeilPoints!: THREE.Points;
  private cameraVeilOffsets!: Float32Array;
  private cameraVeilPositions!: Float32Array;
  private cameraVeilMat!: THREE.PointsMaterial;

  // 32 unified golden units + shockwave VFX
  private battlefieldGroup!: THREE.Group;
  private battlefieldUnits: BattlefieldUnit[] = [];
  private ceasefireSurrogatesGroup!: THREE.Group;
  private ceasefireWhiteRep!: RoyalCharacterRig;
  private ceasefireBlackRep!: RoyalCharacterRig;
  private ceasefireWhiteKing!: RoyalCharacterRig;
  private ceasefireBlackKing!: RoyalCharacterRig;
  private ceasefireExtraRigs: RoyalCharacterRig[] = [];

  private shockwaveRingPrimary!: THREE.Mesh;
  private shockwaveMatPrimary!: THREE.MeshBasicMaterial;
  private shockwaveRingSecondary!: THREE.Mesh;
  private shockwaveMatSecondary!: THREE.MeshBasicMaterial;
  private transformParticles!: THREE.Points;
  private transformParticlePos!: Float32Array;
  private transformParticleSeeds!: Float32Array;
  private transformParticleMat!: THREE.PointsMaterial;
  private transformFlashLight!: THREE.PointLight;

  private firedCues = new Set<string>();
  private marchStepTimer = 0;
  private warDrumTimer = 0;
  private spyPromoted = false;

  private latestState: StoryPlaybackState = {
    active: false,
    paused: false,
    phase: 'opening',
    sceneIndex: 1,
    totalScenes: OPENING_SCENES.length,
    sceneTitle: OPENING_SCENES[0].title,
    chapterNumeral: OPENING_SCENES[0].chapterNumeral,
    chapterStarts: OPENING_SCENES.map((s) => s.startTime / STORY_TOTAL_DURATION),
    caption: null,
    progress: 0,
    fadeOpacity: 0,
  };

  constructor(bridge: StoryEngineBridge) {
    this.bridge = bridge;
  }

  public isActive(): boolean {
    return this.active;
  }

  public isPaused(): boolean {
    return this.paused;
  }

  public getCurrentPhase(): StoryModePhase {
    return this.phase;
  }

  public getStateSnapshot(): StoryPlaybackState {
    return { ...this.latestState };
  }

  private ensureBuilt(): void {
    if (this.built) return;
    this.built = true;

    this.storyRoot = new THREE.Group();
    this.storyRoot.name = 'WizardChessStoryRoot';
    this.storyRoot.visible = false;
    this.bridge.scene.add(this.storyRoot);

    this.vista = createTwoKingdomsVista();
    this.vista.root.visible = false;
    this.storyRoot.add(this.vista.root);

    this.whiteChamber = createRoyalChamber('white', this.bridge.maxAniso);
    this.whiteChamber.root.visible = false;
    this.storyRoot.add(this.whiteChamber.root);

    this.blackChamber = createRoyalChamber('black', this.bridge.maxAniso);
    this.blackChamber.root.visible = false;
    this.storyRoot.add(this.blackChamber.root);

    this.borderEnv = createBorderSpyEnvironment();
    this.borderEnv.root.visible = false;
    this.storyRoot.add(this.borderEnv.root);

    this.flightEnv = createFlightCorridorEnvironment();
    this.flightEnv.root.visible = false;
    this.storyRoot.add(this.flightEnv.root);

    this.sunriseBattleEnv = createSunriseBattlefieldEnvironment();
    this.sunriseBattleEnv.root.visible = false;
    this.storyRoot.add(this.sunriseBattleEnv.root);

    this.whiteCast = this.populateChamberCast(this.whiteChamber, 10);
    this.blackCast = this.populateChamberCast(this.blackChamber, 40);

    const templates = this.bridge.getStoryPieceTemplates?.();
    const sharedGold = createRoyalGoldMaterialSet(this.bridge.maxAniso);

    // Distinct Opposing Spy character (retained cleanly through Scenes 02, 03, 06, 07, 08, 10)
    this.spyRig = createRoyalCharacter('pawn', 77, {
      templates,
      sharedMaterials: createRoyalGoldMaterialSet(this.bridge.maxAniso),
      maxAniso: this.bridge.maxAniso,
      withCape: false,
      withContactShadow: true,
      isSpy: true,
    });
    this.spyRig.root.visible = false;
    this.storyRoot.add(this.spyRig.root);

    this.campWitnessSoldier = createRoyalCharacter('pawn', 82, {
      templates,
      sharedMaterials: sharedGold,
      maxAniso: this.bridge.maxAniso,
      withContactShadow: true,
    });
    this.campWitnessSoldier.root.visible = false;
    this.storyRoot.add(this.campWitnessSoldier.root);

    this.campKnightCommander = createRoyalCharacter('knight', 85, {
      templates,
      sharedMaterials: sharedGold,
      maxAniso: this.bridge.maxAniso,
      withContactShadow: true,
    });
    this.campKnightCommander.root.visible = false;
    this.storyRoot.add(this.campKnightCommander.root);

    // Distinct Story Narrative Props
    this.warScroll = createAnimatedWarScroll(this.bridge.maxAniso);
    this.warScroll.root.visible = false;
    this.storyRoot.add(this.warScroll.root);

    this.spyReportMsg = createPigeonMessageRig('spy_report', this.bridge.maxAniso);
    this.spyReportMsg.root.visible = false;
    this.storyRoot.add(this.spyReportMsg.root);

    this.kingReplyMsg = createPigeonMessageRig('king_reply', this.bridge.maxAniso);
    this.kingReplyMsg.root.visible = false;
    this.storyRoot.add(this.kingReplyMsg.root);

    this.pigeon = createCarrierPigeonRig();
    this.pigeon.root.visible = false;
    this.storyRoot.add(this.pigeon.root);

    this.knightInsignia = createKnightInsigniaRig();
    this.knightInsignia.root.visible = false;
    this.storyRoot.add(this.knightInsignia.root);

    this.buildCameraReactiveParticles();
    this.buildBattlefieldArmy();
    this.buildCeasefireStageActors();
    this.warmupStoryShaders();
  }

  private warmupStoryShaders(): void {
    if (this.shadersWarmed) return;
    this.shadersWarmed = true;
    // Lightweight warmup of only the initial vista stage so Story Mode starts instantly without GPU compile freezes
    this.prewarmStage('vista');
  }

  private prewarmStage(
    stage:
      | 'vista'
      | 'whiteChamber'
      | 'blackChamber'
      | 'borderEnv'
      | 'flightEnv'
      | 'sunriseBattleEnv'
      | 'battlefield'
      | 'ceasefire'
  ): void {
    if (!this.built || this.warmedStages.has(stage)) return;
    this.warmedStages.add(stage);

    let target: THREE.Object3D | null = null;
    if (stage === 'vista') target = this.vista?.root ?? null;
    else if (stage === 'whiteChamber') target = this.whiteChamber?.root ?? null;
    else if (stage === 'blackChamber') target = this.blackChamber?.root ?? null;
    else if (stage === 'borderEnv') target = this.borderEnv?.root ?? null;
    else if (stage === 'flightEnv') target = this.flightEnv?.root ?? null;
    else if (stage === 'sunriseBattleEnv') target = this.sunriseBattleEnv?.root ?? null;
    else if (stage === 'battlefield') target = this.battlefieldGroup ?? null;
    else if (stage === 'ceasefire') target = this.ceasefireSurrogatesGroup ?? null;
    if (!target) return;

    try {
      const prevStory = this.storyRoot.visible;
      const prevTarget = target.visible;
      this.storyRoot.visible = true;
      target.visible = true;
      this.bridge.renderer.compile?.(target, this.bridge.camera);
      target.visible = prevTarget;
      this.storyRoot.visible = prevStory;
    } catch {
      // Safe fallback when renderer is mocked
    }
  }

  private maybePrewarmNextStage(t: number): void {
    if (t >= 0.85 && !this.warmedStages.has('whiteChamber')) {
      this.prewarmStage('whiteChamber');
      return;
    }
    if (t >= 7.5 && !this.warmedStages.has('borderEnv')) {
      this.prewarmStage('borderEnv');
      return;
    }
    if (t >= 16.5 && !this.warmedStages.has('flightEnv')) {
      this.prewarmStage('flightEnv');
      return;
    }
    if (t >= 25.5 && !this.warmedStages.has('blackChamber')) {
      this.prewarmStage('blackChamber');
      return;
    }
    if (t >= 87.5 && !this.warmedStages.has('sunriseBattleEnv')) {
      this.prewarmStage('sunriseBattleEnv');
      return;
    }
    if (t >= 90.5 && !this.warmedStages.has('battlefield')) {
      this.prewarmStage('battlefield');
    }
  }

  private hideAllStages(): void {
    this.vista.root.visible = false;
    this.whiteChamber.root.visible = false;
    this.blackChamber.root.visible = false;
    this.borderEnv.root.visible = false;
    this.flightEnv.root.visible = false;
    this.sunriseBattleEnv.root.visible = false;
    this.battlefieldGroup.visible = false;
    this.ceasefireSurrogatesGroup.visible = false;
    this.spyRig.root.visible = false;
    this.campWitnessSoldier.root.visible = false;
    this.campKnightCommander.root.visible = false;
    this.warScroll.root.visible = false;
    this.spyReportMsg.root.visible = false;
    this.kingReplyMsg.root.visible = false;
    this.pigeon.root.visible = false;
    this.knightInsignia.root.visible = false;
  }

  private populateChamberCast(chamber: RoyalChamberRig, seedOffset: number): ChamberCast {
    const templates = this.bridge.getStoryPieceTemplates?.();
    const chamberGoldMats = createRoyalGoldMaterialSet(this.bridge.maxAniso);
    const charOpts = {
      templates,
      sharedMaterials: chamberGoldMats,
      maxAniso: this.bridge.maxAniso,
      withCape: true,
      withContactShadow: true,
    };

    const king = createRoyalCharacter('king', seedOffset + 1, charOpts);
    const queen = createRoyalCharacter('queen', seedOffset + 2, charOpts);
    const knights: [RoyalCharacterRig, RoyalCharacterRig] = [
      createRoyalCharacter('knight', seedOffset + 3, charOpts),
      createRoyalCharacter('knight', seedOffset + 4, charOpts),
    ];
    const bishops: [RoyalCharacterRig, RoyalCharacterRig] = [
      createRoyalCharacter('bishop', seedOffset + 5, charOpts),
      createRoyalCharacter('bishop', seedOffset + 6, charOpts),
    ];
    const rooks: [RoyalCharacterRig, RoyalCharacterRig] = [
      createRoyalCharacter('rook', seedOffset + 7, charOpts),
      createRoyalCharacter('rook', seedOffset + 8, charOpts),
    ];
    const pawns: RoyalCharacterRig[] = chamber.pawnGuardSlots.map((_, idx) =>
      createRoyalCharacter('pawn', seedOffset + 10 + idx, charOpts)
    );
    const messenger = createRoyalCharacter('pawn', seedOffset + 25, charOpts);

    for (const c of [king, queen, ...knights, ...bishops, ...rooks, ...pawns, messenger]) {
      chamber.root.add(c.root);
    }

    return { king, queen, knights, bishops, rooks, pawns, messenger };
  }

  private buildCameraReactiveParticles(): void {
    const count = 150;
    this.cameraVeilOffsets = new Float32Array(count * 3);
    this.cameraVeilPositions = new Float32Array(count * 3);

    for (let i = 0; i < count; i++) {
      this.cameraVeilOffsets[i * 3 + 0] = (Math.random() - 0.5) * 14;
      this.cameraVeilOffsets[i * 3 + 1] = (Math.random() - 0.5) * 7.5;
      this.cameraVeilOffsets[i * 3 + 2] = (Math.random() - 0.5) * 14;
    }

    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(this.cameraVeilPositions, 3));
    const tex = createCircularGlowSpriteTexture(
      'rgba(255, 250, 224, 1.0)',
      'rgba(246, 198, 86, 0.72)',
      'rgba(240, 145, 35, 0.0)',
      128
    );
    this.cameraVeilMat = new THREE.PointsMaterial({
      size: 0.11,
      map: tex,
      transparent: true,
      opacity: 0.45,
      alphaTest: 0.008,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });

    this.cameraVeilPoints = new THREE.Points(geo, this.cameraVeilMat);
    this.cameraVeilPoints.frustumCulled = false;
    this.cameraVeilPoints.renderOrder = 6;
    this.storyRoot.add(this.cameraVeilPoints);
  }

  private updateCameraReactiveParticles(dt: number): void {
    const camPos = this.bridge.camera.position;
    const vel = this.camDirector.lens.cameraVelocity;
    const count = this.cameraVeilOffsets.length / 3;
    const glowScale = 0.35 + 0.45 * this.torchIntensity;
    this.cameraVeilMat.size = 0.08 + 0.055 * this.torchIntensity;
    this.cameraVeilMat.opacity = Math.min(0.6, glowScale) * (1 - this.camDirector.lens.barRetract);

    for (let i = 0; i < count; i++) {
      const ix = i * 3;
      let ox = this.cameraVeilOffsets[ix + 0] - vel.x * dt * 0.22 + Math.sin(this.animTime * 0.8 + i) * dt * 0.1;
      let oy = this.cameraVeilOffsets[ix + 1] - vel.y * dt * 0.2 + dt * (0.22 + (i % 4) * 0.05);
      let oz = this.cameraVeilOffsets[ix + 2] - vel.z * dt * 0.22;

      if (ox > 7) ox -= 14;
      if (ox < -7) ox += 14;
      if (oy > 3.75) oy -= 7.5;
      if (oy < -3.75) oy += 7.5;
      if (oz > 7) oz -= 14;
      if (oz < -7) oz += 14;

      this.cameraVeilOffsets[ix + 0] = ox;
      this.cameraVeilOffsets[ix + 1] = oy;
      this.cameraVeilOffsets[ix + 2] = oz;

      this.cameraVeilPositions[ix + 0] = camPos.x + ox;
      this.cameraVeilPositions[ix + 1] = camPos.y + oy;
      this.cameraVeilPositions[ix + 2] = camPos.z + oz;
    }
    (this.cameraVeilPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
  }

  private buildBattlefieldArmy(): void {
    this.battlefieldGroup = new THREE.Group();
    this.battlefieldGroup.name = 'StoryBattlefieldArmy';
    this.battlefieldGroup.visible = false;
    this.storyRoot.add(this.battlefieldGroup);

    const templates = this.bridge.getStoryPieceTemplates?.();
    const pieceScale = this.bridge.boardSquareSize ?? 0.34;
    const ringMatSets = {
      w: [
        createRoyalGoldMaterialSet(this.bridge.maxAniso),
        createRoyalGoldMaterialSet(this.bridge.maxAniso),
        createRoyalGoldMaterialSet(this.bridge.maxAniso),
        createRoyalGoldMaterialSet(this.bridge.maxAniso),
      ],
      b: [
        createRoyalGoldMaterialSet(this.bridge.maxAniso),
        createRoyalGoldMaterialSet(this.bridge.maxAniso),
        createRoyalGoldMaterialSet(this.bridge.maxAniso),
        createRoyalGoldMaterialSet(this.bridge.maxAniso),
      ],
    };

    const pickRingMaterials = (side: 'w' | 'b', targetPos: THREE.Vector3) => {
      const dist = Math.hypot(targetPos.x, targetPos.z);
      const ringIdx = dist < 0.72 ? 0 : dist < 1.06 ? 1 : dist < 1.38 ? 2 : 3;
      return ringMatSets[side][ringIdx];
    };

    const addSide = (side: 'w' | 'b') => {
      const backRow = side === 'w' ? 7 : 0;
      const pawnRow = side === 'w' ? 6 : 1;
      const facingY = side === 'w' ? Math.PI : 0;
      const approachDirZ = side === 'w' ? 1 : -1;

      for (let col = 0; col < 8; col++) {
        const type = BACK_RANK_ORDER[col];
        const targetPos = this.bridge.boardToWorld(backRow, col);
        const fieldPos = new THREE.Vector3(
          targetPos.x * 1.48,
          -0.02,
          targetPos.z * 1.52 + approachDirZ * 0.52
        );
        const startPos = fieldPos.clone().add(new THREE.Vector3(0, 0, approachDirZ * 2.4));
        const rig = createRoyalCharacter(type, (side === 'w' ? 100 : 200) + col, {
          templates,
          sharedMaterials: pickRingMaterials(side, targetPos),
          maxAniso: this.bridge.maxAniso,
          scaleOverride: pieceScale,
          withCape: false,
          withContactShadow: false,
          // Preserve Spy-Knight continuity on Black's g8 knight slot in the army line
          isSpy: side === 'b' && col === 6,
        });
        if (side === 'b' && col === 6) {
          promoteSpyToRoyalKnight(rig);
        }
        this.battlefieldGroup.add(rig.root);
        this.battlefieldUnits.push({
          rig,
          side,
          row: backRow,
          col,
          fieldPos,
          targetPos,
          startPos,
          targetRotY: facingY,
        });
      }

      for (let col = 0; col < 8; col++) {
        const targetPos = this.bridge.boardToWorld(pawnRow, col);
        const fieldPos = new THREE.Vector3(
          targetPos.x * 1.48,
          -0.02,
          targetPos.z * 1.52 + approachDirZ * 0.36
        );
        const startPos = fieldPos.clone().add(new THREE.Vector3(0, 0, approachDirZ * 2.1));
        const rig = createRoyalCharacter('pawn', (side === 'w' ? 130 : 230) + col, {
          templates,
          sharedMaterials: pickRingMaterials(side, targetPos),
          maxAniso: this.bridge.maxAniso,
          scaleOverride: pieceScale,
          withCape: false,
          withContactShadow: false,
        });
        this.battlefieldGroup.add(rig.root);
        this.battlefieldUnits.push({
          rig,
          side,
          row: pawnRow,
          col,
          fieldPos,
          targetPos,
          startPos,
          targetRotY: facingY,
        });
      }
    };

    addSide('w');
    addSide('b');

    const ringGeo1 = new THREE.RingGeometry(0.76, 1.0, 72);
    ringGeo1.rotateX(-Math.PI * 0.5);
    this.shockwaveMatPrimary = new THREE.MeshBasicMaterial({
      color: 0xffe07d,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shockwaveRingPrimary = new THREE.Mesh(ringGeo1, this.shockwaveMatPrimary);
    this.shockwaveRingPrimary.position.set(0, 0.795, 0);
    this.shockwaveRingPrimary.visible = false;
    this.battlefieldGroup.add(this.shockwaveRingPrimary);

    const ringGeo2 = new THREE.RingGeometry(0.88, 1.0, 72);
    ringGeo2.rotateX(-Math.PI * 0.5);
    this.shockwaveMatSecondary = new THREE.MeshBasicMaterial({
      color: 0xffb83c,
      transparent: true,
      opacity: 0,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      side: THREE.DoubleSide,
    });
    this.shockwaveRingSecondary = new THREE.Mesh(ringGeo2, this.shockwaveMatSecondary);
    this.shockwaveRingSecondary.position.set(0, 0.81, 0);
    this.shockwaveRingSecondary.visible = false;
    this.battlefieldGroup.add(this.shockwaveRingSecondary);

    this.transformFlashLight = new THREE.PointLight(0xffcf60, 0, 14, 1.35);
    this.transformFlashLight.position.set(0, 2.35, 0);
    this.battlefieldGroup.add(this.transformFlashLight);

    const count = 420;
    this.transformParticlePos = new Float32Array(count * 3);
    this.transformParticleSeeds = new Float32Array(count * 4);
    for (let i = 0; i < count; i++) {
      const unit = this.battlefieldUnits[i % this.battlefieldUnits.length];
      this.transformParticleSeeds[i * 4 + 0] = unit.targetPos.x + (Math.random() - 0.5) * 0.3;
      this.transformParticleSeeds[i * 4 + 1] = unit.targetPos.z + (Math.random() - 0.5) * 0.3;
      this.transformParticleSeeds[i * 4 + 2] = Math.random();
      this.transformParticleSeeds[i * 4 + 3] = 0.65 + Math.random() * 1.25;
    }

    const pGeo = new THREE.BufferGeometry();
    pGeo.setAttribute('position', new THREE.BufferAttribute(this.transformParticlePos, 3));
    const sparkTex = createSparkleStarSpriteTexture('#fffce0', '#ffd660', 'rgba(255, 172, 42, 0.0)', 128);
    this.transformParticleMat = new THREE.PointsMaterial({
      size: 0.22,
      map: sparkTex,
      transparent: true,
      opacity: 0,
      alphaTest: 0.008,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    });
    this.transformParticles = new THREE.Points(pGeo, this.transformParticleMat);
    this.transformParticles.visible = false;
    this.transformParticles.frustumCulled = false;
    this.battlefieldGroup.add(this.transformParticles);
  }

  private buildCeasefireStageActors(): void {
    this.ceasefireSurrogatesGroup = new THREE.Group();
    this.ceasefireSurrogatesGroup.name = 'CeasefireStageActors';
    this.ceasefireSurrogatesGroup.visible = false;
    this.storyRoot.add(this.ceasefireSurrogatesGroup);

    const templates = this.bridge.getStoryPieceTemplates?.();
    const whiteMat = createRoyalGoldMaterialSet(this.bridge.maxAniso);
    const blackMat = createRoyalGoldMaterialSet(this.bridge.maxAniso);

    this.ceasefireWhiteKing = createRoyalCharacter('king', 301, {
      templates,
      sharedMaterials: whiteMat,
      maxAniso: this.bridge.maxAniso,
      withCape: true,
      withContactShadow: true,
    });
    this.ceasefireBlackKing = createRoyalCharacter('king', 302, {
      templates,
      sharedMaterials: blackMat,
      maxAniso: this.bridge.maxAniso,
      withCape: true,
      withContactShadow: true,
    });
    this.ceasefireWhiteRep = createRoyalCharacter('queen', 303, {
      templates,
      sharedMaterials: createRoyalGoldMaterialSet(this.bridge.maxAniso),
      maxAniso: this.bridge.maxAniso,
      withContactShadow: true,
    });
    this.ceasefireBlackRep = createRoyalCharacter('queen', 304, {
      templates,
      sharedMaterials: createRoyalGoldMaterialSet(this.bridge.maxAniso),
      maxAniso: this.bridge.maxAniso,
      withContactShadow: true,
    });

    this.ceasefireSurrogatesGroup.add(
      this.ceasefireWhiteKing.root,
      this.ceasefireBlackKing.root,
      this.ceasefireWhiteRep.root,
      this.ceasefireBlackRep.root
    );
  }

  private prepareCeasefireCast(summary: CeasefireSummary): void {
    const templates = this.bridge.getStoryPieceTemplates?.();
    for (const r of this.ceasefireExtraRigs) {
      this.ceasefireSurrogatesGroup.remove(r.root);
    }
    this.ceasefireExtraRigs = [];

    // Rebuild representatives matching exact surviving piece types!
    this.ceasefireSurrogatesGroup.remove(this.ceasefireWhiteRep.root, this.ceasefireBlackRep.root);
    this.ceasefireWhiteRep = createRoyalCharacter(summary.whiteRepresentative.type, 311, {
      templates,
      sharedMaterials: createRoyalGoldMaterialSet(this.bridge.maxAniso),
      maxAniso: this.bridge.maxAniso,
      withContactShadow: true,
    });
    this.ceasefireBlackRep = createRoyalCharacter(summary.blackRepresentative.type, 312, {
      templates,
      sharedMaterials: createRoyalGoldMaterialSet(this.bridge.maxAniso),
      maxAniso: this.bridge.maxAniso,
      withContactShadow: true,
    });
    setCharacterTransformBlend(this.ceasefireWhiteRep, 1, 'w');
    setCharacterTransformBlend(this.ceasefireBlackRep, 1, 'b');
    setCharacterTransformBlend(this.ceasefireWhiteKing, 1, 'w');
    setCharacterTransformBlend(this.ceasefireBlackKing, 1, 'b');

    this.ceasefireSurrogatesGroup.add(this.ceasefireWhiteRep.root, this.ceasefireBlackRep.root);

    // Populate surviving army ranks behind both leaders (excluding reps/kings to avoid duplicates)
    const addSurvivors = (list: CeasefireSummary['survivingWhite'], side: 'w' | 'b') => {
      let skippedKing = false;
      let skippedRep = false;
      const filtered = list.filter((p) => {
        if (!skippedKing && p.type === 'king') {
          skippedKing = true;
          return false;
        }
        const repType = side === 'w' ? summary.whiteRepresentative.type : summary.blackRepresentative.type;
        if (!skippedRep && p.type === repType) {
          skippedRep = true;
          return false;
        }
        return true;
      });
      const capped = filtered.slice(0, 8);
      capped.forEach((p, idx) => {
        const rig = createRoyalCharacter(p.type, (side === 'w' ? 340 : 380) + idx, {
          templates,
          sharedMaterials: createRoyalGoldMaterialSet(this.bridge.maxAniso),
          maxAniso: this.bridge.maxAniso,
          withContactShadow: true,
        });
        setCharacterTransformBlend(rig, 1, side);
        const row = Math.floor(idx / 4);
        const col = idx % 4;
        const x = (col - 1.5) * 1.9;
        const z = (side === 'w' ? 1 : -1) * (4.2 + row * 2.1);
        rig.root.position.set(x, 0, z);
        rig.root.rotation.y = side === 'w' ? Math.PI : 0;
        this.ceasefireSurrogatesGroup.add(rig.root);
        this.ceasefireExtraRigs.push(rig);
      });
    };

    addSurvivors(summary.survivingWhite, 'w');
    addSurvivors(summary.survivingBlack, 'b');

    this.sunriseBattleEnv.showFallenMarkers(
      summary.capturedWhitePieces.length,
      summary.capturedBlackPieces.length
    );
  }

  public start(options?: StoryPlaybackOptions): void {
    if (options?.phase === 'ceasefire' && options.ceasefireSummary) {
      this.startCeasefire(options.ceasefireSummary, options);
      return;
    }

    this.ensureBuilt();
    this.phase = 'opening';
    this.ceasefireSummary = null;
    this.savedDefaultFov = this.bridge.camera.fov || 45;
    this.destination = options?.destination ?? 'menu';
    this.reducedCamera = Boolean(options?.reducedCamera);
    this.reducedEffects = Boolean(options?.reducedEffects);
    this.cinematicAudio = options?.cinematicAudio !== false;
    if (typeof options?.torchIntensity === 'number') {
      this.torchIntensity = Math.max(0.25, Math.min(2.0, options.torchIntensity));
    }
    if (options?.lightingPreset && STORY_LIGHTING_PRESETS[options.lightingPreset]) {
      this.lightingPreset = options.lightingPreset;
    }

    this.active = true;
    this.paused = false;
    this.elapsed = 0;
    this.animTime = 0;
    this.lastBroadcast = -1;
    this.greatHallEnvReady = false;
    this.manualSeekFade = 0;
    this.marchStepTimer = 0;
    this.warDrumTimer = 0;
    this.spyPromoted = false;
    this.firedCues.clear();
    this.camDirector.reset();

    // Reset Spy Knight crest cleanly at start of new opening campaign
    if (this.spyRig.spyKnightCrest) {
      this.spyRig.spyKnightCrest.visible = false;
    }

    this.storyRoot.visible = true;
    this.bridge.setGreatHallVisible(false);
    this.bridge.setLivePiecesPresentation(false, 1);
    this.bridge.setBrandRevealLighting?.(false, 0);

    for (const u of this.battlefieldUnits) {
      setCharacterTransformBlend(u.rig, 0, u.side);
      setCharacterOpacity(u.rig, 1);
      u.rig.root.visible = true;
    }

    this.vista.setWhiteGateOpen(0);
    this.syncTorchSystems();
    this.syncLightingPreset();
    this.whiteChamber.setPortalDoorsOpen(1.0);
    this.blackChamber.setPortalDoorsOpen(1.0);
    this.whiteChamber.setExitGatesOpen(0.0);
    this.blackChamber.setExitGatesOpen(0.0);
    this.blackChamber.setBloodMoonWindowActive?.(true, 1.0);

    this.shockwaveRingPrimary.visible = false;
    this.shockwaveRingSecondary.visible = false;
    this.transformParticles.visible = false;
    this.transformFlashLight.intensity = 0;

    this.evaluateOpeningTimeline(0, 0.016);
    this.broadcastState(true);
  }

  public startCeasefire(summary: CeasefireSummary, options?: StoryPlaybackOptions): void {
    this.ensureBuilt();
    this.phase = 'ceasefire';
    this.ceasefireSummary = summary;
    this.savedDefaultFov = this.bridge.camera.fov || 45;
    this.destination = options?.destination ?? 'playing';
    this.reducedCamera = Boolean(options?.reducedCamera);
    this.reducedEffects = Boolean(options?.reducedEffects);
    this.cinematicAudio = options?.cinematicAudio !== false;

    this.active = true;
    this.paused = false;
    this.elapsed = 0;
    this.animTime = 0;
    this.lastBroadcast = -1;
    this.greatHallEnvReady = false;
    this.manualSeekFade = 0;
    this.firedCues.clear();
    this.camDirector.reset();

    this.prepareCeasefireCast(summary);
    this.prewarmStage('sunriseBattleEnv');
    this.prewarmStage('ceasefire');
    this.storyRoot.visible = true;
    this.hideAllStages();
    this.bridge.setGreatHallVisible(false);
    this.bridge.setLivePiecesPresentation(false, 1);
    this.bridge.setBrandRevealLighting?.(false, 0);

    this.evaluateCeasefireTimeline(0, 0.016);
    this.broadcastState(true);
  }

  public seekToTime(seconds: number): void {
    if (!this.active) return;
    const total = this.phase === 'ceasefire' ? CEASEFIRE_TOTAL_DURATION : STORY_TOTAL_DURATION;
    this.elapsed = Math.max(0, Math.min(total, seconds));
    this.manualSeekFade = 0.72;
    this.camDirector.reset();
    this.firedCues.clear();
    if (this.phase === 'ceasefire') {
      this.prewarmStage('sunriseBattleEnv');
      this.prewarmStage('ceasefire');
      this.evaluateCeasefireTimeline(this.elapsed, 0.016);
    } else {
      if (this.elapsed < 3.2) this.prewarmStage('vista');
      else if (this.elapsed < 13.0) this.prewarmStage('whiteChamber');
      else if (this.elapsed < 21.5) this.prewarmStage('borderEnv');
      else if (this.elapsed < 32.5) {
        this.prewarmStage('borderEnv');
        this.prewarmStage('flightEnv');
      } else if (this.elapsed < 44.5) this.prewarmStage('blackChamber');
      else if (this.elapsed < 55.0) {
        this.prewarmStage('blackChamber');
        this.prewarmStage('flightEnv');
      } else if (this.elapsed < 65.5) this.prewarmStage('borderEnv');
      else if (this.elapsed < 85.5) this.prewarmStage('blackChamber');
      else if (this.elapsed < 94.5) this.prewarmStage('whiteChamber');
      else {
        this.prewarmStage('sunriseBattleEnv');
        this.prewarmStage('battlefield');
      }

      if (this.elapsed < 110.0) {
        this.greatHallEnvReady = false;
        this.bridge.setGreatHallVisible(false);
        this.bridge.setLivePiecesPresentation(false, 1);
      }
      if (this.elapsed < 71.5) {
        this.spyPromoted = false;
        if (this.spyRig?.spyKnightCrest) {
          this.spyRig.spyKnightCrest.visible = false;
        }
      } else if (!this.spyPromoted) {
        this.spyPromoted = true;
        if (!this.spyRig?.spyKnightCrest) {
          promoteSpyToRoyalKnight(this.spyRig, createKnightInsigniaRig().root);
        } else {
          promoteSpyToRoyalKnight(this.spyRig);
        }
      }
      this.evaluateOpeningTimeline(this.elapsed, 0.016);
    }
    this.broadcastState(true);
  }

  public setTorchIntensity(intensity: number): void {
    this.torchIntensity = Math.max(0.25, Math.min(2.0, Number.isFinite(intensity) ? intensity : 1.0));
    this.syncTorchSystems();
  }

  public setLightingPreset(preset: StoryLightingPreset): void {
    if (!STORY_LIGHTING_PRESETS[preset]) return;
    this.lightingPreset = preset;
    this.syncLightingPreset();
  }

  public applyLivePreferences(opts: Partial<StoryPlaybackOptions>): void {
    if (typeof opts.reducedCamera === 'boolean') this.reducedCamera = opts.reducedCamera;
    if (typeof opts.reducedEffects === 'boolean') this.reducedEffects = opts.reducedEffects;
    if (typeof opts.cinematicAudio === 'boolean') this.cinematicAudio = opts.cinematicAudio;
    if (typeof opts.torchIntensity === 'number') this.setTorchIntensity(opts.torchIntensity);
    if (opts.lightingPreset && STORY_LIGHTING_PRESETS[opts.lightingPreset]) {
      this.setLightingPreset(opts.lightingPreset);
    }
  }

  public pause(): void {
    if (!this.active) return;
    this.paused = true;
    this.broadcastState(true);
  }

  public resume(): void {
    if (!this.active) return;
    this.paused = false;
    this.broadcastState(true);
  }

  public restart(): void {
    if (this.phase === 'ceasefire' && this.ceasefireSummary) {
      this.startCeasefire(this.ceasefireSummary, {
        destination: this.destination,
        reducedCamera: this.reducedCamera,
        reducedEffects: this.reducedEffects,
        cinematicAudio: this.cinematicAudio,
      });
    } else {
      this.start({
        destination: this.destination,
        reducedCamera: this.reducedCamera,
        reducedEffects: this.reducedEffects,
        cinematicAudio: this.cinematicAudio,
        torchIntensity: this.torchIntensity,
        lightingPreset: this.lightingPreset,
      });
    }
  }

  public skip(): void {
    if (!this.active) return;
    if (this.phase === 'ceasefire') {
      this.finishCeasefire();
    } else {
      this.finishStory();
    }
  }

  public stopToShowcase(): void {
    this.active = false;
    this.paused = false;
    this.manualSeekFade = 0;
    this.restoreCameraFov();
    this.setChamberEnv(false);
    if (this.storyRoot) {
      this.hideAllStages();
      this.storyRoot.visible = false;
    }
    this.bridge.setGreatHallVisible(true);
    this.bridge.restoreRealmEnvironment();
    this.bridge.setBrandRevealLighting?.(false, 0);
    this.bridge.setLivePiecesPresentation(true, 1.0);
    this.broadcastState(true);
  }

  private restoreCameraFov(): void {
    if (Math.abs(this.bridge.camera.fov - this.savedDefaultFov) > 0.05) {
      this.bridge.camera.fov = this.savedDefaultFov;
      this.bridge.camera.updateProjectionMatrix();
    }
  }

  private finishStory(): void {
    this.active = false;
    this.paused = false;
    this.manualSeekFade = 0;
    this.restoreCameraFov();
    this.setChamberEnv(false);
    if (this.storyRoot) {
      this.hideAllStages();
      this.storyRoot.visible = false;
    }
    this.bridge.setGreatHallVisible(true);
    if (!this.greatHallEnvReady) {
      this.bridge.restoreRealmEnvironment();
      this.greatHallEnvReady = true;
    }
    this.bridge.setBrandRevealLighting?.(false, 0);
    this.bridge.setLivePiecesPresentation(true, 1.0);

    if (this.destination === 'playing') {
      const gp = this.bridge.getGameplayCameraPose();
      this.bridge.camera.position.copy(gp.pos);
      this.bridge.camera.lookAt(gp.lookAt);
    } else {
      this.bridge.camera.position.set(0.0, 2.72, 3.65);
      this.bridge.camera.lookAt(0, 0.88, -0.08);
    }

    this.broadcastState(true);
    this.bridge.onStoryFinish(this.destination);
  }

  private finishCeasefire(): void {
    const summary = this.ceasefireSummary;
    this.active = false;
    this.paused = false;
    this.manualSeekFade = 0;
    this.restoreCameraFov();
    this.setChamberEnv(false);
    if (this.storyRoot) {
      this.hideAllStages();
      this.storyRoot.visible = false;
    }
    this.bridge.setGreatHallVisible(true);
    this.bridge.restoreRealmEnvironment();
    this.bridge.setLivePiecesPresentation(true, 1.0);
    const gp = this.bridge.getGameplayCameraPose();
    this.bridge.camera.position.copy(gp.pos);
    this.bridge.camera.lookAt(gp.lookAt);
    this.broadcastState(true);
    if (summary) {
      this.bridge.onCeasefireFinish?.(summary);
    }
  }

  private setChamberEnv(active: boolean, envIntensity?: number): void {
    const desiredEnv = envIntensity ?? STORY_LIGHTING_PRESETS[this.lightingPreset].envIntensity;
    if (this.storyEnvActive === active && (!active || Math.abs(this.lastStoryEnvIntensity - desiredEnv) < 0.005)) {
      return;
    }
    this.storyEnvActive = active;
    this.lastStoryEnvIntensity = active ? desiredEnv : -1;
    this.bridge.setStoryEnvironment?.(active, desiredEnv);
  }

  private applyStageAtmosphere(
    stage: 'vista' | 'chamber' | 'corridor' | 'border' | 'flight' | 'battlefield',
    fogHex?: number,
    fogDensity?: number,
    exposureOverride?: number
  ): void {
    this.activeStage = stage;
    const cfg = STORY_LIGHTING_PRESETS[this.lightingPreset] ?? STORY_LIGHTING_PRESETS.cathedral_gold;
    this.setChamberEnv(true, cfg.envIntensity);

    if (typeof fogHex === 'number' && typeof fogDensity === 'number') {
      this.storyFog.color.setHex(fogHex);
      this.storyFog.density = fogDensity;
      this.bridge.renderer.toneMappingExposure = exposureOverride ?? cfg.chamberExposure;
    } else if (stage === 'vista') {
      this.storyFog.color.setHex(cfg.vistaFogColor);
      this.storyFog.density = cfg.vistaFogDensity;
      this.bridge.renderer.toneMappingExposure = cfg.vistaExposure;
    } else if (stage === 'corridor') {
      this.storyFog.color.setHex(cfg.corridorFogColor);
      this.storyFog.density = cfg.corridorFogDensity;
      this.bridge.renderer.toneMappingExposure = cfg.chamberExposure;
    } else {
      this.storyFog.color.setHex(cfg.chamberFogColor);
      this.storyFog.density = cfg.chamberFogDensity;
      this.bridge.renderer.toneMappingExposure = cfg.chamberExposure;
    }
    this.bridge.scene.fog = this.storyFog;
  }

  private syncTorchSystems(): void {
    if (!this.built) return;
    this.vista.torchSystem.setUserIntensity(this.torchIntensity);
    this.whiteChamber.torchSystem.setUserIntensity(this.torchIntensity);
    this.blackChamber.torchSystem.setUserIntensity(this.torchIntensity);
    this.borderEnv.torchSystem.setUserIntensity(this.torchIntensity);
    this.sunriseBattleEnv.torchSystem.setUserIntensity(this.torchIntensity);
  }

  private syncLightingPreset(): void {
    if (!this.built) return;
    this.vista.applyLightingPreset(this.lightingPreset);
    this.whiteChamber.applyLightingPreset(this.lightingPreset);
    this.blackChamber.applyLightingPreset(this.lightingPreset);
  }

  private fireCueOnce(id: string, fn: () => void): void {
    if (this.firedCues.has(id)) return;
    this.firedCues.add(id);
    if (!this.cinematicAudio) return;
    fn();
  }

  private tickCastAnimations(cast: ChamberCast, dt: number): void {
    updateCharacterAnimation(cast.king, dt);
    updateCharacterAnimation(cast.queen, dt);
    for (const k of cast.knights) updateCharacterAnimation(k, dt);
    for (const b of cast.bishops) updateCharacterAnimation(b, dt);
    for (const r of cast.rooks) updateCharacterAnimation(r, dt);
    for (const p of cast.pawns) updateCharacterAnimation(p, dt);
    if (cast.messenger.root.visible) updateCharacterAnimation(cast.messenger, dt);
  }

  private stageCourtIdle(chamber: RoyalChamberRig, cast: ChamberCast, t: number): void {
    cast.king.root.visible = true;
    cast.king.root.position.copy(chamber.throneSlot.position);
    cast.king.root.rotation.y = chamber.throneSlot.rotationY;
    poseRoyalCharacter(cast.king, 'seated', t);

    cast.queen.root.visible = true;
    cast.queen.root.position.copy(chamber.queenStandSlot.position);
    cast.queen.root.rotation.y = chamber.queenStandSlot.rotationY;
    poseRoyalCharacter(cast.queen, 'idle', t);

    cast.knights.forEach((k, i) => {
      k.root.visible = true;
      k.root.position.copy(chamber.knightSlots[i].position);
      k.root.rotation.y = chamber.knightSlots[i].rotationY;
      poseRoyalCharacter(k, 'idle', t);
    });
    cast.bishops.forEach((b, i) => {
      b.root.visible = true;
      b.root.position.copy(chamber.bishopSeatSlots[i].position);
      b.root.rotation.y = chamber.bishopSeatSlots[i].rotationY;
      poseRoyalCharacter(b, 'seated', t);
    });
    cast.rooks.forEach((r, i) => {
      r.root.visible = true;
      r.root.position.copy(chamber.rookSeatSlots[i].position);
      r.root.rotation.y = chamber.rookSeatSlots[i].rotationY;
      poseRoyalCharacter(r, 'seated', t);
    });
    cast.pawns.forEach((p, i) => {
      p.root.visible = true;
      p.root.position.copy(chamber.pawnGuardSlots[i].position);
      p.root.rotation.y = chamber.pawnGuardSlots[i].rotationY;
      poseRoyalCharacter(p, 'idle', t);
    });
    cast.messenger.root.visible = false;
  }

  public update(dtRaw: number): void {
    if (!this.active || this.paused) return;
    const dt = Math.min(0.14, Math.max(0.001, dtRaw));
    this.elapsed += dt;
    if (this.manualSeekFade > 0) {
      this.manualSeekFade = Math.max(0, this.manualSeekFade - dt * 2.75);
    }

    if (this.phase === 'ceasefire') {
      if (this.elapsed >= CEASEFIRE_TOTAL_DURATION) {
        this.finishCeasefire();
        return;
      }
      this.evaluateCeasefireTimeline(this.elapsed, dt);
      this.updateCameraReactiveParticles(dt);
      this.broadcastState(false);
      return;
    }

    if (this.elapsed >= STORY_TOTAL_DURATION) {
      this.finishStory();
      return;
    }

    this.maybePrewarmNextStage(this.elapsed);
    this.evaluateOpeningTimeline(this.elapsed, dt);
    this.updateCameraReactiveParticles(dt);
    this.broadcastState(false);
  }

  private evaluateOpeningTimeline(t: number, dt: number): void {
    this.hideAllStages();
    const cam = this.bridge.camera;
    const stepDt = dt * 1.0;
    this.animTime += stepDt;

    // -------------------------------------------------------------------------
    // SCENE 01 (0.0 – 13.0s): THE WAR DECLARATION (First Kingdom Royal Castle)
    // Exterior -> Great Hall -> Messenger transfer -> Unroll close-up -> Read -> React -> Re-roll
    // -------------------------------------------------------------------------
    if (t < 13.0) {
      if (t < 3.2) {
        this.vista.root.visible = true;
        this.applyStageAtmosphere('vista');
        this.vista.update(dt);
        const gateOpen = smoothstep(1.3, 2.7, t);
        this.vista.setWhiteGateOpen(gateOpen);
        this.fireCueOnce('s01_horns', () => this.bridge.soundEngine.playWarHorns());
        const shot: CameraShotSpec = {
          id: 's01_exterior',
          kind: 'crane',
          startTime: 0,
          endTime: 3.2,
          startPos: new THREE.Vector3(2.5, 12.2, 15.5),
          midPos: new THREE.Vector3(-12.0, 16.8, -18.5),
          endPos: this.vista.whiteGatePos.clone().add(new THREE.Vector3(0, 0.2, 2.2)),
          startTarget: new THREE.Vector3(-2.5, 9.2, -25.0),
          endTarget: this.vista.whiteGatePos.clone().add(new THREE.Vector3(0, 0.1, -1.5)),
          startFov: 50,
          endFov: 44,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else {
        this.whiteChamber.root.visible = true;
        this.applyStageAtmosphere('chamber');
        this.whiteChamber.torchSystem.update(dt);
        this.whiteChamber.updateBanners(this.animTime);
        this.tickCastAnimations(this.whiteCast, dt);
        this.stageCourtIdle(this.whiteChamber, this.whiteCast, this.animTime);

        const c = this.whiteCast;
        c.messenger.root.visible = true;
        this.warScroll.root.visible = true;
        this.warScroll.root.scale.setScalar(1.32);

        if (t < 6.0) {
          // Messenger enters down Great Hall carrying sealed scroll visibly in front of torso
          const wp = smoothstep(3.2, 6.0, t);
          c.messenger.root.position.lerpVectors(this.whiteChamber.messengerStart, this.whiteChamber.messengerKneelPos, wp);
          c.messenger.root.rotation.y = Math.PI;
          poseRoyalCharacter(c.messenger, 'marching', this.animTime);
          this.warScroll.root.position.copy(c.messenger.root.position).add(new THREE.Vector3(0, 0.96, -0.52));
          this.warScroll.root.rotation.set(0.15, Math.PI, 0);
          setWarScrollUnfold(this.warScroll, 0, false);

          const shot: CameraShotSpec = {
            id: 's01_hall_approach',
            kind: 'dolly',
            startTime: 3.2,
            endTime: 6.0,
            startPos: new THREE.Vector3(2.8, 3.8, 7.6),
            endPos: new THREE.Vector3(-1.45, 2.15, -1.35),
            startTarget: new THREE.Vector3(0, 1.5, -3.5),
            endTarget: new THREE.Vector3(0, 1.2, -5.2),
            startFov: 45,
            endFov: 40,
            easing: 'easeInOutCubic',
          };
          this.camDirector.applyShot(cam, shot, t, dt);
        } else if (t < 7.6) {
          // Messenger kneels and transfers the scroll physically into the King's hands
          const hp = smoothstep(6.0, 7.6, t);
          c.messenger.root.position.copy(this.whiteChamber.messengerKneelPos);
          c.messenger.root.rotation.y = Math.PI;
          poseRoyalCharacter(c.messenger, 'kneeling', this.animTime, 1.0);

          const fromPos = this.whiteChamber.messengerKneelPos.clone().add(new THREE.Vector3(0, 1.02, -0.45));
          const toPos = this.whiteChamber.throneSlot.position.clone().add(new THREE.Vector3(0, 1.85, 0.88));
          this.warScroll.root.position.lerpVectors(fromPos, toPos, hp);
          this.warScroll.root.rotation.set(THREE.MathUtils.lerp(0.25, -0.18, hp), 0, 0);
          setWarScrollUnfold(this.warScroll, 0, false);
          poseRoyalCharacter(c.king, 'grip_throne', this.animTime, hp * 0.6);

          const shot: CameraShotSpec = {
            id: 's01_scroll_handoff',
            kind: 'dolly',
            startTime: 6.0,
            endTime: 7.6,
            startPos: new THREE.Vector3(-1.45, 2.15, -1.35),
            endPos: new THREE.Vector3(1.18, 2.15, -4.45),
            startTarget: new THREE.Vector3(0, 1.35, -5.8),
            endTarget: toPos.clone().lerp(fromPos, 0.3),
            startFov: 40,
            endFov: 36,
            easing: 'easeInOutCubic',
          };
          this.camDirector.applyShot(cam, shot, t, dt);
        } else if (t < 11.2) {
          // Unobstructed close-up of crimson wax seal breaking, parchment unrolling, and King reading
          c.messenger.root.position.copy(this.whiteChamber.messengerKneelPos);
          c.messenger.root.rotation.y = Math.PI;
          poseRoyalCharacter(c.messenger, 'kneeling', this.animTime, 1.0);

          const scrollHoldPos = this.whiteChamber.throneSlot.position.clone().add(new THREE.Vector3(0, 2.02, 0.98));
          this.warScroll.root.position.copy(scrollHoldPos);
          this.warScroll.root.rotation.set(-0.22, 0, 0);
          const unfold = smoothstep(7.6, 9.2, t);
          setWarScrollUnfold(this.warScroll, unfold, t > 8.1);
          this.fireCueOnce('s01_unfurl', () => this.bridge.soundEngine.playParchmentUnfurl());

          const react = smoothstep(9.2, 11.2, t);
          poseRoyalCharacter(c.king, 'reading', this.animTime, react);
          poseRoyalCharacter(c.queen, 'ready', this.animTime, react * 0.6);
          poseRoyalCharacter(c.knights[0], 'ready', this.animTime, react * 0.45);
          poseRoyalCharacter(c.knights[1], 'ready', this.animTime, react * 0.45);

          // Camera pulls straight onto the front face of the open parchment (readable!) then widens to King + Court reaction
          const shot: CameraShotSpec =
            t < 9.5
              ? {
                  id: 's01_scroll_closeup',
                  kind: 'extremeCloseUp',
                  startTime: 7.6,
                  endTime: 9.5,
                  startPos: scrollHoldPos.clone().add(new THREE.Vector3(0.18, 0.14, 0.92)),
                  endPos: scrollHoldPos.clone().add(new THREE.Vector3(0.0, 0.06, 0.72)),
                  startTarget: scrollHoldPos.clone(),
                  endTarget: scrollHoldPos.clone(),
                  startFov: 34,
                  endFov: 30,
                  easing: 'easeOutCubic',
                  dofBlurMax: 0.35,
                }
              : {
                  id: 's01_court_reaction',
                  kind: 'dolly',
                  startTime: 9.5,
                  endTime: 11.2,
                  startPos: scrollHoldPos.clone().add(new THREE.Vector3(0, 0.15, 0.95)),
                  endPos: new THREE.Vector3(-1.9, 2.7, -3.5),
                  startTarget: scrollHoldPos.clone(),
                  endTarget: new THREE.Vector3(0, 1.95, -7.7),
                  startFov: 32,
                  endFov: 44,
                  easing: 'easeInOutCubic',
                  dofBlurMax: 0.1,
                };
          this.camDirector.applyShot(cam, shot, t, dt);
        } else {
          // King rolls the scroll closed before rising to order war preparations
          c.messenger.root.position.copy(this.whiteChamber.messengerKneelPos);
          c.messenger.root.rotation.y = Math.PI;
          poseRoyalCharacter(c.messenger, 'salute', this.animTime, 1.0);

          const rollBack = 1.0 - smoothstep(11.2, 12.3, t);
          const scrollHoldPos = this.whiteChamber.throneSlot.position.clone().add(new THREE.Vector3(0, 1.96, 0.92));
          this.warScroll.root.position.copy(scrollHoldPos);
          this.warScroll.root.rotation.set(-0.18, 0, 0);
          setWarScrollUnfold(this.warScroll, rollBack, true);

          const rise = smoothstep(11.8, 12.9, t);
          poseRoyalCharacter(c.king, 'standing_up', this.animTime, rise);
          this.fireCueOnce('s01_drums', () => this.bridge.soundEngine.playWarDrumStrike(true));

          const shot: CameraShotSpec = {
            id: 's01_reroll_prep',
            kind: 'crane',
            startTime: 11.2,
            endTime: 13.0,
            startPos: new THREE.Vector3(-1.9, 2.7, -3.5),
            endPos: new THREE.Vector3(1.6, 3.2, -1.8),
            startTarget: new THREE.Vector3(0, 1.95, -7.7),
            endTarget: new THREE.Vector3(0, 1.85, -7.0),
            startFov: 44,
            endFov: 46,
            easing: 'easeInOutCubic',
          };
          this.camDirector.applyShot(cam, shot, t, dt);
        }
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 02 (13.0 – 21.5s): THE SPY DISCOVERS THE REASON
    // Distinct hooded spy on concealed ridge observing Kingdom 1 military assembly camp
    // -------------------------------------------------------------------------
    if (t < 21.5) {
      this.borderEnv.root.visible = true;
      this.applyStageAtmosphere('border', 0x16121b, 0.015, 1.12);
      this.borderEnv.update(dt, this.animTime);

      this.spyRig.root.visible = true;
      this.spyRig.root.position.copy(this.borderEnv.spyPos);
      this.spyRig.root.rotation.y = Math.PI + 0.25;
      updateCharacterAnimation(this.spyRig, dt);

      if (t < 16.5) {
        poseRoyalCharacter(this.spyRig, 'idle', this.animTime);
        const shot: CameraShotSpec = {
          id: 's02_overwatch',
          kind: 'dolly',
          startTime: 13.0,
          endTime: 16.5,
          startPos: this.borderEnv.spyPos.clone().add(new THREE.Vector3(-2.1, 1.45, 2.8)),
          endPos: this.borderEnv.spyPos.clone().add(new THREE.Vector3(0.65, 1.35, 1.85)),
          startTarget: this.borderEnv.spyPos.clone().add(new THREE.Vector3(0, 1.1, -0.5)),
          endTarget: new THREE.Vector3(0.5, 1.2, -14.0),
          startFov: 44,
          endFov: 38,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else if (t < 19.0) {
        // Spy peers toward camp drills & supply convoys uncovering the true war pretext
        poseRoyalCharacter(this.spyRig, 'ready', this.animTime, 0.3);
        const shot: CameraShotSpec = {
          id: 's02_camp_intel',
          kind: 'dolly',
          startTime: 16.5,
          endTime: 19.0,
          startPos: new THREE.Vector3(-2.5, 4.6, -4.5),
          endPos: new THREE.Vector3(3.2, 4.2, -5.2),
          startTarget: new THREE.Vector3(-3.0, 1.2, -13.5),
          endTarget: new THREE.Vector3(3.5, 1.2, -14.5),
          startFov: 36,
          endFov: 38,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else {
        // Spy secures intelligence notes on stone ledge
        poseRoyalCharacter(this.spyRig, 'writing', this.animTime, smoothstep(19.0, 21.5, t));
        this.spyReportMsg.root.visible = true;
        this.spyReportMsg.root.position.copy(this.borderEnv.ledgePos).add(new THREE.Vector3(0, 0.87, 0));
        this.spyReportMsg.root.rotation.set(-Math.PI * 0.48, 0.2, 0);
        updatePigeonMessageState(this.spyReportMsg, 'open', 1, this.animTime);

        const shot: CameraShotSpec = {
          id: 's02_spy_secures_note',
          kind: 'extremeCloseUp',
          startTime: 19.0,
          endTime: 21.5,
          startPos: this.borderEnv.spyPos.clone().add(new THREE.Vector3(1.5, 1.55, 1.6)),
          endPos: this.borderEnv.ledgePos.clone().add(new THREE.Vector3(0.45, 1.45, 1.15)),
          startTarget: this.borderEnv.ledgePos.clone().add(new THREE.Vector3(0, 0.9, 0)),
          endTarget: this.borderEnv.ledgePos.clone().add(new THREE.Vector3(0, 0.88, 0)),
          startFov: 40,
          endFov: 34,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 03 (21.5 – 32.5s): THE BLOOD MOON MESSAGE
    // Crimson Moon -> Quill writing -> Fold -> Leg attachment -> Continuous pigeon flight
    // -------------------------------------------------------------------------
    if (t < 32.5) {
      if (t < 27.0) {
        this.borderEnv.root.visible = true;
        this.flightEnv.bloodMoon.root.visible = true;
        this.flightEnv.root.visible = true;
        this.applyStageAtmosphere('border', 0x19090d, 0.013, 1.08);
        this.borderEnv.update(dt, this.animTime);
        this.flightEnv.update(this.animTime);

        this.spyRig.root.visible = true;
        this.spyRig.root.position.copy(this.borderEnv.spyPos);
        this.spyRig.root.rotation.y = Math.PI * 0.72;
        updateCharacterAnimation(this.spyRig, dt);

        this.pigeon.root.visible = true;
        this.spyReportMsg.root.visible = true;

        const deskSpot = this.borderEnv.ledgePos.clone().add(new THREE.Vector3(0, 0.88, 0));

        if (t < 24.4) {
          // Spy visibly writes intelligence dispatch with quill
          const wp = smoothstep(21.5, 24.4, t);
          poseRoyalCharacter(this.spyRig, 'writing', this.animTime, wp);
          this.spyReportMsg.root.position.copy(deskSpot);
          this.spyReportMsg.root.rotation.set(-Math.PI * 0.42, 0.35, 0);
          updatePigeonMessageState(this.spyReportMsg, 'writing', wp, this.animTime);
          this.fireCueOnce('s03_quill', () => this.bridge.soundEngine.playQuillWrite?.());

          this.pigeon.root.position.copy(deskSpot).add(new THREE.Vector3(-0.36, 0.14, -0.15));
          this.pigeon.root.rotation.y = 0.7;
          updateCarrierPigeon(this.pigeon, this.animTime, { flying: false });

          const shot: CameraShotSpec = {
            id: 's03_write_cu',
            kind: 'extremeCloseUp',
            startTime: 21.5,
            endTime: 24.4,
            startPos: deskSpot.clone().add(new THREE.Vector3(0.45, 0.55, 0.82)),
            endPos: deskSpot.clone().add(new THREE.Vector3(0.15, 0.42, 0.54)),
            startTarget: deskSpot.clone(),
            endTarget: deskSpot.clone(),
            startFov: 36,
            endFov: 30,
            easing: 'easeInOutCubic',
            dofBlurMax: 0.3,
          };
          this.camDirector.applyShot(cam, shot, t, dt);
        } else {
          // Fold paper cleanly and attach to pigeon's leg
          const fp = smoothstep(24.4, 25.8, t);
          const attachP = smoothstep(25.8, 27.0, t);
          poseRoyalCharacter(this.spyRig, 'inspect_leg', this.animTime, attachP);

          const perchPos = deskSpot.clone().add(new THREE.Vector3(-0.22, 0.14, 0.05));
          this.pigeon.root.position.copy(perchPos);
          this.pigeon.root.rotation.y = 0.55;
          updateCarrierPigeon(this.pigeon, this.animTime, { flying: false });

          const legWorld = new THREE.Vector3();
          this.pigeon.legAttachAnchor.getWorldPosition(legWorld);

          if (attachP <= 0.02) {
            this.spyReportMsg.root.position.copy(deskSpot);
            this.spyReportMsg.root.rotation.set(-Math.PI * 0.42, 0.35, 0);
            updatePigeonMessageState(this.spyReportMsg, 'folding', fp, this.animTime);
          } else {
            this.spyReportMsg.root.position.lerpVectors(deskSpot, legWorld, attachP);
            this.spyReportMsg.root.rotation.set(0, 0.4, 0);
            updatePigeonMessageState(this.spyReportMsg, 'capsule', 1, this.animTime);
          }

          const shot: CameraShotSpec = {
            id: 's03_fold_attach_cu',
            kind: 'extremeCloseUp',
            startTime: 24.4,
            endTime: 27.0,
            startPos: perchPos.clone().add(new THREE.Vector3(0.35, 0.25, 0.62)),
            endPos: legWorld.clone().add(new THREE.Vector3(0.26, 0.04, 0.48)),
            startTarget: deskSpot.clone().lerp(perchPos, 0.5),
            endTarget: legWorld.clone(),
            startFov: 32,
            endFov: 28,
            easing: 'easeInOutCubic',
            dofBlurMax: 0.32,
          };
          this.camDirector.applyShot(cam, shot, t, dt);
        }
      } else {
        // Continuous flight tracking shot across night borderland under the full Blood Moon
        this.flightEnv.root.visible = true;
        this.applyStageAtmosphere('flight', 0x18080c, 0.011, 1.05);
        this.flightEnv.update(this.animTime);
        this.fireCueOnce('s03_wings', () => this.bridge.soundEngine.playPigeonWingFlap?.());

        const flyP = smoothstep(27.0, 32.5, t);
        const flightCurve = new THREE.QuadraticBezierCurve3(
          this.flightEnv.pigeonPathStart,
          this.flightEnv.pigeonPathMid,
          this.flightEnv.pigeonPathEnd
        );
        const pigeonPos = flightCurve.getPoint(flyP);
        const flightDir = flightCurve.getTangent(flyP);

        this.pigeon.root.visible = true;
        this.pigeon.root.position.copy(pigeonPos);
        this.pigeon.root.rotation.y = Math.atan2(flightDir.x, flightDir.z);
        updateCarrierPigeon(this.pigeon, this.animTime, {
          flying: flyP < 0.96,
          glide: flyP > 0.78,
          flapSpeed: 16,
          bankRad: -0.14 * (1 - flyP * 0.6),
        });

        // Message capsule visibly stays fastened to pigeon leg mid-flight!
        const legWorld = new THREE.Vector3();
        this.pigeon.legAttachAnchor.getWorldPosition(legWorld);
        this.spyReportMsg.root.visible = true;
        this.spyReportMsg.root.position.copy(legWorld);
        this.spyReportMsg.root.rotation.set(0, this.pigeon.root.rotation.y, 0);
        updatePigeonMessageState(this.spyReportMsg, 'capsule', 1, this.animTime);

        // Shift from side wing-tracking across the valley to rear-quarter approach directly onto the Mid-River Fortress
        const revealBlend = smoothstep(0.42, 0.96, flyP);
        const sideCamPos = pigeonPos.clone().add(new THREE.Vector3(-1.45, 0.48, 2.15));
        const approachCamPos = pigeonPos.clone().add(new THREE.Vector3(-3.6, 1.35, 3.25));
        const trackCamPos = sideCamPos.lerp(approachCamPos, revealBlend);

        const fortressFocus = this.flightEnv.riverFortressPos.clone().add(new THREE.Vector3(-1.5, 4.2, 0));
        const sideLookAt = pigeonPos.clone().add(new THREE.Vector3(1.6, 0.12, -0.6));
        const approachLookAt = pigeonPos.clone().lerp(fortressFocus, 0.42);
        const trackLookAt = sideLookAt.lerp(approachLookAt, revealBlend);

        const shot: CameraShotSpec = {
          id: 's03_flight_track',
          kind: 'tracking',
          startTime: 27.0,
          endTime: 32.5,
          startPos: trackCamPos.clone(),
          endPos: trackCamPos.clone(),
          startTarget: trackLookAt.clone(),
          endTarget: trackLookAt.clone(),
          startFov: 34,
          endFov: 44,
          easing: 'easeInOutCubic',
          dofBlurMax: 0,
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 04 (32.5 – 44.5s): THE PIGEON ARRIVES AT THE SECOND KINGDOM
    // Blood Moon visible through windows -> Lands on guard -> Message removed -> King unfolds & reads
    // -------------------------------------------------------------------------
    if (t < 44.5) {
      this.blackChamber.root.visible = true;
      this.blackChamber.setBloodMoonWindowActive?.(true, 1.0);
      this.applyStageAtmosphere('chamber', 0x160a10, 0.016, 1.15);
      this.blackChamber.torchSystem.update(dt);
      this.blackChamber.updateBanners(this.animTime);
      this.tickCastAnimations(this.blackCast, dt);
      this.stageCourtIdle(this.blackChamber, this.blackCast, this.animTime);

      const c = this.blackCast;
      const stationedSoldierPos = new THREE.Vector3(2.8, 0, -4.6);
      c.messenger.root.visible = true;
      c.messenger.root.position.copy(stationedSoldierPos);
      c.messenger.root.rotation.y = -0.5;

      this.pigeon.root.visible = true;
      this.spyReportMsg.root.visible = true;

      if (t < 35.6) {
        // Pigeon glides past the Blood Moon lancet window and lands on the stationed soldier
        const arrP = smoothstep(32.5, 35.4, t);
        const winEntry = new THREE.Vector3(7.4, 4.4, -5.2);
        const perchTarget = stationedSoldierPos.clone().add(new THREE.Vector3(-0.22, 1.18, 0.34));
        const pPos = new THREE.Vector3().lerpVectors(winEntry, perchTarget, arrP);
        pPos.y += Math.sin(arrP * Math.PI) * 0.55;

        this.pigeon.root.position.copy(pPos);
        this.pigeon.root.rotation.y = -Math.PI * 0.5;
        updateCarrierPigeon(this.pigeon, this.animTime, { flying: arrP < 0.92, glide: arrP > 0.6 });
        poseRoyalCharacter(c.messenger, 'inspect_leg', this.animTime, arrP);

        const legWorld = new THREE.Vector3();
        this.pigeon.legAttachAnchor.getWorldPosition(legWorld);
        this.spyReportMsg.root.position.copy(legWorld);
        updatePigeonMessageState(this.spyReportMsg, 'capsule', 1, this.animTime);

        const shot: CameraShotSpec = {
          id: 's04_blood_moon_arrival',
          kind: 'dolly',
          startTime: 32.5,
          endTime: 35.6,
          startPos: new THREE.Vector3(-2.6, 3.2, -1.6),
          endPos: perchTarget.clone().add(new THREE.Vector3(-1.1, 0.45, 1.4)),
          startTarget: winEntry.clone(),
          endTarget: perchTarget.clone(),
          startFov: 44,
          endFov: 38,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else if (t < 38.2) {
        // Close-up: Soldier carefully detaches the cipher capsule from the pigeon's leg
        const detP = smoothstep(35.6, 38.0, t);
        const perchTarget = stationedSoldierPos.clone().add(new THREE.Vector3(-0.22, 1.18, 0.34));
        this.pigeon.root.position.copy(perchTarget);
        this.pigeon.root.rotation.y = -0.35;
        updateCarrierPigeon(this.pigeon, this.animTime, { flying: false });
        poseRoyalCharacter(c.messenger, 'inspect_leg', this.animTime, 1.0);

        const legWorld = new THREE.Vector3();
        this.pigeon.legAttachAnchor.getWorldPosition(legWorld);
        const handTarget = stationedSoldierPos.clone().add(new THREE.Vector3(-0.35, 1.04, 0.44));
        this.spyReportMsg.root.position.lerpVectors(legWorld, handTarget, detP);
        updatePigeonMessageState(this.spyReportMsg, 'capsule', 1, this.animTime);

        const shot: CameraShotSpec = {
          id: 's04_remove_from_leg',
          kind: 'extremeCloseUp',
          startTime: 35.6,
          endTime: 38.2,
          startPos: legWorld.clone().add(new THREE.Vector3(-0.55, 0.16, 0.85)),
          endPos: legWorld.clone().add(new THREE.Vector3(-0.36, 0.08, 0.56)),
          startTarget: legWorld.clone(),
          endTarget: handTarget.clone(),
          startFov: 34,
          endFov: 28,
          easing: 'easeInOutCubic',
          dofBlurMax: 0.3,
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else if (t < 40.4) {
        // Soldier delivers the cipher packet to the Second King seated beneath the Blood Moon rays
        this.pigeon.root.visible = false;
        const delivP = smoothstep(38.2, 40.4, t);
        c.messenger.root.position.lerpVectors(stationedSoldierPos, this.blackChamber.messengerKneelPos, delivP);
        c.messenger.root.rotation.y = Math.PI - 0.15;
        poseRoyalCharacter(c.messenger, delivP < 0.72 ? 'marching' : 'kneeling', this.animTime, 1.0);

        const msgStart = stationedSoldierPos.clone().add(new THREE.Vector3(-0.35, 1.04, 0.44));
        const kingHand = this.blackChamber.throneSlot.position.clone().add(new THREE.Vector3(0, 1.85, 0.88));
        this.spyReportMsg.root.position.lerpVectors(msgStart, kingHand, smoothstep(39.4, 40.4, t));
        updatePigeonMessageState(this.spyReportMsg, 'capsule', 1, this.animTime);

        const shot: CameraShotSpec = {
          id: 's04_deliver_to_king',
          kind: 'dolly',
          startTime: 38.2,
          endTime: 40.4,
          startPos: new THREE.Vector3(1.6, 2.2, -2.1),
          endPos: new THREE.Vector3(1.25, 2.25, -4.3),
          startTarget: new THREE.Vector3(1.2, 1.3, -4.8),
          endTarget: kingHand.clone(),
          startFov: 40,
          endFov: 36,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else {
        // Close-up: Second King unfolds & reads the Spy's dispatch; court reacts gravely
        this.pigeon.root.visible = false;
        c.messenger.root.position.copy(this.blackChamber.messengerKneelPos);
        c.messenger.root.rotation.y = Math.PI;
        poseRoyalCharacter(c.messenger, 'kneeling', this.animTime, 1.0);

        const unfoldP = smoothstep(40.4, 41.6, t);
        const readP = smoothstep(41.6, 44.5, t);
        const readPos = this.blackChamber.throneSlot.position.clone().add(new THREE.Vector3(0, 1.98, 0.96));
        this.spyReportMsg.root.position.copy(readPos);
        this.spyReportMsg.root.rotation.set(-0.2, 0, 0);
        this.spyReportMsg.root.scale.setScalar(1.42);
        updatePigeonMessageState(this.spyReportMsg, unfoldP < 0.7 ? 'folding' : 'open', 1 - unfoldP, this.animTime);
        this.fireCueOnce('s04_unfurl', () => this.bridge.soundEngine.playParchmentUnfurl());

        poseRoyalCharacter(c.king, 'reading', this.animTime, readP);
        poseRoyalCharacter(c.queen, 'ready', this.animTime, readP * 0.55);
        poseRoyalCharacter(c.knights[0], 'ready', this.animTime, readP * 0.4);

        const shot: CameraShotSpec =
          t < 42.8
            ? {
                id: 's04_message_read_cu',
                kind: 'extremeCloseUp',
                startTime: 40.4,
                endTime: 42.8,
                startPos: readPos.clone().add(new THREE.Vector3(0.16, 0.1, 0.8)),
                endPos: readPos.clone().add(new THREE.Vector3(0.0, 0.05, 0.62)),
                startTarget: readPos.clone(),
                endTarget: readPos.clone(),
                startFov: 34,
                endFov: 28,
                easing: 'easeOutCubic',
                dofBlurMax: 0.3,
              }
            : {
                id: 's04_court_reaction',
                kind: 'dolly',
                startTime: 42.8,
                endTime: 44.5,
                startPos: readPos.clone().add(new THREE.Vector3(0, 0.1, 0.7)),
                endPos: new THREE.Vector3(-2.1, 2.75, -3.2),
                startTarget: readPos.clone(),
                endTarget: new THREE.Vector3(0.6, 1.9, -7.2),
                startFov: 30,
                endFov: 44,
                easing: 'easeInOutCubic',
                dofBlurMax: 0.05,
              };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      this.spyReportMsg.root.scale.setScalar(t >= 40.4 ? 1.42 : 1.0);
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 05 (44.5 – 55.0s): THE KING'S REPLY
    // Writing reply -> Fold & tie to pigeon -> Release & return flight tracking
    // -------------------------------------------------------------------------
    if (t < 55.0) {
      if (t < 50.8) {
        this.blackChamber.root.visible = true;
        this.blackChamber.setBloodMoonWindowActive?.(true, 1.0);
        this.applyStageAtmosphere('chamber', 0x160a10, 0.015, 1.15);
        this.blackChamber.torchSystem.update(dt);
        this.blackChamber.updateBanners(this.animTime);
        this.tickCastAnimations(this.blackCast, dt);
        this.stageCourtIdle(this.blackChamber, this.blackCast, this.animTime);

        const deskPos = (this.blackChamber.writingDeskPos ?? new THREE.Vector3(2.05, 0, -5.05)).clone();
        const surfacePos = deskPos.clone().add(new THREE.Vector3(0, 0.94, 0));

        // Second King moves cleanly beside the writing desk to author & seal the recall
        this.blackCast.king.root.position.copy(deskPos).add(new THREE.Vector3(-0.92, 0, 0.1));
        this.blackCast.king.root.rotation.y = Math.PI * 0.45;
        this.kingReplyMsg.root.visible = true;
        this.kingReplyMsg.root.scale.setScalar(1.28);
        this.pigeon.root.visible = true;

        if (t < 47.8) {
          const wp = smoothstep(44.5, 47.8, t);
          poseRoyalCharacter(this.blackCast.king, 'writing', this.animTime, wp);
          this.kingReplyMsg.root.position.copy(surfacePos);
          this.kingReplyMsg.root.rotation.set(-Math.PI * 0.46, 0.12, 0);
          updatePigeonMessageState(this.kingReplyMsg, 'writing', wp, this.animTime);
          this.fireCueOnce('s05_quill', () => this.bridge.soundEngine.playQuillWrite?.());

          this.pigeon.root.position.copy(surfacePos).add(new THREE.Vector3(0.42, 0.12, -0.18));
          this.pigeon.root.rotation.y = -0.6;
          updateCarrierPigeon(this.pigeon, this.animTime, { flying: false });

          const shot: CameraShotSpec = {
            id: 's05_reply_writing_cu',
            kind: 'extremeCloseUp',
            startTime: 44.5,
            endTime: 47.8,
            startPos: surfacePos.clone().add(new THREE.Vector3(0.42, 0.55, 0.95)),
            endPos: surfacePos.clone().add(new THREE.Vector3(0.08, 0.42, 0.58)),
            startTarget: surfacePos.clone(),
            endTarget: surfacePos.clone(),
            startFov: 36,
            endFov: 29,
            easing: 'easeInOutCubic',
            dofBlurMax: 0.28,
          };
          this.camDirector.applyShot(cam, shot, t, dt);
        } else {
          const fp = smoothstep(47.8, 49.2, t);
          const tieP = smoothstep(49.2, 50.8, t);
          poseRoyalCharacter(this.blackCast.king, 'inspect_leg', this.animTime, tieP);

          const perch = surfacePos.clone().add(new THREE.Vector3(0.32, 0.14, 0.04));
          this.pigeon.root.position.copy(perch);
          this.pigeon.root.rotation.y = -0.5;
          updateCarrierPigeon(this.pigeon, this.animTime, { flying: false });

          const legWorld = new THREE.Vector3();
          this.pigeon.legAttachAnchor.getWorldPosition(legWorld);

          if (tieP <= 0.02) {
            this.kingReplyMsg.root.position.copy(surfacePos);
            this.kingReplyMsg.root.rotation.set(-Math.PI * 0.46, 0.12, 0);
            updatePigeonMessageState(this.kingReplyMsg, 'folding', fp, this.animTime);
          } else {
            this.kingReplyMsg.root.position.lerpVectors(surfacePos, legWorld, tieP);
            this.kingReplyMsg.root.rotation.set(0, -0.4, 0);
            updatePigeonMessageState(this.kingReplyMsg, 'capsule', 1, this.animTime);
          }

          const shot: CameraShotSpec = {
            id: 's05_fold_tie_cu',
            kind: 'extremeCloseUp',
            startTime: 47.8,
            endTime: 50.8,
            startPos: perch.clone().add(new THREE.Vector3(-0.35, 0.34, 0.72)),
            endPos: legWorld.clone().add(new THREE.Vector3(-0.22, 0.14, 0.54)),
            startTarget: surfacePos.clone().lerp(perch, 0.5),
            endTarget: legWorld.clone(),
            startFov: 32,
            endFov: 28,
            easing: 'easeInOutCubic',
            dofBlurMax: 0.3,
          };
          this.camDirector.applyShot(cam, shot, t, dt);
        }
      } else {
        // Pigeon released back into the Blood Moon night sky returning toward the Spy
        this.flightEnv.root.visible = true;
        this.applyStageAtmosphere('flight', 0x17080d, 0.011, 1.05);
        this.flightEnv.update(this.animTime);
        this.fireCueOnce('s05_wings', () => this.bridge.soundEngine.playPigeonWingFlap?.());

        const retP = smoothstep(50.8, 55.0, t);
        const returnCurve = new THREE.QuadraticBezierCurve3(
          this.flightEnv.pigeonPathEnd,
          this.flightEnv.pigeonPathMid,
          this.flightEnv.pigeonPathStart
        );
        const pigeonPos = returnCurve.getPoint(retP);
        const returnDir = returnCurve.getTangent(retP);

        this.pigeon.root.visible = true;
        this.pigeon.root.position.copy(pigeonPos);
        this.pigeon.root.rotation.y = Math.atan2(returnDir.x, returnDir.z);
        updateCarrierPigeon(this.pigeon, this.animTime, { flying: true, flapSpeed: 15.5, bankRad: 0.14 });

        const legWorld = new THREE.Vector3();
        this.pigeon.legAttachAnchor.getWorldPosition(legWorld);
        this.kingReplyMsg.root.visible = true;
        this.kingReplyMsg.root.scale.setScalar(1.0);
        this.kingReplyMsg.root.position.copy(legWorld);
        this.kingReplyMsg.root.rotation.set(0, this.pigeon.root.rotation.y, 0);
        updatePigeonMessageState(this.kingReplyMsg, 'capsule', 1, this.animTime);

        const departBlend = smoothstep(0.0, 0.42, retP);
        const fortressLaunchCam = pigeonPos.clone().add(new THREE.Vector3(-2.6, 1.05, 3.1));
        const cruiseCam = pigeonPos.clone().add(new THREE.Vector3(1.45, 0.45, 2.05));
        const trackCamPos = fortressLaunchCam.lerp(cruiseCam, departBlend);

        const fortressLook = pigeonPos.clone().lerp(
          this.flightEnv.riverFortressPos.clone().add(new THREE.Vector3(-1.0, 4.2, 0)),
          0.35 * (1 - departBlend)
        );
        const westLook = pigeonPos.clone().add(new THREE.Vector3(-1.2, 0.18, -0.9));
        const trackLookAt = fortressLook.lerp(westLook, departBlend);

        const shot: CameraShotSpec = {
          id: 's05_flight_track',
          kind: 'tracking',
          startTime: 50.8,
          endTime: 55.0,
          startPos: trackCamPos.clone(),
          endPos: trackCamPos.clone(),
          startTarget: trackLookAt.clone(),
          endTarget: trackLookAt.clone(),
          startFov: 36,
          endFov: 42,
          easing: 'easeInOutCubic',
          dofBlurMax: 0,
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 06 (55.0 – 65.5s): THE SPY'S RETURN IS DISCOVERED
    // Pigeon returns -> Spy reads reply -> Soldier spots exchange -> Reports to Knight -> Army urgency
    // -------------------------------------------------------------------------
    if (t < 65.5) {
      this.borderEnv.root.visible = true;
      this.applyStageAtmosphere('border', 0x16121b, 0.015, 1.12);
      this.borderEnv.update(dt, this.animTime);

      this.spyRig.root.visible = true;
      this.spyRig.root.position.copy(this.borderEnv.spyPos);
      this.spyRig.root.rotation.y = Math.PI * 0.85;
      updateCharacterAnimation(this.spyRig, dt);

      const witnessStart = new THREE.Vector3(-1.4, 0, -2.5);
      const knightPos = new THREE.Vector3(1.2, 0, -9.5);
      this.campWitnessSoldier.root.visible = true;
      this.campKnightCommander.root.visible = true;
      this.campKnightCommander.root.position.copy(knightPos);
      updateCharacterAnimation(this.campWitnessSoldier, dt);
      updateCharacterAnimation(this.campKnightCommander, dt);

      if (t < 59.5) {
        // Pigeon lands beside Spy; Spy removes and reads King's reply
        const landP = smoothstep(55.0, 56.6, t);
        const readP = smoothstep(56.6, 59.5, t);
        const spyArmPos = this.borderEnv.spyPos.clone().add(new THREE.Vector3(0.32, 1.12, 0.34));
        const pPos = new THREE.Vector3().lerpVectors(
          spyArmPos.clone().add(new THREE.Vector3(2.8, 2.2, -3.5)),
          spyArmPos,
          landP
        );

        this.pigeon.root.visible = true;
        this.pigeon.root.position.copy(pPos);
        this.pigeon.root.rotation.y = -0.7;
        updateCarrierPigeon(this.pigeon, this.animTime, { flying: landP < 0.94 });

        this.kingReplyMsg.root.visible = true;
        this.kingReplyMsg.root.scale.setScalar(1.25);
        if (readP < 0.15) {
          const legWorld = new THREE.Vector3();
          this.pigeon.legAttachAnchor.getWorldPosition(legWorld);
          this.kingReplyMsg.root.position.copy(legWorld);
          updatePigeonMessageState(this.kingReplyMsg, 'capsule', 1, this.animTime);
          poseRoyalCharacter(this.spyRig, 'inspect_leg', this.animTime, landP);
        } else {
          this.kingReplyMsg.root.position.copy(this.borderEnv.spyPos).add(new THREE.Vector3(0.18, 1.16, 0.56));
          this.kingReplyMsg.root.rotation.set(-0.18, 0.25, 0);
          updatePigeonMessageState(this.kingReplyMsg, 'open', 1, this.animTime);
          poseRoyalCharacter(this.spyRig, 'reading', this.animTime, readP);
        }

        this.campWitnessSoldier.root.position.copy(witnessStart);
        this.campWitnessSoldier.root.rotation.y = -0.35;
        poseRoyalCharacter(this.campWitnessSoldier, 'idle', this.animTime);
        poseRoyalCharacter(this.campKnightCommander, 'idle', this.animTime);

        const shot: CameraShotSpec = {
          id: 's06_spy_reads_reply',
          kind: 'dolly',
          startTime: 55.0,
          endTime: 59.5,
          startPos: this.borderEnv.spyPos.clone().add(new THREE.Vector3(1.6, 1.4, 2.2)),
          endPos: this.borderEnv.spyPos.clone().add(new THREE.Vector3(0.45, 1.25, 1.25)),
          startTarget: spyArmPos.clone(),
          endTarget: this.borderEnv.spyPos.clone().add(new THREE.Vector3(0.12, 1.15, 0.35)),
          startFov: 40,
          endFov: 32,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else if (t < 62.5) {
        // Spy prepares to slip away; Witness soldier spots exchange and hurries to Knight commander
        poseRoyalCharacter(this.spyRig, 'marching', this.animTime);
        this.spyRig.root.position.lerpVectors(
          this.borderEnv.spyPos,
          this.borderEnv.spyPos.clone().add(new THREE.Vector3(-2.6, 0, 1.8)),
          smoothstep(59.5, 62.5, t)
        );
        const runP = smoothstep(60.2, 62.5, t);
        const reportPos = knightPos.clone().add(new THREE.Vector3(-0.7, 0, 1.2));
        this.campWitnessSoldier.root.position.lerpVectors(witnessStart, reportPos, runP);
        this.campWitnessSoldier.root.rotation.y = Math.PI * 0.85;
        poseRoyalCharacter(this.campWitnessSoldier, 'marching', this.animTime * 1.25);
        this.campKnightCommander.root.rotation.y = 0.35;
        poseRoyalCharacter(this.campKnightCommander, 'idle', this.animTime);

        const shot: CameraShotSpec = {
          id: 's06_witness_spots',
          kind: 'dolly',
          startTime: 59.5,
          endTime: 62.5,
          startPos: new THREE.Vector3(1.4, 2.8, 1.4),
          endPos: new THREE.Vector3(-1.2, 2.1, -4.8),
          startTarget: witnessStart.clone().add(new THREE.Vector3(0, 1.0, 0)),
          endTarget: knightPos.clone().add(new THREE.Vector3(0, 1.2, 0)),
          startFov: 42,
          endFov: 38,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else {
        // Soldier delivers breach report; Knight commander turns toward assembled army with urgency
        const reportPos = knightPos.clone().add(new THREE.Vector3(-0.7, 0, 1.2));
        this.campWitnessSoldier.root.position.copy(reportPos);
        this.campWitnessSoldier.root.rotation.y = Math.PI * 0.85;
        poseRoyalCharacter(this.campWitnessSoldier, 'salute', this.animTime, 1.0);

        const turnP = smoothstep(62.5, 65.5, t);
        this.campKnightCommander.root.rotation.y = THREE.MathUtils.lerp(0.35, Math.PI, turnP);
        poseRoyalCharacter(this.campKnightCommander, 'ready', this.animTime, turnP);
        this.fireCueOnce('s06_alert', () => this.bridge.soundEngine.playWarDrumStrike(true));

        const shot: CameraShotSpec = {
          id: 's06_knight_turns_army',
          kind: 'orbital',
          startTime: 62.5,
          endTime: 65.5,
          startPos: knightPos.clone().add(new THREE.Vector3(-2.4, 2.1, 3.2)),
          endPos: knightPos.clone().add(new THREE.Vector3(2.8, 2.5, 2.8)),
          startTarget: knightPos.clone().add(new THREE.Vector3(0, 1.35, 0)),
          endTarget: new THREE.Vector3(0, 1.4, -15.0),
          startFov: 38,
          endFov: 44,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 07 (65.5 – 76.0s): THE SPY RETURNS TO THE OPPOSING CROWN
    // Formal royal knighting ceremony preserving exact Spy identity -> Spy-Knight
    // -------------------------------------------------------------------------
    if (t < 76.0) {
      this.blackChamber.root.visible = true;
      this.blackChamber.setBloodMoonWindowActive?.(true, 0.75);
      this.applyStageAtmosphere('chamber');
      this.blackChamber.torchSystem.update(dt);
      this.blackChamber.updateBanners(this.animTime);
      this.tickCastAnimations(this.blackCast, dt);
      this.stageCourtIdle(this.blackChamber, this.blackCast, this.animTime);

      const c = this.blackCast;
      this.spyRig.root.visible = true;
      updateCharacterAnimation(this.spyRig, dt);

      const kneelSpot = this.blackChamber.messengerKneelPos.clone().add(new THREE.Vector3(0, 0, -0.5));
      const kingStepSpot = this.blackChamber.throneSlot.position.clone().add(new THREE.Vector3(0, 0, 1.4));

      if (t < 68.4) {
        // Spy walks up and kneels before the Second King
        const ap = smoothstep(65.5, 67.4, t);
        const kp = smoothstep(67.4, 68.4, t);
        this.spyRig.root.position.lerpVectors(new THREE.Vector3(0, 0, 2.5), kneelSpot, ap);
        this.spyRig.root.rotation.y = Math.PI;
        poseRoyalCharacter(this.spyRig, kp > 0.05 ? 'kneel_receive' : 'marching', this.animTime, kp);

        const shot: CameraShotSpec = {
          id: 's07_spy_kneel',
          kind: 'dolly',
          startTime: 65.5,
          endTime: 68.4,
          startPos: new THREE.Vector3(2.8, 2.4, 1.5),
          endPos: new THREE.Vector3(-1.85, 2.0, -2.1),
          startTarget: kneelSpot.clone().add(new THREE.Vector3(0, 1.1, 0)),
          endTarget: kneelSpot.clone().add(new THREE.Vector3(0, 1.0, -1.6)),
          startFov: 44,
          endFov: 38,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else if (t < 73.0) {
        // King steps down, grants Royal Knight insignia & blade onto the Spy
        const stepP = smoothstep(68.4, 69.8, t);
        const awardP = smoothstep(69.8, 72.4, t);
        c.king.root.position.lerpVectors(this.blackChamber.throneSlot.position, kingStepSpot, stepP);
        c.king.root.rotation.y = 0;
        poseRoyalCharacter(c.king, 'salute', this.animTime, awardP);

        this.spyRig.root.position.copy(kneelSpot);
        this.spyRig.root.rotation.y = Math.PI;
        poseRoyalCharacter(this.spyRig, 'kneel_receive', this.animTime, 1.0);

        this.knightInsignia.root.visible = true;
        const swordStart = kingStepSpot.clone().add(new THREE.Vector3(0.38, 1.45, 0.55));
        const shoulderSpot = kneelSpot.clone().add(new THREE.Vector3(0.05, 1.22, 0.1));
        this.knightInsignia.root.position.lerpVectors(swordStart, shoulderSpot, awardP);
        this.knightInsignia.root.rotation.set(0.35 + awardP * 0.5, 0, -0.35);

        if (awardP > 0.72 && !this.spyPromoted) {
          this.spyPromoted = true;
          promoteSpyToRoyalKnight(this.spyRig, createKnightInsigniaRig().root);
          this.fireCueOnce('s07_knighting_chime', () => this.bridge.soundEngine.playCeremonyChime?.());
        }

        const shot: CameraShotSpec = {
          id: 's07_knighting_cu',
          kind: 'extremeCloseUp',
          startTime: 68.4,
          endTime: 73.0,
          startPos: new THREE.Vector3(-1.85, 2.0, -2.1),
          endPos: kneelSpot.clone().add(new THREE.Vector3(1.28, 1.42, 1.35)),
          startTarget: kneelSpot.clone().add(new THREE.Vector3(0, 1.0, -1.2)),
          endTarget: shoulderSpot.clone(),
          startFov: 38,
          endFov: 32,
          easing: 'easeInOutCubic',
          dofBlurMax: 0.25,
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else {
        // Newly promoted Spy-Knight rises in golden Knight insignia + spy cloak; entire court salutes!
        this.knightInsignia.root.visible = false;
        const riseP = smoothstep(73.0, 74.6, t);
        c.king.root.position.copy(kingStepSpot);
        poseRoyalCharacter(c.king, 'ready', this.animTime, 0.7);
        this.spyRig.root.position.copy(kneelSpot);
        this.spyRig.root.rotation.y = Math.PI;
        poseRoyalCharacter(this.spyRig, 'salute', this.animTime, riseP);

        poseRoyalCharacter(c.queen, 'salute', this.animTime, riseP);
        c.bishops.forEach((b) => poseRoyalCharacter(b, 'salute', this.animTime, riseP));
        c.rooks.forEach((r) => poseRoyalCharacter(r, 'salute', this.animTime, riseP));

        const shot: CameraShotSpec = {
          id: 's07_court_recognition',
          kind: 'dolly',
          startTime: 73.0,
          endTime: 76.0,
          startPos: kneelSpot.clone().add(new THREE.Vector3(1.28, 1.42, 1.35)),
          endPos: new THREE.Vector3(-2.6, 2.8, 0.6),
          startTarget: kneelSpot.clone().add(new THREE.Vector3(0, 1.2, 0)),
          endTarget: new THREE.Vector3(0, 1.6, -5.8),
          startFov: 34,
          endFov: 44,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 08 (76.0 – 85.5s): THE KING ORDERS MILITARY MOBILIZATION (Kingdom 2)
    // Single continuous mobilization featuring Spy-Knight, Bishop, Rook, Pawns
    // -------------------------------------------------------------------------
    if (t < 85.5) {
      this.blackChamber.root.visible = true;
      this.blackChamber.setBloodMoonWindowActive?.(true, 0.55);
      this.applyStageAtmosphere(t < 80.5 ? 'chamber' : 'corridor');
      this.blackChamber.torchSystem.update(dt);
      this.blackChamber.updateBanners(this.animTime);
      this.tickCastAnimations(this.blackCast, dt);

      const c = this.blackCast;
      this.spyRig.root.visible = true;
      updateCharacterAnimation(this.spyRig, dt);
      if (!this.spyPromoted) {
        this.spyPromoted = true;
        promoteSpyToRoyalKnight(this.spyRig, createKnightInsigniaRig().root);
      }

      if (t < 80.5) {
        // King rises and delivers exact mobilization decree while Spy-Knight leads court formation
        const cmdP = smoothstep(76.0, 80.5, t);
        this.stageCourtIdle(this.blackChamber, c, this.animTime);
        poseRoyalCharacter(c.king, 'standing_up', this.animTime, cmdP);
        poseRoyalCharacter(c.queen, 'ready', this.animTime, cmdP);
        c.bishops.forEach((b) => poseRoyalCharacter(b, 'standing_up', this.animTime, cmdP));
        c.rooks.forEach((r) => poseRoyalCharacter(r, 'standing_up', this.animTime, cmdP));
        c.pawns.forEach((p) => poseRoyalCharacter(p, 'salute', this.animTime, cmdP));

        this.spyRig.root.position.set(1.15, 0, -4.4);
        this.spyRig.root.rotation.y = 0;
        poseRoyalCharacter(this.spyRig, 'salute', this.animTime, cmdP);
        this.fireCueOnce('s08_command', () => this.bridge.soundEngine.playOrchestralSwell('command'));

        const shot: CameraShotSpec = {
          id: 's08_mobilize_order',
          kind: 'crane',
          startTime: 76.0,
          endTime: 80.5,
          startPos: new THREE.Vector3(-2.6, 2.8, 0.6),
          endPos: new THREE.Vector3(2.4, 3.2, -1.6),
          startTarget: new THREE.Vector3(0, 1.75, -6.5),
          endTarget: new THREE.Vector3(0.4, 1.4, -5.2),
          startFov: 44,
          endFov: 42,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else {
        // Second Kingdom army (led by King, Spy-Knight, Bishop, Rook, Pawns) marches through gates
        const mp = smoothstep(80.5, 85.5, t);
        this.blackChamber.setExitGatesOpen(smoothstep(82.0, 84.8, t));
        const leadZ = THREE.MathUtils.lerp(1.5, this.blackChamber.corridorEndZ - 2.0, mp);

        const place = (rig: RoyalCharacterRig, x: number, dz: number) => {
          rig.root.position.set(x, 0, leadZ + dz);
          rig.root.rotation.y = 0;
          poseRoyalCharacter(rig, 'marching', this.animTime);
        };
        place(c.king, 0, 0);
        place(this.spyRig, 1.05, -1.1);
        place(c.knights[0], -1.05, -1.1);
        place(c.queen, 0, -2.2);
        place(c.bishops[0], -1.1, -3.4);
        place(c.bishops[1], 1.1, -3.4);
        place(c.rooks[0], -1.2, -4.7);
        place(c.rooks[1], 1.2, -4.7);
        c.pawns.forEach((p, idx) => place(p, idx % 2 === 0 ? -0.95 : 0.95, -6.0 - Math.floor(idx / 2) * 1.2));

        this.marchStepTimer += dt;
        if (this.marchStepTimer >= 0.38) {
          this.marchStepTimer = 0;
          if (this.cinematicAudio) this.bridge.soundEngine.playMarchStep(true);
        }

        const shot: CameraShotSpec = {
          id: 's08_army_gates',
          kind: 'tracking',
          startTime: 80.5,
          endTime: 85.5,
          startPos: new THREE.Vector3(-1.8, 2.3, 6.2),
          endPos: new THREE.Vector3(0.4, 2.6, this.blackChamber.corridorEndZ + 1.2),
          startTarget: new THREE.Vector3(0, 1.4, 0.5),
          endTarget: new THREE.Vector3(0, 1.35, leadZ - 1.5),
          startFov: 44,
          endFov: 46,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 09 (85.5 – 94.5s): THE FIRST KING'S ARMY ADVANCES (Kingdom 1)
    // Knight reports spy breach -> First King deploys Bishops, Rooks, Knights, Pawns
    // -------------------------------------------------------------------------
    if (t < 94.5) {
      this.whiteChamber.root.visible = true;
      this.applyStageAtmosphere(t < 89.8 ? 'chamber' : 'corridor');
      this.whiteChamber.torchSystem.update(dt);
      this.whiteChamber.updateBanners(this.animTime);
      this.tickCastAnimations(this.whiteCast, dt);

      const c = this.whiteCast;
      if (t < 89.8) {
        const repP = smoothstep(85.5, 89.8, t);
        this.stageCourtIdle(this.whiteChamber, c, this.animTime);
        c.knights[0].root.position.set(0, 0, -4.4);
        c.knights[0].root.rotation.y = Math.PI;
        poseRoyalCharacter(c.knights[0], 'ready', this.animTime, repP);
        poseRoyalCharacter(c.king, 'standing_up', this.animTime, smoothstep(87.0, 89.6, t));
        c.bishops.forEach((b) => poseRoyalCharacter(b, 'standing_up', this.animTime, repP));
        c.rooks.forEach((r) => poseRoyalCharacter(r, 'standing_up', this.animTime, repP));
        c.pawns.forEach((p) => poseRoyalCharacter(p, 'salute', this.animTime, repP));

        this.fireCueOnce('s09_horns', () => this.bridge.soundEngine.playWarHorns());

        const shot: CameraShotSpec = {
          id: 's09_knight_report_king',
          kind: 'dolly',
          startTime: 85.5,
          endTime: 89.8,
          startPos: new THREE.Vector3(2.4, 2.5, -1.2),
          endPos: new THREE.Vector3(-2.1, 3.0, -2.5),
          startTarget: new THREE.Vector3(0, 1.5, -5.8),
          endTarget: new THREE.Vector3(0, 1.85, -7.2),
          startFov: 44,
          endFov: 42,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else {
        const mp = smoothstep(89.8, 94.5, t);
        this.whiteChamber.setExitGatesOpen(smoothstep(91.0, 93.8, t));
        const leadZ = THREE.MathUtils.lerp(1.5, this.whiteChamber.corridorEndZ - 2.0, mp);

        const place = (rig: RoyalCharacterRig, x: number, dz: number) => {
          rig.root.position.set(x, 0, leadZ + dz);
          rig.root.rotation.y = 0;
          poseRoyalCharacter(rig, 'marching', this.animTime);
        };
        place(c.king, 0, 0);
        place(c.knights[0], -1.1, -1.25);
        place(c.knights[1], 1.1, -1.25);
        place(c.queen, 0, -2.35);
        place(c.bishops[0], -1.1, -3.55);
        place(c.bishops[1], 1.1, -3.55);
        place(c.rooks[0], -1.2, -4.85);
        place(c.rooks[1], 1.2, -4.85);
        c.pawns.forEach((p, idx) => place(p, idx % 2 === 0 ? -0.95 : 0.95, -6.1 - Math.floor(idx / 2) * 1.2));

        this.warDrumTimer += dt;
        if (this.warDrumTimer >= 0.44) {
          this.warDrumTimer = 0;
          if (this.cinematicAudio) this.bridge.soundEngine.playWarDrumStrike(false);
        }

        const shot: CameraShotSpec = {
          id: 's09_first_army_march',
          kind: 'tracking',
          startTime: 89.8,
          endTime: 94.5,
          startPos: new THREE.Vector3(1.8, 2.3, 6.2),
          endPos: new THREE.Vector3(-0.3, 2.5, this.whiteChamber.corridorEndZ + 1.2),
          startTarget: new THREE.Vector3(0, 1.4, 0.5),
          endTarget: new THREE.Vector3(0, 1.35, leadZ - 1.5),
          startFov: 44,
          endFov: 46,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 10 (94.5 – 104.5s): SUNRISE — BOTH ARMIES MEET
    // Blood Moon vanishes -> Golden sunrise -> Unified gold formations -> Close-ups -> Kings gaze
    // -------------------------------------------------------------------------
    if (t < 104.5) {
      this.sunriseBattleEnv.root.visible = true;
      this.battlefieldGroup.visible = true;
      const sunMix = smoothstep(94.5, 97.5, t);
      this.sunriseBattleEnv.setPhaseMix(0.35 + sunMix * 0.65, 0, 0);
      this.sunriseBattleEnv.update(dt, this.animTime);
      this.applyStageAtmosphere('battlefield', 0x543c28, 0.008, 1.24);

      const marchArrive = smoothstep(94.5, 98.2, t);
      for (const u of this.battlefieldUnits) {
        u.rig.root.visible = true;
        setCharacterTransformBlend(u.rig, 0, u.side); // 100% Unified Royal Gold!
        u.rig.root.position.lerpVectors(u.startPos, u.fieldPos, marchArrive);
        u.rig.root.rotation.y = u.targetRotY;
        updateCharacterAnimation(u.rig, dt);
        poseRoyalCharacter(u.rig, marchArrive < 0.96 ? 'marching' : 'ready', this.animTime, 0.5);
      }

      if (t < 98.2) {
        // Wide aerial sunrise establishing shot showing both opposing gold armies converging
        this.fireCueOnce('s10_sunrise_swell', () => this.bridge.soundEngine.playOrchestralSwell('march'));
        const shot: CameraShotSpec = {
          id: 's10_sunrise_aerial',
          kind: 'crane',
          startTime: 94.5,
          endTime: 98.2,
          startPos: new THREE.Vector3(0, 7.2, 8.8),
          midPos: new THREE.Vector3(4.2, 4.8, 4.4),
          endPos: new THREE.Vector3(3.4, 2.3, 3.8),
          startTarget: new THREE.Vector3(0, 0.25, 0),
          endTarget: new THREE.Vector3(0, 0.35, 0),
          startFov: 50,
          endFov: 44,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else if (t < 102.0) {
        // Close-ups gliding down ranks (Kings, Queens, Bishops, Knights/Spy-Knight, Rooks, Pawns)
        const shot: CameraShotSpec = {
          id: 's10_rank_closeups',
          kind: 'dolly',
          startTime: 98.2,
          endTime: 102.0,
          startPos: new THREE.Vector3(-2.6, 0.98, 2.4),
          midPos: new THREE.Vector3(2.2, 0.92, 0.6),
          endPos: new THREE.Vector3(-2.1, 0.95, -2.2),
          startTarget: new THREE.Vector3(0, 0.42, 1.5),
          endTarget: new THREE.Vector3(0, 0.42, -1.5),
          startFov: 36,
          endFov: 36,
          easing: 'easeInOutCubic',
          dofBlurMax: 0.2,
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      } else {
        // Two Kings lock gazes directly across the sunlit centerline
        const wKing = this.bridge.boardToWorld(7, 4);
        const bKing = this.bridge.boardToWorld(0, 4);
        const midKing = new THREE.Vector3(0, 0.45, (wKing.z + bKing.z) * 0.5);
        const shot: CameraShotSpec = {
          id: 's10_kings_gaze',
          kind: 'orbital',
          startTime: 102.0,
          endTime: 104.5,
          startPos: new THREE.Vector3(-2.1, 1.25, 0.95),
          endPos: new THREE.Vector3(2.1, 1.35, 0.55),
          startTarget: midKing.clone(),
          endTarget: midKing.clone(),
          startFov: 34,
          endFov: 38,
          easing: 'easeInOutCubic',
        };
        this.camDirector.applyShot(cam, shot, t, dt);
      }
      return;
    }

    // -------------------------------------------------------------------------
    // SCENE 11 (104.5 – 116.0s): BATTLEFIELD TRANSFORMS INTO CHESSBOARD
    // Camera rises -> Altar, grid, runes & A-H/1-8 form -> Great Hall blends -> 32 morph -> Match handover
    // -------------------------------------------------------------------------
    const altarReveal = smoothstep(105.0, 109.2, t);
    const stepOnAltar = smoothstep(105.2, 108.8, t);
    const morphT = smoothstep(107.8, 113.2, t);
    const showGreatHall = t >= 110.0;

    this.sunriseBattleEnv.root.visible = !showGreatHall;
    this.sunriseBattleEnv.setPhaseMix(1.0, 0, altarReveal);
    this.sunriseBattleEnv.update(dt, this.animTime);

    this.battlefieldGroup.visible = true;
    this.bridge.setGreatHallVisible(showGreatHall);
    if (showGreatHall) {
      this.applyStageAtmosphere('battlefield', 0x160f06, 0.0135, 1.22);
      if (!this.greatHallEnvReady) {
        this.bridge.restoreRealmEnvironment();
        this.greatHallEnvReady = true;
      }
    } else {
      this.applyStageAtmosphere('battlefield', 0x543c28, 0.008, 1.24);
    }

    if (t >= 105.0 && t < 108.0) {
      this.fireCueOnce('s11_strings', () => this.bridge.soundEngine.playRisingStrings(2.8));
    }
    if (t >= 107.8) {
      this.fireCueOnce('s11_transform_pulse', () => {
        this.bridge.soundEngine.playTransformationPulse();
        this.bridge.soundEngine.playSubBassImpact(1.1);
      });
    }

    for (const u of this.battlefieldUnits) {
      u.rig.root.visible = t < 114.2;
      u.rig.root.position.lerpVectors(u.fieldPos, u.targetPos, stepOnAltar);
      u.rig.root.rotation.y = u.targetRotY;
      updateCharacterAnimation(u.rig, dt);
      poseRoyalCharacter(u.rig, stepOnAltar < 0.96 ? 'marching' : 'frozen', this.animTime);
      setCharacterTransformBlend(u.rig, morphT, u.side);
      if (t >= 113.0) {
        setCharacterOpacity(u.rig, 1 - smoothstep(113.0, 114.2, t));
      }
    }

    // Dual golden transformation shockwaves & spark cascade
    if (t >= 107.6 && t <= 113.5) {
      const wave1 = smoothstep(107.8, 111.5, t);
      this.shockwaveRingPrimary.visible = true;
      this.shockwaveRingPrimary.scale.setScalar(0.5 + wave1 * 4.2);
      this.shockwaveMatPrimary.opacity = (1 - wave1) * 0.85;

      const wave2 = smoothstep(108.4, 112.4, t);
      this.shockwaveRingSecondary.visible = wave2 > 0;
      this.shockwaveRingSecondary.scale.setScalar(0.5 + wave2 * 4.5);
      this.shockwaveMatSecondary.opacity = (1 - wave2) * 0.72;

      this.transformFlashLight.intensity = Math.sin(morphT * Math.PI) * 18;
      this.transformParticles.visible = true;
      const pOp = Math.sin(morphT * Math.PI) * 0.92;
      this.transformParticleMat.opacity = pOp;
      const pCount = this.transformParticleSeeds.length / 4;
      for (let i = 0; i < pCount; i++) {
        const bx = this.transformParticleSeeds[i * 4 + 0];
        const bz = this.transformParticleSeeds[i * 4 + 1];
        const ph = this.transformParticleSeeds[i * 4 + 2];
        const spd = this.transformParticleSeeds[i * 4 + 3];
        this.transformParticlePos[i * 3 + 0] = bx + Math.sin(this.animTime * 3 + ph * 6) * 0.08;
        this.transformParticlePos[i * 3 + 1] = 0.8 + ((ph + morphT * spd * 1.4) % 1.0) * 1.85;
        this.transformParticlePos[i * 3 + 2] = bz + Math.cos(this.animTime * 3 + ph * 6) * 0.08;
      }
      (this.transformParticles.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    } else {
      this.shockwaveRingPrimary.visible = false;
      this.shockwaveRingSecondary.visible = false;
      this.transformParticles.visible = false;
      this.transformFlashLight.intensity = 0;
    }

    // Live pieces fade cleanly in on the Altar once morph finishes
    this.bridge.setLivePiecesPresentation(t >= 113.0, 1.0);

    const endPose =
      this.destination === 'playing'
        ? this.bridge.getGameplayCameraPose()
        : { pos: new THREE.Vector3(0.0, 2.72, 3.65), lookAt: new THREE.Vector3(0, 0.88, -0.08) };
    const barRetract = evaluateEasing('easeInOutCubic', smoothstep(113.8, 115.9, t));

    const shot: CameraShotSpec =
      t < 112.5
        ? {
            id: 's11_altar_rise',
            kind: 'crane',
            startTime: 104.5,
            endTime: 112.5,
            startPos: new THREE.Vector3(2.1, 2.0, 0.6),
            midPos: new THREE.Vector3(2.8, 4.4, 3.6),
            endPos: new THREE.Vector3(0.0, 4.6, 3.8),
            startTarget: new THREE.Vector3(0, 1.0, 0),
            endTarget: new THREE.Vector3(0, 0.85, 0),
            startFov: 38,
            endFov: 45,
            easing: 'easeInOutCubic',
          }
        : {
            id: 's11_match_handover',
            kind: 'crane',
            startTime: 112.5,
            endTime: 116.0,
            startPos: new THREE.Vector3(0.0, 4.6, 3.8),
            endPos: endPose.pos.clone(),
            startTarget: new THREE.Vector3(0, 0.85, 0),
            endTarget: endPose.lookAt.clone(),
            startFov: 45,
            endFov: this.savedDefaultFov,
            easing: 'easeInOutQuint',
          };
    this.camDirector.applyShot(cam, shot, t, dt, { barRetract });
  }

  private evaluateCeasefireTimeline(t: number, dt: number): void {
    this.hideAllStages();
    const cam = this.bridge.camera;
    this.animTime += dt;

    this.sunriseBattleEnv.root.visible = true;
    this.ceasefireSurrogatesGroup.visible = true;

    const boardFade = 1.0 - smoothstep(0.0, 4.8, t);
    const sunsetMix = smoothstep(2.0, 10.0, t);
    this.sunriseBattleEnv.setPhaseMix(0.6, sunsetMix, boardFade);
    this.sunriseBattleEnv.update(dt, this.animTime);
    this.applyStageAtmosphere('battlefield', 0x45313e, 0.008, 1.2);

    this.fireCueOnce('ceasefire_music', () => this.bridge.soundEngine.playCeasefireResolution?.());

    // Keep surviving flank army & kings posed solemnly
    this.ceasefireWhiteKing.root.position.set(-1.6, 0, 2.4);
    this.ceasefireWhiteKing.root.rotation.y = Math.PI - 0.2;
    this.ceasefireBlackKing.root.position.set(-1.6, 0, -2.4);
    this.ceasefireBlackKing.root.rotation.y = 0.2;
    updateCharacterAnimation(this.ceasefireWhiteKing, dt);
    updateCharacterAnimation(this.ceasefireBlackKing, dt);

    for (const rig of this.ceasefireExtraRigs) {
      updateCharacterAnimation(rig, dt);
      poseRoyalCharacter(rig, 'idle', this.animTime);
    }

    const approach = smoothstep(5.5, 11.2, t);
    const clasp = smoothstep(11.4, 17.5, t);
    const release = smoothstep(18.0, 21.5, t);

    const wStart = new THREE.Vector3(0, 0, 2.4);
    const wMeet = new THREE.Vector3(0, 0, 0.72);
    const bStart = new THREE.Vector3(0, 0, -2.4);
    const bMeet = new THREE.Vector3(0, 0, -0.72);

    this.ceasefireWhiteRep.root.position.lerpVectors(wStart, wMeet, approach);
    this.ceasefireWhiteRep.root.rotation.y = Math.PI;
    this.ceasefireBlackRep.root.position.lerpVectors(bStart, bMeet, approach);
    this.ceasefireBlackRep.root.rotation.y = 0;

    updateCharacterAnimation(this.ceasefireWhiteRep, dt);
    updateCharacterAnimation(this.ceasefireBlackRep, dt);

    if (t < 11.2) {
      poseRoyalCharacter(this.ceasefireWhiteRep, approach > 0.05 && approach < 0.96 ? 'marching' : 'idle', this.animTime);
      poseRoyalCharacter(this.ceasefireBlackRep, approach > 0.05 && approach < 0.96 ? 'marching' : 'idle', this.animTime);
      poseRoyalCharacter(this.ceasefireWhiteKing, 'idle', this.animTime);
      poseRoyalCharacter(this.ceasefireBlackKing, 'idle', this.animTime);
    } else if (t < 18.2) {
      // Unobstructed formal handshake between highest surviving representatives
      poseRoyalCharacter(this.ceasefireWhiteRep, 'handshake', this.animTime, clasp);
      poseRoyalCharacter(this.ceasefireBlackRep, 'handshake', this.animTime, clasp);
      poseRoyalCharacter(this.ceasefireWhiteKing, 'idle', this.animTime);
      poseRoyalCharacter(this.ceasefireBlackKing, 'idle', this.animTime);
    } else {
      // Both Kings salute in mutual acknowledgment of peace
      poseRoyalCharacter(this.ceasefireWhiteRep, 'salute', this.animTime, release);
      poseRoyalCharacter(this.ceasefireBlackRep, 'salute', this.animTime, release);
      poseRoyalCharacter(this.ceasefireWhiteKing, 'salute', this.animTime, release);
      poseRoyalCharacter(this.ceasefireBlackKing, 'salute', this.animTime, release);
    }

    if (t < 6.0) {
      const shot: CameraShotSpec = {
        id: 'cf_board_to_field',
        kind: 'crane',
        startTime: 0,
        endTime: 6.0,
        startPos: new THREE.Vector3(0, 6.2, 5.4),
        endPos: new THREE.Vector3(4.6, 2.8, 3.8),
        startTarget: new THREE.Vector3(0, 0.5, 0),
        endTarget: new THREE.Vector3(0, 1.1, 0),
        startFov: 46,
        endFov: 42,
        easing: 'easeInOutCubic',
      };
      this.camDirector.applyShot(cam, shot, t, dt);
    } else if (t < 12.0) {
      const shot: CameraShotSpec = {
        id: 'cf_reps_approach',
        kind: 'dolly',
        startTime: 6.0,
        endTime: 12.0,
        startPos: new THREE.Vector3(4.6, 2.8, 3.8),
        endPos: new THREE.Vector3(2.45, 1.68, 1.35),
        startTarget: new THREE.Vector3(0, 1.1, 0),
        endTarget: new THREE.Vector3(0, 1.18, 0),
        startFov: 42,
        endFov: 34,
        easing: 'easeInOutCubic',
      };
      this.camDirector.applyShot(cam, shot, t, dt);
    } else if (t < 18.2) {
      // Close-up framing the clasped handshake cleanly from flank
      const shot: CameraShotSpec = {
        id: 'cf_handshake_cu',
        kind: 'extremeCloseUp',
        startTime: 12.0,
        endTime: 18.2,
        startPos: new THREE.Vector3(2.45, 1.68, 1.35),
        endPos: new THREE.Vector3(1.95, 1.48, 0.65),
        startTarget: new THREE.Vector3(0, 1.18, 0),
        endTarget: new THREE.Vector3(0, 1.14, 0),
        startFov: 34,
        endFov: 30,
        easing: 'easeInOutCubic',
        dofBlurMax: 0.25,
      };
      this.camDirector.applyShot(cam, shot, t, dt);
    } else {
      const shot: CameraShotSpec = {
        id: 'cf_kings_peace_wide',
        kind: 'crane',
        startTime: 18.2,
        endTime: 24.0,
        startPos: new THREE.Vector3(1.95, 1.48, 0.65),
        endPos: new THREE.Vector3(4.2, 3.1, 4.6),
        startTarget: new THREE.Vector3(0, 1.14, 0),
        endTarget: new THREE.Vector3(-0.6, 1.35, 0),
        startFov: 30,
        endFov: 44,
        easing: 'easeInOutCubic',
      };
      this.camDirector.applyShot(cam, shot, t, dt);
    }
  }

  private getCaptionForTime(t: number): string | null {
    const beats = this.phase === 'ceasefire' ? CEASEFIRE_CAPTIONS : OPENING_CAPTIONS;
    for (const c of beats) {
      if (t >= c.start && t <= c.end) return c.text;
    }
    return null;
  }

  private computeFadeCurtain(t: number): number {
    let timelineFade = 0;
    if (this.phase === 'ceasefire') {
      if (t < 0.7) timelineFade = 1 - smoothstep(0.0, 0.7, t);
      else if (t > CEASEFIRE_TOTAL_DURATION - 0.8) {
        timelineFade = smoothstep(CEASEFIRE_TOTAL_DURATION - 0.8, CEASEFIRE_TOTAL_DURATION, t);
      }
      return Math.max(timelineFade, this.manualSeekFade);
    }
    if (t < 0.7) timelineFade = 1 - smoothstep(0.0, 0.7, t);
    // Smooth, brief cross-dissolves strictly BETWEEN distinct scene/location switches (never concealing scroll or pigeon interactions)
    else if (t > 3.02 && t < 3.38) timelineFade = Math.sin(smoothstep(3.02, 3.38, t) * Math.PI) * 0.68;
    else if (t > 12.75 && t < 13.25) timelineFade = Math.sin(smoothstep(12.75, 13.25, t) * Math.PI) * 0.78;
    else if (t > 21.30 && t < 21.70) timelineFade = Math.sin(smoothstep(21.30, 21.70, t) * Math.PI) * 0.52;
    else if (t > 26.86 && t < 27.18) timelineFade = Math.sin(smoothstep(26.86, 27.18, t) * Math.PI) * 0.62;
    else if (t > 32.32 && t < 32.68) timelineFade = Math.sin(smoothstep(32.32, 32.68, t) * Math.PI) * 0.65;
    else if (t > 44.34 && t < 44.66) timelineFade = Math.sin(smoothstep(44.34, 44.66, t) * Math.PI) * 0.42;
    else if (t > 50.68 && t < 50.98) timelineFade = Math.sin(smoothstep(50.68, 50.98, t) * Math.PI) * 0.62;
    else if (t > 54.82 && t < 55.18) timelineFade = Math.sin(smoothstep(54.82, 55.18, t) * Math.PI) * 0.65;
    else if (t > 65.25 && t < 65.75) timelineFade = Math.sin(smoothstep(65.25, 65.75, t) * Math.PI) * 0.75;
    else if (t > 75.84 && t < 76.16) timelineFade = Math.sin(smoothstep(75.84, 76.16, t) * Math.PI) * 0.44;
    else if (t > 85.25 && t < 85.75) timelineFade = Math.sin(smoothstep(85.25, 85.75, t) * Math.PI) * 0.75;
    else if (t > 94.25 && t < 94.75) timelineFade = Math.sin(smoothstep(94.25, 94.75, t) * Math.PI) * 0.76;
    else if (t > 109.85 && t < 110.28) timelineFade = Math.sin(smoothstep(109.85, 110.28, t) * Math.PI) * 0.56;
    else if (this.destination === 'menu' && t > STORY_TOTAL_DURATION - 0.68) {
      timelineFade = smoothstep(STORY_TOTAL_DURATION - 0.68, STORY_TOTAL_DURATION, t) * 0.82;
    }
    return Math.max(timelineFade, this.manualSeekFade);
  }

  private broadcastState(force: boolean): void {
    const now = performance.now();
    if (!force && now - this.lastBroadcast < 65) return;
    this.lastBroadcast = now;

    if (this.phase === 'ceasefire') {
      const idx = this.elapsed < 6 ? 1 : this.elapsed < 12 ? 2 : this.elapsed < 18.2 ? 3 : 4;
      const titles = [
        'Battlefield Returns',
        'Honor the Fallen',
        'The Royal Handshake',
        'Dawn of Ceasefire',
      ];
      this.latestState = {
        active: this.active,
        paused: this.paused,
        phase: 'ceasefire',
        sceneIndex: idx,
        totalScenes: 4,
        sceneTitle: titles[idx - 1],
        chapterNumeral: ['I', 'II', 'III', 'IV'][idx - 1],
        chapterStarts: [0, 6 / 24, 12 / 24, 18.2 / 24],
        caption: this.getCaptionForTime(this.elapsed),
        progress: Math.max(0, Math.min(1, this.elapsed / CEASEFIRE_TOTAL_DURATION)),
        fadeOpacity: this.computeFadeCurtain(this.elapsed),
        whipBlur: 0,
        dofBlur: this.camDirector.lens.dofBlur * (this.reducedEffects ? 0.3 : 1.0),
        flashOpacity: 0,
        barRetract: 0,
        speedScale: 1.0,
        animusPulse: 0,
        destination: this.destination,
      };
    } else {
      const meta = getOpeningSceneForTime(this.elapsed);
      this.latestState = {
        active: this.active,
        paused: this.paused,
        phase: 'opening',
        sceneIndex: meta.index,
        totalScenes: OPENING_SCENES.length,
        sceneTitle: meta.title,
        chapterNumeral: meta.chapterNumeral,
        chapterStarts: OPENING_SCENES.map((s) => s.startTime / STORY_TOTAL_DURATION),
        caption: this.getCaptionForTime(this.elapsed),
        progress: Math.max(0, Math.min(1, this.elapsed / STORY_TOTAL_DURATION)),
        fadeOpacity: this.computeFadeCurtain(this.elapsed),
        whipBlur: 0, // Zero motion blur or wipes hiding story actions
        dofBlur: this.camDirector.lens.dofBlur * (this.reducedEffects ? 0.3 : 1.0),
        flashOpacity: 0,
        barRetract: this.camDirector.lens.barRetract,
        speedScale: 1.0,
        animusPulse: 0, // Never let Animus geometric wipes conceal story scenes
        destination: this.destination,
      };
    }

    window.dispatchEvent(new CustomEvent('wizard-chess-story-state', { detail: this.latestState }));
  }
}
