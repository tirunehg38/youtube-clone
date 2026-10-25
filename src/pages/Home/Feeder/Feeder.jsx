import React from "react";
import UploadedVideos from "../../Creator/UploadedVideos";
import RecommendedVideos from "../../../Components/RecommendedVideos/RecommendedVideos";

const Feeder = ({ category }) => {
  return <><UploadedVideos /><RecommendedVideos variant="feed" category={category} limit={32} /></>;
};

export default Feeder;
