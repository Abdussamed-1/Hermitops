-- Keep one authorization row per Clerk identity. The service-role key stays on Railway.
CREATE UNIQUE INDEX IF NOT EXISTS operators_clerk_user_id_key
  ON public.operators (clerk_user_id);

