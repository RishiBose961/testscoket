const { Server } = require("socket.io");
const axios = require("axios");
const http = require("http");
const express = require("express");
const cors = require("cors");

const app = express();
app.use(cors());

const server = http.createServer(app);
const io = new Server(server, {
  cors: {
    origin: "http://localhost:5173",
    methods: ["GET", "POST"]
  }
});

const roomTypingMap = {}; // { roomId: Set<username> }

io.on("connection", (socket) => {
  console.log("User connected:", socket.id);

  socket.on("join-room", async (roomId) => {
    socket.join(roomId);
    try {
      const res = await axios.get(`http://localhost:4000/api/messages/${roomId}`);
      socket.emit("room-messages", res.data);
    } catch (err) {
      console.error("Failed to fetch messages:", err.message);
    }
  });

  socket.on("send-message", async ({ roomId, username, text }) => {
    const message = { roomId, username, text };
    try {
      await axios.post("http://localhost:4000/api/messages", message);
    } catch (err) {
      console.error("Failed to store message:", err.message);
    }
    io.to(roomId).emit("new-message", message);
  });

  socket.on("typing", ({ roomId, username }) => {
    if (!roomTypingMap[roomId]) roomTypingMap[roomId] = new Set();
    roomTypingMap[roomId].add(username);
    io.to(roomId).emit("typing-users", Array.from(roomTypingMap[roomId]));

    setTimeout(() => {
      roomTypingMap[roomId]?.delete(username);
      io.to(roomId).emit("typing-users", Array.from(roomTypingMap[roomId]));
    }, 3000);
  });

  socket.on("disconnect", () => {
    console.log("User disconnected:", socket.id);
  });
});

server.listen(5000, () => {
  console.log("Socket server running on http://localhost:5000");
});
