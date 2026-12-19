const { User } = require('../models');

exports.zoneIdsFor = async (user) => {
  if (user.role === 'ADMIN') return null;
  const u = await User.findById(user.id).lean();
  return (u && u.zoneIds) || [];
};

exports.zoneFilter = (ids) => (ids ? { zoneId: { $in: ids } } : {});