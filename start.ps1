# Unified local development launcher for FDR360 (Ollama + Django + Vite)
$ErrorActionPreference = 'Stop'
$Root = Split-Path -Parent $MyInvocation.MyCommand.Path

# 1. Start local Ollama LLM server if installed and not already listening
$ollamaReady = $false
try {
    $null = Invoke-RestMethod -Uri "http://127.0.0.1:11434/api/tags" -TimeoutSec 1
    $ollamaReady = $true
} catch {}

if (-not $ollamaReady) {
    $ollamaCmd = (Get-Command ollama -ErrorAction SilentlyContinue | Select-Object -ExpandProperty Source)
    if (-not $ollamaCmd) {
        $candidate = Join-Path $env:LOCALAPPDATA "Programs\Ollama\ollama.exe"
        if (Test-Path $candidate) { $ollamaCmd = $candidate }
    }
    if ($ollamaCmd) {
        Write-Host "Starting local Ollama service..." -ForegroundColor Cyan
        Start-Process -FilePath $ollamaCmd -ArgumentList "serve" -WindowStyle Hidden
    } else {
        Write-Host "Ollama binary not found; Regulatory AI Assistant will use Offline Indexed RAG Fallback." -ForegroundColor Yellow
    }
}

# 2. Start Django API server
Write-Host "Starting Django backend on http://127.0.0.1:8000 ..." -ForegroundColor Cyan
Start-Process -FilePath (Join-Path $Root ".venv\Scripts\python.exe") `
    -ArgumentList "backend\manage.py runserver 127.0.0.1:8000" `
    -WorkingDirectory $Root

# 3. Start Vite frontend dev server (called via node to avoid '&' path cmd-shim issue on Windows)
Write-Host "Starting Vite frontend on http://127.0.0.1:5173 ..." -ForegroundColor Cyan
Start-Process -FilePath "node" `
    -ArgumentList "node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5173" `
    -WorkingDirectory (Join-Path $Root "frontend")
