import os
import sys
import subprocess
from pathlib import Path

def main():
    web_dir = Path(__file__).parent
    frontend_dir = web_dir / "frontend"
    if (frontend_dir / "package.json").exists():
        subprocess.run("npm run build", shell=True, cwd=str(frontend_dir))
    
    backend_script = web_dir / "backend" / "server.py"
    subprocess.run([sys.executable, str(backend_script)])

if __name__ == "__main__":
    main()

