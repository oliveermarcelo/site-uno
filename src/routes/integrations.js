const router = require("express").Router();
const { PrismaClient } = require("@prisma/client");
const slugify = require("slugify");
const { auth } = require("../middleware/auth");

const prisma = new PrismaClient();

function parseJson(str) {
  try { return JSON.parse(str || "[]"); } catch { return []; }
}

function enrichItem(item) {
  return {
    ...item,
    benefits: parseJson(item.benefits),
    features: parseJson(item.features),
    useCases: parseJson(item.useCases),
  };
}

// GET /api/integrations — public list
router.get("/", async (req, res) => {
  try {
    const { category, featured } = req.query;
    const where = { active: true };
    if (category) where.category = category;
    if (featured === "true") where.featured = true;
    const items = await prisma.integration.findMany({ where, orderBy: { sortOrder: "asc" } });
    res.json(items.map(enrichItem));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/integrations/categories — public
router.get("/categories", async (req, res) => {
  try {
    const items = await prisma.integration.findMany({ where: { active: true }, select: { category: true }, distinct: ["category"] });
    res.json(items.map(i => i.category));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// ─── ADMIN (must come before /:slug) ───

router.get("/admin/all", auth, async (req, res) => {
  try {
    const items = await prisma.integration.findMany({ orderBy: { sortOrder: "asc" } });
    res.json(items);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.post("/admin", auth, async (req, res) => {
  try {
    const { name, description, category, icon, website, videoUrl, active, featured, sortOrder,
            longDescription, benefits, features, useCases, coverImage, metaDescription, ctaText, ctaUrl, notes } = req.body;
    const slug = slugify(name, { lower: true, strict: true });
    const item = await prisma.integration.create({
      data: {
        name, slug, description, category, icon, website, videoUrl,
        active: active ?? true, featured: featured ?? false, sortOrder: sortOrder ?? 0,
        longDescription, benefits, features, useCases, coverImage, metaDescription, ctaText, ctaUrl, notes,
      },
    });
    res.status(201).json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.put("/admin/:id", auth, async (req, res) => {
  try {
    const fields = ["name","description","category","icon","website","videoUrl","active","featured",
                    "sortOrder","longDescription","benefits","features","useCases","coverImage",
                    "metaDescription","ctaText","ctaUrl","notes"];
    const data = {};
    fields.forEach(f => { if (req.body[f] !== undefined) data[f] = req.body[f]; });
    if (data.name) data.slug = slugify(data.name, { lower: true, strict: true });
    const item = await prisma.integration.update({ where: { id: parseInt(req.params.id) }, data });
    res.json(item);
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

router.delete("/admin/:id", auth, async (req, res) => {
  try {
    await prisma.integration.delete({ where: { id: parseInt(req.params.id) } });
    res.json({ ok: true });
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

// GET /api/integrations/:slug — public single (must come AFTER /admin routes)
router.get("/:slug", async (req, res) => {
  try {
    const item = await prisma.integration.findUnique({ where: { slug: req.params.slug } });
    if (!item || !item.active) return res.status(404).json({ error: "Integração não encontrada" });
    res.json(enrichItem(item));
  } catch (err) {
    res.status(500).json({ error: err.message });
  }
});

module.exports = router;
