@echo off
echo ==========================================
echo Emergency Intervention System - Quick Start
echo ==========================================

REM Check if Node.js is installed
where node >nul 2>nul
if %errorlevel% neq 0 (
    echo Error: Node.js is not installed. Please install Node.js first.
    pause
    exit /b 1
)

echo Choose an option:
echo 1. Setup Frontend
echo 2. Setup Backend
echo 3. Setup Both
echo 4. Start Services (if already setup)
echo 5. Exit
set /p choice="Enter your choice (1-5): "

if %choice%==1 goto setup_frontend
if %choice%==2 goto setup_backend
if %choice%==3 goto setup_both
if %choice%==4 goto start_services
if %choice%==5 goto end

:setup_frontend
echo Setting up frontend...
if not exist .env (
    echo Creating .env file...
    (
        echo REACT_APP_API_URL=http://localhost:5000/api
        echo REACT_APP_FHIR_SERVER=https://fhir.example.com
        echo REACT_APP_SMART_CLIENT_ID=your-smart-client-id
        echo REACT_APP_WEBSOCKET_URL=ws://localhost:5000
        echo REACT_APP_ENVIRONMENT=development
    ) > .env
)
echo Installing frontend dependencies...
call npm install
echo Frontend setup complete!
goto end

:setup_backend
echo Setting up backend...
if not exist backend (
    echo Backend directory not found. Please ensure backend code is in ./backend directory
    pause
    exit /b 1
)
cd backend
if not exist .env (
    echo Creating backend .env file...
    (
        echo NODE_ENV=development
        echo PORT=5000
        echo MONGODB_URI=mongodb://localhost:27017/emergency-intervention
        echo JWT_SECRET=your-very-secure-jwt-secret-key-change-this
        echo CORS_ORIGIN=http://localhost:3000
        echo.
        echo # FHIR Server Configuration
        echo FHIR_SERVER_URL=https://fhir.example.com
        echo SMART_CLIENT_ID=your-smart-client-id
        echo SMART_CLIENT_SECRET=your-smart-client-secret
        echo SMART_REDIRECT_URI=http://localhost:3000/callback
        echo.
        echo # Security
        echo BCRYPT_ROUNDS=10
        echo SESSION_SECRET=your-session-secret-key
        echo RATE_LIMIT_WINDOW_MS=900000
        echo RATE_LIMIT_MAX_REQUESTS=100
        echo.
        echo # Database Encryption
        echo DB_ENCRYPTION_KEY=your-32-character-encryption-key
    ) > .env
)
echo Installing backend dependencies...
call npm install
cd ..
echo Backend setup complete!
goto end

:setup_both
call :setup_frontend
call :setup_backend
set /p start_now="Do you want to start the services now? (y/n): "
if /i %start_now%==y goto start_services
goto end

:start_services
echo Starting services...
echo Starting backend server...
start cmd /k "cd backend && npm run dev"
timeout /t 3 /nobreak >nul
echo Starting frontend...
start cmd /k "npm start"
echo ==========================================
echo Services started successfully!
echo Frontend: http://localhost:3000
echo Backend API: http://localhost:5000
echo ==========================================
goto end

:end
pause