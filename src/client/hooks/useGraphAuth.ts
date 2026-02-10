// ─────────────────────────────────────────────────────────────
// SSO Authentication Hook
// Handles Teams SSO token acquisition and OBO token exchange
// ─────────────────────────────────────────────────────────────

import { useState, useCallback, useEffect, useRef } from "react";
import * as microsoftTeams from "@microsoft/teams-js";
import type { TokenResponse } from "../types/approvals";

interface AuthState {
    /** The Graph-scoped access token (after OBO exchange) */
    graphToken: string | null;
    /** The raw SSO token from Teams client */
    ssoToken: string | null;
    /** Whether authentication is in progress */
    isLoading: boolean;
    /** Any authentication error */
    error: string | null;
    /** Whether Teams SDK has been initialized */
    isInitialized: boolean;
}

interface UseGraphAuthReturn extends AuthState {
    /** Manually trigger token refresh */
    refreshToken: () => Promise<void>;
    /** Get a valid token, refreshing if needed */
    getToken: () => Promise<string>;
}

/**
 * Custom hook that handles the full Teams SSO → OBO → Graph token flow.
 *
 * Flow:
 * 1. Initialize Teams JS SDK
 * 2. Call authentication.getAuthToken() to get SSO token
 * 3. POST to our backend /api/auth/token to exchange via OBO
 * 4. Return the Graph-scoped access token
 */
export function useGraphAuth(): UseGraphAuthReturn {
    const [state, setState] = useState<AuthState>({
        graphToken: null,
        ssoToken: null,
        isLoading: true,
        error: null,
        isInitialized: false,
    });

    const tokenExpiryRef = useRef<Date | null>(null);

    // Initialize Teams SDK
    useEffect(() => {
        const initTeams = async () => {
            try {
                await microsoftTeams.app.initialize();
                setState((prev) => ({ ...prev, isInitialized: true }));
            } catch (err) {
                console.error("Failed to initialize Teams SDK:", err);
                setState((prev) => ({
                    ...prev,
                    error: "Failed to initialize Teams SDK. Are you running inside Teams?",
                    isLoading: false,
                }));
            }
        };
        initTeams();
    }, []);

    // Exchange SSO token for Graph token via backend OBO flow
    const exchangeToken = useCallback(async (ssoToken: string): Promise<string> => {
        const response = await fetch("/api/auth/token", {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
            },
            body: JSON.stringify({ ssoToken }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(
                errorData.error || `Token exchange failed with status ${response.status}`
            );
        }

        const data: TokenResponse = await response.json();
        tokenExpiryRef.current = new Date(data.expiresOn);
        return data.accessToken;
    }, []);

    // Get SSO token from Teams client
    const getSsoToken = useCallback(async (): Promise<string> => {
        try {
            const token = await microsoftTeams.authentication.getAuthToken();
            return token;
        } catch (err: any) {
            // If consent is required, redirect to consent dialog
            if (err.message?.includes("consent") || err.errorCode === "ConsentRequired") {
                throw new Error(
                    "Admin consent is required. Please contact your IT administrator."
                );
            }
            throw new Error(`Failed to get SSO token: ${err.message || err}`);
        }
    }, []);

    // Full auth flow: get SSO → exchange for Graph token
    const authenticate = useCallback(async () => {
        setState((prev) => ({ ...prev, isLoading: true, error: null }));
        try {
            const ssoToken = await getSsoToken();
            const graphToken = await exchangeToken(ssoToken);
            setState((prev) => ({
                ...prev,
                ssoToken,
                graphToken,
                isLoading: false,
                error: null,
            }));
        } catch (err: any) {
            console.error("Authentication failed:", err);
            setState((prev) => ({
                ...prev,
                isLoading: false,
                error: err.message || "Authentication failed",
            }));
        }
    }, [getSsoToken, exchangeToken]);

    // Start auth when Teams SDK is ready
    useEffect(() => {
        if (state.isInitialized) {
            authenticate();
        }
    }, [state.isInitialized, authenticate]);

    // Get a valid token, refreshing if expired
    const getToken = useCallback(async (): Promise<string> => {
        const now = new Date();
        const isExpired =
            !tokenExpiryRef.current || now >= tokenExpiryRef.current;

        if (state.graphToken && !isExpired) {
            return state.graphToken;
        }

        // Token expired or missing, re-authenticate
        const ssoToken = await getSsoToken();
        const graphToken = await exchangeToken(ssoToken);
        setState((prev) => ({
            ...prev,
            ssoToken,
            graphToken,
            error: null,
        }));
        return graphToken;
    }, [state.graphToken, getSsoToken, exchangeToken]);

    return {
        ...state,
        refreshToken: authenticate,
        getToken,
    };
}
