import { useState, useEffect } from "react";
import { useSearchParams } from "react-router-dom";
import Sidebar from '../sidebar/Sidebar.jsx';
import Feed from './Feeder/Feeder.jsx';
import './Home.css';

const Home = ({ sidebar }) => {

  const [searchParams] = useSearchParams();
  const [category, setCategory] = useState(0);

  // Get category from URL
  const urlCategory = searchParams.get("category");

  // Sync URL with state
  useEffect(() => {
    if (urlCategory !== null) {
      setCategory(Number(urlCategory));
    }
  }, [urlCategory]);

  return (
    <div className='home-page'>    
      <Sidebar 
        sidebar={sidebar}  
        category={category} 
        setcategory={setCategory}
      />

      <div className={`container ${sidebar ? "" : "large-container"}`}>
        <Feed category={category} />
      </div>
    </div>
  );
};

export default Home;