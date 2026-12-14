import mongoose from 'mongoose';
import {
  CONTENT_PRIORITIES,
  CONTENT_STAGES,
  CONTENT_STATUSES,
} from './content.transitions.js';

const contentSchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    categoryId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Category',
      required: true,
    },
    ownerId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    title: {
      type: String,
      required: true,
      trim: true,
      minlength: 3,
      maxlength: 160,
    },
    topicSummary: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    tags: {
      type: [String],
      default: [],
    },
    priority: {
      type: String,
      enum: CONTENT_PRIORITIES,
      default: 'medium',
    },
    stage: {
      type: String,
      enum: CONTENT_STAGES,
      default: 'idea',
    },
    status: {
      type: String,
      enum: CONTENT_STATUSES,
      default: 'draft',
    },
    estimatedCostUsd: {
      type: Number,
      min: 0,
      default: 0,
    },
    publishedAt: {
      type: Date,
      default: null,
    },
    activeScriptVersion: {
      type: Number,
      default: null,
    },
    isDeleted: {
      type: Boolean,
      default: false,
    },
    deletedAt: {
      type: Date,
      default: null,
    },
  },
  {
    timestamps: true,
    versionKey: false,
  }
);

contentSchema.index({ workspaceId: 1, isDeleted: 1, stage: 1, createdAt: -1 });
contentSchema.index({ workspaceId: 1, isDeleted: 1, categoryId: 1, status: 1 });
contentSchema.index({ workspaceId: 1, isDeleted: 1, updatedAt: -1 });
contentSchema.index({ workspaceId: 1, isDeleted: 1, publishedAt: 1 });

export const Content = mongoose.model('Content', contentSchema);
