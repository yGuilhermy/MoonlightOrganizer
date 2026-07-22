@echo off
cd /d "%~dp0"
python -m pip install -r WEB/backend/requirements.txt
if exist WEB\frontend (
    cd WEB\frontend
    call npm install
    cd /d "%~dp0"
)
echo.
echo Instalação das dependências concluída!
pause
