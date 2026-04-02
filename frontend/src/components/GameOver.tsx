import { useGameStore, ROLE_CONFIG } from '../stores/gameStore'
import type { RoleType } from '../stores/gameStore'
import { motion } from 'framer-motion'

export function GameOver() {
  const { winner, players, history, reset } = useGameStore()
  
  // Collect history data for accurate chronological review
  const gameHistory = Array.isArray(history) ? history : []

  return (
    <div className="min-h-screen bg-bg-primary">
      {/* Background */}
      <div className="absolute inset-0 pointer-events-none">
        {winner === 'good' ? (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] rounded-full bg-accent-gold/10 blur-[150px]" />
        ) : (
          <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[1000px] h-[600px] rounded-full bg-accent-red/10 blur-[150px]" />
        )}
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-6 py-12">
        {/* Winner announcement */}
        <motion.div
          initial={{ opacity: 0, scale: 0.8 }}
          animate={{ opacity: 1, scale: 1 }}
          className="text-center mb-12"
        >
          <div className="text-8xl mb-4">
            {winner === 'good' ? '🎉' : '🐺'}
          </div>
          <h1 className={`text-5xl font-bold mb-3 ${
            winner === 'good'
              ? 'bg-gradient-to-r from-accent-gold to-accent-green bg-clip-text text-transparent'
              : 'bg-gradient-to-r from-accent-red to-accent-purple bg-clip-text text-transparent'
          }`}>
            {winner === 'good' ? '好人阵营胜利！' : '狼人阵营胜利！'}
          </h1>
          <p className="text-text-secondary text-lg">
            {winner === 'good' ? '正义终将战胜邪恶' : '黑夜吞噬了最后的光明'}
          </p>
        </motion.div>

        {/* Role reveal */}
        <div className="mb-10">
          <h2 className="text-xl font-semibold text-text-primary mb-4">🎭 角色揭秘</h2>
          <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
            {players.map((p, i) => {
              const cfg = ROLE_CONFIG[p.role as RoleType]
              return (
                <motion.div
                  key={p.id}
                  initial={{ opacity: 0, y: 20 }}
                  animate={{ opacity: 1, y: 0 }}
                  transition={{ delay: i * 0.1 }}
                  className={`p-4 rounded-xl border ${
                    p.alive
                      ? 'border-accent-green/30 bg-accent-green/5'
                      : 'border-border bg-bg-card opacity-70'
                  }`}
                >
                  <div className="relative h-32 overflow-hidden rounded-lg mb-3 border border-border/50">
                    <img src={cfg?.image} alt={cfg?.label} className="w-full h-full object-cover" />
                    <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-black/80 to-transparent" />
                    <div className="absolute bottom-2 left-2">
                      <div className="font-bold text-white text-sm">{p.seat}号 {p.name}</div>
                      <div className="text-[10px] uppercase font-bold tracking-widest" style={{ color: cfg?.color }}>{cfg?.label}</div>
                    </div>
                  </div>
                  <div className="flex items-center justify-between">
                    <div className="text-[10px] text-text-muted font-mono">{p.model}</div>
                    <div className="text-xs">
                      {p.alive ? (
                        <span className="text-accent-green">✓ 存活</span>
                      ) : (
                        <span className="text-accent-red">✗ 死亡</span>
                      )}
                    </div>
                  </div>
                </motion.div>
              )
            })}
          </div>
        </div>

        {/* Thought chain review */}
        <div className="mb-10">
          <h2 className="text-xl font-semibold text-text-primary mb-4">🧠 全局回顾</h2>
          <p className="text-text-muted text-sm mb-4">时间线复盘：夜晚行动与白天发言的内心活动反差</p>
          <div className="space-y-4 max-h-[600px] overflow-y-auto pr-2">
            {gameHistory.map((ev, i) => {
              const p = players.find(x => x.id === (ev.player_id ?? (ev as any).player))
              const cfg = p ? ROLE_CONFIG[p.role as RoleType] : null

              if (ev.phase === 'night' && ev.action) {
                return (
                  <motion.div
                    key={`history-${i}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="bg-bg-card border border-border rounded-xl p-4 flex items-center justify-between"
                  >
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-lg overflow-hidden border border-border shadow-lg">
                        <img src={cfg?.image} alt={cfg?.label} className="w-full h-full object-cover" />
                      </div>
                      <div className="flex flex-col">
                        <span className="font-bold text-text-primary">{p?.seat}号 {p?.name}</span>
                        <span className="text-[10px] uppercase font-bold tracking-tighter" style={{ color: cfg?.color }}>
                          {cfg?.label}
                        </span>
                      </div>
                    </div>
                    <span className="text-text-secondary text-sm ml-2 bg-bg-secondary/50 px-4 py-2 rounded-xl border border-border shadow-inner">
                      {ev.action?.type === 'werewolf' && `试图击杀 ${ev.action?.target ? (players.find(x => x.id === ev.action?.target)?.seat + '号') : '没人'}`}
                      {ev.action?.type === 'seer' && `查验了 ${ev.action?.target ? (players.find(x => x.id === ev.action?.target)?.seat + '号') : '没人'} (结果: ${ev.action?.result === 'wolf' ? '狼人' : '好人'})`}
                      {ev.action?.type === 'guard' && `守护了 ${ev.action?.target ? (players.find(x => x.id === ev.action?.target)?.seat + '号') : '空守'}`}
                      {ev.action?.type === 'witch' && `解药: ${ev.action?.save ? '使用' : '保留'} / 毒药: ${ev.action?.poison ? (players.find(x => x.id === String(ev.action?.poison))?.seat + '号玩家') : '保留'}`}
                    </span>
                  </motion.div>
                )
              }

              if (ev.phase === 'day_discuss' && ev.speech) {
                const contrast = ev.contrast_score ?? 0
                return (
                  <motion.div
                    key={`history-${i}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    transition={{ delay: i * 0.05 }}
                    className="bg-bg-card border border-border rounded-xl overflow-hidden shadow-sm"
                  >
                    <div className="px-4 py-3 border-b border-border flex items-center justify-between bg-bg-secondary/30">
                      <div className="flex items-center gap-4">
                        <div className="w-10 h-10 rounded-lg overflow-hidden border border-border shadow-md">
                          <img src={cfg?.image} alt={cfg?.label} className="w-full h-full object-cover" />
                        </div>
                        <div className="flex flex-col">
                          <div className="flex items-center gap-2">
                            <span className="text-sm font-bold text-text-primary">{p?.seat}号 {p?.name}</span>
                            {ev.thought?.strategy && (
                              <span className="text-[10px] bg-accent-purple/20 text-accent-purple px-1.5 py-0.5 rounded border border-accent-purple/30 font-bold uppercase tracking-tighter">
                                {ev.thought.strategy}
                              </span>
                            )}
                          </div>
                          <span className="text-[10px] uppercase font-bold tracking-tighter" style={{ color: cfg?.color }}>{cfg?.label}</span>
                        </div>
                      </div>
                      {contrast > 0.5 && (
                        <div className="flex items-center gap-2">
                          <span className="text-xs font-bold text-accent-red">⚠️ 反差 {Math.round(contrast * 100)}%</span>
                        </div>
                      )}
                    </div>
                    <div className="grid grid-cols-2 divide-x divide-border">
                      <div className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-medium text-text-muted">🤔 内心</span>
                        </div>
                        <p className="text-sm text-text-secondary italic leading-relaxed">{ev.thought?.text}</p>
                      </div>
                      <div className="p-4">
                        <div className="flex items-center gap-2 mb-2">
                          <span className="text-xs font-medium text-text-muted">🗣️ 发言</span>
                        </div>
                        <p className="text-sm text-text-primary leading-relaxed">{ev.speech?.text}</p>
                      </div>
                    </div>
                  </motion.div>
                )
              }

              if (ev.phase === 'vote' && ev.action?.type === 'vote_result_detail') {
                const { votes, reasons, eliminated } = ev.action
                return (
                  <motion.div
                    key={`history-${i}`}
                    initial={{ opacity: 0 }}
                    animate={{ opacity: 1 }}
                    className="bg-bg-card border border-red-950/30 rounded-xl overflow-hidden shadow-lg"
                  >
                    <div className="px-4 py-2 bg-red-950/20 border-b border-red-900/20 flex items-center justify-between">
                      <span className="text-sm font-bold text-accent-red">🗳️ 投票结算 - 第 {ev.round} 轮</span>
                      {eliminated && (
                        <span className="text-xs bg-accent-red text-white px-2 py-0.5 rounded-full">
                          放逐: {players.find(x => x.id === eliminated)?.seat}号
                        </span>
                      )}
                    </div>
                    <div className="p-4 space-y-3">
                      {Object.entries(votes as Record<string, string>).map(([voterId, targetId]) => {
                        const voter = players.find(x => x.id === voterId)
                        const target = players.find(x => x.id === targetId)
                        const reason = (reasons as any)?.[voterId] || '未记录理由'
                        return (
                          <div key={voterId} className="flex gap-4 items-start p-2 rounded-lg bg-white/5 border border-white/5">
                            <div className="flex-shrink-0 w-8 text-center font-bold text-text-primary">
                              {voter?.seat}号
                            </div>
                            <div className="flex-1">
                              <div className="flex items-center gap-2 mb-1">
                                <span className="text-xs font-semibold text-text-secondary">投给了</span>
                                <span className={`text-xs font-bold ${target ? 'text-accent-gold' : 'text-text-muted'}`}>
                                  {target ? `${target.seat}号 (${target.name})` : '弃权'}
                                </span>
                              </div>
                              <p className="text-xs text-text-muted italic bg-black/20 p-2 rounded border border-white/5">
                                <span className="text-accent-purple/60 mr-1">“</span>
                                {reason}
                                <span className="text-accent-purple/60 ml-1">”</span>
                              </p>
                            </div>
                          </div>
                        )
                      })}
                    </div>
                  </motion.div>
                )
              }

              if (ev.player_id === 'system' && ev.action?.type === 'event' || (ev as any).type === 'event') {
                return (
                  <motion.div
                    key={`history-${i}`}
                    className="text-center py-2 px-4 bg-bg-secondary/30 rounded-lg border border-border/50 italic text-sm text-text-muted"
                  >
                    📢 {ev.action?.content || (ev as any).content}
                  </motion.div>
                )
              }

              return null;
            })}
          </div>
        </div>

        {/* Play again */}
        <div className="text-center">
          <button
            onClick={reset}
            className="px-12 py-4 rounded-xl bg-gradient-to-r from-accent-purple to-accent-red text-white font-bold text-xl
              hover:shadow-lg hover:shadow-accent-purple/30 transition-all"
          >
            🔄 再来一局
          </button>
        </div>
      </div>
    </div>
  )
}
