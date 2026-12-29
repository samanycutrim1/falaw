/**
 * envios-agendados — Falaw Advogados
 *
 * Envia os e-mails de pauta e relatório que o admin.html gravou em
 * envios_agendados e cuja hora chegou. Chamada pelo pg_cron a cada 5 minutos.
 * Só processa o que já está na fila: não aceita destinatário nem conteúdo na requisição.
 *
 * Secrets: SUPABASE_URL, SUPABASE_SERVICE_ROLE_KEY, GAS_EMAIL_URL, GAS_EMAIL_TOKEN
 */

import { createClient } from "jsr:@supabase/supabase-js@2";

// Chave secreta nova (SUPABASE_SECRET_KEYS); a antiga só enquanto não for desativada.
function chaveServidor(): string {
  try {
    const k = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}")["default"];
    if (k) return k;
  } catch { /* formato inesperado: usa a antiga */ }
  return Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
}

const SB_URL    = Deno.env.get("SUPABASE_URL") ?? "";
const SB_KEY    = chaveServidor();
const GAS_URL   = Deno.env.get("GAS_EMAIL_URL") ?? "";
const GAS_TOKEN = Deno.env.get("GAS_EMAIL_TOKEN") ?? "";

const ESCRITORIO_EMAIL = "contencioso@falaw.com.br";
const REPLY_TO = "ferrazandrade@falaw.com.br";

type Audiencia = Record<string, string | null>;
type Conferencia = { de: string | null; ate: string | null; correspondente: string | null; assinatura: string };
type Envio = {
  id: number; destinatarios: string; assunto: string; html: string;
  audiencia_ids: string[]; conferencia: Conferencia | null;
  anexos?: { nome: string; tipo: string; base64: string }[] | null;
};

// Mesma fórmula de _agendaAssinatura no admin.html.
function assinatura(rows: Audiencia[]): string {
  return rows.map((r) => [r.id, r.data_audiencia, r.horario, r.tipo_audiencia, r.modalidade, r.processo, r.reclamante, r.advogado, r.dados_preposto]
    .map((v) => v ?? "").join("|")).sort().join("\n");
}

async function pautaMudou(sb: ReturnType<typeof createClient>, c: Conferencia): Promise<boolean> {
  let q = sb.from("pauta_audiencias").select("*").neq("status", "cancelada").order("data_audiencia").order("horario");
  if (c.de) q = q.gte("data_audiencia", c.de);
  if (c.ate) q = q.lte("data_audiencia", c.ate);
  const { data, error } = await q;
  if (error) throw new Error(`pauta: ${error.message}`);
  let rows = (data ?? []) as unknown as Audiencia[];
  if (c.correspondente !== null) {
    const nome = c.correspondente.toLowerCase();
    rows = rows.filter((r) => (r.advogado ?? "").toLowerCase().includes(nome) || (r.dados_preposto ?? "").toLowerCase().includes(nome));
  }
  return assinatura(rows) !== c.assinatura;
}

// Devolve um aviso se o e-mail saiu sem os anexos (script do Google desatualizado).
async function enviarEmail(to: string, subject: string, html: string, anexos: Envio["anexos"] = null): Promise<string | null> {
  if (!GAS_URL) throw new Error("GAS_EMAIL_URL não configurado");
  const resp = await fetch(GAS_URL, {
    method: "POST",
    body: JSON.stringify({ to, subject, html, replyTo: REPLY_TO, token: GAS_TOKEN, anexos: anexos ?? [] }),
  });
  if (!resp.ok) throw new Error(`GAS HTTP ${resp.status}`);
  const data = await resp.json().catch(() => null);
  if (data?.ok !== true) throw new Error(`GAS: ${data?.error ?? "sem confirmação de envio"}`);
  return anexos?.length && data.anexos !== anexos.length ? "Saiu SEM o anexo: atualize o script de e-mail no Google." : null;
}

Deno.serve(async () => {
  const sb = createClient(SB_URL, SB_KEY);
  const { data: fila, error } = await sb.from("envios_agendados")
    .select("id").eq("status", "pendente").lte("enviar_em", new Date().toISOString())
    .order("enviar_em").limit(50);
  if (error) return Response.json({ ok: false, erro: error.message }, { status: 500 });

  let enviados = 0;
  const problemas: string[] = [];
  for (const { id } of fila ?? []) {
    // Reserva o item: execuções simultâneas (ou um cancelamento) não geram envio em dobro.
    const { data: reservado } = await sb.from("envios_agendados")
      .update({ status: "enviando" }).eq("id", id).eq("status", "pendente")
      .lte("enviar_em", new Date().toISOString()).select("*");
    const envio = reservado?.[0] as unknown as Envio | undefined;
    if (!envio) continue;

    let status = "enviado";
    let erro: string | null = null;
    try {
      if (envio.conferencia && await pautaMudou(sb, envio.conferencia)) {
        status = "revisar";
        erro = "A pauta mudou depois do agendamento. Envie ou agende novamente.";
      } else {
        erro = await enviarEmail(envio.destinatarios, envio.assunto, envio.html, envio.anexos);
        enviados++;
      }
    } catch (e) {
      status = "erro";
      erro = (e as Error).message;
    }
    const { error: erroStatus } = await sb.from("envios_agendados")
      .update({ status, erro, enviado_em: status === "enviado" ? new Date().toISOString() : null })
      .eq("id", id);
    if (erroStatus) console.error(`envio ${id}: ${erroStatus.message}`);
    if (erro) problemas.push(`${envio.assunto}: ${erro}`);

    // Evita que o aviso automático (pauta-email-notify) repita audiências já comunicadas.
    if (status === "enviado" && envio.audiencia_ids.length) {
      await sb.from("pauta_audiencias")
        .update({ pauta_manual_enviada_at: new Date().toISOString() })
        .in("id", envio.audiencia_ids);
    }
  }

  if (problemas.length) {
    const esc = (s: string) => s.replace(/&/g, "&amp;").replace(/</g, "&lt;");
    await enviarEmail(ESCRITORIO_EMAIL, "ENVIOS AGENDADOS NÃO REALIZADOS",
      `<p>Veja em Admin → Agendamentos:</p><ul>${problemas.map((p) => `<li>${esc(p)}</li>`).join("")}</ul>`)
      .catch((e) => console.error("aviso ao escritório:", (e as Error).message));
  }
  return Response.json({ ok: true, enviados, problemas: problemas.length });
});
