import { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import { useAuth } from "../../context/AuthContext";
import { authRequest } from "../../api/auth";
import './sidbar.css';
import home from '../../assets/images/home.svg';
import gaming from '../../assets/images/game.svg';
import sports from '../../assets/images/sport.svg';
import entertainment from '../../assets/images/intertainment.svg';
import tech from '../../assets/images/tech.svg';
import music from '../../assets/images/music-solid-full.svg';
import blogs from '../../assets/images/blogs.svg';
import news from '../../assets/images/news.svg';
const categories = [[0, "Home", home], [20, "Gaming", gaming], [17, "Sports", sports], [24, "Entertainment", entertainment], [28, "Technology", tech], [10, "Music", music], [22, "Blogs", blogs], [25, "News", news]];

export default function Sidebar({ sidebar, category, drawer = false, mobileSidebarOpen = false, closeMobileSidebar }) {
  const { currentUser } = useAuth();
  const [subscriptions, setSubscriptions] = useState([]);
  const [error, setError] = useState("");
  const [mobile, setMobile] = useState(() => window.matchMedia("(max-width: 768px)").matches);
  const panel = useRef(null);
  const overlay = mobile || drawer;
  useEffect(() => {
    const mq = window.matchMedia("(max-width: 768px)");
    const change = () => setMobile(mq.matches);
    mq.addEventListener("change", change);
    return () => mq.removeEventListener("change", change);
  }, []);
  useEffect(() => {
    let active = true;
    async function load() {
      if (!currentUser) { setSubscriptions([]); setError(""); return; }
      try {
        const result = await authRequest("/subscriptions");
        if (active) { setSubscriptions(result.subscriptions); setError(""); }
      } catch { if (active) setError("Could not load subscriptions."); }
    }
    load();
    window.addEventListener("subscriptions-changed", load);
    return () => { active = false; window.removeEventListener("subscriptions-changed", load); };
  }, [currentUser]);
  useEffect(() => {
    if (!overlay || !mobileSidebarOpen) return;
    const previous = document.activeElement;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    panel.current?.querySelector("a")?.focus();
    const keydown = event => {
      if (event.key === "Escape") closeMobileSidebar();
      if (event.key === "Tab") {
        const links = panel.current?.querySelectorAll("a, button");
        if (!links?.length) return;
        const first = links[0], last = links[links.length - 1];
        if (event.shiftKey && document.activeElement === first) { event.preventDefault(); last.focus(); }
        if (!event.shiftKey && document.activeElement === last) { event.preventDefault(); first.focus(); }
      }
    };
    window.addEventListener("keydown", keydown);
    return () => { document.body.style.overflow = previousOverflow; window.removeEventListener("keydown", keydown); previous?.focus(); };
  }, [overlay, mobileSidebarOpen, closeMobileSidebar]);
  return <>
    {overlay && mobileSidebarOpen && <button type="button" className="sidebar-backdrop" aria-label="Close navigation menu" onClick={closeMobileSidebar} />}
    <aside ref={panel} id="main-navigation" aria-label="Main navigation" inert={overlay && !mobileSidebarOpen}
      className={`sidebar ${sidebar ? "" : "small-sidebar"} ${drawer ? "drawer-sidebar" : ""} ${mobileSidebarOpen ? "mobile-sidebar-open" : ""}`}>
      <div className="shortcut-links">{categories.map(([id, label, icon]) => <Link key={id} title={label} aria-current={category === id ? "page" : undefined}
        className={`side-link ${category === id ? "active" : ""}`} to={`/?category=${id}`} onClick={closeMobileSidebar}>
        <img src={icon} alt="" /><p>{label}</p>
      </Link>)}</div>
      <hr />
      <div className="subscribed-list"><h3>Subscriptions</h3>
        {error && <p role="status">{error}</p>}
        {!currentUser ? <Link className="side-link" to="/login" onClick={closeMobileSidebar}><p>Sign in to subscribe</p></Link> :
          subscriptions.length ? subscriptions.map(item => <Link key={item.channelId} className="side-link" title={item.channelTitle}
            to={item.isLocalChannel ? `/channel/${item.channelId}` : `/search/${encodeURIComponent(item.channelTitle)}?channel=${encodeURIComponent(item.channelId)}`} onClick={closeMobileSidebar}>
            <span className="channel-initial">{item.channelTitle.slice(0, 1)}</span><p>{item.channelTitle}</p>
          </Link>) : <p>Channels you subscribe to appear here.</p>}
      </div>
    </aside>
  </>;
}
