import  { useState } from "react";
import { useNavigate, Link } from "react-router-dom";
import YouTubeIcon from '@mui/icons-material/YouTube';
import SearchIcon from '@mui/icons-material/Search';
import AddIcon from "@mui/icons-material/Add";
import Notifications from "./Notifications";
import menu from "../../assets/images/menu-icon.svg";
import UserMenu from "./UserMenu";
import "./Navbar.css";

const Navbar = ({ setSidebar, menuOpen }) => {
  const [searchTerm, setSearchTerm] = useState("");
  const navigate = useNavigate();

  const handleSearch = async (e) => {
    if (e) e.preventDefault(); // prevent page reload
    if (!searchTerm.trim()) return;

    navigate(`/search/${encodeURIComponent(searchTerm.trim())}`);
  };

  return (
    <nav className="flex-div">
      <div className="nav-left flex-div">
        <button type="button" className="menu-toggle" aria-label="Toggle navigation menu" aria-controls="main-navigation" aria-expanded={menuOpen} onClick={setSidebar}>
          <img src={menu} className="menu-icon" alt="" />
        </button>
        <Link to="/" className="youtube-brand" aria-label="YouTube home">
          <YouTubeIcon sx={{fontSize: "35px"}} className="logo-icon" /><span>YouTube</span>
        </Link>
      </div>

      <div className="nav-middle flex-div">
        <div className="search-box">
          <input
            className="input-box"
            aria-label="Search videos"
            type="text"
            placeholder="Search"
            value={searchTerm}
            onChange={(e) => setSearchTerm(e.target.value)}
            onKeyDown={(e) => e.key === "Enter" && handleSearch(e)}
          />
          <button type="button" aria-label="Search" className="search-icon" onClick={handleSearch}>
            <SearchIcon  className="search-icon-inner" />
          </button>
        </div>
      </div>

      <div className="nav-right flex-div">
        <Link to="/upload" className="create-button" aria-label="Create a video"><AddIcon /><span>Create</span></Link>
        <Notifications />
        
        {/* User Authentication & Profile Menu */}
        <UserMenu />
        
        <div className="search-icon-mobile" onClick={handleSearch}>
           <SearchIcon  />
        </div>

      </div>
    </nav>
  );
};

export default Navbar;
