@echo off
cd /d "%~dp0"
call start-mongo.cmd
call "%~dp0node_modules\.bin\concurrently.cmd" "npm --prefix backend run dev" "npm --prefix frontend run dev" > "%~dp0run-dev.log" 2>&1
