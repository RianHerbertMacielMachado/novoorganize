# FiveM Map Organizer — Desktop App

Aplicativo desktop para organizar arquivos de mapas GTA V / FiveM em recursos prontos para uso.

Lê arquivos diretamente do disco — sem upload, sem web — processa 4.000+ arquivos em ~1 segundo.

---

## Como usar

1. **Abra o app** (`FiveMMapOrganizer.exe` ou `python main.py`)
2. **Source** → clique em `Browse...` e selecione a pasta com os arquivos brutos (`.ymf`, `.ymap`, `.ytyp`, `.ybn`, `.ydr`, `.ytd`, etc.)
3. **Destination** → selecione ou crie a pasta de saída
4. Clique em **Organize Maps**
5. Aguarde o progresso (scan + organização)
6. Clique em **📁 Open Folder** para ver o resultado

### Estrutura gerada

```
destination/
├── ny_rank/
│   ├── fxmanifest.lua
│   └── stream/
│       ├── ny_rank.ymf
│       ├── ny_rank.ymap
│       ├── ny_rank_01.ydr
│       └── ...
├── casas/
│   ├── fxmanifest.lua
│   └── stream/
│       ├── manifest_casas.ymf
│       ├── casas.ytd
│       ├── casas_tunnel.ydr
│       └── ...
└── _nao_classificados/   ← arquivos sem grupo identificado
```

---

## Lógica do Scanner (v3.1)

O scanner segue exatamente a cadeia do CodeWalker:

```
_manifest.ymf
  └─► parse JOAAT hash / STRS  →  lista de .ymap e .ytyp
        └─► lê XML de cada .ymap/.ytyp  →  assets referenciados
              (.ybn, .ydr, .ytd, .yft…)
              └─► fallback RSC7: stem prefix expansion
                    └─► recurso nomeado = pasta única
```

---

## Gerar o .exe (Windows)

### Opção 1 — Build com 1 clique

```
build.bat
```

O script instala as dependências, compila e salva o exe em `dist/FiveMMapOrganizer.exe`.

### Opção 2 — Manual

```bat
pip install -r requirements.txt
pyinstaller FiveMMapOrganizer.spec --clean --noconfirm
```

### Requisitos para build

| Requisito | Versão mínima |
|-----------|--------------|
| Python    | 3.10+        |
| customtkinter | 5.2.0+  |
| PyInstaller   | 6.3.0+  |

> **Nota:** O build deve ser feito **no Windows** para gerar `.exe`. No Linux/Mac gera binário para a plataforma local.

---

## Executar sem compilar (Python instalado)

```bash
pip install customtkinter
python main.py
```

---

## Estrutura do projeto

```
webapp/
├── main.py                    # Entry point — instala deps e lança GUI
├── requirements.txt           # Dependências Python
├── FiveMMapOrganizer.spec     # Config PyInstaller
├── build.bat                  # Script de build Windows
│
├── core/
│   ├── scanner.py             # Scanner v3.1 — YMF-first + JOAAT
│   ├── ymf_linker.py          # Parser YMF binário (PSO/PSIN)
│   ├── organizer.py           # Copia/move arquivos + gera fxmanifest.lua
│   └── manifest.py            # Gerador fxmanifest.lua
│
├── ui/
│   ├── app.py                 # Janela principal (customtkinter)
│   ├── sidebar.py             # Navegação lateral
│   └── pages/
│       ├── organize_page.py   # Página principal (5 etapas)
│       ├── preview_page.py    # Preview dos recursos
│       ├── report_page.py     # Relatório
│       └── settings_page.py   # Configurações
│
└── web/                       # Versão web (Flask) — alternativa browser
    └── server.py
```

---

## Configurações disponíveis (aba Settings)

| Opção | Valores | Padrão |
|-------|---------|--------|
| Operation | `copy` / `move` | `copy` |
| On Duplicate | `skip` / `overwrite` / `rename` | `skip` |
| Include Subfolders | on/off | off |
| Auto Report | on/off | on |

---

## Resultados típicos

- **4.188 arquivos** → **816 recursos** em ~1.4 segundos
- **80 grupos YMF** (manifesto explícito) + **736 grupos por nome**
- **1 não classificado**
- **0 nomes duplicados**
