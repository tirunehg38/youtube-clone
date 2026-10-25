import React, { useEffect, useState, useCallback } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import { API_KEY } from "../../data";
import "./RecommendedVideos.css";
import { loadRelatedVideos } from "../../api/relatedVideos";

// High-quality fallback videos when YouTube Data API quota is exceeded or offline
const FALLBACK_RECOMMENDED_VIDEOS = [
  {
    id: "L_LUpnjgPso",
    snippet: {
      title: "React Full Course 2025 - 10 Hours of Pure Practical Modern React",
      channelTitle: "FreeCodeCamp.org",
      publishedAt: new Date(Date.now() - 3 * 24 * 60 * 60 * 1000).toISOString(),
      thumbnails: {
        medium: { url: "https://images.unsplash.com/photo-1633356122544-f134324a6cee?auto=format&fit=crop&w=640&q=80" },
      },
    },
    contentDetails: { duration: "PT45M12S" },
    statistics: { viewCount: "1482000" },
  },
  {
    id: "Ke90Tje7VS0",
    snippet: {
      title: "Building Full-Stack React 19 Applications with Modern Ecosystem",
      channelTitle: "Web Dev Simplified",
      publishedAt: new Date(Date.now() - 7 * 24 * 60 * 60 * 1000).toISOString(),
      thumbnails: {
        medium: { url: "https://images.unsplash.com/photo-1555066931-4365d14bab8c?auto=format&fit=crop&w=640&q=80" },
      },
    },
    contentDetails: { duration: "PT18M44S" },
    statistics: { viewCount: "824000" },
  },
  {
    id: "jfKfPfyJRdk",
    snippet: {
      title: "lofi hip hop radio 📚 - beats to relax/study to [Chill Beats Collection]",
      channelTitle: "Lofi Girl",
      publishedAt: new Date(Date.now() - 1 * 24 * 60 * 60 * 1000).toISOString(),
      thumbnails: {
        medium: { url: "https://images.unsplash.com/photo-1518709268805-4e9042af9f23?auto=format&fit=crop&w=640&q=80" },
      },
    },
    contentDetails: { duration: "PT3H20M00S" },
    statistics: { viewCount: "3540000" },
  },
  {
    id: "PkZNo7MFNFg",
    snippet: {
      title: "JavaScript Tutorial for Beginners: Complete Hands-On Guide",
      channelTitle: "Programming with Mosh",
      publishedAt: new Date(Date.now() - 14 * 24 * 60 * 60 * 1000).toISOString(),
      thumbnails: {
        medium: { url: "https://images.unsplash.com/photo-1579468118864-1b9ea3c0db4a?auto=format&fit=crop&w=640&q=80" },
      },
    },
    contentDetails: { duration: "PT1H12M05S" },
    statistics: { viewCount: "2940000" },
  },
  {
    id: "dQw4w9WgXcQ",
    snippet: {
      title: "Rick Astley - Never Gonna Give You Up (Official Music Video 4K Remaster)",
      channelTitle: "Rick Astley",
      publishedAt: new Date(Date.now() - 30 * 24 * 60 * 60 * 1000).toISOString(),
      thumbnails: {
        medium: { url: "https://images.unsplash.com/photo-1511671782779-c97d3d27a1d4?auto=format&fit=crop&w=640&q=80" },
      },
    },
    contentDetails: { duration: "PT3M33S" },
    statistics: { viewCount: "1590000000" },
  },
  {
    id: "fJ9rUzIMcZQ",
    snippet: {
      title: "Queen - Bohemian Rhapsody (Official Video Remastered)",
      channelTitle: "Queen Official",
      publishedAt: new Date(Date.now() - 45 * 24 * 60 * 60 * 1000).toISOString(),
      thumbnails: {
        medium: { url: "https://images.unsplash.com/photo-1470225620780-dba8ba36b745?auto=format&fit=crop&w=640&q=80" },
      },
    },
    contentDetails: { duration: "PT5M59S" },
    statistics: { viewCount: "1720000000" },
  },
  {
    id: "ScMzIvxBSi4",
    snippet: {
      title: "Fast & Furious 9 - Official Theatrical Action Trailer",
      channelTitle: "Universal Pictures",
      publishedAt: new Date(Date.now() - 60 * 24 * 60 * 60 * 1000).toISOString(),
      thumbnails: {
        medium: { url: "https://images.unsplash.com/photo-1536440136628-849c177e76a1?auto=format&fit=crop&w=640&q=80" },
      },
    },
    contentDetails: { duration: "PT3M50S" },
    statistics: { viewCount: "48200000" },
  },
  {
    id: "bMknfKXIFA8",
    snippet: {
      title: "React & Tailwind CSS Responsive Web Design Masterclass",
      channelTitle: "Traversy Media",
      publishedAt: new Date(Date.now() - 20 * 24 * 60 * 60 * 1000).toISOString(),
      thumbnails: {
        medium: { url: "https://images.unsplash.com/photo-1507238691740-187a5b1d37b8?auto=format&fit=crop&w=640&q=80" },
      },
    },
    contentDetails: { duration: "PT1H45M30S" },
    statistics: { viewCount: "950000" },
  },
];

// Helper: Parse ISO 8601 duration (PT1H2M30S -> 1:02:30 or PT4M15S -> 4:15)
export const formatDuration = (isoDuration) => {
  if (!isoDuration) return "";
  const match = isoDuration.match(/PT(?:(\d+)H)?(?:(\d+)M)?(?:(\d+)S)?/);
  if (!match) return "";

  const hours = match[1] ? parseInt(match[1], 10) : 0;
  const minutes = match[2] ? parseInt(match[2], 10) : 0;
  const seconds = match[3] ? parseInt(match[3], 10) : 0;

  const paddedSeconds = seconds < 10 ? `0${seconds}` : `${seconds}`;

  if (hours > 0) {
    const paddedMinutes = minutes < 10 ? `0${minutes}` : `${minutes}`;
    return `${hours}:${paddedMinutes}:${paddedSeconds}`;
  }
  return `${minutes}:${paddedSeconds}`;
};

// Helper: Format view counts (e.g. 1500000 -> 1.5M views)
export const formatViews = (views) => {
  if (views === undefined || views === null) return "";
  const num = Number(views);
  if (isNaN(num)) return views;

  if (num >= 1_000_000_000) {
    return `${(num / 1_000_000_000).toFixed(1).replace(/\.0$/, "")}B views`;
  }
  if (num >= 1_000_000) {
    return `${(num / 1_000_000).toFixed(1).replace(/\.0$/, "")}M views`;
  }
  if (num >= 1_000) {
    return `${(num / 1_000).toFixed(1).replace(/\.0$/, "")}K views`;
  }
  return `${num} views`;
};

// Helper: Format relative publish time with fallback
export const formatRelativeTime = (publishedAt) => {
  if (!publishedAt) return "";
  try {
    return moment(publishedAt).fromNow();
  } catch {
    const diffHours = Math.floor((Date.now() - new Date(publishedAt).getTime()) / 3600000);
    if (diffHours < 24) return `${diffHours || 1} hours ago`;
    return `${Math.floor(diffHours / 24)} days ago`;
  }
};

/**
 * RecommendedVideos Component
 * 
 * @param {'sidebar' | 'feed'} variant - Layout context ('sidebar' for PlayVideo page, 'feed' for Home page)
 * @param {string} videoId - Current video ID (for sidebar related videos)
 * @param {number|string} category - Category ID (for feed or category filtering)
 * @param {number} limit - Number of videos to fetch (defaults to 15 for sidebar, 24 for feed)
 */
export const RecommendedVideos = ({
  variant = "sidebar",
  videoId = null,
  category = 0,
  limit = 20,
}) => {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(true);
  const [quotaExceeded, setQuotaExceeded] = useState(false);
  const [errorMsg, setErrorMsg] = useState("");

  // Determine active viewing context
  const activeVariant = variant === "feed" ? "feed" : "sidebar";

  const fetchVideos = useCallback(async (signal) => {
    setLoading(true);
    setErrorMsg("");
    setQuotaExceeded(false);

    try {
      const categoryIdToQuery = category || 0;

      if (activeVariant === "sidebar" && videoId) {
        const related = await loadRelatedVideos(videoId, API_KEY, Math.min(limit, 15), signal);
        if (!signal?.aborted) {
          setVideos(related);
          if (!related.length) setErrorMsg("No matching videos were found for this topic.");
        }
        return;
      }

      // Fetch most popular videos in this category
      const maxResults = activeVariant === "sidebar" ? Math.min(limit, 15) : Math.min(limit, 30);
      const categoryParam = categoryIdToQuery ? `&videoCategoryId=${categoryIdToQuery}` : "";
      const apiUrl = `https://youtube.googleapis.com/youtube/v3/videos?part=snippet%2CcontentDetails%2Cstatistics&chart=mostPopular&maxResults=${maxResults}&regionCode=US${categoryParam}&key=${API_KEY}`;

      const response = await fetch(apiUrl, { signal });
      const data = await response.json();

      // Check for YouTube Data API Quota exhaustion (HTTP 403 / quotaExceeded)
      if (response.status === 403 || data?.error?.errors?.[0]?.reason === "quotaExceeded") {
        setQuotaExceeded(true);
        const filteredFallback = FALLBACK_RECOMMENDED_VIDEOS.filter((v) => v.id !== videoId);
        setVideos(filteredFallback);
        setLoading(false);
        return;
      }

      if (data?.items?.length > 0) {
        // Filter out the active video if currently playing
        const filtered = videoId
          ? data.items.filter((item) => (item.id?.videoId || item.id) !== videoId)
          : data.items;

        setVideos(filtered);
      } else {
        // If empty result from API, use curated fallback
        setVideos(FALLBACK_RECOMMENDED_VIDEOS.filter((v) => v.id !== videoId));
      }
    } catch (err) {
      if (signal?.aborted) return;
      if (activeVariant === "sidebar") {
        setVideos([]);
        setErrorMsg(err.message || "Could not load related videos.");
        return;
      }
      console.error("Error fetching recommended videos:", err);
      // Fallback on network or parsing error
      setQuotaExceeded(true);
      setVideos(FALLBACK_RECOMMENDED_VIDEOS.filter((v) => v.id !== videoId));
    } finally {
      if (!signal?.aborted) setLoading(false);
    }
  }, [activeVariant, category, limit, videoId]);

  useEffect(() => {
    const controller = new AbortController();
    fetchVideos(controller.signal);
    return () => controller.abort();
  }, [fetchVideos]);

  // Render Shimmer Skeletons while loading
  if (loading) {
    return (
      <div className="yt-recs-container">
        {activeVariant === "sidebar" ? (
          <div className="yt-recs-sidebar">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="yt-sidebar-skeleton-card">
                <div className="yt-sidebar-skeleton-thumb yt-skeleton" />
                <div className="yt-sidebar-skeleton-details">
                  <div className="yt-skeleton-line yt-skeleton" />
                  <div className="yt-skeleton-line short yt-skeleton" />
                  <div className="yt-skeleton-line tiny yt-skeleton" />
                </div>
              </div>
            ))}
          </div>
        ) : (
          <div className="yt-recs-feed-grid">
            {Array.from({ length: 8 }).map((_, idx) => (
              <div key={idx} className="yt-feed-skeleton-card">
                <div className="yt-feed-skeleton-thumb yt-skeleton" />
                <div className="yt-feed-skeleton-info">
                  <div className="yt-feed-skeleton-avatar yt-skeleton" />
                  <div className="yt-feed-skeleton-text">
                    <div className="yt-skeleton-line yt-skeleton" />
                    <div className="yt-skeleton-line short yt-skeleton" />
                    <div className="yt-skeleton-line tiny yt-skeleton" />
                  </div>
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    );
  }

  // Render Error state if no videos and not in quota fallback
  if (!loading && videos.length === 0 && errorMsg) {
    return (
      <div className="yt-recs-container">
        <div className="yt-recs-error-container">
          <h4>Unable to load recommendations</h4>
          <p>{errorMsg}</p>
          <button type="button" className="yt-recs-retry-btn" onClick={() => fetchVideos()}>
            Try again
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="yt-recs-container">
      {/* Graceful Quota / Offline Notice Banner */}
      {quotaExceeded && (
        <div className="yt-recs-quota-banner" role="status">
          <div style={{ display: "flex", alignItems: "center", gap: "8px" }}>
            <span className="yt-quota-badge">Notice</span>
            <span>YouTube Data API daily quota reached. Showing offline recommendations.</span>
          </div>
          <button type="button" className="yt-recs-retry-btn" onClick={() => fetchVideos()}>
            Retry
          </button>
        </div>
      )}

      {/* VIEWING CONTEXT 1: Sidebar Recommendations (PlayVideo Page) */}
      {activeVariant === "sidebar" && (
        <div className="yt-recs-sidebar">
          {videos.map((item) => {
            const vidId = item.id?.videoId || item.id;
            const snippet = item.snippet || {};
            const duration = formatDuration(item.contentDetails?.duration);
            const viewCount = formatViews(item.statistics?.viewCount);
            const timeAgo = formatRelativeTime(snippet.publishedAt);
            const thumbUrl =
              snippet.thumbnails?.medium?.url ||
              snippet.thumbnails?.high?.url ||
              snippet.thumbnails?.default?.url;

            return (
              <Link
                to={`/video/${vidId}`}
                key={vidId}
                className="yt-sidebar-card"
                title={snippet.title}
              >
                {/* Left: Thumbnail */}
                <div className="yt-sidebar-thumb-wrapper">
                  <img
                    src={thumbUrl}
                    alt={snippet.title}
                    className="yt-sidebar-thumb"
                    loading="lazy"
                    onError={(e) => {
                      e.target.src =
                        "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=320&q=80";
                    }}
                  />
                  {duration && <span className="yt-duration-badge">{duration}</span>}
                </div>

                {/* Right: Info */}
                <div className="yt-sidebar-details">
                  <h4 className="yt-sidebar-title">{snippet.title}</h4>
                  <p className="yt-sidebar-channel">{snippet.channelTitle}</p>
                  <p className="yt-sidebar-meta">
                    {viewCount && <span>{viewCount}</span>}
                    {viewCount && timeAgo && <span>•</span>}
                    {timeAgo && <span>{timeAgo}</span>}
                  </p>
                </div>
              </Link>
            );
          })}
        </div>
      )}

      {/* VIEWING CONTEXT 2: Main Feed Recommendations (Home Page) */}
      {activeVariant === "feed" && (
        <div className="yt-recs-feed-grid">
          {videos.map((item) => {
            const vidId = item.id?.videoId || item.id;
            const snippet = item.snippet || {};
            const duration = formatDuration(item.contentDetails?.duration);
            const viewCount = formatViews(item.statistics?.viewCount);
            const timeAgo = formatRelativeTime(snippet.publishedAt);
            const thumbUrl =
              snippet.thumbnails?.high?.url ||
              snippet.thumbnails?.medium?.url ||
              snippet.thumbnails?.default?.url;

            const avatarSeed = snippet.channelTitle || snippet.channelId || "yt";
            const channelAvatar = `https://api.dicebear.com/7.x/initials/svg?seed=${encodeURIComponent(
              avatarSeed
            )}&backgroundColor=272727&textColor=ffffff`;

            return (
              <Link
                to={`/video/${vidId}`}
                key={vidId}
                className="yt-feed-card"
                title={snippet.title}
              >
                {/* Top: 16:9 Thumbnail */}
                <div className="yt-feed-thumb-wrapper">
                  <img
                    src={thumbUrl}
                    alt={snippet.title}
                    className="yt-feed-thumb"
                    loading="lazy"
                    onError={(e) => {
                      e.target.src =
                        "https://images.unsplash.com/photo-1618005182384-a83a8bd57fbe?auto=format&fit=crop&w=640&q=80";
                    }}
                  />
                  {duration && <span className="yt-duration-badge">{duration}</span>}
                </div>

                {/* Bottom: Info Row */}
                <div className="yt-feed-info-row">
                  <img
                    src={channelAvatar}
                    alt={snippet.channelTitle}
                    className="yt-feed-channel-avatar"
                  />
                  <div className="yt-feed-details">
                    <h3 className="yt-feed-title">{snippet.title}</h3>
                    <p className="yt-feed-channel">{snippet.channelTitle}</p>
                    <p className="yt-feed-meta">
                      {viewCount && <span>{viewCount}</span>}
                      {viewCount && timeAgo && <span>•</span>}
                      {timeAgo && <span>{timeAgo}</span>}
                    </p>
                  </div>
                </div>
              </Link>
            );
          })}
        </div>
      )}
    </div>
  );
};

export default RecommendedVideos;
