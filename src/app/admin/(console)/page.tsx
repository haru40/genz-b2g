'use client';

import { useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { useDemo } from '@/components/admin/DemoProvider';

// /admin — 로그인한 계정의 역할에 따라 첫 화면으로 보낸다
export default function AdminHome() {
  const { role, org } = useDemo();
  const router = useRouter();
  useEffect(() => {
    router.replace(role === 'platform' && !org ? '/admin/platform' : '/admin/dashboard');
  }, [role, org, router]);
  return <p className="ad-note" role="status">이동 중…</p>;
}
