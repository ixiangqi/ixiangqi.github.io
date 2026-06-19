import React, { useEffect, useRef, useState } from "react"
import Board from "./Board.jsx"
import { startFen, parseFen, legalMoves, makeMove, gameStatus, inCheck, findGeneral, sameSquare } from "./engine.js"
import { chooseMove } from "./ai.js"
import { currentLevel, recordResult, stats } from "./adaptive.js"

function freshEntry() {
	return { state: parseFen(startFen), lastMove: null }
}

export default function App() {
	const [entry, setEntry] = useState(freshEntry)
	const [past, setPast] = useState([])
	const [selected, setSelected] = useState(null)
	const [thinking, setThinking] = useState(false)
	const [level, setLevel] = useState(currentLevel)
	const [score, setScore] = useState(stats)
	const recordedRef = useRef(false)

	const state = entry.state
	const status = gameStatus(state)
	const humanTurn = state.turn === "r" && status === "playing" && thinking === false

	let legalTargets = []
	if (selected) {
		legalTargets = legalMoves(state)
			.filter((move) => sameSquare(move.from, selected))
			.map((move) => move.to)
	}

	let checkSquare = null
	if (status === "playing" && inCheck(state, state.turn)) {
		checkSquare = findGeneral(state.board, state.turn)
	}

	function applyMove(move) {
		setPast((list) => [...list, entry])
		setEntry({ state: makeMove(state, move), lastMove: { from: move.from, to: move.to } })
		setSelected(null)
	}

	function handleMove(from, to) {
		const move = legalMoves(state).find((candidate) => sameSquare(candidate.from, from) && sameSquare(candidate.to, to))
		if (move) {
			applyMove(move)
		}
	}

	// The AI (Black) replies after a short "thinking" pause.
	useEffect(() => {
		let timer = null
		if (state.turn === "b" && status === "playing") {
			setThinking(true)
			timer = setTimeout(() => {
				const move = chooseMove(state, level)
				if (move) {
					setPast((list) => [...list, entry])
					setEntry({ state: makeMove(state, move), lastMove: { from: move.from, to: move.to } })
				}
				setThinking(false)
			}, 550)
		}
		return () => clearTimeout(timer)
	}, [state])

	// Record the result once when a game finishes, then re-pick the level.
	useEffect(() => {
		if (status !== "playing" && recordedRef.current === false) {
			recordedRef.current = true
			let outcome = "loss"
			if (status === "red-wins") {
				outcome = "win"
			}
			const nextLevel = recordResult(outcome)
			setLevel(nextLevel)
			setScore(stats())
		}
	}, [status])

	function newGame() {
		recordedRef.current = false
		setEntry(freshEntry())
		setPast([])
		setSelected(null)
		setThinking(false)
		setLevel(currentLevel())
	}

	function undo() {
		if (humanTurn && past.length >= 2) {
			const target = past[past.length - 2]
			setPast(past.slice(0, past.length - 2))
			setEntry(target)
			setSelected(null)
		}
	}

	const finished = status !== "playing"
	let resultText = ""
	if (status === "red-wins") {
		resultText = "恭喜你赢了！"
	}
	if (status === "black-wins") {
		resultText = "这局输了，再来一局"
	}

	return (
		<div className="app">
			<div className="panel">
				<header className="bar">
					<button className="btn" onClick={newGame}>新局</button>
					<button className="btn" onClick={undo} disabled={humanTurn === false || past.length < 2}>悔棋</button>
					<div className="info">
						<span>难度 {level}</span>
						<span className="score">胜 {score.wins} · 负 {score.losses}</span>
					</div>
				</header>

				<div className="status">
					{thinking ? "电脑思考中…" : (humanTurn ? "请走棋（红方）" : "")}
				</div>
			</div>

			<div className="board-area">
				<Board
					board={state.board}
					selected={selected}
					legalTargets={legalTargets}
					interactive={humanTurn}
					lastMove={entry.lastMove}
					checkSquare={checkSquare}
					onSelect={setSelected}
					onMove={handleMove}
				/>
			</div>

			{finished && (
				<div className="overlay" onClick={newGame}>
					{status === "red-wins" && (
						<div className="confetti">
							{Array.from({ length: 24 }).map((value, index) => (
								<span key={index} style={{ left: `${(index * 4.1) % 100}%`, animationDelay: `${(index % 8) * 0.15}s` }} />
							))}
						</div>
					)}
					<div className="result-card">
						<div className="result-text">{resultText}</div>
						<button className="btn big">再来一局</button>
					</div>
				</div>
			)}
		</div>
	)
}
