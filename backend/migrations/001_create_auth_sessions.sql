CREATE TABLE IF NOT EXISTS auth_sessions (
  jti CHAR(64) CHARACTER SET ascii COLLATE ascii_bin NOT NULL,
  expires_at BIGINT UNSIGNED NOT NULL,
  revoked_at BIGINT UNSIGNED NULL,
  PRIMARY KEY (jti),
  KEY idx_auth_sessions_expires_at (expires_at)
) ENGINE=InnoDB;
