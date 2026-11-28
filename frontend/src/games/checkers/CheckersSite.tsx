import { useEffect, useState, useMemo, useRef } from "react";
import Board from "./Board";
import './checkers.css'
import type { CheckersView, Position, Clock } from "./types"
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

    // const legalMoves = useMemo(() => selected === null ? [] : getLegalMoves(selected, boardData, false), [selected, boardData]);


    // function isInBounds(row: number, col: number): boolean {
    //     return row >= 0 && col >= 0 && row < 8 && col < 8
    // }

    // function getLegalMoves(p: PieceType, board: BoardType, captured: boolean): Position[] {
    //     const moves: Position[] = []

    //     const cur_row: number = p.position.row
    //     const cur_col: number = p.position.column

    //     const direction: number = p.color === "white" ? -1 : 1

    //     const opponentColor: string = p.color === "white" ? "black" : "white"

    //     if (!captured) {
    //         if (isInBounds(cur_row + direction, cur_col - 1) && board[cur_row + direction][cur_col - 1] === null) {
    //             moves.push({row: cur_row + direction, column: cur_col - 1})
    //         }
                            
    //         if (isInBounds(cur_row + direction, cur_col + 1) && board[cur_row + direction][cur_col + 1] === null) {
    //             moves.push({row: cur_row + direction, column: cur_col + 1})
    //         }
    //     }

    //     if (isInBounds(cur_row + 2 * direction, cur_col - 2) && 
    //         board[cur_row + direction][cur_col - 1] !== null && 
    //         board[cur_row + direction][cur_col - 1]?.color !== opponentColor &&
    //         board[cur_row + 2 * direction][cur_col - 2] === null) {

    //         const newBoard: BoardType = board.map(row => [...row])
    //         const newPos: Position = {row: cur_row + 2 * direction, column: cur_col - 2}
    //         const newPiece: PieceType = {...p, position: newPos}
    //         newBoard[cur_row][cur_col] = null
    //         newBoard[cur_row + direction][cur_col - 1] = null
    //         newBoard[newPos.row][newPos.column] = newPiece

    //         moves.push(newPos)

    //         const positions: Position[] = getLegalMoves(newPiece, newBoard, true)
    //         positions.forEach(n => moves.push(n))
    //     }
                        
    //     if (isInBounds(cur_row + 2 * direction, cur_col + 2) && 
    //         board[cur_row + direction][cur_col + 1] !== null && 
    //         board[cur_row + direction][cur_col + 1]?.color !== opponentColor &&
    //         board[cur_row + 2 * direction][cur_col + 2] === null) {

    //         const newBoard: BoardType = board.map(row => [...row])
    //         const newPos: Position = {row: cur_row + 2 * direction, column: cur_col + 2}
    //         const newPiece: PieceType = {...p, position: newPos}
    //         newBoard[cur_row][cur_col] = null
    //         newBoard[cur_row + direction][cur_col + 1] = null
    //         newBoard[newPos.row][newPos.column] = newPiece

    //         moves.push(newPos)

    //         const positions: Position[] = getLegalMoves(newPiece, newBoard, true)
    //         positions.forEach(n => moves.push(n))
    //     }


    //     return moves

    // }



    // function handleMove(toPosition: Position): void {
        
    //     if (selected === null) {
    //         return
    //     }

    //     if ((toPosition.column + toPosition.row) % 2 === 0) {
    //         return
    //     }

    //     if (boardData[toPosition.row][toPosition.column] !== null) {
    //         return
    //     }

    //     if (!legalMoves.some(n => n.row === toPosition.row && n.column === toPosition.column)) {
    //         return
    //     } 
        

    //     const newBoardData: BoardType = boardData.map(row => [...row])
    //     const movedPiece: PieceType | null = {...selected, position: toPosition}

    //     newBoardData[selected.position.row][selected.position.column] = null
    //     newBoardData[toPosition.row][toPosition.column] = movedPiece

    //     setBoardData(newBoardData)
    //     setSelected(null)



    // }
    
    // useEffect, fetchuje informacje o planszy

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
                    snapshot?.status === 'playing' && view && (
                        <>
                            <div id="infoBar">
                                <h1>{view.turn} turn</h1>
                                <p>You are {Object.entries(view.players).find(([color, id]) => id === session?.user.id)?.[0]}</p>
                            </div>
                            <div id="boardView">
                                {clock != null && session && <p className={clock?.active[0] === view.players.BLACK ? "activeClock" : "clock"}>{formatTime(remainingMs(clock, view.players.BLACK, now))}</p>}
                                <Board boardArray={view.board} selected={selected} setSelected={setSelected} multiJumpPiece={view.multiJumpPiece} />
                                {clock != null && session && <p className={clock?.active[0] === view.players.WHITE ? "activeClock" : "clock"}>{formatTime(remainingMs(clock, view.players.WHITE, now))}</p>}
                            </div>
                        </>
                    )
                }
                <Chatbox />
            </div>
        </>
        
    )
}