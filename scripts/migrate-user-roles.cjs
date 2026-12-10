require('dotenv').config({ path: '.env' });
const mongoose = require('mongoose');

const roleMap = {
  SUPER_ADMIN: 'ADMIN_OWNER',
  OPERATIONS: 'BRANCH_MANAGER',
  WAREHOUSE: 'BRANCH_MANAGER',
  DELIVERY_STAFF: 'STAFF',
};

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error('MONGODB_URI is not configured.');
  }

  await mongoose.connect(uri);

  const users = mongoose.connection.collection('users');

  console.log('\nUser role migration preview:\n');

  for (const [oldRole, newRole] of Object.entries(roleMap)) {
    const count = await users.countDocuments({ role: oldRole });
    console.log(`${oldRole} -> ${newRole}: ${count} user(s)`);
  }

  if (!process.argv.includes('--apply')) {
    console.log('\nDRY RUN ONLY. No database records were changed.');
    console.log('Review the counts before applying the migration.');
    return;
  }

  for (const [oldRole, newRole] of Object.entries(roleMap)) {
    const result = await users.updateMany(
      { role: oldRole },
      {
        $set: {
          role: newRole,
          updatedAt: new Date(),
        },
      },
    );

    console.log(`${oldRole} -> ${newRole}: updated ${result.modifiedCount} user(s)`);
  }

  console.log('\nRole migration completed.');
}

main()
  .catch((error) => {
    console.error('Migration failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
