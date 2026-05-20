/**
 * Inicializa o banco SQLite criando todas as tabelas se não existirem.
 * Usa o módulo 'sqlite3' nativo do Node.js ou fallback para exec direto.
 */
const path = require("path");
const fs   = require("fs");

const dbPath = process.env.DATABASE_URL
  ? process.env.DATABASE_URL.replace(/^file:/, "")
  : path.resolve(__dirname, "..", "prisma", "dev.db");

const DDL = [
  `CREATE TABLE IF NOT EXISTS "User" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "password" TEXT NOT NULL,
    "role" TEXT NOT NULL DEFAULT 'admin',
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "User_email_key" ON "User"("email")`,

  `CREATE TABLE IF NOT EXISTS "BlogPost" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "title" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "excerpt" TEXT NOT NULL,
    "content" TEXT NOT NULL,
    "tag" TEXT NOT NULL,
    "coverImage" TEXT,
    "published" BOOLEAN NOT NULL DEFAULT 0,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "BlogPost_slug_key" ON "BlogPost"("slug")`,

  `CREATE TABLE IF NOT EXISTS "Integration" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "category" TEXT NOT NULL,
    "icon" TEXT,
    "website" TEXT,
    "videoUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT 1,
    "featured" BOOLEAN NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "longDescription" TEXT,
    "benefits" TEXT,
    "features" TEXT,
    "useCases" TEXT,
    "coverImage" TEXT,
    "metaDescription" TEXT,
    "ctaText" TEXT,
    "ctaUrl" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Integration_slug_key" ON "Integration"("slug")`,

  `CREATE TABLE IF NOT EXISTS "Plugin" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "slug" TEXT NOT NULL,
    "description" TEXT NOT NULL,
    "module" TEXT NOT NULL,
    "icon" TEXT,
    "videoUrl" TEXT,
    "active" BOOLEAN NOT NULL DEFAULT 1,
    "featured" BOOLEAN NOT NULL DEFAULT 0,
    "sortOrder" INTEGER NOT NULL DEFAULT 0,
    "longDescription" TEXT,
    "benefits" TEXT,
    "features" TEXT,
    "useCases" TEXT,
    "coverImage" TEXT,
    "metaDescription" TEXT,
    "ctaText" TEXT,
    "ctaUrl" TEXT,
    "notes" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
  `CREATE UNIQUE INDEX IF NOT EXISTS "Plugin_slug_key" ON "Plugin"("slug")`,

  `CREATE TABLE IF NOT EXISTS "Lead" (
    "id" INTEGER NOT NULL PRIMARY KEY AUTOINCREMENT,
    "name" TEXT NOT NULL,
    "email" TEXT NOT NULL,
    "phone" TEXT,
    "company" TEXT,
    "segment" TEXT,
    "message" TEXT,
    "page" TEXT,
    "createdAt" DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP
  )`,
];

// Tenta usar o módulo sqlite3 nativo do Node 22.5+
try {
  const { DatabaseSync } = require("node:sqlite");
  const db = new DatabaseSync(dbPath);
  DDL.forEach(sql => { try { db.exec(sql); } catch(e) { /* coluna já existe */ } });
  db.close();
  console.log("✓ init-db: tabelas verificadas (node:sqlite)");
  process.exit(0);
} catch (e) {
  // node:sqlite não disponível (Node < 22.5) — tenta child_process com sqlite3 CLI
}

// Fallback: executa SQL via child_process com sqlite3 se disponível
const { execSync } = require("child_process");
try {
  const sql = DDL.join(";\n") + ";";
  execSync(`sqlite3 "${dbPath}"`, { input: sql, stdio: ["pipe","inherit","inherit"] });
  console.log("✓ init-db: tabelas verificadas (sqlite3 CLI)");
  process.exit(0);
} catch (e) {
  console.warn("⚠️  init-db: sqlite3 CLI não disponível, dependendo do Prisma para inicializar.");
  process.exit(0);
}
