import { Card, CardContent } from "@makkigo/ui/components/ui/card";

import PageHeader from "@/features/common/PageHeader";
import LuckyEventForm from "@/features/luckyEvents/LuckyEventForm";
import { requireAdminPage } from "@/server/auth/adminSession";

export default async function NewLuckyEventPage() {
  await requireAdminPage("/lucky-events/new");

  return (
    <>
      <PageHeader title="행운 스크래치 이벤트 만들기" description="이벤트를 만들면 상세 화면으로 넘어가요. 거기서 시작 전에 상품(사진 · 수량 · 확률)을 더해 주세요." />
      <Card className="max-w-3xl">
        <CardContent>
          <LuckyEventForm />
        </CardContent>
      </Card>
    </>
  );
}
