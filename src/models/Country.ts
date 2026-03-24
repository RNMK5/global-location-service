import { Schema, model, Document } from 'mongoose';

export interface ICountry extends Document {
  name: string;
  code: string;
}

const countrySchema = new Schema<ICountry>({
  name: { type: String, required: true, index: true },
  code: { type: String, required: true, unique: true, index: true },
});

export default model<ICountry>('Country', countrySchema);
