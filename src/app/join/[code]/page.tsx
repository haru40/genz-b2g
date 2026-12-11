import JoinFlow from '@/components/join/JoinFlow';

export const metadata = { title: '기관 교육 참여 · 젠지 표류기 (데모)' };

// /join/K7QM4XRT — 참여 링크·QR 로 들어오면 코드를 채워 바로 확인한다
export default async function JoinWithCodePage({ params }: { params: Promise<{ code: string }> }) {
  const { code } = await params;
  return <JoinFlow initialCode={decodeURIComponent(code)} />;
}
