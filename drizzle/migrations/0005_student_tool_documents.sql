CREATE TABLE public.student_tool_documents (
 user_id uuid NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
 kind text NOT NULL CHECK (kind IN ('cv','letter')),
 html text NOT NULL CHECK (length(html) BETWEEN 1 AND 200000),
 body_text text NOT NULL CHECK (length(body_text) BETWEEN 1 AND 50000),
 updated_at timestamptz NOT NULL DEFAULT now(),
 PRIMARY KEY (user_id, kind)
);
GRANT SELECT, INSERT, UPDATE ON public.student_tool_documents TO authenticated;
GRANT ALL ON public.student_tool_documents TO service_role;
ALTER TABLE public.student_tool_documents ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students and admin read tool documents" ON public.student_tool_documents FOR SELECT TO authenticated USING (user_id = (select auth.uid()) OR public.has_role((select auth.uid()), 'admin'));
CREATE POLICY "Students create own tool documents" ON public.student_tool_documents FOR INSERT TO authenticated WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Students update own tool documents" ON public.student_tool_documents FOR UPDATE TO authenticated USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE FUNCTION public.touch_tool_document() RETURNS trigger LANGUAGE plpgsql SET search_path = public AS $$ BEGIN NEW.updated_at = now(); RETURN NEW; END $$;
CREATE TRIGGER tool_document_updated BEFORE INSERT OR UPDATE ON public.student_tool_documents FOR EACH ROW EXECUTE FUNCTION public.touch_tool_document();