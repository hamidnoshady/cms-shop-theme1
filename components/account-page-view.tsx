'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import gsap from 'gsap';
import {
  CheckCircle2,
  Heart,
  LayoutDashboard,
  LogOut,
  MapPin,
  Package,
  Phone,
  ShieldCheck,
  ShoppingBag,
  User,
} from 'lucide-react';
import { toast } from 'sonner';
import { useStore } from '@/components/store-provider';
import { formatPersianNumber, formatPrice } from '@/lib/eshobe-adapter';
import { ProductCard } from '@/components/product-card';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';

type AccountTab = 'dashboard' | 'orders' | 'addresses' | 'wishlist' | 'details';

interface SavedOrderRecord {
  orderId: string;
  date: string;
  status: string;
  productTitle: string;
  quantity: number;
  totalAmount: number;
  currency: string;
  receiptUrl?: string;
}

interface SavedAddress {
  fullName: string;
  phone: string;
  city: string;
  postalCode: string;
  street: string;
}

const ORDERS_KEY = 'eshobe_orders_v1';
const ADDRESS_KEY = 'eshobe_address_v1';

export function AccountPageView() {
  const {
    user,
    loginWithPhone,
    logout,
    isEn,
    locale,
    cartCount,
    wishlistIds,
    wishlistCount,
    catalogProducts,
    site,
  } = useStore();

  const [activeTab, setActiveTab] = useState<AccountTab>('dashboard');
  const [loginMode, setLoginMode] = useState<'otp' | 'password'>('otp');
  const [phone, setPhone] = useState('');
  const [otpStep, setOtpStep] = useState<'phone' | 'code'>('phone');
  const [otpCode, setOtpCode] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [authError, setAuthError] = useState('');

  const [orders, setOrders] = useState<SavedOrderRecord[]>([]);
  const [address, setAddress] = useState<SavedAddress>({
    fullName: '',
    phone: '',
    city: isEn ? 'Tehran' : 'تهران',
    postalCode: '',
    street: '',
  });
  const [profileName, setProfileName] = useState('');
  const [profileEmail, setProfileEmail] = useState('');

  const pageRef = useRef<HTMLDivElement | null>(null);
  const contentRef = useRef<HTMLDivElement | null>(null);
  const currency = site?.store.currency || 'IRT';

  useEffect(() => {
    try {
      const rawOrders = localStorage.getItem(ORDERS_KEY);
      if (rawOrders) {
        const parsed = JSON.parse(rawOrders) as SavedOrderRecord[];
        if (Array.isArray(parsed)) setOrders(parsed);
      }
      const rawAddr = localStorage.getItem(ADDRESS_KEY);
      if (rawAddr) {
        const parsed = JSON.parse(rawAddr) as SavedAddress;
        if (parsed && typeof parsed === 'object') setAddress((prev) => ({ ...prev, ...parsed }));
      }
    } catch {
      /* ignore */
    }
  }, []);

  useEffect(() => {
    if (user) {
      setProfileName(user.name);
      setAddress((prev) => ({
        ...prev,
        fullName: prev.fullName || user.name,
        phone: prev.phone || user.phone,
      }));
    }
  }, [user]);

  // GSAP entrance on mount
  useEffect(() => {
    if (!pageRef.current) return;
    const ctx = gsap.context(() => {
      gsap.fromTo(
        '[data-gsap-account]',
        { opacity: 0, y: 20 },
        { opacity: 1, y: 0, duration: 0.5, stagger: 0.08, ease: 'power3.out', clearProps: 'transform,opacity' },
      );
    }, pageRef);
    return () => ctx.revert();
  }, [user]);

  // GSAP content transition on tab switch
  useEffect(() => {
    if (!contentRef.current) return;
    gsap.fromTo(
      contentRef.current,
      { opacity: 0, y: 12 },
      { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out', clearProps: 'transform,opacity' },
    );
  }, [activeTab]);

  const savedProducts = catalogProducts.filter((p) => wishlistIds.includes(p.id));

  const handleOtpSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (otpStep === 'phone') {
      if (phone.replace(/[^\d+]/g, '').length < 10) {
        setAuthError(
          isEn
            ? 'Please enter a valid mobile number (e.g. 09123456789).'
            : 'لطفاً شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).',
        );
        return;
      }
      setAuthError('');
      setOtpStep('code');
      return;
    }

    if (otpCode.replace(/\D/g, '').length < 4) {
      setAuthError(isEn ? 'Enter the 5-digit demo code (12345).' : 'کد تایید ۵ رقمی (۱۲۳۴۵) را وارد کنید.');
      return;
    }
    setAuthError('');
    loginWithPhone(phone.trim());
    setOtpStep('phone');
    setOtpCode('');
  };

  const handlePasswordSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!email.trim() || password.length < 4) {
      setAuthError(
        isEn
          ? 'Enter your email/mobile and password (min 4 chars).'
          : 'ایمیل یا شماره موبایل و رمز عبور معتبر وارد کنید.',
      );
      return;
    }
    setAuthError('');
    const displayName = email.includes('@') ? email.split('@')[0] : undefined;
    loginWithPhone(email.trim(), displayName);
  };

  const handleSaveAddress = (e: React.FormEvent) => {
    e.preventDefault();
    try {
      localStorage.setItem(ADDRESS_KEY, JSON.stringify(address));
    } catch {
      /* ignore */
    }
    toast.success(isEn ? 'Delivery address saved' : 'نشانی تحویل با موفقیت ذخیره شد');
  };

  const handleSaveProfile = (e: React.FormEvent) => {
    e.preventDefault();
    if (!user) return;
    loginWithPhone(user.phone, profileName.trim() || user.name);
    toast.success(isEn ? 'Account details updated' : 'اطلاعات حساب کاربری ذخیره شد');
  };

  const navItems: Array<{ id: AccountTab; label: string; icon: React.ReactNode; badge?: number }> = [
    {
      id: 'dashboard',
      label: isEn ? 'Dashboard' : 'پیشخوان',
      icon: <LayoutDashboard className="h-4 w-4" />,
    },
    {
      id: 'orders',
      label: isEn ? 'Orders' : 'سفارش‌ها',
      icon: <Package className="h-4 w-4" />,
      badge: orders.length,
    },
    {
      id: 'addresses',
      label: isEn ? 'Addresses' : 'آدرس‌ها',
      icon: <MapPin className="h-4 w-4" />,
    },
    {
      id: 'wishlist',
      label: isEn ? 'Wishlist' : 'علاقه‌مندی‌ها',
      icon: <Heart className="h-4 w-4" />,
      badge: wishlistCount,
    },
    {
      id: 'details',
      label: isEn ? 'Account Details' : 'جزئیات حساب',
      icon: <User className="h-4 w-4" />,
    },
  ];

  return (
    <div ref={pageRef} className="py-6 pb-16 sm:py-8">
      {/* .wm-account-page__header — exact replica from myaccount.css */}
      <header
        data-gsap-account
        className="mb-5 overflow-hidden rounded-[28px] border border-[#E5E0D8] px-6 py-7 shadow-[0_14px_34px_rgba(17,24,39,0.055)] sm:px-9"
        style={{
          background:
            'radial-gradient(circle at 9% 10%, rgba(200, 155, 60, 0.12), transparent 28%), linear-gradient(135deg, rgba(255, 255, 255, 0.98), rgba(249, 248, 245, 0.94))',
        }}
      >
        <span className="mb-2 inline-flex min-h-[28px] items-center rounded-full border border-[#C89B3C]/25 bg-[#C89B3C]/10 px-3 text-[12px] font-extrabold text-[#9F7425]">
          {isEn ? 'My Account' : 'حساب کاربری'}
        </span>
        <h1 className="text-[28px] font-extrabold leading-tight text-[#111827] sm:text-[38px]">
          {user
            ? isEn
              ? `Welcome, ${user.name}`
              : `خوش آمدید، ${user.name}`
            : isEn
              ? 'Sign In or Create Account'
              : 'ورود یا ثبت‌نام در فروشگاه'}
        </h1>
      </header>

      {!user ? (
        /* Logged-out view matching .wm-login-tabs + .u-columns from myaccount.css */
        <div
          data-gsap-account
          className="rounded-[28px] border border-[#E5E0D8] bg-white p-6 shadow-[0_14px_34px_rgba(17,24,39,0.055)] sm:p-8"
        >
          <div className="grid gap-7 md:grid-cols-2">
            {/* Primary Login / OTP column */}
            <div className="rounded-[18px] border border-[#E5E0D8]/75 bg-[#F9F8F5]/85 p-5 sm:p-6">
              <div className="mb-4 flex gap-2">
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('otp');
                    setAuthError('');
                  }}
                  className={`min-h-[44px] flex-1 rounded-[12px] border px-3 text-[13px] font-bold transition-colors ${
                    loginMode === 'otp'
                      ? 'border-[#111827] bg-[#111827] text-white'
                      : 'border-[#E5E0D8] bg-white text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {isEn ? 'Mobile OTP Login' : 'ورود سریع با کد تایید'}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setLoginMode('password');
                    setAuthError('');
                  }}
                  className={`min-h-[44px] flex-1 rounded-[12px] border px-3 text-[13px] font-bold transition-colors ${
                    loginMode === 'password'
                      ? 'border-[#111827] bg-[#111827] text-white'
                      : 'border-[#E5E0D8] bg-white text-[#6B7280] hover:text-[#111827]'
                  }`}
                >
                  {isEn ? 'Email & Password' : 'ورود با رمز عبور'}
                </button>
              </div>

              {loginMode === 'otp' ? (
                <form onSubmit={handleOtpSubmit} className="space-y-4">
                  <h2 className="text-[18px] font-extrabold text-[#111827]">
                    {otpStep === 'phone'
                      ? isEn
                        ? 'Enter your mobile number'
                        : 'ورود یا عضویت با شماره موبایل'
                      : isEn
                        ? 'Enter 5-digit verification code'
                        : 'کد تایید ۵ رقمی را وارد کنید'}
                  </h2>

                  {otpStep === 'phone' ? (
                    <div className="space-y-1.5">
                      <Label htmlFor="acc-otp-phone" className="text-[12px] font-extrabold text-[#111827]">
                        {isEn ? 'Mobile Number' : 'شماره موبایل'}
                      </Label>
                      <Input
                        id="acc-otp-phone"
                        type="tel"
                        dir="ltr"
                        required
                        value={phone}
                        onChange={(e) => setPhone(e.target.value)}
                        placeholder="09123456789"
                        className="h-11 rounded-[14px] border-[#E5E0D8] bg-white text-center font-bold tracking-wider"
                      />
                    </div>
                  ) : (
                    <div className="space-y-3">
                      <div className="rounded-[12px] border border-[#C89B3C]/30 bg-[#C89B3C]/10 px-3 py-2 text-center text-[12px] font-bold text-[#9F7425]">
                        {isEn ? 'Demo verification code: 12345' : 'کد تایید آزمایشی: ۱۲۳۴۵'}
                      </div>
                      <Input
                        type="text"
                        inputMode="numeric"
                        maxLength={5}
                        dir="ltr"
                        required
                        value={otpCode}
                        onChange={(e) => setOtpCode(e.target.value)}
                        placeholder="12345"
                        className="h-12 rounded-[14px] border-[#E5E0D8] bg-white text-center text-[20px] font-extrabold tracking-[8px]"
                      />
                    </div>
                  )}

                  {authError && (
                    <p className="rounded-[12px] border border-[#B42318]/20 bg-[#FEF3F2] px-3 py-2 text-[12.5px] font-semibold text-[#B42318]">
                      {authError}
                    </p>
                  )}

                  <Button type="submit" className="wm-cta-dark h-11 w-full rounded-[14px] text-[13.5px] font-extrabold">
                    <Phone className="h-4 w-4" />
                    <span>
                      {otpStep === 'phone'
                        ? isEn
                          ? 'Send Verification Code'
                          : 'ارسال کد تایید'
                        : isEn
                          ? 'Verify & Sign In'
                          : 'تایید و ورود به حساب'}
                    </span>
                  </Button>
                </form>
              ) : (
                <form onSubmit={handlePasswordSubmit} className="space-y-3.5">
                  <h2 className="text-[18px] font-extrabold text-[#111827]">
                    {isEn ? 'Sign in with password' : 'ورود با ایمیل یا موبایل'}
                  </h2>
                  <div className="space-y-1.5">
                    <Label htmlFor="acc-email" className="text-[12px] font-extrabold text-[#111827]">
                      {isEn ? 'Email or Mobile' : 'ایمیل یا شماره موبایل'}
                    </Label>
                    <Input
                      id="acc-email"
                      type="text"
                      required
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="user@example.com"
                      className="h-11 rounded-[14px] border-[#E5E0D8] bg-white"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="acc-pass" className="text-[12px] font-extrabold text-[#111827]">
                      {isEn ? 'Password' : 'رمز عبور'}
                    </Label>
                    <Input
                      id="acc-pass"
                      type="password"
                      required
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="h-11 rounded-[14px] border-[#E5E0D8] bg-white"
                    />
                  </div>

                  {authError && (
                    <p className="rounded-[12px] border border-[#B42318]/20 bg-[#FEF3F2] px-3 py-2 text-[12.5px] font-semibold text-[#B42318]">
                      {authError}
                    </p>
                  )}

                  <Button type="submit" className="wm-cta-dark h-11 w-full rounded-[14px] text-[13.5px] font-extrabold">
                    {isEn ? 'Sign In' : 'ورود به حساب کاربری'}
                  </Button>
                </form>
              )}
            </div>

            {/* Benefits & instant demo column */}
            <div className="flex flex-col justify-between rounded-[18px] border border-[#E5E0D8]/75 bg-[#F9F8F5]/85 p-5 sm:p-6">
              <div className="space-y-4">
                <h2 className="text-[18px] font-extrabold text-[#111827]">
                  {isEn ? 'Member Benefits' : 'مزایای حساب کاربری فروشگاه'}
                </h2>
                <ul className="space-y-3 text-[13.5px] text-[#1F2937]">
                  <li className="flex items-start gap-2.5">
                    <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-[#C89B3C]" />
                    <span>
                      {isEn
                        ? 'Track every order status and official Eshobe receipt in one place.'
                        : 'پیگیری لحظه‌ای وضعیت سفارش‌ها و دسترسی به رسیدهای رسمی خرید.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <MapPin className="mt-0.5 h-4 w-4 shrink-0 text-[#C89B3C]" />
                    <span>
                      {isEn
                        ? 'Save your delivery addresses for faster one-tap checkout.'
                        : 'ذخیره آدرس‌های تحویل برای ثبت سفارش سریع‌تر در خریدهای بعدی.'}
                    </span>
                  </li>
                  <li className="flex items-start gap-2.5">
                    <Heart className="mt-0.5 h-4 w-4 shrink-0 text-[#C89B3C]" />
                    <span>
                      {isEn
                        ? 'Keep your saved wishlist products synced across visits.'
                        : 'مدیریت لیست علاقه‌مندی‌ها و مقایسه سریع کالاهای منتخب.'}
                    </span>
                  </li>
                </ul>
              </div>

              <div className="mt-6 rounded-[16px] border border-[#C89B3C]/25 bg-white p-4">
                <p className="text-[12.5px] font-bold text-[#6B7280]">
                  {isEn ? 'Want to preview the member dashboard right away?' : 'می‌خواهید پنل کاربری را سریع مشاهده کنید؟'}
                </p>
                <Button
                  type="button"
                  variant="outline"
                  onClick={() =>
                    loginWithPhone('09123456789', isEn ? 'Demo Member' : 'حمید نوشادی')
                  }
                  className="mt-3 h-10 w-full rounded-[12px] border-[#C89B3C]/50 bg-[#F9F8F5] text-[13px] font-extrabold text-[#9F7425] hover:bg-[#C89B3C]/10"
                >
                  {isEn ? 'Continue with Demo Account' : 'ورود سریع با حساب آزمایشی'}
                </Button>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* Logged-in .wm-account-layout matching myaccount.css */
        <div className="grid items-start gap-5 lg:grid-cols-[minmax(230px,0.28fr)_minmax(0,1fr)]">
          {/* Sticky sidebar navigation (.woocommerce-MyAccount-navigation) */}
          <aside
            data-gsap-account
            className="rounded-[28px] border border-[#E5E0D8] bg-white p-3.5 shadow-[0_14px_34px_rgba(17,24,39,0.055)] lg:sticky lg:top-[96px]"
          >
            <div className="mb-3 rounded-[18px] bg-[#F9F8F5] px-4 py-3">
              <p className="text-[14px] font-extrabold text-[#111827]">{user.name}</p>
              <p className="text-[12px] font-semibold text-[#6B7280] tabular-nums" dir="ltr">
                {user.phone}
              </p>
            </div>
            <ul className="flex flex-wrap gap-1 lg:flex-col">
              {navItems.map((item) => {
                const active = activeTab === item.id;
                return (
                  <li key={item.id} className="flex-1 lg:flex-none">
                    <button
                      type="button"
                      onClick={() => setActiveTab(item.id)}
                      className={`flex min-h-[44px] w-full items-center justify-between gap-2 rounded-[12px] px-4 text-[13.5px] font-bold transition-colors ${
                        active
                          ? 'bg-[#C89B3C]/12 text-[#9F7425]'
                          : 'text-[#1F2937] hover:bg-[#F9F8F5] hover:text-[#9F7425]'
                      }`}
                    >
                      <span className="inline-flex items-center gap-2.5">
                        {item.icon}
                        <span>{item.label}</span>
                      </span>
                      {item.badge != null && item.badge > 0 && (
                        <span className="rounded-full bg-[#C89B3C]/15 px-2 py-0.5 text-[11px] font-extrabold text-[#9F7425] tabular-nums">
                          {formatPersianNumber(item.badge, locale)}
                        </span>
                      )}
                    </button>
                  </li>
                );
              })}
              <li className="w-full pt-1 lg:border-t lg:border-[#E5E0D8]/70 lg:pt-2">
                <button
                  type="button"
                  onClick={() => {
                    logout();
                    toast.info(isEn ? 'Signed out of your account' : 'از حساب کاربری خارج شدید');
                  }}
                  className="flex min-h-[44px] w-full items-center gap-2.5 rounded-[12px] px-4 text-[13.5px] font-bold text-[#6B7280] transition-colors hover:bg-[#FEF3F2] hover:text-[#B42318]"
                >
                  <LogOut className="h-4 w-4" />
                  <span>{isEn ? 'Sign Out' : 'خروج از حساب'}</span>
                </button>
              </li>
            </ul>
          </aside>

          {/* Main content card (.woocommerce-MyAccount-content) */}
          <div
            ref={contentRef}
            data-gsap-account
            className="min-w-0 rounded-[28px] border border-[#E5E0D8] bg-white p-6 shadow-[0_14px_34px_rgba(17,24,39,0.055)] sm:p-8"
          >
            {activeTab === 'dashboard' && (
              <div className="space-y-6">
                <div>
                  <h2 className="text-[20px] font-extrabold text-[#111827]">
                    {isEn ? 'Account Overview' : 'پیشخوان حساب کاربری'}
                  </h2>
                  <p className="mt-1.5 text-[14px] leading-relaxed text-[#6B7280]">
                    {isEn
                      ? 'From your account dashboard you can view recent orders, manage your shipping address, and review saved products.'
                      : 'از پیشخوان حساب کاربری خود می‌توانید سفارش‌های اخیر را مشاهده کرده، آدرس تحویل را مدیریت کنید و کالاهای منتخب خود را ببینید.'}
                  </p>
                </div>

                <div className="grid gap-4 sm:grid-cols-3">
                  <button
                    type="button"
                    onClick={() => setActiveTab('orders')}
                    className="rounded-[20px] border border-[#E5E0D8] bg-[#F9F8F5] p-5 text-start transition-colors hover:border-[#C89B3C]"
                  >
                    <Package className="h-6 w-6 text-[#C89B3C]" />
                    <p className="mt-3 text-[22px] font-extrabold text-[#111827] tabular-nums">
                      {formatPersianNumber(orders.length, locale)}
                    </p>
                    <p className="text-[12.5px] font-bold text-[#6B7280]">
                      {isEn ? 'Placed Orders' : 'سفارش ثبت‌شده'}
                    </p>
                  </button>

                  <button
                    type="button"
                    onClick={() => setActiveTab('wishlist')}
                    className="rounded-[20px] border border-[#E5E0D8] bg-[#F9F8F5] p-5 text-start transition-colors hover:border-[#C89B3C]"
                  >
                    <Heart className="h-6 w-6 text-[#C89B3C]" />
                    <p className="mt-3 text-[22px] font-extrabold text-[#111827] tabular-nums">
                      {formatPersianNumber(wishlistCount, locale)}
                    </p>
                    <p className="text-[12.5px] font-bold text-[#6B7280]">
                      {isEn ? 'Saved Wishlist' : 'کالای موردعلاقه'}
                    </p>
                  </button>

                  <Link
                    href="/cart"
                    className="rounded-[20px] border border-[#E5E0D8] bg-[#F9F8F5] p-5 text-start transition-colors hover:border-[#C89B3C]"
                  >
                    <ShoppingBag className="h-6 w-6 text-[#C89B3C]" />
                    <p className="mt-3 text-[22px] font-extrabold text-[#111827] tabular-nums">
                      {formatPersianNumber(cartCount, locale)}
                    </p>
                    <p className="text-[12.5px] font-bold text-[#6B7280]">
                      {isEn ? 'Items in Cart' : 'کالا در سبد خرید'}
                    </p>
                  </Link>
                </div>
              </div>
            )}

            {activeTab === 'orders' && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-extrabold text-[#111827]">
                  {isEn ? 'Your Orders' : 'تاریخچه سفارش‌ها'}
                </h2>

                {orders.length === 0 ? (
                  <div className="rounded-[18px] border border-[#E5E0D8] bg-[#F9F8F5] p-8 text-center">
                    <p className="text-[14.5px] font-bold text-[#111827]">
                      {isEn ? 'No orders placed yet.' : 'هنوز سفارشی ثبت نکرده‌اید.'}
                    </p>
                    <Button
                      nativeButton={false}
                      className="wm-cta-dark mt-4 h-10 rounded-[14px] px-5 text-[13px] font-extrabold"
                      render={<Link href="/shop" />}
                    >
                      {isEn ? 'Start Shopping' : 'مشاهده محصولات فروشگاه'}
                    </Button>
                  </div>
                ) : (
                  <div className="overflow-x-auto">
                    <table className="w-full border-collapse text-[13px]">
                      <thead>
                        <tr className="border-b border-[#E5E0D8] text-start text-[12px] font-extrabold text-[#6B7280]">
                          <th className="px-3 py-3 text-start">{isEn ? 'Order' : 'کد سفارش'}</th>
                          <th className="px-3 py-3 text-start">{isEn ? 'Item' : 'محصول'}</th>
                          <th className="px-3 py-3 text-start">{isEn ? 'Status' : 'وضعیت'}</th>
                          <th className="px-3 py-3 text-start">{isEn ? 'Total' : 'مبلغ کل'}</th>
                          <th className="px-3 py-3 text-start">{isEn ? 'Receipt' : 'رسید'}</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-[#E5E0D8]/70">
                        {orders.map((ord) => (
                          <tr key={ord.orderId}>
                            <td className="px-3 py-3.5 font-mono font-extrabold text-[#111827]">
                              #{ord.orderId}
                            </td>
                            <td className="px-3 py-3.5 font-bold text-[#1F2937]">
                              {ord.productTitle}
                            </td>
                            <td className="px-3 py-3.5">
                              <span className="inline-flex items-center gap-1 rounded-full bg-[#ECFDF3] px-2.5 py-1 text-[11.5px] font-extrabold text-[#027A48]">
                                <CheckCircle2 className="h-3.5 w-3.5" />
                                {ord.status}
                              </span>
                            </td>
                            <td className="px-3 py-3.5 font-extrabold text-[#9F7425] tabular-nums">
                              {formatPrice(ord.totalAmount, ord.currency || currency, locale)}
                            </td>
                            <td className="px-3 py-3.5">
                              {ord.receiptUrl ? (
                                <Link
                                  href={ord.receiptUrl}
                                  className="inline-flex rounded-[10px] bg-[#111827] px-3 py-1.5 text-[12px] font-bold text-white hover:opacity-90"
                                >
                                  {isEn ? 'View' : 'مشاهده'}
                                </Link>
                              ) : (
                                '—'
                              )}
                            </td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                )}
              </div>
            )}

            {activeTab === 'addresses' && (
              <form onSubmit={handleSaveAddress} className="space-y-4">
                <h2 className="text-[20px] font-extrabold text-[#111827]">
                  {isEn ? 'Shipping Address' : 'نشانی تحویل سفارش'}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="addr-name" className="text-[12px] font-extrabold">
                      {isEn ? 'Recipient Name' : 'نام گیرنده'}
                    </Label>
                    <Input
                      id="addr-name"
                      value={address.fullName}
                      onChange={(e) => setAddress((p) => ({ ...p, fullName: e.target.value }))}
                      className="h-11 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="addr-phone" className="text-[12px] font-extrabold">
                      {isEn ? 'Phone' : 'شماره تماس'}
                    </Label>
                    <Input
                      id="addr-phone"
                      dir="ltr"
                      value={address.phone}
                      onChange={(e) => setAddress((p) => ({ ...p, phone: e.target.value }))}
                      className="h-11 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="addr-city" className="text-[12px] font-extrabold">
                      {isEn ? 'City' : 'شهر'}
                    </Label>
                    <Input
                      id="addr-city"
                      value={address.city}
                      onChange={(e) => setAddress((p) => ({ ...p, city: e.target.value }))}
                      className="h-11 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="addr-postal" className="text-[12px] font-extrabold">
                      {isEn ? 'Postal Code' : 'کد پستی'}
                    </Label>
                    <Input
                      id="addr-postal"
                      dir="ltr"
                      value={address.postalCode}
                      onChange={(e) => setAddress((p) => ({ ...p, postalCode: e.target.value }))}
                      className="h-11 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5]"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="addr-street" className="text-[12px] font-extrabold">
                    {isEn ? 'Full Street Address' : 'نشانی دقیق'}
                  </Label>
                  <Textarea
                    id="addr-street"
                    rows={3}
                    value={address.street}
                    onChange={(e) => setAddress((p) => ({ ...p, street: e.target.value }))}
                    className="rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5]"
                  />
                </div>
                <Button type="submit" className="wm-cta-dark h-11 rounded-[14px] px-6 text-[13.5px] font-extrabold">
                  {isEn ? 'Save Address' : 'ذخیره آدرس'}
                </Button>
              </form>
            )}

            {activeTab === 'wishlist' && (
              <div className="space-y-5">
                <h2 className="text-[20px] font-extrabold text-[#111827]">
                  {isEn ? 'Saved Wishlist' : 'لیست علاقه‌مندی‌ها'}
                </h2>
                {savedProducts.length === 0 ? (
                  <div className="rounded-[18px] border border-[#E5E0D8] bg-[#F9F8F5] p-8 text-center">
                    <p className="text-[14px] font-semibold text-[#6B7280]">
                      {isEn
                        ? 'You have no saved products yet.'
                        : 'هنوز محصولی به لیست علاقه‌مندی‌ها اضافه نکرده‌اید.'}
                    </p>
                  </div>
                ) : (
                  <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-3">
                    {savedProducts.map((p) => (
                      <ProductCard key={p.id} product={p} />
                    ))}
                  </div>
                )}
              </div>
            )}

            {activeTab === 'details' && (
              <form onSubmit={handleSaveProfile} className="space-y-4">
                <h2 className="text-[20px] font-extrabold text-[#111827]">
                  {isEn ? 'Account Details' : 'جزئیات حساب کاربری'}
                </h2>
                <div className="grid gap-4 sm:grid-cols-2">
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-name" className="text-[12px] font-extrabold">
                      {isEn ? 'Full Name' : 'نام و نام خانوادگی'}
                    </Label>
                    <Input
                      id="prof-name"
                      value={profileName}
                      onChange={(e) => setProfileName(e.target.value)}
                      className="h-11 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5]"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="prof-phone" className="text-[12px] font-extrabold">
                      {isEn ? 'Mobile Phone' : 'شماره موبایل'}
                    </Label>
                    <Input
                      id="prof-phone"
                      dir="ltr"
                      disabled
                      value={user.phone}
                      className="h-11 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5] opacity-70"
                    />
                  </div>
                </div>
                <div className="space-y-1.5">
                  <Label htmlFor="prof-email" className="text-[12px] font-extrabold">
                    {isEn ? 'Email Address (Optional)' : 'ایمیل (اختیاری)'}
                  </Label>
                  <Input
                    id="prof-email"
                    type="email"
                    value={profileEmail}
                    onChange={(e) => setProfileEmail(e.target.value)}
                    placeholder="name@example.com"
                    className="h-11 rounded-[14px] border-[#E5E0D8] bg-[#F9F8F5]"
                  />
                </div>
                <Button type="submit" className="wm-cta-dark h-11 rounded-[14px] px-6 text-[13.5px] font-extrabold">
                  {isEn ? 'Save Changes' : 'ذخیره تغییرات'}
                </Button>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
