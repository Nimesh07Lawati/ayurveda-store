import Image from "next/image";
import Link from "next/link";
import { Search, SlidersHorizontal, Star, Leaf, Heart, Shield, ChevronDown } from "lucide-react";

export default function ProductsPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-amber-700 py-16 text-white dark:bg-amber-900">
        <div className="absolute inset-0 bg-[url('/leaf-pattern.svg')] opacity-10"></div>
        <div className="container mx-auto max-w-6xl px-4 text-center">
          <h1 className="mb-4 text-4xl font-bold md:text-5xl">Our Ayurvedic Products</h1>
          <p className="mx-auto max-w-2xl text-lg text-amber-100">
            Discover pure, natural, and authentic Ayurvedic remedies crafted with ancient wisdom
          </p>
        </div>
      </section>

      {/* Search and Filter Bar */}
      <section className="sticky top-0 z-10 border-b border-stone-200 bg-white/80 backdrop-blur dark:border-stone-800 dark:bg-stone-950/80">
        <div className="container mx-auto max-w-6xl px-4 py-4">
          <div className="flex flex-col gap-4 md:flex-row md:items-center md:justify-between">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-stone-400" />
              <input
                type="text"
                placeholder="Search products..."
                className="w-full rounded-full border border-stone-200 bg-white py-2 pl-10 pr-4 text-stone-900 placeholder:text-stone-400 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-100 dark:placeholder:text-stone-500"
              />
            </div>

            {/* Filter and Sort */}
            <div className="flex items-center gap-3">
              <button className="flex items-center gap-2 rounded-full border border-stone-200 px-4 py-2 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800">
                <SlidersHorizontal className="h-4 w-4" />
                Filter
              </button>
              
              <div className="relative">
                <select className="appearance-none rounded-full border border-stone-200 bg-white px-4 py-2 pr-10 text-sm font-medium text-stone-700 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-800 dark:text-stone-300">
                  <option>Sort by: Featured</option>
                  <option>Price: Low to High</option>
                  <option>Price: High to Low</option>
                  <option>Newest First</option>
                  <option>Popularity</option>
                </select>
                <ChevronDown className="absolute right-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Main Content */}
      <section className="py-12">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="flex flex-col gap-8 lg:flex-row">
            {/* Sidebar Filters */}
            <div className="lg:w-64">
              <div className="sticky top-24 space-y-6 rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800/50">
                <div>
                  <h3 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">Categories</h3>
                  <div className="space-y-2">
                    {[
                      "All Products",
                      "Herbal Supplements",
                      "Oils & Massage Oils",
                      "Skin Care",
                      "Hair Care",
                      "Digestive Health",
                      "Stress Relief",
                      "Immunity Boosters",
                    ].map((category) => (
                      <label key={category} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500 dark:border-stone-600 dark:bg-stone-700"
                        />
                        <span className="text-sm text-stone-600 dark:text-stone-400">{category}</span>
                      </label>
                    ))}
                  </div>
                </div>

                <div>
                  <h3 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">Price Range</h3>
                  <div className="space-y-3">
                    <input
                      type="range"
                      min="0"
                      max="5000"
                      className="h-2 w-full cursor-pointer appearance-none rounded-lg bg-stone-200 dark:bg-stone-700"
                    />
                    <div className="flex items-center justify-between text-sm text-stone-600 dark:text-stone-400">
                      <span>₹0</span>
                      <span>₹5000+</span>
                    </div>
                  </div>
                </div>

                <div>
                  <h3 className="mb-4 font-semibold text-stone-900 dark:text-stone-50">Rating</h3>
                  <div className="space-y-2">
                    {[5, 4, 3, 2, 1].map((rating) => (
                      <label key={rating} className="flex items-center gap-2">
                        <input
                          type="checkbox"
                          className="h-4 w-4 rounded border-stone-300 text-amber-600 focus:ring-amber-500 dark:border-stone-600 dark:bg-stone-700"
                        />
                        <div className="flex items-center gap-1">
                          {[...Array(rating)].map((_, i) => (
                            <Star key={i} className="h-4 w-4 fill-amber-500 text-amber-500" />
                          ))}
                          {[...Array(5 - rating)].map((_, i) => (
                            <Star key={i} className="h-4 w-4 text-stone-300 dark:text-stone-600" />
                          ))}
                          <span className="ml-1 text-sm text-stone-600 dark:text-stone-400">& up</span>
                        </div>
                      </label>
                    ))}
                  </div>
                </div>

                <button className="w-full rounded-full bg-amber-700 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700">
                  Apply Filters
                </button>
              </div>
            </div>

            {/* Products Grid */}
            <div className="flex-1">
              <div className="mb-6 flex items-center justify-between">
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  Showing <span className="font-semibold text-stone-900 dark:text-stone-50">1-12</span> of{' '}
                  <span className="font-semibold text-stone-900 dark:text-stone-50">48</span> products
                </p>
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  Sort by: <span className="font-semibold text-stone-900 dark:text-stone-50">Featured</span>
                </p>
              </div>

              <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                {products.map((product, index) => (
                  <ProductCard key={index} product={product} />
                ))}
              </div>

              {/* Pagination */}
              <div className="mt-12 flex justify-center">
                <nav className="flex items-center gap-2">
                  <button className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800">
                    Previous
                  </button>
                  {[1, 2, 3, 4, 5].map((page) => (
                    <button
                      key={page}
                      className={`rounded-lg px-4 py-2 text-sm font-medium transition-colors ${
                        page === 1
                          ? 'bg-amber-700 text-white dark:bg-amber-600'
                          : 'text-stone-600 hover:bg-stone-100 dark:text-stone-400 dark:hover:bg-stone-800'
                      }`}
                    >
                      {page}
                    </button>
                  ))}
                  <button className="rounded-lg border border-stone-200 px-4 py-2 text-sm font-medium text-stone-600 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:text-stone-400 dark:hover:bg-stone-800">
                    Next
                  </button>
                </nav>
              </div>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}

// Product Card Component
function ProductCard({ product }: { product: typeof products[0] }) {
  return (
    <div className="group cursor-pointer overflow-hidden rounded-2xl bg-white shadow-sm transition-all hover:shadow-xl dark:bg-stone-800">
      <div className="relative h-48 overflow-hidden">
        <Image
          src={product.image}
          alt={product.name}
          fill
          className="object-cover transition-transform duration-300 group-hover:scale-110"
        />
        {product.isNew && (
          <span className="absolute left-3 top-3 rounded-full bg-green-500 px-3 py-1 text-xs font-medium text-white">
            New
          </span>
        )}
        {product.discount && (
          <span className="absolute right-3 top-3 rounded-full bg-red-500 px-3 py-1 text-xs font-medium text-white">
            {product.discount}% OFF
          </span>
        )}
        <button className="absolute right-3 top-3 rounded-full bg-white/80 p-2 opacity-0 backdrop-blur transition-opacity group-hover:opacity-100 dark:bg-stone-800/80">
          <Heart className="h-4 w-4 text-stone-700 dark:text-stone-300" />
        </button>
      </div>
      
      <div className="p-4">
        <div className="mb-2 flex items-center gap-2">
          <span className="rounded-full bg-amber-100 px-2 py-0.5 text-xs font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
            {product.category}
          </span>
          <div className="flex items-center gap-1">
            <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
            <span className="text-xs text-stone-600 dark:text-stone-400">{product.rating}</span>
          </div>
        </div>
        
        <h3 className="mb-1 font-semibold text-stone-900 dark:text-stone-50">
          {product.name}
        </h3>
        
        <p className="mb-3 text-sm text-stone-600 line-clamp-2 dark:text-stone-400">
          {product.description}
        </p>
        
        <div className="mb-3 flex items-center gap-2">
          {product.authentic && (
            <div className="flex items-center gap-1 text-xs text-green-600 dark:text-green-400">
              <Shield className="h-3 w-3" />
              <span>Authentic</span>
            </div>
          )}
          {product.natural && (
            <div className="flex items-center gap-1 text-xs text-amber-600 dark:text-amber-400">
              <Leaf className="h-3 w-3" />
              <span>100% Natural</span>
            </div>
          )}
        </div>
        
        <div className="flex items-center justify-between">
          <div>
            <span className="text-lg font-bold text-amber-700 dark:text-amber-500">
              ₹{product.price}
            </span>
            {product.originalPrice && (
              <span className="ml-2 text-sm text-stone-400 line-through">
                ₹{product.originalPrice}
              </span>
            )}
          </div>
          <button className="rounded-full bg-amber-700 px-4 py-2 text-xs font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700">
            Add to Cart
          </button>
        </div>
      </div>
    </div>
  );
}

// Sample products data
const products = [
  {
    name: "Triphala Powder",
    description: "Traditional Ayurvedic formula for digestive health and detoxification",
    price: 399,
    originalPrice: 499,
    category: "Digestive Health",
    rating: 4.8,
    image: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: false,
    discount: 20,
  },
  {
    name: "Ashwagandha Capsules",
    description: "Powerful adaptogen for stress relief, energy, and vitality",
    price: 599,
    originalPrice: 699,
    category: "Stress Relief",
    rating: 4.9,
    image: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: false,
    discount: 15,
  },
  {
    name: "Cold-Pressed Sesame Oil",
    description: "Pure sesame oil for massage, cooking, and skin care",
    price: 299,
    originalPrice: 349,
    category: "Oils",
    rating: 4.7,
    image: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: true,
    discount: 0,
  },
  {
    name: "Brahmi Hair Oil",
    description: "Nourishing hair oil for strength, growth, and shine",
    price: 449,
    originalPrice: 549,
    category: "Hair Care",
    rating: 4.6,
    image: "https://images.unsplash.com/photo-1607619056574-7b8d3ee536b5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: false,
    discount: 18,
  },
  {
    name: "Neem & Tulsi Face Wash",
    description: "Purifying face wash for clear, glowing skin",
    price: 249,
    originalPrice: 299,
    category: "Skin Care",
    rating: 4.5,
    image: "https://images.unsplash.com/photo-1607619056574-7b8d3ee536b5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: true,
    discount: 0,
  },
  {
    name: "Chyawanprash",
    description: "Traditional Ayurvedic jam for immunity and vitality",
    price: 349,
    originalPrice: 399,
    category: "Immunity",
    rating: 4.8,
    image: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: false,
    discount: 12,
  },
  {
    name: "Shilajit Resin",
    description: "Pure Himalayan Shilajit for strength and stamina",
    price: 899,
    originalPrice: 999,
    category: "Supplements",
    rating: 4.9,
    image: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: false,
    discount: 10,
  },
  {
    name: "Aloe Vera Gel",
    description: "Pure aloe vera for skin hydration and soothing",
    price: 199,
    originalPrice: 249,
    category: "Skin Care",
    rating: 4.4,
    image: "https://images.unsplash.com/photo-1607619056574-7b8d3ee536b5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: true,
    discount: 0,
  },
  {
    name: "Gokshura Capsules",
    description: "Natural support for reproductive health and vitality",
    price: 499,
    originalPrice: 599,
    category: "Supplements",
    rating: 4.7,
    image: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
    authentic: true,
    natural: true,
    isNew: false,
    discount: 16,
  },
];