# Moonlight Organizer

> Gerenciador simples de jogos e capas para hosts de streaming **Apollo**, **Sunshine** e **Moonlight Host**.

O **Moonlight Organizer** é uma aplicação simples projetada para facilitar a adição de jogos e capas nos hosts do Moonlight e seus forks.

---

## Recursos principais

- **Painel Web Moderno & CLI Interativa**: Gerencie suas aplicações através de um painel de controle web responsivo ou via terminal interativo (`AutoMoonlighter`).
- **Busca de Capas Verticais (9:16)**:
  - Pesquisa automática de artes oficiais na **Steam Store**.
  - Pesquisa de capas customizadas feitas pela comunidade no **SteamGridDB**.
  - Download e vínculo direto no diretório de capas do host.
- **Importação e Escaneamento Automático**:
  - Escaneia atalhos (`.lnk` e `.url`) da Área de Trabalho do usuário e pública.
  - Detecta jogos instalados em launchers como **Steam**, **Epic Games**, **GOG** e **Ubisoft Connect**.
- **Configuração Centralizada**:
  - Gerenciamento unificado através do `config.json`.
  - Assistente de configuração inicial interativo para primeiro uso.
- **Gerenciador de Backups**:
  - Criação de backup automático na primeira execução e antes de grandes alterações.
  - Interface para criação e restauração rápida de backups do `apps.json`.
- **Controle de Serviço do Windows**:
  - Botão integrado para reiniciar o serviço do host (`SunshineService` / `Apollo`) diretamente pelo painel web ou CLI.

---

## Separação dos Modos (CLI vs Web)

O **Moonlight Organizer** disponibiliza duas formas de uso independentes e integradas:

1. **Modo CLI (`AutoMoonlighter`)**:
   - Terminal interativo leve em Python, ideal para uso rápido e sem dependências de navegador.
   - Inclui a opção no menu (`[5] Modo 5: Abrir Painel Web`) que permite disparar a versão Web e abrir o navegador automaticamente.

2. **Modo Painel Web**:
   - Interface gráfica moderna desenvolvida em React + Vite + FastAPI.
   - Oferece uma experiência visual rica, busca visual de capas, escaneamento de launchers e atalhos.

Ambas as versões compartilham a mesma configuração centralizada (`config.json`) e alteram o mesmo arquivo de aplicações (`apps.json`), garantindo sincronia total entre os dois modos.

---

## Estrutura do Projeto

```text
Moonlight Organizer/
├── CLI/
│   └── AutoMoonlighter.py     # Aplicação em linha de comando (CLI)
├── WEB/
│   ├── backend/               # Servidor FastAPI em Python
│   │   ├── server.py
│   │   └── requirements.txt
│   ├── frontend/              # Interface Web em React + Vite + TailwindCSS
│   │   ├── src/
│   │   └── package.json
│   └── start.py               # Script de compilação e inicialização web
├── Iniciar.bat                # Atalho para iniciar a CLI
├── Iniciar Web.bat            # Atalho para iniciar o Painel Web
├── Instalar Dependencias.bat  # Script para instalação automatizada de libs
├── config.json                # Arquivo central de configurações (gerado no 1º uso)
├── LICENSE                    # Licença MIT
└── README.md
```

---

## Requisitos Prévios

- **Windows 10 ou 11**
- **Python 3.10+** (marcar a opção "Add Python to PATH" durante a instalação)
- **Node.js 18+** (necessário para compilação do painel web)

---

## Instalação e Uso

### 1. Clonar o repositório

```bash
git clone https://github.com/yGuilhermy/MoonlightOrganizer.git
cd MoonlightOrganizer
```

### 2. Instalar dependências

Execute o arquivo `Instalar Dependencias.bat` ou rode manualmente:

```bash
python -m pip install -r WEB/backend/requirements.txt
cd WEB/frontend && npm install
```

### 3. Iniciar a Aplicação

- **Modo CLI**: Execute `Iniciar.bat` ou abra no terminal com `python CLI/AutoMoonlighter.py`.
- **Modo Painel Web**: Execute `Iniciar Web.bat` ou abra no terminal com `python WEB/start.py`. O navegador abrirá automaticamente em `http://localhost:9000`.

---

## Créditos e Agradecimentos

Este projeto foi desenvolvido para integrar e facilitar a experiência com as incríveis ferramentas open-source da comunidade de Game Streaming:

- **[Moonlight Game Streaming](https://moonlight-stream.org/)**: Cliente open-source de transmissão de jogos de alta performance e baixa latência. [(GitHub)](https://github.com/moonlight-stream)
- **[Sunshine](https://github.com/LizardByte/Sunshine)**: Servidor host open-source de transmissão de jogos mantido pela comunidade LizardByte.
- **[Apollo](https://github.com/ClassicOldSong/Apollo)**: Fork aprimorado do Sunshine desenvolvido por ClassicOldSong
- **[SteamGridDB](https://www.steamgriddb.com/)**: Plataforma comunitária para compartilhamento de artes e capas de jogos.

---

## Nota

Criei esse projeto puramente pra facilitar minha vida, não espere grandes coisas, teve ajuda da IA.

## Licença

Distribuído sob a licença **MIT**. Veja o arquivo `LICENSE` para mais detalhes.
