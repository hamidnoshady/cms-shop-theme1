'use client';

import React, { useEffect, useState } from 'react';
import { Phone, ShieldCheck, ArrowRight, ArrowLeft } from 'lucide-react';
import { useStore } from '@/components/store-provider';
import { formatPersianNumber } from '@/lib/eshobe-adapter';
import { Dialog, DialogContent, DialogHeader, DialogTitle } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Button } from '@/components/ui/button';

export function OtpAuthDialog() {
  const { authOpen, setAuthOpen, isEn, locale, dir, user, loginWithPhone, logout } = useStore();
  const [step, setStep] = useState<'phone' | 'code'>('phone');
  const [phone, setPhone] = useState('');
  const [code, setCode] = useState('');
  const [name, setName] = useState('');
  const [error, setError] = useState('');
  const [countdown, setCountdown] = useState(0);

  useEffect(() => {
    if (!authOpen) {
      setStep('phone');
      setError('');
      setCode('');
    }
  }, [authOpen]);

  useEffect(() => {
    if (countdown <= 0) return;
    const t = setInterval(() => setCountdown((c) => Math.max(0, c - 1)), 1000);
    return () => clearInterval(t);
  }, [countdown]);

  const handleRequestCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = phone.replace(/[^\d+]/g, '');
    if (cleaned.length < 10) {
      setError(isEn ? 'Enter a valid mobile number (e.g. 09123456789).' : 'لطفاً شماره موبایل معتبر وارد کنید (مثلاً ۰۹۱۲۳۴۵۶۷۸۹).');
      return;
    }
    setError('');
    setStep('code');
    setCountdown(60);
  };

  const handleVerifyCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleanedCode = code.replace(/\D/g, '');
    if (cleanedCode.length < 4) {
      setError(isEn ? 'Enter the 5-digit verification code.' : 'لطفاً کد تایید ۵ رقمی را وارد کنید.');
      return;
    }
    setError('');
    loginWithPhone(phone.trim(), name.trim() || undefined);
  };

  const BackArrow = dir === 'rtl' ? ArrowRight : ArrowLeft;

  return (
    <Dialog open={authOpen} onOpenChange={setAuthOpen}>
      <DialogContent className="max-w-[410px] overflow-hidden rounded-[28px] border border-[#E5E0D8] bg-white p-0 shadow-[0_24px_60px_rgba(17,24,39,0.16)]">
        {/* Signature 3px centered gold accent stripe from otp-modal.css */}
        <div className="wm-gold-stripe h-[3px] w-full" aria-hidden="true" />

        <div className="p-6 pt-7 sm:p-7">
          <DialogHeader className="text-start">
            <DialogTitle className="text-[20px] font-extrabold text-[#111827]">
              {user
                ? isEn
                  ? 'Your Account'
                  : 'حساب کاربری شما'
                : step === 'phone'
                  ? isEn
                    ? 'Sign In / Register'
                    : 'ورود یا ثبت‌نام'
                  : isEn
                    ? 'Enter Verification Code'
                    : 'کد تایید را وارد کنید'}
            </DialogTitle>
          </DialogHeader>

          {user ? (
            <div className="mt-5 space-y-4">
              <div className="rounded-[18px] border border-[#E5E0D8] bg-[#F9F8F5] p-4">
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 items-center justify-center rounded-[14px] bg-[#C89B3C]/15 text-[#9F7425]">
                    <ShieldCheck className="h-5 w-5" />
                  </div>
                  <div>
                    <p className="text-[15px] font-extrabold text-[#111827]">{user.name}</p>
                    <p className="text-[13px] text-[#6B7280] tabular-nums" dir="ltr">
                      {user.phone}
                    </p>
                  </div>
                </div>
              </div>
              <Button
                type="button"
                variant="outline"
                onClick={() => {
                  logout();
                  setAuthOpen(false);
                }}
                className="h-11 w-full rounded-[16px] border-[#E5E0D8] text-[#C0392B] hover:bg-[#C0392B]/5"
              >
                {isEn ? 'Sign Out' : 'خروج از حساب کاربری'}
              </Button>
            </div>
          ) : step === 'phone' ? (
            <form onSubmit={handleRequestCode} className="mt-3 space-y-3.5">
              <p className="text-[13px] leading-relaxed text-[#6B7280]">
                {isEn
                  ? 'Enter your mobile number to receive a one-time login code.'
                  : 'سلام! برای ورود یا ثبت‌نام، شماره موبایل خود را وارد کنید.'}
              </p>

              <div className="relative">
                <Input
                  type="tel"
                  dir="ltr"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="09123456789"
                  className="h-12 rounded-[18px] border-[#E5E0D8] bg-[#F9F8F5] text-center text-[15px] font-bold tracking-wider focus-visible:border-[#C89B3C] focus-visible:ring-[#C89B3C]/20"
                  required
                />
              </div>

              <Input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder={isEn ? 'Your name (optional)' : 'نام شما (اختیاری)'}
                className="h-11 rounded-[16px] border-[#E5E0D8] bg-[#F9F8F5] text-[13.5px] focus-visible:border-[#C89B3C]"
              />

              {error && (
                <p className="rounded-[12px] bg-[#C0392B]/10 px-3 py-2 text-[12.5px] font-semibold text-[#C0392B]">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="wm-cta-dark h-12 w-full rounded-[18px] text-[14.5px] font-extrabold"
              >
                <Phone className="h-4 w-4" />
                <span>{isEn ? 'Send Verification Code' : 'ارسال کد تایید'}</span>
              </Button>
            </form>
          ) : (
            <form onSubmit={handleVerifyCode} className="mt-3 space-y-3.5">
              <p className="text-[13px] leading-relaxed text-[#6B7280]">
                {isEn
                  ? `Enter the 5-digit code sent to ${phone}.`
                  : `کد تایید ۵ رقمی ارسال‌شده به شماره ${phone} را وارد کنید.`}
              </p>

              <div className="rounded-[14px] border border-[#C89B3C]/30 bg-[#C89B3C]/8 px-3.5 py-2 text-center text-[12px] font-bold text-[#9F7425]">
                {isEn ? 'Demo code: 12345' : 'کد تایید آزمایشی: ۱۲۳۴۵'}
              </div>

              <Input
                type="text"
                inputMode="numeric"
                maxLength={5}
                dir="ltr"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="12345"
                className="h-12 rounded-[18px] border-[#E5E0D8] bg-[#F9F8F5] text-center text-[20px] font-extrabold tracking-[8px] focus-visible:border-[#C89B3C]"
                required
              />

              {error && (
                <p className="rounded-[12px] bg-[#C0392B]/10 px-3 py-2 text-[12.5px] font-semibold text-[#C0392B]">
                  {error}
                </p>
              )}

              <Button
                type="submit"
                className="wm-cta-dark h-12 w-full rounded-[18px] text-[14.5px] font-extrabold"
              >
                {isEn ? 'Verify & Sign In' : 'تایید و ورود'}
              </Button>

              <div className="flex items-center justify-between pt-1 text-[12.5px]">
                <button
                  type="button"
                  onClick={() => setStep('phone')}
                  className="inline-flex items-center gap-1 font-bold text-[#6B7280] hover:text-[#111827]"
                >
                  <BackArrow className="h-3.5 w-3.5" />
                  <span>{isEn ? 'Edit number' : 'ویرایش شماره'}</span>
                </button>
                {countdown > 0 ? (
                  <span className="font-semibold text-[#6B7280] tabular-nums">
                    {isEn
                      ? `Resend in ${countdown}s`
                      : `ارسال مجدد تا ${formatPersianNumber(countdown, locale)} ثانیه`}
                  </span>
                ) : (
                  <button
                    type="button"
                    onClick={() => setCountdown(60)}
                    className="font-bold text-[#9F7425] hover:underline"
                  >
                    {isEn ? 'Resend code' : 'ارسال مجدد کد'}
                  </button>
                )}
              </div>
            </form>
          )}
        </div>
      </DialogContent>
    </Dialog>
  );
}
