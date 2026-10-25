import { useEffect, useState } from "react";
import { useParams, Link } from "react-router-dom";
import { authRequest } from "../../api/auth";
import PlayVideo from "../playvideo/playvideo";
import UploadedVideos from "./UploadedVideos";
import "../Video/Video.css";

export default function UploadedVideo() {
  const { videoId } = useParams();
  const [video, setVideo] = useState(null);
  const [error, setError] = useState("");
  useEffect(() => {
    let active = true; setVideo(null); setError("");
    authRequest(`/uploads/${videoId}`).then(result => { if (active) setVideo(result.video); }).catch(err => { if (active) setError(err.message); });
    return () => { active = false; };
  }, [videoId]);
  if (error) return <main className="creator-page"><p role="alert">{error}</p><Link to="/">Back to home</Link></main>;
  if (!video) return <p className="creator-page" role="status">Loading video...</p>;
  return <div className="video-page"><div className="video-left"><PlayVideo key={video.id} videoId={video.id} uploadedVideo={video} /></div><aside className="video-right"><UploadedVideos excludeId={video.id} heading="More from the community" /></aside></div>;
}
