// rev: 2026-12-03b — Atendimento UNO: chat nativo do CRM (/api/webchat) + rastreamento dataLayer/GTM.
/**
 * UNO Chat — chat nativo do site, conectado ao Atendimento do CRM (UNO Marketing),
 * COM rastreamento completo de tráfego (UTM / gclid / gbraid / wbraid / fbclid / _fbp / _fbc / _ga)
 * e eventos de dataLayer (GTM / GA4 / Google Ads Enhanced Conversions / Meta).
 *
 * Fluxo: cadastro CONVERSACIONAL determinístico (Nome, E-mail, WhatsApp, Empresa, CNPJ,
 * Faturamento) → registra o lead no CRM via /api/webchat (NÃO depende da Integração ERP)
 * já com o rastreio → o Bot de IA assume → humano pode assumir a qualquer momento.
 *
 * O lead e o rastreio chegam na ficha do CRM; o gestor de tráfego recebe tudo pelo dataLayer.
 *
 * API pública: window.UnoChat.open(lead) / window.UnoChat.close() / window.unoChatOpen()
 * Config opcional (antes deste script):
 *   window.UNO_CRM_URL     = "https://marketing.unoerp.com.br"  (endpoint do CRM)
 *   window.UNO_CHAT_BRAND  = "unoerp" | "unosolucoes"           (força a marca; padrão: pelo domínio)
 *   window.UNO_CHAT_NO_FAB = true                                (não mostra o botão flutuante próprio)
 */
(function () {
  if (window.__unoChatWidget) return; window.__unoChatWidget = true;
  var CRM = (window.UNO_CRM_URL || "https://marketing.unoerp.com.br").replace(/\/+$/, "");
  var POLL_MS = 3000;
  var SHOW_FAB = window.UNO_CHAT_NO_FAB !== true;

  /* ============================ IDENTIDADE / MARCA ============================ */
  function visitorId() {
    try {
      var k = "uno_chat_vid", v = localStorage.getItem(k);
      if (!v) { v = "web-" + ((crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2, 12))); localStorage.setItem(k, v); }
      return v;
    } catch (e) { return "web-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  }
  var VID = visitorId();
  var BRAND = window.UNO_CHAT_BRAND || (/unosolucoes/i.test(location.hostname) ? "unosolucoes" : "unoerp");
  function isRegistered() { try { return localStorage.getItem("uno_chat_reg_" + VID) === "1"; } catch (e) { return false; } }
  function setRegistered() { try { localStorage.setItem("uno_chat_reg_" + VID, "1"); } catch (e) {} }

  /* ============================ RASTREAMENTO ============================ */
  function onlyDigits(s) { return String(s || "").replace(/\D/g, ""); }
  function firstName(n) { return String(n || "").trim().split(/\s+/)[0]; }
  function phoneE164(v) { var dd = onlyDigits(v).replace(/^55(?=\d{10,11}$)/, ""); return dd ? "+55" + dd : ""; }
  function getParam(name) { try { return new URLSearchParams(location.search).get(name) || ""; } catch (e) { return ""; } }
  function getCookie(name) {
    var m = document.cookie.match(new RegExp("(?:^|; )" + name.replace(/([.$?*|{}()[\]\\/+^])/g, "\\$1") + "=([^;]*)"));
    return m ? decodeURIComponent(m[1]) : "";
  }
  // First-touch: guarda UTMs/IDs de clique da PRIMEIRA página da sessão e não sobrescreve ao navegar.
  function captureTracking() {
    var keys = ["utm_source", "utm_medium", "utm_campaign", "utm_content", "utm_term", "gclid", "gbraid", "wbraid", "fbclid"];
    var saved = {}; try { saved = JSON.parse(localStorage.getItem("uno_trk") || "{}"); } catch (e) {}
    keys.forEach(function (k) { if (!saved[k]) { var v = getParam(k); if (v) saved[k] = v; } });
    try { localStorage.setItem("uno_trk", JSON.stringify(saved)); } catch (e) {}
    return saved;
  }
  var TRK = captureTracking();
  // Monta o bloco de rastreio enviado ao CRM (UTMs persistidos + cookies lidos na hora).
  function trackingBody() {
    return {
      utm_source: TRK.utm_source || "", utm_medium: TRK.utm_medium || "", utm_campaign: TRK.utm_campaign || "",
      utm_term: TRK.utm_term || "", utm_content: TRK.utm_content || "",
      gclid: TRK.gclid || "", gbraid: TRK.gbraid || "", wbraid: TRK.wbraid || "", fbclid: TRK.fbclid || "",
      fbp: getCookie("_fbp") || "", fbc: getCookie("_fbc") || "", referrer: document.referrer || "",
      page: location.pathname
    };
  }
  function dl(obj) { window.dataLayer = window.dataLayer || []; window.dataLayer.push(obj); }

  /* ============================ ESTILO ============================ */
  var css = "\
  #uno-fab{position:fixed;right:24px;bottom:24px;z-index:9099;width:60px;height:60px;border-radius:50%;border:0;cursor:pointer;background:linear-gradient(135deg,#FF8A00,#FF5F00);color:#fff;box-shadow:0 8px 24px rgba(255,90,0,.45);display:flex;align-items:center;justify-content:center;transition:transform .2s ease}\
  #uno-fab:hover{transform:scale(1.07)}#uno-fab svg{width:28px;height:28px}#uno-fab.uno-hide{display:none}\
  #uno-fab .uno-badge{position:absolute;top:-2px;right:-2px;width:16px;height:16px;border-radius:50%;background:#22c55e;border:2px solid #fff}\
  #uno-chat-panel{position:fixed;bottom:24px;right:24px;z-index:9100;width:min(400px,calc(100vw - 32px));height:min(640px,calc(100vh - 90px));background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 24px 80px rgba(0,0,0,.4);display:none;flex-direction:column;font-family:'Inter',system-ui,sans-serif;animation:uno-pop .26s cubic-bezier(.2,.8,.2,1)}\
  @keyframes uno-pop{from{opacity:0;transform:translateY(24px) scale(.96)}to{opacity:1;transform:none}}\
  #uno-chat-panel.uno-open{display:flex}\
  #uno-chat-head{display:flex;align-items:center;justify-content:space-between;background:linear-gradient(135deg,#FF5F00 0%,#FF8A00 100%);padding:13px 16px;color:#fff;flex-shrink:0}\
  #uno-chat-head .t{display:flex;align-items:center;gap:10px;font-size:14.5px;font-weight:700}\
  #uno-chat-head .av{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;flex-shrink:0}\
  #uno-chat-head .st{font-size:11px;font-weight:500;opacity:.9;display:block;margin-top:1px}\
  #uno-chat-close{background:rgba(255,255,255,.2);border:none;cursor:pointer;color:#fff;font-size:16px;line-height:1;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center}\
  #uno-chat-close:hover{background:rgba(255,255,255,.35)}\
  #uno-chat-log{flex:1;min-height:0;overflow-y:auto;padding:16px;background:#F7F7F8;display:flex;flex-direction:column;gap:10px}\
  .uno-b{max-width:82%;padding:9px 13px;border-radius:14px;font-size:14px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word}\
  .uno-b.in{align-self:flex-end;background:#FF5F00;color:#fff;border-bottom-right-radius:4px}\
  .uno-b.out{align-self:flex-start;background:#fff;color:#18181b;border:1px solid #ececef;border-bottom-left-radius:4px}\
  .uno-b a{color:#FF5F00;text-decoration:underline;word-break:break-all}.uno-b.in a{color:#fff}\
  .uno-who{font-size:10.5px;color:#9a9aa2;margin:0 2px -4px;align-self:flex-start}\
  .uno-opts{display:flex;flex-wrap:wrap;gap:6px;align-self:flex-start;max-width:90%}\
  .uno-opt{background:#fff;border:1.5px solid #FF8A00;color:#FF5F00;font-weight:600;font-size:13px;padding:7px 12px;border-radius:999px;cursor:pointer;font-family:inherit}\
  .uno-opt:hover{background:#FFF2E8}\
  .uno-typing{align-self:flex-start;display:flex;gap:4px;padding:11px 14px;background:#fff;border:1px solid #ececef;border-radius:14px}\
  .uno-typing span{width:7px;height:7px;border-radius:50%;background:#c3c3cc;animation:uno-bl 1s infinite}\
  .uno-typing span:nth-child(2){animation-delay:.15s}.uno-typing span:nth-child(3){animation-delay:.3s}\
  @keyframes uno-bl{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}\
  #uno-chat-foot{flex-shrink:0;border-top:1px solid #ececef;background:#fff;padding:10px;display:flex;gap:8px;align-items:flex-end}\
  #uno-chat-input{flex:1;border:1px solid #e2e2e7;border-radius:12px;padding:10px 12px;font-size:14px;font-family:inherit;resize:none;max-height:96px;outline:none}\
  #uno-chat-input:focus{border-color:#FF8A00}\
  #uno-chat-send{background:linear-gradient(135deg,#FF5F00,#FF8A00);border:none;color:#fff;width:40px;height:40px;border-radius:12px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center}\
  #uno-chat-send:disabled{opacity:.5;cursor:default}\
  .uno-foothint{font-size:10px;color:#b0b0b8;text-align:center;padding:0 0 6px}\
  @media (max-width:480px){#uno-chat-panel{right:8px;left:8px;bottom:84px;width:auto;height:calc(100vh - 104px)}#uno-fab{right:16px;bottom:16px}}";
  var style = document.createElement("style"); style.textContent = css; document.head.appendChild(style);

  /* ============================ DOM ============================ */
  var ICON = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.9-.9L3 21l1.9-5.1A8.4 8.4 0 1 1 21 11.5z"/></svg>';
  var fab = null;
  if (SHOW_FAB) {
    fab = document.createElement("button");
    fab.id = "uno-fab"; fab.setAttribute("aria-label", "Abrir atendimento");
    fab.innerHTML = ICON + '<span class="uno-badge"></span>';
    document.body.appendChild(fab);
  }

  var panel = document.createElement("div");
  panel.id = "uno-chat-panel"; panel.setAttribute("role", "dialog"); panel.setAttribute("aria-label", "Atendimento UNO");
  panel.innerHTML = '\
    <div id="uno-chat-head">\
      <div class="t">\
        <span class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg></span>\
        <span>Atendimento UNO<span class="st" id="uno-chat-status">online</span></span>\
      </div>\
      <button id="uno-chat-close" aria-label="Fechar">✕</button>\
    </div>\
    <div id="uno-chat-log"></div>\
    <div class="uno-foothint">Conversa conectada ao nosso time • UNO</div>\
    <div id="uno-chat-foot">\
      <textarea id="uno-chat-input" rows="1" placeholder="Escreva aqui…" aria-label="Resposta"></textarea>\
      <button id="uno-chat-send" aria-label="Enviar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z"/></svg></button>\
    </div>';
  document.body.appendChild(panel);

  var log = panel.querySelector("#uno-chat-log");
  var input = panel.querySelector("#uno-chat-input");
  var btnSend = panel.querySelector("#uno-chat-send");
  var statusEl = panel.querySelector("#uno-chat-status");
  panel.querySelector("#uno-chat-close").addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel.classList.contains("uno-open")) close(); });

  var lead = null, mode = "intake", lastAt = null, timer = null, chatStarted = false, seen = {}, typingEl = null, typingTimer = null, handedOff = false;

  function scrollDown() { log.scrollTop = log.scrollHeight; }
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }
  function linkify(t) {
    var s = esc(t);
    s = s.replace(/\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g, "$1");
    s = s.replace(/(https?:\/\/[^\s<]+)/g, function (u) { var tl = (u.match(/[.,;:!?)\]]+$/) || [""])[0]; var h = tl ? u.slice(0, u.length - tl.length) : u; return '<a href="' + h + '" target="_blank" rel="noopener">' + h + "</a>" + tl; });
    return s;
  }
  function addBubble(dir, text, who) {
    if (who) { var w = document.createElement("div"); w.className = "uno-who"; w.textContent = who; log.appendChild(w); }
    var b = document.createElement("div"); b.className = "uno-b " + (dir === "in" ? "in" : "out"); b.innerHTML = linkify(text);
    log.appendChild(b); scrollDown();
  }
  function showTyping(on) {
    if (on) { if (typingEl) return; typingEl = document.createElement("div"); typingEl.className = "uno-typing"; typingEl.innerHTML = "<span></span><span></span><span></span>"; log.appendChild(typingEl); scrollDown(); }
    else { if (typingTimer) { clearTimeout(typingTimer); typingTimer = null; } if (typingEl) { typingEl.remove(); typingEl = null; } }
  }
  function api(path, opts) { return fetch(CRM + "/api/webchat" + path, opts).then(function (r) { return r.json().catch(function () { return {}; }); }); }
  function updateStatus() { statusEl.textContent = handedOff ? "Um consultor vai te retornar" : "Assistente de IA • online"; }

  /* ================= CADASTRO CONVERSACIONAL (determinístico, sem IA) ================= */
  var FIELDS = [
    { key: "name", from: "nome", q: "Pra começar, qual é o seu nome?", ok: function (v) { return v.trim().length >= 2; }, err: "Pode me dizer seu nome? 🙂" },
    { key: "email", from: "email", q: "Qual o seu melhor e-mail?", ok: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v.trim()); }, err: "Esse e-mail parece inválido — pode conferir?" },
    { key: "phone", from: "telefone", q: "Qual o seu WhatsApp? (com DDD)", ok: function (v) { return v.replace(/\D/g, "").length >= 10; }, err: "Manda o WhatsApp com DDD, por favor." },
    { key: "company", from: "empresa", q: "Qual o nome da sua empresa?", ok: function (v) { return v.trim().length >= 2; }, err: "Qual o nome da empresa?" },
    { key: "cnpj", from: "cnpj", q: "Qual o CNPJ da empresa?", ok: function (v) { return v.replace(/\D/g, "").length === 14; }, err: "O CNPJ precisa ter 14 dígitos — pode conferir?" },
    { key: "faturamento", from: null, q: "Qual o faturamento mensal aproximado?", opts: ["Até R$ 100 mil", "R$ 100 mil a R$ 500 mil", "R$ 500 mil a R$ 2 milhões", "Acima de R$ 2 milhões"] },
  ];
  var pending = [], pi = 0, data = {};

  function startIntake() {
    // UNO Soluções: cadastro leve (sem CNPJ/faturamento). UNO ERP: completo.
    var active = BRAND === "unosolucoes" ? FIELDS.filter(function (f) { return ["name", "email", "phone", "company"].indexOf(f.key) >= 0; }) : FIELDS;
    pending = [];
    for (var i = 0; i < active.length; i++) {
      var f = active[i], pre = f.from && lead ? (lead[f.from] || "").trim() : "";
      if (pre) data[f.key] = pre; else pending.push(f);
    }
    pi = 0;
    askNext();
  }
  function askNext() {
    if (pi >= pending.length) { finishIntake(); return; }
    var f = pending[pi];
    showTyping(true);
    setTimeout(function () {
      showTyping(false);
      addBubble("out", f.q);
      if (f.opts) renderOpts(f.opts);
      else setTimeout(function () { input.focus(); }, 100);
    }, 350);
  }
  function renderOpts(opts) {
    var box = document.createElement("div"); box.className = "uno-opts";
    opts.forEach(function (o) {
      var btn = document.createElement("button"); btn.className = "uno-opt"; btn.type = "button"; btn.textContent = o;
      btn.addEventListener("click", function () { box.remove(); answerIntake(o); });
      box.appendChild(btn);
    });
    log.appendChild(box); scrollDown();
  }
  function answerIntake(val) {
    var f = pending[pi];
    if (f.ok && !f.ok(val)) { addBubble("out", f.err || "Pode conferir essa resposta?"); dl({ event: "chat_erro_validacao", chat_etapa: f.key }); return; }
    data[f.key] = val.trim();
    addBubble("in", val);
    dl({ event: "chat_etapa", chat_etapa: f.key }); // etapa concluída (sem PII — bom pro funil GA4)
    pi++;
    askNext();
  }
  function finishIntake() {
    showTyping(true);
    var body = Object.assign({
      visitorId: VID, register: true, brand: BRAND,
      name: data.name, email: data.email, phone: data.phone, company: data.company, cnpj: data.cnpj, faturamento: data.faturamento
    }, trackingBody());
    if (lead && lead.segmento) body.segment = lead.segmento;
    // Evento-chave para o gestor de tráfego (Google Ads Enhanced Conversions / Meta via GTM).
    dl({
      event: "chat_lead_concluido", chat_brand: BRAND,
      lead_nome: data.name, lead_primeiro_nome: firstName(data.name), lead_email: (data.email || "").toLowerCase(),
      lead_whatsapp: data.phone, lead_telefone_e164: phoneE164(data.phone),
      lead_empresa: data.company, lead_cnpj: data.cnpj, lead_faturamento: data.faturamento,
      user_data: { email: (data.email || "").toLowerCase(), phone_number: phoneE164(data.phone), address: { first_name: firstName(data.name) } }
    });
    api("", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (r) {
        dl({ event: (r && r.ok) ? "chat_crm_ok" : "chat_crm_erro" });
        setRegistered(); showTyping(false);
        var nm = (data.name || "").split(/\s+/)[0];
        addBubble("out", "Prontinho" + (nm ? ", " + nm : "") + "! 👋 Como posso te ajudar?");
        switchToChat();
      })
      .catch(function () { dl({ event: "chat_crm_erro" }); showTyping(false); addBubble("out", "Tive um probleminha pra registrar. Pode tentar enviar de novo?"); });
  }

  /* ================= CHAT COM A IA (após o cadastro) ================= */
  function switchToChat() { mode = "chat"; chatStarted = true; lastAt = new Date().toISOString(); timer = setInterval(poll, POLL_MS); setTimeout(function () { input.focus(); }, 150); }
  function render(msgs) {
    for (var i = 0; i < msgs.length; i++) {
      var m = msgs[i]; if (seen[m.id]) continue; seen[m.id] = true; showTyping(false);
      var who = m.from === "bot" ? "Assistente de IA" : m.from === "agent" ? (m.agent || "Atendente") : null;
      addBubble(m.dir === "in" ? "in" : "out", m.text, m.dir === "out" ? who : null);
      if (m.at) lastAt = m.at;
    }
  }
  function loadHistoryChat() {
    return api("?visitorId=" + encodeURIComponent(VID), { method: "GET" }).then(function (d) {
      handedOff = !!(d && d.handedOff); updateStatus();
      if (d && d.messages && d.messages.length) render(d.messages);
      else addBubble("out", "Pronto! 👋 Como posso te ajudar?", "Assistente de IA");
    }).catch(function () { addBubble("out", "Pronto! 👋 Como posso te ajudar?", "Assistente de IA"); });
  }
  function poll() {
    if (!lastAt) return;
    api("?visitorId=" + encodeURIComponent(VID) + "&after=" + encodeURIComponent(lastAt), { method: "GET" }).then(function (d) {
      if (d && typeof d.handedOff === "boolean") { if (d.handedOff && !handedOff) dl({ event: "chat_handoff" }); handedOff = d.handedOff; updateStatus(); }
      if (d && d.messages) render(d.messages);
    }).catch(function () {});
  }
  function sendChat(text) {
    addBubble("in", text, null); showTyping(true);
    dl({ event: "chat_mensagem" });
    typingTimer = setTimeout(function () { showTyping(false); }, 25000); // trava: não deixa "digitando" eterno
    var body = Object.assign({ visitorId: VID, text: text, brand: BRAND }, trackingBody());
    api("", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (d) { if (d && d.at && !lastAt) lastAt = d.at; })
      .catch(function () { showTyping(false); addBubble("out", "Ops, não consegui enviar agora. Tenta de novo em instantes.", "Assistente de IA"); });
  }

  /* ================= input unificado (cadastro ou chat) ================= */
  function onSubmitInput() {
    var text = (input.value || "").trim(); if (!text) return;
    input.value = ""; input.style.height = "auto";
    if (mode === "intake") answerIntake(text);
    else sendChat(text);
  }
  btnSend.addEventListener("click", onSubmitInput);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); onSubmitInput(); } });
  input.addEventListener("input", function () { input.style.height = "auto"; input.style.height = Math.min(96, input.scrollHeight) + "px"; });

  /* ================= abrir / fechar ================= */
  function open(l) {
    if (l) lead = l;
    panel.classList.add("uno-open");
    if (fab) fab.classList.add("uno-hide");
    if (chatStarted) { setTimeout(function () { input.focus(); }, 150); return; }
    dl({ event: "chat_open", chat_brand: BRAND });
    if (isRegistered()) {
      mode = "chat"; chatStarted = true;
      loadHistoryChat().then(function () { if (!lastAt) lastAt = new Date().toISOString(); });
      timer = setInterval(poll, POLL_MS); setTimeout(function () { input.focus(); }, 300); return;
    }
    mode = "intake";
    startIntake();
  }
  function close() {
    panel.classList.remove("uno-open");
    if (fab) fab.classList.remove("uno-hide");
    dl({ event: "chat_close", chat_etapa: (mode === "chat" ? "chat" : (pending[pi] ? pending[pi].key : "inicio")) });
  }

  if (fab) fab.addEventListener("click", function () { panel.classList.contains("uno-open") ? close() : open(); });

  // API pública + compatibilidade com botões já existentes no site.
  window.UnoChat = { open: open, close: close };
  window.unoChatOpen = function () { open(); };
  window.UnoLeadForm = { open: function () { open(); } }; // "Fale com especialista" / "Solicitar demo"
})();
