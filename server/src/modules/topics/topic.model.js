import mongoose from 'mongoose';
import { TOPIC_SOURCE_TYPES, TOPIC_STATUSES } from './topic.transitions.js';

const topicSchema = new mongoose.Schema(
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
    createdBy: {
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
    angle: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
    sourceType: {
      type: String,
      enum: TOPIC_SOURCE_TYPES,
      default: 'manual',
    },
    sourceUrl: {
      type: String,
      trim: true,
      maxlength: 500,
      default: '',
    },
    trendScore: {
      type: Number,
      min: 0,
      max: 100,
      default: 50,
    },
    keywords: {
      type: [String],
      default: [],
    },
    status: {
      type: String,
      enum: TOPIC_STATUSES,
      default: 'discovered',
    },
    convertedContentId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Content',
      default: null,
    },
    convertedAt: {
      type: Date,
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

topicSchema.index({ workspaceId: 1, isDeleted: 1, status: 1, trendScore: -1 });
topicSchema.index({ workspaceId: 1, isDeleted: 1, categoryId: 1, createdAt: -1 });
topicSchema.index({ workspaceId: 1, isDeleted: 1, updatedAt: -1 });

export const Topic = mongoose.model('Topic', topicSchema);
