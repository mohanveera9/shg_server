const express = require('express');
const router = express.Router();
const Group = require('../models/Group');
const User = require('../models/User');
const auth = require('../middleware/auth');
const { generateGroupCode } = require('../utils/helpers');

// Create group
router.post('/create', auth, async (req, res) => {
  try {
    const { name, village, block, district, foundingMembers, researchConsent } = req.body;

    if (!name) {
      return res.status(400).json({
        success: false,
        message: 'Group name is required.',
      });
    }

    // Generate unique group code
    let groupCode;
    let isUnique = false;
    while (!isUnique) {
      groupCode = generateGroupCode();
      const existing = await Group.findOne({ groupCode });
      if (!existing) {
        isUnique = true;
      }
    }

    // Create group
    const group = await Group.create({
      name,
      groupCode,
      village,
      block,
      district,
      createdBy: req.user._id,
      researchConsent: researchConsent || false,
      members: [{
        userId: req.user._id,
        role: 'PRESIDENT',
        status: 'ACTIVE',
      }],
    });

    // Add founding members if provided
    if (foundingMembers && Array.isArray(foundingMembers)) {
      for (const phone of foundingMembers) {
        const member = await User.findOne({ phone });
        if (member && member._id.toString() !== req.user._id.toString()) {
          group.members.push({
            userId: member._id,
            role: 'MEMBER',
            status: 'ACTIVE',
          });
          member.groups.push(group._id);
          await member.save();
        }
      }
    }

    // Update user's groups
    req.user.groups.push(group._id);
    await req.user.save();

    await group.save();

    // QR data
    const qrData = JSON.stringify({
      groupCode: group.groupCode,
      groupName: group.name,
    });

    res.json({
      success: true,
      group: {
        id: group._id,
        name: group.name,
        groupCode: group.groupCode,
        qrData,
        creatorRole: 'PRESIDENT',
      },
    });
  } catch (error) {
    console.error('Create group error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to create group.',
    });
  }
});

// Join group
router.post('/join', auth, async (req, res) => {
  try {
    const { groupCode } = req.body;

    if (!groupCode) {
      return res.status(400).json({
        success: false,
        message: 'Group code is required.',
      });
    }

    const group = await Group.findOne({ groupCode: groupCode.toUpperCase() });

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    // Check if user is already a member
    const isMember = group.members.some(
      m => m.userId.toString() === req.user._id.toString()
    );

    if (isMember) {
      return res.status(400).json({
        success: false,
        message: 'You are already a member of this group.',
      });
    }

    // Add user as member
    group.members.push({
      userId: req.user._id,
      role: 'MEMBER',
      status: 'ACTIVE',
    });

    await group.save();

    // Update user's groups
    if (!req.user.groups.includes(group._id)) {
      req.user.groups.push(group._id);
      await req.user.save();
    }

    res.json({
      success: true,
      group: {
        id: group._id,
        name: group.name,
        groupCode: group.groupCode,
      },
      membership: {
        role: 'MEMBER',
        status: 'ACTIVE',
      },
    });
  } catch (error) {
    console.error('Join group error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to join group.',
    });
  }
});

// Get user's groups
router.get('/my-groups', auth, async (req, res) => {
  try {
    const groups = await Group.find({
      'members.userId': req.user._id,
      'members.status': 'ACTIVE',
    })
      .populate('createdBy', 'name phone')
      .select('name groupCode village block district members createdAt');

    res.json({
      success: true,
      groups,
    });
  } catch (error) {
    console.error('Get groups error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch groups.',
    });
  }
});

// Get group details
router.get('/:groupId', auth, async (req, res) => {
  try {
    const group = await Group.findById(req.params.groupId)
      .populate('members.userId', 'name phone profilePhotoUrl')
      .populate('createdBy', 'name phone');

    if (!group) {
      return res.status(404).json({
        success: false,
        message: 'Group not found.',
      });
    }

    // Check if user is a member
    const isMember = group.members.some(
      m => m.userId._id.toString() === req.user._id.toString() && m.status === 'ACTIVE'
    );

    if (!isMember && req.user.role !== 'ADMIN' && req.user.role !== 'FIELD_OFFICER') {
      return res.status(403).json({
        success: false,
        message: 'Access denied.',
      });
    }

    res.json({
      success: true,
      group,
    });
  } catch (error) {
    console.error('Get group error:', error);
    res.status(500).json({
      success: false,
      message: 'Failed to fetch group details.',
    });
  }
});

module.exports = router;

