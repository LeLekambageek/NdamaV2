/* ═══════════════════════════════════════════
   NDAMA — app.js
   Logique de index.html :
   - Chargement API streamed.pk
   - Navigation (onglets + sidebar + sport)
   - Rendu des cards, hero, grille, recherche
   ═══════════════════════════════════════════ */

const API = 'https://streamed.pk/api';

/* ── SPORTS ── */
const SPORTS = [
  { id:'all',          label:'Tout',        emoji:'🔥' },
  { id:'football',     label:'Football',    emoji:'⚽' },
  { id:'basketball',   label:'Basketball',  emoji:'🏀' },
  { id:'fight',        label:'Combat',      emoji:'🥊' },
  { id:'hockey',       label:'Hockey',      emoji:'🏒' },
  { id:'cricket',      label:'Cricket',     emoji:'🏏' },
  { id:'tennis',       label:'Tennis',      emoji:'🎾' },
  { id:'rugby',        label:'Rugby',       emoji:'🏉' },
  { id:'motor-sports', label:'Moto',        emoji:'🏎' },
  { id:'baseball',     label:'Baseball',    emoji:'⚾' },
  { id:'golf',         label:'Golf',        emoji:'⛳' },
  { id:'darts',        label:'Fléchettes',  emoji:'🎯' },
];

const EMOJI = {
  football:'⚽', basketball:'🏀', fight:'🥊', hockey:'🏒',
  cricket:'🏏', tennis:'🎾', rugby:'🏉', 'motor-sports':'🏎',
  baseball:'⚾', golf:'⛳', billiards:'🎱', afl:'🏈',
  darts:'🎯', other:'🏆',
};

/* ── STATE ── */
const state = {
  tab:      'live',
  sport:    'all',
  live:     [],
  today:    [],
  todayOnly:[],
  all:      [],
  loaded:   false,
};

/* ════════════════════════════════
   INIT
════════════════════════════════ */
function init() {
  buildSportNav();
  buildSidebarSports();
  bindSidebarItems();
  document.getElementById('refreshBtn').addEventListener('click', refresh);
  loadData();
  setInterval(loadData, 90_000);
}

/* ── BUILD UI ── */
function buildSportNav() {
  const nav = document.getElementById('sportNav');
  nav.innerHTML = SPORTS.map(s =>
    `<button class="chip ${s.id === 'all' ? 'active' : ''}"
             data-sport="${s.id}"
             onclick="setSport('${s.id}', this)">
       ${s.emoji} ${s.label}
     </button>`
  ).join('');
}

function buildSidebarSports() {
  const el = document.getElementById('sidebarSports');
  el.innerHTML = SPORTS.filter(s => s.id !== 'all').map(s =>
    `<div class="sidebar-item" data-sport="${s.id}" onclick="setSport('${s.id}')">
       <span class="si-icon">${s.emoji}</span>
       <span>${s.label}</span>
     </div>`
  ).join('');
}

function bindSidebarItems() {
  document.querySelectorAll('.sidebar-item[data-tab]').forEach(el => {
    el.addEventListener('click', () => setTab(el.dataset.tab));
  });
}

/* ════════════════════════════════
   DATA
════════════════════════════════ */
async function loadData() {
  if (!state.loaded) renderLoading();
  try {
    const [live, today] = await Promise.all([
      fetchJSON(`${API}/matches/live`),
      fetchJSON(`${API}/matches/all-today`),
    ]);

    state.live    = live  || [];
    state.today   = today || [];
    state.loaded  = true;

    const liveIds  = new Set(state.live.map(m => m.id));
    state.todayOnly = state.today.filter(m => !liveIds.has(m.id));

    // Update sidebar badges
    document.getElementById('liveBadge').textContent  = state.live.length;
    document.getElementById('todayBadge').textContent = state.todayOnly.length;

    render();
  } catch (err) {
    console.error('Erreur de chargement :', err);
    renderError();
  }
}

async function loadAllMatches() {
  if (state.all.length) { render(); return; }
  try {
    state.all = await fetchJSON(`${API}/matches/all`) || [];
    render();
  } catch {
    renderError();
  }
}

async function fetchJSON(url) {
  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
}

function refresh() {
  state.loaded = false;
  renderLoading();
  loadData();
}

/* ════════════════════════════════
   NAVIGATION
════════════════════════════════ */
function setTab(tab) {
  state.tab = tab;

  // Sidebar highlight
  document.querySelectorAll('.sidebar-item[data-tab]').forEach(el => {
    el.classList.toggle('active', el.dataset.tab === tab);
  });

  if (tab === 'schedule') loadAllMatches();
  else render();
}

function setSport(sport, chipEl) {
  state.sport = sport;

  // Chips highlight
  document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
  if (chipEl) {
    chipEl.classList.add('active');
  } else {
    const match = document.querySelector(`.chip[data-sport="${sport}"]`);
    if (match) match.classList.add('active');
  }

  render();
}

/* ════════════════════════════════
   RENDER ROUTER
════════════════════════════════ */
function render() {
  const c = document.getElementById('content');
  if (!state.loaded && state.tab !== 'search') { renderLoading(); return; }

  switch (state.tab) {
    case 'live':     renderLive(c);     break;
    case 'today':    renderToday(c);    break;
    case 'schedule': renderSchedule(c); break;
    case 'search':   renderSearch(c);   break;
  }
}

/* ── TABS HTML ── */
function tabsHTML(active) {
  const tabs = [
    { id:'live',     label:'🔴 Direct'       },
    { id:'today',    label:"📅 Aujourd'hui"  },
    { id:'schedule', label:'🗓 Programme'    },
    { id:'search',   label:'🔍 Recherche'    },
  ];
  return `<div class="nav-tabs">
    ${tabs.map(t =>
      `<div class="nav-tab ${t.id === active ? 'active' : ''}"
            onclick="setTab('${t.id}')">${t.label}</div>`
    ).join('')}
  </div>`;
}

/* ── FILTER BY SPORT ── */
function filterBySport(arr) {
  if (state.sport === 'all') return arr;
  return arr.filter(m => m.category === state.sport);
}

/* ════════════════════════════════
   PAGES
════════════════════════════════ */
function renderLive(c) {
  const matches = filterBySport(state.live);

  if (!matches.length) {
    c.innerHTML = tabsHTML('live') + emptyHTML('😴', 'Aucun match en direct pour ce sport.');
    return;
  }

  const [featured, ...rest] = matches;

  c.innerHTML = tabsHTML('live')
    + heroCardHTML(featured)
    + sectionHdHTML('🔴 Tous les matchs en direct', `${matches.length} matchs`)
    + `<div class="match-grid">${rest.map(m => matchCardHTML(m, true)).join('')}</div>`;
}

function renderToday(c) {
  const matches = filterBySport(state.todayOnly);

  if (!matches.length) {
    c.innerHTML = tabsHTML('today') + emptyHTML('📅', 'Aucun autre match prévu aujourd\'hui.');
    return;
  }

  c.innerHTML = tabsHTML('today')
    + sectionHdHTML("📅 Matchs d'aujourd'hui", `${matches.length} matchs`)
    + `<div class="match-grid">${matches.map(m => matchCardHTML(m, false)).join('')}</div>`;
}

function renderSchedule(c) {
  if (!state.all.length) {
    c.innerHTML = tabsHTML('schedule') + emptyHTML('⏳', 'Chargement du programme…');
    return;
  }

  const matches = filterBySport(state.all);

  // Group by date label
  const groups = {};
  const today    = startOfDay(new Date());
  const tomorrow = startOfDay(new Date(today.getTime() + 86_400_000));

  matches.forEach(m => {
    const d = startOfDay(new Date(m.date));
    let label;
    if (d.getTime() === today.getTime())    label = "Aujourd'hui";
    else if (d.getTime() === tomorrow.getTime()) label = 'Demain';
    else label = new Date(m.date).toLocaleDateString('fr-FR', {
      weekday:'long', day:'numeric', month:'long'
    });
    if (!groups[label]) groups[label] = [];
    groups[label].push(m);
  });

  const html = Object.entries(groups).map(([lbl, ms]) =>
    `<div class="date-group">
       <div class="date-label">${lbl}</div>
       <div class="match-grid">${ms.map(m => matchCardHTML(m, false)).join('')}</div>
     </div>`
  ).join('');

  c.innerHTML = tabsHTML('schedule')
    + (html || emptyHTML('🗓', 'Aucun match dans le programme.'));
}

function renderSearch(c) {
  c.innerHTML = tabsHTML('search')
    + `<div class="search-wrap">
         <span class="search-icon">🔍</span>
         <input class="search-input" id="searchInput"
           placeholder="Équipe, sport, compétition…"
           autocomplete="off" autofocus>
       </div>
       <div id="searchResults">
         ${emptyHTML('🏆', 'Recherche un match, une équipe ou un sport')}
       </div>`;

  document.getElementById('searchInput').addEventListener('input', e => {
    doSearch(e.target.value);
  });
}

async function doSearch(query) {
  const el = document.getElementById('searchResults');
  if (!el) return;

  if (query.length < 2) {
    el.innerHTML = emptyHTML('🏆', 'Tape au moins 2 caractères');
    return;
  }

  el.innerHTML = `<div class="empty-state"><div class="spinner"></div></div>`;

  try {
    if (!state.all.length) {
      state.all = await fetchJSON(`${API}/matches/all`) || [];
    }
    const q = query.toLowerCase();
    const results = state.all.filter(m =>
      m.title?.toLowerCase().includes(q)          ||
      m.category?.toLowerCase().includes(q)       ||
      m.teams?.home?.name?.toLowerCase().includes(q) ||
      m.teams?.away?.name?.toLowerCase().includes(q)
    );

    if (!results.length) {
      el.innerHTML = emptyHTML('😕', `Aucun résultat pour « ${esc(query)} »`);
    } else {
      el.innerHTML = sectionHdHTML(`${results.length} résultat${results.length > 1 ? 's' : ''}`, '')
        + `<div class="match-grid">${results.map(m => matchCardHTML(m, false)).join('')}</div>`;
    }
  } catch {
    el.innerHTML = emptyHTML('📡', 'Erreur de chargement.');
  }
}

/* ════════════════════════════════
   HTML BUILDERS
════════════════════════════════ */
function heroCardHTML(m) {
  const home  = teamName(m, 'home');
  const away  = teamName(m, 'away');
  const emoji = EMOJI[m.category] || '🏆';
  const srcs  = m.sources?.length || 1;

  return `
  <div class="hero-card" onclick="openPlayer('${encodeMatch(m)}')">
    <div class="hero-inner">
      <div class="hero-teams">
        <div class="hero-team">
          <div class="hero-badge">${emoji}</div>
          <div class="hero-name">${esc(home)}</div>
        </div>
        <div class="hero-vs">VS</div>
        <div class="hero-team">
          <div class="hero-badge">${emoji}</div>
          <div class="hero-name">${esc(away)}</div>
        </div>
      </div>
      <div class="hero-meta">
        <span class="live-badge"><span class="live-dot"></span>LIVE</span>
        <span class="hero-cat">${esc(m.category || 'Sport')}</span>
        <span class="hero-srcs">${srcs} flux disponible${srcs > 1 ? 's' : ''}</span>
      </div>
    </div>
  </div>`;
}

function matchCardHTML(m, isLive) {
  const emoji = EMOJI[m.category] || '🏆';
  const time  = m.date
    ? new Date(m.date).toLocaleTimeString('fr', { hour:'2-digit', minute:'2-digit' })
    : '—';
  const srcs  = m.sources?.length || 0;

  return `
  <div class="mcard ${isLive ? 'is-live' : ''}"
       onclick="openPlayer('${encodeMatch(m)}')">
    <div class="mcard-top">
      <span class="mcard-cat">${emoji} ${esc(m.category || 'sport')}</span>
      ${isLive
        ? `<span class="live-badge"><span class="live-dot"></span>LIVE</span>`
        : `<span class="mcard-time">${time}</span>`}
    </div>
    <div class="mcard-teams">
      <div class="mcard-emoji">${emoji}</div>
      <div class="mcard-info">
        <div class="mcard-title">${esc(m.title || 'Match')}</div>
        <div class="mcard-sub">${srcs} flux · ${esc(m.category || 'sport')}</div>
      </div>
    </div>
  </div>`;
}

function sectionHdHTML(title, count) {
  return `<div class="section-hd">
    <h2>${title}</h2>
    ${count ? `<span class="section-count">${count}</span>` : ''}
  </div>`;
}

function emptyHTML(icon, text, retry = false) {
  return `<div class="empty-state">
    <div class="empty-icon">${icon}</div>
    <div class="empty-text">${text}</div>
    ${retry ? `<button class="retry-btn" onclick="refresh()">Réessayer</button>` : ''}
  </div>`;
}

/* ════════════════════════════════
   PLAYER NAVIGATION
════════════════════════════════ */
function openPlayer(encoded) {
  // Sauvegarde du match dans sessionStorage pour player.html
  sessionStorage.setItem('ndama_match', encoded);
  window.location.href = 'pages/player.html';
}

/* ════════════════════════════════
   HELPERS
════════════════════════════════ */
function teamName(m, side) {
  return m.teams?.[side]?.name
    || m.title?.split(' vs ')?.[side === 'home' ? 0 : 1]
    || (side === 'home' ? 'Équipe A' : 'Équipe B');
}

function encodeMatch(m) {
  try {
    return btoa(unescape(encodeURIComponent(JSON.stringify(m))));
  } catch { return ''; }
}

function esc(str) {
  return String(str ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function startOfDay(date) {
  const d = new Date(date);
  d.setHours(0, 0, 0, 0);
  return d;
}

/* ── LOADING / ERROR ── */
function renderLoading() {
  document.getElementById('content').innerHTML =
    `<div class="match-grid">
       ${Array(8).fill('<div class="skel" style="height:120px"></div>').join('')}
     </div>`;
}

function renderError() {
  document.getElementById('content').innerHTML =
    emptyHTML('📡', 'Impossible de charger les matchs.<br>Vérifie ta connexion.', true);
}

/* ── START ── */
init();
