// ─────────────────────────────────────────────────────────────
// OBO (On-Behalf-Of) Token Exchange
//
// This module handles the critical SSO → Graph token flow:
// 1. Receives the Teams SSO token from the frontend
// 2. Uses MSAL ConfidentialClientApplication to exchange it
//    via the OBO flow for a Graph-scoped access token
// 3. Returns the Graph token to the frontend
//
// Required environment variables:
//   AZURE_CLIENT_ID      — Azure AD App Registration Client ID
//   AZURE_CLIENT_SECRET  — Azure AD App Registration Client Secret
//   AZURE_TENANT_ID      — Azure AD Tenant ID
// ─────────────────────────────────────────────────────────────

import { Router, Request, Response } from "express";
import {
    ConfidentialClientApplication,
    Configuration,
    OnBehalfOfRequest,
} from "@azure/msal-node";

const router = Router();

// ─── MSAL Configuration ───

const msalConfig: Configuration = {
    auth: {
        clientId: process.env.AZURE_CLIENT_ID || "",
        clientSecret: process.env.AZURE_CLIENT_SECRET || "",
        authority: `https://login.microsoftonline.com/${process.env.AZURE_TENANT_ID || "common"}`,
    },
    system: {
        loggerOptions: {
            loggerCallback: (level, message) => {
                if (level <= 1) console.log("[MSAL]", message);
            },
        },
    },
};

// Validate required env vars
if (!process.env.AZURE_CLIENT_ID || !process.env.AZURE_CLIENT_SECRET) {
    console.warn(
        "⚠️  WARNING: AZURE_CLIENT_ID and/or AZURE_CLIENT_SECRET are not set.\n" +
        "   Token exchange will fail. Set these in your .env file."
    );
}

// Lazy-initialize MSAL client so the server can start without credentials
let _msalClient: ConfidentialClientApplication | null = null;

function getMsalClient(): ConfidentialClientApplication {
    if (!_msalClient) {
        if (!process.env.AZURE_CLIENT_ID || !process.env.AZURE_CLIENT_SECRET) {
            throw new Error(
                "AZURE_CLIENT_ID and AZURE_CLIENT_SECRET must be set in .env to use token exchange."
            );
        }
        _msalClient = new ConfidentialClientApplication(msalConfig);
    }
    return _msalClient;
}

/**
 * The Graph API scopes we need for the Approvals operations.
 *
 * ApprovalSolution.ReadWrite — Create, read, update approvals
 * User.Read                  — Read the current user's profile
 * User.ReadBasic.All         — Search for users (approver picker)
 */
const GRAPH_SCOPES = [
    "https://graph.microsoft.com/ApprovalSolution.ReadWrite",
    "https://graph.microsoft.com/User.Read",
    "https://graph.microsoft.com/User.ReadBasic.All",
];

// ─── Token Exchange Endpoint ───

/**
 * POST /api/auth/token
 *
 * Request Body:
 *   { "ssoToken": "<Teams SSO token>" }
 *
 * Response:
 *   { "accessToken": "<Graph access token>", "expiresOn": "<ISO date>" }
 *
 * This performs the On-Behalf-Of (OBO) flow:
 * 1. Takes the SSO token issued by Teams (audience = your app's client ID)
 * 2. Exchanges it with Azure AD for a new token scoped to Microsoft Graph
 * 3. The new token can then be used to call Graph API endpoints
 *
 * Security notes:
 * - The SSO token's audience must match AZURE_CLIENT_ID
 * - The client secret proves the backend's identity to Azure AD
 * - The OBO flow preserves the user's identity chain (delegated permissions)
 */
router.post("/token", async (req: Request, res: Response) => {
    try {
        const { ssoToken } = req.body;

        if (!ssoToken) {
            return res.status(400).json({
                error: "Missing ssoToken in request body",
            });
        }

        // Build the OBO request
        const oboRequest: OnBehalfOfRequest = {
            oboAssertion: ssoToken,
            scopes: GRAPH_SCOPES,
        };

        // Execute the token exchange
        const result = await getMsalClient().acquireTokenOnBehalfOf(oboRequest);

        if (!result || !result.accessToken) {
            return res.status(500).json({
                error: "Token exchange returned empty result",
            });
        }

        console.log(
            `[Auth] OBO token exchange successful. Expires: ${result.expiresOn?.toISOString()}`
        );

        return res.json({
            accessToken: result.accessToken,
            expiresOn: result.expiresOn?.toISOString() || "",
        });
    } catch (error: any) {
        console.error("[Auth] OBO token exchange failed:", error.message);

        // Handle specific MSAL errors
        if (error.errorCode === "invalid_grant") {
            return res.status(403).json({
                error:
                    "The provided token is invalid or expired. " +
                    "This may also indicate that admin consent has not been granted.",
                errorCode: error.errorCode,
            });
        }

        if (error.errorCode === "interaction_required") {
            return res.status(403).json({
                error:
                    "Additional consent is required. " +
                    "Please ask your IT admin to grant consent for the required permissions.",
                errorCode: error.errorCode,
            });
        }

        return res.status(500).json({
            error: error.message || "Token exchange failed",
            errorCode: error.errorCode || "unknown_error",
        });
    }
});

export { router as tokenRouter };
