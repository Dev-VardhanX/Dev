import * as THREE from 'three';
import type { AchievementRecord } from './data/achievements';
import { createCertificateTexture, type CertPalette } from './certificateTexture';

const COLS = 12; // 13 vertices across
const ROWS = 9;  // 10 vertices down (top row pinned under wooden peg!)
const NX = COLS + 1;
const NY = ROWS + 1;
const COUNT = NX * NY;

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

  // Normalized rest coords: u in [0,1], v in [0,1] (0=top, 1=bottom)
  rx: Float32Array;
  ry: Float32Array;
  rz: Float32Array; // subtle resting paper memory curl at lower corners
  x: Float32Array;
  y: Float32Array;
  z: Float32Array;
  px: Float32Array;
  py: Float32Array;
  pz: Float32Array;
  pinned: Uint8Array;
  constraints: Constraint[];

  // Size in CSS pixels
  w: number;
  h: number;

  // Screen anchor of top-center peg point relative to viewport
  anchorX: number;
  anchorY: number;
  lastAnchorX: number;
  velX: number;
  smoothVelX: number;
  lastVelX: number;
  accelX: number;
  hasAnchor: boolean;

  // Unique breeze signature per certificate
  phase: number;
  gustRate: number;
  restTiltRad: number;
  curlSign: number;

  // Interactive hover/drag state
  isHovered: boolean;
  hoverU: number;
  hoverV: number;
  hoverStrength: number; // smoothly ramps 0..1
  cursorVelX: number;
  cursorVelY: number;
  releaseFlutter: number;
  releaseFlutterU: number;
  releaseFlutterV: number;
}

/**
 * Custom paper shader: keeps crisp readable typography while rendering soft
 * natural shading inside concave folds, gentle warm highlight on convex curls,
 * and a delicate ambient-occlusion shadow directly beneath the wooden peg.
 */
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
          // Subtle warm blank stock back if a corner ever curls far enough
          tex.rgb = mix(tex.rgb, vec3(0.95, 0.92, 0.87), 0.72);
        }

        // Rest flat facing +Z has diff = uLightDir.z (~0.76); curves brighten or darken softly around 1.0
        float diff = dot(n, uLightDir);
        float relLight = (diff - uLightDir.z);
        float shade = clamp(1.0 + relLight * 0.56, 0.74, 1.10);

        // Cool airy blue-slate tint in shadowed folds (matches our sky theme cleanly!)
        float shadowAmt = clamp(-relLight * 0.88, 0.0, 0.28);
        vec3 col = tex.rgb * shade;
        col = mix(col, col * vec3(0.81, 0.88, 0.99), shadowAmt);

        // Subtle sunlit highlight glint on curled ridges
        float spec = pow(max(dot(n, normalize(uLightDir + vec3(0.0, 0.0, 1.0))), 0.0), 16.0);
        col += vec3(0.06, 0.056, 0.048) * spec * smoothstep(0.015, 0.30, abs(relLight));

        // Soft contact shadow directly under the wooden beech peg at top center (uv ≈ 0.5, 1.0)
        float dx = (vUv.x - 0.5) / 0.11;
        float dy = (1.0 - vUv.y) / 0.14;
        float clipAo = exp(-(dx * dx * 1.4 + dy * dy * 2.2)) * smoothstep(0.28, 0.0, 1.0 - vUv.y);
        col *= (1.0 - clipAo * 0.20);

        gl_FragColor = vec4(col, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Soft dynamic backdrop shadow drawn behind each sheet; offsets smoothly with
 * each vertex's Z lift so curling corners visually pull away from the wall/sky!
 */
function createShadowMaterial(): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: {
      uColor: { value: new THREE.Color('#255382') },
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
      varying vec2 vUv;
      varying float vLift;

      void main() {
        // Soft feathered rounded shadow silhouette matching the paper edges
        float edgeX = smoothstep(0.0, 0.08, vUv.x) * smoothstep(0.0, 0.08, 1.0 - vUv.x);
        float edgeY = smoothstep(0.0, 0.10, vUv.y) * smoothstep(0.0, 0.06, 1.0 - vUv.y);
        float feather = edgeX * edgeY;
        float liftFade = clamp(1.0 - vLift * 0.008, 0.45, 1.0);
        gl_FragColor = vec4(uColor, feather * 0.165 * liftFade);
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

    // Redraw razor-sharp textures once Fredoka / Caveat / Nunito fonts finish loading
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
    const defaultW = 240;
    const defaultH = defaultW / 1.42;

    for (let r = 0; r < NY; r++) {
      const v = r / ROWS; // 0 = top (peg), 1 = bottom
      for (let c = 0; c < NX; c++) {
        const u = c / COLS;
        const idx = r * NX + c;
        const lx = (u - 0.5) * defaultW;
        const ly = -v * defaultH;
        // Subtle baked cardstock curl near lower corners for instant realism
        const edge = Math.abs(u - 0.5) * 2;
        const lz = curlSign * (v * v) * (edge * edge) * 6.5 * (u > 0.5 ? 1 : -0.75);

        rx[idx] = lx; ry[idx] = ly; rz[idx] = lz;
        x[idx] = lx;  y[idx] = ly;  z[idx] = lz;
        px[idx] = lx; py[idx] = ly; pz[idx] = lz;

        // Top-center vertices clamped tightly under the wooden peg jaws stay 100% fixed to rope!
        if (r === 0 && Math.abs(u - 0.5) <= 0.11) {
          pinned[idx] = 1;
        }

        uvArr[idx * 2] = u;
        uvArr[idx * 2 + 1] = 1 - v; // Plane UV top = 1, bottom = 0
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
    mesh.renderOrder = 2;

    const shadowMesh = new THREE.Mesh(shadowGeo, this.shadowMat);
    shadowMesh.frustumCulled = false;
    shadowMesh.renderOrder = 1;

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
      velX: 0,
      smoothVelX: 0,
      lastVelX: 0,
      accelX: 0,
      hasAnchor: false,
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
        body.rz[idx] = body.curlSign * (v * v) * (edge * edge) * (h * 0.036) * (u > 0.5 ? 1 : -0.75);

        // Keep exact pinned top-center points clamped to peg
        if (body.pinned[idx]) {
          body.x[idx] = lx; body.y[idx] = ly; body.z[idx] = 0;
          body.px[idx] = lx; body.py[idx] = ly; body.pz[idx] = 0;
        } else {
          // Rescale active state proportionally on window resize without explosion
          const scaleX = body.w > 0 ? 1 : 1;
          void scaleX;
          body.x[idx] = lx; body.y[idx] = ly; body.z[idx] = body.rz[idx];
          body.px[idx] = lx; body.py[idx] = ly; body.pz[idx] = body.rz[idx];
        }

        // Structural horizontal & vertical (keeps paper inextensible — zero stretching/tearing!)
        if (c + 1 < NX) list.push({ a: idx, b: idx + 1, rest: dx, stiffness: 0.96 });
        if (r + 1 < NY) list.push({ a: idx, b: idx + NX, rest: dy, stiffness: 0.98 });
        // Diagonal shear (keeps corners rectangular!)
        if (c + 1 < NX && r + 1 < NY) {
          list.push({ a: idx, b: idx + NX + 1, rest: diag, stiffness: 0.78 });
          list.push({ a: idx + 1, b: idx + NX, rest: diag, stiffness: 0.78 });
        }
        // 2-hop bending springs (gives real cardstock flexural stiffness — broad smooth curls!)
        if (c + 2 < NX) list.push({ a: idx, b: idx + 2, rest: dx * 2, stiffness: 0.30 });
        if (r + 2 < NY) list.push({ a: idx, b: idx + NX * 2, rest: dy * 2, stiffness: 0.34 });
      }
    }
    body.constraints = list;
  }

  public resize(): void {
    const w = this.viewport.clientWidth;
    const h = this.viewport.clientHeight;
    if (!w || !h) return;
    this.width = w;
    this.height = h;
    this.camera.left = 0;
    this.camera.right = w;
    this.camera.top = 0;
    this.camera.bottom = -h;
    this.camera.updateProjectionMatrix();
    this.renderer.setSize(w, h, false);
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
      const localX = vx - b.anchorX;
      const localY = vy - b.anchorY;
      const inside =
        localX >= -b.w * 0.56 &&
        localX <= b.w * 0.56 &&
        localY >= -8 &&
        localY <= b.h * 1.12;

      if (inside) {
        b.isHovered = true;
        b.hoverU = Math.max(0, Math.min(1, localX / b.w + 0.5));
        b.hoverV = Math.max(0, Math.min(1, localY / b.h));
        b.cursorVelX = b.cursorVelX * 0.5 + cvx * 0.5;
        b.cursorVelY = b.cursorVelY * 0.5 + cvy * 0.5;
      } else {
        if (b.isHovered) {
          // Kick off a delicate release flutter when cursor leaves the paper!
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

  /**
   * Injects a crisp horizontal impulse when arrows or quick drags kick the clothesline.
   */
  public kickAll(velocityDeltaPx: number): void {
    for (const b of this.bodies) {
      for (let r = 1; r < NY; r++) {
        const v = r / ROWS;
        for (let c = 0; c < NX; c++) {
          const i = r * NX + c;
          if (b.pinned[i]) continue;
          // Push bottom slightly opposite to track kick so inertia bends the sheet naturally
          b.px[i] += velocityDeltaPx * 0.0022 * (v * v);
          b.pz[i] -= Math.abs(velocityDeltaPx) * 0.0007 * (v * v);
        }
      }
    }
  }

  /**
   * Advances physics for every certificate pinned at its live DOM peg coordinates.
   */
  public update(rawDt: number, anchors: Array<{ x: number; y: number; w: number; h: number }>): void {
    if (!this.width || !this.height) return;
    const dt = Math.min(Math.max(rawDt, 0.004), 0.032);
    this.time += dt;

    const substeps = 2;
    const h = dt / substeps;
    const vpWidth = this.width;

    for (let i = 0; i < this.bodies.length; i++) {
      const b = this.bodies[i];
      const a = anchors[i];
      if (!a || a.w < 10 || a.h < 10) continue;

      if (Math.abs(a.w - b.w) > 1.5 || Math.abs(a.h - b.h) > 1.5) {
        this.rebuildConstraints(b, a.w, a.h);
      }

      // Compute track velocity & acceleration safely (ignore wrap teleports!)
      if (!b.hasAnchor || Math.abs(a.x - b.lastAnchorX) > vpWidth * 0.45) {
        b.anchorX = a.x;
        b.anchorY = a.y;
        b.lastAnchorX = a.x;
        b.velX = 0;
        b.smoothVelX = 0;
        b.lastVelX = 0;
        b.accelX = 0;
        b.hasAnchor = true;
      } else {
        b.anchorX = a.x;
        b.anchorY = a.y;
        const rawVx = (a.x - b.lastAnchorX) / dt;
        b.lastAnchorX = a.x;
        b.velX = Math.max(-2200, Math.min(2200, rawVx));
        b.smoothVelX = b.smoothVelX * 0.72 + b.velX * 0.28;
        b.accelX = Math.max(-6500, Math.min(6500, (b.smoothVelX - b.lastVelX) / dt));
        b.lastVelX = b.smoothVelX;
      }

      // Smoothly ramp hover response and decay cursor velocity / release flutter
      const hoverTarget = b.isHovered ? 1 : 0;
      b.hoverStrength += (hoverTarget - b.hoverStrength) * (1 - Math.exp(-11 * dt));
      b.cursorVelX *= Math.exp(-10 * dt);
      b.cursorVelY *= Math.exp(-10 * dt);
      b.releaseFlutter *= Math.exp(-2.8 * dt);

      // Skip offscreen sheets for maximum 60fps efficiency
      const onScreen = b.anchorX + b.w * 0.75 >= -60 && b.anchorX - b.w * 0.75 <= vpWidth + 60;
      b.mesh.visible = onScreen;
      b.shadowMesh.visible = onScreen;
      if (!onScreen) continue;

      for (let s = 0; s < substeps; s++) {
        this.stepBody(b, h);
      }
      this.uploadBodyGeometry(b);
    }

    this.renderer.render(this.scene, this.camera);
  }

  private stepBody(b: PaperBody, h: number): void {
    const t = this.time;
    const h2 = h * h;
    const damping = 0.968; // Graceful cardstock sway & flutter that settles softly

    // Traveling outdoor breeze sweeping softly along the clothesline
    const breezeWave = Math.sin(t * 0.68 - b.anchorX * 0.0026);
    const gust = (0.58 + 0.42 * Math.sin(t * 0.35 + b.phase)) * (0.45 + 0.55 * breezeWave);
    const windX = gust * 420 + Math.sin(t * b.gustRate * 1.18 + b.phase) * 320;
    const windZ = gust * 360 + Math.cos(t * b.gustRate * 1.52 + b.phase * 1.3) * 310;

    // D'Alembert inertial sway from track movement, arrow clicks, and row drags!
    const dragX = -b.smoothVelX * 2.15 - b.accelX * 0.46;
    const dragLiftZ = Math.min(440, Math.abs(b.smoothVelX) * 0.58);

    const cosT = Math.cos(b.restTiltRad);
    const sinT = Math.sin(b.restTiltRad);
    const maxZ = b.h * 0.25; // Hard bend cap — keeps text readable & prevents inside-out flips!
    const maxXShift = b.w * 0.26;

    for (let r = 0; r < NY; r++) {
      const v = r / ROWS; // 0 = peg line, 1 = free bottom edge
      const flex = v * v;
      for (let c = 0; c < NX; c++) {
        const u = c / COLS;
        const i = r * NX + c;

        if (b.pinned[i]) {
          b.x[i] = b.rx[i];
          b.y[i] = b.ry[i];
          b.z[i] = 0;
          b.px[i] = b.rx[i];
          b.py[i] = b.ry[i];
          b.pz[i] = 0;
          continue;
        }

        const edge = Math.abs(u - 0.5) * 2; // 0 center, 1 side edge
        // Bottom edge and lower corners curl the most, just like real cardstock!
        const cornerFlex = (0.30 + 0.70 * edge * edge) * flex;

        // Rest equilibrium with each card's subtle original tilt & gentle paper curl memory
        const eqX = b.rx[i] * cosT - b.ry[i] * sinT;
        const eqY = b.rx[i] * sinT + b.ry[i] * cosT;
        const eqZ = b.rz[i];

        // Softer lower cardstock stiffness so breeze, hover, and arrows visibly bow the bottom edge!
        const kHome = 13.0 + (1 - v) * 28.0;
        let ax = (eqX - b.x[i]) * kHome;
        let ay = (eqY - b.y[i]) * kHome - 95; // light gravity keeps sheet naturally taut beneath peg
        let az = (eqZ - b.z[i]) * (11.5 + (1 - v) * 26.0);

        // Natural breeze + localized bottom corner curl flutter
        const flutter = Math.sin(t * 2.15 + b.phase + u * 2.9 + v * 1.6);
        ax += windX * (0.22 + 0.78 * v);
        az += windZ * (0.18 + 0.82 * flex) + flutter * 175 * cornerFlex;

        // Inertial swing from clothesline motion / arrow clicks / row drag
        ax += dragX * (0.22 + 0.78 * v);
        az += dragLiftZ * (0.16 + 0.84 * flex) * (b.curlSign * (u - 0.5) * 1.6 + 0.55);

        // Interactive hover/drag cursor bending & corner curl
        if (b.hoverStrength > 0.01) {
          const du = u - b.hoverU;
          const dv = v - b.hoverV;
          const wCursor = Math.exp(-(du * du + dv * dv) / 0.18) * b.hoverStrength * (0.24 + 0.76 * v);
          // Peel & curl toward the cursor, leaning subtly toward hovered side
          az += wCursor * 980;
          ax += wCursor * (b.cursorVelX * 0.65 + (b.hoverU - 0.5) * 210);
          ay += wCursor * (b.cursorVelY * 0.24);
        }

        // Delicate flutter ripple right after cursor leaves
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

    // Enforce inextensible structural, shear, and bending paper constraints (4 passes)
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

    // Final safety bounds: keep peg 100% locked & cap bend so paper never folds over or loses readability
    for (let r = 0; r < NY; r++) {
      const v = r / ROWS;
      const zCap = maxZ * (0.08 + 0.92 * v);
      for (let c = 0; c < NX; c++) {
        const i = r * NX + c;
        if (b.pinned[i]) {
          b.x[i] = b.rx[i];
          b.y[i] = b.ry[i];
          b.z[i] = 0;
          continue;
        }
        if (b.z[i] > zCap) b.z[i] = zCap;
        else if (b.z[i] < -zCap) b.z[i] = -zCap;

        const minX = b.rx[i] - maxXShift * v;
        const maxX = b.rx[i] + maxXShift * v;
        if (b.x[i] < minX) b.x[i] = minX;
        else if (b.x[i] > maxX) b.x[i] = maxX;
        // Never allow free bottom edge to flip above the rope!
        if (b.y[i] > -r * (b.h / ROWS) * 0.55) {
          b.y[i] = -r * (b.h / ROWS) * 0.55;
        }
      }
    }
  }

  private uploadBodyGeometry(b: PaperBody): void {
    const pos = b.geo.attributes.position as THREE.BufferAttribute;
    const norm = b.geo.attributes.normal as THREE.BufferAttribute;
    const shPos = b.shadowGeo.attributes.position as THREE.BufferAttribute;
    const shLift = b.shadowGeo.attributes.aLift as THREE.BufferAttribute;

    const ax = b.anchorX;
    const ay = -b.anchorY; // Orthographic camera top = 0, down = -height
    const pArr = pos.array as Float32Array;
    const spArr = shPos.array as Float32Array;
    const lArr = shLift.array as Float32Array;

    // Subtle mild perspective foreshortening feel for curling Z edges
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
      pArr[o + 2] = lz;

      // Cast drop shadow drifts slightly right & down proportionally to how far the paper lifts!
      const lift = Math.max(0, lz + 10);
      spArr[o] = sx + 4 + lift * 0.24;
      spArr[o + 1] = sy - 10 - lift * 0.30;
      spArr[o + 2] = -140;
      lArr[i] = lift;
    }

    pos.needsUpdate = true;
    shPos.needsUpdate = true;
    shLift.needsUpdate = true;

    // Smooth vertex normals for soft fold shading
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
