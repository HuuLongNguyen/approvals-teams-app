import React, { useState, useCallback, useRef, useEffect } from "react";
import { Spinner } from "@fluentui/react-components";
import {
    Send24Regular,
    Dismiss16Regular,
    PersonSearch24Regular,
} from "@fluentui/react-icons";
import { ApprovalService } from "../services/approvalService";
import type {
    ApprovalType,
    ApprovalIdentitySet,
    GraphUser,
} from "../types/approvals";

interface CreateApprovalProps {
    service: ApprovalService;
    onSuccess: () => void;
    onCancel: () => void;
    onShowToast: (message: string, type: "success" | "error") => void;
}

/**
 * Form to create a new Approval request via the Graph API.
 * POST /solutions/approval/approvalItems
 */
export default function CreateApproval({
    service,
    onSuccess,
    onCancel,
    onShowToast,
}: CreateApprovalProps) {
    const [displayName, setDisplayName] = useState("");
    const [description, setDescription] = useState("");
    const [approvalType, setApprovalType] = useState<ApprovalType>("basic");
    const [allowEmail, setAllowEmail] = useState(true);
    const [approvers, setApprovers] = useState<ApprovalIdentitySet[]>([]);
    const [isSubmitting, setIsSubmitting] = useState(false);

    // Approver search
    const [searchQuery, setSearchQuery] = useState("");
    const [searchResults, setSearchResults] = useState<GraphUser[]>([]);
    const [isSearching, setIsSearching] = useState(false);
    const [showDropdown, setShowDropdown] = useState(false);
    const searchRef = useRef<HTMLDivElement>(null);
    const searchTimeout = useRef<ReturnType<typeof setTimeout>>();

    // Close dropdown on outside click
    useEffect(() => {
        const handleClickOutside = (e: MouseEvent) => {
            if (searchRef.current && !searchRef.current.contains(e.target as Node)) {
                setShowDropdown(false);
            }
        };
        document.addEventListener("mousedown", handleClickOutside);
        return () => document.removeEventListener("mousedown", handleClickOutside);
    }, []);

    // Debounced user search
    const handleSearchChange = useCallback(
        (value: string) => {
            setSearchQuery(value);
            if (searchTimeout.current) clearTimeout(searchTimeout.current);

            if (value.length < 2) {
                setSearchResults([]);
                setShowDropdown(false);
                return;
            }

            searchTimeout.current = setTimeout(async () => {
                setIsSearching(true);
                try {
                    const users = await service.searchUsers(value);
                    // Filter out already-added approvers
                    const existingIds = new Set(approvers.map((a) => a.user?.id));
                    setSearchResults(users.filter((u) => !existingIds.has(u.id)));
                    setShowDropdown(true);
                } catch {
                    setSearchResults([]);
                } finally {
                    setIsSearching(false);
                }
            }, 350);
        },
        [service, approvers]
    );

    const addApprover = useCallback((user: GraphUser) => {
        setApprovers((prev) => [
            ...prev,
            {
                user: {
                    id: user.id,
                    displayName: user.displayName,
                },
            },
        ]);
        setSearchQuery("");
        setSearchResults([]);
        setShowDropdown(false);
    }, []);

    const removeApprover = useCallback((userId: string) => {
        setApprovers((prev) => prev.filter((a) => a.user?.id !== userId));
    }, []);

    const handleSubmit = useCallback(
        async (e: React.FormEvent) => {
            e.preventDefault();

            if (!displayName.trim()) {
                onShowToast("Please enter a title for the approval", "error");
                return;
            }
            if (approvers.length === 0) {
                onShowToast("Please add at least one approver", "error");
                return;
            }

            setIsSubmitting(true);
            try {
                await service.createApproval({
                    displayName: displayName.trim(),
                    description: description.trim() || undefined,
                    approvalType,
                    approvers,
                    allowEmailNotification: allowEmail,
                });
                onSuccess();
            } catch (err: any) {
                onShowToast(err.message || "Failed to create approval", "error");
            } finally {
                setIsSubmitting(false);
            }
        },
        [displayName, description, approvalType, approvers, allowEmail, service, onSuccess, onShowToast]
    );

    return (
        <div className="create-form" id="create-approval-form">
            <div className="create-form__header">
                <h2 className="create-form__title">Create New Approval</h2>
                <p className="create-form__subtitle">
                    Submit a new approval request to one or more colleagues for review.
                </p>
            </div>

            <form onSubmit={handleSubmit}>
                {/* Title */}
                <div className="form-group">
                    <label htmlFor="approval-title">Title *</label>
                    <input
                        id="approval-title"
                        type="text"
                        placeholder="e.g., Budget Approval for Q3"
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        required
                        maxLength={200}
                    />
                </div>

                {/* Description */}
                <div className="form-group">
                    <label htmlFor="approval-description">Description</label>
                    <textarea
                        id="approval-description"
                        placeholder="Provide details about what you need approved..."
                        value={description}
                        onChange={(e) => setDescription(e.target.value)}
                        maxLength={2000}
                    />
                </div>

                {/* Approval Type */}
                <div className="form-group">
                    <label htmlFor="approval-type">Approval Type</label>
                    <select
                        id="approval-type"
                        value={approvalType}
                        onChange={(e) => setApprovalType(e.target.value as ApprovalType)}
                    >
                        <option value="basic">Basic — First responder decides</option>
                        <option value="basicAwaitAll">
                            Basic (Await All) — All approvers must respond
                        </option>
                        <option value="custom">Custom — Custom response prompts</option>
                        <option value="customAwaitAll">
                            Custom (Await All) — Custom prompts, all must respond
                        </option>
                    </select>
                </div>

                {/* Approver Search */}
                <div className="form-group">
                    <label>Approvers *</label>
                    <div ref={searchRef} style={{ position: "relative" }}>
                        <div style={{ position: "relative" }}>
                            <input
                                type="text"
                                placeholder="Search for people to add as approvers..."
                                value={searchQuery}
                                onChange={(e) => handleSearchChange(e.target.value)}
                                id="approver-search"
                                autoComplete="off"
                                style={{ paddingLeft: 40 }}
                            />
                            <PersonSearch24Regular
                                style={{
                                    position: "absolute",
                                    left: 12,
                                    top: "50%",
                                    transform: "translateY(-50%)",
                                    color: "var(--text-muted)",
                                    width: 20,
                                    height: 20,
                                }}
                            />
                            {isSearching && (
                                <Spinner
                                    size="tiny"
                                    style={{
                                        position: "absolute",
                                        right: 12,
                                        top: "50%",
                                        transform: "translateY(-50%)",
                                    }}
                                />
                            )}
                        </div>

                        {/* Search Results Dropdown */}
                        {showDropdown && searchResults.length > 0 && (
                            <div className="user-search-dropdown" id="user-search-results">
                                {searchResults.map((user) => (
                                    <div
                                        key={user.id}
                                        className="user-search-item"
                                        onClick={() => addApprover(user)}
                                        role="option"
                                    >
                                        <div className="approval-owner__avatar" style={{ width: 28, height: 28, fontSize: 11 }}>
                                            {user.displayName
                                                .split(" ")
                                                .map((n) => n[0])
                                                .join("")
                                                .slice(0, 2)}
                                        </div>
                                        <div>
                                            <div className="user-search-item__name">{user.displayName}</div>
                                            <div className="user-search-item__email">
                                                {user.mail || user.userPrincipalName}
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )}

                        {showDropdown && searchResults.length === 0 && searchQuery.length >= 2 && !isSearching && (
                            <div className="user-search-dropdown">
                                <div style={{ padding: 16, textAlign: "center", color: "var(--text-muted)", fontSize: 13 }}>
                                    No users found for "{searchQuery}"
                                </div>
                            </div>
                        )}
                    </div>

                    {/* Selected Approvers */}
                    {approvers.length > 0 && (
                        <div className="approver-chips">
                            {approvers.map((approver) => (
                                <span key={approver.user?.id} className="approver-chip">
                                    <span className="approval-owner__avatar" style={{ width: 22, height: 22, fontSize: 10 }}>
                                        {approver.user?.displayName
                                            ?.split(" ")
                                            .map((n) => n[0])
                                            .join("")
                                            .slice(0, 2) || "?"}
                                    </span>
                                    {approver.user?.displayName}
                                    <button
                                        type="button"
                                        className="approver-chip__remove"
                                        onClick={() => removeApprover(approver.user!.id)}
                                        title="Remove approver"
                                    >
                                        <Dismiss16Regular />
                                    </button>
                                </span>
                            ))}
                        </div>
                    )}
                </div>

                {/* Email Notification Toggle */}
                <div className="form-group" style={{ display: "flex", alignItems: "center", gap: 12 }}>
                    <input
                        type="checkbox"
                        id="allow-email"
                        checked={allowEmail}
                        onChange={(e) => setAllowEmail(e.target.checked)}
                        style={{ width: "auto", accentColor: "var(--accent-primary)" }}
                    />
                    <label htmlFor="allow-email" style={{ textTransform: "none", letterSpacing: 0, margin: 0, fontSize: 14 }}>
                        Send email notifications to approvers
                    </label>
                </div>

                {/* Submit Buttons */}
                <div style={{ display: "flex", gap: 12, paddingTop: 16 }}>
                    <button
                        type="submit"
                        className="btn-primary"
                        disabled={isSubmitting || !displayName.trim() || approvers.length === 0}
                        id="submit-approval-btn"
                    >
                        {isSubmitting ? (
                            <>
                                <Spinner size="tiny" />
                                Creating...
                            </>
                        ) : (
                            <>
                                <Send24Regular />
                                Submit Request
                            </>
                        )}
                    </button>
                    <button
                        type="button"
                        className="btn-secondary"
                        onClick={onCancel}
                        disabled={isSubmitting}
                    >
                        Cancel
                    </button>
                </div>
            </form>
        </div>
    );
}
