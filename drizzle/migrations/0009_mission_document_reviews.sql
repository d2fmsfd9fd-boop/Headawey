CREATE TABLE public.mission_documents (
 id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
 user_id uuid NOT NULL,
 mission_id text NOT NULL,
 name text NOT NULL,
 status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','approved','rejected')),
 review_note text NOT NULL DEFAULT '',
 created_at timestamptz NOT NULL DEFAULT now(),
 FOREIGN KEY (user_id,mission_id) REFERENCES public.student_missions(user_id,id) ON DELETE CASCADE
);
CREATE INDEX mission_documents_mission_idx ON public.mission_documents(user_id,mission_id,created_at DESC,id);
GRANT SELECT,INSERT,UPDATE ON public.mission_documents TO authenticated;
GRANT ALL ON public.mission_documents TO service_role;
ALTER TABLE public.mission_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY mission_documents_read ON public.mission_documents FOR SELECT TO authenticated USING(user_id=(select auth.uid()) OR (select public.has_role((select auth.uid()),'admin')));
CREATE POLICY mission_documents_insert ON public.mission_documents FOR INSERT TO authenticated WITH CHECK(user_id=(select auth.uid()) AND status='pending' AND review_note='');
CREATE POLICY mission_documents_review ON public.mission_documents FOR UPDATE TO authenticated USING((select public.has_role((select auth.uid()),'admin'))) WITH CHECK((select public.has_role((select auth.uid()),'admin')));