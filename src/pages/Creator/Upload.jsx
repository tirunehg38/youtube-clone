import { useEffect, useRef, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import UploadIcon from "@mui/icons-material/FileUploadOutlined";
import { uploadVideo } from "../../api/auth";
import "./Creator.css";

export default function Upload() {
  const [file, setFile] = useState(null);
  const [preview, setPreview] = useState("");
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [error, setError] = useState("");
  const [progress, setProgress] = useState(0);
  const [busy, setBusy] = useState(false);
  const controller = useRef(null);
  const input = useRef(null);
  const navigate = useNavigate();
  useEffect(() => {
    if (!file) return;
    const url = URL.createObjectURL(file); setPreview(url);
    return () => URL.revokeObjectURL(url);
  }, [file]);
  useEffect(() => () => controller.current?.abort(), []);
  function choose(candidate) {
    setError("");
    if (!candidate) return;
    if (!["video/mp4", "video/webm"].includes(candidate.type)) { setError("Choose an MP4 or WebM video."); return; }
    if (candidate.size > 100 * 1024 * 1024) { setError("Video must be at most 100 MB."); return; }
    setFile(candidate);
    if (!title) setTitle(candidate.name.replace(/\.[^.]+$/, "").slice(0, 100));
  }
  async function publish(event) {
    event.preventDefault();
    if (busy || !file) return;
    setBusy(true); setError(""); setProgress(0);
    const aborter = new AbortController(); controller.current = aborter;
    const form = new FormData(); form.append("title", title); form.append("description", description); form.append("video", file);
    try {
      const result = await uploadVideo(form, setProgress, aborter.signal);
      window.dispatchEvent(new Event("notifications-changed"));
      navigate(`/uploads/${result.video.id}`);
    } catch (err) { setError(err.message); }
    finally { setBusy(false); }
  }
  return <main className="creator-page"><div className="creator-heading"><div><p className="creator-eyebrow">YOUR CHANNEL</p><h1>Upload video</h1></div><Link to="/">Back to home</Link></div>
    <p className="creator-subtitle">Share a video with the community.</p>
    <form className="upload-card" onSubmit={publish}>
      {error && <p role="alert" className="creator-error">{error}</p>}
      <div className={`upload-drop ${busy ? "upload-disabled" : ""}`} onDragOver={e => e.preventDefault()} onDrop={e => { e.preventDefault(); if (!busy) choose(e.dataTransfer.files[0]); }}>
        {preview ? <video src={preview} controls preload="metadata" aria-label="Video preview" /> : <><div className="upload-symbol"><UploadIcon /></div><h2>Drag and drop a video to upload</h2><p>MP4 or WebM · up to 100 MB</p></>}
        <button type="button" className="creator-secondary" onClick={() => input.current?.click()} disabled={busy}>{file ? "Choose another file" : "Select file"}</button>
        <input ref={input} aria-label="Choose video file" type="file" accept="video/mp4,video/webm" hidden disabled={busy} onChange={e => choose(e.target.files[0])} />
        {file && <p className="selected-file">{file.name} · {(file.size / 1024 / 1024).toFixed(1)} MB</p>}
      </div>
      <div className="upload-fields"><label htmlFor="upload-title">Title <span>{title.length}/100</span></label><input id="upload-title" value={title} maxLength={100} required disabled={busy} onChange={e => setTitle(e.target.value)} placeholder="Give your video a title" />
        <label htmlFor="upload-description">Description <span>{description.length}/5000</span></label><textarea id="upload-description" value={description} maxLength={5000} disabled={busy} onChange={e => setDescription(e.target.value)} placeholder="Tell viewers about your video" />
        <p className="creator-hint">Published videos are visible to everyone in this app.</p>
      </div>
      {busy && <div className="upload-progress" role="status"><progress value={progress} max="100" /><p>{progress === 100 ? "Finishing upload..." : `Uploading ${progress}%`}</p></div>}
      <div className="upload-footer">{busy ? <button type="button" className="creator-secondary" onClick={() => controller.current?.abort()}>Cancel upload</button> : <Link to="/">Cancel</Link>}
        <button className="creator-primary" disabled={busy || !file || !title.trim()}>{busy ? "Publishing..." : "Publish video"}</button>
      </div>
    </form>
  </main>;
}
