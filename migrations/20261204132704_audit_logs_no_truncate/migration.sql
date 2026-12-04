-- audit_logs is append-only: TRUNCATE is blocked too (UPDATE and DELETE already are).
-- A TRUNCATE ... CASCADE on organizations or users reaches this table and fails as well.
CREATE TRIGGER audit_logs_no_truncate
BEFORE TRUNCATE ON audit_logs
FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_block_changes();
