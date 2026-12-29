-- Histórico de informativos compartilhado entre os computadores (aba Informativos
-- do admin.html). Rode no SQL Editor do Supabase.
-- Depende de falaw_is_superadmin() e equipe_acessos (20261120_equipe_acessos.sql).

CREATE TABLE IF NOT EXISTS informativos (
  id        TEXT PRIMARY KEY,
  titulo    TEXT NOT NULL,
  html      TEXT NOT NULL,
  criado_em TIMESTAMPTZ NOT NULL DEFAULT now()
);
-- Lista de e-mails de cada envio, para reaproveitar no próximo
ALTER TABLE informativos ADD COLUMN IF NOT EXISTS destinatarios TEXT;

-- A chave anon (pública) não lê nem grava: só quem entra no admin com e-mail e senha.
CREATE OR REPLACE FUNCTION falaw_pode_ver_informativos() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public, auth AS $$
  SELECT falaw_is_superadmin()
      OR lower(coalesce(auth.jwt() ->> 'email', '')) = 'admin@falaw.com.br'
      OR EXISTS (SELECT 1 FROM equipe_acessos a
                  WHERE a.user_id = auth.uid() AND a.ativo)
$$;

ALTER TABLE informativos ENABLE ROW LEVEL SECURITY;
REVOKE ALL ON informativos FROM anon;
GRANT SELECT, INSERT, DELETE ON informativos TO authenticated;
DROP POLICY IF EXISTS "equipe falaw" ON informativos;
CREATE POLICY "equipe falaw" ON informativos FOR ALL TO authenticated
  USING (falaw_pode_ver_informativos()) WITH CHECK (falaw_pode_ver_informativos());

-- Destinatários de cada envio, para reaproveitar a lista no próximo.
ALTER TABLE informativos ADD COLUMN IF NOT EXISTS destinatarios TEXT;
