import { useGameStore, ROLE_CONFIG } from '../stores/gameStore'
import type { GameEvent, RoleType } from '../stores/gameStore'
import { useEffect, useRef } from 'react'

function formatEvent(event: GameEvent, players: ReturnType<typeof useGameStore.getState>['players']): string | null {
  const getP = (id?: string) => players.find(p => p.id === id)

  switch (event.type) {
    case 'phase': {
      const labels: Record<string, string> = {
        night: '🌑 夜幕降临',
        dawn: '🌅 天亮了',
        day_discuss: '☀️ 白天讨论开始',
        vote: '🗳️ 投票阶段',
      }
      return labels[event.phase!] || `阶段: ${event.phase}`
    }
    case 'night_action': {
      const cfg = ROLE_CONFIG[event.role as RoleType]
      return `${cfg?.emoji} ${cfg?.label}完成了夜间行动`
    }
    case 'dawn': {
      if (event.dead_names?.length) {
        return `💀 昨晚死亡: ${event.dead_names.join(', ')}`
      }
      return '🌅 平安夜，无人死亡'
    }
    case 'thinking': {
      const p = getP(event.player)
      return `🤔 ${p?.seat}号${p?.name} 正在思考...`
    }
    case 'speech': {
      const p = getP(event.player)
      return `🗣️ ${p?.seat}号${p?.name}: "${event.speech?.text?.slice(0, 40)}..."`
    }
    case 'vote_cast': {
      const p = getP(event.player)
      const t = getP(event.target)
      let text = `🗳️ ${p?.seat}号${p?.name} → ${t?.seat}号${t?.name}`
      if (event.reason) text += ` (${event.reason})`
      return text
    }
    case 'vote_result': {
      if (event.eliminated) {
        const p = getP(event.eliminated)
        return `⚖️ ${p?.seat}号${p?.name} 被投票放逐`
      }
      return '⚖️ 平票，无人被放逐'
    }
    case 'eliminated': {
      const p = getP(event.player)
      const cfg = p ? ROLE_CONFIG[p.role as RoleType] : null
      return `💀 ${p?.seat}号${p?.name}(${cfg?.label}) 被放逐`
    }
    case 'hunter_shoot':
      return `🎯 猎人开枪带走了 ${event.target_name}`
    case 'game_over':
      return event.winner === 'good' ? '🎉 好人阵营胜利！' : '🐺 狼人阵营胜利！'
    default:
      return null
  }
}

export function EventLog() {
  const { events, players } = useGameStore()
  const scrollRef = useRef<HTMLDivElement>(null)

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [events.length])

  const displayEvents = events
    .map(e => ({ event: e, text: formatEvent(e, players) }))
    .filter(e => e.text !== null)

  return (
    <div className="bg-bg-card border border-border rounded-2xl overflow-hidden">
      <div className="px-6 py-4 border-b border-border bg-bg-secondary/50">
        <h2 className="text-lg font-semibold text-text-primary">📜 事件日志</h2>
      </div>
      <div ref={scrollRef} className="max-h-[500px] overflow-y-auto p-4 space-y-2">
        {displayEvents.map((e, i) => (
          <div
            key={i}
            className="text-sm text-text-secondary py-1.5 px-3 rounded-lg bg-bg-secondary/50 animate-fade-in"
          >
            {e.text}
          </div>
        ))}
        {displayEvents.length === 0 && (
          <div className="text-center text-text-muted py-8">等待游戏事件...</div>
        )}
      </div>
    </div>
  )
}
