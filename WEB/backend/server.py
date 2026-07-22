import os
import json
import uuid
import hashlib
import sys
import ctypes
import urllib.parse
import subprocess
import datetime
import threading
import time
from pathlib import Path
import win32com.client
import win32api
import win32file
import requests
from fastapi import FastAPI, HTTPException, Response
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from pydantic import BaseModel
from typing import List, Optional

CONFIG_FILE = Path(__file__).parent.parent.parent / "config.json"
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

def save_config(data: dict):
    try:
        config = load_config()
        config.update(data)
        with open(CONFIG_FILE, "w", encoding="utf-8") as f:
            json.dump(config, f, indent=4, ensure_ascii=False)
        if "sgdb_key" in config and config["sgdb_key"]:
            try:
                (CONFIG_FILE.parent / "steamgriddb_key.txt").write_text(config["sgdb_key"], encoding="utf-8")
            except:
                pass
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def get_apollo_dir() -> Optional[Path]:
    config = load_config()
    apollo_dir = config.get("apollo_dir", "").strip()
    if not apollo_dir:
        return None
    return Path(apollo_dir)

def get_apps_json_path() -> Optional[Path]:
    d = get_apollo_dir()
    return (d / "apps.json") if d else None

def get_covers_dir() -> Optional[Path]:
    d = get_apollo_dir()
    return (d / "covers") if d else None

def get_service_name() -> str:
    d = str(get_apollo_dir() or "").lower()
    if "sunshine" in d:
        return "Sunshine"
    elif "moonlight" in d:
        return "Moonlight"
    return "Apollo"

def is_config_valid() -> bool:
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
            backups_dir = Path(__file__).parent.parent.parent / "Backups"
            backups_dir.mkdir(parents=True, exist_ok=True)
            timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
            backup_file = backups_dir / f"apps_backup_initial_{timestamp}.json"
            with open(apps_file, "r", encoding="utf-8") as src:
                data = json.load(src)
            with open(backup_file, "w", encoding="utf-8") as dst:
                json.dump(data, dst, indent=4, ensure_ascii=False)
    except:
        pass

app = FastAPI()

app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

class GameApp(BaseModel):
    name: str
    cmd: str
    image_path: Optional[str] = ""
    elevated: bool = False
    virtual_display: bool = False
    uuid: Optional[str] = None
    allow_client_commands: Optional[bool] = True
    auto_detach: Optional[bool] = True
    exclude_global_prep_cmd: Optional[bool] = False
    exclude_global_state_cmd: Optional[bool] = False
    exit_timeout: Optional[int] = 5
    gamepad: Optional[str] = ""
    output: Optional[str] = ""
    per_client_app_identity: Optional[bool] = False
    scale_factor: Optional[int] = 100
    terminate_on_pause: Optional[bool] = False
    use_app_identity: Optional[bool] = False
    wait_all: Optional[bool] = True

class CoverDownloadRequest(BaseModel):
    url: str
    game_name: str

class SettingsRequest(BaseModel):
    sgdb_key: str
    apollo_dir: Optional[str] = r"C:\Program Files\Apollo\config"

def is_admin():
    try:
        return ctypes.windll.shell32.IsUserAnAdmin()
    except:
        return False

def load_apps_raw():
    if not is_config_valid():
        return {"apps": []}
    apps_path = get_apps_json_path()
    if not apps_path or not apps_path.exists():
        return {"apps": []}
    try:
        with open(apps_path, "r", encoding="utf-8") as f:
            data = json.load(f)
            if isinstance(data, list):
                return {"apps": data}
            return data
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def save_apps_raw(data):
    try:
        apollo_dir = get_apollo_dir()
        if not apollo_dir:
            raise HTTPException(status_code=400, detail="Diretório do Apollo não configurado")
        apps_path = get_apps_json_path()
        apollo_dir.mkdir(parents=True, exist_ok=True)
        was_list = False
        if apps_path and apps_path.exists():
            try:
                with open(apps_path, "r", encoding="utf-8") as f:
                    orig = json.load(f)
                    if isinstance(orig, list):
                        was_list = True
            except:
                pass
        to_write = data
        if was_list and isinstance(data, dict) and "apps" in data:
            to_write = data["apps"]
        with open(apps_path, "w", encoding="utf-8") as f:
            json.dump(to_write, f, indent=4, ensure_ascii=False)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

def get_sgdb_key_from_files():
    candidates = [
        SGDB_KEY_FILE,
        Path("../CLI") / SGDB_KEY_FILE,
        Path("CLI") / SGDB_KEY_FILE
    ]
    for c in candidates:
        if c.exists():
            try:
                return c.read_text(encoding="utf-8").strip()
            except:
                pass
    return ""

def save_sgdb_key_to_files(key: str):
    try:
        SGDB_KEY_FILE.write_text(key, encoding="utf-8")
        cli_dir = Path("CLI")
        if cli_dir.exists():
            (cli_dir / SGDB_KEY_FILE).write_text(key, encoding="utf-8")
    except:
        pass

def load_settings_raw():
    default_settings = {"sgdb_key": ""}
    old_key = get_sgdb_key_from_files()
    if old_key:
        default_settings["sgdb_key"] = old_key
    if not SETTINGS_FILE.exists():
        return default_settings
    try:
        with open(SETTINGS_FILE, "r", encoding="utf-8") as f:
            data = json.load(f)
            for k, v in default_settings.items():
                if k not in data:
                    data[k] = v
            return data
    except:
        return default_settings

def save_settings_raw(data):
    try:
        with open(SETTINGS_FILE, "w", encoding="utf-8") as f:
            json.dump(data, f, indent=4, ensure_ascii=False)
        if "sgdb_key" in data:
            save_sgdb_key_to_files(data["sgdb_key"])
    except:
        pass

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

@app.get("/api/apps")
def get_apps():
    if not is_config_valid():
        return []
    config = load_apps_raw()
    raw_list = config.get("apps", [])
    processed = []
    covers_dir = get_covers_dir()
    for item in raw_list:
        img = item.get("image-path", "")
        if img:
            p = Path(img)
            if covers_dir and p.parent == covers_dir:
                img = f"/covers/{p.name}"
        processed.append({
            "name": item.get("name", ""),
            "cmd": item.get("cmd", ""),
            "image_path": img,
            "elevated": item.get("elevated", False),
            "virtual_display": item.get("virtual-display", False),
            "uuid": item.get("uuid", ""),
            "allow_client_commands": item.get("allow-client-commands", True),
            "auto_detach": item.get("auto-detach", True),
            "exclude_global_prep_cmd": item.get("exclude-global-prep-cmd", False),
            "exclude_global_state_cmd": item.get("exclude-global-state-cmd", False),
            "exit_timeout": item.get("exit-timeout", 5),
            "gamepad": item.get("gamepad", ""),
            "output": item.get("output", ""),
            "per-client-app-identity": item.get("per-client-app-identity", False),
            "scale_factor": item.get("scale-factor", 100),
            "terminate_on_pause": item.get("terminate-on-pause", False),
            "use_app_identity": item.get("use-app-identity", False),
            "wait_all": item.get("wait-all", True)
        })
    return processed

@app.post("/api/apps")
def save_apps(apps: List[GameApp]):
    config = load_apps_raw()
    updated_list = []
    for item in apps:
        img = item.image_path or ""
        if img.startswith("/covers/"):
            img_name = img.replace("/covers/", "")
            img = str(get_covers_dir() / img_name)
        
        game_uuid = item.uuid or str(uuid.uuid4()).upper()
        
        updated_list.append({
            "allow-client-commands": item.allow_client_commands,
            "auto-detach": item.auto_detach,
            "cmd": item.cmd,
            "elevated": item.elevated,
            "exclude-global-prep-cmd": item.exclude_global_prep_cmd,
            "exclude-global-state-cmd": item.exclude_global_state_cmd,
            "exit-timeout": item.exit_timeout,
            "gamepad": item.gamepad or "",
            "image-path": img,
            "name": item.name,
            "output": item.output or "",
            "per-client-app-identity": item.per_client_app_identity,
            "scale-factor": item.scale_factor,
            "state-cmd": [],
            "terminate-on-pause": item.terminate_on_pause,
            "use-app-identity": item.use_app_identity,
            "uuid": game_uuid,
            "virtual-display": item.virtual_display,
            "wait-all": item.wait_all
        })
    
    config["apps"] = updated_list
    save_apps_raw(config)
    return {"success": True}

@app.get("/api/shortcuts")
def get_shortcuts():
    desktop_user = Path(os.environ["USERPROFILE"]) / "Desktop"
    desktop_public = Path(os.environ.get("PUBLIC", r"C:\Users\Public")) / "Desktop"
    all_files = []
    for folder in [desktop_user, desktop_public]:
        if folder.exists():
            all_files.extend(folder.glob("*.lnk"))
            all_files.extend(folder.glob("*.url"))
    
    shortcuts = []
    shell = None
    for file in all_files:
        name = file.stem
        cmd = ""
        elevated = False
        if file.suffix.lower() == ".lnk":
            try:
                if shell is None:
                    shell = win32com.client.Dispatch("WScript.Shell")
                shortcut = shell.CreateShortCut(str(file))
                target = shortcut.TargetPath
                arguments = shortcut.Arguments
                cmd = f'"{target}" {arguments}'.strip() if arguments else f'"{target}"'
                elevated = check_lnk_elevation(file)
            except:
                continue
        elif file.suffix.lower() == ".url":
            cmd = extract_url_shortcut(file)
        
        if cmd:
            shortcuts.append({
                "name": name,
                "cmd": cmd,
                "elevated": elevated,
                "type": "Steam/Link" if file.suffix.lower() == ".url" else "Local"
            })
    return sorted(shortcuts, key=lambda x: x["name"].lower())

@app.get("/api/search-covers")
def search_covers(query: str):
    results = {"steam": [], "steamgriddb": []}
    
    encoded_name = urllib.parse.quote(query)
    steam_url = f"https://store.steampowered.com/api/storesearch/?term={encoded_name}&l=brazilian&cc=BR"
    try:
        res = requests.get(steam_url, timeout=5, headers={"User-Agent": "Mozilla/5.0"})
        if res.status_code == 200:
            items = res.json().get("items", [])
            for item in items[:6]:
                appid = item["id"]
                results["steam"].append({
                    "name": item["name"],
                    "url": f"https://cdn.akamai.steamstatic.com/steam/apps/{appid}/library_600x900.jpg"
                })
    except:
        pass

    api_key = load_config().get("sgdb_key", "")
    if api_key:
        try:
            sgdb_url = f"https://www.steamgriddb.com/api/v2/search/autocomplete/{urllib.parse.quote(query)}"
            headers = {"Authorization": f"Bearer {api_key}"}
            res = requests.get(sgdb_url, headers=headers, timeout=5)
            if res.status_code == 200:
                res_json = res.json()
                if res_json.get("success") and res_json.get("data"):
                    games = res_json["data"]
                    for game in games[:3]:
                        game_id = game["id"]
                        grids_url = f"https://www.steamgriddb.com/api/v2/grids/game/{game_id}?dimensions=600x900"
                        res_grids = requests.get(grids_url, headers=headers, timeout=5)
                        if res_grids.status_code == 200:
                            grids_json = res_grids.json()
                            if grids_json.get("success") and grids_json.get("data"):
                                for grid in grids_json["data"][:6]:
                                    results["steamgriddb"].append({
                                        "name": f"{game['name']} (Capa {grid.get('style', 'N/A')})",
                                        "url": grid.get("url"),
                                        "style": grid.get("style"),
                                        "author": grid.get("author", {}).get("name", "Desconhecido")
                                    })
        except:
            pass
            
    return results

@app.post("/api/download-cover")
def download_cover(req: CoverDownloadRequest):
    try:
        covers_dir = get_covers_dir()
        covers_dir.mkdir(parents=True, exist_ok=True)
        res = requests.get(req.url, timeout=10)
        if res.status_code == 200:
            img_data = res.content
            img_hash = hashlib.md5(img_data).hexdigest()
            img_path = covers_dir / f"{img_hash}.png"
            with open(img_path, "wb") as f:
                f.write(img_data)
            return {"success": True, "image_path": f"/covers/{img_hash}.png"}
        else:
            raise HTTPException(status_code=400, detail=f"Download falhou: HTTP {res.status_code}")
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/settings")
def get_settings():
    config = load_config()
    valid = is_config_valid()
    return {
        "needs_setup": not valid,
        "sgdb_key": config.get("sgdb_key", ""),
        "apollo_dir": config.get("apollo_dir", r"C:\Program Files\Apollo\config")
    }

@app.post("/api/settings")
def save_settings(req: SettingsRequest):
    was_invalid = not is_config_valid()
    save_config({
        "sgdb_key": req.sgdb_key,
        "apollo_dir": req.apollo_dir or r"C:\Program Files\Apollo\config"
    })
    if was_invalid or is_config_valid():
        create_automatic_backup()
    return {"success": True}

class RestoreRequest(BaseModel):
    filename: str

BACKUPS_DIR = Path(__file__).parent.parent.parent / "Backups"

@app.post("/api/backup")
def create_backup():
    try:
        apps_path = get_apps_json_path()
        if not apps_path or not apps_path.exists():
            raise HTTPException(status_code=404, detail="Arquivo apps.json não encontrado")
        BACKUPS_DIR.mkdir(parents=True, exist_ok=True)
        timestamp = datetime.datetime.now().strftime("%Y%m%d_%H%M%S")
        backup_file = BACKUPS_DIR / f"apps_backup_{timestamp}.json"
        with open(apps_path, "r", encoding="utf-8") as src:
            data = json.load(src)
        with open(backup_file, "w", encoding="utf-8") as dst:
            json.dump(data, dst, indent=4, ensure_ascii=False)
        return {"success": True, "filename": backup_file.name}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.get("/api/backups")
def list_backups():
    try:
        if not BACKUPS_DIR.exists():
            return []
        files = list(BACKUPS_DIR.glob("apps_backup_*.json"))
        backups = []
        for f in files:
            name_part = f.stem.replace("apps_backup_", "")
            try:
                dt = datetime.datetime.strptime(name_part, "%Y%m%d_%H%M%S")
                formatted_date = dt.strftime("%d/%m/%Y %H:%M:%S")
            except:
                formatted_date = "Data Desconhecida"
            backups.append({
                "filename": f.name,
                "date": formatted_date,
                "timestamp": f.stat().st_mtime
            })
        return sorted(backups, key=lambda x: x["timestamp"], reverse=True)
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/backups/restore")
def restore_backup(req: RestoreRequest):
    try:
        backup_file = BACKUPS_DIR / req.filename
        if not backup_file.exists():
            raise HTTPException(status_code=404, detail="Backup não encontrado")
        with open(backup_file, "r", encoding="utf-8") as src:
            data = json.load(src)
        apollo_dir = get_apollo_dir()
        if not apollo_dir:
            raise HTTPException(status_code=400, detail="Diretório de destino não configurado")
        apollo_dir.mkdir(parents=True, exist_ok=True)
        with open(get_apps_json_path(), "w", encoding="utf-8") as dst:
            json.dump(data, dst, indent=4, ensure_ascii=False)
        return {"success": True}
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@app.post("/api/restart-service")
def restart_service():
    svc_name = get_service_name()
    svc_sys = f"{svc_name}Service" if svc_name != "Sunshine" else "SunshineService"
    subprocess.run(f"net stop {svc_sys}", shell=True, capture_output=True)
    subprocess.run("net stop SunshineService", shell=True, capture_output=True)
    start_svc = subprocess.run(f"net start {svc_sys}", shell=True, capture_output=True, text=True)
    if start_svc.returncode == 0:
        return {"success": True, "message": f"Serviço {svc_name} reiniciado com sucesso"}
    
    subprocess.run("taskkill /f /im sunshine.exe", shell=True, capture_output=True)
    subprocess.run("taskkill /f /im apollo.exe", shell=True, capture_output=True)
    
    possible_exes = [
        Path(r"C:\Program Files\Apollo\sunshine.exe"),
        Path(r"C:\Program Files\Apollo\apollo.exe"),
        Path(r"C:\Program Files\Sunshine\sunshine.exe"),
    ]
    for exe in possible_exes:
        if exe.exists():
            try:
                os.startfile(str(exe))
                return {"success": True, "message": f"Processo {exe.name} ({svc_name}) reiniciado em background"}
            except Exception as e:
                raise HTTPException(status_code=500, detail=f"Erro ao inicializar {exe.name}: {e}")
                
    raise HTTPException(status_code=500, detail=f"Serviço {svc_name} indisponível e executável não encontrado")

SKIP_DIRS = [
    "windows", "programdata", "recovery", "$recycle.bin", "system volume information",
    "appdata\\local\\temp", "appdata\\local\\microsoft", "microsoft visual studio",
    "node_modules", "site-packages", "venv", ".git", "windowsapps", "common files",
    "internet explorer", "windows mail", "windows defender", "windows powershell"
]

notifications_queue = []

def extract_executable_path(cmd_str):
    cmd_str = cmd_str.strip()
    if cmd_str.startswith('"'):
        parts = cmd_str.split('"')
        if len(parts) >= 3:
            return parts[1]
    parts = cmd_str.split()
    if not parts:
        return ""
    if Path(cmd_str).exists():
        return cmd_str
    current_path = ""
    for part in parts:
        if current_path:
            current_path += " " + part
        else:
            current_path = part
        p = Path(current_path)
        if p.exists() and p.is_file():
            return current_path
        if current_path.lower().endswith((".exe", ".bat", ".cmd", ".lnk", ".url")):
            return current_path
    return parts[0]

def verify_apps_exist():
    global notifications_queue
    try:
        config = load_apps_raw()
        raw_list = config.get("apps", [])
        changed = False
        remaining = []
        for app in raw_list:
            cmd = app.get("cmd", "")
            if cmd.startswith("cmd.exe /c start steam://") or cmd.startswith("cmd.exe /c start"):
                remaining.append(app)
                continue
            exe_path = extract_executable_path(cmd)
            if exe_path:
                p = Path(exe_path)
                if p.is_absolute():
                    root_drive = p.parts[0] if p.parts else ""
                    if root_drive and not Path(root_drive).exists():
                        remaining.append(app)
                        continue
                    if not p.exists():
                        app_name = app.get("name", "Sem Nome")
                        notifications_queue.append({
                            "type": "game_removed",
                            "game_name": app_name,
                            "timestamp": datetime.datetime.now().isoformat()
                        })
                        changed = True
                        continue
            remaining.append(app)
        if changed:
            config["apps"] = remaining
            save_apps_raw(config)
    except:
        pass

def run_periodic_verify():
    verify_apps_exist()
    threading.Timer(60.0, run_periodic_verify).start()

def find_steam_game_exe(lib_path, installdir):
    if not installdir:
        return ""
    folder = Path(lib_path) / "steamapps" / "common" / installdir
    if not folder.exists():
        return ""
    try:
        exes = list(folder.glob("*.exe")) + list(folder.glob("bin/*.exe")) + list(folder.glob("binaries/*.exe")) + list(folder.glob("bin64/*.exe")) + list(folder.glob("bin/x64/*.exe")) + list(folder.glob("bin/x86/*.exe"))
        valid_exes = []
        for exe_path in exes:
            filename = exe_path.name.lower()
            skip_patterns = ["unins", "uninstall", "crash", "reporter", "helper", "patcher", "update", "setup", "tool", "config"]
            if not any(sp in filename for sp in skip_patterns):
                valid_exes.append(exe_path)
        if valid_exes:
            valid_exes.sort(key=lambda x: os.path.getsize(x) if x.exists() else 0, reverse=True)
            return str(valid_exes[0])
    except:
        pass
    return ""

def scan_steam_games():
    games = []
    try:
        import winreg
        steam_path = ""
        try:
            key = winreg.OpenKey(winreg.HKEY_CURRENT_USER, r"Software\Valve\Steam")
            steam_path = winreg.QueryValueEx(key, "SteamPath")[0]
            winreg.CloseKey(key)
        except:
            try:
                key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Valve\Steam")
                steam_path = winreg.QueryValueEx(key, "InstallPath")[0]
                winreg.CloseKey(key)
            except:
                pass
        if not steam_path:
            p = Path(r"C:\Program Files (x86)\Steam")
            if p.exists():
                steam_path = str(p)
        if not steam_path:
            return games

        steam_path_obj = Path(steam_path)
        lib_vdf = steam_path_obj / "steamapps" / "libraryfolders.vdf"
        library_paths = [steam_path_obj]
        if lib_vdf.exists():
            try:
                with open(lib_vdf, "r", encoding="utf-8", errors="ignore") as f:
                    for line in f:
                        if '"path"' in line.lower():
                            parts = line.split('"')
                            if len(parts) >= 4:
                                p_path = Path(parts[3].replace("\\\\", "\\"))
                                if p_path.exists() and p_path not in library_paths:
                                    library_paths.append(p_path)
            except:
                pass

        for lib in library_paths:
            apps_dir = Path(lib) / "steamapps"
            if apps_dir.exists():
                for item in apps_dir.glob("appmanifest_*.acf"):
                    try:
                        appid = ""
                        name = ""
                        installdir = ""
                        with open(item, "r", encoding="utf-8", errors="ignore") as f:
                            for line in f:
                                line_clean = line.strip().lower()
                                if line_clean.startswith('"appid"') or line_clean.startswith('"workitemid"'):
                                    parts = line.split('"')
                                    if len(parts) >= 4:
                                        appid = parts[3]
                                elif line_clean.startswith('"name"'):
                                    parts = line.split('"')
                                    if len(parts) >= 4:
                                        name = parts[3]
                                elif line_clean.startswith('"installdir"'):
                                    parts = line.split('"')
                                    if len(parts) >= 4:
                                        installdir = parts[3]
                        if appid and name:
                            skip_words = ["steamvr", "redistributable", "server", "toolkit", "workshop", "compiler", "soundtrack"]
                            if any(sw in name.lower() for sw in skip_words):
                                continue
                            icon_path = find_steam_game_exe(lib, installdir)
                            games.append({
                                "name": name,
                                "cmd": f"cmd.exe /c start steam://rungameid/{appid}",
                                "source": "Steam",
                                "icon_path": icon_path
                            })
                    except:
                        pass
    except:
        pass
    return games

def scan_epic_games():
    games = []
    try:
        manifest_dir = Path(r"C:\ProgramData\Epic\EpicGamesLauncher\Data\Manifests")
        if manifest_dir.exists():
            for manifest_file in manifest_dir.glob("*.item"):
                try:
                    with open(manifest_file, "r", encoding="utf-8", errors="ignore") as f:
                        data = json.load(f)
                        display_name = data.get("DisplayName")
                        install_location = data.get("InstallLocation")
                        launch_executable = data.get("LaunchExecutable")
                        if display_name and install_location and launch_executable:
                            full_path = Path(install_location) / launch_executable
                            if full_path.exists():
                                games.append({
                                    "name": display_name,
                                    "cmd": f'"{full_path}"',
                                    "source": "Epic Games",
                                    "icon_path": str(full_path)
                                })
                except:
                    pass
    except:
        pass
    return games

def scan_gog_games():
    games = []
    try:
        import winreg
        try:
            gog_key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\GOG.com\Games")
        except:
            try:
                gog_key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\GOG.com\Games")
            except:
                return games
        try:
            i = 0
            while True:
                try:
                    subkey_name = winreg.EnumKey(gog_key, i)
                    subkey = winreg.OpenKey(gog_key, subkey_name)
                    try:
                        game_name = winreg.QueryValueEx(subkey, "gameName")[0]
                        path = winreg.QueryValueEx(subkey, "path")[0]
                        exe = winreg.QueryValueEx(subkey, "exe")[0]
                        full_path = Path(path) / exe
                        if full_path.exists():
                            games.append({
                                "name": game_name,
                                "cmd": f'"{full_path}"',
                                "source": "GOG",
                                "icon_path": str(full_path)
                            })
                    except:
                        pass
                    winreg.CloseKey(subkey)
                    i += 1
                except OSError:
                    break
        finally:
            winreg.CloseKey(gog_key)
    except:
        pass
    return games

def scan_ubisoft_games():
    games = []
    try:
        import winreg
        try:
            ubi_key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\WOW6432Node\Ubisoft\Launcher\Installs")
        except:
            try:
                ubi_key = winreg.OpenKey(winreg.HKEY_LOCAL_MACHINE, r"SOFTWARE\Ubisoft\Launcher\Installs")
            except:
                return games
        try:
            i = 0
            while True:
                try:
                    subkey_name = winreg.EnumKey(ubi_key, i)
                    subkey = winreg.OpenKey(ubi_key, subkey_name)
                    try:
                        install_dir = winreg.QueryValueEx(subkey, "InstallDir")[0]
                        install_path = Path(install_dir)
                        if install_path.exists():
                            exes = list(install_path.glob("*.exe")) + list(install_path.glob("bin/*.exe")) + list(install_path.glob("binaries/*.exe")) + list(install_path.glob("bin64/*.exe"))
                            valid_exes = []
                            for exe_path in exes:
                                filename = exe_path.name.lower()
                                skip_patterns = ["unins", "uninstall", "crash", "reporter", "helper", "patcher", "update", "setup", "tool", "config"]
                                if not any(sp in filename for sp in skip_patterns):
                                    valid_exes.append(exe_path)
                            if valid_exes:
                                valid_exes.sort(key=lambda x: os.path.getsize(x), reverse=True)
                                best_exe = valid_exes[0]
                                game_name = install_path.name
                                games.append({
                                    "name": game_name,
                                    "cmd": f'"{best_exe}"',
                                    "source": "Ubisoft Connect",
                                    "icon_path": str(best_exe)
                                })
                    except:
                        pass
                    winreg.CloseKey(subkey)
                    i += 1
                except OSError:
                    break
        finally:
            winreg.CloseKey(ubi_key)
    except:
        pass
    return games

@app.get("/api/scan/launchers")
def scan_launchers():
    games_list = []
    games_list.extend(scan_steam_games())
    games_list.extend(scan_epic_games())
    games_list.extend(scan_gog_games())
    games_list.extend(scan_ubisoft_games())
    return games_list

@app.get("/api/notifications")
def get_notifications():
    global notifications_queue
    temp = list(notifications_queue)
    notifications_queue.clear()
    return temp
def resolve_shortcut(lnk_path):
    try:
        shell_obj = win32com.client.Dispatch("WScript.Shell")
        shortcut = shell_obj.CreateShortCut(str(lnk_path))
        return shortcut.TargetPath
    except:
        return str(lnk_path)

def get_file_icon_bytes(file_path):
    try:
        from win32com.shell import shell as shell_win32, shellcon as shellcon_win32
        from PIL import Image
        import io
        import win32gui
        import win32ui
        import win32con
        flags = shellcon_win32.SHGFI_ICON | shellcon_win32.SHGFI_SMALLICON
        shfileinfo = shell_win32.SHGetFileInfo(file_path, 0, flags)
        if shfileinfo and len(shfileinfo) >= 2:
            hicon = shfileinfo[1][0]
            if hicon:
                hdc_screen = win32gui.GetDC(0)
                hdc = win32ui.CreateDCFromHandle(hdc_screen)
                hdc_mem = hdc.CreateCompatibleDC()
                hbmp = win32ui.CreateBitmap()
                hbmp.CreateCompatibleBitmap(hdc, 16, 16)
                hbmp_old = hdc_mem.SelectObject(hbmp)
                win32gui.DrawIconEx(hdc_mem.GetSafeHdc(), 0, 0, hicon, 16, 16, 0, 0, win32con.DI_NORMAL)
                bmpinfo = hbmp.GetInfo()
                width = bmpinfo['bmWidth']
                height = bmpinfo['bmHeight']
                bmpbits = hbmp.GetBitmapBits(True)
                hdc_mem.SelectObject(hbmp_old)
                hdc_mem.DeleteDC()
                hdc.DeleteDC()
                win32gui.ReleaseDC(0, hdc_screen)
                win32gui.DestroyIcon(hicon)
                img = Image.frombuffer("RGBA", (width, height), bmpbits, "raw", "BGRA", 0, 1)
                out_bytes = io.BytesIO()
                img.save(out_bytes, format="PNG")
                return out_bytes.getvalue()
    except:
        pass
    return None

@app.get("/api/icon")
def get_icon(path: str):
    filepath = extract_executable_path(path)
    if not filepath:
        filepath = path.strip('"')
    if filepath.lower().endswith(".lnk"):
        filepath = resolve_shortcut(filepath)
    icon_bytes = get_file_icon_bytes(filepath)
    if icon_bytes:
        return Response(content=icon_bytes, media_type="image/png")
    raise HTTPException(status_code=404, detail="Icon not found")
@app.get("/covers/{filename}")
def get_cover_file(filename: str):
    cover_file = get_covers_dir() / filename
    if cover_file.exists():
        from fastapi.responses import FileResponse
        return FileResponse(cover_file)
    raise HTTPException(status_code=404, detail="Capa não encontrada")

dist_dir = Path(__file__).parent.parent / "frontend" / "dist"
if dist_dir.exists():
    app.mount("/", StaticFiles(directory=str(dist_dir), html=True), name="static")

if __name__ == "__main__":
    import uvicorn
    import webbrowser
    import time
    import threading
    if is_admin():
        verify_apps_exist()
        run_periodic_verify()
        def open_browser():
            time.sleep(1.5)
            webbrowser.open("http://localhost:9000")
        threading.Thread(target=open_browser, daemon=True).start()
        uvicorn.run("server:app", host="0.0.0.0", port=9000, reload=False)
    else:
        script_path = os.path.abspath(sys.argv[0])
        params = " ".join([f'"{arg}"' for arg in sys.argv[1:]])
        ctypes.windll.shell32.ShellExecuteW(None, "runas", sys.executable, f'"{script_path}" {params}', None, 1)
        sys.exit(0)
