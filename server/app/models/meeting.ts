import mongoose from "@/lib/db";
const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
    },
    hostId: {
      type: String,
      required: true,
    },
    startTime: {
      type: Date,
      required: true,
    },
    duration: {
      type: Number,
      required: true,
    },
    password: {
      type: String,
      default: "",
    },
    passwordHash: {
      type: String,
      default: "",
    },
    endedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
  }
);

meetingSchema.index({ createdAt: -1, _id: -1 });

/** 读取旧会议时将已拒绝记录视为已结束，旧字段不进入业务对象。 */
meetingSchema.pre("init", function (record) {
  if (record.status === "rejected" && record.endedAt == null) {
    record.endedAt = record.updatedAt ?? record.createdAt ?? record._id.getTimestamp();
  }
  delete record.status;
});

export default mongoose.model("Meeting", meetingSchema, "meeting");
