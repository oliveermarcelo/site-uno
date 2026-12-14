-- AlterTable: add notes column to Integration and Plugin
ALTER TABLE "Integration" ADD COLUMN "notes" TEXT;
ALTER TABLE "Plugin" ADD COLUMN "notes" TEXT;
