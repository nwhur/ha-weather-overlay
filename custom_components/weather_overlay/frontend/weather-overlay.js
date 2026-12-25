/**
 * Home Assistant Full-Screen Dynamic Weather & Seasonal Overlay (v2.0.0-beta.1)
 *
 * Primary entity: `sensor.weather_overlay_active_effect`
 * Fallbacks:      `select.weather_overlay_effect` -> `sensor.weather_overlay_effect`
 * Live sliders:   `number.weather_overlay_density` (0.3..2.0)
 *                 `number.weather_overlay_speed`   (0.4..2.0)
 *                 `number.weather_overlay_opacity` (0.2..1.0)
 *
 * Supported effects (22):
 *   off, windy, clear_night, sunny,
 *   snow, snow_windy, sleet, sleet_windy,
 *   rain, rain_windy, pouring, pouring_windy,
 *   thunderstorm, thunderstorm_windy, lightning, lightning_windy,
 *   fog, fog_windy, hail, hail_windy,
 *   cherry_blossom, cherry_blossom_windy
 */
(() => {
  if (window.__haWeatherOverlayLoaded) return;
  window.__haWeatherOverlayLoaded = true;

  const ENTITY_CANDIDATES = [
    'sensor.weather_overlay_active_effect',
    'select.weather_overlay_effect',
    'sensor.weather_overlay_effect',
  ];
  const DENSITY_ENTITY = 'number.weather_overlay_density';
  const SPEED_ENTITY = 'number.weather_overlay_speed';
  const OPACITY_ENTITY = 'number.weather_overlay_opacity';

  const POLL_INTERVAL_MS = 1000;
  const FADE_MS = 700;

  const BASE_EFFECTS = new Set([
    'snow',
    'sleet',
    'rain',
    'pouring',
    'thunderstorm',
    'lightning',
    'fog',
    'hail',
    'cherry_blossom',
    'clear_night',
    'sunny',
  ]);
  const WINDY_BASE_EFFECTS = new Set([
    'snow',
    'sleet',
    'rain',
    'pouring',
    'thunderstorm',
    'lightning',
    'fog',
    'hail',
    'cherry_blossom',
  ]);

  const PETAL_COLORS_DARK = [
    [255, 209, 220],
    [255, 183, 197],
    [255, 228, 236],
    [249, 198, 212],
  ];
  const PETAL_COLORS_LIGHT = [
    [247, 168, 184],
    [244, 151, 172],
    [251, 196, 209],
    [238, 160, 178],
  ];

  function parseEffect(raw) {
    if (typeof raw !== 'string') return { key: 'off', base: 'off', windy: false };
    const s = raw.trim();
    if (!s || s === 'off' || s === 'unknown' || s === 'unavailable') {
      return { key: 'off', base: 'off', windy: false };
    }
    if (s === 'windy') return { key: 'windy', base: 'windy', windy: true };
    if (s.endsWith('_windy')) {
      const base = s.slice(0, -6);
      if (WINDY_BASE_EFFECTS.has(base)) {
        return { key: s, base, windy: true };
      }
      return { key: 'off', base: 'off', windy: false };
    }
    if (BASE_EFFECTS.has(s)) {
      return { key: s, base: s, windy: false };
    }
    return { key: 'off', base: 'off', windy: false };
  }

  function normalizeList(val) {
    if (Array.isArray(val)) {
      return val.map((v) => String(v).trim()).filter(Boolean);
    }
    if (typeof val === 'string' && val.trim()) {
      return val.split(',').map((v) => v.trim()).filter(Boolean);
    }
    return [];
  }

  function normalizeDashboardList(val) {
    return normalizeList(val)
      .map((s) => s.replace(/^\/+|\/+$/g, '').toLowerCase())
      .filter(Boolean);
  }

  function currentDashboardSegment() {
    const pathname = (window.location.pathname || '/').toLowerCase();
    const trimmed = pathname.replace(/^\/+|\/+$/g, '');
    if (!trimmed) return { full: 'lovelace', first: 'lovelace' };
    return { full: trimmed, first: trimmed.split('/')[0] };
  }

  function matchesDashboard(pattern, seg) {
    return (
      seg.first === pattern ||
      seg.full === pattern ||
      seg.full.startsWith(`${pattern}/`)
    );
  }

  function readNumeric(states, eid, attrFallback, defaultVal, minV, maxV) {
    const st = states && states[eid];
    if (st && st.state !== 'unknown' && st.state !== 'unavailable' && st.state !== '') {
      const n = parseFloat(st.state);
      if (Number.isFinite(n)) return clamp(n, minV, maxV);
    }
    if (attrFallback !== undefined && attrFallback !== null && attrFallback !== '') {
      const n = parseFloat(attrFallback);
      if (Number.isFinite(n)) return clamp(n, minV, maxV);
    }
    return defaultVal;
  }

  const reducedMotionQuery = window.matchMedia
    ? window.matchMedia('(prefers-reduced-motion: reduce)')
    : { matches: false };

  const coarsePointerQuery = window.matchMedia
    ? window.matchMedia('(pointer: coarse)')
    : { matches: false };

  let canvas = null;
  let ctx = null;
  let width = 0;
  let height = 0;
  let dpr = 1;

  let currentEffect = 'off';
  let currentBase = 'off';
  let currentWindy = false;
  let currentDensity = 1.0;
  let currentSpeed = 1.0;
  let currentOpacity = 1.0;
  let currentRespectReducedMotion = true;
  let currentFilteredOut = false;
  let currentFilterReason = null;
  let darkMode = true;
  let rafId = null;
  let lastTs = 0;
  let hideTimer = null;
  let elapsed = 0;

  let particles = [];
  let splashes = [];
  let fogBanks = [];
  let windRibbons = [];
  let windSpecks = [];
  let stars = [];
  let shootingStar = null;
  let nextShootingStarAt = 0;
  let lightningBolt = null;
  let flashAlpha = 0;
  let nextLightningAt = 0;

  const rand = (min, max) => min + Math.random() * (max - min);
  const clamp = (v, lo, hi) => (v < lo ? lo : v > hi ? hi : v);

  function ensureCanvas() {
    if (canvas && canvas.isConnected) return canvas;
    if (!document.body) return null;
    canvas = document.getElementById('ha-weather-overlay-canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.id = 'ha-weather-overlay-canvas';
      canvas.setAttribute('aria-hidden', 'true');
      Object.assign(canvas.style, {
        position: 'fixed',
        inset: '0',
        width: '100vw',
        height: '100vh',
        pointerEvents: 'none',
        zIndex: '9999',
        opacity: '0',
        display: 'none',
        transition: `opacity ${FADE_MS}ms ease`,
      });
      document.body.appendChild(canvas);
    }
    ctx = canvas.getContext('2d');
    resize();
    return canvas;
  }

  function resize() {
    if (!canvas || !ctx) return;
    dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth || document.documentElement.clientWidth || 1280;
    height = window.innerHeight || document.documentElement.clientHeight || 720;
    canvas.width = Math.round(width * dpr);
    canvas.height = Math.round(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }

  function detectDarkMode(hass) {
    if (hass && hass.themes && typeof hass.themes.darkMode === 'boolean') {
      return hass.themes.darkMode;
    }
    const bg =
      (document.body && getComputedStyle(document.body).backgroundColor) ||
      (document.documentElement && getComputedStyle(document.documentElement).backgroundColor) ||
      '';
    const m = bg.match(/rgba?\((\d+),\s*(\d+),\s*(\d+)(?:,\s*([\d.]+))?\)/);
    if (m) {
      const a = m[4] !== undefined ? parseFloat(m[4]) : 1;
      if (a > 0.05) {
        const lum = 0.2126 * Number(m[1]) + 0.7152 * Number(m[2]) + 0.0722 * Number(m[3]);
        return lum < 140;
      }
    }
    return window.matchMedia
      ? window.matchMedia('(prefers-color-scheme: dark)').matches
      : true;
  }

  function isReducedMotionActive() {
    return currentRespectReducedMotion && reducedMotionQuery.matches;
  }

  function motionScale() {
    return currentSpeed * (isReducedMotionActive() ? 0.45 : 1);
  }

  function countScale() {
    const areaFactor = clamp((width * height) / (1280 * 720), 0.55, 1.5);
    return areaFactor * currentDensity * (isReducedMotionActive() ? 0.45 : 1);
  }

  function evaluateFilters(hass, attrs) {
    const allowedUsers = normalizeList(attrs.allowed_users);
    if (allowedUsers.length > 0) {
      const user = hass && hass.user;
      const ok =
        user &&
        (allowedUsers.includes(String(user.id || '')) ||
          (user.name && allowedUsers.includes(String(user.name))));
      if (!ok) return 'user_not_allowed';
    }

    const seg = currentDashboardSegment();
    const excluded = normalizeDashboardList(attrs.excluded_dashboards);
    if (excluded.some((p) => matchesDashboard(p, seg))) {
      return 'dashboard_excluded';
    }

    const allowedDash = normalizeDashboardList(attrs.allowed_dashboards);
    if (allowedDash.length > 0 && !allowedDash.some((p) => matchesDashboard(p, seg))) {
      return 'dashboard_not_allowed';
    }

    if (attrs.disable_on_mobile === true) {
      const isNarrow = (window.innerWidth || 1280) < 768;
      if (isNarrow || coarsePointerQuery.matches) {
        return 'mobile_disabled';
      }
    }

    return null;
  }

  // ---- Effect Initializers ----

  function makeSnowflake(randomPos, windy) {
    const depth = Math.random();
    let x;
    let y;
    if (randomPos) {
      x = windy ? rand(-width * 0.35, width + 10) : rand(-20, width + 20);
      y = rand(-height * 0.1, height + 10);
    } else if (windy) {
      if (Math.random() < 0.55) {
        x = rand(-40, -6);
        y = rand(-20, height * 0.85);
      } else {
        x = rand(-width * 0.2, width);
        y = rand(-40, -6);
      }
    } else {
      x = rand(-20, width + 20);
      y = rand(-40, -6);
    }
    return {
      kind: 'snow',
      x,
      y,
      r: 1.4 + depth * 3.8,
      vy: windy ? 42 + depth * 72 : 22 + depth * 52,
      vx: windy ? rand(190, 340) * (0.75 + depth * 0.4) : rand(-10, 10),
      swayAmp: windy ? 38 + depth * 52 : 12 + depth * 28,
      swayFreq: windy ? rand(1.4, 2.8) : rand(0.5, 1.4),
      phase: rand(0, Math.PI * 2),
      alpha: 0.35 + depth * 0.55,
    };
  }

  function makeBlossomPetal(randomPos, windy) {
    const depth = Math.random();
    let x;
    let y;
    if (randomPos) {
      x = windy ? rand(-width * 0.35, width + 10) : rand(-20, width + 20);
      y = rand(-height * 0.1, height + 10);
    } else if (windy) {
      if (Math.random() < 0.58) {
        x = rand(-40, -8);
        y = rand(-20, height * 0.85);
      } else {
        x = rand(-width * 0.2, width);
        y = rand(-40, -8);
      }
    } else {
      x = rand(-20, width + 20);
      y = rand(-40, -8);
    }
    return {
      kind: 'petal',
      x,
      y,
      size: 5.5 + depth * 6.5,
      vy: windy ? 52 + depth * 68 : 26 + depth * 42,
      vx: windy ? rand(180, 330) * (0.75 + depth * 0.4) : rand(-14, 26),
      swayAmp: windy ? 34 + depth * 44 : 20 + depth * 32,
      swayFreq: windy ? rand(1.4, 2.5) : rand(0.6, 1.3),
      phase: rand(0, Math.PI * 2),
      rot: rand(0, Math.PI * 2),
      rotSpeed: rand(-2.2, 2.2) * (windy ? 1.8 : 1),
      tilt: rand(0, Math.PI * 2),
      tiltSpeed: rand(1.2, 2.6) * (windy ? 1.5 : 1),
      colorIdx: Math.floor(Math.random() * 4),
      alpha: 0.58 + depth * 0.36,
    };
  }

  function makeRaindrop(randomPos, heavy, windy) {
    const depth = Math.random();
    const len = heavy
      ? (windy ? 26 + depth * 30 : 20 + depth * 26)
      : (windy ? 16 + depth * 22 : 12 + depth * 18);
    const baseSpeed = heavy ? 780 + depth * 420 : 480 + depth * 280;
    const speed = windy ? baseSpeed * 1.18 : baseSpeed;
    const slope = windy ? (heavy ? 0.56 : 0.46) : (heavy ? 0.16 : 0.2);

    let x;
    let y;
    if (randomPos) {
      x = windy ? rand(-width * 0.45, width + 60) : rand(-80, width + 80);
      y = rand(-height * 0.15, height);
    } else if (windy) {
      if (Math.random() < 0.38) {
        x = rand(-70, -8);
        y = rand(-30, height * 0.85);
      } else {
        x = rand(-width * 0.45, width + 20);
        y = rand(-90, -10);
      }
    } else {
      x = rand(-80, width + 80);
      y = rand(-90, -10);
    }

    return {
      kind: 'rain',
      heavy,
      x,
      y,
      len,
      vy: speed,
      vx: speed * slope,
      w: heavy ? 1.0 + depth * 1.1 : 0.8 + depth * 0.7,
      alpha: heavy ? 0.24 + depth * 0.36 : 0.18 + depth * 0.28,
    };
  }

  function makeHailstone(randomPos, windy) {
    const depth = Math.random();
    const speed = (windy ? 820 : 720) + depth * 360;
    const slope = windy ? 0.42 : 0.14;
    let x;
    let y;
    if (randomPos) {
      x = windy ? rand(-width * 0.35, width + 40) : rand(-40, width + 40);
      y = rand(-height * 0.1, height);
    } else if (windy) {
      if (Math.random() < 0.35) {
        x = rand(-40, -6);
        y = rand(-20, height * 0.85);
      } else {
        x = rand(-width * 0.3, width + 20);
        y = rand(-60, -10);
      }
    } else {
      x = rand(-40, width + 40);
      y = rand(-60, -10);
    }
    return {
      kind: 'hail',
      x,
      y,
      r: 2.0 + depth * 2.6,
      vy: speed,
      vx: speed * slope,
      bounced: false,
      alpha: 0.55 + depth * 0.35,
    };
  }

  function makeFogBank(i, total, windy) {
    return {
      x: (i / total) * (width + 600) - 300,
      y: rand(height * 0.18, height * 0.88),
      rx: rand(width * 0.32, width * 0.52),
      ry: rand(height * 0.16, height * 0.28),
      vx: windy ? rand(35, 65) : (i % 2 === 0 ? 1 : -1) * rand(10, 22),
      alpha: rand(0.08, 0.14),
      phase: rand(0, Math.PI * 2),
    };
  }

  function makeWindRibbon(subtle) {
    return {
      x: rand(-width * 0.6, width),
      y: rand(0.08, 0.92) * height,
      len: rand(160, 360),
      vx: rand(260, 520),
      amp: rand(8, 22),
      freq: rand(0.014, 0.026),
      phase: rand(0, Math.PI * 2),
      alpha: subtle ? rand(0.07, 0.16) : rand(0.09, 0.22),
      w: rand(1.0, subtle ? 1.8 : 2.1),
    };
  }

  function makeWindSpeck(randomX) {
    return {
      x: randomX ? rand(0, width) : rand(-40, -5),
      y: rand(0, height),
      vx: rand(340, 680),
      vy: rand(-25, 45),
      r: rand(0.9, 2.0),
      alpha: rand(0.18, 0.42),
    };
  }

  function makeStar() {
    return {
      x: rand(0, width),
      y: rand(0, height * 0.35),
      r: rand(0.6, 1.9),
      baseAlpha: rand(0.28, 0.85),
      freq: rand(0.6, 2.2),
      phase: rand(0, Math.PI * 2),
    };
  }

  function initEffect(base, windy) {
    particles = [];
    splashes = [];
    fogBanks = [];
    windRibbons = [];
    windSpecks = [];
    stars = [];
    shootingStar = null;
    lightningBolt = null;
    flashAlpha = 0;

    const cs = countScale();

    if (base === 'snow') {
      const n = Math.max(10, Math.round((windy ? 88 : 75) * cs));
      for (let i = 0; i < n; i++) particles.push(makeSnowflake(true, windy));
    } else if (base === 'cherry_blossom') {
      const n = Math.max(8, Math.round((windy ? 68 : 48) * cs));
      for (let i = 0; i < n; i++) particles.push(makeBlossomPetal(true, windy));
    } else if (base === 'sleet') {
      const nSnow = Math.max(8, Math.round((windy ? 48 : 42) * cs));
      const nRain = Math.max(8, Math.round((windy ? 42 : 36) * cs));
      for (let i = 0; i < nSnow; i++) particles.push(makeSnowflake(true, windy));
      for (let i = 0; i < nRain; i++) particles.push(makeRaindrop(true, false, windy));
    } else if (base === 'rain') {
      const n = Math.max(14, Math.round((windy ? 105 : 90) * cs));
      for (let i = 0; i < n; i++) particles.push(makeRaindrop(true, false, windy));
    } else if (base === 'pouring' || base === 'thunderstorm') {
      const n = Math.max(24, Math.round((windy ? 190 : 170) * cs));
      for (let i = 0; i < n; i++) particles.push(makeRaindrop(true, true, windy));
      if (base === 'thunderstorm') {
        nextLightningAt = elapsed + rand(2.2, 4.2);
      }
    } else if (base === 'lightning') {
      nextLightningAt = elapsed + rand(2.0, 4.0);
    } else if (base === 'fog') {
      const total = 4;
      for (let i = 0; i < total; i++) fogBanks.push(makeFogBank(i, total, windy));
    } else if (base === 'hail') {
      const n = Math.max(12, Math.round((windy ? 80 : 70) * cs));
      for (let i = 0; i < n; i++) particles.push(makeHailstone(true, windy));
    } else if (base === 'clear_night') {
      const n = Math.max(12, Math.round(64 * cs));
      for (let i = 0; i < n; i++) stars.push(makeStar());
      nextShootingStarAt = elapsed + rand(4.0, 8.0);
    }

    if (windy) {
      const subtle = base !== 'windy';
      const nRib = Math.max(3, Math.round((subtle ? 8 : 12) * cs));
      const nSp = Math.max(5, Math.round((subtle ? 18 : 28) * cs));
      for (let i = 0; i < nRib; i++) windRibbons.push(makeWindRibbon(subtle));
      for (let i = 0; i < nSp; i++) windSpecks.push(makeWindSpeck(true));
    }
  }

  // ---- Lightning Generator ----

  function spawnLightning() {
    const startX = rand(width * 0.14, width * 0.86);
    const maxY = height * rand(0.42, 0.65);
    const segments = [];

    function branch(x, y, angle, length, depth, w) {
      if (depth > 3 || y > maxY + 80) return;
      const steps = depth === 0 ? 10 : 5;
      let cx = x;
      let cy = y;
      for (let i = 0; i < steps; i++) {
        const segLen = length / steps;
        const nx = cx + Math.sin(angle) * segLen + rand(-22, 22) * (depth === 0 ? 1 : 0.65);
        const ny = cy + Math.cos(angle) * segLen + rand(0, 10);
        segments.push({ x1: cx, y1: cy, x2: nx, y2: ny, w });
        if (depth < 2 && Math.random() < (depth === 0 ? 0.34 : 0.25)) {
          branch(nx, ny, angle + rand(-0.7, 0.7), length * rand(0.4, 0.65), depth + 1, w * 0.55);
        }
        cx = nx;
        cy = ny;
        if (cy >= maxY && depth === 0) break;
      }
    }

    branch(startX, -10, rand(-0.18, 0.18), maxY + 10, 0, 2.8);
    lightningBolt = { segments, life: 0.42, maxLife: 0.42, originX: startX };
    const maxFlash = isReducedMotionActive() ? 0.08 : 0.22;
    flashAlpha = rand(maxFlash * 0.65, maxFlash);
    nextLightningAt = elapsed + rand(7.0, 15.0);
  }

  // ---- Renderers ----

  function drawSnowflake(p) {
    ctx.save();
    const rOuter = p.r * 1.9;
    const grad = ctx.createRadialGradient(p.x, p.y, 0, p.x, p.y, rOuter);
    if (darkMode) {
      grad.addColorStop(0, `rgba(255, 255, 255, ${p.alpha})`);
      grad.addColorStop(0.45, `rgba(225, 240, 255, ${p.alpha * 0.65})`);
      grad.addColorStop(1, 'rgba(225, 240, 255, 0)');
    } else {
      grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, p.alpha + 0.18)})`);
      grad.addColorStop(0.42, `rgba(175, 205, 232, ${p.alpha * 0.62})`);
      grad.addColorStop(1, 'rgba(130, 170, 210, 0)');
    }
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.arc(p.x, p.y, rOuter, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function stepSnow(dt, ms, windy) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.kind !== 'snow') continue;
      p.y += p.vy * dt * ms;
      p.x += (p.vx + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp) * dt * ms;
      if (p.y > height + 20 || (windy && p.x > width + 35)) {
        particles[i] = makeSnowflake(false, windy);
        continue;
      }
      if (!windy) {
        if (p.x < -30) p.x = width + 20;
        else if (p.x > width + 30) p.x = -20;
      }
      drawSnowflake(p);
    }
  }

  function drawBlossomPetal(p) {
    const palette = darkMode ? PETAL_COLORS_DARK : PETAL_COLORS_LIGHT;
    const rgb = palette[p.colorIdx] || palette[0];
    const s = p.size;
    const scaleY = 0.24 + 0.76 * Math.abs(Math.cos(p.tilt));

    ctx.save();
    ctx.translate(p.x, p.y);
    ctx.rotate(p.rot);
    ctx.scale(1, scaleY);

    const grad = ctx.createRadialGradient(0, s * 0.25, s * 0.05, 0, -s * 0.1, s * 0.9);
    grad.addColorStop(0, `rgba(255, 245, 248, ${Math.min(1, p.alpha + 0.1)})`);
    grad.addColorStop(0.55, `rgba(${rgb[0]}, ${rgb[1]}, ${rgb[2]}, ${p.alpha})`);
    grad.addColorStop(1, `rgba(${Math.max(0, rgb[0] - 18)}, ${Math.max(0, rgb[1] - 28)}, ${Math.max(0, rgb[2] - 20)}, ${p.alpha * 0.85})`);

    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.moveTo(0, s * 0.65);
    ctx.bezierCurveTo(-s * 0.72, s * 0.2, -s * 0.62, -s * 0.52, -s * 0.18, -s * 0.68);
    ctx.lineTo(0, -s * 0.44);
    ctx.lineTo(s * 0.18, -s * 0.68);
    ctx.bezierCurveTo(s * 0.62, -s * 0.52, s * 0.72, s * 0.2, 0, s * 0.65);
    ctx.closePath();
    ctx.fill();
    ctx.restore();
  }

  function stepCherryBlossom(dt, ms, windy) {
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.kind !== 'petal') continue;
      p.y += p.vy * dt * ms;
      p.x += (p.vx + Math.sin(elapsed * p.swayFreq + p.phase) * p.swayAmp) * dt * ms;
      p.rot += p.rotSpeed * dt * ms;
      p.tilt += p.tiltSpeed * dt * ms;

      if (p.y > height + 24 || (windy && p.x > width + 40)) {
        particles[i] = makeBlossomPetal(false, windy);
        continue;
      }
      if (!windy) {
        if (p.x < -30) p.x = width + 20;
        else if (p.x > width + 30) p.x = -20;
      }
      drawBlossomPetal(p);
    }
  }

  function stepRain(dt, ms, heavy, windy) {
    const streakColor = darkMode ? '190, 218, 250' : '90, 130, 175';
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.kind !== 'rain') continue;
      p.x += p.vx * dt * ms;
      p.y += p.vy * dt * ms;

      const tailX = p.x - (p.vx / p.vy) * p.len;
      const tailY = p.y - p.len;

      ctx.strokeStyle = `rgba(${streakColor}, ${p.alpha})`;
      ctx.lineWidth = p.w;
      ctx.beginPath();
      ctx.moveTo(tailX, tailY);
      ctx.lineTo(p.x, p.y);
      ctx.stroke();

      if (p.y > height - 2) {
        const splashChance = heavy ? 0.52 : 0.28;
        if (Math.random() < splashChance && splashes.length < (heavy ? 50 : 28)) {
          splashes.push({
            x: clamp(p.x, 4, width - 4),
            y: height - rand(2, 10),
            r: rand(1.5, heavy ? 3.5 : 2.5),
            life: heavy ? 0.24 : 0.2,
            maxLife: heavy ? 0.24 : 0.2,
          });
        }
        particles[i] = makeRaindrop(false, heavy, windy);
      } else if (p.x > width + 100) {
        particles[i] = makeRaindrop(false, heavy, windy);
      }
    }

    for (let i = splashes.length - 1; i >= 0; i--) {
      const s = splashes[i];
      s.life -= dt;
      if (s.life <= 0) {
        splashes.splice(i, 1);
        continue;
      }
      const prog = 1 - s.life / s.maxLife;
      const a = (1 - prog) * (darkMode ? 0.36 : 0.3);
      ctx.strokeStyle = `rgba(${streakColor}, ${a})`;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(s.x, s.y, s.r * (0.8 + prog * 2.2), s.r * (0.3 + prog * 0.6), 0, 0, Math.PI * 2);
      ctx.stroke();
    }

    if (heavy) {
      const mistH = Math.min(130, height * 0.2);
      const grad = ctx.createLinearGradient(0, height - mistH, 0, height);
      if (darkMode) {
        grad.addColorStop(0, 'rgba(140, 175, 215, 0)');
        grad.addColorStop(1, 'rgba(140, 175, 215, 0.12)');
      } else {
        grad.addColorStop(0, 'rgba(120, 148, 178, 0)');
        grad.addColorStop(1, 'rgba(120, 148, 178, 0.14)');
      }
      ctx.fillStyle = grad;
      ctx.fillRect(0, height - mistH, width, mistH);
    }
    ctx.restore();
  }

  function stepLightning(dt) {
    if (elapsed >= nextLightningAt && !lightningBolt) spawnLightning();

    if (flashAlpha > 0.002) {
      ctx.save();
      const tint = darkMode ? '220, 232, 255' : '255, 255, 255';
      ctx.fillStyle = `rgba(${tint}, ${flashAlpha})`;
      ctx.fillRect(0, 0, width, height);
      ctx.restore();
      flashAlpha *= Math.pow(0.03, dt);
    } else {
      flashAlpha = 0;
    }

    if (lightningBolt) {
      lightningBolt.life -= dt;
      if (lightningBolt.life <= 0) {
        lightningBolt = null;
        return;
      }
      const ratio = lightningBolt.life / lightningBolt.maxLife;
      const flicker = ratio > 0.65 && Math.random() < 0.25 ? 0.35 : 1;
      const a = Math.min(1, ratio * 1.2) * flicker;

      ctx.save();
      const glow = ctx.createRadialGradient(
        lightningBolt.originX, 0, 0,
        lightningBolt.originX, 0, Math.max(width * 0.32, 240)
      );
      glow.addColorStop(0, `rgba(210, 228, 255, ${a * (darkMode ? 0.3 : 0.22)})`);
      glow.addColorStop(1, 'rgba(210, 228, 255, 0)');
      ctx.fillStyle = glow;
      ctx.fillRect(0, 0, width, height * 0.7);

      ctx.lineCap = 'round';
      ctx.lineJoin = 'round';
      ctx.strokeStyle = darkMode
        ? `rgba(170, 210, 255, ${a * 0.55})`
        : `rgba(110, 155, 225, ${a * 0.55})`;
      ctx.beginPath();
      for (const seg of lightningBolt.segments) {
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
      }
      ctx.lineWidth = 6;
      ctx.stroke();

      for (const seg of lightningBolt.segments) {
        ctx.strokeStyle = `rgba(248, 252, 255, ${a * 0.95})`;
        ctx.lineWidth = seg.w;
        ctx.beginPath();
        ctx.moveTo(seg.x1, seg.y1);
        ctx.lineTo(seg.x2, seg.y2);
        ctx.stroke();
      }
      ctx.restore();
    }
  }

  function stepFog(dt, ms) {
    ctx.save();
    const rgb = darkMode ? '210, 222, 236' : '165, 178, 194';
    for (let i = 0; i < fogBanks.length; i++) {
      const f = fogBanks[i];
      f.x += f.vx * dt * ms;
      const bobY = f.y + Math.sin(elapsed * 0.18 + f.phase) * 18;
      if (f.vx > 0 && f.x - f.rx > width) f.x = -f.rx;
      else if (f.vx < 0 && f.x + f.rx < 0) f.x = width + f.rx;

      ctx.save();
      ctx.translate(f.x, bobY);
      ctx.scale(1, f.ry / f.rx);
      const grad = ctx.createRadialGradient(0, 0, 0, 0, 0, f.rx);
      grad.addColorStop(0, `rgba(${rgb}, ${f.alpha})`);
      grad.addColorStop(0.55, `rgba(${rgb}, ${f.alpha * 0.5})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(0, 0, f.rx, 0, Math.PI * 2);
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  function stepHail(dt, ms, windy) {
    ctx.save();
    for (let i = 0; i < particles.length; i++) {
      const p = particles[i];
      if (p.kind !== 'hail') continue;
      if (p.bounced) p.vy += 1200 * dt;
      p.x += p.vx * dt * ms;
      p.y += p.vy * dt * ms;

      if (!p.bounced && p.y >= height - p.r - 1) {
        p.y = height - p.r - 1;
        p.bounced = true;
        p.vy = -rand(160, 280);
        p.vx = windy ? rand(10, 170) : rand(-90, 90);
        p.alpha *= 0.72;
      } else if (p.bounced && (p.y > height + 10 || p.alpha < 0.08)) {
        particles[i] = makeHailstone(false, windy);
        continue;
      } else if (p.x > width + 50 || p.x < -50) {
        particles[i] = makeHailstone(false, windy);
        continue;
      }

      if (!p.bounced) {
        ctx.strokeStyle = darkMode
          ? `rgba(215, 236, 255, ${p.alpha * 0.35})`
          : `rgba(130, 165, 200, ${p.alpha * 0.32})`;
        ctx.lineWidth = Math.max(1, p.r * 0.7);
        ctx.beginPath();
        ctx.moveTo(p.x - p.vx * 0.02, p.y - p.vy * 0.02);
        ctx.lineTo(p.x, p.y);
        ctx.stroke();
      }

      const grad = ctx.createRadialGradient(p.x - p.r * 0.25, p.y - p.r * 0.25, 0, p.x, p.y, p.r * 1.15);
      if (darkMode) {
        grad.addColorStop(0, `rgba(255, 255, 255, ${p.alpha})`);
        grad.addColorStop(0.65, `rgba(195, 226, 250, ${p.alpha * 0.85})`);
        grad.addColorStop(1, 'rgba(180, 215, 245, 0)');
      } else {
        grad.addColorStop(0, `rgba(255, 255, 255, ${Math.min(1, p.alpha + 0.15)})`);
        grad.addColorStop(0.65, `rgba(135, 175, 210, ${p.alpha * 0.8})`);
        grad.addColorStop(1, 'rgba(110, 150, 190, 0)');
      }
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r * 1.15, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function stepWindy(dt, ms, subtle) {
    const rgb = darkMode ? '215, 232, 248' : '120, 145, 170';
    ctx.save();
    ctx.lineCap = 'round';
    for (let i = 0; i < windRibbons.length; i++) {
      const r = windRibbons[i];
      r.x += r.vx * dt * ms;
      if (r.x - r.len > width + 60) {
        windRibbons[i] = makeWindRibbon(subtle);
        windRibbons[i].x = -rand(160, 420);
        continue;
      }

      const grad = ctx.createLinearGradient(r.x - r.len, r.y, r.x, r.y);
      grad.addColorStop(0, `rgba(${rgb}, 0)`);
      grad.addColorStop(0.5, `rgba(${rgb}, ${r.alpha})`);
      grad.addColorStop(1, `rgba(${rgb}, 0)`);
      ctx.strokeStyle = grad;
      ctx.lineWidth = r.w;

      ctx.beginPath();
      const segs = 12;
      for (let s = 0; s <= segs; s++) {
        const px = r.x - r.len + (r.len * s) / segs;
        const py = r.y + Math.sin(px * r.freq + r.phase + elapsed * 1.6) * r.amp;
        if (s === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      }
      ctx.stroke();
    }

    for (let i = 0; i < windSpecks.length; i++) {
      const p = windSpecks[i];
      p.x += p.vx * dt * ms;
      p.y += (p.vy + Math.sin(elapsed * 3 + i) * 20) * dt * ms;
      if (p.x > width + 30 || p.y < -20 || p.y > height + 20) {
        windSpecks[i] = makeWindSpeck(false);
        continue;
      }
      ctx.fillStyle = `rgba(${rgb}, ${subtle ? p.alpha * 0.75 : p.alpha})`;
      ctx.beginPath();
      ctx.arc(p.x, p.y, p.r, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  }

  function stepClearNight(dt, ms) {
    ctx.save();
    const starRgb = darkMode ? '240, 245, 255' : '90, 115, 165';
    for (const st of stars) {
      const tw = 0.5 + 0.5 * Math.sin(elapsed * st.freq + st.phase);
      const a = st.baseAlpha * (0.45 + 0.55 * tw) * (darkMode ? 1 : 0.45);
      ctx.fillStyle = `rgba(${starRgb}, ${a})`;
      ctx.beginPath();
      ctx.arc(st.x, st.y, st.r, 0, Math.PI * 2);
      ctx.fill();
    }

    if (!isReducedMotionActive() && elapsed >= nextShootingStarAt && !shootingStar) {
      shootingStar = {
        x: rand(width * 0.15, width * 0.85),
        y: rand(height * 0.02, height * 0.18),
        vx: rand(260, 420) * (Math.random() < 0.5 ? 1 : -1),
        vy: rand(120, 200),
        life: 0.9,
        maxLife: 0.9,
      };
      nextShootingStarAt = elapsed + rand(18, 32);
    }

    if (shootingStar) {
      shootingStar.life -= dt;
      shootingStar.x += shootingStar.vx * dt * ms;
      shootingStar.y += shootingStar.vy * dt * ms;
      if (shootingStar.life <= 0) {
        shootingStar = null;
      } else {
        const a = Math.sin((shootingStar.life / shootingStar.maxLife) * Math.PI) * (darkMode ? 0.85 : 0.45);
        const tailX = shootingStar.x - shootingStar.vx * 0.22;
        const tailY = shootingStar.y - shootingStar.vy * 0.22;
        const grad = ctx.createLinearGradient(tailX, tailY, shootingStar.x, shootingStar.y);
        grad.addColorStop(0, `rgba(${starRgb}, 0)`);
        grad.addColorStop(1, `rgba(${starRgb}, ${a})`);
        ctx.strokeStyle = grad;
        ctx.lineWidth = 1.6;
        ctx.lineCap = 'round';
        ctx.beginPath();
        ctx.moveTo(tailX, tailY);
        ctx.lineTo(shootingStar.x, shootingStar.y);
        ctx.stroke();
      }
    }
    ctx.restore();
  }

  function stepSunny() {
    ctx.save();
    const ox = width * 0.92;
    const oy = height * 0.04;
    const maxR = Math.max(width, height) * 0.72;
    const breathe = 0.85 + 0.15 * Math.sin(elapsed * 0.45);
    const baseAlpha = darkMode ? 0.14 : 0.18;

    const glow = ctx.createRadialGradient(ox, oy, 0, ox, oy, maxR);
    glow.addColorStop(0, `rgba(255, 224, 130, ${baseAlpha * breathe})`);
    glow.addColorStop(0.28, `rgba(255, 200, 95, ${baseAlpha * 0.45 * breathe})`);
    glow.addColorStop(1, 'rgba(255, 190, 80, 0)');
    ctx.fillStyle = glow;
    ctx.fillRect(0, 0, width, height);

    ctx.translate(ox, oy);
    const rays = 5;
    for (let i = 0; i < rays; i++) {
      const ang = 1.9 + i * 0.22 + Math.sin(elapsed * 0.22 + i) * 0.05;
      ctx.save();
      ctx.rotate(ang);
      const rg = ctx.createLinearGradient(0, 0, maxR * 0.9, 0);
      rg.addColorStop(0, `rgba(255, 228, 145, ${0.065 * breathe})`);
      rg.addColorStop(0.7, `rgba(255, 210, 110, ${0.02 * breathe})`);
      rg.addColorStop(1, 'rgba(255, 210, 110, 0)');
      ctx.fillStyle = rg;
      ctx.beginPath();
      ctx.moveTo(0, -14);
      ctx.lineTo(maxR * 0.9, -95);
      ctx.lineTo(maxR * 0.9, 95);
      ctx.lineTo(0, 14);
      ctx.closePath();
      ctx.fill();
      ctx.restore();
    }
    ctx.restore();
  }

  // ---- Animation Loop ----

  function frame(ts) {
    if (document.hidden || currentEffect === 'off') {
      rafId = null;
      return;
    }
    const dt = lastTs ? Math.min((ts - lastTs) / 1000, 0.05) : 0.016;
    lastTs = ts;
    elapsed += dt;
    const ms = motionScale();

    ctx.clearRect(0, 0, width, height);

    switch (currentBase) {
      case 'snow':
        stepSnow(dt, ms, currentWindy);
        break;
      case 'cherry_blossom':
        stepCherryBlossom(dt, ms, currentWindy);
        break;
      case 'sleet':
        stepRain(dt, ms, false, currentWindy);
        stepSnow(dt, ms, currentWindy);
        break;
      case 'rain':
        stepRain(dt, ms, false, currentWindy);
        break;
      case 'pouring':
        stepRain(dt, ms, true, currentWindy);
        break;
      case 'thunderstorm':
        stepRain(dt, ms, true, currentWindy);
        stepLightning(dt);
        break;
      case 'lightning':
        stepLightning(dt);
        break;
      case 'fog':
        stepFog(dt, ms);
        break;
      case 'hail':
        stepHail(dt, ms, currentWindy);
        break;
      case 'clear_night':
        stepClearNight(dt, ms);
        break;
      case 'sunny':
        stepSunny();
        break;
      default:
        break;
    }

    if (currentWindy) {
      stepWindy(dt, ms, currentBase !== 'windy');
    }

    rafId = requestAnimationFrame(frame);
  }

  function startLoop() {
    if (rafId !== null || document.hidden || currentEffect === 'off') return;
    lastTs = 0;
    rafId = requestAnimationFrame(frame);
  }

  function stopLoop(immediate) {
    if (rafId !== null) {
      cancelAnimationFrame(rafId);
      rafId = null;
    }
    if (immediate && canvas && ctx) {
      ctx.clearRect(0, 0, width, height);
      canvas.style.opacity = '0';
      canvas.style.display = 'none';
    }
  }

  function applyEffect(
    nextRaw,
    nextDark,
    nextDensity,
    nextSpeed,
    nextOpacity,
    nextRespectMotion,
    filterReason
  ) {
    const parsed = filterReason ? { key: 'off', base: 'off', windy: false } : parseEffect(nextRaw);
    const densityChanged = Math.abs(nextDensity - currentDensity) > 0.001;
    const opacityChanged = Math.abs(nextOpacity - currentOpacity) > 0.001;
    const motionChanged = nextRespectMotion !== currentRespectReducedMotion;

    darkMode = nextDark;
    currentDensity = nextDensity;
    currentSpeed = nextSpeed;
    currentOpacity = nextOpacity;
    currentRespectReducedMotion = nextRespectMotion;
    currentFilteredOut = Boolean(filterReason);
    currentFilterReason = filterReason;

    if (parsed.key === currentEffect) {
      if (parsed.key !== 'off') {
        if (densityChanged || motionChanged) {
          initEffect(currentBase, currentWindy);
        }
        if (canvas && (opacityChanged || canvas.style.opacity !== String(currentOpacity))) {
          canvas.style.opacity = String(currentOpacity);
        }
        if (!document.hidden && rafId === null) {
          ensureCanvas();
          if (canvas) {
            canvas.style.display = 'block';
            canvas.style.opacity = String(currentOpacity);
          }
          startLoop();
        }
      }
      return;
    }

    currentEffect = parsed.key;
    currentBase = parsed.base;
    currentWindy = parsed.windy;
    if (hideTimer) {
      clearTimeout(hideTimer);
      hideTimer = null;
    }

    if (currentEffect === 'off') {
      if (canvas) {
        canvas.style.opacity = '0';
        hideTimer = setTimeout(() => {
          hideTimer = null;
          if (currentEffect === 'off') {
            stopLoop(true);
          }
        }, FADE_MS);
      } else {
        stopLoop(true);
      }
      return;
    }

    const c = ensureCanvas();
    if (!c) return;
    initEffect(currentBase, currentWindy);
    c.style.display = 'block';
    requestAnimationFrame(() => {
      if (currentEffect !== 'off' && canvas) {
        canvas.style.opacity = String(currentOpacity);
      }
    });
    if (!document.hidden) {
      startLoop();
    }
  }

  function pollHass() {
    const haEl = document.querySelector('home-assistant');
    const hass = haEl && haEl.hass;
    const states = hass && hass.states;
    let stateObj = null;
    if (states) {
      for (const eid of ENTITY_CANDIDATES) {
        if (states[eid]) {
          stateObj = states[eid];
          break;
        }
      }
    }
    const attrs = (stateObj && stateObj.attributes) || {};
    const nextEffect = stateObj ? stateObj.state : 'off';
    const nextDark = detectDarkMode(hass);
    const nextDensity = readNumeric(states, DENSITY_ENTITY, attrs.density, 1.0, 0.3, 2.0);
    const nextSpeed = readNumeric(states, SPEED_ENTITY, attrs.speed, 1.0, 0.4, 2.0);
    const nextOpacity = readNumeric(states, OPACITY_ENTITY, attrs.opacity, 1.0, 0.2, 1.0);
    const nextRespectMotion =
      typeof attrs.respect_reduced_motion === 'boolean'
        ? attrs.respect_reduced_motion
        : true;
    const filterReason = evaluateFilters(hass, attrs);

    applyEffect(
      nextEffect,
      nextDark,
      nextDensity,
      nextSpeed,
      nextOpacity,
      nextRespectMotion,
      filterReason
    );
  }

  window.addEventListener('resize', () => {
    resize();
    pollHass();
    if (currentEffect !== 'off') {
      initEffect(currentBase, currentWindy);
    }
  });

  window.addEventListener('location-changed', pollHass);
  window.addEventListener('popstate', pollHass);

  document.addEventListener('visibilitychange', () => {
    if (document.hidden) {
      stopLoop(false);
    } else if (currentEffect !== 'off') {
      ensureCanvas();
      startLoop();
    }
  });

  window.__haWeatherOverlay = {
    getState: () => ({
      effect: currentEffect,
      base: currentBase,
      windy: currentWindy,
      density: currentDensity,
      speed: currentSpeed,
      opacity: currentOpacity,
      filteredOut: currentFilteredOut,
      filterReason: currentFilterReason,
      darkMode,
      running: rafId !== null,
      display: canvas ? canvas.style.display : 'none',
      canvasOpacity: canvas ? canvas.style.opacity : '0',
      particleCount: particles.length,
    }),
    refresh: pollHass,
  };

  const boot = () => {
    pollHass();
    setInterval(pollHass, POLL_INTERVAL_MS);
  };

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot, { once: true });
  } else {
    boot();
  }
})();
