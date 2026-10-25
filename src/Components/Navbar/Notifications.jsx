import { useEffect, useRef, useState } from "react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import NotificationsNoneIcon from "@mui/icons-material/NotificationsNone";
import DoneAllIcon from "@mui/icons-material/DoneAll";
import moment from "moment";
import { useAuth } from "../../context/AuthContext";
import { authRequest } from "../../api/auth";
import "./Notifications.css";

export default function Notifications() {
  const { currentUser } = useAuth();
  const userId = currentUser?.id;
  const [open, setOpen] = useState(false);
  const [data, setData] = useState({ notifications: [], unreadCount: 0 });
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [busy, setBusy] = useState(false);
  const panel = useRef(null);
  const trigger = useRef(null);
  const navigate = useNavigate();
  const { pathname } = useLocation();
  useEffect(() => setOpen(false), [pathname]);
  useEffect(() => {
    let active = true;
    setData({ notifications: [], unreadCount: 0 }); setError("");
    if (!userId) return;
    async function load() {
      if (document.hidden) return;
      setLoading(true);
      try { const result = await authRequest("/notifications"); if (active) { setData(result); setError(""); } }
      catch (err) { if (active) setError(err.message); }
      finally { if (active) setLoading(false); }
    }
    load();
    const timer = setInterval(load, 30000);
    window.addEventListener("focus", load);
    window.addEventListener("notifications-changed", load);
    return () => { active = false; clearInterval(timer); window.removeEventListener("focus", load); window.removeEventListener("notifications-changed", load); };
  }, [userId]);
  useEffect(() => {
    if (!open) return;
    const outside = event => { if (!panel.current?.contains(event.target)) setOpen(false); };
    const escape = event => { if (event.key === "Escape") { setOpen(false); trigger.current?.focus(); } };
    document.addEventListener("mousedown", outside); document.addEventListener("keydown", escape);
    return () => { document.removeEventListener("mousedown", outside); document.removeEventListener("keydown", escape); };
  }, [open]);
  async function markRead(item) {
    if (busy) return;
    setBusy(true); setError("");
    try {
      if (!item.readAt) await authRequest(`/notifications/${item.id}/read`, "patch", {});
      setData(previous => ({ unreadCount: Math.max(0, previous.unreadCount - (item.readAt ? 0 : 1)), notifications: previous.notifications.map(n => n.id === item.id ? { ...n, readAt: new Date().toISOString() } : n) }));
      setOpen(false); navigate(item.link);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  async function markAll() {
    setBusy(true); setError("");
    try {
      await authRequest("/notifications/read", "patch", {});
      setData(previous => ({ unreadCount: 0, notifications: previous.notifications.map(item => ({ ...item, readAt: item.readAt || new Date().toISOString() })) }));
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <div className="notification-control" ref={panel}>
    <button ref={trigger} type="button" className="header-icon-button notification-trigger" aria-label={`Notifications${data.unreadCount ? `, ${data.unreadCount} unread` : ""}`} aria-expanded={open} aria-controls="notification-panel" onClick={() => setOpen(value => !value)}>
      <NotificationsNoneIcon />{data.unreadCount > 0 && <span className="notification-badge">{data.unreadCount > 99 ? "99+" : data.unreadCount}</span>}
    </button>
    {open && <section id="notification-panel" className="notification-panel" aria-label="Notifications">
      <header><h2>Notifications</h2>{currentUser && data.unreadCount > 0 && <button type="button" title="Mark all as read" aria-label="Mark all as read" className="header-icon-button" disabled={busy} onClick={markAll}><DoneAllIcon /></button>}</header>
      {error && <p role="alert" className="notification-error">{error}</p>}
      {!currentUser ? <div className="notification-empty"><NotificationsNoneIcon /><h3>Never miss an update</h3><p>Sign in to see updates from your channel and subscriptions.</p><Link to="/login" onClick={() => setOpen(false)}>Sign in</Link></div> :
        !data.notifications.length ? <div className="notification-empty"><NotificationsNoneIcon /><h3>{loading ? "Loading notifications..." : "You're all caught up"}</h3><p>Upload a video or subscribe to community creators to get updates here.</p></div> :
          <div className="notification-list">{data.notifications.map(item => <button type="button" key={item.id} className={`notification-item ${item.readAt ? "" : "unread"}`} disabled={busy} onClick={() => markRead(item)}>
            <span className="notification-dot" /><span><span className="notification-title">{item.title}</span><time dateTime={item.createdAt}>{moment(item.createdAt).fromNow()}</time></span>
          </button>)}</div>}
    </section>}
  </div>;
}
