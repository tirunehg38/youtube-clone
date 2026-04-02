import { useParams, Link } from "react-router-dom";
import { useEffect, useState } from "react";
import Sidebar from '../sidebar/Sidebar.jsx'
import "./search.css";
import moment from "moment";
import { API_KEY } from "../../data";

const Search = ({ sidebar }) => {
  const { query } = useParams();
  const [data, setData] = useState([]);
 const [category , setCategory] = useState(0);
   
  useEffect(() => {
    const fetchSearchResults = async () => {
      const url = `https://youtube.googleapis.com/youtube/v3/search?part=snippet&type=video&q=${query}&maxResults=100&key=${API_KEY}`;
      const res = await fetch(url);
      const result = await res.json();
      setData(result.items || []);
    };

    fetchSearchResults();
  }, [query]);

  return (

   
<div className="yt-search-layout">
  <Sidebar 
    sidebar={sidebar}
    category={category}
    setcategory={setCategory}
  />

  <div className={`yt-search-grid ${sidebar ? "" : "yt-search-grid-expand"}`}>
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
