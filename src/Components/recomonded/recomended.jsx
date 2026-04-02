import './recumended.css';
import { useEffect, useState } from 'react';
import axios from 'axios';
import { API_KEY } from '../../data';
import { Link } from 'react-router-dom';
import Value_converter from '../../data';

const Recomended = ({ videoId }) => {
  const [videos, setVideos] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!videoId) return;

    const getApiErrorMessage = (err) => {
      // Axios: err.response.data.error.message is the YouTube Data API message.
      const apiMsg = err?.response?.data?.error?.message;
      const apiReason = err?.response?.data?.error?.errors?.[0]?.reason;
      return apiMsg
        ? apiReason
          ? `${apiMsg} (${apiReason})`
          : apiMsg
        : err?.message || 'Unknown error';
    };

    const fetchRecommended = async () => {
      setLoading(true);
      setError('');

      try {
        // 1) Try related videos endpoint for closest match.
        let relatedVideos = [];
        try {
          const relatedRes = await axios.get(
            "https://www.googleapis.com/youtube/v3/search",
            {
              params: {
                part: "snippet",
                relatedToVideoId: videoId,
                type: "video",
                maxResults: 10,
                key: API_KEY,
              },
            }
          );

          relatedVideos = (relatedRes.data.items || [])
            .map((item) => ({
              id: item.id?.videoId,
              snippet: item.snippet,
            }))
            .filter((item) => item.id && item.id !== videoId);
        } catch (err) {
          console.warn("Recommended related fetch failed:", err);
        }

        if (relatedVideos.length > 0) {
          setVideos(relatedVideos);
          setError('');
          return;
        }

        // 2) Fallback: category-based popular videos if related call failed/empty.
        const videoRes = await axios.get(
          "https://www.googleapis.com/youtube/v3/videos",
          {
            params: {
              part: "snippet",
              id: videoId,
              key: API_KEY,
            },
          }
        );

        const categoryId = videoRes.data.items?.[0]?.snippet?.categoryId;
        if (!categoryId) {
          setVideos([]);
          setError('Could not find the video category to load recommendations.');
          return;
        }

        const popularRes = await axios.get(
          "https://www.googleapis.com/youtube/v3/videos",
          {
            params: {
              part: "snippet,statistics",
              chart: "mostPopular",
              regionCode: "US",
              videoCategoryId: categoryId,
              maxResults: 10,
              key: API_KEY,
            },
          }
        );

        const filtered = (popularRes.data.items || [])
          .filter((item) => item.id !== videoId)
          .map((item) => ({
            id: item.id,
            snippet: item.snippet,
            statistics: item.statistics,
          }));

        setVideos(filtered || []);
        setError('');
      } catch (err) {
        console.error("Recommended fetch error:", err);
        setVideos([]);
        setError(`Failed to load recommended videos: ${getApiErrorMessage(err)}`);
      } finally {
        setLoading(false);
      }
    };

    fetchRecommended();
  }, [videoId]);

  return (
    <div className="recumended">
      {loading && <p>Loading...</p>}
      {!loading && error && <p>{error}</p>}
      {!loading && !error && videos.length === 0 && <p>No videos found.</p>}

      {videos.map((item) => (
        <Link
          to={`/video/${item.id}`}  // ✅ FIXED ROUTE
          key={item.id}
          className="side-video-list"
        >
          <img
            src={
              item.snippet?.thumbnails?.medium?.url ||
              item.snippet?.thumbnails?.default?.url
            }
            alt={item.snippet?.title || 'Recommended video'}
          />

          <div className="side-video-info">
            <h4>{item.snippet?.title}</h4>
            <p>{item.snippet?.channelTitle}</p>
            <p>
              {Value_converter(item.statistics?.viewCount || 0)} Views
            </p>
          </div>
        </Link>
      ))}
    </div>
  );
};

export default Recomended;
