import express from 'express';
import http from 'http';
import { Server } from 'socket.io';
import cors from 'cors';

const app = express();
app.use(cors());
app.use(express.json());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "*", // Permitir cualquier origen (para desarrollo con Docker)
    methods: ["GET", "POST"]
  }
});

io.on('connection', (socket) => {
  console.log('Cliente conectado:', socket.id);

  socket.on('update-location', (data) => {
    console.log('Ubicación actualizada:', data);
    io.emit('location-updated', data);
  });

  socket.on('disconnect', () => {
    console.log('Cliente desconectado:', socket.id);
  });
});

const PORT = 3001;
// Escuchar en todas las interfaces (importante para Docker)
server.listen(PORT, '0.0.0.0', () => {
  console.log(`Servidor Socket.io corriendo en http://0.0.0.0:${PORT}`);
});