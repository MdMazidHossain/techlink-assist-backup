-- AlterEnum
-- This migration adds more than one value to an enum.
-- With PostgreSQL versions 11 and earlier, this is not possible
-- in a single migration. This can be worked around by creating
-- multiple migrations, each migration adding only one value to
-- the enum.


ALTER TYPE "AssetType" ADD VALUE 'ROUTER';
ALTER TYPE "AssetType" ADD VALUE 'SWITCH';
ALTER TYPE "AssetType" ADD VALUE 'FIREWALL';
ALTER TYPE "AssetType" ADD VALUE 'MONITOR';
ALTER TYPE "AssetType" ADD VALUE 'PROJECTOR';
ALTER TYPE "AssetType" ADD VALUE 'CCTV';
ALTER TYPE "AssetType" ADD VALUE 'PHONE';
ALTER TYPE "AssetType" ADD VALUE 'TABLET';
