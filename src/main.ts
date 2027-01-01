/// <reference types="vite/client" />
import { mountWall } from './wall';
import { mountFooter } from './footer';
import { mountCursor } from './cursor';
import { mountProjects } from './projects';
import './style.css';
import { mountSkills } from './skills';
import { mountAbout } from './about';
import { mountNav } from './nav';
import * as THREE from 'three';
import { DEFAULT_PHYSICS_PARAMS, SoftMesh, type PhysicsParams } from './physics/SoftMesh';
import { createAvatarMaterial, type EyeConfigFile } from './shaders/avatarShader';
import {
  DebugOverlay,
  PASTEL_PRESETS,
  type DebugFlags,
  type EyeTuneState,
  type PastelPreset,
} from './debug/DebugOverlay';
import { ACHIEVEMENTS } from './data/achievements';
import { mountAchievements } from './achievements';

const canvas = document.getElementById('stage') as HTMLCanvasElement;
const debugCanvas = document.getElementById('debug-canvas') as HTMLCanvasElement;
const debugCtx = debugCanvas.getContext('2d')!;
const debugPanelEl = document.getElementById('debug-panel') as HTMLElement;
const portrait = canvas.parentElement!;

const scene = new THREE.Scene();
const camera = new THREE.PerspectiveCamera(32, portrait.clientWidth / portrait.clientHeight, 0.1, 20);
camera.position.set(0, 0, 2.55);

const renderer = new THREE.WebGLRenderer({
  canvas,
  antialias: true,
  alpha: true,
  powerPreference: 'high-performance',
});
// Keep the readable HTML if the interactive experience cannot start.
document.getElementById('reading-view')?.remove();
renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
renderer.outputColorSpace = THREE.SRGBColorSpace;
renderer.toneMapping = THREE.NoToneMapping;
renderer.setClearColor(0x000000, 0);

const params: PhysicsParams = { ...DEFAULT_PHYSICS_PARAMS };
const softMesh = new SoftMesh(60, 60, 1.0);

const wireMat = new THREE.MeshBasicMaterial({
  color: 0x3b82f6,
  wireframe: true,
  transparent: true,
  opacity: 0.34,
  depthTest: false,
});
const wireMesh = new THREE.Mesh(softMesh.geometry, wireMat);
wireMesh.visible = false;
wireMesh.renderOrder = 10;
scene.add(wireMesh);

let avatarMesh: THREE.Mesh<THREE.PlaneGeometry, THREE.ShaderMaterial> | null = null;
let avatarMaterial: THREE.ShaderMaterial | null = null;
let eyeConfig: EyeConfigFile | null = null;
let debugOverlay: DebugOverlay | null = null;

const flags: DebugFlags = {
  showMesh: true,
  showEyeMarkers: true,
  pauseBreathing: false,
};

const eyeTune: EyeTuneState = {
  leftCenterPx: [471.7, 360.8],
  leftRadiusPx: 15.0,
  rightCenterPx: [642.2, 360.6],
  rightRadiusPx: 15.0,
  maxShiftPx: [9.2, 4.2],
  followStrength: 1.0,
};

function applyPastel(preset: PastelPreset): void {
  const root = document.documentElement.style;
  root.setProperty('--bg-center', preset.center);
  root.setProperty('--bg-mid', preset.mid);
  root.setProperty('--bg-edge', preset.edge);
}
applyPastel(PASTEL_PRESETS[0]);

function updateLayout(): void {
  const w = portrait.clientWidth;
  const h = portrait.clientHeight;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  camera.aspect = w / h;
  camera.updateProjectionMatrix();
  renderer.setSize(w, h, false);

  debugCanvas.width = Math.round(w * dpr);
  debugCanvas.height = Math.round(h * dpr);
  debugCtx.setTransform(dpr, 0, 0, dpr, 0, 0);

  const vFov = THREE.MathUtils.degToRad(camera.fov);
  const frustumH = 2 * Math.tan(vFov / 2) * camera.position.z;
  const frustumW = frustumH * camera.aspect;

  // Center portrait at bottom of viewport with generous headroom for upward/side slime stretches
  const scale = Math.min(frustumH * 0.84, frustumW * 0.96);
  if (avatarMesh) {
    avatarMesh.scale.setScalar(scale);
    avatarMesh.position.set(0, -frustumH * 0.5 + scale * 0.5, 0);
  }
  wireMesh.scale.setScalar(scale);
  wireMesh.position.set(0, -frustumH * 0.5 + scale * 0.5, 0);
}

new ResizeObserver(updateLayout).observe(portrait);
updateLayout();

// Live gaze & pointer tracking state
const reducedMotion = matchMedia('(prefers-reduced-motion: reduce)');
let portraitVisible = false;
const targetGaze = new THREE.Vector2(0, 0);     // Normalized [-1, 1] target relative to midpoint between eyes
const smoothGaze = new THREE.Vector2(0, 0);     // Smoothly interpolated gaze
const leftOffsetUv = new THREE.Vector2(0, 0);
const rightOffsetUv = new THREE.Vector2(0, 0);

const raycaster = new THREE.Raycaster();
const ndc = new THREE.Vector2();
const hitPlane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0);
const hitWorld = new THREE.Vector3();
const hitLocal = new THREE.Vector3();
const tmpVec = new THREE.Vector3();

function pointerToLocal(clientX: number, clientY: number): THREE.Vector3 | null {
  const rect = canvas.getBoundingClientRect();
  ndc.x = ((clientX - rect.left) / rect.width) * 2 - 1;
  ndc.y = -((clientY - rect.top) / rect.height) * 2 + 1;
  raycaster.setFromCamera(ndc, camera);
  if (!raycaster.ray.intersectPlane(hitPlane, hitWorld)) return null;
  hitLocal.copy(hitWorld);
  wireMesh.worldToLocal(hitLocal);
  return hitLocal;
}

function updateGazeTargetFromClient(clientX: number, clientY: number): void {
  const local = pointerToLocal(clientX, clientY);
  if (!local || !eyeConfig) return;
  const [imgW, imgH] = eyeConfig.imageSize;
  const midU = (eyeTune.leftCenterPx[0] + eyeTune.rightCenterPx[0]) * 0.5 / imgW;
  const midV = 1.0 - (eyeTune.leftCenterPx[1] + eyeTune.rightCenterPx[1]) * 0.5 / imgH;
  const midLocalX = midU - 0.5;
  const midLocalY = midV - 0.5;

  // Soft mapping so moderate cursor/finger moves elicit expressive gaze & head tilt
  const nx = Math.tanh((local.x - midLocalX) * 2.15);
  const ny = Math.tanh((local.y - midLocalY) * 2.35);
  targetGaze.set(nx, ny);
}

let activePointerId: number | null = null;
let downClientX = 0;
let downClientY = 0;
let downTime = 0;
let hasMovedFar = false;

canvas.addEventListener('pointerdown', (e: PointerEvent) => {
  updateGazeTargetFromClient(e.clientX, e.clientY);
  if (activePointerId !== null || e.button !== 0) return;
  const local = pointerToLocal(e.clientX, e.clientY);
  if (!local || Math.abs(local.x) > 0.5 || Math.abs(local.y) > 0.5) return;

  activePointerId = e.pointerId;
  canvas.setPointerCapture(e.pointerId);
  canvas.style.cursor = '';
  canvas.classList.add('dragging');
  portrait.classList.add('touched');

  downClientX = e.clientX;
  downClientY = e.clientY;
  downTime = performance.now();
  hasMovedFar = false;

  softMesh.startDrag(local.x, local.y, params.grabRadius);
});

window.addEventListener('pointermove', (e: PointerEvent) => {
  if (!portraitVisible && activePointerId === null) return;
  updateGazeTargetFromClient(e.clientX, e.clientY);
  if (activePointerId === null) {
    const overPortrait = Math.abs(hitLocal.x) < 0.48 && Math.abs(hitLocal.y) < 0.48;
    canvas.style.cursor = overPortrait ? 'grab' : '';
  }
  if (e.pointerId !== activePointerId) return;

  const local = pointerToLocal(e.clientX, e.clientY);
  if (!local) return;

  if (Math.hypot(e.clientX - downClientX, e.clientY - downClientY) > 9) {
    hasMovedFar = true;
  }
  softMesh.moveDrag(local.x, local.y, params.maxStretch);
});

function releasePointer(e: PointerEvent): void {
  if (e.pointerId !== activePointerId) return;
  const elapsed = performance.now() - downTime;
  const distPx = Math.hypot(e.clientX - downClientX, e.clientY - downClientY);
  const local = pointerToLocal(e.clientX, e.clientY);

  softMesh.endDrag();
  if (e.type === 'pointerup' && !reducedMotion.matches && !hasMovedFar && distPx < 10 && elapsed < 260 && local) {
    softMesh.triggerTapWobble(local.x, local.y, params.grabRadius);
  }

  activePointerId = null;
  canvas.classList.remove('dragging');
  try {
    canvas.releasePointerCapture(e.pointerId);
  } catch {
    // ignore if already released
  }
}

window.addEventListener('pointerup', releasePointer);
window.addEventListener('pointercancel', releasePointer);
document.addEventListener('pointerleave', () => {
  if (activePointerId === null) targetGaze.set(0, 0);
});
function resetPointer() {
  if (activePointerId !== null) {
    softMesh.endDrag();
    canvas.classList.remove('dragging');
    activePointerId = null;
  }
  targetGaze.set(0, 0);
}
canvas.addEventListener('lostpointercapture', e => {
  if (activePointerId === e.pointerId) resetPointer();
});
window.addEventListener('blur', resetPointer);

function syncDebugVisibility(): void {
  const open = debugOverlay?.visible ?? false;
  wireMesh.visible = open && flags.showMesh;
  if (!open || !flags.showEyeMarkers) {
    debugCtx.clearRect(0, 0, portrait.clientWidth, portrait.clientHeight);
  }
}

window.addEventListener('keydown', (e: KeyboardEvent) => {
  if (e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement) return;
  if (import.meta.env.DEV && portraitVisible && (e.key === 'd' || e.key === 'D')) {
    if (debugOverlay) {
      debugOverlay.toggle();
    } else {
      wireMesh.visible = !wireMesh.visible;
    }
  }
});

function projectUvToScreen(u: number, v: number): [number, number] {
  softMesh.sampleDeformedLocal(u, v, tmpVec);
  wireMesh.localToWorld(tmpVec);
  tmpVec.project(camera);
  const x = (tmpVec.x * 0.5 + 0.5) * portrait.clientWidth;
  const y = (-tmpVec.y * 0.5 + 0.5) * portrait.clientHeight;
  return [x, y];
}

function drawEyeDebugMarkers(): void {
  const w = portrait.clientWidth;
  const h = portrait.clientHeight;
  debugCtx.clearRect(0, 0, w, h);
  if (!debugOverlay?.visible || !flags.showEyeMarkers || !eyeConfig) return;

  const [imgW, imgH] = eyeConfig.imageSize;

  // Draw pinned bottom edge indicator dots (crisp white-rimmed pins clearly visible over shirt)
  for (let i = 0; i <= 12; i++) {
    const [sx, sy] = projectUvToScreen(i / 12, 0.002);
    debugCtx.beginPath();
    debugCtx.arc(sx, sy - 6, 3.6, 0, Math.PI * 2);
    debugCtx.fillStyle = '#e11d48';
    debugCtx.fill();
    debugCtx.lineWidth = 1.4;
    debugCtx.strokeStyle = 'rgba(255, 255, 255, 0.95)';
    debugCtx.stroke();
  }

  const sides: Array<{
    key: 'left' | 'right';
    centerPx: [number, number];
    radiusPx: number;
    offsetUv: THREE.Vector2;
    contourUv: [number, number][];
    label: string;
  }> = [
    {
      key: 'left',
      centerPx: eyeTune.leftCenterPx,
      radiusPx: eyeTune.leftRadiusPx,
      offsetUv: leftOffsetUv,
      contourUv: eyeConfig.eyes.left.contourUv,
      label: 'L',
    },
    {
      key: 'right',
      centerPx: eyeTune.rightCenterPx,
      radiusPx: eyeTune.rightRadiusPx,
      offsetUv: rightOffsetUv,
      contourUv: eyeConfig.eyes.right.contourUv,
      label: 'R',
    },
  ];

  for (const side of sides) {
    const cu = side.centerPx[0] / imgW;
    const cv = 1.0 - side.centerPx[1] / imgH;

    // 1. Live deformed eyelid opening polygon
    debugCtx.save();
    debugCtx.strokeStyle = 'rgba(16, 185, 129, 0.92)';
    debugCtx.lineWidth = 1.6;
    debugCtx.beginPath();
    side.contourUv.forEach(([pu, pv], idx) => {
      const [sx, sy] = projectUvToScreen(pu, pv);
      if (idx === 0) debugCtx.moveTo(sx, sy);
      else debugCtx.lineTo(sx, sy);
    });
    debugCtx.closePath();
    debugCtx.stroke();

    // 2. Max shift clamp ellipse around rest center
    const maxUx = eyeTune.maxShiftPx[0] / imgW;
    const maxUy = eyeTune.maxShiftPx[1] / imgH;
    debugCtx.strokeStyle = 'rgba(245, 158, 11, 0.72)';
    debugCtx.setLineDash([3, 3]);
    debugCtx.lineWidth = 1.2;
    debugCtx.beginPath();
    for (let i = 0; i <= 24; i++) {
      const a = (i / 24) * Math.PI * 2;
      const [sx, sy] = projectUvToScreen(cu + Math.cos(a) * maxUx, cv + Math.sin(a) * maxUy);
      if (i === 0) debugCtx.moveTo(sx, sy);
      else debugCtx.lineTo(sx, sy);
    }
    debugCtx.stroke();
    debugCtx.setLineDash([]);

    // 3. Rest center crosshair
    const [rx, ry] = projectUvToScreen(cu, cv);
    debugCtx.strokeStyle = 'rgba(245, 158, 11, 0.95)';
    debugCtx.lineWidth = 1.2;
    debugCtx.beginPath();
    debugCtx.moveTo(rx - 5, ry); debugCtx.lineTo(rx + 5, ry);
    debugCtx.moveTo(rx, ry - 5); debugCtx.lineTo(rx, ry + 5);
    debugCtx.stroke();

    // 4. Live shifted iris circle (tracks mesh stretch AND cursor gaze!)
    const lcu = cu + side.offsetUv.x;
    const lcv = cv + side.offsetUv.y;
    const rUx = side.radiusPx / imgW;
    const rUy = side.radiusPx / imgH;
    debugCtx.strokeStyle = 'rgba(225, 29, 72, 0.92)';
    debugCtx.lineWidth = 1.8;
    debugCtx.beginPath();
    for (let i = 0; i <= 32; i++) {
      const a = (i / 32) * Math.PI * 2;
      const [sx, sy] = projectUvToScreen(lcu + Math.cos(a) * rUx, lcv + Math.sin(a) * rUy);
      if (i === 0) debugCtx.moveTo(sx, sy);
      else debugCtx.lineTo(sx, sy);
    }
    debugCtx.stroke();

    const [lx, ly] = projectUvToScreen(lcu, lcv);
    debugCtx.fillStyle = 'rgba(225, 29, 72, 1)';
    debugCtx.beginPath();
    debugCtx.arc(lx, ly, 2.2, 0, Math.PI * 2);
    debugCtx.fill();

    // High-contrast pill label offset slightly outward so L and R never collide over the eyebrows
    const text = `${side.label} (${side.centerPx[0].toFixed(1)}, ${side.centerPx[1].toFixed(1)}) r${side.radiusPx.toFixed(1)}`;
    debugCtx.font = '600 10px ui-monospace, SFMono-Regular, Menlo, monospace';
    const textW = debugCtx.measureText(text).width;
    const padX = 5;
    const boxW = textW + padX * 2;
    const boxH = 16;
    const bx = side.key === 'left' ? rx - boxW + 18 : rx - 18;
    const by = ry - 38;
    debugCtx.fillStyle = 'rgba(255, 255, 255, 0.88)';
    debugCtx.strokeStyle = 'rgba(17, 24, 39, 0.22)';
    debugCtx.lineWidth = 1;
    debugCtx.beginPath();
    debugCtx.roundRect(bx, by, boxW, boxH, 4);
    debugCtx.fill();
    debugCtx.stroke();
    debugCtx.fillStyle = '#1f2937';
    debugCtx.textBaseline = 'middle';
    debugCtx.fillText(text, bx + padX, by + boxH * 0.5 + 0.5);
    debugCtx.restore();
  }
}

function syncEyeUniforms(dt: number): void {
  if (!avatarMaterial || !eyeConfig) return;
  const [imgW, imgH] = eyeConfig.imageSize;

  const gazeLerp = 1.0 - Math.exp(-11.5 * dt);
  smoothGaze.x += (targetGaze.x - smoothGaze.x) * gazeLerp;
  smoothGaze.y += (targetGaze.y - smoothGaze.y) * gazeLerp;

  // Elliptical clamp strictly inside each eyelid opening
  let gx = smoothGaze.x * eyeTune.followStrength;
  let gy = smoothGaze.y * eyeTune.followStrength;
  const gLen = Math.hypot(gx, gy);
  if (gLen > 1.0) {
    gx /= gLen;
    gy /= gLen;
  }

  const maxShiftUx = eyeTune.maxShiftPx[0] / imgW;
  const maxShiftUy = eyeTune.maxShiftPx[1] / imgH;

  // Slight natural convergence when looking inward/close
  leftOffsetUv.set(gx * maxShiftUx, gy * maxShiftUy);
  rightOffsetUv.set(gx * maxShiftUx, gy * maxShiftUy);

  avatarMaterial.uniforms.uLeftCenterUv.value.set(
    eyeTune.leftCenterPx[0] / imgW,
    1.0 - eyeTune.leftCenterPx[1] / imgH
  );
  avatarMaterial.uniforms.uRightCenterUv.value.set(
    eyeTune.rightCenterPx[0] / imgW,
    1.0 - eyeTune.rightCenterPx[1] / imgH
  );
  avatarMaterial.uniforms.uLeftOffsetUv.value.copy(leftOffsetUv);
  avatarMaterial.uniforms.uRightOffsetUv.value.copy(rightOffsetUv);
  avatarMaterial.uniforms.uLeftRadiusScale.value = eyeTune.leftRadiusPx / eyeConfig.eyes.left.radiusPx;
  avatarMaterial.uniforms.uRightRadiusScale.value = eyeTune.rightRadiusPx / eyeConfig.eyes.right.radiusPx;
}

async function init(): Promise<void> {
  const loader = new THREE.TextureLoader();
  const loadTex = (
    url: string,
    colorSpace: THREE.ColorSpace,
    useMipmaps = true
  ): Promise<THREE.Texture> =>
    new Promise((resolve, reject) => {
      loader.load(
        url,
        (tex) => {
          tex.colorSpace = colorSpace;
          tex.anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
          tex.wrapS = THREE.ClampToEdgeWrapping;
          tex.wrapT = THREE.ClampToEdgeWrapping;
          tex.generateMipmaps = useMipmaps;
          tex.minFilter = useMipmaps ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter;
          tex.magFilter = THREE.LinearFilter;
          resolve(tex);
        },
        undefined,
        reject
      );
    });

  const [cfgRes, baseTex, irisLeftTex, irisRightTex, eyeMasksTex] = await Promise.all([
    fetch('/assets/eye_config.json').then((r) => r.json() as Promise<EyeConfigFile>),
    loadTex('/assets/avatar_base.webp', THREE.SRGBColorSpace, true),
    loadTex('/assets/iris_left.png', THREE.SRGBColorSpace, false),
    loadTex('/assets/iris_right.png', THREE.SRGBColorSpace, false),
    loadTex('/assets/eye_masks.png', THREE.NoColorSpace, false),
  ]);

  eyeConfig = cfgRes;
  eyeTune.leftCenterPx = [...cfgRes.eyes.left.centerPx];
  eyeTune.leftRadiusPx = cfgRes.eyes.left.radiusPx;
  eyeTune.rightCenterPx = [...cfgRes.eyes.right.centerPx];
  eyeTune.rightRadiusPx = cfgRes.eyes.right.radiusPx;
  eyeTune.maxShiftPx = [...cfgRes.eyes.left.maxShiftPx];

  avatarMaterial = createAvatarMaterial(baseTex, irisLeftTex, irisRightTex, eyeMasksTex, cfgRes);
  avatarMesh = new THREE.Mesh(softMesh.geometry, avatarMaterial);
  scene.add(avatarMesh);
  updateLayout();

  debugOverlay = new DebugOverlay(debugPanelEl, params, eyeTune, flags, cfgRes, {
    onChange: syncDebugVisibility,
    onResetMesh: () => softMesh.reset(),
    onResetDefaults: () => {
      Object.assign(params, DEFAULT_PHYSICS_PARAMS);
      eyeTune.leftCenterPx = [...cfgRes.eyes.left.centerPx];
      eyeTune.leftRadiusPx = cfgRes.eyes.left.radiusPx;
      eyeTune.rightCenterPx = [...cfgRes.eyes.right.centerPx];
      eyeTune.rightRadiusPx = cfgRes.eyes.right.radiusPx;
      eyeTune.maxShiftPx = [...cfgRes.eyes.left.maxShiftPx];
      eyeTune.followStrength = 1.0;
      flags.pauseBreathing = false;
      syncDebugVisibility();
    },
    onSelectPastel: applyPastel,
    getEyeJson: () =>
      JSON.stringify(
        {
          imageSize: cfgRes.imageSize,
          left: { centerPx: eyeTune.leftCenterPx, radiusPx: eyeTune.leftRadiusPx },
          right: { centerPx: eyeTune.rightCenterPx, radiusPx: eyeTune.rightRadiusPx },
          maxShiftPx: eyeTune.maxShiftPx,
          followStrength: eyeTune.followStrength,
          physics: { ...params },
        },
        null,
        2
      ),
  });
}

// The bar measures time to reveal, independent of downloads and remote feeds.
// CSS also dismisses the overlay if the main bundle itself arrives late.
const arrival = document.getElementById('arrival')!;
const bar = arrival.querySelector('.fill')!.getAnimations()[0];
arrival.addEventListener('animationend', (event) => {
  if (event.target === arrival) arrival.remove();
});
if (getComputedStyle(arrival).visibility === 'hidden') arrival.remove();

const minimumIntro = new Promise<void>((resolve) => {
  const elapsed = Number(bar?.currentTime ?? 0);
  window.setTimeout(resolve, Math.max(0, 1200 - elapsed));
});
const avatarReady = init().catch((err) => {
  console.error('Failed to initialize jiggly avatar:', err);
});
Promise.allSettled([minimumIntro, avatarReady, document.fonts.load('650 48px Fredoka')]).then(() => {
  if (!arrival.isConnected || !bar || bar.playState === 'finished') return;
  const remaining = Number(bar.effect!.getComputedTiming().endTime) - Number(bar.currentTime);
  if (remaining <= 180) return; // Already close to the CSS deadline.
  bar.updatePlaybackRate(remaining / 180);
  bar.finished.then(() => arrival.classList.add('ready'));
});

let lastTime = performance.now();
let fpsAccum = 0;
let fpsFrames = 0;
let smoothFps = 60;
const effectiveParams: PhysicsParams = { ...params };

let frame = 0;
new IntersectionObserver(([entry]) => {
  cancelAnimationFrame(frame);
  portraitVisible = entry.isIntersecting;
  if (portraitVisible) {
    lastTime = performance.now();
    frame = requestAnimationFrame(animate);
  } else {
    resetPointer();
  }
}).observe(portrait);

function animate(now: number): void {
  const dt = Math.min(Math.max((now - lastTime) * 0.001, 0.001), 0.05);
  lastTime = now;

  fpsAccum += dt;
  fpsFrames++;
  if (fpsAccum >= 0.35) {
    smoothFps = fpsFrames / fpsAccum;
    fpsAccum = 0;
    fpsFrames = 0;
  }

  Object.assign(effectiveParams, params);
  if (flags.pauseBreathing || reducedMotion.matches) effectiveParams.breathStrength = 0;
  const tilt = reducedMotion.matches ? 0 : 1;
  softMesh.setHeadTiltTarget(targetGaze.x * tilt, targetGaze.y * tilt, dt);
  softMesh.step(dt, effectiveParams);
  syncEyeUniforms(dt);

  renderer.render(scene, camera);
  if (avatarMesh && !portrait.classList.contains('interactive')) portrait.classList.add('interactive');
  if (debugOverlay?.visible) drawEyeDebugMarkers();
  debugOverlay?.updateStats(smoothFps, softMesh.maxDisplacement, softMesh.foldedTriangles, softMesh.minEdgeRatio);

  frame = requestAnimationFrame(animate);
}

const preloadSky = new IntersectionObserver(entries => {
  for (const entry of entries) {
    if (!entry.isIntersecting || !(entry.target instanceof HTMLElement)) continue;
    const divider = entry.target;
    preloadSky.unobserve(divider);
    import('./clouds').then(({ mountSky }) => mountSky(divider));
  }
}, { rootMargin: '200px' });
document.querySelectorAll('.cloud-transition').forEach(divider => preloadSky.observe(divider));

const aboutSection = document.querySelector<HTMLElement>('.about');
if (aboutSection) mountAbout(aboutSection);

const achievementsSection = document.querySelector<HTMLElement>('.achievements');
const looseLine = achievementsSection
  ? mountAchievements(achievementsSection, ACHIEVEMENTS)
  : undefined;

const skillsSection = document.querySelector<HTMLElement>('.skills');
const pencilDraw = skillsSection ? mountSkills(skillsSection) : undefined;

const projectsSection = document.querySelector<HTMLElement>('.projects');
if (projectsSection) mountProjects(projectsSection);

const wall = document.querySelector<HTMLElement>('.wall');
if (wall) mountWall(wall);

const footer = document.querySelector<HTMLElement>('.clay-footer');
if (footer) mountFooter(footer, looseLine, pencilDraw);

mountCursor();
mountNav();
