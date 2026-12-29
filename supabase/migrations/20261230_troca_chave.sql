-- Regras necessárias para o site funcionar com a chave pública. Rode no SQL Editor.
-- Depende de falaw_pode_ver_informativos() (20261229_informativos.sql). Só acrescenta regras.

-- Menções: usadas no admin e no portal (que não tem login do Supabase)
DROP POLICY IF EXISTS "mencoes portal e admin" ON mencoes;
CREATE POLICY "mencoes portal e admin" ON mencoes FOR ALL TO anon, authenticated USING (true) WITH CHECK (true);

-- Dados brutos do iFood e moderação de comentários: só a equipe logada
DROP POLICY IF EXISTS "equipe falaw" ON "IfoodRawData";
CREATE POLICY "equipe falaw" ON "IfoodRawData" FOR ALL TO authenticated
  USING (falaw_pode_ver_informativos()) WITH CHECK (falaw_pode_ver_informativos());
DROP POLICY IF EXISTS "equipe falaw" ON comments;
CREATE POLICY "equipe falaw" ON comments FOR ALL TO authenticated
  USING (falaw_pode_ver_informativos()) WITH CHECK (falaw_pode_ver_informativos());

-- Currículos: o formulário público só envia; a equipe logada gerencia
DROP POLICY IF EXISTS "envio de curriculo" ON storage.objects;
CREATE POLICY "envio de curriculo" ON storage.objects FOR INSERT TO anon
  WITH CHECK (bucket_id = 'curriculos');
DROP POLICY IF EXISTS "equipe curriculos" ON storage.objects;
CREATE POLICY "equipe curriculos" ON storage.objects FOR ALL TO authenticated
  USING (bucket_id = 'curriculos' AND falaw_pode_ver_informativos())
  WITH CHECK (bucket_id = 'curriculos' AND falaw_pode_ver_informativos());
