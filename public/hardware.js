/* =========================================================
   Fridgi hardware layer: phone / laptop camera + receipt photos.
   Kept in its own file so screen work in index.html doesn't collide with it.
   Exposes one global: FridgiHW
   ========================================================= */
(function () {
  "use strict";
  const HW = {};
  const friendly = (msg) => Object.assign(new Error(msg), { friendly: msg });

  /* ---------- photo quality (measured from real pixels) ---------- */
  const probe = document.createElement("canvas");
  HW.measure = function (source, w, h) {
    const k = Math.min(1, 480 / Math.max(w, h));
    const W = (probe.width = Math.max(3, Math.round(w * k)));
    const H = (probe.height = Math.max(3, Math.round(h * k)));
    const ctx = probe.getContext("2d", { willReadFrequently: true });
    ctx.drawImage(source, 0, 0, W, H);
    const px = ctx.getImageData(0, 0, W, H).data;
    const g = new Float32Array(W * H);
    let sum = 0;
    for (let i = 0; i < g.length; i++) {
      g[i] = 0.299 * px[i * 4] + 0.587 * px[i * 4 + 1] + 0.114 * px[i * 4 + 2];
      sum += g[i];
    }
    // sharpness = variance of the Laplacian (blurry photos have few hard edges)
    let s = 0, s2 = 0, n = 0;
    for (let y = 1; y < H - 1; y++) {
      for (let x = 1; x < W - 1; x++) {
        const i = y * W + x;
        const l = 4 * g[i] - g[i - 1] - g[i + 1] - g[i - W] - g[i + W];
        s += l; s2 += l * l; n++;
      }
    }
    return { brightness: sum / g.length, sharpness: s2 / n - (s / n) ** 2 };
  };
  HW.qualityHint = function (q) {
    if (q.brightness < 60) return "Too dark. Add more light.";
    // A receipt is mostly white paper, so brightness alone isn't a problem: lost detail is.
    if (q.sharpness < 45) return q.brightness > 235
      ? "Text looks washed out or blurry. Avoid glare and hold steady."
      : "Looks blurry. Hold steady and fill the frame with the receipt.";
    return "";
  };

  /* ---------- prepare a photo for the receipt reader ---------- */
  HW.prepare = async function (file) {
    if (file.type && !/^image\//.test(file.type)) throw friendly("That file isn't a photo. Choose a JPG or PNG picture of your receipt.");
    let bmp;
    try { bmp = await createImageBitmap(file, { imageOrientation: "from-image" }); }
    catch (e) { throw friendly("Couldn't open that photo. Try a JPG or PNG, or take it with the Scan button."); }
    const short = Math.min(bmp.width, bmp.height), long = Math.max(bmp.width, bmp.height);
    if (short < 200 || long < 320) throw friendly("That photo is too small to read. Take a closer, higher-quality picture.");
    // Limit by the SHORT side too, so long receipts keep readable text.
    const k = Math.min(1, 1500 / short, 3200 / long);
    const c = document.createElement("canvas");
    c.width = Math.round(bmp.width * k); c.height = Math.round(bmp.height * k);
    const ctx = c.getContext("2d");
    ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); // transparent PNGs
    ctx.drawImage(bmp, 0, 0, c.width, c.height);
    if (bmp.close) bmp.close();
    const hint = HW.qualityHint(HW.measure(c, c.width, c.height));
    return { base64: c.toDataURL("image/jpeg", 0.85).split(",")[1], width: c.width, height: c.height, hint };
  };

  /* ---------- recognised items: validate, merge, spot repeat receipts ---------- */
  const int = (v, lo, hi, d) => { const n = Math.round(Number(v)); return Number.isFinite(n) && n >= lo ? Math.min(n, hi) : d; };
  HW.clean = (list) => (Array.isArray(list) ? list : [])
    .map((i) => ({
      ...i,
      name: String((i && i.name) || "").trim().slice(0, 120),
      qty: int(i && i.qty, 1, 99, 1),
      days: int(i && i.days, 1, 730, 7),
      price: Number(i && i.price) > 0 ? Math.min(Number(i.price), 10000) : 0,
    }))
    .filter((i) => i.name);
  // One record per product name, so two receipt lines never create two fridge entries.
  HW.merge = function (list) {
    const by = new Map();
    for (const i of list) {
      const k = i.name.trim().toLowerCase(), have = by.get(k);
      if (!have) { by.set(k, { ...i }); continue; }
      have.qty = Math.min(99, have.qty + i.qty);
      have.price = Math.round((have.price + i.price) * 100) / 100;
      have.days = Math.min(have.days, i.days);
    }
    return [...by.values()];
  };
  HW.signature = function (list) {
    const cents = list.filter((i) => i.price > 0).map((i) => Math.round(i.price * 100)).sort((a, b) => a - b);
    if (cents.length >= 3) return "p:" + cents.join(",");
    return "n:" + list.map((i) => i.name.toLowerCase() + "x" + i.qty).sort().join("|");
  };
  const KEY = "fridgi-receipts-v1";
  const readSeen = () => { try { return JSON.parse(localStorage.getItem(KEY)) || []; } catch (e) { return []; } };
  HW.receiptSeen = (sig, owner) => { const hit = readSeen().find((r) => r.sig === sig && r.owner === owner); return hit ? hit.at : null; };
  HW.rememberReceipt = function (sig, owner) {
    const all = [{ sig, owner, at: Date.now() }, ...readSeen().filter((r) => !(r.sig === sig && r.owner === owner))].slice(0, 30);
    try { localStorage.setItem(KEY, JSON.stringify(all)); } catch (e) {}
  };

  /* ---------- plain-language reader errors ---------- */
  HW.explain = function (err) {
    if (err && err.friendly) return err.friendly;
    const m = String((err && (err.code || "")) + " " + ((err && err.message) || ""));
    if (navigator.onLine === false || /failed to fetch|network|fetch-error|offline/i.test(m)) return "No internet connection. Reconnect, then tap Try again.";
    if (/429|quota|exhausted/i.test(m)) return "Today's free receipt scans are used up. Add items by hand, or try again tomorrow.";
    if (/abort|time(d)? ?out|\b50\d\b|overload|demand|unavailable/i.test(m)) return "The receipt reader is busy and didn't answer in time. Tap Try again.";
    if (/403|permission|not.*enabled|app.?check|api.?key/i.test(m)) return "The receipt reader is blocked by a Firebase setting. Add items by hand for now.";
    return "The receipt reader had a problem. Tap Try again, or add items by hand.";
  };

  /* ---------- live camera ---------- */
  const CAMERA_ERRORS = {
    NotAllowedError: "Camera access is blocked. Allow the camera for this site in your browser settings, then try again.",
    SecurityError: "Camera access is blocked. Allow the camera for this site in your browser settings, then try again.",
    NotFoundError: "No camera was found on this device.",
    OverconstrainedError: "That camera isn't available. Try again.",
    NotReadableError: "The camera is being used by another app. Close it, then try again.",
    AbortError: "The camera stopped while starting. Try again.",
  };
  HW.cameraSupported = () => !!(window.isSecureContext && navigator.mediaDevices && navigator.mediaDevices.getUserMedia);

  let open = null; // the one open camera view
  HW.closeCamera = () => { if (open) open.close(); };
  HW.openCamera = function ({ host, onPhoto, onFallback }) {
    HW.closeCamera();
    const lastFocus = document.activeElement;
    const root = document.createElement("div");
    root.className = "camx";
    root.setAttribute("role", "dialog");
    root.setAttribute("aria-modal", "true");
    root.setAttribute("aria-label", "Receipt camera");
    root.innerHTML = `
      <div class="camx-top">
        <button type="button" data-c="close" aria-label="Close camera">✕</button>
        <b>Scan receipt</b>
        <span class="camx-tools">
          <button type="button" data-c="torch" aria-pressed="false" hidden>Light</button>
          <button type="button" data-c="flip" hidden>Flip</button>
        </span>
      </div>
      <div class="camx-view">
        <video playsinline muted autoplay></video>
        <img alt="Captured receipt" hidden>
        <div class="camx-frame" aria-hidden="true"><i></i><i></i><i></i><i></i></div>
        <div class="camx-msg" role="status"></div>
      </div>
      <div class="camx-hint" aria-live="polite"></div>
      <div class="camx-bar"></div>`;
    host.appendChild(root);
    const $ = (s) => root.querySelector(s);
    const video = $("video"), shot = $("img"), msg = $(".camx-msg"), hint = $(".camx-hint"), bar = $(".camx-bar");

    let stream = null, token = 0, state = "", file = null, shotURL = null, loop = 0, waitTimer = 0, deviceId = null, devices = [], torchOn = false;

    function stop() {
      token++;
      clearInterval(loop); clearTimeout(waitTimer);
      if (stream) stream.getTracks().forEach((t) => { t.onended = t.onmute = t.onunmute = null; t.stop(); });
      stream = null; video.srcObject = null; torchOn = false;
      $('[data-c="torch"]').hidden = true;
      $('[data-c="torch"]').setAttribute("aria-pressed", "false");
      $('[data-c="flip"]').hidden = true;
    }
    const fallbackBtn = '<button type="button" class="camx-btn ghost" data-c="fallback">Choose a photo instead</button>';
    function show(next, text) {
      state = next; root.dataset.state = next;
      msg.textContent = text || ""; msg.hidden = !text;
      shot.hidden = next !== "captured"; video.hidden = next === "captured";
      if (next !== "ready" && next !== "captured") hint.textContent = "";
      bar.innerHTML =
        next === "ready" ? '<button type="button" class="camx-shutter" data-c="capture" aria-label="Take photo"></button>' :
        next === "captured" ? '<button type="button" class="camx-btn ghost" data-c="retake">Retake</button><button type="button" class="camx-btn" data-c="use">Use photo</button>' :
        next === "error" ? '<button type="button" class="camx-btn" data-c="retry">Try again</button>' + fallbackBtn :
        next === "lost" ? '<button type="button" class="camx-btn" data-c="retry">Reconnect</button>' + fallbackBtn : fallbackBtn;
      const focus = bar.querySelector("button:not(.ghost)") || bar.querySelector("button");
      if (focus) focus.focus({ preventScroll: true });
    }

    async function start() {
      stop();
      const mine = token;
      show("starting", "Starting camera…");
      waitTimer = setTimeout(() => { if (mine === token) msg.textContent = "Waiting for camera permission. Tap Allow in your browser."; }, 1500);
      let s;
      try {
        s = await navigator.mediaDevices.getUserMedia({
          audio: false,
          video: { ...(deviceId ? { deviceId: { exact: deviceId } } : { facingMode: { ideal: "environment" } }), width: { ideal: 2560 }, height: { ideal: 1440 } },
        });
      } catch (e) {
        if (mine !== token) return;
        clearTimeout(waitTimer); deviceId = null;
        return show("error", CAMERA_ERRORS[e.name] || "Couldn't start the camera. Try again, or choose a photo instead.");
      }
      // Closed or restarted while we were waiting: release the camera straight away.
      if (mine !== token) return s.getTracks().forEach((t) => t.stop());
      clearTimeout(waitTimer);
      stream = s; video.srcObject = s;
      const track = s.getVideoTracks()[0];
      track.onended = () => { stop(); show("lost", "Camera disconnected."); };
      track.onmute = () => { hint.textContent = "Camera paused by the device…"; };
      track.onunmute = () => { hint.textContent = ""; };
      try { await video.play(); } catch (e) {}
      if (mine !== token) return;
      show("ready");
      const caps = track.getCapabilities ? track.getCapabilities() : {};
      $('[data-c="torch"]').hidden = !caps.torch;
      try {
        devices = (await navigator.mediaDevices.enumerateDevices()).filter((d) => d.kind === "videoinput" && d.deviceId);
        if (mine === token) $('[data-c="flip"]').hidden = devices.length < 2;
      } catch (e) {}
      loop = setInterval(() => {
        if (state !== "ready" || !video.videoWidth) return;
        hint.textContent = HW.qualityHint(HW.measure(video, video.videoWidth, video.videoHeight)) || "Looks good. Fit the whole receipt in the frame.";
      }, 700);
    }

    function capture() {
      const w = video.videoWidth, h = video.videoHeight;
      if (!w || !h) { hint.textContent = "The camera isn't ready yet. Try again in a second."; return; }
      const c = document.createElement("canvas");
      c.width = w; c.height = h;
      c.getContext("2d").drawImage(video, 0, 0, w, h);
      const problem = HW.qualityHint(HW.measure(c, w, h));
      const mine = token;
      state = "capturing"; // ignore double taps
      c.toBlob((blob) => {
        if (mine !== token) return;
        if (!blob) return show("error", "Couldn't capture that frame. Try again.");
        file = new File([blob], "receipt.jpg", { type: "image/jpeg" });
        if (shotURL) URL.revokeObjectURL(shotURL);
        shotURL = URL.createObjectURL(blob); shot.src = shotURL;
        stop(); // free the camera while the photo is reviewed
        show("captured");
        hint.textContent = problem ? problem + " Retake if the text isn't clear." : "Check that every line is readable.";
      }, "image/jpeg", 0.92);
    }

    function onClick(e) {
      const b = e.target.closest("[data-c]"); if (!b) return;
      const act = b.dataset.c;
      if (act === "close") close();
      else if (act === "capture" && state === "ready") capture();
      else if (act === "retake" || act === "retry") start();
      else if (act === "use" && file) { const f = file; close(); onPhoto(f); }
      else if (act === "fallback") { close(); onFallback(); }
      else if (act === "flip" && devices.length > 1 && stream) {
        const cur = stream.getVideoTracks()[0].getSettings().deviceId;
        deviceId = devices[(devices.findIndex((d) => d.deviceId === cur) + 1) % devices.length].deviceId;
        start();
      } else if (act === "torch" && stream) {
        torchOn = !torchOn;
        stream.getVideoTracks()[0].applyConstraints({ advanced: [{ torch: torchOn }] })
          .then(() => b.setAttribute("aria-pressed", String(torchOn)))
          .catch(() => { b.hidden = true; });
      }
    }
    const onKey = (e) => { if (e.key === "Escape") close(); };
    // Never keep the camera on in the background.
    const onVisibility = () => {
      if (document.hidden) { if (state === "ready" || state === "starting") { stop(); show("paused", "Camera paused."); } }
      else if (state === "paused") start();
    };
    const onPageHide = () => close();
    function close() {
      stop();
      if (shotURL) URL.revokeObjectURL(shotURL);
      document.removeEventListener("keydown", onKey);
      document.removeEventListener("visibilitychange", onVisibility);
      window.removeEventListener("pagehide", onPageHide);
      root.remove();
      if (open && open.root === root) open = null;
      if (lastFocus && lastFocus.focus && lastFocus.isConnected) lastFocus.focus({ preventScroll: true });
    }
    root.addEventListener("click", onClick);
    document.addEventListener("keydown", onKey);
    document.addEventListener("visibilitychange", onVisibility);
    window.addEventListener("pagehide", onPageHide);
    open = { root, close };
    start();
  };

  window.FridgiHW = HW;
})();
