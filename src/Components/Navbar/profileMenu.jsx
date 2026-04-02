
import profile_icon from '../../assets/images/profile-image.png';
import { useState } from "react";
import { Link } from "react-router-dom";
import default_icon from '../../assets/images/user-solid-full(1).svg';

function ProfileMenu() {
  const [isLoggedIn, setIsLoggedIn] = useState(false); // user login state
  const [showMenu, setShowMenu] = useState(false);

  const toggleMenu = () => setShowMenu(!showMenu);

  const handleLogin = () => setIsLoggedIn(true);
  const handleLogout = () => setIsLoggedIn(false);

  return (
    <div className="profile_container">
      {/* Profile icon dynamically */}
      <img
        src={isLoggedIn ? profile_icon : default_icon}
        className="profile_icon"
        alt="profile_icon"
        onClick={toggleMenu}
        style={{ cursor: "pointer" }}
      />

      {/* Dropdown menu */}
      {showMenu && (
        <div className="dropdown_menu" data-bs-toggle="dropdown" aria-expanded="false">
          {!isLoggedIn ? (
            <Link to="/login">
              <div class="dropdown">
              
                <ul class="dropdown-menu">
                  <li><button class="dropdown-item" type="button">Action</button></li>
                  <li><button class="dropdown-item" type="button">Another action</button></li>
                  <li><button class="dropdown-item" type="button">Something else here</button></li>
                </ul>
              </div>
            </Link>
          ) : (
            <button onClick={handleLogout}>Logout</button>
          )}
        </div>
      )}
    </div>
  );
}

export default ProfileMenu;
