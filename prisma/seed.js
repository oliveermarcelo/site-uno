const { PrismaClient } = require("@prisma/client");
const bcrypt = require("bcryptjs");
const slugify = require("slugify");
const fs = require("fs");
const path = require("path");

const prisma = new PrismaClient();
const sl = (n) => slugify(n, { lower: true, strict: true });

async function main() {
  // Admin user
  const hash = await bcrypt.hash("Mm22051100!", 10);
  await prisma.user.upsert({
    where: { email: "marcelo.oliveira@unosolucoes.com.br" },
    update: { password: hash },
    create: { name: "Administrador", email: "marcelo.oliveira@unosolucoes.com.br", password: hash, role: "admin" },
  });
  console.log("  → Admin user OK");

  // Blog posts via createMany (MySQL suporta skipDuplicates)
  const blogJsonPath = path.join(__dirname, "blog-posts.json");
  if (fs.existsSync(blogJsonPath)) {
    const posts = JSON.parse(fs.readFileSync(blogJsonPath, "utf8"));
    const data = posts.map(p => ({
      title: p.title,
      slug: p.slug,
      excerpt: p.excerpt || "",
      content: p.content || "",
      tag: p.tag || "Blog",
      coverImage: p.coverImage || null,
      published: p.published || false,
    }));
    const result = await prisma.blogPost.createMany({ data, skipDuplicates: true });
    console.log(`  → ${result.count} posts de blog inseridos`);
  }

  // Integrations
  const intJsonPath = path.join(__dirname, "integrations.json");
  if (fs.existsSync(intJsonPath)) {
    const items = JSON.parse(fs.readFileSync(intJsonPath, "utf8"));
    const result = await prisma.integration.createMany({
      data: items.map(i => ({
        name: i.name, slug: i.slug, description: i.description || "",
        category: i.category || "", website: i.website || null,
        featured: i.featured || false, active: i.active !== false,
        sortOrder: i.sortOrder || 0,
      })),
      skipDuplicates: true,
    });
    console.log(`  → ${result.count} integrações inseridas`);
  }

  // Plugins
  const plugJsonPath = path.join(__dirname, "plugins.json");
  if (fs.existsSync(plugJsonPath)) {
    const items = JSON.parse(fs.readFileSync(plugJsonPath, "utf8"));
    const result = await prisma.plugin.createMany({
      data: items.map(i => ({
        name: i.name, slug: i.slug, description: i.description || "",
        module: i.module || "", featured: i.featured || false,
        active: i.active !== false, sortOrder: i.sortOrder || 0,
      })),
      skipDuplicates: true,
    });
    console.log(`  → ${result.count} plugins inseridos`);
  }

  console.log("✓ Seed concluído!");
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
