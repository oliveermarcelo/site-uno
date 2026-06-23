const router = require("express").Router();
const { auth } = require("../middleware/auth");
const { leadLimiter } = require("../middleware/security");
const { query, queryOne } = require("../db");
const { cleanText, cleanMessage, isValidEmail, isValidPhone, antiSpamGuard } = require("../input-guard");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");

async function sendToRDStation({ name, email, phone, company, cnpj, segment, faturamento, message, page }) {
  const token = process.env.RDSTATION_TOKEN;
  if (!token) return;
  try {
    const r = await fetch("https://www.rdstation.com.br/api/1.3/conversions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token_rdstation: token,
        identificador:   page || "site-uno-erp",
        email,
        nome:            name,
        telefone:        phone       || undefined,
        empresa:         company     || undefined,
        cnpj:            cnpj        || undefined,
        segmento:        segment     || undefined,
        faturamento_mensal: faturamento || undefined,
        mensagem:        message     || undefined,
        traffic_source:  "Site UNO ERP",
        traffic_medium:  "formulario",
        traffic_campaign: page       || undefined,
      }),
    });
    if (!r.ok) {
      const body = await r.text().catch(() => "");
      console.error("[RDStation] Resposta nao-OK:", r.status, body.slice(0, 200));
    }
  } catch (err) {
    console.error("[RDStation] Falha ao enviar lead:", err.message);
  }
}

// POST /api/leads — public, called from site forms
// Camadas de defesa:
// 1. leadLimiter — 5 reqs/min/IP
// 2. antiSpamGuard — honeypot + padroes XSS suspeitos
// 3. cleanText/cleanMessage — strip de TAGS, controle chars, limites
// 4. isValidEmail/isValidPhone — regex de formato
router.post("/", leadLimiter, antiSpamGuard, async (req, res) => {
  try {
    const b = req.body || {};
    // Limpeza de tags + truncamento + rejeicao de tipo invalido
    const name    = cleanText(b.name    || b.nome);
    const email   = cleanText(b.email);
    const phone   = cleanText(b.phone   || b.telefone, 40);
    const company = cleanText(b.company || b.empresa);
    const cnpj    = cleanText(b.cnpj, 32);
    const segment    = cleanText(b.segment || b.segmento || b.canais || b.interesse || b.necessidade);
    const faturamento = cleanText(b.faturamento);
    const message    = cleanMessage(b.message || b.mensagem);
    const page       = cleanText(b.page);
    // Validacao de obrigatorios + formato
    if (!name || !email) return res.status(400).json({ error: "nome e email são obrigatórios" });
    if (!isValidEmail(email)) return res.status(400).json({ error: "email inválido" });
    if (phone && !isValidPhone(phone)) return res.status(400).json({ error: "telefone inválido" });
    // Validacao de tamanho minimo no nome (evita "a" ou "x")
    if (name.length < 2) return res.status(400).json({ error: "nome muito curto" });

    const result = await query(
      "INSERT INTO `Lead` (name, email, phone, company, cnpj, segment, faturamento, message, page, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)",
      [name, email, phone||null, company||null, cnpj||null, segment||null, faturamento||null, message||null, page||null, now()]
    );
    const lead = await queryOne("SELECT * FROM `Lead` WHERE id = ?", [result.insertId]);
    sendToRDStation({ name, email, phone, company, cnpj, segment, faturamento, message, page });
    res.status(201).json(lead);
  } catch (err) {
    console.error("[Lead] erro ao registrar:", err.message, "body:", JSON.stringify(req.body).slice(0, 300));
    res.status(500).json({ error: err.message });
  }
});

// GET /api/leads/admin/all — protected
router.get("/admin/all", auth, async (req, res) => {
  try {
    const leads = await query("SELECT * FROM `Lead` ORDER BY createdAt DESC");
    res.json(leads);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/leads/admin/:id — protected
router.delete("/admin/:id", auth, async (req, res) => {
  try {
    await query("DELETE FROM `Lead` WHERE id = ?", [parseInt(req.params.id)]);
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
