import { useEffect, useState, useMemo, useRef } from "react";
import Board from "./Board";
import './checkers.css'
import type { CheckersView, Position, Clock, PlayerColor } from "./types"
import { socket } from "../../socket";
import { useLocation, useNavigate, useParams } from "react-router";
import Chatbox from "../Chatbox";
import { type GameType, type TableSnapshot, type ClockEvent, type PlayerId, type GameResult } from "../../lobbies/types";
import WaitingScreen from "../WaitingScreen";
import { authClient } from "../../authClient";
import GameOverModal from "../GameOverModal";

export default function CheckersSite() {

    const {tableId} = useParams()

    const nav = useNavigate()

    const location = useLocation();

    const clockRef = useRef<ReturnType<typeof setInterval> | null>(null)

    const [snapshot, setSnapshot] = useState<TableSnapshot | null>(location.state?.snapshot ?? null)
    const [gameInfo, setGameInfo] = useState<GameType | null>(null)
    const { data: session } = authClient.useSession()


    const [view, setView] = useState<CheckersView | null>(null)
    const [clock, setClock] = useState<Clock | null>(null)
    const [now, setNow] = useState(Date.now())
    
    const [selected, setSelected] = useState<Position | null>(null);

    const [gameOver, setGameOver] = useState<boolean>(false);
    const [gameResult, setGameResult] = useState<GameResult | null>(null);

    const color = view && session && Object.entries(view.players).find(([color, id]) => id === session?.user.id)?.[0] as PlayerColor;
    const enemyColor = color && color === "BLACK" ? "WHITE" : "BLACK"


    useEffect(() => {
        socket.on("table:state", (snap: TableSnapshot) => {
            setSnapshot(snap)
        })

        socket.on("game:state", (view) => {
            if (gameOver) {
                setGameOver(false)
            }
            if (gameResult) {
                setGameResult(null)
            }
            setSelected(null)
            setView(view.view)
        })

        socket.on('game:clock', (c: ClockEvent) => {
            setClock({ ...c, receivedAt: Date.now() })
        });

        socket.on('game:over', ({result}) => {
            console.log(result)
            setGameResult(result)
            setGameOver(true)
        })

        
        clockRef.current = setInterval(() => {
            setNow(Date.now())
            }, 250)

        async function getGameInfo() {
            try {
                const data: GameType[] = await fetch("/games").then(o => o.json())
                const game = data.find(g => g.id === "checkers")
                if (!game) {
                    return
                }
                setGameInfo(game)
            } catch (err) {
                console.log(err)
            }
        }

        socket.timeout(5000).emitWithAck("table:join", { tableId })
        getGameInfo()

        document.body.classList.add('activeCheckers');

        return () => {
            socket.off("table:state")
            socket.off("game:state")
            socket.off("game:clock")
            socket.off("game:over")
            if (clockRef.current) {
                clearInterval(clockRef.current);
            }

            document.body.classList.remove('activeCheckers');
        }

    }, [])
    
    function formatTime(ms: number): string {
        
        const minutes = Math.floor(ms / 60000);
        const seconds = Math.floor((ms % 60000) / 1000);

        return `${minutes}:${String(seconds).padStart(2, '0')}`;
    }

    const remainingMs = (clock: Clock, player: PlayerId, now = Date.now()) => Math.max(0, clock.clocks[player] - (clock.active.includes(player) ? now - clock.receivedAt : 0));

    function handleLeave() {
        socket.timeout(5000).emitWithAck("table:leave")
        nav("/lobbies/checkers")
    }

    return (
        <>
            {
                session && gameOver && gameResult && <GameOverModal result={gameResult} playerId={session.user.id} setGameOver={setGameOver} />
            }
            <button onClick={handleLeave}>{"<-"}</button>
            <div id="gamePage">
                {
                    snapshot?.status === 'lobby' && <WaitingScreen snapshot={snapshot} gameInfo={gameInfo} />
                }
                {
                    snapshot?.status === 'playing' && view && session && (
                        <>
                            <div id="infoBar">
                                <h1>{view.turn} turn</h1>
                                <p>You are {color}</p>
                            </div>
                            <div id="boardView">
                                {clock != null && session && enemyColor && <p className={clock?.active[0] === view.players[enemyColor] ? "activeClock" : "clock"}>{formatTime(remainingMs(clock, view.players[enemyColor], now))}</p>}
                                <Board boardArray={view.board} selected={selected} setSelected={setSelected} multiJumpPiece={view.multiJumpPiece} playerColor={color} />
                                {clock != null && session && color && <p className={clock?.active[0] === view.players[color] ? "activeClock" : "clock"}>{formatTime(remainingMs(clock, view.players[color], now))}</p>}
                            </div>
                        </>
                    )
                }
                <Chatbox />
            </div>
        </>
        
    )
}