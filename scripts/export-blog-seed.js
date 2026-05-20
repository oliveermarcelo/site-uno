const { PrismaClient } = require("@prisma/client");
const fs = require("fs");
const path = require("path");

const prisma = new PrismaClient();

async function main() {
  const posts = await prisma.blogPost.findMany({ orderBy: { id: "asc" } });
  console.log(`Exporting ${posts.length} posts...`);

  const data = posts.map(p => ({
    slug: p.slug,
    title: p.title,
    excerpt: p.excerpt,
    content: p.content,
    tag: p.tag,
    coverImage: p.coverImage || null,
    published: p.published,
  }));

  const json = JSON.stringify(data, null, 2);
  const outPath = path.join(__dirname, "..", "prisma", "blog-posts.json");
  fs.writeFileSync(outPath, json, "utf8");
  console.log(`✓ Saved to prisma/blog-posts.json (${(json.length / 1024).toFixed(0)} KB)`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
