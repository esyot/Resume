<script setup>
import { ref, computed, watch, onMounted, onUnmounted } from "vue";
import { useRouter } from "vue-router";
import { ArrowUpRight, ChevronLeft, ChevronRight } from "lucide-vue-next";

const props = defineProps({
  projects: { type: Array, required: true },
  isDesktop: { type: Boolean, default: true },
  reduceMotion: { type: Boolean, default: false },
});

const router = useRouter();
const carouselRef = ref(null);
const isDragging = ref(false);

const clamp = (v, min, max) => Math.min(max, Math.max(min, v));
const maxIndex = () => Math.max(0, props.projects.length - 1);
// Desktop starts centred on the set (1.5 for 4 cards: a symmetric arch).
// Phones show one card at a time, so they start on the first one.
const startIndex = () => (props.isDesktop ? maxIndex() / 2 : 0);

const carouselIndex = ref(startIndex());
let carouselTarget = startIndex();
let carouselVelocity = 0;
let dragStartX = 0;
let dragStartTarget = 0;
let dragMoved = false;
let touched = false; // has the visitor moved the carousel yet?
let rafId = null;
let lastT = 0;

const DRAG_THRESHOLD_PX = 6;
// Horizontal distance between neighbouring cards. Cards are 340px / 272px wide,
// so neighbours overlap only slightly.
const spacing = computed(() => (props.isDesktop ? 318 : 248));

// The card closest to the centre, for the counter and the active styling.
// Ties (x.5) go to the left card.
const activeIdx = computed(() =>
  clamp(Math.round(carouselIndex.value - 0.001), 0, maxIndex()),
);

const toSlug = (name) =>
  String(name || "")
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

const resolveImageSrc = (path) => {
  if (!path) return "";
  return "/" + String(path).replace(/^\/+/, "");
};

const goToSlug = (slug) => {
  if (!slug) return;
  router.push(`/project/${slug}`);
};

const step = (dir) => {
  touched = true;
  carouselTarget = clamp(activeIdx.value + dir, 0, maxIndex());
};

// Pointer events are handled on the flat stage, not on the 3D-transformed cards.
const onStagePointerDown = (e) => {
  if (e.pointerType === "mouse" && e.button !== 0) return;
  dragMoved = false;
  isDragging.value = true;
  dragStartX = e.clientX;
  dragStartTarget = carouselTarget;
  carouselVelocity = 0;
};

const onWindowPointerMove = (e) => {
  if (!isDragging.value) return;
  const dx = e.clientX - dragStartX;
  if (Math.abs(dx) > DRAG_THRESHOLD_PX) {
    dragMoved = true;
    touched = true;
  }
  if (!dragMoved) return;

  const nextTarget = clamp(
    dragStartTarget - dx / spacing.value,
    -0.35,
    maxIndex() + 0.35,
  );
  carouselVelocity = nextTarget - carouselTarget;
  carouselTarget = nextTarget;
};

const onWindowPointerUp = (e) => {
  if (!isDragging.value) return;
  isDragging.value = false;

  // Browser took over the gesture (e.g. vertical scroll): not a tap.
  if (e.type === "pointercancel") {
    dragMoved = false;
    return;
  }

  if (dragMoved) {
    // Fling with momentum, then settle on the nearest whole card.
    carouselTarget = clamp(
      Math.round(carouselTarget + carouselVelocity * 4.5),
      0,
      maxIndex(),
    );
    return;
  }

  // A tap: find which card is under the pointer and open it.
  const hit = document
    .elementsFromPoint(e.clientX, e.clientY)
    .find((el) => el.dataset && el.dataset.slug);
  if (hit) goToSlug(hit.dataset.slug);
};

// Mouse clicks are handled above. This only covers keyboard activation
// (Enter on a focused link), which fires click with detail === 0.
const onLinkClick = (e, project) => {
  e.preventDefault();
  if (e.detail === 0) goToSlug(toSlug(project.name));
};

const onKeydown = (e) => {
  if (e.key === "ArrowLeft") {
    e.preventDefault();
    step(-1);
  } else if (e.key === "ArrowRight") {
    e.preventDefault();
    step(1);
  }
};

const getArcCardStyle = (idx) => {
  const d = idx - carouselIndex.value;
  const absD = Math.abs(d);

  // A symmetric arch: outer cards drop and tilt away from the centre.
  const tx = d * spacing.value;
  const ty = d * d * 14;
  const tz = -absD * 70;
  const rotY = clamp(-d * 9, -24, 24);
  const rotZ = clamp(d * 2, -6, 6);
  const scale = clamp(1 - absD * 0.06, 0.8, 1);

  return {
    transform: `translate3d(${tx.toFixed(1)}px, ${ty.toFixed(1)}px, ${tz.toFixed(1)}px) rotateY(${rotY.toFixed(2)}deg) rotateZ(${rotZ.toFixed(2)}deg) scale(${scale.toFixed(3)})`,
    // Cards stay opaque (no see-through overlaps); far ones fade out at the edges.
    opacity: clamp(1 - Math.max(0, absD - 2.2) * 0.8, 0, 1).toFixed(3),
    zIndex: Math.round(50 - absD * 10),
    // Inactive cards fade toward the page background, in either theme.
    "--dim": clamp(absD * 0.45, 0, 0.55).toFixed(3),
    visibility: absD > 3.5 ? "hidden" : "visible",
  };
};

const tick = (now) => {
  rafId = requestAnimationFrame(tick);
  const dt = lastT ? Math.min(0.05, (now - lastT) / 1000) : 0.016;
  lastT = now;

  if (!isDragging.value) {
    carouselTarget = clamp(carouselTarget, 0, maxIndex());
  }
  const springK = props.reduceMotion ? 1 : 1 - Math.exp(-dt * 10);
  carouselIndex.value += (carouselTarget - carouselIndex.value) * springK;
};

watch(
  () => props.projects.length,
  () => {
    carouselTarget = startIndex();
  },
);

// The parent measures the viewport after mount; re-centre unless the visitor
// has already moved the carousel.
watch(
  () => props.isDesktop,
  () => {
    if (!touched) carouselTarget = startIndex();
  },
);

onMounted(() => {
  rafId = requestAnimationFrame(tick);
  window.addEventListener("pointermove", onWindowPointerMove, {
    passive: true,
  });
  window.addEventListener("pointerup", onWindowPointerUp);
  window.addEventListener("pointercancel", onWindowPointerUp);
});

onUnmounted(() => {
  if (rafId) cancelAnimationFrame(rafId);
  window.removeEventListener("pointermove", onWindowPointerMove);
  window.removeEventListener("pointerup", onWindowPointerUp);
  window.removeEventListener("pointercancel", onWindowPointerUp);
});
</script>

<template>
  <div
    class="relative w-screen left-1/2 -translate-x-1/2 pointer-events-auto"
    role="region"
    aria-roledescription="carousel"
    aria-label="Selected projects"
    @keydown="onKeydown"
  >
    <div
      ref="carouselRef"
      class="arc-stage relative z-50 h-[430px] sm:h-[520px] flex items-center justify-center overflow-visible select-none"
      :class="isDragging ? 'cursor-grabbing' : 'cursor-grab'"
      @pointerdown="onStagePointerDown"
      @dragstart.prevent
    >
      <div
        class="arc-track relative w-full h-full flex items-center justify-center"
      >
        <article
          v-for="(project, idx) in projects"
          :key="project.name"
          :style="getArcCardStyle(idx)"
          class="arc-card absolute w-[272px] sm:w-[340px] overflow-hidden will-change-transform group"
          :class="{ 'is-active': idx === activeIdx }"
        >
          <a
            :href="'/project/' + toSlug(project.name)"
            :data-slug="toSlug(project.name)"
            draggable="false"
            :tabindex="idx === activeIdx ? 0 : -1"
            @click="(e) => onLinkClick(e, project)"
            class="relative block w-full focus:outline-none"
          >
            <!-- Screenshot, framed like a browser window -->
            <div class="arc-shot relative">
              <div
                class="arc-chrome flex items-center gap-1.5 px-3 h-6 pointer-events-none"
              >
                <span class="w-1.5 h-1.5 rounded-full"></span>
                <span class="w-1.5 h-1.5 rounded-full"></span>
                <span class="w-1.5 h-1.5 rounded-full"></span>
                <span
                  class="ml-auto text-[9px] font-mono tracking-widest text-neutral-500"
                  >{{ String(idx + 1).padStart(2, "0") }} /
                  {{ String(projects.length).padStart(2, "0") }}</span
                >
              </div>
              <div class="aspect-[16/10] overflow-hidden">
                <img
                  v-if="project.thumbnail"
                  :src="resolveImageSrc(project.thumbnail)"
                  :alt="`${project.name} screenshot`"
                  draggable="false"
                  loading="lazy"
                  class="w-full h-full object-cover object-top transition-transform duration-700 group-hover:scale-[1.03] pointer-events-none"
                />
              </div>
            </div>

            <!-- Text on a solid panel: always readable -->
            <div class="p-5 space-y-2.5 pointer-events-none">
              <p
                v-if="project.metrics?.[0]"
                class="arc-metric inline-flex items-center gap-1.5 text-[10px] font-mono tracking-wider"
              >
                <span class="w-1.5 h-1.5 rounded-full bg-current"></span>
                {{ project.metrics[0] }}
              </p>
              <h3
                class="font-display text-[1.45rem] sm:text-[1.7rem] leading-[1.08] text-neutral-900 tracking-tight line-clamp-3 sm:line-clamp-2"
              >
                {{ project.name }}
              </h3>
              <p
                class="text-[13px] leading-relaxed text-neutral-600 line-clamp-2"
              >
                {{ project.description }}
              </p>
              <div class="flex items-center justify-between gap-3 pt-1.5">
                <div class="flex flex-wrap gap-1.5 min-w-0">
                  <span
                    v-for="tech in (project.tech_stack || []).slice(0, 3)"
                    :key="tech"
                    class="text-[10px] font-mono px-2 py-0.5 border border-neutral-200 text-neutral-700"
                  >
                    {{ tech }}
                  </span>
                </div>
                <ArrowUpRight
                  class="w-4 h-4 shrink-0 text-neutral-500 group-hover:text-neutral-900 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-all"
                />
              </div>
            </div>
          </a>
          <span class="arc-dim" aria-hidden="true"></span>
        </article>
      </div>
    </div>

    <!-- Controls: visitors shouldn't have to discover dragging -->
    <div
      v-if="projects.length > 1"
      class="relative z-50 flex items-center justify-center gap-5 mt-2"
    >
      <button
        type="button"
        class="arc-btn w-9 h-9 flex items-center justify-center transition-colors disabled:opacity-30"
        :disabled="activeIdx === 0"
        aria-label="Previous project"
        @click="step(-1)"
      >
        <ChevronLeft class="w-4 h-4" />
      </button>
      <span
        class="text-[11px] font-mono tracking-[0.18em] text-neutral-500 tabular-nums"
        aria-live="polite"
      >
        {{ String(activeIdx + 1).padStart(2, "0") }} /
        {{ String(projects.length).padStart(2, "0") }}
      </span>
      <button
        type="button"
        class="arc-btn w-9 h-9 flex items-center justify-center transition-colors disabled:opacity-30"
        :disabled="activeIdx === projects.length - 1"
        aria-label="Next project"
        @click="step(1)"
      >
        <ChevronRight class="w-4 h-4" />
      </button>
    </div>
  </div>
</template>

<style scoped>
.font-display {
  font-family: "Instrument Serif", Georgia, "Times New Roman", serif;
  font-weight: 400;
}

.arc-stage {
  perspective: 1400px;
  touch-action: pan-y;
}

.arc-track {
  transform-style: preserve-3d;
}

.arc-card {
  /* Opaque in both themes: the panel tint layered over the page background,
     so overlapping cards never show through each other. */
  background:
    linear-gradient(var(--panel), var(--panel)),
    var(--bg);
  border: 1px solid var(--panel-line);
  box-shadow: var(--panel-shadow);
  backface-visibility: hidden;
  touch-action: pan-y;
  transition:
    box-shadow 0.35s ease,
    border-color 0.35s ease;
}
.arc-card.is-active {
  box-shadow: var(--panel-shadow-hover);
}
.arc-card:hover {
  border-color: var(--panel-line-hover);
}

.arc-shot {
  border-bottom: 1px solid var(--panel-line);
}
.arc-chrome {
  background: var(--chip-bg);
  border-bottom: 1px solid var(--panel-line);
}
.arc-chrome > span:not(:last-child) {
  background: var(--panel-line-hover);
}

.arc-metric {
  color: var(--accent);
}

/* Fades inactive cards toward the page colour (works in light and dark). */
.arc-dim {
  position: absolute;
  inset: 0;
  background: var(--bg);
  opacity: var(--dim, 0);
  pointer-events: none;
  transition: opacity 0.2s linear;
}

.arc-btn {
  color: var(--accent);
  border: 1px solid var(--panel-line);
  background: var(--chip-bg);
}
.arc-btn:hover:not(:disabled) {
  border-color: var(--panel-line-hover);
}
</style>
