(() => {
  const ORNAMENT_EMOJI = {
    red: '🔴',
    gold: '🟡',
    blue: '🔵',
    purple: '🟣',
    green: '🟢',
    white: '⚪',
    bow: '🎀',
    bell: '🔔',
    candy: '🍬',
    lollipop: '🍭',
    cookie: '🍪',
    bear: '🧸',
    star: '⭐',
    sparkle: '✨',
    snow: '❄️',
    snowman: '⛄',
    santa: '🎅',
    deer: '🦌',
    sock: '🧦',
    heart: '❤️',
    gift: '🎁',
    candle: '🕯️',
  };

  const CARD_EMOJI = {
    envelope: '💌',
    tree: '🎄',
    snow: '❄️',
    star: '⭐',
    gift: '🎁',
  };

  const STORAGE_KEY = 'bizimagacimiz_backup_v1';

  let state = {
    serverNow: Date.now(),
    unlockAt: Date.parse('2027-01-01T00:00:00+03:00'),
    unlocked: false,
    trees: {
      sadik: { ornaments: [], cards: [] },
      aysu: { ornaments: [], cards: [] },
    },
  };
  let clockOffsetMs = 0; // serverNow - localNow
  let currentView = window.innerWidth >= 900 ? 'both' : 'sadik';
  let currentMode = 'decorate';
  let selectedOrn = 'red';
  let selectedCardTree = 'sadik';
  let selectedCardStyle = 'envelope';
  let activeViewCard = null;
  let soundOn = true;
  let musicOn = false;
  let musicTimer = null;
  let musicIdx = 0;
  let celebrationFired = false;

  // ================= DOM REFS =================
  const treesStage = document.getElementById('treesStage');
  const ornPalette = document.getElementById('ornPalette');
  const decoratePanel = document.getElementById('decoratePanel');
  const cardPanel = document.getElementById('cardPanel');
  const dockHint = document.getElementById('dockHint');

  const writeModal = document.getElementById('writeModal');
  const viewModal = document.getElementById('viewModal');
  const btnSound = document.getElementById('btnSound');
  const btnMusic = document.getElementById('btnMusic');

  // ================= WEB AUDIO SFX & MUSIC BOX =================
  let audioCtx = null;
  function getCtx(force = false) {
    if (!force && !soundOn && !musicOn) return null;
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      if (audioCtx.state === 'suspended') audioCtx.resume();
      return audioCtx;
    } catch {
      return null;
    }
  }

  function tone(freq, dur = 0.2, type = 'sine', vol = 0.08, delay = 0, isMusic = false) {
    if (isMusic && !musicOn) return;
    if (!isMusic && !soundOn) return;
    const ctx = getCtx(true);
    if (!ctx) return;
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.linearRampToValueAtTime(vol, t + 0.015);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g);
    g.connect(ctx.destination);
    osc.start(t);
    osc.stop(t + dur + 0.03);
  }

  const sfx = {
    click: () => tone(784, 0.07, 'sine', 0.05),
    ornament: () => {
      tone(1046.5, 0.16, 'sine', 0.08, 0);
      tone(1318.5, 0.22, 'triangle', 0.06, 0.05);
    },
    remove: () => {
      tone(392, 0.1, 'triangle', 0.07, 0);
      tone(294, 0.14, 'triangle', 0.05, 0.06);
    },
    cardHang: () => {
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(f, 0.28, 'sine', 0.07, i * 0.075));
    },
    lockedCard: () => {
      tone(440, 0.14, 'triangle', 0.07, 0);
      tone(392, 0.2, 'triangle', 0.06, 0.11);
    },
    firework: () => {
      tone(180, 0.1, 'triangle', 0.05, 0);
      tone(1200 + Math.random() * 500, 0.16, 'sine', 0.035, 0.08);
    },
    openCard: () => {
      [587.33, 783.99, 987.77, 1174.66, 1567.98].forEach((f, i) => tone(f, 0.35, 'triangle', 0.08, i * 0.07));
    },
  };

  // Cozy Jingle-inspired Winter Music Box loop
  const melody = [
    659.25, 659.25, 659.25, 0,
    659.25, 659.25, 659.25, 0,
    659.25, 783.99, 523.25, 587.33, 659.25, 0, 0, 0,
    698.46, 698.46, 698.46, 698.46,
    698.46, 659.25, 659.25, 659.25,
    783.99, 783.99, 698.46, 587.33, 523.25, 0, 0, 0,
  ];

  function toggleMusic() {
    musicOn = !musicOn;
    btnMusic.classList.toggle('active', musicOn);
    btnMusic.textContent = musicOn ? '🎶' : '🎵';
    if (musicOn) {
      getCtx(true);
      toast('🎶 Kış müzik kutusu açıldı');
      clearInterval(musicTimer);
      musicTimer = setInterval(() => {
        const note = melody[musicIdx % melody.length];
        musicIdx++;
        if (note > 0) tone(note, 0.42, 'sine', 0.045, 0, true);
      }, 360);
    } else {
      clearInterval(musicTimer);
    }
  }

  btnMusic.addEventListener('click', toggleMusic);
  btnSound.addEventListener('click', () => {
    soundOn = !soundOn;
    btnSound.textContent = soundOn ? '🔊' : '🔇';
    if (soundOn) sfx.click();
  });

  // ================= STARFIELD =================
  const starfield = document.getElementById('starfield');
  for (let i = 0; i < 65; i++) {
    const s = document.createElement('div');
    s.className = 'star';
    const size = 1.5 + Math.random() * 2.5;
    s.style.width = `${size}px`;
    s.style.height = `${size}px`;
    s.style.left = `${Math.random() * 100}%`;
    s.style.top = `${Math.random() * 68}%`;
    s.style.setProperty('--d', `${2 + Math.random() * 4}s`);
    s.style.animationDelay = `${Math.random() * 4}s`;
    starfield.appendChild(s);
  }

  // ================= SNOW & FIREWORKS CANVAS =================
  const snowCanvas = document.getElementById('snowCanvas');
  const ctx = snowCanvas.getContext('2d');
  let W = window.innerWidth;
  let H = window.innerHeight;
  const snowflakes = [];
  const sparks = [];

  function resizeCanvas() {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    W = window.innerWidth;
    H = window.innerHeight;
    snowCanvas.width = Math.round(W * dpr);
    snowCanvas.height = Math.round(H * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  }
  window.addEventListener('resize', () => {
    resizeCanvas();
    if (window.innerWidth < 900 && currentView === 'both') setView('sadik');
  });
  resizeCanvas();

  for (let i = 0; i < 110; i++) {
    snowflakes.push({
      x: Math.random() * W,
      y: Math.random() * H,
      r: 1.2 + Math.random() * 3.2,
      speed: 0.45 + Math.random() * 1.45,
      drift: (Math.random() - 0.5) * 0.7,
      wobble: Math.random() * Math.PI * 2,
      alpha: 0.35 + Math.random() * 0.6,
    });
  }

  function launchFirework(fx = Math.random() * W * 0.7 + W * 0.15, fy = Math.random() * H * 0.35 + H * 0.1) {
    const palettes = ['#ffe89e', '#ff6b8b', '#5ef2c8', '#7aa7ff', '#ffffff'];
    const color = palettes[Math.floor(Math.random() * palettes.length)];
    for (let i = 0; i < 32; i++) {
      const ang = (Math.PI * 2 * i) / 32 + Math.random() * 0.12;
      const spd = 1.6 + Math.random() * 3.6;
      sparks.push({
        x: fx,
        y: fy,
        vx: Math.cos(ang) * spd,
        vy: Math.sin(ang) * spd,
        color,
        life: 1,
        size: 1.8 + Math.random() * 2.4,
      });
    }
    sfx.firework();
  }

  function renderSnowLoop() {
    ctx.clearRect(0, 0, W, H);

    // Snowflakes
    for (const f of snowflakes) {
      f.wobble += 0.018;
      f.y += f.speed;
      f.x += f.drift + Math.sin(f.wobble) * 0.35;
      if (f.y > H + 10) { f.y = -8; f.x = Math.random() * W; }
      if (f.x > W + 10) f.x = -8;
      if (f.x < -10) f.x = W + 8;

      ctx.globalAlpha = f.alpha;
      ctx.fillStyle = '#ffffff';
      ctx.beginPath();
      ctx.arc(f.x, f.y, f.r, 0, Math.PI * 2);
      ctx.fill();
    }

    // Sparkles & Fireworks
    for (let i = sparks.length - 1; i >= 0; i--) {
      const s = sparks[i];
      s.x += s.vx;
      s.y += s.vy;
      s.vy += 0.055;
      s.vx *= 0.985;
      s.life -= 0.018;
      if (s.life <= 0) { sparks.splice(i, 1); continue; }
      ctx.globalAlpha = s.life;
      ctx.fillStyle = s.color;
      ctx.beginPath();
      ctx.arc(s.x, s.y, s.size, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.globalAlpha = 1;
    requestAnimationFrame(renderSnowLoop);
  }
  requestAnimationFrame(renderSnowLoop);

  // ================= LUSH SVG CHRISTMAS TREE BUILDER =================
  function buildTreeSvg(isAysu) {
    const gTop = isAysu ? '#1f8a65' : '#1b7a52';
    const gMid = isAysu ? '#12644a' : '#0f593c';
    const gBot = isAysu ? '#0a3f30' : '#083625';
    const gift1 = isAysu ? '#ff5b8d' : '#e03a4f';
    const gift2 = isAysu ? '#7aa7ff' : '#f6c95b';

    const lights = [
      [130, 128, '#ffe066'], [165, 134, '#ff6b8b'], [192, 125, '#6ef5c2'],
      [108, 194, '#6ef5c2'], [142, 206, '#ffe066'], [178, 204, '#ff6b8b'], [212, 192, '#7aa7ff'],
      [88, 272, '#ff6b8b'], [124, 286, '#7aa7ff'], [162, 290, '#ffe066'], [200, 282, '#6ef5c2'], [234, 270, '#ff6b8b'],
      [70, 356, '#ffe066'], [110, 370, '#ff6b8b'], [156, 374, '#6ef5c2'], [202, 370, '#7aa7ff'], [248, 354, '#ffe066'],
    ];

    const lightEls = lights
      .map(
        ([cx, cy, col], i) =>
          `<circle class="fairy-light" cx="${cx}" cy="${cy}" r="4" fill="${col}" style="--ld:${(1.4 + (i % 4) * 0.35).toFixed(2)}s;--la:${(-i * 0.27).toFixed(2)}s" />`
      )
      .join('');

    return `
      <svg viewBox="24 22 272 446" preserveAspectRatio="xMidYMax meet" xmlns="http://www.w3.org/2000/svg" aria-label="Yılbaşı Ağacı">
        <defs>
          <linearGradient id="pine-${isAysu ? 'a' : 's'}" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stop-color="${gTop}" />
            <stop offset="55%" stop-color="${gMid}" />
            <stop offset="100%" stop-color="${gBot}" />
          </linearGradient>
          <radialGradient id="starGlow-${isAysu ? 'a' : 's'}" cx="50%" cy="50%" r="50%">
            <stop offset="0%" stop-color="#fff8d6" />
            <stop offset="100%" stop-color="#f6b93b" />
          </radialGradient>
        </defs>

        <!-- Snow drift ground -->
        <ellipse cx="160" cy="454" rx="138" ry="20" fill="rgba(235,244,255,0.9)" />
        <ellipse cx="160" cy="458" rx="115" ry="12" fill="rgba(195,218,244,0.65)" />

        <!-- Wood trunk -->
        <rect x="142" y="400" width="36" height="54" rx="6" fill="#5c3520" />
        <rect x="148" y="400" width="8" height="54" fill="#7a482d" opacity="0.55" />

        <!-- 5 Layered Pine Tiers -->
        <path d="M160 282 L44 410 Q160 434 276 410 Z" fill="url(#pine-${isAysu ? 'a' : 's'})" />
        <path d="M160 218 L58 338 Q160 360 262 338 Z" fill="url(#pine-${isAysu ? 'a' : 's'})" />
        <path d="M160 160 L74 268 Q160 288 246 268 Z" fill="url(#pine-${isAysu ? 'a' : 's'})" />
        <path d="M160 108 L94 204 Q160 220 226 204 Z" fill="url(#pine-${isAysu ? 'a' : 's'})" />
        <path d="M160 62 L116 142 Q160 156 204 142 Z" fill="url(#pine-${isAysu ? 'a' : 's'})" />

        <!-- Frosted snow edges -->
        <path d="M44 410 Q100 422 132 414 Q160 424 196 414 Q236 422 276 410" fill="none" stroke="rgba(255,255,255,0.62)" stroke-width="5" stroke-linecap="round" />
        <path d="M60 338 Q112 350 160 348 Q210 350 260 338" fill="none" stroke="rgba(255,255,255,0.58)" stroke-width="4.5" stroke-linecap="round" />
        <path d="M76 268 Q120 279 160 278 Q204 279 244 268" fill="none" stroke="rgba(255,255,255,0.54)" stroke-width="4" stroke-linecap="round" />
        <path d="M96 204 Q128 214 160 212 Q194 214 224 204" fill="none" stroke="rgba(255,255,255,0.52)" stroke-width="3.6" stroke-linecap="round" />

        <!-- Gold garlands -->
        <path d="M124 128 Q160 144 196 126" fill="none" stroke="#f6c95b" stroke-width="2.6" opacity="0.85" />
        <path d="M104 194 Q160 220 216 192" fill="none" stroke="#f6c95b" stroke-width="2.6" opacity="0.85" />
        <path d="M84 272 Q160 302 236 270" fill="none" stroke="#f6c95b" stroke-width="2.8" opacity="0.85" />
        <path d="M66 356 Q160 388 254 354" fill="none" stroke="#f6c95b" stroke-width="3" opacity="0.85" />

        <!-- Twinkling Fairy Lights -->
        ${lightEls}

        <!-- Gift Boxes under the tree -->
        <g>
          <rect x="64" y="422" width="44" height="32" rx="4" fill="${gift1}" />
          <rect x="82" y="422" width="8" height="32" fill="#ffe89e" />
          <rect x="64" y="434" width="44" height="6" fill="#ffe89e" />
          <rect x="196" y="426" width="38" height="28" rx="4" fill="${gift2}" />
          <rect x="211" y="426" width="7" height="28" fill="#ffffff" />
          <rect x="236" y="434" width="28" height="20" rx="4" fill="#ff7fa8" />
          <rect x="247" y="434" width="5" height="20" fill="#fff3cc" />
        </g>

        <!-- Glowing Star Topper -->
        <g class="tree-star" transform="translate(160, 56)">
          <polygon points="0,-28 7,-9 27,-9 11,4 17,23 0,12 -17,23 -11,4 -27,-9 -7,-9" fill="url(#starGlow-${isAysu ? 'a' : 's'})" stroke="#fff9d6" stroke-width="1.5" />
        </g>
      </svg>
    `;
  }

  document.getElementById('treeWrapSadik').innerHTML = buildTreeSvg(false);
  document.getElementById('treeWrapAysu').innerHTML = buildTreeSvg(true);

  // ================= HELPERS =================
  function toast(msg) {
    const c = document.getElementById('toastContainer');
    const el = document.createElement('div');
    el.className = 'toast';
    el.textContent = msg;
    c.appendChild(el);
    setTimeout(() => {
      el.style.opacity = '0';
      el.style.transition = 'opacity 0.25s ease';
      setTimeout(() => el.remove(), 260);
    }, 2600);
  }

  function setView(view) {
    currentView = view;
    treesStage.dataset.view = view;
    document.querySelectorAll('.tree-tab').forEach((t) => {
      t.classList.toggle('active', t.dataset.tree === view);
    });
    if (view === 'sadik' || view === 'aysu') {
      selectedCardTree = view;
      syncCardTreeButtons();
    }
  }

  function syncCardTreeButtons() {
    document.querySelectorAll('#cardTreeSelect .seg-btn').forEach((b) => {
      b.classList.toggle('active', b.dataset.target === selectedCardTree);
    });
  }

  // ================= PERSISTENCE & SYNC =================
  function saveLocalBackup(publicState) {
    try {
      const backup = {
        sadik: {
          ornaments: publicState.trees.sadik.ornaments,
          cardBackups: publicState.trees.sadik.cards.map((c) => c.backup).filter(Boolean),
        },
        aysu: {
          ornaments: publicState.trees.aysu.ornaments,
          cardBackups: publicState.trees.aysu.cards.map((c) => c.backup).filter(Boolean),
        },
      };
      localStorage.setItem(STORAGE_KEY, JSON.stringify(backup));
    } catch {
      // Ignore storage quota errors
    }
  }

  function readLocalBackup() {
    try {
      return JSON.parse(localStorage.getItem(STORAGE_KEY) || 'null');
    } catch {
      return null;
    }
  }

  function countItems(s) {
    return (
      s.trees.sadik.ornaments.length +
      s.trees.sadik.cards.length +
      s.trees.aysu.ornaments.length +
      s.trees.aysu.cards.length
    );
  }

  function applyState(nextState) {
    state = nextState;
    clockOffsetMs = state.serverNow - Date.now();
    saveLocalBackup(state);
    renderAllTrees();
    updateCountdown();

    if (state.unlocked && !celebrationFired) {
      celebrationFired = true;
      for (let i = 0; i < 4; i++) {
        setTimeout(() => launchFirework(), i * 450);
      }
    }
  }

  async function fetchState() {
    try {
      const r = await fetch('/api/state');
      if (!r.ok) return;
      const data = await r.json();

      // If server restarted empty on Render Free, restore from client localStorage backup
      const local = readLocalBackup();
      const localHasData =
        local &&
        ((local.sadik?.ornaments?.length || 0) +
          (local.sadik?.cardBackups?.length || 0) +
          (local.aysu?.ornaments?.length || 0) +
          (local.aysu?.cardBackups?.length || 0)) >
          0;

      if (countItems(data) === 0 && localHasData) {
        const sr = await fetch('/api/sync', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ trees: local }),
        });
        if (sr.ok) {
          applyState(await sr.json());
          return;
        }
      }
      applyState(data);
    } catch {
      // Ignore transient network errors
    }
  }

  // ================= RENDERING TREES =================
  function renderTree(treeKey) {
    const data = state.trees[treeKey] || { ornaments: [], cards: [] };
    const ornLayer = document.getElementById(treeKey === 'sadik' ? 'ornLayerSadik' : 'ornLayerAysu');
    const cardLayer = document.getElementById(treeKey === 'sadik' ? 'cardLayerSadik' : 'cardLayerAysu');

    const total = data.ornaments.length + data.cards.length;
    document.getElementById(treeKey === 'sadik' ? 'countSadik' : 'countAysu').textContent = total;
    document.getElementById(treeKey === 'sadik' ? 'metaSadik' : 'metaAysu').textContent =
      `${data.ornaments.length} süs · ${data.cards.length} dilek kartı`;

    ornLayer.innerHTML = '';
    data.ornaments.forEach((o, i) => {
      const el = document.createElement('button');
      el.type = 'button';
      el.className = 'tree-orn';
      el.style.left = `${o.x}%`;
      el.style.top = `${o.y}%`;
      el.style.setProperty('--sd', `${(-i * 0.37).toFixed(2)}s`);
      el.textContent = ORNAMENT_EMOJI[o.type] || '🔴';
      el.title = 'Süs';

      el.addEventListener('click', async (ev) => {
        ev.stopPropagation();
        if (selectedOrn === 'delete') {
          sfx.remove();
          try {
            const r = await fetch(`/api/ornaments/${treeKey}/${encodeURIComponent(o.id)}`, {
              method: 'DELETE',
            });
            if (r.ok) applyState(await r.json());
          } catch {}
        }
      });
      ornLayer.appendChild(el);
    });

    cardLayer.innerHTML = '';
    data.cards.forEach((c, i) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `wish-card-pin ${c.locked ? '' : 'unlocked'}`;
      btn.style.left = `${c.x}%`;
      btn.style.top = `${c.y}%`;
      btn.style.setProperty('--sd', `${(-i * 0.45).toFixed(2)}s`);
      btn.innerHTML = `
        <span class="pin-icon">${CARD_EMOJI[c.style] || '💌'}</span>
        <span class="pin-lock">${c.locked ? '🔒' : '✨'}</span>
      `;
      btn.title = `${c.author}: ${c.hint}`;
      btn.addEventListener('click', (ev) => {
        ev.stopPropagation();
        openCardModal(c, treeKey);
      });
      cardLayer.appendChild(btn);
    });
  }

  function renderAllTrees() {
    renderTree('sadik');
    renderTree('aysu');
  }

  // ================= COUNTDOWN TIMER =================
  function formatDiff(ms) {
    const clamped = Math.max(0, ms);
    const totalSec = Math.floor(clamped / 1000);
    const days = Math.floor(totalSec / 86400);
    const hours = Math.floor((totalSec % 86400) / 3600);
    const mins = Math.floor((totalSec % 3600) / 60);
    const secs = totalSec % 60;
    return { days, hours, mins, secs };
  }

  function pad(n) {
    return String(n).padStart(2, '0');
  }

  function updateCountdown() {
    const now = Date.now() + clockOffsetMs;
    const diff = state.unlockAt - now;
    const grid = document.getElementById('countdownGrid');
    const label = document.getElementById('countdownLabel');
    const banner = document.getElementById('unlockedBanner');

    if (diff <= 0) {
      grid.classList.add('hidden');
      label.classList.add('hidden');
      banner.classList.remove('hidden');
      if (!state.unlocked) {
        state.unlocked = true;
        fetchState();
      }
      return;
    }

    const { days, hours, mins, secs } = formatDiff(diff);
    document.getElementById('cdDays').textContent = pad(days);
    document.getElementById('cdHours').textContent = pad(hours);
    document.getElementById('cdMins').textContent = pad(mins);
    document.getElementById('cdSecs').textContent = pad(secs);

    if (activeViewCard && activeViewCard.locked) {
      document.getElementById('modalCountdown').textContent =
        `${pad(days)}g ${pad(hours)}s ${pad(mins)}d ${pad(secs)}sn`;
    }
  }

  setInterval(updateCountdown, 1000);
  updateCountdown();

  // ================= EVENTS =================
  // Tree tabs
  document.querySelectorAll('.tree-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      sfx.click();
      setView(tab.dataset.tree);
    });
  });

  // Dock mode tabs
  document.querySelectorAll('.mode-tab').forEach((tab) => {
    tab.addEventListener('click', () => {
      sfx.click();
      currentMode = tab.dataset.mode;
      document.querySelectorAll('.mode-tab').forEach((t) => t.classList.toggle('active', t === tab));
      decoratePanel.classList.toggle('hidden', currentMode !== 'decorate');
      cardPanel.classList.toggle('hidden', currentMode !== 'card');
    });
  });

  // Ornament palette
  ornPalette.querySelectorAll('.orn-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      selectedOrn = btn.dataset.orn;
      ornPalette.querySelectorAll('.orn-btn').forEach((b) => b.classList.toggle('active', b === btn));
      dockHint.textContent =
        selectedOrn === 'delete'
          ? 'Kaldırmak istediğin süse dokun 🗑️'
          : 'Ağaçta istediğin yere dokun, süsü as ✨';
    });
  });

  // Tap tree to hang ornament
  document.querySelectorAll('.tree-viewport').forEach((vp) => {
    vp.addEventListener('click', async (e) => {
      if (currentMode !== 'decorate' || selectedOrn === 'delete') return;
      const treeKey = vp.dataset.tree;
      const rect = vp.getBoundingClientRect();
      const x = ((e.clientX - rect.left) / rect.width) * 100;
      const y = ((e.clientY - rect.top) / rect.height) * 100;

      // Ignore taps way outside pine silhouette
      if (y < 10 || y > 90 || x < 8 || x > 92) return;

      sfx.ornament();
      // Local mini sparkle
      for (let i = 0; i < 10; i++) {
        const ang = Math.random() * Math.PI * 2;
        const spd = 1 + Math.random() * 2.4;
        sparks.push({
          x: e.clientX,
          y: e.clientY,
          vx: Math.cos(ang) * spd,
          vy: Math.sin(ang) * spd - 0.8,
          color: '#ffe89e',
          life: 0.9,
          size: 2.2,
        });
      }

      // Instant optimistic placement so decorating feels snappy
      const tempId = 'tmp_' + Date.now() + '_' + Math.random().toString(36).slice(2, 6);
      state.trees[treeKey].ornaments.push({ id: tempId, type: selectedOrn, x, y });
      renderTree(treeKey);

      try {
        const r = await fetch('/api/ornaments', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ tree: treeKey, type: selectedOrn, x, y }),
        });
        if (r.ok) applyState(await r.json());
        else {
          state.trees[treeKey].ornaments = state.trees[treeKey].ornaments.filter((o) => o.id !== tempId);
          renderTree(treeKey);
          const err = await r.json().catch(() => ({}));
          if (err.error) toast(err.error);
        }
      } catch {
        state.trees[treeKey].ornaments = state.trees[treeKey].ornaments.filter((o) => o.id !== tempId);
        renderTree(treeKey);
        toast('Bağlantı hatası, tekrar dene.');
      }
    });
  });

  // Write card modal
  document.getElementById('btnOpenWriteCard').addEventListener('click', () => {
    sfx.click();
    syncCardTreeButtons();
    writeModal.classList.remove('hidden');
  });

  document.getElementById('btnCloseWrite').addEventListener('click', () => {
    writeModal.classList.add('hidden');
  });

  document.querySelectorAll('#cardTreeSelect .seg-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      selectedCardTree = btn.dataset.target;
      syncCardTreeButtons();
    });
  });

  document.querySelectorAll('#cardStylePicker .style-btn').forEach((btn) => {
    btn.addEventListener('click', () => {
      sfx.click();
      selectedCardStyle = btn.dataset.style;
      document.querySelectorAll('#cardStylePicker .style-btn').forEach((b) => {
        b.classList.toggle('active', b === btn);
      });
    });
  });

  document.getElementById('writeForm').addEventListener('submit', async (e) => {
    e.preventDefault();
    const author = document.getElementById('cardAuthor').value.trim();
    const hint = document.getElementById('cardHint').value.trim() || 'Yeni yıl dileği';
    const message = document.getElementById('cardMessage').value.trim();
    if (!message) return;

    const btn = document.getElementById('btnSaveCard');
    btn.disabled = true;

    // Pick a nice branch spot inside the pine triangle
    const y = 26 + Math.random() * 52; // 26% .. 78%
    const spread = ((y - 18) / 72) * 30;
    const x = 50 + (Math.random() * 2 - 1) * spread;

    try {
      const r = await fetch('/api/cards', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          tree: selectedCardTree,
          author,
          hint,
          message,
          style: selectedCardStyle,
          x,
          y,
        }),
      });
      if (r.ok) {
        applyState(await r.json());
        document.getElementById('cardMessage').value = '';
        document.getElementById('cardHint').value = '';
        writeModal.classList.add('hidden');
        sfx.cardHang();
        launchFirework();
        toast('💌 Dilek kartın mühürlendi ve ağaca asıldı! 31.12.2026 00:00’da açılacak.');
        if (currentView !== 'both') setView(selectedCardTree);
      } else {
        const err = await r.json().catch(() => ({}));
        toast(err.error || 'Kart kaydedilemedi.');
      }
    } catch {
      toast('Bağlantı hatası, tekrar dene.');
    } finally {
      btn.disabled = false;
    }
  });

  // View card modal
  function openCardModal(card, treeKey) {
    activeViewCard = { ...card, tree: treeKey };
    const badge = document.getElementById('viewBadge');
    const lockedView = document.getElementById('lockedView');
    const unlockedView = document.getElementById('unlockedView');

    if (card.locked) {
      sfx.lockedCard();
      badge.className = 'card-badge';
      badge.textContent = '🔒 KİLİTLİ KART';
      lockedView.classList.remove('hidden');
      unlockedView.classList.add('hidden');
      document.getElementById('lockedHint').textContent = card.hint;
      document.getElementById('lockedAuthor').textContent = `Kimden: ${card.author}`;
      updateCountdown();
    } else {
      sfx.openCard();
      launchFirework();
      badge.className = 'card-badge unlocked';
      badge.textContent = '✨ AÇILDI — MUTLU YILLAR';
      lockedView.classList.add('hidden');
      unlockedView.classList.remove('hidden');
      document.getElementById('unlockedEmoji').textContent = CARD_EMOJI[card.style] || '💌';
      document.getElementById('unlockedHint').textContent = card.hint;
      document.getElementById('unlockedMessage').textContent = card.message;
      document.getElementById('unlockedAuthor').textContent = `— ${card.author}`;
    }

    viewModal.classList.remove('hidden');
  }

  document.getElementById('btnCloseView').addEventListener('click', () => {
    activeViewCard = null;
    viewModal.classList.add('hidden');
  });

  [writeModal, viewModal].forEach((m) => {
    m.addEventListener('click', (e) => {
      if (e.target === m) {
        activeViewCard = null;
        m.classList.add('hidden');
      }
    });
  });

  // Initialize view & live sync polling
  setView(currentView);
  fetchState();
  setInterval(fetchState, 5000);
})();
