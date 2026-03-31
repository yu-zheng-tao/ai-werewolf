from __future__ import annotations
from enum import Enum
from dataclasses import dataclass, field
from typing import Any
import random, uuid


class Role(str, Enum):
    WEREWOLF = "werewolf"
    WHITE_WOLF_KING = "white_wolf_king"
    SEER = "seer"
    WITCH = "witch"
    HUNTER = "hunter"
    GUARDIAN = "guardian"
    VILLAGER = "villager"


class Phase(str, Enum):
    LOBBY = "lobby"
    NIGHT = "night"
    DAWN = "dawn"
    DAY_DISCUSS = "day_discuss"
    VOTE = "vote"
    JUDGE = "judge"
    ENDED = "ended"


class Team(str, Enum):
    WOLF = "wolf"
    GOOD = "good"


ROLE_TEAM = {
    Role.WEREWOLF: Team.WOLF,
    Role.WHITE_WOLF_KING: Team.WOLF,
    Role.SEER: Team.GOOD,
    Role.WITCH: Team.GOOD,
    Role.HUNTER: Team.GOOD,
    Role.GUARDIAN: Team.GOOD,
    Role.VILLAGER: Team.GOOD,
}

ROLE_LABELS = {
    Role.WEREWOLF: "狼人",
    Role.WHITE_WOLF_KING: "白狼王",
    Role.SEER: "预言家",
    Role.WITCH: "女巫",
    Role.HUNTER: "猎人",
    Role.GUARDIAN: "守卫",
    Role.VILLAGER: "村民",
}


@dataclass
class Thought:
    text: str = ""
    emotion: str = "neutral"
    targets: list[str] = field(default_factory=list)
    strategy: str = ""
    keywords: list[str] = field(default_factory=list)


@dataclass
class Speech:
    text: str = ""
    style: str = "normal"
    keywords: list[str] = field(default_factory=list)
    action: str = ""
    target: str = ""


@dataclass
class TurnRecord:
    round: int = 0
    phase: str = ""
    player_id: str = ""
    thought: Thought | None = None
    speech: Speech | None = None
    action: dict[str, Any] = field(default_factory=dict)
    audio_url: str = ""
    contrast_score: float = 0.0


@dataclass
class Player:
    id: str = ""
    name: str = ""
    seat: int = 0
    role: Role = Role.VILLAGER
    model: str = "qwen3.5-plus"
    alive: bool = True
    personality: dict[str, int] = field(default_factory=lambda: {
        "aggression": 50, "cunning": 50, "composure": 50, "charisma": 50, "logic": 50
    })
    # witch resources
    has_antidote: bool = True
    has_poison: bool = True
    # guardian state
    last_guarded: str = ""
    # history
    turns: list[TurnRecord] = field(default_factory=list)

    @property
    def team(self) -> Team:
        return ROLE_TEAM[self.role]

    @property
    def role_label(self) -> str:
        return ROLE_LABELS[self.role]


# Role configs for different player counts
ROLE_CONFIGS: dict[int, list[Role]] = {
    6: [Role.WEREWOLF, Role.WEREWOLF, Role.SEER, Role.WITCH, Role.VILLAGER, Role.VILLAGER],
    7: [Role.WEREWOLF, Role.WEREWOLF, Role.SEER, Role.WITCH, Role.HUNTER, Role.VILLAGER, Role.VILLAGER],
    8: [Role.WEREWOLF, Role.WEREWOLF, Role.SEER, Role.WITCH, Role.HUNTER, Role.GUARDIAN, Role.VILLAGER, Role.VILLAGER],
    9: [Role.WEREWOLF, Role.WEREWOLF, Role.WEREWOLF, Role.SEER, Role.WITCH, Role.HUNTER, Role.GUARDIAN, Role.VILLAGER, Role.VILLAGER],
    10: [Role.WEREWOLF, Role.WEREWOLF, Role.WHITE_WOLF_KING, Role.SEER, Role.WITCH, Role.HUNTER, Role.GUARDIAN, Role.VILLAGER, Role.VILLAGER, Role.VILLAGER],
    12: [Role.WEREWOLF, Role.WEREWOLF, Role.WEREWOLF, Role.WHITE_WOLF_KING, Role.SEER, Role.WITCH, Role.HUNTER, Role.GUARDIAN, Role.VILLAGER, Role.VILLAGER, Role.VILLAGER, Role.VILLAGER],
}


@dataclass
class GameState:
    id: str = field(default_factory=lambda: uuid.uuid4().hex[:8])
    phase: Phase = Phase.LOBBY
    round: int = 0
    players: list[Player] = field(default_factory=list)
    history: list[TurnRecord] = field(default_factory=list)
    # night action results
    night_kill_target: str = ""
    night_guard_target: str = ""
    night_seer_result: dict[str, str] = field(default_factory=dict)
    night_witch_save: bool = False
    night_witch_poison: str = ""
    # vote
    votes: dict[str, str] = field(default_factory=dict)
    vote_result: str = ""
    # winner
    winner: Team | None = None
    # events for frontend
    events: list[dict[str, Any]] = field(default_factory=list)

    def alive_players(self) -> list[Player]:
        return [p for p in self.players if p.alive]

    def alive_wolves(self) -> list[Player]:
        return [p for p in self.alive_players() if p.role in (Role.WEREWOLF, Role.WHITE_WOLF_KING)]

    def alive_good(self) -> list[Player]:
        return [p for p in self.alive_players() if p.team == Team.GOOD]

    def get_player(self, pid: str) -> Player | None:
        return next((p for p in self.players if p.id == pid), None)

    def check_winner(self) -> Team | None:
        wolves = len(self.alive_wolves())
        good = len(self.alive_good())
        if wolves == 0:
            return Team.GOOD
        if wolves >= good:
            return Team.WOLF
        return None

    def add_event(self, type: str, **data: Any):
        self.events.append({"type": type, "round": self.round, "phase": self.phase.value, **data})
