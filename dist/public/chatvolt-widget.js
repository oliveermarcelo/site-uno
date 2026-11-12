/**
 * UNO Chat — chat nativo do site, conectado ao Atendimento do CRM (UNO Marketing).
 *
 * Fluxo: mini-formulário (Nome, WhatsApp, Empresa, Faturamento) → registra o lead no CRM
 * (vai para o funil "Contato Inicial") → começa o atendimento com o Bot de IA. O bot já tem
 * os dados e NÃO repete perguntas. Humano pode assumir pelo Atendimento.
 *
 * API pública (mantida p/ compatibilidade com o whatsapp-widget.js):
 *   window.UnoChat.open(lead)   // lead opcional: { nome, email, telefone, empresa, segmento, cnpj }
 *   window.UnoChat.close()
 *
 * Endpoint do CRM: window.UNO_CRM_URL (padrão: marketing.unoerp.com.br).
 */
(function () {
  if (window.UnoChat) return;
  var CRM = (window.UNO_CRM_URL || "https://marketing.unoerp.com.br").replace(/\/+$/, "");
  var POLL_MS = 3000;

  function visitorId() {
    try {
      var k = "uno_chat_vid", v = localStorage.getItem(k);
      if (!v) { v = "web-" + ((crypto && crypto.randomUUID) ? crypto.randomUUID() : (Date.now().toString(36) + Math.random().toString(36).slice(2, 12))); localStorage.setItem(k, v); }
      return v;
    } catch (e) { return "web-" + Date.now().toString(36) + Math.random().toString(36).slice(2, 10); }
  }
  var VID = visitorId();
  function isRegistered() { try { return localStorage.getItem("uno_chat_reg_" + VID) === "1"; } catch (e) { return false; } }
  function setRegistered() { try { localStorage.setItem("uno_chat_reg_" + VID, "1"); } catch (e) {} }

  var css = "\
  #uno-chat-panel{position:fixed;bottom:28px;right:28px;z-index:9100;width:min(400px,calc(100vw - 32px));height:min(640px,calc(100vh - 90px));background:#fff;border-radius:18px;overflow:hidden;box-shadow:0 24px 80px rgba(0,0,0,.4);display:none;flex-direction:column;font-family:'Inter',system-ui,sans-serif;animation:uno-pop .26s cubic-bezier(.2,.8,.2,1)}\
  @keyframes uno-pop{from{opacity:0;transform:translateY(24px) scale(.96)}to{opacity:1;transform:none}}\
  #uno-chat-panel.uno-open{display:flex}\
  #uno-chat-head{display:flex;align-items:center;justify-content:space-between;background:linear-gradient(135deg,#FF5F00 0%,#FF8A00 100%);padding:13px 16px;color:#fff;flex-shrink:0}\
  #uno-chat-head .t{display:flex;align-items:center;gap:10px;font-size:14.5px;font-weight:700}\
  #uno-chat-head .av{width:34px;height:34px;border-radius:50%;background:rgba(255,255,255,.22);display:flex;align-items:center;justify-content:center;flex-shrink:0}\
  #uno-chat-head .st{font-size:11px;font-weight:500;opacity:.9;display:block;margin-top:1px}\
  #uno-chat-close{background:rgba(255,255,255,.2);border:none;cursor:pointer;color:#fff;font-size:16px;line-height:1;width:28px;height:28px;border-radius:50%;display:flex;align-items:center;justify-content:center}\
  #uno-chat-close:hover{background:rgba(255,255,255,.35)}\
  #uno-chat-form{flex:1;min-height:0;overflow-y:auto;padding:18px 16px;background:#F7F7F8;display:flex;flex-direction:column;gap:12px}\
  #uno-chat-form .intro{font-size:13.5px;color:#55555f;line-height:1.45;margin:0 0 2px}\
  #uno-chat-form label{font-size:12px;font-weight:600;color:#3a3a42;display:block;margin:0 0 5px}\
  #uno-chat-form input,#uno-chat-form select{width:100%;border:1px solid #e2e2e7;border-radius:10px;padding:10px 12px;font-size:14px;font-family:inherit;outline:none;background:#fff;box-sizing:border-box}\
  #uno-chat-form input:focus,#uno-chat-form select:focus{border-color:#FF8A00}\
  #uno-chat-form .err{font-size:12px;color:#d33;margin:-4px 0 0;display:none}\
  #uno-chat-form .err.on{display:block}\
  #uno-chat-start{background:linear-gradient(135deg,#FF5F00,#FF8A00);border:none;color:#fff;font-weight:700;font-size:14.5px;padding:12px;border-radius:12px;cursor:pointer;margin-top:4px}\
  #uno-chat-start:disabled{opacity:.6;cursor:default}\
  #uno-chat-log{flex:1;min-height:0;overflow-y:auto;padding:16px;background:#F7F7F8;display:flex;flex-direction:column;gap:10px}\
  .uno-b{max-width:82%;padding:9px 13px;border-radius:14px;font-size:14px;line-height:1.45;white-space:pre-wrap;word-wrap:break-word}\
  .uno-b.in{align-self:flex-end;background:#FF5F00;color:#fff;border-bottom-right-radius:4px}\
  .uno-b.out{align-self:flex-start;background:#fff;color:#18181b;border:1px solid #ececef;border-bottom-left-radius:4px}\
  .uno-b a{color:#FF5F00;text-decoration:underline;word-break:break-all}\
  .uno-b.in a{color:#fff}\
  .uno-who{font-size:10.5px;color:#9a9aa2;margin:0 2px -4px;align-self:flex-start}\
  .uno-typing{align-self:flex-start;display:flex;gap:4px;padding:11px 14px;background:#fff;border:1px solid #ececef;border-radius:14px}\
  .uno-typing span{width:7px;height:7px;border-radius:50%;background:#c3c3cc;animation:uno-bl 1s infinite}\
  .uno-typing span:nth-child(2){animation-delay:.15s}.uno-typing span:nth-child(3){animation-delay:.3s}\
  @keyframes uno-bl{0%,60%,100%{opacity:.3;transform:translateY(0)}30%{opacity:1;transform:translateY(-3px)}}\
  #uno-chat-foot{flex-shrink:0;border-top:1px solid #ececef;background:#fff;padding:10px;display:flex;gap:8px;align-items:flex-end}\
  #uno-chat-input{flex:1;border:1px solid #e2e2e7;border-radius:12px;padding:10px 12px;font-size:14px;font-family:inherit;resize:none;max-height:96px;outline:none}\
  #uno-chat-input:focus{border-color:#FF8A00}\
  #uno-chat-send{background:linear-gradient(135deg,#FF5F00,#FF8A00);border:none;color:#fff;width:40px;height:40px;border-radius:12px;cursor:pointer;flex-shrink:0;display:flex;align-items:center;justify-content:center}\
  #uno-chat-send:disabled{opacity:.5;cursor:default}\
  .uno-foothint{font-size:10px;color:#b0b0b8;text-align:center;padding:0 0 6px}";
  var style = document.createElement("style");
  style.textContent = css;
  document.head.appendChild(style);

  var panel = document.createElement("div");
  panel.id = "uno-chat-panel";
  panel.setAttribute("role", "dialog");
  panel.setAttribute("aria-label", "Atendimento UNO");
  panel.innerHTML = '\
    <div id="uno-chat-head">\
      <div class="t">\
        <span class="av"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg></span>\
        <span>Atendimento UNO<span class="st" id="uno-chat-status">Assistente de IA • online</span></span>\
      </div>\
      <button id="uno-chat-close" aria-label="Fechar">✕</button>\
    </div>\
    <form id="uno-chat-form" novalidate>\
      <p class="intro">Pra começar, um cadastro rápido — assim já te direciono certo. 😉</p>\
      <div><label>Nome *</label><input id="uf-nome" type="text" autocomplete="name" placeholder="Seu nome"></div>\
      <div><label>WhatsApp *</label><input id="uf-wpp" type="tel" autocomplete="tel" placeholder="(00) 00000-0000"></div>\
      <div><label>Empresa *</label><input id="uf-emp" type="text" autocomplete="organization" placeholder="Nome da empresa"></div>\
      <div><label>Faturamento *</label>\
        <select id="uf-fat">\
          <option value="">Selecione o faturamento mensal</option>\
          <option>Até R$ 100 mil</option>\
          <option>R$ 100 mil a R$ 500 mil</option>\
          <option>R$ 500 mil a R$ 2 milhões</option>\
          <option>Acima de R$ 2 milhões</option>\
        </select>\
      </div>\
      <p class="err" id="uf-err">Preencha todos os campos para continuar.</p>\
      <button type="submit" id="uno-chat-start">Iniciar atendimento</button>\
    </form>\
    <div id="uno-chat-log" style="display:none"></div>\
    <div class="uno-foothint" id="uno-foothint" style="display:none">Conversa conectada ao nosso time • UNO</div>\
    <div id="uno-chat-foot" style="display:none">\
      <textarea id="uno-chat-input" rows="1" placeholder="Escreva sua mensagem…" aria-label="Mensagem"></textarea>\
      <button id="uno-chat-send" aria-label="Enviar"><svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="#fff" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13M22 2l-7 20-4-9-9-4Z"/></svg></button>\
    </div>';
  document.body.appendChild(panel);

  var formEl = panel.querySelector("#uno-chat-form");
  var log = panel.querySelector("#uno-chat-log");
  var foot = panel.querySelector("#uno-chat-foot");
  var footHint = panel.querySelector("#uno-foothint");
  var input = panel.querySelector("#uno-chat-input");
  var btnSend = panel.querySelector("#uno-chat-send");
  var btnStart = panel.querySelector("#uno-chat-start");
  var errEl = panel.querySelector("#uf-err");
  var fNome = panel.querySelector("#uf-nome"), fWpp = panel.querySelector("#uf-wpp"), fEmp = panel.querySelector("#uf-emp"), fFat = panel.querySelector("#uf-fat");
  panel.querySelector("#uno-chat-close").addEventListener("click", close);
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && panel.classList.contains("uno-open")) close(); });

  var lead = null, lastAt = null, timer = null, chatStarted = false, seen = {}, typingEl = null, handedOff = false, greetingShown = null;

  function scrollDown() { log.scrollTop = log.scrollHeight; }
  function esc(s) { var d = document.createElement("div"); d.textContent = s == null ? "" : String(s); return d.innerHTML; }
  function linkify(text) {
    var s = esc(text);
    s = s.replace(/\[[^\]]*\]\((https?:\/\/[^\s)]+)\)/g, "$1");
    s = s.replace(/(https?:\/\/[^\s<]+)/g, function (u) {
      var tail = (u.match(/[.,;:!?)\]]+$/) || [""])[0];
      var href = tail ? u.slice(0, u.length - tail.length) : u;
      return '<a href="' + href + '" target="_blank" rel="noopener">' + href + "</a>" + tail;
    });
    return s;
  }
  function addBubble(dir, text, who) {
    if (who) { var w = document.createElement("div"); w.className = "uno-who"; w.textContent = who; log.appendChild(w); }
    var b = document.createElement("div"); b.className = "uno-b " + (dir === "in" ? "in" : "out"); b.innerHTML = linkify(text);
    log.appendChild(b); scrollDown();
  }
  function showTyping(on) {
    if (on) { if (typingEl) return; typingEl = document.createElement("div"); typingEl.className = "uno-typing"; typingEl.innerHTML = "<span></span><span></span><span></span>"; log.appendChild(typingEl); scrollDown(); }
    else if (typingEl) { typingEl.remove(); typingEl = null; }
  }
  function render(msgs) {
    for (var i = 0; i < msgs.length; i++) {
      var m = msgs[i]; if (seen[m.id]) continue; seen[m.id] = true; showTyping(false);
      var who = m.from === "bot" ? "Assistente de IA" : m.from === "agent" ? (m.agent || "Atendente") : null;
      addBubble(m.dir === "in" ? "in" : "out", m.text, m.dir === "out" ? who : null);
      if (m.at) lastAt = m.at;
    }
  }
  function api(path, opts) { return fetch(CRM + "/api/webchat" + path, opts).then(function (r) { return r.json().catch(function () { return {}; }); }); }
  function updateStatus() { panel.querySelector("#uno-chat-status").textContent = handedOff ? "Atendente humano • online" : "Assistente de IA • online"; }

  function showChat() {
    formEl.style.display = "none"; log.style.display = "flex"; foot.style.display = "flex"; footHint.style.display = "block";
  }

  function loadHistory() {
    return api("?visitorId=" + encodeURIComponent(VID), { method: "GET" }).then(function (d) {
      handedOff = !!(d && d.handedOff); updateStatus();
      if (d && d.messages && d.messages.length) { render(d.messages); }
      else { var nm = (fNome.value || (lead && lead.nome) || "").trim().split(/\s+/)[0]; var g = "Prontinho" + (nm ? ", " + nm : "") + "! 👋 Como posso te ajudar?"; greetingShown = g; addBubble("out", g, "Assistente de IA"); }
    }).catch(function () { var g = "Pronto! 👋 Como posso te ajudar?"; greetingShown = g; addBubble("out", g, "Assistente de IA"); });
  }
  function poll() {
    if (!lastAt) return;
    api("?visitorId=" + encodeURIComponent(VID) + "&after=" + encodeURIComponent(lastAt), { method: "GET" }).then(function (d) {
      if (d && typeof d.handedOff === "boolean") { handedOff = d.handedOff; updateStatus(); }
      if (d && d.messages) render(d.messages);
    }).catch(function () {});
  }
  function startChat() {
    if (chatStarted) return; chatStarted = true; showChat();
    loadHistory().then(function () { if (!lastAt) lastAt = new Date().toISOString(); });
    timer = setInterval(poll, POLL_MS);
    setTimeout(function () { input.focus(); }, 300);
  }

  function send() {
    var text = (input.value || "").trim(); if (!text) return;
    input.value = ""; input.style.height = "auto";
    addBubble("in", text, null); showTyping(true);
    var body = { visitorId: VID, text: text, page: location.pathname };
    if (greetingShown) { body.greeting = greetingShown; greetingShown = null; }
    api("", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function (d) { if (d && d.at && !lastAt) lastAt = d.at; })
      .catch(function () { showTyping(false); addBubble("out", "Ops, não consegui enviar agora. Tenta de novo em instantes.", "Assistente de IA"); });
  }
  btnSend.addEventListener("click", send);
  input.addEventListener("keydown", function (e) { if (e.key === "Enter" && !e.shiftKey) { e.preventDefault(); send(); } });
  input.addEventListener("input", function () { input.style.height = "auto"; input.style.height = Math.min(96, input.scrollHeight) + "px"; });

  // Envio do mini-formulário
  formEl.addEventListener("submit", function (e) {
    e.preventDefault();
    var nome = (fNome.value || "").trim(), wpp = (fWpp.value || "").trim(), emp = (fEmp.value || "").trim(), fat = fFat.value || "";
    if (!nome || wpp.replace(/\D/g, "").length < 10 || !emp || !fat) { errEl.classList.add("on"); return; }
    errEl.classList.remove("on"); btnStart.disabled = true; btnStart.textContent = "Iniciando…";
    var body = { visitorId: VID, register: true, name: nome, phone: wpp, company: emp, faturamento: fat, page: location.pathname };
    if (lead) { if (lead.email) body.email = lead.email; if (lead.segmento) body.segment = lead.segmento; if (lead.cnpj) body.cnpj = lead.cnpj; }
    api("", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(body) })
      .then(function () { setRegistered(); startChat(); })
      .catch(function () { btnStart.disabled = false; btnStart.textContent = "Iniciar atendimento"; errEl.textContent = "Não consegui agora. Tente de novo."; errEl.classList.add("on"); });
  });

  function open(l) {
    if (l) lead = l;
    panel.classList.add("uno-open");
    if (isRegistered()) { startChat(); return; }
    // pré-preenche o formulário com o que já veio do site
    if (lead) { if (lead.nome && !fNome.value) fNome.value = lead.nome; if (lead.telefone && !fWpp.value) fWpp.value = lead.telefone; if (lead.empresa && !fEmp.value) fEmp.value = lead.empresa; }
    formEl.style.display = "flex";
    setTimeout(function () { (fNome.value ? fWpp : fNome).focus(); }, 300);
  }
  function close() { panel.classList.remove("uno-open"); }

  window.UnoChat = { open: open, close: close };
})();
