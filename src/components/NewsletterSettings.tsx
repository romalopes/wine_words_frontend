import { useEffect, useState } from "react";
import type { FormEvent } from "react";
import { newsletterApi } from "../services/api";
import type { SubscriptionStatusResponse } from "../types/newsletter";

interface NewsletterSettingsProps {
  onSuccess?: () => void;
  onError?: (error: string) => void;
}

export function NewsletterSettings({ onSuccess, onError }: NewsletterSettingsProps) {
  const [status, setStatus] = useState<SubscriptionStatusResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState<{ type: "success" | "error"; text: string } | null>(null);

  useEffect(() => {
    loadStatus();
  }, []);

  const loadStatus = async () => {
    setLoading(true);
    try {
      const response = await newsletterApi.getStatus();
      setStatus(response);
    } catch (error) {
      console.error("Failed to load newsletter status:", error);
      setStatus({ status: "none" });
    } finally {
      setLoading(false);
    }
  };

  const handleSubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      const response = await newsletterApi.subscribeAuthenticated();
      setStatus(response);
      setMessage({ type: "success", text: "Successfully subscribed! Check your email to confirm." });
    } catch (error) {
      const text = error instanceof Error ? error.message : "Could not subscribe. Please try again.";
      setMessage({ type: "error", text });
    } finally {
      setSaving(false);
    }
  };

  const handleUnsubscribe = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    setMessage(null);
    try {
      await newsletterApi.unsubscribe({});
      setStatus({ status: "unsubscribed" });
      setMessage({ type: "success", text: "You have been unsubscribed." });
    } catch (error) {
      const text = error instanceof Error ? error.message : "Could not unsubscribe. Please try again.";
      setMessage({ type: "error", text });
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return <div className="newsletter-settings__loading">Loading newsletter settings…</div>;
  }

  const isSubscribed = status?.status === "subscribed";
  const isPending = status?.status === "pending";
  const isUnsubscribed = status?.status === "unsubscribed";
  const isNone = !status || status.status === "none";

  return (
    <section className="newsletter-settings" aria-labelledby="newsletter-settings-title">
      <h2 id="newsletter-settings-title" className="account-card__title">
        Newsletter
      </h2>
      <p className="account-card__lede">
        Manage your Wine Words newsletter subscription. Receive wine articles, reviews and occasional updates by email.
      </p>

      {message && (
        <p className={"newsletter-settings__message newsletter-settings__message--" + message.type} role="alert">
          {message.text}
        </p>
      )}

      {!loading && (
        <form className="newsletter-settings__form" onSubmit={handleSubscribe}>
          <div className="newsletter-settings__status">
            <strong>Current status:</strong> {" "}
            <span className={"newsletter-settings__badge newsletter-settings__badge--" + (status?.status || "none")}>
              {getStatusLabel(status?.status || "none")}
            </span>
          </div>

          {isSubscribed && (
            <div className="newsletter-settings__actions">
              <p className="newsletter-settings__info">
                You are subscribed to the Wine Words newsletter.
              </p>
              <button
                type="button"
                className="auth-form__submit auth-form__submit--secondary"
                onClick={handleUnsubscribe}
                disabled={saving}
              >
                {saving ? "Unsubscribing…" : "Unsubscribe"}
              </button>
            </div>
          )}

          {isPending && (
            <div className="newsletter-settings__actions">
              <p className="newsletter-settings__info">
                Your subscription is pending confirmation. Please check your email for the confirmation link.
              </p>
              <button
                type="button"
                className="auth-form__submit"
                onClick={handleSubscribe}
                disabled={saving}
              >
                {saving ? "Resending…" : "Resend confirmation"}
              </button>
            </div>
          )}

          {isUnsubscribed && (
            <div className="newsletter-settings__actions">
              <p className="newsletter-settings__info">
                You are currently unsubscribed from the newsletter.
              </p>
              <button
                type="button"
                className="auth-form__submit"
                onClick={handleSubscribe}
                disabled={saving}
              >
                {saving ? "Subscribing…" : "Resubscribe"}
              </button>
            </div>
          )}

          {isNone && (
            <div className="newsletter-settings__actions">
              <p className="newsletter-settings__info">
                You are not subscribed to the Wine Words newsletter.
              </p>
              <button
                type="button"
                className="auth-form__submit"
                onClick={handleSubscribe}
                disabled={saving}
              >
                {saving ? "Subscribing…" : "Subscribe"}
              </button>
            </div>
          )}

          <p className="newsletter-settings__disclaimer">
            You can unsubscribe at any time by clicking the link at the bottom of any newsletter email,
            or by using the unsubscribe button above.
            <a href="/privacy" target="_blank" rel="noopener noreferrer" className="text-link">
              {" "}Privacy Policy
            </a>
          </p>
        </form>
      )}
    </section>
  );
}

function getStatusLabel(status: string): string {
  switch (status) {
    case "subscribed":
      return "Subscribed";
    case "pending":
      return "Pending confirmation";
    case "unsubscribed":
      return "Unsubscribed";
    case "suppressed":
      return "Suppressed";
    default:
      return "Not subscribed";
  }
}

export default NewsletterSettings;