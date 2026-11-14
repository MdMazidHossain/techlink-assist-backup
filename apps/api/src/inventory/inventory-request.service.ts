import { Injectable, NotFoundException, BadRequestException, Logger } from '@nestjs/common';
import { PrismaService } from '../prisma/prisma.service';
import { NotificationsService } from '../notifications/notifications.service';

@Injectable()
export class InventoryRequestService {
  private readonly logger = new Logger(InventoryRequestService.name);

  constructor(
    private prisma: PrismaService,
    private notifications: NotificationsService,
  ) {}

  async createRequest(tenantId: string, user: any, data: any) {
    this.logger.log(`Creating request: user=${user.email}, itemId=${data.itemId}, custom=${data.customItemName}`);
    
    let item = null;
    
    if (data.itemId) {
      item = await this.prisma.inventoryItem.findFirst({
        where: { id: data.itemId, tenantId },
      });
      if (!item) throw new NotFoundException('Item not found');
    }

    if (!data.itemId && !data.customItemName) {
      throw new BadRequestException('Either select item or enter custom item name');
    }

    const request = await this.prisma.inventoryRequest.create({
      data: {
        tenantId,
        userId: user.userId,
        userName: user.email.split('@')[0],
        userEmail: user.email,
        itemId: data.itemId || null,
        customItemName: data.customItemName || null,
        quantity: data.quantity || 1,
        reason: data.reason,
        status: 'PENDING',
      },
      include: { item: true },
    });

    // Notify all Company Admins
    try {
      const admins = await this.prisma.user.findMany({
        where: { tenantId, role: 'COMPANY_ADMIN' },
      });

      const itemName = item ? item.name : data.customItemName;

      for (const admin of admins) {
        await this.notifications.create(tenantId, admin.id, {
          type: 'SYSTEM',
          title: 'New Inventory Request',
          message: `${user.email} requested ${data.quantity}x ${itemName}`,
          link: '/company/inventory-requests',
        });
      }
    } catch (notifErr: any) {
      this.logger.warn(`Notification failed (non-critical): ${notifErr.message}`);
    }

    return request;
  }

  async getAllRequests(tenantId: string, userId?: string, role?: string) {
    const where: any = { tenantId };
    if (role === 'EMPLOYEE' || role === 'TECHNICIAN') where.userId = userId;

    return this.prisma.inventoryRequest.findMany({
      where,
      include: { item: true },
      orderBy: { createdAt: 'desc' },
    });
  }

  async approveRequest(tenantId: string, id: string, adminUserId: string) {
    this.logger.log(`Approving request: ${id} by admin ${adminUserId}`);
    
    const request = await this.prisma.inventoryRequest.findFirst({ 
      where: { id, tenantId },
      include: { item: true },
    });
    
    if (!request) {
      this.logger.error(`Request not found: ${id}`);
      throw new NotFoundException('Request not found');
    }
    
    if (request.status !== 'PENDING') {
      throw new BadRequestException(`Request already ${request.status}`);
    }

    // Update stock if item exists
    if (request.itemId && request.item) {
      const newQuantity = request.item.quantity - request.quantity;
      
      if (newQuantity < 0) {
        throw new BadRequestException(`Not enough stock. Only ${request.item.quantity} available.`);
      }

      await this.prisma.inventoryItem.update({
        where: { id: request.itemId },
        data: { quantity: newQuantity },
      });

      await this.prisma.stockTransaction.create({
        data: {
          tenantId,
          itemId: request.itemId,
          type: 'OUT',
          quantity: request.quantity,
          notes: `Approved for ${request.userEmail}`,
          performedBy: adminUserId,
          performedByName: 'Admin Approval',
        },
      });

      this.logger.log(`Stock updated: ${request.item.name} → ${newQuantity}`);
    }

    // Update request status
    const updated = await this.prisma.inventoryRequest.update({
      where: { id },
      data: { 
        status: 'APPROVED', 
        approvedById: adminUserId, 
        approvedAt: new Date() 
      },
    });

    // Notify requester (non-critical)
    try {
      await this.notifications.create(tenantId, request.userId, {
        type: 'SYSTEM',
        title: 'Inventory Request Approved',
        message: `Your request for ${request.item?.name || request.customItemName} was approved`,
        link: '/employee/inventory',
      });
    } catch (notifErr: any) {
      this.logger.warn(`Notification failed (non-critical): ${notifErr.message}`);
    }

    this.logger.log(`Request approved successfully: ${id}`);
    return updated;
  }

  async rejectRequest(tenantId: string, id: string, adminUserId: string, reason: string) {
    this.logger.log(`Rejecting request: ${id}`);
    
    const request = await this.prisma.inventoryRequest.findFirst({ where: { id, tenantId } });
    if (!request) throw new NotFoundException('Request not found');
    if (request.status !== 'PENDING') throw new BadRequestException('Request already processed');

    const updated = await this.prisma.inventoryRequest.update({
      where: { id },
      data: { 
        status: 'REJECTED', 
        approvedById: adminUserId, 
        rejectionReason: reason 
      },
    });

    try {
      await this.notifications.create(tenantId, request.userId, {
        type: 'SYSTEM',
        title: 'Inventory Request Rejected',
        message: `Your request was rejected: ${reason}`,
        link: '/employee/inventory',
      });
    } catch (notifErr: any) {
      this.logger.warn(`Notification failed (non-critical): ${notifErr.message}`);
    }

    return updated;
  }

  async fulfillRequest(tenantId: string, id: string, adminUserId: string) {
    const request = await this.prisma.inventoryRequest.findFirst({ where: { id, tenantId } });
    if (!request) throw new NotFoundException('Request not found');

    return this.prisma.inventoryRequest.update({
      where: { id },
      data: { status: 'FULFILLED' },
    });
  }
}
