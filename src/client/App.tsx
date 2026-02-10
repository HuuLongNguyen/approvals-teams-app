import React, { useState, useMemo, useCallback } from "react";
import { Spinner } from "@fluentui/react-components";
import { useGraphAuth } from "./hooks/useGraphAuth";
import { ApprovalService } from "./services/approvalService";
import TabLayout from "./components/TabLayout";
import Dashboard from "./components/Dashboard";
import CreateApproval from "./components/CreateApproval";
import ApprovalDetail from "./components/ApprovalDetail";
import type { ApprovalItem } from "./types/approvals";

type View = "dashboard" | "create" | "detail";

export default function App() {
    const auth = useGraphAuth();
    const [currentView, setCurrentView] = useState<View>("dashboard");
    const [selectedApproval, setSelectedApproval] = useState<ApprovalItem | null>(null);
    const [refreshKey, setRefreshKey] = useState(0);
    const [toast, setToast] = useState<{ message: string; type: "success" | "error" } | null>(null);

    // Create the approval service once auth is ready
    const approvalService = useMemo(() => {
        if (auth.graphToken) {
            return new ApprovalService(auth.getToken);
        }
        return null;
    }, [auth.graphToken, auth.getToken]);

    const showToast = useCallback((message: string, type: "success" | "error") => {
        setToast({ message, type });
        setTimeout(() => setToast(null), 4000);
    }, []);

    const handleViewApproval = useCallback((approval: ApprovalItem) => {
        setSelectedApproval(approval);
        setCurrentView("detail");
    }, []);

    const handleBackToDashboard = useCallback(() => {
        setCurrentView("dashboard");
        setSelectedApproval(null);
    }, []);

    const handleCreateSuccess = useCallback(() => {
        showToast("Approval request created successfully!", "success");
        setRefreshKey((k) => k + 1);
        setCurrentView("dashboard");
    }, [showToast]);

    const handleActionComplete = useCallback(
        (action: string) => {
            showToast(`Approval ${action.toLowerCase()}d successfully!`, "success");
            setRefreshKey((k) => k + 1);
            setCurrentView("dashboard");
            setSelectedApproval(null);
        },
        [showToast]
    );

    // ─── Auth Loading / Error States ───

    if (auth.isLoading) {
        return (
            <div className="app-shell">
                <div className="loading-container">
                    <Spinner size="large" label="Signing you in..." />
                    <p style={{ color: "var(--text-muted)", fontSize: 14 }}>
                        Authenticating with Microsoft Teams...
                    </p>
                </div>
            </div>
        );
    }

    if (auth.error) {
        return (
            <div className="app-shell">
                <div className="error-state">
                    <div className="error-state__icon">
                        <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2">
                            <circle cx="12" cy="12" r="10" />
                            <line x1="15" y1="9" x2="9" y2="15" />
                            <line x1="9" y1="9" x2="15" y2="15" />
                        </svg>
                    </div>
                    <p className="error-state__message">{auth.error}</p>
                    <button className="btn-primary" onClick={auth.refreshToken}>
                        Retry Authentication
                    </button>
                </div>
            </div>
        );
    }

    if (!approvalService) {
        return (
            <div className="app-shell">
                <div className="loading-container">
                    <Spinner size="large" label="Initializing..." />
                </div>
            </div>
        );
    }

    // ─── Main Layout ───

    return (
        <div className="app-shell">
            <div className="app-content">
                <TabLayout
                    currentView={currentView}
                    onNavigate={(view) => {
                        setCurrentView(view as View);
                        setSelectedApproval(null);
                    }}
                />

                {currentView === "dashboard" && (
                    <Dashboard
                        service={approvalService}
                        refreshKey={refreshKey}
                        onViewApproval={handleViewApproval}
                        onCreateNew={() => setCurrentView("create")}
                        onShowToast={showToast}
                    />
                )}

                {currentView === "create" && (
                    <CreateApproval
                        service={approvalService}
                        onSuccess={handleCreateSuccess}
                        onCancel={handleBackToDashboard}
                        onShowToast={showToast}
                    />
                )}

                {currentView === "detail" && selectedApproval && (
                    <ApprovalDetail
                        service={approvalService}
                        approval={selectedApproval}
                        onBack={handleBackToDashboard}
                        onActionComplete={handleActionComplete}
                        onShowToast={showToast}
                    />
                )}
            </div>

            {/* Toast Notification */}
            {toast && (
                <div className={`toast toast--${toast.type}`}>
                    {toast.message}
                </div>
            )}
        </div>
    );
}
