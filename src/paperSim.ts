import * as THREE from 'three';
import type { AchievementRecord } from './data/achievements';
import { createCertificateTexture, type CertPalette } from './certificateTexture';

const COLS = 12; // 13 vertices across
const ROWS = 9;  // 10 vertices down (top row pinned under wooden peg!)
const NX = COLS + 1;
const NY = ROWS + 1;
const COUNT = NX * NY;

export interface PaperAnchor {
  x: number;          // viewport-local X of the top-center paper clamp (below peg pivot)
  y: number;          // viewport-local Y of the top-center paper clamp
  w: number;
  h: number;
  ropeAngle: number;  // local rope tangent angle (rad)
  freeFactor: number; // 0 = taut clothesline, 0.78 = one end hanging, 1 = both ends falling freely
  visible: boolean;
  pegAngle: number;   // output: actual live card tilt (rad) so wooden peg tracks paper pixel-perfectly
}

interface Constraint {
  a: number;
  b: number;
  rest: number;
  stiffness: number;
}

interface PaperBody {
  record: AchievementRecord;
  palette: CertPalette;
  texHandle: ReturnType<typeof createCertificateTexture>;
  geo: THREE.BufferGeometry;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  shadowGeo: THREE.BufferGeometry;
  shadowMesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;

  rx: Float32Array;
  ry: Float32Array;
  rz: Float32Array;
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  pinned: Uint8Array;
  constraints: Constraint[];

  w: number;
  h: number;

  anchorX: number;
  anchorY: number;
  lastAnchorX: number;
  lastAnchorY: number;
  velX: number;
  velY: number;
  smoothVelX: number;
  smoothVelY: number;
  lastVelX: number;
  lastVelY: number;
  accelX: number;
  accelY: number;
  hasAnchor: boolean;

  currentTilt: number;
  tiltVel: number;
  smoothFree: number;
  fallenLeanSign: number;

  phase: number;
  gustRate: number;
  restTiltRad: number;
  curlSign: number;

  isHovered: boolean;
  hoverU: number;
  hoverV: number;
  hoverStrength: number;
  cursorVelX: number;
  cursorVelY: number;
  releaseFlutter: number;
  releaseFlutterU: number;
  releaseFlutterV: number;
}

function createPaperMaterial(texture: THREE.Texture): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    side: THREE.DoubleSide,
    transparent: false,
    uniforms: {
      tMap: { value: texture },
      uLightDir: { value: new THREE.Vector3(-0.34, 0.56, 0.76).normalize() },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        vUv = uv;
        vNormal = normalize(normal);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform sampler2D tMap;
      uniform vec3 uLightDir;

      varying vec2 vUv;
      varying vec3 vNormal;

      void main() {
        vec4 tex = texture2D(tMap, vUv);
        vec3 n = normalize(vNormal);
        if (!gl_FrontFacing) {
          n = -n;
          tex.rgb = mix(tex.rgb, vec3(0.96, 0.93, 0.88), 0.72);
        }

        float diff = dot(n, uLightDir);
        float relLight = (diff - uLightDir.z);
        float shade = clamp(1.0 + relLight * 0.62, 0.70, 1.12);

        float shadowAmt = clamp(-relLight * 0.95, 0.0, 0.30);
        vec3 col = tex.rgb * shade;
        col = mix(col, col * vec3(0.80, 0.88, 0.99), shadowAmt);

        float spec = pow(max(dot(n, normalize(uLightDir + vec3(0.0, 0.0, 1.0))), 0.0), 18.0);
        col += vec3(0.075, 0.068, 0.056) * spec * smoothstep(0.015, 0.28, abs(relLight));

        float dx = (vUv.x - 0.5) / 0.11;
        float dy = (1.0 - vUv.y) / 0.14;
        float clipAo = exp(-(dx * dx * 1.4 + dy * dy * 2.2)) * smoothstep(0.28, 0.0, 1.0 - vUv.y);
        col *= (1.0 - clipAo * 0.22);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

function createShadowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color('#1d4b78') },
      uBaseAlpha: { value: 0.165 },
    },
    vertexShader: /* glsl */ `
      varying vec2 vUv;
      varying float vLift;
      attribute float aLift;

      void main() {
        vUv = uv;
        vLift = aLift;
        gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uColor;
      uniform float uBaseAlpha;
      varying vec2 vUv;
      varying float vLift;

      void main() {
        float edgeX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.08, 1.0 - vUv.x);
        float edgeY = smoothstep(0.0, 0.10, vUv.y) * smoothstep(0.0, 0.06, 1.0 - vUv.y);
        float feather = edgeX * edgeY;
        float liftFade = clamp(1.0 - vLift * 0.006, 0.42, 1.0);
        gl_FragColor = vec4(uColor, feather * uBaseAlpha * liftFade);
      }
    `,
  });
}

function buildIndices(): number[] {
  const indices: number[] = [];
  for (let r = 0; r < ROWS; r++) {
    for (let c = 0; c < COLS; c++) {
      const a = r * NX + c;
      const b = a + 1;
      const d = a + NX;
      const e = d + 1;
      indices.push(a, d, b, b, d, e);
    }
  }
  return indices;
}

const SHARED_INDICES = buildIndices();

/**
 * Real-time cardstock cloth simulation with:
 * - True per-vertex surface-normal quadratic aerodynamic drag & gliding sail lift
 * - Diagonal corner twist waves driven by anchor acceleration & traveling wind gusts
 * - Pendulum tilt synced back to wooden clothespins pixel-perfectly
 * - Seamless viewport-fixed freefall rendering & clean vertical teleport reset on reattach
 */
export class PaperClothesline {
  public readonly canvas: HTMLCanvasElement;
  private readonly renderer: THREE.WebGLRenderer;
  private readonly scene: THREE.Scene;
  private readonly camera: THREE.OrthographicCamera;
  private readonly shadowMat: THREE.ShaderMaterial;
  private readonly bodies: PaperBody[] = [];
  private readonly viewport: HTMLElement;

  private width = 0;
  private height = 0;
  private padTop = 120;
  private padBottom = 260;
  private floorY = Infinity;
  private freefallMode = false;
  private time = 0;
  private lastPointerX = 0;
  private lastPointerY = 0;
  private hasPointer = false;

  constructor(
    viewport: HTMLElement,
    records: AchievementRecord[],
    palettes: CertPalette[],
    anglesDeg: number[]
  ) {
    this.viewport = viewport;

    this.renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, powerPreference: 'high-performance' });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NoToneMapping;
    this.renderer.setClearColor(0x000000, 0);

    this.canvas = this.renderer.domElement;
    this.canvas.className = 'paper-stage';
    this.canvas.setAttribute('aria-hidden', 'true');
    viewport.prepend(this.canvas);

    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 1, 0, -1, -500, 500);
    this.camera.position.z = 250;

    this.shadowMat = createShadowMaterial();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    records.forEach((record, i) => {
      const palette = palettes[i % palettes.length];
      const texHandle = createCertificateTexture(record, palette, maxAniso);
      const body = this.createBody(record, palette, texHandle, i, anglesDeg[i % anglesDeg.length]);
      this.bodies.push(body);
      this.scene.add(body.shadowMesh);
      this.scene.add(body.mesh);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        for (const b of this.bodies) b.texHandle.redraw();
      });
    }

    this.resize();
  }

  private createBody(
    record: AchievementRecord,
    palette: CertPalette,
    texHandle: ReturnType<typeof createCertificateTexture>,
    index: number,
    angleDeg: number
  ): PaperBody {
    const rx = new Float32Array(COUNT);
    const ry = new Float32Array(COUNT);
    const rz = new Float32Array(COUNT);
    const x = new Float32Array(COUNT);
    const y = new Float32Array(COUNT);
    const z = new Float32Array(COUNT);
    const px = new Float32Array(COUNT);
    const py = new Float32Array(COUNT);
    const pz = new Float32Array(COUNT);
    const pinned = new Uint8Array(COUNT);

    const uvArr = new Float32Array(COUNT * 2);
    const liftArr = new Float32Array(COUNT);
    const posArr = new Float32Array(COUNT * 3);
    const normArr = new Float32Array(COUNT * 3);
    const shPosArr = new Float32Array(COUNT * 3);

    const curlSign = index % 2 === 0 ? 1 : -1;
    const defaultW = 228;
    const defaultH = defaultW / 1.42;

    for (let r = 0; r < NY; r++) {
      const v = r / ROWS;
      for (let c = 0; c < NX; c++) {
        const u = c / COLS;
        const idx = r * NX + c;
        const lx = (u - 0.5) * defaultW;
        const ly = -v * defaultH;
        const edge = Math.abs(u - 0.5) * 2;
        const lz = curlSign * (v * v) * (edge * edge) * 6.5 * (u > 0.5 ? 1 : -0.75);

        rx[idx] = lx; ry[idx] = ly; rz[idx] = lz;
        x[idx] = lx;  y[idx] = ly;  z[idx] = lz;
        px[idx] = lx; py[idx] = ly; pz[idx] = lz;

        if (r === 0 && Math.abs(u - 0.5) <= 0.11) {
          pinned[idx] = 1;
        }

        uvArr[idx * 2] = u;
        uvArr[idx * 2 + 1] = 1 - v;
        posArr[idx * 3] = lx;
        posArr[idx * 3 + 1] = ly;
        posArr[idx * 3 + 2] = lz;
        normArr[idx * 3 + 2] = 1;
      }
    }

    const geo = new THREE.BufferGeometry();
    geo.setIndex(SHARED_INDICES);
    geo.setAttribute('position', new THREE.BufferAttribute(posArr, 3));
    geo.setAttribute('normal', new THREE.BufferAttribute(normArr, 3));
    geo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));

    const shadowGeo = new THREE.BufferGeometry();
    shadowGeo.setIndex(SHARED_INDICES);
    shadowGeo.setAttribute('position', new THREE.BufferAttribute(shPosArr, 3));
    shadowGeo.setAttribute('uv', new THREE.BufferAttribute(uvArr, 2));
    shadowGeo.setAttribute('aLift', new THREE.BufferAttribute(liftArr, 1));

    const mesh = new THREE.Mesh(geo, createPaperMaterial(texHandle.texture));
    mesh.frustumCulled = false;
    mesh.renderOrder = 2 + index * 0.02;

    const shadowMesh = new THREE.Mesh(shadowGeo, this.shadowMat);
    shadowMesh.frustumCulled = false;
    shadowMesh.renderOrder = 1 + index * 0.005;

    const body: PaperBody = {
      record,
      palette,
      texHandle,
      geo,
      mesh,
      shadowGeo,
      shadowMesh,
      rx, ry, rz, x, y, z, px, py, pz, pinned,
      constraints: [],
      w: defaultW,
      h: defaultH,
      anchorX: 0,
      anchorY: 0,
      lastAnchorX: 0,
      lastAnchorY: 0,
      velX: 0,
      velY: 0,
      smoothVelX: 0,
      smoothVelY: 0,
      lastVelX: 0,
      lastVelY: 0,
      accelX: 0,
      accelY: 0,
      hasAnchor: false,
      currentTilt: (angleDeg * Math.PI) / 180 * 0.55,
      tiltVel: 0,
      smoothFree: 0,
      fallenLeanSign: index % 2 === 0 ? 1 : -1,
      phase: index * 1.47 + 0.3,
      gustRate: 0.92 + (index % 3) * 0.14,
      restTiltRad: (angleDeg * Math.PI) / 180 * 0.55,
      curlSign,
      isHovered: false,
      hoverU: 0.5,
      hoverV: 0.65,
      hoverStrength: 0,
      cursorVelX: 0,
      cursorVelY: 0,
      releaseFlutter: 0,
      releaseFlutterU: 0.5,
      releaseFlutterV: 0.75,
    };

    this.rebuildConstraints(body, defaultW, defaultH);
    return body;
  }

  private resetVerticesToRest(body: PaperBody): void {
    const rotRad = -body.currentTilt;
    const cosT = Math.cos(rotRad);
    const sinT = Math.sin(rotRad);
    for (let i = 0; i < COUNT; i++) {
      const lx = body.rx[i] * cosT - body.ry[i] * sinT;
      const ly = body.rx[i] * sinT + body.ry[i] * cosT;
      const lz = body.rz[i];
      body.x[i] = lx; body.y[i] = ly; body.z[i] = lz;
      body.px[i] = lx; body.py[i] = ly; body.pz[i] = lz;
    }
  }

  private rebuildConstraints(body: PaperBody, w: number, h: number): void {
    body.w = w;
    body.h = h;
    const dx = w / COLS;
    const dy = h / ROWS;
    const diag = Math.hypot(dx, dy);
    const list: Constraint[] = [];

    for (let r = 0; r < NY; r++) {
      const v = r / ROWS;
      for (let c = 0; c < NX; c++) {
        const u = c / COLS;
        const idx = r * NX + c;
        const lx = (u - 0.5) * w;
        const ly = -v * h;
        const edge = Math.abs(u - 0.5) * 2;
        body.rx[idx] = lx;
        body.ry[idx] = ly;
        body.rz[idx] = body.curlSign * (v * v) * (edge * edge) * (h * 0.038) * (u > 0.5 ? 1 : -0.75);

        body.x[idx] = lx; body.y[idx] = ly; body.z[idx] = body.rz[idx];
        body.px[idx] = lx; body.py[idx] = ly; body.pz[idx] = body.rz[idx];

        if (c + 1 < NX) list.push({ a: idx, b: idx + 1, rest: dx, stiffness: 0.96 });
        if (r + 1 < NY) list.push({ a: idx, b: idx + NX, rest: dy, stiffness: 0.98 });
        if (c + 1 < NX && r + 1 < NY) {
          list.push({ a: idx, b: idx + NX + 1, rest: diag, stiffness: 0.78 });
          list.push({ a: idx + 1, b: idx + NX, rest: diag, stiffness: 0.78 });
        }
        // Broad cardstock flexural stiffness so corners cup and wave smoothly without creasing!
        if (c + 2 < NX) list.push({ a: idx, b: idx + 2, rest: dx * 2, stiffness: 0.58 });
        if (r + 2 < NY) list.push({ a: idx, b: idx + NX * 2, rest: dy * 2, stiffness: 0.64 });
      }
    }
    body.constraints = list;
  }

  public setStageBounds(padTop: number, padBottom: number, floorY: number): void {
    this.floorY = floorY;
    if (Math.abs(padTop - this.padTop) > 1 || Math.abs(padBottom - this.padBottom) > 1) {
      this.padTop = padTop;
      this.padBottom = padBottom;
      this.resize();
    }
  }

  public setFreefallView(active: boolean, offsetLeft: number, offsetTop: number, winW: number, winH: number): void {
    const modeChanged = active !== this.freefallMode;
    this.freefallMode = active;

    if (!active) {
      if (modeChanged) {
        this.canvas.style.position = '';
        this.canvas.style.left = '';
        this.canvas.style.width = '';
        this.shadowMat.uniforms.uBaseAlpha.value = 0.165;
        this.resize();
      }
      return;
    }

    this.shadowMat.uniforms.uBaseAlpha.value = 0.24;

    if (modeChanged || Math.abs(winW - this.width) > 1 || Math.abs(winH - this.height) > 1) {
      this.width = winW;
      this.height = winH;
      this.canvas.style.position = 'fixed';
      this.canvas.style.left = '0';
      this.canvas.style.top = '0';
      this.canvas.style.width = `${winW}px`;
      this.canvas.style.height = `${winH}px`;
      this.renderer.setSize(winW, winH, false);
    }

    this.camera.left = -offsetLeft;
    this.camera.right = -offsetLeft + winW;
    this.camera.top = offsetTop;
    this.camera.bottom = offsetTop - winH;
    this.camera.updateProjectionMatrix();
  }

  public resize(): void {
    if (this.freefallMode) return;
    const w = this.viewport.clientWidth;
    const h = this.viewport.clientHeight;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    const totalH = h + this.padTop + this.padBottom;
    this.canvas.style.top = `${-this.padTop}px`;
    this.canvas.style.height = `${totalH}px`;

    this.camera.left = 0;
    this.camera.right = w;
    this.camera.top = this.padTop;
    this.camera.bottom = -(h + this.padBottom);
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, totalH, false);
  }

  public setPointer(clientX: number, clientY: number, dtHint = 1 / 60): void {
    const rect = this.viewport.getBoundingClientRect();
    const vx = clientX - rect.left;
    const vy = clientY - rect.top;
    const cvx = this.hasPointer ? Math.max(-1800, Math.min(1800, (vx - this.lastPointerX) / Math.max(dtHint, 0.008))) : 0;
    const cvy = this.hasPointer ? Math.max(-1800, Math.min(1800, (vy - this.lastPointerY) / Math.max(dtHint, 0.008))) : 0;
    this.lastPointerX = vx;
    this.lastPointerY = vy;
    this.hasPointer = true;

    for (const b of this.bodies) {
      const dx = vx - b.anchorX;
      const dy = vy - b.anchorY;
      const cosA = Math.cos(b.currentTilt);
      const sinA = Math.sin(b.currentTilt);
      const localX = dx * cosA + dy * sinA;
      const localY = -dx * sinA + dy * cosA;
      const inside =
        b.mesh.visible &&
        localX >= -b.w * 0.56 &&
        localX <= b.w * 0.56 &&
        localY >= -10 &&
        localY <= b.h * 1.12;

      if (inside) {
        b.isHovered = true;
        b.hoverU = Math.max(0, Math.min(1, localX / b.w + 0.5));
        b.hoverV = Math.max(0, Math.min(1, localY / b.h));
        b.cursorVelX = b.cursorVelX * 0.5 + cvx * 0.5;
        b.cursorVelY = b.cursorVelY * 0.5 + cvy * 0.5;
      } else {
        if (b.isHovered) {
          b.releaseFlutter = 1.0;
          b.releaseFlutterU = b.hoverU;
          b.releaseFlutterV = b.hoverV;
        }
        b.isHovered = false;
      }
    }
  }

  public clearPointer(): void {
    this.hasPointer = false;
    for (const b of this.bodies) {
      if (b.isHovered) {
        b.releaseFlutter = 1.0;
        b.releaseFlutterU = b.hoverU;
        b.releaseFlutterV = b.hoverV;
      }
      b.isHovered = false;
    }
  }

  public kickAll(velocityDeltaPx: number, verticalDeltaPx = 0): void {
    for (const b of this.bodies) {
      b.tiltVel += velocityDeltaPx * 0.00055;
      for (let r = 1; r < NY; r++) {
        const v = r / ROWS;
        for (let c = 0; c < NX; c++) {
          const i = r * NX + c;
          if (b.pinned[i]) continue;
          b.px[i] += velocityDeltaPx * 0.0022 * (v * v);
          b.py[i] += verticalDeltaPx * 0.0018 * (v * v);
          b.pz[i] -= (Math.abs(velocityDeltaPx) + Math.abs(verticalDeltaPx)) * 0.0007 * (v * v);
        }
      }
    }
  }

  public update(rawDt: number, anchors: PaperAnchor[]): void {
    if (!this.width || !this.height) return;
    const dt = Math.min(Math.max(rawDt, 0.004), 0.032);
    this.time += dt;

    const substeps = 2;
    const h = dt / substeps;
    const vpWidth = this.width;
    const hasFloor = Number.isFinite(this.floorY);

    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      const a = anchors[i];
      if (!a || a.w < 10 || a.h < 10) continue;

      if (Math.abs(a.w - b.w) > 1.5 || Math.abs(a.h - b.h) > 1.5) {
        this.rebuildConstraints(b, a.w, a.h);
      }

      // Reset cleanly on BOTH horizontal AND vertical teleports (e.g., reattaching from far off-page!)
      const jumped =
        !b.hasAnchor ||
        Math.abs(a.x - b.lastAnchorX) > vpWidth * 0.45 ||
        Math.abs(a.y - b.lastAnchorY) > 360;

      if (jumped) {
        b.anchorX = a.x;
        b.anchorY = a.y;
        b.lastAnchorX = a.x;
        b.lastAnchorY = a.y;
        b.velX = 0;
        b.velY = 0;
        b.smoothVelX = 0;
        b.smoothVelY = 0;
        b.lastVelX = 0;
        b.lastVelY = 0;
        b.accelX = 0;
        b.accelY = 0;
        b.currentTilt = b.restTiltRad;
        b.tiltVel = 0;
        b.smoothFree = a.freeFactor;
        this.resetVerticesToRest(b);
        b.hasAnchor = true;
      } else {
        b.anchorX = a.x;
        b.anchorY = a.y;
        const rawVx = (a.x - b.lastAnchorX) / dt;
        const rawVy = (a.y - b.lastAnchorY) / dt;
        b.lastAnchorX = a.x;
        b.lastAnchorY = a.y;
        b.velX = Math.max(-2800, Math.min(2800, rawVx));
        b.velY = Math.max(-2800, Math.min(2800, rawVy));
        b.smoothVelX = b.smoothVelX * 0.68 + b.velX * 0.32;
        b.smoothVelY = b.smoothVelY * 0.68 + b.velY * 0.32;
        b.accelX = Math.max(-8500, Math.min(8500, (b.smoothVelX - b.lastVelX) / dt));
        b.accelY = Math.max(-8500, Math.min(8500, (b.smoothVelY - b.lastVelY) / dt));
        b.lastVelX = b.smoothVelX;
        b.lastVelY = b.smoothVelY;
      }

      b.smoothFree += (a.freeFactor - b.smoothFree) * (1 - Math.exp(-8 * dt));

      const floorProx = hasFloor
        ? Math.max(0, Math.min(1, 1 - (this.floorY - b.anchorY) / Math.max(b.h * 1.02, 1)))
        : 0;

      // Rich damped pendulum swing driven by rope slope, horizontal motion, accel, and falling flutter!
      const ropeSlopeInfluence = Math.max(-0.7, Math.min(0.7, a.ropeAngle * (1 - b.smoothFree * 0.55)));
      const freeFlutterTilt =
        b.smoothFree * Math.min(1, Math.hypot(b.smoothVelX, b.smoothVelY) / 360) *
        Math.sin(this.time * 2.85 + b.phase) * 0.42;
      const baseScreenTilt = b.restTiltRad * (1 - b.smoothFree * 0.6) + ropeSlopeInfluence * 0.68 + freeFlutterTilt;
      const floorScreenTilt = b.fallenLeanSign * (0.28 + (i % 3) * 0.14);
      const targetScreenTilt = baseScreenTilt * (1 - floorProx) + floorScreenTilt * floorProx;

      const pendulumTorque =
        (targetScreenTilt - b.currentTilt) * (19 - b.smoothFree * 9.5) +
        b.smoothVelX * (0.00175 + b.smoothFree * 0.00055) +
        b.accelX * 0.00024;
      b.tiltVel += pendulumTorque * dt;
      b.tiltVel *= Math.exp(-(3.4 + floorProx * 3.5 - b.smoothFree * 0.6) * dt);
      b.currentTilt = Math.max(-1.22, Math.min(1.22, b.currentTilt + b.tiltVel * dt));
      a.pegAngle = b.currentTilt;

      const hoverTarget = b.isHovered ? 1 : 0;
      b.hoverStrength += (hoverTarget - b.hoverStrength) * (1 - Math.exp(-11 * dt));
      b.cursorVelX *= Math.exp(-10 * dt);
      b.cursorVelY *= Math.exp(-10 * dt);
      b.releaseFlutter *= Math.exp(-2.8 * dt);

      const onScreen = this.freefallMode
        ? a.visible
        : a.visible &&
          b.anchorX + b.w * 0.85 >= -80 &&
          b.anchorX - b.w * 0.85 <= vpWidth + 80;
      b.mesh.visible = onScreen;
      b.shadowMesh.visible = onScreen;
      if (!onScreen) continue;

      for (let s = 0; s < substeps; s++) {
        this.stepBody(b, h, i, floorProx, hasFloor);
      }
      this.uploadBodyGeometry(b, i);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private stepBody(b: PaperBody, h: number, bodyIndex: number, floorProx: number, hasFloor: boolean): void {
    const t = this.time;
    const h2 = h * h;
    const free = b.smoothFree;
    const damping = 0.968 + free * 0.010;

    // Traveling outdoor breeze & swirling gusts while falling freely through the sky
    const breezeWave = Math.sin(t * 0.72 - b.anchorX * 0.0026 + b.anchorY * 0.0012);
    const gust = (0.58 + 0.42 * Math.sin(t * 0.38 + b.phase)) * (0.45 + 0.55 * breezeWave);
    const windX = (gust * 460 + Math.sin(t * b.gustRate * 1.24 + b.phase) * 340) * (1 + free * 0.85);
    const windZ = (gust * 400 + Math.cos(t * b.gustRate * 1.62 + b.phase * 1.3) * 330) * (1 + free * 1.45);

    const dragX = Math.max(-560, Math.min(560, -b.smoothVelX * (1.85 + free * 0.65) - b.accelX * 0.30));
    const dragY = Math.max(-240, Math.min(310, b.smoothVelY * (1.1 + free * 0.65) + b.accelY * 0.16));
    const speedMag = Math.hypot(b.smoothVelX, b.smoothVelY);
    const dragLiftZ = Math.min(520, speedMag * (0.48 + free * 0.42));

    const rotRad = -b.currentTilt;
    const cosT = Math.cos(rotRad);
    const sinT = Math.sin(rotRad);
    const maxZ = b.h * (0.21 + free * 0.14);
    const maxXShift = b.w * (0.25 + free * 0.15);
    const localFloorY = hasFloor ? -(this.floorY - b.anchorY) + bodyIndex * 1.2 : -Infinity;

    // Cardstock angular-velocity corner twist (diagonal peel wave!)
    const angTwist = Math.max(-420, Math.min(420, b.tiltVel * 190));

    for (let r = 0; r < NY; r++) {
      const v = r / ROWS;
      const flex = v * v;
      for (let c = 0; c < NX; c++) {
        const u = c / COLS;
        const i = r * NX + c;

        if (b.pinned[i]) {
          const pxRot = b.rx[i] * cosT - b.ry[i] * sinT;
          const pyRot = b.rx[i] * sinT + b.ry[i] * cosT;
          b.x[i] = pxRot; b.y[i] = pyRot; b.z[i] = 0;
          b.px[i] = pxRot; b.py[i] = pyRot; b.pz[i] = 0;
          continue;
        }

        const edge = Math.abs(u - 0.5) * 2;
        const cornerFlex = (0.30 + 0.70 * edge * edge) * flex;

        const eqX = b.rx[i] * cosT - b.ry[i] * sinT;
        const eqY = b.rx[i] * sinT + b.ry[i] * cosT;
        const eqZ = b.rz[i] * (1 + floorProx * 1.15);

        const baseKHome = 14.5 + (1 - v) * 29.0;
        const kHome = baseKHome * (1 - free * 0.30);
        let ax = (eqX - b.x[i]) * kHome;
        let ay = (eqY - b.y[i]) * kHome - (125 + free * 200);
        let az = (eqZ - b.z[i]) * (14.0 + (1 - v) * 27.0) * (1 - free * 0.32);

        // True per-vertex surface-normal quadratic aerodynamic drag (real falling sheet cupping!)
        const il = r * NX + Math.max(0, c - 1);
        const ir = r * NX + Math.min(COLS, c + 1);
        const iu = Math.max(0, r - 1) * NX + c;
        const id = Math.min(ROWS, r + 1) * NX + c;
        const ux = b.x[ir] - b.x[il], uy = b.y[ir] - b.y[il], uz = b.z[ir] - b.z[il];
        const vxT = b.x[id] - b.x[iu], vyT = b.y[id] - b.y[iu], vzT = b.z[id] - b.z[iu];
        let nx = uy * vzT - uz * vyT;
        let ny = uz * vxT - ux * vzT;
        let nz = ux * vyT - uy * vxT;
        const nLen = Math.hypot(nx, ny, nz);
        if (nLen > 1e-4) {
          nx /= nLen; ny /= nLen; nz /= nLen;
          // Relative airflow = anchor speed + local vertex speed
          const relVx = (b.x[i] - b.px[i]) / h + b.smoothVelX * 0.55;
          const relVy = (b.y[i] - b.py[i]) / h - b.smoothVelY * 0.55;
          const relVz = (b.z[i] - b.pz[i]) / h;
          const vDotN = relVx * nx + relVy * ny + relVz * nz;
          const aero = Math.max(-720, Math.min(720, -vDotN * Math.abs(vDotN) * 0.0024 * flex));
          ax += nx * aero;
          ay += ny * aero;
          az += nz * aero;
        }

        // Diagonal corner twist + traveling sheet flutter
        const flutterFreq = 2.15 + free * 3.1;
        const flutter = Math.sin(t * flutterFreq + b.phase + u * 3.4 + v * 1.9);
        const fallRipple = free * Math.min(1, speedMag / 220) * Math.sin(t * 7.5 + b.phase + u * 3.8 + v * 1.4);

        ax += windX * (0.22 + 0.78 * v) + fallRipple * 360 * flex * (u - 0.5);
        az +=
          windZ * (0.18 + 0.82 * flex) +
          flutter * (185 + free * 220) * cornerFlex +
          fallRipple * 540 * flex +
          angTwist * (u - 0.5) * v;

        ax += dragX * (0.22 + 0.78 * v);
        ay += dragY * (0.20 + 0.80 * flex);
        az += dragLiftZ * (0.16 + 0.84 * flex) * (b.curlSign * (u - 0.5) * 1.9 + 0.65);

        if (b.hoverStrength > 0.01) {
          const du = u - b.hoverU;
          const dv = v - b.hoverV;
          const wCursor = Math.exp(-(du * du + dv * dv) / 0.18) * b.hoverStrength * (0.24 + 0.76 * v);
          az += wCursor * 980;
          ax += wCursor * (b.cursorVelX * 0.65 + (b.hoverU - 0.5) * 210);
          ay += wCursor * (b.cursorVelY * 0.24);
        }

        if (b.releaseFlutter > 0.01) {
          const du = u - b.releaseFlutterU;
          const dv = v - b.releaseFlutterV;
          const wRel = Math.exp(-(du * du + dv * dv) / 0.28) * b.releaseFlutter * flex;
          az += Math.sin(t * 14.5 + b.phase) * 540 * wRel;
        }

        const vx = (b.x[i] - b.px[i]) * damping;
        const vy = (b.y[i] - b.py[i]) * damping;
        const vz = (b.z[i] - b.pz[i]) * damping;

        b.px[i] = b.x[i];
        b.py[i] = b.y[i];
        b.pz[i] = b.z[i];

        b.x[i] += vx + ax * h2;
        b.y[i] += vy + ay * h2;
        b.z[i] += vz + az * h2;
      }
    }

    for (let it = 0; it < 4; it++) {
      for (let k = 0; k < b.constraints.length; k++) {
        const c = b.constraints[k];
        const dx = b.x[c.b] - b.x[c.a];
        const dy = b.y[c.b] - b.y[c.a];
        const dz = b.z[c.b] - b.z[c.a];
        const dist = Math.hypot(dx, dy, dz);
        if (dist < 1e-5) continue;
        const diff = ((dist - c.rest) / dist) * c.stiffness;
        const pa = b.pinned[c.a];
        const pb = b.pinned[c.b];
        if (pa && pb) continue;
        if (pa) {
          b.x[c.b] -= dx * diff;
          b.y[c.b] -= dy * diff;
          b.z[c.b] -= dz * diff;
        } else if (pb) {
          b.x[c.a] += dx * diff;
          b.y[c.a] += dy * diff;
          b.z[c.a] += dz * diff;
        } else {
          const half = diff * 0.5;
          b.x[c.a] += dx * half;
          b.y[c.a] += dy * half;
          b.z[c.a] += dz * half;
          b.x[c.b] -= dx * half;
          b.y[c.b] -= dy * half;
          b.z[c.b] -= dz * half;
        }
      }
    }

    // Keep row ordering smooth so cardstock always curls broadly with zero overlapping Z-creases
    const minRowGap = (b.h / ROWS) * Math.max(0.55, Math.abs(cosT) * 0.78);
    for (let r = 1; r < NY; r++) {
      for (let c = 0; c < NX; c++) {
        const above = (r - 1) * NX + c;
        const cur = r * NX + c;
        const maxCurY = b.y[above] - minRowGap;
        if (b.y[cur] > maxCurY) b.y[cur] = maxCurY;
      }
    }

    for (let r = 0; r < NY; r++) {
      const v = r / ROWS;
      const zCap = maxZ * (0.08 + 0.92 * v);
      for (let c = 0; c < NX; c++) {
        const i = r * NX + c;
        if (b.pinned[i]) continue;

        if (b.z[i] > zCap) b.z[i] = zCap;
        else if (b.z[i] < -zCap) b.z[i] = -zCap;

        if (hasFloor && b.y[i] < localFloorY) {
          const pen = localFloorY - b.y[i];
          const vx = b.x[i] - b.px[i];
          b.y[i] = localFloorY;
          b.px[i] = b.x[i] - vx * 0.52;
          const curlPush = Math.min(zCap * 0.72, Math.abs(b.z[i]) + pen * 0.25);
          b.z[i] = (b.curlSign >= 0 ? 1 : -1) * curlPush;
        }

        const eqY = b.rx[i] * sinT + b.ry[i] * cosT;
        const maxY = Math.min(-r * (b.h / ROWS) * 0.32, eqY + b.h * (0.20 + free * 0.14));
        if (b.y[i] > maxY) b.y[i] = maxY;

        const eqX = b.rx[i] * cosT - b.ry[i] * sinT;
        const minX = eqX - maxXShift * v;
        const maxX = eqX + maxXShift * v;
        if (b.x[i] < minX) b.x[i] = minX;
        else if (b.x[i] > maxX) b.x[i] = maxX;
      }
    }
  }

  private uploadBodyGeometry(b: PaperBody, bodyIndex: number): void {
    const pos = b.geo.attributes.position as THREE.BufferAttribute;
    const norm = b.geo.attributes.normal as THREE.BufferAttribute;
    const shPos = b.shadowGeo.attributes.position as THREE.BufferAttribute;
    const shLift = b.shadowGeo.attributes.aLift as THREE.BufferAttribute;

    const ax = b.anchorX;
    const ay = -b.anchorY;
    const zLayer = bodyIndex * 1.6;
    const freeBoost = b.smoothFree * 12;
    const pArr = pos.array as Float32Array;
    const spArr = shPos.array as Float32Array;
    const lArr = shLift.array as Float32Array;

    for (let i = 0; i < COUNT; i++) {
      const lx = b.x[i];
      const ly = b.y[i];
      const lz = b.z[i];
      const persp = 1 + lz * 0.0014;
      const sx = ax + lx * persp;
      const sy = ay + ly * persp;

      const o = i * 3;
      pArr[o] = sx;
      pArr[o + 1] = sy;
      pArr[o + 2] = lz + zLayer;

      const lift = Math.max(0, lz + 10 + freeBoost);
      spArr[o] = sx + 4 + lift * 0.28;
      spArr[o + 1] = sy - 10 - lift * 0.34;
      spArr[o + 2] = -140 + bodyIndex * 0.5;
      lArr[i] = lift;
    }

    pos.needsUpdate = true;
    shPos.needsUpdate = true;
    shLift.needsUpdate = true;
    b.geo.computeVertexNormals();
    norm.needsUpdate = true;
  }

  public dispose(): void {
    for (const b of this.bodies) {
      b.texHandle.dispose();
      b.geo.dispose();
      b.shadowGeo.dispose();
      (b.mesh.material as THREE.Material).dispose();
    }
    this.shadowMat.dispose();
    this.renderer.dispose();
    this.canvas.remove();
  }
}
