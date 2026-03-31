import { useGameStore } from './stores/gameStore'
import { Lobby } from './components/Lobby'
import { GameBoard } from './components/GameBoard'
import { GameOver } from './components/GameOver'

export default function App() {
  const phase = useGameStore(s => s.phase)
  const gameId = useGameStore(s => s.gameId)

  if (!gameId || phase === 'lobby') return <Lobby />
  if (phase === 'ended') return <GameOver />
  return <GameBoard />
}
