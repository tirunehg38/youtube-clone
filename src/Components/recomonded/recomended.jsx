import React from "react";
import RecommendedVideos from "../RecommendedVideos/RecommendedVideos";

const Recomended = ({ videoId, category }) => {
  return <RecommendedVideos variant="sidebar" videoId={videoId} category={category} />;
};

export default Recomended;
