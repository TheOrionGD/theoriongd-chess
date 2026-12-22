import * as THREE from 'three';
import { TorchFireSystem } from './torchFireSystem';
import { heightCanvasToNormalTexture } from './royalGoldMaterials';
import type { StoryLightingPreset } from '../types/gameFlow';
import {
  createCarvedTogEmblem3D,
  createTogCarpetCrestMesh,
  createTogFloorInlayMesh,
  createTogRoyalBanner,
  createWovenVelvetTogRunnerTexture,
  type TogBannerRig,
} from '../heraldry/togHeraldry';
import { createAnimatedRiverSurface } from './campaignEnvironments';
import {
  createBattalionSoldier,
  updateBattalionSoldier,
  type BattalionSoldierRig,
} from './storyProps';

export type KingdomId = 'white' | 'black';

export interface StoryChamberLightPalette {
  hemiSky: number;
  hemiGround: number;
  hemiIntensity: number;
  daisKeyColor: number;
  daisKeyIntensity: number;
  daisRimColor: number;
  daisRimIntensity: number;
  ceilingFillColor: number;
  ceilingFillIntensity: number;
  corrRimColor: number;
  corrRimIntensity: number;
}

export interface StoryLightingPresetConfig {
  id: StoryLightingPreset;
  label: string;
  tagline: string;
  swatch: string;
  chamberFogColor: number;
  chamberFogDensity: number;
  corridorFogColor: number;
  corridorFogDensity: number;
  vistaFogColor: number;
  vistaFogDensity: number;
  chamberExposure: number;
  vistaExposure: number;
  envIntensity: number;
  vistaMoonColor: number;
  vistaMoonIntensity: number;
  vistaHemiSky: number;
  vistaHemiGround: number;
  vistaHemiIntensity: number;
  vistaMistTint: number;
  white: StoryChamberLightPalette;
  black: StoryChamberLightPalette;
}

export const STORY_LIGHTING_PRESETS: Record<StoryLightingPreset, StoryLightingPresetConfig> = {
  dusk: {
    id: 'dusk',
    label: 'Dusk',
    tagline: 'Twilight rose-copper sunset glow with cool indigo shadows',
    swatch: '#c97b58',
    chamberFogColor: 0x18111c,
    chamberFogDensity: 0.02,
    corridorFogColor: 0x160f19,
    corridorFogDensity: 0.023,
    vistaFogColor: 0x1b1420,
    vistaFogDensity: 0.0095,
    chamberExposure: 1.12,
    vistaExposure: 1.12,
    envIntensity: 1.16,
    vistaMoonColor: 0xffb386,
    vistaMoonIntensity: 1.48,
    vistaHemiSky: 0x8f6278,
    vistaHemiGround: 0x26171a,
    vistaHemiIntensity: 0.72,
    vistaMistTint: 0xdca8b0,
    white: {
      hemiSky: 0xdca0a6,
      hemiGround: 0x2a1a24,
      hemiIntensity: 0.52,
      daisKeyColor: 0xffb278,
      daisKeyIntensity: 31,
      daisRimColor: 0x9aaeff,
      daisRimIntensity: 11.8,
      ceilingFillColor: 0xe08d6c,
      ceilingFillIntensity: 5.4,
      corrRimColor: 0xa4b4ff,
      corrRimIntensity: 7.4,
    },
    black: {
      hemiSky: 0xb88496,
      hemiGround: 0x18121c,
      hemiIntensity: 0.38,
      daisKeyColor: 0xf09c64,
      daisKeyIntensity: 25,
      daisRimColor: 0x8ea4f8,
      daisRimIntensity: 10.2,
      ceilingFillColor: 0xc2745a,
      ceilingFillIntensity: 4.1,
      corrRimColor: 0x95a8f2,
      corrRimIntensity: 6.8,
    },
  },
  midnight: {
    id: 'midnight',
    label: 'Midnight',
    tagline: 'Moonlit silver chiaroscuro carved by flickering iron torches',
    swatch: '#6b8fd6',
    chamberFogColor: 0x080c17,
    chamberFogDensity: 0.023,
    corridorFogColor: 0x070a14,
    corridorFogDensity: 0.026,
    vistaFogColor: 0x090d1a,
    vistaFogDensity: 0.0105,
    chamberExposure: 1.02,
    vistaExposure: 1.0,
    envIntensity: 0.88,
    vistaMoonColor: 0x9fc2ff,
    vistaMoonIntensity: 1.65,
    vistaHemiSky: 0x3f588c,
    vistaHemiGround: 0x0b0e18,
    vistaHemiIntensity: 0.56,
    vistaMistTint: 0x94b2e6,
    white: {
      hemiSky: 0x6f8ec9,
      hemiGround: 0x0e1320,
      hemiIntensity: 0.36,
      daisKeyColor: 0xc2d8ff,
      daisKeyIntensity: 22,
      daisRimColor: 0x9ec6ff,
      daisRimIntensity: 14.5,
      ceilingFillColor: 0x4c689e,
      ceilingFillIntensity: 3.1,
      corrRimColor: 0x94beff,
      corrRimIntensity: 9.2,
    },
    black: {
      hemiSky: 0x526ea6,
      hemiGround: 0x080b14,
      hemiIntensity: 0.28,
      daisKeyColor: 0xa6c2f5,
      daisKeyIntensity: 18,
      daisRimColor: 0x8bb6ff,
      daisRimIntensity: 13.0,
      ceilingFillColor: 0x3b5280,
      ceilingFillIntensity: 2.4,
      corrRimColor: 0x88b4ff,
      corrRimIntensity: 8.6,
    },
  },
  cathedral_gold: {
    id: 'cathedral_gold',
    label: 'Cathedral Gold',
    tagline: 'Gilded Renaissance splendor bathed in radiant sovereign gold',
    swatch: '#dfb556',
    chamberFogColor: 0x17100b,
    chamberFogDensity: 0.017,
    corridorFogColor: 0x160f0b,
    corridorFogDensity: 0.02,
    vistaFogColor: 0x14151e,
    vistaFogDensity: 0.0088,
    chamberExposure: 1.2,
    vistaExposure: 1.14,
    envIntensity: 1.46,
    vistaMoonColor: 0xd8c8a2,
    vistaMoonIntensity: 1.42,
    vistaHemiSky: 0x766c5c,
    vistaHemiGround: 0x241910,
    vistaHemiIntensity: 0.7,
    vistaMistTint: 0xdccaa4,
    white: {
      hemiSky: 0xffe2b8,
      hemiGround: 0x3b2618,
      hemiIntensity: 0.6,
      daisKeyColor: 0xffe3b3,
      daisKeyIntensity: 34,
      daisRimColor: 0xd4e4ff,
      daisRimIntensity: 9.8,
      ceilingFillColor: 0xffd28c,
      ceilingFillIntensity: 6.6,
      corrRimColor: 0xd8e6ff,
      corrRimIntensity: 6.8,
    },
    black: {
      hemiSky: 0xdcb88e,
      hemiGround: 0x1e1614,
      hemiIntensity: 0.44,
      daisKeyColor: 0xf2c98a,
      daisKeyIntensity: 28,
      daisRimColor: 0xadc8f5,
      daisRimIntensity: 8.5,
      ceilingFillColor: 0xdca264,
      ceilingFillIntensity: 5.0,
      corrRimColor: 0xcce0ff,
      corrRimIntensity: 6.2,
    },
  },
};

export interface SeatSlot {
  position: THREE.Vector3;
  rotationY: number;
}

export interface RoyalChamberRig {
  kingdom: KingdomId;
  root: THREE.Group;
  torchSystem: TorchFireSystem;
  throneSlot: SeatSlot;
  queenStandSlot: SeatSlot;
  knightSlots: [SeatSlot, SeatSlot];
  bishopSeatSlots: [SeatSlot, SeatSlot];
  rookSeatSlots: [SeatSlot, SeatSlot];
  pawnGuardSlots: SeatSlot[];
  messengerStart: THREE.Vector3;
  messengerKneelPos: THREE.Vector3;
  corridorStartZ: number;
  corridorEndZ: number;
  setPortalDoorsOpen: (openAmt: number) => void;
  setExitGatesOpen: (openAmt: number) => void;
  setBloodMoonWindowActive?: (active: boolean, intensity?: number) => void;
  writingDeskPos?: THREE.Vector3;
  updateBanners: (time: number) => void;
  applyLightingPreset: (preset: StoryLightingPreset) => void;
}

export interface TwoKingdomsVistaRig {
  root: THREE.Group;
  torchSystem: TorchFireSystem;
  mistPlanes: THREE.Mesh[];
  whiteGatePos: THREE.Vector3;
  setWhiteGateOpen: (openAmt: number) => void;
  applyLightingPreset: (preset: StoryLightingPreset) => void;
  update: (dt: number) => void;
}

/**
 * Procedural Renaissance allegorical ceiling fresco (zero stock imagery or watermarks).
 */
function createCeilingFrescoTexture(kingdom: KingdomId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const isWhite = kingdom === 'white';

  // El Dorado Gold & Silver Baroque vault backdrop
  const bg = ctx.createRadialGradient(512, 256, 30, 512, 256, 520);
  if (isWhite) {
    bg.addColorStop(0, '#fff0be');
    bg.addColorStop(0.34, '#deb34c');
    bg.addColorStop(0.68, '#9b711f');
    bg.addColorStop(1, '#583d0d');
  } else {
    bg.addColorStop(0, '#f0ca6a');
    bg.addColorStop(0.32, '#c89a34');
    bg.addColorStop(0.68, '#845e16');
    bg.addColorStop(1, '#473109');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 512);

  // Soft billowing classical fresco clouds
  for (let i = 0; i < 44; i++) {
    const angle = (i / 44) * Math.PI * 2;
    const radX = 160 + (i % 4) * 68;
    const radY = 82 + (i % 3) * 42;
    const cx = 512 + Math.cos(angle) * radX;
    const cy = 256 + Math.sin(angle) * radY;
    const r = 42 + (i % 5) * 18;
    const cloud = ctx.createRadialGradient(cx, cy, 4, cx, cy, r);
    cloud.addColorStop(0, isWhite ? 'rgba(246,225,186,0.28)' : 'rgba(185,150,104,0.18)');
    cloud.addColorStop(1, 'rgba(0,0,0,0)');
    ctx.fillStyle = cloud;
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fill();
  }

  // Radiant golden celestial rays from central medallion
  ctx.save();
  ctx.translate(512, 256);
  for (let i = 0; i < 32; i++) {
    ctx.rotate((Math.PI * 2) / 32);
    ctx.fillStyle = i % 2 === 0 ? 'rgba(235, 195, 104, 0.20)' : 'rgba(204, 152, 68, 0.09)';
    ctx.beginPath();
    ctx.moveTo(0, 0);
    ctx.lineTo(-10, -210);
    ctx.lineTo(10, -210);
    ctx.closePath();
    ctx.fill();
  }

  // Central heraldic laurel & sovereign crest
  ctx.strokeStyle = '#d9b15e';
  ctx.lineWidth = 5;
  ctx.beginPath();
  ctx.ellipse(0, 0, 118, 86, 0, 0, Math.PI * 2);
  ctx.stroke();

  ctx.strokeStyle = '#9c722c';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.ellipse(0, 0, 102, 72, 0, 0, Math.PI * 2);
  ctx.stroke();

  // Stylized crown silhouette painted in antique gold ochre
  ctx.fillStyle = isWhite ? '#f0ca76' : '#c69a47';
  ctx.beginPath();
  ctx.moveTo(-42, 20);
  ctx.lineTo(-48, -22);
  ctx.lineTo(-20, -2);
  ctx.lineTo(0, -36);
  ctx.lineTo(20, -2);
  ctx.lineTo(48, -22);
  ctx.lineTo(42, 20);
  ctx.closePath();
  ctx.fill();
  ctx.restore();

  // Intricate ornamental Renaissance border filigree
  ctx.strokeStyle = '#caa04f';
  ctx.lineWidth = 10;
  ctx.strokeRect(18, 18, 988, 476);
  ctx.strokeStyle = '#7b5820';
  ctx.lineWidth = 3;
  ctx.strokeRect(34, 34, 956, 444);

  // Corner cartouche rosettes
  const corners = [
    [62, 62],
    [962, 62],
    [62, 450],
    [962, 450],
  ];
  for (const [x, y] of corners) {
    ctx.fillStyle = '#c59946';
    ctx.beginPath();
    ctx.arc(x, y, 22, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4a3112';
    ctx.lineWidth = 3;
    ctx.stroke();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural Renaissance royal oil portrait (chiaroscuro oil canvas texture).
 */
function createRoyalPortraitTexture(variant: number, kingdom: KingdomId): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 384;
  const ctx = c.getContext('2d')!;

  const isWhite = kingdom === 'white';
  const bg = ctx.createRadialGradient(128, 130, 18, 128, 192, 220);
  bg.addColorStop(0, isWhite ? '#523c2a' : '#3a2d28');
  bg.addColorStop(0.55, isWhite ? '#241912' : '#181416');
  bg.addColorStop(1, '#0c0908');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 384);

  // Classical drapery curtain behind royal figure
  ctx.fillStyle = variant % 2 === 0 ? 'rgba(118, 22, 22, 0.55)' : 'rgba(84, 58, 24, 0.45)';
  ctx.beginPath();
  ctx.moveTo(0, 0);
  ctx.lineTo(95, 0);
  ctx.quadraticCurveTo(48, 160, 0, 250);
  ctx.closePath();
  ctx.fill();

  // Royal velvet & gold mantle shoulders
  const cloakGrad = ctx.createLinearGradient(50, 200, 206, 384);
  cloakGrad.addColorStop(0, variant % 3 === 0 ? '#741b1a' : '#2d241c');
  cloakGrad.addColorStop(1, '#120d0a');
  ctx.fillStyle = cloakGrad;
  ctx.beginPath();
  ctx.moveTo(28, 384);
  ctx.quadraticCurveTo(46, 226, 128, 212);
  ctx.quadraticCurveTo(210, 226, 228, 384);
  ctx.closePath();
  ctx.fill();

  // Gilded cuirass / brocade chest & ceremonial chain
  ctx.fillStyle = '#a8833e';
  ctx.beginPath();
  ctx.ellipse(128, 272, 42, 58, 0, 0, Math.PI * 2);
  ctx.fill();

  // Renaissance ruffled collar
  ctx.fillStyle = '#d8cbb0';
  ctx.beginPath();
  ctx.ellipse(128, 210, 38, 15, 0, 0, Math.PI * 2);
  ctx.fill();

  // Chiaroscuro sculpted face & head
  const skin = ctx.createRadialGradient(120, 146, 6, 128, 154, 42);
  skin.addColorStop(0, '#d8b48e');
  skin.addColorStop(0.65, '#9d7452');
  skin.addColorStop(1, '#493120');
  ctx.fillStyle = skin;
  ctx.beginPath();
  ctx.ellipse(128, 154, 30, 38, 0, 0, Math.PI * 2);
  ctx.fill();

  // Hair / royal shadow framing face
  ctx.fillStyle = '#251a12';
  ctx.beginPath();
  ctx.arc(128, 142, 34, Math.PI * 0.95, Math.PI * 2.05);
  ctx.fill();

  // Golden crown or diadem
  ctx.fillStyle = '#dfba62';
  ctx.beginPath();
  ctx.moveTo(98, 124);
  ctx.lineTo(104, 98);
  ctx.lineTo(116, 112);
  ctx.lineTo(128, 92);
  ctx.lineTo(140, 112);
  ctx.lineTo(152, 98);
  ctx.lineTo(158, 124);
  ctx.closePath();
  ctx.fill();

  // Aged varnish oil crackle vignette
  const vig = ctx.createRadialGradient(128, 192, 95, 128, 192, 230);
  vig.addColorStop(0, 'rgba(0,0,0,0)');
  vig.addColorStop(1, 'rgba(0,0,0,0.52)');
  ctx.fillStyle = vig;
  ctx.fillRect(0, 0, 256, 384);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

/**
 * Procedural inlaid Renaissance marble floor diffuse + normal + roughness maps
 * engineered for realistic clearcoat reflections of golden armor and wall torches.
 */
function createPalaceFloorMaps(
  kingdom: KingdomId,
  maxAniso: number
): {
  map: THREE.CanvasTexture;
  normalMap: THREE.CanvasTexture;
  roughnessMap: THREE.CanvasTexture;
} {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const hCanvas = document.createElement('canvas');
  hCanvas.width = 512;
  hCanvas.height = 512;
  const hCtx = hCanvas.getContext('2d')!;

  const rCanvas = document.createElement('canvas');
  rCanvas.width = 512;
  rCanvas.height = 512;
  const rCtx = rCanvas.getContext('2d')!;

  const isWhite = kingdom === 'white';
  ctx.fillStyle = isWhite ? '#523a0e' : '#1b1d22';
  ctx.fillRect(0, 0, 512, 512);

  hCtx.fillStyle = '#303030';
  hCtx.fillRect(0, 0, 512, 512);

  rCtx.fillStyle = '#b4b4b4'; // rough grout seams
  rCtx.fillRect(0, 0, 512, 512);

  const step = 128;
  for (let y = 0; y < 4; y++) {
    for (let x = 0; x < 4; x++) {
      const isSilverTile = (x * 3 + y) % 3 === 0;
      const sx = x * step;
      const sy = y * step;

      const grad = ctx.createLinearGradient(sx, sy, sx + step, sy + step);
      if (isWhite) {
        if (isSilverTile) {
          grad.addColorStop(0, '#dfe5ef');
          grad.addColorStop(0.5, '#cad2df');
          grad.addColorStop(1, '#b5becc');
        } else {
          grad.addColorStop(0, '#e6be58');
          grad.addColorStop(0.5, '#cfa036');
          grad.addColorStop(1, '#b18220');
        }
      } else {
        // Fallen Kingdom weathered dark slate & tarnished oxidized bronze tiles
        if (isSilverTile) {
          grad.addColorStop(0, '#3e444f');
          grad.addColorStop(0.5, '#2d323b');
          grad.addColorStop(1, '#1e2229');
        } else {
          grad.addColorStop(0, '#5a4726');
          grad.addColorStop(0.5, '#41331c');
          grad.addColorStop(1, '#2b2214');
        }
      }
      ctx.fillStyle = grad;
      ctx.fillRect(sx + 4, sy + 4, step - 8, step - 8);

      // Polished raised tile plateau in height & roughness (weathered rougher stone for Fallen Kingdom)
      hCtx.fillStyle = isWhite ? '#d4d4d4' : '#a8a8a8';
      hCtx.fillRect(sx + 4, sy + 4, step - 8, step - 8);

      rCtx.fillStyle = isWhite
        ? (isSilverTile ? '#303030' : '#3a3a3a')
        : (isSilverTile ? '#686868' : '#747474');
      rCtx.fillRect(sx + 4, sy + 4, step - 8, step - 8);

      // Subtle diagonal metallic veining
      ctx.strokeStyle = isWhite
        ? (isSilverTile ? 'rgba(235, 198, 92, 0.25)' : 'rgba(235, 240, 248, 0.22)')
        : (isSilverTile ? 'rgba(130, 142, 160, 0.16)' : 'rgba(148, 118, 62, 0.18)');
      ctx.lineWidth = 1.6;
      ctx.beginPath();
      ctx.moveTo(sx + 10, sy + ((x * 37 + y * 53) % 70) + 18);
      ctx.bezierCurveTo(
        sx + 44,
        sy + 32,
        sx + 84,
        sy + 96,
        sx + step - 10,
        sy + ((x * 61 + y * 29) % 70) + 26
      );
      ctx.stroke();

      // Fallen Kingdom jagged stone fracture cracks & damp river-moss seam blotches
      if (!isWhite) {
        const crackSeed = (x * 7 + y * 13) % 5;
        ctx.strokeStyle = 'rgba(10, 11, 14, 0.78)';
        ctx.lineWidth = 2.0;
        ctx.beginPath();
        ctx.moveTo(sx + 14 + crackSeed * 9, sy + 6);
        ctx.lineTo(sx + 42 + crackSeed * 6, sy + 48);
        ctx.lineTo(sx + 34 + crackSeed * 11, sy + 88);
        ctx.lineTo(sx + 76 + crackSeed * 5, sy + step - 8);
        ctx.stroke();

        hCtx.strokeStyle = '#141414';
        hCtx.lineWidth = 2.6;
        hCtx.beginPath();
        hCtx.moveTo(sx + 14 + crackSeed * 9, sy + 6);
        hCtx.lineTo(sx + 42 + crackSeed * 6, sy + 48);
        hCtx.lineTo(sx + 34 + crackSeed * 11, sy + 88);
        hCtx.lineTo(sx + 76 + crackSeed * 5, sy + step - 8);
        hCtx.stroke();

        rCtx.strokeStyle = '#d4d4d4';
        rCtx.lineWidth = 3.0;
        rCtx.beginPath();
        rCtx.moveTo(sx + 14 + crackSeed * 9, sy + 6);
        rCtx.lineTo(sx + 76 + crackSeed * 5, sy + step - 8);
        rCtx.stroke();

        // Damp moss/lichen creeping out of cracked joints
        if ((x + y) % 2 === 0) {
          ctx.fillStyle = 'rgba(42, 62, 38, 0.34)';
          ctx.beginPath();
          ctx.ellipse(sx + 24 + crackSeed * 8, sy + 32 + crackSeed * 9, 18, 10, 0.4, 0, Math.PI * 2);
          ctx.fill();
        }
      }

      // Inlaid miter border
      ctx.strokeStyle = isWhite
        ? (isSilverTile ? 'rgba(218, 174, 68, 0.72)' : 'rgba(220, 228, 240, 0.65)')
        : (isSilverTile ? 'rgba(136, 110, 56, 0.42)' : 'rgba(116, 126, 142, 0.38)');
      ctx.lineWidth = 2.2;
      ctx.strokeRect(sx + 11, sy + 11, step - 22, step - 22);

      // Corner inlay diamond
      ctx.fillStyle = isWhite ? 'rgba(226, 186, 98, 0.45)' : 'rgba(128, 102, 54, 0.25)';
      ctx.beginPath();
      ctx.moveTo(sx + step * 0.5, sy + 18);
      ctx.lineTo(sx + step * 0.5 + 8, sy + 26);
      ctx.lineTo(sx + step * 0.5, sy + 34);
      ctx.lineTo(sx + step * 0.5 - 8, sy + 26);
      ctx.closePath();
      ctx.fill();

      hCtx.strokeStyle = '#9a9a9a';
      hCtx.lineWidth = 2;
      hCtx.strokeRect(sx + 11, sy + 11, step - 22, step - 22);
    }
  }

  const aniso = Math.min(8, maxAniso || 4);

  const map = new THREE.CanvasTexture(c);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(4, 7);
  map.anisotropy = aniso;
  map.needsUpdate = true;

  const normalMap = heightCanvasToNormalTexture(hCanvas, 2.0, aniso, 4, 7);

  const roughnessMap = new THREE.CanvasTexture(rCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.wrapT = THREE.RepeatWrapping;
  roughnessMap.repeat.set(4, 7);
  roughnessMap.anisotropy = aniso;
  roughnessMap.needsUpdate = true;

  return { map, normalMap, roughnessMap };
}

/**
 * Procedural diamond-tufted velvet normal map for royal thrones, council chairs, and drapes.
 */
function createTuftedVelvetNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#c8c8c8';
  ctx.fillRect(0, 0, size, size);

  const step = 64;
  ctx.strokeStyle = '#484848';
  ctx.lineWidth = 5;
  for (let i = -size; i < size * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }

  // Deep button dimples at diamond intersections
  for (let y = 0; y <= size; y += step * 0.5) {
    for (let x = 0; x <= size; x += step * 0.5) {
      if ((Math.round(x / (step * 0.5)) + Math.round(y / (step * 0.5))) % 2 === 0) {
        const g = ctx.createRadialGradient(x, y, 0, x, y, 10);
        g.addColorStop(0, '#181818');
        g.addColorStop(1, 'rgba(200,200,200,0)');
        ctx.fillStyle = g;
        ctx.beginPath();
        ctx.arc(x, y, 10, 0, Math.PI * 2);
        ctx.fill();
      }
    }
  }

  return heightCanvasToNormalTexture(c, 1.8, maxAniso, 3, 4);
}

function buildLatheBalusterLeg(height: number, radius: number, mat: THREE.Material): THREE.Mesh {
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(radius * 1.18, 0.0),
    new THREE.Vector2(radius * 1.12, height * 0.14),
    new THREE.Vector2(radius * 0.72, height * 0.28),
    new THREE.Vector2(radius * 1.05, height * 0.54),
    new THREE.Vector2(radius * 0.76, height * 0.78),
    new THREE.Vector2(radius * 1.1, height * 0.92),
    new THREE.Vector2(radius * 0.95, height),
    new THREE.Vector2(0.0, height),
  ];
  const mesh = new THREE.Mesh(new THREE.LatheGeometry(pts, 14), mat);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}

/**
 * Builds an ornate gilded Renaissance throne with tufted crimson velvet cushion,
 * lathe-turned gilded legs, embossed crown crest medallion & monumental finial pediment.
 */
function buildRoyalThrone(
  woodMat: THREE.Material,
  goldMat: THREE.Material,
  velvetMat: THREE.Material
): THREE.Group {
  const throne = new THREE.Group();

  // Carved seat base
  const seatFrame = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.15, 1.08), woodMat);
  seatFrame.position.y = 0.52;
  seatFrame.castShadow = true;
  seatFrame.receiveShadow = true;
  throne.add(seatFrame);

  const seatTrim = new THREE.Mesh(new THREE.BoxGeometry(1.48, 0.05, 1.14), goldMat);
  seatTrim.position.y = 0.46;
  throne.add(seatTrim);

  const cushion = new THREE.Mesh(new THREE.BoxGeometry(1.22, 0.13, 0.92), velvetMat);
  cushion.position.set(0, 0.62, 0.02);
  cushion.receiveShadow = true;
  throne.add(cushion);

  // Four lathe-turned gilded baluster legs
  for (const sx of [-0.58, 0.58]) {
    for (const sz of [-0.44, 0.44]) {
      const leg = buildLatheBalusterLeg(0.5, 0.072, goldMat);
      leg.position.set(sx, 0, sz);
      throne.add(leg);
    }
  }

  // Sculpted gilded armrests with turned front posts & lion-orb finials
  for (const sx of [-0.64, 0.64]) {
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.15, 0.11, 0.98), goldMat);
    arm.position.set(sx, 0.96, 0.03);
    arm.castShadow = true;
    throne.add(arm);

    const armOrb = new THREE.Mesh(new THREE.SphereGeometry(0.088, 14, 12), goldMat);
    armOrb.position.set(sx, 0.98, 0.52);
    throne.add(armOrb);

    const post = buildLatheBalusterLeg(0.38, 0.054, woodMat);
    post.position.set(sx, 0.56, 0.4);
    throne.add(post);
  }

  // Monumental tall gilded royal backrest with tufted crimson velvet inset
  const backFrame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 2.48, 0.18), woodMat);
  backFrame.position.set(0, 1.78, -0.44);
  backFrame.castShadow = true;
  backFrame.receiveShadow = true;
  throne.add(backFrame);

  const backGoldBorder = new THREE.Mesh(new THREE.BoxGeometry(1.6, 2.58, 0.12), goldMat);
  backGoldBorder.position.set(0, 1.78, -0.49);
  throne.add(backGoldBorder);

  const backVelvet = new THREE.Mesh(new THREE.BoxGeometry(1.2, 2.12, 0.11), velvetMat);
  backVelvet.position.set(0, 1.78, -0.35);
  backVelvet.receiveShadow = true;
  throne.add(backVelvet);

  // Side gilded backrest columns & finial orbs
  for (const sx of [-0.75, 0.75]) {
    const col = buildLatheBalusterLeg(2.6, 0.068, goldMat);
    col.position.set(sx, 0.52, -0.42);
    throne.add(col);
    const orb = new THREE.Mesh(new THREE.SphereGeometry(0.11, 14, 12), goldMat);
    orb.position.set(sx, 3.18, -0.42);
    throne.add(orb);
  }

  // Embossed gilded sovereign crest medallion centered above the seated King's crown
  const medallionRing = new THREE.Mesh(new THREE.TorusGeometry(0.28, 0.036, 10, 24), goldMat);
  medallionRing.position.set(0, 2.38, -0.28);
  throne.add(medallionRing);

  const medallionCore = new THREE.Mesh(new THREE.OctahedronGeometry(0.14), goldMat);
  medallionCore.scale.set(1.0, 1.25, 0.4);
  medallionCore.position.set(0, 2.38, -0.28);
  throne.add(medallionCore);

  // Pediment crown finial atop backrest
  const pediment = new THREE.Mesh(new THREE.ConeGeometry(0.74, 0.62, 4), goldMat);
  pediment.rotation.y = Math.PI * 0.25;
  pediment.scale.set(1.12, 1.0, 0.34);
  pediment.position.set(0, 3.26, -0.44);
  throne.add(pediment);

  const finial = new THREE.Mesh(new THREE.SphereGeometry(0.125, 14, 12), goldMat);
  finial.position.set(0, 3.64, -0.44);
  throne.add(finial);

  return throne;
}

/**
 * Builds an individual Renaissance carved-wood & tufted crimson velvet royal council chair
 * with lathe-turned legs and gilded finials for Bishops & Rooks.
 */
function buildCouncilChair(
  woodMat: THREE.Material,
  goldMat: THREE.Material,
  velvetMat: THREE.Material
): THREE.Group {
  const chair = new THREE.Group();

  const seat = new THREE.Mesh(new THREE.BoxGeometry(0.88, 0.11, 0.8), woodMat);
  seat.position.y = 0.5;
  seat.castShadow = true;
  chair.add(seat);

  const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.76, 0.1, 0.7), velvetMat);
  cushion.position.set(0, 0.57, 0.02);
  cushion.receiveShadow = true;
  chair.add(cushion);

  for (const sx of [-0.36, 0.36]) {
    for (const sz of [-0.33, 0.33]) {
      const leg = buildLatheBalusterLeg(0.48, 0.044, woodMat);
      leg.position.set(sx, 0, sz);
      chair.add(leg);
    }
    const arm = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.075, 0.74), goldMat);
    arm.position.set(sx, 0.84, 0.02);
    chair.add(arm);
    const support = buildLatheBalusterLeg(0.3, 0.034, woodMat);
    support.position.set(sx, 0.53, 0.3);
    chair.add(support);
  }

  // Tall Renaissance carved backrest with gilded finials & red velvet inset
  const backFrame = new THREE.Mesh(new THREE.BoxGeometry(0.9, 1.44, 0.11), woodMat);
  backFrame.position.set(0, 1.26, -0.35);
  backFrame.castShadow = true;
  chair.add(backFrame);

  const backVelvet = new THREE.Mesh(new THREE.BoxGeometry(0.68, 1.16, 0.08), velvetMat);
  backVelvet.position.set(0, 1.26, -0.29);
  chair.add(backVelvet);

  for (const sx of [-0.43, 0.43]) {
    const post = buildLatheBalusterLeg(1.52, 0.044, goldMat);
    post.position.set(sx, 0.52, -0.35);
    chair.add(post);
    const finial = new THREE.Mesh(new THREE.SphereGeometry(0.074, 12, 10), goldMat);
    finial.position.set(sx, 2.08, -0.35);
    chair.add(finial);
  }

  return chair;
}

/**
 * Builds a Renaissance red velvet & gilded wood gallery bench along the walls.
 */
function buildVelvetBench(
  woodMat: THREE.Material,
  goldMat: THREE.Material,
  velvetMat: THREE.Material
): THREE.Group {
  const bench = new THREE.Group();
  const frame = new THREE.Mesh(new THREE.BoxGeometry(2.4, 0.12, 0.68), goldMat);
  frame.position.y = 0.48;
  bench.add(frame);

  const pad = new THREE.Mesh(new THREE.BoxGeometry(2.3, 0.11, 0.62), velvetMat);
  pad.position.y = 0.58;
  bench.add(pad);

  for (const sx of [-1.02, 0, 1.02]) {
    for (const sz of [-0.25, 0.25]) {
      const leg = buildLatheBalusterLeg(0.46, 0.042, woodMat);
      leg.position.set(sx, 0, sz);
      bench.add(leg);
    }
  }
  return bench;
}

/**
 * Constructs a complete 3D Renaissance Royal Palace Gallery + attached torch-lit marching corridor.
 * Lit exclusively by wall-mounted medieval iron torches, dais fire braziers, and layered architectural rim lighting (ZERO candles).
 */
export function createRoyalChamber(kingdom: KingdomId, maxAniso = 4): RoyalChamberRig {
  const isWhite = kingdom === 'white';
  const root = new THREE.Group();
  root.name = `RoyalChamber_${kingdom}`;

  const velvetNormal = createTuftedVelvetNormalMap(maxAniso);

  // Sovereign El Dorado Gold/Silver (Kingdom 1) vs Weathered Fallen Kingdom Slate & Tarnished Bronze (Kingdom 2)
  const woodMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xd2a43b : 0x453b34,
    roughness: isWhite ? 0.30 : 0.66,
    metalness: isWhite ? 0.78 : 0.34,
  });

  const panelInsetMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0x9b721c : 0x262126,
    roughness: isWhite ? 0.36 : 0.78,
    metalness: isWhite ? 0.72 : 0.22,
  });

  const goldMat = new THREE.MeshPhysicalMaterial({
    color: isWhite ? 0xf2ca5c : 0xa37e38,
    roughness: isWhite ? 0.16 : 0.38,
    metalness: isWhite ? 0.96 : 0.82,
    clearcoat: isWhite ? 0.65 : 0.22,
    clearcoatRoughness: isWhite ? 0.14 : 0.36,
    envMapIntensity: isWhite ? 1.75 : 1.15,
  });

  const velvetMat = new THREE.MeshPhysicalMaterial({
    color: isWhite ? 0xb48828 : 0x5d2124,
    roughness: isWhite ? 0.56 : 0.72,
    metalness: isWhite ? 0.44 : 0.24,
    normalMap: velvetNormal,
    normalScale: new THREE.Vector2(0.52, 0.52),
    sheen: isWhite ? 0.92 : 0.54,
    sheenColor: new THREE.Color(isWhite ? 0xdbe2ee : 0x8f5658),
    sheenRoughness: isWhite ? 0.36 : 0.62,
  });

  const runnerVelvetTex = createWovenVelvetTogRunnerTexture({
    repeatY: 6,
    maxAniso,
    accentStyle: isWhite ? 'eldorado' : 'obsidian',
  });
  const runnerCarpetMat = new THREE.MeshPhysicalMaterial({
    color: isWhite ? 0xffffff : 0xb8aca4,
    map: runnerVelvetTex,
    roughness: isWhite ? 0.58 : 0.74,
    metalness: isWhite ? 0.36 : 0.18,
    normalMap: velvetNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    sheen: isWhite ? 0.88 : 0.42,
    sheenColor: new THREE.Color(isWhite ? 0xe6ecf5 : 0x998e8a),
    sheenRoughness: isWhite ? 0.38 : 0.65,
  });

  const daisCarpetTex = createWovenVelvetTogRunnerTexture({
    repeatY: 1,
    maxAniso,
    accentStyle: isWhite ? 'eldorado' : 'obsidian',
  });
  const daisCarpetMat = new THREE.MeshPhysicalMaterial({
    color: isWhite ? 0xffffff : 0xb4a49c,
    map: daisCarpetTex,
    roughness: isWhite ? 0.56 : 0.72,
    metalness: isWhite ? 0.38 : 0.2,
    normalMap: velvetNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    sheen: isWhite ? 0.9 : 0.45,
    sheenColor: new THREE.Color(isWhite ? 0xe6ecf5 : 0x948985),
  });

  // Architectural trim stone (Brushed Silver in Kingdom 1, Weathered Ashlar Slate in Fallen Kingdom 2)
  const stoneMat = new THREE.MeshStandardMaterial({
    color: isWhite ? 0xd8e0ec : 0x727a87,
    roughness: isWhite ? 0.24 : 0.58,
    metalness: isWhite ? 0.88 : 0.52,
  });

  const floorMaps = createPalaceFloorMaps(kingdom, maxAniso);
  const floorMat = new THREE.MeshPhysicalMaterial({
    map: floorMaps.map,
    normalMap: floorMaps.normalMap,
    normalScale: new THREE.Vector2(0.45, 0.45),
    roughnessMap: floorMaps.roughnessMap,
    roughness: 0.42,
    metalness: 0.16,
    clearcoat: 0.78,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.55,
  });

  // Colossal Doom-Sanctum gallery dimensions (21.6m wide × 15.8m tall soaring vaults)
  const hallW = 21.6;
  const hallL = 22.0;
  const hallH = 15.8;
  const halfW = hallW / 2;

  // Floor
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(hallW, hallL), floorMat);
  floor.rotation.x = -Math.PI * 0.5;
  floor.receiveShadow = true;
  root.add(floor);

  // Royal velvet processional runner carpet woven directly with repeating TØG emblems + inlaid floor rails
  const runner = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.025, hallL - 2.0), runnerCarpetMat);
  runner.position.set(0, 0.014, 0.5);
  runner.receiveShadow = true;
  root.add(runner);

  for (const sx of [-1.58, 1.58]) {
    const border = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.028, hallL - 2.0), goldMat);
    border.position.set(sx, 0.015, 0.5);
    root.add(border);
  }

  // Inlaid brushed silver & gold stone pathway channels embedded directly into the marble floor flanking the runner
  for (const sx of [-1.92, 1.92]) {
    const marblePathRail = new THREE.Mesh(new THREE.PlaneGeometry(0.09, hallL - 1.4), goldMat);
    marblePathRail.rotation.x = -Math.PI * 0.5;
    marblePathRail.position.set(sx, 0.005, 0.5);
    root.add(marblePathRail);
  }

  // Woven TØG Royal Heraldic Medallions along the processional runner carpet leading to the Throne
  for (const cz of [-3.4, -0.6, 2.2, 5.2, 8.2]) {
    const crest = createTogCarpetCrestMesh({
      width: 2.22,
      height: 1.22,
      style: isWhite ? 'eldorado' : 'charcoal',
      maxAniso,
    });
    crest.position.set(0, 0.029, cz);
    root.add(crest);
  }

  // Flush engraved TØG Marble Floor Inlays directly on the central stone pathway & threshold approaches
  for (const fi of [
    { x: 0, z: 10.75, w: 2.65, h: 1.15, variant: 'threshold' as const },
    { x: -2.65, z: 3.8, w: 1.32, h: 0.84, variant: 'medallion' as const },
    { x: 2.65, z: 3.8, w: 1.32, h: 0.84, variant: 'medallion' as const },
    { x: -2.65, z: -1.8, w: 1.32, h: 0.84, variant: 'medallion' as const },
    { x: 2.65, z: -1.8, w: 1.32, h: 0.84, variant: 'medallion' as const },
  ]) {
    const floorInlay = createTogFloorInlayMesh({
      width: fi.w,
      height: fi.h,
      variant: fi.variant,
      maxAniso,
    });
    floorInlay.position.set(fi.x, 0.007, fi.z);
    root.add(floorInlay);
  }

  // Painted Renaissance ceiling with central allegorical fresco + gilded coffer beams
  const frescoTex = createCeilingFrescoTexture(kingdom);
  const ceilingMat = new THREE.MeshStandardMaterial({
    map: frescoTex,
    roughness: 0.62,
    metalness: 0.08,
  });
  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(hallW, hallL), ceilingMat);
  ceiling.rotation.x = Math.PI * 0.5;
  ceiling.position.y = hallH;
  root.add(ceiling);

  // 3D ornamental gilded ceiling coffer beams & vaulted cathedral arch ribs
  // In Fallen Kingdom (black), two vaulted ribs are shattered mid-span beneath a sky-breach gap!
  for (let z = -9.5; z <= 9.5; z += 3.8) {
    const isBrokenSpan = !isWhite && (Math.abs(z + 1.9) < 0.2 || Math.abs(z - 5.7) < 0.2);
    if (isBrokenSpan) {
      for (const sx of [-1, 1]) {
        const brokenBeam = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.52, 0.44), woodMat);
        brokenBeam.position.set(sx * (halfW - 2.9), hallH - 0.34, z);
        brokenBeam.rotation.z = sx * 0.14;
        root.add(brokenBeam);

        const brokenStump = new THREE.Mesh(
          new THREE.TorusGeometry(hallW * 0.44, 0.22, 8, 10, Math.PI * 0.26),
          stoneMat
        );
        brokenStump.position.set(0, hallH - 4.8, z);
        brokenStump.rotation.z = sx < 0 ? Math.PI * 0.74 : 0;
        root.add(brokenStump);
      }
    } else {
      const crossBeam = new THREE.Mesh(new THREE.BoxGeometry(hallW, 0.56, 0.44), woodMat);
      crossBeam.position.set(0, hallH - 0.28, z);
      root.add(crossBeam);

      const goldStrip = new THREE.Mesh(new THREE.BoxGeometry(hallW - 0.4, 0.12, 0.52), goldMat);
      goldStrip.position.set(0, hallH - 0.56, z);
      root.add(goldStrip);

      const archRib = new THREE.Mesh(
        new THREE.TorusGeometry(hallW * 0.44, 0.22, 8, 28, Math.PI),
        stoneMat
      );
      archRib.position.set(0, hallH - 4.8, z);
      root.add(archRib);
    }
  }

  for (const sx of [-halfW + 0.4, -4.55, 4.55, halfW - 0.4]) {
    const longBeam = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, hallL), woodMat);
    longBeam.position.set(sx, hallH - 0.26, 0);
    root.add(longBeam);

    const longGold = new THREE.Mesh(new THREE.BoxGeometry(0.48, 0.10, hallL), goldMat);
    longGold.position.set(sx, hallH - 0.52, 0);
    root.add(longGold);
  }

  // Dominant TØG Black Velvet Royal Throne Banner centered behind the King's Throne
  const togBanners: TogBannerRig[] = [];

  // Towering El Dorado Gold walls + double-tier recessed bays + Doom buttress pilasters + TØG emblems & banners
  for (const side of [-1, 1]) {
    const wallX = side * halfW;

    // Main soaring cathedral wall shell
    const wall = new THREE.Mesh(new THREE.BoxGeometry(0.65, hallH, hallL), woodMat);
    wall.position.set(wallX + side * 0.32, hallH / 2, 0);
    wall.receiveShadow = true;
    root.add(wall);

    // Lower wainscot dado rail, mid gallery belt & upper brushed-silver entablature cornice
    const dado = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.22, hallL), stoneMat);
    dado.position.set(wallX - side * 0.12, 1.85, 0);
    root.add(dado);

    const midBelt = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.28, hallL), goldMat);
    midBelt.position.set(wallX - side * 0.18, 8.6, 0);
    root.add(midBelt);

    const cornice = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.56, hallL), stoneMat);
    cornice.position.set(wallX - side * 0.32, hallH - 0.72, 0);
    root.add(cornice);

    // 5 monumental double-height architectural bays per side wall
    const bayZs = [-7.6, -3.8, 0, 3.8, 7.6];
    bayZs.forEach((bz, idx) => {
      // Colossal fluted gold & silver-capped pilaster between bays
      const pilasterZ = bz - 1.9;
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(0.64, hallH - 0.8, 0.72), woodMat);
      pilaster.position.set(wallX - side * 0.28, (hallH - 0.8) / 2, pilasterZ);
      root.add(pilaster);

      const cap = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.42, 0.92), stoneMat);
      cap.position.set(wallX - side * 0.32, hallH - 1.08, pilasterZ);
      root.add(cap);

      const base = new THREE.Mesh(new THREE.BoxGeometry(0.82, 0.48, 0.90), stoneMat);
      base.position.set(wallX - side * 0.30, 0.24, pilasterZ);
      root.add(base);

      // 3D Carved TØG Pilaster Relief Plaque on every side-wall pilaster
      const wallPilasterCrest = createCarvedTogEmblem3D({
        style: 'pillar',
        scale: 0.46,
        withBackingPlaque: true,
        withWordmarkBar: false,
        maxAniso,
      });
      wallPilasterCrest.position.set(wallX - side * 0.62, 3.2, pilasterZ);
      wallPilasterCrest.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      root.add(wallPilasterCrest);

      // Recessed ornamental double-tier wall panel with silver-gold molding frame
      const panelBg = new THREE.Mesh(new THREE.BoxGeometry(0.10, 10.6, 2.95), panelInsetMat);
      panelBg.position.set(wallX - side * 0.06, 7.6, bz);
      root.add(panelBg);

      const panelRimTop = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 3.08), stoneMat);
      panelRimTop.position.set(wallX - side * 0.09, 12.9, bz);
      root.add(panelRimTop);

      const panelRimBot = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.14, 3.08), stoneMat);
      panelRimBot.position.set(wallX - side * 0.09, 2.3, bz);
      root.add(panelRimBot);

      // TØG Royal Wall Banner centered in every side-wall bay + 3D Carved TØG Keystone Emblem
      const bayBanner = createTogRoyalBanner({
        variant: 'gallery',
        width: 2.55,
        height: 4.85,
        windAmplitude: 0.032,
        phase: idx * 0.65 + (side > 0 ? 1.2 : 0.3),
        doubleSidedEmblem: true,
        maxAniso,
      });
      bayBanner.root.position.set(wallX - side * 0.20, 10.8, bz);
      bayBanner.root.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      root.add(bayBanner.root);
      togBanners.push(bayBanner);

      const bayCrest = createCarvedTogEmblem3D({
        style: 'plaque',
        scale: 0.72,
        withBackingPlaque: true,
        withWordmarkBar: true,
        maxAniso,
      });
      bayCrest.position.set(wallX - side * 0.22, 11.8, bz);
      bayCrest.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      root.add(bayCrest);

      // El Dorado Gold & Silver gallery benches along outer bays
      if (idx >= 2 && idx <= 4) {
        const bench = buildVelvetBench(woodMat, stoneMat, velvetMat);
        bench.position.set(wallX - side * 1.15, 0, bz);
        bench.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
        root.add(bench);
      }
    });
  }

  // Back wall behind the throne (z = -hallL/2) with monumental Doom Cathedral pediment, dominant TØG banner & carved crest
  const backWallZ = -hallL / 2;
  const backWall = new THREE.Mesh(new THREE.BoxGeometry(hallW + 1.2, hallH, 0.7), woodMat);
  backWall.position.set(0, hallH / 2, backWallZ - 0.35);
  root.add(backWall);

  const royalTapestry = new THREE.Mesh(new THREE.BoxGeometry(6.8, 11.4, 0.18), panelInsetMat);
  royalTapestry.position.set(0, 7.2, backWallZ + 0.14);
  root.add(royalTapestry);

  const tapestryFrameL = new THREE.Mesh(new THREE.BoxGeometry(0.45, 12.2, 0.36), stoneMat);
  tapestryFrameL.position.set(-3.55, 7.2, backWallZ + 0.18);
  root.add(tapestryFrameL);
  const tapestryFrameR = tapestryFrameL.clone();
  tapestryFrameR.position.x = 3.55;
  root.add(tapestryFrameR);

  const tapestryCrest = new THREE.Mesh(new THREE.BoxGeometry(8.1, 0.62, 0.46), stoneMat);
  tapestryCrest.position.set(0, 13.4, backWallZ + 0.22);
  root.add(tapestryCrest);

  // Soaring Doom-Spire Buttress Fins framing the Royal Throne Pediment
  for (const sx of [-1, 1]) {
    const throneSpire = new THREE.Mesh(new THREE.ConeGeometry(0.68, 3.6, 6), stoneMat);
    throneSpire.position.set(sx * 3.55, 14.5, backWallZ + 0.24);
    root.add(throneSpire);

    const throneWingBanner = createTogRoyalBanner({
      variant: 'gallery',
      width: 2.55,
      height: 5.15,
      windAmplitude: 0.036,
      phase: sx > 0 ? 0.8 : 1.5,
      doubleSidedEmblem: true,
      maxAniso,
    });
    throneWingBanner.root.position.set(sx * 7.15, 11.2, backWallZ + 0.28);
    root.add(throneWingBanner.root);
    togBanners.push(throneWingBanner);

    const wingCrest = createCarvedTogEmblem3D({
      style: 'plaque',
      scale: 0.78,
      withBackingPlaque: true,
      withWordmarkBar: true,
      maxAniso,
    });
    wingCrest.position.set(sx * 7.15, 4.35, backWallZ + 0.26);
    root.add(wingCrest);
  }

  const throneTogBanner = createTogRoyalBanner({
    variant: 'throne',
    width: 4.45,
    height: 7.45,
    windAmplitude: 0.044,
    phase: isWhite ? 0.3 : 1.7,
    maxAniso,
  });
  throneTogBanner.root.position.set(0, 11.6, backWallZ + 0.32);
  root.add(throneTogBanner.root);
  togBanners.push(throneTogBanner);

  // Monumental 3D Carved TØG Stone & Metallic Crest mounted high onto the pediment wall above the Throne
  const throneWallCrest = createCarvedTogEmblem3D({
    style: 'plaque',
    scale: 1.05,
    withBackingPlaque: true,
    withWordmarkBar: true,
    maxAniso,
  });
  throneWallCrest.position.set(0, 12.6, backWallZ + 0.48);
  root.add(throneWallCrest);

  // Elevated Royal Dais (2 grand steps up to y = 0.56)
  const daisBase = new THREE.Mesh(new THREE.BoxGeometry(6.8, 0.28, 5.2), stoneMat);
  daisBase.position.set(0, 0.14, -7.2);
  daisBase.receiveShadow = true;
  root.add(daisBase);

  const daisTop = new THREE.Mesh(new THREE.BoxGeometry(5.8, 0.28, 4.2), stoneMat);
  daisTop.position.set(0, 0.42, -7.5);
  daisTop.receiveShadow = true;
  root.add(daisTop);

  const daisCarpet = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.03, 3.6), daisCarpetMat);
  daisCarpet.position.set(0, 0.57, -7.5);
  root.add(daisCarpet);

  // Woven TØG emblem crest centered on the Royal Dais carpet ahead of the throne
  const daisCarpetCrest = createTogCarpetCrestMesh({
    width: 2.05,
    height: 1.14,
    style: isWhite ? 'eldorado' : 'charcoal',
    maxAniso,
  });
  daisCarpetCrest.position.set(0, 0.588, -6.55);
  root.add(daisCarpetCrest);

  // Flush TØG Marble Floor Inlay embedded on the dais landing step immediately before the throne carpet
  const daisFloorInlay = createTogFloorInlayMesh({
    width: 1.95,
    height: 0.72,
    variant: 'threshold',
    maxAniso,
  });
  daisFloorInlay.position.set(0, 0.285, -5.02);
  root.add(daisFloorInlay);

  const daisStepTrim1 = new THREE.Mesh(new THREE.BoxGeometry(6.84, 0.05, 0.08), goldMat);
  daisStepTrim1.position.set(0, 0.27, -4.6);
  root.add(daisStepTrim1);
  const daisStepTrim2 = new THREE.Mesh(new THREE.BoxGeometry(5.84, 0.05, 0.08), goldMat);
  daisStepTrim2.position.set(0, 0.55, -5.4);
  root.add(daisStepTrim2);

  // 3D Carved TØG Stone & Metallic Emblem inlaid into the front face of the Royal Dais platform
  const daisCarvedCrest = createCarvedTogEmblem3D({
    style: 'stone',
    scale: 0.24,
    withBackingPlaque: true,
    withWordmarkBar: false,
    maxAniso,
  });
  daisCarvedCrest.position.set(0, 0.14, -4.58);
  root.add(daisCarvedCrest);

  // Monumental Royal Throne centered on elevated dais
  const daisY = 0.56;
  const thronePos = new THREE.Vector3(0, daisY, -8.35);
  const throne = buildRoyalThrone(woodMat, goldMat, velvetMat);
  throne.position.copy(thronePos);
  root.add(throne);

  // Individual Royal Council Chairs arranged around the court for Bishops (inner front) & Rooks (outer flank)
  const bishopSeatSlots: [SeatSlot, SeatSlot] = [
    { position: new THREE.Vector3(-3.35, 0, -3.1), rotationY: 0.42 },
    { position: new THREE.Vector3(3.35, 0, -3.1), rotationY: -0.42 },
  ];
  const rookSeatSlots: [SeatSlot, SeatSlot] = [
    { position: new THREE.Vector3(-4.15, 0, -0.5), rotationY: 0.72 },
    { position: new THREE.Vector3(4.15, 0, -0.5), rotationY: -0.72 },
  ];

  for (const slot of [...bishopSeatSlots, ...rookSeatSlots]) {
    const chair = buildCouncilChair(woodMat, goldMat, velvetMat);
    chair.position.copy(slot.position);
    chair.rotation.y = slot.rotationY;
    root.add(chair);
  }

  // Far exit wall (z = +hallL/2) with grand arched marching portal opening into torch-lit corridor
  const frontWallZ = hallL / 2;
  const portalW = 5.4;
  const portalH = 8.4;
  const sideSpanW = (hallW - portalW) / 2;

  for (const side of [-1, 1]) {
    const wallWing = new THREE.Mesh(new THREE.BoxGeometry(sideSpanW, hallH, 0.8), woodMat);
    wallWing.position.set(side * (portalW / 2 + sideSpanW / 2), hallH / 2, frontWallZ);
    root.add(wallWing);

    const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.54, portalH, 0.96), goldMat);
    jamb.position.set(side * (portalW / 2 + 0.18), portalH / 2, frontWallZ);
    root.add(jamb);
  }
  const lintel = new THREE.Mesh(new THREE.BoxGeometry(hallW, hallH - portalH, 0.85), woodMat);
  lintel.position.set(0, portalH + (hallH - portalH) / 2, frontWallZ);
  root.add(lintel);

  const portalArchTrim = new THREE.Mesh(new THREE.BoxGeometry(portalW + 1.0, 0.44, 1.05), stoneMat);
  portalArchTrim.position.set(0, portalH + 0.16, frontWallZ);
  root.add(portalArchTrim);

  // TØG Exit Wall Keystone Crest & Flanking Wing Banners so front wall also displays TØG
  const frontPortalCrest = createCarvedTogEmblem3D({
    style: 'stone',
    scale: 0.96,
    withBackingPlaque: true,
    withWordmarkBar: true,
    maxAniso,
  });
  frontPortalCrest.position.set(0, portalH + 1.45, frontWallZ - 0.52);
  frontPortalCrest.rotation.y = Math.PI;
  root.add(frontPortalCrest);

  for (const sx of [-1, 1]) {
    const frontWingBanner = createTogRoyalBanner({
      variant: 'gallery',
      width: 2.55,
      height: 5.15,
      windAmplitude: 0.036,
      phase: sx > 0 ? 1.9 : 2.6,
      doubleSidedEmblem: true,
      maxAniso,
    });
    frontWingBanner.root.position.set(sx * 7.15, 11.2, frontWallZ - 0.52);
    frontWingBanner.root.rotation.y = Math.PI;
    root.add(frontWingBanner.root);
    togBanners.push(frontWingBanner);
  }

  // Torch-lit vaulted marching corridor extending from z = +11 to z = +27 for Scene 05
  const corridorStartZ = frontWallZ;
  const corridorLen = 16.5;
  const corridorEndZ = corridorStartZ + corridorLen;
  const corridorW = 6.2;
  const corridorH = 8.4;

  const corrFloor = new THREE.Mesh(new THREE.PlaneGeometry(corridorW, corridorLen), floorMat);
  corrFloor.rotation.x = -Math.PI * 0.5;
  corrFloor.position.set(0, 0.005, corridorStartZ + corridorLen / 2);
  root.add(corrFloor);

  const corrRunner = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.024, corridorLen), runnerCarpetMat);
  corrRunner.position.set(0, 0.014, corridorStartZ + corridorLen / 2);
  root.add(corrRunner);

  for (const cz of [corridorStartZ + 3.2, corridorStartZ + 7.8, corridorStartZ + 12.4]) {
    const corrCrest = createTogCarpetCrestMesh({
      width: 1.92,
      height: 1.04,
      style: isWhite ? 'eldorado' : 'charcoal',
      maxAniso,
    });
    corrCrest.position.set(0, 0.028, cz);
    root.add(corrCrest);
  }

  const corrExitFloorInlay = createTogFloorInlayMesh({
    width: 2.35,
    height: 1.05,
    variant: 'threshold',
    maxAniso,
  });
  corrExitFloorInlay.position.set(0, 0.009, corridorEndZ - 0.85);
  root.add(corrExitFloorInlay);

  const corrCeil = new THREE.Mesh(new THREE.PlaneGeometry(corridorW, corridorLen), woodMat);
  corrCeil.rotation.x = Math.PI * 0.5;
  corrCeil.position.set(0, corridorH, corridorStartZ + corridorLen / 2);
  root.add(corrCeil);

  for (const side of [-1, 1]) {
    const cWall = new THREE.Mesh(new THREE.BoxGeometry(0.45, corridorH, corridorLen), woodMat);
    cWall.position.set(side * (corridorW / 2 + 0.22), corridorH / 2, corridorStartZ + corridorLen / 2);
    root.add(cWall);
  }

  for (let cz = corridorStartZ + 2.8; cz < corridorEndZ; cz += 3.6) {
    const rib = new THREE.Mesh(new THREE.BoxGeometry(corridorW, 0.34, 0.38), stoneMat);
    rib.position.set(0, corridorH - 0.18, cz);
    root.add(rib);
    for (const side of [-1, 1]) {
      const col = new THREE.Mesh(new THREE.BoxGeometry(0.32, corridorH, 0.38), stoneMat);
      col.position.set(side * (corridorW / 2 - 0.12), corridorH / 2, cz);
      root.add(col);

      const corrCrest = createCarvedTogEmblem3D({
        style: 'pillar',
        scale: 0.28,
        withBackingPlaque: true,
        withWordmarkBar: false,
        maxAniso,
      });
      corrCrest.position.set(side * (corridorW / 2 - 0.32), 2.35, cz);
      corrCrest.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      root.add(corrCrest);
    }
  }

  // Foreground architectural parallax pillars & swaying animated TØG velvet banners
  const parallaxPillarZs = [-0.8, 3.8, 7.6];
  for (const pz of parallaxPillarZs) {
    for (const side of [-1, 1]) {
      const px = side * 4.55;
      const isShatteredPillar =
        !isWhite && ((pz === 3.8 && side === -1) || (pz === 7.6 && side === 1));

      if (isShatteredPillar) {
        // Broken lower column stump + jagged fractured crown
        const stumpH = pz === 3.8 ? 4.4 : 6.1;
        const pStump = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, stumpH, 16), woodMat);
        pStump.position.set(px, stumpH * 0.5, pz);
        pStump.castShadow = true;
        pStump.receiveShadow = true;
        root.add(pStump);

        const fractureCap = new THREE.Mesh(new THREE.ConeGeometry(0.34, 0.45, 7), stoneMat);
        fractureCap.position.set(px, stumpH + 0.14, pz);
        fractureCap.rotation.z = side * 0.22;
        root.add(fractureCap);

        // Toppled broken shaft drum resting safely outward in the side aisle
        const fallenDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.31, 0.33, 2.2, 12), woodMat);
        fallenDrum.position.set(px + side * 1.45, 0.32, pz - 0.55);
        fallenDrum.rotation.set(0.08, side * 0.42, Math.PI * 0.5);
        fallenDrum.castShadow = true;
        root.add(fallenDrum);
      } else {
        const pShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, hallH - 0.6, 16), woodMat);
        pShaft.position.set(px, (hallH - 0.6) / 2, pz);
        pShaft.castShadow = true;
        pShaft.receiveShadow = true;
        root.add(pShaft);

        const pCap = new THREE.Mesh(new THREE.BoxGeometry(0.95, 0.34, 0.95), stoneMat);
        pCap.position.set(px, hallH - 0.72, pz);
        root.add(pCap);
      }

      const pBase = new THREE.Mesh(new THREE.BoxGeometry(0.92, 0.42, 0.92), stoneMat);
      pBase.position.set(px, 0.21, pz);
      root.add(pBase);

      // Hanging animated royal pillar banner (hung lower/tattered on intact pillars in Fallen Kingdom)
      if (!isShatteredPillar) {
        const pillarBanner = createTogRoyalBanner({
          variant: 'pillar',
          width: 1.52,
          height: 5.45,
          windAmplitude: 0.068,
          phase: (pz + 1.0) * 0.25 + (side > 0 ? 1.1 : 0.0),
          doubleSidedEmblem: true,
          maxAniso,
        });
        pillarBanner.root.position.set(px - side * 0.85, hallH - 2.25, pz);
        pillarBanner.root.rotation.y = -side * 0.16;
        root.add(pillarBanner.root);
        togBanners.push(pillarBanner);
      }

      // 3D Carved TØG Pillar Relief Plaque on ALL foreground pillars
      const pillarCrest = createCarvedTogEmblem3D({
        style: 'pillar',
        scale: 0.34,
        withBackingPlaque: true,
        withWordmarkBar: false,
        maxAniso,
      });
      pillarCrest.position.set(px - side * 0.34, 2.35, pz);
      pillarCrest.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      root.add(pillarCrest);
    }
  }

  // Animated monumental double portal doors separating chamber from marching corridor
  const buildDoubleDoors = (
    width: number,
    height: number,
    zPos: number,
    withGoldenMistBackdrop = false
  ) => {
    const halfDoorW = width / 2;
    const leftPivot = new THREE.Group();
    leftPivot.position.set(-halfDoorW, 0, zPos);
    const leftLeaf = new THREE.Mesh(new THREE.BoxGeometry(halfDoorW, height, 0.26), woodMat);
    leftLeaf.position.set(halfDoorW / 2, height / 2, 0);
    leftPivot.add(leftLeaf);
    const leftTrim = new THREE.Mesh(new THREE.BoxGeometry(halfDoorW - 0.24, height - 0.36, 0.3), goldMat);
    leftTrim.position.set(halfDoorW / 2, height / 2, 0);
    leftPivot.add(leftTrim);
    const leftInset = new THREE.Mesh(new THREE.BoxGeometry(halfDoorW - 0.42, height - 0.56, 0.32), panelInsetMat);
    leftInset.position.set(halfDoorW / 2, height / 2, 0);
    leftPivot.add(leftInset);
    root.add(leftPivot);

    const rightPivot = new THREE.Group();
    rightPivot.position.set(halfDoorW, 0, zPos);
    const rightLeaf = new THREE.Mesh(new THREE.BoxGeometry(halfDoorW, height, 0.26), woodMat);
    rightLeaf.position.set(-halfDoorW / 2, height / 2, 0);
    rightPivot.add(rightLeaf);
    const rightTrim = new THREE.Mesh(new THREE.BoxGeometry(halfDoorW - 0.24, height - 0.36, 0.3), goldMat);
    rightTrim.position.set(-halfDoorW / 2, height / 2, 0);
    rightPivot.add(rightTrim);
    const rightInset = new THREE.Mesh(new THREE.BoxGeometry(halfDoorW - 0.42, height - 0.56, 0.32), panelInsetMat);
    rightInset.position.set(-halfDoorW / 2, height / 2, 0);
    rightPivot.add(rightInset);
    root.add(rightPivot);

    if (withGoldenMistBackdrop) {
      const portalGlow = new THREE.Mesh(
        new THREE.PlaneGeometry(width + 1.2, height + 1.0),
        new THREE.MeshBasicMaterial({
          color: 0xffd584,
          transparent: true,
          opacity: 0.92,
          side: THREE.DoubleSide,
        })
      );
      portalGlow.position.set(0, height / 2, zPos + 0.85);
      root.add(portalGlow);
    }

    return (openAmt: number) => {
      const t = Math.max(0, Math.min(1, openAmt));
      const swing = t * 1.48; // swings wide open outward (+Z)
      leftPivot.rotation.y = -swing;
      rightPivot.rotation.y = swing;
    };
  };

  const setPortalDoorsOpen = buildDoubleDoors(portalW, portalH, frontWallZ, false);
  setPortalDoorsOpen(1.0); // Open by default until choreographed

  // Animated monumental exit gates at the end of the marching corridor (reveals golden radiance into Great Hall)
  const setExitGatesOpen = buildDoubleDoors(corridorW, corridorH, corridorEndZ + 0.1, true);
  setExitGatesOpen(0.0);

  // =========================================================================
  // FALLEN KINGDOM CASTLE INFRASTRUCTURE (Rubble, Chains, Ruined Chandelier, Vines & Ash)
  // Positioned safely along outer bays, upper vaults, and dais flanks — zero path overlap.
  // =========================================================================
  let fallenChandelierGroup: THREE.Group | null = null;
  let ashPoints: THREE.Points | null = null;

  if (!isWhite) {
    const rubbleStoneMat = new THREE.MeshStandardMaterial({
      color: 0x3b3e47,
      roughness: 0.86,
      metalness: 0.18,
    });
    const rustedIronMat = new THREE.MeshStandardMaterial({
      color: 0x2b2421,
      roughness: 0.58,
      metalness: 0.82,
    });
    const mossMat = new THREE.MeshStandardMaterial({
      color: 0x263822,
      roughness: 0.92,
      metalness: 0.04,
    });
    const deadVineMat = new THREE.MeshStandardMaterial({
      color: 0x1e241b,
      roughness: 0.88,
      metalness: 0.05,
    });

    // 1. Fallen masonry rubble & fractured ashlar piles along outer aisles & dais corners
    const rubbleClusters: Array<[number, number, number]> = [
      [-8.6, -7.8, 1.1],
      [8.6, -8.4, 1.05],
      [-7.8, 1.8, 0.95],
      [8.4, 3.2, 1.0],
      [-6.8, 8.8, 1.15],
      [7.4, 8.2, 1.05],
      [-4.2, -5.8, 0.72],
      [4.2, -6.4, 0.68],
    ];
    rubbleClusters.forEach(([cx, cz, sc], idx) => {
      const cluster = new THREE.Group();
      cluster.position.set(cx, 0, cz);
      for (let b = 0; b < 5; b++) {
        const bw = (0.34 + ((idx + b) % 3) * 0.22) * sc;
        const bh = (0.2 + ((idx * 2 + b) % 3) * 0.14) * sc;
        const bd = (0.32 + ((idx + b * 2) % 3) * 0.18) * sc;
        const slab = new THREE.Mesh(new THREE.BoxGeometry(bw, bh, bd), b % 2 === 0 ? rubbleStoneMat : stoneMat);
        slab.position.set(
          Math.cos(b * 1.4 + idx) * 0.52 * sc,
          bh * 0.45 + (b === 4 ? 0.18 * sc : 0),
          Math.sin(b * 1.7 + idx) * 0.48 * sc
        );
        slab.rotation.set((b % 3 - 1) * 0.24, b * 0.8 + idx, (b % 2 === 0 ? 1 : -1) * 0.18);
        slab.castShadow = true;
        slab.receiveShadow = true;
        cluster.add(slab);
      }
      // Patch of creeping damp river moss beside the fallen stones
      const mossPatch = new THREE.Mesh(new THREE.CylinderGeometry(0.68 * sc, 0.82 * sc, 0.04, 9), mossMat);
      mossPatch.position.set(0.15 * sc, 0.02, 0.12 * sc);
      cluster.add(mossPatch);
      root.add(cluster);
    });

    // 2. Tilted & extinguished forged-iron chandelier ring hanging askew from broken chain links
    fallenChandelierGroup = new THREE.Group();
    fallenChandelierGroup.position.set(-0.8, 10.6, 1.9);
    const hoop = new THREE.Mesh(new THREE.TorusGeometry(2.1, 0.085, 8, 28), rustedIronMat);
    hoop.rotation.x = Math.PI * 0.5 + 0.26; // tilted asymmetrically
    hoop.rotation.y = 0.18;
    fallenChandelierGroup.add(hoop);

    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      const chainLen = i === 2 ? 2.8 : 4.2; // one chain snapped short, leaving hoop tilted!
      const chainLine = new THREE.LineCurve3(
        new THREE.Vector3(Math.cos(a) * 2.0, Math.sin(a) * 0.45, Math.sin(a) * 2.0),
        new THREE.Vector3(0, chainLen, 0)
      );
      const chainMesh = new THREE.Mesh(new THREE.TubeGeometry(chainLine, 4, 0.028, 6, false), rustedIronMat);
      fallenChandelierGroup.add(chainMesh);
    }
    root.add(fallenChandelierGroup);

    // Snapped dangling ceiling chains along the nave vaults
    for (const [chX, chZ, chLen] of [
      [-6.4, -1.9, 3.8],
      [6.4, -1.9, 4.4],
      [-5.8, 5.7, 3.4],
      [6.2, 5.7, 2.9],
    ]) {
      const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, chLen, 6), rustedIronMat);
      chain.position.set(chX, hallH - chLen * 0.5 - 0.3, chZ);
      chain.rotation.z = chX < 0 ? 0.06 : -0.05;
      root.add(chain);
    }

    // 3. Creeping river-fortress vines climbing damp outer pilasters & framing the Blood-Moon lancet
    const vinePaths: THREE.Vector3[][] = [
      [
        new THREE.Vector3(halfW - 0.45, 0.05, -6.9),
        new THREE.Vector3(halfW - 0.32, 2.4, -6.55),
        new THREE.Vector3(halfW - 0.25, 4.8, -6.25),
        new THREE.Vector3(halfW - 0.28, 7.2, -5.75),
      ],
      [
        new THREE.Vector3(halfW - 0.42, 0.05, -3.5),
        new THREE.Vector3(halfW - 0.28, 2.8, -3.85),
        new THREE.Vector3(halfW - 0.24, 5.6, -4.1),
      ],
      [
        new THREE.Vector3(-halfW + 0.55, 0.05, -5.6),
        new THREE.Vector3(-halfW + 0.42, 3.2, -5.1),
        new THREE.Vector3(-halfW + 0.35, 6.8, -4.6),
      ],
      [
        new THREE.Vector3(-halfW + 0.55, 0.05, 5.8),
        new THREE.Vector3(-halfW + 0.42, 3.5, 6.2),
        new THREE.Vector3(-halfW + 0.35, 7.1, 6.7),
      ],
    ];
    for (const pts of vinePaths) {
      const vCurve = new THREE.CatmullRomCurve3(pts);
      const vineMesh = new THREE.Mesh(new THREE.TubeGeometry(vCurve, 14, 0.055, 6, false), deadVineMat);
      root.add(vineMesh);
    }

    // 4. Weathered leaning stone shields & rusted halberd racks in outer bay alcoves
    for (const side of [-1, 1]) {
      for (const rz of [-1.8, 5.6]) {
        const rackX = side * (halfW - 1.35);
        const weaponPost = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.032, 2.1, 6), rustedIronMat);
        weaponPost.position.set(rackX, 1.05, rz);
        weaponPost.rotation.z = side * 0.14;
        root.add(weaponPost);

        const crackedShield = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.34, 0.06, 6), goldMat);
        crackedShield.position.set(rackX - side * 0.18, 0.44, rz + 0.22);
        crackedShield.rotation.set(0.22, side > 0 ? -Math.PI * 0.42 : Math.PI * 0.42, 0.28);
        root.add(crackedShield);
      }
    }

    // 5. Slow-drifting ash & dust motes catching Blood Moon light rays
    const ashCount = 120;
    const ashGeo = new THREE.BufferGeometry();
    const ashPos = new Float32Array(ashCount * 3);
    for (let i = 0; i < ashCount; i++) {
      ashPos[i * 3] = ((i * 73) % 180) / 10 - 9.0;
      ashPos[i * 3 + 1] = ((i * 41) % 95) / 10 + 0.6;
      ashPos[i * 3 + 2] = ((i * 59) % 190) / 10 - 9.5;
    }
    ashGeo.setAttribute('position', new THREE.BufferAttribute(ashPos, 3));
    const ashMat = new THREE.PointsMaterial({
      color: 0xd8a898,
      size: 0.06,
      transparent: true,
      opacity: 0.42,
      depthWrite: false,
    });
    ashPoints = new THREE.Points(ashGeo, ashMat);
    root.add(ashPoints);
  }

  const updateBanners = (time: number) => {
    for (let i = 0; i < togBanners.length; i++) {
      togBanners[i].update(time);
    }
    if (fallenChandelierGroup) {
      fallenChandelierGroup.rotation.z = Math.sin(time * 0.55) * 0.032;
    }
    if (ashPoints) {
      ashPoints.position.y = Math.sin(time * 0.35) * 0.25;
      ashPoints.rotation.y = time * 0.012;
    }
  };

  // =========================================================================
  // WALL-MOUNTED IRON TORCHES & MONUMENTAL DAIS FIRE BRAZIERS (ZERO CANDLES!)
  // =========================================================================
  const torchSystem = new TorchFireSystem(isWhite ? 0xd4aa52 : 0xb58d42);
  root.add(torchSystem.root);

  // Two prominent monumental fire braziers flanking the King's elevated dais
  torchSystem.addDaisBrazier(new THREE.Vector3(-2.85, 0.28, -5.45), {
    scale: 1.08,
    lightIntensity: 11.2,
    lightDistance: 21,
    castShadow: true,
  });
  torchSystem.addDaisBrazier(new THREE.Vector3(2.85, 0.28, -5.45), {
    scale: 1.08,
    lightIntensity: 11.2,
    lightDistance: 21,
    castShadow: false,
  });

  // Wall-mounted forged-iron torch sconces at architectural pilaster intervals along BOTH walls
  const torchZs = [-9.5, -5.7, -1.9, 1.9, 5.7, 9.5];
  torchZs.forEach((tz, idx) => {
    const giveLight = idx === 1 || idx === 3 || idx === 5;
    torchSystem.addWallTorch(new THREE.Vector3(-halfW + 0.24, 3.15, tz), Math.PI * 0.5, {
      withLight: giveLight,
      lightIntensity: 5.2,
      lightDistance: 14,
      scale: 1.12,
    });
    torchSystem.addWallTorch(new THREE.Vector3(halfW - 0.24, 3.15, tz), -Math.PI * 0.5, {
      withLight: giveLight,
      lightIntensity: 5.2,
      lightDistance: 14,
      scale: 1.12,
    });
  });

  // Corridor wall torches lighting the dramatic Scene 05 march
  const corrTorchZs = [corridorStartZ + 3.2, corridorStartZ + 7.2, corridorStartZ + 11.2, corridorStartZ + 14.8];
  corrTorchZs.forEach((cz, idx) => {
    const withLight = idx === 0 || idx === 2;
    torchSystem.addWallTorch(new THREE.Vector3(-corridorW / 2 + 0.22, 2.85, cz), Math.PI * 0.5, {
      withLight,
      lightIntensity: 5.8,
      lightDistance: 13,
      scale: 1.05,
    });
    torchSystem.addWallTorch(new THREE.Vector3(corridorW / 2 - 0.22, 2.85, cz), -Math.PI * 0.5, {
      withLight: false,
      scale: 1.05,
    });
  });

  torchSystem.finalizeParticles(8, 3);

  // =========================================================================
  // LAYERED 5-POINT ROYAL STAGE LIGHTING (Hero Key + Cool Rim + Fresco Bounce)
  // =========================================================================
  const hemi = new THREE.HemisphereLight(
    isWhite ? 0xffe2b8 : 0xdcb88e,
    isWhite ? 0x3b2618 : 0x1e1614,
    isWhite ? 0.58 : 0.42
  );
  root.add(hemi);

  // 1. Focused Royal Stage Key SpotLight sculpting the King, Queen, and warhorse Knights on the dais
  const daisKeyTarget = new THREE.Object3D();
  daisKeyTarget.position.set(0, 1.75, -7.8);
  root.add(daisKeyTarget);

  const daisKeySpot = new THREE.SpotLight(
    isWhite ? 0xffe3b3 : 0xf2c98a,
    isWhite ? 32 : 26,
    36,
    Math.PI * 0.30,
    0.62,
    1.15
  );
  daisKeySpot.position.set(2.4, 12.6, -2.0);
  daisKeySpot.target = daisKeyTarget;
  daisKeySpot.castShadow = true;
  daisKeySpot.shadow.mapSize.set(1024, 1024);
  daisKeySpot.shadow.camera.near = 2.0;
  daisKeySpot.shadow.camera.far = 28.0;
  daisKeySpot.shadow.bias = -0.0004;
  daisKeySpot.shadow.normalBias = 0.02;
  root.add(daisKeySpot);

  // 2. Cool silver-blue clerestory rim light behind dais for razor-sharp metallic gold crown separation
  const daisRimLight = new THREE.PointLight(isWhite ? 0xd4e4ff : 0xadc8f5, isWhite ? 9.5 : 8.2, 24, 1.25);
  daisRimLight.position.set(0, 9.6, -10.15);
  root.add(daisRimLight);

  // 3. Warm ceiling fresco uplift fill across colossal cathedral floor & council chairs
  const ceilingFill = new THREE.PointLight(isWhite ? 0xffd28c : 0xdca264, isWhite ? 6.2 : 4.6, 36, 1.15);
  ceilingFill.position.set(0, 13.2, -0.8);
  root.add(ceilingFill);

  // 4. Cool silver rim accent in the vaulted marching corridor for Scene 05 golden armor glints
  const corrRim = new THREE.PointLight(0xd0e2ff, 6.5, 22, 1.25);
  corrRim.position.set(0, 7.1, corridorStartZ + corridorLen * 0.55);
  root.add(corrRim);

  // Live Lighting Preset Switcher (Dusk, Midnight, Cathedral Gold) — zero per-call allocations
  const applyLightingPreset = (preset: StoryLightingPreset) => {
    const cfg = STORY_LIGHTING_PRESETS[preset] ?? STORY_LIGHTING_PRESETS.cathedral_gold;
    const p = isWhite ? cfg.white : cfg.black;
    hemi.color.setHex(p.hemiSky);
    hemi.groundColor.setHex(p.hemiGround);
    hemi.intensity = p.hemiIntensity;
    daisKeySpot.color.setHex(p.daisKeyColor);
    daisKeySpot.intensity = p.daisKeyIntensity;
    daisRimLight.color.setHex(p.daisRimColor);
    daisRimLight.intensity = p.daisRimIntensity;
    ceilingFill.color.setHex(p.ceilingFillColor);
    ceilingFill.intensity = p.ceilingFillIntensity;
    corrRim.color.setHex(p.corrRimColor);
    corrRim.intensity = p.corrRimIntensity;
  };
  applyLightingPreset('cathedral_gold');

  // Character staging slots (calibrated for sculpted GLB scale including armored warhorse Knights)
  const throneSlot: SeatSlot = {
    position: new THREE.Vector3(0, daisY, -8.25),
    rotationY: 0,
  };
  const queenStandSlot: SeatSlot = {
    position: new THREE.Vector3(-1.48, daisY, -7.65),
    rotationY: 0.16,
  };
  const knightSlots: [SeatSlot, SeatSlot] = [
    { position: new THREE.Vector3(-2.22, daisY, -6.28), rotationY: 0.24 },
    { position: new THREE.Vector3(2.22, daisY, -6.28), rotationY: -0.24 },
  ];
  const pawnGuardSlots: SeatSlot[] = [
    { position: new THREE.Vector3(-2.5, 0, 2.4), rotationY: 0.35 },
    { position: new THREE.Vector3(2.5, 0, 2.4), rotationY: -0.35 },
    { position: new THREE.Vector3(-2.5, 0, 5.4), rotationY: 0.3 },
    { position: new THREE.Vector3(2.5, 0, 5.4), rotationY: -0.3 },
    { position: new THREE.Vector3(-2.5, 0, 8.2), rotationY: 0.22 },
    { position: new THREE.Vector3(2.5, 0, 8.2), rotationY: -0.22 },
  ];

  // Blood Moon Gothic Lancet Window & Royal Dispatch Desk (Black Kingdom Chamber for Scenes 04 & 05)
  let setBloodMoonWindowActive: ((active: boolean, intensity?: number) => void) | undefined;
  let writingDeskPos: THREE.Vector3 | undefined;
  if (!isWhite) {
    const winX = halfW - 0.16;
    const winZ = -5.2;
    const winY = 4.6;

    const frameMat = new THREE.MeshStandardMaterial({ color: 0x2a232b, roughness: 0.45, metalness: 0.65 });
    const glassMat = new THREE.MeshBasicMaterial({
      color: 0x7b1a1c,
      transparent: true,
      opacity: 0.34,
      side: THREE.DoubleSide,
    });

    const windowAlcove = new THREE.Group();
    windowAlcove.position.set(winX, winY, winZ);
    windowAlcove.rotation.y = -Math.PI * 0.5;

    // Exterior Blood Moon vista seen directly through the chamber window
    const skyBackdrop = new THREE.Mesh(
      new THREE.PlaneGeometry(3.6, 6.2),
      new THREE.MeshBasicMaterial({ color: 0x16070c })
    );
    skyBackdrop.position.set(0, 0, -0.58);
    windowAlcove.add(skyBackdrop);

    const moonHalo = new THREE.Mesh(
      new THREE.CircleGeometry(1.38, 32),
      new THREE.MeshBasicMaterial({ color: 0x991818, transparent: true, opacity: 0.42 })
    );
    moonHalo.position.set(0.1, 0.55, -0.52);
    windowAlcove.add(moonHalo);

    const bloodMoonDisc = new THREE.Mesh(
      new THREE.CircleGeometry(0.82, 32),
      new THREE.MeshBasicMaterial({ color: 0xd93026 })
    );
    bloodMoonDisc.position.set(0.1, 0.55, -0.48);
    windowAlcove.add(bloodMoonDisc);

    // Subtle river moat shimmer & distant battlement silhouettes beneath the Blood Moon
    const riverReflectionStrip = new THREE.Mesh(
      new THREE.PlaneGeometry(3.4, 1.05),
      new THREE.MeshBasicMaterial({ color: 0x26121b, transparent: true, opacity: 0.85 })
    );
    riverReflectionStrip.position.set(0, -1.95, -0.5);
    windowAlcove.add(riverReflectionStrip);

    const moonWaterGlint = new THREE.Mesh(
      new THREE.PlaneGeometry(0.85, 0.65),
      new THREE.MeshBasicMaterial({ color: 0x9e2b2b, transparent: true, opacity: 0.35 })
    );
    moonWaterGlint.position.set(0.1, -1.78, -0.47);
    windowAlcove.add(moonWaterGlint);

    const outerParapetSil = new THREE.Mesh(
      new THREE.BoxGeometry(3.4, 0.34, 0.1),
      new THREE.MeshBasicMaterial({ color: 0x0d090f })
    );
    outerParapetSil.position.set(0, -1.45, -0.45);
    windowAlcove.add(outerParapetSil);

    // Leaded stone gothic mullions & arch surround
    const archGlass = new THREE.Mesh(new THREE.PlaneGeometry(2.6, 5.0), glassMat);
    archGlass.position.set(0, 0, -0.18);
    windowAlcove.add(archGlass);

    for (const mx of [-1.28, -0.42, 0.42, 1.28]) {
      const mullion = new THREE.Mesh(new THREE.BoxGeometry(0.1, 5.1, 0.18), frameMat);
      mullion.position.set(mx, 0, -0.12);
      windowAlcove.add(mullion);
    }
    for (const my of [-2.4, -0.8, 0.8, 2.4]) {
      const transom = new THREE.Mesh(new THREE.BoxGeometry(2.7, 0.1, 0.18), frameMat);
      transom.position.set(0, my, -0.12);
      windowAlcove.add(transom);
    }
    root.add(windowAlcove);

    // Crimson moonlight shaft pouring onto the throne chamber floor & dais
    const bloodMoonTarget = new THREE.Object3D();
    bloodMoonTarget.position.set(0, 0.8, -6.2);
    root.add(bloodMoonTarget);

    const bloodMoonSpot = new THREE.SpotLight(0xd9382e, 0, 26, Math.PI * 0.28, 0.72, 1.1);
    bloodMoonSpot.position.set(winX - 0.5, winY + 0.2, winZ);
    bloodMoonSpot.target = bloodMoonTarget;
    root.add(bloodMoonSpot);

    const bloodMoonRim = new THREE.PointLight(0xc22b25, 0, 14, 1.4);
    bloodMoonRim.position.set(winX - 1.2, 2.6, winZ);
    root.add(bloodMoonRim);

    setBloodMoonWindowActive = (active: boolean, intensity = 1.0) => {
      windowAlcove.visible = active;
      bloodMoonSpot.intensity = active ? 20 * intensity : 0;
      bloodMoonRim.intensity = active ? 5.5 * intensity : 0;
    };
    setBloodMoonWindowActive(true, 1.0);

    // Royal Writing Table positioned right of the dais for Scene 05 King's reply
    writingDeskPos = new THREE.Vector3(2.05, 0, -5.05);
    const desk = new THREE.Group();
    desk.position.copy(writingDeskPos);
    const top = new THREE.Mesh(new THREE.BoxGeometry(1.36, 0.09, 0.82), woodMat);
    top.position.y = 0.86;
    top.castShadow = true;
    top.receiveShadow = true;
    desk.add(top);
    const trim = new THREE.Mesh(new THREE.BoxGeometry(1.42, 0.05, 0.88), goldMat);
    trim.position.y = 0.81;
    desk.add(trim);
    for (const sx of [-0.56, 0.56]) {
      for (const sz of [-0.32, 0.32]) {
        const leg = buildLatheBalusterLeg(0.8, 0.045, woodMat);
        leg.position.set(sx, 0, sz);
        desk.add(leg);
      }
    }
    const inkwell = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.055, 0.07, 12), goldMat);
    inkwell.position.set(0.36, 0.94, -0.12);
    desk.add(inkwell);
    root.add(desk);
  }

  return {
    kingdom,
    root,
    torchSystem,
    throneSlot,
    queenStandSlot,
    knightSlots,
    bishopSeatSlots,
    rookSeatSlots,
    pawnGuardSlots,
    messengerStart: new THREE.Vector3(0, 0, 9.8),
    messengerKneelPos: new THREE.Vector3(0, 0, -4.1),
    corridorStartZ,
    corridorEndZ,
    setPortalDoorsOpen,
    setExitGatesOpen,
    setBloodMoonWindowActive,
    writingDeskPos,
    updateBanners,
    applyLightingPreset,
  };
}

/**
 * Scene 01 Exterior Panorama: Two contrasting royal kingdoms separated across
 * a vast misty alpine expanse — Kingdom 1 high atop a distant 5,000-mile mountain
 * peak, and Kingdom 2 rising as a fortified island castle in the middle of a flowing river.
 */
export function createTwoKingdomsVista(): TwoKingdomsVistaRig {
  const root = new THREE.Group();
  root.name = 'TwoKingdomsVista';

  const torchSystem = new TorchFireSystem(0xdcb45c);
  root.add(torchSystem.root);

  // Twilight sky dome gradient (expansive 135m radius for deep mountain depth)
  const skyCanvas = document.createElement('canvas');
  skyCanvas.width = 512;
  skyCanvas.height = 512;
  const sctx = skyCanvas.getContext('2d')!;
  const sg = sctx.createLinearGradient(0, 0, 0, 512);
  sg.addColorStop(0, '#070910');
  sg.addColorStop(0.45, '#131722');
  sg.addColorStop(0.74, '#2b241f');
  sg.addColorStop(1, '#120f0d');
  sctx.fillStyle = sg;
  sctx.fillRect(0, 0, 512, 512);

  // Distant twilight stars
  sctx.fillStyle = 'rgba(245, 232, 200, 0.55)';
  for (let i = 0; i < 130; i++) {
    const sx = (i * 97) % 512;
    const sy = (i * 43) % 210;
    sctx.fillRect(sx, sy, 1.5, 1.5);
  }
  const skyTex = new THREE.CanvasTexture(skyCanvas);
  skyTex.colorSpace = THREE.SRGBColorSpace;
  const skyDome = new THREE.Mesh(
    new THREE.SphereGeometry(135, 24, 16),
    new THREE.MeshBasicMaterial({ map: skyTex, side: THREE.BackSide, fog: false })
  );
  root.add(skyDome);

  // 70% El Dorado Gold keeps/walls & 30% Brushed Silver towers/spires/gates across contrasting terrains
  const rockMat = new THREE.MeshStandardMaterial({ color: 0x382a14, roughness: 0.82, metalness: 0.28 });
  const distantMountainMat = new THREE.MeshStandardMaterial({ color: 0x2a2733, roughness: 0.88, metalness: 0.14 });
  const bankEarthMat = new THREE.MeshStandardMaterial({ color: 0x362e23, roughness: 0.86, metalness: 0.18 });
  const whiteStoneMat = new THREE.MeshStandardMaterial({ color: 0xe6be50, roughness: 0.28, metalness: 0.82 });
  const blackStoneMat = new THREE.MeshStandardMaterial({ color: 0xc99c32, roughness: 0.30, metalness: 0.82 });
  const riverWallMat = new THREE.MeshStandardMaterial({ color: 0x9aa4b4, roughness: 0.42, metalness: 0.62 });
  const roofGoldMat = new THREE.MeshStandardMaterial({ color: 0xd9e1ed, roughness: 0.22, metalness: 0.90 });
  const roofIronMat = new THREE.MeshStandardMaterial({ color: 0xc8d2e0, roughness: 0.22, metalness: 0.90 });
  const windowGlowMat = new THREE.MeshBasicMaterial({ color: 0xffe494 });

  // Vast foreground riverbank plain (south bank z > 6.5) & northern foothill plains (z < -19.5),
  // leaving a wide carved river channel between z = -19.5 and z = +6.5
  const southBank = new THREE.Mesh(new THREE.PlaneGeometry(180, 56), bankEarthMat);
  southBank.rotation.x = -Math.PI * 0.5;
  southBank.position.set(0, -3.55, 34.5);
  root.add(southBank);

  const westBankPromontory = new THREE.Mesh(new THREE.BoxGeometry(34, 2.4, 34), bankEarthMat);
  westBankPromontory.position.set(-19, -4.4, -6.5);
  root.add(westBankPromontory);

  const northFoothillPlain = new THREE.Mesh(new THREE.PlaneGeometry(210, 96), rockMat);
  northFoothillPlain.rotation.x = -Math.PI * 0.5;
  northFoothillPlain.position.set(0, -3.4, -67);
  root.add(northFoothillPlain);

  // Stony riverbank embankments framing both shores of the wide river channel
  for (let i = -8; i <= 8; i++) {
    const southBoulder = new THREE.Mesh(
      new THREE.CylinderGeometry(3.2, 4.8, 1.5, 7),
      bankEarthMat
    );
    southBoulder.position.set(i * 6.4, -4.0, 6.2 + (Math.abs(i) % 2) * 0.8);
    root.add(southBoulder);

    const northBoulder = new THREE.Mesh(
      new THREE.CylinderGeometry(3.6, 5.4, 1.8, 7),
      rockMat
    );
    northBoulder.position.set(i * 6.8, -3.9, -19.2 - (Math.abs(i) % 2) * 0.9);
    root.add(northBoulder);
  }

  // Wide Flowing Animated River cutting right across the kingdom frontier (z = -6.5)
  const river = createAnimatedRiverSurface({
    width: 140,
    length: 28,
    waterColor: 0x1b455a,
    deepColor: 0x091b28,
    emissiveColor: 0x0a1c28,
    flowSpeed: 1.2,
  });
  river.mesh.position.set(6, -4.3, -6.5);
  root.add(river.mesh);

  // Layered "5,000-mile" horizon mountain chains ascending behind the river basin
  const ridgeRows = [
    { z: -28, count: 9, baseH: 14, scaleR: 12, mat: rockMat },
    { z: -44, count: 10, baseH: 20, scaleR: 16, mat: distantMountainMat },
    { z: -64, count: 11, baseH: 26, scaleR: 20, mat: distantMountainMat },
  ];
  for (const row of ridgeRows) {
    for (let i = 0; i < row.count; i++) {
      const rx = -72 + i * (144 / (row.count - 1));
      const peakH = row.baseH + (i % 3) * 5.2;
      const peak = new THREE.Mesh(new THREE.ConeGeometry(row.scaleR + (i % 2) * 4, peakH, 6), row.mat);
      peak.position.set(rx, -4.5 + peakH * 0.45, row.z - (i % 2) * 4);
      root.add(peak);
    }
  }

  // Rotating Sovereign Doom Observatory Armillary Crown Rings atop both Citadels
  const observatoryRings: THREE.Group[] = [];

  // Shared helper to construct the Citadel Keep architecture (used atop Mountain Peak & River Island)
  const buildCitadelKeep = (
    parent: THREE.Group,
    stone: THREE.MeshStandardMaterial,
    spireMat: THREE.MeshStandardMaterial,
    keepScale = 1.0
  ) => {
    const kGroup = new THREE.Group();
    kGroup.scale.setScalar(keepScale);

    // Lower bastion rampart wings behind main keep facade
    const lowerRampart = new THREE.Mesh(new THREE.BoxGeometry(15.6, 4.6, 5.4), stone);
    lowerRampart.position.set(0, 6.2, -0.35);
    kGroup.add(lowerRampart);

    const addBattlementRun = (
      cx: number,
      cy: number,
      cz: number,
      length: number,
      alongZ: boolean,
      merlonCount: number
    ) => {
      const parapet = new THREE.Mesh(
        alongZ ? new THREE.BoxGeometry(0.55, 0.48, length) : new THREE.BoxGeometry(length, 0.48, 0.55),
        stone
      );
      parapet.position.set(cx, cy, cz);
      kGroup.add(parapet);

      const trim = new THREE.Mesh(
        alongZ ? new THREE.BoxGeometry(0.68, 0.14, length + 0.1) : new THREE.BoxGeometry(length + 0.1, 0.14, 0.68),
        spireMat
      );
      trim.position.set(cx, cy - 0.24, cz);
      kGroup.add(trim);

      for (let i = 0; i < merlonCount; i++) {
        const frac = merlonCount === 1 ? 0 : i / (merlonCount - 1) - 0.5;
        const offset = frac * (length - 0.7);
        const mx = alongZ ? cx : cx + offset;
        const mz = alongZ ? cz + offset : cz;

        const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.58, 0.62, 0.58), stone);
        merlon.position.set(mx, cy + 0.54, mz);
        kGroup.add(merlon);

        const cap = new THREE.Mesh(new THREE.BoxGeometry(0.66, 0.14, 0.66), spireMat);
        cap.position.set(mx, cy + 0.88, mz);
        kGroup.add(cap);

        const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.46, 0.44), spireMat);
        corbel.position.set(mx, cy - 0.52, mz);
        kGroup.add(corbel);
      }
    };

    for (const sx of [-1, 1]) {
      const curtainWing = new THREE.Mesh(new THREE.BoxGeometry(5.2, 4.1, 1.05), stone);
      curtainWing.position.set(sx * 5.2, 5.45, 3.05);
      kGroup.add(curtainWing);
      addBattlementRun(sx * 5.2, 7.65, 3.18, 5.0, false, 5);

      const sideCurtain = new THREE.Mesh(new THREE.BoxGeometry(1.05, 4.4, 7.2), stone);
      sideCurtain.position.set(sx * 8.15, 5.6, -0.35);
      kGroup.add(sideCurtain);
      addBattlementRun(sx * 8.22, 7.95, -0.35, 6.8, true, 6);
    }

    // Barbican Twin-Tower Gatehouse flanking central entrance
    for (const sx of [-1, 1]) {
      const barbTower = new THREE.Mesh(new THREE.CylinderGeometry(0.76, 0.92, 6.1, 8), stone);
      barbTower.position.set(sx * 2.28, 6.55, 3.18);
      kGroup.add(barbTower);

      const barbRing = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 0.8, 0.35, 8), spireMat);
      barbRing.position.set(sx * 2.28, 9.65, 3.18);
      kGroup.add(barbRing);

      const barbCap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 2.35, 8), spireMat);
      barbCap.position.set(sx * 2.28, 10.95, 3.18);
      kGroup.add(barbCap);

      const slit = new THREE.Mesh(new THREE.PlaneGeometry(0.16, 1.15), windowGlowMat);
      slit.position.set(sx * 2.28, 7.25, 3.98);
      kGroup.add(slit);
    }

    const barbBridge = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.15, 1.15), stone);
    barbBridge.position.set(0, 8.65, 3.15);
    kGroup.add(barbBridge);
    addBattlementRun(0, 9.38, 3.35, 3.8, false, 4);

    // Raised Brushed-Silver Spiked Portcullis Grille
    const portcullisGroup = new THREE.Group();
    portcullisGroup.position.set(0, 8.02, 2.86);
    for (let px = -1.0; px <= 1.01; px += 0.4) {
      const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.05, 6), spireMat);
      bar.position.x = px;
      portcullisGroup.add(bar);

      const spike = new THREE.Mesh(new THREE.ConeGeometry(0.065, 0.28, 4), spireMat);
      spike.rotation.x = Math.PI;
      spike.position.set(px, -0.58, 0);
      portcullisGroup.add(spike);
    }
    for (const py of [-0.32, 0.06, 0.42]) {
      const cross = new THREE.Mesh(new THREE.BoxGeometry(2.28, 0.07, 0.07), spireMat);
      cross.position.y = py;
      portcullisGroup.add(cross);
    }
    kGroup.add(portcullisGroup);

    // Main soaring Citadel Keep Tier 1 & Tier 2
    const keep = new THREE.Mesh(new THREE.BoxGeometry(10.8, 7.6, 5.2), stone);
    keep.position.y = 8.4;
    kGroup.add(keep);

    const upperKeep = new THREE.Mesh(new THREE.BoxGeometry(7.2, 6.8, 4.6), stone);
    upperKeep.position.set(0, 14.8, -0.4);
    kGroup.add(upperKeep);

    // Gothic Flying Buttresses & Outer Pinnacles
    for (const sx of [-1, 1]) {
      for (const bz of [-1.45, 1.05]) {
        const outerPier = new THREE.Mesh(new THREE.BoxGeometry(0.85, 8.8, 0.85), stone);
        outerPier.position.set(sx * 6.85, 8.2, bz);
        kGroup.add(outerPier);

        const pinnacle = new THREE.Mesh(new THREE.ConeGeometry(0.58, 2.1, 4), spireMat);
        pinnacle.rotation.y = Math.PI * 0.25;
        pinnacle.position.set(sx * 6.85, 13.6, bz);
        kGroup.add(pinnacle);

        const flyerCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(sx * 6.75, 11.4, bz),
          new THREE.Vector3(sx * 5.65, 13.2, bz),
          new THREE.Vector3(sx * 3.55, 14.8, Math.max(-2.1, Math.min(1.6, bz)))
        );
        const flyer = new THREE.Mesh(new THREE.TubeGeometry(flyerCurve, 10, 0.24, 6, false), spireMat);
        kGroup.add(flyer);
      }
    }

    const roof = new THREE.Mesh(new THREE.ConeGeometry(6.8, 5.4, 4), spireMat);
    roof.rotation.y = Math.PI * 0.25;
    roof.scale.set(1.06, 1.0, 0.72);
    roof.position.set(0, 20.8, -0.4);
    kGroup.add(roof);

    const castleWallCrest = createCarvedTogEmblem3D({
      style: 'plaque',
      scale: 1.85,
      withBackingPlaque: true,
      withWordmarkBar: false,
      maxAniso: 4,
    });
    castleWallCrest.position.set(0, 14.4, 1.98);
    kGroup.add(castleWallCrest);

    for (let wx = -4.2; wx <= 4.2; wx += 1.4) {
      const winLow = new THREE.Mesh(new THREE.PlaneGeometry(0.58, 2.25), windowGlowMat);
      winLow.position.set(wx, 8.8, 2.64);
      kGroup.add(winLow);

      if (Math.abs(wx) <= 2.9) {
        const winHigh = new THREE.Mesh(new THREE.PlaneGeometry(0.46, 2.45), windowGlowMat);
        winHigh.position.set(wx, 15.2, 1.94);
        kGroup.add(winHigh);
      }
    }

    const towers = [
      [-6.8, 3.2, 12.6, 1.65, 5.8],
      [6.8, 3.2, 12.6, 1.65, 5.8],
      [-5.6, -3.0, 17.4, 1.85, 7.6],
      [5.6, -3.0, 17.4, 1.85, 7.6],
      [0, -2.2, 22.8, 2.25, 9.8],
    ];
    for (const [tx, tz, th, tr, sh] of towers) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(tr * 0.84, tr, th, 10), stone);
      tower.position.set(tx, 4.4 + th / 2, tz);
      kGroup.add(tower);

      const collar = new THREE.Mesh(new THREE.CylinderGeometry(tr * 1.12, tr * 0.96, 0.85, 10), spireMat);
      collar.position.set(tx, 4.4 + th, tz);
      kGroup.add(collar);

      const spire = new THREE.Mesh(new THREE.ConeGeometry(tr * 1.12, sh, 10), spireMat);
      spire.position.set(tx, 4.4 + th + sh * 0.5, tz);
      kGroup.add(spire);
    }

    const obsGroup = new THREE.Group();
    obsGroup.position.set(0, 29.2, -2.2);
    const outerArmRing = new THREE.Mesh(new THREE.TorusGeometry(3.5, 0.14, 10, 48), spireMat);
    outerArmRing.rotation.x = Math.PI * 0.38;
    obsGroup.add(outerArmRing);

    const innerArmRing = new THREE.Mesh(new THREE.TorusGeometry(2.65, 0.11, 10, 40), stone);
    innerArmRing.rotation.y = Math.PI * 0.25;
    innerArmRing.rotation.x = -Math.PI * 0.28;
    obsGroup.add(innerArmRing);

    for (let bi = 0; bi < 4; bi++) {
      const ang = (bi / 4) * Math.PI * 2;
      const orb = new THREE.Mesh(new THREE.OctahedronGeometry(0.26, 0), windowGlowMat);
      orb.position.set(Math.cos(ang) * 3.5, Math.sin(ang) * 0.9, Math.sin(ang) * 3.1);
      obsGroup.add(orb);
    }
    kGroup.add(obsGroup);
    observatoryRings.push(obsGroup);

    parent.add(kGroup);
  };

  // =========================================================================
  // KINGDOM 1 (WHITE): HIGH MOUNTAIN HILLTOP CITADEL (5,000 miles across misty valley)
  // =========================================================================
  const mountainCitadelOrigin = new THREE.Vector3(-16.5, 11.5, -50);
  const mountainCitadelGroup = new THREE.Group();
  mountainCitadelGroup.position.copy(mountainCitadelOrigin);

  // Towering multi-tiered alpine mountain massif descending 16.5m to valley floor
  const summitCrag = new THREE.Mesh(new THREE.CylinderGeometry(12.2, 22.5, 15.8, 9), rockMat);
  summitCrag.position.y = -3.8;
  mountainCitadelGroup.add(summitCrag);

  const lowerMassif = new THREE.Mesh(new THREE.ConeGeometry(34.0, 22.0, 8), distantMountainMat);
  lowerMassif.position.set(-2.5, -9.5, -3.0);
  mountainCitadelGroup.add(lowerMassif);

  const flankPeakL = new THREE.Mesh(new THREE.ConeGeometry(16.0, 19.0, 6), distantMountainMat);
  flankPeakL.position.set(-16.0, -5.0, 4.0);
  mountainCitadelGroup.add(flankPeakL);

  const flankPeakR = new THREE.Mesh(new THREE.ConeGeometry(13.5, 16.5, 6), rockMat);
  flankPeakR.position.set(14.0, -6.5, 3.0);
  mountainCitadelGroup.add(flankPeakR);

  // Switchback cliffside causeway & beacon torches climbing the mountain face
  for (let s = 0; s < 5; s++) {
    const stepLedge = new THREE.Mesh(new THREE.BoxGeometry(5.6, 0.9, 2.4), whiteStoneMat);
    const sx = (s % 2 === 0 ? -1 : 1) * (4.2 - s * 0.7);
    const sy = -7.2 + s * 2.55;
    const sz = 13.5 - s * 2.05;
    stepLedge.position.set(sx, sy, sz);
    stepLedge.rotation.y = s % 2 === 0 ? 0.32 : -0.32;
    mountainCitadelGroup.add(stepLedge);

    torchSystem.addDaisBrazier(
      new THREE.Vector3(
        mountainCitadelOrigin.x + sx,
        mountainCitadelOrigin.y + sy + 0.55,
        mountainCitadelOrigin.z + sz + 0.85
      ),
      { scale: 1.05, lightIntensity: 9, lightDistance: 20 }
    );
  }

  buildCitadelKeep(mountainCitadelGroup, whiteStoneMat, roofGoldMat, 1.0);
  torchSystem.addDaisBrazier(
    new THREE.Vector3(mountainCitadelOrigin.x + 4.4, mountainCitadelOrigin.y + 4.6, mountainCitadelOrigin.z + 4.4),
    { scale: 1.4, lightIntensity: 16, lightDistance: 32 }
  );
  root.add(mountainCitadelGroup);

  // =========================================================================
  // KINGDOM 2 (BLACK): MID-RIVER ISLAND FORTRESS CASTLE (surrounded by flowing water)
  // =========================================================================
  const riverFortOrigin = new THREE.Vector3(14.2, -3.75, -6.5);
  const riverFortGroup = new THREE.Group();
  riverFortGroup.position.copy(riverFortOrigin);

  // Jagged rocky river island shoal rising out of the mid-stream waters
  const shoalIsland = new THREE.Mesh(new THREE.CylinderGeometry(11.4, 15.2, 5.4, 10), bankEarthMat);
  shoalIsland.position.y = 0.2;
  riverFortGroup.add(shoalIsland);

  // Whitewater foaming surf collar around the river island shoreline
  const surfMat = new THREE.MeshBasicMaterial({
    color: 0xa4cadb,
    transparent: true,
    opacity: 0.34,
    side: THREE.DoubleSide,
  });
  const shoalFoam = new THREE.Mesh(new THREE.RingGeometry(11.8, 13.6, 36), surfMat);
  shoalFoam.rotation.x = -Math.PI * 0.5;
  shoalFoam.position.y = -0.42;
  riverFortGroup.add(shoalFoam);

  // Octagonal stone river sea-wall curtain & 8 corner river bastions rising from water
  const seaWallRing = new THREE.Mesh(new THREE.CylinderGeometry(10.4, 11.1, 3.8, 8), riverWallMat);
  seaWallRing.position.y = 2.6;
  riverFortGroup.add(seaWallRing);

  for (let i = 0; i < 8; i++) {
    const ang = (i / 8) * Math.PI * 2 + Math.PI / 8;
    const bx = Math.cos(ang) * 10.6;
    const bz = Math.sin(ang) * 10.6;
    const cornerBastion = new THREE.Mesh(new THREE.CylinderGeometry(1.15, 1.35, 5.8, 8), riverWallMat);
    cornerBastion.position.set(bx, 3.1, bz);
    riverFortGroup.add(cornerBastion);

    const bastionCap = new THREE.Mesh(new THREE.ConeGeometry(1.32, 2.2, 8), roofIronMat);
    bastionCap.position.set(bx, 7.1, bz);
    riverFortGroup.add(bastionCap);
  }

  // Moored wooden river supply skiff & dock lantern on foreground river quay
  const quayDeck = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.55, 2.4), riverWallMat);
  quayDeck.position.set(-2.5, 0.55, 11.6);
  riverFortGroup.add(quayDeck);

  const boatWoodMat = new THREE.MeshStandardMaterial({ color: 0x5c3c22, roughness: 0.78 });
  const skiffHull = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.48, 0.88), boatWoodMat);
  skiffHull.position.set(-2.4, -0.25, 13.6);
  skiffHull.rotation.y = 0.22;
  riverFortGroup.add(skiffHull);

  // Inner Citadel Keep rising above the island sea-walls (scaled cleanly for island silhouette)
  const islandKeepWrap = new THREE.Group();
  islandKeepWrap.position.y = 0.45;
  buildCitadelKeep(islandKeepWrap, blackStoneMat, roofIronMat, 0.78);
  riverFortGroup.add(islandKeepWrap);

  torchSystem.addDaisBrazier(
    new THREE.Vector3(riverFortOrigin.x - 4.2, riverFortOrigin.y + 4.8, riverFortOrigin.z + 5.2),
    { scale: 1.25, lightIntensity: 14, lightDistance: 28 }
  );
  torchSystem.addDaisBrazier(
    new THREE.Vector3(riverFortOrigin.x + 4.2, riverFortOrigin.y + 4.8, riverFortOrigin.z + 5.2),
    { scale: 1.25, lightIntensity: 14, lightDistance: 28 }
  );
  root.add(riverFortGroup);

  // =========================================================================
  // ARCHED FORTIFIED RIVER BRIDGE spanning from West Riverbank into the Island Fortress
  // =========================================================================
  const bridgeGroup = new THREE.Group();
  const bridgeY = -1.15;
  const bridgeZ = -6.5;

  // Spans x = -5.5 (west riverbank) to x = 4.5 (island fortress west gatehouse)
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.56, 2.35), riverWallMat);
  bridgeDeck.position.set(-0.5, bridgeY, bridgeZ);
  bridgeGroup.add(bridgeDeck);

  const bridgeTrim = new THREE.Mesh(new THREE.BoxGeometry(11.6, 0.14, 2.52), roofGoldMat);
  bridgeTrim.position.set(-0.5, bridgeY + 0.32, bridgeZ);
  bridgeGroup.add(bridgeTrim);

  const riverPierXs = [-4.6, -1.8, 1.0, 3.8];
  for (let i = 0; i < riverPierXs.length; i++) {
    const px = riverPierXs[i];
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.95, 4.4, 2.25), riverWallMat);
    pier.position.set(px, bridgeY - 2.1, bridgeZ);
    bridgeGroup.add(pier);

    // Pointed stone cutwater breaking the river current
    const cutwater = new THREE.Mesh(new THREE.ConeGeometry(1.15, 2.8, 4), bankEarthMat);
    cutwater.rotation.y = Math.PI * 0.25;
    cutwater.position.set(px, bridgeY - 2.6, bridgeZ + 1.2);
    bridgeGroup.add(cutwater);

    for (const sz of [-1.18, 1.18]) {
      const post = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.95, 0.28), roofGoldMat);
      post.position.set(px, bridgeY + 0.72, bridgeZ + sz);
      bridgeGroup.add(post);

      const lantern = new THREE.Mesh(new THREE.OctahedronGeometry(0.15, 0), windowGlowMat);
      lantern.position.set(px, bridgeY + 1.38, bridgeZ + sz);
      bridgeGroup.add(lantern);
    }

    if (i < riverPierXs.length - 1) {
      const midX = (px + riverPierXs[i + 1]) * 0.5;
      const archRing = new THREE.Mesh(new THREE.TorusGeometry(1.18, 0.24, 8, 16, Math.PI), roofGoldMat);
      archRing.position.set(midX, bridgeY - 1.35, bridgeZ);
      bridgeGroup.add(archRing);
    }
  }

  for (const sz of [-1.06, 1.06]) {
    const rail = new THREE.Mesh(new THREE.BoxGeometry(11.4, 0.42, 0.22), riverWallMat);
    rail.position.set(-0.5, bridgeY + 0.48, bridgeZ + sz);
    bridgeGroup.add(rail);
  }
  root.add(bridgeGroup);

  // =========================================================================
  // GARRISONED BATTALION SOLDIERS on the River Bridge, Island Ramparts & South Bank
  // =========================================================================
  const vistaSoldiers: BattalionSoldierRig[] = [];

  // River Fortress Garrison lining the fortified stone river bridge
  const bridgeGuards: Array<{ x: number; z: number; ry: number; role: 'halberdier' | 'shield_warden' | 'standard_bearer' | 'officer' }> = [
    { x: -3.2, z: bridgeZ - 0.55, ry: -Math.PI * 0.5, role: 'shield_warden' },
    { x: -3.2, z: bridgeZ + 0.55, ry: -Math.PI * 0.5, role: 'halberdier' },
    { x: -0.4, z: bridgeZ - 0.55, ry: -Math.PI * 0.5, role: 'standard_bearer' },
    { x: 2.4, z: bridgeZ + 0.55, ry: -Math.PI * 0.5, role: 'officer' },
  ];
  for (let i = 0; i < bridgeGuards.length; i++) {
    const g = bridgeGuards[i];
    const s = createBattalionSoldier({
      faction: 'river_iron',
      role: g.role,
      scale: 0.72,
      seed: i * 1.1,
    });
    s.root.position.set(g.x, bridgeY + 0.28, g.z);
    s.root.rotation.y = g.ry;
    root.add(s.root);
    vistaSoldiers.push(s);
  }

  // Forward Battalion Pickets on South Riverbank + Mountain Outpost Escort
  for (const bx of [-6.8, -5.2, -3.6]) {
    const mountainGuard = createBattalionSoldier({
      faction: 'mountain_gold',
      role: bx === -5.2 ? 'standard_bearer' : 'halberdier',
      scale: 0.76,
      seed: bx,
    });
    mountainGuard.root.position.set(bx, -3.55, 8.6);
    mountainGuard.root.rotation.y = Math.PI * 0.12;
    root.add(mountainGuard.root);
    vistaSoldiers.push(mountainGuard);
  }

  // South Riverbank War Standards & Signal Braziers flanking the river crossing
  const vistaBanners: TogBannerRig[] = [];
  for (const side of [-1, 1]) {
    for (const fz of [8.2, 11.4]) {
      torchSystem.addDaisBrazier(new THREE.Vector3(side * 4.8, -3.5, fz), {
        scale: 1.25,
        lightIntensity: 10,
        lightDistance: 22,
      });
      const warStd = createTogRoyalBanner({
        variant: 'battlefield',
        width: 1.05,
        height: 1.95,
        windAmplitude: 0.08,
        phase: fz * 0.4 + (side > 0 ? 1.3 : 0.2),
        withStandPole: true,
        doubleSidedEmblem: true,
        maxAniso: 4,
      });
      warStd.root.position.set(side * 2.9, -0.95, fz);
      warStd.root.rotation.y = side < 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
      root.add(warStd.root);
      vistaBanners.push(warStd);
    }
  }

  // Monumental animated double castle entrance doors mounted on the Distant Mountain Citadel facade
  // Transition 01 sweeps over the Mid-River Fortress across the misty valley directly into these gates!
  const whiteGatePos = new THREE.Vector3(
    mountainCitadelOrigin.x,
    mountainCitadelOrigin.y + 5.85,
    mountainCitadelOrigin.z + 2.65
  );
  const gateGroup = new THREE.Group();
  gateGroup.position.copy(whiteGatePos);

  const archFrame = new THREE.Mesh(new THREE.BoxGeometry(2.85, 3.25, 0.55), roofGoldMat);
  gateGroup.add(archFrame);

  const interiorGlow = new THREE.Mesh(
    new THREE.PlaneGeometry(2.25, 2.75),
    new THREE.MeshBasicMaterial({ color: 0xffd278, side: THREE.DoubleSide })
  );
  interiorGlow.position.set(0, -0.05, 0.14);
  gateGroup.add(interiorGlow);

  const gateWoodMat = new THREE.MeshStandardMaterial({
    color: 0xd1a33a,
    roughness: 0.28,
    metalness: 0.85,
  });

  const gateL = new THREE.Group();
  gateL.position.set(-1.12, -0.05, 0.28);
  const leafL = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.75, 0.14), gateWoodMat);
  leafL.position.x = 0.56;
  gateL.add(leafL);
  gateGroup.add(gateL);

  const gateR = new THREE.Group();
  gateR.position.set(1.12, -0.05, 0.28);
  const leafR = new THREE.Mesh(new THREE.BoxGeometry(1.12, 2.75, 0.14), gateWoodMat);
  leafR.position.x = -0.56;
  gateR.add(leafR);
  gateGroup.add(gateR);

  const gateLight = new THREE.PointLight(0xffaa44, 0, 14, 1.4);
  gateLight.position.set(0, 0, 0.9);
  gateGroup.add(gateLight);
  root.add(gateGroup);

  const setWhiteGateOpen = (openAmt: number) => {
    const t = Math.max(0, Math.min(1, openAmt));
    const swing = t * 1.45;
    gateL.rotation.y = swing; // swing inward
    gateR.rotation.y = -swing;
    gateLight.intensity = t * 14.0;
  };
  setWhiteGateOpen(0);

  torchSystem.finalizeParticles(12, 4);

  // Drifting misty valley & river canyon cloud bands amplifying the 5,000-mile altitude separation
  const mistCanvas = document.createElement('canvas');
  mistCanvas.width = 256;
  mistCanvas.height = 128;
  const mctx = mistCanvas.getContext('2d')!;
  const mg = mctx.createRadialGradient(128, 64, 8, 128, 64, 124);
  mg.addColorStop(0, 'rgba(185, 192, 210, 0.22)');
  mg.addColorStop(1, 'rgba(20, 24, 34, 0)');
  mctx.fillStyle = mg;
  mctx.fillRect(0, 0, 256, 128);
  const mistTex = new THREE.CanvasTexture(mistCanvas);

  const mistMat = new THREE.MeshBasicMaterial({
    map: mistTex,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  const mistPlanes: THREE.Mesh[] = [];
  for (let i = 0; i < 8; i++) {
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(42, 12), mistMat);
    plane.position.set(-28 + i * 9.5, 1.4 + (i % 3) * 2.1, -18 - (i % 3) * 10);
    root.add(plane);
    mistPlanes.push(plane);
  }

  // Cool silver moonlight + warm twilight rim
  const moonLight = new THREE.DirectionalLight(0xaec4e8, 1.35);
  moonLight.position.set(-12, 32, 18);
  root.add(moonLight);

  const twilightHemi = new THREE.HemisphereLight(0x526282, 0x1d1612, 0.65);
  root.add(twilightHemi);

  const applyLightingPreset = (preset: StoryLightingPreset) => {
    const cfg = STORY_LIGHTING_PRESETS[preset] ?? STORY_LIGHTING_PRESETS.cathedral_gold;
    moonLight.color.setHex(cfg.vistaMoonColor);
    moonLight.intensity = cfg.vistaMoonIntensity;
    twilightHemi.color.setHex(cfg.vistaHemiSky);
    twilightHemi.groundColor.setHex(cfg.vistaHemiGround);
    twilightHemi.intensity = cfg.vistaHemiIntensity;
    mistMat.color.setHex(cfg.vistaMistTint);
  };
  applyLightingPreset('cathedral_gold');

  let elapsed = 0;
  return {
    root,
    torchSystem,
    mistPlanes,
    whiteGatePos,
    setWhiteGateOpen,
    applyLightingPreset,
    update(dt: number) {
      elapsed += dt;
      torchSystem.update(dt);
      river.update(elapsed);
      for (let i = 0; i < vistaBanners.length; i++) {
        vistaBanners[i].update(elapsed);
      }
      for (let i = 0; i < vistaSoldiers.length; i++) {
        updateBattalionSoldier(vistaSoldiers[i], elapsed, { alert: true });
      }
      for (let i = 0; i < observatoryRings.length; i++) {
        observatoryRings[i].rotation.y = elapsed * (i % 2 === 0 ? 0.22 : -0.22);
      }
      mistPlanes.forEach((p, idx) => {
        p.position.x += Math.sin(elapsed * 0.25 + idx) * dt * 0.35;
      });
    },
  };
}
