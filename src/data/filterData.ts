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
