import { useEffect, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { articlesApi, reviewsApi } from "../services/api";
import { isAbortError } from "../hooks/useSearch";
import { useReturnToLink } from "../hooks/useReturnToLink";
import { useAuth } from "../contexts/AuthContext";
import ArticleCard from "./ArticleCard";
import ReviewCard from "./ReviewCard";
import type { Article } from "../types/article";
import type { Review } from "../types/review";

/** Either kind of record the footer can list. */
type RelatedItem = Article | Review;

/**
 * The parts that differ between an article and a review. Everything else —
 * the card rendering, the abort handling, the "renders nothing when empty"
 * contract — is shared, so the two detail pages stay visually identical.
 */
const KINDS = {
  article: {
    heading: "More articles",
    seeAll: "/articles",
    detailPath: (id: string | number) => `/articles/${id}`,
    fetch: (
      id: string | number,
      params: { limit: number },
      options: { signal: AbortSignal },
    ) => articlesApi.related(id, params, options),
  },
  review: {
    heading: "More reviews",
    seeAll: "/reviews",
    detailPath: (id: string | number) => `/reviews/${id}`,
    fetch: (
      id: string | number,
      params: { limit: number },
      options: { signal: AbortSignal },
    ) => reviewsApi.related(id, params, options),
  },
} as const;

export type RelatedKind = keyof typeof KINDS;

interface RelatedContentProps {
  kind: RelatedKind;
  /** The record being viewed; only its slug/id are used to build the request. */
  item: { slug?: string | null; id: number };
}

const LIMIT = 5;

/**
 * The "more <things>" footer below the comments on a detail page.
 *
 * Renders the same cards as the /articles and /reviews listings — the whole
 * card opens the record — followed by a "See all" link to that listing.
 *
 * The records come from `GET /articles|reviews/:id/related`, which picks the
 * newest across this one's categories and deals the slots round-robin when it
 * belongs to more than one. Nothing renders when the record is uncategorised or
 * every sibling is hidden — the footer is optional, it never breaks the page.
 */
export default function RelatedContent({ kind, item }: RelatedContentProps) {
  const returnToLink = useReturnToLink();
  const navigate = useNavigate();
  const { user } = useAuth();
  const config = KINDS[kind];
  const [related, setRelated] = useState<RelatedItem[]>([]);

  const identifier = item.slug || item.id;

  useEffect(() => {
    if (!identifier) return;
    const controller = new AbortController();
    let cancelled = false;

    config
      .fetch(identifier, { limit: LIMIT }, { signal: controller.signal })
      .then((data) => {
        if (!cancelled) setRelated(Array.isArray(data) ? data : []);
      })
      .catch((error: unknown) => {
        // An aborted request is the unmount/navigate path, not a failure.
        if (!cancelled && !isAbortError(error)) setRelated([]);
      });

    return () => {
      cancelled = true;
      controller.abort();
    };
    // `config` is a constant per `kind`; the request is keyed on the record and
    // the kind, so neither the object identity nor the refetching matters.
  }, [identifier, kind, config]);

  if (related.length === 0) return null;

  return (
    <section className="wine-detail__section related">
      <h2>{config.heading}</h2>

      {/* The listing's card grid, so the footer reads like the pages it links
          to; the whole card is the click target and opens the record. */}
      <div className="content-grid">
        {related.map((row) =>
          kind === "review" ? (
            <ReviewCard
              key={row.id}
              review={row as Review}
              currentUser={user}
              producerId={(row as Review).producer_id}
              onOpen={() =>
                navigate(returnToLink(config.detailPath(row.slug || row.id)))
              }
            />
          ) : (
            <ArticleCard
              key={row.id}
              article={row as Article}
              onOpen={() =>
                navigate(returnToLink(config.detailPath(row.slug || row.id)))
              }
            />
          ),
        )}
      </div>

      <Link to={config.seeAll} className="group-show-all related__see-all">
        See all →
      </Link>
    </section>
  );
}
