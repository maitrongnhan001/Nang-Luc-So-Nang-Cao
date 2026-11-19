# =============================================================================
# Spring Boot Backend Runner Script (PowerShell - Portable)
# =============================================================================

if (-not $env:JAVA_HOME -and (Test-Path "D:\tools\jdk-21")) {
    $env:JAVA_HOME = "D:\tools\jdk-21"
}
if ($env:JAVA_HOME) {
    $env:PATH = "$env:JAVA_HOME\bin;" + $env:PATH
}
if (-not (Get-Command mvn -ErrorAction SilentlyContinue) -and (Test-Path "D:\tools\apache-maven-3.9.9\bin")) {
    $env:PATH = "D:\tools\apache-maven-3.9.9\bin;" + $env:PATH
}

if (-not $env:APP_NODE_ID) { $env:APP_NODE_ID = "1" }
if (-not $env:APP_MIGRATION_ENABLED) { $env:APP_MIGRATION_ENABLED = "false" }
if (-not $env:APP_SEED_INITIAL_DATA) { $env:APP_SEED_INITIAL_DATA = "false" }
if (-not $env:NODE1_IP) { $env:NODE1_IP = "ctk629-db.maitrongnhan.site" }
if (-not $env:YSQL_PORT) { $env:YSQL_PORT = "5433" }
if (-not $env:YB_DB) { $env:YB_DB = "ctk629_dev" }
if (-not $env:YB_USER) { $env:YB_USER = "cuong" }
if (-not $env:YB_PASSWORD) { $env:YB_PASSWORD = "StrongPassword123!" }
if (-not $env:REDIS_HOST) { $env:REDIS_HOST = "127.0.0.1" }
if (-not $env:REDIS_PORT) { $env:REDIS_PORT = "6379" }
if (-not $env:SERVER_PORT) { $env:SERVER_PORT = "8080" }

Write-Host "==========================================================" -ForegroundColor Green
Write-Host "Starting Spring Boot Backend (YugabyteDB + Redis)" -ForegroundColor Green
Write-Host "   Node ID:    $env:APP_NODE_ID" -ForegroundColor Gray
Write-Host "   DB Host:    $env:NODE1_IP`:$env:YSQL_PORT ($env:YB_DB)" -ForegroundColor Yellow
Write-Host "   Redis Host: $env:REDIS_HOST`:$env:REDIS_PORT" -ForegroundColor Yellow
Write-Host "   Port:       $env:SERVER_PORT" -ForegroundColor Gray
Write-Host "==========================================================" -ForegroundColor Green

if (-not (Test-Path "target\distributed-student-backend-1.0.0.jar")) {
    Write-Host "Building application package for first-time launch..." -ForegroundColor Cyan
    mvn package "-DskipTests"
    if ($LASTEXITCODE -ne 0) {
        Write-Host "Build failed! Please check errors above." -ForegroundColor Red
        exit $LASTEXITCODE
    }
}

java -jar target\distributed-student-backend-1.0.0.jar
