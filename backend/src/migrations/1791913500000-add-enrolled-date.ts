import { Db } from 'mongodb';

export const id = '1791913500000-add-enrolled-date';

/**
 * Migration: 1791913500000-add-enrolled-date
 * Description: Adds and backfills enrolledDate field on Library and AdminProfile collections
 */
export async function up(db: Db): Promise<void> {
  const now = new Date();

  // 1. Backfill enrolledDate on libraries where missing
  await db.collection('libraries').updateMany(
    {
      $or: [
        { enrolledDate: { $exists: false } },
        { enrolledDate: null },
      ],
    },
    [
      {
        $set: {
          enrolledDate: {
            $ifNull: ['$saasOnboardedAt', '$createdAt', now],
          },
        },
      },
    ]
  );

  // 2. Backfill enrolledDate on adminprofiles where missing
  await db.collection('adminprofiles').updateMany(
    {
      $or: [
        { enrolledDate: { $exists: false } },
        { enrolledDate: null },
      ],
    },
    [
      {
        $set: {
          enrolledDate: {
            $ifNull: ['$createdAt', now],
          },
        },
      },
    ]
  );

  // 3. Ensure index on enrolledDate for fast sorting / queries
  try {
    await db.collection('libraries').createIndex({ enrolledDate: 1 }, { background: true });
  } catch (err) {
    // Index may already exist
  }
}

export async function down(db: Db): Promise<void> {
  // Rollback changes by unsetting enrolledDate
  await db.collection('libraries').updateMany(
    {},
    { $unset: { enrolledDate: '' } }
  );

  await db.collection('adminprofiles').updateMany(
    {},
    { $unset: { enrolledDate: '' } }
  );
}
