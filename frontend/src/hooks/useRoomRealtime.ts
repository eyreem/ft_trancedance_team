import { useEffect, useState } from 'react';
import { io } from 'socket.io-client';

export function useRoomRealtime(roomId: string, onChange: () => void, onDenied?: () => void) {
  const [connectedRoom, setConnectedRoom] = useState<string>();

  useEffect(() => {
    if (!roomId) return;
    const socket = io({ withCredentials: true, autoConnect: false });

    socket.on('campus.sync', () => {
      socket.timeout(5000).emit('room.watch', roomId, (error: Error | null, result?: { ok: boolean }) => {
        if (!socket.connected) return;
        if (!error && result?.ok) setConnectedRoom(roomId);
        onChange();
      });
    });
    socket.on('availability.changed', onChange);
    socket.on('booking.changed', onChange);
    socket.on('account.changed', () => onDenied?.());
    socket.on('disconnect', (reason) => {
      setConnectedRoom(undefined);
      if (reason === 'io server disconnect') onDenied?.();
      onChange();
    });
    socket.on('connect_error', (error) => {
      setConnectedRoom(undefined);
      if (error.message === 'UNAUTHENTICATED') onDenied?.();
    });

    function online() {
      socket.connect();
      onChange();
    }
    function offline() {
      socket.disconnect();
    }
    window.addEventListener('online', online);
    window.addEventListener('offline', offline);
    socket.connect();
    return () => {
      window.removeEventListener('online', online);
      window.removeEventListener('offline', offline);
      socket.removeAllListeners();
      socket.disconnect();
    };
  }, [roomId, onChange, onDenied]);

  return Boolean(roomId) && connectedRoom === roomId;
}
