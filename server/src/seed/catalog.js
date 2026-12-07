// Demo data for a wholesale grocery business. Prices are integer paise.
// [name, sku, category, unit, costRupees, sellRupees, taxPercent, lowStockLevel, openingStock]
export const CATEGORIES = ['Grains and flour', 'Pulses', 'Oils and ghee', 'Sugar and salt', 'Tea and drinks', 'Household'];

export const PRODUCTS = [
  ['Basmati Rice 25kg', 'RICE-BAS-25', 0, 'bag', 1650, 1890, 5, 10, 0],
  ['Sona Masoori Rice 26kg', 'RICE-SON-26', 0, 'bag', 1180, 1340, 5, 10, 0],
  ['Wheat Flour (Atta) 10kg', 'ATTA-10', 0, 'bag', 340, 392, 0, 20, 0],
  ['Wheat Flour (Atta) 5kg', 'ATTA-5', 0, 'bag', 175, 204, 0, 30, 0],
  ['Maida 25kg', 'MAIDA-25', 0, 'bag', 820, 940, 0, 8, 0],
  ['Suji (Semolina) 10kg', 'SUJI-10', 0, 'bag', 360, 415, 0, 8, 0],
  ['Besan 5kg', 'BESAN-5', 0, 'bag', 395, 450, 0, 10, 0],
  ['Poha 1kg', 'POHA-1', 0, 'pack', 48, 60, 0, 40, 0],
  ['Toor Dal 30kg', 'DAL-TOOR-30', 1, 'bag', 3650, 4150, 0, 6, 0],
  ['Moong Dal 30kg', 'DAL-MOONG-30', 1, 'bag', 3420, 3890, 0, 6, 0],
  ['Chana Dal 30kg', 'DAL-CHANA-30', 1, 'bag', 2640, 2990, 0, 6, 0],
  ['Masoor Dal 30kg', 'DAL-MASOOR-30', 1, 'bag', 2480, 2840, 0, 6, 0],
  ['Urad Dal 30kg', 'DAL-URAD-30', 1, 'bag', 3880, 4400, 0, 5, 0],
  ['Rajma 1kg', 'RAJMA-1', 1, 'pack', 118, 140, 0, 30, 0],
  ['Kala Chana 1kg', 'CHANA-K-1', 1, 'pack', 82, 98, 0, 30, 0],
  ['Mustard Oil 15L Tin', 'OIL-MUS-15', 2, 'tin', 2180, 2420, 5, 8, 0],
  ['Soybean Oil 15L Tin', 'OIL-SOY-15', 2, 'tin', 1640, 1820, 5, 8, 0],
  ['Sunflower Oil 1L', 'OIL-SUN-1', 2, 'box', 1260, 1410, 5, 12, 0],
  ['Refined Palm Oil 15kg', 'OIL-PALM-15', 2, 'tin', 1480, 1650, 5, 6, 0],
  ['Desi Ghee 1kg', 'GHEE-1', 2, 'pack', 520, 585, 12, 20, 0],
  ['Desi Ghee 5L Tin', 'GHEE-5', 2, 'tin', 2480, 2790, 12, 6, 0],
  ['Sugar 50kg', 'SUGAR-50', 3, 'bag', 2150, 2340, 0, 10, 0],
  ['Sugar 1kg', 'SUGAR-1', 3, 'pack', 43, 48, 0, 60, 0],
  ['Iodised Salt 1kg', 'SALT-1', 3, 'pack', 16, 20, 0, 80, 0],
  ['Rock Salt 1kg', 'SALT-R-1', 3, 'pack', 24, 30, 0, 40, 0],
  ['Jaggery (Gur) 40kg', 'GUR-40', 3, 'bag', 1560, 1760, 0, 5, 0],
  ['Tea Leaves 1kg', 'TEA-1', 4, 'pack', 238, 275, 5, 25, 0],
  ['Tea Leaves 250g', 'TEA-250', 4, 'pack', 64, 76, 5, 50, 0],
  ['Instant Coffee 100g', 'COFFEE-100', 4, 'jar', 168, 198, 18, 20, 0],
  ['Glucose Biscuits 12 pack', 'BISC-GLU-12', 4, 'box', 108, 126, 18, 30, 0],
  ['Detergent Powder 1kg', 'DET-1', 5, 'pack', 82, 98, 18, 40, 0],
  ['Detergent Bar 12 pack', 'DET-BAR-12', 5, 'box', 138, 164, 18, 25, 0],
  ['Bathing Soap 4 pack', 'SOAP-4', 5, 'pack', 96, 116, 18, 30, 0],
  ['Dishwash Liquid 1L', 'DISH-1', 5, 'bottle', 98, 118, 18, 25, 0],
  ['Phenyl 5L', 'PHENYL-5', 5, 'can', 180, 214, 18, 12, 0],
  ['Matchbox 10 pack', 'MATCH-10', 5, 'pack', 14, 18, 12, 100, 0],
  ['Agarbatti 12 pack', 'AGAR-12', 5, 'box', 36, 46, 12, 40, 0],
];

// [name, company, city, creditLimitRupees | null]
export const CUSTOMERS = [
  ['Gupta General Store', 'Gupta Kirana', 'Varanasi', 60000],
  ['Verma Provision', 'Verma and Sons', 'Mirzapur', 40000],
  ['Singh Supermart', 'Singh Retail', 'Jaunpur', 120000],
  ['Pandey Kirana', null, 'Ghazipur', 25000],
  ['Mishra Traders', 'Mishra Wholesale', 'Allahabad', 150000],
  ['Yadav Dairy and General', null, 'Azamgarh', 30000],
  ['Tiwari Bhandar', 'Tiwari Enterprises', 'Chandauli', 50000],
  ['Khan Departmental Store', 'Khan Bros', 'Varanasi', 80000],
  ['Jaiswal Stores', null, 'Bhadohi', 20000],
  ['Maurya Super Bazaar', 'Maurya Group', 'Sonbhadra', 100000],
  ['Chauhan Mart', null, 'Ballia', 35000],
  ['Srivastava Kirana', 'Srivastava Co.', 'Varanasi', null],
];

// [name, city, categoryIndexes]
export const SUPPLIERS = [
  ['Annapurna Agro Foods', 'Kanpur', [0, 1]],
  ['Ganga Oil Mills', 'Lucknow', [2]],
  ['Shree Sugar and Salt Co.', 'Muzaffarnagar', [3]],
  ['Himalayan Tea Traders', 'Siliguri', [4]],
  ['Bharat Home Products', 'Noida', [5]],
];
