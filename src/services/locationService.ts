import Country from '../models/Country';
import State from '../models/State';
import City from '../models/City';

export async function getCountries() {
  return Country.find({}, 'name code -_id').sort({ name: 1 }).lean();
}

export async function getStates(country_code: string) {
  return State.find({ country_code: country_code.toUpperCase() }, 'name country_code -_id')
    .sort({ name: 1 })
    .lean();
}

export async function getCities(country_code: string, state_name: string) {
  return City.find(
    {
      country_code: country_code.toUpperCase(),
      state_name:   { $regex: new RegExp(`^${state_name}$`, 'i') },
    },
    'name state_name country_code -_id',
  ).sort({ name: 1 }).lean();
}
