const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');
const crypto = require('crypto');

const userSchema = new mongoose.Schema(
  {
    // ================= BASIC INFO =================
    name: {
      type: String,
      required: [true, 'Name is required'],
      trim: true,
      maxlength: [50, 'Name cannot exceed 50 characters'],
      match: [/^[a-zA-Z\s]*$/, 'Name can only contain letters and spaces'],
    },

    email: {
      type: String,
      required: [true, 'Email is required'],
      unique: true,
      lowercase: true,
      trim: true,
      match: [
        /^\w+([.-]?\w+)*@\w+([.-]?\w+)*(\.\w{2,3})+$/,
        'Please enter a valid email',
      ],
    },

    password: {
      type: String,
      required: [true, 'Password is required'],
      minlength: [8, 'Password must be at least 8 characters'],
      select: false,
    },

    phone: {
      type: String,
      trim: true,
      match: [/^\+?[\d\s-()]+$/, 'Please enter a valid phone number'],
    },

    role: {
      type: String,
      enum: ['user', 'agent', 'admin'],
      default: 'user',
    },

    // ================= LOCATION (NORMAL ADDRESS) =================
    location: {
      city: { type: String, trim: true, default: '' },
      state: { type: String, trim: true, default: '' },
      country: { type: String, trim: true, default: 'India' },
    },

    // ================= GEO LOCATION (FOR GEO SEARCH) =================
    geoLocation: {
      type: {
        type: String,
        enum: ['Point'],
        default: 'Point',
      },
      coordinates: {
        type: [Number],
        default: null, // GEO SAFETY
      },
    },

    geoUpdatedAt: Date,

    // ================= AGENT / PROFILE INFO =================
    company: { type: String, trim: true, maxlength: 100 },
    licenseNumber: { type: String, trim: true, maxlength: 50 },
    experience: { type: Number, min: 0, max: 60 },

    specializations: [
      { type: String, trim: true, maxlength: 50 },
    ],

    bio: { type: String, maxlength: 500, trim: true },

    website: {
      type: String,
      trim: true,
      match: [/^https?:\/\/.+\..+$/, 'Please enter a valid website URL'],
    },

    socialMedia: {
      linkedin: { type: String, trim: true },
      twitter: { type: String, trim: true },
      facebook: { type: String, trim: true },
    },

    avatar: {
      public_id: { type: String, default: null },
      url: {
        type: String,
        default:
          'https://res.cloudinary.com/demo/image/upload/v1234567/default-avatar.png',
      },
    },

    // ================= STATUS =================
    isActive: { type: Boolean, default: true },
    isEmailVerified: { type: Boolean, default: false },

    emailVerificationToken: String,
    emailVerificationExpire: Date,

    resetPasswordToken: String,
    resetPasswordExpire: Date,

    lastLogin: Date,
    loginCount: { type: Number, default: 0 },

    profileCompletion: {
      type: Number,
      default: 0,
      min: 0,
      max: 100,
    },

    // ================= AGENT STATS =================
    agentStats: {
      totalProperties: { type: Number, default: 0 },
      activeProperties: { type: Number, default: 0 },
      soldProperties: { type: Number, default: 0 },
      totalViews: { type: Number, default: 0 },
      totalLikes: { type: Number, default: 0 },
      rating: { type: Number, default: 0, min: 0, max: 5 },
      reviewsCount: { type: Number, default: 0 },
    },

    // ================= PREFERENCES =================
    preferences: {
      notifications: {
        email: { type: Boolean, default: true },
        sms: { type: Boolean, default: false },
        push: { type: Boolean, default: true },
      },
      newsletter: { type: Boolean, default: true },
      language: {
        type: String,
        default: 'en',
        enum: ['en', 'es', 'fr', 'de'],
      },
    },

    passwordChangedAt: Date,
    twoFactorEnabled: { type: Boolean, default: false },

    // ================= RELATIONS =================
    favorites: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Property' }],
    reviews: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Review' }],
    agentReviews: [{ type: mongoose.Schema.Types.ObjectId, ref: 'Review' }],
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
    toObject: { virtuals: true },
  }
);

// ================= MIDDLEWARE =================

// Encrypt password
userSchema.pre('save', async function (next) {
  if (!this.isModified('password')) return next();

  const salt = await bcrypt.genSalt(12);
  this.password = await bcrypt.hash(this.password, salt);

  if (!this.isNew) {
    this.passwordChangedAt = Date.now() - 1000;
  }
  next();
});

// GEO LOCATION SAFETY GUARD
userSchema.pre('save', function (next) {
  if (
    this.geoLocation &&
    (!Array.isArray(this.geoLocation.coordinates) ||
      this.geoLocation.coordinates.length !== 2)
  ) {
    this.geoLocation = undefined;
  } else if (this.geoLocation?.coordinates) {
    this.geoUpdatedAt = new Date();
  }
  next();
});

// Profile completion calculation
userSchema.pre('save', function (next) {
  let completion = 0;
  const fields = ['name', 'email', 'phone', 'bio'];

  fields.forEach((f) => this[f] && (completion += 20));

  if (
    this.avatar?.url &&
    !this.avatar.url.includes('default-avatar')
  ) {
    completion += 20;
  }

  this.profileCompletion = Math.min(completion, 100);
  next();
});

// ================= INSTANCE METHODS =================

// Password comparison
userSchema.methods.comparePassword = function (candidatePassword) {
  return bcrypt.compare(candidatePassword, this.password);
};

// 🔒 MERGED: JWT password invalidation safety
userSchema.methods.changedPasswordAfter = function (JWTTimestamp) {
  if (this.passwordChangedAt) {
    const changed = parseInt(this.passwordChangedAt.getTime() / 1000, 10);
    return JWTTimestamp < changed;
  }
  return false;
};

userSchema.methods.isAgent = function () {
  return this.role === 'agent' || this.role === 'admin';
};

userSchema.methods.isAdmin = function () {
  return this.role === 'admin';
};

// 🔒 MERGED: Agent access guard (business-critical)
userSchema.methods.canAccessAgentFeatures = function () {
  return this.isAgent() && this.isActive && this.isEmailVerified;
};

userSchema.methods.updateLoginStats = function () {
  this.lastLogin = new Date();
  this.loginCount += 1;
  return this.save({ validateBeforeSave: false });
};

// 🔒 MERGED: Email verification token generator
userSchema.methods.createEmailVerificationToken = function () {
  const token = crypto.randomBytes(32).toString('hex');

  this.emailVerificationToken = crypto
    .createHash('sha256')
    .update(token)
    .digest('hex');

  this.emailVerificationExpire = Date.now() + 24 * 60 * 60 * 1000;
  return token;
};

// Password reset token
userSchema.methods.createPasswordResetToken = function () {
  const resetToken = crypto.randomBytes(32).toString('hex');

  this.resetPasswordToken = crypto
    .createHash('sha256')
    .update(resetToken)
    .digest('hex');

  this.resetPasswordExpire = Date.now() + 30 * 60 * 1000;
  return resetToken;
};

// ================= VIRTUALS =================
userSchema.virtual('fullName').get(function () {
  return this.name;
});

// ================= STATIC METHODS =================
userSchema.statics.findActiveUsers = function () {
  return this.find({ isActive: true });
};

userSchema.statics.findByRole = function (role) {
  return this.find({ role, isActive: true });
};

// 🔒 MERGED: Admin statistics helper
userSchema.statics.getUserStats = async function () {
  return this.aggregate([
    {
      $group: {
        _id: '$role',
        count: { $sum: 1 },
        active: { $sum: { $cond: ['$isActive', 1, 0] } },
        verified: { $sum: { $cond: ['$isEmailVerified', 1, 0] } },
      },
    },
  ]);
};

// ================= INDEXES =================
userSchema.index({ email: 1 });
userSchema.index({ role: 1, isActive: 1 });
userSchema.index({ 'agentStats.rating': -1 });
userSchema.index({ createdAt: -1 });
userSchema.index({ emailVerificationToken: 1 }, { sparse: true });
userSchema.index({ resetPasswordToken: 1 }, { sparse: true });

// GEO SEARCH INDEX (CRITICAL)
userSchema.index({ geoLocation: '2dsphere' });

module.exports = mongoose.model('User', userSchema);
