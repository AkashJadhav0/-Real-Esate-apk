const cloudinary = require('../config/cloudinary');
const streamifier = require('streamifier');

/* ===============================
   UPLOAD SINGLE FILE (STREAM)
================================ */

const uploadToCloudinary = (file, folder = 'realestate') => {
  if (!file || !file.buffer) {
    throw new Error('No file provided for upload');
  }

  return new Promise((resolve, reject) => {
    const uploadStream = cloudinary.uploader.upload_stream(
      {
        folder,
        resource_type: 'auto',
        quality: 'auto',
        transformation: [
          { width: 1500, crop: 'limit' }, // Prevent oversized images
          { quality: 'auto' },
        ],
      },
      (error, result) => {
        if (error) {
          return reject(new Error('Cloudinary upload failed'));
        }

        resolve({
          public_id: result.public_id,
          url: result.secure_url,
        });
      }
    );

    streamifier.createReadStream(file.buffer).pipe(uploadStream);
  });
};

/* ===============================
   UPLOAD MULTIPLE FILES
================================ */

const uploadMultipleToCloudinary = async (files, folder = 'realestate') => {
  if (!files || !files.length) return [];

  return Promise.all(
    files.map((file) => uploadToCloudinary(file, folder))
  );
};

/* ===============================
   DELETE FILE
================================ */

const deleteFromCloudinary = async (publicId) => {
  if (!publicId) return;

  await cloudinary.uploader.destroy(publicId, {
    invalidate: true,
  });
};

module.exports = {
  uploadToCloudinary,
  uploadMultipleToCloudinary,
  deleteFromCloudinary,
};
