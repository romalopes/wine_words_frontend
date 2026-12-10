import type { ApiRequester } from "./apiClient";
import { buildQuery } from "./apiClient";
import type { 
  GenericResponse, 
  SubscriptionStatusResponse, 
  SubscribePayload, 
  ConfirmPayload, 
  UnsubscribePayload 
} from "../types/newsletter";

export interface NewsletterApi {
  subscribe(payload: SubscribePayload): Promise<GenericResponse>;
  confirm(payload: ConfirmPayload): Promise<GenericResponse>;
  unsubscribe(payload: UnsubscribePayload): Promise<GenericResponse>;
  getStatus(): Promise<SubscriptionStatusResponse>;
  subscribeAuthenticated(): Promise<SubscriptionStatusResponse>;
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
  };
}