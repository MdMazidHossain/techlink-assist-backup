import { PrismaClient, Prisma } from '@prisma/client';
const prisma = new PrismaClient();

const DEFAULT_PERMISSIONS = [
  'create_ticket',
  'view_own_tickets',
  'view_own_assets',
  'use_troubleshooting',
  'request_service',
  'view_kb',
  'request_leave',
];

async function main() {
  const employees = await prisma.user.findMany({
    where: { role: 'EMPLOYEE' },
  });

  let count = 0;
  for (const emp of employees) {
    if (!emp.permissions || (Array.isArray(emp.permissions) && emp.permissions.length === 0)) {
      await prisma.user.update({
        where: { id: emp.id },
        data: { permissions: DEFAULT_PERMISSIONS },
      });
      console.log(`✅ Updated: ${emp.email}`);
      count++;
    }
  }

  console.log(`\n✅ Total ${count} employees updated.`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
