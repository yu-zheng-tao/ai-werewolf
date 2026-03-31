import { useGameStore, ROLE_CONFIG } from '../stores/gameStore'
import type { GameEvent, RoleType } from '../stores/gameStore'
import { motion, AnimatePresence } from 'framer-motion'
import { useEffect, useRef } from 'react'

const EMOTION_LABELS: Record<string, { label: string; color: string; icon: string }> = {
  anxiety: { label: '焦虑', color: '#ef4444', icon: '😰' },
  confidence: { label: '自信', color: '#22c55e', icon: '😎' },
  doubt: { label: '怀疑', color: '#f59e0b', icon: '🤔' },
  anger: { label: '愤怒', color: '#dc2626', icon: '😡' },
  calm: { label: '平静', color: '#3b82f6', icon: '😌' },
  neutral: { label: '平静', color: '#94a3b8', icon: '😐' },
}

export function ThoughtChain() {
  const { events, players, currentSpeaker, currentThought, currentSpeech, isGodMode } = useGameStore()
  const scrollRef = useRef<HTMLDivElement>(null)

  // Get all speech events for display
  const speechEvents = events.filter(e => e.type === 'speech')

  useEffect(() => {
    scrollRef.current?.scrollTo({ top: scrollRef.current.scrollHeight, behavior: 'smooth' })
  }, [speechEvents.length, currentThought, currentSpeech])

  const getPlayer = (id: string) => players.find(p => p.id === id)

  return (
    <div className="bg-bg-card border border-border rounded-2xl overflow-hidden">
      {/* Header */}
      <div className="px-6 py-4 border-b border-border bg-bg-secondary/50">
        <h2 className="text-lg font-semibold text-text-primary flex items-center gap-2">
          🎭 思维链剧场
          <span className="text-sm text-text-muted font-normal">— 内心独白 vs 公开发言</span>
        </h2>
      </div>

      <div ref={scrollRef} className="max-h-[600px] overflow-y-auto p-4 space-y-4">
        {/* Past speeches */}
        {speechEvents.map((ev, i) => (
          <SpeechCard key={i} event={ev} player={getPlayer(ev.player!)} />
        ))}

        {/* Current thinking/speaking */}
        <AnimatePresence>
          {currentSpeaker && !currentSpeech && (
            <motion.div
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0 }}
              className="bg-bg-secondary rounded-xl p-4 border border-accent-purple/30"
            >
              {(() => {
                const p = getPlayer(currentSpeaker)
                const realCfg = p ? ROLE_CONFIG[p.role as RoleType] : null
                const isRevealed = isGodMode || !p?.alive
                const cfg = isRevealed ? realCfg : { label: '未知身份', color: '#64748b', emoji: '❓', image: '/assets/roles/villager.png' }
                return (
                  <div className="flex items-center gap-3">
                        <div className="w-12 h-12 rounded-lg overflow-hidden border border-border">
                          <img src={cfg?.image} alt={cfg?.label} className="w-full h-full object-cover" />
                        </div>
                        <div>
                          <span className="text-text-primary font-semibold">{p?.seat}号 {p?.name}</span>
                          <span className="text-text-muted text-sm ml-2">
                            {currentThought ? '正在组织发言...' : '正在思考...'}
                          </span>
                        </div>
                    <div className="ml-auto flex gap-1">
                      <span className="w-2 h-2 bg-accent-purple rounded-full animate-bounce" style={{ animationDelay: '0ms' }} />
                      <span className="w-2 h-2 bg-accent-purple rounded-full animate-bounce" style={{ animationDelay: '150ms' }} />
                      <span className="w-2 h-2 bg-accent-purple rounded-full animate-bounce" style={{ animationDelay: '300ms' }} />
                    </div>
                  </div>
                )
              })()}

              {/* Show thought preview while waiting for speech */}
              {isGodMode && currentThought && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  className="mt-3 p-3 bg-bg-primary/50 rounded-lg border border-border"
                >
                  <div className="text-xs text-text-muted mb-1">🤔 内心独白</div>
                  <p className="text-sm text-text-secondary italic">{currentThought.text}</p>
                </motion.div>
              )}
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </div>
  )
}

function SpeechCard({ event, player }: { event: GameEvent; player: ReturnType<typeof useGameStore.getState>['players'][0] | undefined }) {
  const { isGodMode } = useGameStore()
  const realCfg = player ? ROLE_CONFIG[player.role as RoleType] : undefined
  const isRevealed = isGodMode || !player?.alive
  const cfg = isRevealed ? realCfg : { label: '未知身份', color: '#64748b', emoji: '❓', image: '/assets/roles/villager.png' }
  const emotion = event.thought?.emotion ? EMOTION_LABELS[event.thought.emotion] : EMOTION_LABELS.neutral
  const contrast = event.contrast_score ?? 0

  return (
    <motion.div
      initial={{ opacity: 0, y: 20 }}
      animate={{ opacity: 1, y: 0 }}
      className="bg-bg-secondary rounded-xl overflow-hidden border border-border"
    >
      {/* Player header */}
      <div className="px-4 py-3 border-b border-border flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-lg overflow-hidden border border-border">
            <img src={cfg?.image} alt={cfg?.label} className="w-full h-full object-cover" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <span className="font-bold text-text-primary">{player?.seat}号 {player?.name}</span>
              <span className="text-[10px] px-2 py-0.5 rounded-full border" style={{ borderColor: cfg?.color + '40', color: cfg?.color, background: cfg?.color + '10' }}>
                {cfg?.label}
              </span>
            </div>
            <div className="text-[10px] text-text-muted mt-0.5 font-mono">
              {player?.model}
            </div>
          </div>
        </div>
        {isGodMode && contrast > 0.5 && (
          <div className="flex items-center gap-1 text-xs text-accent-red">
            <span>⚠️ 反差指数</span>
            <span className="font-bold">{Math.round(contrast * 100)}%</span>
          </div>
        )}
      </div>

      {/* Dual/Single panel */}
      <div className={`grid ${isGodMode ? 'grid-cols-2 divide-x' : 'grid-cols-1'} divide-border`}>
        {/* Inner thought */}
        {isGodMode && (
        <div className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-medium text-text-muted">🤔 内心独白</span>
            {emotion && (
              <span className="text-xs px-2 py-0.5 rounded-full" style={{ background: emotion.color + '20', color: emotion.color }}>
                {emotion.icon} {emotion.label}
              </span>
            )}
          </div>
          <p className="text-sm text-text-secondary leading-relaxed italic">
            {event.thought?.text || '(无记录)'}
          </p>
          {event.thought?.keywords && event.thought.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-3">
              {event.thought.keywords.map((kw, i) => (
                <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-accent-purple/10 text-accent-purple">
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>
        )}

        {/* Public speech */}
        <div className="p-4">
          <div className="flex items-center gap-2 mb-2">
            <span className="text-sm font-medium text-text-muted">🗣️ 公开发言</span>
          </div>
          <p className="text-sm text-text-primary leading-relaxed">
            {event.speech?.text || '(无记录)'}
          </p>
          {event.speech?.keywords && event.speech.keywords.length > 0 && (
            <div className="flex flex-wrap gap-1 mt-3">
              {event.speech.keywords.map((kw, i) => (
                <span key={i} className="text-[10px] px-2 py-0.5 rounded-full bg-accent-gold/10 text-accent-gold">
                  {kw}
                </span>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Contrast bar */}
      {isGodMode && contrast > 0 && (
        <div className="px-4 py-2 border-t border-border bg-bg-primary/30">
          <div className="flex items-center gap-3">
            <span className="text-xs text-text-muted">反差指数</span>
            <div className="flex-1 h-1.5 bg-bg-primary rounded-full overflow-hidden">
              <div
                className="h-full rounded-full transition-all duration-500"
                style={{
                  width: `${contrast * 100}%`,
                  background: contrast > 0.7 ? '#dc2626' : contrast > 0.4 ? '#f59e0b' : '#22c55e',
                }}
              />
            </div>
            <span className="text-xs font-mono" style={{
              color: contrast > 0.7 ? '#dc2626' : contrast > 0.4 ? '#f59e0b' : '#22c55e',
            }}>
              {Math.round(contrast * 100)}%
            </span>
          </div>
        </div>
      )}
    </motion.div>
  )
}
