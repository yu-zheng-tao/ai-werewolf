from __future__ import annotations
import asyncio, json, logging, os
from pathlib import Path
from dotenv import load_dotenv

# Load .env from project root
env_path = Path(__file__).resolve().parent.parent.parent / ".env"
load_dotenv(env_path)

from fastapi import FastAPI, WebSocket, WebSocketDisconnect
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from .orchestrator import GameOrchestrator

logging.basicConfig(level=logging.INFO, format="%(asctime)s %(name)s %(levelname)s %(message)s")
log = logging.getLogger(__name__)

app = FastAPI(title="AI Werewolf")
app.add_middleware(CORSMiddleware, allow_origins=["*"], allow_methods=["*"], allow_headers=["*"])

# Store active games
games: dict[str, GameOrchestrator] = {}
# Store active websocket connections per game
connections: dict[str, list[WebSocket]] = {}

AVAILABLE_MODELS = os.getenv("MODEL_NAME", "qwen3.5-plus").split(",")


@app.get("/api/models")
async def get_models():
    return {"models": [m.strip() for m in AVAILABLE_MODELS]}


@app.get("/api/leaderboard")
async def get_leaderboard():
    stats = {}
    data_dir = Path(__file__).resolve().parent.parent.parent / "DATA"
    if not data_dir.exists():
        return {"stats": []}

    for file_path in data_dir.glob("*.json"):
        try:
            with open(file_path, "r", encoding="utf-8") as f:
                data = json.load(f)
            winner = data.get("winner")
            if not winner: 
                continue

            for p in data.get("players", []):
                model = p.get("model", "unknown")
                team = p.get("team")

                if model not in stats:
                    stats[model] = {
                        "name": model,
                        "games": 0,
                        "wins": 0,
                        "wolf_games": 0,
                        "wolf_wins": 0,
                        "good_games": 0,
                        "good_wins": 0
                    }
                
                stats[model]["games"] += 1
                is_win = (team == winner)
                if is_win:
                    stats[model]["wins"] += 1
                
                if team == "wolf":
                    stats[model]["wolf_games"] += 1
                    if is_win:
                        stats[model]["wolf_wins"] += 1
                else:
                    stats[model]["good_games"] += 1
                    if is_win:
                        stats[model]["good_wins"] += 1
        except Exception as e:
            log.warning(f"Failed to read log {file_path.name}: {e}")

    # calculate win rates
    results = []
    for model, s in stats.items():
        s["win_rate"] = round(s["wins"] / s["games"] * 100, 1) if s["games"] > 0 else 0
        s["wolf_win_rate"] = round(s["wolf_wins"] / s["wolf_games"] * 100, 1) if s["wolf_games"] > 0 else 0
        s["good_win_rate"] = round(s["good_wins"] / s["good_games"] * 100, 1) if s["good_games"] > 0 else 0
        results.append(s)

    results.sort(key=lambda x: (x["win_rate"], x["games"]), reverse=True)
    return {"stats": results}


@app.get("/api/health")
async def health():
    return {"status": "ok", "games": len(games)}


@app.post("/api/games")
async def create_game(config: dict | None = None):
    config = config or {}
    player_count = config.get("player_count", 6)
    player_count = max(6, min(12, player_count))
    models = config.get("models", None)
    enable_tts = config.get("enable_tts", False)
    orch = GameOrchestrator(player_count, models, enable_tts)
    gid = orch.state.id
    games[gid] = orch
    connections[gid] = []
    return {"game_id": gid, "state": orch.engine.snapshot()}


@app.get("/api/games/{game_id}")
async def get_game(game_id: str):
    orch = games.get(game_id)
    if not orch:
        return {"error": "Game not found"}
    return {"state": orch.engine.snapshot()}


@app.websocket("/ws/{game_id}")
async def websocket_endpoint(ws: WebSocket, game_id: str):
    await ws.accept()
    orch = games.get(game_id)
    if not orch:
        await ws.send_json({"type": "error", "message": "Game not found"})
        await ws.close()
        return

    connections.setdefault(game_id, []).append(ws)

    async def broadcast(event: dict):
        dead = []
        for conn in connections.get(game_id, []):
            try:
                await conn.send_json(event)
            except Exception:
                dead.append(conn)
        for d in dead:
            connections[game_id].remove(d)

    orch.on_event(broadcast)

    try:
        while True:
            data = await ws.receive_json()
            cmd = data.get("type", "")

            if cmd == "start":
                asyncio.create_task(_run_game(orch, game_id))
            elif cmd == "audio_finished":
                orch.signal_audio_finished()
            elif cmd == "ping":
                await ws.send_json({"type": "pong"})
    except WebSocketDisconnect:
        if game_id in connections and ws in connections[game_id]:
            connections[game_id].remove(ws)


async def _run_game(orch: GameOrchestrator, game_id: str):
    try:
        await orch.run()
    except Exception as e:
        log.exception(f"Game {game_id} error")
        for conn in connections.get(game_id, []):
            try:
                await conn.send_json({"type": "error", "message": str(e)})
            except Exception:
                pass
    finally:
        # Cleanup after game ends
        if game_id in games:
            del games[game_id]


# Serve TTS audio files
audio_dir = Path(__file__).parent / "audio_cache"
audio_dir.mkdir(exist_ok=True)


if __name__ == "__main__":
    import uvicorn
    uvicorn.run(app, host="0.0.0.0", port=18080)
