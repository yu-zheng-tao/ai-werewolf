import { create } from 'zustand'

export type Phase = 'lobby' | 'night' | 'dawn' | 'day_discuss' | 'vote' | 'judge' | 'ended'
export type RoleType = 'werewolf' | 'white_wolf_king' | 'seer' | 'witch' | 'hunter' | 'guardian' | 'villager'

export interface PlayerInfo {
  id: string
  name: string
  seat: number
  role: RoleType
  alive: boolean
  model: string
  personality: Record<string, number>
  role_label: string
  has_antidote?: boolean
  has_poison?: boolean
}

export interface ThoughtData {
  text: string
  emotion: string
  targets: string[]
  strategy: string
  keywords: string[]
}

export interface SpeechData {
  text: string
  style: string
  keywords: string[]
}

export interface GameEvent {
  type: string
  player?: string
  seat?: number
  name?: string
  role?: string
  thought?: ThoughtData
  speech?: SpeechData
  contrast_score?: number
  audio?: string
  dead?: string[]
  dead_names?: string[]
  votes?: Record<string, string>
  counts?: Record<string, number>
  eliminated?: string
  winner?: string
  state?: GameSnapshot
  round?: number
  phase?: string
  action?: Record<string, unknown>
  history?: HistoryEntry[]
  target?: string
  target_name?: string
  hunter?: string
  reason?: string
  message?: string
  players?: PlayerInfo[]
}

export interface HistoryEntry {
  round: number
  phase: string
  player_id: string
  thought?: ThoughtData
  speech?: SpeechData
  action?: Record<string, any>
  contrast_score?: number
}

export interface GameSnapshot {
  id: string
  phase: Phase
  round: number
  players: PlayerInfo[]
  winner: string | null
  events: GameEvent[]
}

export const ROLE_CONFIG: Record<RoleType, { label: string; color: string; emoji: string; image: string }> = {
  werewolf: { label: '狼人', color: '#dc2626', emoji: '🐺', image: '/assets/roles/werewolf.png' },
  white_wolf_king: { label: '白狼王', color: '#b91c1c', emoji: '🐺👑', image: '/assets/roles/white_wolf_king.png' },
  seer: { label: '预言家', color: '#fbbf24', emoji: '🔮', image: '/assets/roles/seer.png' },
  witch: { label: '女巫', color: '#a855f7', emoji: '🧪', image: '/assets/roles/witch.png' },
  hunter: { label: '猎人', color: '#f97316', emoji: '🎯', image: '/assets/roles/hunter.png' },
  guardian: { label: '守卫', color: '#3b82f6', emoji: '🛡️', image: '/assets/roles/guardian.png' },
  villager: { label: '村民', color: '#94a3b8', emoji: '👤', image: '/assets/roles/villager.png' },
}

interface GameStore {
  // Connection
  gameId: string | null
  ws: WebSocket | null
  connected: boolean
  // Game state
  phase: Phase
  round: number
  players: PlayerInfo[]
  winner: string | null
  // Events stream
  events: GameEvent[]
  // Current turn
  currentSpeaker: string | null
  currentThought: ThoughtData | null
  currentSpeech: SpeechData | null
  currentContrast: number
  // History
  history: HistoryEntry[]
  // Night actions (for display)
  nightActions: GameEvent[]
  // Votes
  votes: Record<string, string>
  voteCounts: Record<string, number>
  // Audio
  audioQueue: string[]
  // Settings
  isGodMode: boolean
  enableTTS: boolean
  // Models
  availableModels: string[]
  // Actions
  setModels: (m: string[]) => void
  createGame: (config?: Record<string, unknown>) => Promise<string>
  connect: (gameId: string) => void
  startGame: () => void
  handleEvent: (event: GameEvent) => void
  reset: () => void
  toggleGodMode: () => void
  toggleTTS: () => void
}

export const useGameStore = create<GameStore>((set, get) => ({
  gameId: null,
  ws: null,
  connected: false,
  phase: 'lobby',
  round: 0,
  players: [],
  winner: null,
  events: [],
  currentSpeaker: null,
  currentThought: null,
  currentSpeech: null,
  currentContrast: 0,
  history: [],
  nightActions: [],
  votes: {},
  voteCounts: {},
  audioQueue: [],
  isGodMode: true,
  enableTTS: false,
  availableModels: [],

  toggleGodMode: () => set(s => ({ isGodMode: !s.isGodMode })),
  toggleTTS: () => set(s => ({ enableTTS: !s.enableTTS })),

  setModels: (m) => set({ availableModels: m }),

  createGame: async (config) => {
    const payload = { ...config, enable_tts: get().enableTTS }
    const resp = await fetch('/api/games', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(payload),
    })
    const data = await resp.json()
    const state = data.state as GameSnapshot
    set({
      gameId: data.game_id,
      players: state.players,
      phase: state.phase,
      round: state.round,
    })
    return data.game_id
  },

  connect: (gameId) => {
    const proto = location.protocol === 'https:' ? 'wss:' : 'ws:'
    const ws = new WebSocket(`${proto}//${location.host}/ws/${gameId}`)
    ws.onopen = () => set({ connected: true })
    ws.onclose = () => set({ connected: false })
    ws.onmessage = (e) => {
      const event = JSON.parse(e.data) as GameEvent
      get().handleEvent(event)
    }
    set({ ws, gameId })
  },

  startGame: () => {
    get().ws?.send(JSON.stringify({ type: 'start' }))
  },

  handleEvent: (event) => {
    const s = get()
    const newEvents = [...s.events, event]

    switch (event.type) {
      case 'game_start':
      case 'setup':
        if (event.state) {
          set({ players: event.state.players, phase: event.state.phase, round: event.state.round, events: newEvents })
        }
        break
      case 'phase':
        set({
          phase: event.phase as Phase,
          round: event.round ?? s.round,
          events: newEvents,
          currentSpeaker: null,
          currentThought: null,
          currentSpeech: null,
          nightActions: event.phase === 'night' ? [] : s.nightActions,
          votes: event.phase === 'vote' ? {} : s.votes,
          voteCounts: event.phase === 'vote' ? {} : s.voteCounts,
        })
        break
      case 'night_action':
        set({ nightActions: [...s.nightActions, event], events: newEvents })
        break
      case 'dawn': {
        const updatedPlayers = s.players.map(p =>
          event.dead?.includes(p.id) ? { ...p, alive: false } : p
        )
        set({ phase: 'dawn', players: updatedPlayers, events: newEvents })
        break
      }
      case 'thinking':
        set({ currentSpeaker: event.player ?? null, currentThought: null, currentSpeech: null, events: newEvents })
        break
      case 'thought':
        set({ currentThought: event.thought ?? null, events: newEvents })
        break
      case 'speech':
        set({
          currentSpeech: event.speech ?? null,
          currentContrast: event.contrast_score ?? 0,
          events: newEvents,
          audioQueue: (get().enableTTS && event.audio) ? [...s.audioQueue, event.audio] : s.audioQueue,
        })
        break
      case 'vote_cast':
        set({
          votes: { ...s.votes, [event.player!]: event.target! },
          events: newEvents,
        })
        break
      case 'vote_result':
        set({
          votes: event.votes ?? s.votes,
          voteCounts: event.counts ?? {},
          events: newEvents,
        })
        break
      case 'eliminated': {
        const updatedP = s.players.map(p =>
          p.id === event.player ? { ...p, alive: false } : p
        )
        set({ players: updatedP, events: newEvents })
        break
      }
      case 'hunter_shoot': {
        const updatedPH = s.players.map(p =>
          p.id === event.target ? { ...p, alive: false } : p
        )
        set({ players: updatedPH, events: newEvents })
        break
      }
      case 'game_over':
        set({
          phase: 'ended',
          winner: event.winner ?? null,
          history: event.history ?? [],
          events: newEvents,
          players: event.state?.players ?? s.players,
        })
        break
      default:
        set({ events: newEvents })
    }
  },

  reset: () => {
    get().ws?.close()
    set({
      gameId: null, ws: null, connected: false,
      phase: 'lobby', round: 0, players: [], winner: null,
      events: [], currentSpeaker: null, currentThought: null,
      currentSpeech: null, currentContrast: 0, history: [],
      nightActions: [], votes: {}, voteCounts: {}, audioQueue: [],
    })
  },
}))
