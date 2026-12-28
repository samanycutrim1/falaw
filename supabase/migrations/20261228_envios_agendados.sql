-- Fila de envios agendados de pautas e relatórios (criada pelo admin.html,
-- enviada pela edge function envios-agendados). Rode no SQL Editor do Supabase.

CREATE TABLE IF NOT EXISTS envios_agendados (
  id            BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  tipo          TEXT NOT NULL CHECK (tipo IN ('pauta', 'relatorio')),
  enviar_em     TIMESTAMPTZ NOT NULL,
  destinatarios TEXT NOT NULL,
  assunto       TEXT NOT NULL,
  html          TEXT NOT NULL,
  relatorio_id  TEXT,
  audiencia_ids TEXT[] NOT NULL DEFAULT '{}',
  conferencia   JSONB,              -- retrato da pauta usada no e-mail
  status        TEXT NOT NULL DEFAULT 'pendente'
                CHECK (status IN ('pendente', 'enviando', 'enviado', 'cancelado', 'revisar', 'erro')),
  erro          TEXT,
  enviado_em    TIMESTAMPTZ,
  criado_em     TIMESTAMPTZ NOT NULL DEFAULT now()
);
CREATE INDEX IF NOT EXISTS idx_envios_agendados_fila ON envios_agendados (status, enviar_em);

-- Os e-mails saem pelo endereço do escritório e levam códigos de acesso: a chave
-- anon (pública) NÃO pode ler nem gravar aqui. Só quem entra no admin com e-mail e senha.
-- Depende de falaw_is_superadmin() e equipe_acessos (20261120_equipe_acessos.sql).
CREATE OR REPLACE FUNCTION falaw_pode_agendar_envios() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT falaw_is_superadmin()
      OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'admin@falaw.com.br'
      OR EXISTS (SELECT 1 FROM equipe_acessos a
                  WHERE a.user_id = auth.uid() AND a.ativo AND a.tipo = 'admin')
$$;

ALTER TABLE envios_agendados ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON envios_agendados FROM anon;
GRANT SELECT, INSERT, UPDATE ON envios_agendados TO authenticated;
DROP POLICY IF EXISTS "equipe admin" ON envios_agendados;
CREATE POLICY "equipe admin" ON envios_agendados FOR ALL TO authenticated
  USING (falaw_pode_agendar_envios()) WITH CHECK (falaw_pode_agendar_envios());

-- Verifica a fila a cada 5 minutos. Troque <ANON_KEY> pela chave anon do projeto.
SELECT cron.schedule(
  'envios-agendados',
  '*/5 * * * *',
  $$
    SELECT net.http_post(
      url     := 'https://yleofidqkimeanpuothv.supabase.co/functions/v1/envios-agendados',
      headers := '{"Authorization":"Bearer <ANON_KEY>","Content-Type":"application/json"}'::jsonb,
      body    := '{}'::jsonb
    );
  $$
);
