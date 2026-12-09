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