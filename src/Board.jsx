import React, { useRef, useState, useLayoutEffect } from "react"
import { colorOf, typeOf, sameSquare } from "./engine.js"

const base = import.meta.env.BASE_URL
const cols = 9
const rows = 10

// Red sits at the bottom, so board row 0 is drawn on the last screen row.
function screenRowOf(row) {
	return 9 - row
}

function xPercent(col) {
	return ((col + 0.5) / cols) * 100
}

function yPercentScreen(screenRow) {
	return ((screenRow + 0.5) / rows) * 100
}

function pieceSrc(piece) {
	let color = "b"
	if (colorOf(piece) === "r") {
		color = "r"
	}
	return `${base}pieces/${color}${typeOf(piece)}.svg`
}

// Build the static board lines, river and palace diagonals as one SVG.
function BoardLines() {
	const lines = []
	for (let screenRow = 0; screenRow <= 9; screenRow++) {
		const y = screenRow + 0.5
		lines.push(<line key={`h${screenRow}`} x1={0.5} y1={y} x2={8.5} y2={y} />)
	}
	for (let col = 0; col <= 8; col++) {
		const x = col + 0.5
		if (col === 0 || col === 8) {
			lines.push(<line key={`v${col}`} x1={x} y1={0.5} x2={x} y2={9.5} />)
		} else {
			lines.push(<line key={`vt${col}`} x1={x} y1={0.5} x2={x} y2={4.5} />)
			lines.push(<line key={`vb${col}`} x1={x} y1={5.5} x2={x} y2={9.5} />)
		}
	}
	const palace = [
		[3.5, 0.5, 5.5, 2.5], [5.5, 0.5, 3.5, 2.5],
		[3.5, 7.5, 5.5, 9.5], [5.5, 7.5, 3.5, 9.5]
	]
	palace.forEach((line, index) => {
		lines.push(<line key={`p${index}`} x1={line[0]} y1={line[1]} x2={line[2]} y2={line[3]} />)
	})
	return (
		<svg className="board-lines" viewBox="0 0 9 10" preserveAspectRatio="none">
			<g stroke="#5a3a1a" strokeWidth={0.04} strokeLinecap="round">{lines}</g>
			<text x={2.2} y={5.2} className="river-text">楚 河</text>
			<text x={5.1} y={5.2} className="river-text">漢 界</text>
		</svg>
	)
}

export default function Board({ board, selected, legalTargets, interactive, lastMove, checkSquare, onSelect, onMove }) {
	const boardRef = useRef(null)
	const [drag, setDrag] = useState(null)
	const [size, setSize] = useState(null)

	// Size the board to the largest 9:10 box that fits its container, on every resize.
	useLayoutEffect(() => {
		const container = boardRef.current.parentElement
		function fit() {
			const width = Math.min(container.clientWidth, (container.clientHeight * cols) / rows)
			setSize({ width, height: (width * rows) / cols })
		}
		fit()
		const observer = new ResizeObserver(fit)
		observer.observe(container)
		return () => observer.disconnect()
	}, [])

	function pointFromEvent(event) {
		const rect = boardRef.current.getBoundingClientRect()
		const relativeX = (event.clientX - rect.left) / rect.width
		const relativeY = (event.clientY - rect.top) / rect.height
		let col = Math.round(relativeX * cols - 0.5)
		let screenRow = Math.round(relativeY * rows - 0.5)
		col = Math.max(0, Math.min(8, col))
		screenRow = Math.max(0, Math.min(9, screenRow))
		return { row: 9 - screenRow, col }
	}

	function isTarget(square) {
		return legalTargets.some((target) => sameSquare(target, square))
	}

	function pieceAt(square) {
		return board[square.row][square.col]
	}

	function handlePointerDown(event) {
		if (interactive) {
			const point = pointFromEvent(event)
			const piece = pieceAt(point)
			if (piece && colorOf(piece) === "r") {
				setDrag({ from: point, x: event.clientX, y: event.clientY, moved: false })
				onSelect(point)
			} else {
				setDrag(null)
			}
		}
	}

	function handlePointerMove(event) {
		if (drag) {
			const movedFar = Math.abs(event.clientX - drag.x) + Math.abs(event.clientY - drag.y) > 6
			setDrag({ ...drag, x: event.clientX, y: event.clientY, moved: drag.moved || movedFar })
		}
	}

	function handlePointerUp(event) {
		if (interactive) {
			const point = pointFromEvent(event)
			if (drag && drag.moved) {
				if (isTarget(point)) {
					onMove(drag.from, point)
				} else {
					onSelect(null)
				}
			} else {
				if (selected && isTarget(point)) {
					onMove(selected, point)
				} else {
					const piece = pieceAt(point)
					if (piece && colorOf(piece) === "r") {
						onSelect(point)
					} else {
						onSelect(null)
					}
				}
			}
		}
		setDrag(null)
	}

	const pieces = []
	for (let row = 0; row <= 9; row++) {
		for (let col = 0; col <= 8; col++) {
			const piece = board[row][col]
			if (piece) {
				const square = { row, col }
				const dragging = drag && drag.moved && sameSquare(drag.from, square)
				let className = "piece"
				if (sameSquare(selected, square)) {
					className += " selected"
				}
				if (sameSquare(checkSquare, square)) {
					className += " in-check"
				}
				if (dragging) {
					className += " dragging"
				}
				pieces.push(
					<img
						key={`${row}-${col}`}
						className={className}
						src={pieceSrc(piece)}
						draggable={false}
						style={{ left: `${xPercent(col)}%`, top: `${yPercentScreen(screenRowOf(row))}%` }}
					/>
				)
			}
		}
	}

	const markers = []
	if (lastMove) {
		for (const square of [lastMove.from, lastMove.to]) {
			markers.push(
				<div
					key={`last-${square.row}-${square.col}`}
					className="last-move"
					style={{ left: `${xPercent(square.col)}%`, top: `${yPercentScreen(screenRowOf(square.row))}%` }}
				/>
			)
		}
	}
	for (const target of legalTargets) {
		const capture = board[target.row][target.col] !== null
		markers.push(
			<div
				key={`dot-${target.row}-${target.col}`}
				className={capture ? "target-ring" : "target-dot"}
				style={{ left: `${xPercent(target.col)}%`, top: `${yPercentScreen(screenRowOf(target.row))}%` }}
			/>
		)
	}

	let floating = null
	if (drag && drag.moved) {
		const rect = boardRef.current && boardRef.current.getBoundingClientRect()
		if (rect) {
			floating = (
				<img
					className="piece floating"
					src={pieceSrc(pieceAt(drag.from))}
					draggable={false}
					style={{ left: `${((drag.x - rect.left) / rect.width) * 100}%`, top: `${((drag.y - rect.top) / rect.height) * 100}%` }}
				/>
			)
		}
	}

	return (
		<div
			className="board"
			ref={boardRef}
			style={size ? { width: `${size.width}px`, height: `${size.height}px` } : { visibility: "hidden" }}
			onPointerDown={handlePointerDown}
			onPointerMove={handlePointerMove}
			onPointerUp={handlePointerUp}
		>
			<BoardLines />
			{markers}
			{pieces}
			{floating}
		</div>
	)
}
