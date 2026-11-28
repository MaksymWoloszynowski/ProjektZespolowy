import type { GameResult, PlayerId } from "../lobbies/types"

type ModalProps = {
    result: GameResult,
    playerId: PlayerId,
    setGameOver: React.Dispatch<React.SetStateAction<boolean>>
}

const colors = {
    'win': "lightgreen",
    'draw': "lightyellow",
    'loss': "lightcoral"
}

export default function GameOverModal({result, playerId, setGameOver}: ModalProps) {

    const status = result[playerId]

    function statusText(res: string): string {
        switch (res) {
            case 'win':
                return 'You won!'
            case 'draw':
                return 'Draw!'
            case 'loss':
                return 'You lost!'
            default:
                return ''
        }
    }

    return (
        <div className="resultModal">
            <div className="content" style={{backgroundColor: colors[status]}}>
                <h1>{statusText(status)}</h1>
                <button onClick={() => setGameOver(false)}>Continue</button>
            </div>
        </div>

    )
    
}