import mongoose from 'mongoose';

export const ASPECT_RATIOS = ['9:16', '16:9', '1:1'];

const categorySchema = new mongoose.Schema(
  {
    workspaceId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Workspace',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      minlength: 2,
      maxlength: 50,
    },
    slug: {
      type: String,
      required: true,
      trim: true,
      lowercase: true,
    },
    description: {
      type: String,
      trim: true,
      maxlength: 240,
      default: '',
    },
    color: {
      type: String,
      trim: true,
      default: '#4f46e5',
    },
    defaultAspectRatio: {
      type: String,
      enum: ASPECT_RATIOS,
      default: '9:16',
    },
    isActive: {
      type: Boolean,
      default: true,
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

categorySchema.index({ workspaceId: 1, slug: 1 }, { unique: true });
categorySchema.index({ workspaceId: 1, isActive: 1, name: 1 });

export const Category = mongoose.model('Category', categorySchema);
