import * as THREE from 'three';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import {
  blendRoyalGoldMaterials,
  createRoyalGoldMaterialSet,
  ensureSculptedGeometryUVs,
  getSharedGoldTextures,
  type RoyalGoldMaterialSet,
} from './royalGoldMaterials';

export type RoyalPieceType = 'king' | 'queen' | 'knight' | 'bishop' | 'rook' | 'pawn';

export type RoyalPose =
  | 'seated'
  | 'grip_throne'
  | 'standing_up'
  | 'idle'
  | 'ready'
  | 'salute'
  | 'kneeling'
  | 'reading'
  | 'marching'
  | 'writing'
  | 'inspect_leg'
  | 'kneel_receive'
  | 'handshake'
  | 'fallen'
  | 'frozen';

export interface StoryPieceTemplate {
  scene: THREE.Object3D;
  animations: THREE.AnimationClip[];
}

export type StoryPieceTemplates = Partial<Record<RoyalPieceType, StoryPieceTemplate>>;

export interface CreateRoyalCharacterOptions {
  templates?: StoryPieceTemplates;
  sharedMaterials?: RoyalGoldMaterialSet;
  maxAniso?: number;
  scaleOverride?: number;
  withCape?: boolean;
  withContactShadow?: boolean;
  isSpy?: boolean;
}

export interface RoyalScrollRig {
  root: THREE.Group;
  rolledMesh: THREE.Group;
  unfoldedGroup: THREE.Group;
  sheetMesh: THREE.Mesh;
  leftRoller: THREE.Group;
  rightRoller: THREE.Group;
}

interface SkeletalHandles {
  mixer: THREE.AnimationMixer;
  actions: Partial<Record<'Idle' | 'Move' | 'Attack', THREE.AnimationAction>>;
  currentClip: 'Idle' | 'Move' | 'Attack' | null;
  torso?: THREE.Bone;
  head?: THREE.Bone;
  armL?: THREE.Bone;
  armR?: THREE.Bone;
  shoulderL?: THREE.Bone;
  shoulderR?: THREE.Bone;
  horseHead?: THREE.Bone;
  horseNeck?: THREE.Bone;
  weapon?: THREE.Bone;
  appliedOffsets: Map<THREE.Bone, THREE.Vector3>;
}

export interface RoyalCharacterRig {
  type: RoyalPieceType;
  root: THREE.Group;
  bodyPivot: THREE.Group;
  modelRoot: THREE.Object3D;
  cape?: THREE.Group;
  spyCloak?: THREE.Group;
  spyKnightCrest?: THREE.Group;
  isSpy?: boolean;
  contactShadow?: THREE.Mesh;
  scrollAnchor: THREE.Group;
  materials: RoyalGoldMaterialSet;
  ownsMaterials: boolean;
  isSculptedGLB: boolean;
  scaleFactor: number;
  seatYOffset: number;
  seatZOffset: number;
  seed: number;
  skeletal?: SkeletalHandles;
}

/**
 * High-resolution 1024x768 Renaissance calligraphy war decree parchment texture.
 */
function createParchmentTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 1024;
  c.height = 768;
  const ctx = c.getContext('2d')!;

  // Aged vellum gradient with warm vignette edges
  const bg = ctx.createRadialGradient(512, 384, 80, 512, 384, 620);
  bg.addColorStop(0, '#f5e7c8');
  bg.addColorStop(0.62, '#e6cf9f');
  bg.addColorStop(1, '#c2a26b');
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 1024, 768);

  // Subtle vellum fiber & age mottling
  for (let i = 0; i < 950; i++) {
    const x = (i * 157) % 1024;
    const y = (i * 271) % 768;
    const w = 10 + (i % 24);
    ctx.fillStyle = i % 3 === 0 ? 'rgba(98, 66, 28, 0.045)' : 'rgba(255, 245, 222, 0.055)';
    ctx.fillRect(x, y, w, 2.5);
  }

  // Triple gilded illuminated Renaissance border
  ctx.strokeStyle = '#6f4b18';
  ctx.lineWidth = 10;
  ctx.strokeRect(32, 32, 960, 704);
  ctx.strokeStyle = '#c59942';
  ctx.lineWidth = 4;
  ctx.strokeRect(48, 48, 928, 672);
  ctx.strokeStyle = '#7e221b';
  ctx.lineWidth = 2;
  ctx.strokeRect(62, 62, 900, 644);

  // Corner illuminated gilded rosettes
  const corners = [
    [82, 82],
    [942, 82],
    [82, 686],
    [942, 686],
  ];
  for (const [cx, cy] of corners) {
    ctx.fillStyle = '#b98932';
    ctx.beginPath();
    ctx.arc(cx, cy, 16, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#4e2f10';
    ctx.lineWidth = 2.5;
    ctx.stroke();
  }

  // Royal crown emblem above title
  ctx.fillStyle = '#b4822c';
  ctx.beginPath();
  ctx.moveTo(476, 134);
  ctx.lineTo(470, 98);
  ctx.lineTo(494, 114);
  ctx.lineTo(512, 86);
  ctx.lineTo(530, 114);
  ctx.lineTo(554, 98);
  ctx.lineTo(548, 134);
  ctx.closePath();
  ctx.fill();
  ctx.strokeStyle = '#5a3a14';
  ctx.lineWidth = 2;
  ctx.stroke();

  // Formal crimson & ink decree heading
  ctx.fillStyle = '#331c0d';
  ctx.font = 'bold 54px Georgia, "Times New Roman", serif';
  ctx.textAlign = 'center';
  ctx.fillText('EDICTUM BELLI', 512, 198);

  ctx.fillStyle = '#7f1b16';
  ctx.font = 'italic 24px Georgia, serif';
  ctx.fillText('ANNO REGNI · CHRONICA DUORUM REGNORUM', 512, 234);

  // Decorative hairline rule with central diamond
  ctx.strokeStyle = '#8b241c';
  ctx.lineWidth = 2.5;
  ctx.beginPath();
  ctx.moveTo(210, 258);
  ctx.lineTo(814, 258);
  ctx.stroke();

  // Authentic Latin proclamation calligraphy
  ctx.fillStyle = '#3c2614';
  ctx.font = 'italic 26px Georgia, serif';
  const lines = [
    'Pax inter duo regna hac hora rumpitur,',
    'et coronae aureae ad campum vocantur.',
    'Conveniant equites, turres, et reginae',
    'in Magna Aula ante altare obsidiani.',
    'Unum tantum regnum superstes manebit.',
  ];
  lines.forEach((line, i) => {
    ctx.fillText(line, 512, 318 + i * 54);
  });

  // Embossed royal crimson wax seal at bottom center
  const sealX = 512;
  const sealY = 626;
  const sealGrad = ctx.createRadialGradient(sealX - 10, sealY - 10, 6, sealX, sealY, 50);
  sealGrad.addColorStop(0, '#b52922');
  sealGrad.addColorStop(0.7, '#7c1411');
  sealGrad.addColorStop(1, '#4b0908');
  ctx.fillStyle = sealGrad;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 48, 0, Math.PI * 2);
  ctx.fill();

  ctx.strokeStyle = '#d4a94e';
  ctx.lineWidth = 4;
  ctx.beginPath();
  ctx.arc(sealX, sealY, 34, 0, Math.PI * 2);
  ctx.stroke();

  ctx.fillStyle = '#e5c16d';
  ctx.font = 'bold 26px Georgia, serif';
  ctx.fillText('REX', sealX, sealY + 9);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 4;
  tex.needsUpdate = true;
  return tex;
}

let cachedParchmentTex: THREE.CanvasTexture | null = null;

function buildGildedRoller(rollerMat: THREE.Material): THREE.Group {
  const g = new THREE.Group();

  // Lathe-turned Renaissance finial shaft with stepped decorative collars
  const pts: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.25),
    new THREE.Vector2(0.026, -0.238),
    new THREE.Vector2(0.018, -0.215),
    new THREE.Vector2(0.032, -0.195),
    new THREE.Vector2(0.021, -0.18),
    new THREE.Vector2(0.021, 0.18),
    new THREE.Vector2(0.032, 0.195),
    new THREE.Vector2(0.018, 0.215),
    new THREE.Vector2(0.026, 0.238),
    new THREE.Vector2(0.0, 0.25),
  ];
  const lathe = new THREE.Mesh(new THREE.LatheGeometry(pts, 16), rollerMat);
  lathe.castShadow = true;
  g.add(lathe);
  return g;
}

/**
 * Builds a high-craft physical 3D sealed royal parchment scroll with lathe-turned
 * gilded rollers, crimson silk tie, embossed wax signet, and smooth unfolding.
 */
export function createRoyalScroll(): RoyalScrollRig {
  if (!cachedParchmentTex) {
    cachedParchmentTex = createParchmentTexture();
  }

  const root = new THREE.Group();
  root.name = 'RoyalScroll';

  const paperMat = new THREE.MeshStandardMaterial({
    map: cachedParchmentTex,
    roughness: 0.74,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const rollerMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6be63,
    roughness: 0.18,
    metalness: 0.96,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
  });

  const waxMat = new THREE.MeshPhysicalMaterial({
    color: 0x941814,
    roughness: 0.34,
    metalness: 0.06,
    clearcoat: 0.55,
    clearcoatRoughness: 0.28,
  });

  const ribbonMat = new THREE.MeshPhysicalMaterial({
    color: 0x7b1214,
    roughness: 0.58,
    metalness: 0.08,
    sheen: 0.75,
    sheenColor: new THREE.Color(0xc93538),
  });

  // Rolled closed state
  const rolledMesh = new THREE.Group();
  const cylinder = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.04, 0.44, 20), paperMat);
  cylinder.rotation.z = Math.PI * 0.5;
  cylinder.castShadow = true;
  rolledMesh.add(cylinder);

  const ribbon = new THREE.Mesh(new THREE.CylinderGeometry(0.043, 0.043, 0.062, 20), ribbonMat);
  ribbon.rotation.z = Math.PI * 0.5;
  rolledMesh.add(ribbon);

  const waxSeal = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.04, 0.018, 18), waxMat);
  waxSeal.rotation.x = Math.PI * 0.5;
  waxSeal.position.set(0, 0, 0.04);
  rolledMesh.add(waxSeal);

  const waxRim = new THREE.Mesh(new THREE.TorusGeometry(0.028, 0.005, 8, 18), rollerMat);
  waxRim.position.set(0, 0, 0.05);
  rolledMesh.add(waxRim);

  const endRoller = buildGildedRoller(rollerMat);
  endRoller.rotation.z = Math.PI * 0.5;
  endRoller.scale.set(1.05, 1.06, 1.05);
  rolledMesh.add(endRoller);

  root.add(rolledMesh);

  // Unfolded open parchment state
  const unfoldedGroup = new THREE.Group();
  unfoldedGroup.visible = false;

  const sheetGeo = new THREE.PlaneGeometry(0.58, 0.42, 12, 4);
  // Gentle parchment curvature so it catches torchlight realistically
  const posAttr = sheetGeo.attributes.position;
  for (let i = 0; i < posAttr.count; i++) {
    const x = posAttr.getX(i);
    const normX = x / 0.29;
    posAttr.setZ(i, Math.cos(normX * Math.PI * 0.5) * 0.022);
  }
  sheetGeo.computeVertexNormals();

  const sheetMesh = new THREE.Mesh(sheetGeo, paperMat);
  sheetMesh.castShadow = true;
  unfoldedGroup.add(sheetMesh);

  const leftRoller = buildGildedRoller(rollerMat);
  leftRoller.position.set(-0.29, 0, 0.012);
  unfoldedGroup.add(leftRoller);

  const rightRoller = buildGildedRoller(rollerMat);
  rightRoller.position.set(0.29, 0, 0.012);
  unfoldedGroup.add(rightRoller);

  root.add(unfoldedGroup);

  return { root, rolledMesh, unfoldedGroup, sheetMesh, leftRoller, rightRoller };
}

export function setScrollUnfold(scroll: RoyalScrollRig, openAmount: number): void {
  const t = Math.max(0, Math.min(1, openAmount));
  if (t < 0.08) {
    scroll.rolledMesh.visible = true;
    scroll.unfoldedGroup.visible = false;
    scroll.rolledMesh.scale.setScalar(1);
  } else {
    scroll.rolledMesh.visible = false;
    scroll.unfoldedGroup.visible = true;
    const widthScale = 0.16 + 0.84 * t;
    scroll.sheetMesh.scale.set(widthScale, 1, 1);
    const halfSpan = 0.29 * widthScale;
    scroll.leftRoller.position.x = -halfSpan;
    scroll.rightRoller.position.x = halfSpan;
  }
}

/**
 * Smoothly transforms a golden character into luminous White Marble or Obsidian Black
 * during Scene 07 ("The Golden Army Transformation").
 * For Scenes 01–06, t MUST remain 0 (100% unified royal metallic gold).
 */
export function setCharacterTransformBlend(
  rig: RoyalCharacterRig,
  tRaw: number,
  targetSide: 'w' | 'b'
): void {
  blendRoyalGoldMaterials(rig.materials, tRaw, targetSide);
}

export function setCharacterOpacity(rig: RoyalCharacterRig, opacity: number): void {
  const clamped = Math.max(0, Math.min(1, opacity));
  const transparent = clamped < 0.99;
  const mats = [
    rig.materials.armor,
    rig.materials.trim,
    rig.materials.insignia,
    rig.materials.weapon,
    rig.materials.drape,
  ];
  for (const m of mats) {
    if (m.transparent !== transparent) {
      m.transparent = transparent;
      m.needsUpdate = true;
    }
    m.opacity = clamped;
  }
  if (rig.contactShadow) {
    (rig.contactShadow.material as THREE.MeshBasicMaterial).opacity = 0.65 * clamped;
  }
}

/**
 * Assigns our 5-finish Royal Gold PBR materials to every material slot of a sculpted GLB mesh.
 */
function pickRoyalGoldSlotMaterial(matName: string, mats: RoyalGoldMaterialSet): THREE.Material {
  const lower = (matName || '').toLowerCase();
  if (lower.includes('glow') || lower.includes('emiss') || lower.includes('gem')) {
    return mats.insignia;
  }
  if (lower.includes('trim') || lower.includes('gold') || lower.includes('crown')) {
    return mats.trim;
  }
  if (lower.includes('steel') || lower.includes('silver') || lower.includes('blade') || lower.includes('iron')) {
    return mats.weapon;
  }
  return mats.armor;
}

/**
 * Builds a tailored curved woven-bullion gilded royal cape for King, Queen, and Bishop
 * in chamber close-ups (adds unmistakable aristocratic movement during rising & marching).
 */
function buildRoyalMantleCape(type: RoyalPieceType, mats: RoyalGoldMaterialSet, scaleFactor: number): THREE.Group {
  const capePivot = new THREE.Group();
  const height = type === 'king' ? 1.18 : type === 'queen' ? 1.1 : 1.04;
  const topR = type === 'queen' ? 0.2 : 0.24;
  const botR = type === 'king' ? 0.44 : 0.38;

  // Curved open rear cylinder arc spanning the back shoulders down toward the floor
  const arcLen = Math.PI * 0.72;
  const capeGeo = new THREE.CylinderGeometry(
    topR * scaleFactor,
    botR * scaleFactor,
    height * scaleFactor,
    18,
    6,
    true,
    Math.PI - arcLen * 0.5,
    arcLen
  );
  capeGeo.translate(0, -height * 0.5 * scaleFactor, 0);

  // Add subtle sculpted vertical drapery flutes
  const pos = capeGeo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const z = pos.getZ(i);
    const tDown = Math.min(1, Math.abs(y) / (height * scaleFactor));
    const flute = Math.sin(x * 20) * 0.022 * tDown;
    pos.setZ(i, z - flute - tDown * 0.06 * scaleFactor);
  }
  capeGeo.computeVertexNormals();

  const capeMesh = new THREE.Mesh(capeGeo, mats.drape);
  capeMesh.castShadow = true;
  capeMesh.receiveShadow = true;
  capePivot.add(capeMesh);

  // Gilded shoulder collar clasp & ornate hem band
  const collar = new THREE.Mesh(
    new THREE.TorusGeometry(topR * 1.02 * scaleFactor, 0.022 * scaleFactor, 8, 18, arcLen),
    mats.trim
  );
  collar.rotation.x = Math.PI * 0.5;
  collar.rotation.z = Math.PI * 0.5 - arcLen * 0.5;
  capePivot.add(collar);

  const hem = new THREE.Mesh(
    new THREE.TorusGeometry(botR * 1.01 * scaleFactor, 0.018 * scaleFactor, 8, 22, arcLen),
    mats.trim
  );
  hem.rotation.x = Math.PI * 0.5;
  hem.rotation.z = Math.PI * 0.5 - arcLen * 0.5;
  hem.position.set(0, -height * scaleFactor, -0.055 * scaleFactor);
  capePivot.add(hem);

  // Anchor behind sculpted GLB shoulders
  const shoulderY = type === 'king' ? 1.18 : type === 'queen' ? 1.12 : 1.06;
  capePivot.position.set(0, shoulderY * scaleFactor, -0.08 * scaleFactor);
  capePivot.rotation.x = 0.08;
  return capePivot;
}

/**
 * Distinct hooded reconnaissance mantle, midnight-indigo leather shoulder wrap,
 * and dispatch satchel so the Spy stands out immediately from ordinary soldiers.
 */
function buildSpyHoodAndCloak(scaleFactor: number): THREE.Group {
  const cloakGroup = new THREE.Group();
  cloakGroup.name = 'SpyHoodAndCloak';

  const cloakMat = new THREE.MeshPhysicalMaterial({
    color: 0x161c28,
    roughness: 0.72,
    metalness: 0.14,
    sheen: 0.85,
    sheenColor: new THREE.Color(0x526b91),
    sheenRoughness: 0.45,
    side: THREE.DoubleSide,
  });

  const trimMat = new THREE.MeshStandardMaterial({
    color: 0x9b7c38,
    roughness: 0.34,
    metalness: 0.78,
  });

  // Tapered midnight cloak hugging shoulders & back
  const arcLen = Math.PI * 1.18;
  const cloakGeo = new THREE.CylinderGeometry(
    0.26 * scaleFactor,
    0.42 * scaleFactor,
    0.96 * scaleFactor,
    18,
    4,
    true,
    Math.PI - arcLen * 0.5,
    arcLen
  );
  cloakGeo.translate(0, -0.48 * scaleFactor, 0);
  const cloakMesh = new THREE.Mesh(cloakGeo, cloakMat);
  cloakMesh.position.set(0, 1.04 * scaleFactor, -0.03 * scaleFactor);
  cloakMesh.castShadow = true;
  cloakGroup.add(cloakMesh);

  // Pointed reconnaissance cowl / hood framing head
  const hoodGeo = new THREE.SphereGeometry(0.22 * scaleFactor, 16, 12, 0, Math.PI * 2, 0, Math.PI * 0.72);
  const hood = new THREE.Mesh(hoodGeo, cloakMat);
  hood.scale.set(1.06, 1.18, 1.24);
  hood.position.set(0, 1.18 * scaleFactor, -0.03 * scaleFactor);
  hood.rotation.x = -0.22;
  cloakGroup.add(hood);

  // Shoulder mantle collar & bronze scout clasp
  const cowlRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.245 * scaleFactor, 0.032 * scaleFactor, 8, 22),
    cloakMat
  );
  cowlRim.rotation.x = Math.PI * 0.52;
  cowlRim.position.set(0, 1.03 * scaleFactor, 0.01 * scaleFactor);
  cloakGroup.add(cowlRim);

  const clasp = new THREE.Mesh(new THREE.OctahedronGeometry(0.042 * scaleFactor, 0), trimMat);
  clasp.position.set(0, 0.99 * scaleFactor, 0.24 * scaleFactor);
  cloakGroup.add(clasp);

  // Cross-body leather courier satchel for hidden intelligence notes
  const satchel = new THREE.Mesh(
    new THREE.BoxGeometry(0.14 * scaleFactor, 0.16 * scaleFactor, 0.06 * scaleFactor),
    new THREE.MeshStandardMaterial({ color: 0x3b2616, roughness: 0.78 })
  );
  satchel.position.set(-0.24 * scaleFactor, 0.68 * scaleFactor, 0.08 * scaleFactor);
  satchel.rotation.z = 0.2;
  cloakGroup.add(satchel);

  return cloakGroup;
}

/**
 * Formally elevates the Spy into a Royal Knight in Scene 07 while keeping
 * their hooded reconnaissance cloak intact for strict character continuity
 * across Scenes 08 and 10.
 */
export function promoteSpyToRoyalKnight(rig: RoyalCharacterRig, insigniaObj?: THREE.Object3D): void {
  if (rig.spyKnightCrest) {
    rig.spyKnightCrest.visible = true;
    return;
  }
  const crestGroup = new THREE.Group();
  crestGroup.name = 'SpyKnightInsignia';

  // Golden Knight pauldrons flanking the cloak shoulders
  for (const sx of [-1, 1]) {
    const pauldron = new THREE.Mesh(
      new THREE.SphereGeometry(0.13 * rig.scaleFactor, 12, 10, 0, Math.PI * 2, 0, Math.PI * 0.55),
      rig.materials.trim
    );
    pauldron.position.set(sx * 0.27 * rig.scaleFactor, 1.02 * rig.scaleFactor, 0.02 * rig.scaleFactor);
    pauldron.rotation.z = -sx * 0.35;
    crestGroup.add(pauldron);
  }

  // Radiant golden chest badge + ceremonial scabbard blade
  const chestBadge = new THREE.Mesh(new THREE.OctahedronGeometry(0.068 * rig.scaleFactor, 0), rig.materials.insignia);
  chestBadge.scale.set(1.0, 1.35, 0.4);
  chestBadge.position.set(0, 0.96 * rig.scaleFactor, 0.26 * rig.scaleFactor);
  crestGroup.add(chestBadge);

  if (insigniaObj) {
    insigniaObj.scale.setScalar(0.78 * rig.scaleFactor);
    insigniaObj.position.set(0.24 * rig.scaleFactor, 0.68 * rig.scaleFactor, 0.14 * rig.scaleFactor);
    insigniaObj.rotation.set(0.42, 0.12, -0.18);
    crestGroup.add(insigniaObj);
  }

  rig.bodyPivot.add(crestGroup);
  rig.spyKnightCrest = crestGroup;
}

/**
 * Finds the first skeleton bone matching any candidate substring.
 */
function findBone(bones: THREE.Bone[], candidates: string[]): THREE.Bone | undefined {
  for (const name of candidates) {
    const exact = bones.find((b) => b.name === name);
    if (exact) return exact;
  }
  for (const name of candidates) {
    const low = name.toLowerCase();
    const partial = bones.find((b) => b.name.toLowerCase().includes(low));
    if (partial) return partial;
  }
  return undefined;
}

/**
 * Lightweight sculpted-profile fallback used ONLY if GLB templates are unavailable.
 */
function buildFallbackRoyalMesh(type: RoyalPieceType, mats: RoyalGoldMaterialSet): THREE.Group {
  const g = new THREE.Group();
  const baseH = type === 'king' ? 1.72 : type === 'queen' ? 1.6 : type === 'pawn' ? 1.08 : 1.44;
  const pts = [
    new THREE.Vector2(0.0, 0.0),
    new THREE.Vector2(0.36, 0.0),
    new THREE.Vector2(0.34, 0.14),
    new THREE.Vector2(0.24, 0.24),
    new THREE.Vector2(0.22, baseH * 0.65),
    new THREE.Vector2(0.28, baseH * 0.72),
    new THREE.Vector2(0.16, baseH * 0.85),
    new THREE.Vector2(0.22, baseH * 0.94),
    new THREE.Vector2(0.0, baseH),
  ];
  const body = new THREE.Mesh(new THREE.LatheGeometry(pts, 20), mats.armor);
  body.castShadow = true;
  body.receiveShadow = true;
  g.add(body);

  const ring = new THREE.Mesh(new THREE.TorusGeometry(0.24, 0.032, 10, 22), mats.trim);
  ring.rotation.x = Math.PI * 0.5;
  ring.position.y = baseH * 0.72;
  g.add(ring);

  return g;
}

/**
 * Builds a premium, sculpted, rigged golden royal character directly from the
 * high-polygon live gameplay GLB models (20k–43k verts per figure) with unified
 * 5-finish luxury metallic gold PBR materials, skeletal animations, woven gold
 * royal cape, and ground contact shadow.
 */
export function createRoyalCharacter(
  type: RoyalPieceType,
  seed = 0,
  options: CreateRoyalCharacterOptions = {}
): RoyalCharacterRig {
  const maxAniso = options.maxAniso ?? 4;
  const ownsMaterials = !options.sharedMaterials;
  const materials = options.sharedMaterials ?? createRoyalGoldMaterialSet(maxAniso);

  const root = new THREE.Group();
  root.name = `RoyalCharacter_${type}`;

  // Ground contact shadow disc anchored on floor (never floats when character steps/stands)
  let contactShadow: THREE.Mesh | undefined;
  if (options.withContactShadow) {
    const shadowTex = getSharedGoldTextures(maxAniso).contactShadow;
    const shadowSize = type === 'knight' ? 1.65 : type === 'king' || type === 'queen' ? 1.18 : 1.02;
    const shadowMat = new THREE.MeshBasicMaterial({
      map: shadowTex,
      transparent: true,
      opacity: 0.65,
      depthWrite: false,
    });
    contactShadow = new THREE.Mesh(new THREE.PlaneGeometry(shadowSize, shadowSize), shadowMat);
    contactShadow.rotation.x = -Math.PI * 0.5;
    contactShadow.position.y = 0.012;
    root.add(contactShadow);
  }

  // Articulated body pivot handles seated elevation, kneel drop, stride bounce & subtle torso sway
  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Calibrated chamber monumental stature (~1.31m pawn -> ~2.05m sovereign King) OR exact board scale
  const defaultChamberScale =
    type === 'king'
      ? 1.18
      : type === 'queen'
      ? 1.18
      : type === 'knight'
      ? 1.22
      : type === 'bishop'
      ? 1.16
      : type === 'rook'
      ? 1.18
      : 1.22;
  const scaleFactor = options.scaleOverride ?? defaultChamberScale;

  const tpl = options.templates?.[type];
  let modelRoot: THREE.Object3D;
  let isSculptedGLB = false;
  let skeletal: SkeletalHandles | undefined;

  if (tpl?.scene) {
    isSculptedGLB = true;
    const cloned = cloneSkeleton(tpl.scene);
    cloned.scale.setScalar(scaleFactor);

    const allBones: THREE.Bone[] = [];

    cloned.traverse((obj) => {
      if ((obj as THREE.Bone).isBone) {
        allBones.push(obj as THREE.Bone);
      }
      const mesh = obj as THREE.Mesh;
      if (mesh.isMesh) {
        ensureSculptedGeometryUVs(mesh.geometry);
        if (Array.isArray(mesh.material)) {
          mesh.material = mesh.material.map((m) => pickRoyalGoldSlotMaterial(m?.name ?? '', materials));
        } else {
          mesh.material = pickRoyalGoldSlotMaterial(mesh.material?.name ?? '', materials);
        }
        mesh.castShadow = true;
        mesh.receiveShadow = true;
        mesh.frustumCulled = false;
      }
    });

    bodyPivot.add(cloned);
    modelRoot = cloned;

    // Bind Blender skeletal clips (Idle, Move, Attack)
    const mixer = new THREE.AnimationMixer(cloned);
    const actions: Partial<Record<'Idle' | 'Move' | 'Attack', THREE.AnimationAction>> = {};
    for (const clip of tpl.animations || []) {
      const n = clip.name;
      if (n === 'Idle' || n === 'Move' || n === 'Attack') {
        const act = mixer.clipAction(clip);
        act.setLoop(THREE.LoopRepeat, Infinity);
        actions[n] = act;
      }
    }
    if (actions.Idle) {
      actions.Idle.play();
    }

    skeletal = {
      mixer,
      actions,
      currentClip: actions.Idle ? 'Idle' : null,
      torso: findBone(allBones, ['Torso', 'Rider_Torso', 'Tower_Upper']),
      head: findBone(allBones, ['Head_Crown', 'Head_Mitre', 'Rider_Head', 'Head', 'Battlement_Crown']),
      armL: findBone(allBones, ['Arm.L', 'Rider_Arm.L', 'SiegeArm.L']),
      armR: findBone(allBones, ['Arm.R', 'Rider_Arm.R', 'SiegeArm.R']),
      shoulderL: findBone(allBones, ['Shoulder.L']),
      shoulderR: findBone(allBones, ['Shoulder.R']),
      horseHead: findBone(allBones, ['Horse_Head']),
      horseNeck: findBone(allBones, ['Horse_Neck']),
      weapon: findBone(allBones, [
        'Greatsword_Bone',
        'Mace_Scepter_Bone',
        'Crozier_Bone',
        'Sword_Bone',
        'Lance_Bone',
      ]),
      appliedOffsets: new Map<THREE.Bone, THREE.Vector3>(),
    };
  } else {
    const fallback = buildFallbackRoyalMesh(type, materials);
    fallback.scale.setScalar(scaleFactor);
    bodyPivot.add(fallback);
    modelRoot = fallback;
  }

  // Optional tailored woven-bullion gilded royal cape for chamber dignitaries
  let cape: THREE.Group | undefined;
  if (options.withCape && (type === 'king' || type === 'queen' || type === 'bishop')) {
    cape = buildRoyalMantleCape(type, materials, scaleFactor);
    bodyPivot.add(cape);
  }

  // Optional Spy reconnaissance hood & cloak so the Spy is unmistakable
  let spyCloak: THREE.Group | undefined;
  if (options.isSpy) {
    spyCloak = buildSpyHoodAndCloak(scaleFactor);
    bodyPivot.add(spyCloak);
  }

  // Calibrated scroll / message presentation anchor clearly forward of chest & gauntlets
  const scrollAnchor = new THREE.Group();
  const anchorY = type === 'king' ? 1.12 * scaleFactor : 0.74 * scaleFactor;
  const anchorZ = type === 'king' ? 0.58 * scaleFactor : 0.44 * scaleFactor;
  scrollAnchor.position.set(0, anchorY, anchorZ);
  bodyPivot.add(scrollAnchor);

  // Calibrated seated elevation so sculpted throne & council-chair figures rest solidly on velvet cushions
  const seatYOffset = type === 'king' ? 0.34 : 0.24;
  const seatZOffset = type === 'king' ? 0.16 : 0.1;

  return {
    type,
    root,
    bodyPivot,
    modelRoot,
    cape,
    spyCloak,
    isSpy: Boolean(options.isSpy),
    contactShadow,
    scrollAnchor,
    materials,
    ownsMaterials,
    isSculptedGLB,
    scaleFactor,
    seatYOffset,
    seatZOffset,
    seed,
    skeletal,
  };
}

/**
 * Reverts any procedural bone deltas from the previous frame so AnimationMixer
 * evaluates cleanly without rotational drift, then advances skeletal animation.
 */
function clearProceduralBoneOffsets(skel: SkeletalHandles): void {
  for (const [bone, off] of skel.appliedOffsets.entries()) {
    bone.rotation.x -= off.x;
    bone.rotation.y -= off.y;
    bone.rotation.z -= off.z;
  }
  skel.appliedOffsets.clear();
}

function addBoneOffset(skel: SkeletalHandles, bone: THREE.Bone | undefined, dx: number, dy: number, dz: number): void {
  if (!bone) return;
  bone.rotation.x += dx;
  bone.rotation.y += dy;
  bone.rotation.z += dz;
  const prev = skel.appliedOffsets.get(bone);
  if (prev) {
    prev.x += dx;
    prev.y += dy;
    prev.z += dz;
  } else {
    skel.appliedOffsets.set(bone, new THREE.Vector3(dx, dy, dz));
  }
}

function switchClip(skel: SkeletalHandles, clipName: 'Idle' | 'Move' | 'Attack', timeScale = 1.0): void {
  const target = skel.actions[clipName] ?? skel.actions.Idle;
  if (!target) return;
  target.timeScale = timeScale;
  if (skel.currentClip === clipName) return;

  const prev = skel.currentClip ? skel.actions[skel.currentClip] : undefined;
  target.reset();
  target.enabled = true;
  target.setEffectiveWeight(1);
  target.play();
  if (prev && prev !== target) {
    prev.crossFadeTo(target, 0.28, false);
  }
  skel.currentClip = clipName;
}

/**
 * Advances a character's Blender AnimationMixer cleanly each frame.
 */
export function updateCharacterAnimation(rig: RoyalCharacterRig, dt: number): void {
  if (!rig.skeletal || dt <= 0) return;
  clearProceduralBoneOffsets(rig.skeletal);
  rig.skeletal.mixer.update(dt);
}

/**
 * Applies coordinated skeletal clip selection + drift-free procedural storytelling
 * poses (seated on throne, gripping armrests, rising, kneeling, reading decree,
 * combat command, armored march, and frozen metamorphosis) to any sculpted RoyalCharacterRig.
 */
export function poseRoyalCharacter(
  rig: RoyalCharacterRig,
  pose: RoyalPose,
  time: number,
  progress = 0
): void {
  const s = rig.seed;
  const skel = rig.skeletal;
  if (skel) {
    clearProceduralBoneOffsets(skel);
  }

  const breath = Math.sin(time * 2.0 + s) * 0.022;
  const headLook = Math.sin(time * 0.85 + s * 1.7) * 0.1;

  // Reset root body pivot
  rig.bodyPivot.position.set(0, 0, 0);
  rig.bodyPivot.rotation.set(0, 0, 0);
  if (rig.cape) {
    rig.cape.rotation.set(0.08 + breath * 0.4, 0, 0);
  }
  if (rig.contactShadow) {
    rig.contactShadow.position.set(0, 0.012, 0);
    rig.contactShadow.scale.setScalar(1.0);
  }

  if (pose === 'frozen') {
    if (skel) {
      switchClip(skel, 'Idle', 0.02);
    }
    return;
  }

  if (pose === 'idle') {
    if (skel) {
      switchClip(skel, 'Idle', 0.72);
      addBoneOffset(skel, skel.torso, breath * 0.35, 0, 0);
      addBoneOffset(skel, skel.head, breath * 0.2, headLook * 0.8, 0);
      if (skel.horseHead) {
        addBoneOffset(skel, skel.horseHead, Math.sin(time * 1.4 + s) * 0.09, headLook * 0.5, 0);
        addBoneOffset(skel, skel.horseNeck, Math.sin(time * 1.1 + s) * 0.05, 0, 0);
      }
    } else {
      rig.bodyPivot.position.y = breath * 0.2;
    }
    return;
  }

  if (pose === 'seated') {
    rig.bodyPivot.position.set(0, rig.seatYOffset, rig.seatZOffset);
    if (rig.contactShadow) {
      rig.contactShadow.position.set(0, 0.012, rig.seatZOffset);
      rig.contactShadow.scale.setScalar(0.86);
    }
    if (skel) {
      switchClip(skel, 'Idle', 0.45);
      addBoneOffset(skel, skel.torso, -0.05 + breath * 0.5, 0, 0);
      addBoneOffset(skel, skel.head, 0.04 * Math.sin(time * 1.1 + s), headLook * 1.05, 0);
      addBoneOffset(skel, skel.armL, -0.32, 0.08, 0.14);
      addBoneOffset(skel, skel.armR, -0.32, -0.08, -0.14);
    }
    if (rig.cape) rig.cape.rotation.x = 0.03;
    return;
  }

  if (pose === 'grip_throne') {
    // Match-cut close-up: Sovereign leans decisively forward, gauntlets bracing onto gilded armrests
    const t = Math.max(0, Math.min(1, progress));
    const smooth = t * t * (3 - 2 * t);
    rig.bodyPivot.position.set(0, rig.seatYOffset + smooth * 0.04, rig.seatZOffset + smooth * 0.08);
    rig.bodyPivot.rotation.x = smooth * 0.08;
    if (skel) {
      switchClip(skel, 'Idle', 0.2);
      addBoneOffset(skel, skel.torso, THREE.MathUtils.lerp(-0.04, 0.2, smooth), 0, 0);
      addBoneOffset(skel, skel.head, THREE.MathUtils.lerp(0.14, -0.08, smooth), 0, 0);
      addBoneOffset(skel, skel.armL, THREE.MathUtils.lerp(-0.48, -0.18, smooth), 0.14, THREE.MathUtils.lerp(0.1, 0.26, smooth));
      addBoneOffset(skel, skel.armR, THREE.MathUtils.lerp(-0.48, -0.18, smooth), -0.14, THREE.MathUtils.lerp(-0.1, -0.26, smooth));
    }
    if (rig.cape) rig.cape.rotation.x = 0.08 + smooth * 0.16;
    return;
  }

  if (pose === 'standing_up') {
    // Continuous animated rising off throne or council chair onto the dais/floor
    const t = Math.max(0, Math.min(1, progress));
    const smooth = t * t * (3 - 2 * t);
    const leanPeak = Math.sin(t * Math.PI);

    rig.bodyPivot.position.set(
      0,
      THREE.MathUtils.lerp(rig.seatYOffset, 0.0, smooth) + leanPeak * 0.06,
      THREE.MathUtils.lerp(rig.seatZOffset, 0.44, smooth)
    );
    rig.bodyPivot.rotation.x = leanPeak * 0.11;
    if (rig.contactShadow) {
      rig.contactShadow.position.set(0, 0.012, rig.bodyPivot.position.z);
    }
    if (skel) {
      switchClip(skel, smooth > 0.65 ? 'Attack' : 'Idle', smooth > 0.65 ? 0.35 : 0.6);
      addBoneOffset(skel, skel.torso, leanPeak * 0.26 - smooth * 0.04, 0, 0);
      addBoneOffset(skel, skel.head, -leanPeak * 0.16, 0, 0);
      addBoneOffset(skel, skel.armL, THREE.MathUtils.lerp(-0.28, -0.1, smooth), 0, 0.12);
      addBoneOffset(skel, skel.armR, THREE.MathUtils.lerp(-0.28, -0.52, smooth), 0, -0.14);
      addBoneOffset(skel, skel.weapon, -0.28 * smooth, 0, 0);
    }
    if (rig.cape) rig.cape.rotation.x = 0.12 + leanPeak * 0.28;
    return;
  }

  if (pose === 'kneeling') {
    // Deep reverent royal bow presenting the sealed war decree upward
    const t = Math.max(0, Math.min(1, progress));
    const smooth = t * t * (3 - 2 * t);
    rig.bodyPivot.position.set(0, -0.26 * smooth, 0.08 * smooth);
    rig.bodyPivot.rotation.x = 0.22 * smooth;
    if (skel) {
      switchClip(skel, 'Idle', 0.25);
      addBoneOffset(skel, skel.torso, 0.24 * smooth + breath * 0.2, 0, 0);
      addBoneOffset(skel, skel.head, 0.32 * smooth, 0, 0);
      addBoneOffset(skel, skel.armL, -0.95 * smooth, 0.16 * smooth, 0.08);
      addBoneOffset(skel, skel.armR, -0.95 * smooth, -0.16 * smooth, -0.08);
    }
    return;
  }

  if (pose === 'reading') {
    // Seated King holding the unfolded war decree and lifting his crowned head gravely
    const react = Math.max(0, Math.min(1, progress));
    rig.bodyPivot.position.set(0, rig.seatYOffset, rig.seatZOffset);
    if (skel) {
      switchClip(skel, 'Idle', 0.3);
      addBoneOffset(skel, skel.torso, 0.12 - react * 0.16, 0, 0);
      addBoneOffset(
        skel,
        skel.head,
        0.24 - react * 0.26,
        Math.sin(time * 2.2) * 0.07 * (1 - react * 0.65),
        0
      );
      addBoneOffset(skel, skel.armL, -0.78, 0.22, 0.1);
      addBoneOffset(skel, skel.armR, -0.78, -0.22, -0.1);
    }
    if (rig.cape) rig.cape.rotation.x = 0.05;
    return;
  }

  if (pose === 'ready') {
    // Commanding battle readiness (warhorse rears slightly; commanders draw weapons)
    const t = Math.max(0, Math.min(1, progress));
    const smooth = t * t * (3 - 2 * t);
    rig.bodyPivot.position.y = breath * 0.25;
    rig.bodyPivot.rotation.y = -0.12 * smooth;
    if (rig.type === 'knight') {
      // Armored warhorse dramatic battle-ready toss
      rig.bodyPivot.rotation.x = -0.08 * Math.sin(smooth * Math.PI);
    }
    if (skel) {
      switchClip(skel, 'Attack', 0.45);
      addBoneOffset(skel, skel.torso, -0.06 * smooth, -0.1 * smooth, 0);
      addBoneOffset(skel, skel.head, -0.04 * smooth, 0.12 * smooth, 0);
      addBoneOffset(skel, skel.armR, -0.58 * smooth, -0.12 * smooth, -0.22 * smooth);
      addBoneOffset(skel, skel.armL, -0.35 * smooth, 0.18 * smooth, 0.16 * smooth);
      if (skel.horseHead) {
        addBoneOffset(skel, skel.horseHead, -0.26 * smooth + Math.sin(time * 3.0) * 0.06, 0, 0);
        addBoneOffset(skel, skel.horseNeck, -0.18 * smooth, 0, 0);
      }
    }
    if (rig.cape) rig.cape.rotation.x = 0.16 + smooth * 0.12;
    return;
  }

  if (pose === 'salute') {
    const t = Math.max(0, Math.min(1, progress));
    const smooth = t * t * (3 - 2 * t);
    rig.bodyPivot.position.y = breath * 0.2;
    if (skel) {
      switchClip(skel, 'Idle', 0.35);
      addBoneOffset(skel, skel.torso, -0.06 * smooth, 0, 0);
      addBoneOffset(skel, skel.armR, -1.05 * smooth, 0.18 * smooth, -0.14 * smooth);
      addBoneOffset(skel, skel.armL, -0.2 * smooth, 0, 0.12);
      addBoneOffset(skel, skel.weapon, -0.32 * smooth, 0, 0);
    }
    return;
  }

  if (pose === 'writing') {
    // Character leans intently forward at desk or ledge inscribing dispatch with right arm sweep
    const writeWave = Math.sin(time * 7.5 + s) * 0.08;
    const writeSweep = Math.cos(time * 4.2 + s) * 0.05;
    rig.bodyPivot.position.set(0, rig.type === 'king' ? rig.seatYOffset * 0.4 : 0, 0.04);
    rig.bodyPivot.rotation.x = 0.08;
    if (skel) {
      switchClip(skel, 'Idle', 0.28);
      addBoneOffset(skel, skel.torso, 0.2, 0.04, 0);
      addBoneOffset(skel, skel.head, 0.26, writeSweep * 0.5, 0);
      addBoneOffset(skel, skel.armL, -0.62, 0.2, 0.12);
      addBoneOffset(skel, skel.armR, -0.78 + writeWave, -0.18 + writeSweep, -0.14);
    }
    return;
  }

  if (pose === 'inspect_leg') {
    // Soldier / Spy extending forearm gently to examine or untie message from carrier pigeon's leg
    const t = Math.max(0, Math.min(1, progress));
    rig.bodyPivot.position.y = breath * 0.18;
    if (skel) {
      switchClip(skel, 'Idle', 0.32);
      addBoneOffset(skel, skel.torso, 0.1, 0, 0);
      addBoneOffset(skel, skel.head, 0.16, Math.sin(time * 1.8) * 0.05, 0);
      addBoneOffset(skel, skel.armL, -0.84, 0.22, 0.12);
      addBoneOffset(skel, skel.armR, -0.86 - t * 0.12, -0.22, -0.1);
    }
    return;
  }

  if (pose === 'kneel_receive') {
    // Formal royal knighting kneel: deep drop, upright noble head lifting to receive Knighthood
    const t = Math.max(0, Math.min(1, progress));
    const smooth = t * t * (3 - 2 * t);
    rig.bodyPivot.position.set(0, -0.3 * smooth, 0.06 * smooth);
    rig.bodyPivot.rotation.x = 0.12 * smooth;
    if (skel) {
      switchClip(skel, 'Idle', 0.22);
      addBoneOffset(skel, skel.torso, 0.18 * smooth, 0, 0);
      addBoneOffset(skel, skel.head, THREE.MathUtils.lerp(0.28, -0.06, smooth), 0, 0);
      addBoneOffset(skel, skel.armL, -0.35 * smooth, 0.12, 0.16);
      addBoneOffset(skel, skel.armR, -0.65 * smooth, -0.12, -0.12);
    }
    return;
  }

  if (pose === 'handshake') {
    // Dignified ceasefire handshake: both representatives lean subtly forward & clasp right gauntlets
    const t = Math.max(0, Math.min(1, progress));
    const clasp = Math.sin(Math.min(1, t * 1.1) * Math.PI * 0.5);
    const pulse = Math.sin(time * 4.5) * 0.03 * clasp;
    rig.bodyPivot.position.y = breath * 0.12;
    rig.bodyPivot.rotation.x = 0.06 * clasp;
    if (skel) {
      switchClip(skel, 'Idle', 0.25);
      addBoneOffset(skel, skel.torso, 0.1 * clasp, -0.08 * clasp, 0);
      addBoneOffset(skel, skel.head, 0.06 * clasp, 0, 0);
      addBoneOffset(skel, skel.armR, -0.98 * clasp + pulse, 0.18 * clasp, -0.08 * clasp);
      addBoneOffset(skel, skel.armL, -0.16, 0.08, 0.14);
    }
    return;
  }

  if (pose === 'fallen') {
    // Fallen casualty monument resting respectfully upon the ceasefire battlefield
    rig.bodyPivot.position.set(0, 0.12, 0);
    rig.bodyPivot.rotation.set(Math.PI * 0.44, s * 0.4, Math.PI * 0.12);
    if (skel) {
      switchClip(skel, 'Idle', 0.02);
    }
    if (rig.contactShadow) {
      rig.contactShadow.scale.set(1.35, 1.8, 1);
    }
    return;
  }

  if (pose === 'marching') {
    // Disciplined heavy armored march driving real Blender 'Move' clip + rhythmic gait cadence
    const freq = 5.4;
    const phase = time * freq + s * 0.9;
    const stride = Math.sin(phase);
    const bounce = Math.abs(Math.cos(phase)) * (rig.type === 'knight' ? 0.062 : 0.042);

    rig.bodyPivot.position.y = bounce;
    rig.bodyPivot.rotation.y = stride * 0.05;
    rig.bodyPivot.rotation.z = stride * 0.025;
    rig.bodyPivot.rotation.x = rig.type === 'knight' ? 0.03 + Math.sin(phase * 2) * 0.025 : 0.045;

    if (skel) {
      switchClip(skel, 'Move', rig.type === 'knight' ? 1.25 : 1.08);
      addBoneOffset(skel, skel.torso, 0.05, -stride * 0.07, 0);
      if (skel.horseHead) {
        addBoneOffset(skel, skel.horseHead, Math.sin(phase * 2) * 0.09, 0, 0);
      }
    }

    if (rig.cape) {
      rig.cape.rotation.x = 0.28 + Math.sin(phase * 2) * 0.1;
    }
  }
}
