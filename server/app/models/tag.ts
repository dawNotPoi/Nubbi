import mongoose from "@/lib/db";
import { NOTE_TAG_COLORS } from "../../../shared/note-tag-color";

const { Schema } = mongoose;

const tagSchema = new Schema(
  {
    userId: {
      type: String,
      index: true,
    },
    name: {
      type: String,
      required: true,
    },
    color: { type: String, enum: NOTE_TAG_COLORS },
  },
  {
    timestamps: true,
  },
);

tagSchema.index({ userId: 1, name: 1 }, { unique: true });

export default mongoose.model("Tag", tagSchema);
