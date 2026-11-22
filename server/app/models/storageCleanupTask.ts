import { model, Schema } from "mongoose";

const StorageCleanupTaskSchema = new Schema(
  {
    ownerId: { type: String, required: true },
    bucket: { type: String, required: true },
    objectKey: { type: String, required: true },
    attempts: { type: Number, default: 0 },
    lastError: { type: String },
  },
  { timestamps: true },
);

StorageCleanupTaskSchema.index(
  { ownerId: 1, bucket: 1, objectKey: 1 },
  { unique: true },
);
StorageCleanupTaskSchema.index({ updatedAt: 1 });

export const StorageCleanupTask = model(
  "FileObjectCleanupTask",
  StorageCleanupTaskSchema,
);
