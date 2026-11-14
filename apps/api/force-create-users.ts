import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';
const prisma = new PrismaClient();

async function main() {
  // Get the tenant ID from your login (test@itsmpro.com)
  const tenantId = '06ed0d39-e8b4-43c0-9fd1-90c61cd09fc6';
  
  const tenant = await prisma.tenant.findUnique({ where: { id: tenantId } });
  if (!tenant) {
    console.log('❌ Tenant not found!');
    return;
  }
  
  console.log(`✅ Found tenant: ${tenant.name}`);
  
  const passwordHash = await bcrypt.hash('Password@123', 10);
  
  // Create 3 employees
  const employees = [
    { email: 'rahim@test.xyz', firstName: 'Rahim', lastName: 'Ahmed' },
    { email: 'karim@test.xyz', firstName: 'Karim', lastName: 'Khan' },
    { email: 'jamal@test.xyz', firstName: 'Jamal', lastName: 'Hossain' },
  ];
  
  for (const emp of employees) {
    const existing = await prisma.user.findFirst({
      where: { tenantId, email: emp.email },
    });
    
    if (!existing) {
      await prisma.user.create({
        data: {
          tenantId,
          email: emp.email,
          passwordHash,
          firstName: emp.firstName,
          lastName: emp.lastName,
          role: 'EMPLOYEE',
          status: 'ACTIVE',
        },
      });
      console.log(`✅ Created: ${emp.email}`);
    } else {
      console.log(`⏭️ Exists: ${emp.email}`);
    }
  }
  
  const count = await prisma.user.count({ where: { tenantId } });
  console.log(`\n📊 Total users in "${tenant.name}": ${count}`);
}

main().catch(console.error).finally(() => prisma.$disconnect());
