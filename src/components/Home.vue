<script setup>
import { ref, computed, watch, nextTick, onMounted, onUnmounted } from "vue";
import { useToast } from "vue-toastification";
import {
  Send,
  ArrowUpRight,
  Github,
  Linkedin,
  Download,
  Mail,
  MapPin,
  Briefcase,
  Sun,
  Moon,
} from "lucide-vue-next";

import { projects } from "../data/projects.js";
import AnimatedCounter from "./AnimatedCounter.vue";
import HoloPortraitStage from "./HoloPortraitStage.vue";
import WorkArcCarousel from "./WorkArcCarousel.vue";

const toast = useToast();

const showAllProjects = ref(false);
const rootRef = ref(null);
const mainRef = ref(null);
const modelLoaded = ref(false);
const loadProgress = ref(0);
const activeStage = ref("intro");
const stageCenters = ref([]);
const isDesktop = ref(true);
const reduceMotion = ref(false);
const currentThetaDeg = ref(72);

const STAGES = [
  {
    id: "intro",
    label: "Intro",
    anchor: "top",
    pose: { theta: 72, phi: 82, radius: 105, offsetX: -0.14, panX: 0, panY: 0 },
  },
  {
    id: "work",
    label: "Work",
    anchor: "work",
    pose: { theta: 35, phi: 74, radius: 112, offsetX: -0.08, panX: 0, panY: 0 },
  },
  {
    id: "about",
    label: "Services",
    anchor: "about",
    pose: {
      theta: 115,
      phi: 76,
      radius: 98,
      offsetX: -0.22,
      panX: 0.26,
      panY: 0,
    },
  },
  {
    id: "experience",
    label: "Track record",
    anchor: "experience",
    pose: { theta: 105, phi: 86, radius: 100, offsetX: -0.2, panX: 0, panY: 0 },
  },
  {
    id: "toolset",
    label: "Free prototype",
    anchor: "toolset",
    pose: {
      theta: 48,
      phi: 78,
      radius: 96,
      offsetX: -0.1,
      panX: -0.26,
      panY: 0,
    },
  },
  {
    id: "contact",
    label: "Contact",
    anchor: "contact",
    pose: { theta: 72, phi: 82, radius: 94, offsetX: -0.14, panX: 0, panY: 0 },
  },
];

/* Theme */
const THEME_KEY = "portfolio-theme";
const readStoredTheme = () => {
  try {
    return localStorage.getItem(THEME_KEY);
  } catch {
    return null;
  }
};
const systemPrefersDark = () =>
  typeof window !== "undefined" &&
  !!window.matchMedia?.("(prefers-color-scheme: dark)").matches;

const isDark = ref(
  readStoredTheme() ? readStoredTheme() === "dark" : systemPrefersDark(),
);
const themeClass = computed(() =>
  isDark.value ? "pf-theme-dark" : "pf-theme-light",
);

const syncDocumentTheme = (dark) => {
  try {
    document.documentElement.style.colorScheme = dark ? "dark" : "light";
    document.documentElement.style.backgroundColor = dark
      ? "#060b14"
      : "#f4f5f6";
  } catch {
    /* ignore */
  }
};

const toggleTheme = () => {
  isDark.value = !isDark.value;
  try {
    localStorage.setItem(THEME_KEY, isDark.value ? "dark" : "light");
  } catch {
    /* ignore */
  }
};

/* Contact & Data */
const form = ref({ name: "", email: "", subject: "", message: "" });
const EMAIL = "rei.nhard3367@gmail.com";
// Set VITE_FORMSPREE_ENDPOINT (e.g. https://formspree.io/f/abcd1234) in .env.local
// and in Vercel → Project → Settings → Environment Variables. Without it, the
// form opens the visitor's own email app with the message pre-filled.
const FORMSPREE_ENDPOINT = import.meta.env.VITE_FORMSPREE_ENDPOINT || "";
const submitting = ref(false);

const copyEmail = async () => {
  try {
    await navigator.clipboard.writeText(EMAIL);
    toast.success("Email copied to clipboard.");
  } catch {
    toast.error("Couldn't copy — select the email manually.");
  }
};

const submitContact = async () => {
  if (!form.value.name || !form.value.message || !form.value.email) {
    toast.error("Please fill in your name, email, and message.");
    return;
  }
  submitting.value = true;
  try {
    if (!FORMSPREE_ENDPOINT) throw new Error("No form endpoint configured");
    const res = await fetch(FORMSPREE_ENDPOINT, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Accept: "application/json",
      },
      body: JSON.stringify(form.value),
    });
    if (!res.ok) throw new Error("Network error");
    toast.success("Message sent — I'll get back to you soon.");
    form.value = { name: "", email: "", subject: "", message: "" };
  } catch {
    const subject = encodeURIComponent(
      form.value.subject || `Inquiry from ${form.value.name}`,
    );
    const body = encodeURIComponent(
      `${form.value.message}\n\nFrom: ${form.value.name}\nEmail: ${form.value.email}`,
    );
    // mailto works with whatever mail app the visitor uses (Gmail-only links
    // fail for anyone not signed in to Gmail, and on most phones).
    window.location.href = `mailto:${EMAIL}?subject=${subject}&body=${body}`;
    toast.info("Your email app should open with the message ready to send.");
  } finally {
    submitting.value = false;
  }
};

const careerHistory = [
  {
    title: "Senior Software Engineer",
    company: "Hashed.IT",
    employment_type: "Contract",
    period: "May 2024 — May 2025",
    location: "Remote",
    stack: "Laravel · React · AI integrations · PostgreSQL",
    bullets: [
      "Engineered intelligent systems and digital solutions powering the next generation of local industries.",
      "Integrated advanced AI solutions and optimized backend architectures to scale system capabilities.",
    ],
  },
  {
    title: "Web Developer",
    company: "Brandetize",
    employment_type: "Contract",
    period: "Dec 2023 — Mar 2024",
    location: "Remote",
    stack: "JavaScript · API Integrations · Marketing Funnels",
    bullets: [
      "Built and optimized the high-performing digital architecture driving company and client growth.",
      "Focused on engineering seamless marketing funnels, scaling robust lead generation systems, and managing platform maintenance.",
    ],
  },
  {
    title: "Web Developer",
    company: "Onda Fit",
    employment_type: "Contract",
    period: "Jun 2023 — Dec 2023",
    location: "Remote",
    stack: "React · Laravel · Payment Gateways",
    bullets: [
      "Served as a pioneer developer building the definitive management platform for Philippine sports and wellness hubs (pickleball, Pilates).",
      "Optimized local business operations by streamlining scheduling systems and driving membership retention features.",
    ],
  },
  {
    title: "Software Developer (Thesis Project)",
    company: "Mater Dei College – Bohol",
    employment_type: "Academic",
    period: "Jan 2023 — Apr 2023",
    location: "Bohol, PH",
    stack: "Laravel · Vue · Inertia · Tailwind",
    bullets: [
      "Developed the Mater Dei College Enterprise Management Platform (PRMS, SEC, HR systems).",
      "Built an Asset Management Engine to digitize equipment leasing workflows.",
      "Built an HR & Leave Automation module handling secure, digital leave requests.",
    ],
  },
  {
    title: "Freelance Software Engineer",
    company: "Independent",
    employment_type: "Freelance",
    period: "Since 2021",
    location: "Remote",
    stack: "Laravel · Vue · React · Next.js · Prisma · Tailwind",
    bullets: [
      "Architected and deployed scalable web applications using modern JavaScript frameworks.",
      "Integrated third-party APIs, database solutions, and cloud services to deliver robust end-to-end digital solutions.",
      "Managed full project lifecycles independently, ensuring on-time delivery and adherence to high-quality software standards.",
    ],
  },
];

const personalDetails = {
  name: "Reinhard Esteban",
  title: "Freelance Full-Stack Developer",
  location: "Philippines · Remote (GMT+8)",
};

// Hero headline, split into words for the staggered entrance.
const headlineWords = [
  ..."I build software that companies twice my size would charge you"
    .split(" ")
    .map((text) => ({ text })),
  { text: "three times", accent: true },
  { text: "for." },
];

// The free-prototype offer, shown in the "toolset" stage.
const offerSteps = [
  {
    title: "Tell me what's broken",
    detail:
      "A short message or call. Describe how things work today and what's slowing you down. No spec, no jargon.",
  },
  {
    title: "Get a free working prototype",
    detail:
      "I build a clickable prototype of the screen that matters most, using your real workflow. You don't pay anything for it.",
  },
  {
    title: "Love it? We build it.",
    detail:
      "We agree a fixed price and timeline, and I build the real thing. If you don't like the prototype, you walk away with no invoice.",
  },
];

const coreStack = [
  "Laravel",
  "React",
  "Next.js",
  "Vue",
  "TypeScript",
  "PostgreSQL",
  "MySQL",
  "Tailwind",
  "Claude & LLM APIs",
];

// How I build: AI-assisted development, framed around what the client gets.
const buildPractices = [
  {
    title: "AI-assisted, human-owned",
    detail:
      "I build with Claude to move fast, but nothing ships until I've reviewed it, run it, and understand every line. You get speed without mystery code.",
  },
  {
    title: "Your data stays yours",
    detail:
      "Your business data, passwords, and customer records never go into an AI tool without your explicit OK.",
  },
  {
    title: "Always on current tech",
    detail:
      "I keep up with what's new, from the latest AI models to modern Laravel, React, and Next.js, so your system isn't outdated on launch day.",
  },
];

// Each service links to a shipped project as proof.
const services = [
  {
    title: "POS, inventory & multi-branch systems",
    detail:
      "Offline-first, so sales keep going when the internet drops. Running across 9 branches.",
    proof: "Multi-Branch Business ERP & POS",
  },
  {
    title: "Custom AI for your business",
    detail:
      "AI built into the tools you already use: assistants that answer from your own data, document reading, smart reports, and automating repetitive tasks.",
    proof: "ScratchSQL",
  },
  {
    title: "Online booking & payments",
    detail:
      "Direct reservations, 24/7, with PayMongo and GCash built in. No OTA commission.",
    proof: "CG's Travellers Inn",
  },
  {
    title: "Dashboards & internal tools",
    detail:
      "Replace spreadsheets and paper forms with one system. Fewer data-entry errors, faster approvals.",
    proof: "MDC HR",
  },
  {
    title: "Websites & sales funnels",
    detail:
      "Fast brand sites that turn visitors into inquiries and sales.",
    proof: "Keith Kurlander",
  },
];

const projectSlug = (name) =>
  name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)+/g, "");

const stats = computed(() => [
  { text: "Since 2021", label: "Freelance" },
  { value: projects.length, label: "Projects Shipped" },
  { text: "< 24h", label: "Reply time" },
]);

const featuredProjects = computed(() => projects.filter((p) => p.featured));
const otherProjects = computed(() => projects.filter((p) => !p.featured));
const visibleProjects = computed(() =>
  showAllProjects.value ? projects : featuredProjects.value,
);

/* Scroll & Panel Tilt */
let layoutTimer = null;
let revealObserver = null;
let layoutObserver = null;
let scrollRaf = null;
let lastScrollY = 0;
let scrollVel = 0;
const clamp = (v, min, max) => Math.min(max, Math.max(min, v));

const setVar = (name, value) => {
  try {
    rootRef.value?.style.setProperty(name, value);
  } catch {
    /* ignore */
  }
};

const computeLayout = () => {
  if (typeof window === "undefined") return;
  isDesktop.value = window.innerWidth >= 1024;
  const scope = rootRef.value || document;
  stageCenters.value = STAGES.map((s) => {
    const el = scope.querySelector(`[data-stage="${s.id}"]`);
    if (!el) return 0;
    const r = el.getBoundingClientRect();
    return r.top + window.scrollY + r.height / 2;
  });
};

const scheduleLayout = () => {
  clearTimeout(layoutTimer);
  layoutTimer = setTimeout(computeLayout, 120);
};

const onCameraMetrics = ({ theta, ox, oy, flat }) => {
  currentThetaDeg.value = theta;
  setVar("--ox", ox.toFixed(3));
  setVar("--oy", oy.toFixed(3));
  setVar("--flat", flat.toFixed(3));
};

const onLoadStatus = ({ loaded, progress, error, skipped }) => {
  // Hide the loader once there's nothing left to wait for: loaded, failed,
  // or skipped (no 3D on mobile).
  modelLoaded.value = Boolean(loaded || error || skipped);
  loadProgress.value = progress;
};

const onScroll = () => {
  if (scrollRaf) return;
  scrollRaf = requestAnimationFrame(() => {
    scrollRaf = null;
    const y = window.scrollY;
    const dy = y - lastScrollY;
    lastScrollY = y;
    scrollVel += (clamp(dy / 24, -1, 1) - scrollVel) * 0.25;
    const max = Math.max(
      1,
      document.documentElement.scrollHeight - window.innerHeight,
    );
    setVar("--sv", scrollVel.toFixed(3));
    setVar("--sp", clamp(y / max, 0, 1).toFixed(4));
  });
};

const handleCardMove = (e) => {
  if (!isDesktop.value || reduceMotion.value) return;
  const el = e.currentTarget;
  const rect = el.getBoundingClientRect();
  const x = (e.clientX - rect.left) / rect.width - 0.5;
  const y = (e.clientY - rect.top) / rect.height - 0.5;
  el.style.setProperty("--rx", `${(x * 4.5).toFixed(2)}deg`);
  el.style.setProperty("--ry", `${(-y * 4.5).toFixed(2)}deg`);
  el.style.setProperty("--tz", "6px");
  el.style.setProperty("--mx", `${((x + 0.5) * 100).toFixed(1)}%`);
  el.style.setProperty("--my", `${((y + 0.5) * 100).toFixed(1)}%`);
  el.style.setProperty("--glare", "0.5");
};

const handleCardLeave = (e) => {
  const el = e.currentTarget;
  el.style.setProperty("--rx", "0deg");
  el.style.setProperty("--ry", "0deg");
  el.style.setProperty("--tz", "0px");
  el.style.setProperty("--glare", "0");
};

const observeReveals = () => {
  if (!revealObserver) return;
  rootRef.value?.querySelectorAll(".reveal:not([data-obs])").forEach((el) => {
    el.dataset.obs = "1";
    revealObserver.observe(el);
  });
};

const goTo = (anchor) => {
  document.getElementById(anchor)?.scrollIntoView({
    behavior: reduceMotion.value ? "auto" : "smooth",
    block: "start",
  });
};

onMounted(() => {
  reduceMotion.value = Boolean(
    window.matchMedia?.("(prefers-reduced-motion: reduce)").matches,
  );
  syncDocumentTheme(isDark.value);
  computeLayout();
  lastScrollY = window.scrollY;

  window.addEventListener("resize", scheduleLayout, { passive: true });
  window.addEventListener("scroll", onScroll, { passive: true });

  if (typeof ResizeObserver !== "undefined" && mainRef.value) {
    layoutObserver = new ResizeObserver(scheduleLayout);
    layoutObserver.observe(mainRef.value);
  }

  if (typeof IntersectionObserver !== "undefined") {
    revealObserver = new IntersectionObserver(
      (entries) =>
        entries.forEach((entry) => {
          if (!entry.isIntersecting) return;
          entry.target.classList.add("revealed");
          revealObserver.unobserve(entry.target);
        }),
      { threshold: 0.1, rootMargin: "0px 0px -6% 0px" },
    );
    observeReveals();
  } else {
    rootRef.value
      ?.querySelectorAll(".reveal")
      .forEach((el) => el.classList.add("revealed"));
  }
});

onUnmounted(() => {
  window.removeEventListener("resize", scheduleLayout);
  window.removeEventListener("scroll", onScroll);
  clearTimeout(layoutTimer);
  if (scrollRaf) cancelAnimationFrame(scrollRaf);
  revealObserver?.disconnect();
  layoutObserver?.disconnect();
});

watch(showAllProjects, () => nextTick(observeReveals));
watch(isDark, (dark) => syncDocumentTheme(dark));
</script>

<template>
  <div
    ref="rootRef"
    :class="themeClass"
    class="pf-root relative min-h-screen bg-[color:var(--bg)] text-neutral-900 antialiased font-sans selection:bg-[color:var(--sel-bg)] selection:text-[color:var(--sel-fg)] overflow-x-clip"
  >
    <div
      class="fixed inset-0 z-0 flex items-center justify-center pointer-events-none"
      aria-hidden="true"
    >
      <div class="backdrop-wash absolute inset-0"></div>
      <div class="backdrop-grid absolute inset-0"></div>
      <div
        class="ring-glow hidden lg:block w-[460px] h-[460px] border border-neutral-300/60 rounded-full relative translate-x-10 transition-[scale,opacity] duration-700"
        :class="
          activeStage === 'work'
            ? 'scale-110 opacity-40'
            : 'scale-100 opacity-75'
        "
      >
        <div
          class="absolute inset-7 rounded-full border border-dashed border-neutral-300/70 will-change-transform"
          :style="{ transform: `rotate(${72 - currentThetaDeg}deg)` }"
        >
          <span
            class="absolute -top-[3px] left-1/2 -translate-x-1/2 w-1.5 h-1.5 bg-[color:var(--accent)] rotate-45"
          ></span>
        </div>
        <span
          class="absolute -top-2 left-1/2 -translate-x-1/2 text-[9px] font-mono text-neutral-400 tracking-widest bg-[color:var(--bg)] px-2"
        >
          Orbit {{ currentThetaDeg }}°
        </span>
        <span
          class="absolute -bottom-2 left-1/2 -translate-x-1/2 text-[9px] font-mono text-neutral-400 tracking-widest bg-[color:var(--bg)] px-2 capitalize"
        >
          {{ STAGES.find((s) => s.id === activeStage)?.label }}
        </span>
      </div>
    </div>

    <HoloPortraitStage
      :active-stage="activeStage"
      :stage-centers="stageCenters"
      :stages="STAGES"
      :is-dark="isDark"
      :is-desktop="isDesktop"
      :reduce-motion="reduceMotion"
      :project-count="projects.length"
      @update:stage="activeStage = $event"
      @camera-metrics="onCameraMetrics"
      @load-status="onLoadStatus"
    />

    <header
      class="fixed top-0 inset-x-0 z-40 border-b border-neutral-200/80 bg-[color:var(--chrome)] backdrop-blur-md"
    >
      <div
        class="max-w-7xl mx-auto w-full px-5 sm:px-10 py-4 flex items-center justify-center"
      >
        <nav
          class="flex items-center gap-5 sm:gap-7 text-[11px] tracking-[0.14em] font-medium text-neutral-500"
        >
          <a
            href="#work"
            class="hidden sm:inline hover:text-neutral-900 transition-colors"
            >Work</a
          >
          <a
            href="#about"
            class="hidden sm:inline hover:text-neutral-900 transition-colors"
            >Services</a
          >
          <a
            href="#experience"
            class="hidden md:inline hover:text-neutral-900 transition-colors"
            >Track record</a
          >
          <a
            href="#toolset"
            class="hidden md:inline hover:text-neutral-900 transition-colors"
            >How it works</a
          >
          <button
            @click="toggleTheme"
            :aria-pressed="isDark"
            class="inline-flex items-center gap-1 text-neutral-500 hover:text-neutral-900 transition-colors"
          >
            <Sun v-if="isDark" class="w-3.5 h-3.5" />
            <Moon v-else class="w-3.5 h-3.5" />
            <span class="hidden md:inline">{{
              isDark ? "Light" : "Dark"
            }}</span>
          </button>
          <a
            href="/assets/cv/resteban_portfolio.pdf"
            download
            class="hidden sm:inline-flex items-center gap-1.5 hover:text-neutral-900 transition-colors"
          >
            CV <Download class="w-3 h-3" />
          </a>
          <a
            href="#contact"
            class="btn-solid inline-flex items-center gap-1.5 px-3 py-1.5 transition-colors"
          >
            Free prototype <ArrowUpRight class="w-3 h-3" />
          </a>
        </nav>
      </div>
      <div
        class="prog absolute bottom-0 left-0 h-px w-full origin-left bg-[color:var(--accent)]"
        style="transform: scaleX(var(--sp, 0))"
      ></div>
    </header>

    <Transition name="fade">
      <div
        v-if="!modelLoaded"
        class="fixed bottom-14 inset-x-0 z-40 flex flex-col items-center gap-3 pointer-events-none"
        role="status"
      >
        <div class="w-40 h-px bg-neutral-300 overflow-hidden">
          <div
            class="h-full bg-[color:var(--accent)] transition-all duration-200"
            :style="{ width: `${loadProgress}%` }"
          ></div>
        </div>
        <span class="text-[10px] font-mono tracking-[0.18em] text-neutral-500"
          >Loading 3D model · {{ loadProgress }}%</span
        >
      </div>
    </Transition>

    <nav
      class="hidden xl:flex fixed right-6 top-1/2 -translate-y-1/2 z-40 flex-col items-end gap-3.5"
      aria-label="Page sections"
    >
      <button
        v-for="s in STAGES"
        :key="s.id"
        @click="goTo(s.anchor)"
        class="rail-item group flex items-center gap-3 text-[10px] font-mono tracking-widest"
        :class="
          activeStage === s.id
            ? 'text-[color:var(--accent)]'
            : 'text-neutral-400'
        "
      >
        <span class="opacity-0 group-hover:opacity-100 transition-opacity">{{
          s.label
        }}</span>
        <span
          class="block h-px bg-current transition-all duration-500"
          :class="activeStage === s.id ? 'w-8' : 'w-3 group-hover:w-5'"
        ></span>
      </button>
    </nav>

    <main
      ref="mainRef"
      class="relative z-30 pointer-events-none max-w-7xl mx-auto px-5 sm:px-10"
    >
      <section
        id="top"
        data-stage="intro"
        class="min-h-screen pt-28 pb-16 flex flex-col justify-between"
      >
        <div
          class="grid grid-cols-1 lg:grid-cols-12 gap-8 items-start pt-4 sm:pt-8"
        >
          <div
            @mousemove="handleCardMove"
            @mouseleave="handleCardLeave"
            style="--i: 1; --depth: 1.1"
            class="reveal lg:col-span-5 pointer-events-auto floating-panel p-6 sm:p-8"
          >
            <div
              class="flex flex-wrap items-center gap-x-4 gap-y-1.5 mb-5 text-[10px] font-mono tracking-widest text-neutral-500"
            >
              <span class="inline-flex items-center gap-1.5"
                ><Briefcase class="w-3 h-3" /> {{ personalDetails.name }} ·
                {{ personalDetails.title }}</span
              >
              <span class="inline-flex items-center gap-1.5"
                ><MapPin class="w-3 h-3" /> {{ personalDetails.location }}</span
              >
            </div>
            <h1
              class="font-display text-[2.6rem] sm:text-6xl tracking-tight leading-[1.02] text-neutral-900 mb-6"
            >
              <template v-for="(w, i) in headlineWords" :key="i">
                <span
                  class="hl-word"
                  :class="{ 'hl-accent': w.accent }"
                  :style="{ '--w': i }"
                  >{{ w.text }}</span
                >{{ " " }}
              </template>
            </h1>
            <p
              class="text-[15px] sm:text-base text-neutral-700 leading-relaxed mb-3"
            >
              <strong class="text-neutral-900">No agency. No fluff.</strong>
              {{ projects.length }} systems shipped, including a POS running 9
              branches offline and an AI copilot that writes database code.
            </p>
            <p
              class="text-[15px] sm:text-base text-neutral-700 leading-relaxed mb-7"
            >
              I'm early in building my reputation, which is exactly why you get
              my best work, and why
              <strong class="text-neutral-900"
                >your first prototype is free.</strong
              >
            </p>
            <div class="flex flex-wrap items-center gap-x-6 gap-y-3">
              <a
                href="#contact"
                class="btn-solid cta-pulse text-xs tracking-[0.14em] font-medium px-4 py-2.5 inline-flex items-center gap-2 transition-colors"
              >
                Get a free prototype <ArrowUpRight class="w-3.5 h-3.5" />
              </a>
              <a
                href="#work"
                class="text-xs font-mono tracking-wider text-neutral-500 hover:text-neutral-900 underline decoration-neutral-300 underline-offset-4 transition-colors"
              >
                See what I've built
              </a>
            </div>
          </div>
          <div class="hidden lg:block lg:col-span-4 min-h-[340px]"></div>
        </div>

        <div class="grid grid-cols-1 lg:grid-cols-12 pt-12">
          <div
            @mousemove="handleCardMove"
            @mouseleave="handleCardLeave"
            style="--i: 3; --depth: 0.6"
            class="reveal lg:col-span-6 lg:col-start-4 pointer-events-auto floating-panel grid grid-cols-3 divide-x divide-neutral-200"
          >
            <div
              v-for="stat in stats"
              :key="stat.label"
              class="py-4 px-3 sm:px-6 text-center"
            >
              <div
                class="font-display text-neutral-900"
                :class="stat.text ? 'text-xl sm:text-3xl' : 'text-3xl'"
              >
                <AnimatedCounter
                  v-if="stat.value !== undefined"
                  :value="stat.value"
                />
                <span v-else>{{ stat.text }}</span>
              </div>
              <div
                class="text-[10px] font-mono tracking-widest text-neutral-400 mt-1"
              >
                {{ stat.label }}
              </div>
            </div>
          </div>
        </div>
      </section>

      <section id="work" data-stage="work" class="py-20 sm:py-32">
        <div class="grid grid-cols-1 lg:grid-cols-12 mb-6">
          <div
            style="--i: 0; --depth: 0.8"
            class="reveal lg:col-span-5 pointer-events-auto floating-panel px-6 py-4 flex items-center justify-between"
          >
            <span
              class="text-[11px] font-mono tracking-[0.18em] text-neutral-500"
            >
              Proof, not promises ({{ visibleProjects.length }}/{{
                projects.length
              }})
            </span>
            <div class="flex items-center gap-4">
              <span
                class="hidden sm:inline text-[10px] font-mono text-neutral-400"
                >Drag to explore</span
              >
              <button
                v-if="otherProjects.length"
                @click="showAllProjects = !showAllProjects"
                class="text-xs font-medium text-neutral-900 border-b border-neutral-900 pb-0.5"
              >
                {{ showAllProjects ? "Featured only" : "View all" }}
              </button>
            </div>
          </div>
        </div>

        <WorkArcCarousel
          :projects="visibleProjects"
          :is-desktop="isDesktop"
          :reduce-motion="reduceMotion"
        />
      </section>

      <section
        id="about"
        data-stage="about"
        class="py-20 sm:py-32 grid grid-cols-1 lg:grid-cols-12 items-center"
      >
        <div
          @mousemove="handleCardMove"
          @mouseleave="handleCardLeave"
          style="--i: 0; --depth: 1.25"
          class="reveal lg:col-span-5 lg:col-start-8 pointer-events-auto floating-panel p-7 sm:p-9 space-y-6"
        >
          <div class="flex items-center justify-between">
            <span
              class="text-[11px] font-mono tracking-[0.18em] text-neutral-400"
              >Services</span
            >
            <span class="text-[11px] font-mono text-neutral-400">GMT+8</span>
          </div>
          <h2 class="font-display text-3xl sm:text-4xl text-neutral-900">
            What I can build for you
          </h2>
          <ul class="divide-y divide-neutral-200/80 border-y border-neutral-200/80">
            <li v-for="s in services" :key="s.title" class="py-4">
              <h3 class="text-[15px] font-semibold text-neutral-900">
                {{ s.title }}
              </h3>
              <p class="text-[14px] leading-[1.65] text-neutral-600 mt-1">
                {{ s.detail }}
              </p>
              <router-link
                :to="`/project/${projectSlug(s.proof)}`"
                class="mt-1.5 inline-flex items-center gap-1 text-[11px] font-mono tracking-wider text-neutral-500 hover:text-neutral-900 underline decoration-neutral-300 underline-offset-4"
              >
                Case study: {{ s.proof }} <ArrowUpRight class="w-3 h-3" />
              </router-link>
            </li>
          </ul>
          <p class="text-[15px] leading-[1.75] text-neutral-700">
            Freelancing since 2021. You deal with me directly, not an agency
            account manager: one person who designs it, builds it, and stays
            around to support it after launch.
          </p>
          <div class="space-y-4 pt-5 border-t border-neutral-200/80">
            <span
              class="block text-[11px] font-mono tracking-[0.18em] text-neutral-400"
              >How I build</span
            >
            <ul class="space-y-3.5">
              <li v-for="b in buildPractices" :key="b.title">
                <h3 class="text-[14px] font-semibold text-neutral-900">
                  {{ b.title }}
                </h3>
                <p class="text-[13.5px] leading-[1.65] text-neutral-600 mt-0.5">
                  {{ b.detail }}
                </p>
              </li>
            </ul>
          </div>
          <div class="flex flex-wrap gap-5 pt-3 border-t border-neutral-200/80">
            <a
              href="https://github.com/esyot"
              target="_blank"
              rel="noopener"
              class="text-xs font-mono tracking-wider text-neutral-900 hover:underline underline-offset-4 inline-flex items-center gap-1.5"
            >
              <Github :size="13" /> GitHub
            </a>
            <a
              href="https://www.linkedin.com/in/reinhard-esteban/"
              target="_blank"
              rel="noopener"
              class="text-xs font-mono tracking-wider text-neutral-900 hover:underline underline-offset-4 inline-flex items-center gap-1.5"
            >
              <Linkedin :size="13" /> LinkedIn
            </a>
            <a
              :href="'mailto:' + EMAIL"
              class="text-xs font-mono text-neutral-600 hover:text-neutral-900 inline-flex items-center gap-1.5"
            >
              <Mail :size="13" /> {{ EMAIL }}
            </a>
          </div>
        </div>
      </section>

      <section
        id="experience"
        data-stage="experience"
        class="py-20 sm:py-32 grid grid-cols-1 lg:grid-cols-12 gap-8 items-start"
      >
        <div
          @mousemove="handleCardMove"
          @mouseleave="handleCardLeave"
          style="--i: 0; --depth: 0.7"
          class="reveal lg:col-span-4 lg:col-start-1 lg:sticky lg:top-24 pointer-events-auto floating-panel p-6 sm:p-7 space-y-6 order-2 lg:order-1"
        >
          <span
            class="block text-[11px] font-mono tracking-[0.18em] text-neutral-400"
            >Education</span
          >
          <div class="space-y-5 divide-y divide-neutral-200">
            <div>
              <h3 class="text-base font-semibold text-neutral-900">
                Mater Dei College
              </h3>
              <p class="text-sm text-neutral-600 mt-1">
                Bachelor of Science in Information Technology
              </p>
            </div>
            <div class="pt-5">
              <h3 class="text-base font-semibold text-neutral-900">
                San Agustin National High School
              </h3>
              <p class="text-sm text-neutral-600 mt-1">
                Senior High School – Programming & Animation (NCIII Certified)
              </p>
            </div>
          </div>
        </div>

        <div class="lg:col-span-6 lg:col-start-7 space-y-5 order-1 lg:order-2">
          <div
            style="--i: 0; --depth: 1"
            class="reveal pointer-events-auto floating-panel px-6 py-4"
          >
            <span
              class="text-[11px] font-mono tracking-[0.18em] text-neutral-500"
              >Track record: companies that already trusted me</span
            >
          </div>
          <div
            v-for="(job, idx) in careerHistory"
            :key="idx"
            @mousemove="handleCardMove"
            @mouseleave="handleCardLeave"
            :style="{ '--i': 0, '--depth': 0.9 + (idx % 3) * 0.2 }"
            class="reveal pointer-events-auto floating-panel p-6 sm:p-7"
          >
            <div
              class="flex flex-col sm:flex-row sm:items-baseline sm:justify-between gap-1.5 mb-2"
            >
              <h3 class="text-base sm:text-lg font-semibold text-neutral-900">
                {{ job.title }}
                <span class="text-neutral-500 font-normal"
                  >— {{ job.company }}</span
                >
              </h3>
              <span
                class="text-[10px] font-mono tracking-widest text-neutral-400 flex-shrink-0"
                >{{ job.period }}</span
              >
            </div>
            <p class="text-[11px] font-mono text-neutral-500 mb-3">
              {{ job.employment_type }} · {{ job.location }}
              <span v-if="job.stack">— {{ job.stack }}</span>
            </p>
            <ul class="space-y-1.5 list-disc list-outside ml-4">
              <li
                v-for="(b, i) in job.bullets"
                :key="i"
                class="text-[14px] leading-[1.65] text-neutral-600"
              >
                {{ b }}
              </li>
            </ul>
          </div>
        </div>
      </section>

      <section
        id="toolset"
        data-stage="toolset"
        class="py-20 sm:py-32 grid grid-cols-1 lg:grid-cols-12"
      >
        <div
          @mousemove="handleCardMove"
          @mouseleave="handleCardLeave"
          style="--i: 0; --depth: 1.15"
          class="reveal lg:col-span-6 lg:col-start-1 pointer-events-auto floating-panel p-7 sm:p-9 space-y-6"
        >
          <div class="flex items-center justify-between">
            <span
              class="text-[11px] font-mono tracking-[0.18em] text-neutral-400"
              >The offer</span
            >
            <span
              class="offer-badge text-[10px] font-mono tracking-[0.16em] px-2 py-1"
              >₱0 to start</span
            >
          </div>
          <h2
            class="font-display text-4xl sm:text-5xl text-neutral-900 leading-[1.05]"
          >
            See it working <em class="hl-accent not-italic">before</em> you pay
            a peso.
          </h2>
          <p class="text-[15px] leading-[1.75] text-neutral-700">
            You shouldn't have to gamble on a developer you just found. So
            don't. I'll prove it first.
          </p>
          <ol class="space-y-5">
            <li
              v-for="(step, i) in offerSteps"
              :key="step.title"
              class="grid grid-cols-[2.25rem_1fr] gap-3 items-baseline"
            >
              <span class="font-display text-2xl text-neutral-400">{{
                String(i + 1).padStart(2, "0")
              }}</span>
              <div>
                <h3 class="text-[15px] font-semibold text-neutral-900">
                  {{ step.title }}
                </h3>
                <p class="text-[14px] leading-[1.65] text-neutral-600 mt-1">
                  {{ step.detail }}
                </p>
              </div>
            </li>
          </ol>
          <div
            class="flex flex-wrap items-center gap-x-6 gap-y-3 pt-5 border-t border-neutral-200/80"
          >
            <a
              href="#contact"
              class="btn-solid cta-pulse text-xs tracking-[0.14em] font-medium px-4 py-2.5 inline-flex items-center gap-2 transition-colors"
            >
              Claim your free prototype <ArrowUpRight class="w-3.5 h-3.5" />
            </a>
            <span class="text-[11px] font-mono text-neutral-500"
              >Built with {{ coreStack.join(" · ") }}</span
            >
          </div>
        </div>
      </section>

      <section
        id="contact"
        data-stage="contact"
        class="py-20 sm:py-32 grid grid-cols-1 lg:grid-cols-12"
      >
        <div
          @mousemove="handleCardMove"
          @mouseleave="handleCardLeave"
          style="--i: 0; --depth: 0.8"
          class="reveal lg:col-span-6 lg:col-start-4 pointer-events-auto floating-panel p-7 sm:p-10 space-y-7"
        >
          <div class="space-y-3">
            <span
              class="text-[11px] font-mono tracking-[0.18em] text-neutral-400"
              >Contact</span
            >
            <h2
              class="font-display text-4xl sm:text-5xl text-neutral-900 leading-tight"
            >
              Get your free prototype.
            </h2>
            <p class="text-[15px] leading-relaxed text-neutral-600">
              Tell me what's slowing your business down in a few lines. No spec
              needed. I'll reply within a day with a couple of questions, then
              build you a working prototype. You pay nothing unless you want the
              full build.
            </p>
            <div
              class="flex flex-wrap items-center gap-x-5 gap-y-2 text-xs font-mono"
            >
              <a
                :href="'mailto:' + EMAIL"
                class="text-neutral-900 underline decoration-neutral-300 underline-offset-4 hover:decoration-neutral-900"
                >{{ EMAIL }}</a
              >
              <button
                @click="copyEmail"
                class="text-neutral-500 hover:text-neutral-900 transition-colors"
              >
                [Copy email]
              </button>
            </div>
          </div>

          <form @submit.prevent="submitContact" class="space-y-5">
            <div class="grid grid-cols-1 sm:grid-cols-2 gap-5">
              <div>
                <label
                  for="c-name"
                  class="block text-[10px] font-mono tracking-[0.16em] text-neutral-500 mb-1.5"
                  >Name</label
                >
                <input
                  id="c-name"
                  v-model="form.name"
                  type="text"
                  placeholder="Your name"
                  class="w-full bg-transparent border-0 border-b border-neutral-300 text-neutral-900 text-sm py-2 outline-none focus:border-neutral-900 transition-colors placeholder:text-neutral-400"
                />
              </div>
              <div>
                <label
                  for="c-email"
                  class="block text-[10px] font-mono tracking-[0.16em] text-neutral-500 mb-1.5"
                  >Email</label
                >
                <input
                  id="c-email"
                  v-model="form.email"
                  type="email"
                  placeholder="you@company.com"
                  class="w-full bg-transparent border-0 border-b border-neutral-300 text-neutral-900 text-sm py-2 outline-none focus:border-neutral-900 transition-colors placeholder:text-neutral-400"
                />
              </div>
            </div>
            <div>
              <label
                for="c-subject"
                class="block text-[10px] font-mono tracking-[0.16em] text-neutral-500 mb-1.5"
                >Subject</label
              >
              <input
                id="c-subject"
                v-model="form.subject"
                type="text"
                placeholder="e.g. Booking system for my resort"
                class="w-full bg-transparent border-0 border-b border-neutral-300 text-neutral-900 text-sm py-2 outline-none focus:border-neutral-900 transition-colors placeholder:text-neutral-400"
              />
            </div>
            <div>
              <label
                for="c-message"
                class="block text-[10px] font-mono tracking-[0.16em] text-neutral-500 mb-1.5"
                >Message</label
              >
              <textarea
                id="c-message"
                v-model="form.message"
                rows="3"
                placeholder="What should it do, and when do you need it?"
                class="w-full bg-transparent border-0 border-b border-neutral-300 text-neutral-900 text-sm py-2 outline-none focus:border-neutral-900 transition-colors placeholder:text-neutral-400 resize-none"
              ></textarea>
            </div>
            <button
              type="submit"
              :disabled="submitting"
              class="btn-solid inline-flex items-center gap-2 px-6 py-3 text-xs tracking-[0.14em] font-medium disabled:opacity-50 transition-colors"
            >
              {{ submitting ? "Sending…" : "Request my free prototype" }}
              <Send class="w-3.5 h-3.5" />
            </button>
          </form>
        </div>
      </section>

      <footer
        class="pointer-events-auto border-t border-neutral-300/80 py-8 flex flex-col sm:flex-row items-center justify-between gap-3 text-xs text-neutral-500 font-mono"
      >
        <span>© {{ new Date().getFullYear() }} Reinhard Esteban</span>
        <a href="#contact" class="tracking-widest hover:text-neutral-900"
          >Taking new projects · Reply within 24h</a
        >
      </footer>
    </main>

  </div>
</template>

<style>
.pf-theme-light {
  color-scheme: light;
  --bg: #f4f5f6;
  --chrome: rgba(248, 249, 250, 0.8);
  --accent: #171717;
  --sel-bg: #171717;
  --sel-fg: #ffffff;
  --chip-bg: rgba(255, 255, 255, 0.8);
  --wash: radial-gradient(
    circle at center,
    rgba(255, 255, 255, 0.92) 0%,
    rgba(244, 245, 246, 0.35) 55%,
    rgba(235, 237, 240, 0.7) 100%
  );
  --grid: #d4d4d8;
  --grid-opacity: 0.35;
  --ring-glow: none;
  --panel: rgba(248, 249, 250, 0.86);
  --panel-tex: linear-gradient(transparent, transparent);
  --panel-line: rgba(212, 212, 216, 0.9);
  --panel-line-hover: rgba(161, 161, 170, 0.95);
  --panel-shadow:
    0 1px 2px rgba(0, 0, 0, 0.04), 0 18px 40px -18px rgba(23, 23, 23, 0.12);
  --panel-shadow-hover:
    0 1px 2px rgba(0, 0, 0, 0.05), 0 26px 48px -20px rgba(23, 23, 23, 0.2);
  --bracket: #171717;
  --glare-rgb: 255, 255, 255;
  --btn-bg: #171717;
  --btn-bg-hover: #404040;
  --btn-fg: #ffffff;
  --btn-line: #171717;
  --btn-glow: none;
  --hs-bg: rgba(248, 249, 250, 0.92);
  --hs-line: rgba(212, 212, 216, 0.9);
  --hs-ink: #171717;
  --hs-sub: #737373;
  --hs-halo: rgba(244, 245, 246, 0.9);
  --hs-glow: none;
  --scrim: rgba(23, 23, 23, 0.4);
  --modal-card: #f8f9fa;
  --modal-glow: none;
}

.pf-theme-dark {
  color-scheme: dark;
  --bg: #060b14;
  --chrome: rgba(6, 11, 20, 0.72);
  --accent: #38bdf8;
  --sel-bg: rgba(56, 189, 248, 0.45);
  --sel-fg: #ffffff;
  --chip-bg: rgba(14, 30, 54, 0.7);
  --wash:
    radial-gradient(
      circle at 58% 50%,
      rgba(18, 70, 140, 0.38) 0%,
      rgba(6, 11, 20, 0) 62%
    ),
    radial-gradient(circle at center, #0a1424 0%, #060b14 100%);
  --grid: rgba(56, 189, 248, 0.2);
  --grid-opacity: 0.45;
  --ring-glow:
    0 0 40px -10px rgba(56, 189, 248, 0.45),
    inset 0 0 40px -18px rgba(56, 189, 248, 0.3);
  --panel: rgba(8, 18, 34, 0.62);
  --panel-tex: repeating-linear-gradient(
    to bottom,
    rgba(125, 211, 252, 0.035) 0 1px,
    transparent 1px 3px
  );
  --panel-line: rgba(56, 189, 248, 0.28);
  --panel-line-hover: rgba(125, 211, 252, 0.72);
  --panel-shadow:
    0 0 0 1px rgba(56, 189, 248, 0.05), 0 0 28px -8px rgba(56, 189, 248, 0.3),
    0 18px 40px -18px rgba(0, 0, 0, 0.65);
  --panel-shadow-hover:
    0 0 0 1px rgba(56, 189, 248, 0.12), 0 0 40px -6px rgba(56, 189, 248, 0.5),
    0 24px 48px -20px rgba(0, 0, 0, 0.7);
  --bracket: #7dd3fc;
  --glare-rgb: 125, 211, 252;
  --btn-bg: linear-gradient(
    180deg,
    rgba(56, 189, 248, 0.24),
    rgba(37, 99, 235, 0.3)
  );
  --btn-bg-hover: linear-gradient(
    180deg,
    rgba(56, 189, 248, 0.38),
    rgba(37, 99, 235, 0.46)
  );
  --btn-fg: #e6f6ff;
  --btn-line: rgba(125, 211, 252, 0.55);
  --btn-glow:
    0 0 18px -4px rgba(56, 189, 248, 0.6),
    inset 0 0 12px rgba(56, 189, 248, 0.15);
  --hs-bg: rgba(6, 16, 32, 0.82);
  --hs-line: rgba(56, 189, 248, 0.5);
  --hs-ink: #e6f6ff;
  --hs-sub: #7dd3fc;
  --hs-halo: rgba(6, 11, 20, 0.9);
  --hs-glow: 0 0 16px -2px rgba(56, 189, 248, 0.5);
  --scrim: rgba(2, 6, 14, 0.7);
  --modal-card: rgba(8, 18, 34, 0.94);
  --modal-glow: 0 0 40px -8px rgba(56, 189, 248, 0.4);
  --color-neutral-50: #0a1018;
  --color-neutral-100: #0f1826;
  --color-neutral-200: #1b2a40;
  --color-neutral-300: #26405f;
  --color-neutral-400: #6f8fb5;
  --color-neutral-500: #8aa5c6;
  --color-neutral-600: #a3bad6;
  --color-neutral-700: #c3d3e8;
  --color-neutral-800: #dbe6f5;
  --color-neutral-900: #eaf3ff;
  --color-neutral-950: #f5faff;
}
</style>

<style scoped>
.pf-root,
.floating-panel {
  touch-action: pan-y;
}
.font-display {
  font-family: "Instrument Serif", Georgia, "Times New Roman", serif;
  font-weight: 400;
}
.pf-theme-dark .font-display {
  text-shadow:
    0 0 22px rgba(56, 189, 248, 0.38),
    1px 0 rgba(255, 70, 140, 0.14),
    -1px 0 rgba(56, 200, 255, 0.22);
}
.backdrop-wash {
  background: var(--wash);
}
.backdrop-grid {
  opacity: var(--grid-opacity);
  background-image:
    linear-gradient(to right, var(--grid) 1px, transparent 1px),
    linear-gradient(to bottom, var(--grid) 1px, transparent 1px);
  background-size: 64px 64px;
  -webkit-mask-image: radial-gradient(
    ellipse 55% 55% at 50% 50%,
    #000 40%,
    transparent 100%
  );
  mask-image: radial-gradient(
    ellipse 55% 55% at 50% 50%,
    #000 40%,
    transparent 100%
  );
}
.ring-glow {
  box-shadow: var(--ring-glow);
}
.prog {
  transition: box-shadow 0.4s ease;
}
.pf-theme-dark .prog {
  box-shadow: 0 0 10px rgba(56, 189, 248, 0.85);
}
.btn-solid {
  background: var(--btn-bg);
  color: var(--btn-fg);
  border: 1px solid var(--btn-line);
  box-shadow: var(--btn-glow);
}
.btn-solid:hover:not(:disabled) {
  background: var(--btn-bg-hover);
}
.modal-scrim {
  background: var(--scrim);
}
.modal-card {
  background: var(--modal-card);
  box-shadow: var(--modal-glow);
}

.floating-panel {
  --delay: calc(var(--i, 0) * 110ms);
  background-color: var(--panel);
  background-image:
    radial-gradient(
      380px circle at var(--mx, 50%) var(--my, 0%),
      rgba(var(--glare-rgb), var(--glare, 0)),
      transparent 60%
    ),
    linear-gradient(var(--bracket), var(--bracket)),
    linear-gradient(var(--bracket), var(--bracket)),
    linear-gradient(var(--bracket), var(--bracket)),
    linear-gradient(var(--bracket), var(--bracket)), var(--panel-tex);
  background-repeat: no-repeat;
  background-size:
    100% 100%,
    10px 1px,
    1px 10px,
    10px 1px,
    1px 10px,
    100% 100%;
  background-position:
    0 0,
    0 0,
    0 0,
    100% 100%,
    100% 100%,
    0 0;
  backdrop-filter: blur(12px);
  -webkit-backdrop-filter: blur(12px);
  border: 1px solid var(--panel-line);
  box-shadow: var(--panel-shadow);
  translate: calc(var(--ox, 0) * var(--depth, 1) * -16px)
    calc(
      var(--oy, 0) * var(--depth, 1) * -10px + var(--sv, 0) * var(--depth, 1) *
        14px
    );
  transform: perspective(1100px) rotateX(var(--ry, 0deg))
    rotateY(var(--rx, 0deg)) translateZ(var(--tz, 0px));
  transform-style: preserve-3d;
  transition:
    transform 0.22s cubic-bezier(0.22, 1, 0.36, 1),
    box-shadow 0.3s ease,
    border-color 0.3s ease,
    background-color 0.5s ease,
    opacity 0.8s cubic-bezier(0.16, 1, 0.3, 1) var(--delay),
    scale 0.8s cubic-bezier(0.16, 1, 0.3, 1) var(--delay),
    filter 0.8s cubic-bezier(0.16, 1, 0.3, 1) var(--delay);
  will-change: transform, translate;
}
.floating-panel:hover {
  border-color: var(--panel-line-hover);
  box-shadow: var(--panel-shadow-hover);
}
.reveal {
  opacity: 0;
  scale: 0.965;
  filter: blur(8px);
}
.reveal.revealed {
  opacity: 1;
  scale: 1;
  filter: none;
}

@media (max-width: 1023px) {
  .floating-panel {
    backdrop-filter: none;
    -webkit-backdrop-filter: none;
    will-change: auto;
  }
}
.fade-enter-active,
.fade-leave-active {
  transition: opacity 0.4s ease;
}
.fade-enter-from,
.fade-leave-to {
  opacity: 0;
}
.modal-enter-active,
.modal-leave-active {
  transition:
    opacity 0.25s ease,
    transform 0.25s ease;
}
.modal-enter-from,
.modal-leave-to {
  opacity: 0;
  transform: scale(0.98);
}
model-viewer::part(default-progress-bar) {
  display: none;
}

/* Hero headline: words rise in one by one, then the marker sweeps across
   the accent phrase. */
.hl-word {
  display: inline-block;
  animation: word-rise 0.75s cubic-bezier(0.16, 1, 0.3, 1) both;
  animation-delay: calc(var(--w, 0) * 55ms + 250ms);
}
@keyframes word-rise {
  from {
    opacity: 0;
    transform: translateY(0.45em);
    filter: blur(6px);
  }
  to {
    opacity: 1;
    transform: none;
    filter: none;
  }
}
.hl-accent {
  --hl: rgba(250, 204, 21, 0.55);
  background-image: linear-gradient(var(--hl), var(--hl));
  background-repeat: no-repeat;
  background-position: 0 88%;
  background-size: 100% 0.32em;
}
.pf-theme-dark .hl-accent {
  --hl: rgba(56, 189, 248, 0.38);
}
.hl-word.hl-accent {
  animation:
    word-rise 0.75s cubic-bezier(0.16, 1, 0.3, 1) both,
    marker-sweep 0.7s cubic-bezier(0.65, 0, 0.35, 1) both;
  animation-delay:
    calc(var(--w, 0) * 55ms + 250ms),
    calc(var(--w, 0) * 55ms + 900ms);
}
@keyframes marker-sweep {
  from {
    background-size: 0% 0.32em;
  }
  to {
    background-size: 100% 0.32em;
  }
}

/* Primary call to action: a soft ring that keeps drawing the eye. */
.cta-pulse {
  position: relative;
}
.cta-pulse::after {
  content: "";
  position: absolute;
  inset: -1px;
  border: 1px solid var(--btn-bg);
  pointer-events: none;
  animation: cta-ring 2.6s ease-out infinite;
}
@keyframes cta-ring {
  0% {
    opacity: 0.7;
    transform: scale(1);
  }
  70%,
  100% {
    opacity: 0;
    transform: scale(1.12, 1.6);
  }
}

.offer-badge {
  color: var(--accent);
  border: 1px solid var(--accent);
}

@media (prefers-reduced-motion: reduce) {
  .hl-word,
  .hl-word.hl-accent {
    animation: none;
  }
  .cta-pulse::after {
    display: none;
  }
  .floating-panel {
    translate: none;
    transition: none;
  }
  .reveal {
    opacity: 1;
    scale: 1;
    filter: none;
  }
}
</style>
