import { useParams } from "react-router-dom";
import UploadedVideos from "./UploadedVideos";
export default function Channel() {
  const { channelId } = useParams();
  return <main className="creator-page"><h1>Channel videos</h1><UploadedVideos channelId={channelId} heading="Uploads" /></main>;
}
