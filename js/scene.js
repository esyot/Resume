/* 3D stage: loads the GLB model, follows scroll / pointer / drag. */
import * as THREE from "three";
import { GLTFLoader } from "three/addons/loaders/GLTFLoader.js";
import { MeshoptDecoder } from "three/addons/libs/meshopt_decoder.module.js";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { createProps } from "./props.js";
import { rigBody, createBodyDriver } from "./body.js";

const MODEL_URL = "assets/3d/model-web.glb?v=reinhard2"; // meshopt + WebP build of source/model.glb (~500k tris, 4K colour map)

const MODEL_BYTES = 4.64e6; // used for progress when the server sends no Content-Length

const canvas = document.getElementById("stage");
const dragZone = document.getElementById("dragZone");
const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;

/* The preloader in index.html tracks "model" (download) and "gpu" (shader compile + first frame) */
const boot = window.__boot || { low: false, set() {}, no3d() {} };
const low = boot.low;

/* ---------- Device budget ---------- */
// High-DPR screens hide aliasing on their own, so MSAA is only worth it on 1x-1.5x desktop screens.
const DPR_MAX = low ? 1.5 : 2;
const DPR_MIN = low ? 0.75 : 1;
const antialias = !low && devicePixelRatio < 2;

/* ---------- Renderer (bail out to the PNG fallback if WebGL is missing) ---------- */
let renderer;
try {
  renderer = new THREE.WebGLRenderer({
    canvas, antialias, alpha: true,
    powerPreference: low ? "default" : "high-performance", // spare phone batteries
    stencil: false, // nothing here uses the stencil buffer
  });
} catch (err) {
  console.warn("WebGL unavailable, using image fallback.", err);
  boot.no3d();
}

if (renderer) init();

function init() {
  let dpr = Math.min(devicePixelRatio, DPR_MAX);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;

  const CAM_DIST = 6;
  const FOV = 28;
  const camera = new THREE.PerspectiveCamera(FOV, 1, 0.1, 100);
  camera.position.set(0, 0, CAM_DIST);

  /* Lights: warm key, accent rim from behind, cool fill */
  scene.add(new THREE.HemisphereLight(0xdfe6ff, 0x0b1220, 0.7));
  const key = new THREE.DirectionalLight(0xfff1e6, 2.2);
  key.position.set(2.5, 3, 4);
  scene.add(key);
  const rim = new THREE.DirectionalLight(0x38bdf8, 1.5); // sky-blue accent rim, kept low so it does not tint the skin
  rim.position.set(-3, 1.5, -3);
  scene.add(rim);
  const rim2 = new THREE.DirectionalLight(0x7f8cff, 2.2);
  rim2.position.set(3.5, 0.5, -2.5);
  scene.add(rim2);

  /* Hierarchy: stage (scroll position) > spin (turntable) > tilt (pointer) > model */
  const stage = new THREE.Group();
  const spin = new THREE.Group();
  const tilt = new THREE.Group();
  stage.add(spin);
  spin.add(tilt);
  scene.add(stage);

  /* Floor glow + contact shadow (in model space, so they travel with it) */
  const floor = new THREE.Group();
  floor.position.y = -0.5;
  stage.add(floor);

  const radial = (stops) => {
    const c = document.createElement("canvas");
    c.width = c.height = 256;
    const g = c.getContext("2d");
    const grad = g.createRadialGradient(128, 128, 0, 128, 128, 128);
    stops.forEach(([o, col]) => grad.addColorStop(o, col));
    g.fillStyle = grad;
    g.fillRect(0, 0, 256, 256);
    const t = new THREE.CanvasTexture(c);
    t.colorSpace = THREE.SRGBColorSpace;
    return t;
  };

  const glow = new THREE.Mesh(
    new THREE.PlaneGeometry(1.4, 1.4),
    new THREE.MeshBasicMaterial({
      map: radial([[0, "rgba(80,200,255,0.9)"], [0.35, "rgba(56,189,248,0.35)"], [1, "rgba(56,189,248,0)"]]),
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    })
  );
  glow.rotation.x = -Math.PI / 2;
  floor.add(glow);

  const shadow = new THREE.Mesh(
    new THREE.PlaneGeometry(0.55, 0.55),
    new THREE.MeshBasicMaterial({
      map: radial([[0, "rgba(0,0,0,0.85)"], [0.6, "rgba(0,0,0,0.3)"], [1, "rgba(0,0,0,0)"]]),
      transparent: true, depthWrite: false,
    })
  );
  shadow.rotation.x = -Math.PI / 2;
  shadow.position.y = 0.002;
  floor.add(shadow);

  const ring = new THREE.Mesh(
    new THREE.RingGeometry(0.3, 0.305, 96),
    new THREE.MeshBasicMaterial({ color: 0x38bdf8, transparent: true, opacity: 0.6, depthWrite: false })
  );
  ring.rotation.x = -Math.PI / 2;
  ring.position.y = 0.004;
  floor.add(ring);

  /* Dust particles */
  const COUNT = low ? 160 : innerWidth < 720 ? 260 : 520;
  const pos = new Float32Array(COUNT * 3);
  const seeds = new Float32Array(COUNT);
  for (let i = 0; i < COUNT; i++) {
    pos[i * 3] = (Math.random() - 0.5) * 10;
    pos[i * 3 + 1] = (Math.random() - 0.5) * 6;
    pos[i * 3 + 2] = (Math.random() - 0.5) * 6 - 1;
    seeds[i] = Math.random();
  }
  const dustGeo = new THREE.BufferGeometry();
  dustGeo.setAttribute("position", new THREE.BufferAttribute(pos, 3));
  dustGeo.setAttribute("seed", new THREE.BufferAttribute(seeds, 1));
  const dustMat = new THREE.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: THREE.AdditiveBlending,
    uniforms: { uTime: { value: 0 }, uPixel: { value: renderer.getPixelRatio() } },
    vertexShader: /* glsl */ `
      attribute float seed;
      uniform float uTime;
      uniform float uPixel;
      varying float vAlpha;
      varying float vWarm;
      void main() {
        vec3 p = position;
        p.y += mod(uTime * (0.04 + seed * 0.06) + seed * 6.0, 6.0) - 3.0 - position.y * 0.0;
        p.x += sin(uTime * 0.3 + seed * 20.0) * 0.12;
        vec4 mv = modelViewMatrix * vec4(p, 1.0);
        gl_Position = projectionMatrix * mv;
        gl_PointSize = (1.2 + seed * 2.6) * uPixel * (6.0 / -mv.z);
        vAlpha = (0.25 + 0.6 * seed) * smoothstep(3.0, 1.8, abs(p.y));
        vWarm = step(0.7, seed);
      }`,
    fragmentShader: /* glsl */ `
      varying float vAlpha;
      varying float vWarm;
      void main() {
        float d = length(gl_PointCoord - 0.5);
        float a = smoothstep(0.5, 0.0, d) * vAlpha;
        vec3 col = mix(vec3(0.9, 0.92, 1.0), vec3(1.0, 0.45, 0.2), vWarm);
        gl_FragColor = vec4(col, a);
      }`,
  });
  const dust = new THREE.Points(dustGeo, dustMat);
  scene.add(dust);

  /* ---------- Floating developer props ---------- */
  const props = createProps();
  stage.add(props.group);

  /* ---------- Load model ---------- */
  let model = null;
  let bodyDriver = null;
  const gltfLoader = new GLTFLoader();
  gltfLoader.setMeshoptDecoder(MeshoptDecoder);
  gltfLoader.load(
    MODEL_URL,
    (gltf) => {
      model = gltf.scene;
      model.rotation.y = -Math.PI / 2; // the scan faces +X; turn it to face the camera
      model.updateMatrixWorld(true);
      // normalize: center it and make it exactly 1 unit tall
      const box = new THREE.Box3().setFromObject(model);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());
      const s = 1 / size.y;
      model.scale.setScalar(s);
      model.position.set(-center.x * s, -center.y * s, -center.z * s);
      const pivot = new THREE.Group();
      pivot.add(model);
      model = pivot;
      model.traverse((o) => {
        if (o.isMesh && o.material && !bodyDriver) bodyDriver = createBodyDriver(rigBody(o), { reduced });
        if (o.isMesh && o.material) {
          o.material.envMapIntensity = 0.35; // less sheen on the skin
          o.material.metalness = 0;
          if (o.material.map) o.material.map.anisotropy = renderer.capabilities.getMaxAnisotropy();
        }
      });
      tilt.add(model);
      boot.set("model", 1);

      // compile every shader up front (in parallel where the driver allows it), render one
      // frame so the GPU has uploaded everything, then crossfade from the PNG to the model
      const compiled = renderer.compileAsync ? renderer.compileAsync(scene, camera) : Promise.resolve(renderer.compile(scene, camera));
      compiled.catch(() => {}).then(() => {
        renderer.render(scene, camera);
        requestAnimationFrame(() => {
          boot.set("gpu", 1);
          canvas.classList.add("ready");
          props.show(clock.elapsedTime);
          document.documentElement.classList.add("webgl-ready");
          // after the fade-in, drop the CSS transition so scroll-driven opacity is immediate
          setTimeout(() => (canvas.style.transition = "none"), 1300);
        });
      });
    },
    (e) => boot.set("model", 0.98 * (e.loaded / (e.total || MODEL_BYTES))),
    (err) => {
      console.warn("Model failed to load, keeping image fallback.", err);
      boot.no3d();
    }
  );

  /* ---------- Scroll keyframes from data-model attributes ---------- */
  const sectionEls = [...document.querySelectorAll("[data-section]")];
  let keys = [];
  const isNarrow = () => innerWidth < 980;

  function readKeys() {
    const attr = isNarrow() ? "modelM" : "model";
    keys = sectionEls.map((el) => {
      const [x, y, rot, scale, opacity] = (el.dataset[attr] || el.dataset.model).split(",").map(Number);
      const r = el.getBoundingClientRect();
      const top = r.top + scrollY;
      const vh = innerHeight;
      // hold this section's pose while the viewport's middle is inside the section, 30% of a
      // screen clear of either edge; the figure only travels across section boundaries
      const mid = top + r.height / 2 - vh / 2;
      const span = Math.max(0, r.height / 2 - vh * 0.3);
      return { x, y, rot, scale, opacity, from: Math.max(0, mid - span), to: Math.max(0, mid + span) };
    });
    keys[0].from = 0;
  }

  const ease = (t) => t * t * (3 - 2 * t);
  const target = { x: 0, y: 0, rot: 0, scale: 1, opacity: 1 };
  function sampleScroll() {
    const y = scrollY;
    let i = 0;
    while (i < keys.length - 1 && y > keys[i + 1].from) i++;
    const a = keys[i];
    const b = keys[Math.min(i + 1, keys.length - 1)];
    const span = b.from - a.to;
    const t = span > 0 ? ease(Math.min(1, Math.max(0, (y - a.to) / span))) : y > a.to ? 1 : 0;
    for (const k of ["x", "y", "rot", "scale", "opacity"]) target[k] = a[k] + (b[k] - a[k]) * t;
    // changing sides: fade out on the way across so the figure never sits solid behind copy
    const cross = Math.min(1, Math.abs(b.x - a.x) / 0.5);
    target.opacity *= 1 - 0.92 * cross * Math.sin(Math.PI * t);
  }

  /* ---------- Pointer + drag ---------- */
  const pointer = { x: 0, y: 0 };
  addEventListener("pointermove", (e) => {
    pointer.x = (e.clientX / innerWidth) * 2 - 1;
    pointer.y = (e.clientY / innerHeight) * 2 - 1;
  }, { passive: true });

  let dragging = false;
  let dragLastX = 0;
  let dragSpin = 0; // accumulated user rotation
  let dragVel = 0;
  dragZone.addEventListener("pointerdown", (e) => {
    dragging = true;
    dragLastX = e.clientX;
    dragVel = 0;
    dragZone.setPointerCapture(e.pointerId);
  });
  dragZone.addEventListener("pointermove", (e) => {
    if (!dragging) return;
    const dx = e.clientX - dragLastX;
    dragLastX = e.clientX;
    dragVel = dx * 0.012;
    dragSpin += dragVel;
  });
  const endDrag = () => (dragging = false);
  dragZone.addEventListener("pointerup", endDrag);
  dragZone.addEventListener("pointercancel", endDrag);

  /* ---------- Resize ---------- */
  let visH = 1;
  let visW = 1;
  function resize() {
    // size the buffer to the canvas's real box (100lvh), so mobile URL-bar changes never
    // stretch the model and the CSS portrait fallback lines up with it
    const w = canvas.clientWidth || innerWidth;
    const h = canvas.clientHeight || innerHeight;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    visH = 2 * Math.tan(THREE.MathUtils.degToRad(FOV / 2)) * CAM_DIST;
    visW = visH * camera.aspect;
    readKeys();
  }
  let resizeQueued = false;
  addEventListener("resize", () => {
    if (resizeQueued) return; // coalesce resize bursts into one per frame
    resizeQueued = true;
    requestAnimationFrame(() => { resizeQueued = false; resize(); });
  }, { passive: true });
  addEventListener("load", readKeys);
  new ResizeObserver(readKeys).observe(document.body);
  resize();

  /* ---------- Loop ---------- */
  const clock = new THREE.Clock();
  const cur = { x: 0, y: 0, rot: 0, scale: 1, opacity: 1 };
  let first = true;
  let running = true;
  let lastOpacity = "";
  let lastDrag = "";

  /* Adaptive resolution: if frames run slow (under ~45fps) on this device, step the pixel
     ratio down until they don't. Only ever steps down, so it never oscillates. */
  let perfFrames = 0;
  let perfTime = 0;
  let perfLast = 0;
  function watchPerf(now) {
    const raw = perfLast ? now - perfLast : 0;
    perfLast = now;
    if (!canvas.classList.contains("ready") || raw <= 0 || raw > 250) return; // skip warm-up and tab switches
    perfTime += raw;
    if (++perfFrames < 90) return;
    const avg = perfTime / perfFrames;
    perfFrames = perfTime = 0;
    if (avg > 22 && dpr > DPR_MIN) {
      dpr = Math.max(DPR_MIN, dpr - 0.25);
      renderer.setPixelRatio(dpr);
      dustMat.uniforms.uPixel.value = dpr;
      resize();
    }
  }

  document.addEventListener("visibilitychange", () => {
    running = !document.hidden;
    if (running) {
      clock.getDelta();
      perfLast = 0;
      requestAnimationFrame(tick);
    }
  });

  function tick(now) {
    if (!running) return;
    watchPerf(now);
    const dt = Math.min(clock.getDelta(), 0.05);
    const t = clock.elapsedTime;

    sampleScroll();
    const damp = first || reduced ? 1 : 1 - Math.exp(-dt * 4.5);
    first = false;
    for (const k in cur) cur[k] += (target[k] - cur[k]) * damp;

    // drag inertia, eased back toward 0 when idle so the scroll pose stays readable
    if (!dragging) {
      dragSpin += dragVel;
      dragVel *= 0.94;
      if (Math.abs(dragVel) < 0.0005) dragSpin += (Math.round(dragSpin / (Math.PI * 2)) * Math.PI * 2 - dragSpin) * (1 - Math.exp(-dt * 0.8));
    }

    // place the model: x is a fraction of the visible half-width, height is ~78% of the viewport
    const heightFrac = isNarrow() ? 0.62 : 0.8;
    const s = visH * heightFrac * cur.scale;
    stage.position.set(cur.x * visW * 0.5, cur.y * visH - (isNarrow() ? visH * 0.06 : 0), 0);
    stage.scale.setScalar(s);
    spin.rotation.y = cur.rot + dragSpin + (reduced ? 0 : Math.sin(t * 0.4) * 0.06);

    // head-turn toward the cursor and a soft float
    // the head does most of the looking (see body.js); the whole figure follows a little
    const lookX = reduced ? 0 : pointer.x * 0.14;
    const lookY = reduced ? 0 : pointer.y * 0.04;
    tilt.rotation.y += (lookX - tilt.rotation.y) * (1 - Math.exp(-dt * 3));
    tilt.rotation.x += (lookY - tilt.rotation.x) * (1 - Math.exp(-dt * 3));
    const drop = bodyDriver ? bodyDriver.update(t, dt, pointer) : 0;
    tilt.position.y = (reduced ? 0 : Math.sin(t * 1.1) * 0.008) - drop;

    // floor ring pulse
    const pulse = (t * 0.45) % 1;
    ring.scale.setScalar(1 + pulse * 1.3);
    ring.material.opacity = (1 - pulse) * 0.55;
    glow.material.opacity = 0.75 + Math.sin(t * 1.6) * 0.15;

    // dust parallax
    dustMat.uniforms.uTime.value = t;
    dust.rotation.y += (pointer.x * 0.08 - dust.rotation.y) * 0.03;
    dust.rotation.x += (pointer.y * 0.04 - dust.rotation.x) * 0.03;
    dust.position.y = scrollY * 0.0006;

    // props spread wide in the hero, tuck in closer elsewhere, and orbit slowly with scroll
    const heroP = Math.min(1, scrollY / innerHeight);
    props.update(t, dt, pointer, camera, {
      spread: isNarrow() ? 0.74 : 1 - heroP * 0.34,
      strip: 1 - Math.min(1, heroP * 1.6), // the code ribbon belongs to the hero only
      orbit: reduced ? 0 : cur.rot * 0.1 + Math.sin(t * 0.15) * 0.05,
      scale: isNarrow() ? 0.82 : 1,
      // which side of the screen the figure sits on (+1 right, -1 left): copy is on the other side
      side: isNarrow() ? 0 : Math.max(-1, Math.min(1, cur.x / 0.3)),
      reduced,
      interactive: cur.opacity > 0.5,
    });

    // write to the DOM only when a value actually changes (no per-frame style churn)
    const ready = canvas.classList.contains("ready");
    const op = ready ? cur.opacity.toFixed(3) : "";
    if (op !== lastOpacity) canvas.style.opacity = lastOpacity = op;
    const pe = cur.opacity > 0.9 && scrollY < innerHeight * 0.5 ? "auto" : "none";
    if (pe !== lastDrag) dragZone.style.pointerEvents = lastDrag = pe;

    // the canvas is fully faded out over some sections: skip the GPU work there
    if (!ready || cur.opacity > 0.002) renderer.render(scene, camera);
    requestAnimationFrame(tick);
  }
  requestAnimationFrame(tick);
}
