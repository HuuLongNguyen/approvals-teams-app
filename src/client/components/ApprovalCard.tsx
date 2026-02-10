import React, { useCallback, useState } from "react";
import {
    Checkmark16Regular,
    Dismiss16Regular,
} from "@fluentui/react-icons";
import type { ApprovalItem } from "../types/approvals";

interface ApprovalCardProps {
    approval: ApprovalItem;
    onView: (approval: ApprovalItem) => void;
    onApprove: (approval: ApprovalItem) => void;
    onReject: (approval: ApprovalItem) => void;
}

/**
 * Renders a single row in the approvals table.
 * Shows title, requestor, status badge, type, date, and action buttons.
 */
export default function ApprovalCard({
    approval,
    onView,
    onApprove,
    onReject,
}: ApprovalCardProps) {
    const [actionInProgress, setActionInProgress] = useState<string | null>(null);

    const formatDate = (dateString: string): string => {
        const date = new Date(dateString);
        const now = new Date();
        const diffMs = now.getTime() - date.getTime();
        const diffDays = Math.floor(diffMs / (1000 * 60 * 60 * 24));

        if (diffDays === 0) {
            const diffHours = Math.floor(diffMs / (1000 * 60 * 60));
            if (diffHours === 0) {
                const diffMins = Math.floor(diffMs / (1000 * 60));
                return `${diffMins}m ago`;
            }
            return `${diffHours}h ago`;
        }
        if (diffDays === 1) return "Yesterday";
        if (diffDays < 7) return `${diffDays}d ago`;

        return date.toLocaleDateString("en-US", {
            month: "short",
            day: "numeric",
            year: date.getFullYear() !== now.getFullYear() ? "numeric" : undefined,
        });
    };

    const getInitials = (name?: string): string => {
        if (!name) return "?";
        return name
            .split(" ")
            .map((n) => n[0])
            .join("")
            .slice(0, 2)
            .toUpperCase();
    };

    const getApprovalTypeLabel = (type: string): string => {
        switch (type) {
            case "basic":
                return "Basic";
            case "basicAwaitAll":
                return "Await All";
            case "custom":
                return "Custom";
            case "customAwaitAll":
                return "Custom All";
            default:
                return type;
        }
    };

    const handleApprove = useCallback(
        async (e: React.MouseEvent) => {
            e.stopPropagation();
            setActionInProgress("approve");
            try {
                await onApprove(approval);
            } finally {
                setActionInProgress(null);
            }
        },
        [approval, onApprove]
    );

    const handleReject = useCallback(
        async (e: React.MouseEvent) => {
            e.stopPropagation();
            setActionInProgress("reject");
            try {
                await onReject(approval);
            } finally {
                setActionInProgress(null);
            }
        },
        [approval, onReject]
    );

    const ownerName = approval.owner?.user?.displayName || "Unknown";
    const canRespond =
        approval.state === "pending" &&
        approval.viewPoint?.isApprover &&
        !approval.viewPoint?.hasResponded;

    return (
        <tr
            onClick={() => onView(approval)}
            id={`approval-row-${approval.id}`}
            role="button"
            tabIndex={0}
            onKeyDown={(e) => {
                if (e.key === "Enter") onView(approval);
            }}
        >
            {/* Request Title + Description */}
            <td>
                <div className="approval-title">{approval.displayName}</div>
                {approval.description && (
                    <div className="approval-desc">{approval.description}</div>
                )}
            </td>

            {/* Requestor */}
            <td>
                <div className="approval-owner">
                    <div className="approval-owner__avatar">
                        {getInitials(ownerName)}
                    </div>
                    <div className="approval-owner__name">{ownerName}</div>
                </div>
            </td>

            {/* Status */}
            <td>
                <span className={`status-badge status-badge--${approval.state}`}>
                    <span className="status-dot" />
                    {approval.state}
                </span>
            </td>

            {/* Type */}
            <td>
                <span style={{ color: "var(--text-secondary)", fontSize: 13 }}>
                    {getApprovalTypeLabel(approval.approvalType)}
                </span>
            </td>

            {/* Created Date */}
            <td>
                <span className="approval-date">{formatDate(approval.createdDateTime)}</span>
            </td>

            {/* Actions */}
            <td>
                {canRespond ? (
                    <div className="actions-cell">
                        <button
                            className="action-btn action-btn--approve"
                            onClick={handleApprove}
                            disabled={actionInProgress !== null}
                            title="Approve"
                            id={`approve-btn-${approval.id}`}
                        >
                            <Checkmark16Regular />
                            {actionInProgress === "approve" ? "..." : "Approve"}
                        </button>
                        <button
                            className="action-btn action-btn--reject"
                            onClick={handleReject}
                            disabled={actionInProgress !== null}
                            title="Reject"
                            id={`reject-btn-${approval.id}`}
                        >
                            <Dismiss16Regular />
                            {actionInProgress === "reject" ? "..." : "Reject"}
                        </button>
                    </div>
                ) : (
                    <span style={{ color: "var(--text-muted)", fontSize: 13 }}>
                        {approval.result || "—"}
                    </span>
                )}
            </td>
        </tr>
    );
}
