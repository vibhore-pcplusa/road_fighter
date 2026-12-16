<?php
// init_db.php - run once in browser or CLI to create DB
$dataDir = __DIR__ . '/../road_fighter_data';
if (!is_dir($dataDir)) { mkdir($dataDir, 0755, true); }
$dbFile = $dataDir . '/scores.db';
$db = new PDO('sqlite:' . $dbFile);
$db->setAttribute(PDO::ATTR_ERRMODE, PDO::ERRMODE_EXCEPTION);
$db->exec("CREATE TABLE IF NOT EXISTS scores (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  name TEXT,
  score INTEGER,
  created_at TEXT
)");
echo "DB initialized: $dbFile\n";
