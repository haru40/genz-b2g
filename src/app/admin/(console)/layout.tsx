import type { ReactNode } from 'react';
import '../admin.css';
import DemoProvider from '@/components/admin/DemoProvider';
import AdminShell from '@/components/admin/AdminShell';

// 관리자 콘솔 공통 레이아웃 (데모)
// 실제 서비스: src/proxy.ts 에서 /admin/* 요청의 Supabase 세션·MFA(aal2)를 먼저 확인해 미인증 요청을 서버에서 차단하고,
// 각 데이터 요청은 DB 함수(org_role)로 권한을 다시 검증한다. 이 프로토타입의 화면 가드는 체험용이다.
export default function ConsoleLayout({ children }: { children: ReactNode }) {
  return (
    <DemoProvider>
      <AdminShell>{children}</AdminShell>
    </DemoProvider>
  );
}
