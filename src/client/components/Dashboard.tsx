import React, { useEffect, useState, useCallback, useMemo } from "react";
import { Spinner } from "@fluentui/react-components";
import {
    CheckmarkCircle24Regular,
    DismissCircle24Regular,
    Clock24Regular,
    DocumentBulletList24Regular,
    ArrowSync24Regular,
} from "@fluentui/react-icons";
import { ApprovalService } from "../services/approvalService";
import ApprovalCard from "./ApprovalCard";
import type { ApprovalItem, DashboardFilter } from "../types/approvals";

interface DashboardProps {
    service: ApprovalService;
    refreshKey: number;
    onViewApproval: (approval: ApprovalItem) => void;
    onCreateNew: () => void;
    onShowToast: (message: string, type: "success" | "error") => void;
}

/**
 * Main dashboard view displaying approval statistics and a custom table/list
 * of all approval requests (sent + received).
 */
export default function Dashboard({
    service,
    refreshKey,
    onViewApproval,
    onCreateNew,
    onShowToast,
}: DashboardProps) {
    const [approvals, setApprovals] = useState<ApprovalItem[]>([]);
    const [isLoading, setIsLoading] = useState(true);
    const [error, setError] = useState<string | null>(null);
    const [activeFilter, setActiveFilter] = useState<DashboardFilter>("all");
    const [isRefreshing, setIsRefreshing] = useState(false);

    // Fetch approvals
    const fetchApprovals = useCallback(async () => {
        try {
            setError(null);
            const items = await service.listApprovals();
            setApprovals(items);
        } catch (err: any) {
            setError(err.message || "Failed to load approvals");
            onShowToast("Failed to load approvals", "error");
        } finally {
            setIsLoading(false);
            setIsRefreshing(false);
        }
    }, [service, onShowToast]);

    useEffect(() => {
        setIsLoading(true);
        fetchApprovals();
    }, [fetchApprovals, refreshKey]);

    const handleRefresh = useCallback(() => {
        setIsRefreshing(true);
        fetchApprovals();
    }, [fetchApprovals]);

    // ─── Computed Stats ───

    const stats = useMemo(() => {
        const pending = approvals.filter((a) => a.state === "pending").length;
        const completed = approvals.filter((a) => a.state === "completed").length;
        const canceled = approvals.filter((a) => a.state === "canceled").length;
        return { total: approvals.length, pending, completed, canceled };
    }, [approvals]);

    // ─── Filtered List ───

    const filteredApprovals = useMemo(() => {
        switch (activeFilter) {
            case "received":
                return approvals.filter((a) => a.viewPoint?.isApprover);
            case "sent":
                return approvals.filter((a) => a.viewPoint?.isOwner);
            default:
                return approvals;
        }
    }, [approvals, activeFilter]);

    // ─── Handle Quick Actions ───

    const handleQuickApprove = useCallback(
        async (approval: ApprovalItem) => {
            try {
                await service.approveApproval(approval.id);
                onShowToast(`"${approval.displayName}" approved!`, "success");
                fetchApprovals();
            } catch (err: any) {
                onShowToast(err.message || "Failed to approve", "error");
            }
        },
        [service, onShowToast, fetchApprovals]
    );

    const handleQuickReject = useCallback(
        async (approval: ApprovalItem) => {
            try {
                await service.rejectApproval(approval.id);
                onShowToast(`"${approval.displayName}" rejected`, "success");
                fetchApprovals();
            } catch (err: any) {
                onShowToast(err.message || "Failed to reject", "error");
            }
        },
        [service, onShowToast, fetchApprovals]
    );

    // ─── Loading State ───

    if (isLoading) {
        return (
            <div className="loading-container">
                <Spinner size="large" label="Loading approvals..." />
            </div>
        );
    }

    // ─── Error State ───

    if (error) {
        return (
            <div className="error-state">
                <div className="error-state__icon">
                    <DismissCircle24Regular />
                </div>
                <p className="error-state__message">{error}</p>
                <button className="btn-primary" onClick={handleRefresh}>
                    <ArrowSync24Regular />
                    Retry
                </button>
            </div>
        );
    }

    return (
        <div>
            {/* ─── Stats Cards ─── */}
            <div className="stats-bar">
                <div className="stat-card stat-card--total">
                    <div className="stat-card__value">{stats.total}</div>
                    <div className="stat-card__label">Total Requests</div>
                </div>
                <div className="stat-card stat-card--pending">
                    <div className="stat-card__value" style={{ color: "var(--warning)" }}>
                        {stats.pending}
                    </div>
                    <div className="stat-card__label">Pending</div>
                </div>
                <div className="stat-card stat-card--approved">
                    <div className="stat-card__value" style={{ color: "var(--success)" }}>
                        {stats.completed}
                    </div>
                    <div className="stat-card__label">Completed</div>
                </div>
                <div className="stat-card stat-card--rejected">
                    <div className="stat-card__value" style={{ color: "var(--danger)" }}>
                        {stats.canceled}
                    </div>
                    <div className="stat-card__label">Canceled</div>
                </div>
            </div>

            {/* ─── Filter Tabs ─── */}
            <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 8 }}>
                <div className="filter-tabs">
                    <button
                        className={`filter-tab ${activeFilter === "all" ? "filter-tab--active" : ""}`}
                        onClick={() => setActiveFilter("all")}
                        id="filter-all"
                    >
                        All
                        <span className="filter-tab__count">{approvals.length}</span>
                    </button>
                    <button
                        className={`filter-tab ${activeFilter === "received" ? "filter-tab--active" : ""}`}
                        onClick={() => setActiveFilter("received")}
                        id="filter-received"
                    >
                        Received
                        <span className="filter-tab__count">
                            {approvals.filter((a) => a.viewPoint?.isApprover).length}
                        </span>
                    </button>
                    <button
                        className={`filter-tab ${activeFilter === "sent" ? "filter-tab--active" : ""}`}
                        onClick={() => setActiveFilter("sent")}
                        id="filter-sent"
                    >
                        Sent
                        <span className="filter-tab__count">
                            {approvals.filter((a) => a.viewPoint?.isOwner).length}
                        </span>
                    </button>
                </div>

                <button
                    className="btn-secondary"
                    onClick={handleRefresh}
                    disabled={isRefreshing}
                    id="refresh-btn"
                    style={{ padding: "8px 16px" }}
                >
                    <ArrowSync24Regular />
                    {isRefreshing ? "Refreshing..." : "Refresh"}
                </button>
            </div>

            {/* ─── Approvals Table ─── */}
            {filteredApprovals.length === 0 ? (
                <div className="empty-state">
                    <div className="empty-state__icon">
                        <DocumentBulletList24Regular />
                    </div>
                    <h3 className="empty-state__title">No approvals found</h3>
                    <p className="empty-state__desc">
                        {activeFilter === "all"
                            ? "You don't have any approval requests yet. Create one to get started."
                            : `No ${activeFilter} approvals to display.`}
                    </p>
                    <button
                        className="btn-primary"
                        onClick={onCreateNew}
                        style={{ marginTop: 20 }}
                    >
                        Create Your First Approval
                    </button>
                </div>
            ) : (
                <div style={{ borderRadius: "var(--radius-md)", overflow: "hidden", border: "1px solid var(--border-color)" }}>
                    <table className="approvals-table" id="approvals-table">
                        <thead>
                            <tr>
                                <th style={{ width: "35%" }}>Request</th>
                                <th style={{ width: "18%" }}>Requestor</th>
                                <th style={{ width: "12%" }}>Status</th>
                                <th style={{ width: "12%" }}>Type</th>
                                <th style={{ width: "13%" }}>Created</th>
                                <th style={{ width: "10%" }}>Actions</th>
                            </tr>
                        </thead>
                        <tbody>
                            {filteredApprovals.map((approval) => (
                                <ApprovalCard
                                    key={approval.id}
                                    approval={approval}
                                    onView={onViewApproval}
                                    onApprove={handleQuickApprove}
                                    onReject={handleQuickReject}
                                />
                            ))}
                        </tbody>
                    </table>
                </div>
            )}
        </div>
    );
}
