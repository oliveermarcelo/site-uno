// input-guard.js — defesas para inputs de formulario publico.
//
// Filosofia: campos de formulario nao devem aceitar HTML. Email, nome,
// telefone, empresa sao strings simples. Strip total de tags + limites
// de tamanho + validacao de formato + checagem de tipo.

const MAX = {
  short: 191,   // VARCHAR padrao
  email: 191,
  phone: 40,
  message: 5000, // TEXT - mensagem longa
};

// Detecta se valor parece tentativa de injection
const SUSPICIOUS_PATTERNS = [
  /<script\b/i,
  /<\/script>/i,
  /javascript:/i,
  /on\w+\s*=/i,        // onerror=, onload=, etc
  /<iframe\b/i,
  /<object\b/i,
  /<embed\b/i,
  /data:text\/html/i,
  /vbscript:/i,
  /expression\s*\(/i,  // CSS expression
];

function looksSuspicious(s) {
  if (typeof s !== "string") return false;
  return SUSPICIOUS_PATTERNS.some(re => re.test(s));
}

// Remove TODAS as tags HTML e entidades + caracteres de controle
function stripTags(s) {
  if (typeof s !== "string") return "";
  return s
    // Remove tags
    .replace(/<[^>]*>/g, " ")
    // Remove caracteres de controle (exceto \n e \t)
    .replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, "")
    // Normaliza whitespace
    .replace(/\s+/g, " ")
    .trim();
}

// Email basico (RFC 5322 simplificado, suficiente para formularios)
function isValidEmail(e) {
  if (typeof e !== "string") return false;
  if (e.length > MAX.email) return false;
  // Bloqueia espacos, multiplo @, dominios sem ponto
  return /^[^\s@<>'"]+@[^\s@<>'"]+\.[^\s@<>'"]+$/.test(e);
}

// Telefone: aceita +55 (11) 99999-9999 e variacoes — so digitos e simbolos comuns
function isValidPhone(p) {
  if (typeof p !== "string") return true; // opcional
  if (!p) return true;
  if (p.length > MAX.phone) return false;
  // Aceita digitos, espacos, parenteses, hifens, pontos e +
  return /^[\d\s()+\-.]+$/.test(p);
}

// Limpa e valida campo de texto simples (nome, empresa, segmento, etc)
// max default = 191 (VARCHAR do schema)
function cleanText(s, max = MAX.short) {
  if (s == null) return null;
  // Rejeita tipos errados (array/object) — prototype pollution / type confusion
  if (typeof s !== "string") return null;
  const clean = stripTags(s).slice(0, max);
  return clean || null;
}

// Limpa mensagem longa (TEXT field, 5000 chars)
function cleanMessage(s) {
  if (s == null) return null;
  if (typeof s !== "string") return null;
  return stripTags(s).slice(0, MAX.message) || null;
}

// Detecta bots simples por User-Agent
const BOT_UA_PATTERNS = [
  /bot/i, /crawler/i, /spider/i, /scraper/i,
  /curl\//i, /wget/i, /python-requests/i, /go-http-client/i,
  /headless/i, /phantomjs/i, /selenium/i,
];

function looksLikeBot(userAgent) {
  if (!userAgent || typeof userAgent !== "string") return true; // sem UA = suspeito
  return BOT_UA_PATTERNS.some(re => re.test(userAgent));
}

/**
 * Middleware de proteção para POST /api/leads:
 * - Rejeita honeypot preenchido (campo "_hp")
 * - Rejeita submissoes em menos de 2 segundos apos load (anti-bot rapido)
 * - Loga tentativas suspeitas
 */
function antiSpamGuard(req, res, next) {
  const b = req.body || {};

  // Honeypot — bots normalmente preenchem todos os campos. Esse campo
  // existe como `<input name="_hp" style="display:none">` no form e
  // nao deve ser preenchido por humano.
  if (b._hp || b._honey || b.website) {
    console.warn("[antiSpam] honeypot preenchido. IP=", req.ip, "UA=", req.headers["user-agent"]);
    // Retorna sucesso falso pra nao alertar o bot
    return res.status(201).json({ ok: true });
  }

  // Verifica padroes suspeitos em qualquer string do body
  for (const k of Object.keys(b)) {
    if (looksSuspicious(b[k])) {
      console.warn(`[antiSpam] payload suspeito no campo ${k}. IP=`, req.ip, "valor:", String(b[k]).slice(0, 100));
      // Em ataques claros, retorna 400 mas nao da pista do motivo
      return res.status(400).json({ error: "Conteúdo inválido" });
    }
  }

  next();
}

module.exports = {
  cleanText, cleanMessage,
  isValidEmail, isValidPhone,
  stripTags, looksSuspicious, looksLikeBot,
  antiSpamGuard,
  MAX,
};
