/**
 * Seed catalogue data.
 *
 * The products mirror the nine items currently hard-coded in the Next.js
 * products page, so switching the frontend over to the API renders the same
 * store rather than an empty grid.
 */

export const categories = [
  { slug: 'herbal-supplements', name: 'Herbal Supplements', icon: 'Leaf', sortOrder: 1,
    description: 'Classical Ayurvedic herbs in convenient capsule and powder form.' },
  { slug: 'oils-massage-oils', name: 'Oils & Massage Oils', icon: 'Droplet', sortOrder: 2,
    description: 'Cold-pressed and herb-infused oils for abhyanga, hair and cooking.' },
  { slug: 'skin-care', name: 'Skin Care', icon: 'Sparkles', sortOrder: 3,
    description: 'Gentle, plant-based cleansers and moisturisers for every dosha.' },
  { slug: 'hair-care', name: 'Hair Care', icon: 'Wind', sortOrder: 4,
    description: 'Traditional formulations for scalp health, growth and shine.' },
  { slug: 'digestive-health', name: 'Digestive Health', icon: 'Flame', sortOrder: 5,
    description: 'Support for agni — the digestive fire at the centre of Ayurvedic health.' },
  { slug: 'stress-relief', name: 'Stress Relief', icon: 'Moon', sortOrder: 6,
    description: 'Adaptogens and calming herbs for rest and resilience.' },
  { slug: 'immunity-boosters', name: 'Immunity Boosters', icon: 'Shield', sortOrder: 7,
    description: 'Rasayana formulations that build ojas and natural defence.' },
];

/** Unsplash URLs match the images the frontend already references. */
const IMG = {
  herbs: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=800&q=80',
  oil: 'https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?auto=format&fit=crop&w=800&q=80',
  botanical: 'https://images.unsplash.com/photo-1607619056574-7b8d3ee536b5?auto=format&fit=crop&w=800&q=80',
};

export const products = [
  {
    slug: 'triphala-powder', sku: 'AYU-TRI-100', name: 'Triphala Powder',
    categorySlug: 'digestive-health',
    shortDescription: 'Traditional Ayurvedic formula for digestive health and detoxification',
    description:
      'Triphala — literally "three fruits" — combines Amalaki, Bibhitaki and Haritaki in the classical ' +
      'proportion. Used for centuries as a gentle daily cleanser, it supports regular elimination, ' +
      'nutrient absorption and the natural detoxification pathways without the harshness of a stimulant laxative.',
    price: 399, compareAtPrice: 499, costPrice: 180,
    stockQuantity: 120, badge: 'Bestseller', isFeatured: true,
    benefits: ['Supports healthy digestion', 'Gentle daily detoxification', 'Promotes regular elimination', 'Rich in natural vitamin C'],
    ingredients: 'Amalaki (Emblica officinalis), Bibhitaki (Terminalia bellirica), Haritaki (Terminalia chebula)',
    usageInstructions: 'Mix 1 teaspoon in warm water and drink before bed, or as directed by your practitioner.',
    dosage: '3-5 g once daily', weightGrams: 100, unitLabel: '100 g jar',
    image: IMG.herbs, rating: 4.8,
  },
  {
    slug: 'ashwagandha-capsules', sku: 'AYU-ASH-60', name: 'Ashwagandha Capsules',
    categorySlug: 'stress-relief',
    shortDescription: 'Powerful adaptogen for stress relief, energy, and vitality',
    description:
      'Ashwagandha (Withania somnifera) is the best studied adaptogen in the Ayurvedic pharmacopoeia. ' +
      'Our KSM-66 grade root extract is standardised to 5% withanolides and supports a balanced ' +
      'stress response, steady daytime energy and deeper sleep.',
    price: 599, compareAtPrice: 749, costPrice: 260,
    stockQuantity: 85, badge: 'Top Rated', isFeatured: true,
    benefits: ['Reduces everyday stress', 'Supports restful sleep', 'Builds strength and stamina', 'Standardised 5% withanolides'],
    ingredients: 'Ashwagandha root extract (KSM-66) 600 mg, vegetarian capsule shell',
    usageInstructions: 'Take one capsule twice daily after meals with warm water or milk.',
    dosage: '1 capsule twice daily', weightGrams: 60, unitLabel: '60 capsules',
    image: IMG.herbs, rating: 4.9,
  },
  {
    slug: 'cold-pressed-sesame-oil', sku: 'AYU-SES-500', name: 'Cold-Pressed Sesame Oil',
    categorySlug: 'oils-massage-oils',
    shortDescription: 'Pure sesame oil for massage, cooking, and skin care',
    description:
      'The classical base oil of Ayurveda, cold-pressed from single-origin white sesame seeds so the ' +
      'nutrients survive extraction. Warming and grounding, it is the traditional choice for abhyanga ' +
      '(self-massage), particularly for Vata constitutions and in the cooler months.',
    price: 299, costPrice: 140,
    stockQuantity: 200, unitLabel: '500 ml bottle',
    benefits: ['Deeply nourishing for dry skin', 'Ideal for daily abhyanga', 'Unrefined and chemical-free', 'Food grade — safe for cooking'],
    ingredients: '100% cold-pressed Sesamum indicum seed oil',
    usageInstructions: 'Warm gently before applying. Massage into skin for 10-15 minutes before bathing.',
    weightGrams: 500, image: IMG.oil, rating: 4.7,
  },
  {
    slug: 'brahmi-hair-oil', sku: 'AYU-BRA-200', name: 'Brahmi Hair Oil',
    categorySlug: 'hair-care',
    shortDescription: 'Nourishing hair oil for strength, growth, and shine',
    description:
      'Brahmi, Bhringraj and Amla slow-infused into a coconut and sesame base over three days. ' +
      'Traditionally used to cool the scalp, reduce hair fall and support natural pigment — and, in the ' +
      'classical texts, to quiet an overactive mind before sleep.',
    price: 449, compareAtPrice: 549, costPrice: 195,
    stockQuantity: 64, badge: 'New',
    benefits: ['Reduces hair fall', 'Cools and soothes the scalp', 'Adds natural shine', 'Supports restful sleep'],
    ingredients: 'Coconut oil, sesame oil, Brahmi, Bhringraj, Amla, Neem, Curry leaf',
    usageInstructions: 'Massage into the scalp 1-2 hours before washing, or leave overnight. Use 2-3 times weekly.',
    weightGrams: 200, unitLabel: '200 ml bottle', image: IMG.botanical, rating: 4.6,
  },
  {
    slug: 'neem-tulsi-face-wash', sku: 'AYU-NTF-150', name: 'Neem & Tulsi Face Wash',
    categorySlug: 'skin-care',
    shortDescription: 'Purifying face wash for clear, glowing skin',
    description:
      'A soap-free, sulphate-free cleanser built around Neem and Tulsi, the two herbs Ayurveda reaches ' +
      'for first when skin is congested. Clears excess oil and impurities while aloe and rose water keep ' +
      'the skin barrier intact rather than stripped.',
    price: 249, costPrice: 95,
    stockQuantity: 150, unitLabel: '150 ml tube',
    benefits: ['Clears excess oil and congestion', 'Soap-free and sulphate-free', 'Calms blemish-prone skin', 'Suitable for daily use'],
    ingredients: 'Aloe vera juice, Neem extract, Tulsi extract, rose water, vegetable glycerin',
    usageInstructions: 'Massage a small amount onto damp skin, then rinse. Use morning and evening.',
    weightGrams: 150, image: IMG.botanical, rating: 4.5,
  },
  {
    slug: 'chyawanprash', sku: 'AYU-CHY-500', name: 'Chyawanprash',
    categorySlug: 'immunity-boosters',
    shortDescription: 'Traditional Ayurvedic jam for immunity and vitality',
    description:
      'The classical rasayana: over forty herbs slow-cooked with Amla and wild honey in a copper vessel, ' +
      'following the method described in the Charaka Samhita. A spoonful each morning is the traditional ' +
      'way to build ojas — the body’s reserve of vitality and immune strength.',
    price: 349, compareAtPrice: 429, costPrice: 160,
    stockQuantity: 90, badge: 'Bestseller', isFeatured: true,
    benefits: ['Builds natural immunity', 'Rich in vitamin C from Amla', 'Supports respiratory health', 'Traditional 40+ herb recipe'],
    ingredients: 'Amla, honey, ghee, sesame oil, Ashwagandha, Pippali, Cardamom, and 35 further classical herbs',
    usageInstructions: 'Take 1-2 teaspoons each morning, ideally with warm milk.',
    dosage: '1-2 tsp daily', weightGrams: 500, unitLabel: '500 g jar',
    image: IMG.herbs, rating: 4.8,
  },
  {
    slug: 'shilajit-resin', sku: 'AYU-SHI-20', name: 'Shilajit Resin',
    categorySlug: 'herbal-supplements',
    shortDescription: 'Pure Himalayan Shilajit for strength and stamina',
    description:
      'Hand-purified resin collected above 16,000 feet in the Nepal Himalaya, filtered through the ' +
      'traditional Suryatapi (sun-drying) method rather than heat-processed. Lab-tested for heavy metals ' +
      'on every batch, with fulvic acid content verified at 70%+.',
    price: 899, compareAtPrice: 1199, costPrice: 420,
    stockQuantity: 35, badge: 'Premium', isFeatured: true, lowStockThreshold: 10,
    benefits: ['70%+ fulvic acid content', 'Supports stamina and endurance', 'Heavy-metal tested each batch', 'Sun-dried, never heat-processed'],
    ingredients: '100% purified Himalayan Shilajit resin',
    usageInstructions: 'Dissolve a pea-sized portion (300-500 mg) in warm water or milk each morning.',
    dosage: '300-500 mg daily', weightGrams: 20, unitLabel: '20 g jar',
    image: IMG.herbs, rating: 4.9,
  },
  {
    slug: 'aloe-vera-gel', sku: 'AYU-ALO-200', name: 'Aloe Vera Gel',
    categorySlug: 'skin-care',
    shortDescription: 'Pure aloe vera for skin hydration and soothing',
    description:
      'Cold-processed inner-leaf gel at 99% purity, with nothing added but a trace of natural ' +
      'preservative. Cooling and anti-inflammatory — Ayurveda’s standard answer to sunburn, rashes and ' +
      'any Pitta-aggravated skin condition.',
    price: 199, costPrice: 70,
    stockQuantity: 180, unitLabel: '200 ml jar',
    benefits: ['99% pure inner-leaf gel', 'Soothes sunburn and irritation', 'Lightweight daily hydration', 'No artificial colour or fragrance'],
    ingredients: 'Aloe barbadensis leaf gel (99%), natural preservative',
    usageInstructions: 'Apply a thin layer to clean skin as often as needed. Keeps well refrigerated.',
    weightGrams: 200, image: IMG.botanical, rating: 4.4,
  },
  {
    slug: 'gokshura-capsules', sku: 'AYU-GOK-60', name: 'Gokshura Capsules',
    categorySlug: 'herbal-supplements',
    shortDescription: 'Natural support for reproductive health and vitality',
    description:
      'Gokshura (Tribulus terrestris) is classically used as both a rejuvenative and a diuretic, ' +
      'supporting urinary tract function, reproductive health and muscular strength. Our extract is ' +
      'standardised to 40% saponins from whole fruit.',
    price: 499, costPrice: 220,
    stockQuantity: 72, unitLabel: '60 capsules',
    benefits: ['Supports reproductive health', 'Promotes urinary tract comfort', 'Aids muscular strength', 'Standardised 40% saponins'],
    ingredients: 'Gokshura fruit extract 500 mg, vegetarian capsule shell',
    usageInstructions: 'Take one capsule twice daily after meals, or as directed.',
    dosage: '1 capsule twice daily', weightGrams: 60, image: IMG.herbs, rating: 4.7,
  },
];

export const coupons = [
  { code: 'WELCOME10', description: '10% off your first order', discountType: 'percentage',
    discountValue: 10, minOrderAmount: 500, maxDiscountAmount: 300, usageLimitPerUser: 1 },
  { code: 'AYURVEDA200', description: 'Rs. 200 off orders above Rs. 2000', discountType: 'fixed',
    discountValue: 200, minOrderAmount: 2000, usageLimitPerUser: 3 },
  { code: 'FESTIVE25', description: 'Festive season — 25% off', discountType: 'percentage',
    discountValue: 25, minOrderAmount: 1500, maxDiscountAmount: 1000, usageLimit: 500, usageLimitPerUser: 1 },
];
