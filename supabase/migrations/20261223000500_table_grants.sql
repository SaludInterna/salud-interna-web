-- Migration 0005: Explicit PostgreSQL schema, table, and sequence grants
-- Ensures hosted Supabase migrations run by cli_login_postgres grant the exact
-- least-privilege table/sequence permissions expected by service_role and authenticated
-- (while keeping anon strictly blocked from all direct table access).

GRANT USAGE ON SCHEMA public TO anon, authenticated, service_role;

-- Privileged server-only service_role (Auth Admin / bootstrap / admin workflows)
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT ALL ON ALL SEQUENCES IN SCHEMA public TO service_role;

-- Zero direct table or sequence access for anon (public plans use get_public_plan_by_token RPC only)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM anon;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM anon;

-- Least-privilege table grants for authenticated (further restricted per-row by RLS + triggers)
REVOKE ALL ON ALL TABLES IN SCHEMA public FROM authenticated;
REVOKE ALL ON ALL SEQUENCES IN SCHEMA public FROM authenticated;

GRANT SELECT, INSERT, UPDATE ON public.staff_profiles TO authenticated;
GRANT SELECT, UPDATE ON public.clinic_settings TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.patients TO authenticated;
GRANT SELECT, INSERT, UPDATE ON public.past_medical_history TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.consultations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.follow_up_consultations TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.plans TO authenticated;
GRANT SELECT ON public.record_revisions TO authenticated;

GRANT USAGE, SELECT ON SEQUENCE public.patient_record_number_seq TO authenticated;
