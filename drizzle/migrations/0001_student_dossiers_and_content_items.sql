CREATE TABLE public.student_dossiers (
  user_id uuid PRIMARY KEY REFERENCES public.profiles(id) ON DELETE CASCADE,
  form_data jsonb NOT NULL DEFAULT '{}'::jsonb,
  parcours jsonb NOT NULL DEFAULT '{}'::jsonb,
  sections_done integer NOT NULL DEFAULT 0,
  sections_total integer NOT NULL DEFAULT 0,
  missions_done integer NOT NULL DEFAULT 0,
  missions_total integer NOT NULL DEFAULT 0,
  updated_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT student_dossiers_size CHECK (octet_length(form_data::text) < 200000 AND octet_length(parcours::text) < 400000)
);
GRANT SELECT, INSERT, UPDATE ON public.student_dossiers TO authenticated;
GRANT ALL ON public.student_dossiers TO service_role;
ALTER TABLE public.student_dossiers ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Students read own dossier, admins read all" ON public.student_dossiers FOR SELECT TO authenticated
  USING (user_id = (select auth.uid()) OR (select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Students create own dossier" ON public.student_dossiers FOR INSERT TO authenticated
  WITH CHECK (user_id = (select auth.uid()));
CREATE POLICY "Students update own dossier" ON public.student_dossiers FOR UPDATE TO authenticated
  USING (user_id = (select auth.uid())) WITH CHECK (user_id = (select auth.uid()));
CREATE INDEX student_dossiers_updated_at_idx ON public.student_dossiers (updated_at DESC);

CREATE OR REPLACE FUNCTION public.touch_updated_at() RETURNS trigger
LANGUAGE plpgsql SET search_path = public AS $$
BEGIN
  NEW.updated_at = now();
  RETURN NEW;
END $$;
CREATE TRIGGER student_dossiers_touch BEFORE UPDATE ON public.student_dossiers
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();

CREATE TABLE public.content_items (
  kind text NOT NULL CHECK (kind IN ('form', 'mission', 'university', 'school')),
  item_key text NOT NULL CHECK (char_length(item_key) BETWEEN 1 AND 80),
  data jsonb NOT NULL DEFAULT '{}'::jsonb,
  removed boolean NOT NULL DEFAULT false,
  updated_at timestamptz NOT NULL DEFAULT now(),
  PRIMARY KEY (kind, item_key)
);
GRANT SELECT, INSERT, UPDATE, DELETE ON public.content_items TO authenticated;
GRANT ALL ON public.content_items TO service_role;
ALTER TABLE public.content_items ENABLE ROW LEVEL SECURITY;
CREATE POLICY "Signed-in accounts read content" ON public.content_items FOR SELECT TO authenticated USING (true);
CREATE POLICY "Admins add content" ON public.content_items FOR INSERT TO authenticated
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins edit content" ON public.content_items FOR UPDATE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')))
  WITH CHECK ((select public.has_role((select auth.uid()), 'admin')));
CREATE POLICY "Admins delete content" ON public.content_items FOR DELETE TO authenticated
  USING ((select public.has_role((select auth.uid()), 'admin')));
CREATE TRIGGER content_items_touch BEFORE UPDATE ON public.content_items
  FOR EACH ROW EXECUTE FUNCTION public.touch_updated_at();