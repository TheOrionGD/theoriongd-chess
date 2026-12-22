import * as THREE from 'three';

/**
 * Shared procedural particle sprite generators that guarantee crisp circular
 * orbs and 4-point diamond star sparkles with a generous transparent perimeter
 * (never rendering as square WebGL point quads).
 */

export function createCircularGlowSpriteTexture(
  innerColor = '#fff8dc',
  midColor = '#f4c65c',
  outerColorRgba = 'rgba(240, 170, 50, 0)',
  size = 128
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const half = size * 0.5;
  // Keep gradient radius strictly inside 0.42 * size so edge texels are 100% alpha=0
  const maxR = size * 0.42;
  const g = ctx.createRadialGradient(half, half, 0, half, half, maxR);
  g.addColorStop(0.0, innerColor);
  g.addColorStop(0.32, midColor);
  g.addColorStop(0.75, outerColorRgba);
  g.addColorStop(1.0, 'rgba(0, 0, 0, 0)');

  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(half, half, maxR, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}

export function createSparkleStarSpriteTexture(
  coreColor = '#ffffff',
  rayColor = '#ffe082',
  haloColorRgba = 'rgba(245, 190, 68, 0)',
  size = 128
): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  ctx.clearRect(0, 0, size, size);

  const half = size * 0.5;
  const haloR = size * 0.41;

  // Soft circular bokeh aura well within texture margins
  const aura = ctx.createRadialGradient(half, half, 0, half, half, haloR);
  aura.addColorStop(0.0, coreColor);
  aura.addColorStop(0.24, rayColor);
  aura.addColorStop(0.62, haloColorRgba);
  aura.addColorStop(1.0, 'rgba(0, 0, 0, 0)');
  ctx.fillStyle = aura;
  ctx.beginPath();
  ctx.arc(half, half, haloR, 0, Math.PI * 2);
  ctx.fill();

  // Sharp tapered 4-point crystal star diffraction rays
  const drawRay = (length: number, width: number, alpha: number, angleRad: number) => {
    ctx.save();
    ctx.translate(half, half);
    ctx.rotate(angleRad);
    ctx.globalAlpha = alpha;

    const grad = ctx.createLinearGradient(-length, 0, length, 0);
    grad.addColorStop(0.0, 'rgba(255,255,255,0)');
    grad.addColorStop(0.35, rayColor);
    grad.addColorStop(0.5, coreColor);
    grad.addColorStop(0.65, rayColor);
    grad.addColorStop(1.0, 'rgba(255,255,255,0)');

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(-length, 0);
    ctx.quadraticCurveTo(0, -width, length, 0);
    ctx.quadraticCurveTo(0, width, -length, 0);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  };

  // Primary horizontal & vertical sparkle spikes
  drawRay(size * 0.44, size * 0.055, 0.96, 0);
  drawRay(size * 0.44, size * 0.055, 0.96, Math.PI * 0.5);
  // Subtle diagonal secondary glints
  drawRay(size * 0.24, size * 0.03, 0.55, Math.PI * 0.25);
  drawRay(size * 0.24, size * 0.03, 0.55, -Math.PI * 0.25);

  // Hot circular core orb
  const core = ctx.createRadialGradient(half, half, 0, half, half, size * 0.14);
  core.addColorStop(0, '#ffffff');
  core.addColorStop(0.55, coreColor);
  core.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = core;
  ctx.beginPath();
  ctx.arc(half, half, size * 0.14, 0, Math.PI * 2);
  ctx.fill();

  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.needsUpdate = true;
  return tex;
}
