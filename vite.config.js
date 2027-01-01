import { fileURLToPath } from "node:url";
// #rules: where the interface (ui/) gets names, texts and sums from, the game's own rules
export default { cacheDir: "work/vite", resolve: { alias: { "#rules": fileURLToPath(new URL("./ui/rules.js", import.meta.url)) } }, optimizeDeps: { entries: ["index.html", "crypt.html", "deep.html"] }, server: { watch: { ignored: ["**/work/**", "**/tools/**", "**/tests/**"] } }, build: { copyPublicDir: !process.env.CHECK, outDir: "work/dist", rollupOptions: { input: ["index.html", "crypt.html", "deep.html"] } } };
