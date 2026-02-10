import React from "react";
import {
    CheckmarkCircle24Regular,
    ClipboardTask24Regular,
    Add24Regular,
} from "@fluentui/react-icons";

interface TabLayoutProps {
    currentView: string;
    onNavigate: (view: string) => void;
}

/**
 * Top-level tab navigation for the app.
 * Renders the header with app branding and a nav bar to switch views.
 */
export default function TabLayout({ currentView, onNavigate }: TabLayoutProps) {
    return (
        <>
            {/* ─── App Header ─── */}
            <header className="app-header">
                <div className="app-header__title-group">
                    <div className="app-header__icon">
                        <CheckmarkCircle24Regular />
                    </div>
                    <div>
                        <h1>Custom Approvals</h1>
                        <p className="app-header__subtitle">
                            Manage approval requests across your organization
                        </p>
                    </div>
                </div>
                <div className="app-header__actions">
                    <button
                        className="btn-primary"
                        onClick={() => onNavigate("create")}
                        id="create-approval-btn"
                    >
                        <Add24Regular />
                        New Request
                    </button>
                </div>
            </header>

            {/* ─── Navigation Bar ─── */}
            <nav className="nav-bar">
                <button
                    className={`nav-item ${currentView === "dashboard" ? "nav-item--active" : ""}`}
                    onClick={() => onNavigate("dashboard")}
                    id="nav-dashboard"
                >
                    <ClipboardTask24Regular style={{ marginRight: 6, verticalAlign: "middle" }} />
                    Dashboard
                </button>
                <button
                    className={`nav-item ${currentView === "create" ? "nav-item--active" : ""}`}
                    onClick={() => onNavigate("create")}
                    id="nav-create"
                >
                    <Add24Regular style={{ marginRight: 6, verticalAlign: "middle" }} />
                    Create Request
                </button>
            </nav>
        </>
    );
}
