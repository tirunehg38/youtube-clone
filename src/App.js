import React, { useState } from "react";
import { Routes, Route } from "react-router-dom";
import Login from "./Components/Navbar/Login.jsx";
import Navbar from "./Components/Navbar/Navbar.jsx";
import Home from "./pages/Home/Home.jsx";
import Video from "./pages/Video/Video.jsx";
import Search from "./pages/Search/Search.jsx";

import "./App.css";

const App = () => {
  const [sidebar, setSidebar] = useState(true);

  return (
    <div>
      <Navbar setSidebar={setSidebar} />

      
      <div className="routes">
        <Routes>
        <Route path="/" element={<Home sidebar={sidebar} />} />
        {/* Single video route */}
        <Route path="/video/:videoId" element={<Video />} />
        <Route path="/Login" element={<Login />} />
         <Route path="/search/:query" element={<Search sidebar={sidebar}  />} />   {/* VERY IMPORTANT */}
      </Routes>
      </div>
    </div>
  );
};

export default App;
