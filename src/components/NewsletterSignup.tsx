import { useState, type FormEvent, type ChangeEvent } from "react";
import { newsletterApi } from "../services/api";
import type { GenericResponse, SubscribePayload } from "../types/newsletter";

type Variant = "inline" | "footer" | "modal";

interface NewsletterSignupProps {
  variant?: Variant;
  onSuccess?: (response: GenericResponse) => void;
  onError?: (error: string) => void;
  className?: string;
}

export function NewsletterSignup({
  variant = "inline",
  onSuccess,
  onError,
  className = "",
}: NewsletterSignupProps) {
  const [email, setEmail] = useState("");
  const [status, setStatus] = useState<"idle" | "loading" | "submitted" | "error">("idle");
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [turnstileToken, setTurnstileToken] = useState<string | null>(null);

  const validateEmail = (value: string): boolean => {
    return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(value);
  };

  const handleSubmit = async (e: FormEvent<HTMLFormElement>) => {
    e.preventDefault();
    
    if (!email.trim()) {
      setErrorMessage("Please enter your email address");
      return;
    }
    
    if (!validateEmail(email)) {
      setErrorMessage("Please enter a valid email address");
      return;
    }

    setStatus("loading");
    setErrorMessage(null);

    const payload: SubscribePayload = {
      email: email.trim().toLowerCase(),
      turnstile_token: turnstileToken || undefined,
    };

    try {
      const response = await newsletterApi.subscribe(payload);
      setStatus("submitted");
      setErrorMessage(null);
      onSuccess?.(response);
    } catch (error) {
      const message = error instanceof Error ? error.message : "Something went wrong. Please try again.";
      setErrorMessage(message);
      setStatus("error");
      onError?.(message);
    }
  };

  const handleEmailChange = (e: ChangeEvent<HTMLInputElement>) => {
    setEmail(e.target.value);
    if (status === "error") {
      setStatus("idle");
      setErrorMessage(null);
    }
  };

  const baseClasses = "newsletter-signup";
  const variantClasses = {
    inline: "newsletter-signup--inline",
    footer: "newsletter-signup--footer",
    modal: "newsletter-signup--modal",
  };

  return (
    <form className={`${baseClasses} ${variantClasses[variant]} ${className}`} onSubmit={handleSubmit} noValidate>
      <div className="newsletter-signup__field">
        <label htmlFor="newsletter-email" className="visually-hidden">
          Email address
        </label>
        <input
          type="email"
          id="newsletter-email"
          name="email"
          autoComplete="email"
          placeholder="Enter your email"
          value={email}
          onChange={handleEmailChange}
          disabled={status === "loading" || status === "submitted"}
          required
          aria-describedby={errorMessage ? "newsletter-error" : undefined}
          aria-invalid={status === "error"}
        />
      </div>
      
      <button
        type="submit"
        className="newsletter-signup__submit"
        disabled={status === "loading" || status === "submitted"}
        aria-busy={status === "loading"}
      >
        {status === "loading" ? (
          <>
            <span className="spinner" aria-hidden="true"></span>
            Subscribing…
          </>
        ) : status === "submitted" ? (
          "Subscribed!"
        ) : (
          "Subscribe"
        )}
      </button>

      {errorMessage && (
        <p id="newsletter-error" className="newsletter-signup__error" role="alert">
          {errorMessage}
        </p>
      )}

      {status === "submitted" && (
        <p className="newsletter-signup__success" role="status">
          Thanks for subscribing! Please check your email to confirm.
        </p>
      )}
    </form>
  );
}

export default NewsletterSignup;