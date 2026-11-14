import { WebSocketGateway, WebSocketServer, SubscribeMessage, MessageBody, ConnectedSocket } from '@nestjs/websockets';
import { Server, Socket } from 'socket.io';
import { PrismaService } from '../prisma/prisma.service';

@WebSocketGateway({
  cors: { origin: '*', credentials: true },
  namespace: '/chat',
})
export class ChatGateway {
  @WebSocketServer()
  server: Server;

  constructor(private prisma: PrismaService) {}

  @SubscribeMessage('join_ticket')
  async handleJoin(@ConnectedSocket() client: Socket, @MessageBody() data: { ticketId: string; userId: string; userName: string }) {
    client.join(`ticket_${data.ticketId}`);
    
    // Get previous messages
    const messages = await this.prisma.chatMessage.findMany({
      where: { ticketId: data.ticketId },
      orderBy: { createdAt: 'asc' },
    });

    client.emit('chat_history', messages);

    // Notify others
    client.to(`ticket_${data.ticketId}`).emit('user_joined', {
      userId: data.userId,
      userName: data.userName,
    });
  }

  @SubscribeMessage('send_message')
  async handleMessage(@ConnectedSocket() client: Socket, @MessageBody() data: { ticketId: string; senderId: string; senderName: string; message: string }) {
    // Save to DB
    const saved = await this.prisma.chatMessage.create({
      data: {
        ticketId: data.ticketId,
        senderId: data.senderId,
        senderName: data.senderName,
        message: data.message,
      },
    });

    // Broadcast to room
    this.server.to(`ticket_${data.ticketId}`).emit('new_message', saved);

    return saved;
  }

  @SubscribeMessage('typing')
  handleTyping(@ConnectedSocket() client: Socket, @MessageBody() data: { ticketId: string; userName: string }) {
    client.to(`ticket_${data.ticketId}`).emit('user_typing', { userName: data.userName });
  }

  @SubscribeMessage('stop_typing')
  handleStopTyping(@ConnectedSocket() client: Socket, @MessageBody() data: { ticketId: string }) {
    client.to(`ticket_${data.ticketId}`).emit('user_stop_typing');
  }

  @SubscribeMessage('mark_read')
  async handleMarkRead(@ConnectedSocket() client: Socket, @MessageBody() data: { ticketId: string }) {
    await this.prisma.chatMessage.updateMany({
      where: { ticketId: data.ticketId, isRead: false },
      data: { isRead: true },
    });

    client.to(`ticket_${data.ticketId}`).emit('messages_read', { ticketId: data.ticketId });
  }

  @SubscribeMessage('leave_ticket')
  handleLeave(@ConnectedSocket() client: Socket, @MessageBody() data: { ticketId: string }) {
    client.leave(`ticket_${data.ticketId}`);
  }
}
