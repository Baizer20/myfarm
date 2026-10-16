// ดึงฟังก์ชันที่จำเป็นจาก React object ตัวสากล
const { useState, useEffect, useRef, useMemo } = React;

const App = () => {
  // --- 1. STATES & REFS ---
  const [user, setUser] = useState(null);
  const [houses, setHouses] = useState([]);
  const [selectedId, setSelectedId] = useState(null);
  const [devices, setDevices] = useState({ fan_status: 0, water_pump: 0, light_status: 0 });
  const [loading, setLoading] = useState(true);
  const [currentImg, setCurrentImg] = useState(0);
  const [mainSensor, setMainSensor] = useState({ temp: 31.2, humid: 85, soil: 65 });
  const [activeTab, setActiveTab] = useState('dashboard'); 

  const chartRef = useRef(null);
  const chartInstance = useRef(null);

  const galleryImages = [
    "https://mpics.mgronline.com/pics/Images/566000002826001.JPEG",
    "https://encrypted-tbn0.gstatic.com/images?q=tbn:ANd9GcSBjVfwtEEqiWblqq2jS5mxQBQqmO4bz_N98A&s",
    "https://img.lazcdn.com/g/ff/kf/S374ed83b38494be5864c9bed4814dec9M.jpg_720x720q80.jpg"
  ];

  const deviceList = [
    { id: 'fan_status', label: 'การระบายอากาศ', icon: 'wind', color: 'text-blue-500', bg: 'bg-blue-500', glow: 'shadow-blue-500/20' },
    { id: 'water_pump', label: 'ระบบพ่นหมอก', icon: 'droplets', color: 'text-cyan-500', bg: 'bg-cyan-500', glow: 'shadow-cyan-500/20' },
    { id: 'light_status', label: 'แสงกระตุ้นดอก', icon: 'sun', color: 'text-yellow-600', bg: 'bg-yellow-600', glow: 'shadow-yellow-500/20' }
  ];

  const sigmaStats = useMemo(() => {
    const target = 31.5;
    return {
      target: target,
      plus1: (target + 0.6).toFixed(1),
      plus2: (target + 1.1).toFixed(1),
      max: (target + 1.8).toFixed(1),
      minus1: (target - 0.6).toFixed(1),
      minus2: (target - 1.2).toFixed(1),
      min: (target - 1.8).toFixed(1)
    };
  }, []);

  const [tempHistory, setTempHistory] = useState([31.2, 31.5, 31.3, 31.6, 31.4, 31.2, 31.2]);

  // --- 2. AUTOMATIC IMAGE SLIDER ---
  useEffect(() => {
    const timer = setInterval(() => {
      setCurrentImg((prev) => (prev + 1) % galleryImages.length);
    }, 5000);
    return () => clearInterval(timer);
  }, []);

  // --- 3. AUTHENTICATION ---
  useEffect(() => {
    const authObj = window.auth;
    if (!authObj) {
      console.error("Auth object not found!");
      const timer = setTimeout(() => setLoading(false), 2000);
      return () => clearTimeout(timer);
    }

    const unsubscribe = authObj.onAuthStateChanged((u) => {
      if (u) {
        setUser(u);
        setLoading(false);
      } else {
        window.location.href = 'index.html';
      }
    });
    return () => unsubscribe();
  }, []);

  // --- 4. DATABASE SYNC ---
  useEffect(() => {
    if (!user || !window.db) return;

    const hRef = window.db.ref('/houses');
    hRef.on('value', (snap) => {
      const data = snap.val();
      if (data) {
        const list = Object.entries(data).map(([id, val]) => ({ id, ...val }));
        setHouses(list);
        if (!selectedId && list.length > 0) setSelectedId(list[0].id);
      }
    });

    const sRef = window.db.ref('/sensor');
    sRef.on('value', (snap) => {
      const d = snap.val();
      if (d) {
        const newTemp = parseFloat(d.temp_c) || 0;
        setMainSensor({
          temp: newTemp,
          humid: d.hum_air || 0,
          soil: d.soil_moisture || 0
        });
        
        setTempHistory(prev => {
          const updated = [...prev.slice(1), newTemp];
          return updated;
        });
      }
    });

    const cRef = window.db.ref('/control');
    cRef.on('value', (snap) => {
      if (snap.val()) setDevices(snap.val());
    });

    return () => {
      hRef.off();
      sRef.off();
      cRef.off();
    };
  }, [user, selectedId]);

  // --- 5. CHART & ICONS ---
  useEffect(() => {
    if (window.lucide) window.lucide.createIcons();

    if (chartInstance.current) {
      chartInstance.current.destroy();
      chartInstance.current = null;
    }

    if (activeTab === 'dashboard' && chartRef.current && houses.length > 0) {
      if (typeof Chart === 'undefined') return;

      const ctx = chartRef.current.getContext('2d');
      const targetVal = parseFloat(sigmaStats.target);
      const maxVal = parseFloat(sigmaStats.max);
      const minVal = parseFloat(sigmaStats.min);

      chartInstance.current = new Chart(ctx, {
        type: 'line',
        data: {
          labels: ['T-6', 'T-5', 'T-4', 'T-3', 'T-2', 'T-1', 'Now'],
          datasets: [
            {
              label: 'Live Data',
              data: tempHistory,
              borderColor: '#1B2E24',
              borderWidth: 3,
              pointRadius: 4,
              pointBackgroundColor: '#fff',
              fill: false,
              tension: 0.4, 
              zIndex: 10
            },
            {
              label: 'Target',
              data: Array(7).fill(targetVal),
              borderColor: '#4ade80',
              borderWidth: 2,
              pointRadius: 0,
              fill: false,
              borderDash: [5, 5]
            },
            {
              label: 'Upper Limit',
              data: Array(7).fill(maxVal),
              borderColor: '#f87171',
              borderWidth: 2,
              pointRadius: 0,
              fill: false
            },
            {
              label: 'Lower Limit',
              data: Array(7).fill(minVal),
              borderColor: '#f87171',
              borderWidth: 2,
              pointRadius: 0,
              fill: false
            }
          ]
        },
        options: {
          responsive: true,
          maintainAspectRatio: false,
          animation: {
            duration: 400, 
            easing: 'easeOutQuart'
          },
          plugins: { legend: { display: false } },
          scales: {
            y: {
              min: 29.5,
              max: 33.5,
              ticks: { stepSize: 0.5, color: '#9ca3af', font: { family: 'Kanit' } },
              grid: { color: 'rgba(0,0,0,0.05)' }
            },
            x: {
              ticks: { color: '#9ca3af', font: { family: 'Kanit' } },
              grid: { display: false }
            }
          }
        }
      });
    }

    return () => {
      if (chartInstance.current) {
        chartInstance.current.destroy();
        chartInstance.current = null;
      }
    };
  }, [houses, tempHistory, activeTab, sigmaStats]); 

  // --- 6. ACTIONS ---
  const handleMasterControl = (val) => {
    window.db.ref('/control').update({ fan_status: val, water_pump: val, light_status: val });
  };

  const handleIndividualToggle = (id, val) => {
    window.db.ref('/control').update({ [id]: val });
  };

  const handleLogoutClick = () => {
    if (window.auth) {
      window.auth.signOut().then(() => window.location.href = 'index.html');
    }
  };

  const addHouse = () => {
    const name = window.prompt("ชื่อโรงเรือนใหม่:");
    if (name) window.db.ref('/houses').push({ name, status: 'offline', createdAt: Date.now() });
  };

  const activeHouse = useMemo(() => {
    const found = houses.find(h => h.id === selectedId);
    if (found && houses[0]?.id === found.id) return { ...found, ...mainSensor, status: 'online' };
    return found || { name: 'เลือกโรงเรือน...', status: 'offline' };
  }, [houses, selectedId, mainSensor]);

  if (loading) return (
    <div className="h-screen bg-[#344E41] flex flex-col items-center justify-center text-white gap-4 font-['Kanit']">
      <div className="w-12 h-12 border-4 border-white/20 border-t-white rounded-full animate-spin"></div>
      <p className="font-bold tracking-widest animate-pulse uppercase">เห็ดโคนน้อย IOT</p>
    </div>
  );

  return (
    <div 
      className="min-h-screen pb-44 font-['Kanit'] text-gray-800 bg-fixed bg-cover bg-center transition-all duration-1000"
      style={{ backgroundImage: `linear-gradient(rgba(240, 244, 239, 0.94), rgba(240, 244, 239, 0.94)), url('https://images.unsplash.com/photo-1543157145-f78c636d023d?q=80&w=2070&auto=format&fit=crop')` }}
    >
      <header className="bg-white/60 backdrop-blur-xl sticky top-0 z-[100] border-b border-white/30 shadow-sm">
        <div className="max-w-6xl mx-auto px-6 py-4 flex justify-between items-center">
          <div className="flex items-center gap-3">
            <div className="bg-[#344E41] p-2 rounded-xl text-white shadow-lg">
              <i data-lucide="sprout" className="w-6 h-6"></i>
            </div>
            <h1 className="text-xl font-black text-[#1B2E24] tracking-tight uppercase leading-none">Smart<br/><span className="text-sm opacity-50">Mushroom</span></h1>
          </div>
          <div className="flex gap-2">
            <button onClick={addHouse} className="bg-[#344E41] text-white p-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-[#3A5A40] transition-all shadow-md active:scale-95">
              <i data-lucide="plus" className="w-5 h-5"></i>
              <span className="hidden sm:inline">เพิ่มโรงเรือน</span>
            </button>
            <button onClick={handleLogoutClick} className="bg-red-500/10 text-red-600 p-3 rounded-2xl font-bold flex items-center gap-2 hover:bg-red-500 hover:text-white transition-all shadow-sm active:scale-95 border border-red-500/20">
              <i data-lucide="log-out" className="w-5 h-5"></i>
              <span className="hidden sm:inline">ออกจากระบบ</span>
            </button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto px-6 pb-4 overflow-x-auto no-scrollbar flex gap-3">
          {houses.map(h => (
            <div key={h.id} className={`flex items-center gap-2 rounded-2xl px-2 py-1.5 transition-all border ${selectedId === h.id ? 'bg-[#344E41] border-[#344E41] shadow-lg scale-105' : 'bg-white/60 border-white/40 shadow-sm'}`}>
              <button onClick={() => setSelectedId(h.id)} className={`pl-3 pr-2 py-1 font-bold whitespace-nowrap ${selectedId === h.id ? 'text-white' : 'text-gray-500'}`}>{h.name}</button>
              <div className="flex gap-1 border-l border-white/10 pl-1">
                <button onClick={() => { const n = window.prompt("แก้ชื่อ:", h.name); if(n) window.db.ref(`/houses/${h.id}`).update({name: n}); }} className={`p-1 rounded-lg ${selectedId === h.id ? 'text-white/50 hover:text-white' : 'text-gray-400 hover:text-blue-500'}`}><i data-lucide="pencil" className="w-3 h-3"></i></button>
                <button onClick={() => { if(window.confirm("ลบโรงเรือนนี้?")) window.db.ref(`/houses/${h.id}`).remove(); }} className={`p-1 rounded-lg ${selectedId === h.id ? 'text-white/50 hover:text-red-300' : 'text-gray-400 hover:text-red-500'}`}><i data-lucide="trash-2" className="w-3 h-3"></i></button>
              </div>
            </div>
          ))}
        </div>
      </header>

      <div className="max-w-6xl mx-auto px-6 pt-6">
        <div className="bg-white/40 border border-white/60 rounded-2xl px-5 py-3 flex items-center justify-between">
           <div className="flex items-center gap-2">
             <div className={`w-2 h-2 rounded-full ${activeHouse.status === 'online' ? 'bg-green-500 animate-ping' : 'bg-red-400'}`} />
             <span className="text-xs font-black text-[#1B2E24] uppercase tracking-tighter">กำลังจัดการ: <span className="text-[#344E41] ml-1">{activeHouse.name}</span></span>
           </div>
           <div className="flex items-center gap-2 opacity-60">
             <i data-lucide="user" className="w-3 h-3"></i>
             <span className="text-[10px] font-bold text-gray-500 uppercase truncate max-w-[100px]">{user?.email || 'User'}</span>
           </div>
        </div>
      </div>

      <main className="max-w-6xl mx-auto px-6 py-6">
        {activeTab === 'dashboard' && (
          <div className="space-y-10 fade-in">
            <div className="relative group overflow-hidden rounded-[3rem] bg-gray-200 shadow-2xl aspect-[21/9] sm:aspect-video border-4 border-white/30">
              <img src={galleryImages[currentImg]} className="w-full h-full object-cover transition-transform duration-1000 group-hover:scale-110" alt="Farm" />
              <div className="absolute inset-0 bg-gradient-to-t from-[#1B2E24]/90 via-[#1B2E24]/10 to-transparent"></div>
              <div className="absolute bottom-6 left-6 right-6 grid grid-cols-3 gap-4">
                {[
                  { val: activeHouse.temp, unit: '°C', label: 'อุณหภูมิ', icon: 'thermometer', color: 'text-orange-400' },
                  { val: activeHouse.humid, unit: '%', label: 'ความชื้นอากาศ', icon: 'droplet', color: 'text-blue-400' },
                  { val: activeHouse.soil, unit: '%', label: 'ความชื้นดิน', icon: 'layers', color: 'text-emerald-400' }
                ].map((s, idx) => (
                  <div key={idx} className="bg-white/10 backdrop-blur-xl border border-white/20 rounded-[2rem] p-4 text-white text-center">
                    <div className={`${s.color} mb-2 flex justify-center`}><i data-lucide={s.icon} className="w-5 h-5 opacity-70"></i></div>
                    <h2 className="text-xl md:text-3xl font-black">{activeHouse.status === 'online' ? s.val : '--'}<span className="text-xs md:text-lg opacity-60 ml-1">{s.unit}</span></h2>
                    <p className="text-[9px] md:text-[10px] opacity-60 uppercase font-black tracking-widest mt-1">{s.label}</p>
                  </div>
                ))}
              </div>
            </div>

            <section className="bg-white/80 backdrop-blur-md rounded-[3.5rem] p-8 md:p-12 shadow-2xl border border-white/50 flex flex-col">
              <div className="flex justify-between items-center mb-8">
                <div>
                  <h2 className="text-2xl font-black text-[#1B2E24] tracking-tight uppercase italic">หน้าจอเเสดงอุณหภูมิ ปัจจุบัน</h2>
                  <p className="text-[10px] text-[#344E41] font-bold uppercase tracking-widest opacity-40">มาตรฐานการเบี่ยงเบนอุณหภูมิ</p>
                </div>
                <div className="bg-green-500/10 border border-green-500/20 px-4 py-2 rounded-full">
                  <span className="text-[10px] font-black text-green-600 uppercase tracking-widest">ค่ามาตรฐาน {sigmaStats.target}°C</span>
                </div>
              </div>

              <div className="h-[350px] w-full relative mb-10">
                {activeHouse.status === 'online' ? <canvas ref={chartRef}></canvas> : (
                   <div className="absolute inset-0 flex flex-col items-center justify-center text-gray-400 gap-4 opacity-20">
                     <i data-lucide="activity" className="w-20 h-20"></i>
                     <p className="font-black uppercase โtracking-widest">Waiting for data...</p>
                   </div>
                )}
              </div>

              <div className="grid grid-cols-4 md:grid-cols-7 gap-3">
                {[
                  { label: 'MAX', val: sigmaStats.max, color: 'text-red-500' },
                  { label: 'PLUS2', val: sigmaStats.plus2, color: 'text-orange-500' },
                  { label: 'PLUS1', val: sigmaStats.plus1, color: 'text-yellow-600' },
                  { label: 'TARGET', val: sigmaStats.target, color: 'text-green-600' },
                  { label: 'MINUS1', val: sigmaStats.minus1, color: 'text-yellow-600' },
                  { label: 'MINUS2', val: sigmaStats.minus2, color: 'text-orange-500' },
                  { label: 'MIN', val: sigmaStats.min, color: 'text-red-500' }
                ].map((st, i) => (
                  <div key={i} className="bg-gray-50/50 border border-gray-100 rounded-3xl p-3 text-center hover:bg-white transition-all shadow-sm">
                    <p className="text-[8px] font-black text-gray-400 uppercase tracking-widest mb-1">{st.label}</p>
                    <p className={`text-sm md:text-lg font-black ${st.color}`}>{st.val}°</p>
                  </div>
                ))}
              </div>
            </section>
          </div>
        )}

        {activeTab === 'controls' && (
          <div className="space-y-6 fade-in">
            <div className="bg-[#344E41] rounded-[3rem] p-8 md:p-10 shadow-2xl border border-white/20 relative overflow-hidden group">
              <i data-lucide="zap" className="absolute -right-6 -bottom-6 w-48 h-48 text-white opacity-5 group-hover:scale-110 transition-transform"></i>
              <div className="relative z-10 space-y-8">
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-8 pb-8 border-b border-white/10">
                  <div className="flex items-center gap-6">
                    <div className="p-6 rounded-[2.5rem] bg-white text-[#344E41] shadow-xl"><i data-lucide="power" className="w-10 h-10"></i></div>
                    <div>
                      <span className="block font-black text-white text-2xl leading-none mb-2">Master Switch</span>
                      <span className="text-[10px] font-bold text-white/50 uppercase tracking-widest">ควบคุมอุปกรณ์ทั้งหมด</span>
                    </div>
                  </div>
                  <div className="flex gap-4">
                    <button onClick={() => handleMasterControl(0)} className="flex-1 lg:flex-none px-8 py-4 bg-red-500/20 hover:bg-red-500 border border-red-500/50 text-white rounded-[2rem] font-black shadow-lg active:scale-95">OFF ALL</button>
                    <button onClick={() => handleMasterControl(10)} className="flex-1 lg:flex-none px-8 py-4 bg-green-500/20 hover:bg-green-500 border border-green-500/50 text-white rounded-[2rem] font-black shadow-lg active:scale-95 shadow-green-500/20">ON ALL</button>
                  </div>
                </div>
                <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                  {deviceList.map((dev) => (
                    <div key={dev.id} className="bg-white/5 rounded-[2rem] p-6 border border-white/10">
                      <div className="flex items-center gap-3 text-white mb-4">
                        <i data-lucide={dev.icon} className={`w-5 h-5 ${devices[dev.id] > 0 ? 'opacity-100' : 'opacity-30'}`}></i>
                        <span className="text-xs font-bold tracking-wide">{dev.label}</span>
                      </div>
                      <div className="flex gap-2">
                        <button onClick={() => handleIndividualToggle(dev.id, 0)} className={`flex-1 py-3 rounded-xl text-[10px] font-black transition-all ${devices[dev.id] === 0 ? 'bg-red-500 text-white shadow-lg' : 'bg-white/10 text-white/40 hover:bg-white/20'}`}>OFF</button>
                        <button onClick={() => handleIndividualToggle(dev.id, 10)} className={`flex-1 py-3 rounded-xl text-[10px] font-black transition-all ${devices[dev.id] > 0 ? 'bg-green-500 text-white shadow-lg' : 'bg-white/10 text-white/40 hover:bg-white/20'}`}>ON</button>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
            {deviceList.map((device) => {
              const val = devices[device.id] || 0;
              return (
                <div key={device.id} className="bg-white/60 backdrop-blur-md rounded-[3rem] p-6 md:p-10 shadow-xl border border-white/50 group overflow-hidden relative">
                  <div className="flex flex-col lg:flex-row lg:items-center gap-8 relative z-10">
                    <div className="flex items-center gap-6 min-w-[280px]">
                      <div className={`p-5 rounded-[2rem] shadow-lg transition-all ${val > 0 ? `bg-[#344E41] text-white animate-pulse` : 'bg-white/50 text-gray-400'}`}>
                        <i data-lucide={device.icon} className="w-8 h-8"></i>
                      </div>
                      <div>
                        <span className="block font-black text-gray-800 text-xl mb-1">{device.label}</span>
                        <span className="text-[10px] font-bold text-gray-400 uppercase tracking-widest">LEVEL {val}</span>
                      </div>
                    </div>
                    <div className="flex-1">
                      <div className="grid grid-cols-6 md:grid-cols-11 gap-2">
                        {[0,1,2,3,4,5,6,7,8,9,10].map(v => (
                          <button key={v} onClick={() => handleIndividualToggle(device.id, v)} className={`h-12 md:h-14 rounded-2xl text-xs md:text-sm font-black transition-all border flex items-center justify-center ${val === v ? 'bg-[#344E41] text-white border-[#344E41] shadow-lg shadow-green-900/30' : 'bg-white/40 text-gray-400 border-white/60 hover:bg-white hover:text-[#344E41]'}`}>{v}</button>
                        ))}
                      </div>
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </main>

      <nav className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[92%] max-w-lg bg-white/80 backdrop-blur-2xl rounded-[2.5rem] px-8 py-5 z-[500] flex justify-between items-center shadow-2xl border border-white/50">
        <button onClick={() => setActiveTab('dashboard')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'dashboard' ? 'text-[#344E41] scale-110 font-black' : 'text-gray-400 font-bold'}`}><i data-lucide="layout-dashboard"></i><span className="text-[8px] uppercase tracking-widest">หน้าเเรก</span></button>
        <div className="w-[1px] h-6 bg-gray-200/50"></div>
        <button onClick={() => setActiveTab('controls')} className={`flex flex-col items-center gap-1 transition-all ${activeTab === 'controls' ? 'text-[#344E41] scale-110 font-black' : 'text-gray-400 font-bold'}`}><i data-lucide="settings-2"></i><span className="text-[8px] uppercase tracking-widest">ควบคุม</span></button>
        <div className="w-[1px] h-6 bg-gray-200/50"></div>
        <button onClick={() => window.location.href = 'analytics.html'} className="flex flex-col items-center gap-1 text-gray-400 font-bold"><i data-lucide="bar-chart-horizontal"></i><span className="text-[8px] uppercase tracking-widest">สถานะ</span></button>
        <div className="w-[1px] h-6 bg-gray-200/50"></div>
        <button onClick={() => window.location.href = 'notifications.html'} className="flex flex-col items-center gap-1 text-gray-400 relative"><i data-lucide="bell-ring"></i><div className="absolute top-0 right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></div><span className="text-[8px] uppercase tracking-widest">เเจ้งเตือน</span></button>
      </nav>

      <style>{`
        .no-scrollbar::-webkit-scrollbar { display: none; }
        .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
        @keyframes animate-pulse { 0%, 100% { opacity: 1; } 50% { opacity: 0.7; } }
        .animate-pulse { animation: animate-pulse 2s cubic-bezier(0.4, 0, 0.6, 1) infinite; }
        @keyframes animate-ping { 75%, 100% { transform: scale(2); opacity: 0; } }
        .animate-ping { animation: animate-ping 1s cubic-bezier(0, 0, 0.2, 1) infinite; }
        .fade-in { animation: fadeIn 0.5s ease-out; }
        @keyframes fadeIn { from { opacity: 0; transform: translateY(10px); } to { opacity: 1; transform: translateY(0); } }
      `}</style>
    </div>
  );
};

// 🟢 สั่ง Render เข้า Root ตัวแปรเดียวแบบตรงไปตรงมา ป้องกันปัญหา Runtime คอมไพล์ทับซ้อน
const rootElement = document.getElementById('dashboard-root');
if (rootElement) {
  const root = ReactDOM.createRoot(rootElement);
  root.render(<App />);
}