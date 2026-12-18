require('dotenv').config();
const http = require('http');
const { Server } = require('socket.io');
const app = require('./app');
const prisma = require('./config/db');
const { connect: connectRedis, disconnect: disconnectRedis } = require('./config/redis');
const { initializeSocket } = require('./socket');
const { clientOrigins } = require('./config/cors');

const PORT = process.env.PORT || 5001;

const server = http.createServer(app);

// Socket.IO CORS: reuse the same allowed origins as the Express app.
const io = new Server(server, {
  cors: {
    origin: clientOrigins(),
    methods: ['GET', 'POST'],
  },
});

initializeSocket(io);

const shutdown = async (signal) => {
  console.log(`\n${signal} received — shutting down gracefully`);
  server.close(async () => {
    await prisma.$disconnect();
    await disconnectRedis();
    console.log('Server closed');
    process.exit(0);
  });
};

process.on('SIGINT', () => shutdown('SIGINT'));
process.on('SIGTERM', () => shutdown('SIGTERM'));

const start = async () => {
  try {
    await connectRedis();
    await prisma.$connect();
    console.log('Database connected');

    server.listen(PORT, () => {
      console.log(`Server running on port ${PORT} [${process.env.NODE_ENV || 'development'}]`);
    });
  } catch (err) {
    console.error('Failed to start server:', err);
    process.exit(1);
  }
};

start();
