@echo off
echo ===================================================
echo Starting Automatic SOP-to-Workflow Converter v2.0
echo Department of Computer Science & Engineering, TU
echo ===================================================
echo.

echo Starting Flask Backend on http://localhost:5000 ...
start "AutoSOP Flask Backend" cmd /k "python backend/run.py"

timeout /t 2 /nobreak >nul

echo Starting React Vite Frontend on http://localhost:5173 ...
start "AutoSOP React Frontend" cmd /k "cd frontend && npm run dev"

echo.
echo Both servers have been launched!
echo Access the web application at: http://localhost:5173/
echo.
pause
