import { body } from 'express-validator';

export const settingsRules = [
  body('taxPercentDefault').optional().isFloat({ min: 0, max: 100 }).withMessage('Tax percent must be between 0 and 100'),
  body('printerType').optional().isIn(['a4', 'thermal80mm']).withMessage('Invalid printer type'),
  body('currency').optional().isIn(['NPR', 'INR', 'USD', 'EUR', 'GBP']).withMessage('Unsupported currency'),
  body('vatRegistered').optional().isBoolean().withMessage('VAT registered must be true or false'),
  body('panNumber').optional({ nullable: true }).isString().isLength({ max: 30 }),
  body('businessRegistrationNumber').optional({ nullable: true }).isString().isLength({ max: 60 }),
  body('businessType').optional({ nullable: true }).isString().isLength({ max: 80 }),
  body('province').optional({ nullable: true }).isString().isLength({ max: 80 }),
  body('district').optional({ nullable: true }).isString().isLength({ max: 80 }),
  body('municipality').optional({ nullable: true }).isString().isLength({ max: 100 }),
  body('wardNumber').optional({ nullable: true }).isString().isLength({ max: 10 }),
];
