import Image from "next/image";
import Link from "next/link";
import { MapPin, Phone, Mail, Clock, Send, MessageSquare, User, Smartphone, MapPinned } from "lucide-react";

export default function ContactPage() {
  return (
    <div className="min-h-screen bg-gradient-to-b from-amber-50/50 to-white dark:from-stone-950 dark:to-stone-900">
      {/* Hero Section */}
      <section className="relative overflow-hidden bg-amber-700 py-20 text-white dark:bg-amber-900">
        <div className="absolute inset-0 bg-[url('/leaf-pattern.svg')] opacity-10"></div>
        <div className="container mx-auto max-w-4xl px-4 text-center">
          <h1 className="mb-4 text-4xl font-bold md:text-5xl">Get in Touch</h1>
          <p className="mx-auto max-w-2xl text-lg text-amber-100">
            We'd love to hear from you. Reach out with any questions or concerns
          </p>
        </div>
      </section>

      {/* Contact Section */}
      <section className="py-20">
        <div className="container mx-auto max-w-6xl px-4">
          <div className="grid gap-12 lg:grid-cols-2">
            {/* Contact Form */}
            <div className="rounded-2xl bg-white p-8 shadow-lg dark:bg-stone-800">
              <h2 className="mb-2 text-2xl font-bold text-stone-900 dark:text-stone-50">Send us a Message</h2>
              <p className="mb-6 text-stone-600 dark:text-stone-400">
                Have a question? We're here to help and answer any inquiries within 24 hours.
              </p>
              
              <form className="space-y-4">
                <div className="grid gap-4 sm:grid-cols-2">
                  <div>
                    <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300">
                      First Name
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-lg border border-stone-200 px-4 py-3 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                      placeholder="John"
                    />
                  </div>
                  <div>
                    <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300">
                      Last Name
                    </label>
                    <input
                      type="text"
                      className="w-full rounded-lg border border-stone-200 px-4 py-3 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                      placeholder="Doe"
                    />
                  </div>
                </div>
                
                <div>
                  <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300">
                    Email
                  </label>
                  <input
                    type="email"
                    className="w-full rounded-lg border border-stone-200 px-4 py-3 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                    placeholder="john@example.com"
                  />
                </div>
                
                <div>
                  <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300">
                    Phone (Optional)
                  </label>
                  <input
                    type="tel"
                    className="w-full rounded-lg border border-stone-200 px-4 py-3 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                    placeholder="+977 98XXXXXXXX"
                  />
                </div>
                
                <div>
                  <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300">
                    Subject
                  </label>
                  <select className="w-full rounded-lg border border-stone-200 px-4 py-3 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100">
                    <option>General Inquiry</option>
                    <option>Product Question</option>
                    <option>Order Support</option>
                    <option>Wholesale</option>
                    <option>Other</option>
                  </select>
                </div>
                
                <div>
                  <label className="mb-2 block text-sm font-medium text-stone-700 dark:text-stone-300">
                    Message
                  </label>
                  <textarea
                    rows={5}
                    className="w-full rounded-lg border border-stone-200 px-4 py-3 focus:border-amber-500 focus:outline-none focus:ring-1 focus:ring-amber-500 dark:border-stone-700 dark:bg-stone-900 dark:text-stone-100"
                    placeholder="How can we help you?"
                  ></textarea>
                </div>
                
                <button
                  type="submit"
                  className="inline-flex w-full items-center justify-center gap-2 rounded-full bg-amber-700 px-6 py-3 font-medium text-white transition-colors hover:bg-amber-800 dark:bg-amber-600 dark:hover:bg-amber-700"
                >
                  <Send className="h-4 w-4" />
                  Send Message
                </button>
              </form>
            </div>
            
            {/* Contact Info */}
            <div className="space-y-6">
              <div className="rounded-2xl bg-white p-8 shadow-lg dark:bg-stone-800">
                <h2 className="mb-6 text-2xl font-bold text-stone-900 dark:text-stone-50">Contact Information</h2>
                
                <div className="space-y-6">
                  <div className="flex items-start gap-4">
                    <div className="rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                      <MapPin className="h-6 w-6 text-amber-700 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900 dark:text-stone-50">Visit Us</h3>
                      <p className="text-stone-600 dark:text-stone-400">
                        Damak-8, Jhapa<br />
                        Province No. 1, Nepal
                      </p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <div className="rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                      <Phone className="h-6 w-6 text-amber-700 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900 dark:text-stone-50">Call Us</h3>
                      <p className="text-stone-600 dark:text-stone-400">+977 98XXXXXXXX</p>
                      <p className="text-sm text-stone-500 dark:text-stone-500">Mon-Sat, 9AM-7PM</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <div className="rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                      <Mail className="h-6 w-6 text-amber-700 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900 dark:text-stone-50">Email Us</h3>
                      <p className="text-stone-600 dark:text-stone-400">dikpal@ayurvedastore.com</p>
                      <p className="text-sm text-stone-500 dark:text-stone-500">We reply within 24 hours</p>
                    </div>
                  </div>
                  
                  <div className="flex items-start gap-4">
                    <div className="rounded-full bg-amber-100 p-3 dark:bg-amber-900/30">
                      <Clock className="h-6 w-6 text-amber-700 dark:text-amber-400" />
                    </div>
                    <div>
                      <h3 className="font-semibold text-stone-900 dark:text-stone-50">Store Hours</h3>
                      <p className="text-stone-600 dark:text-stone-400">
                        Monday - Saturday: 9:00 AM - 7:00 PM<br />
                        Sunday: Closed
                      </p>
                    </div>
                  </div>
                </div>
              </div>
              
              {/* Quick Support */}
              <div className="rounded-2xl bg-gradient-to-br from-amber-700 to-amber-800 p-8 text-white dark:from-amber-800 dark:to-amber-900">
                <h3 className="mb-4 text-xl font-bold">Need Quick Support?</h3>
                <p className="mb-6 text-amber-100">
                  Our Ayurvedic experts are available to answer your questions about products, doshas, or wellness routines.
                </p>
                <div className="space-y-3">
                  <div className="flex items-center gap-3">
                    <MessageSquare className="h-5 w-5" />
                    <span>Live Chat: Available 9AM-6PM</span>
                  </div>
                  <div className="flex items-center gap-3">
                    <Smartphone className="h-5 w-5" />
                    <span>WhatsApp: +977 98XXXXXXXX</span>
                  </div>
                </div>
                <button className="mt-6 w-full rounded-full bg-white px-6 py-3 font-medium text-amber-700 transition-colors hover:bg-amber-50">
                  Start Live Chat
                </button>
              </div>
              
              {/* Map Preview */}
              <div className="overflow-hidden rounded-2xl shadow-lg">
                <div className="h-48 bg-stone-200 dark:bg-stone-700">
                  <iframe
                    src="https://www.google.com/maps/embed?pb=!1m18!1m12!1m3!1d114218.464799624!2d87.654327!3d26.678!2m3!1f0!2f0!3f0!3m2!1i1024!2i768!4f13.1!3m3!1m2!1s0x39e5b2c9b8b8b8b8%3A0x123456789!2sDamak%2C%20Nepal!5e0!3m2!1sen!2s!4v1234567890"
                    width="100%"
                    height="100%"
                    style={{ border: 0 }}
                    allowFullScreen
                    loading="lazy"
                  ></iframe>
                </div>
                <div className="bg-white p-4 dark:bg-stone-800">
                  <Link
                    href="https://maps.google.com/?q=Damak+Jhapa+Nepal"
                    target="_blank"
                    className="flex items-center justify-center gap-2 text-sm font-medium text-amber-700 hover:underline dark:text-amber-400"
                  >
                    <MapPinned className="h-4 w-4" />
                    Get Directions on Google Maps
                  </Link>
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>
      
      {/* FAQ Section */}
      <section className="bg-amber-50 py-20 dark:bg-stone-800/50">
        <div className="container mx-auto max-w-4xl px-4">
          <div className="mb-12 text-center">
            <h2 className="mb-4 text-3xl font-bold text-stone-900 dark:text-stone-50">Frequently Asked Questions</h2>
            <p className="text-stone-600 dark:text-stone-400">Quick answers to common questions</p>
          </div>
          
          <div className="grid gap-6 md:grid-cols-2">
            {[
              {
                question: "How do I know which product is right for me?",
                answer: "You can consult with our Ayurvedic experts through chat or email. We'll help you understand your dosha and recommend suitable products."
              },
              {
                question: "Do you ship outside Nepal?",
                answer: "Yes! We ship worldwide. Shipping costs and delivery times vary by location."
              },
              {
                question: "What is your return policy?",
                answer: "We offer a 30-day return policy for unopened products. Contact us to initiate a return."
              },
              {
                question: "Are your products certified organic?",
                answer: "Many of our products are certified organic. Check individual product pages for certification details."
              }
            ].map((faq, index) => (
              <div key={index} className="rounded-xl bg-white p-6 shadow-sm dark:bg-stone-800">
                <h3 className="mb-2 font-semibold text-stone-900 dark:text-stone-50">{faq.question}</h3>
                <p className="text-sm text-stone-600 dark:text-stone-400">{faq.answer}</p>
              </div>
            ))}
          </div>
        </div>
      </section>
    </div>
  );
}