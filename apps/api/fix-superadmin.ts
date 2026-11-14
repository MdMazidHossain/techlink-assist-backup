import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = 'superadmin@itsmpro.com';
  const password = 'SuperAdmin@123';

  // Find or create a system tenant
  let tenant = await prisma.tenant.findFirst();
  if (!tenant) {
    tenant = await prisma.tenant.create({
      data: { name: 'System', subdomain: 'system', status: 'ACTIVE' }
    });
  }

  const hash = await bcrypt.hash(password, 10);
  
  const existing = await prisma.user.findFirst({ where: { email } });
  
  if (existing) {
    await prisma.user.update({
      where: { id: existing.id },
      data: { 
        role: 'SUPER_ADMIN', 
        passwordHash: hash,
        firstName: 'Super',
        lastName: 'Admin'
      }
    });
    console.log('✅ Super Admin updated successfully!');
  } else {
    await prisma.user.create({
      data: {
        tenantId: tenant.id,
        email,
        passwordHash: hash,
        firstName: 'Super',
        lastName: 'Admin',
        role: 'SUPER_ADMIN',
      }
    });
    console.log('✅ Super Admin created successfully!');
  }
  
  console.log('Email:', email);
  console.log('Password:', password);
}

main().catch(console.error).finally(() => prisma.$disconnect());
