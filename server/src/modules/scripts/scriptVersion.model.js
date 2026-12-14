import mongoose from 'mongoose';
import {
  KOKORO_VOICE_IDS,
  MUSIC_TRACKS,
  VIDEO_STYLE_IDS,
} from './script.constants.js';

const scriptLineSchema = new mongoose.Schema(
  {
    text: {
      type: String,
      required: true,
      trim: true,
      minlength: 1,
      maxlength: 400,
    },
    caps: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    gap: {
      type: Number,
      min: 0,
      max: 3,
      default: null,
    },
    break: {
      type: Boolean,
      default: false,
    },
    sceneNote: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
  },
  { _id: false }
);

const shotPlanItemSchema = new mongoose.Schema(
  {
    lineIndex: {
      type: Number,
      required: true,
      min: 0,
    },
    visualDescription: {
      type: String,
      trim: true,
      maxlength: 400,
      default: '',
    },
    cameraMove: {
      type: String,
      trim: true,
      maxlength: 120,
      default: '',
    },
    cueWord: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
    transition: {
      type: String,
      trim: true,
      maxlength: 60,
      default: '',
    },
  },
  { _id: false }
);

const scriptVersionSchema = new mongoose.Schema(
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
    versionNumber: {
      type: Number,
      required: true,
      min: 1,
    },
    styleId: {
      type: String,
      enum: VIDEO_STYLE_IDS,
      required: true,
    },
    script: {
      title: {
        type: String,
        required: true,
        trim: true,
        minlength: 3,
        maxlength: 160,
      },
      voice: {
        type: String,
        enum: KOKORO_VOICE_IDS,
        required: true,
      },
      speed: {
        type: Number,
        min: 0.5,
        max: 2.0,
        default: 1.0,
      },
      lead: {
        type: Number,
        min: 0,
        max: 5,
        default: 0.35,
      },
      outro: {
        type: Number,
        min: 0,
        max: 5,
        default: 1.0,
      },
      gap: {
        type: Number,
        min: 0,
        max: 3,
        default: 0.26,
      },
      music: {
        type: String,
        enum: MUSIC_TRACKS,
        default: 'bed',
      },
      sources: {
        type: [String],
        default: [],
      },
      lines: {
        type: [scriptLineSchema],
        required: true,
      },
    },
    shotPlan: {
      type: [shotPlanItemSchema],
      default: [],
    },
    wordCount: {
      type: Number,
      required: true,
      min: 0,
    },
    sentenceCount: {
      type: Number,
      required: true,
      min: 0,
    },
    estimatedDurationSec: {
      type: Number,
      required: true,
      min: 0,
    },
    source: {
      type: String,
      enum: ['manual', 'restore'],
      default: 'manual',
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 300,
      default: '',
    },
    isActive: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

scriptVersionSchema.index(
  { workspaceId: 1, contentId: 1, versionNumber: -1 },
  { unique: true }
);
scriptVersionSchema.index(
  { workspaceId: 1, contentId: 1 },
  { unique: true, partialFilterExpression: { isActive: true } }
);

export const ScriptVersion = mongoose.model('ScriptVersion', scriptVersionSchema);
