/* ═══════════════════════════════════════════════
   CodeWalker Map Sorter — app.js  (sem CDN externo)
   ═══════════════════════════════════════════════ */

'use strict';

// ─────────────────────────────────────────────
//  SVG icons inline (sem Font Awesome CDN)
// ─────────────────────────────────────────────
const ICONS = {
  map:       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M9 20l-5.447-2.724A1 1 0 013 16.382V5.618a1 1 0 011.447-.894L9 7m0 13l6-3m-6 3V7m6 10l4.553 2.276A1 1 0 0021 18.382V7.618a1 1 0 00-.553-.894L15 4m0 13V4m0 0L9 7"/></svg>`,
  file:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M14 2H6a2 2 0 00-2 2v16a2 2 0 002 2h12a2 2 0 002-2V8z"/><polyline points="14 2 14 8 20 8"/></svg>`,
  code:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><polyline points="16 18 22 12 16 6"/><polyline points="8 6 2 12 8 18"/></svg>`,
  shield:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>`,
  box:       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M21 16V8a2 2 0 00-1-1.73l-7-4a2 2 0 00-2 0l-7 4A2 2 0 003 8v8a2 2 0 001 1.73l7 4a2 2 0 002 0l7-4A2 2 0 0021 16z"/></svg>`,
  image:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="8.5" cy="8.5" r="1.5"/><polyline points="21 15 16 10 5 21"/></svg>`,
  car:       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><rect x="1" y="3" width="15" height="13"/><polygon points="16 8 20 8 23 11 23 16 16 16 16 8"/><circle cx="5.5" cy="18.5" r="2.5"/><circle cx="18.5" cy="18.5" r="2.5"/></svg>`,
  road:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><line x1="3" y1="12" x2="21" y2="12"/><line x1="3" y1="6" x2="21" y2="6"/><line x1="3" y1="18" x2="21" y2="18"/></svg>`,
  layers:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>`,
  script:    `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M17 3a2.828 2.828 0 114 4L7.5 20.5 2 22l1.5-5.5L17 3z"/></svg>`,
  eye:       `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M1 12s4-8 11-8 11 8 11 8-4 8-11 8-11-8-11-8z"/><circle cx="12" cy="12" r="3"/></svg>`,
  edit:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M11 4H4a2 2 0 00-2 2v14a2 2 0 002 2h14a2 2 0 002-2v-7"/><path d="M18.5 2.5a2.121 2.121 0 013 3L12 15l-4 1 1-4 9.5-9.5z"/></svg>`,
  chevron:   `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><polyline points="9 18 15 12 9 6"/></svg>`,
  check:     `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><polyline points="20 6 9 17 4 12"/></svg>`,
  x:         `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/></svg>`,
  info:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>`,
  warn:      `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:14px;height:14px"><path d="M10.29 3.86L1.82 18a2 2 0 001.71 3h16.94a2 2 0 001.71-3L13.71 3.86a2 2 0 00-3.42 0z"/><line x1="12" y1="9" x2="12" y2="13"/><line x1="12" y1="17" x2="12.01" y2="17"/></svg>`,
  spinner:   `<svg class="spin" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:16px;height:16px"><path d="M12 2v4M12 18v4M4.93 4.93l2.83 2.83M16.24 16.24l2.83 2.83M2 12h4M18 12h4M4.93 19.07l2.83-2.83M16.24 7.76l2.83-2.83"/></svg>`,
};

// ─────────────────────────────────────────────
//  State
// ─────────────────────────────────────────────
const State = {
  sessionId: null,
  resources: [],
  unclassified: [],
  stats: {},
  filter: 'all',
  searchQuery: '',
  expandedCards: new Set(),
  activeTab: {},
  renameTarget: null,
  inputMode: 'files',   // 'files' | 'url'
};

// ─────────────────────────────────────────────
//  Extension → style mapping
// ─────────────────────────────────────────────
const EXT_MAP = {
  '.ymap': { cls: 'ext-ymap',  label: '.ymap',  icon: 'map' },
  '.ytyp': { cls: 'ext-ytyp',  label: '.ytyp',  icon: 'layers' },
  '.ybn':  { cls: 'ext-ybn',   label: '.ybn',   icon: 'shield' },
  '.ydr':  { cls: 'ext-ydr',   label: '.ydr',   icon: 'box' },
  '.ydd':  { cls: 'ext-ydd',   label: '.ydd',   icon: 'layers' },
  '.ytd':  { cls: 'ext-ytd',   label: '.ytd',   icon: 'image' },
  '.yft':  { cls: 'ext-yft',   label: '.yft',   icon: 'car' },
  '.ymf':  { cls: 'ext-ymf',   label: '.ymf',   icon: 'file' },
  '.ynd':  { cls: 'ext-ynd',   label: '.ynd',   icon: 'road' },
  '.ynv':  { cls: 'ext-ynd',   label: '.ynv',   icon: 'road' },
  '.ycd':  { cls: 'ext-ycd',   label: '.ycd',   icon: 'file' },
  '.yld':  { cls: 'ext-ycd',   label: '.yld',   icon: 'file' },
  '.meta': { cls: 'ext-meta',  label: '.meta',  icon: 'code' },
  '.xml':  { cls: 'ext-meta',  label: '.xml',   icon: 'code' },
  '.lua':  { cls: 'ext-lua',   label: '.lua',   icon: 'script' },
};

function extInfo(filename) {
  const dot = filename.lastIndexOf('.');
  if (dot === -1) return { cls: 'ext-other', label: '?', icon: 'file' };
  const ext = filename.slice(dot).toLowerCase();
  return EXT_MAP[ext] || { cls: 'ext-other', label: ext, icon: 'file' };
}

// ─────────────────────────────────────────────
//  Toast
// ─────────────────────────────────────────────
function toast(msg, type = 'info', duration = 3500) {
  const iconMap = { success: 'check', error: 'x', info: 'info', warn: 'warn' };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `${ICONS[iconMap[type] || 'info']} <span>${msg}</span>`;
  document.getElementById('toast-container').appendChild(t);
  setTimeout(() => {
    t.style.animation = 'toast-out .3s ease forwards';
    setTimeout(() => t.remove(), 350);
  }, duration);
}

// ─────────────────────────────────────────────
//  DOM helpers
// ─────────────────────────────────────────────
const $ = id => document.getElementById(id);

function animateNumber(el, from, to, duration = 700) {
  const start = performance.now();
  const update = now => {
    const t = Math.min((now - start) / duration, 1);
    const ease = t < .5 ? 2 * t * t : -1 + (4 - 2 * t) * t;
    el.textContent = Math.round(from + (to - from) * ease);
    if (t < 1) requestAnimationFrame(update);
  };
  requestAnimationFrame(update);
}

// ─────────────────────────────────────────────
//  Input Tabs (Arquivos / URL)
// ─────────────────────────────────────────────
function initInputTabs() {
  document.querySelectorAll('.input-tab').forEach(tab => {
    tab.addEventListener('click', () => {
      document.querySelectorAll('.input-tab').forEach(t => t.classList.remove('active'));
      tab.classList.add('active');
      State.inputMode = tab.dataset.tab;

      $('panel-files').style.display = State.inputMode === 'files' ? '' : 'none';
      $('panel-url').style.display   = State.inputMode === 'url'   ? '' : 'none';

      // Revalida o botão Analisar
      updateAnalyzeBtn();
    });
  });
}

function updateAnalyzeBtn() {
  const btn = $('btn-analyze');
  if (State.inputMode === 'files') {
    btn.disabled = selectedFiles.length === 0;
  } else {
    btn.disabled = !($('url-input').value.trim());
  }
}

// ─────────────────────────────────────────────
//  Fetch via URL
// ─────────────────────────────────────────────
async function doFetchUrl() {
  const url = $('url-input').value.trim();
  if (!url) return;

  const btn = $('btn-analyze');
  const loadBtn = $('btn-load-url');
  const origLoadHTML = loadBtn.innerHTML;
  loadBtn.innerHTML = `${ICONS.spinner} Carregando…`;
  loadBtn.disabled = true;
  btn.innerHTML = `${ICONS.spinner} Buscando arquivos…`;
  btn.disabled = true;

  $('upload-progress').style.display = '';
  setProgress(10, 'Conectando…');

  // Mostra status
  const statusBox = $('url-status');
  const statusInner = $('url-status-inner');
  statusBox.style.display = '';
  statusInner.innerHTML = `${ICONS.spinner} Carregando <code>${escHtml(url)}</code>…`;

  try {
    setProgress(30, 'Baixando arquivos…');

    const resp = await fetchWithRetry('/api/fetch-url', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        url,
        session_id: State.sessionId || undefined,
      }),
    }, 2);

    const data = await resp.json();

    if (!resp.ok) {
      throw new Error(data.error || `HTTP ${resp.status}`);
    }

    setProgress(90, 'Analisando arquivos…');

    // Monta log de status
    let logHtml = `<span class="status-ok">✓ ${data.fetched_files} arquivo(s) encontrado(s) e analisado(s).</span>`;
    if (data.fetch_log && data.fetch_log.length) {
      logHtml += '<br>' + data.fetch_log.map(l =>
        l.startsWith('⚠') ? `<span class="status-warn">${escHtml(l)}</span>` : `<span>${escHtml(l)}</span>`
      ).join('<br>');
    }
    statusInner.innerHTML = logHtml;

    setProgress(100, 'Análise concluída!');

    State.sessionId    = data.session_id;
    State.resources    = data.resources || [];
    State.unclassified = data.unclassified || [];
    State.stats        = data;

    setTimeout(() => {
      $('upload-progress').style.display = 'none';
      showResults(data);
    }, 400);

  } catch (e) {
    $('upload-progress').style.display = 'none';
    statusInner.innerHTML = `<span class="status-err">✗ ${escHtml(e.message)}</span>`;
    toast(`Erro: ${e.message}`, 'error', 7000);
    btn.innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px;height:18px"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg> Analisar e Organizar`;
    btn.disabled = false;
  } finally {
    loadBtn.innerHTML = origLoadHTML;
    loadBtn.disabled = false;
  }
}

// ─────────────────────────────────────────────
//  File selection & drop zone
// ─────────────────────────────────────────────
let selectedFiles = [];

function initDropZone() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = $('file-input');

  $('btn-choose-files').addEventListener('click', () => fileInput.click());
  fileInput.addEventListener('change', () => handleFiles([...fileInput.files]));

  dropZone.addEventListener('dragover', e => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });
  dropZone.addEventListener('dragleave', e => {
    if (!dropZone.contains(e.relatedTarget)) dropZone.classList.remove('drag-over');
  });
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    handleFiles([...e.dataTransfer.files]);
  });

  $('btn-clear-files').addEventListener('click', () => {
    selectedFiles = [];
    fileInput.value = '';
    $('drop-zone-preview').style.display = 'none';
    $('drop-zone-content').style.display = '';
    updateAnalyzeBtn();
  });
}

function handleFiles(files) {
  if (!files.length) return;
  selectedFiles = files;
  $('drop-zone-preview').style.display = '';
  $('drop-zone-content').style.display = 'none';
  const n = files.length;
  $('preview-count').textContent = `${n} arquivo${n !== 1 ? 's' : ''} selecionado${n !== 1 ? 's' : ''}`;
  updateAnalyzeBtn();
}

// ─────────────────────────────────────────────
//  Upload em lotes para evitar timeout/reset
//  Envia 200 arquivos por vez, aguarda resposta,
//  depois consolida resultados localmente
// ─────────────────────────────────────────────
const BATCH_SIZE = 150; // arquivos por lote

async function doAnalyze() {
  if (!selectedFiles.length) return;

  const btn = $('btn-analyze');
  btn.innerHTML = `${ICONS.spinner} Analisando…`;
  btn.disabled = true;

  $('upload-progress').style.display = '';
  setProgress(0, 'Preparando envio…');

  try {
    // Divide em lotes
    const batches = [];
    for (let i = 0; i < selectedFiles.length; i += BATCH_SIZE) {
      batches.push(selectedFiles.slice(i, i + BATCH_SIZE));
    }

    let sessionId = null;
    let lastData = null;

    for (let bi = 0; bi < batches.length; bi++) {
      const batch = batches[bi];
      const pct = Math.round((bi / batches.length) * 85);
      setProgress(pct, `Enviando lote ${bi + 1}/${batches.length} (${batch.length} arquivos)…`);

      const formData = new FormData();
      batch.forEach(f => formData.append('files', f, f.name));
      if (sessionId) formData.append('session_id', sessionId);

      const resp = await fetchWithRetry('/api/upload', {
        method: 'POST',
        body: formData,
      }, 3);

      if (!resp.ok) {
        const err = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
        throw new Error(err.error || `HTTP ${resp.status}`);
      }

      lastData = await resp.json();
      sessionId = lastData.session_id;
    }

    setProgress(100, 'Análise concluída!');

    State.sessionId = lastData.session_id;
    State.resources = lastData.resources || [];
    State.unclassified = lastData.unclassified || [];
    State.stats = lastData;

    setTimeout(() => {
      $('upload-progress').style.display = 'none';
      showResults(lastData);
    }, 400);

  } catch (e) {
    $('upload-progress').style.display = 'none';
    toast(`Erro no upload: ${e.message}`, 'error', 6000);
    btn.innerHTML = `${ICONS.chevron} Analisar e Organizar`;
    btn.disabled = false;
  }
}

// Retry com backoff exponencial
async function fetchWithRetry(url, options, retries = 3) {
  let lastErr;
  for (let i = 0; i < retries; i++) {
    try {
      const resp = await fetch(url, options);
      return resp;
    } catch (e) {
      lastErr = e;
      if (i < retries - 1) await new Promise(r => setTimeout(r, 500 * (i + 1)));
    }
  }
  throw lastErr;
}

function setProgress(pct, label) {
  $('progress-bar-inner').style.width = pct + '%';
  $('progress-label').textContent = label;
}

// ─────────────────────────────────────────────
//  Show Results
// ─────────────────────────────────────────────
function showResults(data) {
  $('step-upload').style.display = 'none';
  $('step-results').style.display = '';

  animateNumber($('stat-resources'),    0, data.total_resources);
  animateNumber($('stat-total-files'),  0, data.total_uploaded);
  animateNumber($('stat-unclassified'), 0, data.total_unclassified);

  const ymfCount  = (data.resources || []).filter(r => r.method === 'YMF').length;
  const nameCount = (data.resources || []).filter(r => r.method === 'NAME').length;
  animateNumber($('stat-method-ymf'),  0, ymfCount);
  animateNumber($('stat-method-name'), 0, nameCount);

  renderExtSummary(data.extension_summary || {});
  renderResources();

  if ((data.unclassified || []).length > 0) {
    $('unclassified-section').style.display = '';
    $('unclassified-title').textContent = `Arquivos Não Classificados (${data.unclassified.length})`;
    renderUnclassified(data.unclassified);
  }

  toast(`${data.total_resources} recursos detectados em ${data.total_uploaded} arquivos`, 'success');
}

// ─────────────────────────────────────────────
//  Ext Summary Pills
// ─────────────────────────────────────────────
function renderExtSummary(summary) {
  const c = $('ext-summary');
  c.innerHTML = '';
  Object.entries(summary).forEach(([ext, count]) => {
    const info = EXT_MAP[ext] || { cls: 'ext-other', label: ext };
    const pill = document.createElement('span');
    pill.className = `ext-pill ${info.cls}`;
    pill.innerHTML = `<span>${info.label}</span><strong>${count}</strong>`;
    c.appendChild(pill);
  });
}

// ─────────────────────────────────────────────
//  Render Resources
// ─────────────────────────────────────────────
function renderResources() {
  const list = $('resources-list');
  const query = State.searchQuery.toLowerCase();
  const filter = State.filter;

  const filtered = State.resources.filter(r => {
    const matchSearch = !query || r.name.toLowerCase().includes(query);
    const matchFilter = filter === 'all' || r.method === filter;
    return matchSearch && matchFilter;
  });

  if (!filtered.length) {
    list.innerHTML = `<div class="empty-state">${ICONS.info}<p>Nenhum recurso com os filtros aplicados.</p></div>`;
    return;
  }

  list.innerHTML = '';
  filtered.forEach(r => list.appendChild(buildResourceCard(r)));
}

// ─────────────────────────────────────────────
//  Build Resource Card
// ─────────────────────────────────────────────
const METHOD_CFG = {
  YMF:  { cls: 'method-ymf',  iconKey: 'file',   title: 'Detectado via _manifest.ymf' },
  XML:  { cls: 'method-xml',  iconKey: 'code',   title: 'Detectado via análise XML' },
  NAME: { cls: 'method-name', iconKey: 'layers', title: 'Detectado via nome do arquivo' },
};

function buildResourceCard(resource) {
  const isExpanded = State.expandedCards.has(resource.name);
  const card = document.createElement('div');
  card.className = `resource-card${isExpanded ? ' expanded' : ''}`;
  card.dataset.name = resource.name;

  const mi = METHOD_CFG[resource.method] || METHOD_CFG.NAME;

  const extEntries = Object.entries(resource.extensions || {})
    .sort((a, b) => b[1] - a[1]).slice(0, 6);
  const extBadgesHtml = extEntries.map(([ext, cnt]) => {
    const info = EXT_MAP[ext] || { cls: 'ext-other', label: ext };
    return `<span class="ext-badge ${info.cls}">${info.label} <strong>${cnt}</strong></span>`;
  }).join('');

  const streamCount = resource.stream_files.length;
  const metaCount   = resource.meta_files.length;

  card.innerHTML = `
    <div class="card-header">
      <span class="card-toggle">${ICONS.chevron}</span>
      <div class="card-icon ${mi.cls}" title="${mi.title}">${ICONS[mi.iconKey]}</div>
      <div class="card-info">
        <div class="card-name">${escHtml(resource.name)}</div>
        <div class="card-meta">
          <span class="method-badge ${resource.method.toLowerCase()}">${resource.method}</span>
          &nbsp;${resource.total_files} arquivo${resource.total_files !== 1 ? 's' : ''}
          ${streamCount ? ` · ${streamCount} stream` : ''}
          ${metaCount   ? ` · ${metaCount} meta` : ''}
        </div>
      </div>
      <div class="card-ext-badges">${extBadgesHtml}</div>
      <div class="card-actions">
        <button class="btn btn-ghost btn-sm btn-icon" title="Preview fxmanifest.lua"
                data-action="preview" data-name="${escAttr(resource.name)}">${ICONS.eye}</button>
        <button class="btn btn-ghost btn-sm btn-icon" title="Renomear recurso"
                data-action="rename" data-name="${escAttr(resource.name)}">${ICONS.edit}</button>
      </div>
    </div>
    <div class="card-body">${buildCardBody(resource)}</div>`;

  card.querySelector('.card-header').addEventListener('click', e => {
    if (e.target.closest('.card-actions')) return;
    toggleCard(card, resource.name);
  });

  card.querySelectorAll('[data-action]').forEach(btn => {
    btn.addEventListener('click', e => {
      e.stopPropagation();
      const name = btn.dataset.name;
      if (btn.dataset.action === 'preview') previewManifest(name);
      if (btn.dataset.action === 'rename')  openRenameModal(name);
    });
  });

  return card;
}

function buildCardBody(resource) {
  const activeTab = State.activeTab[resource.name] || 'stream';

  const tabs = [];
  if (resource.stream_files.length)  tabs.push({ id: 'stream',  label: 'Stream',  count: resource.stream_files.length });
  if (resource.meta_files.length)    tabs.push({ id: 'meta',    label: 'Meta',    count: resource.meta_files.length });
  if (resource.script_files.length)  tabs.push({ id: 'scripts', label: 'Scripts', count: resource.script_files.length });
  if (!tabs.length) tabs.push({ id: 'stream', label: 'Stream', count: 0 });

  const tabsHtml = tabs.map(t =>
    `<div class="file-tab${activeTab === t.id ? ' active' : ''}" data-tab="${t.id}" data-resource="${escAttr(resource.name)}">
      ${t.label}<span class="tab-count">${t.count}</span>
    </div>`).join('');

  const panelsHtml = tabs.map(t => {
    const files = t.id === 'stream' ? resource.stream_files
                : t.id === 'meta'   ? resource.meta_files
                : resource.script_files;
    const chips = files.map(f => {
      const info = extInfo(f);
      const ext = f.slice(f.lastIndexOf('.')).toLowerCase();
      return `<span class="file-chip" title="${escHtml(f)}">
        <span class="chip-ext ${info.cls}">${ext}</span>${escHtml(f.slice(0, f.lastIndexOf('.')) || f)}
      </span>`;
    }).join('');
    return `<div class="tab-panel${activeTab === t.id ? ' active' : ''}" data-tab="${t.id}">
      <div class="file-grid">${chips || '<span class="no-files">Sem arquivos</span>'}</div>
    </div>`;
  }).join('');

  return `<div class="file-tabs" data-resource="${escAttr(resource.name)}">${tabsHtml}</div>${panelsHtml}`;
}

function toggleCard(card, name) {
  card.classList.toggle('expanded');
  if (card.classList.contains('expanded')) State.expandedCards.add(name);
  else State.expandedCards.delete(name);
}

// Tab switching (delegated)
document.addEventListener('click', e => {
  const tab = e.target.closest('.file-tab');
  if (!tab) return;
  const rName = tab.dataset.resource;
  const tabId = tab.dataset.tab;
  State.activeTab[rName] = tabId;
  const card = document.querySelector(`.resource-card[data-name="${CSS.escape(rName)}"]`);
  if (!card) return;
  card.querySelectorAll('.file-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
  card.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.dataset.tab === tabId));
});

// ─────────────────────────────────────────────
//  Unclassified
// ─────────────────────────────────────────────
function renderUnclassified(files) {
  const body = $('unclassified-body');
  body.innerHTML = files.map(f =>
    `<span class="file-chip" title="${escHtml(f)}" style="border-color:rgba(210,153,34,.3)">
      <span class="chip-ext ext-other">${f.slice(f.lastIndexOf('.')).toLowerCase() || '?'}</span>
      ${escHtml(f)}
    </span>`).join('');

  const hdr = $('unclassified-header');
  hdr.addEventListener('click', () => {
    $('unclassified-section').classList.toggle('collapsed');
  });
}

// ─────────────────────────────────────────────
//  Manifest Preview
// ─────────────────────────────────────────────
async function previewManifest(resourceName) {
  if (!State.sessionId) return;
  try {
    const resp = await fetch(`/api/session/${State.sessionId}/manifest_preview/${encodeURIComponent(resourceName)}`);
    const data = await resp.json();
    if (data.error) throw new Error(data.error);
    $('manifest-preview-content').textContent = data.content;
    $('modal-manifest').style.display = 'flex';
  } catch (e) {
    toast(`Erro: ${e.message}`, 'error');
  }
}

// ─────────────────────────────────────────────
//  Rename
// ─────────────────────────────────────────────
function openRenameModal(resourceName) {
  State.renameTarget = resourceName;
  $('rename-input').value = resourceName;
  $('modal-rename').style.display = 'flex';
  setTimeout(() => { $('rename-input').focus(); $('rename-input').select(); }, 60);
}

async function confirmRename() {
  const newName = $('rename-input').value.trim();
  if (!newName || !State.renameTarget || !State.sessionId) return;
  try {
    const resp = await fetch(`/api/session/${State.sessionId}/rename`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ old_name: State.renameTarget, new_name: newName }),
    });
    const data = await resp.json();
    if (data.error) throw new Error(data.error);
    const r = State.resources.find(r => r.name === State.renameTarget);
    if (r) {
      if (State.expandedCards.has(r.name)) { State.expandedCards.delete(r.name); State.expandedCards.add(newName); }
      r.name = newName;
    }
    State.renameTarget = null;
    $('modal-rename').style.display = 'none';
    renderResources();
    toast(`Recurso renomeado para "${newName}"`, 'success');
  } catch (e) {
    toast(`Erro: ${e.message}`, 'error');
  }
}

// ─────────────────────────────────────────────
//  Download ZIP
// ─────────────────────────────────────────────
async function downloadZip() {
  if (!State.sessionId) return;
  const btn = $('btn-download');
  const origHTML = btn.innerHTML;
  btn.innerHTML = `${ICONS.spinner} Gerando ZIP…`;
  btn.disabled = true;

  try {
    const resp = await fetch(`/api/session/${State.sessionId}/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        include_fxmanifest:   $('opt-fxmanifest').checked,
        include_unclassified: $('opt-unclassified').checked,
      }),
    });
    if (!resp.ok) {
      const err = await resp.json().catch(() => ({ error: `HTTP ${resp.status}` }));
      throw new Error(err.error || `HTTP ${resp.status}`);
    }
    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url; a.download = 'mapas_organizados.zip';
    document.body.appendChild(a); a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
    toast('ZIP baixado com sucesso!', 'success');
  } catch (e) {
    toast(`Erro: ${e.message}`, 'error');
  } finally {
    btn.innerHTML = origHTML;
    btn.disabled = false;
  }
}

// ─────────────────────────────────────────────
//  Filters & Search
// ─────────────────────────────────────────────
function initFilters() {
  $('search-input').addEventListener('input', e => {
    State.searchQuery = e.target.value;
    renderResources();
  });
  document.querySelectorAll('.chip').forEach(chip => {
    chip.addEventListener('click', () => {
      document.querySelectorAll('.chip').forEach(c => c.classList.remove('active'));
      chip.classList.add('active');
      State.filter = chip.dataset.filter;
      renderResources();
    });
  });
  $('btn-expand-all').addEventListener('click', () => {
    State.resources.forEach(r => State.expandedCards.add(r.name));
    renderResources();
  });
  $('btn-collapse-all').addEventListener('click', () => {
    State.expandedCards.clear();
    renderResources();
  });
}

// ─────────────────────────────────────────────
//  Modals
// ─────────────────────────────────────────────
function initModals() {
  $('modal-close').addEventListener('click',          () => $('modal-manifest').style.display = 'none');
  $('modal-overlay').addEventListener('click',        () => $('modal-manifest').style.display = 'none');
  $('modal-rename-close').addEventListener('click',   () => $('modal-rename').style.display = 'none');
  $('modal-rename-overlay').addEventListener('click', () => $('modal-rename').style.display = 'none');
  $('btn-rename-confirm').addEventListener('click', confirmRename);
  $('btn-rename-cancel').addEventListener('click',  () => $('modal-rename').style.display = 'none');
  $('rename-input').addEventListener('keydown', e => {
    if (e.key === 'Enter') confirmRename();
    if (e.key === 'Escape') $('modal-rename').style.display = 'none';
  });
}

// ─────────────────────────────────────────────
//  Utility
// ─────────────────────────────────────────────
function escHtml(str) {
  return String(str).replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
}
function escAttr(str) {
  return String(str).replace(/"/g,'&quot;').replace(/'/g,'&#39;');
}

// ─────────────────────────────────────────────
//  New Session
// ─────────────────────────────────────────────
function initNewSession() {
  $('btn-new-session').addEventListener('click', async () => {
    if (State.sessionId) {
      fetch(`/api/session/${State.sessionId}`, { method: 'DELETE' }).catch(() => {});
    }
    Object.assign(State, { sessionId: null, resources: [], unclassified: [], expandedCards: new Set(), filter: 'all', searchQuery: '', inputMode: 'files' });
    selectedFiles = [];
    $('file-input').value = '';
    $('drop-zone-preview').style.display = 'none';
    $('drop-zone-content').style.display = '';
    $('btn-analyze').disabled = true;
    $('upload-progress').style.display = 'none';
    $('resources-list').innerHTML = '';
    $('step-results').style.display = 'none';
    $('step-upload').style.display = '';
    $('btn-analyze').innerHTML = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="width:18px;height:18px"><circle cx="11" cy="11" r="8"/><line x1="21" y1="21" x2="16.65" y2="16.65"/></svg> Analisar e Organizar`;
    // Volta para aba de arquivos
    document.querySelectorAll('.input-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === 'files'));
    $('panel-files').style.display = '';
    $('panel-url').style.display = 'none';
    // Limpa URL input e status
    $('url-input').value = '';
    $('url-status').style.display = 'none';
  });
}

// ─────────────────────────────────────────────
//  Init
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initInputTabs();
  initDropZone();
  initFilters();
  initModals();
  initNewSession();

  // URL input → habilita botão Analisar em tempo real
  $('url-input').addEventListener('input', updateAnalyzeBtn);

  // Botão "Carregar" no painel URL → faz fetch imediato + análise
  $('btn-load-url').addEventListener('click', () => {
    if ($('url-input').value.trim()) doFetchUrl();
  });

  // Enter no campo URL
  $('url-input').addEventListener('keydown', e => {
    if (e.key === 'Enter' && $('url-input').value.trim()) doFetchUrl();
  });

  // Botão "Analisar" — despacha conforme o modo atual
  $('btn-analyze').addEventListener('click', () => {
    if (State.inputMode === 'url') doFetchUrl();
    else doAnalyze();
  });

  $('btn-download').addEventListener('click', downloadZip);
});
