@echo off
REM =============================================================================
REM Spring Boot Backend Runner Script (Portable)
REM =============================================================================

REM Detect JAVA_HOME if not already set in environment
if not defined JAVA_HOME (
    if exist "D:\tools\jdk-21" set "JAVA_HOME=D:\tools\jdk-21"
)
if defined JAVA_HOME set "PATH=%JAVA_HOME%\bin;%PATH%"

REM Detect Maven if not in PATH
where mvn >nul 2>&1
if %ERRORLEVEL% neq 0 (
    if exist "D:\tools\apache-maven-3.9.9\bin" set "PATH=D:\tools\apache-maven-3.9.9\bin;%PATH%"
)

REM Default Environment Variables (overrideable by caller)
if not defined APP_NODE_ID set APP_NODE_ID=1
if not defined APP_MIGRATION_ENABLED set APP_MIGRATION_ENABLED=false
if not defined APP_SEED_INITIAL_DATA set APP_SEED_INITIAL_DATA=false
if not defined NODE1_IP set NODE1_IP=ctk629-db.maitrongnhan.site
if not defined YSQL_PORT set YSQL_PORT=5433
if not defined YB_DB set YB_DB=ctk629_dev
if not defined YB_USER set YB_USER=cuong
if not defined YB_PASSWORD set YB_PASSWORD=StrongPassword123!
if not defined REDIS_HOST set REDIS_HOST=127.0.0.1
if not defined REDIS_PORT set REDIS_PORT=6379
if not defined SERVER_PORT set SERVER_PORT=8080

echo ==========================================================
echo Starting Spring Boot Backend (YugabyteDB + Redis)
echo Node ID:    %APP_NODE_ID%
echo DB Host:    %NODE1_IP%:%YSQL_PORT% (%YB_DB%)
echo Redis Host: %REDIS_HOST%:%REDIS_PORT%
echo Port:       %SERVER_PORT%
echo ==========================================================

REM Build fat jar if not already built
if not exist "target\distributed-student-backend-1.0.0.jar" (
    echo Building application package for first-time launch...
    call mvn package -DskipTests
    if %ERRORLEVEL% neq 0 (
        echo Build failed! Please check errors above.
        pause
        exit /b 1
    )
)

java -jar target\distributed-student-backend-1.0.0.jar
pause
