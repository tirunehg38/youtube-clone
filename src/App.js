import React, { useCallback, useEffect, useState } from "react";
import { Routes, Route, useLocation } from "react-router-dom";
import { AuthProvider } from "./context/AuthContext";
import Sidebar from "./pages/sidebar/Sidebar.jsx";
import Navbar from "./Components/Navbar/Navbar.jsx";
import Home from "./pages/Home/Home.jsx";
import Video from "./pages/Video/Video.jsx";
import Search from "./pages/Search/Search.jsx";
import Login from "./pages/Auth/Login.jsx";
import Signup from "./pages/Auth/Signup.jsx";
import PasswordRecovery from "./pages/Auth/PasswordRecovery.jsx";
import Account from "./pages/Auth/Account.jsx";
import Upload from "./pages/Creator/Upload";
import Channel from "./pages/Creator/Channel";
import UploadedVideo from "./pages/Creator/UploadedVideo";
import ProtectedRoute from "./components/ProtectedRoute";

import "./App.css";

const App = () => {
  const [sidebar, setSidebar] = useState(true);
  const [mobileSidebarOpen, setMobileSidebarOpen] = useState(false);
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 768px)").matches);
  const closeNavigation = useCallback(() => setMobileSidebarOpen(false), []);
  const { pathname, search } = useLocation();
  const drawer = pathname !== "/" && !pathname.startsWith("/search/");
  const category = Number(new URLSearchParams(search).get("category") || 0);

  useEffect(() => {
    setMobileSidebarOpen(false);
  }, [pathname, search]);

  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const change = () => { setMobile(mq.matches); setMobileSidebarOpen(false); };
    mq.addEventListener("change", change);
    return () => mq.removeEventListener("change", change);
  }, []);

  const handleSidebarToggle = () => {
    if (drawer || mobile) {
      setMobileSidebarOpen((open) => !open);
      return;
    }

    setSidebar((open) => !open);
  };

  return (
    <AuthProvider>
      <div>
        <Navbar setSidebar={handleSidebarToggle} menuOpen={drawer || mobile ? mobileSidebarOpen : sidebar} />
        <Sidebar sidebar={sidebar} category={category} drawer={drawer}
          mobileSidebarOpen={mobileSidebarOpen} closeMobileSidebar={closeNavigation} />

        <div className="routes">
          <Routes>
            <Route
              path="/"
              element={
                <Home
                  sidebar={sidebar}
                  mobileSidebarOpen={mobileSidebarOpen}
                  closeMobileSidebar={closeNavigation}
                />
              }
            />
            {/* Single video route */}
            <Route path="/video/:videoId" element={<Video />} />

            <Route path="/channel/:channelId" element={<Channel />} />
            <Route path="/upload" element={<ProtectedRoute><Upload /></ProtectedRoute>} />
            <Route path="/uploads/:videoId" element={<UploadedVideo />} />

            {/* Auth Routes */}
            <Route path="/login" element={<Login />} />
            <Route path="/Login" element={<Login />} />
            <Route path="/signup" element={<Signup />} />
            <Route path="/Signup" element={<Signup />} />
            <Route path="/forgot-password" element={<PasswordRecovery key="forgot" />} />
            <Route path="/reset-password" element={<PasswordRecovery key="reset" reset />} />
            <Route path="/account" element={<ProtectedRoute><Account /></ProtectedRoute>} />

            <Route
              path="/search/:query"
              element={
                <Search
                  sidebar={sidebar}
                  mobileSidebarOpen={mobileSidebarOpen}
                  closeMobileSidebar={closeNavigation}
                />
              }
            />
          </Routes>
        </div>
      </div>
    </AuthProvider>
  );
};

export default App;
