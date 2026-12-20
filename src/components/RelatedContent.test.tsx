import { fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, useLocation } from "react-router-dom";
import RelatedContent from "./RelatedContent";
import type { RelatedKind } from "./RelatedContent";

/**
 * The "more articles" / "more reviews" footer shared by both detail pages:
 * the same cards as the /articles and /reviews listings, and a "See all"
 * link to the listing.
 */
const mockArticleRelated = vi.fn();
const mockReviewRelated = vi.fn();

vi.mock("../services/api", () => ({
  articlesApi: {
    related: (...args: unknown[]) => mockArticleRelated(...args),
  },
  reviewsApi: {
    related: (...args: unknown[]) => mockReviewRelated(...args),
  },
  likesApi: { toggle: vi.fn().mockResolvedValue({ liked: true, likes_count: 1 }) },
}));

// Anonymous: the like control renders read-only, so nothing hits the API.
vi.mock("../contexts/AuthContext", () => ({
  useAuth: () => ({ user: null, isAuthenticated: false, loading: false }),
}));

interface RelatedRow {
  id: number;
  slug: string;
  title: string;
  abstract?: string | null;
  comment?: string | null;
  author_name?: string | null;
  reviewer_name?: string | null;
  published_at?: string | null;
  images?: string[];
  likes_count?: number;
}

function makeRow(overrides: Partial<RelatedRow> = {}): RelatedRow {
  return {
    id: 1,
    slug: "hunter-valley-summer-whites",
    title: "Hunter Valley Series: Emerging summer whites",
    abstract: "Forget Semillon for a moment.",
    author_name: "Wine Words",
    reviewer_name: "Wine Words",
    published_at: "2026-08-05T05:43:00Z",
    likes_count: 2,
    ...overrides,
  };
}

const ARTICLE_ITEM = {
  id: 7,
  title: "Yangarra",
  slug: "yangarra-high-sands-grenache",
  status: "published",
};

const REVIEW_ITEM = {
  id: 8,
  title: "Yangarra High Sands Grenache 2017",
  slug: "yangarra-high-sands-grenache-2017",
  status: "published",
};

/** Renders the current pathname so card-open navigation is observable. */
function LocationProbe() {
  const location = useLocation();
  return <p data-testid="location">{location.pathname}</p>;
}

function renderFooter(
  kind: RelatedKind,
  rows: RelatedRow[] | Error,
  item: { id: number; slug: string } = ARTICLE_ITEM,
) {
  const mock = kind === "article" ? mockArticleRelated : mockReviewRelated;
  mock.mockReturnValue(
    rows instanceof Error ? Promise.reject(rows) : Promise.resolve(rows),
  );
  const base = `/${kind === "article" ? "articles" : "reviews"}`;

  return render(
    <MemoryRouter initialEntries={[`${base}/${item.slug}`]}>
      <LocationProbe />
      <RelatedContent kind={kind} item={item} />
    </MemoryRouter>,
  );
}

beforeEach(() => {
  mockArticleRelated.mockReset();
  mockReviewRelated.mockReset();
});

describe("RelatedContent", () => {
  it("asks the articles API for five related articles for this article's slug", async () => {
    renderFooter("article", [makeRow()]);

    expect(await screen.findByText("Hunter Valley Series: Emerging summer whites")).toBeInTheDocument();
    expect(mockArticleRelated).toHaveBeenCalledWith(
      "yangarra-high-sands-grenache",
      { limit: 5 },
      expect.objectContaining({ signal: expect.anything() }),
    );
  });

  it("asks the reviews API and previews the tasting note on the review page", async () => {
    renderFooter(
      "review",
      [
        makeRow({
          id: 11,
          slug: "emidio-pepe-2014",
          title: "Review: Emidio Pepe Montepulciano 2014",
          abstract: null,
          comment: "<p>Dark cherry, dried herb, a long finish.</p>",
          reviewer_name: "Anderson",
          author_name: null,
        }),
      ],
      REVIEW_ITEM,
    );

    expect(await screen.findByText("More reviews")).toBeInTheDocument();
    expect(mockReviewRelated).toHaveBeenCalledWith(
      "yangarra-high-sands-grenache-2017",
      { limit: 5 },
      expect.objectContaining({ signal: expect.anything() }),
    );
    // The review preview is the tasting note, tag-stripped, and the byline is
    // the reviewer rather than an article author.
    expect(screen.getByText("Dark cherry, dried herb, a long finish.")).toBeInTheDocument();
    expect(screen.getByText(/Anderson/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "See all →" })).toHaveAttribute(
      "href",
      "/reviews",
    );
  });

  it("renders one card per article with the title, preview and byline", async () => {
    renderFooter("article", [
      makeRow({ id: 1, title: "First" }),
      makeRow({ id: 2, slug: "second", title: "Second" }),
    ]);

    expect(await screen.findByText("First")).toBeInTheDocument();
    expect(screen.getByText("Second")).toBeInTheDocument();
    expect(screen.getAllByText("Forget Semillon for a moment.")).toHaveLength(2);
    expect(screen.getAllByText(/Wine Words/).length).toBeGreaterThan(0);
    // Like the /articles listing, the whole card is the click target and opens
    // its own article. `useReturnToLink` appends the `returnTo` breadcrumb
    // because the test is already on a detail page.
    fireEvent.click(screen.getByRole("button", { name: /First/ }));
    // `toHaveTextContent` matches on the normalised substring.
    expect(screen.getByTestId("location")).toHaveTextContent(
      "/articles/hunter-valley-summer-whites",
    );
  });

  it("shows the cover image on the card", async () => {
    renderFooter("article", [makeRow({ images: ["https://example.test/cover.png"] })]);

    await screen.findByText("Hunter Valley Series: Emerging summer whites");
    const thumb = document.querySelector(".wine-management__content-thumb");

    expect(thumb).not.toBeNull();
    expect(thumb).toHaveAttribute("src", "https://example.test/cover.png");
  });

  it("omits the card image when the article has no image", async () => {
    renderFooter("article", [makeRow({ images: [] })]);

    await screen.findByText("Hunter Valley Series: Emerging summer whites");
    expect(document.querySelector(".wine-management__content-thumb")).toBeNull();
  });

  it("links to the articles listing below the list", async () => {
    renderFooter("article", [makeRow()]);

    const seeAll = await screen.findByRole("link", { name: /see all/i });
    expect(seeAll).toHaveAttribute("href", "/articles");
  });

  it("renders nothing when there are no related articles", async () => {
    renderFooter("article", []);

    await waitFor(() => expect(mockArticleRelated).toHaveBeenCalled());
    expect(screen.queryByRole("heading", { name: "More articles" })).toBeNull();
  });

  it("renders nothing when the review has no related reviews", async () => {
    // An uncategorised review now falls back server-side, but an empty response
    // is still possible (nothing else visible yet); the footer must stay hidden.
    renderFooter("review", [], REVIEW_ITEM);

    await waitFor(() => expect(mockReviewRelated).toHaveBeenCalled());
    expect(screen.queryByRole("heading", { name: "More reviews" })).toBeNull();
  });

  it("renders nothing when the request fails", async () => {
    renderFooter("article", new Error("boom"));

    // waitFor settles the rejected promise inside act(), so the `.catch` state
    // update has already happened by the assertion.
    await waitFor(() => expect(mockArticleRelated).toHaveBeenCalled());
    expect(screen.queryByRole("heading", { name: "More articles" })).toBeNull();
  });
});
