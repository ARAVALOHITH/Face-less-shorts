import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import * as scriptController from './script.controller.js';
import {
  contentScriptParamSchema,
  createScriptVersionSchema,
  scriptVersionParamSchema,
} from './script.validation.js';

const router = Router({ mergeParams: true });

router.get('/', validate(contentScriptParamSchema), scriptController.listScriptVersions);
router.post('/', validate(createScriptVersionSchema), scriptController.createScriptVersion);
router.get(
  '/active/export',
  validate(contentScriptParamSchema),
  scriptController.exportActiveScript
);
router.get('/:versionId', validate(scriptVersionParamSchema), scriptController.getScriptVersion);
router.patch(
  '/:versionId/activate',
  validate(scriptVersionParamSchema),
  scriptController.activateScriptVersion
);
router.post(
  '/:versionId/restore',
  validate(scriptVersionParamSchema),
  scriptController.restoreScriptVersion
);

export default router;
