/**
 * Chatvolt — chatbox embutido num popup flutuante.
 *
 * Expõe window.UnoChat.open(lead) — abre o chatbox do Chatvolt dentro
 * de um painel flutuante, passando os dados do lead via "contact" para
 * que a IA já conheça o cliente.
 *
 * O módulo do Chatvolt é ESM; carregamos via import() dinâmico só na
 * primeira vez que o chat é aberto (lazy — não pesa o carregamento).
 */
(function () {
  if (window.UnoChat) return; // já inicializado — evita duplicar o painel
  const AGENT_ID = "cmpoe2g5300i3jjhmb6kzo6va";
  console.log("[Chatvolt] widget script carregado v2");

  /* ── Estilos do painel ── */
  const css = `
    #uno-chat-panel {
      position: fixed; bottom: 28px; right: 28px; z-index: 9100;
      width: min(420px, calc(100vw - 32px));
      height: min(680px, calc(100vh - 90px));
      background: #fff; border-radius: 18px; overflow: hidden;
      box-shadow: 0 24px 80px rgba(0,0,0,.4);
      display: none; flex-direction: column;
      animation: uno-chat-pop .26s cubic-bezier(.2,.8,.2,1);
    }
    @keyframes uno-chat-pop {
      from { opacity: 0; transform: translateY(24px) scale(.96); }
      to   { opacity: 1; transform: none; }
    }
    #uno-chat-panel.uno-open { display: flex; }
    #uno-chat-head {
      display: flex; align-items: center; justify-content: space-between;
      background: linear-gradient(135deg,#FF5F00 0%,#FF8A00 100%);
      padding: 13px 16px; color: #fff; flex-shrink: 0;
    }
    #uno-chat-head .uno-chat-title {
      display: flex; align-items: center; gap: 10px;
      font-family: 'Inter', sans-serif; font-size: 14.5px; font-weight: 700;
    }
    #uno-chat-head .uno-chat-avatar {
      width: 32px; height: 32px; border-radius: 50%;
      background: rgba(255,255,255,.22); display: flex;
      align-items: center; justify-content: center; flex-shrink: 0;
    }
    #uno-chat-close {
      background: rgba(255,255,255,.2); border: none; cursor: pointer;
      color: #fff; font-size: 16px; line-height: 1;
      width: 28px; height: 28px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      transition: background .15s;
    }
    #uno-chat-close:hover { background: rgba(255,255,255,.35); }
    #uno-chat-body { flex: 1; min-height: 0; position: relative; }
    #uno-chat-body chatvolt-chatbox-standard,
    #uno-chat-body > div { width: 100% !important; height: 100% !important; }
    #uno-chat-loading {
      position: absolute; inset: 0; display: flex; align-items: center;
      justify-content: center; background: #fff;
    }
    #uno-chat-loading .uno-spin {
      width: 30px; height: 30px; border: 3px solid #eee;
      border-top-color: #FF5F00; border-radius: 50%;
      animation: uno-spin .8s linear infinite;
    }
    @keyframes uno-spin { to { transform: rotate(360deg); } }

    /* Esconde o botão de emoji do Chatvolt (o picker dispara erro interno) */
    #uno-chat-body [aria-label*="emoji" i],
    #uno-chat-body [aria-label*="Emoji" i],
    #uno-chat-body button[title*="emoji" i],
    #uno-chat-body [class*="emoji" i] { display: none !important; }
  `;
  const styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ── HTML do painel ── */
  const panel = document.createElement("div");
  panel.id = "uno-chat-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Atendimento UNO ERP");
  panel.innerHTML = `
    <div id="uno-chat-head">
      <div class="uno-chat-title">
        <span class="uno-chat-avatar">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
            <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>
          </svg>
        </span>
        <span>Atendimento UNO</span>
      </div>
      <button id="uno-chat-close" aria-label="Fechar atendimento">✕</button>
    </div>
    <div id="uno-chat-body">
      <div id="uno-chat-loading"><div class="uno-spin"></div></div>
    </div>
  `;
  document.body.appendChild(panel);

  const body    = panel.querySelector("#uno-chat-body");
  const loading = panel.querySelector("#uno-chat-loading");
  const btnClose = panel.querySelector("#uno-chat-close");

  let initialized = false;

  function ensureChatbox(lead) {
    if (initialized) return;
    initialized = true;
    console.log("[Chatvolt] ensureChatbox: iniciando");

    // 1. Cria/anexa o elemento ANTES de inicializar
    if (!body.querySelector("chatvolt-chatbox-standard")) {
      var el = document.createElement("chatvolt-chatbox-standard");
      el.style.width = "100%";
      el.style.height = "100%";
      body.appendChild(el);
    }

    // 2. Monta contato + contexto a partir do lead
    var contact = {};
    if (lead) {
      var partes = (lead.nome || "").trim().split(/\s+/);
      if (partes[0]) contact.firstName = partes[0];
      if (partes.length > 1) contact.lastName = partes.slice(1).join(" ");
      if (lead.email) contact.email = lead.email;
      if (lead.telefone) contact.phoneNumber = lead.telefone;
    }
    var ctxParts = [];
    if (lead && lead.nome)    ctxParts.push("Nome do cliente: " + lead.nome);
    if (lead && lead.empresa) ctxParts.push("Empresa: " + lead.empresa);
    ctxParts.push("O cliente preencheu o formulario do site e ja se identificou — nao peca nome ou e-mail novamente; cumprimente-o pelo nome e siga o atendimento.");

    // 3. Disponibiliza a config para o módulo ler e injeta um <script type=module>
    //    (import() dinâmico em script clássico falha em alguns navegadores; o
    //    <script type=module> é o método oficial do Chatvolt e é confiável)
    window.__UNO_CHATVOLT_CFG = {
      agentId: AGENT_ID,
      contact: Object.keys(contact).length ? contact : undefined,
      context: ctxParts.join(". "),
    };
    var s = document.createElement("script");
    s.type = "module";
    s.textContent =
      'import Chatbox from "https://cdn.jsdelivr.net/npm/@chatvolt/embeds@latest/dist/chatbox/index.js";' +
      'try{ Chatbox.initStandard(window.__UNO_CHATVOLT_CFG); console.log("[Chatvolt] initStandard chamado \\u2713"); }' +
      'catch(e){ console.error("[Chatvolt] falha initStandard:", e); }';
    document.head.appendChild(s);

    setTimeout(function () { if (loading) loading.style.display = "none"; }, 1200);
  }

  function open(lead) {
    panel.classList.add("uno-open");
    ensureChatbox(lead);
  }
  function close() { panel.classList.remove("uno-open"); }

  btnClose.addEventListener("click", close);
  document.addEventListener("keydown", function (e) {
    if (e.key === "Escape" && panel.classList.contains("uno-open")) close();
  });

  // API pública usada pelo widget de captura de lead
  window.UnoChat = { open, close };
})();
