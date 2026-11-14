-- LeaveRequest: keep existing leaveType values while changing enum -> text
ALTER TABLE "LeaveRequest" ALTER COLUMN "leaveType" TYPE TEXT USING "leaveType"::text;
ALTER TABLE "LeaveRequest" ADD COLUMN IF NOT EXISTS "reminderSentAt" TIMESTAMP(3);

-- AttendanceSetting: new toggles
ALTER TABLE "AttendanceSetting" ADD COLUMN IF NOT EXISTS "allowEmployeeToViewLeaveBalance" BOOLEAN NOT NULL DEFAULT false;
ALTER TABLE "AttendanceSetting" ADD COLUMN IF NOT EXISTS "enableLeaveNotifications" BOOLEAN NOT NULL DEFAULT true;

-- LeavePolicy
CREATE TABLE IF NOT EXISTS "LeavePolicy" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "leaveType" TEXT NOT NULL,
    "name" TEXT NOT NULL,
    "totalDays" INTEGER NOT NULL DEFAULT 0,
    "isPaid" BOOLEAN NOT NULL DEFAULT true,
    "isCarryForward" BOOLEAN NOT NULL DEFAULT false,
    "isDefault" BOOLEAN NOT NULL DEFAULT false,
    "isActive" BOOLEAN NOT NULL DEFAULT true,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LeavePolicy_pkey" PRIMARY KEY ("id")
);

-- LeaveBalance
CREATE TABLE IF NOT EXISTS "LeaveBalance" (
    "id" TEXT NOT NULL,
    "tenantId" TEXT NOT NULL,
    "userId" TEXT NOT NULL,
    "leavePolicyId" TEXT NOT NULL,
    "year" INTEGER NOT NULL,
    "allocated" INTEGER NOT NULL DEFAULT 0,
    "carriedForward" INTEGER NOT NULL DEFAULT 0,
    "used" INTEGER NOT NULL DEFAULT 0,
    "remaining" INTEGER NOT NULL DEFAULT 0,
    "createdAt" TIMESTAMP(3) NOT NULL DEFAULT CURRENT_TIMESTAMP,
    "updatedAt" TIMESTAMP(3) NOT NULL,
    CONSTRAINT "LeaveBalance_pkey" PRIMARY KEY ("id")
);

-- Indexes
CREATE UNIQUE INDEX IF NOT EXISTS "LeavePolicy_tenantId_leaveType_key" ON "LeavePolicy"("tenantId", "leaveType");
CREATE INDEX IF NOT EXISTS "LeavePolicy_tenantId_idx" ON "LeavePolicy"("tenantId");
CREATE UNIQUE INDEX IF NOT EXISTS "LeaveBalance_userId_leavePolicyId_year_key" ON "LeaveBalance"("userId", "leavePolicyId", "year");
CREATE INDEX IF NOT EXISTS "LeaveBalance_tenantId_year_idx" ON "LeaveBalance"("tenantId", "year");
CREATE INDEX IF NOT EXISTS "LeaveBalance_userId_idx" ON "LeaveBalance"("userId");

-- Foreign keys
DO $$
BEGIN
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeavePolicy_tenantId_fkey') THEN
    ALTER TABLE "LeavePolicy" ADD CONSTRAINT "LeavePolicy_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeaveBalance_tenantId_fkey') THEN
    ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_tenantId_fkey" FOREIGN KEY ("tenantId") REFERENCES "Tenant"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
  IF NOT EXISTS (SELECT 1 FROM pg_constraint WHERE conname = 'LeaveBalance_leavePolicyId_fkey') THEN
    ALTER TABLE "LeaveBalance" ADD CONSTRAINT "LeaveBalance_leavePolicyId_fkey" FOREIGN KEY ("leavePolicyId") REFERENCES "LeavePolicy"("id") ON DELETE CASCADE ON UPDATE CASCADE;
  END IF;
END $$;