import { mkdirSync, writeFileSync } from "fs"
import { execFileSync } from "child_process"

// The app icon is one xiangqi piece carrying 象, the first character of 象棋 — the same wood
// disc, ink ring and brush character the board pieces use (see make-pieces.mjs), so the
// launcher icon and the pieces on the board are visibly the same object.
//
// It used to be a flat #b5651d square written by a hand-rolled PNG encoder: no glyph, no
// disc, nothing to recognise. Drawing it as SVG and rasterizing with rsvg-convert is both
// shorter and gives a real icon.

const wood = "#f6dca0"
const woodEdge = "#caa15c"
const ink = "#c0392b"
const background = "#b5651d"

// A maskable icon is cropped by the launcher to whatever shape it likes — Huawei rounds it,
// others use a squircle or a circle. Two rules follow: the background must reach every
// corner, and everything that must survive the crop stays inside the centre 80% (radius 40
// of this 100 viewBox). The disc is radius 38 plus a 1.25 half-stroke, so it just fits.
function iconSvg() {
	return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 100 100">
	<rect width="100" height="100" fill="${background}"/>
	<circle cx="50" cy="50" r="38" fill="${wood}" stroke="${woodEdge}" stroke-width="2.5"/>
	<circle cx="50" cy="50" r="32" fill="none" stroke="${ink}" stroke-width="2"/>
	<text x="50" y="50" fill="${ink}" font-family="Kaiti SC, KaiTi, STKaiti, Songti SC, serif" font-size="46" font-weight="bold" text-anchor="middle" dominant-baseline="central">象</text>
</svg>
`
}

const dir = new URL("../public/icons/", import.meta.url)
mkdirSync(dir, { recursive: true })

const svgPath = new URL("icon.svg", dir)
writeFileSync(svgPath, iconSvg())

// rsvg-convert rasterizes the text with the system font, so the PNGs carry the glyph as
// pixels and no phone needs a CJK font to show the icon.
const sizes = [
	{ file: "pwa-192.png", size: 192 },
	{ file: "pwa-512.png", size: 512 },
	{ file: "apple-touch-icon.png", size: 180 },
]
for (const each of sizes) {
	execFileSync("rsvg-convert", [
		"--width", String(each.size),
		"--height", String(each.size),
		"--output", new URL(each.file, dir).pathname,
		svgPath.pathname,
	])
	console.log(`wrote ${each.file} ${each.size}x${each.size}`)
}
console.log("wrote icon.svg + 3 png icons")
