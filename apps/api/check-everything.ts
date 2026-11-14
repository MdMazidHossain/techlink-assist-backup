import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  console.log('=== ALL TENANTS ===');
  const tenants = await prisma.tenant.findMany({
    select: { id: true, name: true, subdomain: true, status: true },
  });
  
  if (tenants.length === 0) {
    console.log('❌ NO TENANTS FOUND!');
  } else {
    tenants.forEach(t => {
      console.log(`\n  Name: ${t.name}`);
      console.log(`  Subdomain: ${t.subdomain}`);
      console.log(`  ID: ${t.id}`);
      console.log(`  Status: ${t.status}`);
    });
  }

  console.log('\n\n=== ALL USERS ===');
  const users = await prisma.user.findMany({
    select: {
      email: true,
      firstName: true,
      lastName: true,
      role: true,
      tenantId: true,
      tenant: { select: { name: true, subdomain: true } },
    },
    orderBy: { email: 'asc' },
  });
  
  if (users.length === 0) {
    console.log('❌ NO USERS FOUND!');
  } else {
    users.forEach(u => {
      console.log(`  ${u.email} | ${u.role} | Tenant: ${u.tenant?.subdomain || 'N/A'} (${u.tenant?.name || 'N/A'})`);
    });
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
