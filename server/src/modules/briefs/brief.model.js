import mongoose from 'mongoose';

export const BRIEF_TONES = [
  'educational',
  'storytelling',
  'analytical',
  'conversational',
];

const sourceSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 160,
    },
    url: {
      type: String,
      required: true,
      trim: true,
      maxlength: 500,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
  },
  { _id: false }
);

const briefSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    contentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Content',
      required: true,
    },
    updatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    hook: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    targetAudience: {
      type: String,
      trim: true,
      maxlength: 200,
      default: '',
    },
    coreTakeaway: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    keyPoints: {
      type: [String],
      default: [],
    },
    researchNotes: {
      type: String,
      trim: true,
      maxlength: 8000,
      default: '',
    },
    sources: {
      type: [sourceSchema],
      default: [],
    },
    targetDurationSec: {
      type: Number,
      min: 15,
      max: 300,
      default: 60,
    },
    tone: {
      type: String,
      enum: BRIEF_TONES,
      default: 'educational',
    },
    isReviewed: {
      type: Boolean,
      default: false,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

briefSchema.index({ workspaceId: 1, contentId: 1 }, { unique: true });

export const ContentBrief = mongoose.model('ContentBrief', briefSchema);
