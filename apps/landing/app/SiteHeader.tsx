"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";

export default function SiteHeader({ customerUrl }: { customerUrl: string }) {
  const [open, setOpen] = useState(false);
  const toggleRef = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const closeOnEscape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      setOpen(false);
      toggleRef.current?.focus();
    };
    document.addEventListener("keydown", closeOnEscape);
    return () => document.removeEventListener("keydown", closeOnEscape);
  }, [open]);

  return (
    <header className="site-header">
      <div className="header-inner container">
        <a className="brand" href="#" aria-label="맡기고 홈" onClick={() => setOpen(false)}>
          <Image src="/makkigo-logo.svg" alt="맡기고" width={105} height={43} />
        </a>
        <button
          ref={toggleRef}
          className="nav-toggle"
          aria-label={open ? "메뉴 닫기" : "메뉴 열기"}
          aria-expanded={open}
          aria-controls="site-navigation"
          onClick={() => setOpen(!open)}
        >
          <span className={open ? "menu-mark is-open" : "menu-mark"} aria-hidden="true">
            <i />
            <i />
          </span>
        </button>
        <nav
          id="site-navigation"
          className="site-navigation"
          aria-label="메인 메뉴"
          data-open={open}
        >
          <div className="nav-links">
            <a href="#service" onClick={() => setOpen(false)}>
              서비스 소개
            </a>
            <a href="#how-it-works" onClick={() => setOpen(false)}>
              이용 방법
            </a>
            <a href="#partners" onClick={() => setOpen(false)}>
              파트너 안내
            </a>
            <a href="#faq" onClick={() => setOpen(false)}>
              자주 묻는 질문
            </a>
          </div>
          <a className="header-cta" href={customerUrl}>
            서비스 시작하기 <span aria-hidden="true">↗</span>
          </a>
        </nav>
      </div>
    </header>
  );
}
