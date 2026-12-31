import { Link, useNavigate } from "react-router-dom";
import { useEffect, useState } from "react";
import { articlesApi, reviewsApi, statsApi } from "../services/api";
import { useAuth } from "../contexts/AuthContext";
import { canManageWinesRole } from "../constants/roles";
import DetailHero from "./DetailHero";
import ArticleCard from "./ArticleCard";
import ReviewCard from "./ReviewCard";
import ArticleTable from "./ArticleTable";
import ReviewTable from "./ReviewTable";
import useViewMode from "../hooks/useViewMode";
import { ViewModeToggle } from "./viewMode";
import { SearchInput, AdvancedSearchFilters } from "./search";
import { isAbortError } from "../hooks/useSearch";
import { useReturnToLink } from "../hooks/useReturnToLink";
import {
  effectiveSearchTerm,
  MIN_SEARCH_LENGTH,
} from "../services/searchParams";
import { errorMessage } from "../utils/errors";
import type { Article } from "../types/article";
import type { Review } from "../types/review";
import type { Stats } from "../types/stats";

/** One promo card on the dashboard. `statKey` indexes the API stats payload. */
interface DashboardCard {
  title: string;
  statKey: keyof Stats;
  tone: "neutral" | "gold" | "rose";
  to: string;
  cta: string;
}

const dashboardCards: DashboardCard[] = [
  {
    title: "Producers",
    statKey: "producers",
    tone: "neutral",
    to: "/producers",
    cta: "Browse wineries →",
  },
  {
    title: "Wines",
    statKey: "wines",
    tone: "gold",
    to: "/wines",
    cta: "Explore the catalogue →",
  },
  {
    title: "Reviews",
    statKey: "reviews",
    tone: "rose",
    to: "/reviews",
    cta: "Read reviews →",
  },
  {
    title: "Articles",
    statKey: "articles",
    tone: "gold",
    to: "/articles",
    cta: "Read articles →",
  },
];

const EMPTY_STATS: Stats = { producers: 0, wines: 0, reviews: 0, articles: 0 };

/** Rails returns either a bare array or a paginated envelope; keep the array. */
function asArray<T>(response: T[] | { items?: T[] }): T[] {
  return Array.isArray(response) ? response : (response.items ?? []);
}

/**
 * The dashboard search previews this many rows per content type; anything
 * beyond it is reachable through the "see all" link on the full listing.
 */
const SEARCH_PREVIEW_PER_TYPE = 6;

interface SearchResults {
  reviews: Review[];
  reviewTotal: number;
  articles: Article[];
  articleTotal: number;
}

const EMPTY_SEARCH_RESULTS: SearchResults = {
  reviews: [],
  reviewTotal: 0,
  articles: [],
  articleTotal: 0,
};

/**
 * Rows plus the server's own total. The preview only asks for a handful of
 * rows, so `total_count` is what lets the section say "Reviews (12)" and offer
 * a "see all" link that is honest about how much is left.
 */
function asList<T>(response: T[] | { items?: T[]; total_count?: number }): {
  items: T[];
  total: number;
} {
  if (Array.isArray(response))
    return { items: response, total: response.length };
  const items = response.items ?? [];
  return { items, total: response.total_count ?? items.length };
}

function Dashboard() {
  const { user } = useAuth();
  const navigate = useNavigate();
  const returnToLink = useReturnToLink();
  const [stats, setStats] = useState<Stats>(EMPTY_STATS);
  const [recentArticles, setRecentArticles] = useState<Article[]>([]);
  const [recentReviews, setRecentReviews] = useState<Review[]>([]);
  // Loading / failure state for the two "Latest" rails. Without these the
  // sections simply stay hidden until data arrives — and stay hidden when the
  // API is unreachable — so the page shows nothing either way.
  const [loadingReviews, setLoadingReviews] = useState(true);
  const [loadingArticles, setLoadingArticles] = useState(true);
  const [reviewsError, setReviewsError] = useState<string | null>(null);
  const [articlesError, setArticlesError] = useState<string | null>(null);
  // Page-level search over reviews and articles.
  const [searchInput, setSearchInput] = useState("");
  const [searchResults, setSearchResults] =
    useState<SearchResults>(EMPTY_SEARCH_RESULTS);
  const [searching, setSearching] = useState(false);
  const [searchError, setSearchError] = useState<string | null>(null);
  const [advancedOpen, setAdvancedOpen] = useState(false);
  const [advancedSearchRevision, setAdvancedSearchRevision] = useState(0);
  // Cards / List preference for the search previews and the latest rails,
  // persisted per page so it survives a trip to a detail page and back.
  const [viewMode, setViewMode] = useViewMode(
    "wine-words:view-mode:dashboard",
    "cards",
  );
  // Management access for the current user.
  const canManage = canManageWinesRole(user);
  // Inline editing state for reviews/articles (mirroring listing pages).
  const [editingItem, setEditingItem] = useState<Article | Review | null>(null);
  // Whether the shared panel's form is expanded (the panel header's
  // "Hide form" / "Show form" toggle), separate from whether the panel is
  // shown at all.
  const [formExpanded, setFormExpanded] = useState(true);
  const [searchReviews, setSearchReviews] = useState(true);
  const [searchArticles, setSearchArticles] = useState(true);
  const [advancedFilters, setAdvancedFilters] = useState<Record<string, any>>(
    {},
  );
  // Blank until the term is long enough to be worth a request, matching the
  // reviews/articles listings (and keeping the API off one-letter searches).
  const searchTerm = effectiveSearchTerm(searchInput, MIN_SEARCH_LENGTH);
  // A search is active when there is a term OR advanced filters; results then
  // replace the latest rails.
  const hasAdvancedFilters = Object.keys(advancedFilters).length > 0;
  const searchActive = searchTerm !== "" || hasAdvancedFilters;

  useEffect(() => {
    statsApi
      .get()
      .then(setStats)
      .catch(() => setStats(EMPTY_STATS));
    articlesApi
      .list()
      .then((data) => {
        setRecentArticles(asArray(data).slice(0, 10));
        setArticlesError(null);
      })
      .catch((error: unknown) => {
        setRecentArticles([]);
        setArticlesError(errorMessage(error, "Failed to load articles"));
      })
      .finally(() => setLoadingArticles(false));
    reviewsApi
      .all()
      .then((data) => {
        setRecentReviews(asArray(data).slice(0, 10));
        setReviewsError(null);
      })
      .catch((error: unknown) => {
        setRecentReviews([]);
        setReviewsError(errorMessage(error, "Failed to load reviews"));
      })
      .finally(() => setLoadingReviews(false));
  }, []);

  // Search both content types for the typed term and/or the advanced filters.
  // One request each, in parallel, both abortable: a superseded search's
  // response must not overwrite the newer one, and clearing everything must
  // not leave results behind.
  useEffect(() => {
    const hasFilters = Object.keys(advancedFilters).length > 0;
    if (!searchTerm && !hasFilters) {
      setSearchResults(EMPTY_SEARCH_RESULTS);
      setSearchError(null);
      setSearching(false);
      return;
    }
    const controller = new AbortController();
    let cancelled = false;
    setSearching(true);
    setSearchError(null);
    // `page: 1` is what makes the endpoint paginate — without it Rails returns
    // the whole array (no `total_count`), so the preview would be unbounded and
    // could not offer a "see all".
    const listParams = {
      ...advancedFilters,
      // A filters-only search omits the term entirely rather than sending an
      // empty `q=`. Use `q` for similarity-based advanced search.
      ...(searchTerm ? { q: searchTerm } : {}),
      page: 1,
      per_page: SEARCH_PREVIEW_PER_TYPE,
    };
    Promise.all([
      reviewsApi.all(listParams, { signal: controller.signal }),
      articlesApi.list(listParams, { signal: controller.signal }),
    ])
      .then(([reviewResponse, articleResponse]) => {
        if (cancelled) return;
        const reviews = asList(reviewResponse);
        const articles = asList(articleResponse);
        setSearchResults({
          reviews: reviews.items,
          reviewTotal: reviews.total,
          articles: articles.items,
          articleTotal: articles.total,
        });
      })
      .catch((error: unknown) => {
        // An abort is the expected outcome of a superseded search.
        if (cancelled || isAbortError(error)) return;
        setSearchResults(EMPTY_SEARCH_RESULTS);
        setSearchError(errorMessage(error, "Search failed"));
      })
      .finally(() => {
        if (!cancelled) setSearching(false);
      });
    return () => {
      cancelled = true;
      controller.abort();
    };
  }, [searchTerm, advancedFilters, advancedSearchRevision]);

  // Handlers for inline actions on reviews/articles (dashboard preview).
  const handleStatusChange = async (item: Article | Review, next: string) => {
    if (next === (item as Article).status || next === (item as Review).status)
      return;
    try {
      if ("wine_name" in item) {
        // It's a review
        await reviewsApi.updateStatus(item.id, { status: next });
      } else {
        // It's an article
        const payload =
          next === "published" && !(item as Article).published_at
            ? { status: next, published_at: new Date().toISOString() }
            : { status: next };
        await articlesApi.updateStatus(item.id, payload);
      }
      // Refresh the relevant list
      setSearchResults((prev) => ({
        ...prev,
        reviews: prev.reviews.map((r) =>
          r.id === item.id ? { ...r, status: next } : r,
        ),
        articles: prev.articles.map((a) =>
          a.id === item.id ? { ...a, status: next } : a,
        ),
      }));
      setRecentReviews((prev) =>
        prev.map((r) => (r.id === item.id ? { ...r, status: next } : r)),
      );
      setRecentArticles((prev) =>
        prev.map((a) => (a.id === item.id ? { ...a, status: next } : a)),
      );
    } catch (err) {
      alert((err as Error).message || "Failed to update status");
    }
  };

  const handleEdit = (item: Article | Review) => {
    setEditingItem(item);
  };

  const handleDelete = async (id: number) => {
    if (!window.confirm("Delete this item?")) return;
    try {
      // We need to know if it's a review or article; we'll try both
      await Promise.all([
        reviewsApi.destroy(id).catch(() => {}),
        articlesApi.destroy(id).catch(() => {}),
      ]);
      setSearchResults((prev) => ({
        ...prev,
        reviews: prev.reviews.filter((r) => r.id !== id),
        articles: prev.articles.filter((a) => a.id !== id),
      }));
      setRecentReviews((prev) => prev.filter((r) => r.id !== id));
      setRecentArticles((prev) => prev.filter((a) => a.id !== id));
    } catch (err) {
      alert((err as Error).message || "Failed to delete");
    }
  };

  return (
    <main className="wine-app">
      <DetailHero
        className="wine-app__detail-hero--trade"
        kicker=""
        title="Welcome to Wine Words"
        intro=""
        actions={null}
      />
      {!user && (
        <p className="dashboard__sign-in-prompt">
          <Link className="text-link" to="/login">
            Sign in or create an account
          </Link>{" "}
          to save tasting profiles and write reviews.
        </p>
      )}
      <section
        className="dashboard__search"
        aria-label="Search reviews and articles"
      >
        <div className="dashboard-search-toolbar">
          {/* 1. Search text box on the left */}
          {!advancedOpen && (
            <div className="dashboard-search-input-wrapper">
              <SearchInput
                id="dashboard-search"
                placeholder="Search reviews and articles…"
                onChange={setSearchInput}
              />
            </div>
          )}

          {/* 2. Advanced search button in the middle */}
          <div className="advanced-search-toggle-row">
            <button
              type="button"
              className="advanced-search-toggle"
              onClick={() => {
                const next = !advancedOpen;
                setAdvancedOpen(next);
                setFormExpanded(next);
                // Entering one search mode clears the other, exactly as the
                // /wines search does between its simple and advanced modes.
                if (next) setSearchInput("");
                else setAdvancedFilters({});
              }}
              aria-expanded={advancedOpen}
            >
              {advancedOpen ? "Hide advanced search" : "Advanced search →"}
            </button>
          </div>

          {/* 3. View (Cards/List) on the right */}
          <div className="listing-toolbar listing-toolbar--end">
            <ViewModeToggle
              value={viewMode}
              onChange={setViewMode}
              ariaLabel="Dashboard view"
            />
          </div>
        </div>

        {/* The advanced panel is independent of the search term: it can be
            opened before typing anything, and its filter changes re-run the
            search once a term exists. The panel itself is the shared advanced
            search (the /wines visual); only the content-type picker is
            dashboard-specific. */}
        {advancedOpen && (
          <div className="dashboard__advanced-area">
            <div className="dashboard__advanced-contenttypes">
              <h4>Content types</h4>
              <div className="dashboard__advanced-checkboxes">
                <label>
                  <input
                    type="checkbox"
                    checked={searchReviews}
                    onChange={(e) => setSearchReviews(e.target.checked)}
                    disabled={searching}
                  />
                  Search reviews
                </label>
                <label>
                  <input
                    type="checkbox"
                    checked={searchArticles}
                    onChange={(e) => setSearchArticles(e.target.checked)}
                    disabled={searching}
                  />
                  Search articles
                </label>
              </div>
              <p className="dashboard__advanced-note">
                Both types are selected by default. Clear one to search only
                that content type.
              </p>
            </div>

            <AdvancedSearchFilters
              title="Advanced Search"
              open={formExpanded}
              onToggleOpen={setFormExpanded}
              initialFilters={advancedFilters}
              onChange={setAdvancedFilters}
              submitLabel="Search"
              onSubmit={(filters) => {
                setAdvancedFilters(filters);
                setAdvancedSearchRevision((revision) => revision + 1);
              }}
              onClear={() => setAdvancedFilters({})}
            />
          </div>
        )}

        {searchActive && (
          <div className="dashboard__search-results">
            <p className="dashboard__search-status" role="status">
              {searching
                ? "Searching…"
                : (searchError ??
                  (!searchResults.reviews.length &&
                  !searchResults.articles.length
                    ? searchTerm
                      ? `No reviews or articles match “${searchTerm}”.`
                      : "No reviews or articles match your filters."
                    : ""))}
            </p>

            {searchResults.reviews.length > 0 && (
              <>
                <h2 className="dashboard__search-heading">
                  Reviews ({searchResults.reviewTotal})
                  {searchTerm &&
                    searchResults.reviewTotal >
                      searchResults.reviews.length && (
                      <Link
                        className="dashboard__search-all"
                        to={`/reviews?query=${encodeURIComponent(searchTerm)}`}
                      >
                        See all reviews →
                      </Link>
                    )}
                </h2>
                {viewMode === "list" ? (
                  <ReviewTable
                    reviews={searchResults.reviews}
                    canManage={canManage}
                    user={user}
                    currentUser={user}
                    onStatusChange={handleStatusChange}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ) : (
                  <div className="content-grid">
                    {searchResults.reviews.map((review) => (
                      <ReviewCard
                        key={review.id}
                        review={review}
                        query={searchTerm}
                        onOpen={() =>
                          navigate(
                            returnToLink(
                              `/reviews/${review.slug || review.id}`,
                            ),
                          )
                        }
                        currentUser={user}
                        producerId={review.producer_id ?? null}
                      />
                    ))}
                  </div>
                )}
              </>
            )}

            {searchResults.articles.length > 0 && (
              <>
                <h2 className="dashboard__search-heading">
                  Articles ({searchResults.articleTotal})
                  {searchTerm &&
                    searchResults.articleTotal >
                      searchResults.articles.length && (
                      <Link
                        className="dashboard__search-all"
                        to={`/articles?query=${encodeURIComponent(searchTerm)}`}
                      >
                        See all articles →
                      </Link>
                    )}
                </h2>
                {viewMode === "list" ? (
                  <ArticleTable
                    articles={searchResults.articles}
                    canManage={canManage}
                    user={user}
                    onStatusChange={handleStatusChange}
                    onEdit={handleEdit}
                    onDelete={handleDelete}
                  />
                ) : (
                  <div className="content-grid">
                    {searchResults.articles.map((article) => (
                      <ArticleCard
                        key={article.id}
                        article={article}
                        query={searchTerm}
                        onOpen={() =>
                          navigate(
                            returnToLink(
                              `/articles/${article.slug || article.id}`,
                            ),
                          )
                        }
                      />
                    ))}
                  </div>
                )}
              </>
            )}
          </div>
        )}
      </section>

      {/* <div className="content-grid dashboard__stats-grid">
        {dashboardCards.map((card) => (
          <Link key={card.title} to={card.to} className="dashboard__stat-card">
            <div
              className={`dashboard__stat-card-band dashboard__stat-card-band--${card.tone}`}
            />
            <div className="dashboard__stat-card-body">
              <h2 className="dashboard__stat-card-title">{card.title}</h2>
              <p className="dashboard__stat-card-copy">
                {stats[card.statKey] || 0} {card.title.toLowerCase()} in the
                library.
              </p>
              <span className="dashboard__stat-card-cta">{card.cta}</span>
            </div>
          </Link>
        ))}
      </div> */}

      {/* While a term is being searched the listing sections step aside, so the
          page shows the results rather than two competing collections. */}
      {!searchActive &&
        (loadingReviews || recentReviews.length > 0 || reviewsError) && (
          <>
            <h2 className="dashboard__section-title">Latest Reviews</h2>
            {loadingReviews ? (
              <p className="wine-management__loading" role="status">
                Loading reviews…
              </p>
            ) : recentReviews.length > 0 ? (
              viewMode === "list" ? (
                <ReviewTable
                  reviews={recentReviews}
                  canManage={canManage}
                  user={user}
                  currentUser={user}
                  onStatusChange={handleStatusChange}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ) : (
                <div className="content-grid">
                  {recentReviews.map((review) => (
                    <ReviewCard
                      key={review.id}
                      review={review}
                      onOpen={() =>
                        navigate(
                          returnToLink(`/reviews/${review.slug || review.id}`),
                        )
                      }
                      currentUser={user}
                      producerId={review.producer_id ?? null}
                    />
                  ))}
                </div>
              )
            ) : (
              <p className="wine-management__error" role="status">
                {reviewsError}
              </p>
            )}
          </>
        )}

      {!searchActive &&
        (loadingArticles || recentArticles.length > 0 || articlesError) && (
          <>
            <h2 className="dashboard__section-title">Latest Articles</h2>
            {loadingArticles ? (
              <p className="wine-management__loading" role="status">
                Loading articles…
              </p>
            ) : recentArticles.length > 0 ? (
              viewMode === "list" ? (
                <ArticleTable
                  articles={recentArticles}
                  canManage={canManage}
                  user={user}
                  onStatusChange={handleStatusChange}
                  onEdit={handleEdit}
                  onDelete={handleDelete}
                />
              ) : (
                <div className="content-grid dashboard__content-grid">
                  {recentArticles.map((article) => (
                    <ArticleCard
                      key={article.id}
                      article={article}
                      onOpen={() =>
                        navigate(
                          returnToLink(
                            `/articles/${article.slug || article.id}`,
                          ),
                        )
                      }
                    />
                  ))}
                </div>
              )
            ) : (
              <p className="wine-management__error" role="status">
                {articlesError}
              </p>
            )}
          </>
        )}
    </main>
  );
}

export default Dashboard;
