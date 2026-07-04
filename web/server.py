#!/usr/bin/env python3
"""
CodeWalker Map Sorter - Web Server v2.2
Suporta upload em múltiplos lotes (session_id reutilizado entre lotes)
e importação via URL (GitHub repo/release, links diretos de ZIP/arquivo).
"""

from __future__ import annotations

import io
import os
import re
import shutil
import sys
import threading
import urllib.request
import uuid
import zipfile
from pathlib import Path
from typing import Optional

from flask import Flask, jsonify, render_template, request, send_file, send_from_directory

# Adiciona o diretório pai (webapp/) ao sys.path
WEBAPP_DIR = Path(__file__).parent.parent
sys.path.insert(0, str(WEBAPP_DIR))

from core.scanner import scan_folder, MapResource, STREAM_EXTENSIONS, META_EXTENSIONS
from core.manifest import generate_manifest

# ─────────────────────────────────────────────
#  App config
# ─────────────────────────────────────────────
app = Flask(__name__, template_folder='templates', static_folder='static')

# Aumenta o limite para 2 GB e remove timeout do Werkzeug
app.config['MAX_CONTENT_LENGTH'] = 2 * 1024 * 1024 * 1024  # 2 GB

UPLOAD_BASE = Path(__file__).parent / 'uploads'
UPLOAD_BASE.mkdir(exist_ok=True)

# { session_id: { 'upload_dir': str, 'resources': [...], 'unclassified': [...] } }
SESSIONS: dict[str, dict] = {}
SESSIONS_LOCK = threading.Lock()


# ─────────────────────────────────────────────
#  Helpers
# ─────────────────────────────────────────────

def _resource_to_dict(r: MapResource) -> dict:
    return {
        'name': r.name,
        'method': r.method,
        'status': r.status,
        'stream_files':      [f.name for f in r.stream_files],
        'meta_files':        [f.name for f in r.meta_files],
        'script_files':      [f.name for f in r.script_files],
        'unclassified_files':[f.name for f in r.unclassified_files],
        'total_files': len(r.stream_files) + len(r.meta_files) + len(r.script_files),
        'extensions': _count_ext(r),
    }


def _count_ext(r: MapResource) -> dict:
    counts: dict[str, int] = {}
    for f in r.stream_files + r.meta_files + r.script_files:
        ext = Path(f).suffix.lower()
        counts[ext] = counts.get(ext, 0) + 1
    return counts


def _global_ext_summary(resources: list[MapResource], unclassified: list[Path]) -> dict:
    counts: dict[str, int] = {}
    for r in resources:
        for f in r.stream_files + r.meta_files + r.script_files:
            ext = Path(f).suffix.lower()
            counts[ext] = counts.get(ext, 0) + 1
    for f in unclassified:
        ext = f.suffix.lower()
        counts[ext] = counts.get(ext, 0) + 1
    return dict(sorted(counts.items(), key=lambda x: -x[1]))


def _build_response(session_id: str, saved_count: int,
                    resources: list[MapResource], unclassified: list[Path]) -> dict:
    return {
        'session_id':          session_id,
        'total_uploaded':      saved_count,
        'total_resources':     len(resources),
        'total_unclassified':  len(unclassified),
        'total_stream_files':  sum(len(r.stream_files) for r in resources),
        'total_meta_files':    sum(len(r.meta_files)   for r in resources),
        'extension_summary':   _global_ext_summary(resources, unclassified),
        'resources':           [_resource_to_dict(r) for r in resources],
        'unclassified':        [p.name for p in unclassified],
    }


def _cleanup_session(session_id: str) -> None:
    with SESSIONS_LOCK:
        session = SESSIONS.pop(session_id, None)
    if session:
        d = Path(session.get('upload_dir', ''))
        if d.exists():
            shutil.rmtree(d, ignore_errors=True)


# ─────────────────────────────────────────────
#  Rotas estáticas
# ─────────────────────────────────────────────

@app.route('/')
def index():
    return render_template('index.html')

@app.route('/static/<path:filename>')
def static_files(filename):
    return send_from_directory(app.static_folder, filename)

@app.route('/favicon.ico')
def favicon():
    return '', 204


# ─────────────────────────────────────────────
#  API: Upload com suporte a lotes
# ─────────────────────────────────────────────

@app.route('/api/upload', methods=['POST'])
def upload_files():
    """
    Recebe arquivos em lotes. Se 'session_id' for enviado no form-data,
    adiciona os arquivos à sessão existente em vez de criar uma nova.
    Sempre re-executa o scan após adicionar os arquivos.
    """
    files = request.files.getlist('files')
    if not files:
        return jsonify({'error': 'Nenhum arquivo enviado'}), 400

    # Reutiliza sessão existente se fornecida
    session_id = request.form.get('session_id', '').strip()
    if session_id and session_id in SESSIONS:
        upload_dir = Path(SESSIONS[session_id]['upload_dir'])
    else:
        session_id = str(uuid.uuid4())
        upload_dir = UPLOAD_BASE / session_id
        upload_dir.mkdir(parents=True, exist_ok=True)

    # Salva os arquivos do lote atual
    saved_this_batch = 0
    for f in files:
        if not f.filename:
            continue
        # Segurança: extrai só o nome do arquivo (sem path)
        filename = Path(f.filename).name
        if not filename:
            continue
        dest = upload_dir / filename
        try:
            f.save(str(dest))
            saved_this_batch += 1
        except Exception:
            pass

    # Conta total de arquivos na pasta (todos os lotes anteriores + atual)
    all_files_in_dir = list(upload_dir.iterdir())
    total_saved = len([x for x in all_files_in_dir if x.is_file()])

    if total_saved == 0:
        shutil.rmtree(upload_dir, ignore_errors=True)
        return jsonify({'error': 'Nenhum arquivo salvo'}), 400

    # Re-executa o scan com todos os arquivos acumulados
    try:
        resources, unclassified = scan_folder(upload_dir, include_subfolders=False)
    except Exception as e:
        return jsonify({'error': f'Erro na análise: {str(e)}'}), 500

    # Atualiza/cria sessão
    with SESSIONS_LOCK:
        SESSIONS[session_id] = {
            'upload_dir':    str(upload_dir),
            'resources':     resources,
            'unclassified':  unclassified,
        }

    return jsonify(_build_response(session_id, total_saved, resources, unclassified))


# ─────────────────────────────────────────────
#  API: Renomear resource
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>/rename', methods=['POST'])
def rename_resource(session_id: str):
    with SESSIONS_LOCK:
        session = SESSIONS.get(session_id)
    if not session:
        return jsonify({'error': 'Sessão não encontrada'}), 404

    data = request.get_json() or {}
    old_name = data.get('old_name', '').strip()
    new_name = data.get('new_name', '').strip()

    import re
    if not old_name or not new_name:
        return jsonify({'error': 'Nomes inválidos'}), 400
    if not re.match(r'^[a-zA-Z0-9_\-\.]+$', new_name):
        return jsonify({'error': 'Nome inválido: use apenas letras, números, _ e -'}), 400

    for r in session['resources']:
        if r.name == old_name:
            r.name = new_name
            return jsonify({'success': True, 'new_name': new_name})

    return jsonify({'error': 'Resource não encontrado'}), 404


# ─────────────────────────────────────────────
#  API: Preview manifest
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>/manifest_preview/<resource_name>', methods=['GET'])
def manifest_preview(session_id: str, resource_name: str):
    with SESSIONS_LOCK:
        session = SESSIONS.get(session_id)
    if not session:
        return jsonify({'error': 'Sessão não encontrada'}), 404

    resource = next((r for r in session['resources'] if r.name == resource_name), None)
    if not resource:
        return jsonify({'error': 'Resource não encontrado'}), 404

    return jsonify({'content': generate_manifest(resource), 'resource_name': resource_name})


# ─────────────────────────────────────────────
#  API: Download ZIP
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>/download', methods=['POST'])
def download_organized(session_id: str):
    with SESSIONS_LOCK:
        session = SESSIONS.get(session_id)
    if not session:
        return jsonify({'error': 'Sessão não encontrada'}), 404

    opts = request.get_json() or {}
    include_fxmanifest   = opts.get('include_fxmanifest',   True)
    include_unclassified = opts.get('include_unclassified',  True)

    resources:     list[MapResource] = session['resources']
    unclassified:  list[Path]        = session['unclassified']

    zip_buffer = io.BytesIO()
    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED, compresslevel=1) as zf:
        for r in resources:
            prefix = r.name
            for f in r.stream_files:
                if f.exists():
                    zf.write(f, f"{prefix}/stream/{f.name}")
            for f in r.meta_files:
                if f.exists():
                    zf.write(f, f"{prefix}/{f.name}")
            for f in r.script_files:
                if f.exists():
                    zf.write(f, f"{prefix}/scripts/{f.name}")
            if include_fxmanifest:
                zf.writestr(f"{prefix}/fxmanifest.lua", generate_manifest(r))

        if include_unclassified:
            for f in unclassified:
                if f.exists():
                    zf.write(f, f"_nao_classificados/{f.name}")

        zf.writestr('_relatorio_organizacao.txt', _build_report(resources, unclassified))

    zip_buffer.seek(0)
    return send_file(
        zip_buffer,
        mimetype='application/zip',
        as_attachment=True,
        download_name='mapas_organizados.zip',
    )


def _build_report(resources: list[MapResource], unclassified: list[Path]) -> str:
    lines = [
        '=' * 68,
        '  CodeWalker Map Sorter — Relatório de Organização',
        '=' * 68,
        '',
        f'  Total de recursos:         {len(resources)}',
        f'  Não classificados:         {len(unclassified)}',
        '',
        '-' * 68, '  RECURSOS', '-' * 68,
    ]
    for r in resources:
        total = len(r.stream_files) + len(r.meta_files) + len(r.script_files)
        lines.append(f'\n  [{r.method}] {r.name}/ ({total} arquivos)')
        for f in sorted(r.stream_files + r.meta_files, key=lambda x: x.name):
            lines.append(f'    - {f.name}')
    if unclassified:
        lines += ['', '-' * 68, '  NÃO CLASSIFICADOS', '-' * 68]
        for f in sorted(unclassified, key=lambda x: x.name):
            lines.append(f'  - {f.name}')
    lines += ['', '=' * 68]
    return '\n'.join(lines)


# ─────────────────────────────────────────────
#  API: Mover arquivo entre resources
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>/move_file', methods=['POST'])
def move_file(session_id: str):
    with SESSIONS_LOCK:
        session = SESSIONS.get(session_id)
    if not session:
        return jsonify({'error': 'Sessão não encontrada'}), 404

    data = request.get_json() or {}
    filename      = data.get('filename', '').strip()
    from_resource = data.get('from_resource', '').strip()
    to_resource   = data.get('to_resource', '').strip()

    if not all([filename, from_resource, to_resource]):
        return jsonify({'error': 'Parâmetros incompletos'}), 400

    src = next((r for r in session['resources'] if r.name == from_resource), None)
    dst = next((r for r in session['resources'] if r.name == to_resource), None)
    if not src: return jsonify({'error': f'Resource "{from_resource}" não encontrado'}), 404
    if not dst: return jsonify({'error': f'Resource "{to_resource}" não encontrado'}), 404

    for lst_name in ('stream_files', 'meta_files', 'script_files', 'unclassified_files'):
        lst = getattr(src, lst_name)
        for i, p in enumerate(lst):
            if p.name == filename:
                lst.pop(i)
                getattr(dst, lst_name).append(p)
                return jsonify({'success': True})

    return jsonify({'error': f'Arquivo "{filename}" não encontrado'}), 404


# ─────────────────────────────────────────────
#  API: Delete session
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>', methods=['DELETE'])
def delete_session(session_id: str):
    _cleanup_session(session_id)
    return jsonify({'success': True})


# ─────────────────────────────────────────────
#  Health check
# ─────────────────────────────────────────────

@app.route('/api/health')
def health():
    return jsonify({'status': 'ok', 'version': '2.2.0'})


# ─────────────────────────────────────────────
#  API: Importar via URL / GitHub
# ─────────────────────────────────────────────

# Extensões que interessam ao scanner
_WANTED_EXTS = {
    '.ymap', '.ytyp', '.ymf', '.ybn', '.ydr', '.ydd', '.ytd',
    '.yft', '.ycd', '.ynd', '.ynv', '.yld', '.ysc', '.ymt',
    '.meta', '.xml', '.lua',
}

def _is_wanted(name: str) -> bool:
    return Path(name).suffix.lower() in _WANTED_EXTS


def _github_url_to_api(url: str):
    """
    Transforma URLs GitHub em chamada de API e retorna
    (api_url, tipo) onde tipo é 'tree' (repo/pasta) ou 'release'.

    Exemplos suportados:
      https://github.com/user/repo
      https://github.com/user/repo/tree/branch
      https://github.com/user/repo/tree/branch/subdir
      https://github.com/user/repo/releases/tag/v1.0
      https://github.com/user/repo/releases/latest
    """
    m = re.match(
        r'https?://github\.com/([^/]+)/([^/]+)(?:/tree/([^/]+)(/.*)?)?'
        r'(?:/releases(?:/(?:tag/([^/]+)|(latest)))?)?',
        url,
    )
    if not m:
        return None, None

    owner, repo, branch, subpath, tag, latest = m.groups()
    repo = repo.rstrip('/')

    # Releases
    if tag:
        api = f'https://api.github.com/repos/{owner}/{repo}/releases/tags/{tag}'
        return api, 'release'
    if latest:
        api = f'https://api.github.com/repos/{owner}/{repo}/releases/latest'
        return api, 'release'
    if '/releases' in url:
        api = f'https://api.github.com/repos/{owner}/{repo}/releases/latest'
        return api, 'release'

    # Árvore de arquivos
    ref = branch or 'HEAD'
    path = (subpath or '').strip('/')
    api = f'https://api.github.com/repos/{owner}/{repo}/git/trees/{ref}?recursive=1'
    return api, f'tree:{owner}/{repo}/{path}'


def _fetch_url_bytes(url: str, timeout: int = 30) -> bytes:
    req = urllib.request.Request(url, headers={'User-Agent': 'cw-map-sorter/2.2'})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def _extract_to_dir(data: bytes, dest: Path, source_hint: str = '') -> list[str]:
    """Extrai ZIP para dest, retornando lista de arquivos salvos."""
    saved = []
    try:
        with zipfile.ZipFile(io.BytesIO(data)) as zf:
            for member in zf.infolist():
                if member.is_dir():
                    continue
                name = Path(member.filename).name
                if not name or not _is_wanted(name):
                    continue
                dest_file = dest / name
                with zf.open(member) as src, open(dest_file, 'wb') as dst:
                    dst.write(src.read())
                saved.append(name)
    except zipfile.BadZipFile:
        raise ValueError(f'O conteúdo de "{source_hint}" não é um ZIP válido.')
    return saved


@app.route('/api/fetch-url', methods=['POST'])
def fetch_url():
    """
    Baixa arquivos GTA V de:
      - URL direta de arquivo (.zip, .ymap, .ytyp, etc.)
      - Repositório GitHub (baixa todos os arquivos relevantes via API)
      - Release GitHub (baixa assets ou source ZIP)

    Body JSON:
      { "url": "...", "session_id": "..." (opcional) }
    """
    body = request.get_json(silent=True) or {}
    raw_url: str = (body.get('url') or '').strip()
    if not raw_url:
        return jsonify({'error': 'Campo "url" é obrigatório.'}), 400

    # Prepara sessão
    session_id = (body.get('session_id') or '').strip()
    if session_id and session_id in SESSIONS:
        upload_dir = Path(SESSIONS[session_id]['upload_dir'])
    else:
        session_id = str(uuid.uuid4())
        upload_dir = UPLOAD_BASE / session_id
        upload_dir.mkdir(parents=True, exist_ok=True)

    saved_files: list[str] = []
    status_log: list[str] = []

    try:
        # ── GitHub? ──────────────────────────────────────────────────
        if 'github.com' in raw_url and '/releases' not in raw_url and re.match(
                r'https?://github\.com/[^/]+/[^/]+', raw_url):
            # Pode ser repo, tree, ou release
            api_url, kind = _github_url_to_api(raw_url)

            if kind and kind.startswith('tree:'):
                # Baixa via GitHub raw cada arquivo relevante na árvore
                _, path_info = kind.split(':', 1)
                owner_repo, *rest = path_info.split('/', 2)
                owner, repo = path_info.split('/', 1)[0], path_info.split('/')[1]
                filter_prefix = '/'.join(path_info.split('/')[2:]) if len(path_info.split('/')) > 2 else ''

                tree_data = _fetch_url_bytes(api_url, timeout=15)
                import json
                tree_json = json.loads(tree_data)
                blobs = [
                    item for item in tree_json.get('tree', [])
                    if item.get('type') == 'blob'
                    and _is_wanted(item['path'])
                    and (not filter_prefix or item['path'].startswith(filter_prefix))
                ]

                if not blobs:
                    return jsonify({'error': 'Nenhum arquivo GTA V encontrado no repositório.'}), 404

                # GitHub limita a 1000 itens em tree; avisa se truncado
                if tree_json.get('truncated'):
                    status_log.append('⚠️ Repositório muito grande — apenas os primeiros 1000 arquivos foram listados.')

                # Extrai owner/repo da api_url
                m2 = re.search(r'repos/([^/]+)/([^/]+)/git', api_url)
                if m2:
                    owner2, repo2 = m2.group(1), m2.group(2)
                    branch_used = raw_url.split('/tree/')[1].split('/')[0] if '/tree/' in raw_url else 'HEAD'

                for blob in blobs:
                    fname = Path(blob['path']).name
                    raw_file_url = f'https://raw.githubusercontent.com/{owner2}/{repo2}/{branch_used}/{blob["path"]}'
                    try:
                        file_bytes = _fetch_url_bytes(raw_file_url, timeout=20)
                        (upload_dir / fname).write_bytes(file_bytes)
                        saved_files.append(fname)
                    except Exception as e:
                        status_log.append(f'Falha ao baixar {fname}: {e}')

            elif kind == 'release':
                rel_data = _fetch_url_bytes(api_url, timeout=15)
                import json
                rel_json = json.loads(rel_data)
                assets = rel_json.get('assets', [])
                zip_assets = [a for a in assets if a['name'].endswith('.zip')]
                gta_assets = [a for a in assets if _is_wanted(a['name'])]

                if zip_assets:
                    # Baixa e extrai o primeiro ZIP da release
                    asset = zip_assets[0]
                    status_log.append(f'Baixando asset: {asset["name"]} ({asset["size"]//1024} KB)…')
                    zip_bytes = _fetch_url_bytes(asset['browser_download_url'], timeout=60)
                    saved_files += _extract_to_dir(zip_bytes, upload_dir, asset['name'])
                elif gta_assets:
                    for asset in gta_assets:
                        file_bytes = _fetch_url_bytes(asset['browser_download_url'], timeout=30)
                        (upload_dir / asset['name']).write_bytes(file_bytes)
                        saved_files.append(asset['name'])
                else:
                    # Tenta baixar o source ZIP da release
                    src_url = rel_json.get('zipball_url')
                    if not src_url:
                        return jsonify({'error': 'Nenhum asset GTA V encontrado na release.'}), 404
                    zip_bytes = _fetch_url_bytes(src_url, timeout=60)
                    saved_files += _extract_to_dir(zip_bytes, upload_dir, 'source.zip')
            else:
                return jsonify({'error': 'URL do GitHub não reconhecida. Use link de repositório, pasta ou release.'}), 400

        # ── Release GitHub com /releases ─────────────────────────────
        elif 'github.com' in raw_url and '/releases' in raw_url:
            api_url, kind = _github_url_to_api(raw_url)
            if not api_url:
                return jsonify({'error': 'URL do GitHub não reconhecida.'}), 400
            rel_data = _fetch_url_bytes(api_url, timeout=15)
            import json
            rel_json = json.loads(rel_data)
            assets = rel_json.get('assets', [])
            zip_assets = [a for a in assets if a['name'].endswith('.zip')]
            gta_assets = [a for a in assets if _is_wanted(a['name'])]

            if zip_assets:
                asset = zip_assets[0]
                zip_bytes = _fetch_url_bytes(asset['browser_download_url'], timeout=60)
                saved_files += _extract_to_dir(zip_bytes, upload_dir, asset['name'])
            elif gta_assets:
                for asset in gta_assets:
                    file_bytes = _fetch_url_bytes(asset['browser_download_url'], timeout=30)
                    (upload_dir / asset['name']).write_bytes(file_bytes)
                    saved_files.append(asset['name'])
            else:
                src_url = rel_json.get('zipball_url')
                if not src_url:
                    return jsonify({'error': 'Nenhum asset GTA V encontrado na release.'}), 404
                zip_bytes = _fetch_url_bytes(src_url, timeout=60)
                saved_files += _extract_to_dir(zip_bytes, upload_dir, 'source.zip')

        # ── URL direta de ZIP ─────────────────────────────────────────
        elif raw_url.lower().endswith('.zip') or 'zip' in raw_url.lower().split('?')[0].split('/')[-1]:
            status_log.append(f'Baixando ZIP de {raw_url}…')
            zip_bytes = _fetch_url_bytes(raw_url, timeout=60)
            saved_files += _extract_to_dir(zip_bytes, upload_dir, raw_url)

        # ── URL direta de arquivo GTA V ───────────────────────────────
        elif _is_wanted(raw_url.split('?')[0]):
            fname = Path(raw_url.split('?')[0]).name or 'arquivo_baixado'
            file_bytes = _fetch_url_bytes(raw_url, timeout=30)
            (upload_dir / fname).write_bytes(file_bytes)
            saved_files.append(fname)

        else:
            # Tenta baixar mesmo assim (pode ser redirect para ZIP)
            status_log.append(f'Tentando baixar {raw_url}…')
            data = _fetch_url_bytes(raw_url, timeout=60)
            # Testa se é ZIP
            if data[:4] == b'PK\x03\x04':
                saved_files += _extract_to_dir(data, upload_dir, raw_url)
            elif _is_wanted(raw_url.split('?')[0].split('/')[-1]):
                fname = raw_url.split('?')[0].split('/')[-1]
                (upload_dir / fname).write_bytes(data)
                saved_files.append(fname)
            else:
                return jsonify({'error': 'URL não reconhecida. Use um link de arquivo GTA V, ZIP ou repositório GitHub.'}), 400

    except urllib.error.HTTPError as e:
        return jsonify({'error': f'Erro HTTP {e.code}: {e.reason}'}), 502
    except urllib.error.URLError as e:
        return jsonify({'error': f'Não foi possível acessar a URL: {e.reason}'}), 502
    except ValueError as e:
        return jsonify({'error': str(e)}), 400
    except Exception as e:
        return jsonify({'error': f'Erro inesperado: {str(e)}'}), 500

    if not saved_files:
        shutil.rmtree(upload_dir, ignore_errors=True)
        return jsonify({'error': 'Nenhum arquivo GTA V encontrado na URL informada.'}), 404

    # Conta total
    total_saved = len([x for x in upload_dir.iterdir() if x.is_file()])

    # Re-scan
    try:
        resources, unclassified = scan_folder(upload_dir, include_subfolders=False)
    except Exception as e:
        return jsonify({'error': f'Erro na análise: {str(e)}'}), 500

    with SESSIONS_LOCK:
        SESSIONS[session_id] = {
            'upload_dir':   str(upload_dir),
            'resources':    resources,
            'unclassified': unclassified,
        }

    resp = _build_response(session_id, total_saved, resources, unclassified)
    resp['fetch_log'] = status_log
    resp['fetched_files'] = len(saved_files)
    return jsonify(resp)


# ─────────────────────────────────────────────
#  Tratamento de erros de conteúdo muito grande
# ─────────────────────────────────────────────

@app.errorhandler(413)
def request_entity_too_large(e):
    return jsonify({'error': 'Arquivo(s) muito grande(s). Limite: 2 GB por lote.'}), 413


if __name__ == '__main__':
    # Desativa timeout e aumenta buffer para uploads grandes
    from werkzeug.serving import WSGIRequestHandler
    WSGIRequestHandler.protocol_version = 'HTTP/1.1'

    app.run(
        host='0.0.0.0',
        port=3000,
        debug=False,
        threaded=True,
    )
