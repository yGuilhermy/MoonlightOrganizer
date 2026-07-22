import os
import json
import uuid
import hashlib
import sys
import ctypes
import urllib.parse
import subprocess
import datetime
from pathlib import Path
import win32com.client
import requests

CONFIG_FILE = Path(__file__).parent.parent / "config.json"
DEFAULT_CONFIG = {
    "sgdb_key": "",
    "apollo_dir": ""
}

def load_config():
    config = DEFAULT_CONFIG.copy()
    if CONFIG_FILE.exists():
        try:
            with open(CONFIG_FILE, "r", encoding="utf-8") as f:
                data = json.load(f)
                config.update(data)
        except:
            pass
    return config

def save_config(config):
    try:
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(config, f, indent=4, ensure_ascii=False)
        if "sgdb_key" in config and config["sgdb_key"]:
            try:
                Path("steamgriddb_key.txt").write_text(config["sgdb_key"], encoding="utf-8")
            except:
                pass
    except:
        pass

def get_apollo_dir():
    config = load_config()
    apollo_dir = config.get("apollo_dir", "").strip()
    if not apollo_dir:
        return None
    return Path(apollo_dir)

def get_apps_json_path():
    d = get_apollo_dir()
    return (d / "apps.json") if d else None

def get_covers_dir():
    d = get_apollo_dir()
    return (d / "covers") if d else None

def get_service_name():
    d = str(get_apollo_dir() or "").lower()
    if "sunshine" in d:
        return "Sunshine"
    elif "moonlight" in d:
        return "Moonlight"
    return "Apollo"

def is_config_valid():
    if not CONFIG_FILE.exists():
        return False
    try:
        with open(CONFIG_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            apollo_dir = data.get("apollo_dir", "").strip()
            if not apollo_dir:
                return False
            if not Path(apollo_dir).exists():
                return False
            return True
    except:
        return False

def create_automatic_backup():
    try:
        apollo_dir = get_apollo_dir()
        apps_file = apollo_dir / "apps.json"
        if apps_file.exists():
            backups_dir = Path(__file__).parent.parent / "Backups"
            backups_dir.mkdir(parents=True, exist_ok=True)
            timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
            backup_file = backups_dir / f"apps_backup_initial_{timestamp}.json"
            with open(apps_file, "r", encoding="utf-8") as src:
                data = json.load(src)
            with open(backup_file, "w", encoding="utf-8") as dst:
                json.dump(data, dst, indent=4, ensure_ascii=False)
            print(f"[+] Backup automático inicial criado: {backup_file.name}")
    except:
        pass

def run_initial_cli_setup():
    print("\n" + "=" * 55)
    print("      CONFIGURAÇÃO INICIAL - AUTOMOONLIGHTER      ")
    print("=" * 55)
    print("\nNenhum arquivo de configuração válido foi encontrado.")
    print("Diretórios padrão comuns de instalação:")
    print(r" - Apollo:   C:\Program Files\Apollo\config")
    print(r" - Sunshine: C:\Program Files\Sunshine\config")
    
    apollo_dir = ""
    while not apollo_dir:
        input_dir = input(r"\nDigite o diretório do apps.json [Padrão: C:\Program Files\Apollo\config]: ").strip()
        if not input_dir:
            input_dir = r"C:\Program Files\Apollo\config"
        apollo_dir = input_dir

    print("\n[!] O SteamGridDB permite buscar capas personalizadas.")
    print("Link para obter chave gratuita: https://www.steamgriddb.com/profile/preferences/api")
    sgdb_key = input("Cole sua API Key do SteamGridDB (Opcional - Enter para pular): ").strip()
    
    config = {
        "apollo_dir": apollo_dir,
        "sgdb_key": sgdb_key
    }
    save_config(config)
    print("[+] Configuração inicial salva no config.json!")
    create_automatic_backup()

def is_admin():
    try:
        return ctypes.windll.shell32.IsUserAnAdmin()
    except:
        return False

def load_apps():
    if not is_config_valid():
        return {"apps": []}
    apps_path = get_apps_json_path()
    if not apps_path or not apps_path.exists():
        print(f"[-] Arquivo apps.json não encontrado em {apps_path}. Criando uma nova estrutura.")
        return {"apps": []}
    try:
        with open(apps_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                return {"apps": data}
            return data
    except Exception as e:
        print(f"[-] Erro ao ler apps.json: {e}")
        sys.exit(1)

def save_apps(data):
    try:
        apollo_dir = get_apollo_dir()
        apollo_dir.mkdir(parents=True, exist_ok=True)
        apps_path = get_apps_json_path()
        with open(apps_path, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
        print("[+] Configuração salva com sucesso no apps.json!")
    except Exception as e:
        print(f"[-] Erro ao salvar apps.json: {e}")

def get_sgdb_key():
    config = load_config()
    if config.get("sgdb_key"):
        return config["sgdb_key"]
    
    print("\n[!] O SteamGridDB requer uma chave de API para buscas.")
    print("Obtenha sua chave gratuita em: https://www.steamgriddb.com/profile/preferences/api")
    key = input("Cole sua API Key do SteamGridDB aqui (ou pressione Enter para pular): ").strip()
    if key:
        config["sgdb_key"] = key
        save_config(config)
        return key
    return ""

def get_steam_cover(game_name):
    encoded_name = urllib.parse.quote(game_name)
    url = f"https://store.steampowered.com/api/storesearch/?term={encoded_name}&l=brazilian&cc=BR"
    try:
        response = requests.get(url, timeout=5, headers={"User-Agent": "Mozilla/5.0"})
        if response.status_code == 200:
            items = response.json().get("items", [])
            if items:
                options = []
                for item in items[:5]:
                    appid = item["id"]
                    options.append({
                        "name": item["name"],
                        "url": f"https://cdn.akamai.steamstatic.com/steam/apps/{appid}/library_600x900.jpg"
                    })
                return options
    except:
        pass
    return []

def download_image(url):
    try:
        res = requests.get(url, timeout=10)
        if res.status_code == 200:
            img_data = res.content
            img_hash = hashlib.md5(img_data).hexdigest()
            covers_dir = get_covers_dir()
            covers_dir.mkdir(parents=True, exist_ok=True)
            img_path = covers_dir / f"{img_hash}.png"
            with open(img_path, "wb") as f:
                f.write(img_data)
            print(f"[+] Imagem baixada com sucesso!")
            return str(img_path)
        else:
            print(f"[-] Falha no download: Código de status HTTP {res.status_code}")
    except Exception as e:
        print(f"[-] Erro de conexão durante o download: {e}")
    return ""

def fetch_steam_flow(game_name, fallback_to_sgdb=False):
    options = get_steam_cover(game_name)
    if not options:
        if fallback_to_sgdb:
            return "__TRIGGER_FALLBACK__"
        print("[-] Nenhuma capa vertical encontrada no Steam.")
        return None
        
    print("\nCapas verticais encontradas no Steam:")
    for idx, opt in enumerate(options, 1):
        print(f" [{idx}] {opt['name']}")
    print(" [M] Inserir caminho local manualmente")
    if not fallback_to_sgdb:
        print(" [G] Mudar para busca via SteamGridDB")
    print(" [0] Voltar ao seletor de imagens")
    
    choice = input("\nEscolha uma opção: ").strip().lower()
    if choice == '0' or not choice:
        return None
    elif choice == 'g' and not fallback_to_sgdb:
        return fetch_sgdb_flow(game_name)
    elif choice == 'm':
        path_local = input("\nDigite o caminho local da imagem: ").strip().replace('"', '')
        return path_local if path_local else ""
    elif choice.isdigit() and 1 <= int(choice) <= len(options):
        selected = options[int(choice) - 1]
        print(f"[~] Baixando capa do Steam: {selected['name']}...")
        img_path = download_image(selected["url"])
        if img_path:
            return img_path
        else:
            print("[-] Erro ao processar o arquivo de imagem da Steam.")
            if fallback_to_sgdb:
                return "__TRIGGER_FALLBACK__"
            input("Pressione Enter para voltar ao menu de imagens...")
    return None

def fetch_sgdb_flow(game_name):
    api_key = get_sgdb_key()
    if not api_key:
        print("[-] Chave do SteamGridDB ausente ou inválida. Abortando busca por este provedor.")
        return None
        
    print(f"\n[~] Buscando jogo '{game_name}' no SteamGridDB...")
    try:
        url = f"https://www.steamgriddb.com/api/v2/search/autocomplete/{urllib.parse.quote(game_name)}"
        headers = {"Authorization": f"Bearer {api_key}"}
        res = requests.get(url, headers=headers, timeout=5)
        
        if res.status_code != 200:
            print(f"[-] Erro na API do SteamGridDB (Status {res.status_code}).")
            return None
            
        res_json = res.json()
        if not res_json.get("success") or not res_json.get("data"):
            print("[-] Nenhum resultado encontrado para este nome no SteamGridDB.")
            return None
            
        games = res_json["data"]
        print("\nResultados no SteamGridDB:")
        for idx, g in enumerate(games[:5], 1):
            print(f" [{idx}] {g['name']}")
        print(" [0] Voltar")
        
        g_choice = input("\nSelecione o jogo correspondente: ").strip()
        if g_choice == "0" or not g_choice:
            return None
            
        if g_choice.isdigit() and 1 <= int(g_choice) <= len(games[:5]):
            selected_game = games[int(g_choice) - 1]
            game_id = selected_game["id"]
            
            print(f"[~] Carregando imagens verticais para '{selected_game['name']}'...")
            grids_url = f"https://www.steamgriddb.com/api/v2/grids/game/{game_id}?dimensions=600x900,460x215"
            res_grids = requests.get(grids_url, headers=headers, timeout=5)
            
            if res_grids.status_code == 200:
                grids_json = res_grids.json()
                if grids_json.get("success") and grids_json.get("data"):
                    grids = grids_json["data"]
                    print("\nCapas verticais encontradas (Comunidade):")
                    for idx, grid in enumerate(grids[:5], 1):
                        print(f" [{idx}] Capa {idx} ({grid.get('style', 'N/A')} - {grid.get('width')}x{grid.get('height')})")
                    print(" [0] Voltar")
                    
                    grid_choice = input("\nEscolha a capa para download: ").strip()
                    if grid_choice == "0" or not grid_choice:
                        return None
                        
                    if grid_choice.isdigit() and 1 <= int(grid_choice) <= len(grids[:5]):
                        selected_grid = grids[int(grid_choice) - 1]
                        print("[~] Baixando asset do SteamGridDB...")
                        img_path = download_image(selected_grid["url"])
                        if img_path:
                            return img_path
                        print("[-] Falha crítica ao salvar o arquivo do SteamGridDB.")
                        input("Pressione Enter para voltar ao menu de imagens...")
                else:
                    print("[-] Nenhuma arte no formato vertical (9:16) foi encontrada.")
    except Exception as e:
        print(f"[-] Erro de conexão com o SteamGridDB: {e}")
    return None

def handle_image_selection(game_name):
    while True:
        print(f"\nMenu de Imagem para '{game_name}':")
        print(" [1] Buscar via Steam (Oficial 9:16)")
        print(" [2] Buscar via SteamGridDB (Customizadas/Comunidade)")
        print(" [3] Modo Combo/Fallback (Tenta Steam -> Vai para SteamGridDB se falhar)")
        print(" [4] Ignorar / Sem imagem (Deixar campo vazio)")
        print(" [C] CANCELAR A ADIÇÃO/EDIÇÃO DESTE JOGO POR COMPLETO")
        
        prov = input("\nEscolha uma opção: ").strip().lower()
        
        if prov == 'c':
            return "__CANCEL_GAME__"
        elif prov == '4':
            return ""
        elif prov == '1':
            path = fetch_steam_flow(game_name)
            if path is not None: return path
        elif prov == '2':
            path = fetch_sgdb_flow(game_name)
            if path is not None: return path
        elif prov == '3':
            print("\n[~] Iniciando tentativa primária com o Steam...")
            path = fetch_steam_flow(game_name, fallback_to_sgdb=True)
            if path == "__TRIGGER_FALLBACK__":
                print("\n[!] Steam sem resultados ou com erro no download.")
                print("[~] Ativando Fallback automático: Pesquisando no SteamGridDB...")
                path = fetch_sgdb_flow(game_name)
            if path is not None and path != "__TRIGGER_FALLBACK__": 
                return path
        else:
            print("[-] Opção inválida.")

def check_lnk_elevation(lnk_path):
    try:
        with open(lnk_path, "rb") as f:
            data = f.read()
            if b"RUNAS" in data or b"runas" in data:
                return True
    except:
        pass
    return False

def extract_url_shortcut(file_path):
    try:
        with open(file_path, "r", encoding="utf-8", errors="ignore") as f:
            for line in f:
                if line.strip().startswith("URL="):
                    url_target = line.split("URL=")[1].strip()
                    return f'cmd.exe /c start {url_target}'
    except:
        pass
    return ""

def build_game_obj(name, cmd, image_path, elevated, virtual_display, custom_uuid=None):
    return {
        "allow-client-commands": True,
        "auto-detach": True,
        "cmd": cmd,
        "elevated": elevated,
        "exclude-global-prep-cmd": False,
        "exclude-global-state-cmd": False,
        "exit-timeout": 5,
        "gamepad": "",
        "image-path": image_path,
        "name": name,
        "output": "",
        "per-client-app-identity": False,
        "scale-factor": 100,
        "state-cmd": [],
        "terminate-on-pause": False,
        "use-app-identity": False,
        "uuid": custom_uuid if custom_uuid else str(uuid.uuid4()).upper(),
        "virtual-display": virtual_display,
        "wait-all": True
    }

def add_or_update_game(apps_list, name, cmd, image_path, elevated, virtual_display):
    existing_index = None
    for idx, app in enumerate(apps_list):
        if app.get("name", "").lower() == name.lower():
            existing_index = idx
            break
            
    if existing_index is not None:
        print(f"\n[!] O jogo '{name}' já está cadastrado no Apollo.")
        print(" [1] Editar / Substituir a entrada existente (Mantém o mesmo UUID)")
        print(" [2] Criar uma nova entrada duplicada independente")
        escolha = input("\nEscolha uma opção (Padrão 1): ").strip()
        
        if escolha != "2":
            original_uuid = apps_list[existing_index].get("uuid")
            if not image_path and apps_list[existing_index].get("image-path"):
                image_path = apps_list[existing_index].get("image-path")
                
            updated_game = build_game_obj(name, cmd, image_path, elevated, virtual_display, custom_uuid=original_uuid)
            apps_list[existing_index] = updated_game
            print(f"[+] Entrada do jogo '{name}' atualizada com sucesso!")
            return
            
    new_game = build_game_obj(name, cmd, image_path, elevated, virtual_display)
    apps_list.append(new_game)
    print(f"[+] Novo jogo '{name}' adicionado com sucesso!")

def restart_apollo():
    svc = get_service_name()
    print("\n" + "=" * 50)
    print(f"         REINICIANDO SERVIÇO {svc.upper()}         ")
    print("=" * 50)
    
    print(f"[~] Tentando reiniciar via Serviço do Windows ({svc}Service)...")
    subprocess.run(f"net stop {svc}Service", shell=True, capture_output=True)
    start_svc = subprocess.run(f"net start {svc}Service", shell=True, capture_output=True, text=True)
    
    if start_svc.returncode == 0:
        print(f"[+] Serviço do {svc} reiniciado com sucesso!")
        input("\nPressione Enter para continuar...")
        return

    print("[~] Serviço não detectado ou inativo. Reiniciando por árvore de processos...")
    subprocess.run("taskkill /f /im sunshine.exe", shell=True, capture_output=True)
    subprocess.run("taskkill /f /im apollo.exe", shell=True, capture_output=True)
    
    possible_exes = [
        Path(r"C:\Program Files\Apollo\sunshine.exe"),
        Path(r"C:\Program Files\Apollo\apollo.exe"),
        Path(r"C:\Program Files\Sunshine\sunshine.exe"),
    ]
    
    launched = False
    for exe in possible_exes:
        if exe.exists():
            print(f"[~] Inicializando executável: {exe.name}")
            try:
                os.startfile(str(exe))
                print(f"[+] Processo do {svc} disparado em background!")
                launched = True
                break
            except Exception as e:
                print(f"[-] Erro ao executar {exe.name}: {e}")
                
    if not launched:
        print(f"[-] Não foi possível encontrar ou disparar o executável do {svc} automaticamente.")
    input("\nPressione Enter para continuar...")

def manage_existing_apps(apps_list, config_data, is_root_dict):
    while True:
        if not apps_list:
            print("\n[-] Nenhuma aplicação cadastrada no apps.json do Apollo.")
            return

        print("\n" + "=" * 50)
        print("         GERENCIAR APLICATIVOS ATUAIS         ")
        print("=" * 50)
        
        for idx, app in enumerate(apps_list, 1):
            name = app.get("name", "Sem Nome")
            cmd = app.get("cmd", "")
            elev = "Sim" if app.get("elevated") else "Não"
            v_disp = "Sim" if app.get("virtual-display") else "Não"
            cmd_preview = f"{cmd[:55]}..." if len(cmd) > 55 else cmd
            print(f" [{idx}] {name}\n     └─ Executável: {cmd_preview}\n     └─ Configs:    [Elevado: {elev}]  [Tela Virtual: {v_disp}]")
            print("-" * 50)
            
        print(" [0] Voltar ao Menu Principal")
        
        escolha = input("\nSelecione o número do jogo para gerenciar: ").strip()
        if escolha == "0" or not escolha:
            break
            
        if not escolha.isdigit() or not (1 <= int(escolha) <= len(apps_list)):
            print("[-] Opção inválida.")
            continue
            
        app_idx = int(escolha) - 1
        selected_app = apps_list[app_idx]
        
        print(f"\n[~] Aplicativo Selecionado: '{selected_app.get('name')}'")
        print(" [1] Editar Configurações")
        print(" [2] EXCLUIR Entrada por Completo")
        print(" [0] Voltar")
        
        acao = input("\nEscolha uma ação: ").strip()
        if acao == "0" or not acao:
            continue
            
        elif acao == "2":
            confirmar = input(f"[!] ATENÇÃO: Tem certeza que deseja remover '{selected_app.get('name')}'? (s/N): ").strip().lower()
            if confirmar == 's':
                deleted_name = apps_list.pop(app_idx).get("name")
                if is_root_dict: config_data["apps"] = apps_list
                else: config_data = apps_list
                save_apps(config_data)
                print(f"[+] '{deleted_name}' foi removido com sucesso!")
            continue
            
        elif acao == "1":
            draft = selected_app.copy()
            while True:
                print(f"\n" + "-" * 40)
                print(f" Painel de Edição: {draft.get('name')}")
                print("-" * 40)
                print(f" [1] Nome:           {draft.get('name')}")
                print(f" [2] Executável/Cmd: {draft.get('cmd')}")
                print(f" [3] Imagem/Capa:    {draft.get('image-path') or 'Nenhuma'}")
                print(f" [4] Modo Elevado:   {'Ativado (Admin)' if draft.get('elevated') else 'Desativado'}")
                print(f" [5] Tela Virtual:   {'Ativado' if draft.get('virtual-display') else 'Desativado'}")
                print(f" [6] Alterar TODOS os campos em sequência")
                print(f" [7] >> SALVAR ALTERAÇÕES CORRENTES <<")
                print(f" [0] Voltar (Descartar alterações locais)")
                
                edit_opt = input("\nSelecione o campo que deseja modificar: ").strip()
                if edit_opt == "0":
                    break
                elif edit_opt == "1":
                    novo_nome = input(f"Novo Nome [{draft.get('name')}]: ").strip()
                    if novo_nome: draft['name'] = novo_nome
                elif edit_opt == "2":
                    novo_cmd = input(f"Novo Comando [{draft.get('cmd')}]: ").strip().replace('"', '')
                    if novo_cmd: draft['cmd'] = novo_cmd
                elif edit_opt == "3":
                    nova_capa = handle_image_selection(draft['name'])
                    if nova_capa == "__CANCEL_GAME__":
                        print("[~] Modificação cancelada. Retornando à listagem...")
                        return
                    draft['image-path'] = nova_capa
                elif edit_opt == "4":
                    status_atual = 's' if draft.get('elevated') else 'n'
                    ans = input(f"Executar como Administrador? (s/n) [Atual: {status_atual}]: ").strip().lower()
                    if ans in ['s', 'n']: draft['elevated'] = (ans == 's')
                elif edit_opt == "5":
                    status_atual = 's' if draft.get('virtual-display') else 'n'
                    ans = input(f"Abrir em Tela Virtual por padrão? (s/n) [Atual: {status_atual}]: ").strip().lower()
                    if ans in ['s', 'n']: draft['virtual-display'] = (ans == 's')
                elif edit_opt == "6":
                    print("\n--- Modo Sequencial Completo ---")
                    n = input(f"Nome do Jogo [{draft.get('name')}]: ").strip()
                    if n: draft['name'] = n
                    c = input(f"Comando/Flags [{draft.get('cmd')}]: ").strip().replace('"', '')
                    if c: draft['cmd'] = c
                    img = handle_image_selection(draft['name'])
                    if img == "__CANCEL_GAME__": return
                    draft['image-path'] = img
                    draft['elevated'] = input("Executar como Admin? (s/N): ").strip().lower() == 's'
                    draft['virtual-display'] = input("Usar Tela Virtual por padrão? (s/N): ").strip().lower() == 's'
                elif edit_opt == "7":
                    apps_list[app_idx] = draft
                    if is_root_dict: config_data["apps"] = apps_list
                    else: config_data = apps_list
                    save_apps(config_data)
                    break

def run_web_panel():
    web_script = Path(__file__).parent.parent / "WEB" / "start.py"
    if web_script.exists():
        print("\n[~] Iniciando Painel Web e abrindo navegador...")
        subprocess.run([sys.executable, str(web_script)], cwd=str(web_script.parent))
    else:
        print("[-] Script do Painel Web não encontrado.")

def main():
    if not is_config_valid():
        run_initial_cli_setup()
    get_covers_dir().mkdir(parents=True, exist_ok=True)
    while True:
        svc = get_service_name()
        print("\n" + "=" * 45)
        print(f"     AutoMoonlighter v4.1 - {svc} CLI     ")
        print("=" * 45)
        
        config_data = load_apps()
        is_root_dict = isinstance(config_data, dict) and "apps" in config_data
        apps_list = config_data["apps"] if is_root_dict else config_data

        print("\n[1] Modo 1: Adicionar Jogo Manualmente")
        print("[2] Modo 2: Escanear e Importar da Área de Trabalho (Avançado)")
        print("[3] Modo 3: Gerenciar / Editar Jogos Atuais")
        print(f"[4] Modo 4: Reiniciar Servidor {svc}")
        print("[5] Modo 5: Abrir Painel Web (Navegador)")
        print("[6] Modo 6: Limpar Historico do terminal")
        print("[0] Fechar AutoMoonlighter")
        opcao = input("\nSelecione o modo: ").strip()

        if opcao == "0":
            break
            
        elif opcao == "1":
            name = input("\nNome do Jogo (ou deixe em branco para voltar): ").strip()
            if not name: continue
            cmd = input("Diretório de inicialização + Flags: ").strip().replace('"', '')
            
            image_path = handle_image_selection(name)
            if image_path == "__CANCEL_GAME__":
                print("[~] Adição cancelada pelo usuário. Voltando para a tela inicial.")
                continue
                
            v_disp = input("Abrir em Tela Virtual por padrão? (s/N): ").strip().lower() == 's'
            elevated = input("Executar como Administrador (Elevado)? (s/N): ").strip().lower() == 's'
            
            add_or_update_game(apps_list, name, cmd, image_path, elevated, v_disp)
            if is_root_dict: config_data["apps"] = apps_list
            else: config_data = apps_list
            save_apps(config_data)
            
        elif opcao == "2":
            desktop_user = Path(os.environ["USERPROFILE"]) / "Desktop"
            desktop_public = Path(os.environ.get("PUBLIC", r"C:\Users\Public")) / "Desktop"
            all_shortcut_files = []
            for folder in [desktop_user, desktop_public]:
                if folder.exists():
                    all_shortcut_files.extend(folder.glob("*.lnk"))
                    all_shortcut_files.extend(folder.glob("*.url"))
            
            shortcuts_dict = {}
            for file in all_shortcut_files: shortcuts_dict[file.stem] = file
            if not shortcuts_dict:
                print("[-] Nenhum atalho encontrado nas Áreas de Trabalho.")
                continue

            sorted_names = sorted(shortcuts_dict.keys())
            print("\nJogos detectados na Área de Trabalho:")
            for idx, name in enumerate(sorted_names, 1):
                tipo = "Steam/Link" if shortcuts_dict[name].suffix.lower() == ".url" else "Local"
                print(f" [{idx}] {name} ({tipo})")
                
            escolha = input("\nEscolha o número do jogo para importar (0 para voltar): ").strip()
            if escolha == "0" or not escolha: continue
            if not escolha.isdigit() or not (1 <= int(escolha) <= len(sorted_names)): continue
                
            game_name = sorted_names[int(escolha) - 1]
            selected_file = shortcuts_dict[game_name]
            full_cmd, is_elevated = "", False
            
            if selected_file.suffix.lower() == ".lnk":
                shell = win32com.client.Dispatch("WScript.Shell")
                shortcut = shell.CreateShortCut(str(selected_file))
                target, arguments = shortcut.TargetPath, shortcut.Arguments
                full_cmd = f'"{target}" {arguments}'.strip() if arguments else f'"{target}"'
                is_elevated = check_lnk_elevation(selected_file)
            elif selected_file.suffix.lower() == ".url":
                full_cmd = extract_url_shortcut(selected_file)

            if not full_cmd: continue
            print(f"\n[+] Dados extraídos:\n  > Nome: {game_name}\n  > Comando: {full_cmd}")
            
            image_path = handle_image_selection(game_name)
            if image_path == "__CANCEL_GAME__":
                print("[~] Importação cancelada pelo usuário. Voltando para a tela inicial.")
                continue
                
            v_disp = input("Abrir em Tela Virtual por padrão? (s/N): ").strip().lower() == 's'
            if input(f"Confirmar execução como Admin? (Atual: {is_elevated}) (s/N): ").strip().lower() == 's':
                is_elevated = True
                
            add_or_update_game(apps_list, game_name, full_cmd, image_path, is_elevated, v_disp)
            if is_root_dict: config_data["apps"] = apps_list
            else: config_data = apps_list
            save_apps(config_data)
            
        elif opcao == "3":
            manage_existing_apps(apps_list, config_data, is_root_dict)
            
        elif opcao == "4":
            restart_apollo()
        
        elif opcao == "5":
            run_web_panel()

        elif opcao == "6":
            os.system("cls")
            
if __name__ == "__main__":
    if is_admin():
        main()
    else:
        print("[~] Solicitando privilégios elevados (UAC)...")
        script_path = os.path.abspath(sys.argv[0])
        params = " ".join([f'"{arg}"' for arg in sys.argv[1:]])
        ctypes.windll.shell32.ShellExecuteW(None, "runas", sys.executable, f'"{script_path}" {params}', None, 1)
        sys.exit(0)