// Distilled Xiangqi rules engine — plain functions, immutable state.
// Board is a 2D array board[row][col]. Row 0 is Red's back rank (bottom of the
// screen); row 9 is Black's back rank (top). Col 0..8 left to right.
// A piece is a single letter: UPPERCASE = Red, lowercase = Black.
// Types: K general, A advisor, B elephant, N horse, R chariot, C cannon, P pawn.

export const startFen = "rnbakabnr/9/1c5c1/p1p1p1p1p/9/9/P1P1P1P1P/1C5C1/9/RNBAKABNR r - - 0 1"

export function colorOf(piece) {
	let color = "b"
	if (piece === piece.toUpperCase()) {
		color = "r"
	}
	return color
}

export function typeOf(piece) {
	return piece.toUpperCase()
}

function inside(row, col) {
	return row >= 0 && row <= 9 && col >= 0 && col <= 8
}

function insidePalace(row, col, color) {
	let result = false
	if (col >= 3 && col <= 5) {
		if (color === "r" && row >= 0 && row <= 2) {
			result = true
		}
		if (color === "b" && row >= 7 && row <= 9) {
			result = true
		}
	}
	return result
}

function onOwnSide(row, color) {
	let result = false
	if (color === "r" && row <= 4) {
		result = true
	}
	if (color === "b" && row >= 5) {
		result = true
	}
	return result
}

export function parseFen(fen) {
	const parts = fen.split(" ")
	const rows = parts[0].split("/")
	const board = []
	for (let row = 0; row <= 9; row++) {
		board.push([null, null, null, null, null, null, null, null, null])
	}
	// FEN lists ranks from top (row 9) down to bottom (row 0).
	for (let index = 0; index < rows.length; index++) {
		const row = 9 - index
		let col = 0
		for (const character of rows[index]) {
			if (character >= "1" && character <= "9") {
				col += Number(character)
			} else {
				board[row][col] = character
				col += 1
			}
		}
	}
	let turn = "r"
	if (parts[1] === "b") {
		turn = "b"
	}
	return { board, turn }
}

export function cloneState(state) {
	const board = state.board.map((row) => row.slice())
	return { board, turn: state.turn }
}

export function findGeneral(board, color) {
	let found = null
	for (let row = 0; row <= 9; row++) {
		for (let col = 0; col <= 8; col++) {
			const piece = board[row][col]
			if (piece && typeOf(piece) === "K" && colorOf(piece) === color) {
				found = { row, col }
			}
		}
	}
	return found
}

// True when the square (targetRow,targetCol) is attacked by side `by`.
// Only pieces that can ever reach a general are checked: R, C, N, P, and the
// enemy general along an open file (flying-general rule).
function isAttacked(board, targetRow, targetCol, by) {
	let attacked = false
	const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]
	for (const step of directions) {
		let row = targetRow + step[0]
		let col = targetCol + step[1]
		let screenSeen = false
		while (inside(row, col)) {
			const piece = board[row][col]
			if (piece) {
				const type = typeOf(piece)
				const enemy = colorOf(piece) === by
				if (screenSeen === false) {
					// First piece on the ray: chariot, or general flying down a file.
					if (enemy && type === "R") {
						attacked = true
					}
					if (enemy && type === "K" && step[1] === 0) {
						attacked = true
					}
					screenSeen = true
				} else {
					// Second piece on the ray: a cannon captures across one screen.
					if (enemy && type === "C") {
						attacked = true
					}
					break
				}
			}
			row += step[0]
			col += step[1]
		}
	}
	// Horse attacks, each with its leg-block square.
	const horseFrom = [
		[2, 1], [2, -1], [-2, 1], [-2, -1],
		[1, 2], [1, -2], [-1, 2], [-1, -2]
	]
	for (const offset of horseFrom) {
		const row = targetRow + offset[0]
		const col = targetCol + offset[1]
		if (inside(row, col)) {
			const piece = board[row][col]
			if (piece && typeOf(piece) === "N" && colorOf(piece) === by) {
				let legRow = row
				let legCol = col
				if (Math.abs(offset[0]) === 2) {
					legRow = row - offset[0] / 2
				} else {
					legCol = col - offset[1] / 2
				}
				if (board[legRow][legCol] === null) {
					attacked = true
				}
			}
		}
	}
	// Pawn attacks. A red pawn pushes up (row+1); a black pawn pushes down.
	if (by === "r") {
		const below = targetRow - 1
		if (inside(below, targetCol) && board[below][targetCol] === "P") {
			attacked = true
		}
		for (const sideCol of [targetCol - 1, targetCol + 1]) {
			if (inside(targetRow, sideCol) && board[targetRow][sideCol] === "P" && targetRow >= 5) {
				attacked = true
			}
		}
	} else {
		const above = targetRow + 1
		if (inside(above, targetCol) && board[above][targetCol] === "p") {
			attacked = true
		}
		for (const sideCol of [targetCol - 1, targetCol + 1]) {
			if (inside(targetRow, sideCol) && board[targetRow][sideCol] === "p" && targetRow <= 4) {
				attacked = true
			}
		}
	}
	return attacked
}

export function inCheck(state, color) {
	const general = findGeneral(state.board, color)
	let result = true
	if (general) {
		let enemy = "b"
		if (color === "b") {
			enemy = "r"
		}
		result = isAttacked(state.board, general.row, general.col, enemy)
	}
	return result
}

function addStep(moves, board, color, fromRow, fromCol, toRow, toCol) {
	if (inside(toRow, toCol)) {
		const target = board[toRow][toCol]
		if (target === null || colorOf(target) !== color) {
			let flags = "n"
			if (target) {
				flags = "c"
			}
			moves.push({
				from: { row: fromRow, col: fromCol },
				to: { row: toRow, col: toCol },
				piece: board[fromRow][fromCol],
				color,
				flags,
				captured: target
			})
		}
	}
}

function slideMoves(moves, board, color, row, col) {
	const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]
	for (const step of directions) {
		let toRow = row + step[0]
		let toCol = col + step[1]
		while (inside(toRow, toCol) && board[toRow][toCol] === null) {
			addStep(moves, board, color, row, col, toRow, toCol)
			toRow += step[0]
			toCol += step[1]
		}
		if (inside(toRow, toCol) && colorOf(board[toRow][toCol]) !== color) {
			addStep(moves, board, color, row, col, toRow, toCol)
		}
	}
}

function cannonMoves(moves, board, color, row, col) {
	const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]
	for (const step of directions) {
		let toRow = row + step[0]
		let toCol = col + step[1]
		while (inside(toRow, toCol) && board[toRow][toCol] === null) {
			addStep(moves, board, color, row, col, toRow, toCol)
			toRow += step[0]
			toCol += step[1]
		}
		// Found a screen; jump it to look for exactly the next piece.
		toRow += step[0]
		toCol += step[1]
		while (inside(toRow, toCol) && board[toRow][toCol] === null) {
			toRow += step[0]
			toCol += step[1]
		}
		if (inside(toRow, toCol) && colorOf(board[toRow][toCol]) !== color) {
			addStep(moves, board, color, row, col, toRow, toCol)
		}
	}
}

function horseMoves(moves, board, color, row, col) {
	const jumps = [
		{ to: [2, 1], leg: [1, 0] }, { to: [2, -1], leg: [1, 0] },
		{ to: [-2, 1], leg: [-1, 0] }, { to: [-2, -1], leg: [-1, 0] },
		{ to: [1, 2], leg: [0, 1] }, { to: [-1, 2], leg: [0, 1] },
		{ to: [1, -2], leg: [0, -1] }, { to: [-1, -2], leg: [0, -1] }
	]
	for (const jump of jumps) {
		const legRow = row + jump.leg[0]
		const legCol = col + jump.leg[1]
		if (inside(legRow, legCol) && board[legRow][legCol] === null) {
			addStep(moves, board, color, row, col, row + jump.to[0], col + jump.to[1])
		}
	}
}

function elephantMoves(moves, board, color, row, col) {
	const diagonals = [[2, 2], [2, -2], [-2, 2], [-2, -2]]
	for (const step of diagonals) {
		const toRow = row + step[0]
		const toCol = col + step[1]
		const eyeRow = row + step[0] / 2
		const eyeCol = col + step[1] / 2
		if (inside(toRow, toCol) && onOwnSide(toRow, color) && board[eyeRow][eyeCol] === null) {
			addStep(moves, board, color, row, col, toRow, toCol)
		}
	}
}

function advisorMoves(moves, board, color, row, col) {
	const diagonals = [[1, 1], [1, -1], [-1, 1], [-1, -1]]
	for (const step of diagonals) {
		const toRow = row + step[0]
		const toCol = col + step[1]
		if (insidePalace(toRow, toCol, color)) {
			addStep(moves, board, color, row, col, toRow, toCol)
		}
	}
}

function generalMoves(moves, board, color, row, col) {
	const directions = [[1, 0], [-1, 0], [0, 1], [0, -1]]
	for (const step of directions) {
		const toRow = row + step[0]
		const toCol = col + step[1]
		if (insidePalace(toRow, toCol, color)) {
			addStep(moves, board, color, row, col, toRow, toCol)
		}
	}
}

function pawnMoves(moves, board, color, row, col) {
	let forward = 1
	if (color === "b") {
		forward = -1
	}
	addStep(moves, board, color, row, col, row + forward, col)
	const crossed = onOwnSide(row, color) === false
	if (crossed) {
		addStep(moves, board, color, row, col, row, col - 1)
		addStep(moves, board, color, row, col, row, col + 1)
	}
}

export function pseudoMoves(state) {
	const moves = []
	const board = state.board
	for (let row = 0; row <= 9; row++) {
		for (let col = 0; col <= 8; col++) {
			const piece = board[row][col]
			if (piece && colorOf(piece) === state.turn) {
				const type = typeOf(piece)
				if (type === "R") {
					slideMoves(moves, board, state.turn, row, col)
				}
				if (type === "C") {
					cannonMoves(moves, board, state.turn, row, col)
				}
				if (type === "N") {
					horseMoves(moves, board, state.turn, row, col)
				}
				if (type === "B") {
					elephantMoves(moves, board, state.turn, row, col)
				}
				if (type === "A") {
					advisorMoves(moves, board, state.turn, row, col)
				}
				if (type === "K") {
					generalMoves(moves, board, state.turn, row, col)
				}
				if (type === "P") {
					pawnMoves(moves, board, state.turn, row, col)
				}
			}
		}
	}
	return moves
}

export function makeMove(state, move) {
	const next = cloneState(state)
	next.board[move.to.row][move.to.col] = next.board[move.from.row][move.from.col]
	next.board[move.from.row][move.from.col] = null
	if (state.turn === "r") {
		next.turn = "b"
	} else {
		next.turn = "r"
	}
	return next
}

export function legalMoves(state) {
	const legal = []
	for (const move of pseudoMoves(state)) {
		const next = makeMove(state, move)
		if (inCheck(next, state.turn) === false) {
			legal.push(move)
		}
	}
	return legal
}

// Result is one of: "playing", "red-wins", "black-wins".
export function gameStatus(state) {
	let status = "playing"
	if (legalMoves(state).length === 0) {
		// Side to move has no move: in Xiangqi this loses (checkmate or stalemate).
		if (state.turn === "r") {
			status = "black-wins"
		} else {
			status = "red-wins"
		}
	}
	return status
}

export function sameSquare(a, b) {
	return a && b && a.row === b.row && a.col === b.col
}
