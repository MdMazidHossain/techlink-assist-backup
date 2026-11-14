import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('\n=== ALL TENANTS ===');
  const tenants = await prisma.tenant.findMany({
    select: { id: true, name: true, subdomain: true },
  });
  tenants.forEach(t => console.log(`  [${t.subdomain}] ${t.name} - ID: ${t.id}`));

  console.log('\n=== ALL USERS WITH TENANTS ===');
  const users = await prisma.user.findMany({
    select: {
      id: true,
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      tenantId: true,
      tenant: { select: { name: true, subdomain: true } },
    },
    orderBy: { email: 'asc' },
  });
  
  users.forEach(u => {
    console.log(`  ${u.email} | ${u.role} | Tenant: ${u.tenant.subdomain} (${u.tenant.name})`);
  });

  console.log('\n=== CHECKING it@vcube.xyz ===');
  const itUser = await prisma.user.findFirst({
    where: { email: 'it@vcube.xyz' },
    include: { tenant: true },
  });
  if (itUser) {
    console.log(`  Email: ${itUser.email}`);
    console.log(`  Tenant: ${itUser.tenant.name} (${itUser.tenant.subdomain})`);
    console.log(`  Tenant ID: ${itUser.tenantId}`);
    console.log(`  Role: ${itUser.role}`);
  } else {
    console.log('  ❌ Not found');
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
