// script.js — builds the 3D scenes with Three.js and connects them to the page.
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OBJECTS } from './data.js';

// ---------- 1. Basic setup: renderer, scene, camera, controls ----------
const viewer = document.getElementById('viewer');
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
viewer.appendChild(renderer.domElement);

const scene = new THREE.Scene();
scene.background = new THREE.Color(0x000000);          // pitch-black space

const camera = new THREE.PerspectiveCamera(50, 1, 0.1, 2000);
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;                          // smooth camera movement
controls.autoRotate = true;
controls.autoRotateSpeed = 0.6;

// Bloom makes bright things glow
const composer = new EffectComposer(renderer);
composer.addPass(new RenderPass(scene, camera));
const bloom = new UnrealBloomPass(new THREE.Vector2(1, 1), 0.75, 0.5, 0.3);   // strength, size, brightness cutoff
composer.addPass(bloom);

const HIGHLIGHT = new THREE.Color(0x4dd9ff);           // color used to highlight a selected part

// ---------- 2. Helper functions ----------

// A soft round glow image, drawn on a canvas
function glowTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(64, 64, 0, 64, 64, 64);
  g.addColorStop(0, 'rgba(255,255,255,1)');
  g.addColorStop(0.3, 'rgba(255,255,255,0.4)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(canvas);
}
const GLOW = glowTexture();

// A glowing halo that always faces the camera
function makeGlow(color, size) {
  const material = new THREE.SpriteMaterial({ map: GLOW, color, blending: THREE.AdditiveBlending, depthWrite: false });
  const sprite = new THREE.Sprite(material);
  sprite.scale.set(size, size, 1);
  return sprite;
}

// A ring-shaped image with hot inner colors fading outward, plus streaks of gas
function diskTexture(inner, middle, outer) {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const g = ctx.createRadialGradient(256, 256, 0, 256, 256, 256);
  g.addColorStop(0.28, 'rgba(0,0,0,0)');
  g.addColorStop(0.32, inner);
  g.addColorStop(0.55, middle);
  g.addColorStop(0.85, outer);
  g.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 512, 512);
  // streaks: random partial circles
  for (let i = 0; i < 160; i++) {
    const r = 90 + Math.random() * 160;
    const start = Math.random() * Math.PI * 2;
    ctx.strokeStyle = `rgba(0,0,0,${0.15 + Math.random() * 0.3})`;
    ctx.lineWidth = 1 + Math.random() * 3;
    ctx.beginPath();
    ctx.arc(256, 256, r, start, start + 0.5 + Math.random() * 1.5);
    ctx.stroke();
  }
  return new THREE.CanvasTexture(canvas);
}

// A flat glowing ring (used for disks and bent light)
function makeRing(innerRadius, outerRadius, texture) {
  const geometry = new THREE.RingGeometry(innerRadius, outerRadius, 128);
  const material = new THREE.MeshBasicMaterial({
    map: texture, side: THREE.DoubleSide, transparent: true,
    blending: THREE.AdditiveBlending, depthWrite: false,
  });
  return new THREE.Mesh(geometry, material);
}

// A star surface: a base color with random darker and lighter spots
function surfaceTexture(base, spots) {
  const canvas = document.createElement('canvas');
  canvas.width = 256; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = base;
  ctx.fillRect(0, 0, 256, 128);
  for (let i = 0; i < 400; i++) {
    ctx.fillStyle = spots;
    ctx.globalAlpha = Math.random() * 0.35;
    ctx.beginPath();
    ctx.arc(Math.random() * 256, Math.random() * 128, 1 + Math.random() * 6, 0, Math.PI * 2);
    ctx.fill();
  }
  return new THREE.CanvasTexture(canvas);
}

// Magnetic field loops shaped like a bar magnet's field (r = L·sin²θ)
function makeFieldLines(color, sizes) {
  const group = new THREE.Group();
  for (const L of sizes) {
    const points = [];
    for (let t = 0.2; t <= Math.PI - 0.2; t += 0.05) {
      const r = L * Math.sin(t) ** 2;
      points.push(new THREE.Vector3(r * Math.sin(t), r * Math.cos(t), 0));
    }
    const geometry = new THREE.BufferGeometry().setFromPoints(points);
    for (let i = 0; i < 6; i++) {                       // copy each loop 6 times around the axis
      const line = new THREE.Line(geometry, new THREE.LineBasicMaterial({ color, transparent: true, opacity: 0.7 }));
      line.rotation.y = (i / 6) * Math.PI * 2;
      group.add(line);
    }
  }
  return group;
}

// A cone of light (pulsar beams and quasar jets) that fades toward its end
function makeBeam(length, width, color) {
  const canvas = document.createElement('canvas');
  canvas.width = 4; canvas.height = 128;
  const ctx = canvas.getContext('2d');
  const g = ctx.createLinearGradient(0, 0, 0, 128);
  g.addColorStop(0, 'rgba(255,255,255,1)');            // bright at the star...
  g.addColorStop(1, 'rgba(255,255,255,0)');            // ...fading out at the far end
  ctx.fillStyle = g;
  ctx.fillRect(0, 0, 4, 128);
  const geometry = new THREE.ConeGeometry(width, length, 32, 1, true);
  geometry.translate(0, -length / 2, 0);                // move the tip of the cone to the center
  geometry.rotateX(Math.PI);                            // point it upward
  const material = new THREE.MeshBasicMaterial({
    map: new THREE.CanvasTexture(canvas), color, transparent: true, opacity: 0.8,
    side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false,
  });
  return new THREE.Mesh(geometry, material);
}

// ---------- 3. Background stars in their real colors ----------
// Real stars range from blue-white (hottest) through white and yellow to orange (coolest).
// Most stars we see look white, so white-ish colors appear most often in this list.
function makeStars() {
  const palette = [
    0x9bb0ff, 0xaabfff,                    // hot blue-white stars (like Rigel)
    0xcad7ff, 0xf8f7ff, 0xf8f7ff, 0xffffff, // white stars (like Sirius)
    0xfff4ea, 0xfff4ea,                    // yellow-white stars (like the Sun)
    0xffd2a1,                              // orange stars (like Arcturus)
    0xffcc6f,                              // cool orange-red stars (like Betelgeuse)
  ];
  const positions = [], colors = [];
  const color = new THREE.Color();
  for (let i = 0; i < 4000; i++) {
    const v = new THREE.Vector3().randomDirection().multiplyScalar(500 + Math.random() * 300);
    positions.push(v.x, v.y, v.z);
    color.set(palette[Math.floor(Math.random() * palette.length)]);
    color.multiplyScalar(0.3 + Math.random() * 0.7);   // some stars are dimmer than others
    colors.push(color.r, color.g, color.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  return new THREE.Points(geometry, new THREE.PointsMaterial({ size: 2.2, vertexColors: true }));
}
scene.add(makeStars());

// ---------- 4. Builders: one function per object ----------
// Each returns { group, parts, update(time) }. "parts" connects data.js to the 3D pieces.
// labelAt is where that part's label points, measured from the center of the object.
// follow: true measures it from the part itself instead, so the label moves with that part.

function buildBlackHole() {
  const group = new THREE.Group();
  const horizon = new THREE.Mesh(new THREE.SphereGeometry(1.5, 64, 32), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const disk = makeRing(2.4, 8, diskTexture('rgba(255,236,200,0.9)', 'rgba(255,140,40,0.7)', 'rgba(120,30,5,0.5)'));
  disk.rotation.x = -Math.PI / 2 + 0.08;                // lay it flat, slightly tilted
  // Bent light: a copy of the disk that always faces the camera, like light bent over the top
  const lensing = makeRing(1.9, 4.5, diskTexture('rgba(255,220,170,0.8)', 'rgba(255,130,40,0.6)', 'rgba(90,25,2,0.4)'));
  lensing.material.opacity = 0.7;
  const photonRing = makeRing(1.55, 1.75, null);
  photonRing.material.color.set(0xffe9c4);
  group.add(lensing, photonRing, horizon, disk);
  return {
    group,
    parts: {
      horizon: { object: horizon, labelAt: [0, 0, 0] },
      photonRing: { object: photonRing, labelAt: [-1.2, 1.2, 0], follow: true },
      disk: { object: disk, labelAt: [7, 0, 0] },
      lensing: { object: lensing, labelAt: [0, 3.6, 0], follow: true },
    },
    update(time) {
      disk.rotation.z = time * 0.3;                       // spin the disk
      lensing.quaternion.copy(camera.quaternion);         // keep facing the camera
      photonRing.quaternion.copy(camera.quaternion);
    },
  };
}

function buildQuasar() {
  const group = new THREE.Group();
  const core = new THREE.Mesh(new THREE.SphereGeometry(1.5, 48, 24), new THREE.MeshBasicMaterial({ color: 0x000000 }));
  const disk = makeRing(2.2, 12, diskTexture('#ffffff', '#9fc4ff', '#3a3aa8'));
  disk.rotation.x = -Math.PI / 2;
  const jets = new THREE.Group();
  const jetUp = makeBeam(40, 2.2, 0x7fa8ff);
  const jetDown = makeBeam(40, 2.2, 0x7fa8ff);
  jetDown.rotation.x = Math.PI;
  jets.add(jetUp, jetDown);
  const torus = new THREE.Mesh(
    new THREE.TorusGeometry(20, 5, 24, 96),
    new THREE.MeshBasicMaterial({ map: surfaceTexture('#5a2a12', '#1a0a04'), transparent: true, opacity: 0.3, depthWrite: false }),
  );
  torus.rotation.x = Math.PI / 2;
  group.add(core, disk, jets, torus, makeGlow(0xbcd4ff, 12));
  return {
    group,
    parts: {
      core: { object: core, labelAt: [0, 0, 0] },
      disk: { object: disk, labelAt: [9, 0, 0] },
      jets: { object: jetUp, labelAt: [0, 20, 0], follow: true },
      torus: { object: torus, labelAt: [-20, 0, 0] },
    },
    update(time) {
      disk.rotation.z = time * 0.2;
      jetUp.material.opacity = jetDown.material.opacity = 0.6 + 0.25 * Math.sin(time * 3);   // jets flicker
      torus.rotation.z = time * 0.02;
    },
  };
}

function buildNeutronStar() {
  const group = new THREE.Group();
  const spin = new THREE.Group();                         // everything that rotates with the star
  const surface = new THREE.Mesh(
    new THREE.SphereGeometry(2, 64, 32),
    new THREE.MeshBasicMaterial({ map: surfaceTexture('#d9781a', '#5a1e00') }),
  );
  const magnet = new THREE.Group();                       // tilted magnetic axis
  magnet.rotation.z = 0.35;
  const poles = new THREE.Group();
  for (const y of [2, -2]) {
    const pole = makeGlow(0xfff0c0, 2.5);
    pole.position.y = y;
    poles.add(pole);
  }
  const field = makeFieldLines(0xff4f8b, [4.5, 6.5, 8.5]);
  magnet.add(poles, field);
  spin.add(surface, magnet);
  group.add(spin, makeGlow(0xff9a30, 7));
  return {
    group,
    parts: {
      surface: { object: surface, labelAt: [0, -1.6, 0] },
      poles: { object: poles.children[0], labelAt: [0, 0, 0], follow: true },
      field: { object: field, labelAt: [0, 4.2, 0] },
    },
    update(time) { spin.rotation.y = time * 0.4; },
  };
}

function buildPulsar() {
  const group = new THREE.Group();
  const spin = new THREE.Group();
  const star = new THREE.Mesh(
    new THREE.SphereGeometry(1.6, 64, 32),
    new THREE.MeshBasicMaterial({ map: surfaceTexture('#6f9bff', '#1d2f8a') }),
  );
  const magnet = new THREE.Group();
  magnet.rotation.z = 1.0;                                // strongly tilted, so the beams sweep
  const beams = new THREE.Group();
  const beamUp = makeBeam(22, 1.4, 0xbfe6ff);
  const beamDown = makeBeam(22, 1.4, 0xbfe6ff);
  beamDown.rotation.x = Math.PI;
  beams.add(beamUp, beamDown);
  const field = makeFieldLines(0xb054ff, [4.5, 7, 9.5]);
  magnet.add(beams, field);
  spin.add(star, magnet);
  const nebula = new THREE.Mesh(
    new THREE.TorusGeometry(13, 2, 24, 96),
    new THREE.MeshBasicMaterial({ color: 0xff3fd2, transparent: true, opacity: 0.06, blending: THREE.AdditiveBlending, depthWrite: false }),
  );
  nebula.rotation.x = Math.PI / 2;
  group.add(spin, nebula, makeGlow(0x8fb4ff, 7));
  return {
    group,
    parts: {
      star: { object: star, labelAt: [0, -1.4, 0] },
      beams: { object: beamUp, labelAt: [0, 14, 0], follow: true },
      field: { object: field, labelAt: [-5, 0, 0] },
      nebula: { object: nebula, labelAt: [13, 0, 0] },
    },
    update(time) { spin.rotation.y = time * 1.5; },     // a fast sweep, but much slower than real pulsars
  };
}

function buildWhiteDwarf() {
  const group = new THREE.Group();
  const star = new THREE.Mesh(new THREE.SphereGeometry(1, 48, 24), new THREE.MeshBasicMaterial({ color: 0xeef4ff }));
  // Planetary nebula: thousands of glowing dots in an hourglass-shaped shell
  const positions = [], colors = [];
  const teal = new THREE.Color(0x2ee6c8), red = new THREE.Color(0xff3a4a), c = new THREE.Color();
  for (let i = 0; i < 6000; i++) {
    const dir = new THREE.Vector3().randomDirection();
    const radius = 10 + 7 * dir.y * dir.y + Math.random() * 3;     // longer at the poles
    const p = dir.multiplyScalar(radius);
    positions.push(p.x, p.y, p.z);
    c.copy(teal).lerp(red, Math.random() * 0.4 + (radius - 10) / 12);
    colors.push(c.r, c.g, c.b);
  }
  const geometry = new THREE.BufferGeometry();
  geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
  geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));
  const nebula = new THREE.Points(geometry, new THREE.PointsMaterial({
    size: 0.8, map: GLOW, vertexColors: true, transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false,
  }));
  group.add(nebula, star, makeGlow(0xbcd8ff, 7));
  return {
    group,
    parts: {
      star: { object: star, labelAt: [0.7, 0.7, 0] },
      nebula: { object: nebula, labelAt: [-11, 4, 0] },
    },
    update(time) { nebula.rotation.y = time * 0.05; },
  };
}

const BUILDERS = {
  blackhole: buildBlackHole, quasar: buildQuasar, neutron: buildNeutronStar,
  pulsar: buildPulsar, whitedwarf: buildWhiteDwarf,
};

// ---------- 5. The page: tabs, info panel, labels ----------
let current = null;       // the object being shown
let selected = null;      // the selected part key

const tabs = document.getElementById('tabs');
OBJECTS.forEach(info => {
  const button = document.createElement('button');
  button.textContent = info.name;
  button.addEventListener('click', () => show(info));
  info.tab = button;
  tabs.appendChild(button);
});

function wikiLink(label, url) {
  return `<a href="${url}" target="_blank" rel="noopener">${label}</a>`;
}

function show(info) {
  if (current) scene.remove(current.group);
  current = { info, ...BUILDERS[info.key]() };
  scene.add(current.group);
  selected = null;

  const d = info.cameraDistance;
  camera.position.set(d * 0.8, d * info.cameraHeight, d * 0.6);
  controls.target.set(0, 0, 0);

  OBJECTS.forEach(o => o.tab.classList.toggle('active', o === info));
  document.getElementById('title').textContent = `Gravity Well - ${info.name}`;
  document.getElementById('name').textContent = info.name;
  document.getElementById('tagline').textContent = info.tagline;
  document.getElementById('intro').textContent = info.intro;
  document.getElementById('object-link').innerHTML = 'More info: ' + wikiLink('Wikipedia', info.wiki);
  document.getElementById('stats').innerHTML = info.stats.map(([k, v]) => `<tr><td>${k}:</td><td>${v}</td></tr>`).join('');

  // part buttons in the panel, and floating labels in 3D
  const list = document.getElementById('parts');
  const labels = document.getElementById('labels');
  list.innerHTML = labels.innerHTML = '';
  for (const [key, part] of Object.entries(info.parts)) {
    const item = document.createElement('button');
    item.textContent = part.name;
    item.addEventListener('click', () => select(key));
    list.appendChild(item);

    const label = document.createElement('button');
    label.className = 'label';
    label.textContent = part.name;
    label.addEventListener('click', () => select(key));
    labels.appendChild(label);

    current.parts[key].item = item;
    current.parts[key].label = label;
  }
  select(null);
}

function select(key) {
  selected = selected === key ? null : key;               // clicking again turns it off
  for (const [k, part] of Object.entries(current.parts)) {
    const on = k === selected;
    setHighlight(part.object, on);
    part.item.classList.toggle('active', on);
    part.label.classList.toggle('active', on);
  }
  const detail = document.getElementById('detail');
  if (selected) {
    const part = current.info.parts[selected];
    detail.innerHTML = `<b>${part.name}</b><p>${part.text}</p>Wikipedia: ` + part.links.map(([l, u]) => wikiLink(l, u)).join(', ');
    document.getElementById('status').textContent = `Selected: ${part.name}`;
  } else {
    detail.innerHTML = '<p>Click a part in the list or on the screen.</p>';
    document.getElementById('status').textContent = 'Ready';
  }
}

// Highlight by tinting a part's colors cyan (and remembering the original color)
function setHighlight(object, on) {
  object.traverse(child => {
    if (!child.material) return;
    if (!child.userData.baseColor) child.userData.baseColor = child.material.color.clone();
    child.material.color.copy(on ? HIGHLIGHT : child.userData.baseColor);
  });
}

// Move each label to where its part appears on screen
function updateLabels() {
  const width = viewer.clientWidth, height = viewer.clientHeight;
  for (const part of Object.values(current.parts)) {
    const anchor = part.follow ? part.object : current.group;
    const point = anchor.localToWorld(new THREE.Vector3(...part.labelAt));
    point.project(camera);                                // 3D position -> screen position (-1 to 1)
    const x = (point.x + 1) / 2 * width;
    const y = (1 - point.y) / 2 * height;
    part.label.style.display = point.z < 1 ? '' : 'none'; // hide if behind the camera
    part.label.style.transform = `translate(${x}px, ${y}px)`;
  }
}

// checkboxes
document.getElementById('rotate').addEventListener('change', e => {
  controls.autoRotate = e.target.checked;
});
document.getElementById('toggle-labels').addEventListener('change', e => {
  document.getElementById('labels').hidden = !e.target.checked;
});

// ---------- 6. Resize and animation loop ----------
function resize() {
  const width = viewer.clientWidth, height = viewer.clientHeight;
  renderer.setSize(width, height);
  composer.setSize(width, height);
  camera.aspect = width / height;
  camera.updateProjectionMatrix();
}
window.addEventListener('resize', resize);

const clock = new THREE.Clock();
function animate() {
  requestAnimationFrame(animate);
  current.update(clock.getElapsedTime());
  controls.update();
  composer.render();
  updateLabels();
}

show(OBJECTS[0]);
resize();
animate();
