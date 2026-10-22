// rev: 2026-10-22
(function () {
  const PAGE_LABEL = "Chat Widget";

  // Garante que o chatvolt-widget.js (que define window.UnoChat) seja carregado,
  // mesmo se a tag <script> separada falhar/for cacheada de forma estranha.
  // O loader diferido do HTML ja injeta o chatvolt (com outra query string), entao
  // procurar so pelo id duplicava o download e a execucao do widget. Checa o src.
  if (!window.UnoChat && !document.querySelector('script[src*="/chatvolt-widget.js"]')) {
    var cv = document.createElement("script");
    cv.id = "uno-chatvolt-loader";
    cv.src = "/chatvolt-widget.js?v=20261022";
    document.head.appendChild(cv);
  }

  /* ── Estilos ── */
  const css = `
    #wa-fab {
      position: fixed; bottom: 28px; right: 28px; z-index: 9000;
      width: 58px; height: 58px; border-radius: 50%;
      background: #25D366; box-shadow: 0 6px 24px rgba(37,211,102,.45);
      display: flex; align-items: center; justify-content: center;
      cursor: pointer; transition: transform .2s, box-shadow .2s;
      border: none; outline: none;
    }
    #wa-fab:hover { transform: scale(1.08); box-shadow: 0 10px 32px rgba(37,211,102,.55); }
    #wa-fab svg   { display: block; }

    #wa-pulse {
      position: absolute; inset: 0; border-radius: 50%;
      background: rgba(37,211,102,.4);
      animation: wa-ping 2s ease-out infinite;
    }
    @keyframes wa-ping {
      0%   { transform: scale(1);   opacity: .7; }
      70%  { transform: scale(1.55); opacity: 0; }
      100% { transform: scale(1.55); opacity: 0; }
    }
  `;
  const styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ── HTML ── */
  const html = `
    <button id="wa-fab" aria-label="Falar com um especialista">
      <span id="wa-pulse"></span>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347"/>
        <path d="M12.05.018C5.495.018.07 5.443.07 12s5.425 11.982 11.98 11.982c2.04 0 4.001-.519 5.74-1.509l6.19 1.99-2.044-6.093A11.923 11.923 0 0 0 24.03 12C24.03 5.443 18.605.018 12.05.018zm0 21.837a9.855 9.855 0 0 1-5.032-1.378l-.361-.214-3.735 1.201 1.188-3.652-.235-.374A9.855 9.855 0 0 1 2.196 12c0-5.44 4.427-9.867 9.854-9.867 5.428 0 9.855 4.427 9.855 9.867 0 5.44-4.427 9.855-9.855 9.855z"/>
      </svg>
    </button>
  `;

  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);

  const fab = document.getElementById("wa-fab");

  /* ── lead capturado em sessões antigas (quando ainda havia formulário) ── */
  function getLead() {
    try { return JSON.parse(sessionStorage.getItem("uno_lead") || "null"); } catch (_) { return null; }
  }

  // Sem formulário: o bot do CRM conversa e coleta os dados. O clique abre o chat
  // direto, esperando o chatvolt-widget terminar de carregar (window.UnoChat) caso
  // o visitante clique antes do script diferido estar pronto.
  // Reutilizado por botões "Fale com um especialista" / "Solicitar Demo" em outras
  // páginas (integracao-detalhe, plugin-detalhe, etc.).
  function openChat() {
    if (window.unoTrack) window.unoTrack("chat_open", { form_id: "whatsapp_widget", page: PAGE_LABEL });
    let tentativas = 0;
    (function abrir() {
      if (window.UnoChat) { window.UnoChat.open(getLead()); return; }
      if (tentativas++ < 40) { setTimeout(abrir, 150); return; } // ~6s
      console.error("[Widget] UnoChat NÃO carregou após 6s");
      alert("Chat indisponível no momento. Recarregue a página.");
    })();
  }
  // Expõe globalmente para uso por botões da página (nome mantido por compatibilidade).
  window.UnoLeadForm = { open: openChat };

  fab.addEventListener("click", openChat);
})();
