import { useParams, Link, useSearchParams } from "react-router-dom";
import { useEffect, useState } from "react";
import "./search.css";
import moment from "moment";
import { API_KEY } from "../../data";

const Search = ({ sidebar }) => {
  const { query } = useParams();
  const [params] = useSearchParams();
  const channel = params.get("channel") || "";
  const [data, setData] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

   
  useEffect(() => {
    const controller = new AbortController();
    const fetchSearchResults = async () => {
      setLoading(true); setError(""); setData([]);
      try {
        const url = `https://youtube.googleapis.com/youtube/v3/search?${new URLSearchParams({ part: "snippet", type: "video", q: query, maxResults: "50", key: API_KEY, ...(channel ? { channelId: channel } : {}) })}`;
        const res = await fetch(url, { signal: controller.signal });
        const result = await res.json();
        if (!res.ok || result.error) throw new Error("Search is unavailable. Please try again later.");
        if (!controller.signal.aborted) setData(result.items || []);
      } catch (err) { if (!controller.signal.aborted) setError(err.message); }
      finally { if (!controller.signal.aborted) setLoading(false); }
    };
    fetchSearchResults();
    return () => controller.abort();
  }, [query, channel]);

  return (

   
<div className="yt-search-layout">

  <div className={`yt-search-grid ${sidebar ? "" : "yt-search-grid-expand"}`}>
    {loading && <p role="status">Searching...</p>}
    {error && <p role="alert">{error}</p>}
    {!loading && !error && !data.length && <p>No matching videos found.</p>}
    {data.map((item) => (
      <Link
        key={item.id.videoId}
        to={`/video/${item.id.videoId}`}
        className="yt-video-card"
      >
        <img
          src={item.snippet.thumbnails.medium.url}
          alt={item.snippet.title}
          className="yt-video-thumb"
        />

        <div className="yt-video-meta">
          <h1 className="yt-video-title">
            {item.snippet.title}
          </h1>
          <h3 className="yt-video-channel">
            {item.snippet.channelTitle}
          </h3>
          <p className="yt-video-date">
            {moment(item.snippet.publishedAt).fromNow()}
          </p>
        </div>
      </Link>
    ))}

  </div>
</div>


    
  );
};

export default Search;
