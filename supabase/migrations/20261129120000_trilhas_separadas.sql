-- Trilhas separadas da gravação pela extensão (1.15+): o microfone do
-- vendedor e o áudio da chamada (cliente), cada um num arquivo de áudio. A
-- transcrição de cada trilha sai com quem falou, sem depender de separar
-- vozes misturadas. file_url continua sendo a gravação completa (para ouvir
-- e ver), e a análise usa as trilhas quando existem.
ALTER TABLE public.meetings
  ADD COLUMN IF NOT EXISTS faixa_vendedor_url TEXT,
  ADD COLUMN IF NOT EXISTS faixa_cliente_url TEXT;
