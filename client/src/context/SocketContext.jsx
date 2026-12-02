/**
 * @file client/src/context/SocketContext.jsx
 * @description Real-time Socket.io client context connecting authenticated
 * users to role-specific backend rooms and surfacing instant RED emergency
 * alerts to coordinators.
 */

import { createContext, useContext, useEffect, useState } from 'react';
import { io } from 'socket.io-client';
import { useAuth } from './AuthContext';
import { useToast } from './ToastContext';
import { playRedAlertSound } from '../utils/soundAlert';
import { formatIncidentType } from '../utils/constants';

const SocketContext = createContext({ socket: null, connected: false });

/**
 * Provide a live authenticated Socket.io client to child components.
 *
 * @param {{ children: React.ReactNode }} props - Component props.
 * @returns {JSX.Element} SocketContext provider.
 */
export function SocketProvider({ children }) {
  const { user } = useAuth();
  const { addToast } = useToast();
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);

  useEffect(() => {
    const token = localStorage.getItem('osny_token');
    if (!user || !token) {
      setSocket((prev) => {
        if (prev) prev.disconnect();
        return null;
      });
      setConnected(false);
      return;
    }

    const socketInstance = io('/', {
      auth: { token },
      transports: ['websocket', 'polling'],
    });

    socketInstance.on('connect', () => setConnected(true));
    socketInstance.on('disconnect', () => setConnected(false));

    socketInstance.on('incident:red_alert', (incident) => {
      playRedAlertSound();
      addToast(
        `CRITICAL RED ALERT: ${formatIncidentType(incident.type)} in ${
          incident.location?.area || 'NYC'
        } (${incident.location?.address || ''})`,
        'error',
        8000
      );
    });

    setSocket(socketInstance);

    return () => {
      socketInstance.disconnect();
      setConnected(false);
    };
  }, [user, addToast]);

  return (
    <SocketContext.Provider value={{ socket, connected }}>
      {children}
    </SocketContext.Provider>
  );
}

/**
 * Access the current Socket.io instance and connection state.
 *
 * @returns {{ socket: import('socket.io-client').Socket | null, connected: boolean }}
 */
export function useSocket() {
  return useContext(SocketContext);
}
