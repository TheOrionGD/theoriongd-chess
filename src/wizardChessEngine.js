import * as THREE_NS from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { clone as cloneSkeleton } from 'three/examples/jsm/utils/SkeletonUtils.js';
import { soundEngine } from './soundEngine.ts';
import { SANCTUM_REALMS, normalizeRealmId, evaluateVirtualBoard, formatMoveSAN } from './remixModules.ts';
import { buildReplicatedGreatHall } from './greatHallBuilder.ts';
import { ViscousRedFluidSystem } from './bloodSpatterSystem.ts';
import { PieceTrailSystem } from './pieceTrailSystem.ts';
import { StoryDirector } from './story/storyDirector.ts';
import { selectCeasefireRepresentative } from './story/storyTimeline.ts';
import { createRoyalStoryPMREMEnvironment } from './story/royalGoldMaterials.ts';
import {
  createCircularGlowSpriteTexture,
  createSparkleStarSpriteTexture,
} from './utils/particleSprites.ts';

/** @type {any} */
const THREE = THREE_NS;
const SkeletonUtils = { clone: cloneSkeleton };

export function initWizardChess() {
    // =========================================================================
    // Constants & Board Coordinates
    // =========================================================================
    const PIECE_TYPES = ['pawn', 'rook', 'knight', 'bishop', 'queen', 'king'];
    const PIECE_VALUES = { pawn: 100, knight: 320, bishop: 330, rook: 500, queen: 900, king: 20000 };
    const BOARD_SQ_SIZE = 0.34;
    const BOARD_SURFACE_Y = 0.775;

    function boardToWorld(r, c) {
      return new THREE.Vector3(
        (c - 3.5) * BOARD_SQ_SIZE,
        BOARD_SURFACE_Y,
        (r - 3.5) * BOARD_SQ_SIZE
      );
    }

    function easeInOutCubic(x) {
      return x < 0.5 ? 4 * x * x * x : 1 - Math.pow(-2 * x + 2, 3) / 2;
    }

    function easeOutCubic(x) {
      return 1 - Math.pow(1 - x, 3);
    }

    // =========================================================================
    // Scene, Camera, Renderer, and Cathedral Lighting
    // =========================================================================
    const container = document.getElementById('canvas-container') || document.getElementById('viewport-container');
    if (container) container.innerHTML = '';
    const isAutomatedTest = Boolean(
      navigator.webdriver || new URLSearchParams(window.location.search).get('autotest') === '1'
    );
    const isSoftwareGl = (() => {
      try {
        const probe = document.createElement('canvas').getContext('webgl2');
        if (!probe) return true;
        const ext = probe.getExtension('WEBGL_debug_renderer_info');
        const param = ext ? ext.UNMASKED_RENDERER_WEBGL : probe.RENDERER;
        const gpu = String(probe.getParameter(param) || '');
        probe.getExtension('WEBGL_lose_context')?.loseContext();
        return /SwiftShader|llvmpipe|softpipe|Software|Basic Render/i.test(gpu);
      } catch {
        return false;
      }
    })();
    let renderer;
    try {
      renderer = new THREE.WebGLRenderer({
        antialias: !isSoftwareGl,
        powerPreference: isSoftwareGl ? 'default' : 'high-performance',
        preserveDrawingBuffer: isAutomatedTest
      });
    } catch (glErr) {
      try {
        renderer = new THREE.WebGLRenderer({
          antialias: false,
          powerPreference: 'default',
          failIfMajorPerformanceCaveat: false
        });
      } catch (fallbackErr) {
        console.warn('WebGL renderer unavailable:', glErr, fallbackErr);
        document.getElementById('loading-overlay')?.classList.add('hidden');
        window.dispatchEvent(new CustomEvent('wizard-chess-ready'));
        return;
      }
    }
    renderer.setSize(window.innerWidth, window.innerHeight);
    renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio, 2));
    renderer.shadowMap.enabled = !isSoftwareGl;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.shadowMap.autoUpdate = false;
    renderer.shadowMap.needsUpdate = true;
    renderer.toneMapping = THREE.ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.24;
    renderer.outputColorSpace = THREE.SRGBColorSpace;
    if (container) container.appendChild(renderer.domElement);

    renderer.domElement.addEventListener('webglcontextlost', (ev) => {
      ev.preventDefault();
    });
    renderer.domElement.addEventListener('webglcontextrestored', () => {
      renderer.shadowMap.needsUpdate = true;
    });

    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x160f06);
    scene.fog = new THREE.FogExp2(0x1c1308, 0.0135);

    // Self-contained El Dorado Great Hall PMREM Environment (70% Warm Sovereign Gold & 30% Crisp Silver reflections)
    function createCathedralPMREMEnvironment(glRenderer) {
      const pmremGen = new THREE.PMREMGenerator(glRenderer);
      pmremGen.compileEquirectangularShader();
      const envScene = new THREE.Scene();
      envScene.background = new THREE.Color(0x281e0c);
      const boxGeo = new THREE.BoxGeometry(1, 1, 1);
      const addPanel = (colorHex, intensity, pos, scl) => {
        const mat = new THREE.MeshBasicMaterial({
          color: new THREE.Color(colorHex).multiplyScalar(intensity)
        });
        const m = new THREE.Mesh(boxGeo, mat);
        m.position.fromArray(pos);
        m.scale.fromArray(scl);
        envScene.add(m);
      };
      // Bright El Dorado golden window daylight + crisp silver rim highlights + warm golden chandeliers & hearth
      addPanel(0xffeab0, 3.1, [-9.0, 5.8, 0.0], [1.2, 5.4, 18.0]);
      addPanel(0xe4eaf4, 2.1, [9.0, 5.8, 0.0], [1.2, 4.4, 16.0]);
      addPanel(0xf7dc88, 3.0, [0, 6.2, -3.5], [5.2, 1.4, 5.0]);
      addPanel(0xf7dc88, 3.0, [0, 6.2, 3.5], [5.2, 1.4, 5.0]);
      addPanel(0xf5cb64, 3.2, [0, 2.2, -11.0], [4.5, 2.8, 1.4]);
      addPanel(0xd8e0ec, 1.8, [0, 2.2, 11.0], [4.5, 2.4, 1.4]);
      addPanel(0x9a7424, 1.2, [0, -4.0, 0.0], [18.0, 1.0, 24.0]);
      const envTex = pmremGen.fromScene(envScene, 0.04).texture;
      boxGeo.dispose();
      pmremGen.dispose();
      return envTex;
    }

    const cathedralEnvMap = createCathedralPMREMEnvironment(renderer);
    let storyEnvMap = null;
    let reflectionsEnabledState = true;
    let isStoryEnvBound = false;

    scene.environment = cathedralEnvMap;
    if ('environmentIntensity' in scene) {
      scene.environmentIntensity = 0.96;
    }

    const camera = new THREE.PerspectiveCamera(40, window.innerWidth / window.innerHeight, 0.22, 240);
    camera.position.set(0, 2.22, 2.72);

    const orbitControls = new OrbitControls(camera, renderer.domElement);
    orbitControls.enableDamping = true;
    orbitControls.dampingFactor = 0.16;
    orbitControls.maxPolarAngle = Math.PI * 0.88;
    orbitControls.minPolarAngle = 0.05;
    orbitControls.minDistance = 0.95;
    orbitControls.maxDistance = 48.0;
    orbitControls.target.set(0, 0.85, -0.15);
    orbitControls.update();

    // =========================================================================
    // Feature 5: Hold Shift + Mouse Drag (Left=Rotate, Right=Pan) Axis Lock (X or Y)
    // =========================================================================
    let isShiftKeyDown = false;
    const shiftDragState = {
      active: false,
      startX: 0,
      startY: 0,
      lockedAxis: null // 'x' | 'y' | null
    };

    window.addEventListener('keydown', (e) => {
      if (e.key === 'Shift') isShiftKeyDown = true;
    });
    window.addEventListener('keyup', (e) => {
      if (e.key === 'Shift') {
        isShiftKeyDown = false;
        shiftDragState.lockedAxis = null;
      }
    });

    // Capture pointerdown BEFORE OrbitControls so Shift+LeftClick stays ROTATE (instead of OrbitControls' default Shift->PAN swap)
    renderer.domElement.addEventListener(
      'pointerdown',
      (e) => {
        shiftDragState.active = true;
        shiftDragState.startX = e.clientX;
        shiftDragState.startY = e.clientY;
        shiftDragState.lockedAxis = null;
        if (e.shiftKey) {
          isShiftKeyDown = true;
          if (e.button === 0) {
            try {
              Object.defineProperty(e, 'shiftKey', {
                get: () => false,
                configurable: true
              });
            } catch (err) {}
          }
        }
      },
      { capture: true }
    );

    window.addEventListener('pointerup', () => {
      shiftDragState.active = false;
      shiftDragState.lockedAxis = null;
    });

    const origHandleMouseMoveRotate = orbitControls._handleMouseMoveRotate.bind(orbitControls);
    orbitControls._handleMouseMoveRotate = function (event) {
      if (event.shiftKey || isShiftKeyDown) {
        const dx = Math.abs(event.clientX - shiftDragState.startX);
        const dy = Math.abs(event.clientY - shiftDragState.startY);
        if (!shiftDragState.lockedAxis && (dx > 2 || dy > 2)) {
          shiftDragState.lockedAxis = dx >= dy ? 'x' : 'y';
        }
        if (shiftDragState.lockedAxis === 'x') {
          return origHandleMouseMoveRotate({
            clientX: event.clientX,
            clientY: this._rotateStart.y
          });
        } else if (shiftDragState.lockedAxis === 'y') {
          return origHandleMouseMoveRotate({
            clientX: this._rotateStart.x,
            clientY: event.clientY
          });
        }
      } else {
        shiftDragState.lockedAxis = null;
      }
      return origHandleMouseMoveRotate(event);
    };

    const origHandleMouseMovePan = orbitControls._handleMouseMovePan.bind(orbitControls);
    orbitControls._handleMouseMovePan = function (event) {
      if (event.shiftKey || isShiftKeyDown) {
        const dx = Math.abs(event.clientX - shiftDragState.startX);
        const dy = Math.abs(event.clientY - shiftDragState.startY);
        if (!shiftDragState.lockedAxis && (dx > 2 || dy > 2)) {
          shiftDragState.lockedAxis = dx >= dy ? 'x' : 'y';
        }
        if (shiftDragState.lockedAxis === 'x') {
          return origHandleMouseMovePan({
            clientX: event.clientX,
            clientY: this._panStart.y
          });
        } else if (shiftDragState.lockedAxis === 'y') {
          return origHandleMouseMovePan({
            clientX: this._panStart.x,
            clientY: event.clientY
          });
        }
      } else {
        shiftDragState.lockedAxis = null;
      }
      return origHandleMouseMovePan(event);
    };

    // Dramatic Great Hall & Chessboard Lighting (Strict Silver-White Daylight + Champagne Gold Highlights)
    const hemiLight = new THREE.HemisphereLight(0xe6e8ec, 0x1c1d20, 0.68);
    scene.add(hemiLight);

    const keyLight = new THREE.DirectionalLight(0xf7f5ef, 2.55);
    keyLight.position.set(-4.2, 8.2, 3.8);
    keyLight.castShadow = true;
    keyLight.shadow.mapSize.width = 2048;
    keyLight.shadow.mapSize.height = 2048;
    keyLight.shadow.camera.near = 1.0;
    keyLight.shadow.camera.far = 22.0;
    const d = 3.2;
    keyLight.shadow.camera.left = -d;
    keyLight.shadow.camera.right = d;
    keyLight.shadow.camera.top = d;
    keyLight.shadow.camera.bottom = -d;
    keyLight.shadow.bias = -0.0005;
    scene.add(keyLight);

    const rimLight = new THREE.DirectionalLight(0xd4d8de, 0.78);
    rimLight.position.set(4.5, 6.0, -6.5);
    scene.add(rimLight);

    const southFillLight = new THREE.DirectionalLight(0xede6d5, 0.56);
    southFillLight.position.set(3.8, 5.5, 7.2);
    scene.add(southFillLight);

    // Build Replicated Great Hall Architecture (from user reference image) + Viscous Red Fluid System
    const greatHall = buildReplicatedGreatHall(renderer.capabilities.getMaxAnisotropy() || 8);
    scene.add(greatHall.root);
    let restoredAltarRoot = null;
    let engineAssetsReady = false;
    let pendingStoryRequest = null;

    const fluidSystem = new ViscousRedFluidSystem(scene, BOARD_SURFACE_Y);
    const pieceTrailSystem = new PieceTrailSystem(scene, BOARD_SURFACE_Y);

    const brazierLights = [];
    const brazierFireUniforms = [];
    const brazierGlowSprites = [];

    function createSoftGlowTexture() {
      const canvas = document.createElement('canvas');
      canvas.width = 256;
      canvas.height = 256;
      const ctx = canvas.getContext('2d');
      ctx.clearRect(0, 0, 256, 256);
      // Terminates cleanly at r=104 so perimeter texels stay strictly alpha=0 (zero box artifacts)
      const grad = ctx.createRadialGradient(128, 128, 2, 128, 128, 104);
      grad.addColorStop(0.0, 'rgba(255, 252, 240, 0.95)');
      grad.addColorStop(0.26, 'rgba(232, 210, 152, 0.52)');
      grad.addColorStop(0.62, 'rgba(205, 210, 218, 0.14)');
      grad.addColorStop(1.0, 'rgba(0, 0, 0, 0.0)');
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(128, 128, 104, 0, Math.PI * 2);
      ctx.fill();
      const tex = new THREE.CanvasTexture(canvas);
      tex.colorSpace = THREE.SRGBColorSpace;
      return tex;
    }

    // Strip the 14 tiny static icosphere spark balls baked above Opt8_Brazier_Flame_Mid (y > 1.26, height < 0.10)
    // while preserving 100% of the sculpted flame tongues (which start at y = 0.59..0.61)
    function stripIcosphereSparksFromFlameGeometry(geometry) {
      if (!geometry || !geometry.attributes || !geometry.attributes.position) return;
      const pos = geometry.attributes.position;
      if (geometry.index) {
        const idx = geometry.index.array;
        for (let i = 0; i < idx.length; i += 3) {
          const i0 = idx[i];
          const i1 = idx[i + 1];
          const i2 = idx[i + 2];
          const y0 = pos.getY(i0);
          const y1 = pos.getY(i1);
          const y2 = pos.getY(i2);
          const minY = Math.min(y0, y1, y2);
          if (minY > 1.25) {
            idx[i] = 0;
            idx[i + 1] = 0;
            idx[i + 2] = 0;
          }
        }
        geometry.index.needsUpdate = true;
      } else {
        for (let i = 0; i < pos.count; i += 3) {
          const y0 = pos.getY(i);
          const y1 = pos.getY(i + 1);
          const y2 = pos.getY(i + 2);
          if (Math.min(y0, y1, y2) > 1.25) {
            pos.setXYZ(i, 0, 0, 0);
            pos.setXYZ(i + 1, 0, 0, 0);
            pos.setXYZ(i + 2, 0, 0, 0);
          }
        }
        pos.needsUpdate = true;
      }
    }

    // =========================================================================
    // Cathedral Room Boundary Clamping (Floor, Ceiling, Side & End Walls)
    // & Solid Cylindrical Column Collision / Circumferential Sliding Solver
    // =========================================================================
    const CATHEDRAL_BOUNDS = {
      minX: -12.4,
      maxX: 12.4,
      minY: 0.34,
      maxY: 20.5,
      minZ: -21.8,
      maxZ: 22.0
    };

    // Great Hall monumental compound piers (matches greatHallBuilder.ts 49m x 29m x 23.6m Doom Citadel nave)
    const CATHEDRAL_COLUMN_ROWS = [
      { z: -19.2, xAbs: 13.65 },
      { z: -12.8, xAbs: 13.65 },
      { z: -6.4,  xAbs: 13.65 },
      { z: 0.0,   xAbs: 13.65 },
      { z: 6.4,   xAbs: 13.65 },
      { z: 12.8,  xAbs: 13.65 },
      { z: 19.2,  xAbs: 13.65 }
    ];
    const CATHEDRAL_SOLID_PILLARS = [
      ...CATHEDRAL_COLUMN_ROWS.flatMap(({ z, xAbs }) => [
        { x: -xAbs, z, r: 1.25, maxY: 21.0, isColumn: true },
        { x: xAbs,  z, r: 1.25, maxY: 21.0, isColumn: true }
      ]),
      { x: -13.35, z: -23.15, r: 1.45, maxY: 16.5, isColumn: true },
      { x: 13.35,  z: -23.15, r: 1.45, maxY: 16.5, isColumn: true },
      { x: -13.35, z: 23.15,  r: 1.45, maxY: 16.5, isColumn: true },
      { x: 13.35,  z: 23.15,  r: 1.45, maxY: 16.5, isColumn: true }
    ];

    function clampPointToCathedralRoom(pt, isTarget = false) {
      const margin = isTarget ? 0.15 : 0.0;
      pt.x = Math.max(CATHEDRAL_BOUNDS.minX - margin, Math.min(CATHEDRAL_BOUNDS.maxX + margin, pt.x));
      pt.z = Math.max(CATHEDRAL_BOUNDS.minZ - margin, Math.min(CATHEDRAL_BOUNDS.maxZ + margin, pt.z));
      // Account for the soaring 23.6m Doom Cathedral vaulted roof slope
      const roofDrop = Math.abs(pt.x) * 0.58;
      const localMaxY = Math.min(CATHEDRAL_BOUNDS.maxY, 22.4 - roofDrop);
      const localMinY = isTarget ? 0.20 : CATHEDRAL_BOUNDS.minY;
      pt.y = Math.max(localMinY, Math.min(localMaxY, pt.y));
    }

    function enforceCathedralBoundsAndSolidColumns(prevPos, curPos, targetPos) {
      clampPointToCathedralRoom(targetPos, true);
      clampPointToCathedralRoom(curPos, false);

      if (isAnimatingMove) {
        if (Math.abs(curPos.x) < 2.48 && Math.abs(curPos.z) < 2.38) {
          curPos.y = Math.max(curPos.y, BOARD_SURFACE_Y + 0.30);
        }
        return;
      }

      const x0 = prevPos ? prevPos.x : curPos.x;
      const z0 = prevPos ? prevPos.z : curPos.z;
      let x1 = curPos.x;
      let z1 = curPos.z;
      const moveDx = x1 - x0;
      const moveDz = z1 - z0;
      const moveLenSq = moveDx * moveDx + moveDz * moveDz;
      const moveLen = Math.sqrt(moveLenSq);
      const isContinuousStep = Boolean(prevPos) && moveLen > 1e-5 && moveLen < 8.0;

      for (const p of CATHEDRAL_SOLID_PILLARS) {
        if (curPos.y > p.maxY) continue;

        let tClosest = 1.0;
        if (isContinuousStep) {
          tClosest = ((p.x - x0) * moveDx + (p.z - z0) * moveDz) / moveLenSq;
          tClosest = Math.max(0.0, Math.min(1.0, tClosest));
        }
        const cxSeg = x0 + moveDx * tClosest;
        const czSeg = z0 + moveDz * tClosest;
        const dSeg = isContinuousStep ? Math.hypot(cxSeg - p.x, czSeg - p.z) : Infinity;
        const dEnd = Math.hypot(x1 - p.x, z1 - p.z);

        if (dSeg < p.r || dEnd < p.r) {
          if (typeof window.__wizardChessTelemetry === 'object' && window.__wizardChessTelemetry && p.isColumn) {
            window.__wizardChessTelemetry.columnDeflections = (window.__wizardChessTelemetry.columnDeflections || 0) + 1;
          }

          if (isContinuousStep) {
            // Smooth tangential circumferential slide around the column
            const startAng = Math.atan2(z0 - p.z, x0 - p.x);
            const endAng = Math.atan2(z1 - p.z, x1 - p.x);
            let deltaAng = endAng - startAng;
            while (deltaAng > Math.PI) deltaAng -= Math.PI * 2;
            while (deltaAng < -Math.PI) deltaAng += Math.PI * 2;

            // Project step onto unit tangent at startAng; if pushing dead-on into column center, bias toward center aisle
            const tanX = -Math.sin(startAng);
            const tanZ = Math.cos(startAng);
            let tangMove = moveDx * tanX + moveDz * tanZ;
            if (Math.abs(tangMove) < moveLen * 0.18) {
              const aisleSign = (p.x >= 0 ? -1 : 1) * Math.sign(moveDz || 1);
              tangMove = (tangMove >= 0 ? 1 : aisleSign || 1) * moveLen * 0.65;
            }
            const arcStep = Math.sign(deltaAng || tangMove || 1) * Math.max(Math.abs(deltaAng), Math.min(Math.PI * 0.35, Math.abs(tangMove) / p.r));
            const newAng = startAng + arcStep;
            x1 = p.x + Math.cos(newAng) * p.r;
            z1 = p.z + Math.sin(newAng) * p.r;
          } else {
            const radX = x1 - p.x;
            const radZ = z1 - p.z;
            const radLen = Math.hypot(radX, radZ);
            if (radLen > 1e-4) {
              x1 = p.x + (radX / radLen) * p.r;
              z1 = p.z + (radZ / radLen) * p.r;
            } else {
              x1 = p.x + (p.x >= 0 ? -p.r : p.r);
              z1 = p.z;
            }
          }
        }
      }

      // Solid Black Marble Altar (4.40m x 4.20m slab + pedestal) & Chessboard collision
      // Prevents the camera from passing down through either the chessboard OR the surrounding black marble altar rim
      const ALTAR_TOP_Y = 0.722;
      const ALTAR_HALF_X = 2.48; // 2.22m black marble slab half-width + 0.26m camera frustum near-clip margin
      const ALTAR_HALF_Z = 2.38; // 2.12m black marble slab half-depth + 0.26m camera frustum near-clip margin
      const BOARD_HALF_XZ = 1.66;
      if (Math.abs(targetPos.x) < 2.36 && Math.abs(targetPos.z) < 2.26) {
        const minTargetY =
          Math.abs(targetPos.x) < 1.56 && Math.abs(targetPos.z) < 1.56
            ? BOARD_SURFACE_Y + 0.05
            : ALTAR_TOP_Y + 0.05;
        if (targetPos.y < minTargetY) {
          targetPos.y = minTargetY;
        }
      }
      if (Math.abs(x1) < ALTAR_HALF_X && Math.abs(z1) < ALTAR_HALF_Z) {
        const isOverChessboard = Math.abs(x1) < BOARD_HALF_XZ && Math.abs(z1) < BOARD_HALF_XZ;
        const solidAltarTopY = isOverChessboard ? (BOARD_SURFACE_Y + 0.25) : (ALTAR_TOP_Y + 0.28); // 1.035m on board, 1.002m on black marble altar
        if (curPos.y < solidAltarTopY) {
          const wasInsideAltarFootprint =
            Boolean(prevPos) &&
            Math.abs(x0) < ALTAR_HALF_X - 0.005 &&
            Math.abs(z0) < ALTAR_HALF_Z - 0.005;
          const wasAboveAltarSlab =
            wasInsideAltarFootprint ||
            (Boolean(prevPos) && prevPos.y >= ALTAR_TOP_Y - 0.04) ||
            curPos.y >= ALTAR_TOP_Y - 0.10;
          if (wasAboveAltarSlab) {
            curPos.y = Math.max(curPos.y, solidAltarTopY);
          } else {
            const penX = ALTAR_HALF_X - Math.abs(x1);
            const penZ = ALTAR_HALF_Z - Math.abs(z1);
            if (penX < penZ) {
              x1 = (x1 >= 0 ? 1 : -1) * ALTAR_HALF_X;
            } else {
              z1 = (z1 >= 0 ? 1 : -1) * ALTAR_HALF_Z;
            }
          }
        }
      }

      // Solid Marble & Obsidian Chess Pieces collision during manual camera movement
      // (Bypassed when isAnimatingMove is true so automated duel/attack camera choreography never gets pinned between statues)
      if (
        !isAnimatingMove &&
        curPos.y < BOARD_SURFACE_Y + 0.85 &&
        typeof boardState === 'object' &&
        Array.isArray(boardState)
      ) {
        const pieceRad = 0.185;
        for (let r = 0; r < 8; r++) {
          const row = boardState[r];
          if (!row) continue;
          for (let c = 0; c < 8; c++) {
            const pc = row[c];
            if (!pc || !pc.mesh || !pc.mesh.parent) continue;
            const px = pc.mesh.position.x;
            const pz = pc.mesh.position.z;
            const pieceH = (typeof PIECE_HEIGHTS === 'object' && PIECE_HEIGHTS[pc.type]) ? PIECE_HEIGHTS[pc.type] : 0.42;
            const pieceTopY = pc.mesh.position.y + pieceH + 0.10;
            if (curPos.y >= pieceTopY) continue;

            let tPiece = 1.0;
            if (isContinuousStep) {
              tPiece = ((px - x0) * moveDx + (pz - z0) * moveDz) / moveLenSq;
              tPiece = Math.max(0.0, Math.min(1.0, tPiece));
            }
            const cxP = x0 + moveDx * tPiece;
            const czP = z0 + moveDz * tPiece;
            const dSegP = isContinuousStep ? Math.hypot(cxP - px, czP - pz) : Infinity;
            const dEndP = Math.hypot(x1 - px, z1 - pz);

            if (dSegP < pieceRad || dEndP < pieceRad) {
              if (
                prevPos &&
                prevPos.y >= pieceTopY - 0.08 &&
                Math.hypot(x0 - px, z0 - pz) < pieceRad * 0.85
              ) {
                curPos.y = Math.max(curPos.y, pieceTopY);
              } else {
                const radX = x1 - px;
                const radZ = z1 - pz;
                const radLen = Math.hypot(radX, radZ);
                if (radLen > 1e-4) {
                  x1 = px + (radX / radLen) * pieceRad;
                  z1 = pz + (radZ / radLen) * pieceRad;
                } else {
                  x1 = px + pieceRad;
                }
              }
            }
          }
        }
      }

      curPos.x = x1;
      curPos.z = z1;
      clampPointToCathedralRoom(curPos, false);

      // Update minimum column clearance telemetry across all 12 freestanding columns
      if (typeof window.__wizardChessTelemetry === 'object' && window.__wizardChessTelemetry) {
        let minClear = Infinity;
        for (const p of CATHEDRAL_SOLID_PILLARS) {
          if (!p.isColumn) continue;
          const d = Math.hypot(curPos.x - p.x, curPos.z - p.z);
          if (d < minClear) minClear = d;
        }
        window.__wizardChessTelemetry.lastColumnClearance = Number(minClear.toFixed(3));
        if (
          window.__wizardChessTelemetry.minColumnClearance === undefined ||
          minClear < window.__wizardChessTelemetry.minColumnClearance
        ) {
          window.__wizardChessTelemetry.minColumnClearance = Number(minClear.toFixed(3));
        }
      }
    }

    function createSculptedFlameTongueShader(cfg) {
      const uniforms = {
        uTime: { value: 0 },
        uZMin: { value: cfg.zMin },
        uZMax: { value: cfg.zMax },
        uLayerSeed: { value: cfg.layerSeed },
        uStrength: { value: cfg.strength },
        uOpacity: { value: cfg.opacity },
        uBaseColor: { value: new THREE.Color(...cfg.baseColor) },
        uMidColor: { value: new THREE.Color(...cfg.midColor) },
        uTipColor: { value: new THREE.Color(...cfg.tipColor) }
      };
      brazierFireUniforms.push(uniforms);

      return new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          uniform float uTime;
          uniform float uZMin;
          uniform float uZMax;
          uniform float uLayerSeed;
          varying vec3 vLocalPos;
          varying vec3 vWorldPos;
          varying vec3 vWorldNormal;
          varying float vHeightNorm;

          void main() {
            vec3 pos = position;
            float h = clamp((pos.y - uZMin) / max(0.01, uZMax - uZMin), 0.0, 1.0);
            vHeightNorm = h;

            // Each brazier is centered at X = +/- 3.65, Z = 0.65 in local mesh space (world Z = 0.00)
            vec2 bCenter = vec2(sign(pos.x) * 3.65, 0.65);
            vec2 relXZ = vec2(pos.x, pos.z) - bCenter;

            // Distinct phase per sculpted tongue & fire layer so all 27 tongues dance independently
            float tonguePhase = relXZ.x * 14.0 + relXZ.y * 12.0 + uLayerSeed * 1.9;
            float sway = pow(h, 1.05);

            // Multi-frequency upward-propagating lateral flame wave (pinned at h = 0 in the logs)
            float waveX = sin(pos.y * 4.6 - uTime * 6.4 + tonguePhase) * 0.088
                        + cos(pos.y * 8.2 - uTime * 9.8 + tonguePhase * 1.35) * 0.048;
            float waveZ = cos(pos.y * 4.3 - uTime * 5.9 + tonguePhase * 1.15) * 0.088
                        + sin(pos.y * 7.8 - uTime * 9.1 + tonguePhase * 0.85) * 0.048;

            // Swirling thermal vortex twist + radial breathing around each brazier bowl
            float twistAngle = sin(uTime * 4.2 + pos.y * 4.5 + uLayerSeed) * 0.30 * sway;
            float cA = cos(twistAngle);
            float sA = sin(twistAngle);
            vec2 twistedXZ = vec2(relXZ.x * cA - relXZ.y * sA, relXZ.x * sA + relXZ.y * cA);
            float radialPulse = 1.0 + sin(uTime * 5.2 - h * 4.0 + tonguePhase) * 0.14 * sway;

            pos.x = bCenter.x + twistedXZ.x * radialPulse + waveX * sway;
            pos.z = bCenter.y + twistedXZ.y * radialPulse + waveZ * sway;

            // Active vertical flame-tongue licking (base h = 0 stays strictly anchored at uZMin)
            float lickStretch = 1.0 + (
              sin(uTime * 5.8 + tonguePhase * 1.3) * 0.22 +
              cos(uTime * 9.2 - tonguePhase * 0.9) * 0.12
            ) * smoothstep(0.05, 0.85, h);
            pos.y = uZMin + (pos.y - uZMin) * lickStretch;

            vLocalPos = pos;
            vec4 worldPosition = modelMatrix * vec4(pos, 1.0);
            vWorldPos = worldPosition.xyz;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * viewMatrix * worldPosition;
          }
        `,
        fragmentShader: `
          uniform float uTime;
          uniform float uZMin;
          uniform float uZMax;
          uniform float uLayerSeed;
          uniform float uStrength;
          uniform float uOpacity;
          uniform vec3 uBaseColor;
          uniform vec3 uMidColor;
          uniform vec3 uTipColor;
          varying vec3 vLocalPos;
          varying vec3 vWorldPos;
          varying vec3 vWorldNormal;
          varying float vHeightNorm;

          float hash3(vec3 p) {
            p = fract(p * vec3(443.897, 441.423, 437.195));
            p += dot(p, p.yzx + 19.19);
            return fract((p.x + p.y) * p.z);
          }

          float noise3(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(
                mix(hash3(i + vec3(0.0, 0.0, 0.0)), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x),
                f.y
              ),
              mix(
                mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x),
                f.y
              ),
              f.z
            );
          }

          void main() {
            float h = clamp(vHeightNorm, 0.0, 1.0);
            vec3 V = normalize(cameraPosition - vWorldPos);
            vec3 N = normalize(vWorldNormal);

            // Real-time port of Cycles LayerWeight.Facing^2.4 gaseous feathering
            float facing = clamp(abs(dot(N, V)), 0.0, 1.0);
            float powFacing = pow(facing, 2.25);

            // Fast upward-convecting 3D flame turbulence that actively carves the flame tips
            float n1 = noise3(vec3(vLocalPos.x * 5.4, vLocalPos.y * 4.8 - uTime * 6.8, vLocalPos.z * 5.4 + uLayerSeed));
            float n2 = noise3(vec3(vLocalPos.x * 10.2 + 1.9, vLocalPos.y * 8.5 - uTime * 10.5, vLocalPos.z * 10.2 - uLayerSeed));
            float shimmer = mix(n1, n2, 0.45);

            // Dynamic tip erosion so flame tongues visibly lick up and recede
            float erodedH = clamp(h + (shimmer - 0.48) * 0.42 * smoothstep(0.08, 0.85, h), 0.0, 1.0);

            // Combine eroded height and (1.0 - facing) so grazing edges shift toward fiery orange-crimson
            float heatCoord = clamp(erodedH + (1.0 - facing) * 0.36 + (shimmer - 0.5) * 0.22, 0.0, 1.0);
            vec3 col = mix(uBaseColor, uMidColor, smoothstep(0.0, 0.45, heatCoord));
            col = mix(col, uTipColor, smoothstep(0.45, 0.90, heatCoord));

            float zAlpha = mix(0.96, 0.72, smoothstep(0.0, 0.68, erodedH)) * (1.0 - smoothstep(0.64, 0.98, erodedH));
            float baseSoft = smoothstep(0.0, 0.06, h);
            float flickerPulse = 0.76 + 0.48 * shimmer;
            float alpha = clamp(zAlpha * baseSoft * powFacing * uOpacity * flickerPulse, 0.0, 1.0);
            if (alpha < 0.004) discard;

            gl_FragColor = vec4(col * uStrength, alpha);
          }
        `,
        transparent: true,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
        side: THREE.DoubleSide
      });
    }

    function createCharredEmberLogsShader() {
      const uniforms = {
        uTime: { value: 0 }
      };
      brazierFireUniforms.push(uniforms);

      return new THREE.ShaderMaterial({
        uniforms,
        vertexShader: `
          varying vec3 vLocalPos;
          varying vec3 vWorldNormal;
          void main() {
            vLocalPos = position;
            vWorldNormal = normalize(mat3(modelMatrix) * normal);
            gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
          }
        `,
        fragmentShader: `
          uniform float uTime;
          varying vec3 vLocalPos;
          varying vec3 vWorldNormal;

          float hash3(vec3 p) {
            p = fract(p * vec3(443.897, 441.423, 437.195));
            p += dot(p, p.yzx + 19.19);
            return fract((p.x + p.y) * p.z);
          }

          float noise3(vec3 p) {
            vec3 i = floor(p);
            vec3 f = fract(p);
            f = f * f * (3.0 - 2.0 * f);
            return mix(
              mix(
                mix(hash3(i + vec3(0.0, 0.0, 0.0)), hash3(i + vec3(1.0, 0.0, 0.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 0.0)), hash3(i + vec3(1.0, 1.0, 0.0)), f.x),
                f.y
              ),
              mix(
                mix(hash3(i + vec3(0.0, 0.0, 1.0)), hash3(i + vec3(1.0, 0.0, 1.0)), f.x),
                mix(hash3(i + vec3(0.0, 1.0, 1.0)), hash3(i + vec3(1.0, 1.0, 1.0)), f.x),
                f.y
              ),
              f.z
            );
          }

          void main() {
            // Dark charred timber bark (#0B0807) fissured with glowing incandescent 2200K orange cracks & glowing coal bed base
            float nCrack = noise3(vLocalPos * 18.0);
            float nFine = noise3(vLocalPos * 38.0 + vec3(0.0, uTime * 0.25, 0.0));
            float pulse = 0.88 + 0.12 * sin(uTime * 2.3 + vLocalPos.x * 4.0 + vLocalPos.z * 4.0);

            // Lower coal cone (y < 0.59) vs upper charred logs (y >= 0.59)
            float isCoalBed = 1.0 - smoothstep(0.56, 0.61, vLocalPos.y);
            float crackMask = smoothstep(0.68, 0.88, nCrack * 0.7 + nFine * 0.3);
            float underGlow = clamp(-vWorldNormal.y * 0.45 + 0.35, 0.0, 1.0) * smoothstep(0.72, 0.56, vLocalPos.y);

            vec3 charBark = vec3(0.035, 0.025, 0.020);
            vec3 emberOrange = vec3(1.0, 0.36, 0.04) * 1.45 * pulse;
            vec3 hotCoal = vec3(1.0, 0.58, 0.12) * 1.65 * pulse;

            float emberWeight = clamp(isCoalBed * (0.45 + 0.55 * nFine) + crackMask * 0.85 + underGlow * 0.45, 0.0, 1.0);
            vec3 col = mix(charBark, emberOrange, emberWeight);
            col = mix(col, hotCoal, smoothstep(0.72, 0.96, emberWeight));

            gl_FragColor = vec4(col, 1.0);
          }
        `
      });
    }

    const brazierHaloCores = [];
    const brazierHaloOuters = [];

    function createBrazierWarmGlowHalos() {
      const glowTex = createCircularGlowSpriteTexture(
        'rgba(255, 250, 232, 0.96)',
        'rgba(255, 198, 108, 0.50)',
        'rgba(232, 140, 48, 0.0)',
        128
      );
      const brazierCenters = [
        { x: -3.65, y: 0.56, z: 0.00, seed: 1.3 },
        { x: 3.65, y: 0.56, z: 0.00, seed: 5.8 }
      ];

      for (const b of brazierCenters) {
        // Layer 1: Inner warm hearth core glow halo centered in the flame body
        const coreGlowMat = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xffb866,
          transparent: true,
          opacity: 0.42,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const coreSprite = new THREE.Sprite(coreGlowMat);
        coreSprite.position.set(b.x, b.y + 0.28, b.z);
        coreSprite.scale.set(1.15, 1.25, 1.0);
        coreSprite.userData = { baseOpacity: 0.42, seed: b.seed };
        scene.add(coreSprite);
        brazierGlowSprites.push(coreSprite);
        brazierHaloCores.push(coreSprite);

        // Layer 2: Wide, soft atmospheric warm glow halo bathing the surrounding air & ironwork
        const haloGlowMat = new THREE.SpriteMaterial({
          map: glowTex,
          color: 0xff8524,
          transparent: true,
          opacity: 0.28,
          depthWrite: false,
          blending: THREE.AdditiveBlending
        });
        const haloSprite = new THREE.Sprite(haloGlowMat);
        haloSprite.position.set(b.x, b.y + 0.38, b.z);
        haloSprite.scale.set(2.45, 2.30, 1.0);
        haloSprite.userData = { baseOpacity: 0.28, seed: b.seed + 2.1 };
        scene.add(haloSprite);
        brazierGlowSprites.push(haloSprite);
        brazierHaloOuters.push(haloSprite);
      }
    }

    // Floating Atmospheric Gold-Silver Star Sparkles & Orbs across the Colossal Cathedral
    const EMBER_COUNT = 190;
    const emberPositions = new Float32Array(EMBER_COUNT * 3);
    const emberSeeds = new Float32Array(EMBER_COUNT * 3);
    for (let i = 0; i < EMBER_COUNT; i++) {
      const fromHearth = i < 55;
      if (fromHearth) {
        emberPositions[i * 3] = (Math.random() - 0.5) * 4.4;
        emberPositions[i * 3 + 1] = 0.8 + Math.random() * 5.2;
        emberPositions[i * 3 + 2] = -23.2 + Math.random() * 2.2;
      } else {
        emberPositions[i * 3] = (Math.random() - 0.5) * 22.0;
        emberPositions[i * 3 + 1] = 1.2 + Math.random() * 15.2;
        emberPositions[i * 3 + 2] = (Math.random() - 0.5) * 40.0;
      }
      emberSeeds[i * 3] = Math.random() * Math.PI * 2;
      emberSeeds[i * 3 + 1] = fromHearth ? (0.36 + Math.random() * 0.42) : (0.08 + Math.random() * 0.16);
      emberSeeds[i * 3 + 2] = fromHearth ? 1.0 : 0.0;
    }
    const emberGeo = new THREE.BufferGeometry();
    emberGeo.setAttribute('position', new THREE.BufferAttribute(emberPositions, 3));
    const emberGlowTex = createSparkleStarSpriteTexture(
      '#fffce8',
      '#f6ce6c',
      'rgba(218, 165, 58, 0.0)',
      128
    );
    const emberMat = new THREE.PointsMaterial({
      color: 0xf0d27a,
      map: emberGlowTex,
      size: 0.21,
      transparent: true,
      opacity: 0.74,
      alphaTest: 0.008,
      depthWrite: false,
      blending: THREE.AdditiveBlending,
      sizeAttenuation: true
    });
    const arcaneEmbers = new THREE.Points(emberGeo, emberMat);
    arcaneEmbers.frustumCulled = false;
    scene.add(arcaneEmbers);

    const sideWinLights = [];
    const cathedralGlassMats = [];
    const cathedralAmberGlassMats = [];

    // Crimson Impact Flash Light for strike-down & fluid spatter bursts (kept visible=true with intensity=0 when idle)
    const impactFlashLight = new THREE.PointLight(0xb80e18, 0, 6.2, 1.5);
    impactFlashLight.visible = true;
    scene.add(impactFlashLight);

    // =========================================================================
    // Materials for White & Black Sculpted Stone Chess Pieces (Gold/Silver/Grey/Black/White)
    // =========================================================================
    const whitePieceMat = new THREE.MeshStandardMaterial({
      color: 0xf2f2f0,
      roughness: 0.30,
      metalness: 0.06
    });

    const blackPieceMat = new THREE.MeshStandardMaterial({
      color: 0x18191c,
      roughness: 0.24,
      metalness: 0.28
    });

    const goldTrimMat = new THREE.MeshStandardMaterial({
      color: 0xd4af37,
      roughness: 0.24,
      metalness: 0.90
    });

    const forgedSteelMat = new THREE.MeshStandardMaterial({
      color: 0xdce1e8,
      roughness: 0.18,
      metalness: 0.92,
      emissive: 0x1c1e22,
      emissiveIntensity: 0.20
    });

    const lightSqMat = new THREE.MeshStandardMaterial({
      color: 0xe2e3e5,
      roughness: 0.34,
      metalness: 0.06
    });
    const darkSqMat = new THREE.MeshStandardMaterial({
      color: 0x151619,
      roughness: 0.26,
      metalness: 0.20
    });

    // =========================================================================
    // Asset Loading (Cathedral GLB + 12 Rigged Piece GLBs)
    // =========================================================================
    const gltfLoader = new GLTFLoader();
    const pieceTemplates = {};
    const activeMixers = [];
    const shatterDebris = [];
    const clock = new THREE.Clock();

    const boardGroup = new THREE.Group();
    scene.add(boardGroup);
    const persistentHighlightsGroup = new THREE.Group();
    scene.add(persistentHighlightsGroup);
    const hintHighlightsGroup = new THREE.Group();
    scene.add(hintHighlightsGroup);
    const squareHighlightsGroup = new THREE.Group();
    scene.add(squareHighlightsGroup);
    const boardSquareMeshes = [];

    const boardCoordMats = [];
    const boardCoordMeshes = [];
    const boardCoordRedrawCallbacks = [];
    const obsidianAltarMeshes = [];
    const outerRuneMeshes = [];

    function buildChessBoardGrid() {
      const tileH = 0.036;
      const sqGeo = new THREE.BoxGeometry(BOARD_SQ_SIZE * 0.985, tileH, BOARD_SQ_SIZE * 0.985);

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const isLight = (r + c) % 2 === 0;
          const sqMesh = new THREE.Mesh(sqGeo, isLight ? lightSqMat : darkSqMat);
          const pos = boardToWorld(r, c);
          sqMesh.position.set(pos.x, BOARD_SURFACE_Y - tileH * 0.5, pos.z);
          sqMesh.receiveShadow = true;
          sqMesh.userData = { r, c, isSquare: true };
          boardGroup.add(sqMesh);
          boardSquareMeshes.push(sqMesh);
        }
      }

      // Restore the original sleek sculpted Golden Border Frame around the 8x8 tiles (1.36m .. 1.42m)
      const boardSpan = 8.0 * BOARD_SQ_SIZE; // 2.72m
      const halfB = 4.0 * BOARD_SQ_SIZE;     // 1.36m
      const rimW = 0.06;
      const rimH = 0.042;
      const horizGeo = new THREE.BoxGeometry(halfB * 2 + rimW * 2, rimH, rimW);
      const vertGeo = new THREE.BoxGeometry(rimW, rimH, halfB * 2);
      for (const s of [-1, 1]) {
        const hBar = new THREE.Mesh(horizGeo, goldTrimMat);
        hBar.position.set(0, BOARD_SURFACE_Y - rimH * 0.45, s * (halfB + rimW * 0.5));
        hBar.receiveShadow = true;
        boardGroup.add(hBar);

        const vBar = new THREE.Mesh(vertGeo, goldTrimMat);
        vBar.position.set(s * (halfB + rimW * 0.5), BOARD_SURFACE_Y - rimH * 0.45, 0);
        vBar.receiveShadow = true;
        boardGroup.add(vBar);
      }

      // Engraved Classical Latin Letters (A–H) & Rank Numbers (1–8) inlaid cleanly on the Obsidian Altar apron
      // between the original Golden Rim (1.42m) and the restored original Golden Runes Outer Layer (1.525m..1.886m)
      const maxAniso = renderer.capabilities.getMaxAnisotropy() || 8;

      function createEngravedStripTexture(labels, isHorizontal) {
        const canvas = document.createElement('canvas');
        canvas.width = isHorizontal ? 2048 : 256;
        canvas.height = isHorizontal ? 256 : 2048;
        const ctx = canvas.getContext('2d');

        const draw = () => {
          ctx.clearRect(0, 0, canvas.width, canvas.height);

          const cellSize = (isHorizontal ? canvas.width : canvas.height) / 8;

          // Subtle engraved classical dots separating the 8 coordinates
          ctx.fillStyle = 'rgba(255, 255, 255, 0.36)';
          for (let i = 1; i < 8; i++) {
            const pos = i * cellSize;
            ctx.beginPath();
            if (isHorizontal) {
              ctx.arc(pos, canvas.height * 0.5, 4.5, 0, Math.PI * 2);
            } else {
              ctx.arc(canvas.width * 0.5, pos, 4.5, 0, Math.PI * 2);
            }
            ctx.fill();
          }

          // Bold classical Roman/Latin serif capitals
          ctx.font = '700 154px "Cinzel", Georgia, "Times New Roman", serif';
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillStyle = '#ffffff';
          ctx.shadowColor = 'rgba(255, 255, 255, 0.25)';
          ctx.shadowBlur = 4;

          for (let i = 0; i < 8; i++) {
            const center = (i + 0.5) * cellSize;
            if (isHorizontal) {
              ctx.fillText(labels[i], center, canvas.height * 0.53);
            } else {
              ctx.fillText(labels[i], canvas.width * 0.5, center + 4);
            }
          }
        };

        draw();
        const tex = new THREE.CanvasTexture(canvas);
        tex.colorSpace = THREE.SRGBColorSpace;
        tex.anisotropy = maxAniso;
        tex.needsUpdate = true;
        boardCoordRedrawCallbacks.push(() => {
          draw();
          tex.needsUpdate = true;
        });
        return tex;
      }

      const makeCoordMat = (tex) => {
        const mat = new THREE.MeshStandardMaterial({
          map: tex,
          color: 0xf2d67c,
          emissive: 0x6b5318,
          emissiveMap: tex,
          emissiveIntensity: 0.45,
          roughness: 0.24,
          metalness: 0.84,
          transparent: true,
          alphaTest: 0.04,
          depthWrite: false,
          polygonOffset: true,
          polygonOffsetFactor: -2,
          polygonOffsetUnits: -2
        });
        boardCoordMats.push(mat);
        return mat;
      };

      // Placed flush at Y = 0.7225 on the original Obsidian Altar top (Y = 0.720), centered at 1.472m
      const coordOffset = 1.472;
      const labelY = 0.7228;
      const stripW = 0.092;

      // South File Strip (+Z, upright for White: A -> H left to right)
      const southGeo = new THREE.PlaneGeometry(boardSpan, stripW);
      southGeo.rotateX(-Math.PI / 2);
      const southMesh = new THREE.Mesh(
        southGeo,
        makeCoordMat(createEngravedStripTexture(['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H'], true))
      );
      southMesh.position.set(0, labelY, coordOffset);
      southMesh.renderOrder = 3;
      boardGroup.add(southMesh);
      boardCoordMeshes.push(southMesh);

      // North File Strip (-Z, rotated 180° so Black reads H -> A upright left-to-right matching exact files)
      const northGeo = new THREE.PlaneGeometry(boardSpan, stripW);
      northGeo.rotateX(-Math.PI / 2);
      const northMesh = new THREE.Mesh(
        northGeo,
        makeCoordMat(createEngravedStripTexture(['H', 'G', 'F', 'E', 'D', 'C', 'B', 'A'], true))
      );
      northMesh.position.set(0, labelY, -coordOffset);
      northMesh.rotation.y = Math.PI;
      northMesh.renderOrder = 3;
      boardGroup.add(northMesh);
      boardCoordMeshes.push(northMesh);

      // West Rank Strip (-X, upright for White: 8 at -Z down to 1 at +Z)
      const westGeo = new THREE.PlaneGeometry(stripW, boardSpan);
      westGeo.rotateX(-Math.PI / 2);
      const westMesh = new THREE.Mesh(
        westGeo,
        makeCoordMat(createEngravedStripTexture(['8', '7', '6', '5', '4', '3', '2', '1'], false))
      );
      westMesh.position.set(-coordOffset, labelY, 0);
      westMesh.renderOrder = 3;
      boardGroup.add(westMesh);
      boardCoordMeshes.push(westMesh);

      // East Rank Strip (+X, rotated 180° so Black reads 1 at +Z down to 8 at -Z upright)
      const eastGeo = new THREE.PlaneGeometry(stripW, boardSpan);
      eastGeo.rotateX(-Math.PI / 2);
      const eastMesh = new THREE.Mesh(
        eastGeo,
        makeCoordMat(createEngravedStripTexture(['1', '2', '3', '4', '5', '6', '7', '8'], false))
      );
      eastMesh.position.set(coordOffset, labelY, 0);
      eastMesh.rotation.y = Math.PI;
      eastMesh.renderOrder = 3;
      boardGroup.add(eastMesh);
      boardCoordMeshes.push(eastMesh);

      if (typeof document !== 'undefined' && document.fonts && document.fonts.ready) {
        document.fonts.ready.then(() => {
          for (const redraw of boardCoordRedrawCallbacks) redraw();
        });
      }
    }

    buildChessBoardGrid();

    // =========================================================================
    // Native Baked Wall/Column Stone (Original Ashlar) & Floor Stone (Abbey Flagstone)
    // =========================================================================
    const WALL_STONE_LOOKS = [
      {
        name: 'Original Ashlar',
        fullName: 'Original Ashlar',
        useOriginalBaked: true,
        roughness: 0.78,
        normalScale: 1.18,
        colNormalScale: 1.06
      }
    ];

    const FLOOR_STONE_LOOKS = [
      {
        name: 'Abbey Flagstone',
        fullName: 'Abbey Flagstone',
        useOriginalBaked: true,
        roughness: 0.80,
        metalness: 0.02,
        normalScale: 1.18
      }
    ];

    let currentWallStoneLookIdx = 0;
    let currentFloorStoneLookIdx = 0;
    const cathedralWallMats = [];
    const cathedralColumnMats = [];
    const cathedralFloorMats = [];

    // Precomputed 128x128 tileable micro-chisel grain DataTexture (replaces 32 per-pixel 3D hashes every frame)
    const stoneMicroGrainTex = (() => {
      const size = 128;
      const data = new Uint8Array(size * size * 4);
      const fract = (v) => v - Math.floor(v);
      const hash2 = (x, y, s) => fract(Math.sin(x * 127.1 + y * 311.7 + s * 74.7) * 43758.5453);
      const smoothNoise = (u, v, period, seed) => {
        const gx = u * period;
        const gy = v * period;
        const x0 = Math.floor(gx) % period;
        const y0 = Math.floor(gy) % period;
        const x1 = (x0 + 1) % period;
        const y1 = (y0 + 1) % period;
        const fx = gx - Math.floor(gx);
        const fy = gy - Math.floor(gy);
        const sx = fx * fx * (3 - 2 * fx);
        const sy = fy * fy * (3 - 2 * fy);
        const n00 = hash2(x0, y0, seed);
        const n10 = hash2(x1, y0, seed);
        const n01 = hash2(x0, y1, seed);
        const n11 = hash2(x1, y1, seed);
        return (n00 + (n10 - n00) * sx) * (1 - sy) + (n01 + (n11 - n01) * sx) * sy;
      };
      for (let y = 0; y < size; y++) {
        const v = y / size;
        for (let x = 0; x < size; x++) {
          const u = x / size;
          const mG1 = smoothNoise(u, v, 24, 1.7);
          const mG2 = smoothNoise(u, v, 64, 7.3);
          const idx = (y * size + x) * 4;
          data[idx] = Math.max(0, Math.min(255, Math.round(mG1 * 255)));
          data[idx + 1] = Math.max(0, Math.min(255, Math.round(mG2 * 255)));
          data[idx + 2] = Math.max(0, Math.min(255, Math.round((0.5 + (mG1 - mG2) * 0.7) * 255)));
          data[idx + 3] = 255;
        }
      }
      const tex = new THREE.DataTexture(data, size, size, THREE.RGBAFormat);
      tex.wrapS = THREE.RepeatWrapping;
      tex.wrapT = THREE.RepeatWrapping;
      tex.magFilter = THREE.LinearFilter;
      tex.minFilter = THREE.LinearMipmapLinearFilter;
      tex.generateMipmaps = true;
      tex.needsUpdate = true;
      return tex;
    })();

    // =========================================================================
    // Realism Stone Shader Enhancement (inspired by 0beqz/realism-effects HBAO/HBIL
    // & gkjohnson/three-gpu-pathtracer Cavity Micro-Occlusion + Specular Occlusion)
    // =========================================================================
    function applyCathedralStoneRealismShader(mat, isFloor = false) {
      if (!mat || mat.userData.hasRealismStoneShader) return;
      mat.userData.hasRealismStoneShader = true;
      mat.customProgramCacheKey = () => (isFloor ? 'cathedral-floor-realism-v3' : 'cathedral-stone-realism-v3');

      mat.onBeforeCompile = (shader) => {
        shader.uniforms.uCavityStrength = { value: isFloor ? 0.58 : 0.72 };
        shader.uniforms.uMicroDetailStrength = { value: isFloor ? 0.14 : 0.18 };
        shader.uniforms.uFireBounceStrength = { value: isFloor ? 0.16 : 0.24 };
        shader.uniforms.uMicroGrainMap = { value: stoneMicroGrainTex };

        shader.vertexShader = shader.vertexShader.replace(
          '#include <common>',
          `#include <common>
          varying vec3 vStoneWorldPos;`
        );
        shader.vertexShader = shader.vertexShader.replace(
          '#include <worldpos_vertex>',
          `#include <worldpos_vertex>
          vStoneWorldPos = (modelMatrix * vec4(transformed, 1.0)).xyz;`
        );

        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <common>',
          `#include <common>
          varying vec3 vStoneWorldPos;
          uniform float uCavityStrength;
          uniform float uMicroDetailStrength;
          uniform float uFireBounceStrength;
          uniform sampler2D uMicroGrainMap;`
        );

        // Extract normal-map slope magnitude for Mortar/Crevice Cavity AO & Specular Micro-Occlusion,
        // plus precomputed tileable micro-chisel grain lookup (zero per-pixel 3D hash loops!).
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <normal_fragment_maps>',
          `float stoneCavityAO = 1.0;
          #include <normal_fragment_maps>
          #ifdef USE_NORMALMAP_TANGENTSPACE
            vec2 rawNrmXY = texture2D(normalMap, vNormalMapUv).xy * 2.0 - 1.0;
            float slopeSq = dot(rawNrmXY, rawNrmXY);
            stoneCavityAO = clamp(1.0 - slopeSq * uCavityStrength, 0.36, 1.0);
          #endif
          vec2 microUv = (vStoneWorldPos.xz + vStoneWorldPos.xy * 0.618) * 0.85;
          vec3 mgSample = texture2D(uMicroGrainMap, microUv).rgb - 0.5;
          float mG1 = mgSample.r;
          float mG2 = mgSample.g;
          vec3 microPerturb = vec3(mG1, mG2, mgSample.b) * uMicroDetailStrength;
          normal = normalize(normal + microPerturb * 0.22);
          diffuseColor.rgb *= mix(0.92, 1.07, clamp(0.5 + (mG1 * 0.65 + mG2 * 0.35), 0.0, 1.0));
          diffuseColor.rgb *= mix(1.0, stoneCavityAO, 0.68);
          roughnessFactor = clamp(roughnessFactor + (1.0 - stoneCavityAO) * 0.34 - mG1 * 0.06, 0.14, 0.99);`
        );

        // Add Horizon-Based Indirect Bounce (HBIL) from the twin fire cauldrons & upper lancet windows,
        // and apply Specular Micro-Occlusion in mortar crevices so grooves never have plastic shine.
        shader.fragmentShader = shader.fragmentShader.replace(
          '#include <lights_fragment_end>',
          `#include <lights_fragment_end>
          reflectedLight.directDiffuse *= mix(1.0, stoneCavityAO, 0.45);
          reflectedLight.indirectDiffuse *= stoneCavityAO;
          reflectedLight.directSpecular *= stoneCavityAO * stoneCavityAO;
          reflectedLight.indirectSpecular *= stoneCavityAO * stoneCavityAO;

          // Physical multi-bounce warm firelight GI from the twin atrium braziers & flanking columns
          vec3 toBrazierL = vec3(-3.65, 1.35, 0.0) - vStoneWorldPos;
          vec3 toBrazierR = vec3(3.65, 1.35, 0.0) - vStoneWorldPos;
          float distSqL = dot(toBrazierL, toBrazierL) + 2.6;
          float distSqR = dot(toBrazierR, toBrazierR) + 2.6;
          vec3 wNormal = inverseTransformDirection(normal, viewMatrix);
          float bounceL = max(0.0, dot(wNormal, normalize(toBrazierL)) * 0.65 + 0.35) / distSqL;
          float bounceR = max(0.0, dot(wNormal, normalize(toBrazierR)) * 0.65 + 0.35) / distSqR;
          vec3 fireBounceGI = vec3(1.0, 0.54, 0.20) * (bounceL + bounceR) * 5.2 * uFireBounceStrength * stoneCavityAO;

          // Analytic raking window-sill & end-wall grazing light (replaces 14 static PointLights at zero BRDF cost)
          vec3 toSideWin = vec3(sign(vStoneWorldPos.x) * 6.8, 3.8, vStoneWorldPos.z) - vStoneWorldPos;
          float sideWinDistSq = dot(toSideWin, toSideWin) + 3.2;
          float sideWinGraze = max(0.0, dot(wNormal, normalize(toSideWin)) * 0.75 + 0.25) / sideWinDistSq;
          vec3 windowGrazeGI = vec3(0.84, 0.89, 0.96) * sideWinGraze * 0.95 * stoneCavityAO;
          reflectedLight.indirectDiffuse += (fireBounceGI + windowGrazeGI) * diffuseColor.rgb;`
        );
      };
      mat.needsUpdate = true;
    }

    function setWallStoneLook() {
      currentWallStoneLookIdx = 0;
      const cfg = WALL_STONE_LOOKS[0];

      for (const mat of cathedralWallMats) {
        mat.map = mat.userData.origMap || mat.map;
        mat.normalMap = mat.userData.origNormalMap || mat.normalMap;
        mat.roughnessMap = mat.userData.origRoughnessMap || mat.roughnessMap;
        mat.emissiveMap = mat.userData.origEmissiveMap || null;
        mat.emissiveIntensity = 0.08;
        mat.roughness = cfg.roughness;
        mat.metalness = 0.02;
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.45;
        if (mat.color) mat.color.setRGB(1, 1, 1);
        if (mat.normalScale) mat.normalScale.set(cfg.normalScale, cfg.normalScale);
        mat.needsUpdate = true;
      }

      for (const mat of cathedralColumnMats) {
        mat.map = mat.userData.origMap || mat.map;
        mat.normalMap = mat.userData.origNormalMap || mat.normalMap;
        mat.roughnessMap = mat.userData.origRoughnessMap || mat.roughnessMap;
        mat.emissiveMap = mat.userData.origEmissiveMap || null;
        mat.emissiveIntensity = 0.08;
        mat.roughness = cfg.roughness;
        mat.metalness = 0.02;
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.48;
        if (mat.color) mat.color.setRGB(1, 1, 1);
        if (mat.normalScale) mat.normalScale.set(cfg.colNormalScale, cfg.colNormalScale);
        mat.needsUpdate = true;
      }

      return { index: 0, name: cfg.name, fullName: cfg.fullName };
    }

    function setFloorStoneLook() {
      currentFloorStoneLookIdx = 0;
      const cfg = FLOOR_STONE_LOOKS[0];

      for (const mat of cathedralFloorMats) {
        mat.map = mat.userData.origMap || mat.map;
        mat.normalMap = mat.userData.origNormalMap || mat.normalMap;
        mat.roughnessMap = mat.userData.origRoughnessMap || mat.roughnessMap;
        mat.emissiveMap = mat.userData.origEmissiveMap || null;
        mat.emissiveIntensity = 0.06;
        mat.roughness = cfg.roughness;
        mat.metalness = cfg.metalness;
        if (mat.color) mat.color.setRGB(1, 1, 1);
        if ('envMapIntensity' in mat) mat.envMapIntensity = 0.36;
        if (mat.normalScale) mat.normalScale.set(cfg.normalScale, cfg.normalScale);
        mat.needsUpdate = true;
      }

      return { index: 0, name: cfg.name, fullName: cfg.fullName };
    }

    function nextWallStoneLook() {
      return setWallStoneLook(0);
    }
    function prevWallStoneLook() {
      return setWallStoneLook(0);
    }
    function nextFloorStoneLook() {
      return setFloorStoneLook(0);
    }
    function prevFloorStoneLook() {
      return setFloorStoneLook(0);
    }

    async function loadAllAssets() {
      const loaderBar = document.getElementById('loader-bar');
      const loaderText = document.getElementById('loader-text');
      const totalItems = PIECE_TYPES.length + 1;

      async function loadGltfModel(baseName) {
        let arrayBuffer = null;
        try {
          const resB64 = await fetch(`./assets/glb/${baseName}.glb.gz.b64`);
          if (resB64.ok) {
            const b64Text = (await resB64.text()).trim();
            if (b64Text.length > 64) {
              const binStr = atob(b64Text);
              const gzBytes = new Uint8Array(binStr.length);
              for (let i = 0; i < binStr.length; i++) {
                gzBytes[i] = binStr.charCodeAt(i);
              }
              const ds = new DecompressionStream('gzip');
              const stream = new Blob([gzBytes]).stream().pipeThrough(ds);
              arrayBuffer = await new Response(stream).arrayBuffer();
            }
          }
        } catch (e) {}

        if (!arrayBuffer) {
          const resGlb = await fetch(`./assets/glb/${baseName}.glb`);
          if (!resGlb.ok) throw new Error(`Failed to fetch ${baseName}`);
          arrayBuffer = await resGlb.arrayBuffer();
        }

        return new Promise((resolve, reject) => {
          gltfLoader.parse(arrayBuffer, './assets/glb/', (gltf) => resolve(gltf), (err) => reject(err));
        });
      }
      let loadedCount = 0;

      function bumpProgress(label) {
        loadedCount++;
        const pct = Math.min(100, Math.round((loadedCount / totalItems) * 100));
        if (loaderBar) loaderBar.style.width = `${pct}%`;
        if (loaderText) loaderText.textContent = label;
      }

      // 1. Restore the original sculpted Obsidian Altar Table & Golden Rune Outer Layer from option8_cathedral.glb
      const maxAniso = renderer.capabilities.getMaxAnisotropy() || 8;
      await new Promise((resolve) => {
        loadGltfModel('option8_cathedral').then(
          (gltf) => {
            const altarRoot = new THREE.Group();
            altarRoot.name = 'RestoredOriginalObsidianAltar';
            altarRoot.position.set(0, 0, -0.65);
            restoredAltarRoot = altarRoot;

            const altarMeshes = [];
            gltf.scene.traverse((child) => {
              if (!child.isMesh) return;
              const nm = child.name || '';
              if (nm.includes('Obsidian_Altar') || nm.includes('Altar_Golden_Runes')) {
                altarMeshes.push(child);
              }
            });

            for (const mesh of altarMeshes) {
              const nm = mesh.name || '';
              if (nm.includes('Altar_Golden_Runes')) {
                outerRuneMeshes.push(mesh);
              } else if (nm.includes('Obsidian_Altar')) {
                obsidianAltarMeshes.push(mesh);
              }
              mesh.castShadow = true;
              mesh.receiveShadow = true;
              const mats = Array.isArray(mesh.material) ? mesh.material : [mesh.material];
              for (const mat of mats) {
                if (!mat) continue;
                for (const texKey of ['map', 'normalMap', 'roughnessMap', 'metalnessMap', 'emissiveMap']) {
                  if (mat[texKey]) {
                    mat[texKey].anisotropy = maxAniso;
                    mat[texKey].needsUpdate = true;
                  }
                }
                if (mat.map) {
                  mat.vertexColors = true;
                }
                mat.needsUpdate = true;
              }
              altarRoot.add(mesh);
            }

            altarRoot.visible = greatHall.root.visible;
            scene.add(altarRoot);
            applySanctumRealm(currentRealmId, true);
            applyAppearanceAndAtmosphere();
            bumpProgress('Great Hall & Sculpted Altar Loaded...');
            resolve();
          },
          (err) => {
            console.warn('Original altar load warning:', err);
            applySanctumRealm(currentRealmId, true);
            bumpProgress('Great Hall Architecture Built...');
            resolve();
          }
        );
      });

      // 2. Load 6 Sculpted & Rigged Chess Piece Models (shared between White & Black with PBR materials)
      for (const type of PIECE_TYPES) {
        await new Promise((resolve) => {
          loadGltfModel(`${type}_white`).then(
            (gltf) => {
              const toRemove = [];
              gltf.scene.traverse((child) => {
                const nm = child.name || '';
                if (nm.includes('Icosphere') || nm.includes('glTF_not_exported')) {
                  child.visible = false;
                  toRemove.push(child);
                }
              });
              for (const rem of toRemove) {
                if (rem.parent) rem.parent.remove(rem);
              }

              const tpl = {
                scene: gltf.scene,
                animations: gltf.animations || []
              };
              pieceTemplates[`${type}_w`] = tpl;
              pieceTemplates[`${type}_b`] = tpl;
              bumpProgress(`Summoned ${type.toUpperCase()} Statue...`);
              resolve();
            },
            (err) => {
              console.warn(`Piece load warning (${type}):`, err);
              bumpProgress(`Loaded ${type}`);
              resolve();
            }
          );
        });
      }

      document.getElementById('loading-overlay')?.classList.add('hidden');
    }

    // =========================================================================
    // Chess Game State, Complete Move Rules, and AI Engine
    // =========================================================================
    let boardState = Array.from({ length: 8 }, () => Array(8).fill(null));
    let currentTurn = 'w';
    let selectedSquare = null;
    let validMoves = [];
    let isAnimatingMove = false;
    let gameOver = false;
    let capturedByWhite = 0;
    let capturedByBlack = 0;
    let capturedWhitePieces = [];
    let capturedBlackPieces = [];
    let sanHistory = [];
    let lastMoveSquares = null;

    // Remix Realm, AI Difficulty, Phase 01 Flow & Shader Refs
    const flameShaderRefs = { core: null, mid: null, outer: null };
    let sceneMode = 'showcase'; // 'showcase' | 'playing' | 'paused'
    let showcaseOrbitAngle = 0.24;
    let gameResult = null; // { outcome: 'victory' | 'defeat' | 'draw', reason: 'checkmate' | 'stalemate', winnerColor, defeatedColor } | null

    // Match Rules, Appearance, Atmosphere & Effects Configuration State
    let allowLegalHighlights = true;
    let captureSpatterEnabled = true;
    let movementTrailsEnabled = true;
    let particleIntensityScale = 1.0;
    let highlightLastMoveEnabled = true;
    let highlightCheckEnabled = true;
    let highContrastHighlights = false;
    let autoOrientCamera = true;
    let reducedMotionMode = false;
    let reduceCameraShakeMode = false;
    let reducedVisualEffectsMode = false;
    let lightingQualityMode = 'cinematic';
    let globalExposureOverride = null;
    let currentLightingAtmosphere = 'torchlit';
    const currentAppearance = {
      boardMaterial: 'obsidian_alabaster',
      pieceMaterial: 'marble_obsidian',
      trimFinish: 'gold',
      showObsidianAltar: true,
      showOuterGoldenRunes: true,
      showLatinCoordinates: true
    };

    const BOARD_MATERIAL_PRESETS = {
      obsidian_alabaster: {
        light: { color: 0xe6e7ea, roughness: 0.34, metalness: 0.08 },
        dark: { color: 0x16181c, roughness: 0.28, metalness: 0.16 }
      },
      charcoal_ivory: {
        light: { color: 0xdfd8c8, roughness: 0.42, metalness: 0.05 },
        dark: { color: 0x26282e, roughness: 0.36, metalness: 0.12 }
      },
      slate_silver: {
        light: { color: 0xd4d9e0, roughness: 0.26, metalness: 0.32 },
        dark: { color: 0x202328, roughness: 0.30, metalness: 0.28 }
      }
    };

    const PIECE_MATERIAL_PRESETS = {
      marble_obsidian: {
        white: { color: 0xf4f5f7, roughness: 0.30, metalness: 0.08 },
        black: { color: 0x16171a, roughness: 0.26, metalness: 0.18 }
      },
      gilded_onyx: {
        white: { color: 0xf1ead8, roughness: 0.26, metalness: 0.18 },
        black: { color: 0x111214, roughness: 0.20, metalness: 0.28 }
      },
      sterling_basalt: {
        white: { color: 0xdce1e8, roughness: 0.22, metalness: 0.46 },
        black: { color: 0x26282c, roughness: 0.34, metalness: 0.26 }
      }
    };

    const TRIM_FINISH_PRESETS = {
      gold: {
        trim: { color: 0xd9b754, roughness: 0.24, metalness: 0.90 },
        coordColor: 0xf2d67c,
        coordEmissive: 0x6b5318
      },
      silver: {
        trim: { color: 0xd0d6df, roughness: 0.20, metalness: 0.92 },
        coordColor: 0xf2f5fa,
        coordEmissive: 0x5c6370
      },
      pewter: {
        trim: { color: 0x7b8088, roughness: 0.34, metalness: 0.80 },
        coordColor: 0xd2d6dc,
        coordEmissive: 0x3b3f47
      }
    };

    let currentRealmId = (() => {
      try {
        const saved = localStorage.getItem('wizard_chess_realm');
        if (saved) return normalizeRealmId(saved);
      } catch {}
      return 'obsidian';
    })();
    let aiDifficulty = (() => {
      try {
        const saved = localStorage.getItem('wizard_chess_difficulty');
        if (saved && ['novice', 'tactician', 'grandmaster', 'local2p'].includes(saved)) return saved;
      } catch {}
      return 'tactician';
    })();
    let slowMoCaptureCam = (() => {
      try {
        const saved = localStorage.getItem('wizard_chess_slowmo_cam');
        if (saved === 'false') return false;
        if (saved === 'true') return true;
      } catch {}
      return true;
    })();
    const BASE_CAMERA_FOV = 45;
    let captureTimeScale = 1.0;
    let targetCaptureTimeScale = 1.0;

    function resetCaptureCinematicState() {
      captureTimeScale = 1.0;
      targetCaptureTimeScale = 1.0;
      if (Math.abs(camera.fov - BASE_CAMERA_FOV) > 0.01) {
        camera.fov = BASE_CAMERA_FOV;
        camera.updateProjectionMatrix();
      }
    }

    function toggleSlowMoCaptureCam(force) {
      slowMoCaptureCam = typeof force === 'boolean' ? force : !slowMoCaptureCam;
      try {
        localStorage.setItem('wizard_chess_slowmo_cam', String(slowMoCaptureCam));
      } catch {}
      if (!slowMoCaptureCam) {
        targetCaptureTimeScale = 1.0;
      }
      emitRemixState();
      return slowMoCaptureCam;
    }

    function applyAppearanceAndAtmosphere() {
      const cfg = SANCTUM_REALMS[currentRealmId] || SANCTUM_REALMS.obsidian;

      // Atmosphere lighting modifiers layered cleanly atop active realm
      let hearthMul = 1.0;
      let chandelierMul = 1.0;
      let windowMul = 1.0;
      let fogMul = 1.0;
      let keyMul = 1.0;
      if (currentLightingAtmosphere === 'moonlit') {
        hearthMul = 0.52;
        chandelierMul = 0.65;
        windowMul = 1.48;
        fogMul = 1.22;
        keyMul = 0.88;
      } else if (currentLightingAtmosphere === 'hearth_blaze') {
        hearthMul = 1.55;
        chandelierMul = 1.25;
        windowMul = 0.62;
        fogMul = 0.88;
        keyMul = 1.12;
      }

      const lightQualityMul =
        lightingQualityMode === 'standard'
          ? 0.72
          : lightingQualityMode === 'enhanced'
            ? 0.92
            : 1.0;
      if (scene.fog) {
        scene.fog.density = cfg.fogDensity * 0.48 * fogMul;
      }
      keyLight.intensity = cfg.keyIntensity * keyMul;
      if (greatHall) {
        greatHall.hearthLight.userData.baseIntensity = cfg.hearthIntensity * hearthMul * lightQualityMul;
        greatHall.hearthLight.intensity = cfg.hearthIntensity * hearthMul * lightQualityMul;
        for (const chLight of greatHall.chandelierLights) {
          chLight.userData.baseIntensity = cfg.chandelierIntensity * chandelierMul * lightQualityMul;
          chLight.intensity = cfg.chandelierIntensity * chandelierMul * lightQualityMul;
        }
        for (const wLight of greatHall.windowLights) {
          wLight.intensity = cfg.windowIntensity * windowMul * lightQualityMul;
        }
      }

      renderer.toneMappingExposure = globalExposureOverride !== null ? globalExposureOverride : cfg.exposure;

      // Board materials
      const boardPreset = BOARD_MATERIAL_PRESETS[currentAppearance.boardMaterial];
      if (boardPreset) {
        lightSqMat.color.setHex(boardPreset.light.color);
        lightSqMat.roughness = boardPreset.light.roughness;
        lightSqMat.metalness = boardPreset.light.metalness;
        darkSqMat.color.setHex(boardPreset.dark.color);
        darkSqMat.roughness = boardPreset.dark.roughness;
        darkSqMat.metalness = boardPreset.dark.metalness;
      }

      // Piece materials
      const piecePreset = PIECE_MATERIAL_PRESETS[currentAppearance.pieceMaterial];
      if (piecePreset) {
        whitePieceMat.color.setHex(piecePreset.white.color);
        whitePieceMat.roughness = piecePreset.white.roughness;
        whitePieceMat.metalness = piecePreset.white.metalness;
        blackPieceMat.color.setHex(piecePreset.black.color);
        blackPieceMat.roughness = piecePreset.black.roughness;
        blackPieceMat.metalness = piecePreset.black.metalness;
      }

      // Metallic trim & engraved Latin coordinate finish
      const trimPreset = TRIM_FINISH_PRESETS[currentAppearance.trimFinish];
      if (trimPreset) {
        goldTrimMat.color.setHex(trimPreset.trim.color);
        goldTrimMat.roughness = trimPreset.trim.roughness;
        goldTrimMat.metalness = trimPreset.trim.metalness;
        for (const coordMat of boardCoordMats) {
          coordMat.color.setHex(trimPreset.coordColor);
          coordMat.emissive.setHex(trimPreset.coordEmissive);
        }
      }

      // Toggle architectural board layers (Obsidian Altar, Outer Golden Runes, Latin Coordinates)
      for (const m of obsidianAltarMeshes) {
        m.visible = Boolean(currentAppearance.showObsidianAltar);
      }
      for (const m of outerRuneMeshes) {
        m.visible = Boolean(currentAppearance.showOuterGoldenRunes);
      }
      for (const m of boardCoordMeshes) {
        m.visible = Boolean(currentAppearance.showLatinCoordinates);
      }

      renderer.shadowMap.needsUpdate = true;
    }

    function applySanctumRealm(realmId, silent = false) {
      const normalized = normalizeRealmId(realmId);
      const cfg = SANCTUM_REALMS[normalized] || SANCTUM_REALMS.obsidian;
      currentRealmId = cfg.id;
      try {
        localStorage.setItem('wizard_chess_realm', cfg.id);
      } catch {}

      scene.background.setHex(cfg.background);
      if (scene.fog) {
        scene.fog.color.setHex(cfg.fogColor);
        scene.fog.density = cfg.fogDensity * 0.48;
      }
      renderer.toneMappingExposure = globalExposureOverride !== null ? globalExposureOverride : cfg.exposure;

      hemiLight.color.setHex(cfg.hemiSky);
      hemiLight.groundColor.setHex(cfg.hemiGround);
      hemiLight.intensity = cfg.hemiIntensity;

      keyLight.color.setHex(cfg.keyColor);
      keyLight.intensity = cfg.keyIntensity;
      rimLight.color.setHex(cfg.rimColor);
      rimLight.intensity = cfg.rimIntensity;
      southFillLight.color.setHex(cfg.southColor);
      southFillLight.intensity = cfg.southIntensity;

      if (greatHall) {
        greatHall.hearthLight.color.setHex(cfg.hearthLightColor);
        greatHall.hearthLight.userData.baseIntensity = cfg.hearthIntensity;
        greatHall.hearthLight.intensity = cfg.hearthIntensity;

        for (const chLight of greatHall.chandelierLights) {
          chLight.color.setHex(cfg.chandelierLightColor);
          chLight.userData.baseIntensity = cfg.chandelierIntensity;
          chLight.intensity = cfg.chandelierIntensity;
        }
        for (const wLight of greatHall.windowLights) {
          wLight.color.setHex(cfg.windowLightColor);
          wLight.intensity = cfg.windowIntensity;
        }
        for (const mat of greatHall.windowGlassMats) {
          mat.emissive.setHex(cfg.windowGlassEmissive);
          mat.needsUpdate = true;
        }
        for (const mat of greatHall.candleFlameMats) {
          mat.color.setHex(cfg.candleFlameColor);
        }
        for (const mat of greatHall.stoneMats) {
          mat.color.setRGB(cfg.stoneTint[0], cfg.stoneTint[1], cfg.stoneTint[2]);
        }
        for (const mat of greatHall.floorMats) {
          mat.color.setRGB(cfg.floorTint[0], cfg.floorTint[1], cfg.floorTint[2]);
        }
        for (const mat of greatHall.timberMats) {
          mat.color.setRGB(cfg.timberTint[0], cfg.timberTint[1], cfg.timberTint[2]);
        }
        for (const mat of greatHall.metalGoldMats) {
          mat.color.setHex(cfg.goldTrim.color);
          mat.roughness = cfg.goldTrim.roughness;
          mat.metalness = cfg.goldTrim.metalness;
        }
        for (const mat of greatHall.metalSilverMats) {
          mat.color.setHex(cfg.silverTrim.color);
          mat.roughness = cfg.silverTrim.roughness;
          mat.metalness = cfg.silverTrim.metalness;
        }
      }

      emberMat.color.setHex(cfg.emberColor);

      forgedSteelMat.color.setHex(cfg.silverTrim.color);
      forgedSteelMat.roughness = cfg.silverTrim.roughness;
      forgedSteelMat.metalness = cfg.silverTrim.metalness;

      applyAppearanceAndAtmosphere();

      if (cfg.trailPalette) {
        pieceTrailSystem.setPalette(cfg.trailPalette);
      }

      if (typeof updatePersistentHighlights === 'function') {
        updatePersistentHighlights();
      }
      if (selectedSquare && validMoves.length > 0 && typeof showSquareHighlights === 'function') {
        showSquareHighlights(selectedSquare.r, selectedSquare.c, validMoves);
      }

      document.documentElement.style.setProperty('--gold', cfg.accentHex);

      if (!silent) {
        soundEngine.playRealmShift();
      }
      emitRemixState();
      return cfg.id;
    }

    function emitRemixState() {
      if (typeof window === 'undefined') return;
      const inCheck = typeof isKingInCheck === 'function' ? isKingInCheck(currentTurn, boardState) : false;
      window.dispatchEvent(
        new CustomEvent('wizard-chess-state', {
          detail: {
            currentTurn,
            playerColor,
            aiDifficulty,
            realmId: currentRealmId,
            gameOver,
            inCheck,
            isAnimatingMove,
            moveCount: moveHistory.length,
            sanHistory: [...sanHistory],
            capturedWhitePieces: [...capturedWhitePieces],
            capturedBlackPieces: [...capturedBlackPieces],
            capturedByWhite,
            capturedByBlack,
            muted: soundEngine.isMuted(),
            slowMoCaptureCam,
            matchDurationMinutes,
            gameResult: gameResult ? { ...gameResult } : null
          }
        })
      );
    }

    // Mode & Player Configuration
    let gameMode = 'single'; // 'single' | 'multi'
    let playerColor = 'w';   // 'w' | 'b' | 'spectator'
    let aiAutoPlay = true;
    let aiTimer = null;
    let matchDurationMinutes = 10;
    let ceasefireTriggeredForMatch = false;
    let ceasefireDelayTimer = null;
    let latestStoryPrefs = {
      reducedCamera: false,
      reducedEffects: false,
      cinematicAudio: true
    };

    // Multiplayer State
    let roomCode = null;
    let playerToken = localStorage.getItem('wizard_chess_token') || '';
    let roomEventSource = null;
    let roomPollTimer = null;
    let appliedMoveSeq = 0;
    let appliedResetCount = 0;

    // Camera Animation & Telemetry State
    const cameraTelemetry = {
      lastAttackSamples: [],
      attackCount: 0,
      maxStepDelta: 0,
      columnDeflections: 0,
      minColumnClearance: Infinity,
      lastColumnClearance: Infinity
    };
    window.__wizardChessTelemetry = cameraTelemetry;

    let activeCamTransition = null; // { startPos, endPos, startTarget, endTarget, elapsed, duration }

    function flushOrbitControlsDamping() {
      const wasDamping = orbitControls.enableDamping;
      orbitControls.enableDamping = false;
      orbitControls.update();
      enforceCathedralBoundsAndSolidColumns(null, camera.position, orbitControls.target);
      camera.lookAt(orbitControls.target);
      orbitControls.enableDamping = wasDamping;
    }

    function smoothCameraTo(targetPos, targetLookAt, duration = 0.75) {
      flushOrbitControlsDamping();
      const clampedPos = targetPos.clone();
      const clampedLook = targetLookAt.clone();
      enforceCathedralBoundsAndSolidColumns(clampedPos, clampedPos, clampedLook);
      activeCamTransition = {
        startPos: camera.position.clone(),
        endPos: clampedPos,
        startTarget: orbitControls.target.clone(),
        endTarget: clampedLook,
        elapsed: 0,
        duration: Math.max(0.05, duration)
      };
    }

    function setCameraForSide(color, immediate = false) {
      // White sits at +Z looking toward -Z (across the Obsidian Altar down the Cathedral Nave & Rose Window)
      // Black sits at -Z looking toward +Z (across the Obsidian Altar toward the South Narthex Royal Amber Triptych)
      const zSign = color === 'b' ? -1 : 1;
      const desiredPos = new THREE.Vector3(0, 2.22, zSign * 2.72);
      const desiredTarget = new THREE.Vector3(0, 0.85, zSign * -0.15);
      if (immediate) {
        activeCamTransition = null;
        camera.position.copy(desiredPos);
        orbitControls.target.copy(desiredTarget);
        flushOrbitControlsDamping();
      } else {
        smoothCameraTo(desiredPos, desiredTarget, 0.8);
      }
    }

    function instantiatePiece(type, color, r, c) {
      const tpl = pieceTemplates[`${type}_${color}`];
      let root;
      let mixer = null;
      const actions = {};

      if (tpl && tpl.scene) {
        root = SkeletonUtils.clone(tpl.scene);
        const primaryMat = color === 'w' ? whitePieceMat : blackPieceMat;
        root.traverse((child) => {
          const nm = child.name || '';
          if (nm.includes('Icosphere') || nm.includes('glTF_not_exported')) {
            child.visible = false;
            return;
          }
          if (child.isMesh) {
            const mName = child.material?.name || '';
            if (mName.includes('Gold') || mName.includes('Trim') || mName.includes('Bronze') || mName.includes('Glow')) {
              child.material = goldTrimMat;
            } else if (mName.includes('Steel')) {
              child.material = forgedSteelMat;
            } else {
              child.material = primaryMat;
            }
            child.castShadow = true;
            child.receiveShadow = true;
          }
        });
        mixer = new THREE.AnimationMixer(root);
        for (const clip of tpl.animations) {
          actions[clip.name] = mixer.clipAction(clip);
        }
        activeMixers.push(mixer);
      } else {
        root = new THREE.Mesh(
          new THREE.CylinderGeometry(0.1, 0.14, 0.42, 16),
          color === 'w' ? whitePieceMat : blackPieceMat
        );
      }

      const worldPos = boardToWorld(r, c);
      root.position.copy(worldPos);
      const scale = BOARD_SQ_SIZE;
      root.scale.set(scale, scale, scale);
      // White (at +Z, r=6,7) faces -Z (Math.PI); Black (at -Z, r=0,1) faces +Z (0)
      root.rotation.y = color === 'w' ? Math.PI : 0;
      scene.add(root);

      const pieceObj = {
        type,
        color,
        r,
        c,
        mesh: root,
        mixer,
        actions,
        currentAction: null,
        hasMoved: false
      };

      root.traverse((child) => {
        child.userData.piece = pieceObj;
      });

      playPieceClip(pieceObj, 'Idle', true, 0);
      return pieceObj;
    }

    // Exact per-piece Attack keyframe synchronization (24 fps Blender clips, zero overhead suspension freeze):
    // - All 6 pieces wind up smoothly through Frame 8..10 (0.29s..0.38s), launch their weapon strike at Frame 9..10 (0.35s..0.38s),
    //   make physical weapon contact at Frame 15 (0.58s..0.60s), and drive through the opponent at Frame 19.5..20 (0.76s..0.79s) before shatter burst!
    const ATTACK_SYNC_PROFILES = {
      pawn:   { timeScale: 1.15, swingStartClip: 0.36, contactClip: 0.60, blowClip: 0.78, maxLunge: 0.095 },
      king:   { timeScale: 1.10, swingStartClip: 0.34, contactClip: 0.56, blowClip: 0.75, maxLunge: 0.080 },
      queen:  { timeScale: 1.08, swingStartClip: 0.35, contactClip: 0.58, blowClip: 0.77, maxLunge: 0.065 },
      rook:   { timeScale: 1.06, swingStartClip: 0.35, contactClip: 0.58, blowClip: 0.77, maxLunge: 0.055 },
      knight: { timeScale: 1.08, swingStartClip: 0.35, contactClip: 0.58, blowClip: 0.77, maxLunge: 0.060 },
      bishop: { timeScale: 1.08, swingStartClip: 0.35, contactClip: 0.58, blowClip: 0.77, maxLunge: 0.065 }
    };

    function playPieceClip(piece, clipKeyword, loop = true, fadeSeconds = 0.18) {
      if (!piece || !piece.actions) return;
      const lowerKw = clipKeyword.toLowerCase();
      const key = Object.keys(piece.actions).find((k) =>
        k.toLowerCase().includes(lowerKw)
      );
      if (!key) return;
      const nextAction = piece.actions[key];
      const isIdle = lowerKw.includes('idle');
      const isAttack = lowerKw.includes('attack');
      if (piece.currentAction && piece.currentAction !== nextAction) {
        piece.currentAction.fadeOut(fadeSeconds);
      }
      nextAction.reset();
      nextAction.setLoop(loop ? THREE.LoopRepeat : THREE.LoopOnce, loop ? Infinity : 1);
      nextAction.clampWhenFinished = !loop;
      if (isAttack) {
        const prof = ATTACK_SYNC_PROFILES[piece.type] || ATTACK_SYNC_PROFILES.queen;
        nextAction.timeScale = prof.timeScale;
      } else {
        // Deliberate, weighty stone stride and idle breathing (another 10% slower than 0.90)
        nextAction.timeScale = 0.81;
      }
      if (isIdle && (!fadeSeconds || fadeSeconds <= 0.01)) {
        // Stagger initial idle phase per board square so the 32 pieces breathe organically out of lockstep
        nextAction.time = ((piece.r * 5 + piece.c * 3) % 16) * 0.11;
      }
      nextAction.fadeIn(fadeSeconds).play();
      piece.currentAction = nextAction;
      if (piece.mixer) {
        piece.mixer.update(0.016);
      }
      renderer.shadowMap.needsUpdate = true;
    }

    function clearAllPieces() {
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (boardState[r][c] && boardState[r][c].mesh) {
            scene.remove(boardState[r][c].mesh);
          }
          boardState[r][c] = null;
        }
      }
      activeMixers.length = 0;
    }

    // Scripted Chess Notation & Step-Through Choreography State (Features 3a, 3b, 3c)
    let scriptedGameActive = false;
    let scriptDeviated = false;
    let scriptMoves = [];
    let scriptCursor = 0;
    let moveHistory = [];
    let preMoveHighlightTask = null;
    let activeDuelSavedCam = null;
    let checkmateState = {
      active: false,
      bannerVisible: false,
      defeatedColor: null,
      winnerColor: null,
      kingFallAngleDeg: 0,
      phase: 'none'
    };

    function clearCheckmateSequence() {
      checkmateState.active = false;
      checkmateState.bannerVisible = false;
      checkmateState.defeatedColor = null;
      checkmateState.winnerColor = null;
      checkmateState.kingFallAngleDeg = 0;
      checkmateState.phase = 'none';
      const overlay = document.getElementById('checkmate-overlay');
      if (overlay) {
        overlay.classList.remove('visible');
      }
    }

    function captureBoardSnapshot() {
      return {
        currentTurn,
        gameOver,
        capturedByWhite,
        capturedByBlack,
        capturedWhitePieces: [...capturedWhitePieces],
        capturedBlackPieces: [...capturedBlackPieces],
        sanHistory: [...sanHistory],
        lastMoveSquares: lastMoveSquares ? { ...lastMoveSquares } : null,
        scriptCursor,
        scriptedGameActive,
        scriptDeviated,
        cells: boardState.map((row) =>
          row.map((p) => (p ? { type: p.type, color: p.color, hasMoved: Boolean(p.hasMoved) } : null))
        )
      };
    }

    function restoreBoardSnapshot(snap) {
      if (!snap) return false;
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (ceasefireDelayTimer) {
        clearTimeout(ceasefireDelayTimer);
        ceasefireDelayTimer = null;
      }
      ceasefireTriggeredForMatch = false;
      preMoveHighlightTask = null;
      activeMoveTweens.length = 0;
      clearCheckmateSequence();
      for (const d of shatterDebris) {
        if (d.mesh) scene.remove(d.mesh);
      }
      shatterDebris.length = 0;
      fluidSystem.clearAll();
      pieceTrailSystem.clearAll();
      resetCaptureCinematicState();
      impactFlashLight.intensity = 0;
      if (activeDuelSavedCam) {
        camera.position.copy(activeDuelSavedCam.pos);
        orbitControls.target.copy(activeDuelSavedCam.target);
        activeDuelSavedCam = null;
      }
      orbitControls.enabled = true;
      orbitControls.update();

      clearAllPieces();
      clearSquareHighlights();
      clearHintHighlights();
      selectedSquare = null;
      validMoves = [];
      isAnimatingMove = false;
      currentTurn = snap.currentTurn;
      gameOver = snap.gameOver;
      capturedByWhite = snap.capturedByWhite;
      capturedByBlack = snap.capturedByBlack;
      capturedWhitePieces = Array.isArray(snap.capturedWhitePieces) ? [...snap.capturedWhitePieces] : [];
      capturedBlackPieces = Array.isArray(snap.capturedBlackPieces) ? [...snap.capturedBlackPieces] : [];
      sanHistory = Array.isArray(snap.sanHistory) ? [...snap.sanHistory] : [];
      lastMoveSquares = snap.lastMoveSquares ? { ...snap.lastMoveSquares } : null;
      if (typeof snap.scriptCursor === 'number') {
        scriptCursor = snap.scriptCursor;
      }
      if (typeof snap.scriptedGameActive === 'boolean') {
        scriptedGameActive = snap.scriptedGameActive;
      }
      if (typeof snap.scriptDeviated === 'boolean') {
        scriptDeviated = snap.scriptDeviated;
      }

      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const cell = snap.cells[r][c];
          if (cell) {
            const inst = instantiatePiece(cell.type, cell.color, r, c);
            inst.hasMoved = Boolean(cell.hasMoved);
            boardState[r][c] = inst;
          }
        }
      }

      renderer.shadowMap.needsUpdate = true;
      updatePersistentHighlights();
      updateTurnUI();
      if (typeof updateScriptBarUI === 'function') updateScriptBarUI();
      return true;
    }

    function resetChessBoard(orientCamera = true, preserveScript = false) {
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (ceasefireDelayTimer) {
        clearTimeout(ceasefireDelayTimer);
        ceasefireDelayTimer = null;
      }
      ceasefireTriggeredForMatch = false;
      preMoveHighlightTask = null;
      activeMoveTweens.length = 0;
      clearCheckmateSequence();
      fluidSystem.clearAll();
      pieceTrailSystem.clearAll();
      resetCaptureCinematicState();
      if (activeDuelSavedCam) {
        camera.position.copy(activeDuelSavedCam.pos);
        orbitControls.target.copy(activeDuelSavedCam.target);
        activeDuelSavedCam = null;
      }
      orbitControls.enabled = true;
      clearAllPieces();
      clearSquareHighlights();
      clearHintHighlights();
      selectedSquare = null;
      validMoves = [];
      currentTurn = 'w';
      isAnimatingMove = false;
      gameOver = false;
      gameResult = null;
      capturedByWhite = 0;
      capturedByBlack = 0;
      capturedWhitePieces = [];
      capturedBlackPieces = [];
      sanHistory = [];
      lastMoveSquares = null;
      moveHistory = [];
      scriptDeviated = false;
      if (!preserveScript) {
        scriptCursor = 0;
      }

      const backRow = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
      for (let c = 0; c < 8; c++) {
        boardState[7][c] = instantiatePiece(backRow[c], 'w', 7, c);
        boardState[6][c] = instantiatePiece('pawn', 'w', 6, c);
        boardState[1][c] = instantiatePiece('pawn', 'b', 1, c);
        boardState[0][c] = instantiatePiece(backRow[c], 'b', 0, c);
      }

      if (orientCamera) {
        const viewSide = playerColor === 'b' ? 'b' : 'w';
        playerCamSide = viewSide;
        setActiveCamButton('btn-cam-player');
        setCameraForSide(viewSide, false);
      }

      renderer.shadowMap.needsUpdate = true;
      updatePersistentHighlights();
      updateTurnUI();
      if (typeof updateScriptBarUI === 'function') updateScriptBarUI();
      maybeScheduleAIMove();
    }

    // =========================================================================
    // Legal Chess Move Generation (Including Check Filtering)
    // =========================================================================
    function getPseudoMovesForPiece(r, c, board = boardState) {
      const piece = board[r][c];
      if (!piece) return [];
      const moves = [];
      const { type, color } = piece;
      const dir = color === 'w' ? -1 : 1;

      const inBounds = (nr, nc) => nr >= 0 && nr < 8 && nc >= 0 && nc < 8;
      const addMove = (nr, nc) => {
        if (!inBounds(nr, nc)) return false;
        const target = board[nr][nc];
        if (!target) {
          moves.push({ r: nr, c: nc, capture: false });
          return true;
        } else if (target.color !== color) {
          moves.push({ r: nr, c: nc, capture: true });
          return false;
        }
        return false;
      };

      if (type === 'pawn') {
        if (inBounds(r + dir, c) && !board[r + dir][c]) {
          moves.push({ r: r + dir, c, capture: false });
          const startRow = color === 'w' ? 6 : 1;
          if (r === startRow && !board[r + dir * 2][c]) {
            moves.push({ r: r + dir * 2, c, capture: false });
          }
        }
        for (const dc of [-1, 1]) {
          if (inBounds(r + dir, c + dc)) {
            const target = board[r + dir][c + dc];
            if (target && target.color !== color) {
              moves.push({ r: r + dir, c: c + dc, capture: true });
            }
          }
        }
      } else if (type === 'knight') {
        const jumps = [[-2,-1],[-2,1],[-1,-2],[-1,2],[1,-2],[1,2],[2,-1],[2,1]];
        for (const [dr, dc] of jumps) addMove(r + dr, c + dc);
      } else if (type === 'king') {
        for (let dr = -1; dr <= 1; dr++) {
          for (let dc = -1; dc <= 1; dc++) {
            if (dr !== 0 || dc !== 0) addMove(r + dr, c + dc);
          }
        }
      } else {
        const dirs = [];
        if (type === 'rook' || type === 'queen') dirs.push([-1,0],[1,0],[0,-1],[0,1]);
        if (type === 'bishop' || type === 'queen') dirs.push([-1,-1],[-1,1],[1,-1],[1,1]);
        for (const [dr, dc] of dirs) {
          for (let step = 1; step < 8; step++) {
            if (!addMove(r + dr * step, c + dc * step)) break;
          }
        }
      }
      return moves;
    }

    function isKingInCheck(color, board = boardState) {
      let kingR = -1;
      let kingC = -1;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = board[r][c];
          if (p && p.color === color && p.type === 'king') {
            kingR = r;
            kingC = c;
            break;
          }
        }
      }
      if (kingR === -1) return true;
      const oppColor = color === 'w' ? 'b' : 'w';
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = board[r][c];
          if (p && p.color === oppColor) {
            const oppMoves = getPseudoMovesForPiece(r, c, board);
            if (oppMoves.some((m) => m.r === kingR && m.c === kingC)) {
              return true;
            }
          }
        }
      }
      return false;
    }

    function getLegalMovesForPiece(r, c) {
      const piece = boardState[r][c];
      if (!piece) return [];
      const pseudo = getPseudoMovesForPiece(r, c, boardState);
      const legal = [];
      for (const m of pseudo) {
        const savedTarget = boardState[m.r][m.c];
        boardState[m.r][m.c] = piece;
        boardState[r][c] = null;
        const inCheck = isKingInCheck(piece.color, boardState);
        boardState[r][c] = piece;
        boardState[m.r][m.c] = savedTarget;
        if (!inCheck) legal.push(m);
      }

      // Castling (Kingside O-O to c=6, Queenside O-O-O to c=2)
      const homeRow = piece.color === 'w' ? 7 : 0;
      if (
        piece.type === 'king' &&
        !piece.hasMoved &&
        r === homeRow &&
        c === 4 &&
        !isKingInCheck(piece.color, boardState)
      ) {
        // Kingside (O-O: King e->g [4->6], Rook h->f [7->5])
        const kRook = boardState[homeRow][7];
        if (
          kRook &&
          kRook.type === 'rook' &&
          kRook.color === piece.color &&
          !kRook.hasMoved &&
          !boardState[homeRow][5] &&
          !boardState[homeRow][6]
        ) {
          boardState[homeRow][5] = piece;
          boardState[homeRow][4] = null;
          const checkF = isKingInCheck(piece.color, boardState);
          boardState[homeRow][6] = piece;
          boardState[homeRow][5] = null;
          const checkG = isKingInCheck(piece.color, boardState);
          boardState[homeRow][4] = piece;
          boardState[homeRow][6] = null;
          if (!checkF && !checkG) {
            legal.push({ r: homeRow, c: 6, capture: false, castle: 'k', rookFromC: 7, rookToC: 5 });
          }
        }
        // Queenside (O-O-O: King e->c [4->2], Rook a->d [0->3])
        const qRook = boardState[homeRow][0];
        if (
          qRook &&
          qRook.type === 'rook' &&
          qRook.color === piece.color &&
          !qRook.hasMoved &&
          !boardState[homeRow][1] &&
          !boardState[homeRow][2] &&
          !boardState[homeRow][3]
        ) {
          boardState[homeRow][3] = piece;
          boardState[homeRow][4] = null;
          const checkD = isKingInCheck(piece.color, boardState);
          boardState[homeRow][2] = piece;
          boardState[homeRow][3] = null;
          const checkC = isKingInCheck(piece.color, boardState);
          boardState[homeRow][4] = piece;
          boardState[homeRow][2] = null;
          if (!checkD && !checkC) {
            legal.push({ r: homeRow, c: 2, capture: false, castle: 'q', rookFromC: 0, rookToC: 3 });
          }
        }
      }

      return legal;
    }

    function getAllLegalMoves(color) {
      const all = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r][c];
          if (p && p.color === color) {
            const moves = getLegalMovesForPiece(r, c);
            for (const m of moves) {
              all.push({ fromR: r, fromC: c, toR: m.r, toC: m.c, capture: m.capture });
            }
          }
        }
      }
      return all;
    }

    // =========================================================================
    // Square Highlights, Last-Move Trail, Check Aura & Tactical Hint
    // =========================================================================
    function disposeGroupChildren(group) {
      while (group.children.length > 0) {
        const child = group.children[0];
        group.remove(child);
        if (child.geometry) child.geometry.dispose();
        if (child.material) {
          if (Array.isArray(child.material)) {
            child.material.forEach((m) => m.dispose());
          } else {
            child.material.dispose();
          }
        }
      }
    }

    function getPathThemeForPieceColor(pieceColor) {
      const cfg = SANCTUM_REALMS[currentRealmId] || SANCTUM_REALMS.obsidian;
      return pieceColor === 'b' ? cfg.pathPalette.blackPiece : cfg.pathPalette.whitePiece;
    }

    function clearSquareHighlights() {
      disposeGroupChildren(squareHighlightsGroup);
    }

    function clearHintHighlights() {
      disposeGroupChildren(hintHighlightsGroup);
    }

    function updatePersistentHighlights() {
      disposeGroupChildren(persistentHighlightsGroup);

      // Contrasting piece-color path highlight on the last move's origin, destination & connecting beam
      if (lastMoveSquares && highlightLastMoveEnabled) {
        const moverColor = lastMoveSquares.color || (currentTurn === 'w' ? 'b' : 'w');
        const pathTheme = getPathThemeForPieceColor(moverColor);
        const isWhiteMover = moverColor !== 'b';
        const hiBoost = highContrastHighlights ? 0.18 : 0;

        const fromPos = boardToWorld(lastMoveSquares.fromR, lastMoveSquares.fromC);
        const toPos = boardToWorld(lastMoveSquares.toR, lastMoveSquares.toC);

        const fromGeo = new THREE.PlaneGeometry(BOARD_SQ_SIZE * 0.90, BOARD_SQ_SIZE * 0.90);
        fromGeo.rotateX(-Math.PI / 2);
        const fromMat = new THREE.MeshBasicMaterial({
          color: pathTheme.tileFrom,
          transparent: true,
          opacity: Math.min(0.85, (isWhiteMover ? 0.36 : 0.24) + hiBoost),
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const fromMesh = new THREE.Mesh(fromGeo, fromMat);
        fromMesh.position.set(fromPos.x, BOARD_SURFACE_Y + 0.004, fromPos.z);
        persistentHighlightsGroup.add(fromMesh);

        const toGeo = new THREE.PlaneGeometry(BOARD_SQ_SIZE * 0.90, BOARD_SQ_SIZE * 0.90);
        toGeo.rotateX(-Math.PI / 2);
        const toMat = new THREE.MeshBasicMaterial({
          color: pathTheme.tileTo,
          transparent: true,
          opacity: isWhiteMover ? 0.28 : 0.30,
          depthWrite: false,
          side: THREE.DoubleSide
        });
        const toMesh = new THREE.Mesh(toGeo, toMat);
        toMesh.position.set(toPos.x, BOARD_SURFACE_Y + 0.005, toPos.z);
        persistentHighlightsGroup.add(toMesh);

        // Sleek contrasting floor path ribbon connecting origin -> destination
        const dx = toPos.x - fromPos.x;
        const dz = toPos.z - fromPos.z;
        const dist = Math.hypot(dx, dz);
        if (dist > 0.05) {
          const beamGeo = new THREE.PlaneGeometry(0.036, Math.max(0.04, dist - 0.14));
          beamGeo.rotateX(-Math.PI / 2);
          const beamMat = new THREE.MeshBasicMaterial({
            color: pathTheme.beam,
            transparent: true,
            opacity: isWhiteMover ? 0.62 : 0.56,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const beamMesh = new THREE.Mesh(beamGeo, beamMat);
          beamMesh.position.set((fromPos.x + toPos.x) * 0.5, BOARD_SURFACE_Y + 0.006, (fromPos.z + toPos.z) * 0.5);
          beamMesh.rotation.y = Math.atan2(dx, dz);
          persistentHighlightsGroup.add(beamMesh);

          const rimBeamGeo = new THREE.PlaneGeometry(0.056, Math.max(0.04, dist - 0.12));
          rimBeamGeo.rotateX(-Math.PI / 2);
          const rimBeamMat = new THREE.MeshBasicMaterial({
            color: pathTheme.rim,
            transparent: true,
            opacity: isWhiteMover ? 0.38 : 0.28,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const rimBeamMesh = new THREE.Mesh(rimBeamGeo, rimBeamMat);
          rimBeamMesh.position.set((fromPos.x + toPos.x) * 0.5, BOARD_SURFACE_Y + 0.0052, (fromPos.z + toPos.z) * 0.5);
          rimBeamMesh.rotation.y = Math.atan2(dx, dz);
          persistentHighlightsGroup.add(rimBeamMesh);
        }
      }

      // Crimson rune aura beneath King if currently in Check
      if (!gameOver && highlightCheckEnabled && isKingInCheck(currentTurn, boardState)) {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p && p.type === 'king' && p.color === currentTurn) {
              const kp = boardToWorld(r, c);
              const checkRingGeo = new THREE.RingGeometry(0.12, 0.168, 36);
              checkRingGeo.rotateX(-Math.PI / 2);
              const checkRingMat = new THREE.MeshBasicMaterial({
                color: 0xb8101a,
                transparent: true,
                opacity: 0.88,
                depthWrite: false,
                side: THREE.DoubleSide
              });
              const ringMesh = new THREE.Mesh(checkRingGeo, checkRingMat);
              ringMesh.position.set(kp.x, BOARD_SURFACE_Y + 0.009, kp.z);
              persistentHighlightsGroup.add(ringMesh);
            }
          }
        }
      }
    }

    function showTacticalHint() {
      if (isAnimatingMove || gameOver) return null;
      const best = chooseSmartAIMove(currentTurn, 'tactician');
      if (!best) return null;
      clearHintHighlights();

      const fromPos = boardToWorld(best.fromR, best.fromC);
      const toPos = boardToWorld(best.toR, best.toC);
      const hintPiece = boardState[best.fromR]?.[best.fromC];
      const pathTheme = getPathThemeForPieceColor(hintPiece?.color || currentTurn);

      const fromRingGeo = new THREE.RingGeometry(0.115, 0.155, 32);
      fromRingGeo.rotateX(-Math.PI / 2);
      const fromRingMat = new THREE.MeshBasicMaterial({
        color: pathTheme.rim,
        transparent: true,
        opacity: 0.94,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const fromMesh = new THREE.Mesh(fromRingGeo, fromRingMat);
      fromMesh.position.set(fromPos.x, BOARD_SURFACE_Y + 0.015, fromPos.z);
      hintHighlightsGroup.add(fromMesh);

      const toRingGeo = new THREE.RingGeometry(0.08, 0.155, 32);
      toRingGeo.rotateX(-Math.PI / 2);
      const toRingMat = new THREE.MeshBasicMaterial({
        color: pathTheme.core,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const toMesh = new THREE.Mesh(toRingGeo, toRingMat);
      toMesh.position.set(toPos.x, BOARD_SURFACE_Y + 0.015, toPos.z);
      hintHighlightsGroup.add(toMesh);

      soundEngine.playHint();
      return best;
    }

    function showSquareHighlights(r, c, moves) {
      clearSquareHighlights();
      const selPiece = boardState[r]?.[c];
      const pieceColor = selPiece?.color || currentTurn;
      const isWhitePiece = pieceColor !== 'b';
      const pathTheme = getPathThemeForPieceColor(pieceColor);
      const selPos = boardToWorld(r, c);

      // Selected Piece Pedestal Halo: contradicting polarity (Obsidian-Gold for White piece; Pearl-White-Silver for Black piece)
      const selOuterGeo = new THREE.RingGeometry(0.132, 0.162, 32);
      selOuterGeo.rotateX(-Math.PI / 2);
      const selOuterMat = new THREE.MeshBasicMaterial({
        color: pathTheme.rim,
        transparent: true,
        opacity: 0.95,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const selOuterMesh = new THREE.Mesh(selOuterGeo, selOuterMat);
      selOuterMesh.position.set(selPos.x, BOARD_SURFACE_Y + 0.0105, selPos.z);
      squareHighlightsGroup.add(selOuterMesh);

      const selInnerGeo = new THREE.RingGeometry(0.105, 0.134, 32);
      selInnerGeo.rotateX(-Math.PI / 2);
      const selInnerMat = new THREE.MeshBasicMaterial({
        color: pathTheme.core,
        transparent: true,
        opacity: 0.92,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      const selInnerMesh = new THREE.Mesh(selInnerGeo, selInnerMat);
      selInnerMesh.position.set(selPos.x, BOARD_SURFACE_Y + 0.011, selPos.z);
      squareHighlightsGroup.add(selInnerMesh);

      if (!allowLegalHighlights) return;

      for (const m of moves) {
        const pos = boardToWorld(m.r, m.c);
        const isLightSquare = (m.r + m.c) % 2 === 0;

        if (m.capture) {
          // Crimson strike target ring + inner contradicting piece-polarity accent ring
          const capGeo = new THREE.RingGeometry(0.122, 0.164, 32);
          capGeo.rotateX(-Math.PI / 2);
          const capMat = new THREE.MeshBasicMaterial({
            color: 0xb8101a,
            transparent: true,
            opacity: 0.94,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const capMesh = new THREE.Mesh(capGeo, capMat);
          capMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.012, pos.z);
          squareHighlightsGroup.add(capMesh);

          const capInnerGeo = new THREE.RingGeometry(0.102, 0.122, 32);
          capInnerGeo.rotateX(-Math.PI / 2);
          const capInnerMat = new THREE.MeshBasicMaterial({
            color: pathTheme.rim,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const capInnerMesh = new THREE.Mesh(capInnerGeo, capInnerMat);
          capInnerMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.0125, pos.z);
          squareHighlightsGroup.add(capInnerMesh);
        } else {
          // Legal Path Marker: contradicting polarity core + adaptive square-contrast outer rim
          const rimColor = isWhitePiece
            ? pathTheme.rim
            : isLightSquare
              ? 0x262930
              : pathTheme.rim;

          const rimGeo = new THREE.RingGeometry(0.056, 0.076, 24);
          rimGeo.rotateX(-Math.PI / 2);
          const rimMat = new THREE.MeshBasicMaterial({
            color: rimColor,
            transparent: true,
            opacity: 0.92,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const rimMesh = new THREE.Mesh(rimGeo, rimMat);
          rimMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.010, pos.z);
          squareHighlightsGroup.add(rimMesh);

          const dotGeo = new THREE.CircleGeometry(0.057, 24);
          dotGeo.rotateX(-Math.PI / 2);
          const dotMat = new THREE.MeshBasicMaterial({
            color: pathTheme.core,
            transparent: true,
            opacity: isWhitePiece ? 0.90 : 0.94,
            depthWrite: false,
            side: THREE.DoubleSide
          });
          const dotMesh = new THREE.Mesh(dotGeo, dotMat);
          dotMesh.position.set(pos.x, BOARD_SURFACE_Y + 0.0105, pos.z);
          squareHighlightsGroup.add(dotMesh);
        }
      }
    }

    // =========================================================================
    // Stone Shatter Debris Physics + Piece-Value Viscous Red Fluid Spatter Burst
    // =========================================================================
    const sharedShardGeo = new THREE.DodecahedronGeometry(1, 0);
    const PIECE_SHARD_COUNTS = {
      pawn: 20,
      knight: 28,
      bishop: 30,
      rook: 38,
      queen: 46,
      king: 52
    };

    function spawnStoneShatter(worldPos, color, dirX = 0, dirZ = 1, pieceType = 'pawn') {
      soundEngine.playStoneShatter();
      if (captureSpatterEnabled) {
        soundEngine.playFluidSplatter('shatter');
        fluidSystem.spawnStrikeSpatter(worldPos, dirX, dirZ, 'shatter', pieceType);
      }

      const mat = color === 'w' ? whitePieceMat : blackPieceMat;
      const shardCount = Math.max(8, Math.round((PIECE_SHARD_COUNTS[pieceType] || 32) * particleIntensityScale));
      for (let i = 0; i < shardCount; i++) {
        const sz = 0.022 + Math.random() * (pieceType === 'rook' || pieceType === 'queen' || pieceType === 'king' ? 0.056 : 0.042);
        const frag = new THREE.Mesh(sharedShardGeo, mat);
        frag.scale.setScalar(sz);
        frag.position.set(
          worldPos.x + (Math.random() - 0.5) * 0.16,
          worldPos.y + 0.10 + Math.random() * 0.28,
          worldPos.z + (Math.random() - 0.5) * 0.16
        );
        frag.castShadow = true;
        scene.add(frag);
        shatterDebris.push({
          mesh: frag,
          baseScale: sz,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 2.2,
            1.2 + Math.random() * 2.0,
            (Math.random() - 0.5) * 2.2
          ),
          rotVel: new THREE.Vector3(
            Math.random() * 9,
            Math.random() * 9,
            Math.random() * 9
          ),
          life: 2.2
        });
      }
      impactFlashLight.color.setHex(0xb80e18);
      impactFlashLight.position.set(worldPos.x, worldPos.y + 0.4, worldPos.z);
      impactFlashLight.intensity =
        pieceType === 'queen' || pieceType === 'king' ? 9.2 : pieceType === 'rook' ? 8.2 : pieceType === 'pawn' ? 6.4 : 7.6;
    }

    // =========================================================================
    // Concrete 3D Piece Dimensions & Anti-Clipping Collision Constants
    // =========================================================================
    const PIECE_HEIGHTS = {
      pawn: 0.36,
      rook: 0.46,
      knight: 0.50,
      bishop: 0.51,
      queen: 0.55,
      king: 0.59
    };
    const MIN_PIECE_SEP = 0.318; // Stone pedestal diameter is ~0.29m; 0.318m enforces a solid concrete gap
    const MELEE_STANDOFF = 0.36; // Optimal melee standoff (1.06 squares) so sword blades visibly bridge the gap and cleave into defender before burst

    // =========================================================================
    // Smooth Attack Camera & Move Execution Choreography
    // =========================================================================
    function executeChessMove(fromR, fromC, toR, toC, options = {}) {
      const piece = boardState[fromR]?.[fromC];
      if (!piece || isAnimatingMove || gameOver) return false;
      if (piece.color !== currentTurn) return false;

      const targetOnDest = boardState[toR]?.[toC];
      // Strictly forbid friendly fire (a piece can never move onto or attack a piece of the same color)
      if (targetOnDest && targetOnDest.color === piece.color) {
        return false;
      }

      if (!options.fromRemote) {
        const legalForPiece = getLegalMovesForPiece(fromR, fromC);
        if (!legalForPiece.some((m) => m.r === toR && m.c === toC)) {
          return false;
        }
      }

      if (preMoveHighlightTask) {
        preMoveHighlightTask = null;
      }

      // Save board state snapshot (including pre-move scriptCursor & scriptDeviated) so Left Arrow / [ can step backward & re-record
      moveHistory.push({
        snapshot: captureBoardSnapshot(),
        move: {
          color: piece.color,
          pieceType: piece.type,
          fromR,
          fromC,
          toR,
          toC,
          capture: Boolean(targetOnDest),
          promotion: options.promotion || 'queen'
        }
      });

      // Advance scriptCursor if executing a scripted move or a manual move matching the script;
      // otherwise mark scriptDeviated = true and exit scriptedGameActive so the user takes over cleanly
      if (options.fromScript) {
        scriptCursor = Math.min(scriptMoves.length, scriptCursor + 1);
      } else if (!scriptDeviated && scriptCursor < scriptMoves.length) {
        const expected = scriptMoves[scriptCursor];
        if (
          expected &&
          expected.fromR === fromR &&
          expected.fromC === fromC &&
          expected.toR === toR &&
          expected.toC === toC
        ) {
          scriptCursor = Math.min(scriptMoves.length, scriptCursor + 1);
        } else {
          scriptDeviated = true;
          scriptedGameActive = false;
        }
      } else if (scriptMoves.length > 0) {
        scriptDeviated = true;
        scriptedGameActive = false;
      }
      if (typeof updateScriptBarUI === 'function') updateScriptBarUI();

      const captured = targetOnDest;
      const isCapture = Boolean(captured);
      isAnimatingMove = true;
      activeCamTransition = null;
      clearSquareHighlights();
      selectedSquare = null;
      validMoves = [];

      // Broadcast to multiplayer room (cloud API + static BroadcastChannel/localStorage fallback)
      if (gameMode === 'multi' && roomCode && !options.fromRemote) {
        sendMultiplayerMove({
          playerToken,
          color: piece.color,
          from: { r: fromR, c: fromC },
          to: { r: toR, c: toC },
          promotion: 'queen'
        });
      }

      clearHintHighlights();
      const startPos = boardToWorld(fromR, fromC);
      const endPos = boardToWorld(toR, toC);
      const dx = endPos.x - startPos.x;
      const dz = endPos.z - startPos.z;
      const dist = Math.hypot(dx, dz) || 1;
      const dirX = dx / dist;
      const dirZ = dz / dist;
      const moveHeading = Math.atan2(dx, dz);
      piece.mesh.rotation.y = moveHeading;
      playPieceClip(piece, 'Move', true, 0.10);
      soundEngine.playStoneSlide(0.55 + Math.min(0.65, dist * 0.22));

      // Detect Castling (King moves 2 files horizontally: e1->g1/c1 or e8->g8/c8) and animate the Rook simultaneously
      const isCastling = piece.type === 'king' && fromR === toR && Math.abs(toC - fromC) === 2;
      const castleRookFromC = isCastling ? (toC > fromC ? 7 : 0) : -1;
      const castleRookToC = isCastling ? (toC > fromC ? 5 : 3) : -1;
      const castleRook = isCastling ? boardState[fromR][castleRookFromC] : null;
      const castleRookStartPos = castleRook ? boardToWorld(fromR, castleRookFromC) : null;
      const castleRookEndPos = castleRook ? boardToWorld(fromR, castleRookToC) : null;
      if (castleRook && castleRook.mesh) {
        const rDx = castleRookEndPos.x - castleRookStartPos.x;
        const rDz = castleRookEndPos.z - castleRookStartPos.z;
        castleRook.mesh.rotation.y = Math.atan2(rDx, rDz);
        playPieceClip(castleRook, 'Move', true, 0.10);
      }

      // Defending enemy statue turns to face the incoming attacker shield-to-shield
      if (isCapture && captured && captured.mesh) {
        captured.mesh.rotation.y = Math.atan2(-dx, -dz);
      }

      // Full Concrete Standoff Distance for Melee Strike (0.36m for multi-square captures, scaled to 0.76*dist for 1-square captures so attacker always steps forward)
      const stopOffset = isCapture ? Math.min(MELEE_STANDOFF, dist * 0.76) : 0;
      const strikePos = new THREE.Vector3(
        endPos.x - dirX * stopOffset,
        BOARD_SURFACE_Y,
        endPos.z - dirZ * stopOffset
      );

      // Collect all bystander pieces (both friendly and enemy) on the board for concrete collision avoidance
      const bystanders = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const other = boardState[r][c];
          if (other && other !== piece && other !== captured && other.mesh) {
            bystanders.push({
              piece: other,
              homePos: boardToWorld(r, c),
              height: PIECE_HEIGHTS[other.type] || 0.45
            });
          }
        }
      }

      // Pre-analyze Knight path vs bystanders so Knights cleanly skirt single blockers or vault high over walls
      const segDx = (isCapture ? strikePos.x : endPos.x) - startPos.x;
      const segDz = (isCapture ? strikePos.z : endPos.z) - startPos.z;
      const segLen = Math.hypot(segDx, segDz) || 0.001;
      const segUx = segDx / segLen;
      const segUz = segDz / segLen;
      const segPerpX = -segUz;
      const segPerpZ = segUx;

      let knightLateralSign = 0;
      let knightVaultPeak = 0;
      if (piece.type === 'knight') {
        let blockedPosSide = false;
        let blockedNegSide = false;
        let maxBlockerHeight = 0;
        for (const b of bystanders) {
          const relX = b.homePos.x - startPos.x;
          const relZ = b.homePos.z - startPos.z;
          const proj = relX * segUx + relZ * segUz;
          if (proj > 0.04 && proj < segLen - 0.04) {
            const signedPerp = relX * segPerpX + relZ * segPerpZ;
            if (Math.abs(signedPerp) < MIN_PIECE_SEP) {
              if (signedPerp >= 0) blockedPosSide = true;
              if (signedPerp <= 0) blockedNegSide = true;
              if (b.height > maxBlockerHeight) maxBlockerHeight = b.height;
            }
          }
        }
        if (blockedPosSide && !blockedNegSide) {
          knightLateralSign = -1; // Skirt cleanly around the open -perp channel
        } else if (blockedNegSide && !blockedPosSide) {
          knightLateralSign = 1;  // Skirt cleanly around the open +perp channel
        } else if (blockedPosSide && blockedNegSide) {
          // Solid wall of pieces across both L-channels: vault high above the tallest blocker's crown/helmet
          knightVaultPeak = maxBlockerHeight + 0.09;
        }
      }

      function resetBystandersToHome() {
        for (const b of bystanders) {
          b.piece.mesh.position.copy(b.homePos);
        }
      }

      // Concrete 3D Trajectory Solver: enforces zero mesh intersection against all friendly & enemy bystanders
      const isDiagonalSlide =
        Math.abs(toR - fromR) === Math.abs(toC - fromC) &&
        Math.abs(toR - fromR) >= 1 &&
        piece.type !== 'knight';

      function applyConcreteTrajectory(u, fromVec, toVec) {
        const ease = isCapture ? (0.28 * u + 0.72 * easeInOutCubic(u)) : easeInOutCubic(u);
        let bx = fromVec.x + (toVec.x - fromVec.x) * ease;
        let bz = fromVec.z + (toVec.z - fromVec.z) * ease;
        let by = BOARD_SURFACE_Y;

        const archSin = Math.sin(u * Math.PI);

        if (piece.type === 'knight') {
          if (knightLateralSign !== 0) {
            // Curve horizontally through the open L-corridor
            bx += segPerpX * knightLateralSign * 0.165 * archSin;
            bz += segPerpZ * knightLateralSign * 0.165 * archSin;
            by = BOARD_SURFACE_Y + archSin * 0.06;
          } else if (knightVaultPeak > 0) {
            // Broad, high stone-steed vault that clears the full height of blocking pieces
            by = BOARD_SURFACE_Y + Math.pow(archSin, 0.65) * knightVaultPeak;
          } else {
            by = BOARD_SURFACE_Y + archSin * 0.06;
          }
        }

        // Check every bystander (friendly or enemy) for concrete 3D non-penetration
        const effectiveMinSep = isDiagonalSlide ? 0.262 : MIN_PIECE_SEP;
        for (const b of bystanders) {
          const hx = b.homePos.x;
          const hz = b.homePos.z;
          const dHomeX = bx - hx;
          const dHomeZ = bz - hz;
          const dHome = Math.hypot(dHomeX, dHomeZ);

          // If the moving piece is already vertically above this bystander's top + 2.5cm margin, no horizontal push needed
          if (by >= BOARD_SURFACE_Y + b.height + 0.025) {
            b.piece.mesh.position.copy(b.homePos);
            continue;
          }

          // When squeezing diagonally between adjacent pieces, bystanders subtly yield outward within their square
          if (dHome < 0.36 && dHome > 0.001 && knightVaultPeak === 0) {
            const yieldProx = Math.max(0, (0.36 - dHome) / 0.36) * archSin;
            const yieldDist = Math.min(0.068, yieldProx * 0.082);
            b.piece.mesh.position.set(
              hx - (dHomeX / dHome) * yieldDist,
              BOARD_SURFACE_Y,
              hz - (dHomeZ / dHome) * yieldDist
            );
          } else {
            b.piece.mesh.position.copy(b.homePos);
          }

          // Hard concrete cylinder separation against bystander's instantaneous position
          const curBx = b.piece.mesh.position.x;
          const curBz = b.piece.mesh.position.z;
          const sepX = bx - curBx;
          const sepZ = bz - curBz;
          const sepDist = Math.hypot(sepX, sepZ);

          if (sepDist < effectiveMinSep) {
            if (piece.type === 'knight' && knightVaultPeak > 0) {
              // Ensure Knight pedestal bottom clears the blocker's crown/helmet
              by = Math.max(by, BOARD_SURFACE_Y + b.height + 0.03);
            } else if (sepDist > 0.0001) {
              const push = effectiveMinSep - sepDist;
              bx += (sepX / sepDist) * push;
              bz += (sepZ / sepDist) * push;
            } else {
              bx += segPerpX * effectiveMinSep;
              bz += segPerpZ * effectiveMinSep;
            }
          }
        }

        piece.mesh.position.set(bx, by, bz);
      }

      // Save Player Camera State for Smooth Eased Entry & Return
      const savedCamPos = camera.position.clone();
      const savedTarget = orbitControls.target.clone();

      // Calculate Optimal Unobstructed 3/4 Duel Camera Angle
      const midPoint = new THREE.Vector3(
        (strikePos.x + endPos.x) * 0.5,
        BOARD_SURFACE_Y + 0.32,
        (strikePos.z + endPos.z) * 0.5
      );

      // Score both perpendicular sides for foreground bystander occlusion across both mid and close camera poses
      const perpA = new THREE.Vector3(-dirZ, 0, dirX);
      const perpB = new THREE.Vector3(dirZ, 0, -dirX);
      const camFromMid = new THREE.Vector3().subVectors(savedCamPos, midPoint);
      const prefPerp = camFromMid.dot(perpA) >= 0 ? perpA : perpB;
      const altPerp = prefPerp === perpA ? perpB : perpA;

      function scoreDuelPerpOcclusion(perpVec) {
        let penalty = 0;
        const probes = [
          { perpMul: 1.24, dirMul: -0.34 },
          { perpMul: 0.92, dirMul: 0.14 }
        ];
        for (const pr of probes) {
          const camX = midPoint.x + perpVec.x * pr.perpMul + dirX * pr.dirMul;
          const camZ = midPoint.z + perpVec.z * pr.perpMul + dirZ * pr.dirMul;
          const rayX = midPoint.x - camX;
          const rayZ = midPoint.z - camZ;
          const rayLenSq = Math.max(0.0001, rayX * rayX + rayZ * rayZ);
          for (const b of bystanders) {
            const bPos = b.piece && b.piece.mesh ? b.piece.mesh.position : b.homePos;
            if (!bPos) continue;
            const px = bPos.x - camX;
            const pz = bPos.z - camZ;
            const t = (px * rayX + pz * rayZ) / rayLenSq;
            if (t > 0.10 && t < 0.98) {
              const cx = camX + rayX * t;
              const cz = camZ + rayZ * t;
              const distB = Math.hypot(bPos.x - cx, bPos.z - cz);
              if (distB < 0.44) {
                penalty += (0.44 - distB) * 12.0;
              }
            }
          }
        }
        return penalty;
      }

      const chosenPerp =
        scoreDuelPerpOcclusion(prefPerp) > scoreDuelPerpOcclusion(altPerp) + 0.25 ? altPerp : prefPerp;

      // Continuous Quadratic Bezier 3/4 orbit-and-dolly arc (savedCamPos -> duelCamMid -> duelCamClose)
      // so the attack camera glides in a single unbroken C-infinity sweep across approach + strike without ever stalling at tApproach
      const duelCamMid = new THREE.Vector3(
        midPoint.x + chosenPerp.x * 1.34 - dirX * 0.44,
        BOARD_SURFACE_Y + 0.96,
        midPoint.z + chosenPerp.z * 1.34 - dirZ * 0.44
      );
      const duelCamClose = new THREE.Vector3(
        midPoint.x + chosenPerp.x * 0.92 + dirX * 0.18,
        BOARD_SURFACE_Y + 0.74,
        midPoint.z + chosenPerp.z * 0.92 + dirZ * 0.18
      );
      const duelTargetStart = new THREE.Vector3(
        strikePos.x + dirX * 0.10,
        BOARD_SURFACE_Y + 0.34,
        strikePos.z + dirZ * 0.10
      );
      const duelTargetEnd = new THREE.Vector3(
        endPos.x - dirX * 0.05,
        BOARD_SURFACE_Y + 0.30,
        endPos.z - dirZ * 0.05
      );

      function evalQuadraticBezier(outVec, p0, p1, p2, t) {
        const inv = 1 - t;
        const c0 = inv * inv;
        const c1 = 2 * inv * t;
        const c2 = t * t;
        outVec.set(
          c0 * p0.x + c1 * p1.x + c2 * p2.x,
          c0 * p0.y + c1 * p1.y + c2 * p2.y,
          c0 * p0.z + c1 * p1.z + c2 * p2.z
        );
      }

      if (isCapture) {
        activeDuelSavedCam = {
          pos: savedCamPos.clone(),
          target: savedTarget.clone()
        };
        orbitControls.enabled = false;
        cameraTelemetry.lastAttackSamples = [];
        cameraTelemetry.attackCount += 1;
        cameraTelemetry.maxStepDelta = 0;
        cameraTelemetry.minCombatSeparation = Infinity;
      } else {
        cameraTelemetry.lastSpaceMoveSamples = [];
      }

      // Distance-scaled piece movement duration (slowed by ~12-18% + scaled per square so 4-5 space Bishop/Rook/Queen glides feel weighty and unhurried):
      // - 1 square move: 0.64s
      // - 4-5 square move: 1.10s - 1.29s
      const squaresMoved = Math.max(1, Math.hypot(toR - fromR, toC - fromC));
      const stdMoveDuration = Number((0.64 + Math.max(0, squaresMoved - 1) * 0.14).toFixed(3));
      const atkProfile = ATTACK_SYNC_PROFILES[piece.type] || ATTACK_SYNC_PROFILES.queen;
      const SWING_START_CLIP_TIME = atkProfile.swingStartClip;
      const CONTACT_CLIP_TIME = atkProfile.contactClip; // Weapon physically strikes defender, triggering flash & flinch
      const BLOW_CLIP_TIME = atkProfile.blowClip;       // After visible weapon impact, defender explodes into stone shards
      const tApproach = isCapture
        ? Number((0.66 + Math.max(0, squaresMoved - 1) * 0.125).toFixed(3))
        : stdMoveDuration;
      const tContact = isCapture ? (tApproach + CONTACT_CLIP_TIME / atkProfile.timeScale) : stdMoveDuration;
      const tImpact = isCapture ? (tApproach + BLOW_CLIP_TIME / atkProfile.timeScale) : stdMoveDuration;
      const tStrikeDone = isCapture ? (tImpact + 0.48) : stdMoveDuration;
      // Slower, distance-aware post-attack camera return (~1.30s - 1.60s instead of 0.64s)
      const camReturnDist = savedCamPos.distanceTo(duelCamClose);
      const returnDuration = isCapture ? Number((1.18 + Math.min(0.42, camReturnDist * 0.10)).toFixed(3)) : 0;
      const totalDuration = isCapture ? (tStrikeDone + returnDuration) : stdMoveDuration;

      if (!isCapture) {
        cameraTelemetry.lastSpaceMoveDuration = stdMoveDuration;
        cameraTelemetry.lastSquaresMoved = Number(squaresMoved.toFixed(3));
      } else {
        cameraTelemetry.lastCaptureTiming = {
          pieceType: piece.type,
          squaresMoved: Number(squaresMoved.toFixed(3)),
          tApproach: Number(tApproach.toFixed(3)),
          tContact: Number(tContact.toFixed(3)),
          tImpact: Number(tImpact.toFixed(3)),
          tStrikeDone: Number(tStrikeDone.toFixed(3)),
          returnDuration: Number(returnDuration.toFixed(3)),
          totalDuration: Number(totalDuration.toFixed(3))
        };
      }

      const useSlowMoCam = isCapture && slowMoCaptureCam;
      const SLOWMO_TRACK_REAL_DURATION = 2.05;
      const SLOWMO_RETURN_REAL_DURATION = Number((1.15 + Math.min(0.40, camReturnDist * 0.09)).toFixed(3));
      const slowMoEntryCamPos = duelCamClose.clone();
      const slowMoEntryTarget = duelTargetEnd.clone();
      const returnStartCamPos = duelCamClose.clone();
      const returnStartTarget = duelTargetEnd.clone();
      const _debrisFocus = new THREE.Vector3();
      const _fluidFocus = new THREE.Vector3();
      const _combinedFocus = new THREE.Vector3();
      let slowMoBaseAzimuth = 0;
      let slowMoBaseRadius = 1.0;
      let slowMoOrbitDir = 1;
      let slowMoTrackRealElapsed = 0;
      let slowMoReturnRealElapsed = 0;
      let slowMoInReturn = false;

      let elapsed = 0;
      let attackAnimStarted = false;
      let defenderFlinchTriggered = false;
      let shatterTriggered = false;
      let impactActualTime = tImpact;
      const postShatterPiecePos = strikePos.clone();
      const postStrikePiecePos = strikePos.clone();
      let prevCamPos = camera.position.clone();
      let prevPiecePos = piece.mesh.position.clone();
      let prevRookPos = isCastling && castleRook && castleRook.mesh ? castleRook.mesh.position.clone() : null;
      const movingPieceHeight = PIECE_HEIGHTS[piece.type] || 0.44;
      const isKnightMove = piece.type === 'knight';

      function finishMove() {
        resetCaptureCinematicState();
        resetBystandersToHome();
        boardState[fromR][fromC] = null;
        boardState[toR][toC] = piece;
        piece.r = toR;
        piece.c = toC;
        piece.hasMoved = true;

        if (isCastling && castleRook) {
          boardState[fromR][castleRookFromC] = null;
          boardState[fromR][castleRookToC] = castleRook;
          castleRook.r = fromR;
          castleRook.c = castleRookToC;
          castleRook.hasMoved = true;
          if (castleRook.mesh) {
            castleRook.mesh.position.copy(castleRookEndPos);
            castleRook.mesh.rotation.y = castleRook.color === 'w' ? Math.PI : 0;
          }
          playPieceClip(castleRook, 'Idle', true, 0.18);
          if (movementTrailsEnabled) {
            pieceTrailSystem.emitSettleBurst(castleRookEndPos, false, castleRook.color);
          }
        }

        // Pawn Promotion to Queen
        const isPromoted = piece.type === 'pawn' && (toR === 0 || toR === 7);
        if (isPromoted) {
          scene.remove(piece.mesh);
          const promoted = instantiatePiece('queen', piece.color, toR, toC);
          promoted.hasMoved = true;
          boardState[toR][toC] = promoted;
        } else {
          piece.mesh.position.copy(endPos);
          piece.mesh.rotation.y = piece.color === 'w' ? Math.PI : 0;
          playPieceClip(piece, 'Idle', true, 0.18);
        }
        if (movementTrailsEnabled) {
          pieceTrailSystem.emitSettleBurst(endPos, isPromoted, piece.color);
        }

        if (isCapture) {
          if (piece.color === 'w') {
            capturedByWhite += 1;
            if (captured?.type) capturedBlackPieces.push(captured.type);
          } else {
            capturedByBlack += 1;
            if (captured?.type) capturedWhitePieces.push(captured.type);
          }
          if (captured?.type && captured.type !== 'pawn') {
            soundEngine.playFallenComradeTribute();
          }
          activeDuelSavedCam = null;
          camera.position.copy(savedCamPos);
          orbitControls.target.copy(savedTarget);
          orbitControls.enabled = true;
          orbitControls.update();
        } else if (piece.type === 'pawn') {
          soundEngine.playPawnMarchCadence();
        }

        lastMoveSquares = { fromR, fromC, toR, toC, color: piece.color };
        currentTurn = currentTurn === 'w' ? 'b' : 'w';

        const oppInCheck = isKingInCheck(currentTurn, boardState);
        const oppLegal = getAllLegalMoves(currentTurn);
        const oppCheckmated = oppInCheck && oppLegal.length === 0;
        const sanLabel = formatMoveSAN(
          piece.type,
          fromR,
          fromC,
          toR,
          toC,
          isCapture,
          oppInCheck,
          oppCheckmated,
          isCastling
        );
        sanHistory.push(sanLabel);

        if (oppInCheck && !oppCheckmated) {
          soundEngine.playCheck();
        }

        isAnimatingMove = false;
        updatePersistentHighlights();
        updateTurnUI();
        maybeScheduleAIMove();
      }

      function stepMove(dt, realDtInput) {
        const realDt = typeof realDtInput === 'number' ? realDtInput : dt;
        elapsed += dt;

        if (!isCapture) {
          const u = Math.min(1, elapsed / totalDuration);
          applyConcreteTrajectory(u, startPos, endPos);
          if (isCastling && castleRook && castleRook.mesh) {
            const rEase = easeInOutCubic(u);
            castleRook.mesh.position.set(
              castleRookStartPos.x + (castleRookEndPos.x - castleRookStartPos.x) * rEase,
              BOARD_SURFACE_Y + Math.sin(u * Math.PI) * 0.05,
              castleRookStartPos.z + (castleRookEndPos.z - castleRookStartPos.z) * rEase
            );
            if (prevRookPos) {
              if (movementTrailsEnabled) {
                pieceTrailSystem.emitMoveStep(castleRook.mesh.position, prevRookPos, PIECE_HEIGHTS.rook, {
                  isKnightArc: false,
                  isCaptureCharge: false,
                  pieceColor: castleRook.color
                });
              }
              prevRookPos.copy(castleRook.mesh.position);
            }
          }
          if (movementTrailsEnabled) {
            pieceTrailSystem.emitMoveStep(piece.mesh.position, prevPiecePos, movingPieceHeight, {
              isKnightArc: isKnightMove,
              isCaptureCharge: false,
              pieceColor: piece.color
            });
          }
          const pDelta = piece.mesh.position.distanceTo(prevPiecePos);
          prevPiecePos.copy(piece.mesh.position);
          cameraTelemetry.lastSpaceMoveSamples.push({
            t: Number(elapsed.toFixed(3)),
            u: Number(u.toFixed(3)),
            piecePos: [
              Number(piece.mesh.position.x.toFixed(3)),
              Number(piece.mesh.position.y.toFixed(3)),
              Number(piece.mesh.position.z.toFixed(3))
            ],
            pieceStep: Number(pDelta.toFixed(4))
          });
          if (u >= 1) {
            finishMove();
            return true;
          }
          return false;
        }

        // Capture Sequence with Continuous C-infinity Quadratic Bezier Camera & Optional Slow-Motion Debris/Spatter Tracking
        let phaseName = 'approach';
        const inSlowMoTracking = useSlowMoCam && shatterTriggered && !slowMoInReturn;
        const inReturnPhase = useSlowMoCam ? slowMoInReturn : elapsed > tStrikeDone;

        if (!inReturnPhase && !inSlowMoTracking) {
          // Single unbroken C-infinity camera arc across both approach and pre-shatter strike
          const uActive = Math.min(1, elapsed / tStrikeDone);
          const sActive = 0.38 * uActive + 0.62 * easeInOutCubic(uActive);
          evalQuadraticBezier(camera.position, savedCamPos, duelCamMid, duelCamClose, sActive);
          evalQuadraticBezier(orbitControls.target, savedTarget, duelTargetStart, duelTargetEnd, sActive);

          if (elapsed <= tApproach) {
            // Phase 1: Smooth Glide-In to Concrete Standoff Position
            phaseName = 'approach';
            targetCaptureTimeScale = 1.0;
            const u = Math.min(1, elapsed / tApproach);
            applyConcreteTrajectory(u, startPos, strikePos);
          } else {
            // Phase 2: Rigged Attack (Continuous Stalk -> Physical Weapon Impact -> Shatter Burst -> Follow-Through Advance)
            phaseName = 'strike';
            if (!attackAnimStarted) {
              attackAnimStarted = true;
              playPieceClip(piece, 'Attack', false, 0.08);
            }

            // Keep any bystanders immediately adjacent to strikePos yielded slightly outward during the weapon swing
            for (const b of bystanders) {
              const dxB = strikePos.x - b.homePos.x;
              const dzB = strikePos.z - b.homePos.z;
              const dB = Math.hypot(dxB, dzB);
              if (dB < 0.42 && dB > 0.001) {
                const yieldDist = ((0.42 - dB) / 0.42) * 0.068;
                b.piece.mesh.position.set(
                  b.homePos.x - (dxB / dB) * yieldDist,
                  BOARD_SURFACE_Y,
                  b.homePos.z - (dzB / dB) * yieldDist
                );
              } else {
                b.piece.mesh.position.copy(b.homePos);
              }
            }

            const atkClipTime = (elapsed - tApproach) * atkProfile.timeScale;

            // Ease into anticipation slow-motion right as the weapon arcs downward
            if (useSlowMoCam && slowMoCaptureCam) {
              if (defenderFlinchTriggered) {
                targetCaptureTimeScale = 0.26;
              } else if (atkClipTime >= SWING_START_CLIP_TIME) {
                targetCaptureTimeScale = 0.56;
              } else {
                targetCaptureTimeScale = 1.0;
              }
              const desiredFov = defenderFlinchTriggered ? 39.0 : atkClipTime >= SWING_START_CLIP_TIME ? 42.0 : BASE_CAMERA_FOV;
              const fovAlpha = 1 - Math.exp(-Math.max(0.001, realDt) * 6.0);
              camera.fov += (desiredFov - camera.fov) * fovAlpha;
              camera.updateProjectionMatrix();
            }

            // Keep attacker continuously moving forward during wind-up stalk, downward strike, and post-shatter follow-through
            if (!shatterTriggered && captured && captured.mesh) {
              const stalkLead = 0.028;
              let lungeOffset = 0;
              if (atkClipTime < SWING_START_CLIP_TIME) {
                const windupProgress = Math.min(1, atkClipTime / Math.max(0.05, SWING_START_CLIP_TIME));
                lungeOffset = windupProgress * stalkLead;
              } else {
                const slashPhase = Math.min(
                  1,
                  (atkClipTime - SWING_START_CLIP_TIME) / Math.max(0.05, BLOW_CLIP_TIME - SWING_START_CLIP_TIME)
                );
                lungeOffset =
                  stalkLead + Math.sin(slashPhase * Math.PI * 0.85) * Math.max(0.018, atkProfile.maxLunge - stalkLead);
              }
              piece.mesh.position.set(
                strikePos.x + dirX * lungeOffset,
                BOARD_SURFACE_Y,
                strikePos.z + dirZ * lungeOffset
              );
              if (atkClipTime < CONTACT_CLIP_TIME) {
                captured.mesh.position.copy(endPos);
              } else {
                // Weapon makes physical impact on defender before defender bursts
                const shoveProgress = Math.min(
                  1,
                  (atkClipTime - CONTACT_CLIP_TIME) / Math.max(0.04, BLOW_CLIP_TIME - CONTACT_CLIP_TIME)
                );
                const shoveDist = shoveProgress * 0.045;
                captured.mesh.position.set(
                  endPos.x + dirX * shoveDist,
                  BOARD_SURFACE_Y,
                  endPos.z + dirZ * shoveDist
                );
              }

              const curSep = piece.mesh.position.distanceTo(captured.mesh.position);
              if (curSep < (cameraTelemetry.minCombatSeparation ?? Infinity)) {
                cameraTelemetry.minCombatSeparation = Number(curSep.toFixed(3));
              }
            }

            // Contact: weapon physically strikes defender — trigger initial viscous red fluid spray
            if (
              !defenderFlinchTriggered &&
              (atkClipTime >= CONTACT_CLIP_TIME || elapsed >= tContact + 0.06)
            ) {
              defenderFlinchTriggered = true;
              soundEngine.playWeaponContact();
              if (captureSpatterEnabled) {
                soundEngine.playFluidSplatter('contact');
              }
              if (captured) {
                playPieceClip(captured, 'Shatter', false, 0.04);
                if (captureSpatterEnabled) {
                  fluidSystem.spawnStrikeSpatter(endPos, dirX, dirZ, 'contact', captured.type);
                }
                impactFlashLight.color.setHex(0xb80e18);
                impactFlashLight.position.set(
                  endPos.x - dirX * 0.08,
                  BOARD_SURFACE_Y + 0.28,
                  endPos.z - dirZ * 0.08
                );
                impactFlashLight.intensity = 5.2;
              }
            }

            // Blow Burst: after visible weapon impact & follow-through, defender explodes with stone shards & piece-value thick red fluid spatter!
            if (!shatterTriggered && (atkClipTime >= BLOW_CLIP_TIME || elapsed >= tImpact + 0.06)) {
              shatterTriggered = true;
              impactActualTime = elapsed;
              postShatterPiecePos.copy(piece.mesh.position);
              if (captured && captured.mesh) {
                const shatterOrigin = captured.mesh.position.clone();
                scene.remove(captured.mesh);
                spawnStoneShatter(shatterOrigin, captured.color, dirX, dirZ, captured.type);
              }
              if (useSlowMoCam) {
                slowMoEntryCamPos.copy(camera.position);
                slowMoEntryTarget.copy(orbitControls.target);
                const relX = slowMoEntryCamPos.x - endPos.x;
                const relZ = slowMoEntryCamPos.z - endPos.z;
                slowMoBaseAzimuth = Math.atan2(relX, relZ);
                slowMoBaseRadius = Math.max(0.76, Math.hypot(relX, relZ));
                // Sweep toward the forward spray side so flying shards & spatter cross the lens dramatically
                const crossSign = relX * dirZ - relZ * dirX;
                slowMoOrbitDir = crossSign >= 0 ? 1 : -1;
                slowMoTrackRealElapsed = 0;
              }
            }

            // Immediately after shattering defender (non-slow-mo path), attacker smoothly begins advancing toward endPos
            if (shatterTriggered && !useSlowMoCam) {
              const postStrikeSpan = Math.max(0.08, tStrikeDone - impactActualTime);
              const uFollow = Math.min(1, Math.max(0, (elapsed - impactActualTime) / postStrikeSpan));
              piece.mesh.position.lerpVectors(postShatterPiecePos, endPos, uFollow * 0.38);
              postStrikePiecePos.copy(piece.mesh.position);
            }

            // Subtle damped perpendicular impact vibration right when the blow shatters the defender
            if (
              !reduceCameraShakeMode &&
              shatterTriggered &&
              !useSlowMoCam &&
              elapsed >= impactActualTime &&
              elapsed <= impactActualTime + 0.26
            ) {
              const shakeProgress = (elapsed - impactActualTime) / 0.26;
              const decay = (1 - shakeProgress) * (1 - shakeProgress);
              const amp = 0.024 * decay;
              camera.position.y += Math.sin(shakeProgress * Math.PI * 8) * amp;
            }
          }
        } else if (inSlowMoTracking) {
          // Phase 2b (Slow-Motion Cinematic Capture Cam): Bullet-time orbit tracking falling stone debris & red fluid spatter
          phaseName = 'slowmo_track';
          slowMoTrackRealElapsed += realDt;
          const uTrack = Math.min(1, slowMoTrackRealElapsed / SLOWMO_TRACK_REAL_DURATION);

          // Hold deep bullet-time (0.22x) through peak debris/spatter hang-time, then gently accelerate into settle
          if (slowMoCaptureCam) {
            targetCaptureTimeScale = uTrack < 0.58 ? 0.22 : 0.22 + ((uTrack - 0.58) / 0.42) * 0.42;
          } else {
            targetCaptureTimeScale = 1.0;
          }

          // Advance victor subtly forward through the suspended explosion cloud
          piece.mesh.position.lerpVectors(postShatterPiecePos, endPos, easeInOutCubic(uTrack) * 0.42);
          postStrikePiecePos.copy(piece.mesh.position);

          // Compute live weighted centroid of falling stone debris shards & airborne viscous red fluid spatter
          let debrisWeight = 0;
          let dSumX = 0;
          let dSumY = 0;
          let dSumZ = 0;
          for (let i = 0; i < shatterDebris.length; i++) {
            const d = shatterDebris[i];
            if (!d || !d.mesh) continue;
            const aboveBoard = d.mesh.position.y > BOARD_SURFACE_Y + 0.055;
            const w = aboveBoard ? 1.0 : 0.28;
            dSumX += d.mesh.position.x * w;
            dSumY += d.mesh.position.y * w;
            dSumZ += d.mesh.position.z * w;
            debrisWeight += w;
          }
          const hasDebris = debrisWeight > 0.01;
          if (hasDebris) {
            _debrisFocus.set(dSumX / debrisWeight, dSumY / debrisWeight, dSumZ / debrisWeight);
          }

          const fluidCount = fluidSystem.getActiveSpatterCentroid(_fluidFocus);
          const hasFluid = fluidCount > 0;

          if (hasDebris && hasFluid) {
            _combinedFocus.set(
              _debrisFocus.x * 0.50 + _fluidFocus.x * 0.50,
              _debrisFocus.y * 0.50 + _fluidFocus.y * 0.50,
              _debrisFocus.z * 0.50 + _fluidFocus.z * 0.50
            );
          } else if (hasDebris) {
            _combinedFocus.copy(_debrisFocus);
          } else if (hasFluid) {
            _combinedFocus.copy(_fluidFocus);
          } else {
            _combinedFocus.set(endPos.x, BOARD_SURFACE_Y + 0.14, endPos.z);
          }

          // Anchor softly to the impact square and clamp bounds so framing remains rock-solid as shards scatter
          _combinedFocus.lerp(
            _debrisFocus.set(endPos.x + dirX * 0.10, BOARD_SURFACE_Y + 0.12, endPos.z + dirZ * 0.10),
            0.22
          );
          const offX = _combinedFocus.x - endPos.x;
          const offZ = _combinedFocus.z - endPos.z;
          const offDist = Math.hypot(offX, offZ);
          if (offDist > 0.62) {
            const clampScale = 0.62 / offDist;
            _combinedFocus.x = endPos.x + offX * clampScale;
            _combinedFocus.z = endPos.z + offZ * clampScale;
          }
          _combinedFocus.y = Math.max(BOARD_SURFACE_Y + 0.06, Math.min(BOARD_SURFACE_Y + 0.68, _combinedFocus.y));

          // Smooth unscaled bullet-time orbit sweeping ~42° while descending with the falling shards & red fluid
          const sweepEase = easeInOutCubic(uTrack);
          const curAzimuth = slowMoBaseAzimuth + slowMoOrbitDir * sweepEase * 0.74;
          const curRadius = slowMoBaseRadius * (1.0 - 0.14 * Math.sin(uTrack * Math.PI));
          const desiredCamY =
            slowMoEntryCamPos.y * (1.0 - sweepEase * 0.44) +
            (BOARD_SURFACE_Y + 0.34 + Math.max(0, _combinedFocus.y - BOARD_SURFACE_Y) * 0.55) * (sweepEase * 0.44);

          const camDamp = 1 - Math.exp(-Math.max(0.001, realDt) * 6.5);
          const targetDamp = 1 - Math.exp(-Math.max(0.001, realDt) * 7.8);

          const desiredCamX = _combinedFocus.x * 0.25 + endPos.x * 0.75 + Math.sin(curAzimuth) * curRadius;
          const desiredCamZ = _combinedFocus.z * 0.25 + endPos.z * 0.75 + Math.cos(curAzimuth) * curRadius;

          camera.position.x += (desiredCamX - camera.position.x) * camDamp;
          camera.position.y += (Math.max(BOARD_SURFACE_Y + 0.32, desiredCamY) - camera.position.y) * camDamp;
          camera.position.z += (desiredCamZ - camera.position.z) * camDamp;

          // Subtle damped impact micro-shake right at the moment of shatter
          if (!reduceCameraShakeMode && slowMoTrackRealElapsed < 0.24) {
            const sp = slowMoTrackRealElapsed / 0.24;
            const decay = (1 - sp) * (1 - sp);
            camera.position.y += Math.sin(sp * Math.PI * 7) * 0.016 * decay;
          }

          orbitControls.target.lerp(_combinedFocus, targetDamp);

          // Dramatic cinematic FOV push-in during peak slow-mo
          const targetFov = 36.5 + sweepEase * 2.5;
          camera.fov += (targetFov - camera.fov) * (1 - Math.exp(-Math.max(0.001, realDt) * 6.0));
          camera.updateProjectionMatrix();

          if (uTrack >= 1 || !slowMoCaptureCam) {
            slowMoInReturn = true;
            slowMoReturnRealElapsed = 0;
            returnStartCamPos.copy(camera.position);
            returnStartTarget.copy(orbitControls.target);
            targetCaptureTimeScale = 1.0;
          }
        } else {
          // Phase 3: Complete Advance onto Captured Square & Smooth Unhurried Camera Ease-Back
          phaseName = 'return';
          targetCaptureTimeScale = 1.0;
          let uReturn;
          if (useSlowMoCam) {
            slowMoReturnRealElapsed += realDt;
            uReturn = Math.min(1, slowMoReturnRealElapsed / Math.max(0.15, SLOWMO_RETURN_REAL_DURATION));
          } else {
            uReturn = Math.min(1, (elapsed - tStrikeDone) / Math.max(0.1, totalDuration - tStrikeDone));
          }
          const easeRet = easeInOutCubic(uReturn);
          const pieceAdvanceBlend = 0.35 * uReturn + 0.65 * easeRet;

          piece.mesh.position.lerpVectors(postStrikePiecePos, endPos, pieceAdvanceBlend);
          camera.position.lerpVectors(useSlowMoCam ? returnStartCamPos : duelCamClose, savedCamPos, easeRet);
          orbitControls.target.lerpVectors(useSlowMoCam ? returnStartTarget : duelTargetEnd, savedTarget, easeRet);

          if (Math.abs(camera.fov - BASE_CAMERA_FOV) > 0.02) {
            camera.fov += (BASE_CAMERA_FOV - camera.fov) * (1 - Math.exp(-Math.max(0.001, realDt) * 6.5));
            camera.updateProjectionMatrix();
          }

          if (useSlowMoCam && uReturn >= 1) {
            finishMove();
            return true;
          }
        }

        camera.lookAt(orbitControls.target);

        const stepDelta = camera.position.distanceTo(prevCamPos);
        const pieceStepDelta = piece.mesh.position.distanceTo(prevPiecePos);
        if (pieceStepDelta > 0.002 && movementTrailsEnabled) {
          pieceTrailSystem.emitMoveStep(piece.mesh.position, prevPiecePos, movingPieceHeight, {
            isKnightArc: isKnightMove && phaseName === 'approach',
            isCaptureCharge: phaseName === 'approach',
            pieceColor: piece.color
          });
        }
        if (stepDelta > cameraTelemetry.maxStepDelta) {
          cameraTelemetry.maxStepDelta = stepDelta;
        }
        prevCamPos.copy(camera.position);
        prevPiecePos.copy(piece.mesh.position);

        cameraTelemetry.lastAttackSamples.push({
          t: Number(elapsed.toFixed(3)),
          phase: phaseName,
          camStep: Number(stepDelta.toFixed(4)),
          pieceStep: Number(pieceStepDelta.toFixed(4)),
          pos: [
            Number(camera.position.x.toFixed(3)),
            Number(camera.position.y.toFixed(3)),
            Number(camera.position.z.toFixed(3))
          ],
          target: [
            Number(orbitControls.target.x.toFixed(3)),
            Number(orbitControls.target.y.toFixed(3)),
            Number(orbitControls.target.z.toFixed(3))
          ],
          piecePos: [
            Number(piece.mesh.position.x.toFixed(3)),
            Number(piece.mesh.position.y.toFixed(3)),
            Number(piece.mesh.position.z.toFixed(3))
          ]
        });

        if (!useSlowMoCam && elapsed >= totalDuration) {
          finishMove();
          return true;
        }
        return false;
      }

      activeMoveTweens.push(stepMove);
      return true;
    }

    const activeMoveTweens = [];

    // =========================================================================
    // Multi-Tier Tactical Chess AI (Novice / Tactician / Master Alpha-Beta)
    // =========================================================================
    function cloneVirtualBoardFromLive() {
      return boardState.map((row) =>
        row.map((p) => (p ? { type: p.type, color: p.color, hasMoved: Boolean(p.hasMoved) } : null))
      );
    }

    function getAllVirtualLegalMoves(color, vBoard) {
      const all = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = vBoard[r][c];
          if (p && p.color === color) {
            const legals = getVirtualLegalMovesForSquare(r, c, vBoard);
            for (const m of legals) {
              all.push({ fromR: r, fromC: c, toR: m.r, toC: m.c, capture: m.capture });
            }
          }
        }
      }
      // Move ordering: captures first (MVV-LVA) for fast alpha-beta pruning
      all.sort((a, b) => {
        const va = a.capture ? (PIECE_VALUES[vBoard[a.toR][a.toC]?.type] || 100) : 0;
        const vb = b.capture ? (PIECE_VALUES[vBoard[b.toR][b.toC]?.type] || 100) : 0;
        return vb - va;
      });
      return all;
    }

    function alphaBetaSearch(vBoard, depth, alpha, beta, sideToMove, rootColor) {
      const moves = getAllVirtualLegalMoves(sideToMove, vBoard);
      if (moves.length === 0) {
        if (isKingInCheck(sideToMove, vBoard)) {
          return sideToMove === rootColor ? -18000 - depth * 100 : 18000 + depth * 100;
        }
        return 0; // Stalemate
      }
      if (depth === 0) {
        return evaluateVirtualBoard(vBoard, rootColor);
      }

      const maximizing = sideToMove === rootColor;
      const nextSide = sideToMove === 'w' ? 'b' : 'w';
      let best = maximizing ? -Infinity : Infinity;

      for (const m of moves) {
        const mover = vBoard[m.fromR][m.fromC];
        const captured = vBoard[m.toR][m.toC];
        const prevType = mover.type;
        vBoard[m.toR][m.toC] = mover;
        vBoard[m.fromR][m.fromC] = null;
        if (mover.type === 'pawn' && (m.toR === 0 || m.toR === 7)) {
          mover.type = 'queen';
        }

        const val = alphaBetaSearch(vBoard, depth - 1, alpha, beta, nextSide, rootColor);

        mover.type = prevType;
        vBoard[m.fromR][m.fromC] = mover;
        vBoard[m.toR][m.toC] = captured;

        if (maximizing) {
          if (val > best) best = val;
          if (best > alpha) alpha = best;
        } else {
          if (val < best) best = val;
          if (best < beta) beta = best;
        }
        if (beta <= alpha) break;
      }
      return best;
    }

    function chooseSmartAIMove(color, overrideLevel = null) {
      const legalMoves = getAllLegalMoves(color);
      if (legalMoves.length === 0) return null;

      const tier = overrideLevel || (aiDifficulty === 'local2p' ? 'tactician' : aiDifficulty);

      // Tactician (2-ply) and Master (3-ply) use positional Alpha-Beta Minimax
      if (tier === 'tactician' || tier === 'grandmaster') {
        const vBoard = cloneVirtualBoardFromLive();
        const searchDepth = tier === 'grandmaster' ? 2 : 1; // +1 root ply = 3-ply for Master, 2-ply for Tactician
        const oppColor = color === 'w' ? 'b' : 'w';
        let bestScore = -Infinity;
        let bestCandidates = [];

        // Order root moves by capture value first
        const ordered = [...legalMoves].sort((a, b) => {
          const va = a.capture ? (PIECE_VALUES[boardState[a.toR][a.toC]?.type] || 100) : 0;
          const vb = b.capture ? (PIECE_VALUES[boardState[b.toR][b.toC]?.type] || 100) : 0;
          return vb - va;
        });

        for (const m of ordered) {
          const mover = vBoard[m.fromR][m.fromC];
          const captured = vBoard[m.toR][m.toC];
          if (!mover) continue;
          const prevType = mover.type;
          vBoard[m.toR][m.toC] = mover;
          vBoard[m.fromR][m.fromC] = null;
          if (mover.type === 'pawn' && (m.toR === 0 || m.toR === 7)) {
            mover.type = 'queen';
          }

          let score = alphaBetaSearch(vBoard, searchDepth, -Infinity, Infinity, oppColor, color);
          // Tiny opening variety jitter
          score += (Math.random() - 0.5) * (tier === 'grandmaster' ? 6 : 14);

          mover.type = prevType;
          vBoard[m.fromR][m.fromC] = mover;
          vBoard[m.toR][m.toC] = captured;

          if (score > bestScore + 2) {
            bestScore = score;
            bestCandidates = [m];
          } else if (Math.abs(score - bestScore) <= 2) {
            bestCandidates.push(m);
          }
        }

        return bestCandidates[Math.floor(Math.random() * bestCandidates.length)] || legalMoves[0];
      }

      // Novice: fast 1-ply heuristic with playful variety
      let bestScore = -Infinity;
      let bestCandidates = [];

      for (const m of legalMoves) {
        const piece = boardState[m.fromR][m.fromC];
        const target = boardState[m.toR][m.toC];
        let score = 0;

        if (target) {
          score += PIECE_VALUES[target.type] * 1.05 - PIECE_VALUES[piece.type] * 0.08;
        }
        const centerDist = Math.abs(3.5 - m.toR) + Math.abs(3.5 - m.toC);
        score += (7 - centerDist) * 7;
        if (piece.type === 'pawn') {
          const advance = color === 'w' ? (6 - m.toR) : (m.toR - 1);
          score += advance * 10;
        }
        score += (Math.random() - 0.5) * 42;

        if (score > bestScore + 1) {
          bestScore = score;
          bestCandidates = [m];
        } else if (Math.abs(score - bestScore) <= 1) {
          bestCandidates.push(m);
        }
      }

      return bestCandidates[Math.floor(Math.random() * bestCandidates.length)] || legalMoves[0];
    }

    function triggerAIMoveNow() {
      if (isAnimatingMove || gameOver) return false;
      const chosen = chooseSmartAIMove(currentTurn);
      if (!chosen) return false;
      return executeChessMove(chosen.fromR, chosen.fromC, chosen.toR, chosen.toC);
    }

    function maybeScheduleAIMove() {
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (sceneMode !== 'playing') return;
      if (gameOver || isAnimatingMove || preMoveHighlightTask) return;
      if (scriptedGameActive) return;
      if (gameMode !== 'single' || !aiAutoPlay || aiDifficulty === 'local2p') return;

      const aiColor = playerColor === 'w' ? 'b' : 'w';
      if (currentTurn === aiColor) {
        aiTimer = setTimeout(() => {
          aiTimer = null;
          if (
            !scriptedGameActive &&
            gameMode === 'single' &&
            aiDifficulty !== 'local2p' &&
            currentTurn === aiColor &&
            !isAnimatingMove &&
            !gameOver
          ) {
            triggerAIMoveNow();
          }
        }, 540);
      }
    }

    function undoLastMove() {
      if (isAnimatingMove || moveHistory.length === 0) return false;
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      clearHintHighlights();
      // In single-player vs AI, step back 2 plies when it is already the player's turn (so the player undoes their own last move + AI reply)
      if (aiDifficulty !== 'local2p' && gameMode === 'single' && currentTurn === playerColor && moveHistory.length >= 2) {
        moveHistory.pop();
        const prevEntry = moveHistory.pop();
        restoreBoardSnapshot(prevEntry.snapshot);
      } else {
        const lastEntry = moveHistory.pop();
        restoreBoardSnapshot(lastEntry.snapshot);
      }
      soundEngine.playSelect();
      return true;
    }

    function setDifficulty(level) {
      if (!['novice', 'tactician', 'grandmaster', 'local2p'].includes(level)) return aiDifficulty;
      aiDifficulty = level;
      try {
        localStorage.setItem('wizard_chess_difficulty', aiDifficulty);
      } catch {}
      updateTurnUI();
      maybeScheduleAIMove();
      return aiDifficulty;
    }

    // =========================================================================
    // Feature 3 (3a, 3b, 3c): Chess Notation Parser & Step-Through Choreography
    // =========================================================================
    function createInitialVirtualBoard() {
      const b = Array.from({ length: 8 }, () => Array(8).fill(null));
      const backRow = ['rook', 'knight', 'bishop', 'queen', 'king', 'bishop', 'knight', 'rook'];
      for (let c = 0; c < 8; c++) {
        b[7][c] = { type: backRow[c], color: 'w', hasMoved: false };
        b[6][c] = { type: 'pawn', color: 'w', hasMoved: false };
        b[1][c] = { type: 'pawn', color: 'b', hasMoved: false };
        b[0][c] = { type: backRow[c], color: 'b', hasMoved: false };
      }
      return b;
    }

    function getVirtualLegalMovesForSquare(r, c, vBoard) {
      const piece = vBoard[r][c];
      if (!piece) return [];
      const pseudo = getPseudoMovesForPiece(r, c, vBoard);
      const legal = [];
      for (const m of pseudo) {
        const savedTarget = vBoard[m.r][m.c];
        vBoard[m.r][m.c] = piece;
        vBoard[r][c] = null;
        const inCheck = isKingInCheck(piece.color, vBoard);
        vBoard[r][c] = piece;
        vBoard[m.r][m.c] = savedTarget;
        if (!inCheck) legal.push(m);
      }
      return legal;
    }

    function parseNotationToMoves(notationText) {
      const cleaned = String(notationText || '')
        .replace(/\[[^\]]*\]/g, ' ')
        .replace(/\{[^}]*\}/g, ' ')
        .replace(/;[^\n]*/g, ' ')
        .replace(/\([^)]*\)/g, ' ');

      const rawTokens = cleaned
        .split(/\s+/)
        .map((t) => t.replace(/^\d+\.+/g, '').trim())
        .filter((t) => t && !/^(1-0|0-1|1\/2-1\/2|\*|\d+\.?)$/.test(t));

      const vBoard = createInitialVirtualBoard();
      let turn = 'w';
      const parsedMoves = [];
      const promoMap = { q: 'queen', r: 'rook', b: 'bishop', n: 'knight' };
      const sanPieceMap = { N: 'knight', B: 'bishop', R: 'rook', Q: 'queen', K: 'king', P: 'pawn' };

      for (const rawTok of rawTokens) {
        let tok = rawTok.replace(/[+#!?]+$/g, '');
        if (!tok) continue;

        let matched = null;

        // 1. Castling (O-O / 0-0 / O-O-O / 0-0-0)
        if (/^(O-O-O|0-0-0|O-O|0-0)$/i.test(tok)) {
          const isQueenside = tok.length >= 5;
          const kr = turn === 'w' ? 7 : 0;
          const fromC = 4;
          const toC = isQueenside ? 2 : 6;
          if (vBoard[kr][fromC] && vBoard[kr][fromC].type === 'king') {
            matched = {
              fromR: kr,
              fromC,
              toR: kr,
              toC,
              pieceType: 'king',
              capture: false,
              promotion: null,
              castling: isQueenside ? 'q' : 'k'
            };
          }
        }

        // 2. Coordinate / UCI notation (e.g. e2e4, e2-e4, e4xd5, g1f3, e7e8q)
        if (!matched) {
          const uciMatch = tok.match(/^([a-h])([1-8])[-x]?([a-h])([1-8])(?:=?([qrbnQRBN]))?$/);
          if (uciMatch) {
            const fromC = uciMatch[1].charCodeAt(0) - 97;
            const fromR = 8 - parseInt(uciMatch[2], 10);
            const toC = uciMatch[3].charCodeAt(0) - 97;
            const toR = 8 - parseInt(uciMatch[4], 10);
            const promoChar = uciMatch[5] ? uciMatch[5].toLowerCase() : null;
            const p = vBoard[fromR]?.[fromC];
            if (p && p.color === turn) {
              matched = {
                fromR,
                fromC,
                toR,
                toC,
                pieceType: p.type,
                capture: Boolean(vBoard[toR]?.[toC]),
                promotion: promoChar ? promoMap[promoChar] : null
              };
            }
          }
        }

        // 3. Standard Algebraic Notation (SAN: e4, exd5, Nf3, Nc6, Bc4, Qxd5, Nbd7, R1e2, e8=Q)
        if (!matched) {
          let promotion = null;
          const promoEq = tok.match(/=([QRBNqrbn])$/);
          if (promoEq) {
            promotion = promoMap[promoEq[1].toLowerCase()] || 'queen';
            tok = tok.slice(0, -2);
          }

          let pieceType = 'pawn';
          let rest = tok;
          if (/^[NBRQK]/.test(rest)) {
            pieceType = sanPieceMap[rest[0]];
            rest = rest.slice(1);
          } else if (/^P/.test(rest)) {
            pieceType = 'pawn';
            rest = rest.slice(1);
          }

          const destMatch = rest.match(/([a-h])([1-8])$/);
          if (destMatch) {
            const toC = destMatch[1].charCodeAt(0) - 97;
            const toR = 8 - parseInt(destMatch[2], 10);
            const prefix = rest.slice(0, rest.length - 2).replace(/x/g, '');

            let disambigC = null;
            let disambigR = null;
            for (const ch of prefix) {
              if (ch >= 'a' && ch <= 'h') disambigC = ch.charCodeAt(0) - 97;
              else if (ch >= '1' && ch <= '8') disambigR = 8 - parseInt(ch, 10);
            }

            const candidates = [];
            for (let r = 0; r < 8; r++) {
              for (let c = 0; c < 8; c++) {
                const p = vBoard[r][c];
                if (!p || p.color !== turn || p.type !== pieceType) continue;
                if (disambigC !== null && c !== disambigC) continue;
                if (disambigR !== null && r !== disambigR) continue;
                const legals = getVirtualLegalMovesForSquare(r, c, vBoard);
                const hit = legals.find((m) => m.r === toR && m.c === toC);
                if (hit) {
                  candidates.push({
                    fromR: r,
                    fromC: c,
                    toR,
                    toC,
                    pieceType,
                    capture: Boolean(hit.capture || vBoard[toR][toC]),
                    promotion
                  });
                }
              }
            }
            if (candidates.length > 0) {
              matched = candidates[0];
            }
          }
        }

        if (!matched) {
          console.warn('Could not parse notation token:', rawTok);
          break;
        }

        const movingPiece = vBoard[matched.fromR][matched.fromC];
        vBoard[matched.fromR][matched.fromC] = null;
        if (matched.castling) {
          const kr = matched.fromR;
          if (matched.castling === 'k') {
            vBoard[kr][5] = vBoard[kr][7];
            vBoard[kr][7] = null;
          } else {
            vBoard[kr][3] = vBoard[kr][0];
            vBoard[kr][0] = null;
          }
        }
        const finalType =
          matched.promotion ||
          (movingPiece.type === 'pawn' && (matched.toR === 0 || matched.toR === 7)
            ? 'queen'
            : movingPiece.type);
        vBoard[matched.toR][matched.toC] = {
          type: finalType,
          color: turn,
          hasMoved: true
        };

        parsedMoves.push({
          index: parsedMoves.length,
          ply: parsedMoves.length + 1,
          moveNumber: Math.floor(parsedMoves.length / 2) + 1,
          color: turn,
          san: rawTok,
          fromR: matched.fromR,
          fromC: matched.fromC,
          toR: matched.toR,
          toC: matched.toC,
          pieceType: matched.pieceType,
          capture: matched.capture,
          promotion: matched.promotion || 'queen'
        });

        turn = turn === 'w' ? 'b' : 'w';
      }

      return parsedMoves;
    }

    function updateScriptBarUI() {
      const label = document.getElementById('script-step-label');
      const statusMsg = document.getElementById('script-status-msg');
      const prevBtn = document.getElementById('btn-script-prev');
      const nextBtn = document.getElementById('btn-script-next');

      const total = scriptMoves.length;
      if (label) {
        if (total === 0) {
          label.textContent = `Move ${moveHistory.length}`;
        } else if (scriptDeviated) {
          label.textContent = `Move ${moveHistory.length} • Custom Takeover`;
        } else if (scriptCursor < total) {
          const nextSan = scriptMoves[scriptCursor].san;
          label.textContent = `Step ${scriptCursor}/${total} • Next: ${nextSan}`;
        } else {
          label.textContent = `Step ${total}/${total} (Done)`;
        }
      }
      if (prevBtn) {
        prevBtn.disabled = moveHistory.length === 0 && !preMoveHighlightTask && !isAnimatingMove;
      }
      if (nextBtn) {
        nextBtn.disabled = gameOver || (!scriptDeviated && total > 0 && scriptCursor >= total && !preMoveHighlightTask);
      }
      if (statusMsg && total > 0) {
        if (scriptDeviated) {
          statusMsg.textContent = `Custom takeover active at Move ${moveHistory.length} (Use [ to step back or ] for AI move).`;
        } else {
          statusMsg.textContent = `Loaded ${total} half-moves. Step ${scriptCursor}/${total} ready (Use [ and ] to step, Arrow keys to rotate cam).`;
        }
      }
    }

    const DEFAULT_DIRECTOR_NOTATION =
      '1. e4 d5 2. exd5 Qxd5 3. Nc3 Qd8 4. d4 c6 5. Bc4 h6 6. Nf3 Bg4 7. Bxf7+ Kxf7 8. Ne5+ Ke8 9. Qxg4 Nf6 10. Qg6#';

    function loadNotationScript(notationStr, options = {}) {
      const parsed = parseNotationToMoves(notationStr);
      scriptMoves = parsed;
      scriptCursor = 0;
      scriptDeviated = false;
      scriptedGameActive = parsed.length > 0;
      const inputEl = document.getElementById('input-notation');
      if (inputEl && notationStr) {
        inputEl.value = notationStr;
      }
      resetChessBoard(Boolean(options.orientCamera), true);
      updateScriptBarUI();
      return {
        ok: parsed.length > 0,
        count: parsed.length,
        moves: parsed
      };
    }

    function completeCurrentMoveImmediately() {
      if (preMoveHighlightTask) {
        const mv = preMoveHighlightTask.move;
        const fromScriptFlag = Boolean(preMoveHighlightTask.fromScript);
        preMoveHighlightTask = null;
        executeChessMove(mv.fromR, mv.fromC, mv.toR, mv.toC, { fromScript: fromScriptFlag });
      }
      let safety = 0;
      while (activeMoveTweens.length > 0 && safety < 200) {
        safety++;
        for (let i = activeMoveTweens.length - 1; i >= 0; i--) {
          const done = activeMoveTweens[i](0.05);
          if (done) activeMoveTweens.splice(i, 1);
        }
      }
    }

    function isScriptMoveLegalOnCurrentBoard(mv) {
      if (!mv) return false;
      const piece = boardState[mv.fromR]?.[mv.fromC];
      if (!piece || piece.color !== currentTurn) return false;
      const destPiece = boardState[mv.toR]?.[mv.toC];
      if (destPiece && destPiece.color === piece.color) return false;
      const legals = getLegalMovesForPiece(mv.fromR, mv.fromC);
      return legals.some((m) => m.r === mv.toR && m.c === mv.toC);
    }

    function stepScriptForward() {
      if (gameOver) return false;

      // If a move animation or pre-move highlight is currently running, finish it cleanly before advancing
      if (isAnimatingMove || preMoveHighlightTask) {
        completeCurrentMoveImmediately();
        if (gameOver) return false;
        if (!scriptDeviated && scriptMoves.length > 0 && scriptCursor >= scriptMoves.length) return false;
      }

      // If no notation script has been loaded yet and no moves have been played, parse the default script in #input-notation
      if (scriptMoves.length === 0 && moveHistory.length === 0) {
        const defaultPgn =
          document.getElementById('input-notation')?.value || DEFAULT_DIRECTOR_NOTATION;
        loadNotationScript(defaultPgn, { orientCamera: false });
      }

      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }

      // Determine whether the next scripted move is still valid on the current board
      let nextMove = null;
      let isFromScript = false;
      if (!scriptDeviated && scriptCursor < scriptMoves.length) {
        const candidate = scriptMoves[scriptCursor];
        if (isScriptMoveLegalOnCurrentBoard(candidate)) {
          nextMove = candidate;
          isFromScript = true;
          scriptedGameActive = true;
        } else {
          scriptDeviated = true;
          scriptedGameActive = false;
        }
      }

      // If the user took over and deviated from the script, Next ] cleanly executes a smart legal move for currentTurn
      if (!nextMove) {
        if (!scriptDeviated && scriptMoves.length > 0 && scriptCursor >= scriptMoves.length) {
          return false;
        }
        const aiFallback = chooseSmartAIMove(currentTurn);
        if (!aiFallback) return false;
        nextMove = {
          fromR: aiFallback.fromR,
          fromC: aiFallback.fromC,
          toR: aiFallback.toR,
          toC: aiFallback.toC,
          color: currentTurn
        };
        isFromScript = false;
      }

      const chkHighlight = document.getElementById('chk-premove-highlight');
      const chkBoth = document.getElementById('chk-premove-both');
      const showPreHighlight = chkHighlight ? chkHighlight.checked : true;
      const highlightBothSides = chkBoth ? chkBoth.checked : false;

      // Feature 3c: When triggering moves for the player's side (or both sides if toggled),
      // first show selecting the piece and its legal destination squares before executing the move!
      if (showPreHighlight && (nextMove.color === playerColor || highlightBothSides)) {
        selectedSquare = { r: nextMove.fromR, c: nextMove.fromC };
        validMoves = getLegalMovesForPiece(nextMove.fromR, nextMove.fromC);
        showSquareHighlights(nextMove.fromR, nextMove.fromC, validMoves);
        preMoveHighlightTask = {
          move: nextMove,
          fromScript: isFromScript,
          elapsedSim: 0,
          startWallMs: performance.now(),
          duration: 0.62
        };
        updateScriptBarUI();
        return true;
      }

      return executeChessMove(nextMove.fromR, nextMove.fromC, nextMove.toR, nextMove.toC, {
        fromScript: isFromScript
      });
    }

    function stepScriptBackward() {
      if (preMoveHighlightTask) {
        preMoveHighlightTask = null;
        clearSquareHighlights();
        selectedSquare = null;
        validMoves = [];
        updateScriptBarUI();
        return true;
      }

      if (moveHistory.length === 0) {
        return false;
      }

      const lastEntry = moveHistory.pop();
      restoreBoardSnapshot(lastEntry.snapshot);
      return true;
    }

    // =========================================================================
    // Feature 1: Toggle All On-Screen UI Off/On for Clean Cinematic Recording
    // =========================================================================
    function toggleUI(forceHidden) {
      const shouldHide =
        typeof forceHidden === 'boolean'
          ? forceHidden
          : !document.body.classList.contains('cinematic-ui-hidden');
      document.body.classList.toggle('cinematic-ui-hidden', shouldHide);
      const btnHide = document.getElementById('btn-hide-ui');
      if (btnHide) {
        btnHide.textContent = shouldHide ? 'Show UI [H]' : 'Hide UI [H]';
      }
      return shouldHide;
    }

    // =========================================================================
    // Feature 4: Video-Game Style WASD + R/F Translation & Arrow-Key Rotation
    // with Configurable Speed (Default 10%) & Smooth Ease-In / Ease-Out
    // =========================================================================
    const heldCameraKeys = new Set();
    const CAM_MOVE_KEY_CODES = new Set([
      'KeyW',
      'KeyA',
      'KeyS',
      'KeyD',
      'KeyR',
      'KeyF',
      'ArrowUp',
      'ArrowDown',
      'ArrowLeft',
      'ArrowRight'
    ]);
    let cameraKeySpeedPct = 35;
    let cameraRotSpeedPct = 35;
    const keyMoveVelocity = new THREE.Vector3(0, 0, 0);
    const keyRotVelocity = { yaw: 0, pitch: 0 };

    function setCameraKeySpeedPercent(pct) {
      const clamped = Math.max(1, Math.min(200, Math.round(Number(pct) || 10)));
      cameraKeySpeedPct = clamped;
      const sliderEl = document.getElementById('input-cam-speed');
      const valEl = document.getElementById('cam-speed-val');
      if (sliderEl && Number(sliderEl.value) !== clamped) {
        sliderEl.value = String(clamped);
      }
      if (valEl) {
        valEl.textContent = `${clamped}%`;
      }
      return cameraKeySpeedPct;
    }

    function setCameraRotSpeedPercent(pct) {
      const clamped = Math.max(1, Math.min(200, Math.round(Number(pct) || 10)));
      cameraRotSpeedPct = clamped;
      const sliderEl = document.getElementById('input-rot-speed');
      const valEl = document.getElementById('rot-speed-val');
      if (sliderEl && Number(sliderEl.value) !== clamped) {
        sliderEl.value = String(clamped);
      }
      if (valEl) {
        valEl.textContent = `${clamped}%`;
      }
      return cameraRotSpeedPct;
    }

    const camSpeedSliderEl = document.getElementById('input-cam-speed');
    if (camSpeedSliderEl) {
      camSpeedSliderEl.addEventListener('input', (e) => {
        setCameraKeySpeedPercent(e.target.value);
      });
      camSpeedSliderEl.addEventListener('change', (e) => {
        setCameraKeySpeedPercent(e.target.value);
      });
    }

    const rotSpeedSliderEl = document.getElementById('input-rot-speed');
    if (rotSpeedSliderEl) {
      rotSpeedSliderEl.addEventListener('input', (e) => {
        setCameraRotSpeedPercent(e.target.value);
      });
      rotSpeedSliderEl.addEventListener('change', (e) => {
        setCameraRotSpeedPercent(e.target.value);
      });
    }

    function isTypingInInput(el) {
      if (!el) return false;
      const tag = (el.tagName || '').toUpperCase();
      if (tag === 'TEXTAREA' || el.isContentEditable) return true;
      if (tag === 'INPUT') {
        const type = (el.type || '').toLowerCase();
        return type !== 'range' && type !== 'checkbox' && type !== 'button';
      }
      return false;
    }

    window.addEventListener('keydown', (e) => {
      if (isTypingInInput(document.activeElement)) return;
      if (e.ctrlKey || e.metaKey || e.altKey) return;

      if (sceneMode !== 'playing') return;

      if (CAM_MOVE_KEY_CODES.has(e.code)) {
        e.preventDefault();
        heldCameraKeys.add(e.code);
        return;
      }

      if (e.code === 'KeyH' || e.code === 'KeyU') {
        e.preventDefault();
        toggleUI();
        return;
      }

      if (e.code === 'KeyC' && !e.ctrlKey && !e.metaKey && !e.altKey) {
        e.preventDefault();
        toggleSlowMoCaptureCam();
      }
    });

    window.addEventListener('keyup', (e) => {
      if (CAM_MOVE_KEY_CODES.has(e.code)) {
        heldCameraKeys.delete(e.code);
      }
    });

    window.addEventListener('blur', () => {
      heldCameraKeys.clear();
    });

    // =========================================================================
    // Feature 7: Checkmate Rigged King Fall-Over Animation & Cathedral Overlay
    // =========================================================================
    function spawnKingFallImpact(worldPos, color, dirX = 0, dirZ = 1) {
      soundEngine.playStoneShatter();
      if (captureSpatterEnabled) {
        soundEngine.playFluidSplatter('checkmate');
        fluidSystem.spawnStrikeSpatter(worldPos, dirX, dirZ, 'checkmate', 'king');
      }
      const mat = color === 'w' ? whitePieceMat : blackPieceMat;
      const kingShards = Math.max(8, Math.round(18 * particleIntensityScale));
      for (let i = 0; i < kingShards; i++) {
        const sz = 0.015 + Math.random() * 0.028;
        const geo = new THREE.DodecahedronGeometry(sz, 0);
        const frag = new THREE.Mesh(geo, mat);
        frag.position.set(
          worldPos.x + (Math.random() - 0.5) * 0.14,
          BOARD_SURFACE_Y + 0.04 + Math.random() * 0.10,
          worldPos.z + (Math.random() - 0.5) * 0.14
        );
        frag.castShadow = true;
        scene.add(frag);
        shatterDebris.push({
          mesh: frag,
          vel: new THREE.Vector3(
            (Math.random() - 0.5) * 1.45,
            0.65 + Math.random() * 1.25,
            (Math.random() - 0.5) * 1.45
          ),
          rotVel: new THREE.Vector3(
            Math.random() * 8,
            Math.random() * 8,
            Math.random() * 8
          ),
          life: 1.65
        });
      }
      impactFlashLight.color.setHex(0xb80e18);
      impactFlashLight.position.set(worldPos.x, BOARD_SURFACE_Y + 0.35, worldPos.z);
      impactFlashLight.intensity = 6.8;
    }

    function getSurvivingPiecesSnapshot() {
      const list = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r][c];
          if (p) {
            list.push({ type: p.type, color: p.color, row: r, col: c });
          }
        }
      }
      return list;
    }

    function buildCeasefireSummary(reason, winnerColor = null, defeatedColor = null) {
      const surviving = getSurvivingPiecesSnapshot();
      const survivingWhite = surviving.filter((p) => p.color === 'w');
      const survivingBlack = surviving.filter((p) => p.color === 'b');
      const whiteRepresentative = selectCeasefireRepresentative(survivingWhite, 'w');
      const blackRepresentative = selectCeasefireRepresentative(survivingBlack, 'b');
      return {
        reason,
        winnerColor,
        defeatedColor,
        survivingWhite,
        survivingBlack,
        capturedWhitePieces: [...capturedWhitePieces],
        capturedBlackPieces: [...capturedBlackPieces],
        whiteRepresentative,
        blackRepresentative,
        fullMoves: Math.max(1, Math.ceil(sanHistory.length / 2))
      };
    }

    function startCeasefireSequence(summary, options = {}) {
      if (!summary) return false;
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      if (ceasefireDelayTimer) {
        clearTimeout(ceasefireDelayTimer);
        ceasefireDelayTimer = null;
      }
      ceasefireTriggeredForMatch = true;
      heldCameraKeys.clear();
      activeCamTransition = null;
      clearSquareHighlights();
      clearHintHighlights();
      selectedSquare = null;
      validMoves = [];
      sceneMode = 'story';
      orbitControls.enabled = false;
      if (gameResult) {
        gameResult.ceasefireSummary = summary;
      }
      emitRemixState();
      window.dispatchEvent(
        new CustomEvent('wizard-chess-ceasefire-active', {
          detail: { summary }
        })
      );
      ensureStoryDirector().startCeasefire(summary, {
        destination: 'playing',
        reducedCamera: options?.reducedCamera ?? latestStoryPrefs.reducedCamera,
        reducedEffects: options?.reducedEffects ?? latestStoryPrefs.reducedEffects,
        cinematicAudio: options?.cinematicAudio ?? latestStoryPrefs.cinematicAudio
      });
      return true;
    }

    function triggerCeasefireIfNeeded(summary) {
      if (ceasefireTriggeredForMatch || sceneMode === 'story') return;
      startCeasefireSequence(summary);
    }

    function resolveTimedCeasefire() {
      if (gameOver || ceasefireTriggeredForMatch) return null;
      if (aiTimer) {
        clearTimeout(aiTimer);
        aiTimer = null;
      }
      gameOver = true;
      const summary = buildCeasefireSummary('timed_ceasefire', null, null);
      gameResult = {
        outcome: 'draw',
        reason: 'timed_ceasefire',
        winnerColor: null,
        defeatedColor: null,
        ceasefireSummary: summary
      };
      updateTurnUI();
      startCeasefireSequence(summary);
      return summary;
    }

    function showCheckmateBanner(winnerColor, defeatedColor) {
      soundEngine.playCheckmate();
      const outcome =
        aiDifficulty === 'local2p'
          ? 'victory'
          : winnerColor === playerColor
            ? 'victory'
            : 'defeat';
      gameResult = {
        outcome,
        reason: 'checkmate',
        winnerColor,
        defeatedColor
      };
      checkmateState.bannerVisible = true;
      emitRemixState();
    }

    function triggerCheckmateSequence(defeatedColor = currentTurn, winnerColor = null, isReplay = false) {
      const actualWinner = winnerColor || (defeatedColor === 'w' ? 'b' : 'w');

      // Find the defeated King on the board
      let kingPiece = null;
      let kingR = -1;
      let kingC = -1;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r][c];
          if (p && p.type === 'king' && p.color === defeatedColor) {
            kingPiece = p;
            kingR = r;
            kingC = c;
            break;
          }
        }
      }

      checkmateState.active = true;
      checkmateState.defeatedColor = defeatedColor;
      checkmateState.winnerColor = actualWinner;
      checkmateState.kingFallAngleDeg = 0;
      checkmateState.phase = 'stagger';

      if (!kingPiece || !kingPiece.mesh) {
        showCheckmateBanner(actualWinner, defeatedColor);
        if (!isReplay && !ceasefireTriggeredForMatch) {
          ceasefireDelayTimer = window.setTimeout(() => {
            triggerCeasefireIfNeeded(buildCeasefireSummary('checkmate', actualWinner, defeatedColor));
          }, 950);
        }
        return false;
      }

      // Find the checkmating attacker piece so the King falls away from the blow or into the clearest open square
      let attackerPos = null;
      if (moveHistory.length > 0) {
        const lastMv = moveHistory[moveHistory.length - 1].move;
        if (lastMv) {
          attackerPos = boardToWorld(lastMv.toR, lastMv.toC);
        }
      }
      if (!attackerPos) {
        for (let r = 0; r < 8; r++) {
          for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p && p.color === actualWinner) {
              const moves = getPseudoMovesForPiece(r, c, boardState);
              if (moves.some((m) => m.r === kingR && m.c === kingC)) {
                attackerPos = boardToWorld(r, c);
                break;
              }
            }
          }
        }
      }

      const homePos = boardToWorld(kingR, kingC);
      const forwardDirZ = defeatedColor === 'b' ? 1 : -1;

      // Evaluate 16 candidate fall directions around the King to pick the clearest open path on the board
      let bestDirX = 0.24;
      let bestDirZ = forwardDirZ * 0.97;
      let bestScore = -Infinity;

      const awayFromAttacker = attackerPos
        ? new THREE.Vector2(homePos.x - attackerPos.x, homePos.z - attackerPos.z).normalize()
        : new THREE.Vector2(0.25, forwardDirZ).normalize();

      for (let i = 0; i < 16; i++) {
        const ang = (i / 16) * Math.PI * 2;
        const dx = Math.cos(ang);
        const dz = Math.sin(ang);

        // Check where the King's crown (0.50m from base) lands in board coordinates
        const tipWorldX = homePos.x + dx * 0.44;
        const tipWorldZ = homePos.z + dz * 0.44;
        const tipC = Math.round(tipWorldX / BOARD_SQ_SIZE + 3.5);
        const tipR = Math.round(tipWorldZ / BOARD_SQ_SIZE + 3.5);

        let score = 0;
        // Prefer staying inside the 8x8 board surface
        if (tipR >= 0 && tipR < 8 && tipC >= 0 && tipC < 8) {
          score += 40;
          const occ = boardState[tipR]?.[tipC];
          if (!occ) {
            score += 65; // Open square for the fallen King's body & crown!
          } else if (occ !== kingPiece) {
            score -= 50;
          }
        } else {
          score -= 35;
        }

        // Prefer falling away from the attacker's blow or forward-diagonally toward the center
        score += (dx * awayFromAttacker.x + dz * awayFromAttacker.y) * 18;
        score += dz * forwardDirZ * 14;

        if (score > bestScore) {
          bestScore = score;
          bestDirX = dx;
          bestDirZ = dz;
        }
      }

      const fallLen = Math.hypot(bestDirX, bestDirZ) || 1;
      const fallDirX = bestDirX / fallLen;
      const fallDirZ = bestDirZ / fallLen;

      // Highlight the defeated King's square with a crimson-and-gold Checkmate ring
      clearSquareHighlights();
      const outerRingGeo = new THREE.RingGeometry(0.135, 0.175, 36);
      outerRingGeo.rotateX(-Math.PI / 2);
      const outerRingMat = new THREE.MeshBasicMaterial({ color: 0xe63946, side: THREE.DoubleSide });
      const outerRing = new THREE.Mesh(outerRingGeo, outerRingMat);
      outerRing.position.set(homePos.x, BOARD_SURFACE_Y + 0.012, homePos.z);
      squareHighlightsGroup.add(outerRing);

      const innerRingGeo = new THREE.RingGeometry(0.10, 0.125, 36);
      innerRingGeo.rotateX(-Math.PI / 2);
      const innerRingMat = new THREE.MeshBasicMaterial({ color: 0xf5d76e, side: THREE.DoubleSide });
      const innerRing = new THREE.Mesh(innerRingGeo, innerRingMat);
      innerRing.position.set(homePos.x, BOARD_SURFACE_Y + 0.014, homePos.z);
      squareHighlightsGroup.add(innerRing);

      // Pause the King's idle mixer so its stone statue mesh pivots cleanly as a rigid monument
      if (kingPiece.currentAction) {
        kingPiece.currentAction.paused = true;
      }

      // Face the King toward the checkmating attacker (or forward) before toppling
      const baseYaw = attackerPos
        ? Math.atan2(attackerPos.x - homePos.x, attackerPos.z - homePos.z)
        : (defeatedColor === 'w' ? Math.PI : 0);
      const qBaseFacing = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), baseYaw);
      // Right-handed horizontal axis perpendicular to fallDir so +angle pitches the King's crown toward (fallDirX, 0, fallDirZ)
      const tiltAxis = new THREE.Vector3(fallDirZ, 0, -fallDirX).normalize();
      const qTilt = new THREE.Quaternion();

      // Smoothly frame the checkmate on the board if the user isn't manually flying the camera with WASD
      if (heldCameraKeys.size === 0) {
        const camSideX = homePos.x >= 0 ? -1.35 : 1.35;
        const camSideZ = homePos.z + forwardDirZ * 1.45;
        smoothCameraTo(
          new THREE.Vector3(homePos.x + camSideX, BOARD_SURFACE_Y + 1.15, camSideZ),
          new THREE.Vector3(
            homePos.x + fallDirX * 0.22,
            BOARD_SURFACE_Y + 0.18,
            homePos.z + fallDirZ * 0.22
          ),
          0.95
        );
      }

      const RIM_RADIUS = 0.135;    // Pedestal bottom rim radius so the lower edge stays grounded on the board
      const MAX_FALL_RAD = 1.50;   // 86 degrees: King lies fallen on its side across the board tiles
      const tStagger = 0.36;
      const tImpact = 1.12;
      const tTotal = 1.82;

      let elapsed = 0;
      let impactTriggered = false;
      let bannerShown = false;

      function applyKingTopplePose(thetaRad, shudderRoll = 0) {
        const clampedTheta = Math.max(-0.15, Math.min(1.55, thetaRad));
        checkmateState.kingFallAngleDeg = Number(((clampedTheta * 180) / Math.PI).toFixed(1));

        const px = homePos.x + fallDirX * RIM_RADIUS * (1 - Math.cos(clampedTheta));
        const py = BOARD_SURFACE_Y + RIM_RADIUS * Math.sin(Math.max(0, clampedTheta));
        const pz = homePos.z + fallDirZ * RIM_RADIUS * (1 - Math.cos(clampedTheta));
        kingPiece.mesh.position.set(px, py, pz);

        qTilt.setFromAxisAngle(tiltAxis, clampedTheta);
        if (Math.abs(shudderRoll) > 1e-4) {
          const qShudder = new THREE.Quaternion().setFromAxisAngle(
            new THREE.Vector3(fallDirX, 0, fallDirZ),
            shudderRoll
          );
          qTilt.multiply(qShudder);
        }
        kingPiece.mesh.quaternion.copy(qTilt).multiply(qBaseFacing);
      }

      function stepKingFall(dt) {
        if (!checkmateState.active || !kingPiece.mesh) return true;
        elapsed += dt;

        if (!bannerShown && elapsed >= 0.48) {
          bannerShown = true;
          showCheckmateBanner(actualWinner, defeatedColor);
        }

        if (elapsed <= tStagger) {
          // Phase 1: Royal Stagger & Tremor as the checkmate blow echoes through the King statue
          checkmateState.phase = 'stagger';
          const u = elapsed / tStagger;
          const shudder = Math.sin(u * Math.PI * 6) * 0.065 * (1 - u * 0.3);
          const initialLean = u * u * 0.12;
          applyKingTopplePose(initialLean, shudder);
        } else if (elapsed <= tImpact) {
          // Phase 2: Accelerating Gravity Topple around the stone pedestal rim (0.12 rad -> 1.50 rad = 86 deg)
          checkmateState.phase = 'topple';
          const u = Math.min(1, (elapsed - tStagger) / (tImpact - tStagger));
          const gravCurve = Math.pow(u, 2.25);
          const theta = 0.12 + (MAX_FALL_RAD - 0.12) * gravCurve;
          applyKingTopplePose(theta, 0);
        } else {
          // Phase 3: Heavy Stone Impact, Crown Shard Burst & Damped Restitution Bounce
          checkmateState.phase = 'impact';
          if (!impactTriggered) {
            impactTriggered = true;
            const crownImpactPos = new THREE.Vector3(
              homePos.x + fallDirX * 0.45,
              BOARD_SURFACE_Y,
              homePos.z + fallDirZ * 0.45
            );
            spawnKingFallImpact(crownImpactPos, defeatedColor, fallDirX, fallDirZ);
          }

          const uBounce = Math.min(1, (elapsed - tImpact) / (tTotal - tImpact));
          const bounceAmp = 0.13 * Math.pow(1 - uBounce, 1.85);
          const theta = MAX_FALL_RAD - Math.abs(Math.sin(uBounce * Math.PI * 2.0)) * bounceAmp;
          applyKingTopplePose(theta, 0);

          // Subtle damped camera tremor when the heavy stone King crashes onto the altar board
          if (elapsed <= tImpact + 0.28) {
            const sProg = (elapsed - tImpact) / 0.28;
            const decay = (1 - sProg) * (1 - sProg);
            camera.position.y += Math.cos(sProg * Math.PI * 8) * 0.022 * decay;
          }
        }

        if (elapsed >= tTotal) {
          applyKingTopplePose(MAX_FALL_RAD, 0);
          checkmateState.phase = 'fallen';
          if (!bannerShown) {
            showCheckmateBanner(actualWinner, defeatedColor);
          }
          if (!isReplay && !ceasefireTriggeredForMatch && !ceasefireDelayTimer) {
            ceasefireDelayTimer = window.setTimeout(() => {
              ceasefireDelayTimer = null;
              if (!ceasefireTriggeredForMatch && gameResult?.reason === 'checkmate') {
                triggerCeasefireIfNeeded(buildCeasefireSummary('checkmate', actualWinner, defeatedColor));
              }
            }, 1150);
          }
          return true;
        }
        return false;
      }

      activeMoveTweens.push(stepKingFall);
      return true;
    }

    // =========================================================================
    // UI & Turn Status Updates
    // =========================================================================
    function updateTurnUI() {
      const turnDot = document.getElementById('turn-dot');
      const turnText = document.getElementById('turn-text');
      const modeBadge = document.getElementById('mode-badge');
      const btnAiMove = document.getElementById('btn-ai-move');
      const btnSideToggle = document.getElementById('btn-side-toggle');
      const roomPill = document.getElementById('room-pill');
      const capturedTray = document.getElementById('captured-tray');

      if (turnDot) {
        turnDot.className = 'turn-dot' + (currentTurn === 'b' ? ' black' : '');
      }

      const legalMoves = getAllLegalMoves(currentTurn);
      const inCheck = isKingInCheck(currentTurn, boardState);

      if (legalMoves.length === 0) {
        gameOver = true;
        if (inCheck) {
          const winnerColor = currentTurn === 'w' ? 'b' : 'w';
          const winner = winnerColor === 'w' ? 'White' : 'Black';
          if (turnText) turnText.textContent = `Checkmate — ${winner} Wins`;
          if (!checkmateState.active) {
            triggerCheckmateSequence(currentTurn, winnerColor);
          }
        } else {
          if (turnText) turnText.textContent = 'Stalemate — Draw';
          gameResult = {
            outcome: 'draw',
            reason: 'stalemate',
            winnerColor: null,
            defeatedColor: null
          };
          if (!ceasefireTriggeredForMatch && !ceasefireDelayTimer) {
            ceasefireDelayTimer = window.setTimeout(() => {
              ceasefireDelayTimer = null;
              if (!ceasefireTriggeredForMatch && gameResult?.reason === 'stalemate') {
                triggerCeasefireIfNeeded(buildCeasefireSummary('stalemate', null, null));
              }
            }, 950);
          }
        }
      } else {
        gameResult = null;
        const turnLabel = currentTurn === 'w' ? 'White to Move' : 'Black to Move';
        const aiColor = playerColor === 'w' ? 'b' : 'w';
        const isAiTurn =
          !scriptedGameActive &&
          gameMode === 'single' &&
          aiDifficulty !== 'local2p' &&
          currentTurn === aiColor;
        if (turnText) {
          if (inCheck) {
            turnText.textContent = `${turnLabel} — Check`;
          } else if (isAiTurn) {
            turnText.textContent = `${turnLabel} (AI)`;
          } else {
            turnText.textContent = turnLabel;
          }
        }
      }

      if (modeBadge) {
        if (aiDifficulty === 'local2p') {
          modeBadge.textContent = '2P Pass & Play';
        } else {
          modeBadge.textContent = `Playing as ${playerColor === 'w' ? 'White' : 'Black'}`;
        }
      }
      if (btnAiMove) {
        btnAiMove.style.display = 'inline-flex';
      }
      if (btnSideToggle) {
        btnSideToggle.style.display = 'inline-flex';
        btnSideToggle.textContent = playerColor === 'w' ? 'Play as Black' : 'Play as White';
      }
      if (roomPill) {
        roomPill.style.display = 'none';
      }

      if (capturedTray && !capturedTray.dataset.reactManaged) {
        if (capturedByWhite > 0 || capturedByBlack > 0) {
          capturedTray.textContent = `Captured — White: ${capturedByWhite} | Black: ${capturedByBlack}`;
        } else {
          capturedTray.textContent = '';
        }
      }
      if (typeof updateScriptBarUI === 'function') updateScriptBarUI();
      emitRemixState();
    }

    // =========================================================================
    // Raycasting & Board Interaction
    // =========================================================================
    const raycaster = new THREE.Raycaster();
    const pointer = new THREE.Vector2();
    let pointerDownPos = { x: 0, y: 0 };

    renderer.domElement.addEventListener('pointerdown', (e) => {
      pointerDownPos = { x: e.clientX, y: e.clientY };
    });

    renderer.domElement.addEventListener('pointerup', (e) => {
      if (sceneMode !== 'playing') return;
      const moveDist = Math.hypot(e.clientX - pointerDownPos.x, e.clientY - pointerDownPos.y);
      if (moveDist > 6) return;
      if (isAnimatingMove || gameOver) return;

      // Enforce turn ownership in Multiplayer, and in Single Player only block while AI auto-move timer is actively pending
      if (gameMode === 'multi' && currentTurn !== playerColor) return;
      if (!scriptedGameActive && gameMode === 'single' && currentTurn !== playerColor && aiTimer !== null) return;

      const rect = renderer.domElement.getBoundingClientRect();
      pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
      pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;

      raycaster.setFromCamera(pointer, camera);

      const pieceMeshes = [];
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          if (boardState[r][c] && boardState[r][c].mesh) {
            pieceMeshes.push(boardState[r][c].mesh);
          }
        }
      }

      const hits = raycaster.intersectObjects([...pieceMeshes, ...boardSquareMeshes], true);
      if (hits.length === 0) {
        if (preMoveHighlightTask) preMoveHighlightTask = null;
        clearSquareHighlights();
        selectedSquare = null;
        validMoves = [];
        return;
      }

      let clickedR = -1;
      let clickedC = -1;
      let obj = hits[0].object;
      while (obj) {
        if (obj.userData && obj.userData.piece) {
          clickedR = obj.userData.piece.r;
          clickedC = obj.userData.piece.c;
          break;
        }
        if (obj.userData && obj.userData.isSquare) {
          clickedR = obj.userData.r;
          clickedC = obj.userData.c;
          break;
        }
        obj = obj.parent;
      }

      if (clickedR === -1) return;

      // Cancel any pending scripted pre-move highlight timer when the user manually interacts with the board
      if (preMoveHighlightTask) {
        preMoveHighlightTask = null;
      }

      if (selectedSquare) {
        const move = validMoves.find(
          (m) =>
            (m.r === clickedR && m.c === clickedC) ||
            (m.castle && m.r === clickedR && m.rookFromC === clickedC)
        );
        if (move) {
          executeChessMove(selectedSquare.r, selectedSquare.c, move.r, move.c);
          return;
        }
      }

      const clickedPiece = boardState[clickedR][clickedC];
      if (clickedPiece && clickedPiece.color === currentTurn) {
        selectedSquare = { r: clickedR, c: clickedC };
        validMoves = getLegalMovesForPiece(clickedR, clickedC);
        showSquareHighlights(clickedR, clickedC, validMoves);
        soundEngine.playSelect();
      } else {
        clearSquareHighlights();
        selectedSquare = null;
        validMoves = [];
      }
    });

    // =========================================================================
    // Multiplayer Room Synchronization (Same-Origin API + Static Site Fallback)
    // =========================================================================
    const CLOUD_MP_API_BASE = '';
    const isStaticHost =
      window.location.hostname.includes('zipline') ||
      window.location.hostname.includes('github.io') ||
      window.location.protocol === 'file:';

    let staticBroadcastChannel = null;
    try {
      if (typeof BroadcastChannel !== 'undefined') {
        staticBroadcastChannel = new BroadcastChannel('wizard_chess_mp_channel');
        staticBroadcastChannel.onmessage = (ev) => {
          const msg = ev.data;
          if (msg && msg.type === 'room_state' && msg.room && msg.room.code === roomCode) {
            applyRemoteRoomState(msg.room);
          }
        };
      }
    } catch (e) {}

    window.addEventListener('storage', (ev) => {
      if (ev.key === `wizard_chess_room_${roomCode}` && ev.newValue) {
        try {
          applyRemoteRoomState(JSON.parse(ev.newValue));
        } catch (e) {}
      }
    });

    function getStaticRoom(code) {
      try {
        const raw = localStorage.getItem(`wizard_chess_room_${code}`);
        return raw ? JSON.parse(raw) : null;
      } catch (e) {
        return null;
      }
    }

    function saveAndBroadcastStaticRoom(room) {
      try {
        localStorage.setItem(`wizard_chess_room_${room.code}`, JSON.stringify(room));
      } catch (e) {}
      try {
        if (staticBroadcastChannel) {
          staticBroadcastChannel.postMessage({ type: 'room_state', room });
        }
      } catch (e) {}
    }

    function ensurePlayerToken() {
      if (!playerToken) {
        playerToken = 'tok_' + Math.random().toString(36).slice(2, 12) + Date.now().toString(36);
        try {
          localStorage.setItem('wizard_chess_token', playerToken);
        } catch (e) {}
      }
      return playerToken;
    }

    async function mpApiRequest(apiPath, options = {}) {
      const bases = isStaticHost
        ? (CLOUD_MP_API_BASE ? [CLOUD_MP_API_BASE] : [])
        : (CLOUD_MP_API_BASE ? ['', CLOUD_MP_API_BASE] : ['']);
      for (const base of bases) {
        try {
          const res = await fetch(`${base}${apiPath}`, options);
          if (res.ok) {
            const ct = res.headers.get('content-type') || '';
            if (ct.includes('application/json')) {
              return await res.json();
            }
          }
        } catch (e) {}
      }
      return null;
    }

    async function sendMultiplayerMove(movePayload) {
      if (!roomCode) return;
      // 1. Update static local/BroadcastChannel room store immediately
      const stRoom = getStaticRoom(roomCode);
      if (stRoom) {
        stRoom.moves = stRoom.moves || [];
        stRoom.moves.push({
          seq: stRoom.moves.length + 1,
          color: movePayload.color,
          from: movePayload.from,
          to: movePayload.to,
          promotion: movePayload.promotion || 'queen',
          ts: Date.now()
        });
        stRoom.turn = movePayload.color === 'w' ? 'b' : 'w';
        stRoom.updatedAt = Date.now();
        saveAndBroadcastStaticRoom(stRoom);
      }
      // 2. Also broadcast to cloud/local room API if reachable
      await mpApiRequest(`/api/rooms/${roomCode}/move`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(movePayload)
      });
    }

    function stopMultiplayerSync() {
      if (roomEventSource) {
        roomEventSource.close();
        roomEventSource = null;
      }
      if (roomPollTimer) {
        clearInterval(roomPollTimer);
        roomPollTimer = null;
      }
    }

    function applyRemoteRoomState(room) {
      if (!room) return;
      const statusEl = document.getElementById('hud-room-status');
      const bothReady = room.whiteJoined && room.blackJoined;
      if (statusEl) {
        statusEl.textContent = bothReady ? '2/2 Connected' : 'Waiting for Opponent';
      }
      const mpMsg = document.getElementById('mp-status-msg');
      if (mpMsg && roomCode) {
        mpMsg.textContent = bothReady
          ? `Both players connected to Room ${room.code}!`
          : `Room ${room.code} ready — waiting for second player to join...`;
      }

      if (room.resetCount > appliedResetCount) {
        appliedResetCount = room.resetCount;
        appliedMoveSeq = 0;
        resetChessBoard(false);
      }

      if (Array.isArray(room.moves) && room.moves.length > appliedMoveSeq) {
        const tryApplyNext = () => {
          if (isAnimatingMove) {
            setTimeout(tryApplyNext, 120);
            return;
          }
          if (appliedMoveSeq >= room.moves.length) return;
          const nextMove = room.moves[appliedMoveSeq];
          appliedMoveSeq = nextMove.seq || (appliedMoveSeq + 1);
          const pieceAtFrom = boardState[nextMove.from.r]?.[nextMove.from.c];
          if (pieceAtFrom) {
            executeChessMove(
              nextMove.from.r,
              nextMove.from.c,
              nextMove.to.r,
              nextMove.to.c,
              { fromRemote: true }
            );
          }
          if (appliedMoveSeq < room.moves.length) {
            setTimeout(tryApplyNext, 250);
          }
        };
        tryApplyNext();
      }
    }

    function startMultiplayerSync(code) {
      stopMultiplayerSync();
      roomCode = code;

      if (!isStaticHost) {
        try {
          roomEventSource = new EventSource(`/api/rooms/${code}/events`);
          roomEventSource.onmessage = (ev) => {
            try {
              const data = JSON.parse(ev.data);
              if (data.room) applyRemoteRoomState(data.room);
            } catch (e) {}
          };
        } catch (e) {}
      }

      roomPollTimer = setInterval(async () => {
        if (gameMode !== 'multi' || !roomCode) return;
        const data = await mpApiRequest(
          `/api/rooms/${roomCode}/state?playerToken=${encodeURIComponent(playerToken)}`
        );
        if (data && data.ok && data.room) {
          saveAndBroadcastStaticRoom(data.room);
          applyRemoteRoomState(data.room);
          return;
        }
        const stRoom = getStaticRoom(roomCode);
        if (stRoom) {
          applyRemoteRoomState(stRoom);
        }
      }, 1500);
    }

    async function createMultiplayerRoom(preferredColor) {
      const mpMsg = document.getElementById('mp-status-msg');
      mpMsg.textContent = 'Creating room...';
      ensurePlayerToken();

      let data = await mpApiRequest('/api/rooms/create', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ preferredColor, playerToken })
      });

      // Pure static fallback if neither local nor remote server is reachable
      if (!data || !data.ok) {
        const chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
        let genCode = '';
        for (let i = 0; i < 4; i++) {
          genCode += chars[Math.floor(Math.random() * chars.length)];
        }
        const side = preferredColor === 'b' ? 'b' : 'w';
        const staticRoom = {
          code: genCode,
          status: 'waiting',
          whiteJoined: side === 'w',
          blackJoined: side === 'b',
          turn: 'w',
          moves: [],
          resetCount: 0,
          updatedAt: Date.now()
        };
        saveAndBroadcastStaticRoom(staticRoom);
        data = {
          ok: true,
          code: genCode,
          color: side,
          playerToken,
          room: staticRoom
        };
      } else if (data.room) {
        saveAndBroadcastStaticRoom(data.room);
      }

      playerToken = data.playerToken;
      try {
        localStorage.setItem('wizard_chess_token', playerToken);
      } catch (e) {}
      scriptedGameActive = false;
      gameMode = 'multi';
      playerColor = data.color;
      roomCode = data.code;
      appliedMoveSeq = 0;
      appliedResetCount = data.room.resetCount || 0;

      document.getElementById('modal-room-code').textContent = roomCode;
      document.getElementById('room-created-panel').style.display = 'block';

      resetChessBoard(true);
      startMultiplayerSync(roomCode);
      applyRemoteRoomState(data.room);
      window.history.replaceState({}, '', `?room=${roomCode}`);
    }

    async function joinMultiplayerRoom(codeInput) {
      const code = String(codeInput || '').trim().toUpperCase();
      const mpMsg = document.getElementById('mp-status-msg');
      if (!code) {
        mpMsg.textContent = 'Please enter a 4-character Room Code.';
        return false;
      }
      mpMsg.textContent = `Joining room ${code}...`;
      ensurePlayerToken();

      let data = await mpApiRequest('/api/rooms/join', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ code, playerToken })
      });

      if (!data || !data.ok) {
        let stRoom = getStaticRoom(code);
        if (!stRoom) {
          stRoom = {
            code,
            status: 'playing',
            whiteJoined: true,
            blackJoined: true,
            turn: 'w',
            moves: [],
            resetCount: 0,
            updatedAt: Date.now()
          };
        } else {
          if (!stRoom.whiteJoined) stRoom.whiteJoined = true;
          else if (!stRoom.blackJoined) stRoom.blackJoined = true;
          stRoom.status = stRoom.whiteJoined && stRoom.blackJoined ? 'playing' : 'waiting';
          stRoom.updatedAt = Date.now();
        }
        const assignedColor = !stRoom.blackJoined ? 'w' : 'b';
        saveAndBroadcastStaticRoom(stRoom);
        data = {
          ok: true,
          code,
          color: assignedColor,
          playerToken,
          room: stRoom
        };
      } else if (data.room) {
        saveAndBroadcastStaticRoom(data.room);
      }

      playerToken = data.playerToken;
      try {
        localStorage.setItem('wizard_chess_token', playerToken);
      } catch (e) {}
      scriptedGameActive = false;
      gameMode = 'multi';
      playerColor = data.color;
      roomCode = data.code;
      appliedMoveSeq = 0;
      appliedResetCount = data.room.resetCount || 0;

      resetChessBoard(true);
      startMultiplayerSync(roomCode);
      applyRemoteRoomState(data.room);
      window.history.replaceState({}, '', `?room=${roomCode}`);
      closeLobbyModal();
      return true;
    }

    // =========================================================================
    // Camera Presets & HUD Controls
    // =========================================================================
    const camButtons = [
      'btn-cam-player',
      'btn-cam-top',
      'btn-cam-side',
      'btn-cam-wide'
    ];

    function setActiveCamButton(activeId) {
      for (const id of camButtons) {
        const el = document.getElementById(id);
        if (el) el.classList.toggle('active', id === activeId);
      }
    }

    let playerCamSide = 'w';     // toggles 'w' (White) <-> 'b' (Black) on repeat click of Player Cam
    let overheadCamSide = 'w';   // toggles 'w' (White) <-> 'b' (Black) on repeat click of Overhead
    let sideCamSide = 'east';    // toggles 'east' (+X) <-> 'west' (-X) on repeat click of Side
    let cathedralWideSide = 'north'; // toggles 'north' (Rose Window) <-> 'south' (Narthex Triptych) on repeat click of Cathedral

    function setCameraPose(posArr, targetArr) {
      activeCamTransition = null;
      if (Array.isArray(posArr) && posArr.length === 3) {
        camera.position.set(posArr[0], posArr[1], posArr[2]);
      }
      if (Array.isArray(targetArr) && targetArr.length === 3) {
        orbitControls.target.set(targetArr[0], targetArr[1], targetArr[2]);
      }
      enforceCathedralBoundsAndSolidColumns(null, camera.position, orbitControls.target);
      flushOrbitControlsDamping();
    }

    function setCameraPreset(preset) {
      if (preset === 'player') {
        const wasPlayerActive = document.getElementById('btn-cam-player')?.classList.contains('active');
        if (wasPlayerActive) {
          playerCamSide = playerCamSide === 'w' ? 'b' : 'w';
        } else {
          playerCamSide = playerColor === 'b' ? 'b' : 'w';
        }
        setActiveCamButton('btn-cam-player');
        setCameraForSide(playerCamSide, false);
      } else if (preset === 'top') {
        const wasTopActive = document.getElementById('btn-cam-top')?.classList.contains('active');
        if (wasTopActive) {
          overheadCamSide = overheadCamSide === 'w' ? 'b' : 'w';
        } else {
          overheadCamSide = playerColor === 'b' ? 'b' : 'w';
        }
        setActiveCamButton('btn-cam-top');
        const zSign = overheadCamSide === 'b' ? -1 : 1;
        smoothCameraTo(new THREE.Vector3(0, 6.85, zSign * 3.65), new THREE.Vector3(0, 0.78, 0), 0.75);
      } else if (preset === 'side') {
        const wasSideActive = document.getElementById('btn-cam-side')?.classList.contains('active');
        if (wasSideActive) {
          sideCamSide = sideCamSide === 'east' ? 'west' : 'east';
        } else {
          sideCamSide = 'east';
        }
        setActiveCamButton('btn-cam-side');
        const xSign = sideCamSide === 'west' ? -1 : 1;
        smoothCameraTo(new THREE.Vector3(xSign * 2.85, 1.85, 0), new THREE.Vector3(0, 0.84, 0), 0.75);
      } else if (preset === 'wide') {
        const wasWideActive = document.getElementById('btn-cam-wide')?.classList.contains('active');
        if (wasWideActive) {
          cathedralWideSide = cathedralWideSide === 'north' ? 'south' : 'north';
        } else {
          cathedralWideSide = playerColor === 'b' ? 'south' : 'north';
        }
        setActiveCamButton('btn-cam-wide');
        if (cathedralWideSide === 'south') {
          // Wide Doom Cathedral view looking South toward the monumental war gates, upper gallery & symmetrical TØG banners
          smoothCameraTo(new THREE.Vector3(0.85, 5.60, -15.20), new THREE.Vector3(0, 4.80, 9.00), 0.85);
        } else {
          // Wide Doom Cathedral view looking North toward the colossal chimney, Hero TØG Banner, piers & soaring vaults
          smoothCameraTo(new THREE.Vector3(-0.85, 5.40, 15.20), new THREE.Vector3(0, 4.90, -9.00), 0.85);
        }
      } else if (preset === 'white_backdrop') {
        smoothCameraTo(new THREE.Vector3(0, 4.80, -8.50), new THREE.Vector3(0, 4.80, 18.00), 0.85);
      } else if (preset === 'vaults') {
        smoothCameraTo(new THREE.Vector3(-3.20, 5.80, 12.00), new THREE.Vector3(1.60, 14.50, -12.00), 0.85);
      } else if (preset === 'side_windows') {
        smoothCameraTo(new THREE.Vector3(3.40, 4.80, 6.20), new THREE.Vector3(-12.50, 7.20, -4.50), 0.85);
      } else if (preset === 'back_windows') {
        smoothCameraTo(new THREE.Vector3(0, 6.20, -7.50), new THREE.Vector3(0, 8.40, -22.00), 0.85);
      } else if (preset === 'rear_windows') {
        smoothCameraTo(new THREE.Vector3(0, 6.20, 7.50), new THREE.Vector3(0, 8.40, 22.00), 0.85);
      }
    }

    document.getElementById('btn-cam-player')?.addEventListener('click', () => setCameraPreset('player'));
    document.getElementById('btn-cam-top')?.addEventListener('click', () => setCameraPreset('top'));
    document.getElementById('btn-cam-side')?.addEventListener('click', () => setCameraPreset('side'));
    document.getElementById('btn-cam-wide')?.addEventListener('click', () => setCameraPreset('wide'));
    document.getElementById('btn-hide-ui')?.addEventListener('click', () => toggleUI());

    document.getElementById('btn-script-modal')?.addEventListener('click', () => openLobbyModal('script'));
    document.getElementById('btn-script-prev')?.addEventListener('click', () => stepScriptBackward());
    document.getElementById('btn-script-next')?.addEventListener('click', () => stepScriptForward());

    document.getElementById('btn-ai-move')?.addEventListener('click', () => {
      triggerAIMoveNow();
    });

    document.getElementById('btn-side-toggle')?.addEventListener('click', () => {
      if (gameMode !== 'single') return;
      playerColor = playerColor === 'w' ? 'b' : 'w';
      resetChessBoard(true, scriptedGameActive);
    });

    document.getElementById('btn-reset')?.addEventListener('click', async () => {
      if (gameMode === 'multi' && roomCode) {
        const stRoom = getStaticRoom(roomCode);
        if (stRoom) {
          stRoom.moves = [];
          stRoom.turn = 'w';
          stRoom.resetCount = (stRoom.resetCount || 0) + 1;
          stRoom.updatedAt = Date.now();
          saveAndBroadcastStaticRoom(stRoom);
          applyRemoteRoomState(stRoom);
        }
        await mpApiRequest(`/api/rooms/${roomCode}/reset`, { method: 'POST' });
      } else {
        resetChessBoard(true, false);
      }
    });

    // =========================================================================
    // Lobby & Director Script Modal Interactions
    // =========================================================================
    const lobbyModal = document.getElementById('lobby-modal');
    let selectedSpColor = 'w';
    let selectedMpColor = 'w';

    function openLobbyModal(tab = null) {
      lobbyModal?.classList.add('open');
      if (tab === 'multi') switchLobbyTab('multi');
      else if (tab === 'script') switchLobbyTab('script');
      else if (tab === 'single') switchLobbyTab('single');
    }

    function closeLobbyModal() {
      lobbyModal?.classList.remove('open');
    }

    function switchLobbyTab(tab) {
      const isSingle = tab === 'single';
      const isMulti = tab === 'multi';
      const isScript = tab === 'script';
      document.getElementById('tab-single').classList.toggle('active', isSingle);
      document.getElementById('tab-multi').classList.toggle('active', isMulti);
      document.getElementById('tab-script').classList.toggle('active', isScript);
      document.getElementById('panel-single').style.display = isSingle ? 'block' : 'none';
      document.getElementById('panel-multi').style.display = isMulti ? 'block' : 'none';
      document.getElementById('panel-script').style.display = isScript ? 'block' : 'none';
    }

    document.getElementById('btn-lobby')?.addEventListener('click', () => openLobbyModal());
    document.getElementById('btn-close-lobby')?.addEventListener('click', closeLobbyModal);
    document.getElementById('tab-single')?.addEventListener('click', () => switchLobbyTab('single'));
    document.getElementById('tab-multi')?.addEventListener('click', () => switchLobbyTab('multi'));
    document.getElementById('tab-script')?.addEventListener('click', () => switchLobbyTab('script'));

    document.getElementById('btn-preset-scandi')?.addEventListener('click', () => {
      document.getElementById('input-notation').value = DEFAULT_DIRECTOR_NOTATION;
    });
    document.getElementById('btn-preset-italian')?.addEventListener('click', () => {
      document.getElementById('input-notation').value =
        '1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5 4. c3 Nf6 5. d4 exd4 6. cxd4 Bb4+';
    });
    document.getElementById('btn-preset-scholar')?.addEventListener('click', () => {
      document.getElementById('input-notation').value =
        '1. e4 e5 2. Bc4 Nc6 3. Qh5 Nf6 4. Qxf7#';
    });

    document.getElementById('btn-load-notation')?.addEventListener('click', () => {
      const val = document.getElementById('input-notation').value;
      const res = loadNotationScript(val, { orientCamera: false });
      if (res.ok) {
        closeLobbyModal();
      } else {
        document.getElementById('script-status-msg').textContent =
          'Could not parse notation. Please enter valid PGN/SAN (e.g. 1. e4 e5 2. Nf3 Nc6) or UCI.';
      }
    });

    document.getElementById('pick-sp-white')?.addEventListener('click', () => {
      selectedSpColor = 'w';
      document.getElementById('pick-sp-white').classList.add('selected');
      document.getElementById('pick-sp-black').classList.remove('selected');
    });
    document.getElementById('pick-sp-black')?.addEventListener('click', () => {
      selectedSpColor = 'b';
      document.getElementById('pick-sp-black').classList.add('selected');
      document.getElementById('pick-sp-white').classList.remove('selected');
    });

    document.getElementById('btn-start-single')?.addEventListener('click', () => {
      stopMultiplayerSync();
      scriptedGameActive = false;
      gameMode = 'single';
      roomCode = null;
      playerColor = selectedSpColor;
      window.history.replaceState({}, '', window.location.pathname);
      closeLobbyModal();
      resetChessBoard(true);
    });

    document.getElementById('pick-mp-white')?.addEventListener('click', () => {
      selectedMpColor = 'w';
      document.getElementById('pick-mp-white').classList.add('selected');
      document.getElementById('pick-mp-black').classList.remove('selected');
    });
    document.getElementById('pick-mp-black')?.addEventListener('click', () => {
      selectedMpColor = 'b';
      document.getElementById('pick-mp-black').classList.add('selected');
      document.getElementById('pick-mp-white').classList.remove('selected');
    });

    document.getElementById('btn-create-room')?.addEventListener('click', () => {
      createMultiplayerRoom(selectedMpColor);
    });

    document.getElementById('btn-enter-created-room')?.addEventListener('click', () => {
      closeLobbyModal();
    });

    document.getElementById('btn-copy-code')?.addEventListener('click', () => {
      if (!roomCode) return;
      navigator.clipboard?.writeText(roomCode);
      document.getElementById('mp-status-msg').textContent = `Copied room code ${roomCode}!`;
    });

    document.getElementById('btn-copy-link')?.addEventListener('click', () => {
      if (!roomCode) return;
      const inviteUrl = `${window.location.origin}${window.location.pathname}?room=${roomCode}`;
      navigator.clipboard?.writeText(inviteUrl);
      document.getElementById('mp-status-msg').textContent = 'Copied invite link to clipboard!';
    });

    document.getElementById('room-pill')?.addEventListener('click', () => {
      openLobbyModal('multi');
    });

    document.getElementById('btn-join-room')?.addEventListener('click', () => {
      const val = document.getElementById('input-room-code').value;
      joinMultiplayerRoom(val);
    });

    document.getElementById('input-room-code')?.addEventListener('keydown', (e) => {
      if (e.key === 'Enter') {
        joinMultiplayerRoom(e.target.value);
      }
    });

    document.getElementById('btn-checkmate-stepback')?.addEventListener('click', () => {
      stepScriptBackward();
    });
    document.getElementById('btn-checkmate-replay')?.addEventListener('click', () => {
      const defCol = checkmateState.defeatedColor || currentTurn;
      const winCol = checkmateState.winnerColor || (defCol === 'w' ? 'b' : 'w');
      triggerCheckmateSequence(defCol, winCol);
    });
    document.getElementById('btn-checkmate-newgame')?.addEventListener('click', () => {
      resetChessBoard(true, false);
    });
    document.getElementById('btn-checkmate-dismiss')?.addEventListener('click', () => {
      const overlay = document.getElementById('checkmate-overlay');
      if (overlay) overlay.classList.remove('visible');
      checkmateState.bannerVisible = false;
    });

    // =========================================================================
    // Programmatic API for Automated Verification & Camera Inspection
    // =========================================================================
    window.wizardChess = {
      setCameraPreset,
      setCameraPose,
      setCameraLook: setCameraPose,
      setCameraKeySpeedPercent,
      setCameraRotSpeedPercent,
      setWallStoneLook,
      nextWallStoneLook,
      prevWallStoneLook,
      setFloorStoneLook,
      nextFloorStoneLook,
      prevFloorStoneLook,
      WALL_STONE_LOOKS,
      FLOOR_STONE_LOOKS,
      setRealm: (realmId) => applySanctumRealm(realmId, false),
      setDifficulty,
      undoLastMove,
      showTacticalHint,
      toggleAudio: () => {
        const nextMuted = soundEngine.toggleMute();
        emitRemixState();
        return nextMuted;
      },
      toggleSlowMoCaptureCam,
      getRemixState: () => ({
        currentTurn,
        playerColor,
        aiDifficulty,
        realmId: currentRealmId,
        gameOver,
        inCheck: isKingInCheck(currentTurn, boardState),
        isAnimatingMove,
        moveCount: moveHistory.length,
        sanHistory: [...sanHistory],
        capturedWhitePieces: [...capturedWhitePieces],
        capturedBlackPieces: [...capturedBlackPieces],
        capturedByWhite,
        capturedByBlack,
        muted: soundEngine.isMuted(),
        slowMoCaptureCam,
        matchDurationMinutes,
        gameResult: gameResult ? { ...gameResult } : null
      }),
      setSceneMode: (mode) => {
        sceneMode =
          mode === 'playing' || mode === 'paused' || mode === 'story' ? mode : 'showcase';
        soundEngine.setMusicMode(sceneMode === 'showcase' ? 'menu' : sceneMode);
        if (sceneMode === 'paused') {
          heldCameraKeys.clear();
          if (aiTimer) {
            clearTimeout(aiTimer);
            aiTimer = null;
          }
        } else if (sceneMode === 'story') {
          heldCameraKeys.clear();
          orbitControls.enabled = false;
          clearSquareHighlights();
          clearHintHighlights();
          selectedSquare = null;
          validMoves = [];
          if (aiTimer) {
            clearTimeout(aiTimer);
            aiTimer = null;
          }
        } else if (sceneMode === 'playing') {
          orbitControls.enabled = true;
          maybeScheduleAIMove();
        } else {
          heldCameraKeys.clear();
          clearSquareHighlights();
          clearHintHighlights();
          selectedSquare = null;
          validMoves = [];
          if (aiTimer) {
            clearTimeout(aiTimer);
            aiTimer = null;
          }
        }
      },
      startStoryMode: (config, options = {}) => {
        const storyOpts = {
          destination: options?.destination === 'playing' ? 'playing' : 'menu',
          reducedCamera: Boolean(options?.reducedCamera),
          reducedEffects: Boolean(options?.reducedEffects),
          cinematicAudio: options?.cinematicAudio !== false,
          torchIntensity: typeof options?.torchIntensity === 'number' ? options.torchIntensity : 1.0,
          lightingPreset: options?.lightingPreset || 'cathedral_gold'
        };
        if (!engineAssetsReady) {
          pendingStoryRequest = { config: config || {}, options: storyOpts };
          sceneMode = 'story';
          orbitControls.enabled = false;
          return playerColor === 'b' ? 'b' : 'w';
        }
        pendingStoryRequest = null;
        if (config && Object.keys(config).length > 0) {
          window.wizardChess.applyMatchConfig(config, { startFreshMatch: false });
        }
        if (aiTimer) {
          clearTimeout(aiTimer);
          aiTimer = null;
        }
        if (ceasefireDelayTimer) {
          clearTimeout(ceasefireDelayTimer);
          ceasefireDelayTimer = null;
        }
        ceasefireTriggeredForMatch = false;
        activeMoveTweens.length = 0;
        isAnimatingMove = false;
        heldCameraKeys.clear();
        activeCamTransition = null;
        orbitControls.enabled = false;
        sceneMode = 'story';
        if (storyOpts.destination === 'playing') {
          clearAllPieces();
        } else {
          resetChessBoard(false, false);
        }
        clearSquareHighlights();
        clearHintHighlights();
        selectedSquare = null;
        validMoves = [];
        soundEngine.startAmbientAudio();
        ensureStoryDirector().start(storyOpts);
        return playerColor === 'b' ? 'b' : 'w';
      },
      pauseStoryMode: () => {
        if (storyDirector) storyDirector.pause();
      },
      resumeStoryMode: () => {
        if (storyDirector) storyDirector.resume();
      },
      restartStoryMode: () => {
        if (!engineAssetsReady) return;
        if (aiTimer) {
          clearTimeout(aiTimer);
          aiTimer = null;
        }
        if (ceasefireDelayTimer) {
          clearTimeout(ceasefireDelayTimer);
          ceasefireDelayTimer = null;
        }
        ceasefireTriggeredForMatch = false;
        activeMoveTweens.length = 0;
        isAnimatingMove = false;
        heldCameraKeys.clear();
        activeCamTransition = null;
        clearSquareHighlights();
        clearHintHighlights();
        selectedSquare = null;
        validMoves = [];
        const snap = storyDirector?.getStateSnapshot?.();
        if (snap?.phase !== 'ceasefire' && snap?.destination === 'playing') {
          clearAllPieces();
        }
        sceneMode = 'story';
        orbitControls.enabled = false;
        ensureStoryDirector().restart();
      },
      skipStoryMode: () => {
        const fallbackDest = pendingStoryRequest?.options?.destination === 'playing' ? 'playing' : 'menu';
        pendingStoryRequest = null;
        if (storyDirector && storyDirector.isActive()) {
          storyDirector.skip();
        } else {
          camera.fov = 40;
          camera.updateProjectionMatrix();
          setGreatHallArenaVisible(true);
          setLivePiecesPresentation(true, 1.0);
          if (fallbackDest === 'playing') {
            resetChessBoard(true, false);
          }
          sceneMode = fallbackDest === 'playing' ? 'playing' : 'showcase';
          orbitControls.enabled = true;
          updateTurnUI();
          window.dispatchEvent(
            new CustomEvent('wizard-chess-story-complete', {
              detail: { destination: fallbackDest }
            })
          );
        }
      },
      startCeasefireSequence,
      skipCeasefireSequence: () => {
        if (storyDirector && storyDirector.isActive()) {
          storyDirector.skip();
        }
      },
      getSurvivingPiecesSnapshot,
      resolveTimedCeasefire,
      seekStoryTime: (seconds) => {
        if (storyDirector && typeof storyDirector.seekToTime === 'function') {
          storyDirector.seekToTime(seconds);
        }
      },
      getStoryState: () => (storyDirector ? storyDirector.getStateSnapshot() : null),
      exitStoryToMenu: () => {
        pendingStoryRequest = null;
        if (storyDirector) {
          storyDirector.stopToShowcase();
        } else {
          setGreatHallArenaVisible(true);
          setLivePiecesPresentation(true, 1.0);
        }
        sceneMode = 'showcase';
        orbitControls.enabled = true;
      },
      setStoryTorchIntensity: (intensity) => {
        if (pendingStoryRequest?.options) {
          pendingStoryRequest.options.torchIntensity = intensity;
        }
        if (storyDirector && typeof storyDirector.setTorchIntensity === 'function') {
          storyDirector.setTorchIntensity(intensity);
        }
      },
      setStoryLightingPreset: (preset) => {
        if (pendingStoryRequest?.options) {
          pendingStoryRequest.options.lightingPreset = preset;
        }
        if (storyDirector && typeof storyDirector.setLightingPreset === 'function') {
          storyDirector.setLightingPreset(preset);
        }
      },
      previewAppearance: (partial) => {
        if (!partial) return;
        if (partial.lightingAtmosphere) {
          currentLightingAtmosphere = partial.lightingAtmosphere;
        }
        if (partial.boardMaterial) currentAppearance.boardMaterial = partial.boardMaterial;
        if (partial.pieceMaterial) currentAppearance.pieceMaterial = partial.pieceMaterial;
        if (partial.trimFinish) currentAppearance.trimFinish = partial.trimFinish;
        if (typeof partial.showObsidianAltar === 'boolean') {
          currentAppearance.showObsidianAltar = partial.showObsidianAltar;
        }
        if (typeof partial.showOuterGoldenRunes === 'boolean') {
          currentAppearance.showOuterGoldenRunes = partial.showOuterGoldenRunes;
        }
        if (typeof partial.showLatinCoordinates === 'boolean') {
          currentAppearance.showLatinCoordinates = partial.showLatinCoordinates;
        }
        if (partial.realmId) {
          applySanctumRealm(partial.realmId, true);
        } else {
          applyAppearanceAndAtmosphere();
        }
      },
      applyMatchConfig: (config, options = {}) => {
        if (!config) return playerColor;
        const resolvedSide =
          options.resolvedSide ||
          (config.gameMode === 'local'
            ? 'w'
            : config.playerSide === 'random'
              ? Math.random() < 0.5
                ? 'w'
                : 'b'
              : config.playerSide);

        gameMode = 'single';
        playerColor = resolvedSide === 'b' ? 'b' : 'w';
        aiDifficulty = config.gameMode === 'local' ? 'local2p' : config.aiDifficulty || 'tactician';
        matchDurationMinutes =
          typeof config.matchDurationMinutes === 'number' ? config.matchDurationMinutes : 10;
        try {
          localStorage.setItem('wizard_chess_difficulty', aiDifficulty);
        } catch {}

        allowLegalHighlights = config.showLegalHighlights !== false;
        captureSpatterEnabled = config.captureSpatterEnabled !== false;
        movementTrailsEnabled = config.movementTrailsEnabled !== false;
        particleIntensityScale =
          config.particleIntensity === 'subtle'
            ? 0.55
            : config.particleIntensity === 'dramatic'
              ? 1.45
              : 1.0;
        fluidSystem.setIntensityScale(particleIntensityScale);
        pieceTrailSystem.setIntensityScale(particleIntensityScale);
        soundEngine.setCombatAudioEnabled(config.combatAudioEnabled !== false);
        toggleSlowMoCaptureCam(Boolean(config.slowMoCaptureCam));

        currentLightingAtmosphere = config.lightingAtmosphere || 'torchlit';
        currentAppearance.boardMaterial = config.boardMaterial || 'obsidian_alabaster';
        currentAppearance.pieceMaterial = config.pieceMaterial || 'marble_obsidian';
        currentAppearance.trimFinish = config.trimFinish || 'gold';
        currentAppearance.showObsidianAltar = config.showObsidianAltar !== false;
        currentAppearance.showOuterGoldenRunes = config.showOuterGoldenRunes !== false;
        currentAppearance.showLatinCoordinates = config.showLatinCoordinates !== false;

        applySanctumRealm(config.realmId || 'obsidian', true);

        if (options.startFreshMatch) {
          sceneMode = 'playing';
          resetChessBoard(autoOrientCamera, false);
        } else {
          updateTurnUI();
        }
        return playerColor;
      },
      applyGlobalSettings: (settings) => {
        if (!settings) return;
        soundEngine.setVolumes(
          settings.masterVolume,
          settings.sfxVolume,
          settings.ambienceVolume,
          typeof settings.musicVolume === 'number' ? settings.musicVolume : 85,
          typeof settings.storyMusicVolume === 'number' ? settings.storyMusicVolume : 85
        );
        soundEngine.setCinematicAudioEnabled(settings.cinematicAudioEnabled !== false);
        soundEngine.setMuted(Boolean(settings.muted));

        const prCap =
          settings.qualityPreset === 'performance' ? 1 : settings.qualityPreset === 'ultra' ? 2 : 1.5;
        renderer.setPixelRatio(isSoftwareGl ? 1 : Math.min(window.devicePixelRatio || 1, prCap));

        const shadowOff = settings.shadowQuality === 'off' || settings.shadowsEnabled === false;
        renderer.shadowMap.enabled = !isSoftwareGl && !shadowOff;
        const desiredShadowSize = settings.shadowQuality === 'standard' ? 1024 : 2048;
        if (keyLight.shadow.mapSize.width !== desiredShadowSize) {
          keyLight.shadow.mapSize.width = desiredShadowSize;
          keyLight.shadow.mapSize.height = desiredShadowSize;
          if (keyLight.shadow.map) {
            keyLight.shadow.map.dispose();
            keyLight.shadow.map = null;
          }
        }
        renderer.shadowMap.needsUpdate = true;

        reducedVisualEffectsMode = Boolean(settings.reducedVisualEffects);
        const pqScale =
          settings.particleQuality === 'subtle'
            ? 0.55
            : settings.particleQuality === 'dramatic'
              ? 1.45
              : 1.0;
        const effectiveParticleScale = reducedVisualEffectsMode ? pqScale * 0.45 : pqScale;
        particleIntensityScale = effectiveParticleScale;
        fluidSystem.setIntensityScale(effectiveParticleScale);
        pieceTrailSystem.setIntensityScale(effectiveParticleScale);
        if (sceneMode !== 'story') {
          arcaneEmbers.visible = !reducedVisualEffectsMode;
        }

        reflectionsEnabledState = settings.reflectionsEnabled !== false;
        if ('environmentIntensity' in scene) {
          scene.environmentIntensity = isStoryEnvBound
            ? (reflectionsEnabledState ? 1.42 : 0.42)
            : (reflectionsEnabledState ? 1.0 : 0.22);
        }
        lightingQualityMode = settings.lightingQuality || 'cinematic';

        globalExposureOverride = typeof settings.exposure === 'number' ? settings.exposure : null;
        if (sceneMode !== 'story') {
          renderer.toneMappingExposure =
            globalExposureOverride !== null
              ? globalExposureOverride
              : (SANCTUM_REALMS[currentRealmId] || SANCTUM_REALMS.obsidian).exposure;
        }

        allowLegalHighlights = settings.showLegalIndicators !== false;
        if (!allowLegalHighlights) {
          clearSquareHighlights();
        }
        highlightLastMoveEnabled = settings.highlightLastMove !== false;
        highlightCheckEnabled = settings.highlightCheck !== false;
        highContrastHighlights = Boolean(settings.highContrastHighlights);
        autoOrientCamera = settings.autoOrientCamera !== false;
        reducedMotionMode = Boolean(settings.reducedMotion);
        reduceCameraShakeMode = Boolean(settings.reduceCameraShake);

        if (typeof settings.showBoardCoordinates === 'boolean') {
          currentAppearance.showLatinCoordinates = settings.showBoardCoordinates;
        }

        if (typeof settings.cameraMoveSpeed === 'number') {
          setCameraKeySpeedPercent(settings.cameraMoveSpeed);
        }
        if (typeof settings.cameraRotateSpeed === 'number') {
          setCameraRotSpeedPercent(settings.cameraRotateSpeed);
        }
        if (typeof settings.cameraZoomSpeed === 'number') {
          orbitControls.zoomSpeed = Math.max(0.4, Math.min(2.2, settings.cameraZoomSpeed / 100));
        }
        orbitControls.rotateSpeed = settings.invertOrbitControls ? -0.85 : 0.85;

        latestStoryPrefs = {
          reducedCamera: Boolean(settings.reducedCinematicCamera || settings.reduceCameraShake),
          reducedEffects: reducedVisualEffectsMode,
          cinematicAudio: settings.cinematicAudioEnabled !== false
        };

        if (storyDirector && typeof storyDirector.applyLivePreferences === 'function') {
          storyDirector.applyLivePreferences({
            reducedCamera: latestStoryPrefs.reducedCamera,
            reducedEffects: latestStoryPrefs.reducedEffects,
            cinematicAudio: latestStoryPrefs.cinematicAudio,
            torchIntensity:
              typeof settings.storyTorchIntensity === 'number' ? settings.storyTorchIntensity : 1.0,
            lightingPreset: settings.storyLightingPreset || 'cathedral_gold'
          });
        }

        if (sceneMode !== 'story') {
          applyAppearanceAndAtmosphere();
        }
        updatePersistentHighlights();
        emitRemixState();
      },
      exportSavedMatch: (config, elapsedSeconds = 0) => {
        const snap = captureBoardSnapshot();
        return {
          savedAt: Date.now(),
          config,
          resolvedPlayerColor: playerColor === 'b' ? 'b' : 'w',
          currentTurn: snap.currentTurn,
          moveCount: moveHistory.length,
          elapsedSeconds,
          sanHistory: snap.sanHistory,
          capturedWhitePieces: snap.capturedWhitePieces,
          capturedBlackPieces: snap.capturedBlackPieces,
          capturedByWhite: snap.capturedByWhite,
          capturedByBlack: snap.capturedByBlack,
          lastMoveSquares: snap.lastMoveSquares,
          cells: snap.cells
        };
      },
      restoreSavedMatch: (record) => {
        if (!record || !Array.isArray(record.cells)) return false;
        window.wizardChess.applyMatchConfig(record.config, {
          startFreshMatch: false,
          resolvedSide: record.resolvedPlayerColor
        });
        sceneMode = 'playing';
        moveHistory = [];
        restoreBoardSnapshot({
          currentTurn: record.currentTurn || 'w',
          gameOver: false,
          capturedByWhite: record.capturedByWhite || 0,
          capturedByBlack: record.capturedByBlack || 0,
          capturedWhitePieces: record.capturedWhitePieces || [],
          capturedBlackPieces: record.capturedBlackPieces || [],
          sanHistory: record.sanHistory || [],
          lastMoveSquares: record.lastMoveSquares || null,
          cells: record.cells
        });
        if (autoOrientCamera) {
          setCameraForSide(playerColor === 'b' ? 'b' : 'w', false);
        }
        maybeScheduleAIMove();
        return true;
      },
      focusPieceShowcase: (pieceType) => {
        let targetPiece = null;
        for (let r = 7; r >= 0; r--) {
          for (let c = 0; c < 8; c++) {
            const p = boardState[r][c];
            if (p && p.type === pieceType && p.color === 'w') {
              targetPiece = p;
              break;
            }
          }
          if (targetPiece) break;
        }
        if (!targetPiece) {
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
              const p = boardState[r][c];
              if (p && p.type === pieceType) {
                targetPiece = p;
                break;
              }
            }
            if (targetPiece) break;
          }
        }
        if (targetPiece) {
          const wp = boardToWorld(targetPiece.r, targetPiece.c);
          const camPos = new THREE.Vector3(wp.x + 0.62, BOARD_SURFACE_Y + 0.56, wp.z + 0.96);
          const lookAt = new THREE.Vector3(wp.x, BOARD_SURFACE_Y + 0.24, wp.z);
          smoothCameraTo(camPos, lookAt, reducedMotionMode ? 0.15 : 0.72);
        }
      },
      setPlayerSide: (side) => {
        playerColor = side === 'b' ? 'b' : 'w';
        playerCamSide = playerColor;
        if (autoOrientCamera) {
          setCameraForSide(playerColor, false);
        }
        updateTurnUI();
        maybeScheduleAIMove();
      },
      startAmbientAudio: () => {
        soundEngine.startAmbientAudio();
      },
      holdCameraKey: (code, down = true) => {
        if (down) heldCameraKeys.add(code);
        else heldCameraKeys.delete(code);
      },
      executeChessMove,
      triggerAIMoveNow,
      resetChessBoard,
      openLobbyModal,
      closeLobbyModal,
      toggleUI,
      loadNotation: (pgn, opts) => loadNotationScript(pgn, opts),
      stepScriptForward,
      stepScriptBackward,
      triggerCheckmateSequence,
      testColumnCollisionSlide: (startArr, endArr, steps = 20) => {
        activeCamTransition = null;
        camera.position.set(startArr[0], startArr[1], startArr[2]);
        const path = [];
        for (let i = 1; i <= steps; i++) {
          const u = i / steps;
          const prev = camera.position.clone();
          camera.position.set(
            startArr[0] + (endArr[0] - startArr[0]) * u,
            startArr[1] + (endArr[1] - startArr[1]) * u,
            startArr[2] + (endArr[2] - startArr[2]) * u
          );
          enforceCathedralBoundsAndSolidColumns(prev, camera.position, orbitControls.target);
          path.push(camera.position.toArray().map((v) => Number(v.toFixed(3))));
        }
        renderer.render(scene, camera);
        return path;
      },
      setSinglePlayerSide: (color) => {
        stopMultiplayerSync();
        scriptedGameActive = false;
        gameMode = 'single';
        playerColor = color === 'b' ? 'b' : 'w';
        resetChessBoard(true);
      },
      setupCustomScenario: (pieces, turn = 'w') => {
        stopMultiplayerSync();
        if (aiTimer) {
          clearTimeout(aiTimer);
          aiTimer = null;
        }
        activeMoveTweens.length = 0;
        isAnimatingMove = false;
        gameOver = false;
        scriptedGameActive = false;
        scriptDeviated = false;
        preMoveHighlightTask = null;
        clearCheckmateSequence();
        clearSquareHighlights();
        clearAllPieces();
        for (const p of pieces) {
          const inst = instantiatePiece(p.type, p.color, p.r, p.c);
          inst.hasMoved = Boolean(p.hasMoved);
          boardState[p.r][p.c] = inst;
        }
        currentTurn = turn;
        updateTurnUI();
        renderer.render(scene, camera);
      },
      triggerDemoCapture: () => {
        // Set up an immediate pawn capture (e4 x d5) and execute it
        resetChessBoard(true);
        // Move White e2->e4 and Black d7->d5 immediately on boardState, then animate White e4xd5
        const wp = boardState[6][4];
        boardState[6][4] = null;
        boardState[4][4] = wp;
        wp.r = 4; wp.c = 4;
        wp.mesh.position.copy(boardToWorld(4, 4));

        const bp = boardState[1][3];
        boardState[1][3] = null;
        boardState[3][3] = bp;
        bp.r = 3; bp.c = 3;
        bp.mesh.position.copy(boardToWorld(3, 3));

        currentTurn = 'w';
        return executeChessMove(4, 4, 3, 3);
      },
      getState: () => ({
        gameMode,
        scriptedGameActive,
        scriptDeviated,
        scriptMovesCount: scriptMoves.length,
        scriptCursor,
        moveHistoryCount: moveHistory.length,
        preMoveHighlightActive: Boolean(preMoveHighlightTask),
        selectedSquare,
        validMovesCount: validMoves.length,
        highlightMeshCount: squareHighlightsGroup.children.length,
        uiHidden: document.body.classList.contains('cinematic-ui-hidden'),
        playerColor,
        currentTurn,
        roomCode,
        isAnimatingMove,
        gameOver,
        checkmateState: { ...checkmateState },
        capturedByWhite,
        capturedByBlack,
        cameraPos: camera.position.toArray(),
        cameraTarget: orbitControls.target.toArray(),
        playerCamSide,
        overheadCamSide,
        sideCamSide,
        cathedralWideSide,
        cameraKeySpeedPct,
        cameraRotSpeedPct,
        wallStoneLookIndex: currentWallStoneLookIdx,
        wallStoneLookName: WALL_STONE_LOOKS[currentWallStoneLookIdx]?.name || '',
        floorStoneLookIndex: currentFloorStoneLookIdx,
        floorStoneLookName: FLOOR_STONE_LOOKS[currentFloorStoneLookIdx]?.name || '',
        floorMaterialRoughness: cathedralFloorMats[0]?.roughness ?? null,
        floorMaterialMetalness: cathedralFloorMats[0]?.metalness ?? null,
        keyMoveVelocity: keyMoveVelocity.toArray().map((v) => Number(v.toFixed(4))),
        keyRotVelocity: {
          yaw: Number(keyRotVelocity.yaw.toFixed(4)),
          pitch: Number(keyRotVelocity.pitch.toFixed(4))
        },
        cathedralBounds: CATHEDRAL_BOUNDS,
        solidColumnsCount: CATHEDRAL_SOLID_PILLARS.filter((p) => p.isColumn).length,
        brazierPillars: CATHEDRAL_SOLID_PILLARS.filter((p) => !p.isColumn),
        telemetry: cameraTelemetry
      }),
      captureScreenshot: async (filename) => {
        renderer.render(scene, camera);
        const outCanvas = document.createElement('canvas');
        outCanvas.width = renderer.domElement.width;
        outCanvas.height = renderer.domElement.height;
        const ctx = outCanvas.getContext('2d');
        ctx.drawImage(renderer.domElement, 0, 0);

        const scale = outCanvas.width / window.innerWidth;

        // Draw Gothic Cathedral Checkmate Banner if active
        if (checkmateState.bannerVisible) {
          ctx.save();
          ctx.scale(scale, scale);
          const bw = 560;
          const bh = 168;
          const bx = (window.innerWidth - bw) / 2;
          const by = 84;

          ctx.fillStyle = 'rgba(10, 12, 20, 0.94)';
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.88)';
          ctx.lineWidth = 2;
          ctx.beginPath();
          ctx.roundRect(bx, by, bw, bh, 6);
          ctx.fill();
          ctx.stroke();

          ctx.strokeStyle = 'rgba(212, 175, 55, 0.38)';
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.roundRect(bx + 6, by + 6, bw - 12, bh - 12, 4);
          ctx.stroke();

          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(212, 175, 55, 0.88)';
          ctx.font = '600 12px Georgia, serif';
          ctx.fillText('✦   SANCTUM JUDGMENT   ✦', window.innerWidth / 2, by + 28);

          ctx.fillStyle = '#f5d76e';
          ctx.font = '26px serif';
          const crownChar = checkmateState.winnerColor === 'b' ? '♚' : '♔';
          ctx.fillText(crownChar, window.innerWidth / 2, by + 56);

          ctx.fillStyle = '#f7e299';
          ctx.font = 'bold 40px Georgia, serif';
          ctx.fillText('C H E C K M A T E', window.innerWidth / 2, by + 102);

          ctx.strokeStyle = 'rgba(212, 175, 55, 0.65)';
          ctx.beginPath();
          ctx.moveTo(bx + 90, by + 116);
          ctx.lineTo(bx + bw - 90, by + 116);
          ctx.stroke();

          const subTxt =
            document.getElementById('checkmate-subtitle')?.textContent ||
            'WHITE TRIUMPHS • THE BLACK KING HAS FALLEN';
          ctx.fillStyle = '#f0ece1';
          ctx.font = 'bold 14px Georgia, serif';
          ctx.fillText(subTxt.toUpperCase(), window.innerWidth / 2, by + 142);
          ctx.restore();
        }

        // Only draw HUD summary bar if UI is NOT hidden by cinematic mode
        if (!document.body.classList.contains('cinematic-ui-hidden')) {
          ctx.save();
          ctx.scale(scale, scale);
          ctx.fillStyle = 'rgba(12, 15, 22, 0.82)';
          ctx.strokeStyle = 'rgba(212, 175, 55, 0.45)';
          ctx.lineWidth = 1.5;
          ctx.beginPath();
          ctx.roundRect(16, 16, 520, 42, 10);
          ctx.fill();
          ctx.stroke();

          ctx.fillStyle = '#d4af37';
          ctx.font = 'bold 13px Inter, sans-serif';
          ctx.fillText('TRINITY TØG', 30, 42);

          const turnStr = document.getElementById('turn-text')?.textContent || '';
          const modeStr = document.getElementById('mode-badge')?.textContent || '';
          ctx.fillStyle = '#f0ece1';
          ctx.font = '600 13px Inter, sans-serif';
          ctx.fillText(`${turnStr}   |   ${modeStr}`, 155, 42);

          if (lobbyModal?.classList.contains('open')) {
            ctx.fillStyle = 'rgba(6, 8, 14, 0.72)';
            ctx.fillRect(0, 0, window.innerWidth, window.innerHeight);
            const cw = 440;
            const ch = 290;
            const cx = (window.innerWidth - cw) / 2;
            const cy = (window.innerHeight - ch) / 2;
            ctx.fillStyle = 'rgba(14, 17, 26, 0.96)';
            ctx.strokeStyle = '#d4af37';
            ctx.lineWidth = 2;
            ctx.beginPath();
            ctx.roundRect(cx, cy, cw, ch, 16);
            ctx.fill();
            ctx.stroke();

            ctx.fillStyle = '#d4af37';
            ctx.font = 'bold 18px Inter, sans-serif';
            ctx.fillText('MULTIPLAYER LOBBY • ROOM CODE', cx + 28, cy + 42);

            ctx.fillStyle = '#9aa0a6';
            ctx.font = '13px Inter, sans-serif';
            ctx.fillText('Share this 4-character Room Code with Player 2:', cx + 28, cy + 82);

            ctx.fillStyle = '#f5d76e';
            ctx.font = 'bold 38px monospace';
            ctx.fillText(roomCode || '----', cx + 150, cy + 138);

            ctx.fillStyle = '#4ea8de';
            ctx.font = '600 14px Inter, sans-serif';
            ctx.fillText('Create Room  •  Join Room by Code  •  Live Move Sync', cx + 42, cy + 195);

            ctx.fillStyle = '#f0ece1';
            ctx.font = '13px Inter, sans-serif';
            ctx.fillText(`Host Assigned: ${playerColor === 'w' ? 'White' : 'Black'}  |  Status: Waiting for Opponent`, cx + 48, cy + 240);
          }
          ctx.restore();
        }

        const dataUrl = outCanvas.toDataURL('image/png');
        const res = await fetch('/api/upload-screenshot', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ image: dataUrl, filename })
        });
        return res.json();
      }
    };

    window.wizardChess.stepBy = (seconds, steps = 24) => {
      const subDt = seconds / steps;
      for (let i = 0; i < steps; i++) {
        stepScene(subDt, false);
      }
      renderer.render(scene, camera);
    };

    // =========================================================================
    // Phase 02 Cinematic Story Director Bridge (shared WebGL scene & renderer)
    // =========================================================================
    let storyDirector = null;
    function setGreatHallArenaVisible(visible) {
      greatHall.root.visible = visible;
      boardGroup.visible = visible;
      arcaneEmbers.visible = visible;
      persistentHighlightsGroup.visible = visible;
      hintHighlightsGroup.visible = visible;
      squareHighlightsGroup.visible = visible;
      hemiLight.visible = visible;
      keyLight.visible = visible;
      rimLight.visible = visible;
      southFillLight.visible = visible;
      if (restoredAltarRoot) {
        restoredAltarRoot.visible = visible;
      }
    }

    function setLivePiecesPresentation(visible, scaleFactor = 1.0) {
      const targetScale = BOARD_SQ_SIZE * scaleFactor;
      for (let r = 0; r < 8; r++) {
        for (let c = 0; c < 8; c++) {
          const p = boardState[r][c];
          if (p && p.mesh) {
            p.mesh.visible = visible;
            p.mesh.scale.set(targetScale, targetScale, targetScale);
          }
        }
      }
    }

    function setStoryEnvironment(active, envIntensityOverride) {
      isStoryEnvBound = Boolean(active);
      if (active) {
        if (!storyEnvMap) {
          storyEnvMap = createRoyalStoryPMREMEnvironment(renderer);
        }
        scene.environment = storyEnvMap;
        const targetIntensity = typeof envIntensityOverride === 'number' ? envIntensityOverride : 1.42;
        if ('environmentIntensity' in scene) {
          scene.environmentIntensity = reflectionsEnabledState
            ? targetIntensity
            : Math.max(0.28, targetIntensity * 0.3);
        }
        if (renderer.shadowMap.enabled) {
          renderer.shadowMap.autoUpdate = false;
          renderer.shadowMap.needsUpdate = true;
        }
      } else {
        scene.environment = cathedralEnvMap;
        if ('environmentIntensity' in scene) {
          scene.environmentIntensity = reflectionsEnabledState ? 0.92 : 0.22;
        }
        if (renderer.shadowMap.enabled) {
          renderer.shadowMap.autoUpdate = false;
          renderer.shadowMap.needsUpdate = true;
        }
      }
    }

    function ensureStoryDirector() {
      if (!storyDirector) {
        storyDirector = new StoryDirector({
          scene,
          camera,
          renderer,
          maxAniso: renderer.capabilities.getMaxAnisotropy() || 8,
          boardSquareSize: BOARD_SQ_SIZE,
          getStoryPieceTemplates: () => ({
            king: pieceTemplates.king_w,
            queen: pieceTemplates.queen_w,
            knight: pieceTemplates.knight_w,
            bishop: pieceTemplates.bishop_w,
            rook: pieceTemplates.rook_w,
            pawn: pieceTemplates.pawn_w,
          }),
          setStoryEnvironment,
          soundEngine,
          setGreatHallVisible: setGreatHallArenaVisible,
          setLivePiecesPresentation,
          setBrandRevealLighting: (active, sweepT = 0) => {
            if (!greatHall) return;
            if (!active) {
              greatHall.togSweepLight.intensity = 0;
              greatHall.togHeroBanner.setHighlightBoost(0);
              return;
            }
            const tClamped = Math.max(0, Math.min(1, sweepT));
            const envelope = Math.sin(tClamped * Math.PI);
            greatHall.togSweepLight.position.x = THREE.MathUtils.lerp(-5.2, 5.2, tClamped);
            greatHall.togSweepLight.position.y = THREE.MathUtils.lerp(12.2, 10.6, tClamped);
            greatHall.togSweepLight.intensity = envelope * 58.0;
            // Peak subtle gold orbital highlight during the latter half of the sweep
            const orbitalGlint = Math.max(0, Math.sin(Math.max(0, (tClamped - 0.35) / 0.65) * Math.PI));
            greatHall.togHeroBanner.setHighlightBoost(orbitalGlint * 0.85);
          },
          getGameplayCameraPose: () => {
            const zSign = playerColor === 'b' ? -1 : 1;
            return {
              pos: new THREE.Vector3(0, 2.22, zSign * 2.72),
              lookAt: new THREE.Vector3(0, 0.85, zSign * -0.15),
            };
          },
          boardToWorld,
          restoreRealmEnvironment: () => {
            applySanctumRealm(currentRealmId, true);
            applyAppearanceAndAtmosphere();
          },
          onStoryFinish: (destination = 'menu') => {
            if (destination === 'playing') {
              resetChessBoard(false, false);
              sceneMode = 'playing';
              playerCamSide = playerColor === 'b' ? 'b' : 'w';
              setActiveCamButton('btn-cam-player');
              const zSign = playerColor === 'b' ? -1 : 1;
              orbitControls.target.set(0, 0.85, zSign * -0.15);
              orbitControls.enabled = true;
              flushOrbitControlsDamping();
              updateTurnUI();
              maybeScheduleAIMove();
            } else {
              sceneMode = 'showcase';
              camera.position.set(0, 2.72, 3.65);
              orbitControls.target.set(0, 0.88, -0.08);
              camera.lookAt(0, 0.88, -0.08);
              orbitControls.enabled = true;
              flushOrbitControlsDamping();
              updateTurnUI();
            }
            window.dispatchEvent(
              new CustomEvent('wizard-chess-story-complete', {
                detail: { destination }
              })
            );
          },
          onCeasefireFinish: (summary) => {
            sceneMode = 'playing';
            playerCamSide = playerColor === 'b' ? 'b' : 'w';
            setActiveCamButton('btn-cam-player');
            const zSign = playerColor === 'b' ? -1 : 1;
            orbitControls.target.set(0, 0.85, zSign * -0.15);
            orbitControls.enabled = true;
            flushOrbitControlsDamping();
            if (gameResult) {
              gameResult = { ...gameResult, ceasefireSummary: summary };
            }
            emitRemixState();
            window.dispatchEvent(
              new CustomEvent('wizard-chess-ceasefire-complete', {
                detail: { summary }
              })
            );
          },
        });
      }
      return storyDirector;
    }

    // =========================================================================
    // Main Animation Loop
    // =========================================================================
    let elapsedTotal = 0;
    function stepScene(dt, doRender = true) {
      if (sceneMode === 'story' && storyDirector && storyDirector.isActive()) {
        elapsedTotal += dt;
        storyDirector.update(dt);
        if (greatHall.root.visible) {
          greatHall.update(elapsedTotal);
          for (const mixer of activeMixers) {
            mixer.update(dt);
          }
        }
        if (renderer.shadowMap.enabled) {
          renderer.shadowMap.needsUpdate = true;
        }
        if (doRender) {
          renderer.render(scene, camera);
        }
        return;
      }

      // Smoothly ramp slow-motion time dilation during cinematic capture sequences
      if (!isAnimatingMove) {
        targetCaptureTimeScale = 1.0;
      }
      const tsRate = targetCaptureTimeScale < captureTimeScale ? 12.0 : 5.5;
      const tsAlpha = 1 - Math.exp(-Math.max(0.001, dt) * tsRate);
      captureTimeScale += (targetCaptureTimeScale - captureTimeScale) * tsAlpha;
      if (Math.abs(captureTimeScale - targetCaptureTimeScale) < 0.003) {
        captureTimeScale = targetCaptureTimeScale;
      }
      const simDt = dt * captureTimeScale;

      elapsedTotal += simDt;
      const prevCamPos = camera.position.clone();

      for (const mixer of activeMixers) {
        mixer.update(simDt);
      }

      // Feature 3c: Advance pre-move piece selection & valid-squares highlight beat before executing scripted move
      if (preMoveHighlightTask && !isAnimatingMove) {
        preMoveHighlightTask.elapsedSim += dt;
        const wallElapsed = (performance.now() - preMoveHighlightTask.startWallMs) / 1000;
        if (
          preMoveHighlightTask.elapsedSim >= preMoveHighlightTask.duration ||
          wallElapsed >= preMoveHighlightTask.duration
        ) {
          const mv = preMoveHighlightTask.move;
          const fromScriptFlag = Boolean(preMoveHighlightTask.fromScript);
          preMoveHighlightTask = null;
          executeChessMove(mv.fromR, mv.fromC, mv.toR, mv.toC, { fromScript: fromScriptFlag });
        }
      }

      for (let i = activeMoveTweens.length - 1; i >= 0; i--) {
        const done = activeMoveTweens[i](simDt, dt);
        if (done) activeMoveTweens.splice(i, 1);
      }

      // Feature 4: Video-game style WASD + R/F camera translation AND Arrow-key camera rotation
      // with separate UI-configurable Move Speed & Rot Speed (both default 10%) and smooth ease-in / ease-out velocity damping
      if (!isAnimatingMove) {
        const moveSpeedScale = cameraKeySpeedPct / 100;
        const rotSpeedScale = cameraRotSpeedPct / 100;
        const maxMoveSpeed = 3.2 * moveSpeedScale; // 0.32 m/s at default 10%
        const maxVertSpeed = 2.6 * moveSpeedScale; // 0.26 m/s at default 10%
        const maxRotSpeed = 1.2 * rotSpeedScale;   // 0.12 rad/s at default 10%

        const forward = new THREE.Vector3().subVectors(orbitControls.target, camera.position);
        forward.y = 0;
        if (forward.lengthSq() < 1e-6) {
          camera.getWorldDirection(forward);
          forward.y = 0;
        }
        forward.normalize();
        const right = new THREE.Vector3(-forward.z, 0, forward.x).normalize();

        const horizDir = new THREE.Vector3(0, 0, 0);
        if (heldCameraKeys.has('KeyW')) horizDir.add(forward);
        if (heldCameraKeys.has('KeyS')) horizDir.sub(forward);
        if (heldCameraKeys.has('KeyD')) horizDir.add(right);
        if (heldCameraKeys.has('KeyA')) horizDir.sub(right);
        if (horizDir.lengthSq() > 1e-6) horizDir.normalize();

        const desiredMoveVel = horizDir.multiplyScalar(maxMoveSpeed);
        if (heldCameraKeys.has('KeyR')) desiredMoveVel.y += maxVertSpeed;
        if (heldCameraKeys.has('KeyF')) desiredMoveVel.y -= maxVertSpeed;

        let desiredYawVel = 0;
        let desiredPitchVel = 0;
        if (heldCameraKeys.has('ArrowLeft')) desiredYawVel += maxRotSpeed;
        if (heldCameraKeys.has('ArrowRight')) desiredYawVel -= maxRotSpeed;
        if (heldCameraKeys.has('ArrowUp')) desiredPitchVel += maxRotSpeed;
        if (heldCameraKeys.has('ArrowDown')) desiredPitchVel -= maxRotSpeed;

        // Smooth ease-in when keys are pressed and smooth ease-out when keys are released
        const easeAlpha = 1 - Math.exp(-Math.max(0.001, dt) * 7.5);
        keyMoveVelocity.lerp(desiredMoveVel, easeAlpha);
        keyRotVelocity.yaw += (desiredYawVel - keyRotVelocity.yaw) * easeAlpha;
        keyRotVelocity.pitch += (desiredPitchVel - keyRotVelocity.pitch) * easeAlpha;

        if (keyMoveVelocity.lengthSq() < 1e-8 && desiredMoveVel.lengthSq() === 0) {
          keyMoveVelocity.set(0, 0, 0);
        }
        if (Math.abs(keyRotVelocity.yaw) < 1e-5 && desiredYawVel === 0) keyRotVelocity.yaw = 0;
        if (Math.abs(keyRotVelocity.pitch) < 1e-5 && desiredPitchVel === 0) keyRotVelocity.pitch = 0;

        const hasActiveMove = keyMoveVelocity.lengthSq() > 0;
        const hasActiveRot = keyRotVelocity.yaw !== 0 || keyRotVelocity.pitch !== 0;

        if (hasActiveMove || hasActiveRot) {
          activeCamTransition = null;

          if (hasActiveMove) {
            const moveDelta = keyMoveVelocity.clone().multiplyScalar(dt);
            const beforeMovePos = camera.position.clone();
            camera.position.add(moveDelta);
            enforceCathedralBoundsAndSolidColumns(beforeMovePos, camera.position, orbitControls.target);
            const actualMoveDelta = camera.position.clone().sub(beforeMovePos);
            orbitControls.target.add(actualMoveDelta);
          }

          if (hasActiveRot) {
            const lookOffset = new THREE.Vector3().subVectors(orbitControls.target, camera.position);
            const dist = Math.max(0.5, lookOffset.length());
            const dir = lookOffset.normalize();
            let yaw = Math.atan2(dir.x, dir.z);
            let pitch = Math.asin(Math.max(-0.98, Math.min(0.98, dir.y)));

            yaw += keyRotVelocity.yaw * dt;
            pitch = Math.max(-1.35, Math.min(1.35, pitch + keyRotVelocity.pitch * dt));

            const cosP = Math.cos(pitch);
            const newOffset = new THREE.Vector3(
              Math.sin(yaw) * cosP * dist,
              Math.sin(pitch) * dist,
              Math.cos(yaw) * cosP * dist
            );
            orbitControls.target.copy(camera.position).add(newOffset);
          }

          if (heldCameraKeys.size > 0) {
            document
              .querySelectorAll('#btn-cam-player, #btn-cam-wide, #btn-cam-top, #btn-cam-side')
              .forEach((b) => b.classList.remove('active'));
          }
        }
      }

      if (activeCamTransition && !isAnimatingMove) {
        activeCamTransition.elapsed += dt;
        const u = Math.min(1, activeCamTransition.elapsed / activeCamTransition.duration);
        const ease = easeInOutCubic(u);
        camera.position.lerpVectors(activeCamTransition.startPos, activeCamTransition.endPos, ease);
        orbitControls.target.lerpVectors(activeCamTransition.startTarget, activeCamTransition.endTarget, ease);
        enforceCathedralBoundsAndSolidColumns(prevCamPos, camera.position, orbitControls.target);
        camera.lookAt(orbitControls.target);
        if (u >= 1) {
          activeCamTransition = null;
          flushOrbitControlsDamping();
        }
      } else if (sceneMode === 'showcase' && !isAnimatingMove && !shiftDragState.active && !reducedMotionMode) {
        showcaseOrbitAngle += dt * 0.095;
        const arcAzimuth = 0.42 + Math.sin(showcaseOrbitAngle * 0.65) * 0.44;
        const radius = 5.15;
        const camX = Math.sin(arcAzimuth) * radius;
        const camZ = Math.cos(arcAzimuth) * radius;
        const camY = 2.38 + Math.sin(showcaseOrbitAngle * 0.5) * 0.24;
        const lerpAlpha = 1 - Math.exp(-Math.max(0.001, dt) * 1.35);
        camera.position.x += (camX - camera.position.x) * lerpAlpha;
        camera.position.y += (camY - camera.position.y) * lerpAlpha;
        camera.position.z += (camZ - camera.position.z) * lerpAlpha;
        orbitControls.target.lerp(new THREE.Vector3(-0.35, 1.34, -1.65), lerpAlpha);
        enforceCathedralBoundsAndSolidColumns(prevCamPos, camera.position, orbitControls.target);
        camera.lookAt(orbitControls.target);
      } else if (sceneMode === 'showcase' && !isAnimatingMove && !shiftDragState.active && reducedMotionMode) {
        const lerpAlpha = 1 - Math.exp(-Math.max(0.001, dt) * 1.8);
        camera.position.lerp(new THREE.Vector3(2.1, 2.42, 4.95), lerpAlpha);
        orbitControls.target.lerp(new THREE.Vector3(-0.35, 1.34, -1.65), lerpAlpha);
        enforceCathedralBoundsAndSolidColumns(prevCamPos, camera.position, orbitControls.target);
        camera.lookAt(orbitControls.target);
      } else if (orbitControls.enabled && !isAnimatingMove) {
        orbitControls.update();
        enforceCathedralBoundsAndSolidColumns(prevCamPos, camera.position, orbitControls.target);
        camera.lookAt(orbitControls.target);
      } else if (isAnimatingMove) {
        enforceCathedralBoundsAndSolidColumns(prevCamPos, camera.position, orbitControls.target);
        camera.lookAt(orbitControls.target);
      }

      if (impactFlashLight.intensity > 0) {
        impactFlashLight.intensity = Math.max(0, impactFlashLight.intensity - simDt * 28);
      }

      for (let i = shatterDebris.length - 1; i >= 0; i--) {
        const d = shatterDebris[i];
        d.life -= simDt;
        if (d.life <= 0) {
          scene.remove(d.mesh);
          shatterDebris.splice(i, 1);
          continue;
        }
        d.vel.y -= 9.8 * simDt;
        d.mesh.position.addScaledVector(d.vel, simDt);
        if (d.mesh.position.y < BOARD_SURFACE_Y + 0.03) {
          d.mesh.position.y = BOARD_SURFACE_Y + 0.03;
          d.vel.y *= -0.35;
          d.vel.x *= 0.72;
          d.vel.z *= 0.72;
        }
        // Bounce flying stone shards off intact pieces on the board so all statues feel solid
        if (d.mesh.position.y < BOARD_SURFACE_Y + 0.48) {
          for (let r = 0; r < 8; r++) {
            for (let c = 0; c < 8; c++) {
              const p = boardState[r][c];
              if (p && p.mesh) {
                const rx = d.mesh.position.x - p.mesh.position.x;
                const rz = d.mesh.position.z - p.mesh.position.z;
                const rDist = Math.hypot(rx, rz);
                if (rDist < 0.165 && rDist > 0.0001) {
                  const nx = rx / rDist;
                  const nz = rz / rDist;
                  d.mesh.position.x = p.mesh.position.x + nx * 0.165;
                  d.mesh.position.z = p.mesh.position.z + nz * 0.165;
                  const vn = d.vel.x * nx + d.vel.z * nz;
                  if (vn < 0) {
                    d.vel.x -= 1.55 * vn * nx;
                    d.vel.z -= 1.55 * vn * nz;
                  }
                }
              }
            }
          }
        }
        d.mesh.rotation.x += d.rotVel.x * simDt;
        d.mesh.rotation.y += d.rotVel.y * simDt;
        d.mesh.rotation.z += d.rotVel.z * simDt;
        if (d.life < 0.5) {
          const s = Math.max(0.01, d.life * 2);
          d.mesh.scale.setScalar((d.baseScale || 0.036) * s);
        }
      }

      // Step replicated Great Hall hearth flames, chandelier candle flicker, viscous red fluid spatter & magical piece trails
      greatHall.update(elapsedTotal);
      fluidSystem.update(simDt);
      pieceTrailSystem.update(simDt, elapsedTotal);

      if (emberGeo && emberGeo.attributes && emberGeo.attributes.position) {
        const posAttr = emberGeo.attributes.position;
        const arr = posAttr.array;
        for (let i = 0; i < EMBER_COUNT; i++) {
          const i3 = i * 3;
          const phase = emberSeeds[i3];
          const riseSpeed = emberSeeds[i3 + 1];
          const isHearth = emberSeeds[i3 + 2] > 0.5;
          arr[i3] += Math.sin(elapsedTotal * 0.9 + phase) * dt * (isHearth ? 0.12 : 0.05);
          arr[i3 + 1] += riseSpeed * dt;
          arr[i3 + 2] += Math.cos(elapsedTotal * 0.8 + phase * 1.3) * dt * (isHearth ? 0.10 : 0.05);
          const maxY = isHearth ? 6.4 : 16.8;
          if (arr[i3 + 1] > maxY) {
            arr[i3 + 1] = isHearth ? 0.75 : 1.15;
            if (isHearth) {
              arr[i3] = (Math.random() - 0.5) * 4.2;
              arr[i3 + 2] = -23.2 + Math.random() * 1.8;
            }
          }
        }
        posAttr.needsUpdate = true;
      }

      if (
        isAnimatingMove ||
        activeMoveTweens.length > 0 ||
        shatterDebris.length > 0 ||
        fluidSystem.hasActiveMotion() ||
        checkmateState.active
      ) {
        renderer.shadowMap.needsUpdate = true;
      }

      if (doRender) {
        renderer.render(scene, camera);
      }
    }

    let manualStepMode = false;
    window.wizardChess.setManualStepMode = (v) => {
      manualStepMode = Boolean(v);
    };

    let lastSoftwareFrameMs = 0;
    function animate() {
      if (manualStepMode) return;
      const rawDt = clock.getDelta();
      const dt = Math.min(0.14, Math.max(0.001, rawDt || 0.016));
      try {
        stepScene(dt, true);
      } catch (err) {
        console.warn('Render frame recovered:', err);
      }
      if (!navigator.webdriver && !manualStepMode) {
        if (isSoftwareGl && sceneMode !== 'story') {
          const nowMs = performance.now();
          const waitMs = Math.max(16, 33 - (nowMs - lastSoftwareFrameMs));
          lastSoftwareFrameMs = nowMs;
          window.setTimeout(() => requestAnimationFrame(animate), waitMs);
        } else {
          requestAnimationFrame(animate);
        }
      }
    }

    window.addEventListener('resize', () => {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    });


    // Startup sequence (Standalone Single-Player AI Studio Applet)
    (async () => {
      try {
        await loadAllAssets();
        engineAssetsReady = true;
        const params = new URLSearchParams(window.location.search);
        const urlSide = params.get('side');
        if (urlSide === 'b' || urlSide === 'black') {
          playerColor = 'b';
        }
        resetChessBoard(true, true);
        if (pendingStoryRequest) {
          const queued = pendingStoryRequest;
          pendingStoryRequest = null;
          window.wizardChess.startStoryMode(queued.config, queued.options);
        }
      } catch (startupErr) {
        console.warn('Startup recovery:', startupErr);
        engineAssetsReady = true;
        document.getElementById('loading-overlay')?.classList.add('hidden');
      }
      window.dispatchEvent(new CustomEvent('wizard-chess-ready'));
      if (navigator.webdriver) {
        window.wizardChess.stepBy(0.9, 15);
      } else {
        animate();
      }
    })();
}
