/** Adresa pe campuri, ca in formularele de inregistrare si profil. */
export interface AddressParts {
  street: string;
  streetNumber: string;
  city: string;
  county: string;
}

export interface GeoResult {
  lat: number;
  lon: number;
  /** false = strada nu a fost gasita, s-a folosit centrul localitatii */
  exact: boolean;
}

export interface RouteResult {
  km: number;
  minutes: number;
  /** punctele traseului, [lat, lon] */
  path: [number, number][];
}

const NOMINATIM = 'https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&accept-language=ro&countrycodes=ro';
const round = (v: string) => Math.round(parseFloat(v) * 1e6) / 1e6;

/**
 * Geocodare cu cautare structurata Nominatim (strada + numar + localitate + judet), apoi doar localitatea.
 * Foloseste fetch nativ, nu HttpClient (interceptorul de sesiune/CSRF). Null daca nu se gaseste nimic.
 */
export async function geocodeAddress(a: AddressParts): Promise<GeoResult | null> {
  const ask = async (params: Record<string, string>) => {
    const qs = Object.entries(params).map(([k, v]) => `${k}=${encodeURIComponent(v)}`).join('&');
    const r = await fetch(`${NOMINATIM}&${qs}`);
    return r.ok ? await r.json() : [];
  };
  try {
    const street = a.street.trim();
    const number = a.streetNumber.trim();
    const city = a.city.trim();
    const county = a.county.trim();
    let found = await ask({ street: `${number} ${street}`, city, county, country: 'România' });
    if (!found.length) {
      // fara judet (uneori Nominatim nu-l potriveste) si cu text liber
      found = await ask({ q: `${street} ${number}, ${city}, ${county}, România` });
    }
    if (found.length) {
      return { lat: round(found[0].lat), lon: round(found[0].lon), exact: true };
    }
    found = await ask({ city, county, country: 'România' });
    if (!found.length) {
      found = await ask({ q: `${city}, ${county}, România` });
    }
    if (found.length) {
      return { lat: round(found[0].lat), lon: round(found[0].lon), exact: false };
    }
  } catch {
    // fara internet / serviciu indisponibil: se continua fara coordonate
  }
  return null;
}

/** Traseul rutier si distanta intre doua puncte (OSRM, serverul public de demonstratie). Null daca nu merge. */
export async function roadRoute(fromLat: number, fromLon: number, toLat: number, toLon: number): Promise<RouteResult | null> {
  try {
    const r = await fetch(`https://router.project-osrm.org/route/v1/driving/${fromLon},${fromLat};${toLon},${toLat}?overview=full&geometries=geojson`);
    if (!r.ok) { return null; }
    const body = await r.json();
    const route = body?.routes?.[0];
    if (!route) { return null; }
    return {
      km: Math.round(route.distance / 100) / 10,
      minutes: Math.max(1, Math.round(route.duration / 60)),
      path: (route.geometry.coordinates as [number, number][]).map(([lon, lat]) => [lat, lon] as [number, number]),
    };
  } catch {
    return null;
  }
}
