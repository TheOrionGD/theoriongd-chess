import * as THREE from 'three';
import {
  createCarvedTogEmblem3D,
  createTogCarpetCrestMesh,
  createTogFloorInlayMesh,
  createTogRoyalBanner,
  createWovenVelvetTogRunnerTexture,
  type TogBannerRig,
} from './heraldry/togHeraldry';
import {
  createCircularGlowSpriteTexture,
  createSparkleStarSpriteTexture,
} from './utils/particleSprites';
import {
  createVictorianSconceMaterials,
  createVictorianWallSconce,
  type VictorianSconceInstance,
} from './story/victorianWallSconce';

export interface GreatHallRefs {
  root: THREE.Group;
  stoneMats: THREE.MeshStandardMaterial[];
  floorMats: THREE.MeshStandardMaterial[];
  timberMats: THREE.MeshStandardMaterial[];
  metalGoldMats: THREE.MeshStandardMaterial[];
  metalSilverMats: THREE.MeshStandardMaterial[];
  windowGlassMats: THREE.MeshStandardMaterial[];
  candleFlameMats: THREE.MeshBasicMaterial[];
  hearthLight: THREE.PointLight;
  chandelierLights: THREE.PointLight[];
  windowLights: THREE.PointLight[];
  hearthFlameUniforms: { uTime: { value: number } }[];
  togHeroBanner: TogBannerRig;
  togBanners: TogBannerRig[];
  togSweepLight: THREE.SpotLight;
  update: (elapsed: number) => void;
}

// Procedural Canvas Texture Helpers (100% self-contained, zero external files)
function createAshlarStoneTextures(maxAniso: number) {
  const w = 512;
  const h = 512;
  const cColor = document.createElement('canvas');
  cColor.width = w;
  cColor.height = h;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = w;
  cBump.height = h;
  const bCtx = cBump.getContext('2d')!;

  // Deep soot-darkened mortar base for Fallen Kingdom charcoal-slate masonry
  ctx.fillStyle = '#15171c';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#121212';
  bCtx.fillRect(0, 0, w, h);

  const rows = 8;
  const rowH = h / rows;
  let seed = 1337;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = w / cols;
    const offset = (r % 2) * (colW * 0.5);
    for (let c = -1; c <= cols; c++) {
      const bx = c * colW + offset + 3;
      const by = r * rowH + 3;
      const bw = colW - 6;
      const bh = rowH - 6;

      // Weathered Fallen Kingdom dark charcoal-slate ashlar with rare oxidized bronze-pewter blocks
      const isBronzeWeathered = (r + c) % 7 === 0;
      const t = rand();
      const grad = ctx.createLinearGradient(bx, by, bx + bw, by + bh);
      if (isBronzeWeathered) {
        const bv = Math.floor(62 + t * 20);
        grad.addColorStop(0, `rgb(${bv + 14}, ${bv + 9}, ${bv + 2})`);
        grad.addColorStop(0.5, `rgb(${bv + 4}, ${bv + 1}, ${bv - 2})`);
        grad.addColorStop(1, `rgb(${bv - 16}, ${bv - 15}, ${bv - 12})`);
      } else {
        const sR = Math.floor(50 + t * 26);
        const sG = Math.floor(54 + t * 26);
        const sB = Math.floor(62 + t * 28);
        grad.addColorStop(0, `rgb(${sR + 14}, ${sG + 14}, ${sB + 16})`);
        grad.addColorStop(0.5, `rgb(${sR}, ${sG}, ${sB})`);
        grad.addColorStop(1, `rgb(${Math.max(24, sR - 18)}, ${Math.max(26, sG - 18)}, ${Math.max(30, sB - 18)})`);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(bx, by, bw, bh);

      // Chisel pitting, damp soot streaks & lichen spots
      for (let s = 0; s < 30; s++) {
        const sx = bx + rand() * bw;
        const sy = by + rand() * bh;
        const sr = 1 + rand() * 3.8;
        if (rand() > 0.88) {
          ctx.fillStyle = 'rgba(34, 52, 30, 0.24)';
        } else {
          ctx.fillStyle = rand() > 0.5 ? 'rgba(130, 138, 152, 0.14)' : 'rgba(10, 12, 16, 0.34)';
        }
        ctx.fillRect(sx, sy, sr, sr * 0.8);
      }

      // Hairline masonry fracture cracks across occasional ashlar blocks
      if (rand() > 0.62) {
        const cx0 = bx + bw * (0.2 + rand() * 0.6);
        const cy0 = by + 2;
        const cx1 = cx0 + (rand() - 0.5) * 18;
        const cy1 = by + bh * (0.45 + rand() * 0.4);
        ctx.strokeStyle = 'rgba(12, 13, 16, 0.72)';
        ctx.lineWidth = 1.4;
        ctx.beginPath();
        ctx.moveTo(cx0, cy0);
        ctx.lineTo(cx1, cy1);
        ctx.lineTo(cx1 + (rand() - 0.5) * 12, by + bh - 2);
        ctx.stroke();

        bCtx.strokeStyle = 'rgb(42,42,42)';
        bCtx.lineWidth = 1.6;
        bCtx.beginPath();
        bCtx.moveTo(cx0, cy0);
        bCtx.lineTo(cx1, cy1);
        bCtx.stroke();
      }

      // Bump height per block
      const bv = Math.floor(160 + rand() * 62);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(bx + 1, by + 1, bw - 2, bh - 2);
      bCtx.strokeStyle = 'rgb(75,75,75)';
      bCtx.lineWidth = 2;
      bCtx.strokeRect(bx + 1, by + 1, bw - 2, bh - 2);
    }
  }

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createFlagstoneFloorTextures(maxAniso: number) {
  const w = 512;
  const h = 512;
  const cColor = document.createElement('canvas');
  cColor.width = w;
  cColor.height = h;
  const ctx = cColor.getContext('2d')!;

  const cBump = document.createElement('canvas');
  cBump.width = w;
  cBump.height = h;
  const bCtx = cBump.getContext('2d')!;

  ctx.fillStyle = '#14161a';
  ctx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#101010';
  bCtx.fillRect(0, 0, w, h);

  let seed = 4201;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  const rows = 6;
  const rowH = h / rows;
  for (let r = 0; r < rows; r++) {
    const cols = 4;
    const colW = w / cols;
    const offset = (r % 2) * (colW * 0.42);
    for (let c = -1; c <= cols; c++) {
      const x = c * colW + offset + 3;
      const y = r * rowH + 3;
      const pw = colW - 6;
      const ph = rowH - 6;

      // Cracked Fallen Kingdom obsidian-slate & weathered pewter flagstones with damp moss seams
      const isPewter = ((r * 3 + c + 4) % 3) === 0;
      const t = rand();
      const grad = ctx.createRadialGradient(x + pw * 0.5, y + ph * 0.5, 4, x + pw * 0.5, y + ph * 0.5, pw * 0.75);
      if (isPewter) {
        const sv = Math.floor(62 + t * 22);
        grad.addColorStop(0, `rgb(${sv + 14}, ${sv + 16}, ${sv + 22})`);
        grad.addColorStop(1, `rgb(${sv - 16}, ${sv - 14}, ${sv - 10})`);
      } else {
        const sR = Math.floor(38 + t * 22);
        const sG = Math.floor(41 + t * 22);
        const sB = Math.floor(47 + t * 24);
        grad.addColorStop(0, `rgb(${sR + 12}, ${sG + 12}, ${sB + 14})`);
        grad.addColorStop(1, `rgb(${Math.max(18, sR - 14)}, ${Math.max(20, sG - 14)}, ${Math.max(24, sB - 14)})`);
      }
      ctx.fillStyle = grad;
      ctx.fillRect(x, y, pw, ph);

      // Tarnished bronze / slate inner border line on each flagstone
      ctx.strokeStyle = isPewter ? 'rgba(138, 108, 52, 0.38)' : 'rgba(116, 124, 138, 0.28)';
      ctx.lineWidth = 1.8;
      ctx.strokeRect(x + 5, y + 5, pw - 10, ph - 10);

      for (let i = 0; i < 32; i++) {
        const sx = x + rand() * pw;
        const sy = y + rand() * ph;
        ctx.fillStyle = rand() > 0.72
          ? 'rgba(38, 56, 32, 0.24)'
          : rand() > 0.45
            ? 'rgba(132, 138, 150, 0.12)'
            : 'rgba(12, 14, 18, 0.28)';
        ctx.fillRect(sx, sy, 2 + rand() * 5, 2 + rand() * 3);
      }

      // Fractured stone cracks across tiles
      if (rand() > 0.48) {
        const fx = x + rand() * pw * 0.7;
        const fy = y + 3;
        ctx.strokeStyle = 'rgba(10, 11, 14, 0.78)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.moveTo(fx, fy);
        ctx.lineTo(fx + (rand() - 0.5) * 26, y + ph * 0.52);
        ctx.lineTo(fx + (rand() - 0.5) * 32, y + ph - 3);
        ctx.stroke();
      }

      const bv = Math.floor(175 + rand() * 55);
      bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
      bCtx.fillRect(x + 2, y + 2, pw - 4, ph - 4);
    }
  }

  const map = new THREE.CanvasTexture(cColor);
  map.colorSpace = THREE.SRGBColorSpace;
  map.wrapS = THREE.RepeatWrapping;
  map.wrapT = THREE.RepeatWrapping;
  map.repeat.set(9, 16);
  map.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(cBump);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.wrapT = THREE.RepeatWrapping;
  bumpMap.repeat.set(9, 16);
  bumpMap.anisotropy = maxAniso;

  return { map, bumpMap };
}

function createCharcoalTimberTexture(maxAniso: number) {
  const w = 256;
  const h = 256;
  const canvas = document.createElement('canvas');
  canvas.width = w;
  canvas.height = h;
  const ctx = canvas.getContext('2d')!;

  // Charred ancient Fallen Kingdom bog-oak beams & weathered woodwork
  ctx.fillStyle = '#2c231c';
  ctx.fillRect(0, 0, w, h);

  let seed = 777;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };

  for (let i = 0; i < 160; i++) {
    const y = rand() * h;
    const thickness = 1 + rand() * 3;
    const cR = Math.floor(34 + rand() * 32);
    const cG = Math.floor(27 + rand() * 24);
    const cB = Math.floor(22 + rand() * 20);
    ctx.fillStyle = `rgba(${cR}, ${cG}, ${cB}, 0.65)`;
    ctx.fillRect(0, y, w, thickness);
  }
  // Subtle soot char & weathered grain fissures
  for (let i = 0; i < 52; i++) {
    const y = rand() * h;
    ctx.fillStyle = i % 3 === 0 ? 'rgba(130, 118, 102, 0.12)' : 'rgba(12, 10, 8, 0.34)';
    ctx.fillRect(0, y, w, 1.2);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createLeadedWindowTexture(maxAniso: number) {
  const s = 256;
  const canvas = document.createElement('canvas');
  canvas.width = s;
  canvas.height = s;
  const ctx = canvas.getContext('2d')!;

  // Moody Fallen Kingdom storm-twilight & distant ember-dusk sky outside Gothic lancets
  const grad = ctx.createLinearGradient(0, 0, 0, s);
  grad.addColorStop(0, '#2a3346');
  grad.addColorStop(0.45, '#4b3b44');
  grad.addColorStop(0.78, '#7a4b34');
  grad.addColorStop(1, '#261a18');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, s, s);

  // Overcast moon-haze & amber horizon glow
  const glow = ctx.createRadialGradient(s * 0.5, s * 0.38, 10, s * 0.5, s * 0.45, s * 0.65);
  glow.addColorStop(0, 'rgba(214, 184, 152, 0.42)');
  glow.addColorStop(1, 'rgba(42, 46, 62, 0.0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, s, s);

  // Blackened forged-iron diamond leaded-glass lattice mullions
  ctx.strokeStyle = '#1d2026';
  ctx.lineWidth = 3.6;
  const step = 32;
  for (let i = -s; i <= s * 2; i += step) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i + s, s);
    ctx.stroke();

    ctx.beginPath();
    ctx.moveTo(i, s);
    ctx.lineTo(i + s, 0);
    ctx.stroke();
  }

  // Damaged / missing shattered stained-glass shards admitting cold night air
  ctx.fillStyle = 'rgba(10, 12, 16, 0.88)';
  ctx.beginPath();
  ctx.moveTo(46, 58);
  ctx.lineTo(94, 42);
  ctx.lineTo(116, 98);
  ctx.lineTo(68, 124);
  ctx.closePath();
  ctx.fill();

  ctx.beginPath();
  ctx.moveTo(156, 134);
  ctx.lineTo(206, 118);
  ctx.lineTo(214, 178);
  ctx.lineTo(164, 192);
  ctx.closePath();
  ctx.fill();

  // Hairline glass spiderweb cracks
  ctx.strokeStyle = 'rgba(218, 224, 232, 0.36)';
  ctx.lineWidth = 1.4;
  ctx.beginPath();
  ctx.moveTo(94, 42);
  ctx.lineTo(132, 24);
  ctx.moveTo(116, 98);
  ctx.lineTo(148, 116);
  ctx.moveTo(164, 192);
  ctx.lineTo(126, 224);
  ctx.stroke();

  // Weathered pewter perimeter frame
  ctx.strokeStyle = '#5e6572';
  ctx.lineWidth = 8;
  ctx.strokeRect(0, 0, s, s);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = maxAniso;
  return tex;
}

function createHearthFlameShader() {
  const uniforms = { uTime: { value: 0 } };
  const mat = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: `
      uniform float uTime;
      varying vec2 vUv;
      void main() {
        vUv = uv;
        vec3 pos = position;
        float h = uv.y;
        pos.x += sin(uTime * 5.2 + pos.y * 4.5 + pos.x * 3.0) * 0.08 * h;
        pos.z += cos(uTime * 4.4 + pos.y * 3.8) * 0.06 * h;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
      }
    `,
    fragmentShader: `
      uniform float uTime;
      varying vec2 vUv;
      float hash(vec2 p) {
        return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
      }
      float noise(vec2 p) {
        vec2 i = floor(p);
        vec2 f = fract(p);
        f = f * f * (3.0 - 2.0 * f);
        return mix(
          mix(hash(i), hash(i + vec2(1.0, 0.0)), f.x),
          mix(hash(i + vec2(0.0, 1.0)), hash(i + vec2(1.0, 1.0)), f.x),
          f.y
        );
      }
      void main() {
        vec2 uv = vUv;
        float xDist = abs(uv.x - 0.5) * 2.0;
        float n1 = noise(vec2(uv.x * 5.0, uv.y * 4.2 - uTime * 3.6));
        float n2 = noise(vec2(uv.x * 11.0, uv.y * 8.5 - uTime * 6.2));
        float turb = n1 * 0.65 + n2 * 0.35;
        float shape = (1.0 - xDist * 1.15) * (1.0 - smoothstep(0.15, 0.98, uv.y + (turb - 0.5) * 0.45));
        float alpha = smoothstep(0.08, 0.52, shape) * smoothstep(0.0, 0.12, uv.y);
        if (alpha < 0.02) discard;

        // Luminous Champagne-Gold & White-Hot Hearth Fire matching the Gold/Silver/Black/White palette
        vec3 coreWhite = vec3(1.0, 0.98, 0.92);
        vec3 midGold = vec3(0.96, 0.78, 0.34);
        vec3 outerBurnished = vec3(0.72, 0.50, 0.14);
        vec3 col = mix(outerBurnished, midGold, smoothstep(0.15, 0.55, shape));
        col = mix(col, coreWhite, smoothstep(0.55, 0.92, shape));
        gl_FragColor = vec4(col * 1.65, alpha * 0.92);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide
  });
  return { mat, uniforms };
}

export function buildReplicatedGreatHall(maxAniso = 8): GreatHallRefs {
  const root = new THREE.Group();
  root.name = 'ReplicatedGreatHall';

  const ashlarTex = createAshlarStoneTextures(maxAniso);
  ashlarTex.map.repeat.set(7.0, 4.4);
  ashlarTex.bumpMap.repeat.set(7.0, 4.4);

  const pillarStoneMap = ashlarTex.map.clone();
  pillarStoneMap.repeat.set(1.5, 4.8);
  pillarStoneMap.needsUpdate = true;
  const pillarStoneBump = ashlarTex.bumpMap.clone();
  pillarStoneBump.repeat.set(1.5, 4.8);
  pillarStoneBump.needsUpdate = true;

  const floorTex = createFlagstoneFloorTextures(maxAniso);
  const timberTex = createCharcoalTimberTexture(maxAniso);
  const windowTex = createLeadedWindowTexture(maxAniso);
  const runnerTex = createWovenVelvetTogRunnerTexture({
    repeatY: 11,
    maxAniso,
    accentStyle: 'obsidian',
  });

  // Fallen Kingdom Weathered Slate Ashlar, Charred Bog-Oak Timber & Tarnished Bronze PBR Materials
  const wallStoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: ashlarTex.map,
    bumpMap: ashlarTex.bumpMap,
    bumpScale: 0.068,
    roughness: 0.74,
    metalness: 0.22
  });

  const pillarStoneMat = new THREE.MeshStandardMaterial({
    color: 0xd8dce4,
    map: pillarStoneMap,
    bumpMap: pillarStoneBump,
    bumpScale: 0.064,
    roughness: 0.68,
    metalness: 0.26
  });

  // Weathered Ashlar Pewter-Slate Trim (arches, mullions, capitals, plinths, mantel)
  const trimStoneMat = new THREE.MeshStandardMaterial({
    color: 0x5c636f,
    roughness: 0.64,
    metalness: 0.34
  });

  const floorStoneMat = new THREE.MeshStandardMaterial({
    color: 0xffffff,
    map: floorTex.map,
    bumpMap: floorTex.bumpMap,
    bumpScale: 0.048,
    roughness: 0.56,
    metalness: 0.26
  });

  const timberMat = new THREE.MeshStandardMaterial({
    color: 0xc2b2a4,
    map: timberTex,
    roughness: 0.78,
    metalness: 0.10
  });

  const darkTimberMat = new THREE.MeshStandardMaterial({
    color: 0x9c8e82,
    map: timberTex,
    roughness: 0.82,
    metalness: 0.08
  });

  // Soot-blackened obsidian recess for fireplace hearth interior
  const blackObsidianMat = new THREE.MeshStandardMaterial({
    color: 0x161416,
    roughness: 0.72,
    metalness: 0.24
  });

  const brushedSilverMat = new THREE.MeshStandardMaterial({
    color: 0xc8d0dc,
    roughness: 0.28,
    metalness: 0.88
  });

  const gildedGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd6ae44,
    roughness: 0.26,
    metalness: 0.90
  });

  // Tarnished antique bronze & wrought darkened iron for Fallen Kingdom ruins & chains
  const tarnishedBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x705832,
    roughness: 0.46,
    metalness: 0.76
  });

  const blackenedIronMat = new THREE.MeshStandardMaterial({
    color: 0x262930,
    roughness: 0.56,
    metalness: 0.76
  });

  const ruinStoneMat = new THREE.MeshStandardMaterial({
    color: 0x3b3f48,
    roughness: 0.88,
    metalness: 0.16
  });

  const mossMat = new THREE.MeshStandardMaterial({
    color: 0x263822,
    roughness: 0.92,
    metalness: 0.04
  });

  const deadVineMat = new THREE.MeshStandardMaterial({
    color: 0x1d241a,
    roughness: 0.88,
    metalness: 0.06
  });

  const whiteMarbleMat = new THREE.MeshStandardMaterial({
    color: 0xbcc4d0,
    roughness: 0.34,
    metalness: 0.78
  });

  const windowGlassMat = new THREE.MeshStandardMaterial({
    color: 0xd0c6be,
    map: windowTex,
    emissive: 0x826c5c,
    emissiveMap: windowTex,
    emissiveIntensity: 0.88,
    roughness: 0.28,
    metalness: 0.16
  });

  const candleWaxMat = new THREE.MeshStandardMaterial({
    color: 0xe8dec6,
    roughness: 0.48,
    metalness: 0.04
  });

  const candleFlameMat = new THREE.MeshBasicMaterial({
    color: 0xffe49c
  });

  const runnerMat = new THREE.MeshStandardMaterial({
    color: 0xbab2aa,
    map: runnerTex,
    roughness: 0.78,
    metalness: 0.16,
    polygonOffset: true,
    polygonOffsetFactor: -1,
    polygonOffsetUnits: -1
  });

  const stoneMats = [wallStoneMat, pillarStoneMat];
  const floorMats = [floorStoneMat];
  const timberMats = [timberMat, darkTimberMat];
  const metalGoldMats = [gildedGoldMat];
  const metalSilverMats = [brushedSilverMat, whiteMarbleMat];
  const windowGlassMats = [windowGlassMat];
  const candleFlameMats = [candleFlameMat];
  const hearthFlameUniforms: { uTime: { value: number } }[] = [];
  const chandelierLights: THREE.PointLight[] = [];
  const windowLights: THREE.PointLight[] = [];
  const togBanners: TogBannerRig[] = [];
  const sconceMats = createVictorianSconceMaterials(maxAniso);
  const wallSconces: VictorianSconceInstance[] = [];

  // Colossal Doomsday / Victor Von Doom Citadel Cathedral Geometry Constants (~2.2x monumental scale!)
  const HALL_HALF_W = 14.5;
  const HALL_HALF_L = 24.5;
  const EAVE_Y = 14.2;
  const RIDGE_Y = 23.6;

  // =========================================================================
  // 1. Flagstone Floor & Central Woven TØG Royal Processional Runner
  // =========================================================================
  const floorMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(HALL_HALF_W * 2 + 2.4, HALL_HALF_L * 2 + 2.4),
    floorStoneMat
  );
  floorMesh.rotation.x = -Math.PI / 2;
  floorMesh.position.y = 0;
  floorMesh.receiveShadow = true;
  root.add(floorMesh);

  const runnerMesh = new THREE.Mesh(new THREE.PlaneGeometry(4.4, 43.2), runnerMat);
  runnerMesh.rotation.x = -Math.PI / 2;
  runnerMesh.position.set(0, 0.012, -0.45);
  runnerMesh.receiveShadow = true;
  root.add(runnerMesh);

  // Continuous inlaid El Dorado Gold & Silver stone pathway floor borders leading straight to the Throne Hearth
  for (const sx of [-2.42, 2.42]) {
    const floorBorderRail = new THREE.Mesh(
      new THREE.PlaneGeometry(0.16, 46.2),
      gildedGoldMat
    );
    floorBorderRail.rotation.x = -Math.PI / 2;
    floorBorderRail.position.set(sx, 0.006, 0.0);
    floorBorderRail.receiveShadow = true;
    root.add(floorBorderRail);

    const floorSilverTrim = new THREE.Mesh(
      new THREE.PlaneGeometry(0.08, 46.2),
      brushedSilverMat
    );
    floorSilverTrim.rotation.x = -Math.PI / 2;
    floorSilverTrim.position.set(sx + Math.sign(sx) * 0.14, 0.006, 0.0);
    floorSilverTrim.receiveShadow = true;
    root.add(floorSilverTrim);
  }

  // Prominent woven TØG Royal Carpet Medallions along North & South carpet spans
  const runnerCrestPlacements: Array<{ z: number; rotY: number }> = [
    { z: -19.2, rotY: 0 },
    { z: -15.2, rotY: 0 },
    { z: -11.0, rotY: 0 },
    { z: -7.0, rotY: 0 },
    { z: 7.0, rotY: Math.PI },
    { z: 11.0, rotY: Math.PI },
    { z: 15.2, rotY: Math.PI },
    { z: 19.2, rotY: Math.PI },
  ];
  for (const rc of runnerCrestPlacements) {
    const carpetCrest = createTogCarpetCrestMesh({
      width: 2.85,
      height: 1.56,
      style: 'charcoal',
      maxAniso,
    });
    carpetCrest.position.set(0, 0.015, rc.z);
    carpetCrest.rotation.y = rc.rotY;
    root.add(carpetCrest);
  }

  // Flush inlaid El Dorado Gold & Silver TØG Stone Floor Medallions directly on the cathedral floor pathway
  const floorInlayPlacements: Array<{ x: number; z: number; w: number; h: number; variant: 'medallion' | 'threshold'; rotY: number }> = [
    { x: 0, z: -22.2, w: 3.85, h: 1.75, variant: 'threshold', rotY: 0 },
    { x: 0, z: 22.0, w: 3.85, h: 1.75, variant: 'threshold', rotY: Math.PI },
    { x: -4.2, z: -15.2, w: 2.05, h: 1.25, variant: 'medallion', rotY: 0 },
    { x: 4.2, z: -15.2, w: 2.05, h: 1.25, variant: 'medallion', rotY: 0 },
    { x: -4.2, z: -7.0, w: 1.85, h: 1.15, variant: 'medallion', rotY: 0 },
    { x: 4.2, z: -7.0, w: 1.85, h: 1.15, variant: 'medallion', rotY: 0 },
    { x: -4.2, z: 7.0, w: 1.85, h: 1.15, variant: 'medallion', rotY: Math.PI },
    { x: 4.2, z: 7.0, w: 1.85, h: 1.15, variant: 'medallion', rotY: Math.PI },
    { x: -4.2, z: 15.2, w: 2.05, h: 1.25, variant: 'medallion', rotY: Math.PI },
    { x: 4.2, z: 15.2, w: 2.05, h: 1.25, variant: 'medallion', rotY: Math.PI },
  ];
  for (const fi of floorInlayPlacements) {
    const inlay = createTogFloorInlayMesh({
      width: fi.w,
      height: fi.h,
      variant: fi.variant,
      maxAniso,
    });
    inlay.position.set(fi.x, 0.008, fi.z);
    inlay.rotation.y = fi.rotY;
    root.add(inlay);
  }

  // Central Chess Altar Pedestal & Outer Golden Rune Layer remain anchored at (0,0,0) in wizardChessEngine.js

  // =========================================================================
  // 3. North End Wall (Z = -24.5): Monumental Doom-Citadel Monolithic Hearth,
  //    Colossal Stepped Tower Spine, Sovereign Overlook & Hero TØG Heraldry
  // =========================================================================
  const northGroup = new THREE.Group();

  const gableShape = new THREE.Shape();
  gableShape.moveTo(-HALL_HALF_W - 0.8, 0);
  gableShape.lineTo(HALL_HALF_W + 0.8, 0);
  gableShape.lineTo(HALL_HALF_W + 0.8, EAVE_Y);
  gableShape.lineTo(0, RIDGE_Y + 0.65);
  gableShape.lineTo(-HALL_HALF_W - 0.8, EAVE_Y);
  gableShape.closePath();

  const gableGeo = new THREE.ExtrudeGeometry(gableShape, { depth: 1.1, bevelEnabled: false });
  const northWallMesh = new THREE.Mesh(gableGeo, wallStoneMat);
  northWallMesh.position.set(0, 0, -HALL_HALF_L - 1.1);
  northWallMesh.receiveShadow = true;
  northGroup.add(northWallMesh);

  // Monumental Stepped Fireplace Surround & Hearth Base (Doom Citadel scale)
  const hearthBase = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.34, 2.8), trimStoneMat);
  hearthBase.position.set(0, 0.17, -HALL_HALF_L + 1.25);
  hearthBase.receiveShadow = true;
  northGroup.add(hearthBase);

  for (const side of [-1, 1]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(1.95, 5.2, 2.45), pillarStoneMat);
    pier.position.set(side * 3.55, 2.7, -HALL_HALF_L + 1.1);
    pier.receiveShadow = true;
    northGroup.add(pier);

    // Towering flanking Doom Citadel buttress spines rising all the way to the roof slope
    const spireRib = new THREE.Mesh(new THREE.BoxGeometry(1.25, 16.5, 1.35), pillarStoneMat);
    spireRib.position.set(side * 7.6, 8.25, -HALL_HALF_L + 0.65);
    northGroup.add(spireRib);

    const spireCap = new THREE.Mesh(new THREE.ConeGeometry(0.95, 3.2, 4), brushedSilverMat);
    spireCap.rotation.y = Math.PI * 0.25;
    spireCap.position.set(side * 7.6, 17.8, -HALL_HALF_L + 0.65);
    northGroup.add(spireCap);

    // Sculpted corbel brackets supporting the monumental stone mantel
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.92, 0.86), trimStoneMat);
    corbel.position.set(side * 3.35, 4.95, -HALL_HALF_L + 2.45);
    northGroup.add(corbel);
  }

  // Deep burnished Firebox Chamber
  const fireboxBack = new THREE.Mesh(new THREE.BoxGeometry(5.35, 4.45, 0.45), blackObsidianMat);
  fireboxBack.position.set(0, 2.42, -HALL_HALF_L + 0.12);
  northGroup.add(fireboxBack);

  const fireboxLintArch = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.95, 2.35), pillarStoneMat);
  fireboxLintArch.position.set(0, 4.82, -HALL_HALF_L + 1.12);
  northGroup.add(fireboxLintArch);

  // Carved Stone Mantelpiece Shelf with Gilded Trim Line
  const mantelShelf = new THREE.Mesh(new THREE.BoxGeometry(9.95, 0.52, 2.95), trimStoneMat);
  mantelShelf.position.set(0, 5.48, -HALL_HALF_L + 1.42);
  northGroup.add(mantelShelf);

  const mantelGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(9.8, 0.10, 3.0), gildedGoldMat);
  mantelGoldTrim.position.set(0, 5.22, -HALL_HALF_L + 1.42);
  northGroup.add(mantelGoldTrim);

  // Colossal Tapered Doom-Citadel Chimney Hood soaring 23.6m to the roof ridge
  const chimneyTierData = [
    { y: 7.45, h: 3.6, w: 8.6, d: 2.35 },
    { y: 11.05, h: 3.6, w: 7.4, d: 2.05 },
    { y: 14.65, h: 3.6, w: 6.2, d: 1.75 },
    { y: 18.25, h: 3.6, w: 5.0, d: 1.48 },
    { y: 21.45, h: 3.2, w: 3.9, d: 1.26 },
  ];
  for (const tier of chimneyTierData) {
    const hoodTier = new THREE.Mesh(new THREE.BoxGeometry(tier.w, tier.h, tier.d), pillarStoneMat);
    hoodTier.position.set(0, tier.y, -HALL_HALF_L + tier.d * 0.5);
    hoodTier.receiveShadow = true;
    northGroup.add(hoodTier);

    const tierSilverBand = new THREE.Mesh(
      new THREE.BoxGeometry(tier.w + 0.22, 0.16, tier.d + 0.14),
      brushedSilverMat
    );
    tierSilverBand.position.set(0, tier.y + tier.h * 0.5, -HALL_HALF_L + tier.d * 0.5);
    northGroup.add(tierSilverBand);
  }

  // Dominant Ceremonial TØG Royal Banner centered high on the Monumental North Citadel Chimney
  const northHeroBanner = createTogRoyalBanner({
    variant: 'throne',
    width: 5.35,
    height: 7.55,
    windAmplitude: 0.055,
    phase: 0.4,
    doubleSidedEmblem: true,
    maxAniso,
  });
  northHeroBanner.root.position.set(0, 14.1, -HALL_HALF_L + 2.45);
  northGroup.add(northHeroBanner.root);
  togBanners.push(northHeroBanner);

  // Sculpted 3D Carved TØG Stone & Metallic Relief mounted on the Fireplace Mantel Keystone
  const northMantelCrest = createCarvedTogEmblem3D({
    style: 'stone',
    scale: 1.28,
    withBackingPlaque: true,
    withWordmarkBar: true,
    maxAniso,
  });
  northMantelCrest.position.set(0, 5.72, -HALL_HALF_L + 2.86);
  northGroup.add(northMantelCrest);

  // Left & Right Colossal North Wing TØG Ceremonial Banners & 3D Crests
  for (const sx of [-1, 1]) {
    const northWingBanner = createTogRoyalBanner({
      variant: 'gallery',
      width: 3.85,
      height: 5.65,
      windAmplitude: 0.045,
      phase: sx > 0 ? 0.9 : 1.7,
      doubleSidedEmblem: true,
      maxAniso,
    });
    northWingBanner.root.position.set(sx * 10.6, 12.1, -HALL_HALF_L + 0.38);
    northGroup.add(northWingBanner.root);
    togBanners.push(northWingBanner);

    const northWingCrest = createCarvedTogEmblem3D({
      style: 'plaque',
      scale: 1.05,
      withBackingPlaque: true,
      withWordmarkBar: true,
      maxAniso,
    });
    northWingCrest.position.set(sx * 10.6, 4.95, -HALL_HALF_L + 0.32);
    northGroup.add(northWingCrest);
  }

  // Sweeping torchlight spotlight dedicated to the Scene 06 TØG Brand Reveal
  const togSweepTarget = new THREE.Object3D();
  togSweepTarget.position.set(0, 10.8, -HALL_HALF_L + 2.45);
  northGroup.add(togSweepTarget);
  const togSweepLight = new THREE.SpotLight(0xffd788, 0, 44, Math.PI * 0.28, 0.56, 1.15);
  togSweepLight.position.set(-5.2, 12.0, -HALL_HALF_L + 9.2);
  togSweepLight.target = togSweepTarget;
  northGroup.add(togSweepLight);

  // Colossal Glowing Hearth Fire Logs & Shader Flames inside the Monumental Fireplace
  for (let i = 0; i < 6; i++) {
    const log = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.21, 2.75, 8), darkTimberMat);
    log.rotation.z = Math.PI / 2 + (i - 2.5) * 0.12;
    log.rotation.y = (i - 2.5) * 0.20;
    log.position.set((i - 2.5) * 0.44, 0.56, -HALL_HALF_L + 1.02);
    northGroup.add(log);
  }
  const hearthFire1 = createHearthFlameShader();
  hearthFlameUniforms.push(hearthFire1.uniforms);
  const firePlane1 = new THREE.Mesh(new THREE.PlaneGeometry(3.85, 2.95, 14, 14), hearthFire1.mat);
  firePlane1.position.set(0, 1.95, -HALL_HALF_L + 1.08);
  northGroup.add(firePlane1);

  const firePlane2 = new THREE.Mesh(new THREE.PlaneGeometry(3.15, 2.45, 12, 12), hearthFire1.mat);
  firePlane2.position.set(0, 1.75, -HALL_HALF_L + 1.32);
  firePlane2.rotation.y = 0.18;
  northGroup.add(firePlane2);

  const hearthLight = new THREE.PointLight(0xffe0a3, 14.5, 48, 1.15);
  hearthLight.position.set(0, 3.1, -HALL_HALF_L + 3.0);
  northGroup.add(hearthLight);

  root.add(northGroup);

  // =========================================================================
  // 4. South End Wall (Z = +24.5): Colossal El Dorado Gold & Silver War Gates,
  //    Centered Symmetrical Hero TØG Banner, Wing Banners & Door Emblems
  // =========================================================================
  const southWallMesh = new THREE.Mesh(gableGeo, wallStoneMat);
  southWallMesh.position.set(0, 0, HALL_HALF_L);
  southWallMesh.receiveShadow = true;
  root.add(southWallMesh);

  const doorSurround = new THREE.Mesh(new THREE.BoxGeometry(7.9, 9.6, 0.92), trimStoneMat);
  doorSurround.position.set(0, 4.8, HALL_HALF_L - 0.36);
  root.add(doorSurround);

  const doorLeaves = new THREE.Mesh(new THREE.BoxGeometry(6.2, 8.4, 0.34), darkTimberMat);
  doorLeaves.position.set(0, 4.24, HALL_HALF_L - 0.72);
  root.add(doorLeaves);

  for (const sx of [-1, 1]) {
    const doorPanel = new THREE.Mesh(new THREE.BoxGeometry(2.45, 7.35, 0.12), blackenedIronMat);
    doorPanel.position.set(sx * 1.55, 4.24, HALL_HALF_L - 0.88);
    root.add(doorPanel);

    const doorInnerGold = new THREE.Mesh(new THREE.BoxGeometry(2.05, 6.85, 0.12), tarnishedBronzeMat);
    doorInnerGold.position.set(sx * 1.55, 4.24, HALL_HALF_L - 0.92);
    root.add(doorInnerGold);

    const doorLeafCrest = createCarvedTogEmblem3D({
      style: 'plaque',
      scale: 0.72,
      withBackingPlaque: true,
      withWordmarkBar: false,
      maxAniso,
    });
    doorLeafCrest.position.set(sx * 1.55, 4.65, HALL_HALF_L - 1.02);
    doorLeafCrest.rotation.y = Math.PI;
    root.add(doorLeafCrest);
  }

  const doorSeam = new THREE.Mesh(new THREE.BoxGeometry(0.16, 8.42, 0.45), blackenedIronMat);
  doorSeam.position.set(0, 4.24, HALL_HALF_L - 0.76);
  root.add(doorSeam);

  // Inner South Gatehouse Barbican: Forged Blackened-Iron Spiked Portcullis Grille & Flanking Hexagonal Turrets
  const innerPortcullis = new THREE.Group();
  innerPortcullis.position.set(0, 7.62, HALL_HALF_L - 1.18);
  for (let px = -2.6; px <= 2.61; px += 0.52) {
    const vBar = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.055, 2.05, 8), blackenedIronMat);
    vBar.position.x = px;
    innerPortcullis.add(vBar);

    const spike = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.36, 4), blackenedIronMat);
    spike.rotation.x = Math.PI;
    spike.position.set(px, -1.14, 0);
    innerPortcullis.add(spike);
  }
  for (const py of [-0.72, -0.18, 0.36, 0.88]) {
    const hBar = new THREE.Mesh(new THREE.BoxGeometry(5.65, 0.09, 0.10), blackenedIronMat);
    hBar.position.y = py;
    innerPortcullis.add(hBar);
  }
  // Tarnished bronze winch chains anchoring portcullis into South Machicolation gallery
  for (const cx of [-2.15, 2.15]) {
    const winchChain = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 2.4, 6), tarnishedBronzeMat);
    winchChain.position.set(cx, 1.85, 0.06);
    innerPortcullis.add(winchChain);
  }
  root.add(innerPortcullis);

  // Twin Hexagonal Inner Gatehouse Bastion Turrets flanking the South War Gates
  for (const sx of [-1, 1]) {
    const igShaft = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.08, 13.8, 6), pillarStoneMat);
    igShaft.position.set(sx * 4.55, 6.9, HALL_HALF_L - 1.15);
    root.add(igShaft);

    const igPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.22, 1.34, 1.1, 6), trimStoneMat);
    igPlinth.position.set(sx * 4.55, 0.55, HALL_HALF_L - 1.15);
    root.add(igPlinth);

    const igCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.18, 0.96, 0.55, 6), trimStoneMat);
    igCollar.position.set(sx * 4.55, 13.9, HALL_HALF_L - 1.15);
    root.add(igCollar);

    const igSpire = new THREE.Mesh(new THREE.ConeGeometry(1.16, 3.2, 6), ruinStoneMat);
    igSpire.position.set(sx * 4.55, 15.75, HALL_HALF_L - 1.15);
    root.add(igSpire);

    for (const sy of [4.2, 8.2]) {
      const slit = new THREE.Mesh(
        new THREE.PlaneGeometry(0.18, 1.35),
        new THREE.MeshBasicMaterial({ color: 0xffe494 })
      );
      slit.position.set(sx * 4.55, sy, HALL_HALF_L - 2.14);
      slit.rotation.y = Math.PI;
      root.add(slit);
    }
  }

  // 3D Carved TØG Architectural Keystone Emblem mounted prominently above Main South Entrance
  const southEntranceCrest = createCarvedTogEmblem3D({
    style: 'stone',
    scale: 1.38,
    withBackingPlaque: true,
    withWordmarkBar: true,
    maxAniso,
  });
  southEntranceCrest.position.set(0, 9.2, HALL_HALF_L - 0.90);
  southEntranceCrest.rotation.y = Math.PI;
  root.add(southEntranceCrest);

  // Upper South gallery balcony with silver-gold rail, machicolation corbels & crenellated battlements
  const southBalcony = new THREE.Mesh(new THREE.BoxGeometry(HALL_HALF_W * 2 - 1.2, 1.35, 0.92), timberMat);
  southBalcony.position.set(0, 10.6, HALL_HALF_L - 0.72);
  root.add(southBalcony);

  const southBalconyTrim = new THREE.Mesh(new THREE.BoxGeometry(HALL_HALF_W * 2 - 1.2, 0.12, 0.96), brushedSilverMat);
  southBalconyTrim.position.set(0, 11.32, HALL_HALF_L - 0.72);
  root.add(southBalconyTrim);

  for (let mx = -7.6; mx <= 7.61; mx += 1.52) {
    const corbel = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.56, 0.54), brushedSilverMat);
    corbel.position.set(mx, 9.68, HALL_HALF_L - 0.96);
    root.add(corbel);

    const merlon = new THREE.Mesh(new THREE.BoxGeometry(0.62, 0.56, 0.34), pillarStoneMat);
    merlon.position.set(mx, 11.66, HALL_HALF_L - 1.02);
    root.add(merlon);
  }

  const southGalleryBanner = createTogRoyalBanner({
    variant: 'throne',
    width: 5.25,
    height: 6.45,
    windAmplitude: 0.05,
    phase: 2.1,
    doubleSidedEmblem: true,
    maxAniso,
  });
  southGalleryBanner.root.position.set(0, 16.5, HALL_HALF_L - 1.28);
  southGalleryBanner.root.rotation.y = Math.PI;
  root.add(southGalleryBanner.root);
  togBanners.push(southGalleryBanner);

  // Symmetrical Left & Right South Wing TØG Banners + 3D Wall Crests (matching North wings!)
  for (const sx of [-1, 1]) {
    const southWingBanner = createTogRoyalBanner({
      variant: 'gallery',
      width: 3.85,
      height: 5.65,
      windAmplitude: 0.045,
      phase: sx > 0 ? 2.5 : 3.2,
      doubleSidedEmblem: true,
      maxAniso,
    });
    southWingBanner.root.position.set(sx * 10.6, 12.1, HALL_HALF_L - 1.28);
    southWingBanner.root.rotation.y = Math.PI;
    root.add(southWingBanner.root);
    togBanners.push(southWingBanner);

    const southWingCrest = createCarvedTogEmblem3D({
      style: 'plaque',
      scale: 1.05,
      withBackingPlaque: true,
      withWordmarkBar: true,
      maxAniso,
    });
    southWingCrest.position.set(sx * 10.6, 4.95, HALL_HALF_L - 0.36);
    southWingCrest.rotation.y = Math.PI;
    root.add(southWingCrest);
  }

  // =========================================================================
  // 5. West Wall (X = -14.5): Soaring Two-Story Gothic Lancet Windows,
  //    Volumetric Cathedral Light Shafts, Exterior Doom Citadel Spires & TØG Heraldry
  // =========================================================================
  const bayZs = [-16.0, -9.6, -3.2, 3.2, 9.6, 16.0];
  const pierZs = [-19.2, -12.8, -6.4, 0.0, 6.4, 12.8, 19.2];

  const westOuterWall = new THREE.Mesh(
    new THREE.BoxGeometry(0.9, EAVE_Y + 0.8, HALL_HALF_L * 2 + 0.8),
    wallStoneMat
  );
  westOuterWall.position.set(-HALL_HALF_W - 1.35, (EAVE_Y + 0.8) * 0.5, 0);
  root.add(westOuterWall);

  // Horizontal masonry bands (monumental dado, mid triforium cornice, upper frieze)
  const westDado = new THREE.Mesh(new THREE.BoxGeometry(1.4, 1.9, HALL_HALF_L * 2), wallStoneMat);
  westDado.position.set(-HALL_HALF_W - 0.36, 0.95, 0);
  westDado.receiveShadow = true;
  root.add(westDado);

  const westMidCornice = new THREE.Mesh(new THREE.BoxGeometry(1.65, 1.05, HALL_HALF_L * 2), timberMat);
  westMidCornice.position.set(-HALL_HALF_W - 0.25, 8.1, 0);
  root.add(westMidCornice);

  const westMidGoldTrim = new THREE.Mesh(new THREE.BoxGeometry(1.74, 0.12, HALL_HALF_L * 2), gildedGoldMat);
  westMidGoldTrim.position.set(-HALL_HALF_W - 0.20, 7.56, 0);
  root.add(westMidGoldTrim);

  const westUpperFrieze = new THREE.Mesh(new THREE.BoxGeometry(1.45, 1.25, HALL_HALF_L * 2), wallStoneMat);
  westUpperFrieze.position.set(-HALL_HALF_W - 0.36, EAVE_Y - 0.55, 0);
  root.add(westUpperFrieze);

  // Soft misty twilight sunbeam shafts pouring from West Gothic lancet windows
  const beamMat = new THREE.MeshBasicMaterial({
    color: 0xaab4c8,
    transparent: true,
    opacity: 0.032,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // Recessed Monumental Arched Lancet Windows in all 6 West Bays (Lower + Upper Clerestory)
  for (let bi = 0; bi < bayZs.length; bi++) {
    const bz = bayZs[bi];

    const lowPane = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 5.2), windowGlassMat);
    lowPane.rotation.y = Math.PI / 2;
    lowPane.position.set(-HALL_HALF_W - 0.76, 4.75, bz);
    root.add(lowPane);

    const centerMullion = new THREE.Mesh(new THREE.BoxGeometry(0.28, 5.25, 0.24), trimStoneMat);
    centerMullion.position.set(-HALL_HALF_W - 0.52, 4.75, bz);
    root.add(centerMullion);

    const transomBar = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.22, 4.65), trimStoneMat);
    transomBar.position.set(-HALL_HALF_W - 0.52, 5.4, bz);
    root.add(transomBar);

    const lowArchRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.3, 0.22, 8, 22, Math.PI),
      trimStoneMat
    );
    lowArchRing.rotation.y = Math.PI / 2;
    lowArchRing.position.set(-HALL_HALF_W + 0.18, 4.95, bz);
    root.add(lowArchRing);

    // Tall upper Gothic clerestory window pane
    const upPane = new THREE.Mesh(new THREE.PlaneGeometry(4.1, 3.85), windowGlassMat);
    upPane.rotation.y = Math.PI / 2;
    upPane.position.set(-HALL_HALF_W - 0.76, 10.85, bz);
    root.add(upPane);

    const upMullion = new THREE.Mesh(new THREE.BoxGeometry(0.24, 3.85, 0.20), trimStoneMat);
    upMullion.position.set(-HALL_HALF_W - 0.52, 10.85, bz);
    root.add(upMullion);

    const upArchRing = new THREE.Mesh(
      new THREE.TorusGeometry(2.05, 0.20, 8, 20, Math.PI),
      trimStoneMat
    );
    upArchRing.rotation.y = Math.PI / 2;
    upArchRing.position.set(-HALL_HALF_W + 0.18, 10.65, bz);
    root.add(upArchRing);

    // Volumetric light beam pouring down from upper clerestory every other bay
    if (bi === 1 || bi === 2 || bi === 3 || bi === 4) {
      const beam = new THREE.Mesh(new THREE.PlaneGeometry(3.4, 15.5), beamMat);
      beam.position.set(-HALL_HALF_W + 5.4, 6.2, bz);
      beam.rotation.z = -0.62;
      root.add(beam);
    }

    if (bi === 0 || bi === 2 || bi === 3 || bi === 5) {
      const wLight = new THREE.PointLight(0xffe7b2, 7.2, 34, 1.15);
      wLight.position.set(-HALL_HALF_W + 2.2, 7.8, bz);
      root.add(wLight);
      windowLights.push(wLight);
    }

    // West Bay TØG Wall Crest on mid-cornice spandrel + Upper West Gallery TØG Banner
    const westSpandrelCrest = createCarvedTogEmblem3D({
      style: 'plaque',
      scale: 0.88,
      withBackingPlaque: true,
      withWordmarkBar: true,
      maxAniso,
    });
    westSpandrelCrest.position.set(-HALL_HALF_W + 0.64, 8.1, bz);
    westSpandrelCrest.rotation.y = Math.PI * 0.5;
    root.add(westSpandrelCrest);

    const westGalleryBanner = createTogRoyalBanner({
      variant: 'gallery',
      width: 3.4,
      height: 2.85,
      windAmplitude: 0.042,
      phase: 0.5 + bz * 0.12,
      doubleSidedEmblem: true,
      maxAniso,
    });
    westGalleryBanner.root.position.set(-HALL_HALF_W + 0.52, 13.7, bz);
    westGalleryBanner.root.rotation.y = Math.PI * 0.5;
    root.add(westGalleryBanner.root);
    togBanners.push(westGalleryBanner);

    // Carved Gold & Silver War-Armory Window Bench beneath lower window
    const bench = new THREE.Group();
    const bSeat = new THREE.Mesh(new THREE.BoxGeometry(1.35, 0.20, 3.8), gildedGoldMat);
    bSeat.position.set(-HALL_HALF_W + 1.0, 0.78, bz);
    bench.add(bSeat);
    const bCushion = new THREE.Mesh(new THREE.BoxGeometry(1.20, 0.16, 3.5), brushedSilverMat);
    bCushion.position.set(-HALL_HALF_W + 1.0, 0.94, bz);
    bench.add(bCushion);
    const bBack = new THREE.Mesh(new THREE.BoxGeometry(0.20, 0.78, 3.8), darkTimberMat);
    bBack.position.set(-HALL_HALF_W + 0.42, 1.15, bz);
    bench.add(bBack);
    for (const lz of [-1.65, 1.65]) {
      const leg = new THREE.Mesh(new THREE.BoxGeometry(1.25, 0.76, 0.22), darkTimberMat);
      leg.position.set(-HALL_HALF_W + 1.0, 0.38, bz + lz);
      bench.add(leg);
    }
    root.add(bench);
  }

  // =========================================================================
  // 6. East Wall (X = +14.5): Monumental Elevated Triforium Gallery Balustrade,
  //    Colossal Gothic Archways, Alcove & Gallery TØG Banners + Banquet Tables
  // =========================================================================
  const eastWallMesh = new THREE.Mesh(
    new THREE.BoxGeometry(1.25, EAVE_Y + 0.8, HALL_HALF_L * 2 + 0.8),
    wallStoneMat
  );
  eastWallMesh.position.set(HALL_HALF_W + 0.62, (EAVE_Y + 0.8) * 0.5, 0);
  eastWallMesh.receiveShadow = true;
  root.add(eastWallMesh);

  // Continuous Elevated Triforium Gallery Balustrade along the East Wall
  const galleryDeck = new THREE.Mesh(new THREE.BoxGeometry(1.85, 0.44, HALL_HALF_L * 2 - 1.2), timberMat);
  galleryDeck.position.set(HALL_HALF_W - 0.85, 8.45, 0);
  root.add(galleryDeck);

  const galleryTopRail = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.22, HALL_HALF_L * 2 - 1.2), timberMat);
  galleryTopRail.position.set(HALL_HALF_W - 1.65, 10.15, 0);
  root.add(galleryTopRail);

  const galleryGoldRail = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.08, HALL_HALF_L * 2 - 1.2), gildedGoldMat);
  galleryGoldRail.position.set(HALL_HALF_W - 1.65, 10.28, 0);
  root.add(galleryGoldRail);

  const balusterCount = 86;
  const balusterGeo = new THREE.BoxGeometry(0.14, 1.48, 0.14);
  const balusters = new THREE.InstancedMesh(balusterGeo, darkTimberMat, balusterCount);
  const bDummy = new THREE.Object3D();
  for (let i = 0; i < balusterCount; i++) {
    const z = -HALL_HALF_L + 1.2 + (i / (balusterCount - 1)) * (HALL_HALF_L * 2 - 2.4);
    bDummy.position.set(HALL_HALF_W - 1.65, 9.35, z);
    bDummy.updateMatrix();
    balusters.setMatrixAt(i, bDummy.matrix);
  }
  balusters.instanceMatrix.needsUpdate = true;
  balusters.computeBoundingSphere();
  root.add(balusters);

  // East Gallery Machicolation Stone Corbels (underside) & Crenellated Citadel Merlons (top parapet)
  for (let mz = -21.0; mz <= 21.01; mz += 2.0) {
    const eastCorbel = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.58, 0.36), brushedSilverMat);
    eastCorbel.position.set(HALL_HALF_W - 1.28, 7.98, mz);
    root.add(eastCorbel);

    const eastMerlon = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.52, 0.78), pillarStoneMat);
    eastMerlon.position.set(HALL_HALF_W - 1.65, 10.56, mz);
    root.add(eastMerlon);

    const eastMerlonCap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.10, 0.84), brushedSilverMat);
    eastMerlonCap.position.set(HALL_HALF_W - 1.65, 10.86, mz);
    root.add(eastMerlonCap);
  }

  // East Bays: Pointed Stone Archways (Lower) + Colossal TØG Banners (Upper) + Banquet Tables
  for (let i = 0; i < bayZs.length; i++) {
    const bz = bayZs[i];

    const eastGalleryBanner = createTogRoyalBanner({
      variant: 'gallery',
      width: 3.85,
      height: 3.45,
      windAmplitude: 0.044,
      phase: 0.9 + i * 0.7,
      doubleSidedEmblem: true,
      maxAniso,
    });
    eastGalleryBanner.root.position.set(HALL_HALF_W - 0.22, 13.7, bz);
    eastGalleryBanner.root.rotation.y = -Math.PI / 2;
    root.add(eastGalleryBanner.root);
    togBanners.push(eastGalleryBanner);

    const archBackplate = new THREE.Mesh(new THREE.BoxGeometry(0.28, 6.1, 3.2), darkTimberMat);
    archBackplate.position.set(HALL_HALF_W - 0.08, 3.05, bz);
    root.add(archBackplate);

    const alcoveGoldPanel = new THREE.Mesh(new THREE.BoxGeometry(0.12, 5.5, 2.7), gildedGoldMat);
    alcoveGoldPanel.position.set(HALL_HALF_W - 0.20, 3.05, bz);
    root.add(alcoveGoldPanel);

    const eastAlcoveBanner = createTogRoyalBanner({
      variant: 'gallery',
      width: 2.55,
      height: 3.95,
      windAmplitude: 0.036,
      phase: 1.4 + i * 0.75,
      doubleSidedEmblem: true,
      maxAniso,
    });
    eastAlcoveBanner.root.position.set(HALL_HALF_W - 0.42, 5.42, bz);
    eastAlcoveBanner.root.rotation.y = -Math.PI / 2;
    root.add(eastAlcoveBanner.root);
    togBanners.push(eastAlcoveBanner);

    for (const s of [-1, 1]) {
      const jamb = new THREE.Mesh(new THREE.BoxGeometry(0.55, 6.1, 0.42), trimStoneMat);
      jamb.position.set(HALL_HALF_W - 0.22, 3.05, bz + s * 1.75);
      root.add(jamb);
    }
    const archTop = new THREE.Mesh(new THREE.TorusGeometry(1.75, 0.24, 8, 18, Math.PI), trimStoneMat);
    archTop.rotation.y = -Math.PI / 2;
    archTop.position.set(HALL_HALF_W - 0.22, 5.1, bz);
    root.add(archTop);

    const eastArchCrest = createCarvedTogEmblem3D({
      style: 'plaque',
      scale: 0.76,
      withBackingPlaque: true,
      withWordmarkBar: false,
      maxAniso,
    });
    eastArchCrest.position.set(HALL_HALF_W - 0.46, 7.45, bz);
    eastArchCrest.rotation.y = -Math.PI / 2;
    root.add(eastArchCrest);

    if (i === 1 || i === 4) {
      const tableGroup = new THREE.Group();
      const tx = HALL_HALF_W - 2.95;
      const top = new THREE.Mesh(new THREE.BoxGeometry(1.65, 0.14, 4.6), gildedGoldMat);
      top.position.set(tx, 1.05, bz);
      top.receiveShadow = true;
      tableGroup.add(top);
      const topTrim = new THREE.Mesh(new THREE.BoxGeometry(1.68, 0.04, 4.64), brushedSilverMat);
      topTrim.position.set(tx, 0.98, bz);
      tableGroup.add(topTrim);
      for (const lz of [-1.85, 1.85]) {
        const trestle = new THREE.Mesh(new THREE.BoxGeometry(1.28, 0.98, 0.22), darkTimberMat);
        trestle.position.set(tx, 0.49, bz + lz);
        tableGroup.add(trestle);
      }
      for (const cz of [-1.45, 0, 1.45]) {
        const chairSeat = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.10, 0.64), darkTimberMat);
        chairSeat.position.set(tx - 0.96, 0.64, bz + cz);
        tableGroup.add(chairSeat);
        const chairBack = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.98, 0.64), gildedGoldMat);
        chairBack.position.set(tx - 1.24, 1.12, bz + cz);
        tableGroup.add(chairBack);
      }
      const candBase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.20, 0.09, 12), gildedGoldMat);
      candBase.position.set(tx, 1.16, bz);
      tableGroup.add(candBase);
      for (const cz of [-0.32, 0, 0.32]) {
        const wax = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.036, 0.36, 8), candleWaxMat);
        wax.position.set(tx, 1.35, bz + cz);
        tableGroup.add(wax);
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.032, 0.10, 6), candleFlameMat);
        flame.position.set(tx, 1.56, bz + cz);
        tableGroup.add(flame);
      }
      root.add(tableGroup);
    }
  }

  // =========================================================================
  // 7. Monumental Doom-Citadel Compound Piers, Victorian Antique Bronze Sconces &
  //    Soaring 23.6m Gothic Hammerbeam & Flying Stone Rib Trusses
  // =========================================================================
  function buildWallSconce(
    x: number,
    y: number,
    z: number,
    dirSign: number,
    withPointLight: boolean
  ) {
    const sconceInst = createVictorianWallSconce(sconceMats, {
      scale: 1.32,
      withPointLight,
      lightIntensity: 2.35,
    });
    sconceInst.root.position.set(x, y, z);
    sconceInst.root.rotation.y = dirSign > 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
    root.add(sconceInst.root);
    wallSconces.push(sconceInst);
  }

  for (const pz of pierZs) {
    for (const side of [-1, 1]) {
      // Heavy stepped Fallen Kingdom compound pier shaft
      const pilaster = new THREE.Mesh(new THREE.BoxGeometry(1.75, EAVE_Y + 0.2, 1.82), pillarStoneMat);
      pilaster.position.set(side * (HALL_HALF_W - 0.65), (EAVE_Y + 0.2) * 0.5, pz);
      pilaster.receiveShadow = true;
      root.add(pilaster);

      // Flanking Gothic colonnette ribs (outermost corner ribs at pz = ±19.2 snapped mid-height!)
      const isShatteredColonnette =
        (pz === -19.2 && side === -1) || (pz === 19.2 && side === 1);
      if (isShatteredColonnette) {
        const stumpH = pz < 0 ? 5.6 : 6.8;
        const brokenRib = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, stumpH, 10), trimStoneMat);
        brokenRib.position.set(side * (HALL_HALF_W - 1.56), stumpH * 0.5, pz);
        root.add(brokenRib);

        const fractureCrown = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.44, 7), ruinStoneMat);
        fractureCrown.position.set(side * (HALL_HALF_W - 1.56), stumpH + 0.16, pz);
        fractureCrown.rotation.z = side * 0.22;
        root.add(fractureCrown);

        // Toppled broken colonnette drum resting beside the outer pier plinth
        const fallenDrum = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.31, 2.15, 10), trimStoneMat);
        fallenDrum.position.set(side * (HALL_HALF_W - 2.65), 0.29, pz - Math.sign(pz) * 0.75);
        fallenDrum.rotation.set(0.08, side * 0.48, Math.PI * 0.5);
        fallenDrum.castShadow = true;
        root.add(fallenDrum);
      } else {
        const innerRib = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, EAVE_Y, 10), trimStoneMat);
        innerRib.position.set(side * (HALL_HALF_W - 1.56), EAVE_Y * 0.5, pz);
        root.add(innerRib);
      }

      const pBase = new THREE.Mesh(new THREE.BoxGeometry(2.12, 1.05, 2.18), trimStoneMat);
      pBase.position.set(side * (HALL_HALF_W - 0.65), 0.525, pz);
      root.add(pBase);

      const pMidBand = new THREE.Mesh(new THREE.BoxGeometry(2.02, 0.38, 2.08), tarnishedBronzeMat);
      pMidBand.position.set(side * (HALL_HALF_W - 0.65), EAVE_Y * 0.55, pz);
      root.add(pMidBand);

      const pCap = new THREE.Mesh(new THREE.BoxGeometry(2.08, 0.52, 2.12), trimStoneMat);
      pCap.position.set(side * (HALL_HALF_W - 0.65), EAVE_Y - 0.28, pz);
      root.add(pCap);

      if (Math.abs(pz) < 15.0) {
        const sconceY = side > 0 ? 10.6 : 5.8;
        const mountX = side * (HALL_HALF_W - (side > 0 ? 1.855 : 1.875));
        buildWallSconce(mountX, sconceY, pz, -side, pz === 0);
      }

      // Colossal Vertical TØG Royal Pillar Banners flanking the nave at z = -12.8, -6.4, +6.4, +12.8
      if (pz === -12.8 || pz === -6.4 || pz === 6.4 || pz === 12.8) {
        const pillarBanner = createTogRoyalBanner({
          variant: 'pillar',
          width: 2.35,
          height: 7.4,
          windAmplitude: 0.085,
          phase: (pz > 0 ? 1.8 : 0.2) + (side > 0 ? 1.1 : 0.0),
          doubleSidedEmblem: true,
          maxAniso,
        });
        pillarBanner.root.position.set(side * (HALL_HALF_W - 2.68), 12.5, pz);
        pillarBanner.root.rotation.y = pz < 0 ? -side * 0.22 : Math.PI + side * 0.22;
        root.add(pillarBanner.root);
        togBanners.push(pillarBanner);
      }

      // 3D Carved TØG Pillar Relief Medallions on EVERY architectural pilaster
      const pilasterCrest = createCarvedTogEmblem3D({
        style: 'pillar',
        scale: 0.82,
        withBackingPlaque: true,
        withWordmarkBar: false,
        maxAniso,
      });
      pilasterCrest.position.set(side * (HALL_HALF_W - 1.62), 4.65, pz);
      pilasterCrest.rotation.y = side > 0 ? -Math.PI * 0.5 : Math.PI * 0.5;
      root.add(pilasterCrest);
    }

    // Massive Transverse Hammerbeam & Flying Stone Rib Truss spanning 29m across to 23.6m peak!
    // In the Fallen Kingdom Great Hall, spans at pz = ±12.8 are fractured mid-span beneath sky breaches.
    const trussGroup = new THREE.Group();
    const isBrokenTrussSpan = pz === -12.8 || pz === 12.8;
    const slopeLen = Math.hypot(HALL_HALF_W + 0.6, RIDGE_Y - EAVE_Y);
    const slopeAngle = Math.atan2(RIDGE_Y - EAVE_Y, HALL_HALF_W + 0.6);

    if (isBrokenTrussSpan) {
      for (const side of [-1, 1]) {
        const stubTie = new THREE.Mesh(new THREE.BoxGeometry(7.2, 0.72, 0.68), darkTimberMat);
        stubTie.position.set(side * (HALL_HALF_W - 3.6), EAVE_Y + 0.15, pz);
        stubTie.rotation.z = side * 0.12;
        trussGroup.add(stubTie);

        const stubRafter = new THREE.Mesh(new THREE.BoxGeometry(slopeLen * 0.42, 0.64, 0.64), darkTimberMat);
        stubRafter.position.set(side * (HALL_HALF_W - 3.3), EAVE_Y + 2.1, pz);
        stubRafter.rotation.z = -side * (slopeAngle + 0.08);
        trussGroup.add(stubRafter);

        const braceCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(side * (HALL_HALF_W - 1.3), EAVE_Y - 5.2, pz),
          new THREE.Vector3(side * (HALL_HALF_W - 2.1), EAVE_Y - 0.5, pz),
          new THREE.Vector3(side * 6.8, EAVE_Y - 0.25, pz)
        );
        const braceMesh = new THREE.Mesh(new THREE.TubeGeometry(braceCurve, 14, 0.32, 6, false), timberMat);
        trussGroup.add(braceMesh);
      }
    } else {
      const tieBeam = new THREE.Mesh(new THREE.BoxGeometry(HALL_HALF_W * 2 - 0.4, 0.72, 0.68), timberMat);
      tieBeam.position.set(0, EAVE_Y + 0.35, pz);
      trussGroup.add(tieBeam);

      const kingH = RIDGE_Y - (EAVE_Y + 0.35);
      const kingPost = new THREE.Mesh(new THREE.BoxGeometry(0.62, kingH, 0.62), timberMat);
      kingPost.position.set(0, EAVE_Y + 0.35 + kingH * 0.5, pz);
      trussGroup.add(kingPost);

      for (const side of [-1, 1]) {
        const rafter = new THREE.Mesh(new THREE.BoxGeometry(slopeLen, 0.64, 0.64), timberMat);
        rafter.position.set(side * (HALL_HALF_W * 0.5), (EAVE_Y + RIDGE_Y) * 0.5 + 0.12, pz);
        rafter.rotation.z = -side * slopeAngle;
        trussGroup.add(rafter);

        const strut = new THREE.Mesh(new THREE.BoxGeometry(5.2, 0.44, 0.44), darkTimberMat);
        strut.position.set(side * 3.2, EAVE_Y + 2.45, pz);
        strut.rotation.z = side * 0.58;
        trussGroup.add(strut);

        // Soaring Gothic Hammerbeam Arch Brace rising from colossal pier up to tie-beam
        const braceCurve = new THREE.QuadraticBezierCurve3(
          new THREE.Vector3(side * (HALL_HALF_W - 1.3), EAVE_Y - 5.2, pz),
          new THREE.Vector3(side * (HALL_HALF_W - 2.1), EAVE_Y - 0.5, pz),
          new THREE.Vector3(side * 5.2, EAVE_Y + 0.24, pz)
        );
        const braceGeo = new THREE.TubeGeometry(braceCurve, 16, 0.32, 6, false);
        const braceMesh = new THREE.Mesh(braceGeo, timberMat);
        trussGroup.add(braceMesh);

        const strap = new THREE.Mesh(new THREE.BoxGeometry(0.36, 0.88, 0.76), tarnishedBronzeMat);
        strap.position.set(side * 5.2, EAVE_Y + 0.35, pz);
        trussGroup.add(strap);
      }
    }

    // Exterior Gothic Flying Buttresses & Pinnacle Spires visible beyond the West Lancet Windows
    const extPier = new THREE.Mesh(new THREE.BoxGeometry(1.15, 13.8, 1.15), pillarStoneMat);
    extPier.position.set(-HALL_HALF_W - 4.2, 6.9, pz);
    root.add(extPier);

    const extPinnacle = new THREE.Mesh(new THREE.ConeGeometry(0.82, 3.6, 4), trimStoneMat);
    extPinnacle.rotation.y = Math.PI * 0.25;
    extPinnacle.position.set(-HALL_HALF_W - 4.2, 15.6, pz);
    root.add(extPinnacle);

    const extFlyerCurve = new THREE.QuadraticBezierCurve3(
      new THREE.Vector3(-HALL_HALF_W - 4.0, 9.8, pz),
      new THREE.Vector3(-HALL_HALF_W - 2.6, 12.6, pz),
      new THREE.Vector3(-HALL_HALF_W - 1.2, 13.8, pz)
    );
    const extFlyer = new THREE.Mesh(new THREE.TubeGeometry(extFlyerCurve, 12, 0.28, 6, false), trimStoneMat);
    root.add(extFlyer);

    root.add(trussGroup);
  }

  // 4 Colossal Corner Octagonal Citadel Bastion Turrets with Battlements & Spires
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      const cx = sx * (HALL_HALF_W - 1.15);
      const cz = sz * (HALL_HALF_L - 1.35);

      const turretShaft = new THREE.Mesh(new THREE.CylinderGeometry(1.06, 1.24, EAVE_Y, 8), pillarStoneMat);
      turretShaft.position.set(cx, EAVE_Y * 0.5, cz);
      root.add(turretShaft);

      const turretPlinth = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.52, 1.1, 8), trimStoneMat);
      turretPlinth.position.set(cx, 0.55, cz);
      root.add(turretPlinth);

      const turretMachCollar = new THREE.Mesh(new THREE.CylinderGeometry(1.32, 1.08, 0.58, 8), trimStoneMat);
      turretMachCollar.position.set(cx, EAVE_Y - 0.1, cz);
      root.add(turretMachCollar);

      for (let mi = 0; mi < 6; mi++) {
        const ang = (mi / 6) * Math.PI * 2;
        const mer = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.58, 0.34), tarnishedBronzeMat);
        mer.position.set(cx + Math.cos(ang) * 1.12, EAVE_Y + 0.45, cz + Math.sin(ang) * 1.12);
        mer.rotation.y = -ang;
        root.add(mer);
      }

      const turretSpire = new THREE.Mesh(new THREE.ConeGeometry(1.24, 3.8, 8), ruinStoneMat);
      turretSpire.position.set(cx, EAVE_Y + 2.1, cz);
      root.add(turretSpire);
    }
  }

  // Colossal Pitched Roof Decking (with 2 shattered roof breaches at z = ±12.8), Ridge Beam & Rafters
  const roofSlopeLen = Math.hypot(HALL_HALF_W + 1.2, RIDGE_Y - EAVE_Y + 0.5);
  const roofSlopeAngle = Math.atan2(RIDGE_Y - EAVE_Y + 0.5, HALL_HALF_W + 1.2);
  const roofSegments: Array<{ z0: number; z1: number }> = [
    { z0: -HALL_HALF_L - 0.8, z1: -14.2 },
    { z0: -11.4, z1: 11.4 },
    { z0: 14.2, z1: HALL_HALF_L + 0.8 },
  ];
  for (const side of [-1, 1]) {
    for (const seg of roofSegments) {
      const segLen = seg.z1 - seg.z0;
      const segMidZ = (seg.z0 + seg.z1) * 0.5;
      const roofDeck = new THREE.Mesh(
        new THREE.BoxGeometry(roofSlopeLen, 0.42, segLen),
        darkTimberMat
      );
      roofDeck.position.set(side * (HALL_HALF_W * 0.5 + 0.2), (EAVE_Y + RIDGE_Y) * 0.5 + 0.65, segMidZ);
      roofDeck.rotation.z = -side * roofSlopeAngle;
      root.add(roofDeck);
    }

    for (const frac of [0.33, 0.68]) {
      const px = side * (HALL_HALF_W * frac);
      const py = RIDGE_Y - (RIDGE_Y - EAVE_Y) * frac + 0.35;
      const purlin = new THREE.Mesh(
        new THREE.BoxGeometry(0.46, 0.54, HALL_HALF_L * 2 + 0.4),
        timberMat
      );
      purlin.position.set(px, py, 0);
      purlin.rotation.z = -side * roofSlopeAngle;
      root.add(purlin);
    }
  }

  const ridgeBeam = new THREE.Mesh(
    new THREE.BoxGeometry(0.72, 0.84, HALL_HALF_L * 2 + 0.4),
    timberMat
  );
  ridgeBeam.position.set(0, RIDGE_Y + 0.30, 0);
  root.add(ridgeBeam);

  const commonRafterCount = 46;
  const cRafterGeo = new THREE.BoxGeometry(roofSlopeLen - 0.8, 0.26, 0.24);
  const cRaftersL = new THREE.InstancedMesh(cRafterGeo, timberMat, commonRafterCount);
  const cRaftersR = new THREE.InstancedMesh(cRafterGeo, timberMat, commonRafterCount);
  const rDummy = new THREE.Object3D();
  for (let i = 0; i < commonRafterCount; i++) {
    const z = -HALL_HALF_L + 0.9 + (i / (commonRafterCount - 1)) * (HALL_HALF_L * 2 - 1.8);
    const inBreach = Math.abs(z + 12.8) < 1.35 || Math.abs(z - 12.8) < 1.35;
    if (inBreach) {
      // Snapped eave rafter stubs framing the open sky breaches
      rDummy.scale.set(0.36, 1, 1);
      rDummy.position.set(-(HALL_HALF_W - 2.6), EAVE_Y + 1.85, z);
      rDummy.rotation.set(0, 0, roofSlopeAngle);
      rDummy.updateMatrix();
      cRaftersL.setMatrixAt(i, rDummy.matrix);

      rDummy.position.set(HALL_HALF_W - 2.6, EAVE_Y + 1.85, z);
      rDummy.rotation.set(0, 0, -roofSlopeAngle);
      rDummy.updateMatrix();
      cRaftersR.setMatrixAt(i, rDummy.matrix);
    } else {
      rDummy.scale.set(1, 1, 1);
      rDummy.position.set(-(HALL_HALF_W * 0.5 + 0.2), (EAVE_Y + RIDGE_Y) * 0.5 + 0.44, z);
      rDummy.rotation.set(0, 0, roofSlopeAngle);
      rDummy.updateMatrix();
      cRaftersL.setMatrixAt(i, rDummy.matrix);

      rDummy.position.set(HALL_HALF_W * 0.5 + 0.2, (EAVE_Y + RIDGE_Y) * 0.5 + 0.44, z);
      rDummy.rotation.set(0, 0, -roofSlopeAngle);
      rDummy.updateMatrix();
      cRaftersR.setMatrixAt(i, rDummy.matrix);
    }
  }
  cRaftersL.instanceMatrix.needsUpdate = true;
  cRaftersR.instanceMatrix.needsUpdate = true;
  cRaftersL.computeBoundingSphere();
  cRaftersR.computeBoundingSphere();
  root.add(cRaftersL, cRaftersR);

  // =========================================================================
  // 8. Twin Monumental Suspended Iron & Tarnished-Bronze Ring Chandeliers
  //    (South chandelier suspended askew by a snapped forged chain!)
  // =========================================================================
  function buildRingChandelier(zPos: number, yPos: number, radius: number, tilted = false) {
    const group = new THREE.Group();
    group.position.set(0, yPos, zPos);
    if (tilted) {
      group.rotation.z = 0.14;
      group.rotation.x = -0.06;
    }

    const outerRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius, radius, 0.40, 36, 1, true),
      blackenedIronMat
    );
    group.add(outerRing);

    const innerRing = new THREE.Mesh(
      new THREE.CylinderGeometry(radius * 0.94, radius * 0.94, 0.40, 36, 1, true),
      blackenedIronMat
    );
    group.add(innerRing);

    const topRim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.065, 8, 40), tarnishedBronzeMat);
    topRim.rotation.x = Math.PI / 2;
    topRim.position.y = 0.20;
    group.add(topRim);

    const botRim = new THREE.Mesh(new THREE.TorusGeometry(radius, 0.060, 8, 40), blackenedIronMat);
    botRim.rotation.x = Math.PI / 2;
    botRim.position.y = -0.20;
    group.add(botRim);

    const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.26, 0.34, 0.64, 12), tarnishedBronzeMat);
    group.add(hub);

    const chainH = RIDGE_Y - yPos;
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.065, 0.065, chainH, 8), blackenedIronMat);
    chain.position.y = chainH * 0.5;
    group.add(chain);

    for (let i = 0; i < 6; i++) {
      const ang = (i / 6) * Math.PI * 2;
      const spoke = new THREE.Mesh(new THREE.BoxGeometry(radius * 1.96, 0.075, 0.075), blackenedIronMat);
      spoke.rotation.y = ang;
      group.add(spoke);

      if (tilted && i === 2) {
        // Snapped loose suspension rod hanging down
        const snappedRod = new THREE.Mesh(new THREE.CylinderGeometry(0.032, 0.032, 1.35, 6), blackenedIronMat);
        snappedRod.position.set(Math.cos(ang) * radius, -0.45, Math.sin(ang) * radius);
        snappedRod.rotation.z = 0.28;
        group.add(snappedRod);
      } else {
        const rodCurve = new THREE.LineCurve3(
          new THREE.Vector3(Math.cos(ang) * radius, 0.20, Math.sin(ang) * radius),
          new THREE.Vector3(0, 2.5, 0)
        );
        const rod = new THREE.Mesh(new THREE.TubeGeometry(rodCurve, 4, 0.036, 6, false), blackenedIronMat);
        group.add(rod);
      }
    }

    const candleCount = 24;
    for (let i = 0; i < candleCount; i++) {
      const ang = (i / candleCount) * Math.PI * 2;
      const cx = Math.cos(ang) * radius;
      const cz = Math.sin(ang) * radius;

      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.10, 0.06, 0.07, 8), tarnishedBronzeMat);
      cup.position.set(cx, 0.25, cz);
      group.add(cup);

      const isExtinguished = tilted && i % 3 === 0;
      const wax = new THREE.Mesh(
        new THREE.CylinderGeometry(0.045, 0.05, isExtinguished ? 0.28 : 0.50, 8),
        candleWaxMat
      );
      wax.position.set(cx, isExtinguished ? 0.41 : 0.52, cz);
      group.add(wax);

      if (!isExtinguished) {
        const flame = new THREE.Mesh(new THREE.ConeGeometry(0.048, 0.16, 6), candleFlameMat);
        flame.position.set(cx, 0.85, cz);
        group.add(flame);
      }
    }

    const cLight = new THREE.PointLight(0xffe9be, 10.5, 44, 1.15);
    cLight.position.set(0, -0.65, 0);
    group.add(cLight);
    chandelierLights.push(cLight);

    root.add(group);
  }

  buildRingChandelier(-9.2, 12.2, 2.75, false);
  buildRingChandelier(9.2, 12.4, 2.55, true);

  // 8B. Suspended Sovereign Citadel Astrolabe Orrery high under the 23.6m vault ridge (z = 0)
  const orreryGroup = new THREE.Group();
  orreryGroup.position.set(0, 18.1, 0);

  const orreryChain = new THREE.Mesh(
    new THREE.CylinderGeometry(0.075, 0.075, RIDGE_Y - 18.1, 8),
    blackenedIronMat
  );
  orreryChain.position.y = (RIDGE_Y - 18.1) * 0.5;
  orreryGroup.add(orreryChain);

  const orreryOuterRing = new THREE.Mesh(new THREE.TorusGeometry(2.55, 0.11, 10, 48), brushedSilverMat);
  orreryOuterRing.rotation.x = Math.PI * 0.35;
  orreryGroup.add(orreryOuterRing);

  const orreryMidRing = new THREE.Mesh(new THREE.TorusGeometry(1.92, 0.095, 10, 42), gildedGoldMat);
  orreryMidRing.rotation.y = Math.PI * 0.25;
  orreryMidRing.rotation.x = -Math.PI * 0.3;
  orreryGroup.add(orreryMidRing);

  const orreryInnerRing = new THREE.Mesh(new THREE.TorusGeometry(1.28, 0.08, 10, 36), brushedSilverMat);
  orreryInnerRing.rotation.z = Math.PI * 0.25;
  orreryGroup.add(orreryInnerRing);

  const orreryCore = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.46, 0),
    new THREE.MeshBasicMaterial({ color: 0xffe494 })
  );
  orreryGroup.add(orreryCore);
  root.add(orreryGroup);

  // =========================================================================
  // 9. El Dorado Royal War Zone Surroundings (Outer Battlefield Perimeter)
  //    Strictly outside the Obsidian Altar [-2.0..+2.0] so zero board squares
  //    or gameplay raycasts are obstructed!
  // =========================================================================
  function buildArmchair(x: number, z: number, rotY: number) {
    const chair = new THREE.Group();
    chair.position.set(x, 0, z);
    chair.rotation.y = rotY;
    const base = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.36, 0.82), darkTimberMat);
    base.position.y = 0.26;
    chair.add(base);
    const back = new THREE.Mesh(new THREE.BoxGeometry(0.84, 0.88, 0.18), gildedGoldMat);
    back.position.set(0, 0.82, -0.32);
    chair.add(back);
    for (const s of [-1, 1]) {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.34, 0.78), gildedGoldMat);
      arm.position.set(s * 0.38, 0.56, 0.02);
      chair.add(arm);
      const wing = new THREE.Mesh(new THREE.BoxGeometry(0.10, 0.52, 0.28), brushedSilverMat);
      wing.position.set(s * 0.38, 0.98, -0.22);
      chair.add(wing);
    }
    const cushion = new THREE.Mesh(new THREE.BoxGeometry(0.64, 0.14, 0.68), brushedSilverMat);
    cushion.position.set(0, 0.48, 0.05);
    chair.add(cushion);
    root.add(chair);
  }

  buildArmchair(-5.2, -14.8, 0.55);
  buildArmchair(5.2, -14.8, -0.55);

  // Abandoned Ruined Royal Throne on a cracked limestone dais at the North Hearth overlook
  const ruinedThroneGroup = new THREE.Group();
  ruinedThroneGroup.position.set(0, 0, -20.8);

  const daisLower = new THREE.Mesh(new THREE.BoxGeometry(3.2, 0.22, 1.45), ruinStoneMat);
  daisLower.position.set(0, 0.11, 0);
  daisLower.receiveShadow = true;
  ruinedThroneGroup.add(daisLower);

  const daisUpper = new THREE.Mesh(new THREE.BoxGeometry(2.35, 0.20, 1.08), trimStoneMat);
  daisUpper.position.set(0, 0.32, -0.05);
  daisUpper.rotation.y = 0.025;
  daisUpper.receiveShadow = true;
  ruinedThroneGroup.add(daisUpper);

  const throneSeat = new THREE.Mesh(new THREE.BoxGeometry(1.18, 0.44, 0.86), pillarStoneMat);
  throneSeat.position.set(0, 0.64, -0.06);
  throneSeat.castShadow = true;
  ruinedThroneGroup.add(throneSeat);

  const throneBack = new THREE.Mesh(new THREE.BoxGeometry(1.22, 2.05, 0.24), ruinStoneMat);
  throneBack.position.set(-0.02, 1.56, -0.38);
  throneBack.rotation.z = -0.04;
  throneBack.castShadow = true;
  ruinedThroneGroup.add(throneBack);

  const throneCrest = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.56, 0.48, 6), tarnishedBronzeMat);
  throneCrest.position.set(-0.06, 2.74, -0.38);
  throneCrest.rotation.z = -0.11;
  ruinedThroneGroup.add(throneCrest);

  // Intact left armrest & broken/fallen right armrest stone fragment
  const leftArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.52, 0.84), trimStoneMat);
  leftArm.position.set(-0.52, 0.94, -0.04);
  ruinedThroneGroup.add(leftArm);

  const brokenRightArm = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.30, 0.62), ruinStoneMat);
  brokenRightArm.position.set(0.52, 0.82, -0.16);
  brokenRightArm.rotation.x = 0.12;
  ruinedThroneGroup.add(brokenRightArm);

  const fallenThroneShard = new THREE.Mesh(new THREE.BoxGeometry(0.32, 0.18, 0.46), ruinStoneMat);
  fallenThroneShard.position.set(1.12, 0.09, 0.42);
  fallenThroneShard.rotation.set(0.08, 0.52, -0.14);
  ruinedThroneGroup.add(fallenThroneShard);

  root.add(ruinedThroneGroup);

  // 9A. Tactical El Dorado Gold & Silver War-Zone Arena Floor Perimeter Rings
  const warRingOuter = new THREE.Mesh(
    new THREE.RingGeometry(3.15, 3.42, 8),
    gildedGoldMat
  );
  warRingOuter.rotation.x = -Math.PI * 0.5;
  warRingOuter.rotation.z = Math.PI / 8;
  warRingOuter.position.set(0, 0.011, 0);
  root.add(warRingOuter);

  const warRingSilver = new THREE.Mesh(
    new THREE.RingGeometry(2.92, 3.08, 8),
    brushedSilverMat
  );
  warRingSilver.rotation.x = -Math.PI * 0.5;
  warRingSilver.rotation.z = Math.PI / 8;
  warRingSilver.position.set(0, 0.0105, 0);
  root.add(warRingSilver);

  // Outer perimeter battle trench inlay framing the expanded Doom citadel war zone
  for (const sx of [-1, 1]) {
    const flankLine = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.014, 34.0), gildedGoldMat);
    flankLine.position.set(sx * 7.2, 0.008, 0);
    root.add(flankLine);

    const flankSilver = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.015, 34.0), brushedSilverMat);
    flankSilver.position.set(sx * 6.95, 0.008, 0);
    root.add(flankSilver);
  }

  // 9B. Monumental Gold & Silver War Braziers framing the battlefield & outer flanks
  const warBrazierLights: THREE.PointLight[] = [];
  function buildWarBrazier(x: number, z: number, withLight: boolean, scale = 1.0) {
    const g = new THREE.Group();
    g.position.set(x, 0, z);
    g.scale.setScalar(scale);

    const plinth = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.42, 0.18, 8), brushedSilverMat);
    plinth.position.y = 0.09;
    g.add(plinth);

    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.18, 0.72, 8), gildedGoldMat);
    stem.position.y = 0.52;
    g.add(stem);

    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.38, 0.16, 0.28, 12), gildedGoldMat);
    bowl.position.y = 0.96;
    g.add(bowl);

    const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.38, 0.036, 8, 16), brushedSilverMat);
    bowlRim.rotation.x = Math.PI * 0.5;
    bowlRim.position.y = 1.10;
    g.add(bowlRim);

    const emberBed = new THREE.Mesh(
      new THREE.CylinderGeometry(0.31, 0.22, 0.08, 10),
      new THREE.MeshBasicMaterial({ color: 0xffb340 })
    );
    emberBed.position.y = 1.05;
    g.add(emberBed);

    const fireShader = createHearthFlameShader();
    hearthFlameUniforms.push(fireShader.uniforms);
    for (const rotY of [0, Math.PI * 0.5]) {
      const fPlane = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.84, 8, 8), fireShader.mat);
      fPlane.position.y = 1.44;
      fPlane.rotation.y = rotY;
      g.add(fPlane);
    }

    if (withLight) {
      const bLight = new THREE.PointLight(0xffcb6b, 6.2, 22, 1.2);
      bLight.position.set(0, 1.52, 0);
      bLight.userData.baseIntensity = 6.2;
      g.add(bLight);
      warBrazierLights.push(bLight);
    }

    root.add(g);
  }

  // 4 Corner Arena War Braziers around the Obsidian Altar + 6 Outer Citadel War Braziers
  buildWarBrazier(-3.65, -3.65, true, 1.05);
  buildWarBrazier(3.65, -3.65, false, 1.05);
  buildWarBrazier(-3.65, 3.65, false, 1.05);
  buildWarBrazier(3.65, 3.65, true, 1.05);

  buildWarBrazier(-8.2, -13.5, true, 1.45);
  buildWarBrazier(8.2, -13.5, false, 1.45);
  buildWarBrazier(-8.2, 0.0, false, 1.45);
  buildWarBrazier(8.2, 0.0, true, 1.45);
  buildWarBrazier(-8.2, 13.5, false, 1.45);
  buildWarBrazier(8.2, 13.5, true, 1.45);

  // 9C. Weathered Tarnished-Bronze & Forged-Iron Armory Weapon Racks
  function buildWarArmoryRack(x: number, z: number, rotY: number) {
    const rack = new THREE.Group();
    rack.position.set(x, 0, z);
    rack.rotation.y = rotY;

    const base = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.10, 1.38), tarnishedBronzeMat);
    base.position.y = 0.05;
    rack.add(base);

    const rail = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.08, 1.32), blackenedIronMat);
    rail.position.y = 1.12;
    rack.add(rail);

    for (const sz of [-0.58, 0.58]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.045, 1.24, 8), tarnishedBronzeMat);
      post.position.set(0, 0.62, sz);
      rack.add(post);
    }

    for (const wz of [-0.36, 0, 0.36]) {
      const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 1.95, 8), darkTimberMat);
      shaft.position.set(0.03, 1.02, wz);
      rack.add(shaft);

      const blade = new THREE.Mesh(new THREE.ConeGeometry(0.06, 0.38, 4), blackenedIronMat);
      blade.scale.set(0.45, 1, 1);
      blade.position.set(0.03, 2.08, wz);
      rack.add(blade);
    }

    const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.40, 0.40, 0.05, 16), tarnishedBronzeMat);
    shield.rotation.z = Math.PI * 0.5 - 0.16;
    shield.position.set(0.24, 0.54, 0);
    rack.add(shield);

    const shieldRim = new THREE.Mesh(new THREE.TorusGeometry(0.40, 0.03, 8, 24), blackenedIronMat);
    shieldRim.rotation.y = Math.PI * 0.5;
    shieldRim.rotation.x = -0.16;
    shieldRim.position.set(0.26, 0.54, 0);
    rack.add(shieldRim);

    const shieldBoss = new THREE.Mesh(new THREE.SphereGeometry(0.11, 12, 10), tarnishedBronzeMat);
    shieldBoss.scale.set(0.5, 1, 1);
    shieldBoss.position.set(0.27, 0.54, 0);
    rack.add(shieldBoss);

    rack.scale.setScalar(1.22);
    root.add(rack);
  }

  // Place war racks along both West & East outer aisles framing the citadel war zone
  buildWarArmoryRack(-9.8, -10.5, 0.08);
  buildWarArmoryRack(-9.8, 0.0, 0.0);
  buildWarArmoryRack(-9.8, 10.5, -0.08);
  buildWarArmoryRack(9.8, -10.5, Math.PI - 0.08);
  buildWarArmoryRack(9.8, 0.0, Math.PI);
  buildWarArmoryRack(9.8, 10.5, Math.PI + 0.08);

  // 9D. Fallen Kingdom Architectural Ruin Elements (Rubble, Moss, Vines & Hanging Chains)
  // Positioned safely along outer perimeter aisles and upper eaves — zero board/camera obstruction!
  const fallenHallRubble: Array<[number, number, number]> = [
    [-11.2, -16.6, 1.15],
    [11.2, -16.6, 1.10],
    [-11.2, -5.8, 0.95],
    [11.2, -5.8, 1.0],
    [-11.2, 5.8, 1.0],
    [11.2, 5.8, 0.95],
    [-11.2, 16.6, 1.15],
    [11.2, 16.6, 1.10],
  ];
  fallenHallRubble.forEach(([rx, rz, sc], idx) => {
    const cluster = new THREE.Group();
    cluster.position.set(rx, 0, rz);
    for (let b = 0; b < 5; b++) {
      const bw = (0.36 + ((idx + b) % 3) * 0.24) * sc;
      const bh = (0.22 + ((idx * 2 + b) % 3) * 0.16) * sc;
      const bd = (0.34 + ((idx + b * 2) % 3) * 0.20) * sc;
      const slab = new THREE.Mesh(
        new THREE.BoxGeometry(bw, bh, bd),
        b % 2 === 0 ? ruinStoneMat : trimStoneMat
      );
      slab.position.set(
        Math.cos(b * 1.4 + idx) * 0.56 * sc,
        bh * 0.44 + (b === 4 ? 0.20 * sc : 0),
        Math.sin(b * 1.7 + idx) * 0.52 * sc
      );
      slab.rotation.set(((b % 3) - 1) * 0.24, b * 0.8 + idx, (b % 2 === 0 ? 1 : -1) * 0.18);
      slab.castShadow = true;
      slab.receiveShadow = true;
      cluster.add(slab);
    }
    const mossPatch = new THREE.Mesh(new THREE.CylinderGeometry(0.74 * sc, 0.92 * sc, 0.04, 10), mossMat);
    mossPatch.position.set(0.16 * sc, 0.02, 0.14 * sc);
    cluster.add(mossPatch);
    root.add(cluster);
  });

  // Snapped dangling forged-iron ceiling chains swaying beneath the fractured truss bays (z = ±12.8)
  const hangingHallChains: THREE.Mesh[] = [];
  for (const [chX, chZ, chLen] of [
    [-8.4, -12.8, 3.8],
    [8.4, -12.8, 4.3],
    [-8.2, 12.8, 3.5],
    [8.2, 12.8, 4.1],
  ]) {
    const chain = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, chLen, 6), blackenedIronMat);
    chain.position.set(chX, EAVE_Y - chLen * 0.5 - 0.15, chZ);
    root.add(chain);
    hangingHallChains.push(chain);
  }

  // Creeping gnarled vines climbing damp West gothic window jambs, North hearth flanks & South bastion turrets
  const hallVinePaths: THREE.Vector3[][] = [
    [
      new THREE.Vector3(-HALL_HALF_W + 0.35, 0.05, -18.4),
      new THREE.Vector3(-HALL_HALF_W + 0.24, 3.2, -17.6),
      new THREE.Vector3(-HALL_HALF_W + 0.18, 6.8, -16.8),
      new THREE.Vector3(-HALL_HALF_W + 0.22, 10.6, -15.8),
    ],
    [
      new THREE.Vector3(-HALL_HALF_W + 0.35, 0.05, 11.4),
      new THREE.Vector3(-HALL_HALF_W + 0.24, 3.6, 12.2),
      new THREE.Vector3(-HALL_HALF_W + 0.20, 7.2, 13.0),
      new THREE.Vector3(-HALL_HALF_W + 0.22, 10.8, 13.8),
    ],
    [
      new THREE.Vector3(HALL_HALF_W - 0.38, 0.05, -14.2),
      new THREE.Vector3(HALL_HALF_W - 0.26, 3.4, -13.6),
      new THREE.Vector3(HALL_HALF_W - 0.24, 6.8, -12.9),
    ],
    [
      new THREE.Vector3(-7.6, 0.05, -HALL_HALF_L + 1.35),
      new THREE.Vector3(-7.3, 4.2, -HALL_HALF_L + 1.28),
      new THREE.Vector3(-7.1, 8.6, -HALL_HALF_L + 1.25),
    ],
    [
      new THREE.Vector3(4.55, 0.05, HALL_HALF_L - 2.18),
      new THREE.Vector3(4.25, 4.4, HALL_HALF_L - 2.14),
      new THREE.Vector3(4.65, 8.8, HALL_HALF_L - 2.16),
    ],
  ];
  for (const pts of hallVinePaths) {
    const vCurve = new THREE.CatmullRomCurve3(pts);
    const vineMesh = new THREE.Mesh(new THREE.TubeGeometry(vCurve, 16, 0.072, 6, false), deadVineMat);
    root.add(vineMesh);
  }

  // 9E. Heraldic Battlefield TØG Banner Flags on ALL 4 SIDES (Matched Symmetrically for Player & Opponent!)
  const battlefieldFlagSpecs: Array<{ x: number; z: number; rotY: number; phase: number }> = [
    // North (-Z / Opponent Hearth side)
    { x: -3.55, z: -5.4, rotY: 0.30, phase: 0.7 },
    { x: 3.55, z: -5.4, rotY: -0.30, phase: 2.4 },
    { x: -4.2, z: -13.5, rotY: 0.18, phase: 1.2 },
    { x: 4.2, z: -13.5, rotY: -0.18, phase: 2.9 },
    // South (+Z / Opponent / Gate side — identical symmetrical pairing!)
    { x: -3.55, z: 5.4, rotY: Math.PI - 0.30, phase: 1.5 },
    { x: 3.55, z: 5.4, rotY: Math.PI + 0.30, phase: 3.1 },
    { x: -4.2, z: 13.5, rotY: Math.PI - 0.18, phase: 0.9 },
    { x: 4.2, z: 13.5, rotY: Math.PI + 0.18, phase: 2.3 },
    // West (-X side) & East (+X side)
    { x: -5.4, z: -2.4, rotY: Math.PI * 0.5 - 0.22, phase: 1.1 },
    { x: -5.4, z: 2.4, rotY: Math.PI * 0.5 + 0.22, phase: 2.8 },
    { x: 5.4, z: -2.4, rotY: -Math.PI * 0.5 + 0.22, phase: 0.4 },
    { x: 5.4, z: 2.4, rotY: -Math.PI * 0.5 - 0.22, phase: 1.9 },
  ];
  for (const spec of battlefieldFlagSpecs) {
    const standardBanner = createTogRoyalBanner({
      variant: 'battlefield',
      width: 1.02,
      height: 1.85,
      windAmplitude: 0.068,
      phase: spec.phase,
      withStandPole: true,
      doubleSidedEmblem: true,
      maxAniso,
    });
    standardBanner.root.position.set(spec.x, 2.88, spec.z);
    standardBanner.root.rotation.y = spec.rotY;
    root.add(standardBanner.root);
    togBanners.push(standardBanner);
  }

  // 9F. Drifting Ember Orbs, Sparkles & Fallen Kingdom Ash Motes
  const orbCount = 180;
  const orbPositions = new Float32Array(orbCount * 3);
  const orbBase = new Float32Array(orbCount * 3);
  const orbSpeeds = new Float32Array(orbCount);

  const sparkleCount = 140;
  const sparklePositions = new Float32Array(sparkleCount * 3);
  const sparkleBase = new Float32Array(sparkleCount * 3);
  const sparkleSpeeds = new Float32Array(sparkleCount);

  let eSeed = 9001;
  const eRand = () => {
    eSeed = (eSeed * 16807) % 2147483647;
    return (eSeed - 1) / 2147483646;
  };
  for (let i = 0; i < orbCount; i++) {
    const ang = eRand() * Math.PI * 2;
    const rad = 3.2 + eRand() * 9.5;
    const ex = Math.cos(ang) * rad;
    const ez = Math.sin(ang) * (rad * 1.75);
    const ey = 0.4 + eRand() * 14.5;
    orbPositions[i * 3] = ex;
    orbPositions[i * 3 + 1] = ey;
    orbPositions[i * 3 + 2] = ez;
    orbBase[i * 3] = ex;
    orbBase[i * 3 + 1] = ey;
    orbBase[i * 3 + 2] = ez;
    orbSpeeds[i] = 0.25 + eRand() * 0.48;
  }
  for (let i = 0; i < sparkleCount; i++) {
    const ang = eRand() * Math.PI * 2;
    const rad = 3.4 + eRand() * 9.8;
    const ex = Math.cos(ang) * rad;
    const ez = Math.sin(ang) * (rad * 1.75);
    const ey = 0.6 + eRand() * 16.0;
    sparklePositions[i * 3] = ex;
    sparklePositions[i * 3 + 1] = ey;
    sparklePositions[i * 3 + 2] = ez;
    sparkleBase[i * 3] = ex;
    sparkleBase[i * 3 + 1] = ey;
    sparkleBase[i * 3 + 2] = ez;
    sparkleSpeeds[i] = 0.34 + eRand() * 0.56;
  }

  const orbGeo = new THREE.BufferGeometry();
  orbGeo.setAttribute('position', new THREE.BufferAttribute(orbPositions, 3));
  const orbCircleTex = createCircularGlowSpriteTexture('#fff4da', '#d88c48', 'rgba(180,96,36,0)', 128);
  const emberPointsMat = new THREE.PointsMaterial({
    color: 0xe6a86a,
    map: orbCircleTex,
    size: 0.16,
    transparent: true,
    alphaTest: 0.008,
    opacity: 0.78,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const warOrbField = new THREE.Points(orbGeo, emberPointsMat);
  warOrbField.frustumCulled = false;
  root.add(warOrbField);

  const sparkleGeo = new THREE.BufferGeometry();
  sparkleGeo.setAttribute('position', new THREE.BufferAttribute(sparklePositions, 3));
  const starSparkleTex = createSparkleStarSpriteTexture('#ffffff', '#d8c4a0', 'rgba(180,150,110,0)', 128);
  const sparklePointsMat = new THREE.PointsMaterial({
    color: 0xd8cec0,
    map: starSparkleTex,
    size: 0.22,
    transparent: true,
    alphaTest: 0.008,
    opacity: 0.76,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const warSparkleField = new THREE.Points(sparkleGeo, sparklePointsMat);
  warSparkleField.frustumCulled = false;
  root.add(warSparkleField);

  const ashMoteCount = 150;
  const ashMotePos = new Float32Array(ashMoteCount * 3);
  for (let i = 0; i < ashMoteCount; i++) {
    const ang = eRand() * Math.PI * 2;
    const rad = 3.8 + eRand() * 9.8;
    ashMotePos[i * 3] = Math.cos(ang) * rad;
    ashMotePos[i * 3 + 1] = 0.8 + eRand() * 14.0;
    ashMotePos[i * 3 + 2] = Math.sin(ang) * (rad * 1.75);
  }
  const ashMoteGeo = new THREE.BufferGeometry();
  ashMoteGeo.setAttribute('position', new THREE.BufferAttribute(ashMotePos, 3));
  const ashMoteMat = new THREE.PointsMaterial({
    color: 0xa69e98,
    size: 0.08,
    transparent: true,
    opacity: 0.42,
    depthWrite: false,
    sizeAttenuation: true,
  });
  const fallenAshField = new THREE.Points(ashMoteGeo, ashMoteMat);
  fallenAshField.frustumCulled = false;
  root.add(fallenAshField);

  // Subtle animation loop for hearth fire, war braziers, chandelier flicker, hanging chains, embers, ash & TØG banners
  const update = (elapsed: number) => {
    for (const u of hearthFlameUniforms) {
      u.uTime.value = elapsed;
    }
    const baseH = hearthLight.userData.baseIntensity ?? 14.5;
    hearthLight.intensity =
      baseH + Math.sin(elapsed * 6.4) * 0.95 + Math.cos(elapsed * 10.3) * 0.45;

    for (let i = 0; i < warBrazierLights.length; i++) {
      const bl = warBrazierLights[i];
      const baseB = bl.userData.baseIntensity ?? 6.2;
      bl.intensity = baseB + Math.sin(elapsed * 7.2 + i * 1.9) * 0.65;
    }

    for (let i = 0; i < chandelierLights.length; i++) {
      const cl = chandelierLights[i];
      const baseC = cl.userData.baseIntensity ?? 10.5;
      cl.intensity = baseC + Math.sin(elapsed * 4.8 + i * 2.1) * 0.32;
    }

    for (let i = 0; i < hangingHallChains.length; i++) {
      const ch = hangingHallChains[i];
      ch.rotation.z = Math.sin(elapsed * 0.8 + i * 1.4) * 0.045;
      ch.rotation.x = Math.cos(elapsed * 0.65 + i * 1.1) * 0.032;
    }

    const orbPosAttr = orbGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < orbCount; i++) {
      const yOff = (orbBase[i * 3 + 1] + elapsed * orbSpeeds[i]) % 15.0;
      orbPosAttr.setXYZ(
        i,
        orbBase[i * 3] + Math.sin(elapsed * 0.8 + i) * 0.22,
        0.4 + yOff,
        orbBase[i * 3 + 2] + Math.cos(elapsed * 0.7 + i * 1.3) * 0.22
      );
    }
    orbPosAttr.needsUpdate = true;

    const sparklePosAttr = sparkleGeo.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < sparkleCount; i++) {
      const yOff = (sparkleBase[i * 3 + 1] + elapsed * sparkleSpeeds[i]) % 16.5;
      sparklePosAttr.setXYZ(
        i,
        sparkleBase[i * 3] + Math.cos(elapsed * 0.9 + i * 1.7) * 0.25,
        0.6 + yOff,
        sparkleBase[i * 3 + 2] + Math.sin(elapsed * 0.85 + i * 1.1) * 0.25
      );
    }
    sparklePosAttr.needsUpdate = true;

    fallenAshField.position.y = Math.sin(elapsed * 0.28) * 0.35;
    fallenAshField.rotation.y = elapsed * 0.01;

    for (let i = 0; i < togBanners.length; i++) {
      togBanners[i].update(elapsed);
    }

    for (let i = 0; i < wallSconces.length; i++) {
      wallSconces[i].update(elapsed, i * 0.85);
    }

    orreryOuterRing.rotation.y = elapsed * 0.18;
    orreryMidRing.rotation.y = -elapsed * 0.26;
    orreryInnerRing.rotation.x = elapsed * 0.32;
    orreryCore.rotation.y = elapsed * 0.45;
  };

  return {
    root,
    stoneMats,
    floorMats,
    timberMats,
    metalGoldMats,
    metalSilverMats,
    windowGlassMats,
    candleFlameMats,
    hearthLight,
    chandelierLights,
    windowLights,
    hearthFlameUniforms,
    togHeroBanner: northHeroBanner,
    togBanners,
    togSweepLight,
    update
  };
}
