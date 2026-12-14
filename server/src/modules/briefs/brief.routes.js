import { Router } from 'express';
import { validate } from '../../middleware/validate.js';
import * as briefController from './brief.controller.js';
import { briefParamSchema, upsertBriefSchema } from './brief.validation.js';

const router = Router({ mergeParams: true });

router.get('/', validate(briefParamSchema), briefController.getBrief);
router.put('/', validate(upsertBriefSchema), briefController.upsertBrief);

export default router;
