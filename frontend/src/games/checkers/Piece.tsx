import { useEffect, useState } from "react"
import type { PlayerColor, Position } from "./types"

type PieceProps = {
    position: Position
    piece: {player: PlayerColor, type: 'MAN' | 'KING'}
    selected: Position | null
    setSelected: React.Dispatch<React.SetStateAction<Position | null>>
    playerColor: PlayerColor | undefined
}

export default function Piece({position, piece, selected, setSelected, playerColor}: PieceProps) {

    const [image, setImage] = useState<string>("/checkers/white_piece.png")

    useEffect(() => {
        if (piece.player === "WHITE" && piece.type === "MAN") {
            setImage("/checkers/white_piece.png")
        } else if (piece.player === "BLACK" && piece.type === "MAN") {
            setImage("/checkers/black_piece.png")
        } else if (piece.player === "WHITE" && piece.type === "KING") {
            setImage("/checkers/white_king.png")
        } else if (piece.player === "BLACK" && piece.type === "KING") {
            setImage("/checkers/black_king.png")
        }

    }, [])

    function isSelected(r: number, c: number): boolean {
        return selected !== null && selected.row === r && selected.col === c;
    }

    function selectPiece(): void {
        if (isSelected(position.row, position.col) && playerColor === piece.player) {
            setSelected(null)
            return
        }
        setSelected(position)
    }


    return (
        <img onClick={selectPiece} className={["piece", isSelected(position.row, position.col) && playerColor === piece.player && "selectedPiece" ].join(" ")} src={image} alt="Piece"></img>
    )
}