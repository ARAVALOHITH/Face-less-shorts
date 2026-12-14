import { Router } from 'express';
import { authenticate } from '../../middleware/authenticate.js';
import { validate } from '../../middleware/validate.js';
import * as categoryController from './category.controller.js';
import {
  categoryIdParamSchema,
  createCategorySchema,
  listCategoriesSchema,
  updateCategorySchema,
} from './category.validation.js';

const router = Router();

router.use(authenticate);

router.get('/', validate(listCategoriesSchema), categoryController.listCategories);
router.post('/', validate(createCategorySchema), categoryController.createCategory);
router.patch('/:id', validate(updateCategorySchema), categoryController.updateCategory);
router.delete(
  '/:id',
  validate(categoryIdParamSchema),
  categoryController.deactivateCategory
);

export default router;
