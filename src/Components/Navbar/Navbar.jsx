import  { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import axios from "axios";
import { API_KEY } from "../../data";
import YouTubeIcon from '@mui/icons-material/YouTube';
import SearchIcon from '@mui/icons-material/Search';
import VideoCallIcon from '@mui/icons-material/VideoCall';
import NotificationAddIcon from '@mui/icons-material/NotificationAdd';
import menu from "../../assets/images/menu-icon.svg";
import "./Navbar.css";

const Navbar = ({ setSidebar }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();
  const [profile, setProfile] = useState('https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSXUPLoQCmUY4-MD8R-mvKEu0mOIFxxkrZQkA&s');
  const [navShow, setNavShow] = useState(false);


const navHandler = () => {
  setNavShow(!navShow);
};



  const handleSearch = async (e) => {
    if (e) e.preventDefault(); // prevent page reload
    if (!searchTerm.trim()) return;

//     const handleSearch = (e) => {
//   if (e) e.preventDefault();
//   if (!searchTerm.trim()) return;

//   navigate(`/search/${searchTerm}`);
// };




    try {
      // Search YouTube API for first video
      const response = await axios.get(
        "https://www.googleapis.com/youtube/v3/search",
        {
          params: {
            part: "snippet",
            q: searchTerm,
            type: "video",
            maxResults: 1,
            key: API_KEY,
          },
        }
      );

      const firstVideo = response.data.items[0];
      if (firstVideo) {
        // Navigate to video page with the videoId
        // navigate(`/video/${firstVideo.id.videoId}`);
        navigate(`/search/${searchTerm}`);

      }
    } catch (error) {
      console.error("Search error:", error);
    }
  };

  return (
    <nav className="flex-div">
      <div className="nav-left flex-div">
        <img
          src={menu}
          className="menu-icon"
          onClick={() => setSidebar((prev) => !prev)}
          alt="menu"
        />
        <Link to="/">
          <YouTubeIcon sx={{fontSize: "35px"}} className="logo-icon" />
        </Link>
      </div>

      <div className="nav-middle flex-div">
        <div className="search-box">
          <input
            className="input-box"
            type="text"
            placeholder="Search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch(e)}
          />
          <div className="search-icon" onClick={handleSearch}>
            <SearchIcon  className="search-icon-inner" />
          </div>
        </div>
      </div>

      <div className="nav-right flex-div">
        <VideoCallIcon sx={{fontSize: "35px"}} className="video-call-icon" />
        <NotificationAddIcon sx={{fontSize: "35px"}} className="notification-icon" />
        <img className="profile-pic" src={profile} alt="Profile" onClick={navHandler} />

        {navShow && <div className="navbar-profile">
            <div className="nav-pro1" onClick={() => setNavShow(false)}>profile</div>
            <Link to="/Login" onClick={() => setNavShow(false)}><div className="nav-pro3">login</div></Link>  
            <Link to="/"><div className="nav-pro2" onClick={() => setNavShow(false)}>logout</div></Link>
        </div>}
        
        <div className="search-icon-mobile" onClick={handleSearch}>
           <SearchIcon  />
        </div>

      </div>
    </nav>
  );
};

export default Navbar;

