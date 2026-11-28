import Piece from "./Piece";
import Tile from "./Tile";

import type { Position, PlayerColor, CheckersView } from "./types"

type BoardProps = {
    boardArray: ({player: PlayerColor, type: 'MAN' | 'KING'} | null)[][]
    selected: Position | null
    setSelected: React.Dispatch<React.SetStateAction<Position | null>>
    multiJumpPiece: {row: number, col: number} | null
    // legalMoves: Position[]
}

export default function Board({boardArray, selected, setSelected, multiJumpPiece}: BoardProps) {

    return (
        <div id="board">
            {boardArray.map((row, rowIndex) => row.map((tile, colIndex) => (
                <Tile key={`${rowIndex}x${colIndex}`} position={{row: rowIndex, col: colIndex}} selected={selected} multiJump={multiJumpPiece !== null && multiJumpPiece.row === rowIndex && multiJumpPiece?.col === colIndex} >
                    {tile !== null && <Piece position={{row: rowIndex, col: colIndex}} piece={tile} selected={selected} setSelected={setSelected} />}
                    {/* {tile == null && legalMoves.some(n => n.row === rowIndex && n.column === colIndex)  */}
                    {/* && <p>o</p>} */}
                </Tile>) ))}
        </div>
    )

}