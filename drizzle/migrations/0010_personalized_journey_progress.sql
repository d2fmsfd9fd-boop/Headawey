CREATE VIEW public.student_journey_progress WITH (security_invoker=true) AS
 SELECT user_id, count(*)::integer AS missions_total,
 count(*) FILTER (WHERE jsonb_array_length(tasks)>0 AND NOT EXISTS(SELECT 1 FROM jsonb_array_elements(tasks) t WHERE coalesce((t->>'done')::boolean,false)=false))::integer AS missions_done
 FROM public.student_missions WHERE active GROUP BY user_id;
GRANT SELECT ON public.student_journey_progress TO authenticated,service_role;