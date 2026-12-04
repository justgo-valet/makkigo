import { Button } from "@makkigo/ui";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@makkigo/ui/components/ui/table";

import CarPraiseFormButton from "@/features/carPraises/CarPraiseFormButton";
import DeleteCarPraiseButton from "@/features/carPraises/DeleteCarPraiseButton";
import { formatDateTime } from "@/features/common/formatters";
import PageHeader from "@/features/common/PageHeader";
import { requireAdminPage } from "@/server/auth/adminSession";
import { listCarPraiseBrands, listCarPraises } from "@/server/carPraise/carPraises";

import type { CarPraiseFilter } from "@/server/carPraise/carPraises";

const parseFilter = (value: string | string[] | undefined): CarPraiseFilter => {
  if (value === "common") return { kind: "common" };
  if (typeof value === "string" && /^\d{1,9}$/.test(value)) return { kind: "brand", brandId: Number(value) };
  return { kind: "all" };
};

const filterValue = (filter: CarPraiseFilter) =>
  filter.kind === "brand" ? String(filter.brandId) : filter.kind === "common" ? "common" : "";

export default async function CarPraisesPage({ searchParams }: Readonly<{
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}>) {
  const filter = parseFilter((await searchParams).target);
  const value = filterValue(filter);
  await requireAdminPage(value ? `/car-praises?target=${value}` : "/car-praises");
  const [brands, praises] = await Promise.all([listCarPraiseBrands(), listCarPraises(filter)]);

  return (
    <>
      <PageHeader
        title="차종 칭찬 문구"
        description={`${praises.length.toLocaleString("ko-KR")}개 · 고객 앱 메인의 차 사진 아래에 차주의 차종에 맞는 문구를 랜덤으로 보여 줘요.`}
        action={<CarPraiseFormButton brands={brands} />}
      />
      <form className="mb-4 flex items-center gap-2">
        <select
          name="target"
          defaultValue={value}
          aria-label="대상 차"
          className="h-9 rounded-md border bg-white px-3 text-sm"
        >
          <option value="">전체</option>
          <option value="common">모든 차 (공통)</option>
          {brands.map(({ id, name }) => (
            <option key={id} value={id}>
              {name}
            </option>
          ))}
        </select>
        <Button type="submit" variant="outline">
          보기
        </Button>
      </form>
      <div className="rounded-xl border bg-white px-2">
        <Table>
          <TableHeader>
            <TableRow>
              <TableHead>대상 차</TableHead>
              <TableHead>문구</TableHead>
              <TableHead>고친 때</TableHead>
              <TableHead />
            </TableRow>
          </TableHeader>
          <TableBody>
            {praises.length === 0 && (
              <TableRow>
                <TableCell colSpan={4} className="py-10 text-center text-(--tertiary-color)">
                  문구가 없어요.
                </TableCell>
              </TableRow>
            )}
            {praises.map((praise) => (
              <TableRow key={praise.id}>
                <TableCell className="whitespace-nowrap">
                  {praise.brand ? (
                    <>
                      <p className="font-medium">{praise.brand.name}</p>
                      <p className="text-xs text-(--tertiary-color)">{praise.model?.name ?? "브랜드 전체"}</p>
                    </>
                  ) : (
                    <p className="font-medium">모든 차 (공통)</p>
                  )}
                </TableCell>
                <TableCell className="max-w-xl whitespace-normal">{praise.message}</TableCell>
                <TableCell className="whitespace-nowrap">{formatDateTime(praise.updatedAt)}</TableCell>
                <TableCell>
                  <div className="flex justify-end gap-2">
                    <CarPraiseFormButton
                      brands={brands}
                      praise={{ id: praise.id, message: praise.message, brandId: praise.brandId, modelId: praise.modelId }}
                    />
                    <DeleteCarPraiseButton praiseId={praise.id} message={praise.message} />
                  </div>
                </TableCell>
              </TableRow>
            ))}
          </TableBody>
        </Table>
      </div>
    </>
  );
}
