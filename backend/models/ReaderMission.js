import mongoose from "mongoose";

const readerMissionSchema = new mongoose.Schema(
  {
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "User",
      required: true,
      index: true,
    },
    periodStart: { type: Date, required: true },
    periodEnd: { type: Date, required: true },
    activitiesCount: { type: Number, default: 0 },
    targetMin: { type: Number, default: 10 },
    targetMax: { type: Number, default: 100 },
    completed: { type: Boolean, default: false },
    rewardClaimed: { type: Boolean, default: false },
  },
  { timestamps: true }
);

readerMissionSchema.index({ user: 1, periodStart: 1, periodEnd: 1 }, { unique: true });

export default mongoose.model("ReaderMission", readerMissionSchema);
