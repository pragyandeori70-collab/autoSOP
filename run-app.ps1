# Automatic SOP-to-Workflow Converter v2.0 Runner
Write-Host "===================================================" -ForegroundColor Cyan
Write-Host "Starting Automatic SOP-to-Workflow Converter v2.0" -ForegroundColor Green
Write-Host "Department of Computer Science & Engineering, TU" -ForegroundColor Yellow
Write-Host "===================================================" -ForegroundColor Cyan

Start-Process powershell -ArgumentList "-NoExit", "-Command", "python backend/run.py"
Start-Sleep -Seconds 2
Start-Process powershell -ArgumentList "-NoExit", "-Command", "Set-Location frontend; npm run dev"

Write-Host "`nBoth servers have been launched!" -ForegroundColor Green
Write-Host "React Frontend: http://localhost:5173" -ForegroundColor White
Write-Host "Flask Backend API: http://localhost:5000" -ForegroundColor White
