/**
 * Seed CMS content.
 *
 * These rows are what make the storefront editable: every string the admin can
 * change is registered here with a label and an input type, which is what the
 * CMS uses to render its forms. The values match the copy currently hard-coded
 * in the Next.js pages.
 */

export const settings = [
  // ── Store identity ────────────────────────────────────────────────────────
  { key: 'store_name', value: 'AyurVeda Store', group: 'general', label: 'Store name', inputType: 'text', sortOrder: 1 },
  { key: 'store_tagline', value: 'Ancient Wisdom for Modern Wellness', group: 'general', label: 'Tagline', inputType: 'text', sortOrder: 2 },
  { key: 'store_description', value: 'Discover authentic Ayurvedic products for natural wellness and holistic health. Shop premium herbs, oils, and supplements.', group: 'general', label: 'Meta description', inputType: 'textarea', helpText: 'Used as the default SEO description across the site.', sortOrder: 3 },
  { key: 'store_logo_url', value: '', group: 'general', label: 'Logo', inputType: 'image', helpText: 'Leave blank to use the leaf icon.', sortOrder: 4 },

  // ── Contact ───────────────────────────────────────────────────────────────
  { key: 'contact_email', value: 'hello@ayurveda.com', group: 'contact', label: 'Public email', inputType: 'email', sortOrder: 1 },
  { key: 'contact_phone', value: '+977 98XXXXXXXX', group: 'contact', label: 'Phone number', inputType: 'text', sortOrder: 2 },
  { key: 'contact_address', value: 'Kathmandu, Nepal', group: 'contact', label: 'Address', inputType: 'textarea', sortOrder: 3 },
  { key: 'contact_hours', value: 'Sun-Fri, 9:00 AM - 6:00 PM', group: 'contact', label: 'Opening hours', inputType: 'text', sortOrder: 4 },
  { key: 'support_email', value: 'support@ayurveda.com', group: 'contact', label: 'Support email', inputType: 'email', sortOrder: 5 },

  // ── Social ────────────────────────────────────────────────────────────────
  { key: 'social_facebook', value: 'https://facebook.com/', group: 'social', label: 'Facebook URL', inputType: 'url', sortOrder: 1 },
  { key: 'social_instagram', value: 'https://instagram.com/', group: 'social', label: 'Instagram URL', inputType: 'url', sortOrder: 2 },
  { key: 'social_youtube', value: '', group: 'social', label: 'YouTube URL', inputType: 'url', sortOrder: 3 },
  { key: 'social_whatsapp', value: '', group: 'social', label: 'WhatsApp number', inputType: 'text', helpText: 'Digits only, including country code.', sortOrder: 4 },

  // ── Commerce ──────────────────────────────────────────────────────────────
  { key: 'currency_symbol', value: 'Rs.', group: 'commerce', label: 'Currency symbol', inputType: 'text', sortOrder: 1 },
  { key: 'free_shipping_threshold', value: 2000, group: 'commerce', label: 'Free shipping above', inputType: 'number', helpText: 'Order value at which shipping becomes free.', sortOrder: 2 },
  { key: 'shipping_flat_rate', value: 150, group: 'commerce', label: 'Flat shipping rate', inputType: 'number', sortOrder: 3 },
  { key: 'tax_percent', value: 13, group: 'commerce', label: 'VAT / tax percent', inputType: 'number', sortOrder: 4 },
  { key: 'cod_enabled', value: true, group: 'commerce', label: 'Cash on delivery', inputType: 'boolean', sortOrder: 5 },

  // ── Announcement bar ──────────────────────────────────────────────────────
  { key: 'announcement_enabled', value: true, group: 'announcement', label: 'Show announcement bar', inputType: 'boolean', sortOrder: 1 },
  { key: 'announcement_text', value: 'Free shipping on orders above Rs. 2000 — shop now', group: 'announcement', label: 'Announcement text', inputType: 'text', sortOrder: 2 },
  { key: 'announcement_link', value: '/products', group: 'announcement', label: 'Announcement link', inputType: 'text', sortOrder: 3 },

  // ── Private (never exposed by the public API) ─────────────────────────────
  { key: 'order_notification_email', value: 'orders@ayurveda.com', group: 'internal', label: 'Order notification inbox', inputType: 'email', isPublic: false, helpText: 'Where new-order alerts are sent.', sortOrder: 1 },
  { key: 'low_stock_alert_enabled', value: true, group: 'internal', label: 'Low stock alerts', inputType: 'boolean', isPublic: false, sortOrder: 2 },
];

export const contentBlocks = [
  // ── Home: hero ────────────────────────────────────────────────────────────
  { page: 'home', key: 'hero_eyebrow', label: 'Hero badge text', blockType: 'text', sortOrder: 1,
    value: '100% Natural & Authentic Ayurveda' },
  { page: 'home', key: 'hero_title', label: 'Hero heading', blockType: 'text', sortOrder: 2,
    value: 'Ancient Wisdom for' },
  { page: 'home', key: 'hero_title_accent', label: 'Hero heading (highlighted line)', blockType: 'text', sortOrder: 3,
    value: 'Modern Wellness' },
  { page: 'home', key: 'hero_subtitle', label: 'Hero paragraph', blockType: 'textarea', sortOrder: 4,
    value: 'Discover premium Ayurvedic products crafted with traditional recipes and pure, natural ingredients. Embrace a holistic approach to health and wellness.' },
  { page: 'home', key: 'hero_primary_cta', label: 'Primary button', blockType: 'json', sortOrder: 5,
    value: { label: 'Shop Now', href: '/products' } },
  { page: 'home', key: 'hero_secondary_cta', label: 'Secondary button', blockType: 'json', sortOrder: 6,
    value: { label: 'Learn More', href: '/about' } },
  { page: 'home', key: 'hero_image', label: 'Hero image', blockType: 'image', sortOrder: 7,
    value: 'https://images.unsplash.com/photo-1607619056574-7b8d3ee536b5?auto=format&fit=crop&w=1000&q=80' },
  { page: 'home', key: 'hero_social_proof', label: 'Social proof line', blockType: 'text', sortOrder: 8,
    value: 'Trusted by 10,000+ customers' },

  // ── Home: feature cards ───────────────────────────────────────────────────
  { page: 'home', key: 'feature_cards', label: 'Feature cards', blockType: 'list', sortOrder: 10,
    helpText: 'The reassurance row under the hero. Icon names come from lucide-react.',
    value: [
      { icon: 'Leaf', title: '100% Natural', description: 'Sourced from certified organic farms with no synthetic additives.' },
      { icon: 'Shield', title: 'Lab Tested', description: 'Every batch screened for purity and heavy metals.' },
      { icon: 'Truck', title: 'Free Delivery', description: 'Complimentary shipping on orders above Rs. 2000.' },
      { icon: 'Heart', title: 'Made with Care', description: 'Traditional methods, small batches, honest ingredients.' },
    ] },

  // ── Home: stats ───────────────────────────────────────────────────────────
  { page: 'home', key: 'stats', label: 'Statistics row', blockType: 'list', sortOrder: 11,
    value: [
      { value: '10,000+', label: 'Happy Customers' },
      { value: '50+', label: 'Authentic Products' },
      { value: '5000+', label: 'Years of Wisdom' },
      { value: '4.8/5', label: 'Average Rating' },
    ] },

  { page: 'home', key: 'featured_section_title', label: 'Featured section heading', blockType: 'text', sortOrder: 12,
    value: 'Our Bestsellers' },
  { page: 'home', key: 'featured_section_subtitle', label: 'Featured section subheading', blockType: 'text', sortOrder: 13,
    value: 'The formulations our customers return to again and again' },

  { page: 'home', key: 'newsletter_title', label: 'Newsletter heading', blockType: 'text', sortOrder: 20,
    value: 'Join the AyurVeda Circle' },
  { page: 'home', key: 'newsletter_subtitle', label: 'Newsletter subheading', blockType: 'text', sortOrder: 21,
    value: 'Seasonal wellness tips, new arrivals and subscriber-only offers. No spam, ever.' },

  // ── About page ────────────────────────────────────────────────────────────
  { page: 'about', key: 'hero_title', label: 'About heading', blockType: 'text', sortOrder: 1,
    value: 'Our Story' },
  { page: 'about', key: 'hero_subtitle', label: 'About subheading', blockType: 'textarea', sortOrder: 2,
    value: 'Bringing the authentic Ayurvedic tradition of the Himalayas to households that want to feel genuinely well.' },
  { page: 'about', key: 'mission', label: 'Mission statement', blockType: 'textarea', sortOrder: 3,
    value: 'To make genuine Ayurveda accessible — sourced honestly, prepared traditionally, and explained clearly enough that you know exactly what you are taking and why.' },
  { page: 'about', key: 'values', label: 'Our values', blockType: 'list', sortOrder: 4,
    value: [
      { icon: 'Leaf', title: 'Purity First', description: 'Single-origin herbs, no fillers, no synthetic preservatives.' },
      { icon: 'Shield', title: 'Radical Transparency', description: 'Every batch’s lab report is available on request.' },
      { icon: 'Heart', title: 'Tradition Respected', description: 'Classical formulations prepared the way the texts describe.' },
    ] },
  { page: 'about', key: 'owner_name', label: 'Founder name', blockType: 'text', sortOrder: 5,
    value: 'Dik Bahadur Lawati' },
  { page: 'about', key: 'owner_role', label: 'Founder role', blockType: 'text', sortOrder: 6,
    value: 'Founder & Ayurvedic Practitioner' },
  { page: 'about', key: 'owner_image', label: 'Founder photo', blockType: 'image', sortOrder: 7,
    value: '/images/owner-dik.jpeg' },
  { page: 'about', key: 'owner_experience', label: 'Founder experience badge', blockType: 'text', sortOrder: 7,
    helpText: 'Shown on the floating card over the portrait.',
    value: '20+ years in practice' },
  { page: 'about', key: 'owner_bio', label: 'Founder biography', blockType: 'textarea', sortOrder: 8,
    value: 'With over two decades studying and practising Ayurveda across Nepal and India, our founder started AyurVeda Store after years of watching good formulations get diluted on their way to the shelf. Every product here is one he prepares, uses and stands behind personally.' },

  // ── Global (header / footer chrome) ───────────────────────────────────────
  { page: 'global', key: 'footer_about', label: 'Footer blurb', blockType: 'textarea', sortOrder: 1,
    value: 'Bringing ancient Ayurvedic wisdom to modern wellness seekers.' },
  { page: 'global', key: 'footer_copyright', label: 'Copyright line', blockType: 'text', sortOrder: 2,
    value: 'AyurVeda Store. All rights reserved.' },
  { page: 'global', key: 'newsletter_title', label: 'Footer newsletter heading', blockType: 'text', sortOrder: 4,
    value: 'Join the AyurVeda Circle' },
  { page: 'home', key: 'show_contact_link', label: 'Show "talk to our practitioner" link', blockType: 'boolean', sortOrder: 22,
    helpText: 'Appears under the newsletter box on the homepage.',
    value: true },
  { page: 'global', key: 'contact_page_intro', label: 'Contact page intro', blockType: 'textarea', sortOrder: 3,
    value: 'Questions about a product, an order, or which formulation suits you? Send us a note — we reply within 24 hours.' },
];

export const navigation = [
  { location: 'header', label: 'Home', url: '/', sortOrder: 1 },
  { location: 'header', label: 'Products', url: '/products', sortOrder: 2 },
  { location: 'header', label: 'About', url: '/about', sortOrder: 3 },
  { location: 'header', label: 'Blog', url: '/blog', sortOrder: 4 },
  { location: 'header', label: 'Contact', url: '/contact', sortOrder: 5 },

  { location: 'footer_quick_links', label: 'About Us', url: '/about', sortOrder: 1 },
  { location: 'footer_quick_links', label: 'Products', url: '/products', sortOrder: 2 },
  { location: 'footer_quick_links', label: 'Blog', url: '/blog', sortOrder: 3 },
  { location: 'footer_quick_links', label: 'Contact', url: '/contact', sortOrder: 4 },

  { location: 'footer_support', label: 'FAQ', url: '/faq', sortOrder: 1 },
  { location: 'footer_support', label: 'Shipping', url: '/shipping', sortOrder: 2 },
  { location: 'footer_support', label: 'Returns', url: '/returns', sortOrder: 3 },
  { location: 'footer_support', label: 'Privacy Policy', url: '/privacy', sortOrder: 4 },
];

/** `isSystem` pages are linked from the footer, so the CMS blocks deleting them. */
export const pages = [
  {
    slug: 'about', title: 'About AyurVeda Store', isSystem: true, status: 'published',
    excerpt: 'Who we are and why we started.',
    body: `<h2>Our Beginning</h2>
<p>AyurVeda Store began in Kathmandu with a simple frustration: the Ayurvedic preparations available in shops bore little resemblance to the ones described in the classical texts. Herbs were cut with fillers, oils were heat-extracted for yield, and nobody could tell you where anything came from.</p>
<h2>How We Work</h2>
<p>We buy directly from growers we have visited, in quantities small enough that each batch can be tested properly. Every formulation follows a classical recipe — Chyawanprash slow-cooked in copper, Shilajit purified by sun-drying rather than heat — because the method is part of the medicine, not an inefficiency to be optimised away.</p>
<h2>What We Promise</h2>
<p>Honest sourcing, full ingredient disclosure, and lab reports available on request for any batch we have sold. If a product does not suit you, tell us and we will make it right.</p>`,
  },
  {
    slug: 'privacy', title: 'Privacy Policy', isSystem: true, status: 'published',
    excerpt: 'What we collect, why, and what we never do with it.',
    body: `<h2>What We Collect</h2>
<p>We collect only what is needed to run the store: your name, email, phone and delivery address when you place an order, and your email alone if you subscribe to the newsletter.</p>
<h2>How We Use It</h2>
<p>Your details are used to fulfil and support your orders, and — if you opted in — to send occasional wellness emails. We do not sell, rent or share your personal data with third parties for marketing purposes.</p>
<h2>Payments</h2>
<p>Card and wallet payments are processed by our payment partners. We never see or store your full card number.</p>
<h2>Your Rights</h2>
<p>Write to us at any time to see, correct or delete the data we hold about you, or to unsubscribe from every email we send.</p>`,
  },
  {
    slug: 'shipping', title: 'Shipping Information', isSystem: true, status: 'published',
    excerpt: 'Delivery times, charges and coverage.',
    body: `<h2>Delivery Times</h2>
<p>Inside Kathmandu Valley: 1-2 working days. Elsewhere in Nepal: 3-5 working days. Orders are dispatched the next working day after they are confirmed.</p>
<h2>Charges</h2>
<p>A flat Rs. 150 applies to every order, waived entirely on orders above Rs. 2000.</p>
<h2>Tracking</h2>
<p>You will receive a tracking number by email as soon as your parcel is handed to the courier. You can also track an order from the order-tracking page using your order number and email.</p>`,
  },
  {
    slug: 'returns', title: 'Returns & Refunds', isSystem: true, status: 'published',
    excerpt: 'Our seven-day return window and how to use it.',
    body: `<h2>Seven-Day Window</h2>
<p>Unopened products in their original packaging can be returned within seven days of delivery for a full refund.</p>
<h2>Opened Products</h2>
<p>For reasons of safety and hygiene we cannot resell opened consumables. If a product arrived damaged, is past its date, or is not what you ordered, we will replace or refund it regardless of whether it has been opened.</p>
<h2>How to Start a Return</h2>
<p>Email us with your order number and a photograph of the item. We will arrange collection and issue the refund to your original payment method within five working days of receiving it.</p>`,
  },
  {
    slug: 'faq', title: 'Frequently Asked Questions', isSystem: true, status: 'published',
    excerpt: 'Quick answers to what customers ask most.',
    body: '<p>Browse the questions below. If yours is not answered here, our contact form reaches us directly.</p>',
  },
];

export const faqs = [
  { question: 'Are your products certified organic?', category: 'Products', sortOrder: 1,
    answer: 'Our herbs are sourced from certified organic farms and every batch is independently tested for heavy metals, pesticide residue and microbial load. Lab reports are available on request for any batch we have sold.' },
  { question: 'How do I know which product suits my dosha?', category: 'Products', sortOrder: 2,
    answer: 'Each product page lists the constitutions it best suits. If you are unsure, send us a message describing your main concern and our practitioner will point you to the right formulation — at no charge and with no obligation to buy.' },
  { question: 'Can I take Ayurvedic products alongside prescription medicine?', category: 'Products', sortOrder: 3,
    answer: 'Many Ayurvedic herbs are safe alongside conventional medicine, but some — Ashwagandha with thyroid medication, for instance — can interact. Always check with your doctor before combining them, and tell them exactly what you are taking.' },
  { question: 'How long does delivery take?', category: 'Shipping', sortOrder: 1,
    answer: 'One to two working days inside Kathmandu Valley, three to five elsewhere in Nepal. You will get a tracking number by email when your parcel is dispatched.' },
  { question: 'Do you offer cash on delivery?', category: 'Shipping', sortOrder: 2,
    answer: 'Yes, cash on delivery is available across Nepal. You can also pay by eSewa, Khalti, card or bank transfer at checkout.' },
  { question: 'What is your return policy?', category: 'Orders', sortOrder: 1,
    answer: 'Unopened products can be returned within seven days for a full refund. Damaged, expired or incorrect items are replaced or refunded regardless of whether they have been opened.' },
  { question: 'How should I store the products?', category: 'Products', sortOrder: 4,
    answer: 'Keep everything in a cool, dry place away from direct sunlight and close lids tightly. Aloe vera gel and Chyawanprash keep best refrigerated once opened.' },
];

export const testimonials = [
  { authorName: 'Sita Sharma', authorRole: 'Yoga Instructor, Pokhara', rating: 5, sortOrder: 1,
    quote: 'I have been taking the Ashwagandha for four months now. The difference in how I handle stressful weeks is genuinely noticeable — and unlike other brands, this one actually smells and tastes like the root.' },
  { authorName: 'Rajesh Thapa', authorRole: 'Verified Customer', rating: 5, sortOrder: 2,
    quote: 'Ordered the Shilajit expecting the usual tar-like stuff. This is the real thing — dissolves cleanly, no grit, and they sent the lab report without me even asking.' },
  { authorName: 'Anita Gurung', authorRole: 'Verified Customer', rating: 5, sortOrder: 3,
    quote: 'The Brahmi hair oil has cut my hair fall noticeably in two months. It is properly infused, not just scented oil like most of what you find in shops here.' },
  { authorName: 'Dr. Prakash Adhikari', authorRole: 'Ayurvedic Physician', rating: 5, sortOrder: 4,
    quote: 'I recommend this store to my own patients. The formulations follow the classical proportions correctly, which is rarer than it should be.' },
];

export const blogCategories = [
  { slug: 'herbs-and-remedies', name: 'Herbs & Remedies', sortOrder: 1,
    description: 'Deep dives into individual herbs and classical formulations.' },
  { slug: 'daily-rituals', name: 'Daily Rituals', sortOrder: 2,
    description: 'Dinacharya — building an Ayurvedic daily routine that fits a modern life.' },
  { slug: 'nutrition', name: 'Nutrition', sortOrder: 3,
    description: 'Eating for your constitution and the season.' },
  { slug: 'wellness', name: 'Wellness', sortOrder: 4,
    description: 'Sleep, stress, movement and the fundamentals.' },
];

export const blogPosts = [
  {
    slug: 'understanding-your-dosha', title: 'Understanding Your Dosha: A Beginner’s Guide',
    categorySlug: 'wellness', status: 'published', isFeatured: true,
    tags: ['dosha', 'basics', 'vata', 'pitta', 'kapha'],
    coverImageUrl: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1000&q=80',
    excerpt: 'Vata, Pitta and Kapha are not personality types — they are patterns of function. Here is how to read yours without the quizzes.',
    body: `<p>Almost every introduction to Ayurveda starts with a quiz that sorts you into one of three boxes. It is a reasonable place to begin and a poor place to stop, because the doshas were never meant to be personality types.</p>
<h2>What a Dosha Actually Describes</h2>
<p>Vata, Pitta and Kapha describe <em>functions</em>: movement, transformation and cohesion. Every person runs all three. Vata is what moves your blood and your thoughts; Pitta is what digests your food and your experiences; Kapha is what holds your tissues together and gives you stamina.</p>
<h2>Prakriti and Vikriti</h2>
<p>Your <strong>prakriti</strong> is the balance you were born with — it does not change. Your <strong>vikriti</strong> is your balance right now, and it moves constantly with season, age, diet and stress. Most of what Ayurvedic practice does is close the gap between the two.</p>
<h2>Reading Your Current State</h2>
<p>Forget the quiz for a moment and notice: Is your digestion irregular, sharp, or sluggish? Is your sleep light and broken, hot and interrupted, or heavy and hard to wake from? Is your skin dry, reactive, or oily? The pattern across those answers tells you more than any questionnaire.</p>
<h2>What To Do With It</h2>
<p>The principle is simply that like increases like, and opposites balance. Dry, cold and mobile Vata settles with warm, oily, grounding food and a regular routine. Hot, sharp Pitta cools with sweet, bitter and astringent tastes and less intensity. Heavy, stable Kapha lifts with warmth, spice and movement.</p>
<p>Start with one change, hold it for two weeks, and notice what shifts. That is the whole method.</p>`,
  },
  {
    slug: 'ashwagandha-what-the-research-says', title: 'Ashwagandha: What the Research Actually Says',
    categorySlug: 'herbs-and-remedies', status: 'published', isFeatured: true,
    tags: ['ashwagandha', 'adaptogens', 'stress', 'research'],
    coverImageUrl: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=1000&q=80',
    excerpt: 'It is the most-studied herb in the Ayurvedic pharmacopoeia. Here is what the trials support, what they do not, and who should be careful.',
    body: `<h2>The Evidence Base</h2>
<p>Ashwagandha (<em>Withania somnifera</em>) has been through more controlled trials than any other Ayurvedic herb. The consistent findings are around cortisol and perceived stress: multiple randomised trials show meaningful reductions in both over eight to twelve weeks at doses of 300-600 mg of root extract daily.</p>
<h2>Sleep and Recovery</h2>
<p>Sleep quality improves in most studies, though the effect is modest and shows up more in sleep-onset latency than total sleep time. Strength and recovery benefits appear in resistance-training trials, but the effect sizes are small enough that they matter at the margins rather than transformatively.</p>
<h2>What Is Less Supported</h2>
<p>Claims about testosterone, fertility and cognition are weaker — studies exist, but they are small, often industry-funded, and inconsistently replicated. Treat them as plausible rather than established.</p>
<h2>Who Should Be Careful</h2>
<p>Ashwagandha can raise thyroid hormone levels, which matters if you are on thyroid medication. It is immunostimulating, so it is usually avoided with autoimmune conditions and immunosuppressants. It is not recommended during pregnancy. Rare cases of liver injury have been reported, almost always with unstandardised products.</p>
<h2>Practical Notes</h2>
<p>Root extract, standardised to withanolide content, taken consistently for at least eight weeks. It is not an acute remedy — nothing happens on day three. And it is one of the few herbs where the classical texts and the clinical literature broadly agree, which is worth something.</p>`,
  },
  {
    slug: 'building-a-morning-routine', title: 'Dinacharya: Building a Morning Routine That Survives Real Life',
    categorySlug: 'daily-rituals', status: 'published',
    tags: ['dinacharya', 'routine', 'morning', 'habits'],
    coverImageUrl: 'https://images.unsplash.com/photo-1544367567-0f2fcb009e0b?auto=format&fit=crop&w=1000&q=80',
    excerpt: 'The classical morning routine runs to a dozen steps. Here is the version that actually fits a working week.',
    body: `<h2>Why Routine Is the Foundation</h2>
<p>Ayurveda treats regularity as medicine in its own right. The body anticipates: digestion, sleep and elimination all run better on a predictable schedule than on an ideal but erratic one. A mediocre routine followed daily beats a perfect one followed twice a week.</p>
<h2>The Short Version</h2>
<p>Four things, in order, taking about fifteen minutes:</p>
<p><strong>Wake before the sun if you can.</strong> The hours before dawn are Vata time — light, clear and good for waking. Waking in Kapha time, after about 6 AM, is what produces that heavy, drugged feeling.</p>
<p><strong>Scrape your tongue.</strong> Thirty seconds with a copper or steel scraper removes the overnight coating. It also tells you something: a thick white coating most mornings usually means digestion needs attention.</p>
<p><strong>Warm water first.</strong> A glass of warm water before anything else, coffee included. It wakes the digestive tract and encourages elimination.</p>
<p><strong>Oil something.</strong> Full abhyanga takes twenty minutes most people do not have. Oiling just the soles of your feet and your scalp takes two, and delivers most of the grounding benefit.</p>
<h2>Scaling Up</h2>
<p>Once those four are automatic — and give it a month — add one thing. Nasya, a longer self-massage, or ten minutes of breathing. The order matters less than the consistency.</p>`,
  },
  {
    slug: 'eating-for-the-season', title: 'Ritucharya: Eating for the Season You Are In',
    categorySlug: 'nutrition', status: 'published',
    tags: ['nutrition', 'seasons', 'ritucharya', 'diet'],
    coverImageUrl: 'https://images.unsplash.com/photo-1607619056574-7b8d3ee536b5?auto=format&fit=crop&w=1000&q=80',
    excerpt: 'Your constitution is only half the picture. The other half is what the weather is doing to it.',
    body: `<h2>The Other Half of the Equation</h2>
<p>Most people who get interested in Ayurveda learn their dosha and stop there. But a Pitta constitution in a Kathmandu winter and the same constitution in June are two different situations, and eating the same way through both is how people conclude Ayurveda does not work for them.</p>
<h2>Cold and Dry Months</h2>
<p>Late autumn through winter aggravates Vata: dry air, cold, wind. Counter it with warm, oily, grounding food — cooked grains, root vegetables, ghee, warming spices like ginger and cinnamon. Raw salads in January are working against you.</p>
<h2>Hot Months</h2>
<p>Summer builds Pitta. Cool, sweet, bitter and astringent are the directions to move in: cucumber, coriander, coconut, sweet fruit, mint. Reduce chilli, sour pickles, alcohol and anything fermented. This is the one season raw food genuinely suits most people.</p>
<h2>Damp, Heavy Months</h2>
<p>The monsoon and early spring accumulate Kapha. Light, dry, warm and spiced is the correction — barley, lentils, plenty of black pepper, ginger and turmeric. Dairy, sugar and heavy fried food sit badly now.</p>
<h2>A Simpler Rule</h2>
<p>If you remember nothing else: eat what grows locally, in season, cooked in the way the season calls for. That heuristic gets you most of the way to ritucharya without needing to memorise anything.</p>`,
  },
  {
    slug: 'triphala-the-daily-cleanser', title: 'Triphala: Why Three Fruits Beat One',
    categorySlug: 'herbs-and-remedies', status: 'published',
    tags: ['triphala', 'digestion', 'detox'],
    coverImageUrl: 'https://images.unsplash.com/photo-1615485290382-441e4d049cb5?auto=format&fit=crop&w=1000&q=80',
    excerpt: 'Amalaki, Bibhitaki and Haritaki do different jobs. Combined in the classical ratio, they do something none of them manages alone.',
    body: `<h2>Three Fruits, Three Actions</h2>
<p>Triphala is not a single herb but a fixed combination: Amalaki, Bibhitaki and Haritaki in equal parts. Each targets one dosha — Amalaki cools Pitta, Bibhitaki clears Kapha, Haritaki settles Vata — which is why the combination is considered tridoshic and safe for daily use by almost anyone.</p>
<h2>Not a Laxative</h2>
<p>Triphala is often described as a laxative, which undersells it and misleads people into treating it as something to take only when constipated. It is better understood as a tonic for the gut wall: it supports peristalsis and mucosal integrity rather than forcing an evacuation, and it does not create dependence the way stimulant laxatives do.</p>
<h2>How To Take It</h2>
<p>One teaspoon of the powder in warm water, last thing before bed. The taste is genuinely unpleasant the first week and stops bothering you by the third — the classical texts regard that adaptation as diagnostic in itself.</p>
<p>Capsules are easier but less effective, because part of the action begins with the taste receptors. If you can manage the powder, use the powder.</p>
<h2>What To Expect</h2>
<p>Give it a month. Regular elimination improves first, usually within a week or two. The effects on digestion and skin are slower and subtler. It is a long-game herb, not a fix.</p>`,
  },
  {
    slug: 'oil-pulling-and-tongue-scraping', title: 'Oil Pulling and Tongue Scraping: Two Minutes, Real Returns',
    categorySlug: 'daily-rituals', status: 'draft',
    tags: ['oral-health', 'dinacharya', 'routine'],
    excerpt: 'Two of the cheapest practices in Ayurveda, and the two most likely to actually stick.',
    body: '<p>Draft — expanding this with the current clinical literature on oil pulling and plaque reduction before publishing.</p>',
  },
];
