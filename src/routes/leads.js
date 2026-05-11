const router = require("express").Router();
const { PrismaClient } = require("@prisma/client");
const { auth } = require("../middleware/auth");

const prisma = new PrismaClient();

// POST /api/leads — public, called from site forms
router.post("/", async (req, res) => {
  try {
    const b = req.body;
    const name    = b.name    || b.nome;
    const email   = b.email;
    const phone   = b.phone   || b.telefone;
    const company = b.company || b.empresa;
    const segment = b.segment || b.segmento || b.canais || b.interesse || b.necessidade;
    const message = b.message || b.mensagem;
    const page    = b.page;
    if (!name || !email) return res.status(400).json({ error: "nome e email são obrigatórios" });
    const lead = await prisma.lead.create({ data: { name, email, phone, company, segment, message, page } });
    res.status(201).json(lead);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/leads/admin/all — protected
router.get("/admin/all", auth, async (req, res) => {
  try {
    const leads = await prisma.lead.findMany({ orderBy: { createdAt: "desc" } });
    res.json(leads);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// DELETE /api/leads/admin/:id — protected
router.delete("/admin/:id", auth, async (req, res) => {
  try {
    await prisma.lead.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
