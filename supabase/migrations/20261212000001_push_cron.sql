-- Every 15 minutes, ask the push-due function to ping habits that are due.
-- The cron secret is read from Vault at run time. It is not stored here.

select cron.unschedule(jobid)
from cron.job
where jobname = 'life-push';

select cron.schedule(
  'life-push',
  '*/15 * * * *',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'project_url') || '/functions/v1/push-due',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'x-cron-secret', (select decrypted_secret from vault.decrypted_secrets where name = 'life_push_cron')
    ),
    body := '{}'::jsonb
  );
  $$
);
