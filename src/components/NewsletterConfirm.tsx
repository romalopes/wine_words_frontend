import { useEffect, useRef, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { newsletterApi } from "../services/api";
import type { GenericResponse, ConfirmPayload } from "../types/newsletter";
import PageHero from "./PageHero";

type ConfirmStatus = "loading" | "confirmed" | "already_subscribed" | "invalid_token" | "expired_token" | "error";

export function NewsletterConfirm() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<ConfirmStatus>("loading");
  const [message, setMessage] = useState<string>("");
  const confirmedRef = useRef(false);

  useEffect(() => {
    // Guard against duplicate confirmations (e.g. React StrictMode double-invoking
    // the effect, or searchParams returning a new object reference on re-render).
    // The confirmation token is consumed server-side on the first call, so a
    // second call would return 422 and overwrite the successful result.
    if (confirmedRef.current) return;
    confirmedRef.current = true;

    const token = searchParams.get("token");
    
    if (!token) {
      setStatus("invalid_token");
      setMessage("No confirmation token provided. Please try subscribing again.");
      return;
    }

    const confirmSubscription = async () => {
      const payload: ConfirmPayload = { token };
      
      try {
        const response = await newsletterApi.confirm(payload);
        
        if (response.status === "success") {
          if (response.message.includes("already")) {
            setStatus("already_subscribed");
          } else {
            setStatus("confirmed");
          }
          setMessage(response.message);
        } else {
          if (response.message.includes("expired") || response.message.includes("expired")) {
            setStatus("expired_token");
          } else if (response.message.includes("invalid")) {
            setStatus("invalid_token");
          } else {
            setStatus("error");
          }
          setMessage(response.message);
        }
      } catch (error) {
        setStatus("error");
        setMessage(error instanceof Error ? error.message : "Something went wrong. Please try again.");
      }
    };

    confirmSubscription();
  }, [searchParams]);

  const handleBackHome = () => {
    navigate("/");
  };

  const renderContent = () => {
    switch (status) {
      case "loading":
        return (
          <div className="newsletter-confirm__loading">
            <div className="spinner" aria-hidden="true"></div>
            <p>Verifying your subscription…</p>
          </div>
        );
      case "confirmed":
        return (
          <div className="newsletter-confirm__success">
            <h2>🎉 You're subscribed!</h2>
            <p>{message || "Your subscription has been confirmed. Welcome to the Wine Words newsletter!"}</p>
            <button onClick={handleBackHome} className="btn btn-primary">
              Back to Home
            </button>
          </div>
        );
      case "already_subscribed":
        return (
          <div className="newsletter-confirm__info">
            <h2>Already subscribed</h2>
            <p>{message || "This email is already subscribed to our newsletter."}</p>
            <button onClick={handleBackHome} className="btn btn-primary">
              Back to Home
            </button>
          </div>
        );
      case "expired_token":
        return (
          <div className="newsletter-confirm__error">
            <h2>Link expired</h2>
            <p>{message || "This confirmation link has expired. Please subscribe again to receive a new link."}</p>
            <button onClick={handleBackHome} className="btn btn-primary">
              Back to Home
            </button>
          </div>
        );
      case "invalid_token":
        return (
          <div className="newsletter-confirm__error">
            <h2>Invalid link</h2>
            <p>{message || "This confirmation link is invalid or has already been used."}</p>
            <button onClick={handleBackHome} className="btn btn-primary">
              Back to Home
            </button>
          </div>
        );
      case "error":
      default:
        return (
          <div className="newsletter-confirm__error">
            <h2>Something went wrong</h2>
            <p>{message || "Unable to confirm your subscription. Please try again later."}</p>
            <button onClick={handleBackHome} className="btn btn-primary">
              Back to Home
            </button>
          </div>
        );
    }
  };

  return (
    <main className="wine-app">
      <PageHero
        kicker="Newsletter"
        title="Confirm your subscription"
        description=""
      />
      <div className="newsletter-confirm">
        {renderContent()}
      </div>
    </main>
  );
}

export default NewsletterConfirm;