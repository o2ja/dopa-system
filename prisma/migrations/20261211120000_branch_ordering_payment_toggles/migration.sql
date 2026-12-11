-- Per-branch website ordering, payment-method and menu-photo switches (Admin > Branches & settings).
ALTER TABLE "Branch" ADD COLUMN "onlineOrderingEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Branch" ADD COLUMN "orderingPausedMessage" TEXT NOT NULL DEFAULT '';
ALTER TABLE "Branch" ADD COLUMN "cashEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Branch" ADD COLUMN "cliqEnabled" BOOLEAN NOT NULL DEFAULT true;
ALTER TABLE "Branch" ADD COLUMN "cardEnabled" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "Branch" ADD COLUMN "showMenuImages" BOOLEAN NOT NULL DEFAULT false;
