import Image from "next/image";
import Link from "next/link";
import { Leaf, MapPin, Award, Users, Heart, Quote, Mail, Phone, Calendar } from "lucide-react";

export default function AboutPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-amber-700 py-20 text-white dark:bg-amber-900">
        <div className="absolute inset-0 bg-[url('/leaf-pattern.svg')] opacity-10"></div>
        <div className="container mx-auto max-w-4xl px-4 text-center">
          <h1 className="mb-4 text-4xl font-bold md:text-5xl">Our Story</h1>
          <p className="mx-auto max-w-2xl text-lg text-amber-100">
            Preserving ancient wisdom, one remedy at a time
          </p>
        </div>
      </section>

      {/* Owner Section */}
      <section className="py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="relative">
              <div className="relative mx-auto h-[400px] w-[300px] overflow-hidden rounded-3xl shadow-2xl md:h-[500px] md:w-[400px]">
                {/* Replace with your actual owner photo */}
                <Image
                  src="/images/owner-dik.jpeg" // Place your photo in public/images/owner-dikpal.jpg
                  alt="Dikpal Bhattrai - Founder of AyurVeda Store"
                  fill
                  className="object-cover"
                  priority
                />
              </div>
              
              {/* Floating Badge */}
              <div className="absolute -right-4 bottom-12 rounded-xl bg-white p-4 shadow-lg dark:bg-stone-800">
                <div className="flex items-center gap-3">
                  <div className="rounded-full bg-amber-100 p-2 dark:bg-amber-900/30">
                    <Award className="h-5 w-5 text-amber-700 dark:text-amber-400" />
                  </div>
                  <div>
                    <p className="text-xs text-stone-500 dark:text-stone-400">20+ Years</p>
                    <p className="font-semibold text-stone-900 dark:text-stone-50">Ayurvedic Expertise</p>
                  </div>
                </div>
              </div>
            </div>

            <div className="space-y-6">
              <div className="inline-flex items-center gap-2 rounded-full bg-amber-100 px-4 py-2 text-sm font-medium text-amber-800 dark:bg-amber-900/30 dark:text-amber-300">
                <Leaf className="h-4 w-4" />
                <span>Meet the Founder</span>
              </div>

              <h2 className="text-4xl font-bold text-stone-900 dark:text-stone-50">
                Dikpal Bhattrai
              </h2>

              <div className="flex items-center gap-4 text-stone-600 dark:text-stone-400">
                <div className="flex items-center gap-1">
                  <MapPin className="h-4 w-4" />
                  <span>Damak-8, Jhapa, Nepal</span>
                </div>
              </div>

              <div className="space-y-4 text-lg text-stone-600 dark:text-stone-400">
                <p>
                  With over two decades of dedicated study and practice in Ayurveda, Dikpal Bhattrai has been 
                  a beacon of traditional healing in Eastern Nepal. Born and raised in the fertile lands of 
                  Jhapa, his connection with medicinal plants began in childhood, learning from his grandfather 
                  who was a traditional Vaidya (Ayurvedic healer).
                </p>
                <p>
                  After completing his formal education in Ayurvedic Medicine from Banaras Hindu University, 
                  Dikpal returned to his homeland with a mission: to make authentic Ayurvedic remedies accessible 
                  to everyone while preserving the traditional knowledge passed down through generations.
                </p>
                <p>
                  Today, AyurVeda Store stands as a testament to his vision - a place where ancient wisdom meets 
                  modern wellness, and every product carries the legacy of authentic Ayurvedic practice.
                </p>
              </div>

              <div className="flex gap-4 pt-4">
                <div className="text-center">
                  <div className="text-2xl font-bold text-amber-700 dark:text-amber-500">20+</div>
                  <div className="text-sm text-stone-600 dark:text-stone-400">Years Experience</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-amber-700 dark:text-amber-500">10k+</div>
                  <div className="text-sm text-stone-600 dark:text-stone-400">Happy Customers</div>
                </div>
                <div className="text-center">
                  <div className="text-2xl font-bold text-amber-700 dark:text-amber-500">100+</div>
                  <div className="text-sm text-stone-600 dark:text-stone-400">Products</div>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Our Story Timeline */}
      <section className="bg-amber-50 py-20 dark:bg-stone-800/50">
        <div className="container mx-auto max-w-4xl px-4">
          <div className="mb-12 text-center">
            <h2 className="mb-4 text-3xl font-bold text-stone-900 dark:text-stone-50">Our Journey</h2>
            <p className="text-stone-600 dark:text-stone-400">From traditional roots to modern wellness</p>
          </div>

          <div className="space-y-8">
            {[
              {
                year: "2000",
                title: "The Beginning",
                description: "Dikpal starts learning Ayurveda from his grandfather in Damak, Jhapa",
              },
              {
                year: "2010",
                title: "Formal Education",
                description: "Completes Ayurvedic Medicine degree from Banaras Hindu University",
              },
              {
                year: "2015",
                title: "AyurVeda Store Founded",
                description: "Opens first store in Damak-8 with just 20 products",
              },
              {
                year: "2020",
                title: "Online Expansion",
                description: "Launches online store to serve customers across Nepal",
              },
              {
                year: "2024",
                title: "Today",
                description: "Serving thousands of customers with 100+ authentic products",
              },
            ].map((item, index) => (
              <div key={index} className="relative flex gap-6">
                <div className="flex flex-col items-center">
                  <div className="flex h-12 w-12 items-center justify-center rounded-full bg-amber-700 text-lg font-bold text-white dark:bg-amber-600">
                    {item.year.slice(-2)}
                  </div>
                  {index < 4 && <div className="mt-2 h-full w-0.5 bg-amber-200 dark:bg-amber-800"></div>}
                </div>
                <div className="flex-1 pb-8">
                  <h3 className="mb-2 text-xl font-semibold text-stone-900 dark:text-stone-50">{item.title}</h3>
                  <p className="text-stone-600 dark:text-stone-400">{item.description}</p>
                </div>
              </div>
            ))}
          </div>
        </div>
      </section>

      {/* Location Section */}
      <section className="py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid items-center gap-12 lg:grid-cols-2">
            <div className="space-y-6">
              <h2 className="text-3xl font-bold text-stone-900 dark:text-stone-50">Visit Our Store</h2>
              <div className="space-y-4">
                <div className="flex items-start gap-3">
                  <MapPin className="mt-1 h-5 w-5 flex-shrink-0 text-amber-700 dark:text-amber-500" />
                  <div>
                    <h3 className="font-semibold text-stone-900 dark:text-stone-50">Address</h3>
                    <p className="text-stone-600 dark:text-stone-400">
                      Damak-8, Jhapa<br />
                      Province No. 1, Nepal
                    </p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <Phone className="mt-1 h-5 w-5 flex-shrink-0 text-amber-700 dark:text-amber-500" />
                  <div>
                    <h3 className="font-semibold text-stone-900 dark:text-stone-50">Phone</h3>
                    <p className="text-stone-600 dark:text-stone-400">+977 98XXXXXXXX</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <Mail className="mt-1 h-5 w-5 flex-shrink-0 text-amber-700 dark:text-amber-500" />
                  <div>
                    <h3 className="font-semibold text-stone-900 dark:text-stone-50">Email</h3>
                    <p className="text-stone-600 dark:text-stone-400">dikpal@ayurvedastore.com</p>
                  </div>
                </div>
                
                <div className="flex items-start gap-3">
                  <Calendar className="mt-1 h-5 w-5 flex-shrink-0 text-amber-700 dark:text-amber-500" />
                  <div>
                    <h3 className="font-semibold text-stone-900 dark:text-stone-50">Store Hours</h3>
                    <p className="text-stone-600 dark:text-stone-400">
                      Monday - Saturday: 9:00 AM - 7:00 PM<br />
                      Sunday: Closed
                    </p>
                  </div>
                </div>
              </div>
              
              <div className="pt-4">
                <Link
                  href="/contact"
                  className="inline-flex h-12 items-center justify-center rounded-full bg-amber-700 px-8 text-sm font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700"
                >
                  Get Directions
                </Link>
              </div>
            </div>
            
            <div className="h-[400px] overflow-hidden rounded-2xl bg-stone-200 shadow-lg dark:bg-stone-800">
              {/* Google Maps Embed - Replace with actual embed */}
              <iframe
                src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d114218.464799624!2d87.654327!3d26.678!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39e5b2c9b8b8b8b8%3A0x123456789!2sDamak%2C%20Nepal!5e0!3m2!1sen!2s!4v1234567890"
                width="100%"
                height="100%"
                style={{ border: 0 }}
                allowFullScreen
                loading="lazy"
                className="grayscale transition-all hover:grayscale-0"
              ></iframe>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}