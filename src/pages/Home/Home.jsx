import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import Feed from './Feeder/Feeder.jsx';
import './Home.css';

const Home = ({ sidebar, mobileSidebarOpen, closeMobileSidebar }) => {

  const [searchParams] = useSearchParams();
  const [category, setCategory] = useState(0);

  // Get category from URL
  const urlCategory = searchParams.get("category");

  // Sync URL with state
  useEffect(() => {
    setCategory(Number(urlCategory || 0));
  }, [urlCategory]);

  return (
    <div className='home-page'>

      <div className={`container ${sidebar ? "" : "large-container"}`}>
        <Feed category={category} />
      </div>
    </div>
  );
};

export default Home;