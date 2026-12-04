// @vitest-environment jsdom

import { zodResolver } from "@hookform/resolvers/zod";
import { QueryClient, QueryClientProvider } from "@tanstack/react-query";
import { act } from "react";
import { createRoot } from "react-dom/client";
import { FormProvider, useForm } from "react-hook-form";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { onboardingSchema, type OnboardingFormValues } from "../schemas/onboarding.schema";
import { useOnboardingContent } from "./useOnboardingContent";

vi.mock("next/navigation", () => ({
  usePathname: () => "/onboarding",
  useRouter: () => ({}),
  useSearchParams: () => new URLSearchParams(window.location.search),
}));

vi.mock("@/features/car/hooks/useCarBrands", () => ({
  useCarBrands: () => ({
    carBrands: [
      { name: "현대", logoUrl: "https://example.com/hyundai.svg" },
      { name: "기아", logoUrl: "https://example.com/kia.svg" },
    ],
    status: "success",
  }),
}));

vi.mock("@/features/user/hooks/useMe", () => ({
  useMe: () => ({ data: { requiredConsentsAgreed: true } }),
}));

function BrandControls() {
  const { handleSubmit, isCustomInput, stepProps } = useOnboardingContent();
  const { carBrand, carBrandInput, carModel } = stepProps;

  return (
    <form onSubmit={handleSubmit}>
      {isCustomInput ? (
        <input
          aria-label="브랜드"
          value={carBrandInput.field.value}
          onChange={carBrandInput.onChange}
        />
      ) : (
        carBrand.carBrands.map(({ name }) => (
          <button key={name} type="button" onClick={() => carBrand.onSelect(name)}>
            {name}
          </button>
        ))
      )}
      <output>{carModel.field.value}</output>
    </form>
  );
}

function BrandForm({ carBrand, carModel }: Pick<OnboardingFormValues, "carBrand" | "carModel">) {
  const form = useForm<OnboardingFormValues>({
    resolver: zodResolver(onboardingSchema),
    defaultValues: { vehicleNumber: "12가3456", phoneNumber: "010-1234-5678", carBrand, carModel },
  });

  return (
    <FormProvider {...form}>
      <BrandControls />
    </FormProvider>
  );
}

describe("온보딩 브랜드 선택", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  let client: QueryClient;

  beforeEach(() => {
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    window.history.replaceState(null, "", "/onboarding?step=CAR_BRAND");
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
    client = new QueryClient();
  });

  afterEach(() => {
    act(() => root.unmount());
    client.clear();
    container.remove();
    vi.unstubAllGlobals();
  });

  async function renderBrandForm(carBrand: string, carModel: string) {
    await act(async () => {
      root.render(
        <QueryClientProvider client={client}>
          <BrandForm carBrand={carBrand} carModel={carModel} />
        </QueryClientProvider>,
      );
    });
  }

  it.each([
    ["다른 브랜드를 고르면 모델을 초기화한다", "현대", "쏘나타", ""],
    ["같은 브랜드를 다시 고르면 모델을 유지한다", "기아", "K5", "K5"],
    ["처음 브랜드를 고르면 선택한 값을 검증한다", "", "", ""],
  ])("%s", async (_label, carBrand, carModel, expectedModel) => {
    await renderBrandForm(carBrand, carModel);
    const kiaButton = [...container.querySelectorAll("button")].find(
      (button) => button.textContent === "기아",
    );
    expect(kiaButton).toBeDefined();

    await act(async () => kiaButton?.click());

    expect(window.location.search).toBe("?step=CAR_MODEL");
    expect(container.querySelector("output")?.textContent).toBe(expectedModel);
  });

  it("직접 입력한 브랜드는 제출해야 모델 단계로 이동한다", async () => {
    window.history.replaceState(null, "", "/onboarding?step=CAR_BRAND&input=custom");
    await renderBrandForm("", "");
    const input = container.querySelector("input")!;
    const form = container.querySelector("form")!;

    await act(async () => form.requestSubmit());
    expect(window.location.search).toBe("?step=CAR_BRAND&input=custom");

    await act(async () => {
      Object.getOwnPropertyDescriptor(HTMLInputElement.prototype, "value")?.set?.call(
        input,
        "코닉세그",
      );
      input.dispatchEvent(new Event("input", { bubbles: true }));
    });
    expect(window.location.search).toBe("?step=CAR_BRAND&input=custom");

    await act(async () => form.requestSubmit());
    expect(window.location.search).toBe("?step=CAR_MODEL");
  });
});
