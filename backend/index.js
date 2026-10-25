const { loadConfig } = require("./config");
const { openDatabase } = require("./database");
const { createApp } = require("./app");

const config = loadConfig();
const db = openDatabase(config.databasePath);
const app = createApp({ db, config });
const server = app.listen(config.port, () => {
  console.log(`Backend server running on http://localhost:${config.port}`);
});

for (const signal of ["SIGINT", "SIGTERM"]) {
  process.once(signal, () => {
    server.close(() => {
      app.locals.sessionStore.close();
      db.close();
      process.exit(0);
    });
  });
}
