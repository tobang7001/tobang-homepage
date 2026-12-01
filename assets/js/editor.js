/*!
 * (주)토방건설 홈페이지 편집도구 v1.0
 * ------------------------------------------------------------------
 *  켜는 방법
 *   1) "홈페이지 편집기 실행.bat" 더블클릭 (저장까지 가능)
 *   2) 주소 끝에 ?edit 를 붙이거나, 페이지에서 Ctrl + Shift + E
 *
 *  ※ 이 파일은 반드시 main.js 보다 먼저 불러와야 합니다.
 *    (원본 HTML 구조 기록 + 팝업 수정사항 적용을 위해)
 * ------------------------------------------------------------------
 */
(function () {
  "use strict";
  if (window.__TBE__) return;
  window.__TBE__ = true;

  /* =================================================================
   * 0. 원본 구조 기록 (main.js 가 화면을 바꾸기 전에 실행됨)
   * ================================================================= */
  const EARLY = document.body ? Array.prototype.slice.call(document.body.getElementsByTagName("*")) : [];
  const EARLY_INDEX = new Map();
  EARLY.forEach((el, i) => EARLY_INDEX.set(el, i));

  const PAGE = (function () {
    const last = decodeURIComponent(location.pathname.split("/").pop() || "");
    return last || "index.html";
  })();

  const EDITS = (function (w) {
    const e = w && typeof w === "object" ? w : {};
    return {
      modals: e.modals && typeof e.modals === "object" ? e.modals : {},
      texts: Array.isArray(e.texts) ? e.texts : []
    };
  })(window.SITE_EDITS);

  const injectedRoots = new Set();       // main.js 가 만든 팝업(모달) 최상위 요소
  const injectedOrigClass = {};          // 팝업 최초 class (hidden 상태 보존용)
  const jsMutated = new WeakSet();       // 스크립트가 내용을 바꾼 요소 (데이터 연동 영역)
  const editorTouched = new WeakSet();   // 편집기가 바꾼 요소
  const created = new WeakSet();         // 편집기가 새로 만든 요소
  const htmlEdited = new WeakSet();      // 글자 내용이 편집된 요소
  const attrTouched = new WeakMap();     // 편집기가 바꾼 속성 이름들

  const isMapped = (el) => EARLY_INDEX.has(el);
  const isUI = (n) => !!(n && n.nodeType === 1 && n.closest && n.closest("#tbe-root"));
  const isLucideSvg = (n) =>
    !!(n && n.nodeType === 1 && String(n.tagName).toLowerCase() === "svg" &&
      (n.hasAttribute("data-lucide") || (n.classList && n.classList.contains("lucide"))));

  /* ---- 팝업(모달) 수정사항 적용 : main.js 의 insertAdjacentHTML 가로채기 ---- */
  const origIAH = Element.prototype.insertAdjacentHTML;
  Element.prototype.insertAdjacentHTML = function (pos, html) {
    let ids = [];
    if (this === document.body && typeof html === "string" && html.indexOf("id=") !== -1) {
      try {
        const tpl = document.createElement("template");
        tpl.innerHTML = html;
        let changed = false;
        Array.prototype.slice.call(tpl.content.children).forEach((top) => {
          if (!top.id) return;
          ids.push(top.id);
          injectedOrigClass[top.id] = top.getAttribute("class") || "";
          const ov = EDITS.modals[top.id];
          if (ov) {
            const t2 = document.createElement("template");
            t2.innerHTML = ov;
            const n = t2.content.firstElementChild;
            if (n && n.id === top.id) {
              n.setAttribute("class", injectedOrigClass[top.id]);
              top.replaceWith(n);
              changed = true;
            }
          }
        });
        if (changed) html = tpl.innerHTML;
      } catch (e) { /* 원본 그대로 진행 */ }
    }
    const r = origIAH.call(this, pos, html);
    ids.forEach((id) => {
      const el = document.getElementById(id);
      if (el && !isMapped(el)) injectedRoots.add(el);
    });
    return r;
  };

  /* ---- 데이터 연동 영역의 글자 수정사항 적용 ---- */
  function applyTexts(root) {
    if (!EDITS.texts.length || !root || root.nodeType !== 1 || isUI(root)) return;
    for (const t of EDITS.texts) {
      if (!t || !t.tag || t.from == null) continue;
      if (t.page && t.page !== PAGE) continue;
      const scope = t.scope ? document.getElementById(t.scope) : document.body;
      if (!scope) continue;
      let base;
      if (scope === root || scope.contains(root)) base = root;
      else if (root.contains(scope)) base = scope;
      else continue;
      const cands = [];
      if (base.matches && base.matches(t.tag)) cands.push(base);
      base.querySelectorAll(t.tag).forEach((x) => cands.push(x));
      for (const el of cands) {
        if (S.editing && (el === S.editing || el.contains(S.editing))) continue;
        if (el.textContent.trim() === t.from) {
          editorTouched.add(el);
          el.innerHTML = t.to;
        }
      }
    }
  }

  function isEditorOwned(t) {
    if (editorTouched.has(t) || isUI(t)) return true;
    if (t.closest && t.closest("[contenteditable='true']")) return true;
    for (let c = t; c && c !== document.body; c = c.parentElement) {
      if (created.has(c)) return true;
      if (isMapped(c)) return false;
    }
    return false;
  }

  const mo = new MutationObserver((muts) => {
    const roots = new Set();
    for (const m of muts) {
      let t = m.target;
      if (t.nodeType !== 1) t = t.parentElement;
      if (!t || t === document.documentElement || t === document.head || isUI(t)) continue;
      if (t === document.body) {
        m.addedNodes.forEach((n) => { if (n.nodeType === 1 && !isUI(n)) roots.add(n); });
        continue;
      }
      if (m.type === "childList") {
        const nodes = [];
        m.addedNodes.forEach((n) => nodes.push(n));
        m.removedNodes.forEach((n) => nodes.push(n));
        const meaningful = nodes.filter((n) => n.nodeType === 1 || (n.nodeType === 3 && n.data.trim()));
        if (!meaningful.length) continue;
        const iconOnly = meaningful.every((n) => n.nodeType === 1 &&
          (isLucideSvg(n) || (n.tagName === "I" && n.hasAttribute("data-lucide"))));
        if (iconOnly) continue;
      }
      if (!isEditorOwned(t)) jsMutated.add(t);
      roots.add(t);
    }
    if (EDITS.texts.length) roots.forEach(applyTexts);
  });
  mo.observe(document.documentElement, { childList: true, characterData: true, subtree: true });

  /* =================================================================
   * 1. 편집기 상태
   * ================================================================= */
  const S = {
    on: false, sel: null, editing: null, interact: false, savedRange: null,
    hover: null, pinned: null, justDragged: false, saving: false, linkEl: null
  };
  const H = { list: [], ptr: 0 };

  const POPUP_NAMES = {
    "mobile-menu": "모바일 메뉴",
    "active-projects": "현재 진행중인 현장 (메인 펼침)",
    "request-profile-modal": "지명원 신청",
    "weather-modal": "현장 날씨",
    "active-site-detail-modal": "진행 현장 상세",
    "cert-ratings-modal": "인증 및 평가등급",
    "credit-rating-modal": "기업신용평가 등급",
    "construction-capacity-modal": "시공능력 확인서",
    "licenses-modal": "보유 면허",
    "clean-sinmungo-modal": "클린 신문고",
    "news-detail-modal": "소식 상세",
    "job-detail-modal": "채용공고 상세",
    "job-apply-modal": "입사지원 신청"
  };
  const DATA_POPUPS = ["active-site-detail-modal", "news-detail-modal", "job-detail-modal", "weather-modal"];

  const TAG_NAMES = {
    A: "링크", BUTTON: "버튼", IMG: "그림", SVG: "아이콘", P: "문단", SPAN: "글자", STRONG: "굵은 글자",
    B: "굵은 글자", EM: "기울임 글자", H1: "제목1", H2: "제목2", H3: "제목3", H4: "제목4", H5: "제목5", H6: "제목6",
    LI: "목록 항목", UL: "목록", OL: "번호 목록", DIV: "상자", SECTION: "구역", HEADER: "머리말", FOOTER: "꼬리말",
    NAV: "메뉴", TABLE: "표", TR: "표 행", TD: "표 칸", TH: "표 제목칸", I: "아이콘", LABEL: "라벨", SMALL: "작은 글자",
    ARTICLE: "글 상자", MAIN: "본문", FORM: "입력 양식", INPUT: "입력칸", TEXTAREA: "입력칸", FIGURE: "그림 상자"
  };
  const tagName = (el) => {
    const t = String(el.tagName).toUpperCase();
    return TAG_NAMES[t] || t.toLowerCase();
  };

  /* =================================================================
   * 2. 공용 함수
   * ================================================================= */
  function touch(el) { if (el && el.nodeType === 1) editorTouched.add(el); }
  function touchAttr(el, name) {
    let s = attrTouched.get(el);
    if (!s) { s = new Set(); attrTouched.set(el, s); }
    s.add(name);
    touch(el);
  }
  function markCreated(root) {
    if (!root || root.nodeType !== 1) return;
    if (!isMapped(root)) created.add(root);
    markCreatedDesc(root);
  }
  function markCreatedDesc(root) {
    root.querySelectorAll("*").forEach((e) => { if (!isMapped(e)) created.add(e); });
  }
  function setAttr(el, name, val) {
    if (val === null || val === undefined) el.removeAttribute(name);
    else el.setAttribute(name, val);
  }
  function isTextual(el) {
    if (!el || /^(IMG|SVG|INPUT|TEXTAREA|SELECT|VIDEO|IFRAME|BR|HR|CANVAS|OBJECT|EMBED|PICTURE)$/i.test(el.tagName)) return false;
    for (const n of el.childNodes) if (n.nodeType === 3 && n.data.trim()) return true;
    return false;
  }
  function pickTarget(t) {
    if (!t) return null;
    if (t.nodeType !== 1) t = t.parentElement;
    if (!t || isUI(t)) return null;
    const svg = t.closest("svg");
    if (svg) t = svg;
    if (t === document.body || t === document.documentElement) return null;
    return t;
  }
  function topOf(el) {
    let top = el;
    while (top && top.parentElement && top.parentElement !== document.body) top = top.parentElement;
    return top;
  }
  function prevElem(el) {
    let p = el.previousElementSibling;
    while (p && (isUI(p) || p.tagName === "SCRIPT")) p = p.previousElementSibling;
    return p;
  }
  function nextElem(el) {
    let n = el.nextElementSibling;
    while (n && (isUI(n) || n.tagName === "SCRIPT")) n = n.nextElementSibling;
    return n;
  }
  function stamp() {
    const d = new Date(), p = (n) => String(n).padStart(2, "0");
    return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()) + "_" + p(d.getHours()) + p(d.getMinutes()) + p(d.getSeconds());
  }

  /* ---- 실행 취소 기록 ---- */
  function push(op) {
    H.list.length = H.ptr;
    H.list.push(op);
    H.ptr++;
    updateStatus();
  }
  function applyOp(op, dir) {
    const undo = dir === "undo";
    switch (op.type) {
      case "html":
        touch(op.el);
        op.el.innerHTML = undo ? op.before : op.after;
        markCreatedDesc(op.el);
        break;
      case "attr":
        touch(op.el);
        setAttr(op.el, op.name, undo ? op.before : op.after);
        break;
      case "remove":
        touch(op.parent);
        if (undo) op.parent.insertBefore(op.el, op.next && op.next.parentNode === op.parent ? op.next : null);
        else op.el.remove();
        break;
      case "insert":
        touch(op.parent);
        if (undo) op.el.remove();
        else op.parent.insertBefore(op.el, op.next && op.next.parentNode === op.parent ? op.next : null);
        break;
      case "move": {
        touch(op.parent);
        const ref = undo ? op.oldNext : op.newNext;
        op.parent.insertBefore(op.el, ref && ref.parentNode === op.parent && ref !== op.el ? ref : null);
        break;
      }
      case "batch":
        (undo ? op.ops.slice().reverse() : op.ops).forEach((o) => applyOp(o, dir));
        break;
    }
  }
  function undo() {
    commitEdit();
    if (!H.ptr) return toast("되돌릴 작업이 없습니다.");
    applyOp(H.list[--H.ptr], "undo");
    afterHistory();
  }
  function redo() {
    commitEdit();
    if (H.ptr >= H.list.length) return toast("다시 실행할 작업이 없습니다.");
    applyOp(H.list[H.ptr++], "redo");
    afterHistory();
  }
  function afterHistory() {
    if (S.sel && !S.sel.isConnected) deselect();
    updateStatus();
    refreshProps();
  }

  /* ---- 스타일 변경 (기록 포함) ---- */
  function changeStyle(el, fn) {
    if (!el) return;
    const before = el.getAttribute("style");
    fn(el.style, getComputedStyle(el));
    let after = el.getAttribute("style");
    if (after !== null && !after.trim()) { el.removeAttribute("style"); after = null; }
    if (before === after) return;
    touchAttr(el, "style");
    push({ type: "attr", el, name: "style", before, after });
    refreshProps();
  }
  function changeAttr(el, name, value) {
    const before = el.getAttribute(name);
    if (before === value) return;
    setAttr(el, name, value);
    touchAttr(el, name);
    push({ type: "attr", el, name, before, after: value });
  }

  /* =================================================================
   * 3. 선택 / 글자 편집
   * ================================================================= */
  function select(el) {
    if (!el) return deselect();
    if (S.sel !== el) commitEditIfOutside(el);
    S.sel = el;
    setPinned(el.closest(".group"));
    refreshProps();
    updateOverlay();
  }
  function deselect() {
    commitEdit();
    S.sel = null;
    setPinned(null);
    refreshProps();
    updateOverlay();
  }
  function commitEditIfOutside(el) {
    if (S.editing && !(S.editing === el || S.editing.contains(el))) commitEdit();
  }
  function setPinned(g) {
    if (S.pinned && S.pinned !== g) S.pinned.classList.remove("tbe-open");
    S.pinned = g || null;
    if (g) g.classList.add("tbe-open");
  }

  function startEdit(el, x, y) {
    if (!el || S.editing === el) return;
    commitEdit();
    S.editing = el;
    el.__tbe = { before: el.innerHTML, beforeText: el.textContent, beforePure: el.children.length === 0 };
    el.setAttribute("contenteditable", "true");
    el.setAttribute("spellcheck", "false");
    try { el.focus({ preventScroll: true }); } catch (e) { el.focus(); }
    if (x != null && document.caretRangeFromPoint) {
      const r = document.caretRangeFromPoint(x, y);
      if (r && el.contains(r.startContainer)) {
        const s = getSelection();
        s.removeAllRanges();
        s.addRange(r);
      }
    }
    updateOverlay();
    refreshProps();
  }
  function commitEdit() {
    const el = S.editing;
    if (!el) return;
    S.editing = null;
    S.savedRange = null;
    el.removeAttribute("contenteditable");
    el.removeAttribute("spellcheck");
    const info = el.__tbe || { before: el.innerHTML, beforeText: el.textContent, beforePure: true };
    delete el.__tbe;
    const after = el.innerHTML;
    if (after !== info.before) {
      htmlEdited.add(el);
      touch(el);
      markCreatedDesc(el);
      const op = { type: "html", el, before: info.before, after, beforeText: info.beforeText, beforePure: info.beforePure };
      if (el.classList.contains("counter-value") && el.hasAttribute("data-target")) {
        const num = parseFloat(el.textContent.replace(/[^0-9.\-]/g, ""));
        if (!isNaN(num)) {
          const b = el.getAttribute("data-target"), a = String(num);
          if (a !== b) {
            el.setAttribute("data-target", a);
            touchAttr(el, "data-target");
            push({ type: "batch", ops: [op, { type: "attr", el, name: "data-target", before: b, after: a }] });
            updateOverlay();
            return;
          }
        }
      }
      push(op);
    }
    updateOverlay();
  }
  function restoreRange() {
    if (!S.editing || !S.savedRange) return;
    const s = getSelection();
    s.removeAllRanges();
    s.addRange(S.savedRange);
  }
  function rangeInEditing() {
    if (!S.editing) return false;
    const s = getSelection();
    return s.rangeCount > 0 && !s.isCollapsed && S.editing.contains(s.anchorNode) && S.editing.contains(s.focusNode);
  }

  /* =================================================================
   * 4. 서식 / 개체 명령
   * ================================================================= */
  function needSel() {
    if (!S.sel) { toast("먼저 수정할 요소를 클릭해서 선택하세요."); return false; }
    return true;
  }
  function inlineCmd(cmd, val, fallback) {
    if (S.editing) {
      restoreRange();
      if (rangeInEditing()) {
        document.execCommand("styleWithCSS", false, true);
        document.execCommand(cmd, false, val);
        return;
      }
    }
    if (!needSel()) return;
    changeStyle(S.sel, fallback);
  }
  const cmds = {
    bold: () => inlineCmd("bold", null, (s, cs) => { s.fontWeight = parseInt(cs.fontWeight, 10) >= 600 ? "400" : "700"; }),
    italic: () => inlineCmd("italic", null, (s, cs) => { s.fontStyle = cs.fontStyle === "italic" ? "normal" : "italic"; }),
    underline: () => inlineCmd("underline", null, (s, cs) => {
      s.textDecoration = (cs.textDecorationLine || "").indexOf("underline") !== -1 ? "none" : "underline";
    }),
    strike: () => inlineCmd("strikeThrough", null, (s, cs) => {
      s.textDecoration = (cs.textDecorationLine || "").indexOf("line-through") !== -1 ? "none" : "line-through";
    }),
    color: (v) => inlineCmd("foreColor", v, (s) => { s.color = v; }),
    bg: (v) => inlineCmd("hiliteColor", v, (s) => { s.backgroundColor = v; }),
    clear: () => {
      if (S.editing) { restoreRange(); if (rangeInEditing()) { document.execCommand("removeFormat"); return; } }
      if (!needSel()) return;
      changeStyle(S.sel, (s) => {
        ["fontWeight", "fontStyle", "textDecoration", "color", "backgroundColor", "fontSize", "textAlign"].forEach((k) => { s[k] = ""; });
      });
    },
    align: (v) => {
      if (!needSel()) return;
      let el = S.sel;
      while (el && el !== document.body && getComputedStyle(el).display.indexOf("inline") === 0) el = el.parentElement;
      if (!el || el === document.body) return;
      changeStyle(el, (s) => { s.textAlign = v; });
    },
    fontSize: (px) => {
      px = Math.max(6, Math.min(200, Math.round(px)));
      if (S.editing) {
        restoreRange();
        if (rangeInEditing()) {
          document.execCommand("styleWithCSS", false, false);
          document.execCommand("fontSize", false, "7");
          S.editing.querySelectorAll('font[size="7"]').forEach((f) => {
            const sp = document.createElement("span");
            sp.style.fontSize = px + "px";
            while (f.firstChild) sp.appendChild(f.firstChild);
            f.replaceWith(sp);
          });
          S.editing.querySelectorAll("span").forEach((sp) => {
            if (sp.style.fontSize === "xxx-large" || sp.style.fontSize === "-webkit-xxx-large") sp.style.fontSize = px + "px";
          });
          setSizeBox(px);
          return;
        }
      }
      if (!needSel()) return;
      changeStyle(S.sel, (s) => { s.fontSize = px + "px"; });
    },
    sizeStep: (d) => {
      let base = 16;
      if (rangeInEditing()) {
        const n = getSelection().anchorNode;
        const el = n.nodeType === 1 ? n : n.parentElement;
        base = parseFloat(getComputedStyle(el).fontSize);
      } else if (S.sel) base = parseFloat(getComputedStyle(S.sel).fontSize);
      cmds.fontSize(base + d);
    },
    link: () => {
      if (S.editing) {
        restoreRange();
        if (rangeInEditing()) {
          const url = prompt("연결할 주소를 입력하세요 (예: about.html#ceo, https://...)", "");
          if (url) { restoreRange(); document.execCommand("createLink", false, url); }
          return;
        }
      }
      if (S.linkEl) { const inp = UI.root.querySelector("#tbe-href"); inp.focus(); inp.select(); return; }
      toast("링크는 글자를 드래그해서 선택한 뒤 누르거나, 링크 요소를 선택해서 아래 '링크 주소'칸에서 바꾸세요.");
    },
    parent: () => {
      if (!needSel()) return;
      const p = S.sel.parentElement;
      if (!p || p === document.body) return toast("더 위의 요소가 없습니다.");
      commitEdit();
      select(p);
    },
    duplicate: () => {
      if (!needSel()) return;
      commitEdit();
      const el = S.sel;
      const c = el.cloneNode(true);
      c.removeAttribute("id");
      c.removeAttribute("contenteditable");
      c.querySelectorAll("[id]").forEach((x) => x.removeAttribute("id"));
      c.querySelectorAll("[contenteditable]").forEach((x) => x.removeAttribute("contenteditable"));
      markCreated(c);
      touch(el.parentNode);
      el.after(c);
      push({ type: "insert", el: c, parent: c.parentNode, next: c.nextSibling });
      select(c);
      toast("복제했습니다. 바로 아래(옆)에 추가되었습니다.");
    },
    up: () => moveSibling(-1),
    down: () => moveSibling(1),
    remove: () => {
      if (!needSel()) return;
      const el = S.sel;
      if (el === document.body || el.tagName === "MAIN" || el.tagName === "HEADER") {
        if (!confirm("페이지의 큰 영역입니다. 정말 삭제할까요?")) return;
      } else if (el.querySelectorAll("*").length > 25 && !confirm("선택한 영역 안에 많은 요소가 있습니다. 통째로 삭제할까요?")) return;
      commitEdit();
      const parent = el.parentNode, next = el.nextSibling;
      if (!parent) return;
      touch(parent);
      el.remove();
      push({ type: "remove", el, parent, next });
      S.sel = null;
      setPinned(null);
      refreshProps();
      updateOverlay();
      toast("삭제했습니다. (되돌리기: Ctrl+Z)");
    },
    addText: () => {
      if (!needSel()) return;
      commitEdit();
      const ref = S.sel;
      const inline = getComputedStyle(ref).display.indexOf("inline") === 0;
      const n = document.createElement(inline ? "span" : "p");
      n.textContent = "새 텍스트를 입력하세요";
      if (!inline) n.style.margin = "8px 0";
      markCreated(n);
      touch(ref.parentNode);
      ref.after(n);
      push({ type: "insert", el: n, parent: n.parentNode, next: n.nextSibling });
      select(n);
      startEdit(n);
      const r = document.createRange();
      r.selectNodeContents(n);
      const s = getSelection(); s.removeAllRanges(); s.addRange(r);
    },
    addImage: async () => {
      if (!needSel()) return;
      commitEdit();
      const ref = S.sel;
      const file = await pickImage();
      if (!file) return;
      const url = await uploadImage(file);
      const img = document.createElement("img");
      img.src = url;
      img.alt = file.name.replace(/\.[^.]+$/, "");
      img.style.maxWidth = "100%";
      img.style.height = "auto";
      markCreated(img);
      touch(ref.parentNode);
      ref.after(img);
      push({ type: "insert", el: img, parent: img.parentNode, next: img.nextSibling });
      select(img);
    },
    replaceImage: async () => {
      if (!needSel()) return;
      const el = S.sel;
      const isImg = el.tagName === "IMG";
      const hasBg = !isImg && /url\(/.test(getComputedStyle(el).backgroundImage || "");
      if (!isImg && !hasBg) return toast("그림(또는 배경그림이 있는 상자)을 선택한 뒤 눌러주세요.");
      const file = await pickImage();
      if (!file) return;
      const url = await uploadImage(file);
      if (isImg) {
        const ops = [];
        const b = el.getAttribute("src");
        el.setAttribute("src", url); touchAttr(el, "src");
        ops.push({ type: "attr", el, name: "src", before: b, after: url });
        if (el.hasAttribute("srcset")) {
          const bs = el.getAttribute("srcset");
          el.removeAttribute("srcset"); touchAttr(el, "srcset");
          ops.push({ type: "attr", el, name: "srcset", before: bs, after: null });
        }
        push(ops.length === 1 ? ops[0] : { type: "batch", ops });
      } else {
        changeStyle(el, (s) => { s.backgroundImage = "url('" + url + "')"; });
      }
      refreshProps();
      toast("그림을 바꿨습니다.");
    },
    resetBox: () => {
      if (!needSel()) return;
      changeStyle(S.sel, (s) => { s.translate = ""; s.width = ""; s.height = ""; s.maxWidth = ""; });
      updateOverlay();
    },
    undo: () => undo(),
    redo: () => redo(),
    interact: () => {
      S.interact = !S.interact;
      if (S.interact) { commitEdit(); S.hover = null; }
      UI.root.querySelector('[data-act="interact"]').classList.toggle("on", S.interact);
      UI.root.querySelector('[data-act="interact"]').textContent = S.interact ? "🖱 클릭 동작: 켜짐 (편집 잠시 멈춤)" : "🖱 클릭 동작: 꺼짐";
      updateOverlay();
      toast(S.interact ? "지금은 버튼·메뉴가 실제로 동작합니다. 다 열었으면 다시 눌러 편집으로 돌아오세요." : "편집 모드로 돌아왔습니다.");
    },
    closePopups: () => {
      popupCandidates().forEach((c) => { if (!c.classList.contains("hidden")) c.classList.add("hidden"); });
      document.body.style.overflow = "";
      toast("열린 팝업을 모두 닫았습니다.");
    },
    save: () => saveAll(),
    collapse: () => {
      UI.panel.classList.toggle("collapsed");
      UI.root.querySelector('[data-act="collapse"]').textContent = UI.panel.classList.contains("collapsed") ? "▲" : "▼";
    },
    exit: () => deactivate()
  };

  function moveSibling(dir) {
    if (!needSel()) return;
    commitEdit();
    const el = S.sel, parent = el.parentNode, oldNext = el.nextSibling;
    if (dir < 0) {
      const p = prevElem(el);
      if (!p) return toast("맨 앞입니다.");
      parent.insertBefore(el, p);
    } else {
      const n = nextElem(el);
      if (!n) return toast("맨 뒤입니다.");
      parent.insertBefore(el, n.nextSibling);
    }
    touch(parent);
    push({ type: "move", el, parent, oldNext, newNext: el.nextSibling });
    updateOverlay();
  }

  /* ---- 그림 파일 ---- */
  function pickImage() {
    return new Promise((res) => {
      const inp = UI.root.querySelector("#tbe-file");
      inp.value = "";
      inp.onchange = () => res(inp.files && inp.files[0] ? inp.files[0] : null);
      inp.click();
    });
  }
  async function uploadImage(file) {
    if (await serverOk()) {
      try {
        const r = await fetch("/__editor/upload?name=" + encodeURIComponent(file.name), { method: "POST", body: file });
        if (r.ok) return (await r.text()).trim();
      } catch (e) { /* 아래로 */ }
    }
    toast("저장 서버가 없어 임시로 그림을 넣었습니다. (저장하려면 편집기 실행.bat 사용)");
    return await new Promise((res) => {
      const fr = new FileReader();
      fr.onload = () => res(fr.result);
      fr.readAsDataURL(file);
    });
  }

  /* ---- 드래그 이동 / 크기 조절 ---- */
  function parseTranslate(v) {
    if (!v || v === "none") return [0, 0];
    const p = v.split(/\s+/).map((x) => parseFloat(x) || 0);
    return [p[0] || 0, p[1] || 0];
  }
  function beginDrag(e, el, mode) {
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    commitEdit();
    const sx = e.clientX, sy = e.clientY;
    const before = el.getAttribute("style");
    const [tx, ty] = parseTranslate(el.style.translate);
    const startW = el.getBoundingClientRect().width;
    const inline = getComputedStyle(el).display === "inline";
    let moved = false;
    const mm = (ev) => {
      const dx = ev.clientX - sx, dy = ev.clientY - sy;
      if (!moved && Math.abs(dx) + Math.abs(dy) < 3) return;
      if (!moved && inline) el.style.display = "inline-block";
      moved = true;
      if (mode === "move") {
        el.style.translate = Math.round(tx + dx) + "px " + Math.round(ty + dy) + "px";
      } else {
        el.style.width = Math.max(12, Math.round(startW + dx)) + "px";
        el.style.maxWidth = "none";
        if (el.tagName === "IMG" || isLucideSvg(el)) el.style.height = "auto";
      }
      updateOverlay();
    };
    const mu = () => {
      window.removeEventListener("mousemove", mm, true);
      window.removeEventListener("mouseup", mu, true);
      if (!moved) return;
      S.justDragged = true;
      setTimeout(() => { S.justDragged = false; }, 0);
      const after = el.getAttribute("style");
      if (after !== before) {
        touchAttr(el, "style");
        push({ type: "attr", el, name: "style", before, after });
      }
      refreshProps();
    };
    window.addEventListener("mousemove", mm, true);
    window.addEventListener("mouseup", mu, true);
  }
  function nudge(dx, dy) {
    changeStyle(S.sel, (s, cs) => {
      const [tx, ty] = parseTranslate(s.translate);
      if (cs.display === "inline") s.display = "inline-block";
      s.translate = (tx + dx) + "px " + (ty + dy) + "px";
    });
    updateOverlay();
  }

  /* ---- 팝업(세부항목) 목록 ---- */
  function popupCandidates() {
    const list = Array.prototype.slice.call(document.body.children).filter((c) =>
      c.id && !isUI(c) && (injectedRoots.has(c) || c.id === "mobile-menu" || /modal/i.test(c.id)));
    const ap = document.getElementById("active-projects");
    if (ap && document.getElementById("btn-close-active-projects")) list.unshift(ap);
    return list;
  }
  function fillPopupSelect() {
    const sel = UI.root.querySelector("#tbe-popup");
    const list = popupCandidates();
    sel.innerHTML = '<option value="">📂 팝업(세부항목) 열기…</option>' +
      list.map((c) => '<option value="' + c.id + '">' + (POPUP_NAMES[c.id] || c.id) +
        (c.classList.contains("hidden") ? "" : " (열림)") + "</option>").join("");
  }
  function openPopup(id) {
    const el = document.getElementById(id);
    if (!el) return;
    el.classList.remove("hidden");
    if (id === "active-projects") el.scrollIntoView({ behavior: "smooth", block: "start" });
    if (DATA_POPUPS.indexOf(id) !== -1) {
      toast("이 팝업은 누른 항목에 따라 내용이 바뀝니다. 실제 항목 내용은 해당 버튼/카드를 Alt+클릭해서 여세요.");
    } else {
      toast("'" + (POPUP_NAMES[id] || id) + "' 항목을 열었습니다. 글자·그림을 클릭해 수정하세요.");
    }
  }

  /* =================================================================
   * 5. 화면(UI)
   * ================================================================= */
  const UI = { root: null, panel: null, sel: null, hover: null };

  const CSS = `
html.tbe-on [contenteditable="true"]{outline:none!important;cursor:text!important;-webkit-user-select:text!important;user-select:text!important;}
html.tbe-on .tbe-open .group-hover\\:block{display:block!important;}
html.tbe-on .tbe-open .group-hover\\:flex{display:flex!important;}
html.tbe-on .tbe-open .group-hover\\:rotate-180{transform:rotate(180deg);}
html.tbe-on img{-webkit-user-drag:none;}
html.tbe-on body{padding-bottom:280px!important;}
#tbe-root,#tbe-root *{box-sizing:border-box;font-family:"Pretendard","Malgun Gothic","Apple SD Gothic Neo",sans-serif;letter-spacing:0;line-height:1.3;}
#tbe-hover{position:fixed;pointer-events:none;border:1.5px dashed #38bdf8;background:rgba(56,189,248,.06);z-index:2147483500;display:none;border-radius:3px;}
#tbe-sel{position:fixed;pointer-events:none;border:2px solid #f97316;z-index:2147483501;display:none;border-radius:2px;box-shadow:0 0 0 1px rgba(255,255,255,.9);}
#tbe-sel.editing{border-color:#16a34a;}
#tbe-sel .tbe-tag{position:absolute;left:-2px;top:-21px;background:#f97316;color:#fff;font-size:11px;font-weight:700;padding:3px 7px;border-radius:5px 5px 0 0;white-space:nowrap;}
#tbe-sel.inside .tbe-tag{top:0;border-radius:0 0 5px 0;}
#tbe-sel.editing .tbe-tag{background:#16a34a;}
#tbe-sel .tbe-grip{pointer-events:auto;position:absolute;right:-2px;top:-24px;width:24px;height:22px;border:0;border-radius:5px 5px 0 0;background:#f97316;color:#fff;font-size:14px;cursor:move;display:flex;align-items:center;justify-content:center;padding:0;}
#tbe-sel.inside .tbe-grip{top:0;border-radius:0 0 0 5px;}
#tbe-sel.editing .tbe-grip{background:#16a34a;}
#tbe-sel .tbe-resize{pointer-events:auto;position:absolute;right:-7px;bottom:-7px;width:13px;height:13px;background:#fff;border:2px solid #f97316;border-radius:3px;cursor:nwse-resize;}
#tbe-panel{position:fixed;left:50%;bottom:12px;transform:translateX(-50%);width:min(1060px,calc(100vw - 16px));background:#fff;color:#0f172a;border-radius:14px;box-shadow:0 24px 60px -12px rgba(2,6,23,.5),0 0 0 1px rgba(15,23,42,.1);z-index:2147483600;font-size:12px;}
#tbe-panel.moved{transform:none;}
#tbe-panel .tbe-title{display:flex;align-items:center;gap:8px;padding:7px 8px 7px 14px;background:linear-gradient(90deg,#121331,#1e214d);color:#fff;border-radius:14px 14px 0 0;cursor:move;user-select:none;}
#tbe-panel.collapsed .tbe-title{border-radius:14px;}
#tbe-panel .tbe-title b{font-size:13px;font-weight:800;}
#tbe-panel .tbe-status{font-size:11px;color:#cbd5e1;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;}
#tbe-panel .tbe-status .dirty{color:#fbbf24;font-weight:700;}
#tbe-panel .tbe-sp{flex:1;}
#tbe-panel .tbe-body{padding:8px 10px 6px;display:flex;flex-direction:column;gap:6px;max-height:46vh;overflow:auto;}
#tbe-panel.collapsed .tbe-body{display:none;}
#tbe-panel .tbe-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px;}
#tbe-panel .tbe-lbl{font-size:11px;font-weight:800;color:#0d9488;min-width:58px;}
#tbe-panel .tbe-div{width:1px;height:20px;background:#e2e8f0;margin:0 4px;}
#tbe-panel button.tbe-b{all:unset;box-sizing:border-box;cursor:pointer;height:28px;min-width:28px;padding:0 9px;border-radius:7px;background:#f1f5f9;color:#0f172a;font-size:12px;font-weight:600;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:1px solid #e2e8f0;white-space:nowrap;}
#tbe-panel button.tbe-b:hover{background:#e0f2fe;border-color:#7dd3fc;}
#tbe-panel button.tbe-b.on{background:#fef3c7;border-color:#f59e0b;color:#92400e;}
#tbe-panel button.tbe-b.danger{color:#b91c1c;}
#tbe-panel button.tbe-b.danger:hover{background:#fee2e2;border-color:#fca5a5;}
#tbe-panel button.tbe-t{all:unset;cursor:pointer;height:26px;padding:0 12px;border-radius:7px;font-size:12px;font-weight:700;display:inline-flex;align-items:center;background:rgba(255,255,255,.12);color:#fff;}
#tbe-panel button.tbe-t:hover{background:rgba(255,255,255,.22);}
#tbe-panel button.tbe-t.primary{background:#0d9488;}
#tbe-panel button.tbe-t.primary:hover{background:#14b8a6;}
#tbe-panel input[type=text],#tbe-panel input[type=number],#tbe-panel select{height:28px;border:1px solid #cbd5e1;border-radius:7px;padding:0 8px;font-size:12px;background:#fff;color:#0f172a;outline:none;}
#tbe-panel input[type=text]:focus,#tbe-panel input[type=number]:focus,#tbe-panel select:focus{border-color:#0d9488;box-shadow:0 0 0 2px rgba(13,148,136,.2);}
#tbe-panel input:disabled{background:#f8fafc;color:#94a3b8;}
#tbe-panel input[type=number]{width:58px;}
#tbe-panel .tbe-color{display:inline-flex;align-items:center;gap:3px;height:28px;padding:0 6px;border:1px solid #e2e8f0;border-radius:7px;background:#f1f5f9;font-size:12px;font-weight:600;cursor:pointer;}
#tbe-panel .tbe-color input{width:22px;height:20px;border:0;padding:0;background:none;cursor:pointer;}
#tbe-panel .tbe-info{font-size:11px;color:#475569;background:#f8fafc;border:1px solid #e2e8f0;border-radius:7px;padding:5px 8px;min-width:150px;}
#tbe-panel .tbe-info .warn{color:#b45309;font-weight:700;}
#tbe-panel .tbe-hint{font-size:10.5px;color:#64748b;border-top:1px dashed #e2e8f0;padding-top:5px;}
#tbe-panel .tbe-hint kbd{background:#f1f5f9;border:1px solid #cbd5e1;border-radius:4px;padding:0 4px;font-size:10px;font-family:inherit;}
#tbe-toast{position:fixed;left:50%;top:18px;transform:translateX(-50%);background:#0f172a;color:#fff;padding:10px 16px;border-radius:10px;font-size:13px;font-weight:600;z-index:2147483647;box-shadow:0 10px 30px rgba(0,0,0,.3);opacity:0;transition:opacity .2s;pointer-events:none;max-width:90vw;text-align:center;}
#tbe-toast.show{opacity:1;}
#tbe-launch{position:fixed;left:14px;bottom:14px;z-index:2147483600;all:unset;}
`;

  const PANEL_HTML = `
<div id="tbe-hover"></div>
<div id="tbe-sel"><span class="tbe-tag"></span><button type="button" class="tbe-grip" title="끌어서 이동">✥</button><span class="tbe-resize" title="끌어서 크기 조절"></span></div>
<div id="tbe-panel">
  <div class="tbe-title">
    <b>✏️ 홈페이지 편집도구</b>
    <span class="tbe-status" id="tbe-status"></span>
    <span class="tbe-sp"></span>
    <button type="button" class="tbe-t primary" data-act="save" title="Ctrl+S">💾 저장</button>
    <button type="button" class="tbe-t" data-act="collapse" title="접기/펼치기">▼</button>
    <button type="button" class="tbe-t" data-act="exit" title="편집 끝내기 (Ctrl+Shift+E)">✕</button>
  </div>
  <div class="tbe-body">
    <div class="tbe-row">
      <span class="tbe-lbl">글자</span>
      <button type="button" class="tbe-b" data-act="bold" title="굵게 (Ctrl+B)"><b>B</b></button>
      <button type="button" class="tbe-b" data-act="italic" title="기울임 (Ctrl+I)"><i>I</i></button>
      <button type="button" class="tbe-b" data-act="underline" title="밑줄 (Ctrl+U)"><u>U</u></button>
      <button type="button" class="tbe-b" data-act="strike" title="취소선"><s>S</s></button>
      <span class="tbe-div"></span>
      <button type="button" class="tbe-b" data-act="sizeDown" title="글자 작게">가−</button>
      <input type="number" id="tbe-size" min="6" max="200" title="글자 크기(px)">
      <button type="button" class="tbe-b" data-act="sizeUp" title="글자 크게">가+</button>
      <span class="tbe-div"></span>
      <label class="tbe-color" title="글자색">글자색 <input type="color" id="tbe-color" value="#121331"></label>
      <label class="tbe-color" title="형광펜(배경색)">배경색 <input type="color" id="tbe-bg" value="#fef08a"></label>
      <span class="tbe-div"></span>
      <button type="button" class="tbe-b" data-act="alignLeft" title="왼쪽 정렬">⇤ 왼쪽</button>
      <button type="button" class="tbe-b" data-act="alignCenter" title="가운데 정렬">↔ 가운데</button>
      <button type="button" class="tbe-b" data-act="alignRight" title="오른쪽 정렬">⇥ 오른쪽</button>
      <span class="tbe-div"></span>
      <button type="button" class="tbe-b" data-act="link" title="링크 걸기">🔗 링크</button>
      <button type="button" class="tbe-b" data-act="clear" title="서식 지우기">서식 지우기</button>
    </div>
    <div class="tbe-row">
      <span class="tbe-lbl">개체</span>
      <button type="button" class="tbe-b" data-act="parent" title="감싸고 있는 바깥 상자 선택">⬚ 바깥 상자 선택</button>
      <button type="button" class="tbe-b" data-act="duplicate" title="복제 (Ctrl+D)">⧉ 복제</button>
      <button type="button" class="tbe-b" data-act="up" title="순서를 앞으로">▲ 앞으로</button>
      <button type="button" class="tbe-b" data-act="down" title="순서를 뒤로">▼ 뒤로</button>
      <button type="button" class="tbe-b danger" data-act="remove" title="삭제 (Delete)">🗑 삭제</button>
      <span class="tbe-div"></span>
      <button type="button" class="tbe-b" data-act="addText" title="선택한 요소 뒤에 새 글상자 추가">＋ 텍스트 추가</button>
      <button type="button" class="tbe-b" data-act="addImage" title="선택한 요소 뒤에 그림 추가">＋ 그림 추가</button>
      <button type="button" class="tbe-b" data-act="replaceImage" title="선택한 그림을 다른 파일로 교체">🖼 그림 바꾸기</button>
      <button type="button" class="tbe-b" data-act="resetBox" title="이동·크기 변경 취소">↺ 위치·크기 원래대로</button>
      <span class="tbe-div"></span>
      <button type="button" class="tbe-b" data-act="undo" title="실행 취소 (Ctrl+Z)">↶ 취소</button>
      <button type="button" class="tbe-b" data-act="redo" title="다시 실행 (Ctrl+Y)">↷ 다시</button>
    </div>
    <div class="tbe-row">
      <span class="tbe-lbl">세부항목</span>
      <select id="tbe-popup" title="버튼을 눌러야 나오는 팝업을 바로 열어서 수정"></select>
      <button type="button" class="tbe-b" data-act="closePopups">✕ 팝업 모두 닫기</button>
      <button type="button" class="tbe-b" data-act="interact" title="켜면 버튼/메뉴가 실제로 눌립니다">🖱 클릭 동작: 꺼짐</button>
      <label style="display:inline-flex;align-items:center;gap:4px;font-size:11px;color:#334155;margin-left:4px;" title="상단 메뉴·모바일 메뉴·하단 정보를 고치면 다른 페이지에도 똑같이 반영">
        <input type="checkbox" id="tbe-sync" checked> 메뉴·하단정보는 모든 페이지에 적용
      </label>
    </div>
    <div class="tbe-row">
      <span class="tbe-lbl">선택 항목</span>
      <span class="tbe-info" id="tbe-info">아무것도 선택되지 않음</span>
      <input type="text" id="tbe-href" placeholder="링크 주소" style="width:220px" title="선택한 링크가 이동할 주소">
      <input type="text" id="tbe-alt" placeholder="그림 설명(alt)" style="width:150px" title="그림 대체 텍스트">
      <input type="number" id="tbe-width" placeholder="너비" title="너비(px)" style="width:70px"> <span style="font-size:11px;color:#64748b">px</span>
    </div>
    <div class="tbe-hint">
      <kbd>클릭</kbd> 선택·글자 바로 수정 &nbsp; <kbd>더블클릭</kbd> 상자 안 글자 수정 &nbsp; <kbd>Alt</kbd>+<kbd>클릭</kbd> 버튼 실제 동작(메뉴·팝업 열기) &nbsp;
      <kbd>✥</kbd>·그림 끌기: 이동 &nbsp; <kbd>□</kbd> 모서리: 크기 &nbsp; <kbd>방향키</kbd> 미세이동 &nbsp; <kbd>Delete</kbd> 삭제 &nbsp; <kbd>Esc</kbd> 선택 해제 &nbsp; <kbd>Ctrl+Z/Y</kbd> &nbsp; <kbd>Ctrl+S</kbd> 저장
    </div>
  </div>
</div>
<input type="file" id="tbe-file" accept="image/*" style="display:none">
<div id="tbe-toast"></div>
`;

  let toastTimer = null;
  function toast(msg, ms) {
    const t = UI.root && UI.root.querySelector("#tbe-toast");
    if (!t) { console.log("[편집도구] " + msg); return; }
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove("show"), ms || 2600);
  }

  function buildUI() {
    const style = document.createElement("style");
    style.id = "tbe-style";
    style.textContent = CSS;
    document.head.appendChild(style);

    const root = document.createElement("div");
    root.id = "tbe-root";
    root.innerHTML = PANEL_HTML;
    document.body.appendChild(root);
    UI.root = root;
    UI.panel = root.querySelector("#tbe-panel");
    UI.sel = root.querySelector("#tbe-sel");
    UI.hover = root.querySelector("#tbe-hover");

    // 패널 위치 복원
    try {
      const pos = JSON.parse(localStorage.getItem("tbe-panel-pos") || "null");
      if (pos && pos.left >= 0 && pos.top >= 0 && pos.left < innerWidth - 60 && pos.top < innerHeight - 30) {
        UI.panel.classList.add("moved");
        UI.panel.style.left = pos.left + "px";
        UI.panel.style.top = pos.top + "px";
        UI.panel.style.bottom = "auto";
      }
    } catch (e) { /* 무시 */ }

    // 버튼 누를 때 글자 선택이 풀리지 않도록
    UI.panel.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) e.preventDefault();
    });
    UI.panel.addEventListener("click", (e) => {
      const b = e.target.closest("[data-act]");
      if (!b) return;
      const act = b.getAttribute("data-act");
      const map = {
        sizeUp: () => cmds.sizeStep(2), sizeDown: () => cmds.sizeStep(-2),
        alignLeft: () => cmds.align("left"), alignCenter: () => cmds.align("center"), alignRight: () => cmds.align("right")
      };
      (map[act] || cmds[act] || (() => { }))();
    });

    // 패널 끌어서 옮기기
    const title = UI.panel.querySelector(".tbe-title");
    title.addEventListener("mousedown", (e) => {
      if (e.target.closest("button")) return;
      e.preventDefault();
      const r = UI.panel.getBoundingClientRect();
      const ox = e.clientX - r.left, oy = e.clientY - r.top;
      UI.panel.classList.add("moved");
      const mm = (ev) => {
        const left = Math.max(0, Math.min(innerWidth - 80, ev.clientX - ox));
        const top = Math.max(0, Math.min(innerHeight - 36, ev.clientY - oy));
        UI.panel.style.left = left + "px";
        UI.panel.style.top = top + "px";
        UI.panel.style.bottom = "auto";
      };
      const mu = () => {
        window.removeEventListener("mousemove", mm);
        window.removeEventListener("mouseup", mu);
        const rr = UI.panel.getBoundingClientRect();
        localStorage.setItem("tbe-panel-pos", JSON.stringify({ left: Math.round(rr.left), top: Math.round(rr.top) }));
      };
      window.addEventListener("mousemove", mm);
      window.addEventListener("mouseup", mu);
    });
    title.addEventListener("dblclick", (e) => {
      if (e.target.closest("button")) return;
      localStorage.removeItem("tbe-panel-pos");
      UI.panel.classList.remove("moved");
      UI.panel.style.left = UI.panel.style.top = UI.panel.style.bottom = "";
    });

    // 입력칸들
    const q = (s) => root.querySelector(s);
    q("#tbe-size").addEventListener("change", (e) => { const v = parseFloat(e.target.value); if (v) cmds.fontSize(v); });
    q("#tbe-color").addEventListener("change", (e) => cmds.color(e.target.value));
    q("#tbe-bg").addEventListener("change", (e) => cmds.bg(e.target.value));
    q("#tbe-href").addEventListener("change", (e) => {
      if (!S.linkEl) return;
      changeAttr(S.linkEl, "href", e.target.value.trim());
      toast("링크 주소를 바꿨습니다.");
    });
    q("#tbe-alt").addEventListener("change", (e) => {
      if (!S.sel || S.sel.tagName !== "IMG") return;
      changeAttr(S.sel, "alt", e.target.value);
    });
    q("#tbe-width").addEventListener("change", (e) => {
      if (!S.sel) return;
      const v = parseFloat(e.target.value);
      changeStyle(S.sel, (s, cs) => {
        if (!v) { s.width = ""; return; }
        if (cs.display === "inline") s.display = "inline-block";
        s.width = Math.round(v) + "px";
        s.maxWidth = "none";
        if (S.sel.tagName === "IMG") s.height = "auto";
      });
      updateOverlay();
    });
    const popupSel = q("#tbe-popup");
    popupSel.addEventListener("mousedown", fillPopupSelect);
    popupSel.addEventListener("focus", fillPopupSelect);
    popupSel.addEventListener("change", (e) => {
      if (e.target.value) openPopup(e.target.value);
      e.target.value = "";
    });
    fillPopupSelect();

    // 이동/크기 손잡이
    UI.sel.querySelector(".tbe-grip").addEventListener("mousedown", (e) => beginDrag(e, S.sel, "move"));
    UI.sel.querySelector(".tbe-resize").addEventListener("mousedown", (e) => beginDrag(e, S.sel, "resize"));
  }

  function setSizeBox(px) {
    const b = UI.root && UI.root.querySelector("#tbe-size");
    if (b && document.activeElement !== b) b.value = px ? Math.round(px) : "";
  }

  function refreshProps() {
    if (!UI.root) return;
    const q = (s) => UI.root.querySelector(s);
    const el = S.sel;
    const info = q("#tbe-info"), href = q("#tbe-href"), alt = q("#tbe-alt"), width = q("#tbe-width");
    if (!el || !el.isConnected) {
      info.textContent = "아무것도 선택되지 않음 — 수정할 곳을 클릭하세요";
      href.value = ""; href.disabled = true;
      alt.value = ""; alt.disabled = true;
      width.value = ""; width.disabled = true;
      S.linkEl = null;
      setSizeBox(null);
      return;
    }
    const r = resolve(el);
    let txt = tagName(el);
    if (S.editing) txt += " · 글자 수정 중";
    const path = [];
    for (let c = el.parentElement, i = 0; c && c !== document.body && i < 3; c = c.parentElement, i++) path.push(tagName(c));
    if (path.length) txt += "  ‹ " + path.join(" ‹ ");
    info.innerHTML = "";
    info.appendChild(document.createTextNode(txt));
    if (r.kind === "dynamic") {
      const w = document.createElement("span");
      w.className = "warn";
      w.textContent = "  ⚠ 자동으로 채워지는 영역 – 글자만 저장됩니다";
      info.appendChild(w);
    } else if (r.kind === "modal") {
      const w = document.createElement("span");
      w.className = "warn";
      w.style.color = "#0d9488";
      w.textContent = "  · 팝업 내용 (모든 페이지 공통)";
      info.appendChild(w);
    }
    S.linkEl = el.tagName === "A" ? el : el.closest("a");
    if (S.linkEl && isUI(S.linkEl)) S.linkEl = null;
    href.disabled = !S.linkEl;
    href.value = S.linkEl ? S.linkEl.getAttribute("href") || "" : "";
    alt.disabled = el.tagName !== "IMG";
    alt.value = el.tagName === "IMG" ? el.getAttribute("alt") || "" : "";
    width.disabled = false;
    if (document.activeElement !== width) width.value = Math.round(el.getBoundingClientRect().width);
    setSizeBox(parseFloat(getComputedStyle(el).fontSize));
  }

  async function updateStatus() {
    if (!UI.root) return;
    const st = UI.root.querySelector("#tbe-status");
    const ok = await serverOk();
    const n = H.ptr;
    st.innerHTML = "";
    const a = document.createElement("span");
    a.textContent = (ok ? "🟢 저장 가능" : "🔴 미리보기 전용(저장하려면 '홈페이지 편집기 실행.bat'으로 열기)") + "  ·  " + PAGE + "  ·  ";
    st.appendChild(a);
    const b = document.createElement("span");
    if (H.ptr) { b.className = "dirty"; b.textContent = "저장 안 된 변경 " + n + "건"; }
    else b.textContent = "변경 없음";
    st.appendChild(b);
  }

  function place(box, rect) {
    box.style.display = "block";
    box.style.left = rect.left - 2 + "px";
    box.style.top = rect.top - 2 + "px";
    box.style.width = rect.width + 4 + "px";
    box.style.height = rect.height + 4 + "px";
  }
  function updateOverlay() {
    if (!UI.root) return;
    const el = S.sel;
    if (el && el.isConnected && !S.interact) {
      const r = el.getBoundingClientRect();
      place(UI.sel, r);
      UI.sel.classList.toggle("editing", !!S.editing);
      UI.sel.classList.toggle("inside", r.top < 26);
      UI.sel.querySelector(".tbe-tag").textContent = tagName(el) + (S.editing ? " ✎ 입력 중" : "");
    } else UI.sel.style.display = "none";
    const h = S.hover;
    if (h && h.isConnected && h !== el && !S.interact) place(UI.hover, h.getBoundingClientRect());
    else UI.hover.style.display = "none";
  }
  let rafId = 0;
  function loop() {
    if (!S.on) return;
    updateOverlay();
    rafId = requestAnimationFrame(loop);
  }

  /* =================================================================
   * 6. 이벤트
   * ================================================================= */
  function onClickCapture(e) {
    if (!S.on || isUI(e.target)) return;
    if (S.interact || e.altKey) return; // 실제 동작 허용
    e.preventDefault();
    e.stopImmediatePropagation();
    if (S.justDragged) return;
    const t = pickTarget(e.target);
    if (!t) return;
    if (S.editing && S.editing.contains(t)) return;
    select(t);
    if (isTextual(t)) startEdit(t, e.clientX, e.clientY);
  }
  function onDblClickCapture(e) {
    if (!S.on || isUI(e.target) || S.interact || e.altKey) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    const t = pickTarget(e.target);
    if (!t || (S.editing && S.editing.contains(t))) return;
    if (t.tagName === "IMG" || isLucideSvg(t)) return cmds.replaceImage();
    select(t);
    startEdit(t, e.clientX, e.clientY);
  }
  function onMouseDownCapture(e) {
    if (!S.on || isUI(e.target) || S.interact || e.altKey || e.button !== 0) return;
    const t = pickTarget(e.target);
    if (!t) return;
    if (S.editing && S.editing.contains(t)) return;
    if (t.tagName === "IMG" || isLucideSvg(t)) {
      e.preventDefault();
      select(t);
      beginDrag(e, t, "move");
    }
  }
  function blockEvent(e) {
    if (!S.on || isUI(e.target) || S.interact || e.altKey) return;
    if (e.type === "submit") { e.preventDefault(); e.stopImmediatePropagation(); }
  }
  function onMouseMove(e) {
    if (!S.on || S.interact) return;
    const t = isUI(e.target) ? null : pickTarget(e.target);
    if (t !== S.hover) { S.hover = t; }
  }
  function onKeyDown(e) {
    const k = e.key;
    if (e.ctrlKey && e.shiftKey && (k === "E" || k === "e")) {
      e.preventDefault();
      S.on ? deactivate() : activate();
      return;
    }
    if (!S.on) return;
    if ((e.ctrlKey || e.metaKey) && (k === "s" || k === "S")) {
      e.preventDefault(); e.stopImmediatePropagation();
      saveAll();
      return;
    }
    if (isUI(e.target)) return;
    const ae = document.activeElement;
    const typingInForm = ae && /^(INPUT|TEXTAREA|SELECT)$/.test(ae.tagName) && !isUI(ae);
    if (S.editing) {
      if (k === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); commitEdit(); refreshProps(); return; }
      if (k === "Enter") {
        e.preventDefault(); e.stopImmediatePropagation();
        if (!document.execCommand("insertLineBreak")) document.execCommand("insertHTML", false, "<br>");
        return;
      }
      if (k === " " && S.editing.closest("button, a, [role=button]")) {
        e.preventDefault(); e.stopImmediatePropagation();
        document.execCommand("insertText", false, " ");
        return;
      }
      e.stopPropagation();
      return; // 기본 입력 허용 (Ctrl+Z 도 입력칸 안에서 동작)
    }
    if (typingInForm) return;
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && (k === "z" || k === "Z")) { e.preventDefault(); undo(); return; }
    if ((e.ctrlKey || e.metaKey) && ((k === "y" || k === "Y") || (e.shiftKey && (k === "z" || k === "Z")))) { e.preventDefault(); redo(); return; }
    if (!S.sel) return;
    if (k === "Delete" || k === "Backspace") { e.preventDefault(); e.stopImmediatePropagation(); cmds.remove(); return; }
    if (k === "Escape") { e.preventDefault(); e.stopImmediatePropagation(); deselect(); return; }
    if ((e.ctrlKey || e.metaKey) && (k === "d" || k === "D")) { e.preventDefault(); cmds.duplicate(); return; }
    if (k === "Enter" && isTextual(S.sel)) { e.preventDefault(); startEdit(S.sel); return; }
    const step = e.shiftKey ? 10 : 1;
    const arrows = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] };
    if (arrows[k]) { e.preventDefault(); nudge(arrows[k][0], arrows[k][1]); }
  }
  function onPaste(e) {
    if (!S.on || !S.editing || !S.editing.contains(e.target.nodeType === 1 ? e.target : e.target.parentElement)) return;
    e.preventDefault();
    const text = (e.clipboardData || window.clipboardData).getData("text/plain");
    document.execCommand("insertText", false, text);
  }
  function onDrop(e) {
    if (!S.on || isUI(e.target)) return;
    e.preventDefault();
  }
  function onSelectionChange() {
    if (!S.editing) return;
    const s = getSelection();
    if (s.rangeCount && S.editing.contains(s.anchorNode)) S.savedRange = s.getRangeAt(0).cloneRange();
  }
  function onBeforeUnload(e) {
    if (S.on && H.ptr && !S.saving) {
      e.preventDefault();
      e.returnValue = "";
    }
  }

  const listeners = [
    [window, "click", onClickCapture, true],
    [window, "dblclick", onDblClickCapture, true],
    [window, "mousedown", onMouseDownCapture, true],
    [window, "submit", blockEvent, true],
    [window, "mousemove", onMouseMove, { passive: true, capture: true }],
    [window, "paste", onPaste, true],
    [window, "drop", onDrop, true],
    [window, "dragover", onDrop, true],
    [document, "selectionchange", onSelectionChange, false],
    [window, "beforeunload", onBeforeUnload, false]
  ];
  window.addEventListener("keydown", onKeyDown, true);

  function activate() {
    if (S.on) return;
    S.on = true;
    document.documentElement.classList.add("tbe-on");
    if (!UI.root) buildUI();
    else { document.body.appendChild(UI.root); document.head.appendChild(document.getElementById("tbe-style") || document.createElement("style")); }
    UI.root.style.display = "";
    listeners.forEach(([t, ev, fn, opt]) => t.addEventListener(ev, fn, opt));
    try { sessionStorage.setItem("tbe-on", "1"); } catch (e) { /* 무시 */ }
    const launch = document.getElementById("tbe-launch");
    if (launch) launch.remove();
    updateStatus();
    refreshProps();
    loop();
    try {
      const y = sessionStorage.getItem("tbe-scroll");
      if (y) { sessionStorage.removeItem("tbe-scroll"); setTimeout(() => window.scrollTo(0, parseFloat(y)), 60); }
      const msg = sessionStorage.getItem("tbe-msg");
      if (msg) { sessionStorage.removeItem("tbe-msg"); setTimeout(() => toast(msg, 4000), 200); }
      else toast("편집 모드입니다. 수정할 곳을 클릭하세요.");
    } catch (e) { /* 무시 */ }
  }
  function deactivate() {
    if (!S.on) return;
    if (H.ptr && !S.saving && !confirm("저장하지 않은 변경사항이 있습니다. 그래도 편집을 끝낼까요?\n(화면에는 남아 있지만 새로고침하면 사라집니다)")) return;
    commitEdit();
    deselect();
    S.on = false;
    cancelAnimationFrame(rafId);
    listeners.forEach(([t, ev, fn, opt]) => t.removeEventListener(ev, fn, opt));
    document.documentElement.classList.remove("tbe-on");
    if (UI.root) UI.root.style.display = "none";
    try { sessionStorage.removeItem("tbe-on"); } catch (e) { /* 무시 */ }
    showLauncher();
  }
  function showLauncher() {
    if (!/^(localhost|127\.0\.0\.1)$/.test(location.hostname) || document.getElementById("tbe-launch")) return;
    const b = document.createElement("button");
    b.id = "tbe-launch";
    b.type = "button";
    b.textContent = "✏️ 편집";
    b.title = "편집도구 열기 (Ctrl+Shift+E)";
    b.style.cssText = "position:fixed;left:14px;bottom:14px;z-index:2147483600;background:#121331;color:#fff;border:0;border-radius:999px;padding:10px 16px;font:700 13px 'Malgun Gothic',sans-serif;box-shadow:0 8px 24px rgba(0,0,0,.3);cursor:pointer;";
    b.addEventListener("click", (e) => { e.preventDefault(); e.stopPropagation(); activate(); });
    document.body.appendChild(b);
  }

  /* =================================================================
   * 7. 저장
   * ================================================================= */
  let serverState = null;
  async function serverOk() {
    if (location.protocol === "file:") return false;
    if (serverState !== null) return serverState;
    try {
      const r = await fetch("/__editor/ping", { method: "POST", cache: "no-store" });
      serverState = r.ok && (await r.text()).trim() === "ok";
    } catch (e) { serverState = false; }
    return serverState;
  }
  async function getText(path) {
    const r = await fetch(path + (path.indexOf("?") === -1 ? "?" : "&") + "_=" + Date.now(), { cache: "no-store" });
    if (!r.ok) throw new Error(path + " 파일을 읽지 못했습니다 (" + r.status + ")");
    return (await r.text()).replace(/\r\n/g, "\n");
  }
  async function writeFile(path, text, st) {
    const r = await fetch("/__editor/save?path=" + encodeURIComponent(path) + "&stamp=" + st, {
      method: "POST", headers: { "Content-Type": "text/plain; charset=utf-8" }, body: text
    });
    if (!r.ok) throw new Error(path + " 저장 실패: " + (await r.text()));
  }
  const parseHTML = (t) => new DOMParser().parseFromString(t, "text/html");
  const serialize = (doc) => "<!DOCTYPE html>\n" + doc.documentElement.outerHTML + "\n";

  // 화면 요소가 어디에 저장되어야 하는지 판단
  function resolve(el, parentHint) {
    let cur = el;
    if (cur && !cur.isConnected && !isMapped(cur)) cur = parentHint || null;
    while (cur && cur !== document.body && cur !== document.documentElement) {
      if (isMapped(cur)) return { kind: "static", root: cur };
      if (created.has(cur)) { cur = cur.parentElement; continue; }
      const top = topOf(cur);
      if (injectedRoots.has(top)) {
        let dyn = false;
        for (let c = cur; c; c = c.parentElement) { if (jsMutated.has(c)) { dyn = true; break; } if (c === top) break; }
        return { kind: dyn ? "dynamic" : "modal", root: top, el: cur };
      }
      return { kind: "dynamic", root: null, el: cur };
    }
    return { kind: "none" };
  }

  // lucide 아이콘(svg)을 원래 <i data-lucide> 로 되돌림
  const SVG_SKIP = new Set(["xmlns", "width", "height", "viewbox", "fill", "stroke", "stroke-width", "stroke-linecap",
    "stroke-linejoin", "class", "data-lucide", "aria-hidden"]);
  function iconFromSvg(svg, doc) {
    const i = doc.createElement("i");
    let name = svg.getAttribute("data-lucide");
    if (!name) { const c = Array.prototype.find.call(svg.classList, (x) => x.indexOf("lucide-") === 0); name = c ? c.slice(7) : ""; }
    i.setAttribute("data-lucide", name);
    Array.prototype.forEach.call(svg.attributes, (a) => {
      if (!SVG_SKIP.has(a.name.toLowerCase()) && a.name.indexOf("data-tbe") !== 0) i.setAttribute(a.name, a.value);
    });
    const cls = Array.prototype.filter.call(svg.classList, (c) => c !== "lucide" && c.indexOf("lucide-") !== 0 && c.indexOf("tbe-") !== 0);
    if (cls.length) i.setAttribute("class", cls.join(" "));
    return i;
  }
  function stripEditorAttrs(el) {
    el.removeAttribute("contenteditable");
    el.removeAttribute("spellcheck");
    Array.prototype.slice.call(el.attributes).forEach((a) => { if (a.name.indexOf("data-tbe") === 0) el.removeAttribute(a.name); });
    if (el.classList && el.classList.length) {
      Array.prototype.slice.call(el.classList).forEach((c) => { if (c.indexOf("tbe-") === 0) el.classList.remove(c); });
      if (!el.getAttribute("class").trim()) el.removeAttribute("class");
    }
  }
  function hasForeignChildren(live) {
    return Array.prototype.some.call(live.children, (c) => !isMapped(c) && !created.has(c) && !isLucideSvg(c) && !isUI(c));
  }
  // 화면 요소 → 저장용 깨끗한 HTML 노드 (스크립트가 바꾼 상태는 원본으로 되돌림)
  function buildClean(live, ctx, inside) {
    const doc = ctx.doc;
    if (live.nodeType === 3) return doc.createTextNode(live.data);
    if (live.nodeType === 8) return doc.createComment(live.data);
    if (live.nodeType !== 1 || isUI(live) || live.id === "tbe-launch") return null;
    if (isLucideSvg(live) && !isMapped(live)) return iconFromSvg(live, doc);
    const src = ctx.srcOf(live);
    const edited = inside || htmlEdited.has(live);
    if (src && !edited && hasForeignChildren(live)) return src.cloneNode(true);
    const el = doc.importNode(live, false);
    if (src && !edited) {
      Array.prototype.slice.call(el.attributes).forEach((a) => el.removeAttribute(a.name));
      Array.prototype.forEach.call(src.attributes, (a) => el.setAttribute(a.name, a.value));
      const t = attrTouched.get(live);
      if (t) t.forEach((n) => setAttr(el, n, live.getAttribute(n)));
    }
    stripEditorAttrs(el);
    if (src && !edited && live.children.length === 0 && src.children.length === 0) {
      el.textContent = src.textContent;
      return el;
    }
    const kids = live.tagName === "TEMPLATE" ? live.content.childNodes : live.childNodes;
    Array.prototype.forEach.call(kids, (ch) => {
      const c = buildClean(ch, ctx, edited);
      if (c) (el.tagName === "TEMPLATE" ? el.content : el).appendChild(c);
    });
    return el;
  }

  function opTargets(op, out) {
    out = out || [];
    switch (op.type) {
      case "html": out.push({ el: op.el, op }); break;
      case "attr": out.push({ el: op.el, op }); break;
      case "remove": out.push({ el: op.el, parent: op.parent, op }); break;
      case "insert": out.push({ el: op.el, parent: op.parent, op }); break;
      case "move": out.push({ el: op.parent, op }); break;
      case "batch": op.ops.forEach((o) => opTargets(o, out)); break;
    }
    return out;
  }

  async function saveAll() {
    if (S.saving) return;
    commitEdit();
    if (!H.ptr) return toast("저장할 변경사항이 없습니다.");
    if (!(await serverOk())) {
      alert("지금은 미리보기 전용이라 파일에 저장할 수 없습니다.\n\n홈페이지 폴더의 '홈페이지 편집기 실행.bat' 을 더블클릭해서 연 화면에서 수정하면 저장됩니다.");
      return;
    }
    S.saving = true;
    toast("저장 중입니다…", 10000);
    try {
      /* ---- 1) 분류 ---- */
      const statics = new Set();
      const modalInfo = new Map();   // root -> {complex, texts: Map(el -> first html op)}
      const dynTexts = new Map();    // el -> first html op
      let unsupported = 0;
      H.list.slice(0, H.ptr).forEach((op) => {
        opTargets(op).forEach((t) => {
          const r = resolve(t.el, t.parent);
          if (r.kind === "static") statics.add(r.root);
          else if (r.kind === "modal") {
            let mi = modalInfo.get(r.root);
            if (!mi) { mi = { complex: false, texts: new Map() }; modalInfo.set(r.root, mi); }
            if (t.op.type === "html" && r.el === t.el) { if (!mi.texts.has(t.el)) mi.texts.set(t.el, t.op); }
            else mi.complex = true;
          } else if (r.kind === "dynamic") {
            if (t.op.type === "html" && r.el === t.el) { if (!dynTexts.has(t.el)) dynTexts.set(t.el, t.op); }
            else unsupported++;
          }
        });
      });

      const st = stamp();
      const writes = [];
      const report = [];
      let editsChanged = false;

      /* ---- 2) 현재 페이지 HTML ---- */
      const pageText = await getText(PAGE);
      if (statics.size) {
        const srcDoc = parseHTML(pageText), priDoc = parseHTML(pageText);
        const srcEls = Array.prototype.slice.call(srcDoc.body.getElementsByTagName("*"));
        const priEls = Array.prototype.slice.call(priDoc.body.getElementsByTagName("*"));
        if (srcEls.length < EARLY.length) throw new Error("원본 파일 구조가 화면과 다릅니다. (다른 곳에서 파일이 수정되었을 수 있습니다) 새로고침 후 다시 수정해 주세요.");
        for (let i = 0; i < EARLY.length; i++) {
          if (srcEls[i].tagName !== EARLY[i].tagName) throw new Error("원본 파일 구조가 화면과 다릅니다. (다른 곳에서 파일이 수정되었을 수 있습니다) 새로고침 후 다시 수정해 주세요.");
        }
        const srcOf = (el) => { const i = EARLY_INDEX.get(el); return i == null ? null : srcEls[i]; };
        const ctx = { doc: srcDoc, srcOf };
        const rootSrc = new Set(Array.from(statics).map(srcOf));
        const roots = Array.from(statics).filter((r) => {
          for (let p = srcOf(r).parentElement; p; p = p.parentElement) if (rootSrc.has(p)) return false;
          return true;
        });
        const syncOn = UI.root.querySelector("#tbe-sync").checked;
        const syncItems = [];
        roots.forEach((r) => {
          const s = srcOf(r);
          const pri = priEls[EARLY_INDEX.get(r)];
          const newNode = r.isConnected ? buildClean(r, ctx, false) : null;
          const anchor = pri.closest("#main-header, #mobile-menu, footer");
          if (syncOn && anchor) {
            const path = [];
            for (let c = pri; c !== anchor; c = c.parentElement) path.unshift(Array.prototype.indexOf.call(c.parentElement.children, c));
            syncItems.push({
              anchorSel: anchor.id ? "#" + anchor.id : "footer", path,
              origOuter: pri.outerHTML, origInner: pri.innerHTML,
              origTag: pri.tagName, origSrc: pri.getAttribute("src"), origAlt: pri.getAttribute("alt"),
              newNode
            });
          }
          if (newNode) s.replaceWith(newNode); else s.remove();
        });
        writes.push({ path: PAGE, text: serialize(srcDoc) });

        // 다른 페이지에도 메뉴·하단정보 동일 적용
        if (syncItems.length) {
          let pages = [];
          try { pages = (await getText("/__editor/pages")).split("\n").map((x) => x.trim()).filter((x) => /\.html?$/i.test(x) && x !== PAGE); } catch (e) { /* 무시 */ }
          let synced = 0, skipped = 0;
          for (const p of pages) {
            let doc;
            try { doc = parseHTML(await getText(p)); } catch (e) { continue; }
            const plan = [];
            syncItems.forEach((it) => {
              let tgt = doc.querySelector(it.anchorSel);
              for (let i = 0; tgt && i < it.path.length; i++) tgt = tgt.children[it.path[i]];
              if (!tgt) { skipped++; return; }
              if (tgt.outerHTML === it.origOuter) plan.push({ tgt, mode: "outer", it });
              else if (it.origTag === "IMG" && tgt.tagName === "IMG" && it.newNode && it.newNode.tagName === "IMG" && tgt.getAttribute("src") === it.origSrc) {
                plan.push({ tgt, mode: "img", it });
              } else if (it.newNode && it.origInner !== "" && tgt.innerHTML === it.origInner) plan.push({ tgt, mode: "inner", it });
              else skipped++;
            });
            if (!plan.length) continue;
            plan.forEach(({ tgt, mode, it }) => {
              if (!it.newNode) tgt.remove();
              else if (mode === "outer") tgt.replaceWith(doc.importNode(it.newNode, true));
              else if (mode === "img") {
                ["src", "style", "width", "height"].forEach((a) => setAttr(tgt, a, it.newNode.getAttribute(a)));
                if (it.newNode.getAttribute("alt") !== it.origAlt) setAttr(tgt, "alt", it.newNode.getAttribute("alt"));
              } else {
                const imp = doc.importNode(it.newNode, true);
                tgt.replaceChildren.apply(tgt, Array.prototype.slice.call(imp.childNodes));
              }
              synced++;
            });
            writes.push({ path: p, text: serialize(doc) });
          }
          if (synced) report.push("메뉴/하단정보 " + synced + "곳을 다른 페이지에도 적용");
          if (skipped) report.push("다른 페이지와 내용이 달라 " + skipped + "곳은 이 페이지에만 적용");
        }
      }

      /* ---- 3) 팝업 / 자동 생성 영역 ---- */
      const lit = { files: null, pageText };
      async function loadLit() {
        if (lit.files) return;
        lit.files = [];
        for (const p of ["assets/js/main.js", "assets/js/projects-data.js"]) {
          try { const t = await getText(p); lit.files.push({ path: p, text: t, orig: t }); } catch (e) { /* 없음 */ }
        }
      }
      const countOcc = (hay, needle) => { let n = 0, i = 0; while ((i = hay.indexOf(needle, i)) !== -1) { n++; i += needle.length; } return n; };
      function litPatch(fromText, toText) {
        const from = fromText.trim(), to = toText.trim();
        if (!from) return false;
        if (from === to) return true;
        if (/["'`\\$<>&{}]/.test(to)) return false;
        if (to.indexOf("\n") !== -1 && from.indexOf("\n") === -1) return false;
        let total = countOcc(lit.pageText, from), hit = null;
        lit.files.forEach((f) => { const c = countOcc(f.text, from); if (c) { total += c; hit = f; } });
        if (total !== 1 || !hit) return false;
        const i = hit.text.indexOf(from);
        hit.text = hit.text.slice(0, i) + to + hit.text.slice(i + from.length);
        return true;
      }
      const looseCtx = { doc: document, srcOf: () => null };

      for (const [root, mi] of modalInfo) {
        let done = false;
        if (!mi.complex && mi.texts.size) {
          await loadLit();
          const snap = lit.files.map((f) => f.text);
          let ok = true;
          for (const [el, op] of mi.texts) {
            if (!(op.beforePure && el.children.length === 0 && litPatch(op.beforeText, el.textContent))) { ok = false; break; }
          }
          if (ok) done = true;
          else lit.files.forEach((f, i) => { f.text = snap[i]; });
        }
        if (!done && root.id) {
          const c = buildClean(root, looseCtx, true);
          c.setAttribute("class", injectedOrigClass[root.id] != null ? injectedOrigClass[root.id] : (c.getAttribute("class") || "") + " hidden");
          EDITS.modals[root.id] = c.outerHTML;
          editsChanged = true;
        }
        report.push("팝업 '" + (POPUP_NAMES[root.id] || root.id) + "' 수정 반영");
      }

      for (const [el, op] of dynTexts) {
        const nowText = el.textContent;
        if (nowText.trim() === op.beforeText.trim() && el.innerHTML === op.before) continue;
        await loadLit();
        if (op.beforePure && el.children.length === 0 && litPatch(op.beforeText, nowText)) continue;
        const top = topOf(el);
        const inModal = injectedRoots.has(top);
        let scope = null;
        if (inModal) scope = top.id;
        else for (let c = el.parentElement; c && c !== document.body; c = c.parentElement) if (c.id) { scope = c.id; break; }
        const page = inModal ? null : PAGE;
        const tag = el.tagName.toLowerCase();
        const from = op.beforeText.trim();
        const to = buildClean(el, looseCtx, true).innerHTML;
        const entry = EDITS.texts.find((x) => x.scope === scope && x.page === page && x.tag === tag && x.toText === from);
        if (entry) { entry.to = to; entry.toText = nowText.trim(); }
        else EDITS.texts.push({ page, scope, tag, from, to, toText: nowText.trim() });
        editsChanged = true;
      }

      if (lit.files) lit.files.forEach((f) => { if (f.text !== f.orig) writes.push({ path: f.path, text: f.text }); });
      if (editsChanged) {
        writes.push({
          path: "assets/js/site-edits.js",
          text: "/* 홈페이지 편집도구가 자동으로 만드는 파일입니다. (팝업·자동생성 영역 수정사항)\n" +
            " * 수정사항을 모두 없애려면 아래를 window.SITE_EDITS = {\"modals\":{},\"texts\":[]}; 로 바꾸세요. */\n" +
            "window.SITE_EDITS = " + JSON.stringify(EDITS, null, 2) + ";\n"
        });
      }

      if (!writes.length) {
        S.saving = false;
        toast("저장할 내용이 없습니다.");
        return;
      }
      /* ---- 4) 파일 쓰기 ---- */
      for (const w of writes) await writeFile(w.path, w.text, st);

      let msg = "✅ 저장 완료 (" + writes.map((w) => w.path.split("/").pop()).join(", ") + ")";
      if (report.length) msg += "  ·  " + report.join("  ·  ");
      if (unsupported) msg += "  ·  ⚠ 자동 생성 영역의 이동/삭제 " + unsupported + "건은 저장되지 않았습니다";
      msg += "  ·  백업: _backup/editor_" + st;
      try {
        sessionStorage.setItem("tbe-scroll", String(window.scrollY));
        sessionStorage.setItem("tbe-msg", msg);
        sessionStorage.setItem("tbe-on", "1");
      } catch (e) { /* 무시 */ }
      toast(msg, 4000);
      H.list.length = 0;
      H.ptr = 0;
      setTimeout(() => location.reload(), 700);
    } catch (err) {
      S.saving = false;
      console.error(err);
      alert("저장 중 문제가 생겼습니다.\n\n" + (err && err.message ? err.message : err));
      toast("저장 실패", 3000);
    }
  }

  /* =================================================================
   * 8. 시작
   * ================================================================= */
  window.TobangEditor = { activate: () => activate(), deactivate: () => deactivate() };

  function boot() {
    if (EDITS.texts.length) applyTexts(document.body);
    let want = /(^|[?&])edit(=|&|$)/.test(location.search.slice(1));
    try { if (sessionStorage.getItem("tbe-on") === "1") want = true; } catch (e) { /* 무시 */ }
    if (want) activate();
    else showLauncher();
  }
  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", () => setTimeout(boot, 0));
  } else setTimeout(boot, 0);
})();
