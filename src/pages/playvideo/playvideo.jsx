import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import moment from "moment";
import ThumbUpOutlinedIcon from "@mui/icons-material/ThumbUpOutlined";
import ThumbUpIcon from "@mui/icons-material/ThumbUp";
import ThumbDownOutlinedIcon from "@mui/icons-material/ThumbDownOutlined";
import ThumbDownIcon from "@mui/icons-material/ThumbDown";
import ShareOutlinedIcon from "@mui/icons-material/ShareOutlined";
import { useAuth } from "../../context/AuthContext";
import { authRequest, mediaUrl } from "../../api/auth";
import UserAvatar from "../../components/UserAvatar";
import { API_KEY } from "../../data";
import Value_converter from "../../data";
import "./playvideo.css";

const emptyCommunity = { reaction: null, likes: 0, dislikes: 0, subscribed: false, comments: [], commentCount: 0 };

export default function PlayVideo({ videoId, uploadedVideo }) {
  const { currentUser } = useAuth();
  const [video, setVideo] = useState(null);
  const [channel, setChannel] = useState(null);
  const [youtubeComments, setYoutubeComments] = useState([]);
  const [community, setCommunity] = useState(emptyCommunity);
  const [loading, setLoading] = useState(true);
  const [ready, setReady] = useState(false);
  const [metadataError, setMetadataError] = useState("");
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const channelId = video?.snippet?.channelId;

  useEffect(() => {
    if (uploadedVideo) {
      setVideo({ snippet: { title: uploadedVideo.title, description: uploadedVideo.description, channelId: uploadedVideo.channelId, channelTitle: uploadedVideo.channelTitle, publishedAt: uploadedVideo.createdAt }, statistics: {} });
      setChannel({ snippet: { thumbnails: { default: { url: uploadedVideo.avatar } } }, statistics: {} });
      setLoading(false);
      return;
    }
    const controller = new AbortController();
    const { signal } = controller;
    async function request(resource, params) {
      const response = await fetch(`https://youtube.googleapis.com/youtube/v3/${resource}?${new URLSearchParams({ ...params, key: API_KEY })}`, { signal });
      const data = await response.json();
      if (!response.ok || data.error) throw new Error("Video details are unavailable. You can still try the player.");
      return data.items || [];
    }
    async function load() {
      setLoading(true); setMetadataError("");
      try {
        const [item] = await request("videos", { part: "snippet,statistics", id: videoId });
        if (!item) throw new Error("This video's details could not be found.");
        if (signal.aborted) return;
        setVideo(item);
        const [info] = await request("channels", { part: "snippet,statistics", id: item.snippet.channelId });
        if (!signal.aborted) setChannel(info || null);
      } catch (err) { if (!signal.aborted) setMetadataError(err.message); }
      finally { if (!signal.aborted) setLoading(false); }
    }
    load();
    request("commentThreads", { part: "snippet", videoId, maxResults: 20, textFormat: "plainText" })
      .then(items => { if (!signal.aborted) setYoutubeComments(items); })
      .catch(() => {});
    return () => controller.abort();
  }, [videoId, uploadedVideo]);

  useEffect(() => {
    let active = true;
    setReady(false); setCommunity(emptyCommunity); setError(""); setNotice("");
    authRequest(`/videos/${videoId}${channelId ? `?channelId=${encodeURIComponent(channelId)}` : ""}`)
      .then(result => { if (active) { setCommunity(result); setReady(true); } })
      .catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [videoId, channelId, currentUser?.id]);

  async function action(work) {
    if (!currentUser) { setError("Sign in to like, dislike, comment, or subscribe."); return; }
    if (busy || !ready) return;
    setBusy(true); setError(""); setNotice("");
    try { await work(); }
    catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  function react(reaction) {
    action(async () => {
      const result = await authRequest(`/videos/${videoId}/reaction`, "put", { reaction: community.reaction === reaction ? null : reaction });
      setCommunity(previous => ({ ...previous, ...result }));
    });
  }
  function subscribe() {
    action(async () => {
      const result = await authRequest(`/subscriptions/${encodeURIComponent(channelId)}`, "put", { subscribed: !community.subscribed, channelTitle: video.snippet.channelTitle });
      setCommunity(previous => ({ ...previous, ...result }));
      window.dispatchEvent(new Event("subscriptions-changed"));
    });
  }
  function postComment(event) {
    event.preventDefault();
    if (!comment.trim()) return;
    action(async () => {
      const { comment: saved } = await authRequest(`/videos/${videoId}/comments`, "post", { text: comment });
      setCommunity(previous => ({ ...previous, comments: [saved, ...previous.comments], commentCount: previous.commentCount + 1 }));
      setComment(""); setNotice("Comment posted.");
    });
  }
  function deleteComment(id) {
    action(async () => {
      await authRequest(`/videos/${videoId}/comments/${id}`, "delete", {});
      setCommunity(previous => ({ ...previous, comments: previous.comments.filter(item => item.id !== id), commentCount: previous.commentCount - 1 }));
    });
  }
  async function share() {
    setError(""); setNotice("");
    try {
      if (navigator.share) await navigator.share({ title: video?.snippet?.title || "Video", url: window.location.href });
      else { await navigator.clipboard.writeText(window.location.href); setNotice("Video link copied."); }
    } catch (err) { if (err.name !== "AbortError") setError("Could not share. Copy the address from your browser."); }
  }

  return <article className="play-video">
    <div className="video-wrapper">{uploadedVideo ? <video controls autoPlay playsInline preload="metadata" src={mediaUrl(uploadedVideo.mediaUrl)} aria-label={uploadedVideo.title} onError={() => setMetadataError("This video could not be played. Try an MP4 with H.264 video or a WebM file.")} /> : <iframe
      src={`https://www.youtube-nocookie.com/embed/${encodeURIComponent(videoId)}?autoplay=1`}
      allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
      referrerPolicy="strict-origin-when-cross-origin" allowFullScreen title={video?.snippet?.title || "YouTube video player"} />}</div>
    {metadataError && <p className="video-message" role="status">{metadataError}</p>}
    <h1 className="watch-title">{video?.snippet?.title || (loading ? "Loading video..." : "Watch video")}</h1>
    <div className="video-actions">
      <p className="video-meta">{video && <>{!uploadedVideo && <>{Value_converter(video.statistics?.viewCount || 0)} views · </>}{moment(video.snippet.publishedAt).fromNow()}</>}</p>
      <div className="action-icons" aria-label="Video actions">
        <button type="button" aria-pressed={community.reaction === "like"} disabled={busy || !ready} onClick={() => react("like")} title="Likes in this app">{community.reaction === "like" ? <ThumbUpIcon /> : <ThumbUpOutlinedIcon />}Like <span>{community.likes}</span></button>
        <button type="button" aria-pressed={community.reaction === "dislike"} disabled={busy || !ready} onClick={() => react("dislike")} title="Dislikes in this app">{community.reaction === "dislike" ? <ThumbDownIcon /> : <ThumbDownOutlinedIcon />}Dislike <span>{community.dislikes}</span></button>
        <button type="button" onClick={share}><ShareOutlinedIcon />Share</button>
      </div>
    </div>
    {error && <p role="alert" className="video-message error">{error} {!currentUser && <Link to="/login">Sign in</Link>}</p>}
    {notice && <p role="status" className="video-message">{notice}</p>}
    {channelId && <div className="publisher">
      <UserAvatar name={video.snippet.channelTitle} src={channel?.snippet?.thumbnails?.default?.url} size={42} />
      <div className="publisher-info"><h2>{video.snippet.channelTitle}</h2><p>{uploadedVideo ? "Community creator" : `${Value_converter(channel?.statistics?.subscriberCount || 0)} subscribers on YouTube`}</p></div>
      <button type="button" className="subscribe-btn" aria-pressed={community.subscribed} disabled={busy || !ready} onClick={subscribe}>{community.subscribed ? "Subscribed" : "Subscribe"}</button>
    </div>}
    {video?.snippet?.description && <details className="video-description"><summary>Description</summary><p>{video.snippet.description}</p></details>}
    <section className="video-comments" aria-label="Community comments">
      <h2>Community comments ({community.commentCount})</h2>
      {currentUser ? <form className="comment-form" onSubmit={postComment}>
        <label htmlFor="new-comment">Add a comment</label>
        <textarea id="new-comment" placeholder="Share your thoughts..." maxLength={2000} required value={comment} onChange={e => setComment(e.target.value)} disabled={busy || !ready} />
        <div><span>{comment.length}/2000</span><button disabled={busy || !ready || !comment.trim()}>{busy ? "Saving..." : "Comment"}</button></div>
      </form> : <p className="video-message"><Link to="/login">Sign in</Link> to join the conversation.</p>}
      {!ready && !error && <p role="status">Loading comments...</p>}
      {ready && !community.comments.length && <p className="video-meta">Be the first to comment.</p>}
      {community.comments.map(item => <div className="comment" key={item.id}>
        <UserAvatar name={item.name} src={item.avatar} size={36} />
        <div><h3>{item.name} <span>{moment(item.createdAt).fromNow()}</span></h3><p>{item.text}</p>
          {item.userId === currentUser?.id && <button type="button" className="comment-delete" disabled={busy} onClick={() => deleteComment(item.id)}>Delete</button>}
        </div>
      </div>)}
    </section>
    {!!youtubeComments.length && <section className="video-comments" aria-label="Comments from YouTube"><h2>Comments from YouTube</h2>
      {youtubeComments.map(item => {
        const text = item.snippet?.topLevelComment?.snippet;
        if (!text) return null;
        return <div className="comment" key={item.id}><UserAvatar name={text.authorDisplayName} src={text.authorProfileImageUrl} size={36} />
          <div><h3>{text.authorDisplayName} <span>{moment(text.publishedAt).fromNow()}</span></h3><p>{text.textOriginal}</p></div></div>;
      })}
    </section>}
  </article>;
}
