import * as THREE from 'three';

export interface VictorianSconceMaterials {
  backplateBronzeMat: THREE.MeshStandardMaterial;
  verticalStemBronzeMat: THREE.MeshStandardMaterial;
  agedBrassArmMat: THREE.MeshStandardMaterial;
  champagneEngravingMat: THREE.MeshStandardMaterial;
  amberGlassMat: THREE.MeshPhysicalMaterial;
  filamentCoreMat: THREE.MeshBasicMaterial;
  contactShadowMat: THREE.MeshBasicMaterial;
  wallWashMat: THREE.MeshBasicMaterial;
  innerGlowMat: THREE.SpriteMaterial;
  dispose: () => void;
}

export interface VictorianSconceInstance {
  root: THREE.Group;
  pointLight?: THREE.PointLight;
  update: (elapsed: number, phaseOffset?: number) => void;
}

function createVictorianFloralPlateTextures(maxAniso: number) {
  const w = 256;
  const h = 512;

  const colorCanvas = document.createElement('canvas');
  colorCanvas.width = w;
  colorCanvas.height = h;
  const cCtx = colorCanvas.getContext('2d')!;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  // Base dark antique bronze patina
  cCtx.fillStyle = '#2c2015';
  cCtx.fillRect(0, 0, w, h);
  bCtx.fillStyle = '#363636';
  bCtx.fillRect(0, 0, w, h);
  rCtx.fillStyle = '#b4b4b4';
  rCtx.fillRect(0, 0, w, h);

  // Subtle radial patina sheen toward raised center
  const baseGrad = cCtx.createRadialGradient(w * 0.5, h * 0.5, 18, w * 0.5, h * 0.5, h * 0.48);
  baseGrad.addColorStop(0, '#4e3924');
  baseGrad.addColorStop(0.6, '#362718');
  baseGrad.addColorStop(1, '#21170e');
  cCtx.fillStyle = baseGrad;
  cCtx.fillRect(0, 0, w, h);

  // Fine cast-bronze micro-pitting patina
  let seed = 9187;
  const rand = () => {
    seed = (seed * 16807) % 2147483647;
    return (seed - 1) / 2147483646;
  };
  for (let i = 0; i < 1600; i++) {
    const px = rand() * w;
    const py = rand() * h;
    const pr = 0.7 + rand() * 2.1;
    const dark = rand() > 0.45;
    cCtx.fillStyle = dark ? 'rgba(20, 14, 9, 0.24)' : 'rgba(138, 108, 66, 0.14)';
    cCtx.beginPath();
    cCtx.arc(px, py, pr, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = dark ? 'rgba(25, 25, 25, 0.35)' : 'rgba(140, 140, 140, 0.22)';
    bCtx.beginPath();
    bCtx.arc(px, py, pr, 0, Math.PI * 2);
    bCtx.fill();
  }

  const cx = w * 0.5;
  const cy = h * 0.5;

  // Draw embossed oval frame + beaded border + Victorian acanthus & fleur-de-lis relief
  const drawOvalRing = (
    ctx: CanvasRenderingContext2D,
    rx: number,
    ry: number,
    stroke: string,
    lineW: number
  ) => {
    ctx.save();
    ctx.translate(cx, cy);
    ctx.scale(1, ry / rx);
    ctx.beginPath();
    ctx.arc(0, 0, rx, 0, Math.PI * 2);
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lineW;
    ctx.stroke();
    ctx.restore();
  };

  // Outer raised border & recessed channel
  drawOvalRing(cCtx, w * 0.44, h * 0.46, '#7a5d34', 10);
  drawOvalRing(cCtx, w * 0.41, h * 0.43, '#22180f', 4);
  drawOvalRing(cCtx, w * 0.385, h * 0.405, '#a88750', 3.5);

  drawOvalRing(bCtx, w * 0.44, h * 0.46, '#dfdfdf', 10);
  drawOvalRing(bCtx, w * 0.41, h * 0.43, '#1e1e1e', 4);
  drawOvalRing(bCtx, w * 0.385, h * 0.405, '#cccccc', 3.5);

  drawOvalRing(rCtx, w * 0.44, h * 0.46, '#585858', 10);
  drawOvalRing(rCtx, w * 0.385, h * 0.405, '#4e4e4e', 3.5);

  // Beaded pearl molding around inner oval
  const pearlCount = 36;
  for (let i = 0; i < pearlCount; i++) {
    const ang = (i / pearlCount) * Math.PI * 2;
    const px = cx + Math.cos(ang) * (w * 0.425);
    const py = cy + Math.sin(ang) * (h * 0.445);
    cCtx.fillStyle = '#9b7b48';
    cCtx.beginPath();
    cCtx.arc(px, py, 2.6, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = '#eaeaea';
    bCtx.beginPath();
    bCtx.arc(px, py, 2.6, 0, Math.PI * 2);
    bCtx.fill();
  }

  // Symmetrical Victorian floral & acanthus scrollwork along vertical centerline & four quadrants
  const drawScrollMotif = (signY: -1 | 1, signX: -1 | 1) => {
    const drawOn = (ctx: CanvasRenderingContext2D, color: string, lineW: number) => {
      ctx.save();
      ctx.translate(cx, cy);
      ctx.scale(signX, signY);
      ctx.strokeStyle = color;
      ctx.lineWidth = lineW;
      ctx.lineCap = 'round';

      // Primary sweeping acanthus vine
      ctx.beginPath();
      ctx.moveTo(4, 24);
      ctx.bezierCurveTo(38, 36, 62, 74, 48, 118);
      ctx.bezierCurveTo(38, 152, 16, 168, 6, 186);
      ctx.stroke();

      // Secondary inner curl spiral
      ctx.beginPath();
      ctx.moveTo(30, 62);
      ctx.bezierCurveTo(64, 54, 72, 92, 44, 102);
      ctx.bezierCurveTo(28, 108, 22, 90, 34, 84);
      ctx.stroke();

      // Upper petal leaf flare
      ctx.beginPath();
      ctx.moveTo(18, 134);
      ctx.bezierCurveTo(44, 130, 52, 158, 28, 170);
      ctx.stroke();

      ctx.restore();
    };

    drawOn(cCtx, '#8d6c3d', 4.5);
    drawOn(cCtx, '#bda066', 1.6);
    drawOn(bCtx, '#dcdcdc', 5.0);
    drawOn(rCtx, '#565656', 4.5);
  };

  for (const sy of [-1, 1] as const) {
    for (const sx of [-1, 1] as const) {
      drawScrollMotif(sy, sx);
    }
  }

  // Central embossed rosette medallion & vertical spine rib
  for (let p = 0; p < 8; p++) {
    const ang = (p / 8) * Math.PI * 2;
    const rx = cx + Math.cos(ang) * 20;
    const ry = cy + Math.sin(ang) * 20;
    cCtx.fillStyle = '#9c7b47';
    cCtx.beginPath();
    cCtx.ellipse(rx, ry, 10, 5, ang, 0, Math.PI * 2);
    cCtx.fill();

    bCtx.fillStyle = '#e0e0e0';
    bCtx.beginPath();
    bCtx.ellipse(rx, ry, 10, 5, ang, 0, Math.PI * 2);
    bCtx.fill();
  }

  const colorMap = new THREE.CanvasTexture(colorCanvas);
  colorMap.colorSpace = THREE.SRGBColorSpace;
  colorMap.anisotropy = maxAniso;

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.anisotropy = maxAniso;

  return { colorMap, bumpMap, roughnessMap };
}

function createFlutedAmberGlassTextures(maxAniso: number) {
  const w = 256;
  const h = 256;

  const bumpCanvas = document.createElement('canvas');
  bumpCanvas.width = w;
  bumpCanvas.height = h;
  const bCtx = bumpCanvas.getContext('2d')!;

  const roughCanvas = document.createElement('canvas');
  roughCanvas.width = w;
  roughCanvas.height = h;
  const rCtx = roughCanvas.getContext('2d')!;

  // 18 subtle vertical optic glass ribs for light refraction & highlight ribs
  const flutes = 18;
  for (let x = 0; x < w; x++) {
    const u = (x / w) * flutes * Math.PI * 2;
    const wave = 0.5 + 0.5 * Math.cos(u);
    const bv = Math.round(92 + wave * 140);
    const rv = Math.round(22 + (1 - wave) * 44);
    bCtx.fillStyle = `rgb(${bv},${bv},${bv})`;
    bCtx.fillRect(x, 0, 1, h);
    rCtx.fillStyle = `rgb(${rv},${rv},${rv})`;
    rCtx.fillRect(x, 0, 1, h);
  }

  // Subtle frosted amber gradient near base collar & tip
  const grad = rCtx.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, 'rgba(130,130,130,0.42)');
  grad.addColorStop(0.28, 'rgba(0,0,0,0)');
  grad.addColorStop(0.84, 'rgba(0,0,0,0)');
  grad.addColorStop(1, 'rgba(140,140,140,0.48)');
  rCtx.fillStyle = grad;
  rCtx.fillRect(0, 0, w, h);

  const bumpMap = new THREE.CanvasTexture(bumpCanvas);
  bumpMap.wrapS = THREE.RepeatWrapping;
  bumpMap.anisotropy = maxAniso;

  const roughnessMap = new THREE.CanvasTexture(roughCanvas);
  roughnessMap.wrapS = THREE.RepeatWrapping;
  roughnessMap.anisotropy = maxAniso;

  return { bumpMap, roughnessMap };
}

function createRadialAlphaTexture(innerColor: string, midColor: string, outerColor: string) {
  const size = 128;
  const canvas = document.createElement('canvas');
  canvas.width = size;
  canvas.height = size;
  const ctx = canvas.getContext('2d')!;
  const grad = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  grad.addColorStop(0, innerColor);
  grad.addColorStop(0.45, midColor);
  grad.addColorStop(1, outerColor);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

export function createVictorianSconceMaterials(maxAniso = 8): VictorianSconceMaterials {
  const plateTex = createVictorianFloralPlateTextures(maxAniso);
  const glassTex = createFlutedAmberGlassTextures(maxAniso);
  const contactTex = createRadialAlphaTexture(
    'rgba(4, 3, 2, 0.72)',
    'rgba(6, 4, 3, 0.34)',
    'rgba(0, 0, 0, 0)'
  );
  const wallWashTex = createRadialAlphaTexture(
    'rgba(255, 194, 102, 0.42)',
    'rgba(232, 148, 52, 0.16)',
    'rgba(0, 0, 0, 0)'
  );
  const innerGlowTex = createRadialAlphaTexture(
    'rgba(255, 244, 208, 0.95)',
    'rgba(255, 186, 78, 0.45)',
    'rgba(255, 140, 28, 0)'
  );

  // Dark antique bronze backplate with embossed Victorian floral pattern & patina roughness
  const backplateBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x563f2a,
    map: plateTex.colorMap,
    bumpMap: plateTex.bumpMap,
    bumpScale: 0.022,
    roughnessMap: plateTex.roughnessMap,
    roughness: 0.56,
    metalness: 0.86,
  });

  // Brushed antique bronze vertical stem & tulip holder
  const verticalStemBronzeMat = new THREE.MeshStandardMaterial({
    color: 0x5c442d,
    roughness: 0.38,
    metalness: 0.88,
  });

  // Aged brass decorative supporting arm & collars
  const agedBrassArmMat = new THREE.MeshStandardMaterial({
    color: 0x9c7b3e,
    roughness: 0.35,
    metalness: 0.90,
  });

  // Muted champagne gold engraved trim rings, beads & finials
  const champagneEngravingMat = new THREE.MeshStandardMaterial({
    color: 0xc4a46a,
    roughness: 0.28,
    metalness: 0.92,
  });

  // Translucent amber / honey-gold flame-shaped architectural glass shade
  const amberGlassMat = new THREE.MeshPhysicalMaterial({
    color: 0xeb9e34,
    emissive: 0xc96c14,
    emissiveIntensity: 0.44,
    bumpMap: glassTex.bumpMap,
    bumpScale: 0.008,
    roughnessMap: glassTex.roughnessMap,
    roughness: 0.14,
    metalness: 0.03,
    clearcoat: 1.0,
    clearcoatRoughness: 0.06,
    ior: 1.52,
    reflectivity: 0.92,
    sheen: 0.35,
    sheenColor: new THREE.Color(0xffd27c),
    transparent: true,
    opacity: 0.76,
    depthWrite: false,
    side: THREE.DoubleSide,
  });

  // 2400K warm white inner filament core inside the glass shade
  const filamentCoreMat = new THREE.MeshBasicMaterial({
    color: 0xffe4aa,
  });

  const contactShadowMat = new THREE.MeshBasicMaterial({
    map: contactTex,
    transparent: true,
    depthWrite: false,
  });

  const wallWashMat = new THREE.MeshBasicMaterial({
    map: wallWashTex,
    transparent: true,
    opacity: 0.55,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  const innerGlowMat = new THREE.SpriteMaterial({
    map: innerGlowTex,
    color: 0xffc66e,
    transparent: true,
    opacity: 0.42,
    blending: THREE.AdditiveBlending,
    depthWrite: false,
  });

  return {
    backplateBronzeMat,
    verticalStemBronzeMat,
    agedBrassArmMat,
    champagneEngravingMat,
    amberGlassMat,
    filamentCoreMat,
    contactShadowMat,
    wallWashMat,
    innerGlowMat,
    dispose: () => {
      plateTex.colorMap.dispose();
      plateTex.bumpMap.dispose();
      plateTex.roughnessMap.dispose();
      glassTex.bumpMap.dispose();
      glassTex.roughnessMap.dispose();
      contactTex.dispose();
      wallWashTex.dispose();
      innerGlowTex.dispose();
      backplateBronzeMat.dispose();
      verticalStemBronzeMat.dispose();
      agedBrassArmMat.dispose();
      champagneEngravingMat.dispose();
      amberGlassMat.dispose();
      filamentCoreMat.dispose();
      contactShadowMat.dispose();
      wallWashMat.dispose();
      innerGlowMat.dispose();
    },
  };
}

/**
 * Builds a single vertically oriented Victorian Antique Bronze Wall Sconce:
 * - Elongated oval embossed backplate (mounted at local Z = 0)
 * - Aged-brass decorative scroll support arm & brushed bronze vertical stem
 * - Engraved muted champagne-gold rings & ornamental joints
 * - Ornate tulip-shaped antique bronze holder
 * - Exactly ONE translucent amber/honey-gold flame-shaped glass shade with warm 2400K glow
 */
export function createVictorianWallSconce(
  mats: VictorianSconceMaterials,
  options: { scale?: number; withPointLight?: boolean; lightIntensity?: number } = {}
): VictorianSconceInstance {
  const scale = options.scale ?? 1.0;
  const root = new THREE.Group();
  root.name = 'VictorianAntiqueBronzeWallSconce';
  root.scale.setScalar(scale);

  // 1. Contact shadow behind the oval backplate & supporting arm (anchors fixture to masonry)
  const backContactShadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.56, 1.18),
    mats.contactShadowMat
  );
  backContactShadow.position.set(0, 0.0, 0.004);
  root.add(backContactShadow);

  // Subtle warm 2400K wall illumination gradient behind and above the amber shade
  const wallWash = new THREE.Mesh(
    new THREE.PlaneGeometry(1.75, 2.35),
    mats.wallWashMat
  );
  wallWash.position.set(0, 0.34, 0.006);
  root.add(wallWash);

  // 2. Elongated oval ornamental backplate (flush against wall at z = 0..0.036)
  const plateBodyGeo = new THREE.CylinderGeometry(0.185, 0.195, 0.032, 32);
  plateBodyGeo.rotateX(Math.PI / 2);
  plateBodyGeo.scale(1.0, 2.55, 1.0);
  const plateBody = new THREE.Mesh(plateBodyGeo, mats.backplateBronzeMat);
  plateBody.position.set(0, 0, 0.018);
  plateBody.castShadow = true;
  plateBody.receiveShadow = true;
  root.add(plateBody);

  // Raised cast-bronze outer molding border
  const outerRimGeo = new THREE.TorusGeometry(0.184, 0.016, 10, 40);
  outerRimGeo.scale(1.0, 2.55, 0.9);
  const outerRim = new THREE.Mesh(outerRimGeo, mats.verticalStemBronzeMat);
  outerRim.position.set(0, 0, 0.028);
  root.add(outerRim);

  // Fine muted champagne-gold inner engraved oval border
  const goldBeadGeo = new THREE.TorusGeometry(0.155, 0.007, 8, 36);
  goldBeadGeo.scale(1.0, 2.50, 0.9);
  const goldBead = new THREE.Mesh(goldBeadGeo, mats.champagneEngravingMat);
  goldBead.position.set(0, 0, 0.035);
  root.add(goldBead);

  // Top & bottom Victorian cast-bronze crown finials on the oval plate
  for (const sy of [-1, 1] as const) {
    const finialCollar = new THREE.Mesh(
      new THREE.CylinderGeometry(0.024, 0.032, 0.03, 12),
      mats.champagneEngravingMat
    );
    finialCollar.position.set(0, sy * 0.485, 0.024);
    root.add(finialCollar);

    const finialDrop = new THREE.Mesh(
      new THREE.ConeGeometry(0.022, 0.075, 12),
      mats.verticalStemBronzeMat
    );
    finialDrop.position.set(0, sy * 0.532, 0.024);
    if (sy < 0) finialDrop.rotation.z = Math.PI;
    root.add(finialDrop);
  }

  // Central embossed wall rosette boss where the support arm joins the backplate
  const bossBase = new THREE.Mesh(
    new THREE.CylinderGeometry(0.068, 0.086, 0.042, 20),
    mats.verticalStemBronzeMat
  );
  bossBase.rotation.x = Math.PI / 2;
  bossBase.position.set(0, -0.08, 0.046);
  root.add(bossBase);

  const bossRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.066, 0.009, 8, 24),
    mats.champagneEngravingMat
  );
  bossRing.position.set(0, -0.08, 0.066);
  root.add(bossRing);

  // 3. Supporting Structure: Horizontal decorative aged-brass arm + vertical stem + engraved joints
  const armCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, -0.08, 0.055),
    new THREE.Vector3(0, -0.145, 0.16),
    new THREE.Vector3(0, -0.165, 0.29),
    new THREE.Vector3(0, -0.11, 0.39),
  ]);
  const mainArm = new THREE.Mesh(
    new THREE.TubeGeometry(armCurve, 20, 0.021, 10, false),
    mats.agedBrassArmMat
  );
  mainArm.castShadow = true;
  root.add(mainArm);

  // Secondary upper aged-brass filigree S-scroll brace
  const upperScrollCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.11, 0.036),
    new THREE.Vector3(0, 0.06, 0.14),
    new THREE.Vector3(0, -0.04, 0.24),
    new THREE.Vector3(0, -0.13, 0.31),
  ]);
  const upperScroll = new THREE.Mesh(
    new THREE.TubeGeometry(upperScrollCurve, 18, 0.011, 8, false),
    mats.agedBrassArmMat
  );
  root.add(upperScroll);

  // Small ornamental upper scroll mount cap on backplate
  const upperMountCap = new THREE.Mesh(
    new THREE.SphereGeometry(0.026, 12, 10),
    mats.champagneEngravingMat
  );
  upperMountCap.position.set(0, 0.11, 0.04);
  root.add(upperMountCap);

  // Mid-arm engraved champagne-gold ornamental joint ring
  const midJointRing = new THREE.Mesh(
    new THREE.TorusGeometry(0.028, 0.009, 8, 18),
    mats.champagneEngravingMat
  );
  midJointRing.position.set(0, -0.155, 0.23);
  root.add(midJointRing);

  // Vertical Stem (turned cast antique bronze column rising at z = 0.39)
  const stemPoints: THREE.Vector2[] = [
    new THREE.Vector2(0.0, -0.26),
    new THREE.Vector2(0.018, -0.235), // lower acorn tip
    new THREE.Vector2(0.028, -0.19),
    new THREE.Vector2(0.018, -0.16),
    new THREE.Vector2(0.038, -0.11), // knuckle joint hub
    new THREE.Vector2(0.022, -0.07),
    new THREE.Vector2(0.026, -0.02),
    new THREE.Vector2(0.036, 0.02),
    new THREE.Vector2(0.024, 0.05),
    new THREE.Vector2(0.076, 0.075), // flared Victorian drip cup / bobeche
    new THREE.Vector2(0.088, 0.09),
    new THREE.Vector2(0.058, 0.095),
  ];
  const verticalStem = new THREE.Mesh(
    new THREE.LatheGeometry(stemPoints, 20),
    mats.verticalStemBronzeMat
  );
  verticalStem.position.set(0, 0, 0.39);
  verticalStem.castShadow = true;
  root.add(verticalStem);

  // Engraved champagne-gold rings on the vertical stem & bobeche lip
  for (const ry of [-0.11, -0.015, 0.088]) {
    const rad = ry > 0 ? 0.086 : ry < -0.05 ? 0.04 : 0.03;
    const stemRing = new THREE.Mesh(
      new THREE.TorusGeometry(rad, 0.007, 8, 22),
      mats.champagneEngravingMat
    );
    stemRing.rotation.x = Math.PI / 2;
    stemRing.position.set(0, ry, 0.39);
    root.add(stemRing);
  }

  // 4. Ornate Tulip-Shaped Antique Bronze Holder cradling the base of the glass shade
  const petalCount = 8;
  const petalCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0, 0.085, 0.048),
    new THREE.Vector3(0, 0.145, 0.082),
    new THREE.Vector3(0, 0.205, 0.096),
    new THREE.Vector3(0, 0.235, 0.088),
  ]);
  const petalBaseGeo = new THREE.TubeGeometry(petalCurve, 10, 0.009, 6, false);

  for (let i = 0; i < petalCount; i++) {
    const ang = (i / petalCount) * Math.PI * 2;
    const petalPivot = new THREE.Group();
    petalPivot.position.set(0, 0, 0.39);
    petalPivot.rotation.y = ang;

    const petalRib = new THREE.Mesh(
      petalBaseGeo,
      i % 2 === 0 ? mats.verticalStemBronzeMat : mats.agedBrassArmMat
    );
    petalPivot.add(petalRib);

    const petalTip = new THREE.Mesh(
      new THREE.SphereGeometry(0.012, 8, 6),
      mats.champagneEngravingMat
    );
    petalTip.position.set(0, 0.235, 0.088);
    petalPivot.add(petalTip);

    root.add(petalPivot);
  }

  // 5. Single Translucent Amber / Honey-Gold Flame-Shaped Glass Shade (replaces the 3 white candles)
  const flameShadeProfile: THREE.Vector2[] = [
    new THREE.Vector2(0.044, 0.095),
    new THREE.Vector2(0.068, 0.13),
    new THREE.Vector2(0.096, 0.185),
    new THREE.Vector2(0.114, 0.255),
    new THREE.Vector2(0.108, 0.335),
    new THREE.Vector2(0.084, 0.415),
    new THREE.Vector2(0.052, 0.485),
    new THREE.Vector2(0.022, 0.542),
    new THREE.Vector2(0.004, 0.578),
  ];
  const glassShade = new THREE.Mesh(
    new THREE.LatheGeometry(flameShadeProfile, 28),
    mats.amberGlassMat
  );
  glassShade.position.set(0, 0, 0.39);
  glassShade.renderOrder = 2;
  root.add(glassShade);

  // Gentle 2400K warm glowing architectural filament bulb centered inside the translucent glass
  const filamentGeo = new THREE.SphereGeometry(0.032, 14, 12);
  filamentGeo.scale(0.85, 1.85, 0.85);
  const filamentCore = new THREE.Mesh(filamentGeo, mats.filamentCoreMat);
  filamentCore.position.set(0, 0.265, 0.39);
  root.add(filamentCore);

  // Soft interior warm light diffusion sprite inside the shade (no oversized fire effect)
  const innerGlow = new THREE.Sprite(mats.innerGlowMat);
  innerGlow.position.set(0, 0.285, 0.39);
  innerGlow.scale.set(0.32, 0.46, 1);
  root.add(innerGlow);

  // Optional subtle 2400K local point light on hero wall piers for genuine stone & bronze highlights
  let pointLight: THREE.PointLight | undefined;
  const baseLightIntensity = options.lightIntensity ?? 2.35;
  if (options.withPointLight) {
    pointLight = new THREE.PointLight(0xffbd66, baseLightIntensity, 9.2, 1.85);
    pointLight.position.set(0, 0.28, 0.48);
    pointLight.userData.baseIntensity = baseLightIntensity;
    root.add(pointLight);
  }

  const update = (elapsed: number, phaseOffset = 0) => {
    const breath =
      1 +
      Math.sin(elapsed * 2.4 + phaseOffset) * 0.035 +
      Math.cos(elapsed * 4.1 + phaseOffset * 1.7) * 0.018;
    innerGlow.scale.set(0.32 * breath, 0.46 * breath, 1);
    if (pointLight) {
      const base = pointLight.userData.baseIntensity ?? baseLightIntensity;
      pointLight.intensity = base * breath;
    }
  };

  return {
    root,
    pointLight,
    update,
  };
}
