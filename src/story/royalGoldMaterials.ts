import * as THREE from 'three';

/**
 * Phase 03 — Unified Luxury Royal Gold PBR Material & Torchlit IBL System
 *
 * Provides 5 coordinated metallic gold finishes (Chased Armor, Burnished Crown,
 * Radiant Insignia, Forged Weapon Bronze-Gold, Woven Bullion Drape) backed by
 * procedural Renaissance engraving normal maps, micro-brushed roughness maps,
 * and a dedicated torchlit Renaissance Palace PMREM reflection environment.
 */

export interface RoyalGoldMaterialSet {
  armor: THREE.MeshPhysicalMaterial;
  trim: THREE.MeshPhysicalMaterial;
  insignia: THREE.MeshPhysicalMaterial;
  weapon: THREE.MeshPhysicalMaterial;
  drape: THREE.MeshPhysicalMaterial;
}

export interface SharedGoldTextures {
  chasedNormal: THREE.CanvasTexture;
  chasedRoughness: THREE.CanvasTexture;
  brushedNormal: THREE.CanvasTexture;
  brocadeNormal: THREE.CanvasTexture;
  contactShadow: THREE.CanvasTexture;
}

// Unified 5-Finish Royal Gold Palette (Scenes 01–06 — identical across BOTH kingdoms)
export const GOLD_ARMOR_HEX = new THREE.Color(0xdfbe68);
export const GOLD_TRIM_HEX = new THREE.Color(0xf6dd8b);
export const GOLD_INSIGNIA_HEX = new THREE.Color(0xffe79b);
export const GOLD_WEAPON_HEX = new THREE.Color(0xc99f49);
export const GOLD_DRAPE_HEX = new THREE.Color(0xb88b37);

// Scene 07 Transformation Target Palettes — matched 1:1 to live gameplay pieces
const WHITE_ARMOR_TARGET = new THREE.Color(0xeae7e0);
const WHITE_TRIM_TARGET = new THREE.Color(0xdcc488);
const WHITE_INSIGNIA_TARGET = new THREE.Color(0xf3de9e);
const WHITE_WEAPON_TARGET = new THREE.Color(0xc5cbd4);
const WHITE_DRAPE_TARGET = new THREE.Color(0xdad6cd);

const BLACK_ARMOR_TARGET = new THREE.Color(0x1b1d23);
const BLACK_TRIM_TARGET = new THREE.Color(0xa6aebc);
const BLACK_INSIGNIA_TARGET = new THREE.Color(0xd6c08a);
const BLACK_WEAPON_TARGET = new THREE.Color(0x636b78);
const BLACK_DRAPE_TARGET = new THREE.Color(0x14161b);

const GOLD_SURGE_EMISSIVE = new THREE.Color(0xffc952);
const SUBTLE_EMBER_EMISSIVE = new THREE.Color(0x4d2c07);
const ZERO_EMISSIVE = new THREE.Color(0x000000);

let cachedTextures: SharedGoldTextures | null = null;
const uvGeneratedGeometries = new WeakSet<THREE.BufferGeometry>();

/**
 * Generates clean box/cylindrical UVs on sculpted GLB geometries that were exported
 * without TEXCOORD_0, enabling crisp micro-engraving normal & roughness maps.
 */
export function ensureSculptedGeometryUVs(geometry: THREE.BufferGeometry): void {
  if (!geometry || uvGeneratedGeometries.has(geometry)) return;
  uvGeneratedGeometries.add(geometry);

  if (geometry.attributes.uv) return;

  const pos = geometry.attributes.position;
  const norm = geometry.attributes.normal;
  if (!pos) return;

  const count = pos.count;
  const uvs = new Float32Array(count * 2);
  const scale = 2.6;

  for (let i = 0; i < count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);

    const nx = norm ? Math.abs(norm.getX(i)) : 0.33;
    const ny = norm ? Math.abs(norm.getY(i)) : 0.33;
    const nz = norm ? Math.abs(norm.getZ(i)) : 0.33;

    // Triplanar box projection prevents polar pinching across sculpted crowns, horses & armor
    if (ny >= nx && ny >= nz) {
      uvs[i * 2] = x * scale;
      uvs[i * 2 + 1] = z * scale;
    } else if (nx >= nz) {
      uvs[i * 2] = z * scale;
      uvs[i * 2 + 1] = y * scale;
    } else {
      uvs[i * 2] = x * scale;
      uvs[i * 2 + 1] = y * scale;
    }
  }

  geometry.setAttribute('uv', new THREE.BufferAttribute(uvs, 2));
}

/**
 * Converts a grayscale heightfield canvas into a crisp tangent-space normal map.
 */
export function heightCanvasToNormalTexture(
  heightCanvas: HTMLCanvasElement,
  strength: number,
  maxAniso: number,
  repeatX = 1,
  repeatY = 1
): THREE.CanvasTexture {
  const w = heightCanvas.width;
  const h = heightCanvas.height;
  const srcCtx = heightCanvas.getContext('2d')!;
  const src = srcCtx.getImageData(0, 0, w, h).data;

  const outCanvas = document.createElement('canvas');
  outCanvas.width = w;
  outCanvas.height = h;
  const outCtx = outCanvas.getContext('2d')!;
  const outImg = outCtx.createImageData(w, h);
  const dst = outImg.data;

  const sample = (x: number, y: number): number => {
    const cx = ((x % w) + w) % w;
    const cy = ((y % h) + h) % h;
    return src[(cy * w + cx) * 4] / 255;
  };

  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const tl = sample(x - 1, y - 1);
      const t = sample(x, y - 1);
      const tr = sample(x + 1, y - 1);
      const l = sample(x - 1, y);
      const r = sample(x + 1, y);
      const bl = sample(x - 1, y + 1);
      const b = sample(x, y + 1);
      const br = sample(x + 1, y + 1);

      const dX = (tr + 2 * r + br - (tl + 2 * l + bl)) * strength;
      const dY = (bl + 2 * b + br - (tl + 2 * t + tr)) * strength;
      const dZ = 1.0;
      const invLen = 1.0 / Math.hypot(dX, dY, dZ);

      const idx = (y * w + x) * 4;
      dst[idx] = Math.round((-dX * invLen * 0.5 + 0.5) * 255);
      dst[idx + 1] = Math.round((-dY * invLen * 0.5 + 0.5) * 255);
      dst[idx + 2] = Math.round((dZ * invLen * 0.5 + 0.5) * 255);
      dst[idx + 3] = 255;
    }
  }

  outCtx.putImageData(outImg, 0, 0);

  const tex = new THREE.CanvasTexture(outCanvas);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(repeatX, repeatY);
  tex.anisotropy = Math.min(8, maxAniso || 4);
  tex.needsUpdate = true;
  return tex;
}

function buildChasedGoldMaps(maxAniso: number): {
  chasedNormal: THREE.CanvasTexture;
  chasedRoughness: THREE.CanvasTexture;
} {
  const size = 512;
  const hCanvas = document.createElement('canvas');
  hCanvas.width = size;
  hCanvas.height = size;
  const hCtx = hCanvas.getContext('2d')!;

  // Mid-height base plate
  hCtx.fillStyle = '#848484';
  hCtx.fillRect(0, 0, size, size);

  // Subtle hand-hammered armor planishing dimples
  for (let i = 0; i < 620; i++) {
    const x = (i * 197 + 41) % size;
    const y = (i * 313 + 89) % size;
    const rad = 5 + (i % 10);
    const g = hCtx.createRadialGradient(x, y, 0, x, y, rad);
    const bright = i % 2 === 0;
    g.addColorStop(0, bright ? 'rgba(155,155,155,0.22)' : 'rgba(105,105,105,0.22)');
    g.addColorStop(1, 'rgba(132,132,132,0)');
    hCtx.fillStyle = g;
    hCtx.beginPath();
    hCtx.arc(x, y, rad, 0, Math.PI * 2);
    hCtx.fill();
  }

  // Fine chased Renaissance filigree diamond lattice & acanthus scrollwork bands
  hCtx.strokeStyle = 'rgba(218, 218, 218, 0.52)';
  hCtx.lineWidth = 3;
  const cell = 64;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      // Engraved recessed channel
      hCtx.strokeStyle = 'rgba(62, 62, 62, 0.42)';
      hCtx.lineWidth = 2.5;
      hCtx.beginPath();
      hCtx.moveTo(x + cell * 0.5, y + 6);
      hCtx.lineTo(x + cell - 6, y + cell * 0.5);
      hCtx.lineTo(x + cell * 0.5, y + cell - 6);
      hCtx.lineTo(x + 6, y + cell * 0.5);
      hCtx.closePath();
      hCtx.stroke();

      // Raised chased central rosette medallion
      hCtx.strokeStyle = 'rgba(225, 225, 225, 0.48)';
      hCtx.lineWidth = 2;
      hCtx.beginPath();
      hCtx.arc(x + cell * 0.5, y + cell * 0.5, 11, 0, Math.PI * 2);
      hCtx.stroke();

      // Corner fleur studs
      hCtx.fillStyle = 'rgba(232, 232, 232, 0.55)';
      hCtx.beginPath();
      hCtx.arc(x + cell * 0.5, y + cell * 0.5, 3.2, 0, Math.PI * 2);
      hCtx.fill();
    }
  }

  // Horizontal beveled armor band moldings
  for (const bandY of [0, 128, 256, 384]) {
    hCtx.fillStyle = 'rgba(220, 220, 220, 0.45)';
    hCtx.fillRect(0, bandY + 2, size, 4);
    hCtx.fillStyle = 'rgba(54, 54, 54, 0.55)';
    hCtx.fillRect(0, bandY + 7, size, 3);
  }

  const chasedNormal = heightCanvasToNormalTexture(hCanvas, 1.85, maxAniso, 2.2, 2.2);

  // Calibrated roughness map: burnished ridges (smooth ~0.16) vs chased recesses (rougher ~0.42)
  const rCanvas = document.createElement('canvas');
  rCanvas.width = size;
  rCanvas.height = size;
  const rCtx = rCanvas.getContext('2d')!;
  rCtx.fillStyle = '#4a4a4a';
  rCtx.fillRect(0, 0, size, size);

  // Subtle brushed metal micro-grain streaks
  for (let i = 0; i < 900; i++) {
    const x = (i * 131) % size;
    const y = (i * 79) % size;
    const len = 18 + (i % 46);
    const shade = 52 + (i % 42);
    rCtx.fillStyle = `rgba(${shade},${shade},${shade},0.28)`;
    rCtx.fillRect(x, y, len, 1.5);
  }

  // Slightly rougher patina inside recessed engravings so highlights separate cleanly
  rCtx.strokeStyle = 'rgba(138, 138, 138, 0.55)';
  rCtx.lineWidth = 3;
  for (let y = 0; y < size; y += cell) {
    for (let x = 0; x < size; x += cell) {
      rCtx.beginPath();
      rCtx.moveTo(x + cell * 0.5, y + 6);
      rCtx.lineTo(x + cell - 6, y + cell * 0.5);
      rCtx.lineTo(x + cell * 0.5, y + cell - 6);
      rCtx.lineTo(x + 6, y + cell * 0.5);
      rCtx.closePath();
      rCtx.stroke();
    }
  }

  const chasedRoughness = new THREE.CanvasTexture(rCanvas);
  chasedRoughness.wrapS = THREE.RepeatWrapping;
  chasedRoughness.wrapT = THREE.RepeatWrapping;
  chasedRoughness.repeat.set(2.2, 2.2);
  chasedRoughness.anisotropy = Math.min(8, maxAniso || 4);
  chasedRoughness.needsUpdate = true;

  return { chasedNormal, chasedRoughness };
}

function buildBrushedNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);

  for (let i = 0; i < 650; i++) {
    const x = (i * 53) % size;
    const y = (i * 97) % size;
    const v = 104 + (i % 48);
    ctx.fillStyle = `rgba(${v},${v},${v},0.35)`;
    ctx.fillRect(x, y, 28 + (i % 34), 1);
  }
  return heightCanvasToNormalTexture(c, 0.95, maxAniso, 3, 3);
}

function buildBrocadeNormalMap(maxAniso: number): THREE.CanvasTexture {
  const size = 256;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.fillStyle = '#787878';
  ctx.fillRect(0, 0, size, size);

  // Fine woven damask twill + royal diamond quilting
  ctx.strokeStyle = 'rgba(205,205,205,0.45)';
  ctx.lineWidth = 2;
  for (let i = -size; i < size * 2; i += 16) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + size, size);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i + size, 0);
    ctx.lineTo(i, size);
    ctx.stroke();
  }
  return heightCanvasToNormalTexture(c, 1.35, maxAniso, 3, 4);
}

function buildContactShadowTexture(): THREE.CanvasTexture {
  const size = 128;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(64, 64, 8, 64, 64, 60);
  g.addColorStop(0, 'rgba(4, 3, 2, 0.72)');
  g.addColorStop(0.55, 'rgba(4, 3, 2, 0.34)');
  g.addColorStop(1, 'rgba(4, 3, 2, 0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.needsUpdate = true;
  return tex;
}

export function getSharedGoldTextures(maxAniso = 4): SharedGoldTextures {
  if (!cachedTextures) {
    const { chasedNormal, chasedRoughness } = buildChasedGoldMaps(maxAniso);
    cachedTextures = {
      chasedNormal,
      chasedRoughness,
      brushedNormal: buildBrushedNormalMap(maxAniso),
      brocadeNormal: buildBrocadeNormalMap(maxAniso),
      contactShadow: buildContactShadowTexture(),
    };
  }
  return cachedTextures;
}

/**
 * Creates a unified 5-finish luxury metallic gold PBR material set for a royal character.
 * Uses MeshPhysicalMaterial with clearcoat, micro-engraved normal maps, calibrated
 * roughness variation, and sheen on woven bullion fabrics.
 */
export function createRoyalGoldMaterialSet(maxAniso = 4): RoyalGoldMaterialSet {
  const tex = getSharedGoldTextures(maxAniso);

  const armor = new THREE.MeshPhysicalMaterial({
    color: GOLD_ARMOR_HEX.clone(),
    metalness: 0.94,
    roughness: 0.25,
    roughnessMap: tex.chasedRoughness,
    normalMap: tex.chasedNormal,
    normalScale: new THREE.Vector2(0.42, 0.42),
    clearcoat: 0.38,
    clearcoatRoughness: 0.22,
    envMapIntensity: 1.55,
    emissive: ZERO_EMISSIVE.clone(),
    emissiveIntensity: 0,
  });

  const trim = new THREE.MeshPhysicalMaterial({
    color: GOLD_TRIM_HEX.clone(),
    metalness: 0.98,
    roughness: 0.14,
    normalMap: tex.brushedNormal,
    normalScale: new THREE.Vector2(0.24, 0.24),
    clearcoat: 0.72,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.88,
    emissive: ZERO_EMISSIVE.clone(),
    emissiveIntensity: 0,
  });

  const insignia = new THREE.MeshPhysicalMaterial({
    color: GOLD_INSIGNIA_HEX.clone(),
    metalness: 0.96,
    roughness: 0.16,
    normalMap: tex.chasedNormal,
    normalScale: new THREE.Vector2(0.32, 0.32),
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    envMapIntensity: 1.92,
    emissive: SUBTLE_EMBER_EMISSIVE.clone(),
    emissiveIntensity: 0.16,
  });

  const weapon = new THREE.MeshPhysicalMaterial({
    color: GOLD_WEAPON_HEX.clone(),
    metalness: 0.94,
    roughness: 0.24,
    normalMap: tex.brushedNormal,
    normalScale: new THREE.Vector2(0.34, 0.34),
    clearcoat: 0.36,
    clearcoatRoughness: 0.18,
    envMapIntensity: 1.62,
    emissive: ZERO_EMISSIVE.clone(),
    emissiveIntensity: 0,
  });

  const drape = new THREE.MeshPhysicalMaterial({
    color: GOLD_DRAPE_HEX.clone(),
    metalness: 0.68,
    roughness: 0.44,
    normalMap: tex.brocadeNormal,
    normalScale: new THREE.Vector2(0.45, 0.45),
    sheen: 0.72,
    sheenColor: new THREE.Color(0xfce19a),
    sheenRoughness: 0.42,
    envMapIntensity: 1.25,
    emissive: ZERO_EMISSIVE.clone(),
    emissiveIntensity: 0,
    side: THREE.DoubleSide,
  });

  return { armor, trim, insignia, weapon, drape };
}

/**
 * Resets a RoyalGoldMaterialSet cleanly to 100% unified royal gold (Scenes 01–06)
 * or blends seamlessly into White Marble / Obsidian Black gameplay finishes during Scene 07.
 */
export function blendRoyalGoldMaterials(
  mats: RoyalGoldMaterialSet,
  tRaw: number,
  targetSide: 'w' | 'b'
): void {
  const t = Math.max(0, Math.min(1, tRaw));
  const smooth = t * t * (3 - 2 * t);
  const flash = Math.sin(t * Math.PI);
  const surge = flash * flash * 2.25;

  const isWhite = targetSide === 'w';

  mats.armor.color.copy(GOLD_ARMOR_HEX).lerp(isWhite ? WHITE_ARMOR_TARGET : BLACK_ARMOR_TARGET, smooth);
  mats.armor.metalness = THREE.MathUtils.lerp(0.94, isWhite ? 0.14 : 0.36, smooth);
  mats.armor.roughness = THREE.MathUtils.lerp(0.25, isWhite ? 0.34 : 0.24, smooth);
  mats.armor.clearcoat = THREE.MathUtils.lerp(0.38, isWhite ? 0.25 : 0.58, smooth);
  mats.armor.emissive.copy(GOLD_SURGE_EMISSIVE);
  mats.armor.emissiveIntensity = surge;

  mats.trim.color.copy(GOLD_TRIM_HEX).lerp(isWhite ? WHITE_TRIM_TARGET : BLACK_TRIM_TARGET, smooth);
  mats.trim.metalness = THREE.MathUtils.lerp(0.98, 0.88, smooth);
  mats.trim.roughness = THREE.MathUtils.lerp(0.14, 0.2, smooth);
  mats.trim.emissive.copy(GOLD_SURGE_EMISSIVE);
  mats.trim.emissiveIntensity = surge * 1.15;

  mats.insignia.color
    .copy(GOLD_INSIGNIA_HEX)
    .lerp(isWhite ? WHITE_INSIGNIA_TARGET : BLACK_INSIGNIA_TARGET, smooth);
  mats.insignia.metalness = THREE.MathUtils.lerp(0.96, 0.9, smooth);
  mats.insignia.emissive
    .copy(SUBTLE_EMBER_EMISSIVE)
    .lerp(GOLD_SURGE_EMISSIVE, Math.min(1, flash * 1.4));
  mats.insignia.emissiveIntensity = THREE.MathUtils.lerp(0.16, 0.04, smooth) + surge * 1.3;

  mats.weapon.color
    .copy(GOLD_WEAPON_HEX)
    .lerp(isWhite ? WHITE_WEAPON_TARGET : BLACK_WEAPON_TARGET, smooth);
  mats.weapon.metalness = THREE.MathUtils.lerp(0.94, 0.86, smooth);
  mats.weapon.roughness = THREE.MathUtils.lerp(0.24, 0.26, smooth);
  mats.weapon.emissive.copy(GOLD_SURGE_EMISSIVE);
  mats.weapon.emissiveIntensity = surge * 0.95;

  mats.drape.color.copy(GOLD_DRAPE_HEX).lerp(isWhite ? WHITE_DRAPE_TARGET : BLACK_DRAPE_TARGET, smooth);
  mats.drape.metalness = THREE.MathUtils.lerp(0.68, isWhite ? 0.12 : 0.28, smooth);
  mats.drape.roughness = THREE.MathUtils.lerp(0.44, 0.48, smooth);
  mats.drape.emissive.copy(GOLD_SURGE_EMISSIVE);
  mats.drape.emissiveIntensity = surge * 0.8;
}

/**
 * Generates a dedicated Renaissance Torchlit Palace PMREM reflection environment map.
 * Gives metallic gold characters authentic warm torch-flame specular streaks,
 * gilded ceiling fresco bounce, crimson tapestry warmth, and cool silver rim reflections.
 */
export function createRoyalStoryPMREMEnvironment(renderer: THREE.WebGLRenderer): THREE.Texture {
  const pmrem = new THREE.PMREMGenerator(renderer);
  pmrem.compileEquirectangularShader();

  const envScene = new THREE.Scene();
  envScene.background = new THREE.Color(0x16100b);

  const boxGeo = new THREE.BoxGeometry(1, 1, 1);
  const addLightStrip = (hex: number, intensity: number, pos: [number, number, number], scl: [number, number, number]) => {
    const mat = new THREE.MeshBasicMaterial({
      color: new THREE.Color(hex).multiplyScalar(intensity),
    });
    const m = new THREE.Mesh(boxGeo, mat);
    m.position.fromArray(pos);
    m.scale.fromArray(scl);
    envScene.add(m);
  };

  // Warm golden ceiling fresco vault bounce
  addLightStrip(0xf7cf7e, 2.4, [0, 8.5, 0], [11.0, 0.8, 18.0]);
  // Intense flickering torch sconce reflections along East & West gallery walls
  for (const z of [-7.5, -2.5, 2.5, 7.5]) {
    addLightStrip(0xffa73d, 5.2, [-8.5, 2.6, z], [0.6, 1.5, 0.8]);
    addLightStrip(0xffa73d, 5.2, [8.5, 2.6, z], [0.6, 1.5, 0.8]);
  }
  // Twin monumental dais fire braziers (strong amber lower-front specular catchlights)
  addLightStrip(0xffb84c, 6.2, [-3.2, 1.2, -5.5], [1.4, 1.8, 1.4]);
  addLightStrip(0xffb84c, 6.2, [3.2, 1.2, -5.5], [1.4, 1.8, 1.4]);

  // Controlled cool silver-white clerestory rim strips for crisp metallic edge separation
  addLightStrip(0xdce6f8, 2.9, [-7.2, 6.4, -7.8], [3.5, 2.2, 1.2]);
  addLightStrip(0xdce6f8, 2.9, [7.2, 6.4, -7.8], [3.5, 2.2, 1.2]);
  addLightStrip(0xf4efe4, 2.2, [0, 5.4, 10.5], [6.5, 2.6, 1.0]);

  // Warm crimson velvet tapestry & dark marble floor ground bounce
  addLightStrip(0x6e181a, 1.4, [0, 2.2, -10.5], [7.0, 5.0, 0.6]);
  addLightStrip(0x3a2a1a, 0.95, [0, -4.5, 0], [16.0, 0.8, 22.0]);

  const rt = pmrem.fromScene(envScene, 0.035);
  boxGeo.dispose();
  pmrem.dispose();
  return rt.texture;
}
