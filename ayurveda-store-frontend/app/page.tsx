import Image from "next/image";
import Link from "next/link";
import { Leaf, Heart, Shield, Truck, Star, Clock } from "lucide-react";

export default function Home() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      {/* Hero Section */}
      <section className="relative overflow-hidden px-4 py-20 md:py-32">
        <div className="absolute inset-0 -z-10">
          <div className="absolute inset-0 bg-[url('/leaf-pattern.svg')] opacity-5 dark:opacity-10"></div>
        </div>
        
        <div className="container mx-auto max-w-6xl">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="space-y-6 text-center lg:text-left">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-2 text-sm font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                <Leaf className="h-4 w-4" />
                <span>100% Natural & Authentic Ayurveda</span>
              </div>
              
              <h1 className="text-4xl font-bold leading-tight tracking-tight text-stone-900 dark:text-stone-50 md:text-5xl lg:text-6xl">
                Ancient Wisdom for
                <span className="block text-amber-700 dark:text-amber-500">Modern Wellness</span>
              </h1>
              
              <p className="mx-auto max-w-2xl text-lg text-stone-600 dark:text-stone-400 lg:mx-0">
                Discover premium Ayurvedic products crafted with traditional recipes and pure, natural ingredients. Embrace a holistic approach to health and wellness.
              </p>
              
              <div className="flex flex-col items-center gap-4 sm:flex-row lg:justify-start">
                <Link
                  href="/products"
                  className="group relative inline-flex h-12 items-center justify-center overflow-hidden rounded-full bg-amber-700 px-8 text-sm font-medium text-white transition-all hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700"
                >
                  <span>Shop Now</span>
                  <span className="ml-2 transition-transform group-hover:translate-x-1">→</span>
                </Link>
                
                <Link
                  href="/about"
                  className="inline-flex h-12 items-center justify-center rounded-full border border-stone-300 px-8 text-sm font-medium text-stone-700 transition-colors hover:bg-stone-100 dark:border-stone-700 dark:text-stone-300 dark:hover:bg-stone-800"
                >
                  Learn More
                </Link>
              </div>
              
              <div className="flex items-center justify-center gap-6 pt-8 lg:justify-start">
                <div className="flex -space-x-2">
                  {[1, 2, 3, 4].map((i) => (
                    <div
                      key={i}
                      className="h-8 w-8 rounded-full border-2 border-white bg-stone-200 dark:border-stone-800 dark:bg-stone-700"
                    />
                  ))}
                </div>
                <div className="text-left">
                  <div className="flex items-center gap-1">
                    {[...Array(5)].map((_, i) => (
                      <Star key={i} className="h-4 w-4 fill-amber-500 text-amber-500" />
                    ))}
                  </div>
                  <p className="text-sm text-stone-600 dark:text-stone-400">
                    Trusted by 10,000+ customers
                  </p>
                </div>
              </div>
            </div>
            
            <div className="relative lg:block">
              <div className="relative mx-auto h-[400px] w-[300px] md:h-[500px] md:w-[400px]">
                <div className="absolute inset-0 rounded-3xl bg-gradient-to-br from-amber-500/20 to-amber-700/20 blur-3xl"></div>
                <div className="absolute inset-0 overflow-hidden rounded-3xl">
                  <Image
                    src="https://images.unsplash.com/photo-1607619056574-7b8d3ee536b5?ixlib=rb-4.0.3&auto=format&fit=crop&w=1000&q=80"
                    alt="Ayurvedic herbs and oils"
                    fill
                    className="object-cover"
                    priority
                  />
                </div>
                
                {/* Floating Cards */}
                <div className="absolute -left-8 top-1/4 rounded-xl bg-white/90 p-3 shadow-lg backdrop-blur dark:bg-stone-800/90">
                  <div className="flex items-center gap-2">
                    <div className="rounded-full bg-green-100 p-2 dark:bg-green-900/30">
                      <Leaf className="h-4 w-4 text-green-600 dark:text-green-400" />
                    </div>
                    <div>
                      <p className="text-xs text-stone-500 dark:text-stone-400">Pure</p>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">Ingredients</p>
                    </div>
                  </div>
                </div>
                
                <div className="absolute -right-8 bottom-1/4 rounded-xl bg-white/90 p-3 shadow-lg backdrop-blur dark:bg-stone-800/90">
                  <div className="flex items-center gap-2">
                    <div className="rounded-full bg-amber-100 p-2 dark:bg-amber-900/30">
                      <Heart className="h-4 w-4 text-amber-600 dark:text-amber-400" />
                    </div>
                    <div>
                      <p className="text-xs text-stone-500 dark:text-stone-400">Natural</p>
                      <p className="text-sm font-semibold text-stone-900 dark:text-stone-50">Wellness</p>
                    </div>
                  </div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Features Section */}
      <section className="py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-4">
            {[
              {
                icon: Leaf,
                title: "100% Natural",
                description: "Pure ingredients sourced from trusted farms",
              },
              {
                icon: Shield,
                title: "Authentic",
                description: "Traditional recipes passed down generations",
              },
              {
                icon: Truck,
                title: "Free Shipping",
                description: "On orders above ₹500",
              },
              {
                icon: Clock,
                title: "24/7 Support",
                description: "Expert guidance always available",
              },
            ].map((feature, index) => (
              <div
                key={index}
                className="group rounded-2xl bg-white p-6 text-center shadow-sm transition-all hover:shadow-lg dark:bg-stone-800/50"
              >
                <div className="mb-4 inline-flex rounded-full bg-amber-100 p-3 text-amber-700 transition-colors group-hover:bg-amber-700 group-hover:text-white dark:bg-amber-900/30 dark:text-amber-400 dark:group-hover:bg-amber-600">
                  <feature.icon className="h-6 w-6" />
                </div>
                <h3 className="mb-2 font-semibold text-stone-900 dark:text-stone-50">
                  {feature.title}
                </h3>
                <p className="text-sm text-stone-600 dark:text-stone-400">
                  {feature.description}
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Featured Products */}
      <section className="py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="mb-12 text-center">
            <h2 className="mb-4 text-3xl font-bold text-stone-900 dark:text-stone-50 md:text-4xl">
              Featured Products
            </h2>
            <p className="mx-auto max-w-2xl text-stone-600 dark:text-stone-400">
              Handpicked selection of our most popular Ayurvedic remedies and wellness products
            </p>
          </div>
          
          <div className="grid gap-8 sm:grid-cols-2 lg:grid-cols-3">
            {[
              {
                name: "Triphala Powder",
                description: "Traditional digestive support",
                price: "₹399",
                image: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
                rating: 4.8,
              },
              {
                name: "Ashwagandha Capsules",
                description: "Stress relief & vitality",
                price: "₹599",
                image: "https://images.unsplash.com/photo-1615485290382-441e4d049cb5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
                rating: 4.9,
              },
              {
                name: "Sesame Oil",
                description: "Cold-pressed & pure",
                price: "₹299",
                image: "https://images.unsplash.com/photo-1474979266404-7eaacbcd87c5?ixlib=rb-4.0.3&auto=format&fit=crop&w=800&q=80",
                rating: 4.7,
              },
            ].map((product, index) => (
              <div
                key={index}
                className="group cursor-pointer overflow-hidden rounded-2xl bg-white shadow-sm transition-all hover:shadow-xl dark:bg-stone-800"
              >
                <div className="relative h-64 overflow-hidden">
                  <Image
                    src={product.image}
                    alt={product.name}
                    fill
                    className="object-cover transition-transform duration-300 group-hover:scale-110"
                  />
                  <div className="absolute inset-0 bg-gradient-to-t from-black/50 to-transparent opacity-0 transition-opacity group-hover:opacity-100" />
                </div>
                
                <div className="p-6">
                  <div className="mb-2 flex items-center justify-between">
                    <h3 className="font-semibold text-stone-900 dark:text-stone-50">
                      {product.name}
                    </h3>
                    <div className="flex items-center gap-1">
                      <Star className="h-4 w-4 fill-amber-500 text-amber-500" />
                      <span className="text-sm text-stone-600 dark:text-stone-400">
                        {product.rating}
                      </span>
                    </div>
                  </div>
                  
                  <p className="mb-4 text-sm text-stone-600 dark:text-stone-400">
                    {product.description}
                  </p>
                  
                  <div className="flex items-center justify-between">
                    <span className="text-xl font-bold text-amber-700 dark:text-amber-500">
                      {product.price}
                    </span>
                    <button className="rounded-full bg-amber-700 px-4 py-2 text-sm font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700">
                      Add to Cart
                    </button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          
          <div className="mt-12 text-center">
            <Link
              href="/products"
              className="inline-flex h-12 items-center justify-center rounded-full border border-amber-700 px-8 text-sm font-medium text-amber-700 transition-colors hover:bg-amber-700 hover:text-white dark:border-amber-600 dark:text-amber-400 dark:hover:bg-amber-600 dark:hover:text-white"
            >
              View All Products
            </Link>
          </div>
        </div>
      </section>

      {/* Testimonials */}
      <section className="bg-amber-50 py-20 dark:bg-stone-800/50">
        <div className="container mx-auto max-w-4xl px-4">
          <div className="mb-12 text-center">
            <h2 className="mb-4 text-3xl font-bold text-stone-900 dark:text-stone-50">
              What Our Customers Say
            </h2>
            <p className="text-stone-600 dark:text-stone-400">
              Real experiences from people who've embraced Ayurveda
            </p>
          </div>
          
          <div className="grid gap-8 md:grid-cols-2">
            {[
              {
                name: "Priya Sharma",
                role: "Yoga Instructor",
                content: "The quality of their products is exceptional. I've noticed a significant improvement in my overall wellness since using their Ashwagandha.",
                rating: 5,
              },
              {
                name: "Rajesh Kumar",
                role: "Regular Customer",
                content: "Authentic Ayurvedic products at reasonable prices. Their customer support is very knowledgeable and helpful.",
                rating: 5,
              },
            ].map((testimonial, index) => (
              <div
                key={index}
                className="rounded-2xl bg-white p-6 shadow-sm dark:bg-stone-800"
              >
                <div className="mb-4 flex items-center gap-4">
                  <div className="h-12 w-12 rounded-full bg-amber-200 dark:bg-amber-900/50" />
                  <div>
                    <h4 className="font-semibold text-stone-900 dark:text-stone-50">
                      {testimonial.name}
                    </h4>
                    <p className="text-sm text-stone-600 dark:text-stone-400">
                      {testimonial.role}
                    </p>
                  </div>
                </div>
                
                <div className="mb-4 flex gap-1">
                  {[...Array(testimonial.rating)].map((_, i) => (
                    <Star key={i} className="h-4 w-4 fill-amber-500 text-amber-500" />
                  ))}
                </div>
                
                <p className="text-stone-600 dark:text-stone-400">
                  "{testimonial.content}"
                </p>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Newsletter */}
      <section className="py-20">
        <div className="container mx-auto max-w-4xl px-4">
          <div className="rounded-3xl bg-gradient-to-r from-amber-700 to-amber-800 p-12 text-center text-white dark:from-amber-800 dark:to-amber-900">
            <h2 className="mb-4 text-3xl font-bold">Join the Wellness Journey</h2>
            <p className="mb-8 text-amber-100">
              Subscribe to get Ayurvedic tips, product updates, and exclusive offers
            </p>
            
            <form className="mx-auto flex max-w-md flex-col gap-4 sm:flex-row">
              <input
                type="email"
                placeholder="Enter your email"
                className="flex-1 rounded-full px-6 py-3 text-stone-900 placeholder:text-stone-500 focus:outline-none focus:ring-2 focus:ring-white"
              />
              <button
                type="submit"
                className="rounded-full bg-white px-8 py-3 font-medium text-amber-700 transition-colors hover:bg-amber-50 dark:bg-stone-800 dark:text-white dark:hover:bg-stone-700"
              >
                Subscribe
              </button>
            </form>
            
            <p className="mt-4 text-sm text-amber-100">
              We respect your privacy. Unsubscribe anytime.
            </p>
          </div>
        </div>
      </section>
    </div>
  );
}