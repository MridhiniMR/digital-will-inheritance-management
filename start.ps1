# Helper script to start both the ChromaDB Vector Service and Next.js App on Windows
$root = Split-Path -Parent $MyInvocation.MyCommand.Path

Write-Host "Starting ChromaDB Vector Service on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
$vectorCmd = @"
Set-Location '$root\vector_service'
Get-Content .env | ForEach-Object {
    if (`$_ -match '^([^=]+)=(.*)$') {
        [Environment]::SetEnvironmentVariable(`$matches[1], `$matches[2], 'Process')
    }
}
.\.venv\Scripts\python.exe -m uvicorn app:app --host 127.0.0.1 --port 8000
"@
Start-Process powershell -ArgumentList "-NoExit", "-Command", $vectorCmd

Write-Host "Starting Next.js Web App on http://localhost:3000 ..." -ForegroundColor Green
$appCmd = "Set-Location '$root\app'; npm run dev"
Start-Process powershell -ArgumentList "-NoExit", "-Command", $appCmd

Write-Host "Both services launched in separate PowerShell windows." -ForegroundColor Yellow
