import * as THREE from 'three';

export type TogBannerVariant = 'throne' | 'pillar' | 'battlefield' | 'gallery';

export interface TogBannerRig {
  root: THREE.Group;
  clothMesh: THREE.Mesh;
  emblemMesh: THREE.Mesh;
  goldHighlightUniform: { value: number };
  update: (elapsed: number) => void;
  setHighlightBoost: (boost: number) => void;
}

export interface TogBannerOptions {
  variant?: TogBannerVariant;
  width?: number;
  height?: number;
  windAmplitude?: number;
  phase?: number;
  withStandPole?: boolean;
  doubleSidedEmblem?: boolean;
  maxAniso?: number;
}

export interface CarvedTogEmblemOptions {
  style?: 'stone' | 'plaque' | 'pillar';
  scale?: number;
  withBackingPlaque?: boolean;
  withWordmarkBar?: boolean;
  maxAniso?: number;
}

export interface TogCarpetCrestOptions {
  width?: number;
  height?: number;
  style?: 'charcoal' | 'crimson' | 'eldorado';
  maxAniso?: number;
}

export interface TogFloorInlayOptions {
  width?: number;
  height?: number;
  variant?: 'medallion' | 'threshold';
  maxAniso?: number;
}

export interface WovenRunnerOptions {
  repeatY?: number;
  maxAniso?: number;
  accentStyle?: 'eldorado' | 'obsidian';
}

interface CachedTogAssetMaps {
  emblemAlbedo: THREE.Texture;
  emblemMetalness: THREE.Texture;
  emblemRoughness: THREE.Texture;
  emblemBump: THREE.Texture;
  velvetAlbedo: THREE.CanvasTexture;
  velvetNormal: THREE.CanvasTexture;
  velvetRoughness: THREE.CanvasTexture;
  brushedMetalRoughness: THREE.CanvasTexture;
  brushedMetalBump: THREE.CanvasTexture;
}

let cachedAssetMaps: CachedTogAssetMaps | null = null;
const activeBannerRigUpdates: Array<(elapsed: number) => void> = [];

function createBrushedMetalMaps(maxAniso: number): {
  roughness: THREE.CanvasTexture;
  bump: THREE.CanvasTexture;
} {
  const w = 256;
  const h = 256;
  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  rCtx.fillStyle = 'rgb(74,74,74)';
  rCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = 'rgb(128,128,128)';
  bCtx.fillRect(0, 0, w, h);

  let seed = 48271;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let y = 0; y < h; y++) {
    const streak = Math.floor((rand() - 0.5) * 34);
    const rv = Math.max(38, Math.min(130, 72 + streak));
    const bv = Math.max(96, Math.min(164, 128 + streak));
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(0, y, w, 1);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(0, y, w, 1);

    // Subtle micro-scratches for realistic brushed aluminum/silver reflections
    if (rand() > 0.65) {
      const sx = rand() * w;
      const sw = 24 + rand() * 90;
      rCtx.fillStyle = 'rgba(255,255,255,0.08)';
      rCtx.fillRect(sx, y, sw, 1);
    }
  }

  const roughness = new THREE.CanvasTexture(roughCanvas);
  roughness.wrapS = THREE.RepeatWrapping;
  roughness.wrapT = THREE.RepeatWrapping;
  roughness.repeat.set(2, 2);
  roughness.anisotropy = maxAniso;

  const bump = new THREE.CanvasTexture(bumpCanvas);
  bump.wrapS = THREE.RepeatWrapping;
  bump.wrapT = THREE.RepeatWrapping;
  bump.repeat.set(2, 2);
  bump.anisotropy = maxAniso;

  return { roughness, bump };
}

function createBlackVelvetBannerMaps(maxAniso: number): {
  albedo: THREE.CanvasTexture;
  normal: THREE.CanvasTexture;
  roughness: THREE.CanvasTexture;
} {
  const w = 512;
  const h = 896;

  const cAlbedo = document.createElement('canvas');
  cAlbedo.width = w;
  cAlbedo.height = h;
  const ctx = cAlbedo.getContext('2d')!;

  const cNormal = document.createElement('canvas');
  cNormal.width = w;
  cNormal.height = h;
  const nCtx = cNormal.getContext('2d')!;

  const cRough = document.createElement('canvas');
  cRough.width = w;
  cRough.height = h;
  const rCtx = cRough.getContext('2d')!;

  // Rich obsidian-graphite black velvet base gradient (subtle top-to-bottom depth)
  const bgGrad = ctx.createLinearGradient(0, 0, 0, h);
  bgGrad.addColorStop(0, '#0f1015');
  bgGrad.addColorStop(0.42, '#0a0b0f');
  bgGrad.addColorStop(1, '#07080b');
  ctx.fillStyle = bgGrad;
  ctx.fillRect(0, 0, w, h);

  // Neutral normal & matte velvet roughness base
  nCtx.fillStyle = 'rgb(128,128,255)';
  nCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = 'rgb(228,228,228)';
  rCtx.fillRect(0, 0, w, h);

  // Fine woven velvet twill grain + subtle vertical drapery pleats
  for (let x = 0; x < w; x += 2) {
    const fold = Math.sin((x / w) * Math.PI * 10) * 0.5 + Math.cos((x / w) * Math.PI * 6) * 0.35;
    const edgeMask = Math.min(1, Math.min(x, w - x) / 64);
    const shade = Math.round(fold * 10 * edgeMask);
    if (shade !== 0) {
      ctx.fillStyle = shade > 0 ? `rgba(255,255,255,${shade / 380})` : `rgba(0,0,0,${-shade / 180})`;
      ctx.fillRect(x, 0, 2, h);
    }
    const nx = Math.max(96, Math.min(160, Math.round(128 + Math.cos((x / w) * Math.PI * 10) * 18 * edgeMask)));
    nCtx.fillStyle = `rgb(${nx},128,252)`;
    nCtx.fillRect(x, 0, 2, h);
  }

  // Micro cross-hatch fabric weave
  ctx.fillStyle = 'rgba(255,255,255,0.018)';
  for (let y = 0; y < h; y += 4) {
    ctx.fillRect(0, y, w, 1);
  }
  ctx.fillStyle = 'rgba(255,255,255,0.014)';
  for (let x = 0; x < w; x += 4) {
    ctx.fillRect(x, 0, 1, h);
  }

  // Subtle dark-graphite medallion frame behind the emblem center so silver/gold reads cleanly
  const cx = w * 0.5;
  const cy = h * 0.41;
  const rad = ctx.createRadialGradient(cx, cy, 24, cx, cy, 195);
  rad.addColorStop(0, 'rgba(32, 35, 44, 0.34)');
  rad.addColorStop(0.65, 'rgba(20, 22, 28, 0.16)');
  rad.addColorStop(1, 'rgba(10, 11, 15, 0)');
  ctx.fillStyle = rad;
  ctx.fillRect(0, 0, w, h);

  // Ornamental gold & brushed-silver triple royal border
  const drawMetallicBorder = (
    inset: number,
    lineW: number,
    stroke: string,
    roughByte: number,
    dash?: number[]
  ) => {
    const bw = w - inset * 2;
    const bh = h - inset * 2;
    ctx.save();
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    if (dash) ctx.setLineDash(dash);
    ctx.strokeRect(inset, inset, bw, bh);
    ctx.restore();

    rCtx.save();
    rCtx.strokeStyle = `rgb(${roughByte},${roughByte},${roughByte})`;
    rCtx.lineWidth = lineW + 2;
    rCtx.strokeRect(inset, inset, bw, bh);
    rCtx.restore();

    nCtx.save();
    nCtx.strokeStyle = 'rgb(142,142,255)';
    nCtx.lineWidth = lineW + 1;
    nCtx.strokeRect(inset, inset, bw, bh);
    nCtx.restore();
  };

  // Outer antique gold frame + inner satin silver stitch line + inner gold filigree frame
  drawMetallicBorder(16, 6, '#c79b3e', 62);
  drawMetallicBorder(28, 2, '#b9c0cc', 86, [8, 6]);
  drawMetallicBorder(38, 3.5, '#e0ba5c', 56);

  // Corner royal heraldic diamond flourishes
  const corners = [
    [38, 38],
    [w - 38, 38],
    [38, h - 38],
    [w - 38, h - 38],
  ];
  for (const [kx, ky] of corners) {
    ctx.save();
    ctx.translate(kx, ky);
    ctx.fillStyle = '#d9b152';
    ctx.beginPath();
    ctx.moveTo(0, -14);
    ctx.lineTo(14, 0);
    ctx.lineTo(0, 14);
    ctx.lineTo(-14, 0);
    ctx.closePath();
    ctx.fill();
    ctx.fillStyle = '#15171d';
    ctx.beginPath();
    ctx.moveTo(0, -6);
    ctx.lineTo(6, 0);
    ctx.lineTo(0, 6);
    ctx.lineTo(-6, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    rCtx.fillStyle = 'rgb(58,58,58)';
    rCtx.fillRect(kx - 14, ky - 14, 28, 28);
  }

  // Lower royal chevron border accent & subtle stitched fringe line
  ctx.strokeStyle = '#c59b3f';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(56, h - 98);
  ctx.lineTo(w * 0.5, h - 62);
  ctx.lineTo(w - 56, h - 98);
  ctx.stroke();

  ctx.strokeStyle = 'rgba(218, 190, 118, 0.72)';
  ctx.lineWidth = 2;
  for (let x = 26; x <= w - 26; x += 9) {
    ctx.beginPath();
    ctx.moveTo(x, h - 18);
    ctx.lineTo(x, h - 3);
    ctx.stroke();
  }

  const albedo = new THREE.CanvasTexture(cAlbedo);
  albedo.colorSpace = THREE.SRGBColorSpace;
  albedo.anisotropy = maxAniso;

  const normal = new THREE.CanvasTexture(cNormal);
  normal.anisotropy = maxAniso;

  const roughness = new THREE.CanvasTexture(cRough);
  roughness.anisotropy = maxAniso;

  return { albedo, normal, roughness };
}

function getTogAssetMaps(maxAniso = 4): CachedTogAssetMaps {
  if (cachedAssetMaps) return cachedAssetMaps;

  const loader = new THREE.TextureLoader();
  const configureTex = (path: string, srgb: boolean): THREE.Texture => {
    const tex = loader.load(path);
    tex.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace;
    tex.anisotropy = maxAniso;
    tex.wrapS = THREE.ClampToEdgeWrapping;
    tex.wrapT = THREE.ClampToEdgeWrapping;
    return tex;
  };

  const velvet = createBlackVelvetBannerMaps(maxAniso);
  const brushed = createBrushedMetalMaps(maxAniso);

  cachedAssetMaps = {
    emblemAlbedo: configureTex('/assets/tog_emblem_albedo.png', true),
    emblemMetalness: configureTex('/assets/tog_emblem_metalness.png', false),
    emblemRoughness: configureTex('/assets/tog_emblem_roughness.png', false),
    emblemBump: configureTex('/assets/tog_emblem_bump.png', false),
    velvetAlbedo: velvet.albedo,
    velvetNormal: velvet.normal,
    velvetRoughness: velvet.roughness,
    brushedMetalRoughness: brushed.roughness,
    brushedMetalBump: brushed.bump,
  };

  return cachedAssetMaps;
}

/**
 * Injects smooth airflow cloth simulation into MeshPhysicalMaterial while stabilizing the
 * center emblem UV region so the TØG monogram and wordmark never stretch or distort unreadably.
 */
function applyRoyalClothWindShader(
  material: THREE.MeshPhysicalMaterial,
  uniforms: {
    uTime: { value: number };
    uWindAmp: { value: number };
    uPhase: { value: number };
    uEmblemStab: { value: number };
  },
  cacheKey: string
): void {
  material.customProgramCacheKey = () => cacheKey;
  material.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uniforms.uTime;
    shader.uniforms.uWindAmp = uniforms.uWindAmp;
    shader.uniforms.uPhase = uniforms.uPhase;
    shader.uniforms.uEmblemStab = uniforms.uEmblemStab;

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uWindAmp;
      uniform float uPhase;
      uniform float uEmblemStab;

      float togClothOffset(vec2 uvCoord) {
        // Pinned rigidly at top suspension rod (uv.y = 1.0)
        float hang = clamp(1.0 - uvCoord.y, 0.0, 1.0);
        float hangCurve = pow(hang, 1.28);

        // Attenuate inner wave distortion across centered emblem area so TØG remains crisp & legible
        float dx = abs(uvCoord.x - 0.5);
        float dy = abs(uvCoord.y - 0.58);
        float emblemBox = (1.0 - smoothstep(0.18, 0.44, dx)) * (1.0 - smoothstep(0.14, 0.34, dy));
        float waveFreedom = mix(1.0, 0.24, emblemBox * uEmblemStab);

        float t = uTime + uPhase;
        float primarySway = sin(t * 1.45 - hang * 3.1 + uvCoord.x * 2.2) * 0.65;
        float ripple = sin(t * 2.85 - hang * 6.4 + uvCoord.x * 5.2) * 0.24;
        float flutter = cos(t * 4.2 - hang * 9.5) * 0.11 * pow(hang, 2.0);
        return (primarySway + ripple + flutter) * hangCurve * uWindAmp * waveFreedom;
      }
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <beginnormal_vertex>',
      `
      #include <beginnormal_vertex>
      float togDz = togClothOffset(uv);
      float togDzDx = (togClothOffset(uv + vec2(0.02, 0.0)) - togDz) / 0.02;
      float togDzDy = (togClothOffset(uv + vec2(0.0, 0.02)) - togDz) / 0.02;
      objectNormal = normalize(objectNormal + vec3(-togDzDx * 0.32, -togDzDy * 0.22, 0.0));
      `
    );

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      transformed.z += togClothOffset(uv);
      `
    );
  };
}

/**
 * Constructs an animated heavy black velvet TØG royal banner with metallic gold/silver borders,
 * hardware suspension crossbar, weighted gold lower hem, and crisp PBR emblem embroidery layer.
 */
export function createTogRoyalBanner(options: TogBannerOptions = {}): TogBannerRig {
  const variant = options.variant ?? 'pillar';
  const maxAniso = options.maxAniso ?? 4;
  const maps = getTogAssetMaps(maxAniso);

  const defaults: Record<TogBannerVariant, { w: number; h: number; wind: number }> = {
    throne: { w: 2.95, h: 4.95, wind: 0.045 },
    pillar: { w: 1.18, h: 3.55, wind: 0.068 },
    battlefield: { w: 0.68, h: 1.32, wind: 0.052 },
    gallery: { w: 1.78, h: 2.24, wind: 0.036 },
  };
  const d = defaults[variant];
  const width = options.width ?? d.w;
  const height = options.height ?? d.h;
  const windAmplitude = options.windAmplitude ?? d.wind;
  const phase = options.phase ?? 0;

  const root = new THREE.Group();
  root.name = `TogRoyalBanner_${variant}`;

  const uTime = { value: 0 };
  const uWindAmp = { value: windAmplitude };
  const uPhase = { value: phase };
  const goldHighlightUniform = { value: 0 };

  // Forged El Dorado Gold (70%) & Brushed Silver (30%) hanging hardware
  const rodMat = new THREE.MeshPhysicalMaterial({
    color: 0xe6be53,
    roughness: 0.20,
    metalness: 0.95,
    clearcoat: 0.55,
  });
  const silverHardwareMat = new THREE.MeshPhysicalMaterial({
    color: 0xd4dce8,
    roughness: 0.22,
    metalness: 0.93,
    clearcoat: 0.45,
  });

  // Top suspension crossbar with turned royal finials
  const rodLen = width + (variant === 'battlefield' ? 0.14 : 0.24);
  const topRod = new THREE.Mesh(new THREE.CylinderGeometry(0.026, 0.026, rodLen, 12), rodMat);
  topRod.rotation.z = Math.PI * 0.5;
  topRod.castShadow = true;
  root.add(topRod);

  for (const sx of [-1, 1]) {
    const finial = new THREE.Mesh(new THREE.OctahedronGeometry(0.052, 1), silverHardwareMat);
    finial.scale.set(1.25, 0.9, 0.9);
    finial.position.set(sx * (rodLen * 0.5 + 0.02), 0, 0);
    root.add(finial);
  }

  // Optional freestanding royal lance standard for battlefield flanking banners
  if (options.withStandPole) {
    const poleH = height + 0.95;
    const pole = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.032, poleH, 12), silverHardwareMat);
    pole.position.set(0, -poleH * 0.5 + 0.14, -0.045);
    pole.castShadow = true;
    root.add(pole);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.23, 0.12, 16), rodMat);
    plinth.position.set(0, -poleH + 0.2, -0.045);
    root.add(plinth);

    const plinthSilverRing = new THREE.Mesh(new THREE.CylinderGeometry(0.19, 0.20, 0.04, 16), silverHardwareMat);
    plinthSilverRing.position.set(0, -poleH + 0.26, -0.045);
    root.add(plinthSilverRing);

    const collar = new THREE.Mesh(new THREE.CylinderGeometry(0.044, 0.044, 0.09, 12), rodMat);
    collar.position.set(0, 0.04, -0.045);
    root.add(collar);

    const spear = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.20, 6), rodMat);
    spear.position.set(0, 0.23, -0.045);
    root.add(spear);
  }

  // Heavy black velvet cloth geometry (pinned at y = 0, hanging down to -height)
  const segX = 20;
  const segY = 30;
  const clothGeo = new THREE.PlaneGeometry(width, height, segX, segY);
  clothGeo.translate(0, -height * 0.5, 0);

  const clothMat = new THREE.MeshPhysicalMaterial({
    map: maps.velvetAlbedo,
    normalMap: maps.velvetNormal,
    normalScale: new THREE.Vector2(0.55, 0.55),
    roughnessMap: maps.velvetRoughness,
    roughness: 0.92,
    metalness: 0.14,
    sheen: 0.92,
    sheenColor: new THREE.Color(0x454b5a),
    sheenRoughness: 0.48,
    side: THREE.DoubleSide,
  });
  applyRoyalClothWindShader(
    clothMat,
    { uTime, uWindAmp, uPhase, uEmblemStab: { value: 1.0 } },
    'tog_velvet_cloth_v1'
  );

  const clothMesh = new THREE.Mesh(clothGeo, clothMat);
  clothMesh.castShadow = true;
  clothMesh.receiveShadow = true;
  root.add(clothMesh);

  // Precision-matched embroidered TØG emblem layer (high-metalness silver + gold swoosh)
  // Built at exact banner aspect or fitted cleanly inside the inner gold border
  const emblemW = width * 0.86;
  // Emblem PNG is 1260x656 (aspect ~ 1.92:1); size height cleanly to fit inside upper-center crest
  const emblemH = Math.min(height * 0.56, emblemW / 1.92);
  const emblemGeo = new THREE.PlaneGeometry(emblemW, emblemH, 16, 14);
  const emblemCenterY = -height * 0.41;
  emblemGeo.translate(0, emblemCenterY, 0.012);

  // Align emblem vertex UVs for cloth displacement so the wind ripple stays synchronized,
  // while keeping texture sampling UVs [0..1] intact! We drive shader wave with cloth-space factor:
  const emblemMat = new THREE.MeshPhysicalMaterial({
    map: maps.emblemAlbedo,
    metalnessMap: maps.emblemMetalness,
    roughnessMap: maps.emblemRoughness,
    bumpMap: maps.emblemBump,
    bumpScale: 0.018,
    metalness: 0.72,
    roughness: 0.28,
    clearcoat: 0.45,
    clearcoatRoughness: 0.24,
    emissive: new THREE.Color(0xe6cf9a),
    emissiveMap: maps.emblemAlbedo,
    emissiveIntensity: 0.30,
    transparent: true,
    alphaTest: 0.05,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1,
    side: THREE.FrontSide,
  });

  // Synchronized subtle displacement mapped from world Y height on the banner
  emblemMat.customProgramCacheKey = () => 'tog_emblem_embroidery_v1';
  emblemMat.onBeforeCompile = (shader) => {
    shader.uniforms.uTime = uTime;
    shader.uniforms.uWindAmp = uWindAmp;
    shader.uniforms.uPhase = uPhase;
    shader.uniforms.uBannerH = { value: height };
    shader.uniforms.uBannerW = { value: width };

    shader.vertexShader =
      `
      uniform float uTime;
      uniform float uWindAmp;
      uniform float uPhase;
      uniform float uBannerH;
      uniform float uBannerW;

      float togEmblemClothOffset(vec3 pos) {
        float bannerUvY = clamp(1.0 + pos.y / max(0.1, uBannerH), 0.0, 1.0);
        float bannerUvX = clamp(pos.x / max(0.1, uBannerW) + 0.5, 0.0, 1.0);
        float hang = clamp(1.0 - bannerUvY, 0.0, 1.0);
        float hangCurve = pow(hang, 1.28);

        float dx = abs(bannerUvX - 0.5);
        float dy = abs(bannerUvY - 0.58);
        float emblemBox = (1.0 - smoothstep(0.18, 0.44, dx)) * (1.0 - smoothstep(0.14, 0.34, dy));
        float waveFreedom = mix(1.0, 0.24, emblemBox);

        float t = uTime + uPhase;
        float primarySway = sin(t * 1.45 - hang * 3.1 + bannerUvX * 2.2) * 0.65;
        float ripple = sin(t * 2.85 - hang * 6.4 + bannerUvX * 5.2) * 0.24;
        float flutter = cos(t * 4.2 - hang * 9.5) * 0.11 * pow(hang, 2.0);
        return (primarySway + ripple + flutter) * hangCurve * uWindAmp * waveFreedom;
      }
      ` + shader.vertexShader;

    shader.vertexShader = shader.vertexShader.replace(
      '#include <begin_vertex>',
      `
      #include <begin_vertex>
      transformed.z += togEmblemClothOffset(position);
      `
    );
  };

  const emblemMesh = new THREE.Mesh(emblemGeo, emblemMat);
  emblemMesh.renderOrder = 2;
  root.add(emblemMesh);

  if (options.doubleSidedEmblem) {
    // Rotate around origin FIRST so the -Z face sits cleanly behind the cloth at z = -0.014,
    // facing -Z without mirroring, while still tracking the exact cloth wave offset.
    const backEmblemGeo = new THREE.PlaneGeometry(emblemW, emblemH, 16, 14);
    backEmblemGeo.rotateY(Math.PI);
    backEmblemGeo.translate(0, emblemCenterY, -0.014);
    const backEmblemMesh = new THREE.Mesh(backEmblemGeo, emblemMat);
    backEmblemMesh.renderOrder = 2;
    root.add(backEmblemMesh);
  }

  // Weighted lower hem gold bar (moves in sync with bottom edge sway)
  const hemBar = new THREE.Mesh(
    new THREE.BoxGeometry(width + 0.04, 0.055, 0.036),
    rodMat
  );
  hemBar.position.set(0, -height + 0.028, 0);
  root.add(hemBar);

  const update = (elapsed: number) => {
    uTime.value = elapsed;
    const t = elapsed + phase;
    const hemSway =
      (Math.sin(t * 1.45 - 3.1 + 1.1) * 0.65 +
        Math.sin(t * 2.85 - 6.4 + 2.6) * 0.24 +
        Math.cos(t * 4.2 - 9.5) * 0.11) *
      windAmplitude;
    hemBar.position.z = hemSway;
    emblemMat.emissiveIntensity = 0.30 + goldHighlightUniform.value * 0.55;
  };

  const setHighlightBoost = (boost: number) => {
    goldHighlightUniform.value = Math.max(0, Math.min(1, boost));
  };

  activeBannerRigUpdates.push(update);

  return {
    root,
    clothMesh,
    emblemMesh,
    goldHighlightUniform,
    update,
    setHighlightBoost,
  };
}

/**
 * Helper to create rounded-corner stadium rectangle paths for the geometric TØG shapes.
 */
function addRoundedRectPath(
  path: THREE.Path,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
): void {
  const rad = Math.min(r, w * 0.49, h * 0.49);
  path.moveTo(x + rad, y);
  path.lineTo(x + w - rad, y);
  path.quadraticCurveTo(x + w, y, x + w, y + rad);
  path.lineTo(x + w, y + h - rad);
  path.quadraticCurveTo(x + w, y + h, x + w - rad, y + h);
  path.lineTo(x + rad, y + h);
  path.quadraticCurveTo(x, y + h, x, y + h - rad);
  path.lineTo(x, y + rad);
  path.quadraticCurveTo(x, y, x + rad, y);
}

/**
 * Builds genuine 3D bevelled & extruded architectural relief geometry matching the official
 * TheOrionGD (TØG) emblem: brushed-silver TØG lettering, diagonal gold Ø slash, sweeping 3D
 * gold orbital ring, and recessed obsidian-graphite / stone heraldic plaque.
 */
export function createCarvedTogEmblem3D(options: CarvedTogEmblemOptions = {}): THREE.Group {
  const style = options.style ?? 'stone';
  const scale = options.scale ?? 1.0;
  const withBacking = options.withBackingPlaque !== false;
  const withWordmark = options.withWordmarkBar !== false;
  const maxAniso = options.maxAniso ?? 4;
  const maps = getTogAssetMaps(maxAniso);

  const root = new THREE.Group();
  root.name = `TogCarvedEmblem3D_${style}`;
  root.scale.setScalar(scale);

  // Authentic TØG PBR Metal & El Dorado Gold/Silver Plaque Materials
  const brushedSilverMat = new THREE.MeshPhysicalMaterial({
    color: 0xeaf0f8,
    roughnessMap: maps.brushedMetalRoughness,
    bumpMap: maps.brushedMetalBump,
    bumpScale: 0.008,
    metalness: 0.92,
    roughness: 0.18,
    clearcoat: 0.65,
    clearcoatRoughness: 0.14,
    emissive: new THREE.Color(0x232934),
    emissiveIntensity: 0.22,
    envMapIntensity: 1.75,
  });

  const polishedGoldMat = new THREE.MeshPhysicalMaterial({
    color: 0xf2c852,
    roughnessMap: maps.brushedMetalRoughness,
    metalness: 0.96,
    roughness: 0.14,
    clearcoat: 0.80,
    clearcoatRoughness: 0.10,
    emissive: new THREE.Color(0x3a2a08),
    emissiveIntensity: 0.18,
    envMapIntensity: 1.85,
  });

  const antiqueGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd1a23c,
    metalness: 0.90,
    roughness: 0.26,
  });

  const backingColor = style === 'stone' ? 0x111319 : style === 'pillar' ? 0x0d0f15 : 0x0b0c11;
  const plaqueMat = new THREE.MeshStandardMaterial({
    color: backingColor,
    roughness: 0.42,
    metalness: 0.34,
  });

  const stoneBezelMat = new THREE.MeshStandardMaterial({
    color: style === 'stone' ? 0xd6deea : 0xd8b14c,
    roughness: 0.24,
    metalness: 0.88,
  });

  // 1. Recessed Architectural Plaque & Bevelled Molding Frame
  if (withBacking) {
    const frameShape = new THREE.Shape();
    addRoundedRectPath(frameShape, -1.52, -0.56, 3.04, 1.12, 0.14);
    const frameGeo = new THREE.ExtrudeGeometry(frameShape, {
      depth: 0.045,
      bevelEnabled: true,
      bevelThickness: 0.022,
      bevelSize: 0.02,
      bevelSegments: 2,
    });
    const frameMesh = new THREE.Mesh(frameGeo, style === 'stone' ? stoneBezelMat : antiqueGoldMat);
    frameMesh.castShadow = true;
    frameMesh.receiveShadow = true;
    root.add(frameMesh);

    const insetShape = new THREE.Shape();
    addRoundedRectPath(insetShape, -1.42, -0.47, 2.84, 0.94, 0.1);
    const insetGeo = new THREE.ExtrudeGeometry(insetShape, {
      depth: 0.022,
      bevelEnabled: true,
      bevelThickness: 0.008,
      bevelSize: 0.008,
      bevelSegments: 1,
    });
    const insetMesh = new THREE.Mesh(insetGeo, plaqueMat);
    insetMesh.position.z = 0.036;
    insetMesh.receiveShadow = true;
    root.add(insetMesh);

    // Fine inlaid gold inner trim line
    const trimShape = new THREE.Shape();
    addRoundedRectPath(trimShape, -1.46, -0.505, 2.92, 1.01, 0.11);
    const trimHole = new THREE.Path();
    addRoundedRectPath(trimHole, -1.425, -0.475, 2.85, 0.95, 0.095);
    trimShape.holes.push(trimHole);
    const trimGeo = new THREE.ExtrudeGeometry(trimShape, { depth: 0.018, bevelEnabled: false });
    const trimMesh = new THREE.Mesh(trimGeo, antiqueGoldMat);
    trimMesh.position.z = 0.048;
    root.add(trimMesh);
  }

  const baseZ = withBacking ? 0.056 : 0.0;
  const letterExtrude = {
    depth: 0.052,
    bevelEnabled: true,
    bevelThickness: 0.014,
    bevelSize: 0.011,
    bevelSegments: 3,
  };

  const emblemContainer = new THREE.Group();
  emblemContainer.position.set(0, withWordmark ? 0.06 : 0.0, baseZ);
  root.add(emblemContainer);

  // 2. Brushed-Silver "T" (wide overhanging slanted top bar + solid geometric stem)
  const tShape = new THREE.Shape();
  tShape.moveTo(-1.12, 0.13);
  tShape.lineTo(-1.05, 0.25);
  tShape.lineTo(-0.49, 0.25);
  tShape.lineTo(-0.55, 0.13);
  tShape.lineTo(-0.75, 0.13);
  tShape.lineTo(-0.75, -0.24);
  tShape.lineTo(-0.91, -0.24);
  tShape.lineTo(-0.91, 0.13);
  tShape.closePath();

  const tMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(tShape, letterExtrude), brushedSilverMat);
  tMesh.castShadow = true;
  emblemContainer.add(tMesh);

  // 3. Brushed-Silver "Ø" (wide rounded stadium O with central elliptical cutout)
  const oShape = new THREE.Shape();
  addRoundedRectPath(oShape, -0.43, -0.24, 0.78, 0.49, 0.18);
  const oHole = new THREE.Path();
  addRoundedRectPath(oHole, -0.26, -0.12, 0.44, 0.25, 0.09);
  oShape.holes.push(oHole);

  const oMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(oShape, letterExtrude), brushedSilverMat);
  oMesh.castShadow = true;
  emblemContainer.add(oMesh);

  // 4. Polished Gold Diagonal Slash cutting through "Ø"
  const slashShape = new THREE.Shape();
  slashShape.moveTo(-0.27, -0.32);
  slashShape.lineTo(-0.17, -0.32);
  slashShape.lineTo(0.28, 0.34);
  slashShape.lineTo(0.18, 0.34);
  slashShape.closePath();

  const slashMesh = new THREE.Mesh(
    new THREE.ExtrudeGeometry(slashShape, {
      depth: 0.062,
      bevelEnabled: true,
      bevelThickness: 0.012,
      bevelSize: 0.008,
      bevelSegments: 2,
    }),
    polishedGoldMat
  );
  slashMesh.position.z = 0.004;
  slashMesh.castShadow = true;
  emblemContainer.add(slashMesh);

  // 5. Brushed-Silver "G" (wide geometric stadium G with horizontal inner shelf & return)
  const gShape = new THREE.Shape();
  // Outer trace counterclockwise starting inside bottom-right gap
  gShape.moveTo(1.12, -0.02);
  gShape.lineTo(1.12, -0.13);
  gShape.quadraticCurveTo(1.12, -0.24, 0.95, -0.24);
  gShape.lineTo(0.62, -0.24);
  gShape.quadraticCurveTo(0.45, -0.24, 0.45, -0.08);
  gShape.lineTo(0.45, 0.09);
  gShape.quadraticCurveTo(0.45, 0.25, 0.62, 0.25);
  gShape.lineTo(1.09, 0.25);
  gShape.lineTo(1.09, 0.13);
  gShape.lineTo(0.65, 0.13);
  gShape.quadraticCurveTo(0.60, 0.13, 0.60, 0.07);
  gShape.lineTo(0.60, -0.06);
  gShape.quadraticCurveTo(0.60, -0.12, 0.65, -0.12);
  gShape.lineTo(0.95, -0.12);
  gShape.lineTo(0.95, -0.04);
  gShape.lineTo(0.76, -0.04);
  gShape.lineTo(0.76, 0.05);
  gShape.lineTo(1.12, 0.05);
  gShape.closePath();

  const gMesh = new THREE.Mesh(new THREE.ExtrudeGeometry(gShape, letterExtrude), brushedSilverMat);
  gMesh.castShadow = true;
  emblemContainer.add(gMesh);

  // 6. Sweeping 3D Polished Gold Orbital Ring weaving behind right of G & in front below Ø/T
  const orbitPoints: THREE.Vector3[] = [];
  const segCount = 44;
  for (let i = 0; i <= segCount; i++) {
    const t = i / segCount;
    // Sweep from lower-left (-145 deg) across bottom, looping right behind G, arcing over top-right (+68 deg)
    const ang = THREE.MathUtils.lerp(-Math.PI * 0.88, Math.PI * 0.56, t);
    const rawX = Math.cos(ang) * 1.24 + 0.05;
    const rawY = Math.sin(ang) * 0.44 - 0.03;
    // Rotate ellipse by -12 deg matching official logo sweep
    const rot = -0.21;
    const ox = rawX * Math.cos(rot) - rawY * Math.sin(rot);
    const oy = rawX * Math.sin(rot) + rawY * Math.cos(rot);
    // Depth weave: front-most at bottom-left/bottom-center, smoothly tucked into plaque on right edge
    const oz = t < 0.42 ? 0.068 : THREE.MathUtils.lerp(0.068, 0.008, (t - 0.42) / 0.58);
    orbitPoints.push(new THREE.Vector3(ox, oy, oz));
  }
  const orbitCurve = new THREE.CatmullRomCurve3(orbitPoints);
  const orbitGeo = new THREE.TubeGeometry(orbitCurve, 48, 0.021, 8, false);
  const orbitMesh = new THREE.Mesh(orbitGeo, polishedGoldMat);
  orbitMesh.castShadow = true;
  emblemContainer.add(orbitMesh);

  // Sculpted diamond starburst crest on upper-right orbital apex (matches Banner.png flare)
  const apexPt = orbitPoints[orbitPoints.length - 5];
  const starburst = new THREE.Mesh(new THREE.OctahedronGeometry(0.042, 0), polishedGoldMat);
  starburst.scale.set(1.35, 0.65, 0.65);
  starburst.rotation.z = 0.35;
  starburst.position.copy(apexPt);
  emblemContainer.add(starburst);

  // 7. Engraved Architectural Wordmark & Tagline Nameplate Bar below TØG
  if (withWordmark) {
    const barGeo = new THREE.BoxGeometry(1.66, 0.14, 0.024);
    const barMesh = new THREE.Mesh(barGeo, antiqueGoldMat);
    barMesh.position.set(0, -0.35, baseZ + 0.014);
    root.add(barMesh);

    const innerBar = new THREE.Mesh(
      new THREE.PlaneGeometry(1.58, 0.10),
      new THREE.MeshPhysicalMaterial({
        map: maps.emblemAlbedo,
        metalness: 0.85,
        roughness: 0.32,
        transparent: true,
        alphaTest: 0.08,
      })
    );
    // UV crop to just TheOrionGD row of tog_emblem_albedo.png (v: 0.14..0.24, u: 0.19..0.81)
    const uvAttr = innerBar.geometry.attributes.uv as THREE.BufferAttribute;
    uvAttr.setXY(0, 0.19, 0.24);
    uvAttr.setXY(1, 0.81, 0.24);
    uvAttr.setXY(2, 0.19, 0.14);
    uvAttr.setXY(3, 0.81, 0.14);
    uvAttr.needsUpdate = true;
    innerBar.position.set(0, -0.35, baseZ + 0.028);
    root.add(innerBar);
  }

  return root;
}

/**
 * Constructs a flush woven TØG heraldic carpet medallion (gold/silver ornamental frame +
 * woven metallic TØG emblem overlay) designed to sit seamlessly atop runner & dais carpets.
 */
export function createTogCarpetCrestMesh(options: TogCarpetCrestOptions = {}): THREE.Group {
  const width = options.width ?? 2.05;
  const height = options.height ?? 1.12;
  const style = options.style ?? 'charcoal';
  const maxAniso = options.maxAniso ?? 4;
  const maps = getTogAssetMaps(maxAniso);

  const group = new THREE.Group();
  group.name = `TogCarpetCrest_${style}`;

  // Woven diamond-border medallion backing matching runner carpet fabric
  const cw = 512;
  const ch = 288;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;

  ctx.clearRect(0, 0, cw, ch);
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(cw * 0.5, 10);
  ctx.lineTo(cw - 14, ch * 0.5);
  ctx.lineTo(cw * 0.5, ch - 10);
  ctx.lineTo(14, ch * 0.5);
  ctx.closePath();

  const grad = ctx.createRadialGradient(cw * 0.5, ch * 0.5, 18, cw * 0.5, ch * 0.5, cw * 0.46);
  if (style === 'crimson') {
    grad.addColorStop(0, 'rgba(34, 24, 10, 0.96)');
    grad.addColorStop(0.72, 'rgba(104, 74, 22, 0.92)');
    grad.addColorStop(1, 'rgba(78, 54, 16, 0.88)');
  } else {
    grad.addColorStop(0, 'rgba(20, 18, 16, 0.96)');
    grad.addColorStop(0.72, 'rgba(54, 42, 18, 0.92)');
    grad.addColorStop(1, 'rgba(92, 68, 22, 0.86)');
  }
  ctx.fillStyle = grad;
  ctx.fill();

  // Outer silver woven border + inner gold stitched diamond border
  ctx.strokeStyle = 'rgba(226, 232, 242, 0.92)';
  ctx.lineWidth = 4.5;
  ctx.stroke();

  ctx.beginPath();
  ctx.moveTo(cw * 0.5, 22);
  ctx.lineTo(cw - 32, ch * 0.5);
  ctx.lineTo(cw * 0.5, ch - 22);
  ctx.lineTo(32, ch * 0.5);
  ctx.closePath();
  ctx.strokeStyle = '#d4af37';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.restore();

  // Subtle woven fabric horizontal grain across medallion
  ctx.fillStyle = 'rgba(255,255,255,0.025)';
  for (let y = 0; y < ch; y += 3) {
    ctx.fillRect(0, y, cw, 1);
  }

  const medTex = new THREE.CanvasTexture(canvas);
  medTex.colorSpace = THREE.SRGBColorSpace;
  medTex.anisotropy = maxAniso;

  const medallionMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshStandardMaterial({
      map: medTex,
      roughness: 0.86,
      metalness: 0.18,
      transparent: true,
      alphaTest: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  medallionMesh.rotation.x = -Math.PI * 0.5;
  medallionMesh.receiveShadow = true;
  group.add(medallionMesh);

  // Woven metallic TØG emblem layered cleanly inside the carpet medallion
  const embW = width * 0.64;
  const embH = embW / 1.92;
  const emblemMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(embW, embH),
    new THREE.MeshStandardMaterial({
      map: maps.emblemAlbedo,
      metalnessMap: maps.emblemMetalness,
      roughnessMap: maps.emblemRoughness,
      bumpMap: maps.emblemBump,
      bumpScale: 0.008,
      metalness: 0.55,
      roughness: 0.52,
      emissive: new THREE.Color(0xdcc692),
      emissiveMap: maps.emblemAlbedo,
      emissiveIntensity: 0.24,
      transparent: true,
      alphaTest: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  emblemMesh.rotation.x = -Math.PI * 0.5;
  emblemMesh.position.y = 0.002;
  emblemMesh.receiveShadow = true;
  group.add(emblemMesh);

  return group;
}

/**
 * Procedural plush woven royal velvet runner carpet texture with repeating
 * inlaid El Dorado Gold & Brushed Silver TØG emblems woven directly down the central pathway.
 */
export function createWovenVelvetTogRunnerTexture(options: WovenRunnerOptions = {}): THREE.CanvasTexture {
  const repeatY = options.repeatY ?? 4;
  const maxAniso = options.maxAniso ?? 8;
  const accentStyle = options.accentStyle ?? 'eldorado';

  const w = 512;
  const h = 1024;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  const drawPattern = (emblemImg: HTMLImageElement | null) => {
    // Rich woven royal velvet base gradient across width for realistic pile depth
    const baseGrad = ctx.createLinearGradient(0, 0, w, 0);
    if (accentStyle === 'obsidian') {
      baseGrad.addColorStop(0, '#161411');
      baseGrad.addColorStop(0.18, '#282012');
      baseGrad.addColorStop(0.5, '#352811');
      baseGrad.addColorStop(0.82, '#282012');
      baseGrad.addColorStop(1, '#161411');
    } else {
      baseGrad.addColorStop(0, '#5a3f0c');
      baseGrad.addColorStop(0.18, '#7c5915');
      baseGrad.addColorStop(0.5, '#8f691b');
      baseGrad.addColorStop(0.82, '#7c5915');
      baseGrad.addColorStop(1, '#5a3f0c');
    }
    ctx.fillStyle = baseGrad;
    ctx.fillRect(0, 0, w, h);

    // Fine horizontal velvet weft & vertical warp sheen lines
    ctx.fillStyle = 'rgba(255, 232, 160, 0.055)';
    for (let y = 0; y < h; y += 3) {
      ctx.fillRect(0, y, w, 1);
    }
    ctx.fillStyle = 'rgba(220, 228, 244, 0.035)';
    for (let x = 0; x < w; x += 6) {
      ctx.fillRect(x, 0, 1, h);
    }

    // Outer 30% Brushed Silver & 70% El Dorado Gold woven runner trim rails
    ctx.fillStyle = '#d3dbe7';
    ctx.fillRect(14, 0, 16, h);
    ctx.fillRect(w - 30, 0, 16, h);

    ctx.fillStyle = '#f2c85c';
    ctx.fillRect(38, 0, 12, h);
    ctx.fillRect(w - 50, 0, 12, h);

    ctx.fillStyle = 'rgba(225, 232, 242, 0.55)';
    ctx.fillRect(58, 0, 3, h);
    ctx.fillRect(w - 61, 0, 3, h);

    // Continuous central braided gold-silver pathway spine leading straight to the throne
    ctx.fillStyle = 'rgba(240, 200, 92, 0.42)';
    ctx.fillRect(w * 0.5 - 3, 0, 6, h);
    ctx.fillStyle = 'rgba(226, 234, 246, 0.48)';
    ctx.fillRect(w * 0.5 - 9, 0, 2, h);
    ctx.fillRect(w * 0.5 + 7, 0, 2, h);

    // Repeating woven TØG Royal Medallions embedded directly into the velvet weave
    for (let y = 128; y < h; y += 256) {
      ctx.save();
      // Outer diamond gold frame
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y - 102);
      ctx.lineTo(w * 0.5 + 168, y);
      ctx.lineTo(w * 0.5, y + 102);
      ctx.lineTo(w * 0.5 - 168, y);
      ctx.closePath();
      const medGrad = ctx.createRadialGradient(w * 0.5, y, 16, w * 0.5, y, 160);
      medGrad.addColorStop(0, '#101218');
      medGrad.addColorStop(0.68, '#1a1a22');
      medGrad.addColorStop(1, '#3b2b10');
      ctx.fillStyle = medGrad;
      ctx.fill();
      ctx.strokeStyle = '#d7dfeb';
      ctx.lineWidth = 4;
      ctx.stroke();

      // Inner stitched gold filigree diamond
      ctx.beginPath();
      ctx.moveTo(w * 0.5, y - 86);
      ctx.lineTo(w * 0.5 + 142, y);
      ctx.lineTo(w * 0.5, y + 86);
      ctx.lineTo(w * 0.5 - 142, y);
      ctx.closePath();
      ctx.strokeStyle = '#ebc04f';
      ctx.lineWidth = 2.6;
      ctx.stroke();

      if (emblemImg) {
        const ew = 228;
        const eh = 118;
        ctx.globalAlpha = 0.96;
        ctx.drawImage(emblemImg, w * 0.5 - ew * 0.5, y - eh * 0.5, ew, eh);
        ctx.globalAlpha = 1.0;
      } else {
        ctx.fillStyle = '#e5be58';
        ctx.font = 'bold 54px serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText('TØG', w * 0.5, y);
      }
      ctx.restore();
    }
  };

  drawPattern(null);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(1, repeatY);
  tex.anisotropy = maxAniso;

  if (typeof Image !== 'undefined') {
    const img = new Image();
    img.onload = () => {
      drawPattern(img);
      tex.needsUpdate = true;
    };
    img.src = '/assets/tog_emblem_albedo.png';
  }

  return tex;
}

/**
 * Constructs a flush engraved & inlaid El Dorado Gold / Brushed Silver stone floor medallion
 * embedded directly into the marble or flagstone flooring along the throne pathway.
 */
export function createTogFloorInlayMesh(options: TogFloorInlayOptions = {}): THREE.Group {
  const width = options.width ?? 2.35;
  const height = options.height ?? 1.45;
  const variant = options.variant ?? 'medallion';
  const maxAniso = options.maxAniso ?? 8;
  const maps = getTogAssetMaps(maxAniso);

  const group = new THREE.Group();
  group.name = `TogFloorInlay_${variant}`;

  const cw = 512;
  const ch = 320;
  const canvas = document.createElement('canvas');
  canvas.width = cw;
  canvas.height = ch;
  const ctx = canvas.getContext('2d')!;
  ctx.clearRect(0, 0, cw, ch);

  const drawFrame = () => {
    ctx.save();
    if (variant === 'threshold') {
      // Rectangular inlaid stone border plaque flush with cathedral floorboards
      const g = ctx.createLinearGradient(0, 0, cw, ch);
      g.addColorStop(0, 'rgba(30, 24, 14, 0.94)');
      g.addColorStop(0.5, 'rgba(54, 41, 18, 0.94)');
      g.addColorStop(1, 'rgba(26, 20, 12, 0.94)');
      ctx.fillStyle = g;
      ctx.fillRect(10, 10, cw - 20, ch - 20);

      ctx.strokeStyle = '#d7e0ed';
      ctx.lineWidth = 7;
      ctx.strokeRect(12, 12, cw - 24, ch - 24);

      ctx.strokeStyle = '#ebc04f';
      ctx.lineWidth = 4;
      ctx.strokeRect(24, 24, cw - 48, ch - 48);
    } else {
      // Octagonal engraved stone medallion flush in marble/flagstone paving
      const inset = 22;
      ctx.beginPath();
      ctx.moveTo(inset + 52, inset);
      ctx.lineTo(cw - inset - 52, inset);
      ctx.lineTo(cw - inset, inset + 48);
      ctx.lineTo(cw - inset, ch - inset - 48);
      ctx.lineTo(cw - inset - 52, ch - inset);
      ctx.lineTo(inset + 52, ch - inset);
      ctx.lineTo(inset, ch - inset - 48);
      ctx.lineTo(inset, inset + 48);
      ctx.closePath();

      const grad = ctx.createRadialGradient(cw * 0.5, ch * 0.5, 20, cw * 0.5, ch * 0.5, cw * 0.48);
      grad.addColorStop(0, 'rgba(20, 18, 16, 0.95)');
      grad.addColorStop(0.7, 'rgba(58, 43, 18, 0.94)');
      grad.addColorStop(1, 'rgba(130, 96, 30, 0.92)');
      ctx.fillStyle = grad;
      ctx.fill();

      ctx.strokeStyle = '#dbe2ee';
      ctx.lineWidth = 6;
      ctx.stroke();

      ctx.strokeStyle = '#eec453';
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    ctx.restore();
  };

  drawFrame();

  const frameTex = new THREE.CanvasTexture(canvas);
  frameTex.colorSpace = THREE.SRGBColorSpace;
  frameTex.anisotropy = maxAniso;

  const baseMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(width, height),
    new THREE.MeshPhysicalMaterial({
      map: frameTex,
      roughness: 0.24,
      metalness: 0.72,
      clearcoat: 0.72,
      clearcoatRoughness: 0.14,
      transparent: true,
      alphaTest: 0.04,
      polygonOffset: true,
      polygonOffsetFactor: -2,
      polygonOffsetUnits: -2,
    })
  );
  baseMesh.rotation.x = -Math.PI * 0.5;
  baseMesh.receiveShadow = true;
  group.add(baseMesh);

  // Flush metallic brass-and-silver TØG emblem inlaid into the stone medallion
  const embW = width * 0.72;
  const embH = embW / 1.92;
  const emblemMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(embW, embH),
    new THREE.MeshStandardMaterial({
      map: maps.emblemAlbedo,
      metalnessMap: maps.emblemMetalness,
      roughnessMap: maps.emblemRoughness,
      bumpMap: maps.emblemBump,
      bumpScale: 0.006,
      metalness: 0.78,
      roughness: 0.30,
      emissive: new THREE.Color(0xe5c87c),
      emissiveMap: maps.emblemAlbedo,
      emissiveIntensity: 0.22,
      transparent: true,
      alphaTest: 0.05,
      polygonOffset: true,
      polygonOffsetFactor: -3,
      polygonOffsetUnits: -3,
    })
  );
  emblemMesh.rotation.x = -Math.PI * 0.5;
  emblemMesh.position.y = 0.0015;
  emblemMesh.receiveShadow = true;
  group.add(emblemMesh);

  return group;
}

/**
 * Ticks all registered royal banner wind animations in one pass (zero allocations).
 */
export function updateAllTogHeraldry(elapsed: number): void {
  for (let i = 0; i < activeBannerRigUpdates.length; i++) {
    activeBannerRigUpdates[i](elapsed);
  }
}
