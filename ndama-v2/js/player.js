/* ═══════════════════════════════════════════
   NDAMA — player.js
   Logique de pages/player.html :
   - Récupère le match depuis sessionStorage
   - Charge les flux via l'API
   - Gère le lecteur vidéo iframe
   ═══════════════════════════════════════════ */

const API = 'https://streamed.pk/api';

const EMOJI = {
  football:'⚽', basketball:'🏀', fight:'🥊', hockey:'🏒',
  cricket:'🏏', tennis:'🎾', rugby:'🏉', 'motor-sports':'🏎',
  baseball:'⚾', golf:'⛳', billiards:'🎱', afl:'🏈',
  darts:'🎯', other:'🏆',
};

/* ════════════════════════════════
   INIT
════════════════════════════════ */
async function init() {
  const match = loadMatch();

  if (!match) {
    showError('Match introuvable. <a href="../index.html">Retour à l\'accueil</a>');
    return;
  }

  populateMatchInfo(match);
  await loadStreams(match);
}

/* ── LOAD MATCH FROM SESSION ── */
function loadMatch() {
  try {
    const raw = sessionStorage.getItem('ndama_match');
    if (!raw) return null;
    return JSON.parse(decodeURIComponent(escape(atob(raw))));
  } catch (e) {
    console.error('Erreur décodage match :', e);
    return null;
  }
}

/* ════════════════════════════════
   MATCH INFO
════════════════════════════════ */
function populateMatchInfo(match) {
  const emoji = EMOJI[match.category] || '🏆';
  const home  = teamName(match, 'home');
  const away  = teamName(match, 'away');
  const isLive = isMatchLive(match);
  const time   = match.date
    ? new Date(match.date).toLocaleTimeString('fr', { hour:'2-digit', minute:'2-digit' })
    : '—';

  // Topbar title
  setText('playerMatchTitle', match.title || 'Match');

  // Team badges
  setText('homeBadge', emoji);
  setText('awayBadge', emoji);

  // Team names
  setText('homeName', home);
  setText('awayName', away);

  // Live tag
  if (isLive) {
    document.getElementById('liveTagPlayer').innerHTML =
      `<span class="live-badge"><span class="live-dot"></span>LIVE</span>`;
  }

  // Category + time
  setText('matchCat', match.category || 'Sport');
  setText('matchTime', isLive ? 'En direct' : time);
}

function isMatchLive(match) {
  if (!match.date) return true;
  const now = Date.now();
  return now >= match.date && now <= match.date + 4 * 3600 * 1000;
}

/* ════════════════════════════════
   LOAD STREAMS
════════════════════════════════ */
async function loadStreams(match) {
  const list = document.getElementById('streamsList');

  if (!match.sources?.length) {
    list.innerHTML = '<div class="sp-empty">Aucune source disponible.</div>';
    return;
  }

  // Fetch all sources in parallel
  const results = await Promise.allSettled(
    match.sources.slice(0, 5).map(src =>
      fetch(`${API}/stream/${src.source}/${src.id}`)
        .then(r => r.json())
        .then(streams => streams.map(s => ({ ...s, srcName: src.source })))
    )
  );

  const streams = results
    .filter(r => r.status === 'fulfilled')
    .flatMap(r => r.value)
    .filter(s => s.embedUrl);

  if (!streams.length) {
    list.innerHTML = '<div class="sp-empty">Aucun flux disponible pour ce match.<br>Réessaie dans quelques instants.</div>';
    return;
  }

  // Update count
  const countEl = document.getElementById('streamCount');
  if (countEl) countEl.textContent = `${streams.length} flux`;

  // Render stream options
  renderStreamOptions(streams);

  // Auto-play first stream
  loadStream(streams[0], 0);
}

/* ════════════════════════════════
   RENDER STREAM OPTIONS
════════════════════════════════ */
function renderStreamOptions(streams) {
  const list = document.getElementById('streamsList');

  list.innerHTML = streams.slice(0, 10).map((s, i) => `
    <div class="stream-opt ${i === 0 ? 'active' : ''}"
         id="so_${i}"
         onclick="loadStream(${encodeStream(s)}, ${i})">
      <div class="so-left">
        <div class="so-name">${esc(streamLabel(s, i))}</div>
        <div class="so-meta">${esc(s.srcName || '')} · flux #${s.streamNo || i + 1}</div>
      </div>
      ${s.hd
        ? '<span class="so-hd">HD</span>'
        : '<span class="so-sd">SD</span>'}
    </div>`
  ).join('');
}

function streamLabel(s, i) {
  if (s.language && s.language !== 'unknown') return s.language;
  return `Flux ${s.streamNo || i + 1}`;
}

/* ════════════════════════════════
   PLAYER
════════════════════════════════ */
function loadStream(stream, idx) {
  // If called from onclick with encoded string
  if (typeof stream === 'string') {
    try { stream = JSON.parse(decodeURIComponent(escape(atob(stream)))); }
    catch { return; }
  }

  // Highlight selected option
  document.querySelectorAll('.stream-opt').forEach((el, i) => {
    el.classList.toggle('active', i === idx);
  });

  const frame       = document.getElementById('streamFrame');
  const placeholder = document.getElementById('videoPlaceholder');

  frame.src          = stream.embedUrl;
  frame.style.display = 'block';
  placeholder.style.display = 'none';
}

/* ════════════════════════════════
   HELPERS
════════════════════════════════ */
function teamName(match, side) {
  return match.teams?.[side]?.name
    || match.title?.split(' vs ')?.[side === 'home' ? 0 : 1]
    || (side === 'home' ? 'Équipe A' : 'Équipe B');
}

function encodeStream(s) {
  try {
    return `'${btoa(unescape(encodeURIComponent(JSON.stringify(s))))}'`;
  } catch { return "'{}'"; }
}

function setText(id, text) {
  const el = document.getElementById(id);
  if (el) el.textContent = text;
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showError(html) {
  document.getElementById('streamsList').innerHTML =
    `<div class="sp-empty">${html}</div>`;
}

/* ── START ── */
init();
