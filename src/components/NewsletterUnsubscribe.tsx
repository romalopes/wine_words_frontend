import { useEffect, useState } from "react";
import { useSearchParams, useNavigate } from "react-router-dom";
import { newsletterApi } from "../services/api";
import type { GenericResponse, UnsubscribePayload } from "../types/newsletter";
import PageHero from "./PageHero";

type UnsubscribeStatus = "loading" | "unsubscribed" | "already_unsubscribed" | "invalid_token" | "error";

export function NewsletterUnsubscribe() {
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const [status, setStatus] = useState<UnsubscribeStatus>("loading");
  const [message, setMessage] = useState<string>("");
  const [showFeedback, setShowFeedback] = useState(false);
  const [feedback, setFeedback] = useState("");

  useEffect(() => {
    const token = searchParams.get("token");
    
    if (!token) {
      setStatus("invalid_token");
      setMessage("No unsubscribe token provided. Please use the link from your email.");
      return;
    }

    const unsubscribe = async () => {
      const payload: UnsubscribePayload = { token };
      
      try {
        const response = await newsletterApi.unsubscribe(payload);
        
        if (response.status === "success") {
          if (response.message.includes("already")) {
            setStatus("already_unsubscribed");
          } else {
            setStatus("unsubscribed");
          }
          setMessage(response.message);
        } else {
          if (response.message.includes("invalid")) {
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

    unsubscribe();
  }, [searchParams]);

  const handleBackHome = () => {
    navigate("/");
  };

  const handleFeedbackSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    // In a real app, you'd send this feedback to the backend
    // For now, just acknowledge and close
    setShowFeedback(false);
  };

  const renderContent = () => {
    switch (status) {
      case "loading":
        return (
          <div className="newsletter-unsubscribe__loading">
            <div className="spinner" aria-hidden="true"></div>
            <p>Processing your unsubscribe request…</p>
          </div>
        );
      case "unsubscribed":
        return (
          <div className="newsletter-unsubscribe__success">
            <h2>✅ You've been unsubscribed</h2>
            <p>{message || "You have been successfully unsubscribed from the Wine Words newsletter."}</p>
            {showFeedback ? (
              <form onSubmit={handleFeedbackSubmit} className="newsletter-unsubscribe__feedback">
                <p>We're sorry to see you go. Would you like to tell us why? (Optional)</p>
                <textarea
                  value={feedback}
                  onChange={(e) => setFeedback(e.target.value)}
                  placeholder="Your feedback helps us improve…"
                  rows={4}
                  className="newsletter-unsubscribe__feedback-input"
                />
                <button type="submit" className="btn btn-secondary">
                  Submit Feedback
                </button>
              </form>
            ) : (
              <button 
                onClick={() => setShowFeedback(true)} 
                className="btn btn-secondary newsletter-unsubscribe__feedback-trigger"
              >
                Tell us why (optional)
              </button>
            )}
            <button onClick={handleBackHome} className="btn btn-primary">
              Back to Home
            </button>
          </div>
        );
      case "already_unsubscribed":
        return (
          <div className="newsletter-unsubscribe__info">
            <h2>Already unsubscribed</h2>
            <p>{message || "This email is already unsubscribed from our newsletter."}</p>
            <button onClick={handleBackHome} className="btn btn-primary">
              Back to Home
            </button>
          </div>
        );
      case "invalid_token":
        return (
          <div className="newsletter-unsubscribe__error">
            <h2>Invalid link</h2>
            <p>{message || "This unsubscribe link is invalid or has already been used."}</p>
            <button onClick={handleBackHome} className="btn btn-primary">
              Back to Home
            </button>
          </div>
        );
      case "error":
      default:
        return (
          <div className="newsletter-unsubscribe__error">
            <h2>Something went wrong</h2>
            <p>{message || "Unable to process your unsubscribe request. Please try again later."}</p>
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
        title="Unsubscribe"
        description=""
      />
      <div className="newsletter-unsubscribe">
        {renderContent()}
      </div>
    </main>
  );
}

export default NewsletterUnsubscribe;