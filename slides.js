(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  // Only run a slide clock while its section is visible and no player is open.
  function cycle(region, duration, step, sync) {
    let visible = !("IntersectionObserver" in window);
    let timer, stopped = false;
    function refresh() {
      clearTimeout(timer);
      const playing = visible && !document.hidden && !reduced.matches && !document.querySelector("dialog[open]");
      sync?.(playing);
      if (playing && !stopped) timer = setTimeout(() => { step(); refresh(); }, duration);
    }
    if ("IntersectionObserver" in window) {
      new IntersectionObserver(entries => {
        const item = entries[entries.length - 1];
        visible = item.isIntersecting && item.intersectionRatio >= .26;
        refresh();
      }, {threshold:[0, .26]}).observe(region);
    }
    const dialogs = new MutationObserver(refresh);
    document.querySelectorAll("dialog").forEach(d => dialogs.observe(d,{attributes:true,attributeFilter:["open"]}));
    document.addEventListener("visibilitychange",refresh);
    reduced.addEventListener?.("change",refresh);
    refresh();
    return {refresh, stop() {stopped = true; refresh();}};
  }

  function swipe(area, move) {
    let down = null, ignoreClick = 0;
    area.addEventListener("pointerdown", e => {
      if (!e.isPrimary || e.button !== 0) return;
      down = [e.clientX,e.clientY];
    });
    area.addEventListener("pointercancel", () => {down = null;});
    area.addEventListener("pointerup", e => {
      if (!down) return;
      const dx=e.clientX-down[0], dy=e.clientY-down[1];
      down=null;
      if (Math.abs(dx) < 32 || Math.abs(dx) <= Math.abs(dy)*1.25) return;
      ignoreClick = performance.now()+350;
      move(dx < 0 ? 1 : -1);
    });
    area.addEventListener("click", e => {
      if (e.detail && performance.now() < ignoreClick) {
        e.preventDefault();
        e.stopPropagation();
      }
    },true);
  }

  // The complete level descriptions stay readable as a list without JavaScript.
  function incomeChart(chart) {
    const tablist = chart.querySelector(".stage-tabs");
    const levels = [...chart.querySelectorAll(".lesson-levels li")];
    const wrap = n => (n + levels.length) % levels.length;
    let active = 0;
    const tabs = levels.map((level,i) => {
      const tab = document.createElement("button");
      tab.type = "button";
      tab.className = "stage-tab";
      tab.id = "stage-" + i;
      level.id = "level-" + i;
      tab.setAttribute("role","tab");
      tab.setAttribute("aria-controls",level.id);
      const term = level.querySelector(".lesson-rate span").textContent;
      const title = level.querySelector("h3").textContent;
      const range = level.querySelector(".lesson-rate b").firstChild.textContent.trim();
      tab.setAttribute("aria-label",title + ", " + term + ", " + range);
      const bar = document.createElement("span");
      bar.className = "stage-bar";
      const label = document.createElement("span");
      label.className = "stage-term";
      label.textContent = term.split(" ")[0] + " міс.";
      tab.append(bar,label);
      tablist.append(tab);
      level.setAttribute("role","tabpanel");
      level.setAttribute("aria-labelledby",tab.id);
      tab.addEventListener("click", () => select(i,true));
      tab.addEventListener("keydown",e => {
        const to = {ArrowRight:i+1, ArrowLeft:i-1, Home:0, End:levels.length-1}[e.key];
        if (to === undefined) return;
        e.preventDefault();
        select(wrap(to),true);
        tabs[active].focus({preventScroll:true});
      });
      return tab;
    });
    function select(i, manual=false) {
      active = i;
      tabs.forEach((tab,j) => {
        tab.tabIndex = j===i ? 0 : -1;
        tab.setAttribute("aria-selected",String(j===i));
        levels[j].hidden = j!==i;
      });
      if (manual) clock.stop();
    }
    tablist.hidden = false;
    chart.classList.add("interactive");
    select(0);
    const clock = cycle(chart,5200,()=>select(wrap(active+1)));
    swipe(chart,dir=>select(wrap(active+dir),true));
    tablist.addEventListener("focusin",clock.stop);
  }

  function storySlider(slider) {
    const strip = slider.querySelector(".portraits");
    const cards = [...strip.querySelectorAll("[data-story]")];
    const dots = [...slider.querySelectorAll(".story-steps i")];
    const clips = cards.map(c=>c.querySelector("video"));
    let active = Math.max(0,cards.findIndex(c=>"#"+c.id===location.hash));
    slider.classList.add("interactive");
    slider.querySelector(".story-nav").hidden=false;
    function render() {
      cards.forEach((card,i)=>{
        card.tabIndex = i===active ? 0 : -1;
        card.setAttribute("aria-hidden",String(i!==active));
        card.style.transform="translateX(" + ((i-active)*100) + "%)";
        dots[i].classList.toggle("current",i===active);
      });
    }
    function show(n) {
      active = (n+cards.length)%cards.length;
      render();
    }
    function playback(running) {
      clips.forEach((clip,i)=>{
        if (i!==active || !running) { clip.pause(); return; }
        if (!clip.getAttribute("src")) clip.src=clip.dataset.src;
        if (clip.ended || clip.currentTime>=12.35) clip.currentTime=6.5;
        clip.muted = true;
        clip.play().catch(()=>{});
      });
    }
    render();
    const clock = cycle(slider,5900,()=>show(active+1),playback);
    const go=delta=>{show(active+delta);clock.refresh();};
    slider.querySelector(".story-prev").addEventListener("click",()=>go(-1));
    slider.querySelector(".story-next").addEventListener("click",()=>go(1));
    swipe(strip,go);
    slider.addEventListener("keydown",e=>{
      if (e.key!=="ArrowLeft" && e.key!=="ArrowRight") return;
      e.preventDefault();
      go(e.key==="ArrowLeft" ? -1 : 1);
      if (strip.contains(e.target)) cards[active].focus({preventScroll:true});
    });
    window.addEventListener("hashchange",()=>{
      const found=cards.findIndex(c=>"#"+c.id===location.hash);
      if (found>=0) { show(found);clock.refresh(); }
    });
  }

  incomeChart(document.querySelector(".income-chart"));
  storySlider(document.querySelector(".story-slider"));
})();
