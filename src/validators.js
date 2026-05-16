const Joi = require('joi');

const credentialsSchema = Joi.object({
  email: Joi.string().trim().lowercase().email({ minDomainSegments: 2 }).max(254).required(),
  password: Joi.string().min(8).max(128).required(),
});

const noteCreateSchema = Joi.object({
  title: Joi.string().trim().min(1).max(255).required(),
  content: Joi.string().allow('').max(50_000).default(''),
});

const noteUpdateSchema = Joi.object({
  title: Joi.string().trim().min(1).max(255).required(),
  content: Joi.string().allow('').max(50_000).required(),
});

const shareSchema = Joi.object({
  share_with_email: Joi.string().trim().lowercase().email().max(254).required(),
});

const flagSchema = Joi.object({
  value: Joi.boolean().required(),
});

const uuidSchema = Joi.string().uuid({ version: ['uuidv4'] });

function validate(schema, data) {
  const { error, value } = schema.validate(data, {
    abortEarly: false,
    stripUnknown: true,
    convert: true,
  });
  if (error) {
    const err = new Error(error.details.map((d) => d.message).join('; '));
    err.status = 400;
    err.code = 'VALIDATION_ERROR';
    throw err;
  }
  return value;
}

module.exports = {
  credentialsSchema,
  noteCreateSchema,
  noteUpdateSchema,
  shareSchema,
  flagSchema,
  uuidSchema,
  validate,
};
