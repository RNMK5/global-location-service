import { Schema, model, Document } from 'mongoose';

export interface IPostalCode extends Document {
  postal_code:  string;
  country_code: string;
  state_name:   string;
  city_name:    string;
}

const postalCodeSchema = new Schema<IPostalCode>({
  postal_code:  { type: String, required: true, index: true },
  country_code: { type: String },
  state_name:   { type: String },
  city_name:    { type: String },
});

export default model<IPostalCode>('PostalCode', postalCodeSchema);
