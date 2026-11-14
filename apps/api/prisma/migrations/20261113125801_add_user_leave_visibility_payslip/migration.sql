ALTER TABLE "AttendanceSetting" ADD COLUMN IF NOT EXISTS "allowEmployeeToViewPayslip" BOOLEAN NOT NULL DEFAULT true;

DO $$
BEGIN
  IF NOT EXISTS (
    SELECT 1 FROM information_schema.columns
    WHERE table_schema = 'public' AND table_name = 'User' AND column_name = 'canViewLeaveBalance'
  ) THEN
    ALTER TABLE "User" ADD COLUMN "canViewLeaveBalance" BOOLEAN NOT NULL DEFAULT false;

    -- keep the old behaviour: companies that had the company-wide toggle ON keep it ON for every user
    UPDATE "User" SET "canViewLeaveBalance" = true
    WHERE "tenantId" IN (SELECT "tenantId" FROM "AttendanceSetting" WHERE "allowEmployeeToViewLeaveBalance" = true);

    -- everyone could open My Payslips before, so existing employees get the new VIEW_PAYSLIP permission
    UPDATE "User" SET "permissions" = "permissions" || '["VIEW_PAYSLIP"]'::jsonb
    WHERE "role" = 'EMPLOYEE'
      AND jsonb_typeof("permissions") = 'array'
      AND NOT ("permissions" @> '["VIEW_PAYSLIP"]'::jsonb);
  END IF;
END $$;