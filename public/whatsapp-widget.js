// rev: 2026-09-22
(function () {
  const PAGE_LABEL = "Chat Widget";

  // Garante que o chatvolt-widget.js (que define window.UnoChat) seja carregado,
  // mesmo se a tag <script> separada falhar/for cacheada de forma estranha.
  // O loader diferido do HTML ja injeta o chatvolt (com outra query string), entao
  // procurar so pelo id duplicava o download e a execucao do widget. Checa o src.
  if (!window.UnoChat && !document.querySelector('script[src*="/chatvolt-widget.js"]')) {
    var cv = document.createElement("script");
    cv.id = "uno-chatvolt-loader";
    cv.src = "/chatvolt-widget.js?v=20260602";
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

    #wa-overlay {
      position: fixed; inset: 0; z-index: 9001;
      background: rgba(0,0,0,.55); backdrop-filter: blur(4px);
      display: flex; align-items: center; justify-content: center;
      padding: 16px;
      opacity: 0; pointer-events: none; transition: opacity .2s;
    }
    #wa-overlay.wa-open { opacity: 1; pointer-events: all; }

    #wa-modal {
      background: #fff; border-radius: 20px; width: 100%; max-width: 420px;
      box-shadow: 0 24px 80px rgba(0,0,0,.22);
      transform: translateY(16px) scale(.97);
      transition: transform .25s ease;
      overflow: hidden auto;
      max-height: 92vh;
    }
    #wa-overlay.wa-open #wa-modal { transform: none; }

    #wa-modal-head {
      background: linear-gradient(135deg,#075E54 0%,#128C7E 100%);
      padding: 28px 28px 24px; position: relative; text-align: center;
    }
    #wa-modal-head svg { margin: 0 auto 12px; display: block; }
    #wa-modal-head h3 {
      margin: 0 0 6px; font-family: 'Inter', sans-serif;
      font-size: 18px; font-weight: 800; color: #fff; letter-spacing: -.3px;
    }
    #wa-modal-head p {
      margin: 0; font-family: 'Inter', sans-serif;
      font-size: 13.5px; color: rgba(255,255,255,.7); line-height: 1.5;
    }
    #wa-close {
      position: absolute; top: 14px; right: 16px;
      background: rgba(255,255,255,.15); border: none; cursor: pointer;
      color: #fff; font-size: 18px; line-height: 1;
      width: 28px; height: 28px; border-radius: 50%;
      display: flex; align-items: center; justify-content: center;
      transition: background .15s;
    }
    #wa-close:hover { background: rgba(255,255,255,.3); }

    #wa-modal-body { padding: 24px 28px 28px; }

    .wa-field { margin-bottom: 14px; }
    .wa-field label {
      display: block; font-family: 'Inter', sans-serif;
      font-size: 12px; font-weight: 600; color: #716b63;
      text-transform: uppercase; letter-spacing: .7px; margin-bottom: 6px;
    }
    .wa-field input {
      width: 100%; padding: 11px 14px; border-radius: 9px;
      border: 1.5px solid #dddbd8; font-family: 'Inter', sans-serif;
      font-size: 14px; color: #141414; background: #fff; outline: none;
      box-sizing: border-box; transition: border-color .15s;
    }
    .wa-field input:focus  { border-color: #25D366; }
    .wa-field input::placeholder { color: #b0a89f; }
    .wa-field input.wa-err { border-color: #ef4444; background: #fef2f2; }
    .wa-field .wa-hint {
      display: none; margin-top: 5px;
      font-family: 'Inter', sans-serif; font-size: 11.5px; color: #ef4444;
    }
    .wa-field.wa-invalid .wa-hint { display: block; }

    #wa-submit {
      width: 100%; margin-top: 6px; padding: 13px;
      border-radius: 10px; border: none; cursor: pointer;
      background: #25D366; color: #fff;
      font-family: 'Inter', sans-serif; font-size: 14px; font-weight: 700;
      display: flex; align-items: center; justify-content: center; gap: 8px;
      transition: background .2s; box-shadow: 0 4px 14px rgba(37,211,102,.35);
    }
    #wa-submit:hover    { background: #20b858; }
    #wa-submit:disabled { opacity: .6; cursor: not-allowed; }

    #wa-success {
      text-align: center; padding: 12px 0 4px;
    }
    #wa-success .wa-check {
      width: 60px; height: 60px; border-radius: 50%;
      background: #dcfce7; border: 2px solid #86efac;
      display: flex; align-items: center; justify-content: center;
      margin: 0 auto 16px;
    }
    #wa-success h4 {
      font-family: 'Inter', sans-serif; font-size: 17px;
      font-weight: 800; color: #141414; margin: 0 0 6px;
    }
    #wa-success p {
      font-family: 'Inter', sans-serif; font-size: 13.5px;
      color: #716b63; margin: 0; line-height: 1.5;
    }
    #wa-privacy {
      margin-top: 14px; text-align: center;
      font-family: 'Inter', sans-serif; font-size: 11.5px; color: #b0a89f;
    }
  `;
  const styleEl = document.createElement("style");
  styleEl.textContent = css;
  document.head.appendChild(styleEl);

  /* ── HTML ── */
  const html = `
    <button id="wa-fab" aria-label="Falar pelo WhatsApp">
      <span id="wa-pulse"></span>
      <svg width="30" height="30" viewBox="0 0 24 24" fill="#fff">
        <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347"/>
        <path d="M12.05.018C5.495.018.07 5.443.07 12s5.425 11.982 11.98 11.982c2.04 0 4.001-.519 5.74-1.509l6.19 1.99-2.044-6.093A11.923 11.923 0 0 0 24.03 12C24.03 5.443 18.605.018 12.05.018zm0 21.837a9.855 9.855 0 0 1-5.032-1.378l-.361-.214-3.735 1.201 1.188-3.652-.235-.374A9.855 9.855 0 0 1 2.196 12c0-5.44 4.427-9.867 9.854-9.867 5.428 0 9.855 4.427 9.855 9.867 0 5.44-4.427 9.855-9.855 9.855z"/>
      </svg>
    </button>

    <div id="wa-overlay" role="dialog" aria-modal="true" aria-label="Falar pelo WhatsApp">
      <div id="wa-modal">
        <div id="wa-modal-head">
          <button id="wa-close" aria-label="Fechar">✕</button>
          <svg width="44" height="44" viewBox="0 0 24 24" fill="rgba(255,255,255,.9)">
            <path d="M17.472 14.382c-.297-.149-1.758-.867-2.03-.967-.273-.099-.471-.148-.67.15-.197.297-.767.966-.94 1.164-.173.199-.347.223-.644.075-.297-.15-1.255-.463-2.39-1.475-.883-.788-1.48-1.761-1.653-2.059-.173-.297-.018-.458.13-.606.134-.133.298-.347.446-.52.149-.174.198-.298.298-.497.099-.198.05-.371-.025-.52-.075-.149-.669-1.612-.916-2.207-.242-.579-.487-.5-.669-.51-.173-.008-.371-.01-.57-.01-.198 0-.52.074-.792.372-.272.297-1.04 1.016-1.04 2.479 0 1.462 1.065 2.875 1.213 3.074.149.198 2.096 3.2 5.077 4.487.709.306 1.262.489 1.694.625.712.227 1.36.195 1.871.118.571-.085 1.758-.719 2.006-1.413.248-.694.248-1.289.173-1.413-.074-.124-.272-.198-.57-.347"/>
            <path d="M12.05.018C5.495.018.07 5.443.07 12s5.425 11.982 11.98 11.982c2.04 0 4.001-.519 5.74-1.509l6.19 1.99-2.044-6.093A11.923 11.923 0 0 0 24.03 12C24.03 5.443 18.605.018 12.05.018zm0 21.837a9.855 9.855 0 0 1-5.032-1.378l-.361-.214-3.735 1.201 1.188-3.652-.235-.374A9.855 9.855 0 0 1 2.196 12c0-5.44 4.427-9.867 9.854-9.867 5.428 0 9.855 4.427 9.855 9.867 0 5.44-4.427 9.855-9.855 9.855z"/>
          </svg>
          <h3>Falar com um especialista</h3>
          <p>Preencha seus dados para iniciar o atendimento</p>
        </div>
        <div id="wa-modal-body">
          <div id="wa-form-wrap">
            <!-- Honeypot: campo invisivel pra humanos, irresistivel pra bots. Se preenchido, request e rejeitada. -->
            <div style="position:absolute;left:-9999px;top:-9999px;visibility:hidden" aria-hidden="true">
              <label>Website (deixe em branco)</label>
              <input id="wa-hp" type="text" name="website" autocomplete="off" tabindex="-1"/>
            </div>
            <div class="wa-field">
              <label>Nome completo *</label>
              <input id="wa-nome" type="text" placeholder="Seu nome" autocomplete="name"/>
            </div>
            <div class="wa-field">
              <label>E-mail *</label>
              <input id="wa-email" type="email" placeholder="email@empresa.com" autocomplete="email"/>
            </div>
            <div class="wa-field">
              <label>Telefone / WhatsApp *</label>
              <input id="wa-fone" type="tel" placeholder="(11) 9 9999-9999" autocomplete="tel"/>
            </div>
            <div class="wa-field">
              <label>Segmento *</label>
              <input id="wa-segmento" type="text" placeholder="Ex: Indústria, Varejo, Serviços" autocomplete="off"/>
              <span class="wa-hint">Informe o segmento da empresa.</span>
            </div>
            <div class="wa-field">
              <label>CNPJ *</label>
              <input id="wa-cnpj" type="text" placeholder="00.000.000/0000-00" inputmode="numeric" maxlength="18" autocomplete="off"/>
              <span class="wa-hint">Informe um CNPJ com 14 dígitos.</span>
            </div>
            <button id="wa-submit" type="button">
              <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">
                <path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/>
              </svg>
              Iniciar atendimento
            </button>
            <p id="wa-privacy">🔒 Seus dados não serão compartilhados com terceiros.</p>
          </div>
          <div id="wa-success" style="display:none">
            <div class="wa-check">
              <svg width="28" height="28" viewBox="0 0 24 24" fill="none" stroke="#16a34a" stroke-width="2.5" stroke-linecap="round" stroke-linejoin="round">
                <path d="M20 6 9 17l-5-5"/>
              </svg>
            </div>
            <h4>Iniciando atendimento…</h4>
            <p>A UNIA vai te atender em instantes.</p>
          </div>
        </div>
      </div>
    </div>
  `;

  const wrapper = document.createElement("div");
  wrapper.innerHTML = html;
  document.body.appendChild(wrapper);

  /* ── Referências ── */
  const fab      = document.getElementById("wa-fab");
  const overlay  = document.getElementById("wa-overlay");
  const btnClose = document.getElementById("wa-close");
  const btnSend  = document.getElementById("wa-submit");
  const formWrap = document.getElementById("wa-form-wrap");
  const success  = document.getElementById("wa-success");
  const inputSegmento = document.getElementById("wa-segmento");
  const inputCnpj    = document.getElementById("wa-cnpj");

  /* ── CNPJ: máscara progressiva 00.000.000/0000-00 ── */
  function soDigitos(v) { return (v || "").replace(/\D/g, "").slice(0, 14); }
  function maskCnpj(v) {
    const d = soDigitos(v);
    let out = d.slice(0, 2);
    if (d.length > 2)  out += "." + d.slice(2, 5);
    if (d.length > 5)  out += "." + d.slice(5, 8);
    if (d.length > 8)  out += "/" + d.slice(8, 12);
    if (d.length > 12) out += "-" + d.slice(12, 14);
    return out;
  }
  inputCnpj.addEventListener("input", function () { inputCnpj.value = maskCnpj(inputCnpj.value); });

  /* ── Feedback de erro por campo ── */
  function setInvalid(el, invalid) {
    const field = el.closest(".wa-field");
    if (field) field.classList.toggle("wa-invalid", invalid);
    el.classList.toggle("wa-err", invalid);
  }
  function fail(el) { setInvalid(el, true); el.focus(); }
  ["wa-nome", "wa-email", "wa-fone", "wa-segmento", "wa-cnpj"].forEach(function (id) {
    const el = document.getElementById(id);
    if (el) el.addEventListener("input", function () { setInvalid(el, false); });
  });

  function botaoHtml() {
    return '<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg> Iniciar atendimento';
  }

  /* ── lead já capturado nesta sessão? ── */
  function getLead() {
    try { return JSON.parse(sessionStorage.getItem("uno_lead") || "null"); } catch (_) { return null; }
  }
  function saveLead(l) {
    try { sessionStorage.setItem("uno_lead", JSON.stringify(l)); } catch (_) {}
  }

  /* ── Abrir / fechar form ── */
  function openForm()  {
    overlay.classList.add("wa-open");
    document.getElementById("wa-nome").focus();
    if (window.unoTrack) window.unoTrack("form_start", { form_id: "whatsapp_lead", page: PAGE_LABEL });
  }
  function close() { overlay.classList.remove("wa-open"); }

  // Mesma lógica do FAB: se já temos lead na sessão, abre o chat direto;
  // senão mostra o formulário de captura. Reutilizado por botões "Solicitar Demo"
  // em outras páginas (integracao-detalhe, plugin-detalhe, etc.).
  function openLeadOrChat() {
    const existing = getLead();
    if (existing && window.UnoChat) { window.UnoChat.open(existing); }
    else { openForm(); }
  }
  // Expõe globalmente para uso por botões da página.
  window.UnoLeadForm = { open: openLeadOrChat };

  fab.addEventListener("click", openLeadOrChat);
  btnClose.addEventListener("click", close);
  overlay.addEventListener("click", function(e) { if (e.target === overlay) close(); });
  document.addEventListener("keydown", function(e) { if (e.key === "Escape") close(); });

  /* ── Envio ── */
  btnSend.addEventListener("click", async function () {
    const nome    = document.getElementById("wa-nome").value.trim();
    const email   = document.getElementById("wa-email").value.trim();
    const fone    = document.getElementById("wa-fone").value.trim();
    const segmento = inputSegmento.value.trim();
    const cnpj    = inputCnpj.value.trim();
    const hp      = (document.getElementById("wa-hp") || {}).value || "";

    if (!nome)  { fail(document.getElementById("wa-nome"));  return; }
    if (!email || !email.includes("@")) { fail(document.getElementById("wa-email")); return; }
    if (!fone)  { fail(document.getElementById("wa-fone"));  return; }
    if (!segmento) { fail(inputSegmento); return; }
    if (soDigitos(cnpj).length !== 14) { fail(inputCnpj); return; }

    if (window.unoTrack) window.unoTrack("form_submit_attempt", { form_id: "whatsapp_lead", page: PAGE_LABEL });

    btnSend.disabled = true;
    btnSend.textContent = "Enviando…";

    let leadSaved = false;
    try {
      const resp = await fetch("/api/leads", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ nome, email, telefone: fone, segmento, cnpj, page: PAGE_LABEL, website: hp }),
      });
      leadSaved = resp.ok;
    } catch (_) {}

    const lead = { nome, email, telefone: fone, segmento, cnpj };
    saveLead(lead);
    if (leadSaved && window.unoTrack) {
      // Evento EXCLUSIVO do widget do WhatsApp. Nao usar "generate_lead" aqui:
      // esse nome fica reservado aos formularios das paginas, para que GA4/Ads
      // consigam separar leads de formulario x leads de WhatsApp.
      window.unoTrack("generate_lead_whatsapp", {
        form_id: "whatsapp_lead",
        lead_source: "whatsapp_widget",
        page: PAGE_LABEL,
        value: 1,
        currency: "BRL",
      });
    }

    formWrap.style.display = "none";
    success.style.display  = "block";

    setTimeout(function () {
      close();
      console.log("[Widget] form enviado, lead:", lead, "| UnoChat existe?", !!window.UnoChat);
      // Espera o chatvolt-widget terminar de carregar (window.UnoChat),
      // mesmo que o usuário tenha enviado o form antes do script estar pronto.
      let tentativas = 0;
      (function abrirChat() {
        if (window.UnoChat) { console.log("[Widget] chamando UnoChat.open após", tentativas, "tentativas"); window.UnoChat.open(lead); return; }
        if (tentativas++ < 40) { setTimeout(abrirChat, 150); return; } // ~6s
        console.error("[Widget] UnoChat NÃO carregou após 6s");
        alert("Chat indisponível no momento. Recarregue a página.");
      })();
      /* reset do formulário */
      setTimeout(function () {
        formWrap.style.display = "block";
        success.style.display  = "none";
        btnSend.disabled = false;
        btnSend.innerHTML = botaoHtml();
        document.getElementById("wa-nome").value = "";
        document.getElementById("wa-email").value = "";
        document.getElementById("wa-fone").value = "";
        document.getElementById("wa-segmento").value = "";
        document.getElementById("wa-cnpj").value = "";
        ["wa-nome", "wa-email", "wa-fone", "wa-segmento", "wa-cnpj"].forEach(function (id) {
          const el = document.getElementById(id);
          if (el) setInvalid(el, false);
        });
      }, 1500);
    }, 700);
  });
})();
