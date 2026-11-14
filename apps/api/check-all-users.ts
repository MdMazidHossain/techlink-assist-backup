import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('=== ALL TENANTS ===');
  const tenants = await prisma.tenant.findMany({
    select: { id: true, name: true, subdomain: true, status: true },
  });
  
  for (const t of tenants) {
    const count = await prisma.user.count({ where: { tenantId: t.id } });
    console.log(`  ${t.name} (${t.subdomain}) - ID: ${t.id} - ${count} users - ${t.status}`);
  }
  
  console.log('\n=== USER COUNT BY TENANT ===');
  for (const t of tenants) {
    const users = await prisma.user.findMany({
      where: { tenantId: t.id },
      select: { email: true, role: true, status: true },
    });
    console.log(`\n${t.name} (${t.subdomain}):`);
    if (users.length === 0) {
      console.log('  ❌ NO USERS');
    } else {
      users.forEach(u => console.log(`  ${u.email} - ${u.role} - ${u.status}`));
    }
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
