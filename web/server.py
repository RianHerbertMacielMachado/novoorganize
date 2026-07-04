#!/usr/bin/env python3
"""
CodeWalker Map Sorter - Web Server
Servidor Flask que expõe a lógica do organizador de mapas GTA V/FiveM via API REST.
"""

from __future__ import annotations

import io
import json
import os
import shutil
import sys
import tempfile
import threading
import uuid
import zipfile
from pathlib import Path
from typing import Optional

from flask import (Flask, jsonify, render_template, request,
                   send_file, send_from_directory)

# Adiciona o diretório pai (webapp/) ao sys.path para importar core/
WEBAPP_DIR = Path(__file__).parent.parent
sys.path.insert(0, str(WEBAPP_DIR))

from core.scanner import scan_folder, MapResource, STREAM_EXTENSIONS, META_EXTENSIONS
from core.organizer import organize_resources
from core.manifest import generate_manifest

app = Flask(__name__, template_folder='templates', static_folder='static')
app.config['MAX_CONTENT_LENGTH'] = 500 * 1024 * 1024  # 500 MB

# Armazenamento em memória das sessões ativas
# { session_id: { 'resources': [...], 'unclassified': [...], 'upload_dir': str, 'status': str } }
SESSIONS: dict[str, dict] = {}
SESSIONS_LOCK = threading.Lock()

UPLOAD_BASE = Path(__file__).parent / 'uploads'
OUTPUT_BASE = Path(__file__).parent / 'outputs'
UPLOAD_BASE.mkdir(exist_ok=True)
OUTPUT_BASE.mkdir(exist_ok=True)


# ─────────────────────────────────────────────
#  Helpers
# ─────────────────────────────────────────────

def _resource_to_dict(resource: MapResource) -> dict:
    """Serializa um MapResource para JSON-serializable dict."""
    return {
        'name': resource.name,
        'method': resource.method,
        'status': resource.status,
        'stream_files': [f.name for f in resource.stream_files],
        'meta_files': [f.name for f in resource.meta_files],
        'script_files': [f.name for f in resource.script_files],
        'unclassified_files': [f.name for f in resource.unclassified_files],
        'total_files': (
            len(resource.stream_files)
            + len(resource.meta_files)
            + len(resource.script_files)
        ),
        # Contagem por extensão para o badge de tipos
        'extensions': _count_extensions(resource),
    }


def _count_extensions(resource: MapResource) -> dict[str, int]:
    """Conta arquivos por extensão no resource."""
    counts: dict[str, int] = {}
    for f in resource.stream_files + resource.meta_files + resource.script_files:
        ext = Path(f).suffix.lower()
        counts[ext] = counts.get(ext, 0) + 1
    return counts


def _cleanup_session(session_id: str) -> None:
    """Remove dados temporários de uma sessão."""
    with SESSIONS_LOCK:
        session = SESSIONS.pop(session_id, None)
    if session:
        upload_dir = Path(session.get('upload_dir', ''))
        if upload_dir.exists():
            shutil.rmtree(upload_dir, ignore_errors=True)


# ─────────────────────────────────────────────
#  Rotas principais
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
#  API: Upload e análise
# ─────────────────────────────────────────────

@app.route('/api/upload', methods=['POST'])
def upload_files():
    """
    Recebe múltiplos arquivos via multipart/form-data.
    Retorna session_id + resultado da análise imediatamente.
    """
    if 'files' not in request.files:
        return jsonify({'error': 'Nenhum arquivo enviado'}), 400

    files = request.files.getlist('files')
    if not files:
        return jsonify({'error': 'Lista de arquivos vazia'}), 400

    # Cria diretório temporário para esta sessão
    session_id = str(uuid.uuid4())
    upload_dir = UPLOAD_BASE / session_id
    upload_dir.mkdir(parents=True, exist_ok=True)

    saved_count = 0
    skipped = []

    for f in files:
        if not f.filename:
            continue
        filename = Path(f.filename).name  # segurança: strip path
        ext = Path(filename).suffix.lower()

        # Aceita todas as extensões relevantes de mapa GTA V
        allowed = STREAM_EXTENSIONS | META_EXTENSIONS | {'.lua', '.dat', '.rpf', '.oxt', '.odr', '.odd'}
        if ext in allowed or filename.startswith('_manifest'):
            dest = upload_dir / filename
            f.save(str(dest))
            saved_count += 1
        else:
            # Salva mesmo assim — o scanner vai classificar
            dest = upload_dir / filename
            f.save(str(dest))
            saved_count += 1

    if saved_count == 0:
        shutil.rmtree(upload_dir, ignore_errors=True)
        return jsonify({'error': 'Nenhum arquivo salvo'}), 400

    # Analisa os arquivos
    try:
        resources, unclassified = scan_folder(upload_dir, include_subfolders=False)
    except Exception as e:
        shutil.rmtree(upload_dir, ignore_errors=True)
        return jsonify({'error': f'Erro na análise: {str(e)}'}), 500

    # Armazena sessão
    with SESSIONS_LOCK:
        SESSIONS[session_id] = {
            'resources': resources,
            'unclassified': unclassified,
            'upload_dir': str(upload_dir),
            'status': 'analyzed',
        }

    # Serializa resultado
    resources_data = [_resource_to_dict(r) for r in resources]
    unclassified_data = [p.name for p in unclassified]

    # Estatísticas gerais
    total_stream = sum(len(r.stream_files) for r in resources)
    total_meta = sum(len(r.meta_files) for r in resources)
    ext_summary = _global_extension_summary(resources, unclassified)

    return jsonify({
        'session_id': session_id,
        'total_uploaded': saved_count,
        'total_resources': len(resources),
        'total_unclassified': len(unclassified),
        'total_stream_files': total_stream,
        'total_meta_files': total_meta,
        'extension_summary': ext_summary,
        'resources': resources_data,
        'unclassified': unclassified_data,
    })


def _global_extension_summary(resources: list[MapResource], unclassified: list[Path]) -> dict:
    """Resumo global de extensões de todos os arquivos."""
    counts: dict[str, int] = {}
    for r in resources:
        for f in r.stream_files + r.meta_files + r.script_files:
            ext = Path(f).suffix.lower()
            counts[ext] = counts.get(ext, 0) + 1
    for f in unclassified:
        ext = f.suffix.lower()
        counts[ext] = counts.get(ext, 0) + 1
    return dict(sorted(counts.items(), key=lambda x: -x[1]))


# ─────────────────────────────────────────────
#  API: Renomear resource
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>/rename', methods=['POST'])
def rename_resource(session_id: str):
    """Renomeia um recurso antes de organizar."""
    with SESSIONS_LOCK:
        session = SESSIONS.get(session_id)
    if not session:
        return jsonify({'error': 'Sessão não encontrada'}), 404

    data = request.get_json()
    old_name = data.get('old_name', '').strip()
    new_name = data.get('new_name', '').strip()

    if not old_name or not new_name:
        return jsonify({'error': 'Nomes inválidos'}), 400

    # Valida nome (apenas letras, números, _, -)
    import re
    if not re.match(r'^[a-zA-Z0-9_\-\.]+$', new_name):
        return jsonify({'error': 'Nome inválido: use apenas letras, números, _ e -'}), 400

    resources = session['resources']
    for r in resources:
        if r.name == old_name:
            r.name = new_name
            return jsonify({'success': True, 'new_name': new_name})

    return jsonify({'error': 'Resource não encontrado'}), 404


# ─────────────────────────────────────────────
#  API: Mover arquivo entre recursos
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>/move_file', methods=['POST'])
def move_file(session_id: str):
    """Move um arquivo de um recurso para outro."""
    with SESSIONS_LOCK:
        session = SESSIONS.get(session_id)
    if not session:
        return jsonify({'error': 'Sessão não encontrada'}), 404

    data = request.get_json()
    filename = data.get('filename', '').strip()
    from_resource = data.get('from_resource', '').strip()
    to_resource = data.get('to_resource', '').strip()

    if not filename or not from_resource or not to_resource:
        return jsonify({'error': 'Parâmetros incompletos'}), 400

    resources = session['resources']
    src_res = next((r for r in resources if r.name == from_resource), None)
    dst_res = next((r for r in resources if r.name == to_resource), None)

    if not src_res:
        return jsonify({'error': f'Resource origem "{from_resource}" não encontrado'}), 404
    if not dst_res:
        return jsonify({'error': f'Resource destino "{to_resource}" não encontrado'}), 404

    # Encontra o arquivo nas listas do resource de origem
    for lst_name in ('stream_files', 'meta_files', 'script_files', 'unclassified_files'):
        lst = getattr(src_res, lst_name)
        for i, p in enumerate(lst):
            if p.name == filename:
                lst.pop(i)
                # Adiciona ao destino na lista correta
                getattr(dst_res, lst_name).append(p)
                return jsonify({'success': True})

    return jsonify({'error': f'Arquivo "{filename}" não encontrado no resource "{from_resource}"'}), 404


# ─────────────────────────────────────────────
#  API: Preview do fxmanifest
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>/manifest_preview/<resource_name>', methods=['GET'])
def manifest_preview(session_id: str, resource_name: str):
    """Retorna preview do fxmanifest.lua que seria gerado."""
    with SESSIONS_LOCK:
        session = SESSIONS.get(session_id)
    if not session:
        return jsonify({'error': 'Sessão não encontrada'}), 404

    resource = next((r for r in session['resources'] if r.name == resource_name), None)
    if not resource:
        return jsonify({'error': 'Resource não encontrado'}), 404

    content = generate_manifest(resource)
    return jsonify({'content': content, 'resource_name': resource_name})


# ─────────────────────────────────────────────
#  API: Gerar ZIP organizado
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>/download', methods=['POST'])
def download_organized(session_id: str):
    """
    Organiza todos os recursos e retorna um ZIP para download.
    Cada resource vira uma pasta com:
        resource_name/
        ├── fxmanifest.lua
        └── stream/
            └── *.ymap, *.ytyp, *.ybn, *.ydr, *.ydd, *.ytd, *.yft, *.ymf ...
    """
    with SESSIONS_LOCK:
        session = SESSIONS.get(session_id)
    if not session:
        return jsonify({'error': 'Sessão não encontrada'}), 404

    data = request.get_json() or {}
    include_manifest_ymf = data.get('include_manifest_ymf', True)
    include_fxmanifest = data.get('include_fxmanifest', True)
    include_unclassified = data.get('include_unclassified', True)

    resources: list[MapResource] = session['resources']
    unclassified: list[Path] = session['unclassified']

    # Cria ZIP em memória
    zip_buffer = io.BytesIO()

    with zipfile.ZipFile(zip_buffer, 'w', zipfile.ZIP_DEFLATED) as zf:
        for resource in resources:
            resource_prefix = resource.name

            # stream/ files
            stream_dir = f"{resource_prefix}/stream/"
            for f in resource.stream_files:
                if f.exists():
                    zf.write(f, stream_dir + f.name)

            # meta files na raiz do resource
            for f in resource.meta_files:
                if f.exists():
                    zf.write(f, f"{resource_prefix}/{f.name}")

            # scripts/
            if resource.script_files:
                for f in resource.script_files:
                    if f.exists():
                        zf.write(f, f"{resource_prefix}/scripts/{f.name}")

            # fxmanifest.lua gerado automaticamente
            if include_fxmanifest:
                manifest_content = generate_manifest(resource)
                zf.writestr(f"{resource_prefix}/fxmanifest.lua", manifest_content)

        # Arquivos não classificados
        if include_unclassified and unclassified:
            for f in unclassified:
                if f.exists():
                    zf.write(f, f"_nao_classificados/{f.name}")

        # Relatório de organização
        report = _build_report(resources, unclassified)
        zf.writestr('_relatorio_organizacao.txt', report)

    zip_buffer.seek(0)

    return send_file(
        zip_buffer,
        mimetype='application/zip',
        as_attachment=True,
        download_name='mapas_organizados.zip'
    )


def _build_report(resources: list[MapResource], unclassified: list[Path]) -> str:
    """Gera relatório de texto da organização."""
    lines = [
        '=' * 68,
        '  CodeWalker Map Sorter — Relatório de Organização',
        '=' * 68,
        '',
        f'  Total de recursos gerados: {len(resources)}',
        f'  Total de arquivos não classificados: {len(unclassified)}',
        '',
        '-' * 68,
        '  RECURSOS',
        '-' * 68,
    ]
    for r in resources:
        total = len(r.stream_files) + len(r.meta_files) + len(r.script_files)
        lines.append(f'\n  [{r.method}] {r.name}/ ({total} arquivos)')
        ext_counts = _count_extensions(r)
        for ext, cnt in sorted(ext_counts.items()):
            lines.append(f'       {ext:10s} x{cnt}')
        if r.stream_files:
            for f in sorted(r.stream_files, key=lambda x: x.name):
                lines.append(f'         stream/ {f.name}')
        if r.meta_files:
            for f in sorted(r.meta_files, key=lambda x: x.name):
                lines.append(f'         {f.name}')

    if unclassified:
        lines += ['', '-' * 68, '  NÃO CLASSIFICADOS', '-' * 68]
        for f in sorted(unclassified, key=lambda x: x.name):
            lines.append(f'    - {f.name}')

    lines += ['', '=' * 68]
    return '\n'.join(lines)


# ─────────────────────────────────────────────
#  API: Limpar sessão
# ─────────────────────────────────────────────

@app.route('/api/session/<session_id>', methods=['DELETE'])
def delete_session(session_id: str):
    _cleanup_session(session_id)
    return jsonify({'success': True})


# ─────────────────────────────────────────────
#  API: Status / health
# ─────────────────────────────────────────────

@app.route('/api/health')
def health():
    return jsonify({'status': 'ok', 'version': '2.0.0'})


if __name__ == '__main__':
    app.run(host='0.0.0.0', port=3000, debug=False)
