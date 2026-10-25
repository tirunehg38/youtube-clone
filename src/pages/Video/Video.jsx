import React from "react";
import { useParams } from "react-router-dom";
import PlayVideo from "../playvideo/playvideo.jsx";
import Recomended from "../../Components/recomonded/recomended.jsx"; // optional related videos
import "./Video.css";

const Video = () => {
  const { videoId } = useParams(); // get videoId from URL

  return (
    <div className="video-page">
      {/* Left: main video */}
      <div className="video-left">
        <PlayVideo key={videoId} videoId={videoId} />
      </div>

      {/* Right: related videos */}
      <div className="video-right">
        <h2 className="related-heading">Related videos</h2>
        <Recomended key={videoId} videoId={videoId} />
      </div>
    </div>
  );
};

export default Video;
