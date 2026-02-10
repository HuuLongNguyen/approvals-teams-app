// ─────────────────────────────────────────────────────────────
// Graph API Proxy
//
// Proxies frontend requests to the Microsoft Graph beta API.
// The frontend sends requests to /api/graph/*, and this proxy
// forwards them to https://graph.microsoft.com/beta/*.
//
// The Bearer token is passed through from the frontend (which
// received it from the OBO token exchange).
// ─────────────────────────────────────────────────────────────

import { Router, Request, Response } from "express";
import axios, { AxiosError, Method } from "axios";

const router = Router();

const GRAPH_BASE_URL = "https://graph.microsoft.com/beta";

/**
 * Catch-all proxy handler.
 *
 * Maps:
 *   GET  /api/graph/solutions/approval/approvalItems
 *   →    GET  https://graph.microsoft.com/beta/solutions/approval/approvalItems
 *
 *   POST /api/graph/solutions/approval/approvalItems/{id}/responses
 *   →    POST https://graph.microsoft.com/beta/solutions/approval/approvalItems/{id}/responses
 *
 *   GET  /api/graph/me
 *   →    GET  https://graph.microsoft.com/beta/me
 *
 * Forwards: Authorization header, Content-Type, ConsistencyLevel, request body, query params
 */
router.all("/*", async (req: Request, res: Response) => {
    try {
        const authHeader = req.headers.authorization;

        if (!authHeader) {
            return res.status(401).json({
                error: "Missing Authorization header. Please include the Bearer token.",
            });
        }

        // Build the Graph API URL
        // req.params[0] captures everything after /api/graph/
        const graphPath = req.params[0] || "";
        const graphUrl = `${GRAPH_BASE_URL}/${graphPath}`;

        // Build headers to forward
        const headers: Record<string, string> = {
            Authorization: authHeader,
            "Content-Type": "application/json",
        };

        // Forward ConsistencyLevel header if present (needed for $search)
        if (req.headers.consistencylevel) {
            headers.ConsistencyLevel = req.headers.consistencylevel as string;
        }

        console.log(
            `[GraphProxy] ${req.method} ${graphUrl}${Object.keys(req.query).length > 0
                ? `?${new URLSearchParams(req.query as Record<string, string>).toString()}`
                : ""
            }`
        );

        // Execute the proxied request
        const response = await axios({
            method: req.method as Method,
            url: graphUrl,
            headers,
            data: req.body && Object.keys(req.body).length > 0 ? req.body : undefined,
            params: req.query,
            validateStatus: () => true, // Don't throw on non-2xx
        });

        // Forward the Graph API response status and body
        return res.status(response.status).json(response.data);
    } catch (error: any) {
        console.error("[GraphProxy] Proxy error:", error.message);

        if (axios.isAxiosError(error)) {
            const axiosError = error as AxiosError;
            return res.status(axiosError.response?.status || 502).json({
                error: "Graph API proxy request failed",
                details: axiosError.response?.data || axiosError.message,
            });
        }

        return res.status(500).json({
            error: "Internal proxy error",
            message: error.message,
        });
    }
});

export { router as graphProxyRouter };
