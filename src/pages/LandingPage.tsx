import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  ArrowRight,
  CheckCircle2,
  Clock,
  KeyRound,
  MapPin,
  ShieldCheck,
  Sparkles,
  Users,
  Wallet,
} from 'lucide-react';
import { Logo } from '../components/Logo';
import { useAuth } from '../context/AuthContext';
import { api } from '../services/api';
import type { Restaurant } from '../types';

export function LandingPage() {
  const { student } = useAuth();
  const [poolSize, setPoolSize] = useState(5);
  const [restaurants, setRestaurants] = useState<Restaurant[]>([]);

  useEffect(() => {
    api.getRestaurants().then((r) => setRestaurants(r.slice(0, 3))).catch(() => {});
  }, []);

  const foodPrice = 99;
  const soloDelivery = 40;
  const platformFee = 5;
  const sharedDelivery = Number((soloDelivery / poolSize).toFixed(2));
  const soloTotal = foodPrice + soloDelivery + platformFee;
  const poolTotal = Number((foodPrice + sharedDelivery + platformFee).toFixed(2));
  const savings = Number((soloTotal - poolTotal).toFixed(2));

  return (
    <div className="min-h-screen bg-[#F7F9F7] text-[#11241A]">
      {/* Header */}
      <header className="sticky top-0 z-30 bg-white/95 backdrop-blur border-b border-[#DCE8DF]">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 h-16 flex items-center justify-between">
          <Logo size="md" to="/" />
          <div className="flex items-center gap-3">
            {student ? (
              <Link
                to="/dashboard"
                className="inline-flex items-center gap-2 rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#073820] transition-colors"
              >
                Go to Dashboard <ArrowRight className="w-4 h-4" />
              </Link>
            ) : (
              <>
                <Link
                  to="/auth"
                  className="rounded-xl px-4 py-2 text-sm font-bold text-[#0B4F2E] hover:bg-[#ECF8F0] transition-colors"
                >
                  Student Login
                </Link>
                <Link
                  to="/auth?tab=register"
                  className="rounded-xl bg-[#0B4F2E] px-4 py-2.5 text-sm font-bold text-white hover:bg-[#073820] transition-colors shadow-sm"
                >
                  Get Started Free
                </Link>
              </>
            )}
          </div>
        </div>
      </header>

      {/* Hero Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 pt-12 pb-14 lg:pt-16 lg:pb-20">
        <div className="grid lg:grid-cols-12 gap-10 items-center">
          <div className="lg:col-span-7">
            <div className="inline-flex items-center gap-2 rounded-full bg-[#DFF3E6] px-3.5 py-1.5 text-xs font-bold text-[#0B4F2E] mb-5">
              <Sparkles className="w-3.5 h-3.5" />
              AI-Powered Campus Food Order Pooling
            </div>
            <h1 className="font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-[#0B4F2E] leading-[1.08]">
              Order Together. <br />
              <span className="text-[#16A34A]">Save Together.</span>
            </h1>
            <p className="mt-5 text-base sm:text-lg text-slate-600 max-w-2xl leading-relaxed">
              Stop paying ₹40 delivery alone or chasing friends for split bills. Campus Pool groups nearby hostel students ordering from the same restaurant — with separate carts, individual UPI payments, one campus gate drop, and personal 6-digit pickup OTPs.
            </p>

            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Link
                to={student ? '/pools' : '/auth'}
                className="inline-flex items-center gap-2 rounded-2xl bg-[#0B4F2E] px-6 py-3.5 text-base font-bold text-white hover:bg-[#073820] transition-all shadow-md"
              >
                {student ? 'Browse Active Pools' : 'Start or Join a Pool'}
                <ArrowRight className="w-5 h-5" />
              </Link>
              <Link
                to="/restaurants"
                className="inline-flex items-center gap-2 rounded-2xl bg-white border border-[#DCE8DF] px-6 py-3.5 text-base font-bold text-[#0B4F2E] hover:bg-[#ECF8F0] transition-colors"
              >
                Explore Sample Menus
              </Link>
            </div>

            <div className="mt-8 grid grid-cols-3 gap-4 max-w-lg">
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-3.5">
                <div className="text-xl font-extrabold text-[#0B4F2E]">80%</div>
                <div className="text-xs text-slate-500 mt-0.5">Delivery fee cut (5 students)</div>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-3.5">
                <div className="text-xl font-extrabold text-[#0B4F2E]">100%</div>
                <div className="text-xs text-slate-500 mt-0.5">Individual carts & UPI</div>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-3.5">
                <div className="text-xl font-extrabold text-[#0B4F2E]">6-Digit</div>
                <div className="text-xs text-slate-500 mt-0.5">Private pickup OTP</div>
              </div>
            </div>
          </div>

          {/* Interactive ₹99 Savings Card */}
          <div className="lg:col-span-5">
            <div className="bg-white rounded-3xl border border-[#CBE9D5] shadow-xl p-6 sm:p-7">
              <div className="flex items-center justify-between mb-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-[#16A34A]">
                    Live Bill Simulator
                  </span>
                  <h2 className="font-display font-bold text-xl text-[#0B4F2E]">
                    ₹99 Meal Breakdown
                  </h2>
                </div>
                <span className="rounded-full bg-[#DFF3E6] px-3 py-1 text-xs font-bold text-[#0B4F2E]">
                  {poolSize} Students
                </span>
              </div>

              <label className="block text-xs font-semibold text-slate-600 mb-2">
                Adjust students in your Campus Pool: <span className="text-[#0B4F2E] font-bold">{poolSize}</span>
              </label>
              <input
                type="range"
                min={1}
                max={6}
                value={poolSize}
                onChange={(e) => setPoolSize(Number(e.target.value))}
                className="w-full accent-[#0B4F2E] cursor-pointer mb-5"
              />

              <div className="space-y-2.5 text-sm bg-[#F7F9F7] rounded-2xl p-4 border border-[#E6EFE8]">
                <div className="flex justify-between">
                  <span className="text-slate-600">Food Price (e.g. Paneer Bowl)</span>
                  <span className="font-bold">₹{foodPrice}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Solo Delivery Charge</span>
                  <span className="text-slate-400 line-through">₹{soloDelivery}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Shared Delivery (₹40 ÷ {poolSize})</span>
                  <span className="font-bold text-[#0B4F2E]">₹{sharedDelivery}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-slate-600">Platform Fee</span>
                  <span className="font-bold">₹{platformFee}</span>
                </div>
                <div className="border-t border-dashed border-slate-300 pt-2.5 mt-2 flex justify-between items-center">
                  <div>
                    <div className="text-[11px] text-slate-500">Solo Total</div>
                    <div className="text-sm font-bold text-slate-400 line-through">₹{soloTotal}</div>
                  </div>
                  <div className="text-right">
                    <div className="text-[11px] font-bold text-[#0B4F2E]">Campus Pool Total</div>
                    <div className="text-2xl font-extrabold text-[#0B4F2E]">₹{poolTotal}</div>
                  </div>
                </div>
              </div>

              <div className="mt-4 rounded-2xl bg-[#0B4F2E] text-white p-4 flex items-center justify-between">
                <div>
                  <div className="text-xs text-[#DFF3E6]">You Save Immediately</div>
                  <div className="text-lg font-extrabold">₹{savings} per order</div>
                </div>
                <Link
                  to="/auth"
                  className="rounded-xl bg-[#DFF3E6] text-[#0B4F2E] px-4 py-2 text-xs font-extrabold hover:bg-white transition-colors"
                >
                  Try Demo Now
                </Link>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* 3 Problems -> 3 Solutions */}
      <section className="bg-white border-y border-[#DCE8DF] py-14">
        <div className="max-w-7xl mx-auto px-4 sm:px-6">
          <div className="text-center max-w-2xl mx-auto mb-10">
            <h2 className="font-display text-3xl font-extrabold text-[#0B4F2E]">
              Built for Real Campus Ordering Pain Points
            </h2>
            <p className="text-sm text-slate-600 mt-2">
              Every part of Campus Pool is engineered around hostel life, strict gate rules, and student budgets.
            </p>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            <div className="rounded-2xl bg-[#F7F9F7] border border-[#DCE8DF] p-6">
              <div className="w-11 h-11 rounded-xl bg-[#DFF3E6] text-[#0B4F2E] flex items-center justify-center mb-4">
                <Wallet className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-lg text-[#0B4F2E]">
                No Repeated Delivery Fees
              </h3>
              <p className="text-sm text-slate-600 mt-2">
                Group 3–5 hostelmates in a 20-minute window and split the ₹40 delivery charge down to ₹8 each.
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F9F7] border border-[#DCE8DF] p-6">
              <div className="w-11 h-11 rounded-xl bg-[#DFF3E6] text-[#0B4F2E] flex items-center justify-center mb-4">
                <Users className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-lg text-[#0B4F2E]">
                Separate Carts & Own UPI
              </h3>
              <p className="text-sm text-slate-600 mt-2">
                Never front the whole hostel's bill again. Each student manages an independent cart and pays only their share.
              </p>
            </div>
            <div className="rounded-2xl bg-[#F7F9F7] border border-[#DCE8DF] p-6">
              <div className="w-11 h-11 rounded-xl bg-[#DFF3E6] text-[#0B4F2E] flex items-center justify-center mb-4">
                <KeyRound className="w-6 h-6" />
              </div>
              <h3 className="font-display font-bold text-lg text-[#0B4F2E]">
                Campus Gate + Personal OTP
              </h3>
              <p className="text-sm text-slate-600 mt-2">
                One coordinated drop at your campus pickup pavilion, secured by a private 6-digit OTP per student.
              </p>
            </div>
          </div>

          {/* Verified Student Survey Evidence */}
          <div className="mt-12 rounded-3xl bg-[#ECF8F0] border border-[#CBE9D5] p-6 sm:p-8">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-3 mb-6">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-[#16A34A]">
                  Campus Research Evidence
                </span>
                <h3 className="font-display text-xl sm:text-2xl font-extrabold text-[#0B4F2E] mt-0.5">
                  Why Students Need Campus Pool (59 Survey Responses)
                </h3>
              </div>
              <span className="inline-flex items-center gap-1.5 rounded-full bg-white border border-[#CBE9D5] px-3.5 py-1.5 text-xs font-semibold text-[#0B4F2E]">
                Note: Limited single-campus student sample
              </span>
            </div>

            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-4">
                <div className="text-2xl font-extrabold text-[#0B4F2E]">32 / 33</div>
                <div className="text-xs text-slate-600 mt-1">
                  Order food in groups at least sometimes
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-4">
                <div className="text-2xl font-extrabold text-[#0B4F2E]">22 / 36</div>
                <div className="text-xs text-slate-600 mt-1">
                  Experience one student paying the entire bill first
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-4">
                <div className="text-2xl font-extrabold text-[#0B4F2E]">24</div>
                <div className="text-xs text-slate-600 mt-1">
                  Identify delivery & platform charges as a major cost concern
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-4">
                <div className="text-2xl font-extrabold text-[#0B4F2E]">18 / 33</div>
                <div className="text-xs text-slate-600 mt-1">
                  Must collect deliveries at the main campus gate
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-4">
                <div className="text-2xl font-extrabold text-[#0B4F2E]">16</div>
                <div className="text-xs text-slate-600 mt-1">
                  Report frequent delivery delays on campus orders
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-4">
                <div className="text-2xl font-extrabold text-[#0B4F2E]">15</div>
                <div className="text-xs text-slate-600 mt-1">
                  Report pickup coordination difficulties at gates
                </div>
              </div>
              <div className="bg-white rounded-2xl border border-[#DCE8DF] p-4">
                <div className="text-2xl font-extrabold text-[#0B4F2E]">14</div>
                <div className="text-xs text-slate-600 mt-1">
                  Report campus restrictions on delivery riders entering
                </div>
              </div>
              <div className="bg-[#0B4F2E] text-white rounded-2xl p-4 flex flex-col justify-center">
                <div className="text-2xl font-extrabold">59</div>
                <div className="text-xs text-[#DFF3E6] mt-1">
                  Total responses analyzed (limited single-campus sample)
                </div>
              </div>
            </div>
          </div>
        </div>
      </section>

      {/* Partner Sample Restaurants Preview */}
      {restaurants.length > 0 && (
        <section className="max-w-7xl mx-auto px-4 sm:px-6 py-14">
          <div className="flex items-center justify-between mb-6">
            <div>
              <h2 className="font-display text-2xl font-extrabold text-[#0B4F2E]">
                Campus Favorite Restaurants
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Curated sample restaurants with student-friendly ₹99 combos
              </p>
            </div>
            <Link
              to="/restaurants"
              className="text-sm font-bold text-[#0B4F2E] hover:underline inline-flex items-center gap-1"
            >
              View all <ArrowRight className="w-4 h-4" />
            </Link>
          </div>
          <div className="grid md:grid-cols-3 gap-6">
            {restaurants.map((r) => (
              <Link
                key={r.id}
                to={`/restaurants/${r.id}`}
                className="bg-white rounded-2xl border border-[#DCE8DF] overflow-hidden shadow-sm hover:shadow-md transition-all"
              >
                <img src={r.image_url} alt={r.name} className="w-full h-40 object-cover" />
                <div className="p-4">
                  <div className="flex items-center justify-between">
                    <h3 className="font-display font-bold text-base text-[#11241A]">{r.name}</h3>
                    <span className="rounded-lg bg-[#DFF3E6] px-2 py-0.5 text-xs font-bold text-[#0B4F2E]">
                      ★ {r.rating}
                    </span>
                  </div>
                  <p className="text-xs text-slate-500 mt-1">{r.cuisine_type}</p>
                  <div className="mt-3 flex items-center justify-between text-xs font-semibold text-[#0B4F2E]">
                    <span>{r.active_pool_count} active pool(s)</span>
                    <span>{r.campus_distance_km} km away</span>
                  </div>
                </div>
              </Link>
            ))}
          </div>
        </section>
      )}

      <footer className="bg-[#0B4F2E] text-white py-8">
        <div className="max-w-7xl mx-auto px-4 sm:px-6 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#DFF3E6]">
          <div className="flex items-center gap-2 font-semibold">
            <ShieldCheck className="w-4 h-4" />
            Campus Pool • Local Simulated UPI & Sample Restaurant Data
          </div>
          <div className="flex items-center gap-4">
            <span>Demo Student: aarav@campuspool.edu / Campus@123</span>
            <span>Admin: admin@campuspool.edu / Admin@123</span>
          </div>
        </div>
      </footer>
    </div>
  );
}
