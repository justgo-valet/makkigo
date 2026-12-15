// @vitest-environment jsdom

import { act } from "react";
import { createRoot } from "react-dom/client";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import AddVehicleActions from "./AddVehicleActions";

const { add, resetError, push } = vi.hoisted(() => ({
  add: vi.fn(),
  resetError: vi.fn(),
  push: vi.fn(),
}));

vi.mock("next/navigation", () => ({ useRouter: () => ({ push }) }));
vi.mock("../hooks/useAddVehicle", () => ({
  useAddVehicle: () => ({ add, resetError, isAdding: false, errorMessage: null }),
}));

describe("vehicle entry shortcuts", () => {
  let container: HTMLDivElement;
  let root: ReturnType<typeof createRoot>;
  let messages: { type: string }[];

  beforeEach(() => {
    vi.clearAllMocks();
    vi.stubGlobal("IS_REACT_ACT_ENVIRONMENT", true);
    messages = [];
    Object.assign(window, {
      MakkigoApp: {
        postMessage: (message: string) => {
          const request = JSON.parse(message);
          messages.push(request);
          if (request.type === "queryInputSupport") {
            window.dispatchEvent(new Event("makkigo:input-support"));
          }
        },
      },
    });
    container = document.createElement("div");
    document.body.append(container);
    root = createRoot(container);
  });

  afterEach(async () => {
    await act(() => root.unmount());
    container.remove();
    Reflect.deleteProperty(window, "MakkigoApp");
    vi.unstubAllGlobals();
    vi.useRealTimers();
  });

  const render = () => act(() => root.render(
    <AddVehicleActions staffId={1} merchants={[{ id: 7, name: "테스트 스토어" }]} />,
  ));

  const click = async (label: string) => {
    const button = [...document.querySelectorAll("button")].find(
      (button) => button.getAttribute("aria-label") === label || button.textContent === label,
    );
    expect(button, label).toBeDefined();
    await act(() => button!.click());
  };

  const emit = (name: string, detail: unknown) => act(() => {
    window.dispatchEvent(new CustomEvent(name, { detail }));
  });

  const input = () => document.querySelector<HTMLInputElement>("#add-vehicle-plate-number")!;

  it("places named icon shortcuts before manual entry and waits for explicit confirmation", async () => {
    await render();
    expect([...container.querySelectorAll("button")].map(
      (button) => button.getAttribute("aria-label") ?? button.textContent,
    )).toEqual(["카메라로 차량 번호 읽기", "말로 차량 번호 입력", "차량 추가하기"]);

    await click("카메라로 차량 번호 읽기");
    expect(messages.at(-1)?.type).toBe("scanText");
    await emit("makkigo:text-scan", { status: "success", lines: ["62가3214"] });
    expect(input().value).toBe("62가 3214");
    expect(add).not.toHaveBeenCalled();
    await act(() => document.querySelector("form")!.dispatchEvent(
      new Event("submit", { bubbles: true, cancelable: true }),
    ));
    expect(add).toHaveBeenCalledWith({ plateNumber: "62가3214", merchantId: 7 });
  });

  it("starts speech from the home shortcut and fills the confirmation form", async () => {
    await render();
    await click("말로 차량 번호 입력");
    expect(messages.at(-1)?.type).toBe("startSpeech");
    expect(document.querySelector("#add-vehicle-plate-number")).toBeNull();
    expect(document.querySelector('[role="dialog"]')?.textContent).toContain("차량 번호 뒷 네 자리를 말해 주세요");
    await emit("makkigo:speech", { status: "listening", text: "" });
    await emit("makkigo:speech", { status: "partial", text: "육이 가" });
    expect(document.body.textContent).toContain("육이 가");
    await emit("makkigo:speech", { status: "final", text: "육이 가 삼이일사" });
    expect(input().value).toBe("62가 3214");
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(add).not.toHaveBeenCalled();
  });

  it("stops speech on close and reopens a fresh manual form", async () => {
    await render();
    const microphone = container.querySelector('[aria-label="말로 차량 번호 입력"]');
    await click("말로 차량 번호 입력");
    await emit("makkigo:speech", { status: "listening", text: "" });
    await click("취소");
    expect(messages.at(-1)?.type).toBe("stopSpeech");
    await vi.waitFor(() => expect(document.activeElement).toBe(microphone));
    await click("차량 추가하기");
    expect(input().value).toBe("");
    expect(document.body.textContent).not.toContain("차량 번호를 말해 주세요");
  });

  it("keeps permission errors and settings available in the form", async () => {
    await render();
    await click("카메라로 차량 번호 읽기");
    await emit("makkigo:text-scan", { status: "denied", lines: [] });
    expect(document.body.textContent).toContain("카메라 권한이 꺼져 있어요");
    await click("설정 열기");
    expect(messages.at(-1)?.type).toBe("openAppSettings");
  });

  it("cancels pending speech and ignores late events after closing", async () => {
    await render();
    await click("말로 차량 번호 입력");
    await click("취소");
    expect(messages.at(-1)?.type).toBe("stopSpeech");
    await click("차량 추가하기");
    const stopCount = messages.filter(({ type }) => type === "stopSpeech").length;
    await emit("makkigo:speech", { status: "listening", text: "" });
    expect(messages.filter(({ type }) => type === "stopSpeech")).toHaveLength(stopCount + 1);
    await emit("makkigo:speech", { status: "final", text: "육이 가 삼이일사" });
    expect(input().value).toBe("");
    expect(document.body.textContent).not.toContain("차량 번호를 말해 주세요");
  });

  it("preserves manual entry when native input is unsupported", async () => {
    Reflect.deleteProperty(window, "MakkigoApp");
    await render();
    expect([...container.querySelectorAll("button")].map((button) => button.textContent))
      .toEqual(["차량 추가하기"]);
    await click("차량 추가하기");
    expect(input()).not.toBeNull();
  });

  it("offers no camera or microphone buttons inside the add form", async () => {
    await render();
    await click("차량 추가하기");
    const form = document.querySelector("form")!;
    expect(form.textContent).not.toContain("카메라로 읽기");
    expect(form.textContent).not.toContain("말로 입력");
    expect([...form.querySelectorAll("button")].map((button) => button.textContent))
      .toEqual(["닫기", "추가하기"]);
  });

  it("waits for the final result when speech is finished manually", async () => {
    await render();
    await click("말로 차량 번호 입력");
    const finishButton = [...document.querySelectorAll("button")].find(
      (button) => button.textContent === "입력 완료",
    )!;
    expect(finishButton.disabled).toBe(true);
    expect(document.body.textContent).toContain("마이크를 준비하고 있어요");
    await click("입력 완료");
    expect(messages.at(-1)?.type).toBe("startSpeech");
    await emit("makkigo:speech", { status: "listening", text: "" });
    expect(finishButton.disabled).toBe(false);
    await emit("makkigo:speech", { status: "partial", text: "육이 가 삼이일사" });
    await click("입력 완료");
    expect(messages.at(-1)?.type).toBe("stopSpeech");
    expect(document.querySelector("#add-vehicle-plate-number")).toBeNull();
    expect(document.body.textContent).toContain("인식한 내용을 확인하고 있어요");
    await emit("makkigo:speech", { status: "final", text: "육이 가 삼이일사" });
    expect(input().value).toBe("62가 3214");
    expect(add).not.toHaveBeenCalled();
  });

  it("falls back to manual entry with speech permission feedback", async () => {
    await render();
    await click("말로 차량 번호 입력");
    await emit("makkigo:speech", { status: "denied", text: "" });
    expect(input().value).toBe("");
    expect(document.querySelectorAll('[role="dialog"]')).toHaveLength(1);
    expect(document.body.textContent).toContain("마이크 · 음성 인식 권한이 꺼져 있어요");
    await click("설정 열기");
    expect(messages.at(-1)?.type).toBe("openAppSettings");
  });

  it("returns to manual input if speech does not finish within the time limit", async () => {
    vi.useFakeTimers();
    await render();
    await click("말로 차량 번호 입력");
    await act(() => vi.advanceTimersByTime(30_000));
    expect(messages.at(-1)?.type).toBe("stopSpeech");
    expect(input().value).toBe("");
    expect(document.body.textContent).toContain("지금은 쓸 수 없어요. 직접 입력해 주세요");
  });

  it("cancels the voice dialog on app back and ignores the delayed result", async () => {
    await render();
    await click("말로 차량 번호 입력");
    await emit("makkigo:back", {});
    expect(messages.at(-1)?.type).toBe("stopSpeech");
    await emit("makkigo:speech", { status: "final", text: "육이 가 삼이일사" });
    expect(document.querySelector('[role="dialog"]')).toBeNull();
    expect(add).not.toHaveBeenCalled();
  });
});
