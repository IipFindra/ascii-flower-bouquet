/**
 * codePanel.js — Panel Scrolling Kode Sumber di Bagian Bawah Layar
 * Menampilkan cuplikan rumus geometri buket bunga & kupu-kupu dengan syntax tinting lembut.
 */
(function (app) {
  const SOURCE_LINES = [
    "def build_rose(points, axis, light, dark, spin, spacing, lily_dirs, kept):",
    "    frame = flower_frame(axis, spin)",
    "    origin = DOME_CENTER + axis * 1.60",
    "    petals = 17",
    "    for k in range(petals):",
    "        q = k / (petals - 1)",
    "        reach = ROSE_SIZE * (0.94 + 0.24 * q)",
    "        span = 1.36 - 0.48 * q",
    "        nu = max(6, int(0.75 * reach / spacing))",
    "        ns = max(6, int(2 * span * ROSE_SIZE * (0.25 + 0.75 * q) / spacing))",
    "        s = np.linspace(0.20, 1.0, ns)[:, None]",
    "        u = np.linspace(-1.0, 1.0, nu)[None]",
    "        lean = math.radians(4 + 62 * q ** 1.15)",
    "        curl = 0.56 * q * smoothstep(0.60, 1.0, s)",
    "        edge = 1.0 - 0.20 * np.abs(u) ** 2.5",
    "        radius = 0.03 + 0.12 * q + reach * s * edge * math.sin(lean) + 0.08 * curl",
    "        height = reach * s * edge * math.cos(lean) * (1.0 - 0.12 * q) - 0.10 * curl",
    "        angle = GOLDEN * k + u * span",
    "        local = np.stack([radius * np.cos(angle), height, radius * np.sin(angle)], axis=-1)",
    "        pos = origin + local @ frame",
    "        tone = smoothstep(0.02, 1.0, s) * (0.82 + 0.18 * q) + 0.07 * math.sin(k * 2.1)",
    "        color = mix(rgb(dark), rgb(light), np.clip(tone, 0, 1))",
    "        cover = (normalize(pos - DOME_CENTER) @ lily_dirs.T).max(axis=-1)",
    "        color *= (1.0 - 0.28 * smoothstep(math.cos(0.52), math.cos(0.18), cover))[..., None]",
    "        points.add(pos, sheet_normals(pos), color, ROSE_M, spread_order(*pos.shape[:2]))",
    "",
    "def build_lily_petal(points, frame, origin, angle, size, is_inner):",
    "    s = np.linspace(0.0, 1.0, 28)[:, None]",
    "    u = np.linspace(-1.0, 1.0, 15)[None]",
    "    width = size * (0.37 if is_inner else 0.31) * np.sin(np.pi * s ** 0.72)",
    "    flare = size * (0.14 * s + 0.88 * s ** 1.32)",
    "    height = size * (0.50 * s - 0.42 * s ** 2.55) + ruffle(s, u)",
    "    edge_mask = smoothstep(0.46, 0.90, np.abs(u)) + 0.48 * smoothstep(0.76, 1.0, s)",
    "    color = mix(rgb(LILY_MID), rgb(LILY_CENTER), center_band(u, s))",
    "    color = mix(color, rgb(LILY_EDGE), np.clip(edge_mask, 0, 0.96))",
    "    color = mix(color, rgb(LILY_THROAT), throat_mask(s, u))",
    "    color = apply_stargazer_spots(color, s, u, seed)",
    "    pos = origin + local_to_world(flare, width, height, angle) @ frame",
    "    points.add(pos, sheet_normals(pos), color, LILY_M, order)",
    "",
    "def build_wrapper_layers(points, spacing):",
    "    heights = (-5.05, -4.40, -3.95, -2.06, -0.18, 1.54, 2.95)",
    "    for layer, (corners, turn, gap) in enumerate([(5, 0.20, 0.0), (6, 0.72, 0.16)]):",
    "        a = np.linspace(0, TAU, int(TAU * 2.5 / spacing), endpoint=False)[None]",
    "        s = np.linspace(0, 1, int(8.4 / spacing))[:, None]",
    "        wedge = np.abs(((a / TAU * corners + turn) % 1.0) * 2 - 1)",
    "        fold = np.sin(a * corners * 3 + 1.4 * layer) * 0.58",
    "        r = r_profile(a, s, wedge) + gap - 0.13 * fold",
    "        grid = np.stack([r * np.sin(a), y_profile(a, s, wedge), r * np.cos(a) * 0.84], axis=-1)",
    "        tone = 0.56 + 0.13 * fold + 0.22 * smoothstep(0.50, 1.0, s) - 0.42 * crease(s)",
    "        color = mix(rgb(PAPER_DARK), rgb(PAPER_LIGHT), np.clip(tone, 0, 1))",
    "        color = mix(color, rgb(PAPER_RIM), 0.72 * smoothstep(0.90, 0.995, s))",
    "        points.add(grid, sheet_normals(grid), color, PAPER_M, order)",
    "",
    "def update_butterfly(time, flap_speed, path_phase):",
    "    flap = math.sin(time * flap_speed) * 0.92",
    "    pos = morpho_flight_curve(path_phase)",
    "    wing_left = rotate_y(LEFT_WING_PTS, -flap)",
    "    wing_right = rotate_y(RIGHT_WING_PTS, flap)",
    "    emit_sparkle_trail(pos, color=rgb(64, 224, 255))",
    "    return pos, wing_left, wing_right"
  ];

  function escapeHtml(s) {
    return s.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  }

  function highlightLine(line) {
    if (!line.trim()) return " ";
    let esc = escapeHtml(line);
    // Komentar
    if (esc.trim().startsWith("#")) {
      return `<span class="tok-cm">${esc}</span>`;
    }
    // Angka
    esc = esc.replace(/\b(\d+(?:\.\d+)?)\b/g, '<span class="tok-num">$1</span>');
    // Keyword Python
    esc = esc.replace(
      /\b(def|for|in|if|else|return|None|range|int|max|enumerate)\b/g,
      '<span class="tok-kw">$1</span>'
    );
    // Nama fungsi
    esc = esc.replace(
      /\b(build_rose|build_lily_petal|build_wrapper_layers|update_butterfly|smoothstep|flower_frame|sheet_normals|normalize|mix|rgb|rotate_y|emit_sparkle_trail)\b/g,
      '<span class="tok-fn">$1</span>'
    );
    return esc;
  }

  class CodePanel {
    constructor(containerEl) {
      this.container = containerEl;
      this.startLineNum = 238;
      this.charProgress = 0;
      this.maxLinesVisible = 15;
      this.lastRenderedKey = "";
      this.linesHtml = SOURCE_LINES.map(highlightLine);
    }

    reset() {
      this.charProgress = 0;
      this.lastRenderedKey = "";
      this.render();
    }

    update(dt, elapsed) {
      // Kecepatan ketik halus sekitar 38–46 karakter per detik, lalu loop mulus
      const totalChars = SOURCE_LINES.reduce((acc, s) => acc + s.length + 1, 0);
      this.charProgress = (elapsed * 42) % totalChars;
      this.render();
    }

    render() {
      let rem = Math.floor(this.charProgress);
      let activeIdx = 0;
      let partialCols = 0;

      for (let i = 0; i < SOURCE_LINES.length; i++) {
        const len = SOURCE_LINES[i].length + 1;
        if (rem < len) {
          activeIdx = i;
          partialCols = Math.min(rem, SOURCE_LINES[i].length);
          break;
        }
        rem -= len;
      }

      const key = `${activeIdx}:${partialCols}`;
      if (key === this.lastRenderedKey) return;
      this.lastRenderedKey = key;

      const startIdx = Math.max(0, activeIdx - this.maxLinesVisible + 1);
      const frag = [];

      for (let i = startIdx; i <= activeIdx; i++) {
        const ln = this.startLineNum + i;
        let txtHtml;
        if (i < activeIdx) {
          txtHtml = this.linesHtml[i];
        } else {
          const partial = SOURCE_LINES[i].slice(0, partialCols);
          txtHtml = `${highlightLine(partial)}<span class="code-cursor"></span>`;
        }
        frag.push(
          `<div class="code-line"><span class="code-ln">${ln}</span><span class="code-txt">${txtHtml}</span></div>`
        );
      }

      this.container.innerHTML = frag.join("");
    }
  }

  app.CodePanel = CodePanel;
})(window.BouquetApp);
