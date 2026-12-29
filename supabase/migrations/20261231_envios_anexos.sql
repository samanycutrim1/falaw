-- Planilha anexada aos envios agendados de pauta e relatório.
-- Rode no SQL Editor do Supabase ANTES de publicar o admin que envia anexos.
ALTER TABLE envios_agendados ADD COLUMN IF NOT EXISTS anexos JSONB;
