
const mongoose = require('mongoose');

const APPLY = process.argv.includes('--apply');

const STATUS_TO_WAREHOUSE = {
  ORDER_CONFIRMED: 'EXPECTED',
  RECEIVED_AT_CHINA_WAREHOUSE: 'RECEIVED',
  PROCESSING: 'INSPECTION',
  IN_TRANSIT: 'DISPATCHED',
  ARRIVED_IN_BANGLADESH: 'DISPATCHED',
  OUT_FOR_DELIVERY: 'DISPATCHED',
  DELIVERED: 'DISPATCHED',
  RETURNED: 'DISPATCHED',
};

const EXCEPTION_STATUSES = new Set([
  'DELAYED',
  'HELD',
]);

function getEffectiveStatus(shipment) {
  if (!EXCEPTION_STATUSES.has(shipment.status)) {
    return shipment.status;
  }

  const history = [...(shipment.statusHistory || [])].sort(
    (a, b) =>
      new Date(a.changedAt || 0).getTime() -
      new Date(b.changedAt || 0).getTime(),
  );

  for (let i = history.length - 1; i >= 0; i -= 1) {
    const status = history[i].status;

    if (!EXCEPTION_STATUSES.has(status)) {
      return status;
    }
  }

  return null;
}

function getSourceHistoryEntry(shipment, effectiveStatus) {
  const history = [...(shipment.statusHistory || [])].reverse();

  return (
    history.find((entry) => entry.status === effectiveStatus) ||
    history.find((entry) => entry.updatedBy) ||
    null
  );
}

function getMigrationData(shipment) {
  const effectiveStatus = getEffectiveStatus(shipment);

  if (!effectiveStatus) {
    return {
      skip: true,
      reason: 'Could not determine the previous operational status',
    };
  }

  const warehouseStatus = STATUS_TO_WAREHOUSE[effectiveStatus];

  if (!warehouseStatus) {
    return {
      skip: true,
      reason: `No safe mapping for public status ${effectiveStatus}`,
    };
  }

  const sourceEntry = getSourceHistoryEntry(
    shipment,
    effectiveStatus,
  );

  const updatedBy = sourceEntry?.updatedBy || shipment.createdBy;

  if (!updatedBy) {
    return {
      skip: true,
      reason: 'No valid user reference for warehouse history',
    };
  }

  const changedAt =
    sourceEntry?.changedAt ||
    shipment.updatedAt ||
    shipment.createdAt ||
    new Date();

  return {
    skip: false,
    effectiveStatus,
    warehouseStatus,
    historyEntry: {
      status: warehouseStatus,
      updatedBy,
      note:
        'Legacy warehouse status backfilled from shipment tracking history. Original warehouse event details may not be available.',
      changedAt: new Date(changedAt),
    },
  };
}

async function main() {
  const uri = process.env.MONGODB_URI;

  if (!uri) {
    throw new Error(
      'MONGODB_URI is missing. Check the root .env file.',
    );
  }

  console.log('\nMOVEERA — China Warehouse Backfill');
  console.log('Mode:', APPLY ? 'APPLY CHANGES' : 'DRY RUN');
  console.log('----------------------------------------');

  await mongoose.connect(uri);

  const db = mongoose.connection.db;

  if (!db) {
    throw new Error('MongoDB database connection is unavailable.');
  }

  const branches = db.collection('branches');
  const shipments = db.collection('shipments');

  const warehouse = await branches.findOne({
    isChinaWarehouse: true,
    isActive: true,
  });

  if (!warehouse) {
    throw new Error(
      'No active branch is designated as the China Warehouse.',
    );
  }

  console.log('China Warehouse branch:', warehouse.name);
  console.log('Branch code:', warehouse.code || 'Not set');

  const candidates = await shipments
    .find({
      originBranchId: warehouse._id,
      $or: [
        { chinaWarehouseStatus: { $exists: false } },
        { chinaWarehouseStatus: null },
      ],
    })
    .sort({ createdAt: 1 })
    .toArray();

  console.log('Legacy shipments found:', candidates.length);
  console.log('----------------------------------------');

  const operations = [];
  const skipped = [];

  for (const shipment of candidates) {
    const migration = getMigrationData(shipment);

    if (migration.skip) {
      skipped.push({
        trackingNumber: shipment.trackingNumber,
        status: shipment.status,
        reason: migration.reason,
      });

      console.log(
        `[SKIP] ${shipment.trackingNumber} | ${shipment.status} | ${migration.reason}`,
      );

      continue;
    }

    console.log(
      `[${APPLY ? 'UPDATE' : 'DRY RUN'}] ${shipment.trackingNumber} | ${shipment.status} -> ${migration.warehouseStatus}`,
    );

    operations.push({
      updateOne: {
        filter: {
          _id: shipment._id,
          originBranchId: warehouse._id,
          $or: [
            { chinaWarehouseStatus: { $exists: false } },
            { chinaWarehouseStatus: null },
          ],
        },
        update: {
          $set: {
            chinaWarehouseStatus: migration.warehouseStatus,
          },
          $push: {
            chinaWarehouseHistory: migration.historyEntry,
          },
        },
      },
    });
  }

  console.log('\n----------------------------------------');
  console.log('Migration summary');
  console.log('Eligible:', operations.length);
  console.log('Skipped:', skipped.length);

  if (!APPLY) {
    console.log('\nDRY RUN ONLY — no database changes were made.');
    console.log('Review the mapping before running with --apply.');
    return;
  }

  if (operations.length === 0) {
    console.log('\nNothing to update.');
    return;
  }

  const result = await shipments.bulkWrite(operations, {
    ordered: false,
  });

  console.log('\nMigration completed.');
  console.log('Matched:', result.matchedCount);
  console.log('Modified:', result.modifiedCount);
  console.log('Skipped during concurrent changes:', 
    operations.length - result.matchedCount);
}

main()
  .catch((error) => {
    console.error('\nMigration failed:', error.message);
    process.exitCode = 1;
  })
  .finally(async () => {
    await mongoose.disconnect();
  });
