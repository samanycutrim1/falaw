/**
 * Falaw E-mail Sender — Google Apps Script
 * Implante como Web App na conta ferrazandrade@falaw.com.br:
 *   Implantar → Nova implantação → Web App
 *   Executar como: Eu (ferrazandrade@falaw.com.br)
 *   Quem pode acessar: Qualquer pessoa
 *
 * Depois copie a URL gerada e cole em:
 *   Admin Falaw → Configurações → Google Apps Script — URL de envio de e-mail
 */

// Quem pode enviar: a equipe logada no admin, ou as funções do Supabase com a senha
// interna. A senha NÃO fica no código: cadastre em Configurações do projeto →
// Propriedades do script → GAS_TOKEN (o mesmo valor do secret GAS_EMAIL_TOKEN no Supabase).
var SUPABASE_URL = 'https://yleofidqkimeanpuothv.supabase.co';
var SUPABASE_KEY = 'sb_publishable_Lz028EaqbPI-84U8wRLJhQ_zKHb9tKD'; // chave pública

function autorizado_(payload) {
  var senha = PropertiesService.getScriptProperties().getProperty('GAS_TOKEN');
  if (senha && payload.token === senha) return true;
  if (!payload.sessao) return false;
  var r = UrlFetchApp.fetch(SUPABASE_URL + '/rest/v1/rpc/falaw_pode_ver_informativos', {
    method: 'post',
    contentType: 'application/json',
    payload: '{}',
    headers: { apikey: SUPABASE_KEY, Authorization: 'Bearer ' + payload.sessao },
    muteHttpExceptions: true
  });
  return r.getResponseCode() === 200 && r.getContentText().trim() === 'true';
}

// Rode uma vez no editor para autorizar a consulta ao Supabase (não envia e-mail).
function autorizarAcesso() {
  Logger.log(autorizado_({ sessao: 'teste' }) ? 'ERRO: aceitou sessão falsa' : 'OK');
}

function doPost(e) {
  try {
    if (!e) throw new Error('Evento (e) indefinido — não execute doPost diretamente; use testDoPost.');
    if (!e.postData || !e.postData.contents) {
      throw new Error('postData vazio ou ausente. type: ' + (e.postData ? e.postData.type : 'null'));
    }

    var payload = JSON.parse(e.postData.contents);
    Logger.log('payload.to: ' + payload.to);
    Logger.log('payload.subject: ' + payload.subject);

    if (!autorizado_(payload)) {
      return ContentService
        .createTextOutput(JSON.stringify({ ok: false, error: 'Unauthorized' }))
        .setMimeType(ContentService.MimeType.JSON);
    }

    var subject = payload.subject || '(sem assunto)';
    var html    = payload.html    || payload.body || '';
    var to      = payload.to      || '';
    var replyTo = payload.replyTo || 'ferrazandrade@falaw.com.br';

    if (!to) throw new Error('Campo "to" vazio.');

    // Divide destinatários em lotes de 50 (limite do GmailApp por mensagem)
    // Filtra emails inválidos (pontos consecutivos, sem @, etc.)
    var emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    var allRecipients = to.split(',').map(function(e) { return e.trim(); }).filter(Boolean);
    var recipients = allRecipients.filter(function(addr) {
      return emailRegex.test(addr) && addr.indexOf('..') === -1;
    });
    var skipped = allRecipients.length - recipients.length;
    if (skipped > 0) Logger.log('Ignorados ' + skipped + ' email(s) inválido(s).');
    if (!recipients.length) throw new Error('Nenhum destinatário válido após filtragem.');
    var anexos = (payload.anexos || []).map(function(a) {
      return Utilities.newBlob(Utilities.base64Decode(a.base64), a.tipo, a.nome);
    });
    var BATCH = 50;
    var sent = 0;
    for (var i = 0; i < recipients.length; i += BATCH) {
      var batch = recipients.slice(i, i + BATCH);
      Logger.log('Enviando lote ' + (i/BATCH+1) + ': ' + batch.join(', '));
      GmailApp.sendEmail(batch[0], subject, '', {
        htmlBody: html,
        bcc: batch.slice(1).join(','),
        replyTo: replyTo,
        name: 'Falaw Advogados',
        attachments: anexos
      });
      sent += batch.length;
    }

    Logger.log('Total enviado: ' + sent + ' destinatário(s).');

    return ContentService
      .createTextOutput(JSON.stringify({ ok: true, anexos: anexos.length }))
      .setMimeType(ContentService.MimeType.JSON);

  } catch (err) {
    Logger.log('ERRO doPost: ' + err.message + ' | stack: ' + err.stack);
    return ContentService
      .createTextOutput(JSON.stringify({ ok: false, error: err.message }))
      .setMimeType(ContentService.MimeType.JSON);
  }
}

function testDoPost() {
  var mockEvent = {
    postData: {
      contents: JSON.stringify({
        token: PropertiesService.getScriptProperties().getProperty('GAS_TOKEN'),
        subject: 'Teste GAS Falaw',
        html: '<p>Teste de envio via doPost simulado.</p>',
        to: 'ferrazandrade@falaw.com.br',
        replyTo: 'ferrazandrade@falaw.com.br'
      }),
      type: 'application/json'
    }
  };
  var result = doPost(mockEvent);
  Logger.log('Resultado: ' + result.getContent());
}

function testSendEmail() {
  GmailApp.sendEmail(
    'ferrazandrade@falaw.com.br',
    'Teste GAS Falaw',
    '',
    { htmlBody: '<p>Teste de autorização do GAS.</p>', name: 'Falaw Advogados' }
  );
  Logger.log('Teste enviado com sucesso.');
}

// Responde a requisições OPTIONS (preflight CORS) — necessário para no-cors do browser
function doGet(e) {
  return ContentService
    .createTextOutput('Falaw Email Sender ativo.')
    .setMimeType(ContentService.MimeType.TEXT);
}
