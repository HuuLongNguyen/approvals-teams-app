// ─────────────────────────────────────────────────────────────
// Approval Service — Frontend API Client
// All Microsoft Graph Approvals API calls proxied through backend
// ─────────────────────────────────────────────────────────────

import axios, { AxiosInstance } from "axios";
import type {
    ApprovalItem,
    ApprovalItemResponse,
    ApprovalItemRequest,
    CreateApprovalRequest,
    GraphCollection,
    GraphUser,
} from "../types/approvals";

/**
 * Creates an Axios instance configured with the Graph access token.
 * All calls go through our backend proxy at /api/graph/*
 * which forwards them to https://graph.microsoft.com/beta/*
 */
function createClient(getToken: () => Promise<string>): AxiosInstance {
    const client = axios.create({
        baseURL: "/api/graph",
        headers: {
            "Content-Type": "application/json",
        },
    });

    // Attach bearer token to every request
    client.interceptors.request.use(async (config) => {
        const token = await getToken();
        config.headers.Authorization = `Bearer ${token}`;
        return config;
    });

    // Handle errors globally
    client.interceptors.response.use(
        (response) => response,
        (error) => {
            const message =
                error.response?.data?.error?.message ||
                error.response?.data?.message ||
                error.message ||
                "An unexpected error occurred";
            console.error("[ApprovalService] API Error:", message);
            return Promise.reject(new Error(message));
        }
    );

    return client;
}

/**
 * Approval Service class encapsulating all Graph API interactions.
 *
 * Graph API Endpoints Used (all beta):
 * ─────────────────────────────────────────────────────────────
 * GET    /solutions/approval/approvalItems          → List approvals
 * GET    /solutions/approval/approvalItems/{id}      → Get single approval
 * POST   /solutions/approval/approvalItems          → Create new approval
 * POST   /solutions/approval/approvalItems/{id}/cancel    → Cancel approval
 * GET    /solutions/approval/approvalItems/{id}/responses → List responses
 * POST   /solutions/approval/approvalItems/{id}/responses → Approve/Reject
 * GET    /solutions/approval/approvalItems/{id}/requests  → List requests
 * GET    /me                                         → Current user info
 * GET    /users?$search="..."                        → Search users
 */
export class ApprovalService {
    private client: AxiosInstance;

    constructor(getToken: () => Promise<string>) {
        this.client = createClient(getToken);
    }

    // ───────────── Approval Items ─────────────

    /**
     * List all approval items for the current user.
     * Supports OData filtering for sent/received views.
     *
     * Graph: GET /solutions/approval/approvalItems
     */
    async listApprovals(filter?: string): Promise<ApprovalItem[]> {
        const params: Record<string, string> = {};
        if (filter) {
            params.$filter = filter;
        }
        params.$orderby = "createdDateTime desc";
        params.$top = "50";

        const response = await this.client.get<GraphCollection<ApprovalItem>>(
            "/solutions/approval/approvalItems",
            { params }
        );
        return response.data.value;
    }

    /**
     * List approvals received by the current user (where user is an approver).
     *
     * Graph: GET /solutions/approval/approvalItems?$filter=viewPoint/isApprover eq true
     */
    async listReceivedApprovals(): Promise<ApprovalItem[]> {
        return this.listApprovals("viewPoint/isApprover eq true");
    }

    /**
     * List approvals sent by the current user (where user is the owner).
     *
     * Graph: GET /solutions/approval/approvalItems?$filter=viewPoint/isOwner eq true
     */
    async listSentApprovals(): Promise<ApprovalItem[]> {
        return this.listApprovals("viewPoint/isOwner eq true");
    }

    /**
     * Get a specific approval item by ID.
     *
     * Graph: GET /solutions/approval/approvalItems/{id}
     */
    async getApproval(approvalId: string): Promise<ApprovalItem> {
        const response = await this.client.get<ApprovalItem>(
            `/solutions/approval/approvalItems/${approvalId}`
        );
        return response.data;
    }

    /**
     * Create a new approval request.
     *
     * Graph: POST /solutions/approval/approvalItems
     * Returns 202 Accepted with operation location header.
     */
    async createApproval(request: CreateApprovalRequest): Promise<void> {
        await this.client.post("/solutions/approval/approvalItems", request);
    }

    /**
     * Cancel an existing approval item.
     *
     * Graph: POST /solutions/approval/approvalItems/{id}/cancel
     */
    async cancelApproval(approvalId: string): Promise<void> {
        await this.client.post(
            `/solutions/approval/approvalItems/${approvalId}/cancel`
        );
    }

    // ───────────── Responses (Approve / Reject) ─────────────

    /**
     * Submit an approval response (Approve or Reject).
     *
     * Graph: POST /solutions/approval/approvalItems/{id}/responses
     * Body:  { "response": "Approve"|"Reject", "comments": "..." }
     */
    async respondToApproval(
        approvalId: string,
        response: "Approve" | "Reject",
        comments?: string
    ): Promise<void> {
        await this.client.post(
            `/solutions/approval/approvalItems/${approvalId}/responses`,
            {
                response,
                comments: comments || "",
            }
        );
    }

    /**
     * Convenience: Approve an approval item.
     */
    async approveApproval(approvalId: string, comments?: string): Promise<void> {
        return this.respondToApproval(approvalId, "Approve", comments);
    }

    /**
     * Convenience: Reject an approval item.
     */
    async rejectApproval(approvalId: string, comments?: string): Promise<void> {
        return this.respondToApproval(approvalId, "Reject", comments);
    }

    /**
     * List all responses for an approval item.
     *
     * Graph: GET /solutions/approval/approvalItems/{id}/responses
     */
    async listResponses(approvalId: string): Promise<ApprovalItemResponse[]> {
        const response = await this.client.get<
            GraphCollection<ApprovalItemResponse>
        >(`/solutions/approval/approvalItems/${approvalId}/responses`);
        return response.data.value;
    }

    // ───────────── Requests (Approvers) ─────────────

    /**
     * List all requests (approver assignments) for an approval item.
     *
     * Graph: GET /solutions/approval/approvalItems/{id}/requests
     */
    async listRequests(approvalId: string): Promise<ApprovalItemRequest[]> {
        const response = await this.client.get<
            GraphCollection<ApprovalItemRequest>
        >(`/solutions/approval/approvalItems/${approvalId}/requests`);
        return response.data.value;
    }

    // ───────────── User Operations ─────────────

    /**
     * Get the current user's profile.
     *
     * Graph: GET /me
     */
    async getCurrentUser(): Promise<GraphUser> {
        const response = await this.client.get<GraphUser>("/me");
        return response.data;
    }

    /**
     * Search for users by display name (for approver picker).
     *
     * Graph: GET /users?$search="displayName:{query}"
     */
    async searchUsers(query: string): Promise<GraphUser[]> {
        const response = await this.client.get<GraphCollection<GraphUser>>(
            "/users",
            {
                params: {
                    $search: `"displayName:${query}"`,
                    $top: "10",
                    $select: "id,displayName,mail,userPrincipalName,jobTitle",
                },
                headers: {
                    ConsistencyLevel: "eventual",
                },
            }
        );
        return response.data.value;
    }
}
