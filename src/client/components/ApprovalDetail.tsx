import React, { useEffect, useState, useCallback } from "react";
import { Spinner } from "@fluentui/react-components";
import {
    ArrowLeft24Regular,
    Checkmark24Regular,
    Dismiss24Regular,
    DismissCircle24Regular,
} from "@fluentui/react-icons";
import { ApprovalService } from "../services/approvalService";
import type { ApprovalItem, ApprovalItemResponse } from "../types/approvals";

interface ApprovalDetailProps {
    service: ApprovalService;
    approval: ApprovalItem;
    onBack: () => void;
    onActionComplete: (action: string) => void;
    onShowToast: (message: string, type: "success" | "error") => void;
}

/**
 * Detail view for a single approval item.
 * Shows full details, approver list, responses, and action buttons.
 */
export default function ApprovalDetail({
    service,
    approval,
    onBack,
    onActionComplete,
    onShowToast,
}: ApprovalDetailProps) {
    const [responses, setResponses] = useState<ApprovalItemResponse[]>([]);
    const [isLoadingResponses, setIsLoadingResponses] = useState(true);
    const [comments, setComments] = useState("");
    const [actionInProgress, setActionInProgress] = useState<string | null>(null);

    // Fetch responses for this approval
    useEffect(() => {
        const fetchResponses = async () => {
            try {
                const data = await service.listResponses(approval.id);
                setResponses(data);
            } catch (err) {
                console.error("Failed to load responses:", err);
            } finally {
                setIsLoadingResponses(false);
            }
        };
        fetchResponses();
    }, [service, approval.id]);

    const handleAction = useCallback(
        async (action: "Approve" | "Reject") => {
            setActionInProgress(action);
            try {
                await service.respondToApproval(approval.id, action, comments);
                onActionComplete(action);
            } catch (err: any) {
                onShowToast(err.message || `Failed to ${action.toLowerCase()}`, "error");
            } finally {
                setActionInProgress(null);
            }
        },
        [service, approval.id, comments, onActionComplete, onShowToast]
    );

    const handleCancel = useCallback(async () => {
        setActionInProgress("Cancel");
        try {
            await service.cancelApproval(approval.id);
            onActionComplete("Cancel");
        } catch (err: any) {
            onShowToast(err.message || "Failed to cancel approval", "error");
        } finally {
            setActionInProgress(null);
        }
    }, [service, approval.id, onActionComplete, onShowToast]);

    const formatDateTime = (dateString: string): string => {
        return new Date(dateString).toLocaleString("en-US", {
            dateStyle: "medium",
            timeStyle: "short",
        });
    };

    const canRespond =
        approval.state === "pending" &&
        approval.viewPoint?.isApprover &&
        !approval.viewPoint?.hasResponded;

    const canCancel =
        approval.viewPoint?.isOwner &&
        approval.allowCancel !== false &&
        approval.state === "pending";

    return (
        <div className="detail-panel" id="approval-detail">
            {/* ─── Header ─── */}
            <div className="detail-panel__header">
                <div>
                    <button
                        className="btn-secondary"
                        onClick={onBack}
                        style={{ marginBottom: 16, padding: "6px 14px", fontSize: 13 }}
                        id="back-to-dashboard-btn"
                    >
                        <ArrowLeft24Regular />
                        Back to Dashboard
                    </button>
                    <h2 style={{ fontSize: 22, fontWeight: 700, marginBottom: 8 }}>
                        {approval.displayName}
                    </h2>
                    {approval.description && (
                        <p style={{ color: "var(--text-secondary)", fontSize: 14, lineHeight: 1.6 }}>
                            {approval.description}
                        </p>
                    )}
                </div>
                <span className={`status-badge status-badge--${approval.state}`}>
                    <span className="status-dot" />
                    {approval.state}
                </span>
            </div>

            {/* ─── Info Row ─── */}
            <div className="detail-panel__info-row">
                <div className="detail-panel__info-item">
                    <span className="detail-panel__info-label">Created</span>
                    <span className="detail-panel__info-value">
                        {formatDateTime(approval.createdDateTime)}
                    </span>
                </div>
                <div className="detail-panel__info-item">
                    <span className="detail-panel__info-label">Approval Type</span>
                    <span className="detail-panel__info-value" style={{ textTransform: "capitalize" }}>
                        {approval.approvalType.replace(/([A-Z])/g, " $1").trim()}
                    </span>
                </div>
                <div className="detail-panel__info-item">
                    <span className="detail-panel__info-label">Requestor</span>
                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginTop: 2 }}>
                        <div
                            className="approval-owner__avatar"
                            style={{ width: 24, height: 24, fontSize: 10 }}
                        >
                            {approval.owner?.user?.displayName
                                ?.split(" ")
                                .map((n) => n[0])
                                .join("")
                                .slice(0, 2) || "?"}
                        </div>
                        <span className="detail-panel__info-value">
                            {approval.owner?.user?.displayName || "Unknown"}
                        </span>
                    </div>
                </div>
                {approval.completedDateTime && (
                    <div className="detail-panel__info-item">
                        <span className="detail-panel__info-label">Completed</span>
                        <span className="detail-panel__info-value">
                            {formatDateTime(approval.completedDateTime)}
                        </span>
                    </div>
                )}
                {approval.result && (
                    <div className="detail-panel__info-item">
                        <span className="detail-panel__info-label">Result</span>
                        <span className="detail-panel__info-value" style={{ fontWeight: 600 }}>
                            {approval.result}
                        </span>
                    </div>
                )}
            </div>

            {/* ─── Approvers Section ─── */}
            <div className="detail-panel__section">
                <h3 className="detail-panel__section-title">Approvers</h3>
                <div style={{ display: "flex", flexWrap: "wrap", gap: 8 }}>
                    {approval.approvers.map((approver, idx) => (
                        <span key={idx} className="approver-chip">
                            <div
                                className="approval-owner__avatar"
                                style={{ width: 24, height: 24, fontSize: 10 }}
                            >
                                {approver.user?.displayName
                                    ?.split(" ")
                                    .map((n) => n[0])
                                    .join("")
                                    .slice(0, 2) ||
                                    approver.group?.displayName?.charAt(0) ||
                                    "?"}
                            </div>
                            {approver.user?.displayName || approver.group?.displayName || "Group"}
                        </span>
                    ))}
                </div>
            </div>

            {/* ─── Responses Section ─── */}
            <div className="detail-panel__section">
                <h3 className="detail-panel__section-title">Responses</h3>
                {isLoadingResponses ? (
                    <Spinner size="small" label="Loading responses..." />
                ) : responses.length === 0 ? (
                    <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
                        No responses yet.
                    </p>
                ) : (
                    <div>
                        {responses.map((resp, idx) => (
                            <div
                                key={idx}
                                className={`response-card response-card--${resp.response?.toLowerCase()}`}
                            >
                                <div
                                    className="approval-owner__avatar"
                                    style={{ width: 28, height: 28, fontSize: 11, flexShrink: 0 }}
                                >
                                    {resp.createdBy?.user?.displayName
                                        ?.split(" ")
                                        .map((n) => n[0])
                                        .join("")
                                        .slice(0, 2) || "?"}
                                </div>
                                <div>
                                    <div style={{ display: "flex", alignItems: "center", gap: 8, marginBottom: 4 }}>
                                        <span style={{ fontWeight: 600, fontSize: 14 }}>
                                            {resp.createdBy?.user?.displayName || "Unknown"}
                                        </span>
                                        <span
                                            className={`status-badge status-badge--${resp.response === "Approve" ? "completed" : "canceled"
                                                }`}
                                            style={{ padding: "2px 8px", fontSize: 11 }}
                                        >
                                            {resp.response}
                                        </span>
                                    </div>
                                    {resp.comments && (
                                        <p style={{ color: "var(--text-secondary)", fontSize: 13 }}>
                                            "{resp.comments}"
                                        </p>
                                    )}
                                    {resp.createdDateTime && (
                                        <span style={{ color: "var(--text-muted)", fontSize: 12 }}>
                                            {formatDateTime(resp.createdDateTime)}
                                        </span>
                                    )}
                                </div>
                            </div>
                        ))}
                    </div>
                )}
            </div>

            {/* ─── Action Buttons ─── */}
            {(canRespond || canCancel) && (
                <div className="detail-panel__actions">
                    {canRespond && (
                        <>
                            {/* Comment Input */}
                            <div className="comment-input-group" style={{ flex: 1 }}>
                                <input
                                    type="text"
                                    placeholder="Add a comment (optional)..."
                                    value={comments}
                                    onChange={(e) => setComments(e.target.value)}
                                    id="response-comment-input"
                                />
                            </div>

                            <button
                                className="action-btn action-btn--approve"
                                onClick={() => handleAction("Approve")}
                                disabled={actionInProgress !== null}
                                id="detail-approve-btn"
                                style={{ padding: "10px 24px", fontSize: 14 }}
                            >
                                {actionInProgress === "Approve" ? (
                                    <Spinner size="tiny" />
                                ) : (
                                    <Checkmark24Regular />
                                )}
                                Approve
                            </button>

                            <button
                                className="action-btn action-btn--reject"
                                onClick={() => handleAction("Reject")}
                                disabled={actionInProgress !== null}
                                id="detail-reject-btn"
                                style={{ padding: "10px 24px", fontSize: 14 }}
                            >
                                {actionInProgress === "Reject" ? (
                                    <Spinner size="tiny" />
                                ) : (
                                    <Dismiss24Regular />
                                )}
                                Reject
                            </button>
                        </>
                    )}

                    {canCancel && (
                        <button
                            className="btn-secondary"
                            onClick={handleCancel}
                            disabled={actionInProgress !== null}
                            id="cancel-approval-btn"
                            style={{ marginLeft: canRespond ? 0 : "auto" }}
                        >
                            {actionInProgress === "Cancel" ? (
                                <Spinner size="tiny" />
                            ) : (
                                <DismissCircle24Regular />
                            )}
                            Cancel Request
                        </button>
                    )}
                </div>
            )}
        </div>
    );
}
