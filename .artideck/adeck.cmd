@echo off
wsl.exe -d Ubuntu --cd "%~dp0.." --exec bash .artideck/tools/run.sh %*
