/* UI: nav state, text effects, copy email, prototype form, service worker. */
(() => {
  const root = document.documentElement;
  root.classList.replace("no-js", "js");

  const $ = (s, c = document) => c.querySelector(s);
  const $$ = (s, c = document) => [...c.querySelectorAll(s)];

  /* ---------- Nav: solid once scrolled, hides on the way down, marks the current section ---------- */
  const nav = $("#nav");
  const navLinks = $$(".nav-links a");
  const sections = navLinks.map((a) => $(a.getAttribute("href")));
  let lastY = scrollY;
  let ticking = false;

  // scroll only reads scrollY (no layout reads); the current section comes from an observer
  function onScroll() {
    const y = scrollY;
    const vh = innerHeight;

    nav.classList.toggle("scrolled", y > 40);
    if (y > vh * 0.6 && y > lastY + 4) nav.classList.add("hidden");
    else if (y < lastY - 4 || y < vh * 0.6) nav.classList.remove("hidden");
    lastY = y;
    ticking = false;
  }

  // a section is "current" once its top passes the middle of the viewport
  const passed = new Set();
  const markActive = () => {
    let active = -1;
    sections.forEach((s, i) => { if (passed.has(s)) active = i; });
    navLinks.forEach((a, i) => {
      a.classList.toggle("active", i === active);
      if (i === active) a.setAttribute("aria-current", "true");
      else a.removeAttribute("aria-current");
    });
  };
  if ("IntersectionObserver" in window) {
    const io = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        // the band is the top half of the viewport; above it counts as passed too
        if (e.isIntersecting || e.boundingClientRect.top < 0) passed.add(e.target);
        else passed.delete(e.target);
      });
      markActive();
    }, { rootMargin: "0px 0px -50% 0px" });
    sections.forEach((s) => s && io.observe(s));
  }
  addEventListener("scroll", () => {
    if (!ticking) {
      ticking = true;
      requestAnimationFrame(onScroll);
    }
  }, { passive: true });
  addEventListener("resize", onScroll);
  onScroll();

  // keyboard users never lose the nav
  nav.addEventListener("focusin", () => nav.classList.remove("hidden"));

  /* ---------- Small details ---------- */
  const year = $("#year");
  if (year) year.textContent = new Date().getFullYear();

  const toast = $("#toast");
  let toastTimer;
  const showToast = (msg) => {
    toast.textContent = msg;
    toast.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toast.classList.remove("show"), 2200);
  };

  const copyBtn = $("#copyEmail");
  if (copyBtn) {
    copyBtn.addEventListener("click", async () => {
      const email = copyBtn.dataset.email;
      try {
        await navigator.clipboard.writeText(email);
        showToast("Email copied");
      } catch {
        showToast(email);
      }
    });
  }

  /* ---------- Text effects ---------- */
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const boot = window.__boot;
  const afterBoot = (fn) => {
    if (!boot || boot.revealed) fn();
    else document.addEventListener("boot:revealed", fn, { once: true });
  };

  // Split [data-split] text into words ("words") or letters ("chars") so they can rise in one by one.
  // Child elements such as <em> are kept and split inside. Screen readers get the plain text.
  const splitEl = (el) => {
    const mode = el.dataset.split;
    let i = 0;
    const label = el.textContent.replace(/\s+/g, " ").trim();
    const walk = (node, into) => {
      node.childNodes.forEach((child) => {
        if (child.nodeType === 3) {
          child.textContent.split(/(\s+)/).forEach((part) => {
            if (!part) return;
            if (/^\s+$/.test(part)) return into.appendChild(document.createTextNode(" "));
            if (mode === "chars") {
              [...part].forEach((ch) => {
                const c = document.createElement("span");
                c.className = "c";
                c.style.setProperty("--i", i++);
                c.textContent = ch;
                into.appendChild(c);
              });
            } else {
              const w = document.createElement("span");
              w.className = "w";
              const wi = document.createElement("span");
              wi.className = "wi";
              wi.style.setProperty("--i", i++);
              wi.textContent = part;
              w.appendChild(wi);
              into.appendChild(w);
            }
          });
        } else if (child.nodeType === 1) {
          const copy = child.cloneNode(false);
          walk(child, copy);
          into.appendChild(copy);
        }
      });
    };
    const visual = document.createElement("span");
    visual.setAttribute("aria-hidden", "true");
    walk(el, visual);
    const sr = document.createElement("span");
    sr.className = "visually-hidden";
    sr.textContent = label;
    el.replaceChildren(sr, visual);
  };
  $$("[data-split]").forEach(splitEl);

  // statements whose words light up as you scroll past them
  $$("[data-light]").forEach((el) => {
    const words = el.textContent.trim().split(/\s+/);
    el.replaceChildren(...words.flatMap((w, i) => {
      const s = document.createElement("span");
      s.className = "lw";
      s.textContent = w;
      return i ? [document.createTextNode(" "), s] : [s];
    }));
  });
  const lightEls = $$("[data-light]").map((el) => ({ el, words: $$(".lw", el) }));
  let lightTick = false;
  const updateLight = () => {
    lightTick = false;
    const vh = innerHeight;
    lightEls.forEach(({ el, words }) => {
      const r = el.getBoundingClientRect();
      const p = Math.min(1, Math.max(0, (vh * 0.85 - r.top) / (r.height + vh * 0.35)));
      const n = Math.round(p * words.length);
      words.forEach((w, i) => w.classList.toggle("lit", i < n));
    });
  };
  if (lightEls.length && !reduce) {
    addEventListener("scroll", () => { if (!lightTick) { lightTick = true; requestAnimationFrame(updateLight); } }, { passive: true });
    updateLight();
  } else lightEls.forEach(({ words }) => words.forEach((w) => w.classList.add("lit")));

  // scramble: characters cycle through glyphs before settling on the target text
  const GLYPHS = "!<>-_\\/[]{}=+*^?#01ABCDEF";
  const scramble = (el, to) => new Promise((done) => {
    const from = el.textContent;
    const len = Math.max(from.length, to.length);
    const q = Array.from({ length: len }, (_, i) => ({
      from: from[i] || "", to: to[i] || "",
      start: Math.floor(Math.random() * 10), end: 10 + Math.floor(Math.random() * 18),
    }));
    let f = 0;
    const tick = () => {
      let out = "", settled = 0;
      for (const c of q) {
        if (f >= c.end) { out += c.to; settled++; }
        else if (f >= c.start) out += c.to === " " ? " " : GLYPHS[(Math.random() * GLYPHS.length) | 0];
        else out += c.from;
      }
      el.textContent = out;
      if (settled === q.length) return done();
      f++;
      requestAnimationFrame(tick);
    };
    tick();
  });

  // the hero's cycling word
  $$("[data-scramble]").forEach((el) => {
    if (reduce) return;
    const words = el.dataset.words.split("|");
    let idx = 0;
    const next = async () => {
      if (!document.hidden) {
        idx = (idx + 1) % words.length;
        await scramble(el, words[idx]);
      }
      setTimeout(next, 2400);
    };
    afterBoot(() => setTimeout(next, 2600));
  });

  // count numbers up from data-from (default 0)
  const countUp = (el) => {
    const to = +el.dataset.count, from = +(el.dataset.from || 0), t0 = performance.now(), dur = 1400;
    const step = (now) => {
      const p = Math.min(1, (now - t0) / dur);
      el.textContent = Math.round(from + (to - from) * (1 - Math.pow(1 - p, 4)));
      if (p < 1) requestAnimationFrame(step);
    };
    requestAnimationFrame(step);
  };

  // one observer starts every effect once its element scrolls into view
  const start = (el) => {
    el.classList.add("in");
    if (reduce) return;
    $$("[data-count]", el).forEach(countUp);
  };
  const fxEls = $$("[data-split], [data-reveal]");
  const inHero = (el) => !!el.closest(".hero");
  if ("IntersectionObserver" in window) {
    const fx = new IntersectionObserver((entries) => {
      entries.forEach((e) => {
        if (!e.isIntersecting) return;
        fx.unobserve(e.target);
        start(e.target);
      });
    }, { rootMargin: "0px 0px -12% 0px", threshold: 0.12 });
    fxEls.forEach((el) => (inHero(el) ? afterBoot(() => setTimeout(() => start(el), 120)) : fx.observe(el)));
  } else fxEls.forEach(start);

  // seamless ticker: the track holds two copies and slides by half its width
  $$(".ticker-track").forEach((t) => t.append(...[...t.children].map((c) => c.cloneNode(true))));

  // spotlight follows the pointer on devices with a mouse
  const spot = $("#spotlight");
  if (spot && matchMedia("(pointer: fine)").matches && !reduce) {
    let sx = innerWidth * 0.7, sy = innerHeight * 0.3, tx = sx, ty = sy, raf = 0;
    const move = () => {
      sx += (tx - sx) * 0.12;
      sy += (ty - sy) * 0.12;
      spot.style.setProperty("--mx", sx + "px");
      spot.style.setProperty("--my", sy + "px");
      raf = Math.abs(tx - sx) + Math.abs(ty - sy) > 0.5 ? requestAnimationFrame(move) : 0;
    };
    addEventListener("pointermove", (e) => {
      tx = e.clientX;
      ty = e.clientY;
      if (!raf) raf = requestAnimationFrame(move);
    }, { passive: true });
  }

  /* ---------- Free prototype form: opens the visitor's email app with the brief filled in ---------- */
  const brief = $("#brief");
  if (brief) {
    brief.addEventListener("submit", (e) => {
      e.preventDefault();
      const f = new FormData(brief);
      const name = (f.get("name") || "").toString().trim();
      const subject = encodeURIComponent(`Free prototype request from ${name}`);
      const body = encodeURIComponent(`${f.get("message")}\n\nFrom: ${name}\nEmail: ${f.get("email")}`);
      location.href = `mailto:${brief.dataset.email}?subject=${subject}&body=${body}`;
      showToast("Your email app should open with the brief ready to send");
    });
  }

  /* ---------- Service worker: repeat visits load the heavy assets from disk, and work offline ---------- */
  const secure = location.protocol === "https:" || location.hostname === "localhost" || location.hostname === "127.0.0.1";
  if ("serviceWorker" in navigator && secure) {
    // register after load so it never competes with first-visit downloads
    addEventListener("load", () => {
      navigator.serviceWorker.register("sw.js").catch((err) => console.warn("Service worker not registered.", err));
    });
  }
})();
