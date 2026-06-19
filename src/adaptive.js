// Between-game difficulty tracking. We keep the last few results in
// localStorage and steer the level so the human wins roughly 60-70%.

const storageKey = "xiangqi-progress"
const historySize = 6
const minLevel = 1
const maxLevel = 8
const startLevel = 3

function load() {
	let progress = { level: startLevel, results: [], wins: 0, losses: 0 }
	const raw = localStorage.getItem(storageKey)
	if (raw) {
		progress = JSON.parse(raw)
	}
	return progress
}

function save(progress) {
	localStorage.setItem(storageKey, JSON.stringify(progress))
}

export function currentLevel() {
	return load().level
}

export function stats() {
	const progress = load()
	return { wins: progress.wins, losses: progress.losses, level: progress.level }
}

// Record a finished game ("win" or "loss" for the human) and re-pick the level.
export function recordResult(outcome) {
	const progress = load()
	if (outcome === "win") {
		progress.wins += 1
	} else {
		progress.losses += 1
	}
	progress.results.push(outcome)
	while (progress.results.length > historySize) {
		progress.results.shift()
	}
	const recentWins = progress.results.filter((result) => result === "win").length
	const winRate = recentWins / progress.results.length
	if (winRate > 0.7 && progress.level < maxLevel) {
		progress.level += 1
	}
	if (winRate < 0.6 && progress.level > minLevel) {
		progress.level -= 1
	}
	save(progress)
	return progress.level
}

export function resetProgress() {
	save({ level: startLevel, results: [], wins: 0, losses: 0 })
}
