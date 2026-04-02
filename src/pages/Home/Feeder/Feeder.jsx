import { useEffect, useState, useCallback } from 'react'
import Value_converter, { API_KEY } from '../../../data'
import moment from "moment";
import './feeder.css'
import { Link } from 'react-router-dom'

const Feeder = ({ category }) => {
  const [data, setData] = useState([])

  // ✅ FIX: wrap function with useCallback
  const fetchData = useCallback(async () => {
    const videoList_url =
      `https://youtube.googleapis.com/youtube/v3/videos?part=snippet%2CcontentDetails%2Cstatistics&chart=mostPopular&maxResults=100&regionCode=US&videoCategoryId=${category}&key=${API_KEY}`;

    try {
      const response = await fetch(videoList_url);
      const result = await response.json();
      setData(result.items || []);
    } catch (error) {
      console.error("Error fetching videos:", error);
    }
  }, [category])

  // ✅ FIX: add dependency properly
  useEffect(() => {
    fetchData();
  }, [fetchData])

  return (
    <div className="feeder-container">
      {data.map((item) => (
        <Link
          to={`/video/${item.id}`}
          key={item.id}
          className="card"
        >
          <img
            src={item.snippet.thumbnails.medium.url}
            alt={item.snippet.title}
          />

          <h1>{item.snippet.title}</h1>
          <h3>{item.snippet.channelTitle}</h3>

          <p>
            {Value_converter(item.statistics?.viewCount || 0)} views •{" "}
            {moment(item.snippet.publishedAt).fromNow()}
          </p>
        </Link>
      ))}
    </div>
  )
}

export default Feeder;