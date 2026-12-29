/* Artigos enviados em HTML — usado pelo admin (prévia) e pelo reader.html */
var FalawHtmlArticle = (function () {
  function isHtml(content) { return /^\s*</.test(content || ''); }

  // Monta o documento exibido no iframe. Documento completo mantém o próprio
  // visual; trecho solto recebe a tipografia do blog.
  function buildDoc(content) {
    var base = '<base target="_top">';
    if (/<(!doctype|html|head|body)[\s>]/i.test(content)) {
      if (/<head[^>]*>/i.test(content)) return content.replace(/<head[^>]*>/i, function (m) { return m + base; });
      return base + content;
    }
    return '<!DOCTYPE html><html lang="pt-BR"><head><meta charset="UTF-8">' + base
      + '<style>body{margin:0;padding:0 4px;font:17px/1.78 Georgia,serif;color:#060E1A;overflow-wrap:break-word}'
      + 'h1,h2,h3,h4{font-family:Sora,Arial,sans-serif;line-height:1.25;color:#060E1A}'
      + 'a{color:#0D2B5E}img,video,table,iframe{max-width:100%}img{height:auto}'
      + 'blockquote{border-left:3px solid #0D2B5E;margin:24px 0;padding:4px 0 4px 20px;font-style:italic}'
      + 'td,th{border:1px solid #ddd;padding:6px 10px}table{border-collapse:collapse}</style>'
      + '</head><body>' + content + '</body></html>';
  }

  // Sem allow-scripts: scripts do HTML enviado nunca são executados.
  function createFrame(content, title) {
    var f = document.createElement('iframe');
    f.setAttribute('sandbox', 'allow-same-origin allow-popups allow-popups-to-escape-sandbox allow-top-navigation-by-user-activation');
    f.title = title || 'Artigo';
    f.style.cssText = 'width:100%;border:0;display:block;background:#fff;';
    f.srcdoc = buildDoc(content);
    return f;
  }

  // Ajusta a altura do iframe ao conteúdo (para não criar rolagem interna).
  function autoHeight(f) {
    f.addEventListener('load', function () {
      var doc = f.contentDocument;
      if (!doc || !doc.body) return;
      var fit = function () { f.style.height = Math.ceil(doc.documentElement.getBoundingClientRect().height) + 'px'; };
      fit();
      if (window.ResizeObserver) new ResizeObserver(fit).observe(doc.body);
      doc.querySelectorAll('img').forEach(function (img) { img.addEventListener('load', fit); });
    });
  }

  return { isHtml: isHtml, createFrame: createFrame, autoHeight: autoHeight };
})();
