-- Run ONCE in the Supabase SQL editor, after deploying the function (npm run functions:deploy).
-- LEAGUE OF MY OWN shares the project with GRAND PIX, so it reuses the key and URL already in the
-- Vault — nothing to paste. (Check they're there: select name from vault.secrets;)

-- Call the Autopilot every 30 seconds. It only syncs that often while a game is on (2 requests a call,
-- the feed allows 10 a minute); otherwise it syncs every 5 minutes and returns straight away.
create extension if not exists pg_cron;
create extension if not exists pg_net;

select cron.unschedule(jobname) from cron.job where jobname = 'lomo-autopilot';

select cron.schedule(
  'lomo-autopilot',
  '30 seconds',
  $$
  select net.http_post(
    url := (select decrypted_secret from vault.decrypted_secrets where name = 'grand_pix_url') || '/functions/v1/lomo-autopilot',
    headers := jsonb_build_object(
      'Content-Type', 'application/json',
      'Authorization', 'Bearer ' || (select decrypted_secret from vault.decrypted_secrets where name = 'grand_pix_service_key')
    ),
    body := '{}'::jsonb,
    timeout_milliseconds := 120000
  );
  $$
);

-- Check it's running:  select * from cron.job_run_details order by start_time desc limit 5;
-- And what it did:     select ran_at, ok, log from lomo.autopilot_runs order by ran_at desc limit 5;
