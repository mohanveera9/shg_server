const express = require('express');
const router = express.Router();
const User = require('../models/User');
const auth = require('../middleware/auth');

// Get profile
router.get('/profile', auth, async (req, res) => {
  try {
    const user = await User.findById(req.user._id)
      .populate('groups', 'name groupCode')
      .select('-__v');

    res.json({
      success: true,
      user,
    });
  } catch (error) {
    console.error('Get profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch profile.',
    });
  }
});

// Update profile
router.put('/profile', auth, async (req, res) => {
  try {
    const { name, language, profilePhotoUrl } = req.body;

    const updateData = {};
    if (name) updateData.name = name;
    if (language) updateData.language = language;
    if (profilePhotoUrl) updateData.profilePhotoUrl = profilePhotoUrl;

    const user = await User.findByIdAndUpdate(
      req.user._id,
      updateData,
      { new: true, runValidators: true }
    )
      .populate('groups', 'name groupCode')
      .select('-__v');

    res.json({
      success: true,
      user,
    });
  } catch (error) {
    console.error('Update profile error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to update profile.',
    });
  }
});

module.exports = router;

