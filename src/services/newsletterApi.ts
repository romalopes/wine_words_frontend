import type { ApiRequester } from "./apiClient";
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
          turnstile_token: payload.turnstile_token,
        },
      });
    },

    confirm(payload: ConfirmPayload): Promise<GenericResponse> {
      return request<GenericResponse>("/newsletter/confirm", {
        method: "GET",
        body: undefined,
        // Token passed as query param - handled by the request function
      });
    },

    unsubscribe(payload: UnsubscribePayload): Promise<GenericResponse> {
      return request<GenericResponse>("/newsletter/unsubscribe", {
        method: "POST",
        body: { token: payload.token },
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