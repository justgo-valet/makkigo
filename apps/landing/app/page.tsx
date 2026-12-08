import Image from "next/image";
import SiteHeader from "./SiteHeader";
import StoreButtons from "./StoreButtons";
import ValetPreview from "./ValetPreview";

const links = {
  customer: "https://app.makkigo.com",
  agent: "https://valet.makkigo.com",
  merchant: "https://tickets.makkigo.com",
};

const steps = [
  {
    title: "도착해서, 차량을 맡겨요",
    description: "방문한 스토어에서 차량을 맡겨 주세요. 스토어 QR로도 이용을 시작할 수 있어요.",
  },
  {
    title: "내 차의 상태를 확인하고",
    description: "발렛 티켓에서 차량의 주차 상태와 스토어의 이용 안내를 확인하세요.",
  },
  {
    title: "떠날 때, 출차를 요청해요",
    description: "차가 필요할 때 앱에서 출차를 요청하고, 준비 상태를 확인하세요.",
  },
];

const faqs = [
  {
    question: "앱을 설치해야만 이용할 수 있나요?",
    answer:
      "스토어에 비치된 QR을 스캔하면 비회원도 브라우저에서 이용할 수 있어요. 이용 가능한 스토어의 현장 안내를 확인해 주세요.",
  },
  {
    question: "주차 요금은 어디에서 확인하나요?",
    answer:
      "이용하는 스토어의 요금 기준표와 발렛 티켓에서 확인할 수 있어요. 요금과 운영 방식은 스토어마다 다를 수 있어요.",
  },
  {
    question: "발렛 기사는 어떻게 시작하나요?",
    answer:
      "파트너용 서비스에 로그인하고 파트너 약관에 동의한 뒤, 근무할 스토어를 검색해 등록하면 차량을 관리할 수 있어요.",
  },
  {
    question: "스토어 관리자 계정은 어떻게 사용하나요?",
    answer:
      "운영사에서 발급받은 계정으로 스토어 관리자 포털에 로그인해 주세요. 발렛 현황, 티켓 디자인, 요금 기준표와 스토어 QR을 관리할 수 있어요.",
  },
];

export default function Home() {
  return (
    <>
      <a className="skip-link" href="#main">
        본문으로 건너뛰기
      </a>
      <SiteHeader customerUrl={links.customer} />
      <main id="main">
        <section className="hero photo-section" aria-labelledby="hero-title">
          <Image
            className="scene-image hero-image"
            src="/images/valet-arrival.webp"
            alt="건물 앞에 주차된 차량과 일상의 풍경"
            fill
            sizes="100vw"
            preload
          />
          <div className="photo-shade" />
          <div className="hero-content container">
            <h1 id="hero-title">
              <span>차를 맡기는 순간부터,</span>
              <strong>다시 만나는 순간까지.</strong>
              <span className="hero-brand">마끼고</span>
            </h1>
            <p className="hero-description">주차는 마끼고에 맡기세요. 당신의 시간을 보내세요.</p>
            <div className="hero-actions" id="customer-download">
              <StoreButtons app="customer" />
              <a className="hero-partner-link" href="#partners">
                파트너 서비스 알아보기 <span aria-hidden="true">↗</span>
              </a>
            </div>
          </div>
          <a className="scroll-cue" href="#service" aria-label="서비스 소개로 이동">
            <span>마끼고 알아보기</span>
            <span aria-hidden="true">↓</span>
          </a>
        </section>

        <section className="service section" id="service" aria-labelledby="service-title">
          <div className="service-layout container">
            <div className="service-copy">
              <p className="section-label">고객을 위한 마끼고</p>
              <h2 id="service-title">
                내 차의 다음 순간을,
                <br />
                한눈에.
              </h2>
              <p className="section-description">
                차량을 맡긴 뒤 상태를 확인하고, 출차를 요청하기까지.
                <br className="desktop-break" /> 필요한 순간을 하나의 발렛 티켓으로 연결해요.
              </p>
              <div className="service-points">
                <p>
                  <span aria-hidden="true">✓</span>현장의 QR로 비회원도 간편하게
                </p>
                <p>
                  <span aria-hidden="true">✓</span>차량 상태와 이용 안내를 한곳에서
                </p>
                <p>
                  <span aria-hidden="true">✓</span>내가 필요할 때 간편한 출차 요청
                </p>
              </div>
              <a className="text-link" href={links.customer}>
                고객 서비스 시작하기 <span aria-hidden="true">↗</span>
              </a>
            </div>
            <ValetPreview />
          </div>
        </section>

        <section
          className="journey section container"
          id="how-it-works"
          aria-labelledby="journey-title"
        >
          <div className="section-heading">
            <h2 id="journey-title">
              맡길 때도, 찾을 때도.
              <br />
              복잡한 설명 없이.
            </h2>
            <p>
              한 번의 발렛이 하나의 티켓에 담겨요.
              <br />
              필요한 순간에 필요한 정보를 확인하세요.
            </p>
          </div>
          <ol className="journey-steps">
            {steps.map((step, index) => (
              <li key={step.title}>
                <span className="step-number">0{index + 1}</span>
                <h3>{step.title}</h3>
                <p>{step.description}</p>
              </li>
            ))}
          </ol>
        </section>

        <section className="partners photo-section" id="partners" aria-labelledby="partners-title">
          <Image
            className="scene-image partner-image"
            src="/images/valet-garage.webp"
            alt="차량이 주차된 현대적인 주차장"
            fill
            sizes="100vw"
          />
          <div className="photo-shade" />
          <div className="partner-content container">
            <div className="partner-heading">
              <p className="section-label">현장을 위한 마끼고</p>
              <h2 id="partners-title">
                <span>현장과 고객을 잇는</span>
                <strong>하나의 발렛 서비스.</strong>
              </h2>
            </div>
            <div className="partner-grid">
              <article>
                <p className="audience">발렛 기사 · 마끼고 파트너</p>
                <h3>현장의 흐름에 집중하세요.</h3>
                <p>
                  차량 등록과 출차 요청 확인을 한곳에서.
                  <br />
                  주차 중인 차량과 출차 현황을 관리하세요.
                </p>
                <StoreButtons app="partner" />
                <a className="partner-web-link" href={links.agent}>
                  웹에서 기사 서비스 열기 <span aria-hidden="true">↗</span>
                </a>
              </article>
              <article>
                <p className="audience">스토어 관리자</p>
                <h3>우리 스토어의 발렛을 한눈에.</h3>
                <p>
                  발렛 현황부터 티켓 디자인과 요금 안내까지.
                  <br />
                  스토어 운영에 필요한 정보를 관리하세요.
                </p>
                <a className="button ghost" href={links.merchant}>
                  스토어 관리자 로그인 <span aria-hidden="true">↗</span>
                </a>
              </article>
            </div>
          </div>
        </section>

        <section className="faq section container" id="faq" aria-labelledby="faq-title">
          <h2 id="faq-title">궁금한 점이 있나요?</h2>
          <div className="faq-list">
            {faqs.map(({ question, answer }) => (
              <details key={question}>
                <summary>
                  {question}
                  <span aria-hidden="true">+</span>
                </summary>
                <p>{answer}</p>
              </details>
            ))}
          </div>
        </section>

        <section className="closing" aria-labelledby="closing-title">
          <div className="closing-inner container">
            <h2 id="closing-title">
              <span>다음 주차는,</span>
              <strong>마끼고와 함께.</strong>
            </h2>
            <div>
              <p>차를 맡긴 뒤의 시간을 더 가볍게 보내세요.</p>
              <a className="button light" href="#customer-download">
                마끼고 앱 다운로드 <span aria-hidden="true">↑</span>
              </a>
            </div>
          </div>
        </section>
      </main>
      <footer className="site-footer">
        <div className="footer-inner container">
          <div>
            <a className="footer-brand" href="#" aria-label="마끼고 홈">
              마끼고
            </a>
            <p>고객과 현장을 연결하는 디지털 발렛.</p>
            <small>© {new Date().getFullYear()} Makkigo</small>
          </div>
          <nav aria-label="서비스 바로가기">
            <a href={links.customer}>
              고객 서비스 <span aria-hidden="true">↗</span>
            </a>
            <a href={links.agent}>
              기사 서비스 <span aria-hidden="true">↗</span>
            </a>
            <a href={links.merchant}>
              스토어 관리자 <span aria-hidden="true">↗</span>
            </a>
          </nav>
          <p className="store-credits">
            Apple 및 Apple 로고는 미국 및 다른 국가에 등록된 Apple Inc.의 상표입니다. App Store는
            Apple Inc.의 서비스 마크입니다.
            <br />
            Google Play 및 Google Play 로고는 Google LLC의 상표입니다.
          </p>
        </div>
      </footer>
    </>
  );
}
