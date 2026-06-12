const router = require("express").Router();
const { auth } = require("../middleware/auth");
const { leadLimiter } = require("../middleware/security");
const { query, queryOne } = require("../db");

const now = () => new Date().toISOString().slice(0, 19).replace("T", " ");

async function sendToRDStation({ name, email, phone, company, segment, faturamento, message, page }) {
  const token = process.env.RDSTATION_TOKEN;
  if (!token) return;
  try {
    await fetch("https://www.rdstation.com.br/api/1.3/conversions", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        token_rdstation: token,
        identificador:   page || "site-uno-erp",
        email,
        nome:            name,
        telefone:        phone       || undefined,
        empresa:         company     || undefined,
        cargo:           segment     || undefined,
        "Faturamento Mensal": faturamento || undefined,
        "Mensagem":      message     || undefined,
        traffic_source:  "Site UNO ERP",
        traffic_medium:  "formulario",
        traffic_campaign: page       || undefined,
      }),
    });
  } catch (err) {
    console.error("[RDStation] Falha ao enviar lead:", err.message);
  }
}

// Validacao basica de email (formato + tamanho)
const isValidEmail = e =>
  typeof e === "string" && e.length <= 191 && /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e);

// Trunca string ao tamanho do schema (VARCHAR(191)) — evita 1406 Data too long
const cap = (s, n = 191) => (typeof s === "string" ? s.slice(0, n) : s);

// POST /api/leads — public, called from site forms (rate-limited contra spam)
router.post("/", leadLimiter, async (req, res) => {
  try {
    const b = req.body || {};
    const name    = cap(b.name    || b.nome);
    const email   = cap(b.email);
    const phone   = cap(b.phone   || b.telefone);
    const company = cap(b.company || b.empresa);
    const segment    = cap(b.segment || b.segmento || b.canais || b.interesse || b.necessidade);
    const faturamento = cap(b.faturamento);
    const message    = typeof (b.message || b.mensagem) === "string" ? (b.message || b.mensagem).slice(0, 5000) : null;
    const page       = cap(b.page);
    if (!name || !email) return res.status(400).json({ error: "nome e email são obrigatórios" });
    if (!isValidEmail(email)) return res.status(400).json({ error: "email inválido" });
    const result = await query(
      "INSERT INTO `Lead` (name, email, phone, company, segment, message, page, createdAt) VALUES (?, ?, ?, ?, ?, ?, ?, ?)",
      [name, email, phone||null, company||null, segment||faturamento||null, message||null, page||null, now()]
    );
    const lead = await queryOne("SELECT * FROM `Lead` WHERE id = ?", [result.insertId]);
    sendToRDStation({ name, email, phone, company, segment, faturamento, message, page });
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
