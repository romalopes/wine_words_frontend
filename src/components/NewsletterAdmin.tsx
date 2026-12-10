import { useEffect, useState } from "react";
import { newsletterApi } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { isAdmin } from "../constants/roles";
import { Link } from "react-router-dom";
import type {
  NewsletterDashboardStats,
  NewsletterSubscriptionAdmin,
  NewsletterSubscriptionDetail,
  NewsletterSubscriptionListResponse,
  NewsletterSyncLog,
  NewsletterSubscriptionFilters,
  SubscriptionStatus,
} from "../types/newsletter";
import { errorMessage } from "../utils/errors";
import DetailHero from "./DetailHero";

type SortField = keyof NewsletterSubscriptionAdmin;
type SortDirection = "asc" | "desc";

function NewsletterAdmin() {
  const { user } = useAuth();
  const isAdminUser = isAdmin(user);

  const [dashboard, setDashboard] = useState<NewsletterDashboardStats | null>(null);
  const [subscriptions, setSubscriptions] = useState<NewsletterSubscriptionAdmin[]>([]);
  const [detail, setDetail] = useState<NewsletterSubscriptionDetail | null>(null);
  const [syncLogs, setSyncLogs] = useState<NewsletterSyncLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  // Filters
  const [filters, setFilters] = useState<NewsletterSubscriptionFilters>({
    page: 1,
    per_page: 25,
  });
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);

  // Sorting
  const [sortField, setSortField] = useState<SortField>("created_at");
  const [sortDirection, setSortDirection] = useState<SortDirection>("desc");

  async function loadDashboard() {
    try {
      const data = await newsletterApi.getDashboard();
      setDashboard(data);
    } catch (err) {
      console.error("Failed to load dashboard:", err);
    }
  }

  async function loadSubscriptions() {
    setLoading(true);
    setError(null);
    try {
      const response = await newsletterApi.listSubscriptions(filters);
      setSubscriptions(response.subscriptions);
      setTotalPages(response.pagination.total_pages);
      setTotalItems(response.pagination.total);
    } catch (err) {
      setError(errorMessage(err, "Failed to load subscriptions"));
    } finally {
      setLoading(false);
    }
  }

  async function loadDetail(id: number) {
    try {
      const data = await newsletterApi.getSubscription(id);
      setDetail(data);
    } catch (err) {
      setError(errorMessage(err, "Failed to load subscription details"));
    }
  }

  async function loadSyncLogs() {
    try {
      const data = await newsletterApi.getSyncLogs();
      setSyncLogs(data);
    } catch (err) {
      console.error("Failed to load sync logs:", err);
    }
  }

  async function handleSync() {
    setSaving(true);
    try {
      await newsletterApi.triggerSync();
      setSaving(false);
      // Refresh data after sync
      await Promise.all([loadDashboard(), loadSubscriptions()]);
    } catch (err) {
      setSaving(false);
      setError(errorMessage(err, "Failed to trigger sync"));
    }
  }

  function handleSort(field: SortField) {
    if (sortField === field) {
      setSortDirection(sortDirection === "asc" ? "desc" : "asc");
    } else {
      setSortField(field);
      setSortDirection("asc");
    }
  }

  function handlePageChange(page: number) {
    setFilters({ ...filters, page });
  }

  function handleFilterChange(key: keyof NewsletterSubscriptionFilters, value: string | number | undefined) {
    setFilters(prev => ({ ...prev, [key]: value, page: 1 }));
  }

  function handleDetailClick(sub: NewsletterSubscriptionAdmin) {
    loadDetail(sub.id);
  }

  function closeDetail() {
    setDetail(null);
  }

  const getStatusBadgeClass = (status: SubscriptionStatus) => {
    switch (status) {
      case "subscribed":
        return "newsletter-settings__badge newsletter-settings__badge--subscribed";
      case "pending":
        return "newsletter-settings__badge newsletter-settings__badge--pending";
      case "unsubscribed":
        return "newsletter-settings__badge newsletter-settings__badge--unsubscribed";
      case "suppressed":
        return "newsletter-settings__badge newsletter-settings__badge--suppressed";
      default:
        return "newsletter-settings__badge";
    }
  };

  const getStatusLabel = (status: SubscriptionStatus) => {
    switch (status) {
      case "subscribed": return "Subscribed";
      case "pending": return "Pending confirmation";
      case "unsubscribed": return "Unsubscribed";
      case "suppressed": return "Suppressed";
      default: return status;
    }
  };

  const getSyncStatusBadgeClass = (syncStatus: string) => {
    switch (syncStatus) {
      case "synced":
        return "newsletter-settings__badge newsletter-settings__badge--subscribed";
      case "never_synced":
        return "newsletter-settings__badge newsletter-settings__badge--pending";
      case "pending":
        return "newsletter-settings__badge newsletter-settings__badge--pending";
      case "failed":
        return "newsletter-settings__badge newsletter-settings__badge--suppressed";
      default:
        return "newsletter-settings__badge";
    }
  };

  useEffect(() => {
    Promise.all([loadDashboard(), loadSubscriptions(), loadSyncLogs()]);
  }, []);

  useEffect(() => {
    loadSubscriptions();
  }, [filters, sortField, sortDirection]);

  if (!isAdminUser) {
    return (
      <main className="wine-app">
        <p className="wine-management__empty-state">
          You do not have permission to manage newsletter subscriptions.
        </p>
        <Link to="/" className="auth-form__submit">
          Back to Dashboard
        </Link>
      </main>
    );
  }

  return (
    <main className="wine-app">
      <Link to="/" className="wine-detail__back">
        ← Back to Dashboard
      </Link>
      <DetailHero
        kicker="Admin"
        title="Newsletter Subscriptions"
        intro="View and manage newsletter subscriptions, monitor sync status, and trigger provider synchronization."
        actions={
          <button
            type="button"
            className="auth-form__submit"
            onClick={handleSync}
            disabled={saving}
          >
            {saving ? "Syncing..." : "Trigger Sync"}
          </button>
        }
      />

      {error && <p className="review-form__error">{error}</p>}

      {/* Dashboard Stats */}
      {dashboard && (
        <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(180px, 1fr))", gap: 16, marginBottom: 24 }}>
          <div className="review-card">
            <p style={{ fontSize: 13, color: "#666", margin: "0 0 4px" }}>Total Subscribers</p>
            <p style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>{dashboard.total_subscribers}</p>
          </div>
          <div className="review-card">
            <p style={{ fontSize: 13, color: "#666", margin: "0 0 4px" }}>Pending Confirmation</p>
            <p style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>{dashboard.pending_confirmations}</p>
          </div>
          <div className="review-card">
            <p style={{ fontSize: 13, color: "#666", margin: "0 0 4px" }}>Unsubscribed</p>
            <p style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>{dashboard.unsubscribed}</p>
          </div>
          <div className="review-card">
            <p style={{ fontSize: 13, color: "#666", margin: "0 0 4px" }}>Suppressed</p>
            <p style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>{dashboard.suppressed}</p>
          </div>
          <div className="review-card">
            <p style={{ fontSize: 13, color: "#666", margin: "0 0 4px" }}>Never Synced</p>
            <p style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>{dashboard.never_synced}</p>
          </div>
          <div className="review-card">
            <p style={{ fontSize: 13, color: "#666", margin: "0 0 4px" }}>Synced</p>
            <p style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>{dashboard.synced}</p>
          </div>
          <div className="review-card">
            <p style={{ fontSize: 13, color: "#666", margin: "0 0 4px" }}>Sync Failed</p>
            <p style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>{dashboard.sync_failed}</p>
          </div>
          <div className="review-card">
            <p style={{ fontSize: 13, color: "#666", margin: "0 0 4px" }}>Pending Sync</p>
            <p style={{ fontSize: 28, fontWeight: 600, margin: 0 }}>{dashboard.pending_sync}</p>
          </div>
        </div>
      )}

      {/* Filters */}
      <div className="review-card" style={{ marginBottom: 16, padding: 16 }}>
        <div style={{ display: "flex", flexWrap: "wrap", gap: 12, alignItems: "flex-end" }}>
          <div style={{ flex: 1, minWidth: 200 }}>
            <label className="review-form__label">Search by email</label>
            <input
              type="text"
              placeholder="Email address"
              value={filters.email || ""}
              onChange={e => handleFilterChange("email", e.target.value)}
              style={{ width: "100%" }}
            />
          </div>
          <div style={{ minWidth: 160 }}>
            <label className="review-form__label">Status</label>
            <select
              value={filters.status || ""}
              onChange={e => handleFilterChange("status", e.target.value || undefined)}
              style={{ width: "100%" }}
            >
              <option value="">All</option>
              <option value="pending">Pending</option>
              <option value="subscribed">Subscribed</option>
              <option value="unsubscribed">Unsubscribed</option>
              <option value="suppressed">Suppressed</option>
            </select>
          </div>
          <div style={{ minWidth: 160 }}>
            <label className="review-form__label">Sync Status</label>
            <select
              value={filters.sync_status || ""}
              onChange={e => handleFilterChange("sync_status", e.target.value || undefined)}
              style={{ width: "100%" }}
            >
              <option value="">All</option>
              <option value="never_synced">Never Synced</option>
              <option value="synced">Synced</option>
              <option value="pending">Pending</option>
              <option value="failed">Failed</option>
            </select>
          </div>
          <div style={{ minWidth: 100 }}>
            <label className="review-form__label">Per page</label>
            <select
              value={filters.per_page || 25}
              onChange={e => handleFilterChange("per_page", parseInt(e.target.value))}
              style={{ width: "100%" }}
            >
              <option value={10}>10</option>
              <option value={25}>25</option>
              <option value={50}>50</option>
              <option value={100}>100</option>
            </select>
          </div>
        </div>
      </div>

      {/* Subscriptions Table */}
      <div className="review-card">
        {loading ? (
          <p className="wine-management__loading">Loading subscriptions...</p>
        ) : (
          <>
            <div style={{ overflowX: "auto" }}>
              <table style={{ width: "100%", borderCollapse: "collapse" }}>
                <thead>
                  <tr style={{ textAlign: "left", borderBottom: "2px solid #e0e0e0" }}>
                    <th style={{ padding: "12px 16px", cursor: "pointer" }} onClick={() => handleSort("email")}>
                      Email {sortField === "email" && (sortDirection === "asc" ? " ↑" : " ↓")}
                    </th>
                    <th style={{ padding: "12px 16px", cursor: "pointer" }} onClick={() => handleSort("status")}>
                      Status {sortField === "status" && (sortDirection === "asc" ? " ↑" : " ↓")}
                    </th>
                    <th style={{ padding: "12px 16px", cursor: "pointer" }} onClick={() => handleSort("sync_status")}>
                      Sync {sortField === "sync_status" && (sortDirection === "asc" ? " ↑" : " ↓")}
                    </th>
                    <th style={{ padding: "12px 16px", cursor: "pointer" }} onClick={() => handleSort("source")}>
                      Source {sortField === "source" && (sortDirection === "asc" ? " ↑" : " ↓")}
                    </th>
                    <th style={{ padding: "12px 16px", cursor: "pointer" }} onClick={() => handleSort("created_at")}>
                      Created {sortField === "created_at" && (sortDirection === "asc" ? " ↑" : " ↓")}
                    </th>
                    <th style={{ padding: "12px 16px", cursor: "pointer" }} onClick={() => handleSort("last_synced_at")}>
                      Last Synced {sortField === "last_synced_at" && (sortDirection === "asc" ? " ↑" : " ↓")}
                    </th>
                    <th style={{ padding: "12px 16px", width: 80 }}>Actions</th>
                  </tr>
                </thead>
                <tbody>
                  {subscriptions.length === 0 ? (
                    <tr>
                      <td colSpan={7} style={{ padding: 24, textAlign: "center", color: "#666" }}>
                        No subscriptions found.
                      </td>
                    </tr>
                  ) : (
                    subscriptions.map(sub => (
                      <tr
                        key={sub.id}
                        style={{ borderBottom: "1px solid #f0f0f0", cursor: "pointer" }}
                        onClick={() => handleDetailClick(sub)}
                      >
                        <td style={{ padding: "12px 16px" }}>{sub.email}</td>
                        <td style={{ padding: "12px 16px" }}>
                          <span className={getStatusBadgeClass(sub.status)}>
                            {getStatusLabel(sub.status)}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          <span className={getSyncStatusBadgeClass(sub.sync_status)}>
                            {sub.sync_status.replace("_", " ")}
                          </span>
                        </td>
                        <td style={{ padding: "12px 16px" }}>{sub.source.replace("_", " ")}</td>
                        <td style={{ padding: "12px 16px" }}>
                          {new Date(sub.created_at).toLocaleDateString()}
                        </td>
                        <td style={{ padding: "12px 16px" }}>
                          {sub.last_synced_at ? new Date(sub.last_synced_at).toLocaleString() : "—"}
                        </td>
                        <td style={{ padding: "12px 16px", textAlign: "center" }}>
                          <button
                            type="button"
                            className="auth-form__submit"
                            style={{ padding: "6px 12px", fontSize: 12 }}
                            onClick={e => { e.stopPropagation(); handleDetailClick(sub); }}
                          >
                            View
                          </button>
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>

            {/* Pagination */}
            {totalPages > 1 && (
              <div style={{ display: "flex", justifyContent: "center", gap: 8, marginTop: 16 }}>
                <button
                  type="button"
                  className="auth-form__submit"
                  onClick={() => handlePageChange(filters.page - 1)}
                  disabled={filters.page <= 1}
                >
                  Previous
                </button>
                <span style={{ display: "flex", alignItems: "center", gap: 4 }}>
                  Page {filters.page} of {totalPages} ({totalItems} total)
                </span>
                <button
                  type="button"
                  className="auth-form__submit"
                  onClick={() => handlePageChange(filters.page + 1)}
                  disabled={filters.page >= totalPages}
                >
                  Next
                </button>
              </div>
            )}
          </>
        )}
      </div>

      {/* Detail Modal */}
      {detail && (
        <div
          className="newsletter-admin__modal-overlay"
          onClick={closeDetail}
          style={{
            position: "fixed",
            top: 0,
            left: 0,
            right: 0,
            bottom: 0,
            background: "rgba(0,0,0,0.4)",
            display: "flex",
            alignItems: "center",
            justifyContent: "center",
            zIndex: 1000,
            padding: 24,
          }}
        >
          <div
            className="newsletter-admin__modal"
            onClick={e => e.stopPropagation()}
            style={{
              background: "#fff",
              borderRadius: 8,
              maxWidth: 700,
              width: "100%",
              maxHeight: "90vh",
              overflow: "auto",
              boxShadow: "0 8px 32px rgba(0,0,0,0.12)",
            }}
          >
            <div style={{ padding: 24, borderBottom: "1px solid #e0e0e0", display: "flex", justifyContent: "space-between", alignItems: "center" }}>
              <h2 style={{ margin: 0 }}>Subscription Details</h2>
              <button
                type="button"
                onClick={closeDetail}
                style={{
                  background: "none",
                  border: "none",
                  fontSize: 24,
                  cursor: "pointer",
                  color: "#666",
                  lineHeight: 1,
                }}
              >
                ×
              </button>
            </div>
            <div style={{ padding: 24 }}>
              <div style={{ display: "grid", gridTemplateColumns: "repeat(auto-fit, minmax(200px, 1fr))", gap: 16, marginBottom: 24 }}>
                <div>
                  <p style={{ fontSize: 12, color: "#666", margin: "0 0 4px", textTransform: "uppercase" }}>Email</p>
                  <p style={{ fontSize: 16, fontWeight: 500, margin: 0 }}>{detail.email}</p>
                </div>
                <div>
                  <p style={{ fontSize: 12, color: "#666", margin: "0 0 4px", textTransform: "uppercase" }}>Status</p>
                  <span className={getStatusBadgeClass(detail.status)}>{getStatusLabel(detail.status)}</span>
                </div>
                <div>
                  <p style={{ fontSize: 12, color: "#666", margin: "0 0 4px", textTransform: "uppercase" }}>Sync Status</p>
                  <span className={getSyncStatusBadgeClass(detail.sync_status)}>{detail.sync_status.replace("_", " ")}</span>
                </div>
                <div>
                  <p style={{ fontSize: 12, color: "#666", margin: "0 0 4px", textTransform: "uppercase" }}>Source</p>
                  <p style={{ fontSize: 16, fontWeight: 500, margin: 0 }}>{detail.source.replace("_", " ")}</p>
                </div>
                <div>
                  <p style={{ fontSize: 12, color: "#666", margin: "0 0 4px", textTransform: "uppercase" }}>Created</p>
                  <p style={{ fontSize: 16, fontWeight: 500, margin: 0 }}>{new Date(detail.created_at).toLocaleString()}</p>
                </div>
                <div>
                  <p style={{ fontSize: 12, color: "#666", margin: "0 0 4px", textTransform: "uppercase" }}>Confirmed</p>
                  <p style={{ fontSize: 16, fontWeight: 500, margin: 0 }}>{detail.confirmed_at ? new Date(detail.confirmed_at).toLocaleString() : "—"}</p>
                </div>
                <div>
                  <p style={{ fontSize: 12, color: "#666", margin: "0 0 4px", textTransform: "uppercase" }}>Last Synced</p>
                  <p style={{ fontSize: 16, fontWeight: 500, margin: 0 }}>{detail.last_synced_at ? new Date(detail.last_synced_at).toLocaleString() : "—"}</p>
                </div>
                <div>
                  <p style={{ fontSize: 12, color: "#666", margin: "0 0 4px", textTransform: "uppercase" }}>User ID</p>
                  <p style={{ fontSize: 16, fontWeight: 500, margin: 0 }}>{detail.user_id ? detail.user_id.toString() : "Anonymous"}</p>
                </div>
              </div>

              {/* Consent Events */}
              <h3 style={{ margin: "0 0 16px" }}>Consent Events</h3>
              {detail.consent_events.length === 0 ? (
                <p style={{ color: "#666" }}>No consent events recorded.</p>
              ) : (
                <div style={{ overflowX: "auto" }}>
                  <table style={{ width: "100%", borderCollapse: "collapse" }}>
                    <thead>
                      <tr style={{ textAlign: "left", borderBottom: "2px solid #e0e0e0" }}>
                        <th style={{ padding: "12px 16px" }}>Type</th>
                        <th style={{ padding: "12px 16px" }}>Source</th>
                        <th style={{ padding: "12px 16px" }}>Timestamp</th>
                        <th style={{ padding: "12px 16px" }}>Version</th>
                        <th style={{ padding: "12px 16px" }}>Actor</th>
                      </tr>
                    </thead>
                    <tbody>
                      {detail.consent_events.map(event => (
                        <tr key={event.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                          <td style={{ padding: "12px 16px" }}>{event.event_type}</td>
                          <td style={{ padding: "12px 16px" }}>{event.source}</td>
                          <td style={{ padding: "12px 16px" }}>{new Date(event.event_timestamp).toLocaleString()}</td>
                          <td style={{ padding: "12px 16px" }}>{event.consent_version}</td>
                          <td style={{ padding: "12px 16px" }}>{event.actor_id ? event.actor_id.toString() : "System"}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* Sync Logs */}
      {syncLogs.length > 0 && (
        <div className="review-card" style={{ marginTop: 24 }}>
          <h3 style={{ margin: "0 0 16px" }}>Recent Sync Logs</h3>
          <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse" }}>
              <thead>
                <tr style={{ textAlign: "left", borderBottom: "2px solid #e0e0e0" }}>
                  <th style={{ padding: "12px 16px" }}>Email</th>
                  <th style={{ padding: "12px 16px" }}>Status</th>
                  <th style={{ padding: "12px 16px" }}>Sync Status</th>
                  <th style={{ padding: "12px 16px" }}>Last Synced</th>
                  <th style={{ padding: "12px 16px" }}>Updated</th>
                </tr>
              </thead>
              <tbody>
                {syncLogs.map(log => (
                  <tr key={log.id} style={{ borderBottom: "1px solid #f0f0f0" }}>
                    <td style={{ padding: "12px 16px" }}>{log.email}</td>
                    <td style={{ padding: "12px 16px" }}>
                      <span className={getStatusBadgeClass(log.status)}>{getStatusLabel(log.status)}</span>
                    </td>
                    <td style={{ padding: "12px 16px" }}>
                      <span className={getSyncStatusBadgeClass(log.sync_status)}>{log.sync_status.replace("_", " ")}</span>
                    </td>
                    <td style={{ padding: "12px 16px" }}>{log.last_synced_at ? new Date(log.last_synced_at).toLocaleString() : "—"}</td>
                    <td style={{ padding: "12px 16px" }}>{new Date(log.updated_at).toLocaleString()}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </main>
  );
}

export default NewsletterAdmin;
