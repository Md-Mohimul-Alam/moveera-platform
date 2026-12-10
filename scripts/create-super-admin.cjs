
require('dotenv').config({ path: '.env' });

const mongoose = require('mongoose');
const bcrypt = require('bcryptjs');

async function main() {
  const { MONGODB_URI, ADMIN_NAME, ADMIN_EMAIL, ADMIN_PASSWORD } =
    process.env;

  if (!MONGODB_URI || !ADMIN_NAME || !ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Missing required configuration.');
  }

  if (ADMIN_PASSWORD.length < 12) {
    throw new Error('Password must contain at least 12 characters.');
  }

  await mongoose.connect(MONGODB_URI);

  const users = mongoose.connection.collection('users');

  const existingUsers = await users.countDocuments();

  if (existingUsers > 0) {
    throw new Error(
      'Users already exist. Bootstrap creation is only allowed on an empty users collection.',
    );
  }

  const passwordHash = await bcrypt.hash(ADMIN_PASSWORD, 12);

  await users.insertOne({
    name: ADMIN_NAME.trim(),
    email: ADMIN_EMAIL.trim().toLowerCase(),
    password: passwordHash,
    role: 'ADMIN_OWNER',
    isActive: true,
    isEmailVerified: true,
    createdAt: new Date(),
    updatedAt: new Date(),
  });

  console.log('Super Admin created successfully.');
  console.log('Email:', ADMIN_EMAIL.trim().toLowerCase());
}

main()
  .catch((error) => {
    console.error('Setup failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
