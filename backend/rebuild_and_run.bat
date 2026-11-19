@echo off
REM =============================================================================
REM Rebuild and Run Backend Script (Portable)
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

echo ==========================================================
echo Recompiling and repackaging Backend application...
echo ==========================================================

call mvn clean package -DskipTests
if %ERRORLEVEL% neq 0 (
    echo [ERROR] Build failed! Please inspect output above.
    pause
    exit /b 1
)

call run.bat
