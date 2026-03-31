#!/bin/bash

# Configuration
PROJECT_ROOT="/root/Projects/ai-werewolf"
BACKEND_DIR="$PROJECT_ROOT/backend"
FRONTEND_DIR="$PROJECT_ROOT/frontend"
LOG_DIR="$PROJECT_ROOT/logs"

# Create logs directory if it doesn't exist
mkdir -p "$LOG_DIR"

echo "🚀 Starting AI Werewolf..."

# 1. Start Backend
echo "📡 Starting Backend (FastAPI)..."
cd "$BACKEND_DIR"
# Use the existing virtual environment if it exists
if [ -d ".venv" ]; then
    source .venv/bin/activate
fi

# Run backend in background
# Make sure PYTHONPATH is set to resolve imports correctly
export PYTHONPATH="$BACKEND_DIR"
nohup uv run python3 -m src.main > "$LOG_DIR/backend.log" 2>&1 &
BACKEND_PID=$!
echo $BACKEND_PID > "$LOG_DIR/backend.pid"
echo "✅ Backend started with PID: $BACKEND_PID"

# 2. Start Frontend
echo "🌐 Starting Frontend (Vite)..."
cd "$FRONTEND_DIR"
# Run frontend in background
nohup npm run dev -- --host 0.0.0.0 --port 18081 > "$LOG_DIR/frontend.log" 2>&1 &
FRONTEND_PID=$!
echo $FRONTEND_PID > "$LOG_DIR/frontend.pid"
echo "✅ Frontend started with PID: $FRONTEND_PID"

echo "------------------------------------------------"
echo "🎉 AI Werewolf is now running!"
echo "📱 Frontend: http://localhost:18081"
echo "🔌 Backend: http://localhost:18080"
echo "📝 Logs: $LOG_DIR"
echo "------------------------------------------------"
