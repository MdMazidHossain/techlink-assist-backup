import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const tenant = await prisma.tenant.findFirst({ where: { subdomain: 'acme' } });
  if (!tenant) return;

  const slas = [
    { name: 'Urgent Support', priority: 'URGENT', responseTime: 30, resolutionTime: 120 },
    { name: 'High Priority', priority: 'HIGH', responseTime: 60, resolutionTime: 240 },
    { name: 'Medium Priority', priority: 'MEDIUM', responseTime: 120, resolutionTime: 480 },
    { name: 'Low Priority', priority: 'LOW', responseTime: 240, resolutionTime: 1440 },
  ];

  for (const sla of slas) {
    await prisma.sLA.create({ data: { ...sla, tenantId: tenant.id } });
  }
  console.log('✅ Demo SLAs created!');
}

main().catch(console.error).finally(() => prisma.$disconnect());
