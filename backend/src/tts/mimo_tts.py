from __future__ import annotations
import os, logging, base64
import httpx

log = logging.getLogger(__name__)

MIMO_URL = "https://api.xiaomimimo.com/v1/chat/completions"

VOICE_STYLES = {
    "werewolf_night": "悄悄话",
    "werewolf_day": "default",
    "seer": "default",
    "witch": "default",
    "hunter": "生气",
    "guardian": "default",
    "villager": "default",
    "death": "悲伤",
    "victory_good": "开心",
    "victory_wolf": "default",
    "narrator": "default",
}

EMOTION_STYLES = {
    "anxiety": "（紧张，声音微微颤抖）",
    "confidence": "（自信，语气坚定）",
    "doubt": "（犹豫，语速放慢）",
    "anger": "（愤怒，提高音量）",
    "calm": "",
    "neutral": "",
}


async def synthesize(text: str, role: str = "narrator", emotion: str = "neutral") -> str | None:
    """Synthesize speech, return base64 audio or None"""
    # Read lazily every call so load_dotenv() in main.py has already populated env
    api_key = os.environ.get("MIMO_API_KEY")
    if not api_key:
        log.warning("MIMO_API_KEY not set, skipping TTS")
        return None

    style = VOICE_STYLES.get(role, "default")
    emotion_prefix = EMOTION_STYLES.get(emotion, "")
    content = f"<style>{style}</style>{emotion_prefix}{text}" if style != "default" else f"{emotion_prefix}{text}"

    try:
        async with httpx.AsyncClient(timeout=30) as client:
            resp = await client.post(
                MIMO_URL,
                headers={"api-key": api_key, "Content-Type": "application/json"},
                json={
                    "model": "mimo-v2-tts",
                    "messages": [
                        {"role": "user", "content": "说句话"},
                        {"role": "assistant", "content": content},
                    ],
                    "audio": {"format": "mp3", "voice": "mimo_default"},
                },
            )
            if resp.status_code == 200:
                # Response is JSON with audio at choices[0].message.audio.data
                data = resp.json()
                choices = data.get("choices", [])
                if choices:
                    audio_data = choices[0].get("message", {}).get("audio", {}).get("data", "")
                    if audio_data:
                        return audio_data  # already base64
                log.error(f"TTS: unexpected response structure: {str(data)[:200]}")
                return None
            log.error(f"TTS failed {resp.status_code}: {resp.text[:200]}")
    except Exception as e:
        log.error(f"TTS error: {e}")
    return None
