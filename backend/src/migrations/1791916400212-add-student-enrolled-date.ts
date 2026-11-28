import { Db } from 'mongodb';

export const id = '1791916400212-add-student-enrolled-date';

/**
 * Migration: 1791916400212-add-student-enrolled-date
 * Description: Adds and backfills enrolledDate field on StudentProfile collection
 */
export async function up(db: Db): Promise<void> {
  const now = new Date();

  // Backfill enrolledDate on studentprofiles where missing
  await db.collection('studentprofiles').updateMany(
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
            $ifNull: ['$fromDate', '$createdAt', now],
          },
        },
      },
    ]
  );

  // Ensure index on enrolledDate for fast sorting / querying
  try {
    await db.collection('studentprofiles').createIndex({ enrolledDate: -1 }, { background: true });
  } catch (err) {
    // Index may already exist
  }
}

export async function down(db: Db): Promise<void> {
  await db.collection('studentprofiles').updateMany(
    {},
    { $unset: { enrolledDate: '' } }
  );
}
