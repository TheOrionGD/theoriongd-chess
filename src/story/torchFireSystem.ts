import * as THREE from 'three';
import {
  createCircularGlowSpriteTexture,
  createSparkleStarSpriteTexture,
} from '../utils/particleSprites';

export interface FlameSource {
  position: THREE.Vector3;
  scale: number;
  seed: number;
  isBrazier: boolean;
  flameMat: THREE.ShaderMaterial;
  haloMat: THREE.ShaderMaterial;
  light?: THREE.PointLight;
  baseLightIntensity: number;
  baseLightDistance: number;
}

const FLAME_VERTEX_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vFlicker;

  void main() {
    vUv = uv;
    vec3 pos = position;
    float h = clamp(uv.y, 0.0, 1.0);
    float t = uTime * (6.2 + uIntensity * 1.4) + uSeed * 17.3;

    // Flame sway increases toward the tip
    float swayX = sin(t * 1.35 + h * 5.2) * 0.095 * h * h;
    float swayZ = cos(t * 1.15 + h * 4.4 + uSeed) * 0.085 * h * h;
    float gust = sin(t * 2.9 + h * 8.0) * 0.035 * h;

    // Taper to a lively flickering tongue scaled smoothly by effective fire intensity
    float clampedInt = clamp(uIntensity, 0.25, 2.8);
    float stretch = 0.68 + 0.22 * sin(t * 1.85 + uSeed) + clampedInt * 0.34;
    pos.y *= stretch;
    pos.x += (swayX + gust) * (0.65 + 0.35 * clampedInt);
    pos.z += swayZ * (0.65 + 0.35 * clampedInt);

    vFlicker = 0.85 + 0.15 * sin(t * 3.1 + h * 6.0);
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
  }
`;

const FLAME_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;
  varying vec2 vUv;
  varying float vFlicker;

  float hash(vec2 p) {
    return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453123);
  }

  float noise(vec2 p) {
    vec2 i = floor(p);
    vec2 f = fract(p);
    f = f * f * (3.0 - 2.0 * f);
    float a = hash(i);
    float b = hash(i + vec2(1.0, 0.0));
    float c = hash(i + vec2(0.0, 1.0));
    float d = hash(i + vec2(1.0, 1.0));
    return mix(mix(a, b, f.x), mix(c, d, f.x), f.y);
  }

  void main() {
    float x = abs(vUv.x - 0.5) * 2.0;
    float y = vUv.y;

    float t = uTime * 3.8 + uSeed * 9.1;
    float n1 = noise(vec2(vUv.x * 5.0, y * 4.5 - t));
    float n2 = noise(vec2(vUv.x * 11.0 + 3.1, y * 8.5 - t * 1.65));
    float n = n1 * 0.65 + n2 * 0.35;

    // Teardrop silhouette distorted by rising turbulence
    float widthAtY = mix(0.95, 0.04, pow(y, 0.72));
    float edge = widthAtY - (x + (n - 0.5) * 0.38 * (0.25 + y));
    float shape = smoothstep(0.0, 0.28, edge) * smoothstep(0.0, 0.14, y) * (1.0 - smoothstep(0.74, 1.0, y));

    // Hot white-gold core -> vivid amber-orange body -> deep crimson tips
    vec3 colCore = vec3(1.0, 0.96, 0.76);
    vec3 colMid  = vec3(1.0, 0.56, 0.11);
    vec3 colTip  = vec3(0.76, 0.16, 0.03);

    float coreMask = smoothstep(0.55, 0.08, x) * (1.0 - smoothstep(0.18, 0.66, y));
    vec3 color = mix(colTip, colMid, smoothstep(0.92, 0.22, y + (n - 0.5) * 0.2));
    color = mix(color, colCore, coreMask * 0.88);

    float boost = (0.58 + clamp(uIntensity, 0.2, 2.8) * 0.62) * vFlicker;
    float alpha = clamp(shape * (0.72 + 0.24 * clamp(uIntensity, 0.25, 2.2) + 0.14 * n), 0.0, 1.0);
    if (alpha < 0.02) discard;

    gl_FragColor = vec4(color * boost, alpha);
  }
`;

const HALO_VERTEX_SHADER = /* glsl */ `
  varying vec2 vUv;
  void main() {
    vUv = uv;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
  }
`;

const HALO_FRAGMENT_SHADER = /* glsl */ `
  uniform float uTime;
  uniform float uIntensity;
  uniform float uSeed;
  varying vec2 vUv;

  void main() {
    vec2 centered = (vUv - 0.5) * 2.0;
    float d = length(centered);
    float pulse = 0.88 + 0.12 * sin(uTime * 7.5 + uSeed * 13.0) + 0.06 * cos(uTime * 12.1 + uSeed * 5.0);
    float boost = clamp(uIntensity, 0.15, 3.6);
    float falloff = mix(2.75, 1.95, clamp((boost - 0.4) * 0.45, 0.0, 1.0));
    float radial = pow(clamp(1.0 - d, 0.0, 1.0), falloff);
    vec3 glowColor = mix(vec3(0.95, 0.36, 0.06), vec3(1.0, 0.84, 0.44), pow(clamp(1.0 - d, 0.0, 1.0), 1.7));
    float alpha = min(0.95, radial * 0.36 * pulse * boost);
    if (alpha < 0.005) discard;
    gl_FragColor = vec4(glowColor * (0.85 + 0.22 * boost), alpha);
  }
`;

function createFlameMesh(scale: number, seed: number): {
  group: THREE.Group;
  flameMat: THREE.ShaderMaterial;
  haloMat: THREE.ShaderMaterial;
} {
  const group = new THREE.Group();

  const flameMat = new THREE.ShaderMaterial({
    vertexShader: FLAME_VERTEX_SHADER,
    fragmentShader: FLAME_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uSeed: { value: seed },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  // 3 intersecting flame cards form a convincing 3D flame from every camera angle
  const cardGeo = new THREE.PlaneGeometry(0.32 * scale, 0.62 * scale, 4, 8);
  cardGeo.translate(0, 0.28 * scale, 0);

  for (let i = 0; i < 3; i++) {
    const plane = new THREE.Mesh(cardGeo, flameMat);
    plane.rotation.y = (i * Math.PI) / 3;
    plane.renderOrder = 4;
    group.add(plane);
  }

  const haloMat = new THREE.ShaderMaterial({
    vertexShader: HALO_VERTEX_SHADER,
    fragmentShader: HALO_FRAGMENT_SHADER,
    uniforms: {
      uTime: { value: 0 },
      uIntensity: { value: 1.0 },
      uSeed: { value: seed },
    },
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    side: THREE.DoubleSide,
  });

  const haloGeo = new THREE.PlaneGeometry(1.15 * scale, 1.15 * scale);
  const haloA = new THREE.Mesh(haloGeo, haloMat);
  haloA.position.y = 0.24 * scale;
  haloA.renderOrder = 3;
  group.add(haloA);

  const haloB = new THREE.Mesh(haloGeo, haloMat);
  haloB.position.y = 0.24 * scale;
  haloB.rotation.y = Math.PI * 0.5;
  haloB.renderOrder = 3;
  group.add(haloB);

  return { group, flameMat, haloMat };
}

export class TorchFireSystem {
  public readonly root = new THREE.Group();
  private readonly sources: FlameSource[] = [];
  private readonly ironMat: THREE.MeshStandardMaterial;
  private readonly goldTrimMat: THREE.MeshStandardMaterial;
  private readonly woodMat: THREE.MeshStandardMaterial;
  private readonly emberBedMat: THREE.MeshStandardMaterial;
  private readonly stonePlinthMat: THREE.MeshStandardMaterial;

  // Pooled ember & smoke particles
  private emberPoints: THREE.Points | null = null;
  private emberMat: THREE.PointsMaterial | null = null;
  private emberPositions!: Float32Array;
  private emberMeta!: Float32Array; // [sourceIdx, phase, speed, driftX, driftZ]
  private smokePoints: THREE.Points | null = null;
  private smokeMat: THREE.PointsMaterial | null = null;
  private smokePositions!: Float32Array;
  private smokeMeta!: Float32Array;

  private flareMultiplier = 1.0;
  private targetFlareMultiplier = 1.0;
  private userIntensity = 1.0;
  private elapsed = 0;

  constructor(private readonly accentHex = 0xc9a354) {
    this.root.name = 'TorchFireSystem';

    this.ironMat = new THREE.MeshStandardMaterial({
      color: 0x202226,
      roughness: 0.48,
      metalness: 0.86,
    });

    this.goldTrimMat = new THREE.MeshStandardMaterial({
      color: accentHex,
      roughness: 0.28,
      metalness: 0.92,
    });

    this.woodMat = new THREE.MeshStandardMaterial({
      color: 0x3a2518,
      roughness: 0.84,
      metalness: 0.08,
    });

    this.emberBedMat = new THREE.MeshStandardMaterial({
      color: 0x3b1206,
      emissive: new THREE.Color(0xff5a12),
      emissiveIntensity: 2.2,
      roughness: 0.9,
      metalness: 0.05,
    });

    this.stonePlinthMat = new THREE.MeshStandardMaterial({
      color: 0x2a292b,
      roughness: 0.78,
      metalness: 0.14,
    });
  }

  /**
   * Builds a medieval forged-iron wall torch sconce mounted flush on a wall.
   * Facing direction points OUTWARD from the wall (+Z in local space).
   */
  public addWallTorch(
    position: THREE.Vector3,
    rotationY: number,
    options?: { withLight?: boolean; lightIntensity?: number; lightDistance?: number; scale?: number }
  ): THREE.Group {
    const scale = options?.scale ?? 1.0;
    const sconce = new THREE.Group();
    sconce.position.copy(position);
    sconce.rotation.y = rotationY;
    sconce.scale.setScalar(scale);

    // Ornate iron wall backplate (diamond-crested gothic shield plate)
    const backPlate = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.56, 0.035), this.ironMat);
    backPlate.position.set(0, 0, 0.018);
    sconce.add(backPlate);

    const finialTop = new THREE.Mesh(new THREE.ConeGeometry(0.085, 0.16, 4), this.goldTrimMat);
    finialTop.rotation.y = Math.PI * 0.25;
    finialTop.position.set(0, 0.36, 0.025);
    sconce.add(finialTop);

    const finialBot = new THREE.Mesh(new THREE.ConeGeometry(0.07, 0.18, 4), this.ironMat);
    finialBot.rotation.z = Math.PI;
    finialBot.rotation.y = Math.PI * 0.25;
    finialBot.position.set(0, -0.37, 0.025);
    sconce.add(finialBot);

    // Forged bracket ring & curved arm projecting outward (+Z)
    const armLower = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.022, 0.34, 8), this.ironMat);
    armLower.rotation.x = Math.PI * 0.36;
    armLower.position.set(0, -0.06, 0.15);
    sconce.add(armLower);

    const collar = new THREE.Mesh(new THREE.TorusGeometry(0.062, 0.014, 8, 16), this.goldTrimMat);
    collar.rotation.x = Math.PI * 0.5;
    collar.position.set(0, 0.06, 0.28);
    sconce.add(collar);

    // Angled wooden & iron torch handle
    const torchPivot = new THREE.Group();
    torchPivot.position.set(0, 0.06, 0.28);
    torchPivot.rotation.x = 0.22;
    sconce.add(torchPivot);

    const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.038, 0.022, 0.58, 10), this.woodMat);
    shaft.position.y = -0.02;
    torchPivot.add(shaft);

    // Iron basket cup at top of torch
    const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.095, 0.048, 0.16, 8, 1, false), this.ironMat);
    cup.position.y = 0.29;
    torchPivot.add(cup);

    const rimBand = new THREE.Mesh(new THREE.TorusGeometry(0.095, 0.013, 8, 14), this.goldTrimMat);
    rimBand.rotation.x = Math.PI * 0.5;
    rimBand.position.y = 0.365;
    torchPivot.add(rimBand);

    // Glowing coal crown inside cup
    const coalCrown = new THREE.Mesh(new THREE.SphereGeometry(0.072, 10, 8), this.emberBedMat);
    coalCrown.scale.set(1.0, 0.65, 1.0);
    coalCrown.position.y = 0.37;
    torchPivot.add(coalCrown);

    // Animated flame + volumetric halo
    const seed = this.sources.length * 1.618 + position.x * 0.37 + position.z * 0.53;
    const { group: flameGroup, flameMat, haloMat } = createFlameMesh(1.05, seed);
    flameGroup.position.set(0, 0.39, 0);
    torchPivot.add(flameGroup);

    // Compute approximate flame world position in TorchFireSystem local space
    const flameLocal = new THREE.Vector3(0, 0.44 * scale, 0.38 * scale);
    flameLocal.applyAxisAngle(new THREE.Vector3(0, 1, 0), rotationY).add(position);

    let light: THREE.PointLight | undefined;
    const baseIntensity = options?.lightIntensity ?? 4.2;
    const baseDistance = options?.lightDistance ?? 11.5;

    if (options?.withLight) {
      light = new THREE.PointLight(0xff8a30, baseIntensity, baseDistance, 1.6);
      light.position.copy(flameLocal).add(new THREE.Vector3(0, 0.14, 0));
      this.root.add(light);
    }

    this.root.add(sconce);
    this.sources.push({
      position: flameLocal,
      scale: 0.95 * scale,
      seed,
      isBrazier: false,
      flameMat,
      haloMat,
      light,
      baseLightIntensity: baseIntensity,
      baseLightDistance: baseDistance,
    });

    return sconce;
  }

  /**
   * Builds a monumental royal floor fire brazier flanking the King's dais.
   */
  public addDaisBrazier(
    position: THREE.Vector3,
    options?: { scale?: number; lightIntensity?: number; lightDistance?: number; castShadow?: boolean }
  ): THREE.Group {
    const scale = options?.scale ?? 1.0;
    const brazier = new THREE.Group();
    brazier.position.copy(position);
    brazier.scale.setScalar(scale);

    // Stepped octagonal stone & iron plinth
    const base1 = new THREE.Mesh(new THREE.CylinderGeometry(0.46, 0.54, 0.16, 8), this.stonePlinthMat);
    base1.position.y = 0.08;
    brazier.add(base1);

    const base2 = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.44, 0.14, 8), this.ironMat);
    base2.position.y = 0.23;
    brazier.add(base2);

    // Fluted iron pedestal column with 4 forged ribs
    const column = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.24, 0.72, 8), this.ironMat);
    column.position.y = 0.64;
    brazier.add(column);

    for (let i = 0; i < 4; i++) {
      const a = (i * Math.PI) / 2 + Math.PI * 0.25;
      const rib = new THREE.Mesh(new THREE.BoxGeometry(0.055, 0.78, 0.14), this.ironMat);
      rib.position.set(Math.cos(a) * 0.21, 0.68, Math.sin(a) * 0.21);
      rib.rotation.y = -a;
      brazier.add(rib);
    }

    // Gold decorative neck ring
    const neckRing = new THREE.Mesh(new THREE.TorusGeometry(0.21, 0.025, 8, 18), this.goldTrimMat);
    neckRing.rotation.x = Math.PI * 0.5;
    neckRing.position.y = 0.98;
    brazier.add(neckRing);

    // Wide ribbed forged-iron fire bowl
    const bowl = new THREE.Mesh(new THREE.CylinderGeometry(0.48, 0.22, 0.34, 12), this.ironMat);
    bowl.position.y = 1.16;
    brazier.add(bowl);

    const bowlRim = new THREE.Mesh(new THREE.TorusGeometry(0.49, 0.032, 10, 24), this.goldTrimMat);
    bowlRim.rotation.x = Math.PI * 0.5;
    bowlRim.position.y = 1.33;
    brazier.add(bowlRim);

    // Glowing heaped coals inside bowl
    const emberMound = new THREE.Mesh(new THREE.SphereGeometry(0.39, 14, 10), this.emberBedMat);
    emberMound.scale.set(1.0, 0.42, 1.0);
    emberMound.position.y = 1.30;
    brazier.add(emberMound);

    // Multi-layered monumental roaring flame
    const seed = this.sources.length * 2.17 + position.x * 0.7;
    const { group: flameGroup, flameMat, haloMat } = createFlameMesh(2.05, seed);
    flameGroup.position.set(0, 1.32, 0);
    brazier.add(flameGroup);

    const flameLocal = position.clone().add(new THREE.Vector3(0, 1.48 * scale, 0));

    const baseIntensity = options?.lightIntensity ?? 9.5;
    const baseDistance = options?.lightDistance ?? 18.0;
    const light = new THREE.PointLight(0xff8e36, baseIntensity, baseDistance, 1.5);
    light.position.copy(flameLocal).add(new THREE.Vector3(0, 0.35 * scale, 0));
    if (options?.castShadow) {
      light.castShadow = true;
      light.shadow.mapSize.set(512, 512);
      light.shadow.bias = -0.002;
    }
    this.root.add(light);

    this.root.add(brazier);
    this.sources.push({
      position: flameLocal,
      scale: 1.75 * scale,
      seed,
      isBrazier: true,
      flameMat,
      haloMat,
      light,
      baseLightIntensity: baseIntensity,
      baseLightDistance: baseDistance,
    });

    return brazier;
  }

  /**
   * Builds pooled GPU Points systems for rising floating embers and warm smoke wisps.
   * Call once after all wall torches and braziers are added.
   */
  public finalizeParticles(embersPerSource = 9, smokePerSource = 4): void {
    if (this.sources.length === 0) return;

    const totalEmbers = this.sources.length * embersPerSource;
    this.emberPositions = new Float32Array(totalEmbers * 3);
    this.emberMeta = new Float32Array(totalEmbers * 5);

    for (let i = 0; i < totalEmbers; i++) {
      const sIdx = i % this.sources.length;
      const phase = Math.random();
      const speed = 0.55 + Math.random() * 0.95;
      const driftX = (Math.random() - 0.5) * 0.45;
      const driftZ = (Math.random() - 0.5) * 0.45;
      this.emberMeta[i * 5 + 0] = sIdx;
      this.emberMeta[i * 5 + 1] = phase;
      this.emberMeta[i * 5 + 2] = speed;
      this.emberMeta[i * 5 + 3] = driftX;
      this.emberMeta[i * 5 + 4] = driftZ;

      const src = this.sources[sIdx];
      this.emberPositions[i * 3 + 0] = src.position.x;
      this.emberPositions[i * 3 + 1] = src.position.y;
      this.emberPositions[i * 3 + 2] = src.position.z;
    }

    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(this.emberPositions, 3));

    const emberTex = createSparkleStarSpriteTexture('#fff9db', '#ff9b30', 'rgba(255,80,10,0)', 128);
    const emberMat = new THREE.PointsMaterial({
      size: 0.135,
      map: emberTex,
      transparent: true,
      alphaTest: 0.008,
      opacity: 0.96,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true,
    });
    this.emberMat = emberMat;
    this.emberPoints = new THREE.Points(emberGeo, emberMat);
    this.emberPoints.frustumCulled = false;
    this.emberPoints.renderOrder = 5;
    this.root.add(this.emberPoints);

    // Rising subtle warm smoke wisps
    const totalSmoke = this.sources.length * smokePerSource;
    this.smokePositions = new Float32Array(totalSmoke * 3);
    this.smokeMeta = new Float32Array(totalSmoke * 5);

    for (let i = 0; i < totalSmoke; i++) {
      const sIdx = i % this.sources.length;
      this.smokeMeta[i * 5 + 0] = sIdx;
      this.smokeMeta[i * 5 + 1] = Math.random();
      this.smokeMeta[i * 5 + 2] = 0.25 + Math.random() * 0.3;
      this.smokeMeta[i * 5 + 3] = (Math.random() - 0.5) * 0.3;
      this.smokeMeta[i * 5 + 4] = (Math.random() - 0.5) * 0.3;
    }

    const smokeGeo = new THREE.BufferGeometry();
    smokeGeo.setAttribute('position', new THREE.BufferAttribute(this.smokePositions, 3));
    const smokeTex = createCircularGlowSpriteTexture(
      'rgba(110,95,86,0.22)',
      'rgba(65,58,54,0.12)',
      'rgba(20,18,18,0)',
      128
    );
    const smokeMat = new THREE.PointsMaterial({
      size: 0.65,
      map: smokeTex,
      transparent: true,
      alphaTest: 0.004,
      opacity: 0.34,
      depthWrite: false,
      sizeAttenuation: true,
    });
    this.smokeMat = smokeMat;
    this.smokePoints = new THREE.Points(smokeGeo, smokeMat);
    this.smokePoints.frustumCulled = false;
    this.smokePoints.renderOrder = 2;
    this.root.add(this.smokePoints);
  }

  /**
   * Used during Scene 04 ("The King's Command") to make torches & braziers flare dramatically.
   */
  public setFlareMultiplier(mult: number): void {
    this.targetFlareMultiplier = Math.max(0.5, Math.min(2.6, mult));
  }

  /**
   * User-controlled slider multiplier for wall-mounted torch fire intensity and glowing embers (0.25 .. 2.0).
   */
  public setUserIntensity(scale: number): void {
    this.userIntensity = Math.max(0.25, Math.min(2.0, Number.isFinite(scale) ? scale : 1.0));
  }

  public getUserIntensity(): number {
    return this.userIntensity;
  }

  public update(dt: number): void {
    this.elapsed += dt;
    this.flareMultiplier += (this.targetFlareMultiplier - this.flareMultiplier) * Math.min(1, dt * 4.5);

    const t = this.elapsed;
    const effectiveFlare = this.flareMultiplier * this.userIntensity;

    this.emberBedMat.emissiveIntensity = (2.0 + 0.35 * Math.sin(t * 5.2)) * effectiveFlare;

    // Dynamically scale glowing ember particle size & luminance with user torch slider
    if (this.emberMat) {
      this.emberMat.size = 0.044 + 0.048 * Math.min(2.6, effectiveFlare);
      this.emberMat.opacity = Math.min(1.0, 0.24 + 0.68 * Math.min(1.4, effectiveFlare));
    }
    if (this.smokeMat) {
      this.smokeMat.opacity = Math.min(0.48, 0.18 + 0.16 * this.userIntensity);
    }

    for (let i = 0; i < this.sources.length; i++) {
      const s = this.sources[i];
      const flicker =
        0.86 +
        0.10 * Math.sin(t * 7.8 + s.seed * 6.3) +
        0.06 * Math.sin(t * 14.3 + s.seed * 11.7) +
        0.04 * Math.cos(t * 21.0 + s.seed * 3.1);

      s.flameMat.uniforms.uTime.value = t;
      s.flameMat.uniforms.uIntensity.value = effectiveFlare * flicker;
      s.haloMat.uniforms.uTime.value = t;
      s.haloMat.uniforms.uIntensity.value = effectiveFlare * flicker;

      if (s.light) {
        s.light.intensity = s.baseLightIntensity * flicker * (0.35 + 0.85 * effectiveFlare);
        s.light.distance = s.baseLightDistance * (0.76 + 0.26 * Math.min(2.2, effectiveFlare));
      }
    }

    // Update rising embers
    if (this.emberPoints && this.emberMeta) {
      const count = this.emberMeta.length / 5;
      const riseScale = 0.68 + 0.34 * Math.min(2.4, effectiveFlare);
      for (let i = 0; i < count; i++) {
        const sIdx = this.emberMeta[i * 5 + 0];
        let phase = this.emberMeta[i * 5 + 1];
        const speed = this.emberMeta[i * 5 + 2];
        const dx = this.emberMeta[i * 5 + 3];
        const dz = this.emberMeta[i * 5 + 4];
        const src = this.sources[sIdx];

        phase = (phase + dt * speed * (0.44 + 0.28 * effectiveFlare)) % 1.0;
        this.emberMeta[i * 5 + 1] = phase;

        const rise = phase * (src.isBrazier ? 2.8 : 1.75) * riseScale;
        const swirl = Math.sin(t * 3.5 + i * 1.7) * 0.14 * phase;
        this.emberPositions[i * 3 + 0] = src.position.x + dx * phase + swirl;
        this.emberPositions[i * 3 + 1] = src.position.y + 0.15 + rise;
        this.emberPositions[i * 3 + 2] = src.position.z + dz * phase + Math.cos(t * 2.9 + i) * 0.1 * phase;
      }
      (this.emberPoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }

    // Update rising smoke wisps
    if (this.smokePoints && this.smokeMeta) {
      const count = this.smokeMeta.length / 5;
      for (let i = 0; i < count; i++) {
        const sIdx = this.smokeMeta[i * 5 + 0];
        let phase = this.smokeMeta[i * 5 + 1];
        const speed = this.smokeMeta[i * 5 + 2];
        const dx = this.smokeMeta[i * 5 + 3];
        const dz = this.smokeMeta[i * 5 + 4];
        const src = this.sources[sIdx];

        phase = (phase + dt * speed) % 1.0;
        this.smokeMeta[i * 5 + 1] = phase;

        const rise = 0.55 + phase * (src.isBrazier ? 2.6 : 1.7);
        this.smokePositions[i * 3 + 0] = src.position.x + dx * phase * 1.8 + Math.sin(t * 1.1 + i) * 0.16 * phase;
        this.smokePositions[i * 3 + 1] = src.position.y + rise;
        this.smokePositions[i * 3 + 2] = src.position.z + dz * phase * 1.8;
      }
      (this.smokePoints.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    }
  }
}
