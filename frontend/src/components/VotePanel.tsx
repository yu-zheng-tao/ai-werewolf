import { useGameStore, ROLE_CONFIG } from '../stores/gameStore'
import type { RoleType } from '../stores/gameStore'
import { motion } from 'framer-motion'

export function VotePanel() {
  const { players, votes, voteCounts } = useGameStore()
  const alive = players.filter(p => p.alive)

  return (
    <div className="bg-bg-card border border-border rounded-2xl overflow-hidden mt-4">
      <div className="px-6 py-4 border-b border-border bg-bg-secondary/50">
        <h2 className="text-lg font-semibold text-text-primary">🗳️ 投票面板</h2>
      </div>
      <div className="p-4">
        {/* Vote counts */}
        {Object.keys(voteCounts).length > 0 && (
          <div className="mb-4 space-y-2">
            {Object.entries(voteCounts)
              .sort(([, a], [, b]) => b - a)
              .map(([pid, count]) => {
                const p = players.find(x => x.id === pid)
                const cfg = p ? ROLE_CONFIG[p.role as RoleType] : null
                const maxVotes = Math.max(...Object.values(voteCounts))
                return (
                  <div key={pid} className="flex items-center gap-3">
                    <span className="text-lg">{cfg?.emoji}</span>
                    <span className="text-sm text-text-primary w-20">{p?.seat}号 {p?.name}</span>
                    <div className="flex-1 h-6 bg-bg-primary rounded-full overflow-hidden">
                      <motion.div
                        initial={{ width: 0 }}
                        animate={{ width: `${(count / alive.length) * 100}%` }}
                        className="h-full rounded-full flex items-center justify-end pr-2"
                        style={{
                          background: count === maxVotes ? 'linear-gradient(90deg, #dc2626, #ef4444)' : 'linear-gradient(90deg, #6b21a8, #a855f7)',
                        }}
                      >
                        <span className="text-xs text-white font-bold">{count}票</span>
                      </motion.div>
                    </div>
                  </div>
                )
              })}
          </div>
        )}

        {/* Individual votes */}
        <div className="grid grid-cols-2 md:grid-cols-3 gap-2">
          {alive.map(p => {
            const target = votes[p.id]
            const targetP = target ? players.find(x => x.id === target) : null
            const cfg = ROLE_CONFIG[p.role as RoleType]
            return (
              <motion.div
                key={p.id}
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                className="flex items-center gap-2 p-2 rounded-lg bg-bg-secondary border border-border text-sm"
              >
                <span>{cfg?.emoji}</span>
                <span className="text-text-primary">{p.seat}号</span>
                {target ? (
                  <>
                    <span className="text-text-muted">→</span>
                    <span className="text-accent-red font-semibold">{targetP?.seat}号</span>
                  </>
                ) : (
                  <span className="text-text-muted">思考中...</span>
                )}
              </motion.div>
            )
          })}
        </div>
      </div>
    </div>
  )
}
