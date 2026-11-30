import Piece from "./Piece";
import Tile from "./Tile";

import type { Position, PlayerColor, CheckersView } from "./types"

type BoardProps = {
    boardArray: ({player: PlayerColor, type: 'MAN' | 'KING'} | null)[][]
    selected: Position | null
    setSelected: React.Dispatch<React.SetStateAction<Position | null>>
    multiJumpPiece: {row: number, col: number} | null
    playerColor: PlayerColor | null
}

export default function Board({boardArray, selected, setSelected, multiJumpPiece, playerColor}: BoardProps) {

    return (
        <div id="board">
            {playerColor === "WHITE" && boardArray.map((row, rowIndex) => row.map((tile, colIndex) => (
                <Tile key={`${rowIndex}x${colIndex}`} position={{row: rowIndex, col: colIndex}} selected={selected} multiJump={multiJumpPiece !== null && multiJumpPiece.row === rowIndex && multiJumpPiece?.col === colIndex} canSelect={tile?.player === playerColor} >
                    {tile !== null && <Piece position={{row: rowIndex, col: colIndex}} piece={tile} selected={selected} setSelected={setSelected} playerColor={playerColor} />}
                </Tile>) ))}
            {playerColor === "BLACK" && [...boardArray].reverse().map((row, rowIndex) => [...row].reverse().map((tile, colIndex) => (
                <Tile key={`${7-rowIndex}x${7-colIndex}`} position={{row: 7-rowIndex, col: 7-colIndex}} selected={selected} multiJump={multiJumpPiece !== null && multiJumpPiece.row === 7-rowIndex && multiJumpPiece?.col === 7-colIndex} canSelect={tile?.player === playerColor} >
                    {tile !== null && <Piece position={{row: 7-rowIndex, col: 7-colIndex}} piece={tile} selected={selected} setSelected={setSelected} playerColor={playerColor} />}
                </Tile>) ))}
        </div>
    )

}