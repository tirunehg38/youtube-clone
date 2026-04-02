import { useState, useEffect, useCallback } from 'react'
import thumbDown from '../../assets/images/thumbs-down.svg'
import share from '../../assets/images/share.svg'
import like from '../../assets/images/like-icon.svg'
import save from '../../assets/images/save.svg'
import { API_KEY } from '../../data'
import Value_converter from '../../data'
import moment from "moment";
import './playvideo.css'

const Play_video = ({ videoId }) => {

    const [apiData, setApiData] = useState(null);
    const [channelData, setChannelData] = useState(null);
    const [commentsData, setCommentsData] = useState([]);
    const [error, setError] = useState("");
    const [loading, setLoading] = useState(false);

    // ✅ FIX 1: wrap with useCallback
    const fetchData = useCallback(async () => {
        if (!videoId) {
            setError("Invalid video ID. Please select a video.");
            setApiData(null);
            return;
        }

        setLoading(true);
        setError("");

        const video_url =
            `https://youtube.googleapis.com/youtube/v3/videos?part=snippet%2CcontentDetails%2Cstatistics&id=${videoId}&key=${API_KEY}`;

        try {
            const response = await fetch(video_url);
            const data = await response.json();

            if (data.items && data.items.length > 0) {
                setApiData(data.items[0]);
            } else {
                setApiData(null);
                setError("Video unavailable or invalid.");
            }

        } catch (err) {
            console.error(err);
            setError("Failed to load video data.");
            setApiData(null);
        } finally {
            setLoading(false);
        }
    }, [videoId]);

    // ✅ FIX 2
    const fetchChannelData = useCallback(async () => {
        if (!apiData?.snippet?.channelId) return;

        const channel_url =
            `https://youtube.googleapis.com/youtube/v3/channels?part=snippet%2CcontentDetails%2Cstatistics&id=${apiData.snippet.channelId}&key=${API_KEY}`;

        try {
            const response = await fetch(channel_url);
            const data = await response.json();

            if (data.items?.length > 0) {
                setChannelData(data.items[0]);
            }
        } catch (error) {
            console.error("Channel fetch error:", error);
        }
    }, [apiData]);

    // ✅ FIX 3
    const fetchComments = useCallback(async () => {
        if (!videoId) return;

        const comment_url =
            `https://youtube.googleapis.com/youtube/v3/commentThreads?part=snippet&videoId=${videoId}&maxResults=20&key=${API_KEY}`;

        try {
            const res = await fetch(comment_url);
            const data = await res.json();
            setCommentsData(data.items || []);
        } catch (error) {
            console.error("Comments error:", error);
        }
    }, [videoId]);

    // ✅ EFFECTS (now clean & warning-free)
    useEffect(() => {
        fetchData();
    }, [fetchData]);

    useEffect(() => {
        fetchChannelData();
    }, [fetchChannelData]);

    useEffect(() => {
        fetchComments();
    }, [fetchComments]);

    // ---------------- UI STATES ----------------
    if (loading) {
        return (
            <div className='play-video'>
                <p>Loading video...</p>
            </div>
        );
    }

    if (error) {
        return (
            <div className='play-video'>
                <p>{error}</p>
            </div>
        );
    }

    if (!apiData) {
        return (
            <div className='play-video'>
                <p>No video data available</p>
            </div>
        );
    }

    // ---------------- UI ----------------
    return (
        <div className='play-video'>

            <div className="video-wrapper">
                <iframe
                    src={`https://www.youtube-nocookie.com/embed/${videoId}?autoplay=1`}
                    frameBorder="0"
                    allow="accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share"
                    referrerPolicy="strict-origin-when-cross-origin"
                    allowFullScreen
                    title="YouTube Video"
                ></iframe>
            </div>

            <h3>{apiData?.snippet?.title}</h3>

            <div className="play-video-info">
                <div className="video-actions">
                    <p>
                        {Value_converter(apiData?.statistics?.viewCount || 0)} views •{" "}
                        {moment(apiData?.snippet?.publishedAt).fromNow()}
                    </p>

                    <div className="action-icons">
                        <span><img src={like} alt="like" />{Value_converter(apiData?.statistics?.likeCount || 0)}</span>
                        <span><img src={thumbDown} alt="" /></span>
                        <span><img src={share} alt="" /></span>
                        <span><img src={save} alt="" /></span>
                    </div>
                </div>
            </div>

            <hr />

            <div className="publisher">
                <img src={channelData?.snippet?.thumbnails?.default?.url || ""} alt="" />
                <div className="publisher-info">
                    <h3>{apiData?.snippet?.channelTitle}</h3>
                    <p>{Value_converter(channelData?.statistics?.subscriberCount || 0)} subscribers</p>
                </div>
                <button className='subscribe-btn'>Subscribe</button>
            </div>

            <div className="vid-decription">
                <p>{apiData?.snippet?.description?.slice(0, 200)}</p>

                <hr />

                <h4>
                    {Value_converter(apiData?.statistics?.commentCount || 0)} comments
                </h4>

                {commentsData.map((item, index) => {
                    const comment = item.snippet.topLevelComment.snippet;

                    return (
                        <div key={index} className="comment">
                            <img src={comment.authorProfileImageUrl || ""} alt="" />
                            <div>
                                <h3>
                                    {comment.authorDisplayName}
                                    <span> {moment(comment.publishedAt).fromNow()}</span>
                                </h3>

                                <p>{comment.textOriginal?.slice(0, 200)}</p>

                                <div className="comment-action">
                                    <img src={like} alt="" />
                                    <span>{Value_converter(comment.likeCount || 0)}</span>
                                    <img src={thumbDown} alt="" />
                                </div>
                            </div>
                        </div>
                    );
                })}
            </div>

        </div>
    );
}

export default Play_video;