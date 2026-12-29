(() => {
  "use strict";
  const reduced = matchMedia("(prefers-reduced-motion: reduce)");

  // Only run a slide clock while its section is visible and no player is open.
  function cycle(region, duration, step, sync) {
    let visible = !("IntersectionObserver" in window);
    let timer;
    function refresh() {
      clearTimeout(timer);
      const playing = visible && !document.hidden && !reduced.matches && !document.querySelector("dialog[open]");
      sync?.(playing);
      if (playing) timer = setTimeout(() => { step(); refresh(); }, duration);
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
    return {refresh};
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
    const track = chart.closest(".income-scroll");
    const scene = track.querySelector(".wrap");
    const dock = document.querySelector(".registration-dock");
    const tablist = chart.querySelector(".stage-tabs");
    const levels = [...chart.querySelectorAll(".lesson-levels li")];
    const wrap = n => (n + levels.length) % levels.length;
    let active = -1, pinTop = 0, distance = 0, frame = 0;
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
      // A tap, keyboard change or horizontal swipe should keep the next scroll
      // in sync. Inside the sticky range only the selected content changes.
      if (manual && distance) {
        const offset = track.getBoundingClientRect().top - pinTop;
        window.scrollBy({top:offset + distance * (i + .5) / levels.length,behavior:"instant"});
      }
      if (i === active) return;
      active = i;
      tabs.forEach((tab,j) => {
        tab.tabIndex = j===i ? 0 : -1;
        tab.setAttribute("aria-selected",String(j===i));
        levels[j].setAttribute("aria-hidden",String(j!==i));
      });
    }
    function syncScroll() {
      frame = 0;
      if (!distance) return;
      const progress = (pinTop - track.getBoundingClientRect().top) / distance;
      const index = Math.floor(progress * levels.length);
      select(Math.max(0,Math.min(index,levels.length-1)));
    }
    function queueScroll() {
      if (distance && !frame) frame = requestAnimationFrame(syncScroll);
    }
    function measure() {
      // On short screens, let the heading scroll away. If the chart itself
      // cannot fit above the dock, keep normal page flow and manual tabs.
      const space = innerHeight - dock.offsetHeight;
      const fits = space >= chart.offsetHeight + 16 && CSS.supports("position","sticky");
      pinTop = Math.round((space - scene.offsetHeight) / 2);
      if (pinTop < 8) pinTop = Math.min(8,chart.offsetHeight - scene.offsetHeight + 8);
      scene.style.setProperty("--pin-top",pinTop + "px");
      track.classList.toggle("is-pinned",fits);
      distance = fits ? track.offsetHeight - scene.offsetHeight : 0;
      queueScroll();
    }
    tablist.hidden = false;
    chart.classList.add("interactive");
    select(0);
    swipe(chart,dir=>select(wrap(active+dir),true));
    window.addEventListener("scroll",queueScroll,{passive:true});
    window.addEventListener("resize",measure);
    window.addEventListener("pageshow",measure);
    if ("ResizeObserver" in window) {
      const observer = new ResizeObserver(measure);
      observer.observe(scene);
      observer.observe(dock);
    } else measure();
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
        // A returning preview may have only a fraction of its media fragment left.
        if (clip.readyState && clip.paused) clip.currentTime=6.5;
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
  const reviews = document.querySelector(".story-slider");
  if (reviews) storySlider(reviews);
})();
