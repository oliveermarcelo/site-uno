// rev: 2026-12-03 — Atendimento UNO (widget com rastreamento dataLayer/GTM)
// Substitui o antigo botao flutuante de WhatsApp + chatvolt-widget.
(function () {
  if (window.__unoChatWidget) return; window.__unoChatWidget = true;
  var CSS = "#uno-chat-root, #uno-chat-root * { box-sizing: border-box; font-family: Inter, system-ui, -apple-system, \"Segoe UI\", Roboto, sans-serif; }\n  .uno-fab {\n    position: fixed; right: 24px; bottom: 24px; z-index: 2147483000;\n    width: 60px; height: 60px; border-radius: 50%; border: 0; cursor: pointer;\n    background: linear-gradient(135deg, #ff7a00, #ff5a00); color: #fff;\n    box-shadow: 0 8px 24px rgba(255, 90, 0, .45); display: flex; align-items: center; justify-content: center;\n    transition: transform .2s ease;\n  }\n  .uno-fab:hover { transform: scale(1.07); }\n  .uno-fab svg { width: 28px; height: 28px; }\n  .uno-fab-badge {\n    position: absolute; top: -2px; right: -2px; width: 16px; height: 16px; border-radius: 50%;\n    background: #22c55e; border: 2px solid #fff;\n  }\n  .uno-win {\n    position: fixed; right: 24px; bottom: 96px; z-index: 2147483001;\n    width: 380px; max-width: calc(100vw - 32px); height: 600px; max-height: calc(100vh - 120px);\n    background: #f5f5f5; border-radius: 20px; overflow: hidden; display: none; flex-direction: column;\n    box-shadow: 0 20px 60px rgba(0,0,0,.35);\n  }\n  .uno-win.uno-open { display: flex; animation: unoIn .25s ease; }\n  @keyframes unoIn { from { opacity: 0; transform: translateY(16px); } to { opacity: 1; transform: none; } }\n  .uno-head {\n    background: linear-gradient(90deg, #ff7a00, #ff5a00); color: #fff; padding: 14px 16px;\n    display: flex; align-items: center; gap: 12px;\n  }\n  .uno-head-ico { width: 38px; height: 38px; border-radius: 50%; background: rgba(255,255,255,.22); display: flex; align-items: center; justify-content: center; }\n  .uno-head-ico svg { width: 20px; height: 20px; }\n  .uno-head-txt { flex: 1; line-height: 1.2; }\n  .uno-head-txt strong { display: block; font-size: 16px; }\n  .uno-head-txt span { font-size: 12px; opacity: .9; }\n  .uno-close { width: 32px; height: 32px; border-radius: 50%; border: 0; cursor: pointer; background: rgba(255,255,255,.25); color: #fff; font-size: 18px; line-height: 1; }\n  .uno-msgs { flex: 1; overflow-y: auto; padding: 16px; display: flex; flex-direction: column; gap: 10px; }\n  .uno-msg { max-width: 82%; padding: 10px 14px; border-radius: 16px; font-size: 14px; line-height: 1.4; word-wrap: break-word; }\n  .uno-bot { align-self: flex-start; background: #fff; color: #222; border: 1px solid #e8e8e8; border-bottom-left-radius: 6px; }\n  .uno-user { align-self: flex-end; background: #ff6a00; color: #fff; border-bottom-right-radius: 6px; }\n  .uno-typing { align-self: flex-start; background: #fff; border: 1px solid #e8e8e8; padding: 12px 14px; border-radius: 16px; display: flex; gap: 4px; }\n  .uno-typing i { width: 7px; height: 7px; border-radius: 50%; background: #bbb; animation: unoDot 1s infinite; }\n  .uno-typing i:nth-child(2) { animation-delay: .15s; } .uno-typing i:nth-child(3) { animation-delay: .3s; }\n  @keyframes unoDot { 0%, 60%, 100% { opacity: .3; } 30% { opacity: 1; } }\n  .uno-opts { display: flex; flex-wrap: wrap; gap: 8px; align-self: flex-end; justify-content: flex-end; }\n  .uno-opt { border: 1.5px solid #ff6a00; color: #ff6a00; background: #fff; border-radius: 999px; padding: 7px 12px; font-size: 13px; cursor: pointer; }\n  .uno-opt:hover { background: #ff6a00; color: #fff; }\n  .uno-foot-note { text-align: center; font-size: 11px; color: #999; padding: 4px 0 0; background: #fff; }\n  .uno-form { display: flex; gap: 10px; padding: 10px 12px 14px; background: #fff; }\n  .uno-input { flex: 1; border: 1.5px solid #ddd; border-radius: 12px; padding: 11px 14px; font-size: 14px; outline: none; }\n  .uno-input:focus { border-color: #ff6a00; }\n  .uno-send { width: 44px; border: 0; border-radius: 12px; cursor: pointer; background: #ff6a00; color: #fff; display: flex; align-items: center; justify-content: center; }\n  .uno-send svg { width: 20px; height: 20px; }\n  @media (max-width: 480px) {\n    .uno-win { right: 8px; left: 8px; bottom: 88px; width: auto; height: calc(100vh - 110px); }\n    .uno-fab { right: 16px; bottom: 16px; }\n  }";

  /* ============================ CONFIGURAÇÃO ============================ */
  var CONFIG = {
    // URL que recebe o lead (POST JSON). Ex.: webhook do Make, n8n, Zapier ou API do CRM.
    // Deixe vazio ('') para só disparar os eventos no dataLayer.
    webhookUrl: '',
    // Lead enviado ao servidor do site, que grava e repassa ao UNO Marketing (formato RD Station).
    // (O endpoint do UNO Marketing nao aceita CORS; a API key fica no servidor: env UNO_CONVERSION_URL.)
    unoConversionUrl: '/api/leads/chat',
    unoConversionIdentifier: 'chat-site-uno',
    // Número do WhatsApp (só dígitos, com 55 + DDD). Se preenchido, depois de concluir o lead
    // aparece um botão para continuar a conversa no WhatsApp com o resumo já preenchido.
    whatsappNumber: '',
    // Abrir o chat sozinho depois de X segundos (0 = não abre sozinho)
    autoOpenSeconds: 0,
    faturamentoOpcoes: ['Até R$ 100 mil', 'R$ 100 mil a R$ 500 mil', 'R$ 500 mil a R$ 1 milhão', 'Acima de R$ 1 milhão']
  };

  /* ============================ ETAPAS ============================ */
  var STEPS = [
    { key: 'nome', ask: 'Pra começar, qual é o seu nome?',
      validate: function (v) { return v.trim().length >= 2 ? null : 'Pode me dizer seu nome?'; } },
    { key: 'email', ask: 'Qual o seu melhor e-mail?',
      validate: function (v) { return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(v.trim()) ? null : 'Esse e-mail parece inválido — pode conferir?'; } },
    { key: 'whatsapp', ask: 'Qual o seu WhatsApp? (com DDD)',
      validate: function (v) { var d = onlyDigits(v).replace(/^55(?=\d{10,11}$)/, ''); return (d.length === 10 || d.length === 11) ? null : 'O WhatsApp precisa ter DDD + número — pode conferir?'; } },
    { key: 'empresa', ask: 'Qual o nome da sua empresa?',
      validate: function (v) { return v.trim().length >= 2 ? null : 'Qual o nome da empresa?'; } },
    { key: 'cnpj', ask: 'Qual o CNPJ da empresa?',
      validate: function (v) { return onlyDigits(v).length === 14 ? null : 'O CNPJ precisa ter 14 dígitos — pode conferir?'; } },
    { key: 'faturamento', ask: 'Qual o faturamento mensal aproximado?', options: CONFIG.faturamentoOpcoes,
      validate: function (v) { return v.trim() ? null : 'Escolha uma das opções acima.'; } }
  ];

  /* ============================ ESTADO ============================ */
  var lead = {}, stepIndex = -1, finished = false, opened = false, busy = false;
  var tracking = captureTracking();

  /* ============================ UTILITÁRIOS ============================ */
  function onlyDigits(s) { return String(s || '').replace(/\D/g, ''); }
  function esc(s) { var d = document.createElement('div'); d.textContent = s; return d.innerHTML; }
  function firstName(n) { return String(n || '').trim().split(/\s+/)[0]; }
  function phoneE164(v) { var d = onlyDigits(v).replace(/^55(?=\d{10,11}$)/, ''); return d ? '+55' + d : ''; }
  function ssGet(k) { try { return sessionStorage.getItem(k); } catch (e) { return null; } }
  function ssSet(k, v) { try { sessionStorage.setItem(k, v); } catch (e) {} }

  function getParam(name) {
    try { return new URLSearchParams(window.location.search).get(name) || ''; } catch (e) { return ''; }
  }
  function getCookie(name) {
    var m = document.cookie.match(new RegExp('(?:^|; )' + name.replace(/([.$?*|{}()[\]\\/+^])/g, '\\$1') + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  }
  function captureTracking() {
    // Guarda UTMs/IDs de clique da primeira página da sessão (não se perdem ao navegar)
    var keys = ['utm_source', 'utm_medium', 'utm_campaign', 'utm_content', 'utm_term', 'gclid', 'gbraid', 'wbraid', 'fbclid'];
    var saved = {}; try { saved = JSON.parse(ssGet('uno_trk') || '{}'); } catch (e) {}
    keys.forEach(function (k) { var v = getParam(k); if (v) saved[k] = v; });
    ssSet('uno_trk', JSON.stringify(saved));
    return saved;
  }

  /* ============================ DATALAYER ============================ */
  function dl(obj) {
    window.dataLayer = window.dataLayer || [];
    window.dataLayer.push(obj);
  }

  /* ============================ INTERFACE ============================ */
  var ICON_CHAT = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M21 11.5a8.4 8.4 0 0 1-9 8.4 8.6 8.6 0 0 1-3.9-.9L3 21l1.9-5.1A8.4 8.4 0 1 1 21 11.5z"/></svg>';
  var ICON_SEND = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M22 2 11 13"/><path d="M22 2 15 22l-4-9-9-4 20-7z"/></svg>';

  var styleEl = document.createElement('style'); styleEl.textContent = CSS; document.head.appendChild(styleEl);
  var root = document.createElement('div'); root.id = 'uno-chat-root'; document.body.appendChild(root);
  root.innerHTML =
    '<button class="uno-fab" id="uno-fab" aria-label="Abrir atendimento">' + ICON_CHAT + '<span class="uno-fab-badge"></span></button>' +
    '<div class="uno-win" id="uno-win" role="dialog" aria-label="Atendimento UNO">' +
      '<div class="uno-head"><div class="uno-head-ico">' + ICON_CHAT + '</div>' +
        '<div class="uno-head-txt"><strong>Atendimento UNO</strong><span>Assistente de IA • online</span></div>' +
        '<button class="uno-close" id="uno-close" aria-label="Fechar">&times;</button></div>' +
      '<div class="uno-msgs" id="uno-msgs"></div>' +
      '<div class="uno-foot-note">Conversa conectada ao nosso time • UNO</div>' +
      '<form class="uno-form" id="uno-form" autocomplete="on">' +
        '<input class="uno-input" id="uno-input" placeholder="Escreva aqui..." autocomplete="off" />' +
        '<button class="uno-send" type="submit" aria-label="Enviar">' + ICON_SEND + '</button></form>' +
    '</div>';

  var win = document.getElementById('uno-win');
  var msgs = document.getElementById('uno-msgs');
  var input = document.getElementById('uno-input');

  function scrollDown() { msgs.scrollTop = msgs.scrollHeight; }
  function addMsg(text, who) {
    var el = document.createElement('div');
    el.className = 'uno-msg ' + (who === 'user' ? 'uno-user' : 'uno-bot');
    el.innerHTML = esc(text);
    msgs.appendChild(el); scrollDown(); return el;
  }
  function botSay(text, cb) {
    busy = true;
    var t = document.createElement('div'); t.className = 'uno-typing'; t.innerHTML = '<i></i><i></i><i></i>';
    msgs.appendChild(t); scrollDown();
    setTimeout(function () { t.remove(); addMsg(text, 'bot'); busy = false; if (cb) cb(); }, 650);
  }
  function showOptions(list) {
    var box = document.createElement('div'); box.className = 'uno-opts';
    list.forEach(function (o) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'uno-opt'; b.textContent = o;
      b.onclick = function () { box.remove(); handleAnswer(o); };
      box.appendChild(b);
    });
    msgs.appendChild(box); scrollDown();
  }
  function showWhatsAppButton() {
    if (!CONFIG.whatsappNumber) return;
    var txt = 'Olá! Sou ' + lead.nome + ' da ' + lead.empresa + ' (CNPJ ' + lead.cnpj + '). Faturamento: ' + lead.faturamento + '.';
    var a = document.createElement('a');
    a.href = 'https://wa.me/' + onlyDigits(CONFIG.whatsappNumber) + '?text=' + encodeURIComponent(txt);
    a.target = '_blank'; a.rel = 'noopener'; a.className = 'uno-opt'; a.style.alignSelf = 'flex-start'; a.style.textDecoration = 'none';
    a.textContent = 'Continuar no WhatsApp';
    a.onclick = function () { dl({ event: 'chat_whatsapp_click' }); };
    msgs.appendChild(a); scrollDown();
  }

  /* ============================ FLUXO ============================ */
  function askStep() {
    var s = STEPS[stepIndex];
    botSay(s.ask, function () {
      if (s.options) showOptions(s.options);
      input.focus();
    });
  }

  function handleAnswer(raw) {
    var value = String(raw || '').trim();
    if (!value || busy) return;
    addMsg(value, 'user');

    // Conversa livre depois do cadastro
    if (finished) {
      dl({ event: 'chat_mensagem', chat_mensagem: value });
      sendWebhook({ tipo: 'mensagem', mensagem: value });
      botSay('Recebido! Nosso time já vai te responder por aqui ou pelo WhatsApp. 😉');
      return;
    }

    var s = STEPS[stepIndex];
    var err = s.validate(value);
    if (err) {
      dl({ event: 'chat_erro_validacao', chat_etapa: s.key });
      botSay(err, function () { if (s.options) showOptions(s.options); });
      return;
    }

    if (s.key === 'cnpj') value = onlyDigits(value);
    if (s.key === 'whatsapp') value = onlyDigits(value).replace(/^55(?=\d{10,11}$)/, '');
    if (s.key === 'email') value = value.toLowerCase();
    lead[s.key] = value;

    // Evento de cada etapa concluída (sem dados pessoais — bom para funil no GA4)
    dl({ event: 'chat_etapa', chat_etapa: s.key, chat_etapa_numero: stepIndex + 1 });

    stepIndex++;
    if (stepIndex < STEPS.length) { askStep(); return; }
    completeLead();
  }

  function completeLead() {
    finished = true;
    var alreadySent = ssGet('uno_lead_sent') === '1';

    if (!alreadySent) {
      ssSet('uno_lead_sent', '1');
      dl({
        event: 'chat_lead_concluido',
        lead_nome: lead.nome,
        lead_primeiro_nome: firstName(lead.nome),
        lead_email: lead.email,
        lead_whatsapp: lead.whatsapp,
        lead_telefone_e164: phoneE164(lead.whatsapp),   // formato para Conversão Otimizada / Meta
        lead_empresa: lead.empresa,
        lead_cnpj: lead.cnpj,
        lead_faturamento: lead.faturamento,
        // Bloco "user_data" no formato que o GTM usa para Conversões Otimizadas do Google Ads
        user_data: { email: lead.email, phone_number: phoneE164(lead.whatsapp), address: { first_name: firstName(lead.nome) } }
      });
      sendWebhook({ tipo: 'lead' });
      sendUnoConversion();
    }

    botSay('Prontinho, ' + firstName(lead.nome) + '! 👋 Como posso te ajudar?', showWhatsAppButton);
  }

  function sendUnoConversion() {
    if (!CONFIG.unoConversionUrl) return;
    var body = {
      event_type: 'CONVERSION',
      event_family: 'CDP',
      payload: {
        conversion_identifier: CONFIG.unoConversionIdentifier,
        name: lead.nome,
        email: lead.email,
        mobile_phone: phoneE164(lead.whatsapp),
        company_name: lead.empresa,
        cf_cnpj: lead.cnpj,
        cf_faturamento: lead.faturamento,
        traffic_source: tracking.utm_source || '',
        traffic_medium: tracking.utm_medium || '',
        traffic_campaign: tracking.utm_campaign || '',
        traffic_value: tracking.utm_term || '',
        available_for_mailing: true
      }
    };
    try {
      fetch(CONFIG.unoConversionUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(Object.assign({ page: window.location.pathname }, body)), keepalive: true })
        .then(function (r) { dl({ event: r.ok ? 'chat_crm_ok' : 'chat_crm_erro', chat_crm_status: r.status }); })
        .catch(function () { dl({ event: 'chat_crm_erro', chat_crm_status: 'bloqueado' }); });
    } catch (e) {}
  }

  function sendWebhook(extra) {
    if (!CONFIG.webhookUrl) return;
    var payload = Object.assign({
      origem: 'chat_site_uno',
      pagina: window.location.href,
      data_hora: new Date().toISOString(),
      fbp: getCookie('_fbp'), fbc: getCookie('_fbc'), ga: getCookie('_ga')
    }, lead, tracking, extra || {});
    try {
      fetch(CONFIG.webhookUrl, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify(payload), keepalive: true })
        .catch(function () {});
    } catch (e) {}
  }

  /* ============================ ABRIR / FECHAR ============================ */
  function openChat(origin) {
    win.classList.add('uno-open');
    if (!opened) {
      opened = true;
      dl({ event: 'chat_open', chat_origem: origin || 'botao' });
      stepIndex = 0; askStep();
    } else { input.focus(); }
  }
  function closeChat() {
    win.classList.remove('uno-open');
    dl({ event: 'chat_close', chat_etapa: finished ? 'concluido' : (STEPS[stepIndex] ? STEPS[stepIndex].key : 'inicio') });
  }

  document.getElementById('uno-fab').onclick = function () { win.classList.contains('uno-open') ? closeChat() : openChat('botao'); };
  document.getElementById('uno-close').onclick = closeChat;
  document.getElementById('uno-form').onsubmit = function (e) { e.preventDefault(); var v = input.value; input.value = ''; handleAnswer(v); };

  // Permite abrir o chat de qualquer botão do site: onclick="window.unoChatOpen()"
  window.unoChatOpen = function () { openChat('cta'); };
  // Compatibilidade: botoes "Fale com um especialista" / "Solicitar Demo" chamam UnoLeadForm.open()
  window.UnoLeadForm = { open: function () { openChat('cta'); } };
  window.UnoChat = { open: function () { openChat('cta'); }, close: closeChat };

  if (CONFIG.autoOpenSeconds > 0) setTimeout(function () { if (!opened) openChat('auto'); }, CONFIG.autoOpenSeconds * 1000);
})();
