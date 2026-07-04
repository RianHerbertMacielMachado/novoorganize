/* ═══════════════════════════════════════════════
   CodeWalker Map Sorter — app.js
   ═══════════════════════════════════════════════ */

'use strict';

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
  activeTab: {},          // resourceName -> tabName
  renameTarget: null,     // resource name being renamed
};

// ─────────────────────────────────────────────
//  Extension → CSS class + color
// ─────────────────────────────────────────────
const EXT_MAP = {
  '.ymap': { cls: 'ext-ymap',  label: '.ymap',  icon: 'fa-map-pin' },
  '.ytyp': { cls: 'ext-ytyp',  label: '.ytyp',  icon: 'fa-cubes' },
  '.ybn':  { cls: 'ext-ybn',   label: '.ybn',   icon: 'fa-shield-alt' },
  '.ydr':  { cls: 'ext-ydr',   label: '.ydr',   icon: 'fa-cube' },
  '.ydd':  { cls: 'ext-ydd',   label: '.ydd',   icon: 'fa-layer-group' },
  '.ytd':  { cls: 'ext-ytd',   label: '.ytd',   icon: 'fa-image' },
  '.yft':  { cls: 'ext-yft',   label: '.yft',   icon: 'fa-car' },
  '.ymf':  { cls: 'ext-ymf',   label: '.ymf',   icon: 'fa-file-alt' },
  '.ynd':  { cls: 'ext-ynd',   label: '.ynd',   icon: 'fa-road' },
  '.ynv':  { cls: 'ext-ynd',   label: '.ynv',   icon: 'fa-road' },
  '.ycd':  { cls: 'ext-ycd',   label: '.ycd',   icon: 'fa-film' },
  '.yld':  { cls: 'ext-ycd',   label: '.yld',   icon: 'fa-link' },
  '.meta': { cls: 'ext-meta',  label: '.meta',  icon: 'fa-code' },
  '.xml':  { cls: 'ext-meta',  label: '.xml',   icon: 'fa-code' },
  '.lua':  { cls: 'ext-lua',   label: '.lua',   icon: 'fa-scroll' },
};

function extInfo(filename) {
  const ext = filename.slice(filename.lastIndexOf('.')).toLowerCase();
  return EXT_MAP[ext] || { cls: 'ext-other', label: ext || '?', icon: 'fa-file' };
}

// ─────────────────────────────────────────────
//  Toast
// ─────────────────────────────────────────────
function toast(msg, type = 'info', duration = 3500) {
  const icons = { success: 'fa-check-circle', error: 'fa-times-circle', info: 'fa-info-circle' };
  const t = document.createElement('div');
  t.className = `toast ${type}`;
  t.innerHTML = `<i class="fas ${icons[type] || icons.info}"></i> ${msg}`;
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
const show = id => { const el = $(id); if (el) el.style.display = ''; };
const hide = id => { const el = $(id); if (el) el.style.display = 'none'; };

function animateNumber(el, from, to, duration = 600) {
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
//  File selection & drop zone
// ─────────────────────────────────────────────
let selectedFiles = [];

function initDropZone() {
  const dropZone = document.getElementById('drop-zone');
  const fileInput = $('file-input');

  $('btn-choose-files').addEventListener('click', () => fileInput.click());

  fileInput.addEventListener('change', () => {
    handleFiles([...fileInput.files]);
  });

  dropZone.addEventListener('dragover', e => {
    e.preventDefault();
    dropZone.classList.add('drag-over');
  });
  dropZone.addEventListener('dragleave', () => dropZone.classList.remove('drag-over'));
  dropZone.addEventListener('drop', e => {
    e.preventDefault();
    dropZone.classList.remove('drag-over');
    handleFiles([...e.dataTransfer.files]);
  });

  $('btn-clear-files').addEventListener('click', () => {
    selectedFiles = [];
    fileInput.value = '';
    hide('drop-zone-preview');
    show('drop-zone-content');
    $('btn-analyze').disabled = true;
  });
}

function handleFiles(files) {
  if (!files.length) return;
  selectedFiles = files;
  show('drop-zone-preview');
  hide('drop-zone-content');
  $('preview-count').textContent = `${files.length} arquivo${files.length !== 1 ? 's' : ''} selecionado${files.length !== 1 ? 's' : ''}`;
  $('btn-analyze').disabled = false;
}

// ─────────────────────────────────────────────
//  Upload & Analyze
// ─────────────────────────────────────────────
async function doAnalyze() {
  if (!selectedFiles.length) return;

  const btn = $('btn-analyze');
  btn.innerHTML = '<span class="spinner"></span> Analisando...';
  btn.disabled = true;

  show('upload-progress');
  $('progress-bar-inner').style.width = '0%';
  $('progress-label').textContent = 'Enviando arquivos…';

  const formData = new FormData();
  selectedFiles.forEach(f => formData.append('files', f, f.name));

  // Simulate upload progress
  let prog = 0;
  const progTimer = setInterval(() => {
    prog = Math.min(prog + Math.random() * 8, 85);
    $('progress-bar-inner').style.width = prog + '%';
  }, 120);

  try {
    const resp = await fetch('/api/upload', {
      method: 'POST',
      body: formData,
    });

    clearInterval(progTimer);
    $('progress-bar-inner').style.width = '100%';
    $('progress-label').textContent = 'Análise concluída!';

    if (!resp.ok) {
      const err = await resp.json();
      throw new Error(err.error || 'Erro desconhecido');
    }

    const data = await resp.json();
    State.sessionId = data.session_id;
    State.resources = data.resources || [];
    State.unclassified = data.unclassified || [];
    State.stats = data;

    setTimeout(() => {
      hide('upload-progress');
      showResults(data);
    }, 400);

  } catch (e) {
    clearInterval(progTimer);
    hide('upload-progress');
    toast(`Erro: ${e.message}`, 'error', 5000);
    btn.innerHTML = '<i class="fas fa-search"></i> Analisar e Organizar';
    btn.disabled = false;
  }
}

// ─────────────────────────────────────────────
//  Show Results
// ─────────────────────────────────────────────
function showResults(data) {
  $('step-upload').style.display = 'none';
  $('step-results').style.display = '';

  // Stats
  animateNumber($('stat-resources'), 0, data.total_resources);
  animateNumber($('stat-total-files'), 0, data.total_uploaded);
  animateNumber($('stat-unclassified'), 0, data.total_unclassified);

  const ymfCount = data.resources.filter(r => r.method === 'YMF').length;
  const nameCount = data.resources.filter(r => r.method === 'NAME').length;
  animateNumber($('stat-method-ymf'), 0, ymfCount);
  animateNumber($('stat-method-name'), 0, nameCount);

  // Extension summary
  renderExtSummary(data.extension_summary);

  // Resources
  renderResources();

  // Unclassified
  if (data.unclassified.length > 0) {
    $('unclassified-section').style.display = '';
    $('unclassified-title').textContent = `Arquivos Não Classificados (${data.unclassified.length})`;
    renderUnclassified(data.unclassified);
  }

  toast(`${data.total_resources} recursos detectados em ${data.total_uploaded} arquivos`, 'success');
}

// ─────────────────────────────────────────────
//  Ext Summary Pill
// ─────────────────────────────────────────────
function renderExtSummary(summary) {
  const container = $('ext-summary');
  container.innerHTML = '';
  Object.entries(summary).forEach(([ext, count]) => {
    const info = EXT_MAP[ext] || { cls: 'ext-other', label: ext };
    const pill = document.createElement('span');
    pill.className = `ext-pill ${info.cls}`;
    pill.innerHTML = `<span>${info.label}</span><strong>${count}</strong>`;
    container.appendChild(pill);
  });
}

// ─────────────────────────────────────────────
//  Render Resources
// ─────────────────────────────────────────────
function renderResources() {
  const list = $('resources-list');
  const query = State.searchQuery.toLowerCase();
  const filter = State.filter;

  let filtered = State.resources.filter(r => {
    const matchSearch = !query || r.name.toLowerCase().includes(query);
    const matchFilter = filter === 'all' || r.method === filter;
    return matchSearch && matchFilter;
  });

  if (!filtered.length) {
    list.innerHTML = `
      <div class="empty-state">
        <i class="fas fa-search"></i>
        <p>Nenhum recurso encontrado com os filtros aplicados.</p>
      </div>`;
    return;
  }

  list.innerHTML = '';
  filtered.forEach(resource => {
    list.appendChild(buildResourceCard(resource));
  });
}

// ─────────────────────────────────────────────
//  Build Resource Card
// ─────────────────────────────────────────────
function buildResourceCard(resource) {
  const isExpanded = State.expandedCards.has(resource.name);
  const card = document.createElement('div');
  card.className = `resource-card${isExpanded ? ' expanded' : ''}`;
  card.dataset.name = resource.name;

  // Method icon
  const methodIconMap = {
    YMF:  { cls: 'method-ymf',  icon: 'fa-file-alt',  title: 'Detectado via _manifest.ymf' },
    XML:  { cls: 'method-xml',  icon: 'fa-code',      title: 'Detectado via análise XML' },
    NAME: { cls: 'method-name', icon: 'fa-font',      title: 'Detectado via nome de arquivo' },
  };
  const mi = methodIconMap[resource.method] || methodIconMap.NAME;

  // Extension badges (top 5)
  const extEntries = Object.entries(resource.extensions || {}).sort((a, b) => b[1] - a[1]).slice(0, 6);
  const extBadges = extEntries.map(([ext, cnt]) => {
    const info = EXT_MAP[ext] || { cls: 'ext-other', label: ext };
    return `<span class="ext-badge ${info.cls}">${info.label} <strong>${cnt}</strong></span>`;
  }).join('');

  // File counts per category
  const streamCount = resource.stream_files.length;
  const metaCount   = resource.meta_files.length;
  const scriptCount = resource.script_files.length;

  card.innerHTML = `
    <div class="card-header">
      <i class="fas fa-chevron-right card-toggle"></i>
      <div class="card-icon ${mi.cls}" title="${mi.title}">
        <i class="fas ${mi.icon}"></i>
      </div>
      <div class="card-info">
        <div class="card-name">${escHtml(resource.name)}</div>
        <div class="card-meta">
          <span class="method-badge ${resource.method.toLowerCase()}">${resource.method}</span>
          &nbsp; ${resource.total_files} arquivo${resource.total_files !== 1 ? 's' : ''}
          ${streamCount ? ` · <i class="fas fa-stream" style="font-size:.7rem"></i> ${streamCount} stream` : ''}
          ${metaCount   ? ` · <i class="fas fa-code" style="font-size:.7rem"></i> ${metaCount} meta` : ''}
        </div>
      </div>
      <div class="card-ext-badges">${extBadges}</div>
      <div class="card-actions" onclick="event.stopPropagation()">
        <button class="btn btn-ghost btn-sm" title="Preview fxmanifest.lua"
                onclick="previewManifest('${escAttr(resource.name)}')">
          <i class="fas fa-eye"></i>
        </button>
        <button class="btn btn-ghost btn-sm" title="Renomear recurso"
                onclick="openRenameModal('${escAttr(resource.name)}')">
          <i class="fas fa-edit"></i>
        </button>
      </div>
    </div>
    <div class="card-body">
      ${buildCardBody(resource)}
    </div>`;

  // Toggle expand
  card.querySelector('.card-header').addEventListener('click', (e) => {
    if (e.target.closest('.card-actions')) return;
    toggleCard(card, resource.name);
  });

  return card;
}

function buildCardBody(resource) {
  const activeTab = State.activeTab[resource.name] || 'stream';
  const streamCount  = resource.stream_files.length;
  const metaCount    = resource.meta_files.length;
  const scriptCount  = resource.script_files.length;

  const tabs = [];
  if (streamCount > 0) tabs.push({ id: 'stream', label: 'Stream', count: streamCount });
  if (metaCount   > 0) tabs.push({ id: 'meta',   label: 'Meta',   count: metaCount });
  if (scriptCount > 0) tabs.push({ id: 'scripts', label: 'Scripts', count: scriptCount });
  if (tabs.length === 0) tabs.push({ id: 'stream', label: 'Stream', count: 0 });

  const tabsHtml = tabs.map(t =>
    `<div class="file-tab${activeTab === t.id ? ' active' : ''}"
          data-tab="${t.id}" data-resource="${escAttr(resource.name)}">
      ${t.label}<span class="tab-count">${t.count}</span>
    </div>`
  ).join('');

  const panelsHtml = tabs.map(t => {
    let files = [];
    if (t.id === 'stream')  files = resource.stream_files;
    if (t.id === 'meta')    files = resource.meta_files;
    if (t.id === 'scripts') files = resource.script_files;

    const chips = files.map(f => {
      const info = extInfo(f);
      return `<span class="file-chip" title="${escHtml(f)}">
        <i class="fas ${info.icon} chip-ext" style="font-size:.7rem"></i>
        <span class="chip-ext ${info.cls}" style="margin-right:2px">${escHtml(f.slice(f.lastIndexOf('.')))}
        </span>${escHtml(f)}
      </span>`;
    }).join('');

    return `<div class="tab-panel${activeTab === t.id ? ' active' : ''}" data-tab="${t.id}">
      <div class="file-grid">${chips || '<span style="color:var(--text3);font-size:.85rem">Sem arquivos</span>'}</div>
    </div>`;
  }).join('');

  return `
    <div class="file-tabs" data-resource="${escAttr(resource.name)}">${tabsHtml}</div>
    ${panelsHtml}`;
}

function toggleCard(card, name) {
  if (card.classList.contains('expanded')) {
    card.classList.remove('expanded');
    State.expandedCards.delete(name);
  } else {
    card.classList.add('expanded');
    State.expandedCards.add(name);
  }
}

// Tab switching (delegated)
document.addEventListener('click', e => {
  const tab = e.target.closest('.file-tab');
  if (!tab) return;
  const resourceName = tab.dataset.resource;
  const tabId = tab.dataset.tab;
  State.activeTab[resourceName] = tabId;

  const card = document.querySelector(`.resource-card[data-name="${CSS.escape(resourceName)}"]`);
  if (!card) return;

  card.querySelectorAll('.file-tab').forEach(t => t.classList.toggle('active', t.dataset.tab === tabId));
  card.querySelectorAll('.tab-panel').forEach(p => p.classList.toggle('active', p.dataset.tab === tabId));
});

// ─────────────────────────────────────────────
//  Unclassified
// ─────────────────────────────────────────────
function renderUnclassified(files) {
  const body = $('unclassified-body');
  body.innerHTML = files.map(f => {
    const info = extInfo(f);
    return `<span class="file-chip" title="${escHtml(f)}">
      <i class="fas ${info.icon}" style="font-size:.7rem; color:var(--yellow)"></i>
      ${escHtml(f)}
    </span>`;
  }).join('');

  $('unclassified-header').addEventListener('click', () => {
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
  setTimeout(() => $('rename-input').select(), 50);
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

    // Update state
    const r = State.resources.find(r => r.name === State.renameTarget);
    if (r) r.name = newName;
    State.expandedCards.delete(State.renameTarget);
    if (State.expandedCards.has(State.renameTarget)) {
      State.expandedCards.add(newName);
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
  btn.innerHTML = '<span class="spinner"></span> Gerando ZIP…';
  btn.disabled = true;

  try {
    const body = {
      include_fxmanifest:   $('opt-fxmanifest').checked,
      include_unclassified: $('opt-unclassified').checked,
    };

    const resp = await fetch(`/api/session/${State.sessionId}/download`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(body),
    });

    if (!resp.ok) {
      const err = await resp.json();
      throw new Error(err.error || 'Erro ao gerar ZIP');
    }

    const blob = await resp.blob();
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'mapas_organizados.zip';
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);

    toast('ZIP baixado com sucesso!', 'success');
  } catch (e) {
    toast(`Erro: ${e.message}`, 'error');
  } finally {
    btn.innerHTML = '<i class="fas fa-download"></i> Baixar ZIP Organizado';
    btn.disabled = false;
  }
}

// ─────────────────────────────────────────────
//  Utility
// ─────────────────────────────────────────────
function escHtml(str) {
  return String(str)
    .replace(/&/g, '&amp;').replace(/</g, '&lt;')
    .replace(/>/g, '&gt;').replace(/"/g, '&quot;');
}
function escAttr(str) {
  return String(str).replace(/'/g, "\\'").replace(/"/g, '&quot;');
}

// ─────────────────────────────────────────────
//  Search & Filter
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
//  Modal events
// ─────────────────────────────────────────────
function initModals() {
  // Manifest modal
  $('modal-close').addEventListener('click',   () => $('modal-manifest').style.display = 'none');
  $('modal-overlay').addEventListener('click', () => $('modal-manifest').style.display = 'none');

  // Rename modal
  $('modal-rename-close').addEventListener('click',   () => $('modal-rename').style.display = 'none');
  $('modal-rename-overlay').addEventListener('click', () => $('modal-rename').style.display = 'none');
  $('btn-rename-confirm').addEventListener('click', confirmRename);
  $('btn-rename-cancel').addEventListener('click',  () => $('modal-rename').style.display = 'none');

  $('rename-input').addEventListener('keydown', e => {
    if (e.key === 'Enter')  confirmRename();
    if (e.key === 'Escape') $('modal-rename').style.display = 'none';
  });
}

// ─────────────────────────────────────────────
//  New Session
// ─────────────────────────────────────────────
function initNewSession() {
  $('btn-new-session').addEventListener('click', async () => {
    if (State.sessionId) {
      await fetch(`/api/session/${State.sessionId}`, { method: 'DELETE' }).catch(() => {});
    }
    State.sessionId = null;
    State.resources = [];
    State.unclassified = [];
    State.expandedCards.clear();
    selectedFiles = [];

    $('file-input').value = '';
    hide('drop-zone-preview');
    show('drop-zone-content');
    $('btn-analyze').disabled = true;
    hide('upload-progress');
    $('resources-list').innerHTML = '';

    $('step-results').style.display = 'none';
    $('step-upload').style.display = '';
    $('btn-analyze').innerHTML = '<i class="fas fa-search"></i> Analisar e Organizar';
  });
}

// ─────────────────────────────────────────────
//  Init
// ─────────────────────────────────────────────
document.addEventListener('DOMContentLoaded', () => {
  initDropZone();
  initFilters();
  initModals();
  initNewSession();

  $('btn-analyze').addEventListener('click', doAnalyze);
  $('btn-download').addEventListener('click', downloadZip);

  // Expose to inline onclick
  window.previewManifest  = previewManifest;
  window.openRenameModal  = openRenameModal;
});
