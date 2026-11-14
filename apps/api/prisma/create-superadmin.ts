import { PrismaClient } from '@prisma/client';
import * as bcrypt from 'bcrypt';

const prisma = new PrismaClient();

async function main() {
  const email = (process.env.SA_EMAIL || '').trim();
  const password = process.env.SA_PASSWORD || '';
  const firstName = (process.env.SA_FIRST || 'Super').trim();
  const lastName = (process.env.SA_LAST || 'Admin').trim();
  const reset = process.env.SA_RESET === '1';

  if (!email || !password) {
    console.log('Email or password missing.');
    process.exitCode = 1;
    return;
  }

  const existing = await prisma.user.findFirst({ where: { email } });
  if (existing) {
    if (existing.role !== 'SUPER_ADMIN') {
      console.log('This email already belongs to a non Super Admin account. Use a different email. Nothing changed.');
      process.exitCode = 1;
      return;
    }
    if (!reset) {
      console.log('A Super Admin with this email already exists. Nothing changed.');
      return;
    }
    const newHash = await bcrypt.hash(password, 10);
    await prisma.user.update({ where: { id: existing.id }, data: { passwordHash: newHash, status: 'ACTIVE' } });
    console.log('Password reset for existing Super Admin: ' + email);
    return;
  }

  const tenant = await prisma.tenant.findFirst({ where: { subdomain: 'platform' } });
  if (!tenant) {
    console.log('Platform company (subdomain: platform) not found in this database. Nothing changed.');
    process.exitCode = 1;
    return;
  }

  const passwordHash = await bcrypt.hash(password, 10);
  await prisma.user.create({
    data: {
      tenantId: tenant.id,
      email,
      passwordHash,
      firstName,
      lastName,
      role: 'SUPER_ADMIN',
      status: 'ACTIVE',
    },
  });
  console.log('Super Admin created: ' + email);
}

main().catch((e) => { console.error(e); process.exitCode = 1; }).finally(() => prisma.$disconnect());