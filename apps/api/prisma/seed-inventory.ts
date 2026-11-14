import { PrismaClient } from '@prisma/client';
const prisma = new PrismaClient();

const defaultItems = [
  { name: 'USB Mouse', category: 'Peripherals', quantity: 15, minStock: 5, unitPrice: 500, sku: 'MOU-001' },
  { name: 'USB Keyboard', category: 'Peripherals', quantity: 12, minStock: 5, unitPrice: 800, sku: 'KEY-001' },
  { name: 'HDMI Cable', category: 'Cables', quantity: 20, minStock: 5, unitPrice: 300, sku: 'HDMI-001' },
  { name: 'Ethernet Cable (5m)', category: 'Cables', quantity: 30, minStock: 10, unitPrice: 250, sku: 'ETH-001' },
  { name: 'Power Adapter (Laptop)', category: 'Power', quantity: 8, minStock: 3, unitPrice: 2500, sku: 'ADP-001' },
  { name: 'RAM 8GB DDR4', category: 'Hardware', quantity: 5, minStock: 3, unitPrice: 3500, sku: 'RAM-001' },
  { name: 'SSD 256GB', category: 'Hardware', quantity: 6, minStock: 3, unitPrice: 4000, sku: 'SSD-001' },
  { name: 'Network Switch 8-Port', category: 'Networking', quantity: 3, minStock: 2, unitPrice: 5000, sku: 'SW-001' },
  { name: 'WiFi Router', category: 'Networking', quantity: 4, minStock: 2, unitPrice: 3500, sku: 'RT-001' },
  { name: 'Toner Cartridge', category: 'Printer', quantity: 6, minStock: 3, unitPrice: 3000, sku: 'TON-001' },
  { name: 'A4 Paper Ream', category: 'Stationery', quantity: 50, minStock: 20, unitPrice: 350, sku: 'PAP-001' },
  { name: 'UPS 650VA', category: 'Power', quantity: 4, minStock: 2, unitPrice: 4500, sku: 'UPS-001' },
];

async function main() {
  const tenants = await prisma.tenant.findMany({ where: { subdomain: { not: 'platform' } } });

  for (const tenant of tenants) {
    for (const item of defaultItems) {
      await prisma.inventoryItem.upsert({
        where: { tenantId_name: { tenantId: tenant.id, name: item.name } },
        update: {},
        create: { tenantId: tenant.id, ...item, supplier: 'Local Supplier', location: 'Main Store' },
      });
    }
    console.log(`✅ Items added for ${tenant.name}`);
  }
}

main().catch(console.error).finally(() => prisma.$disconnect());
