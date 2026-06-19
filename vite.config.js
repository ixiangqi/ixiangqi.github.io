import { defineConfig } from "vite"
import react from "@vitejs/plugin-react"
import { VitePWA } from "vite-plugin-pwa"

export default defineConfig({
	base: "/",
	build: {
		outDir: "docs",
		emptyOutDir: true,
		rollupOptions: {
			output: {
				entryFileNames: "assets/[name].js",
				chunkFileNames: "assets/[name].js",
				assetFileNames: "assets/[name][extname]"
			}
		}
	},
	plugins: [
		react(),
		VitePWA({
			registerType: "autoUpdate",
			scope: "/",
			includeAssets: ["pieces/*.svg", "icons/*.png"],
			manifest: {
				name: "象棋",
				short_name: "象棋",
				start_url: "/",
				scope: "/",
				display: "standalone",
				background_color: "#f0d9a8",
				theme_color: "#b5651d",
				icons: [
					{ src: "icons/pwa-192.png", sizes: "192x192", type: "image/png" },
					{ src: "icons/pwa-512.png", sizes: "512x512", type: "image/png" },
					{ src: "icons/pwa-512.png", sizes: "512x512", type: "image/png", purpose: "any maskable" }
				]
			}
		})
	]
})
