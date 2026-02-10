// ─────────────────────────────────────────────────────────────
// Backend Server — Express API for OBO Token Exchange & Graph Proxy
// ─────────────────────────────────────────────────────────────

import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import { tokenRouter } from "./auth";
import { graphProxyRouter } from "./graphProxy";

dotenv.config();

const app = express();
const PORT = process.env.PORT || 55000;

// ─── Middleware ───
app.use(cors());
app.use(express.json());

// Request logging
app.use((req, _res, next) => {
    console.log(`[${new Date().toISOString()}] ${req.method} ${req.path}`);
    next();
});

// ─── Routes ───

// POST /api/auth/token — Exchange Teams SSO token for Graph token via OBO
app.use("/api/auth", tokenRouter);

// ALL /api/graph/* — Proxy requests to Microsoft Graph API
app.use("/api/graph", graphProxyRouter);

// Health check
app.get("/api/health", (_req, res) => {
    res.json({ status: "ok", timestamp: new Date().toISOString() });
});

// ─── Start Server ───

app.listen(PORT, () => {
    console.log(`\n🚀 Custom Approvals API server running on http://localhost:${PORT}`);
    console.log(`   Auth endpoint:  POST /api/auth/token`);
    console.log(`   Graph proxy:    /api/graph/*`);
    console.log(`   Health check:   GET /api/health\n`);
});

export default app;
