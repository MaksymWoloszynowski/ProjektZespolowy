import { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router";
import { type GameType, type TableSnapshot } from "./types";
import { socket } from "../socket";
import "./lobbies.css"
import MainHeader from "../mainPages/MainHeader";


export default function LobbiesSite() {

    const {gameId} = useParams()

    const nav = useNavigate()

    const [games, setGames] = useState<TableSnapshot[] | null>(null)
    const [gameInfo, setGameInfo] = useState<GameType | null>(null)

    const [isPrivate, setIsPrivate] = useState<boolean>(false);
    const [timeSeconds, setTimeSeconds] = useState<number>(600)

    useEffect(() => {
        socket.on("table:state", (snapshot) => {
            nav(`/${gameId}/${snapshot.id}`, {
                state: {snapshot}
            })
            
        })
        async function getGames() {
            const tables = await fetch(`/tables/${gameId}`).then(o => o.json())
            const info = await fetch(`/games`).then(o => o.json())
            setGames(tables)
            setGameInfo(info.find((n: GameType) => n.id === gameId))
        }
        getGames()
        
        return () => {
            socket.off("table:state")
        }
    }, [])

    return (
        <>
            <MainHeader />
            <div id="createGame">
                <button onClick={async () => {
                    await socket.timeout(5000).emitWithAck("table:create", {
                        gameId: gameId,
                        settings: {
                            maxPlayers: gameInfo?.maxPlayers,
                            private: isPrivate,
                            timeSeconds: timeSeconds
                        }
                    })
                    }}>Create game</button>
                <input type="checkbox" checked={isPrivate} onChange={(e) => setIsPrivate(e.target.checked)}></input>Private
                <input type="range" min={60} max={3600} step={10} value={timeSeconds} onChange={(e) => setTimeSeconds(Number(e.target.value))}></input>{String(Math.floor(timeSeconds / 60)).padStart(2, "0")}:{String(timeSeconds % 60).padStart(2, "0")}
            </div>
            
            {games !== null && games.map((g, id) => (
                <div key={`${g.id}${id}`} className="selectableGame" style={{backgroundColor: id % 2 === 0 ? "rgb(255, 228, 196)" : "rgb(179, 161, 139)"}} onClick={async () => {
                    const res = await socket.timeout(5000).emitWithAck("table:join", { tableId: g.id })
                    console.log(res)
                }}>
                    <p><b>{g.hostId}</b>'s game</p>
                    <p>{g.players.length}/{g.settings.maxPlayers} players</p>
                    <p>Status: {g.status}</p>
                </div>
                ))}
        
        </>
    )


}