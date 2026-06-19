import { mkdirSync, writeFileSync } from "fs"

// Red uses one character set, Black uses another. Key = {color}{Type}.
const red = { K: "帅", A: "仕", B: "相", N: "马", R: "车", C: "炮", P: "兵" }
const black = { K: "将", A: "士", B: "象", N: "马", R: "车", C: "炮", P: "卒" }

function pieceSvg(character, ink) {
	const wood = "#f6dca0"
	const woodEdge = "#caa15c"
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
	<circle cx="50" cy="50" r="47" fill="${wood}" stroke="${woodEdge}" stroke-width="3"/>
	<circle cx="50" cy="50" r="40" fill="none" stroke="${ink}" stroke-width="2.5"/>
	<text x="50" y="50" fill="${ink}" font-family="KaiTi, STKaiti, 'Songti SC', serif" font-size="56" font-weight="bold" text-anchor="middle" dominant-baseline="central">${character}</text>
</svg>
`
}

mkdirSync(new URL("../public/pieces/", import.meta.url), { recursive: true })
const redInk = "#c0392b"
const blackInk = "#1c1c1c"
for (const type of Object.keys(red)) {
	const dir = new URL("../public/pieces/", import.meta.url)
	writeFileSync(new URL(`r${type}.svg`, dir), pieceSvg(red[type], redInk))
	writeFileSync(new URL(`b${type}.svg`, dir), pieceSvg(black[type], blackInk))
}
console.log("wrote 14 piece svgs")
