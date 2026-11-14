import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
const prisma = new PrismaClient();

async function main() {
  // Find the "test" tenant by subdomain
  const tenant = await prisma.tenant.findFirst({ 
    where: { subdomain: 'test' } 
  });
  
  if (!tenant) {
    console.log('❌ Test tenant not found!');
    const allTenants = await prisma.tenant.findMany({ select: { id: true, name: true, subdomain: true } });
    console.log('All tenants:', allTenants);
    return;
  }
  
  console.log(`✅ Found tenant: ${tenant.name} (ID: ${tenant.id})`);
  
  const passwordHash = await bcrypt.hash('Password@123', 10);
  
  // Create demo users
  const users = [
    { email: 'employee1@test.xyz', firstName: 'Rahim', lastName: 'Ahmed', role: 'EMPLOYEE' },
    { email: 'employee2@test.xyz', firstName: 'Karim', lastName: 'Khan', role: 'EMPLOYEE' },
    { email: 'employee3@test.xyz', firstName: 'Jamal', lastName: 'Hossain', role: 'EMPLOYEE' },
    { email: 'tech@test.xyz', firstName: 'Sara', lastName: 'Tech', role: 'TECHNICIAN' },
  ];
  
  let created = 0;
  for (const user of users) {
    try {
      const existing = await prisma.user.findFirst({
        where: { tenantId: tenant.id, email: user.email },
      });
      
      if (!existing) {
        await prisma.user.create({
          data: {
            tenantId: tenant.id,
            email: user.email,
            passwordHash,
            firstName: user.firstName,
            lastName: user.lastName,
            role: user.role as any,
            status: 'ACTIVE',
          },
        });
        console.log(`✅ Created: ${user.email} (${user.role})`);
        created++;
      } else {
        console.log(`⏭️ Already exists: ${user.email}`);
      }
    } catch (err: any) {
      console.log(`⚠️ ${user.email}: ${err.message}`);
    }
  }
  
  // Check total
  const count = await prisma.user.count({ where: { tenantId: tenant.id } });
  console.log(`\n📊 Total users in 'test' tenant: ${count}`);
  console.log(`📊 New users created: ${created}`);
  
  // Also verify other tenants
  console.log(`\n🔍 Checking all tenants...`);
  const allTenants = await prisma.tenant.findMany({
    where: { subdomain: { not: 'platform' } },
  });
  
  for (const t of allTenants) {
    const userCount = await prisma.user.count({ where: { tenantId: t.id } });
    console.log(`  ${t.name} (${t.subdomain}): ${userCount} users`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
