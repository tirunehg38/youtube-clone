const { Router } = require("express");
const multer = require("multer");
const { randomUUID, randomBytes } = require("node:crypto");
const { mkdirSync, openSync, readSync, closeSync, unlinkSync } = require("node:fs");
const path = require("node:path");
const { rateLimit } = require("express-rate-limit");

function createCreatorRouter({ db, config, requireAuth }) {
  const router = Router();
  const directory = config.uploadDirectory || path.join(__dirname, "data", "uploads");
  mkdirSync(directory, { recursive: true, mode: 0o700 });
  const upload = multer({
    storage: multer.diskStorage({ destination: directory,
      filename: (req, file, callback) => callback(null, `${randomUUID()}${file.mimetype === "video/mp4" ? ".mp4" : ".webm"}`) }),
    limits: { fileSize: config.maxUploadBytes || 100 * 1024 * 1024, files: 1, fields: 2, fieldSize: 20000 },
    fileFilter: (req, file, callback) => ["video/mp4", "video/webm"].includes(file.mimetype) ? callback(null, true) : callback(Object.assign(new Error("Choose an MP4 or WebM video."), { status: 400 })),
  }).single("video");
  const select = `SELECT v.id, v.title, v.description, v.size, v.created_at AS createdAt,
    u.id AS channelId, u.name AS channelTitle, u.avatar FROM uploads v JOIN users u ON u.id = v.user_id`;
  function publicVideo(row) { return { ...row, mediaUrl: `/api/media/${row.id}` }; }
  router.get("/auth/uploads", (req, res) => {
    const rows = req.query.channelId ? db.prepare(`${select} WHERE v.user_id = ? ORDER BY v.created_at DESC LIMIT 50`).all(String(req.query.channelId)) : req.query.mine === "1" ? db.prepare(`${select} WHERE v.user_id = ? ORDER BY v.created_at DESC LIMIT 50`).all(req.session.userId || "") :
      db.prepare(`${select} ORDER BY v.created_at DESC LIMIT 24`).all();
    res.json({ videos: rows.map(publicVideo) });
  });
  router.get("/auth/uploads/:id", (req, res) => {
    const row = db.prepare(`${select} WHERE v.id = ?`).get(req.params.id);
    if (!row) return res.status(404).json({ error: "Video not found." });
    res.json({ video: publicVideo(row) });
  });
  router.get("/media/:id", (req, res, next) => {
    const row = db.prepare("SELECT filename, mime_type FROM uploads WHERE id = ?").get(req.params.id);
    if (!row) return res.status(404).json({ error: "Video not found." });
    res.set("Cross-Origin-Resource-Policy", "cross-origin");
    res.type(row.mime_type);
    res.sendFile(path.join(directory, row.filename), { dotfiles: "deny", acceptRanges: true }, error => { if (error) next(error); });
  });
  router.post("/auth/uploads", requireAuth, rateLimit({ windowMs: 60 * 60 * 1000, limit: 10, message: { error: "Upload limit reached. Try again in an hour." } }), (req, res, next) => {
    upload(req, res, error => {
      if (error) return res.status(error.code === "LIMIT_FILE_SIZE" ? 413 : 400).json({ error: error.code === "LIMIT_FILE_SIZE" ? "Video must be at most 100 MB." : error.status ? error.message : "Upload failed. Choose one MP4 or WebM file." });
      let published = false;
      try {
        const { title, description = "" } = req.body || {};
        if (!req.file || typeof title !== "string" || !title.trim() || title.trim().length > 100 || typeof description !== "string" || description.length > 5000) {
          return res.status(400).json({ error: "Choose a video, a title (1–100 characters), and a description of at most 5000 characters." });
        }
        const header = Buffer.alloc(12);
        const fd = openSync(req.file.path, "r");
        try { readSync(fd, header, 0, 12, 0); } finally { closeSync(fd); }
        const valid = req.file.mimetype === "video/mp4" ? header.toString("ascii", 4, 8) === "ftyp" : header.subarray(0, 4).equals(Buffer.from([0x1a, 0x45, 0xdf, 0xa3]));
        if (!valid) return res.status(400).json({ error: "The file does not contain an MP4 or WebM video." });
        const id = randomBytes(9).toString("base64url").slice(0, 11);
        const date = new Date().toISOString();
        db.transaction(() => {
          db.prepare("INSERT INTO uploads (id, user_id, title, description, filename, mime_type, size, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?)")
            .run(id, req.user.id, title.trim(), description.trim(), req.file.filename, req.file.mimetype, req.file.size, date);
          const notify = db.prepare("INSERT INTO notifications (id, user_id, title, link, created_at) VALUES (?, ?, ?, ?, ?)");
          notify.run(randomUUID(), req.user.id, `Your video is ready: ${title.trim()}`, `/uploads/${id}`, date);
          for (const subscriber of db.prepare("SELECT user_id FROM subscriptions WHERE channel_id = ? AND user_id != ?").all(req.user.id, req.user.id)) {
            notify.run(randomUUID(), subscriber.user_id, `${req.user.name} uploaded: ${title.trim()}`, `/uploads/${id}`, date);
          }
        })();
        published = true;
        res.status(201).json({ video: publicVideo(db.prepare(`${select} WHERE v.id = ?`).get(id)) });
      } catch (err) { next(err); }
      finally { if (!published && req.file) { try { unlinkSync(req.file.path); } catch { /* Multer may have removed the file already. */ } } }
    });
  });
  router.get("/auth/notifications", requireAuth, (req, res) => {
    res.json({ notifications: db.prepare("SELECT id, title, link, read_at AS readAt, created_at AS createdAt FROM notifications WHERE user_id = ? ORDER BY created_at DESC LIMIT 50").all(req.user.id),
      unreadCount: db.prepare("SELECT count(*) AS count FROM notifications WHERE user_id = ? AND read_at IS NULL").get(req.user.id).count });
  });
  router.patch("/auth/notifications/read", requireAuth, (req, res) => {
    db.prepare("UPDATE notifications SET read_at = ? WHERE user_id = ? AND read_at IS NULL").run(new Date().toISOString(), req.user.id);
    res.json({ success: true });
  });
  router.patch("/auth/notifications/:id/read", requireAuth, (req, res) => {
    const result = db.prepare("UPDATE notifications SET read_at = COALESCE(read_at, ?) WHERE id = ? AND user_id = ?").run(new Date().toISOString(), req.params.id, req.user.id);
    if (!result.changes) return res.status(404).json({ error: "Notification not found." });
    res.json({ success: true });
  });
  return router;
}
module.exports = { createCreatorRouter };
