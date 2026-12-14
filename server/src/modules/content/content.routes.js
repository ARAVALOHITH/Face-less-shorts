import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import briefRoutes from '../briefs/brief.routes.js';
import scriptRoutes from '../scripts/script.routes.js';
import * as contentController from './content.controller.js';
import {
  contentIdParamSchema,
  createContentSchema,
  listContentSchema,
  updateContentSchema,
} from './content.validation.js';

const router = Router();

router.use(authenticate);

router.get('/summary', contentController.getSummary);
router.get('/', validate(listContentSchema), contentController.listContent);
router.post('/', validate(createContentSchema), contentController.createContent);
router.get('/:id', validate(contentIdParamSchema), contentController.getContentById);
router.patch('/:id', validate(updateContentSchema), contentController.updateContent);
router.delete('/:id', validate(contentIdParamSchema), contentController.deleteContent);
router.use('/:id/brief', briefRoutes);
router.use('/:id/scripts', scriptRoutes);

export default router;
