"""
ymf_linker.py  —  Leitura de _manifest.ymf e resolução da cadeia de dependências

Cadeia completa:
  _manifest.ymf  →  lista de ymaps/ytyps  →  via XML/ytyp, assets restantes (.ybn/.ydr/.ytd/etc)

O formato binário do YMF (PSO — Paged Structured Objects) tem dois modos:

  Modo 1 — STRS section  (arquivos menores):
      Strings ASCII null-terminated numa seção rotulada "STRS".
      Cada string é um nome de ymap ou ytyp (sem extensão).

  Modo 2 — Hashes JOAAT big-endian  (arquivos sem STRS):
      Os nomes são compilados como hashes Jenkins-One-At-A-Time (32 bits, big-endian).
      Para resolver: calculamos o hash de cada arquivo disponível e cruzamos.
"""

from __future__ import annotations

import re
import struct
import xml.etree.ElementTree as ET
from pathlib import Path


# ─────────────────────────────────────────────
#  JOAAT hash (Jenkins One-At-A-Time)
#  Idêntico ao usado pelo GTA V / CodeWalker
# ─────────────────────────────────────────────

def joaat(name: str) -> int:
    """Calcula o hash JOAAT de uma string (lowercase), retorna uint32."""
    h = 0
    for c in name.lower():
        h = (h + ord(c)) & 0xFFFFFFFF
        h = (h + (h << 10)) & 0xFFFFFFFF
        h = (h ^ (h >> 6)) & 0xFFFFFFFF
    h = (h + (h << 3)) & 0xFFFFFFFF
    h = (h ^ (h >> 11)) & 0xFFFFFFFF
    h = (h + (h << 15)) & 0xFFFFFFFF
    return h


# ─────────────────────────────────────────────
#  Parser da seção STRS (modo texto)
# ─────────────────────────────────────────────

def _parse_strs_section(data: bytes) -> list[str]:
    """
    Extrai strings null-terminated da seção STRS de um YMF PSO.
    Retorna lista de nomes lowercase (sem extensão).
    """
    results: list[str] = []
    pos = data.find(b'STRS')
    if pos < 0:
        return results

    # Estrutura: b'STRS' + uint32 BE (tamanho da seção) + [0x50 opcional] + strings\0
    size_offset = pos + 4
    if size_offset + 4 > len(data):
        return results

    section_size = struct.unpack_from('>I', data, size_offset)[0]
    content_start = size_offset + 4
    content_end = min(content_start + section_size, len(data))
    content = data[content_start:content_end]

    # Primeiro byte pode ser 0x50 ('P') — indicador de tipo PSO, pula
    start = 1 if content and content[0] == 0x50 else 0

    current = bytearray()
    for i in range(start, len(content)):
        b = content[i]
        if b == 0:
            if len(current) >= 3:
                try:
                    s = current.decode('ascii').lower().strip()
                    if s and _looks_like_gta_name(s):
                        results.append(s)
                except (UnicodeDecodeError, ValueError):
                    pass
            current = bytearray()
        elif 32 <= b < 127:
            current.append(b)
        else:
            current = bytearray()  # byte inválido → descarta string atual

    return results


# ─────────────────────────────────────────────
#  Resolução via hashes JOAAT (modo binário)
# ─────────────────────────────────────────────

# Palavras-chave do formato PSO para descartar
_PSO_KEYWORDS = frozenset({
    'psin', 'pmap', 'psch', 'psig', 'zvnp', 'strs', 'chks', 'yppp',
    'null', 'none', 'false', 'true', 'string', 'array', 'rscs',
})


def _looks_like_gta_name(s: str) -> bool:
    """Heurística: string parece ser nome de arquivo GTA V."""
    if s in _PSO_KEYWORDS:
        return False
    if len(s) < 3 or len(s) > 64:
        return False
    # Deve conter apenas letras, dígitos, _ e @
    if not re.match(r'^[a-z0-9_@]+$', s):
        return False
    return True


def _resolve_hashes(data: bytes, hash_table: dict[int, str]) -> set[str]:
    """
    Varre o YMF como stream de uint32 big-endian e cruza com hash_table.
    Retorna conjunto de nomes de arquivo (sem extensão, lowercase) encontrados.
    """
    resolved: set[str] = set()
    for i in range(0, len(data) - 3, 4):
        h = struct.unpack_from('>I', data, i)[0]
        if h in hash_table:
            resolved.add(hash_table[h])
    return resolved


# ─────────────────────────────────────────────
#  Interface pública principal
# ─────────────────────────────────────────────

def build_hash_table(all_files: list[Path]) -> dict[int, str]:
    """
    Constrói tabela { joaat(stem) → stem_lowercase } para todos os arquivos.
    Chamada uma vez por scan_folder e reutilizada para todos os YMFs.
    """
    table: dict[int, str] = {}
    for p in all_files:
        stem = p.stem.lower()
        table[joaat(stem)] = stem
    return table


def parse_ymf(ymf_path: Path, hash_table: dict[int, str]) -> set[str]:
    """
    Lê um arquivo .ymf e retorna o conjunto de nomes de ymap/ytyp referenciados.

    Estratégia:
      1. Tenta extrair strings da seção STRS (modo texto).
      2. Sempre também resolve hashes JOAAT big-endian varrendo o arquivo inteiro.
      3. Retorna a união dos dois métodos, filtrada pela hash_table
         (só retorna nomes que correspondem a arquivos reais no folder).

    Args:
        ymf_path:   Caminho para o arquivo .ymf.
        hash_table: Mapa { hash → stem } construído com build_hash_table().

    Returns:
        Conjunto de stems (nomes sem extensão, lowercase) referenciados.
    """
    try:
        data = ymf_path.read_bytes()
    except OSError:
        return set()

    referenced: set[str] = set()

    # Modo 1: seção STRS
    for name in _parse_strs_section(data):
        if joaat(name) in hash_table:
            referenced.add(name)
        elif name in hash_table.values():
            referenced.add(name)

    # Modo 2: hashes JOAAT big-endian
    referenced.update(_resolve_hashes(data, hash_table))

    # Remove o próprio nome do YMF da lista (auto-referência)
    own_stem = ymf_path.stem.lower()
    referenced.discard(own_stem)

    return referenced


# ─────────────────────────────────────────────
#  Leitura de ymap/ytyp para encontrar assets
# ─────────────────────────────────────────────

def _read_xml_safe(path: Path) -> ET.Element | None:
    """Lê XML ignorando arquivos binários RSC7."""
    try:
        with open(path, 'rb') as f:
            magic = f.read(4)
        if magic == b'RSC7':
            return None
        tree = ET.parse(path)
        return tree.getroot()
    except (ET.ParseError, OSError, IOError):
        return None


def get_ymap_referenced_names(ymap_path: Path) -> set[str]:
    """
    Extrai nomes de arquivos referenciados por um .ymap XML:
      - archetypeName  → ytyp / ydr / yft / ydd
      - physicsDictionaries → ybn
    Retorna stems lowercase.
    """
    root = _read_xml_safe(ymap_path)
    if root is None:
        return set()

    names: set[str] = set()

    for elem in root.iter('archetypeName'):
        if elem.text:
            v = elem.text.strip().lower()
            if v and v not in ('null', 'none', ''):
                names.add(v)

    for pd in root.iter('physicsDictionaries'):
        for item in pd.iter('Item'):
            if item.text:
                v = item.text.strip().lower()
                if v and v not in ('null', 'none', ''):
                    names.add(v)

    return names


def get_ytyp_referenced_names(ytyp_path: Path) -> set[str]:
    """
    Extrai nomes de arquivos referenciados por um .ytyp XML:
      - textureDictionary → ytd
      - drawableDictionary → ydd
      - assetName (ASSET_TYPE_DRAWABLE) → ydr
      - assetName (ASSET_TYPE_FRAGMENT) → yft
    Retorna stems lowercase.
    """
    root = _read_xml_safe(ytyp_path)
    if root is None:
        return set()

    names: set[str] = set()

    for item in root.iter('Item'):
        for tag in ('textureDictionary', 'drawableDictionary'):
            el = item.find(tag)
            if el is not None and el.text:
                v = el.text.strip().lower()
                if v and v not in ('null', 'none', ''):
                    names.add(v)

        asset_name_el = item.find('assetName')
        if asset_name_el is not None and asset_name_el.text:
            v = asset_name_el.text.strip().lower()
            if v and v not in ('null', 'none', ''):
                names.add(v)

    return names
