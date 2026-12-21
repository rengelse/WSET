CREATE TABLE IF NOT EXISTS wset_analytics_daily (
 site_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 day DATE NOT NULL,
 metric VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 dimension VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 dimension_value VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 count BIGINT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY (site_id, day, metric, dimension, dimension_value)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS wset_analytics_dedup (
 site_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 event_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 received_at DATETIME NOT NULL,
 PRIMARY KEY (site_id, event_id), KEY expiry (site_id, received_at)
) ENGINE=InnoDB;
CREATE TABLE IF NOT EXISTS wset_analytics_rate (
 site_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 minute_utc DATETIME NOT NULL,
 count INT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY (site_id, minute_utc)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wset_analytics_estate_daily (
 site_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 day DATE NOT NULL,
 metric VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 dimension VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 dimension_value VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 count BIGINT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY (site_id, day, metric, dimension, dimension_value)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wset_analytics_assistant_daily (
 site_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 day DATE NOT NULL,
 metric VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 dimension VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 dimension_value VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 count BIGINT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY (site_id, day, metric, dimension, dimension_value)
) ENGINE=InnoDB;

CREATE TABLE IF NOT EXISTS wset_analytics_conversion_daily (
 site_id VARCHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 day DATE NOT NULL,
 metric VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 dimension VARCHAR(24) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 dimension_value VARCHAR(160) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 count BIGINT UNSIGNED NOT NULL DEFAULT 0,
 PRIMARY KEY (site_id, day, metric, dimension, dimension_value)
) ENGINE=InnoDB;
