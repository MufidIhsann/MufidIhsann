import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/addons/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/addons/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/addons/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/addons/postprocessing/OutputPass.js';

const W = 1200;
const HEIGHTS = { hero: 460, skills: 580, contrib: 580, languages: 260 };
const BG = 0x120e0c;
const SS = 1.5;
const view = new URLSearchParams(location.search).get('view') || 'hero';
const H = HEIGHTS[view];
const stage = document.getElementById('stage');
const overlay = document.getElementById('overlay');
const gl = document.getElementById('gl');
stage.className = view;
stage.style.height = `${H}px`;

/* ---------------------------------- UTIL ---------------------------------- */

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

function repeatTex(tex, rx, ry) {
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(rx, ry);
  return tex;
}

function darkWoodTexture(seed = 11, light = '#3b2619', dark = '#22140d') {
  return canvasTex(1024, 1024, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, light);
    g.addColorStop(0.5, dark);
    g.addColorStop(1, light);
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const R = rng(seed);
    for (let i = 0; i < 95; i++) {
      const y0 = R() * h;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= w; x += 24) {
        ctx.lineTo(x, y0 + Math.sin(x * 0.009 + i * 0.8) * 8 + (R() - 0.5) * 5);
      }
      ctx.strokeStyle = R() > 0.48 ? 'rgba(12,7,4,0.34)' : 'rgba(132,86,48,0.16)';
      ctx.lineWidth = 1 + R() * 3.2;
      ctx.stroke();
    }
    for (let k = 0; k < 3; k++) {
      const x = R() * w;
      const y = R() * h;
      for (let r = 6; r < 36; r += 6) {
        ctx.beginPath();
        ctx.ellipse(x, y, r * 2.1, r * 0.7, 0.22, 0, Math.PI * 2);
        ctx.strokeStyle = 'rgba(10,6,4,0.2)';
        ctx.lineWidth = 1.5;
        ctx.stroke();
      }
    }
  });
}

function plasterTexture() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#1b1512';
    ctx.fillRect(0, 0, w, h);
    const R = rng(31);
    for (let i = 0; i < 420; i++) {
      const x = R() * w;
      const y = R() * h;
      const r = 18 + R() * 70;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      const a = 0.03 + R() * 0.05;
      g.addColorStop(0, R() > 0.5 ? `rgba(255,220,185,${a})` : `rgba(0,0,0,${a + 0.04})`);
      g.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function speckleTexture(base = '#e6d9c4', seed = 7) {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = base;
    ctx.fillRect(0, 0, w, h);
    const R = rng(seed);
    for (let i = 0; i < 1800; i++) {
      const x = R() * w;
      const y = R() * h;
      ctx.fillStyle = R() > 0.4 ? 'rgba(84,60,40,0.14)' : 'rgba(255,246,230,0.16)';
      ctx.fillRect(x, y, 1 + R() * 2.2, 1 + R() * 1.6);
    }
    for (let i = 0; i < 26; i++) {
      ctx.fillStyle = 'rgba(70,48,30,0.16)';
      ctx.beginPath();
      ctx.arc(R() * w, R() * h, 1 + R() * 2.4, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function softDiscTexture() {
  return canvasTex(128, 128, (ctx, w, h) => {
    const g = ctx.createRadialGradient(w / 2, h / 2, 0, w / 2, h / 2, w / 2);
    g.addColorStop(0, 'rgba(255,255,255,1)');
    g.addColorStop(0.35, 'rgba(255,255,255,0.55)');
    g.addColorStop(1, 'rgba(255,255,255,0)');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
  });
}

function smokeTexture() {
  return canvasTex(160, 160, (ctx, w, h) => {
    const R = rng(53);
    for (let i = 0; i < 16; i++) {
      const x = w / 2 + (R() - 0.5) * 46;
      const y = h / 2 + (R() - 0.5) * 46;
      const r = 24 + R() * 30;
      const g = ctx.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, 'rgba(255,255,255,0.26)');
      g.addColorStop(0.55, 'rgba(255,255,255,0.1)');
      g.addColorStop(1, 'rgba(255,255,255,0)');
      ctx.fillStyle = g;
      ctx.beginPath();
      ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fill();
    }
  });
}

function grainBumpTexture(seed = 61, size = 512, lines = 70) {
  const c = document.createElement('canvas');
  c.width = c.height = size;
  const ctx = c.getContext('2d');
  ctx.fillStyle = '#808080';
  ctx.fillRect(0, 0, size, size);
  const R = rng(seed);
  for (let i = 0; i < lines; i++) {
    const y0 = R() * size;
    ctx.beginPath();
    ctx.moveTo(0, y0);
    for (let x = 0; x <= size; x += 16) {
      ctx.lineTo(x, y0 + Math.sin(x * 0.012 + i * 0.9) * 5 + (R() - 0.5) * 4);
    }
    ctx.strokeStyle = R() > 0.5 ? 'rgba(0,0,0,0.35)' : 'rgba(255,255,255,0.3)';
    ctx.lineWidth = 0.8 + R() * 2.2;
    ctx.stroke();
  }
  const img = ctx.getImageData(0, 0, size, size);
  for (let i = 0; i < img.data.length; i += 4) {
    const n = (R() - 0.5) * 24;
    const v = Math.max(0, Math.min(255, img.data[i] + n));
    img.data[i] = v;
    img.data[i + 1] = v;
    img.data[i + 2] = v;
  }
  ctx.putImageData(img, 0, 0);
  const tex = new THREE.CanvasTexture(c);
  tex.colorSpace = THREE.NoColorSpace;
  tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
  tex.anisotropy = 8;
  return tex;
}

function strawTexture() {
  return canvasTex(512, 512, (ctx, w, h) => {
    ctx.fillStyle = '#c89b56';
    ctx.fillRect(0, 0, w, h);
    const R = rng(19);
    for (let y = 0; y < h; y += 8) {
      ctx.fillStyle = y % 16 === 0 ? 'rgba(88,58,24,0.28)' : 'rgba(255,232,186,0.2)';
      ctx.fillRect(0, y, w, 3);
      for (let x = 0; x < w; x += 22) {
        ctx.fillStyle = R() > 0.5 ? 'rgba(80,53,22,0.14)' : 'rgba(255,228,175,0.12)';
        ctx.fillRect(x + (y % 3) * 5, y, 11, 5);
      }
    }
  });
}

/* --------------------------------- THREE ---------------------------------- */

function newRenderer() {
  const renderer = new THREE.WebGLRenderer({
    canvas: gl,
    antialias: true,
    alpha: false,
    preserveDrawingBuffer: true,
  });
  renderer.setPixelRatio(SS);
  renderer.setSize(W, H, false);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.08;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  return renderer;
}

function setupEnvironment(scene, renderer, intensity = 0.24) {
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environment = env;
  scene.environmentIntensity = intensity;
  pmrem.dispose();
}

function makeComposer(renderer, scene, camera, strength = 0.34, radius = 0.7, threshold = 0.82) {
  const composer = new EffectComposer(renderer);
  composer.setPixelRatio(SS);
  composer.setSize(W, H);
  composer.addPass(new RenderPass(scene, camera));
  composer.addPass(new UnrealBloomPass(new THREE.Vector2(W, H), strength, radius, threshold));
  composer.addPass(new OutputPass());
  return composer;
}

function addStudioShell(scene, wallZ = -3.5) {
  const deskTex = repeatTex(darkWoodTexture(11, '#3b2619', '#22140d'), 3.2, 2.2);
  const deskBump = repeatTex(grainBumpTexture(61, 1024, 85), 3.2, 2.2);
  const deskMat = new THREE.MeshPhysicalMaterial({
    map: deskTex,
    bumpMap: deskBump,
    bumpScale: 0.2,
    roughness: 0.43,
    metalness: 0,
    clearcoat: 0.34,
    clearcoatRoughness: 0.34,
    envMapIntensity: 0.72,
  });
  const desk = new THREE.Mesh(new THREE.PlaneGeometry(44, 28), deskMat);
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  scene.add(desk);

  const wallTex = repeatTex(plasterTexture(), 4, 3);
  const wallBump = repeatTex(grainBumpTexture(71, 512, 18), 4, 3);
  const wallMat = new THREE.MeshStandardMaterial({
    map: wallTex,
    bumpMap: wallBump,
    bumpScale: 0.28,
    roughness: 1,
    metalness: 0,
  });
  const wall = new THREE.Mesh(new THREE.PlaneGeometry(44, 22), wallMat);
  wall.position.set(0, 10, wallZ);
  wall.receiveShadow = true;
  scene.add(wall);
}

function addDust(scene, count, bounds, opacity = 0.5) {
  const R = rng(41);
  const base = [];
  const positions = new Float32Array(count * 3);
  for (let i = 0; i < count; i++) {
    const p = {
      x: bounds.x[0] + R() * (bounds.x[1] - bounds.x[0]),
      y: bounds.y[0] + R() * (bounds.y[1] - bounds.y[0]),
      z: bounds.z[0] + R() * (bounds.z[1] - bounds.z[0]),
      phase: R(),
      amp: 0.4 + R() * 0.8,
    };
    base.push(p);
    positions[i * 3] = p.x;
    positions[i * 3 + 1] = p.y;
    positions[i * 3 + 2] = p.z;
  }
  const geo = new THREE.BufferGeometry();
  geo.setAttribute('position', new THREE.BufferAttribute(positions, 3));
  const mat = new THREE.PointsMaterial({
    map: softDiscTexture(),
    color: 0xffcf9a,
    size: 0.05,
    sizeAttenuation: true,
    transparent: true,
    opacity,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
  });
  const points = new THREE.Points(geo, mat);
  scene.add(points);
  return {
    points,
    update(cycle, drift = 0.12) {
      for (let i = 0; i < count; i++) {
        const p = base[i];
        const t = (p.phase + cycle) % 1;
        positions[i * 3] = p.x + Math.sin((t + p.phase) * Math.PI * 2) * drift * p.amp;
        positions[i * 3 + 1] = p.y + (t - 0.5) * drift * 2 * p.amp;
        positions[i * 3 + 2] = p.z + Math.cos((t + p.phase) * Math.PI * 2) * drift * 0.5;
      }
      geo.attributes.position.needsUpdate = true;
    },
  };
}

/* -------------------------------- COMPONENTS ------------------------------- */

function segment(parent, a, b, radius, material, radial = 16) {
  const start = new THREE.Vector3(...a);
  const end = new THREE.Vector3(...b);
  const dir = new THREE.Vector3().subVectors(end, start);
  const len = dir.length();
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(radius, radius * 0.94, len, radial), material);
  mesh.position.copy(start).addScaledVector(dir, 0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  parent.add(mesh);
  return mesh;
}

function createLamp({
  base,
  elbow,
  shade,
  target,
  shadeColor = 0x333d30,
  intensity = 30,
  angle = 0.78,
  penumbra = 0.9,
  pointIntensity = 2.2,
}) {
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a15e, metalness: 1, roughness: 0.22, envMapIntensity: 1.25 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x241f1b, metalness: 0.8, roughness: 0.34, envMapIntensity: 1.1 });
  const baseV = new THREE.Vector3(...base);
  const elbowV = new THREE.Vector3(...elbow);
  const shadeV = new THREE.Vector3(...shade);
  const targetV = new THREE.Vector3(...target);
  const dir = new THREE.Vector3().subVectors(targetV, shadeV).normalize();

  const group = new THREE.Group();
  group.position.copy(baseV);

  const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.5, 0.07, 56), dark);
  plate.position.y = 0.035;
  plate.castShadow = true;
  plate.receiveShadow = true;
  group.add(plate);
  const trim = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.013, 10, 56), brass);
  trim.rotation.x = Math.PI / 2;
  trim.position.y = 0.072;
  group.add(trim);

  const elbowL = elbowV.clone().sub(baseV);
  const attachL = shadeV.clone().sub(baseV).addScaledVector(dir, -0.24);
  segment(group, [0, 0.06, 0], elbowL.toArray(), 0.042, brass);
  const joint1 = new THREE.Mesh(new THREE.SphereGeometry(0.095, 24, 16), dark);
  joint1.position.copy(elbowL);
  joint1.castShadow = true;
  group.add(joint1);
  segment(group, elbowL.toArray(), attachL.toArray(), 0.034, brass);
  const joint2 = new THREE.Mesh(new THREE.SphereGeometry(0.075, 24, 16), dark);
  joint2.position.copy(attachL);
  joint2.castShadow = true;
  group.add(joint2);

  const shadeGroup = new THREE.Group();
  shadeGroup.position.copy(shadeV.clone().sub(baseV));
  shadeGroup.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), dir);
  group.add(shadeGroup);

  const outerMat = new THREE.MeshStandardMaterial({
    color: shadeColor,
    roughness: 0.34,
    metalness: 0.18,
    side: THREE.FrontSide,
  });
  const outer = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.52, 0.48, 56, 1, true), outerMat);
  outer.castShadow = true;
  outer.receiveShadow = true;
  shadeGroup.add(outer);

  const innerMat = new THREE.MeshStandardMaterial({
    color: 0xffc27a,
    emissive: 0xff9850,
    emissiveIntensity: 1.7,
    roughness: 0.7,
    side: THREE.BackSide,
  });
  shadeGroup.add(new THREE.Mesh(new THREE.CylinderGeometry(0.143, 0.506, 0.46, 56, 1, true), innerMat));

  const rim = new THREE.Mesh(new THREE.TorusGeometry(0.52, 0.014, 10, 56), brass);
  rim.rotation.x = Math.PI / 2;
  rim.position.y = -0.24;
  shadeGroup.add(rim);

  const topCap = new THREE.Mesh(new THREE.CylinderGeometry(0.11, 0.16, 0.08, 28), dark);
  topCap.position.y = 0.26;
  shadeGroup.add(topCap);

  const bulbMat = new THREE.MeshBasicMaterial({ color: 0xffd9a2 });
  bulbMat.color.multiplyScalar(4.5);
  const bulb = new THREE.Mesh(new THREE.SphereGeometry(0.092, 24, 16), bulbMat);
  bulb.position.y = -0.15;
  shadeGroup.add(bulb);

  // kabel
  const cordCurve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.28, 0.035, 0.14),
    new THREE.Vector3(0.75, 0.03, 0.55),
    new THREE.Vector3(1.1, 0.025, 1.0),
    new THREE.Vector3(1.5, 0.025, 1.15),
  ]);
  const cord = new THREE.Mesh(
    new THREE.TubeGeometry(cordCurve, 28, 0.018, 8, false),
    new THREE.MeshStandardMaterial({ color: 0x171310, roughness: 0.62 })
  );
  cord.castShadow = true;
  group.add(cord);

  const spot = new THREE.SpotLight(0xffbd7d, intensity, 20, angle, penumbra, 2);
  spot.position.copy(shadeV).addScaledVector(dir, 0.3);
  spot.target.position.copy(targetV);
  spot.castShadow = true;
  spot.shadow.mapSize.set(4096, 4096);
  spot.shadow.bias = -0.0004;
  spot.shadow.normalBias = 0.02;
  spot.shadow.radius = 4;
  spot.shadow.camera.near = 0.4;
  spot.shadow.camera.far = 24;

  const point = new THREE.PointLight(0xffb26b, pointIntensity, 4.2, 2);
  point.position.copy(shadeV).addScaledVector(dir, 0.36);

  return { group, spot, point, bulbMat };
}

function makeMug({ position, scale = 1, rotationY = 0 }) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.rotation.y = rotationY;
  group.scale.setScalar(scale);

  const stone = new THREE.MeshPhysicalMaterial({
    map: speckleTexture('#e4d5bd', 13),
    bumpMap: grainBumpTexture(19, 256, 6),
    bumpScale: 0.06,
    roughness: 0.26,
    clearcoat: 0.9,
    clearcoatRoughness: 0.12,
    envMapIntensity: 1.0,
  });
  const woodMat = new THREE.MeshPhysicalMaterial({
    map: repeatTex(darkWoodTexture(5, '#4b3020', '#26170f'), 1.2, 1.2),
    roughness: 0.5,
    clearcoat: 0.25,
  });

  const coaster = new THREE.Mesh(new THREE.CylinderGeometry(0.56, 0.58, 0.024, 56), woodMat);
  coaster.position.y = 0.012;
  coaster.castShadow = true;
  coaster.receiveShadow = true;
  group.add(coaster);

  const profile = [
    [0.0, 0.03],
    [0.28, 0.03],
    [0.33, 0.08],
    [0.385, 0.36],
    [0.395, 0.63],
    [0.4, 0.67],
    [0.385, 0.69],
    [0.372, 0.67],
    [0.367, 0.63],
    [0.36, 0.37],
    [0.31, 0.11],
    [0.0, 0.095],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const body = new THREE.Mesh(new THREE.LatheGeometry(profile, 64), stone);
  body.position.y = 0.025;
  body.castShadow = true;
  body.receiveShadow = true;
  group.add(body);

  const coffee = new THREE.Mesh(
    new THREE.CircleGeometry(0.362, 48),
    new THREE.MeshPhysicalMaterial({ color: 0x2a160d, roughness: 0.2, clearcoat: 0.5, clearcoatRoughness: 0.2 })
  );
  coffee.rotation.x = -Math.PI / 2;
  coffee.position.y = 0.025 + 0.58;
  group.add(coffee);

  const curve = new THREE.CatmullRomCurve3([
    new THREE.Vector3(0.36, 0.58, 0),
    new THREE.Vector3(0.6, 0.55, 0),
    new THREE.Vector3(0.69, 0.42, 0),
    new THREE.Vector3(0.64, 0.26, 0),
    new THREE.Vector3(0.36, 0.22, 0),
  ]);
  const handle = new THREE.Mesh(new THREE.TubeGeometry(curve, 32, 0.038, 14, false), stone);
  handle.castShadow = true;
  handle.receiveShadow = true;
  group.add(handle);

  return group;
}

function makeBook({ w, h, d, color, pagesTexture }) {
  const group = new THREE.Group();
  const coverMat = new THREE.MeshPhysicalMaterial({ color, roughness: 0.74, metalness: 0, sheen: 0.5, sheenRoughness: 0.75, sheenColor: new THREE.Color(0xd9c4a8) });
  const pageMat = new THREE.MeshStandardMaterial({
    map: pagesTexture || speckleTexture('#e5d6bd', 9),
    roughness: 0.92,
  });
  const pages = new THREE.Mesh(new RoundedBoxGeometry(w - 0.09, h - 0.055, d - 0.07, 2, 0.012), pageMat);
  pages.position.x = 0.025;
  pages.castShadow = true;
  pages.receiveShadow = true;
  group.add(pages);

  const top = new THREE.Mesh(new RoundedBoxGeometry(w, 0.032, d, 2, 0.014), coverMat);
  top.position.y = h / 2 - 0.016;
  top.castShadow = true;
  top.receiveShadow = true;
  group.add(top);

  const bottom = new THREE.Mesh(new RoundedBoxGeometry(w, 0.032, d, 2, 0.014), coverMat);
  bottom.position.y = -h / 2 + 0.016;
  bottom.castShadow = true;
  bottom.receiveShadow = true;
  group.add(bottom);

  const spine = new THREE.Mesh(new RoundedBoxGeometry(0.06, h, d, 2, 0.022), coverMat);
  spine.position.x = -w / 2 + 0.028;
  spine.castShadow = true;
  spine.receiveShadow = true;
  group.add(spine);
  return group;
}

function makeLeafGeometry(len, width) {
  const shape = new THREE.Shape();
  shape.moveTo(0, 0);
  shape.bezierCurveTo(width * 0.56, len * 0.2, width * 0.5, len * 0.68, 0, len);
  shape.bezierCurveTo(-width * 0.5, len * 0.68, -width * 0.56, len * 0.2, 0, 0);
  const geo = new THREE.ShapeGeometry(shape, 18);
  const pos = geo.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i);
    const y = pos.getY(i);
    const t = y / len;
    pos.setZ(i, -0.3 * len * t * t + 0.14 * Math.abs(x));
  }
  geo.rotateX(Math.PI / 2);
  geo.computeVertexNormals();
  return geo;
}

function makePlant({ position, scale = 1 }) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.scale.setScalar(scale);

  const potMat = new THREE.MeshPhysicalMaterial({
    map: speckleTexture('#2e2924', 3),
    roughness: 0.42,
    clearcoat: 0.35,
    clearcoatRoughness: 0.35,
  });
  const potProfile = [
    [0.0, 0.0],
    [0.25, 0.0],
    [0.29, 0.04],
    [0.345, 0.42],
    [0.365, 0.45],
    [0.365, 0.5],
    [0.335, 0.5],
  ].map(([x, y]) => new THREE.Vector2(x, y));
  const pot = new THREE.Mesh(new THREE.LatheGeometry(potProfile, 56), potMat);
  pot.castShadow = true;
  pot.receiveShadow = true;
  group.add(pot);
  const soil = new THREE.Mesh(
    new THREE.CircleGeometry(0.33, 40),
    new THREE.MeshStandardMaterial({ color: 0x1b130d, roughness: 1 })
  );
  soil.rotation.x = -Math.PI / 2;
  soil.position.y = 0.462;
  group.add(soil);

  const leafMats = [
    new THREE.MeshStandardMaterial({ color: 0x5f6d45, roughness: 0.62, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x6f7d50, roughness: 0.62, side: THREE.DoubleSide }),
    new THREE.MeshStandardMaterial({ color: 0x4c5938, roughness: 0.62, side: THREE.DoubleSide }),
  ];
  const stemMat = new THREE.MeshStandardMaterial({ color: 0x4f5c38, roughness: 0.7 });
  const specs = [
    { angle: 0.35, r: 0.34, h: 1.02, tilt: 0.28, len: 0.78, width: 0.32, mat: 0 },
    { angle: 1.25, r: 0.26, h: 0.86, tilt: 0.5, len: 0.66, width: 0.28, mat: 1 },
    { angle: 2.25, r: 0.36, h: 1.08, tilt: 0.16, len: 0.82, width: 0.34, mat: 2 },
    { angle: 3.2, r: 0.3, h: 0.92, tilt: 0.4, len: 0.7, width: 0.3, mat: 0 },
    { angle: 4.15, r: 0.25, h: 0.78, tilt: 0.58, len: 0.6, width: 0.27, mat: 1 },
    { angle: 5.1, r: 0.37, h: 1.0, tilt: 0.22, len: 0.76, width: 0.32, mat: 2 },
    { angle: 0.9, r: 0.12, h: 1.16, tilt: 0.05, len: 0.62, width: 0.24, mat: 1 },
  ];
  const leaves = [];
  specs.forEach((s, i) => {
    const end = new THREE.Vector3(Math.sin(s.angle) * s.r, s.h, Math.cos(s.angle) * s.r);
    const mid = new THREE.Vector3(Math.sin(s.angle) * s.r * 0.35, 0.46 + (s.h - 0.46) * 0.62, Math.cos(s.angle) * s.r * 0.35);
    const curve = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.46, 0), mid, end]);
    const stem = new THREE.Mesh(new THREE.TubeGeometry(curve, 18, 0.012, 8, false), stemMat);
    stem.castShadow = true;
    group.add(stem);
    const pivot = new THREE.Group();
    pivot.position.copy(end);
    pivot.rotation.y = s.angle;
    group.add(pivot);
    const leaf = new THREE.Mesh(makeLeafGeometry(s.len, s.width), leafMats[s.mat]);
    leaf.rotation.x = -s.tilt;
    leaf.castShadow = true;
    leaf.receiveShadow = true;
    pivot.add(leaf);
    leaves.push({ pivot, phase: i * 1.07 });
  });

  return { group, leaves };
}

function makeNotebook({ position, rotationY = 0 }) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.rotation.y = rotationY;

  const leather = new THREE.MeshStandardMaterial({ color: 0x2b211b, roughness: 0.72 });
  const cover = new THREE.Mesh(new RoundedBoxGeometry(1.98, 0.055, 1.36, 3, 0.03), leather);
  cover.position.y = 0.0275;
  cover.castShadow = true;
  cover.receiveShadow = true;
  group.add(cover);

  const pages = new THREE.Mesh(
    new RoundedBoxGeometry(1.86, 0.085, 1.24, 3, 0.014),
    new THREE.MeshStandardMaterial({ map: speckleTexture('#e7d9c2', 17), roughness: 0.93 })
  );
  pages.position.y = 0.0975;
  pages.castShadow = true;
  pages.receiveShadow = true;
  group.add(pages);

  const ribbon = new THREE.Mesh(
    new THREE.BoxGeometry(0.075, 0.01, 0.58),
    new THREE.MeshStandardMaterial({ color: 0xb24f35, roughness: 0.75 })
  );
  ribbon.position.set(0.36, 0.145, 0.52);
  ribbon.rotation.y = 0.04;
  ribbon.castShadow = true;
  group.add(ribbon);

  const noteTex = canvasTex(1100, 740, (ctx, w, h) => {
    ctx.fillStyle = '#eee1cb';
    ctx.fillRect(0, 0, w, h);
    const R = rng(23);
    for (let i = 0; i < 1500; i++) {
      ctx.fillStyle = R() > 0.5 ? 'rgba(95,70,45,0.05)' : 'rgba(255,248,232,0.12)';
      ctx.fillRect(R() * w, R() * h, 2.2, 1.6);
    }
    for (let y = 178; y < h - 40; y += 62) {
      ctx.strokeStyle = 'rgba(74,56,40,0.2)';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(46, y);
      ctx.lineTo(w - 46, y);
      ctx.stroke();
    }
    ctx.strokeStyle = 'rgba(176,77,50,0.42)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(112, 30);
    ctx.lineTo(112, h - 30);
    ctx.stroke();
    ctx.fillStyle = '#33261d';
    ctx.font = '700 92px Fraunces';
    ctx.fillText('Catatan', 152, 132);
    ctx.font = '500 34px "DM Mono"';
    ctx.fillStyle = '#6f5947';
    ctx.fillText('meja kerja & ide', 156, 178);
    const rows = ['sketsa lampu meja', 'rapikan catatan', 'kirim progres'];
    rows.forEach((row, i) => {
      const y = 288 + i * 112;
      ctx.strokeStyle = '#a54a31';
      ctx.lineWidth = 4;
      ctx.strokeRect(154, y - 36, 42, 42);
      if (i === 0) {
        ctx.beginPath();
        ctx.moveTo(162, y - 14);
        ctx.lineTo(172, y - 2);
        ctx.lineTo(190, y - 28);
        ctx.stroke();
      }
      ctx.fillStyle = '#49372a';
      ctx.font = '500 42px "DM Mono"';
      ctx.fillText(row, 222, y);
    });
    ctx.strokeStyle = 'rgba(116,86,58,0.55)';
    ctx.lineWidth = 4;
    ctx.beginPath();
    ctx.moveTo(780, 590);
    ctx.bezierCurveTo(840, 540, 900, 640, 960, 590);
    ctx.bezierCurveTo(990, 565, 1010, 600, 1032, 580);
    ctx.stroke();
  });
  const paperTop = new THREE.Mesh(
    new THREE.PlaneGeometry(1.78, 1.16),
    new THREE.MeshStandardMaterial({ map: noteTex, roughness: 0.94 })
  );
  paperTop.rotation.x = -Math.PI / 2;
  paperTop.position.set(0, 0.142, 0);
  paperTop.receiveShadow = true;
  group.add(paperTop);
  return group;
}

function makePen({ position, rotationY = 0 }) {
  const group = new THREE.Group();
  group.position.set(...position);
  group.rotation.y = rotationY;
  const brass = new THREE.MeshStandardMaterial({ color: 0xc9a15e, metalness: 1, roughness: 0.22 });
  const dark = new THREE.MeshStandardMaterial({ color: 0x201c19, metalness: 0.5, roughness: 0.4 });

  const body = new THREE.Mesh(new THREE.CylinderGeometry(0.034, 0.038, 0.62, 28), dark);
  body.rotation.z = Math.PI / 2;
  body.castShadow = true;
  group.add(body);

  const band = new THREE.Mesh(new THREE.CylinderGeometry(0.039, 0.039, 0.05, 28), brass);
  band.rotation.z = Math.PI / 2;
  band.position.x = 0.29;
  group.add(band);

  const grip = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.034, 0.2, 28), brass);
  grip.rotation.z = -Math.PI / 2;
  grip.position.x = 0.415;
  grip.castShadow = true;
  group.add(grip);

  const tip = new THREE.Mesh(new THREE.ConeGeometry(0.02, 0.085, 20), brass);
  tip.rotation.z = -Math.PI / 2;
  tip.position.x = 0.5575;
  group.add(tip);

  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.037, 0.037, 0.22, 28), brass);
  cap.rotation.z = Math.PI / 2;
  cap.position.x = -0.4;
  cap.castShadow = true;
  group.add(cap);

  const clip = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.014, 0.028), brass);
  clip.position.set(-0.41, 0.045, 0);
  group.add(clip);
  return group;
}

function addSteam(parent, origin, { wisps = 3, puffs = 10, spread = 1.0 } = {}) {
  const map = smokeTexture();
  const out = [];
  for (let w = 0; w < wisps; w++) {
    for (let k = 0; k < puffs; k++) {
      const mat = new THREE.SpriteMaterial({
        map,
        color: 0xffe4c8,
        transparent: true,
        opacity: 0,
        depthWrite: false,
        blending: THREE.AdditiveBlending,
      });
      const sprite = new THREE.Sprite(mat);
      sprite.renderOrder = 4;
      parent.add(sprite);
      out.push({ sprite, wisp: w, k });
    }
  }
  return {
    update(cycle) {
      for (const { sprite, wisp, k } of out) {
        const u = (cycle + wisp / wisps + k / puffs) % 1;
        const sway = (u * 2.1 + wisp * 0.7) * Math.PI * 2;
        const x = origin.x + Math.sin(sway) * (0.04 + 0.2 * u) * spread + (wisp - 1) * 0.05;
        const y = origin.y + u * 1.3 * spread;
        const z = origin.z + Math.cos(sway) * 0.08 * spread;
        sprite.position.set(x, y, z);
        const s = (0.26 + 0.56 * u) * spread;
        sprite.scale.set(s, s * 1.25, 1);
        sprite.material.rotation = Math.sin(sway) * 0.5;
        sprite.material.opacity = 0.15 * Math.sin(Math.PI * u);
      }
    },
  };
}

function addKeycaps(group, materials) {
  const cols = 12;
  const rows = 4;
  const kw = 0.272;
  const kd = 0.268;
  const gap = 0.055;
  const keyGeo = new RoundedBoxGeometry(kw, 0.115, kd, 2, 0.032);
  const startX = -((cols * kw + (cols - 1) * gap) / 2 - kw / 2);
  const startZ = -((rows * kd + (rows - 1) * gap) / 2 - kd / 2);
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      let material = materials.key;
      if (r === 0 && c === 0) material = materials.accent;
      if (r === 0 && c === cols - 1) material = materials.green;
      if (r === 3 && c === 5) material = materials.accent;
      if ((r + c) % 7 === 3) material = materials.keyLight;
      const key = new THREE.Mesh(keyGeo, material);
      key.position.set(startX + c * (kw + gap), 0.2, startZ + r * (kd + gap));
      key.castShadow = true;
      key.receiveShadow = true;
      group.add(key);
    }
  }
}

/* ---------------------------------- HERO ---------------------------------- */

function buildHero() {
  const renderer = newRenderer();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  setupEnvironment(scene, renderer, 0.2);
  addStudioShell(scene, -3.6);

  const camera = new THREE.PerspectiveCamera(33, W / H, 0.1, 80);
  const look = new THREE.Vector3(2.5, 1.15, 0);
  const base = new THREE.Vector3(2.0, 2.9, 8.6);
  camera.position.copy(base);
  camera.lookAt(look);

  scene.add(new THREE.HemisphereLight(0xffe6cd, 0x120c08, 0.18));
  const rim = new THREE.DirectionalLight(0x9fb4cc, 0.55);
  rim.position.set(-6, 4.5, -2);
  scene.add(rim);
  const wash = new THREE.PointLight(0xffa86a, 22, 15, 2);
  wash.position.set(7.2, 4.4, -1.0);
  scene.add(wash);

  const lamp = createLamp({
    base: [7.35, 0, -0.85],
    elbow: [7.5, 1.95, -1.05],
    shade: [6.25, 2.9, 0.15],
    target: [4.9, 0.15, 0.55],
    shadeColor: 0x323c30,
    intensity: 42,
    angle: 0.82,
    pointIntensity: 2.4,
  });
  scene.add(lamp.group, lamp.spot, lamp.spot.target, lamp.point);

  // Buku bertumpuk
  const pagesTex = speckleTexture('#e3d3b9', 9);
  const bookStack = new THREE.Group();
  bookStack.position.set(3.35, 0, -0.95);
  bookStack.rotation.y = -0.16;
  scene.add(bookStack);
  const bookDefs = [
    { w: 2.16, h: 0.3, d: 1.56, color: 0x2c382e, ry: 0.1, x: -0.05, z: 0.02 },
    { w: 2.05, h: 0.25, d: 1.48, color: 0xcdb99d, ry: -0.07, x: 0.05, z: -0.02 },
    { w: 2.16, h: 0.3, d: 1.56, color: 0xa1442f, ry: 0.03, x: 0, z: 0 },
  ];
  let stackY = 0;
  let topBook = null;
  bookDefs.forEach((b) => {
    const book = makeBook({ ...b, pagesTexture: pagesTex });
    book.position.set(b.x, stackY + b.h / 2, b.z);
    book.rotation.y = b.ry;
    bookStack.add(book);
    topBook = book;
    stackY += b.h;
  });
  const coverTex = canvasTex(900, 650, (ctx, w, h) => {
    ctx.fillStyle = '#a1442f';
    ctx.fillRect(0, 0, w, h);
    ctx.strokeStyle = 'rgba(243,226,201,0.5)';
    ctx.lineWidth = 4;
    ctx.strokeRect(36, 36, w - 72, h - 72);
    ctx.fillStyle = '#f2e3cb';
    ctx.font = '700 132px Fraunces';
    ctx.fillText('Catatan', 82, 262);
    ctx.font = '500 38px "DM Mono"';
    ctx.fillStyle = 'rgba(242,227,203,0.82)';
    ctx.fillText('RENCANA & IDE', 86, 334);
    ctx.fillText('2026', 86, 388);
    ctx.fillStyle = '#ecd0ae';
    ctx.font = '500 32px "DM Mono"';
    ctx.fillText('KAPTEN', 86, 566);
    ctx.strokeStyle = 'rgba(243,226,201,0.45)';
    ctx.lineWidth = 2.5;
    ctx.beginPath();
    ctx.moveTo(296, 552);
    ctx.lineTo(818, 552);
    ctx.stroke();
  });
  const cover = new THREE.Mesh(
    new THREE.PlaneGeometry(2.02, 1.42),
    new THREE.MeshStandardMaterial({ map: coverTex, roughness: 0.82 })
  );
  cover.rotation.x = -Math.PI / 2;
  cover.position.y = 0.3 / 2 + 0.004;
  cover.receiveShadow = true;
  topBook.add(cover);

  // Notebook, pen, mug, plant
  const notebook = makeNotebook({ position: [4.55, 0, 1.12], rotationY: -0.16 });
  scene.add(notebook);
  const pen = makePen({ position: [4.78, 0.165, 1.36], rotationY: -0.42 });
  scene.add(pen);

  const mug = makeMug({ position: [5.86, 0, -0.18], scale: 1.02 });
  scene.add(mug);
  const steam = addSteam(scene, { x: 5.86, y: 0.72, z: -0.18 }, { wisps: 3, puffs: 10, spread: 1.0 });

  const plant = makePlant({ position: [2.75, 0, 1.22], scale: 1.06 });
  scene.add(plant.group);

  const dust = addDust(scene, 64, { x: [3.6, 6.9], y: [0.6, 3.1], z: [-1.2, 1.6] }, 0.42);

  overlay.innerHTML = `
    <div class="hero-scrim"></div>
    <div class="hero-copy">
      <div class="hero-eyebrow">Muhammad Mufid Ihsan</div>
      <h1>AI Engineer<br>Cohort at <em>Asah</em></h1>
      <div class="hero-rule"></div>
      <div class="hero-role">Led by Dicoding Supported by Goto |</div>
      <p class="hero-bio">Informatics Engineering Student at Universitas Muhammadiyah Riau.</p>
    </div>`;

  const composer = makeComposer(renderer, scene, camera, 0.36, 0.72, 0.84);
  function update(frame) {
    const cycle = frame / 60;
    const a = cycle * Math.PI * 2;
    camera.position.set(
      base.x + Math.sin(a) * 0.1,
      base.y + Math.sin(a * 2 + 0.6) * 0.035,
      base.z + Math.cos(a) * 0.1
    );
    camera.lookAt(look.x, look.y, look.z);
    for (const { pivot, phase } of plant.leaves) {
      pivot.rotation.z = 0.045 * Math.sin(a + phase);
    }
    steam.update(cycle);
    dust.update(cycle, 0.14);
    lamp.point.intensity = 2.4 + 0.12 * Math.sin(a * 3);
  }
  return { update, render: () => composer.render(), frames: 60 };
}

/* --------------------------------- SKILLS --------------------------------- */

const SKILL_ROWS = [
  ['01', 'AI & Backend', 'Gemini API, Express, Supabase'],
  ['02', 'Web', 'React, Vite, TypeScript, Tailwind CSS'],
  ['03', 'Mobile', 'React Native, Expo'],
  ['04', '3D & Motion', 'Three.js, GSAP, Framer Motion'],
  ['05', 'Dasar & Deploy', 'Java, Vercel'],
  ['06', 'Tools', 'OpenCode, DeepSeek, Hermes, Claude Code'],
];

function buildSkills() {
  const renderer = newRenderer();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  setupEnvironment(scene, renderer, 0.22);
  addStudioShell(scene, -3.4);

  const camera = new THREE.PerspectiveCamera(34, W / H, 0.1, 80);
  const look = new THREE.Vector3(1.2, 0.55, 0);
  const base = new THREE.Vector3(0.6, 4.5, 7.3);
  camera.position.copy(base);
  camera.lookAt(look);

  scene.add(new THREE.HemisphereLight(0xffe6cd, 0x120c08, 0.16));
  const rim = new THREE.DirectionalLight(0x9db2c8, 0.6);
  rim.position.set(5, 4.5, -3);
  scene.add(rim);
  const wash = new THREE.PointLight(0xffa86a, 16, 13, 2);
  wash.position.set(-0.8, 4.2, -0.8);
  scene.add(wash);

  const lamp = createLamp({
    base: [-3.72, 0, -0.82],
    elbow: [-3.62, 1.95, -1.02],
    shade: [-2.15, 2.62, 0.05],
    target: [-1.05, 0.2, 0.82],
    shadeColor: 0x3a4033,
    intensity: 46,
    angle: 0.84,
    pointIntensity: 2.4,
  });
  scene.add(lamp.group, lamp.spot, lamp.spot.target, lamp.point);

  // Keyboard ortholinear
  const keyboard = new THREE.Group();
  keyboard.position.set(-1.42, 0, 1.02);
  keyboard.rotation.y = 0.1;
  scene.add(keyboard);
  const alu = new THREE.MeshStandardMaterial({ color: 0x27231f, metalness: 0.88, roughness: 0.32, envMapIntensity: 1.15 });
  const caseMesh = new THREE.Mesh(new RoundedBoxGeometry(4.18, 0.2, 1.64, 4, 0.07), alu);
  caseMesh.position.y = 0.1;
  caseMesh.castShadow = true;
  caseMesh.receiveShadow = true;
  keyboard.add(caseMesh);
  const plate = new THREE.Mesh(
    new THREE.BoxGeometry(3.98, 0.02, 1.44),
    new THREE.MeshStandardMaterial({ color: 0x181512, roughness: 0.55, metalness: 0.4 })
  );
  plate.position.y = 0.205;
  plate.receiveShadow = true;
  keyboard.add(plate);
  addKeycaps(keyboard, {
    key: new THREE.MeshPhysicalMaterial({ color: 0x3b342d, roughness: 0.48, metalness: 0.05, clearcoat: 0.3, clearcoatRoughness: 0.5 }),
    keyLight: new THREE.MeshPhysicalMaterial({ color: 0x4b433b, roughness: 0.46, metalness: 0.05, clearcoat: 0.3, clearcoatRoughness: 0.5 }),
    accent: new THREE.MeshPhysicalMaterial({ color: 0xab4d34, roughness: 0.46, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.45 }),
    green: new THREE.MeshPhysicalMaterial({ color: 0x425240, roughness: 0.46, metalness: 0.05, clearcoat: 0.35, clearcoatRoughness: 0.45 }),
  });
  const badge = new THREE.Mesh(
    new THREE.BoxGeometry(1.0, 0.026, 0.012),
    new THREE.MeshStandardMaterial({ color: 0xc9a15e, metalness: 1, roughness: 0.28 })
  );
  badge.position.set(0, 0.11, 0.83);
  keyboard.add(badge);

  const mug = makeMug({ position: [-0.02, 0, -1.22], scale: 0.95, rotationY: 0.5 });
  scene.add(mug);
  const steam = addSteam(scene, { x: -0.02, y: 0.68, z: -1.22 }, { wisps: 3, puffs: 10, spread: 0.86 });

  const plant = makePlant({ position: [-3.4, 0, 1.25], scale: 0.98 });
  scene.add(plant.group);

  const notebook = makeNotebook({ position: [0.38, 0, -1.62], rotationY: 0.28 });
  scene.add(notebook);
  const pen = makePen({ position: [0.66, 0.165, -1.38], rotationY: 0.62 });
  scene.add(pen);

  const dust = addDust(scene, 56, { x: [-3.3, 1.0], y: [0.5, 3.0], z: [-1.4, 1.5] }, 0.38);

  overlay.innerHTML = `
    <div class="skills-scrim"></div>
    <div class="skills-copy">
      <div class="skills-kicker">Skill</div>
      <div class="skills-title">Perangkat kerja</div>
      <ul class="skills-list">
        ${SKILL_ROWS.map(
          ([n, cat, items]) =>
            `<li class="skills-row"><span class="skills-num">${n}</span><span class="skills-cat">${cat}</span><span class="skills-items">${items}</span></li>`
        ).join('')}
      </ul>
    </div>`;

  const composer = makeComposer(renderer, scene, camera, 0.34, 0.72, 0.84);
  const frames = 48;
  function update(frame = 0) {
    const cycle = frame / frames;
    const a = cycle * Math.PI * 2;
    camera.position.set(
      base.x + Math.sin(a) * 0.16,
      base.y + Math.sin(a * 2 + 0.4) * 0.05,
      base.z + Math.cos(a) * 0.16
    );
    camera.lookAt(look);
    steam.update(cycle);
    dust.update(cycle, 0.14);
    for (const { pivot, phase } of plant.leaves) {
      pivot.rotation.z = 0.04 * Math.sin(a + phase);
    }
    lamp.point.intensity = 2.4 + 0.12 * Math.sin(a * 3 + 0.8);
  }
  return { update, render: () => composer.render(), frames };
}

/* ------------------------------- CONTRIBUTION ------------------------------ */

const BLOCK_LEVELS = [
  { color: '#6e3f25', emissive: '#32160a', ei: 0.30, rough: 0.5, metal: 0.25 },
  { color: '#a2572d', emissive: '#6b2a0e', ei: 0.5, rough: 0.46, metal: 0.18 },
  { color: '#d17c3e', emissive: '#a84618', ei: 0.78, rough: 0.42, metal: 0.1 },
  { color: '#f2aa62', emissive: '#ff8636', ei: 1.15, rough: 0.38, metal: 0.06 },
];

function monthLabels(stats) {
  const short = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const labels = [];
  let prev = -1;
  stats.weeks.forEach((week, col) => {
    const marker = week.find((d) => new Date(`${d.date}T00:00:00Z`).getUTCDate() <= 7);
    if (!marker) return;
    const month = new Date(`${marker.date}T00:00:00Z`).getUTCMonth();
    if (month !== prev) {
      labels.push({ col, text: short[month] });
      prev = month;
    }
  });
  return labels;
}

function buildContrib(stats) {
  const renderer = newRenderer();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  setupEnvironment(scene, renderer, 0.2);
  scene.fog = new THREE.FogExp2(BG, 0.011);

  addStudioShell(scene, -6);

  const camera = new THREE.PerspectiveCamera(31, W / H, 0.1, 90);
  const look = new THREE.Vector3(1.65, 0.35, 0);
  const baseOffset = new THREE.Vector3(0.55, 6.5, 11.9);
  camera.position.copy(look).add(baseOffset);
  camera.lookAt(look);

  scene.add(new THREE.HemisphereLight(0xffe3c8, 0x120c08, 0.16));
  const rim = new THREE.DirectionalLight(0x93a8bd, 0.55);
  rim.position.set(7, 5, -6);
  scene.add(rim);

  const key = new THREE.SpotLight(0xffb377, 190, 26, 0.62, 0.9, 2);
  key.position.set(3.2 - 4.2, 7.4, 4.6);
  key.target.position.set(3.2, 0.35, 0);
  key.castShadow = true;
  key.shadow.mapSize.set(4096, 4096);
  key.shadow.bias = -0.0005;
  key.shadow.normalBias = 0.02;
  key.shadow.radius = 4;
  key.shadow.camera.near = 2;
  key.shadow.camera.far = 24;
  scene.add(key, key.target);

  const glow = new THREE.PointLight(0xff9d5c, 26, 12, 2);
  glow.position.set(7.4, 2.6, -1.8);
  scene.add(glow);

  const nx = stats.weeks.length;
  const spacingX = 0.145;
  const spacingZ = 0.29;
  const bx = 3.28;
  const bz = 0.08;
  const boardW = 8.35;
  const boardD = 3.35;

  const slabMat = new THREE.MeshPhysicalMaterial({
    map: repeatTex(darkWoodTexture(17, '#3a2418', '#1c100a'), 1.6, 0.8),
    bumpMap: repeatTex(grainBumpTexture(73, 1024, 60), 1.6, 0.8),
    bumpScale: 0.18,
    roughness: 0.36,
    clearcoat: 0.42,
    clearcoatRoughness: 0.3,
    envMapIntensity: 0.85,
  });
  const slab = new THREE.Mesh(new RoundedBoxGeometry(boardW, 0.2, boardD, 4, 0.06), slabMat);
  slab.position.set(bx, -0.1, bz);
  slab.castShadow = true;
  slab.receiveShadow = true;
  scene.add(slab);

  const gridLeft = bx - (nx * spacingX) / 2;
  const labels = monthLabels(stats);
  const topTex = canvasTex(2048, 820, (ctx, w, h) => {
    const g = ctx.createLinearGradient(0, 0, w, h);
    g.addColorStop(0, '#241811');
    g.addColorStop(0.5, '#180f0b');
    g.addColorStop(1, '#21150f');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, w, h);
    const R = rng(29);
    for (let i = 0; i < 110; i++) {
      const y0 = R() * h;
      ctx.beginPath();
      ctx.moveTo(0, y0);
      for (let x = 0; x <= w; x += 48) {
        ctx.lineTo(x, y0 + Math.sin(x * 0.006 + i) * 8 + (R() - 0.5) * 4);
      }
      ctx.strokeStyle = R() > 0.5 ? 'rgba(0,0,0,0.25)' : 'rgba(190,128,70,0.07)';
      ctx.lineWidth = 1.5 + R() * 3;
      ctx.stroke();
    }
    ctx.fillStyle = '#b78756';
    ctx.font = '500 38px "DM Mono"';
    for (const label of labels) {
      const worldX = gridLeft + label.col * spacingX + 0.02;
      const px = ((worldX - (bx - boardW / 2)) / boardW) * w;
      ctx.fillText(label.text, Math.max(36, px), h - 88);
    }
    ctx.strokeStyle = 'rgba(183,135,86,0.34)';
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(70, h - 62);
    ctx.lineTo(w - 70, h - 62);
    ctx.stroke();
    ctx.strokeStyle = 'rgba(183,135,86,0.2)';
    ctx.lineWidth = 2;
    ctx.strokeRect(34, 34, w - 68, h - 68);
  });
  const topPlane = new THREE.Mesh(
    new THREE.PlaneGeometry(boardW, boardD),
    new THREE.MeshStandardMaterial({ map: topTex, roughness: 0.62, metalness: 0.2 })
  );
  topPlane.rotation.x = -Math.PI / 2;
  topPlane.position.set(bx, 0.004, bz);
  topPlane.receiveShadow = true;
  scene.add(topPlane);

  const zeroMat = new THREE.MeshPhysicalMaterial({ color: 0x3a2a1f, roughness: 0.46, metalness: 0.35, clearcoat: 0.25, clearcoatRoughness: 0.4 });
  const levelMats = BLOCK_LEVELS.map(
    (l) =>
      new THREE.MeshPhysicalMaterial({
        color: l.color,
        emissive: l.emissive,
        emissiveIntensity: l.ei,
        roughness: l.rough * 0.85,
        metalness: l.metal,
        clearcoat: 0.4,
        clearcoatRoughness: 0.28,
      })
  );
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
        tile.scale.y = 0.014;
        tile.position.set(x, 0.007, z);
        tile.receiveShadow = true;
        scene.add(tile);
        continue;
      }
      const t = Math.sqrt(count / stats.peak);
      const h = 0.12 + 1.62 * t;
      const level = Math.min(3, Math.floor(t * 4));
      const block = new THREE.Mesh(blockGeo, levelMats[level]);
      block.scale.y = h;
      block.position.set(x, h / 2, z);
      block.castShadow = true;
      block.receiveShadow = true;
      scene.add(block);
    }
  }

  const dust = addDust(scene, 70, { x: [0.2, 7.2], y: [0.7, 3.4], z: [-1.4, 1.8] }, 0.5);

  overlay.innerHTML = `
    <div class="contrib-scrim"></div>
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

  const composer = makeComposer(renderer, scene, camera, 0.46, 0.72, 0.82);
  const frames = 40;
  function update(frame) {
    const cycle = frame / frames;
    const a = cycle * Math.PI * 2;
    const yaw = 0.09 + 0.15 * Math.sin(a);
    const ox = baseOffset.x * Math.cos(yaw) + baseOffset.z * Math.sin(yaw);
    const oz = -baseOffset.x * Math.sin(yaw) + baseOffset.z * Math.cos(yaw);
    camera.position.set(
      look.x + ox,
      look.y + baseOffset.y + 0.07 * Math.sin(a * 2 + 0.5),
      look.z + oz
    );
    camera.lookAt(look.x, look.y, look.z);
    dust.update(cycle, 0.16);
    glow.intensity = 26 + 2.2 * Math.sin(a * 2 + 0.4);
  }
  return { update, render: () => composer.render(), frames };
}

/* -------------------------------- LANGUAGES ------------------------------- */

const LANG_FRAMES = 48;

function buildLanguages(stats) {
  const renderer = newRenderer();
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(BG);
  setupEnvironment(scene, renderer, 0.24);
  scene.fog = new THREE.FogExp2(BG, 0.02);

  const desk = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 12),
    new THREE.MeshPhysicalMaterial({
      map: repeatTex(darkWoodTexture(23, '#3b2619', '#20130c'), 2.2, 1.0),
      bumpMap: repeatTex(grainBumpTexture(67, 1024, 80), 2.2, 1.0),
      bumpScale: 0.22,
      roughness: 0.4,
      clearcoat: 0.42,
      clearcoatRoughness: 0.3,
      envMapIntensity: 0.78,
    })
  );
  desk.rotation.x = -Math.PI / 2;
  desk.receiveShadow = true;
  scene.add(desk);

  const wall = new THREE.Mesh(
    new THREE.PlaneGeometry(30, 10),
    new THREE.MeshStandardMaterial({ color: 0x17110e, roughness: 1 })
  );
  wall.position.set(0, 4.5, -3.6);
  scene.add(wall);

  const camera = new THREE.PerspectiveCamera(30, W / H, 0.1, 60);
  const look = new THREE.Vector3(0, 0.45, 0);
  const base = new THREE.Vector3(0, 2.7, 5.2);
  camera.position.copy(base);
  camera.lookAt(look);

  scene.add(new THREE.HemisphereLight(0xffe3c8, 0x120c08, 0.14));
  const rim = new THREE.DirectionalLight(0x93a8bd, 0.5);
  rim.position.set(-6, 4, -4);
  scene.add(rim);

  const sweep = new THREE.SpotLight(0xffc38a, 150, 24, 0.72, 0.95, 2);
  sweep.position.set(0, 5.2, 3.6);
  sweep.target.position.set(0, 0, 1.2);
  scene.add(sweep, sweep.target);

  const ember = new THREE.PointLight(0xff9450, 14, 10, 2);
  ember.position.set(6.5, 1.4, -1.4);
  scene.add(ember);

  const dust = addDust(scene, 56, { x: [-5.2, 5.2], y: [0.4, 2.6], z: [-2.2, 2.4] }, 0.42);

  const palette = ['#e89a5a', '#eadfcd', '#c9a15e', '#8d9a6c', '#c97a58', '#8a7767'];
  const langs = stats.languages.slice(0, 6);
  if (stats.languages.length > 6) {
    const rest = stats.languages.slice(5).reduce((sum, l) => sum + l.bytes, 0);
    langs.splice(5, langs.length - 5, { name: 'Lainnya', bytes: rest, other: true });
  }
  const total = langs.reduce((sum, l) => sum + l.bytes, 0);
  const segs = langs
    .map((l, i) => {
      const pct = (l.bytes / total) * 100;
      const color = l.other ? '#6e5c4d' : palette[i % palette.length];
      return `<div class="lang-seg" style="width:${pct}%;background:${color}"></div>`;
    })
    .join('');
  const cells = langs
    .map((l, i) => {
      const pct = (l.bytes / total) * 100;
      const color = l.other ? '#6e5c4d' : palette[i % palette.length];
      const num = pct < 1 ? '&lt;1' : Math.round(pct);
      return `<div class="lang-cell">
        <div class="lang-pct">${num}<span>%</span></div>
        <div class="lang-name"><span class="lang-dot" style="background:${color}"></span>${l.name}</div>
      </div>`;
    })
    .join('');
  overlay.innerHTML = `
    <div class="lang-scrim"></div>
    <div class="lang-wrap">
      <div class="lang-head">
        <div class="lang-title">Bahasa pemrograman</div>
        <div class="lang-note">berdasarkan ukuran kode repo publik</div>
      </div>
      <div class="lang-bar">${segs}<span class="lang-sheen" id="lang-sheen"></span></div>
      <div class="lang-grid">${cells}</div>
    </div>`;
  const sheen = document.getElementById('lang-sheen');

  const composer = makeComposer(renderer, scene, camera, 0.34, 0.7, 0.84);
  function update(frame = 0) {
    const cycle = frame / LANG_FRAMES;
    const a = cycle * Math.PI * 2;
    camera.position.set(
      base.x + Math.sin(a) * 0.14,
      base.y + Math.sin(a * 2 + 0.5) * 0.05,
      base.z + Math.cos(a) * 0.14
    );
    camera.lookAt(look);
    const pos = 0.5 - 0.5 * Math.cos(a);
    sweep.position.x = -5.4 + pos * 10.8;
    sweep.intensity = 130 + 26 * Math.sin(a * 2 + 0.4);
    ember.intensity = 14 + 3 * Math.sin(a + 0.9);
    dust.update(cycle, 0.1);
    if (sheen) {
      sheen.style.left = `${pos * 100}%`;
      sheen.style.opacity = String(Math.sin(Math.PI * pos));
    }
  }
  return { update, render: () => composer.render(), frames: LANG_FRAMES };
}

/* ---------------------------------- MAIN ---------------------------------- */

async function main() {
  await Promise.all([
    document.fonts.load('700 66px Fraunces'),
    document.fonts.load('600 21px Fraunces'),
    document.fonts.load('italic 600 66px Fraunces'),
    document.fonts.load('500 12px "DM Mono"'),
    document.fonts.load('400 12.5px "DM Mono"'),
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
    if (built.render) built.render();
  };
  window.__renderFrame(0);
  window.__ready = true;
}

main().catch((err) => {
  console.error(err);
  window.__error = String(err && err.stack ? err.stack : err);
});
