import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
import basicSsl from "@vitejs/plugin-basic-ssl";
import path from "path";

export default defineConfig({
    plugins: [react(), basicSsl()],
    resolve: {
        alias: {
            "@": path.resolve(__dirname, "./src/client"),
        },
    },
    root: ".",
    publicDir: "public",
    server: {
        port: 53000,
        proxy: {
            "/api": {
                target: "http://localhost:55000",
                changeOrigin: true,
            },
        },
    },
    build: {
        outDir: "dist/client",
        sourcemap: true,
    },
});
