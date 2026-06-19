import { mkdirSync, writeFileSync } from "fs"

// Minimal PNG icons are awkward to hand-write, so we ship SVG-based icons by
// rasterizing through a data-driven canvas would need a browser. Instead we
// write simple SVG icons and reference them; PWA accepts png best, so we emit
// a flat-color png via a tiny encoder.

function pngSolid(size, red, green, blue) {
	// Build a minimal truecolor PNG, single solid color. zlib stored blocks.
	const crcTable = []
	for (let n = 0; n < 256; n++) {
		let c = n
		for (let k = 0; k < 8; k++) {
			if (c & 1) {
				c = 0xedb88320 ^ (c >>> 1)
			} else {
				c = c >>> 1
			}
		}
		crcTable[n] = c >>> 0
	}
	function crc32(bytes) {
		let c = 0xffffffff
		for (const byte of bytes) {
			c = crcTable[(c ^ byte) & 0xff] ^ (c >>> 8)
		}
		return (c ^ 0xffffffff) >>> 0
	}
	function chunk(type, data) {
		const typeBytes = [...type].map((char) => char.charCodeAt(0))
		const body = [...typeBytes, ...data]
		const length = data.length
		const lengthBytes = [(length >>> 24) & 255, (length >>> 16) & 255, (length >>> 8) & 255, length & 255]
		const crc = crc32(body)
		const crcBytes = [(crc >>> 24) & 255, (crc >>> 16) & 255, (crc >>> 8) & 255, crc & 255]
		return [...lengthBytes, ...body, ...crcBytes]
	}
	const signature = [137, 80, 78, 71, 13, 10, 26, 10]
	const ihdr = chunk("IHDR", [
		(size >>> 24) & 255, (size >>> 16) & 255, (size >>> 8) & 255, size & 255,
		(size >>> 24) & 255, (size >>> 16) & 255, (size >>> 8) & 255, size & 255,
		8, 2, 0, 0, 0
	])
	const raw = []
	for (let y = 0; y < size; y++) {
		raw.push(0)
		for (let x = 0; x < size; x++) {
			raw.push(red, green, blue)
		}
	}
	const adler = (() => {
		let a = 1
		let b = 0
		for (const byte of raw) {
			a = (a + byte) % 65521
			b = (b + a) % 65521
		}
		return ((b << 16) | a) >>> 0
	})()
	const compressed = [0x78, 0x01]
	let offset = 0
	while (offset < raw.length) {
		const blockLength = Math.min(65535, raw.length - offset)
		const isLast = offset + blockLength >= raw.length ? 1 : 0
		compressed.push(isLast)
		compressed.push(blockLength & 255, (blockLength >>> 8) & 255)
		compressed.push(~blockLength & 255, (~blockLength >>> 8) & 255)
		for (let i = 0; i < blockLength; i++) {
			compressed.push(raw[offset + i])
		}
		offset += blockLength
	}
	compressed.push((adler >>> 24) & 255, (adler >>> 16) & 255, (adler >>> 8) & 255, adler & 255)
	const idat = chunk("IDAT", compressed)
	const iend = chunk("IEND", [])
	return Buffer.from([...signature, ...ihdr, ...idat, ...iend])
}

mkdirSync(new URL("../public/icons/", import.meta.url), { recursive: true })
const dir = new URL("../public/icons/", import.meta.url)
writeFileSync(new URL("pwa-192.png", dir), pngSolid(192, 181, 101, 29))
writeFileSync(new URL("pwa-512.png", dir), pngSolid(512, 181, 101, 29))
writeFileSync(new URL("apple-touch-icon.png", dir), pngSolid(180, 181, 101, 29))
console.log("wrote 3 png icons")
