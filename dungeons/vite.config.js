export default { cacheDir: "work/vite", optimizeDeps: { entries: ["index.html"] }, build: { outDir: "work/dist" }, server: { watch: { ignored: ["**/work/**"] } } };
