// Adaptive Xiangqi AI. The AI always plays Black (top); the human plays Red.
// Strength is shaped two ways so the parents win ~60-70%:
//   1. search depth = difficulty level (1..5)
//   2. mercy + random injection that softens play when the human falls behind.

import { legalMoves, pseudoMoves, makeMove, gameStatus, typeOf, colorOf } from "./engine.js"

const pieceValue = { K: 10000, R: 900, C: 450, N: 400, B: 200, A: 200, P: 100 }
const MATE = 100000

// Positional bonus per piece type, read from Red's point of view (row 0 = Red's
// back rank). Black looks the table up mirrored (row -> 9 - row). Values are
// small next to pieceValue so material still dominates; they teach the AI to
// advance pawns across the river, centralise chariots/cannons/horses, and keep
// the back pieces (general/advisor/elephant) at home. Rows run 0..9, cols 0..8.
const pst = {
	P: [
		[0, 0, 0, 0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0, 0, 0, 0],
		[0, 0, 0, 0, 0, 0, 0, 0, 0],
		[0, 3, 6, 9, 12, 9, 6, 3, 0],
		[10, 15, 20, 25, 30, 25, 20, 15, 10],
		[10, 20, 30, 35, 40, 35, 30, 20, 10],
		[10, 20, 30, 40, 45, 40, 30, 20, 10],
		[0, 10, 20, 30, 35, 30, 20, 10, 0],
		[0, 0, 10, 20, 20, 20, 10, 0, 0]
	],
	N: [
		[0, 2, 4, 4, 2, 4, 4, 2, 0],
		[2, 6, 8, 8, 8, 8, 8, 6, 2],
		[4, 8, 12, 12, 12, 12, 12, 8, 4],
		[4, 10, 14, 16, 16, 16, 14, 10, 4],
		[4, 10, 16, 18, 18, 18, 16, 10, 4],
		[4, 10, 16, 18, 18, 18, 16, 10, 4],
		[4, 10, 14, 16, 16, 16, 14, 10, 4],
		[2, 8, 12, 14, 14, 14, 12, 8, 2],
		[0, 4, 8, 8, 8, 8, 8, 4, 0],
		[0, 2, 4, 4, 2, 4, 4, 2, 0]
	],
	C: [
		[0, 0, 2, 4, 6, 4, 2, 0, 0],
		[2, 2, 2, 4, 4, 4, 2, 2, 2],
		[2, 2, 4, 6, 8, 6, 4, 2, 2],
		[0, 0, 2, 4, 6, 4, 2, 0, 0],
		[0, 0, 2, 4, 6, 4, 2, 0, 0],
		[0, 2, 4, 6, 8, 6, 4, 2, 0],
		[0, 2, 4, 6, 8, 6, 4, 2, 0],
		[2, 2, 4, 6, 8, 6, 4, 2, 2],
		[2, 2, 2, 4, 4, 4, 2, 2, 2],
		[0, 0, 2, 4, 6, 4, 2, 0, 0]
	],
	R: [
		[0, 4, 2, 8, 8, 8, 2, 4, 0],
		[4, 8, 6, 12, 14, 12, 6, 8, 4],
		[2, 6, 4, 10, 12, 10, 4, 6, 2],
		[4, 8, 6, 12, 14, 12, 6, 8, 4],
		[6, 10, 8, 14, 16, 14, 8, 10, 6],
		[8, 12, 10, 16, 18, 16, 10, 12, 8],
		[8, 12, 10, 16, 18, 16, 10, 12, 8],
		[6, 10, 8, 14, 16, 14, 8, 10, 6],
		[4, 8, 6, 12, 14, 12, 6, 8, 4],
		[0, 4, 2, 8, 8, 8, 2, 4, 0]
	]
}

// Positional bonus for a piece, mirrored for Black. Types without a table
// (general, advisor, elephant) get 0 — they are meant to stay home.
function positional(type, color, row, col) {
	const table = pst[type]
	let value = 0
	if (table) {
		let lookupRow = row
		if (color === "b") {
			lookupRow = 9 - row
		}
		value = table[lookupRow][col]
	}
	return value
}

// Sum of non-general material for one color.
function material(board, color) {
	let total = 0
	for (const row of board) {
		for (const piece of row) {
			if (piece && colorOf(piece) === color) {
				const type = typeOf(piece)
				if (type !== "K") {
					total += pieceValue[type]
				}
			}
		}
	}
	return total
}

// Board score from Red's point of view (positive favours Red, the human).
function evaluate(state) {
	let score = 0
	const board = state.board
	for (let row = 0; row <= 9; row++) {
		for (let col = 0; col <= 8; col++) {
			const piece = board[row][col]
			if (piece) {
				const type = typeOf(piece)
				const color = colorOf(piece)
				const value = pieceValue[type] + positional(type, color, row, col)
				if (color === "r") {
					score += value
				} else {
					score -= value
				}
			}
		}
	}
	return score
}

function captureScore(move) {
	let value = 0
	if (move.captured) {
		value = pieceValue[typeOf(move.captured)]
	}
	return value
}

// How much a move improves its own piece's square (Black mirrored inside
// positional). Used as the tie-breaker for quiet moves.
function positionalGain(move) {
	const type = typeOf(move.piece)
	return positional(type, move.color, move.to.row, move.to.col) - positional(type, move.color, move.from.row, move.from.col)
}

// Short string identifying a move by its from/to squares.
function moveKey(move) {
	return move.from.row + "," + move.from.col + "-" + move.to.row + "," + move.to.col
}

// History is keyed by piece type plus its destination square: quiet moves that
// caused cut-offs elsewhere are tried earlier here too.
function historyKey(move) {
	return typeOf(move.piece) + move.to.row + move.to.col
}

// Ordering key for alpha-beta. Best-first priority:
//   1. the transposition table's stored best move for this position
//   2. captures, sorted by the value grabbed (most-valuable victim first)
//   3. killer moves — quiet moves that caused a cut-off at the same ply
//   4. remaining quiet moves, by history score then positional gain
// Good ordering lets alpha-beta prune hard even in the opening, where there are
// no captures to sort on.
function orderScore(move, ply, ttKey) {
	let score = 0
	if (ttKey && moveKey(move) === ttKey) {
		score = 2000000000
	} else if (move.captured) {
		score = 1000000 + captureScore(move) * 16 + positionalGain(move)
	} else {
		const killerList = killers[ply]
		let isKiller = false
		if (killerList && (moveKey(move) === killerList[0] || moveKey(move) === killerList[1])) {
			isKiller = true
		}
		if (isKiller) {
			score = 500000
		} else {
			let historyScore = 0
			if (history[historyKey(move)]) {
				historyScore = history[historyKey(move)]
			}
			score = historyScore + positionalGain(move)
		}
	}
	return score
}

// Remember a quiet move that produced a beta cut-off so it is tried first at the
// same ply in sibling positions. Two slots per ply, newest kept.
function recordKiller(ply, move) {
	if (killers[ply] === undefined) {
		killers[ply] = [null, null]
	}
	const key = moveKey(move)
	if (killers[ply][0] !== key) {
		killers[ply][1] = killers[ply][0]
		killers[ply][0] = key
	}
}

// Reward a quiet move that caused a cut-off, weighted by how deep the cut-off
// was (deeper cut-offs are more valuable signals).
function recordHistory(move, depth) {
	const key = historyKey(move)
	let value = 0
	if (history[key]) {
		value = history[key]
	}
	history[key] = value + depth * depth
}

// Board fingerprint for the transposition table: every square (piece letter or
// ".") plus whose turn it is.
function boardKey(state) {
	let key = ""
	for (const row of state.board) {
		for (const cell of row) {
			if (cell) {
				key += cell
			} else {
				key += "."
			}
		}
	}
	return key + state.turn
}

// At a leaf we don't stop on a noisy position: we keep searching CAPTURES only
// until things are quiet. This is what stops the AI hanging pieces and trading
// into bad exchanges (the "horizon effect"). stand-pat = the static eval acts
// as a floor: the side to move can always decline to capture.
function quiescence(state, alpha, beta) {
	const moves = pseudoMoves(state)
	let canTakeGeneral = false
	for (const move of moves) {
		if (move.captured && typeOf(move.captured) === "K") {
			canTakeGeneral = true
		}
	}
	let best = 0
	if (canTakeGeneral) {
		best = MATE
	} else {
		let standPat = evaluate(state)
		if (state.turn === "b") {
			standPat = -standPat
		}
		best = standPat
		if (best > alpha) {
			alpha = best
		}
		if (alpha < beta) {
			const captures = moves.filter((move) => move.captured)
			captures.sort((first, second) => captureScore(second) - captureScore(first))
			for (const move of captures) {
				const score = -quiescence(makeMove(state, move), -beta, -alpha)
				if (score > best) {
					best = score
				}
				if (score > alpha) {
					alpha = score
				}
				if (alpha >= beta) {
					break
				}
			}
		}
	}
	return best
}

// Set by chooseMove for each turn: once Date.now() passes this, the search
// stops going deeper and the unfinished deepening iteration is thrown away.
let deadline = Infinity

// Reset at the start of each move's search (in searchRoot). The transposition
// table lets the deepening passes reuse work from earlier, shallower passes —
// the main reason the AI now searches far deeper in the same time budget.
let transTable = new Map()
let killers = []
let history = {}

// Negamax with alpha-beta over PSEUDO-legal moves. We skip the costly
// leave-your-king-in-check filtering: instead, being able to capture the enemy
// general counts as a win, so any move that exposes your own general is
// refuted one ply later. A transposition table caches each position's result
// and best move, and moves are ordered best-first so alpha-beta prunes hard.
// `ply` is the distance from the root, used to index killer moves.
function negamax(state, depth, alpha, beta, ply) {
	let best = 0
	if (Date.now() > deadline) {
		// Out of time: hand back a quick static estimate. This iteration's
		// result is discarded by chooseMove, so the value only needs to unwind.
		let signed = evaluate(state)
		if (state.turn === "b") {
			signed = -signed
		}
		best = signed
	} else {
		const moves = pseudoMoves(state)
		let canTakeGeneral = false
		for (const move of moves) {
			if (move.captured && typeOf(move.captured) === "K") {
				canTakeGeneral = true
			}
		}
		if (canTakeGeneral) {
			best = MATE + depth
		} else if (depth === 0) {
			best = quiescence(state, alpha, beta)
		} else {
			const key = boardKey(state)
			const entry = transTable.get(key)
			let ttKey = null
			let usable = false
			if (entry) {
				ttKey = entry.bestKey
				if (entry.depth >= depth) {
					if (entry.flag === "exact") {
						usable = true
					} else if (entry.flag === "lower" && entry.value >= beta) {
						usable = true
					} else if (entry.flag === "upper" && entry.value <= alpha) {
						usable = true
					}
				}
			}
			if (usable) {
				best = entry.value
			} else {
				const originalAlpha = alpha
				moves.sort((first, second) => orderScore(second, ply, ttKey) - orderScore(first, ply, ttKey))
				best = -MATE * 2
				let bestKey = null
				let cutoff = false
				for (const move of moves) {
					if (cutoff === false) {
						const score = -negamax(makeMove(state, move), depth - 1, -beta, -alpha, ply + 1)
						if (score > best) {
							best = score
							bestKey = moveKey(move)
						}
						if (score > alpha) {
							alpha = score
						}
						if (alpha >= beta) {
							if (move.captured === null) {
								recordKiller(ply, move)
								recordHistory(move, depth)
							}
							cutoff = true
						}
					}
				}
				let flag = "exact"
				if (best <= originalAlpha) {
					flag = "upper"
				} else if (best >= beta) {
					flag = "lower"
				}
				transTable.set(key, { depth, value: best, flag, bestKey })
			}
		}
	}
	return best
}

const randomChance = { 1: 0.35, 2: 0.15, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 }

function pickRandom(list) {
	return list[Math.floor(Math.random() * list.length)]
}

// A move is a "key capture" when the AI grabs a Red chariot, cannon or horse.
function capturesKeyPiece(move) {
	let key = false
	if (move.flags === "c") {
		const type = typeOf(move.captured)
		if (type === "R" || type === "C" || type === "N") {
			key = true
		}
	}
	return key
}

// True when this Black move immediately checkmates Red.
function isFinishingMove(state, move) {
	return gameStatus(makeMove(state, move)) === "black-wins"
}

// How long the search may run and how deep it may go, per level. The time
// budget is the real cap (the opening branches too wide for a fixed depth);
// iterative deepening keeps the best move from the last finished depth.
const timeBudget = { 1: 80, 2: 200, 3: 450, 4: 700, 5: 1000, 6: 1300, 7: 1800, 8: 2500 }
const searchDepthCap = { 1: 1, 2: 2, 3: 4, 4: 6, 5: 8, 6: 10, 7: 12, 8: 14 }

// Score every root move by iterative deepening: search depth 1, then 2, then 3…
// reordering so the previous best is tried first each pass. Each finished pass
// replaces the scores; a pass cut short by the deadline is discarded. Returns
// the moves sorted best-first.
function searchRoot(state, moves, level) {
	deadline = Date.now() + timeBudget[level]
	transTable = new Map()
	killers = []
	history = {}
	let scored = moves.map((move) => ({ move, value: 0 }))
	for (let depth = 1; depth <= searchDepthCap[level]; depth++) {
		const pass = []
		let finished = true
		for (const entry of scored) {
			if (Date.now() > deadline) {
				finished = false
			} else {
				const value = -negamax(makeMove(state, entry.move), depth - 1, -MATE * 2, MATE * 2, 1)
				pass.push({ move: entry.move, value })
			}
		}
		if (finished) {
			pass.sort((first, second) => second.value - first.value)
			scored = pass
		}
	}
	deadline = Infinity
	return scored
}

// Choose Black's move. `level` is 1..5. The AI reads the live material balance
// every turn so it eases up the moment the human falls behind ("on the way").
export function chooseMove(state, level) {
	const moves = legalMoves(state)
	let chosen = null
	if (moves.length > 0) {
		const lead = material(state.board, "b") - material(state.board, "r")
		const humanBehind = lead > 250

		if (Math.random() < randomChance[level]) {
			// Low-level random move — keeps easy games loose and unpredictable.
			chosen = pickRandom(moves)
		} else {
			const scored = searchRoot(state, moves, level)

			let candidates = scored
			// Easy levels: prefer not to snatch the human's strong pieces.
			if (level <= 2) {
				const gentle = candidates.filter((entry) => capturesKeyPiece(entry.move) === false)
				if (gentle.length > 0) {
					candidates = gentle
				}
			}
			if (humanBehind) {
				// Mercy: don't deliver the finishing blow, keep things quiet,
				// and deliberately choose a weaker move so the parent recovers.
				const notMate = candidates.filter((entry) => isFinishingMove(state, entry.move) === false)
				if (notMate.length > 0) {
					candidates = notMate
				}
				const quiet = candidates.filter((entry) => entry.move.flags === "n")
				if (quiet.length > 0) {
					candidates = quiet
				}
				// Pick from the weaker half of the remaining moves.
				const weakStart = Math.floor(candidates.length / 2)
				chosen = pickRandom(candidates.slice(weakStart)).move
			} else {
				// Normal play: pick randomly among the near-best for variety. The
				// window is tight so genuine ties get variety but a purposeful
				// developing move is never lumped in with a passive shuffle.
				const bestValue = candidates[0].value
				const topMoves = candidates.filter((entry) => entry.value >= bestValue - 8)
				chosen = pickRandom(topMoves).move
			}
		}
	}
	return chosen
}

// Exposed for the UI so it can show who is ahead and trigger celebrations.
export function materialLead(state) {
	return material(state.board, "r") - material(state.board, "b")
}
