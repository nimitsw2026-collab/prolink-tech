import { TradeCategory } from '../types';

export type MainCategoryId = 'network_it' | 'security_safety' | 'electrical_energy';

export interface MainCategoryMeta {
  id: MainCategoryId;
  label: string;
  shortLabel: string;
  subCategories: TradeCategory[];
}

export const MAIN_CATEGORIES: MainCategoryMeta[] = [
  {
    id: 'network_it',
    label: 'เน็ตเวิร์ค & ไอที',
    shortLabel: 'เน็ตเวิร์ค & ไอที',
    subCategories: ['network', 'computer', 'telephone', 'led_tv'],
  },
  {
    id: 'security_safety',
    label: 'กล้อง & ความปลอดภัย',
    shortLabel: 'ความปลอดภัย',
    subCategories: ['cctv', 'access_control', 'fire_alarm'],
  },
  {
    id: 'electrical_energy',
    label: 'ไฟฟ้า & พลังงาน',
    shortLabel: 'ไฟฟ้า & พลังงาน',
    subCategories: ['electrical', 'solar_cell'],
  },
];

export function getMainCategoryForTrade(trade: TradeCategory): MainCategoryId {
  const found = MAIN_CATEGORIES.find((group) => group.subCategories.includes(trade));
  return found ? found.id : 'network_it';
}

export type RegionZoneId =
  | 'bkk_metro'
  | 'central'
  | 'north'
  | 'northeast'
  | 'east'
  | 'west'
  | 'south';

export interface ProvinceMeta {
  name: string;
  districts: string[];
}

export interface RegionZoneMeta {
  id: RegionZoneId;
  label: string;
  isMetro: boolean;
  maxQuota: number;
  provinces: ProvinceMeta[];
}

export const REGION_ZONES: RegionZoneMeta[] = [
  {
    id: 'bkk_metro',
    label: 'กทม. และปริมณฑล',
    isMetro: true,
    maxQuota: 5,
    provinces: [
      {
        name: 'กรุงเทพมหานคร',
        districts: [
          'เขตบางนา',
          'เขตจตุจักร',
          'เขตลาดพร้าว',
          'เขตห้วยขวาง',
          'เขตวัฒนา',
          'เขตดินแดง',
          'เขตปทุมวัน',
          'เขตคลองเตย',
          'เขตบางแค',
          'เขตบางขุนเทียน',
          'เขตหลักสี่',
          'เขตมีนบุรี',
          'เขตสายไหม',
          'เขตประเวศ',
        ],
      },
      {
        name: 'นนทบุรี',
        districts: [
          'อ.เมืองนนทบุรี',
          'อ.ปากเกร็ด',
          'อ.บางบัวทอง',
          'อ.บางใหญ่',
          'อ.บางกรวย',
          'อ.ไทรน้อย',
        ],
      },
      {
        name: 'สมุทรปราการ',
        districts: [
          'อ.เมืองสมุทรปราการ',
          'อ.บางพลี',
          'อ.พระประแดง',
          'อ.บางบ่อ',
          'อ.บางเสาธง',
          'อ.พระสมุทรเจดีย์',
        ],
      },
      {
        name: 'ปทุมธานี',
        districts: [
          'อ.เมืองปทุมธานี',
          'อ.คลองหลวง',
          'อ.ธัญบุรี',
          'อ.ลำลูกกา',
          'อ.สามโคก',
          'อ.ลาดหลุมแก้ว',
        ],
      },
      {
        name: 'สมุทรสาคร',
        districts: ['อ.เมืองสมุทรสาคร', 'อ.กระทุ่มแบน', 'อ.บ้านแพ้ว'],
      },
      {
        name: 'นครปฐม',
        districts: [
          'อ.เมืองนครปฐม',
          'อ.สามพราน',
          'อ.พุทธมณฑล',
          'อ.นครชัยศรี',
          'อ.กำแพงแสน',
        ],
      },
    ],
  },
  {
    id: 'central',
    label: 'ภาคกลาง',
    isMetro: false,
    maxQuota: 3,
    provinces: [
      {
        name: 'พระนครศรีอยุธยา',
        districts: [
          'อ.พระนครศรีอยุธยา',
          'อ.บางปะอิน',
          'อ.อุทัย',
          'อ.วังน้อย',
          'อ.เสนา',
        ],
      },
      {
        name: 'สระบุรี',
        districts: ['อ.เมืองสระบุรี', 'อ.แก่งคอย', 'อ.หนองแค', 'อ.มวกเหล็ก'],
      },
      {
        name: 'ลพบุรี',
        districts: ['อ.เมืองลพบุรี', 'อ.พัฒนานิคม', 'อ.โคกสำโรง'],
      },
      {
        name: 'สุพรรณบุรี',
        districts: ['อ.เมืองสุพรรณบุรี', 'อ.สองพี่น้อง', 'อ.อู่ทอง'],
      },
      {
        name: 'นครสวรรค์',
        districts: ['อ.เมืองนครสวรรค์', 'อ.ตาคลี', 'อ.พยุหะคีรี'],
      },
    ],
  },
  {
    id: 'north',
    label: 'ภาคเหนือ',
    isMetro: false,
    maxQuota: 3,
    provinces: [
      {
        name: 'เชียงใหม่',
        districts: [
          'อ.เมืองเชียงใหม่',
          'อ.สันทราย',
          'อ.หางดง',
          'อ.สารภี',
          'อ.แม่ริม',
          'อ.ดอยสะเก็ด',
        ],
      },
      {
        name: 'เชียงราย',
        districts: ['อ.เมืองเชียงราย', 'อ.แม่สาย', 'อ.แม่จัน', 'อ.พาน'],
      },
      {
        name: 'ลำปาง',
        districts: ['อ.เมืองลำปาง', 'อ.เกาะคา', 'อ.ห้างฉัตร'],
      },
      {
        name: 'พิษณุโลก',
        districts: ['อ.เมืองพิษณุโลก', 'อ.วังทอง', 'อ.พรหมพิราม'],
      },
    ],
  },
  {
    id: 'northeast',
    label: 'ภาคตะวันออกเฉียงเหนือ',
    isMetro: false,
    maxQuota: 3,
    provinces: [
      {
        name: 'ขอนแก่น',
        districts: [
          'อ.เมืองขอนแก่น',
          'อ.บ้านไผ่',
          'อ.ชุมแพ',
          'อ.น้ำพอง',
        ],
      },
      {
        name: 'นครราชสีมา',
        districts: [
          'อ.เมืองนครราชสีมา',
          'อ.ปากช่อง',
          'อ.สีคิ้ว',
          'อ.โชคชัย',
        ],
      },
      {
        name: 'อุดรธานี',
        districts: ['อ.เมืองอุดรธานี', 'อ.กุมภวาปี', 'อ.บ้านผือ'],
      },
      {
        name: 'อุบลราชธานี',
        districts: ['อ.เมืองอุบลราชธานี', 'อ.วารินชำราบ', 'อ.เดชอุดม'],
      },
    ],
  },
  {
    id: 'east',
    label: 'ภาคตะวันออก',
    isMetro: false,
    maxQuota: 3,
    provinces: [
      {
        name: 'ชลบุรี',
        districts: [
          'อ.เมืองชลบุรี',
          'อ.ศรีราชา',
          'อ.บางละมุง',
          'อ.บ้านบึง',
          'อ.สัตหีบ',
        ],
      },
      {
        name: 'ระยอง',
        districts: [
          'อ.เมืองระยอง',
          'อ.ปลวกแดง',
          'อ.บ้านฉาง',
          'อ.นิคมพัฒนา',
          'อ.แกลง',
        ],
      },
      {
        name: 'ฉะเชิงเทรา',
        districts: ['อ.เมืองฉะเชิงเทรา', 'อ.บางปะกง', 'อ.พนมสารคาม'],
      },
      {
        name: 'จันทบุรี',
        districts: ['อ.เมืองจันทบุรี', 'อ.ขลุง', 'อ.ท่าใหม่'],
      },
    ],
  },
  {
    id: 'west',
    label: 'ภาคตะวันตก',
    isMetro: false,
    maxQuota: 3,
    provinces: [
      {
        name: 'ราชบุรี',
        districts: ['อ.เมืองราชบุรี', 'อ.บ้านโป่ง', 'อ.โพธาราม'],
      },
      {
        name: 'กาญจนบุรี',
        districts: ['อ.เมืองกาญจนบุรี', 'อ.ท่าม่วง', 'อ.ท่ามะกา'],
      },
      {
        name: 'เพชรบุรี',
        districts: ['อ.เมืองเพชรบุรี', 'อ.ชะอำ', 'อ.ท่ายาง'],
      },
      {
        name: 'ประจวบคีรีขันธ์',
        districts: ['อ.เมืองประจวบคีรีขันธ์', 'อ.หัวหิน', 'อ.ปราณบุรี'],
      },
    ],
  },
  {
    id: 'south',
    label: 'ภาคใต้',
    isMetro: false,
    maxQuota: 3,
    provinces: [
      {
        name: 'ภูเก็ต',
        districts: ['อ.เมืองภูเก็ต', 'อ.กะทู้', 'อ.ถลาง'],
      },
      {
        name: 'สงขลา',
        districts: ['อ.เมืองสงขลา', 'อ.หาดใหญ่', 'อ.สะเดา'],
      },
      {
        name: 'สุราษฎร์ธานี',
        districts: ['อ.เมืองสุราษฎร์ธานี', 'อ.เกาะสมุย', 'อ.พุนพิน'],
      },
      {
        name: 'กระบี่',
        districts: ['อ.เมืองกระบี่', 'อ.อ่าวลึก', 'อ.คลองท่อม'],
      },
      {
        name: 'นครศรีธรรมราช',
        districts: ['อ.เมืองนครศรีธรรมราช', 'อ.ทุ่งสง', 'อ.สิชล'],
      },
    ],
  },
];

export interface AreaQuotaInfo {
  used: number;
  max: number;
  available: number;
  isFull: boolean;
}

const SAMPLE_QUOTA_OVERRIDES: Record<string, number> = {
  เขตบางนา: 3,
  'อ.เมืองระยอง': 2,
  เขตจตุจักร: 4,
  เขตลาดพร้าว: 5,
  'อ.ศรีราชา': 3,
  'อ.หาดใหญ่': 2,
  'อ.เมืองเชียงใหม่': 2,
  'อ.บางพลี': 4,
};

function stableHash(input: string): number {
  let hash = 0;
  for (let i = 0; i < input.length; i += 1) {
    hash = (hash * 31 + input.charCodeAt(i)) % 1000003;
  }
  return Math.abs(hash);
}

/**
 * Computes simulated technician quota for a given area & trade.
 * Metro (กทม. และปริมณฑล) caps at 5 per trade; regional provinces cap at 3 per trade.
 */
export function getQuotaForArea(
  zoneId: RegionZoneId,
  provinceName: string,
  districtName: string,
  tradeId: 'all' | TradeCategory
): AreaQuotaInfo {
  const zone = REGION_ZONES.find((z) => z.id === zoneId);
  const max = zone ? zone.maxQuota : 3;

  let used: number;
  if (tradeId === 'all' && districtName in SAMPLE_QUOTA_OVERRIDES) {
    used = Math.min(max, SAMPLE_QUOTA_OVERRIDES[districtName]);
  } else if (tradeId !== 'all' && districtName in SAMPLE_QUOTA_OVERRIDES) {
    const base = SAMPLE_QUOTA_OVERRIDES[districtName];
    const offset = stableHash(`${districtName}:${tradeId}`) % 3;
    used = Math.min(max, Math.max(0, (base + offset) % (max + 1)));
    // Keep the iconic example districts intuitive when viewing general or matching trade
    if (districtName === 'เขตบางนา' && tradeId === 'network') used = 3;
    if (districtName === 'อ.เมืองระยอง' && tradeId === 'network') used = 2;
  } else {
    const key = `${zoneId}|${provinceName}|${districtName}|${tradeId}`;
    // Bias toward 1..max so quota badges look realistic and informative
    used = (stableHash(key) % max) + (stableHash(key + ':z') % 3 === 0 ? 0 : 1);
    used = Math.min(max, Math.max(0, used));
  }

  const available = Math.max(0, max - used);
  return {
    used,
    max,
    available,
    isFull: available === 0,
  };
}

/**
 * Counts REAL verified-only technicians occupying primary quota slots for an area & trade.
 * Enforces:
 *  - Only technicians with profile status === 'approved' AND kycStatus === 'approved' count.
 *  - Each technician consumes at most 1 primary slot (primaryCategory || categories[0]).
 *  - Secondary categories unlocked by Level upgrades do NOT consume quota slots in other trades.
 */
export function getVerifiedQuotaForArea(
  technicians: Array<{
    status: string;
    kycStatus?: string;
    primaryCategory?: TradeCategory;
    categories: TradeCategory[];
    baseZoneId?: string;
    baseProvince?: string;
    baseDistrict?: string;
    serviceArea: string;
  }>,
  zoneId: RegionZoneId,
  provinceName: string,
  districtName: string,
  tradeId: 'all' | TradeCategory
): AreaQuotaInfo {
  const zone = REGION_ZONES.find((z) => z.id === zoneId);
  const max = zone ? zone.maxQuota : 3;

  const coreDistrict = districtName.replace(/^(เขต|อ\.)/, '').trim().toLowerCase();

  const used = technicians.filter((tech) => {
    if (tech.status !== 'approved' || tech.kycStatus !== 'approved') return false;

    const primaryTrade = tech.primaryCategory || tech.categories[0];
    if (tradeId !== 'all' && primaryTrade !== tradeId) return false;

    if (tech.baseDistrict && tech.baseProvince) {
      return tech.baseProvince === provinceName && tech.baseDistrict === districtName;
    }

    const area = (tech.serviceArea || '').toLowerCase();
    if (coreDistrict && area.includes(coreDistrict)) {
      return !provinceName || area.includes(provinceName.toLowerCase()) || area.includes('กทม');
    }
    return false;
  }).length;

  const available = Math.max(0, max - used);
  return {
    used,
    max,
    available,
    isFull: available === 0,
  };
}

/**
 * Matches a technician's free-text serviceArea against the cascading region/province/district filter.
 */
export function matchesServiceArea(
  serviceArea: string,
  zoneId: RegionZoneId | '',
  provinceName: string,
  districtName: string
): boolean {
  if (!zoneId) return true;
  const area = serviceArea.toLowerCase();

  // Technicians covering nationwide match any area filter
  if (area.includes('ทั่วประเทศ')) return true;

  const zone = REGION_ZONES.find((z) => z.id === zoneId);
  if (!zone) return true;

  if (districtName) {
    const coreDistrict = districtName.replace(/^(เขต|อ\.)/, '').trim().toLowerCase();
    if (coreDistrict && area.includes(coreDistrict)) return true;
  }

  if (provinceName) {
    const cleanProv = provinceName.toLowerCase();
    if (area.includes(cleanProv)) return true;
    if (provinceName === 'กรุงเทพมหานคร' && (area.includes('กรุงเทพ') || area.includes('กทม'))) {
      return true;
    }
    if (zone.isMetro && area.includes('ปริมณฑล')) {
      return true;
    }
    return false;
  }

  // Only zone selected: check if any province in the zone matches
  if (zone.isMetro && (area.includes('กรุงเทพ') || area.includes('กทม') || area.includes('ปริมณฑล'))) {
    return true;
  }
  if (zone.id === 'east' && area.includes('ภาคตะวันออก')) return true;
  if (zone.id === 'north' && area.includes('ภาคเหนือ')) return true;
  if (zone.id === 'south' && area.includes('ภาคใต้')) return true;
  if (zone.id === 'northeast' && (area.includes('อีสาน') || area.includes('ตะวันออกเฉียงเหนือ'))) {
    return true;
  }
  if (zone.id === 'central' && area.includes('ภาคกลาง')) return true;
  if (zone.id === 'west' && area.includes('ภาคตะวันตก')) return true;

  return zone.provinces.some((p) => area.includes(p.name.toLowerCase()));
}

export function findZoneByProvince(provinceName: string): RegionZoneMeta | undefined {
  if (!provinceName) return undefined;
  return REGION_ZONES.find((zone) => zone.provinces.some((p) => p.name === provinceName));
}

export function getAllProvincesFlat(): Array<{ zoneId: RegionZoneId; name: string; districts: string[] }> {
  const list: Array<{ zoneId: RegionZoneId; name: string; districts: string[] }> = [];
  for (const zone of REGION_ZONES) {
    for (const prov of zone.provinces) {
      list.push({ zoneId: zone.id, name: prov.name, districts: prov.districts });
    }
  }
  return list;
}

/**
 * Parses a legacy free-text serviceArea string into fixed cascading dropdown values
 * so existing technician profiles pre-fill smoothly when edited.
 */
export function parseServiceAreaToStructured(serviceArea: string): {
  zoneId: '' | RegionZoneId;
  province: string;
  district: string;
  extraProvinces: string[];
} {
  const raw = (serviceArea || '').trim();
  const normalized = raw.toLowerCase();
  if (!raw) {
    return { zoneId: '', province: '', district: '', extraProvinces: [] };
  }

  const matchedProvinces: Array<{ zoneId: RegionZoneId; name: string; districts: string[] }> = [];
  const allProvs = getAllProvincesFlat();

  for (const prov of allProvs) {
    if (normalized.includes(prov.name.toLowerCase())) {
      matchedProvinces.push(prov);
    } else if (
      prov.name === 'กรุงเทพมหานคร' &&
      (normalized.includes('กรุงเทพ') || normalized.includes('กทม'))
    ) {
      matchedProvinces.push(prov);
    }
  }

  let matchedDistrict = '';
  let primaryProv = matchedProvinces[0] || null;

  // Try matching a specific district across matched provinces (or all provinces)
  const searchPool = matchedProvinces.length > 0 ? matchedProvinces : allProvs;
  for (const prov of searchPool) {
    const foundDist = prov.districts.find((d) => {
      const core = d.replace(/^(เขต|อ\.)/, '').trim().toLowerCase();
      return core.length >= 2 && normalized.includes(core);
    });
    if (foundDist) {
      matchedDistrict = foundDist;
      primaryProv = prov;
      break;
    }
  }

  if (!primaryProv) {
    return { zoneId: '', province: '', district: '', extraProvinces: [] };
  }

  const extraProvinces = matchedProvinces
    .map((p) => p.name)
    .filter((name) => name !== primaryProv.name);

  return {
    zoneId: primaryProv.zoneId,
    province: primaryProv.name,
    district: matchedDistrict,
    extraProvinces: Array.from(new Set(extraProvinces)),
  };
}

/**
 * Formats structured service area selections into a canonical display string.
 */
export function formatStructuredServiceArea(params: {
  baseProvince: string;
  baseDistrict: string;
  serviceRadiusKm: number;
  extraProvinces?: string[];
}): string {
  const { baseProvince, baseDistrict, serviceRadiusKm, extraProvinces = [] } = params;
  const cleanedExtras = Array.from(
    new Set(extraProvinces.map((p) => p.trim()).filter((p) => p && p !== baseProvince))
  );

  const basePart = [baseDistrict.trim(), baseProvince.trim()].filter(Boolean).join(', ');

  if (serviceRadiusKm === 0) {
    return basePart ? `${basePart} (รับงานทั่วประเทศ)` : 'ทั่วประเทศ';
  }
  if (!basePart) {
    return cleanedExtras.join(', ');
  }
  if (cleanedExtras.length === 0) {
    return basePart;
  }
  return `${basePart} และ ${cleanedExtras.join(', ')}`;
}

/**
 * Matches a technician against the customer's cascading region/province/district filter.
 * Prefers fixed structured fields (baseZoneId, baseProvince, baseDistrict, serviceProvinces),
 * falling back to legacy free-text serviceArea matching for older records.
 */
export function matchesTechnicianArea(
  tech: {
    serviceArea: string;
    serviceRadiusKm?: number;
    baseZoneId?: string;
    baseProvince?: string;
    baseDistrict?: string;
    serviceProvinces?: string[];
  },
  zoneId: RegionZoneId | '',
  provinceName: string,
  districtName: string
): boolean {
  if (!zoneId) return true;

  // Nationwide coverage matches every area filter
  if (tech.serviceRadiusKm === 0 || tech.serviceArea.toLowerCase().includes('ทั่วประเทศ')) {
    return true;
  }

  const hasStructuredBase = Boolean(tech.baseZoneId || tech.baseProvince);
  if (!hasStructuredBase) {
    return matchesServiceArea(tech.serviceArea, zoneId, provinceName, districtName);
  }

  const coveredProvinces = new Set<string>([
    ...(tech.baseProvince ? [tech.baseProvince] : []),
    ...(Array.isArray(tech.serviceProvinces) ? tech.serviceProvinces : []),
  ]);

  if (districtName) {
    if (tech.baseDistrict && tech.baseDistrict === districtName && tech.baseProvince === provinceName) {
      return true;
    }
    // Technicians covering the same province (without restricting to a different district) also match
    if (provinceName && coveredProvinces.has(provinceName)) {
      return true;
    }
    return false;
  }

  if (provinceName) {
    return coveredProvinces.has(provinceName);
  }

  // Only zone selected
  if (tech.baseZoneId === zoneId) return true;
  const zone = REGION_ZONES.find((z) => z.id === zoneId);
  if (!zone) return true;
  return zone.provinces.some((p) => coveredProvinces.has(p.name));
}

