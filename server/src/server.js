import express from "express";
import cors from "cors";
import dotenv from "dotenv";
import prisma from "./lib/prisma.js";
import businessRoutes from "./routes/businessRoutes.js";
import postRoutes from "./routes/postRoutes.js";

dotenv.config();

const app = express();

const PORT = process.env.PORT || 4000;

// Middleware
app.use(cors());
app.use(express.json());

// Health check
app.get("/api/health", (req, res) => {
  res.status(200).json({
    success: true,
    message: "Msanii Wangu API is running!",
  });
});

// Database Health
app.get("/api/db-health", async (req, res) => {
  try {
    await prisma.$queryRaw`SELECT 1`;

    res.status(200).json({
      success: true,
      message: "Database connected successfully!",
    });
  } catch (error) {
    console.error("Database connection failed:", error);

    res.status(500).json({
      success: false,
      message: "Database connection failed.",
    });
  }
});

// Business Routes
app.use("/api/business", businessRoutes);
app.use("/api/posts", postRoutes)

// Start server
app.listen(PORT, () => {
  console.log(`Msanii Wangu API running on port ${PORT}`);
});
