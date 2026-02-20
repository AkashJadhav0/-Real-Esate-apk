// ================= IMPORTS =================
const User = require('../models/User');
const Property = require('../models/Property');
const Inquiry = require('../models/Inquiry');
const Favorite = require('../models/Favorite');
const Review = require('../models/Review');
const generateToken = require('../utils/generateToken');
const { sendEmail } = require('../utils/emailService');
const {
  uploadToCloudinary,
  deleteFromCloudinary
} = require('../services/cloudinaryService');

// ================= UTILS =================
const safeValue = (value) => {
  return value === undefined || value === null ? '' : value;
};

/* =====================================================
   GET PROFILE
===================================================== */
const getProfile = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    res.json({
      success: true,
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: safeValue(user.phone),
          avatar: user.avatar,
          location: {
            city: safeValue(user.location?.city),
            state: safeValue(user.location?.state),
            country: safeValue(user.location?.country || 'India')
          },
          company: safeValue(user.company),
          licenseNumber: safeValue(user.licenseNumber),
          bio: safeValue(user.bio),
          website: safeValue(user.website),
          socialMedia: user.socialMedia || {},
          experience: user.experience || 0,
          specializations: user.specializations || [],
          isEmailVerified: user.isEmailVerified,
          isActive: user.isActive,
          profileCompletion: user.profileCompletion,
          preferences: user.preferences,
          lastLogin: user.lastLogin,
          createdAt: user.createdAt
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

/* =====================================================
   UPDATE PROFILE (WITH GEO SUPPORT)
===================================================== */
const updateProfile = async (req, res, next) => {
  try {
    const {
      name,
      phone,
      bio,
      website,
      socialMedia,
      city,
      state,
      country,
      location,
      latitude,   // ✅ ADD
      longitude   // ✅ ADD
    } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (name !== undefined) user.name = name;
    if (phone !== undefined) user.phone = phone;
    if (bio !== undefined) user.bio = bio;
    if (website !== undefined) user.website = website;
    if (socialMedia !== undefined) user.socialMedia = socialMedia;

    if (!user.location) user.location = {};
    if (location) {
      if (location.city !== undefined) user.location.city = location.city;
      if (location.state !== undefined) user.location.state = location.state;
      if (location.country !== undefined) user.location.country = location.country;
    } else {
      if (city !== undefined) user.location.city = city;
      if (state !== undefined) user.location.state = state;
      if (country !== undefined) user.location.country = country;
    }

    // 🌍 GEO LOCATION (SAFE ADD)
    if (latitude !== undefined && longitude !== undefined) {
      user.geoLocation = {
        type: 'Point',
        coordinates: [Number(longitude), Number(latitude)]
      };
      user.geoUpdatedAt = new Date();
    }

    await user.save();

res.json({
  success: true,
  message: 'Profile updated successfully',
  data: {
    user: {
      id: user._id,
      name: user.name,
      email: user.email,
      role: user.role,
      phone: safeValue(user.phone),
      avatar: user.avatar,
      location: {
        city: safeValue(user.location?.city),
        state: safeValue(user.location?.state),
        country: safeValue(user.location?.country || 'India'),
      },
      company: safeValue(user.company),
      licenseNumber: safeValue(user.licenseNumber),
      bio: safeValue(user.bio),
      website: safeValue(user.website),
      socialMedia: user.socialMedia || {},
      experience: user.experience || 0,
      specializations: user.specializations || [],
      isEmailVerified: user.isEmailVerified,
      isActive: user.isActive,
      profileCompletion: user.profileCompletion,
      preferences: user.preferences,
      lastLogin: user.lastLogin,
      createdAt: user.createdAt,
    },
  },
});

  } catch (error) {
    next(error);
  }
};

/* =====================================================
   UPDATE AGENT PROFILE
===================================================== */
const updateAgentProfile = async (req, res, next) => {
  try {
    const { company, licenseNumber, experience, specializations, bio } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (company !== undefined) user.company = company;
    if (licenseNumber !== undefined) user.licenseNumber = licenseNumber;
    if (experience !== undefined) user.experience = experience;
    if (specializations !== undefined) user.specializations = specializations;
    if (bio !== undefined) user.bio = bio;

    await user.save();

    res.json({
      success: true,
      message: 'Agent profile updated successfully',
      data: { user }
    });
  } catch (error) {
    next(error);
  }
};

/* =====================================================
   AVATAR (FINAL – CLOUDINARY BASED)
===================================================== */
const uploadAvatar = async (req, res, next) => {
  try {
    if (!req.file) {
      return res.status(400).json({
        success: false,
        message: 'Avatar image is required'
      });
    }

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    // 🗑️ delete old avatar if exists
    if (user.avatar?.public_id) {
      await deleteFromCloudinary(user.avatar.public_id);
    }

    // ☁️ upload new avatar
    const avatar = await uploadToCloudinary(req.file, 'avatars');

    user.avatar = avatar;
    await user.save();

    res.json({
      success: true,
      message: 'Avatar updated successfully',
      data: { avatar }
    });
  } catch (error) {
    next(error);
  }
};

const deleteAvatar = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }

    if (user.avatar?.public_id) {
      await deleteFromCloudinary(user.avatar.public_id);
    }

    user.avatar = { public_id: null, url: null };
    await user.save();

    res.json({
      success: true,
      message: 'Avatar removed successfully'
    });
  } catch (error) {
    next(error);
  }
};

/* =====================================================
   PASSWORD & AGENT REGISTRATION
===================================================== */
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(401).json({ success: false, message: 'Current password is incorrect' });
    }

    user.password = newPassword;
    await user.save();

    // optional email (kept as-is)
    try {
      await sendEmail({
        email: user.email,
        subject: 'Password Changed',
        template: 'passwordChanged',
        data: { name: user.name, timestamp: new Date().toLocaleString() }
      });
    } catch (_) {}

    res.json({ success: true, message: 'Password changed successfully' });
  } catch (error) {
    next(error);
  }
};

const becomeAgent = async (req, res, next) => {
  try {
    const { company, licenseNumber, phone, experience, specializations } = req.body;

    const user = await User.findById(req.user.id);
    if (!user) {
      return res.status(404).json({ success: false, message: 'User not found' });
    }
    if (user.role === 'agent') {
      return res.status(400).json({ success: false, message: 'User is already an agent' });
    }

    user.role = 'agent';
    user.company = company;
    user.licenseNumber = licenseNumber;
    user.phone = phone;
    user.experience = experience;
    user.specializations = specializations;
    user.isActive = false;

    await user.save();

    // notify admins (kept as-is)
    try {
      const admins = await User.find({ role: 'admin', isActive: true });
      for (const admin of admins) {
        await sendEmail({
          email: admin.email,
          subject: 'New Agent Registration',
          template: 'newAgentRegistration',
          data: {
            agentName: user.name,
            agentEmail: user.email,
            company: user.company,
            licenseNumber: user.licenseNumber
          }
        });
      }
    } catch (_) {}

    res.json({
      success: true,
      message: 'Agent registration submitted successfully'
    });
  } catch (error) {
    next(error);
  }
};

const getFavorites = async (req, res, next) => {
  try {
    const favorites = await Favorite.find({ user: req.user.id })
      .populate('property')
      .sort({ createdAt: -1 });

    res.json({
      success: true,
      data: {
        favorites,
        count: favorites.length
      }
    });
  } catch (error) {
    next(error);
  }
};

const addToFavorites = async (req, res, next) => {
  try {
    const property = await Property.findById(req.params.propertyId);

    if (!property) {
      return res.status(404).json({
        success: false,
        message: 'Property not found'
      });
    }

    const alreadyExists = await Favorite.findOne({
      user: req.user.id,
      property: req.params.propertyId
    });

    if (alreadyExists) {
      return res.status(400).json({
        success: false,
        message: 'Property already in favorites'
      });
    }

    const favorite = await Favorite.create({
      user: req.user.id,
      property: req.params.propertyId
    });

    await favorite.populate('property');

    res.status(201).json({
      success: true,
      message: 'Property added to favorites',
      data: { favorite }
    });
  } catch (error) {
    next(error);
  }
};

const removeFromFavorites = async (req, res, next) => {
  try {
    const favorite = await Favorite.findOneAndDelete({
      user: req.user.id,
      property: req.params.propertyId
    });

    if (!favorite) {
      return res.status(404).json({
        success: false,
        message: 'Favorite not found'
      });
    }

    res.json({
      success: true,
      message: 'Property removed from favorites'
    });
  } catch (error) {
    next(error);
  }
};

const getDashboardStats = async (req, res, next) => {
  try {
    let stats = {};

    if (req.user.role === 'agent' || req.user.role === 'admin') {
      const totalProperties = await Property.countDocuments({ agent: req.user.id });
      const activeProperties = await Property.countDocuments({
        agent: req.user.id,
        status: 'approved',
        isActive: true
      });
      const pendingProperties = await Property.countDocuments({
        agent: req.user.id,
        status: 'pending'
      });
      const soldRentedProperties = await Property.countDocuments({
        agent: req.user.id,
        status: { $in: ['sold', 'rented'] }
      });

      const totalInquiries = await Inquiry.countDocuments({ agent: req.user.id });
      const newInquiries = await Inquiry.countDocuments({
        agent: req.user.id,
        status: 'new'
      });

      const viewsAgg = await Property.aggregate([
        { $match: { agent: req.user._id } },
        { $group: { _id: null, totalViews: { $sum: '$views' } } }
      ]);

      stats = {
        totalProperties,
        activeProperties,
        pendingProperties,
        soldRentedProperties,
        totalInquiries,
        newInquiries,
        totalViews: viewsAgg[0]?.totalViews || 0,
        totalFavorites: await Favorite.countDocuments({ user: req.user.id })
      };
    } else {
      stats = {
        favoritesCount: await Favorite.countDocuments({ user: req.user.id }),
        inquiriesCount: await Inquiry.countDocuments({ user: req.user.id }),
        scheduledVisits: await Inquiry.countDocuments({
          user: req.user.id,
          visitScheduled: true
        }),
        propertiesViewed: 0
      };
    }

    res.json({
      success: true,
      data: { stats }
    });
  } catch (error) {
    next(error);
  }
};

const getAgentStats = async (req, res, next) => {
  try {
    const user = await User.findById(req.user.id);
    await user.updateAgentStats();

    const thirtyDaysAgo = new Date();
    thirtyDaysAgo.setDate(thirtyDaysAgo.getDate() - 30);

    const recentProperties = await Property.countDocuments({
      agent: req.user.id,
      createdAt: { $gte: thirtyDaysAgo }
    });

    const recentInquiries = await Inquiry.countDocuments({
      agent: req.user.id,
      createdAt: { $gte: thirtyDaysAgo }
    });

    res.json({
      success: true,
      data: {
        agentStats: user.agentStats,
        performance: {
          recentProperties,
          recentInquiries,
          conversionRate:
            recentInquiries > 0
              ? ((recentProperties / recentInquiries) * 100).toFixed(2)
              : 0
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const getMyProperties = async (req, res, next) => {
  try {
    const { page = 1, limit = 10, status } = req.query;

    const query = { agent: req.user.id };
    if (status) query.status = status;

    const properties = await Property.find(query)
      .populate('inquiries')
      .limit(Number(limit))
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await Property.countDocuments(query);

    res.json({
      success: true,
      data: {
        properties,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const getMyInquiries = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const query =
      req.user.role === 'user'
        ? { user: req.user.id }
        : { agent: req.user.id };

    const inquiries = await Inquiry.find(query)
      .populate('property', 'title price images location')
      .populate('user', 'name email phone')
      .limit(Number(limit))
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await Inquiry.countDocuments(query);

    res.json({
      success: true,
      data: {
        inquiries,
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const getAgentProfile = async (req, res, next) => {
  try {
    const agent = await User.findOne({
      _id: req.params.id,
      role: 'agent',
      isActive: true
    });

    if (!agent) {
      return res.status(404).json({
        success: false,
        message: 'Agent not found'
      });
    }

    const activeProperties = await Property.countDocuments({
      agent: agent._id,
      status: 'approved',
      isActive: true
    });

    res.json({
      success: true,
      data: {
        agent: agent.getPublicProfile(),
        activeProperties
      }
    });
  } catch (error) {
    next(error);
  }
};

const getAgentReviews = async (req, res, next) => {
  try {
    const { page = 1, limit = 10 } = req.query;

    const reviews = await Review.find({ agent: req.params.id })
      .populate('user', 'name avatar')
      .limit(Number(limit))
      .skip((page - 1) * limit)
      .sort({ createdAt: -1 });

    const total = await Review.countDocuments({ agent: req.params.id });

    const ratingStats = await Review.aggregate([
      { $match: { agent: req.params.id } },
      {
        $group: {
          _id: '$agent',
          averageRating: { $avg: '$rating' },
          totalReviews: { $sum: 1 }
        }
      }
    ]);

    res.json({
      success: true,
      data: {
        reviews,
        ratingStats: ratingStats[0] || { averageRating: 0, totalReviews: 0 },
        pagination: {
          page: Number(page),
          limit: Number(limit),
          total,
          pages: Math.ceil(total / limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

const submitAgentReview = async (req, res, next) => {
  try {
    const { rating, comment, transactionType } = req.body;

    const agent = await User.findOne({
      _id: req.params.agentId,
      role: 'agent',
      isActive: true
    });

    if (!agent) {
      return res.status(404).json({
        success: false,
        message: 'Agent not found'
      });
    }

    const alreadyReviewed = await Review.findOne({
      user: req.user.id,
      agent: req.params.agentId
    });

    if (alreadyReviewed) {
      return res.status(400).json({
        success: false,
        message: 'You have already reviewed this agent'
      });
    }

    const review = await Review.create({
      user: req.user.id,
      agent: req.params.agentId,
      rating,
      comment,
      transactionType
    });

    await review.populate('user', 'name avatar');
    await agent.updateAgentStats();

    res.status(201).json({
      success: true,
      message: 'Review submitted successfully',
      data: { review }
    });
  } catch (error) {
    next(error);
  }
};

const updatePreferences = async (req, res, next) => {
  try {
    const { preferences } = req.body;

    const user = await User.findById(req.user.id);
    user.preferences = preferences;

    await user.save();

    res.json({
      success: true,
      message: 'Preferences updated successfully',
      data: {
        preferences: user.preferences
      }
    });
  } catch (error) {
    next(error);
  }
};

const getNearbyUsers = async (req, res, next) => {
  try {
    const { lat, lng, radius = 5, role = 'agent', page = 1, limit = 10 } = req.query;

    if (!lat || !lng) {
      return res.status(400).json({
        success: false,
        message: 'Latitude and longitude are required'
      });
    }

    const query = {
      isActive: true,
      geoLocation: {
        $near: {
          $geometry: {
            type: 'Point',
            coordinates: [Number(lng), Number(lat)]
          },
          $maxDistance: Number(radius) * 1000
        }
      }
    };

    if (role) query.role = role;

    const users = await User.find(query)
      .select('name avatar role location agentStats')
      .limit(Number(limit))
      .skip((page - 1) * limit);

    res.json({
      success: true,
      data: {
        users,
        pagination: {
          page: Number(page),
          limit: Number(limit)
        }
      }
    });
  } catch (error) {
    next(error);
  }
};

module.exports = {
  getProfile,
  updateProfile,
  updateAgentProfile,
  uploadAvatar,
  deleteAvatar,
  changePassword,
  becomeAgent,
  getFavorites,
  addToFavorites,
  removeFromFavorites,
  getDashboardStats,
  getAgentStats,
  getMyProperties,
  getMyInquiries,
  getAgentProfile,
  getAgentReviews,
  submitAgentReview,
  updatePreferences,
  getNearbyUsers
};
