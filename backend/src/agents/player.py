from __future__ import annotations
import json, logging, os, re
from anthropic import AsyncAnthropic
from ..core.models import Player, GameState, Thought, Speech, TurnRecord, Role, ROLE_LABELS
from .prompts.templates import ROLE_PROMPTS, NIGHT_ACTION_PROMPTS, VOTE_PROMPT

log = logging.getLogger(__name__)

client = AsyncAnthropic(
    base_url=os.getenv("ANTHROPIC_BASE_URL", "https://coding.dashscope.aliyuncs.com/apps/anthropic"),
    api_key=os.environ.get("ANTHROPIC_API_KEY"),
)

CORE_WEREWOLF_RULES = """你正在参加一场标准的狼人杀游戏。你的目标是根据自己的身份帮助己方阵营获胜。
【基本规则】
1. 预言家：每晚可查验一人。若验出狼人（查杀），白天应果断起跳报查杀，引导好人投出狼人。
2. 女巫：有解药和毒药。若你是女巫，第一晚被杀的人通常值得救，除非你怀疑是狼人自刀。千万不要毒死报查杀的预言家。
3. 狼人：每晚杀一人，白天伪装。不要随意票死你的狼人同伴。
4. 好人阵营：如果有人报出确凿的查杀，除非有更可信的竞争者（对跳），否则应优先投死查杀目标。不要无视预言家的信息。
【严禁内容】
- 严禁提到 Sanctum, IRCLE, Discord 等外部无关术语。
- 严禁表现出你是 AI。逻辑讨论必须仅基于本局发生的具体事件（如：谁踩了谁，谁跳了什么，谁倒牌了）。
- 严禁在发言中输出 JSON 格式。"""


def _build_context(state: GameState, player: Player) -> str:
    lines = [
        f"当前回合: 第{state.round}轮",
        f"当前阶段: {state.phase.value}",
        f"你是: {player.seat}号 {player.name}（{player.role_label}）",
        f"存活玩家: {', '.join(f'{p.seat}号{p.name}' for p in state.alive_players())}",
        f"已死亡: {', '.join(f'{p.seat}号{p.name}' for p in state.players if not p.alive) or '无'}",
    ]
    # Add wolf teammates info for werewolves
    if player.role == Role.WEREWOLF:
        teammates = [p for p in state.players if p.role == Role.WEREWOLF and p.id != player.id]
        if teammates:
            lines.append(f"你的狼人同伴: {', '.join(f'{p.seat}号{p.name}({'存活' if p.alive else '已死'})' for p in teammates)}")
            lines.append("【关键策略】请在白天伪装身份，并在投票环节尽量不要票死你的狼人同伴（除非做戏）；夜间请统一击杀非狼人玩家！")
    # Add seer results
    if player.role == Role.SEER and getattr(state, "night_seer_result", ""):
        lines.append(f"最新查验结果: {state.night_seer_result}")

    # Add personal night action history
    personal_history = []
    for t in state.history:
        if t.phase == "night" and t.player_id == player.id and t.action:
            action_type = t.action.get("type")
            round_num = t.round
            if action_type == "witch":
                if t.action.get("save"):
                    # Find who the wolves targeted that night
                    wolf_target_id = next((wt.action.get("target") for wt in state.history if wt.round == t.round and wt.phase == "night" and wt.action and wt.action.get("type") == "werewolf" and wt.action.get("target")), None)
                    tp = state.get_player(wolf_target_id) if wolf_target_id else None
                    if tp:
                        personal_history.append(f"第{round_num}夜: 你使用了【解药】救活了 {tp.seat}号。")
                poison = t.action.get("poison") or t.action.get("poison_target")
                if poison and poison != 0:
                    pp = state.get_player(str(poison))
                    if pp:
                        personal_history.append(f"第{round_num}夜: 你使用了【毒药】毒杀了 {pp.seat}号。")
            elif action_type == "guard":
                target = t.action.get("target")
                tp = state.get_player(str(target)) if target else None
                if tp:
                    personal_history.append(f"第{round_num}夜: 你守护了 {tp.seat}号。")
            elif action_type == "seer":
                target = t.action.get("target")
                res = t.action.get("result")
                tp = state.get_player(str(target)) if target else None
                if tp and res:
                    res_label = "好人" if res == "good" else "狼人"
                    personal_history.append(f"第{round_num}夜: 你查验了 {tp.seat}号，结果是 {res_label}。")
    if personal_history:
        lines.append("\n【你的夜间行动记忆】:")
        lines.extend(personal_history)

    # Recent speeches - only show current round during day_discuss to prevent cross-round confusion
    if state.phase.value == "day_discuss":
        recent = [t for t in state.history if t.speech and t.round == state.round and t.phase == "day_discuss"]
    else:
        recent = [t for t in state.history[-12:] if t.speech]
    if recent:
        lines.append("\n本轮已有发言:")
        for t in recent:
            sp = state.get_player(t.player_id)
            if sp and t.speech:
                lines.append(f"  {sp.seat}号{sp.name}: {t.speech.text}")
    elif state.phase.value == "day_discuss":
        lines.append("\n本轮暂无人发言，你是第一个发言的玩家。")
    return "\n".join(lines)


def _parse_json(text: str) -> dict:
    """Extract JSON from LLM response"""
    # 1. Find the first '{' and last '}'
    start = text.find('{')
    end = text.rfind('}')
    if start != -1 and end != -1 and end > start:
        json_str = text[start:end+1]
        try:
            data = json.loads(json_str)
            # Unwrap if model double-wrapped JSON in a string field
            if isinstance(data.get("text"), str) and data["text"].strip().startswith("{"):
                try:
                    inner = json.loads(data["text"])
                    if isinstance(inner, dict): return inner
                except: pass
            return data
        except json.JSONDecodeError:
            # Attempt simple fix for trailing commas
            try:
                return json.loads(re.sub(r',\s*}', '}', json_str))
            except: pass
    # Fallback: if no JSON but has text, wrap it
    clean_text = re.sub(r'```json|```', '', text).strip()
    return {"text": clean_text, "emotion": "neutral", "targets": [], "strategy": "", "keywords": []}


async def _call_llm(model: str, prompt: str, system: str = "") -> str:
    try:
        resp = await client.messages.create(
            model=model,
            max_tokens=800,
            system=system or CORE_WEREWOLF_RULES,
            messages=[{"role": "user", "content": prompt}],
            thinking={"type": "disabled"}
        )
        return resp.content[-1].text
    except Exception as e:
        log.error(f"LLM call failed: {e}")
        return json.dumps({"text": f"（思考中...{e}）", "emotion": "neutral"})


async def ai_think(player: Player, state: GameState) -> Thought:
    ctx = _build_context(state, player)
    prompt_tpl = ROLE_PROMPTS.get(player.role.value, ROLE_PROMPTS["villager"])["think"]
    prompt = prompt_tpl.format(
        game_context=ctx,
        aggression=player.personality["aggression"],
        cunning=player.personality["cunning"],
        composure=player.personality["composure"],
        charisma=player.personality["charisma"],
        logic=player.personality["logic"],
    )
    raw = await _call_llm(player.model, prompt)
    data = _parse_json(raw)
    return Thought(
        text=data.get("text", ""),
        emotion=data.get("emotion", "neutral"),
        targets=data.get("targets", []),
        strategy=data.get("strategy", ""),
        keywords=data.get("keywords", []),
    )


async def ai_speak(player: Player, state: GameState, thought: Thought) -> Speech:
    ctx = _build_context(state, player)
    prompt_tpl = ROLE_PROMPTS.get(player.role.value, ROLE_PROMPTS["villager"])["speak"]
    prompt = prompt_tpl.format(thought=thought.text, game_context=ctx)
    raw = await _call_llm(player.model, prompt)
    data = _parse_json(raw)
    
    # Process potential target for explode action
    action = data.get("action", "")
    target_id = ""
    target_val = data.get("target")
    if action == "explode" and target_val:
        try:
            target_seat = int(str(target_val).replace("号", ""))
            target_p = next((p for p in state.alive_players() if p.seat == target_seat), None)
            target_id = target_p.id if target_p else ""
        except Exception:
            pass

    return Speech(
        text=data.get("text", ""),
        style=data.get("style", "normal"),
        keywords=data.get("keywords", []),
        action=action,
        target=target_id,
    )


async def ai_night_action(player: Player, state: GameState) -> dict:
    ctx = _build_context(state, player)
    alive = ", ".join(f"{p.seat}号({p.name})" for p in state.alive_players() if p.id != player.id)

    if player.role == Role.WEREWOLF:
        prompt = NIGHT_ACTION_PROMPTS["werewolf"].format(game_context=ctx, alive_players=alive)
    elif player.role == Role.SEER:
        prompt = NIGHT_ACTION_PROMPTS["seer"].format(game_context=ctx, alive_players=alive)
    elif player.role == Role.WITCH:
        witch_info_parts = []
        if player.has_antidote and state.night_kill_target:
            victim = state.get_player(state.night_kill_target)
            witch_info_parts.append(f"今晚被杀的是: {victim.seat}号{victim.name}" if victim else "")
            witch_info_parts.append("你有解药，是否要救？")
        if player.has_poison:
            witch_info_parts.append("你有毒药，是否要毒杀某人？")
        prompt = NIGHT_ACTION_PROMPTS["witch"].format(
            game_context=ctx, witch_info="\n".join(witch_info_parts)
        )
    elif player.role == Role.GUARDIAN:
        guard_info = f"上一晚守护了: {player.last_guarded}" if player.last_guarded else "无守护记录"
        prompt = NIGHT_ACTION_PROMPTS["guardian"].format(
            game_context=ctx, alive_players=alive, guard_info=guard_info
        )
    elif player.role == Role.HUNTER:
        prompt = NIGHT_ACTION_PROMPTS["hunter"].format(
            game_context=ctx, alive_players=alive
        )
    else:
        return {}

    raw = await _call_llm(player.model, prompt)
    data = _parse_json(raw)
    
    for key in ["target", "poison_target"]:
        if key in data and data[key]:
            try:
                target_seat = int(str(data[key]).replace("号", ""))
                target_p = next((p for p in state.alive_players() if p.seat == target_seat), None)
                data[key] = target_p.id if target_p else ""
            except Exception:
                data[key] = ""
    
    return data


async def ai_vote(player: Player, state: GameState) -> dict:
    ctx = _build_context(state, player)
    speeches = "\n".join(
        f"{state.get_player(t.player_id).seat}号{state.get_player(t.player_id).name}: {t.speech.text}"
        for t in state.history if t.speech and t.round == state.round and t.phase == "day_discuss"
        and state.get_player(t.player_id)
    )
    # For wolves: exclude teammates from available vote targets
    wolf_roles = (Role.WEREWOLF, Role.WHITE_WOLF_KING)
    if player.role in wolf_roles:
        ally_ids = {p.id for p in state.alive_players() if p.role in wolf_roles and p.id != player.id}
        valid_targets = [p for p in state.alive_players() if p.id != player.id and p.id not in ally_ids]
    else:
        ally_ids = set()
        valid_targets = [p for p in state.alive_players() if p.id != player.id]
    
    alive = ", ".join(f"{p.seat}号({p.name})" for p in valid_targets)
    prompt = VOTE_PROMPT.format(game_context=ctx, speeches=speeches or "暂无发言", alive_players=alive)
    raw = await _call_llm(player.model, prompt)
    data = _parse_json(raw)
    
    target = data.get("target")
    reason = data.get("reason", "未提供理由")
    
    result = {"target": "", "reason": reason}
    
    if target:
        try:
            target_seat = int(str(target).replace("号", ""))
            target_p = next((p for p in valid_targets if p.seat == target_seat), None)
            if target_p:
                result["target"] = target_p.id
        except Exception:
            pass
    
    if not result["target"] and valid_targets:
        # Fallback: pick random valid target (non-teammate)
        result["target"] = valid_targets[0].id
        
    return result
