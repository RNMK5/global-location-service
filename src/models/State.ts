import { Schema, model, Document } from 'mongoose';

export interface IState extends Document {
  name:         string;
  country_code: string;
  state_code?:  string; // GeoNames admin1 code (e.g. "36", "CA", "ENG")
}

const stateSchema = new Schema<IState>({
  name:         { type: String, required: true, index: true },
  country_code: { type: String, required: true, index: true },
  state_code:   { type: String, index: true },
});

export default model<IState>('State', stateSchema);
