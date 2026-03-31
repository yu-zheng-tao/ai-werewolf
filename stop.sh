#!/bin/bash

# Configuration
PROJECT_ROOT="/root/Projects/ai-werewolf"
LOG_DIR="$PROJECT_ROOT/logs"

echo "🛑 Stopping AI Werewolf..."

# Stop Backend
if [ -f "$LOG_DIR/backend.pid" ]; then
    BACKEND_PID=$(cat "$LOG_DIR/backend.pid")
    if ps -p $BACKEND_PID > /dev/null; then
        echo "🔪 Stopping Backend (PID: $BACKEND_PID)..."
        kill $BACKEND_PID
        rm "$LOG_DIR/backend.pid"
        echo "✅ Backend stopped."
    else
        echo "⚠️ Backend process not found (PID: $BACKEND_PID)."
        rm "$LOG_DIR/backend.pid"
    fi
else
    echo "ℹ️ No backend PID file found."
fi

# Stop Frontend
if [ -f "$LOG_DIR/frontend.pid" ]; then
    FRONTEND_PID=$(cat "$LOG_DIR/frontend.pid")
    if ps -p $FRONTEND_PID > /dev/null; then
        echo "🔪 Stopping Frontend (PID: $FRONTEND_PID)..."
        # vite often spawns sub-processes, so we might need pkill if simple kill fails, 
        # but the PID file should work for the main process.
        kill $FRONTEND_PID
        rm "$LOG_DIR/frontend.pid"
        echo "✅ Frontend stopped."
    else
        echo "⚠️ Frontend process not found (PID: $FRONTEND_PID)."
        rm "$LOG_DIR/frontend.pid"
    fi
else
    echo "ℹ️ No frontend PID file found."
fi

# Clean logic to ensure no stray processes
echo "🧼 Cleaning up remaining processes..."
pkill -f "python3 -m src.main" 2>/dev/null
pkill -f "vite" 2>/dev/null

echo "🏁 All components stopped."
