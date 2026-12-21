-- R1 schema, one immutable project per dedicated database. No legacy tables touched.
CREATE TABLE IF NOT EXISTS ps_meta (
 id TINYINT UNSIGNED NOT NULL PRIMARY KEY CHECK (id=1),
 project_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL UNIQUE,
 schema_version INT UNSIGNED NOT NULL, schema_hash CHAR(64) CHARACTER SET ascii NOT NULL,
 install_state ENUM('installing','ready') NOT NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_category_revisions (
 category ENUM('New','Existing') NOT NULL PRIMARY KEY, revision BIGINT UNSIGNED NOT NULL DEFAULT 0
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_feeds (
 feed_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 category ENUM('New','Existing') NOT NULL, provider_profile VARCHAR(80) NOT NULL,
 name VARCHAR(255) NOT NULL, legacy_source_code VARCHAR(191) NULL,
 source_url TEXT NOT NULL, secret_ref VARCHAR(191) NULL, scope_key VARCHAR(191) NOT NULL,
 enabled TINYINT(1) NOT NULL DEFAULT 1, archived_at DATETIME(6) NULL,
 mode ENUM('manual','wset','server') NOT NULL DEFAULT 'manual', interval_seconds INT UNSIGNED NULL,
 config_revision BIGINT UNSIGNED NOT NULL DEFAULT 1, active_snapshot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 last_attempt_at DATETIME(6) NULL, last_success_at DATETIME(6) NULL, last_error_code VARCHAR(80) NULL,
 UNIQUE KEY uq_feed_category(feed_id,category), KEY ix_feed_category(category,enabled,archived_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_feed_snapshots (
 snapshot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 feed_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 config_revision BIGINT UNSIGNED NOT NULL, scope_key VARCHAR(191) NOT NULL,
 content_hash CHAR(64) CHARACTER SET ascii NOT NULL, item_count BIGINT UNSIGNED NOT NULL DEFAULT 0,
 coverage ENUM('complete','unknown','partial') NOT NULL DEFAULT 'unknown',
 state ENUM('staging','validated','failed') NOT NULL DEFAULT 'staging', validated_at DATETIME(6) NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 UNIQUE KEY uq_snapshot_feed(feed_id,snapshot_id),
 CONSTRAINT fk_snapshot_feed FOREIGN KEY(feed_id) REFERENCES ps_feeds(feed_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_feed_items (
 snapshot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 external_id VARCHAR(191) COLLATE utf8mb4_bin NOT NULL, reference VARCHAR(191) NULL,
 development_ref VARCHAR(191) NULL, price DECIMAL(19,4) NULL, currency CHAR(3) CHARACTER SET ascii NULL,
 restricted TINYINT(1) NOT NULL DEFAULT 0, field_hash CHAR(64) CHARACTER SET ascii NOT NULL,
 fields_json JSON NOT NULL, PRIMARY KEY(snapshot_id,external_id), KEY ix_item_ref(reference),
 CONSTRAINT fk_item_snapshot FOREIGN KEY(snapshot_id) REFERENCES ps_feed_snapshots(snapshot_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_properties (
 property_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY,
 public_id VARCHAR(191) COLLATE utf8mb4_bin NOT NULL UNIQUE,
 category ENUM('New','Existing') NOT NULL, origin ENUM('supplier','own') NOT NULL,
 lifecycle VARCHAR(40) NOT NULL, visible TINYINT(1) NOT NULL DEFAULT 0,
 reference VARCHAR(191) NULL, price DECIMAL(19,4) NULL, currency CHAR(3) CHARACTER SET ascii NULL,
 fields_json JSON NOT NULL, revision BIGINT UNSIGNED NOT NULL DEFAULT 1,
 updated_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6) ON UPDATE CURRENT_TIMESTAMP(6),
 UNIQUE KEY uq_property_category(property_id,category), KEY ix_property_list(category,property_id), KEY ix_property_public(category,visible,lifecycle,property_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_property_source_links (
 feed_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, external_id VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
 property_id BIGINT UNSIGNED NOT NULL, category ENUM('New','Existing') NOT NULL,
 legacy_alias VARCHAR(191) NULL, decision_json JSON NULL,
 PRIMARY KEY(feed_id,external_id), KEY ix_link_property(property_id),
 CONSTRAINT fk_link_feed FOREIGN KEY(feed_id,category) REFERENCES ps_feeds(feed_id,category),
 CONSTRAINT fk_link_property FOREIGN KEY(property_id,category) REFERENCES ps_properties(property_id,category)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_property_overrides (
 property_id BIGINT UNSIGNED NOT NULL, field_name VARCHAR(100) NOT NULL, locale VARCHAR(16) NOT NULL DEFAULT '',
 value_json JSON NOT NULL, actor VARCHAR(191) NOT NULL, revision BIGINT UNSIGNED NOT NULL,
 PRIMARY KEY(property_id,field_name,locale), CONSTRAINT fk_override_property FOREIGN KEY(property_id) REFERENCES ps_properties(property_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_property_media (
 media_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, property_id BIGINT UNSIGNED NOT NULL,
 media_type ENUM('image','document','video') NOT NULL, file_ref TEXT NOT NULL, sort_order INT UNSIGNED NOT NULL DEFAULT 0,
 metadata_json JSON NULL, KEY ix_media_property(property_id,sort_order),
 CONSTRAINT fk_media_property FOREIGN KEY(property_id) REFERENCES ps_properties(property_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_development_links (
 property_id BIGINT UNSIGNED NOT NULL, development_key VARCHAR(191) COLLATE utf8mb4_bin NOT NULL,
 metadata_json JSON NULL, PRIMARY KEY(property_id,development_key),
 CONSTRAINT fk_development_property FOREIGN KEY(property_id) REFERENCES ps_properties(property_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_review_decisions (
 decision_id BIGINT UNSIGNED AUTO_INCREMENT PRIMARY KEY, feed_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 external_id VARCHAR(191) COLLATE utf8mb4_bin NOT NULL, snapshot_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
 decision_type VARCHAR(40) NOT NULL, basis_hash CHAR(64) CHARACTER SET ascii NOT NULL, actor VARCHAR(191) NOT NULL,
 details_json JSON NULL, decided_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6),
 KEY ix_review_item(feed_id,external_id,decision_id),
 CONSTRAINT fk_review_snapshot FOREIGN KEY(feed_id,snapshot_id) REFERENCES ps_feed_snapshots(feed_id,snapshot_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_jobs (
 job_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY, feed_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin NULL,
 job_type VARCHAR(40) NOT NULL, state VARCHAR(32) NOT NULL, config_revision BIGINT UNSIGNED NULL,
 lease_token CHAR(64) CHARACTER SET ascii NULL, lease_until DATETIME(6) NULL, heartbeat_at DATETIME(6) NULL,
 attempts INT UNSIGNED NOT NULL DEFAULT 0, error_code VARCHAR(80) NULL, progress_json JSON NULL,
 created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), KEY ix_job_state(state,created_at), KEY ix_job_feed(feed_id,state),
 CONSTRAINT fk_job_feed FOREIGN KEY(feed_id) REFERENCES ps_feeds(feed_id)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
CREATE TABLE IF NOT EXISTS ps_operations (
 operation_id CHAR(36) CHARACTER SET ascii COLLATE ascii_bin PRIMARY KEY,
 request_hash CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL, actor VARCHAR(191) NOT NULL,
 operation_type VARCHAR(80) NOT NULL, status ENUM('pending','committed') NOT NULL,
 result_json JSON NULL, created_at DATETIME(6) NOT NULL DEFAULT CURRENT_TIMESTAMP(6), committed_at DATETIME(6) NULL,
 KEY ix_operation_time(committed_at)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci;
