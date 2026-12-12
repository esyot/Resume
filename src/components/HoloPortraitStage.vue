<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import portraitModelUrl from "../assets/models/model.glb?url";

const MESHOPT_DECODER_URL =
  "https://unpkg.com/meshoptimizer@0.17.0/meshopt_decoder.js";

const props = defineProps({
  activeStage: { type: String, required: true },
  stageCenters: { type: Array, required: true },
  stages: { type: Array, required: true },
  isDark: { type: Boolean, default: false },
  isDesktop: { type: Boolean, default: true },
  reduceMotion: { type: Boolean, default: false },
  projectCount: { type: Number, default: 0 },
});

const emit = defineEmits(["update:stage", "camera-metrics", "load-status"]);

const modelViewerRef = ref(null);
const enable3D = ref(false);
const modelViewerReady = ref(false);
const modelLoaded = ref(false);
const isBooting = ref(false);
const hotspotsReady = ref(false);

// While the Work carousel is on screen, the model must not catch pointer events.
const modelInteractive = computed(() => props.activeStage !== "work");

let modelViewerModulePromise = null;
let bootTimer = null;
let rafId = null;
let lastT = 0;
let userUntil = 0;
let lastAppliedKey = "";
let introPlaying = false;
let baseTarget = { x: 0, y: 0.8, z: 0 };

const POSE_KEYS = ["theta", "phi", "radius", "offsetX", "panX", "panY"];
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smoothstep = (t) => t * t * (3 - 2 * t);
const angleDelta = (from, to) => ((((to - from) % 360) + 540) % 360) - 180;

const mixPose = (a, b, t) => {
  const out = {};
  for (const k of POSE_KEYS) out[k] = lerp(a[k], b[k], t);
  return out;
};

const resolvePose = (p) => ({
  ...p,
  panX: props.isDesktop ? p.panX : 0,
  radius: p.radius + (props.isDesktop ? 0 : 8),
});

let cur = { ...resolvePose(props.stages[0].pose) };
let tgt = { ...cur };

const hotspots = computed(() => [
  {
    id: "base",
    stages: ["intro"],
    side: "r",
    f: [0.2, 0.4, 0.12],
    kicker: "Based in",
    label: "Philippines · GMT+8",
  },
  {
    id: "since",
    stages: ["about"],
    side: "l",
    f: [-0.2, 0.3, 0.12],
    kicker: "Freelance since",
    label: "2021",
  },
  {
    id: "shipped",
    stages: ["work"],
    side: "r",
    f: [0.22, 0.12, 0.12],
    kicker: "Shipped",
    label: `${props.projectCount} projects`,
  },
  {
    id: "front",
    stages: ["toolset"],
    side: "r",
    f: [0.2, 0.4, 0.12],
    kicker: "Front-end",
    label: "React · Vue · TypeScript",
  },
  {
    id: "back",
    stages: ["toolset"],
    side: "r",
    f: [0.22, 0.1, 0.12],
    kicker: "Back-end",
    label: "Laravel · Node.js",
  },
]);

const ensureModelViewerLoaded = async () => {
  if (modelViewerReady.value) return true;
  try {
    if (!modelViewerModulePromise) {
      modelViewerModulePromise = import("@google/model-viewer");
    }
    const mod = await modelViewerModulePromise;
    const ElementClass =
      mod?.ModelViewerElement ||
      (typeof window !== "undefined" ? window.ModelViewerElement : null);
    if (ElementClass && !ElementClass.meshoptDecoderLocation) {
      ElementClass.meshoptDecoderLocation = MESHOPT_DECODER_URL;
    }
    modelViewerReady.value = true;
    return true;
  } catch {
    emit("load-status", { loaded: false, progress: 0, error: true });
    return false;
  }
};

const playBoot = () => {
  if (props.reduceMotion) return;
  isBooting.value = true;
  clearTimeout(bootTimer);
  bootTimer = setTimeout(() => {
    isBooting.value = false;
  }, 1500);
};

const computeTargetFromScroll = () => {
  const n = props.stages.length;
  if (!props.stageCenters.length) return;
  const anchor = window.scrollY + window.innerHeight * 0.5;

  let i = 0;
  while (i < n - 1 && anchor >= props.stageCenters[i + 1]) i++;

  let pose;
  let stageIdx = i;
  if (i >= n - 1) {
    pose = props.stages[n - 1].pose;
  } else {
    const span = props.stageCenters[i + 1] - props.stageCenters[i] || 1;
    const t = clamp((anchor - props.stageCenters[i]) / span, 0, 1);
    pose = mixPose(
      props.stages[i].pose,
      props.stages[i + 1].pose,
      smoothstep(t),
    );
    stageIdx = t > 0.5 ? i + 1 : i;
  }

  tgt = resolvePose(pose);
  const id = props.stages[stageIdx].id;
  if (props.activeStage !== id) emit("update:stage", id);
};

const writeCamera = (mv, o, sway = 0, swayPhi = 0, force = false) => {
  if (!mv) return;
  try {
    const th = (o.theta * Math.PI) / 180;
    const tx = baseTarget.x + o.offsetX + o.panX * Math.cos(th);
    const ty = baseTarget.y + o.panY;
    const tz = baseTarget.z - o.panX * Math.sin(th);

    const orbit = `${(o.theta + sway).toFixed(2)}deg ${clamp(o.phi + swayPhi, 10, 170).toFixed(2)}deg ${o.radius.toFixed(1)}%`;
    const target = `${tx.toFixed(3)}m ${ty.toFixed(3)}m ${tz.toFixed(3)}m`;
    const key = `${orbit}|${target}`;

    if (force || key !== lastAppliedKey) {
      lastAppliedKey = key;
      mv.cameraOrbit = orbit;
      mv.cameraTarget = target;
      if (typeof mv.jumpCameraToGoal === "function") mv.jumpCameraToGoal();
    }
  } catch {
    /* ignore */
  }
};

const placeHotspots = (mv) => {
  try {
    const c = mv.getBoundingBoxCenter();
    const d = mv.getDimensions();
    hotspots.value.forEach((h) => {
      const x = c.x + h.f[0] * d.x;
      const y = c.y + h.f[1] * d.y;
      const z = c.z + h.f[2] * d.z;
      mv.updateHotspot({
        name: `hotspot-${h.id}`,
        position: `${x.toFixed(3)}m ${y.toFixed(3)}m ${z.toFixed(3)}m`,
      });
    });
    mv.updateHotspot({
      name: "hotspot-base",
      position: `${c.x.toFixed(3)}m ${(c.y - d.y / 2).toFixed(3)}m ${c.z.toFixed(3)}m`,
    });
    hotspotsReady.value = true;
  } catch {
    hotspotsReady.value = false;
  }
};

const HOLO_TINT = [0.38, 0.78, 1, 1];
const HOLO_EMISSIVE = [0.02, 0.26, 0.6];
const holoStash = new WeakMap();

const applyHologram = (on) => {
  const materials = modelViewerRef.value?.model?.materials;
  if (!materials) return;

  materials.forEach((m) => {
    try {
      const pbr = m.pbrMetallicRoughness;
      if (!holoStash.has(m)) {
        holoStash.set(m, {
          base: [...pbr.baseColorFactor],
          emissive: [...m.emissiveFactor],
          alphaMode: m.alphaMode,
        });
      }
      const o = holoStash.get(m);

      if (on) {
        const [r, g, b, a] = o.base;
        pbr.setBaseColorFactor([
          r * HOLO_TINT[0],
          g * HOLO_TINT[1],
          b * HOLO_TINT[2],
          a,
        ]);
        m.setEmissiveFactor(HOLO_EMISSIVE);
      } else {
        pbr.setBaseColorFactor(o.base);
        m.setEmissiveFactor(o.emissive);
        m.setAlphaMode(o.alphaMode);
      }
    } catch {
      /* ignore */
    }
  });
};

const onModelLoad = () => {
  const mv = modelViewerRef.value;
  if (mv && typeof mv.getCameraTarget === "function") {
    try {
      const t = mv.getCameraTarget();
      baseTarget = {
        x: Number.isFinite(t?.x) ? t.x : 0,
        y: Number.isFinite(t?.y) ? t.y : 0.8,
        z: Number.isFinite(t?.z) ? t.z : 0,
      };
    } catch {
      /* ignore */
    }
  }

  computeTargetFromScroll();
  cur = props.reduceMotion
    ? { ...tgt }
    : {
        ...tgt,
        theta: tgt.theta - 42,
        phi: tgt.phi - 9,
        radius: tgt.radius + 36,
      };
  introPlaying = !props.reduceMotion;

  writeCamera(mv, cur, 0, 0, true);
  placeHotspots(mv);
  applyHologram(props.isDark);
  modelLoaded.value = true;
  emit("load-status", { loaded: true, progress: 100, error: false });
  if (props.isDark) playBoot();
};

const onModelProgress = (e) => {
  emit("load-status", {
    loaded: modelLoaded.value,
    progress: Math.round((e.detail?.totalProgress || 0) * 100),
    error: false,
  });
};

const onUserCameraChange = (event) => {
  if (event.detail?.source !== "user-interaction") return;
  userUntil = performance.now() + 2600;
  const mv = modelViewerRef.value;
  if (mv && typeof mv.getCameraOrbit === "function") {
    const o = mv.getCameraOrbit();
    if (typeof o?.theta === "number" && typeof o?.phi === "number") {
      cur.theta = (o.theta * 180) / Math.PI;
      cur.phi = (o.phi * 180) / Math.PI;
    }
  }
};

const tick = (now) => {
  rafId = requestAnimationFrame(tick);
  const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
  lastT = now;

  computeTargetFromScroll();
  const mv = modelViewerRef.value;

  if (
    mv &&
    enable3D.value &&
    modelViewerReady.value &&
    modelLoaded.value &&
    now > userUntil
  ) {
    const rate = props.reduceMotion ? 60 : introPlaying ? 2.2 : 4.5;
    const k = 1 - Math.exp(-dt * rate);

    cur.theta += angleDelta(cur.theta, tgt.theta) * k;
    cur.phi += (tgt.phi - cur.phi) * k;
    cur.radius += (tgt.radius - cur.radius) * k;
    cur.offsetX += (tgt.offsetX - cur.offsetX) * k;
    cur.panX += (tgt.panX - cur.panX) * k;
    cur.panY += (tgt.panY - cur.panY) * k;

    if (
      introPlaying &&
      Math.abs(angleDelta(cur.theta, tgt.theta)) < 0.8 &&
      Math.abs(tgt.radius - cur.radius) < 0.8
    ) {
      introPlaying = false;
    }

    const live = !props.reduceMotion && !introPlaying;
    writeCamera(
      mv,
      cur,
      live ? Math.sin(now / 1700) * 1.1 : 0,
      live ? Math.cos(now / 2300) * 0.45 : 0,
    );
  }

  emit("camera-metrics", {
    theta: Math.round(cur.theta),
    phi: Math.round(cur.phi),
    ox: clamp(angleDelta(72, cur.theta) / 48, -1.25, 1.25),
    oy: clamp((cur.phi - 82) / 10, -1.25, 1.25),
    flat: clamp(Math.cos((cur.phi * Math.PI) / 180) * 1.6, 0.14, 0.5),
  });
};

watch(
  () => props.isDark,
  (dark) => {
    applyHologram(dark);
    if (dark) playBoot();
  },
);

onMounted(async () => {
  enable3D.value = window.innerWidth >= 1024;
  computeTargetFromScroll();
  cur = { ...tgt };
  rafId = requestAnimationFrame(tick);
  if (enable3D.value) await ensureModelViewerLoaded();
  // No model below 1024px: say so, or the parent's loader waits forever.
  else emit("load-status", { loaded: false, progress: 0, skipped: true });
});

onUnmounted(() => {
  clearTimeout(bootTimer);
  if (rafId) cancelAnimationFrame(rafId);
});
</script>

<template>
  <div
    class="fixed inset-0 z-20 flex items-center justify-center pointer-events-none"
  >
    <div
      class="holo-wrap relative w-full h-full max-w-[920px] max-h-[92vh] lg:translate-x-12 pointer-events-none"
      :class="{ 'is-booting': isBooting, 'is-receded': activeStage === 'work' }"
    >
      <model-viewer
        v-if="enable3D && modelViewerReady"
        ref="modelViewerRef"
        :src="portraitModelUrl"
        alt="Interactive 3D portrait model of Reinhard Esteban"
        camera-controls
        disable-zoom
        disable-pan
        touch-action="pan-y"
        loading="lazy"
        interpolation-decay="0"
        :shadow-intensity="isDark ? '0' : '0.9'"
        shadow-softness="0.85"
        :exposure="isDark ? 1.3 : 1.05"
        camera-orbit="72deg 82deg 105%"
        min-camera-orbit="auto 40deg 60%"
        max-camera-orbit="auto 110deg 220%"
        interaction-prompt="none"
        class="mv-stage block w-full h-full focus:outline-none"
        :class="[
          modelInteractive
            ? 'pointer-events-auto cursor-grab active:cursor-grabbing'
            : 'pointer-events-none',
          { 'is-loaded': modelLoaded },
        ]"
        @load="onModelLoad"
        @progress="onModelProgress"
        @error="
          emit('load-status', { loaded: false, progress: 0, error: true })
        "
        @camera-change="onUserCameraChange"
      >
        <div
          v-for="h in hotspots"
          :key="h.id"
          :slot="`hotspot-${h.id}`"
          data-position="0m 0m 0m"
          class="hs"
          :class="[
            h.side === 'l' ? 'hs-l' : 'hs-r',
            { 'hs-on': hotspotsReady && h.stages.includes(activeStage) },
          ]"
        >
          <span class="hs-dot"></span>
          <span class="hs-line"></span>
          <span class="hs-label">
            <span class="hs-kicker">{{ h.kicker }}</span>
            <span class="hs-text">{{ h.label }}</span>
          </span>
        </div>

        <div
          slot="hotspot-base"
          data-position="0m 0m 0m"
          class="holo-base"
          :class="{ 'is-on': hotspotsReady }"
        >
          <span class="holo-cone"></span>
          <span class="holo-disc">
            <span class="holo-pool"></span>
            <span class="holo-ring r1"></span>
            <span class="holo-ring r2"></span>
            <span class="holo-ring r3"></span>
          </span>
        </div>
      </model-viewer>

      <div class="holo-fx" aria-hidden="true">
        <span class="holo-lines"></span>
        <span class="holo-beam"></span>
      </div>
    </div>
  </div>
</template>

<style scoped>
/* The Work carousel owns the stage: the portrait steps back while it's on
   screen instead of poking out between the cards. */
.holo-wrap {
  transition:
    opacity 0.6s ease,
    scale 0.6s ease;
}
.holo-wrap.is-receded {
  opacity: 0;
  scale: 0.94;
}
@media (prefers-reduced-motion: reduce) {
  .holo-wrap {
    transition: none;
  }
}
.mv-stage {
  opacity: 0;
  transition:
    opacity 1.2s ease,
    filter 0.8s ease;
}
.mv-stage.is-loaded {
  opacity: 1;
}
.pf-theme-dark .mv-stage {
  filter: drop-shadow(0 0 20px rgba(56, 189, 248, 0.38)) saturate(1.1);
}
.pf-theme-dark .mv-stage.is-loaded {
  animation: holo-idle 9s linear infinite;
}
.pf-theme-dark .holo-wrap.is-booting .mv-stage.is-loaded {
  animation: holo-boot 1.3s steps(1, end) 1;
}

@keyframes holo-idle {
  0%,
  90%,
  100% {
    opacity: 1;
  }
  91% {
    opacity: 0.86;
  }
  92% {
    opacity: 1;
  }
  95% {
    opacity: 0.93;
  }
  96% {
    opacity: 1;
  }
}
@keyframes holo-boot {
  0% {
    opacity: 0;
  }
  10% {
    opacity: 0.9;
  }
  16% {
    opacity: 0.15;
  }
  26% {
    opacity: 1;
  }
  34% {
    opacity: 0.4;
  }
  44%,
  100% {
    opacity: 1;
  }
}

.holo-fx {
  position: absolute;
  inset: 0;
  overflow: hidden;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.9s ease;
  -webkit-mask-image: radial-gradient(
    ellipse 40% 50% at 50% 54%,
    #000 35%,
    transparent 100%
  );
  mask-image: radial-gradient(
    ellipse 40% 50% at 50% 54%,
    #000 35%,
    transparent 100%
  );
}
.pf-theme-dark .holo-fx {
  opacity: 1;
}
.holo-lines {
  position: absolute;
  inset: 0;
  background: repeating-linear-gradient(
    to bottom,
    rgba(56, 189, 248, 0) 0 2px,
    rgba(56, 189, 248, 0.09) 2px 3px
  );
  animation: holo-drift 5s linear infinite;
}
.holo-beam {
  position: absolute;
  left: 0;
  right: 0;
  top: -20%;
  height: 20%;
  background: linear-gradient(
    to bottom,
    transparent,
    rgba(56, 189, 248, 0.14) 55%,
    rgba(186, 230, 253, 0.45) 97%,
    transparent
  );
  mix-blend-mode: screen;
  animation: holo-sweep 7s cubic-bezier(0.4, 0, 0.2, 1) infinite;
}
@keyframes holo-drift {
  to {
    background-position-y: 24px;
  }
}
@keyframes holo-sweep {
  0% {
    top: -20%;
  }
  55%,
  100% {
    top: 100%;
  }
}

.holo-base {
  position: relative;
  width: 0;
  height: 0;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.9s ease 0.2s;
}
.pf-theme-dark .holo-base.is-on {
  opacity: 1;
}
.holo-disc {
  position: absolute;
  left: 0;
  top: 0;
  width: clamp(240px, 36vh, 380px);
  aspect-ratio: 1;
  translate: -50% -50%;
  transform: scaleY(var(--flat, 0.2));
}
.holo-pool {
  position: absolute;
  inset: -8%;
  border-radius: 50%;
  background: radial-gradient(
    circle,
    rgba(56, 189, 248, 0.5) 0%,
    rgba(37, 99, 235, 0.22) 45%,
    transparent 70%
  );
}
.holo-ring {
  position: absolute;
  border-radius: 50%;
  border: 1px solid rgba(125, 211, 252, 0.75);
  box-shadow:
    0 0 12px rgba(56, 189, 248, 0.6),
    inset 0 0 12px rgba(56, 189, 248, 0.35);
}
.holo-ring.r1 {
  inset: 0;
}
.holo-ring.r2 {
  inset: 14%;
  border-style: dashed;
  border-color: rgba(125, 211, 252, 0.5);
  animation: holo-spin 22s linear infinite;
}
.holo-ring.r3 {
  inset: 30%;
  border-color: rgba(186, 230, 253, 0.8);
  animation: holo-spin 14s linear infinite reverse;
}
.holo-cone {
  position: absolute;
  left: 0;
  top: 0;
  width: clamp(200px, 30vh, 320px);
  height: min(60vh, 540px);
  translate: -50% -100%;
  background: linear-gradient(
    to top,
    rgba(56, 189, 248, 0.22),
    rgba(56, 189, 248, 0.06) 55%,
    transparent
  );
  clip-path: polygon(14% 100%, 86% 100%, 100% 0, 0 0);
  mix-blend-mode: screen;
}
@keyframes holo-spin {
  to {
    rotate: 360deg;
  }
}

.hs {
  position: relative;
  display: block;
  width: 10px;
  height: 10px;
  pointer-events: none;
  opacity: 0;
  transition: opacity 0.5s ease;
}
.hs.hs-on {
  opacity: 1;
}
.hs-dot {
  position: absolute;
  inset: 0;
  border-radius: 9999px;
  background: var(--accent);
  box-shadow:
    0 0 0 3px var(--hs-halo),
    var(--hs-glow);
}
.hs-dot::after {
  content: "";
  position: absolute;
  inset: -6px;
  border-radius: 9999px;
  border: 1px solid var(--accent);
  animation: hs-pulse 2.4s ease-out infinite;
}
.hs-line {
  position: absolute;
  top: 50%;
  width: 44px;
  height: 1px;
  background: var(--accent);
  box-shadow: var(--hs-glow);
  transform: scaleX(0);
  transition: transform 0.6s cubic-bezier(0.16, 1, 0.3, 1) 0.15s;
}
.hs-on .hs-line {
  transform: scaleX(1);
}
.hs-r .hs-line {
  left: 100%;
  transform-origin: left center;
}
.hs-l .hs-line {
  right: 100%;
  transform-origin: right center;
}

.hs-label {
  position: absolute;
  top: 50%;
  translate: 0 -50%;
  display: flex;
  flex-direction: column;
  gap: 2px;
  white-space: nowrap;
  padding: 6px 10px;
  background: var(--hs-bg);
  border: 1px solid var(--hs-line);
  box-shadow: var(--hs-glow);
  backdrop-filter: blur(8px);
  -webkit-backdrop-filter: blur(8px);
  opacity: 0;
  transition: opacity 0.5s ease 0.35s;
}
.hs-on .hs-label {
  opacity: 1;
}
.hs-r .hs-label {
  left: calc(100% + 44px);
}
.hs-l .hs-label {
  right: calc(100% + 44px);
  text-align: right;
}

.hs-kicker {
  font-family: ui-monospace, SFMono-Regular, Menlo, monospace;
  font-size: 9px;
  letter-spacing: 0.14em;
  color: var(--hs-sub);
}
.hs-text {
  font-size: 12px;
  font-weight: 500;
  color: var(--hs-ink);
}
@keyframes hs-pulse {
  0% {
    transform: scale(0.6);
    opacity: 0.9;
  }
  100% {
    transform: scale(1.8);
    opacity: 0;
  }
}

@media (max-width: 1023px) {
  .hs {
    display: none;
  }
  .holo-wrap {
    transform: none;
  }
  .holo-beam,
  .holo-cone {
    mix-blend-mode: normal;
  }
}
@media (prefers-reduced-motion: reduce) {
  .hs-dot::after,
  .holo-lines,
  .holo-beam,
  .holo-ring,
  .pf-theme-dark .mv-stage.is-loaded,
  .pf-theme-dark .holo-wrap.is-booting .mv-stage.is-loaded {
    animation: none;
  }
}
</style>
