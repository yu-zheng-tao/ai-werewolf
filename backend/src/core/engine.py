from __future__ import annotations
import asyncio, random, logging
from .models import GameState, Player, Phase, Role, Team, TurnRecord, ROLE_CONFIGS

log = logging.getLogger(__name__)


class GameEngine:
    def __init__(self, state: GameState):
        self.state = state
        self._broadcast: list = []  # callbacks

    def on_broadcast(self, cb):
        self._broadcast.append(cb)

    async def broadcast(self, msg: dict):
        for cb in self._broadcast:
            await cb(msg)

    # --- Setup ---
    def setup_game(self, player_count: int, models: list[str] | None = None):
        roles = list(ROLE_CONFIGS.get(player_count, ROLE_CONFIGS[6]))
        random.shuffle(roles)
        default_models = models or ["qwen3.5-plus"] * player_count
        names = ["张三", "李四", "王五", "赵六", "孙七", "周八", "吴九", "郑十", "冯十一", "陈十二"]
        personalities = [
            {"aggression": 70, "cunning": 80, "composure": 40, "charisma": 60, "logic": 50},
            {"aggression": 30, "cunning": 40, "composure": 80, "charisma": 70, "logic": 90},
            {"aggression": 50, "cunning": 60, "composure": 60, "charisma": 50, "logic": 70},
            {"aggression": 80, "cunning": 30, "composure": 50, "charisma": 80, "logic": 40},
            {"aggression": 40, "cunning": 70, "composure": 70, "charisma": 40, "logic": 60},
            {"aggression": 60, "cunning": 50, "composure": 50, "charisma": 60, "logic": 80},
            {"aggression": 90, "cunning": 90, "composure": 30, "charisma": 50, "logic": 50},
            {"aggression": 20, "cunning": 60, "composure": 90, "charisma": 80, "logic": 70},
            {"aggression": 50, "cunning": 50, "composure": 50, "charisma": 50, "logic": 50},
            {"aggression": 70, "cunning": 40, "composure": 60, "charisma": 90, "logic": 30},
        ]
        self.state.players = []
        for i in range(player_count):
            p = Player(
                id=f"p{i+1}",
                name=names[i % len(names)],
                seat=i + 1,
                role=roles[i],
                model=default_models[i % len(default_models)],
                personality=personalities[i % len(personalities)],
            )
            self.state.players.append(p)
        self.state.phase = Phase.LOBBY

    # --- Phase transitions ---
    async def start_game(self):
        self.state.phase = Phase.NIGHT
        self.state.round = 1
        self.state.add_event("game_start", players=[
            {"id": p.id, "name": p.name, "seat": p.seat, "role": p.role.value, "model": p.model,
             "personality": p.personality}
            for p in self.state.players
        ])
        await self.broadcast({"type": "game_start", "state": self.snapshot()})

    async def run_night(self, actions: dict):
        """Process night actions: guard, seer, werewolf kill, witch"""
        self.state.phase = Phase.NIGHT
        self.state.night_kill_target = ""
        self.state.night_guard_target = ""
        self.state.night_seer_result = {}
        self.state.night_witch_save = False
        self.state.night_witch_poison = ""

        # Guardian
        guard_target = actions.get("guard", "")
        guardian = next((p for p in self.state.alive_players() if p.role == Role.GUARDIAN), None)
        if guardian and guard_target and guard_target != guardian.last_guarded:
            self.state.night_guard_target = guard_target
            guardian.last_guarded = guard_target
        elif guardian:
            guardian.last_guarded = ""

        # Seer
        seer_target = actions.get("seer", "")
        if seer_target:
            target = self.state.get_player(seer_target)
            if target:
                self.state.night_seer_result = {
                    "target": seer_target,
                    "team": target.team.value
                }

        # Werewolf kill
        kill_target = actions.get("kill", "")
        self.state.night_kill_target = kill_target

        # Witch
        witch_save = actions.get("witch_save", False)
        witch_poison = actions.get("witch_poison", "")
        if witch_save:
            witch = next((p for p in self.state.alive_players() if p.role == Role.WITCH), None)
            if witch and witch.has_antidote:
                self.state.night_witch_save = True
                witch.has_antidote = False
        if witch_poison:
            witch = next((p for p in self.state.alive_players() if p.role == Role.WITCH), None)
            if witch and witch.has_poison:
                self.state.night_witch_poison = witch_poison
                witch.has_poison = False

    def resolve_night(self) -> list[str]:
        """Resolve night: return list of dead player ids"""
        dead = []
        kill = self.state.night_kill_target
        if kill and kill != self.state.night_guard_target and not self.state.night_witch_save:
            p = self.state.get_player(kill)
            if p and p.alive:
                p.alive = False
                dead.append(kill)
        poison = self.state.night_witch_poison
        if poison:
            p = self.state.get_player(poison)
            if p and p.alive:
                p.alive = False
                dead.append(poison)
        self.state.add_event("night_result", dead=dead, round=self.state.round)
        return dead

    async def run_dawn(self, dead: list[str]):
        self.state.phase = Phase.DAWN
        await self.broadcast({"type": "dawn", "dead": dead, "round": self.state.round})

    async def run_discussion(self):
        self.state.phase = Phase.DAY_DISCUSS
        await self.broadcast({"type": "discussion_start", "round": self.state.round})

    async def run_vote(self, votes: dict[str, str]) -> str | None:
        self.state.phase = Phase.VOTE
        self.state.votes = votes
        # Count votes
        counts: dict[str, int] = {}
        for target in votes.values():
            if target:
                counts[target] = counts.get(target, 0) + 1
        if not counts:
            return None
        max_votes = max(counts.values())
        top = [pid for pid, c in counts.items() if c == max_votes]
        result = top[0] if len(top) == 1 else None  # tie = no one dies
        self.state.vote_result = result or ""
        self.state.add_event("vote_result", votes=votes, counts=counts, eliminated=result)
        await self.broadcast({"type": "vote_result", "votes": votes, "counts": counts, "eliminated": result})
        return result

    def eliminate(self, pid: str) -> Player | None:
        p = self.state.get_player(pid)
        if p:
            p.alive = False
            self.state.add_event("eliminated", player=pid, role=p.role.value)
        return p

    def check_game_over(self) -> Team | None:
        winner = self.state.check_winner()
        if winner:
            self.state.winner = winner
            self.state.phase = Phase.ENDED
            self.state.add_event("game_over", winner=winner.value)
        return winner

    def snapshot(self) -> dict:
        return {
            "id": self.state.id,
            "phase": self.state.phase.value,
            "round": self.state.round,
            "players": [
                {
                    "id": p.id, "name": p.name, "seat": p.seat,
                    "role": p.role.value, "alive": p.alive,
                    "model": p.model, "personality": p.personality,
                    "role_label": p.role_label,
                    "has_antidote": p.has_antidote if p.role == Role.WITCH else None,
                    "has_poison": p.has_poison if p.role == Role.WITCH else None,
                }
                for p in self.state.players
            ],
            "winner": self.state.winner.value if self.state.winner else None,
            "events": self.state.events[-20:],
        }
