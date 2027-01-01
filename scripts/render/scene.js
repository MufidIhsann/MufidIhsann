import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const W = 1200;
const HEIGHTS = { hero: 420, skills: 560, contrib: 560, languages: 260 };
const view = new URLSearchParams(location.search).get('view') || 'hero';
const H = HEIGHTS[view];
const stage = document.getElementById('stage');
const overlay = document.getElementById('overlay');
const gl = document.getElementById('gl');
stage.className = view;
stage.style.height = `${H}px`;

const INK = 0x2a2119;
const PAPER = '#f3e9d8';
const TERRACOTTA = '#c85a3a';
const PEAK_COLORS = ['#dfa57a', '#d17d54', '#c25a39', '#98402a'];

function rng(seed) {
  let s = seed % 2147483647;
  return () => (s = (s * 16807) % 2147483647) / 2147483647;
}

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  const ctx = c.getContext('2d');
  draw(ctx, w, h);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.SRGBColorSpace;
  tex.anisotropy = 8;
  return tex;
}

function woodTexture() {
  return canvasTex(1024, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#c99c6d');
    g.addColorStop(0.5, '#b98a58');
    g.addColorStop(1, '#c49667');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const R = rng(11);
    for (let i = 0; i < 85; i++) {
      const y0 = R() * h;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= w; x += 24) {
        ctx.lineTo(x, y0 + Math.sin(x * 0.011 + i * 0.7) * 7 + (R() - 0.5) * 4);
      }
      ctx.strokeStyle = R() > 0.5 ? 'rgba(88,54,26,0.10)' : 'rgba(255,232,196,0.12)';
      ctx.lineWidth = 1 + R() * 2.6;
      ctx.stroke();
    }
    for (let i = 0; i < 4; i++) {
      const x = R() * w;
      const y = R() * h;
      for (let r = 5; r < 30; r += 5) {
        ctx.beginPath();
        ctx.ellipse(x, y, r * 1.9, r * 0.65, 0.25, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(84,50,24,0.10)';
        ctx.lineWidth = 1.3;
        ctx.stroke();
      }
    }
  });
}

function paperTexture(base = '#f8f0e2', seed = 5) {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const R = rng(seed);
    for (let i = 0; i < 2600; i++) {
      const x = R() * w;
      const y = R() * h;
      ctx.fillStyle = R() > 0.5 ? 'rgba(90,66,42,0.045)' : 'rgba(255,255,245,0.12)';
      ctx.fillRect(x, y, 1 + R() * 2, 1 + R() * 1.5);
    }
  });
}

function setupLights(scene, cx = 0, cz = 0, radius = 8) {
  scene.add(new THREE.HemisphereLight(0xfff1dc, 0x9c7b57, 1.25));

  const key = new THREE.DirectionalLight(0xffedd4, 2.45);
  key.position.set(cx - 5, 9.5, cz + 6.5);
  key.target.position.set(cx, 0, cz);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.025;
  key.shadow.radius = 5;
  const cam = key.shadow.camera;
  cam.left = -radius;
  cam.right = radius;
  cam.top = radius;
  cam.bottom = -radius;
  cam.near = 1;
  cam.far = 32;
  scene.add(key, key.target);

  const fill = new THREE.DirectionalLight(0xfff0dd, 0.5);
  fill.position.set(cx + 7, 4.5, cz + 5);
  scene.add(fill);

  const rim = new THREE.DirectionalLight(0xffd6aa, 0.42);
  rim.position.set(cx + 1, 3, cz - 8);
  scene.add(rim);
}

function newRenderer() {
  const renderer = new THREE.WebGLRenderer({
    canvas: gl,
    antialias: true,
    alpha: true,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(1);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.04;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

function shadowGround(scene, y = -0.02) {
  const ground = new THREE.Mesh(
    new THREE.PlaneGeometry(60, 60),
    new THREE.ShadowMaterial({ opacity: 0.16 })
  );
  ground.rotation.x = -Math.PI / 2;
  ground.position.y = y;
  ground.receiveShadow = true;
  scene.add(ground);
}

function mat(color, roughness = 0.88, extra = {}) {
  return new THREE.MeshStandardMaterial({ color, roughness, metalness: 0, ...extra });
}

function addMesh(parent, geo, material, x = 0, y = 0, z = 0) {
  const m = new THREE.Mesh(geo, material);
  m.position.set(x, y, z);
  m.castShadow = true;
  m.receiveShadow = true;
  parent.add(m);
  return m;
}

/* ---------------------------------- HERO ---------------------------------- */

function buildHero() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(27, W / H, 0.1, 80);
  const look = new THREE.Vector3(1.78, 0.36, 0);
  const base = new THREE.Vector3(1.78, 4.75, 10.5);
  camera.position.copy(base);
  camera.lookAt(look);
  setupLights(scene, 4.2, 0, 6.5);
  shadowGround(scene, -0.305);

  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.86 });
  const board = addMesh(scene, new RoundedBoxGeometry(6.0, 0.3, 4.6, 5, 0.1), wood, 4.5, -0.15, 0.2);
  board.castShadow = true;

  const cream = mat(0xf5ebd9, 0.92);
  const terracotta = mat(0xc25a3c, 0.82);
  const olive = mat(0x6f7b52, 0.9);
  const strawColor = 0xd8b16b;

  // Buku bertumpuk
  const books = new THREE.Group();
  books.position.set(2.62, 0, -0.92);
  scene.add(books);
  const layers = [
    { w: 2.2, h: 0.26, d: 1.6, color: 0x6f7b52, ry: 0.1, x: -0.04, z: 0.02 },
    { w: 2.14, h: 0.24, d: 1.52, color: 0xeadbc3, ry: -0.05, x: 0.05, z: -0.02 },
    { w: 2.2, h: 0.27, d: 1.58, color: 0xbf5438, ry: -0.09, x: 0, z: 0 },
  ];
  let bookY = 0;
  for (const b of layers) {
    const g = new THREE.Group();
    g.position.set(b.x, bookY + b.h / 2, b.z);
    g.rotation.y = b.ry;
    books.add(g);
    addMesh(g, new RoundedBoxGeometry(b.w, b.h, b.d, 3, 0.035), mat(b.color, 0.86));
    bookY += b.h;
  }
  const coverTex = canvasTex(900, 650, (ctx, w, h) => {
    ctx.fillStyle = '#bd5237';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(247,236,216,0.55)';
    ctx.lineWidth = 3;
    ctx.strokeRect(34, 34, w - 68, h - 68);
    ctx.fillStyle = '#f6ead6';
    ctx.font = '750 128px Fraunces';
    ctx.fillText('Catatan', 78, 250);
    ctx.font = '500 40px "DM Mono"';
    ctx.fillStyle = 'rgba(246,234,214,0.85)';
    ctx.fillText('RENCANA & IDE', 82, 320);
    ctx.fillText('2026', 82, 376);
    ctx.fillStyle = '#f0d7ba';
    ctx.font = '500 34px "DM Mono"';
    ctx.fillText('KAPTEN', 82, 566);
    ctx.strokeStyle = 'rgba(246,234,214,0.5)';
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(300, 552);
    ctx.lineTo(810, 552);
    ctx.stroke();
  });
  const cover = new THREE.Mesh(
    new THREE.PlaneGeometry(2.08, 1.48),
    new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.9 })
  );
  cover.rotation.x = -Math.PI / 2;
  cover.position.set(0, bookY + 0.006, 0);
  cover.rotation.z = -0.09;
  books.add(cover);

  // Mug dan uap
  const mug = new THREE.Group();
  mug.position.set(5.55, 0, -1.02);
  scene.add(mug);
  const mugBody = new THREE.MeshStandardMaterial({
    color: 0xf7ecda,
    roughness: 0.55,
    side: THREE.DoubleSide,
  });
  addMesh(mug, new THREE.CylinderGeometry(0.37, 0.33, 0.55, 36, 1, true), mugBody, 0, 0.29, 0);
  addMesh(mug, new THREE.CylinderGeometry(0.33, 0.33, 0.04, 32), mat(0xf7ecda, 0.55), 0, 0.025, 0);
  addMesh(mug, new THREE.TorusGeometry(0.365, 0.028, 12, 40), mat(0xf7ecda, 0.55), 0, 0.565, 0).rotation.x =
    Math.PI / 2;
  addMesh(mug, new THREE.CylinderGeometry(0.375, 0.372, 0.12, 36, 1, true), terracotta, 0, 0.22, 0);
  const coffee = addMesh(
    mug,
    new THREE.CircleGeometry(0.32, 32),
    mat(0x4a2c1a, 0.45),
    0,
    0.552,
    0
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.castShadow = false;
  const handle = addMesh(mug, new THREE.TorusGeometry(0.19, 0.052, 14, 30), mat(0xf7ecda, 0.55), 0.38, 0.31, 0);
  handle.rotation.y = 0;
  handle.castShadow = true;

  const steamPuffs = [];
  const puffGeo = new THREE.SphereGeometry(1, 10, 8);
  for (let wisp = 0; wisp < 3; wisp++) {
    for (let k = 0; k < 8; k++) {
      const m = new THREE.Mesh(
        puffGeo,
        new THREE.MeshStandardMaterial({
          color: 0xfffbf2,
          transparent: true,
          opacity: 0,
          roughness: 1,
          depthWrite: false,
        })
      );
      m.renderOrder = 3;
      mug.add(m);
      steamPuffs.push({ mesh: m, wisp, k });
    }
  }

  // Topi jerami
  const hat = new THREE.Group();
  hat.position.set(4.5, 0, -0.85);
  scene.add(hat);
  const strawTex = canvasTex(256, 256, (ctx, w, h) => {
    ctx.fillStyle = '#d8b16b';
    ctx.fillRect(0, 0, w, h);
    for (let y = 0; y < h; y += 6) {
      ctx.fillStyle = y % 12 === 0 ? 'rgba(120,82,32,0.14)' : 'rgba(255,240,200,0.14)';
      ctx.fillRect(0, y, w, 2);
    }
    for (let x = 0; x < w; x += 8) {
      ctx.fillStyle = 'rgba(120,82,32,0.06)';
      ctx.fillRect(x, 0, 1, h);
    }
  });
  const strawMat = new THREE.MeshStandardMaterial({ map: strawTex, roughness: 0.95 });
  addMesh(hat, new THREE.CylinderGeometry(0.6, 0.66, 0.05, 48), strawMat, 0, 0.03, 0);
  addMesh(hat, new THREE.CylinderGeometry(0.33, 0.42, 0.3, 36), strawMat, 0, 0.2, 0);
  addMesh(hat, new THREE.CylinderGeometry(0.426, 0.436, 0.09, 36, 1, true), terracotta, 0, 0.09, 0);
  const ribbonA = addMesh(hat, new THREE.BoxGeometry(0.09, 0.34, 0.02), terracotta, 0.36, 0.02, 0.31);
  ribbonA.rotation.z = 0.5;
  ribbonA.rotation.y = -0.6;
  const ribbonB = addMesh(hat, new THREE.BoxGeometry(0.09, 0.26, 0.02), terracotta, 0.44, 0.02, 0.24);
  ribbonB.rotation.z = -0.25;
  ribbonB.rotation.y = -0.5;

  // Tanaman pot
  const plant = new THREE.Group();
  plant.position.set(2.95, 0, 1.3);
  scene.add(plant);
  addMesh(plant, new THREE.CylinderGeometry(0.29, 0.21, 0.42, 32), mat(0xc25a3c, 0.86), 0, 0.21, 0);
  addMesh(plant, new THREE.CylinderGeometry(0.325, 0.325, 0.075, 32), mat(0xcf6a48, 0.86), 0, 0.43, 0);
  const soil = addMesh(plant, new THREE.CircleGeometry(0.27, 28), mat(0x3c2a1c, 1), 0, 0.472, 0);
  soil.rotation.x = -Math.PI / 2;
  soil.castShadow = false;

  const leafBase = new THREE.SphereGeometry(1, 18, 12);
  leafBase.translate(0, 0, 1);
  const leafMats = [mat(0x6f7b52, 0.9), mat(0x7d8a5b, 0.9), mat(0x5c6a45, 0.9)];
  const leaves = [];
  const leafSpecs = [
    { angle: 0.2, tilt: 0.62, len: 0.33, y: 0.06 },
    { angle: 1.25, tilt: 0.78, len: 0.37, y: 0.07 },
    { angle: 2.2, tilt: 0.55, len: 0.31, y: 0.055 },
    { angle: 3.15, tilt: 0.72, len: 0.38, y: 0.08 },
    { angle: 4.15, tilt: 0.6, len: 0.34, y: 0.06 },
    { angle: 5.1, tilt: 0.82, len: 0.36, y: 0.075 },
    { angle: 0.75, tilt: 1.16, len: 0.31, y: 0.09 },
  ];
  leafSpecs.forEach((s, i) => {
    const pivot = new THREE.Group();
    pivot.position.set(0, 0.45, 0);
    pivot.rotation.y = s.angle;
    plant.add(pivot);
    const leaf = new THREE.Mesh(leafBase, leafMats[i % 3]);
    leaf.scale.set(0.078, 0.02, s.len);
    leaf.position.y = s.y;
    leaf.rotation.x = -s.tilt;
    leaf.castShadow = true;
    pivot.add(leaf);
    leaves.push({ pivot, phase: i * 1.13 });
  });

  // Notebook terbuka
  const note = new THREE.Group();
  note.position.set(5.3, 0, 1.1);
  note.rotation.y = -0.12;
  scene.add(note);
  addMesh(note, new RoundedBoxGeometry(1.98, 0.06, 1.3, 3, 0.025), mat(0xa9472f, 0.88), 0, 0.03, 0);
  addMesh(note, new RoundedBoxGeometry(1.84, 0.085, 1.18, 3, 0.02), mat(0xfbf3e4, 0.95), 0, 0.09, 0);
  const noteTex = canvasTex(900, 580, (ctx, w, h) => {
    ctx.fillStyle = '#fbf4e6';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(85,70,58,0.16)';
    ctx.lineWidth = 2;
    for (let y = 150; y < h - 30; y += 48) {
      ctx.beginPath();
      ctx.moveTo(40, y);
      ctx.lineTo(w - 40, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(200,90,58,0.35)';
    ctx.beginPath();
    ctx.moveTo(84, 30);
    ctx.lineTo(84, h - 30);
    ctx.stroke();
    ctx.fillStyle = '#2a2119';
    ctx.font = '700 72px Fraunces';
    ctx.fillText('Rencana', 112, 104);
    ctx.font = '500 30px "DM Mono"';
    ctx.fillStyle = '#6b5a4c';
    const rows = ['Sketsa meja 3D', 'Rapikan catatan', 'Kirim progres'];
    rows.forEach((row, i) => {
      const y = 196 + i * 100;
      ctx.strokeStyle = '#c85a3a';
      ctx.lineWidth = 3;
      ctx.strokeRect(126, y - 26, 30, 30);
      ctx.fillStyle = '#55463a';
      ctx.font = '500 32px "DM Mono"';
      ctx.fillText(row, 178, y);
    });
    ctx.fillStyle = '#c85a3a';
    ctx.beginPath();
    ctx.arc(808, 110, 30, 0, Math.PI * 2);
    ctx.fill();
  });
  const noteText = new THREE.Mesh(
    new THREE.PlaneGeometry(1.76, 1.12),
    new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.95 })
  );
  noteText.rotation.x = -Math.PI / 2;
  noteText.position.set(0, 0.135, 0);
  noteText.receiveShadow = true;
  note.add(noteText);

  // Pensil
  const pencil = new THREE.Group();
  pencil.position.set(4.45, 0.075, 2.08);
  pencil.rotation.y = 0.1;
  scene.add(pencil);
  const body = addMesh(pencil, new THREE.CylinderGeometry(0.05, 0.05, 1.18, 6), mat(0xd99a36, 0.75));
  body.rotation.z = Math.PI / 2;
  const tip = addMesh(pencil, new THREE.ConeGeometry(0.05, 0.17, 14), mat(0xe4c49a, 0.9), 0.675, 0, 0);
  tip.rotation.z = -Math.PI / 2;
  const lead = addMesh(pencil, new THREE.ConeGeometry(0.016, 0.06, 10), mat(0x2f2620, 0.7), 0.79, 0, 0);
  lead.rotation.z = -Math.PI / 2;
  const eraser = addMesh(pencil, new THREE.CylinderGeometry(0.052, 0.052, 0.1, 14), mat(0xc85a3a, 0.9), -0.64, 0, 0);
  eraser.rotation.z = Math.PI / 2;
  const band = addMesh(pencil, new THREE.CylinderGeometry(0.055, 0.055, 0.055, 14), mat(0xd8c7ae, 0.5), -0.57, 0, 0);
  band.rotation.z = Math.PI / 2;

  overlay.innerHTML = `
    <div class="hero-copy">
      <div class="hero-eyebrow">Muhammad Mufid Ihsan</div>
      <h1>AI Engineer<br>Cohort at Asah</h1>
      <div class="hero-rule"></div>
      <div class="hero-role">Led by Dicoding Supported by Goto |</div>
      <p class="hero-bio">Informatics Engineering Student at Universitas Muhammadiyah Riau.</p>
    </div>`;

  function update(frame) {
    const cycle = frame / 60;
    const a = cycle * Math.PI * 2;
    camera.position.set(base.x + Math.sin(a) * 0.1, base.y + Math.sin(a * 2) * 0.025, base.z + Math.sin(a + 0.6) * 0.06);
    camera.lookAt(look.x, look.y, look.z);
    for (const { pivot, phase } of leaves) {
      pivot.rotation.z = 0.055 * Math.sin(a + phase);
    }
    for (const { mesh, wisp, k } of steamPuffs) {
      const u = (cycle + wisp / 3 + k / 8) % 1;
      const sway = (u * 2.2 + wisp * 0.7) * Math.PI * 2;
      mesh.position.set(
        Math.sin(sway) * (0.07 + 0.13 * u) + (wisp - 1) * 0.05,
        0.62 + u * 1.05,
        Math.cos(sway) * 0.06
      );
      const s = 0.042 + 0.09 * u;
      mesh.scale.setScalar(s);
      mesh.material.opacity = 0.24 * Math.sin(Math.PI * u);
    }
  }
  return { scene, camera, update, frames: 60, renderer: newRenderer() };
}

/* --------------------------------- SKILLS --------------------------------- */

const SKILL_CARDS = [
  { n: '01', title: 'AI & Backend', items: ['Gemini API', 'Express', 'Supabase'] },
  { n: '02', title: 'Web', items: ['React', 'Vite', 'TypeScript', 'Tailwind CSS'] },
  { n: '03', title: 'Mobile', items: ['React Native', 'Expo'] },
  { n: '04', title: '3D & Motion', items: ['Three.js', 'GSAP', 'Framer Motion'] },
  { n: '05', title: 'Dasar & Deploy', items: ['Java', 'Vercel'] },
  { n: '06', title: 'Tools', items: ['OpenCode', 'DeepSeek', 'Hermes', 'Claude Code'] },
];

function skillCardTexture(card) {
  return canvasTex(1200, 720, (ctx, w, h) => {
    ctx.fillStyle = '#f8f0e2';
    ctx.fillRect(0, 0, w, h);
    const R = rng(Number(card.n) * 7 + 3);
    for (let i = 0; i < 900; i++) {
      ctx.fillStyle = R() > 0.5 ? 'rgba(90,66,42,0.035)' : 'rgba(255,255,246,0.11)';
      ctx.fillRect(R() * w, R() * h, 2, 1.6);
    }
    ctx.strokeStyle = 'rgba(168,138,102,0.45)';
    ctx.lineWidth = 3;
    ctx.strokeRect(26, 26, w - 52, h - 52);
    ctx.fillStyle = TERRACOTTA;
    ctx.font = '500 60px "DM Mono"';
    ctx.fillText(card.n, 82, 130);
    ctx.fillStyle = '#2a2119';
    const sizes = { 'AI & Backend': 108, Web: 118, Mobile: 118, '3D & Motion': 112, 'Dasar & Deploy': 98, Tools: 118 };
    ctx.font = `760 ${sizes[card.title] || 110}px Fraunces`;
    ctx.fillText(card.title, 78, 268);
    ctx.strokeStyle = 'rgba(85,70,58,0.35)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(82, 314);
    ctx.lineTo(w - 82, 314);
    ctx.stroke();
    const many = card.items.length > 3;
    const startY = 406;
    const gap = many ? 84 : 96;
    card.items.forEach((item, i) => {
      const y = startY + i * gap;
      ctx.fillStyle = TERRACOTTA;
      ctx.fillRect(84, y - 40, 18, 18);
      ctx.fillStyle = '#2a2119';
      ctx.font = '500 68px "DM Mono"';
      ctx.fillText(item, 132, y);
    });
  });
}

function buildSkills() {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 80);
  camera.position.set(0, 12.6, 4.2);
  camera.lookAt(0, 0, 0.05);
  setupLights(scene, 0, 0, 9.5);
  shadowGround(scene, -0.265);

  const wood = new THREE.MeshStandardMaterial({ map: woodTexture(), roughness: 0.86 });
  addMesh(scene, new RoundedBoxGeometry(12.9, 0.26, 5.75, 5, 0.12), wood, 0, -0.13, 0);

  const edge = mat(0xe7d6bd, 0.92);
  const xs = [-4.04, 0, 4.04];
  const zs = [-1.28, 1.28];
  SKILL_CARDS.forEach((card, i) => {
    const col = i % 3;
    const row = Math.floor(i / 3);
    const top = new THREE.MeshStandardMaterial({ map: skillCardTexture(card), roughness: 0.93 });
    const geo = new THREE.BoxGeometry(3.76, 0.09, 2.26);
    const mesh = new THREE.Mesh(geo, [edge, edge, top, edge, edge, edge]);
    mesh.position.set(xs[col] + (row === 0 ? 0.02 : -0.03), 0.06, zs[row]);
    mesh.rotation.y = (row === 0 ? 1 : -1) * (col - 1) * 0.016;
    mesh.castShadow = true;
    mesh.receiveShadow = true;
    scene.add(mesh);
  });

  return { scene, camera, update() {}, frames: 1, renderer: newRenderer() };
}

/* ------------------------------- CONTRIBUTION ------------------------------ */

function monthLabels(stats) {
  const short = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const labels = [];
  let prev = -1;
  stats.weeks.forEach((week, col) => {
    const first = week[0];
    if (!first) return;
    const month = new Date(`${first.date}T00:00:00Z`).getUTCMonth();
    if (month !== prev) {
      labels.push({ col, text: short[month] });
      prev = month;
    }
  });
  return labels;
}

function buildContrib(stats) {
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(31, W / H, 0.1, 90);
  const look = new THREE.Vector3(1.35, 0.35, 0);
  const baseOffset = new THREE.Vector3(0.6, 6.4, 11.2);
  camera.position.copy(look).add(baseOffset);
  camera.lookAt(look);
  setupLights(scene, 3.2, 0, 8.5);
  shadowGround(scene, -0.165);

  const nx = stats.weeks.length;
  const spacingX = 0.145;
  const spacingZ = 0.29;
  const bx = 3.28;
  const bz = 0.08;
  const boardW = 8.3;
  const boardD = 3.25;
  const slab = addMesh(
    scene,
    new RoundedBoxGeometry(boardW, 0.16, boardD, 4, 0.05),
    mat(0xe8d9c0, 0.96),
    bx,
    -0.08,
    bz
  );
  slab.castShadow = false;

  const gridLeft = bx - (nx * spacingX) / 2;
  const labels = monthLabels(stats);
  const topTex = canvasTex(2048, 800, (ctx, w, h) => {
    ctx.fillStyle = '#f8f0e2';
    ctx.fillRect(0, 0, w, h);
    const R = rng(23);
    for (let i = 0; i < 2600; i++) {
      ctx.fillStyle = R() > 0.5 ? 'rgba(90,66,42,0.035)' : 'rgba(255,255,248,0.14)';
      ctx.fillRect(R() * w, R() * h, 2, 1.5);
    }
    ctx.fillStyle = '#6b5a4c';
    ctx.font = '500 38px "DM Mono"';
    for (const label of labels) {
      const worldX = gridLeft + label.col * spacingX + 0.02;
      const px = ((worldX - (bx - boardW / 2)) / boardW) * w;
      ctx.fillText(label.text, Math.max(34, px), h - 86);
    }
    ctx.strokeStyle = 'rgba(120,94,66,0.28)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(64, h - 62);
    ctx.lineTo(w - 64, h - 62);
    ctx.stroke();
  });
  const topPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(boardW, boardD),
    new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.96 })
  );
  topPlane.rotation.x = -Math.PI / 2;
  topPlane.position.set(bx, 0.004, bz);
  topPlane.receiveShadow = true;
  scene.add(topPlane);

  const zeroMat = mat(0xe6d4ba, 0.97);
  const peakMats = PEAK_COLORS.map((c) => mat(new THREE.Color(c), 0.84));
  const blockGeo = new RoundedBoxGeometry(0.112, 1, 0.212, 2, 0.012);
  const tileGeo = new THREE.BoxGeometry(0.112, 1, 0.212);
  for (let col = 0; col < nx; col++) {
    const week = stats.weeks[col];
    const byDay = new Map();
    for (const d of week) byDay.set(d.weekday, d.contributionCount || 0);
    for (let row = 0; row < 7; row++) {
      const count = byDay.get(row) || 0;
      const x = gridLeft + (col + 0.5) * spacingX;
      const z = bz - 0.02 + (row - 3) * spacingZ;
      if (count === 0) {
        const tile = new THREE.Mesh(tileGeo, zeroMat);
        tile.scale.y = 0.018;
        tile.position.set(x, 0.009, z);
        tile.receiveShadow = true;
        scene.add(tile);
        continue;
      }
      const t = Math.sqrt(count / stats.peak);
      const h = 0.12 + 1.65 * t;
      const bucket = Math.min(3, Math.floor(t * 4));
      const block = new THREE.Mesh(blockGeo, peakMats[bucket]);
      block.scale.y = h;
      block.position.set(x, h / 2, z);
      block.castShadow = true;
      block.receiveShadow = true;
      scene.add(block);
    }
  }

  overlay.innerHTML = `
    <div class="contrib-copy">
      <div class="contrib-label">KONTRIBUSI · 12 BULAN</div>
      <div class="contrib-total">${stats.total.toLocaleString('id-ID')}</div>
      <div class="contrib-caption">kontribusi di repo publik</div>
      <div class="contrib-stats">
        <div class="contrib-stat"><strong>${stats.active}</strong><span>hari aktif</span></div>
        <div class="contrib-stat"><strong>${stats.peak}</strong><span>puncak harian</span></div>
      </div>
    </div>
    <div class="contrib-foot">github.com/MufidIhsann<br>diperbarui otomatis</div>`;

  const renderer = newRenderer();
  function update(frame) {
    const a = (2 * Math.PI * frame) / 36;
    const yaw = 0.1 + 0.16 * Math.sin(a);
    const ox = baseOffset.x * Math.cos(yaw) + baseOffset.z * Math.sin(yaw);
    const oz = -baseOffset.x * Math.sin(yaw) + baseOffset.z * Math.cos(yaw);
    camera.position.set(
      look.x + ox,
      look.y + baseOffset.y + 0.1 * Math.sin(a * 2 + 0.5),
      look.z + oz
    );
    camera.lookAt(look);
  }
  return { scene, camera, update, frames: 36, renderer };
}

/* -------------------------------- LANGUAGES ------------------------------- */

function buildLanguages(stats) {
  const palette = ['#c85a3a', '#2a2119', '#b88a5a', '#6f7b52', '#8f6f56', '#d9b36c'];
  const langs = stats.languages.slice(0, 6);
  if (stats.languages.length > 6) {
    const rest = stats.languages.slice(5).reduce((sum, l) => sum + l.bytes, 0);
    langs.splice(5, langs.length - 5, { name: 'Lainnya', bytes: rest, other: true });
  }
  const total = langs.reduce((sum, l) => sum + l.bytes, 0);
  const segs = langs
    .map((l, i) => {
      const pct = (l.bytes / total) * 100;
      const color = l.other ? '#cbbba5' : palette[i % palette.length];
      return `<div class="lang-seg" style="width:${pct}%;background:${color}"></div>`;
    })
    .join('');
  const legend = langs
    .map((l, i) => {
      const pct = (l.bytes / total) * 100;
      const color = l.other ? '#cbbba5' : palette[i % palette.length];
      const label = pct < 1 ? '<1%' : `${Math.round(pct)}%`;
      return `<div class="lang-item"><span class="lang-dot" style="background:${color}"></span>${l.name}<em>${label}</em></div>`;
    })
    .join('');
  overlay.innerHTML = `
    <div class="lang-wrap">
      <div class="lang-head">
        <div class="lang-title">Bahasa pemrograman</div>
        <div class="lang-note">berdasarkan ukuran kode repo publik</div>
      </div>
      <div class="lang-bar">${segs}</div>
      <div class="lang-legend">${legend}</div>
    </div>`;
  return { update() {}, frames: 1, renderer: null };
}

/* ---------------------------------- MAIN ---------------------------------- */

async function main() {
  await Promise.all([
    document.fonts.load('760 110px Fraunces'),
    document.fonts.load('750 100px Fraunces'),
    document.fonts.load('700 70px Fraunces'),
    document.fonts.load('500 58px "DM Mono"'),
    document.fonts.load('400 30px "DM Mono"'),
  ]);
  await document.fonts.ready;

  let built;
  if (view === 'hero') built = buildHero();
  else if (view === 'skills') built = buildSkills();
  else {
    const res = await fetch('/scripts/render/.data/stats.json', { cache: 'no-store' });
    if (!res.ok) throw new Error('stats.json belum ada, jalankan fetch-stats.mjs dulu');
    const stats = await res.json();
    built = view === 'contrib' ? buildContrib(stats) : buildLanguages(stats);
  }

  window.__frameCount = built.frames;
  window.__renderFrame = (i) => {
    built.update(i);
    if (built.renderer) built.renderer.render(built.scene, built.camera);
  };
  window.__renderFrame(0);
  window.__ready = true;
}

main().catch((err) => {
  console.error(err);
  window.__error = String(err && err.stack ? err.stack : err);
});
