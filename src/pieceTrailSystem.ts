import * as THREE from 'three';

export interface PiecePolarityPalette {
  wisp: number;
  primary: number;
  glint: number;
}

export interface DualTrailPalette {
  whitePiece: PiecePolarityPalette;
  blackPiece: PiecePolarityPalette;
}

interface ParticlePoolLayer {
  capacity: number;
  points: THREE.Points;
  geometry: THREE.BufferGeometry;
  material: THREE.ShaderMaterial;
  positions: Float32Array;
  velocities: Float32Array;
  colors: Float32Array;
  sizes: Float32Array;
  alphas: Float32Array;
  kinds: Float32Array;
  ages: Float32Array;
  lifetimes: Float32Array;
  baseSizes: Float32Array;
  swirlPhases: Float32Array;
  writeCursor: number;
  activeCount: number;
  isShadowLayer: boolean;
}

function createParticleLayer(
  scene: THREE.Scene,
  name: string,
  capacity: number,
  isShadowLayer: boolean,
  renderOrder: number
): ParticlePoolLayer {
  const positions = new Float32Array(capacity * 3);
  const velocities = new Float32Array(capacity * 3);
  const colors = new Float32Array(capacity * 3);
  const sizes = new Float32Array(capacity);
  const alphas = new Float32Array(capacity);
  const kinds = new Float32Array(capacity);
  const ages = new Float32Array(capacity);
  const lifetimes = new Float32Array(capacity);
  const baseSizes = new Float32Array(capacity);
  const swirlPhases = new Float32Array(capacity);

  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  geometry.setAttribute('aColor', new THREE.BufferAttribute(colors, 3));
  geometry.setAttribute('aSize', new THREE.BufferAttribute(sizes, 1));
  geometry.setAttribute('aAlpha', new THREE.BufferAttribute(alphas, 1));
  geometry.setAttribute('aKind', new THREE.BufferAttribute(kinds, 1));

  const material = new THREE.ShaderMaterial({
    uniforms: {
      uPixelRatio: { value: Math.min(window.devicePixelRatio || 1, 2) },
      uTime: { value: 0 },
      uBoost: { value: isShadowLayer ? 1.0 : 1.12 }
    },
    vertexShader: `
      attribute vec3 aColor;
      attribute float aSize;
      attribute float aAlpha;
      attribute float aKind;
      uniform float uPixelRatio;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vKind;

      void main() {
        vColor = aColor;
        vAlpha = aAlpha;
        vKind = aKind;
        vec4 mvPosition = modelViewMatrix * vec4(position, 1.0);
        float dist = max(0.35, -mvPosition.z);
        gl_PointSize = clamp(aSize * uPixelRatio * (195.0 / dist), 1.5, 48.0);
        gl_Position = projectionMatrix * mvPosition;
      }
    `,
    fragmentShader: `
      uniform float uBoost;
      varying vec3 vColor;
      varying float vAlpha;
      varying float vKind;

      void main() {
        if (vAlpha <= 0.004) discard;
        vec2 uv = gl_PointCoord * 2.0 - 1.0;
        float r = length(uv);
        if (r > 1.0) discard;

        float mask = 0.0;
        if (vKind > 0.5) {
          // Crisp 4-point magical diamond star glint
          float core = exp(-r * r * 10.0);
          float rayH = exp(-abs(uv.y) * 10.5) * exp(-abs(uv.x) * 2.6);
          float rayV = exp(-abs(uv.x) * 10.5) * exp(-abs(uv.y) * 2.6);
          mask = clamp(core * 1.15 + (rayH + rayV) * 0.62, 0.0, 1.0) * (1.0 - smoothstep(0.75, 1.0, r));
        } else {
          // Velvety swirling arcane mist / obsidian smoke orb
          float soft = pow(max(0.0, 1.0 - r), 1.95);
          float core = exp(-r * r * 5.8) * 0.55;
          mask = clamp(soft + core, 0.0, 1.0);
        }

        float finalAlpha = mask * vAlpha;
        if (finalAlpha < 0.004) discard;
        gl_FragColor = vec4(vColor * (uBoost + mask * (uBoost - 0.85)), finalAlpha);
      }
    `,
    transparent: true,
    depthWrite: false,
    blending: isShadowLayer ? THREE.NormalBlending : THREE.AdditiveBlending
  });

  const points = new THREE.Points(geometry, material);
  points.name = name;
  points.frustumCulled = false;
  points.renderOrder = renderOrder;
  scene.add(points);

  return {
    capacity,
    points,
    geometry,
    material,
    positions,
    velocities,
    colors,
    sizes,
    alphas,
    kinds,
    ages,
    lifetimes,
    baseSizes,
    swirlPhases,
    writeCursor: 0,
    activeCount: 0,
    isShadowLayer
  };
}

export class PieceTrailSystem {
  private boardSurfaceY: number;
  private shadowLayer: ParticlePoolLayer;
  private glowLayer: ParticlePoolLayer;

  // Color-contradiction palettes:
  // White piece -> dark obsidian shadow wisps + burnished gold/silver rim glints
  // Black piece -> brilliant pearl-white & luminous silver/champagne radiant trail
  private whiteWisp = new THREE.Color(0x141519);
  private whitePrimary = new THREE.Color(0x342f24);
  private whiteGlint = new THREE.Color(0xe6be53);

  private blackWisp = new THREE.Color(0xe6ebf2);
  private blackPrimary = new THREE.Color(0xfff8e6);
  private blackGlint = new THREE.Color(0xf5d980);

  private intensityScale = 1.0;
  private _tmpColor = new THREE.Color();

  constructor(scene: THREE.Scene, boardSurfaceY: number) {
    this.boardSurfaceY = boardSurfaceY;
    // Shadow layer (NormalBlending) renders crisp obsidian-ink wisps for White pieces & soft contrast halos
    this.shadowLayer = createParticleLayer(scene, 'MagicalPieceTrailsShadow', 420, true, 7);
    // Glow layer (AdditiveBlending) renders brilliant pearl-white/silver trails for Black pieces & metallic star glints
    this.glowLayer = createParticleLayer(scene, 'MagicalPieceTrailsGlow', 560, false, 8);
  }

  public setIntensityScale(scale: number) {
    this.intensityScale = Math.max(0.35, Math.min(1.8, scale));
  }

  public setPalette(palette: DualTrailPalette) {
    this.whiteWisp.setHex(palette.whitePiece.wisp);
    this.whitePrimary.setHex(palette.whitePiece.primary);
    this.whiteGlint.setHex(palette.whitePiece.glint);

    this.blackWisp.setHex(palette.blackPiece.wisp);
    this.blackPrimary.setHex(palette.blackPiece.primary);
    this.blackGlint.setHex(palette.blackPiece.glint);
  }

  private spawnInLayer(
    layer: ParticlePoolLayer,
    x: number,
    y: number,
    z: number,
    vx: number,
    vy: number,
    vz: number,
    color: THREE.Color,
    size: number,
    life: number,
    kind: number
  ) {
    const idx = layer.writeCursor;
    layer.writeCursor = (layer.writeCursor + 1) % layer.capacity;

    const i3 = idx * 3;
    layer.positions[i3] = x;
    layer.positions[i3 + 1] = y;
    layer.positions[i3 + 2] = z;

    layer.velocities[i3] = vx;
    layer.velocities[i3 + 1] = vy;
    layer.velocities[i3 + 2] = vz;

    layer.colors[i3] = color.r;
    layer.colors[i3 + 1] = color.g;
    layer.colors[i3 + 2] = color.b;

    layer.baseSizes[idx] = size;
    layer.sizes[idx] = size;
    layer.alphas[idx] = 0.01;
    layer.kinds[idx] = kind;
    layer.ages[idx] = 0;
    layer.lifetimes[idx] = life;
    layer.swirlPhases[idx] = Math.random() * Math.PI * 2;
  }

  public emitMoveStep(
    pos: THREE.Vector3,
    prevPos: THREE.Vector3,
    pieceHeight = 0.44,
    options?: { isKnightArc?: boolean; isCaptureCharge?: boolean; pieceColor?: 'w' | 'b' }
  ) {
    const dx = pos.x - prevPos.x;
    const dy = pos.y - prevPos.y;
    const dz = pos.z - prevPos.z;
    const stepDist = Math.hypot(dx, dy, dz);
    if (stepDist < 0.002) return;

    const inv = 1 / Math.max(0.0001, stepDist);
    const dirX = dx * inv;
    const dirZ = dz * inv;
    const perpX = -dirZ;
    const perpZ = dirX;

    const isArc = Boolean(options?.isKnightArc);
    const isCharge = Boolean(options?.isCaptureCharge);
    const isWhitePiece = options?.pieceColor !== 'b';

    const baseCount = Math.min(
      14,
      Math.max(1, Math.round(Math.ceil(stepDist * (isCharge ? 145 : isArc ? 130 : 112)) * this.intensityScale))
    );

    for (let i = 0; i < baseCount; i++) {
      const t = i / baseCount;
      const sx = prevPos.x + dx * t;
      const sy = prevPos.y + dy * t;
      const sz = prevPos.z + dz * t;

      const side = (Math.random() - 0.5) * 0.21;
      const back = 0.04 + Math.random() * 0.08;
      const wx = sx - dirX * back + perpX * side;
      const wy = Math.max(this.boardSurfaceY + 0.016, sy + 0.022 + Math.random() * 0.075);
      const wz = sz - dirZ * back + perpZ * side;

      if (isWhitePiece) {
        // WHITE PIECE CONTRADICTION: Swirling obsidian-charcoal shadow wisps + burnished gold glints
        this._tmpColor.copy(this.whiteWisp).lerp(this.whitePrimary, Math.random() * 0.55);
        this.spawnInLayer(
          this.shadowLayer,
          wx,
          wy,
          wz,
          -dirX * (0.08 + Math.random() * 0.14) + perpX * side * 0.9,
          0.09 + Math.random() * 0.15,
          -dirZ * (0.08 + Math.random() * 0.14) + perpZ * side * 0.9,
          this._tmpColor,
          0.16 + Math.random() * 0.12,
          0.58 + Math.random() * 0.38,
          0.0
        );

        // Crisp metallic gold/silver star glints riding the edge of the obsidian wake
        if (Math.random() < (isCharge ? 0.78 : isArc ? 0.72 : 0.58)) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 0.05 + Math.random() * 0.11;
          const px = sx + Math.cos(ang) * rad - dirX * 0.03;
          const py = sy + 0.07 + Math.random() * (pieceHeight * 0.78);
          const pz = sz + Math.sin(ang) * rad - dirZ * 0.03;
          const isStar = Math.random() > 0.35;

          this.spawnInLayer(
            isStar ? this.glowLayer : this.shadowLayer,
            px,
            py,
            pz,
            -dirX * (0.05 + Math.random() * 0.12) + Math.cos(ang) * 0.08,
            0.15 + Math.random() * 0.26 + (isArc ? 0.08 : 0),
            -dirZ * (0.05 + Math.random() * 0.12) + Math.sin(ang) * 0.08,
            isStar ? this.whiteGlint : this.whiteWisp,
            isStar ? 0.095 + Math.random() * 0.075 : 0.11 + Math.random() * 0.07,
            0.58 + Math.random() * 0.44,
            isStar ? 1.0 : 0.0
          );
        }
      } else {
        // BLACK PIECE CONTRADICTION: Radiant pearl-white & luminous silver/champagne arcane wisps + bright white stars
        this._tmpColor.copy(this.blackWisp).lerp(this.blackPrimary, Math.random() * 0.65);
        this.spawnInLayer(
          this.glowLayer,
          wx,
          wy,
          wz,
          -dirX * (0.08 + Math.random() * 0.14) + perpX * side * 0.9,
          0.09 + Math.random() * 0.16,
          -dirZ * (0.08 + Math.random() * 0.14) + perpZ * side * 0.9,
          this._tmpColor,
          0.14 + Math.random() * 0.11,
          0.56 + Math.random() * 0.38,
          0.0
        );

        // Soft ivory-white core body on normal-blending layer so it also stays bold over bright light squares
        if (i % 2 === 0) {
          this.spawnInLayer(
            this.shadowLayer,
            wx,
            wy + 0.008,
            wz,
            -dirX * 0.06 + perpX * side * 0.5,
            0.08 + Math.random() * 0.12,
            -dirZ * 0.06 + perpZ * side * 0.5,
            this.blackPrimary,
            0.11 + Math.random() * 0.08,
            0.46 + Math.random() * 0.30,
            0.0
          );
        }

        if (Math.random() < (isCharge ? 0.80 : isArc ? 0.74 : 0.62)) {
          const ang = Math.random() * Math.PI * 2;
          const rad = 0.05 + Math.random() * 0.11;
          const px = sx + Math.cos(ang) * rad - dirX * 0.03;
          const py = sy + 0.07 + Math.random() * (pieceHeight * 0.78);
          const pz = sz + Math.sin(ang) * rad - dirZ * 0.03;
          const isStar = Math.random() > 0.38;

          this._tmpColor.copy(isStar ? this.blackPrimary : this.blackGlint);
          this.spawnInLayer(
            this.glowLayer,
            px,
            py,
            pz,
            -dirX * (0.05 + Math.random() * 0.12) + Math.cos(ang) * 0.08,
            0.16 + Math.random() * 0.28 + (isArc ? 0.08 : 0),
            -dirZ * (0.05 + Math.random() * 0.12) + Math.sin(ang) * 0.08,
            this._tmpColor,
            isStar ? 0.10 + Math.random() * 0.08 : 0.08 + Math.random() * 0.06,
            0.60 + Math.random() * 0.46,
            isStar ? 1.0 : 0.0
          );
        }
      }
    }
  }

  public emitSettleBurst(worldPos: THREE.Vector3, isPromoted = false, pieceColor: 'w' | 'b' = 'w') {
    const count = Math.max(8, Math.round((isPromoted ? 36 : 20) * this.intensityScale));
    const isWhitePiece = pieceColor !== 'b';

    for (let i = 0; i < count; i++) {
      const ang = (i / count) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      const rad = 0.09 + Math.random() * 0.06;
      const speed = (isPromoted ? 0.42 : 0.24) + Math.random() * 0.22;
      const isStar = i % 2 === 0;

      const x = worldPos.x + Math.cos(ang) * rad;
      const y = this.boardSurfaceY + 0.024 + (isPromoted ? Math.random() * 0.26 : Math.random() * 0.04);
      const z = worldPos.z + Math.sin(ang) * rad;
      const vx = Math.cos(ang) * speed;
      const vy = (isPromoted ? 0.36 : 0.12) + Math.random() * 0.20;
      const vz = Math.sin(ang) * speed;

      if (isWhitePiece) {
        this.spawnInLayer(
          isStar ? this.glowLayer : this.shadowLayer,
          x, y, z, vx, vy, vz,
          isStar ? this.whiteGlint : this.whiteWisp,
          isStar ? 0.11 + Math.random() * 0.07 : 0.16 + Math.random() * 0.09,
          0.56 + Math.random() * 0.42,
          isStar ? 1.0 : 0.0
        );
      } else {
        this.spawnInLayer(
          this.glowLayer,
          x, y, z, vx, vy, vz,
          isStar ? this.blackPrimary : this.blackGlint,
          isStar ? 0.115 + Math.random() * 0.075 : 0.14 + Math.random() * 0.08,
          0.56 + Math.random() * 0.42,
          isStar ? 1.0 : 0.0
        );
      }
    }
  }

  private updateLayer(layer: ParticlePoolLayer, dt: number, elapsedTotal: number) {
    layer.material.uniforms.uTime.value = elapsedTotal;
    let alive = 0;

    for (let i = 0; i < layer.capacity; i++) {
      const life = layer.lifetimes[i];
      if (life <= 0) {
        layer.alphas[i] = 0;
        continue;
      }

      const age = layer.ages[i] + dt;
      if (age >= life) {
        layer.lifetimes[i] = 0;
        layer.alphas[i] = 0;
        continue;
      }

      alive++;
      layer.ages[i] = age;
      const u = age / life;
      const i3 = i * 3;
      const phase = layer.swirlPhases[i];

      const drag = Math.max(0.75, 1.0 - 1.75 * dt);
      layer.velocities[i3] *= drag;
      layer.velocities[i3 + 2] *= drag;
      layer.velocities[i3 + 1] *= Math.max(0.84, 1.0 - 0.9 * dt);

      const swirl = Math.sin(elapsedTotal * 4.2 + phase) * 0.09 * dt;
      const swirlZ = Math.cos(elapsedTotal * 3.8 + phase) * 0.09 * dt;

      layer.positions[i3] += layer.velocities[i3] * dt + swirl;
      layer.positions[i3 + 1] += layer.velocities[i3 + 1] * dt;
      layer.positions[i3 + 2] += layer.velocities[i3 + 2] * dt + swirlZ;

      const fadeIn = Math.min(1.0, u / 0.12);
      const fadeOut = (1.0 - u) * (1.0 - u);
      const twinkle =
        layer.kinds[i] > 0.5 ? 0.72 + 0.28 * Math.sin(elapsedTotal * 14.0 + phase * 3.0) : 1.0;
      const baseOpacity = layer.isShadowLayer ? 0.78 : layer.kinds[i] > 0.5 ? 0.96 : 0.64;
      layer.alphas[i] = fadeIn * fadeOut * baseOpacity * twinkle;

      const sizeScale = layer.kinds[i] > 0.5 ? 1.0 - u * 0.45 : 0.78 + u * 0.88;
      layer.sizes[i] = layer.baseSizes[i] * sizeScale;
    }

    layer.activeCount = alive;

    (layer.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true;
    (layer.geometry.attributes.aColor as THREE.BufferAttribute).needsUpdate = true;
    (layer.geometry.attributes.aSize as THREE.BufferAttribute).needsUpdate = true;
    (layer.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    (layer.geometry.attributes.aKind as THREE.BufferAttribute).needsUpdate = true;
  }

  public update(dt: number, elapsedTotal: number) {
    this.updateLayer(this.shadowLayer, dt, elapsedTotal);
    this.updateLayer(this.glowLayer, dt, elapsedTotal);
  }

  public clearAll() {
    for (const layer of [this.shadowLayer, this.glowLayer]) {
      layer.lifetimes.fill(0);
      layer.alphas.fill(0);
      layer.activeCount = 0;
      (layer.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
    }
  }

  public hasActiveMotion(): boolean {
    return this.shadowLayer.activeCount > 0 || this.glowLayer.activeCount > 0;
  }
}
