"use client";

import { useState } from "react";

const stages = [
  {
    label: "주차 완료",
    title: "차량을 맡겼어요",
    description: "차량 상태를 확인하고, 필요할 때 출차를 요청하세요.",
    action: "출차 요청해 보기",
  },
  {
    label: "출차 요청",
    title: "기사에게 요청을 보냈어요",
    description: "기사가 요청을 확인하면 출차 준비가 시작돼요.",
    action: "출차 준비 화면 보기",
  },
  {
    label: "출차 준비",
    title: "다시 만날 준비 중이에요",
    description: "앱에서 차량 상태를 확인하고 픽업 장소로 이동하세요.",
    action: "처음부터 다시 보기",
  },
];

export default function ValetPreview() {
  const [step, setStep] = useState(0);
  const stage = stages[step];

  return (
    <div className="preview-scene">
      <div className="ticket-preview">
        <div className="ticket-top">
          <span>나의 발렛 티켓</span>
          <span className="example-label">체험용 예시</span>
        </div>
        <div className="ticket-heading" aria-live="polite" aria-atomic="true">
          <span className="status">
            <i />
            {stage.label}
          </span>
          <h2>{stage.title}</h2>
          <p>{stage.description}</p>
        </div>
        <svg className="car-illustration" viewBox="0 0 320 160" fill="none" aria-hidden="true">
          <ellipse cx="161" cy="131" rx="130" ry="11" fill="#dce6f3" />
          <path
            d="m44 95 22-38c5-8 14-12 26-12h100c13 0 22 4 31 14l28 31 28 8c9 3 15 11 15 20v6H28v-12c0-9 6-15 16-17Z"
            fill="#2170d6"
          />
          <path
            d="m79 58-17 33h73V56H93c-6 0-11 0-14 2Zm69-2v35h85l-23-26c-6-6-13-9-23-9h-39Z"
            fill="#d8edff"
          />
          <path d="M150 58v31m-92 11h193" stroke="#164d96" strokeWidth="3" />
          <path d="M158 101h15m-76 0h14" stroke="white" strokeWidth="3" strokeLinecap="round" />
          <path d="M28 112h17m229-6h13" stroke="#fff3ad" strokeWidth="7" strokeLinecap="round" />
          <circle cx="82" cy="123" r="23" fill="#233b56" />
          <circle cx="82" cy="123" r="11" fill="#eaf0f8" />
          <circle cx="241" cy="123" r="23" fill="#233b56" />
          <circle cx="241" cy="123" r="11" fill="#eaf0f8" />
        </svg>
        <div className="vehicle-detail">
          <span>내 차량</span>
          <strong>123가 4567</strong>
        </div>
        <ol className="ticket-progress" aria-label="발렛 진행 단계">
          {stages.map((item, index) => (
            <li
              key={item.label}
              aria-current={index === step ? "step" : undefined}
              className={index <= step ? "reached" : ""}
            >
              <span aria-hidden="true">{index < step ? "✓" : index + 1}</span>
              {item.label}
            </li>
          ))}
        </ol>
        <button
          className="button primary preview-action"
          onClick={() => setStep((step + 1) % stages.length)}
        >
          {stage.action}
          <span aria-hidden="true">↗</span>
        </button>
        <p className="preview-note">실제 차량의 출차를 요청하지 않는 화면 예시예요.</p>
      </div>
      <div className="scene-caption">버튼을 눌러 출차 흐름을 살펴보세요.</div>
    </div>
  );
}
