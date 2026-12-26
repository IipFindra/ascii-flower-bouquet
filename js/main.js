/**
 * main.js — Pengendali Utama Animasi Buket Bunga ASCII & Interaksi Pengguna
 */
(function (app) {
  const M = app.Math3D;
  const CFG = app.CONFIG;
  const TL = CFG.timeline;

  const viewport = document.getElementById("viewport");
  const stage = document.getElementById("stage");
  const canvas = document.getElementById("bouquetCanvas");
  const signatureEl = document.getElementById("signature");
  const codeScrollEl = document.getElementById("codeScroll");
  const audioEl = document.getElementById("bgmAudio");
  const audioPicker = document.getElementById("audioPicker");

  const btnReplay = document.getElementById("btnReplay");
  const btnPause = document.getElementById("btnPause");
  const btnAutoZoom = document.getElementById("btnAutoZoom");
  const btnCode = document.getElementById("btnCode");
  const btnMusic = document.getElementById("btnMusic");
  const btnSave = document.getElementById("btnSave");
  const btnRatio = document.getElementById("btnRatio");

  signatureEl.textContent = CFG.signatureText || "";
  if (!CFG.showCodePanel) {
    viewport.classList.add("hide-code");
  }

  // Bangun geometri 3D buket & kupu-kupu
  const scene = app.buildSceneGeometry();
  const renderer = new app.AsciiRenderer(canvas);
  const codePanel = new app.CodePanel(codeScrollEl);

  // State animasi & kamera
  let time = 0;
  let lastTs = 0;
  let paused = false;
  let autoZoom = CFG.autoZoom;
  let showCode = CFG.showCodePanel;
  let musicPlaying = false;
  let customAudioLoaded = false;
  let ratio = window.innerWidth >= window.innerHeight ? "wide" : "portrait";

  function syncRatio() {
    viewport.classList.toggle("ratio-wide", ratio === "wide");
    viewport.classList.toggle("ratio-portrait", ratio === "portrait");
    btnRatio.textContent = ratio === "wide" ? "16:9" : "9:16";
    btnRatio.classList.toggle("active", ratio === "wide");
  }

  function toggleRatio() {
    ratio = ratio === "portrait" ? "wide" : "portrait";
    syncRatio();
  }

  syncRatio();

  // Offset kamera interaktif (mouse drag / scroll wheel)
  let userYaw = 0;
  let userPitch = 0;
  let userZoom = 1.0;
  let isDragging = false;
  let lastPx = 0;
  let lastPy = 0;
  let hudTimer = null;

  function syncHudButtons() {
    btnPause.textContent = paused ? "Play" : "Pause";
    btnPause.classList.toggle("active", paused);
    btnAutoZoom.classList.toggle("active", autoZoom);
    btnCode.classList.toggle("active", showCode);
    btnMusic.classList.toggle("active", musicPlaying);
    viewport.classList.toggle("hide-code", !showCode);
  }

  function flashHud() {
    viewport.classList.add("show-hud");
    if (hudTimer) clearTimeout(hudTimer);
    hudTimer = setTimeout(() => viewport.classList.remove("show-hud"), 2400);
  }

  function replay() {
    time = 0;
    userYaw = 0;
    userPitch = 0;
    userZoom = 1.0;
    renderer.trail.length = 0;
    codePanel.reset();
    paused = false;
    syncHudButtons();
  }

  // Jalur terbang kupu-kupu Blue Morpho sesuai timeline video referensi
  function computeButterfly(t) {
    const enterEnd = TL.assembleStart + 2.72;
    const archEnd = TL.assembleEnd + 0.50;
    const calmEnd = TL.holdZoomEnd;

    if (t < enterEnd) {
      // Masuk dari kiri layar sambil menebarkan partikel biru
      const u = M.easeOutCubic((t - TL.assembleStart) / (enterEnd - TL.assembleStart));
      return {
        visible: true,
        x: M.lerp(-4.6, 0.85, u),
        y: M.lerp(0.6, 3.65, u) + Math.sin(u * Math.PI * 2.5) * 0.48,
        z: M.lerp(1.4, 2.35, u),
        heading: 0.35 - 0.15 * u,
        pitch: 0.25,
        scale: 0.92,
        flapSpeed: CFG.motion.flapFastSpeed,
        speedNorm: 1.0
      };
    }

    if (t < archEnd) {
      // Melayang melengkung manis di atas bunga saat buket selesai dirakit
      const u = (t - enterEnd) / (archEnd - enterEnd);
      return {
        visible: true,
        x: M.lerp(0.85, 1.55, u) + Math.sin(u * Math.PI * 2.0) * 1.15,
        y: 3.45 + Math.cos(u * Math.PI * 2.0) * 0.55,
        z: 2.25 + Math.sin(u * Math.PI) * 0.45,
        heading: Math.cos(u * Math.PI * 2.0) * 0.42,
        pitch: 0.18 + Math.sin(u * Math.PI * 2.0) * 0.12,
        scale: 0.96,
        flapSpeed: 12.2,
        speedNorm: 0.85
      };
    }

    if (t < calmEnd) {
      // Mendekat & mengepak perlahan di dekat bunga lily kanan-atas selama kamera zoom-in
      const u = (t - archEnd) / (calmEnd - archEnd);
      return {
        visible: true,
        x: 1.48 + Math.sin(u * Math.PI * 1.5) * 0.42,
        y: 3.22 + Math.sin(u * Math.PI * 2.5) * 0.24,
        z: 2.30 + Math.cos(u * Math.PI) * 0.20,
        heading: -0.22 + Math.sin(u * Math.PI * 1.8) * 0.18,
        pitch: 0.28,
        scale: 0.98,
        flapSpeed: CFG.motion.flapCalmSpeed,
        speedNorm: 0.35
      };
    }

    // Lepas landas lembut & berputar angka-8 di sekitar buket
    const u = t - calmEnd;
    return {
      visible: true,
      x: 1.45 * Math.cos(u * 0.68),
      y: 3.48 + 0.55 * Math.sin(u * 1.36),
      z: 2.32 + 0.42 * Math.sin(u * 0.68),
      heading: -0.35 * Math.sin(u * 0.68),
      pitch: 0.22,
      scale: 0.95,
      flapSpeed: 11.0,
      speedNorm: 0.65
    };
  }

  function computeButterflies(t) {
    const primary = computeButterfly(t);
    const secondary = {
      visible: t >= TL.assembleStart + 5.25,
      x: -2.15 + Math.sin((t - (TL.assembleStart + 5.25)) * 0.54) * 1.18,
      y: 2.72 + Math.cos((t - (TL.assembleStart + 5.25)) * 0.82) * 0.48,
      z: 2.12 + Math.sin((t - (TL.assembleStart + 5.25)) * 0.42) * 0.32,
      heading: -0.48 + Math.sin((t - (TL.assembleStart + 5.25)) * 0.54) * 0.28,
      pitch: 0.16,
      scale: 0.72,
      flapSpeed: 13.4,
      speedNorm: 0.52
    };
    const tertiary = {
      visible: t >= TL.zoomInStart + 1.25,
      x: 2.05 + Math.cos((t - (TL.zoomInStart + 1.25)) * 0.46) * 0.86,
      y: 1.55 + Math.sin((t - (TL.zoomInStart + 1.25)) * 0.92) * 0.42,
      z: 2.55 + Math.sin((t - (TL.zoomInStart + 1.25)) * 0.46) * 0.24,
      heading: 0.62 + Math.cos((t - (TL.zoomInStart + 1.25)) * 0.46) * 0.24,
      pitch: 0.28,
      scale: 0.58,
      flapSpeed: 10.6,
      speedNorm: 0.30
    };
    return [primary, secondary, tertiary];
  }

  // Menghitung kamera sinematik: full bouquet -> zoom detail lily -> zoom out
  function computeCamera(t) {
    let zoom = 1.0;
    let targetX = 0.0;
    let targetY = 0.12;
    let targetZ = 0.0;
    let yaw = Math.sin(t * 0.24) * 0.06;
    let pitch = 0.05;

    if (autoZoom) {
      if (t >= TL.zoomInStart && t < TL.zoomInEnd) {
        const k = M.easeInOutCubic((t - TL.zoomInStart) / (TL.zoomInEnd - TL.zoomInStart));
        zoom = M.lerp(1.0, 2.32, k);
        targetX = M.lerp(0.0, 0.25, k);
        targetY = M.lerp(0.12, 1.82, k);
        targetZ = M.lerp(0.0, 1.15, k);
        yaw += M.lerp(0.0, -0.09, k);
        pitch = M.lerp(0.05, 0.10, k);
      } else if (t >= TL.zoomInEnd && t < TL.holdZoomEnd) {
        const k = (t - TL.zoomInEnd) / (TL.holdZoomEnd - TL.zoomInEnd);
        zoom = 2.32 + Math.sin(k * Math.PI) * 0.12;
        targetX = 0.25 - Math.sin(k * Math.PI) * 0.38;
        targetY = 1.82 + Math.sin(k * Math.PI * 1.2) * 0.16;
        targetZ = 1.15;
        yaw += -0.09 + Math.sin(k * Math.PI) * 0.18;
        pitch = 0.10;
      } else if (t >= TL.holdZoomEnd && t < TL.zoomOutEnd) {
        const k = M.easeInOutCubic((t - TL.holdZoomEnd) / (TL.zoomOutEnd - TL.holdZoomEnd));
        zoom = M.lerp(2.32, 1.0, k);
        targetX = M.lerp(0.25, 0.0, k);
        targetY = M.lerp(1.82, 0.12, k);
        targetZ = M.lerp(1.15, 0.0, k);
        yaw += M.lerp(-0.09, 0.0, k);
        pitch = M.lerp(0.10, 0.05, k);
      }
    }

    return {
      zoom: M.clamp(zoom * userZoom, 0.68, 3.2),
      targetX,
      targetY,
      targetZ,
      camYaw: yaw + userYaw,
      camPitch: M.clamp(pitch + userPitch, -0.65, 0.72)
    };
  }

  function frame(ts) {
    if (!lastTs) lastTs = ts;
    const rawDt = (ts - lastTs) / 1000;
    lastTs = ts;
    const dt = Math.min(rawDt, 0.05);

    if (!paused) {
      time += dt;
      if (CFG.autoLoopCycle && time > TL.cycleEnd) {
        // Mulai ulang siklus dari bentuk awal agar kemunculan partikel tetap lembut
        time = TL.assembleStart;
      }
      codePanel.update(dt, time);
    }

    const assembleProgress =
      time < TL.assembleStart
        ? 0
        : (time - TL.assembleStart) / (TL.assembleEnd - TL.assembleStart);

    const cam = computeCamera(time);
    const butterflies = computeButterflies(time);
    const bf = butterflies[0];

    renderer.render(
      scene,
      {
        time,
        assembleProgress,
        zoom: cam.zoom,
        targetX: cam.targetX,
        targetY: cam.targetY,
        targetZ: cam.targetZ,
        camYaw: cam.camYaw,
        camPitch: cam.camPitch,
        butterfly: bf,
        butterflies,
        spawnTrail: !paused
      },
      paused ? 0 : dt
    );

    requestAnimationFrame(frame);
  }

  // ---- Interaksi tombol & keyboard ----
  btnReplay.addEventListener("click", replay);
  btnPause.addEventListener("click", () => {
    paused = !paused;
    syncHudButtons();
  });
  btnAutoZoom.addEventListener("click", () => {
    autoZoom = !autoZoom;
    syncHudButtons();
  });
  btnCode.addEventListener("click", () => {
    showCode = !showCode;
    syncHudButtons();
  });

  async function toggleMusic() {
    if (musicPlaying) {
      audioEl.pause();
      musicPlaying = false;
      syncHudButtons();
      return;
    }
    try {
      await audioEl.play();
      musicPlaying = true;
      syncHudButtons();
    } catch (err) {
      // Jika assets/music.mp3 belum ada, buka pemilih file agar user bisa pilih lagu sendiri
      if (!customAudioLoaded) {
        audioPicker.click();
      }
    }
  }

  btnMusic.addEventListener("click", toggleMusic);
  audioPicker.addEventListener("change", (ev) => {
    const file = ev.target.files && ev.target.files[0];
    if (!file) return;
    audioEl.src = URL.createObjectURL(file);
    customAudioLoaded = true;
    audioEl.play().then(() => {
      musicPlaying = true;
      syncHudButtons();
    }).catch(() => {});
  });

  btnSave.addEventListener("click", () => {
    const link = document.createElement("a");
    link.download = `ascii-flower-bouquet-${Math.floor(time)}s.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  });
  btnRatio.addEventListener("click", toggleRatio);

  // Mouse drag & touch untuk memutar buket 3D secara bebas
  stage.addEventListener("pointerdown", (e) => {
    isDragging = true;
    lastPx = e.clientX;
    lastPy = e.clientY;
    stage.setPointerCapture(e.pointerId);
    flashHud();
  });

  stage.addEventListener("pointermove", (e) => {
    flashHud();
    if (!isDragging) return;
    const dx = e.clientX - lastPx;
    const dy = e.clientY - lastPy;
    lastPx = e.clientX;
    lastPy = e.clientY;
    userYaw += dx * 0.0065;
    userPitch = M.clamp(userPitch + dy * 0.0055, -0.6, 0.65);
  });

  stage.addEventListener("pointerup", () => { isDragging = false; });
  stage.addEventListener("pointercancel", () => { isDragging = false; });

  stage.addEventListener("wheel", (e) => {
    e.preventDefault();
    userZoom = M.clamp(userZoom * (e.deltaY > 0 ? 0.92 : 1.08), 0.72, 2.8);
    flashHud();
  }, { passive: false });

  stage.addEventListener("dblclick", () => {
    userYaw = 0;
    userPitch = 0;
    userZoom = 1.0;
  });

  window.addEventListener("keydown", (e) => {
    const k = e.key.toLowerCase();
    if (k === " ") { e.preventDefault(); replay(); }
    else if (k === "p") { paused = !paused; syncHudButtons(); }
    else if (k === "z") { autoZoom = !autoZoom; syncHudButtons(); }
    else if (k === "c") { showCode = !showCode; syncHudButtons(); }
    else if (k === "m") { toggleMusic(); }
    else if (k === "r") { userYaw = 0; userPitch = 0; userZoom = 1.0; }
    else if (k === "s") { btnSave.click(); }
    else if (k === "a") { toggleRatio(); }
    flashHud();
  });

  syncHudButtons();
  requestAnimationFrame(frame);
})(window.BouquetApp);
