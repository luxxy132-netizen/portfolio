// 표지 3D: Blender 에서 찰흙처럼 빚은 해·별·달(models/*.glb, 꼭짓점 색)을 투명한 젤리로 띄운다.
// 컴투스 소개 페이지 첫 화면과 같은 방식:
//  - 처음엔 아무것도 없다. 커서가 표지에 들어오면 그 사분면의 오브제 하나만 커서 자리에 나타난다
//    (왼쪽 위 별, 오른쪽 위 해, 아래 두 칸 달). 사분면이 바뀌면 오브제가 바뀌고 하늘색도 바뀐다
//  - 오브제는 커서를 느긋하게 따라오고(1초 감속), 커서가 나가면 사라진다
//  - 터치 화면·좁은 화면은 정해진 자리에서 3초마다 하나씩 바뀐다
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const cover = document.querySelector('.cover');
const canvas = cover && cover.querySelector('.cel');
if (canvas) init();

function init() {
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const followMode = () => matchMedia('(pointer: fine)').matches && innerWidth >= 1024;

  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: devicePixelRatio < 1.5, powerPreference: 'low-power' });
  } catch (e) { canvas.remove(); return; }
  // 고해상도 화면에서 2배로 그리면 그래픽 부담이 커서 1.5배까지만(고해상도에선 계단 현상이 안 보여 안티앨리어싱도 끈다)
  renderer.setPixelRatio(Math.min(devicePixelRatio, 1.5));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 100);
  camera.position.set(0, 0, 14);
  const key = new THREE.DirectionalLight(0xffffff, 2.4); key.position.set(-4, 6, 8); scene.add(key);
  const rim = new THREE.DirectionalLight(0xfff0c0, 1.6); rim.position.set(6, -2, -4); scene.add(rim);
  scene.add(new THREE.HemisphereLight(0xffffff, 0xffb070, 0.7));

  // 무광 반투명 젤리: 뒷면을 먼저 밝게 그려 두께감을 주고, 앞면은 반투명 + 거친 무광 표면 + 가장자리 빛.
  // 색은 꼭짓점 색을 더 진하고 밝게, 설탕 입자는 아주 옅게
  const patch = (m, back) => {
    m.onBeforeCompile = (sh) => {
      sh.uniforms.uVis = m.userData.vis;
      sh.vertexShader = sh.vertexShader
        .replace('#include <common>', '#include <common>\nvarying vec3 vObj;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvObj = position;');
      sh.fragmentShader = sh.fragmentShader
        .replace('#include <common>', `#include <common>
varying vec3 vObj;
uniform float uVis;
float h13(vec3 p){ p = fract(p * .1031); p += dot(p, p.zyx + 31.32); return fract((p.x + p.y) * p.z); }`)
        .replace('#include <color_fragment>', `#include <color_fragment>
vec3 gc = floor(vObj * 170.);
vec3 cc = diffuseColor.rgb;
float l = dot(cc, vec3(.299, .587, .114));
cc = clamp(mix(vec3(l), cc, 1.75) * 1.1, 0., 1.);
diffuseColor.rgb = cc * (.975 + .05 * h13(gc));`)
        .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
normal = normalize(normal + (vec3(h13(gc + 7.1), h13(gc + 3.7), h13(gc + 1.3)) - .5) * .1);`)
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
float fr = pow(1. - abs(dot(normalize(vViewPosition), normal)), 2.2);
totalEmissiveRadiance += diffuseColor.rgb * (${back ? '.6' : '.1 + .6 * fr'});`)
        .replace('#include <dithering_fragment>', `#include <dithering_fragment>
gl_FragColor.a *= uVis;`);
    };
  };
  const jelly = () => {
    const vis = { value: 0 };
    const front = new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.7, metalness: 0, transparent: false, opacity: 1,
      sheen: 0.6, sheenColor: new THREE.Color('#fff4ea'), sheenRoughness: 0.8,
      // 아주 살짝 윤기: 얇은 코팅 한 겹(넓게 번지는 하이라이트)
      clearcoat: 0.35, clearcoatRoughness: 0.32,
      ior: 1.3, specularIntensity: 0.3, depthWrite: true,
    });
    const back = new THREE.MeshPhysicalMaterial({
      vertexColors: true, roughness: 0.5, transparent: true, opacity: 0.8, side: THREE.BackSide, depthWrite: false,
    });
    front.userData.vis = vis; back.userData.vis = vis;
    patch(front, false); patch(back, true);
    return { front, back, vis };
  };

  const ORDER = ['star', 'sun', 'moon', 'moon']; // 사분면: 왼쪽 위, 오른쪽 위, 왼쪽 아래, 오른쪽 아래
  // 터치·좁은 화면에서 머무는 자리(화면 -1~1)
  const REST = { sun: [0.08, -0.4], star: [-0.08, -0.38], moon: [0.04, -0.42] };
  const items = {};
  const root = new THREE.Group(); scene.add(root);

  const loader = new GLTFLoader();
  const load = (name) => new Promise((ok, no) => loader.load(`models/${name}.glb?v=25`, (g) => {
    let src; g.scene.traverse((o) => { if (o.isMesh && !src) src = o; });
    const geo = src.geometry; geo.center(); geo.computeBoundingSphere();
    const mat = jelly();
    // 깊이만 먼저 써 두고 맨 앞 겉면만 그린다: 반투명이어도 달 안쪽 굽은 면·뒷면이 비쳐 보이지 않게
    const depthMesh = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ colorWrite: false })); depthMesh.renderOrder = 1;
    const frontMesh = new THREE.Mesh(geo, mat.front); frontMesh.renderOrder = 2;
    mat.front.depthFunc = THREE.LessEqualDepth;
    const holder = new THREE.Group(); holder.add(depthMesh, frontMesh); holder.visible = false; root.add(holder);
    items[name] = { name, holder, vis: mat.vis, r: geo.boundingSphere.radius, pop: 0, popV: 0, size: 1, wob: 0, wobV: 0, hop: 0, hopV: 0, spin: Math.random() * 6, tiltX: 0, tiltY: 0 };
    ok();
  }, undefined, no));

  const st = { tx: 0, ty: 0, x: 0, y: 0, vx: 0, vy: 0, cur: null, inside: false };
  let W = 1, H = 1, viewW = 1, viewH = 1, S = 1, visible = true, raf = 0, lastInput = 0, lastDraw = 0;

  function place() {
    W = cover.clientWidth; H = cover.clientHeight;
    camera.aspect = W / H;
    viewH = 2 * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z;
    viewW = viewH * camera.aspect;
    // 크기: 넓은 화면은 화면 높이의 26%쯤(최대 250px), 좁은 화면은 화면 폭의 42%쯤
    const px = followMode() ? Math.min(H * 0.26, 250) : Math.min(W * 0.42, H * 0.26);
    // 캔버스는 표지 전체가 아니라 오브제를 둘러싼 정사각형만큼만 만들고, 오브제를 따라 옮긴다.
    // 카메라는 표지 전체 화각 그대로 두고 그 일부만 잘라 그려서(setViewOffset) 원근·크기는 전과 같다
    S = Math.min(Math.ceil(px * 2.4), Math.max(W, H));
    renderer.setSize(S, S, false);
    canvas.style.width = canvas.style.height = S + 'px';
    for (const k in items) items[k].size = (px / H) * viewH / (items[k].r * 2) * 1.2;
  }
  const toWorld = (nx, ny) => [nx * viewW / 2, ny * viewH / 2];

  function setCur(name) {
    if (name === st.cur) return;
    st.cur = name;
    // 겹치지 않게: 이전 것은 그 자리에서 바로 꺼지고, 새 것은 0에서 튀어 올라 살짝 넘쳤다가 자리 잡는다(쫀득한 뽕)
    for (const k in items) if (k !== name && items[k].pop > 0 && name) { items[k].pop = 0; items[k].popV = 0; }
    if (name) { cover.dataset.q = name; const it = items[name]; if (it) { it.pop = 0; it.popV = 0; it.wob = 0; it.wobV = 9; } }
    else delete cover.dataset.q;
  }

  cover.addEventListener('pointermove', (e) => {
    if (!followMode() || reduce) return;
    const r = cover.getBoundingClientRect();
    const nx = ((e.clientX - r.left) / r.width) * 2 - 1, ny = -(((e.clientY - r.top) / r.height) * 2 - 1);
    [st.tx, st.ty] = toWorld(nx, ny);
    if (!st.inside) { st.inside = true; if (!st.cur) { st.x = st.tx; st.y = st.ty; } }
    setCur(ORDER[(ny > 0 ? 0 : 2) + (nx > 0 ? 1 : 0)]);
    kick();
  });
  // 넓은 화면에서 커서가 표지 밖에 있을 때: 해가 오른쪽 위 쉬는 자리에 떠 있다(첫 화면이 비지 않게, 동작 줄이기에서도 보이게)
  const HOME = [0.46, 0.22];
  function rest() {
    if (!followMode()) return;
    st.inside = false;
    [st.tx, st.ty] = toWorld(...HOME);
    if (!st.cur) { st.x = st.tx; st.y = st.ty; }
    setCur('sun'); kick();
  }
  cover.addEventListener('pointerleave', rest);
  cover.addEventListener('pointerdown', () => {
    if (!st.cur) return;
    const it = items[st.cur]; it.hopV += 9; it.wobV += 6; it.spinKick = 6; kick();
  });

  // 터치·좁은 화면: 정해진 자리에서 3초마다 하나씩
  let cycle = 0, timer = 0;
  function startCycle() {
    if (timer || followMode()) return;
    const order = ['sun', 'star', 'moon'];
    const step = () => {
      const name = order[cycle++ % 3];
      [st.tx, st.ty] = toWorld(...REST[name]);
      st.x = st.tx; st.y = st.ty;
      setCur(name); kick();
    };
    step();
    if (!reduce) timer = setInterval(() => { if (visible) step(); }, 3000);
  }
  function stopCycle() { if (!timer) return; clearInterval(timer); timer = 0; setCur(null); }

  let last = performance.now();
  function frame(now) {
    raf = 0;
    // 입력이 끊기고 2.5초가 지나면 둥실거림만 남으니 초당 30번으로 줄여 그린다
    if (now - lastInput > 2500 && now - lastDraw < 32) { if (visible) raf = requestAnimationFrame(frame); return; }
    lastDraw = now;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    const t = now / 1000;
    // 1초쯤 걸려 커서를 따라잡는 감속. 움직인 속도는 젤리 찌그러짐과 기울기에 쓴다
    const k = 1 - Math.exp(-dt * 4.2);
    const nx = st.x + (st.tx - st.x) * k, ny = st.y + (st.ty - st.y) * k;
    st.vx += ((nx - st.x) / Math.max(dt, 1e-3) - st.vx) * 0.25;
    st.vy += ((ny - st.y) / Math.max(dt, 1e-3) - st.vy) * 0.25;
    st.x = nx; st.y = ny;
    let busy = Math.hypot(st.tx - st.x, st.ty - st.y) > 0.002;
    for (const name in items) {
      const it = items[name];
      const on = name === st.cur ? 1 : 0;
      if (on) {
        // 프레임이 늦어도 튀는 크기가 같도록 1/240초씩 나눠 계산(최대 약 18% 넘쳤다가 자리 잡음)
        for (let n = Math.ceil(dt * 240), h = dt / n; n > 0; n--) { it.popV += ((1 - it.pop) * 380 - it.popV * 15) * h; it.pop += it.popV * h; }
      }
      else { it.pop = Math.max(0, it.pop - dt * 7); it.popV = 0; } // 표지를 떠날 때만 빠르게 오그라든다
      if (Math.abs(on - it.pop) > 0.002 || Math.abs(it.popV) > 0.01) busy = true;
      it.vis.value = 1;
      it.holder.visible = it.pop > 0.01;
      if (!it.holder.visible) continue;
      it.wobV += (-it.wob * 120 - it.wobV * 7) * dt; it.wob += it.wobV * dt;
      it.hopV += (-it.hop * 90 - it.hopV * 9) * dt; it.hop += it.hopV * dt;
      const sp = Math.min(1, Math.hypot(st.vx, st.vy) / 14);
      const w = THREE.MathUtils.clamp(it.wob * 0.08, -0.22, 0.22);
      const s = it.size * Math.max(0, it.pop);
      it.holder.scale.set(s * (1 + w + sp * 0.1), s * (1 - w - sp * 0.06), s * (1 + w * 0.5));
      it.tiltY += (THREE.MathUtils.clamp(st.vx * 0.05, -0.6, 0.6) - it.tiltY) * Math.min(1, dt * 6);
      it.tiltX += (THREE.MathUtils.clamp(-st.vy * 0.05, -0.6, 0.6) - it.tiltX) * Math.min(1, dt * 6);
      it.spin += dt * (reduce ? 0 : 0.35 + (it.spinKick || 0));
      it.spinKick = Math.max(0, (it.spinKick || 0) - dt * 8);
      const bob = reduce ? 0 : Math.sin(t * 1.3) * 0.08;
      it.holder.position.set(st.x, st.y + bob + it.hop * 0.06, 0);
      it.holder.rotation.set(it.tiltX + Math.sin(it.spin * 0.6) * 0.12, it.tiltY + Math.sin(it.spin) * 0.4, -st.vx * 0.012);
      if (!reduce) busy = true;
    }
    // 오브제 자리(z=0 평면은 화면과 비례)를 표지 픽셀로 바꿔, 그 둘레 S×S 만 잘라 그리고 캔버스를 거기로 옮긴다
    const cur = st.cur && items[st.cur];
    if (cur) {
      const p = cur.holder.position;
      const ox = Math.round((p.x / viewW + 0.5) * W - S / 2), oy = Math.round((0.5 - p.y / viewH) * H - S / 2);
      camera.setViewOffset(W, H, ox, oy, S, S);
      canvas.style.transform = `translate3d(${ox}px, ${oy}px, 0)`;
    }
    renderer.render(scene, camera);
    if (busy && visible) raf = requestAnimationFrame(frame);
  }
  function kick() { lastInput = performance.now(); if (!raf && visible) { last = performance.now(); raf = requestAnimationFrame(frame); } }

  new IntersectionObserver(([e]) => { visible = e.isIntersecting; if (visible) kick(); }).observe(cover);
  addEventListener('resize', () => { place(); if (followMode()) { stopCycle(); if (!st.inside) rest(); } else startCycle(); kick(); });

  Promise.all(['sun', 'star', 'moon'].map(load)).then(() => {
    place();
    if (followMode()) rest(); else startCycle();
    kick();
  }).catch(() => canvas.remove());
}
