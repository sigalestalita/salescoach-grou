-- Uma análise e uma transcrição por reunião.
--
-- A reanálise pela tela da reunião não apagava a análise, a transcrição e os
-- destaques anteriores: a reunião ficava com duas análises (contadas em dobro
-- nas médias do painel) e a página de compartilhamento, que espera uma só, não
-- mostrava nenhuma. analyze-meeting passa a substituir os anteriores; aqui
-- ficam só os mais recentes de cada reunião.

DELETE FROM public.analysis_results a
  USING public.analysis_results b
 WHERE a.meeting_id = b.meeting_id
   AND (a.created_at, a.id) < (b.created_at, b.id);

DELETE FROM public.transcriptions a
 USING public.transcriptions b
 WHERE a.meeting_id = b.meeting_id
   AND (a.created_at, a.id) < (b.created_at, b.id);

-- Destaques de análises antigas: os gravados antes da análise que ficou.
DELETE FROM public.highlights h
 USING public.analysis_results a
 WHERE h.meeting_id = a.meeting_id
   AND h.created_at < a.created_at - interval '1 minute';
