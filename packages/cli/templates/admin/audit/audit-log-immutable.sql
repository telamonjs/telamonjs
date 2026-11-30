-- Append-only audit_logs (written by `telamonjs add admin audit`, Postgres 13+).
-- Prisma cannot express a trigger in schema.prisma: append this file to the
-- migration that creates the table (`pnpm db:migrate --name add-audit --create-only`,
-- paste it at the end of the new migration.sql, then `pnpm db:migrate`).
--
-- UPDATE, DELETE and TRUNCATE on audit_logs are refused. The one way to remove
-- rows is the retention purge below, called on purpose:
--   SELECT audit_logs_purge(now() - interval '5 years');
-- It records itself as a PURGE row. This stops the app, an ORM deleteMany or a
-- stray script; the table owner can still drop the trigger, so give the app's
-- database role only INSERT and SELECT on audit_logs when that matters.

CREATE OR REPLACE FUNCTION audit_logs_immutable() RETURNS trigger AS $$
BEGIN
  IF TG_OP = 'DELETE' AND current_setting('telamonjs.audit_purge', true) = 'on' THEN
    RETURN OLD;
  END IF;
  RAISE EXCEPTION 'audit_logs is append-only: % refused', TG_OP
    USING ERRCODE = 'insufficient_privilege',
          HINT = 'Old rows go through SELECT audit_logs_purge(cutoff).';
END;
$$ LANGUAGE plpgsql;

CREATE TRIGGER audit_logs_no_update_delete
  BEFORE UPDATE OR DELETE ON audit_logs
  FOR EACH ROW EXECUTE FUNCTION audit_logs_immutable();

CREATE TRIGGER audit_logs_no_truncate
  BEFORE TRUNCATE ON audit_logs
  FOR EACH STATEMENT EXECUTE FUNCTION audit_logs_immutable();

-- Retention: deletes the rows created before `cutoff`, records the purge and
-- returns how many rows went.
CREATE OR REPLACE FUNCTION audit_logs_purge(cutoff timestamptz) RETURNS bigint AS $$
DECLARE
  removed bigint;
BEGIN
  PERFORM set_config('telamonjs.audit_purge', 'on', true);
  DELETE FROM audit_logs WHERE "createdAt" < cutoff;
  GET DIAGNOSTICS removed = ROW_COUNT;
  PERFORM set_config('telamonjs.audit_purge', 'off', true);
  INSERT INTO audit_logs (id, action, "entityType", metadata, "createdAt")
  VALUES (gen_random_uuid()::text, 'PURGE', 'audit', jsonb_build_object('cutoff', cutoff, 'removed', removed), now());
  RETURN removed;
END;
$$ LANGUAGE plpgsql;
