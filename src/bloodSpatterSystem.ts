import * as THREE from 'three';

export type PieceSpatterType = 'pawn' | 'knight' | 'bishop' | 'rook' | 'queen' | 'king';

interface FluidDroplet {
  mesh: THREE.Mesh;
  vel: THREE.Vector3;
  radius: number;
  life: number;
  splatted: boolean;
  gravity: number;
  pieceType: PieceSpatterType;
  decalBoost: number;
}

interface FluidDecal {
  mesh: THREE.Mesh;
  targetScaleX: number;
  targetScaleZ: number;
  curScaleX: number;
  curScaleZ: number;
  spreadSpeed: number;
}

interface PieceSpatterProfile {
  contactCount: number;
  shatterCount: number;
  checkmateCount: number;
  radiusMin: number;
  radiusRange: number;
  horizSpeedScale: number;
  upSpeedScale: number;
  gravity: number;
  spreadMode: 'tight' | 'whip' | 'diagonal' | 'crater' | 'fountain' | 'deluge';
  primaryDecalScale: number;
  primaryStretchZ: number;
  satelliteCount: number;
  satelliteDist: number;
  satelliteScale: number;
  dropletColor: number;
  dropletEmissive: number;
  decalTint: number;
  decalBoost: number;
  spreadSpeed: number;
}

const PIECE_SPATTER_PROFILES: Record<PieceSpatterType, PieceSpatterProfile> = {
  pawn: {
    // Value 1: Modest cast-off droplets & compact tight blot
    contactCount: 10,
    shatterCount: 22,
    checkmateCount: 28,
    radiusMin: 0.008,
    radiusRange: 0.011,
    horizSpeedScale: 0.85,
    upSpeedScale: 0.82,
    gravity: 9.8,
    spreadMode: 'tight',
    primaryDecalScale: 0.23,
    primaryStretchZ: 1.05,
    satelliteCount: 1,
    satelliteDist: 0.16,
    satelliteScale: 0.13,
    dropletColor: 0x84060c,
    dropletEmissive: 0x260103,
    decalTint: 0xffffff,
    decalBoost: 4.5,
    spreadSpeed: 5.5
  },
  knight: {
    // Value 3: Curved arterial whip-slash & sweeping flanking arc
    contactCount: 15,
    shatterCount: 34,
    checkmateCount: 40,
    radiusMin: 0.010,
    radiusRange: 0.017,
    horizSpeedScale: 1.32,
    upSpeedScale: 1.05,
    gravity: 9.4,
    spreadMode: 'whip',
    primaryDecalScale: 0.31,
    primaryStretchZ: 1.35,
    satelliteCount: 2,
    satelliteDist: 0.24,
    satelliteScale: 0.19,
    dropletColor: 0x8f050d,
    dropletEmissive: 0x2d0104,
    decalTint: 0xfff4f4,
    decalBoost: 5.4,
    spreadSpeed: 5.0
  },
  bishop: {
    // Value 3: Twin diagonal cross-spray & long slender crimson ribbons
    contactCount: 16,
    shatterCount: 38,
    checkmateCount: 44,
    radiusMin: 0.009,
    radiusRange: 0.018,
    horizSpeedScale: 1.28,
    upSpeedScale: 1.18,
    gravity: 9.2,
    spreadMode: 'diagonal',
    primaryDecalScale: 0.34,
    primaryStretchZ: 1.1,
    satelliteCount: 2,
    satelliteDist: 0.26,
    satelliteScale: 0.21,
    dropletColor: 0x76040b,
    dropletEmissive: 0x280105,
    decalTint: 0xf7eaea,
    decalBoost: 5.6,
    spreadSpeed: 4.8
  },
  rook: {
    // Value 5: Heavy siege impact crater & fat slow-clotting viscous globs
    contactCount: 22,
    shatterCount: 50,
    checkmateCount: 58,
    radiusMin: 0.015,
    radiusRange: 0.026,
    horizSpeedScale: 1.08,
    upSpeedScale: 0.96,
    gravity: 11.2,
    spreadMode: 'crater',
    primaryDecalScale: 0.43,
    primaryStretchZ: 1.0,
    satelliteCount: 3,
    satelliteDist: 0.26,
    satelliteScale: 0.26,
    dropletColor: 0x620307,
    dropletEmissive: 0x1e0102,
    decalTint: 0xe8d8d8,
    decalBoost: 7.2,
    spreadSpeed: 3.6
  },
  queen: {
    // Value 9: High-pressure royal sunburst fountain & sweeping crown spray
    contactCount: 28,
    shatterCount: 68,
    checkmateCount: 74,
    radiusMin: 0.012,
    radiusRange: 0.025,
    horizSpeedScale: 1.48,
    upSpeedScale: 1.48,
    gravity: 8.8,
    spreadMode: 'fountain',
    primaryDecalScale: 0.50,
    primaryStretchZ: 1.05,
    satelliteCount: 3,
    satelliteDist: 0.32,
    satelliteScale: 0.28,
    dropletColor: 0x99050e,
    dropletEmissive: 0x380205,
    decalTint: 0xffffff,
    decalBoost: 6.8,
    spreadSpeed: 4.4
  },
  king: {
    // Royal Checkmate: Sovereign cataclysmic deluge & concentric double-crown flood
    contactCount: 34,
    shatterCount: 82,
    checkmateCount: 88,
    radiusMin: 0.014,
    radiusRange: 0.028,
    horizSpeedScale: 1.38,
    upSpeedScale: 1.56,
    gravity: 8.4,
    spreadMode: 'deluge',
    primaryDecalScale: 0.62,
    primaryStretchZ: 1.0,
    satelliteCount: 4,
    satelliteDist: 0.35,
    satelliteScale: 0.32,
    dropletColor: 0x5c0208,
    dropletEmissive: 0x2b0104,
    decalTint: 0xf4e4e6,
    decalBoost: 7.6,
    spreadSpeed: 3.1
  }
};

function makeSeededRand(seedInit: number) {
  let seed = seedInit;
  return () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
}

function drawTendril(
  ctx: CanvasRenderingContext2D,
  cx: number,
  cy: number,
  ang: number,
  len: number,
  baseW: number,
  tipR: number,
  fillStyle: string,
  curveBias = 0,
  addSatellite = true,
  rand: () => number
) {
  ctx.save();
  ctx.translate(cx, cy);
  ctx.rotate(ang);
  ctx.fillStyle = fillStyle;
  ctx.beginPath();
  ctx.moveTo(10, -baseW * 0.5);
  ctx.quadraticCurveTo(len * 0.55, -baseW * 0.2 + curveBias, len, -tipR * 0.45 + curveBias * 0.5);
  ctx.arc(len, curveBias * 0.5, tipR, -Math.PI / 2, Math.PI / 2);
  ctx.quadraticCurveTo(len * 0.55, baseW * 0.2 + curveBias, 10, baseW * 0.5);
  ctx.closePath();
  ctx.fill();

  if (addSatellite && rand() > 0.28) {
    const satDist = len + 7 + rand() * 18;
    const satR = 2.0 + rand() * 5.2;
    ctx.beginPath();
    ctx.ellipse(satDist, curveBias * 0.65 + (rand() - 0.5) * 5, satR * 1.5, satR, 0, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.restore();
}

function createPieceSplatterTexture(pieceType: PieceSpatterType, variant = 0): THREE.CanvasTexture {
  const size = 256;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const typeHash =
    pieceType === 'pawn' ? 1 :
    pieceType === 'knight' ? 2 :
    pieceType === 'bishop' ? 3 :
    pieceType === 'rook' ? 4 :
    pieceType === 'queen' ? 5 : 6;
  const rand = makeSeededRand(4111 + typeHash * 9173 + variant * 2971);
  const cx = size * 0.5;
  const cy = size * 0.5;

  if (pieceType === 'pawn') {
    // Compact modest blot with short spatter flicks
    const g = ctx.createRadialGradient(cx, cy, 2, cx, cy, 38);
    g.addColorStop(0.0, 'rgba(98, 5, 11, 0.96)');
    g.addColorStop(0.65, 'rgba(130, 8, 15, 0.92)');
    g.addColorStop(1.0, 'rgba(70, 3, 7, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 38, 0, Math.PI * 2);
    ctx.fill();

    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2 + (rand() - 0.5) * 0.5;
      drawTendril(
        ctx, cx, cy, a,
        30 + rand() * 34, 3.0 + rand() * 4.2, 1.8 + rand() * 3.0,
        `rgba(${104 + Math.floor(rand() * 32)}, 6, 12, 0.93)`,
        0, true, rand
      );
    }
  } else if (pieceType === 'knight') {
    // Sweeping crescent whip-arc slash with curved cast-off beads
    ctx.save();
    ctx.translate(cx, cy);
    ctx.rotate(variant * 0.65);
    const arcGrad = ctx.createRadialGradient(0, 0, 6, 0, 0, 64);
    arcGrad.addColorStop(0.0, 'rgba(116, 6, 13, 0.97)');
    arcGrad.addColorStop(0.7, 'rgba(146, 9, 17, 0.94)');
    arcGrad.addColorStop(1.0, 'rgba(76, 3, 7, 0.0)');
    ctx.fillStyle = arcGrad;
    ctx.beginPath();
    ctx.ellipse(0, 0, 56, 30, -0.25, 0, Math.PI * 2);
    ctx.fill();

    // Sweeping sickle cast-off arc
    for (let i = 0; i < 16; i++) {
      const t = (i / 15) - 0.5;
      const ang = t * 2.1 + (rand() - 0.5) * 0.14;
      const len = 46 + (1 - Math.abs(t) * 1.2) * 58 + rand() * 18;
      drawTendril(
        ctx, 0, 0, ang, len, 3.8 + rand() * 5.2, 2.0 + rand() * 4.0,
        `rgba(${114 + Math.floor(rand() * 36)}, 7, 14, 0.95)`,
        t * 22, true, rand
      );
    }
    // Flanking mist arc beads
    for (let i = 0; i < 18; i++) {
      const a = -1.2 + rand() * 2.4;
      const d = 62 + rand() * 54;
      const r = 2.0 + rand() * 4.5;
      ctx.fillStyle = 'rgba(132, 8, 15, 0.92)';
      ctx.beginPath();
      ctx.ellipse(Math.cos(a) * d, Math.sin(a) * d, r * 1.7, r * 0.85, a, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  } else if (pieceType === 'bishop') {
    // Cruciform / Twin-Diagonal Cross-Spray with sharp slender crimson ribbons
    const g = ctx.createRadialGradient(cx, cy, 4, cx, cy, 48);
    g.addColorStop(0.0, 'rgba(84, 4, 10, 0.98)');
    g.addColorStop(0.65, 'rgba(118, 6, 15, 0.94)');
    g.addColorStop(1.0, 'rgba(60, 2, 7, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 48, 0, Math.PI * 2);
    ctx.fill();

    // Four strong diagonal ribbon axes (45°, 135°, 225°, 315°)
    const diagAxes = [Math.PI * 0.25, Math.PI * 0.75, Math.PI * 1.25, Math.PI * 1.75];
    for (const axis of diagAxes) {
      for (let j = 0; j < 4; j++) {
        const spread = (j - 1.5) * 0.11 + (rand() - 0.5) * 0.07;
        drawTendril(
          ctx, cx, cy, axis + spread,
          62 + rand() * 52, 3.2 + rand() * 5.0, 1.8 + rand() * 3.8,
          `rgba(${94 + Math.floor(rand() * 34)}, 5, 13, 0.95)`,
          0, true, rand
        );
      }
    }
  } else if (pieceType === 'rook') {
    // Heavy Siege Impact Crater: thick blunt viscous lobes & dense clotted pools
    const g = ctx.createRadialGradient(cx, cy, 8, cx, cy, 68);
    g.addColorStop(0.0, 'rgba(66, 3, 7, 0.99)');
    g.addColorStop(0.62, 'rgba(96, 4, 9, 0.97)');
    g.addColorStop(0.90, 'rgba(58, 2, 5, 0.92)');
    g.addColorStop(1.0, 'rgba(42, 1, 4, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 68, 0, Math.PI * 2);
    ctx.fill();

    // Thick heavy blunt outer lobes
    for (let i = 0; i < 16; i++) {
      const a = (i / 16) * Math.PI * 2 + (rand() - 0.5) * 0.28;
      const dist = 34 + rand() * 28;
      const r = 16 + rand() * 22;
      ctx.fillStyle = `rgba(${72 + Math.floor(rand() * 28)}, 3, 8, 0.97)`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }
    // Chunky thick clot droplets around the impact perimeter
    for (let i = 0; i < 14; i++) {
      const a = rand() * Math.PI * 2;
      const dist = 76 + rand() * 38;
      const r = 5.5 + rand() * 9.5;
      ctx.fillStyle = `rgba(${76 + Math.floor(rand() * 28)}, 4, 8, 0.96)`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }
  } else if (pieceType === 'queen') {
    // Imperial 12-Ray Arterial Sunburst & Crown Pearl Halo
    const g = ctx.createRadialGradient(cx, cy, 6, cx, cy, 62);
    g.addColorStop(0.0, 'rgba(104, 4, 11, 0.99)');
    g.addColorStop(0.55, 'rgba(150, 8, 17, 0.96)');
    g.addColorStop(0.88, 'rgba(86, 3, 9, 0.90)');
    g.addColorStop(1.0, 'rgba(58, 2, 6, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 62, 0, Math.PI * 2);
    ctx.fill();

    // 12 major crown rays + 12 finer interstitial spikes
    for (let i = 0; i < 24; i++) {
      const major = i % 2 === 0;
      const a = (i / 24) * Math.PI * 2 + (rand() - 0.5) * 0.12;
      const len = major ? 74 + rand() * 44 : 46 + rand() * 36;
      drawTendril(
        ctx, cx, cy, a, len,
        major ? 5.5 + rand() * 5.0 : 2.8 + rand() * 3.0,
        major ? 3.2 + rand() * 4.5 : 1.6 + rand() * 2.4,
        `rgba(${118 + Math.floor(rand() * 42)}, 6, 14, 0.96)`,
        (rand() - 0.5) * 8, true, rand
      );
    }
  } else {
    // King: Sovereign Cataclysmic Regicide Deluge & Double Concentric Splash Crown
    const g = ctx.createRadialGradient(cx, cy, 10, cx, cy, 78);
    g.addColorStop(0.0, 'rgba(60, 2, 7, 0.99)');
    g.addColorStop(0.50, 'rgba(108, 4, 12, 0.98)');
    g.addColorStop(0.84, 'rgba(72, 2, 8, 0.94)');
    g.addColorStop(1.0, 'rgba(42, 1, 5, 0.0)');
    ctx.fillStyle = g;
    ctx.beginPath();
    ctx.arc(cx, cy, 78, 0, Math.PI * 2);
    ctx.fill();

    // Inner organic pooled lobes
    for (let i = 0; i < 20; i++) {
      const a = (i / 20) * Math.PI * 2 + (rand() - 0.5) * 0.22;
      const dist = 36 + rand() * 34;
      const r = 14 + rand() * 20;
      ctx.fillStyle = `rgba(${78 + Math.floor(rand() * 34)}, 3, 9, 0.97)`;
      ctx.beginPath();
      ctx.arc(cx + Math.cos(a) * dist, cy + Math.sin(a) * dist, r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sweeping royal torrential tendrils + outer flung crown ring
    for (let i = 0; i < 28; i++) {
      const a = (i / 28) * Math.PI * 2 + (rand() - 0.5) * 0.14;
      const len = 66 + rand() * 52;
      drawTendril(
        ctx, cx, cy, a, len,
        4.5 + rand() * 6.5, 2.8 + rand() * 4.8,
        `rgba(${88 + Math.floor(rand() * 38)}, 4, 10, 0.96)`,
        (rand() - 0.5) * 10, true, rand
      );
    }
  }

  // Wet glossy specular sheen on the viscous pool center
  ctx.fillStyle = pieceType === 'queen' || pieceType === 'king'
    ? 'rgba(235, 84, 92, 0.28)'
    : 'rgba(215, 70, 75, 0.22)';
  ctx.beginPath();
  ctx.ellipse(cx - 10, cy - 11, pieceType === 'pawn' ? 12 : 20, pieceType === 'pawn' ? 6 : 10, -0.45, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export class ViscousRedFluidSystem {
  private scene: THREE.Scene;
  private boardSurfaceY: number;
  private dropletsGroup: THREE.Group;
  private decalsGroup: THREE.Group;
  private droplets: FluidDroplet[] = [];
  private decals: FluidDecal[] = [];
  private dropletGeo: THREE.SphereGeometry;
  private dropletMats: Record<PieceSpatterType, THREE.MeshPhysicalMaterial>;
  private decalGeo: THREE.PlaneGeometry;
  private splatterTextures: Record<PieceSpatterType, THREE.CanvasTexture[]>;
  private maxDecals = 64;
  private intensityScale = 1.0;
  private _upVec = new THREE.Vector3(0, 1, 0);
  private _dirVec = new THREE.Vector3();

  constructor(scene: THREE.Scene, boardSurfaceY: number) {
    this.scene = scene;
    this.boardSurfaceY = boardSurfaceY;

    this.dropletsGroup = new THREE.Group();
    this.dropletsGroup.name = 'ViscousRedFluidDroplets';
    this.scene.add(this.dropletsGroup);

    this.decalsGroup = new THREE.Group();
    this.decalsGroup.name = 'ViscousRedFluidDecals';
    this.scene.add(this.decalsGroup);

    this.dropletGeo = new THREE.SphereGeometry(1, 10, 10);

    const types: PieceSpatterType[] = ['pawn', 'knight', 'bishop', 'rook', 'queen', 'king'];
    this.dropletMats = {} as Record<PieceSpatterType, THREE.MeshPhysicalMaterial>;
    this.splatterTextures = {} as Record<PieceSpatterType, THREE.CanvasTexture[]>;

    for (const pt of types) {
      const prof = PIECE_SPATTER_PROFILES[pt];
      this.dropletMats[pt] = new THREE.MeshPhysicalMaterial({
        color: prof.dropletColor,
        emissive: prof.dropletEmissive,
        emissiveIntensity: pt === 'queen' || pt === 'king' ? 0.58 : 0.44,
        roughness: pt === 'rook' ? 0.14 : 0.09,
        metalness: 0.04,
        clearcoat: 1.0,
        clearcoatRoughness: 0.05
      });
      this.splatterTextures[pt] = [
        createPieceSplatterTexture(pt, 0),
        createPieceSplatterTexture(pt, 1)
      ];
    }

    this.decalGeo = new THREE.PlaneGeometry(1, 1);
    this.decalGeo.rotateX(-Math.PI / 2);
  }

  public setIntensityScale(scale: number) {
    this.intensityScale = Math.max(0.35, Math.min(1.8, scale));
  }

  private normalizePieceType(pieceType?: string): PieceSpatterType {
    if (
      pieceType === 'pawn' ||
      pieceType === 'knight' ||
      pieceType === 'bishop' ||
      pieceType === 'rook' ||
      pieceType === 'queen' ||
      pieceType === 'king'
    ) {
      return pieceType;
    }
    return 'pawn';
  }

  public spawnStrikeSpatter(
    origin: THREE.Vector3,
    strikeDirX = 0,
    strikeDirZ = 1,
    intensity: 'contact' | 'shatter' | 'checkmate' = 'shatter',
    pieceTypeInput?: string
  ) {
    const pieceType: PieceSpatterType =
      intensity === 'checkmate' ? 'king' : this.normalizePieceType(pieceTypeInput);
    const prof = PIECE_SPATTER_PROFILES[pieceType];

    const dirLen = Math.hypot(strikeDirX, strikeDirZ) || 1;
    const dx = strikeDirX / dirLen;
    const dz = strikeDirZ / dirLen;
    const perpX = -dz;
    const perpZ = dx;
    const strikeYaw = Math.atan2(dx, dz);

    const baseDroplets =
      intensity === 'contact'
        ? prof.contactCount
        : intensity === 'checkmate'
          ? prof.checkmateCount
          : prof.shatterCount;
    const dropletCount = Math.max(4, Math.round(baseDroplets * this.intensityScale));
    const phaseSpeedScale = intensity === 'contact' ? 0.78 : intensity === 'checkmate' ? 1.05 : 1.18;

    // Immediate signature surface puddles scaled & shaped by the vanquished piece's value
    if (intensity !== 'contact') {
      this.spawnSurfaceDecal(
        origin.x + dx * 0.05,
        origin.z + dz * 0.05,
        prof.primaryDecalScale,
        pieceType,
        strikeYaw,
        prof.primaryStretchZ
      );

      for (let s = 0; s < prof.satelliteCount; s++) {
        let sx = origin.x;
        let sz = origin.z;
        let rot = Math.random() * Math.PI * 2;
        if (prof.spreadMode === 'diagonal') {
          // Twin diagonal satellite ribbons
          const sign = s % 2 === 0 ? 1 : -1;
          const diagAng = strikeYaw + sign * (Math.PI * 0.25);
          sx += Math.sin(diagAng) * prof.satelliteDist;
          sz += Math.cos(diagAng) * prof.satelliteDist;
          rot = diagAng;
        } else if (prof.spreadMode === 'whip') {
          // Curved cast-off flanking whip pools
          const side = s % 2 === 0 ? 1 : -1;
          sx += dx * (prof.satelliteDist * 0.72) + perpX * side * (prof.satelliteDist * 0.65);
          sz += dz * (prof.satelliteDist * 0.72) + perpZ * side * (prof.satelliteDist * 0.65);
          rot = strikeYaw + side * 0.45;
        } else {
          // Radial crown / deluge / crater satellites
          const ang = strikeYaw + (s / Math.max(1, prof.satelliteCount)) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
          const dist = prof.satelliteDist * (0.72 + Math.random() * 0.45);
          sx += Math.sin(ang) * dist;
          sz += Math.cos(ang) * dist;
          rot = ang;
        }
        this.spawnSurfaceDecal(
          sx,
          sz,
          prof.satelliteScale * (0.82 + Math.random() * 0.36),
          pieceType,
          rot,
          prof.spreadMode === 'whip' ? 1.25 : 1.0
        );
      }
    }

    const mat = this.dropletMats[pieceType];

    for (let i = 0; i < dropletCount; i++) {
      const r = prof.radiusMin + Math.random() * prof.radiusRange * (intensity === 'contact' ? 0.72 : 1.0);
      const mesh = new THREE.Mesh(this.dropletGeo, mat);
      mesh.scale.set(r, r * 1.55, r);
      mesh.position.set(
        origin.x + (Math.random() - 0.5) * 0.14,
        this.boardSurfaceY + 0.15 + Math.random() * (pieceType === 'king' || pieceType === 'queen' ? 0.42 : 0.28),
        origin.z + (Math.random() - 0.5) * 0.14
      );

      // Compute piece-specific spray geometry
      let sprayX = dx;
      let sprayZ = dz;
      let upBoost = 1.0;

      if (prof.spreadMode === 'tight') {
        // Pawn: compact forward cast-off cone
        const ang = (Math.random() - 0.5) * 1.15;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        sprayX = dx * c - dz * s;
        sprayZ = dx * s + dz * c;
      } else if (prof.spreadMode === 'whip') {
        // Knight: sweeping lateral slash arc with curved tangential cast-off
        const sweep = (i / Math.max(1, dropletCount) - 0.5) * Math.PI * 1.35 + (Math.random() - 0.5) * 0.22;
        const c = Math.cos(sweep);
        const s = Math.sin(sweep);
        sprayX = dx * c - dz * s + perpX * 0.28;
        sprayZ = dx * s + dz * c + perpZ * 0.28;
      } else if (prof.spreadMode === 'diagonal') {
        // Bishop: twin diagonal arterial fans at ±45° & ±135°
        const branch = i % 4;
        const baseAng =
          branch === 0 ? Math.PI * 0.25 :
          branch === 1 ? -Math.PI * 0.25 :
          branch === 2 ? Math.PI * 0.75 : -Math.PI * 0.75;
        const ang = baseAng + (Math.random() - 0.5) * 0.26;
        const c = Math.cos(ang);
        const s = Math.sin(ang);
        sprayX = dx * c - dz * s;
        sprayZ = dx * s + dz * c;
      } else if (prof.spreadMode === 'crater') {
        // Rook: full 360° heavy siege crater burst with chunky downward slam
        const ang = (i / Math.max(1, dropletCount)) * Math.PI * 2 + (Math.random() - 0.5) * 0.35;
        sprayX = Math.cos(ang);
        sprayZ = Math.sin(ang);
      } else if (prof.spreadMode === 'fountain') {
        // Queen: high-pressure radial crown geyser + sweeping forward fan
        const ang = (i / Math.max(1, dropletCount)) * Math.PI * 2 + (Math.random() - 0.5) * 0.22;
        sprayX = Math.cos(ang) * 0.82 + dx * 0.35;
        sprayZ = Math.sin(ang) * 0.82 + dz * 0.35;
        upBoost = i % 3 === 0 ? 1.35 : 0.95;
      } else {
        // King: sovereign double-crown regicide geyser & wide sweeping deluge
        const ang = (i / Math.max(1, dropletCount)) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
        const innerCrown = i % 3 === 0;
        sprayX = Math.cos(ang) * (innerCrown ? 0.55 : 1.05);
        sprayZ = Math.sin(ang) * (innerCrown ? 0.55 : 1.05);
        upBoost = innerCrown ? 1.55 : 0.92;
      }

      const horizSpeed = (0.50 + Math.random() * 1.75) * prof.horizSpeedScale * phaseSpeedScale;
      const upSpeed = (0.82 + Math.random() * 1.95) * prof.upSpeedScale * phaseSpeedScale * upBoost;

      this.dropletsGroup.add(mesh);
      this.droplets.push({
        mesh,
        vel: new THREE.Vector3(sprayX * horizSpeed, upSpeed, sprayZ * horizSpeed),
        radius: r,
        life: 2.1 + Math.random() * 0.9,
        splatted: false,
        gravity: prof.gravity,
        pieceType,
        decalBoost: prof.decalBoost
      });
    }
  }

  private spawnSurfaceDecal(
    x: number,
    z: number,
    targetScale: number,
    pieceType: PieceSpatterType,
    rotationY?: number,
    stretchZ = 1.0
  ) {
    // Keep splatters cleanly on the chessboard / black marble altar slab
    if (Math.abs(x) > 2.05 || Math.abs(z) > 1.95) return;

    while (this.decals.length >= this.maxDecals) {
      const oldest = this.decals.shift();
      if (oldest) {
        this.decalsGroup.remove(oldest.mesh);
        (oldest.mesh.material as THREE.Material).dispose();
      }
    }

    const prof = PIECE_SPATTER_PROFILES[pieceType];
    const texList = this.splatterTextures[pieceType];
    const tex = texList[Math.floor(Math.random() * texList.length)];
    const mat = new THREE.MeshPhysicalMaterial({
      map: tex,
      color: prof.decalTint,
      roughness: pieceType === 'rook' ? 0.14 : 0.09,
      metalness: 0.04,
      clearcoat: 1.0,
      clearcoatRoughness: 0.05,
      transparent: true,
      opacity: 0.95,
      depthWrite: false,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2
    });

    const mesh = new THREE.Mesh(this.decalGeo, mat);
    const layerOffset = 0.006 + (this.decals.length % 16) * 0.00035;
    const isOnBoard = Math.abs(x) <= 1.42 && Math.abs(z) <= 1.42;
    const surfaceY = isOnBoard ? this.boardSurfaceY + layerOffset : 0.722 + layerOffset;
    mesh.position.set(x, surfaceY, z);
    mesh.rotation.y = rotationY !== undefined ? rotationY : Math.random() * Math.PI * 2;
    const targetScaleX = targetScale;
    const targetScaleZ = targetScale * stretchZ;
    const initialScaleX = targetScaleX * 0.24;
    const initialScaleZ = targetScaleZ * 0.24;
    mesh.scale.set(initialScaleX, 1, initialScaleZ);
    mesh.renderOrder = 4;

    this.decalsGroup.add(mesh);
    this.decals.push({
      mesh,
      targetScaleX,
      targetScaleZ,
      curScaleX: initialScaleX,
      curScaleZ: initialScaleZ,
      spreadSpeed: prof.spreadSpeed + Math.random() * 2.2
    });
  }

  public update(dt: number) {
    // Animate viscous puddles spreading quickly upon impact and settling thick
    for (let i = 0; i < this.decals.length; i++) {
      const dec = this.decals[i];
      if (dec.curScaleX < dec.targetScaleX || dec.curScaleZ < dec.targetScaleZ) {
        const k = Math.min(1, dt * dec.spreadSpeed);
        dec.curScaleX += (dec.targetScaleX - dec.curScaleX) * k;
        dec.curScaleZ += (dec.targetScaleZ - dec.curScaleZ) * k;
        if (dec.targetScaleX - dec.curScaleX < 0.002) dec.curScaleX = dec.targetScaleX;
        if (dec.targetScaleZ - dec.curScaleZ < 0.002) dec.curScaleZ = dec.targetScaleZ;
        dec.mesh.scale.set(dec.curScaleX, 1, dec.curScaleZ);
      }
    }

    // Step flying viscous fluid droplets with gravity, air drag & elongated velocity stretching
    for (let i = this.droplets.length - 1; i >= 0; i--) {
      const d = this.droplets[i];
      d.life -= dt;
      if (d.life <= 0) {
        this.dropletsGroup.remove(d.mesh);
        this.droplets.splice(i, 1);
        continue;
      }

      if (!d.splatted) {
        d.vel.y -= d.gravity * dt;
        d.vel.x *= Math.max(0.84, 1 - 0.65 * dt);
        d.vel.z *= Math.max(0.84, 1 - 0.65 * dt);
        d.mesh.position.addScaledVector(d.vel, dt);

        // Stretch droplet along velocity vector like thick flying liquid
        const speed = d.vel.length();
        if (speed > 0.08) {
          this._dirVec.copy(d.vel).divideScalar(speed);
          d.mesh.quaternion.setFromUnitVectors(this._upVec, this._dirVec);
          const stretch = Math.min(3.8, 1.0 + speed * 0.88);
          d.mesh.scale.set(d.radius * 0.85, d.radius * stretch, d.radius * 0.85);
        }

        const isOverBoard =
          Math.abs(d.mesh.position.x) <= 1.42 && Math.abs(d.mesh.position.z) <= 1.42;
        const floorY = isOverBoard ? this.boardSurfaceY + 0.008 : 0.728;

        if (d.mesh.position.y <= floorY) {
          d.splatted = true;
          d.mesh.position.y = floorY;
          d.mesh.quaternion.identity();
          d.mesh.scale.set(d.radius * 2.4, d.radius * 0.34, d.radius * 2.4);
          d.life = Math.min(d.life, 0.45);
          if (d.radius > 0.015) {
            this.spawnSurfaceDecal(
              d.mesh.position.x,
              d.mesh.position.z,
              0.09 + d.radius * d.decalBoost,
              d.pieceType
            );
          }
        }
      } else {
        const fade = Math.max(0.01, d.life / 0.45);
        d.mesh.scale.y = d.radius * 0.34 * fade;
      }
    }
  }

  public clearAll() {
    while (this.dropletsGroup.children.length > 0) {
      this.dropletsGroup.remove(this.dropletsGroup.children[0]);
    }
    this.droplets.length = 0;

    while (this.decalsGroup.children.length > 0) {
      const child = this.decalsGroup.children[0] as THREE.Mesh;
      this.decalsGroup.remove(child);
      if (child.material) {
        (child.material as THREE.Material).dispose();
      }
    }
    this.decals.length = 0;
  }

  public getActiveSpatterCentroid(outVec: THREE.Vector3): number {
    let sumX = 0;
    let sumY = 0;
    let sumZ = 0;
    let totalWeight = 0;
    let airborneCount = 0;

    for (let i = 0; i < this.droplets.length; i++) {
      const d = this.droplets[i];
      // Favor airborne arcing droplets heavily; resting splatted globs still anchor the landing zone
      const w = d.splatted ? 0.25 : 1.0 + d.radius * 28.0;
      if (!d.splatted) airborneCount++;
      sumX += d.mesh.position.x * w;
      sumY += d.mesh.position.y * w;
      sumZ += d.mesh.position.z * w;
      totalWeight += w;
    }

    if (totalWeight <= 0) {
      return 0;
    }
    outVec.set(sumX / totalWeight, sumY / totalWeight, sumZ / totalWeight);
    return airborneCount > 0 ? airborneCount : this.droplets.length;
  }

  public hasActiveMotion(): boolean {
    return this.droplets.length > 0;
  }
}
