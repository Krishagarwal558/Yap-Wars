import mongoose from "mongoose";
import { env } from "./env.js";

export async function connectDatabase(logger = console) {
  mongoose.set("strictQuery", true);

  try {
    await mongoose.connect(env.mongodbUri, {
      serverSelectionTimeoutMS: 10_000
    });
  } catch (error) {
    if (error.name === "MongooseServerSelectionError") {
      logger.error("\nMongoDB connection failed.");
      logger.error(`Tried: ${env.mongodbUri}`);
      logger.error("If you are using local MongoDB, start it first.");
      logger.error("Docker option: docker compose up -d");
      logger.error("Windows service option: Start-Service MongoDB\n");
    }

    throw error;
  }

  logger.info("Connected to MongoDB.");
}
