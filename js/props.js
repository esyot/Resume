/* Floating developer props built from primitives (no extra downloads):
   laptop with a code editor, database stack, </> brackets, gear, headphones,
   phone with an app screen and a drifting ribbon of code.
   Units are "model space": the character is 1 unit tall, centered at 0. */
import * as THREE from "three";
import { RoundedBoxGeometry } from "three/addons/geometries/RoundedBoxGeometry.js";
import { SVGLoader } from "three/addons/loaders/SVGLoader.js";

const ACCENT = 0x38bdf8;

function canvasTex(w, h, draw) {
  const c = document.createElement("canvas");
  c.width = w;
  c.height = h;
  draw(c.getContext("2d"), w, h);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  return t;
}

function rrect(g, x, y, w, h, r) {
  g.beginPath();
  g.roundRect(x, y, w, h, r);
  g.fill();
}

export function createProps() {
  const mat = {
    graphite: new THREE.MeshStandardMaterial({ color: 0x232329, roughness: 0.42, metalness: 0.55 }),
    alu: new THREE.MeshStandardMaterial({ color: 0xc4c5cc, roughness: 0.28, metalness: 0.92 }),
    black: new THREE.MeshStandardMaterial({ color: 0x0d0d10, roughness: 0.38, metalness: 0.25 }),
    accent: new THREE.MeshStandardMaterial({ color: ACCENT, roughness: 0.32, metalness: 0.15, emissive: 0x0284c7, emissiveIntensity: 0.25 }),
    white: new THREE.MeshStandardMaterial({ color: 0xf4f1ec, roughness: 0.4, metalness: 0 }),
    glass: new THREE.MeshStandardMaterial({ color: 0x1b2140, roughness: 0.04, metalness: 0.95 }),
    led: new THREE.MeshBasicMaterial({ color: 0x4ade80 }),
  };

  const root = new THREE.Group(); // spread / orbit is applied here
  const items = [];

  /* ---------------- Laptop: a 14-inch pro notebook in space black ---------------- */
  function laptop() {
    const g = new THREE.Group();
    const W = 0.17, D = 0.12; // 312.6 x 221.2 mm footprint, scaled

    // space black: dark anodised aluminium, satin, a touch warm
    const shell = new THREE.MeshStandardMaterial({ color: 0x1e1d20, roughness: 0.58, metalness: 0.62 });
    const shellEdge = new THREE.MeshStandardMaterial({ color: 0x161518, roughness: 0.45, metalness: 0.7 });

    // flat slab base with softly rounded edges
    const base = new THREE.Mesh(new RoundedBoxGeometry(W, 0.0085, D, 3, 0.0035), shell);
    g.add(base);

    // keyboard deck: black keys in a recessed well, speaker grilles on both sides
    const deckW = 0.16, deckD = 0.054;
    const deckTex = canvasTex(1024, 346, (c, w, h) => {
      c.fillStyle = "#1e1d20";
      c.fillRect(0, 0, w, h);
      // speaker grilles: fine perforation columns
      const grille = (x0) => {
        c.fillStyle = "#0a0a0b";
        for (let y = 10; y < h - 10; y += 7)
          for (let x = x0; x < x0 + 92; x += 7) { c.beginPath(); c.arc(x, y, 1.6, 0, Math.PI * 2); c.fill(); }
      };
      grille(14);
      grille(w - 106);
      // keyboard well
      const kx = 126, kw = w - 252;
      c.fillStyle = "#0c0c0e";
      rrect(c, kx, 0, kw, h, 10);
      // keys: a half-height function row, then five full rows
      const gap = 6, cols = 14;
      const keyW = (kw - gap * (cols + 1)) / cols;
      const fnH = 26, rowH = (h - fnH - gap * 7) / 5;
      c.fillStyle = "#1b1b1e";
      for (let k = 0; k < cols; k++) {
        if (k === cols - 1) c.fillStyle = "#232326"; // Touch ID key
        rrect(c, kx + gap + k * (keyW + gap), gap, keyW, fnH, 4);
      }
      c.fillStyle = "#1b1b1e";
      for (let r = 0; r < 5; r++) {
        const y = gap * 2 + fnH + r * (rowH + gap);
        if (r === 4) {
          // bottom row: modifiers, a wide space bar, arrow cluster
          const spaceStart = kx + gap + 3 * (keyW + gap), spaceW = keyW * 6 + gap * 5;
          for (let k = 0; k < 3; k++) rrect(c, kx + gap + k * (keyW + gap), y, keyW, rowH, 5);
          rrect(c, spaceStart, y, spaceW, rowH, 5);
          for (let k = 9; k < cols; k++) rrect(c, kx + gap + k * (keyW + gap), y, keyW, k >= 11 ? rowH / 2 - 2 : rowH, 5);
          rrect(c, kx + gap + 12 * (keyW + gap), y + rowH / 2 + 2, keyW, rowH / 2 - 2, 4);
        } else {
          for (let k = 0; k < cols; k++) rrect(c, kx + gap + k * (keyW + gap), y, keyW, rowH, 5);
        }
      }
    });
    const deck = new THREE.Mesh(new THREE.PlaneGeometry(deckW, deckD), new THREE.MeshStandardMaterial({ map: deckTex, roughness: 0.66, metalness: 0.3 }));
    deck.rotation.x = -Math.PI / 2;
    deck.position.set(0, 0.00428, -0.027);
    g.add(deck);

    // large glass trackpad, a shade lighter than the deck
    const pad = new THREE.Mesh(new RoundedBoxGeometry(0.08, 0.0004, 0.046, 2, 0.0002), new THREE.MeshStandardMaterial({ color: 0x1a191c, roughness: 0.55, metalness: 0.2 }));
    pad.position.set(0, 0.0043, 0.03);
    g.add(pad);

    // hinge barrel along the back edge
    const hinge = new THREE.Mesh(new THREE.CylinderGeometry(0.0028, 0.0028, W * 0.82, 20), shellEdge);
    hinge.rotation.z = Math.PI / 2;
    hinge.position.set(0, 0.004, -D / 2 + 0.0012);
    g.add(hinge);

    // lid hinged at the back edge
    const lid = new THREE.Group();
    lid.position.set(0, 0.0045, -D / 2);
    g.add(lid);
    const lidMesh = new THREE.Mesh(new RoundedBoxGeometry(W, 0.005, D, 3, 0.0024), shell);
    lidMesh.position.set(0, 0.0025, D / 2);
    lid.add(lidMesh);

    // polished logo inlaid at the centre of the lid's back, upright when the lid is open
    const LOGO = 0.019;
    const logoPath = new SVGLoader().parse('<svg xmlns="http://www.w3.org/2000/svg"><path d="M12.152 6.896c-.948 0-2.415-1.078-3.96-1.04-2.04.027-3.91 1.183-4.961 3.014-2.117 3.675-.546 9.103 1.519 12.09 1.013 1.454 2.208 3.09 3.792 3.039 1.52-.065 2.09-.987 3.935-.987 1.831 0 2.35.987 3.96.948 1.637-.026 2.676-1.48 3.676-2.948 1.156-1.688 1.636-3.325 1.662-3.415-.039-.013-3.182-1.221-3.22-4.857-.026-3.04 2.48-4.494 2.597-4.559-1.429-2.09-3.623-2.324-4.39-2.376-2-.156-3.675 1.09-4.61 1.09zM15.53 3.83c.843-1.012 1.4-2.427 1.245-3.83-1.207.052-2.662.805-3.532 1.818-.78.896-1.454 2.338-1.273 3.714 1.338.104 2.715-.688 3.559-1.701"/></svg>').paths[0];
    const logoGeo = new THREE.ShapeGeometry(SVGLoader.createShapes(logoPath), 12);
    logoGeo.translate(-12, -12, 0);
    logoGeo.scale(-LOGO / 24, -LOGO / 24, 1); // SVG is y-down; x flips too so it reads correctly from behind
    const logo = new THREE.Mesh(logoGeo, new THREE.MeshStandardMaterial({ color: 0x4a494e, roughness: 0.12, metalness: 1, side: THREE.DoubleSide }));
    logo.rotation.x = Math.PI / 2;
    logo.position.set(0, 0.0051, D / 2);
    lid.add(logo);

    // display: thin black bezel, camera notch, menu bar, then the code editor
    const TW = 800, TH = 560;
    const BZ = 14, BZB = 20, MENU = 18, EDS = (TW - BZ * 2) / 640; // editor drawn at 640 wide, scaled to fit
    const screenTex = canvasTex(TW, TH, (c, w, h) => {
      c.fillStyle = "#050506";
      c.fillRect(0, 0, w, h);
      const dx = BZ, dy = BZ, dw = w - BZ * 2, dh = h - BZ - BZB;
      c.save();
      c.beginPath();
      c.roundRect(dx, dy, dw, dh, [14, 14, 4, 4]);
      c.clip();
      c.fillStyle = "#0b1220";
      c.fillRect(dx, dy, dw, dh);

      // the editor, as before, below the menu bar
      c.save();
      c.translate(dx, dy + MENU);
      c.scale(EDS, (dh - MENU) / 420);
      c.fillStyle = "#0b1220";
      c.fillRect(0, 0, 640, 420);
      c.fillStyle = "#111a2c";
      c.fillRect(0, 0, 640, 22);
      ["#ff5f57", "#febc2e", "#28c840"].forEach((col, i) => {
        c.fillStyle = col;
        c.beginPath();
        c.arc(16 + i * 16, 11, 4.5, 0, Math.PI * 2);
        c.fill();
      });
      c.fillStyle = "#0e1728";
      c.fillRect(0, 22, 128, 380);
      c.font = "500 11px monospace";
      ["app", "  Http", "  Models", "  Sync", "resources", "  js", "routes", "  web.php", "database", "tests"].forEach((f, i) => {
        c.fillStyle = i === 3 ? "#38bdf8" : "#5d6b85";
        c.fillText(f, 12, 46 + i * 20);
      });
      c.fillStyle = "#0b1220";
      c.fillRect(128, 22, 170, 24);
      c.fillStyle = "#e2e8f0";
      c.fillText("SyncController.php", 140, 38);
      const K = "#c084fc", F = "#38bdf8", S = "#86efac", V = "#e2e8f0", C = "#475569", N = "#fbbf24";
      const lines = [
        [["public function", K], [" push", F], ["(Request $request)", V]],
        [["{", V]],
        [["    $rows", V], [" = ", K], ["$request", V], ["->", K], ["validate", F], ["([", V]],
        [["        'branch'", S], [" => ", K], ["'required'", S], [",", V]],
        [["        'changes'", S], [" => ", K], ["'array'", S], [",", V]],
        [["    ]);", V]],
        [["", V]],
        [["    // apply only the rows that changed", C]],
        [["    DB", N], ["::", K], ["transaction", F], ["(", V], ["fn", K], ["() => ", V]],
        [["        ChangeLog", N], ["::", K], ["apply", F], ["($rows));", V]],
        [["", V]],
        [["    return", K], [" response", F], ["()->", V], ["json", F], ["([", V], ["'ok'", S], ["]);", V]],
        [["}", V]],
      ];
      c.font = "500 12px monospace";
      lines.forEach((ln, i) => {
        const y = 68 + i * 24;
        c.fillStyle = "#334155";
        c.fillText(String(i + 1).padStart(2, " "), 140, y);
        let x = 170;
        ln.forEach(([t, col]) => {
          c.fillStyle = col;
          c.fillText(t, x, y);
          x += c.measureText(t).width;
        });
      });
      c.fillStyle = "#0ea5e9";
      c.fillRect(0, 402, 640, 18);
      c.fillStyle = "#06121f";
      c.font = "600 11px monospace";
      c.fillText("main   tests passing   UTF-8   PHP", 10, 415);
      c.restore();

      // menu bar across the top, split by the notch
      c.fillStyle = "#1a1a1d";
      c.fillRect(dx, dy, dw, MENU);
      c.fillStyle = "#d4d4d8";
      c.font = "600 10px sans-serif";
      c.fillText("Code", dx + 16, dy + 13);
      c.font = "400 10px sans-serif";
      ["File", "Edit", "View", "Go", "Run"].forEach((m, i) => c.fillText(m, dx + 52 + i * 34, dy + 13));
      c.textAlign = "right";
      c.fillText("Wed 9:41", dx + dw - 14, dy + 13);
      c.textAlign = "left";
      c.restore();

      // camera notch, flush with the top bezel
      const nw = 96, nh = MENU + 2;
      c.fillStyle = "#050506";
      c.beginPath();
      c.roundRect(w / 2 - nw / 2, BZ - 1, nw, nh, [0, 0, 7, 7]);
      c.fill();
      c.fillStyle = "#16181f";
      c.beginPath();
      c.arc(w / 2, BZ + nh / 2 - 1, 3, 0, Math.PI * 2);
      c.fill();
    });
    screenTex.anisotropy = 8;
    const SW = W - 0.003, SH = D - 0.003;
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(SW, SH), new THREE.MeshBasicMaterial({ map: screenTex, toneMapped: false }));
    screen.rotation.x = Math.PI / 2;
    screen.position.set(0, -0.0003, D / 2);
    lid.add(screen);

    // blinking text cursor on the empty line 11 of the editor (editor px mapped to the texture)
    const edY = (TH - BZ - BZB - MENU) / 420;
    const cx = BZ + 202 * EDS, cy = BZ + MENU + (68 + 10 * 24 - 4) * edY;
    const cursor = new THREE.Mesh(new THREE.PlaneGeometry(SW * (8 * EDS) / TW, SH * (19 * edY) / TH), new THREE.MeshBasicMaterial({ color: ACCENT, toneMapped: false }));
    cursor.rotation.x = Math.PI / 2;
    cursor.position.set((cx / TW - 0.5) * SW, -0.0006, D / 2 + (cy / TH - 0.5) * SH);
    lid.add(cursor);

    lid.rotation.x = -1.92;
    g.userData.tick = (t) => {
      cursor.visible = t % 1.1 < 0.6;
    };
    return g;
  }

  /* ---------------- Database stack ---------------- */
  function database() {
    const g = new THREE.Group();
    const R = 0.04, H = 0.024, GAP = 0.006;
    for (let i = 0; i < 3; i++) {
      const y = (i - 1) * (H + GAP);
      const disk = new THREE.Mesh(new THREE.CylinderGeometry(R, R, H, 48), mat.graphite);
      disk.position.y = y;
      g.add(disk);
      const band = new THREE.Mesh(new THREE.TorusGeometry(R, 0.0016, 8, 48), mat.accent);
      band.rotation.x = Math.PI / 2;
      band.position.y = y + H / 2;
      g.add(band);
      const led = new THREE.Mesh(new THREE.SphereGeometry(0.0028, 12, 12), mat.led);
      led.position.set(R * 0.6, y, R * 0.8);
      g.add(led);
    }
    return g;
  }

  /* ---------------- </> brackets ---------------- */
  function brackets() {
    const g = new THREE.Group();
    const L = 0.05, T = 0.009, Dp = 0.012, A = 0.62;
    // "<": two arms meeting at a tip on the left; ">" is the same shape turned half a circle
    const chevron = () => {
      const c = new THREE.Group();
      [1, -1].forEach((s) => {
        const arm = new THREE.Mesh(new RoundedBoxGeometry(L, T, Dp, 2, 0.003), mat.white);
        arm.position.set(Math.cos(A) * L * 0.5 - T * 0.3, s * Math.sin(A) * L * 0.5, 0);
        arm.rotation.z = s * A;
        c.add(arm);
      });
      return c;
    };
    const left = chevron();
    left.position.x = -0.058;
    g.add(left);
    const right = chevron();
    right.rotation.z = Math.PI;
    right.position.x = 0.058;
    g.add(right);
    const slash = new THREE.Mesh(new RoundedBoxGeometry(0.085, T, Dp, 2, 0.003), mat.accent);
    slash.rotation.z = 1.2;
    g.add(slash);
    return g;
  }

  /* ---------------- Gear ---------------- */
  function gear() {
    const g = new THREE.Group();
    const shape = new THREE.Shape();
    const teeth = 10, inner = 0.036, outer = 0.046, steps = teeth * 4;
    for (let i = 0; i < steps; i++) {
      const a = (i / steps) * Math.PI * 2;
      const r = i % 4 < 2 ? outer : inner;
      if (i === 0) shape.moveTo(Math.cos(a) * r, Math.sin(a) * r);
      else shape.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    shape.closePath();
    const hole = new THREE.Path();
    hole.absarc(0, 0, 0.014, 0, Math.PI * 2, true);
    shape.holes.push(hole);
    const geo = new THREE.ExtrudeGeometry(shape, { depth: 0.012, bevelEnabled: true, bevelSize: 0.0012, bevelThickness: 0.0012, bevelSegments: 2, curveSegments: 24 });
    geo.center();
    const spin = new THREE.Group();
    g.add(spin);
    spin.add(new THREE.Mesh(geo, mat.alu));
    const hub = new THREE.Mesh(new THREE.TorusGeometry(0.0145, 0.0028, 12, 36), mat.accent);
    hub.position.z = 0.0075;
    spin.add(hub);
    g.userData.tick = (t) => {
      spin.rotation.z = t * 0.6;
    };
    return g;
  }

  /* ---------------- Headphones ---------------- */
  function headphones() {
    const g = new THREE.Group();
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0055, 16, 48, Math.PI), mat.graphite);
    g.add(band);
    const pad = new THREE.Mesh(new THREE.TorusGeometry(0.046, 0.0065, 12, 32, Math.PI * 0.5), mat.black);
    pad.rotation.z = Math.PI * 0.25;
    g.add(pad);
    [-1, 1].forEach((s) => {
      const arm = new THREE.Mesh(new THREE.BoxGeometry(0.006, 0.022, 0.008), mat.alu);
      arm.position.set(s * 0.046, -0.008, 0);
      g.add(arm);
      const cup = new THREE.Mesh(new THREE.CylinderGeometry(0.021, 0.021, 0.016, 36), mat.graphite);
      cup.rotation.z = Math.PI / 2;
      cup.position.set(s * 0.05, -0.028, 0);
      g.add(cup);
      const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.003, 36), mat.accent);
      cap.rotation.z = Math.PI / 2;
      cap.position.set(s * 0.0595, -0.028, 0);
      g.add(cap);
      const cushion = new THREE.Mesh(new THREE.TorusGeometry(0.017, 0.0055, 12, 32), mat.black);
      cushion.rotation.y = Math.PI / 2;
      cushion.position.set(s * 0.041, -0.028, 0);
      g.add(cushion);
    });
    return g;
  }

  /* ---------------- Phone with an app screen ---------------- */
  function phone() {
    const g = new THREE.Group();
    const W = 0.05, H = 0.1, Dp = 0.007;
    g.add(new THREE.Mesh(new RoundedBoxGeometry(W, H, Dp, 3, 0.006), mat.graphite));
    const tex = canvasTex(200, 400, (c, w, h) => {
      c.fillStyle = "#0b1220";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#38bdf8";
      rrect(c, 16, 40, w - 32, 90, 14);
      c.fillStyle = "rgba(6,18,31,.9)";
      c.font = "700 20px sans-serif";
      c.fillText("Bookings", 30, 78);
      c.font = "500 13px sans-serif";
      c.fillText("12 today", 30, 104);
      const dots = ["#86efac", "#fbbf24", "#c084fc", "#38bdf8"];
      for (let i = 0; i < 4; i++) {
        const y = 150 + i * 56;
        c.fillStyle = "#16213a";
        rrect(c, 16, y, w - 32, 44, 10);
        c.fillStyle = dots[i];
        c.beginPath();
        c.arc(38, y + 22, 8, 0, Math.PI * 2);
        c.fill();
        c.fillStyle = "#334155";
        rrect(c, 56, y + 14, 90 - i * 12, 6, 3);
        rrect(c, 56, y + 26, 60, 5, 2.5);
      }
      c.fillStyle = "#111a2c";
      c.fillRect(0, h - 46, w, 46);
      [0.2, 0.4, 0.6, 0.8].forEach((f, i) => {
        c.fillStyle = i === 0 ? "#38bdf8" : "#475569";
        c.beginPath();
        c.arc(w * f, h - 23, 5, 0, Math.PI * 2);
        c.fill();
      });
    });
    const screen = new THREE.Mesh(new THREE.PlaneGeometry(W * 0.88, H * 0.9), new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    screen.position.z = Dp / 2 + 0.0003;
    g.add(screen);
    return g;
  }

  /* ---------------- Code ribbon ---------------- */
  function codeRibbon() {
    const tex = canvasTex(1024, 128, (c, w, h) => {
      c.fillStyle = "#0b1220";
      c.fillRect(0, 0, w, h);
      c.fillStyle = "#38bdf8";
      c.fillRect(0, 12, w, 2);
      c.fillRect(0, h - 14, w, 2);
      c.font = "600 30px monospace";
      const toks = [
        ["const", "#c084fc"], [" app", "#e2e8f0"], [" = ", "#c084fc"], ["createApp", "#38bdf8"], ["();", "#e2e8f0"],
        ["   Route", "#fbbf24"], ["::", "#c084fc"], ["post", "#38bdf8"], ["('/sync')", "#86efac"], [";", "#e2e8f0"], ["   </>", "#475569"],
      ];
      let x = 16;
      toks.forEach(([t, col]) => {
        c.fillStyle = col;
        c.fillText(t, x, 76);
        x += c.measureText(t).width;
      });
    });
    tex.wrapS = THREE.RepeatWrapping;
    tex.repeat.set(2.2, 1);
    const L = 1.75, H = 0.1;
    const geo = new THREE.PlaneGeometry(L, H, 160, 1);
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i++) {
      const x = p.getX(i);
      p.setZ(i, Math.sin(x * 3.2) * 0.12 - Math.cos(x * 1.6) * 0.06);
      p.setY(i, p.getY(i) + Math.sin(x * 2.4 + 0.5) * 0.05);
    }
    geo.computeVertexNormals();
    const m = new THREE.Mesh(
      geo,
      new THREE.MeshStandardMaterial({ map: tex, transparent: true, depthWrite: true, side: THREE.DoubleSide, roughness: 0.35, metalness: 0.3 })
    );
    m.userData.tick = (t) => {
      tex.offset.x = -t * 0.025;
    };
    return m;
  }

  /* ---------------- Layout ----------------
     base: position around the character (x right, y up, z toward camera)
     rot: resting rotation; spin: slow self-rotation axis speeds; s: scale */
  const defs = [
    { make: laptop, base: [-0.44, 0.06, 0.16], rot: [0.32, 0.55, 0.05], spin: [0, 0.12, 0], s: 1.25, float: 0.016 },
    { make: database, base: [0.47, 0.2, 0.12], rot: [0.12, -0.38, 0.06], spin: [0, 0.16, 0], s: 1.15, float: 0.014 },
    { make: brackets, base: [0.37, -0.16, 0.24], rot: [0.0, -0.4, -0.12], spin: [0, 0, 0], s: 1.05, float: 0.012 },
    { make: gear, base: [-0.34, 0.37, -0.22], rot: [0.0, 0.5, 0.0], spin: [0, 0.2, 0], s: 1.05, float: 0.018 },
    { make: headphones, base: [0.26, 0.42, -0.28], rot: [0.2, -0.3, -0.25], spin: [0, 0.22, 0], s: 1.0, float: 0.015 },
    { make: phone, base: [-0.27, -0.3, 0.32], rot: [0.0, 0.45, 0.0], spin: [0, 0.35, 0], s: 0.9, float: 0.013 },
  ];

  defs.forEach((d, i) => {
    const holder = new THREE.Group(); // position + entrance scale
    const obj = d.make();
    obj.rotation.set(...d.rot);
    holder.add(obj);
    holder.position.set(...d.base);
    holder.scale.setScalar(0.0001);
    root.add(holder);

    const box = new THREE.Box3().setFromObject(obj);
    const sphere = box.getBoundingSphere(new THREE.Sphere());

    items.push({
      ...d,
      holder,
      obj,
      sphere,
      phase: i * 1.7,
      hover: 0,
      boost: 0,
      extra: 0,
      appear: 0,
      delay: 0.25 + i * 0.12,
    });
  });

  const strip = codeRibbon();
  strip.position.set(0.0, -0.02, -0.5);
  strip.rotation.set(0.05, 0, 0.1);
  strip.scale.setScalar(0.0001);
  root.add(strip);

  /* ---------------- Behaviour ---------------- */
  let shownAt = -1;
  const raycaster = new THREE.Raycaster();
  const ndc = new THREE.Vector2();
  const tmpSphere = new THREE.Sphere();
  const backOut = (x) => {
    const c1 = 1.70158, c3 = c1 + 1;
    return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2);
  };

  return {
    group: root,
    show(t) {
      shownAt = t;
    },
    /**
     * @param t elapsed seconds   @param dt delta seconds
     * @param pointer {x,y} in -1..1 (y down)   @param cam the scene camera
     * @param opts {spread, orbit, scale, reduced, interactive}
     */
    update(t, dt, pointer, cam, opts) {
      if (shownAt < 0) return;
      const { spread = 1, orbit = 0, scale = 1, side = 0, reduced = false, interactive = true, strip: stripVis = 1 } = opts;
      root.rotation.y = orbit;

      // hover detection against each prop's bounding sphere
      let hovered = null;
      if (interactive) {
        ndc.set(pointer.x, -pointer.y);
        raycaster.setFromCamera(ndc, cam);
        let best = Infinity;
        for (const it of items) {
          tmpSphere.copy(it.sphere).applyMatrix4(it.obj.matrixWorld);
          const hit = raycaster.ray.intersectSphere(tmpSphere, new THREE.Vector3());
          if (hit) {
            const dist = hit.distanceTo(raycaster.ray.origin);
            if (dist < best) {
              best = dist;
              hovered = it;
            }
          }
        }
      }

      const k = 1 - Math.exp(-dt * 6);
      for (const it of items) {
        const local = Math.max(0, Math.min(1, (t - shownAt - it.delay) / 0.9));
        it.appear = reduced ? (local > 0 ? 1 : 0) : backOut(local);
        it.hover += ((hovered === it ? 1 : 0) - it.hover) * k;
        if (hovered === it) it.boost = Math.min(it.boost + dt * 6, 6);
        it.boost *= Math.exp(-dt * 1.8);

        const [bx, by, bz] = it.base;
        const fl = reduced ? 0 : Math.sin(t * 0.9 + it.phase) * it.float;
        const depth = 0.5 + bz; // nearer props move more with the pointer
        // props on the copy side tuck in toward the figure so they never sit on the text
        const tuck = 1 - 0.42 * Math.max(0, -Math.sign(bx) * side);
        it.holder.position.set(
          bx * spread * tuck + (reduced ? 0 : pointer.x * 0.03 * depth),
          by * (0.85 + spread * 0.15) + fl + (reduced ? 0 : -pointer.y * 0.015 * depth),
          bz
        );
        it.holder.scale.setScalar(Math.max(0.0001, it.appear * it.s * scale * (1 + it.hover * 0.18)));

        if (!reduced) {
          it.obj.rotation.x = it.rot[0] + Math.sin(t * 0.6 + it.phase) * 0.08;
          // hovering spins the prop; afterwards it settles back to its resting angle
          it.extra += it.boost * dt;
          if (it.boost < 0.3) {
            const rest = Math.round(it.extra / (Math.PI * 2)) * Math.PI * 2;
            it.extra += (rest - it.extra) * (1 - Math.exp(-dt * 1.5));
          }
          it.obj.rotation.y = it.rot[1] + Math.sin(t * 0.35 + it.phase) * (0.35 + it.spin[1]) + it.extra;
          it.obj.rotation.z = it.rot[2] + Math.cos(t * 0.5 + it.phase) * 0.06;
        }
        if (it.obj.userData.tick && !reduced) it.obj.userData.tick(t);
      }

      const sLocal = Math.max(0, Math.min(1, (t - shownAt - 0.1) / 1.2));
      strip.scale.set(Math.max(0.0001, sLocal * spread * scale), Math.max(0.0001, sLocal * scale), Math.max(0.0001, sLocal * scale));
      strip.material.opacity = stripVis;
      strip.visible = stripVis > 0.01;
      if (!reduced) strip.userData.tick(t);

      return !!hovered;
    },
  };
}
