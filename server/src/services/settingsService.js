import Settings from '../models/Settings.js';

const allowedFields = [
  'shopName', 'logoUrl', 'gstNumber', 'panNumber', 'businessRegistrationNumber',
  'businessType', 'province', 'district', 'municipality', 'wardNumber', 'vatRegistered',
  'invoicePrefix', 'taxPercentDefault', 'currency', 'printerType', 'address', 'phone',
];

export const getSettings = async (shopId) => {
  let settings = await Settings.findOne({ shop: shopId });
  if (!settings) settings = await Settings.create({ shop: shopId });
  return settings;
};

export const updateSettings = async (shopId, data) => {
  let settings = await Settings.findOne({ shop: shopId });
  if (!settings) settings = await Settings.create({ shop: shopId });
  for (const key of allowedFields) {
    if (Object.prototype.hasOwnProperty.call(data, key)) settings.set(key, data[key]);
  }
  await settings.save();
  return settings;
};
