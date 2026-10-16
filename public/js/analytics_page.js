const { useState, useEffect, useRef, useMemo } = React;

const AnalyticsApp = () => {
    
    // --- 1. STATES สำหรับรองรับข้อมูลจาก Google Sheets ---
    const [loading, setLoading] = useState(true);
    const [selectedMonth, setSelectedMonth] = useState(new Date().getMonth()); 
    const [realtimeLogs, setRealtimeLogs] = useState([]); 
    const [sheetLogs, setSheetLogs] = useState([]); 
    const [avgDayTemp, setAvgDayTemp] = useState('--');
    const [avgNightTemp, setAvgNightTemp] = useState('--');

    const monthNames = ["มกราคม", "กุมภาพันธ์", "มีนาคม", "เมษายน", "พฤษภาคม", "มิถุนายน", "กรกฎาคม", "สิงหาคม", "กันยายน", "ตุลาคม", "พฤศจิกายน", "ธันวาคม"];
    const statsChartRef = useRef(null);
    const chartInstance = useRef(null);

    // ลิงก์เชื่อมโยง Google Sheets 
    const SPREADSHEET_ID = "1DQazJGvt4Y_IIAd-Z1-mf1IKqaxq0gwyFVJO6ZtgPK8";
    const SHEET_NAME = "Sheet1"; 
    const googleSheetUrl = `https://docs.google.com/spreadsheets/d/${SPREADSHEET_ID}/gviz/tq?tqx=out:json&sheet=${SHEET_NAME}`;

    // --- 2. FETCH GOOGLE SHEETS DATA ---
    useEffect(() => {
        fetch(googleSheetUrl)
            .then(res => res.text())
            .then(text => {
                const startIdx = text.indexOf('{');
                const endIdx = text.lastIndexOf('}');
                if (startIdx === -1 || endIdx === -1) throw new Error("รูปแบบข้อมูลภายนอกไม่ถูกต้อง");
                
                const jsonString = text.substring(startIdx, endIdx + 1);
                const json = JSON.parse(jsonString);
                
                const rows = (json.table && json.table.rows) ? json.table.rows : []; 

                if (rows.length === 0) {
                    setSheetLogs([]);
                    setLoading(false);
                    return;
                }

                const parsedData = rows.map((row, i) => {
                    if (!row || !row.c) return null;
                    
                    // ดึงค่ามาเช็คความว่างเปล่า
                    const timeValue = row.c[0] ? String(row.c[0].f || row.c[0].v) : "";
                    const tempVal = row.c[1] ? parseFloat(row.c[1].v) : null;
                    const humidVal = row.c[2] ? Math.round(row.c[2].v) : null;
                    
                    // 🟢 ถ้าเป็นแถวว่าง หรือค่าอุณหภูมิไม่มีอยู่จริง (เช่น แถวที่ 2-161 ที่ไม่มีข้อมูล) ให้โยนทิ้งไปเลย ไม่เอามาคำนวณ
                    if (timeValue === "" || timeValue === "null" || isNaN(tempVal) || tempVal === null) return null;

                    let currentHour = 0;
                    let logDay = 1;
                    let logMonth = new Date().getMonth();

                    try {
                        if (timeValue.includes(" ") || timeValue.includes("T")) {
                            const separator = timeValue.includes("T") ? "T" : " ";
                            const timePart = timeValue.split(separator)[1];
                            if (timePart) currentHour = parseInt(timePart.split(":")[0]);
                        } else if (timeValue.includes(":")) {
                            currentHour = parseInt(timeValue.split(":")[0]);
                        }

                        const datePart = timeValue.split(/[ T]/)[0];
                        if (datePart.includes("/")) {
                            const tokens = datePart.split("/");
                            logDay = parseInt(tokens[0]) || 1;
                            logMonth = (parseInt(tokens[1]) - 1) >= 0 ? (parseInt(tokens[1]) - 1) : logMonth;
                        } else if (datePart.includes("-")) {
                            const tokens = datePart.split("-");
                            if (tokens[0].length === 4) {
                                logDay = parseInt(tokens[2]) || 1;
                                logMonth = (parseInt(tokens[1]) - 1) >= 0 ? (parseInt(tokens[1]) - 1) : logMonth;
                            }
                        }
                    } catch (e) {
                        console.warn(e);
                    }

                    return {
                        id: `sheet-${i}`,
                        ts: timeValue,
                        hour: isNaN(currentHour) ? 0 : currentHour,
                        temp: tempVal,
                        humid: humidVal !== null && !isNaN(humidVal) ? humidVal : "--",
                        status: 'Verified',
                        day: logDay,
                        month: logMonth
                    };
                }).filter(item => item !== null); // 🟢 กรองแถวที่เป็น null (แถวว่าง) ออกไปให้หมดเกลี้ยง

                setSheetLogs(parsedData);

                const dayItems = parsedData.filter(d => d.hour >= 6 && d.hour <= 18);
                const nightItems = parsedData.filter(d => d.hour < 6 || d.hour > 18);

                if (dayItems.length > 0) {
                    const daySum = dayItems.reduce((acc, item) => acc + item.temp, 0);
                    setAvgDayTemp((daySum / dayItems.length).toFixed(1));
                }
                if (nightItems.length > 0) {
                    const nightSum = nightItems.reduce((acc, item) => acc + item.temp, 0);
                    setAvgNightTemp((nightSum / nightItems.length).toFixed(1));
                }
                setLoading(false);
            })
            .catch(err => {
                console.error(err);
                setLoading(false);
            });
    }, [googleSheetUrl]);

    // --- 3. การประมวลผลกราฟแปรผันอุณหภูมิราย 24 ชั่วโมง ---
    const hourlyStats = useMemo(() => {
        const filteredData = sheetLogs.filter(d => d.month === selectedMonth);
        const sourceData = filteredData.length > 0 ? filteredData : sheetLogs;

        return Array(24).fill(0).map((_, h) => {
            const hourData = sourceData.filter(d => d.hour === h);
            if (hourData.length === 0) {
                const allTemps = sourceData.map(d => d.temp);
                const backupTemp = allTemps.length > 0 ? allTemps.reduce((a, b) => a + b, 0) / allTemps.length : 0;
                return { hour: h, temp: backupTemp > 0 ? parseFloat(backupTemp.toFixed(1)) : null };
            }
            const avgTemp = hourData.reduce((acc, item) => acc + item.temp, 0) / hourData.length;
            return { hour: h, temp: parseFloat(avgTemp.toFixed(1)) };
        });
    }, [sheetLogs, selectedMonth]);

    // --- 4. FIREBASE SYNC ---
    useEffect(() => {
        const db = window.db;
        const appId = typeof __app_id !== 'undefined' ? __app_id : 'mushroom-smart-farm';

        if (db) {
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
                        status: 'Live'
                    })).reverse();
                    setRealtimeLogs(list);
                }
            });
        }
    }, []);

    // --- 5. การอัปเดต Render เส้นกราฟ Chart.js ---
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

    return (
        <div className="min-h-screen bg-[#F8F9FA] pb-40 font-['Kanit']">
            <header className="max-w-7xl mx-auto p-6 md:p-10 flex flex-col md:flex-row justify-between items-start md:items-center gap-4">
                <div>
                    <h1 className="text-4xl font-black text-[#1B2E24] tracking-tight uppercase leading-none">การวิเคราะห์</h1>
                    <p className="text-emerald-600 font-bold text-xs mt-2 uppercase tracking-widest flex items-center gap-2">
                        <span className="w-2 h-2 bg-emerald-500 rounded-full animate-ping"></span> ประวัติการเก็บข้อมูล Google Sheets
                    </p>
                </div>
                <div className="flex items-center gap-3">
                    <select 
                        value={selectedMonth} 
                        onChange={(e) => setSelectedMonth(parseInt(e.target.value))}
                        className="bg-white border-2 border-gray-100 rounded-2xl px-6 py-3 shadow-sm font-bold outline-none cursor-pointer focus:border-emerald-500 transition-all"
                    >
                        {monthNames.map((m, i) => <option key={i} value={i}>{m}</option>)}
                    </select>
                </div>
            </header>

            <main className="max-w-7xl mx-auto px-6 space-y-12">
                <section className="bg-white rounded-[3.5rem] p-10 shadow-xl border border-white relative overflow-hidden">
                    <div className="flex flex-col md:flex-row justify-between items-start md:items-center mb-10 gap-4">
                        <div>
                            <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-widest flex items-center gap-2 mb-2">
                                <i data-lucide="trending-up" className="w-4 h-4 text-emerald-500"></i>
                                แนวโน้มอุณหภูมิรายชั่วโมง (Average Temperature Trend)
                            </h3>
                            <p className="text-sm font-bold text-[#1B2E24]">
                                ข้อมูลอัปเดตแบบเรียลไทม์จาก Google Sheets ของฟาร์ม
                            </p>
                        </div>
                        <div className="bg-emerald-50 text-emerald-600 px-4 py-2 rounded-full text-[10px] font-black uppercase border border-emerald-100">
                            Scale: 20°C - 40°C
                        </div>
                    </div>

                    <div className="Tabledata" style={{ height: '350px', position: 'relative' }}>
                        <canvas ref={statsChartRef}></canvas>
                    </div>

                    <div className="mt-8 flex gap-4 overflow-x-auto no-scrollbar pb-2">
                         <div className="bg-emerald-50 p-5 rounded-[2rem] min-w-[260px] border border-emerald-100 flex items-center gap-4">
                            <div className="p-3 bg-white rounded-2xl text-emerald-500 shadow-sm"><i data-lucide="moon" className="w-5 h-5"></i></div>
                            <div>
                                <p className="text-[9px] font-black text-emerald-400 uppercase">อุณหภูมิกลางคืน</p>
                                <p className="text-sm font-bold text-emerald-700">เฉลี่ย {avgNightTemp}°C</p>
                            </div>
                         </div>
                         <div className="bg-orange-50 p-5 rounded-[2rem] min-w-[260px] border border-orange-100 flex items-center gap-4">
                            <div className="p-3 bg-white rounded-2xl text-orange-500 shadow-sm"><i data-lucide="sun" className="w-5 h-5"></i></div>
                            <div>
                                <p className="text-[9px] font-black text-orange-400 uppercase">อุณหภูมิกลางวัน</p>
                                <p className="text-sm font-bold text-orange-700">เฉลี่ย {avgDayTemp}°C</p>
                            </div>
                         </div>
                    </div>
                </section>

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
                                            <span className="text-[9px] font-black px-3 py-1.5 rounded-xl uppercase border bg-blue-50 text-blue-600 border-blue-100">Live</span>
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

                <div className="bg-white rounded-[3.5rem] p-10 shadow-xl border border-white">
                    <div className="flex justify-between items-center mb-10">
                        <h3 className="text-[11px] font-black text-gray-400 uppercase tracking-widest">ประวัติย้อนหลังบันทึก: Google Sheet</h3>
                        <span className="text-[10px] font-black bg-gray-50 text-gray-400 px-3 py-1.5 rounded-xl border border-gray-100 uppercase">Live Rows History</span>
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
                                {sheetLogs.length > 0 ? sheetLogs.map((log, i) => (
                                    <tr key={i} className="hover:bg-gray-50/50 transition-colors group">
                                        <td className="py-6 px-4 text-xs font-bold text-gray-400 group-hover:text-[#1B2E24]">{log.ts}</td>
                                        <td className="py-6 text-sm font-black text-center text-[#1B2E24]">{log.temp}</td>
                                        <td className="py-6 text-sm font-black text-center text-blue-500/70">{log.humid}</td>
                                        <td className="py-6 text-right px-4">
                                            <span className="text-[9px] font-black bg-emerald-50 text-emerald-600 px-3 py-1.5 rounded-xl uppercase border border-emerald-100/50">Sheet</span>
                                        </td>
                                    </tr>
                                )) : (
                                    <tr>
                                        <td colSpan="4" className="py-20 text-center opacity-40 text-xs">กำลังดึงข้อมูลประวัติจาก Google Sheets...</td>
                                    </tr>
                                )}
                            </tbody>
                        </table>
                    </div>
                </div>
            </main>

            <nav className="fixed bottom-8 left-1/2 -translate-x-1/2 w-[92%] max-w-lg bg-white/80 backdrop-blur-2xl rounded-[2.5rem] px-8 py-5 z-[500] flex justify-between items-center shadow-2xl border border-white/50">
                <button onClick={() => window.location.href='dashboard.html'} className="flex flex-col items-center gap-1 text-gray-400 font-bold">
                    <i data-lucide="layout-dashboard" className="w-5 h-5 !text-gray-400"></i>
                    <span className="text-[8px] uppercase tracking-widest">หน้าเเรก</span>
                </button>
                <div className="w-[1px] h-6 bg-gray-200/50"></div>
                <button onClick={() => window.location.href='dashboard.html'} className="flex flex-col items-center gap-1 text-gray-400 font-bold">
                    <i data-lucide="settings-2" className="w-5 h-5 !text-gray-400"></i>
                    <span className="text-[8px] uppercase tracking-widest">ควบคุม</span>
                </button>
                <div className="w-[1px] h-6 bg-gray-200/50"></div>
                <button className="flex flex-col items-center gap-1 text-[#344E41] scale-110 font-black">
                    <i data-lucide="bar-chart-horizontal" className="w-5 h-5 !text-[#344E41]"></i>
                    <span className="text-[8px] uppercase tracking-widest">สถานะ</span>
                </button>
                <div className="w-[1px] h-6 bg-gray-200/50"></div>
                <button onClick={() => window.location.href='notifications.html'} className="flex flex-col items-center gap-1 text-gray-400 relative font-bold">
                    <i data-lucide="bell-ring" className="w-5 h-5 !text-gray-400"></i>
                    <div className="absolute top-0 right-1 w-2 h-2 bg-red-500 rounded-full border-2 border-white"></div>
                    <span className="text-[8px] uppercase tracking-widest">เเจ้งเตือน</span>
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