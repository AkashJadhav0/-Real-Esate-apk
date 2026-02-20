const User = require('../models/User');
const generateToken = require('../utils/generateToken');
const { sendEmail } = require('../utils/emailService');
const crypto = require('crypto');
const userController = require('./userController');

/* ---------------------------------------------
   REGISTER USER
----------------------------------------------*/
const register = async (req, res, next) => {
  try {
    const { name, email, password, phone, role, company, licenseNumber } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: role || 'user',
      company,
      licenseNumber,
      emailVerificationToken: crypto.randomBytes(32).toString('hex')
    });

    const token = generateToken(user._id);

    try {
      const verificationUrl = `${req.protocol}://${req.get('host')}/api/auth/verify-email?token=${user.emailVerificationToken}`;
      await sendEmail({
        email: user.email,
        subject: 'Verify Your Email - RealEstate Pro',
        template: 'emailVerification',
        data: { name: user.name, verificationUrl }
      });
    } catch (_) {}

    res.status(201).json({
      success: true,
      message: 'User registered successfully. Please verify your email.',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          company: user.company,
          isEmailVerified: user.isEmailVerified
        },
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

/* ---------------------------------------------
   REGISTER AGENT
----------------------------------------------*/
const registerAgent = async (req, res, next) => {
  try {
    const {
      name,
      email,
      password,
      phone,
      company,
      licenseNumber,
      experience,
      specializations
    } = req.body;

    const existingUser = await User.findOne({ email });
    if (existingUser) {
      return res.status(400).json({
        success: false,
        message: 'User already exists with this email'
      });
    }

    const user = await User.create({
      name,
      email,
      password,
      phone,
      role: 'agent',
      company,
      licenseNumber,
      experience,
      specializations,
      emailVerificationToken: crypto.randomBytes(32).toString('hex'),
      isActive: false
    });

    const token = generateToken(user._id);

    try {
      const verificationUrl = `${req.protocol}://${req.get('host')}/api/auth/verify-email?token=${user.emailVerificationToken}`;
      await sendEmail({
        email: user.email,
        subject: 'Verify Your Email - RealEstate Pro Agent',
        template: 'agentVerification',
        data: { name: user.name, verificationUrl, company: user.company }
      });
    } catch (_) {}

    res.status(201).json({
      success: true,
      message: 'Agent registration submitted. Please verify email and wait for admin approval.',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          company: user.company,
          licenseNumber: user.licenseNumber,
          isEmailVerified: user.isEmailVerified,
          isActive: user.isActive
        },
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

/* ---------------------------------------------
   LOGIN
----------------------------------------------*/
const login = async (req, res, next) => {
  try {
    const { email, password } = req.body;

    if (!email || !password) {
      return res.status(400).json({
        success: false,
        message: 'Please provide email and password'
      });
    }

    const user = await User.findOne({ email }).select('+password');
    if (!user) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    if (user.role === 'agent' && !user.isActive) {
      return res.status(403).json({
        success: false,
        message: 'Your agent account is awaiting admin approval'
      });
    }

    const isPwd = await user.comparePassword(password);
    if (!isPwd) {
      return res.status(401).json({
        success: false,
        message: 'Invalid email or password'
      });
    }

    const token = generateToken(user._id);

    user.lastLogin = new Date();
    user.loginCount += 1;
    await user.save({ validateBeforeSave: false });

    res.json({
      success: true,
      message: 'Login successful',
      data: {
        user: {
          id: user._id,
          name: user.name,
          email: user.email,
          role: user.role,
          phone: user.phone,
          avatar: user.avatar,
          company: user.company,
          isEmailVerified: user.isEmailVerified,
          isActive: user.isActive,
          location: {
            city: user.location?.city || '',
            state: user.location?.state || '',
            country: user.location?.country || 'India'
          }
        },
        token
      }
    });
  } catch (error) {
    next(error);
  }
};

/* ---------------------------------------------
   GET ME
----------------------------------------------*/
const getMe = async (req, res, next) => {
  return userController.getProfile(req, res, next);
};

/* ---------------------------------------------
   UPDATE PROFILE (DELEGATED)
----------------------------------------------*/
const updateProfile = async (req, res, next) => {
  return userController.updateProfile(req, res, next);
};

/* ---------------------------------------------
   CHANGE PASSWORD
----------------------------------------------*/
const changePassword = async (req, res, next) => {
  try {
    const { currentPassword, newPassword } = req.body;

    const user = await User.findById(req.user.id).select('+password');
    const isMatch = await user.comparePassword(currentPassword);

    if (!isMatch) {
      return res.status(401).json({
        success: false,
        message: 'Current password is incorrect'
      });
    }

    user.password = newPassword;
    await user.save();

    res.json({
      success: true,
      message: 'Password changed successfully'
    });
  } catch (error) {
    next(error);
  }
};

/* ---------------------------------------------
   LOGOUT
----------------------------------------------*/
const logout = async (req, res) => {
  res.json({ success: true, message: 'Logged out successfully' });
};

const logoutAll = async (req, res) => {
  res.json({ success: true, message: 'Logged out from all devices' });
};

/* ---------------------------------------------
   SAFE STUBS (NOT IMPLEMENTED YET)
----------------------------------------------*/
const notImplemented = (req, res) =>
  res.status(501).json({ success: false, message: 'Not implemented yet' });

const forgotPassword = notImplemented;
const resetPassword = notImplemented;
const verifyEmail = notImplemented;
const resendVerification = notImplemented;
const getUsers = notImplemented;
const getUser = notImplemented;
const updateUserStatus = notImplemented;
const deleteUser = notImplemented;

module.exports = {
  register,
  registerAgent,
  login,
  getMe,
  updateProfile,
  changePassword,
  logout,
  logoutAll,
  forgotPassword,
  resetPassword,
  verifyEmail,
  resendVerification,
  getUsers,
  getUser,
  updateUserStatus,
  deleteUser
};
