import express from "express";
import cors from "cors";
import dotenv from "dotenv";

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

// Start server
app.listen(PORT, () => {
  console.log(`Msanii Wangu API running on port ${PORT}`);
});