// ─────────────────────────────────────────────────────────────
// TypeScript interfaces for the Microsoft Graph Approvals API
// Based on: https://learn.microsoft.com/en-us/graph/api/resources/approvalitem
// ─────────────────────────────────────────────────────────────

/** Approval types supported by the Graph API */
export type ApprovalType = "basic" | "basicAwaitAll" | "custom" | "customAwaitAll";

/** Possible states of an approval item */
export type ApprovalState = "canceled" | "created" | "pending" | "completed";

/** Identity reference within the approval system */
export interface ApprovalIdentity {
    id: string;
    displayName?: string;
}

/** Identity set that can reference either a user or a group */
export interface ApprovalIdentitySet {
    user?: ApprovalIdentity;
    group?: ApprovalIdentity;
}

/** Viewpoint data showing the current user's role/status regarding the approval */
export interface ApprovalItemViewPoint {
    /** Whether the current user is an approver */
    isApprover?: boolean;
    /** Whether the current user is the owner/requestor */
    isOwner?: boolean;
    /** Whether the current user has already responded */
    hasResponded?: boolean;
}

/**
 * Represents a single approval item from Microsoft Graph
 * GET /solutions/approval/approvalItems/{id}
 */
export interface ApprovalItem {
    id: string;
    displayName: string;
    description?: string;
    allowEmailNotification?: boolean;
    approvalType: ApprovalType;
    responsePrompts?: string[];
    approvers: ApprovalIdentitySet[];
    state: ApprovalState;
    allowCancel?: boolean;
    createdDateTime: string;
    completedDateTime?: string;
    viewPoint?: ApprovalItemViewPoint;
    owner?: ApprovalIdentitySet;
    result?: string;
}

/**
 * Request body for creating a new approval item
 * POST /solutions/approval/approvalItems
 */
export interface CreateApprovalRequest {
    displayName: string;
    description?: string;
    approvalType: ApprovalType;
    approvers: ApprovalIdentitySet[];
    allowEmailNotification?: boolean;
    responsePrompts?: string[];
}

/**
 * Represents a response to an approval item (approve/reject)
 * POST /solutions/approval/approvalItems/{id}/responses
 */
export interface ApprovalItemResponse {
    id?: string;
    response: string; // "Approve" | "Reject" or custom
    comments?: string;
    createdBy?: ApprovalIdentitySet;
    createdDateTime?: string;
}

/**
 * Represents an approval request (who was asked to approve)
 * GET /solutions/approval/approvalItems/{id}/requests
 */
export interface ApprovalItemRequest {
    id?: string;
    approver?: ApprovalIdentitySet;
    isReassigned?: boolean;
    status?: string;
}

/** OData collection response wrapper */
export interface GraphCollection<T> {
    "@odata.context"?: string;
    "@odata.nextLink"?: string;
    "@odata.count"?: number;
    value: T[];
}

/** Token exchange response from our backend */
export interface TokenResponse {
    accessToken: string;
    expiresOn: string;
}

/** User info from Graph /me endpoint */
export interface GraphUser {
    id: string;
    displayName: string;
    mail?: string;
    userPrincipalName: string;
    jobTitle?: string;
}

/** Filter/tab options for the dashboard */
export type DashboardFilter = "received" | "sent" | "all";

/** Status badge color mapping */
export const STATE_COLORS: Record<ApprovalState, string> = {
    pending: "#F7A93B",
    created: "#5B5FC7",
    completed: "#13A10E",
    canceled: "#C4314B",
};
