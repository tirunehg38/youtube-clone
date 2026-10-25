import { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import PlayCircleOutlineIcon from "@mui/icons-material/PlayCircleOutline";
import UserAvatar from "../../components/UserAvatar";
import { authRequest } from "../../api/auth";
import moment from "moment";
import "./Creator.css";

export default function UploadedVideos({ excludeId = "", heading = "From the community", channelId = "" }) {
  const [videos, setVideos] = useState([]);
  useEffect(() => {
    let active = true;
    authRequest(`/uploads${channelId ? `?channelId=${encodeURIComponent(channelId)}` : ""}`).then(result => { if (active) setVideos(result.videos.filter(v => v.id !== excludeId)); }).catch(() => {});
    return () => { active = false; };
  }, [excludeId, channelId]);
  if (!videos.length) return null;
  return <section className="community-feed"><h2>{heading}</h2><div className="community-grid">{videos.map(video => <Link className="community-card" key={video.id} to={`/uploads/${video.id}`}>
    <div className="community-thumbnail"><PlayCircleOutlineIcon /><span>{video.title}</span></div>
    <div className="community-card-info"><UserAvatar name={video.channelTitle} src={video.avatar} size={34} /><div><h3>{video.title}</h3><p>{video.channelTitle}</p><p>{moment(video.createdAt).fromNow()}</p></div></div>
  </Link>)}</div></section>;
}
