import { Card, CardContent } from "@makkigo/ui/components/ui/card";

import PageHeader from "@/features/common/PageHeader";
import LuckyEventForm from "@/features/luckyEvents/LuckyEventForm";
import { requireAdminPage } from "@/server/auth/adminSession";

export default async function NewLuckyEventPage() {
  await requireAdminPage("/lucky-events/new");

  return (
    <>
      <PageHeader title="행운 스크래치 이벤트 만들기" description="기간 · 대상과 상품(사진 · 수량 · 확률)을 함께 정해 저장해요. 상품이 없으면 만들 수 없어요." />
      <Card className="max-w-3xl">
        <CardContent>
          <LuckyEventForm />
        </CardContent>
      </Card>
    </>
  );
}
