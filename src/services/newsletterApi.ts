import type { ApiRequester } from "./apiClient";
import { buildQuery } from "./apiClient";
import type {
  GenericResponse,
  SubscriptionStatusResponse,
  SubscribePayload,
  ConfirmPayload,
  UnsubscribePayload,
  NewsletterDashboardStats,
  NewsletterSubscriptionAdmin,
  NewsletterSubscriptionDetail,
  NewsletterSubscriptionListResponse,
  NewsletterSyncLog,
  NewsletterSyncTriggerResponse,
  NewsletterSubscriptionFilters,
} from "../types/newsletter";

export interface NewsletterApi {
  subscribe(payload: SubscribePayload): Promise<GenericResponse>;
  confirm(payload: ConfirmPayload): Promise<GenericResponse>;
  unsubscribe(payload: UnsubscribePayload): Promise<GenericResponse>;
  getStatus(): Promise<SubscriptionStatusResponse>;
  subscribeAuthenticated(): Promise<SubscriptionStatusResponse>;

  // Admin API
  getDashboard(): Promise<NewsletterDashboardStats>;
  listSubscriptions(filters?: NewsletterSubscriptionFilters): Promise<NewsletterSubscriptionListResponse>;
  getSubscription(id: number): Promise<NewsletterSubscriptionDetail>;
  triggerSync(): Promise<NewsletterSyncTriggerResponse>;
  getSyncLogs(): Promise<NewsletterSyncLog[]>;
}

export function createNewsletterApi(request: ApiRequester): NewsletterApi {
  return {
    subscribe(payload: SubscribePayload): Promise<GenericResponse> {
      return request<GenericResponse>("/newsletter/subscriptions", {
        method: "POST",
        body: {
          email: payload.email,
          ...(payload.turnstile_token
            ? { turnstile_token: payload.turnstile_token }
            : {}),
        },
      });
    },

    confirm(payload: ConfirmPayload): Promise<GenericResponse> {
      // Append the token as a query param so the confirmation API receives it.
      // `buildQuery` omits empty values, so a missing token produces no query string.
      return request<GenericResponse>(
        `/newsletter/confirm${buildQuery({ token: payload.token })}`,
        { method: "GET" }
      );
    },

    unsubscribe(payload: UnsubscribePayload): Promise<GenericResponse> {
      return request<GenericResponse>("/newsletter/unsubscribe", {
        method: "POST",
        body: {
          ...(payload.token ? { token: payload.token } : {}),
        },
        auth: !payload.token, // Authenticated if no token provided
      });
    },

    getStatus(): Promise<SubscriptionStatusResponse> {
      return request<SubscriptionStatusResponse>("/account/newsletter_subscription", {
        method: "GET",
        auth: true,
      });
    },

    subscribeAuthenticated(): Promise<SubscriptionStatusResponse> {
      return request<SubscriptionStatusResponse>("/account/newsletter_subscription", {
        method: "POST",
        auth: true,
      });
    },

    // Admin API
    getDashboard(): Promise<NewsletterDashboardStats> {
      return request<NewsletterDashboardStats>("/admin/newsletter/dashboard", { auth: true });
    },

    listSubscriptions(filters?: NewsletterSubscriptionFilters): Promise<NewsletterSubscriptionListResponse> {
      const params = {
        ...(filters?.status ? { status: filters.status } : {}),
        ...(filters?.sync_status ? { sync_status: filters.sync_status } : {}),
        ...(filters?.email ? { email: filters.email } : {}),
        ...(filters?.page ? { page: filters.page } : {}),
        ...(filters?.per_page ? { per_page: filters.per_page } : {}),
      };
      return request<NewsletterSubscriptionListResponse>(
        `/admin/newsletter/subscriptions${buildQuery(params)}`,
        { auth: true }
      );
    },

    getSubscription(id: number): Promise<NewsletterSubscriptionDetail> {
      return request<NewsletterSubscriptionDetail>(`/admin/newsletter/subscriptions/${id}`, { auth: true });
    },

    triggerSync(): Promise<NewsletterSyncTriggerResponse> {
      return request<NewsletterSyncTriggerResponse>("/admin/newsletter/sync", { method: "POST", auth: true });
    },

    getSyncLogs(): Promise<NewsletterSyncLog[]> {
      return request<NewsletterSyncLog[]>("/admin/newsletter/sync_logs", { auth: true });
    },
  };
}
