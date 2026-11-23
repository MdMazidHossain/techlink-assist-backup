import { Injectable, NotFoundException, ConflictException } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';

@Injectable()
export class InventoryService {
  constructor(private prisma: PrismaService) {}

  async getAllItems(tenantId: string) {
    const items = await this.prisma.inventoryItem.findMany({
      where: { tenantId },
      orderBy: { name: 'asc' },
    });

    return items.map((item) => ({
      ...item,
      isLowStock: item.quantity <= item.minStock,
      stockStatus: item.quantity === 0 ? 'OUT_OF_STOCK' : item.quantity <= item.minStock ? 'LOW_STOCK' : 'IN_STOCK',
    }));
  }

  async getLowStockItems(tenantId: string) {
    const items = await this.prisma.inventoryItem.findMany({
      where: { tenantId },
      orderBy: { quantity: 'asc' },
    });
    return items.filter((i) => i.quantity <= i.minStock);
  }

  async getItem(tenantId: string, id: string) {
    const item = await this.prisma.inventoryItem.findFirst({
      where: { id, tenantId },
      include: {
        transactions: {
          orderBy: { createdAt: 'desc' },
          take: 50,
        },
      },
    });
    if (!item) throw new NotFoundException('Item not found');
    return item;
  }

  async createItem(tenantId: string, data: any) {
    const existing = await this.prisma.inventoryItem.findFirst({
      where: { tenantId, name: data.name },
    });
    if (existing) throw new ConflictException('Item with this name already exists');

    return this.prisma.inventoryItem.create({
      data: {
        tenantId,
        name: data.name,
        sku: data.sku,
        category: data.category || 'General',
        description: data.description,
        quantity: data.quantity || 0,
        minStock: data.minStock || 5,
        unitPrice: data.unitPrice || 0,
        supplier: data.supplier,
        location: data.location,
      },
    });
  }

  async updateItem(tenantId: string, id: string, data: any) {
    return this.prisma.inventoryItem.update({
      where: { id },
      data: {
        name: data.name,
        sku: data.sku,
        category: data.category,
        description: data.description,
        minStock: data.minStock,
        unitPrice: data.unitPrice,
        supplier: data.supplier,
        location: data.location,
      },
    });
  }

  async deleteItem(tenantId: string, id: string) {
    return this.prisma.inventoryItem.delete({ where: { id } });
  }

  async stockIn(tenantId: string, itemId: string, data: { quantity: number; notes?: string }, user: any) {
    const item = await this.prisma.inventoryItem.findFirst({ where: { id: itemId, tenantId } });
    if (!item) throw new NotFoundException('Item not found');

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedItem = await tx.inventoryItem.update({
        where: { id: itemId },
        data: { quantity: { increment: data.quantity } },
      });

      const transaction = await tx.stockTransaction.create({
        data: {
          tenantId,
          itemId,
          type: 'IN',
          quantity: data.quantity,
          notes: data.notes,
          performedBy: user.userId,
          performedByName: user.email,
        },
      });

      return { updatedItem, transaction };
    });

    return result;
  }

  async stockOut(tenantId: string, itemId: string, data: { quantity: number; notes?: string }, user: any) {
    const item = await this.prisma.inventoryItem.findFirst({ where: { id: itemId, tenantId } });
    if (!item) throw new NotFoundException('Item not found');
    if (item.quantity < data.quantity) throw new ConflictException(`Only ${item.quantity} in stock`);

    const result = await this.prisma.$transaction(async (tx) => {
      const updatedItem = await tx.inventoryItem.update({
        where: { id: itemId },
        data: { quantity: { decrement: data.quantity } },
      });

      const transaction = await tx.stockTransaction.create({
        data: {
          tenantId,
          itemId,
          type: 'OUT',
          quantity: data.quantity,
          notes: data.notes,
          performedBy: user.userId,
          performedByName: user.email,
        },
      });

      return { updatedItem, transaction };
    });

    return result;
  }

  async getStats(tenantId: string) {
    const items = await this.prisma.inventoryItem.findMany({ where: { tenantId } });
    const totalItems = items.length;
    const totalQuantity = items.reduce((sum, i) => sum + i.quantity, 0);
    const totalValue = items.reduce((sum, i) => sum + i.quantity * i.unitPrice, 0);
    const lowStockCount = items.filter((i) => i.quantity <= i.minStock && i.quantity > 0).length;
    const outOfStockCount = items.filter((i) => i.quantity === 0).length;

    return { totalItems, totalQuantity, totalValue, lowStockCount, outOfStockCount };
  }
}
