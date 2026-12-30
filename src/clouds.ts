import * as THREE from 'three';

const sphere = new THREE.SphereGeometry(1, 28, 18);
const materials = new Map<string, THREE.MeshStandardMaterial>();
const cream = '#fffdf6';
const gold = '#ffb431';
const ink = '#283254';

function oval(parent: THREE.Object3D, color: string, x: number, y: number, z: number,
              width: number, height: number, depth: number) {
  let material = materials.get(color);
  if (!material) {
    material = new THREE.MeshStandardMaterial({ color, roughness: 0.74 });
    materials.set(color, material);
  }
  const mesh = new THREE.Mesh(sphere, material);
  mesh.scale.set(width, height, depth);
  mesh.position.set(x, y, z);
  parent.add(mesh);
  return mesh;
}

function cloud() {
  const group = new THREE.Group();
  oval(group, cream, 0, 0, 0, 1.65, .48, .67);
  oval(group, cream, -.27, .32, .02, .78, .82, .73);
  oval(group, cream, .58, .23, .04, .65, .64, .63);
  oval(group, cream, -1, .1, .06, .57, .54, .55);
  oval(group, cream, 1.18, .03, .05, .52, .43, .52);
  oval(group, cream, .19, -.01, .31, .68, .51, .56);
  return group;
}

function airplane(color: string) {
  const body = new THREE.Group();
  oval(body, color, 0, 0, 0, 1.18, .46, .46);
  oval(body, color, -1.23, .11, 0, .72, .22, .22).rotation.z = -.14;
  oval(body, color, -1.64, .36, 0, .21, .46, .11).rotation.z = .36;
  oval(body, cream, -1.53, .16, 0, .25, .08, .7);
  oval(body, cream, .32, .03, 0, 1.18, .53, .51);
  oval(body, '#4585b3', .77, .33, 0, .5, .26, .42).rotation.z = -.19;
  for (const side of [-1, 1]) {
    for (const x of [-.54, -.19, .16]) {
      oval(body, ink, x, .14, side * .451, .108, .115, .066);
    }
    oval(body, color, -.22, -.16, side * .92, .45, .12, 1.06).rotation.y = -side * .32;
  }
  oval(body, color, 1.22, 0, 0, .27, .4, .4);
  const propeller = new THREE.Group();
  propeller.position.x = 1.52;
  body.add(propeller);
  oval(propeller, ink, 0, 0, 0, .068, .89, .115);
  oval(propeller, gold, .05, 0, 0, .19, .17, .17);
  body.rotation.order = 'ZXY';
  body.rotation.y = -.41;
  body.rotation.x = .4;
  return { body, propeller };
}

function bird() {
  const body = new THREE.Group();
  oval(body, '#fff4cb', 0, 0, 0, .69, .52, .52);
  oval(body, '#fff4cb', .37, .21, 0, .48, .49, .48);
  oval(body, gold, .85, .15, 0, .24, .105, .17);
  oval(body, gold, -.65, .12, 0, .37, .105, .16).rotation.z = -.35;
  const wings = [-1, 1].map(side => {
    oval(body, ink, .56, .32, side * .427, .066, .082, .049);
    oval(body, '#ff9c8f', .42, .15, side * .469, .1, .054, .034);
    const wing = new THREE.Group();
    wing.position.set(-.21, .04, side * .4);
    body.add(wing);
    oval(wing, gold, -.17, .29, .08 * side, .26, .49, .14).rotation.z = .55;
    return wing;
  });
  return { body, wings };
}

export function mountSky(host: HTMLElement) {
  const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.6));
  host.append(renderer.domElement);
  const camera = new THREE.OrthographicCamera(0, 1, 0, -1, 1, 4000);
  camera.position.z = 2000;
  const scene = new THREE.Scene();
  const sun = new THREE.DirectionalLight('#fff1dd', 1.88);
  sun.position.set(-4, 7, 3);
  scene.add(sun, new THREE.HemisphereLight('#ffffff', '#b8d3ff', 2.05));

  const pink = airplane('#ff537e');
  const yellow = airplane(gold);
  const flock = [bird(), bird(), bird()];
  scene.add(pink.body, yellow.body, ...flock.map(b => b.body));

  // Normalized anchors, radius in scene units, and horizontal travel.
  const puffs = [
    [-.02,.23, .134, .08], [.24,.23,.116,-.04], [.49,.25,.12,.04],
    [.73,.22,.112,-.06], [.98,.2,.15,.05],
    [.12,.46,.055,-.13], [.96,.42,.081,.09], [.34,.7,.04,.16],
    [-.04,.76,.124,.07], [.89,.75,.059,-.08],
    [.05,1,.17,-.08], [.34,1.04,.135,.06], [.62,1.05,.14,-.07], [.95,1,.184,.04],
  ].map(([x,y,r,dx], i) => {
    const group = cloud();
    scene.add(group);
    return { group, x, y, r, dx, i };
  });

  // A loop of small vapor puffs follows the lead aircraft.
  const trail = Array.from({ length: 39 }, (_, i) => {
    const puff = oval(scene, cream, 0, 0, 0, 1, 1, 1);
    const u = i / 38;
    const angle = u * Math.PI * 2;
    return { puff, u, x: 4.8*u + 1.16*Math.sin(angle), y: .58*Math.cos(angle) };
  });

  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  let width = 0, height = 0, frame = 0;
  function draw() {
    frame = 0;
    if (!width || !height) return;
    const rect = host.getBoundingClientRect();
    if (!reduced.matches && (rect.top > innerHeight + height / 6 || rect.bottom < 0)) return;
    const progress = (innerHeight - rect.top) / Math.min(innerHeight, rect.height);
    const t = reduced.matches ? 1 : THREE.MathUtils.clamp(progress, 0, 1);
    const unit = Math.min(height, width * 1.1);
    const planeSize = Math.min(height * .106, width * .126);
    function place(model: THREE.Group, x: number, y: number, z: number, scale: number, direction = 1) {
      model.position.set(x * width, -y * height, z);
      model.scale.set(direction * scale, scale, scale);
    }

    for (const { group, x, y, r, dx, i } of puffs) {
      const bank = i < 5;
      const drift = bank ? 0 : .08 * Math.sin(t * 2 + i) * (1-t);
      const radius = bank || y >= 1 ? Math.max(width * .123, r * unit) : r * unit;
      place(group, x + dx * (t-1), y + drift, -470 + i % 3 * 176, radius, i % 2 ? -1 : 1);
      if (bank) {
        // Keep the top edge clear of the hero text, even on wide screens.
        group.scale.y = Math.min(height * (y - .146), width * .17);
        group.position.y = -height / 6 - group.scale.y * (.46 - .12*t);
      } else if (y >= 1) {
        group.scale.y = Math.min(height * r, width * .16);
        group.position.y = -height - group.scale.y * (y - 1) * 4;
      }
    }
    place(pink.body, .03 + .55*t, .65 - .145*t, 350, planeSize);
    pink.body.rotation.z = .19 + .08 * Math.sin(t*6);
    pink.propeller.rotation.x = t * 27;
    for (const { puff, u, x, y } of trail) {
      puff.position.set(
        pink.body.position.x - (2.24 + x) * planeSize,
        pink.body.position.y + (y - .68) * planeSize, 0
      );
      puff.scale.setScalar(planeSize * (.043 - .024*u));
    }
    place(yellow.body, 1.04 - .38*t, .86 - .075*t, 200, planeSize * .48, -1);
    yellow.body.rotation.z = .13;
    yellow.propeller.rotation.x = -t * 36;

    flock.forEach(({ body, wings }, i) => {
      const x = [.14,.215,.79][i];
      const y = [.7,.65,.34][i];
      place(body, x + (t-1) * (i === 2 ? -.35 : .31), y + .03*Math.sin(t*6+i), 500, planeSize * [.39,.32,.28][i], i === 2 ? -1 : 1);
      wings.forEach((wing, j) => wing.rotation.x = (j ? 1 : -1) * (.68 + .61*Math.sin(21*t+i)));
    });
    renderer.render(scene, camera);
  }

  function schedule() {
    if (!frame) frame = requestAnimationFrame(draw);
  }
  new ResizeObserver(() => {
    width = renderer.domElement.clientWidth;
    height = renderer.domElement.clientHeight;
    camera.right = width;
    camera.bottom = -height;
    camera.updateProjectionMatrix();
    renderer.setSize(width, height, false);
    schedule();
  }).observe(host);
  window.addEventListener('scroll', () => {
    if (!reduced.matches) schedule();
  }, { passive: true });
  reduced.addEventListener('change', schedule);
}
