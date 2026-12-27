CREATE OR REPLACE FUNCTION public.claim_journey(p_run uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
 IF EXISTS(SELECT 1 FROM public.student_missions WHERE user_id=auth.uid() AND active_run IS NOT NULL) THEN RETURN false; END IF;
 INSERT INTO public.student_journeys(user_id) VALUES(auth.uid()) ON CONFLICT DO NOTHING;
 UPDATE public.student_journeys SET generation_id=p_run WHERE user_id=auth.uid() AND generation_id IS NULL;
 RETURN FOUND;
END; $$;
CREATE FUNCTION public.claim_mission_chat(p_mission text,p_run uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 PERFORM pg_advisory_xact_lock(hashtext(auth.uid()::text));
 IF EXISTS(SELECT 1 FROM public.student_journeys WHERE user_id=auth.uid() AND generation_id IS NOT NULL) THEN RETURN false; END IF;
 UPDATE public.student_missions SET active_run=p_run WHERE user_id=auth.uid() AND id=p_mission AND active AND active_run IS NULL;
 RETURN FOUND;
END; $$;
REVOKE ALL ON FUNCTION public.claim_mission_chat(text,uuid) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.claim_mission_chat(text,uuid) TO authenticated,service_role;