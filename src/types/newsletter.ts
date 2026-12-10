// Newsletter types for Wine Words frontend

export type SubscriptionStatus =
  | 'pending'
  | 'subscribed'
  | 'unsubscribed'
  | 'suppressed'
  | 'none';

// Public API responses (generic to prevent enumeration)
export interface GenericResponse {
  status: 'success' | 'error';
  message: string;
}

// Authenticated API responses
export interface SubscriptionStatusResponse {
  status: SubscriptionStatus;
  email?: string;
  source?: string;
  confirmed_at?: string;
  consented_at?: string;
  unsubscribed_at?: string;
}

export interface SubscribePayload {
  email: string;
  turnstile_token?: string;
}

export interface ConfirmPayload {
  token: string;
}

export interface UnsubscribePayload {
  token?: string;
}

export interface ResubscribePayload {
  email: string;
  turnstile_token?: string;
}

// Admin newsletter types
export interface NewsletterDashboardStats {
  total_subscribers: number;
  pending_confirmations: number;
  unsubscribed: number;
  suppressed: number;
  never_synced: number;
  synced: number;
  sync_failed: number;
  pending_sync: number;
  last_synced_at?: string;
  oldest_failed_sync?: string;
}

export interface NewsletterSubscriptionAdmin {
  id: number;
  email: string;
  status: SubscriptionStatus;
  source: string;
  sync_status: string;
  last_synced_at?: string;
  confirmed_at?: string;
  unsubscribed_at?: string;
  user_id?: number;
  created_at: string;
  updated_at: string;
}

export interface NewsletterConsentEventAdmin {
  id: number;
  event_type: string;
  source: string;
  event_timestamp: string;
  consent_version: string;
  evidence_metadata: Record<string, unknown>;
  actor_id?: number;
  created_at: string;
}

export interface NewsletterSubscriptionDetail extends NewsletterSubscriptionAdmin {
  consent_events: NewsletterConsentEventAdmin[];
}

export interface NewsletterSubscriptionListResponse {
  subscriptions: NewsletterSubscriptionAdmin[];
  pagination: {
    page: number;
    per_page: number;
    total: number;
    total_pages: number;
  };
}

export interface NewsletterSyncLog {
  id: number;
  email: string;
  status: SubscriptionStatus;
  sync_status: string;
  last_synced_at?: string;
  updated_at: string;
}

export interface NewsletterSyncTriggerResponse {
  status: string;
  queued: number;
}

export interface NewsletterSubscriptionFilters {
  status?: SubscriptionStatus;
  sync_status?: string;
  email?: string;
  page?: number;
  per_page?: number;
}
