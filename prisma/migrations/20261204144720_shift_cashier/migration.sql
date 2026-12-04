-- AlterTable
ALTER TABLE "Shift" ADD COLUMN     "cashierId" TEXT,
ADD COLUMN     "cashierSince" TIMESTAMP(3);

-- AddForeignKey
ALTER TABLE "Shift" ADD CONSTRAINT "Shift_cashierId_fkey" FOREIGN KEY ("cashierId") REFERENCES "User"("id") ON DELETE SET NULL ON UPDATE CASCADE;
