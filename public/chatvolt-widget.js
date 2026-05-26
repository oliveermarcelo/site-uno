/**
 * Chatvolt — widget de chat / IA conversacional
 *
 * SUBSTITUA o valor de CHATVOLT_AGENT_ID pelo ID do seu agente,
 * disponível no painel do Chatvolt.
 *
 * Como obter:
 *   1. Acesse https://app.chatvolt.ai (ou seu painel)
 *   2. Selecione o agente
 *   3. Vá em "Integrations" / "Embed" e copie o ID do agente
 *      (geralmente um UUID, ex: "abc12345-def6-7890-abcd-ef1234567890")
 *
 * O widget só é carregado quando o ID estiver preenchido — assim você
 * pode commitar o arquivo sem ativar o widget até ter as credenciais.
 */
(function () {
  const CHATVOLT_AGENT_ID = ""; // ← COLE O ID DO AGENTE AQUI

  if (!CHATVOLT_AGENT_ID) return; // sem ID configurado, não carrega

  // Carrega o script oficial do Chatvolt assincronamente
  const s = document.createElement("script");
  s.src = "https://cdn.chatvolt.ai/scripts/embed.min.js";
  s.async = true;
  s.defer = true;
  s.id = "chatvolt-embed";
  s.setAttribute("data-agent-id", CHATVOLT_AGENT_ID);
  document.head.appendChild(s);
})();
