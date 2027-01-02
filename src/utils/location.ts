import { REGION_ZONES, RegionZoneId } from '../data/filterData';
import { GeoPoint, JobPost, TechnicianProfile } from '../types';

export interface ResolvedLocation {
  point: GeoPoint;
  isApproximate: boolean;
}

export const SERVICE_RADIUS_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 10, label: '10 กม.' },
  { value: 20, label: '20 กม.' },
  { value: 30, label: '30 กม. (แนะนำ)' },
  { value: 50, label: '50 กม.' },
  { value: 100, label: '100 กม.' },
  { value: 200, label: '200 กม.' },
  { value: 0, label: 'ทั่วประเทศ (ไม่จำกัดระยะ)' },
];

export const CUSTOMER_RADIUS_FILTER_OPTIONS: Array<{ value: number; label: string }> = [
  { value: 0, label: 'ทุกระยะ (เรียงใกล้สุดก่อน)' },
  { value: 15, label: 'ภายใน 15 กม.' },
  { value: 30, label: 'ภายใน 30 กม.' },
  { value: 50, label: 'ภายใน 50 กม.' },
  { value: 100, label: 'ภายใน 100 กม.' },
];

/**
 * Approximate provincial center coordinates for Thailand.
 * Used for offline / zero-API nearest-province labeling and fallback distance estimation.
 */
export const PROVINCE_COORDS: Record<string, { lat: number; lng: number }> = {
  กรุงเทพมหานคร: { lat: 13.756, lng: 100.502 },
  นนทบุรี: { lat: 13.862, lng: 100.514 },
  ปทุมธานี: { lat: 14.021, lng: 100.525 },
  สมุทรปราการ: { lat: 13.599, lng: 100.597 },
  สมุทรสาคร: { lat: 13.548, lng: 100.274 },
  นครปฐม: { lat: 13.82, lng: 100.044 },
  พระนครศรีอยุธยา: { lat: 14.353, lng: 100.568 },
  สระบุรี: { lat: 14.529, lng: 100.91 },
  ลพบุรี: { lat: 14.799, lng: 100.653 },
  สุพรรณบุรี: { lat: 14.474, lng: 100.118 },
  นครสวรรค์: { lat: 15.705, lng: 100.137 },
  เชียงใหม่: { lat: 18.788, lng: 98.985 },
  เชียงราย: { lat: 19.91, lng: 99.841 },
  ลำพูน: { lat: 18.574, lng: 99.009 },
  ลำปาง: { lat: 18.289, lng: 99.491 },
  พิษณุโลก: { lat: 16.821, lng: 100.266 },
  ขอนแก่น: { lat: 16.432, lng: 102.824 },
  นครราชสีมา: { lat: 14.979, lng: 102.098 },
  อุดรธานี: { lat: 17.416, lng: 102.786 },
  อุบลราชธานี: { lat: 15.229, lng: 104.856 },
  ชลบุรี: { lat: 13.361, lng: 100.985 },
  ระยอง: { lat: 12.681, lng: 101.281 },
  ฉะเชิงเทรา: { lat: 13.69, lng: 101.078 },
  จันทบุรี: { lat: 12.611, lng: 102.104 },
  ราชบุรี: { lat: 13.528, lng: 99.813 },
  กาญจนบุรี: { lat: 14.023, lng: 99.533 },
  เพชรบุรี: { lat: 13.112, lng: 99.94 },
  ประจวบคีรีขันธ์: { lat: 11.812, lng: 99.796 },
  ภูเก็ต: { lat: 7.88, lng: 98.392 },
  สงขลา: { lat: 7.189, lng: 100.595 },
  สุราษฎร์ธานี: { lat: 9.138, lng: 99.322 },
  กระบี่: { lat: 8.086, lng: 98.906 },
  นครศรีธรรมราช: { lat: 8.431, lng: 99.963 },
};

const KEYWORD_COORDS: Array<{ keyword: string; lat: number; lng: number }> = [
  { keyword: 'บางนา', lat: 13.668, lng: 100.605 },
  { keyword: 'จตุจักร', lat: 13.828, lng: 100.56 },
  { keyword: 'ลาดพร้าว', lat: 13.816, lng: 100.596 },
  { keyword: 'ห้วยขวาง', lat: 13.776, lng: 100.579 },
  { keyword: 'วัฒนา', lat: 13.737, lng: 100.583 },
  { keyword: 'ดินแดง', lat: 13.77, lng: 100.556 },
  { keyword: 'ปทุมวัน', lat: 13.745, lng: 100.534 },
  { keyword: 'คลองเตย', lat: 13.708, lng: 100.584 },
  { keyword: 'บางแค', lat: 13.711, lng: 100.409 },
  { keyword: 'บางขุนเทียน', lat: 13.658, lng: 100.436 },
  { keyword: 'หลักสี่', lat: 13.887, lng: 100.579 },
  { keyword: 'มีนบุรี', lat: 13.814, lng: 100.748 },
  { keyword: 'สายไหม', lat: 13.919, lng: 100.646 },
  { keyword: 'ประเวศ', lat: 13.717, lng: 100.695 },
  { keyword: 'อโศก', lat: 13.737, lng: 100.561 },
  { keyword: 'สาทร', lat: 13.72, lng: 100.529 },
  { keyword: 'พระราม 9', lat: 13.758, lng: 100.566 },
  { keyword: 'อารีย์', lat: 13.78, lng: 100.545 },
  { keyword: 'บางพลี', lat: 13.606, lng: 100.706 },
  { keyword: 'ปากเกร็ด', lat: 13.913, lng: 100.499 },
  { keyword: 'บางใหญ่', lat: 13.876, lng: 100.411 },
  { keyword: 'ศรีราชา', lat: 13.173, lng: 100.931 },
  { keyword: 'บางละมุง', lat: 12.924, lng: 100.883 },
  { keyword: 'หาดใหญ่', lat: 7.009, lng: 100.475 },
  { keyword: 'หัวหิน', lat: 12.568, lng: 99.958 },
  { keyword: 'เกาะสมุย', lat: 9.512, lng: 100.014 },
];

/**
 * Rounds coordinates to 3 decimal places (~110m precision) to protect exact address privacy (PDPA).
 */
export function roundCoord(value: number): number {
  return Math.round(value * 1000) / 1000;
}

/**
 * Great-circle distance in kilometers using the Haversine formula.
 */
export function haversineDistanceKm(
  a: Pick<GeoPoint, 'lat' | 'lng'>,
  b: Pick<GeoPoint, 'lat' | 'lng'>
): number {
  const toRad = (deg: number) => (deg * Math.PI) / 180;
  const earthRadiusKm = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLng = toRad(b.lng - a.lng);
  const lat1 = toRad(a.lat);
  const lat2 = toRad(b.lat);

  const sinDLat = Math.sin(dLat / 2);
  const sinDLng = Math.sin(dLng / 2);
  const h = sinDLat * sinDLat + Math.cos(lat1) * Math.cos(lat2) * sinDLng * sinDLng;
  return earthRadiusKm * 2 * Math.atan2(Math.sqrt(h), Math.sqrt(1 - h));
}

export function formatDistanceKm(km: number, isApproximate = false): string {
  const prefix = isApproximate ? '~' : '';
  if (km < 1) return `${prefix}ไม่เกิน 1 กม.`;
  if (km < 10) return `${prefix}${km.toFixed(1)} กม.`;
  return `${prefix}${Math.round(km)} กม.`;
}

export function formatServiceRadiusLabel(radiusKm?: number): string {
  if (radiusKm === 0) return 'รับงานทั่วประเทศ';
  if (typeof radiusKm === 'number' && radiusKm > 0) return `รัศมีบริการ ${radiusKm} กม.`;
  return 'รัศมีบริการตามพื้นที่ที่ระบุ';
}

export function coversNationwide(tech: Pick<TechnicianProfile, 'serviceArea' | 'serviceRadiusKm'>): boolean {
  return tech.serviceRadiusKm === 0 || tech.serviceArea.includes('ทั่วประเทศ');
}

export function findNearestProvinceName(point: Pick<GeoPoint, 'lat' | 'lng'>): string | null {
  let nearestName: string | null = null;
  let minDistance = Number.POSITIVE_INFINITY;
  for (const [province, coords] of Object.entries(PROVINCE_COORDS)) {
    const dist = haversineDistanceKm(point, coords);
    if (dist < minDistance) {
      minDistance = dist;
      nearestName = province;
    }
  }
  return nearestName;
}

export function inferCoordinatesFromText(text: string): ResolvedLocation | null {
  const normalized = text.trim().toLowerCase();
  if (!normalized) return null;

  for (const item of KEYWORD_COORDS) {
    if (normalized.includes(item.keyword.toLowerCase())) {
      return {
        point: { lat: item.lat, lng: item.lng, label: item.keyword },
        isApproximate: true,
      };
    }
  }

  for (const [province, coords] of Object.entries(PROVINCE_COORDS)) {
    if (normalized.includes(province.toLowerCase())) {
      return {
        point: { lat: coords.lat, lng: coords.lng, label: province },
        isApproximate: true,
      };
    }
  }

  if (normalized.includes('กรุงเทพ') || normalized.includes('กทม')) {
    const bkk = PROVINCE_COORDS['กรุงเทพมหานคร'];
    return {
      point: { lat: bkk.lat, lng: bkk.lng, label: 'กรุงเทพมหานคร' },
      isApproximate: true,
    };
  }

  if (normalized.includes('อีสาน') || normalized.includes('ตะวันออกเฉียงเหนือ')) {
    const kkn = PROVINCE_COORDS['ขอนแก่น'];
    return {
      point: { lat: kkn.lat, lng: kkn.lng, label: 'ภาคตะวันออกเฉียงเหนือ' },
      isApproximate: true,
    };
  }

  return null;
}

/**
 * Returns canonical reference coordinates for a fixed province (+ optional district).
 */
export function getCoordinatesForArea(
  province: string,
  district?: string
): GeoPoint | null {
  if (district) {
    const core = district.replace(/^(เขต|อ\.)/, '').trim().toLowerCase();
    const match = KEYWORD_COORDS.find((item) => item.keyword.toLowerCase() === core);
    if (match) {
      return {
        lat: match.lat,
        lng: match.lng,
        label: `${district}, ${province}`,
      };
    }
  }
  const provCoord = PROVINCE_COORDS[province];
  if (!provCoord) return null;
  return {
    lat: provCoord.lat,
    lng: provCoord.lng,
    label: district ? `${district}, ${province}` : province,
  };
}

/**
 * Finds the nearest structured zone/province/district in REGION_ZONES for a GPS point.
 * Zero paid API calls.
 */
export function findNearestAreaByPoint(
  point: Pick<GeoPoint, 'lat' | 'lng'>
): { zoneId: RegionZoneId; province: string; district: string } | null {
  // First check known districts if within 20 km
  let bestDistrict: { keyword: string; dist: number } | null = null;
  for (const item of KEYWORD_COORDS) {
    const dist = haversineDistanceKm(point, item);
    if (dist <= 20 && (!bestDistrict || dist < bestDistrict.dist)) {
      bestDistrict = { keyword: item.keyword, dist };
    }
  }

  if (bestDistrict) {
    for (const zone of REGION_ZONES) {
      for (const prov of zone.provinces) {
        const distObj = prov.districts.find((d) =>
          d.replace(/^(เขต|อ\.)/, '').trim().toLowerCase() === bestDistrict!.keyword.toLowerCase()
        );
        if (distObj) {
          return {
            zoneId: zone.id,
            province: prov.name,
            district: distObj,
          };
        }
      }
    }
  }

  // Fallback to closest province in REGION_ZONES
  let bestZone: RegionZoneId | null = null;
  let bestProv = '';
  let minDist = Number.POSITIVE_INFINITY;
  for (const zone of REGION_ZONES) {
    for (const prov of zone.provinces) {
      const coords = PROVINCE_COORDS[prov.name];
      if (!coords) continue;
      const dist = haversineDistanceKm(point, coords);
      if (dist < minDist) {
        minDist = dist;
        bestZone = zone.id;
        bestProv = prov.name;
      }
    }
  }

  if (!bestZone || !bestProv) return null;
  return { zoneId: bestZone, province: bestProv, district: '' };
}

export function resolveTechnicianLocation(
  tech: Pick<TechnicianProfile, 'location' | 'serviceArea' | 'baseProvince' | 'baseDistrict'>
): ResolvedLocation | null {
  if (
    tech.location &&
    typeof tech.location.lat === 'number' &&
    typeof tech.location.lng === 'number' &&
    Number.isFinite(tech.location.lat) &&
    Number.isFinite(tech.location.lng)
  ) {
    return { point: tech.location, isApproximate: false };
  }
  if (tech.baseProvince) {
    const areaPoint = getCoordinatesForArea(tech.baseProvince, tech.baseDistrict);
    if (areaPoint) {
      return { point: areaPoint, isApproximate: true };
    }
  }
  return inferCoordinatesFromText(tech.serviceArea);
}

export function resolveJobLocation(
  job: Pick<JobPost, 'location' | 'province'>
): ResolvedLocation | null {
  if (
    job.location &&
    typeof job.location.lat === 'number' &&
    typeof job.location.lng === 'number' &&
    Number.isFinite(job.location.lat) &&
    Number.isFinite(job.location.lng)
  ) {
    return { point: job.location, isApproximate: false };
  }
  return inferCoordinatesFromText(job.province);
}

export function requestCurrentLocation(timeoutMs = 10000): Promise<GeoPoint> {
  return new Promise((resolve, reject) => {
    if (typeof navigator === 'undefined' || !navigator.geolocation) {
      reject(new Error('อุปกรณ์หรือเบราว์เซอร์นี้ไม่รองรับการระบุตำแหน่ง GPS'));
      return;
    }

    navigator.geolocation.getCurrentPosition(
      (position) => {
        const lat = roundCoord(position.coords.latitude);
        const lng = roundCoord(position.coords.longitude);
        const nearestProvince = findNearestProvinceName({ lat, lng });
        resolve({
          lat,
          lng,
          label: nearestProvince || undefined,
          updatedAt: new Date().toISOString(),
        });
      },
      (error) => {
        switch (error.code) {
          case error.PERMISSION_DENIED:
            reject(
              new Error(
                'ไม่ได้รับอนุญาตให้เข้าถึงตำแหน่ง กรุณาเปิดสิทธิ์ Location ในเบราว์เซอร์ หรือเลือกพื้นที่จากตัวกรองแทน'
              )
            );
            break;
          case error.POSITION_UNAVAILABLE:
            reject(
              new Error(
                'ไม่สามารถตรวจสอบสัญญาณตำแหน่งในขณะนี้ได้ กรุณาลองใหม่หรือเลือกพื้นที่จากตัวกรองแทน'
              )
            );
            break;
          case error.TIMEOUT:
            reject(
              new Error('หมดเวลาในการค้นหาตำแหน่ง GPS กรุณาลองใหม่อีกครั้ง หรือเลือกพื้นที่จากตัวกรองแทน')
            );
            break;
          default:
            reject(new Error('ไม่สามารถระบุตำแหน่งปัจจุบันได้ กรุณาเลือกพื้นที่จากตัวกรองแทน'));
            break;
        }
      },
      {
        enableHighAccuracy: false,
        timeout: timeoutMs,
        maximumAge: 5 * 60 * 1000,
      }
    );
  });
}
