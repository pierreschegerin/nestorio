import { PlatformLogo } from "@/components/platform-logo";
import { reviewPlatforms } from "@/lib/sources/review-platforms";

export function ReviewSourcesCarousel() {
  const sources = reviewPlatforms.map(({ name, platform, enabled }) => {
    const isWordmark = platform === "google_reviews" || platform === "pagesjaunes";

    return (
      <li key={platform} className="review-sources-source">
        <PlatformLogo
          platform={platform}
          className={isWordmark ? "review-sources-wordmark" : "review-sources-icon"}
        />
        {isWordmark ? <span className="sr-only">{name}</span> : name}
        {!enabled && <small className="review-sources-status">À venir</small>}
      </li>
    );
  });

  return (
    <section id="sources" className="review-sources" aria-labelledby="review-sources-title">
      <div className="review-sources-header">
        <h2 id="review-sources-title">Vos sources d’avis</h2>
      </div>
      <div className="review-sources-viewport">
        <ul className="review-sources-list" role="list">
          {sources}
        </ul>
        <ul className="review-sources-list" aria-hidden="true">
          {sources}
        </ul>
      </div>
    </section>
  );
}
