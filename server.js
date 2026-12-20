const express = require('express');
const fs = require('fs');
const path = require('path');
const crypto = require('crypto');

const app = express();
const PORT = process.env.PORT || 3460;

// 31 Aralık 2026 gecesi saat 00:00 (1 Ocak 2027 00:00 TR)
const UNLOCK_AT = Date.parse('2027-01-01T00:00:00+03:00');
const DATA_FILE = path.join(__dirname, 'data.json');
const VALID_TREES = ['sadik', 'aysu'];
const VALID_ORNAMENTS = ['red', 'gold', 'blue', 'bow', 'bell', 'candy', 'star', 'snow'];
const VALID_CARD_STYLES = ['envelope', 'tree', 'snow', 'star', 'gift'];

app.use(express.json({ limit: '1mb' }));

// Explicit static routes (flat repo structure; never expose server.js / data.json / package.json)
app.get('/', (_req, res) => res.sendFile(path.join(__dirname, 'index.html')));
app.get('/style.css', (_req, res) => res.sendFile(path.join(__dirname, 'style.css')));
app.get('/app.js', (_req, res) => res.sendFile(path.join(__dirname, 'app.js')));

app.get('/health', (_req, res) => {
  res.json({ ok: true, unlockAt: UNLOCK_AT, unlocked: Date.now() >= UNLOCK_AT });
});

function emptyState() {
  return {
    deletedCardIds: ['mxw1yxm2_006b09fb'],
    trees: {
      sadik: { ornaments: [], cards: [] },
      aysu: { ornaments: [], cards: [] },
    },
  };
}

let store = emptyState();
try {
  if (fs.existsSync(DATA_FILE)) {
    const parsed = JSON.parse(fs.readFileSync(DATA_FILE, 'utf8'));
    if (parsed && parsed.trees && parsed.trees.sadik && parsed.trees.aysu) {
      store = parsed;
      if (!Array.isArray(store.deletedCardIds)) store.deletedCardIds = [];
      if (!store.deletedCardIds.includes('mxw1yxm2_006b09fb')) {
        store.deletedCardIds.push('mxw1yxm2_006b09fb');
      }
      for (const tk of VALID_TREES) {
        store.trees[tk].cards = (store.trees[tk].cards || []).filter(
          (c) => !store.deletedCardIds.includes(c.id)
        );
      }
    }
  }
} catch {
  store = emptyState();
}

function saveStore() {
  try {
    fs.writeFileSync(DATA_FILE, JSON.stringify(store, null, 2), 'utf8');
  } catch {
    // Ignore read-only filesystem errors; client backup still protects state
  }
}

function makeId() {
  return Date.now().toString(36) + '_' + crypto.randomBytes(4).toString('hex');
}

function encodeBackup(card) {
  return Buffer.from(JSON.stringify(card), 'utf8').toString('base64');
}

function decodeBackup(token) {
  try {
    const raw = Buffer.from(String(token || ''), 'base64').toString('utf8');
    const obj = JSON.parse(raw);
    if (!obj || typeof obj.message !== 'string' || !obj.id) return null;
    return obj;
  } catch {
    return null;
  }
}

function buildPublicState() {
  const now = Date.now();
  const unlocked = now >= UNLOCK_AT;

  const formatTree = (treeKey) => {
    const tree = store.trees[treeKey] || { ornaments: [], cards: [] };
    return {
      ornaments: tree.ornaments,
      cards: tree.cards.map((c) => ({
        id: c.id,
        author: c.author,
        hint: c.hint,
        style: c.style,
        x: c.x,
        y: c.y,
        createdAt: c.createdAt,
        locked: !unlocked,
        message: unlocked ? c.message : null,
        backup: encodeBackup(c),
      })),
    };
  };

  return {
    serverNow: now,
    unlockAt: UNLOCK_AT,
    unlocked,
    trees: {
      sadik: formatTree('sadik'),
      aysu: formatTree('aysu'),
    },
  };
}

function clampCoord(val, min = 12, max = 88) {
  const num = Number(val);
  if (!Number.isFinite(num)) return 50;
  return Math.max(min, Math.min(max, Math.round(num * 10) / 10));
}

app.get('/api/state', (_req, res) => {
  res.json(buildPublicState());
});

app.post('/api/ornaments', (req, res) => {
  const treeKey = String(req.body?.tree || '').toLowerCase();
  if (!VALID_TREES.includes(treeKey)) {
    return res.status(400).json({ error: 'Geçersiz ağaç seçimi.' });
  }
  const type = VALID_ORNAMENTS.includes(req.body?.type) ? req.body.type : 'red';
  const tree = store.trees[treeKey];
  if (tree.ornaments.length >= 80) {
    return res.status(400).json({ error: 'Bu ağaçta en fazla 80 süs olabilir.' });
  }

  const ornament = {
    id: makeId(),
    type,
    x: clampCoord(req.body?.x, 12, 88),
    y: clampCoord(req.body?.y, 16, 86),
    createdAt: new Date().toISOString(),
  };
  tree.ornaments.push(ornament);
  saveStore();
  res.status(201).json(buildPublicState());
});

app.delete('/api/ornaments/:tree/:id', (req, res) => {
  const treeKey = String(req.params.tree || '').toLowerCase();
  if (!VALID_TREES.includes(treeKey)) {
    return res.status(400).json({ error: 'Geçersiz ağaç seçimi.' });
  }
  const tree = store.trees[treeKey];
  tree.ornaments = tree.ornaments.filter((o) => o.id !== req.params.id);
  saveStore();
  res.json(buildPublicState());
});

app.post('/api/cards', (req, res) => {
  const treeKey = String(req.body?.tree || '').toLowerCase();
  if (!VALID_TREES.includes(treeKey)) {
    return res.status(400).json({ error: 'Geçersiz ağaç seçimi.' });
  }
  const message = String(req.body?.message || '').trim().slice(0, 600);
  if (!message) {
    return res.status(400).json({ error: 'Lütfen dilek notunu yaz.' });
  }
  const author = String(req.body?.author || 'Gizli').trim().slice(0, 30) || 'Gizli';
  const hint = String(req.body?.hint || 'Yeni yıl dileği').trim().slice(0, 60) || 'Yeni yıl dileği';
  const style = VALID_CARD_STYLES.includes(req.body?.style) ? req.body.style : 'envelope';

  const tree = store.trees[treeKey];
  if (tree.cards.length >= 60) {
    return res.status(400).json({ error: 'Bu ağaçta en fazla 60 dilek kartı olabilir.' });
  }

  const card = {
    id: makeId(),
    author,
    hint,
    message,
    style,
    x: clampCoord(req.body?.x, 18, 82),
    y: clampCoord(req.body?.y, 24, 80),
    createdAt: new Date().toISOString(),
  };
  tree.cards.push(card);
  saveStore();
  res.status(201).json(buildPublicState());
});

app.delete('/api/cards/:tree/:id', (req, res) => {
  const treeKey = String(req.params.tree || '').toLowerCase();
  if (!VALID_TREES.includes(treeKey)) {
    return res.status(400).json({ error: 'Geçersiz ağaç seçimi.' });
  }
  const cardId = String(req.params.id || '');
  const tree = store.trees[treeKey];
  tree.cards = tree.cards.filter((c) => c.id !== cardId);
  if (cardId && !store.deletedCardIds.includes(cardId)) {
    store.deletedCardIds.push(cardId);
  }
  saveStore();
  res.json(buildPublicState());
});

// Hybrid persistence: restores ornaments & cards from client backup if Render restarted with empty store
app.post('/api/sync', (req, res) => {
  const incoming = req.body?.trees;
  if (!incoming || typeof incoming !== 'object') {
    return res.json(buildPublicState());
  }

  let changed = false;
  for (const treeKey of VALID_TREES) {
    const src = incoming[treeKey];
    if (!src) continue;
    const dst = store.trees[treeKey];

    if (Array.isArray(src.ornaments)) {
      const existingOrnIds = new Set(dst.ornaments.map((o) => o.id));
      for (const o of src.ornaments) {
        if (!o || !o.id || existingOrnIds.has(o.id)) continue;
        if (dst.ornaments.length >= 80) break;
        dst.ornaments.push({
          id: String(o.id).slice(0, 40),
          type: VALID_ORNAMENTS.includes(o.type) ? o.type : 'red',
          x: clampCoord(o.x, 12, 88),
          y: clampCoord(o.y, 16, 86),
          createdAt: o.createdAt || new Date().toISOString(),
        });
        existingOrnIds.add(o.id);
        changed = true;
      }
    }

    if (Array.isArray(src.cardBackups)) {
      const existingCardIds = new Set(dst.cards.map((c) => c.id));
      for (const token of src.cardBackups) {
        const c = decodeBackup(token);
        if (!c || existingCardIds.has(c.id) || store.deletedCardIds.includes(c.id)) continue;
        if (dst.cards.length >= 60) break;
        dst.cards.push({
          id: String(c.id).slice(0, 40),
          author: String(c.author || 'Gizli').slice(0, 30),
          hint: String(c.hint || 'Yeni yıl dileği').slice(0, 60),
          message: String(c.message || '').slice(0, 600),
          style: VALID_CARD_STYLES.includes(c.style) ? c.style : 'envelope',
          x: clampCoord(c.x, 18, 82),
          y: clampCoord(c.y, 24, 80),
          createdAt: c.createdAt || new Date().toISOString(),
        });
        existingCardIds.add(c.id);
        changed = true;
      }
    }
  }

  if (changed) saveStore();
  res.json(buildPublicState());
});

app.listen(PORT, '0.0.0.0', () => {
  console.log(`bizimagacimiz sunucusu çalışıyor: http://localhost:${PORT}`);
});
