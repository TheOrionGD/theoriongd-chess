import * as THREE from 'three';

/**
 * High-contrast, readable canvas parchment texture for the War Declaration Scroll (Scene 01)
 */
function addAgedParchmentWeathering(ctx: CanvasRenderingContext2D, w: number, h: number, seedBase = 41) {
  // Warm parchment stains, watermarks & subtle soot edges
  for (let i = 0; i < 18; i++) {
    const x = ((i * 211 + seedBase * 37) % (w - 80)) + 40;
    const y = ((i * 317 + seedBase * 53) % (h - 80)) + 40;
    const r = 24 + ((i * 19) % 58);
    const rg = ctx.createRadialGradient(x, y, 2, x, y, r);
    rg.addColorStop(0, 'rgba(92, 60, 24, 0.10)');
    rg.addColorStop(0.65, 'rgba(116, 78, 34, 0.05)');
    rg.addColorStop(1, 'rgba(116, 78, 34, 0)');
    ctx.fillStyle = rg;
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
  }
  // Subtle fiber grain
  for (let i = 0; i < 420; i++) {
    const x = (i * 173 + seedBase) % w;
    const y = (i * 293 + seedBase) % h;
    ctx.fillStyle = i % 2 === 0 ? 'rgba(104, 68, 26, 0.055)' : 'rgba(248, 238, 210, 0.06)';
    ctx.fillRect(x, y, 20 + (i % 40), 1.8);
  }
  // Darkened perimeter edge burnish
  const edgeGrad = ctx.createRadialGradient(w * 0.5, h * 0.5, w * 0.28, w * 0.5, h * 0.5, Math.max(w, h) * 0.72);
  edgeGrad.addColorStop(0, 'rgba(0,0,0,0)');
  edgeGrad.addColorStop(1, 'rgba(48, 29, 12, 0.28)');
  ctx.fillStyle = edgeGrad;
  ctx.fillRect(0, 0, w, h);
}

function createWarScrollParchmentTexture(maxAniso = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 1024;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 768, 1024);
  grad.addColorStop(0, '#ecdbb2');
  grad.addColorStop(0.5, '#dec48d');
  grad.addColorStop(1, '#c5a566');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 1024);

  addAgedParchmentWeathering(ctx, 768, 1024, 17);

  // Horizontal fold creases
  ctx.strokeStyle = 'rgba(84, 56, 24, 0.16)';
  ctx.lineWidth = 2;
  for (const fy of [310, 620]) {
    ctx.beginPath();
    ctx.moveTo(28, fy);
    ctx.lineTo(740, fy);
    ctx.stroke();
  }

  // Ornate royal tarnished bronze border
  ctx.strokeStyle = '#5c3c16';
  ctx.lineWidth = 10;
  ctx.strokeRect(38, 42, 692, 940);
  ctx.strokeStyle = '#8b6828';
  ctx.lineWidth = 3;
  ctx.strokeRect(54, 58, 660, 908);

  // Royal TØG Crest Header
  ctx.textAlign = 'center';
  ctx.fillStyle = '#6c1618';
  ctx.font = "bold 42px 'Cinzel', Georgia, 'Times New Roman', serif";
  ctx.fillText('EDICTUM BELLI', 384, 148);

  ctx.fillStyle = '#38220d';
  ctx.font = "600 22px 'Cinzel', Georgia, 'Times New Roman', serif";
  ctx.fillText('DECLARATIO REGIA CORONAE', 384, 194);

  // Decorative divider
  ctx.strokeStyle = '#6c1618';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(150, 224);
  ctx.lineTo(618, 224);
  ctx.stroke();

  // Legible Latin proclamation lines
  const lines = [
    'AD CORONAM SUPREMAM,',
    '',
    'REGNUM NOSTRUM BELLO PETITUR.',
    'FINES NOSTROS DEFENDEMUS.',
    '',
    'Ex antiquo foedere ferri, omnis',
    'pax hac aurora dissolvitur.',
    '',
    'Para vexilla tua ad bellum.',
  ];
  ctx.textAlign = 'center';
  ctx.fillStyle = '#241508';
  ctx.font = "italic 27px Georgia, 'Times New Roman', serif";
  lines.forEach((line, idx) => {
    if (line) ctx.fillText(line, 384, 294 + idx * 48);
  });

  // Crimson wax stamp emblem at bottom of parchment
  ctx.fillStyle = '#7e1419';
  ctx.beginPath();
  ctx.arc(384, 838, 60, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b99344';
  ctx.lineWidth = 4;
  ctx.stroke();

  ctx.fillStyle = '#efe0b4';
  ctx.font = "bold 26px 'Cinzel', Georgia, 'Times New Roman', serif";
  ctx.fillText('TØG', 384, 848);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * High-contrast Latin parchment texture for the Pigeon Message (distinct from Royal Scroll).
 * Supports both Spy's Intelligence Report and King's Recall Reply in coherent Latin.
 */
function createPigeonLetterTexture(variant: 'spy_report' | 'king_reply', maxAniso = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 768, 512);
  grad.addColorStop(0, '#eee0ba');
  grad.addColorStop(1, '#d1b57e');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 512);

  addAgedParchmentWeathering(ctx, 768, 512, variant === 'spy_report' ? 73 : 109);

  // Fold crease lines across letter
  ctx.strokeStyle = 'rgba(94, 68, 34, 0.28)';
  ctx.lineWidth = 3;
  ctx.beginPath();
  ctx.moveTo(0, 256);
  ctx.lineTo(768, 256);
  ctx.moveTo(384, 0);
  ctx.lineTo(384, 512);
  ctx.stroke();

  ctx.strokeStyle = '#62421b';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 720, 464);

  ctx.textAlign = 'center';
  if (variant === 'spy_report') {
    ctx.fillStyle = '#73161b';
    ctx.font = "bold 30px 'Cinzel', Georgia, 'Times New Roman', serif";
    ctx.fillText('NUNTIUS OCCULTUS', 384, 84);

    ctx.fillStyle = '#23160a';
    ctx.font = "600 25px Georgia, 'Times New Roman', serif";
    const rows = [
      'Hostium legiones ad vadum orientem',
      'sub umbra noctis conveniunt.',
      'Consilium belli iam apertum est.',
      '',
      'EXERCITUS AD FINES PROCEDAT.',
      'REGNUM DEFENDITE.',
    ];
    rows.forEach((r, idx) => {
      if (r) ctx.fillText(r, 384, 148 + idx * 46);
    });

    ctx.fillStyle = '#7c1419';
    ctx.beginPath();
    ctx.arc(646, 422, 36, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b68f40';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#efe0b4';
    ctx.font = "bold 18px 'Cinzel', Georgia, serif";
    ctx.fillText('TØG', 646, 429);
  } else {
    ctx.fillStyle = '#684516';
    ctx.font = "bold 28px 'Cinzel', Georgia, 'Times New Roman', serif";
    ctx.fillText('SIGILLUM REGIUM · MANDATUM', 384, 88);

    ctx.fillStyle = '#1d1208';
    ctx.font = "bold 29px Georgia, 'Times New Roman', serif";
    const rows = [
      '“REDE AD CORONAM.',
      'MUNUS TUUM PERFECTUM EST.',
      'TUTO REDI.”',
    ];
    rows.forEach((r, idx) => {
      ctx.fillText(r, 384, 182 + idx * 56);
    });

    ctx.fillStyle = '#7c1419';
    ctx.beginPath();
    ctx.arc(620, 405, 42, 0, Math.PI * 2);
    ctx.fill();
    ctx.strokeStyle = '#b89244';
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.fillStyle = '#efe0b4';
    ctx.font = "bold 18px 'Cinzel', Georgia, serif";
    ctx.fillText('CORONA', 620, 412);
  }

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

/**
 * Latin Ceasefire / Peace Proclamation parchment texture
 */
export function createCeasefireScrollTexture(maxAniso = 8): THREE.CanvasTexture {
  const canvas = document.createElement('canvas');
  canvas.width = 768;
  canvas.height = 512;
  const ctx = canvas.getContext('2d')!;

  const grad = ctx.createLinearGradient(0, 0, 768, 512);
  grad.addColorStop(0, '#eee1be');
  grad.addColorStop(1, '#cfb37c');
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 768, 512);

  addAgedParchmentWeathering(ctx, 768, 512, 131);

  ctx.strokeStyle = '#62421b';
  ctx.lineWidth = 6;
  ctx.strokeRect(24, 24, 720, 464);

  ctx.textAlign = 'center';
  ctx.fillStyle = '#6a4918';
  ctx.font = "bold 30px 'Cinzel', Georgia, 'Times New Roman', serif";
  ctx.fillText('PACTUM INDUTIARUM', 384, 96);

  ctx.fillStyle = '#221509';
  ctx.font = "bold 28px Georgia, 'Times New Roman', serif";
  ctx.fillText('INDUTIAE INTER REGNA', 384, 210);
  ctx.fillText('CONSTITUANTUR.', 384, 266);

  ctx.fillStyle = '#7c1419';
  ctx.beginPath();
  ctx.arc(384, 385, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = '#b89244';
  ctx.lineWidth = 3;
  ctx.stroke();
  ctx.fillStyle = '#efe0b4';
  ctx.font = "bold 19px 'Cinzel', Georgia, serif";
  ctx.fillText('PAX', 384, 392);

  const tex = new THREE.CanvasTexture(canvas);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = maxAniso;
  return tex;
}

export interface RoyalWarScrollRig {
  root: THREE.Group;
  rolledGroup: THREE.Group;
  unrolledGroup: THREE.Group;
  sealMesh: THREE.Mesh;
  topRoller: THREE.Mesh;
  bottomRoller: THREE.Mesh;
  sheetMesh: THREE.Mesh;
}

/**
 * Upgraded animated War Declaration Scroll rig.
 * Smoothly animates between a sealed cylinder (`unfold=0`) and an open readable scroll (`unfold=1`)
 * with zero sudden pop and crisp close-up readability.
 */
export function createAnimatedWarScroll(maxAniso = 8): RoyalWarScrollRig {
  const root = new THREE.Group();
  root.name = 'WarDeclarationScroll';

  const parchmentMat = new THREE.MeshStandardMaterial({
    map: createWarScrollParchmentTexture(maxAniso),
    color: 0xffffff,
    roughness: 0.72,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const rolledPaperMat = new THREE.MeshStandardMaterial({
    color: 0xe6d2a2,
    roughness: 0.75,
    metalness: 0.04,
  });

  const rollerGoldMat = new THREE.MeshStandardMaterial({
    color: 0xd9b552,
    roughness: 0.28,
    metalness: 0.88,
  });

  const ribbonMat = new THREE.MeshStandardMaterial({
    color: 0x8f141b,
    roughness: 0.55,
    metalness: 0.08,
  });

  // Rolled cylinder group (visible when unfold < 0.35, shrinks seamlessly as parchment unrolls)
  const rolledGroup = new THREE.Group();
  const rolledBody = new THREE.Mesh(new THREE.CylinderGeometry(0.048, 0.048, 0.44, 18), rolledPaperMat);
  rolledBody.rotation.z = Math.PI * 0.5;
  rolledBody.castShadow = true;
  rolledGroup.add(rolledBody);

  for (const sx of [-0.23, 0.23]) {
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.056, 0.045, 16), rollerGoldMat);
    cap.rotation.z = Math.PI * 0.5;
    cap.position.x = sx;
    rolledGroup.add(cap);
  }

  const ribbonBand = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.052, 0.055, 18), ribbonMat);
  ribbonBand.rotation.z = Math.PI * 0.5;
  rolledGroup.add(ribbonBand);

  const sealMesh = new THREE.Mesh(new THREE.CylinderGeometry(0.046, 0.046, 0.018, 18), ribbonMat);
  sealMesh.rotation.x = Math.PI * 0.5;
  sealMesh.position.set(0, 0, 0.054);
  rolledGroup.add(sealMesh);
  root.add(rolledGroup);

  // Unrolled readable parchment group
  const unrolledGroup = new THREE.Group();
  const sheetGeo = new THREE.PlaneGeometry(0.44, 0.56, 10, 14);
  const posAttr = sheetGeo.attributes.position as THREE.BufferAttribute;
  for (let i = 0; i < posAttr.count; i++) {
    const y = posAttr.getY(i);
    // Gentle outward curve at top/bottom scroll curls
    const zCurve = Math.sin((y / 0.56 + 0.5) * Math.PI) * 0.025;
    posAttr.setZ(i, zCurve);
  }
  sheetGeo.computeVertexNormals();

  const sheetMesh = new THREE.Mesh(sheetGeo, parchmentMat);
  sheetMesh.castShadow = true;
  unrolledGroup.add(sheetMesh);

  const topRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.50, 14), rollerGoldMat);
  topRoller.rotation.z = Math.PI * 0.5;
  topRoller.position.set(0, 0.28, 0.01);
  unrolledGroup.add(topRoller);

  const bottomRoller = new THREE.Mesh(new THREE.CylinderGeometry(0.024, 0.024, 0.50, 14), rollerGoldMat);
  bottomRoller.rotation.z = Math.PI * 0.5;
  bottomRoller.position.set(0, -0.28, 0.01);
  unrolledGroup.add(bottomRoller);

  unrolledGroup.visible = false;
  root.add(unrolledGroup);

  return {
    root,
    rolledGroup,
    unrolledGroup,
    sealMesh,
    topRoller,
    bottomRoller,
    sheetMesh,
  };
}

/**
 * Smoothly sets war scroll unroll progress [0 = tightly rolled & sealed, 1 = fully open].
 */
export function setWarScrollUnfold(scroll: RoyalWarScrollRig, unfold: number, sealBroken = false): void {
  const u = Math.max(0, Math.min(1, unfold));
  scroll.sealMesh.visible = !sealBroken && u < 0.25;

  if (u <= 0.05) {
    scroll.rolledGroup.visible = true;
    scroll.rolledGroup.scale.setScalar(1.0);
    scroll.unrolledGroup.visible = false;
    return;
  }

  if (u < 0.35) {
    const blend = (u - 0.05) / 0.30;
    scroll.rolledGroup.visible = true;
    scroll.rolledGroup.scale.set(1, 1 - blend * 0.72, 1 - blend * 0.72);
    scroll.unrolledGroup.visible = true;
    scroll.unrolledGroup.scale.set(1, Math.max(0.08, blend * 0.35), 1);
  } else {
    scroll.rolledGroup.visible = false;
    scroll.unrolledGroup.visible = true;
    const sheetScaleY = 0.35 + ((u - 0.35) / 0.65) * 0.65;
    scroll.unrolledGroup.scale.set(1, sheetScaleY, 1);
  }
}

export interface PigeonMessageRig {
  root: THREE.Group;
  openSheet: THREE.Mesh;
  foldedLeft: THREE.Mesh;
  foldedRight: THREE.Mesh;
  capsuleGroup: THREE.Group;
  quillGroup: THREE.Group;
}

/**
 * Distinct Pigeon Message prop (Spy's field cipher OR King's reply letter).
 * Visually supports open writing with a quill, folding into a packet, and compact leg capsule.
 */
export function createPigeonMessageRig(
  variant: 'spy_report' | 'king_reply',
  maxAniso = 8
): PigeonMessageRig {
  const root = new THREE.Group();
  root.name = `PigeonMessage_${variant}`;

  const letterMat = new THREE.MeshStandardMaterial({
    map: createPigeonLetterTexture(variant, maxAniso),
    color: 0xffffff,
    roughness: 0.74,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  const openSheet = new THREE.Mesh(new THREE.PlaneGeometry(0.36, 0.24), letterMat);
  openSheet.castShadow = true;
  root.add(openSheet);

  const foldMat = new THREE.MeshStandardMaterial({
    color: 0xe8d7ab,
    roughness: 0.75,
    metalness: 0.04,
    side: THREE.DoubleSide,
  });

  // Animated folding flaps so the letter visually folds in half
  const foldedLeft = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.24), foldMat);
  foldedLeft.position.set(-0.09, 0, 0.002);
  foldedLeft.visible = false;
  root.add(foldedLeft);

  const foldedRight = new THREE.Mesh(new THREE.PlaneGeometry(0.18, 0.24), foldMat);
  foldedRight.position.set(0.09, 0, 0.002);
  foldedRight.visible = false;
  root.add(foldedRight);

  // Rolled tiny capsule tied with crimson/gold cord for pigeon leg attachment
  const capsuleGroup = new THREE.Group();
  const capPaper = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.12, 12), foldMat);
  capPaper.rotation.z = Math.PI * 0.5;
  capsuleGroup.add(capPaper);
  const cord = new THREE.Mesh(
    new THREE.CylinderGeometry(0.025, 0.025, 0.024, 12),
    new THREE.MeshStandardMaterial({ color: variant === 'king_reply' ? 0xd4af37 : 0x8c161d, roughness: 0.5 })
  );
  cord.rotation.z = Math.PI * 0.5;
  capsuleGroup.add(cord);
  capsuleGroup.visible = false;
  root.add(capsuleGroup);

  // Feathered quill used during writing beats
  const quillGroup = new THREE.Group();
  const quillShaft = new THREE.Mesh(
    new THREE.CylinderGeometry(0.004, 0.009, 0.24, 8),
    new THREE.MeshStandardMaterial({ color: 0xf4efe2, roughness: 0.45 })
  );
  quillShaft.position.y = 0.12;
  quillGroup.add(quillShaft);
  const quillPlume = new THREE.Mesh(
    new THREE.PlaneGeometry(0.055, 0.16),
    new THREE.MeshStandardMaterial({ color: 0xfaf7ee, side: THREE.DoubleSide, roughness: 0.65 })
  );
  quillPlume.position.set(0.012, 0.15, 0);
  quillPlume.rotation.z = -0.14;
  quillGroup.add(quillPlume);
  quillGroup.rotation.z = -0.45;
  quillGroup.rotation.x = 0.25;
  quillGroup.visible = false;
  root.add(quillGroup);

  return {
    root,
    openSheet,
    foldedLeft,
    foldedRight,
    capsuleGroup,
    quillGroup,
  };
}

/**
 * Sets pigeon message mode:
 * - mode 'writing': open flat sheet + animated quill scribbling across lines
 * - mode 'folding': sheet folds visibly (foldP 0..1) into compact packet/capsule
 * - mode 'capsule': compact cylinder ready for pigeon leg attachment
 */
export function updatePigeonMessageState(
  msg: PigeonMessageRig,
  mode: 'writing' | 'open' | 'folding' | 'capsule',
  progress: number,
  time: number
): void {
  const p = Math.max(0, Math.min(1, progress));
  if (mode === 'writing') {
    msg.openSheet.visible = true;
    msg.openSheet.scale.set(1, 1, 1);
    msg.foldedLeft.visible = false;
    msg.foldedRight.visible = false;
    msg.capsuleGroup.visible = false;
    msg.quillGroup.visible = true;
    // Animate quill writing back and forth across parchment lines
    const lineIdx = Math.floor(p * 3.99);
    const lineProg = (p * 4) % 1;
    msg.quillGroup.position.set(
      THREE.MathUtils.lerp(-0.11, 0.11, lineProg),
      THREE.MathUtils.lerp(0.05, -0.06, lineIdx / 3),
      0.015 + Math.sin(time * 22) * 0.004
    );
    msg.quillGroup.rotation.z = -0.42 + Math.sin(time * 18) * 0.08;
    return;
  }

  msg.quillGroup.visible = false;
  if (mode === 'open') {
    msg.openSheet.visible = true;
    msg.openSheet.scale.set(1, 1, 1);
    msg.foldedLeft.visible = false;
    msg.foldedRight.visible = false;
    msg.capsuleGroup.visible = false;
    return;
  }

  if (mode === 'folding') {
    if (p < 0.72) {
      const f = p / 0.72;
      msg.openSheet.visible = false;
      msg.foldedLeft.visible = true;
      msg.foldedRight.visible = true;
      msg.capsuleGroup.visible = false;
      msg.foldedLeft.rotation.y = f * Math.PI * 0.48;
      msg.foldedRight.rotation.y = -f * Math.PI * 0.48;
      msg.foldedLeft.position.x = THREE.MathUtils.lerp(-0.09, -0.02, f);
      msg.foldedRight.position.x = THREE.MathUtils.lerp(0.09, 0.02, f);
    } else {
      msg.openSheet.visible = false;
      msg.foldedLeft.visible = false;
      msg.foldedRight.visible = false;
      msg.capsuleGroup.visible = true;
      const s = 0.8 + ((p - 0.72) / 0.28) * 0.2;
      msg.capsuleGroup.scale.setScalar(s);
    }
    return;
  }

  // capsule
  msg.openSheet.visible = false;
  msg.foldedLeft.visible = false;
  msg.foldedRight.visible = false;
  msg.capsuleGroup.visible = true;
  msg.capsuleGroup.scale.setScalar(1);
}

export interface CarrierPigeonRig {
  root: THREE.Group;
  bodyGroup: THREE.Group;
  wingLeft: THREE.Group;
  wingRight: THREE.Group;
  wingTipLeft: THREE.Group;
  wingTipRight: THREE.Group;
  tailFan: THREE.Group;
  headGroup: THREE.Group;
  legAttachAnchor: THREE.Group;
  legBandMesh: THREE.Mesh;
}

interface PigeonTextureCache {
  bodyTex: THREE.CanvasTexture;
  wingTex: THREE.CanvasTexture;
  tailTex: THREE.CanvasTexture;
}

let cachedPigeonTextures: PigeonTextureCache | null = null;

function getPigeonTextures(maxAniso = 8): PigeonTextureCache {
  if (cachedPigeonTextures) return cachedPigeonTextures;

  // 1. Body & Neck Iridescent Dove Plumage
  const bodyCanvas = document.createElement('canvas');
  bodyCanvas.width = 256;
  bodyCanvas.height = 256;
  const bCtx = bodyCanvas.getContext('2d')!;
  const bodyGrad = bCtx.createLinearGradient(0, 0, 0, 256);
  bodyGrad.addColorStop(0, '#c6cdd6');
  bodyGrad.addColorStop(0.28, '#dfe4eb'); // Pale silver-dove breast
  bodyGrad.addColorStop(0.55, '#9ea8b6'); // Soft slate torso
  bodyGrad.addColorStop(0.82, '#5a6676'); // Deep slate rump
  bodyGrad.addColorStop(1, '#363d4a');
  bCtx.fillStyle = bodyGrad;
  bCtx.fillRect(0, 0, 256, 256);

  // Iridescent emerald/amethyst neck collar band (signature rock-dove neck sheen)
  const neckGrad = bCtx.createLinearGradient(0, 32, 256, 92);
  neckGrad.addColorStop(0, 'rgba(72, 138, 118, 0.42)');
  neckGrad.addColorStop(0.5, 'rgba(132, 86, 146, 0.48)');
  neckGrad.addColorStop(1, 'rgba(76, 142, 122, 0.42)');
  bCtx.fillStyle = neckGrad;
  bCtx.fillRect(0, 42, 256, 36);

  // Subtle overlapping feather barbule scallops
  bCtx.strokeStyle = 'rgba(255, 255, 255, 0.16)';
  bCtx.lineWidth = 1.2;
  for (let row = 0; row < 18; row++) {
    const y = 24 + row * 12;
    const offset = (row % 2) * 14;
    for (let x = -14 + offset; x < 270; x += 28) {
      bCtx.beginPath();
      bCtx.arc(x, y, 13, 0.18 * Math.PI, 0.82 * Math.PI);
      bCtx.stroke();
    }
  }

  const bodyTex = new THREE.CanvasTexture(bodyCanvas);
  bodyTex.colorSpace = THREE.SRGBColorSpace;
  bodyTex.anisotropy = maxAniso;

  // 2. Wing Feather Bar & Vane Texture with Double Dark Wingbars
  const wingCanvas = document.createElement('canvas');
  wingCanvas.width = 256;
  wingCanvas.height = 256;
  const wCtx = wingCanvas.getContext('2d')!;
  const wGrad = wCtx.createLinearGradient(0, 0, 256, 0);
  wGrad.addColorStop(0, '#cfd5de');
  wGrad.addColorStop(0.45, '#9ea7b4');
  wGrad.addColorStop(0.75, '#4c5461');
  wGrad.addColorStop(1, '#262b35');
  wCtx.fillStyle = wGrad;
  wCtx.fillRect(0, 0, 256, 256);

  // Signature twin charcoal wingbars across coverts
  wCtx.fillStyle = 'rgba(28, 32, 42, 0.85)';
  wCtx.fillRect(68, 0, 20, 256);
  wCtx.fillRect(108, 0, 22, 256);

  // Individual feather quill shafts & vane striations
  for (let i = 0; i < 12; i++) {
    const y = (i + 0.5) * (256 / 12);
    wCtx.strokeStyle = 'rgba(244, 246, 250, 0.55)';
    wCtx.lineWidth = 1.6;
    wCtx.beginPath();
    wCtx.moveTo(0, y);
    wCtx.lineTo(252, y + (i - 5.5) * 1.4);
    wCtx.stroke();

    wCtx.strokeStyle = 'rgba(22, 26, 34, 0.45)';
    wCtx.lineWidth = 1.1;
    wCtx.beginPath();
    wCtx.moveTo(10, y + 10);
    wCtx.lineTo(256, y + 10);
    wCtx.stroke();
  }

  const wingTex = new THREE.CanvasTexture(wingCanvas);
  wingTex.colorSpace = THREE.SRGBColorSpace;
  wingTex.anisotropy = maxAniso;

  // 3. Tail Plume Texture with Dark Terminal Band
  const tailCanvas = document.createElement('canvas');
  tailCanvas.width = 128;
  tailCanvas.height = 256;
  const tCtx = tailCanvas.getContext('2d')!;
  const tGrad = tCtx.createLinearGradient(0, 0, 0, 256);
  tGrad.addColorStop(0, '#6a7484');
  tGrad.addColorStop(0.66, '#7a8392');
  tGrad.addColorStop(0.74, '#242933'); // Dark subterminal tail bar
  tGrad.addColorStop(0.92, '#222630');
  tGrad.addColorStop(1, '#d8dde6'); // Crisp pale outer tip edge
  tCtx.fillStyle = tGrad;
  tCtx.fillRect(0, 0, 128, 256);

  // Center rachis shaft
  tCtx.strokeStyle = 'rgba(235, 238, 245, 0.5)';
  tCtx.lineWidth = 2;
  tCtx.beginPath();
  tCtx.moveTo(64, 0);
  tCtx.lineTo(64, 252);
  tCtx.stroke();

  const tailTex = new THREE.CanvasTexture(tailCanvas);
  tailTex.colorSpace = THREE.SRGBColorSpace;
  tailTex.anisotropy = maxAniso;

  cachedPigeonTextures = { bodyTex, wingTex, tailTex };
  return cachedPigeonTextures;
}

/**
 * Articulated multi-part 3D Carrier Pigeon rig with sculpted aerodynamic fuselage,
 * iridescent neck plumage, layered primary/secondary wings with wrist-lag flexion,
 * fanned tail rectrices, detailed head/cere/eyes, jointed clawed legs, and brass leg clasp.
 */
export function createCarrierPigeonRig(): CarrierPigeonRig {
  const root = new THREE.Group();
  root.name = 'CarrierPigeon';

  const { bodyTex, wingTex, tailTex } = getPigeonTextures(8);

  const plumageMat = new THREE.MeshPhysicalMaterial({
    map: bodyTex,
    color: 0xffffff,
    roughness: 0.58,
    metalness: 0.06,
    sheen: 0.85,
    sheenColor: new THREE.Color(0x9be6d2),
    sheenRoughness: 0.35,
  });

  const wingFeatherMat = new THREE.MeshPhysicalMaterial({
    map: wingTex,
    color: 0xffffff,
    roughness: 0.55,
    metalness: 0.08,
    sheen: 0.45,
    sheenColor: new THREE.Color(0xd2dcf0),
    side: THREE.DoubleSide,
  });

  const tailFeatherMat = new THREE.MeshStandardMaterial({
    map: tailTex,
    color: 0xffffff,
    roughness: 0.62,
    metalness: 0.06,
    side: THREE.DoubleSide,
  });

  const beakMat = new THREE.MeshStandardMaterial({
    color: 0x2a231e,
    roughness: 0.34,
    metalness: 0.14,
  });
  const cereMat = new THREE.MeshStandardMaterial({
    color: 0xe6d6cb,
    roughness: 0.65,
  });
  const eyeMat = new THREE.MeshPhysicalMaterial({
    color: 0x090a0d,
    roughness: 0.08,
    metalness: 0.05,
    clearcoat: 1.0,
    clearcoatRoughness: 0.05,
  });
  const irisMat = new THREE.MeshBasicMaterial({ color: 0xe58d2e });
  const legMat = new THREE.MeshStandardMaterial({
    color: 0xc25b50,
    roughness: 0.52,
    metalness: 0.04,
  });
  const talonMat = new THREE.MeshStandardMaterial({ color: 0x26201c, roughness: 0.42 });
  const goldBandMat = new THREE.MeshStandardMaterial({
    color: 0xe2bc58,
    roughness: 0.22,
    metalness: 0.92,
  });

  const bodyGroup = new THREE.Group();
  root.add(bodyGroup);

  // 1. Aerodynamic Lathe Torso (from rump z=-0.16 to chest z=+0.15)
  const torsoPts = [
    new THREE.Vector2(0.001, -0.175),
    new THREE.Vector2(0.036, -0.14),
    new THREE.Vector2(0.068, -0.085),
    new THREE.Vector2(0.096, -0.01),
    new THREE.Vector2(0.104, 0.055),
    new THREE.Vector2(0.092, 0.115),
    new THREE.Vector2(0.064, 0.155),
    new THREE.Vector2(0.001, 0.172),
  ];
  const torsoGeo = new THREE.LatheGeometry(torsoPts, 18);
  torsoGeo.rotateX(Math.PI * 0.5);
  torsoGeo.scale(0.92, 0.86, 1.0);
  const torso = new THREE.Mesh(torsoGeo, plumageMat);
  torso.castShadow = true;
  bodyGroup.add(torso);

  // 2. Iridescent Neck & Crop Collar
  const neckPts = [
    new THREE.Vector2(0.066, 0.0),
    new THREE.Vector2(0.072, 0.032),
    new THREE.Vector2(0.056, 0.078),
    new THREE.Vector2(0.046, 0.108),
  ];
  const neck = new THREE.Mesh(new THREE.LatheGeometry(neckPts, 14), plumageMat);
  neck.position.set(0, 0.045, 0.105);
  neck.rotation.x = 0.36;
  neck.castShadow = true;
  bodyGroup.add(neck);

  // 3. Sculpted Head, Nasal Cere, Two-Part Beak & Catchlight Eyes
  const headGroup = new THREE.Group();
  headGroup.position.set(0, 0.132, 0.155);

  const cranium = new THREE.Mesh(new THREE.SphereGeometry(0.048, 16, 12), plumageMat);
  cranium.scale.set(0.9, 0.96, 1.15);
  cranium.castShadow = true;
  headGroup.add(cranium);

  const cere = new THREE.Mesh(new THREE.SphereGeometry(0.015, 10, 8), cereMat);
  cere.scale.set(1.05, 0.72, 1.1);
  cere.position.set(0, 0.006, 0.05);
  headGroup.add(cere);

  const upperBeak = new THREE.Mesh(new THREE.ConeGeometry(0.012, 0.048, 8), beakMat);
  upperBeak.rotation.x = Math.PI * 0.56;
  upperBeak.position.set(0, -0.003, 0.068);
  headGroup.add(upperBeak);

  const lowerBeak = new THREE.Mesh(new THREE.ConeGeometry(0.008, 0.038, 8), beakMat);
  lowerBeak.rotation.x = Math.PI * 0.5;
  lowerBeak.position.set(0, -0.011, 0.062);
  headGroup.add(lowerBeak);

  for (const sx of [-1, 1]) {
    const iris = new THREE.Mesh(new THREE.RingGeometry(0.007, 0.0115, 12), irisMat);
    iris.position.set(sx * 0.038, 0.01, 0.022);
    iris.rotation.y = sx * Math.PI * 0.42;
    headGroup.add(iris);

    const eye = new THREE.Mesh(new THREE.SphereGeometry(0.0082, 10, 8), eyeMat);
    eye.position.set(sx * 0.037, 0.01, 0.023);
    headGroup.add(eye);
  }
  bodyGroup.add(headGroup);

  // 4. Fanned 7-Plume Tail Rudder
  const tailFan = new THREE.Group();
  tailFan.position.set(0, 0.012, -0.155);
  for (let i = -3; i <= 3; i++) {
    const plumeShape = new THREE.Shape();
    plumeShape.moveTo(-0.022, 0);
    plumeShape.lineTo(-0.028, -0.21);
    plumeShape.quadraticCurveTo(0, -0.238, 0.028, -0.21);
    plumeShape.lineTo(0.022, 0);
    plumeShape.closePath();

    const plumeGeo = new THREE.ShapeGeometry(plumeShape, 6);
    plumeGeo.rotateX(Math.PI * 0.5);
    const plume = new THREE.Mesh(plumeGeo, tailFeatherMat);
    plume.position.set(i * 0.014, Math.abs(i) * -0.002, 0);
    plume.rotation.y = -i * 0.11;
    plume.castShadow = true;
    tailFan.add(plume);
  }
  bodyGroup.add(tailFan);

  // 5. Articulated Two-Segment Feathered Wings (Inner Coverts/Secondaries + Outer Primary Pinions)
  const buildArticulatedWing = (side: -1 | 1): { root: THREE.Group; tip: THREE.Group } => {
    const pivot = new THREE.Group();
    pivot.position.set(side * 0.068, 0.048, 0.042);

    // Sculpted inner leading-edge covert airfoil
    const covertGeo = new THREE.BoxGeometry(0.185, 0.018, 0.125);
    const covert = new THREE.Mesh(covertGeo, wingFeatherMat);
    covert.position.set(side * 0.092, 0.004, -0.028);
    covert.rotation.y = side * -0.08;
    covert.castShadow = true;
    pivot.add(covert);

    // 4 overlapping secondary feathers trailing backward
    for (let s = 0; s < 4; s++) {
      const secGeo = new THREE.PlaneGeometry(0.056, 0.16);
      secGeo.rotateX(-Math.PI * 0.5);
      const sec = new THREE.Mesh(secGeo, wingFeatherMat);
      sec.position.set(side * (0.042 + s * 0.042), -0.002 - s * 0.001, -0.088);
      sec.rotation.y = side * (0.06 + s * 0.04);
      sec.castShadow = true;
      pivot.add(sec);
    }

    // Outer wrist pinion joint
    const tipPivot = new THREE.Group();
    tipPivot.position.set(side * 0.175, 0.003, -0.012);

    for (let p = 0; p < 5; p++) {
      const len = 0.215 - p * 0.018;
      const pShape = new THREE.Shape();
      pShape.moveTo(0, -0.022);
      pShape.lineTo(side * len, -0.012);
      pShape.quadraticCurveTo(side * (len + 0.024), 0, side * len, 0.014);
      pShape.lineTo(0, 0.022);
      pShape.closePath();

      const pGeo = new THREE.ShapeGeometry(pShape, 6);
      pGeo.rotateX(-Math.PI * 0.5);
      const primary = new THREE.Mesh(pGeo, wingFeatherMat);
      primary.position.set(0, -p * 0.0015, -p * 0.024);
      primary.rotation.y = side * (-0.08 - p * 0.11);
      primary.castShadow = true;
      tipPivot.add(primary);
    }

    pivot.add(tipPivot);
    bodyGroup.add(pivot);
    return { root: pivot, tip: tipPivot };
  };

  const leftBuilt = buildArticulatedWing(-1);
  const rightBuilt = buildArticulatedWing(1);

  // 6. Feathered Thighs, Jointed Tarsus Legs, Three-Toed Claws & Ornate Brass Carrier Clasp
  for (const sx of [-1, 1]) {
    const thigh = new THREE.Mesh(new THREE.ConeGeometry(0.026, 0.062, 10), plumageMat);
    thigh.rotation.x = Math.PI;
    thigh.position.set(sx * 0.044, -0.056, -0.008);
    bodyGroup.add(thigh);

    const tarsus = new THREE.Mesh(new THREE.CylinderGeometry(0.009, 0.0075, 0.088, 8), legMat);
    tarsus.position.set(sx * 0.045, -0.112, -0.012);
    tarsus.rotation.x = 0.12;
    bodyGroup.add(tarsus);

    // Three forward toes + hind hallux
    for (const toeAngle of [-0.36, 0, 0.36]) {
      const toe = new THREE.Mesh(new THREE.CylinderGeometry(0.004, 0.0025, 0.036, 6), legMat);
      toe.rotation.x = Math.PI * 0.48;
      toe.rotation.z = -toeAngle;
      toe.position.set(sx * 0.045 + Math.sin(toeAngle) * 0.012, -0.154, 0.008);
      bodyGroup.add(toe);

      const claw = new THREE.Mesh(new THREE.ConeGeometry(0.003, 0.012, 5), talonMat);
      claw.rotation.x = Math.PI * 0.65;
      claw.position.set(sx * 0.045 + Math.sin(toeAngle) * 0.018, -0.157, 0.026);
      bodyGroup.add(claw);
    }
    const hallux = new THREE.Mesh(new THREE.CylinderGeometry(0.0035, 0.002, 0.022, 6), legMat);
    hallux.rotation.x = -Math.PI * 0.45;
    hallux.position.set(sx * 0.045, -0.153, -0.024);
    bodyGroup.add(hallux);
  }

  const legAttachAnchor = new THREE.Group();
  legAttachAnchor.position.set(0.046, -0.132, -0.01);
  const legBandMesh = new THREE.Mesh(new THREE.TorusGeometry(0.019, 0.0055, 8, 16), goldBandMat);
  legBandMesh.rotation.x = Math.PI * 0.5;
  legAttachAnchor.add(legBandMesh);
  bodyGroup.add(legAttachAnchor);

  return {
    root,
    bodyGroup,
    wingLeft: leftBuilt.root,
    wingRight: rightBuilt.root,
    wingTipLeft: leftBuilt.tip,
    wingTipRight: rightBuilt.tip,
    tailFan,
    headGroup,
    legAttachAnchor,
    legBandMesh,
  };
}

export function updateCarrierPigeon(
  pigeon: CarrierPigeonRig,
  time: number,
  options: { flying: boolean; flapSpeed?: number; bankRad?: number; glide?: boolean }
): void {
  if (options.flying) {
    const flapSpeed = options.flapSpeed ?? 14.5;
    const flapAmp = options.glide ? 0.14 : 0.72;
    const flap = Math.sin(time * flapSpeed) * flapAmp + (options.glide ? 0.14 : 0.06);
    const wristLag = Math.sin(time * flapSpeed - 0.65) * (options.glide ? 0.08 : 0.42);

    pigeon.wingLeft.rotation.z = flap;
    pigeon.wingLeft.rotation.y = 0;
    pigeon.wingRight.rotation.z = -flap;
    pigeon.wingRight.rotation.y = 0;

    pigeon.wingTipLeft.rotation.z = wristLag;
    pigeon.wingTipRight.rotation.z = -wristLag;

    pigeon.bodyGroup.position.y = Math.sin(time * flapSpeed - 0.6) * 0.028;
    pigeon.bodyGroup.rotation.z = options.bankRad ?? 0;
    pigeon.bodyGroup.rotation.x = 0.09;
    pigeon.tailFan.rotation.x = -0.18 + Math.sin(time * 5.2) * 0.08;
    pigeon.tailFan.scale.set(1.06, 1.0, 1.0);
    pigeon.headGroup.rotation.set(-0.08, 0, 0);
  } else {
    // Perched / smoothly folded wings swept neatly along flanks
    pigeon.wingLeft.rotation.z = -0.82;
    pigeon.wingLeft.rotation.y = -0.36;
    pigeon.wingRight.rotation.z = 0.82;
    pigeon.wingRight.rotation.y = 0.36;

    pigeon.wingTipLeft.rotation.z = -0.22;
    pigeon.wingTipRight.rotation.z = 0.22;

    pigeon.bodyGroup.position.y = Math.sin(time * 2.4) * 0.004;
    pigeon.bodyGroup.rotation.z = 0;
    pigeon.bodyGroup.rotation.x = -0.08;
    pigeon.tailFan.rotation.x = -0.32;
    pigeon.tailFan.scale.set(0.68, 1.0, 1.0);
    pigeon.headGroup.rotation.y = Math.sin(time * 1.9) * 0.22;
    pigeon.headGroup.rotation.x = Math.sin(time * 3.1) * 0.06;
  }
}

export interface KnightInsigniaRig {
  root: THREE.Group;
  bladeMesh: THREE.Mesh;
  crestDisc: THREE.Mesh;
}

/**
 * Ceremonial Royal Knight Sword & Insignia bestowed upon the Spy in Scene 07.
 */
export function createKnightInsigniaRig(): KnightInsigniaRig {
  const root = new THREE.Group();
  root.name = 'KnightInsigniaCeremonyProp';

  const goldMat = new THREE.MeshStandardMaterial({
    color: 0xebd16a,
    roughness: 0.2,
    metalness: 0.94,
    emissive: 0x4b3808,
    emissiveIntensity: 0.35,
  });
  const silverMat = new THREE.MeshStandardMaterial({
    color: 0xe4ebf5,
    roughness: 0.18,
    metalness: 0.92,
  });

  const bladeMesh = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.72, 0.014), silverMat);
  bladeMesh.position.y = 0.38;
  root.add(bladeMesh);

  const crossGuard = new THREE.Mesh(new THREE.BoxGeometry(0.24, 0.036, 0.036), goldMat);
  crossGuard.position.y = 0.06;
  root.add(crossGuard);

  const hilt = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 0.16, 10), goldMat);
  hilt.position.y = -0.04;
  root.add(hilt);

  const crestDisc = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.11, 0.026, 6), goldMat);
  crestDisc.rotation.x = Math.PI * 0.5;
  crestDisc.position.set(0, 0.08, 0.03);
  root.add(crestDisc);

  return { root, bladeMesh, crestDisc };
}

export type BattalionFaction = 'mountain_gold' | 'river_iron';
export type BattalionRole = 'halberdier' | 'shield_warden' | 'standard_bearer' | 'officer';

export interface BattalionSoldierRig {
  root: THREE.Group;
  bodyPivot: THREE.Group;
  leftArmPivot: THREE.Group;
  rightArmPivot: THREE.Group;
  legLeftPivot: THREE.Group;
  legRightPivot: THREE.Group;
  cloakPivot: THREE.Group;
  pennantMesh?: THREE.Mesh;
  seed: number;
}

interface BattalionAssetCache {
  shieldGoldTex: THREE.CanvasTexture;
  shieldRiverTex: THREE.CanvasTexture;
  surcoatGoldTex: THREE.CanvasTexture;
  surcoatRiverTex: THREE.CanvasTexture;
  goldMat: THREE.MeshStandardMaterial;
  steelMat: THREE.MeshStandardMaterial;
  darkSteelMat: THREE.MeshStandardMaterial;
  woodMat: THREE.MeshStandardMaterial;
  leatherMat: THREE.MeshStandardMaterial;
  crimsonClothMat: THREE.MeshStandardMaterial;
  indigoClothMat: THREE.MeshStandardMaterial;
  shieldGoldMat: THREE.MeshStandardMaterial;
  shieldRiverMat: THREE.MeshStandardMaterial;
  surcoatGoldMat: THREE.MeshStandardMaterial;
  surcoatRiverMat: THREE.MeshStandardMaterial;
}

let cachedBattalionAssets: BattalionAssetCache | null = null;

function createShieldEmblemTexture(faction: BattalionFaction): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 256;
  c.height = 320;
  const ctx = c.getContext('2d')!;

  const isGold = faction === 'mountain_gold';
  const bg = ctx.createLinearGradient(0, 0, 256, 320);
  if (isGold) {
    bg.addColorStop(0, '#7c171b');
    bg.addColorStop(0.55, '#581014');
    bg.addColorStop(1, '#31070a');
  } else {
    bg.addColorStop(0, '#162436');
    bg.addColorStop(0.55, '#0f1826');
    bg.addColorStop(1, '#080d16');
  }
  ctx.fillStyle = bg;
  ctx.fillRect(0, 0, 256, 320);

  // Outer brass/silver bevel border
  ctx.strokeStyle = isGold ? '#e0b958' : '#b4c4d8';
  ctx.lineWidth = 18;
  ctx.strokeRect(10, 10, 236, 300);

  // Heraldic cross/chevron + TØG crown crest
  ctx.fillStyle = isGold ? '#dfba5a' : '#cfdbe8';
  ctx.fillRect(116, 34, 24, 242);
  ctx.fillRect(42, 114, 172, 22);

  // Central medallion emblem
  ctx.fillStyle = isGold ? '#1c120d' : '#182433';
  ctx.beginPath();
  ctx.arc(128, 125, 42, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = isGold ? '#f0cf72' : '#d6e4f2';
  ctx.lineWidth = 5;
  ctx.stroke();

  ctx.fillStyle = isGold ? '#f5d982' : '#e4eef8';
  ctx.font = 'bold 28px Georgia, serif';
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.fillText('TØG', 128, 127);

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function createSurcoatTexture(faction: BattalionFaction): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext('2d')!;
  const isGold = faction === 'mountain_gold';
  ctx.fillStyle = isGold ? '#6b1418' : '#152234';
  ctx.fillRect(0, 0, 128, 128);
  ctx.strokeStyle = isGold ? '#d9b14e' : '#aebfd4';
  ctx.lineWidth = 8;
  ctx.strokeRect(8, 8, 112, 112);
  ctx.fillStyle = isGold ? '#d9b14e' : '#cfdbe8';
  ctx.fillRect(58, 16, 12, 96);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function getBattalionAssets(): BattalionAssetCache {
  if (cachedBattalionAssets) return cachedBattalionAssets;

  const shieldGoldTex = createShieldEmblemTexture('mountain_gold');
  const shieldRiverTex = createShieldEmblemTexture('river_iron');
  const surcoatGoldTex = createSurcoatTexture('mountain_gold');
  const surcoatRiverTex = createSurcoatTexture('river_iron');

  cachedBattalionAssets = {
    shieldGoldTex,
    shieldRiverTex,
    surcoatGoldTex,
    surcoatRiverTex,
    goldMat: new THREE.MeshStandardMaterial({ color: 0xdfb754, roughness: 0.24, metalness: 0.9 }),
    steelMat: new THREE.MeshStandardMaterial({ color: 0xbcc6d4, roughness: 0.28, metalness: 0.86 }),
    darkSteelMat: new THREE.MeshStandardMaterial({ color: 0x434b57, roughness: 0.38, metalness: 0.82 }),
    woodMat: new THREE.MeshStandardMaterial({ color: 0x4b3420, roughness: 0.82, metalness: 0.06 }),
    leatherMat: new THREE.MeshStandardMaterial({ color: 0x382416, roughness: 0.72, metalness: 0.12 }),
    crimsonClothMat: new THREE.MeshStandardMaterial({ color: 0x7d171c, roughness: 0.78, side: THREE.DoubleSide }),
    indigoClothMat: new THREE.MeshStandardMaterial({ color: 0x16253a, roughness: 0.76, side: THREE.DoubleSide }),
    shieldGoldMat: new THREE.MeshStandardMaterial({ map: shieldGoldTex, roughness: 0.35, metalness: 0.45 }),
    shieldRiverMat: new THREE.MeshStandardMaterial({ map: shieldRiverTex, roughness: 0.32, metalness: 0.52 }),
    surcoatGoldMat: new THREE.MeshStandardMaterial({ map: surcoatGoldTex, roughness: 0.74, metalness: 0.12 }),
    surcoatRiverMat: new THREE.MeshStandardMaterial({ map: surcoatRiverTex, roughness: 0.72, metalness: 0.16 }),
  };
  return cachedBattalionAssets;
}

/**
 * Builds an articulated multi-part Gothic Battalion Soldier (visored helm & plume,
 * fluted cuirass, pauldrons, heraldic surcoat, embossed TØG heater shield, forged
 * halberd/standard, flowing cloak, and greaves) grounded cleanly at y = 0.
 */
export function createBattalionSoldier(options: {
  faction?: BattalionFaction;
  role?: BattalionRole;
  scale?: number;
  seed?: number;
} = {}): BattalionSoldierRig {
  const faction = options.faction ?? 'mountain_gold';
  const role = options.role ?? 'halberdier';
  const scale = options.scale ?? 1.0;
  const seed = options.seed ?? 0;

  const a = getBattalionAssets();
  const isGold = faction === 'mountain_gold';
  const armorMat = isGold ? a.goldMat : a.steelMat;
  const trimMat = isGold ? a.steelMat : a.goldMat;
  const cloakMat = isGold ? a.crimsonClothMat : a.indigoClothMat;
  const surcoatMat = isGold ? a.surcoatGoldMat : a.surcoatRiverMat;
  const shieldMat = isGold ? a.shieldGoldMat : a.shieldRiverMat;

  const root = new THREE.Group();
  root.scale.setScalar(scale);

  const bodyPivot = new THREE.Group();
  root.add(bodyPivot);

  // Legs (articulated hip pivots for marching stride)
  const buildLeg = (sx: number): THREE.Group => {
    const legPivot = new THREE.Group();
    legPivot.position.set(sx * 0.11, 0.56, 0);

    const thigh = new THREE.Mesh(new THREE.CylinderGeometry(0.068, 0.056, 0.28, 8), a.darkSteelMat);
    thigh.position.y = -0.14;
    legPivot.add(thigh);

    const greave = new THREE.Mesh(new THREE.CylinderGeometry(0.056, 0.044, 0.26, 8), armorMat);
    greave.position.y = -0.4;
    greave.castShadow = true;
    legPivot.add(greave);

    const boot = new THREE.Mesh(new THREE.BoxGeometry(0.092, 0.065, 0.16), a.leatherMat);
    boot.position.set(0, -0.525, 0.032);
    legPivot.add(boot);

    bodyPivot.add(legPivot);
    return legPivot;
  };
  const legLeftPivot = buildLeg(-1);
  const legRightPivot = buildLeg(1);

  // Heraldic surcoat tasset skirt & waist belt
  const tasset = new THREE.Mesh(new THREE.CylinderGeometry(0.175, 0.235, 0.34, 10), surcoatMat);
  tasset.position.y = 0.64;
  tasset.castShadow = true;
  bodyPivot.add(tasset);

  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.185, 0.185, 0.065, 10), a.leatherMat);
  belt.position.y = 0.78;
  bodyPivot.add(belt);

  const beltBuckle = new THREE.Mesh(new THREE.BoxGeometry(0.08, 0.075, 0.05), trimMat);
  beltBuckle.position.set(0, 0.78, 0.18);
  bodyPivot.add(beltBuckle);

  // Sculpted Gothic cuirass breastplate
  const torso = new THREE.Mesh(new THREE.CylinderGeometry(0.205, 0.165, 0.44, 10), armorMat);
  torso.scale.set(1.12, 1.0, 0.78);
  torso.position.y = 1.0;
  torso.castShadow = true;
  bodyPivot.add(torso);

  // Gorget collar & shoulder pauldrons
  const gorget = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.155, 0.09, 10), trimMat);
  gorget.position.y = 1.24;
  bodyPivot.add(gorget);

  // Barbute / Sallet Visored Helmet + Crest Plume
  const helmGroup = new THREE.Group();
  helmGroup.position.y = 1.38;

  const skull = new THREE.Mesh(new THREE.SphereGeometry(0.135, 12, 10), armorMat);
  skull.scale.set(0.92, 1.12, 1.02);
  skull.castShadow = true;
  helmGroup.add(skull);

  const visor = new THREE.Mesh(new THREE.ConeGeometry(0.13, 0.16, 4), trimMat);
  visor.rotation.x = Math.PI * 0.48;
  visor.rotation.y = Math.PI * 0.25;
  visor.position.set(0, -0.02, 0.11);
  helmGroup.add(visor);

  const helmRidge = new THREE.Mesh(new THREE.BoxGeometry(0.032, 0.16, 0.24), trimMat);
  helmRidge.position.set(0, 0.09, -0.01);
  helmGroup.add(helmRidge);

  if (role === 'officer' || role === 'standard_bearer') {
    const plume = new THREE.Mesh(new THREE.BoxGeometry(0.042, 0.18, 0.28), cloakMat);
    plume.position.set(0, 0.2, -0.04);
    plume.rotation.x = -0.25;
    helmGroup.add(plume);
  }
  bodyPivot.add(helmGroup);

  // Flowing Rear Heraldic Cloak
  const cloakPivot = new THREE.Group();
  cloakPivot.position.set(0, 1.2, -0.14);
  const cloakGeo = new THREE.PlaneGeometry(0.42, 0.88, 2, 4);
  cloakGeo.translate(0, -0.44, 0);
  const cloakMesh = new THREE.Mesh(cloakGeo, cloakMat);
  cloakMesh.rotation.x = 0.08;
  cloakMesh.castShadow = true;
  cloakPivot.add(cloakMesh);
  bodyPivot.add(cloakPivot);

  // Left Arm + Pauldron + Heraldic Heater Shield
  const leftArmPivot = new THREE.Group();
  leftArmPivot.position.set(-0.245, 1.16, 0);

  const pauldronL = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    armorMat
  );
  pauldronL.rotation.z = 0.35;
  leftArmPivot.add(pauldronL);

  const armL = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.36, 8), a.darkSteelMat);
  armL.position.set(-0.02, -0.18, 0.05);
  armL.rotation.x = -0.35;
  leftArmPivot.add(armL);

  // Beveled Heater Shield
  const shieldShape = new THREE.Shape();
  shieldShape.moveTo(-0.19, 0.24);
  shieldShape.lineTo(0.19, 0.24);
  shieldShape.lineTo(0.19, -0.04);
  shieldShape.quadraticCurveTo(0.14, -0.22, 0, -0.3);
  shieldShape.quadraticCurveTo(-0.14, -0.22, -0.19, -0.04);
  shieldShape.closePath();

  const shieldBody = new THREE.Mesh(new THREE.BoxGeometry(0.38, 0.52, 0.04), shieldMat);
  shieldBody.position.set(-0.09, -0.2, 0.16);
  shieldBody.rotation.y = -0.45;
  shieldBody.castShadow = true;
  leftArmPivot.add(shieldBody);

  const shieldBoss = new THREE.Mesh(new THREE.SphereGeometry(0.048, 8, 6), trimMat);
  shieldBoss.scale.set(1, 1, 0.55);
  shieldBoss.position.set(-0.105, -0.2, 0.185);
  leftArmPivot.add(shieldBoss);

  bodyPivot.add(leftArmPivot);

  // Right Arm + Pauldron + Forged Halberd / War Standard
  const rightArmPivot = new THREE.Group();
  rightArmPivot.position.set(0.245, 1.16, 0);

  const pauldronR = new THREE.Mesh(
    new THREE.SphereGeometry(0.105, 10, 8, 0, Math.PI * 2, 0, Math.PI * 0.58),
    armorMat
  );
  pauldronR.rotation.z = -0.35;
  rightArmPivot.add(pauldronR);

  const armR = new THREE.Mesh(new THREE.CylinderGeometry(0.052, 0.045, 0.36, 8), a.darkSteelMat);
  armR.position.set(0.02, -0.18, 0.08);
  armR.rotation.x = -0.52;
  rightArmPivot.add(armR);

  const shaftH = role === 'standard_bearer' ? 2.55 : 2.15;
  const shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.018, 0.02, shaftH, 8), a.woodMat);
  shaft.position.set(0.04, 0.25, 0.18);
  shaft.castShadow = true;
  rightArmPivot.add(shaft);

  let pennantMesh: THREE.Mesh | undefined;
  if (role === 'standard_bearer') {
    const crossBar = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.016, 0.62, 6), trimMat);
    crossBar.rotation.z = Math.PI * 0.5;
    crossBar.position.set(0.04, 1.38, 0.18);
    rightArmPivot.add(crossBar);

    const bannerDrop = new THREE.Mesh(new THREE.PlaneGeometry(0.56, 0.92), shieldMat);
    bannerDrop.position.set(0.04, 0.9, 0.19);
    rightArmPivot.add(bannerDrop);
    pennantMesh = bannerDrop;
  } else {
    // Forged Halberd head (spear spike + crescent axe blade)
    const tip = new THREE.Mesh(new THREE.ConeGeometry(0.042, 0.28, 4), a.steelMat);
    tip.position.set(0.04, 1.44, 0.18);
    rightArmPivot.add(tip);

    const axeBlade = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.2, 0.016), a.steelMat);
    axeBlade.position.set(0.11, 1.24, 0.18);
    rightArmPivot.add(axeBlade);

    // Swallowtail lance pennant
    const penGeo = new THREE.PlaneGeometry(0.34, 0.14, 3, 1);
    penGeo.translate(0.17, 0, 0);
    pennantMesh = new THREE.Mesh(penGeo, cloakMat);
    pennantMesh.position.set(0.05, 1.06, 0.18);
    rightArmPivot.add(pennantMesh);
  }

  bodyPivot.add(rightArmPivot);

  return {
    root,
    bodyPivot,
    leftArmPivot,
    rightArmPivot,
    legLeftPivot,
    legRightPivot,
    cloakPivot,
    pennantMesh,
    seed,
  };
}

export function updateBattalionSoldier(
  soldier: BattalionSoldierRig,
  time: number,
  options: { marching?: boolean; alert?: boolean; cadence?: number } = {}
): void {
  const s = soldier.seed;
  const speed = options.cadence ?? 5.4;
  if (options.marching) {
    const ph = time * speed + s;
    const stride = Math.sin(ph);
    soldier.bodyPivot.position.y = Math.abs(Math.cos(ph)) * 0.036;
    soldier.legLeftPivot.rotation.x = stride * 0.38;
    soldier.legRightPivot.rotation.x = -stride * 0.38;
    soldier.leftArmPivot.rotation.x = -stride * 0.14;
    soldier.rightArmPivot.rotation.x = stride * 0.16 - 0.1;
    soldier.cloakPivot.rotation.x = 0.24 + Math.sin(ph * 2) * 0.08;
  } else {
    const breath = Math.sin(time * 1.9 + s) * 0.015;
    soldier.bodyPivot.position.y = 0;
    soldier.legLeftPivot.rotation.x = 0;
    soldier.legRightPivot.rotation.x = 0;
    soldier.leftArmPivot.rotation.x = options.alert ? -0.18 : 0;
    soldier.rightArmPivot.rotation.x = options.alert ? -0.14 : breath;
    soldier.cloakPivot.rotation.x = 0.05 + Math.sin(time * 2.6 + s) * 0.04;
  }
  if (soldier.pennantMesh) {
    soldier.pennantMesh.rotation.y = Math.sin(time * 4.8 + s) * 0.18;
  }
}

/**
 * Builds detailed military camp / battalion assembly props (ribbed war pavilions,
 * crossed halberd weapon racks, wooden pavise barricades, supply crates, war drums)
 * for Scenes 02 and 06.
 */
export function createMilitaryCampProps(): THREE.Group {
  const group = new THREE.Group();
  group.name = 'MilitaryCampProps';

  const woodMat = new THREE.MeshStandardMaterial({ color: 0x4e3722, roughness: 0.85, metalness: 0.05 });
  const clothMat = new THREE.MeshStandardMaterial({ color: 0x7d1a1f, roughness: 0.82, metalness: 0.04 });
  const creamTentMat = new THREE.MeshStandardMaterial({ color: 0xc2ab7e, roughness: 0.84, metalness: 0.02 });
  const goldTrimMat = new THREE.MeshStandardMaterial({ color: 0xcfa94a, roughness: 0.32, metalness: 0.88 });
  const ironMat = new THREE.MeshStandardMaterial({ color: 0x3b4048, roughness: 0.45, metalness: 0.78 });

  const buildTent = (x: number, z: number, rotY: number, scale = 1, isCommand = false) => {
    const t = new THREE.Group();
    t.position.set(x, 0, z);
    t.rotation.y = rotY;
    t.scale.setScalar(scale);

    const canopy = new THREE.Mesh(
      new THREE.ConeGeometry(1.55, 1.95, 8),
      isCommand ? clothMat : creamTentMat
    );
    canopy.position.y = 1.65;
    canopy.castShadow = true;
    t.add(canopy);

    // Decorative scalloped valance rim
    const valance = new THREE.Mesh(new THREE.CylinderGeometry(1.56, 1.56, 0.22, 8), clothMat);
    valance.position.y = 0.74;
    t.add(valance);

    const walls = new THREE.Mesh(new THREE.CylinderGeometry(1.38, 1.44, 0.86, 8), creamTentMat);
    walls.position.y = 0.43;
    walls.castShadow = true;
    t.add(walls);

    const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 3.1, 8), woodMat);
    mast.position.y = 1.55;
    t.add(mast);

    const finial = new THREE.Mesh(new THREE.ConeGeometry(0.11, 0.38, 6), goldTrimMat);
    finial.position.y = 2.85;
    t.add(finial);

    group.add(t);
  };

  buildTent(-6.4, -7.8, 0.25, 1.15, true);
  buildTent(-2.6, -11.2, -0.15, 1.3, true);
  buildTent(4.4, -9.4, -0.35, 1.15, false);
  buildTent(7.6, -6.6, 0.4, 1.0, false);

  // Supply crates & weapon spear-racks
  const cratePositions = [
    [-3.4, -5.2],
    [-2.6, -5.6],
    [2.8, -4.8],
    [3.6, -5.3],
  ];
  for (const [cx, cz] of cratePositions) {
    const crate = new THREE.Mesh(new THREE.BoxGeometry(0.75, 0.62, 0.75), woodMat);
    crate.position.set(cx, 0.31, cz);
    crate.castShadow = true;
    group.add(crate);

    const band = new THREE.Mesh(new THREE.BoxGeometry(0.78, 0.08, 0.78), ironMat);
    band.position.set(cx, 0.45, cz);
    group.add(band);
  }

  // Weapon racks with stacked spears/halberds
  for (const [rx, rz, rot] of [
    [-4.8, -6.1, 0.3],
    [1.8, -6.5, -0.25],
  ]) {
    const rack = new THREE.Group();
    rack.position.set(rx, 0, rz);
    rack.rotation.y = rot;
    const beam = new THREE.Mesh(new THREE.BoxGeometry(1.5, 0.08, 0.08), woodMat);
    beam.position.y = 0.85;
    rack.add(beam);
    for (const sx of [-0.68, 0.68]) {
      const post = new THREE.Mesh(new THREE.CylinderGeometry(0.04, 0.045, 0.95, 6), woodMat);
      post.position.set(sx, 0.47, 0);
      rack.add(post);
    }
    for (let s = -2; s <= 2; s++) {
      const spear = new THREE.Mesh(new THREE.CylinderGeometry(0.016, 0.018, 1.85, 6), woodMat);
      spear.position.set(s * 0.22, 0.9, 0.14);
      spear.rotation.x = -0.18;
      rack.add(spear);
      const head = new THREE.Mesh(new THREE.ConeGeometry(0.036, 0.2, 4), ironMat);
      head.position.set(s * 0.22, 1.85, -0.04);
      head.rotation.x = -0.18;
      rack.add(head);
    }
    group.add(rack);
  }

  return group;
}

