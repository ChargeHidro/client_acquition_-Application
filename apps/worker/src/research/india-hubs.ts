export const ALL_INDIA = "All India";

const ALL_INDIA_NAMES = new Set(["all india", "india", "pan india", "pan-india"]);

export const INDUSTRIAL_AREAS: Record<string, string[]> = {
  gurugram: ["IMT Manesar", "Udyog Vihar Gurugram", "Sector 37 Gurugram", "Pace City Gurugram"],
  noida: ["Sector 63 Noida", "Phase 2 Noida", "Ecotech Greater Noida"],
  delhi: ["Okhla Industrial Area", "Bawana Industrial Area", "Mayapuri Industrial Area"],
  faridabad: ["Sector 24 Faridabad", "Ballabgarh Faridabad"],
  pune: ["Chakan MIDC", "Bhosari MIDC", "Pimpri Chinchwad MIDC"],
  chennai: ["Ambattur Industrial Estate", "Guindy Industrial Estate", "Oragadam"],
  bengaluru: ["Peenya Industrial Area", "Bommasandra Industrial Area", "Jigani"],
  ahmedabad: ["Naroda GIDC", "Vatva GIDC", "Changodar"],
  mumbai: ["MIDC Andheri", "TTC Industrial Area Navi Mumbai", "Wagle Estate Thane"],
  hyderabad: ["Jeedimetla Industrial Area", "Balanagar Industrial Area", "Patancheru"],
  ludhiana: ["Focal Point Ludhiana"],
  rajkot: ["Aji GIDC Rajkot", "Shapar Veraval Rajkot"],
  coimbatore: ["SIDCO Kurichi Coimbatore", "Ganapathy Coimbatore"],
  aurangabad: ["Waluj MIDC Aurangabad", "Chikalthana MIDC Aurangabad"],
  hosur: ["SIPCOT Hosur"],
  nashik: ["Satpur MIDC Nashik", "Ambad MIDC Nashik"],
  nagpur: ["Butibori MIDC Nagpur", "Hingna MIDC Nagpur"],
  indore: ["Pithampur Indore", "Sanwer Road Indore"],
  jaipur: ["Sitapura Industrial Area Jaipur", "VKI Area Jaipur"],
  surat: ["Sachin GIDC Surat", "Pandesara GIDC Surat"],
  vapi: ["Vapi GIDC"],
  ankleshwar: ["Ankleshwar GIDC"],
  vadodara: ["Makarpura GIDC Vadodara"],
  baddi: ["Baddi Industrial Area"],
  jamshedpur: ["Adityapur Industrial Area"],
  kolkata: ["Howrah Industrial Area"],
};

const HUBS_BY_INDUSTRY: [RegExp, string[]][] = [
  [
    /textile|garment|apparel|fabric|yarn|knit|hosiery|weav/i,
    [
      "Tiruppur",
      "Surat",
      "Ludhiana",
      "Panipat",
      "Bhiwandi",
      "Erode",
      "Coimbatore",
      "Jaipur",
      "Ahmedabad",
      "Kolkata",
    ],
  ],
  [
    /pharma|chemical|drug|formulation|bulk drug/i,
    ["Baddi", "Vapi", "Ahmedabad", "Hyderabad", "Ankleshwar", "Vadodara", "Aurangabad", "Mumbai"],
  ],
  [
    /auto|engineering|forg|casting|machin|fabricat|metal|steel|tool|precision|component/i,
    [
      "Pune",
      "Chennai",
      "Gurugram",
      "Aurangabad",
      "Hosur",
      "Rajkot",
      "Ludhiana",
      "Coimbatore",
      "Faridabad",
      "Nashik",
      "Jamshedpur",
      "Bengaluru",
    ],
  ],
  [
    /plastic|packag|polymer|moulding|molding/i,
    ["Ahmedabad", "Mumbai", "Delhi", "Chennai", "Kolkata", "Hyderabad", "Vapi"],
  ],
  [
    /food|agro|spice|dairy|rice|snack|beverage/i,
    ["Indore", "Ludhiana", "Nagpur", "Kochi", "Hyderabad", "Pune", "Ahmedabad"],
  ],
  [
    /logistic|transport|freight|warehous|courier|fleet|shipping/i,
    ["Mumbai", "Delhi", "Chennai", "Kolkata", "Bengaluru", "Ahmedabad", "Hyderabad", "Nagpur"],
  ],
  [
    /school|college|coaching|institute|education|academy/i,
    ["Kota", "Jaipur", "Indore", "Lucknow", "Patna", "Pune", "Hyderabad", "Bhopal"],
  ],
  [
    /hospital|clinic|diagnostic|health|pathology|lab/i,
    ["Jaipur", "Indore", "Lucknow", "Coimbatore", "Nagpur", "Ludhiana", "Surat", "Kochi"],
  ],
];

const DEFAULT_HUBS = [
  "Pune",
  "Ahmedabad",
  "Coimbatore",
  "Ludhiana",
  "Indore",
  "Rajkot",
  "Nagpur",
  "Jaipur",
  "Surat",
  "Hyderabad",
  "Chennai",
  "Gurugram",
];

export function isAllIndia(area: string): boolean {
  return ALL_INDIA_NAMES.has(area.trim().toLowerCase());
}

export function hubsFor(industry: string): string[] {
  return HUBS_BY_INDUSTRY.find(([pattern]) => pattern.test(industry))?.[1] ?? DEFAULT_HUBS;
}

export function industrialAreasOf(city: string): string[] {
  return INDUSTRIAL_AREAS[city.trim().toLowerCase()] ?? [];
}

export function allHubCities(): string[] {
  const cities = [...HUBS_BY_INDUSTRY.flatMap(([, hubs]) => hubs), ...DEFAULT_HUBS];
  return [...new Set(cities)];
}
