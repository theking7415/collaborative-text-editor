import { useEffect, useState } from 'react';
import { useSelector } from 'react-redux';
import { io } from 'socket.io-client';

function SocketTest({ documentId }) {
  const [logs, setLogs] = useState([]);
  const [socket, setSocket] = useState(null);
  const [connected, setConnected] = useState(false);
  const { token } = useSelector((state) => state.auth);

  const addLog = (message, type = 'info') => {
    const timestamp = new Date().toLocaleTimeString();
    setLogs(prev => [...prev, { timestamp, message, type }]);
    console.log(`[${timestamp}] ${message}`);
  };

  useEffect(() => {
    addLog('Creating Socket.IO connection...', 'info');

    const newSocket = io('http://localhost:3003', {
      autoConnect: false,
      reconnection: true,
      reconnectionDelay: 1000,
      reconnectionAttempts: 5,
      transports: ['websocket', 'polling'], // Try both transports
    });

    // Set up all event listeners BEFORE connecting
    newSocket.on('connect', () => {
      addLog(`Connected! Socket ID: ${newSocket.id}`, 'success');
      setConnected(true);
    });

    newSocket.on('disconnect', (reason) => {
      addLog(`Disconnected: ${reason}`, 'error');
      setConnected(false);
    });

    newSocket.on('connect_error', (error) => {
      addLog(`Connection error: ${error.message}`, 'error');
    });

    newSocket.on('joined', (data) => {
      addLog(`JOINED event received! Data: ${JSON.stringify(data).substring(0, 100)}`, 'success');
    });

    newSocket.on('error', (error) => {
      addLog(`Error event: ${error.message}`, 'error');
    });

    newSocket.on('presence', (data) => {
      addLog(`Presence event: ${JSON.stringify(data)}`, 'info');
    });

    setSocket(newSocket);

    // Connect after setting up listeners
    addLog('Connecting socket...', 'info');
    newSocket.connect();

    return () => {
      addLog('Cleaning up socket connection', 'info');
      newSocket.disconnect();
    };
  }, []);

  const handleJoin = () => {
    if (!socket || !socket.connected) {
      addLog('Socket not connected!', 'error');
      return;
    }

    addLog(`Emitting join event for document: ${documentId}`, 'info');
    socket.emit('join', { documentId, token });
    addLog('Join event emitted, waiting for response...', 'info');
  };

  const handleLeave = () => {
    if (!socket) return;
    addLog('Emitting leave event', 'info');
    socket.emit('leave', { documentId });
  };

  return (
    <div style={{ padding: '20px', fontFamily: 'monospace' }}>
      <h2>Socket.IO Connection Test</h2>

      <div style={{ marginBottom: '20px' }}>
        <p><strong>Status:</strong> {connected ? '🟢 Connected' : '🔴 Disconnected'}</p>
        <p><strong>Socket ID:</strong> {socket?.id || 'None'}</p>
        <p><strong>Document ID:</strong> {documentId}</p>
      </div>

      <div style={{ marginBottom: '20px' }}>
        <button
          onClick={handleJoin}
          disabled={!connected}
          style={{
            padding: '10px 20px',
            marginRight: '10px',
            background: connected ? '#28a745' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: connected ? 'pointer' : 'not-allowed',
          }}
        >
          Join Document
        </button>
        <button
          onClick={handleLeave}
          disabled={!connected}
          style={{
            padding: '10px 20px',
            background: connected ? '#dc3545' : '#ccc',
            color: 'white',
            border: 'none',
            borderRadius: '4px',
            cursor: connected ? 'pointer' : 'not-allowed',
          }}
        >
          Leave Document
        </button>
      </div>

      <div style={{
        background: '#000',
        color: '#0f0',
        padding: '10px',
        height: '400px',
        overflowY: 'auto',
        borderRadius: '4px',
      }}>
        <h3 style={{ color: '#fff', marginTop: 0 }}>Event Log:</h3>
        {logs.map((log, i) => (
          <div
            key={i}
            style={{
              color: log.type === 'error' ? '#f00' : log.type === 'success' ? '#0f0' : '#fff',
              marginBottom: '5px',
            }}
          >
            [{log.timestamp}] {log.message}
          </div>
        ))}
      </div>
    </div>
  );
}

export default SocketTest;
