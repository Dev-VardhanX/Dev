import { crease, PAPER_ROWS as ROWS, windAngle, type PaperFlex } from './paperFlex';
import * as THREE from 'three';
import type { AchievementRecord } from './data/achievements';
import { createCertificateTexture, type CertPalette } from './certificateTexture';

const COLS = 30;
const NX = COLS + 1;
const NY = ROWS + 1;
const COUNT = NX * NY;

export interface PaperAnchor {
  x: number; // Same pivot as the DOM peg, in viewport-local pixels.
  y: number;
  w: number;
  h: number;
  ropeAngle: number;
  pegLength: number;
  pegAngle: number;
  clearance: number;
  physicalAngle?: number;
  flex?: PaperFlex;
}

interface PaperBody {
  texHandle: ReturnType<typeof createCertificateTexture>;
  geo: THREE.BufferGeometry;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  shadowGeo: THREE.BufferGeometry;
  shadowMesh: THREE.Mesh<THREE.BufferGeometry, THREE.ShaderMaterial>;
  w: number;
  h: number;
  anchorX: number;
  anchorY: number;
  lastX: number;
  lastY: number;
  velocityX: number;
  flutter: number;
  currentTilt: number;
  restTiltRad: number;
  tiltVel: number;
  bend: number;
  bendVel: number;
  twist: number;
  twistVel: number;
  phase: number;
  curlSign: number;
  hoverU: number;
  hoverV: number;
  isHovered: boolean;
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
        // Compress depth only after computing the surface normals. Each
        // print gets its own depth range, including the curled corners.
        vec3 paper = vec3(position.xy, position.z * .05);
        gl_Position = projectionMatrix * modelViewMatrix * vec4(paper, 1.0);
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
        float clipAo = exp(-(dx * dx * 1.4 + dy * dy * 2.2)) * (1.0 - smoothstep(0.0, 0.28, 1.0 - vUv.y));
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


    this.scene = new THREE.Scene();
    this.camera = new THREE.OrthographicCamera(0, 1, 0, -1, -500, 500);
    this.camera.position.z = 250;

    this.shadowMat = createShadowMaterial();
    const maxAniso = this.renderer.capabilities.getMaxAnisotropy();

    records.forEach((record, i) => {
      const palette = palettes[i % palettes.length];
      const texHandle = createCertificateTexture(record, palette, maxAniso);
      const body = this.createBody(texHandle, i, anglesDeg[i % anglesDeg.length]);
      this.bodies.push(body);
      this.scene.add(body.shadowMesh);
      this.scene.add(body.mesh);
    });

    if (document.fonts && document.fonts.ready) {
      document.fonts.ready.then(() => {
        for (const b of this.bodies) b.texHandle.redraw();
      });
    }

    viewport.prepend(this.canvas);
    this.resize();
  }

  private createBody(
    texHandle: ReturnType<typeof createCertificateTexture>,
    index: number,
    angleDeg: number
  ): PaperBody {
    const uvArr = new Float32Array(COUNT * 2);
    const liftArr = new Float32Array(COUNT);
    const posArr = new Float32Array(COUNT * 3);
    const normArr = new Float32Array(COUNT * 3);
    const shPosArr = new Float32Array(COUNT * 3);

    for (let r = 0; r < NY; r++) {
      for (let c = 0; c < NX; c++) {
        const i = r * NX + c;
        uvArr[i * 2] = c / COLS;
        uvArr[i * 2 + 1] = 1 - r / ROWS;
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

    const restTiltRad = angleDeg * Math.PI / 180;
    return {
      texHandle, geo, mesh, shadowGeo, shadowMesh,
      w: 0, h: 0, anchorX: 0, anchorY: 0, lastX: 0, lastY: 0, velocityX: 0, flutter: 0,
      currentTilt: restTiltRad, restTiltRad, tiltVel: 0,
      bend: 0, bendVel: 0, twist: 0, twistVel: 0,
      phase: index * 1.47 + .3, curlSign: index % 2 ? -1 : 1,
      hoverU: .5, hoverV: 0, isHovered: false,
    };
  }

  public resize(height = this.viewport.clientHeight, offset = 0): void {
    const width = this.viewport.clientWidth;
    if (!width || !height) return;
    const pad = 48;
    if (width !== this.width || height !== this.height) {
      this.width = width;
      this.height = height;
      this.canvas.style.top = -pad + 'px';
      this.canvas.style.height = height + pad * 2 + 'px';
      this.camera.right = width;
      this.renderer.setSize(width, height + pad * 2, false);
    }
    this.camera.top = offset + pad;
    this.camera.bottom = offset - height - pad;
    this.camera.updateProjectionMatrix();
  }

  public setPointer(clientX: number, clientY: number): void {
    const rect = this.viewport.getBoundingClientRect();
    for (const b of this.bodies) {
      const dx = clientX - rect.left - b.anchorX;
      const dy = clientY - rect.top - b.anchorY;
      const cos = Math.cos(b.currentTilt), sin = Math.sin(b.currentTilt);
      const u = (dx * cos + dy * sin) / b.w + .5;
      const v = (-dx * sin + dy * cos) / b.h;
      b.isHovered = u >= 0 && u <= 1 && v >= 0 && v <= 1;
      if (b.isHovered) {
        b.hoverU = u;
        b.hoverV = v;
      }
    }
  }

  public clearPointer(): void {
    for (const body of this.bodies) body.isHovered = false;
  }

  public update(rawDt: number, anchors: PaperAnchor[]): void {
    if (!this.width || !this.height) return;
    const dt = THREE.MathUtils.clamp(rawDt, .001, .075);
    const steps = Math.ceil(dt * 120);
    const h = dt / steps;
    this.time += dt;
    this.bodies.forEach((b, i) => {
      const a = anchors[i];
      if (!a || !a.w || !a.h) return;
      const resized = Math.abs(b.w - a.w) > .1;
      const vx = resized ? 0 : THREE.MathUtils.clamp((a.x - b.lastX) / dt, -900, 900);
      // Matter reports velocity per 60 Hz tick, excluding sticky stage travel.
      const verticalSpeed = a.flex ? a.flex.body.velocity.y * 60 : (a.y - b.lastY) / dt;
      const vy = resized ? 0 : THREE.MathUtils.clamp(verticalSpeed, -900, 900);
      b.lastX = a.x;
      b.lastY = a.y;
      b.w = a.w;
      b.h = a.h;

      // Pendulum motion stays independent of bending. A moving clamp leads
      // the loose edge, which swings past its rest angle on release.
      const free = THREE.MathUtils.clamp(a.clearance / (a.h * .55), 0, 1);
      const breeze = a.flex ? 0 : free * Math.sin(this.time * 2.5 - b.phase);
      const speed = Math.min(1, Math.hypot(vx, vy) / 850);
      b.flutter += (free * speed - b.flutter) * (1 - Math.exp(-8 * dt));
      // A sudden change of direction kicks the sheet, then the edge catches up.
      b.tiltVel += (vx - b.velocityX) * .0022 * free;
      b.velocityX = vx;
      const tilt = b.restTiltRad + .12 * Math.sin(a.ropeAngle) + vx * .00026 + breeze * .042;
      const lift = b.isHovered ? .1 + b.hoverV * .36 : 0;
      const bend = .15 + .16 * breeze + lift + vy * .00034 * free;
      const twist = .1 * b.curlSign + .14 * breeze + (b.hoverU - .5) * lift * 1.5 + vx * .00027;
      for (let s = 0; s < steps; s++) {
        b.tiltVel += ((tilt - b.currentTilt) * 80 - b.tiltVel * 8) * h;
        b.currentTilt += b.tiltVel * h;
        b.bendVel += ((bend - b.bend) * 145 - b.bendVel * 10) * h;
        b.bend += b.bendVel * h;
        b.twistVel += ((twist - b.twist) * 105 - b.twistVel * 9) * h;
        b.twist += b.twistVel * h;
      }
      // Limit the low corner as the sheet meets the footer.
      const limit = Math.min(.5, (a.clearance + 6) / (a.w * .5));
      if (Math.abs(b.currentTilt) > limit) {
        b.currentTilt = Math.sign(b.currentTilt) * limit;
        b.tiltVel *= -.15;
      }
      if (a.physicalAngle !== undefined) {
        b.currentTilt = a.physicalAngle;
        b.tiltVel = 0;
      }
      a.pegAngle = b.currentTilt;
      b.anchorX = a.x - a.pegLength * Math.sin(a.pegAngle);
      b.anchorY = a.y + a.pegLength * Math.cos(a.pegAngle);
      this.uploadBodyGeometry(b, i, a.flex);
    });
    this.renderer.render(this.scene, this.camera);
  }

  private uploadBodyGeometry(b: PaperBody, index: number, flex?: PaperFlex): void {
    const pos = b.geo.attributes.position as THREE.BufferAttribute;
    const shadow = b.shadowGeo.attributes.position as THREE.BufferAttribute;
    const lift = b.shadowGeo.attributes.aLift as THREE.BufferAttribute;
    const cos = Math.cos(b.currentTilt), sin = Math.sin(b.currentTilt);
    const segment = b.h / ROWS;
    const wave = this.time * 12 + b.phase;

    // Integrate the tangent of each strip, rather than pulling separate
    // vertices towards the cursor. Every segment retains its printed length.
    for (let c = 0; c < NX; c++) {
      const u = 2 * c / COLS - 1;
      const x = u * b.w * .5;
      const fold = flex?.foldAt(c / COLS) ?? 0;
      let down = 0, z = 0;
      for (let r = 0; r < NY; r++) {
        if (r > 0) {
          const v = (r - .5) / ROWS;
          const ripple = b.flutter * .29 * v * v * Math.sin(wave - v * 5 + u * 1.8);
          const curl = .3 * u * u * v ** 4 + ripple;
          const wind = flex ? 0 : windAngle(this.time, b.phase, u, v);
          const sway = v * (b.bend + u * b.twist) + curl + wind;
          const angle = THREE.MathUtils.clamp(sway * (1 - Math.min(1, fold)) + crease(v) * fold, -1.2, 1.95);
          down += segment * Math.cos(angle);
          z += segment * Math.sin(angle);
        }
        const j = r * NX + c;
        const sx = b.anchorX + cos * x - sin * down;
        const sy = -b.anchorY - sin * x - cos * down;
        pos.setXYZ(j, sx, sy, z + index * 420);
        const height = Math.max(0, 5 + z);
        shadow.setXYZ(j, sx + 2 + height * .18, sy - 4 - height * .3, -140 + index * .5);
        lift.setX(j, height);
      }
    }
    pos.needsUpdate = shadow.needsUpdate = lift.needsUpdate = true;
    b.geo.computeVertexNormals();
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
