import { Schema, model, Document } from 'mongoose';

export interface ICity extends Document {
  name:         string;
  state_name:   string;
  country_code: string;
}

const citySchema = new Schema<ICity>({
  name:         { type: String, required: true, index: true },
  state_name:   { type: String, required: true, index: true },
  country_code: { type: String, required: true, index: true },
});

export default model<ICity>('City', citySchema);
