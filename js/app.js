const N2 = (() => {
  let token = localStorage.getItem("n2_admin_token") || "";
  let devices = [], logs = [], activeView = "overview", filter = "ALL", timer;
  const $ = id => document.getElementById(id);
  const api = async (path, options={}) => {
    const res = await fetch(window.N2_CONFIG.API_BASE + path, {
      ...options, headers: { "Content-Type":"application/json", "Authorization":`Bearer ${token}`, ...(options.headers||{}) }
    });
    const data = await res.json().catch(()=>({}));
    if (!res.ok) throw new Error(data.error || `HTTP ${res.status}`);
    return data;
  };
  const toast = msg => { $("toast").textContent=msg; $("toast").classList.remove("hidden"); setTimeout(()=>$("toast").classList.add("hidden"),2600); };
  const esc = s => String(s ?? "").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
  async function login(value) {
    token=value;
    const result=await api("/api/devices");
    localStorage.setItem("n2_admin_token",token);
    $("login").classList.add("hidden"); $("app").classList.remove("hidden");
    $("apiPreview").textContent=window.N2_CONFIG.API_BASE;
    $("connText").textContent="API terhubung"; $("connDot").className="w-2 h-2 rounded-full bg-emerald-500";
    devices=result.devices; render(); refreshLogs(); timer=setInterval(refresh,5000);
  }
  function render() {
    const online=devices.filter(d=>d.online).length;
    const relays=devices.reduce((n,d)=>n+["ch1","ch2","ch3","ch4"].filter(k=>d.online&&d.relays?.[k]).length,0);
    const temps=devices.filter(d=>d.online&&d.temperature!==null).map(d=>Number(d.temperature));
    $("kOnline").textContent=`${online} / ${devices.length}`; $("kRelays").textContent=relays;
    $("kTemp").textContent=temps.length?(temps.reduce((a,b)=>a+b,0)/temps.length).toFixed(1)+"°C":"—";
    $("kTotal").textContent=devices.length; $("navCount").textContent=devices.length;
    const select=$("filter"), current=filter;
    select.innerHTML='<option value="ALL">Semua Perangkat</option>'+devices.map(d=>`<option value="${esc(d.id)}">${esc(d.name)}</option>`).join("");
    select.value=devices.some(d=>d.id===current)||current==="ALL"?current:"ALL"; filter=select.value;
    const shown=filter==="ALL"?devices:devices.filter(d=>d.id===filter);
    $("filterLabel").textContent=filter==="ALL"?"Menampilkan semua perangkat":`Filter: ${esc(filter)}`;
    $("deviceGrid").innerHTML=shown.length?shown.map(card).join(""):'<div class="bg-white border border-dashed rounded-2xl p-10 text-center text-slate-500 text-sm">Belum ada perangkat. Pilih Tambah Perangkat untuk provisioning ESP32 pertama.</div>';
    $("deviceRows").innerHTML=devices.map(d=>`<tr><td class="font-semibold">${esc(d.name)}</td><td class="font-mono text-xs">${esc(d.id)}</td><td>${esc(d.device_type)}</td><td><span class="status ${d.online?'online':'offline'}">${d.online?'Online':'Offline'}</span></td><td class="text-xs">${d.last_seen?new Date(d.last_seen).toLocaleString():"Belum pernah"}</td><td><button class="text-rose-600 text-xs font-semibold" onclick="N2.remove('${esc(d.id)}')">Hapus</button></td></tr>`).join("");
  }
  function card(d) {
    const relays=["ch1","ch2","ch3","ch4"];
    return `<article class="device-card"><div class="device-head"><div class="min-w-0"><h3 class="font-bold text-slate-900 truncate">${esc(d.name)}</h3><p class="text-xs text-slate-500 mt-1 font-mono">${esc(d.id)} · ${esc(d.device_type)}</p></div><span class="status ${d.online?'online':'offline'}">${d.online?'Online':'Offline'}</span></div>
    <div class="metrics"><div><small>Suhu</small><b>${d.online&&d.temperature!=null?esc(d.temperature)+"°C":"—"}</b></div><div><small>Kelembapan</small><b>${d.online&&d.humidity!=null?esc(d.humidity)+"%":"—"}</b></div><div><small>RSSI</small><b>${d.online&&d.rssi!=null?esc(d.rssi)+" dBm":"—"}</b></div></div>
    <div class="p-4">${relays.map((k,i)=>`<div class="relay-row"><label>Relay CH${i+1}</label><input type="checkbox" ${d.relays?.[k]?"checked":""} ${!d.online?"disabled":""} onchange="N2.command('${esc(d.id)}','${k}',this.checked)"></div>`).join("")}</div>
    <div class="device-foot"><span>Seen: ${d.last_seen?new Date(d.last_seen).toLocaleTimeString():"—"}</span><span>${d.online?"AKTIF":"OFFLINE"}</span></div></article>`;
  }
  async function refresh(){try{const r=await api("/api/devices");devices=r.devices;render();}catch(e){$("connText").textContent="API terputus";$("connDot").className="w-2 h-2 rounded-full bg-rose-500";}}
  async function refreshLogs(){try{const r=await api("/api/logs");logs=r.logs;$("logs").innerHTML=logs.map(l=>`<div><span class="text-slate-500">[${new Date(l.created_at).toLocaleString()}]</span> <b class="text-indigo-300">[${esc(l.event)}]</b> <span>${esc(l.device_id||"system")} ${esc(l.details)}</span></div>`).join("")||"Belum ada aktivitas.";}catch{}}
  async function command(id,channel,state){try{await api(`/api/devices/${encodeURIComponent(id)}/commands`,{method:"POST",body:JSON.stringify({channel,state})});toast(`Perintah ${channel.toUpperCase()} dikirim`);setTimeout(refresh,1200);}catch(e){toast(e.message);refresh();}}
  async function remove(id){if(!confirm(`Hapus/revoke perangkat ${id}? Token lama tidak dapat digunakan lagi.`))return;try{await api(`/api/devices/${encodeURIComponent(id)}`,{method:"DELETE"});toast("Perangkat di-revoke");refresh();}catch(e){toast(e.message);}}
  function openModal(){$("deviceModal").classList.remove("hidden");$("tokenResult").classList.add("hidden");}
  function closeModal(){$("deviceModal").classList.add("hidden");$("deviceForm").reset();}
  async function create(e){e.preventDefault();try{const r=await api("/api/devices",{method:"POST",body:JSON.stringify({name:$("devName").value,device_id:$("devId").value,device_type:"ESP32"})});$("tokenResult").innerHTML=`<b>Token perangkat — salin dan simpan sekarang.</b><p class="mt-2">${esc(r.device_token)}</p><button type="button" class="btn-primary mt-3" id="copyToken">Salin Token</button><p class="text-rose-700 mt-2">Token tidak akan ditampilkan lagi setelah jendela ini ditutup.</p>`;$("tokenResult").classList.remove("hidden");$("copyToken").onclick=()=>navigator.clipboard.writeText(r.device_token).then(()=>toast("Token disalin"));$("deviceForm").querySelector("button[type=submit]").disabled=true;refresh();}catch(e){toast(e.message);}}
  function switchView(view){activeView=view;["overview","devices","logs"].forEach(v=>$("view-"+v).classList.toggle("hidden",v!==view));document.querySelectorAll(".nav-btn").forEach(b=>b.classList.toggle("active",b.dataset.view===view));$("pageTitle").textContent={overview:"Dashboard Kontrol",devices:"Manajemen Perangkat",logs:"Log Aktivitas"}[view];closeSidebar();if(view==="logs")refreshLogs();}
  function closeSidebar(){$("sidebar").classList.add("-translate-x-full");$("overlay").classList.add("hidden");}
  function init(){
    $("loginForm").onsubmit=async e=>{e.preventDefault();$("loginError").textContent="";try{await login($("adminToken").value.trim());}catch(err){$("loginError").textContent=err.message;}};
    $("logoutBtn").onclick=()=>{localStorage.removeItem("n2_admin_token");location.reload();};
    document.querySelectorAll(".nav-btn").forEach(b=>b.onclick=()=>switchView(b.dataset.view));
    $("addTop").onclick=$("addDevices").onclick=openModal;$("closeModal").onclick=$("cancelModal").onclick=closeModal;
    $("deviceForm").onsubmit=create;$("filter").onchange=e=>{filter=e.target.value;render();};
    $("menuBtn").onclick=()=>{$("sidebar").classList.remove("-translate-x-full");$("overlay").classList.remove("hidden");};
    if(token){$("adminToken").value=token;login(token).catch(()=>{localStorage.removeItem("n2_admin_token");});}
  }
  document.addEventListener("DOMContentLoaded",init);
  return {command,remove,closeSidebar};
})();
