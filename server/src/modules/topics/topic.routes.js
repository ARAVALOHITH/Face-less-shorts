import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import * as topicController from './topic.controller.js';
import {
  createTopicSchema,
  listTopicsSchema,
  promoteTopicSchema,
  topicIdParamSchema,
  updateTopicSchema,
} from './topic.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listTopicsSchema), topicController.listTopics);
router.post('/', validate(createTopicSchema), topicController.createTopic);
router.get('/:id', validate(topicIdParamSchema), topicController.getTopicById);
router.patch('/:id', validate(updateTopicSchema), topicController.updateTopic);
router.delete('/:id', validate(topicIdParamSchema), topicController.deleteTopic);
router.post('/:id/promote', validate(promoteTopicSchema), topicController.promoteTopic);

export default router;
