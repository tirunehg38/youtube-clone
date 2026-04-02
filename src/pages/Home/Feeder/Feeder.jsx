import {useEffect, useState}from 'react'
import Value_converter, { API_KEY } from '../../../data'
import moment from "moment";


import './feeder.css'
import { Link } from 'react-router-dom'

const Feeder = ({category}) => {
  const [data ,setdata]=useState([])
  const fetchdata= async()=>{
     const videolist_url=`https://youtube.googleapis.com/youtube/v3/videos?part=snippet%2CcontentDetails%2Cstatistics&chart=mostPopular&maxResults=100&regionCode=US&videoCategoryId=${category}&key=${API_KEY}`;
await fetch(videolist_url)
  .then(response => response.json())
  .then(data => setdata(data.items || []));
  }
  
  useEffect(()=>{
    fetchdata();
  },[category])

 //

  return (
   <div className="feeder-container">
    {data.map((item,index)=>{
      return(
<Link
//  <Link to={`/video/${item.id}`} key={item.id}>

  to={`/video/${item.id}`} key={item.id}
  className="card"
>
  <img src={item.snippet.thumbnails.medium.url} alt={item.snippet.title} />
  <h1>{item.snippet.title}</h1>
  <h3>{item.snippet.channelTitle}</h3>
  <p>
    {Value_converter(item.statistics?.viewCount || 0)} views •{" "}
    {moment(item.snippet.publishedAt).fromNow()}
  </p>
</Link>

      )
    })}

    
   </div>
  )
}

export default Feeder;
