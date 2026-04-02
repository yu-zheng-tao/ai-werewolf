import { useGameStore, ROLE_CONFIG } from '../stores/gameStore'
import type { RoleType } from '../stores/gameStore'
import { ThoughtChain } from './ThoughtChain'
import { EventLog } from './EventLog'
import { VotePanel } from './VotePanel'
import { motion, AnimatePresence } from 'framer-motion'
import { useEffect, useRef } from 'react'

const PHASE_LABELS: Record<string, { label: string; icon: string; bg: string }> = {
  night: { label: '夜晚', icon: '🌑', bg: 'from-indigo-950 to-slate-950' },
  dawn: { label: '黎明', icon: '🌅', bg: 'from-amber-950 to-slate-950' },
  day_discuss: { label: '白天讨论', icon: '☀️', bg: 'from-amber-900/20 to-slate-950' },
  vote: { label: '投票阶段', icon: '🗳️', bg: 'from-red-950 to-slate-950' },
  judge: { label: '审判', icon: '⚖️', bg: 'from-red-950 to-slate-950' },
}

export function GameBoard() {
  const { phase, round, players, currentSpeaker, nightActions, isGodMode, toggleGodMode, enableTTS, toggleTTS, audioQueue } = useGameStore()
  const phaseInfo = PHASE_LABELS[phase] || PHASE_LABELS.night
  const audioRef = useRef<HTMLAudioElement | null>(null)
  const playingRef = useRef(false)

  useEffect(() => {
    if (!enableTTS || audioQueue.length === 0 || playingRef.current) return
    const playNext = () => {
      const state = useGameStore.getState()
      const queue = state.audioQueue
      if (queue.length === 0) { 
        playingRef.current = false
        // Notify backend that all queued audio for this event is done
        state.ws?.send(JSON.stringify({ type: 'audio_finished' }))
        return 
      }
      const base64 = queue[0]
      useGameStore.setState(s => ({ audioQueue: s.audioQueue.slice(1) }))
      playingRef.current = true
      const audio = new Audio(base64.startsWith('data:') ? base64 : `data:audio/mp3;base64,${base64}`)
      audioRef.current = audio
      audio.onended = playNext
      audio.onerror = playNext
      audio.play().catch(playNext)
    }
    playNext()
  }, [audioQueue, enableTTS])

  return (
    <div className={`min-h-screen transition-all duration-1000 bg-gradient-to-b ${phaseInfo.bg} ${phase === 'night' ? 'night-mode' : 'day-mode'}`}>
      {/* Top bar */}
      <div className="sticky top-0 z-50 bg-bg-primary/80 backdrop-blur-md border-b border-border px-6 py-3 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <span className="text-2xl">{phaseInfo.icon}</span>
          <div>
            <span className="text-text-primary font-semibold">第 {round} 轮</span>
            <span className="text-text-muted mx-2">·</span>
            <span className="text-accent-purple">{phaseInfo.label}</span>
          </div>
        </div>
        <div className="flex items-center gap-4">
          <button 
            onClick={toggleGodMode}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all text-sm font-medium ${
              isGodMode 
                ? 'bg-accent-purple/20 border-accent-purple/50 text-accent-purple shadow-[0_0_15px_rgba(168,85,247,0.3)]' 
                : 'bg-bg-secondary border-border text-text-muted hover:text-white'
            }`}
          >
            {isGodMode ? '👁️‍🗨️ 上帝视角: 开' : '🙈 上帝视角: 关'}
          </button>
          <button 
            onClick={toggleTTS}
            className={`flex items-center gap-2 px-3 py-1.5 rounded-full border transition-all text-sm font-medium ${
              enableTTS 
                ? 'bg-accent-green/20 border-accent-green/50 text-accent-green shadow-[0_0_15px_rgba(34,197,94,0.3)]' 
                : 'bg-bg-secondary border-border text-text-muted hover:text-white'
            }`}
          >
            {enableTTS ? '🔊 语音开' : '🔇 语音关'}
          </button>
          <span className="text-text-muted text-sm">
            存活: {players.filter(p => p.alive).length}/{players.length}
          </span>
        </div>
      </div>

      <div className="max-w-7xl mx-auto px-4 py-6">
        {/* Player seats - circular layout */}
        <div className="mb-8">
          <div className="flex flex-wrap justify-center gap-3">
            {players.map(p => {
              const realCfg = ROLE_CONFIG[p.role as RoleType]
              const isRevealed = isGodMode || !p.alive
              const cfg = isRevealed ? realCfg : { label: '未知身份', color: '#64748b', emoji: '❓', image: '/assets/roles/villager.png' }
              const isSpeaking = currentSpeaker === p.id
              return (
                <motion.div
                  key={p.id}
                  layout
                  className={`relative p-0 overflow-hidden rounded-2xl border transition-all duration-500 min-w-[140px] group ${
                    !p.alive
                      ? 'opacity-40 grayscale border-border bg-bg-card/50'
                      : isSpeaking
                        ? 'border-accent-gold bg-accent-gold/10 shadow-[0_0_50px_-10px_rgba(251,191,36,0.6)] scale-110 z-20 ring-4 ring-accent-gold/20'
                        : 'border-border bg-bg-card/40 backdrop-blur-xl hover:border-accent-purple/50 shadow-[0_8px_32px_rgba(0,0,0,0.4),0_1px_1px_rgba(255,255,255,0.05)_inset]'
                  }`}
                >
                  {/* Portrait background */}
                  <div className="relative h-24 overflow-hidden">
                    <img
                      src={cfg?.image}
                      alt={cfg?.label}
                      className="w-full h-full object-cover transition-transform duration-500 group-hover:scale-110"
                    />
                    <div className="absolute inset-0 bg-gradient-to-t from-bg-card via-transparent to-transparent opacity-60" />
                  </div>

                  <div className="p-3 relative z-10">
                    <div className="flex flex-col">
                      <div className="text-sm font-bold text-text-primary mb-0.5">
                        {p.seat}号 {p.name}
                      </div>
                      <div className="text-[10px] font-medium tracking-wider uppercase opacity-80" style={{ color: cfg?.color }}>
                        {cfg?.label}
                      </div>
                    </div>
                    {/* Personality Radar Mini */}
                    {isRevealed && (
                      <div className="mt-3 flex gap-0.5 h-1">
                        {Object.values(p.personality).map((v, i) => (
                          <div key={i} className="flex-1 bg-white/10 rounded-full overflow-hidden">
                            <div className="h-full bg-accent-gold/50" style={{ width: `${v}%` }} />
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {!p.alive && (
                    <div className="absolute inset-0 flex items-center justify-center bg-black/70 backdrop-blur-[2px] transition-all group-hover:backdrop-blur-0 group-hover:bg-black/20">
                      <span className="text-4xl filter drop-shadow-lg group-hover:scale-150 transition-transform">💀</span>
                    </div>
                  )}
                </motion.div>
              )
            })}
          </div>
        </div>

        {/* Moon phase indicator for night */}
        <AnimatePresence>
          {phase === 'night' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.8 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 0.8 }}
              className="text-center mb-6"
            >
              <div className="text-6xl animate-float mb-2">🌑</div>
              <p className="text-text-secondary">夜幕降临，各角色开始行动...</p>
              {/* Night actions display */}
              {isGodMode ? (
                <div className="mt-4 space-y-2 max-w-md mx-auto">
                  {nightActions.map((a, i) => (
                    <motion.div
                      key={i}
                      initial={{ opacity: 0, x: -20 }}
                      animate={{ opacity: 1, x: 0 }}
                      className="text-sm bg-bg-card/50 rounded-lg px-4 py-2 border border-border"
                    >
                      <span className="text-accent-purple">{ROLE_CONFIG[a.role as RoleType]?.emoji}</span>
                      <span className="font-semibold text-text-primary ml-1">{ROLE_CONFIG[a.role as RoleType]?.label}</span>
                      <span className="text-text-secondary ml-2">
                        {a.role === 'werewolf' && `想刀了 ${players.find(p => p.id === a.action?.target)?.seat || '?'}号`}
                        {a.role === 'seer' && `查验了 ${players.find(p => p.id === a.action?.target)?.seat || '?'}号 (结果: ${a.action?.result === 'wolf' ? '狼人' : '好人'})`}
                        {a.role === 'witch' && `解药:${a.action?.save ? '已用' : '未用'} / 毒药:${a.action?.poison_target ? players.find(p => p.id === a.action?.poison_target)?.seat + '号' : '未用'}`}
                        {a.role === 'guardian' && `守护了 ${players.find(p => p.id === a.action?.target)?.seat || '?'}号`}
                      </span>
                    </motion.div>
                  ))}
                </div>
              ) : (
                <div className="mt-6 text-center text-text-muted text-sm px-6 py-4 bg-bg-card/30 rounded-xl border border-border/50 animate-pulse max-w-sm mx-auto">
                  各角色正在秘密行动中，请保持安静...
                </div>
              )}
            </motion.div>
          )}
        </AnimatePresence>

        {/* Dawn announcement / Ceremony */}
        <AnimatePresence>
          {phase === 'dawn' && (
            <motion.div
              initial={{ opacity: 0, scale: 0.9 }}
              animate={{ opacity: 1, scale: 1 }}
              exit={{ opacity: 0, scale: 1.1 }}
              className="fixed inset-0 z-[100] flex items-center justify-center p-6 bg-black/40 backdrop-blur-md"
            >
              <div className="bg-bg-card border border-accent-gold/30 p-12 rounded-3xl shadow-[0_0_100px_rgba(245,158,11,0.2)] text-center max-w-lg w-full relative overflow-hidden">
                <div className="absolute inset-0 bg-gradient-to-b from-accent-gold/5 to-transparent pointer-events-none" />
                <motion.div 
                  initial={{ y: 20, opacity: 0 }}
                  animate={{ y: 0, opacity: 1 }}
                  transition={{ delay: 0.2 }}
                  className="relative z-10"
                >
                  <div className="text-8xl mb-6">🌅</div>
                  <h2 className="text-5xl font-black text-accent-gold mb-4 tracking-tighter uppercase">黎明已至</h2>
                  <div className="h-1 w-24 bg-accent-gold mx-auto mb-8 rounded-full" />
                  <p className="text-xl text-text-primary font-medium">昨晚有人离开了我们...</p>
                  <p className="text-text-muted mt-2">（点击空白处继续）</p>
                </motion.div>
              </div>
            </motion.div>
          )}
        </AnimatePresence>

        {/* Main content area */}
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
          {/* Thought Chain - main area */}
          <div className="lg:col-span-2">
            {(phase === 'day_discuss' || phase === 'vote') && <ThoughtChain />}
            {phase === 'vote' && <VotePanel />}
          </div>

          {/* Event log - sidebar */}
          <div className="lg:col-span-1">
            <EventLog />
          </div>
        </div>
      </div>
    </div>
  )
}
