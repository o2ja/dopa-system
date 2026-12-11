-- AlterTable
ALTER TABLE "Branch" ADD COLUMN     "isActive" BOOLEAN NOT NULL DEFAULT true;

-- AlterTable
ALTER TABLE "Modifier" ADD COLUMN     "isAvailable" BOOLEAN NOT NULL DEFAULT true;

-- Agriculture is not launched yet: hidden from the website, QR codes and online orders until a super admin switches it on.
UPDATE "Branch" SET "isActive" = false WHERE "id" = 'agriculture';

-- Roles are now SUPER_ADMIN | OWNER | CASHIER: the generic manager/admin accounts go (sessions cascade, shift.cashierId is set null).
DELETE FROM "User" WHERE "role" = 'MANAGER' OR "username" = 'admin';

-- The developer account. Initial password is handed over out of band; change it from Admin > Users after the first sign-in.
INSERT INTO "User" ("id", "username", "name", "role", "branchId", "passwordHash", "isActive", "createdAt")
VALUES ('superadmin', 'superadmin', 'Super Admin', 'SUPER_ADMIN', NULL, 'scrypt$74c73aaa90a6736931a82065333816fe$6c49294dfc538ab1188a9ed5a41bb5db742ffbef5f831386870f7f94991616f798ac5dd56187a76513dd09820d24930b53ac39f9db9ada8e82ad5b2c29330321', true, CURRENT_TIMESTAMP)
ON CONFLICT ("username") DO NOTHING;
