'use client';
import { useEffect, useRef, useState } from 'react';
import { io, Socket } from 'socket.io-client';

interface ChatProps {
  ticketId: string;
  userId: string;
  userName: string;
}

export default function LiveChat({ ticketId, userId, userName }: ChatProps) {
  const [messages, setMessages] = useState<any[]>([]);
  const [newMessage, setNewMessage] = useState('');
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [isConnected, setIsConnected] = useState(false);
  const socketRef = useRef<Socket | null>(null);
  const messagesEndRef = useRef<HTMLDivElement>(null);
  const typingTimeoutRef = useRef<any>(null);

  useEffect(() => {
    const apiUrl = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:3000';
    const socket = io(apiUrl + '/chat', {
      transports: ['websocket', 'polling'],
      withCredentials: true,
    });

    socketRef.current = socket;

    socket.on('connect', () => {
      setIsConnected(true);
      socket.emit('join_ticket', { ticketId, userId, userName });
    });

    socket.on('chat_history', (history: any[]) => {
      setMessages(history);
    });

    socket.on('new_message', (msg: any) => {
      setMessages((prev) => [...prev, msg]);
      // Auto mark as read
      socket.emit('mark_read', { ticketId });
    });

    socket.on('user_joined', (data: any) => {
      // Optional: show join notification
    });

    socket.on('user_typing', (data: { userName: string }) => {
      setTypingUsers((prev) => prev.includes(data.userName) ? prev : [...prev, data.userName]);
    });

    socket.on('user_stop_typing', () => {
      setTypingUsers([]);
    });

    socket.on('messages_read', () => {
      // Reload messages
    });

    socket.on('disconnect', () => {
      setIsConnected(false);
    });

    return () => {
      socket.emit('leave_ticket', { ticketId });
      socket.disconnect();
    };
  }, [ticketId, userId, userName]);

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages]);

  const sendMessage = () => {
    if (!newMessage.trim() || !socketRef.current) return;
    socketRef.current.emit('send_message', {
      ticketId,
      senderId: userId,
      senderName: userName,
      message: newMessage,
    });
    setNewMessage('');
    socketRef.current.emit('stop_typing', { ticketId });
  };

  const handleTyping = (e: React.ChangeEvent<HTMLInputElement>) => {
    setNewMessage(e.target.value);
    if (socketRef.current) {
      socketRef.current.emit('typing', { ticketId, userName });
      if (typingTimeoutRef.current) clearTimeout(typingTimeoutRef.current);
      typingTimeoutRef.current = setTimeout(() => {
        socketRef.current?.emit('stop_typing', { ticketId });
      }, 2000);
    }
  };

  return (
    <div className="flex flex-col h-full bg-slate-900 rounded-lg">
      {/* Header */}
      <div className="flex items-center justify-between p-3 border-b border-slate-700">
        <div className="flex items-center gap-2">
          <h4 className="font-semibold text-white">💬 Live Chat</h4>
          <span className={`w-2 h-2 rounded-full ${isConnected ? 'bg-green-500' : 'bg-red-500'}`}></span>
        </div>
        <span className="text-xs text-slate-400">{messages.length} messages</span>
      </div>

      {/* Messages */}
      <div className="flex-1 overflow-y-auto p-3 space-y-3 min-h-[300px] max-h-[400px]">
        {messages.length === 0 ? (
          <p className="text-slate-500 text-sm text-center py-8">No messages yet. Start the conversation!</p>
        ) : (
          messages.map((msg) => {
            const isOwn = msg.senderId === userId;
            return (
              <div key={msg.id} className={`flex ${isOwn ? 'justify-end' : 'justify-start'}`}>
                <div className={`max-w-[75%] rounded-lg p-3 ${isOwn ? 'bg-blue-600 text-white' : 'bg-slate-800 text-slate-200'}`}>
                  {!isOwn && <p className="text-xs font-semibold text-blue-400 mb-1">{msg.senderName}</p>}
                  <p className="text-sm whitespace-pre-wrap">{msg.message}</p>
                  <div className="flex items-center gap-1 mt-1">
                    <p className={`text-xs ${isOwn ? 'text-blue-200' : 'text-slate-500'}`}>
                      {new Date(msg.createdAt).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}
                    </p>
                    {isOwn && <span className={`text-xs ${msg.isRead ? 'text-blue-200' : 'text-blue-300'}`}>{msg.isRead ? '✓✓' : '✓'}</span>}
                  </div>
                </div>
              </div>
            );
          })
        )}
        {typingUsers.length > 0 && (
          <div className="text-xs text-slate-400 italic">
            {typingUsers.join(', ')} {typingUsers.length === 1 ? 'is' : 'are'} typing...
          </div>
        )}
        <div ref={messagesEndRef} />
      </div>

      {/* Input */}
      <div className="border-t border-slate-700 p-3">
        <div className="flex gap-2">
          <input
            type="text"
            value={newMessage}
            onChange={handleTyping}
            onKeyPress={(e) => e.key === 'Enter' && sendMessage()}
            placeholder={isConnected ? 'Type your message...' : 'Connecting...'}
            disabled={!isConnected}
            className="flex-1 px-4 py-2 bg-slate-800 border border-slate-700 rounded-lg text-white text-sm disabled:opacity-50"
          />
          <button
            onClick={sendMessage}
            disabled={!isConnected || !newMessage.trim()}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 rounded-lg font-semibold text-sm disabled:opacity-50"
          >
            Send
          </button>
        </div>
      </div>
    </div>
  );
}


