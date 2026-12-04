'use client';

import React from 'react';
import { Skeleton } from '@/components/ui/skeleton';

export function ProductCardSkeleton() {
  return (
    <div className="flex h-full flex-col rounded-[22px] border border-[#E5E0D8] bg-white p-3.5 shadow-[0_10px_26px_rgba(17,24,39,0.03)]">
      <Skeleton className="aspect-square w-full rounded-[18px] bg-[#EFECE4]" />
      <div className="flex flex-1 flex-col pt-3.5">
        <div className="mb-2 flex items-center justify-between gap-2">
          <Skeleton className="h-3 w-20 rounded-full bg-[#EFECE4]" />
          <div className="flex gap-1">
            <Skeleton className="h-2.5 w-2.5 rounded-full bg-[#EFECE4]" />
            <Skeleton className="h-2.5 w-2.5 rounded-full bg-[#EFECE4]" />
          </div>
        </div>
        <Skeleton className="h-4 w-full rounded-md bg-[#EFECE4]" />
        <Skeleton className="mt-1.5 h-4 w-3/4 rounded-md bg-[#EFECE4]" />
        <div className="mt-3 flex items-center justify-between gap-2">
          <Skeleton className="h-5 w-28 rounded-md bg-[#EFECE4]" />
          <Skeleton className="h-3.5 w-16 rounded-md bg-[#F4F1EA]" />
        </div>
        <Skeleton className="mt-4 h-10 w-full rounded-[14px] bg-[#EFECE4]" />
      </div>
    </div>
  );
}

export function SearchResultsSkeleton({ count = 4 }: { count?: number }) {
  return (
    <div className="space-y-1.5 py-1" aria-label="Loading search results">
      {Array.from({ length: count }).map((_, idx) => (
        <div key={idx} className="flex items-center gap-3 rounded-[18px] p-2">
          <Skeleton className="h-12 w-12 shrink-0 rounded-[10px] bg-[#EFECE4]" />
          <div className="min-w-0 flex-1 space-y-2">
            <Skeleton className="h-4 w-3/5 rounded-md bg-[#EFECE4]" />
            <Skeleton className="h-3 w-2/5 rounded-md bg-[#F4F1EA]" />
          </div>
          <Skeleton className="h-4 w-20 shrink-0 rounded-md bg-[#EFECE4]" />
        </div>
      ))}
    </div>
  );
}

export function HomeSkeleton() {
  return (
    <div className="space-y-10 pb-10">
      {/* Hero skeleton */}
      <div className="mt-4 rounded-[28px] border border-[#E5E0D8] bg-white p-6 sm:p-10">
        <div className="grid min-h-[360px] items-center gap-8 lg:grid-cols-12">
          <div className="space-y-4 lg:col-span-6">
            <Skeleton className="h-7 w-36 rounded-full bg-[#EFECE4]" />
            <Skeleton className="h-11 w-4/5 rounded-xl bg-[#EFECE4]" />
            <Skeleton className="h-11 w-3/5 rounded-xl bg-[#EFECE4]" />
            <Skeleton className="h-4 w-full rounded-md bg-[#F4F1EA]" />
            <Skeleton className="h-4 w-5/6 rounded-md bg-[#F4F1EA]" />
            <div className="flex gap-3 pt-2">
              <Skeleton className="h-12 w-36 rounded-[15px] bg-[#EFECE4]" />
              <Skeleton className="h-12 w-28 rounded-[15px] bg-[#F4F1EA]" />
            </div>
          </div>
          <div className="lg:col-span-6">
            <Skeleton className="aspect-[4/3] w-full rounded-[24px] bg-[#EFECE4]" />
          </div>
        </div>
      </div>

      {/* Brands skeleton */}
      <div className="space-y-5">
        <div className="space-y-2">
          <Skeleton className="h-7 w-40 rounded-lg bg-[#EFECE4]" />
          <Skeleton className="h-4 w-64 rounded-md bg-[#F4F1EA]" />
        </div>
        <div className="grid grid-cols-2 gap-3.5 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <div
              key={i}
              className="flex items-center gap-3.5 rounded-[20px] border border-[#E5E0D8] bg-white p-3.5"
            >
              <Skeleton className="h-16 w-16 shrink-0 rounded-[16px] bg-[#EFECE4]" />
              <div className="flex-1 space-y-2">
                <Skeleton className="h-4 w-24 rounded-md bg-[#EFECE4]" />
                <Skeleton className="h-3 w-16 rounded-md bg-[#F4F1EA]" />
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Products carousel skeleton */}
      <div className="space-y-5">
        <div className="flex items-end justify-between">
          <div className="space-y-2">
            <Skeleton className="h-7 w-36 rounded-lg bg-[#EFECE4]" />
            <Skeleton className="h-4 w-56 rounded-md bg-[#F4F1EA]" />
          </div>
          <Skeleton className="h-10 w-28 rounded-full bg-[#EFECE4]" />
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 lg:grid-cols-4">
          {Array.from({ length: 4 }).map((_, i) => (
            <ProductCardSkeleton key={i} />
          ))}
        </div>
      </div>
    </div>
  );
}

export function ShopArchiveSkeleton() {
  return (
    <div className="space-y-6 py-6 sm:py-8">
      <div className="rounded-[28px] border border-[#E5E0D8] bg-white p-7 sm:p-9">
        <Skeleton className="h-9 w-56 rounded-xl bg-[#EFECE4]" />
        <Skeleton className="mt-3 h-4 w-96 max-w-full rounded-md bg-[#F4F1EA]" />
      </div>
      <div className="grid gap-6 lg:grid-cols-[280px_minmax(0,1fr)]">
        <div className="hidden space-y-4 rounded-[24px] border border-[#E5E0D8] bg-white p-5 lg:block">
          <Skeleton className="h-6 w-32 rounded-md bg-[#EFECE4]" />
          {Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="flex items-center justify-between py-1">
              <Skeleton className="h-4 w-28 rounded-md bg-[#F4F1EA]" />
              <Skeleton className="h-4 w-6 rounded-md bg-[#EFECE4]" />
            </div>
          ))}
        </div>
        <div className="space-y-4">
          <div className="flex items-center justify-between rounded-[20px] border border-[#E5E0D8] bg-white p-3.5">
            <Skeleton className="h-10 w-64 rounded-[14px] bg-[#F4F1EA]" />
            <Skeleton className="h-10 w-36 rounded-[14px] bg-[#EFECE4]" />
          </div>
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-2 xl:grid-cols-3">
            {Array.from({ length: 6 }).map((_, i) => (
              <ProductCardSkeleton key={i} />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function ProductDetailSkeleton() {
  return (
    <div className="space-y-8 py-6">
      <Skeleton className="h-4 w-64 rounded-md bg-[#EFECE4]" />
      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-3 rounded-[28px] border border-[#E5E0D8] bg-white p-5 lg:col-span-5">
          <Skeleton className="aspect-square w-full rounded-[20px] bg-[#EFECE4]" />
          <div className="flex gap-2.5">
            <Skeleton className="h-16 w-16 rounded-[12px] bg-[#EFECE4]" />
            <Skeleton className="h-16 w-16 rounded-[12px] bg-[#EFECE4]" />
            <Skeleton className="h-16 w-16 rounded-[12px] bg-[#EFECE4]" />
          </div>
        </div>
        <div className="space-y-5 lg:col-span-7">
          <div className="space-y-3 rounded-[26px] border border-[#E5E0D8] bg-white p-6">
            <Skeleton className="h-6 w-32 rounded-full bg-[#EFECE4]" />
            <Skeleton className="h-8 w-3/4 rounded-xl bg-[#EFECE4]" />
            <Skeleton className="h-4 w-full rounded-md bg-[#F4F1EA]" />
            <div className="flex gap-2 pt-3">
              <Skeleton className="h-10 w-32 rounded-full bg-[#EFECE4]" />
              <Skeleton className="h-10 w-32 rounded-full bg-[#F4F1EA]" />
            </div>
          </div>
          <div className="space-y-4 rounded-[26px] border border-[#E5E0D8] bg-white p-6">
            <Skeleton className="h-8 w-44 rounded-lg bg-[#EFECE4]" />
            <div className="grid gap-3 sm:grid-cols-2">
              <Skeleton className="h-12 w-full rounded-[16px] bg-[#EFECE4]" />
              <Skeleton className="h-12 w-full rounded-[16px] bg-[#F4F1EA]" />
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}

export function AccountPageSkeleton() {
  return (
    <div className="space-y-6 py-6 sm:py-8">
      <div className="rounded-[28px] border border-[#E5E0D8] bg-white p-7 sm:p-9">
        <Skeleton className="h-6 w-28 rounded-full bg-[#EFECE4]" />
        <Skeleton className="mt-3 h-9 w-52 rounded-xl bg-[#EFECE4]" />
      </div>
      <div className="grid gap-5 lg:grid-cols-[260px_minmax(0,1fr)]">
        <div className="space-y-2 rounded-[28px] border border-[#E5E0D8] bg-white p-4">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-11 w-full rounded-[12px] bg-[#F4F1EA]" />
          ))}
        </div>
        <div className="space-y-4 rounded-[28px] border border-[#E5E0D8] bg-white p-7">
          <Skeleton className="h-7 w-48 rounded-lg bg-[#EFECE4]" />
          <Skeleton className="h-4 w-full rounded-md bg-[#F4F1EA]" />
          <div className="grid gap-4 pt-2 sm:grid-cols-3">
            <Skeleton className="h-24 rounded-[18px] bg-[#F4F1EA]" />
            <Skeleton className="h-24 rounded-[18px] bg-[#F4F1EA]" />
            <Skeleton className="h-24 rounded-[18px] bg-[#F4F1EA]" />
          </div>
        </div>
      </div>
    </div>
  );
}
