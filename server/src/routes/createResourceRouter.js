const express = require('express');
const mongoose = require('mongoose');
const { requireAuth } = require('../middleware/auth');

/**
 * Creates a user-scoped CRUD router for a Mongoose model.
 * @param {mongoose.Model} Model
 * @param {(body: object, req: express.Request) => Promise<{ data?: object, error?: string }> | { data?: object, error?: string }} parseBody
 * @param {{ populate?: { path: string, select: string }, beforeList?: (req: express.Request) => Promise<void>, beforeDelete?: (id: string, req: express.Request) => Promise<{ error?: string, status?: number } | void>, sort?: Record<string, 1 | -1> }} [options]
 */
function createResourceRouter(Model, parseBody, options = {}) {
  const router = express.Router();
  router.use(requireAuth);

  const sortOrder = options.sort || { createdAt: -1 };

  router.get('/', async (req, res, next) => {
    try {
      if (options.beforeList) {
        await options.beforeList(req);
      }
      let query = Model.find({ userId: req.user._id }).sort(sortOrder);
      if (options.populate) {
        query = query.populate(options.populate);
      }
      const items = await query.lean();
      res.json({ items });
    } catch (error) {
      next(error);
    }
  });

  router.post('/', async (req, res, next) => {
    try {
      const parsed = await parseBody(req.body || {}, req);
      if (parsed.error) {
        return res.status(400).json({ error: parsed.error });
      }

      const created = await Model.create({
        ...parsed.data,
        userId: req.user._id,
      });

      const item = options.populate
        ? await Model.findById(created._id).populate(options.populate).lean()
        : created.toObject();

      return res.status(201).json({ item });
    } catch (error) {
      return next(error);
    }
  });

  router.put('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid record ID' });
      }

      const existing = await Model.findOne({
        _id: id,
        userId: req.user._id,
      }).lean();
      if (!existing) {
        return res.status(404).json({ error: 'Record not found' });
      }

      const parsed = await parseBody(req.body || {}, req, existing);
      if (parsed.error) {
        return res.status(400).json({ error: parsed.error });
      }

      let query = Model.findOneAndUpdate(
        { _id: id, userId: req.user._id },
        parsed.data,
        { new: true, runValidators: true }
      );
      if (options.populate) {
        query = query.populate(options.populate);
      }
      const updated = await query.lean();

      if (!updated) {
        return res.status(404).json({ error: 'Record not found' });
      }

      return res.json({ item: updated });
    } catch (error) {
      return next(error);
    }
  });

  router.delete('/:id', async (req, res, next) => {
    try {
      const { id } = req.params;
      if (!mongoose.Types.ObjectId.isValid(id)) {
        return res.status(400).json({ error: 'Invalid record ID' });
      }

      if (options.beforeDelete) {
        const check = await options.beforeDelete(id, req);
        if (check && check.error) {
          return res.status(check.status || 400).json({ error: check.error });
        }
      }

      const deleted = await Model.findOneAndDelete({
        _id: id,
        userId: req.user._id,
      });

      if (!deleted) {
        return res.status(404).json({ error: 'Record not found' });
      }

      return res.json({ deletedId: id });
    } catch (error) {
      return next(error);
    }
  });

  return router;
}

module.exports = createResourceRouter;
