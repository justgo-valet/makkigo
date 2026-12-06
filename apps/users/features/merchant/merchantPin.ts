const PIN_SVG =
  '<svg width="24" height="30" viewBox="0 0 24 30" aria-hidden="true"><path d="M12 0C5.4 0 0 5.2 0 11.6 0 20.3 12 30 12 30s12-9.7 12-18.4C24 5.2 18.6 0 12 0z" fill="#2170d6"/><circle cx="12" cy="11.5" r="4.5" fill="#fff"/></svg>';

/** 업체 이름표 + 파란 핀. 카카오 지도 커스텀 오버레이 내용(아래 끝이 위치). */
const createPinElement = (name: string) => {
  const pin = document.createElement("div");
  pin.className = "flex flex-col items-center gap-[3px]";
  const label = document.createElement("span");
  label.className =
    "rounded-sm border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-(--base-color)";
  label.textContent = name;
  pin.append(label);
  pin.insertAdjacentHTML("beforeend", PIN_SVG);
  return pin;
};

/**
 * 업체 찾기 지도의 핀: 누를 수 있는 버튼. 고른 핀은 `data-selected="true"` 로 이름표가 파랗고 핀이 커진다.
 */
const createPinButton = (name: string, onSelect: () => void) => {
  const button = document.createElement("button");
  button.type = "button";
  button.setAttribute("aria-label", `${name} 위치`);
  button.dataset.selected = "false";
  button.className = "group flex cursor-pointer flex-col items-center gap-[3px] p-0";
  const label = document.createElement("span");
  label.className =
    "rounded-sm border border-slate-200 bg-white px-1.5 py-0.5 text-[11px] font-medium whitespace-nowrap text-(--base-color) group-data-[selected=true]:border-(--primary-color) group-data-[selected=true]:bg-(--primary-color) group-data-[selected=true]:font-bold group-data-[selected=true]:text-white";
  label.textContent = name;
  const pin = document.createElement("span");
  pin.className =
    "block origin-bottom transition-transform duration-150 group-data-[selected=true]:scale-125";
  pin.insertAdjacentHTML("beforeend", PIN_SVG);
  button.append(label, pin);
  button.addEventListener("click", (event) => {
    event.stopPropagation();
    onSelect();
  });
  return button;
};

/** 내 위치: 옅은 파란 원 안의 파란 점. 가운데가 위치. */
const createMyLocationElement = () => {
  const halo = document.createElement("div");
  halo.className = "flex size-[60px] items-center justify-center rounded-full bg-[#2170d6]/15";
  const dot = document.createElement("div");
  dot.className =
    "size-[14px] rounded-full border-[3px] border-white bg-[#2170d6] shadow-[0_1px_4px_rgba(3,9,15,0.3)]";
  halo.append(dot);
  return halo;
};

export { createMyLocationElement, createPinButton, createPinElement };
