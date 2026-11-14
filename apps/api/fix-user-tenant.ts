import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  // Delete it@vcube.xyz from test tenant
  const testTenant = await prisma.tenant.findFirst({ where: { subdomain: 'test' } });
  const vcubeTenant = await prisma.tenant.findFirst({ where: { subdomain: 'vcube' } });
  
  if (!testTenant || !vcubeTenant) {
    console.log('❌ Tenant not found');
    return;
  }
  
  console.log(`Test tenant ID: ${testTenant.id}`);
  console.log(`Vcube tenant ID: ${vcubeTenant.id}`);
  
  // Find it@vcube.xyz
  const user = await prisma.user.findFirst({ where: { email: 'it@vcube.xyz' } });
  
  if (!user) {
    console.log('❌ User not found');
    return;
  }
  
  console.log(`\nCurrent user tenant: ${user.tenantId}`);
  
  if (user.tenantId === testTenant.id) {
    console.log('❌ WRONG TENANT! Deleting...');
    await prisma.user.delete({ where: { id: user.id } });
    console.log('✅ Deleted from test tenant');
    
    // Create in vcube tenant
    const bcrypt = require('bcrypt');
    const passwordHash = await bcrypt.hash('Password@123', 10);
    
    await prisma.user.create({
      data: {
        tenantId: vcubeTenant.id,
        email: 'it@vcube.xyz',
        passwordHash,
        firstName: 'Md Mazid',
        lastName: 'Hossain',
        role: 'COMPANY_ADMIN',
        status: 'ACTIVE',
      },
    });
    console.log('✅ Created in vcube tenant as COMPANY_ADMIN');
  } else if (user.tenantId === vcubeTenant.id) {
    console.log('✅ User is in correct tenant (vcube)');
  } else {
    console.log(`⚠️ User in unknown tenant`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
