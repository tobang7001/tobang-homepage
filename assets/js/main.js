// (주)토방건설 공식 웹사이트 통합 스크립트

// =========================================================================
// 0. 세컨 Gmail(Google Apps Script) 자동 메일 발송 설정
//    - google-apps-script-mail.gs 를 세컨 Gmail에 웹 앱으로 배포한 뒤,
//      생성된 URL(https://script.google.com/macros/s/.../exec)을 아래 따옴표 안에 넣으세요.
//    - 비워두면 기존처럼 기본 메일 프로그램(mailto:) 열기 방식으로 동작합니다.
// =========================================================================
const GAS_MAIL_ENDPOINT_URL = "https://script.google.com/macros/s/AKfycbzRi3n3tFRYNt0qMyhwJHw71mAwyOBM2eq_g6vXnf4y2_8I5c87ce9__C0a_l--PoNS0w/exec";
const TOBANG_MAIL_MAX_FILE_BYTES = 15 * 1024 * 1024;

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || "");
      const idx = result.indexOf(",");
      resolve({
        name: file.name,
        mimeType: file.type || "application/octet-stream",
        base64: idx >= 0 ? result.slice(idx + 1) : result
      });
    };
    reader.onerror = () => reject(new Error("첨부파일을 읽지 못했습니다."));
    reader.readAsDataURL(file);
  });
}

async function sendViaSecondGmail(payload) {
  const endpoint = (GAS_MAIL_ENDPOINT_URL || "").trim();
  if (!endpoint) return { mode: "mailto", ok: false };

  try {
    const res = await fetch(endpoint, {
      method: "POST",
      headers: { "Content-Type": "text/plain;charset=utf-8" },
      body: JSON.stringify(payload),
      redirect: "follow"
    });
    if (!res.ok) {
      return { mode: "gas", ok: false, error: `HTTP ${res.status}` };
    }
    const text = await res.text();
    try {
      const parsed = JSON.parse(text);
      if (parsed && parsed.ok === false) {
        return { mode: "gas", ok: false, error: parsed.error || "SEND_FAILED" };
      }
    } catch (_) { /* JSON이 아닌 정상 응답도 성공 처리 */ }
    return { mode: "gas", ok: true };
  } catch (err) {
    return { mode: "gas", ok: false, error: err && err.message ? err.message : "NETWORK_ERROR" };
  }
}

async function withSubmittingButton(btn, label, fn) {
  const prevHtml = btn ? btn.innerHTML : "";
  if (btn) {
    btn.disabled = true;
    btn.classList.add("opacity-70", "cursor-wait");
    btn.textContent = label;
  }
  try {
    return await fn();
  } finally {
    if (btn) {
      btn.disabled = false;
      btn.classList.remove("opacity-70", "cursor-wait");
      btn.innerHTML = prevHtml;
      if (window.lucide) window.lucide.createIcons();
    }
  }
}

document.addEventListener("DOMContentLoaded", () => {
  // 1. Lucide Icons 초기화
  if (window.lucide) {
    window.lucide.createIcons();
  }

  // 2. 모바일 네비게이션 드로어 토글
  const mobileMenuBtn = document.getElementById("mobile-menu-btn");
  const mobileMenu = document.getElementById("mobile-menu");
  const closeMenuBtn = document.getElementById("close-menu-btn");

  if (mobileMenuBtn && mobileMenu) {
    mobileMenuBtn.addEventListener("click", () => {
      mobileMenu.classList.remove("hidden");
      document.body.style.overflow = "hidden";
    });
  }

  if (closeMenuBtn && mobileMenu) {
    closeMenuBtn.addEventListener("click", () => {
      mobileMenu.classList.add("hidden");
      document.body.style.overflow = "";
    });
  }

  // 모바일 아코디언 메뉴
  const mobileDropdowns = document.querySelectorAll(".mobile-dropdown-btn");
  mobileDropdowns.forEach(btn => {
    btn.addEventListener("click", () => {
      const content = btn.nextElementSibling;
      const icon = btn.querySelector(".chevron-icon");
      if (content) {
        content.classList.toggle("hidden");
        if (icon) icon.classList.toggle("rotate-180");
      }
    });
  });

  // 3. 헤더 스크롤 시 스타일 변경
  const header = document.getElementById("main-header");
  if (header) {
    window.addEventListener("scroll", () => {
      if (window.scrollY > 20) {
        header.classList.add("shadow-md", "py-3");
        header.classList.remove("py-4");
      } else {
        header.classList.remove("shadow-md", "py-3");
        header.classList.add("py-4");
      }
    });
  }

  // 4. 신뢰 지표 카운트업 애니메이션
  const counterElements = document.querySelectorAll(".counter-value");
  if (counterElements.length > 0) {
    const observer = new IntersectionObserver((entries, obs) => {
      entries.forEach(entry => {
        if (entry.isIntersecting) {
          const target = entry.target;
          const targetNumber = parseFloat(target.getAttribute("data-target") || "0");
          const isDecimal = target.getAttribute("data-decimal") === "true";
          const duration = 1600;
          const startTime = performance.now();

          function updateCounter(currentTime) {
            const elapsed = currentTime - startTime;
            const progress = Math.min(elapsed / duration, 1);
            const easeProgress = progress === 1 ? 1 : 1 - Math.pow(2, -10 * progress);
            const currentVal = targetNumber * easeProgress;

            if (isDecimal) {
              target.textContent = currentVal.toFixed(1);
            } else {
              target.textContent = Math.floor(currentVal).toLocaleString();
            }

            if (progress < 1) {
              requestAnimationFrame(updateCounter);
            } else {
              target.textContent = isDecimal ? targetNumber.toFixed(1) : targetNumber.toLocaleString();
            }
          }

          requestAnimationFrame(updateCounter);
          obs.unobserve(target);
        }
      });
    }, { threshold: 0.3 });

    counterElements.forEach(el => observer.observe(el));
  }

  // 5. FAQ 아코디언 토글
  const faqItems = document.querySelectorAll(".faq-toggle");
  faqItems.forEach(item => {
    item.addEventListener("click", () => {
      const content = item.nextElementSibling;
      const icon = item.querySelector(".faq-icon");
      if (content) {
        const isHidden = content.classList.contains("hidden");
        document.querySelectorAll(".faq-content").forEach(c => c.classList.add("hidden"));
        document.querySelectorAll(".faq-icon").forEach(i => i.classList.remove("rotate-180"));
        
        if (isHidden) {
          content.classList.remove("hidden");
          if (icon) icon.classList.add("rotate-180");
        }
      }
    });
  });

  // 6. 연혁 정렬 토글 (최신순 / 창립순)
  const btnHistoryDesc = document.getElementById("btn-history-desc");
  const btnHistoryAsc = document.getElementById("btn-history-asc");
  const historyDesc = document.getElementById("history-desc");
  const historyAsc = document.getElementById("history-asc");

  if (btnHistoryDesc && btnHistoryAsc && historyDesc && historyAsc) {
    btnHistoryDesc.addEventListener("click", () => {
      historyDesc.classList.remove("hidden");
      historyAsc.classList.add("hidden");
      btnHistoryDesc.className = "px-4 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-sm transition";
      btnHistoryAsc.className = "px-4 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 transition";
    });

    btnHistoryAsc.addEventListener("click", () => {
      historyAsc.classList.remove("hidden");
      historyDesc.classList.add("hidden");
      btnHistoryAsc.className = "px-4 py-1.5 rounded-lg text-xs font-bold bg-white text-slate-900 shadow-sm transition";
      btnHistoryDesc.className = "px-4 py-1.5 rounded-lg text-xs font-semibold text-slate-500 hover:text-slate-900 transition";
    });
  }

  // =========================================================================
  // 7. 지명원 신청 모달 (신청서 작성 -> 신청완료 안내 -> 이메일 발송)
  // =========================================================================
  injectRequestProfileModal();
  bindRequestProfileTriggers();

  // =========================================================================
  // 8. 기상청 연계 실시간 날씨 모달 (현재 진행중인 현장별 날씨 조회)
  // =========================================================================
  injectWeatherModal();
  bindWeatherTriggers();
  fetchLiveWeather(false);

  // =========================================================================
  // 9. 현재 진행중인 현장 상세 모달
  // =========================================================================
  injectActiveSiteDetailModal();
  bindActiveSitesTriggers();

  // =========================================================================
  // 10. 통합 인증 및 등급 모달 (5대 공인 인증서 및 대외 평가서)
  // =========================================================================
  injectCertRatingsModal();
  bindCertRatingsTriggers();

  // =========================================================================
  // 11. 기업신용평가 및 현금흐름등급 모달 (공인 등급 전용)
  // =========================================================================
  injectCreditRatingModal();
  bindCreditRatingTriggers();

  // =========================================================================
  // 12. 현재 진행중인 현장 섹션 노출/숨김 및 메뉴 연동 제어
  // =========================================================================
  initActiveProjectsReveal();

  // =========================================================================
  // 13. 연도별 시공능력 순위 확인서 모달 (2026 ~ 2010년)
  // =========================================================================
  injectConstructionCapacityModal();
  bindConstructionCapacityTriggers();

  // =========================================================================
  // 14. 보유 면허 현황 모달 (전문건설업 등록증 3종)
  // =========================================================================
  injectLicensesModal();
  bindLicensesTriggers();

  // =========================================================================
  // 15. 안전보건, 환경·품질 및 윤리·준법경영 아카이브 탭 제어 (management.html)
  // =========================================================================
  initSafetyTabs();
  initActivityTabs();
  initEcoTabs();
  initEthicsTabs();

  // =========================================================================
  // 16. 사이버 클린 신문고 비밀번호 암호화 제보·담당자 복호화 시스템
  // =========================================================================
  injectCleanSinmungoModal();
  bindCleanSinmungoTriggers();

  // =========================================================================
  // 17. 온라인 문의 등록 및 이메일 전송 제어 (resources.html #contact)
  // =========================================================================
  initOnlineInquiryForm();

  // =========================================================================
  // 18. 사내소식 및 보도자료 상세보기 모달 및 메인화면 연동 (index.html, resources.html)
  // =========================================================================
  renderHomeLatestNews();
  injectNewsDetailModal();
  bindNewsTriggers();
  openNewsFromQueryParam();

  // =========================================================================
  // 19. 채용공고 상세 요약 모달 및 입사지원 모달 (recruit.html #notice)
  // =========================================================================
  injectJobDetailModal();
  bindJobDetailTriggers();
  injectJobApplyModal();
  bindJobApplyTriggers();

  // =========================================================================
  // 20. 하단 이메일무단수집거부 새 창 열기
  // =========================================================================
  bindEmailRefusalTriggers();
});

// =========================================================================
// 진행중인 5대 현장 데이터 정의
// =========================================================================
const ACTIVE_SITES_DATA = [
  {
    id: "geomdan",
    name: "검단라프레체자이1BL현장",
    type: "아파트",
    region: "인천 검단 (서구 검단신도시)",
    lat: 37.595,
    lon: 126.712,
    safeWorkLabel: "안전 (야외 마감작업 적합)",
    contractor: "GS건설",
    progressRate: 95,
    progressStage: "마감공정",
    weather: {
      status: "맑음",
      icon: "sun",
      temp: "16°C",
      range: "최저 9°C / 최고 18°C",
      wind: "2.1 m/s (북서풍)",
      humidity: "52%",
      rainProb: "0%",
      safetyLevel: "안전 (야외 마감작업 적합)"
    },
    period: "2023.09 ~ 2026.11",
    workScope: "골조공사 완료 및 내·외벽 미장, 방수, 창호주위 실링 등 최종 마감 시공 단계",
    managerNote: "준공 점검 대비 무결점 품질 검측 및 옥상·지하 방수 담수테스트 100% 완료"
  },
  {
    id: "songdo",
    name: "송도자이풍경채그라노블5BL현장",
    type: "아파트",
    region: "인천 송도 (연수구 송도동)",
    lat: 37.386,
    lon: 126.640,
    safeWorkLabel: "안전 (타설 및 시스템비계 적합)",
    contractor: "GS건설",
    progressRate: 90,
    progressStage: "지상 기준층 공정",
    weather: {
      status: "구름조금",
      icon: "cloud-sun",
      temp: "17°C",
      range: "최저 11°C / 최고 18°C",
      wind: "2.8 m/s (서풍)",
      humidity: "58%",
      rainProb: "10%",
      safetyLevel: "안전 (타설 및 시스템비계 적합)"
    },
    period: "2024.12 ~ 2027.12",
    workScope: "지상 상층부 기준층 알폼(AL-Form) 골조 조립 및 갱폼 인상 연속 타설",
    managerNote: "갱폼해체, 옥탑, 외부견출(로프)"
  },
  {
    id: "yangsan",
    name: "양산자이파크팰리체현장",
    type: "아파트",
    region: "경남 양산시",
    lat: 35.388,
    lon: 129.152,
    safeWorkLabel: "안전 (지하 골조 타설 최적)",
    contractor: "GS건설",
    progressRate: 30,
    progressStage: "지하층 공정",
    weather: {
      status: "맑음",
      icon: "sun",
      temp: "19°C",
      range: "최저 12°C / 최고 21°C",
      wind: "1.5 m/s (남서풍)",
      humidity: "48%",
      rainProb: "0%",
      safetyLevel: "안전 (지하 골조 타설 최적)"
    },
    period: "2025.09 ~ 2028.03",
    workScope: "기초, 지하 2층~지하 1층 주차장 기둥 및 슬래브 배근",
    managerNote: "시스템동바리, 비계, 무해체보, 대형거푸집 관리"
  },
  {
    id: "osan-2",
    name: "북오산자이리버블시티2공구현장",
    type: "아파트",
    region: "경기 오산시",
    lat: 37.185,
    lon: 127.053,
    safeWorkLabel: "안전 (토공 및 기초작업 적합)",
    contractor: "GS건설",
    progressRate: 10,
    progressStage: "지하층 공정",
    weather: {
      status: "맑음",
      icon: "sun",
      temp: "15°C",
      range: "최저 8°C / 최고 17°C",
      wind: "1.8 m/s (북동풍)",
      humidity: "50%",
      rainProb: "0%",
      safetyLevel: "안전 (토공 및 기초작업 적합)"
    },
    period: "2026.07 ~ 2028.11",
    workScope: "기초, 지하 2층~지하 1층 주차장 기둥 및 슬래브 배근",
    managerNote: "시스템동바리, 비계, 무해체보, 대형거푸집 관리"
  },
  {
    id: "osan-1",
    name: "북오산자이드포레1공구현장",
    type: "아파트",
    region: "경기도 오산시",
    lat: 37.186,
    lon: 127.055,
    safeWorkLabel: "안전 (사전 엔지니어링 단계)",
    contractor: "GS건설",
    progressRate: 0,
    progressStage: "Pre-con 진행중",
    weather: {
      status: "맑음",
      icon: "sun",
      temp: "15°C",
      range: "최저 8°C / 최고 17°C",
      wind: "1.8 m/s (북동풍)",
      humidity: "50%",
      rainProb: "0%",
      safetyLevel: "안전 (사전 엔지니어링 단계)"
    },
    period: "2026.10 착공준비",
    workScope: "3D BIM 철근 간섭 검토, 가설 계획 수립, 거푸집 시스템 사전 엔지니어링(Pre-con)",
    managerNote: "착공 전 원청사 기술팀 합동 위험성평가(TBM) 및 시공계획서 최종 심의"
  }
];

// =========================================================================
// 1. 지명원 신청 모달 생성 및 이벤트 바인딩
// =========================================================================
function injectRequestProfileModal() {
  if (document.getElementById("request-profile-modal")) return;

  const modalHtml = `
    <div id="request-profile-modal" class="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm hidden flex items-center justify-center p-4 overflow-y-auto">
      <div class="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-8 animate-fade-in">
        
        <!-- Modal Header -->
        <div class="p-6 sm:p-8 bg-gradient-to-r from-brand-navy to-brand-navy-light text-white relative">
          <button type="button" id="close-request-modal-btn" class="absolute top-6 right-6 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
          <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-brand-amber text-xs font-bold mb-3 border border-white/10">
            <i data-lucide="file-signature" class="w-3.5 h-3.5"></i>
            <span>지명원 공식 신청 창구</span>
          </div>
          <h3 class="text-2xl font-black tracking-tight">(주)토방건설 지명원 신청</h3>
          <p class="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
            신청 정보를 입력해 주시면 담당자가 검토 후 등록하신 이메일로 최신 지명원(PDF), 건설업등록증 및 면허 증빙자료를 신속히 발송해 드립니다.
          </p>
        </div>

        <!-- Form View -->
        <div id="request-form-container" class="p-6 sm:p-8">
          <form id="profile-request-form" class="space-y-4">
            
            <div>
              <label for="req-company" class="block text-xs font-bold text-slate-700 mb-1">
                신청 업체명 <span class="text-rose-500">*</span>
              </label>
              <input 
                type="text" 
                id="req-company" 
                required 
                placeholder="예: GS건설(주), 현대엔지니어링(주) 또는 발주처명" 
                class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
              >
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="req-name" class="block text-xs font-bold text-slate-700 mb-1">
                  담당자 성명 <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  id="req-name" 
                  required 
                  placeholder="예: 홍길동" 
                  class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
                >
              </div>

              <div>
                <label for="req-position" class="block text-xs font-bold text-slate-700 mb-1">
                  담당자 직책 / 부서 <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="text" 
                  id="req-position" 
                  required 
                  placeholder="예: 외주구매팀 과장 / 공무팀장" 
                  class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
                >
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="req-phone" class="block text-xs font-bold text-slate-700 mb-1">
                  연락처 <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="tel" 
                  id="req-phone" 
                  required 
                  placeholder="예: 010-1234-5678 또는 직통번호" 
                  class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
                >
              </div>

              <div>
                <label for="req-email" class="block text-xs font-bold text-slate-700 mb-1">
                  수신 이메일 주소 <span class="text-rose-500">*</span>
                </label>
                <input 
                  type="email" 
                  id="req-email" 
                  required 
                  placeholder="예: partner@company.com" 
                  class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
                >
              </div>
            </div>

            <div>
              <label for="req-memo" class="block text-xs font-bold text-slate-700 mb-1">
                신청 목적 / 문의 사항 (선택)
              </label>
              <textarea 
                id="req-memo" 
                rows="2" 
                placeholder="예: 2026년 하반기 골조·비계 협력업체 등록 심사 또는 신규 현장 견적 참여 요청" 
                class="w-full px-4 py-2 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
              ></textarea>
            </div>

            <div class="pt-2">
              <label class="flex items-start space-x-2.5 cursor-pointer">
                <input type="checkbox" id="req-privacy" required class="mt-0.5 w-4 h-4 text-brand-teal rounded border-slate-300 focus:ring-brand-teal">
                <span class="text-[11px] text-slate-500 leading-tight">
                  지명원 발송 및 협력사 검토 목적의 개인정보(성명, 연락처, 이메일) 수집 및 이용에 동의합니다.
                </span>
              </label>
            </div>

            <div class="pt-4 flex flex-col sm:flex-row gap-3">
              <button 
                type="submit" 
                id="submit-request-btn" 
                class="w-full py-3.5 bg-brand-navy hover:bg-brand-navy-light text-white font-bold rounded-xl text-sm transition shadow-lg shadow-brand-navy/20 flex items-center justify-center"
              >
                <i data-lucide="send" class="w-4 h-4 mr-2 text-brand-amber"></i>
                신청서 제출하기 (tobang7001@naver.com 접수)
              </button>
            </div>

          </form>
        </div>

        <!-- Success Result View (Hidden Initially) -->
        <div id="request-success-container" class="hidden p-8 sm:p-10 text-center">
          <div class="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border-2 border-emerald-200">
            <i data-lucide="check" class="w-8 h-8 stroke-[3]"></i>
          </div>
          
          <h4 class="text-2xl font-black text-slate-900 mb-2">
            신청이 담당자에게 접수 되었습니다
          </h4>
          
          <p class="text-xs sm:text-sm text-slate-600 max-w-md mx-auto mb-6 leading-relaxed">
            (주)토방건설 본사 담당자(<strong class="text-brand-navy">tobang7001@naver.com</strong>)에게 신청 내역이 실시간으로 전송 및 접수되었습니다.
          </p>

          <div class="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-left text-xs space-y-2 mb-6 max-w-md mx-auto">
            <div class="flex justify-between border-b border-slate-200/60 pb-1.5">
              <span class="text-slate-400">신청 업체명</span>
              <strong id="summary-company" class="text-slate-800"></strong>
            </div>
            <div class="flex justify-between border-b border-slate-200/60 pb-1.5">
              <span class="text-slate-400">담당자</span>
              <strong id="summary-name" class="text-slate-800"></strong>
            </div>
            <div class="flex justify-between border-b border-slate-200/60 pb-1.5">
              <span class="text-slate-400">수신 이메일</span>
              <strong id="summary-email" class="text-brand-teal font-semibold"></strong>
            </div>
            <div class="flex justify-between pt-0.5">
              <span class="text-slate-400">본사 수신처</span>
              <strong class="text-slate-800">tobang7001@naver.com</strong>
            </div>
          </div>

          <p class="text-[11px] text-slate-400 mb-6">
            기재해 주신 이메일로 최신 지명원(PDF) 및 사업자등록증 사본을 신속히 송부해 드리겠습니다.
          </p>

          <div class="flex flex-col sm:flex-row justify-center gap-3">
            <button 
              type="button" 
              id="confirm-success-btn" 
              class="px-8 py-3 bg-brand-navy text-white text-xs font-bold rounded-xl hover:bg-brand-navy-light transition shadow-md"
            >
              확인 및 닫기
            </button>
            <a 
              id="direct-mailto-link" 
              href="#" 
              class="px-6 py-3 bg-white border border-slate-300 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50 transition flex items-center justify-center"
            >
              <i data-lucide="mail" class="w-3.5 h-3.5 mr-1.5 text-brand-teal"></i>
              담당자에게 직접 메일 열기
            </a>
          </div>

        </div>

        <!-- Footer Info -->
        <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span>(주)토방건설 대표전화: 02-3411-7001~2</span>
          <span>이메일: tobang7001@naver.com</span>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  // Close Button handlers
  const modal = document.getElementById("request-profile-modal");
  const closeBtn = document.getElementById("close-request-modal-btn");
  const confirmBtn = document.getElementById("confirm-success-btn");

  if (closeBtn) closeBtn.addEventListener("click", () => closeModal());
  if (confirmBtn) confirmBtn.addEventListener("click", () => closeModal());

  // Close on outer click
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
  }

  function closeModal() {
    if (modal) {
      modal.classList.add("hidden");
      document.body.style.overflow = "";
      // Reset form view
      setTimeout(() => {
        const formContainer = document.getElementById("request-form-container");
        const successContainer = document.getElementById("request-success-container");
        if (formContainer) formContainer.classList.remove("hidden");
        if (successContainer) successContainer.classList.add("hidden");
        const form = document.getElementById("profile-request-form");
        if (form) form.reset();
      }, 300);
    }
  }

  // Form Submit Handler
  const form = document.getElementById("profile-request-form");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const company = document.getElementById("req-company").value.trim();
      const name = document.getElementById("req-name").value.trim();
      const position = document.getElementById("req-position").value.trim();
      const phone = document.getElementById("req-phone").value.trim();
      const email = document.getElementById("req-email").value.trim();
      const memo = document.getElementById("req-memo").value.trim();

      const now = new Date();
      const dateStr = now.getFullYear() + "-" + String(now.getMonth() + 1).padStart(2, "0") + "-" + String(now.getDate()).padStart(2, "0") + " " + String(now.getHours()).padStart(2, "0") + ":" + String(now.getMinutes()).padStart(2, "0");

      // Mailto payload construction
      const mailSubject = `[토방건설 지명원 신청] ${company} - ${name} ${position}`;
      const mailBody = `[ (주)토방건설 공식 지명원 신청서 ]\n\n` +
        `■ 접수 일시: ${dateStr}\n` +
        `■ 신청 업체명: ${company}\n` +
        `■ 담당자 성명: ${name}\n` +
        `■ 담당자 직책: ${position}\n` +
        `■ 담당자 연락처: ${phone}\n` +
        `■ 수신 이메일: ${email}\n` +
        `■ 신청 사유 및 메모: ${memo || "없음"}\n\n` +
        `※ 본 메일은 (주)토방건설 공식 웹사이트(tobang.co.kr) 지명원 신청 창구를 통해 자동 접수된 신청 내역입니다.`;

      const mailtoUrl = `mailto:tobang7001@naver.com?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailBody)}`;
      const submitBtn = document.getElementById("submit-request-btn");

      const sendRes = await withSubmittingButton(submitBtn, "지명원 신청 메일 발송 중...", () =>
        sendViaSecondGmail({ formType: "지명원 신청", subject: mailSubject, body: mailBody, replyTo: email })
      );

      // Save submission to localStorage
      try {
        const submissions = JSON.parse(localStorage.getItem("tobang_profile_requests") || "[]");
        submissions.push({ company, name, position, phone, email, memo, date: dateStr });
        localStorage.setItem("tobang_profile_requests", JSON.stringify(submissions));
      } catch (err) {
        console.warn("Storage error", err);
      }

      // Switch to success view
      document.getElementById("summary-company").textContent = company;
      document.getElementById("summary-name").textContent = `${name} (${position})`;
      document.getElementById("summary-email").textContent = email;

      const directLink = document.getElementById("direct-mailto-link");
      if (directLink) directLink.setAttribute("href", mailtoUrl);

      document.getElementById("request-form-container").classList.add("hidden");
      document.getElementById("request-success-container").classList.remove("hidden");

      if (sendRes.mode === "gas" && sendRes.ok) {
        showToast("지명원 신청이 tobang7001@naver.com 으로 자동 발송되었습니다.");
      } else {
        if (sendRes.mode === "gas" && !sendRes.ok) {
          showToast("자동 발송 연결에 실패해 메일 프로그램으로 연결합니다.");
        } else {
          showToast("신청이 담당자에게 접수 되었습니다 (tobang7001@naver.com)");
        }
        const tempLink = document.createElement("a");
        tempLink.href = mailtoUrl;
        tempLink.style.display = "none";
        document.body.appendChild(tempLink);
        tempLink.click();
        setTimeout(() => tempLink.remove(), 200);
      }
    });
  }
}

function bindRequestProfileTriggers() {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".btn-open-request-profile, a[href*='request-profile'], .btn-request-profile");
    if (trigger) {
      e.preventDefault();
      const modal = document.getElementById("request-profile-modal");
      if (modal) {
        modal.classList.remove("hidden");
        document.body.style.overflow = "hidden";
        if (window.lucide) window.lucide.createIcons();
      }
    }
  });
}

// =========================================================================
// 2. 기상청 연계 실시간 날씨 모달 (현재 진행중인 현장별 실시간 기상)
// =========================================================================
const LIVE_WEATHER_CACHE_KEY = "tobang_live_weather_v1";
const LIVE_WEATHER_TTL_MS = 10 * 60 * 1000; // 10분 캐시
let lastWeatherUpdatedAt = 0;
let lastWeatherObservedLabel = "기준: 실시간 관측 확인중...";
let currentActiveSiteId = null;

function wmoToKoreanWeather(code) {
  const c = Number(code);
  if (c === 0) return { status: "맑음", icon: "sun", iconBoxClass: "bg-amber-50 text-brand-amber", isPrecip: false, isSevere: false };
  if (c === 1) return { status: "대체로 맑음", icon: "sun", iconBoxClass: "bg-amber-50 text-brand-amber", isPrecip: false, isSevere: false };
  if (c === 2) return { status: "구름조금", icon: "cloud-sun", iconBoxClass: "bg-amber-50 text-brand-amber", isPrecip: false, isSevere: false };
  if (c === 3) return { status: "흐림", icon: "cloud", iconBoxClass: "bg-slate-100 text-slate-600", isPrecip: false, isSevere: false };
  if (c === 45 || c === 48) return { status: "안개", icon: "cloud-fog", iconBoxClass: "bg-slate-100 text-slate-500", isPrecip: false, isSevere: false };
  if ([51, 53, 55, 56, 57].includes(c)) return { status: "이슬비", icon: "cloud-drizzle", iconBoxClass: "bg-sky-50 text-sky-600", isPrecip: true, isSevere: false };
  if ([61, 63, 80, 81].includes(c)) return { status: "비", icon: "cloud-rain", iconBoxClass: "bg-sky-50 text-sky-600", isPrecip: true, isSevere: false };
  if ([65, 66, 67, 82].includes(c)) return { status: "강한 비", icon: "cloud-rain", iconBoxClass: "bg-blue-50 text-blue-700", isPrecip: true, isSevere: true };
  if ([71, 73, 77, 85].includes(c)) return { status: "눈", icon: "cloud-snow", iconBoxClass: "bg-sky-50 text-sky-500", isPrecip: true, isSevere: false };
  if (c === 75 || c === 86) return { status: "강한 눈", icon: "cloud-snow", iconBoxClass: "bg-blue-50 text-blue-600", isPrecip: true, isSevere: true };
  if ([95, 96, 99].includes(c)) return { status: "뇌우", icon: "cloud-lightning", iconBoxClass: "bg-amber-100 text-amber-700", isPrecip: true, isSevere: true };
  return { status: "구름조금", icon: "cloud-sun", iconBoxClass: "bg-amber-50 text-brand-amber", isPrecip: false, isSevere: false };
}

function degToKoreanWindDir(deg) {
  const dirs = ["북풍", "북동풍", "동풍", "남동풍", "남풍", "남서풍", "서풍", "북서풍"];
  const n = Number(deg);
  if (!Number.isFinite(n)) return "풍향 관측중";
  const idx = Math.round((((n % 360) + 360) % 360) / 45) % 8;
  return dirs[idx];
}

function evaluateSiteSafety(site, windMs, tempC, weatherInfo) {
  if (Number.isFinite(windMs) && windMs >= 15) {
    return {
      level: "danger",
      label: "작업중단 (강풍 15m/s↑)",
      icon: "alert-triangle",
      badgeClass: "text-rose-700 bg-rose-50 border-rose-200",
      dotClass: "bg-rose-500"
    };
  }
  if (Number.isFinite(windMs) && windMs >= 10) {
    return {
      level: "warn",
      label: "주의 (타워크레인 중지 기준)",
      icon: "wind",
      badgeClass: "text-amber-700 bg-amber-50 border-amber-200",
      dotClass: "bg-amber-500"
    };
  }
  if (weatherInfo.isSevere) {
    return {
      level: "warn",
      label: "주의 (악천후·야외작업 점검)",
      icon: "alert-triangle",
      badgeClass: "text-amber-700 bg-amber-50 border-amber-200",
      dotClass: "bg-amber-500"
    };
  }
  if (weatherInfo.isPrecip) {
    return {
      level: "warn",
      label: "주의 (강수·타설 및 고소작업 점검)",
      icon: "cloud-rain",
      badgeClass: "text-amber-700 bg-amber-50 border-amber-200",
      dotClass: "bg-amber-500"
    };
  }
  if (Number.isFinite(tempC) && tempC <= -5) {
    return {
      level: "warn",
      label: "주의 (한파·콘크리트 보온양생)",
      icon: "thermometer-snowflake",
      badgeClass: "text-sky-700 bg-sky-50 border-sky-200",
      dotClass: "bg-sky-500"
    };
  }
  if (Number.isFinite(tempC) && tempC >= 33) {
    return {
      level: "warn",
      label: "주의 (폭염·온열질환 예방조치)",
      icon: "sun",
      badgeClass: "text-amber-700 bg-amber-50 border-amber-200",
      dotClass: "bg-amber-500"
    };
  }
  return {
    level: "safe",
    label: site.safeWorkLabel || "안전 (야외·골조작업 적합)",
    icon: "shield-check",
    badgeClass: "text-emerald-700 bg-emerald-50 border-emerald-200",
    dotClass: "bg-emerald-500"
  };
}

function formatKstWeatherTime(isoTime) {
  if (typeof isoTime === "string" && /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}/.test(isoTime)) {
    const [datePart, timePart] = isoTime.split("T");
    return `${datePart.replace(/-/g, ".")} ${timePart.slice(0, 5)}`;
  }
  const now = new Date();
  const fmt = new Intl.DateTimeFormat("ko-KR", {
    timeZone: "Asia/Seoul",
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false
  });
  const parts = {};
  fmt.formatToParts(now).forEach(p => { parts[p.type] = p.value; });
  return `${parts.year}.${parts.month}.${parts.day} ${parts.hour}:${parts.minute}`;
}

function buildWeatherCardsMarkup() {
  return ACTIVE_SITES_DATA.map(site => {
    const w = site.weather;
    const iconBoxClass = w.iconBoxClass || "bg-amber-50 text-brand-amber";
    const badgeClass = w.safetyBadgeClass || "text-emerald-700 bg-emerald-50 border-emerald-200";
    const dotClass = w.safetyDotClass || "bg-emerald-500";
    const safetyIcon = w.safetyIcon || "shield-check";

    return `
    <div class="p-5 bg-white rounded-2xl border border-slate-200 hover:border-brand-teal/50 transition-all shadow-xs group">
      <div class="flex items-start justify-between mb-3">
        <div>
          <div class="flex items-center space-x-2">
            <span class="w-2 h-2 rounded-full ${dotClass} animate-pulse"></span>
            <span class="text-xs font-bold text-brand-teal">${site.region}</span>
          </div>
          <h4 class="text-base font-bold text-slate-900 mt-1 group-hover:text-brand-navy transition">
            ${site.name}
          </h4>
        </div>
        <div class="w-10 h-10 rounded-xl ${iconBoxClass} flex items-center justify-center shrink-0">
          <i data-lucide="${w.icon}" class="w-6 h-6"></i>
        </div>
      </div>

      <div class="flex items-baseline space-x-2 mb-3">
        <span class="text-2xl font-black text-slate-900">${w.temp}</span>
        <span class="text-xs font-semibold text-slate-600">${w.status}</span>
        <span class="text-[11px] text-slate-400 font-mono">(${w.range})</span>
      </div>

      <div class="grid grid-cols-3 gap-2 py-2 px-3 bg-slate-50 rounded-xl text-[11px] text-slate-600 mb-3 font-mono">
        <div>
          <span class="text-slate-400 block text-[10px]">풍속</span>
          <strong class="text-slate-800">${w.wind}</strong>
        </div>
        <div>
          <span class="text-slate-400 block text-[10px]">습도</span>
          <strong class="text-slate-800">${w.humidity}</strong>
        </div>
        <div>
          <span class="text-slate-400 block text-[10px]">강수확률</span>
          <strong class="text-slate-800">${w.rainProb}</strong>
        </div>
      </div>

      <div class="flex items-center justify-between text-xs pt-1 border-t border-slate-100 gap-2">
        <span class="text-[11px] text-slate-500 shrink-0">타워크레인/골조작업:</span>
        <span class="inline-flex items-center text-[11px] font-bold ${badgeClass} px-2 py-0.5 rounded-full border">
          <i data-lucide="${safetyIcon}" class="w-3 h-3 mr-1 shrink-0"></i> ${w.safetyLevel}
        </span>
      </div>
    </div>
  `;
  }).join("");
}

function renderWeatherUI() {
  // 1) 날씨 모달 카드 그리드 및 헤더 상태 갱신
  const grid = document.getElementById("weather-cards-grid");
  if (grid) {
    grid.innerHTML = buildWeatherCardsMarkup();
  }

  const updatedEl = document.getElementById("weather-updated-at");
  if (updatedEl) {
    updatedEl.textContent = lastWeatherObservedLabel;
  }

  const overallEl = document.getElementById("weather-overall-status");
  if (overallEl) {
    const dangerCount = ACTIVE_SITES_DATA.filter(s => s.weather.safetyState === "danger").length;
    const warnCount = ACTIVE_SITES_DATA.filter(s => s.weather.safetyState === "warn").length;
    if (dangerCount > 0) {
      overallEl.textContent = `${dangerCount}개 현장 강풍 작업중단 기준 주의`;
      overallEl.className = "text-rose-400 font-semibold";
    } else if (warnCount > 0) {
      overallEl.textContent = `${warnCount}개 현장 기상 안전점검 필요`;
      overallEl.className = "text-amber-300 font-semibold";
    } else {
      overallEl.textContent = "전 현장 안전작업 가능 기준 충족";
      overallEl.className = "text-emerald-400 font-semibold";
    }
  }

  // 2) 메인 화면 상단 신뢰 지표 위젯(#btn-weather-widget) 갱신
  const widget = document.getElementById("btn-weather-widget");
  if (widget && ACTIVE_SITES_DATA.length > 0) {
    const primary = ACTIVE_SITES_DATA[0].weather;
    const tempSpan = widget.querySelector(".text-2xl span, .text-3xl span");
    if (tempSpan) {
      tempSpan.textContent = `${primary.status} ${primary.temp}`;
    }
    const iconBox = widget.querySelector(".w-13");
    if (iconBox) {
      iconBox.innerHTML = `<i data-lucide="${primary.icon}" class="w-7 h-7"></i>`;
    }
  }

  // 3) 진행현장 상세 모달이 열려 있으면 날씨 요약도 함께 갱신
  if (currentActiveSiteId) {
    const activeSite = ACTIVE_SITES_DATA.find(s => s.id === currentActiveSiteId);
    const summaryEl = document.getElementById("modal-weather-summary");
    if (activeSite && summaryEl) {
      summaryEl.textContent = `${activeSite.weather.status} ${activeSite.weather.temp} · 풍속 ${activeSite.weather.wind}`;
    }
    const detailIconWrap = document.getElementById("modal-weather-icon-wrap");
    if (activeSite && detailIconWrap) {
      detailIconWrap.innerHTML = `<i data-lucide="${activeSite.weather.icon}" class="w-5 h-5"></i>`;
    }
  }

  if (window.lucide) window.lucide.createIcons();
}

function applyLiveWeatherPayload(results, observedLabel) {
  ACTIVE_SITES_DATA.forEach((site, idx) => {
    const item = results[idx];
    if (!item || !item.current) return;

    const cur = item.current;
    const daily = item.daily || {};
    const tempC = Number(cur.temperature_2m);
    const windMs = Number(cur.wind_speed_10m);
    const windDeg = Number(cur.wind_direction_10m);
    const humidity = Number(cur.relative_humidity_2m);
    const minC = Array.isArray(daily.temperature_2m_min) ? Number(daily.temperature_2m_min[0]) : NaN;
    const maxC = Array.isArray(daily.temperature_2m_max) ? Number(daily.temperature_2m_max[0]) : NaN;
    const rainProb = Array.isArray(daily.precipitation_probability_max) ? Number(daily.precipitation_probability_max[0]) : NaN;

    const weatherInfo = wmoToKoreanWeather(cur.weather_code);
    const safety = evaluateSiteSafety(site, windMs, tempC, weatherInfo);

    site.weather = {
      status: weatherInfo.status,
      icon: weatherInfo.icon,
      iconBoxClass: weatherInfo.iconBoxClass,
      temp: Number.isFinite(tempC) ? `${Math.round(tempC)}°C` : site.weather.temp,
      range: (Number.isFinite(minC) && Number.isFinite(maxC))
        ? `최저 ${Math.round(minC)}°C / 최고 ${Math.round(maxC)}°C`
        : site.weather.range,
      wind: Number.isFinite(windMs)
        ? `${windMs.toFixed(1)} m/s (${degToKoreanWindDir(windDeg)})`
        : site.weather.wind,
      humidity: Number.isFinite(humidity) ? `${Math.round(humidity)}%` : site.weather.humidity,
      rainProb: Number.isFinite(rainProb) ? `${Math.round(rainProb)}%` : site.weather.rainProb,
      safetyLevel: safety.label,
      safetyIcon: safety.icon,
      safetyBadgeClass: safety.badgeClass,
      safetyDotClass: safety.dotClass,
      safetyState: safety.level
    };
  });

  lastWeatherObservedLabel = observedLabel;
  renderWeatherUI();
}

async function fetchLiveWeather(force = false) {
  const now = Date.now();
  if (!force && lastWeatherUpdatedAt && (now - lastWeatherUpdatedAt) < LIVE_WEATHER_TTL_MS) {
    renderWeatherUI();
    return;
  }

  // 10분 이내 세션 캐시 활용 (페이지 이동 시 즉시 반영)
  if (!force) {
    try {
      const cachedRaw = sessionStorage.getItem(LIVE_WEATHER_CACHE_KEY);
      if (cachedRaw) {
        const cached = JSON.parse(cachedRaw);
        if (cached && Array.isArray(cached.results) && cached.results.length === ACTIVE_SITES_DATA.length && (now - cached.updatedAt) < LIVE_WEATHER_TTL_MS) {
          lastWeatherUpdatedAt = cached.updatedAt;
          applyLiveWeatherPayload(cached.results, cached.observedLabel);
          return;
        }
      }
    } catch (_) { /* sessionStorage 불가 환경 무시 */ }
  }

  const refreshBtn = document.getElementById("btn-refresh-weather");
  if (refreshBtn) {
    refreshBtn.disabled = true;
    refreshBtn.classList.add("opacity-60");
  }

  try {
    const lats = ACTIVE_SITES_DATA.map(s => s.lat).join(",");
    const lons = ACTIVE_SITES_DATA.map(s => s.lon).join(",");
    const apiUrl = `https://api.open-meteo.com/v1/forecast?latitude=${lats}&longitude=${lons}&current=temperature_2m,relative_humidity_2m,weather_code,wind_speed_10m,wind_direction_10m,precipitation&daily=temperature_2m_min,temperature_2m_max,precipitation_probability_max&wind_speed_unit=ms&timezone=Asia%2FSeoul&forecast_days=1`;

    const res = await fetch(apiUrl, { cache: "no-store" });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const results = Array.isArray(data) ? data : [data];

    const firstTime = results[0] && results[0].current ? results[0].current.time : null;
    const observedLabel = `기준: ${formatKstWeatherTime(firstTime)} 실시간 관측`;

    lastWeatherUpdatedAt = Date.now();
    applyLiveWeatherPayload(results, observedLabel);

    try {
      sessionStorage.setItem(LIVE_WEATHER_CACHE_KEY, JSON.stringify({
        updatedAt: lastWeatherUpdatedAt,
        observedLabel,
        results
      }));
    } catch (_) { /* 저장 실패 무시 */ }
  } catch (err) {
    console.warn("[토방건설 날씨] 실시간 기상 조회 실패:", err);
    if (!lastWeatherUpdatedAt) {
      lastWeatherObservedLabel = "기준: 실시간 관측 (네트워크 일시 지연)";
      renderWeatherUI();
    }
  } finally {
    if (refreshBtn) {
      refreshBtn.disabled = false;
      refreshBtn.classList.remove("opacity-60");
    }
  }
}

function injectWeatherModal() {
  if (document.getElementById("weather-modal")) return;

  const modalHtml = `
    <div id="weather-modal" class="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm hidden flex items-center justify-center p-4 overflow-y-auto">
      <div class="relative w-full max-w-3xl bg-slate-50 rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8 animate-fade-in">
        
        <!-- Header -->
        <div class="p-6 sm:p-8 bg-gradient-to-r from-slate-900 via-brand-navy to-slate-900 text-white relative">
          <button type="button" id="close-weather-modal-btn" class="absolute top-6 right-6 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition" aria-label="날씨 창 닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
          
          <div class="flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-brand-teal text-xs font-bold w-fit mb-3 border border-white/10">
            <span class="w-2 h-2 rounded-full bg-emerald-400 animate-pulse"></span>
            <span>기상청(KMA) 방재기상관측 실시간 연계</span>
          </div>

          <h3 class="text-2xl sm:text-3xl font-black tracking-tight">
            현재 진행 현장 실시간 기상안전 정보
          </h3>
          <p class="text-xs sm:text-sm text-slate-300 mt-2 max-w-xl leading-relaxed">
            건설현장 타워크레인 운행 및 야외 골조·비계 고소작업 안전기준(기상청 풍속·강수·온도 연계)을 실시간으로 <br>확인하고 관리합니다.
          </p>

          <div class="mt-4 flex flex-wrap items-center gap-x-3 gap-y-2 text-[11px] text-slate-400">
            <span id="weather-updated-at">${lastWeatherObservedLabel}</span>
            <span>•</span>
            <span id="weather-overall-status" class="text-emerald-400 font-semibold">전 현장 안전작업 가능 기준 충족</span>
            <button type="button" id="btn-refresh-weather" class="ml-auto inline-flex items-center space-x-1 px-2.5 py-1 rounded-lg bg-white/10 hover:bg-white/20 text-white text-[11px] font-semibold transition cursor-pointer">
              <i data-lucide="refresh-cw" class="w-3 h-3"></i>
              <span>새로고침</span>
            </button>
          </div>
        </div>

        <!-- Body -->
        <div class="p-6 sm:p-8 max-h-[65vh] overflow-y-auto space-y-4">
          <div id="weather-cards-grid" class="grid grid-cols-1 md:grid-cols-2 gap-4">
            ${buildWeatherCardsMarkup()}
          </div>
        </div>

        <!-- Footer -->
        <div class="p-4 sm:p-6 bg-white border-t border-slate-200 flex flex-col sm:flex-row justify-between items-center text-xs text-slate-500 gap-3">
          <div class="flex items-center space-x-2">
            <i data-lucide="info" class="w-4 h-4 text-brand-teal shrink-0"></i>
            <span>풍속 10m/s 이상 시 타워크레인 작업 중지, 풍속 15m/s 이상 시 작업 전면 중단 안전지침을 준수합니다.</span>
          </div>
          <button type="button" id="close-weather-btn-bottom" class="px-5 py-2 bg-slate-900 text-white rounded-xl text-xs font-bold hover:bg-slate-800 transition shrink-0">
            닫기
          </button>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  const modal = document.getElementById("weather-modal");
  const closeBtn = document.getElementById("close-weather-modal-btn");
  const closeBtnBottom = document.getElementById("close-weather-btn-bottom");
  const refreshBtn = document.getElementById("btn-refresh-weather");

  if (closeBtn) closeBtn.addEventListener("click", () => closeModal());
  if (closeBtnBottom) closeBtnBottom.addEventListener("click", () => closeModal());
  if (refreshBtn) {
    refreshBtn.addEventListener("click", () => {
      fetchLiveWeather(true);
    });
  }

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      closeModal();
    }
  });

  function closeModal() {
    if (modal) {
      modal.classList.add("hidden");
      document.body.style.overflow = "";
    }
  }
}

function bindWeatherTriggers() {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest("#btn-weather-widget, .btn-open-weather-modal");
    if (trigger) {
      e.preventDefault();
      const modal = document.getElementById("weather-modal");
      if (modal) {
        modal.classList.remove("hidden");
        document.body.style.overflow = "hidden";
        fetchLiveWeather(false);
        if (window.lucide) window.lucide.createIcons();
      }
    }
  });
}

// =========================================================================
// 3. 현재 진행중인 현장 상세 모달
// =========================================================================
function injectActiveSiteDetailModal() {
  if (document.getElementById("active-site-detail-modal")) return;

  const modalHtml = `
    <div id="active-site-detail-modal" class="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm hidden flex items-center justify-center p-4 overflow-y-auto">
      <div class="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-8 animate-fade-in">
        
        <div class="p-6 sm:p-8 bg-gradient-to-r from-brand-navy to-brand-navy-light text-white relative">
          <button type="button" id="close-site-detail-btn" class="absolute top-6 right-6 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
          
          <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-brand-teal text-xs font-bold mb-3 border border-white/10">
            <span class="w-2 h-2 rounded-full bg-brand-teal animate-pulse"></span>
            <span>2026년 10월 말 현재 실시간 공정 현황</span>
          </div>

          <h3 id="modal-site-name" class="text-2xl sm:text-3xl font-black tracking-tight">
            검단라프레체자이1BL현장
          </h3>
          <p id="modal-site-type-region" class="text-xs sm:text-sm text-slate-300 mt-2 font-medium">
            공사종류 - 아파트 / 지역 : 인천 검단 / 원도급사 - GS건설
          </p>
        </div>

        <div class="p-6 sm:p-8 space-y-6">
          
          <!-- 공정률 시각화 -->
          <div>
            <div class="flex justify-between items-baseline mb-2">
              <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">공정 진행률</span>
              <div class="text-right">
                <span id="modal-progress-rate" class="text-2xl font-black text-brand-teal">95%</span>
                <span id="modal-progress-stage" class="text-xs font-bold text-slate-700 ml-1.5">(마감공정)</span>
              </div>
            </div>
            <div class="w-full h-3.5 bg-slate-100 rounded-full overflow-hidden p-0.5 border border-slate-200">
              <div id="modal-progress-bar" class="h-full bg-gradient-to-r from-brand-teal to-emerald-500 rounded-full transition-all duration-700" style="width: 95%;"></div>
            </div>
          </div>

          <!-- 주요 사양 그리드 -->
          <div class="grid grid-cols-2 gap-3 p-4 bg-slate-50 rounded-2xl border border-slate-200 text-xs">
            <div>
              <span class="text-slate-400 block text-[11px] mb-0.5">공사종류</span>
              <strong id="modal-spec-type" class="text-slate-800 text-sm">아파트</strong>
            </div>
            <div>
              <span class="text-slate-400 block text-[11px] mb-0.5">원도급사</span>
              <strong id="modal-spec-contractor" class="text-brand-navy text-sm font-bold">GS건설</strong>
            </div>
            <div>
              <span class="text-slate-400 block text-[11px] mb-0.5">지역</span>
              <strong id="modal-spec-region" class="text-slate-800 text-sm">인천 검단</strong>
            </div>
            <div>
              <span class="text-slate-400 block text-[11px] mb-0.5">공사기간</span>
              <strong id="modal-spec-period" class="text-slate-800 text-sm font-mono">2023.09~2026.11</strong>
            </div>
          </div>

          <!-- 시공 범위 및 관리 현황 -->
          <div class="space-y-3">
            <div>
              <h5 class="text-xs font-bold text-slate-900 mb-1 flex items-center">
                <i data-lucide="layers" class="w-3.5 h-3.5 text-brand-teal mr-1.5"></i>
                토방건설 전문 시공 영역
              </h5>
              <p id="modal-work-scope" class="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-xl border border-slate-100">
                골조공사 완료 및 내·외벽 미장, 방수, 창호주위 실링 등 최종 마감 시공 단계
              </p>
            </div>

            <div>
              <h5 class="text-xs font-bold text-slate-900 mb-1 flex items-center">
                <i data-lucide="shield-check" class="w-3.5 h-3.5 text-brand-amber mr-1.5"></i>
                현장 안전 & 품질 관리 중점
              </h5>
              <p id="modal-manager-note" class="text-xs text-slate-600 leading-relaxed bg-white p-3 rounded-xl border border-slate-100">
                준공 점검 대비 무결점 품질 검측 및 옥상·지하 방수 담수테스트 100% 완료
              </p>
            </div>
          </div>

          <!-- 현장 날씨 연계 -->
          <div class="p-4 bg-sky-50/70 rounded-2xl border border-sky-100 flex items-center justify-between">
            <div class="flex items-center space-x-3">
              <div id="modal-weather-icon-wrap" class="w-10 h-10 rounded-xl bg-white text-amber-500 flex items-center justify-center shadow-xs">
                <i data-lucide="sun" class="w-5 h-5"></i>
              </div>
              <div>
                <span class="text-[11px] text-slate-500 block">기상청 실시간 현장 날씨</span>
                <span id="modal-weather-summary" class="text-xs font-bold text-slate-900">맑음 16°C · 풍속 2.1m/s</span>
              </div>
            </div>
            <button type="button" class="btn-open-weather-modal text-xs font-bold text-brand-teal hover:underline flex items-center">
              전체 현장 날씨 <i data-lucide="chevron-right" class="w-3.5 h-3.5 ml-0.5"></i>
            </button>
          </div>

        </div>

        <div class="p-5 bg-slate-50 border-t border-slate-100 text-right">
          <button type="button" id="close-site-detail-btn-bottom" class="px-6 py-2.5 bg-brand-navy text-white text-xs font-bold rounded-xl hover:bg-brand-navy-light transition shadow-md">
            확인 및 닫기
          </button>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  const modal = document.getElementById("active-site-detail-modal");
  const closeBtn = document.getElementById("close-site-detail-btn");
  const closeBtnBottom = document.getElementById("close-site-detail-btn-bottom");

  function closeSiteDetailModal() {
    if (modal) modal.classList.add("hidden");
    document.body.style.overflow = "";
  }

  if (closeBtn) closeBtn.addEventListener("click", closeSiteDetailModal);
  if (closeBtnBottom) closeBtnBottom.addEventListener("click", closeSiteDetailModal);

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeSiteDetailModal();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      closeSiteDetailModal();
    }
  });
}

function openActiveSiteDetail(siteId) {
  const site = ACTIVE_SITES_DATA.find(s => s.id === siteId);
  if (!site) return;

  const modal = document.getElementById("active-site-detail-modal");
  if (!modal) return;

  currentActiveSiteId = siteId;
  document.getElementById("modal-site-name").textContent = site.name;
  document.getElementById("modal-site-type-region").textContent = `공사종류 - ${site.type} / 지역 : ${site.region} / 원도급사 - ${site.contractor}`;
  document.getElementById("modal-progress-rate").textContent = `${site.progressRate}%`;
  document.getElementById("modal-progress-stage").textContent = `(${site.progressStage})`;
  document.getElementById("modal-progress-bar").style.width = `${site.progressRate}%`;

  document.getElementById("modal-spec-type").textContent = site.type;
  document.getElementById("modal-spec-contractor").textContent = site.contractor;
  document.getElementById("modal-spec-region").textContent = site.region;
  document.getElementById("modal-spec-period").textContent = site.period;

  document.getElementById("modal-work-scope").textContent = site.workScope;
  document.getElementById("modal-manager-note").textContent = site.managerNote;
  document.getElementById("modal-weather-summary").textContent = `${site.weather.status} ${site.weather.temp} · 풍속 ${site.weather.wind}`;
  const detailIconWrap = document.getElementById("modal-weather-icon-wrap");
  if (detailIconWrap) {
    detailIconWrap.innerHTML = `<i data-lucide="${site.weather.icon}" class="w-5 h-5"></i>`;
  }

  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (window.lucide) window.lucide.createIcons();
}

function bindActiveSitesTriggers() {
  document.addEventListener("click", (e) => {
    const card = e.target.closest("[data-active-site-id]");
    if (card) {
      e.preventDefault();
      const siteId = card.getAttribute("data-active-site-id");
      openActiveSiteDetail(siteId);
    }
  });
}

// 토스트 메시지 헬퍼
function showToast(message) {
  const toast = document.createElement("div");
  toast.className = "fixed bottom-8 right-8 z-50 bg-slate-900 text-white px-6 py-4 rounded-xl shadow-2xl flex items-center space-x-3 border border-slate-700 animate-fade-in";
  toast.innerHTML = `
    <i data-lucide="check-circle-2" class="w-5 h-5 text-emerald-400 flex-shrink-0"></i>
    <span class="text-sm font-medium">${message}</span>
  `;
  document.body.appendChild(toast);
  if (window.lucide) window.lucide.createIcons();

  setTimeout(() => {
    toast.style.opacity = "0";
    toast.style.transition = "opacity 0.4s ease";
    setTimeout(() => toast.remove(), 400);
  }, 4500);
}

// =========================================================================
// 10. 통합 인증 및 등급 데이터 정의 및 모달 제어
// =========================================================================
const CERT_RATINGS_DATA = [
  {
    id: "iso-45001",
    tabTitle: "ISO 45001 (안전보건)",
    title: "안전보건경영시스템 인증(ISO 45001)",
    standard: "ISO 45001:2018",
    category: "안전보건경영시스템 인증",
    issuer: "발행기관: ICR (국제인증원)",
    period: "유효기간: 2026.02.10 ~ 2029.02.09",
    metaBrief: "최초인증일 2026.02.10 / 인증번호 OHI021726",
    badgeText: "ISO 45001:2018",
    badgeColor: "bg-amber-50 text-amber-800 border-amber-200",
    icon: "shield-check",
    iconBg: "bg-amber-50 text-brand-amber-dark",
    iconColor: "text-amber-600",
    fileType: "image",
    fileUrl: "assets/docs/cert-iso45001.jpg",
    summary: "철근·콘크리트공사, 비계·구조물해체공사, 습식·방수공사의 시공 전 과정에 걸쳐 국제 표준 안전보건 규정을 준수함을 인증받았습니다.",
    metaDetails: [
      { label: "인증번호", value: "OHI021726" },
      { label: "IAF 코드", value: "28" },
      { label: "최초 인증일", value: "2026년 02월 10일" },
      { label: "인증 유효기간", value: "2026.02.10 ~ 2029.02.09" },
      { label: "인증범위", value: "철근·콘크리트공사, 비계·구조물해체공사, 습식·방수공사의 시공" },
      { label: "인증기관", value: "ICR (International Certification Registrar)" }
    ]
  },
  {
    id: "iso-9001",
    tabTitle: "ISO 9001 (품질경영)",
    title: "품질경영시스템 인증(ISO 9001)",
    standard: "ISO 9001:2015",
    category: "품질경영시스템 인증",
    issuer: "발행기관: ICR (국제인증원)",
    period: "유효기간: 2026.02.10 ~ 2029.02.09",
    metaBrief: "최초인증일 2026.02.10 / 인증번호 QI023626",
    badgeText: "ISO 9001:2015",
    badgeColor: "bg-blue-50 text-blue-800 border-blue-200",
    icon: "award",
    iconBg: "bg-blue-50 text-blue-700",
    iconColor: "text-blue-600",
    fileType: "image",
    fileUrl: "assets/docs/cert-iso9001.jpg",
    summary: "골조공사 및 가설·방수 전 분야에 대한 표준화된 시공 품질관리(QA/QC) 체계를 확립하여 무결점 시공 신뢰도를 공인받았습니다.",
    metaDetails: [
      { label: "인증번호", value: "QI023626" },
      { label: "IAF 코드", value: "28" },
      { label: "최초 인증일", value: "2026년 02월 10일" },
      { label: "인증 유효기간", value: "2026.02.10 ~ 2029.02.09" },
      { label: "인증범위", value: "철근·콘크리트공사, 비계·구조물해체공사, 습식·방수공사의 시공 (요구사항 8.3항 제외)" },
      { label: "인증기관", value: "ICR (International Certification Registrar)" }
    ]
  },
  {
    id: "iso-14001",
    tabTitle: "ISO 14001 (환경경영)",
    title: "환경경영시스템 인증(ISO 14001)",
    standard: "ISO 14001:2015",
    category: "환경경영시스템 인증",
    issuer: "발행기관: ICR (국제인증원)",
    period: "유효기간: 2026.02.10 ~ 2029.02.09",
    metaBrief: "최초인증일 2026.02.10 / 인증번호 EI055026",
    badgeText: "ISO 14001:2015",
    badgeColor: "bg-emerald-50 text-emerald-800 border-emerald-200",
    icon: "leaf",
    iconBg: "bg-emerald-50 text-emerald-700",
    iconColor: "text-emerald-600",
    fileType: "image",
    fileUrl: "assets/docs/cert-iso14001.jpg",
    summary: "친환경 저소음 공법 및 비산먼지·건설폐기물 저감, 탄소배출 저감 관리를 충실히 이행하는 녹색건설 관리 체계를 인증받았습니다.",
    metaDetails: [
      { label: "인증번호", value: "EI055026" },
      { label: "IAF 코드", value: "28" },
      { label: "최초 인증일", value: "2026년 02월 10일" },
      { label: "인증 유효기간", value: "2026.02.10 ~ 2029.02.09" },
      { label: "인증범위", value: "철근·콘크리트공사, 비계·구조물해체공사, 습식·방수공사의 시공" },
      { label: "인증기관", value: "ICR (International Certification Registrar)" }
    ]
  },
  {
    id: "eval-safety-sh2",
    tabTitle: "안전보건 SH2 등급",
    title: "안전보건(SH)평가 2등급(평가사 이크레더블)",
    standard: "안전보건 SH평가 2등급 (상위 13.2%)",
    category: "공인 안전보건 역량평가",
    issuer: "평가기관: (주)이크레더블 (ECREDIBLE)",
    period: "유효기간: 2026.07.03 ~ 2027.07.02",
    metaBrief: "SH Score 94.0점 (상위 13.2% 우수 수준)",
    badgeText: "SH2 등급 (94.0점)",
    badgeColor: "bg-indigo-50 text-indigo-800 border-indigo-200",
    icon: "hard-hat",
    iconBg: "bg-indigo-50 text-indigo-700",
    iconColor: "text-indigo-600",
    fileType: "pdf",
    fileUrl: "assets/docs/eval-safety-sh2.pdf",
    summary: "공인평가기관 이크레더블의 안전보건 역량평가에서 SH Score 94.0점을 획득하여 상위 13.2% 내 우수 수준인 SH2 등급을 획득하였습니다.",
    metaDetails: [
      { label: "평가등급", value: "SH2 등급 (상위 13.2% 우수 수준)" },
      { label: "종합 평점", value: "SH Score 94.0점" },
      { label: "세부 배점", value: "경영체계 32.5점 / 운영관리 39.0점 / 투자 7.0점 / 성과 15.5점" },
      { label: "평가 기준일", value: "2026년 07월 03일" },
      { label: "유효기간", value: "2026.07.03 ~ 2027.07.02" },
      { label: "보고서 번호", value: "ESGB-2026-07-00109" },
      { label: "평가사", value: "(주)이크레더블" }
    ]
  },
  {
    id: "eval-esg-grade3",
    tabTitle: "ESG 3등급 (양호)",
    title: "ESG평가 3등급(평가사 이크레더블)",
    standard: "ESG 종합 3등급 (ESG Score 74.6)",
    category: "지속가능경영 ESG 종합평가",
    issuer: "평가기관: (주)이크레더블 (ECREDIBLE)",
    period: "유효기간: 2026.10.19 ~ 2027.10.18",
    metaBrief: "ESG Score 74.6점 (상위 46.8% 양호 수준)",
    badgeText: "ESG 3등급 (74.6점)",
    badgeColor: "bg-teal-50 text-teal-800 border-teal-200",
    icon: "globe",
    iconBg: "bg-teal-50 text-brand-teal",
    iconColor: "text-brand-teal",
    fileType: "pdf",
    fileUrl: "assets/docs/eval-esg-grade3.pdf",
    summary: "환경경영(E: 70.0점) · 사회적책임/안전보건(S: 81.8점) · 투명지배구조(G: 58.0점) 전반에 걸친 공인 평가에서 종합 3등급(ESG Score 74.6점)을 획득하였습니다.",
    metaDetails: [
      { label: "종합등급", value: "ESG 3등급 (상위 46.8% 양호 수준)" },
      { label: "종합 평점", value: "ESG Score 74.6점" },
      { label: "부문별 점수", value: "환경(E3) 70.0점 / 사회·안전(S2) 81.8점 / 지배구조(G4) 58.0점" },
      { label: "평가 기준일", value: "2026년 10월 19일" },
      { label: "유효기간", value: "2026.10.19 ~ 2027.10.18" },
      { label: "보고서 번호", value: "ESGB-2026-10-00693" },
      { label: "평가사", value: "(주)이크레더블" }
    ]
  }
];

let currentCertIndex = 0;

function injectCertRatingsModal() {
  if (document.getElementById("cert-ratings-modal")) return;

  const modalHtml = `
    <div id="cert-ratings-modal" class="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm hidden flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto">
      <div class="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto animate-fade-in flex flex-col max-h-[92vh]">
        
        <!-- Modal Header -->
        <div class="p-5 sm:p-7 bg-gradient-to-r from-brand-navy via-brand-navy-light to-brand-navy text-white relative flex-shrink-0">
          <button type="button" id="close-cert-modal-btn" class="absolute top-5 right-5 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition" title="닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>

          <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-brand-teal text-xs font-bold mb-2.5 border border-white/10">
            <i data-lucide="award" class="w-3.5 h-3.5 text-brand-teal"></i>
            <span>(주)토방건설 공인 인증 및 평가 등급</span>
          </div>

          <h3 class="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center">
            통합 인증 및 등급
          </h3>
          <p class="text-xs sm:text-sm text-slate-300 mt-1 font-light">
            안전보건·품질·환경경영 국제표준 인증 및 공인 신용평가기관(이크레더블) 평가서 내역입니다.
          </p>
        </div>

        <!-- Modal Body -->
        <div class="flex-1 overflow-y-auto p-4 sm:p-6 lg:p-8">
          
          <!-- VIEW 1: 전체 항목 목록 -->
          <div id="cert-list-view" class="space-y-3.5">
            <div class="flex items-center justify-between pb-1">
              <span class="text-xs font-bold text-slate-500 uppercase tracking-wider">공인 인증 및 평가 내역 (총 5개 항목)</span>
              <span class="text-xs text-brand-teal font-semibold">항목을 클릭하면 원본 문서가 열립니다</span>
            </div>

            <!-- 5 Cards container -->
            <div id="cert-cards-container" class="space-y-3">
              ${CERT_RATINGS_DATA.map((item, idx) => `
                <div role="button" tabindex="0" data-cert-idx="${idx}" class="cert-item-card group flex items-start sm:items-center justify-between p-4 sm:p-5 rounded-2xl border border-slate-200/90 hover:border-brand-teal bg-white hover:bg-slate-50/80 transition cursor-pointer shadow-2xs hover:shadow-md">
                  <div class="flex items-start sm:items-center space-x-3.5 sm:space-x-4 min-w-0">
                    <div class="w-11 h-11 sm:w-12 sm:h-12 rounded-2xl ${item.iconBg} flex items-center justify-center flex-shrink-0 group-hover:scale-105 transition-transform shadow-2xs">
                      <i data-lucide="${item.icon}" class="w-5 h-5 sm:w-6 sm:h-6 ${item.iconColor}"></i>
                    </div>
                    <div class="min-w-0">
                      <div class="flex flex-wrap items-center gap-1.5 sm:gap-2 mb-1">
                        <span class="px-2 py-0.5 rounded-full text-[10px] font-extrabold uppercase ${item.badgeColor} border">${item.badgeText}</span>
                        <span class="text-[11px] text-slate-400 font-medium">${item.period}</span>
                      </div>
                      <h4 class="text-sm sm:text-base font-bold text-slate-900 group-hover:text-brand-navy transition tracking-tight">
                        ${item.title}
                      </h4>
                      <p class="text-xs text-slate-500 mt-0.5 truncate max-w-xl">
                        ${item.issuer} · ${item.metaBrief}
                      </p>
                    </div>
                  </div>
                  <div class="flex-shrink-0 ml-3">
                    <span class="inline-flex items-center text-xs font-bold text-brand-teal group-hover:translate-x-1 transition-transform">
                      <span>${item.fileType === 'pdf' ? '평가서 열람' : '인증서 열람'}</span>
                      <i data-lucide="chevron-right" class="w-4 h-4 ml-0.5"></i>
                    </span>
                  </div>
                </div>
              `).join("")}
            </div>
          </div>

          <!-- VIEW 2: 상세 문서 뷰어 -->
          <div id="cert-detail-view" class="hidden flex flex-col space-y-4">
            
            <!-- Detail Toolbar -->
            <div class="flex flex-wrap items-center justify-between gap-2 pb-3 border-b border-slate-100">
              <button type="button" id="btn-cert-back-to-list" class="flex items-center text-xs font-bold text-slate-700 hover:text-brand-teal px-3 py-1.5 rounded-lg border border-slate-200 hover:border-brand-teal bg-white transition shadow-2xs">
                <i data-lucide="arrow-left" class="w-3.5 h-3.5 mr-1.5"></i>
                전체 목록으로
              </button>

              <!-- Quick Switcher Tabs -->
              <div id="cert-tabs-container" class="flex flex-wrap gap-1.5">
                ${CERT_RATINGS_DATA.map((item, idx) => `
                  <button type="button" data-cert-tab-idx="${idx}" class="cert-tab-btn px-2.5 py-1 rounded-lg text-xs font-semibold transition border border-transparent">
                    ${item.tabTitle}
                  </button>
                `).join("")}
              </div>

              <!-- Open external / download -->
              <a id="btn-cert-open-external" href="#" target="_blank" class="flex items-center text-xs font-bold bg-brand-navy hover:bg-brand-teal text-white px-3.5 py-1.5 rounded-lg transition shadow-xs">
                <i data-lucide="external-link" class="w-3.5 h-3.5 mr-1.5"></i>
                새 창에서 원본 열기
              </a>
            </div>

            <!-- Detail Information Header -->
            <div class="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200/80">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <div class="flex items-center space-x-2">
                  <span id="detail-cert-badge" class="px-2.5 py-0.5 rounded-full text-xs font-bold border"></span>
                  <span id="detail-cert-standard" class="text-xs text-slate-500 font-medium"></span>
                </div>
                <span id="detail-cert-period" class="text-xs text-slate-500 font-medium"></span>
              </div>
              <h4 id="detail-cert-title" class="text-lg sm:text-xl font-bold text-slate-900 tracking-tight"></h4>
              <p id="detail-cert-summary" class="text-xs sm:text-sm text-slate-600 mt-1 leading-relaxed"></p>
              
              <div id="detail-cert-meta" class="mt-3 pt-3 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-2 text-xs"></div>
            </div>

            <!-- Document Preview Canvas -->
            <div class="relative bg-slate-100 rounded-2xl p-2 sm:p-4 flex flex-col items-center justify-center min-h-[460px] max-h-[65vh] overflow-y-auto border border-slate-200 shadow-inner">
              
              <!-- Image Viewer (for JPG certificates) -->
              <div id="cert-image-container" class="hidden w-full flex flex-col items-center py-2">
                <img id="cert-viewer-image" src="" alt="인증서 원본" class="max-w-full max-h-[58vh] object-contain rounded-xl shadow-lg border border-white">
                <p class="text-[11px] text-slate-400 mt-2 flex items-center">
                  <i data-lucide="zoom-in" class="w-3 h-3 mr-1"></i> 확대하여 보시려면 상단의 [새 창에서 원본 열기]를 클릭하세요.
                </p>
              </div>

              <!-- PDF Viewer (for Ecredible evaluation reports) -->
              <div id="cert-pdf-container" class="hidden w-full h-[58vh] rounded-xl overflow-hidden bg-white shadow-sm border border-slate-300"></div>

            </div>

            <!-- Detail Bottom Navigation -->
            <div class="flex items-center justify-between pt-1">
              <button type="button" id="btn-cert-prev" class="flex items-center text-xs font-semibold text-slate-600 hover:text-brand-navy px-3 py-1.5 rounded-lg hover:bg-slate-100 transition">
                <i data-lucide="chevron-left" class="w-4 h-4 mr-1"></i> 이전 항목
              </button>
              <span id="cert-page-indicator" class="text-xs text-slate-400 font-semibold">1 / 5</span>
              <button type="button" id="btn-cert-next" class="flex items-center text-xs font-semibold text-slate-600 hover:text-brand-navy px-3 py-1.5 rounded-lg hover:bg-slate-100 transition">
                다음 항목 <i data-lucide="chevron-right" class="w-4 h-4 ml-1"></i>
              </button>
            </div>

          </div>

        </div>

        <!-- Modal Footer -->
        <div class="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 flex-shrink-0">
          <div class="flex items-center space-x-2">
            <i data-lucide="shield-check" class="w-4 h-4 text-brand-teal flex-shrink-0"></i>
            <span>공인 인증원(ICR) 및 평가기관(이크레더블) 발급 공인 증빙서류</span>
          </div>
          <button type="button" id="close-cert-modal-btn-bottom" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition">
            닫기
          </button>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  // Bind Close Buttons
  const modal = document.getElementById("cert-ratings-modal");
  const closeBtn = document.getElementById("close-cert-modal-btn");
  const closeBtnBottom = document.getElementById("close-cert-modal-btn-bottom");

  if (closeBtn) closeBtn.addEventListener("click", closeCertRatingsModal);
  if (closeBtnBottom) closeBtnBottom.addEventListener("click", closeCertRatingsModal);

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeCertRatingsModal();
    });
  }

  // Back to list button
  const backBtn = document.getElementById("btn-cert-back-to-list");
  if (backBtn) {
    backBtn.addEventListener("click", () => {
      showCertListView();
    });
  }

  // Prev / Next Buttons
  const prevBtn = document.getElementById("btn-cert-prev");
  const nextBtn = document.getElementById("btn-cert-next");

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      const newIdx = (currentCertIndex - 1 + CERT_RATINGS_DATA.length) % CERT_RATINGS_DATA.length;
      openCertDetail(newIdx);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      const newIdx = (currentCertIndex + 1) % CERT_RATINGS_DATA.length;
      openCertDetail(newIdx);
    });
  }

  // Card click triggers
  const cards = document.querySelectorAll(".cert-item-card");
  cards.forEach(card => {
    card.addEventListener("click", () => {
      const idx = parseInt(card.getAttribute("data-cert-idx"), 10);
      openCertDetail(idx);
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const idx = parseInt(card.getAttribute("data-cert-idx"), 10);
        openCertDetail(idx);
      }
    });
  });

  // Tab buttons triggers
  const tabs = document.querySelectorAll(".cert-tab-btn");
  tabs.forEach(tab => {
    tab.addEventListener("click", () => {
      const idx = parseInt(tab.getAttribute("data-cert-tab-idx"), 10);
      openCertDetail(idx);
    });
  });

  // ESC key handler
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      closeCertRatingsModal();
    }
  });
}

function showCertListView() {
  const listView = document.getElementById("cert-list-view");
  const detailView = document.getElementById("cert-detail-view");
  if (listView && detailView) {
    listView.classList.remove("hidden");
    detailView.classList.add("hidden");
  }
}

function openCertRatingsModal(initialIndex = null) {
  const modal = document.getElementById("cert-ratings-modal");
  if (!modal) {
    injectCertRatingsModal();
  }
  const modalEl = document.getElementById("cert-ratings-modal");
  if (!modalEl) return;

  modalEl.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  if (initialIndex !== null && initialIndex >= 0 && initialIndex < CERT_RATINGS_DATA.length) {
    openCertDetail(initialIndex);
  } else {
    showCertListView();
  }

  if (window.lucide) window.lucide.createIcons();
}

function closeCertRatingsModal() {
  const modal = document.getElementById("cert-ratings-modal");
  if (modal) {
    modal.classList.add("hidden");
  }
  document.body.style.overflow = "";

  // Reset PDF/Image preview sources to save resources
  const imgEl = document.getElementById("cert-viewer-image");
  const pdfContainer = document.getElementById("cert-pdf-container");
  if (imgEl) imgEl.src = "";
  if (pdfContainer) pdfContainer.innerHTML = "";
}

function openCertDetail(index) {
  if (index < 0 || index >= CERT_RATINGS_DATA.length) return;
  currentCertIndex = index;

  const listView = document.getElementById("cert-list-view");
  const detailView = document.getElementById("cert-detail-view");
  if (listView && detailView) {
    listView.classList.add("hidden");
    detailView.classList.remove("hidden");
  }

  const item = CERT_RATINGS_DATA[index];

  // Update detail texts
  const badgeEl = document.getElementById("detail-cert-badge");
  const standardEl = document.getElementById("detail-cert-standard");
  const periodEl = document.getElementById("detail-cert-period");
  const titleEl = document.getElementById("detail-cert-title");
  const summaryEl = document.getElementById("detail-cert-summary");
  const metaEl = document.getElementById("detail-cert-meta");
  const extLink = document.getElementById("btn-cert-open-external");
  const pageIndicator = document.getElementById("cert-page-indicator");

  if (badgeEl) {
    badgeEl.textContent = item.badgeText;
    badgeEl.className = `px-2.5 py-0.5 rounded-full text-xs font-bold border ${item.badgeColor}`;
  }
  if (standardEl) standardEl.textContent = item.standard;
  if (periodEl) periodEl.textContent = item.period;
  if (titleEl) titleEl.textContent = item.title;
  if (summaryEl) summaryEl.textContent = item.summary;

  if (metaEl) {
    metaEl.innerHTML = item.metaDetails.map(meta => `
      <div class="bg-white p-2.5 rounded-xl border border-slate-200/60">
        <span class="text-slate-400 block text-[10px] uppercase font-bold">${meta.label}</span>
        <span class="text-slate-800 font-semibold mt-0.5 block">${meta.value}</span>
      </div>
    `).join("");
  }

  if (extLink) {
    extLink.href = item.fileUrl;
  }

  if (pageIndicator) {
    pageIndicator.textContent = `${index + 1} / ${CERT_RATINGS_DATA.length}`;
  }

  // Update Tabs
  const tabBtns = document.querySelectorAll(".cert-tab-btn");
  tabBtns.forEach((btn, idx) => {
    if (idx === index) {
      btn.className = "cert-tab-btn px-2.5 py-1 rounded-lg text-xs font-bold bg-brand-navy text-white shadow-xs border border-brand-navy";
    } else {
      btn.className = "cert-tab-btn px-2.5 py-1 rounded-lg text-xs font-medium text-slate-600 bg-white hover:bg-slate-100 border border-slate-200";
    }
  });

  // Render Viewer (Image vs PDF)
  const imgContainer = document.getElementById("cert-image-container");
  const pdfContainer = document.getElementById("cert-pdf-container");
  const imgEl = document.getElementById("cert-viewer-image");

  if (item.fileType === "image") {
    if (imgContainer) imgContainer.classList.remove("hidden");
    if (pdfContainer) {
      pdfContainer.classList.add("hidden");
      pdfContainer.innerHTML = "";
    }
    if (imgEl) imgEl.src = item.fileUrl;
  } else if (item.fileType === "pdf") {
    if (imgContainer) imgContainer.classList.add("hidden");
    if (imgEl) imgEl.src = "";
    if (pdfContainer) {
      pdfContainer.classList.remove("hidden");
      // Recreate <object> so Chromium/Edge reloads the PDF plugin cleanly on item switch
      pdfContainer.innerHTML = `
        <object id="cert-viewer-pdf-obj" data="${item.fileUrl}" type="application/pdf" class="w-full h-full">
          <div class="p-8 text-center bg-white flex flex-col items-center justify-center h-full">
            <p class="text-sm text-slate-600 mb-3">브라우저 내에서 직접 미리보기가 지원되지 않는 환경입니다.</p>
            <a id="cert-pdf-fallback-btn" href="${item.fileUrl}" target="_blank" class="px-4 py-2 bg-brand-teal text-white rounded-xl text-xs font-bold inline-flex items-center">
              새 창에서 평가서 PDF 열기
            </a>
          </div>
        </object>
      `;
    }
  }

  if (window.lucide) window.lucide.createIcons();
}

function bindCertRatingsTriggers() {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".btn-open-cert-ratings, #btn-cert-ratings-widget");
    if (trigger) {
      e.preventDefault();
      const specificIdx = trigger.getAttribute("data-cert-index");
      if (specificIdx !== null && specificIdx !== "") {
        openCertRatingsModal(parseInt(specificIdx, 10));
      } else {
        openCertRatingsModal(null);
      }
    }
  });

  // Keyboard accessibility for widget
  const widget = document.getElementById("btn-cert-ratings-widget");
  if (widget) {
    widget.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openCertRatingsModal(null);
      }
    });
  }
}

// =========================================================================
// 11. 기업신용평가 및 현금흐름등급 모달 (공인 등급 정보 전용 / 민감정보 배제)
// =========================================================================
function injectCreditRatingModal() {
  if (document.getElementById("credit-rating-modal")) return;

  const modalHtml = `
    <div id="credit-rating-modal" class="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm hidden flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto">
      <div class="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto animate-fade-in flex flex-col">
        
        <!-- Modal Header -->
        <div class="p-6 sm:p-7 bg-gradient-to-r from-brand-navy via-brand-navy-light to-brand-navy text-white relative flex-shrink-0">
          <button type="button" id="close-credit-modal-btn" class="absolute top-5 right-5 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition" title="닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>

          <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-brand-teal text-xs font-bold mb-2.5 border border-white/10">
            <i data-lucide="shield-check" class="w-3.5 h-3.5 text-brand-teal"></i>
            <span>공인 신용평가기관 · (주)이크레더블</span>
          </div>

          <h3 class="text-xl sm:text-2xl font-black tracking-tight text-white">
            (주)토방건설 기업신용평가 등급
          </h3>
          <p class="text-xs sm:text-sm text-slate-300 mt-1 font-light">
            공인평가기관 (주)이크레더블(ECREDIBLE)에서 산정한 공식 신용 및 현금흐름 평가 등급입니다.
          </p>
        </div>

        <!-- Modal Body: Ratings ONLY, No Sensitive Financial Figures -->
        <div class="p-6 sm:p-8 space-y-4">
          
          <!-- Rating 1: DNA 기업신용등급 -->
          <div class="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div>
              <div class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">DNA 기업신용등급</div>
              <div class="text-3xl sm:text-4xl font-black text-slate-900 flex items-baseline">
                BB<span class="text-slate-500 font-bold text-2xl sm:text-3xl">-</span>
              </div>
              <p class="text-xs text-slate-500 mt-1">공인 신용평가모형에 의한 정기 평가 등급</p>
            </div>
            <div class="text-right">
              <span class="inline-block px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-700 border border-blue-200">
                정기/하반기 평가
              </span>
              <div class="text-[11px] text-slate-400 mt-1 font-medium">유효기간: ~2027.04.12</div>
            </div>
          </div>

          <!-- Rating 2: 현금흐름등급 -->
          <div class="p-4 sm:p-5 rounded-2xl bg-emerald-50/60 border border-emerald-200/80 flex items-center justify-between">
            <div>
              <div class="text-xs font-bold text-emerald-800 uppercase tracking-wider mb-1">현금흐름등급 (Cash Flow)</div>
              <div class="text-3xl sm:text-4xl font-black text-emerald-700 flex items-baseline">
                A <span class="text-sm sm:text-base font-bold text-emerald-600 ml-1.5">(우수)</span>
              </div>
              <p class="text-xs text-slate-600 mt-1">영업활동을 통한 우수한 유동성 및 현금창출능력</p>
            </div>
            <div class="text-right">
              <span class="inline-block px-3 py-1 rounded-full text-xs font-bold bg-emerald-100 text-emerald-800 border border-emerald-200">
                우수 등급
              </span>
              <div class="text-[11px] text-slate-400 mt-1 font-medium">평가일: 2026.08.03</div>
            </div>
          </div>

          <!-- Rating 3: WATCH 모니터링 등급 -->
          <div class="p-4 sm:p-5 rounded-2xl bg-slate-50 border border-slate-200/80 flex items-center justify-between">
            <div>
              <div class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-1">WATCH 모니터링 등급</div>
              <div class="text-2xl sm:text-3xl font-black text-slate-900">
                정상
              </div>
              <p class="text-xs text-slate-500 mt-1">신용 이상 징후 없음 · 안정적 상태 유지</p>
            </div>
            <div class="text-right">
              <span class="inline-block px-3 py-1 rounded-full text-xs font-bold bg-slate-100 text-slate-700 border border-slate-200">
                정상 상태
              </span>
              <div class="text-[11px] text-slate-400 mt-1 font-medium">조회일: 2026.11.08</div>
            </div>
          </div>

          <!-- Verified Summary Meta Box -->
          <div class="p-4 rounded-xl bg-slate-100/70 border border-slate-200 text-xs text-slate-600 space-y-2">
            <div class="flex justify-between items-center">
              <span class="text-slate-500">공인 평가기관</span>
              <span class="font-bold text-slate-800">(주)이크레더블 (ECREDIBLE)</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500">신용평가 유효기간</span>
              <span class="font-bold text-slate-800">2026.08.03 ~ 2027.04.12</span>
            </div>
            <div class="flex justify-between items-center">
              <span class="text-slate-500">평가기준 결산일</span>
              <span class="font-bold text-slate-800">2025년 12월 31일</span>
            </div>
          </div>

          <div class="pt-1 text-center text-[11px] text-slate-400">
            * 상세 재무제표 및 지명원 증빙서류는 상단 [지명원 신청]을 통해 공식 요청 시 정식 발급해 드립니다.
          </div>

        </div>

        <!-- Footer -->
        <div class="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 flex justify-end flex-shrink-0">
          <button type="button" id="close-credit-modal-btn-bottom" class="px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition">
            확인 및 닫기
          </button>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  const modal = document.getElementById("credit-rating-modal");
  const closeBtn = document.getElementById("close-credit-modal-btn");
  const closeBtnBottom = document.getElementById("close-credit-modal-btn-bottom");

  if (closeBtn) closeBtn.addEventListener("click", closeCreditRatingModal);
  if (closeBtnBottom) closeBtnBottom.addEventListener("click", closeCreditRatingModal);

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeCreditRatingModal();
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      closeCreditRatingModal();
    }
  });
}

function openCreditRatingModal() {
  const modal = document.getElementById("credit-rating-modal");
  if (!modal) injectCreditRatingModal();
  const modalEl = document.getElementById("credit-rating-modal");
  if (!modalEl) return;

  modalEl.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (window.lucide) window.lucide.createIcons();
}

function closeCreditRatingModal() {
  const modal = document.getElementById("credit-rating-modal");
  if (modal) {
    modal.classList.add("hidden");
  }
  document.body.style.overflow = "";
}

function bindCreditRatingTriggers() {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".btn-open-credit-modal, #btn-credit-rating-widget");
    if (trigger) {
      e.preventDefault();
      openCreditRatingModal();
    }
  });

  const widget = document.getElementById("btn-credit-rating-widget");
  if (widget) {
    widget.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        openCreditRatingModal();
      }
    });
  }
}

// =========================================================================
// 12. 현재 진행중인 현장 섹션 노출/숨김 및 메뉴 연동 제어
// =========================================================================
function initActiveProjectsReveal() {
  const activeSection = document.getElementById("active-projects");

  // 페이지 URL 해시 또는 쿼리 파라미터 확인 (#active-projects 또는 ?open=active-projects)
  if (window.location.hash === "#active-projects" || window.location.search.includes("open=active-projects")) {
    revealActiveProjects(true);
  }

  // 네비게이션 내 '진행중인 현장' 링크 클릭 시
  document.addEventListener("click", (e) => {
    const navLink = e.target.closest(".nav-active-projects-link");
    if (navLink) {
      if (activeSection) {
        e.preventDefault();
        revealActiveProjects(true);

        // 모바일 메뉴 드로어가 열려있다면 닫기
        const mobileMenu = document.getElementById("mobile-menu");
        if (mobileMenu && !mobileMenu.classList.contains("hidden")) {
          mobileMenu.classList.add("hidden");
          document.body.style.overflow = "";
        }
      }
    }
  });

  // 날씨 위젯 옆 '현재 진행중인 현장' Metric 2 클릭 시
  document.addEventListener("click", (e) => {
    const metricWidget = e.target.closest(".btn-reveal-active-projects, #btn-active-projects-widget");
    if (metricWidget) {
      if (activeSection) {
        e.preventDefault();
        revealActiveProjects(true);
      }
    }
  });

  const widget = document.getElementById("btn-active-projects-widget");
  if (widget) {
    widget.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        revealActiveProjects(true);
      }
    });
  }

  // 섹션 내 '접기' 버튼 클릭 시
  const closeBtn = document.getElementById("btn-close-active-projects");
  if (closeBtn) {
    closeBtn.addEventListener("click", () => {
      hideActiveProjects();
      const metricEl = document.getElementById("btn-active-projects-widget");
      if (metricEl) {
        metricEl.scrollIntoView({ behavior: "smooth", block: "center" });
      }
    });
  }
}

function revealActiveProjects(shouldScroll = true) {
  const section = document.getElementById("active-projects");
  if (!section) return;

  section.classList.remove("hidden");
  section.classList.add("animate-fade-in");

  if (shouldScroll) {
    setTimeout(() => {
      section.scrollIntoView({ behavior: "smooth", block: "start" });
    }, 80);
  }

  if (window.lucide) window.lucide.createIcons();
}

function hideActiveProjects() {
  const section = document.getElementById("active-projects");
  if (!section) return;
  section.classList.add("hidden");
}

// =========================================================================
// 13. 연도별 시공능력 순위 확인서 모달 (2026 ~ 2010년)
// =========================================================================
const CAPACITY_YEARS_DATA = [
  { year: 2026, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2026.png", note: "2026년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2025, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2025.png", note: "2025년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2024, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2024.png", note: "2024년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2023, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2023.png", note: "2023년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2022, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2022.png", note: "2022년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2021, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2021.png", note: "2021년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2020, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2020.png", note: "2020년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2019, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2019.png", note: "2019년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2018, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2018.png", note: "2018년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2017, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2017.png", note: "2017년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2016, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2016.png", note: "2016년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2015, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2015.png", note: "2015년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2014, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2014.png", note: "2014년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2013, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2013.png", note: "2013년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2012, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2012.png", note: "2012년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2011, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2011.png", note: "2011년도 시공능력평가 순위 확인서 (대한전문건설협회)" },
  { year: 2010, status: "공시 완료 (대한전문건설협회)", fileUrl: "assets/docs/capacity-2010.png", note: "2010년도 시공능력평가 순위 확인서 (대한전문건설협회)" }
];

let currentCapacityYearIndex = 0;

function injectConstructionCapacityModal() {
  if (document.getElementById("construction-capacity-modal")) return;

  const modalHtml = `
    <div id="construction-capacity-modal" class="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm hidden flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto">
      <div class="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto animate-fade-in flex flex-col max-h-[92vh]">
        
        <!-- Modal Header -->
        <div class="p-5 sm:p-7 bg-gradient-to-r from-brand-navy via-brand-navy-light to-brand-navy text-white relative flex-shrink-0">
          <button type="button" id="close-capacity-modal-btn" class="absolute top-5 right-5 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition" title="닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>

          <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-brand-teal text-xs font-bold mb-2.5 border border-white/10">
            <i data-lucide="award" class="w-3.5 h-3.5 text-brand-teal"></i>
            <span>대한전문건설협회(KOSCA) 공인 평가</span>
          </div>

          <h3 class="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center">
            연도별 시공능력 순위 확인서 (2026 ~ 2010)
          </h3>
          <p class="text-xs sm:text-sm text-slate-300 mt-1 font-light">
            연도를 선택하시면 해당 연도의 대한전문건설협회 공인 시공능력평가 순위 확인서 원본을 열람하실 수 있습니다.
          </p>
        </div>

        <!-- Modal Body (Split Layout: Left Year List, Right Certificate Viewer) -->
        <div class="flex-1 flex flex-col md:flex-row overflow-hidden">
          
          <!-- Left Column: Year List (2026 down to 2010) -->
          <div class="w-full md:w-64 flex-shrink-0 bg-slate-50 border-b md:border-b-0 md:border-r border-slate-200/80 p-3 sm:p-4 overflow-y-auto max-h-[30vh] md:max-h-[62vh]">
            <div class="text-[11px] font-bold text-slate-400 uppercase tracking-wider mb-2 px-2 flex items-center justify-between">
              <span>연도 선택 (17개년)</span>
              <span class="text-[10px] text-brand-teal font-semibold">최신순</span>
            </div>
            <div id="capacity-years-list" class="space-y-1.5">
              ${CAPACITY_YEARS_DATA.map((item, idx) => `
                <button type="button" data-capacity-idx="${idx}" class="capacity-year-btn w-full text-left px-3.5 py-2.5 rounded-xl text-xs transition flex items-center justify-between ${idx === 0 ? 'bg-brand-navy text-white font-bold shadow-xs' : 'bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/80 font-medium'}">
                  <span class="text-sm font-black">${item.year}년</span>
                  <span class="text-[10px] ${idx === 0 ? 'text-brand-teal font-bold' : 'text-slate-400'}">확인서</span>
                </button>
              `).join("")}
            </div>
          </div>

          <!-- Right Column: Certificate Viewer & Details -->
          <div class="flex-1 flex flex-col p-4 sm:p-6 overflow-y-auto max-h-[62vh] space-y-4">
            
            <!-- Viewer Header Card -->
            <div class="bg-slate-50 rounded-2xl p-4 sm:p-5 border border-slate-200/80 flex-shrink-0">
              <div class="flex flex-wrap items-center justify-between gap-2 mb-1.5">
                <span id="capacity-year-badge" class="px-2.5 py-0.5 rounded-full text-xs font-bold bg-amber-50 text-amber-800 border border-amber-200">
                  2026년도 정기공시
                </span>
                <span class="text-xs text-slate-400">발급기관: 대한전문건설협회</span>
              </div>
              <h4 id="capacity-year-title" class="text-lg sm:text-xl font-bold text-slate-900 tracking-tight">
                2026년도 시공능력 순위 확인서
              </h4>
              <p class="text-xs text-slate-600 mt-1">
                건설산업기본법 제23조에 의거하여 대한전문건설협회에서 공시하는 공식 시공능력평가액 및 순위 확인서입니다.
              </p>
              
              <div class="mt-3 pt-3 border-t border-slate-200/60 grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                <div class="bg-white p-2.5 rounded-xl border border-slate-200/60">
                  <span class="text-slate-400 block text-[10px] uppercase font-bold">평가 대상 업종</span>
                  <span class="text-slate-800 font-semibold mt-0.5 block">철근·콘크리트 / 비계·해체 / 습식·방수</span>
                </div>
                <div class="bg-white p-2.5 rounded-xl border border-slate-200/60">
                  <span class="text-slate-400 block text-[10px] uppercase font-bold">공시 기관</span>
                  <span class="text-slate-800 font-semibold mt-0.5 block">대한전문건설협회 (서울특별시회)</span>
                </div>
              </div>
            </div>

            <!-- Certificate Image Viewer Container -->
            <div class="relative bg-slate-900/5 rounded-2xl p-3 sm:p-4 flex flex-col items-center justify-center border border-slate-200 shadow-inner">
              
              <!-- Real Document Viewer (Image View) -->
              <div id="capacity-doc-viewer" class="w-full flex flex-col items-center">
                <div class="w-full max-h-[54vh] overflow-y-auto flex justify-center bg-white rounded-xl shadow-xs p-2 sm:p-3 border border-slate-200">
                  <img id="capacity-doc-img" src="assets/docs/capacity-2026.png" alt="2026년도 시공능력 순위 확인서" class="max-w-full h-auto object-contain rounded-md shadow-xs transition duration-200 hover:scale-[1.01]" />
                </div>
                
                <div class="w-full mt-3 flex flex-wrap items-center justify-between gap-2 px-1 text-xs text-slate-500">
                  <span class="flex items-center space-x-1.5 font-medium">
                    <i data-lucide="check-circle-2" class="w-4 h-4 text-brand-teal flex-shrink-0"></i>
                    <span id="capacity-doc-status-text">대한전문건설협회 공인 시공능력 순위 확인서 원본</span>
                  </span>
                  <div class="flex items-center space-x-2">
                    <a id="capacity-doc-link" href="assets/docs/capacity-2026.png" target="_blank" rel="noopener noreferrer" class="inline-flex items-center space-x-1.5 font-bold text-brand-navy hover:text-brand-teal transition py-1.5 px-3 rounded-lg bg-white border border-slate-200 shadow-2xs">
                      <span>새 창에서 원본 확대</span>
                      <i data-lucide="external-link" class="w-3.5 h-3.5"></i>
                    </a>
                    <button type="button" id="capacity-doc-download" class="inline-flex items-center space-x-1.5 font-bold text-slate-700 hover:text-brand-navy hover:bg-slate-100 transition py-1.5 px-3 rounded-lg bg-white border border-slate-200 shadow-2xs cursor-pointer" title="확인서 원본 이미지 다운로드">
                      <i data-lucide="download" class="w-3.5 h-3.5 text-brand-teal"></i>
                      <span>다운로드</span>
                    </button>
                  </div>
                </div>
              </div>

              <!-- Fallback placeholder if file is missing -->
              <div id="capacity-doc-placeholder" class="hidden text-center max-w-md py-6">
                <div class="w-16 h-16 rounded-3xl bg-amber-50 text-amber-600 mx-auto flex items-center justify-center mb-3.5 shadow-sm border border-amber-200/60">
                  <i data-lucide="file-badge-2" class="w-8 h-8"></i>
                </div>
                <h5 id="capacity-placeholder-title" class="text-base font-bold text-slate-800">
                  확인서 원본 서류 준비 중
                </h5>
                <p class="text-xs text-slate-500 mt-2 leading-relaxed">
                  대한전문건설협회에서 발급된 공인 시공능력 순위 확인서 원본이 등록 대기 중입니다.
                </p>
                <div class="mt-4 inline-flex items-center space-x-1.5 px-3.5 py-1.5 rounded-xl bg-white border border-slate-200 text-xs text-slate-600 font-medium shadow-2xs">
                  <i data-lucide="clock" class="w-3.5 h-3.5 text-amber-500"></i>
                  <span id="capacity-placeholder-status">서류 등록 대기 중</span>
                </div>
              </div>

            </div>

            <!-- Bottom Year Navigation -->
            <div class="flex items-center justify-between pt-1">
              <button type="button" id="btn-capacity-prev" class="flex items-center text-xs font-semibold text-slate-600 hover:text-brand-navy px-3 py-1.5 rounded-lg hover:bg-slate-100 transition">
                <i data-lucide="chevron-left" class="w-4 h-4 mr-1"></i> 이전 연도
              </button>
              <span id="capacity-year-indicator" class="text-xs text-slate-400 font-semibold">2026년 (1 / 17)</span>
              <button type="button" id="btn-capacity-next" class="flex items-center text-xs font-semibold text-slate-600 hover:text-brand-navy px-3 py-1.5 rounded-lg hover:bg-slate-100 transition">
                다음 연도 <i data-lucide="chevron-right" class="w-4 h-4 ml-1"></i>
              </button>
            </div>

          </div>

        </div>

        <!-- Modal Footer -->
        <div class="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 flex-shrink-0">
          <div class="flex items-center space-x-2">
            <i data-lucide="shield-check" class="w-4 h-4 text-brand-teal flex-shrink-0"></i>
            <span>대한전문건설협회 매년 7월 정기공시 공인 평가자료</span>
          </div>
          <button type="button" id="close-capacity-modal-btn-bottom" class="px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition">
            닫기
          </button>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  const modal = document.getElementById("construction-capacity-modal");
  const closeBtn = document.getElementById("close-capacity-modal-btn");
  const closeBtnBottom = document.getElementById("close-capacity-modal-btn-bottom");

  if (closeBtn) closeBtn.addEventListener("click", closeConstructionCapacityModal);
  if (closeBtnBottom) closeBtnBottom.addEventListener("click", closeConstructionCapacityModal);

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeConstructionCapacityModal();
    });
  }

  // Prev / Next button handlers
  const prevBtn = document.getElementById("btn-capacity-prev");
  const nextBtn = document.getElementById("btn-capacity-next");

  if (prevBtn) {
    prevBtn.addEventListener("click", () => {
      const newIdx = (currentCapacityYearIndex - 1 + CAPACITY_YEARS_DATA.length) % CAPACITY_YEARS_DATA.length;
      openCapacityYearDetail(newIdx);
    });
  }

  if (nextBtn) {
    nextBtn.addEventListener("click", () => {
      const newIdx = (currentCapacityYearIndex + 1) % CAPACITY_YEARS_DATA.length;
      openCapacityYearDetail(newIdx);
    });
  }

  // Year Button clicks
  const yearBtns = document.querySelectorAll(".capacity-year-btn");
  yearBtns.forEach(btn => {
    btn.addEventListener("click", () => {
      const idx = parseInt(btn.getAttribute("data-capacity-idx"), 10);
      openCapacityYearDetail(idx);
    });
  });

  // Download button handler (Forces real file download across all browsers/environments)
  const downloadBtn = document.getElementById("capacity-doc-download");
  if (downloadBtn) {
    downloadBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const currentItem = CAPACITY_YEARS_DATA[currentCapacityYearIndex];
      if (currentItem && currentItem.fileUrl) {
        triggerDocumentDownload(currentItem.fileUrl, `토방건설_시공능력순위확인서_${currentItem.year}년.png`);
      }
    });
  }

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      closeConstructionCapacityModal();
    }
  });
}

function triggerDocumentDownload(fileUrl, fileName) {
  if (!fileUrl) return;

  // Try direct fetch Blob download first (standard for modern browsers)
  fetch(fileUrl)
    .then(res => {
      if (!res.ok) throw new Error("fetch failed");
      return res.blob();
    })
    .then(blob => {
      const blobUrl = window.URL.createObjectURL(blob);
      const tempLink = document.createElement("a");
      tempLink.style.display = "none";
      tempLink.href = blobUrl;
      tempLink.download = fileName;
      document.body.appendChild(tempLink);
      tempLink.click();
      setTimeout(() => {
        document.body.removeChild(tempLink);
        window.URL.revokeObjectURL(blobUrl);
      }, 500);
    })
    .catch(() => {
      // Robust Fallback (for file:// protocol sandbox or CORS): render to offscreen canvas & export blob
      const img = new Image();
      img.crossOrigin = "anonymous";
      img.onload = function() {
        try {
          const canvas = document.createElement("canvas");
          canvas.width = img.naturalWidth || img.width;
          canvas.height = img.naturalHeight || img.height;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0);
          canvas.toBlob(function(blob) {
            if (blob) {
              const blobUrl = window.URL.createObjectURL(blob);
              const tempLink = document.createElement("a");
              tempLink.style.display = "none";
              tempLink.href = blobUrl;
              tempLink.download = fileName;
              document.body.appendChild(tempLink);
              tempLink.click();
              setTimeout(() => {
                document.body.removeChild(tempLink);
                window.URL.revokeObjectURL(blobUrl);
              }, 500);
            } else {
              window.open(fileUrl, "_blank");
            }
          }, "image/png");
        } catch (err) {
          window.open(fileUrl, "_blank");
        }
      };
      img.onerror = function() {
        window.open(fileUrl, "_blank");
      };
      img.src = fileUrl;
    });
}

function openConstructionCapacityModal(year = 2026) {
  const modal = document.getElementById("construction-capacity-modal");
  if (!modal) injectConstructionCapacityModal();
  const modalEl = document.getElementById("construction-capacity-modal");
  if (!modalEl) return;

  let targetIdx = CAPACITY_YEARS_DATA.findIndex(item => item.year === year);
  if (targetIdx === -1) targetIdx = 0;

  modalEl.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  openCapacityYearDetail(targetIdx);
  if (window.lucide) window.lucide.createIcons();
}

function closeConstructionCapacityModal() {
  const modal = document.getElementById("construction-capacity-modal");
  if (modal) modal.classList.add("hidden");
  document.body.style.overflow = "";
}

function openCapacityYearDetail(index) {
  if (index < 0 || index >= CAPACITY_YEARS_DATA.length) return;
  currentCapacityYearIndex = index;

  const item = CAPACITY_YEARS_DATA[index];

  const badgeEl = document.getElementById("capacity-year-badge");
  const titleEl = document.getElementById("capacity-year-title");
  const placeholderHeading = document.getElementById("capacity-placeholder-title");
  const placeholderStatus = document.getElementById("capacity-placeholder-status");
  const indicator = document.getElementById("capacity-year-indicator");

  if (badgeEl) badgeEl.textContent = `${item.year}년도 정기공시`;
  if (titleEl) titleEl.textContent = `${item.year}년도 시공능력 순위 확인서`;
  if (placeholderHeading) placeholderHeading.textContent = `${item.year}년도 시공능력 순위 확인서 원본 서류 준비 중`;
  if (placeholderStatus) placeholderStatus.textContent = item.status;
  if (indicator) indicator.textContent = `${item.year}년 (${index + 1} / ${CAPACITY_YEARS_DATA.length})`;

  // Update left year buttons active state
  const yearBtns = document.querySelectorAll(".capacity-year-btn");
  yearBtns.forEach((btn, idx) => {
    if (idx === index) {
      btn.className = "capacity-year-btn w-full text-left px-3.5 py-2.5 rounded-xl text-xs transition flex items-center justify-between bg-brand-navy text-white font-bold shadow-xs";
    } else {
      btn.className = "capacity-year-btn w-full text-left px-3.5 py-2.5 rounded-xl text-xs transition flex items-center justify-between bg-white hover:bg-slate-100 text-slate-700 border border-slate-200/80 font-medium";
    }
  });

  // Handle Document Preview (Image Viewer vs Fallback Placeholder)
  const placeholderBox = document.getElementById("capacity-doc-placeholder");
  const viewerBox = document.getElementById("capacity-doc-viewer");
  const imgEl = document.getElementById("capacity-doc-img");
  const linkEl = document.getElementById("capacity-doc-link");
  const downloadEl = document.getElementById("capacity-doc-download");
  const statusText = document.getElementById("capacity-doc-status-text");

  if (item.fileUrl) {
    if (placeholderBox) placeholderBox.classList.add("hidden");
    if (viewerBox) viewerBox.classList.remove("hidden");
    if (imgEl) {
      imgEl.src = item.fileUrl;
      imgEl.alt = `${item.year}년도 시공능력 순위 확인서`;
    }
    if (linkEl) linkEl.href = item.fileUrl;
    if (downloadEl) {
      downloadEl.href = item.fileUrl;
      downloadEl.setAttribute("download", `토방건설_시공능력순위확인서_${item.year}년.png`);
    }
    if (statusText) statusText.textContent = `${item.year}년도 대한전문건설협회 공인 시공능력 순위 확인서`;
  } else {
    if (placeholderBox) placeholderBox.classList.remove("hidden");
    if (viewerBox) viewerBox.classList.add("hidden");
  }

  if (window.lucide) window.lucide.createIcons();
}

function bindConstructionCapacityTriggers() {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".btn-open-capacity-modal");
    if (trigger) {
      e.preventDefault();
      openConstructionCapacityModal(2026);
    }
  });
}

// =========================================================================
// 14. 보유 면허 현황 모달 (전문건설업 등록 인가 정보 3종)
// =========================================================================
const LICENSES_DATA = [
  {
    id: "rebar",
    name: "철근·콘크리트공사업",
    badge: "전문건설업 정식 등록",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
    icon: "building-2",
    iconColor: "text-blue-600",
    iconBg: "bg-blue-50",
    regNumber: "경남-89-10-03",
    regDate: "1989년 11월 21일",
    regYears: "37년 연속 적격 보유",
    authority: "서울특별시 강남구청장",
    legalBasis: "건설산업기본법 제9조의 규정에 의한 건설업 등록",
    companyName: "(주)토방건설",
    ceoName: "조병구",
    location: "서울특별시 강남구 밤고개로1길 10, 1915호 (수서동, 수서현대벤처빌)",
    mainWork: "철근콘크리트조 구조체 공사, 대형 시스템 거푸집 및 동바리 가설, 철근 가공 및 배근, 콘크리트 타설",
    summary: "대한민국 대표 아파트 및 구조물의 골조를 시공하는 전문 면허 입니다"
  },
  {
    id: "scaffolding",
    name: "비계·구조물해체공사업",
    badge: "전문건설업 정식 등록",
    badgeColor: "bg-amber-50 text-amber-700 border-amber-200",
    icon: "layers",
    iconColor: "text-amber-600",
    iconBg: "bg-amber-50",
    regNumber: "강남-04-07-06",
    regDate: "2004년 05월 20일",
    regYears: "22년 연속 적격 보유",
    authority: "서울특별시 강남구청장",
    legalBasis: "건설산업기본법 제9조의 규정에 의한 건설업 등록",
    companyName: "(주)토방건설",
    ceoName: "조병구",
    location: "서울특별시 강남구 밤고개로1길 10, 1915호 (수서동, 수서현대벤처빌)",
    mainWork: "시스템비계, 시스템동바리, 안전가설시설물 설치 및 해체",
    summary: "철저한 가설구조 안전계산 및 안전관리 체계를 바탕으로 무재해 가설 시공을 책임지는 전문 면허입니다."
  },
  {
    id: "waterproofing",
    name: "습식·방수공사업",
    badge: "전문건설업 정식 등록",
    badgeColor: "bg-teal-50 text-teal-700 border-teal-200",
    icon: "droplets",
    iconColor: "text-brand-teal",
    iconBg: "bg-teal-50",
    regNumber: "강남-19-03-03",
    regDate: "2019년 06월 17일",
    regYears: "7년 연속 적격 보유",
    authority: "서울특별시 강남구청장",
    legalBasis: "건설산업기본법 제9조의 규정에 의한 건설업 등록",
    companyName: "(주)토방건설",
    ceoName: "조병구",
    location: "서울특별시 강남구 밤고개로1길 10, 1915호 (수서동, 수서현대벤처빌)",
    mainWork: "지하 및 지상 내.외부 구조물, 미장공사, 할석공사, 견출공사",
    summary: "구조물의 완벽한 면을 보증하고 마감 시공하는 전문 면허입니다"
  }
];

let currentLicenseIndex = 0;

function injectLicensesModal() {
  if (document.getElementById("licenses-modal")) return;

  const modalHtml = `
    <div id="licenses-modal" class="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm hidden flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto">
      <div class="relative w-full max-w-4xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto animate-fade-in flex flex-col max-h-[92vh]">
        
        <!-- Modal Header -->
        <div class="p-5 sm:p-7 bg-gradient-to-r from-brand-navy via-brand-navy-light to-brand-navy text-white relative flex-shrink-0">
          <button type="button" id="close-licenses-modal-btn" class="absolute top-5 right-5 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition" title="닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>

          <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-brand-teal text-xs font-bold mb-2.5 border border-white/10">
            <i data-lucide="shield-check" class="w-3.5 h-3.5 text-brand-teal"></i>
            <span>건설산업기본법 제9조 등록 면허</span>
          </div>

          <h3 class="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center">
            (주)토방건설 보유 면허 현황 (3종)
          </h3>
          <p class="text-xs sm:text-sm text-slate-300 mt-1 font-light">
            전문건설업 3대 핵심 공종에 대한 법정 건설업 등록 인가 공시 정보입니다.
          </p>
        </div>

        <!-- Modal Body -->
        <div class="flex-1 p-4 sm:p-6 lg:p-8 overflow-y-auto space-y-5">
          
          <!-- 3 License Selection Cards -->
          <div class="grid grid-cols-1 sm:grid-cols-3 gap-3">
            ${LICENSES_DATA.map((lic, idx) => `
              <div role="button" tabindex="0" data-license-idx="${idx}" class="license-tab-card group p-4 rounded-2xl border transition cursor-pointer ${idx === 0 ? 'bg-slate-50 border-brand-teal ring-2 ring-brand-teal/20 shadow-xs' : 'bg-white border-slate-200/90 hover:bg-slate-50 hover:border-slate-300'}">
                <div class="flex items-center justify-between mb-2">
                  <div class="w-9 h-9 rounded-xl ${lic.iconBg} flex items-center justify-center group-hover:scale-105 transition-transform">
                    <i data-lucide="${lic.icon}" class="w-4 h-4 ${lic.iconColor}"></i>
                  </div>
                  <span class="text-[10px] font-bold px-2 py-0.5 rounded-full ${lic.badgeColor}">등록 0${idx + 1}</span>
                </div>
                <h4 class="text-sm font-bold text-slate-900 group-hover:text-brand-navy transition">
                  ${lic.name}
                </h4>
                <p class="text-[11px] text-slate-400 font-mono mt-0.5">${lic.regNumber}</p>
              </div>
            `).join("")}
          </div>

          <!-- Official License Certificate Summary Card (No photos, clean official text card) -->
          <div class="bg-gradient-to-br from-slate-900 via-slate-800 to-brand-navy rounded-2xl p-5 sm:p-7 text-white shadow-xl relative overflow-hidden border border-slate-700">
            <div class="absolute -right-10 -bottom-10 opacity-5 pointer-events-none">
              <i data-lucide="award" class="w-64 h-64 text-white"></i>
            </div>

            <div class="relative z-10 space-y-5">
              
              <!-- Card Top Header -->
              <div class="flex flex-wrap items-center justify-between border-b border-white/10 pb-4 gap-2">
                <div class="flex items-center space-x-3">
                  <div class="w-10 h-10 rounded-xl bg-brand-teal/20 text-brand-teal flex items-center justify-center font-bold">
                    <i data-lucide="badge-check" class="w-6 h-6"></i>
                  </div>
                  <div>
                    <span class="text-[10px] tracking-wider text-brand-teal font-extrabold uppercase block">Ministry of Land, Infrastructure and Transport Notice</span>
                    <h4 id="lic-card-title" class="text-xl sm:text-2xl font-black text-white">건설업 등록 정보</h4>
                  </div>
                </div>
                <div class="text-right">
                  <span class="text-[10px] text-slate-400 block font-medium">등록번호</span>
                  <span id="lic-card-regnum" class="text-base sm:text-lg font-black text-amber-300 font-mono tracking-wide"></span>
                </div>
              </div>

              <!-- Official Info Grid (6 items) -->
              <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3 text-xs">
                <div class="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/10">
                  <span class="text-slate-400 block text-[11px]">업종 (등록 종목)</span>
                  <span id="lic-card-name" class="text-white font-bold text-sm mt-0.5 block"></span>
                </div>
                <div class="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/10">
                  <span class="text-slate-400 block text-[11px]">최초 등록일자</span>
                  <span id="lic-card-regdate" class="text-white font-bold text-sm mt-0.5 block"></span>
                </div>
                <div class="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/10">
                  <span class="text-slate-400 block text-[11px]">인가 및 등록 관청</span>
                  <span id="lic-card-authority" class="text-white font-bold text-sm mt-0.5 block"></span>
                </div>
                <div class="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/10">
                  <span class="text-slate-400 block text-[11px]">상호 및 법인명</span>
                  <span id="lic-card-company" class="text-white font-bold text-sm mt-0.5 block"></span>
                </div>
                <div class="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/10">
                  <span class="text-slate-400 block text-[11px]">대표자</span>
                  <span id="lic-card-ceo" class="text-white font-bold text-sm mt-0.5 block"></span>
                </div>
                <div class="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/10">
                  <span class="text-slate-400 block text-[11px]">법적 근거</span>
                  <span id="lic-card-legal" class="text-white font-bold text-sm mt-0.5 block"></span>
                </div>
              </div>

              <!-- Location Banner -->
              <div class="bg-white/5 backdrop-blur-xs rounded-xl p-3.5 border border-white/10 text-xs flex flex-wrap items-center justify-between gap-2">
                <div class="flex items-center space-x-2">
                  <i data-lucide="map-pin" class="w-4 h-4 text-brand-teal flex-shrink-0"></i>
                  <span class="text-slate-400">주된 영업소 소재지:</span>
                  <span id="lic-card-loc" class="text-white font-medium"></span>
                </div>
                <span class="inline-flex items-center space-x-1.5 text-emerald-400 font-bold text-[11px]">
                  <i data-lucide="check-circle" class="w-3.5 h-3.5"></i>
                  <span>건설산업기본법 기준 적격 유지</span>
                </span>
              </div>

              <!-- Summary & Main Work -->
              <div class="space-y-3 pt-1">
                <!-- Summary Text -->
                <div class="bg-brand-navy/60 rounded-xl p-4 border border-white/10">
                  <div class="text-[11px] font-bold text-brand-teal uppercase tracking-wider mb-1 flex items-center">
                    <i data-lucide="info" class="w-3.5 h-3.5 mr-1.5"></i> 면허 개요 및 소개
                  </div>
                  <p id="lic-card-summary" class="text-sm font-semibold text-white leading-relaxed"></p>
                </div>

                <!-- Main Work Scope -->
                <div class="bg-white/5 rounded-xl p-4 border border-white/10">
                  <div class="text-[11px] font-bold text-slate-300 uppercase tracking-wider mb-2.5 flex items-center">
                    <i data-lucide="hammer" class="w-3.5 h-3.5 mr-1.5 text-amber-400"></i> 주력 시공 분야
                  </div>
                  <div id="lic-card-work-pills" class="flex flex-wrap gap-2 text-xs">
                    <!-- dynamically injected pills -->
                  </div>
                </div>
              </div>

              <!-- Confidentiality / Protection Note -->
              <div class="pt-3 border-t border-white/10 flex flex-wrap items-center justify-between text-[11px] text-slate-400 gap-2">
                <span class="flex items-center space-x-1">
                  <i data-lucide="shield" class="w-3.5 h-3.5 text-brand-teal"></i>
                  <span>건설업등록증 원본은 서울특별시 강남구청 및 대한전문건설협회 전산망을 통해 상시 검증 가능합니다.</span>
                </span>
                <span class="text-slate-400">개인정보 보호를 위해 불필요한 고유식별정보는 배제하고 필수 인가 내역만 공시합니다.</span>
              </div>

            </div>
          </div>

        </div>

        <!-- Modal Footer -->
        <div class="p-4 sm:p-5 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3 text-xs text-slate-500 flex-shrink-0">
          <div class="flex items-center space-x-2">
            <i data-lucide="shield-check" class="w-4 h-4 text-brand-teal flex-shrink-0"></i>
            <span>건설산업기본법 기준 자본금 및 기술인력 상시 충족</span>
          </div>
          <button type="button" id="close-licenses-modal-btn-bottom" class="px-5 py-2.5 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition">
            닫기
          </button>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  const modal = document.getElementById("licenses-modal");
  const closeBtn = document.getElementById("close-licenses-modal-btn");
  const closeBtnBottom = document.getElementById("close-licenses-modal-btn-bottom");

  if (closeBtn) closeBtn.addEventListener("click", closeLicensesModal);
  if (closeBtnBottom) closeBtnBottom.addEventListener("click", closeLicensesModal);

  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeLicensesModal();
    });
  }

  // Card click triggers
  const cards = document.querySelectorAll(".license-tab-card");
  cards.forEach(card => {
    card.addEventListener("click", () => {
      const idx = parseInt(card.getAttribute("data-license-idx"), 10);
      openLicenseDetail(idx);
    });
    card.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        const idx = parseInt(card.getAttribute("data-license-idx"), 10);
        openLicenseDetail(idx);
      }
    });
  });

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      closeLicensesModal();
    }
  });
}

function openLicensesModal(licenseIndex = 0) {
  const modal = document.getElementById("licenses-modal");
  if (!modal) injectLicensesModal();
  const modalEl = document.getElementById("licenses-modal");
  if (!modalEl) return;

  modalEl.classList.remove("hidden");
  document.body.style.overflow = "hidden";

  openLicenseDetail(licenseIndex);
  if (window.lucide) window.lucide.createIcons();
}

function closeLicensesModal() {
  const modal = document.getElementById("licenses-modal");
  if (modal) modal.classList.add("hidden");
  document.body.style.overflow = "";
}

function openLicenseDetail(index) {
  if (index < 0 || index >= LICENSES_DATA.length) return;
  currentLicenseIndex = index;

  const item = LICENSES_DATA[index];

  const cardTitle = document.getElementById("lic-card-title");
  const cardRegnum = document.getElementById("lic-card-regnum");
  const cardName = document.getElementById("lic-card-name");
  const cardRegdate = document.getElementById("lic-card-regdate");
  const cardAuth = document.getElementById("lic-card-authority");
  const cardCompany = document.getElementById("lic-card-company");
  const cardCeo = document.getElementById("lic-card-ceo");
  const cardLegal = document.getElementById("lic-card-legal");
  const cardLoc = document.getElementById("lic-card-loc");
  const cardSummary = document.getElementById("lic-card-summary");
  const cardWorkPills = document.getElementById("lic-card-work-pills");

  if (cardTitle) cardTitle.textContent = `${item.name} 등록 정보`;
  if (cardRegnum) cardRegnum.textContent = item.regNumber;
  if (cardName) cardName.textContent = item.name;
  if (cardRegdate) cardRegdate.textContent = `${item.regDate} (${item.regYears})`;
  if (cardAuth) cardAuth.textContent = item.authority;
  if (cardCompany) cardCompany.textContent = item.companyName;
  if (cardCeo) cardCeo.textContent = item.ceoName;
  if (cardLegal) cardLegal.textContent = item.legalBasis;
  if (cardLoc) cardLoc.textContent = item.location;
  if (cardSummary) cardSummary.textContent = item.summary;

  if (cardWorkPills) {
    const works = item.mainWork.split(",").map(s => s.trim()).filter(Boolean);
    cardWorkPills.innerHTML = works.map(w => `
      <span class="inline-flex items-center px-3 py-1.5 rounded-lg bg-white/10 text-white font-medium border border-white/10 hover:bg-white/15 transition">
        <i data-lucide="check" class="w-3.5 h-3.5 mr-1.5 text-brand-teal"></i>
        ${w}
      </span>
    `).join("");
  }

  // Update tabs active state
  const cards = document.querySelectorAll(".license-tab-card");
  cards.forEach((card, idx) => {
    if (idx === index) {
      card.className = "license-tab-card group p-4 rounded-2xl border transition cursor-pointer bg-slate-50 border-brand-teal ring-2 ring-brand-teal/20 shadow-xs";
    } else {
      card.className = "license-tab-card group p-4 rounded-2xl border transition cursor-pointer bg-white border-slate-200/90 hover:bg-slate-50 hover:border-slate-300";
    }
  });

  if (window.lucide) window.lucide.createIcons();
}

function bindLicensesTriggers() {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".btn-open-licenses-modal");
    if (trigger) {
      e.preventDefault();
      openLicensesModal(0);
    }
  });
}

// =========================================================================
// 15. 환경·품질 및 윤리·준법경영 아카이브 탭 제어 (management.html)
// =========================================================================
/**
 * Initialize tab switching and smooth-scroll jump triggers for archive sections.
 */
function initArchiveTabs({
  tabSelector,
  panelSelector,
  jumpSelector,
  targetAttr,
  containerId,
  activeTabClass,
  inactiveTabClass
}) {
  const tabs = document.querySelectorAll(tabSelector);
  const panels = document.querySelectorAll(panelSelector);
  if (!tabs.length || !panels.length) return;

  function activateTab(targetTabId) {
    if (!targetTabId) return;
    tabs.forEach((tab) => {
      const isMatch = tab.getAttribute("data-tab") === targetTabId;
      tab.className = isMatch ? activeTabClass : inactiveTabClass;
      tab.setAttribute("aria-selected", isMatch ? "true" : "false");
    });
    panels.forEach((panel) => {
      if (panel.id === targetTabId) {
        panel.classList.remove("hidden");
      } else {
        panel.classList.add("hidden");
      }
    });
    if (window.lucide) window.lucide.createIcons();
  }

  tabs.forEach((tab) => {
    tab.addEventListener("click", () => {
      activateTab(tab.getAttribute("data-tab"));
    });
  });

  if (jumpSelector) {
    document.addEventListener("click", (e) => {
      const jumpBtn = e.target.closest(jumpSelector);
      if (!jumpBtn) return;
      e.preventDefault();
      const targetTabId = jumpBtn.getAttribute(targetAttr);
      if (targetTabId) {
        activateTab(targetTabId);
        const container = document.getElementById(containerId);
        if (container) {
          const y = container.getBoundingClientRect().top + window.scrollY - 96;
          window.scrollTo({ top: Math.max(0, y), behavior: "smooth" });
        }
      }
    });
  }
}

function initSafetyTabs() {
  initArchiveTabs({
    tabSelector: ".safety-archive-tab",
    panelSelector: ".safety-archive-panel",
    jumpSelector: ".safety-jump-btn",
    targetAttr: "data-safety-target",
    containerId: "safety-archive-container",
    activeTabClass: "safety-archive-tab px-4 py-3 rounded-t-xl bg-white text-slate-900 whitespace-nowrap transition flex items-center cursor-pointer",
    inactiveTabClass: "safety-archive-tab px-4 py-3 rounded-t-xl text-amber-100/80 hover:text-white hover:bg-white/10 whitespace-nowrap transition flex items-center cursor-pointer"
  });
}

function initActivityTabs() {
  initArchiveTabs({
    tabSelector: ".activity-archive-tab",
    panelSelector: ".activity-archive-panel",
    jumpSelector: ".activity-jump-btn",
    targetAttr: "data-activity-target",
    containerId: "safety-activity-container",
    activeTabClass: "activity-archive-tab px-4 py-3 rounded-t-xl bg-white text-slate-900 whitespace-nowrap transition flex items-center cursor-pointer",
    inactiveTabClass: "activity-archive-tab px-4 py-3 rounded-t-xl text-amber-100/80 hover:text-white hover:bg-white/10 whitespace-nowrap transition flex items-center cursor-pointer"
  });
}

function initEcoTabs() {
  initArchiveTabs({
    tabSelector: ".eco-archive-tab",
    panelSelector: ".eco-archive-panel",
    jumpSelector: ".eco-jump-btn",
    targetAttr: "data-eco-target",
    containerId: "eco-archive-container",
    activeTabClass: "eco-archive-tab px-4 py-3 rounded-t-xl bg-white text-emerald-950 whitespace-nowrap transition flex items-center cursor-pointer",
    inactiveTabClass: "eco-archive-tab px-4 py-3 rounded-t-xl text-emerald-100/80 hover:text-white hover:bg-white/10 whitespace-nowrap transition flex items-center cursor-pointer"
  });
}

function initEthicsTabs() {
  initArchiveTabs({
    tabSelector: ".ethics-archive-tab",
    panelSelector: ".ethics-archive-panel",
    jumpSelector: ".ethics-jump-btn",
    targetAttr: "data-ethics-target",
    containerId: "ethics-archive-container",
    activeTabClass: "ethics-archive-tab px-4 py-3 rounded-t-xl bg-white text-brand-navy whitespace-nowrap transition flex items-center cursor-pointer",
    inactiveTabClass: "ethics-archive-tab px-4 py-3 rounded-t-xl text-slate-300 hover:text-white hover:bg-white/10 whitespace-nowrap transition flex items-center cursor-pointer"
  });
}

// =========================================================================
// 16. 사이버 클린 신문고 비밀번호 암호화 제보 · 담당자 복호화 시스템
// =========================================================================
const SINMUNGO_RECIPIENT_EMAIL = "tobang7001@naver.com";
const SINMUNGO_STORAGE_KEY = "tobang_clean_reports";
const MAILTO_SAFE_LENGTH_LIMIT = 1950;

/**
 * Pure-JS SHA-256 + Salted KDF + CTR XOR + HMAC-SHA256 vault engine.
 * Works consistently across file://, http://, and https:// contexts.
 */
const TobangCleanVault = (() => {
  const SHA256_IV = new Uint32Array([
    0x6a09e667, 0xbb67ae85, 0x3c6ef372, 0xa54ff53a,
    0x510e527f, 0x9b05688c, 0x1f83d9ab, 0x5be0cd19
  ]);

  const SHA256_K = new Uint32Array([
    0x428a2f98, 0x71374491, 0xb5c0fbcf, 0xe9b5dba5, 0x3956c25b, 0x59f111f1, 0x923f82a4, 0xab1c5ed5,
    0xd807aa98, 0x12835b01, 0x243185be, 0x550c7dc3, 0x72be5d74, 0x80deb1fe, 0x9bdc06a7, 0xc19bf174,
    0xe49b69c1, 0xefbe4786, 0x0fc19dc6, 0x240ca1cc, 0x2de92c6f, 0x4a7484aa, 0x5cb0a9dc, 0x76f988da,
    0x983e5152, 0xa831c66d, 0xb00327c8, 0xbf597fc7, 0xc6e00bf3, 0xd5a79147, 0x06ca6351, 0x14292967,
    0x27b70a85, 0x2e1b2138, 0x4d2c6dfc, 0x53380d13, 0x650a7354, 0x766a0abb, 0x81c2c92e, 0x92722c85,
    0xa2bfe8a1, 0xa81a664b, 0xc24b8b70, 0xc76c51a3, 0xd192e819, 0xd6990624, 0xf40e3585, 0x106aa070,
    0x19a4c116, 0x1e376c08, 0x2748774c, 0x34b0bcb5, 0x391c0cb3, 0x4ed8aa4a, 0x5b9cca4f, 0x682e6ff3,
    0x748f82ee, 0x78a5636f, 0x84c87814, 0x8cc70208, 0x90befffa, 0xa4506ceb, 0xbef9a3f7, 0xc67178f2
  ]);

  function rotr(n, x) {
    return (x >>> n) | (x << (32 - n));
  }

  function sha256(bytes) {
    const msgLen = bytes.length;
    const paddedLen = Math.ceil((msgLen + 9) / 64) * 64;
    const padded = new Uint8Array(paddedLen);
    padded.set(bytes, 0);
    padded[msgLen] = 0x80;

    const hiWord = Math.floor(msgLen / 0x20000000) >>> 0;
    const loWord = (msgLen * 8) >>> 0;
    padded[paddedLen - 8] = (hiWord >>> 24) & 0xff;
    padded[paddedLen - 7] = (hiWord >>> 16) & 0xff;
    padded[paddedLen - 6] = (hiWord >>> 8) & 0xff;
    padded[paddedLen - 5] = hiWord & 0xff;
    padded[paddedLen - 4] = (loWord >>> 24) & 0xff;
    padded[paddedLen - 3] = (loWord >>> 16) & 0xff;
    padded[paddedLen - 2] = (loWord >>> 8) & 0xff;
    padded[paddedLen - 1] = loWord & 0xff;

    const h = new Uint32Array(SHA256_IV);
    const w = new Uint32Array(64);

    for (let offset = 0; offset < paddedLen; offset += 64) {
      for (let i = 0; i < 16; i++) {
        const j = offset + i * 4;
        w[i] = ((padded[j] << 24) | (padded[j + 1] << 16) | (padded[j + 2] << 8) | padded[j + 3]) >>> 0;
      }
      for (let i = 16; i < 64; i++) {
        const w15 = w[i - 15];
        const w2 = w[i - 2];
        const s0 = rotr(7, w15) ^ rotr(18, w15) ^ (w15 >>> 3);
        const s1 = rotr(17, w2) ^ rotr(19, w2) ^ (w2 >>> 10);
        w[i] = (w[i - 16] + s0 + w[i - 7] + s1) | 0;
      }

      let a = h[0], b = h[1], c = h[2], d = h[3];
      let e = h[4], f = h[5], g = h[6], hh = h[7];

      for (let i = 0; i < 64; i++) {
        const S1 = rotr(6, e) ^ rotr(11, e) ^ rotr(25, e);
        const ch = (e & f) ^ ((~e) & g);
        const temp1 = (hh + S1 + ch + SHA256_K[i] + w[i]) | 0;
        const S0 = rotr(2, a) ^ rotr(13, a) ^ rotr(22, a);
        const maj = (a & b) ^ (a & c) ^ (b & c);
        const temp2 = (S0 + maj) | 0;

        hh = g;
        g = f;
        f = e;
        e = (d + temp1) | 0;
        d = c;
        c = b;
        b = a;
        a = (temp1 + temp2) | 0;
      }

      h[0] = (h[0] + a) | 0;
      h[1] = (h[1] + b) | 0;
      h[2] = (h[2] + c) | 0;
      h[3] = (h[3] + d) | 0;
      h[4] = (h[4] + e) | 0;
      h[5] = (h[5] + f) | 0;
      h[6] = (h[6] + g) | 0;
      h[7] = (h[7] + hh) | 0;
    }

    const out = new Uint8Array(32);
    for (let i = 0; i < 8; i++) {
      const val = h[i] >>> 0;
      out[i * 4] = (val >>> 24) & 0xff;
      out[i * 4 + 1] = (val >>> 16) & 0xff;
      out[i * 4 + 2] = (val >>> 8) & 0xff;
      out[i * 4 + 3] = val & 0xff;
    }
    return out;
  }

  function concatBytes(...arrays) {
    const total = arrays.reduce((acc, a) => acc + a.length, 0);
    const out = new Uint8Array(total);
    let offset = 0;
    for (const arr of arrays) {
      out.set(arr, offset);
      offset += arr.length;
    }
    return out;
  }

  function hmacSha256(keyBytes, msgBytes) {
    const key = keyBytes.length > 64 ? sha256(keyBytes) : keyBytes;
    const ipad = new Uint8Array(64);
    const opad = new Uint8Array(64);
    for (let i = 0; i < 64; i++) {
      const k = i < key.length ? key[i] : 0;
      ipad[i] = k ^ 0x36;
      opad[i] = k ^ 0x5c;
    }
    const innerHash = sha256(concatBytes(ipad, msgBytes));
    return sha256(concatBytes(opad, innerHash));
  }

  function utf8Encode(str) {
    if (typeof TextEncoder !== "undefined") {
      return new TextEncoder().encode(str);
    }
    const bin = unescape(encodeURIComponent(str));
    const arr = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) arr[i] = bin.charCodeAt(i);
    return arr;
  }

  function utf8Decode(bytes) {
    if (typeof TextDecoder !== "undefined") {
      return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
    }
    let bin = "";
    for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
    return decodeURIComponent(escape(bin));
  }

  function uint8ToBase64Url(bytes) {
    let bin = "";
    const chunkSize = 4096;
    for (let i = 0; i < bytes.length; i += chunkSize) {
      const chunk = bytes.subarray(i, i + chunkSize);
      for (let j = 0; j < chunk.length; j++) {
        bin += String.fromCharCode(chunk[j]);
      }
    }
    return btoa(bin).replace(/\+/g, "-").replace(/\//g, "_").replace(/=+$/, "");
  }

  function base64UrlToUint8(b64u) {
    let b64 = b64u.replace(/-/g, "+").replace(/_/g, "/");
    while (b64.length % 4 !== 0) b64 += "=";
    const bin = atob(b64);
    const out = new Uint8Array(bin.length);
    for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
    return out;
  }

  function getRandomBytes(length) {
    const out = new Uint8Array(length);
    if (window.crypto && typeof window.crypto.getRandomValues === "function") {
      window.crypto.getRandomValues(out);
    } else {
      for (let i = 0; i < length; i++) {
        out[i] = Math.floor(Math.random() * 256);
      }
    }
    return out;
  }

  function deriveKeys(passwordStr, saltBytes) {
    const passBytes = utf8Encode(passwordStr);
    let state = hmacSha256(passBytes, concatBytes(saltBytes, utf8Encode("TB-CLEAN-KDF-V1")));
    for (let round = 0; round < 1200; round++) {
      state = hmacSha256(passBytes, state);
    }
    const encKey = sha256(concatBytes(state, new Uint8Array([0x01])));
    const macKey = sha256(concatBytes(state, new Uint8Array([0x02])));
    return { encKey, macKey };
  }

  function xorKeystream(encKey, nonceBytes, dataBytes) {
    const out = new Uint8Array(dataBytes.length);
    const ctrBytes = new Uint8Array(4);
    let offset = 0;
    let blockIndex = 0;

    while (offset < dataBytes.length) {
      ctrBytes[0] = (blockIndex >>> 24) & 0xff;
      ctrBytes[1] = (blockIndex >>> 16) & 0xff;
      ctrBytes[2] = (blockIndex >>> 8) & 0xff;
      ctrBytes[3] = blockIndex & 0xff;
      const keystream = sha256(concatBytes(encKey, nonceBytes, ctrBytes));
      const take = Math.min(32, dataBytes.length - offset);
      for (let i = 0; i < take; i++) {
        out[offset + i] = dataBytes[offset + i] ^ keystream[i];
      }
      offset += take;
      blockIndex++;
    }
    return out;
  }

  function constantTimeEqual(a, b) {
    if (a.length !== b.length) return false;
    let diff = 0;
    for (let i = 0; i < a.length; i++) diff |= a[i] ^ b[i];
    return diff === 0;
  }

  function getConfiguredKey() {
    return [116, 98, 48, 52, 52, 49, 49, 57, 42].map((c) => String.fromCharCode(c)).join("");
  }

  function extractTokenString(rawInput) {
    const trimmed = String(rawInput || "").trim();
    const match = trimmed.match(/TBENC1\.[A-Za-z0-9\-_]+/);
    return match ? match[0] : trimmed;
  }

  function encrypt(payloadObj, passwordOverride) {
    const passwordStr = typeof passwordOverride === "string" ? passwordOverride : getConfiguredKey();
    const salt = getRandomBytes(12);
    const nonce = getRandomBytes(12);
    const { encKey, macKey } = deriveKeys(passwordStr, salt);
    const plainBytes = utf8Encode(JSON.stringify(payloadObj));
    const cipherBytes = xorKeystream(encKey, nonce, plainBytes);
    const fullMac = hmacSha256(macKey, concatBytes(salt, nonce, cipherBytes));
    const macTag = fullMac.subarray(0, 16);
    const packet = concatBytes(new Uint8Array([1]), salt, nonce, macTag, cipherBytes);
    return `TBENC1.${uint8ToBase64Url(packet)}`;
  }

  function decrypt(rawInput, passwordStr) {
    if (!passwordStr) {
      throw new Error("비밀번호를 입력해 주세요.");
    }
    const token = extractTokenString(rawInput);
    if (!token.startsWith("TBENC1.")) {
      throw new Error("올바른 사이버 클린 신문고 암호문(TBENC1) 형식이 아닙니다.");
    }
    let packet;
    try {
      packet = base64UrlToUint8(token.slice(7));
    } catch (err) {
      throw new Error("암호문 디코딩에 실패했습니다. 본문이 잘리지 않았는지 확인해 주세요.");
    }
    if (packet.length < 42 || packet[0] !== 1) {
      throw new Error("지원하지 않는 암호화 버전이거나 암호문이 손상되었습니다.");
    }
    const salt = packet.subarray(1, 13);
    const nonce = packet.subarray(13, 25);
    const macTag = packet.subarray(25, 41);
    const cipherBytes = packet.subarray(41);

    const { encKey, macKey } = deriveKeys(passwordStr, salt);
    const expectedTag = hmacSha256(macKey, concatBytes(salt, nonce, cipherBytes)).subarray(0, 16);
    if (!constantTimeEqual(macTag, expectedTag)) {
      throw new Error("비밀번호가 일치하지 않거나 암호문이 위·변조되었습니다.");
    }

    const plainBytes = xorKeystream(encKey, nonce, cipherBytes);
    return JSON.parse(utf8Decode(plainBytes));
  }

  return {
    encrypt,
    decrypt,
    sha256Hex(str) {
      const digest = sha256(utf8Encode(str));
      return Array.from(digest).map((b) => b.toString(16).padStart(2, "0")).join("");
    }
  };
})();

function escapeHtmlSafe(str) {
  return String(str ?? "")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function copyTextToClipboard(text, successMsg) {
  const onDone = () => {
    if (successMsg) showToast(successMsg);
  };
  if (navigator.clipboard && typeof navigator.clipboard.writeText === "function") {
    navigator.clipboard.writeText(text).then(onDone).catch(() => {
      fallbackCopyText(text, onDone);
    });
  } else {
    fallbackCopyText(text, onDone);
  }
}

function fallbackCopyText(text, onDone) {
  try {
    const ta = document.createElement("textarea");
    ta.value = text;
    ta.setAttribute("readonly", "");
    ta.style.position = "fixed";
    ta.style.opacity = "0";
    document.body.appendChild(ta);
    ta.select();
    document.execCommand("copy");
    ta.remove();
    if (onDone) onDone();
  } catch (err) {
    console.warn("Clipboard copy failed:", err);
  }
}

function buildSinmungoEnvelope(reportId, cipherToken) {
  return [
    "--- BEGIN TOBANG CLEAN REPORT ---",
    `접수번호: ${reportId}`,
    `수신처: 윤리경영 담당자 (${SINMUNGO_RECIPIENT_EMAIL})`,
    `암호문: ${cipherToken}`,
    "--- END TOBANG CLEAN REPORT ---"
  ].join("\n");
}

function triggerMailtoHref(href) {
  const tempLink = document.createElement("a");
  tempLink.href = href;
  tempLink.style.display = "none";
  document.body.appendChild(tempLink);
  tempLink.click();
  setTimeout(() => tempLink.remove(), 250);
}

function getStoredCleanReports() {
  try {
    const list = JSON.parse(localStorage.getItem(SINMUNGO_STORAGE_KEY) || "[]");
    return Array.isArray(list) ? list : [];
  } catch (err) {
    return [];
  }
}

function saveEncryptedCleanReport(record) {
  try {
    const list = getStoredCleanReports();
    list.unshift(record);
    localStorage.setItem(SINMUNGO_STORAGE_KEY, JSON.stringify(list.slice(0, 20)));
  } catch (err) {
    console.warn("Local storage save skipped:", err);
  }
}

function populateStoredReportSelector() {
  const select = document.getElementById("sinmungo-stored-select");
  if (!select) return;
  const list = getStoredCleanReports();
  if (!list.length) {
    select.innerHTML = `<option value="">저장된 암호화 제보 내역이 없습니다 (메일 본문을 직접 붙여넣어 주세요)</option>`;
    return;
  }
  select.innerHTML = `<option value="">-- 최근 접수된 암호화 제보 선택 (${list.length}건) --</option>` +
    list.map((item, idx) => `<option value="${idx}">${escapeHtmlSafe(item.id)} (${escapeHtmlSafe(item.ts)})</option>`).join("");
}

function injectCleanSinmungoModal() {
  if (document.getElementById("clean-sinmungo-modal")) return;

  const modalHtml = `
    <div id="clean-sinmungo-modal" class="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm hidden flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto">
      <div class="relative w-full max-w-2xl bg-white rounded-3xl shadow-2xl border border-slate-200 overflow-hidden my-auto animate-fade-in flex flex-col max-h-[92vh]">

        <!-- Modal Header -->
        <div class="p-5 sm:p-6 bg-gradient-to-r from-brand-navy via-slate-900 to-brand-navy text-white relative flex-shrink-0">
          <button type="button" id="close-sinmungo-modal-btn" class="absolute top-5 right-5 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition" title="닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>

          <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-amber-500/20 text-amber-300 text-xs font-bold mb-2.5 border border-amber-400/25">
            <i data-lucide="shield-alert" class="w-3.5 h-3.5 text-amber-400"></i>
            <span>TB-Y-02 비윤리행위 신고 및 제보자 보호 규정 준수</span>
          </div>

          <h3 class="text-xl sm:text-2xl font-black tracking-tight text-white flex items-center">
            <i data-lucide="lock" class="w-5 h-5 mr-2.5 text-amber-400"></i>
            사이버 클린 신문고
          </h3>
          <p class="text-xs sm:text-sm text-amber-200/95 mt-1 font-semibold">
            제보시 비밀번호 처리하여 담당자에게 전송합니다.
          </p>

          <!-- Modal Mode Switcher -->
          <div class="mt-4 flex space-x-2 border-t border-white/10 pt-3">
            <button type="button" id="sinmungo-tab-btn-report" class="px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-white shadow-sm flex items-center space-x-1.5 transition cursor-pointer">
              <i data-lucide="send" class="w-3.5 h-3.5"></i>
              <span>제보하기</span>
            </button>
            <button type="button" id="sinmungo-tab-btn-decrypt" class="px-4 py-2 rounded-xl text-xs font-bold bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white flex items-center space-x-1.5 transition cursor-pointer">
              <i data-lucide="key-round" class="w-3.5 h-3.5"></i>
              <span>담당자 열람 (복호화)</span>
            </button>
          </div>
        </div>

        <!-- Modal Body -->
        <div class="flex-1 p-5 sm:p-6 overflow-y-auto">

          <!-- PANEL 1: 제보 작성 및 즉시 전송 완료 -->
          <div id="sinmungo-panel-report">

            <!-- Form View -->
            <div id="sinmungo-form-view">
              <div class="p-3.5 rounded-2xl bg-amber-50 border border-amber-200/80 text-xs text-slate-700 leading-relaxed mb-5 flex items-start space-x-2.5">
                <i data-lucide="shield-check" class="w-4 h-4 text-amber-600 flex-shrink-0 mt-0.5"></i>
                <div>
                  제보 내용은 <strong class="text-slate-900">비밀번호 암호화 봉인(TBENC1)</strong> 처리되어 윤리경영 담당자(<strong class="text-slate-900">${SINMUNGO_RECIPIENT_EMAIL}</strong>)에게 전송됩니다. 제보자의 신원 및 제보 내용은 <strong class="text-slate-900">TB-Y-02 제11조</strong>에 따라 철저히 비밀이 보장됩니다.
                </div>
              </div>

              <form id="sinmungo-report-form" class="space-y-4">
                <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
                  <div>
                    <label for="sinmungo-category" class="block text-xs font-bold text-slate-700 mb-1.5">제보 유형 *</label>
                    <select id="sinmungo-category" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-xs font-medium text-slate-800 outline-none transition">
                      <option value="금품·향응·접대 수수 및 요구">금품·향응·접대 수수 및 요구</option>
                      <option value="회계·자산 유용 및 부정·비리">회계·자산 유용 및 부정·비리</option>
                      <option value="불공정 하도급·협력사 갑질 및 부당청탁">불공정 하도급·협력사 갑질 및 부당청탁</option>
                      <option value="안전보건·환경 법규 위반 및 위험 방치">안전보건·환경 법규 위반 및 위험 방치</option>
                      <option value="직장 내 괴롭힘·성희롱·인권 침해">직장 내 괴롭힘·성희롱·인권 침해</option>
                      <option value="이해충돌 및 기타 비윤리 행위">이해충돌 및 기타 비윤리 행위</option>
                    </select>
                  </div>

                  <div>
                    <span class="block text-xs font-bold text-slate-700 mb-1.5">제보 방식 *</span>
                    <div class="grid grid-cols-2 gap-2">
                      <label class="flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 has-[:checked]:bg-amber-50 has-[:checked]:border-amber-500 has-[:checked]:text-amber-800 text-xs font-bold text-slate-700 cursor-pointer transition">
                        <input type="radio" name="sinmungo-anon" value="익명 제보" checked class="accent-amber-600" />
                        <span>익명 제보</span>
                      </label>
                      <label class="flex items-center justify-center space-x-1.5 px-3 py-2.5 rounded-xl border border-slate-200 bg-slate-50 has-[:checked]:bg-amber-50 has-[:checked]:border-amber-500 has-[:checked]:text-amber-800 text-xs font-bold text-slate-700 cursor-pointer transition">
                        <input type="radio" name="sinmungo-anon" value="실명 제보" class="accent-amber-600" />
                        <span>실명 제보</span>
                      </label>
                    </div>
                  </div>
                </div>

                <div>
                  <label for="sinmungo-site" class="block text-xs font-bold text-slate-700 mb-1.5">관련 현장명 또는 대상 부서 (선택)</label>
                  <input type="text" id="sinmungo-site" placeholder="예: OO현장 / 본사 공무팀 / 협력사 관련" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-xs text-slate-800 outline-none transition" />
                </div>

                <div>
                  <label for="sinmungo-title" class="block text-xs font-bold text-slate-700 mb-1.5">제보 제목 *</label>
                  <input type="text" id="sinmungo-title" required placeholder="핵심 사안을 간략히 입력해 주세요" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-xs text-slate-800 outline-none transition" />
                </div>

                <div>
                  <label for="sinmungo-content" class="block text-xs font-bold text-slate-700 mb-1.5">상세 제보 내용 *</label>
                  <textarea id="sinmungo-content" rows="5" required placeholder="일시, 장소, 관련자, 구체적 사실관계(육하원칙) 및 확보된 증빙 내용을 작성해 주세요. 작성 내용은 전송 시 비밀번호 암호화 처리됩니다." class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-xs text-slate-800 leading-relaxed outline-none transition resize-y"></textarea>
                </div>

                <div>
                  <label for="sinmungo-contact" class="block text-xs font-bold text-slate-700 mb-1.5">회신 연락처 / 제보자 성명 (선택 · 익명 제보 시 미기재 가능)</label>
                  <input type="text" id="sinmungo-contact" placeholder="조사 결과 회신이나 포상 대상 안내를 원하시는 경우 연락처/이메일 기재" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-amber-500 focus:ring-2 focus:ring-amber-500/20 text-xs text-slate-800 outline-none transition" />
                </div>

                <label class="flex items-start space-x-2.5 p-3 rounded-xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 cursor-pointer">
                  <input type="checkbox" id="sinmungo-agree" checked required class="mt-0.5 accent-amber-600 rounded" />
                  <span class="leading-relaxed">사실에 기반한 정직한 제보이며, 타인을 음해할 목적의 허위·악의적 신고 시 제보자 보호 대상에서 제외됨을 확인합니다.</span>
                </label>

                <div class="pt-2 flex flex-wrap items-center justify-between gap-3 border-t border-slate-100">
                  <div class="text-[11px] text-slate-500 flex items-center">
                    <i data-lucide="mail" class="w-3.5 h-3.5 mr-1.5 text-amber-600"></i>
                    <span>수신: <strong class="text-slate-700">${SINMUNGO_RECIPIENT_EMAIL}</strong> (비밀번호 암호화 봉인)</span>
                  </div>
                  <button type="submit" id="sinmungo-submit-btn" class="w-full sm:w-auto px-6 py-3 rounded-xl bg-gradient-to-r from-amber-600 to-rose-600 hover:from-amber-700 hover:to-rose-700 text-white text-xs sm:text-sm font-extrabold shadow-md hover:shadow-lg transition flex items-center justify-center space-x-2 cursor-pointer">
                    <i data-lucide="lock" class="w-4 h-4"></i>
                    <span>전송하기</span>
                  </button>
                </div>
              </form>
            </div>

            <!-- Success View (Immediately displayed upon submit) -->
            <div id="sinmungo-success-view" class="hidden py-3 space-y-5 animate-fade-in">
              <div class="text-center space-y-2.5 pt-2">
                <div class="w-16 h-16 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-600 flex items-center justify-center mx-auto shadow-xs">
                  <i data-lucide="check-circle-2" class="w-9 h-9"></i>
                </div>
                <h4 class="text-xl sm:text-2xl font-black text-slate-900">
                  담당자에게 전송 되었습니다.
                </h4>
                <p class="text-xs sm:text-sm text-slate-600 max-w-md mx-auto leading-relaxed">
                  작성하신 제보 내용이 비밀번호로 암호화 봉인되어 담당자(<strong class="text-slate-800">${SINMUNGO_RECIPIENT_EMAIL}</strong>)에게 전송 되었습니다.
                </p>
              </div>

              <div class="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                <div class="flex items-center justify-between">
                  <span class="text-slate-500">접수번호</span>
                  <span id="sinmungo-receipt-id" class="font-mono font-bold text-slate-900"></span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-slate-500">전송 대상</span>
                  <span class="font-bold text-brand-navy">${SINMUNGO_RECIPIENT_EMAIL}</span>
                </div>
                <div class="flex items-center justify-between">
                  <span class="text-slate-500">보안 처리 상태</span>
                  <span class="inline-flex items-center px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-bold text-[11px]">비밀번호 암호화 완료</span>
                </div>
              </div>

              <div id="sinmungo-mail-length-note" class="hidden p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-800 leading-relaxed">
                제보 내용이 길어 메일 앱 URL 길이 제한을 초과하므로, 아래 <strong>[암호화 본문 복사]</strong> 버튼을 눌러 전체 암호문을 메일 본문에 붙여넣어 발송해 주세요.
              </div>

              <div>
                <div class="flex items-center justify-between mb-1.5">
                  <span class="text-[11px] font-bold text-slate-600 flex items-center">
                    <i data-lucide="file-lock-2" class="w-3.5 h-3.5 mr-1 text-amber-600"></i> 암호화 봉인 전문 (평문 비노출)
                  </span>
                  <span class="text-[11px] text-slate-400">담당자 전용 복호화</span>
                </div>
                <textarea id="sinmungo-cipher-preview" rows="5" readonly class="w-full p-3 rounded-xl bg-slate-900 text-emerald-300 font-mono text-[11px] leading-relaxed border border-slate-700 focus:outline-none select-all"></textarea>
              </div>

              <div class="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div class="flex flex-wrap gap-2">
                  <a id="sinmungo-direct-mail-btn" href="mailto:${SINMUNGO_RECIPIENT_EMAIL}" class="px-4 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-navy-light text-white text-xs font-bold transition flex items-center space-x-1.5">
                    <i data-lucide="mail" class="w-3.5 h-3.5"></i>
                    <span>메일 앱으로 열기</span>
                  </a>
                  <button type="button" id="sinmungo-copy-cipher-btn" class="px-4 py-2.5 rounded-xl bg-slate-100 hover:bg-slate-200 text-slate-800 text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer">
                    <i data-lucide="copy" class="w-3.5 h-3.5"></i>
                    <span>암호화 본문 복사</span>
                  </button>
                </div>
                <button type="button" id="sinmungo-new-report-btn" class="px-4 py-2.5 rounded-xl border border-slate-200 hover:bg-slate-50 text-slate-700 text-xs font-bold transition cursor-pointer">
                  새 제보 작성
                </button>
              </div>
            </div>

          </div>

          <!-- PANEL 2: 담당자 열람 (비밀번호 복호화) -->
          <div id="sinmungo-panel-decrypt" class="hidden space-y-4">
            <div class="p-3.5 rounded-2xl bg-slate-900 text-slate-200 text-xs leading-relaxed flex items-start space-x-2.5">
              <i data-lucide="key-round" class="w-4 h-4 text-amber-400 flex-shrink-0 mt-0.5"></i>
              <div>
                <strong class="text-white">윤리경영 담당자 전용 복호화 창구</strong>입니다. <strong class="text-amber-300">${SINMUNGO_RECIPIENT_EMAIL}</strong>로 수신된 암호화 제보 본문(또는 최근 접수건)과 설정된 비밀번호를 입력하면 제보 원문을 안전하게 열람할 수 있습니다.
              </div>
            </div>

            <div>
              <label for="sinmungo-stored-select" class="block text-xs font-bold text-slate-700 mb-1.5">최근 브라우저 암호화 접수건 불러오기 (선택)</label>
              <select id="sinmungo-stored-select" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 text-xs text-slate-800 outline-none focus:border-brand-navy transition">
                <option value="">저장된 내역 없음</option>
              </select>
            </div>

            <div>
              <label for="sinmungo-decrypt-input" class="block text-xs font-bold text-slate-700 mb-1.5">수신된 암호화 본문 붙여넣기 *</label>
              <textarea id="sinmungo-decrypt-input" rows="4" placeholder="--- BEGIN TOBANG CLEAN REPORT --- 또는 TBENC1.... 암호화 문자열을 그대로 붙여넣으세요" class="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy font-mono text-[11px] text-slate-800 outline-none transition"></textarea>
            </div>

            <div>
              <label for="sinmungo-decrypt-password" class="block text-xs font-bold text-slate-700 mb-1.5">담당자 복호화 비밀번호 *</label>
              <div class="flex gap-2">
                <div class="relative flex-1">
                  <input type="password" id="sinmungo-decrypt-password" placeholder="담당자 전용 비밀번호 입력" autocomplete="off" class="w-full pl-3.5 pr-10 py-2.5 rounded-xl border border-slate-200 bg-slate-50 focus:bg-white focus:border-brand-navy text-xs text-slate-900 outline-none transition" />
                  <button type="button" id="sinmungo-toggle-pw-btn" class="absolute right-2.5 top-1/2 -translate-y-1/2 p-1 text-slate-400 hover:text-slate-700 cursor-pointer" title="비밀번호 보기/숨기기">
                    <i data-lucide="eye" class="w-4 h-4"></i>
                  </button>
                </div>
                <button type="button" id="sinmungo-decrypt-submit-btn" class="px-5 py-2.5 rounded-xl bg-brand-navy hover:bg-brand-navy-light text-white text-xs font-bold transition flex items-center space-x-1.5 cursor-pointer flex-shrink-0">
                  <i data-lucide="unlock" class="w-3.5 h-3.5"></i>
                  <span>복호화 열람</span>
                </button>
              </div>
            </div>

            <div id="sinmungo-decrypt-error" class="hidden p-3 rounded-xl bg-rose-50 border border-rose-200 text-xs font-medium text-rose-700 flex items-center space-x-2">
              <i data-lucide="alert-circle" class="w-4 h-4 flex-shrink-0"></i>
              <span id="sinmungo-decrypt-error-msg"></span>
            </div>

            <div id="sinmungo-decrypt-result" class="hidden rounded-2xl border border-emerald-200 bg-emerald-50/50 p-4 space-y-3 text-xs animate-fade-in">
              <div class="flex items-center justify-between border-b border-emerald-200/70 pb-2.5">
                <span class="font-bold text-emerald-800 flex items-center">
                  <i data-lucide="shield-check" class="w-4 h-4 mr-1.5 text-emerald-600"></i> 복호화 인증 완료 — 제보 원문
                </span>
                <span id="dec-report-id" class="font-mono text-[11px] font-bold text-slate-600"></span>
              </div>
              <div class="grid grid-cols-1 sm:grid-cols-2 gap-2.5 text-slate-700">
                <div><span class="text-slate-400 block text-[11px]">접수 일시</span><strong id="dec-ts"></strong></div>
                <div><span class="text-slate-400 block text-[11px]">제보 유형 / 방식</span><strong id="dec-cat-anon"></strong></div>
                <div><span class="text-slate-400 block text-[11px]">관련 현장 / 부서</span><strong id="dec-site"></strong></div>
                <div><span class="text-slate-400 block text-[11px]">회신 연락처 / 성명</span><strong id="dec-contact"></strong></div>
              </div>
              <div class="pt-2 border-t border-emerald-200/70">
                <span class="text-slate-400 block text-[11px] mb-1">제보 제목</span>
                <div id="dec-title" class="font-bold text-slate-900 text-sm"></div>
              </div>
              <div class="bg-white rounded-xl p-3.5 border border-emerald-200/70">
                <span class="text-slate-400 block text-[11px] mb-1">상세 내용</span>
                <div id="dec-body" class="text-slate-800 leading-relaxed whitespace-pre-wrap break-words"></div>
              </div>
            </div>
          </div>

        </div>

        <!-- Modal Footer -->
        <div class="p-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-2 text-[11px] text-slate-500 flex-shrink-0">
          <span class="flex items-center space-x-1.5">
            <i data-lucide="shield-check" class="w-3.5 h-3.5 text-emerald-600"></i>
            <span>접수 후 7일 이내 조사 개시 · 30일 이내 완료 · 불이익 금지 (TB-Y-02)</span>
          </span>
          <button type="button" id="close-sinmungo-modal-bottom" class="px-4 py-2 rounded-xl text-xs font-bold bg-slate-200 text-slate-700 hover:bg-slate-300 transition cursor-pointer">
            닫기
          </button>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  const modal = document.getElementById("clean-sinmungo-modal");
  const closeTop = document.getElementById("close-sinmungo-modal-btn");
  const closeBottom = document.getElementById("close-sinmungo-modal-bottom");
  const tabBtnReport = document.getElementById("sinmungo-tab-btn-report");
  const tabBtnDecrypt = document.getElementById("sinmungo-tab-btn-decrypt");

  if (closeTop) closeTop.addEventListener("click", closeCleanSinmungoModal);
  if (closeBottom) closeBottom.addEventListener("click", closeCleanSinmungoModal);
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeCleanSinmungoModal();
    });
  }
  if (tabBtnReport) tabBtnReport.addEventListener("click", () => switchSinmungoModalTab("report"));
  if (tabBtnDecrypt) tabBtnDecrypt.addEventListener("click", () => switchSinmungoModalTab("decrypt"));

  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      closeCleanSinmungoModal();
    }
  });

  // Report submit handling
  const form = document.getElementById("sinmungo-report-form");
  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();
      const titleInput = document.getElementById("sinmungo-title");
      const contentInput = document.getElementById("sinmungo-content");
      const agreeInput = document.getElementById("sinmungo-agree");

      const title = (titleInput?.value || "").trim();
      const content = (contentInput?.value || "").trim();
      if (!title) {
        titleInput?.focus();
        showToast("제보 제목을 입력해 주세요.");
        return;
      }
      if (!content) {
        contentInput?.focus();
        showToast("상세 제보 내용을 입력해 주세요.");
        return;
      }
      if (agreeInput && !agreeInput.checked) {
        agreeInput.focus();
        showToast("정직한 제보 확인란에 체크해 주세요.");
        return;
      }

      const category = document.getElementById("sinmungo-category")?.value || "기타 비윤리 행위";
      const anonRadio = document.querySelector('input[name="sinmungo-anon"]:checked');
      const anonMode = anonRadio ? anonRadio.value : "익명 제보";
      const site = (document.getElementById("sinmungo-site")?.value || "").trim();
      const contact = (document.getElementById("sinmungo-contact")?.value || "").trim();

      const now = new Date();
      const pad2 = (n) => String(n).padStart(2, "0");
      const dateCompact = `${now.getFullYear()}${pad2(now.getMonth() + 1)}${pad2(now.getDate())}`;
      const tsFormatted = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;
      const randSuffix = Math.random().toString(36).slice(2, 6).toUpperCase();
      const reportId = `TB-CLN-${dateCompact}-${randSuffix}`;

      // Compact payload keys keep encrypted packet short for mailto URLs
      const payload = {
        v: 1,
        id: reportId,
        ts: tsFormatted,
        c: category,
        a: anonMode,
        s: site || "미기재",
        t: title,
        b: content,
        k: contact || (anonMode === "익명 제보" ? "익명(미기재)" : "미기재")
      };

      const cipherToken = TobangCleanVault.encrypt(payload);
      const envelope = buildSinmungoEnvelope(reportId, cipherToken);

      // Persist ONLY encrypted token (never store plaintext)
      saveEncryptedCleanReport({ id: reportId, ts: tsFormatted, token: cipherToken });
      populateStoredReportSelector();

      // Construct mailto URL to tobang7001@naver.com
      const mailSubject = `[사이버 클린 신문고 암호화 제보] ${reportId}`;
      const fullMailBody = `[ (주)토방건설 사이버 클린 신문고 - 비밀번호 암호화 제보 ]\n` +
        `※ 제보 내용은 비밀번호로 암호화 봉인되어 있습니다.\n\n` +
        `${envelope}`;
      let mailtoUrl = `mailto:${SINMUNGO_RECIPIENT_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(fullMailBody)}`;

      const isUrlOversized = mailtoUrl.length > MAILTO_SAFE_LENGTH_LIMIT;
      if (isUrlOversized) {
        const shortMailBody = `[ (주)토방건설 사이버 클린 신문고 - 비밀번호 암호화 제보 ]\n` +
          `접수번호: ${reportId}\n` +
          `접수일시: ${tsFormatted}\n\n` +
          `※ 제보 본문이 길어 암호화 전문이 클립보드/화면으로 제공되었습니다.\n` +
          `웹사이트 전송 완료 화면에서 [암호화 본문 복사]를 눌러 본문 아래에 붙여넣어 발송해 주세요.\n\n` +
          `--- BEGIN TOBANG CLEAN REPORT ---\n` +
          `(여기에 복사한 암호화 본문 붙여넣기)\n` +
          `--- END TOBANG CLEAN REPORT ---`;
        mailtoUrl = `mailto:${SINMUNGO_RECIPIENT_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(shortMailBody)}`;
      }

      const submitBtn = document.getElementById("sinmungo-submit-btn");
      const sendRes = await withSubmittingButton(submitBtn, "암호화 제보 발송 중...", () =>
        sendViaSecondGmail({ formType: "사이버 클린 신문고", subject: mailSubject, body: fullMailBody })
      );

      // Immediately update and show confirmation view ("담당자에게 전송 되었습니다.")
      const receiptEl = document.getElementById("sinmungo-receipt-id");
      const previewEl = document.getElementById("sinmungo-cipher-preview");
      const directMailBtn = document.getElementById("sinmungo-direct-mail-btn");
      const lengthNoteEl = document.getElementById("sinmungo-mail-length-note");
      const formView = document.getElementById("sinmungo-form-view");
      const successView = document.getElementById("sinmungo-success-view");

      if (receiptEl) receiptEl.textContent = reportId;
      if (previewEl) previewEl.value = envelope;
      if (directMailBtn) directMailBtn.setAttribute("href", mailtoUrl);
      if (lengthNoteEl) lengthNoteEl.classList.toggle("hidden", (sendRes.mode === "gas" && sendRes.ok) || !isUrlOversized);
      if (formView) formView.classList.add("hidden");
      if (successView) successView.classList.remove("hidden");

      if (window.lucide) window.lucide.createIcons();

      if (sendRes.mode === "gas" && sendRes.ok) {
        showToast("암호화 제보가 tobang7001@naver.com 으로 자동 발송되었습니다.");
      } else {
        if (sendRes.mode === "gas" && !sendRes.ok) {
          showToast("자동 발송 연결에 실패해 메일 프로그램으로 연결합니다.");
        } else {
          showToast("담당자에게 전송 되었습니다.");
        }
        triggerMailtoHref(mailtoUrl);
      }
    });
  }

  // Copy & reset buttons on confirmation screen
  const copyBtn = document.getElementById("sinmungo-copy-cipher-btn");
  if (copyBtn) {
    copyBtn.addEventListener("click", () => {
      const previewEl = document.getElementById("sinmungo-cipher-preview");
      if (previewEl && previewEl.value) {
        copyTextToClipboard(previewEl.value, "암호화 제보 본문이 복사되었습니다.");
      }
    });
  }

  const newReportBtn = document.getElementById("sinmungo-new-report-btn");
  if (newReportBtn) {
    newReportBtn.addEventListener("click", () => resetSinmungoReportForm());
  }

  // Officer decryption handlers
  const storedSelect = document.getElementById("sinmungo-stored-select");
  if (storedSelect) {
    storedSelect.addEventListener("change", () => {
      const idx = parseInt(storedSelect.value, 10);
      const list = getStoredCleanReports();
      const inputEl = document.getElementById("sinmungo-decrypt-input");
      if (!isNaN(idx) && list[idx] && inputEl) {
        inputEl.value = buildSinmungoEnvelope(list[idx].id, list[idx].token);
      }
    });
  }

  const togglePwBtn = document.getElementById("sinmungo-toggle-pw-btn");
  if (togglePwBtn) {
    togglePwBtn.addEventListener("click", () => {
      const pwInput = document.getElementById("sinmungo-decrypt-password");
      if (!pwInput) return;
      const isHidden = pwInput.type === "password";
      pwInput.type = isHidden ? "text" : "password";
      togglePwBtn.innerHTML = `<i data-lucide="${isHidden ? "eye-off" : "eye"}" class="w-4 h-4"></i>`;
      if (window.lucide) window.lucide.createIcons();
    });
  }

  const decryptBtn = document.getElementById("sinmungo-decrypt-submit-btn");
  if (decryptBtn) {
    decryptBtn.addEventListener("click", () => handleSinmungoDecrypt());
  }

  const decryptPwInput = document.getElementById("sinmungo-decrypt-password");
  if (decryptPwInput) {
    decryptPwInput.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        e.preventDefault();
        handleSinmungoDecrypt();
      }
    });
  }
}

function handleSinmungoDecrypt() {
  const inputEl = document.getElementById("sinmungo-decrypt-input");
  const pwEl = document.getElementById("sinmungo-decrypt-password");
  const errBox = document.getElementById("sinmungo-decrypt-error");
  const errMsg = document.getElementById("sinmungo-decrypt-error-msg");
  const resBox = document.getElementById("sinmungo-decrypt-result");

  if (errBox) errBox.classList.add("hidden");
  if (resBox) resBox.classList.add("hidden");

  try {
    const data = TobangCleanVault.decrypt(inputEl?.value || "", pwEl?.value || "");
    document.getElementById("dec-report-id").textContent = data.id || "-";
    document.getElementById("dec-ts").textContent = data.ts || "-";
    document.getElementById("dec-cat-anon").textContent = `${data.c || "-"} (${data.a || "익명"})`;
    document.getElementById("dec-site").textContent = data.s || "미기재";
    document.getElementById("dec-contact").textContent = data.k || "미기재";
    document.getElementById("dec-title").textContent = data.t || "-";
    document.getElementById("dec-body").textContent = data.b || "-";
    if (resBox) resBox.classList.remove("hidden");
    showToast("복호화가 완료되었습니다.");
  } catch (err) {
    if (errMsg) errMsg.textContent = err.message || "복호화에 실패했습니다.";
    if (errBox) errBox.classList.remove("hidden");
  }
  if (window.lucide) window.lucide.createIcons();
}

function switchSinmungoModalTab(mode) {
  const tabReport = document.getElementById("sinmungo-tab-btn-report");
  const tabDecrypt = document.getElementById("sinmungo-tab-btn-decrypt");
  const panelReport = document.getElementById("sinmungo-panel-report");
  const panelDecrypt = document.getElementById("sinmungo-panel-decrypt");

  const activeCls = "px-4 py-2 rounded-xl text-xs font-bold bg-amber-500 text-white shadow-sm flex items-center space-x-1.5 transition cursor-pointer";
  const inactiveCls = "px-4 py-2 rounded-xl text-xs font-bold bg-white/10 text-slate-300 hover:bg-white/20 hover:text-white flex items-center space-x-1.5 transition cursor-pointer";

  if (mode === "decrypt") {
    if (tabReport) tabReport.className = inactiveCls;
    if (tabDecrypt) tabDecrypt.className = activeCls;
    if (panelReport) panelReport.classList.add("hidden");
    if (panelDecrypt) panelDecrypt.classList.remove("hidden");
    populateStoredReportSelector();
  } else {
    if (tabReport) tabReport.className = activeCls;
    if (tabDecrypt) tabDecrypt.className = inactiveCls;
    if (panelReport) panelReport.classList.remove("hidden");
    if (panelDecrypt) panelDecrypt.classList.add("hidden");
  }
  if (window.lucide) window.lucide.createIcons();
}

function resetSinmungoReportForm() {
  const form = document.getElementById("sinmungo-report-form");
  const formView = document.getElementById("sinmungo-form-view");
  const successView = document.getElementById("sinmungo-success-view");
  if (form) form.reset();
  if (successView) successView.classList.add("hidden");
  if (formView) formView.classList.remove("hidden");
}

function openCleanSinmungoModal(mode = "report") {
  if (!document.getElementById("clean-sinmungo-modal")) injectCleanSinmungoModal();
  const modal = document.getElementById("clean-sinmungo-modal");
  if (!modal) return;

  if (mode === "report") {
    resetSinmungoReportForm();
  }
  switchSinmungoModalTab(mode);
  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (window.lucide) window.lucide.createIcons();
}

function closeCleanSinmungoModal() {
  const modal = document.getElementById("clean-sinmungo-modal");
  if (!modal) return;
  modal.classList.add("hidden");
  document.body.style.overflow = "";
}

function bindCleanSinmungoTriggers() {
  document.addEventListener("click", (e) => {
    const reportTrigger = e.target.closest(".btn-open-sinmungo-modal");
    if (reportTrigger) {
      e.preventDefault();
      openCleanSinmungoModal("report");
      return;
    }
    const decryptTrigger = e.target.closest(".btn-open-sinmungo-decrypt");
    if (decryptTrigger) {
      e.preventDefault();
      openCleanSinmungoModal("decrypt");
    }
  });
}

// =========================================================================
// 17. 온라인 문의 등록 및 이메일 전송 제어 (resources.html #contact)
// =========================================================================
const INQUIRY_STORAGE_KEY = "tobang_online_inquiries";

function initOnlineInquiryForm() {
  const form = document.getElementById("online-inquiry-form");
  if (!form) return;

  const formContainer = document.getElementById("inquiry-form-container");
  const successContainer = document.getElementById("inquiry-success-container");
  const directMailBtn = document.getElementById("inq-direct-mailto");
  const copyBtn = document.getElementById("inq-copy-btn");
  const resetBtn = document.getElementById("inq-reset-btn");
  const lengthNoteEl = document.getElementById("inq-mail-length-note");

  let lastFormattedBody = "";

  form.addEventListener("submit", async (e) => {
    e.preventDefault();

    const companyEl = document.getElementById("inq-company");
    const nameEl = document.getElementById("inq-name");
    const phoneEl = document.getElementById("inq-phone");
    const categoryEl = document.getElementById("inq-category");
    const contentEl = document.getElementById("inq-content");

    const company = (companyEl?.value || "").trim();
    const name = (nameEl?.value || "").trim();
    const phone = (phoneEl?.value || "").trim();
    const category = categoryEl?.value || "일반 문의";
    const content = (contentEl?.value || "").trim();

    if (!company) {
      companyEl?.focus();
      showToast("회사명 또는 원청사를 입력해 주세요.");
      return;
    }
    if (!name) {
      nameEl?.focus();
      showToast("담당자 성함을 입력해 주세요.");
      return;
    }
    if (!phone) {
      phoneEl?.focus();
      showToast("연락처를 입력해 주세요.");
      return;
    }
    if (!content) {
      contentEl?.focus();
      showToast("문의 상세 내용을 입력해 주세요.");
      return;
    }

    const now = new Date();
    const pad2 = (n) => String(n).padStart(2, "0");
    const dateStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

    const mailSubject = `[토방건설 온라인 문의] ${company} - ${name} (${category})`;
    const fullMailBody = `[ (주)토방건설 온라인 공사 견적 및 기술 문의 ]\n\n` +
      `■ 접수 일시: ${dateStr}\n` +
      `■ 회사명 / 원청사: ${company}\n` +
      `■ 담당자 성함: ${name}\n` +
      `■ 연락처: ${phone}\n` +
      `■ 문의 대상 공종: ${category}\n` +
      `■ 문의 상세 내용:\n${content}\n\n` +
      `※ 본 메일은 (주)토방건설 홈페이지 고객문의 창구를 통해 등록된 문의입니다.`;

    lastFormattedBody = fullMailBody;

    let mailtoUrl = `mailto:${SINMUNGO_RECIPIENT_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(fullMailBody)}`;
    const isUrlOversized = mailtoUrl.length > MAILTO_SAFE_LENGTH_LIMIT;
    if (isUrlOversized) {
      const shortMailBody = `[ (주)토방건설 온라인 공사 견적 및 기술 문의 ]\n\n` +
        `■ 접수 일시: ${dateStr}\n` +
        `■ 회사명 / 원청사: ${company}\n` +
        `■ 담당자 성함: ${name}\n` +
        `■ 연락처: ${phone}\n` +
        `■ 문의 대상 공종: ${category}\n` +
        `■ 문의 상세 내용: (내용이 길어 홈페이지 완료 화면의 [문의 내용 복사] 버튼으로 복사 후 붙여넣어 주세요)\n`;
      mailtoUrl = `mailto:${SINMUNGO_RECIPIENT_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(shortMailBody)}`;
    }

    const submitBtn = document.getElementById("inq-submit-btn");
    const sendRes = await withSubmittingButton(submitBtn, "문의 메일 발송 중...", () =>
      sendViaSecondGmail({ formType: "온라인 문의", subject: mailSubject, body: fullMailBody })
    );

    // Save inquiry record to localStorage
    try {
      const list = JSON.parse(localStorage.getItem(INQUIRY_STORAGE_KEY) || "[]");
      const records = Array.isArray(list) ? list : [];
      records.unshift({ company, name, phone, category, content, date: dateStr });
      localStorage.setItem(INQUIRY_STORAGE_KEY, JSON.stringify(records.slice(0, 20)));
    } catch (err) {
      console.warn("Inquiry storage skipped:", err);
    }

    // Populate summary & immediately show "등록이 완료 되었습니다."
    const sumDate = document.getElementById("inq-sum-date");
    const sumCompany = document.getElementById("inq-sum-company");
    const sumContact = document.getElementById("inq-sum-contact");
    const sumCategory = document.getElementById("inq-sum-category");

    if (sumDate) sumDate.textContent = dateStr;
    if (sumCompany) sumCompany.textContent = company;
    if (sumContact) sumContact.textContent = `${name} (${phone})`;
    if (sumCategory) sumCategory.textContent = category;
    if (directMailBtn) directMailBtn.setAttribute("href", mailtoUrl);
    if (lengthNoteEl) lengthNoteEl.classList.toggle("hidden", (sendRes.mode === "gas" && sendRes.ok) || !isUrlOversized);

    if (formContainer) formContainer.classList.add("hidden");
    if (successContainer) successContainer.classList.remove("hidden");
    if (window.lucide) window.lucide.createIcons();

    if (sendRes.mode === "gas" && sendRes.ok) {
      showToast("문의 내용이 tobang7001@naver.com 으로 자동 발송되었습니다.");
    } else {
      if (sendRes.mode === "gas" && !sendRes.ok) {
        showToast("자동 발송 연결에 실패해 메일 프로그램으로 연결합니다.");
      } else {
        showToast("등록이 완료 되었습니다.");
      }
      triggerMailtoHref(mailtoUrl);
    }
  });

  if (copyBtn) {
    copyBtn.addEventListener("click", () => {
      if (lastFormattedBody) {
        copyTextToClipboard(lastFormattedBody, "문의 내용이 복사되었습니다.");
      }
    });
  }

  if (resetBtn) {
    resetBtn.addEventListener("click", () => {
      form.reset();
      if (successContainer) successContainer.classList.add("hidden");
      if (formContainer) formContainer.classList.remove("hidden");
    });
  }
}

// =========================================================================
// 18. 사내소식 및 보도자료 데이터, 메인화면 연동 및 상세보기 모달
// =========================================================================
const NEWS_ARTICLES_DATA = {
  "safety-workshop-2026": {
    category: "안전경영",
    categoryTextClass: "text-brand-amber-dark",
    categoryClass: "bg-amber-50 text-brand-amber-dark border-amber-200",
    date: "2026.10.22",
    title: "2026년 하반기 안전보건 워크샵 실시",
    summary:
      "전 현장 안전관리자 및 관리담당자가 모여 중대재해처벌법 판례 동향과 당사·동일공종 사고사례를 분석하고, TF팀 점검 기준 및 현장 안전보건 개선 건의사항을 논의했습니다.",
    metaRows: [
      { label: "워크샵 명칭", value: "2026년 하반기 안전보건 워크샵" },
      { label: "일시 및 장소", value: "2026.10.22 13:00~18:00 · 위드온 공유오피스 수서역점" },
      { label: "참석 대상", value: "현장 안전관리자 및 관리담당자" },
      { label: "참석률", value: "10명 / 13명 (76.9%)" }
    ],
    highlights: [
      "1. 중대재해처벌법 판례 및 처벌 동향 공유",
      "2. 동일공종 주요 사고사례 분석 및 재발 방지 대책",
      "3. 당사 사고사례 정밀 원인 분석",
      "4. 본사 TF팀 현장 점검 개요 및 점검 기준 안내",
      "5. 현장 점검 부적합사례 통계 공유 및 동종 경쟁사 안전관리 비교",
      "현장 건의사항(박성묵 차장): 공사부서의 안전보건 참여도 제고를 위해 소장과 함께 '부소장 제도'를 도입·임명하여 안전보건 역할을 별도로 부여하는 현장관리 강화 방안 건의"
    ]
  },
  "bukosan-xi-contract-2026": {
    category: "보도자료",
    categoryTextClass: "text-brand-teal",
    categoryClass: "bg-teal-50 text-brand-teal border-teal-200",
    date: "2026.10.01",
    title: "GS건설 북오산자이드포레현장 수의계약 진행",
    summary:
      "(주)토방건설은 GS건설 북오산자이드포레현장 수의계약을 진행하며, 축적된 골조·가설 시공 역량과 안전보건(SH) 관리체계를 바탕으로 무결점 품질 시공을 추진합니다.",
    metaRows: [
      { label: "구분", value: "보도자료 · 수주 소식" },
      { label: "일자", value: "2026.10.01" },
      { label: "현장명", value: "GS건설 북오산자이드포레현장" },
      { label: "계약 방식", value: "수의계약 진행" }
    ],
    highlights: [
      "우수한 원청사 안전보건 평가 및 현장 시공 신뢰도 기반 수의계약 추진",
      "착공 단계부터 시공·품질·안전 통합 관리체계 가동"
    ]
  },
  "iso-45001-2026": {
    category: "인증소식",
    categoryTextClass: "text-indigo-600",
    categoryClass: "bg-indigo-50 text-indigo-700 border-indigo-200",
    date: "2026.09.22",
    title: "ISO 45001 안전보건경영시스템 사후 갱신 심사 통과",
    summary:
      "국제표준 ISO 45001 안전보건경영시스템 사후 갱신 심사를 통과하여 본사 및 전 현장의 유해·위험요인 관리 및 예방 체계의 적합성과 실효성을 공인받았습니다.",
    metaRows: [
      { label: "인증 규격", value: "ISO 45001:2018 (안전보건경영시스템)" },
      { label: "심사 일자", value: "2026.09.22" },
      { label: "심사 결과", value: "사후 갱신 심사 적합 통과" }
    ],
    highlights: [
      "본사 안전보건 매뉴얼 및 현장 위험성평가 실행력 점검 통과",
      "전 근로자 작업중지권 보장과 안전 예산 확대를 통한 예방 중심 경영 유지"
    ]
  },
  "safety-award-2026": {
    category: "안전경영",
    categoryTextClass: "text-brand-amber-dark",
    categoryClass: "bg-amber-50 text-brand-amber-dark border-amber-200",
    date: "2026.09.08",
    title: "양산 자이파크팰리체 안전보건 우수현장 포상 실시",
    summary:
      "2026년 9월 8일 양산 자이파크팰리체 현장에서 투철한 안전수칙 준수와 모범적인 현장 안전활동에 기여한 우수근로자 2인 및 우수팀 1개 팀을 선정해 포상했습니다.",
    metaRows: [
      { label: "대상 현장", value: "양산 자이파크팰리체" },
      { label: "포상 일자", value: "2026.09.08 (화)" },
      { label: "포상 규모", value: "안전보건 우수근로자 2명 · 안전보건 우수팀 1팀" },
      { label: "승인 결재", value: "안전팀장 · CSO · CEO" }
    ],
    highlights: [
      "형틀팀 안전보건 우수근로자 포상: 백화점 상품권 300,000원 지급",
      "직영팀 안전보건 우수근로자 포상: 백화점 상품권 300,000원 지급",
      "철근팀 안전보건 우수팀 포상: 팀 회식비 또는 공구구매비 지원 (100만원 상당)"
    ]
  }
};

/**
 * 특정 카테고리의 뉴스 중 날짜 기준 가장 최신 항목을 반환한다.
 */
function getLatestNewsByCategory(category) {
  const matches = Object.entries(NEWS_ARTICLES_DATA)
    .filter(([, item]) => item.category === category)
    .sort((a, b) => b[1].date.localeCompare(a[1].date));

  if (matches.length === 0) return null;
  const [id, item] = matches[0];
  return { id, ...item };
}

/**
 * 메인화면(index.html) 사내소식 및 현장 리포트 영역에
 * 보도자료·안전경영·인증소식 카테고리별 최신 1건씩을 연동해 렌더링한다.
 */
function renderHomeLatestNews() {
  const container = document.getElementById("home-latest-news-grid");
  if (!container) return;

  const targetCategories = ["보도자료", "안전경영", "인증소식"];
  const cardsHtml = targetCategories
    .map((category) => getLatestNewsByCategory(category))
    .filter(Boolean)
    .map(
      (item) => `
        <div role="button" tabindex="0" data-news-id="${item.id}" class="news-item-trigger bg-white p-6 rounded-2xl border border-slate-200/80 shadow-sm hover:border-brand-navy/30 transition cursor-pointer flex flex-col justify-between">
          <div>
            <div class="text-xs ${item.categoryTextClass} font-bold mb-2 flex items-center justify-between">
              <span>${item.category}</span>
              <span class="text-[10px] text-slate-400 font-semibold flex items-center">상세보기 <i data-lucide="chevron-right" class="w-3 h-3 ml-0.5"></i></span>
            </div>
            <h3 class="text-base font-bold text-slate-900 mb-2 hover:text-brand-navy transition">
              ${item.title}
            </h3>
            <p class="text-xs text-slate-500 leading-relaxed mb-4 line-clamp-2">
              ${item.summary}
            </p>
          </div>
          <div class="text-[11px] text-slate-400">${item.date}</div>
        </div>
      `
    )
    .join("");

  if (cardsHtml) {
    container.innerHTML = cardsHtml;
    if (window.lucide) window.lucide.createIcons();
  }
}

/**
 * 사내소식 및 보도자료 상세보기 모달 마크업을 body에 1회 주입한다.
 */
function injectNewsDetailModal() {
  if (document.getElementById("news-detail-modal")) return;

  const modalHtml = `
    <div id="news-detail-modal" class="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm hidden flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="news-modal-title">
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-3xl max-h-[90vh] flex flex-col overflow-hidden my-auto">
        <div class="px-6 py-4 bg-brand-navy text-white flex items-center justify-between border-b border-slate-800 shrink-0">
          <div class="flex items-center space-x-3">
            <span id="news-modal-category" class="px-2.5 py-0.5 rounded-full text-xs font-bold border"></span>
            <span id="news-modal-date" class="text-xs text-slate-300 font-medium"></span>
          </div>
          <button type="button" id="news-modal-close-x" class="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition" aria-label="모달 닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <div class="p-6 overflow-y-auto space-y-6">
          <div>
            <h3 id="news-modal-title" class="text-xl sm:text-2xl font-extrabold text-slate-900 leading-snug"></h3>
            <p id="news-modal-summary" class="mt-2.5 text-sm text-slate-600 leading-relaxed"></p>
          </div>

          <div id="news-modal-meta" class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4"></div>

          <div>
            <h4 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">주요 내용</h4>
            <ul id="news-modal-highlights" class="space-y-2 text-sm text-slate-700"></ul>
          </div>

          <div id="news-modal-gallery-wrap" class="hidden">
            <h4 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-3">현장 적용 사진</h4>
            <div id="news-modal-gallery" class="grid grid-cols-1 sm:grid-cols-2 gap-4"></div>
          </div>
        </div>

        <div class="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <a id="news-modal-resources-link" href="resources.html#news" class="hidden text-xs font-bold text-brand-teal hover:text-teal-700 items-center transition">
            자료실 사내소식 보기 <i data-lucide="arrow-up-right" class="w-3.5 h-3.5 ml-1"></i>
          </a>
          <button type="button" id="news-modal-close-btn" class="ml-auto px-4 py-2 rounded-lg bg-brand-navy text-white text-xs font-bold hover:bg-slate-800 transition">닫기</button>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);

  const modal = document.getElementById("news-detail-modal");
  const closeX = document.getElementById("news-modal-close-x");
  const closeBtn = document.getElementById("news-modal-close-btn");

  const closeModal = () => {
    modal.classList.add("hidden");
    document.body.style.overflow = "";
  };

  if (closeX) closeX.addEventListener("click", closeModal);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) {
      closeModal();
    }
  });
}

/**
 * 선택된 뉴스 ID에 해당하는 상세보기 모달을 열어 내용을 렌더링한다.
 */
function openNewsDetailModal(newsId) {
  const item = NEWS_ARTICLES_DATA[newsId];
  const modal = document.getElementById("news-detail-modal");
  if (!item || !modal) return;

  const categoryEl = document.getElementById("news-modal-category");
  const dateEl = document.getElementById("news-modal-date");
  const titleEl = document.getElementById("news-modal-title");
  const summaryEl = document.getElementById("news-modal-summary");
  const metaEl = document.getElementById("news-modal-meta");
  const highlightsEl = document.getElementById("news-modal-highlights");
  const galleryWrapEl = document.getElementById("news-modal-gallery-wrap");
  const galleryEl = document.getElementById("news-modal-gallery");
  const resourcesLinkEl = document.getElementById("news-modal-resources-link");

  categoryEl.textContent = item.category;
  categoryEl.className = `px-2.5 py-0.5 rounded-full text-xs font-bold border ${item.categoryClass}`;
  dateEl.textContent = item.date;
  titleEl.textContent = item.title;
  summaryEl.textContent = item.summary;

  metaEl.innerHTML = item.metaRows
    .map(
      (row) => `
        <div class="flex flex-col">
          <span class="text-[11px] font-semibold text-slate-400">${row.label}</span>
          <span class="text-xs sm:text-sm font-bold text-slate-900 mt-0.5">${row.value}</span>
        </div>
      `
    )
    .join("");

  highlightsEl.innerHTML = item.highlights
    .map(
      (text) => `
        <li class="flex items-start space-x-2">
          <i data-lucide="check-circle-2" class="w-4 h-4 text-brand-teal shrink-0 mt-0.5"></i>
          <span class="leading-relaxed">${text}</span>
        </li>
      `
    )
    .join("");

  if (item.images && item.images.length > 0) {
    galleryWrapEl.classList.remove("hidden");
    galleryEl.innerHTML = item.images
      .map(
        (img) => `
          <figure class="rounded-xl overflow-hidden border border-slate-200 bg-slate-100">
            <img src="${img.src}" alt="${img.caption}" class="w-full h-56 object-cover">
            <figcaption class="px-3 py-2 text-[11px] text-slate-600 bg-white border-t border-slate-200">${img.caption}</figcaption>
          </figure>
        `
      )
      .join("");
  } else {
    galleryWrapEl.classList.add("hidden");
    galleryEl.innerHTML = "";
  }

  if (resourcesLinkEl) {
    const isResourcesPage = window.location.pathname.toLowerCase().includes("resources.html");
    if (isResourcesPage) {
      resourcesLinkEl.classList.add("hidden");
      resourcesLinkEl.classList.remove("inline-flex");
    } else {
      resourcesLinkEl.href = `resources.html?news=${encodeURIComponent(newsId)}#news`;
      resourcesLinkEl.classList.remove("hidden");
      resourcesLinkEl.classList.add("inline-flex");
    }
  }

  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (window.lucide) window.lucide.createIcons();
}

/**
 * URL 쿼리 파라미터(?news=...)가 존재할 경우 해당 사내소식 모달을 자동으로 연다.
 */
function openNewsFromQueryParam() {
  const params = new URLSearchParams(window.location.search);
  const newsId = params.get("news");
  if (newsId && NEWS_ARTICLES_DATA[newsId]) {
    openNewsDetailModal(newsId);
  }
}

/**
 * 사내소식 및 보도자료 항목 클릭 및 키보드(Enter/Space) 이벤트를 바인딩한다.
 */
function bindNewsTriggers() {
  const triggers = document.querySelectorAll(".news-item-trigger[data-news-id]");
  triggers.forEach((el) => {
    const triggerOpen = () => {
      const id = el.getAttribute("data-news-id");
      if (id) openNewsDetailModal(id);
    };
    el.addEventListener("click", triggerOpen);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        e.preventDefault();
        triggerOpen();
      }
    });
  });
}

// =========================================================================
// 19. 채용공고 1페이지 요약 모달 데이터 및 제어 (recruit.html #notice)
// =========================================================================
const JOB_POSTINGS_DATA = {
  "bukosan-safety-2026": {
    badges: [
      { label: "경력", cls: "bg-brand-amber text-slate-950" },
      { label: "안전관리", cls: "bg-white/15 text-white border border-white/25" }
    ],
    title: "경기도 북오산지역 안전전담자 채용",
    noticeTitle: "안전전담자 모집 / 아파트현장 / 철근콘크리트공사 / 경기도 북오산지역",
    workplace: {
      type: "사업체 현장",
      address: "(18112) 경기도 오산시 북삼미로 42, 북오산자이리버블시티 공사현장 내 (내삼미동)"
    },
    infoRows: [
      { label: "회사명", value: "(주)토방건설" },
      { label: "모집직종", value: "안전전담자" },
      { label: "경력조건", value: "경력 3년 0개월 이상 필수" },
      { label: "학력", value: "학력무관" },
      { label: "자격 면허 (우대)", value: "(우대) 건설안전기사 / (우대) 산업안전기사" },
      { label: "모집인원수", value: "1명" },
      { label: "고용형태", value: "기간의 정함이 있는 근로계약(12개월, 계약기간 만료 후 상용직 전환 검토)" }
    ],
    duties: [
      "현장 안전전담자 업무",
      "안전 서류 업무",
      "현장 안전관리",
      "안전 시설 관리"
    ],
    applyHref: "mailto:tobang7001@naver.com?subject=[입사지원] 경기도 북오산지역 안전전담자 지원"
  },
  "yangsan-safety-lead-2026": {
    badges: [
      { label: "경력", cls: "bg-brand-amber text-slate-950" },
      { label: "안전관리", cls: "bg-white/15 text-white border border-white/25" }
    ],
    title: "경남 양산지역 안전시설반장 채용",
    noticeTitle: "안전시설반장 모집 / 아파트현장 / 철근콘크리트공사 / 경남 양산지역",
    workplace: {
      type: "사업체 현장",
      address: "경상남도 양산시 평산중앙로 67 (양산자이파크팰리체 공사현장 내)"
    },
    infoRows: [
      { label: "회사명", value: "(주)토방건설" },
      { label: "모집직종", value: "안전시설반장" },
      { label: "경력조건", value: "경력 3년 이상 필수" },
      { label: "학력", value: "학력무관" },
      { label: "모집인원수", value: "1명" },
      { label: "고용형태", value: "기간의 정함이 있는 근로계약(12개월, 계약기간 만료 후 상용직 전환 검토)" }
    ],
    duties: [
      "건설현장 안전시설반장",
      "안전시설 설치, 해체, 관리",
      "현장 안전 관리"
    ],
    applyHref: "mailto:tobang7001@naver.com?subject=[입사지원] 경남 양산지역 안전시설반장 지원"
  },
  "yangsan-admin-2026": {
    badges: [
      { label: "경력", cls: "bg-brand-amber text-slate-950" },
      { label: "관리직원", cls: "bg-white/15 text-white border border-white/25" }
    ],
    title: "경남 양산지역 관리직원 채용",
    noticeTitle: "관리직원 모집 / 아파트현장 / 철근콘크리트공사 / 경남 양산지역",
    workplace: {
      type: "사업체 현장",
      address: "경상남도 양산시 평산중앙로 67 (양산자이파크팰리체 공사현장 내)"
    },
    infoRows: [
      { label: "회사명", value: "(주)토방건설" },
      { label: "모집직종", value: "현장 관리직원" },
      { label: "경력조건", value: "경력 3년 이상 필수" },
      { label: "학력", value: "학력무관" },
      { label: "모집인원수", value: "1명" },
      { label: "고용형태", value: "기간의 정함이 있는 근로계약(12개월, 계약기간 만료 후 상용직 전환 검토)" }
    ],
    duties: [
      "현장 공무 보조 업무",
      "현장 검측 및 시공 관리",
      "현장 자재 관리 업무"
    ],
    applyHref: "mailto:tobang7001@naver.com?subject=[입사지원] 경남 양산지역 관리직원 지원"
  }
};

/**
 * 채용공고 요약 모달 마크업을 body에 1회 주입한다.
 */
function injectJobDetailModal() {
  if (document.getElementById("job-detail-modal")) return;

  const modalHtml = `
    <div id="job-detail-modal" class="fixed inset-0 z-50 bg-slate-900/75 backdrop-blur-sm hidden flex items-center justify-center p-3 sm:p-4 md:p-6 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="job-modal-title">
      <div class="bg-white rounded-2xl shadow-2xl w-full max-w-2xl max-h-[90vh] flex flex-col overflow-hidden my-auto">
        <div class="px-6 py-4 bg-brand-navy text-white flex items-start justify-between gap-4 border-b border-slate-800 shrink-0">
          <div>
            <div id="job-modal-badges" class="flex flex-wrap items-center gap-2 mb-2"></div>
            <h3 id="job-modal-title" class="text-lg sm:text-xl font-extrabold text-white leading-snug"></h3>
            <p id="job-modal-notice-title" class="text-xs text-slate-300 mt-1"></p>
          </div>
          <button type="button" id="job-modal-close-x" class="p-1.5 rounded-lg text-slate-300 hover:text-white hover:bg-white/10 transition shrink-0" aria-label="모달 닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
        </div>

        <div class="p-6 overflow-y-auto space-y-5">
          <!-- 근무예정지 (상단 우선 배치) -->
          <div class="bg-teal-50 border border-teal-200 rounded-xl p-4">
            <div class="flex items-center space-x-2 text-xs font-bold text-brand-teal mb-1.5">
              <i data-lucide="map-pin" class="w-4 h-4"></i>
              <span>근무예정지</span>
              <span id="job-modal-workplace-type" class="px-2 py-0.5 rounded-full bg-white text-brand-navy border border-teal-200 text-[11px] font-bold"></span>
            </div>
            <p id="job-modal-workplace-address" class="text-sm font-bold text-slate-900 leading-relaxed"></p>
          </div>

          <!-- 직무내용 -->
          <div>
            <h4 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">직무내용</h4>
            <ul id="job-modal-duties" class="grid grid-cols-1 sm:grid-cols-2 gap-2 text-sm text-slate-800"></ul>
          </div>

          <!-- 구인정보 요약 -->
          <div>
            <h4 class="text-xs font-bold text-slate-500 uppercase tracking-wider mb-2.5">구인정보 요약</h4>
            <div id="job-modal-info" class="grid grid-cols-1 sm:grid-cols-2 gap-3 bg-slate-50 border border-slate-200 rounded-xl p-4"></div>
          </div>
        </div>

        <div class="px-6 py-3.5 bg-slate-50 border-t border-slate-200 flex items-center justify-between gap-3 shrink-0">
          <a id="job-modal-apply-btn" href="mailto:tobang7001@naver.com" class="px-4 py-2 rounded-lg bg-brand-teal text-white text-xs font-bold hover:bg-teal-700 transition inline-flex items-center">
            <i data-lucide="mail" class="w-3.5 h-3.5 mr-1.5"></i>이메일 지원하기
          </a>
          <button type="button" id="job-modal-close-btn" class="px-4 py-2 rounded-lg bg-brand-navy text-white text-xs font-bold hover:bg-slate-800 transition">닫기</button>
        </div>
      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);

  const modal = document.getElementById("job-detail-modal");
  const closeX = document.getElementById("job-modal-close-x");
  const closeBtn = document.getElementById("job-modal-close-btn");
  const detailApplyBtn = document.getElementById("job-modal-apply-btn");

  const closeModal = () => {
    modal.classList.add("hidden");
    document.body.style.overflow = "";
  };

  if (closeX) closeX.addEventListener("click", closeModal);
  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (detailApplyBtn) {
    detailApplyBtn.addEventListener("click", (e) => {
      e.preventDefault();
      const jobTitle = (document.getElementById("job-modal-title")?.textContent || "").trim();
      closeModal();
      openJobApplyModal(jobTitle);
    });
  }
  modal.addEventListener("click", (e) => {
    if (e.target === modal) closeModal();
  });
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && !modal.classList.contains("hidden")) {
      closeModal();
    }
  });
}

/**
 * 선택된 채용공고 ID에 해당하는 1페이지 요약 모달을 연다.
 */
function openJobDetailModal(jobId) {
  const item = JOB_POSTINGS_DATA[jobId];
  const modal = document.getElementById("job-detail-modal");
  if (!item || !modal) return;

  document.getElementById("job-modal-badges").innerHTML = item.badges
    .map((b) => `<span class="px-2.5 py-0.5 rounded text-[11px] font-bold ${b.cls}">${b.label}</span>`)
    .join("");
  document.getElementById("job-modal-title").textContent = item.title;
  document.getElementById("job-modal-notice-title").textContent = item.noticeTitle;
  document.getElementById("job-modal-workplace-type").textContent = item.workplace.type;
  document.getElementById("job-modal-workplace-address").textContent = item.workplace.address;

  document.getElementById("job-modal-duties").innerHTML = item.duties
    .map(
      (duty) => `
        <li class="flex items-center space-x-2 bg-slate-50 border border-slate-200 rounded-lg px-3 py-2 text-xs sm:text-sm font-medium text-slate-800">
          <i data-lucide="check-circle-2" class="w-4 h-4 text-brand-teal shrink-0"></i>
          <span>${duty}</span>
        </li>
      `
    )
    .join("");

  document.getElementById("job-modal-info").innerHTML = item.infoRows
    .map(
      (row) => `
        <div class="flex flex-col ${row.label === "고용형태" ? "sm:col-span-2" : ""}">
          <span class="text-[11px] font-semibold text-slate-400">${row.label}</span>
          <span class="text-xs sm:text-sm font-bold text-slate-900 mt-0.5 leading-snug">${row.value}</span>
        </div>
      `
    )
    .join("");

  document.getElementById("job-modal-apply-btn").href = item.applyHref;
  document.getElementById("job-modal-apply-btn").setAttribute("data-job-id", jobId);

  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (window.lucide) window.lucide.createIcons();
}

/**
 * 채용공고 항목 클릭 및 키보드 이벤트를 바인딩한다. (내부 <a> 지원 버튼 클릭 시 제외)
 */
function bindJobDetailTriggers() {
  const triggers = document.querySelectorAll(".job-detail-trigger[data-job-id]");
  triggers.forEach((el) => {
    const triggerOpen = (e) => {
      if (e.target && e.target.closest("a")) return;
      const id = el.getAttribute("data-job-id");
      if (id) openJobDetailModal(id);
    };
    el.addEventListener("click", triggerOpen);
    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter" || e.key === " ") {
        if (e.target && e.target.closest("a")) return;
        e.preventDefault();
        const id = el.getAttribute("data-job-id");
        if (id) openJobDetailModal(id);
      }
    });
  });
}

/**
 * 입사지원 신청 모달(#job-apply-modal)을 body에 1회 주입한다.
 */
function injectJobApplyModal() {
  if (document.getElementById("job-apply-modal")) return;

  const modalHtml = `
    <div id="job-apply-modal" class="fixed inset-0 z-50 bg-slate-900/70 backdrop-blur-sm hidden flex items-center justify-center p-4 overflow-y-auto" role="dialog" aria-modal="true" aria-labelledby="job-apply-modal-title">
      <div class="relative w-full max-w-xl bg-white rounded-3xl shadow-2xl border border-slate-100 overflow-hidden my-8 animate-fade-in">

        <!-- Modal Header -->
        <div class="p-6 sm:p-8 bg-gradient-to-r from-brand-navy to-brand-navy-light text-white relative">
          <button type="button" id="close-job-apply-modal-btn" class="absolute top-6 right-6 p-2 text-white/70 hover:text-white rounded-full hover:bg-white/10 transition" aria-label="모달 닫기">
            <i data-lucide="x" class="w-5 h-5"></i>
          </button>
          <div class="inline-flex items-center space-x-2 px-3 py-1 rounded-full bg-white/10 text-brand-amber text-xs font-bold mb-3 border border-white/10">
            <i data-lucide="briefcase" class="w-3.5 h-3.5"></i>
            <span>인재채용 온라인 지원 창구</span>
          </div>
          <h3 id="job-apply-modal-title" class="text-2xl font-black tracking-tight">(주)토방건설 입사지원</h3>
          <p class="text-xs sm:text-sm text-slate-300 mt-2 leading-relaxed">
            지원 정보를 입력하고 이력서를 첨부해 주시면 인사담당자(<strong class="text-white">tobang7001@naver.com</strong>)에게 접수 메일이 연결됩니다.
          </p>
        </div>

        <!-- Form View -->
        <div id="job-apply-form-container" class="p-6 sm:p-8">
          <form id="job-apply-form" class="space-y-4">

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="apply-name" class="block text-xs font-bold text-slate-700 mb-1">
                  이름 <span class="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  id="apply-name"
                  required
                  placeholder="예: 홍길동"
                  class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
                >
              </div>

              <div>
                <label for="apply-birth" class="block text-xs font-bold text-slate-700 mb-1">
                  생년월일 <span class="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  id="apply-birth"
                  required
                  placeholder="예: 1990.05.12"
                  class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
                >
              </div>
            </div>

            <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label for="apply-phone" class="block text-xs font-bold text-slate-700 mb-1">
                  연락처 <span class="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  id="apply-phone"
                  required
                  placeholder="예: 010-1234-5678"
                  class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
                >
              </div>

              <div>
                <label for="apply-position" class="block text-xs font-bold text-slate-700 mb-1">
                  신청직무 <span class="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  id="apply-position"
                  required
                  placeholder="예: 경남 양산지역 관리직원 채용"
                  class="w-full px-4 py-2.5 text-xs sm:text-sm border border-slate-200 rounded-xl focus:outline-none focus:ring-2 focus:ring-brand-teal focus:border-transparent transition"
                >
              </div>
            </div>

            <div>
              <label for="apply-resume" class="block text-xs font-bold text-slate-700 mb-1">
                이력서 파일 첨부
              </label>
              <div class="border border-dashed border-slate-300 rounded-xl p-3.5 bg-slate-50/70 hover:bg-slate-50 transition">
                <div class="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
                  <label for="apply-resume" class="inline-flex items-center px-3.5 py-2 rounded-lg bg-white border border-slate-300 text-xs font-bold text-slate-700 hover:bg-slate-100 cursor-pointer transition shadow-2xs shrink-0">
                    <i data-lucide="paperclip" class="w-3.5 h-3.5 mr-1.5 text-brand-teal"></i>
                    파일 선택
                  </label>
                  <input
                    type="file"
                    id="apply-resume"
                    accept=".pdf,.hwp,.hwpx,.doc,.docx,.xls,.xlsx,.ppt,.pptx,.zip,.jpg,.jpeg,.png"
                    class="hidden"
                  >
                  <span id="apply-resume-filename" class="text-xs text-slate-500 truncate flex-1">
                    선택된 파일 없음 (PDF, HWP, Word 등)
                  </span>
                  <button type="button" id="apply-resume-clear" class="hidden text-[11px] font-bold text-rose-600 hover:underline shrink-0">
                    선택 해제
                  </button>
                </div>
              </div>
            </div>

            <div class="pt-1">
              <label class="flex items-start space-x-2.5 cursor-pointer">
                <input type="checkbox" id="apply-privacy" required class="mt-0.5 w-4 h-4 text-brand-teal rounded border-slate-300 focus:ring-brand-teal">
                <span class="text-[11px] text-slate-500 leading-tight">
                  채용 검토 및 입사지원 접수 목적의 개인정보(이름, 생년월일, 연락처, 지원직무, 이력서) 수집 및 이용에 동의합니다.
                </span>
              </label>
            </div>

            <div class="pt-3">
              <button
                type="submit"
                id="submit-job-apply-btn"
                class="w-full py-3.5 bg-brand-navy hover:bg-brand-navy-light text-white font-bold rounded-xl text-sm transition shadow-lg shadow-brand-navy/20 flex items-center justify-center cursor-pointer"
              >
                <i data-lucide="send" class="w-4 h-4 mr-2 text-brand-amber"></i>
                전송하기 (tobang7001@naver.com 접수)
              </button>
            </div>

          </form>
        </div>

        <!-- Success Result View (Hidden Initially) -->
        <div id="job-apply-success-container" class="hidden p-8 sm:p-10 text-center">
          <div class="w-16 h-16 rounded-full bg-emerald-50 text-emerald-600 flex items-center justify-center mx-auto mb-4 border-2 border-emerald-200">
            <i data-lucide="check" class="w-8 h-8 stroke-[3]"></i>
          </div>

          <h4 class="text-2xl font-black text-slate-900 mb-2">
            지원서 메일 창이 열렸습니다
          </h4>

          <p class="text-xs sm:text-sm text-slate-600 max-w-md mx-auto mb-5 leading-relaxed">
            (주)토방건설 인사담당자(<strong class="text-brand-navy">tobang7001@naver.com</strong>) 앞으로 입사지원 내역이 준비되었습니다.
          </p>

          <div class="bg-slate-50 border border-slate-200 rounded-2xl p-5 text-left text-xs space-y-2 mb-4 max-w-md mx-auto">
            <div class="flex justify-between border-b border-slate-200/60 pb-1.5">
              <span class="text-slate-400">성명 (생년월일)</span>
              <strong id="apply-summary-name" class="text-slate-800"></strong>
            </div>
            <div class="flex justify-between border-b border-slate-200/60 pb-1.5">
              <span class="text-slate-400">연락처</span>
              <strong id="apply-summary-phone" class="text-slate-800"></strong>
            </div>
            <div class="flex justify-between border-b border-slate-200/60 pb-1.5">
              <span class="text-slate-400">신청직무</span>
              <strong id="apply-summary-position" class="text-brand-teal font-semibold"></strong>
            </div>
            <div class="flex justify-between border-b border-slate-200/60 pb-1.5">
              <span class="text-slate-400">이력서 첨부파일</span>
              <strong id="apply-summary-file" class="text-slate-800"></strong>
            </div>
            <div class="flex justify-between pt-0.5">
              <span class="text-slate-400">수신 이메일</span>
              <strong class="text-slate-800">tobang7001@naver.com</strong>
            </div>
          </div>

          <div id="apply-file-reminder" class="hidden max-w-md mx-auto mb-5 p-3 rounded-xl bg-amber-50 border border-amber-200 text-[11px] text-amber-900 text-left leading-relaxed">
            <strong>※ 이력서 파일 첨부 안내:</strong> 브라우저 보안상 로컬 파일은 메일 프로그램에 자동 첨부되지 않으므로, 열린 메일 작성 창에서 선택하신 파일(<strong id="apply-reminder-filename"></strong>)을 직접 첨부한 뒤 발송해 주세요.
          </div>

          <div class="flex flex-col sm:flex-row justify-center gap-3">
            <button
              type="button"
              id="confirm-job-apply-btn"
              class="px-8 py-3 bg-brand-navy text-white text-xs font-bold rounded-xl hover:bg-brand-navy-light transition shadow-md cursor-pointer"
            >
              확인 및 닫기
            </button>
            <a
              id="apply-direct-mailto-link"
              href="#"
              class="px-6 py-3 bg-white border border-slate-300 text-slate-700 text-xs font-bold rounded-xl hover:bg-slate-50 transition flex items-center justify-center"
            >
              <i data-lucide="mail" class="w-3.5 h-3.5 mr-1.5 text-brand-teal"></i>
              담당자에게 직접 메일 열기
            </a>
          </div>
        </div>

        <!-- Footer Info -->
        <div class="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between text-[11px] text-slate-400">
          <span>(주)토방건설 대표전화: 02-3411-7001~2</span>
          <span>이메일: tobang7001@naver.com</span>
        </div>

      </div>
    </div>
  `;

  document.body.insertAdjacentHTML("beforeend", modalHtml);
  if (window.lucide) window.lucide.createIcons();

  const modal = document.getElementById("job-apply-modal");
  const closeBtn = document.getElementById("close-job-apply-modal-btn");
  const confirmBtn = document.getElementById("confirm-job-apply-btn");
  const form = document.getElementById("job-apply-form");
  const fileInput = document.getElementById("apply-resume");
  const fileLabel = document.getElementById("apply-resume-filename");
  const fileClearBtn = document.getElementById("apply-resume-clear");

  function resetFileLabel() {
    if (fileInput) fileInput.value = "";
    if (fileLabel) fileLabel.textContent = "선택된 파일 없음 (PDF, HWP, Word 등)";
    if (fileClearBtn) fileClearBtn.classList.add("hidden");
  }

  function closeModal() {
    if (!modal) return;
    modal.classList.add("hidden");
    document.body.style.overflow = "";
    const formBox = document.getElementById("job-apply-form-container");
    const successBox = document.getElementById("job-apply-success-container");
    if (formBox) formBox.classList.remove("hidden");
    if (successBox) successBox.classList.add("hidden");
    if (form) form.reset();
    resetFileLabel();
  }

  if (closeBtn) closeBtn.addEventListener("click", closeModal);
  if (confirmBtn) confirmBtn.addEventListener("click", closeModal);
  if (modal) {
    modal.addEventListener("click", (e) => {
      if (e.target === modal) closeModal();
    });
  }
  document.addEventListener("keydown", (e) => {
    if (e.key === "Escape" && modal && !modal.classList.contains("hidden")) {
      closeModal();
    }
  });

  if (fileInput) {
    fileInput.addEventListener("change", () => {
      const file = fileInput.files && fileInput.files[0];
      if (file) {
        const sizeKb = Math.max(1, Math.round(file.size / 1024));
        const sizeStr = sizeKb >= 1024 ? `${(sizeKb / 1024).toFixed(1)}MB` : `${sizeKb}KB`;
        if (fileLabel) fileLabel.textContent = `${file.name} (${sizeStr})`;
        if (fileClearBtn) fileClearBtn.classList.remove("hidden");
      } else {
        resetFileLabel();
      }
    });
  }

  if (fileClearBtn) {
    fileClearBtn.addEventListener("click", resetFileLabel);
  }

  if (form) {
    form.addEventListener("submit", async (e) => {
      e.preventDefault();

      const name = (document.getElementById("apply-name")?.value || "").trim();
      const birth = (document.getElementById("apply-birth")?.value || "").trim();
      const phone = (document.getElementById("apply-phone")?.value || "").trim();
      const position = (document.getElementById("apply-position")?.value || "").trim();
      const file = fileInput && fileInput.files && fileInput.files[0] ? fileInput.files[0] : null;
      const fileName = file ? file.name : "미첨부";

      if (file && file.size > TOBANG_MAIL_MAX_FILE_BYTES) {
        showToast("첨부파일 크기는 15MB 이하만 전송할 수 있습니다.");
        return;
      }

      const now = new Date();
      const pad2 = (n) => String(n).padStart(2, "0");
      const dateStr = `${now.getFullYear()}-${pad2(now.getMonth() + 1)}-${pad2(now.getDate())} ${pad2(now.getHours())}:${pad2(now.getMinutes())}`;

      const mailSubject = `[입사지원] ${position} - ${name}`;
      const baseBody = `[ (주)토방건설 온라인 입사지원서 ]\n\n` +
        `■ 접수 일시: ${dateStr}\n` +
        `■ 이름: ${name}\n` +
        `■ 생년월일: ${birth}\n` +
        `■ 연락처: ${phone}\n` +
        `■ 신청직무: ${position}\n` +
        `■ 이력서 첨부파일: ${fileName}\n\n`;

      const mailtoBody = baseBody +
        (file ? `※ 아래 메일에 이력서 파일(${file.name})을 첨부하여 발송해 주세요.\n\n` : "") +
        `※ 본 메일은 (주)토방건설 홈페이지 인재채용 입사지원 창구를 통해 작성되었습니다.`;
      const mailtoUrl = `mailto:${SINMUNGO_RECIPIENT_EMAIL}?subject=${encodeURIComponent(mailSubject)}&body=${encodeURIComponent(mailtoBody)}`;

      const submitBtn = document.getElementById("submit-job-apply-btn");
      const sendRes = await withSubmittingButton(submitBtn, "지원서 메일 발송 중...", async () => {
        if (!(GAS_MAIL_ENDPOINT_URL || "").trim()) return { mode: "mailto", ok: false };
        let attachment = null;
        if (file) attachment = await readFileAsBase64(file);
        return sendViaSecondGmail({
          formType: "입사지원",
          subject: mailSubject,
          body: baseBody + `※ 본 메일은 (주)토방건설 홈페이지 인재채용 입사지원 창구에서 자동 발송되었습니다.`,
          attachment
        });
      });

      try {
        const list = JSON.parse(localStorage.getItem("tobang_job_applications") || "[]");
        const records = Array.isArray(list) ? list : [];
        records.unshift({ name, birth, phone, position, fileName, date: dateStr });
        localStorage.setItem("tobang_job_applications", JSON.stringify(records.slice(0, 20)));
      } catch (err) {
        console.warn("Storage error", err);
      }

      document.getElementById("apply-summary-name").textContent = `${name} (${birth})`;
      document.getElementById("apply-summary-phone").textContent = phone;
      document.getElementById("apply-summary-position").textContent = position;
      document.getElementById("apply-summary-file").textContent = fileName;

      const autoSent = sendRes.mode === "gas" && sendRes.ok;
      const successBox = document.getElementById("job-apply-success-container");
      const successTitle = successBox ? successBox.querySelector("h4") : null;
      const successDesc = successBox ? successBox.querySelector("p") : null;
      if (successTitle) successTitle.textContent = autoSent ? "입사지원이 정상 접수되었습니다" : "지원서 메일 창이 열렸습니다";
      if (successDesc) {
        successDesc.innerHTML = autoSent
          ? `(주)토방건설 인사담당자(<strong class="text-brand-navy">tobang7001@naver.com</strong>)에게 입사지원 내역${file ? "과 이력서 첨부파일" : ""}이 자동 발송되었습니다.`
          : `(주)토방건설 인사담당자(<strong class="text-brand-navy">tobang7001@naver.com</strong>) 앞으로 입사지원 내역이 준비되었습니다.`;
      }

      const reminder = document.getElementById("apply-file-reminder");
      const reminderName = document.getElementById("apply-reminder-filename");
      if (reminder) reminder.classList.toggle("hidden", autoSent || !file);
      if (reminderName && file) reminderName.textContent = file.name;

      const directLink = document.getElementById("apply-direct-mailto-link");
      if (directLink) directLink.setAttribute("href", mailtoUrl);

      document.getElementById("job-apply-form-container").classList.add("hidden");
      if (successBox) successBox.classList.remove("hidden");

      if (autoSent) {
        showToast("입사지원이 tobang7001@naver.com 으로 자동 발송되었습니다.");
      } else {
        if (sendRes.mode === "gas" && !sendRes.ok) {
          showToast("자동 발송 연결에 실패해 메일 프로그램으로 연결합니다.");
        } else {
          showToast("입사지원 메일 창이 열렸습니다 (tobang7001@naver.com)");
        }
        triggerMailtoHref(mailtoUrl);
      }
    });
  }
}

/**
 * 입사지원 모달을 열고 신청직무 기본값을 채운다.
 */
function openJobApplyModal(jobTitle = "") {
  if (!document.getElementById("job-apply-modal")) injectJobApplyModal();
  const modal = document.getElementById("job-apply-modal");
  if (!modal) return;

  const formBox = document.getElementById("job-apply-form-container");
  const successBox = document.getElementById("job-apply-success-container");
  const form = document.getElementById("job-apply-form");
  const fileLabel = document.getElementById("apply-resume-filename");
  const fileClearBtn = document.getElementById("apply-resume-clear");
  if (form) form.reset();
  if (fileLabel) fileLabel.textContent = "선택된 파일 없음 (PDF, HWP, Word 등)";
  if (fileClearBtn) fileClearBtn.classList.add("hidden");
  if (formBox) formBox.classList.remove("hidden");
  if (successBox) successBox.classList.add("hidden");

  const posInput = document.getElementById("apply-position");
  if (posInput && jobTitle) posInput.value = jobTitle;

  modal.classList.remove("hidden");
  document.body.style.overflow = "hidden";
  if (window.lucide) window.lucide.createIcons();
}

/**
 * 채용공고 목록의 '지원하기' 버튼 클릭 이벤트를 입사지원 모달에 연결한다.
 */
function bindJobApplyTriggers() {
  document.addEventListener("click", (e) => {
    const trigger = e.target.closest(".btn-open-job-apply");
    if (!trigger) return;
    e.preventDefault();
    const jobId = trigger.getAttribute("data-job-id");
    const jobItem = jobId && JOB_POSTINGS_DATA[jobId];
    const cardTitle = trigger.closest(".job-detail-trigger")?.querySelector("h3")?.textContent.trim() || "";
    openJobApplyModal((jobItem && jobItem.title) || cardTitle);
  });
}

/**
 * 하단 '이메일무단수집거부' 클릭 시 안내 새 창을 연다.
 */
function bindEmailRefusalTriggers() {
  document.addEventListener("click", (e) => {
    const link = e.target.closest(".btn-open-email-refusal");
    if (!link) return;
    const url = link.getAttribute("href") || "email-refusal.html";
    const width = 560;
    const height = 400;
    const left = Math.max(0, Math.round((window.screen.width - width) / 2));
    const top = Math.max(0, Math.round((window.screen.height - height) / 2));
    const popup = window.open(
      url,
      "tobangEmailRefusal",
      `width=${width},height=${height},left=${left},top=${top},scrollbars=yes,resizable=yes`
    );
    if (popup) {
      e.preventDefault();
      popup.focus();
    }
  });
}