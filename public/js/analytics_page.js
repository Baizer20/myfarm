const { useState, useEffect, useRef, useMemo } = React;

const AnalyticsApp = () => {
    
    const simulatedLogs = useMemo(() => {
        const data = [];
        const start = new Date(2026, 1, 2, 0, 0); // 2 กุมภาพันธ์ 2026
        const totalPoints = 14 * 24 * 2; 

        for (let i = 0; i < totalPoints; i++) {
            const current = new Date(start.getTime() + i * 30 * 60 * 1000);
            const hour = current.getHours();
            
           
            const baseTemp = 29 + Math.sin((hour - 9) * Math.PI / 12) * 5;
            const temp = parseFloat((baseTemp + (Math.random() * 1.2 - 0.6)).toFixed(1));
            
            const baseHumid = 75 - Math.sin((hour - 9) * Math.PI / 12) * 15;
            const humid = Math.round(baseHumid + (Math.random() * 4 - 2));

            data.push({
                id: `sim-${i}`,
                timestamp: current.getTime(),
                ts: current.toLocaleString('th-TH', { 
                    day: '2-digit', month: '2-digit', year: 'numeric', 
                    hour: '2-digit', minute: '2-digit' 
                }),
                month: current.getMonth(),
                hour: hour,
                temp: temp,
                humid: humid,
                status: 'Verified'
            });
        }
        return data;
    }, []);

    // --- 2. STATES ---
    const [selectedMonth, setSelectedMonth] = useState(1); // เริ่มที่กุมภาพันธ์
    const [loading, setLoading] = useState(true);
    const [realtimeLogs, setRealtimeLogs] = useState([]); // ข้อมูลปัจจุบันจาก Firebase

    const monthNames = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
    const statsChartRef = useRef(null);
    const chartInstance = useRef(null);

    // --- 3. การประมวลผลกราฟ (รองรับทั้ง Simulation และ Real-time) ---
    const hourlyStats = useMemo(() => {
        // เลือกแหล่งข้อมูลตามเดือนที่เลือก
        const sourceData = (selectedMonth === 1) ? simulatedLogs : realtimeLogs;
        
        return Array(24).fill(0).map((_, h) => {
            const hourData = sourceData.filter(d => {
                if (d.hour !== undefined && selectedMonth === 1) return d.hour === h;
                // สำหรับข้อมูลจริง ดึงชั่วโมงจาก timestamp
                const date = d.timestamp ? new Date(d.timestamp) : null;
                return date ? date.getHours() === h : false;
            });

            if (hourData.length === 0) return { hour: h, temp: null };

            const validTemps = hourData.map(d => parseFloat(d.temp_c || d.temp)).filter(t => !isNaN(t));
            const avgTemp = validTemps.length > 0 ? validTemps.reduce((a, b) => a + b, 0) / validTemps.length : null;
            
            return { hour: h, temp: avgTemp ? parseFloat(avgTemp.toFixed(1)) : null };
        });
    }, [simulatedLogs, realtimeLogs, selectedMonth]);

    // --- 4. FIREBASE SYNC (ดึงข้อมูลจริงจาก Dashboard และ Logs) ---
    useEffect(() => {
        const db = window.db;
        const appId = typeof __app_id !== 'undefined' ? __app_id : 'mushroom-smart-farm';

        if (db) {
            // 4.1 ดึงประวัติ Logs เก่า
            const logsPath = `artifacts/${appId}/public/data/logs`;
            db.ref(logsPath).limitToLast(20).on('value', snap => {
                const val = snap.val();
                if (val) {
                    const list = Object.entries(val).map(([id, data]) => ({
                        id,
                        ...data,
                        ts: data.ts || new Date(data.timestamp).toLocaleString('th-TH'),
                        temp: data.temp_c || data.temp || "--",
                        humid: data.hum_air || data.humid || "--",
                        timestamp: data.timestamp || Date.now()
                    })).reverse();
                    setRealtimeLogs(list);
                }
            });

            // 4.2 ดึงค่าปัจจุบันจาก Sensor (Dashboard) มาใส่ในตาราง Real-time
            db.ref('/sensor').on('value', snap => {
                const data = snap.val();
                if (data) {
                    const liveEntry = {
                        id: 'live-' + Date.now(),
                        ts: new Date().toLocaleString('th-TH'),
                        temp: data.temp_c,
                        humid: data.hum_air,
                        timestamp: Date.now(),
                        status: 'Live'
                    };
                    setRealtimeLogs(prev => {
                        // ป้องกันข้อมูลซ้ำถ้าค่าเซนเซอร์ไม่เปลี่ยน
                        if (prev.length > 0 && prev[0].temp === liveEntry.temp && prev[0].humid === liveEntry.humid) return prev;
                        return [liveEntry, ...prev].slice(0, 50);
                    });
                }
            });
        }
        
        const timer = setTimeout(() => setLoading(false), 1000);
        return () => clearTimeout(timer);
    }, []);

    // --- 5. การสร้างกราฟ ---
    useEffect(() => {
        if (!loading && statsChartRef.current && typeof Chart !== 'undefined') {
            const ctx = statsChartRef.current.getContext('2d');
            if (chartInstance.current) chartInstance.current.destroy();

            chartInstance.current = new Chart(ctx, {
                type: 'line',
                data: {
                    labels: hourlyStats.map(r => `${r.hour}:00`),
                    datasets: [{
                        label: 'อุณหภูมิเฉลี่ย (°C)',
                        data: hourlyStats.map(r => r.temp),
                        borderColor: '#10b981',
                        backgroundColor: 'rgba(16, 185, 129, 0.05)',
                        borderWidth: 4,
                        fill: true,
                        tension: 0.4,
                        pointRadius: 3,
                        pointBackgroundColor: '#fff',
                        pointBorderWidth: 2,
                        spanGaps: true 
                    }]
                },
                options: {
                    responsive: true,
                    maintainAspectRatio: false,
                    plugins: { legend: { display: false } },
                    scales: {
                        y: { 
                            min: 20, max: 40, 
                            grid: { color: '#f8fafc' }, 
                            ticks: { font: { family: 'Kanit' }, callback: v => `${v}°C` } 
                        },
                        x: { grid: { display: false }, ticks: { font: { family: 'Kanit', size: 10 } } }
                    }
                }
            });
        }
        if (window.lucide) window.lucide.createIcons();
    }, [loading, hourlyStats]);

    if (loading) return (
        <div className="h-screen bg-[#F8F9FA] flex flex-col items-center justify-center font-['Kanit']">
            <div className="w-12 h-12 border-4 border-emerald-100 border-t-emerald-600 rounded-full animate-spin mb-4"></div>
            <p className="text-emerald-900 font-bold animate-pulse uppercase tracking-widest text-xs">Loading Analytics Data...</p>
        </div>
    );

    const filteredSimLogs = simulatedLogs.filter(log => log.month === selectedMonth);

    return (
        <div className="min-h-screen bg-[#F8F9FA] pb-40 font-['Kanit']">
            <header className="max-w-7xl mx-auto p-6 md:p-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-4xl font-black text-[#1B2E24] tracking-tight uppercase leading-none">การวิเคราะห์</h1>
                    <p className="text-emerald-600 font-bold text-xs mt-2 uppercase tracking-widest flex items-center gap-2">
                       <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></span> ประวัติการเก็บข้อมูล
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <select 
                        value={selectedMonth} 
                        onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                        className="bg-white border-2 border-gray-100 rounded-2xl px-6 py-3 shadow-sm font-bold outline-none cursor-pointer focus:border-emerald-500 transition-all"
                    >
                        {monthNames.map((m, i) => <option key={i} value={i} disabled={i !== 1 && i !== new Date().getMonth()}>{m}</option>)}
                    </select>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-6 space-y-12">
                
                {/* 1. HOURLY TEMPERATURE TREND */}
                <section className="bg-white rounded-[3.5rem] p-10 shadow-xl border border-white relative overflow-hidden">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
                        <div>
                            <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-2">
                                <i data-lucide="trending-up" className="w-4 h-4 text-emerald-500"></i>
                                แนวโน้มอุณหภูมิรายชั่วโมง (Average Temperature Trend)
                            </h3>
                            <p className="text-sm font-bold text-[#1B2E24]">
                                {selectedMonth === 1 ? 'ข้อมูลจำลองกุมภาพันธ์ (เป้าหมาย 25°C - 35°C)' : 'ข้อมูลจริงจาก Sensor Dashboard'}
                            </p>
                        </div>
                        <div className="bg-emerald-50 text-emerald-600 px-4 py-2 rounded-full text-[10px] font-black uppercase border border-emerald-100">
                           Scale: 20°C - 40°C
                        </div>
                    </div>

                    <div className="h-80 w-full">
                        <canvas ref={statsChartRef}></canvas>
                    </div>

                    <div className="mt-8 flex gap-4 overflow-x-auto no-scrollbar pb-2">
                         <div className="bg-emerald-50 p-5 rounded-[2rem] min-w-[260px] border border-emerald-100 flex items-center gap-4">
                            <div className="p-3 bg-white rounded-2xl text-emerald-500 shadow-sm"><i data-lucide="moon" className="w-5 h-5"></i></div>
                            <div>
                                <p className="text-[9px] font-black text-emerald-400 uppercase">อุณหภูมิกลางคืน</p>
                                <p className="text-sm font-bold text-emerald-700">เฉลี่ย 25°C - 28°C</p>
                            </div>
                         </div>
                         <div className="bg-orange-50 p-5 rounded-[2rem] min-w-[260px] border border-orange-100 flex items-center gap-4">
                            <div className="p-3 bg-white rounded-2xl text-orange-500 shadow-sm"><i data-lucide="sun" className="w-5 h-5"></i></div>
                            <div>
                                <p className="text-[9px] font-black text-orange-400 uppercase">อุณหภูมิกลางวัน</p>
                                <p className="text-sm font-bold text-orange-700">เฉลี่ย 31°C - 35°C</p>
                            </div>
                         </div>
                    </div>
                </section>

                {/* 2. REAL-TIME LOGS (ตารางข้อมูลปัจจุบัน) */}
                <div className="bg-white rounded-[3.5rem] p-10 shadow-xl border border-white">
                    <div className="flex justify-between items-center mb-8">
                        <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-widest">ข้อมูลบันทึกปัจจุบัน (Real-time Logs)</h3>
                        <span className="text-[9px] font-black bg-blue-50 text-blue-500 px-3 py-1.5 rounded-xl border border-blue-100 uppercase animate-pulse">Sync Active</span>
                    </div>
                    
                    <div className="overflow-x-auto rounded-3xl">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="text-[10px] font-black text-gray-300 uppercase border-b-2 border-gray-50">
                                    <th className="pb-6 px-4">Timestamp</th>
                                    <th className="pb-6 text-center">Temp (°C)</th>
                                    <th className="pb-6 text-center">Humid (%)</th>
                                    <th className="pb-6 text-right px-4">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {realtimeLogs.length > 0 ? realtimeLogs.map((log) => (
                                    <tr key={log.id} className="hover:bg-blue-50/30 transition-colors group">
                                        <td className="py-6 px-4 text-xs font-bold text-gray-500 group-hover:text-[#1B2E24]">{log.ts}</td>
                                        <td className="py-6 text-sm font-black text-center text-[#1B2E24]">{log.temp}</td>
                                        <td className="py-6 text-sm font-black text-center text-blue-500/70">{log.humid}</td>
                                        <td className="py-6 text-right px-4">
                                            <span className={`text-[9px] font-black px-3 py-1.5 rounded-xl uppercase border ${log.status === 'Live' ? 'bg-blue-50 text-blue-600 border-blue-100' : 'bg-gray-50 text-gray-400 border-gray-100'}`}>
                                                {log.status || 'Verified'}
                                            </span>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan="4" className="py-20 text-center">
                                            <div className="opacity-30 flex flex-col items-center">
                                                <i data-lucide="database-zap" className="w-12 h-12 mb-3"></i>
                                                <p className="text-xs font-black uppercase tracking-[0.3em]">ยังไม่มีข้อมูลส่งมาจากระบบ</p>
                                            </div>
                                        </td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>

                {/* 3. SIMULATED HISTORY (ข้อมูลจำลองกุมภาพันธ์) */}
                <div className="bg-white rounded-[3.5rem] p-10 shadow-xl border border-white">
                    <div className="flex justify-between items-center mb-10">
                        <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-widest">ประวัติย้อนหลังจำลอง: กุมภาพันธ์</h3>
                        <span className="text-[10px] font-black bg-gray-50 text-gray-400 px-3 py-1.5 rounded-xl border border-gray-100 uppercase">
                           Full 14 Days History
                        </span>
                    </div>
                    
                    <div className="overflow-x-auto rounded-3xl h-96 custom-scrollbar">
                        <table className="w-full text-left border-collapse">
                            <thead>
                                <tr className="text-[10px] font-black text-gray-300 uppercase border-b-2 border-gray-50">
                                    <th className="pb-6 px-4 sticky top-0 bg-white">Timestamp</th>
                                    <th className="pb-6 text-center sticky top-0 bg-white">Temp (°C)</th>
                                    <th className="pb-6 text-center sticky top-0 bg-white">Humid (%)</th>
                                    <th className="pb-6 text-right px-4 sticky top-0 bg-white">Status</th>
                                </tr>
                            </thead>
                            <tbody className="divide-y divide-gray-50">
                                {filteredSimLogs.map((log, i) => (
                                    <tr key={i} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="py-6 px-4 text-xs font-bold text-gray-400 group-hover:text-[#1B2E24]">{log.ts}</td>
                                        <td className="py-6 text-sm font-black text-center text-[#1B2E24]">{log.temp}</td>
                                        <td className="py-6 text-sm font-black text-center text-blue-500/70">{log.humid}</td>
                                        <td className="py-6 text-right px-4">
                                            <span className="text-[9px] font-black bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-xl uppercase border border-emerald-100/50">History</span>
                                        </td>
                                    </tr>
                                ))}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>

            <nav className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[92%] max-w-lg bg-[#1B2E24]/95 backdrop-blur-2xl rounded-[2.5rem] px-10 py-6 z-[500] flex justify-between items-center shadow-2xl border border-white/10">
                <button onClick={() => window.location.href='dashboard.html'} className="flex flex-col items-center gap-1 text-gray-500 hover:text-white transition-all">
                    <i data-lucide="layout-dashboard" className="w-5 h-5"></i>
                    <span className="text-[8px] uppercase font-black tracking-widest">หน้าเเรก</span>
                </button>
                <button className="flex flex-col items-center gap-1 text-emerald-400 scale-110 font-black">
                    <i data-lucide="bar-chart-horizontal" className="w-5 h-5"></i>
                    <span className="text-[8px] uppercase tracking-widest">สถานะ</span>
                </button>
                <button onClick={() => window.location.href='notifications.html'} className="flex flex-col items-center gap-1 text-gray-500 hover:text-white transition-all">
                    <i data-lucide="bell-ring" className="w-5 h-5"></i>
                    <span className="text-[8px] uppercase font-black tracking-widest">เเจ้งเตือน</span>
                </button>
            </nav>

            <style>{`
                .no-scrollbar::-webkit-scrollbar { display: none; }
                .no-scrollbar { -ms-overflow-style: none; scrollbar-width: none; }
                .custom-scrollbar::-webkit-scrollbar { width: 4px; }
                .custom-scrollbar::-webkit-scrollbar-thumb { background: #E2E8F0; border-radius: 10px; }
                table { border-collapse: separate; border-spacing: 0; }
            `}</style>
        </div>
    );
};

const root = ReactDOM.createRoot(document.getElementById('analytics-root'));
root.render(<AnalyticsApp />);