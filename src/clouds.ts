import * as THREE from 'three';

// Smooth shared geometries
const sphereGeo = new THREE.SphereGeometry(1, 36, 26);
const puffGeo = new THREE.SphereGeometry(1, 20, 14);
const discGeo = new THREE.CircleGeometry(1, 28);
const planeGeo = new THREE.PlaneGeometry(1, 1);

const PALETTE = {
  // Hero-matched sky & marshmallow tones
  cream: '#fffefa',
  navy: '#183c63',
  heroPink: '#ff5c8a',
  heroPinkSoft: '#ff8fab',
  heroGold: '#ffca4f',
  heroGoldDeep: '#ffa236',
  skyAccent: '#58b4f2',
  glass: '#6bc2f5',
  glassHi: '#e6f6ff',
  blush: '#ff968f',
  beak: '#ff9b36',
  birdCream: '#fff4cf',
  birdPeach: '#ffd6c2',
  birdSky: '#b7e3ff',
};

const materialCache = new Map<string, THREE.Material>();

function clayMat(
  color: string,
  roughness = 0.42,
  metalness = 0.04,
  emissive = '#000000',
  emissiveIntensity = 0
): THREE.MeshStandardMaterial {
  const key = `clay:${color}:${roughness}:${metalness}:${emissive}:${emissiveIntensity}`;
  let mat = materialCache.get(key) as THREE.MeshStandardMaterial | undefined;
  if (!mat) {
    mat = new THREE.MeshStandardMaterial({
      color,
      roughness,
      metalness,
      emissive: new THREE.Color(emissive),
      emissiveIntensity,
    });
    materialCache.set(key, mat);
  }
  return mat;
}

function basicMat(color: string, opacity = 1): THREE.MeshBasicMaterial {
  const key = `basic:${color}:${opacity}`;
  let mat = materialCache.get(key) as THREE.MeshBasicMaterial | undefined;
  if (!mat) {
    mat = new THREE.MeshBasicMaterial({
      color,
      transparent: opacity < 1,
      opacity,
      depthWrite: opacity >= 1,
    });
    materialCache.set(key, mat);
  }
  return mat;
}

/**
 * Silky Ghibli/Pixar cloud shader: shades primarily by smooth world-space vertical
 * gradient + gentle top-left sunlight + soft white outer rim sheen, completely
 * eliminating ugly gray sphere-intersection creases ("popcorn" seams) so overlapping
 * puffs fuse into lush, plush marshmallow clouds.
 */
function createCloudMaterial(
  topHex: string,
  midHex: string,
  shadowHex: string,
  rimHex: string,
  opacity = 1.0
): THREE.ShaderMaterial {
  return new THREE.ShaderMaterial({
    transparent: opacity < 1.0,
    depthWrite: opacity >= 1.0,
    uniforms: {
      uTopColor: { value: new THREE.Color(topHex) },
      uMidColor: { value: new THREE.Color(midHex) },
      uShadowColor: { value: new THREE.Color(shadowHex) },
      uRimColor: { value: new THREE.Color(rimHex) },
      uYBot: { value: -140.0 },
      uYTop: { value: -20.0 },
      uOpacity: { value: opacity },
    },
    vertexShader: /* glsl */ `
      varying vec3 vNormal;
      varying float vWorldY;

      void main() {
        vec4 worldPos = modelMatrix * vec4(position, 1.0);
        vWorldY = worldPos.y;
        // Normal in view/camera space for consistent sunlit rim (orthographic +Z camera)
        vNormal = normalize(normalMatrix * normal);
        gl_Position = projectionMatrix * viewMatrix * worldPos;
      }
    `,
    fragmentShader: /* glsl */ `
      uniform vec3 uTopColor;
      uniform vec3 uMidColor;
      uniform vec3 uShadowColor;
      uniform vec3 uRimColor;
      uniform float uYBot;
      uniform float uYTop;
      uniform float uOpacity;

      varying vec3 vNormal;
      varying float vWorldY;

      void main() {
        float h = clamp((vWorldY - uYBot) / max(uYTop - uYBot, 1.0), 0.0, 1.0);
        // Gentle directional lift without dark sphere-seam crevices
        float sunHint = clamp(dot(normalize(vNormal), normalize(vec3(-0.35, 0.85, 0.45))) * 0.5 + 0.5, 0.0, 1.0);
        float blendT = clamp(mix(h, sunHint, 0.24), 0.0, 1.0);

        vec3 col = mix(uShadowColor, uMidColor, smoothstep(0.0, 0.58, blendT));
        col = mix(col, uTopColor, smoothstep(0.42, 0.94, blendT));

        // Soft luminous rim glow around the top/sides of each cloud puff
        float rim = pow(1.0 - max(vNormal.z, 0.0), 2.0);
        float topMask = smoothstep(0.12, 0.88, h);
        col = mix(col, uRimColor, rim * topMask * 0.42);

        gl_FragColor = vec4(col, uOpacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `,
  });
}

/**
 * Generates a soft, feathered radial puff texture for dreamy dissolving airplane vapor trails.
 */
function createVaporTexture(): THREE.CanvasTexture {
  const size = 96;
  const c = document.createElement('canvas');
  c.width = size;
  c.height = size;
  const ctx = c.getContext('2d')!;
  const g = ctx.createRadialGradient(size / 2, size / 2, 2, size / 2, size / 2, size / 2);
  g.addColorStop(0.0, 'rgba(255, 255, 253, 0.96)');
  g.addColorStop(0.42, 'rgba(248, 252, 255, 0.72)');
  g.addColorStop(0.76, 'rgba(225, 243, 255, 0.24)');
  g.addColorStop(1.0, 'rgba(215, 240, 255, 0.0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, size, size);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  return tex;
}

function addPart(
  parent: THREE.Object3D,
  geo: THREE.BufferGeometry,
  material: THREE.Material,
  x: number,
  y: number,
  z: number,
  sx: number,
  sy: number,
  sz: number
): THREE.Mesh {
  const mesh = new THREE.Mesh(geo, material);
  mesh.position.set(x, y, z);
  mesh.scale.set(sx, sy, sz);
  parent.add(mesh);
  return mesh;
}

/**
 * Broad, sweeping, pillowy storybook cloud silhouettes.
 * Because they use the seamless marshmallow shader, overlapping puffs blend into
 * one velvety cloud without any harsh interior shadows.
 */
function createCloud(variant: 0 | 1 | 2, mat: THREE.Material): THREE.Group {
  const group = new THREE.Group();
  // Broad, graceful pillowy silhouettes (max top ≈ +0.92, bottom ≈ -0.58, width ≈ ±2.3)
  // so crowns show crisp rounded marshmallow arches without clipping above the strip.
  if (variant === 0) {
    // Broad rolling cumulus bank
    addPart(group, sphereGeo, mat, 0.0, -0.02, 0.0, 2.05, 0.56, 0.56);
    addPart(group, sphereGeo, mat, -0.62, 0.20, 0.02, 1.08, 0.62, 0.54);
    addPart(group, sphereGeo, mat, 0.66, 0.16, 0.04, 1.02, 0.56, 0.52);
    addPart(group, sphereGeo, mat, -1.52, 0.02, 0.02, 0.86, 0.46, 0.48);
    addPart(group, sphereGeo, mat, 1.56, 0.00, 0.02, 0.84, 0.44, 0.48);
  } else if (variant === 1) {
    // Plush dome marshmallow hill
    addPart(group, sphereGeo, mat, 0.0, -0.04, 0.0, 1.88, 0.56, 0.56);
    addPart(group, sphereGeo, mat, 0.12, 0.26, 0.04, 1.00, 0.66, 0.54);
    addPart(group, sphereGeo, mat, -0.92, 0.10, 0.02, 0.90, 0.52, 0.50);
    addPart(group, sphereGeo, mat, 1.06, 0.08, 0.02, 0.88, 0.48, 0.50);
  } else {
    // Wide serene twin-billow pillow
    addPart(group, sphereGeo, mat, 0.0, -0.05, 0.0, 2.18, 0.52, 0.54);
    addPart(group, sphereGeo, mat, -0.90, 0.16, 0.03, 0.98, 0.56, 0.52);
    addPart(group, sphereGeo, mat, 0.78, 0.20, 0.04, 1.08, 0.62, 0.54);
    addPart(group, sphereGeo, mat, -1.64, -0.02, 0.02, 0.78, 0.42, 0.46);
    addPart(group, sphereGeo, mat, 1.68, -0.02, 0.02, 0.76, 0.42, 0.46);
  }
  return group;
}

/**
 * Glossy sculpted toy/clay propeller airplane matching the hero's pink, gold,
 * cream, and deep-navy palette. Clean 3/4 view toward the camera.
 */
function createAirplane(primary: string, stripe: string, trim: string) {
  const body = new THREE.Group();
  const enamel = clayMat(primary, 0.30, 0.06);
  const creamMat = clayMat(PALETTE.cream, 0.38, 0.02, '#fff8f0', 0.08);
  const stripeMat = clayMat(stripe, 0.30, 0.08);
  const trimMat = clayMat(trim, 0.26, 0.12);
  const glassMat = clayMat(PALETTE.glass, 0.12, 0.20, '#74ccff', 0.20);
  const hiMat = basicMat(PALETTE.glassHi, 0.82);
  const navyMat = clayMat(PALETTE.navy, 0.34, 0.06);

  // Plump teardrop fuselage + cream belly + racing stripe
  addPart(body, sphereGeo, enamel, 0.15, 0.03, 0, 1.40, 0.56, 0.54);
  addPart(body, sphereGeo, creamMat, 0.26, -0.15, 0, 1.15, 0.39, 0.50);
  addPart(body, sphereGeo, stripeMat, 0.06, -0.02, 0, 1.26, 0.12, 0.55);

  // Rounded nose cowling
  addPart(body, sphereGeo, trimMat, 1.35, 0.02, 0, 0.28, 0.41, 0.41);

  // Tapered tail boom + rounded swept vertical fin + horizontal stabilizer
  const tailBoom = addPart(body, sphereGeo, enamel, -1.16, 0.14, 0, 0.90, 0.29, 0.27);
  tailBoom.rotation.z = -0.14;
  const tailFin = addPart(body, sphereGeo, enamel, -1.68, 0.48, 0, 0.27, 0.54, 0.11);
  tailFin.rotation.z = 0.34;
  const finTip = addPart(body, sphereGeo, stripeMat, -1.79, 0.76, 0, 0.15, 0.20, 0.09);
  finTip.rotation.z = 0.34;
  addPart(body, sphereGeo, creamMat, -1.62, 0.18, 0, 0.30, 0.08, 0.74);

  // Bubble cockpit canopy with crisp specular glint
  const canopy = addPart(body, sphereGeo, glassMat, 0.64, 0.40, 0, 0.60, 0.32, 0.43);
  canopy.rotation.z = -0.16;
  const glint = addPart(body, puffGeo, hiMat, 0.79, 0.52, 0.29, 0.19, 0.075, 0.05);
  glint.rotation.z = -0.24;

  // Wings, colored tips, framed porthole windows & cute wheels
  for (const side of [-1, 1]) {
    const wing = addPart(body, sphereGeo, enamel, 0.02, -0.12, side * 0.98, 0.54, 0.12, 1.08);
    wing.rotation.y = -side * 0.26;
    const tip = addPart(body, sphereGeo, trimMat, -0.14, -0.11, side * 1.78, 0.27, 0.10, 0.27);
    tip.rotation.y = -side * 0.26;

    for (const wx of [-0.54, -0.13, 0.28]) {
      const zFace = side * (0.50 - Math.abs(wx) * 0.05);
      addPart(body, sphereGeo, creamMat, wx, 0.16, zFace, 0.132, 0.136, 0.06);
      addPart(body, sphereGeo, navyMat, wx, 0.16, zFace + side * 0.015, 0.098, 0.102, 0.05);
      addPart(body, sphereGeo, hiMat, wx + 0.032, 0.19, zFace + side * 0.05, 0.028, 0.028, 0.012);
    }

    addPart(body, sphereGeo, navyMat, 0.42, -0.52, side * 0.29, 0.17, 0.17, 0.09);
    addPart(body, sphereGeo, stripeMat, 0.42, -0.52, side * 0.35, 0.08, 0.08, 0.04);
  }

  // Spinning glossy 2-blade propeller + soft blur disc
  const propeller = new THREE.Group();
  propeller.position.set(1.66, 0.02, 0);
  body.add(propeller);

  const blurDisc = new THREE.Mesh(discGeo, basicMat('#ffffff', 0.28));
  blurDisc.rotation.y = Math.PI / 2;
  blurDisc.scale.setScalar(0.88);
  propeller.add(blurDisc);

  addPart(propeller, sphereGeo, navyMat, 0, 0, 0, 0.062, 0.88, 0.125);
  addPart(propeller, sphereGeo, stripeMat, 0, 0.74, 0, 0.058, 0.16, 0.105);
  addPart(propeller, sphereGeo, stripeMat, 0, -0.74, 0, 0.058, 0.16, 0.105);
  addPart(propeller, sphereGeo, trimMat, 0.08, 0, 0, 0.22, 0.19, 0.19);

  body.rotation.order = 'ZXY';
  body.rotation.y = -0.22;
  body.rotation.x = 0.12;
  return { body, propeller };
}

/**
 * Cute chubby storybook clay bird with layered feather wings, crest tuft,
 * fanned tail, rosy cheeks, and sparkling glossy eyes.
 */
function createBird(bodyColor: string, accentColor: string, bellyColor = PALETTE.cream) {
  const body = new THREE.Group();
  const bodyMat = clayMat(bodyColor, 0.44, 0.02, '#fff8f2', 0.06);
  const bellyMat = clayMat(bellyColor, 0.50, 0.0, '#ffffff', 0.08);
  const accentMat = clayMat(accentColor, 0.36, 0.04);
  const beakMat = clayMat(PALETTE.beak, 0.30, 0.04);
  const eyeMat = clayMat(PALETTE.navy, 0.12, 0.14);
  const blushMat = clayMat(PALETTE.blush, 0.58, 0.0);
  const hiMat = basicMat('#ffffff', 0.96);

  addPart(body, sphereGeo, bodyMat, 0.0, 0.0, 0.0, 0.78, 0.58, 0.58);
  addPart(body, sphereGeo, bellyMat, 0.13, -0.15, 0.0, 0.60, 0.43, 0.52);
  addPart(body, sphereGeo, bodyMat, 0.45, 0.29, 0.0, 0.54, 0.52, 0.52);

  // Playful crown crest tufts
  const tuft1 = addPart(body, sphereGeo, accentMat, 0.33, 0.79, 0.0, 0.19, 0.11, 0.10);
  tuft1.rotation.z = 0.56;
  const tuft2 = addPart(body, sphereGeo, accentMat, 0.46, 0.81, 0.0, 0.15, 0.09, 0.09);
  tuft2.rotation.z = 0.18;

  // Two-part rounded beak
  const beakTop = addPart(body, sphereGeo, beakMat, 0.98, 0.25, 0.0, 0.27, 0.115, 0.18);
  beakTop.rotation.z = -0.12;
  const beakBot = addPart(body, sphereGeo, beakMat, 0.92, 0.15, 0.0, 0.19, 0.078, 0.14);
  beakBot.rotation.z = 0.16;

  // Fanned rounded tail feathers
  const tMid = addPart(body, sphereGeo, accentMat, -0.84, 0.18, 0.0, 0.44, 0.125, 0.16);
  tMid.rotation.z = -0.34;
  const tLeft = addPart(body, sphereGeo, bodyMat, -0.80, 0.14, 0.17, 0.38, 0.105, 0.14);
  tLeft.rotation.z = -0.26;
  tLeft.rotation.y = 0.28;
  const tRight = addPart(body, sphereGeo, bodyMat, -0.80, 0.14, -0.17, 0.38, 0.105, 0.14);
  tRight.rotation.z = -0.26;
  tRight.rotation.y = -0.28;

  const wings = [-1, 1].map(side => {
    addPart(body, sphereGeo, eyeMat, 0.67, 0.41, side * 0.435, 0.10, 0.112, 0.068);
    addPart(body, sphereGeo, hiMat, 0.71, 0.46, side * 0.485, 0.038, 0.038, 0.02);
    addPart(body, sphereGeo, blushMat, 0.57, 0.19, side * 0.48, 0.13, 0.072, 0.044);

    const wing = new THREE.Group();
    wing.position.set(-0.10, 0.09, side * 0.46);
    body.add(wing);
    const wMain = addPart(wing, sphereGeo, accentMat, -0.14, 0.26, side * 0.08, 0.34, 0.54, 0.13);
    wMain.rotation.z = 0.56;
    const wSub = addPart(wing, sphereGeo, bodyMat, -0.31, 0.17, side * 0.04, 0.25, 0.42, 0.11);
    wSub.rotation.z = 0.72;
    const wTip = addPart(wing, sphereGeo, bellyMat, -0.02, 0.43, side * 0.10, 0.19, 0.23, 0.10);
    wTip.rotation.z = 0.38;
    return wing;
  });

  body.rotation.order = 'ZXY';
  body.rotation.y = -0.16;
  body.rotation.x = 0.07;
  return { body, wings };
}

function wrap(value: number, span: number): number {
  return ((value % span) + span) % span;
}

/**
 * Natural glide-and-flap rhythm: several smooth beats followed by a serene brief glide.
 */
function flapWave(time: number, freq: number, phase: number): number {
  const s = time * freq + phase;
  const cycle = Math.sin(s * 0.22);
  const beatAmp = 0.30 + 0.70 * THREE.MathUtils.smoothstep(cycle, -0.35, 0.45);
  return 0.34 + 0.72 * beatAmp * Math.sin(s);
}

interface CloudInstance {
  group: THREE.Group;
  start: number;
  yOffset: number;
  z: number;
  scaleMul: number;
  speed: number;
  bobAmp: number;
  bobFreq: number;
  phase: number;
  flip: 1 | -1;
}

interface VaporSprite {
  mesh: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  u: number;
}

export function mountSky(host: HTMLElement) {
  const projects = host.classList.contains('cloud-transition--projects');
  const compact = host.classList.contains('cloud-transition--short');
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.8));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  host.append(renderer.domElement);

  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 4000);
  camera.position.z = 2000;
  const scene = new THREE.Scene();

  // Warm sunlit key + cool sky bounce + soft pastel rim (for glossy toy planes & plump birds)
  const sun = new THREE.DirectionalLight('#fff6e8', 1.82);
  sun.position.set(-4, 8, 6);
  const rim = new THREE.DirectionalLight('#ffe4f0', 0.68);
  rim.position.set(5, 3, -4);
  const hemi = new THREE.HemisphereLight('#ffffff', '#b8dcff', 1.95);
  scene.add(sun, hemi, rim);

  // Seamless silky marshmallow cloud materials with gentle sky-blue contrast for depth
  const backBankMat = createCloudMaterial('#fdfeff', '#e5f3ff', '#b7dcff', '#ffffff', 1.0);
  const frontBankMat = createCloudMaterial('#ffffff', '#f6fbff', '#c6e4ff', '#ffffff', 1.0);
  const distantWispMat = createCloudMaterial('#edf8ff', '#d4edff', '#b2dcff', '#f7fcff', 1.0);
  const cornerPuffMat = createCloudMaterial('#ffffff', '#eff8ff', '#c9e6ff', '#ffffff', 1.0);

  const clouds: CloudInstance[] = [];

  // Layer 1: Broad rolling seamless back bank — uniform drift locks overlap permanently so zero gap
  // ever exposes the hero's flat cut-off chest edge on any screen width (320px -> 3840px).
  const backCount = 14;
  for (let i = 0; i < backCount; i++) {
    const variant = (i % 3) as 0 | 1 | 2;
    const flip: 1 | -1 = i % 2 === 0 ? 1 : -1;
    const group = createCloud(variant, backBankMat);
    scene.add(group);
    clouds.push({
      group,
      start: i / backCount,
      yOffset: 4 + Math.sin(i * 1.6) * 5.5,
      z: -420 + (i % 3) * 14,
      scaleMul: 1.02 + (i % 3) * 0.08,
      speed: 7.0,
      bobAmp: 2.0,
      bobFreq: 0.34 + (i % 3) * 0.08,
      phase: i * 1.1,
      flip,
    });
  }

  // Layer 2: Sculpted plush front hero clouds gliding slightly lower & faster for crisp 3D depth
  const frontCount = 7;
  for (let i = 0; i < frontCount; i++) {
    const variant = ((i + 1) % 3) as 0 | 1 | 2;
    const flip: 1 | -1 = i % 2 === 0 ? -1 : 1;
    const group = createCloud(variant, frontBankMat);
    scene.add(group);
    clouds.push({
      group,
      start: (i + (projects ? 0.87 : 0.32)) / frontCount,
      yOffset: 22 + (i % 2 === 0 ? -4 : 6),
      z: -240 + (i % 3) * 32,
      scaleMul: 0.92 + (i % 3) * 0.10,
      speed: 12.2 + (i % 3) * 2.2,
      bobAmp: 3.2,
      bobFreq: 0.42 + (i % 4) * 0.09,
      phase: i * 1.65 + 0.5,
      flip,
    });
  }

  // Layer 3: Soft translucent distant sky clouds floating lazily down in the blue sky corridor
  const wisps: CloudInstance[] = [];
  type CloudSpec = [number, number, number, number, 0 | 1 | 2, 1 | -1];
  const wispSpecs: CloudSpec[] = projects ? [
    [0.09, 0.56, 0.77, 8, 1, -1],
    [0.38, 0.76, 0.65, 9, 2,  1],
    [0.70, 0.68, 1.04, 7, 0, -1],
    [0.94, 0.51, 0.63, 8, 2,  1],
  ] : [
    [0.18, 0.62, 0.88, 9.5, 2,  1],
    [0.54, 0.72, 0.74, 7.2, 0, -1],
    [0.82, 0.58, 0.94, 8.8, 1,  1],
  ];
  wispSpecs.forEach(([start, yFrac, scaleMul, speed, variant, flip], i) => {
    const group = createCloud(variant, distantWispMat);
    scene.add(group);
    wisps.push({
      group,
      start,
      yOffset: yFrac, // stored as fraction of strip height for sky wisps
      z: -520 + i * 12,
      scaleMul,
      speed,
      bobAmp: 4.5,
      bobFreq: 0.30 + i * 0.08,
      phase: i * 2.1,
      flip,
    });
  });

  // Layer 4: Subtle lower foreground cloud tufts softly grounding the bottom corners
  const fgClouds: CloudInstance[] = [];
  const fgSpecs: CloudSpec[] = projects ? [
    [0.17, 1.01, 0.92, 14, 0, -1],
    [0.54, 1.04, 0.72, 18, 1,  1],
    [0.76, 1.03, 0.85, 16, 2, -1],
    [0.90, 1.01, 0.66, 15, 1,  1],
  ] : [
    [0.08, 1.03, 0.72, 15.5, 2,  1],
    [0.44, 1.06, 0.64, 18.0, 0, -1],
    [0.84, 1.02, 0.76, 14.5, 1,  1],
  ];
  fgSpecs.forEach(([start, yFrac, scaleMul, speed, variant, flip], i) => {
    const group = createCloud(variant, cornerPuffMat);
    scene.add(group);
    fgClouds.push({
      group,
      start,
      yOffset: yFrac,
      z: 490,
      scaleMul,
      speed,
      bobAmp: 3.0,
      bobFreq: 0.45 + i * 0.09,
      phase: i * 1.9,
      flip,
    });
  });

  // Two prominent, glossy hero-matched toy airplanes
  const pinkPlane = createAirplane(PALETTE.heroPink, PALETTE.heroGold, PALETTE.heroGoldDeep);
  const goldPlane = createAirplane(PALETTE.heroGold, PALETTE.skyAccent, PALETTE.heroPinkSoft);
  scene.add(pinkPlane.body, goldPlane.body);

  // Dreamy feathered radial vapor puffs trailing & dissolving softly behind both airplanes
  const vaporTex = createVaporTexture();
  function makeTrail(count: number): VaporSprite[] {
    return Array.from({ length: count }, (_, i) => {
      const u = i / Math.max(count - 1, 1);
      const mat = new THREE.MeshBasicMaterial({
        map: vaporTex,
        transparent: true,
        depthWrite: false,
        opacity: 0.78 * Math.pow(1 - u, 1.15),
      });
      const mesh = new THREE.Mesh(planeGeo, mat);
      scene.add(mesh);
      return { mesh, u };
    });
  }
  const pinkTrail = makeTrail(16);
  const goldTrail = makeTrail(10);

  // Three larger, super-expressive storybook birds
  const birdModels = [
    createBird(PALETTE.birdCream, PALETTE.heroGold),
    createBird(PALETTE.birdPeach, PALETTE.heroPinkSoft),
    createBird(PALETTE.birdSky, PALETTE.heroGold),
  ];
  scene.add(...birdModels.map(b => b.body));

  const birdSpecs = [
    { start: 0.16, yFrac: 0.67, z: 420, sizeMul: 0.50, speed: 52, dir:  1 as const, bobAmp: 0.036, bobFreq: 1.48, flapFreq: 9.8,  phase: 0.0 },
    { start: 0.22, yFrac: 0.79, z: 360, sizeMul: 0.40, speed: 46, dir:  1 as const, bobAmp: 0.032, bobFreq: 1.32, flapFreq: 11.2, phase: 1.7 },
    { start: 0.68, yFrac: 0.57, z: 300, sizeMul: 0.36, speed: 58, dir: -1 as const, bobAmp: 0.028, bobFreq: 1.66, flapFreq: 12.2, phase: 3.1 },
  ];

  // Swap the planes' altitudes and stagger the birds across the open sky.
  const pinkLane = projects ? 0.54 : 0.77;
  const goldLane = projects ? 0.79 : 0.53;
  if (projects) {
    const positions = [[0.43, 0.68], [0.35, 0.56], [0.14, 0.80]];
    birdSpecs.forEach((bird, i) => {
      [bird.start, bird.yFrac] = positions[i];
    });
  }

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0;
  let height = 0;
  let overlapPx = 62;
  let elapsed = 0;
  let lastNow = performance.now();
  let frame = 0;

  function place(model: THREE.Group, xPx: number, yPx: number, z: number, scale: number, dir = 1) {
    model.position.set(xPx, -yPx, z);
    model.scale.set(dir * scale, scale, scale);
  }

  function renderAt(t: number) {
    if (!width || !height) return;

    // Sized so rounded marshmallow arches crest clearly at yPx ≈ 14–28 (NEVER clipped at top),
    // valleys stay safely above the flat chest seam (yPx < overlapPx), and sky below stays lush!
    const cloudBase = Math.min(Math.max(overlapPx * 0.84, 38), 58);
    const planeSize = Math.min(height * 0.145, Math.max(20, width * 0.048));

    // Update silky vertical shader ranges for distinct back/front marshmallow depth
    const backCenterY = -(overlapPx + 4);
    backBankMat.uniforms.uYBot.value = backCenterY - cloudBase * 0.58;
    backBankMat.uniforms.uYTop.value = backCenterY + cloudBase * 0.96;

    const frontCenterY = -(overlapPx + 22);
    frontBankMat.uniforms.uYBot.value = frontCenterY - cloudBase * 0.56;
    frontBankMat.uniforms.uYTop.value = frontCenterY + cloudBase * 0.90;

    distantWispMat.uniforms.uYBot.value = -height * 0.85;
    distantWispMat.uniforms.uYTop.value = -height * 0.44;

    cornerPuffMat.uniforms.uYBot.value = -height * 1.12;
    cornerPuffMat.uniforms.uYTop.value = -height * 0.84;

    // Layers 1 & 2: Seamless overlapping rolling cloud bank hugging the cut-off chest
    for (const c of clouds) {
      const scale = cloudBase * c.scaleMul;
      const margin = scale * 2.4;
      const span = Math.max(width, 1180) + margin * 2;
      const xPx = -margin + wrap(c.start * span + t * c.speed, span);
      const yPx = overlapPx + c.yOffset + c.bobAmp * Math.sin(t * c.bobFreq + c.phase);
      place(c.group, xPx, yPx, c.z, scale, c.flip);
    }

    // Layer 3: Soft distant translucent sky wisps drifting lazily behind planes/birds
    for (const w of wisps) {
      const scale = cloudBase * w.scaleMul;
      const margin = scale * 2.2;
      const span = width + margin * 2;
      const xPx = -margin + wrap(w.start * span + t * w.speed, span);
      const yPx = height * w.yOffset + w.bobAmp * Math.sin(t * w.bobFreq + w.phase);
      place(w.group, xPx, yPx, w.z, scale, w.flip);
    }

    // Pink hero airplane cruising left -> right with airy dissolving vapor puffs
    const pinkSpeed = 42;
    const pinkLag = 0.24;
    const pinkMarginLeft = planeSize * 2.8;
    const pinkMarginRight = planeSize * 3.0 + (pinkTrail.length - 1) * pinkLag * pinkSpeed;
    const pinkSpan = width + pinkMarginLeft + pinkMarginRight;
    const pinkBob = (time: number) =>
      height * (pinkLane + 0.036 * Math.sin(time * 1.05) + 0.014 * Math.sin(time * 0.48 + 1.1));
    const pinkStart = projects ? pinkMarginLeft + width * 0.65 : 0.32 * pinkSpan;
    const pinkX = -pinkMarginLeft + wrap(pinkStart + t * pinkSpeed, pinkSpan);
    const pinkY = pinkBob(t);
    const pinkSlope = (pinkBob(t + 0.06) - pinkBob(t - 0.06)) / (0.12 * pinkSpeed);
    place(pinkPlane.body, pinkX, pinkY, 260, planeSize, 1);
    pinkPlane.body.rotation.z = Math.atan(-pinkSlope) * 0.9;
    pinkPlane.propeller.rotation.x = t * 22;

    for (const { mesh, u } of pinkTrail) {
      const lagTime = u * (pinkTrail.length - 1) * pinkLag;
      const driftY = Math.sin(u * 4.5 - t * 2.0) * planeSize * 0.16 * u;
      const puffX = pinkX - planeSize * 2.35 - lagTime * pinkSpeed;
      const puffY = pinkBob(t - lagTime) + driftY - u * planeSize * 0.12;
      const sz = planeSize * (0.58 + u * 1.15);
      mesh.position.set(puffX, -puffY, 200 - u * 4);
      mesh.scale.set(sz * 1.12, sz, 1);
      mesh.material.opacity = 0.72 * Math.pow(1 - u, 1.25) * (0.88 + 0.12 * Math.sin(t * 2.4 + u * 8.0));
    }

    // Smaller sunny-gold airplane gliding right -> left
    const goldSize = planeSize * 0.66;
    const goldSpeed = 30;
    const goldLag = 0.24;
    const goldMarginRight = goldSize * 2.8;
    const goldMarginLeft = goldSize * 3.0 + (goldTrail.length - 1) * goldLag * goldSpeed;
    const goldSpan = width + goldMarginLeft + goldMarginRight;
    const goldBob = (time: number) =>
      height * (goldLane + 0.028 * Math.sin(time * 0.88 + 2.2));
    const goldStart = projects ? goldMarginRight + width * 0.52 : 0.28 * goldSpan;
    const goldX = width + goldMarginRight - wrap(goldStart + t * goldSpeed, goldSpan);
    const goldY = goldBob(t);
    const goldSlope = (goldBob(t + 0.06) - goldBob(t - 0.06)) / (0.12 * goldSpeed);
    place(goldPlane.body, goldX, goldY, 150, goldSize, -1);
    goldPlane.body.rotation.z = Math.atan(goldSlope) * 0.9;
    goldPlane.propeller.rotation.x = -t * 26;

    for (const { mesh, u } of goldTrail) {
      const lagTime = u * (goldTrail.length - 1) * goldLag;
      const puffX = goldX + goldSize * 2.35 + lagTime * goldSpeed;
      const puffY = goldBob(t - lagTime) - u * goldSize * 0.10;
      const sz = goldSize * (0.52 + u * 0.95);
      mesh.position.set(puffX, -puffY, 120 - u * 4);
      mesh.scale.set(sz * 1.1, sz, 1);
      mesh.material.opacity = 0.48 * Math.pow(1 - u, 1.3);
    }

    // Three expressive larger birds flapping & gliding seamlessly
    birdModels.forEach(({ body, wings }, i) => {
      const s = birdSpecs[i];
      const bSize = planeSize * s.sizeMul;
      const margin = bSize * 2.6;
      const span = width + margin * 2;
      const traveled = wrap(s.start * span + t * s.speed, span);
      const xPx = s.dir === 1 ? -margin + traveled : width + margin - traveled;
      // Ease the flock into the gap between the planes as they pass.
      const distance = Math.min(Math.abs(xPx - pinkX), Math.abs(xPx - goldX));
      const clearance = THREE.MathUtils.smoothstep(distance, planeSize * 2.6, planeSize * 5);
      const flight = s.yFrac + s.bobAmp * Math.sin(t * s.bobFreq + s.phase);
      const corridor = projects ? 0.69 : 0.63;
      const yPx = height * THREE.MathUtils.lerp(corridor + (i - 1) * .022, flight, clearance);
      const slope = (s.bobAmp * s.bobFreq * Math.cos(t * s.bobFreq + s.phase) * height) / s.speed;
      place(body, xPx, yPx, s.z, bSize, s.dir);
      body.rotation.z = s.dir * Math.atan(-slope) * 0.5;
      const flap = flapWave(t, s.flapFreq, s.phase);
      wings.forEach((wing, j) => {
        wing.rotation.x = (j ? 1 : -1) * flap;
      });
    });

    // Layer 4: Subtle lower foreground clouds softly anchoring the bottom edge
    for (const f of fgClouds) {
      const scale = cloudBase * f.scaleMul;
      const margin = scale * 2.25;
      const span = width + margin * 2;
      const xPx = -margin + wrap(f.start * span + t * f.speed, span);
      const yPx = height * f.yOffset + f.bobAmp * Math.sin(t * f.bobFreq + f.phase);
      place(f.group, xPx, yPx, f.z, scale, f.flip);
    }

    renderer.render(scene, camera);
  }

  let visible = false;
  function tick(now: number) {
    elapsed += THREE.MathUtils.clamp((now - lastNow) * .001, 0, .05);
    lastNow = now;
    renderAt(elapsed);
    frame = requestAnimationFrame(tick);
  }

  function start() {
    cancelAnimationFrame(frame);
    if (!visible) return;
    lastNow = performance.now();
    if (reduced.matches) renderAt(0);
    else frame = requestAnimationFrame(tick);
  }

  new IntersectionObserver(([entry]) => {
    visible = entry.isIntersecting;
    start();
  }, { rootMargin: '40px' }).observe(host);

  new ResizeObserver(() => {
    const { clientWidth, clientHeight } = renderer.domElement;
    // Show a wider stretch of the same sky in the half-height divider.
    // Only the camera uses scene units. Keep the drawing buffer at display size.
    const unitsPerPixel = compact ? 2 : 1;
    width = clientWidth * unitsPerPixel;
    height = clientHeight * unitsPerPixel;
    overlapPx = compact || projects ? height * 0.25 : Math.max(0, -parseFloat(getComputedStyle(host).marginTop));
    camera.right = width;
    camera.bottom = -height;
    camera.updateProjectionMatrix();
    renderer.setSize(clientWidth, clientHeight, false);
    renderAt(reduced.matches ? 0 : elapsed);
  }).observe(host);

  reduced.addEventListener('change', start);
}
