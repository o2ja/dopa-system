-- Customer is physically in the shop (website "I'm in-store now", or a table QR): no pickup slot, IN-STORE on POS and tickets.
ALTER TABLE "Order" ADD COLUMN "isInStore" BOOLEAN NOT NULL DEFAULT false;
UPDATE "Order" SET "isInStore" = true WHERE "source" = 'qr';
-- Full Z-report frozen at close (JSON), so a reprint is identical to the first print.
ALTER TABLE "Shift" ADD COLUMN "zReport" TEXT;
