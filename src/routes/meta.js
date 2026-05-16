const express = require('express');
const path = require('path');
const fs = require('fs');

const router = express.Router();

const openapiSpec = JSON.parse(
  fs.readFileSync(path.join(__dirname, '..', '..', 'openapi.json'), 'utf-8')
);

router.get('/openapi.json', (_req, res) => {
  res.status(200).json(openapiSpec);
});

router.get('/about', (_req, res) => {
  res.status(200).json({
    name: 'Keerti',
    email: 'keerti@gmail.com',
    'my features': {
      'Pin & Archive notes':
        'Owners can pin notes to the top of GET /notes and archive notes to hide them by default. ' +
        'Implemented as is_pinned and is_archived flags on the notes table with PATCH /notes/{id}/pin ' +
        'and PATCH /notes/{id}/archive endpoints. Chosen because it mirrors how real note apps ' +
        '(Google Keep, Apple Notes) organize content, and demonstrates clean partial-update API design.',
    },
  });
});

router.get('/', (_req, res) => {
  res.status(200).json({
    name: 'Notes App API',
    docs: '/openapi.json',
    about: '/about',
  });
});

module.exports = router;
