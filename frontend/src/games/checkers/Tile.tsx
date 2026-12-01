import { useState } from "react"
import type { Position } from "./types"
import { socket } from "../../socket"

type TileProps = {
    position: Position
    selected: Position | null
    multiJump: boolean
    canSelect: boolean
    children: React.ReactNode;
}

export default function Tile({position, selected, multiJump, canSelect, children}: TileProps) {

    const [hovered, setHovered] = useState<boolean>(false)

    function isSelected(r: number, c: number): boolean {
        return selected !== null && selected.row === r && selected.col === c;
    }

    function isValidMovePosition(): boolean {
        return selected !== null && (selected.col !== position.col || selected.row !== position.row) && (position.col + position.row) % 2 == 1
    }

    function handleClick(): void {
        if (isValidMovePosition()) {
            socket.timeout(5000).emitWithAck("game:action", {action: { type: 'MOVE', from: selected, to: position }})
        }
    }

    return (
        <div onClick={handleClick} 
            onMouseEnter={() => {
                setHovered(true)
            }} 
            onMouseLeave={() => setHovered(false)} 
            className={["tile", multiJump && "multiJumpPiece", isSelected(position.row, position.col) && canSelect && "selectedTile", isValidMovePosition() && hovered && "highlightedTile" ].join(" ")} 
            style={{backgroundColor: (position.row + position.col) % 2 === 0 ? 'Beige' : 'SaddleBrown'}}>
            {children}
        </div>
    )
}