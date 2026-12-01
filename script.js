(function(){
  "use strict";

  // ---------------------------------------------------------------
  // Storage layer
  // Uses the environment's persistent key-value storage (works like
  // localStorage but is supported inside this artifact). Data is
  // shared=true because a campus map is meant to be the same for
  // every student and every admin who opens this app.
  // ---------------------------------------------------------------
  const LOC_KEY = "campus_locations_v2";
  const SEG_KEY = "campus_path_segments_v2";
  const ADMIN_PASSWORD = "campus2026";

  let locations = [];
  let segments = [];

  async function loadData(){
    try{
      const locRes = await window.storage.get(LOC_KEY, true);
      locations = locRes ? JSON.parse(locRes.value) : null;
    }catch(e){ locations = null; }
    try{
      const segRes = await window.storage.get(SEG_KEY, true);
      segments = segRes ? JSON.parse(segRes.value) : null;
    }catch(e){ segments = null; }

    if(!locations){
      locations = seedLocations();
      await saveLocations();
    }
    if(!segments){
      segments = seedSegments();
      await saveSegments();
    }
  }

  async function saveLocations(){
    try{ await window.storage.set(LOC_KEY, JSON.stringify(locations), true); }
    catch(e){ showToast("Couldn't save — storage error."); }
  }
  async function saveSegments(){
    try{ await window.storage.set(SEG_KEY, JSON.stringify(segments), true); }
    catch(e){ showToast("Couldn't save — storage error."); }
  }

  function seedLocations(){
    return [
      {id:"loc_gate", name:"Main Gate", category:"Gate"},
      {id:"loc_admin", name:"Admin Block (Registry)", category:"Office"},
      {id:"loc_library", name:"School Library", category:"Landmark"},
      {id:"loc_auditorium", name:"School Auditorium", category:"Auditorium"},
      {id:"loc_csc", name:"Computer Science Department", category:"Department"},
      {id:"loc_ict", name:"ICT Center", category:"Landmark"},
      {id:"loc_eee", name:"Electrical & Electronics Engineering Dept.", category:"Department"},
      {id:"loc_mee", name:"Mechanical Engineering Department", category:"Department"},
      {id:"loc_bam", name:"Business Administration Department", category:"Department"},
      {id:"loc_mcm", name:"Mass Communication Department", category:"Department"},
      {id:"loc_cafeteria", name:"Student Cafeteria", category:"Landmark"},
      {id:"loc_hostel_m", name:"Male Hostel", category:"Hostel"},
      {id:"loc_hostel_f", name:"Female Hostel", category:"Hostel"},
    ];
  }
  function seedSegments(){
    const img = seed => `https://picsum.photos/seed/${seed}/800/450`;
    return [
      {
        id:"seg_gate_admin",
        start_location_id:"loc_gate",
        end_location_id:"loc_admin",
        instruction:"From the Main Gate, walk straight along the tarred road for about 100 meters. The Admin Block is the large building directly ahead, opposite the flagpole.",
        image_url:img("main-gate-admin")
      },
      {
        id:"seg_admin_library",
        start_location_id:"loc_admin",
        end_location_id:"loc_library",
        instruction:"From the Admin Block entrance, turn left and follow the paved walkway past the notice boards. The Library is the two-storey building on your right.",
        image_url:img("admin-library")
      },
      {
        id:"seg_admin_auditorium",
        start_location_id:"loc_admin",
        end_location_id:"loc_auditorium",
        instruction:"Facing the Admin Block, turn right and walk past the staff car park. The Auditorium is the large hall with the red roof straight ahead.",
        image_url:img("admin-auditorium")
      },
      {
        id:"seg_library_csc",
        start_location_id:"loc_library",
        end_location_id:"loc_csc",
        instruction:"From the Library entrance, continue straight past the ICT Center. The Computer Science Department is the building with the blue signage on your left.",
        image_url:img("library-csc")
      },
      {
        id:"seg_library_ict",
        start_location_id:"loc_library",
        end_location_id:"loc_ict",
        instruction:"Exit the Library and turn right. The ICT Center is the small building directly opposite, about 30 meters away.",
        image_url:img("library-ict")
      },
      {
        id:"seg_admin_eee",
        start_location_id:"loc_admin",
        end_location_id:"loc_eee",
        instruction:"From the Admin Block, walk past the Auditorium and continue down the engineering walkway. The EEE Department is the workshop building on your left.",
        image_url:img("admin-eee")
      },
      {
        id:"seg_eee_mee",
        start_location_id:"loc_eee",
        end_location_id:"loc_mee",
        instruction:"Walk straight past the workshop yard. Mechanical Engineering is the next building, identifiable by the machinery on display outside.",
        image_url:img("eee-mee")
      },
      {
        id:"seg_auditorium_bam",
        start_location_id:"loc_auditorium",
        end_location_id:"loc_bam",
        instruction:"From the Auditorium, turn left and follow the path past the basketball court. Business Administration is the yellow-painted building ahead.",
        image_url:img("auditorium-bam")
      },
      {
        id:"seg_bam_mcm",
        start_location_id:"loc_bam",
        end_location_id:"loc_mcm",
        instruction:"Continue past the Business Administration entrance. Mass Communication is the building on your right with the radio antenna on the roof.",
        image_url:img("bam-mcm")
      },
      {
        id:"seg_admin_cafeteria",
        start_location_id:"loc_admin",
        end_location_id:"loc_cafeteria",
        instruction:"From the Admin Block, head toward the back of campus past the generator house. The Cafeteria is the open-sided building ahead, with benches out front.",
        image_url:img("admin-cafeteria")
      },
      {
        id:"seg_cafeteria_hostelm",
        start_location_id:"loc_cafeteria",
        end_location_id:"loc_hostel_m",
        instruction:"From the Cafeteria, turn right and walk down the hostel road. Male Hostel is the first block on your left, past the security post.",
        image_url:img("cafeteria-hostelm")
      },
      {
        id:"seg_cafeteria_hostelf",
        start_location_id:"loc_cafeteria",
        end_location_id:"loc_hostel_f",
        instruction:"From the Cafeteria, turn left and walk past the security post. Female Hostel is the fenced block straight ahead.",
        image_url:img("cafeteria-hostelf")
      }
    ];
  }

  function uid(prefix){
    return prefix + "_" + Date.now().toString(36) + Math.random().toString(36).slice(2,7);
  }
  function locName(id){
    const l = locations.find(l=>l.id===id);
    return l ? l.name : "Unknown location";
  }
  function locById(id){ return locations.find(l=>l.id===id); }

  // ---------------------------------------------------------------
  // Pathfinding — BFS over a directed graph built from path segments
  // ---------------------------------------------------------------
  function buildGraph(){
    const graph = {};
    segments.forEach(seg=>{
      if(!graph[seg.start_location_id]) graph[seg.start_location_id] = [];
      graph[seg.start_location_id].push(seg);
    });
    return graph;
  }

  function findRoute(startId, endId){
    if(startId === endId) return {error:"same"};
    const graph = buildGraph();
    const visited = new Set([startId]);
    const queue = [{locId:startId, path:[]}];

    while(queue.length){
      const {locId, path} = queue.shift();
      const edges = graph[locId] || [];
      for(const seg of edges){
        if(seg.end_location_id === endId){
          return {path:[...path, seg]};
        }
        if(!visited.has(seg.end_location_id)){
          visited.add(seg.end_location_id);
          queue.push({locId:seg.end_location_id, path:[...path, seg]});
        }
      }
    }
    return {error:"none"};
  }

  // ---------------------------------------------------------------
  // Toast
  // ---------------------------------------------------------------
  let toastTimer;
  function showToast(msg){
    const t = document.getElementById("toast");
    t.textContent = msg;
    t.classList.add("show");
    clearTimeout(toastTimer);
    toastTimer = setTimeout(()=>t.classList.remove("show"), 2600);
  }

  // ---------------------------------------------------------------
  // Top-level tabs
  // ---------------------------------------------------------------
  // ---------------------------------------------------------------
  // Side menu
  // ---------------------------------------------------------------
  const sideMenu = document.getElementById("sideMenu");
  const sideMenuOverlay = document.getElementById("sideMenuOverlay");
  const menuBtn = document.getElementById("menuBtn");

  function openMenu(){
    sideMenu.classList.add("open");
    sideMenuOverlay.classList.add("open");
    menuBtn.setAttribute("aria-expanded", "true");
  }
  function closeMenu(){
    sideMenu.classList.remove("open");
    sideMenuOverlay.classList.remove("open");
    menuBtn.setAttribute("aria-expanded", "false");
  }
  menuBtn.addEventListener("click", () => {
    if (sideMenu.classList.contains("open")) closeMenu();
    else openMenu();
  });
  // menuCloseBtn removed — hamburger toggles open/close
  sideMenuOverlay.addEventListener("click", closeMenu);

  // ---------------------------------------------------------------
  // Autocomplete (student search fields)
  // ---------------------------------------------------------------
  function setupAutocomplete(inputEl, dropdownEl){
    let activeIndex = -1;

    function render(items){
      if(!items.length){
        dropdownEl.innerHTML = '<div class="ac-empty">No matching locations</div>';
        dropdownEl.classList.add("open");
        return;
      }
      dropdownEl.innerHTML = items.map((l,i)=>
        `<div class="ac-item" data-id="${l.id}" data-index="${i}">
          <span>${escapeHtml(l.name)}</span>
          <span class="ac-cat">${escapeHtml(l.category)}</span>
        </div>`
      ).join("");
      dropdownEl.classList.add("open");
    }

    inputEl.addEventListener("input", ()=>{
      activeIndex = -1;
      const q = inputEl.value.trim().toLowerCase();
      if(!q){ dropdownEl.classList.remove("open"); return; }
      const matches = locations.filter(l=>l.name.toLowerCase().includes(q)).slice(0,7);
      render(matches);
    });

    inputEl.addEventListener("focus", ()=>{
      if(inputEl.value.trim()){
        const q = inputEl.value.trim().toLowerCase();
        render(locations.filter(l=>l.name.toLowerCase().includes(q)).slice(0,7));
      }
    });

    dropdownEl.addEventListener("mousedown", (e)=>{
      const item = e.target.closest(".ac-item");
      if(!item) return;
      inputEl.value = locById(item.dataset.id).name;
      dropdownEl.classList.remove("open");
      if(typeof checkRouteInputs === "function") checkRouteInputs();
    });

    document.addEventListener("click", (e)=>{
      if(!dropdownEl.contains(e.target) && e.target !== inputEl){
        dropdownEl.classList.remove("open");
      }
    });
  }

  function escapeHtml(str){
    const div = document.createElement("div");
    div.textContent = str;
    return div.innerHTML;
  }

  // ---------------------------------------------------------------
  // Route search & render
  // ---------------------------------------------------------------
  function findLocationByName(name){
    const clean = name.trim().toLowerCase();
    return locations.find(l=>l.name.toLowerCase() === clean);
  }

  function checkRouteInputs() {
    const fromEl = document.getElementById("fromInput");
    const toEl = document.getElementById("toInput");
    const btn = document.getElementById("findRouteBtn");
    if(!btn) return;
    const fromVal = fromEl ? fromEl.value.trim() : "";
    const toVal = toEl ? toEl.value.trim() : "";
    btn.disabled = !(fromVal && toVal);
  }

  const fromInputEl = document.getElementById("fromInput");
  if (fromInputEl) {
    document.getElementById("swapBtn").addEventListener("click", ()=>{
    const a = document.getElementById("fromInput");
    const b = document.getElementById("toInput");
    const tmp = a.value; a.value = b.value; b.value = tmp;
    checkRouteInputs();
  });

  document.getElementById("fromInput").addEventListener("input", checkRouteInputs);
  document.getElementById("toInput").addEventListener("input", checkRouteInputs);
  // initial check
  checkRouteInputs();

  document.getElementById("findRouteBtn").addEventListener("click", ()=>{
    const fromVal = document.getElementById("fromInput").value;
    const toVal = document.getElementById("toInput").value;
    const results = document.getElementById("routeResults");

    const fromLoc = findLocationByName(fromVal);
    const toLoc = findLocationByName(toVal);

    if(!fromVal.trim() || !toVal.trim()){
      renderError("Enter both locations", "Type a current location and a destination, then pick a match from the suggestions.");
      return;
    }
    if(!fromLoc || !toLoc){
      renderError("Location not recognized", "Choose a location from the suggested list so we can match it to a mapped point on campus.");
      return;
    }
    if(fromLoc.id === toLoc.id){
      renderError("You're already there", "Current location and destination are the same place.");
      return;
    }

    const result = findRoute(fromLoc.id, toLoc.id);
    if(result.error){
      renderError(
        "No route found yet",
        `We don't have a mapped path from "${fromLoc.name}" to "${toLoc.name}" yet. Ask an admin to add the missing path segment, or try a nearby landmark instead.`
      );
      return;
    }
    renderRoute(fromLoc, toLoc, result.path);

    function renderError(title, body){
      results.innerHTML = `
        <div class="route-error">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"/><line x1="12" y1="8" x2="12" y2="12"/><line x1="12" y1="16" x2="12.01" y2="16"/></svg>
          <div><strong>${escapeHtml(title)}</strong><p>${escapeHtml(body)}</p></div>
        </div>`;
      
      document.getElementById("quickAccess").classList.add("hidden");
      document.getElementById("clearRouteBtn").classList.remove("hidden");
    }
  });

  document.getElementById("clearRouteBtn").addEventListener("click", ()=>{
    document.getElementById("fromInput").value = "";
    document.getElementById("toInput").value = "";
    document.getElementById("routeResults").innerHTML = "";
    document.getElementById("quickAccess").classList.remove("hidden");
    document.getElementById("clearRouteBtn").classList.add("hidden");
    checkRouteInputs();
  });

  function renderRoute(fromLoc, toLoc, path){
    const results = document.getElementById("routeResults");
    const stepsHtml = path.map((seg, i)=>{
      const isLast = i === path.length - 1;
      const photo = seg.image_url
        ? `<img class="step-photo" src="${seg.image_url}" alt="Landmark cue for ${escapeHtml(locName(seg.start_location_id))} to ${escapeHtml(locName(seg.end_location_id))}">`
        : `<div class="step-photo-placeholder">
             <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>
           </div>`;
      return `
        <div class="step-card">
          <div class="step-marker">
            <div class="step-num">${isLast ? "✓" : i+1}</div>
            ${isLast ? "" : '<div class="step-line"></div>'}
          </div>
          <div class="step-body">
            ${photo}
            <div class="step-text">
              <div class="step-route">${escapeHtml(locName(seg.start_location_id))} → ${escapeHtml(locName(seg.end_location_id))}</div>
              <div class="step-instruction">${escapeHtml(seg.instruction)}</div>
            </div>
          </div>
        </div>`;
    }).join("");

    results.innerHTML = `
      <div class="route-summary">
        <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="20 6 9 17 4 12"/></svg>
        ${path.length} step${path.length>1?"s":""} from ${escapeHtml(fromLoc.name)} to ${escapeHtml(toLoc.name)}
      </div>
      <div class="steps">${stepsHtml}</div>
    `;

    document.getElementById("quickAccess").classList.add("hidden");
    document.getElementById("clearRouteBtn").classList.remove("hidden");
  }
  }

  // ---------------------------------------------------------------
  // Admin: login
  // ---------------------------------------------------------------
  const adminLoginBtn = document.getElementById("adminLoginBtn");
  if (adminLoginBtn) {
    adminLoginBtn.addEventListener("click", attemptLogin);
    document.getElementById("adminPassword").addEventListener("keydown", (e)=>{
    if(e.key === "Enter") attemptLogin();
  });
  document.getElementById("pwToggleBtn").addEventListener("click", ()=>{
    const input = document.getElementById("adminPassword");
    const btn = document.getElementById("pwToggleBtn");
    const isPw = input.type === "password";
    input.type = isPw ? "text" : "password";
    btn.setAttribute("aria-label", isPw ? "Hide password" : "Show password");
  });
  function attemptLogin(){
    const val = document.getElementById("adminPassword").value;
    const err = document.getElementById("loginError");
    if(val === ADMIN_PASSWORD){
      err.style.display = "none";
      document.getElementById("adminPassword").value = "";
      document.getElementById("adminLogin").classList.add("hidden");
      document.getElementById("adminPanel").classList.remove("hidden");
      
      document.getElementById("resetDemoBtn").classList.remove("hidden");
      document.getElementById("logoutBtn").classList.remove("hidden");
      document.getElementById("adminNavText").textContent = "Admin panel";
      
      refreshAdminUI();
    }else{
      err.style.display = "block";
    }
  }
  document.getElementById("logoutBtn").addEventListener("click", ()=>{
    document.getElementById("adminPanel").classList.add("hidden");
    document.getElementById("adminLogin").classList.remove("hidden");
    document.getElementById("adminPassword").type = "password";
    
    document.getElementById("resetDemoBtn").classList.add("hidden");
    document.getElementById("logoutBtn").classList.add("hidden");
    document.getElementById("adminNavText").textContent = "Admin login";
    
    closeMenu();
  });
  document.getElementById("resetDemoBtn").addEventListener("click", async ()=>{
    if(!confirm("This replaces all current locations and path segments with the sample dataset. Continue?")) return;
    locations = seedLocations();
    segments = seedSegments();
    await saveLocations();
    await saveSegments();
    refreshAdminUI();
    showToast("Demo data restored");
  });

  // Admin subtabs
  document.querySelectorAll(".subtab-btn").forEach(btn=>{
    btn.addEventListener("click", ()=>{
      document.querySelectorAll(".subtab-btn").forEach(b=>b.classList.remove("active"));
      btn.classList.add("active");
      document.querySelectorAll(".subview").forEach(v=>v.classList.remove("active"));
      document.getElementById("sub-"+btn.dataset.sub).classList.add("active");
    });
  });

  // ---------------------------------------------------------------
  // Admin: locations
  // ---------------------------------------------------------------
  document.getElementById("addLocationBtn").addEventListener("click", async ()=>{
    const nameEl = document.getElementById("locName");
    const catEl = document.getElementById("locCategory");
    const errEl = document.getElementById("locError");
    const name = nameEl.value.trim();

    if(!name){
      errEl.textContent = "Enter a location name.";
      errEl.style.display = "block";
      return;
    }
    if(locations.some(l=>l.name.toLowerCase() === name.toLowerCase())){
      errEl.textContent = "A location with this name already exists.";
      errEl.style.display = "block";
      return;
    }
    errEl.style.display = "none";
    locations.push({id: uid("loc"), name, category: catEl.value});
    await saveLocations();
    nameEl.value = "";
    refreshAdminUI();
    showToast("Location added");
  });

  function renderLocationsList(){
    const wrap = document.getElementById("locationsList");
    document.getElementById("locCount").textContent = locations.length;
    if(!locations.length){
      wrap.innerHTML = `<div class="empty-state" style="padding:22px 0;">
        <p>No locations yet. Add your first one above.</p></div>`;
      return;
    }
    wrap.innerHTML = locations.map(l=>`
      <div class="list-item">
        <div class="li-thumb">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/></svg>
        </div>
        <div class="li-main">
          <div class="li-title">${escapeHtml(l.name)}</div>
        </div>
        <span class="li-cat">${escapeHtml(l.category)}</span>
        <button class="li-del" data-loc-id="${l.id}" aria-label="Delete location" title="Delete location">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `).join("");

    wrap.querySelectorAll(".li-del").forEach(btn=>{
      btn.addEventListener("click", async ()=>{
        const id = btn.dataset.locId;
        const linkedSegs = segments.filter(s=>s.start_location_id===id || s.end_location_id===id);
        if(linkedSegs.length){
          if(!confirm(`"${locName(id)}" is used by ${linkedSegs.length} path segment(s). Deleting it will also delete those segments. Continue?`)) return;
          segments = segments.filter(s=>s.start_location_id!==id && s.end_location_id!==id);
          await saveSegments();
        }
        locations = locations.filter(l=>l.id!==id);
        await saveLocations();
        refreshAdminUI();
        showToast("Location deleted");
      });
    });
  }

  // ---------------------------------------------------------------
  // Admin: path segments
  // ---------------------------------------------------------------
  let pendingImage = "";

  function populateLocationSelects(){
    const startSel = document.getElementById("segStart");
    const endSel = document.getElementById("segEnd");
    const opts = locations.map(l=>`<option value="${l.id}">${escapeHtml(l.name)}</option>`).join("");
    startSel.innerHTML = opts || `<option value="">Add a location first</option>`;
    endSel.innerHTML = opts || `<option value="">Add a location first</option>`;
  }

  const uploadZone = document.getElementById("uploadZone");
  const segImageInput = document.getElementById("segImageInput");
  uploadZone.addEventListener("click", ()=>segImageInput.click());

  segImageInput.addEventListener("change", (e)=>{
    const file = e.target.files[0];
    if(!file) return;
    compressImage(file, 900, 0.75).then(dataUrl=>{
      pendingImage = dataUrl;
      document.getElementById("uploadPreviewImg").src = dataUrl;
      document.getElementById("uploadPreviewWrap").classList.remove("hidden");
      uploadZone.classList.add("hidden");
    }).catch(()=>{
      showToast("Couldn't process that image");
    });
  });

  document.getElementById("removeImageBtn").addEventListener("click", ()=>{
    pendingImage = "";
    segImageInput.value = "";
    document.getElementById("uploadPreviewWrap").classList.add("hidden");
    uploadZone.classList.remove("hidden");
  });

  function compressImage(file, maxWidth, quality){
    return new Promise((resolve, reject)=>{
      const reader = new FileReader();
      reader.onerror = reject;
      reader.onload = () => {
        const img = new Image();
        img.onerror = reject;
        img.onload = () => {
          const scale = Math.min(1, maxWidth / img.width);
          const canvas = document.createElement("canvas");
          canvas.width = img.width * scale;
          canvas.height = img.height * scale;
          const ctx = canvas.getContext("2d");
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL("image/jpeg", quality));
        };
        img.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  document.getElementById("addSegmentBtn").addEventListener("click", async ()=>{
    const startId = document.getElementById("segStart").value;
    const endId = document.getElementById("segEnd").value;
    const instructionEl = document.getElementById("segInstruction");
    const instruction = instructionEl.value.trim();
    const errEl = document.getElementById("segError");

    if(!startId || !endId){
      errEl.textContent = "Add at least two locations before creating a path segment.";
      errEl.style.display = "block";
      return;
    }
    if(startId === endId){
      errEl.textContent = "Start and destination must be different locations.";
      errEl.style.display = "block";
      return;
    }
    if(!instruction){
      errEl.textContent = "Add walking instructions for this segment.";
      errEl.style.display = "block";
      return;
    }
    errEl.style.display = "none";

    segments.push({
      id: uid("seg"),
      start_location_id: startId,
      end_location_id: endId,
      instruction,
      image_url: pendingImage
    });
    await saveSegments();

    instructionEl.value = "";
    pendingImage = "";
    segImageInput.value = "";
    document.getElementById("uploadPreviewWrap").classList.add("hidden");
    uploadZone.classList.remove("hidden");

    refreshAdminUI();
    showToast("Path segment added");
  });

  function renderSegmentsList(){
    const wrap = document.getElementById("segmentsList");
    document.getElementById("segCount").textContent = segments.length;
    if(!segments.length){
      wrap.innerHTML = `<div class="empty-state" style="padding:22px 0;">
        <p>No path segments yet. Connect two locations above.</p></div>`;
      return;
    }
    wrap.innerHTML = segments.map(s=>`
      <div class="list-item">
        <div class="li-thumb">
          ${s.image_url ? `<img src="${s.image_url}" alt="">` : `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><rect x="3" y="3" width="18" height="18" rx="2"/><circle cx="9" cy="9" r="2"/><path d="m21 15-3.1-3.1a2 2 0 0 0-2.8 0L6 21"/></svg>`}
        </div>
        <div class="li-main">
          <div class="li-title">${escapeHtml(locName(s.start_location_id))} → ${escapeHtml(locName(s.end_location_id))}</div>
          <div class="li-sub">${escapeHtml(s.instruction)}</div>
        </div>
        <button class="li-del" data-seg-id="${s.id}" aria-label="Delete segment" title="Delete segment">
          <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"><polyline points="3 6 5 6 21 6"/><path d="M19 6v14a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V6m3 0V4a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/></svg>
        </button>
      </div>
    `).join("");

    wrap.querySelectorAll(".li-del").forEach(btn=>{
      btn.addEventListener("click", async ()=>{
        segments = segments.filter(s=>s.id!==btn.dataset.segId);
        await saveSegments();
        refreshAdminUI();
        showToast("Path segment deleted");
      });
    });
  }
  }

  function refreshAdminUI(){
    renderLocationsList();
    renderSegmentsList();
    populateLocationSelects();
    renderQuickAccess();
  }

  // ---------------------------------------------------------------
  // Quick access (student view shortcuts)
  // ---------------------------------------------------------------
  const CATEGORY_ICONS = {
    Gate: '<path d="M3 9h18"/><path d="M3 15h18"/><path d="M9 3v18"/><path d="M15 3v18"/>',
    Department: '<path d="M4 21V8l8-5 8 5v13"/><path d="M9 21v-6h6v6"/>',
    Office: '<rect x="3" y="7" width="18" height="14" rx="1"/><path d="M8 7V5a2 2 0 0 1 2-2h4a2 2 0 0 1 2 2v2"/>',
    Auditorium: '<path d="M2 10h20"/><path d="M4 10v10h16V10"/><path d="M9 10V4h6v6"/>',
    Hostel: '<path d="M3 10.5 12 3l9 7.5"/><path d="M5 9.5V21h14V9.5"/>',
    Landmark: '<path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="3"/>',
    Other: '<circle cx="12" cy="12" r="9"/>'
  };

  function renderQuickAccess(){
    const grid = document.getElementById("quickGrid");
    if(!grid) return;
    if(!locations.length){
      grid.innerHTML = `<p style="grid-column:1/-1; font-size:13px; color:var(--text-muted); margin:0;">No locations mapped yet.</p>`;
      return;
    }
    const picks = locations.slice(0, 6);
    grid.innerHTML = picks.map(l=>{
      const icon = CATEGORY_ICONS[l.category] || CATEGORY_ICONS.Other;
      return `
        <button class="quick-card" data-loc-name="${escapeHtml(l.name)}">
          <div class="qc-icon"><svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round">${icon}</svg></div>
          <div class="qc-name">${escapeHtml(l.name)}</div>
        </button>`;
    }).join("");

    grid.querySelectorAll(".quick-card").forEach(card=>{
      card.addEventListener("click", ()=>{
        const destName = card.dataset.locName;
        const fromInput = document.getElementById("fromInput");
        const toInput = document.getElementById("toInput");
        if(!fromInput.value.trim()){
          const gate = locations.find(l=>l.category==="Gate") || locations[0];
          fromInput.value = gate.name;
        }
        toInput.value = destName;
        checkRouteInputs();
        document.getElementById("findRouteBtn").click();
        document.getElementById("routeResults").scrollIntoView({behavior:"smooth", block:"start"});
      });
    });
  }

  // ---------------------------------------------------------------
  // Init
  // ---------------------------------------------------------------
  async function init(){
    await loadData();
    const fromInput = document.getElementById("fromInput");
    if(fromInput) {
      setupAutocomplete(fromInput, document.getElementById("fromDropdown"));
      setupAutocomplete(document.getElementById("toInput"), document.getElementById("toDropdown"));
    }
    renderQuickAccess();
  }
  init();

})();
