import './sidbar.css'
import HomeIcon from '../../assets/images/home.svg'
import gameIcon from '../../assets/images/game.svg'
import sportImage from '../../assets/images/sport.svg'
import intertainmentIcon from '../../assets/images/intertainment.svg'
import tech from '../../assets/images/tech.svg'
import music from '../../assets/images/music-solid-full.svg'
import blogs from '../../assets/images/blogs.svg'
import news from '../../assets/images/news.svg'
import jack from '../../assets/images/jack1.jpg'
import simon from '../../assets/images/jack5.jpg'
import tom from '../../assets/images/jack2.jpg'
import megan from '../../assets/images/jack3.jpg'
import Cameron from '../../assets/images/jack4.jpg'
import { useNavigate } from "react-router-dom";

const Sidebar = ({sidebar ,category,setcategory}) => {


            const navigate = useNavigate();

            const handleCategory = (catId) => {
               navigate(`/?category=${catId}`);
            };

  return (
    <div className={`sidebar ${sidebar?"":"small-sidebar"}`}>
        <div className="shortcut-links">
            <div className={`side-link ${category===0?"active":""}`} onClick={()=>handleCategory(0)}>    
                <img src={HomeIcon} alt=""/> <p>Home</p>

            </div>
            <div className={`side-link ${category===20?"active":""}`} onClick={()=>handleCategory(20)}>
                <img src={gameIcon} alt=""/> <p>game</p>

            </div>
            <div className={`side-link ${category===17?"active":""}`} onClick={()=>handleCategory(17)}>
                <img src={sportImage} alt=""/> <p>sport</p>

            </div>
            <div className={`side-link ${category===24?"active":""}`} onClick={()=>handleCategory(24)}>
                <img src={intertainmentIcon} alt=""/> <p>intertainment</p>

            </div>
            <div className={`side-link ${category===28?"active":""}`} onClick={()=>handleCategory(28)}>
                <img src={tech} alt=""/> <p>tech</p>

            </div>
            <div className={`side-link ${category===10?"active":""}`} onClick={()=>handleCategory(10)}>
                <img src={music} alt=""/> <p>music</p>

            </div>
            <div className={`side-link ${category===22?"active":""}`} onClick={()=>handleCategory(22)}>
                <img src={blogs} alt=""/> <p>blogs</p>

            </div>
            <div className={`side-link ${category===25?"active":""}`} onClick={()=>handleCategory(25)}>
                <img src={news} alt=""/> <p>news</p>
               
            </div>
           <hr/>
        </div>
    <div className="subscribed-list">
        <h3>Subscribtion</h3>
        <div className="side-link">
        <img src={jack} alt=""/> <p>pewdiepie</p>
       </div>
       <div className="side-link">
        <img src={simon} alt=""/> <p>Brbeast</p>
       </div>
       <div className="side-link">
        <img src={tom} alt=""/> <p>justin Beiber</p>
       </div>
       <div className="side-link">
        <img src={megan} alt=""/> <p>5-minute crafts</p>
       </div>
       <div className="side-link">
        <img src={Cameron} alt=""/> <p>Nas daily</p>
       </div>
    </div>
    </div>
  )
}

export default Sidebar;