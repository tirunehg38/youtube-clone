const { Router } = require("express");
const { randomUUID } = require("node:crypto");
const { rateLimit } = require("express-rate-limit");

function createEngagementRouter({ db, requireAuth }) {
  const router = Router();
  const writeLimit = rateLimit({ windowMs: 15 * 60 * 1000, limit: 60,
    message: { error: "Too many actions. Please try again in a few minutes." } });
  function identifier(value, video = false) {
    return typeof value === "string" && (video ? /^[A-Za-z0-9_-]{11}$/ : /^[A-Za-z0-9_-]{1,128}$/).test(value);
  }
  router.param("videoId", (req, res, next, id) => identifier(id, true) ? next() : res.status(400).json({ error: "Invalid video ID." }));
  router.param("channelId", (req, res, next, id) => identifier(id) ? next() : res.status(400).json({ error: "Invalid channel ID." }));
  function reactions(videoId, userId) {
    const totals = db.prepare("SELECT COALESCE(SUM(reaction = 'like'), 0) AS likes, COALESCE(SUM(reaction = 'dislike'), 0) AS dislikes FROM video_reactions WHERE video_id = ?").get(videoId);
    const own = userId && db.prepare("SELECT reaction FROM video_reactions WHERE video_id = ? AND user_id = ?").get(videoId, userId);
    return { ...totals, reaction: own?.reaction || null };
  }
  const commentSelect = `SELECT c.id, c.text, c.created_at AS createdAt, u.id AS userId, u.name, u.avatar
    FROM video_comments c JOIN users u ON u.id = c.user_id`;
  router.get("/videos/:videoId", (req, res) => {
    const channelId = req.query.channelId;
    const subscribed = identifier(channelId) && req.session.userId && !!db.prepare("SELECT 1 FROM subscriptions WHERE user_id = ? AND channel_id = ?").get(req.session.userId, channelId);
    res.json({ ...reactions(req.params.videoId, req.session.userId), subscribed: !!subscribed,
      comments: db.prepare(`${commentSelect} WHERE c.video_id = ? ORDER BY c.created_at DESC, c.id DESC LIMIT 100`).all(req.params.videoId),
      commentCount: db.prepare("SELECT count(*) AS total FROM video_comments WHERE video_id = ?").get(req.params.videoId).total });
  });
  router.put("/videos/:videoId/reaction", requireAuth, writeLimit, (req, res) => {
    const reaction = req.body?.reaction;
    if (![null, "like", "dislike"].includes(reaction)) return res.status(400).json({ error: "Choose like or dislike." });
    if (reaction === null) db.prepare("DELETE FROM video_reactions WHERE user_id = ? AND video_id = ?").run(req.user.id, req.params.videoId);
    else db.prepare("INSERT INTO video_reactions (user_id, video_id, reaction) VALUES (?, ?, ?) ON CONFLICT(user_id, video_id) DO UPDATE SET reaction = excluded.reaction").run(req.user.id, req.params.videoId, reaction);
    res.json(reactions(req.params.videoId, req.user.id));
  });
  router.post("/videos/:videoId/comments", requireAuth, writeLimit, (req, res) => {
    const text = req.body?.text;
    if (typeof text !== "string" || !text.trim() || text.trim().length > 2000) return res.status(400).json({ error: "Comment must contain 1–2000 characters." });
    const id = randomUUID();
    db.prepare("INSERT INTO video_comments (id, user_id, video_id, text, created_at) VALUES (?, ?, ?, ?, ?)")
      .run(id, req.user.id, req.params.videoId, text.trim(), new Date().toISOString());
    const owner = db.prepare("SELECT user_id, title FROM uploads WHERE id = ?").get(req.params.videoId);
    if (owner && owner.user_id !== req.user.id) {
      db.prepare("INSERT INTO notifications (id, user_id, title, link, created_at) VALUES (?, ?, ?, ?, ?)").run(randomUUID(), owner.user_id, `${req.user.name} commented on ${owner.title}`, `/uploads/${req.params.videoId}`, new Date().toISOString());
    }
    res.status(201).json({ comment: db.prepare(`${commentSelect} WHERE c.id = ?`).get(id) });
  });
  router.delete("/videos/:videoId/comments/:commentId", requireAuth, writeLimit, (req, res) => {
    const result = db.prepare("DELETE FROM video_comments WHERE id = ? AND video_id = ? AND user_id = ?").run(req.params.commentId, req.params.videoId, req.user.id);
    if (!result.changes) return res.status(404).json({ error: "Comment not found." });
    res.json({ success: true });
  });
  router.get("/subscriptions", requireAuth, (req, res) => res.json({ subscriptions: db.prepare("SELECT channel_id AS channelId, channel_title AS channelTitle, EXISTS(SELECT 1 FROM users WHERE users.id = subscriptions.channel_id) AS isLocalChannel FROM subscriptions WHERE user_id = ? ORDER BY created_at DESC").all(req.user.id) }));
  router.put("/subscriptions/:channelId", requireAuth, writeLimit, (req, res) => {
    const { subscribed, channelTitle } = req.body || {};
    if (typeof subscribed !== "boolean" || (subscribed && (typeof channelTitle !== "string" || !channelTitle.trim() || channelTitle.trim().length > 200))) {
      return res.status(400).json({ error: "A channel name and subscription choice are required." });
    }
    if (subscribed) db.prepare("INSERT INTO subscriptions (user_id, channel_id, channel_title, created_at) VALUES (?, ?, ?, ?) ON CONFLICT(user_id, channel_id) DO UPDATE SET channel_title = excluded.channel_title")
      .run(req.user.id, req.params.channelId, channelTitle.trim(), new Date().toISOString());
    else db.prepare("DELETE FROM subscriptions WHERE user_id = ? AND channel_id = ?").run(req.user.id, req.params.channelId);
    res.json({ subscribed });
  });
  return router;
}
module.exports = { createEngagementRouter };
