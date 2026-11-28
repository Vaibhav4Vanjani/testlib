import { Schema, model, Document } from 'mongoose';

export interface IMigration extends Document {
  name: string;
  appliedAt: Date;
}

const MigrationSchema = new Schema<IMigration>(
  {
    name: { type: String, required: true, unique: true, index: true },
    appliedAt: { type: Date, default: Date.now },
  },
  { timestamps: false }
);

export const Migration = model<IMigration>('Migration', MigrationSchema);
