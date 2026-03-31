import { useState, useEffect } from 'react'
import { useGameStore, ROLE_CONFIG } from '../stores/gameStore'
import type { RoleType } from '../stores/gameStore'

const PRESETS = [
  { name: '6人标准局', count: 6, desc: '2狼人 + 预言家 + 女巫 + 2村民' },
  { name: '7人进阶局', count: 7, desc: '2狼人 + 预言家 + 女巫 + 猎人 + 2村民' },
  { name: '8人完整局', count: 8, desc: '2狼人 + 预言家 + 女巫 + 猎人 + 守卫 + 2村民' },
  { name: '9人大乱斗', count: 9, desc: '3狼人 + 预言家 + 女巫 + 猎人 + 守卫 + 2村民' },
  { name: '10人白狼王', count: 10, desc: '2狼人 + 白狼王 + 预女猎守 + 3村民' },
  { name: '12人终极场', count: 12, desc: '3狼人 + 白狼王 + 预女猎守 + 4村民' },
]

export function Lobby() {
  const { createGame, connect, startGame, availableModels, setModels, players, enableTTS, toggleTTS } = useGameStore()
  const [playerCount, setPlayerCount] = useState(6)
  const [selectedModels, setSelectedModels] = useState<string[]>([])
  const [loading, setLoading] = useState(false)
  const [ready, setReady] = useState(false)
  const [showRules, setShowRules] = useState(false)
  const [showLeaderboard, setShowLeaderboard] = useState(false)
  const [leaderboardData, setLeaderboardData] = useState<any[]>([])

  useEffect(() => {
    fetch('/api/models').then(r => r.json()).then(d => {
      setModels(d.models)
      setSelectedModels(d.models.slice(0, 9))
    }).catch(() => {})
    
    fetch('/api/leaderboard').then(r => r.json()).then(d => {
      setLeaderboardData(d.stats || [])
    }).catch(() => {})
  }, [setModels])

  const handleCreate = async () => {
    setLoading(true)
    const models = Array.from({ length: playerCount }, (_, i) =>
      selectedModels[i % selectedModels.length] || selectedModels[0] || 'qwen3.5-plus'
    )
    const gid = await createGame({ player_count: playerCount, models })
    connect(gid)
    setReady(true)
    setLoading(false)
  }

  const handleStart = () => {
    startGame()
  }

  return (
    <div className="min-h-screen bg-bg-primary relative overflow-hidden">
      {/* Background effects */}
      <div className="absolute inset-0 pointer-events-none overflow-hidden xl:fixed">
        <div className="absolute top-0 left-1/2 -translate-x-1/2 w-[800px] h-[800px] rounded-full bg-accent-purple/5 blur-[120px]" />
        <div className="absolute bottom-0 right-0 w-[600px] h-[600px] rounded-full bg-accent-red/5 blur-[100px]" />
        {/* Dynamic Particles */}
        {Array.from({ length: 25 }).map((_, i) => (
          <div 
            key={i}
            className="absolute bg-white/20 rounded-full animate-float"
            style={{
              width: Math.random() * 4 + 2 + 'px',
              height: Math.random() * 4 + 2 + 'px',
              left: Math.random() * 100 + '%',
              top: Math.random() * 100 + '%',
              animationDuration: (Math.random() * 4 + 3) + 's',
              animationDelay: (Math.random() * 2) + 's'
            }}
          />
        ))}
      </div>

      <div className="relative z-10 max-w-5xl mx-auto px-6 py-12">
        {/* Rules & Leaderboard Buttons */}
        <div className="absolute top-8 right-8 z-[100] flex gap-3">
          <button 
            onClick={toggleTTS}
            className={`flex items-center gap-2 px-4 py-2 rounded-full border transition-all text-sm font-bold ${
              enableTTS ? "bg-accent-green/20 border-accent-green text-accent-green" : "bg-bg-card/50 border-border text-text-muted hover:border-border-glow"
            }`}
          >
            {enableTTS ? '🔊 语音开' : '🔇 语音关'}
          </button>
          <button 
            onClick={() => setShowLeaderboard(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-bg-card/50 border border-border hover:border-accent-purple/50 transition-all text-sm font-bold text-accent-purple"
          >
            🏆 终极荣耀榜
          </button>
          <button 
            onClick={() => setShowRules(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-full bg-bg-card/50 border border-border hover:border-accent-gold/50 transition-all text-sm font-bold text-accent-gold"
          >
            📜 游戏规则
          </button>
        </div>

        {/* Header */}
        <div className="text-center mb-16">
          <div className="text-6xl mb-4 animate-float">🐺</div>
          <h1 className="text-5xl font-bold bg-gradient-to-r from-accent-purple via-accent-gold to-accent-red bg-clip-text text-transparent mb-3 drop-shadow-xl">
            AI 狼人杀
          </h1>
          <p className="text-text-secondary text-lg">AI思维剧场 · 见证LLM之间的心理博弈</p>
        </div>

        {/* Rules Modal */}
        {showRules && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="relative w-full max-w-2xl bg-bg-card border border-border p-8 rounded-3xl shadow-2xl overflow-y-auto max-h-[80vh]">
              <button 
                onClick={() => setShowRules(false)}
                className="absolute top-4 right-4 text-text-muted hover:text-white text-2xl"
              >
                ×
              </button>
              <h2 className="text-3xl font-bold text-accent-gold mb-6 border-b border-border pb-2">🐺 狼人杀进阶规则</h2>
              <div className="space-y-6 text-text-secondary leading-relaxed">
                <section>
                  <h3 className="text-xl font-bold text-text-primary mb-2 flex items-center gap-2">
                    <span className="w-2 h-2 rounded-full bg-accent-red" /> 核心目标
                  </h3>
                  <p>游戏分为**好人阵营**和**狼人阵营**。狼人杀光所有好人或所有神职即获胜；好人通过投票处决所有狼人获胜。</p>
                </section>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                  <div className="p-4 rounded-xl bg-bg-secondary/50 border border-border">
                    <h4 className="font-bold text-accent-purple mb-1">🔍 预言家 (Seer)</h4>
                    <p className="text-sm">每晚可查验一人身份。若验出狼人（**查杀**），应在白天果断起跳并引导好人放逐之。若验出好人（**金水**），则该人为铁保牌。</p>
                  </div>
                  <div className="p-4 rounded-xl bg-bg-secondary/50 border border-border">
                    <h4 className="font-bold text-accent-green mb-1">🧪 女巫 (Witch)</h4>
                    <p className="text-sm">拥有一瓶解药（救活被杀者）和一瓶毒药（毒杀一人）。第一晚被杀的人通常值得救，但要警惕狼人自刀博取信任。</p>
                  </div>
                  <div className="p-4 rounded-xl bg-bg-secondary/50 border border-border">
                    <h4 className="font-bold text-accent-red mb-1">🐺 狼人 (Werewolf)</h4>
                    <p className="text-sm">每晚杀害一人。白天需通过“悍跳”伪装成神职，或通过“倒钩”潜伏在好人中，混淆视听。</p>
                  </div>
                  <div className="p-4 rounded-xl bg-bg-secondary/50 border border-border">
                    <h4 className="font-bold text-accent-blue mb-1">🛡️ 守卫 (Guardian)</h4>
                    <p className="text-sm">每晚可守护一人不被杀。不能连续两晚守护同一人。若守护的目标同时也获救，会产生“同守同救”原则（人物必定死亡）。</p>
                  </div>
                </div>
                <section className="bg-bg-secondary p-4 rounded-xl border-l-4 border-accent-gold">
                  <h3 className="text-lg font-bold text-text-primary mb-2">💡 专家提示：如何赢得博弈？</h3>
                  <ul className="list-disc list-inside space-y-1 text-sm">
                    <li><span className="text-accent-gold font-bold">听音辩位</span>：观察谁的发言存在逻辑断层，谁在试图转移查杀焦点。</li>
                    <li><span className="text-accent-gold font-bold">反差分析</span>：使用本应用的“反差指数”观察 AI 的发言与其内心想法是否存在剧烈冲突。</li>
                    <li><span className="text-accent-gold font-bold">票型追踪</span>：关键投票时刻弃票或反向投票的人，往往是潜伏的狼人。</li>
                  </ul>
                </section>
              </div>
              <button 
                onClick={() => setShowRules(false)}
                className="w-full mt-8 py-3 rounded-xl bg-accent-gold text-black font-bold hover:scale-[1.02] transition-transform"
              >
                我已了解规则
              </button>
            </div>
          </div>
        )}

        {/* Leaderboard Modal */}
        {showLeaderboard && (
          <div className="fixed inset-0 z-50 flex items-center justify-center p-6 bg-black/80 backdrop-blur-sm animate-fade-in">
            <div className="relative w-full max-w-4xl bg-bg-card border border-border p-8 rounded-3xl shadow-2xl overflow-y-auto max-h-[85vh]">
              <button 
                onClick={() => setShowLeaderboard(false)}
                className="absolute top-4 right-4 text-text-muted hover:text-white text-2xl"
              >
                ×
              </button>
              <h2 className="text-3xl font-bold text-accent-purple mb-6 border-b border-border pb-2 flex items-center gap-3">
                🏆 模型终极荣耀榜
                <span className="text-sm font-normal text-text-muted bg-bg-secondary px-3 py-1 rounded-full border border-border/50">胜率动态追踪</span>
              </h2>
              <div className="overflow-x-auto rounded-xl border border-border">
                <table className="w-full text-left text-sm text-text-secondary">
                  <thead className="bg-bg-secondary/80 text-text-primary text-xs uppercase border-b border-border">
                    <tr>
                      <th className="px-6 py-4 rounded-tl-xl">大模型 (Model)</th>
                      <th className="px-6 py-4">总场数</th>
                      <th className="px-6 py-4">综合胜率</th>
                      <th className="px-6 py-4 flex items-center gap-2 text-accent-red">🐺 狼人胜率</th>
                      <th className="px-6 py-4 rounded-tr-xl flex items-center gap-2 text-accent-green">🛡️ 好人胜率</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border/50">
                    {leaderboardData.map((s, idx) => (
                      <tr key={s.name} className="hover:bg-bg-secondary/30 transition-colors">
                        <td className="px-6 py-4 font-bold text-white flex items-center gap-3">
                          <span className={`flex items-center justify-center w-6 h-6 rounded-full text-xs font-black ${idx === 0 ? 'bg-accent-gold text-black' : idx === 1 ? 'bg-gray-300 text-black' : idx === 2 ? 'bg-amber-700 text-white' : 'bg-bg-primary text-text-muted border border-border'}`}>
                            {idx + 1}
                          </span>
                          {s.name}
                        </td>
                        <td className="px-6 py-4 font-mono">{s.games}局</td>
                        <td className="px-6 py-4 font-bold">
                          <div className="flex items-center gap-2">
                            <span className={s.win_rate >= 50 ? 'text-accent-green' : 'text-accent-red'}>{s.win_rate}%</span>
                            <div className="w-24 h-1.5 bg-bg-primary rounded-full overflow-hidden">
                              <div className="h-full bg-accent-purple" style={{ width: `${s.win_rate}%` }} />
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4 font-mono">{s.wolf_win_rate}% ({s.wolf_wins}/{s.wolf_games})</td>
                        <td className="px-6 py-4 font-mono">{s.good_win_rate}% ({s.good_wins}/{s.good_games})</td>
                      </tr>
                    ))}
                    {leaderboardData.length === 0 && (
                      <tr>
                        <td colSpan={5} className="px-6 py-12 text-center text-text-muted">
                          暂无对战数据，赶快开始战斗吧！
                        </td>
                      </tr>
                    )}
                  </tbody>
                </table>
              </div>
            </div>
          </div>
        )}

        {!ready ? (
          <div className="animate-fade-in">
            {/* Presets */}
            <div className="mb-10">
              <h2 className="text-xl font-semibold text-text-primary mb-4 flex items-center gap-3">
                选择游戏模式
                <span className="text-xs font-normal text-text-muted bg-bg-secondary px-2 py-1 rounded-md border border-border flex items-center gap-1">
                  🆕 新增白狼王与终极场！
                </span>
              </h2>
              <div className="grid grid-cols-2 md:grid-cols-3 gap-4">
                {PRESETS.map(p => (
                  <button
                    key={p.count}
                    onClick={() => setPlayerCount(p.count)}
                    className={`p-4 rounded-xl border transition-all text-left ${
                      playerCount === p.count
                        ? 'border-accent-purple bg-accent-purple/10 shadow-lg shadow-accent-purple/20'
                        : 'border-border bg-bg-card hover:border-border-glow'
                    }`}
                  >
                    <div className="text-lg font-semibold text-text-primary">{p.name}</div>
                    <div className="text-sm text-text-muted mt-1">{p.desc}</div>
                  </button>
                ))}
              </div>
            </div>

            {/* Model Selection */}
            <div className="mb-10">
              <h2 className="text-xl font-semibold text-text-primary mb-4">AI模型竞技场</h2>
              <p className="text-text-muted text-sm mb-3">选择参战的AI模型，不同模型有不同的策略风格</p>
              <div className="flex flex-wrap gap-2">
                {availableModels.map(m => (
                  <button
                    key={m}
                    onClick={() => {
                      setSelectedModels(prev =>
                        prev.includes(m) ? (prev.length > 1 ? prev.filter(x => x !== m) : prev) : [...prev, m]
                      )
                    }}
                    className={`px-4 py-2 rounded-lg border text-sm transition-all ${
                      selectedModels.includes(m)
                        ? 'border-accent-gold bg-accent-gold/10 text-accent-gold'
                        : 'border-border bg-bg-card text-text-secondary hover:border-border-glow'
                    }`}
                  >
                    {m}
                  </button>
                ))}
              </div>
            </div>

            {/* Role Preview */}
            <div className="mb-10">
              <h2 className="text-xl font-semibold text-text-primary mb-4">角色阵容</h2>
              <div className="flex flex-wrap gap-3">
                {(Object.entries(ROLE_CONFIG) as [RoleType, typeof ROLE_CONFIG[RoleType]][]).map(([role, cfg]) => (
                  <div key={role} className="flex flex-col items-center gap-2 p-2 rounded-xl bg-bg-card/40 border border-border shadow-lg">
                    <div className="w-16 h-16 rounded-lg overflow-hidden border border-border/50 shadow-inner">
                      <img src={cfg.image} alt={cfg.label} className="w-full h-full object-cover" />
                    </div>
                    <span style={{ color: cfg.color }} className="text-xs font-bold tracking-widest uppercase">{cfg.label}</span>
                  </div>
                ))}
              </div>
            </div>

            {/* Start Button */}
            <div className="text-center">
              <button
                onClick={handleCreate}
                disabled={loading}
                className="px-12 py-4 rounded-xl bg-gradient-to-r from-accent-purple to-accent-red text-white font-bold text-xl
                  hover:shadow-lg hover:shadow-accent-purple/30 transition-all disabled:opacity-50 disabled:cursor-not-allowed"
              >
                {loading ? '创建中...' : '⚔️ 创建游戏'}
              </button>
            </div>
          </div>
        ) : (
          /* Ready to start */
          <div className="animate-fade-in">
            <div className="bg-bg-card border border-border rounded-2xl p-8 mb-8">
              <h2 className="text-xl font-semibold text-text-primary mb-6">玩家阵容</h2>
              <div className="grid grid-cols-2 md:grid-cols-3 lg:grid-cols-4 gap-4">
                {players.map(p => {
                  const cfg = ROLE_CONFIG[p.role as RoleType]
                  return (
                    <div key={p.id} className="group relative overflow-hidden rounded-xl bg-bg-secondary border border-border shadow-[0_4px_20px_rgba(0,0,0,0.3)] transition-all hover:border-accent-purple/50">
                      {/* Portrait background */}
                      <div className="relative h-20 overflow-hidden">
                        <img src={cfg?.image} alt={cfg?.label} className="w-full h-full object-cover transition-transform group-hover:scale-110" />
                        <div className="absolute inset-x-0 bottom-0 h-1/2 bg-gradient-to-t from-bg-secondary to-transparent" />
                      </div>
                      <div className="p-3 relative z-10">
                        <div className="flex flex-col">
                          <div className="font-bold text-text-primary text-sm whitespace-nowrap overflow-hidden text-ellipsis">{p.seat}号 {p.name}</div>
                          <div className="text-[10px] font-bold tracking-widest uppercase opacity-80" style={{ color: cfg?.color }}>{cfg?.label}</div>
                        </div>
                      </div>
                      <div className="text-xs text-text-muted mt-1">模型: {p.model}</div>
                      {/* Personality bars */}
                      <div className="mt-2 space-y-1">
                        {Object.entries(p.personality).map(([k, v]) => (
                          <div key={k} className="flex items-center gap-1">
                            <span className="text-[10px] text-text-muted w-8">
                              {k === 'aggression' ? '攻击' : k === 'cunning' ? '狡猾' : k === 'composure' ? '沉稳' : k === 'charisma' ? '亲和' : '逻辑'}
                            </span>
                            <div className="flex-1 h-1 bg-bg-primary rounded-full overflow-hidden">
                              <div className="h-full bg-accent-purple/60 rounded-full" style={{ width: `${v}%` }} />
                            </div>
                          </div>
                        ))}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            <div className="text-center">
              <button
                onClick={handleStart}
                className="px-12 py-4 rounded-xl bg-gradient-to-r from-accent-red to-accent-purple text-white font-bold text-xl
                  animate-pulse-glow hover:shadow-lg hover:shadow-accent-red/30 transition-all"
              >
                🌙 开始游戏
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  )
}
