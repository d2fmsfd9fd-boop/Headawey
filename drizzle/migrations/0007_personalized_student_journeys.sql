CREATE TABLE public.student_journeys (
 user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
 introduction text NOT NULL DEFAULT '',
 generation_id uuid,
 updated_at timestamptz NOT NULL DEFAULT now()
);
CREATE TABLE public.student_missions (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 id text NOT NULL,
 title text NOT NULL,
 summary text NOT NULL,
 reason text NOT NULL,
 template_ids text[] NOT NULL DEFAULT '{}',
 dependencies text[] NOT NULL DEFAULT '{}',
 tasks jsonb NOT NULL DEFAULT '[]',
 sort_order integer NOT NULL DEFAULT 0,
 active boolean NOT NULL DEFAULT true,
 active_run uuid,
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (user_id, id)
);
CREATE INDEX student_missions_order_idx ON public.student_missions (user_id,sort_order,id);
CREATE TABLE public.mission_messages (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 mission_id text NOT NULL,
 run_id uuid NOT NULL,
 role text NOT NULL CHECK (role IN ('user','assistant')),
 body text NOT NULL,
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (user_id,mission_id) REFERENCES public.student_missions(user_id,id) ON DELETE CASCADE,
 UNIQUE(user_id,run_id,role)
);
CREATE INDEX mission_messages_history_idx ON public.mission_messages (user_id,mission_id,created_at DESC,id);
GRANT SELECT,INSERT,UPDATE ON public.student_journeys,public.student_missions TO authenticated;
GRANT SELECT,INSERT ON public.mission_messages TO authenticated;
GRANT ALL ON public.student_journeys,public.student_missions,public.mission_messages TO service_role;
ALTER TABLE public.student_journeys ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.student_missions ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.mission_messages ENABLE ROW LEVEL SECURITY;
CREATE POLICY journeys_read ON public.student_journeys FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY journeys_insert ON public.student_journeys FOR INSERT TO authenticated WITH CHECK (user_id=(select auth.uid()));
CREATE POLICY journeys_update ON public.student_journeys FOR UPDATE TO authenticated USING (user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY missions_read ON public.student_missions FOR SELECT TO authenticated USING (user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY missions_insert ON public.student_missions FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY missions_update ON public.student_missions FOR UPDATE TO authenticated USING(user_id=(select auth.uid())) WITH CHECK(user_id=(select auth.uid()));
CREATE POLICY messages_read ON public.mission_messages FOR SELECT TO authenticated USING(user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY messages_insert ON public.mission_messages FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()));
CREATE FUNCTION public.claim_journey(p_run uuid) RETURNS boolean LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 INSERT INTO public.student_journeys(user_id) VALUES(auth.uid()) ON CONFLICT DO NOTHING;
 UPDATE public.student_journeys SET generation_id=p_run WHERE user_id=auth.uid() AND generation_id IS NULL;
 RETURN FOUND;
END; $$;
CREATE FUNCTION public.merge_mission_tasks(p_new jsonb,p_old jsonb) RETURNS jsonb LANGUAGE sql IMMUTABLE SET search_path=public AS $$
 SELECT coalesce(jsonb_agg(t || jsonb_build_object('done',coalesce((SELECT (o->>'done')::boolean FROM jsonb_array_elements(p_old) o WHERE o->>'id'=t->>'id' AND o->>'title'=t->>'title' LIMIT 1),false))), '[]'::jsonb) FROM jsonb_array_elements(p_new) t;
$$;
CREATE FUNCTION public.finish_journey(p_run uuid,p_plan jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
DECLARE m jsonb; pos integer:=0;
BEGIN
 PERFORM 1 FROM public.student_journeys WHERE user_id=auth.uid() AND generation_id=p_run FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Generation conflict'; END IF;
 UPDATE public.student_missions SET active=false WHERE user_id=auth.uid();
 FOR m IN SELECT value FROM jsonb_array_elements(p_plan->'missions') LOOP
 INSERT INTO public.student_missions(user_id,id,title,summary,reason,template_ids,dependencies,tasks,sort_order)
 VALUES(auth.uid(),m->>'id',m->>'title',m->>'summary',m->>'reason',ARRAY(SELECT jsonb_array_elements_text(m->'templateIds')),ARRAY(SELECT jsonb_array_elements_text(m->'dependencies')),public.merge_mission_tasks(m->'tasks','[]'),pos)
 ON CONFLICT(user_id,id) DO UPDATE SET title=excluded.title,summary=excluded.summary,reason=excluded.reason,template_ids=excluded.template_ids,dependencies=excluded.dependencies,tasks=public.merge_mission_tasks(excluded.tasks,student_missions.tasks),sort_order=excluded.sort_order,active=true,updated_at=now();
 pos:=pos+1;
 END LOOP;
 UPDATE public.student_journeys SET introduction=p_plan->>'introduction',generation_id=NULL,updated_at=now() WHERE user_id=auth.uid();
END; $$;
CREATE FUNCTION public.set_mission_task(p_mission text,p_task text,p_done boolean) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 UPDATE public.student_missions SET tasks=(SELECT jsonb_agg(CASE WHEN t->>'id'=p_task THEN jsonb_set(t,'{done}',to_jsonb(p_done)) ELSE t END) FROM jsonb_array_elements(tasks) t),updated_at=now() WHERE user_id=auth.uid() AND id=p_mission AND active_run IS NULL;
 IF NOT FOUND THEN RAISE EXCEPTION 'Mission unavailable or busy'; END IF;
END; $$;
CREATE FUNCTION public.finish_mission_chat(p_mission text,p_run uuid,p_answer text,p_tasks jsonb) RETURNS void LANGUAGE plpgsql SECURITY INVOKER SET search_path=public AS $$
BEGIN
 PERFORM 1 FROM public.student_missions WHERE user_id=auth.uid() AND id=p_mission AND active_run=p_run FOR UPDATE;
 IF NOT FOUND THEN RAISE EXCEPTION 'Conversation conflict'; END IF;
 INSERT INTO public.mission_messages(user_id,mission_id,run_id,role,body) VALUES(auth.uid(),p_mission,p_run,'assistant',p_answer);
 UPDATE public.student_missions SET tasks=public.merge_mission_tasks(p_tasks,tasks),active_run=NULL,updated_at=now() WHERE user_id=auth.uid() AND id=p_mission;
END; $$;
REVOKE ALL ON FUNCTION public.claim_journey(uuid),public.merge_mission_tasks(jsonb,jsonb),public.finish_journey(uuid,jsonb),public.set_mission_task(text,text,boolean),public.finish_mission_chat(text,uuid,text,jsonb) FROM public,anon;
GRANT EXECUTE ON FUNCTION public.claim_journey(uuid),public.merge_mission_tasks(jsonb,jsonb),public.finish_journey(uuid,jsonb),public.set_mission_task(text,text,boolean),public.finish_mission_chat(text,uuid,text,jsonb) TO authenticated,service_role;