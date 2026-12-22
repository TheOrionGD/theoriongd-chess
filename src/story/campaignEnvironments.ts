import * as THREE from 'three';
import { TorchFireSystem } from './torchFireSystem';
import { createTogRoyalBanner, type TogBannerRig } from '../heraldry/togHeraldry';
import {
  createBattalionSoldier,
  createMilitaryCampProps,
  updateBattalionSoldier,
  type BattalionSoldierRig,
} from './storyProps';

export interface BloodMoonSkyRig {
  root: THREE.Group;
  moonMesh: THREE.Mesh;
  coronaMesh: THREE.Mesh;
  bloodLight: THREE.DirectionalLight;
  update: (time: number, intensity?: number) => void;
}

export interface AnimatedRiverRig {
  mesh: THREE.Mesh;
  update: (elapsed: number) => void;
}

/**
 * Shared procedural PBR flowing river surface extending MeshStandardMaterial via
 * onBeforeCompile so moonlight, sunrise, and torch specular highlights shimmer
 * realistically across drifting current ripples while respecting scene fog.
 */
export function createAnimatedRiverSurface(options: {
  width: number;
  length: number;
  waterColor?: number;
  deepColor?: number;
  emissiveColor?: number;
  flowSpeed?: number;
}): AnimatedRiverRig {
  const geo = new THREE.PlaneGeometry(options.width, options.length, 44, 24);
  geo.rotateX(-Math.PI * 0.5);

  const timeUniform = { value: 0 };
  const deepCol = new THREE.Color(options.deepColor ?? 0x0b1f2c);
  const foamCol = new THREE.Color(0x96b8c9);

  const mat = new THREE.MeshStandardMaterial({
    color: options.waterColor ?? 0x16384a,
    roughness: 0.14,
    metalness: 0.72,
    emissive: options.emissiveColor ?? 0x07131c,
    emissiveIntensity: 0.55,
  });

  const speed = options.flowSpeed ?? 1.0;

  mat.customProgramCacheKey = () => `river-water-${speed.toFixed(2)}`;

  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uRiverTime = timeUniform;
    shader.uniforms.uDeepColor = { value: deepCol };
    shader.uniforms.uFoamColor = { value: foamCol };

    shader.vertexShader =
      `uniform float uRiverTime;\nvarying vec2 vRiverPos;\n` +
      shader.vertexShader.replace(
        '#include <begin_vertex>',
        `
        #include <begin_vertex>
        vRiverPos = transformed.xz;
        float swell = sin(transformed.x * 0.35 + uRiverTime * ${speed.toFixed(2)}) * 0.055
                    + cos(transformed.z * 0.52 - uRiverTime * ${(speed * 0.85).toFixed(2)}) * 0.04;
        transformed.y += swell;
        `
      );

    shader.fragmentShader =
      `uniform float uRiverTime;\nuniform vec3 uDeepColor;\nuniform vec3 uFoamColor;\nvarying vec2 vRiverPos;\n` +
      shader.fragmentShader.replace(
        '#include <color_fragment>',
        `
        #include <color_fragment>
        float w1 = sin(vRiverPos.x * 0.9 - uRiverTime * ${(speed * 2.1).toFixed(2)} + cos(vRiverPos.y * 0.7) * 1.4);
        float w2 = cos(vRiverPos.x * 1.45 + vRiverPos.y * 1.15 - uRiverTime * ${(speed * 1.6).toFixed(2)});
        float ripple = (w1 * 0.5 + w2 * 0.5) * 0.5 + 0.5;
        diffuseColor.rgb = mix(uDeepColor, diffuseColor.rgb, smoothstep(0.18, 0.78, ripple));
        float crest = smoothstep(0.86, 0.98, ripple);
        diffuseColor.rgb = mix(diffuseColor.rgb, uFoamColor, crest * 0.28);
        `
      );
  };

  const mesh = new THREE.Mesh(geo, mat);
  mesh.receiveShadow = true;

  return {
    mesh,
    update(elapsed: number) {
      timeUniform.value = elapsed;
    },
  };
}

/**
 * Reusable distant Mountain Hilltop Citadel silhouette & beacon spires
 * ("5,000 miles" atmospheric ridge vista) for secondary environments.
 */
export function createDistantHilltopCitadelSilhouette(options: {
  mountainColor?: number;
  citadelColor?: number;
  beaconColor?: number;
  scale?: number;
} = {}): THREE.Group {
  const g = new THREE.Group();
  const s = options.scale ?? 1.0;
  g.scale.setScalar(s);

  const mtnMat = new THREE.MeshStandardMaterial({
    color: options.mountainColor ?? 0x26232c,
    roughness: 0.92,
    metalness: 0.08,
  });
  const keepMat = new THREE.MeshStandardMaterial({
    color: options.citadelColor ?? 0xc49c42,
    roughness: 0.36,
    metalness: 0.72,
  });
  const spireMat = new THREE.MeshStandardMaterial({
    color: 0xc2cbd8,
    roughness: 0.28,
    metalness: 0.84,
  });
  const beaconMat = new THREE.MeshBasicMaterial({ color: options.beaconColor ?? 0xffd27a });

  // Multi-tiered alpine massif base rising high above valley
  const lowerMassif = new THREE.Mesh(new THREE.ConeGeometry(16.5, 14.5, 7), mtnMat);
  lowerMassif.position.y = 7.25;
  g.add(lowerMassif);

  const upperPlateau = new THREE.Mesh(new THREE.CylinderGeometry(6.8, 10.2, 6.4, 7), mtnMat);
  upperPlateau.position.y = 12.6;
  g.add(upperPlateau);

  // Flanking crag ridges extending the mountain horizon
  for (const [rx, ry, rz, rad, h] of [
    [-11.5, 5.2, 2.2, 9.5, 11.2],
    [12.2, 4.8, 1.5, 9.8, 10.4],
    [-6.0, 7.6, -4.5, 8.0, 15.0],
    [6.5, 7.0, -4.2, 8.2, 14.2],
  ]) {
    const ridge = new THREE.Mesh(new THREE.ConeGeometry(rad, h, 6), mtnMat);
    ridge.position.set(rx, ry, rz);
    g.add(ridge);
  }

  // Citadel perched high on the hilltop plateau
  const curtain = new THREE.Mesh(new THREE.BoxGeometry(10.8, 3.2, 5.2), keepMat);
  curtain.position.y = 17.2;
  g.add(curtain);

  const centralKeep = new THREE.Mesh(new THREE.BoxGeometry(5.6, 5.8, 4.0), keepMat);
  centralKeep.position.y = 20.6;
  g.add(centralKeep);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 4.6, 4), spireMat);
  roof.rotation.y = Math.PI * 0.25;
  roof.position.y = 25.8;
  g.add(roof);

  for (const [tx, tz, th] of [
    [-4.8, 1.8, 5.8],
    [4.8, 1.8, 5.8],
    [-3.4, -1.8, 7.4],
    [3.4, -1.8, 7.4],
    [0, -1.2, 9.5],
  ]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.88, th, 8), keepMat);
    t.position.set(tx, 16.5 + th * 0.5, tz);
    g.add(t);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(0.92, th * 0.48, 8), spireMat);
    sp.position.set(tx, 16.5 + th + th * 0.24, tz);
    g.add(sp);
  }

  // Glowing distant summit watch-beacons & lancet windows
  for (const wx of [-2.0, -0.7, 0.7, 2.0]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.42, 1.45), beaconMat);
    win.position.set(wx, 20.5, 2.05);
    g.add(win);
  }
  const summitBeacon = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), beaconMat);
  summitBeacon.position.set(0, 30.8, -1.2);
  g.add(summitBeacon);

  return g;
}

/**
 * Reusable River-Island Fortress miniature/midground complex with surrounding
 * concentric bastion walls, arched stone bridge & mid-river shoals.
 */
export function createRiverIslandFortressComplex(options: {
  wallColor?: number;
  spireColor?: number;
  glowColor?: number;
  scale?: number;
} = {}): THREE.Group {
  const g = new THREE.Group();
  g.scale.setScalar(options.scale ?? 1.0);

  const shoalMat = new THREE.MeshStandardMaterial({ color: 0x262932, roughness: 0.88, metalness: 0.14 });
  const wallMat = new THREE.MeshStandardMaterial({
    color: options.wallColor ?? 0x9aa3b2,
    roughness: 0.34,
    metalness: 0.76,
  });
  const trimMat = new THREE.MeshStandardMaterial({
    color: options.spireColor ?? 0xd8b152,
    roughness: 0.26,
    metalness: 0.88,
  });
  const glowMat = new THREE.MeshBasicMaterial({ color: options.glowColor ?? 0xffb35c });

  // Rocky island core emerging above water
  const islandBase = new THREE.Mesh(new THREE.CylinderGeometry(7.2, 9.6, 2.2, 10), shoalMat);
  islandBase.position.y = 0.2;
  g.add(islandBase);

  // Outer octagonal sea-wall rising directly out of river shoals
  const seaWall = new THREE.Mesh(new THREE.CylinderGeometry(6.6, 7.1, 3.2, 8), wallMat);
  seaWall.position.y = 2.1;
  g.add(seaWall);

  for (let i = 0; i < 8; i++) {
    const a = (i / 8) * Math.PI * 2;
    const bx = Math.cos(a) * 6.5;
    const bz = Math.sin(a) * 6.5;
    const bastion = new THREE.Mesh(new THREE.CylinderGeometry(0.92, 1.08, 4.6, 8), wallMat);
    bastion.position.set(bx, 2.8, bz);
    g.add(bastion);
    const cap = new THREE.Mesh(new THREE.ConeGeometry(1.05, 1.8, 8), trimMat);
    cap.position.set(bx, 6.0, bz);
    g.add(cap);
  }

  // Central inner keep & twin citadel towers
  const keep = new THREE.Mesh(new THREE.BoxGeometry(5.8, 6.8, 5.2), wallMat);
  keep.position.y = 5.4;
  g.add(keep);

  const roof = new THREE.Mesh(new THREE.ConeGeometry(4.2, 3.8, 4), trimMat);
  roof.rotation.y = Math.PI * 0.25;
  roof.position.y = 10.7;
  g.add(roof);

  for (const sx of [-1, 1]) {
    const t = new THREE.Mesh(new THREE.CylinderGeometry(0.95, 1.15, 9.2, 10), wallMat);
    t.position.set(sx * 3.1, 6.2, -0.6);
    g.add(t);
    const sp = new THREE.Mesh(new THREE.ConeGeometry(1.18, 3.2, 10), trimMat);
    sp.position.set(sx * 3.1, 12.4, -0.6);
    g.add(sp);
  }

  for (const wx of [-1.6, 0, 1.6]) {
    const win = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 1.5), glowMat);
    win.position.set(wx, 6.2, 2.65);
    g.add(win);
  }

  // Arched stone causeway bridge connecting island fortress to west river shore
  const bridgeDeck = new THREE.Mesh(new THREE.BoxGeometry(10.5, 0.55, 1.8), wallMat);
  bridgeDeck.position.set(-10.8, 1.95, 0);
  g.add(bridgeDeck);

  for (const px of [-7.5, -10.5, -13.5]) {
    const pier = new THREE.Mesh(new THREE.BoxGeometry(0.9, 3.2, 2.1), shoalMat);
    pier.position.set(px, 0.35, 0);
    g.add(pier);
  }

  return g;
}

export interface BorderSpyEnvRig {
  root: THREE.Group;
  torchSystem: TorchFireSystem;
  spyPos: THREE.Vector3;
  ledgePos: THREE.Vector3;
  campPatrolGuards: BattalionSoldierRig[];
  update: (dt: number, elapsed: number) => void;
}

export interface FlightCorridorRig {
  root: THREE.Group;
  pigeonPathStart: THREE.Vector3;
  pigeonPathMid: THREE.Vector3;
  pigeonPathEnd: THREE.Vector3;
  riverFortressPos: THREE.Vector3;
  fortressGuards: BattalionSoldierRig[];
  bloodMoon: BloodMoonSkyRig;
  river: AnimatedRiverRig;
  update: (elapsed: number) => void;
}

export interface SunriseBattlefieldRig {
  root: THREE.Group;
  torchSystem: TorchFireSystem;
  sunLight: THREE.DirectionalLight;
  hemiLight: THREE.HemisphereLight;
  rimLight: THREE.DirectionalLight;
  sunDisc: THREE.Mesh;
  sunHalo: THREE.Mesh;
  groundMat: THREE.MeshStandardMaterial;
  skyMat: THREE.MeshBasicMaterial;
  altarRevealGroup: THREE.Group;
  gridOverlayGroup: THREE.Group;
  fallenMarkersGroup: THREE.Group;
  banners: TogBannerRig[];
  battalionFlanks: BattalionSoldierRig[];
  setPhaseMix: (sunriseAmt: number, sunsetPeaceAmt: number, altarRevealAmt: number) => void;
  showFallenMarkers: (whiteLosses: number, blackLosses: number) => void;
  update: (dt: number, elapsed: number) => void;
}

function createBloodMoonSurfaceTexture(): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext('2d')!;

  const grad = ctx.createRadialGradient(256, 256, 30, 256, 256, 256);
  grad.addColorStop(0, '#ff684a');
  grad.addColorStop(0.42, '#d83024');
  grad.addColorStop(0.78, '#8a1414');
  grad.addColorStop(1, '#4c0709');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 512, 512);

  // Lunar maria craters in dark crimson umber
  for (let i = 0; i < 64; i++) {
    const x = ((i * 193 + 67) % 440) + 36;
    const y = ((i * 271 + 91) % 440) + 36;
    const dx = x - 256;
    const dy = y - 256;
    if (dx * dx + dy * dy > 220 * 220) continue;
    const r = 8 + (i % 28);
    const cg = ctx.createRadialGradient(x, y, 1, x, y, r);
    cg.addColorStop(0, 'rgba(54, 6, 8, 0.36)');
    cg.addColorStop(1, 'rgba(130, 20, 20, 0)');
    ctx.fillStyle = cg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createBloodMoonSky(position = new THREE.Vector3(0, 24, -75), scale = 1.0): BloodMoonSkyRig {
  const root = new THREE.Group();
  root.name = 'BloodMoonSky';

  const moonTex = createBloodMoonSurfaceTexture();
  const moonMat = new THREE.MeshBasicMaterial({
    map: moonTex,
    color: 0xff5a46,
  });
  const moonMesh = new THREE.Mesh(new THREE.CircleGeometry(10.5 * scale, 48), moonMat);
  moonMesh.position.copy(position);
  root.add(moonMesh);

  // Soft crimson lunar corona halo
  const haloCanvas = document.createElement('canvas');
  haloCanvas.width = 256;
  haloCanvas.height = 256;
  const hctx = haloCanvas.getContext('2d')!;
  const hg = hctx.createRadialGradient(128, 128, 22, 128, 128, 126);
  hg.addColorStop(0, 'rgba(255, 65, 45, 0.72)');
  hg.addColorStop(0.45, 'rgba(190, 24, 24, 0.32)');
  hg.addColorStop(1, 'rgba(60, 5, 8, 0)');
  hctx.fillStyle = hg;
  hctx.fillRect(0, 0, 256, 256);

  const coronaMesh = new THREE.Mesh(
    new THREE.PlaneGeometry(42 * scale, 42 * scale),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(haloCanvas),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  coronaMesh.position.copy(position).add(new THREE.Vector3(0, 0, -0.4));
  root.add(coronaMesh);

  const bloodLight = new THREE.DirectionalLight(0xe0483a, 1.85);
  bloodLight.position.copy(position).normalize().multiplyScalar(32);
  root.add(bloodMoonLightSafe(bloodLight));

  // Distant star field dome speckles
  const starGeo = new THREE.BufferGeometry();
  const starCount = 260;
  const starPos = new Float32Array(starCount * 3);
  for (let i = 0; i < starCount; i++) {
    const theta = ((i * 73) % 360) * (Math.PI / 180);
    const phi = 0.25 + ((i * 37) % 100) / 145;
    const rad = 88;
    starPos[i * 3] = Math.cos(theta) * Math.cos(phi) * rad;
    starPos[i * 3 + 1] = Math.sin(phi) * rad + 4;
    starPos[i * 3 + 2] = Math.sin(theta) * Math.cos(phi) * rad;
  }
  starGeo.setAttribute('position', new THREE.BufferAttribute(starPos, 3));
  const stars = new THREE.Points(
    starGeo,
    new THREE.PointsMaterial({ color: 0xffd7c8, size: 0.45, transparent: true, opacity: 0.72 })
  );
  root.add(stars);

  return {
    root,
    moonMesh,
    coronaMesh,
    bloodLight,
    update(time: number, intensity = 1.0) {
      const pulse = 0.94 + Math.sin(time * 0.9) * 0.06;
      coronaMesh.scale.setScalar(pulse);
      bloodLight.intensity = 1.85 * intensity * pulse;
    },
  };
}

function bloodMoonLightSafe(light: THREE.DirectionalLight): THREE.DirectionalLight {
  light.castShadow = false;
  return light;
}

/**
 * Scene 02 & Scene 06 borderland ridge overlooking Kingdom 1's mountain-foothill military camp
 * with armored battalion formations, standard bearers, tents, and distant hilltop citadel.
 */
export function createBorderSpyEnvironment(): BorderSpyEnvRig {
  const root = new THREE.Group();
  root.name = 'BorderSpyEnvironment';

  const torchSystem = new TorchFireSystem(0xd8a64e);
  root.add(torchSystem.root);

  const rockMat = new THREE.MeshStandardMaterial({ color: 0x1e2028, roughness: 0.9, metalness: 0.1 });
  const groundMat = new THREE.MeshStandardMaterial({ color: 0x16171d, roughness: 0.94, metalness: 0.08 });

  // Concealed Spy stone vantage ledge (upper ridge)
  const spyPos = new THREE.Vector3(-4.2, 3.25, 6.2);
  const ledgePos = new THREE.Vector3(-3.35, 3.25, 5.55);

  const ridge = new THREE.Mesh(new THREE.BoxGeometry(9.5, 3.6, 7.0), rockMat);
  ridge.position.set(-4.2, 1.45, 7.2);
  ridge.receiveShadow = true;
  root.add(ridge);

  // Low stone cover parapet + flat writing stone where the spy conceals and writes dispatches
  const coverWall = new THREE.Mesh(new THREE.BoxGeometry(3.8, 0.78, 0.48), rockMat);
  coverWall.position.set(-3.9, 3.64, 4.3);
  coverWall.castShadow = true;
  root.add(coverWall);

  const writingStone = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.84, 0.72), rockMat);
  writingStone.position.copy(ledgePos).add(new THREE.Vector3(0, 0.42, 0));
  root.add(writingStone);

  // Foreground crags framing the concealed spy without blocking camera
  for (const [cx, cz, s] of [
    [-7.4, 5.4, 1.4],
    [-1.1, 7.4, 0.95],
  ]) {
    const crag = new THREE.Mesh(new THREE.DodecahedronGeometry(s, 0), rockMat);
    crag.position.set(cx, 3.35, cz);
    root.add(crag);
  }

  // Military valley plane below where Kingdom 1's battalion prepares
  const plain = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), groundMat);
  plain.rotation.x = -Math.PI * 0.5;
  plain.receiveShadow = true;
  root.add(plain);

  // Distant Kingdom 1 High Mountain Hilltop Citadel towering far across the northern horizon
  const distantMountainCitadel = createDistantHilltopCitadelSilhouette({
    mountainColor: 0x22202c,
    citadelColor: 0xc49c3d,
    beaconColor: 0xffcf70,
    scale: 1.05,
  });
  distantMountainCitadel.position.set(2.5, -1.0, -56);
  root.add(distantMountainCitadel);

  // Enriched military camp tents, spear racks, supply crates & pavilions
  const campProps = createMilitaryCampProps();
  campProps.position.set(0, 0, -4.5);
  root.add(campProps);

  // Campfires & assembly torches
  for (const [fx, fz] of [
    [-4.5, -10.2],
    [1.8, -11.4],
    [6.5, -13.2],
    [-1.0, -17.5],
  ]) {
    torchSystem.addDaisBrazier(new THREE.Vector3(fx, 0.0, fz), {
      scale: 0.95,
      lightIntensity: 10.5,
      lightDistance: 20,
    });
  }

  // Upgraded Armored Battalion Soldiers drilling in ranked spear/shield formations below
  const campPatrolGuards: BattalionSoldierRig[] = [];
  const formationSpecs: Array<{
    x: number;
    z: number;
    role: 'halberdier' | 'shield_warden' | 'standard_bearer' | 'officer';
    patrol: boolean;
  }> = [
    // Front drilling vanguard column (marching patrols)
    { x: -5.4, z: -12.6, role: 'officer', patrol: true },
    { x: -3.8, z: -12.6, role: 'standard_bearer', patrol: true },
    { x: -2.2, z: -12.6, role: 'halberdier', patrol: true },
    { x: -0.6, z: -12.6, role: 'shield_warden', patrol: true },
    { x: 1.0, z: -12.6, role: 'halberdier', patrol: true },
    { x: 2.6, z: -12.6, role: 'halberdier', patrol: true },
    // Second ranked battalion line standing at alert readiness
    { x: -4.8, z: -15.4, role: 'shield_warden', patrol: false },
    { x: -3.2, z: -15.4, role: 'halberdier', patrol: false },
    { x: -1.6, z: -15.4, role: 'standard_bearer', patrol: false },
    { x: 0.0, z: -15.4, role: 'shield_warden', patrol: false },
    { x: 1.6, z: -15.4, role: 'halberdier', patrol: false },
    { x: 3.2, z: -15.4, role: 'officer', patrol: false },
    { x: 4.8, z: -15.4, role: 'halberdier', patrol: false },
    { x: 6.2, z: -15.4, role: 'shield_warden', patrol: false },
  ];

  formationSpecs.forEach((spec, idx) => {
    const soldier = createBattalionSoldier({
      faction: 'mountain_gold',
      role: spec.role,
      scale: 0.96,
      seed: idx * 0.72,
    });
    soldier.root.position.set(spec.x, 0, spec.z);
    soldier.root.rotation.y = spec.patrol ? Math.PI * 0.5 : 0;
    soldier.root.userData.baseX = spec.x;
    soldier.root.userData.baseZ = spec.z;
    soldier.root.userData.patrol = spec.patrol;
    soldier.root.userData.phase = idx * 0.65;
    root.add(soldier.root);
    campPatrolGuards.push(soldier);
  });

  torchSystem.finalizeParticles(6, 3);

  const spyKeyLight = new THREE.SpotLight(0xffb56a, 14, 18, Math.PI * 0.32, 0.7, 1.1);
  spyKeyLight.position.set(-1.5, 7.6, 8.8);
  const spyTarget = new THREE.Object3D();
  spyTarget.position.copy(spyPos).add(new THREE.Vector3(0, 0.8, 0));
  root.add(spyTarget);
  spyKeyLight.target = spyTarget;
  root.add(spyKeyLight);

  const moonRim = new THREE.DirectionalLight(0xc2524c, 1.15);
  moonRim.position.set(8, 14, -22);
  root.add(moonRim);

  const nightHemi = new THREE.HemisphereLight(0x4a2530, 0x0b0b12, 0.65);
  root.add(nightHemi);

  return {
    root,
    torchSystem,
    spyPos,
    ledgePos,
    campPatrolGuards,
    update(dt: number, elapsed: number) {
      torchSystem.update(dt);
      for (let i = 0; i < campPatrolGuards.length; i++) {
        const s = campPatrolGuards[i];
        const isPatrol = Boolean(s.root.userData.patrol);
        if (isPatrol) {
          const bx = s.root.userData.baseX as number;
          const ph = s.root.userData.phase as number;
          const walk = Math.sin(elapsed * 0.75 + ph);
          s.root.position.x = bx + walk * 1.45;
          s.root.rotation.y = Math.cos(elapsed * 0.75 + ph) >= 0 ? Math.PI * 0.5 : -Math.PI * 0.5;
        }
        updateBattalionSoldier(s, elapsed, { marching: isPatrol, alert: !isPatrol, cadence: 5.2 });
      }
    },
  };
}

/**
 * Continuous night flight corridor connecting Kingdom 1 (High Distant Mountain Citadel)
 * and Kingdom 2 (Mid-River Island Fortress) under the Blood Moon for uninterrupted
 * pigeon tracking shots (Scenes 03 & 05).
 */
export function createFlightCorridorEnvironment(): FlightCorridorRig {
  const root = new THREE.Group();
  root.name = 'FlightCorridor';

  const bloodMoon = createBloodMoonSky(new THREE.Vector3(0, 26, -78), 1.15);
  root.add(bloodMoon.root);

  const darkEarth = new THREE.MeshStandardMaterial({ color: 0x11131a, roughness: 0.94, metalness: 0.08 });
  const cragMat = new THREE.MeshStandardMaterial({ color: 0x1b1e28, roughness: 0.88, metalness: 0.14 });
  const spireGlowMat = new THREE.MeshBasicMaterial({ color: 0xf08c48 });

  // Western highland ground dropping down toward the wide eastern river basin (x <= 7)
  const westBank = new THREE.Mesh(new THREE.PlaneGeometry(86, 120), darkEarth);
  westBank.rotation.x = -Math.PI * 0.5;
  westBank.position.set(-36, -4.4, 0);
  root.add(westBank);

  const eastBank = new THREE.Mesh(new THREE.PlaneGeometry(56, 120), darkEarth);
  eastBank.rotation.x = -Math.PI * 0.5;
  eastBank.position.set(66, -4.4, 0);
  root.add(eastBank);

  // Flowing Blood-Moon River wrapping Kingdom 2's Mid-River Island Fortress (river spans x = -2 .. +46)
  const river = createAnimatedRiverSurface({
    width: 48,
    length: 120,
    waterColor: 0x1a2638,
    deepColor: 0x090f1a,
    emissiveColor: 0x260c12,
    flowSpeed: 1.25,
  });
  river.mesh.position.set(22, -4.55, 0);
  root.add(river.mesh);

  // Mountain ridges & border watch-beacons along the western ascent
  for (let i = -4; i <= 1; i++) {
    const px = i * 8.5 - 6;
    const pz = -12 - Math.abs(i) * 2.4;
    const h = 4.6 + ((i * i) % 5) * 1.2;
    const peak = new THREE.Mesh(new THREE.ConeGeometry(4.8, h, 6), cragMat);
    peak.position.set(px, -4.4 + h * 0.5, pz);
    root.add(peak);

    if (i % 2 === 0) {
      const tower = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.78, 4.2, 8), cragMat);
      tower.position.set(px + 2.0, -2.3, -2.5);
      root.add(tower);
      const beacon = new THREE.Mesh(new THREE.SphereGeometry(0.18, 10, 8), spireGlowMat);
      beacon.position.set(px + 2.0, 0.0, -2.5);
      root.add(beacon);
    }
  }

  // WEST HORIZON: First Kingdom perched atop distant high mountain hilltop
  const westHilltopCitadel = createDistantHilltopCitadelSilhouette({
    mountainColor: 0x1b1d28,
    citadelColor: 0xd0a848,
    beaconColor: 0xffd27a,
    scale: 0.8,
  });
  westHilltopCitadel.position.set(-36, -2.0, -14);
  westHilltopCitadel.rotation.y = 0.32;
  root.add(westHilltopCitadel);

  // EAST (MID-RIVER): Second Kingdom Island Fortress sitting directly in the middle of the flowing river
  const riverFortressPos = new THREE.Vector3(24.0, -4.45, -3.5);
  const eastRiverFortress = createRiverIslandFortressComplex({
    wallColor: 0x8d97aa,
    spireColor: 0xd4a848,
    glowColor: 0xff804c,
    scale: 1.08,
  });
  eastRiverFortress.position.copy(riverFortressPos);
  eastRiverFortress.rotation.y = -0.18;
  root.add(eastRiverFortress);

  // Whitewater foam collar around the mid-river island shoal
  const islandFoam = new THREE.Mesh(
    new THREE.RingGeometry(8.2, 9.8, 36),
    new THREE.MeshBasicMaterial({
      color: 0x7e99b5,
      transparent: true,
      opacity: 0.28,
      side: THREE.DoubleSide,
    })
  );
  islandFoam.rotation.x = -Math.PI * 0.5;
  islandFoam.position.set(0, 0.06, 0);
  eastRiverFortress.add(islandFoam);

  // Illuminated Carrier-Bird Rookery Arch & Perch Platform on the Fortress Keep (arrival/departure target)
  const rookeryMat = new THREE.MeshStandardMaterial({ color: 0xd6ae4a, roughness: 0.28, metalness: 0.86 });
  const rookeryLedge = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.28, 1.35), rookeryMat);
  rookeryLedge.position.set(-3.35, 6.45, 1.15);
  eastRiverFortress.add(rookeryLedge);

  const rookeryLantern = new THREE.Mesh(
    new THREE.OctahedronGeometry(0.24, 0),
    new THREE.MeshBasicMaterial({ color: 0xffb35c })
  );
  rookeryLantern.position.set(-3.35, 7.25, 1.55);
  eastRiverFortress.add(rookeryLantern);

  const rookeryPointLight = new THREE.PointLight(0xff7844, 14, 18, 1.4);
  rookeryPointLight.position.set(-3.75, 7.35, 1.4);
  eastRiverFortress.add(rookeryPointLight);

  const rookeryAnchor = new THREE.Object3D();
  rookeryAnchor.position.set(-3.45, 6.72, 1.15);
  eastRiverFortress.add(rookeryAnchor);

  // Animated River-Iron Battalion Guards holding the Fortress Bridge & Island Battlements
  const fortressGuards: BattalionSoldierRig[] = [];
  const guardSpecs: Array<{ x: number; y: number; z: number; ry: number; role: 'halberdier' | 'shield_warden' | 'standard_bearer' | 'officer' }> = [
    { x: -13.6, y: 2.24, z: -0.52, ry: -Math.PI * 0.5, role: 'shield_warden' },
    { x: -10.8, y: 2.24, z: 0.52, ry: -Math.PI * 0.5, role: 'standard_bearer' },
    { x: -8.2, y: 2.24, z: -0.52, ry: -Math.PI * 0.5, role: 'halberdier' },
    { x: -3.2, y: 3.72, z: 4.8, ry: -Math.PI * 0.25, role: 'officer' },
  ];
  for (let i = 0; i < guardSpecs.length; i++) {
    const gs = guardSpecs[i];
    const soldier = createBattalionSoldier({
      faction: 'river_iron',
      role: gs.role,
      scale: 0.65,
      seed: i * 1.3,
    });
    soldier.root.position.set(gs.x, gs.y, gs.z);
    soldier.root.rotation.y = gs.ry;
    eastRiverFortress.add(soldier.root);
    fortressGuards.push(soldier);
  }

  root.updateMatrixWorld(true);
  const pigeonPathEnd = new THREE.Vector3();
  rookeryAnchor.getWorldPosition(pigeonPathEnd);

  const hemi = new THREE.HemisphereLight(0x6e2a30, 0x0b0c12, 0.78);
  root.add(hemi);

  return {
    root,
    pigeonPathStart: new THREE.Vector3(-27, 4.8, -1.8),
    pigeonPathMid: new THREE.Vector3(1.5, 9.0, -1.2),
    pigeonPathEnd,
    riverFortressPos,
    fortressGuards,
    bloodMoon,
    river,
    update(elapsed: number) {
      bloodMoon.update(elapsed, 1.0);
      river.update(elapsed);
      for (let i = 0; i < fortressGuards.length; i++) {
        updateBattalionSoldier(fortressGuards[i], elapsed, { alert: true });
      }
    },
  };
}

/**
 * Scene 10 Sunrise Battlefield & Scene 11 Altar/Board Transformation Terrain,
 * reused cleanly for the Peaceful Ceasefire Ending under warm dawn/sunset light.
 */
export function createSunriseBattlefieldEnvironment(): SunriseBattlefieldRig {
  const root = new THREE.Group();
  root.name = 'SunriseBattlefield';

  const torchSystem = new TorchFireSystem(0xe3b856);
  root.add(torchSystem.root);

  // Sky horizon backdrop plane
  const skyMat = new THREE.MeshBasicMaterial({ color: 0x3b2824, side: THREE.BackSide });
  const skyDome = new THREE.Mesh(new THREE.SphereGeometry(110, 24, 16), skyMat);
  root.add(skyDome);

  // Warm sunrise / ceasefire solar disc & halo low over the far mountain ridge
  const sunDisc = new THREE.Mesh(
    new THREE.CircleGeometry(7.2, 36),
    new THREE.MeshBasicMaterial({ color: 0xffe29a })
  );
  sunDisc.position.set(0, 12, -72);
  root.add(sunDisc);

  const haloC = document.createElement('canvas');
  haloC.width = 256;
  haloC.height = 256;
  const hctx = haloC.getContext('2d')!;
  const hg = hctx.createRadialGradient(128, 128, 16, 128, 128, 126);
  hg.addColorStop(0, 'rgba(255, 224, 138, 0.85)');
  hg.addColorStop(0.5, 'rgba(244, 158, 72, 0.35)');
  hg.addColorStop(1, 'rgba(200, 90, 40, 0)');
  hctx.fillStyle = hg;
  hctx.fillRect(0, 0, 256, 256);

  const sunHalo = new THREE.Mesh(
    new THREE.PlaneGeometry(36, 36),
    new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(haloC),
      transparent: true,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
    })
  );
  sunHalo.position.set(0, 12, -72.5);
  root.add(sunHalo);

  // Battlefield earth terrain slightly below Great Hall floor (y = -0.05) to prevent z-fighting
  const groundMat = new THREE.MeshStandardMaterial({
    color: 0x453a2a,
    roughness: 0.88,
    metalness: 0.14,
  });
  const ground = new THREE.Mesh(new THREE.PlaneGeometry(160, 160), groundMat);
  ground.rotation.x = -Math.PI * 0.5;
  ground.position.y = -0.05;
  ground.receiveShadow = true;
  root.add(ground);

  // Subtle carved battleground war-circle markings etched on the sunlit plain
  const battleRingMat = new THREE.MeshBasicMaterial({
    color: 0xd9b252,
    transparent: true,
    opacity: 0.24,
    side: THREE.DoubleSide,
  });
  const outerBattleCircle = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.74, 72), battleRingMat);
  outerBattleCircle.rotation.x = -Math.PI * 0.5;
  outerBattleCircle.position.y = -0.02;
  root.add(outerBattleCircle);

  // Distant mountain horizon silhouettes + far-left Mountain Hilltop Citadel + far-right River Fortress glint
  const mtnMat = new THREE.MeshStandardMaterial({ color: 0x2a241f, roughness: 0.92, metalness: 0.08 });
  for (let i = -6; i <= 6; i++) {
    const peak = new THREE.Mesh(new THREE.ConeGeometry(9.5, 11 + (Math.abs(i) % 3) * 4, 6), mtnMat);
    peak.position.set(i * 15, 4.5, -58 - (Math.abs(i) % 2) * 8);
    root.add(peak);
  }

  const distantMountain = createDistantHilltopCitadelSilhouette({
    mountainColor: 0x2e2624,
    citadelColor: 0xd4a944,
    beaconColor: 0xffe49c,
    scale: 0.92,
  });
  distantMountain.position.set(-34, 0, -56);
  root.add(distantMountain);

  // Battlefield banners & flanking war braziers along perimeter
  const banners: TogBannerRig[] = [];
  for (const side of [-1, 1]) {
    for (const bx of [-5.8, 5.8]) {
      const b = createTogRoyalBanner({
        variant: 'battlefield',
        width: 1.0,
        height: 2.0,
        windAmplitude: 0.09,
        phase: bx * 0.3 + side,
        withStandPole: true,
        doubleSidedEmblem: true,
        maxAniso: 4,
      });
      b.root.position.set(bx, 2.15, side * 6.8);
      root.add(b.root);
      banners.push(b);

      torchSystem.addDaisBrazier(new THREE.Vector3(bx * 0.82, -0.04, side * 5.2), {
        scale: 0.92,
        lightIntensity: 8.5,
        lightDistance: 16,
      });
    }
  }

  // Flanking Battalion Honor Guards supporting both sides on the sunlit plain (clear of chess altar)
  const battalionFlanks: BattalionSoldierRig[] = [];
  for (const sideZ of [1, -1]) {
    const faction = sideZ > 0 ? 'mountain_gold' : 'river_iron';
    for (const fx of [-7.4, -5.8, 5.8, 7.4]) {
      const role = Math.abs(fx) < 6.5 ? 'standard_bearer' : 'halberdier';
      const guard = createBattalionSoldier({
        faction,
        role,
        scale: 0.82,
        seed: fx * 0.5 + sideZ,
      });
      guard.root.position.set(fx, -0.04, sideZ * 4.4);
      guard.root.rotation.y = sideZ > 0 ? Math.PI : 0;
      root.add(guard.root);
      battalionFlanks.push(guard);
    }
  }

  // Scene 11 Altar + 8x8 Chessboard + Golden Runes + A-H / 1-8 coordinate ring
  // Calibrated to exact gameplay board dimensions: BOARD_SQ_SIZE = 0.34, BOARD_SURFACE_Y = 0.775
  const altarRevealGroup = new THREE.Group();
  const gridOverlayGroup = new THREE.Group();
  altarRevealGroup.add(gridOverlayGroup);

  const sqSize = 0.34;
  const boardSpan = sqSize * 8; // 2.72m exact match to live chess board
  const boardSurfaceY = 0.775;

  const altarRimMat = new THREE.MeshStandardMaterial({
    color: 0xd9b252,
    roughness: 0.25,
    metalness: 0.88,
    transparent: true,
    opacity: 0,
  });
  const altarBaseMat = new THREE.MeshStandardMaterial({
    color: 0x16171d,
    roughness: 0.38,
    metalness: 0.45,
    transparent: true,
    opacity: 0,
  });

  // Stepped Obsidian Altar Pedestal supporting the 2.72m board cleanly at y = 0.775
  const altarPlinthLower = new THREE.Mesh(
    new THREE.BoxGeometry(boardSpan + 1.42, 0.36, boardSpan + 1.42),
    altarBaseMat
  );
  altarPlinthLower.position.y = 0.18;
  altarRevealGroup.add(altarPlinthLower);

  const altarSlab = new THREE.Mesh(
    new THREE.BoxGeometry(boardSpan + 0.88, 0.42, boardSpan + 0.88),
    altarBaseMat
  );
  altarSlab.position.y = 0.56;
  altarRevealGroup.add(altarSlab);

  const runeRing = new THREE.Mesh(
    new THREE.RingGeometry(boardSpan * 0.74, boardSpan * 0.84, 64),
    new THREE.MeshBasicMaterial({
      color: 0xf4c85b,
      side: THREE.DoubleSide,
      transparent: true,
      opacity: 0,
    })
  );
  runeRing.rotation.x = -Math.PI * 0.5;
  runeRing.position.y = boardSurfaceY + 0.008;
  altarRevealGroup.add(runeRing);

  const whiteTileMat = new THREE.MeshStandardMaterial({
    color: 0xe6e1d6,
    roughness: 0.32,
    metalness: 0.12,
    transparent: true,
    opacity: 0,
  });
  const blackTileMat = new THREE.MeshStandardMaterial({
    color: 0x1c1e26,
    roughness: 0.28,
    metalness: 0.35,
    transparent: true,
    opacity: 0,
  });

  for (let r = 0; r < 8; r++) {
    for (let c = 0; c < 8; c++) {
      const isLight = (r + c) % 2 === 0;
      const tile = new THREE.Mesh(
        new THREE.BoxGeometry(sqSize * 0.96, 0.028, sqSize * 0.96),
        isLight ? whiteTileMat : blackTileMat
      );
      tile.position.set((c - 3.5) * sqSize, boardSurfaceY - 0.012, (r - 3.5) * sqSize);
      gridOverlayGroup.add(tile);
    }
  }

  // Crisp gold border + A-H / 1-8 coordinate decals around the board
  const borderFrame = new THREE.Mesh(
    new THREE.BoxGeometry(boardSpan + 0.24, 0.036, boardSpan + 0.24),
    altarRimMat
  );
  borderFrame.position.y = boardSurfaceY - 0.024;
  altarRevealGroup.add(borderFrame);

  const coordMats: THREE.MeshBasicMaterial[] = [];
  const makeCoordLabel = (txt: string, x: number, z: number) => {
    const cv = document.createElement('canvas');
    cv.width = 64;
    cv.height = 64;
    const cx = cv.getContext('2d')!;
    cx.fillStyle = '#f5d277';
    cx.font = 'bold 42px Georgia, serif';
    cx.textAlign = 'center';
    cx.textBaseline = 'middle';
    cx.fillText(txt, 32, 32);
    const mat = new THREE.MeshBasicMaterial({
      map: new THREE.CanvasTexture(cv),
      transparent: true,
      opacity: 0,
      side: THREE.DoubleSide,
    });
    coordMats.push(mat);
    const plane = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.18), mat);
    plane.rotation.x = -Math.PI * 0.5;
    plane.position.set(x, boardSurfaceY + 0.005, z);
    altarRevealGroup.add(plane);
  };
  const files = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'];
  for (let i = 0; i < 8; i++) {
    makeCoordLabel(files[i], (i - 3.5) * sqSize, boardSpan * 0.5 + 0.2);
    makeCoordLabel(String(8 - i), -boardSpan * 0.5 - 0.2, (i - 3.5) * sqSize);
  }

  root.add(altarRevealGroup);

  // Fallen casualty markers group (tactful bronze/gold banner spears & shields on ceasefire field)
  const fallenMarkersGroup = new THREE.Group();
  root.add(fallenMarkersGroup);

  const sunLight = new THREE.DirectionalLight(0xffd28c, 2.4);
  sunLight.position.set(6, 18, -36);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.set(1024, 1024);
  root.add(sunLight);

  const rimLight = new THREE.DirectionalLight(0xffebc2, 1.35);
  rimLight.position.set(-14, 12, 22);
  root.add(rimLight);

  const hemiLight = new THREE.HemisphereLight(0xf3bf7c, 0x2c2015, 0.85);
  root.add(hemiLight);

  torchSystem.finalizeParticles(4, 2);

  const showFallenMarkers = (whiteLosses: number, blackLosses: number) => {
    while (fallenMarkersGroup.children.length > 0) {
      fallenMarkersGroup.remove(fallenMarkersGroup.children[0]);
    }
    const markerGold = new THREE.MeshStandardMaterial({ color: 0xc29b46, roughness: 0.35, metalness: 0.8 });
    const markerCloth = new THREE.MeshStandardMaterial({ color: 0x3b2f24, roughness: 0.85 });

    const placeSide = (count: number, zSign: number) => {
      const capped = Math.min(8, Math.max(0, count));
      for (let i = 0; i < capped; i++) {
        const g = new THREE.Group();
        const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.35, 6), markerGold);
        spear.position.y = 0.66;
        spear.rotation.z = (i % 2 === 0 ? 1 : -1) * 0.14;
        g.add(spear);

        const shield = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.24, 0.05, 8), markerGold);
        shield.rotation.x = Math.PI * 0.35;
        shield.position.set(0.14, 0.12, 0.08);
        g.add(shield);

        const cloak = new THREE.Mesh(new THREE.PlaneGeometry(0.45, 0.28), markerCloth);
        cloak.rotation.x = -Math.PI * 0.5;
        cloak.position.set(-0.1, 0.02, 0);
        g.add(cloak);

        g.position.set(-4.6 + i * 1.32, -0.04, zSign * 4.4);
        fallenMarkersGroup.add(g);
      }
    };
    placeSide(whiteLosses, 1);
    placeSide(blackLosses, -1);
  };

  const setPhaseMix = (sunriseAmt: number, sunsetPeaceAmt: number, altarRevealAmt: number) => {
    const s = Math.max(0, Math.min(1, sunriseAmt));
    const p = Math.max(0, Math.min(1, sunsetPeaceAmt));
    const a = Math.max(0, Math.min(1, altarRevealAmt));

    // Sky & Sun elevation: dawn -> golden sunrise -> serene amber-violet ceasefire sunset
    const dawnColor = new THREE.Color(0x281e28);
    const sunriseColor = new THREE.Color(0x735036);
    const sunsetColor = new THREE.Color(0x52394a);
    skyMat.color.copy(dawnColor).lerp(sunriseColor, s).lerp(sunsetColor, p);

    sunDisc.position.y = THREE.MathUtils.lerp(5.5, 15.0, s) - p * 5.5;
    sunHalo.position.y = sunDisc.position.y;
    sunLight.position.y = Math.max(8, sunDisc.position.y + 4);
    sunLight.color.setHex(p > 0.3 ? 0xffbf7a : 0xffd796);
    sunLight.intensity = THREE.MathUtils.lerp(1.4, 2.7, s) * (1 - p * 0.18);

    const earthGold = new THREE.Color(0x4b3f2b);
    const obsidianFloor = new THREE.Color(0x14151b);
    groundMat.color.copy(earthGold).lerp(obsidianFloor, a);
    battleRingMat.opacity = (1 - a * 0.65) * 0.28;

    altarRevealGroup.visible = a > 0.02;
    // Smooth pedestal rise out of the earth as altarRevealAmt grows from 0 -> 1
    altarRevealGroup.position.y = THREE.MathUtils.lerp(-0.82, 0, Math.min(1, a * 1.15));
    altarBaseMat.opacity = a * 0.96;
    altarRimMat.opacity = a;
    whiteTileMat.opacity = a;
    blackTileMat.opacity = a;
    (runeRing.material as THREE.MeshBasicMaterial).opacity = a * 0.85;
    for (const cm of coordMats) {
      cm.opacity = a;
    }
  };

  setPhaseMix(0.85, 0, 0);

  return {
    root,
    torchSystem,
    sunLight,
    hemiLight,
    rimLight,
    sunDisc,
    sunHalo,
    groundMat,
    skyMat,
    altarRevealGroup,
    gridOverlayGroup,
    fallenMarkersGroup,
    banners,
    battalionFlanks,
    setPhaseMix,
    showFallenMarkers,
    update(dt: number, elapsed: number) {
      torchSystem.update(dt);
      for (const b of banners) {
        b.update(elapsed);
      }
      for (let i = 0; i < battalionFlanks.length; i++) {
        updateBattalionSoldier(battalionFlanks[i], elapsed, { alert: true });
      }
    },
  };
}
