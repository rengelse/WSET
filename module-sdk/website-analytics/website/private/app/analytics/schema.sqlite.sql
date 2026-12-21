CREATE TABLE IF NOT EXISTS wset_analytics_daily (
 site_id TEXT COLLATE BINARY NOT NULL,
 day TEXT NOT NULL,
 metric TEXT COLLATE BINARY NOT NULL,
 dimension TEXT COLLATE BINARY NOT NULL,
 dimension_value TEXT COLLATE BINARY NOT NULL,
 count INTEGER NOT NULL DEFAULT 0 CHECK(typeof(count)='integer' AND count>=0),
 PRIMARY KEY(site_id,day,metric,dimension,dimension_value)
) WITHOUT ROWID;
CREATE TABLE IF NOT EXISTS wset_analytics_dedup (
 site_id TEXT COLLATE BINARY NOT NULL,
 event_id TEXT COLLATE BINARY NOT NULL,
 received_at TEXT NOT NULL,
 PRIMARY KEY(site_id,event_id)
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS wset_analytics_dedup_expiry ON wset_analytics_dedup(site_id,received_at);
CREATE TABLE IF NOT EXISTS wset_analytics_rate (
 site_id TEXT COLLATE BINARY NOT NULL,
 minute_utc TEXT NOT NULL,
 count INTEGER NOT NULL DEFAULT 0 CHECK(typeof(count)='integer' AND count>=0),
 PRIMARY KEY(site_id,minute_utc)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS wset_analytics_estate_daily (
 site_id TEXT COLLATE BINARY NOT NULL,
 day TEXT NOT NULL,
 metric TEXT COLLATE BINARY NOT NULL,
 dimension TEXT COLLATE BINARY NOT NULL,
 dimension_value TEXT COLLATE BINARY NOT NULL,
 count INTEGER NOT NULL DEFAULT 0 CHECK(typeof(count)='integer' AND count>=0),
 PRIMARY KEY(site_id,day,metric,dimension,dimension_value)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS wset_analytics_assistant_daily (
 site_id TEXT COLLATE BINARY NOT NULL,
 day TEXT NOT NULL,
 metric TEXT COLLATE BINARY NOT NULL,
 dimension TEXT COLLATE BINARY NOT NULL,
 dimension_value TEXT COLLATE BINARY NOT NULL,
 count INTEGER NOT NULL DEFAULT 0 CHECK(typeof(count)='integer' AND count>=0),
 PRIMARY KEY(site_id,day,metric,dimension,dimension_value)
) WITHOUT ROWID;

CREATE TABLE IF NOT EXISTS wset_analytics_conversion_daily (
 site_id TEXT COLLATE BINARY NOT NULL,
 day TEXT NOT NULL,
 metric TEXT COLLATE BINARY NOT NULL,
 dimension TEXT COLLATE BINARY NOT NULL,
 dimension_value TEXT COLLATE BINARY NOT NULL,
 count INTEGER NOT NULL DEFAULT 0 CHECK(typeof(count)='integer' AND count>=0),
 PRIMARY KEY(site_id,day,metric,dimension,dimension_value)
) WITHOUT ROWID;
