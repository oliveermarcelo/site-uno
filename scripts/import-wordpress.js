const fs = require("fs");
const path = require("path");
const { PrismaClient } = require("@prisma/client");

const prisma = new PrismaClient();

const XML_PATH = "C:\\Users\\Marcelo Oliveira\\Downloads\\Downloads 2\\unoerp.WordPress.2026-05-20.xml";

function extractCdata(str) {
  if (!str) return "";
  return str.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
}

function parsePosts(xml) {
  const posts = [];
  const itemRegex = /<item>([\s\S]*?)<\/item>/g;
  let match;

  while ((match = itemRegex.exec(xml)) !== null) {
    const item = match[1];

    const postTypeMatch = item.match(/<wp:post_type><!\[CDATA\[(.*?)\]\]>/);
    const postType = postTypeMatch ? postTypeMatch[1] : "";
    if (postType !== "post") continue;

    const statusMatch = item.match(/<wp:status><!\[CDATA\[(.*?)\]\]>/);
    const status = statusMatch ? statusMatch[1] : "";
    if (status !== "publish") continue;

    const titleMatch = item.match(/<title><!\[CDATA\[([\s\S]*?)\]\]>/);
    const title = titleMatch ? titleMatch[1].trim() : "";
    if (!title) continue;

    const slugMatch = item.match(/<wp:post_name><!\[CDATA\[(.*?)\]\]>/);
    const slug = slugMatch ? slugMatch[1].trim() : "";

    const contentMatch = item.match(/<content:encoded><!\[CDATA\[([\s\S]*?)\]\]><\/content:encoded>/);
    const content = contentMatch ? contentMatch[1].trim() : "";

    const excerptMatch = item.match(/<excerpt:encoded><!\[CDATA\[([\s\S]*?)\]\]><\/excerpt:encoded>/);
    const rawExcerpt = excerptMatch ? excerptMatch[1].trim() : "";

    // Generate excerpt from content if empty
    const excerpt = rawExcerpt
      ? rawExcerpt.replace(/<[^>]+>/g, "").trim().slice(0, 300)
      : content.replace(/<[^>]+>/g, "").trim().slice(0, 300);

    const dateMatch = item.match(/<wp:post_date_gmt><!\[CDATA\[(.*?)\]\]>/);
    const dateStr = dateMatch ? dateMatch[1] : null;
    const createdAt = dateStr ? new Date(dateStr) : new Date();

    const categoryMatches = [...item.matchAll(/<category domain="category"[^>]*><!\[CDATA\[(.*?)\]\]>/g)];
    const tag = categoryMatches.length > 0 ? categoryMatches[0][1] : "Blog";

    // Try to find cover image in postmeta or first img in content
    let coverImage = null;
    const imgMatch = content.match(/<img[^>]+src=["']([^"']+)["']/);
    if (imgMatch) coverImage = imgMatch[1];

    posts.push({ title, slug, content, excerpt, tag, coverImage, createdAt, published: true });
  }

  return posts;
}

function deduplicate(posts) {
  const seen = new Set();
  return posts.filter((p) => {
    if (seen.has(p.slug)) return false;
    seen.add(p.slug);
    return true;
  });
}

async function main() {
  console.log("Lendo XML...");
  const xml = fs.readFileSync(XML_PATH, "utf8");

  console.log("Parseando posts...");
  const posts = deduplicate(parsePosts(xml));
  console.log(`Encontrados ${posts.length} posts publicados para importar.`);

  let imported = 0;
  let skipped = 0;
  let errors = 0;

  for (const post of posts) {
    try {
      await prisma.blogPost.upsert({
        where: { slug: post.slug },
        update: {
          title: post.title,
          content: post.content,
          excerpt: post.excerpt,
          tag: post.tag,
          coverImage: post.coverImage,
          published: post.published,
          createdAt: post.createdAt,
        },
        create: {
          title: post.title,
          slug: post.slug,
          content: post.content,
          excerpt: post.excerpt,
          tag: post.tag,
          coverImage: post.coverImage,
          published: post.published,
          createdAt: post.createdAt,
        },
      });
      imported++;
      if (imported % 20 === 0) console.log(`  ${imported}/${posts.length} importados...`);
    } catch (err) {
      console.error(`  ERRO no post "${post.title}": ${err.message}`);
      errors++;
    }
  }

  console.log(`\nImportação concluída:`);
  console.log(`  Importados: ${imported}`);
  console.log(`  Erros:      ${errors}`);
}

main()
  .catch(console.error)
  .finally(() => prisma.$disconnect());
