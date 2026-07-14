// Middleware consolidado de seguranca:
// - helmet (CSP permissiva pra Babel/CDN inline)
// - CORS com whitelist
// - rate-limit em endpoints sensiveis
// - guarda de endpoints de manutencao (token via env)

const helmet = require("helmet");
const cors = require("cors");
const rateLimit = require("express-rate-limit");

// ── CSP — permissiva o bastante para Babel inline + CDNs usados pelo site
const helmetMiddleware = helmet({
  contentSecurityPolicy: {
    directives: {
      defaultSrc: ["'self'"],
      // 'unsafe-inline' e 'unsafe-eval' sao necessarios para o Babel JIT in-browser
      scriptSrc: [
        "'self'", "'unsafe-inline'", "'unsafe-eval'",
        "https://cdnjs.cloudflare.com",
        "https://www.googletagmanager.com",
        "https://www.google-analytics.com",
        "https://cdn.chatvolt.ai",
        "https://*.chatvolt.ai",
        "https://www.youtube.com",
        "https://s.ytimg.com",
        "https://*.rdstation.com.br",
        "https://*.rdstation-analytics.com",
        "https://*.rdstation.live",
        "https://marketing.unoerp.com.br",
      ],
      scriptSrcAttr: ["'unsafe-inline'"], // onclick handlers inline
      styleSrc: ["'self'", "'unsafe-inline'", "https://fonts.googleapis.com", "https://cdnjs.cloudflare.com"],
      fontSrc: ["'self'", "https://fonts.gstatic.com", "data:"],
      imgSrc: ["'self'", "data:", "blob:", "https:"],
      mediaSrc: ["'self'", "https:"],
      frameSrc: ["'self'", "https://www.youtube.com", "https://www.youtube-nocookie.com", "https://*.chatvolt.ai"],
      connectSrc: [
        "'self'",
        "https://www.google-analytics.com",
        "https://*.google-analytics.com",
        "https://www.googletagmanager.com",
        "https://*.chatvolt.ai",
        "https://*.rdstation.com.br",
        "https://*.rdstation-analytics.com",
        "https://*.rdstation.live",
        "https://marketing.unoerp.com.br",
      ],
      workerSrc: ["'self'", "blob:"],
      objectSrc: ["'none'"],
      baseUri: ["'self'"],
      formAction: ["'self'"],
    },
  },
  // HSTS — so faz sentido com HTTPS (Hostinger ja serve via HTTPS)
  strictTransportSecurity: { maxAge: 15552000, includeSubDomains: true }, // 180 dias
  referrerPolicy: { policy: "strict-origin-when-cross-origin" },
  crossOriginEmbedderPolicy: false, // YouTube iframe nao tem CORP
  crossOriginOpenerPolicy: false,
  crossOriginResourcePolicy: { policy: "cross-origin" },
});

// ── CORS — whitelist de origens
const allowedOrigins = [
  "https://unoerp.com.br",
  "https://www.unoerp.com.br",
  "https://peru-grouse-243852.hostingersite.com",
  "http://localhost:3000",
  "http://localhost:5173",
];
const corsMiddleware = cors({
  origin: (origin, callback) => {
    // Requests sem origin (ex: postman, curl, server-to-server) sao permitidas
    // pra nao quebrar webhooks/integracoes legitimas. Browser sempre envia origin.
    if (!origin) return callback(null, true);
    if (allowedOrigins.includes(origin)) return callback(null, true);
    return callback(new Error("Bloqueado por CORS: " + origin));
  },
  credentials: false,
});

// ── Rate limiter — login (forte)
const loginLimiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 min
  limit: 10,                // 10 tentativas por IP por 15min
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Muitas tentativas de login. Tente novamente em 15 minutos." },
});

// ── Rate limiter — submissao de leads (anti-spam, suave)
const leadLimiter = rateLimit({
  windowMs: 60 * 1000,      // 1 min
  limit: 5,                 // 5 leads por minuto por IP
  standardHeaders: "draft-7",
  legacyHeaders: false,
  message: { error: "Muitas submissoes. Aguarde um momento e tente novamente." },
});

// ── Guard de endpoints de manutencao
// Em producao, exige header X-Maintenance-Token == process.env.MAINTENANCE_TOKEN.
// Em dev (NODE_ENV != production), libera.
const maintenanceGuard = (req, res, next) => {
  const isProd = process.env.NODE_ENV === "production";
  if (!isProd) return next();
  const expected = process.env.MAINTENANCE_TOKEN;
  if (!expected) {
    return res.status(503).json({ error: "Endpoint de manutencao desabilitado em producao (MAINTENANCE_TOKEN nao configurado)" });
  }
  const got = req.headers["x-maintenance-token"] || req.query.token;
  if (got !== expected) return res.status(403).json({ error: "Token de manutencao invalido" });
  return next();
};

// ── Sanity check de JWT_SECRET em producao
function assertJwtSecret() {
  if (process.env.NODE_ENV === "production") {
    const s = process.env.JWT_SECRET;
    if (!s || s === "uno-erp-secret-key-change-in-production") {
      console.error("🚨 JWT_SECRET nao configurado em producao! Tokens serao forjaveis. Defina process.env.JWT_SECRET com um valor forte (>=32 chars).");
    }
  }
}

module.exports = {
  helmetMiddleware,
  corsMiddleware,
  loginLimiter,
  leadLimiter,
  maintenanceGuard,
  assertJwtSecret,
};
