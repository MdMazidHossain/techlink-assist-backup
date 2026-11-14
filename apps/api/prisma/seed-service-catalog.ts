import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

async function main() {
  const tenants = await prisma.tenant.findMany({ where: { subdomain: { not: 'platform' } } });

  const defaultServices = [
    { name: 'New Laptop Request', description: 'Request a new laptop', category: 'Hardware', icon: '💻', estimatedDays: 3 },
    { name: 'New Monitor', description: 'Request a monitor', category: 'Hardware', icon: '🖥️', estimatedDays: 2 },
    { name: 'Keyboard & Mouse', description: 'Request keyboard/mouse', category: 'Hardware', icon: '⌨️', estimatedDays: 1 },
    { name: 'Software Installation', description: 'Install MS Office, Adobe, etc.', category: 'Software', icon: '💿', estimatedDays: 1 },
    { name: 'Antivirus Installation', description: 'Install antivirus software', category: 'Software', icon: '🛡️', estimatedDays: 1 },
    { name: 'Email Account Setup', description: 'New email or password reset', category: 'Access', icon: '📧', estimatedDays: 1 },
    { name: 'WiFi Access', description: 'WiFi password or new connection', category: 'Access', icon: '📶', estimatedDays: 1 },
    { name: 'VPN Access', description: 'Request VPN credentials', category: 'Access', icon: '🔐', estimatedDays: 2 },
    { name: 'Printer Setup', description: 'Install or fix printer', category: 'Printer', icon: '🖨️', estimatedDays: 1 },
    { name: 'Computer Repair', description: 'Hardware/software repair', category: 'Repair', icon: '🔧', estimatedDays: 2 },
    { name: 'New Employee Setup', description: 'IT setup for new employee', category: 'Onboarding', icon: '👤', estimatedDays: 1 },
    { name: 'Asset Return (Exit)', description: 'Return asset when leaving', category: 'Offboarding', icon: '📤', estimatedDays: 1 },
  ];

  for (const tenant of tenants) {
    for (const service of defaultServices) {
      await prisma.serviceCatalog.upsert({
        where: { id: `svc-${tenant.id}-${service.name.replace(/\s+/g, '-').toLowerCase()}` },
        update: {},
        create: {
          id: `svc-${tenant.id}-${service.name.replace(/\s+/g, '-').toLowerCase()}`,
          tenantId: tenant.id,
          ...service,
        },
      });
    }
    console.log(`✅ Services added for ${tenant.name}`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
