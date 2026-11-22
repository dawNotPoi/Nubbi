import { model, Schema } from "mongoose";

const UploadTaskSchema = new Schema(
  {
    fileHash: { type: String, required: true },
    ownerId: { type: String, required: true },
    fileName: { type: String, required: true },
    totalSize: { type: Number, required: true },
    folderId: { type: Schema.Types.ObjectId, ref: "Folder", default: null },
    mimeType: { type: String, default: "application/octet-stream" },
    chunkSize: { type: Number, required: true },
    totalChunks: { type: Number, required: true },
    bucket: { type: String, required: true },
    objectKey: { type: String, required: true },
    s3UploadId: { type: String },
    cleanupToken: { type: String },
    mergeToken: { type: String },
    mergeLeaseExpiresAt: { type: Date },
    status: {
      type: String,
      enum: ["uploading", "merging", "completed", "failed"],
      default: "uploading",
    },
    fileId: { type: Schema.Types.ObjectId, ref: "File" },
    error: { type: String },
    expiresAt: { type: Date, required: true },
  },
  { timestamps: true },
);

UploadTaskSchema.index(
  { ownerId: 1, fileHash: 1, totalSize: 1 },
  { unique: true },
);
/** 管理同一用户的分片会话、配额预留和完成租约。 */
export const UploadTask = model(
  "UploadTask",
  UploadTaskSchema,
  "s3uploadtasks",
);
