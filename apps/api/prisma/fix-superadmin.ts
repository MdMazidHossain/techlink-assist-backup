import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  // 1. Create or get platform tenant
  const platformTenant = await prisma.tenant.upsert({
    where: { subdomain: 'platform' },
    update: {},
    create: {
      name: 'TechLink Assist Platform',
      subdomain: 'platform',
      status: 'ACTIVE',
    },
  });

  // 2. Delete any existing superadmin (wrong role)
  const existing = await prisma.user.findFirst({
    where: { email: 'superadmin@itsmpro.com' },
  });

  if (existing) {
    await prisma.user.delete({ where: { id: existing.id } });
    console.log('Deleted old superadmin');
  }

  // 3. Create fresh superadmin in platform tenant with SUPER_ADMIN role
  const passwordHash = await bcrypt.hash('Super@123', 10);
  const superAdmin = await prisma.user.create({
    data: {
      tenantId: platformTenant.id,
      passwordHash,
      email: 'superadmin@itsmpro.com',
      passwordHash,
      firstName: 'Platform',
      lastName: 'Owner',
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    },
  });

  console.log('âœ… Super Admin created:');
  console.log('   Email: superadmin@itsmpro.com');
  console.log('   Password: Super@123');
  console.log('   Role:', superAdmin.role);
  console.log('   Tenant:', platformTenant.name);

  // 4. Verify
  const allUsers = await prisma.user.findMany({
    select: { email: true, role: true, tenant: { select: { name: true } } },
  });
  console.log('\nðŸ“‹ All Users:');
  allUsers.forEach((u) => console.log(`  ${u.email} â†’ ${u.role} (${u.tenant.name})`));
}

main().catch(console.error).finally(() => prisma.$disconnect());


