import axios from 'axios';

const BASE_URL = process.env.FALLBACK_API_BASE_URL ?? 'https://api.zippopotam.us';

export interface PostalCodeData {
  postal_code:  string;
  country_code: string;
  state_name:   string;
  city_name:    string;
}

interface ZippopotamPlace {
  'place name': string;
  state:        string;
}

interface ZippopotamResponse {
  'post code':            string;
  'country abbreviation': string;
  places:                 ZippopotamPlace[];
}

export async function fetchFromZippopotam(
  postal_code: string,
  country_code = 'US',
): Promise<PostalCodeData | null> {
  try {
    const url = `${BASE_URL}/${country_code.toLowerCase()}/${postal_code}`;
    const { data } = await axios.get<ZippopotamResponse>(url, { timeout: 5000 });

    const place = data.places?.[0];
    if (!place) return null;

    return {
      postal_code:  data['post code'],
      country_code: data['country abbreviation'].toUpperCase(),
      state_name:   place['state'],
      city_name:    place['place name'],
    };
  } catch (err: unknown) {
    if (axios.isAxiosError(err) && err.response?.status === 404) return null;
    throw err;
  }
}
