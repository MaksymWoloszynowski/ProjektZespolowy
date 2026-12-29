import { authClient } from "../authClient"
import type { GameType, TableSnapshot } from "../lobbies/types"
import { socket } from "../socket"
import "./gamePage.css"

type Props = {
    snapshot: TableSnapshot,
    gameInfo: GameType | null
}

export default function WaitingScreen({snapshot, gameInfo}: Props) {

    const { data } = authClient.useSession()

    const isHost = data?.user.id === snapshot.hostId

    const canStart = gameInfo && snapshot.players.length >= gameInfo.minPlayers && snapshot.players.length <= gameInfo.maxPlayers


    async function handleStart() {
        socket.timeout(5000).emitWithAck("table:start")
    }


    return (
        <div id="waitingScreen">
            <div>
                <h1>Players</h1>
                {Object.values(snapshot.names).map((p, id) => (<p key={`player${id}`}>{p}</p>))}
            
            </div>
            <button disabled={!isHost || !canStart} onClick={handleStart}>Start</button>
        </div>
    )

}