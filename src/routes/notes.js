const express = require('express');

const { query } = require('../db');
const { authRequired } = require('../middleware/auth');
const {
  validate,
  noteCreateSchema,
  noteUpdateSchema,
  shareSchema,
  flagSchema,
  uuidSchema,
} = require('../validators');

const router = express.Router();
router.use(authRequired);

const NOTE_COLUMNS =
  'n.id, n.title, n.content, n.is_pinned, n.is_archived, n.created_at, n.updated_at';

function shapeNote(row) {
  return {
    id: row.id,
    title: row.title,
    content: row.content,
    is_pinned: row.is_pinned,
    is_archived: row.is_archived,
    created_at: row.created_at,
    updated_at: row.updated_at,
  };
}

function ensureUuid(value) {
  const { error } = uuidSchema.validate(value);
  if (error) {
    const err = new Error('Invalid note id');
    err.status = 400;
    throw err;
  }
}

// Returns rows that the user owns OR has been shared with them.
async function fetchAccessibleNote(noteId, userId) {
  const result = await query(
    `SELECT ${NOTE_COLUMNS}, n.user_id
       FROM notes n
       LEFT JOIN note_shares s
         ON s.note_id = n.id AND s.shared_with_user_id = $2
      WHERE n.id = $1 AND (n.user_id = $2 OR s.shared_with_user_id IS NOT NULL)`,
    [noteId, userId]
  );
  return result.rows[0] || null;
}

// GET /notes  -- own notes + notes shared with the user.
// Optional ?archived=true|false filter (defaults to false: hide archive).
router.get('/', async (req, res, next) => {
  try {
    const archivedParam = (req.query.archived || '').toString().toLowerCase();
    let archivedFilter = 'AND n.is_archived = FALSE';
    if (archivedParam === 'true') archivedFilter = 'AND n.is_archived = TRUE';
    else if (archivedParam === 'all') archivedFilter = '';

    const result = await query(
      `SELECT DISTINCT ${NOTE_COLUMNS}
         FROM notes n
         LEFT JOIN note_shares s ON s.note_id = n.id
        WHERE (n.user_id = $1 OR s.shared_with_user_id = $1)
          ${archivedFilter}
        ORDER BY n.is_pinned DESC, n.updated_at DESC`,
      [req.user.id]
    );

    return res.status(200).json(result.rows.map(shapeNote));
  } catch (err) {
    return next(err);
  }
});

// GET /notes/:id
router.get('/:id', async (req, res, next) => {
  try {
    ensureUuid(req.params.id);
    const note = await fetchAccessibleNote(req.params.id, req.user.id);
    if (!note) return res.status(404).json({ message: 'Note not found' });
    return res.status(200).json(shapeNote(note));
  } catch (err) {
    return next(err);
  }
});

// POST /notes
router.post('/', async (req, res, next) => {
  try {
    const { title, content } = validate(noteCreateSchema, req.body || {});
    const result = await query(
      `INSERT INTO notes (user_id, title, content)
       VALUES ($1, $2, $3)
       RETURNING ${NOTE_COLUMNS}`,
      [req.user.id, title, content]
    );
    return res.status(201).json(shapeNote(result.rows[0]));
  } catch (err) {
    return next(err);
  }
});

// PUT /notes/:id  -- only the owner can edit.
router.put('/:id', async (req, res, next) => {
  try {
    ensureUuid(req.params.id);
    const { title, content } = validate(noteUpdateSchema, req.body || {});

    const existing = await query(
      'SELECT user_id FROM notes WHERE id = $1',
      [req.params.id]
    );
    if (existing.rowCount === 0) {
      return res.status(404).json({ message: 'Note not found' });
    }
    if (existing.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You do not have permission to edit this note' });
    }

    const result = await query(
      `UPDATE notes
          SET title = $1, content = $2, updated_at = NOW()
        WHERE id = $3
        RETURNING ${NOTE_COLUMNS}`,
      [title, content, req.params.id]
    );
    return res.status(200).json(shapeNote(result.rows[0]));
  } catch (err) {
    return next(err);
  }
});

// DELETE /notes/:id  -- only the owner can delete.
router.delete('/:id', async (req, res, next) => {
  try {
    ensureUuid(req.params.id);
    const existing = await query(
      'SELECT user_id FROM notes WHERE id = $1',
      [req.params.id]
    );
    if (existing.rowCount === 0) {
      return res.status(404).json({ message: 'Note not found' });
    }
    if (existing.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'You do not have permission to delete this note' });
    }

    await query('DELETE FROM notes WHERE id = $1', [req.params.id]);
    return res.status(204).send();
  } catch (err) {
    return next(err);
  }
});

// POST /notes/:id/share  -- only owner can share.
router.post('/:id/share', async (req, res, next) => {
  try {
    ensureUuid(req.params.id);
    const { share_with_email } = validate(shareSchema, req.body || {});

    const noteRes = await query('SELECT user_id FROM notes WHERE id = $1', [req.params.id]);
    if (noteRes.rowCount === 0) {
      return res.status(404).json({ message: 'Note not found' });
    }
    if (noteRes.rows[0].user_id !== req.user.id) {
      return res.status(403).json({ message: 'Only the owner can share this note' });
    }

    const userRes = await query('SELECT id, email FROM users WHERE email = $1', [share_with_email]);
    if (userRes.rowCount === 0) {
      return res.status(404).json({ message: 'No user found with that email' });
    }
    const target = userRes.rows[0];

    if (target.id === req.user.id) {
      return res.status(400).json({ message: 'You cannot share a note with yourself' });
    }

    await query(
      `INSERT INTO note_shares (note_id, shared_with_user_id)
       VALUES ($1, $2)
       ON CONFLICT DO NOTHING`,
      [req.params.id, target.id]
    );

    return res.status(200).json({ message: `Note shared with ${target.email}` });
  } catch (err) {
    return next(err);
  }
});

// --- Custom feature: pin and archive ---

// PATCH /notes/:id/pin    body: { "value": true|false }
router.patch('/:id/pin', async (req, res, next) => {
  try {
    ensureUuid(req.params.id);
    const { value } = validate(flagSchema, req.body || {});

    const result = await query(
      `UPDATE notes
          SET is_pinned = $1, updated_at = NOW()
        WHERE id = $2 AND user_id = $3
        RETURNING ${NOTE_COLUMNS}`,
      [value, req.params.id, req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Note not found or not owned by you' });
    }
    return res.status(200).json(shapeNote(result.rows[0]));
  } catch (err) {
    return next(err);
  }
});

// PATCH /notes/:id/archive    body: { "value": true|false }
router.patch('/:id/archive', async (req, res, next) => {
  try {
    ensureUuid(req.params.id);
    const { value } = validate(flagSchema, req.body || {});

    const result = await query(
      `UPDATE notes
          SET is_archived = $1, updated_at = NOW()
        WHERE id = $2 AND user_id = $3
        RETURNING ${NOTE_COLUMNS}`,
      [value, req.params.id, req.user.id]
    );
    if (result.rowCount === 0) {
      return res.status(404).json({ message: 'Note not found or not owned by you' });
    }
    return res.status(200).json(shapeNote(result.rows[0]));
  } catch (err) {
    return next(err);
  }
});

module.exports = router;
