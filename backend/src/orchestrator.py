from __future__ import annotations
import asyncio, json, logging, random
from datetime import datetime
from pathlib import Path
from .core.models import GameState, Phase, Role, TurnRecord, Thought, Speech
from .core.engine import GameEngine
from .agents.player import ai_think, ai_speak, ai_night_action, ai_vote
from .tts.mimo_tts import synthesize

log = logging.getLogger(__name__)


class GameOrchestrator:
    """Runs a full AI werewolf game, streaming events via callback."""

    def __init__(self, player_count: int = 6, models: list[str] | None = None, enable_tts: bool = False):
        self.state = GameState()
        self.engine = GameEngine(self.state)
        self.engine.setup_game(player_count, models)
        self.enable_tts = enable_tts
        self._listeners: list = []
        self.vote_history: list[dict] = []  # Store all rounds' vote records
        self._audio_event = asyncio.Event()

    def on_event(self, cb):
        self._listeners.append(cb)

    async def emit(self, event: dict):
        for cb in self._listeners:
            await cb(event)
            
    async def _wait_for_audio(self):
        """Wait for frontend to signal audio finished or timeout."""
        if not self.enable_tts:
            return
        try:
            self._audio_event.clear()
            # Wait for signal with 15s timeout
            await asyncio.wait_for(self._audio_event.wait(), timeout=15.0)
        except asyncio.TimeoutError:
            log.warning("Audio sync timeout")
        except Exception as e:
            log.error(f"Error waiting for audio: {e}")

    def signal_audio_finished(self):
        """Called by websocket handler when frontend signals audio done."""
        self._audio_event.set()

    async def _narrator_speak(self, text: str):
        """Helper for narrator speech with optional TTS."""
        audio = None
        if self.enable_tts:
            audio = await synthesize(text, "narrator")
        
        await self.emit({
            "type": "event",
            "content": text,
            "audio": audio
        })
        if audio:
            await self._wait_for_audio()

    async def run(self):
        """Run the full game loop."""
        await self.emit({"type": "setup", "state": self.engine.snapshot()})
        await self.engine.start_game()
        self.engine.on_broadcast(self.emit)

        while self.state.phase != Phase.ENDED:
            # --- NIGHT ---
            self.state.phase = Phase.NIGHT
            await self.emit({"type": "phase", "phase": "night", "round": self.state.round})
            await self._narrator_speak("天黑请闭眼。")
            await asyncio.sleep(0.5)

            actions = await self._run_night_actions()
            await self.engine.run_night(actions)
            dead = self.engine.resolve_night()

            # Check game over
            if self.engine.check_game_over():
                break

            # --- DAWN ---
            await self.engine.run_dawn(dead)
            dead_names = [f"{self.state.get_player(d).seat}号{self.state.get_player(d).name}" for d in dead if self.state.get_player(d)]
            announcement = "天亮了。"
            if dead_names:
                announcement += f"昨晚出局的是：{', '.join(dead_names)}。"
            else:
                announcement += "昨晚是平安夜，无人出局。"
            
            await self.emit({"type": "dawn", "dead": dead, "round": self.state.round, "dead_names": dead_names})
            await self._narrator_speak(announcement)
            await asyncio.sleep(1)

            # Hunter trigger on night death
            for d in dead:
                p = self.state.get_player(d)
                if p and p.role == Role.HUNTER:
                    await self._hunter_shoot(p)
                    if self.engine.check_game_over():
                        break
            if self.state.phase == Phase.ENDED:
                break

            # --- DAY DISCUSSION ---
            self.state.phase = Phase.DAY_DISCUSS
            await self.emit({"type": "phase", "phase": "day_discuss", "round": self.state.round})

            exploded = await self._run_discussion()

            # Check game over
            if self.engine.check_game_over():
                break

            if not exploded:
                # --- VOTE ---
                self.state.phase = Phase.VOTE
                await self.emit({"type": "phase", "phase": "vote", "round": self.state.round})

            eliminated = await self._run_vote()

            if eliminated:
                ep = self.engine.eliminate(eliminated)
                await self.emit({"type": "eliminated", "player": eliminated,
                                 "name": f"{ep.seat}号{ep.name}" if ep else "",
                                 "role": ep.role.value if ep else ""})
                # Hunter trigger on vote death
                if ep and ep.role == Role.HUNTER:
                    await self._hunter_shoot(ep)

            if self.engine.check_game_over():
                break

            self.state.round += 1

        # Game over
        history = self._serialize_history()
        await self.emit({
            "type": "game_over",
            "winner": self.state.winner.value if self.state.winner else None,
            "state": self.engine.snapshot(),
            "history": history,
        })
        self._save_game_log(history)

    async def _run_night_actions(self) -> dict:
        actions = {}
        alive = self.state.alive_players()

        # Guardian
        guardian = next((p for p in alive if p.role == Role.GUARDIAN), None)
        if guardian:
            result = await ai_night_action(guardian, self.state)
            target = result.get("target", "")
            actions["guard"] = target
            self.state.history.append(TurnRecord(round=self.state.round, phase="night", player_id=guardian.id, action={"type": "guard", "target": target}))
            await self.emit({"type": "night_action", "role": "guardian", "player": guardian.id,
                             "action": {"target": target}})

        # Seer
        seer = next((p for p in alive if p.role == Role.SEER), None)
        if seer:
            result = await ai_night_action(seer, self.state)
            target = result.get("target", "")
            actions["seer"] = target
            # Resolve seer check immediately for witch context
            target_p = self.state.get_player(target)
            seer_result = target_p.team.value if target_p else "unknown"
            self.state.night_seer_result = {"target": target, "team": seer_result}
            self.state.history.append(TurnRecord(round=self.state.round, phase="night", player_id=seer.id, action={"type": "seer", "target": target, "result": seer_result}))
            await self.emit({"type": "night_action", "role": "seer", "player": seer.id,
                             "action": {"target": target, "result": seer_result}})

        # Werewolves & White Wolf King
        wolves = [p for p in alive if p.role in (Role.WEREWOLF, Role.WHITE_WOLF_KING)]
        wolf_targets = []
        for w in wolves:
            result = await ai_night_action(w, self.state)
            target = result.get("target", "")
            wolf_targets.append(target)
            self.state.history.append(TurnRecord(round=self.state.round, phase="night", player_id=w.id, action={"type": "werewolf", "target": target}))
            await self.emit({"type": "night_action", "role": "werewolf", "player": w.id,
                             "action": {"target": target}})
        # Majority vote among wolves — filter empty targets, handle ties with random
        wolf_targets = [t for t in wolf_targets if t]
        if wolf_targets:
            from collections import Counter
            counts = Counter(wolf_targets)
            max_count = counts.most_common(1)[0][1]
            top_targets = [t for t, c in counts.items() if c == max_count]
            kill_target = random.choice(top_targets)
            actions["kill"] = kill_target
            self.state.night_kill_target = kill_target
        elif wolves:
            # Fallback: if wolves are alive but failed to choose, pick a random non-wolf
            non_wolves = [p.id for p in alive if p.role != Role.WEREWOLF]
            if non_wolves:
                kill_target = random.choice(non_wolves)
                actions["kill"] = kill_target
                self.state.night_kill_target = kill_target

        # Witch
        witch = next((p for p in alive if p.role == Role.WITCH), None)
        if witch and (witch.has_antidote or witch.has_poison):
            result = await ai_night_action(witch, self.state)
            actions["witch_save"] = result.get("save", False)
            actions["witch_poison"] = result.get("poison_target", "")
            self.state.history.append(TurnRecord(round=self.state.round, phase="night", player_id=witch.id, action={"type": "witch", "save": actions["witch_save"], "poison": actions["witch_poison"]}))
            await self.emit({"type": "night_action", "role": "witch", "player": witch.id,
                             "action": result})

        return actions

    async def _run_discussion(self) -> bool:
        alive = self.state.alive_players()
        alive.sort(key=lambda p: p.seat)
        start_idx = random.randint(0, max(0, len(alive) - 1))
        order = alive[start_idx:] + alive[:start_idx]

        for player in order:
            # Think
            await self.emit({"type": "thinking", "player": player.id, "seat": player.seat, "name": player.name})
            thought = await ai_think(player, self.state)

            await self.emit({
                "type": "thought",
                "player": player.id,
                "seat": player.seat,
                "name": player.name,
                "role": player.role.value,
                "thought": {"text": thought.text, "emotion": thought.emotion,
                            "targets": thought.targets, "strategy": thought.strategy,
                            "keywords": thought.keywords},
            })

            # Speak
            speech = await ai_speak(player, self.state, thought)

            # Calculate contrast score
            contrast = self._calc_contrast(thought, speech)

            # TTS
            audio = None
            if self.enable_tts:
                tts_role = f"{player.role.value}_day" if player.role == Role.WEREWOLF else player.role.value
                audio = await synthesize(speech.text, tts_role, thought.emotion)

            record = TurnRecord(
                round=self.state.round, phase="day_discuss",
                player_id=player.id, thought=thought, speech=speech,
                audio_url="" if not audio else "data:audio/mp3;base64," + audio,
                contrast_score=contrast,
            )
            self.state.history.append(record)
            player.turns.append(record)

            await self.emit({
                "type": "speech",
                "player": player.id,
                "seat": player.seat,
                "name": player.name,
                "role": player.role.value,
                "thought": {"text": thought.text, "emotion": thought.emotion,
                            "targets": thought.targets, "strategy": thought.strategy,
                            "keywords": thought.keywords},
                "speech": {"text": speech.text, "style": speech.style, "keywords": speech.keywords},
                "contrast_score": contrast,
                "audio": audio,
            })
            
            # Wait for TTS if enabled
            await self._wait_for_audio()

            if speech.action == "explode" and player.role == Role.WHITE_WOLF_KING:
                # White Wolf King explodes
                target_p = self.state.get_player(speech.target)
                self.engine.player_die(player.id)
                if target_p:
                    self.engine.player_die(target_p.id)
                await self.emit({
                    "type": "event",
                    "content": f"🚨 白狼王（{player.seat}号）当庭自爆，带走了 {target_p.seat if target_p else '空气'} 号！"
                })
                # Check hunter target because WWK might have killed Hunter
                if target_p and target_p.role == Role.HUNTER:
                    await self._hunter_shoot(target_p)
                return True # Explosion occurred
                
        return False

    async def _run_vote(self) -> str | None:
        alive = self.state.alive_players()
        votes = {}
        reasons = {}
        for player in alive:
            res = await ai_vote(player, self.state)
            target = res.get("target")
            reason = res.get("reason", "未提供理由")
            
            # Validate: target must be alive and not self
            wolf_roles = (Role.WEREWOLF, Role.WHITE_WOLF_KING)
            if player.role in wolf_roles:
                ally_ids = {p.id for p in alive if p.role in wolf_roles and p.id != player.id}
                valid_ids = [p.id for p in alive if p.id != player.id and p.id not in ally_ids]
            else:
                valid_ids = [p.id for p in alive if p.id != player.id]
            
            if not target or target not in valid_ids:
                target = random.choice(valid_ids) if valid_ids else ""
            
            votes[player.id] = target
            reasons[player.id] = reason
            
            await self.emit({
                "type": "vote_cast", 
                "player": player.id, 
                "seat": player.seat,
                "name": player.name, 
                "target": target,
                "reason": reason
            })

        result = await self.engine.run_vote(votes)

        # Record vote in history
        from collections import Counter
        vote_counts = dict(Counter(v for v in votes.values() if v))
        self.vote_history.append({
            "round": self.state.round,
            "votes": dict(votes),
            "reasons": dict(reasons),
            "counts": vote_counts,
            "eliminated": result,
        })
        
        # Add rich summary to state history for global review
        self.state.history.append(TurnRecord(
            round=self.state.round, 
            phase="vote",
            player_id="system",
            action={
                "type": "vote_result_detail",
                "round": self.state.round,
                "votes": votes,
                "reasons": reasons,
                "counts": vote_counts,
                "eliminated": result
            }
        ))

        return result
    async def _hunter_shoot(self, hunter):
        """Hunter shoots on death"""
        alive = self.state.alive_players()
        if not alive:
            return
        # AI decides who to shoot
        result = await ai_night_action(hunter, self.state)
        target = result.get("target", "")
        if target:
            tp = self.state.get_player(target)
            if tp and tp.alive:
                tp.alive = False
                await self.emit({"type": "hunter_shoot", "hunter": hunter.id,
                                 "target": target, "target_name": f"{tp.seat}号{tp.name}"})

    def _calc_contrast(self, thought: Thought, speech: Speech) -> float:
        """Simple contrast score between thought and speech"""
        t_kw = set(thought.keywords)
        s_kw = set(speech.keywords)
        if not t_kw and not s_kw:
            return 0.5
        overlap = len(t_kw & s_kw)
        total = len(t_kw | s_kw) or 1
        return round(1 - overlap / total, 2)

    def _serialize_history(self) -> list[dict]:
        result = []
        for t in self.state.history:
            entry = {"round": t.round, "phase": t.phase, "player_id": t.player_id}
            if t.thought:
                entry["thought"] = {"text": t.thought.text, "emotion": t.thought.emotion,
                                    "targets": t.thought.targets, "keywords": t.thought.keywords}
            if t.speech:
                entry["speech"] = {"text": t.speech.text, "style": t.speech.style, "keywords": t.speech.keywords}
                entry["contrast_score"] = t.contrast_score
            if t.action:
                entry["action"] = t.action
            result.append(entry)
        return result

    def _save_game_log(self, history: list[dict]):
        """Save the full game log to DATA/ directory."""
        try:
            data_dir = Path(__file__).resolve().parent.parent.parent / "DATA"
            data_dir.mkdir(parents=True, exist_ok=True)

            ts = datetime.now().strftime("%Y%m%d_%H%M%S")
            winner = self.state.winner.value if self.state.winner else "unknown"
            filename = f"game_{self.state.id}_{ts}_{winner}.json"

            players_info = []
            for p in self.state.players:
                players_info.append({
                    "id": p.id,
                    "name": p.name,
                    "seat": p.seat,
                    "role": p.role.value,
                    "team": p.team.value,
                    "model": p.model,
                    "alive": p.alive,
                    "personality": p.personality,
                })

            game_log = {
                "game_id": self.state.id,
                "timestamp": datetime.now().isoformat(),
                "rounds": self.state.round,
                "winner": winner,
                "players": players_info,
                "history": history,
                "vote_history": self.vote_history,
            }

            filepath = data_dir / filename
            with open(filepath, "w", encoding="utf-8") as f:
                json.dump(game_log, f, ensure_ascii=False, indent=2)

            log.info(f"Game log saved to {filepath}")
        except Exception as e:
            log.error(f"Failed to save game log: {e}")
