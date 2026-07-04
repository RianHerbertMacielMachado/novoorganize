# -*- mode: python ; coding: utf-8 -*-
#
# PyInstaller spec file for FiveM Map Organizer
# Run on Windows:  pyinstaller FiveMMapOrganizer.spec
#
import sys
from pathlib import Path
from PyInstaller.utils.hooks import collect_data_files, collect_submodules

# ──────────────────────────────────────────────────────────────────────────────
# customtkinter ships its own theme/image assets — we must bundle them manually
# ──────────────────────────────────────────────────────────────────────────────
import customtkinter
CTK_DIR = Path(customtkinter.__file__).parent
ctk_datas = collect_data_files('customtkinter')

block_cipher = None

a = Analysis(
    ['main.py'],
    pathex=['.'],
    binaries=[],
    datas=ctk_datas,          # customtkinter assets (themes, images)
    hiddenimports=[
        'customtkinter',
        'tkinter',
        'tkinter.ttk',
        'tkinter.filedialog',
        'tkinter.messagebox',
        '_tkinter',
        'PIL',                 # Pillow — used internally by customtkinter
        'PIL._imagingtk',
        'PIL.ImageTk',
    ],
    hookspath=[],
    hooksconfig={},
    runtime_hooks=[],
    excludes=[
        'flask',
        'werkzeug',
        'jinja2',
        'numpy',
        'pandas',
        'matplotlib',
        'scipy',
        'pytest',
    ],
    win_no_prefer_redirects=False,
    win_private_assemblies=False,
    cipher=block_cipher,
    noarchive=False,
)

pyz = PYZ(a.pure, a.zipped_data, cipher=block_cipher)

exe = EXE(
    pyz,
    a.scripts,
    a.binaries,
    a.zipfiles,
    a.datas,
    [],
    name='FiveMMapOrganizer',
    debug=False,
    bootloader_ignore_signals=False,
    strip=False,
    upx=True,                  # compress with UPX if available (smaller .exe)
    upx_exclude=[],
    runtime_tmpdir=None,
    console=False,             # GUI app — no console window
    disable_windowed_traceback=False,
    target_arch=None,
    codesign_identity=None,
    entitlements_file=None,
    # icon='assets/icon.ico',  # uncomment and add icon.ico to assets/ if desired
    version_file=None,
)
