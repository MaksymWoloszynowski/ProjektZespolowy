import type { PlayerId, ClockEvent } from "../../lobbies/types"

export type Position = {
    row: number,
    col: number
}

export type Clock = ClockEvent & { receivedAt: number };

export type PlayerColor = 'WHITE' | 'BLACK'
export type CheckersView = {
    players: Record<PlayerColor, PlayerId>,
    board: ({player: PlayerColor, type: 'MAN' | 'KING'} | null)[][],
    turn: PlayerColor,
    winner: PlayerColor | null,
    isDraw: boolean,
    multiJumpPiece: {row: number, col: number} | null,
    deadPieces: {row: number, col: number}[]
    drawMoveCount: number,
    positionHistory: Record<string, number>
}