CREATE TABLE IF NOT EXISTS marks (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  owner TEXT UNIQUE NOT NULL,
  x REAL NOT NULL CHECK(x BETWEEN 0 AND 1),
  y REAL NOT NULL CHECK(y BETWEEN 0 AND 1),
  color TEXT NOT NULL
) STRICT;

CREATE TABLE IF NOT EXISTS profiles (name TEXT PRIMARY KEY, snapshot TEXT NOT NULL) STRICT;

-- Even an undo followed by a replacement must invalidate old snapshots.
CREATE TABLE wall_state (id INTEGER PRIMARY KEY, revision INTEGER NOT NULL) STRICT;
INSERT INTO wall_state VALUES (1, 0);
CREATE TRIGGER mark_added AFTER INSERT ON marks BEGIN
  UPDATE wall_state SET revision = revision + 1 WHERE id = 1;
END;
CREATE TRIGGER mark_removed AFTER DELETE ON marks BEGIN
  UPDATE wall_state SET revision = revision + 1 WHERE id = 1;
END;
