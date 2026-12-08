(() => {
  const CAT_URLS = ["hatula.png", "hatula2.webp", "hatula3.webp"].map((f) =>
    chrome.runtime.getURL(f),
  );
  const CAT_SIZE = 450; // square box; rotation around center is symmetric.

  // Preload so the first peek doesn't wait on disk.
  for (const url of CAT_URLS) new Image().src = url;

  const MIN_DELAY_MS = 16 * 60_000; // ~20 min between peeks
  const MAX_DELAY_MS = 24 * 60_000;
  const SLIDE_IN_MS = 1800; // slow slide
  const SLIDE_OUT_MS = 1800;
  const PAUSE_RANGE = [2200, 4500];
  const VISIBLE_FRAC = 0.8; // 80% of the image ends up inside the viewport
  const OFFSCREEN_MARGIN = 10;

  const rand = (a, b) => a + Math.random() * (b - a);
  const choice = (arr) => arr[Math.floor(Math.random() * arr.length)];

  function poseTransform(p) {
    return `translate(${p.x}px, ${p.y}px) rotate(${p.rot}deg)`;
  }

  // For each side, choose a base rotation so the cat's ears point INTO the
  // viewport. The slide is a pure translation along the image's local y-axis
  // (no rotation change) — ears lead, chin trails — from fully off-screen to
  // VISIBLE_FRAC inside the viewport.
  function pickPeek() {
    const vw = Math.max(window.innerWidth, 320);
    const vh = Math.max(window.innerHeight, 200);

    const side = choice(["bottom", "top", "left", "right"]);
    const baseRot = { bottom: 0, top: 180, left: 90, right: -90 }[side];

    let rest;
    if (side === "bottom") {
      rest = {
        x: rand(20, vw - CAT_SIZE - 20),
        y: vh - CAT_SIZE * VISIBLE_FRAC,
        rot: baseRot,
      };
    } else if (side === "top") {
      rest = {
        x: rand(20, vw - CAT_SIZE - 20),
        y: -CAT_SIZE * (1 - VISIBLE_FRAC),
        rot: baseRot,
      };
    } else if (side === "left") {
      rest = {
        x: -CAT_SIZE * (1 - VISIBLE_FRAC),
        y: rand(20, vh - CAT_SIZE - 20),
        rot: baseRot,
      };
    } else {
      rest = {
        x: vw - CAT_SIZE * VISIBLE_FRAC,
        y: rand(20, vh - CAT_SIZE - 20),
        rot: baseRot,
      };
    }

    // Same rotation off-screen; the slide is pure translation along image-y.
    const off = { x: rest.x, y: rest.y, rot: rest.rot };
    if (side === "bottom") off.y = vh + OFFSCREEN_MARGIN;
    else if (side === "top") off.y = -CAT_SIZE - OFFSCREEN_MARGIN;
    else if (side === "left") off.x = -CAT_SIZE - OFFSCREEN_MARGIN;
    else off.x = vw + OFFSCREEN_MARGIN;

    return { rest, off };
  }

  function summon() {
    if (document.hidden) return;

    const el = document.createElement("img");
    el.src = choice(CAT_URLS);
    el.alt = "";
    el.draggable = false;
    el.className = "intruder-cat";

    const { rest, off } = pickPeek();

    el.style.transition = "none";
    el.style.transform = poseTransform(off);
    document.documentElement.appendChild(el);

    // Force the initial off-screen pose to commit, then animate in.
    void el.offsetWidth;

    let outTimer;

    requestAnimationFrame(() => {
      el.style.transition = `transform ${SLIDE_IN_MS}ms cubic-bezier(0.22, 0.9, 0.32, 1)`;
      el.style.transform = poseTransform(rest);

      const pauseMs = rand(PAUSE_RANGE[0], PAUSE_RANGE[1]);
      outTimer = setTimeout(() => {
        el.style.transition = `transform ${SLIDE_OUT_MS}ms cubic-bezier(0.55, 0, 0.78, 0.2)`;
        el.style.transform = poseTransform(off);
        setTimeout(() => el.remove(), SLIDE_OUT_MS + 60);
      }, SLIDE_IN_MS + pauseMs);
    });

    el.addEventListener("click", () => {
      clearTimeout(outTimer);
      el.style.transition = `transform ${Math.round(SLIDE_OUT_MS * 0.6)}ms ease-in, opacity 220ms ease`;
      el.style.transform = poseTransform(off);
      el.style.opacity = "0";
      setTimeout(() => el.remove(), SLIDE_OUT_MS);
    });
  }

  function loop() {
    setTimeout(
      () => {
        summon();
        loop();
      },
      rand(MIN_DELAY_MS, MAX_DELAY_MS),
    );
  }

  // First peek follows the same ~20-min cadence as subsequent ones.
  loop();

  chrome.runtime.onMessage.addListener((msg) => {
    if (msg && msg.type === "summon-cat") summon();
  });
})();
