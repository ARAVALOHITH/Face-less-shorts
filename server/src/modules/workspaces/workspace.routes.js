import { Router } from 'express';
import { authenticate, requireRole } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import * as workspaceController from './workspace.controller.js';
import { updateWorkspaceSchema } from './workspace.validation.js';

const router = Router();

router.use(authenticate);

router.patch(
  '/current',
  requireRole('owner', 'admin'),
  validate(updateWorkspaceSchema),
  workspaceController.updateCurrentWorkspace
);

export default router;
