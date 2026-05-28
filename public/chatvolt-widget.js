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
  const AGENT_ID = "cmpoe2g5300i3jjhmb6kzo6va";
  console.log("[Chatvolt] widget carregado ✓");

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
            <path d="M12 5a3 3 0 1 0-5.997.125 4 4 0 0 0-2.526 5.77 4 4 0 0 0 .556 6.588A4 4 0 1 0 12 18Z"/>
            <path d="M12 5a3 3 0 1 1 5.997.125 4 4 0 0 1 2.526 5.77 4 4 0 0 1-.556 6.588A4 4 0 1 1 12 18Z"/>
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

  async function ensureChatbox(lead) {
    if (initialized) { console.log("[Chatvolt] já inicializado, só reabrindo"); return; }
    console.log("[Chatvolt] inicializando chatbox…");
    try {
      // 1. Cria/anexa o elemento ANTES de inicializar (o initStandard procura por ele)
      let el = body.querySelector("chatvolt-chatbox-standard");
      if (!el) {
        el = document.createElement("chatvolt-chatbox-standard");
        el.style.width = "100%";
        el.style.height = "100%";
        body.appendChild(el);
      }

      // 2. Importa o módulo do Chatvolt
      const mod = await import("https://cdn.jsdelivr.net/npm/@chatvolt/embeds@latest/dist/chatbox/index.js");
      const Chatbox = mod.default || mod.Chatbox || mod;
      if (!Chatbox || typeof Chatbox.initStandard !== "function") {
        throw new Error("Chatbox.initStandard indisponível no módulo");
      }

      // 2b. Garante que o custom element foi registrado pelo módulo antes de inicializar
      //     (evita race condition quando o módulo vem do cache do navegador)
      if (window.customElements && customElements.whenDefined) {
        try {
          await Promise.race([
            customElements.whenDefined("chatvolt-chatbox-standard"),
            new Promise(r => setTimeout(r, 1500)),
          ]);
        } catch (_) {}
      }

      // 3. Monta o contato e contexto a partir do lead
      const contact = {};
      if (lead) {
        const partes = (lead.nome || "").trim().split(/\s+/);
        if (partes[0]) contact.firstName = partes[0];
        if (partes.length > 1) contact.lastName = partes.slice(1).join(" ");
        if (lead.email) contact.email = lead.email;
        if (lead.telefone) contact.phoneNumber = lead.telefone;
      }
      const ctxParts = [];
      if (lead && lead.nome)    ctxParts.push("Nome do cliente: " + lead.nome);
      if (lead && lead.empresa) ctxParts.push("Empresa: " + lead.empresa);
      ctxParts.push("O cliente preencheu o formulário do site e já se identificou — não peça nome ou e-mail novamente; cumprimente-o pelo nome e siga o atendimento.");

      // 4. Inicializa
      Chatbox.initStandard({
        agentId: AGENT_ID,
        ...(Object.keys(contact).length ? { contact } : {}),
        context: ctxParts.join(". "),
      });

      initialized = true;
      console.log("[Chatvolt] initStandard chamado ✓");
      setTimeout(() => { if (loading) loading.style.display = "none"; }, 800);
    } catch (e) {
      console.error("[Chatvolt] falha ao iniciar:", e);
      if (loading) loading.innerHTML = '<p style="font-family:Inter,sans-serif;font-size:13px;color:#888;padding:20px;text-align:center">Não foi possível carregar o chat agora.<br>Recarregue a página e tente de novo.</p>';
    }
  }

  function open(lead) {
    console.log("[Chatvolt] open() chamado", lead);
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
