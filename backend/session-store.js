const { Store } = require("express-session");

// Implements express-session's Store interface using the application's SQLite DB.
class SQLiteSessionStore extends Store {
  constructor(db) {
    super();
    this.db = db;
    this.timer = setInterval(() => {
      try { db.prepare("DELETE FROM sessions WHERE expires <= ?").run(Date.now()); }
      catch (error) { this.emit("error", error); }
    }, 15 * 60 * 1000);
    this.timer.unref();
  }

  get(sid, callback) {
    try {
      const row = this.db.prepare("SELECT data FROM sessions WHERE sid = ? AND expires > ?").get(sid, Date.now());
      callback(null, row ? JSON.parse(row.data) : null);
    } catch (error) { callback(error); }
  }

  set(sid, session, callback = () => {}) {
    try {
      const expires = new Date(session.cookie.expires).getTime();
      this.db.prepare("INSERT INTO sessions (sid, data, expires) VALUES (?, ?, ?) ON CONFLICT(sid) DO UPDATE SET data = excluded.data, expires = excluded.expires")
        .run(sid, JSON.stringify(session), expires);
      callback(null);
    } catch (error) { callback(error); }
  }

  destroy(sid, callback = () => {}) {
    try {
      this.db.prepare("DELETE FROM sessions WHERE sid = ?").run(sid);
      callback(null);
    } catch (error) { callback(error); }
  }

  close() { clearInterval(this.timer); }
}

module.exports = SQLiteSessionStore;
